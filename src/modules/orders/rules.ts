// Luật nghiệp vụ thuần của đơn hàng (spec §2.3): kiểm tra đầu vào, tính tiền, chuyển trạng thái, mã đơn.
// Luật của TỪNG DỊCH VỤ (số khách, thông tin chuyến, dòng tiền sinh từ danh mục) nằm ở ./service-rules.ts.
// Chỉ import file thuần của shared, không chạm I/O để kiểm thử độc lập bằng `npm test`.
import { parseBooker, type BookerInput } from "../../shared/booker.ts";
import { docLoiKhai } from "../../shared/dat-coc-truoc.ts";
import { CHU_SO_MOI } from "../../shared/so-luong-a-chu.ts";
import { docThuHo, type HaiSoCuaKhach } from "../../shared/tien-khach.ts";
import type { HinhThucThanhToan } from "../../shared/tra-sau.ts";
import { MAX_CHANG_MOI_DICH_VU, doiNgayChang, kiemChang, tronChangCu, type ChangHopLe } from "../../shared/chang-dua-don.ts";
import type { OrderStatus } from "../../shared/contracts.ts";
import { kiemDanhSachHanhKhach, type HanhKhachHopLe } from "../../shared/hanh-khach.ts";
import { CAU_THIEU_NGUOI_LON, donThieuNguoiLon } from "../../shared/nguoi-di-kem.ts";
import { CAU_DICH_VU_KHAC_DIEM_DEN, CAU_DIEM_DEN_KHONG_CO, MA_DIEM_DEN_RE } from "../../shared/diem-den.ts";
import { CAU_GIAM_GIA_VUOT_TIEN_DICH_VU, MAX_AMOUNT_VND as MAX_AMOUNT } from "../../shared/order-lines.ts";
import { UUID_RE } from "../../shared/http.ts";
import { ONE_DATE_MESSAGE, sameDepartDate } from "../../shared/trip-rules.ts";
import { vnToday } from "../../shared/vn-date.ts";
import { kiemDoiPhi, type DoiPhi } from "../../shared/phi-don-gia-goc.ts";
import { int, text } from "./fields.ts";
import { MAX_LINES_PER_ORDER, MAX_SERVICES, validateService, type ServiceContext, type ServiceFailure, type ValidItem, type ValidService } from "./service-rules.ts";

export type { BookerInput, OrderStatus, ServiceContext, ValidItem, ValidService };

/** Đơn đã kiểm tra: mọi số tiền dẫn xuất đều do server tính, không lấy từ client. */
export interface ValidOrder {
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  customerNote: string | null;
  /** Người đặt (N2 lát 1): không gắn / hồ sơ có sẵn / hồ sơ mới. Service kiểm hồ sơ còn dùng được; repository ghi. */
  booker: BookerInput;
  services: ValidService[];
  /** Mọi dòng tiền của mọi dịch vụ (theo thứ tự dịch vụ rồi dòng). */
  items: ValidItem[];
  subtotal: number;
  discount: number;
  total: number;
  paymentNote: string | null;
  /** ADR-0159: lời khai «Khách đặt cọc trước». `null` = thân không có khoá này (máy còn bản giao diện cũ): lập đơn coi là 0, lưu nháp giữ số đang lưu. Cổng quyền và trần tổng ở route. */
  declaredDeposit: number | null;
  /** ADR-0284 Đ3: số «nhờ Tour Đảo thu hộ». `null` = thân không có khoá (máy còn bản giao diện cũ): lập đơn coi là 0, lưu nháp giữ số đang lưu. Cổng ở route (`congThuHoKhiLuu`). */
  nhoThuHo: number | null;
  /** Lời chủ 25/12/2026: lần lưu này người lập có thấy ô số «nhờ thu hộ» không (số lớn hơn 0 thì đương nhiên có). `null` = thân không có số đó: giữ dấu đang lưu. */
  daXemThuHo: boolean | null;
  /** ADR-0168: hình thức thanh toán. `null` = thân không có khoá này (máy còn bản giao diện cũ): lập đơn coi là Trả trước, lưu nháp giữ hình thức đang lưu. Cổng hạn mức ở route. */
  paymentTerm: HinhThucThanhToan | null;
  /** ADR-0230 Đ2: «Trả lúc check-in». `null` = thân không có khoá này (máy còn bản giao diện cũ): lập đơn coi là không chọn, lưu nháp giữ lựa chọn đang lưu. Cổng ở route. */
  traLucCheckin: boolean | null;
  /** Chỉ dùng cho PUT: `updated_at` mà client đã đọc (khoá lạc quan). */
  expectedUpdatedAt: string | null;
  /**
   * Danh sách hành khách SẼ LƯU (ADR-0047 A2, Ruling R1 — chỉ đơn nháp đi trong thân này). `null` = thân KHÔNG có khoá `passengers` → GIỮ danh sách đang
   * lưu (R2b: máy chưa tải bản mới không xoá mất tên khách). Có khoá (kể cả `[]`) → route hỏi thêm ô `order.passenger.write`.
   */
  passengers: HanhKhachHopLe[] | null;
  /** Thân có khoá `legs` ở dịch vụ (thân mới) — false = đường tương thích (trộn `pickupTime`/`pickupPlace` cũ vào chặng đang lưu, R2b). */
  legsGiven: boolean;
}

export type { ChangHopLe, HanhKhachHopLe };

/**
 * Chặng SẼ LƯU của từng dịch vụ (ADR-0047 A1). Thân MỚI (`services[].legs` — mọi dịch vụ đều phải có khoá, hoặc không dịch vụ nào): kiểm từng chặng
 * (`kiemChang` — ngày đón trống → ngày đi, R4b), `id` phải là chặng CÒN HIỆU LỰC đang lưu của CHÍNH dịch vụ đó. Thân CŨ (không khoá `legs`): chặng đang
 * lưu dời theo ngày đi mới (`doiNgayChang`, R4e), rồi trộn `pickupTime`/`pickupPlace` cũ vào chặng chiều đi đầu (`tronChangCu`, R2b) — khoá vắng = giữ.
 * Điểm danh mục có đang dùng không là việc có I/O (`service.ts:resolveLegPlaces`, R7).
 */
function withLegs(rawServices: readonly unknown[], services: ValidService[], ctx: ServiceContext): { ok: true; services: ValidService[]; legsGiven: boolean } | Failure {
  const hasKey = rawServices.map((raw) => !!raw && typeof raw === "object" && "legs" in (raw as object));
  const legsGiven = hasKey.some(Boolean);
  if (legsGiven && !hasKey.every(Boolean)) return fail("Dữ liệu đưa đón không đồng nhất giữa các dịch vụ — hãy tải lại trang rồi thử lại.");
  const out: ValidService[] = [];
  for (const [i, sv] of services.entries()) {
    const raw = rawServices[i] as Record<string, unknown>;
    const stored = sv.id !== null ? ctx.storedTrips?.get(sv.id) : undefined;
    const at = `Dịch vụ ${i + 1}`;
    if (legsGiven) {
      if (!Array.isArray(raw.legs)) return fail(`${at}: danh sách lượt đưa đón không hợp lệ.`);
      if (raw.legs.length > MAX_CHANG_MOI_DICH_VU) return fail(`${at}: tối đa ${MAX_CHANG_MOI_DICH_VU} lượt đưa đón.`);
      const legs: ChangHopLe[] = [];
      const seen = new Set<string>();
      for (const [j, l] of raw.legs.entries()) {
        const k = kiemChang(l, { at: `${at}, lượt ${j + 1}`, departDate: sv.trip.departDate });
        if (!k.ok) return fail(k.message);
        // ADR-0218: số đổi phí đưa đón của văn phòng — kiểm lại MỌI giá trị (câu dùng chung với giao diện). Vắng khoá = giữ số đã lưu.
        const phi = docDoiPhiChang(l);
        if (!phi.ok) return fail(phi.message);
        if (k.value.id !== null) {
          if (!stored?.legs.some((x) => x.id === k.value.id)) return fail(`${at}, lượt ${j + 1}: lượt đưa đón không thuộc dịch vụ này — hãy tải lại trang rồi thử lại.`);
          if (seen.has(k.value.id)) return fail(`${at}, lượt ${j + 1}: trùng một lượt đưa đón khác.`);
          seen.add(k.value.id);
        }
        legs.push(phi.co ? { ...k.value, doiPhi: phi.doiPhi } : k.value);
      }
      out.push({ ...sv, legs });
    } else {
      const shifted = stored ? doiNgayChang(stored.legs, stored.departDate, sv.trip.departDate) : [];
      const cu = { pickupTime: "pickupTime" in raw ? sv.trip.pickupTime : undefined, pickupPlace: "pickupPlace" in raw ? sv.trip.pickupPlace : undefined };
      out.push({ ...sv, legs: tronChangCu(shifted, cu, sv.trip.departDate).legs });
    }
  }
  return { ok: true, services: out, legsGiven };
}

/**
 * Khoá `doiPhi` của MỘT chặng trong thân lập / lưu nháp (ADR-0218 Đ1.5): vắng ⇒ `co: false` (giữ số đổi đã lưu); `null` ⇒ bỏ đổi tay; khác ⇒ `kiemDoiPhi` (đơn giá số nguyên 0–5.000.000 — 0 được nhận —,
 * lý do không rỗng ≤ 300 ký tự; sai ⇒ câu dùng chung của src/shared/phi-don-gia-goc.ts).
 */
function docDoiPhiChang(l: unknown): { ok: true; co: false } | { ok: true; co: true; doiPhi: DoiPhi | null } | Failure {
  const v = (l as Record<string, unknown>).doiPhi;
  if (v === undefined) return { ok: true, co: false };
  if (v === null) return { ok: true, co: true, doiPhi: null };
  const k = kiemDoiPhi(v);
  if (!k.ok) return fail(k.cau);
  return { ok: true, co: true, doiPhi: k.doiPhi };
}

/**
 * Thân yêu cầu CÓ KHOÁ `doiPhi` HOẶC `phiDon` ở bất kỳ đâu, dưới bất kỳ giá trị nào — kể cả `null` (ADR-0218 Đ1.5; ADR-0214 Đ2 ruling P4 + P4b): tài khoản Đối tác gửi kèm ⇒ route trả 400
 * `transfer_fee_not_allowed` (ưu tiên hơn `client_outdated`) — áp ở mọi đường ghi (lập, lưu nháp, sửa chặng, sửa chuyến, Gửi đơn, Còn vé), quét thân GỐC (trước khi «Ẩn thông tin khách» viết lại thân).
 * P4b: `null` = «bỏ đổi» trên nháp, nên nhận `null` từ Đối tác là để họ XOÁ số văn phòng đã đổi. Giao diện của Đối tác không gửi hai khoá này. Giới hạn độ sâu.
 */
export function coPhiDonTrongThan(raw: unknown, sau = 0): boolean { return coKhoaTrongThan(raw, ["doiPhi", "phiDon"], sau); }
/** Thân CÓ KHOÁ `phiDon` (kiểu cũ: danh sách mức của ADR-0214) ⇒ trình duyệt còn bản cũ ⇒ 400 `client_outdated` (câu `CAU_BAN_CU`); không lặng lẽ bỏ qua. */
export function coPhiDonKieuCu(raw: unknown, sau = 0): boolean { return coKhoaTrongThan(raw, ["phiDon"], sau); }
function coKhoaTrongThan(raw: unknown, khoa: readonly string[], sau: number): boolean {
  if (sau > 6 || raw === null || typeof raw !== "object") return false;
  if (Array.isArray(raw)) return raw.some((x) => coKhoaTrongThan(x, khoa, sau + 1));
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (khoa.includes(k)) return true;
    if (coKhoaTrongThan(v, khoa, sau + 1)) return true;
  }
  return false;
}

export type Failure = { ok: false; message: string; code?: ServiceFailure["code"] | "client_outdated"; details?: unknown };
export type Validated = { ok: true; value: ValidOrder } | Failure;

const fail = (message: string): Failure => ({ ok: false, message });

const PHONE_RE = /^\+?[0-9][0-9 .\-]{6,18}[0-9]$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Người phụ trách do người lập CHỌN ngay lúc lập đơn — trường tuỳ chọn `handlerStaffId` của thân `POST /api/orders` (ADR-0030 S20-4, ADR-0020 điều 1).
 * `hasHandlerPick`: trường CÓ MẶT (khác `undefined` và `null`) — route hỏi quyền chọn (`dispatch.assign`) NGAY khi thấy có mặt, trước khi kiểm dạng,
 * nên Thực tập/Đối tác gửi kèm bất cứ giá trị gì (kể cả chuỗi rỗng) đều 403, không phải 400. Vắng hoặc `null` = không chọn: đơn chờ người nhận (form cũ
 * trong bộ nhớ đệm của ứng dụng không gửi trường này — không vỡ). Luật "ai đủ điều kiện được chọn" KHÔNG ở đây: module dispatch quyết (`checkAssignee`).
 */
export const hasHandlerPick = (body: Record<string, unknown> | null): boolean => body !== null && body.handlerStaffId !== undefined && body.handlerStaffId !== null;

/** Dạng của `handlerStaffId`: vắng/`null` → không chọn (`staffId: null`); có mặt thì phải là mã tài khoản (UUID). */
export function parseHandlerPick(body: Record<string, unknown> | null): { ok: true; staffId: string | null } | Failure {
  if (!hasHandlerPick(body)) return { ok: true, staffId: null };
  const v = body!.handlerStaffId;
  if (typeof v !== "string" || !UUID_RE.test(v)) return fail("Người phụ trách được chọn không hợp lệ. Hãy chọn lại hướng dẫn viên.");
  return { ok: true, staffId: v };
}

/**
 * Bán hàng người lập MỜI lúc lập / sửa nháp (ADR-0142 L1) — trường tuỳ chọn `banHangMoiStaffId`: vắng ⇒ `co: false` (GIỮ lời mời đang lưu, khuôn «giữ bên đặt cũ» của `noBookerKeys`; form cũ không gửi
 * trường này không xoá lời mời); `null` ⇒ xoá ý định; chuỗi ⇒ mã tài khoản (UUID) phải qua `kiemBanHangMoi` ở route. Dạng sai ⇒ lỗi (route trả 400 `invalid_invitee`).
 */
export function parseBanHangMoi(body: Record<string, unknown> | null): { ok: true; co: boolean; staffId: string | null } | Failure {
  if (body === null || !("banHangMoiStaffId" in body) || body.banHangMoiStaffId === undefined) return { ok: true, co: false, staffId: null };
  const v = body.banHangMoiStaffId;
  if (v === null) return { ok: true, co: true, staffId: null };
  if (typeof v !== "string" || !UUID_RE.test(v)) return fail("Bán hàng được mời không hợp lệ. Hãy chọn lại.");
  return { ok: true, co: true, staffId: v };
}

/**
 * ADR-0253 Đ2.5: khoá `diemDen` của thân lập / sửa đơn / tính thử. Vắng (hoặc `undefined`, `null`) ⇒ `ma: null` — lập đơn dùng điểm đến mặc định, sửa đơn GIỮ điểm đến đang lưu
 * (thân cũ vẫn chạy). Sai dạng ⇒ lỗi (cùng câu với mã không có trong danh sách). Mã có thật / đang bật do route tra danh sách (`diemDenChoLenh`).
 */
export function docDiemDen(body: unknown): { ok: true; ma: string | null } | Failure {
  if (body === null || typeof body !== "object" || Array.isArray(body)) return { ok: true, ma: null };
  const v = (body as Record<string, unknown>).diemDen;
  if (v === undefined || v === null) return { ok: true, ma: null };
  if (typeof v !== "string" || !MA_DIEM_DEN_RE.test(v)) return fail(CAU_DIEM_DEN_KHONG_CO);
  return { ok: true, ma: v };
}

/** Tên + SĐT khách (bản chụp trên đơn) — dùng chung cho tạo/sửa đơn và đổi khách. */
function validateCustomer(b: Record<string, unknown>): { ok: true; name: string; phone: string } | Failure {
  const name = text(b.customerName, "Tên khách hàng", 200, true);
  if (name.error) return fail(name.error);
  const phone = text(b.customerPhone, "Số điện thoại khách", 30, true);
  if (phone.error) return fail(phone.error);
  const phoneValue = phone.value!.replace(/\s+/g, " ");
  if (!PHONE_RE.test(phoneValue)) return fail("Số điện thoại khách không hợp lệ.");
  return { ok: true, name: name.value!, phone: phoneValue };
}

/**
 * Khối giữa của `validateOrder`, phần (1) «dịch vụ và chặng» (ADR-0243 Đ1, phán quyết R1): kiểm từng dịch vụ, một ngày đi, có người lớn, khoá `pickupChoice` đồng nhất, rồi ghép chặng
 * (`withLegs`). Tách NGUYÊN VĂN để route tính thử dùng ĐÚNG các luật của lệnh lập đơn — thứ tự câu báo lỗi không đổi.
 */
function dichVuVaChang(b: Record<string, unknown>, ctx: ServiceContext): { ok: true; services: ValidService[]; legsGiven: boolean } | Failure {
  if (!Array.isArray(b.services) || b.services.length === 0) return fail("Đơn cần ít nhất một dịch vụ.");
  if (b.services.length > MAX_SERVICES) return fail(`Đơn tối đa ${MAX_SERVICES} dịch vụ.`);

  const services: ValidService[] = [];
  const usedIds = new Set<string>();
  for (const [i, raw] of b.services.entries()) {
    const r = validateService(raw, i, ctx);
    if (!r.ok) return r;
    if (r.value.id !== null) {
      if (usedIds.has(r.value.id)) return fail(`Dịch vụ ${i + 1}: trùng một dịch vụ đã lưu.`);
      usedIds.add(r.value.id);
    }
    services.push(r.value);
  }
  // ADR-0253 Đ2.5: mỗi dòng dịch vụ DANH MỤC phải thuộc đúng điểm đến của đơn; dòng nhập tay không kiểm. Ngữ cảnh thiếu hai khoá ⇒ không xét (bài thuần cũ).
  const ddDichVu = ctx.diemDenCuaDichVu;
  const ddDon = ctx.diemDenCuaDon;
  if (ddDichVu !== undefined && ddDon !== undefined && services.some((s) => s.catalogCode !== null && ddDichVu.get(s.catalogCode) !== ddDon)) return fail(CAU_DICH_VU_KHAC_DIEM_DEN);
  if (!sameDepartDate(services.map((s) => s.trip.departDate))) return fail(ONE_DATE_MESSAGE); // ADR-0021
  // ADR-0114 D3: mỗi đơn có ít nhất một người lớn đi cùng, tính trên CẢ ĐƠN (người cao tuổi là người đi kèm; dịch vụ nhập tay / theo nhóm: ô số khách ở `adult`).
  // Lập đơn VÀ lưu nháp cùng đi qua đây; cửa chuyển sang xác nhận (index.ts) và sửa số khách (money-adjustment.ts `planMoneyEdit`) là hai cửa còn lại.
  if (donThieuNguoiLon(services.map((s) => s.pax))) return fail(CAU_THIEU_NGUOI_LON);
  // ADR-0134 Đ7 (khuôn `withLegs`): khoá `pickupChoice` có ở MỌI dịch vụ hoặc không dịch vụ nào — không có = máy chưa tải bản mới (giữ giá trị đang lưu của dịch vụ, dịch vụ mới NULL — không lỗi);
  // trộn = thân hỏng giữa chừng → 400. Bắt buộc chọn chỉ ở cửa xác nhận (`thieuChonDon`, index.ts), không ở đây.
  const coKhoaChonDon = b.services.map((raw) => !!raw && typeof raw === "object" && "pickupChoice" in (raw as object));
  if (coKhoaChonDon.some(Boolean) && !coKhoaChonDon.every(Boolean)) return fail("Dữ liệu chọn đưa đón không đồng nhất giữa các dịch vụ — hãy tải lại trang rồi thử lại.");
  const withLegsResult = withLegs(b.services, services, ctx);
  if (!withLegsResult.ok) return withLegsResult;
  return { ok: true, services: withLegsResult.services, legsGiven: withLegsResult.legsGiven };
}

/** Khối giữa của `validateOrder`, phần (2) «cộng dòng» (phán quyết R1): mọi dòng tiền của mọi dịch vụ và tạm tính dòng dịch vụ (trần số dòng, trần tổng). */
function congDong(services: readonly ValidService[]): { ok: true; items: ValidItem[]; subtotal: number } | Failure {
  const items = services.flatMap((s) => s.items);
  if (items.length > MAX_LINES_PER_ORDER) return fail(`Đơn tối đa ${MAX_LINES_PER_ORDER} dòng tiền.`);
  let subtotal = 0;
  for (const it of items) {
    subtotal += it.lineTotal;
    if (subtotal > MAX_AMOUNT) return fail("Tổng tiền vượt giới hạn.");
  }
  return { ok: true, items, subtotal };
}

/** Dịch vụ, dòng tiền và tạm tính của thân lập đơn — phần của `validateOrder` mà route tính thử cần (ADR-0243 Đ1): không đòi khách, bên đặt, giảm giá, hành khách. */
export type DichVuCuaThan = Pick<ValidOrder, "services" | "items" | "subtotal">;
export function kiemDichVuCuaThan(b: Record<string, unknown>, ctx: ServiceContext): { ok: true; value: DichVuCuaThan } | Failure {
  const dv = dichVuVaChang(b, ctx);
  if (!dv.ok) return dv;
  const tien = congDong(dv.services);
  if (!tien.ok) return tien;
  return { ok: true, value: { services: dv.services, items: tien.items, subtotal: tien.subtotal } };
}

export function validateOrder(input: unknown, ctx: ServiceContext): Validated {
  if (!input || typeof input !== "object" || Array.isArray(input)) return fail("Dữ liệu đơn không hợp lệ.");
  const b = input as Record<string, unknown>;
  // Tab mở từ trước khi triển khai vẫn gửi `items` phẳng kiểu cũ.
  if (b.services === undefined && Array.isArray(b.items)) return { ok: false, code: "client_outdated", message: "Trang đã cũ, hãy tải lại trang rồi thử lại." };

  const customer = validateCustomer(b);
  if (!customer.ok) return customer;
  const email = text(b.customerEmail, "Email khách", 200, false);
  if (email.error) return fail(email.error);
  if (email.value && !EMAIL_RE.test(email.value)) return fail("Email khách không hợp lệ.");
  const note = text(b.customerNote, "Ghi chú khách", 2000, false);
  if (note.error) return fail(note.error);
  const paymentNote = text(b.paymentNote, "Ghi chú thanh toán", 1000, false);
  if (paymentNote.error) return fail(paymentNote.error);
  const booker = parseBooker(b.bookerPartyId, b.newBooker);
  if (!booker.ok) return fail(booker.message);

  const dv = dichVuVaChang(b, ctx);
  if (!dv.ok) return dv;
  const { services } = dv;
  let passengers: HanhKhachHopLe[] | null = null;
  if ("passengers" in b) {
    const p = kiemDanhSachHanhKhach(b.passengers, ctx.today ?? vnToday(new Date()));
    if (!p.ok) return fail(p.message);
    for (const [i, x] of p.value.entries()) {
      if (x.id !== null && !ctx.storedPassengerIds?.has(x.id)) return fail(`Hành khách ${i + 1}: không thuộc đơn này — hãy tải lại trang rồi thử lại.`);
    }
    passengers = p.value;
  }
  const tien = congDong(services);
  if (!tien.ok) return tien;
  const { items, subtotal } = tien;

  const discount = int(b.discount, "Giảm giá", 0, MAX_AMOUNT, 0);
  if (discount.error) return fail(discount.error);
  if (discount.value > subtotal) return fail(CAU_GIAM_GIA_VUOT_TIEN_DICH_VU); // `subtotal` ở đây là tổng dòng dịch vụ (phí đưa đón cộng ở route sau)
  const total = subtotal - discount.value;
  const datCoc = docLoiKhai(b.declaredDeposit);
  if (!datCoc.ok) return fail(datCoc.message);
  const thuHo = docThuHo(b.nhoThuHo);
  if (!thuHo.ok) return fail(thuHo.message);
  if (b.paymentTerm !== undefined && b.paymentTerm !== null && b.paymentTerm !== "PREPAID" && b.paymentTerm !== "CREDIT") return fail("Hình thức thanh toán không hợp lệ.");
  if (b.traLucCheckin !== undefined && b.traLucCheckin !== null && typeof b.traLucCheckin !== "boolean") return fail("Lựa chọn «Trả lúc check-in» không hợp lệ.");

  // Sổ tiền lượt 1 (ADR-0026 đ9): tiền trả trước KHÔNG còn nằm trong đơn — trình duyệt ghi KHOẢN THU ở bước hai (billing) sau khi đơn đã lưu. Trang lập
  // đơn CŨ (bộ nhớ đệm PWA chưa tải bản mới) còn gửi khoản trả trước trong thân đơn → từ chối rõ ràng thay vì lặng lẽ bỏ mất số tiền đó.
  if (typeof b.depositAmount === "number" && b.depositAmount > 0) {
    return { ok: false, code: "client_outdated", message: "Trang lập đơn đã cũ — tải lại trang rồi nhập tiền trả trước ở mục Thanh toán." };
  }

  return {
    ok: true,
    value: {
      customerName: customer.name,
      customerPhone: customer.phone,
      customerEmail: email.value,
      customerNote: note.value,
      booker: booker.value,
      services,
      items,
      subtotal,
      discount: discount.value,
      total,
      paymentNote: paymentNote.value,
      declaredDeposit: datCoc.value,
      nhoThuHo: thuHo.value,
      daXemThuHo: thuHo.value === null ? null : thuHo.value > 0 || b.daXemThuHo === true,
      paymentTerm: b.paymentTerm === "PREPAID" || b.paymentTerm === "CREDIT" ? b.paymentTerm : null,
      traLucCheckin: typeof b.traLucCheckin === "boolean" ? b.traLucCheckin : null,
      expectedUpdatedAt: typeof b.expectedUpdatedAt === "string" && b.expectedUpdatedAt ? b.expectedUpdatedAt : null,
      passengers,
      legsGiven: dv.legsGiven,
    },
  };
}

export interface ValidBookerChange {
  customerName: string;
  customerPhone: string;
  booker: BookerInput;
  expectedUpdatedAt: string;
  /** Hai số của khách mà người bấm đã xác nhận (đơn theo luật sổ mới, lời chủ 25/12/2026); null = chưa xác nhận. */
  tienKhach: HaiSoCuaKhach | null;
}

/** `tienKhach` của thân đổi khách: phải đủ CẢ hai số (xác nhận một nửa là chưa xác nhận); vắng ⇒ null. */
function docHaiSo(raw: unknown): { ok: true; value: HaiSoCuaKhach | null } | Failure {
  if (raw === undefined || raw === null) return { ok: true, value: null };
  const b = (typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const [k, x] = [docLoiKhai(b.declaredDeposit), docThuHo(b.nhoThuHo)];
  if (!k.ok) return fail(k.message);
  if (!x.ok) return fail(x.message);
  return k.value === null || x.value === null ? fail(CHU_SO_MOI.suaTienKhachThieu) : { ok: true, value: { k: k.value, x: x.value } };
}

/** `PUT /api/orders/:id/booker` (ADR-0011 điều 2): tên/SĐT trên đơn + người đặt + mốc khoá lạc quan. */
export function validateBookerChange(input: unknown): { ok: true; value: ValidBookerChange } | Failure {
  if (!input || typeof input !== "object" || Array.isArray(input)) return fail("Dữ liệu đổi khách không hợp lệ.");
  const b = input as Record<string, unknown>;
  const customer = validateCustomer(b);
  if (!customer.ok) return customer;
  const booker = parseBooker(b.bookerPartyId, b.newBooker);
  if (!booker.ok) return fail(booker.message);
  if (typeof b.expectedUpdatedAt !== "string" || !b.expectedUpdatedAt) return fail("Thiếu expectedUpdatedAt (mốc cập nhật của đơn mà trang đã đọc).");
  const tienKhach = docHaiSo(b.tienKhach);
  if (!tienKhach.ok) return tienKhach;
  return { ok: true, value: { customerName: customer.name, customerPhone: customer.phone, booker: booker.value, expectedUpdatedAt: b.expectedUpdatedAt, tienKhach: tienKhach.value } };
}

// draft → confirmed → cancelled, hoặc draft → cancelled. Không có đường quay lại (§2.3).
const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  draft: ["confirmed", "cancelled"],
  confirmed: ["cancelled"],
  cancelled: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function isOrderStatus(v: unknown): v is OrderStatus {
  return v === "draft" || v === "confirmed" || v === "cancelled";
}

/** Tiền tố mã đơn `TD-YYYYMMDD-`; số thứ tự NNNN do repository sinh trong câu INSERT. Ngày tính theo giờ Việt Nam (UTC+7) để đơn cuối ngày không nhảy sang ngày UTC khác. */
export function orderCodePrefix(now: Date): string {
  return `TD-${vnToday(now).replaceAll("-", "")}-`;
}

// ---- Đưa đón theo nhóm dịch vụ (ADR-0118 Đ3) ----------------------------------------------------------------------------------------------------

/**
 * Cửa nào đang bị chốt chặn — chỉ để chọn câu hướng dẫn: `luu` (lập / lưu nháp: chặng đi trong thân), `sua` (đơn đã có: thêm / sửa / thay chặng, sửa chuyến), `xac-nhan`
 * (người lập: Xác nhận đơn, Gửi xác nhận, Gửi đơn), `xet-duyet` (người xét duyệt bấm Còn vé — không sửa được nháp của người khác, ADR-0135, nên câu nói người lập Rút lại).
 */
export type CuaDuaDon = "luu" | "sua" | "xac-nhan" | "xet-duyet";

const HUONG_DAN_DUA_DON: Record<CuaDuaDon, string> = {
  luu: "Bỏ lượt đưa đón của dịch vụ đó khỏi đơn rồi lưu lại.",
  sua: "Lượt đang có chỉ còn bỏ được (nút Bỏ lượt), không thêm hay sửa. Muốn có đưa đón, nhờ Quản trị bật lại «Có đưa đón» của nhóm ở trang Dịch vụ & giá.",
  "xac-nhan": "Bỏ lượt đưa đón của dịch vụ đó khỏi đơn nháp (chọn Không đón), lưu rồi gửi lại.",
  "xet-duyet": "Người lập đơn cần Rút lại yêu cầu, bỏ lượt đưa đón của dịch vụ đó rồi gửi lại.",
};

/** ADR-0149 Ruling R-0149-B: ở cửa `sua`, khi có dịch vụ bị chặn vì ô RIÊNG thì câu hướng dẫn không được chỉ nói «bật lại nhóm». */
const HUONG_DAN_SUA_RIENG = "Lượt đang có chỉ còn bỏ được (nút Bỏ lượt), không thêm hay sửa. Muốn có đưa đón, nhờ Quản trị đổi cài đặt đưa đón của nhóm hoặc của dịch vụ ở trang Dịch vụ & giá.";

/**
 * Câu báo `transfer_disabled` (ADR-0118 Đ3): nêu TÊN dịch vụ và TÊN nhóm, rồi cách sửa. `nhom` null (không đọc được tên) → bỏ phần «(nhóm …)».
 * ADR-0149 Đ1 (Ruling R-0149-B): dịch vụ có `rieng` = bị chặn vì ô «Không đón» của CHÍNH nó (không vì nhóm) → câu riêng; chỉ do nhóm thì câu giữ nguyên từng chữ như ADR-0118.
 */
export function cauNhomTatDuaDon(dichVu: readonly { ten: string; nhom: string | null; rieng?: boolean }[], cua: CuaDuaDon): string {
  const theoNhom = dichVu.filter((d) => !d.rieng);
  const rieng = dichVu.filter((d) => d.rieng);
  const cau: string[] = [];
  if (theoNhom.length > 0) cau.push(`Nhóm dịch vụ đã tắt đưa đón nên không ghi được lượt đưa đón cho: ${theoNhom.map((d) => (d.nhom === null ? `“${d.ten}”` : `“${d.ten}” (nhóm “${d.nhom}”)`)).join(", ")}.`);
  if (rieng.length > 0) cau.push(`Dịch vụ đã đặt «Không đón» nên không ghi được lượt đưa đón cho: ${rieng.map((d) => `“${d.ten}”`).join(", ")}.`);
  cau.push(cua === "sua" && rieng.length > 0 ? HUONG_DAN_SUA_RIENG : HUONG_DAN_DUA_DON[cua]);
  return cau.join(" ");
}

/** Dịch vụ CÓ mã danh mục (nhập tay: `catalogCode` rỗng — luôn cho đưa đón) và CÓ chặng mở: những dịch vụ cần hỏi cờ nhóm. */
export function dichVuCanHoiDuaDon<T extends { catalogCode: string | null; legs: readonly unknown[] }>(services: readonly T[]): (T & { catalogCode: string })[] {
  return services.filter((s): s is T & { catalogCode: string } => s.catalogCode !== null && s.legs.length > 0);
}
