// Module dispatch — phân công (ADR-0006). Đợt này chỉ có NGƯỜI PHỤ TRÁCH đơn (dòng `HANDLE` hạt đơn của `dsp_assignment`): người nhận trách nhiệm chăm sóc khách
// (gọi xác nhận, đón), đổi được, và SỬA ĐƯỢC ĐƠN như người lập (ADR-0009). Đơn mới KHÔNG tự gắn người lập (ADR-0030 S20-4, ADR-0020 điều 1, Q-C): người lập
// CHỌN người phụ trách ngay trong form (có hiệu lực ngay, cùng lô tạo đơn — `newOrderHandler`), không chọn thì đơn chờ người nhận (`dispatch.claim`).
// Nhiệm vụ đón/lái cano, gán theo dịch vụ: N2.
// Route: GET /api/dispatch/handlers, GET /api/dispatch/assignees, PUT /api/orders/:id/handler (đường dẫn dưới /api/orders/:id/ vì là thao tác trên MỘT đơn;
// router khớp theo đoạn nên không đụng route của `orders`).
// Chiều phụ thuộc (ADR-0006 điều 8): dispatch → orders, staff, audit. `orders` KHÔNG import `dispatch` và không đọc view `v_dsp_*` (ADR-0030 S20-13,
// `src/architecture.test.ts` canh): gốc lắp ráp (src/index.ts) tiêm `isOrderHandler`, `newOrderHandler`, `ordersWithHandler` và `handledOrderIdsOf`
// vào ctx (ADR-0007 điều 4(b)). Ghi nhật ký và đổi dữ liệu trong cùng một db.batch() (`handlerChangeStatements`, `newOrderHandlerStatements`).
import { cancelOrderByHandler, donThanhVienCungToChuc, donDaXoaHan, donTrongThungRac, editMoneyAsHandler, findOrderDepartDates, findOrderOwner, getMyAssignments, laDonLuatSoMoi } from "../orders";
import { CHU_SO_MOI } from "../../shared/so-luong-a-chu";
import { auditStatement, donDuocTraLai } from "../audit";
import { getStaffAccount, listStaffAccounts } from "../staff";
import { hoSoDaXoaTrongDs } from "../parties";
import type {
  AssigneeDto, AssigneesResponse, ConLaiTuChoiResponse, HandlerCancelResponse, HandlerDto, HandlerMoneyEditResponse, HandlerRefuseResponse, HandlersResponse,
  HanMucCaiDatResponse, HanMucDatLaiResponse, HanMucTuChoiNguoiDto, HanMucTuChoiResponse, MyAssignmentsResponse, SetHandlerResponse, StaffAccount, TuChoiTruocResponse,
} from "../../shared/contracts";
import { assigneeRoleLabel } from "../../shared/assignee-pick";
import { duocGiaoTheoO } from "../../shared/ban-hang-phu-trach";
import { thayDoiCuaHandler, type TrangThaiPhuTrach } from "../../shared/bang-tin";
import { UUID_RE, error, json, readJson } from "../../shared/http";
import { CAU_DIEM_DEN_KHONG_CO, MA_DIEM_DEN_RE } from "../../shared/diem-den";
import { CAU_DA_XOA, HTTP_DA_XOA, MA_DA_XOA } from "../../shared/thung-rac";
import { can, hasPermission, holdsPartner, MATRIX, seesOnlyAssignedOrders } from "../../shared/permissions";
import { chanDoiTacHuy, chanDoiTacSuaSoKhach } from "../../shared/chan-doi-tac-huy";
import { lyDoHuyCuaHdv } from "../../shared/ly-do-huy";
import { docLyDoTuChoi } from "../../shared/ly-do-tu-choi";
import { chiNguoiLapGhiNhap } from "../../shared/xem-don-nhap";
import { route, type AppModule, type BanHangNoi, type NewOrderHandler } from "../../shared/router";
import { tripDeparted, tuChoiQuaMuon } from "../../shared/trip-rules";
import { vnToday } from "../../shared/vn-date";
import { donDaXoaTrong, donTheoDiemDen, findHandledOrderIds, findHandlerOf, findHandlersOf, guardHandlerStatement, isHandler, orderDelivered, soDonDangPhuTrach, type HandlerRow } from "./repository";
import {
  CANCEL_REASON_LABEL, checkAssignee, handlerChangeVerdict, isDeliveredLock, isOpenHandlerCollision, parseCancelReason, parseOrderIds, parseSetHandler,
} from "./rules";
import * as banHang from "./ban-hang";
import { banHangRoutes } from "./ban-hang-route";
import * as banHangMoi from "./ban-hang-moi";
import { handlerChangeStatements, ketQuaTuChoi, newOrderHandlerStatements, refuseStatements } from "./service";
import {
  caiDatHienHanh, chenAbortSauStatement, chenCaiDatStatement, chenResetStatement, demTheoNguoi, demTuChoiCua, mocCaiDatMoiNhat, tuChoiCuaDon,
} from "./han-muc-repo";
import {
  CAU_HET_LUOT, biGioiHanTuChoi, conLai, dauTuanIso, docCaiDat, moTaChamHanMuc, moTaDatLai, moTaDoiCaiDat, quyetDinhHanMuc, type CaiDatHanMuc,
} from "../../shared/han-muc-tu-choi";
import type { MaLyDoTuChoi } from "../../shared/ly-do-tu-choi";
import { laDoiTacTraSau } from "../../shared/tra-sau";

const toDto = (r: HandlerRow): HandlerDto => ({ partyId: r.party_id, staffId: r.staff_id, name: r.label });

const NOT_FOUND = () => error(404, "not_found", "Không tìm thấy đơn.");
const FORBIDDEN = () =>
  error(403, "forbidden", "Chỉ người lập đơn, Hướng dẫn viên hiện tại hoặc quản trị viên mới được đổi Hướng dẫn viên. Đơn chưa có Hướng dẫn viên thì nhân viên bán hàng hoặc hướng dẫn viên nhận cho chính mình được.");
/** Từ chối XEM (người phụ trách của mọi đơn, liên hệ khách của "Việc của tôi" — ADR-0019 điều 2). */
const VIEW_FORBIDDEN = () => error(403, "forbidden", "Tài khoản này không được xem thông tin này.");
/**
 * ADR-0238 Đ1 (Task 5): đường dẫn ĐỌC của đơn đã xoá («còn N lần Từ chối», lần Từ chối trước) ⇒ 410 «Dữ liệu này đã bị xoá». Gọi SAU mọi cổng của route (ghế không mở được đơn khi còn sống
 * giữ đúng mã cũ — không dò được); Toàn quyền (ô `data.restore`) mở thẳng được.
 */
async function chanDonDaXoa(db: D1Database, staff: Parameters<typeof can>[0], orderId: string): Promise<Response | null> {
  return (!can(staff, "data.restore") && (await donTrongThungRac(db, orderId))) || (await donDaXoaHan(db, orderId)) ? error(HTTP_DA_XOA, MA_DA_XOA, CAU_DA_XOA) : null;
}
const NO_CHANGE = () => error(409, "no_change", "Người này đang phụ trách đơn rồi.");
const STALE = () => error(409, "stale", "Hướng dẫn viên của đơn vừa được người khác đổi, hãy tải lại rồi thử lại.");
const CANCEL_FORBIDDEN = () => error(403, "forbidden", "Chỉ hướng dẫn viên đang phụ trách đơn mới huỷ được đơn theo cách này.");
const NOT_CONFIRMED = () => error(409, "not_editable", "Chỉ huỷ được đơn đã xác nhận qua đường này; đơn chưa xác nhận hoặc đã huỷ không dùng được.");
const DEPARTED = () => error(409, "departed", "Tour đã qua ngày đi — hướng dẫn viên không huỷ được nữa. Nhờ văn phòng huỷ nếu cần.");
const MONEY_EDIT_DEPARTED = () => error(409, "departed", "Đơn đã qua ngày đi — không sửa số khách được nữa. Cần sửa, nhờ tài khoản Quản trị hệ thống.");
const HANDLER_RACED = () => error(409, "stale", "Đơn vừa được người khác đổi, hãy tải lại rồi thử lại.");
/** Chốt "Nhận" (ADR-0030 S20-5, lệch có chủ ý 5.1 — `docs/SYSTEM-DESIGN.md` §16): áp CHỈ cho tự nhận đơn chưa có người, không áp cho "giao". */
const CLAIM_PARTNER_FORBIDDEN = () => error(403, "forbidden", "Tài khoản có quyền Đối tác không làm Hướng dẫn viên được.");
const CLAIM_CANCELLED = () => error(409, "cancelled", "Đơn đã huỷ, không nhận được.");
const CLAIM_DEPARTED = () => error(409, "departed", "Tour đã qua ngày đi, không nhận được.");
const MONEY_EDIT_FORBIDDEN = () => error(403, "forbidden", "Chỉ hướng dẫn viên đang phụ trách đơn mới sửa được số khách theo cách này.");
const MONEY_EDIT_NOT_CONFIRMED = () => error(409, "not_editable", "Chỉ sửa được số khách của đơn đã xác nhận qua đường này.");
const MONEY_EDIT_STALE = () => error(409, "stale", "Đơn vừa được sửa bởi người khác, hãy tải lại rồi thử lại.");
/** Sổ tiền lượt 1 (ADR-0025 đ5, bản làm mới §3 mục 12): đơn đã "Đã giao – đã thu đủ" — không đổi / nhận người phụ trách, không huỷ, không sửa số khách. */
/** Nút «Từ chối» (ADR-0030 điều 1). */
const REFUSE_FORBIDDEN = () => error(403, "forbidden", "Chỉ người đang phụ trách đơn mới trả được đơn này.");
const REFUSE_NOT_CONFIRMED = () => error(409, "order_not_confirmed", "Đơn chưa xác nhận — báo người lập đơn đổi Hướng dẫn viên.");
const REFUSE_CANCELLED = () => error(409, "cancelled", "Đơn đã huỷ, không cần trả đơn.");
const REFUSE_TOO_LATE = () => error(409, "too_late", "Đơn đi hôm nay hoặc ngày mai — không trả được nữa. Gọi văn phòng để đổi người.");
/** ADR-0032 điều 5: hết lượt Từ chối — câu nguyên văn ADR. */
const REFUSE_LIMIT = () => error(409, "refuse_limit", CAU_HET_LUOT);
/** ADR-0032 (G6): không có dòng cài đặt hạn mức hiệu lực — không đoán con số (khuôn mốc 6 giờ). Thực tế không xảy ra (dòng gieo + trigger cấm xoá + R-DSP-7). */
const REFUSE_POLICY_MISSING = () => error(503, "refuse_policy_missing", "Chưa có cài đặt hạn mức Từ chối — báo Quản trị hệ thống.");
/** ADR-0283 Đ9: đơn theo luật sổ mới thì câu trỏ sang yêu cầu điều chỉnh («Sửa khoản thu đã ghi» không dùng được sau bước chốt); đơn khác giữ câu cũ. Chỉ hỏi đơn thuộc luật nào (`laDonLuatSoMoi`), không lấy hai số của khách. */
const DA_GIAO = async (db: D1Database, orderId: string) =>
  error(409, "order_delivered", `Đơn đã ở bước Đối tác đã trả đủ: không sửa, huỷ hay đổi Hướng dẫn viên được nữa. ${(await laDonLuatSoMoi(db, orderId)) ? CHU_SO_MOI.sauChotDuongSua : "Sai sót thì Kế toán dùng “Sửa khoản thu đã ghi”."}`);

/**
 * Nhật ký `refuse_limit_hit` (ADR-0032 điều 5, 6) — LÔ RIÊNG một câu, sau khi đã biết lý do. `detail` chỉ số + chế độ (không tên, không SĐT).
 * KHÔNG BAO GIỜ NÉM (vá sau kiểm độc lập 2026-10-23): nhánh «Chỉ đo» gọi SAU khi lô Từ chối đã thắng — lỗi ở đây mà ném thì người dùng nhận 500 dù đơn đã trả và
 * Bảng tin không phát; nhánh «Chặn» vẫn phải trả 409 `refuse_limit`. Lỗi chỉ ghi ra console theo khuôn có sẵn (mã sự kiện + thông điệp lỗi, không số liệu người).
 */
async function ghiChamHanMuc(db: D1Database, staffId: string, orderId: string, at: string, d: { cs: CaiDatHanMuc; dem: { chuoi: number; tuan: number } }): Promise<void> {
  try {
    await db.batch([auditStatement(db, { staffId, action: "refuse_limit_hit", at, orderId, detail: moTaChamHanMuc(d.cs, d.dem) })]);
  } catch (e) {
    console.error(JSON.stringify({ level: "error", event: "refuse_limit_log_failed", message: e instanceof Error ? e.message : String(e) }));
  }
}

/**
 * Danh sách người của bảng hạn mức / «Đặt lại» (ADR-0032 điều 7, 8; G4): tài khoản ĐANG HOẠT ĐỘNG có quyền Hướng dẫn viên và có hồ sơ (kể cả tài khoản lai —
 * hiện «không áp hạn mức»), theo thứ tự tên của module staff, mỗi hồ sơ một dòng. Câu hỏi DANH TÍNH (có quyền FIELD), không phải ô MATRIX.
 */
async function nguoiHanMuc(db: D1Database): Promise<(StaffAccount & { partyId: string })[]> {
  const thay = new Set<string>();
  return (await listStaffAccounts(db)).filter((a): a is StaffAccount & { partyId: string } => {
    if (!a.active || !a.partyId || !a.permissions.includes("FIELD") || thay.has(a.partyId)) return false;
    thay.add(a.partyId);
    return true;
  });
}
const HDV_NOT_FOUND = () => error(404, "not_found", "Không tìm thấy hướng dẫn viên.");
const HAN_MUC_FORBIDDEN = () => error(403, "forbidden", "Chỉ Quản trị hệ thống đổi được hạn mức Từ chối.");

/** Người dùng `staffId` có phải người phụ trách ĐANG MỞ của đơn `orderId` không. Gốc lắp ráp tiêm vào `ctx.isAssigned` (ADR-0007 điều 4(b)). */
export const isOrderHandler = (db: D1Database, staffId: string, orderId: string): Promise<boolean> => isHandler(db, staffId, orderId);

/**
 * Trong các đơn `orderIds`, đơn nào ĐANG có người phụ trách (dòng `HANDLE` đang mở — kể cả khi người phụ trách là hồ sơ không có tài khoản). Gốc lắp ráp
 * tiêm vào `ctx.ordersWithHandler` (ADR-0030 S20-13, ADR-0007 điều 4(b)): `orders` hỏi hàm này thay vì tự đọc view của dispatch (câu đếm "Chưa phụ trách"
 * của Trang chủ; hàng chờ nhận của lượt sau). Dùng lại câu `findHandlersOf` (json_each — câu SQL tĩnh dù số id đổi), không SQL mới. Mảng rỗng → tập
 * rỗng, không truy vấn. GIỚI HẠN ĐÃ BIẾT: không cắt lô — cả mảng id đi trong MỘT tham số JSON, lớn dần theo số đơn nơi gọi đưa vào (Trang chủ: mọi đơn
 * chưa huỷ); khi số đó vượt vài nghìn thì phải xem lại (số đo ở chú thích khối 4 của `getDashboard`, `orders/repository.ts`).
 */
export async function ordersWithHandler(db: D1Database, orderIds: readonly string[]): Promise<Set<string>> {
  if (orderIds.length === 0) return new Set();
  return new Set((await findHandlersOf(db, orderIds)).map((r) => r.order_id));
}

/** Mọi đơn mà `staffId` ĐANG phụ trách (dòng `HANDLE` đang mở). Gốc lắp ráp tiêm vào `ctx.myHandledOrderIds` với `staffId` = người đang đăng nhập (ADR-0030). Dùng lại `findHandledOrderIds`. */
export const handledOrderIdsOf = (db: D1Database, staffId: string): Promise<string[]> => findHandledOrderIds(db, staffId);

/**
 * Người phụ trách ĐANG MỞ của đơn, dạng Bảng tin cần (ADR-0022, NT-2) — gốc lắp ráp gọi để tính nhãn người nhận và đổi `tao` → `tao_cho_nhan`. Có dòng
 * đang mở → `coNguoi: true`; `staffId` = tài khoản của hồ sơ đó, **null nếu hồ sơ không có tài khoản** (đơn vẫn CÓ người: không gắn `cho-nhan`, nhưng không
 * có nhãn `nguoi:` cho người đó). Không có dòng đang mở → `{ coNguoi: false, staffId: null }`. Dùng lại câu tra `findHandlerOf` — không SQL mới.
 */
export async function handlerOf(db: D1Database, orderId: string): Promise<TrangThaiPhuTrach> {
  const row = await findHandlerOf(db, orderId);
  return row ? { coNguoi: true, staffId: row.staff_id } : { coNguoi: false, staffId: null };
}

/**
 * Người phụ trách do người lập `actorId` CHỌN (`staffId`) ngay lúc lập đơn (ADR-0030 S20-4, ADR-0020 điều 1, Q-C) — gốc lắp ráp tiêm vào
 * `ctx.newOrderHandler(staffId)`; route `POST /api/orders` chỉ gọi khi thân có `handlerStaffId`, SAU khi tự hỏi quyền chọn của người gọi (`dispatch.assign`
 * với đơn của chính mình). Đọc tài khoản ĐÍCH từ D1 (`getStaffAccount`: đang hoạt động? hồ sơ? quyền?) rồi xét bằng CHÍNH luật người được giao
 * `checkAssignee` (không chép luật: đổi luật người được giao — vd chặn tài khoản lai, ADR-0030 S20-5 — thì đường này đổi theo). Không đạt → lời báo; route
 * trả 400 `invalid_assignee` và không tạo đơn. Đạt → hàm dựng câu lệnh (`newOrderHandlerStatements`: dòng HANDLE, nhật ký, sự kiện ASSIGN của ADR-0032)
 * mà `createOrder` gọi với id đơn + mốc `at` của TỪNG
 * lần thử — hàm này KHÔNG đọc đồng hồ (dòng `HANDLE` và nhật ký cùng mốc với dòng `created`).
 */
export async function newOrderHandler(db: D1Database, actorId: string, staffId: string): Promise<NewOrderHandler> {
  const target = checkAssignee(await getStaffAccount(db, staffId));
  if (!target.ok) return { ok: false, message: target.message };
  const to = { partyId: target.partyId, name: target.name };
  return { ok: true, statements: (orderId, at) => newOrderHandlerStatements(db, { orderId, to, actorId, at, tuNhan: false }) };
}

/**
 * API công khai cho BILLING (ADR-0024 điều 2 — cạnh billing → dispatch CHỈ để lấy câu này): câu bảo vệ CHƯA CHẠY "`partyId` vẫn là người phụ trách đang mở
 * của đơn", gộp vào lô "Đã giao" của billing, đứng NGAY TRƯỚC câu `orders` (câu đó có `AND changes() > 0`).
 */
export const cauBaoVeNguoiPhuTrach = (db: D1Database, orderId: string, partyId: string): D1PreparedStatement => guardHandlerStatement(db, orderId, partyId);
/** ADR-0068 Đ2 — CHỈ gốc lắp ráp gọi (ctx.gopHoSo): hồ sơ `partyId` đang phụ trách bao nhiêu đơn chưa xong. Không có câu bảo vệ trong lô gộp: hồ sơ phụ không có
 * tài khoản nên không được giao mới (checkAssignee đòi tài khoản) — khe giữa kiểm và ghi chấp nhận được, R-PTY-MERGE-4 bắt nếu lọt. */
export const soDonDangPhuTrachCua = (db: D1Database, partyId: string): Promise<number> => soDonDangPhuTrach(db, partyId);

/**
 * BÁN HÀNG PHỤ TRÁCH (ADR-0142) — gốc lắp ráp tiêm vào `ctx.banHang` / `ctx.isSalesOwner` (`orders` không import `dispatch`). Mọi hàm đã bọc `db`; câu lệnh
 * trả CHƯA CHẠY để người gọi gộp vào `db.batch()` của mình. Chi tiết luật lô: `ban-hang.ts`.
 */
export const banHangNoi = (db: D1Database): BanHangNoi => ({
  laBanHangPhuTrach: (staffId, orderId) => banHang.laBanHangPhuTrach(db, staffId, orderId),
  kiemBanHangMoi: (staffId) => banHangMoi.kiemBanHangMoi(db, staffId),
  kiemBanHangMoiTheoHoSo: (partyId) => banHangMoi.kiemBanHangMoiTheoHoSo(db, partyId),
  danhSachBanHangMoi: () => banHangMoi.danhSachBanHangMoi(db),
  gioHanhChinh: () => banHang.khungGioHanhChinh(db),
  loiMoiMoCua: (orderId) => banHangMoi.loiMoiMoCua(db, orderId),
  banHangCuaDon: (orderIds) => banHang.banHangCuaDon(db, orderIds),
  cauMoLoiMoi: (x) => banHang.cauMoLoiMoi(db, x),
  cauMoBanHangBatBuoc: (x) => banHang.cauMoBanHangBatBuoc(db, x),
  cauKhepLoiMoiSauLenhDon: (x) => banHang.cauKhepLoiMoiSauLenhDon(db, x),
  cauMoBanHangNeuTrong: (x) => banHang.cauMoBanHangNeuTrong(db, x),
  cauKhepLoiMoiSauNhan: (x) => banHang.cauKhepLoiMoiSauNhan(db, x),
  cauTuChoiLoiMoi: (x) => banHang.cauTuChoiLoiMoi(db, x),
  cauDoiBanHang: (x) => banHang.cauDoiBanHang(db, x),
});

/** Câu thứ `viTri` của lô Bán hàng phụ trách có ghi dòng nào không (thắng thua đua). */
export { banHangThang } from "./ban-hang";
// ADR-0238 Phần 2 (Task 2): «đang phụ trách» / «Bán hàng phụ trách» chặn Xoá hồ sơ / tài khoản + câu gác cùng định nghĩa — CHỈ gốc lắp ráp gọi.
export { cauGacPhuTrachCuaTap, demPhuTrachCuaTap } from "./repository";
// ADR-0247 (gói NỀN): phần của dispatch trong điều kiện chặn Xoá địa điểm (phân công đang mở gắn địa điểm) — CHỈ gốc lắp ráp gọi. Thân do gói Địa điểm điền (dia-diem-vuong-repo.ts).
export { cauGacDiaDiemDispatch, demVuongDiaDiemDispatch } from "./dia-diem-vuong-repo";

export const dispatchModule: AppModule = {
  name: "dispatch",
  routes: [
    ...banHangRoutes, // ADR-0142: Bán hàng phụ trách (nhận / từ chối / đổi, danh sách, cài đặt giờ hành chính)
    // Người phụ trách của các đơn đang hiện ở danh sách (một lời gọi mỗi trang). Mọi id gửi lên đều có mặt trong kết quả; đơn chưa có người → null.
    // ADR-0019: cổng "orders" (màn đơn) chỉ lọc thô; route nhận id BẤT KỲ nên thân hỏi `order.view` KHÔNG ngữ cảnh (= xem được mọi đơn) TRƯỚC khi
    // đọc tham số — Đối tác/Thực tập (`own`) → 403.
    route("GET", "/api/dispatch/handlers", "orders", async ({ env, url, staff }) => {
      if (!can(staff, "order.view")) return VIEW_FORBIDDEN();
      const parsed = parseOrderIds(url.searchParams.get("orderIds"));
      if (!parsed.ok) return error(400, "invalid_input", parsed.message);
      // ADR-0238 Đ1 (Task 5): mã của đơn đã xoá bị bỏ HẲN khỏi kết quả (khoá của `handlers` là chính mã đơn); mã lạ vẫn nhận null như trước.
      const daXoa = await donDaXoaTrong(env.DB, parsed.ids);
      const ids = parsed.ids.filter((id) => !daXoa.has(id));
      const tatCa = ids.length ? await findHandlersOf(env.DB, ids) : [];
      // ADR-0135 Đ2: người phụ trách CHỌN SẴN trên đơn NHÁP của người khác không trả (như đơn không tồn tại); người lập vẫn thấy.
      const chu = await Promise.all(tatCa.map((r) => findOrderOwner(env.DB, r.order_id)));
      const rows = tatCa.filter((_, i) => chu[i] !== null && chiNguoiLapGhiNhap({ status: chu[i]!.status, laNguoiLap: chu[i]!.staffId === staff.id }));
      const byOrder = new Map(rows.map((r) => [r.order_id, r]));
      const handlers: Record<string, HandlerDto | null> = {};
      for (const id of ids) {
        const row = byOrder.get(id);
        handlers[id] = row ? toDto(row) : null;
      }
      // Ruling 7d (ADR-0238 Phần 2, Task 6): ghế bên ngoài (giữ quyền Đối tác, kể cả tài khoản lai) không nhận MÃ nội bộ của người phụ trách đã xoá — chỉ tên (dòng lịch sử, P2-1);
      // khuôn Phần 1 «Đối tác không nhận mã đơn đã xoá» (mã rỗng). Ghế nội bộ giữ nguyên. MỘT câu theo danh sách mã hồ sơ (tới 100 đơn — không mỗi người một câu).
      if (holdsPartner(staff)) {
        const daXoaHs = await hoSoDaXoaTrongDs(env.DB, [...new Set(Object.values(handlers).flatMap((h) => (h ? [h.partyId] : [])))]);
        for (const [id, h] of Object.entries(handlers)) if (h && daXoaHs.has(h.partyId)) handlers[id] = { ...h, partyId: "", staffId: null };
      }
      // ADR-0030 điều 3: cờ «được trả lại» chỉ cho đơn CHƯA có người — đọc qua hàm công bố của audit (dispatch không đọc audit_log trực tiếp).
      const choNhan = ids.filter((id) => handlers[id] === null);
      const traLai = [...(await donDuocTraLai(env.DB, choNhan))].filter((id) => choNhan.includes(id));
      return json({ handlers, traLai } satisfies HandlersResponse);
    }),

    // Nhân sự có thể được giao: đang hoạt động, có hồ sơ, không mang quyền Đối tác, có quyền Bán hàng/Quản trị/Toàn quyền hoặc Hướng dẫn viên (luật
    // `checkAssignee` — ai có mặt chỉ do luật đó). Thứ tự theo tên (kiểu Việt Nam) của module staff. Mỗi người kèm `roleLabel` (nhãn nhóm hiển thị cho bảng
    // chọn trong form lập đơn — `assigneeRoleLabel`, Task 1.8 phần b ADR-0030; KHÔNG phải luật quyền).
    // ADR-0019 điều 2: chỉ ai giao được ít nhất đơn của mình (`dispatch.assign` với ownerId = chính mình) — kế toán qua cổng "office" nhưng 403 ở đây.
    route("GET", "/api/dispatch/assignees", "office", async ({ env, staff }) => {
      if (!can(staff, "dispatch.assign", { ownerId: staff.id })) return FORBIDDEN();
      const assignees = (await listStaffAccounts(env.DB)).flatMap((account): AssigneeDto[] => {
        const checked = checkAssignee(account);
        return checked.ok ? [{ staffId: account.id, partyId: checked.partyId, name: checked.name, roleLabel: assigneeRoleLabel(account.permissions) }] : [];
      });
      return json({ assignees } satisfies AssigneesResponse);
    }),

    // "Việc của tôi": đơn mà CHÍNH staff gọi đang phụ trách — không tham số (staff.id lấy từ phiên đăng nhập), tự khoanh phạm vi bằng chính người
    // gọi. Dùng cho khối "Việc của tôi" ở trang Tôi (FIELD — ADR-0014 điều 6/11). Phản hồi có tên/SĐT khách nên hỏi `contact.view` phạm vi "được
    // giao", và từ Task 1.8 (chủ dự án quyết 2026-09-27) có Tổng tiền/Đã cọc/Còn thu nên hỏi CẢ `money.view` cùng phạm vi (ADR-0019 điều 2: thiếu
    // một ô → 403 cả phản hồi, không cắt bớt trường). Mọi mã làm người phụ trách được đều có hai ô ⊇ assigned; Thực tập (`own`) và Đối tác thuần
    // (`money.view` = own; không bao giờ làm người phụ trách được — `checkAssignee`) → 403. Giao diện chỉ gọi route này cho tài khoản có quyền Hướng
    // dẫn viên (`web/account.ts`).
    route("GET", "/api/dispatch/mine", "staff", async ({ env, url, staff }) => {
      if (!can(staff, "contact.view", { assigned: true })) return VIEW_FORBIDDEN();
      if (!can(staff, "money.view", { assigned: true })) return VIEW_FORBIDDEN();
      // ADR-0253 Đ2.5: lọc theo điểm đến chụp trên đơn (view v_ord_order_destination) — vắng / rỗng ⇒ mọi điểm đến; sai dạng ⇒ 400.
      const ddLoc = (url.searchParams.get("diemDen") ?? "").trim();
      if (ddLoc !== "" && !MA_DIEM_DEN_RE.test(ddLoc)) return error(400, "invalid_input", CAU_DIEM_DEN_KHONG_CO);
      const dangPhuTrach = await findHandledOrderIds(env.DB, staff.id);
      const daXoa = await donDaXoaTrong(env.DB, dangPhuTrach); // ADR-0164 Đ3 «Việc của bạn»: đơn đã xoá không còn hiện (dòng phụ trách giữ nguyên — C3)
      const conSong = dangPhuTrach.filter((id) => !daXoa.has(id));
      const cungDiemDen = ddLoc === "" ? null : await donTheoDiemDen(env.DB, conSong, ddLoc);
      const assignments = await getMyAssignments(env.DB, cungDiemDen === null ? conSong : conSong.filter((id) => cungDiemDen.has(id)), seesOnlyAssignedOrders(staff));
      return json({ assignments } satisfies MyAssignmentsResponse);
    }),

    // Đặt/đổi người phụ trách (hoặc tự nhận khi đơn chưa có người). Thứ tự: 403 sàng sớm (không có ô nhận/giao nào — ADR-0019) → 404 → 400 (thân) →
    // 403 (vượt quyền trên đơn này) hoặc 409 stale (nhận đơn ĐÃ có người) → 400 (người được giao) → 409 (không đổi) → ghi (409 stale nếu thua tranh chấp).
    // Mọi kết quả "thua đua" là MỘT mã: 409 stale.
    // Sàng sớm KHÔNG đổi 409 nào thành 403: `handlerChangeVerdict` chỉ trả allow/stale cho người có `dispatch.claim` hoặc `dispatch.assign` (theo MATRIX
    // hôm nay SALES/ADMIN/SUPER_ADMIN và — từ ADR-0030 S20-6/S20-12 — FIELD, cả bốn đều `dispatch.claim` = any ⇒ luôn qua sàng; FIELD không có
    // `dispatch.assign` nên chỉ tự Nhận được, giao cho người khác → 403); ai không có cả hai (kế toán, Đối tác, Thực tập) vốn chỉ nhận "forbidden" — nay
    // nhận sớm hơn, trước mọi đọc CSDL/thân yêu cầu.
    route("PUT", "/api/orders/:id/handler", "orders", async ({ chanGhiDonDaXoa, chanGhiTaiKhoanDaXoa, env, request, params, staff, baoThayDoi, isSalesOwner }) => {
      if (!can(staff, "dispatch.claim") && !can(staff, "dispatch.assign", { ownerId: staff.id })) return FORBIDDEN();
      const orderId = params.id!;
      if (!UUID_RE.test(orderId)) return NOT_FOUND();
      const [order, current, laBanHang] = await Promise.all([findOrderOwner(env.DB, orderId), findHandlerOf(env.DB, orderId), isSalesOwner(orderId)]);
      if (!order) return NOT_FOUND();
      // ADR-0135 Đ2: đơn NHÁP là vùng riêng của người lập — người khác (kể cả Toàn quyền, người được chọn sẵn) nhận 404, trước mọi đọc thân; người lập đổi người trên nháp của mình thì đi tiếp.
      if (!chiNguoiLapGhiNhap({ status: order.status, laNguoiLap: order.staffId === staff.id })) return NOT_FOUND();
      // Bảng tin (ADR-0022, NT-2): trạng thái phụ trách TRƯỚC thay đổi, tính từ `current` đã đọc — dùng cho cả luật "nhận"/"giao" và nhãn người nhận.
      const truoc: TrangThaiPhuTrach = { coNguoi: current !== null, staffId: current?.staff_id ?? null };
      // Chốt Nhận đơn đã huỷ/đã qua ngày đi (ADR-0030 S20-5) chỉ áp cho "Nhận" thật (xem khối dưới, sau verdict). GIAO cho người khác vẫn được cả với đơn đã
      // xác nhận và đơn ĐÃ HUỶ (khách của đơn huỷ vẫn cần người theo dõi) — luật chốt Nhận chỉ ở mã máy chủ, không trigger: LỆCH CÓ CHỦ Ý 5.1, xem
      // `docs/SYSTEM-DESIGN.md` §16. Với đơn huỷ, giao chỉ mở thêm cho người phụ trách quyền xem nhật ký đơn (order.history.view); sửa nội dung đơn vẫn bị
      // các luật trạng thái của `orders` chặn như mọi người.
      const input = parseSetHandler(await readJson(request));
      if (!input.ok) return error(400, "invalid_input", input.message);
      // "Nhận" đơn ĐÃ có người phụ trách (người có quyền nhận thua đua) là 409 stale để giao diện tải lại — không phải 403 (xem `handlerChangeVerdict`).
      const verdict = handlerChangeVerdict(staff, { ownerId: order.staffId }, current ? { staffId: current.staff_id } : null, input.staffId, laBanHang);
      if (verdict === "stale") return STALE();
      if (verdict === "forbidden") return FORBIDDEN();
      { const xoa = await chanGhiDonDaXoa(orderId); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      // ADR-0238 Phần 2 (Task 6): người được giao là tài khoản ở Thùng rác ⇒ 410, trước trạng thái và kiểm người nhận (checkAssignee báo «đã ngưng hoạt động» với mọi tài khoản ngưng).
      // Chỉ ghế văn phòng — ghế đó chọn từ danh sách người nhận (GET /api/dispatch/assignees); tài khoản giữ quyền Đối tác giữ câu cũ (không thấy danh sách nội bộ, không dò được).
      const daXoaTk = holdsPartner(staff) ? null : await chanGhiTaiKhoanDaXoa(input.staffId);
      if (daXoaTk) return daXoaTk;
      if (await orderDelivered(env.DB, orderId)) return DA_GIAO(env.DB, orderId);
      // "Nhận" thật: đơn CHƯA có người (current === null) và người gọi tự đặt CHÍNH MÌNH. Chốt Nhận (ADR-0030 S20-5) và chặn tài khoản lai (có quyền Đối
      // tác) chỉ áp NHÁNH này — giao cho người khác không đổi (đúng chú thích ở trên).
      if (current === null && input.staffId === staff.id) {
        if (order.status === "draft") return error(409, "order_not_confirmed", "Đơn chưa xác nhận, chưa nhận được."); // ADR-0135 Đ6 — chỉ người lập tự nhận nháp của mình gặp câu này (người khác đã 404 ở trên)
        if (holdsPartner(staff)) return CLAIM_PARTNER_FORBIDDEN();
        if (order.status === "cancelled") return CLAIM_CANCELLED();
        if (tripDeparted(await findOrderDepartDates(env.DB, orderId), vnToday(new Date()))) return CLAIM_DEPARTED();
      }
      const target = checkAssignee(await getStaffAccount(env.DB, input.staffId));
      if (!target.ok) return error(400, "invalid_assignee", target.message);
      if (current?.party_id === target.partyId) return NO_CHANGE();

      // MỘT batch: đóng dòng cũ + mở dòng mới + nhật ký (hoặc mở dòng + nhật ký khi chưa có người). `changes` của câu ĐẦU = thắng/thua tranh chấp.
      // `thayDoi` tính TRƯỚC khi ghi (không phụ thuộc thắng/thua tranh chấp — chỉ phụ thuộc trạng thái đã đọc): dùng để chọn hành động nhật ký
      // (order_claimed/order_handler_changed) VÀ để báo bảng tin sau khi ghi — đúng MỘT nguồn, đúng MỘT lời gọi baoThayDoi.
      const thayDoi = thayDoiCuaHandler({ nguoiGoi: staff.id, handlerTruoc: truoc, handlerSau: { coNguoi: true, staffId: input.staffId } });
      const statements = handlerChangeStatements(env.DB, {
        orderId,
        from: current ? { partyId: current.party_id, name: current.label } : null,
        to: { partyId: target.partyId, name: target.name },
        actorId: staff.id,
        at: new Date().toISOString(),
        tuNhan: thayDoi === "nhan",
      });
      let results: D1Result[];
      try {
        results = await env.DB.batch(statements);
      } catch (e) {
        if (isOpenHandlerCollision(e)) return STALE(); // lưới cuối của chỉ mục duy nhất (cả batch đã quay lại): coi như thua tranh chấp, không phải 500
        throw e;
      }
      if ((results[0]!.meta.changes ?? 0) === 0) return STALE();
      const now = await findHandlerOf(env.DB, orderId);
      baoThayDoi({ orderId, thayDoi, handlerTruoc: truoc });
      return json({ handler: toDto(now!) } satisfies SetHandlerResponse);
    }),

    // Huỷ đơn qua đường hẹp của người phụ trách CẤP HẸP (FIELD đang phụ trách — ADR-0014 điều 11). Không dùng cho SALES/ADMIN/PARTNER (họ huỷ qua
    // POST /api/orders/:id/status như hôm nay — order.cancel của họ vẫn "none"). Thứ tự: 404 → 403 (không phải người phụ trách/không có order.cancel) →
    // 409 (không phải đơn đã xác nhận, hoặc đã bị đổi trạng thái) → 409 `departed` (tour đã qua ngày đi — DK-T4-02, chủ dự án chốt 2026-09-26: ngày đi
    // = ngày khởi hành lớn nhất trong các dịch vụ, đã qua ⇔ < hôm nay giờ VN; ngay trong ngày đi vẫn huỷ được; từ hôm sau chỉ văn phòng huỷ qua
    // /status) → 400 (lý do) → ghi. Đổi ngày giữa lúc đọc và lúc ghi (PUT /trip) làm đổi `updated_at` (KHÔNG đổi `status`) → khoá lạc quan của
    // cancelOrderByHandler (khoá theo CẢ `status` VÀ `updated_at`, T1d) thua → 409.
    route("POST", "/api/orders/:id/handler-cancel", "staff", async ({ chanGhiDonDaXoa, env, request, params, staff, isAssigned, baoThayDoi, dongBoChuyen, traVeKhiHuy, traSauCuaDon, veDaMoCuaDon, veHangNgoaiDaMoCuaDon, cauGacPhienBanTraSau, cauPhiDonTrenSo }) => {
      const orderId = params.id!;
      if (!UUID_RE.test(orderId)) return NOT_FOUND();
      const [order, assigned] = await Promise.all([findOrderOwner(env.DB, orderId), isAssigned(orderId)]);
      if (!order) return NOT_FOUND();
      if (!chiNguoiLapGhiNhap({ status: order.status, laNguoiLap: order.staffId === staff.id })) return NOT_FOUND(); // ADR-0135: nháp của người khác (kể cả HDV chọn sẵn, Toàn quyền) → 404
      if (!can(staff, "order.cancel", { assigned })) return CANCEL_FORBIDDEN();
      { const xoa = await chanGhiDonDaXoa(orderId); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      { const chan = await chanDoiTacHuy(staff, orderId, veDaMoCuaDon); if (chan) return chan; } // ADR-0170 Đ3: người giữ quyền Đối tác (kể cả lai) không tự huỷ đơn đã mở vé
      if (await orderDelivered(env.DB, orderId)) return DA_GIAO(env.DB, orderId);
      if (order.status !== "confirmed") return NOT_CONFIRMED();
      if (tripDeparted(await findOrderDepartDates(env.DB, orderId), vnToday(new Date()))) return DEPARTED();
      const input = parseCancelReason(await readJson(request));
      if (!input.ok) return error(400, "invalid_input", input.message);
      // "Khác" (ADR-0030 điều 2, sửa đổi sau khi duyệt 2026-09-27): nhãn nhật ký CHÍNH LÀ note đã kiểm (không chứa dãy số dài) — hai mã cũ vẫn dùng
      // nhãn cố định của CANCEL_REASON_LABEL.
      const label = input.reason === "other" ? input.note! : CANCEL_REASON_LABEL[input.reason];
      // ADR-0089 đ8 + lời chủ (a): lý do HDV ánh xạ nhóm ("không liên hệ được khách" = khách huỷ) — lưu cùng lô huỷ.
      // ADR-0104 Đ2 (điểm gọi 2): máy đồng bộ chuyến nối khúc chuyến vào CHÍNH lô huỷ (HDV không có trip.view — phản hồi chỉ câu cố định + cờ, Đ2.13).
      // ADR-0032 điều 1 (Q-P2 — chỉ thống kê): sự kiện ABORT chỉ khi người gọi ĐANG là người phụ trách (Toàn quyền huỷ hộ qua route này thì không); câu còn tự
      // hỏi lại dòng phụ trách mở lúc GHI (đổi người giữa lúc đọc và lúc ghi).
      const cauAbort = assigned && staff.partyId ? [chenAbortSauStatement(env.DB, { id: crypto.randomUUID(), partyId: staff.partyId, orderId, at: new Date().toISOString(), actorId: staff.id })] : [];
      // ADR-0153: trả vé cùng nguyên tử với việc huỷ (cổng: đơn đã `cancelled` trong lô). ADR-0142: lời mời Bán hàng đang mở (nếu có) khép «đơn huỷ» cùng lô, gác theo id dòng nhật ký
      // huỷ (sinh bên trong `soanHuyDon`, nên câu dựng bằng hàm nhận id). Kế hoạch 2026-11-05 Task 2: cờ câu bảo vệ «vé vừa mở» của cổng Trả sau đi vào câu trả vé.
      // Câu trả vé null (lô phải mang câu bảo vệ mà không soạn được) ⇒ trả null để orders báo 503, không chạy lô (Task 5 việc B).
      const cauSauHuy = async (auditId: string, chanVeDaMoTraSau: boolean): Promise<D1PreparedStatement[] | null> => {
        const traVe = await traVeKhiHuy(orderId, "DON_HUY", chanVeDaMoTraSau);
        return traVe === null ? null : [...cauAbort, ...traVe, banHang.cauKhepLoiMoiSauLenhDon(env.DB, { orderId, outcome: "HUY_DON", at: new Date().toISOString(), actorId: staff.id, auditId })];
      };
      // ADR-0170 Đ3: vé vừa mở xen giữa ⇒ cả lô lui; hàm của orders tự dịch lỗi câu bảo vệ / câu gác Trả sau (câu Đối tác khi người bấm giữ quyền Đối tác).
      const r = await cancelOrderByHandler(env.DB, orderId, staff.id, order.updatedAt, lyDoHuyCuaHdv(input.reason, input.note), label, { traSauCuaDon, veHangNgoaiDaMoCuaDon, cauGacPhienBanTraSau }, holdsPartner(staff), cauPhiDonTrenSo, cauSauHuy, (x) => dongBoChuyen(x));
      if (r.kq === "loi") return r.res;
      if (r.kq === "thua") {
        const now = await findOrderOwner(env.DB, orderId);
        return now?.status === "confirmed" ? HANDLER_RACED() : NOT_CONFIRMED();
      }
      baoThayDoi({ orderId, thayDoi: "huy" });
      return json({ ok: true, dongBoChuyen: r.dongBoChuyen } satisfies HandlerCancelResponse);
    }),

    // Sửa số khách của đơn đang phụ trách CẤP HẸP (FIELD — ADR-0014 điều 6). Ghi thêm dòng điều chỉnh, KHÔNG sửa đè order_service/order_item/cột
    // tiền. Không lộ giá cho FIELD: phản hồi chỉ { ok: true }. Thứ tự: 404 → 403 (không phải người phụ trách/không có order.money.edit) → 409 đã
    // giao → 409 `departed` (qua ngày đi — chủ dự án duyệt 2026-09-30 "Cho sửa đến hết ngày đi": cùng `tripDeparted` + `vnToday` với huỷ đơn,
    // DK-T4-02; ĐÚNG ngày đi vẫn sửa được; Toàn quyền KHÔNG bị chặn) → 409/400 do editMoneyAsHandler tự kiểm (không phải đơn đã xác nhận; thân yêu
    // cầu sai/thiếu/thừa dịch vụ; lý do có SĐT — `hasLongDigitRun`) → 409 stale nếu thua khoá lạc quan.
    route("POST", "/api/orders/:id/handler-money-edit", "staff", async ({ chanGhiDonDaXoa, env, request, params, staff, isAssigned, baoThayDoi, dongBoChuyen, canBangVeSauSuaKhach, kiemTraSau, cauGacPhienBanTraSau, traSauCuaDon, veDaMoCuaDon, soVeDaDungTheoDichVu, cauChanDuoiSoDaDung, cauPhiDonTrenSo }) => {
      const orderId = params.id!;
      if (!UUID_RE.test(orderId)) return NOT_FOUND();
      const [order, assigned] = await Promise.all([findOrderOwner(env.DB, orderId), isAssigned(orderId)]);
      if (!order) return NOT_FOUND();
      if (!chiNguoiLapGhiNhap({ status: order.status, laNguoiLap: order.staffId === staff.id })) return NOT_FOUND(); // ADR-0135: nháp của người khác (kể cả HDV chọn sẵn, Toàn quyền) → 404
      // CỐ Ý không dùng can(staff, "order.money.edit", { assigned }) trần: ô order.money.edit của ACCOUNTING/ADMIN trong MATRIX là "any" (dành cho
      // route văn phòng `POST /api/orders/:id/money-edit` — ADR-0063 D1, cổng office; sửa số khách MỌI đơn không cần đang phụ trách) — can() hợp nhiều quyền nên sẽ cho ACCOUNTING/ADMIN qua route HẸP
      // này dù không phải người phụ trách (lỗ đã bị kiểm độc lập bắt: đổi số khách/tiền của BẤT KỲ đơn đã xác nhận nào). Route hẹp này CHỈ dành cho
      // cấp hẹp thật (ô CHÍNH XÁC = "assigned", tức FIELD) VÀ đang được giao, cộng SUPER_ADMIN (ADR-0014 điều 2: any ở MỌI thao tác, không ngoại lệ).
      const narrowEligible = assigned && staff.permissions.some((p) => MATRIX["order.money.edit"][p] === "assigned");
      if (!narrowEligible && !hasPermission(staff, "SUPER_ADMIN")) return MONEY_EDIT_FORBIDDEN();
      { const xoa = await chanGhiDonDaXoa(orderId); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      if (await orderDelivered(env.DB, orderId)) return DA_GIAO(env.DB, orderId);
      if (!hasPermission(staff, "SUPER_ADMIN") && tripDeparted(await findOrderDepartDates(env.DB, orderId), vnToday(new Date()))) return MONEY_EDIT_DEPARTED();
      { const chan = await chanDoiTacSuaSoKhach(staff, orderId, veDaMoCuaDon); if (chan) return chan; } // ADR-0171 Đ1: như route văn phòng
      // ADR-0104 Đ2 (điểm gọi 7): máy đồng bộ chuyến nối vào CHÍNH lô sửa số khách (HDV không có trip.view — phản hồi chỉ câu cố định + cờ, Đ2.13).
      const result = await editMoneyAsHandler(env.DB, orderId, staff.id, await readJson(request), { kiemTraSau, cauGacPhienBanTraSau, traSauCuaDon, nguoiGuiLaDoiTac: laDoiTacTraSau(staff), chiDuocGiao: seesOnlyAssignedOrders(staff) }, (x) => dongBoChuyen(x), cauPhiDonTrenSo, soVeDaDungTheoDichVu, cauChanDuoiSoDaDung);
      if (!result.ok) {
        if (result.code === "trip_rule") return result.res;
        if (result.code === "not_found") return NOT_FOUND();
        if (result.code === "not_confirmed") return MONEY_EDIT_NOT_CONFIRMED();
        if (result.code === "stale") return MONEY_EDIT_STALE();
        if (result.code === "thieu_nguoi_lon") return error(409, "thieu_nguoi_lon", result.message); // ADR-0114 D3: cùng mã và câu với đường văn phòng
        return error(400, "invalid_input", result.message ?? "Dữ liệu không hợp lệ.");
      }
      await canBangVeSauSuaKhach(orderId); // ADR-0153: trả bớt vé chưa lộ / cấp thêm theo số khách mới (lô riêng, nuốt lỗi)
      baoThayDoi({ orderId, thayDoi: "tien" });
      return json({ ok: true, ...(result.dongBoChuyen ? { dongBoChuyen: result.dongBoChuyen } : {}) } satisfies HandlerMoneyEditResponse);
    }),

    // «Từ chối» (ADR-0030 điều 1): người ĐANG phụ trách tự trả đơn — đóng dòng HANDLE của chính mình, KHÔNG mở dòng mới, đơn về hàng chờ. Thứ tự:
    // 403 sàng sớm (không có ô dispatch.refuse nào — Kế toán, Thực tập, Đối tác; trước mọi đọc) → 404 → 403 (người gọi KHÔNG phải người phụ trách đang mở —
    // áp CẢ Toàn quyền: NGOẠI LỆ có chủ ý so với handler-money-edit; đặt TRƯỚC 409 nháp để không lộ trạng thái đơn cho người ngoài) → 409 order_not_confirmed
    // (nháp — Q1 (a), chủ 2026-10-23) → 409 cancelled → 409 order_delivered → 409 too_late (ngày đi ≤ ngày mai — Q-E) → 400 (lý do, không ô chữ) → ghi
    // (409 stale nếu thua đua). Luật (a)(b)(c) chỉ ở mã máy chủ, không trigger: LỆCH CÓ CHỦ Ý 5.1 (ADR-0030 điều 4, `docs/SYSTEM-DESIGN.md` §16).
    // Không đồng bộ chuyến (người phụ trách không ở trong chuyến — `NGOAI_PHAM_VI_ROUTE`). Lô ở `refuseStatements`; thắng/thua chỉ hỏi `tuChoiThang`.
    // ADR-0032 (sửa đổi 2026-10-24 điều 5): sau 400 lý do → đọc hạn mức (503 thiếu cài đặt; chặn → nhật ký là lần ghi DUY NHẤT + 409 refuse_limit) → MỘT lô
    // [REFUSE có điều kiện, đóng, nhật ký Từ chối, (nhật ký «chỉ đo»), (nhật ký «vượt lúc ghi»)] → `ketQuaTuChoi`: thắng → baoThayDoi; hết lượt lúc ghi → 409
    // refuse_limit; bị đổi người → 409 stale. Mỗi lệnh ghi tối đa MỘT lần (ADR-0094 đ3, H5); không đọc lại sau lô.
    route("POST", "/api/orders/:id/handler-refuse", "orders", async ({ chanGhiDonDaXoa, env, request, params, staff, baoThayDoi }) => {
      if (!can(staff, "dispatch.refuse", { assigned: true })) return REFUSE_FORBIDDEN();
      const orderId = params.id!;
      if (!UUID_RE.test(orderId)) return NOT_FOUND();
      const [order, current] = await Promise.all([findOrderOwner(env.DB, orderId), findHandlerOf(env.DB, orderId)]);
      if (!order) return NOT_FOUND();
      if (!chiNguoiLapGhiNhap({ status: order.status, laNguoiLap: order.staffId === staff.id })) return NOT_FOUND(); // ADR-0135: nháp của người khác (kể cả HDV chọn sẵn, Toàn quyền) → 404
      if (current === null || current.staff_id !== staff.id) return REFUSE_FORBIDDEN();
      { const xoa = await chanGhiDonDaXoa(orderId); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      if (order.status === "draft") return REFUSE_NOT_CONFIRMED();
      if (order.status === "cancelled") return REFUSE_CANCELLED();
      if (await orderDelivered(env.DB, orderId)) return DA_GIAO(env.DB, orderId);
      if (tuChoiQuaMuon(await findOrderDepartDates(env.DB, orderId), vnToday(new Date()))) return REFUSE_TOO_LATE();
      const lyDo = docLyDoTuChoi(await readJson(request));
      if (!lyDo.ok) return error(400, "invalid_input", lyDo.message);
      // ADR-0032 (bước 9b, kế hoạch 2026-10-23 mục 5a): đọc số đếm + cài đặt — thiếu cài đặt → 503 (không đoán); «chặn» → nhật ký lô riêng + 409.
      const luc = new Date();
      const at = luc.toISOString();
      const dauTuan = dauTuanIso(luc);
      const biGioiHan = biGioiHanTuChoi(staff.permissions); // điều 2: bộ quyền của phiên (đang hiệu lực lúc bấm)
      const dem = await demTuChoiCua(env.DB, { partyId: current.party_id, orderId, dauTuan, luc: at });
      if (!dem) return REFUSE_POLICY_MISSING();
      const quyetDinh = quyetDinhHanMuc(dem.cs, dem.dem, biGioiHan);
      if (quyetDinh === "chan") {
        await ghiChamHanMuc(env.DB, staff.id, orderId, at, dem);
        return REFUSE_LIMIT();
      }
      let kq: D1Result[];
      // ADR-0032 «Sửa đổi 2026-10-24 — điều 5» (chủ chọn (A)): mọi nhật ký chạm hạn mức của lệnh đã chạy lô nằm TRONG CHÍNH lô Từ chối — mỗi lệnh ghi tối đa
      // MỘT lần (ADR-0094 đ3, H5). «Chỉ đo» lẽ ra bị chặn: câu sau nhật ký Từ chối (chỉ khi thắng). Người bị giới hạn: câu «vượt lúc ghi» (chỉ khi lần Từ chối
      // này không được ghi mà người gọi vẫn đang phụ trách), số đọc trước lô.
      const chiDo = quyetDinh === "do_vuot" ? moTaChamHanMuc(dem.cs, dem.dem) : null;
      const vuotLucGhi = biGioiHan ? `${moTaChamHanMuc({ ...dem.cs, cheDo: "BLOCK" }, dem.dem)} · vượt lúc ghi` : null;
      try {
        kq = await env.DB.batch(refuseStatements(env.DB, { orderId, partyId: current.party_id, actorId: staff.id, at, lyDo: lyDo.ma, dauTuan, biGioiHan, chiDo, vuotLucGhi }));
      } catch (e) {
        if (isDeliveredLock(e)) return DA_GIAO(env.DB, orderId); // trigger 0044: đơn vừa Đã giao giữa lúc đọc và lúc ghi (cả lô đã quay lại)
        throw e;
      }
      const ketQua = ketQuaTuChoi(kq, vuotLucGhi !== null);
      if (ketQua === "han_muc") return REFUSE_LIMIT(); // hết lượt giữa lúc đọc và lúc ghi (vd hai lần Từ chối song song) — nhật ký đã ở trong lô
      if (ketQua === "thua") return STALE(); // bị đổi người giữa lúc đọc và lúc ghi — không nhật ký hạn mức
      baoThayDoi({ orderId, thayDoi: "tu_choi", handlerTruoc: { coNguoi: true, staffId: staff.id } });
      return json({ ok: true } satisfies HandlerRefuseResponse);
    }),

    // ---- Hạn mức «Từ chối» (ADR-0032, kế hoạch 2026-10-23 mục 5a) — không ô quyền mới: admin.manage (xem), settings.ops (đổi/đặt lại), dispatch.refuse
    // («còn N lần»), dispatch.assign (bảng chọn người). Không SĐT, không tên khách, không mã đơn trong phản hồi.

    // Bảng số lần (điều 8): mỗi hướng dẫn viên một dòng — tên, Từ chối / Huỷ tuần này, chuỗi hiện tại, lần Từ chối gần nhất. Kèm cài đặt và cờ «đổi được».
    route("GET", "/api/dispatch/han-muc-tu-choi", "admin", async ({ env, staff }) => {
      if (!can(staff, "admin.manage")) return VIEW_FORBIDDEN();
      const luc = new Date();
      const at = luc.toISOString();
      const ds = await nguoiHanMuc(env.DB);
      const [cs, dem] = await Promise.all([caiDatHienHanh(env.DB, at), demTheoNguoi(env.DB, ds.map((a) => a.partyId), dauTuanIso(luc))]);
      const theoNguoi = new Map(dem.map((d) => [d.party_id, d]));
      const nguoi = ds.map((a): HanMucTuChoiNguoiDto => {
        const d = theoNguoi.get(a.partyId);
        return {
          partyId: a.partyId, ten: a.fullName, biGioiHan: biGioiHanTuChoi(a.permissions),
          tuChoiTuan: d?.tuan ?? 0, huyTuan: d?.huy_tuan ?? 0, chuoi: d?.chuoi ?? 0,
          tuChoiCuoi: d?.cuoi_luc ? { luc: d.cuoi_luc, lyDo: d.cuoi_ly_do as MaLyDoTuChoi } : null,
        };
      });
      return json({ caiDat: cs, doiDuoc: can(staff, "settings.ops"), nguoi } satisfies HanMucTuChoiResponse);
    }),

    // Đổi cài đặt (điều 6, 7): chèn dòng mới (chỉ thêm), hiệu lực ngay; mốc đi SAU dòng mới nhất (UNIQUE). Nhật ký trước → sau cùng lô.
    route("POST", "/api/dispatch/han-muc-tu-choi/chinh-sach", "admin", async ({ env, request, staff }) => {
      if (!can(staff, "settings.ops")) return HAN_MUC_FORBIDDEN();
      const vao = docCaiDat(await readJson(request));
      if (!vao.ok) return error(400, "invalid_input", vao.loi);
      const at = new Date().toISOString();
      const [truoc, moiNhat] = await Promise.all([caiDatHienHanh(env.DB, at), mocCaiDatMoiNhat(env.DB)]);
      const tuLuc = moiNhat !== null && moiNhat >= at ? new Date(Date.parse(moiNhat) + 1).toISOString() : at;
      try {
        await env.DB.batch([
          chenCaiDatStatement(env.DB, { id: crypto.randomUUID(), cs: vao.cs, tuLuc, at, actorId: staff.id }),
          auditStatement(env.DB, { staffId: staff.id, action: "refuse_policy_changed", at, targetType: "system", detail: moTaDoiCaiDat(truoc, vao.cs) }),
        ]);
      } catch (e) {
        // Hai lệnh đổi cùng lúc cùng mốc: lệnh sau va UNIQUE valid_from_at ⇒ cả lô không áp — báo tải lại.
        if (/UNIQUE/i.test(String((e as Error)?.message ?? e))) return error(409, "stale", "Hạn mức vừa được đổi — tải lại rồi thử lại.");
        throw e;
      }
      return json({ caiDat: { ...vao.cs, tuLuc } } satisfies HanMucCaiDatResponse);
    }),

    // Đặt lại (điều 7): đúng MỘT trong { partyId } / { tatCa: true }. Mỗi người một dòng RESET, một nhật ký, MỘT lô. Không xoá dòng nào.
    route("POST", "/api/dispatch/han-muc-tu-choi/dat-lai", "admin", async ({ env, request, staff, chanGhiHoSoDaXoa }) => {
      if (!can(staff, "settings.ops")) return HAN_MUC_FORBIDDEN();
      const body = await readJson(request);
      const khoa = body && typeof body === "object" && !Array.isArray(body) ? Object.keys(body) : null;
      const motNguoi = khoa?.length === 1 && khoa[0] === "partyId" && typeof body!.partyId === "string";
      const tatCa = khoa?.length === 1 && khoa[0] === "tatCa" && body!.tatCa === true;
      if (!motNguoi && !tatCa) return error(400, "invalid_input", "Chọn một hướng dẫn viên hoặc «Đặt lại tất cả».");
      // ADR-0238 Phần 2 (Task 6): hướng dẫn viên ở Thùng rác ⇒ 410 thay «không tìm thấy» (chỉ Toàn quyền tới đây). «Đặt lại tất cả» đi theo danh sách người đang bị đếm.
      const daXoa = await chanGhiHoSoDaXoa(motNguoi ? (body!.partyId as string) : null);
      if (daXoa) return daXoa;
      const ds = await nguoiHanMuc(env.DB);
      const dich = tatCa ? ds.map((a) => a.partyId) : ds.some((a) => a.partyId === body!.partyId) ? [body!.partyId as string] : [];
      if (motNguoi && dich.length === 0) return HDV_NOT_FOUND();
      const at = new Date().toISOString();
      await env.DB.batch([
        ...dich.map((partyId) => chenResetStatement(env.DB, { id: crypto.randomUUID(), partyId, at, actorId: staff.id })),
        auditStatement(env.DB, {
          staffId: staff.id, action: "refuse_counter_reset", at, detail: moTaDatLai(tatCa ? dich.length : null), ...(motNguoi ? { targetType: "party", targetId: dich[0]! } : {}),
        }),
      ]);
      return json({ soNguoi: dich.length } satisfies HanMucDatLaiResponse);
    }),

    // «Còn N lần» trong hộp Từ chối (điều 9): chỉ người ĐANG phụ trách chính đơn này (cùng chốt của route Từ chối). null khi chế độ ≠ Chặn hoặc người gọi không
    // bị giới hạn. Thứ tự: 403 sàng sớm (không có ô dispatch.refuse) → 404 → 403 (không phụ trách) → đọc.
    route("GET", "/api/orders/:id/han-muc-tu-choi", "orders", async ({ env, params, staff }) => {
      if (!can(staff, "dispatch.refuse", { assigned: true })) return REFUSE_FORBIDDEN();
      const orderId = params.id!;
      if (!UUID_RE.test(orderId)) return NOT_FOUND();
      const order = await findOrderOwner(env.DB, orderId);
      if (!order) return NOT_FOUND();
      // ADR-0135 Đ2: đơn nháp của người khác (kể cả HDV chọn sẵn) → 404, đứng trước kiểm «có phụ trách không».
      if (!chiNguoiLapGhiNhap({ status: order.status, laNguoiLap: order.staffId === staff.id })) return NOT_FOUND();
      const current = await findHandlerOf(env.DB, orderId);
      if (current === null || current.staff_id !== staff.id) return REFUSE_FORBIDDEN();
      const xoa = await chanDonDaXoa(env.DB, staff, orderId);
      if (xoa) return xoa;
      const luc = new Date();
      const d = await demTuChoiCua(env.DB, { partyId: current.party_id, orderId, dauTuan: dauTuanIso(luc), luc: luc.toISOString() });
      return json({ conLai: d ? conLai(d.cs, d.dem, biGioiHanTuChoi(staff.permissions)) : null } satisfies ConLaiTuChoiResponse);
    }),

    // Bảng chọn người khi văn phòng giao đơn (điều 10): lần Từ chối MỚI NHẤT của CHÍNH đơn này, mỗi người một mục. Nguồn = sổ sự kiện (không nhật ký — ADR-0131).
    // Ai gọi được = ai mở được bảng chọn người của đơn (`dispatch.assign` với người lập + đang phụ trách — đúng `handlerControls`).
    route("GET", "/api/orders/:id/tu-choi-truoc", "orders", async ({ env, params, staff, isAssigned, isSalesOwner, tuCachCuaToi }) => {
      const orderId = params.id!;
      if (!UUID_RE.test(orderId)) return NOT_FOUND();
      const [order, dangPhuTrach, laBanHang] = await Promise.all([findOrderOwner(env.DB, orderId), isAssigned(orderId), isSalesOwner(orderId)]);
      if (!order) return NOT_FOUND();
      if (!chiNguoiLapGhiNhap({ status: order.status, laNguoiLap: order.staffId === staff.id })) return NOT_FOUND(); // ADR-0135 Đ2
      const assigned = duocGiaoTheoO("dispatch.assign", { laNguoiPhuTrach: dangPhuTrach, laBanHangPhuTrach: laBanHang }); // ADR-0142: danh sách trắng
      if (!can(staff, "dispatch.assign", { ownerId: order.staffId, assigned })) return (await donThanhVienCungToChuc(env.DB, staff, orderId, tuCachCuaToi)) ? NOT_FOUND() : FORBIDDEN(); // Q3 (chủ 17/11)
      const xoa = await chanDonDaXoa(env.DB, staff, orderId);
      if (xoa) return xoa;
      const tuChoi: TuChoiTruocResponse["tuChoi"] = {};
      for (const r of await tuChoiCuaDon(env.DB, orderId)) tuChoi[r.party_id] ??= { luc: r.occurred_at, lyDo: r.reason_code as MaLyDoTuChoi };
      return json({ tuChoi } satisfies TuChoiTruocResponse);
    }),
  ],
};
// ADR-0288: phần «Xoá hẳn» đơn của module — CHỈ gốc lắp ráp gọi (`lapRapXoaHan` ở src/index.ts).
export { xoaHanPhanCong } from "./xoa-han-repo";
// ADR-0291: phần của dispatch trong «Xoá hẳn» từng loại; gốc lắp ráp ghép (`lapRapXoaHanLoai`).
export { xoaHanLoai as xoaHanLoaiDispatch } from "./xoa-han-loai-repo";
