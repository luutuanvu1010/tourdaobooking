// Điều phối có I/O của module orders: dựng ngữ cảnh kiểm (danh mục hiệu lực + dịch vụ đã lưu của đơn) và bản xem đơn kèm
// trạng thái so với danh mục hiện tại. Luật thuần nằm ở rules.ts / service-rules.ts; SQL ở repository.ts.
import { CAU_DUNG_LAI_HO_SO, CAU_TRUNG_SO } from "../../shared/o-doi-tac";
import type { OrderDetailDto, PassengerDto, PassengerListResponse } from "../../shared/contracts";
import {
  dongHienHanh, keHoachHanhKhach, kiemDanhSachHanhKhach, kiemHanhKhach, moTaThayDoiKhach, soKhachDoan, vuotSoKhach, type DongHanhKhach, type KeHoach,
  type ThayDoiHanhKhach,
} from "../../shared/hanh-khach";
import { describeBookerChange, type BookerInput } from "../../shared/booker";
import { vnToday } from "../../shared/vn-date";
import { auditStatement } from "../audit";
import { datGapTheoVai } from "./dat-gap";
import { danhMucConSong, getEffectiveServices, giaMuaVuChoDon, maDatKhongDon, tenNhomHienHanh } from "../catalog";
import { accountOfParty } from "../staff";
import { LOI_CONG_HO_SO_TRUNG_SO, composePersonName, dacDiemBenDat, ganLoaiMuaMoiStatement, hoSoCaNhanTrungSo, loaiMuaMoiDongTuNgay, newPersonStatements, reopenAccountRoleStatement, validatePersonFullName, xetBenDat, type ContactInput, type RoleInput } from "../parties";
import { LOAI_NGUOI_MUA_MOI } from "../../shared/roles";
import { laNguoiHuong, ngayBatDauApPhiDon, tinhPhiDonGiaGoc } from "../pricing";
import {
  LY_DO_DONG_CHANG, MAX_CHANG_MOI_DICH_VU, chiDoiOPhu, chieuDiDau, docSoNguoiVe, doiNgayChang, isLyDoDongChang, kiemChang, moTaChang, tronChangCu, type ChangHopLe, type LyDoDongChang,
} from "../../shared/chang-dua-don";
import { soNguoiChang, tongKhach } from "../../shared/so-nguoi-chang";
import { laLyDoThayChang, type LyDoThayChang } from "../../shared/thay-chang";
import { CHUA_CO_NOI_DON, laNoiDonTam } from "../../shared/noi-don-tam";
import {
  activeLocations, diemDenTheoDichVu, dichVuTatDuaDon, hoSoLaDoiTac, legById, passengerRowsByOrders, servicePaxByIds, servicePaxByOrder, type LegFields, type OPhuGhi, type PassengerRow,
} from "./chang-hanh-khach-repo";
import { applyAdjustmentToOrder, effectiveMoney } from "./money-adjustment";
import { dauKhiXacNhan, phiTrongPhaiThu, phiTrongPhaiThuTheoCo } from "../../shared/phi-ben-dat";
import { diemDenCoThat, diemDenDangBat, diemDenMacDinh } from "../locations";
import { CAU_DIEM_DEN_CHUA_NHAN_DON, CAU_DIEM_DEN_KHONG_CO } from "../../shared/diem-den";
import { KHONG_PHI, doiTayTuDong, luotDauVao, phiDuaDonDto, phiNhapMay, tomTatTuDongDaLuu, type DichVuChoPhi, type DoiTayLuu, type PhiNhap, type TomTatPhi } from "./phi-don-don";
import type { MucChon } from "../../shared/phi-don-chon";
import type { LyDoThieuPhiDonDto, PhiDuaDonDto } from "../../shared/contracts";
import {
  feeItemInsert, feeItemInsertTruoc, feeItemsDeleteTruoc, feeRowsStatement, type DongPhiGhi, type FeeRow, type GacTruoc,
} from "./chang-hanh-khach-repo";
import {
  cauTienXacNhanPhi, effectivePax, findOrder, getLatestAdjustment, getMeta, getStoredServices, type BookerWrite, type KemPhiDon, type LegOp, type StoredLeg, type StoredServiceRow,
} from "./repository";
import { cauNhomTatDuaDon, dichVuCanHoiDuaDon, type CuaDuaDon, type ValidOrder } from "./rules";
import { catalogStatusOf, type ServiceContext, type ValidTrip } from "./service-rules";

/** Đọc MỌI quy tắc chưa kết thúc (kể cả khoảng đã qua — đơn nháp ngày cũ vẫn phải tính đúng như lúc lập). Bảng nhỏ (vài chục dòng). */
const TU_NGAY_MOI_QUY_TAC = "0000-01-01";
/** Mã quy tắc giá mùa vụ đã chụp trên các dòng của đơn (ADR-0229 Đ6). */
export const maQuyTacDaChup = (stored: readonly { items: readonly { seasonalRuleId?: string | null }[] }[]): string[] =>
  [...new Set(stored.flatMap((s) => s.items.flatMap((i) => (i.seasonalRuleId ? [i.seasonalRuleId] : []))))];
/** Mã chính sách giá đã chụp trên các dòng của đơn (ADR-0266 Đ1 mục 6) — nạp cả chính sách đã kết thúc để nhánh giữ bản chụp và cổng đổi ngày thấy. */
export const maChinhSachDaChup = (stored: readonly { items: readonly { pricePolicyId?: string | null }[] }[]): string[] =>
  [...new Set(stored.flatMap((s) => s.items.flatMap((i) => (i.pricePolicyId ? [i.pricePolicyId] : []))))];

/** `ServiceContext` kèm dịch vụ đã lưu ĐẦY ĐỦ (có `lines`) — route dùng lại cho kiểm "dịch vụ nhập tay đóng băng" (DK-T3-01) sau `validateOrder`. */
export interface OrderValidationContext extends ServiceContext {
  stored: readonly StoredServiceRow[];
}

/**
 * Ngữ cảnh cho `validateOrder`: toàn bộ danh mục hiệu lực (~vài chục dòng, kể cả dịch vụ đang ẩn — có cờ `visible`) và, khi SỬA một đơn,
 * các dịch vụ đã lưu của đơn đó (để giữ bản chụp cho nháp cũ, và để so "giữ nguyên" dịch vụ nhập tay cũ — `manualFreezeViolation`).
 */
export async function validationContext(db: D1Database, orderId: string | null, diemDenCuaDon: string): Promise<OrderValidationContext> {
  const [catalog, stored, paxRows, diemDenCuaDichVu] = await Promise.all([
    danhMucConSong(db), // ADR-0238 Phần 3 (Task 2): dịch vụ ở Thùng rác như mã không có (vốn đã ngừng bán ⇒ cùng câu «đã ngừng bán hoặc không còn»); nháp cũ giữ bản chụp (Q11) trước lần tra này
    orderId ? getStoredServices(db, orderId) : Promise.resolve([]),
    orderId ? passengerRowsByOrders(db, [orderId]) : Promise.resolve([]),
    diemDenTheoDichVu(db), // ADR-0253 Đ2.5: luật «một đơn một điểm đến» luôn chạy ở đường thật
  ]);
  // ADR-0229 Đ2, Đ6 + ADR-0266 Đ2: mọi quy tắc giá mùa vụ và chính sách giá chưa kết thúc (số ít) + quy tắc / chính sách các dòng của đơn đã chụp (kể cả đã kết thúc), nhóm hiện hành.
  const muaVu = await giaMuaVuChoDon(db, { tuNgay: TU_NGAY_MOI_QUY_TAC, ids: maQuyTacDaChup(stored), chinhSachIds: maChinhSachDaChup(stored) });
  return {
    catalog,
    stored,
    muaVu,
    // ADR-0047: chặng còn hiệu lực + ngày đi đang lưu (trộn thân cũ, dời ngày, kiểm id chặng); id hành khách đang lưu (đơn nháp: giữ id khi lưu lại).
    storedTrips: new Map(stored.map((s) => [s.id, { departDate: s.trip.departDate, legs: s.legs }] as const)),
    storedPassengerIds: new Set(paxRows.filter((p) => !p.voided).map((p) => p.id)),
    today: vnToday(new Date()),
    diemDenCuaDichVu,
    diemDenCuaDon,
  };
}

/**
 * ADR-0253 Đ1.5, Đ2.5: điểm đến của LỆNH lập / sửa nháp / tính thử. `gui` = mã thân gửi (đã qua `docDiemDen`), null = vắng. Lập (`dangLuu` null): vắng ⇒ mặc định; mã phải có thật
 * VÀ đang bật («Điểm đến này chưa nhận đơn.»). Sửa nháp (`dangLuu` = mã đang lưu): vắng hoặc gửi trùng ⇒ giữ (kể cả điểm đến đã tắt — đơn có sẵn chạy tiếp tới xong); gửi mã KHÁC ⇒
 * như lập (đổi sang điểm đến đang tắt bị từ chối — chọn chặt hơn, kế hoạch không nói). `doi` = lệnh đặt điểm đến mới cho đơn (lập, hoặc nháp đổi).
 */
export async function diemDenChoLenh(db: D1Database, gui: string | null, dangLuu: string | null): Promise<{ ok: true; ma: string; doi: boolean } | { ok: false; message: string }> {
  if (dangLuu !== null && (gui === null || gui === dangLuu)) return { ok: true, ma: dangLuu, doi: false };
  if (gui === null) return { ok: true, ma: await diemDenMacDinh(db), doi: true };
  if (!(await diemDenCoThat(db, gui))) return { ok: false, message: CAU_DIEM_DEN_KHONG_CO };
  if (!(await diemDenDangBat(db, gui))) return { ok: false, message: CAU_DIEM_DEN_CHUA_NHAN_DON };
  return { ok: true, ma: gui, doi: true };
}

const sameFields = (a: LegFields, b: LegFields): boolean =>
  a.pickupDate === b.pickupDate && a.pickupTime === b.pickupTime && a.pickupLocationId === b.pickupLocationId && a.pickupPlace === b.pickupPlace &&
  a.dropoffLocationId === b.dropoffLocationId && a.dropoffPlace === b.dropoffPlace;
const fieldsOf = (l: LegFields): LegFields => ({
  pickupDate: l.pickupDate, pickupTime: l.pickupTime, pickupLocationId: l.pickupLocationId, pickupPlace: l.pickupPlace, dropoffLocationId: l.dropoffLocationId, dropoffPlace: l.dropoffPlace,
});

/**
 * G17 (ADR-0052 D6.2 dòng MQ-07; kế hoạch docs/superpowers/plans/2026-10-09-g17-bao-tai-xe-doi-ngay.md): chặng của `PUT /trip` đổi NGÀY hoặc GIỜ đón → chữ
 * nhật ký `order_leg_updated` theo khuôn chặng (`moTaChang` — cùng hàm viết của route sửa chặng, hàm đọc tin `phanDoiCuaTin` nhận ra, `gioHen`). Nơi đón / trả
 * truyền GIỐNG NHAU hai bên ⇒ không bao giờ có giá trị nơi (luật cũ của PUT /trip: nhật ký không chứa địa điểm; đổi nơi vẫn chỉ là "đổi điểm đón" ở
 * `trip_updated`). Không đổi ngày / giờ → `{}` (không dòng chặng).
 */
function nhatKyGioChang(tenDichVu: string, cu: LegFields & { direction: "OUT" | "RETURN" }, moi: LegFields): { nhatKy?: string } {
  if (cu.pickupDate === moi.pickupDate && cu.pickupTime === moi.pickupTime) return {};
  const vao = (l: LegFields) => ({ direction: cu.direction, pickupDate: l.pickupDate, pickupTime: l.pickupTime, noiDon: "", noiTra: null });
  const nhatKy = moTaChang(tenDichVu, vao(cu), vao(moi));
  return nhatKy === null ? {} : { nhatKy };
}

/**
 * `PUT /api/orders/:id/trip` (bảng "Sửa thông tin chuyến" CŨ — ADR-0047 R2c, R4e; THUẦN): với mỗi dịch vụ, dời chặng đang lưu theo ngày đi mới
 * (`doiNgayChang`), trộn hai khoá cũ CÓ MẶT vào chặng chiều đi đầu (`tronChangCu` — vắng thì không đụng), rồi so với chặng đang lưu ra danh sách thao tác:
 * sửa (trường vận hành đổi), thêm (chiều đi mới), ĐÓNG (giờ + nơi đều rỗng → lý do NOT_NEEDED — cả đơn nháp: không xoá ở đường này). Trả `trip` mới với
 * `pickupTime`/`pickupPlace` = DẪN XUẤT sau khi trộn (ghi kép R3 + so nhật ký "trước → sau").
 */
export function keHoachChangTrip(
  stored: readonly StoredServiceRow[],
  updates: readonly { id: string; trip: ValidTrip; cu: { pickupTime?: string | null; pickupPlace?: string | null } }[],
): { updates: { id: string; trip: ValidTrip }[]; ops: LegOp[] } {
  const ops: LegOp[] = [];
  const out = updates.map((u) => {
    const st = stored.find((s) => s.id === u.id)!;
    const merged = tronChangCu(doiNgayChang(st.legs, st.trip.departDate, u.trip.departDate), u.cu, u.trip.departDate);
    for (const l of merged.legs) {
      if (l.id === null) ops.push({ kind: "insert", serviceId: u.id, leg: l });
      else {
        const cu = st.legs.find((x) => x.id === l.id)!;
        if (!sameFields(cu, l)) ops.push({ kind: "update", legId: l.id, fields: fieldsOf(l), ...nhatKyGioChang(st.name, cu, l) });
      }
    }
    if (merged.boChieuDi) ops.push({ kind: "close", legId: merged.boChieuDi, reason: "NOT_NEEDED" });
    const labelled = merged.legs.map((l) => {
      const old = l.id === null ? undefined : st.legs.find((x) => x.id === l.id);
      return { id: l.id ?? "", direction: l.direction, pickupDate: l.pickupDate, pickupTime: l.pickupTime, pickupLabel: l.pickupLocationId ? (old?.pickupLabel ?? "") : l.pickupPlace! };
    });
    return { id: u.id, trip: { ...u.trip, ...chieuDiDau(labelled) } };
  });
  return { updates: out, ops };
}

// ---- Route chặng SAU XÁC NHẬN (ADR-0047 A1; Ruling R1) — lập kế hoạch ghi (có I/O đọc), repository ghi --------------------------------------------

type Pickup = { pickupTime: string | null; pickupPlace: string | null };
type Failed = { ok: false; code: "invalid_input" | "leg_not_found" | "leg_closed" | "transfer_disabled"; message: string };

/** Nhãn nơi đón/trả của một chặng (tên điểm danh mục theo `names`, hoặc chữ). */
function noiCua(l: LegFields, names: ReadonlyMap<string, string>): { noiDon: string; noiTra: string | null } {
  return {
    noiDon: l.pickupLocationId ? (names.get(l.pickupLocationId) ?? "") : (l.pickupPlace ?? ""),
    noiTra: l.dropoffLocationId ? (names.get(l.dropoffLocationId) ?? null) : l.dropoffPlace,
  };
}
const moTaVao = (
  l: LegFields & { direction: "OUT" | "RETURN"; flightCode?: string | null; paxOverride?: number | null; exclusiveVehicle?: boolean; minVehicleSeats?: number | null },
  names: ReadonlyMap<string, string>,
) =>
  ({
    direction: l.direction, pickupDate: l.pickupDate, pickupTime: l.pickupTime, ...noiCua(l, names), soHieu: l.flightCode ?? null, soNguoiVe: l.paxOverride ?? null,
    xeRieng: l.exclusiveVehicle ?? false, choToiThieu: l.minVehicleSeats ?? null,
    // ADR-0258 Đ3: nhật ký là chữ người dùng đọc (Lịch sử đơn) — lượt mang chữ tạm ghi «Chưa có nơi đón», không lộ chữ tạm. CHỈ ở câu mô tả: `noiCua` giữ chữ thô cho ghi kép (`dauSau`).
    ...(laNoiDonTam(l) ? { noiDon: CHUA_CO_NOI_DON } : {}),
  });

/** Số khách HIỆU LỰC của một dịch vụ (L-R1 — ADR-0054 D10.3): `effectivePax` (một nguồn với `soKhachHieuLuc`, bài học Đợt E). */
async function soKhachDichVu(db: D1Database, serviceId: string): Promise<number> {
  const p = (await effectivePax(db, await servicePaxByIds(db, [serviceId]))).get(serviceId);
  return p ? tongKhach(p) : 0;
}
/** L-R1: số người chiều về MỚI / ĐỔI vượt số khách hiệu lực của dịch vụ → câu lỗi; null = đạt. */
const vuotLR1 = (so: number | null, soKhach: number): string | null =>
  so !== null && so > soKhach ? `Số người chiều về (${so}) không được nhiều hơn số khách của dịch vụ (${soKhach}).` : null;

/** Tên điểm đã biết từ chặng đang lưu của dịch vụ + điểm ĐANG DÙNG của những id mới (R7). Thiếu một id mới → lỗi. */
async function tenDiem(db: D1Database, stored: readonly StoredLeg[], ids: readonly (string | null)[], keep: ReadonlySet<string>): Promise<{ ok: true; names: Map<string, string> } | Failed> {
  const names = new Map<string, string>();
  for (const l of stored) {
    if (l.pickupLocationId) names.set(l.pickupLocationId, l.pickupLabel);
    if (l.dropoffLocationId && l.dropoffLabel !== null) names.set(l.dropoffLocationId, l.dropoffLabel);
  }
  const need = ids.filter((x): x is string => x !== null && !keep.has(x));
  const active = await activeLocations(db, need);
  for (const x of need) if (!active.has(x)) return { ok: false, code: "invalid_input", message: "Nơi đón / nơi trả: điểm đã chọn không còn dùng được — hãy chọn lại điểm khác hoặc gõ nơi đón." };
  for (const [k, v] of active) names.set(k, v);
  return { ok: true, names };
}

/** Dẫn xuất hai khoá cũ của dịch vụ sau khi thay tập chặng mở (ghi kép R3). */
const dauSau = (legs: readonly (LegFields & { id: string; direction: "OUT" | "RETURN" })[], names: ReadonlyMap<string, string>): Pickup =>
  chieuDiDau(legs.map((l) => ({ id: l.id, direction: l.direction, pickupDate: l.pickupDate, pickupTime: l.pickupTime, pickupLabel: noiCua(l, names).noiDon })));

const expectedOf = (body: Record<string, unknown> | null): string | null =>
  body && typeof body.expectedUpdatedAt === "string" && body.expectedUpdatedAt ? body.expectedUpdatedAt : null;

export interface AddLegPlan { serviceId: string; leg: ChangHopLe; expected: string; detail: string; mirror: Pickup }
/** `POST /api/orders/:id/legs` — kiểm thân `{ expectedUpdatedAt (của đơn), serviceId, leg }`, trần chặng, điểm đang dùng; dựng nhật ký + dẫn xuất mới. */
export async function planAddLeg(db: D1Database, orderId: string, body: Record<string, unknown> | null, today: string): Promise<{ ok: true; value: AddLegPlan } | Failed> {
  const expected = expectedOf(body);
  if (!expected) return { ok: false, code: "invalid_input", message: "Thiếu expectedUpdatedAt (mốc cập nhật của đơn mà trang đã đọc)." };
  const stored = await getStoredServices(db, orderId);
  const svc = typeof body!.serviceId === "string" ? stored.find((s) => s.id === body!.serviceId) : undefined;
  if (!svc) return { ok: false, code: "invalid_input", message: "Dịch vụ không thuộc đơn này — hãy tải lại trang." };
  const camThem = await kiemNhomChoPhepDuaDon(db, [svc], "sua"); // ADR-0118 Đ3
  if (!camThem.ok) return camThem;
  if (svc.legs.length >= MAX_CHANG_MOI_DICH_VU) return { ok: false, code: "invalid_input", message: `Mỗi dịch vụ tối đa ${MAX_CHANG_MOI_DICH_VU} lượt đưa đón.` };
  const raw = body!.leg && typeof body!.leg === "object" && !Array.isArray(body!.leg) ? { ...(body!.leg as Record<string, unknown>), id: undefined } : body!.leg;
  const k = kiemChang(raw, { at: "Lượt đưa đón", departDate: svc.trip.departDate, today });
  if (!k.ok) return { ok: false, code: "invalid_input", message: k.message };
  const named = await tenDiem(db, svc.legs, [k.value.pickupLocationId, k.value.dropoffLocationId], new Set());
  if (!named.ok) return named;
  // L-R1 (ADR-0054 D10.3): chặng mới có số người chiều về → ≤ số khách hiệu lực của dịch vụ.
  if (k.value.paxOverride != null) {
    const vuot = vuotLR1(k.value.paxOverride, await soKhachDichVu(db, svc.id));
    if (vuot) return { ok: false, code: "invalid_input", message: vuot };
  }
  const detail = moTaChang(svc.name, null, moTaVao(k.value, named.names))!;
  const mirror = dauSau([...svc.legs, { ...k.value, id: "~moi" }], named.names);
  return { ok: true, value: { serviceId: svc.id, leg: k.value, expected, detail, mirror } };
}

export interface EditLegPlan {
  legId: string;
  serviceId: string;
  fields: LegFields;
  expected: string;
  detail: string | null;
  mirror: Pickup;
  /** Ngày / giờ đón ĐANG LƯU — xét "sửa dưới mốc" theo min(giờ cũ, giờ mới) (ADR-0049 I14). */
  cu: { pickupDate: string | null; pickupTime: string | null };
  /** Các ô phụ sẽ ghi (số hiệu, số người về, xe riêng, số chỗ tối thiểu) — CHỈ khoá có trong thân (vắng = giữ). */
  oPhu: OPhuGhi;
  /** Ngày, giờ, nơi đón, nơi trả y nguyên (`chiDoiOPhu`) — route không xét mốc, giữ dấu đặt gấp nếu thân không có `datGap` (chủ Q-B 1/10). */
  chiOPhu: boolean;
  /**
   * Số người HIỆU LỰC của chặng trước / sau lệnh (`soNguoiChang`) — CHỈ khi thân có `paxOverride` (ADR-0104 Đ2 điểm gọi 4: máy đồng bộ chuyến theo số người;
   * giờ / nơi không đồng bộ — VK1-B). Vắng = lệnh không đụng số người.
   */
  soNguoi?: { truoc: number; sau: number };
}
/** `PUT /api/orders/:id/legs/:legId` — thân `{ expectedUpdatedAt (của CHẶNG), leg }`; không đổi chiều; điểm mới phải đang dùng; ngày đón đổi không được đã qua. */
export async function planEditLeg(db: D1Database, orderId: string, legId: string, body: Record<string, unknown> | null, today: string): Promise<{ ok: true; value: EditLegPlan } | Failed> {
  const row = await legById(db, legId, orderId);
  if (!row) return { ok: false, code: "leg_not_found", message: "Không tìm thấy lượt đưa đón của đơn này." };
  if (row.closed_at !== null) return { ok: false, code: "leg_closed", message: "Lượt đưa đón này đã bỏ — không sửa được." };
  const expected = expectedOf(body);
  if (!expected) return { ok: false, code: "invalid_input", message: "Thiếu expectedUpdatedAt (mốc cập nhật của lượt đưa đón mà trang đã đọc)." };
  const svc = (await getStoredServices(db, orderId)).find((s) => s.id === row.order_service_id)!;
  const camSua = await kiemNhomChoPhepDuaDon(db, [svc], "sua"); // ADR-0118 Đ3
  if (!camSua.ok) return camSua;
  const old = svc.legs.find((l) => l.id === legId)!;
  const raw = body!.leg && typeof body!.leg === "object" && !Array.isArray(body!.leg) ? { ...(body!.leg as Record<string, unknown>), id: undefined } : body!.leg;
  const k = kiemChang(raw, { at: "Lượt đưa đón", departDate: svc.trip.departDate, direction: old.direction, today, ngayCu: old.pickupDate });
  if (!k.ok) return { ok: false, code: "invalid_input", message: k.message };
  const keep = new Set([old.pickupLocationId, old.dropoffLocationId].filter((x): x is string => x !== null));
  const named = await tenDiem(db, svc.legs, [k.value.pickupLocationId, k.value.dropoffLocationId], keep);
  if (!named.ok) return named;
  const fields: LegFields = {
    pickupDate: k.value.pickupDate, pickupTime: k.value.pickupTime, pickupLocationId: k.value.pickupLocationId, pickupPlace: k.value.pickupPlace,
    dropoffLocationId: k.value.dropoffLocationId, dropoffPlace: k.value.dropoffPlace,
  };
  const oPhu: OPhuGhi = {
    ...(k.value.flightCode !== undefined ? { flightCode: k.value.flightCode } : {}),
    ...(k.value.paxOverride !== undefined ? { paxOverride: k.value.paxOverride } : {}),
    ...(k.value.exclusiveVehicle !== undefined ? { exclusiveVehicle: k.value.exclusiveVehicle } : {}),
    ...(k.value.minVehicleSeats !== undefined ? { minVehicleSeats: k.value.minVehicleSeats } : {}),
  };
  // L-R1 CHỈ cho giá trị MỚI / ĐỔI (TC-P10): so số khách HIỆU LỰC (có điều chỉnh) của dịch vụ.
  const soKhach = oPhu.paxOverride !== undefined ? await soKhachDichVu(db, svc.id) : null;
  if (oPhu.paxOverride != null && oPhu.paxOverride !== old.paxOverride) {
    const vuot = vuotLR1(oPhu.paxOverride, soKhach!);
    if (vuot) return { ok: false, code: "invalid_input", message: vuot };
  }
  const soNguoi = soKhach === null ? undefined : {
    truoc: soNguoiChang({ direction: old.direction, paxOverride: old.paxOverride }, soKhach),
    sau: soNguoiChang({ direction: old.direction, paxOverride: oPhu.paxOverride ?? null }, soKhach),
  };
  const sau = { ...fields, direction: old.direction, flightCode: oPhu.flightCode !== undefined ? oPhu.flightCode : old.flightCode, paxOverride: oPhu.paxOverride !== undefined ? oPhu.paxOverride : old.paxOverride,
    exclusiveVehicle: oPhu.exclusiveVehicle !== undefined ? oPhu.exclusiveVehicle : old.exclusiveVehicle, minVehicleSeats: oPhu.minVehicleSeats !== undefined ? oPhu.minVehicleSeats : old.minVehicleSeats };
  const detail = moTaChang(svc.name, moTaVao(old, named.names), moTaVao(sau, named.names));
  const mirror = dauSau(svc.legs.map((l) => (l.id === legId ? { ...l, ...fields } : l)), named.names);
  return {
    ok: true,
    value: { legId, serviceId: svc.id, fields, expected, detail, mirror, cu: { pickupDate: old.pickupDate, pickupTime: old.pickupTime }, oPhu, chiOPhu: chiDoiOPhu(old, fields), ...(soNguoi ? { soNguoi } : {}) },
  };
}

export interface PaxNhapPlan { legId: string; serviceId: string; paxOverride: number | null; expected: string; detail: string | null; mirror: Pickup }
/**
 * NHÁNH NHÁP của `PUT /api/orders/:id/legs/:legId` (ADR-0054 D10.3 "đường mới cho đơn nháp"; kế hoạch ô mới Task 3.5): thân CHỈ `{ expectedUpdatedAt (của CHẶNG),
 * paxOverride }` (route đã kiểm tập khoá). Chặng phải là chiều VỀ còn mở; L-R1 cho giá trị mới / đổi; `detail` null = không đổi gì. Ghi kép hai cột cũ không đổi.
 */
export async function planPaxOverrideNhap(db: D1Database, orderId: string, legId: string, body: Record<string, unknown>): Promise<{ ok: true; value: PaxNhapPlan } | Failed> {
  const row = await legById(db, legId, orderId);
  if (!row) return { ok: false, code: "leg_not_found", message: "Không tìm thấy lượt đưa đón của đơn này." };
  if (row.closed_at !== null) return { ok: false, code: "leg_closed", message: "Lượt đưa đón này đã bỏ — không sửa được." };
  const expected = expectedOf(body);
  if (!expected) return { ok: false, code: "invalid_input", message: "Thiếu expectedUpdatedAt (mốc cập nhật của lượt đưa đón mà trang đã đọc)." };
  if (row.direction !== "RETURN") return { ok: false, code: "invalid_input", message: "Lượt đưa đón: chỉ chiều về mới có số người chiều về riêng." };
  const p = docSoNguoiVe(body.paxOverride, "RETURN", "Lượt đưa đón");
  if (!p.ok) return { ok: false, code: "invalid_input", message: p.message };
  const svc = (await getStoredServices(db, orderId)).find((s) => s.id === row.order_service_id)!;
  const camNhap = await kiemNhomChoPhepDuaDon(db, [svc], "sua"); // ADR-0118 Đ3 (Ruling R-E): nhánh nháp của PUT …/legs/:legId cũng là sửa chặng
  if (!camNhap.ok) return camNhap;
  const old = svc.legs.find((l) => l.id === legId)!;
  if (p.value !== null && p.value !== old.paxOverride) {
    const vuot = vuotLR1(p.value, await soKhachDichVu(db, svc.id));
    if (vuot) return { ok: false, code: "invalid_input", message: vuot };
  }
  const names = new Map<string, string>();
  for (const l of svc.legs) {
    if (l.pickupLocationId) names.set(l.pickupLocationId, l.pickupLabel);
    if (l.dropoffLocationId && l.dropoffLabel !== null) names.set(l.dropoffLocationId, l.dropoffLabel);
  }
  const detail = moTaChang(svc.name, moTaVao(old, names), moTaVao({ ...old, paxOverride: p.value }, names));
  return { ok: true, value: { legId, serviceId: svc.id, paxOverride: p.value, expected, detail, mirror: dauSau(svc.legs, names) } };
}

export interface CloseLegPlan { legId: string; serviceId: string; reason: LyDoDongChang; expected: string; detail: string; mirror: Pickup }
/** `POST /api/orders/:id/legs/:legId/close` — thân `{ expectedUpdatedAt (của CHẶNG), reasonCode }`; lý do thuộc danh sách đóng ở mã (R6). */
export async function planCloseLeg(db: D1Database, orderId: string, legId: string, body: Record<string, unknown> | null): Promise<{ ok: true; value: CloseLegPlan } | Failed> {
  const row = await legById(db, legId, orderId);
  if (!row) return { ok: false, code: "leg_not_found", message: "Không tìm thấy lượt đưa đón của đơn này." };
  if (row.closed_at !== null) return { ok: false, code: "leg_closed", message: "Lượt đưa đón này đã bỏ rồi." };
  const expected = expectedOf(body);
  if (!expected) return { ok: false, code: "invalid_input", message: "Thiếu expectedUpdatedAt (mốc cập nhật của lượt đưa đón mà trang đã đọc)." };
  if (!isLyDoDongChang(body!.reasonCode)) return { ok: false, code: "invalid_input", message: "Cần chọn lý do bỏ lượt đưa đón." };
  const svc = (await getStoredServices(db, orderId)).find((s) => s.id === row.order_service_id)!;
  const old = svc.legs.find((l) => l.id === legId)!;
  const names = new Map<string, string>();
  for (const l of svc.legs) {
    if (l.pickupLocationId) names.set(l.pickupLocationId, l.pickupLabel);
    if (l.dropoffLocationId && l.dropoffLabel !== null) names.set(l.dropoffLocationId, l.dropoffLabel);
  }
  const detail = moTaChang(svc.name, moTaVao(old, names), null, body!.reasonCode)!;
  const mirror = dauSau(svc.legs.filter((l) => l.id !== legId), names);
  return { ok: true, value: { legId, serviceId: svc.id, reason: body!.reasonCode, expected, detail, mirror } };
}

export interface ReplaceLegPlan {
  legId: string;
  serviceId: string;
  leg: ChangHopLe;
  /** Mốc cập nhật CỦA ĐƠN (một khoá lạc quan cho cả lệnh đóng + thêm). */
  expected: string;
  /** Lý do đóng chặng cũ — `reasonCode` của thân thuộc `LY_DO_THAY_CHANG`; vắng / null = REPLACED. */
  reason: LyDoThayChang;
  detailDong: string;
  detailThem: string;
  mirror: Pickup;
  /** Ngày / giờ đón ĐANG LƯU của chặng cũ — route xét mốc theo min(giờ cũ, giờ mới), như lệnh sửa chặng (ADR-0049 D2, I14). */
  cu: { pickupDate: string | null; pickupTime: string | null };
}
/**
 * `POST /api/orders/:id/legs/:legId/replace` (C14 — đánh giá ERP 2026-10-07): thân `{ expectedUpdatedAt (của ĐƠN), leg }`. Chặng cũ phải còn mở; chặng mới
 * thuộc CÙNG dịch vụ với chặng cũ (khoá `serviceId` của thân, nếu có, bị bỏ qua) và CÙNG chiều (khác chiều → 400 — giả định: "thay" là đổi đúng chỗ đó;
 * đổi chiều thì bỏ + thêm rời như cũ). Kiểm chặng mới như route thêm (ngày đón đã qua → 400, điểm đang dùng, L-R1). Trần chặng và GHI KÉP tính trên tập
 * chặng SAU khi bỏ chặng cũ (dịch vụ đủ trần vẫn thay được; chặng cũ là chiều đi đầu thì hai cột cũ lấy nơi của chặng mới). Lý do đóng: `reasonCode`
 * thuộc `LY_DO_THAY_CHANG` (Đổi sang chặng khác / Nhập nhầm), vắng = REPLACED, mã khác → 400 (người điều phối quyết 2026-10-08). Trả kèm ngày / giờ của chặng cũ: thay chặng thực chất là sửa chặng đó, nên mốc xét CẢ chặng cũ lẫn chặng mới (người điều phối quyết 2026-10-08).
 */
export async function planReplaceLeg(db: D1Database, orderId: string, legId: string, body: Record<string, unknown> | null, today: string): Promise<{ ok: true; value: ReplaceLegPlan } | Failed> {
  const row = await legById(db, legId, orderId);
  if (!row) return { ok: false, code: "leg_not_found", message: "Không tìm thấy lượt đưa đón của đơn này." };
  if (row.closed_at !== null) return { ok: false, code: "leg_closed", message: "Lượt đưa đón này đã bỏ rồi." };
  const expected = expectedOf(body);
  if (!expected) return { ok: false, code: "invalid_input", message: "Thiếu expectedUpdatedAt (mốc cập nhật của đơn mà trang đã đọc)." };
  const lyDoRaw = body!.reasonCode ?? "REPLACED";
  if (!laLyDoThayChang(lyDoRaw)) {
    return { ok: false, code: "invalid_input", message: `Lý do bỏ lượt đưa đón khi thay chỉ là “${LY_DO_DONG_CHANG.REPLACED}” hoặc “${LY_DO_DONG_CHANG.WRONG_ENTRY}”.` };
  }
  const svc = (await getStoredServices(db, orderId)).find((s) => s.id === row.order_service_id)!;
  const camThay = await kiemNhomChoPhepDuaDon(db, [svc], "sua"); // ADR-0118 Đ3: kiểm TRƯỚC khi lập kế hoạch ghi — chặng cũ không bị đóng khi bị từ chối
  if (!camThay.ok) return camThay;
  // `svc.legs` chỉ có chặng MỞ: chặng vừa bị bỏ ở lệnh khác giữa hai lần đọc → báo "đã bỏ" (409), không đổ lỗi hệ thống.
  const old = svc.legs.find((l) => l.id === legId);
  if (!old) return { ok: false, code: "leg_closed", message: "Lượt đưa đón này đã bỏ rồi." };
  const conLai = svc.legs.filter((l) => l.id !== legId);
  if (conLai.length >= MAX_CHANG_MOI_DICH_VU) return { ok: false, code: "invalid_input", message: `Mỗi dịch vụ tối đa ${MAX_CHANG_MOI_DICH_VU} lượt đưa đón.` };
  const raw = body!.leg && typeof body!.leg === "object" && !Array.isArray(body!.leg) ? { ...(body!.leg as Record<string, unknown>), id: undefined } : body!.leg;
  const k = kiemChang(raw, { at: "Lượt đưa đón", departDate: svc.trip.departDate, today });
  if (!k.ok) return { ok: false, code: "invalid_input", message: k.message };
  if (k.value.direction !== old.direction) return { ok: false, code: "invalid_input", message: "Lượt thay phải cùng chiều với lượt cũ — đổi chiều thì bỏ lượt cũ rồi thêm lượt mới." };
  const named = await tenDiem(db, svc.legs, [k.value.pickupLocationId, k.value.dropoffLocationId], new Set());
  if (!named.ok) return named;
  if (k.value.paxOverride != null) {
    const vuot = vuotLR1(k.value.paxOverride, await soKhachDichVu(db, svc.id));
    if (vuot) return { ok: false, code: "invalid_input", message: vuot };
  }
  const detailDong = moTaChang(svc.name, moTaVao(old, named.names), null, lyDoRaw)!;
  const detailThem = moTaChang(svc.name, null, moTaVao(k.value, named.names))!;
  const mirror = dauSau([...conLai, { ...k.value, id: "~moi" }], named.names);
  return { ok: true, value: { legId, serviceId: svc.id, leg: k.value, expected, reason: lyDoRaw, detailDong, detailThem, mirror, cu: { pickupDate: old.pickupDate, pickupTime: old.pickupTime } } };
}

// ---- Danh sách hành khách (ADR-0047 A2) ---------------------------------------------------------------------------------------------------------

const toDong = (r: PassengerRow): DongHanhKhach => ({
  id: r.id, personKey: r.person_key, previousId: r.previous_id, voided: r.voided === 1, fullName: r.ten, birthYear: r.birth_year, paxCode: r.pax_code, updatedAt: r.updated_at,
});

/**
 * `GET/POST /api/orders/:id/passengers` — CHỈ dòng hiện hành (giả định G3: tên cũ không hiện), mỗi người dựng TỪNG khoá; cờ "danh sách nhiều hơn số khách"
 * so với số khách HIỆU LỰC của dịch vụ đông nhất (R9, G4 — `effectivePax`, một nguồn với danh sách đơn). Chỉ là cờ, không tự tăng số khách (N7).
 */
export async function passengerList(db: D1Database, orderId: string): Promise<PassengerListResponse> {
  const [rows, paxRows, meta] = await Promise.all([passengerRowsByOrders(db, [orderId]), servicePaxByOrder(db, orderId), getMeta(db, orderId)]);
  const passengers = dongHienHanh(rows.map(toDong)).map((p): PassengerDto => ({ personKey: p.personKey, rowId: p.id, fullName: p.fullName, birthYear: p.birthYear, paxCode: p.paxCode, updatedAt: p.updatedAt }));
  const soKhach = soKhachDoan([...(await effectivePax(db, paxRows)).values()]);
  return { passengers, soNguoiCoTen: passengers.length, soKhachDoan: soKhach, vuotSoKhach: vuotSoKhach(passengers.length, soKhach), orderUpdatedAt: meta?.updatedAt ?? "" };
}

export interface PassengerChangePlan {
  expected: string; chen: KeHoach["chen"]; huy: KeHoach["huy"]; detail: string; none: boolean;
  /** Khoá người HIỆN HÀNH của đơn SAU lệnh (`dongHienHanh` trên dòng đã đọc + dòng chèn − dòng huỷ) — đầu vào `sau.nguoi` của máy đồng bộ chuyến (ADR-0104 Đ2 điểm gọi 5). */
  nguoiSau: string[];
}
/**
 * `POST /api/orders/:id/passengers` (đơn ĐÃ XÁC NHẬN — R1): thân `{ expectedUpdatedAt (của đơn), them: [...], sua: [{ personKey, ... }], huy: [personKey] }`.
 * Kiểm từng người (`kiemHanhKhach`), lập kế hoạch chỉ-thêm (`keHoachHanhKhach` — R8). `none` = không có gì để ghi (sửa y nguyên).
 */
export async function planPassengerChange(db: D1Database, orderId: string, body: Record<string, unknown> | null, today: string): Promise<{ ok: true; value: PassengerChangePlan } | { ok: false; message: string }> {
  const expected = expectedOf(body);
  if (!expected) return { ok: false, message: "Thiếu expectedUpdatedAt (mốc cập nhật của đơn mà trang đã đọc)." };
  const b = body!;
  const them = kiemDanhSachHanhKhach(b.them ?? [], today, "Khách thêm");
  if (!them.ok) return them;
  if (!Array.isArray(b.sua ?? [])) return { ok: false, message: "Danh sách khách cần sửa không hợp lệ." };
  const sua: ThayDoiHanhKhach["sua"] = [];
  for (const [i, raw] of ((b.sua ?? []) as unknown[]).entries()) {
    const personKey = raw && typeof raw === "object" ? (raw as Record<string, unknown>).personKey : undefined;
    if (typeof personKey !== "string" || !personKey) return { ok: false, message: `Khách sửa ${i + 1}: thiếu mã người (personKey).` };
    const k = kiemHanhKhach({ ...(raw as Record<string, unknown>), id: undefined }, { at: `Khách sửa ${i + 1}`, today });
    if (!k.ok) return k;
    sua.push({ personKey, fullName: k.value.fullName, birthYear: k.value.birthYear, paxCode: k.value.paxCode });
  }
  const huy = b.huy ?? [];
  if (!Array.isArray(huy) || !huy.every((x) => typeof x === "string" && x)) return { ok: false, message: "Danh sách khách cần huỷ không hợp lệ." };
  const rows = (await passengerRowsByOrders(db, [orderId])).map(toDong);
  const plan = keHoachHanhKhach(rows, { them: them.value.map((t) => ({ ...t, id: null })), sua, huy: huy as string[] }, () => crypto.randomUUID());
  if (!plan.ok) return plan;
  const none = plan.value.chen.length === 0 && plan.value.huy.length === 0;
  const huySet = new Set(plan.value.huy);
  const nguoiSau = dongHienHanh([
    ...rows.map((r) => (huySet.has(r.id) ? { ...r, voided: true } : r)),
    ...plan.value.chen.map((c) => ({ ...c, voided: false, updatedAt: "" })),
  ]).map((p) => p.personKey);
  return { ok: true, value: { expected, chen: plan.value.chen, huy: plan.value.huy, detail: moTaThayDoiKhach(plan.value.dem), none, nguoiSau } };
}

/**
 * ADR-0118 Đ3 — CHỐT CHẶN MỘT HÀM cho mọi cửa GHI chặng và cửa xác nhận (`luu`: resolveLegPlaces ← lập / lưu nháp; `sua`: planAddLeg / planEditLeg / planReplaceLeg /
 * planPaxOverrideNhap / PUT …/trip; `xac-nhan`: route trạng thái): dịch vụ có mã danh mục mà nhóm HIỆN HÀNH tắt đưa đón (view `v_ctl_service_transfer`) → từ chối, mã
 * `transfer_disabled`, câu nêu tên dịch vụ + nhóm + cách sửa. Dịch vụ nhập tay (không mã) và Chưa phân loại luôn qua. Nơi gọi chỉ đưa dịch vụ ĐANG CÓ chặng mở / sắp ghi chặng.
 * Lệnh ĐÓNG chặng và các lệnh không đụng chặng (số khách, ghi chú, huỷ) KHÔNG gọi hàm này. Tên nhóm lấy qua hàm công bố của `catalog` (Ruling R-C); cổng đọc từ view.
 */
export async function kiemNhomChoPhepDuaDon(
  db: D1Database,
  dichVu: readonly { catalogCode: string | null; name: string }[],
  cua: CuaDuaDon,
): Promise<{ ok: true } | { ok: false; code: "transfer_disabled"; message: string }> {
  const coMa = dichVu.filter((d): d is { catalogCode: string; name: string } => d.catalogCode !== null);
  if (coMa.length === 0) return { ok: true };
  const tat = await dichVuTatDuaDon(db, coMa.map((d) => d.catalogCode));
  if (tat.size === 0) return { ok: true };
  const phamLoi = coMa.filter((d) => tat.has(d.catalogCode));
  const maLoi = phamLoi.map((d) => d.catalogCode);
  const [tenNhom, khongDon] = await Promise.all([tenNhomHienHanh(db, maLoi), maDatKhongDon(db, maLoi)]); // ADR-0149 R-0149-B: chỉ để viết câu đúng lý do; cổng là view ở trên
  const duyet = new Set<string>();
  const ds = phamLoi.filter((d) => !duyet.has(d.name) && !!duyet.add(d.name)).map((d) => ({ ten: d.name, nhom: tenNhom.get(d.catalogCode) ?? null, rieng: khongDon.has(d.catalogCode) }));
  return { ok: false, code: "transfer_disabled", message: cauNhomTatDuaDon(ds, cua) };
}

/**
 * ADR-0047 A1, Ruling R7 (có I/O): điểm danh mục ở nơi đón/nơi trả của chặng phải ĐANG DÙNG (`v_loc_location_label`, mọi loại điểm) — TRỪ chặng đang lưu
 * giữ nguyên điểm cũ (điểm đã ngừng sau khi lưu không chặn lần lưu sau). Xong thì đặt `trip.pickupTime/pickupPlace` = DẪN XUẤT (`chieuDiDau`, nơi = tên điểm
 * hoặc chữ) — nguồn của GHI KÉP hai cột cũ (Ruling R3) và của nhật ký. Trả đơn mới (không sửa đầu vào).
 */
export async function resolveLegPlaces(
  db: D1Database, order: ValidOrder, ctx: OrderValidationContext,
): Promise<{ ok: true; value: ValidOrder } | { ok: false; message: string; code?: "transfer_disabled" }> {
  // ADR-0118 Đ3: chốt chặn «nhóm tắt đưa đón» ở CỬA CHUNG của lập đơn và lưu nháp — chạy trên chặng SAU KHI đã trộn thân cũ (`tronChangCu`), TRƯỚC mọi ghi.
  const cam = await kiemNhomChoPhepDuaDon(db, dichVuCanHoiDuaDon(order.services), "luu");
  if (!cam.ok) return cam;
  const known = new Map<string, string>();
  const kept = new Set<string>();
  for (const s of ctx.stored) {
    for (const l of s.legs) {
      if (l.pickupLocationId) {
        known.set(l.pickupLocationId, l.pickupLabel);
        kept.add(`${l.id}|p|${l.pickupLocationId}`);
      }
      if (l.dropoffLocationId && l.dropoffLabel !== null) {
        known.set(l.dropoffLocationId, l.dropoffLabel);
        kept.add(`${l.id}|d|${l.dropoffLocationId}`);
      }
    }
  }
  const need = new Set<string>();
  for (const s of order.services) {
    for (const l of s.legs) {
      if (l.pickupLocationId && !kept.has(`${l.id}|p|${l.pickupLocationId}`)) need.add(l.pickupLocationId);
      if (l.dropoffLocationId && !kept.has(`${l.id}|d|${l.dropoffLocationId}`)) need.add(l.dropoffLocationId);
    }
  }
  const active = await activeLocations(db, [...need]);
  for (const id of need) if (!active.has(id)) return { ok: false, message: "Nơi đón / nơi trả: điểm đã chọn không còn dùng được — hãy chọn lại điểm khác hoặc gõ nơi đón." };
  for (const [id, name] of active) known.set(id, name);
  const services = order.services.map((s) => {
    const labelled = s.legs.map((l) => ({ id: l.id ?? "", direction: l.direction, pickupDate: l.pickupDate, pickupTime: l.pickupTime, pickupLabel: l.pickupLocationId ? known.get(l.pickupLocationId)! : l.pickupPlace! }));
    return { ...s, trip: { ...s.trip, ...chieuDiDau(labelled) } };
  });
  return { ok: true, value: { ...order, services } };
}

/**
 * Đơn đầy đủ; với đơn NHÁP điền thêm `catalogStatus` (giá danh mục đã đổi / dịch vụ đã ẩn) để người sửa biết; với đơn ĐÃ XÁC NHẬN HOẶC ĐÃ HUỶ có
 * dòng điều chỉnh (ADR-0014 điều 6, Phase B), overlay SỐ HIỆN HÀNH (gốc + điều chỉnh gần nhất) — chủ dự án đã chọn: màn hình chính hiện số mới, số
 * gốc xem qua lịch sử đơn (`order.history.view`, đã có). KHÔNG đổi gì trong CSDL ở đây, chỉ dựng lại DTO trả về.
 * CỐ Ý áp cho CẢ đơn đã huỷ (không chỉ đã xác nhận): huỷ đơn (điều 11) không đổi cột tiền, chỉ đổi `status`, nên một đơn từng được sửa số khách
 * rồi bị huỷ sau đó VẪN phải hiện đúng số đã sửa gần nhất — không được "quên" điều chỉnh và lùi lại số gốc chỉ vì đổi trạng thái (bản đầu có lỗi
 * này: chỉ overlay khi `status === "confirmed"`, khiến đơn đã huỷ hiện sai). `draft` không cần xét: không đường nào ghi được điều chỉnh cho đơn
 * nháp (route sửa số khách bắt buộc `status === "confirmed"`), và đơn không có đường quay lại `draft` sau khi đã `confirmed` (`rules.ts` TRANSITIONS).
 * `xemDuDatGap` BẮT BUỘC (chủ H4 / N-14): người gọi hỏi ô `order.leg.short_notice.view` của người xem — thiếu thì mã không biên dịch; mọi DTO chặng trả ra
 * đi qua `datGapTheoVai`.
 */
export async function loadOrderView(db: D1Database, id: string, xemDuDatGap: boolean): Promise<OrderDetailDto | null> {
  const v = await loadOrderViewGoc(db, id, xemDuDatGap);
  if (!v) return null;
  // Cờ «có đưa đón» của từng dịch vụ (cùng view với chốt chặn `kiemNhomChoPhepDuaDon`) — để trang đơn ẩn khối «Đưa đón» khi không dịch vụ nào có.
  const tat = await dichVuTatDuaDon(db, v.services.flatMap((s) => (s.catalogCode ? [s.catalogCode] : [])));
  return { ...v, services: v.services.map((s) => ({ ...s, transferEnabled: !(s.catalogCode && tat.has(s.catalogCode)) })) };
}

async function loadOrderViewGoc(db: D1Database, id: string, xemDuDatGap: boolean): Promise<OrderDetailDto | null> {
  const order = await findOrder(db, id);
  if (!order) return null;
  if (order.status === "draft") {
    const codes = order.services.flatMap((s) => (s.catalogCode ? [s.catalogCode] : []));
    const [catalog, muaVu] = await Promise.all([getEffectiveServices(db, codes), giaMuaVuChoDon(db, { tuNgay: TU_NGAY_MOI_QUY_TAC })]); // ADR-0229 Đ7b
    // Phí đưa đón của NHÁP: dòng đã lưu (dự kiến) + lượt đón mở máy chưa tính được (O_TRONG / HAI_CAP) — tính lúc đọc theo công tắc hôm nay; số đổi của văn phòng giữ theo id chặng (ADR-0218).
    const dvNhap = order.services.map((s) => ({ ref: s.id, ten: s.name, catalogCode: s.catalogCode, pax: s.pax, legs: s.legs.map((l) => ({ ...l, legKey: l.id })) }));
    const song = await tinhPhiNhap(db, dvNhap, { bookerPartyId: order.bookerPartyId, doiTay: (await docPhiDaLuu(db, id)).doiTay, ngay: vnToday(new Date()), diemDen: order.diemDen.ma });
    return datGapTheoVai(
      {
        ...order,
        phiDuaDon: phiDuaDonDto({ nhap: true, dong: order.phiDuaDon?.dong ?? [], songNhap: song }),
        services: order.services.map((s) => ({ ...s, catalogStatus: catalogStatusOf(s, s.catalogCode ? catalog.get(s.catalogCode) : undefined, muaVu) })),
      },
      xemDuDatGap,
    );
  }
  const latest = await getLatestAdjustment(db, id);
  return datGapTheoVai(latest ? applyAdjustmentToOrder(order, latest.after) : order, xemDuDatGap);
}

/** Câu chung của ADR-0250 (chữ mục 7 bản thiết kế + bốn câu ghép ở ADR). */
export const CAU_BEN_DAT_NOI_BO = "Hồ sơ này là nhân viên Tour Đảo nên không đứng tên đơn được. Chọn đối tác khác.";
// ADR-0250 Đ2 + phán quyết B3-R17: «loại đối tác» bị bảng từ loại (thay «Vai người dùng», Hiến chương 5.27) — câu đã duyệt đổi đúng chữ đó.
export const CAU_BEN_DAT_KHONG_HUONG = "Hồ sơ này chưa được hưởng hoa hồng. Nhờ Quản trị gắn vai người dùng là đối tác ở Danh bạ.";
export const CAU_BEN_DAT_CHUA_GAN = "Chưa gắn được đối tác cho số này. Văn phòng sẽ gắn.";
export const CAU_BEN_DAT_TRUNG_SO = CAU_TRUNG_SO; // một nguồn chữ với giao diện (src/shared/o-doi-tac.ts)
export const CAU_BEN_DAT_DUNG_LAI = CAU_DUNG_LAI_HO_SO;
const CAU_HO_SO_KHONG_DUNG = "Hồ sơ khách không còn dùng được, hãy chọn lại.";
const CAU_TO_CHUC_KHONG_HUONG = "Hồ sơ tổ chức này không phải đối tác được hưởng hoa hồng.";

/**
 * Kết quả «bảo đảm là đối tác» (ADR-0250 Đ2). `ok: true` — câu ghi (`dungLai` = máy chủ dùng lại hồ sơ có sẵn tìm theo số; `taoMoi` = lô chèn hồ sơ mới có cổng — vấp cổng thì
 * nơi gọi tra lại MỘT lần). `ok: false` — 400 / 409 (`trung`: danh sách hồ sơ trùng số, chỉ mã và tên, chỉ cho người xem được hồ sơ). `ok: "khong_gan"` — chỉ người KHÔNG xem
 * được hồ sơ: nháp lưu không bên đặt, câu chung (không lộ tên / mã / vai hồ sơ nào).
 */
export type ResolvedBooker =
  | { ok: true; write: BookerWrite; dungLai: boolean; taoMoi: boolean; /** ADR-0250 B3-R13: loại đối tác CHÍNH lô này mở cho bên đặt (tạo mới / gắn thêm «Khách lẻ») — luật đọc trước lô tính như đã có. */ seMangLoai?: string }
  | { ok: false; status: 400 | 409; code: "invalid_input" | "ben_dat_noi_bo" | "ben_dat_khong_huong" | "ben_dat_trung_so"; message: string; trung?: { partyId: string; ten: string }[] }
  | { ok: "khong_gan"; message: string; write: BookerWrite };

/** Người đang lập / sửa đơn: `xemHoSo` = qua ô `party.view`; `giuDoiTac` = giữ quyền Đối tác (không bao giờ đi nhánh tạo / gắn loại — giữ đường cũ). */
export interface NguoiGhiBenDat { staffId: string; xemHoSo: boolean; giuDoiTac: boolean; permissions: readonly import("../../shared/permissions").PermissionCode[] }

/** Lỗi lô vì cổng `chiKhiChuaCoSo` chặn câu chèn hồ sơ (người khác vừa tạo hồ sơ cùng số) — nơi gọi tra lại một lần (ADR-0098 Đ5). Chuỗi lỗi do parties công bố. */
export const laLoiDuaHoSo = (e: unknown): boolean => String((e as Error)?.message ?? e).includes(LOI_CONG_HO_SO_TRUNG_SO);

/**
 * Người đặt đã kiểm dạng → câu ghi. Tài khoản giữ quyền Đối tác: đường CŨ nguyên vẹn (hồ sơ có sẵn phải đang hoạt động và là cá nhân, hoặc tổ chức được hưởng; hồ sơ mới = cá nhân + số
 * chính + vai CUSTOMER — ADR-0011 điều 1) — máy chủ đã ép bên đặt theo tư cách trước đó (ADR-0077 đ3, ADR-0185 giữ). Người còn lại: «bảo đảm là đối tác» (ADR-0250 Đ2): tra theo số
 * trước (ADR-0098 Đ1), xét hồ sơ bằng luật thuần `xetBenDat` của parties, gắn loại «Khách lẻ» (`LD_MUA_MOI`) cùng lô khi gắn được; hồ sơ mới mang loại đó (không còn CUSTOMER).
 * `current` = người đặt đang lưu trên đơn (mẩu nhật ký "từ A sang B"; tạo đơn = không có).
 */
export async function resolveBooker(
  db: D1Database,
  booker: BookerInput,
  ai: NguoiGhiBenDat,
  now: Date,
  current: { id: string | null; name: string | null } = { id: null, name: null },
): Promise<ResolvedBooker> {
  const staffId = ai.staffId;
  const ghi = (partyId: string | null, ten: string | null, before: D1PreparedStatement[] = []): BookerWrite => ({ partyId, before, note: describeBookerChange(current, { id: partyId, name: ten }) });
  if (booker.kind === "none") return { ok: true, write: ghi(null, null), dungLai: false, taoMoi: false };
  const at = now.toISOString();
  const today = vnToday(now);
  const sai = (message: string): ResolvedBooker => ({ ok: false, status: 400, code: "invalid_input", message });
  const khongGan = (): ResolvedBooker => ({ ok: "khong_gan", message: CAU_BEN_DAT_CHUA_GAN, write: ghi(null, null) });
  if (ai.giuDoiTac) {
    if (booker.kind === "existing") {
      const row = await db
        .prepare("SELECT display_name, party_kind, active FROM v_pty_party_label WHERE id = ?")
        .bind(booker.partyId)
        .first<{ display_name: string; party_kind: "PERSON" | "ORGANIZATION"; active: number }>();
      if (!row || row.active !== 1) return sai(CAU_HO_SO_KHONG_DUNG);
      if (row.party_kind !== "PERSON" && !(await laNguoiHuong(db, booker.partyId))) return sai(CAU_TO_CHUC_KHONG_HUONG);
      return { ok: true, write: ghi(booker.partyId, row.display_name), dungLai: false, taoMoi: false };
    }
    const name = validatePersonFullName(booker.fullName);
    if (!name.ok) return sai(name.message);
    const phone: ContactInput = { kind: "PHONE", value: booker.phone, valueNormalized: booker.phone, label: null, isPrimary: true };
    const role: RoleInput = { roleTypeCode: "CUSTOMER", locationId: null, from: today, to: null };
    const made = newPersonStatements(db, { name: name.value, contacts: [phone], roles: [role], contactsFrom: today }, staffId, at);
    const display = composePersonName(name.value);
    const log = auditStatement(db, { staffId, action: "party_created", at, targetType: "party", targetId: made.partyId, detail: `cá nhân "${display}" (tạo khi lập/sửa đơn)` });
    return { ok: true, write: ghi(made.partyId, display, [...made.statements, log]), dungLai: false, taoMoi: false };
  }
  /** Xét MỘT hồ sơ có sẵn (chọn, hoặc trùng đúng một theo số). */
  const xetCoSan = async (partyId: string, dungLai: boolean): Promise<ResolvedBooker> => {
    const [f, ten, laDoiTac, tk] = await Promise.all([
      dacDiemBenDat(db, partyId),
      db.prepare("SELECT display_name FROM v_pty_party_label WHERE id = ?").bind(partyId).first<{ display_name: string }>(),
      hoSoLaDoiTac(db, partyId),
      accountOfParty(db, { id: staffId, permissions: ai.permissions }, partyId),
    ]);
    const kq = xetBenDat(
      f ? { partyKind: f.party_kind, active: f.active === 1, noiBoTheoVai: f.noi_bo === 1, coVaiNgoai: f.co_vai_ngoai === 1 } : null,
      tk.linked && tk.coQuyenNoiBo,
      laDoiTac,
    );
    const tenHoSo = ten?.display_name ?? null;
    switch (kq) {
      case "KHONG_DUNG_DUOC": return sai(CAU_HO_SO_KHONG_DUNG);
      case "TO_CHUC_CHUA_LA_DOI_TAC": return sai(CAU_TO_CHUC_KHONG_HUONG);
      case "NOI_BO": return ai.xemHoSo ? { ok: false, status: 409, code: "ben_dat_noi_bo", message: CAU_BEN_DAT_NOI_BO } : khongGan();
      case "KHONG_HUONG": return ai.xemHoSo ? { ok: false, status: 409, code: "ben_dat_khong_huong", message: CAU_BEN_DAT_KHONG_HUONG } : khongGan();
      case "LA_DOI_TAC": return { ok: true, write: ghi(partyId, tenHoSo), dungLai, taoMoi: false };
      case "GAN_DUOC": {
        // Mở loại «Khách lẻ» + nhật ký ngay sau (`changes() > 0`: dòng đã có ⇒ không ghi). Chi tiết chỉ mã loại — không tên, không số.
        // B3-R14: «Khách lẻ» đóng trong hôm nay rồi gắn lại cùng ngày ⇒ mở lại đúng dòng đó (câu mở lại vai trong ngày của parties), không chèn dòng chồng lấn (trigger party_role_overlap ⇒ 500).
        const dongHomNay = await loaiMuaMoiDongTuNgay(db, partyId, today);
        const gan = dongHomNay ? reopenAccountRoleStatement(db, partyId, dongHomNay, staffId, at) : ganLoaiMuaMoiStatement(db, partyId, today, staffId, at);
        const log = auditStatement(db, { staffId, action: "party_partner_type_added_on_order", at, targetType: "party", targetId: partyId, detail: LOAI_NGUOI_MUA_MOI }, "changes() > 0");
        return { ok: true, write: ghi(partyId, tenHoSo, [gan, log]), dungLai, taoMoi: false, seMangLoai: LOAI_NGUOI_MUA_MOI };
      }
    }
  };
  if (booker.kind === "existing") return xetCoSan(booker.partyId, false);
  const name = validatePersonFullName(booker.fullName);
  if (!name.ok) return sai(name.message);
  const khop = await hoSoCaNhanTrungSo(db, booker.phone);
  if (khop.length === 1) return xetCoSan(khop[0]!.id, true);
  if (khop.length > 1) {
    return ai.xemHoSo
      ? { ok: false, status: 409, code: "ben_dat_trung_so", message: CAU_BEN_DAT_TRUNG_SO, trung: khop.map((k) => ({ partyId: k.id, ten: k.display_name })) }
      : khongGan();
  }
  const phone: ContactInput = { kind: "PHONE", value: booker.phone, valueNormalized: booker.phone, label: null, isPrimary: true };
  const role: RoleInput = { roleTypeCode: LOAI_NGUOI_MUA_MOI, locationId: null, from: today, to: null };
  const made = newPersonStatements(db, { name: name.value, contacts: [phone], roles: [role], contactsFrom: today }, staffId, at, { chiKhiChuaCoSo: booker.phone });
  const display = composePersonName(name.value);
  // Nhật ký của hồ sơ: như POST /api/parties (loại + tên), KHÔNG SĐT.
  const log = auditStatement(db, { staffId, action: "party_created", at, targetType: "party", targetId: made.partyId, detail: `cá nhân "${display}" (tạo khi lập/sửa đơn)` });
  return { ok: true, write: ghi(made.partyId, display, [...made.statements, log]), dungLai: false, taoMoi: true, seMangLoai: LOAI_NGUOI_MUA_MOI };
}

// ---- Phí đưa đón trên đơn NHÁP (Đợt C; từ ADR-0218: máy tính từ giá gốc Sheet) -----------------------------------------------------------------------

/** Bối cảnh của một lần tính phí: bên đặt (cấp, chương trình theo đối tác), số đổi của văn phòng theo khoá chặng của `dv`, ngày tính (giờ Việt Nam — ngày xác nhận, hoặc hôm nay với nháp). */
export interface BoiCanhPhiNhap { bookerPartyId: string | null; doiTay: ReadonlyMap<string, DoiTayLuu>; ngay: string; /** ADR-0250 B3-R13: loại lô lưu sắp mở cho bên đặt */ vaiSeCo?: string | null;
  /** ADR-0254 Đ2.2: điểm đến CỦA ĐƠN (bắt buộc) — ngày bắt đầu thu phí tra theo điểm đến này (riêng rồi chung). */
  diemDen: string }

/**
 * Phí đưa đón của một đơn ở ngày `v.ngay`: công tắc «ngày bắt đầu áp» của pricing (`ngayBatDauApPhiDon`, chỉ đọc) — chưa bật hoặc `ngay` trước ngày đó ⇒ `KHONG_PHI` (không dòng, không thiếu, số đổi trong thân
 * bị bỏ qua sau khi đã kiểm). Đang áp ⇒ MỘT đường tính duy nhất `tinhPhiDonGiaGoc` của pricing (Hiến chương 5.4), `phiNhapMay` (thuần) dựng dòng và danh sách thiếu. Cấp và mức giảm tra theo `ngay`;
 * chương trình theo NGÀY ĐÓN của từng lượt. Không ném lỗi tràn: số khách mỗi dịch vụ ≤ MAX_GUESTS_PER_SERVICE (50), đơn giá ≤ 5.000.000 đ ⇒ tích luôn là số nguyên an toàn.
 */
export async function tinhPhiNhap(db: D1Database, dv: readonly DichVuChoPhi[], v: BoiCanhPhiNhap): Promise<PhiNhap> {
  if (!dv.some((s) => s.legs.some((l) => !l.closed))) return KHONG_PHI;
  const batDau = await ngayBatDauApPhiDon(db, v.diemDen);
  if (batDau === null || v.ngay < batDau) return KHONG_PHI;
  const luot = luotDauVao(dv, v.doiTay);
  const ketQua = await tinhPhiDonGiaGoc(db, { bookerPartyId: v.bookerPartyId, ngayXacNhan: v.ngay, luot, vaiSeCo: v.vaiSeCo ?? null });
  return phiNhapMay(dv, ketQua);
}

/** Dòng phí đã lưu của đơn `orderId` (đọc `feeRowsStatement`): số đổi của văn phòng (kể cả người đổi gốc) + tóm tắt để viết nhật ký «cũ → mới», cùng theo id chặng. */
export async function docPhiDaLuu(db: D1Database, orderId: string): Promise<{ doiTay: Map<string, DoiTayLuu>; tomTat: Map<string, TomTatPhi> }> {
  const { results } = await feeRowsStatement(db, orderId).all<FeeRow>();
  return { doiTay: doiTayTuDong(results), tomTat: new Map(results.map((r) => [r.transfer_leg_id, tomTatTuDongDaLuu(r)])) };
}

/** Dịch vụ của thân lập / lưu nháp → đầu vào tính phí, khoá chặng = vị trí `"<dịch vụ>|<chặng>"` (cùng khoá với nơi sinh id chặng ở repository `legWrites`). */
export const dichVuNhapChoPhi = (services: readonly ValidOrder["services"][number][]): DichVuChoPhi[] =>
  services.map((s, i) => ({ ref: String(i), ten: s.name, catalogCode: s.catalogCode, pax: s.pax, legs: s.legs.map((l, j) => ({ ...l, legKey: `${i}|${j}` })) }));

/**
 * Cộng phí vào tạm tính và tổng của đơn sẽ ghi (giảm giá đã kiểm trên dòng dịch vụ ở `validateOrder` — không đổi). ADR-0251 Q1.3: bên đặt sẽ ghi là đối tác được hưởng
 * (`benDatHuong`) ⇒ phí KHÔNG vào tổng của khách (`phiBenDatTra` = true, cộng 0). `phiBenDatTra` BẮT BUỘC để máy kiểm kiểu chỉ ra mọi nơi gọi.
 * Số đo Trả sau của nơi gọi luôn cộng đủ phí (Q1.6): `tong + (phiBenDatTra ? phi.tong : 0)`.
 */
export const congPhiVaoDon = <T extends { subtotal: number; total: number }>(order: T, phi: PhiNhap, phiBenDatTra: boolean): T => {
  const phiKhach = phiTrongPhaiThuTheoCo(phiBenDatTra, phi.tong);
  return { ...order, subtotal: order.subtotal + phiKhach, total: order.total + phiKhach };
};

/**
 * Chặng của đơn nháp SAU một lệnh sửa chặng (đọc từ CSDL, áp lệnh trong bộ nhớ) → đầu vào tính phí, khoá chặng = id chặng. `ops`: cập nhật nơi đón / trả, đóng,
 * thêm chặng (chặng thêm PHẢI có id sinh sẵn — `idChangMoi`). `paxOverride`: số người chiều về mới của một chặng.
 */
export function dichVuDangLuuChoPhi(
  stored: readonly StoredServiceRow[], sua: { ops?: readonly LegOp[]; paxOverride?: { legId: string; giaTri: number | null } } = {},
): DichVuChoPhi[] {
  return stored.map((s) => {
    const legs: DichVuChoPhi["legs"][number][] = [];
    for (const l of s.legs) {
      const op = sua.ops?.find((o) => (o.kind === "update" || o.kind === "close") && o.legId === l.id);
      if (op?.kind === "close") continue;
      legs.push({
        legKey: l.id, direction: l.direction, exclusiveVehicle: l.exclusiveVehicle,
        paxOverride: sua.paxOverride?.legId === l.id ? sua.paxOverride.giaTri : l.paxOverride,
        // ADR-0218 Đ2.2: chương trình khớp theo NGÀY ĐÓN — lệnh «update» đổi ngày đón thì tính theo ngày MỚI (nơi đón / trả không đổi phí).
        pickupDate: op?.kind === "update" ? op.fields.pickupDate : l.pickupDate,
      });
    }
    for (const op of sua.ops ?? []) {
      if (op.kind !== "insert" || op.serviceId !== s.id || op.leg.id === null) continue;
      legs.push({ legKey: op.leg.id, direction: op.leg.direction, exclusiveVehicle: op.leg.exclusiveVehicle, paxOverride: op.leg.paxOverride, pickupDate: op.leg.pickupDate });
    }
    return { ref: s.id, ten: s.name, catalogCode: s.catalogCode, pax: s.pax, legs };
  });
}

/** Lệnh `PUT /trip` của đơn nháp: chặng THÊM nhận id sinh sẵn — để dòng phí của chặng mới trỏ đúng id trước khi lô chạy. */
export const idChangMoi = (ops: readonly LegOp[]): LegOp[] => ops.map((op) => (op.kind === "insert" && op.leg.id === null ? { ...op, leg: { ...op.leg, id: crypto.randomUUID() } } : op));

/**
 * Câu dòng phí của đơn NHÁP cho lô sửa chặng (`PUT …/legs/:legId` nhánh nháp, `PUT …/trip` của nháp). `truoc` đứng TRƯỚC câu khoá lạc quan của lô (gác bằng đúng
 * điều kiện của câu đó — `GacTruoc`): xoá dòng phí cũ, chèn dòng phí của chặng ĐÃ CÓ. `sau` đứng SAU chặng mới: dòng phí của chặng MỚI (khoá ngoại tới chặng vừa
 * chèn; gác = chính id chặng mới). Tạm tính / tổng tính lại bằng `cauTienNhapSauPhi` (repository.ts, gác wonGuard). `sortTu` = số dòng dịch vụ đang lưu.
 */
export function cauPhiNhap(db: D1Database, orderId: string, phi: PhiNhap, g: GacTruoc, changMoi: ReadonlySet<string>, sortTu: number): { truoc: D1PreparedStatement[]; sau: D1PreparedStatement[] } {
  const dong: (DongPhiGhi & { moi: boolean })[] = [];
  for (const [legKey, p] of phi.theoChang) {
    dong.push({ ...p, legId: legKey, id: crypto.randomUUID(), orderId, sortOrder: sortTu + dong.length, moi: changMoi.has(legKey) });
  }
  return {
    truoc: [feeItemsDeleteTruoc(db, g), ...dong.filter((d) => !d.moi).map((d) => feeItemInsertTruoc(db, d, g))],
    sau: dong.filter((d) => d.moi).map((d) => feeItemInsert(db, d, d.legId)),
  };
}

// ---- Phí đưa đón LÚC XÁC NHẬN (Đợt C, Task 4; ADR-0147 Đ3, ADR-0203; trang ghép 2026-10-28 §3) -------------------------------------------------------------

/** Kết quả chuẩn bị phí của bước xác nhận. `cauLenh(mốc)` = câu đứng TRƯỚC câu đổi trạng thái trong lô (rỗng ⇔ đơn phí chưa áp và không còn dòng phí cũ). */
export interface PhiDonXacNhan {
  /** Phí đang áp ở ngày xác nhận (công tắc «ngày bắt đầu áp»). */
  apDung: boolean;
  /** Lượt đón còn mở chưa chọn phí (ADR-0214: CHUA_CHON) — khác rỗng thì cửa xác nhận từ chối (hoặc Gửi đơn đi nhánh A). Chiều + tên dịch vụ cho câu `cauThieuPhiDon`. */
  thieu: { legKey: string; direction: "OUT" | "RETURN"; tenDichVu: string; lyDo: LyDoThieuPhiDonDto }[];
  /** Σ dòng dịch vụ + Σ dòng phí tìm được (chặng thiếu chưa có tiền); ADR-0251: đơn sẽ mang dấu 1 ⇒ chỉ Σ dòng dịch vụ (trigger 0224 so đúng vế này). */
  subtotalMoi: number;
  /** Tổng phải thu của KHÁCH theo `subtotalMoi` (giảm giá chỉ so với dòng dịch vụ — đã chặn lúc lưu nháp; `effectiveMoney` kẹp ≥ 0). Lời khai đặt cọc đọc số này. */
  totalMoi: number;
  /** ADR-0251 Q1.6: số đo của cổng Trả sau = tiền dịch vụ sau giảm + ĐỦ phí, bất kể dấu (đơn dấu 1 không đo thấp đi). Đơn dấu 0: bằng `totalMoi`. */
  tongGomPhi: number;
  /** ADR-0251 Q1.1: dấu câu xác nhận SẼ ghi (cùng vị từ `VE_BEN_DAT_HUONG` với `ORDER_CONFIRM`; vai đổi chen giữa ⇒ trigger khớp tạm tính huỷ lô). */
  dauSeGhi: 0 | 1;
  /** ADR-0251 Q2.1: phí đưa đón hiện hành của đơn sau lô (Σ dòng phí tìm được; phí chưa áp ⇒ 0) — số bên đặt nợ Công ty trên sổ khi `dauSeGhi` = 1. */
  phiGhiSo: number;
  /** Kết quả từng lượt có phí (khoá = id chặng) — cho nhật ký xác nhận. */
  chiTiet: ReadonlyMap<string, import("./phi-don-don").KetQuaCoPhi>;
  cauLenh: KemPhiDon;
}

/**
 * CHỈ ĐỌC: tính lại phí đưa đón của đơn NHÁP `don` ở ngày xác nhận `ngay` (giờ Việt Nam, `cong.today`) — ADR-0218 Đ1, Đ1.6:
 * mỗi lượt đón mở tính lại bằng MỘT đường (`tinhPhiNhap` → `tinhPhiDonGiaGoc`): số đổi của văn phòng (đã lưu trong dòng phí theo id chặng, cộng `doiTayThem` = số đổi ở cửa Còn vé — route đã kiểm, ghi đè số đã lưu),
 * rồi chương trình miễn phí, rồi giá gốc Sheet trừ mức giảm theo cấp. Cấp tra theo NGÀY XÁC NHẬN, chương trình theo NGÀY ĐÓN. Lượt thiếu giá ⇒ `thieu` ⇒ cửa xác nhận từ chối / Gửi đơn đi nhánh A.
 * Phí chưa áp ⇒ không thiếu (số đổi gửi kèm bị bỏ qua sau khi đã kiểm). Số lượng tính lại theo số khách hiện tại.
 * Câu (khi có): xoá mọi dòng phí cũ → chèn dòng phí mới (mang bản chụp: nguồn, giá gốc, cấp, mức giảm, chương trình, lý do, người đổi) → tạm tính / tổng mới (`cauTienXacNhanPhi`), đều gác bằng «đơn còn nháp
 * ĐÚNG mốc `prevUpdatedAt`» (cùng điều kiện khoá của câu xác nhận) và không đổi `updated_at`. Có câu khi phí đang áp HOẶC nháp còn dòng phí cũ (phí vừa tắt ⇒ phải bỏ dòng cũ và trả tạm tính về tổng dịch vụ).
 * `remaining_amount` không tính ở đây: cột cọc cũ không được đọc ngoài câu SQL (NT-R9) — `COC_CU_THEO_TONG` trong câu tiền tự đặt theo `totalMoi`.
 * Không ném lỗi tràn: số khách mỗi dịch vụ ≤ MAX_GUESTS_PER_SERVICE (50), đơn giá ≤ 5.000.000 đ ⇒ mỗi dòng ≤ 2,5e8 (như `tinhPhiNhap`).
 */
export async function chuanBiPhiDonXacNhan(
  db: D1Database, don: NonNullable<Awaited<ReturnType<typeof findOrder>>>, ngay: string, doiTayThem: ReadonlyMap<string, DoiTayLuu | null> = new Map(),
): Promise<PhiDonXacNhan> {
  const dv: DichVuChoPhi[] = don.services.map((s) => ({ ref: s.id, ten: s.name, catalogCode: s.catalogCode, pax: s.pax, legs: s.legs.map((l) => ({ ...l, legKey: l.id })) }));
  // `doiTayThem`: số đổi mới ghi đè số đã lưu; giá trị null = BỎ số đã đổi (Còn vé `{ legId, bo: true }`).
  const doiTay = new Map<string, DoiTayLuu>((await docPhiDaLuu(db, don.id)).doiTay);
  for (const [k, v] of doiTayThem) { if (v === null) doiTay.delete(k); else doiTay.set(k, v); }
  const phi = await tinhPhiNhap(db, dv, { bookerPartyId: don.bookerPartyId, doiTay, ngay, diemDen: don.diemDen.ma });
  const coDongCu = (don.phiDuaDon?.dong.length ?? 0) > 0;
  // ADR-0251 sửa đổi 9/12: dấu theo «đối tác trả phí» (`VE_BEN_DAT_HUONG`, qua cờ `phiBenDatTra` của nháp — cột `booker_huong`), KHÔNG theo «đơn đối tác» (`bookerLaDoiTac`):
  // người mua chỉ mang «Khách lẻ» là đơn đối tác nhưng trả phí trong tổng. Cùng vị từ với câu xác nhận ⇒ trigger khớp tạm tính không vấp.
  const dauSeGhi = dauKhiXacNhan(don.phiBenDatTra);
  if (!phi.apDung && !coDongCu) return { apDung: false, thieu: [], subtotalMoi: don.subtotal, totalMoi: don.total, tongGomPhi: don.total, dauSeGhi, phiGhiSo: 0, chiTiet: new Map(), cauLenh: () => [] };
  const tongDichVu = don.services.reduce((t, s) => t + s.items.reduce((u, i) => u + i.lineTotal, 0), 0);
  // ADR-0251 Q1.3: tổng tính lại theo ĐÚNG dấu sẽ ghi — nháp cũ còn lưu tổng gồm phí cũng được viết lại trong lô.
  const phiKhach = phiTrongPhaiThu({ dau: dauSeGhi, benDatLaDoiTac: don.phiBenDatTra }, phi.tong);
  const subtotalMoi = tongDichVu + phiKhach;
  const totalMoi = effectiveMoney(tongDichVu, don.discount, phiKhach).total;
  const tongGomPhi = effectiveMoney(tongDichVu, don.discount, phi.tong).total;
  const thieu = phi.thieu.map((t) => ({ legKey: t.legKey, direction: t.direction, tenDichVu: t.tenDichVu, lyDo: t.lyDo }));
  const soDongDichVu = don.services.reduce((t, s) => t + s.items.length, 0);
  return {
    apDung: phi.apDung, thieu, subtotalMoi, totalMoi, tongGomPhi, dauSeGhi, phiGhiSo: phi.apDung ? phi.tong : 0, chiTiet: phi.chiTiet,
    cauLenh: (moc) => [
      ...cauPhiNhap(db, don.id, phi, { orderId: don.id, mocDon: moc, legId: null, mocChang: null }, new Set(), soDongDichVu).truoc,
      cauTienXacNhanPhi(db, don.id, moc, { subtotal: subtotalMoi, total: totalMoi }),
    ],
  };
}
