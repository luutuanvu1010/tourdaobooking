import { auditStatement, type AuditAction } from "../audit";
import { nhanSoKhai } from "../../shared/dat-coc-truoc";
import { LOAI_NGUOI_MUA_MOI } from "../../shared/roles";
import type { KemTraSau } from "./tra-sau-cong";
import type { HanhDongDoiSoKhach } from "../../shared/audit-actions";
import { LY_DO_DAT_GAP, chieuDiDau, isLyDoDatGap, xepChang, type ChangDaLuu, type ChangHopLe, type LyDoDongChang } from "../../shared/chang-dua-don";
import type { LegDto, OrderDetailDto, OrderDto, OrderItemDto, OrderServiceDto, OrderSummaryDto, OrderSummaryTripDto } from "../../shared/contracts";
import { mauLikeChua } from "../../shared/http";
import { laLuaChonDon, type LuaChonDon } from "../../shared/khung-gio-don";
import { dbNgoaiVe } from "../../shared/lan-gui-boc";
import { moTaDanhSachNhap, type HanhKhachHopLe } from "../../shared/hanh-khach";
import {
  legCloseChecked, legCloseGuarded, legCloseReplaceChecked, legDeleteDraft, legFillDateOnConfirm, legInsert, legInsertGuarded, legPaxOverrideChecked, legUpdateChecked, legUpdateGuarded, openLegsByOrders,
  openLegsStatement, chotLoPhiDon, orderConfirm, orderTouch, orderTouchGuarded, passengerDeleteDraft, passengerInsert, passengerInsertGuarded, passengerVoidGuarded,
  serviceMirrorUpdateGuarded, type DauChepNhap, type DauDatGapMoi, type DauGhi, type LegFields, type LegRow, type LegWrite, type OPhuGhi, type PassengerWrite, type ServicePaxRow,
  dongPhiTienNhieuDon, feeItemInsert, feeRowsStatement, type DongPhiGhi, type FeeRow, VE_BEN_DAT_HUONG,
  checkinInsert, checkinInsertIfDraft, checkinOfOrderStatement, laCheckinTuKetQua,
  benDatLaDoiTacSql, donDoiTacSql,
} from "./chang-hanh-khach-repo";
import { phiDongDto, phiDuaDonDto, type PhiTheoChang } from "./phi-don-don";
import type { LocDon } from "../../shared/loc-don";
import type { PaxCode, PaxCounts } from "../../shared/order-lines";
import { addDays, vnLocalToIso, vnToday } from "../../shared/vn-date";
import { effectiveMoney, isAdjustmentSeqCollision, parseAdjustmentAfter, tienHieuLuc, type AdjustmentEntry, type DongPhiTien, type SubtotalServiceInput } from "./money-adjustment";
import { coSoTuDau } from "../../shared/so-luong-a";
import { moTaSuaTienKhach } from "../../shared/tien-khach";
import { dauCuaDon, docDau, phiThuocBenDat, phiTrongPhaiThuTheoCo } from "../../shared/phi-ben-dat";
import type { CauPhiSo } from "../../shared/phi-don-so-kieu";
import type { PoolSourceOrder, PoolSourceService } from "./pool";
import type { FrozenLine } from "./price-guards";
import { NHAN_THAN_CU, type LoaiThanCu } from "./than-cu";
import { orderCodePrefix, type OrderStatus, type ValidOrder } from "./rules";
import { cauHuyCoLyDo } from "./huy-don-repo";
import { nhanLyDoHuy, nhanNhomHuy, type LyDoHuy } from "../../shared/ly-do-huy";
import { donDangChoXacNhan } from "./xac-nhan-repo";
import { DIEU_KIEN_DON_CON_SONG, cauGacBenDatDaXoa } from "./thung-rac-repo";
import { confirmWindow, summarizeDeviations, type StoredService, type ValidService, type ValidTrip } from "./service-rules";
import type { QuaCongDoiBen, QuaCongHuy, QuaCongSuaTang } from "./tra-sau-cong";

interface OrderRow {
  id: string;
  order_code: string;
  staff_id: string;
  staff_name: string;
  booker_party_id: string | null;
  booker_name: string | null;
  status: OrderStatus;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  customer_note: string | null;
  subtotal: number;
  discount: number;
  total: number;
  payment_note: string | null;
  /** ADR-0159: lời khai đặt cọc trước (0136). */
  declared_deposit: number;
  /** ADR-0284 Đ3 mục 3 (0242): số «nhờ Tour Đảo thu hộ». */
  collect_on_behalf_amount: number;
  /** Lần lưu nháp gần nhất người lập đã thấy số đó (0242). */
  collect_on_behalf_reviewed: number;
  /** ADR-0274: người lập HIỆN giữ quyền Đối tác (view công bố `v_stf_quyen_mo`) — chọn tên số khai, không phải điều kiện cho phép. */
  creator_partner: number;
  /** ADR-0168 (0141): hình thức thanh toán và hạn trả (chụp lúc xác nhận đơn Trả sau). */
  payment_term: "PREPAID" | "CREDIT";
  credit_due_date: string | null;
  credit_due_at: string | null;
  credit_grace_until: string | null;
  created_at: string;
  updated_at: string;
  confirmed_at: string | null;
  delivered_at: string | null;
  completed_at: string | null;
  /** Dấu «miễn danh sách khách» (0133, ADR-0154 Đ3.1): 0/1, chụp lúc lập đơn. */
  manifest_exempt: number;
  /** ADR-0251 (0224): dấu «phí đưa đón do bên đặt trả» — 0 / 1 / NULL (nháp). */
  transfer_fee_on_booker: number | null;
  /** ADR-0283 Đ1 (0242): dấu luật sổ — chỉ đưa vào hàm thuần `src/shared/so-luong-a.ts`, không so ở đây. */
  agent_ledger_basis: number | null;
  /** Cột tính của `ORDER_SELECT`: bên đặt HIỆN mang vai được hưởng (vị từ `VE_BEN_DAT_HUONG`) — chỉ dùng cho nháp (`dauCuaDon`). */
  booker_huong: number;
  /** ADR-0253 Đ2.4 (0223): điểm đến chụp lúc lập + tên đọc qua view công bố `v_loc_destination`. */
  destination_code: string;
  destination_name: string | null;
}

interface ServiceRow {
  id: string;
  catalog_code: string | null;
  name: string;
  unit: string;
  pax_adult: number;
  pax_child: number;
  pax_senior: number;
  pax_infant: number;
  depart_date: string | null;
  depart_time: string | null;
  checkin_date: string | null;
  checkin_time: string | null;
  checkin_place: string | null;
  note: string | null;
  /** Lựa chọn đón (0115, ADR-0134 Đ1) — mã đã kiểm ở mã khi ghi; NULL = chưa chọn / đơn cũ. */
  pickup_choice: string | null;
}

interface ItemRow {
  id: string;
  /** Loại dòng (0169): chỉ 'SERVICE' vào nhóm dịch vụ; dòng phí đưa đón đọc riêng (`feeRowsStatement` → `OrderDto.phiDuaDon`). */
  line_kind: "SERVICE" | "TRANSFER_FEE";
  service_id: string | null;
  catalog_code: string | null;
  pax_code: PaxCode | null;
  description: string;
  detail: string | null;
  quantity: number;
  unit_price: number;
  catalog_price: number | null;
  line_total: number;
  /** ADR-0229 Đ5: bản chụp giá mùa vụ (NULL ở dòng cũ / nhập tay). */
  base_price: number | null;
  seasonal_rule_id: string | null;
  seasonal_increase: number | null;
  /** ADR-0266 Đ1 mục 6: chính sách giá đã áp (NULL = không). */
  price_policy_id: string | null;
}

const ORDER_SELECT = `SELECT o.*, s.label AS staff_name, b.display_name AS booker_name, dd.name AS destination_name, ${VE_BEN_DAT_HUONG("o.booker_party_id")} AS booker_huong,
  EXISTS (SELECT 1 FROM v_stf_quyen_mo q WHERE q.staff_id = o.staff_id AND q.permission_code = 'PARTNER') AS creator_partner FROM orders o
  JOIN v_stf_staff_label s ON s.id = o.staff_id LEFT JOIN v_pty_party_label b ON b.id = o.booker_party_id LEFT JOIN v_loc_destination dd ON dd.code = o.destination_code`;
// ADR-0047 (Ruling R2a): KHÔNG đọc `pickup_time`/`pickup_place` của order_service nữa — hai khoá đó dẫn xuất từ chặng (`chieuDiDau`); cột cũ chỉ còn
// được GHI KÉP ở phát hành 1 (R3).
const SERVICE_SELECT = `SELECT id, catalog_code, name, unit, pax_adult, pax_child, pax_senior, pax_infant, depart_date, depart_time,
  checkin_date, checkin_time, checkin_place, note, pickup_choice FROM order_service WHERE order_id = ? ORDER BY sort_order`;
// Sổ đại lý đợt 1: cờ «đơn đối tác» (`bookerLaDoiTac` của chi tiết đơn — nguồn của mẫu biên nhận và diện đối tác của cổng vé). ADR-0250 Đ4: đơn đã rời nháp đọc DẤU CHỤP
// `booker_partner_snapshot`, nháp đọc vai hiện tại (`donDoiTacSql`, MỘT định nghĩa — cùng `benDatLaDoiTacSql` mà ADR-0251 dùng cho dấu phí đưa đón qua `VE_BEN_DAT_HUONG`).
// Chỉ đọc cột của `orders` + view công bố; không đơn ⇒ không dòng; không bên đặt ⇒ 0.
const BOOKER_LA_DOI_TAC = `SELECT ${donDoiTacSql("o")} AS la,
  (EXISTS (SELECT 1 FROM v_pty_open_role k WHERE k.party_id = o.booker_party_id AND k.role_type_code = '${LOAI_NGUOI_MUA_MOI}')
    AND COALESCE(o.transfer_fee_on_booker = 0, NOT ${VE_BEN_DAT_HUONG("o.booker_party_id")})) AS khach_le
  FROM orders o WHERE o.id = ?`;
// ADR-0251 sửa đổi 9/12 (cột `khach_le` → `benDatKhachLe` của chi tiết đơn): bên đặt mang «Khách lẻ» VÀ đơn để phí trong tổng (dấu đã chụp 0; nháp: không phải «đối tác trả
// phí»). Chỉ để chọn MẪU biên nhận như trước bản 3 (mẫu nội bộ, công tắc «Hiện riêng» có tác dụng) — đơn cũ của đối tác thật (dấu 0, không mang «Khách lẻ») giữ mẫu đối tác.
const ITEM_SELECT = `SELECT id, line_kind, service_id, catalog_code, pax_code, description, detail, quantity, unit_price, catalog_price, line_total, base_price, seasonal_rule_id, seasonal_increase, price_policy_id FROM order_item WHERE order_id = ? ORDER BY sort_order`;

export interface ServiceSummaryRow {
  id: string;
  order_id: string;
  name: string;
  sort_order: number;
  pax_adult: number;
  pax_child: number;
  pax_senior: number;
  pax_infant: number;
  depart_date: string | null;
  pickup_time: string | null;
  pickup_place: string | null;
}

export interface ServiceSummary {
  serviceNames: string[];
  pax: PaxCounts;
  trip: OrderSummaryTripDto;
}

/** Đơn chưa có dòng order_service nào (không nên xảy ra do rules.ts chặn tạo đơn rỗng, nhưng vẫn cần giá trị mặc định an toàn).
 * MỘT HÀM TẠO mới mỗi lần gọi — KHÔNG dùng hằng đối tượng cấp module: Worker isolate sống lâu qua nhiều request, một hằng dùng chung
 * theo tham chiếu sẽ bị sửa "dính" nếu có chỗ nào lỡ tay đổi trường của nó (dù hiện tại không có, vẫn là bẫy khi sửa code sau này). */
function emptySummary(): ServiceSummary {
  return {
    serviceNames: [],
    pax: { adult: 0, child: 0, senior: 0, infant: 0 },
    trip: { departDate: null, pickupTime: null, pickupPlace: null },
  };
}

/**
 * Gộp các dòng order_service thành tóm tắt cho từng đơn, dùng cho thẻ ở danh sách đơn (đặc tả §7).
 * ĐÒI HỎI `rows` đã sắp theo (order_id, sort_order) — dòng đầu gặp của mỗi order_id quyết định `trip`
 * (dịch vụ có sort_order nhỏ nhất, cùng quy ước với SERVICE_SELECT đã dùng ở tệp này). `pax` cộng dồn TẤT CẢ dịch vụ của đơn.
 * Thuần, không đụng DB — test độc lập ở repository.test.ts.
 */
export function summarizeServices(rows: readonly ServiceSummaryRow[]): Map<string, ServiceSummary> {
  const out = new Map<string, ServiceSummary>();
  for (const r of rows) {
    let s = out.get(r.order_id);
    if (!s) {
      s = { serviceNames: [], pax: { adult: 0, child: 0, senior: 0, infant: 0 }, trip: { departDate: r.depart_date, pickupTime: r.pickup_time, pickupPlace: r.pickup_place } };
      out.set(r.order_id, s);
    }
    s.serviceNames.push(r.name);
    s.pax = { adult: s.pax.adult + r.pax_adult, child: s.pax.child + r.pax_child, senior: s.pax.senior + r.pax_senior, infant: s.pax.infant + r.pax_infant };
  }
  return out;
}

/**
 * Ghi đè pax_* của các dòng dịch vụ có mặt trong `afterByOrder` (dòng điều chỉnh gần nhất của ĐÚNG đơn đó, ADR-0014 điều 6 Phase B) bằng số khách
 * MỚI, TRƯỚC KHI gộp bằng `summarizeServices` — CÙNG kỹ thuật đang dùng cho chi tiết một đơn (`money-adjustment.ts:applyAdjustmentToOrder`, dùng
 * `after.pax` thẳng không qua `recomputeService` vì `recomputeService` cũng chỉ trả lại đúng `pax` đầu vào, không biến đổi gì), áp cho TÓM TẮT
 * nhiều đơn (đặc tả Đợt E — bài học: bản trước chỉ ghi đè TIỀN ở `toSummaryDtos`, quên ghi đè SỐ KHÁCH, hai con số cạnh nhau trên một thẻ lệch
 * nhau vì `order_service.pax_*` bị trigger `order_service_frozen_update` (0008) đóng băng sau khi đơn không còn nháp — CHỦ ĐÍCH, không đổi).
 * Dịch vụ KHÔNG có mặt trong `after` của đơn nó thuộc về (nhập tay — `editMoneyAsHandler` chỉ xét dịch vụ từ danh mục —, hoặc đơn chưa có khoá
 * trong `afterByOrder` = chưa có điều chỉnh nào) giữ NGUYÊN số đã lưu ở `order_service`. `afterByOrder` đến từ `getLatestAdjustments`, đã đi qua
 * `money-adjustment.ts:parseAdjustmentAfter` (MỘT hàm phân tích duy nhất, dùng chung với đường chi tiết một đơn — sửa Lỗi 1/2 kiểm độc lập Đợt E
 * vòng 2) nên MỌI phần tử ở đây đã đảm bảo `pax` hợp lệ (`isPaxCounts`) — hàm này không cần (và không nên) tự kiểm lại, tự kiểm lại là đúng kiểu
 * "hai luật khác nhau ở hai nơi" đã gây ra Lỗi 1. Thuần, không đụng DB — test độc lập ở repository.test.ts.
 */
export function applyAdjustedPax<R extends Pick<ServiceSummaryRow, "id" | "order_id" | "pax_adult" | "pax_child" | "pax_senior" | "pax_infant">>(
  rows: readonly R[],
  afterByOrder: ReadonlyMap<string, readonly { serviceId: string; pax: PaxCounts }[]>,
): R[] {
  return rows.map((r) => {
    const pax = afterByOrder.get(r.order_id)?.find((a) => a.serviceId === r.id)?.pax;
    return pax ? { ...r, pax_adult: pax.adult, pax_child: pax.child, pax_senior: pax.senior, pax_infant: pax.infant } : r;
  });
}

function toDto(r: OrderRow): OrderDto {
  return {
    id: r.id,
    orderCode: r.order_code,
    staffId: r.staff_id,
    staffName: r.staff_name,
    bookerPartyId: r.booker_party_id,
    bookerName: r.booker_name,
    status: r.status,
    customerName: r.customer_name,
    customerPhone: r.customer_phone,
    customerEmail: r.customer_email,
    customerNote: r.customer_note,
    subtotal: r.subtotal,
    discount: r.discount,
    total: r.total,
    // ADR-0109 QĐ2: giảm giá hiệu lực của đơn CHƯA điều chỉnh (đơn đã điều chỉnh: `applyAdjustmentToOrder` ghi đè cùng hàm). Bằng `discount` vì lúc lập / lưu nháp đã chặn
    // giảm giá ≤ Σ dòng dịch vụ ≤ tạm tính (trigger 0007 giữ total = subtotal − discount ≥ 0). Đợt C: danh sách / tóm tắt không đọc dòng phí nên truyền cả tạm tính đã lưu làm phần
    // dịch vụ và phí 0 — chỉ đọc `giamGiaHieuLuc` (= min(giảm giá, tạm tính) = giảm giá = min(giảm giá, Σ dịch vụ)); chi tiết đơn (`findOrder`) tính lại theo đúng phần dịch vụ.
    giamGiaHieuLuc: effectiveMoney(r.subtotal, r.discount, 0).giamGiaHieuLuc,
    phiBenDatTra: phiThuocBenDat(dauCuaDon({ status: r.status, dau: r.transfer_fee_on_booker, benDatHuong: r.booker_huong === 1 })),
    paymentNote: r.payment_note,
    // ADR-0159 Đ1 mục 6: sau xác nhận đọc từ sổ, không đọc cột. ADR-0284 Đ3: đơn theo luật sổ mới thì số đó Ở LẠI trên đơn («khách đã trả đối tác»), trả số sống, kể cả đơn huỷ.
    declaredDeposit: r.status === "draft" || coSoTuDau(r.status, r.agent_ledger_basis) === true ? r.declared_deposit : 0,
    nhoThuHo: r.collect_on_behalf_amount,
    ...(r.status === "draft" && r.collect_on_behalf_reviewed === 1 ? { daXemThuHo: true as const } : {}),
    declaredDepositCuaDoiTac: r.creator_partner === 1,
    paymentTerm: r.payment_term,
    hanTra: r.payment_term === "CREDIT" ? r.credit_due_at : null,
    hetAnHan: r.payment_term === "CREDIT" ? r.credit_grace_until : null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    confirmedAt: r.confirmed_at,
    deliveredAt: r.delivered_at,
    completedAt: r.completed_at,
    // Phí đưa đón (Đợt C): `findOrder` điền từ dòng phí đã lưu; danh sách / tóm tắt không mang phí.
    phiDuaDon: null,
    diemDen: { ma: r.destination_code, ten: r.destination_name ?? "" },
  };
}

/** Mã lựa chọn đón đã lưu → kiểu (giá trị lạ — không thể xảy ra qua mã — coi như chưa chọn, cổng xác nhận sẽ chặn). */
const luaChonDonDaLuu = (v: string | null): LuaChonDon | null => (laLuaChonDon(v) ? v : null);
const paxOf = (s: ServiceRow): PaxCounts => ({ adult: s.pax_adult, child: s.pax_child, senior: s.pax_senior, infant: s.pax_infant });
/** Thông tin chuyến của một dịch vụ; `pickupTime`/`pickupPlace` = DẪN XUẤT từ chặng còn hiệu lực của dịch vụ (`chieuDiDau` — ADR-0047 R2a). */
const tripOf = (s: ServiceRow, legs: readonly StoredLeg[]): ValidTrip => ({
  departDate: s.depart_date,
  departTime: s.depart_time,
  ...chieuDiDau(legs),
  checkinDate: s.checkin_date,
  checkinTime: s.checkin_time,
  checkinPlace: s.checkin_place,
  note: s.note,
});

/** Chặng CÒN HIỆU LỰC đã lưu (ADR-0047): dạng luật cần (`ChangDaLuu`) + dịch vụ, dấu vết (giữ `created_*` khi lưu nháp xoá–chèn lại), mốc khoá lạc quan. */
/** Dấu đặt gấp đã lưu của chặng (0040) — ĐỦ; lớp route rút gọn theo vai trước khi trả (`xemDuDatGap`, chủ H4 / N-14). */
export interface DatGapDaLuu { lyDo: string; ghiChu: string | null; luc: string; nguoiDuyet: string | null }
/** `pickupSlotEnd` (0115) KHÔNG nằm trong `ChangDaLuu`: đường trộn thân cũ (`toGhi`) không chép cuối khung — chỉ DTO đọc. */
export type StoredLeg = ChangDaLuu & { serviceId: string; createdAt: string; createdBy: string | null; updatedAt: string; datGap: DatGapDaLuu | null; pickupSlotEnd: string | null };

export const toStoredLeg = (r: LegRow): StoredLeg => ({
  id: r.id,
  direction: r.direction,
  pickupDate: r.pickup_date,
  pickupTime: r.pickup_time,
  pickupLocationId: r.pickup_location_id,
  pickupPlace: r.pickup_place,
  pickupLabel: r.pickup_label,
  dropoffLocationId: r.dropoff_location_id,
  dropoffPlace: r.dropoff_place,
  dropoffLabel: r.dropoff_label,
  flightCode: r.flight_code,
  paxOverride: r.pax_override,
  exclusiveVehicle: r.exclusive_vehicle === 1,
  minVehicleSeats: r.min_vehicle_seats,
  pickupSlotEnd: r.pickup_slot_end,
  serviceId: r.order_service_id,
  createdAt: r.created_at,
  createdBy: r.created_by,
  updatedAt: r.updated_at,
  datGap: r.short_notice_reason !== null && r.short_notice_at !== null
    ? { lyDo: r.short_notice_reason, ghiChu: r.short_notice_note, luc: r.short_notice_at, nguoiDuyet: r.short_notice_by_label }
    : null,
});

/** DTO một chặng — dựng TỪNG khoá (không trải dòng nguồn). */
const toLegDto = (l: StoredLeg): LegDto => ({
  id: l.id,
  direction: l.direction,
  pickupDate: l.pickupDate,
  pickupTime: l.pickupTime,
  pickupLocationId: l.pickupLocationId,
  pickupPlace: l.pickupPlace,
  pickupLabel: l.pickupLabel,
  dropoffLocationId: l.dropoffLocationId,
  dropoffPlace: l.dropoffPlace,
  dropoffLabel: l.dropoffLabel,
  updatedAt: l.updatedAt,
  flightCode: l.flightCode,
  paxOverride: l.paxOverride,
  exclusiveVehicle: l.exclusiveVehicle,
  minVehicleSeats: l.minVehicleSeats,
  pickupSlotEnd: l.pickupSlotEnd,
  datGap: l.datGap
    ? {
        daDuyet: true,
        lyDo: l.datGap.lyDo,
        lyDoNhan: isLyDoDatGap(l.datGap.lyDo) ? LY_DO_DAT_GAP[l.datGap.lyDo] : "Lý do khác",
        nguoiDuyet: l.datGap.nguoiDuyet,
        luc: l.datGap.luc,
        ghiChu: l.datGap.ghiChu,
      }
    : null,
});

/** Chặng còn hiệu lực theo dịch vụ (xếp theo ngày, giờ đón, chiều — `xepChang`). */
export function legsByService(rows: readonly LegRow[]): Map<string, StoredLeg[]> {
  const out = new Map<string, StoredLeg[]>();
  for (const r of rows) out.set(r.order_service_id, [...(out.get(r.order_service_id) ?? []), toStoredLeg(r)]);
  for (const [k, v] of out) out.set(k, xepChang(v));
  return out;
}

/** Giờ + nơi đón DẪN XUẤT (chiều đi đầu) của từng dịch vụ có chặng — nguồn DUY NHẤT cho danh sách đơn, Trang chủ, hàng chờ (R2a). */
async function derivedPickupByService(db: D1Database, orderIds: readonly string[]): Promise<Map<string, { pickupTime: string | null; pickupPlace: string | null }>> {
  const by = legsByService(await openLegsByOrders(db, orderIds));
  return new Map(Array.from(by, ([serviceId, legs]) => [serviceId, chieuDiDau(legs)] as const));
}

function groupItems(rows: ItemRow[]): Map<string, ItemRow[]> {
  const by = new Map<string, ItemRow[]>();
  for (const i of rows) {
    if (i.line_kind !== "SERVICE") continue; // dòng phí đưa đón (0169) không phải dòng của dịch vụ — chỉ vào `OrderDto.phiDuaDon` (Ruling R3)
    if (!i.service_id) continue; // sau migration 0008 mọi dòng đều có dịch vụ
    const list = by.get(i.service_id);
    if (list) list.push(i);
    else by.set(i.service_id, [i]);
  }
  return by;
}

const toItemDto = (i: ItemRow): OrderItemDto => ({
  id: i.id,
  catalogCode: i.catalog_code,
  paxCode: i.pax_code,
  description: i.description,
  detail: i.detail,
  quantity: i.quantity,
  unitPrice: i.unit_price,
  catalogPrice: i.catalog_price,
  lineTotal: i.line_total,
});

/** Đơn + dịch vụ + dòng tiền. `catalogStatus` luôn null ở đây — do lớp điều phối (service.ts) điền cho đơn nháp. */
export async function findOrder(db: D1Database, id: string): Promise<OrderDetailDto | null> {
  const [orderRes, servicesRes, itemsRes, legsRes, laDoiTacRes, feeRes, checkinRes] = await db.batch([
    db.prepare(`${ORDER_SELECT} WHERE o.id = ?`).bind(id),
    db.prepare(SERVICE_SELECT).bind(id),
    db.prepare(ITEM_SELECT).bind(id),
    openLegsStatement(db, [id]),
    db.prepare(BOOKER_LA_DOI_TAC).bind(id),
    feeRowsStatement(db, id),
    checkinOfOrderStatement(db, id), // ADR-0230 Đ2: dòng hiệu lực «Trả lúc check-in»
  ]);
  const row = (orderRes!.results as OrderRow[])[0];
  if (!row) return null;
  const items = groupItems(itemsRes!.results as ItemRow[]);
  const legs = legsByService(legsRes!.results as LegRow[]);
  const services = (servicesRes!.results as ServiceRow[]).map((s): OrderServiceDto => {
    const own = legs.get(s.id) ?? [];
    return {
      id: s.id,
      kind: s.catalog_code === null ? "manual" : "catalog",
      catalogCode: s.catalog_code,
      name: s.name,
      unit: s.unit,
      pax: paxOf(s),
      ...tripOf(s, own),
      items: (items.get(s.id) ?? []).map(toItemDto),
      catalogStatus: null,
      legs: own.map(toLegDto),
      pickupChoice: luaChonDonDaLuu(s.pickup_choice),
    };
  });
  // Phí đưa đón: dòng phí ĐÃ LƯU (đơn nháp: `loadOrderView` bổ sung chặng thiếu mức tính lúc đọc).
  const phiDuaDon = phiDuaDonDto({ nhap: row.status === "draft", dong: phiDongDto(feeRes!.results as FeeRow[]), songNhap: null });
  // Đợt C, Task 5: giảm giá hiệu lực = min(giảm giá, Σ dòng dịch vụ) — phí không bao giờ bị giảm (chủ 15/11, SV-PD-29).
  const dichVu = services.reduce((t, s) => t + s.items.reduce((u, i) => u + i.lineTotal, 0), 0);
  const giamGiaHieuLuc = effectiveMoney(dichVu, row.discount, (phiDuaDon?.dong ?? []).reduce((t, d) => t + d.lineTotal, 0)).giamGiaHieuLuc;
  return { ...toDto(row), soLuongA: coSoTuDau(row.status, row.agent_ledger_basis), giamGiaHieuLuc, phiDuaDon, services, bookerLaDoiTac: Number((laDoiTacRes!.results as { la: number }[])[0]?.la ?? 0) === 1, benDatKhachLe: Number((laDoiTacRes!.results as { khach_le: number | null }[])[0]?.khach_le ?? 0) === 1, manifestExempt: row.manifest_exempt === 1, traLucCheckin: laCheckinTuKetQua(checkinRes?.results ?? []) };
}

/**
 * `lines` = nội dung dòng tiền đã lưu theo thứ tự (mô tả, chi tiết, số lượng, đơn giá) — cho kiểm "dịch vụ nhập tay đóng băng" (DK-T3-01, `price-guards.ts`).
 * `legs` = chặng CÒN HIỆU LỰC của dịch vụ (ADR-0047) — cho trộn thân cũ (`tronChangCu`), dời ngày (`doiNgayChang`), giữ id chặng khi lưu nháp.
 */
export type StoredServiceRow = StoredService & { trip: ValidTrip; lines: FrozenLine[]; legs: StoredLeg[]; pickupChoice: LuaChonDon | null };

/** Dịch vụ đã lưu của đơn ở dạng luật cần: đủ để dựng "bản chụp" (Q11), so sánh thay đổi chuyến (Q9) và so "giữ nguyên" dịch vụ nhập tay (DK-T3-01). */
export async function getStoredServices(db: D1Database, orderId: string): Promise<StoredServiceRow[]> {
  const [servicesRes, itemsRes, legsRes] = await db.batch([db.prepare(SERVICE_SELECT).bind(orderId), db.prepare(ITEM_SELECT).bind(orderId), openLegsStatement(db, [orderId])]);
  const items = groupItems(itemsRes!.results as ItemRow[]);
  const legs = legsByService(legsRes!.results as LegRow[]);
  return (servicesRes!.results as ServiceRow[]).map((s) => ({
    id: s.id,
    catalogCode: s.catalog_code,
    name: s.name,
    unit: s.unit,
    pax: paxOf(s),
    trip: tripOf(s, legs.get(s.id) ?? []),
    items: (items.get(s.id) ?? []).map((i) => ({
      paxCode: i.pax_code, detail: i.detail, catalogPrice: i.catalog_price, unitPrice: i.unit_price, quantity: i.quantity,
      basePrice: i.base_price, seasonalRuleId: i.seasonal_rule_id, seasonalIncrease: i.seasonal_increase, pricePolicyId: i.price_policy_id,
    })),
    lines: (items.get(s.id) ?? []).map((i) => ({ description: i.description, detail: i.detail, quantity: i.quantity, unitPrice: i.unit_price })),
    legs: legs.get(s.id) ?? [],
    pickupChoice: luaChonDonDaLuu(s.pickup_choice),
  }));
}

/**
 * Số khách ĐÃ LƯU của từng dịch vụ (cột `pax_*` của `order_service`; bị trigger 0008 đóng băng sau xác nhận nên đó chính là số LÚC XÁC NHẬN) — chỉ pax, một câu nhẹ,
 * không đọc dòng tiền / chặng. Dùng cho ADR-0114: D1 (`khachLucXacNhan` của lời nhắc khuyến mại) và D2 (dòng khởi tạo của lịch sử số khách). Khoá = id dịch vụ.
 */
export async function getStoredPax(db: D1Database, orderId: string): Promise<Map<string, PaxCounts>> {
  const res = await db
    .prepare("SELECT id, pax_adult, pax_child, pax_senior, pax_infant FROM order_service WHERE order_id = ? ORDER BY sort_order")
    .bind(orderId)
    .all<{ id: string; pax_adult: number; pax_child: number; pax_senior: number; pax_infant: number }>();
  return new Map(res.results.map((r) => [r.id, { adult: r.pax_adult, child: r.pax_child, senior: r.pax_senior, infant: r.pax_infant }] as const));
}

/** Một lần sửa số khách đã ghi: `seq` (1, 2, …) và số khách SAU lần đó của các dịch vụ danh mục (qua MỘT hàm phân tích `parseAdjustmentAfter` — dữ liệu hỏng thì rơi về rỗng). */
export interface LanSuaDaGhi {
  seq: number;
  after: { serviceId: string; pax: PaxCounts }[];
}

/**
 * MỌI dòng điều chỉnh số khách của đơn theo `seq` tăng dần (ADR-0114 D2 — lịch sử số khách). CHỈ đọc `after_json` qua `parseAdjustmentAfter`; KHÔNG trả `subtotal_before` /
 * `subtotal_after` đã lưu (nơi ghi cũ từng lưu thiếu cho đơn có dịch vụ nhập tay — Đợt E: tạm tính tính lại bằng `effectiveSubtotal`, một nguồn) và KHÔNG đọc chữ nhật ký.
 */
export async function listAdjustments(db: D1Database, orderId: string): Promise<LanSuaDaGhi[]> {
  const res = await db.prepare("SELECT seq, after_json FROM order_money_adjustment WHERE order_id = ? ORDER BY seq").bind(orderId).all<{ seq: number; after_json: string }>();
  return res.results.map((r) => ({ seq: r.seq, after: parseAdjustmentAfter(r.after_json) }));
}

/** Ngày khởi hành của từng dịch vụ trong đơn (null = chưa có ngày), theo thứ tự dịch vụ. Đơn không có/không tồn tại → mảng rỗng. */
export async function getDepartDates(db: D1Database, orderId: string): Promise<(string | null)[]> {
  const res = await db.prepare("SELECT depart_date FROM order_service WHERE order_id = ? ORDER BY sort_order").bind(orderId).all<{ depart_date: string | null }>();
  return res.results.map((r) => r.depart_date);
}

export interface OrderMeta {
  status: OrderStatus;
  /** Mốc "Đã giao – đã thu đủ" (0044) — có ⇒ mọi route ghi của orders từ chối sớm (ADR-0025 đ5; trigger là lưới cuối). */
  deliveredAt: string | null;
  staffId: string;
  updatedAt: string;
  bookerPartyId: string | null;
  bookerName: string | null;
  customerName: string;
  customerPhone: string;
  /** ADR-0168: hình thức thanh toán đang lưu. */
  paymentTerm: "PREPAID" | "CREDIT";
  /** ADR-0230 Đ1 mục 3 (migration 0187): loại Trả sau đã chụp lúc xác nhận; NULL ở Thanh toán ngay / nháp. */
  creditBasis: "LIMIT" | "SERVICE" | null;
  /** ADR-0213 Đ3.4 (Task 11): tư cách lúc lập — hồ sơ và loại liên kết (`CA_NHAN` | `MANAGER` | `MEMBER`); cả hai NULL = đơn văn phòng hoặc lập trước B1. */
  actingPartyId: string | null;
  actingLinkKind: string | null;
  /** ADR-0213 Đ8.4 (Task 16): nháp có dòng «chờ người quản lý» đang mở (`ord_member_submit`) — người lập là thành viên không ghi được tới khi Rút lại / bị trả lại. */
  dangChoQuanLy: boolean;
  /** ADR-0251: phí đưa đón do bên đặt trả (cùng luật `OrderDto.phiBenDatTra`: dấu đã chụp; nháp theo bên đặt hiện là đối tác). */
  phiBenDatTra: boolean;
  /** ADR-0283 Đ1: đơn đã rời nháp theo luật sổ mới (dấu đã chụp); nháp = null (chưa có dấu). */
  soLuongA: boolean | null;
}

/** Giảm giá cấp đơn đang lưu (đóng băng sau xác nhận) — để tính tổng phải thu SAU lần sửa số khách của đơn Trả sau (ADR-0168 Đ2 mục 5). Không có đơn ⇒ 0. */
export async function getGiamGia(db: D1Database, id: string): Promise<number> {
  return (await db.prepare("SELECT discount FROM orders WHERE id = ?").bind(id).first<{ discount: number }>())?.discount ?? 0;
}

/** ADR-0175 Đ2.4: cờ «bên đặt là đối tác» của MỘT đơn — cùng câu `BOOKER_LA_DOI_TAC` với `bookerLaDoiTac` của chi tiết đơn (một nguồn). Không đơn / không bên đặt ⇒ false. */
export async function bookerLaDoiTacCuaDon(db: D1Database, id: string): Promise<boolean> {
  return Number((await db.prepare(BOOKER_LA_DOI_TAC).bind(id).first<{ la: number }>())?.la ?? 0) === 1;
}

/** Mã đơn + người lập — chỉ hai trường này (Bảng tin, ADR-0022 điều 4: sự kiện không mang tên/SĐT khách, không tiền). null nếu không có đơn. */
export async function getOrderRef(db: D1Database, id: string): Promise<{ staffId: string; orderCode: string; status: OrderStatus } | null> {
  const row = await db.prepare("SELECT staff_id, order_code, status FROM orders WHERE id = ?").bind(id).first<{ staff_id: string; order_code: string; status: OrderStatus }>();
  return row ? { staffId: row.staff_id, orderCode: row.order_code, status: row.status } : null;
}

export async function getMeta(db: D1Database, id: string): Promise<OrderMeta | null> {
  const row = await db
    .prepare(
      `SELECT o.status, o.staff_id, o.updated_at, o.booker_party_id, b.display_name AS booker_name, o.customer_name, o.customer_phone, o.delivered_at, o.payment_term,
              o.acting_party_id, o.acting_link_kind, o.credit_basis, o.transfer_fee_on_booker, o.agent_ledger_basis, ${VE_BEN_DAT_HUONG("o.booker_party_id")} AS booker_huong,
              EXISTS (SELECT 1 FROM ord_member_submit s WHERE s.order_id = o.id AND s.status = 'MO') AS member_pending
       FROM orders o LEFT JOIN v_pty_party_label b ON b.id = o.booker_party_id WHERE o.id = ?`,
    )
    .bind(id)
    .first<{
      status: OrderStatus; staff_id: string; updated_at: string; booker_party_id: string | null; booker_name: string | null; customer_name: string; customer_phone: string; delivered_at: string | null;
      payment_term: "PREPAID" | "CREDIT"; acting_party_id: string | null; acting_link_kind: string | null; member_pending: number; credit_basis: "LIMIT" | "SERVICE" | null;
      transfer_fee_on_booker: number | null; agent_ledger_basis: number | null; booker_huong: number;
    }>();
  return row
    ? {
        status: row.status, staffId: row.staff_id, updatedAt: row.updated_at, bookerPartyId: row.booker_party_id, bookerName: row.booker_name, customerName: row.customer_name,
        customerPhone: row.customer_phone, deliveredAt: row.delivered_at, paymentTerm: row.payment_term, actingPartyId: row.acting_party_id, actingLinkKind: row.acting_link_kind, creditBasis: row.credit_basis,
        dangChoQuanLy: row.member_pending === 1,
        phiBenDatTra: phiThuocBenDat(dauCuaDon({ status: row.status, dau: row.transfer_fee_on_booker, benDatHuong: row.booker_huong === 1 })),
        soLuongA: coSoTuDau(row.status, row.agent_ledger_basis),
      }
    : null;
}

/**
 * Dòng tóm tắt dịch vụ của các đơn (sắp theo đơn, `sort_order`), `pickup_time`/`pickup_place` = DẪN XUẤT từ chặng chiều đi đầu (ADR-0047 R2a — một nguồn
 * cho danh sách đơn, Trang chủ, hàng chờ). Hai câu TUẦN TỰ `prepare().bind().all()` (không `batch()` — D1 giả của dashboard.test.ts chỉ có vậy).
 */
async function summaryRows(db: D1Database, orderIds: readonly string[]): Promise<ServiceSummaryRow[]> {
  if (orderIds.length === 0) return [];
  const { results } = await db
    .prepare(
      `SELECT id, order_id, name, sort_order, pax_adult, pax_child, pax_senior, pax_infant, depart_date
       FROM order_service WHERE order_id IN (SELECT value FROM json_each(?1)) ORDER BY order_id, sort_order`,
    )
    .bind(JSON.stringify(orderIds))
    .all<Omit<ServiceSummaryRow, "pickup_time" | "pickup_place">>();
  const derived = await derivedPickupByService(db, orderIds);
  return results.map((r) => {
    const d = derived.get(r.id);
    return { ...r, pickup_time: d?.pickupTime ?? null, pickup_place: d?.pickupPlace ?? null };
  });
}

/**
 * Áp SỐ HIỆN HÀNH (gốc + điều chỉnh gần nhất, nếu có — bài học Đợt B: danh sách và chi tiết đơn từng lệch nhau vì chỉ trang chi tiết áp điều
 * chỉnh) rồi gộp tóm tắt dịch vụ (`summarizeServices`) cho ĐÚNG các đơn trong `rows` — dùng chung cho `listOrders` (một trang) và `getDashboard`
 * (các tập đơn rời rạc: hôm nay, còn thiếu tiền…), để tránh viết lại/viết lệch logic tính tiền ở hai nơi.
 */
async function toSummaryDtos(db: D1Database, rows: readonly OrderRow[]): Promise<OrderSummaryDto[]> {
  // Đơn NHÁP không thể có dòng điều chỉnh (route sửa số khách bắt buộc status = confirmed) — bỏ qua để đỡ một điều kiện IN() thừa.
  const idsMayHaveAdjustment = rows.filter((r) => r.status !== "draft").map((r) => r.id);
  const latestAdjustments = await getLatestAdjustments(db, idsMayHaveAdjustment);
  const dtos = rows.map((r) => toDto(r));
  // Tiền hiệu lực qua NGUỒN DUY NHẤT `computeEffectiveMoney` (Đợt E task 7) — không còn đọc `subtotal_after` đã lưu (có thể SAI với đơn cũ có
  // dịch vụ nhập tay), tự tính lại từ order_service/order_item GỐC, CÙNG cách trang chi tiết đơn đã làm đúng từ trước.
  const effectiveByOrder = await computeEffectiveMoney(db, dtos, latestAdjustments);
  const page = dtos.map((d) => {
    const money = effectiveByOrder.get(d.id)!;
    return { ...d, total: money.total };
  });

  // Tóm tắt dịch vụ CHỈ cho các đơn thật sự cần (page). `json_each(?1)` nhận MẢNG JSON các id: câu SQL vẫn TĨNH dù số đơn đổi (mẫu ở dispatch/repository.ts).
  // Đợt E: số khách hiệu lực (`applyAdjustedPax`, CÙNG map `latestAdjustments` vừa dùng cho tiền ở trên) — trước bản sửa này chỉ tiền được ghi đè,
  // số khách vẫn lấy thẳng từ order_service đã đóng băng nên hai con số cạnh nhau trên một thẻ lệch nhau (bài học Đợt E).
  const afterByOrder = new Map(Array.from(latestAdjustments, ([id, a]) => [id, a.after] as const));
  // ADR-0047 R2a: giờ/nơi đón của thẻ = DẪN XUẤT từ chặng (`derivedPickupByService`), không đọc cột cũ của order_service.
  const summaries = page.length
    ? summarizeServices(applyAdjustedPax(await summaryRows(db, page.map((d) => d.id)), afterByOrder))
    : new Map<string, ServiceSummary>();

  // ADR-0166 câu 5: chỉ hỏi khi trang có đơn nháp (đa số trang không có); cờ chỉ gắn khi đúng — vắng khoá, không gửi false.
  const idNhap = page.filter((d) => d.status === "draft").map((d) => d.id);
  const dangCho = idNhap.length ? await donDangChoXacNhan(db, idNhap) : new Set<string>();

  return page.map((d) => {
    const s = summaries.get(d.id) ?? emptySummary();
    return {
      id: d.id,
      orderCode: d.orderCode,
      status: d.status,
      ...(dangCho.has(d.id) ? { dangCho: true as const } : {}),
      customerName: d.customerName,
      customerPhone: d.customerPhone,
      customerNote: d.customerNote,
      total: d.total,
      staffName: d.staffName,
      createdAt: d.createdAt,
      diemDen: d.diemDen,
      deliveredAt: d.deliveredAt,
      completedAt: d.completedAt,
      serviceNames: s.serviceNames,
      pax: s.pax,
      trip: s.trip,
    };
  });
}

/**
 * Danh sách đơn một trang. PHẠM VI (máy chủ thi hành, không chỉ ở tầng một bản ghi): `ownerId` = null VÀ `orderIds` = null → MỌI đơn (người xem được mọi
 * đơn); có ít nhất một trong hai → CHỈ các đơn khớp MỘT trong hai (hợp): người lập = `ownerId` (ô `own` — ADR-0014 điều 3, D-01) HOẶC id thuộc `orderIds`
 * (đơn đang phụ trách — ô `assigned`, ADR-0030 S23-4; tập do route lấy qua `ctx.myHandledOrderIds`, orders không tự đọc dữ liệu phân công). `orderIds` = []
 * nghĩa là "không đơn nào" (KHÔNG phải "không lọc") — điều kiện json_each vẫn được đặt dù mảng rỗng. `orderIds` là trường BẮT BUỘC (không tuỳ chọn): mọi nơi
 * gọi phải tự nói rõ phạm vi.
 */
/** Tham số chung của danh sách đơn. `chiTrongIds` (ADR-0060 điều 5): chỉ các đơn này (AND — trang đã lọc theo dấu kế toán); null = không giới hạn. */
export interface ListOrdersOpts {
  q: string;
  loc: LocDon;
  ownerId: string | null;
  orderIds: readonly string[] | null;
  chiTrongIds?: readonly string[] | null;
  /** Người đang xem (ADR-0135 Đ1): đơn NHÁP chỉ hiện cho chính người lập — mọi người khác, kể cả Toàn quyền, không thấy (kể cả khi tìm theo mã đơn). BẮT BUỘC. */
  nguoiXem: string;
  /**
   * ADR-0213 Đ5 (mốc B1 Task 12): người xem là người quản lý CÓ HIỆU LỰC của các tổ chức `toChuc` (gốc lắp ráp tiêm `ctx.toChucToiQuanLy`) ⇒ phạm vi cộng thêm «bên đặt thuộc tập này» (HỢP với
   * `ownerId` / `orderIds`), và đơn nháp của người khác chỉ hiện khi thuộc `nhapDangCho` (nháp của các tổ chức đó đang có yêu cầu xác nhận mở — đã gửi lên Tour Đảo). null / tập rỗng = không cộng.
   * BẮT BUỘC (không tuỳ chọn): mọi nơi gọi tự nói rõ.
   */
  quanLy: { toChuc: readonly string[]; nhapDangCho: readonly string[] } | null;
  /** ADR-0271 Đ1 mục 3: hồ sơ của tài khoản Đối tác đang xem ⇒ cộng đơn ĐÃ RỜI NHÁP có bên đặt là chính họ. null = không cộng. BẮT BUỘC như `quanLy`. */
  benDat: string | null;
}

/** ADR-0271: đơn KHÔNG phải loại «đứng tên người xem, do người khác lập» (hai tham số: hồ sơ, tài khoản của người xem). Cho mọi điều kiện dò được người lập. */
const KHONG_LAP_GIUM = "(o.booker_party_id IS NOT ? OR o.staff_id = ?)";

/** MỘT bộ dựng điều kiện cho cả trang danh sách và tập ứng viên của bộ lọc dấu kế toán — hai câu không bao giờ lệch phạm vi / bộ lọc. */
function dieuKienDanhSach(opts: ListOrdersOpts): { whereSql: string; binds: (string | number)[] } {
  const where: string[] = [];
  const binds: (string | number)[] = [];
  const scope: string[] = [];
  const ql = opts.quanLy !== null && opts.quanLy.toChuc.length > 0 ? opts.quanLy : null;
  // ADR-0238 Đ1 (ADR-0164 Đ3): đơn ở Thùng rác rời danh sách, tìm kiếm, bộ lọc của MỌI người — kể cả Toàn quyền (Toàn quyền thấy nó ở trang «Thùng rác»). AND với mọi phạm vi bên dưới.
  where.push(DIEU_KIEN_DON_CON_SONG("o"));
  // ADR-0135 Đ1: đơn nháp là vùng riêng của người lập — điều kiện này AND với mọi phạm vi và bộ lọc bên dưới. Ngoại lệ có tên DUY NHẤT (ADR-0213 Đ5): nháp ĐANG CHỜ văn phòng của
  // tổ chức người xem quản lý (`nhapDangCho` — route tính bằng câu của xac-nhan-repo, đã lọc bên đặt).
  if (ql) {
    where.push("(o.status <> 'draft' OR o.staff_id = ? OR o.id IN (SELECT value FROM json_each(?)))");
    binds.push(opts.nguoiXem, JSON.stringify(ql.nhapDangCho));
  } else {
    where.push("(o.status <> 'draft' OR o.staff_id = ?)");
    binds.push(opts.nguoiXem);
  }
  if (opts.ownerId !== null) {
    scope.push("o.staff_id = ?");
    binds.push(opts.ownerId);
  }
  if (opts.orderIds !== null) {
    scope.push("o.id IN (SELECT value FROM json_each(?))");
    binds.push(JSON.stringify(opts.orderIds));
  }
  if (ql) {
    scope.push("o.booker_party_id IN (SELECT value FROM json_each(?))");
    binds.push(JSON.stringify(ql.toChuc));
  }
  if (opts.benDat !== null) {
    scope.push("(o.booker_party_id = ? AND o.status <> 'draft')");
    binds.push(opts.benDat);
  }
  if (scope.length) where.push(`(${scope.join(" OR ")})`);
  if (opts.chiTrongIds != null) {
    where.push("o.id IN (SELECT value FROM json_each(?))");
    binds.push(JSON.stringify(opts.chiTrongIds));
  }
  // Bộ lọc (góp ý T4, `src/shared/loc-don.ts`) — mọi điều kiện AND với phạm vi ở trên. Ngày đi + dịch vụ xét trên CÙNG một dòng dịch vụ (một EXISTS);
  // dịch vụ nhập tay không có mã danh mục nên không bao giờ khớp ô "dịch vụ". Mảng đi qua json_each để câu SQL vẫn tĩnh dạng.
  const { loc } = opts;
  if (loc.trangThai.length) {
    where.push("o.status IN (SELECT value FROM json_each(?))");
    binds.push(JSON.stringify(loc.trangThai));
  }
  if (loc.nguoiLap !== null) {
    where.push("o.staff_id = ?");
    binds.push(loc.nguoiLap);
    if (opts.benDat !== null) { where.push(KHONG_LAP_GIUM); binds.push(opts.benDat, opts.nguoiXem); } // ADR-0271 Đ1 mục 5
  }
  if (loc.diemDen !== null) {
    where.push("o.destination_code = ?"); // ADR-0253: bản chụp điểm đến của đơn
    binds.push(loc.diemDen);
  }
  const dv: string[] = [];
  if (loc.tu !== null) {
    dv.push("sv.depart_date >= ?");
    binds.push(loc.tu);
  }
  if (loc.den !== null) {
    dv.push("sv.depart_date <= ?");
    binds.push(loc.den);
  }
  if (loc.dichVu.length) {
    dv.push("sv.catalog_code IN (SELECT value FROM json_each(?))");
    binds.push(JSON.stringify(loc.dichVu));
  }
  if (dv.length) where.push(`EXISTS (SELECT 1 FROM order_service sv WHERE sv.order_id = o.id AND ${dv.join(" AND ")})`);
  if (opts.q) {
    const like = mauLikeChua(opts.q); // D1 từ chối mẫu LIKE > 50 byte (500): chữ tìm dài được cắt theo byte ở đây, không ở route (route còn cần cả chữ để nhận ra mã đơn)
    // ADR-0271 Đ1 mục 5: ở đơn lập giùm, tên người lập không gửi cho bên đặt nên cũng không tìm ra được bằng tên đó.
    where.push(`(o.order_code LIKE ? ESCAPE '\\' OR o.customer_name LIKE ? ESCAPE '\\' OR o.customer_phone LIKE ? ESCAPE '\\' OR ${opts.benDat === null ? "" : `${KHONG_LAP_GIUM} AND `}s.label LIKE ? ESCAPE '\\')`);
    binds.push(like, like, like, ...(opts.benDat === null ? [] : [opts.benDat, opts.nguoiXem]), like);
  }
  return { whereSql: where.length ? `WHERE ${where.join(" AND ")}` : "", binds };
}

/** `owners`: người lập của từng đơn trên trang (route dùng cho ô `own` của nhãn dấu kế toán — ADR-0060 A-12); KHÔNG đưa ra DTO. */
export async function listOrders(
  db: D1Database,
  opts: ListOrdersOpts & { limit: number; offset: number },
): Promise<{ orders: OrderSummaryDto[]; hasMore: boolean; owners: Map<string, string>; benDat: Map<string, string | null>; /** Đơn theo luật sổ mới đã rời nháp (ADR-0283 Đ1). */ soLuongA: Set<string> }> {
  const { whereSql, binds } = dieuKienDanhSach(opts);
  const sql = `${ORDER_SELECT} ${whereSql} ORDER BY o.created_at DESC, o.rowid DESC LIMIT ? OFFSET ?`;
  const { results } = await db
    .prepare(sql)
    .bind(...binds, opts.limit + 1, opts.offset)
    .all<OrderRow>();
  const rows = results.slice(0, opts.limit);
  const orders = await toSummaryDtos(db, rows);
  return { orders, hasMore: results.length > opts.limit, owners: new Map(rows.map((r) => [r.id, r.staff_id])), benDat: new Map(rows.map((r) => [r.id, r.booker_party_id])),
    soLuongA: new Set(rows.filter((r) => coSoTuDau(r.status, r.agent_ledger_basis) === true).map((r) => r.id)) };
}

/**
 * TẬP ỨNG VIÊN của bộ lọc dấu kế toán (ADR-0060 điều 5): mọi id đơn khớp CÙNG phạm vi + bộ lọc của trang danh sách (một bộ dựng điều kiện), đúng thứ tự
 * danh sách, KHÔNG phân trang. Route bắt buộc kèm khoảng ngày (≤ 92 ngày) và chặn khi tập quá `LOC_NHAP_TOI_DA_UNG_VIEN` — đọc thêm `+1` để biết vượt.
 */
export async function listOrderIds(db: D1Database, opts: ListOrdersOpts, toiDa: number): Promise<string[]> {
  const { whereSql, binds } = dieuKienDanhSach(opts);
  const sql = `SELECT o.id FROM orders o JOIN v_stf_staff_label s ON s.id = o.staff_id ${whereSql} ORDER BY o.created_at DESC, o.rowid DESC LIMIT ?`;
  const { results } = await db.prepare(sql).bind(...binds, toiDa + 1).all<{ id: string }>();
  return results.map((r) => r.id);
}

/**
 * Nguồn của hàng chờ nhận (`GET /api/orders/pool`, ADR-0030 S23-2) — CHỈ đọc đúng các cột phần hẹp cần (mã đơn, trạng thái; dịch vụ: tên, số khách, ngày
 * khởi hành, nơi đón, giờ đón): không đọc tên/SĐT/email khách, tiền, ghi chú, người lập — lớp thứ nhất; lớp thứ hai là danh sách trường được phép ở
 * `pool.ts`. Số khách là số HIỆN HÀNH (áp dòng điều chỉnh gần nhất — `applyAdjustedPax`, cùng kỹ thuật danh sách đơn), vì đơn đã xác nhận quay về hàng chờ
 * có thể đã được người phụ trách trước sửa số khách.
 * Câu SQL chỉ LỌC THÔ trước (một TẬP CHA của hàng chờ, cho đỡ đọc mọi đơn cũ đã xác nhận): đơn nháp/đã xác nhận mà CÓ dịch vụ ngày ≥ `today`, HOẶC không
 * dịch vụ nào có ngày — đúng bằng phủ định của `tripDeparted` (ngày đi = ngày lớn nhất; đã qua ⇔ < hôm nay). Luật QUYẾT ĐỊNH (chưa huỷ, không có người
 * phụ trách, chưa qua ngày đi) nằm ở `toPoolOrders` (thuần). "Đơn nào có người phụ trách" KHÔNG hỏi ở đây: route hỏi `ctx.ordersWithHandler` (S20-13).
 * GIỚI HẠN ĐÃ BIẾT: không chia trang — trả mọi đơn chưa đi, chưa huỷ (hôm nay vài chục); nhiều hơn vài trăm thì phải xem lại.
 */
export async function listPoolSources(db: D1Database, today: string): Promise<PoolSourceOrder[]> {
  const { results: orderRows } = await db
    .prepare(
      `SELECT o.id, o.order_code, o.status FROM orders o
       WHERE o.status = 'confirmed' AND ${DIEU_KIEN_DON_CON_SONG("o")}
         AND (EXISTS (SELECT 1 FROM order_service s WHERE s.order_id = o.id AND s.depart_date >= ?)
              OR NOT EXISTS (SELECT 1 FROM order_service s WHERE s.order_id = o.id AND s.depart_date IS NOT NULL AND s.depart_date <> ''))`,
    )
    .bind(today)
    .all<{ id: string; order_code: string; status: OrderStatus }>();
  if (orderRows.length === 0) return [];
  const [serviceRows, latest] = await Promise.all([
    // ADR-0047 R2a: nơi đón/giờ đón của phần hẹp = DẪN XUẤT từ chặng chiều đi đầu (`summaryRows`); `pool.ts` giữ ĐÚNG bốn khoá, vẫn che dãy số.
    summaryRows(db, orderRows.map((r) => r.id)),
    // Đơn NHÁP không thể có dòng điều chỉnh (route sửa số khách bắt buộc đơn đã xác nhận) — như `toSummaryDtos`.
    getLatestAdjustments(db, orderRows.filter((r) => r.status !== "draft").map((r) => r.id)),
  ]);
  const afterByOrder = new Map(Array.from(latest, ([id, a]) => [id, a.after] as const));
  const servicesByOrder = new Map<string, PoolSourceService[]>();
  for (const s of applyAdjustedPax(serviceRows, afterByOrder)) {
    const list = servicesByOrder.get(s.order_id) ?? [];
    list.push({
      name: s.name,
      pax: { adult: s.pax_adult, child: s.pax_child, senior: s.pax_senior, infant: s.pax_infant },
      departDate: s.depart_date,
      pickupTime: s.pickup_time,
      pickupPlace: s.pickup_place,
    });
    servicesByOrder.set(s.order_id, list);
  }
  return orderRows.map((r) => ({ id: r.id, orderCode: r.order_code, status: r.status, services: servicesByOrder.get(r.id) ?? [] }));
}

export interface DashboardData {
  /** "Chuyến đón hôm nay": đơn confirmed mà dịch vụ SỚM NHẤT có ngày đón (bỏ qua dịch vụ không có ngày) rơi đúng hôm nay — sắp theo giờ đón. */
  today: OrderSummaryDto[];
  /** Cùng luật `today` cho ngày mai / ngày kia (góp ý YC-0007). */
  tomorrow: OrderSummaryDto[];
  dayAfter: OrderSummaryDto[];
  /** Đơn nháp CỦA NGƯỜI GỌI (ADR-0135 Đ3). `unassignedCount` chỉ đếm đơn đã xác nhận. */
  draftCount: number;
  /**
   * Đơn NHÁP hoặc ĐÃ XÁC NHẬN (không tính đơn huỷ) chưa có người phụ trách đang mở — ADR-0020 điều 7 (M1 = A), ADR-0030 S20-13. Tập đơn đang có người
   * lấy qua hàm tiêm `ordersWithHandler` (module `dispatch` trả lời, gốc lắp ráp nối) — `orders` không import `dispatch` và không đọc view của nó.
   */
  unassignedCount: number;
  /**
   * Đơn confirmed CỦA CHÍNH `staffId` được lập trong tuần [weekFrom, weekTo] (giờ VN, hai đầu bao gồm) — "doanh thu của tôi tuần này".
   * `daily`: ĐÚNG 7 phần tử, thứ tự `weekFrom`→`weekTo` (thứ Hai→Chủ nhật), mỗi phần tử là TỔNG số hiện hành của các đơn có `created_at`
   * rơi vào ĐÚNG ngày dân sự VN đó (Đợt D Task 2, biểu đồ cột Trang chủ) — ngày không có đơn vẫn có phần tử, `total: 0`.
   */
  revenueWeek: { total: number; count: number; daily: { date: string; total: number }[] };
}

/**
 * "Chuyến đón" của MỘT ngày (Trang chủ): đơn confirmed mà dịch vụ SỚM NHẤT có ngày đón rơi đúng `ngay`, sắp theo giờ đón của dịch vụ quyết định.
 * Tách từ khối 1 của `getDashboard` (góp ý YC-0007, 30/9) để dùng CÙNG luật cho hôm nay, ngày mai, ngày kia.
 */
async function chuyenDonTrongNgay(db: D1Database, ngay: string): Promise<OrderSummaryDto[]> {
  // 1) "Chuyến đón hôm nay": id các đơn confirmed mà dịch vụ CÓ NGÀY sớm nhất của đơn (os.id = kết quả subquery) đúng bằng `today`.
  //    Đơn không có dịch vụ nào có ngày đón → subquery không ra dòng nào → không đơn nào khớp `os.id = NULL` → đơn đó không lọt vào (đúng ý §7).
  //    Sắp theo giờ đón của CHÍNH dịch vụ quyết định "hôm nay" (khác quy ước `summarizeServices` sắp theo sort_order — ở đây cần thứ tự lịch trình trong ngày).
  //    `os` trong câu này ĐÃ bị ép bằng đúng dòng subquery chọn ra (os.id = subquery) — tức chính là dịch vụ QUYẾT ĐỊNH "hôm nay".
  //    Lấy luôn 3 cột chuyến của DÒNG NÀY để override `trip` bên dưới — KHÔNG dùng `trip` do `toSummaryDtos`/`summarizeServices` điền
  //    (hàm đó lấy theo sort_order nhỏ nhất, có thể là MỘT dịch vụ KHÁC — bài học kiểm độc lập vòng 1, xem dashboard.test.ts).
  // Khoá phá hoà (kiểm gộp I-1): SQLite xếp NULL TRƯỚC giá trị thật ở ORDER BY mặc định. `pickup_time` là trường TUỲ CHỌN (trigger xác
  // nhận đơn không đòi) — khi hai dịch vụ CÙNG là "ngày sớm nhất" của đơn mà một dịch vụ không nhập giờ đón, khoá phá hoà PHẢI ưu tiên
  // dòng CÓ giờ đón trước (`os2.pickup_time IS NULL` = 0 cho dòng có giờ, = 1 cho dòng NULL → ASC đẩy NULL xuống sau), rồi mới tới
  // chính giờ đón, rồi `sort_order`, rồi `id` (khoá tất định cuối cùng khi mọi khoá trên bằng nhau). Same lý do cho ORDER BY ngoài
  // (thứ tự hiển thị danh sách) — dòng không có giờ đón không được nổi lên đầu "Chuyến đón hôm nay".
  // ADR-0047 (Q3 — chủ trả lời 2026-09-29: GIỮ theo ngày đi): tập đơn vẫn chọn theo NGÀY ĐI; giờ/nơi đón nay DẪN XUẤT từ chặng (R2a) nên phần "chọn dịch vụ
  // quyết định" + "sắp" chuyển từ SQL sang TS với CÙNG khoá phá hoà (có giờ trước, rồi giờ, `sort_order`, `id` — Review Focus 9). SQL chỉ lấy dịch vụ
  // ứng viên: dịch vụ ngày = hôm nay của đơn confirmed mà KHÔNG có dịch vụ nào ngày sớm hơn (⇔ ngày sớm nhất trong các dịch vụ có ngày = hôm nay).
  const { results: candidates } = await db
    .prepare(
      `SELECT os.id, os.order_id, os.depart_date, os.sort_order FROM orders o
       JOIN order_service os ON os.order_id = o.id
       WHERE o.status = 'confirmed' AND ${DIEU_KIEN_DON_CON_SONG("o")}
         AND os.depart_date = ?1
         AND NOT EXISTS (SELECT 1 FROM order_service x WHERE x.order_id = o.id AND x.depart_date IS NOT NULL AND x.depart_date < ?1)`,
    )
    .bind(ngay)
    .all<{ id: string; order_id: string; depart_date: string; sort_order: number }>();
  const pickupOf = await derivedPickupByService(db, [...new Set(candidates.map((c) => c.order_id))]);
  const withPickup = candidates.map((c) => ({ ...c, pickupTime: pickupOf.get(c.id)?.pickupTime ?? null, pickupPlace: pickupOf.get(c.id)?.pickupPlace ?? null }));
  type Cand = (typeof withPickup)[number];
  const cmp = (x: string, y: string): number => (x < y ? -1 : x > y ? 1 : 0); // so theo mã ký tự như ORDER BY của SQLite (không theo ngôn ngữ)
  const byTie = (a: Cand, b: Cand): number =>
    Number(a.pickupTime === null) - Number(b.pickupTime === null) || cmp(a.pickupTime ?? "", b.pickupTime ?? "") || a.sort_order - b.sort_order || cmp(a.id, b.id);
  const deciding = new Map<string, Cand>();
  for (const c of withPickup) {
    const cur = deciding.get(c.order_id);
    if (!cur || byTie(c, cur) < 0) deciding.set(c.order_id, c);
  }
  const todayOrder = [...deciding.values()].sort(byTie);
  const todayIds = todayOrder.map((r) => r.order_id);
  // trip của CHÍNH dịch vụ quyết định "hôm nay" — dùng để ghi đè trường `trip` do toSummaryDtos() điền, CHỈ cho mảng `today` (không đụng listOrders()).
  const todayTripById = new Map(todayOrder.map((r) => [r.order_id, { departDate: r.depart_date, pickupTime: r.pickupTime, pickupPlace: r.pickupPlace } satisfies OrderSummaryTripDto] as const));
  const todayRowsById = new Map(
    todayIds.length
      ? (await db.prepare(`${ORDER_SELECT} WHERE o.id IN (SELECT value FROM json_each(?1))`).bind(JSON.stringify(todayIds)).all<OrderRow>()).results.map((r) => [r.id, r] as const)
      : [],
  );
  // json_each() không giữ thứ tự — sắp lại theo ĐÚNG thứ tự `todayIds` (đã sắp theo giờ đón ở câu trên).
  return (
    await toSummaryDtos(
      db,
      todayIds.flatMap((id) => (todayRowsById.has(id) ? [todayRowsById.get(id)!] : [])),
    )
  ).map((s) => ({ ...s, trip: todayTripById.get(s.id) ?? s.trip }));
}

/**
 * Số đơn nháp CỦA NGƯỜI GỌI (ADR-0135 Đ3: nháp là vùng riêng — không đếm nháp của người khác) — MỘT câu; dùng chung cho Bảng điều khiển và huy hiệu thanh bên (`GET /api/orders/dem-nhap`).
 * Không đếm nháp ở Thùng rác (ADR-0238 Đ1).
 */
export async function countDrafts(db: D1Database, staffId: string): Promise<number> {
  const row = await db.prepare(`SELECT COUNT(*) AS n FROM orders o WHERE o.status = 'draft' AND o.staff_id = ?1 AND ${DIEU_KIEN_DON_CON_SONG("o")}`).bind(staffId).first<{ n: number }>();
  return row?.n ?? 0;
}

/**
 * Dữ liệu Trang chủ mới (`GET /api/orders/dashboard`, route `index.ts`). `today` = ngày dân sự VN (`vnToday`). `weekFrom`/`weekTo` = ngày dân sự VN
 * (thứ Hai/Chủ nhật, `vnWeekRange`), hai đầu bao gồm — hàm này tự đổi sang mốc ISO UTC nửa-mở khi lọc `created_at` (đúng quy ước `vnLocalToIso` đã
 * dùng nơi khác, KHÔNG tự chế cách đổi múi giờ mới).
 * BÀI HỌC ĐỢT B: `revenueWeek` không tổng hợp thẳng trên cột `total` GỐC của bảng `orders` — phải áp `getLatestAdjustments` + `effectiveMoney` cho TỪNG
 * đơn trước (đúng kỹ thuật `toSummaryDtos`/`listOrders` đang dùng).
 * `ordersWithHandler` = `ctx.ordersWithHandler` của route (gốc lắp ráp nối vào `dispatch`, ADR-0030 S20-13): trong các đơn đưa vào, đơn nào đang có
 * người phụ trách — nguồn DUY NHẤT của `unassignedCount`.
 */
export async function getDashboard(
  db: D1Database,
  staffId: string,
  today: string,
  weekFrom: string,
  weekTo: string,
  ordersWithHandler: (orderIds: readonly string[]) => Promise<ReadonlySet<string>>,
): Promise<DashboardData> {
  // 1) "Chuyến đón" hôm nay, ngày mai, ngày kia — cùng một luật (`chuyenDonTrongNgay`). Ngày mai / ngày kia: góp ý YC-0007 (chủ chọn cách A, 30/9).
  const [todaySummaries, tomorrowSummaries, dayAfterSummaries] = await Promise.all([
    chuyenDonTrongNgay(db, today), chuyenDonTrongNgay(db, addDays(today, 1)), chuyenDonTrongNgay(db, addDays(today, 2)),
  ]);

  // 2) "Còn thiếu tiền" RỜI Trang chủ của orders (sổ tiền lượt 1 — ADR-0026 đ9): số đã thu là của billing, `orders` không đọc bảng bil_ ⇒ ô đó lấy qua
  //    `GET /api/ledger/unpaid-summary` (module billing).

  // 3) Đơn nháp của chính người gọi (ADR-0135 Đ3).
  const draftCount = await countDrafts(db, staffId);

  // 4) "Chưa phụ trách" (ADR-0020 điều 7, M1 = A; ADR-0030 S20-13): chỉ đơn ĐÃ XÁC NHẬN chưa có người phụ trách đang mở (ADR-0135 Đ3: nháp là vùng riêng của người lập, không phải việc chờ ai nhận; đơn huỷ cũng không tính).
  //    `orders` KHÔNG đọc dữ liệu phân công (không import `dispatch`, không đọc view của nó — `src/architecture.test.ts` canh): lấy id các đơn còn hiệu
  //    lực ở đây, hỏi `ordersWithHandler` đơn nào đang có người (dispatch trả lời), đếm phần còn lại. Ngữ nghĩa "dòng đã đóng coi như chưa có ai", "hồ
  //    sơ không có tài khoản vẫn là có người" thuộc dispatch (`src/modules/dispatch/handler-of.test.ts`).
  //    GIỚI HẠN ĐÃ BIẾT: mảng id (MỌI đơn chưa huỷ, không lọc theo ngày) lớn dần theo số đơn và đi trong MỘT tham số JSON sang dispatch — cùng loại giới
  //    hạn đã có ở khối 2 (`getLatestAdjustments` nhận mọi đơn đã xác nhận). Hôm nay vài trăm đơn; khi số đơn chưa huỷ vượt vài nghìn thì phải xem lại.
  //    Đo 2026-09-27 trên node:sqlite (CHƯA đo trên D1): 2 000 đơn → chuỗi JSON 78 001 byte, cả hàm ~5 ms; 50 000 đơn → 1 950 001 byte — sát giới hạn
  //    2 MB/chuỗi của D1 (tài liệu Cloudflare; tài liệu không nói rõ giới hạn đó có áp cho tham số ràng buộc hay không).
  // ADR-0238 Đ1: đơn ở Thùng rác không tính vào «Chưa phụ trách» lẫn «Doanh thu của tôi» (ADR-0165 Đ2: số tính từ đơn thì lọc).
  const { results: openRows } = await db.prepare(`SELECT o.id FROM orders o WHERE o.status = 'confirmed' AND ${DIEU_KIEN_DON_CON_SONG("o")}`).all<{ id: string }>();
  const withHandler = await ordersWithHandler(openRows.map((r) => r.id));
  const unassignedCount = openRows.filter((r) => !withHandler.has(r.id)).length;

  // 5) "Doanh thu của tôi tuần này": đơn confirmed do CHÍNH staffId lập, trong [weekFrom, weekTo] giờ VN (hai đầu bao gồm) — đổi sang mốc ISO UTC
  //    nửa-mở [đầu thứ Hai, đầu thứ Hai TUẦN SAU) bằng `vnLocalToIso` (đúng quy ước "00:00 giờ VN" đã dùng ở nơi khác, không tự chế).
  //    Doanh thu = `total` HIỆN HÀNH (subtotal đã trừ giảm giá) — giá trị đơn, không phải số còn phải thu.
  const weekFromIso = vnLocalToIso(`${weekFrom}T00:00`)!;
  const weekToIsoExclusive = vnLocalToIso(`${addDays(weekTo, 1)}T00:00`)!;
  const { results: weekRows } = await db
    .prepare(`SELECT o.id, o.discount, o.total, o.created_at, o.transfer_fee_on_booker FROM orders o WHERE o.status = 'confirmed' AND o.staff_id = ?1 AND o.created_at >= ?2 AND o.created_at < ?3 AND ${DIEU_KIEN_DON_CON_SONG("o")}`)
    .bind(staffId, weekFromIso, weekToIsoExclusive)
    .all<{ id: string; discount: number; total: number; created_at: string; transfer_fee_on_booker: number | null }>();
  const latestWeek = await getLatestAdjustments(db, weekRows.map((r) => r.id));
  const weekMoney = await computeEffectiveMoney(db, weekRows.map((r) => ({ id: r.id, discount: r.discount, total: r.total, phiBenDatTra: docDau(r.transfer_fee_on_booker) === 1 })), latestWeek);
  let revenueTotal = 0;
  // Đợt D Task 2: gộp doanh thu HIỆN HÀNH theo ngày dân sự VN của `created_at` — CÙNG tập đơn/CÙNG số tiền đang cộng
  // vào `revenueTotal` ở trên, không tính lại từ nguồn khác (tránh lệch giữa `daily` và `total`, xem test tổng invariant).
  const dailyTotals = new Map<string, number>();
  for (const r of weekRows) {
    const money = weekMoney.get(r.id)!;
    revenueTotal += money.total;
    const day = vnToday(new Date(r.created_at));
    dailyTotals.set(day, (dailyTotals.get(day) ?? 0) + money.total);
  }
  // Luôn ĐÚNG 7 phần tử (weekFrom là thứ Hai — vnWeekRange đảm bảo) dù ngày đó không có đơn nào (total: 0) — biểu đồ cột cần đủ 7 cột.
  const daily = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekFrom, i);
    return { date, total: dailyTotals.get(date) ?? 0 };
  });

  return {
    today: todaySummaries,
    tomorrow: tomorrowSummaries,
    dayAfter: dayAfterSummaries,
    draftCount,
    unassignedCount,
    revenueWeek: { total: revenueTotal, count: weekRows.length, daily },
  };
}

const isCodeCollision = (e: unknown) => e instanceof Error && /UNIQUE constraint failed: orders\.order_code/.test(e.message);

/** Mốc `updated_at` mới, luôn LỚN HƠN mốc cũ (dù đồng hồ lệch/cùng mili-giây) để điều kiện khoá lạc quan phân biệt được "đã ghi" với "chưa ghi". */
export function nextStamp(prev: string): string {
  const p = Date.parse(prev);
  return new Date(Number.isNaN(p) ? Date.now() : Math.max(Date.now(), p + 1)).toISOString();
}

interface Guard {
  sql: string;
  binds: (string | number)[];
}

/**
 * Câu ghi chỉ chạy khi UPDATE đầu của CHÍNH request này đã thắng: dòng nhật ký mang id riêng của request (xem `AuditInput.id`) chỉ được chèn
 * khi `changes() > 0`, nên có mặt ⇔ UPDATE đã áp dụng (đơn còn nháp và đúng mốc `updated_at`). Không dùng so mốc thời gian vì hai request
 * cùng mili-giây có thể tính ra cùng mốc mới, khi đó bên thua vẫn lọt qua và xoá/ghi đè bản của bên thắng.
 */
const wonGuard = (auditId: string): Guard => ({ sql: "EXISTS (SELECT 1 FROM audit_log WHERE id = ?)", binds: [auditId] });

/**
 * Người đặt đã được service kiểm, sẵn để ghi. `before` = câu tạo hồ sơ mới (+ nhật ký `party_created`) của `parties`, đứng TRƯỚC câu ghi đơn
 * trong CÙNG batch vì khoá ngoại. `note` = mẩu nhật ký của đơn (chỉ tên).
 */
export interface BookerWrite {
  partyId: string | null;
  before: D1PreparedStatement[];
  note: string | null;
}
export const NO_BOOKER: BookerWrite = { partyId: null, before: [], note: null };

/**
 * Giá trị ghi vào `orders.booker_party_id`: chỉ khi hồ sơ còn ĐANG HOẠT ĐỘNG và là CÁ NHÂN, hoặc là TỔ CHỨC đang mang một vai được hưởng hoa hồng (đọc qua
 * view công bố `v_pty_party_label`, `v_pty_open_role` của `parties` và `v_prc_beneficiary_role` của `pricing`, ADR-0002 điều 3; sổ đại lý đợt 1), không thì
 * NULL — lưới cho khoảng giữa lúc service kiểm và lúc ghi; KHÔNG đặt EXISTS vào WHERE của `createOrder` / `updateDraftOrder` (đơn sẽ chèn 0 dòng lặng lẽ; ở đó NULL chỉ
 * rơi vào NHÁP, chưa có bản chụp — lúc xác nhận bên đặt được đọc lại từ CSDL). `changeBooker` thì ĐẶT CHÍNH BIỂU THỨC NÀY vào WHERE có chủ đích (vế "yêu cầu gắn hồ sơ mà
 * biểu thức ra NULL"): đơn đã xác nhận có bản chụp mà mất bên đặt trong khi bản chụp lại mang người hưởng là sai tiền — UPDATE khớp 0 dòng ⇒ cả chuỗi `changes() > 0`
 * không ghi gì ⇒ route trả 409 vừa được sửa. MỘT tham số: id hồ sơ (NULL ⇒ NULL).
 * Ngoại lệ có tên (ADR-0238 Phần 2, Task 6 — ruling 4): bên đặt vừa vào THÙNG RÁC thì KHÔNG để NULL lặng lẽ — `createOrder` / `updateDraftOrder` mang câu gác `cauGacBenDatDaXoa`
 * (thung-rac-repo.ts) trước câu ghi đơn: cả lô lui, router trả 410. Các lý do NULL khác (ngưng, đóng vai) giữ hành vi trên.
 */
const BOOKER_VALUE = `(SELECT l.id FROM v_pty_party_label l WHERE l.id = ? AND l.active = 1 AND (l.party_kind = 'PERSON'
  OR EXISTS (SELECT 1 FROM v_pty_open_role r JOIN v_prc_beneficiary_role b ON b.role_type_code = r.role_type_code WHERE r.party_id = l.id)))`;

const joinDetail = (...parts: (string | null | undefined)[]): string | undefined => parts.filter((p): p is string => !!p).join(" | ") || undefined;

/** Bảng được phép ghi bằng insertRow — union literal thay cho `string` động (ADR-0002 điều 8(b)): tên bảng không bao giờ đến từ đầu vào. */
type WriteTable = "order_service" | "order_item";

function insertRow(db: D1Database, table: WriteTable, cols: string[], values: (string | number | null)[], guard?: Guard): D1PreparedStatement {
  const marks = cols.map(() => "?").join(", ");
  if (!guard) return db.prepare(`INSERT INTO ${table} (${cols.join(", ")}) VALUES (${marks})`).bind(...values);
  return db.prepare(`INSERT INTO ${table} (${cols.join(", ")}) SELECT ${marks} WHERE ${guard.sql}`).bind(...values, ...guard.binds);
}

const SERVICE_COLS = [
  "id", "order_id", "sort_order", "catalog_code", "name", "unit", "pax_adult", "pax_child", "pax_senior", "pax_infant",
  "depart_date", "depart_time", "pickup_time", "pickup_place", "checkin_date", "checkin_time", "checkin_place", "note", "pickup_choice",
];
const ITEM_COLS = ["id", "order_id", "service_id", "catalog_code", "pax_code", "description", "detail", "quantity", "unit_price", "catalog_price", "line_total", "sort_order", "base_price", "seasonal_rule_id", "seasonal_increase", "price_policy_id"];

/**
 * INSERT các dịch vụ rồi các dòng tiền của chúng (dịch vụ trước vì dòng tiền trỏ khoá ngoại vào dịch vụ). Trả CẢ mảng id dịch vụ theo thứ tự (ADR-0047:
 * chặng của dịch vụ MỚI phải dùng đúng id vừa sinh — Review Focus 2). Hai cột `pickup_time`/`pickup_place` ghi GIÁ TRỊ DẪN XUẤT từ chặng (`trip` đã được
 * `resolveLegPlaces` đặt lại) — GHI KÉP phát hành 1 (Ruling R3).
 */
function serviceInserts(db: D1Database, orderId: string, services: ValidService[], guard?: Guard): { stmts: D1PreparedStatement[]; ids: string[]; itemIds: string[] } {
  const stmts: D1PreparedStatement[] = [];
  const ids = services.map((s) => s.id ?? crypto.randomUUID());
  services.forEach((s, i) => {
    const t = s.trip;
    stmts.push(
      insertRow(
        db, "order_service", SERVICE_COLS,
        [ids[i]!, orderId, i, s.catalogCode, s.name, s.unit, s.pax.adult, s.pax.child, s.pax.senior, s.pax.infant,
          t.departDate, t.departTime, t.pickupTime, t.pickupPlace, t.checkinDate, t.checkinTime, t.checkinPlace, t.note, s.pickupChoice],
        guard,
      ),
    );
  });
  let sort = 0;
  const itemIds: string[] = [];
  services.forEach((s, i) => {
    for (const it of s.items) {
      const itemId = crypto.randomUUID();
      itemIds.push(itemId);
      stmts.push(
        insertRow(
          db, "order_item", ITEM_COLS,
          [itemId, orderId, ids[i]!, it.catalogCode, it.paxCode, it.description, it.detail, it.quantity, it.unitPrice, it.catalogPrice, it.lineTotal, sort++, it.basePrice, it.seasonalRuleId, it.seasonalIncrease, it.pricePolicyId],
          guard,
        ),
      );
    }
  });
  return { stmts, ids, itemIds };
}

/** Dấu vết của chặng đang lưu (giữ `created_*` khi lưu nháp xoá–chèn lại cùng id) — theo id chặng. */
export type LegMeta = ReadonlyMap<string, { createdAt: string; createdBy: string | null }>;

/**
 * Một thao tác trên chặng của `PUT /trip` tương thích (ADR-0047 R2c, R4e) — `service.ts:keHoachChangTrip` lập, `updateTrip` ghi. `datGap` (ADR-0107, G11): dấu
 * MỚI của RIÊNG chặng này — route gắn `dauCho(giờ mới)` của `xetDatGapSua`; vắng / null = không dấu (dấu cũ của chặng đổi bị bỏ — I16).
 */
export type LegOp =
  /** `nhatKy` (G17): chữ dòng `order_leg_updated` khi ngày / giờ đón đổi (khuôn chặng, `keHoachChangTrip`; route nối đuôi đặt gấp) — vắng = không dòng chặng. */
  | { kind: "update"; legId: string; fields: LegFields; nhatKy?: string; datGap?: DauDatGapMoi | null }
  | { kind: "insert"; serviceId: string; leg: ChangHopLe; datGap?: DauDatGapMoi | null }
  | { kind: "close"; legId: string; reason: LyDoDongChang };

/** Giá trị ghi MỘT chặng (chặng mới sinh id mới; giữ `created_*` theo `meta` khi chèn lại cùng id). */
function legWriteOf(
  l: ChangHopLe, serviceId: string, orderId: string, staffId: string, at: string, meta: LegMeta = new Map(), datGap: DauGhi | null = null,
): LegWrite {
  const id = l.id ?? crypto.randomUUID();
  const m = meta.get(id);
  return {
    id, orderId, serviceId, direction: l.direction, pickupDate: l.pickupDate, pickupTime: l.pickupTime, pickupLocationId: l.pickupLocationId,
    pickupPlace: l.pickupPlace, dropoffLocationId: l.dropoffLocationId, dropoffPlace: l.dropoffPlace,
    // Ô phụ (0057): route đã GIẢI khoá vắng (lưu nháp: chép giá trị đang lưu; thêm chặng / chặng mới của `/trip`: NULL) — ở đây vắng = NULL.
    flightCode: l.flightCode ?? null, paxOverride: l.paxOverride ?? null,
    // Cam kết (0077): cùng khuôn — route đã giải khoá vắng; ở đây vắng = không cam kết.
    exclusiveVehicle: l.exclusiveVehicle ?? false, minVehicleSeats: l.minVehicleSeats ?? null,
    // Cuối khung đón (0115): chỉ từ thân đã kiểm (`kiemChang`); vắng = NULL ("Giờ khác").
    pickupSlotEnd: l.pickupSlotEnd ?? null,
    createdAt: m?.createdAt ?? at, createdBy: m ? m.createdBy : staffId, updatedAt: at, updatedBy: staffId, datGap,
  };
}

/**
 * Dấu đặt gấp CHÉP khi lưu lại đơn nháp (ADR-0049 Q1 = (a)): khoá `"<vị trí dịch vụ>|<vị trí chặng>"` → năm cột ĐỌC TỪ CSDL (`chepDatGapNhap`, dat-gap.ts).
 */
export type DatGapNhap = ReadonlyMap<string, DauChepNhap>;

/**
 * Giá trị ghi các chặng của mọi dịch vụ (id dịch vụ theo `serviceIds` của lần chèn này) VÀ dòng phí đưa đón của chúng: dòng phí dựng NGAY ở chỗ sinh id chặng
 * (`legWriteOf`) — `createOrder` sinh lại id mỗi lần thử, nên dòng phí luôn trỏ đúng id chặng của lần thử đó. `phi` theo khoá vị trí `"<dịch vụ>|<chặng>"`
 * (cùng khoá với `datGap`); thứ tự dòng phí bắt đầu từ `sortTu` (sau dòng dịch vụ).
 */
function legWrites(
  services: readonly ValidService[], serviceIds: readonly string[], orderId: string, staffId: string, at: string, meta: LegMeta = new Map(), datGap: DatGapNhap = new Map(),
  phi: PhiTheoChang = new Map(), sortTu = 0,
): { legs: LegWrite[]; phi: DongPhiGhi[] } {
  const dongPhi: DongPhiGhi[] = [];
  const legs = services.flatMap((s, i) => s.legs.map((l, j) => {
    const w = legWriteOf(l, serviceIds[i]!, orderId, staffId, at, meta, datGap.get(`${i}|${j}`) ?? null);
    const p = phi.get(`${i}|${j}`);
    if (p) dongPhi.push({ ...p, legId: w.id, id: crypto.randomUUID(), orderId, sortOrder: sortTu + dongPhi.length });
    return w;
  }));
  return { legs, phi: dongPhi };
}

/** Giá trị ghi danh sách hành khách của đơn NHÁP: mỗi người một dòng đầu chuỗi (`person_key` = id; giữ id gửi lại). */
function passengerWrites(passengers: readonly HanhKhachHopLe[], orderId: string, staffId: string, at: string): PassengerWrite[] {
  return passengers.map((p) => {
    const id = p.id ?? crypto.randomUUID();
    return { id, orderId, ten: p.fullName, birthYear: p.birthYear, paxCode: p.paxCode, previousId: null, personKey: id, at, by: staffId };
  });
}

/**
 * Tạo đơn + dịch vụ + dòng tiền + nhật ký trong một transaction. order_code được sinh NGAY TRONG câu INSERT
 * (mã lớn nhất của ngày + 1) nên việc đọc-rồi-ghi là một bước nguyên tử: D1 ghi tuần tự, nhiều người
 * tạo cùng lúc vẫn ra mã khác nhau. UNIQUE vẫn là lưới an toàn cuối; nếu đụng thì thử lại.
 * `alsoCreate` = các câu (chưa chạy) module KHÁC cần chạy cùng giao dịch, dựng theo id đơn và thời điểm của TỪNG lần thử — id đơn đổi mỗi lần thử nên phải là hàm,
 * không phải danh sách dựng sẵn. Dùng cho người phụ trách do người lập CHỌN lúc lập (`dispatch`, ADR-0030 S20-4 — đơn mới không bao giờ tự gắn người lập; không
 * chọn thì không có `alsoCreate`); `orders` không biết đó là gì, chỉ ghép sau câu INSERT đơn và dòng nhật ký `created`. MỘT mốc `at` cho cả lần thử: cùng giá
 * trị đi vào `orders.created_at`, dòng nhật ký `created` và `alsoCreate(id, at)` — đừng đọc đồng hồ lần thứ hai ở đây (hệ thống Thông báo so các mốc này).
 * `booker.before` đứng đầu batch (hồ sơ mới, nếu có, phải tồn tại trước khi đơn trỏ khoá ngoại tới).
 */
export async function createOrder(
  db: D1Database,
  staffId: string,
  /** `diemDen` (ADR-0253 Đ2.4): mã điểm đến route đã chốt (`diemDenChoLenh`) — chụp vào đơn. */
  /** `soKhaiCuaDoiTac` (ADR-0274): người lập giữ quyền Đối tác — chỉ để nhật ký gọi đúng tên số khai; vắng ⇒ như cũ. */
  order: ValidOrder & { diemDen: string; soKhaiCuaDoiTac?: boolean },
  alsoCreate?: (orderId: string, at: string) => D1PreparedStatement[],
  booker: BookerWrite = NO_BOOKER,
  /** Dấu «miễn danh sách khách» (ADR-0154 Đ3.1): route đã quyết lúc lập (tài khoản Đối tác thuần + công tắc BẬT); chụp một lần, trigger 0133 cấm đổi sau đó. */
  manifestExempt = false,
  /** Dấu «Khách của đối tác trả cho Công ty» (ADR-0178 Đ1 mục 2): route đọc công tắc MỘT lần khi người lập giữ quyền Đối tác (1 Bật / 0 Tắt); người khác NULL. Chụp một lần, trigger 0144 cấm đổi. */
  kenhThu: 0 | 1 | null = null,
  /** Phí đưa đón (Đợt C) route đã tính TRƯỚC lô (`tinhPhiNhap`) — `order.subtotal/total` đã gồm phí; dòng phí dựng theo id chặng của từng lần thử. */
  phi: PhiTheoChang = new Map(),
  /** Tư cách lúc lập (ADR-0213 Đ3.4): hồ sơ + loại liên kết, ghi trong CHÍNH câu chèn đơn; null = đơn văn phòng / đường «không tư cách». Dòng nhật ký `created` đứng SAU câu chèn
   * nên đọc được tổ chức qua `v_ord_order_acting` (Ruling R3). */
  tuCach: { partyId: string; loai: "CA_NHAN" | "MANAGER" | "MEMBER" } | null = null,
  /** ADR-0214 Đ2: mẩu nhật ký mức phí đưa đón người lập chọn (chiều, dịch vụ, mức, kiểu chọn — không tên khách); null = không có. Nối vào dòng `created`. */
  ghiChuPhi: string | null = null,
): Promise<string> {
  // ADR-0230 Đ2: «Trả lúc check-in» — route đã qua cổng (`traLucCheckinHopLe`); chọn ⇒ MỘT dòng bật trong cùng lô, không chọn ⇒ không dòng nào.
  const chonCheckin = order.traLucCheckin === true;
  const MAX_ATTEMPTS = 3;
  for (let attempt = 1; ; attempt++) {
    const now = new Date();
    const prefix = orderCodePrefix(now);
    const id = crypto.randomUUID();
    const at = now.toISOString();
    // ADR-0047: chặng + hành khách dựng TRONG vòng thử — id đơn và id dịch vụ mới đổi mỗi lần thử (Review Focus 2).
    const services = serviceInserts(db, id, order.services);
    const ghiChang = legWrites(order.services, services.ids, id, staffId, at, new Map(), new Map(), phi, services.itemIds.length);
    const legs = ghiChang.legs.map((l) => legInsert(db, l));
    // Dòng phí SAU chặng (khoá ngoại); lính gác = dòng tiền dịch vụ vừa chèn của lần thử này (có phí ⇒ có khách tính tiền ⇒ có dòng dịch vụ).
    const dongPhi = services.itemIds.length === 0 ? [] : ghiChang.phi.map((d) => feeItemInsert(db, d, services.itemIds[0]!));
    const passengers = passengerWrites(order.passengers ?? [], id, staffId, at).map((p) => passengerInsert(db, p));
    const paxNote = order.passengers === null ? null : moTaDanhSachNhap(order.passengers.length);
    try {
      await db.batch([
        ...booker.before,
        ...cauGacBenDatDaXoa(db, booker.partyId), // ADR-0238 Phần 2 (Task 6, ruling 4): bên đặt vừa vào Thùng rác ⇒ cả lô lui, 410 (không lặng lẽ ghi NULL)
        db
          .prepare(
            `INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, customer_email, customer_note,
               subtotal, discount, total, deposit_amount, deposit_method, remaining_amount, payment_note, created_at, updated_at, booker_party_id, manifest_exempt, declared_deposit, collect_on_behalf_amount, collect_on_behalf_reviewed, payment_term, company_collects_snapshot,
               acting_party_id, acting_link_kind, destination_code)
             SELECT ?, ? || printf('%04d', COALESCE((SELECT MAX(CAST(substr(order_code, length(?) + 1) AS INTEGER)) FROM orders WHERE order_code LIKE ?), 0) + 1),
               ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${BOOKER_VALUE}, ?, ?, ?, ?, ?, ?, ?, ?, ?`,
          )
          .bind(
            id, prefix, prefix, `${prefix}%`, staffId, order.customerName, order.customerPhone, order.customerEmail, order.customerNote,
            // Ba cột cọc cũ KHÔNG mang nghĩa nữa (ADR-0026 đ9): đơn mới ghi 0 / NULL / total — chỉ để thoả trigger 0007 (không ai đọc).
            order.subtotal, order.discount, order.total, 0, null, order.total, order.paymentNote, at, at,
            booker.partyId, manifestExempt ? 1 : 0, order.declaredDeposit ?? 0, order.nhoThuHo ?? 0, order.daXemThuHo ? 1 : 0, order.paymentTerm ?? "PREPAID", kenhThu, tuCach?.partyId ?? null, tuCach?.loai ?? null, order.diemDen,
          ),
        ...(chonCheckin ? [checkinInsert(db, id, at, staffId)] : []),
        ...services.stmts,
        ...legs,
        ...dongPhi,
        ...passengers,
        auditStatement(db, { orderId: id, staffId, action: "created", at, detail: joinDetail(summarizeDeviations(order.items), booker.note, paxNote, moTaLoiKhai(order.declaredDeposit, order.soKhaiCuaDoiTac ?? true), order.nhoThuHo ? moTaSuaTienKhach({ k: 0, x: 0 }, { k: 0, x: order.nhoThuHo }) : null, ghiChuPhi) }),
        ...(alsoCreate?.(id, at) ?? []),
      ]);
      return id;
    } catch (e) {
      if (!isCodeCollision(e) || attempt >= MAX_ATTEMPTS) throw e;
    }
  }
}

/**
 * Sửa đơn (chỉ khi còn `draft` VÀ `updated_at` còn khớp mốc client đã đọc). Trả false nếu UPDATE đầu không áp dụng (đơn đã đổi trạng thái
 * hoặc đã bị người khác sửa) — khi đó MỌI câu sau đều không chạy vì cùng mang `wonGuard`.
 * Thứ tự cố định vì khoá ngoại (ADR-0047 Review Focus 1): (`booker.before` — hồ sơ mới, nếu có) → UPDATE đơn → [nhật ký] → xoá dòng tiền → XOÁ CHẶNG
 * (trỏ dịch vụ) → xoá dịch vụ → thêm dịch vụ → thêm dòng tiền → THÊM CHẶNG → (chỉ khi thân có khoá `passengers`) xoá rồi thêm hành khách. Chặng và
 * hành khách của đơn NHÁP xoá–chèn lại (ngoại lệ có tên `XOA_CUNG_NHAP` — lệch có chủ ý hẹp của Hiến chương 5.5, chủ trả lời Q0 "Cách 1: chỉ giữ bản
 * cuối"); giữ id chặng/khách gửi lại, giữ `created_*` của chặng (`legMeta`). MỌI câu sau nhật ký mang lính gác.
 * Audit đứng ngay sau UPDATE (idiom `changes() > 0`). Giới hạn đã biết: hồ sơ mới trong `booker.before` không mang điều kiện thắng của khoá lạc quan,
 * nên khi UPDATE đơn thua (đơn đã đổi/đã bị người khác sửa) thì hồ sơ vừa tạo vẫn còn lại — một hồ sơ thừa hiếm gặp, chấp nhận được ở lát này.
 */
/**
 * Ba cột cọc cũ theo TỔNG MỚI của đơn nháp (ADR-0026 đ9, Q2 chủ 30/9): tổng mới < cọc cũ ⇒ cọc về 0 / NULL; luôn giữ `remaining_amount = total − deposit_amount` của
 * trigger 0007. NĂM tham số `?` = tổng mới. Một chỗ viết cho cả lưu nháp và tính lại tiền sau dòng phí (`cauTienNhapSauPhi`) — chỗ duy nhất được nhắc ba cột (NT-R9).
 */
const COC_CU_THEO_TONG = `deposit_amount = CASE WHEN ? < deposit_amount THEN 0 ELSE deposit_amount END,
           deposit_method = CASE WHEN ? < deposit_amount THEN NULL ELSE deposit_method END,
           remaining_amount = CASE WHEN ? < deposit_amount THEN ? ELSE ? - deposit_amount END`;

/**
 * Tính lại tạm tính / tổng của ĐƠN NHÁP sau khi lô sửa chặng đổi dòng phí đưa đón (Đợt C, Task 3). Hai số do route tính (Σ dòng dịch vụ đang lưu + phí; tổng qua
 * `effectiveMoney`); chỉ chạy khi câu khoá lạc quan đầu lô đã thắng (`wonGuard` của dòng nhật ký lô) và đơn còn nháp. KHÔNG đổi `updated_at`.
 */
export function cauTienNhapSauPhi(db: D1Database, orderId: string, auditId: string, tien: { subtotal: number; total: number }): D1PreparedStatement {
  const guard = wonGuard(auditId);
  const t = tien.total;
  return db
    .prepare(`UPDATE orders SET subtotal = ?, total = ?,
           ${COC_CU_THEO_TONG}
         WHERE id = ? AND status = 'draft' AND ${guard.sql}`)
    .bind(tien.subtotal, t, t, t, t, t, t, orderId, ...guard.binds);
}

/**
 * Tạm tính / tổng của ĐƠN NHÁP theo phí tính lại LÚC XÁC NHẬN (Đợt C, Task 4): đứng TRONG lô xác nhận, TRƯỚC câu đổi trạng thái (trigger 0081 khoá cột tiền khi đơn hết nháp).
 * Gác = đúng điều kiện khoá của câu xác nhận (`status = 'draft' AND updated_at = ?` — cùng mốc `prevUpdatedAt`); KHÔNG đổi `updated_at` (câu xác nhận gác bằng chính mốc đó).
 * Câu xác nhận thua ⇒ câu chốt cuối lô làm cả lô lui, nên câu này không bao giờ để lại tiền nửa vời. Ba cột cọc cũ theo tổng mới qua `COC_CU_THEO_TONG` (NT-R9).
 */
export function cauTienXacNhanPhi(db: D1Database, orderId: string, prevUpdatedAt: string, tien: { subtotal: number; total: number }): D1PreparedStatement {
  const t = tien.total;
  return db
    .prepare(`UPDATE orders SET subtotal = ?, total = ?,
           ${COC_CU_THEO_TONG}
         WHERE id = ? AND status = 'draft' AND updated_at = ?`)
    .bind(tien.subtotal, t, t, t, t, t, t, orderId, prevUpdatedAt);
}

export async function updateDraftOrder(
  db: D1Database,
  id: string,
  staffId: string,
  /** `diemDen` (ADR-0253 Đ2.4): null = GIỮ điểm đến đang lưu; mã = nháp đổi điểm đến (route đã kiểm có thật, đang bật; trigger khoá ngoài nháp). */
  order: ValidOrder & { expectedUpdatedAt: string; diemDen: string | null },
  booker: BookerWrite = NO_BOOKER,
  legMeta: LegMeta = new Map(),
  datGapNhap: DatGapNhap = new Map(),
  /** Q2 (ADR-0026 đ9): câu thêm vào nhật ký `updated` khi lưu nháp đưa cọc cũ về 0 (route tính từ `cocCuNhap`). */
  ghiChuThem: string | null = null,
  /** ADR-0142: ý định mời Bán hàng. Vắng ⇒ GIỮ cột `sales_invitee_party_id`; có ⇒ ghi (`partyId` null = xoá) NGAY trong câu UPDATE chính, nên thắng/thua cùng khoá lạc quan với phần còn lại của lần lưu. */
  nguoiMoi?: { partyId: string | null },
  /** Phí đưa đón (Đợt C) route đã tính TRƯỚC lô — `order.subtotal/total` đã gồm phí. Dòng phí cũ đi cùng câu xoá mọi dòng tiền; dòng mới chèn SAU chặng. */
  phi: PhiTheoChang = new Map(),
): Promise<boolean> {
  const at = nextStamp(order.expectedUpdatedAt);
  const auditId = crypto.randomUUID();
  const guard = wonGuard(auditId);
  const services = serviceInserts(db, id, order.services, guard);
  const ghiChang = legWrites(order.services, services.ids, id, staffId, at, legMeta, datGapNhap, phi, services.itemIds.length);
  // Lính gác của dòng phí = dòng tiền dịch vụ id MỚI vừa chèn trong lô (chỉ có khi lô thắng — câu chèn dịch vụ mang wonGuard), không đọc audit_log ở câu mới.
  const dongPhi = services.itemIds.length === 0 ? [] : ghiChang.phi.map((d) => feeItemInsert(db, d, services.itemIds[0]!));
  const paxNote = order.passengers === null ? null : moTaDanhSachNhap(order.passengers.length);
  // ADR-0230 Đ2: «Trả lúc check-in» — CHỈ THÊM (không thuộc XOA_CUNG_NHAP): khoá vắng (`null`, thân cũ) ⇒ giữ; có ⇒ chèn dòng mới khi khác dòng hiệu lực. Câu đứng NGAY TRƯỚC câu
  // UPDATE đơn, cùng điều kiện khoá lạc quan (`checkinInsertIfDraft`) — chỉ số câu UPDATE trong kết quả lô dời theo.
  // ADR-0238 Phần 2 (Task 6, ruling 4): câu gác «bên đặt đã vào Thùng rác» đứng trước câu UPDATE (BOOKER_VALUE sẽ ra NULL) ⇒ cả lô lui, 410 — không lặng lẽ mất bên đặt.
  const truocUpdate = [...booker.before, ...cauGacBenDatDaXoa(db, booker.partyId), ...(order.traLucCheckin === null ? [] : [checkinInsertIfDraft(db, id, order.traLucCheckin, at, staffId, order.expectedUpdatedAt)])];
  const results = await db.batch([
    ...truocUpdate,
    db
      .prepare(
        // Ba cột cọc cũ (ADR-0026 đ9): GIỮ cột cọc của nháp cũ, chỉ tính lại phần dư để thoả trigger 0007; Q2 (chủ 30/9 "Đưa cọc cũ về 0, ghi nhật ký"):
        // CHỈ khi tổng mới < cọc cũ thì đưa cọc về 0 / NULL (số tiền không mất — đã là khoản thu "chưa rõ" trong sổ). Vế phải của SET đọc giá trị CŨ của dòng.
        `UPDATE orders SET customer_name = ?, customer_phone = ?, customer_email = ?, customer_note = ?,
           subtotal = ?, discount = ?, total = ?,
           ${COC_CU_THEO_TONG},
           payment_note = ?, declared_deposit = COALESCE(?, declared_deposit), collect_on_behalf_amount = COALESCE(?, collect_on_behalf_amount), collect_on_behalf_reviewed = COALESCE(?, collect_on_behalf_reviewed), payment_term = COALESCE(?, payment_term),
           booker_party_id = ${BOOKER_VALUE}, updated_at = ?,
           sales_invitee_party_id = CASE WHEN ? = 1 THEN ? ELSE sales_invitee_party_id END,
           destination_code = COALESCE(?, destination_code)
         WHERE id = ? AND status = 'draft' AND updated_at = ?`,
      )
      .bind(
        order.customerName, order.customerPhone, order.customerEmail, order.customerNote,
        order.subtotal, order.discount, order.total, order.total, order.total, order.total, order.total, order.total, order.paymentNote, order.declaredDeposit, order.nhoThuHo, order.daXemThuHo == null ? null : order.daXemThuHo ? 1 : 0, order.paymentTerm,
        booker.partyId, at, nguoiMoi ? 1 : 0, nguoiMoi?.partyId ?? null, order.diemDen, id, order.expectedUpdatedAt,
      ),
    auditStatement(db, { id: auditId, orderId: id, staffId, action: "updated", at, detail: joinDetail(summarizeDeviations(order.items), booker.note, paxNote, ghiChuThem) }, "changes() > 0"),
    db.prepare(`DELETE FROM order_item WHERE order_id = ? AND ${guard.sql}`).bind(id, ...guard.binds),
    legDeleteDraft(db, id, auditId),
    db.prepare(`DELETE FROM order_service WHERE order_id = ? AND ${guard.sql}`).bind(id, ...guard.binds),
    ...services.stmts,
    ...ghiChang.legs.map((l) => legInsertGuarded(db, l, auditId)),
    ...dongPhi,
    ...(order.passengers === null
      ? []
      : [passengerDeleteDraft(db, id, auditId), ...passengerWrites(order.passengers, id, staffId, at).map((p) => passengerInsertGuarded(db, p, auditId))]),
  ]);
  return (results[truocUpdate.length]!.meta.changes ?? 0) > 0;
}

/** ADR-0159: phần «câu khoản thu đặt cọc» của lô xác nhận — gốc lắp ráp tiêm hàm dựng (`orders` không đọc, không ghi `bil_*`). Nơi gọi chỉ lấy từ `cocChoXacNhan` (bài src/dat-coc-noi-goi.test.ts). */
export type KemCoc = (i: { at: string; auditId: string }) => D1PreparedStatement[];
/** Chỉ bài kiểm và lời khai 0 (`cocChoXacNhan`) dùng. */
export const KHONG_COC: KemCoc = () => [];
// ADR-0168: `KemTraSau` (câu gác phiên bản + hạn trả của đơn Trả sau) ở ./tra-sau-cong — import kiểu để chữ ký `soanXacNhan` / `confirmOrder` buộc nơi gọi truyền.
/** ADR-0274: tên số khai theo người lập (`nhanSoKhai`); `cuaDoiTac` vắng ⇒ như cũ (đối tác). */
const moTaLoiKhai = (n: number | null, cuaDoiTac = true): string | null => (n !== null && n > 0 ? `khai ${nhanSoKhai(cuaDoiTac).replace(/^K/, "k")} ${n.toLocaleString("vi-VN")} ₫` : null);

/**
 * Xác nhận đơn: điều kiện "có dịch vụ, mọi dịch vụ có ngày khởi hành trong [hôm nay, +365 ngày] và ≥ 1 khách" nằm TRONG câu UPDATE
 * (không đọc-rồi-ghi ở route) nên người khác lưu nháp xoá ngày ngay trước đó cũng không thể tạo ra đơn xác nhận thiếu chuyến.
 * Trigger `orders_confirm_requires_trip` (0008) là lưới thứ hai cho phần không đổi của luật. Trả false nếu điều kiện không còn đúng.
 * `prevUpdatedAt` là mốc `updated_at` route đọc lúc kiểm quyền: mốc mới đi qua `nextStamp` nên luôn lớn hơn nó (như `updateDraftOrder`/`updateTrip`),
 * để client còn giữ mốc cũ không lọt qua khoá lạc quan của `PUT /trip` dù xác nhận rơi vào cùng mili-giây với một lần ghi khác.
 * Task 4b: `prevUpdatedAt` cũng là KHOÁ của câu xác nhận (`updated_at = ?`): đơn đổi sau lúc route đọc ⇒ false, không ghi gì (bản chụp mức dựng từ dữ liệu cũ không lọt).
 * ADR-0047 Ruling R4c: câu ĐẦU lô điền ngày đón = ngày đi cho chặng mở còn trống ngày (trigger `orders_confirm_requires_leg_date` xét lúc đổi trạng thái)
 * — nên câu UPDATE đổi trạng thái nay là `results[1]`. Không thêm lý do "chưa đủ chuyến" mới cho người dùng (`confirmGaps` không đổi).
 * `alsoConfirm(at)` (Sổ đại lý đợt 1, ADR-0077 điều 8): các câu kèm do route dựng, dùng đúng mốc `at` của lô.
 */
export async function confirmOrder(
  db: D1Database, id: string, staffId: string, today: string, prevUpdatedAt: string, nguongMoc: string, detail: string | undefined,
  alsoConfirm: ((at: string) => D1PreparedStatement[]) | undefined, coc: KemCoc, traSau: KemTraSau, phiDon: KemPhiDon, phiSo: CauPhiSo, mocSoLuongA: string | null, dauSoDuKien: 0 | 1 | null = null,
): Promise<boolean> {
  const xn = soanXacNhan(db, id, staffId, today, prevUpdatedAt, nguongMoc, detail, alsoConfirm, coc, traSau, phiDon, phiSo, mocSoLuongA, dauSoDuKien);
  return daXacNhan(await db.batch(xn.cau), xn.chiSoXacNhan);
}

/**
 * Đợt C, Task 4: câu phí đưa đón của lô xác nhận, dựng theo mốc `prevUpdatedAt` mà câu xác nhận gác (xoá dòng phí cũ → chèn dòng phí tính lại → tạm tính / tổng mới). Nơi gọi
 * lấy từ `kiemCongXacNhan` (`cong.phiDon.cauLenh`, dựng ở `chuanBiPhiDonXacNhan` — service.ts). Đơn phí chưa áp và không dòng phí cũ ⇒ trả mảng rỗng (lô y như trước Đợt C).
 */
export type KemPhiDon = (prevUpdatedAt: string) => D1PreparedStatement[];

/**
 * SOẠN (chưa chạy) lô xác nhận của `confirmOrder` — Task 3.2b: MỘT nguồn cho ba nơi gọi (`POST /status`, `quyet-dinh` Còn vé, `gui-don` nhánh B).
 * `cau` = [câu phí đưa đón `phiDon(prevUpdatedAt)` — Đợt C, có thể rỗng] → [điền ngày đón] → [đổi trạng thái, KHOÁ `updated_at = prevUpdatedAt`] → [nhật ký `confirmed`
 * `changes() > 0`] → [câu kèm `alsoConfirm(at)` = bản chụp mức hoa hồng của đơn, dùng đúng mốc `at` của lô] → [câu khoản thu đặt cọc `coc` — ADR-0159: BẮT BUỘC theo kiểu, gác
 * bằng id nhật ký `confirmed` của CHÍNH lô] → [câu gác Trả sau] → [câu CHỐT phí, chỉ khi có câu phí]. Câu phí PHẢI đứng trước câu đổi trạng thái (trigger 0081 cấm chèn dòng
 * tiền khi đơn hết nháp), nên chỉ số câu đổi trạng thái KHÔNG cố định: đọc `chiSoXacNhan` (`daXacNhan(kq, chiSoXacNhan)`; nơi gọi nối thêm câu ở ĐẦU lô thì cộng độ dài phần đó).
 * Câu chốt đứng CUỐI (không ngay sau câu đổi trạng thái) vì câu chèn bị trigger bỏ qua để lại `changes() = 0` — chen giữa sẽ làm mất nhật ký `confirmed` và bản chụp; ở bất kỳ
 * vị trí nào sau câu đổi trạng thái nó đều làm cả lô lui khi câu đó thua. Nơi gọi muốn nối thêm câu (ví dụ khép yêu cầu xác nhận) nối SAU mảng này; câu nối thêm không được
 * dựa vào `changes()` của câu đứng trước nó trong mảng này.
 * Chạy MỘT `db.batch` rồi hỏi `daXacNhan(kq, chiSoXacNhan)`. Lô có câu chốt mà câu xác nhận thua ⇒ `db.batch` NÉM `transfer_fee_confirm_lost` (`laThuaChotPhiDon` ở
 * xac-nhan-chung.ts) — nơi gọi coi như lô thua. Bản chụp mức đi trong `alsoConfirm` — bỏ sót thì hoa hồng của đơn không được chụp (lỗi tiền âm thầm).
 */
export function soanXacNhan(
  db: D1Database, id: string, staffId: string, today: string, prevUpdatedAt: string, nguongMoc: string, detail: string | undefined,
  alsoConfirm: ((at: string) => D1PreparedStatement[]) | undefined, coc: KemCoc, traSau: KemTraSau, phiDon: KemPhiDon,
  /** ADR-0251 Q2.2: BẮT BUỘC — câu dòng «Phí đưa đón» trên sổ, chỉ lấy từ `phiSoChoLenh` (xac-nhan-chung.ts; bài src/phi-don-so-noi-goi.test.ts). */
  phiSo: CauPhiSo,
  /** ADR-0283 Đ1: BẮT BUỘC — mốc bắt đầu luật sổ mới, chỉ lấy từ `mocSoLuongAChoLenh` (xac-nhan-chung.ts), đọc MỘT lần mỗi lệnh; null = không có mốc ⇒ dấu 0. */
  mocSoLuongA: string | null,
  /** ADR-0283 Đ2: BẮT BUỘC — dấu luật sổ mà lệnh đã dùng để quyết có sinh khoản thu của số khai không (`dauSoDuKienCuaLenh`); câu xác nhận tự tính lại, khác thì thua. null = bài kiểm. */
  dauSoDuKien: 0 | 1 | null,
  opts?: { auditId?: string; yeuCauId?: string; chanChuaGio?: boolean },
): { at: string; cau: D1PreparedStatement[]; auditId: string; chiSoXacNhan: number } {
  const at = nextStamp(prevUpdatedAt);
  const { from, to } = confirmWindow(today);
  // ADR-0049 D2 (I15): câu xác nhận ở tệp nửa nghiêm (`order_confirm`), thêm vế mốc tối thiểu lúc đặt — ngưỡng chuỗi do route tính bằng `nguongMocVn`.
  // `opts.auditId`: id dòng nhật ký `confirmed` do nơi gọi chọn trước, để câu khép yêu cầu (`_guarded`) hỏi «dòng này đã ghi» (Task 3.3 — khuôn `wonGuard`).
  const auditId = opts?.auditId ?? crypto.randomUUID();
  const cauPhi = phiDon(prevUpdatedAt);
  return {
    at,
    auditId,
    chiSoXacNhan: cauPhi.length + 1,
    cau: [
      ...cauPhi,
      legFillDateOnConfirm(db, id, at),
      orderConfirm(db, id, at, from, to, nguongMoc, prevUpdatedAt, opts?.yeuCauId ?? null, opts?.chanChuaGio ?? true, mocSoLuongA ?? null, dauSoDuKien), // ADR-0227: mặc định Bật (nơi gọi quên truyền vẫn an toàn)
      auditStatement(db, { id: auditId, orderId: id, staffId, action: "confirmed", at, detail }, "changes() > 0"),
      // Câu kèm (bản chụp thương mại — ADR-0077) đứng SAU nhật ký confirmed: chuỗi changes() > 0 nối từ UPDATE orders → nhật ký → từng câu chụp.
      ...(alsoConfirm?.(at) ?? []),
      // ADR-0159 Đ1 mục 3: đứng CUỐI phần soạn nên chỉ số câu đổi trạng thái không đổi; `auditId` là lính gác — thua khoá hoặc mốc thì không có dòng nhật ký, không có khoản thu.
      ...coc({ at, auditId }),
      // ADR-0168 Đ2 mục 3, 4, 7: đơn Trả sau — câu gác phiên bản của bên đặt (sai phiên bản ⇒ trigger huỷ CẢ lô) và ghi hạn trả; đơn Trả trước: không câu nào. Cũng đứng cuối để chỉ số câu đổi trạng thái không đổi.
      ...traSau({ at, auditId }),
      // ADR-0251 Q2.1: dòng phí bên đặt nợ Công ty — gác bằng id nhật ký `confirmed` của chính lô (phiếu chỉ chèn khi dòng đó đã ghi); đứng cuối nên chỉ số câu đổi trạng thái không đổi.
      ...phiSo({ at, auditId }),
      // Đợt C, Task 4: câu CHỐT — chỉ khi lô có câu phí (đơn phí chưa áp chạy y như trước). Đứng CUỐI: xem chú thích hàm.
      // ADR-0283 Đ2: có mốc luật sổ mới thì cũng chốt — vế «dấu dự kiến = dấu ghi» làm câu xác nhận thua SAU khi lô đã ghi câu khác (đổi ngày, giờ của Còn vé); thiếu câu chốt, các câu đó ở lại.
      ...(cauPhi.length > 0 || (mocSoLuongA ?? null) !== null ? [chotLoPhiDon(db, id)] : []),
    ],
  };
}
/** Lô xác nhận (do `soanXacNhan` soạn) đã thắng ⇔ câu đổi trạng thái (chỉ số `chiSoXacNhan` của `soanXacNhan`, cộng phần nơi gọi nối ở đầu lô) đổi một dòng. */
export const daXacNhan = (kq: readonly D1Result[], chiSoXacNhan: number): boolean => (kq[chiSoXacNhan]?.meta.changes ?? 0) > 0;

/**
 * SOẠN (chưa chạy) lô huỷ đơn — cho điểm gọi nối máy đồng bộ chuyến (ADR-0104 Đ2, điểm gọi 1 và 2): `auditId` = id dòng nhật ký của câu cổng
 * đơn (sinh trước — câu cổng chuyến hỏi "dòng này đã có"), `cau` = [câu gác Trả sau của cổng, nếu có] → [dòng lý do] → [đổi trạng thái] → [nhật ký changes() > 0]. Chạy MỘT
 * `db.batch` với phần câu đơn ĐỨNG ĐẦU rồi đọc thắng bằng `thang(kq)` (biết chỗ câu đổi trạng thái; chỉ số không đổi khi nối khúc chuyến phía sau).
 * Câu gác ĐỨNG ĐẦU, không đứng sau nhật ký: câu nối sau (sự kiện ABORT của dispatch, `changes() > 0`) đọc số dòng của câu NGAY TRƯỚC — câu gác luôn đổi một dòng nên sẽ làm
 * sự kiện ghi cả khi huỷ thua. Hệ quả có chủ ý: huỷ thua khoá lạc quan vẫn tăng phiên bản bên đặt (lệnh Trả sau cùng lúc phải bấm lại).
 * Huỷ có điều kiện `status = from` VÀ `updated_at = prevUpdatedAt` (khoá lạc quan T1d: kể cả khi người kia chỉ đổi `updated_at` — vd `PUT /trip` chen giữa); thua thì không đổi gì,
 * không nhật ký, không dòng lý do. `lyDo` BẮT BUỘC (ADR-0089 đ8). `opts`: đường huỷ hẹp của FIELD (ADR-0014 điều 11) ghi hành động nhật ký riêng.
 * `qua` BẮT BUỘC (kế hoạch 2026-11-05 Task 2): chỉ `congHuyTraSau` tạo được — quên cổng Trả sau thì typecheck đỏ (chặn nhầm, không chặn ép kiểu `as` cố ý).
 */
export function soanHuyDon(
  db: D1Database, id: string, staffId: string, from: OrderStatus, prevUpdatedAt: string, lyDo: LyDoHuy, qua: QuaCongHuy,
  /** ADR-0251 Q2.1: BẮT BUỘC — dòng bù phí đưa đón về 0, chỉ lấy từ `phiSoChoLenh`. Câu cuối của nó có changes() = 1 ⟺ huỷ thắng (gác bằng nhật ký), nên câu chuyến nối sau không gãy. */
  phiSo: CauPhiSo,
  opts?: { action?: AuditAction; detail?: string },
): { auditId: string; cau: D1PreparedStatement[]; thang: (kq: readonly D1Result[]) => boolean } {
  const at = nextStamp(prevUpdatedAt);
  const auditId = crypto.randomUUID();
  const gac = qua.kem(at);
  // ADR-0089 đ8 (H-C6): lô huỷ = [dòng lý do (cùng điều kiện khoá lạc quan)] → [đổi trạng thái] → [nhật ký changes() > 0] — câu SQL ở tệp nửa nghiêm.
  // Nhật ký ghi NHÃN lý do (không mã thô); "Khác" ghi chính ghi chú đã kiểm (khuôn HDV — ADR-0030 điều 2).
  const nhan = lyDo.ma === "OTHER" ? `${lyDo.ghiChu} (${nhanNhomHuy(lyDo.nhom)})` : `${nhanLyDoHuy(lyDo.ma)} (${nhanNhomHuy(lyDo.nhom)})`;
  const huy = cauHuyCoLyDo(db, { orderId: id, staffId, from, prevUpdatedAt, at, homNay: vnToday(new Date()), lyDo });
  const iDoiTrangThai = gac.length + huy.length - 1; // câu đổi trạng thái là phần tử cuối của `cauHuyCoLyDo` (nháp có thêm câu khép dòng chờ người quản lý đứng trước nó)
  return {
    auditId,
    cau: [
      ...gac,
      ...huy,
      auditStatement(db, { id: auditId, orderId: id, staffId, action: opts?.action ?? "cancelled", at, detail: opts?.detail ?? nhan }, "changes() > 0"),
      ...phiSo({ at, auditId }),
    ],
    // Lô huỷ đã thắng ⇔ câu đổi trạng thái (sau câu gác, dòng lý do và — nháp — câu khép dòng chờ) đổi một dòng.
    thang: (kq) => (kq[iDoiTrangThai]?.meta.changes ?? 0) > 0,
  };
}

interface LatestAdjustment {
  id: string;
  seq: number;
  after: { serviceId: string; pax: PaxCounts }[];
}

/**
 * Dòng điều chỉnh gần nhất của đơn (seq lớn nhất) — null nếu chưa có lần sửa nào (ADR-0014 điều 6, Phase B). `after` đi qua
 * `money-adjustment.ts:parseAdjustmentAfter` (MỘT hàm phân tích duy nhất, dùng chung với `getLatestAdjustments` — sửa Lỗi 1/2 kiểm độc lập Đợt E
 * vòng 2): trước bản sửa này hàm ở đây gọi thẳng `JSON.parse` không bắt lỗi, không kiểm dạng — `after_json` hỏng (không phải JSON, phần tử không
 * phải object…) làm CẢ trang chi tiết đơn NÀY ném lỗi 500 (bao gồm cả route ghi `editMoneyAsHandler` dùng chung hàm này, khiến đơn hỏng không sửa
 * tiếp được bằng thao tác bình thường). Giờ dữ liệu hỏng chỉ khiến `after` rơi về mảng rỗng (= coi như đơn CHƯA có điều chỉnh, hiện số đã lưu).
 */
export async function getLatestAdjustment(db: D1Database, orderId: string): Promise<LatestAdjustment | null> {
  const row = await db
    .prepare("SELECT id, seq, after_json FROM order_money_adjustment WHERE order_id = ? ORDER BY seq DESC LIMIT 1")
    .bind(orderId)
    .first<{ id: string; seq: number; after_json: string }>();
  return row ? { id: row.id, seq: row.seq, after: parseAdjustmentAfter(row.after_json) } : null;
}

export interface LatestAdjustmentOverlay {
  /** Số khách MỚI của từng dịch vụ từ danh mục — xem `applyAdjustedPax`. */
  after: { serviceId: string; pax: PaxCounts }[];
}

/**
 * Số khách (`after`) của dòng điều chỉnh GẦN NHẤT cho MỖI đơn trong `orderIds` (một lời gọi, không phải N truy vấn) — dùng cho `listOrders`/
 * `getDashboard` overlay số khách ở trang danh sách/Trang chủ, cùng ý với `getLatestAdjustment` (dùng cho trang chi tiết MỘT đơn) nhưng gọn hơn
 * cho nhiều đơn cùng lúc. Đơn CÓ mặt trong kết quả trả về (dù `after` rỗng) = đơn ĐÃ có ít nhất một dòng điều chỉnh — `computeEffectiveMoney` dùng
 * chính sự có-mặt này để quyết định có cần tính lại tiền hay dùng thẳng cột gốc của `orders`. Đơn KHÔNG có trong kết quả = chưa có điều chỉnh nào.
 * Đợt E task 7: KHÔNG còn đọc/trả `subtotal_after` ở đây nữa — cột đó, ở nơi GHI (`orders/index.ts:editMoneyAsHandler`), TỪNG bị tính thiếu cho
 * đơn có dịch vụ nhập tay (chỉ cộng dịch vụ TỪ DANH MỤC); sửa nơi ghi chỉ chữa được đơn TỪ NAY, bảng CHỈ-THÊM nên đơn CŨ đã lưu thiếu không sửa lại
 * được. Tiền hiệu lực giờ LUÔN tính lại từ order_service/order_item GỐC qua `computeEffectiveMoney`/`money-adjustment.ts:effectiveSubtotal` — nguồn
 * DUY NHẤT, dùng chung với trang chi tiết đơn — nên đơn CŨ đã lưu sai cũng tự động hiện ĐÚNG ở đây, không phụ thuộc giá trị đã lưu sai đó nữa.
 * `after_json` hỏng/không đọc được cho một dòng: `money-adjustment.ts:parseAdjustmentAfter` (MỘT hàm phân tích duy nhất, dùng chung với
 * `getLatestAdjustment` ở trên — sửa Lỗi 1/2 kiểm độc lập Đợt E vòng 2) rơi về `after: []` (= không ghi đè số khách của đơn đó, `applyAdjustedPax`
 * giữ nguyên số gốc, và `effectiveSubtotal` cũng lùi mỗi dịch vụ về "own" đã lưu) thay vì làm vỡ cả trang. Trước bản sửa Lỗi 2, một phần tử KHÔNG
 * PHẢI object (vd `null`) lọt qua `Array.isArray` rồi làm nơi gọi (`applyAdjustedPax`) ném `TypeError` khi truy cập `.serviceId` — sập MỌI request
 * `/api/orders`/dashboard cho MỌI nhân viên, không riêng đơn có dòng hỏng.
 */
export async function getLatestAdjustments(db: D1Database, orderIds: readonly string[]): Promise<Map<string, LatestAdjustmentOverlay>> {
  if (orderIds.length === 0) return new Map();
  // `json_each(?1)` (mẫu đã dùng ở `toSummaryDtos`/dispatch/repository.ts) thay vì một `?` cho mỗi id: D1 giới hạn số tham số ràng buộc mỗi câu
  // (tài liệu Cloudflare) — `listOrders` trước đây an toàn vì trang tối đa 100 đơn, nhưng `getDashboard` gọi hàm này với TOÀN BỘ đơn confirmed/tuần,
  // số lượng không có trần cố định, nên câu SQL phải TĨNH (một tham số) dù số id đổi.
  const { results } = await db
    .prepare(
      `SELECT a.order_id, a.after_json FROM order_money_adjustment a
       WHERE a.order_id IN (SELECT value FROM json_each(?1)) AND a.seq = (SELECT MAX(seq) FROM order_money_adjustment b WHERE b.order_id = a.order_id)`,
    )
    .bind(JSON.stringify(orderIds))
    .all<{ order_id: string; after_json: string }>();
  return new Map(results.map((r) => [r.order_id, { after: parseAdjustmentAfter(r.after_json) }] as const));
}

interface SubtotalServiceRow {
  order_id: string;
  id: string;
  catalog_code: string | null;
  name: string;
  unit: string;
}
interface SubtotalItemRow {
  order_id: string;
  /** Loại dòng (0169); vắng = dòng cũ trước khi đọc cột này (coi như dịch vụ). Dòng phí đưa đón bị bỏ qua. */
  line_kind?: "SERVICE" | "TRANSFER_FEE";
  service_id: string | null;
  pax_code: PaxCode | null;
  catalog_price: number | null;
  unit_price: number;
  line_total: number;
}

/**
 * Ghép dòng `order_service`/`order_item` THÔ (kết quả SQL) thành `SubtotalServiceInput[]` theo từng đơn — THUẦN, không I/O (test được không cần
 * D1 thật, xem `repository.test.ts`). CÙNG quy tắc "dòng `order_item.service_id IS NULL` bị BỎ QUA" như `groupItems()` (dùng cho `findOrder` —
 * đường trang chi tiết đơn): đơn cũ trước migration 0008 có thể còn dòng tiền chưa gắn dịch vụ; `findOrder` bỏ qua các dòng đó khi dựng DTO, nên
 * đường ĐÂY (danh sách/Trang chủ, qua `getServicesForSubtotal`) phải bỏ qua Y HỆT — khác đi thì hai bề mặt lại tính "own" lệch nhau cho ĐÚNG loại
 * đơn cũ vừa sửa lỗi này, tái phát ngay trong chính bản vá.
 */
export function buildSubtotalServices(serviceRows: readonly SubtotalServiceRow[], itemRows: readonly SubtotalItemRow[]): Map<string, SubtotalServiceInput[]> {
  const itemsByService = new Map<string, SubtotalServiceInput["items"]>();
  for (const i of itemRows) {
    if (i.line_kind !== undefined && i.line_kind !== "SERVICE") continue; // dòng phí đưa đón (0169) — cùng luật với groupItems() (Ruling R3)
    if (!i.service_id) continue; // sau migration 0008 mọi dòng đều có dịch vụ — xem groupItems() ở trên (findOrder).
    const entry = { paxCode: i.pax_code, catalogPrice: i.catalog_price, unitPrice: i.unit_price, lineTotal: i.line_total };
    const list = itemsByService.get(i.service_id);
    if (list) list.push(entry);
    else itemsByService.set(i.service_id, [entry]);
  }
  const out = new Map<string, SubtotalServiceInput[]>();
  for (const s of serviceRows) {
    const list = out.get(s.order_id) ?? [];
    list.push({ id: s.id, catalogCode: s.catalog_code, name: s.name, unit: s.unit, items: itemsByService.get(s.id) ?? [] });
    out.set(s.order_id, list);
  }
  return out;
}

/**
 * `order_service`/`order_item` GỐC (đã đóng băng) của NHIỀU đơn — đủ để `money-adjustment.ts:effectiveSubtotal` tính lại tiền hiệu lực. CHỈ gọi
 * cho đơn THẬT SỰ có điều chỉnh (`orderIds` = khoá của `getLatestAdjustments`) — đơn không có điều chỉnh dùng thẳng cột `orders.total`/
 * `remaining_amount` gốc, không cần đọc gì thêm (xem `computeEffectiveMoney`). HAI câu TUẦN TỰ (không `db.batch()`): hàm này được gọi từ
 * `getDashboard` (chỉ đọc) trong bộ kiểm `dashboard.test.ts` dùng D1 giả KHÔNG có `batch()` (chỉ có `prepare().bind().first()/.all()`, xem chú
 * thích `fakeD1` ở đó) — hai lời gọi độc lập, không cần một giao dịch (đều là SELECT, không ràng buộc lẫn nhau).
 */
export async function getServicesForSubtotal(db: D1Database, orderIds: readonly string[]): Promise<Map<string, SubtotalServiceInput[]>> {
  if (orderIds.length === 0) return new Map();
  const ids = JSON.stringify(orderIds);
  const serviceRows = (
    await db
      .prepare(`SELECT order_id, id, catalog_code, name, unit FROM order_service WHERE order_id IN (SELECT value FROM json_each(?1)) ORDER BY order_id, sort_order`)
      .bind(ids)
      .all<SubtotalServiceRow>()
  ).results;
  const itemRows = (
    await db.prepare(`SELECT order_id, line_kind, service_id, pax_code, catalog_price, unit_price, line_total FROM order_item WHERE order_id IN (SELECT value FROM json_each(?1))`).bind(ids).all<SubtotalItemRow>()
  ).results;
  return buildSubtotalServices(serviceRows, itemRows);
}

/**
 * Dòng phí đưa đón ĐÃ LƯU (đã đóng băng) của NHIỀU đơn, theo đơn — phần còn lại của tiền hiệu lực bên cạnh `getServicesForSubtotal` (Đợt C, Task 5). Câu ở tệp nửa nghiêm
 * (`dongPhiTienNhieuDon`, chang-hanh-khach-repo.ts). Đơn không dòng phí: không có trong Map.
 */
export async function getPhiChoHieuLuc(db: D1Database, orderIds: readonly string[]): Promise<Map<string, DongPhiTien[]>> {
  const out = new Map<string, DongPhiTien[]>();
  for (const r of await dongPhiTienNhieuDon(db, orderIds)) {
    const d: DongPhiTien = { serviceId: r.order_service_id, kind: r.fee_kind, returnPax: r.fee_return_pax, quantity: r.quantity, unitPrice: r.unit_price, lineTotal: r.line_total };
    out.set(r.order_id, [...(out.get(r.order_id) ?? []), d]);
  }
  return out;
}

/** Cột gốc của `orders` cần để tính tiền hiệu lực khi đơn KHÔNG có điều chỉnh (dùng thẳng) hoặc CÓ điều chỉnh (nền cho `effectiveSubtotal`). */
export interface OrderMoneyBase {
  id: string;
  discount: number;
  total: number;
  /** ADR-0251: phí đưa đón do bên đặt trả (`OrderDto.phiBenDatTra`) — phần phí hiệu lực KHÔNG vào phải thu của khách. */
  phiBenDatTra: boolean;
}

/**
 * Tiền HIỆU LỰC cho NHIỀU đơn cùng lúc — NGUỒN DUY NHẤT dùng chung cho `toSummaryDtos` (today/`listOrders`) VÀ hai khối còn lại của `getDashboard`
 * (unpaid, revenueWeek); trước đây BA nơi này tự đọc `adj.subtotalAfter` (cột đã lưu, có thể SAI với đơn cũ — Đợt E task 7) theo BA vòng lặp
 * riêng — nay gộp vào MỘT hàm. Đơn KHÔNG có trong `latestAdjustments` (chưa từng điều chỉnh): trả thẳng `total`/`remainingAmount` GỐC, không đọc
 * gì thêm. Đơn CÓ điều chỉnh: tính lại subtotal từ `getServicesForSubtotal` (order_service/order_item GỐC) + `after` bằng `effectiveSubtotal` —
 * CÙNG hàm trang chi tiết đơn dùng (`money-adjustment.ts:applyAdjustmentToOrder`) — rồi suy total/remainingAmount bằng `effectiveMoney`.
 */
export async function computeEffectiveMoney(
  db: D1Database,
  orders: readonly OrderMoneyBase[],
  latestAdjustments: ReadonlyMap<string, LatestAdjustmentOverlay>,
): Promise<Map<string, { total: number }>> {
  const adjustedIds = orders.filter((o) => latestAdjustments.has(o.id)).map((o) => o.id);
  const [servicesByOrder, phiByOrder] = await Promise.all([getServicesForSubtotal(db, adjustedIds), getPhiChoHieuLuc(db, adjustedIds)]);
  const out = new Map<string, { total: number }>();
  for (const o of orders) {
    const adj = latestAdjustments.get(o.id);
    if (adj === undefined) {
      out.set(o.id, { total: o.total });
      continue;
    }
    // Đợt C, Task 5: phần phí đưa đón tính lại theo số khách mới (`phiHieuLuc` trong `tienHieuLuc`); giảm giá chỉ trừ phần dịch vụ.
    const t = tienHieuLuc(servicesByOrder.get(o.id) ?? [], phiByOrder.get(o.id) ?? [], adj.after);
    out.set(o.id, { total: effectiveMoney(t.dichVu, o.discount, phiTrongPhaiThuTheoCo(o.phiBenDatTra, t.phi)).total }); // ADR-0109: phải thu kẹp ≥ 0; ADR-0251: phí bên đặt trả ngoài phải thu
  }
  return out;
}

/**
 * Q2 (ADR-0026 đ9, chủ trả lời 2026-09-30 "Đưa cọc cũ về 0, ghi nhật ký"): số cọc cũ còn ghi trên đơn NHÁP — CHỈ để route lưu nháp ghi một dòng nhật ký khi
 * tổng mới < cọc cũ (câu UPDATE đưa cột về 0). Không bề mặt nào hiển thị số này (tiền trả trước là khoản thu của billing).
 */
export async function cocCuNhap(db: D1Database, id: string): Promise<number> {
  return (await db.prepare("SELECT deposit_amount FROM orders WHERE id = ? AND status = 'draft'").bind(id).first<{ deposit_amount: number }>())?.deposit_amount ?? 0;
}

/**
 * SOẠN (chưa chạy) lô ghi một dòng điều chỉnh MỚI tại đúng `expectedSeq` (= `(dòng gần nhất.seq ?? 0) + 1`, nơi gọi tính lúc đọc) — MỘT cửa chèn
 * `order_money_adjustment` (bài NT-B3 `src/doi-so-khach-mot-cua.test.ts`). KHÔNG dùng WHERE-guard so sánh "dòng gần nhất còn đúng không" (không đáng tin cậy
 * giữa hai lời gọi `db.batch()` RIÊNG BIỆT của hai request khác nhau — đã thử, quan sát được hai request cùng thắng khi chạy thật). Thay vào đó dựa thẳng vào
 * chỉ mục duy nhất `idx_order_money_adjustment_seq`: hai request cùng nhắm `expectedSeq` giống nhau, chỉ MỘT lần INSERT thắng, lần kia bị CSDL tự chặn
 * (`isAdjustmentSeqCollision` ở `chayLoSuaSoKhach`) → 409 stale. `id` dùng CHUNG cho dòng điều chỉnh và dòng audit_log (ADR-0007 điều 2 — không lặp ai/khi
 * nào/lý do), sinh TRƯỚC và trả ra là `auditId`: ADR-0104 Đ2 (đồng bộ chuyến theo đơn — thi công sau) cần mã nhật ký của câu đơn để câu cổng chuyến hỏi
 * "lệnh đơn đã thắng". Lô thất bại thì mọi câu đều không được ghi (giao dịch), nên audit không cần `onlyIf` như `cancelOrder`/`updateDraftOrder`.
 */
export function insertMoneyAdjustment(
  db: D1Database,
  orderId: string,
  staffId: string,
  expectedSeq: number,
  before: AdjustmentEntry[],
  after: AdjustmentEntry[],
  subtotalBefore: number,
  subtotalAfter: number,
  /** ADR-0062 Đ1-a: chỉ hành động mang cờ `doiSoKhach` (kiểu dẫn từ AUDIT_ACTIONS) — mọi đường ghi dòng này tự vào tập nguồn tin "đơn đổi sau xác nhận". */
  action: HanhDongDoiSoKhach,
  /** ADR-0062 Đ2: "số khách: <phần đổi> · lý do: <lý do>" — nơi gọi dựng bằng doanSoKhach + ghepLyDo (src/shared/tin-doi-don.ts). */
  detail: string,
  /** Kế hoạch 2026-11-05 Task 2: BẮT BUỘC, chỉ `congSuaTangTraSau` tạo được; câu gác phiên bản (đơn Trả sau tăng tiền) nối CUỐI. */
  qua: QuaCongSuaTang,
): { auditId: string; cau: D1PreparedStatement[] } {
  const id = crypto.randomUUID();
  const at = new Date().toISOString();
  return {
    auditId: id,
    cau: [
      db
        .prepare(`INSERT INTO order_money_adjustment (id, order_id, seq, before_json, after_json, subtotal_before, subtotal_after) VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .bind(id, orderId, expectedSeq, JSON.stringify(before), JSON.stringify(after), subtotalBefore, subtotalAfter),
      auditStatement(db, { id, orderId, staffId, action, at, detail }),
      ...qua.kem,
    ],
  };
}

/**
 * Chạy lô sửa số khách trong MỘT `db.batch` — lô = câu do `insertMoneyAdjustment` soạn, rồi phần chuyến do `ctx.dongBoChuyen` nối SAU câu đơn (ADR-0104 Đ2).
 * Trả kết quả lô (để máy đồng bộ đọc khúc nào thắng — câu đơn đứng đầu, chỉ số không đổi). Đụng chỉ mục `seq` (người khác vừa ghi) → null (nơi gọi trả 409
 * stale; cả lô huỷ nên không câu chuyến nào chạy); lỗi khác ném tiếp (nơi gọi thử `dichLoi` của máy đồng bộ trước; trigger 0044 "Đã giao" được router đổi
 * thành 409 câu cố định).
 */
export async function chayLoSuaSoKhach(
  db: D1Database, lo: readonly D1PreparedStatement[],
  /** ADR-0251 Q2.1: BẮT BUỘC — dòng phần chênh phí đưa đón, chỉ lấy từ `phiSoChoLenh`; gác bằng id nhật ký của dòng điều chỉnh. Nối CUỐI lô: chỉ số câu đơn và câu chuyến không đổi. */
  phiSo: CauPhiSo, auditId: string,
): Promise<D1Result[] | null> {
  try {
    return await db.batch([...lo, ...phiSo({ at: new Date().toISOString(), auditId })]);
  } catch (e) {
    if (isAdjustmentSeqCollision(e)) return null;
    throw e;
  }
}


/**
 * Sửa trường vận hành của các dịch vụ (Q9): đơn nháp HOẶC đã xác nhận, còn khớp mốc `updated_at`. Số khách, dịch vụ, tiền không đổi ở đây
 * (trigger 0008 chặn nếu một đường code quên). Trả false nếu đơn đã huỷ / đã bị người khác sửa.
 */
export async function updateTrip(
  db: D1Database,
  orderId: string,
  staffId: string,
  updates: { id: string; trip: ValidTrip }[],
  expectedUpdatedAt: string,
  detail: string,
  /** Dấu đặt gấp đi theo TỪNG thao tác (`LegOp.datGap` — ADR-0107, G11); chặng đổi không dấu mới thì dấu cũ bỏ (I16). */
  legOps: readonly LegOp[] = [],
  /**
   * Phí đưa đón của ĐƠN NHÁP (Đợt C, `cauPhiNhap`): `truoc` đứng TRƯỚC câu khoá lạc quan (gác bằng đúng mốc đơn đã đọc ⇒ ghi ⇔ câu đầu thắng), `sau` đứng CUỐI lô
   * (dòng phí của chặng mới). Đơn đã xác nhận: không truyền (sau xác nhận sửa chặng không đổi phí — ADR-0147 Đ3).
   */
  phi: { truoc: D1PreparedStatement[]; sau: D1PreparedStatement[]; tien: { subtotal: number; total: number } } | null = null,
): Promise<boolean> {
  const at = nextStamp(expectedUpdatedAt);
  const auditId = crypto.randomUUID();
  const guard = wonGuard(auditId);
  const truoc = phi?.truoc ?? [];
  const results = await db.batch([
    ...truoc,
    db.prepare(`UPDATE orders SET updated_at = ? WHERE id = ? AND status IN ('draft', 'confirmed') AND updated_at = ?`).bind(at, orderId, expectedUpdatedAt),
    auditStatement(db, { id: auditId, orderId, staffId, action: "trip_updated", at, detail }, "changes() > 0"),
    // `pickup_time`/`pickup_place` ghi GIÁ TRỊ DẪN XUẤT từ chặng sau khi trộn (ADR-0047 R3 — ghi kép; `keHoachChangTrip` đã đặt `trip`).
    ...updates.map(({ id, trip: t }) =>
      db
        .prepare(
          `UPDATE order_service SET depart_date = ?, depart_time = ?, pickup_time = ?, pickup_place = ?, checkin_date = ?, checkin_time = ?, checkin_place = ?, note = ?
           WHERE id = ? AND order_id = ? AND ${guard.sql}`,
        )
        .bind(t.departDate, t.departTime, t.pickupTime, t.pickupPlace, t.checkinDate, t.checkinTime, t.checkinPlace, t.note, id, orderId, ...guard.binds),
    ),
    // ADR-0047 R2c/R4e: thao tác trên chặng (dời ngày, trộn giờ/nơi cũ, thêm/đóng chiều đi) — mọi câu có lính gác.
    // G17 (ADR-0052 D6.2 MQ-07): chặng đổi ngày / giờ đón → dòng `order_leg_updated` NGAY SAU câu chặng của nó (target = id chặng → cột `leg_id` của
    // v_aud_order_change; cùng mốc `at` = cùng lô tin với `trip_updated`). `changes() > 0` = câu chặng (có lính gác) vừa sửa đúng một dòng ⇔ lệnh thắng và chặng
    // còn mở — không câu mới đọc audit_log. Trần số câu của lô: bài `trip-chang.test.ts` (G17 điều kiện 4).
    ...legOps.flatMap((op) => {
      if (op.kind === "update") {
        const sua = legUpdateGuarded(db, op.legId, orderId, op.fields, at, staffId, auditId, op.datGap ?? null);
        if (op.nhatKy === undefined) return [sua];
        return [sua, auditStatement(db, { orderId, staffId, action: "order_leg_updated", targetType: "order", targetId: op.legId, at, detail: op.nhatKy }, "changes() > 0")];
      }
      if (op.kind === "close") return [legCloseGuarded(db, op.legId, orderId, op.reason, at, staffId, auditId)];
      return [legInsertGuarded(db, legWriteOf(op.leg, op.serviceId, orderId, staffId, at, new Map(), op.datGap ?? null), auditId)];
    }),
    ...(phi ? [...phi.sau, cauTienNhapSauPhi(db, orderId, auditId, phi.tien)] : []),
  ]);
  return (results[truoc.length]!.meta.changes ?? 0) > 0;
}

/**
 * SỐ KHÁCH HIỆU LỰC (ADR-0047 A3) của các dòng dịch vụ đã đọc: số đã lưu, phủ dòng điều chỉnh GẦN NHẤT của chính đơn chứa dịch vụ qua ĐÚNG
 * `getLatestAdjustments` → `parseAdjustmentAfter` → `applyAdjustedPax` (một nguồn — bài học Đợt E). Dùng chung cho hàm công bố `soKhachHieuLuc` và cờ
 * "danh sách nhiều hơn số khách" (R9).
 */
export async function effectivePax(db: D1Database, rows: readonly ServicePaxRow[]): Promise<Map<string, PaxCounts>> {
  const latest = await getLatestAdjustments(db, [...new Set(rows.map((r) => r.order_id))]);
  const afterByOrder = new Map(Array.from(latest, ([id, a]) => [id, a.after] as const));
  return new Map(applyAdjustedPax(rows, afterByOrder).map((r) => [r.id, { adult: r.pax_adult, child: r.pax_child, senior: r.pax_senior, infant: r.pax_infant }] as const));
}

/**
 * Sửa danh sách hành khách của đơn ĐÃ XÁC NHẬN (ADR-0047 A2, Ruling R8) — khoá lạc quan theo `orders.updated_at` (câu đầu `order_touch`). Sau nhật ký
 * (`detail` chỉ số lượng): chèn dòng mới (thêm; sửa = dòng trỏ dòng hiện hành, cùng person_key) rồi huỷ dòng (theo ĐÚNG thứ tự kế hoạch: mỗi người mới trước
 * cũ sau). Mọi câu sau nhật ký mang lính gác. Trả true ⇔ câu đầu đã áp dụng.
 */
export async function writePassengerChange(
  db: D1Database,
  orderId: string,
  staffId: string,
  plan: { expected: string; chen: readonly { id: string; personKey: string; previousId: string | null; fullName: string; birthYear: number; paxCode: PaxCode | null }[]; huy: readonly string[]; detail: string },
): Promise<boolean> {
  return thangCauDau(await db.batch(soanDoiKhach(db, orderId, staffId, plan).cau));
}

/**
 * SOẠN (chưa chạy) lô sửa danh sách khách của `writePassengerChange` — `auditId` = id dòng nhật ký `order_passenger_changed` (câu cổng đơn cho máy đồng bộ
 * chuyến, ADR-0104 Đ2 điểm gọi 5). Chạy với câu đơn ĐỨNG ĐẦU, đọc thắng bằng `thangCauDau`.
 */
export function soanDoiKhach(
  db: D1Database,
  orderId: string,
  staffId: string,
  plan: Parameters<typeof writePassengerChange>[3],
): { auditId: string; cau: D1PreparedStatement[] } {
  const at = nextStamp(plan.expected);
  const auditId = crypto.randomUUID();
  return { auditId, cau: [
    orderTouch(db, orderId, at, plan.expected),
    auditStatement(db, { id: auditId, orderId, staffId, action: "order_passenger_changed", at, detail: plan.detail }, "changes() > 0"),
    ...plan.chen.map((p) =>
      passengerInsertGuarded(db, { id: p.id, orderId, ten: p.fullName, birthYear: p.birthYear, paxCode: p.paxCode, previousId: p.previousId, personKey: p.personKey, at, by: staffId }, auditId),
    ),
    ...plan.huy.map((rowId) => passengerVoidGuarded(db, rowId, orderId, at, staffId, auditId)),
  ] };
}

// ---- Route chặng SAU XÁC NHẬN (ADR-0047 A1) ---------------------------------------------------------------------------------------------------
// Lô: câu ĐẦU tự quyết thắng/thua (khoá lạc quan) → nhật ký `changes() > 0` (id riêng) → mọi câu sau mang lính gác của CHÍNH dòng nhật ký đó:
// ghi chặng / đẩy mốc đơn (form khác đang mở thấy "vừa có người sửa") / GHI KÉP hai cột cũ (R3). Trả true ⇔ câu đầu đã áp dụng.

const later = (a: string, b: string): string => (a > b ? a : b);

/** Thêm chặng — khoá lạc quan theo `orders.updated_at` (câu đầu `order_touch`: chỉ đơn ĐÃ XÁC NHẬN, đúng mốc). */
export async function addLeg(
  db: D1Database,
  orderId: string,
  staffId: string,
  plan: { serviceId: string; leg: ChangHopLe; expected: string; detail: string; mirror: { pickupTime: string | null; pickupPlace: string | null }; datGap?: DauDatGapMoi | null },
): Promise<boolean> {
  const at = nextStamp(plan.expected);
  const auditId = crypto.randomUUID();
  const results = await db.batch([
    orderTouch(db, orderId, at, plan.expected),
    auditStatement(db, { id: auditId, orderId, staffId, action: "order_leg_added", at, detail: plan.detail }, "changes() > 0"),
    legInsertGuarded(db, legWriteOf({ ...plan.leg, id: null }, plan.serviceId, orderId, staffId, at, new Map(), plan.datGap ?? null), auditId),
    serviceMirrorUpdateGuarded(db, plan.serviceId, orderId, plan.mirror, auditId),
  ]);
  return (results[0]!.meta.changes ?? 0) > 0;
}

/**
 * THAY chặng (C14 — đánh giá ERP 2026-10-07): đóng chặng cũ (lý do REPLACED hoặc WRONG_ENTRY — `LY_DO_THAY_CHANG`) VÀ thêm chặng mới của CÙNG dịch vụ trong MỘT lô, MỘT khoá lạc quan theo
 * `orders.updated_at`. Câu đầu `leg_close_replace_checked` vừa đóng vừa khoá (chặng còn mở + đơn đã xác nhận + đúng mốc đơn) — lô thua thì không ghi gì.
 * Sau đó: nhật ký bỏ chặng (`changes() > 0`) → nhật ký thêm chặng (`changes() > 0` của dòng nhật ký trước — lô thua không để dòng mồ côi) → đẩy mốc đơn →
 * chèn chặng mới (dấu đặt gấp nếu có) → GHI KÉP hai cột cũ; mọi câu sau nhật ký mang lính gác của dòng nhật ký ĐẦU. Trả true ⇔ câu đầu đã áp dụng.
 */
export async function replaceLeg(
  db: D1Database,
  orderId: string,
  staffId: string,
  plan: {
    legId: string; serviceId: string; leg: ChangHopLe; expected: string; reason: LyDoDongChang; detailDong: string; detailThem: string;
    mirror: { pickupTime: string | null; pickupPlace: string | null }; datGap: DauDatGapMoi | null;
  },
): Promise<boolean> {
  return thangCauDau(await db.batch(soanThayChang(db, orderId, staffId, plan).cau));
}

/** Lô chặng (sửa / đóng / thay — câu đơn đứng đầu) đã thắng ⇔ câu ĐẦU (khoá lạc quan) đổi một dòng. Chỉ số không đổi khi nối khúc chuyến phía sau (ADR-0104 Đ2). */
export const thangCauDau = (kq: readonly D1Result[]): boolean => (kq[0]?.meta.changes ?? 0) > 0;

/**
 * SOẠN (chưa chạy) lô THAY chặng của `replaceLeg` — `auditId` = id dòng nhật ký `order_leg_closed` (câu cổng đơn cho máy đồng bộ chuyến, ADR-0104 Đ2 điểm gọi 8).
 */
export function soanThayChang(
  db: D1Database,
  orderId: string,
  staffId: string,
  plan: Parameters<typeof replaceLeg>[3],
): { auditId: string; cau: D1PreparedStatement[] } {
  const at = nextStamp(plan.expected);
  const auditId = crypto.randomUUID();
  return { auditId, cau: [
    legCloseReplaceChecked(db, plan.legId, orderId, plan.reason, at, staffId, plan.expected),
    // target_id = id chặng CŨ — cùng khuôn với changeLeg (cột leg_id của v_aud_order_change, 0086).
    auditStatement(db, { id: auditId, orderId, staffId, action: "order_leg_closed", targetType: "order", targetId: plan.legId, at, detail: plan.detailDong }, "changes() > 0"),
    auditStatement(db, { orderId, staffId, action: "order_leg_added", at, detail: plan.detailThem }, "changes() > 0"),
    orderTouchGuarded(db, orderId, at, plan.expected, auditId),
    legInsertGuarded(db, legWriteOf({ ...plan.leg, id: null }, plan.serviceId, orderId, staffId, at, new Map(), plan.datGap), auditId),
    serviceMirrorUpdateGuarded(db, plan.serviceId, orderId, plan.mirror, auditId),
  ] };
}

/**
 * Sửa / đóng chặng — khoá lạc quan theo `updated_at` CỦA CHẶNG (câu đầu `leg_update_checked` / `leg_close_checked`); đẩy mốc đơn nếu mốc đơn còn đúng.
 * `paxNhap` (kế hoạch ô mới Task 3.5): nhánh NHÁP chỉ ghi số người chiều về — câu đầu `leg_pax_override_checked`, phần còn lại của lô y như sửa chặng.
 */
export async function changeLeg(
  db: D1Database,
  orderId: string,
  staffId: string,
  orderUpdatedAt: string,
  plan:
    | {
      kind: "update"; legId: string; serviceId: string; fields: LegFields; expected: string; detail: string; mirror: { pickupTime: string | null; pickupPlace: string | null };
      /** Dấu đặt gấp MỚI (`dauCho` của `xetDatGapSua` — chỉ khi giờ SAU lệnh dưới mốc, ADR-0107) hoặc null = bỏ dấu cũ (nội dung chặng đổi — I16). */
      datGap: DauDatGapMoi | null;
      /** Hai ô phụ sẽ ghi (khoá vắng = giữ). */
      oPhu?: OPhuGhi;
      /** Q-B (chủ 1/10): chỉ đổi ô phụ, thân không có `datGap` → GIỮ năm cột đặt gấp đang lưu. */
      giuDatGap?: boolean;
    }
    | { kind: "paxNhap"; legId: string; serviceId: string; paxOverride: number | null; expected: string; detail: string; mirror: { pickupTime: string | null; pickupPlace: string | null } }
    | { kind: "close"; legId: string; serviceId: string; reason: LyDoDongChang; expected: string; detail: string; mirror: { pickupTime: string | null; pickupPlace: string | null } },
): Promise<boolean> {
  return thangCauDau(await db.batch(soanSuaChang(db, orderId, staffId, orderUpdatedAt, plan).cau));
}

/**
 * SOẠN (chưa chạy) lô sửa / đóng chặng của `changeLeg` — `auditId` = id dòng nhật ký `order_leg_updated` / `order_leg_closed` (câu cổng đơn cho máy đồng bộ
 * chuyến, ADR-0104 Đ2 điểm gọi 3 và 4). Chạy với câu đơn ĐỨNG ĐẦU, đọc thắng bằng `thangCauDau`.
 */
export function soanSuaChang(
  db: D1Database,
  orderId: string,
  staffId: string,
  orderUpdatedAt: string,
  plan: Parameters<typeof changeLeg>[4],
): { auditId: string; cau: D1PreparedStatement[] } {
  const at = nextStamp(later(plan.expected, orderUpdatedAt));
  const auditId = crypto.randomUUID();
  const first =
    plan.kind === "update"
      ? legUpdateChecked(db, plan.legId, orderId, plan.fields, at, staffId, plan.expected, plan.datGap, plan.oPhu ?? {}, plan.giuDatGap ?? false)
      : plan.kind === "paxNhap"
        ? legPaxOverrideChecked(db, plan.legId, orderId, plan.paxOverride, at, staffId, plan.expected)
        : legCloseChecked(db, plan.legId, orderId, plan.reason, at, staffId, plan.expected);
  return { auditId, cau: [
    first,
    // target_id = id CHẶNG (target_type vẫn "order" — mặc định của audit): khoá của tin MQ-07 (ADR-0052 D6.2) qua cột leg_id của v_aud_order_change (0086).
    auditStatement(db, { id: auditId, orderId, staffId, action: plan.kind === "close" ? "order_leg_closed" : "order_leg_updated", targetType: "order", targetId: plan.legId, at, detail: plan.detail }, "changes() > 0"),
    orderTouchGuarded(db, orderId, at, orderUpdatedAt, auditId),
    serviceMirrorUpdateGuarded(db, plan.serviceId, orderId, plan.mirror, auditId),
  ] };
}

/**
 * Đổi khách (ADR-0011 điều 2): hồ sơ người đặt + tên/SĐT chụp trên đơn, cho đơn NHÁP hoặc ĐÃ XÁC NHẬN, còn khớp mốc `updated_at`. Không đụng tiền, dịch vụ,
 * số khách. `booker.before` (hồ sơ mới) đứng TRƯỚC câu UPDATE vì khoá ngoại. Trả false nếu đơn đã huỷ / đã bị người khác sửa.
 * I1 (vòng sửa 1 của Task 6): yêu cầu GẮN một hồ sơ (`booker.partyId` khác NULL) mà `BOOKER_VALUE` ra NULL lúc lô chạy (hồ sơ vừa bị ngưng / vai vừa đóng / loại vai vừa bị
 * tắt giữa lúc route kiểm và lúc ghi) ⇒ UPDATE khớp 0 dòng, trả false (route nói 409): không ghi NULL lặng lẽ, không bản chụp mang người hưởng trên đơn mất bên đặt.
 * `alsoChange` (sổ đại lý đợt 1): các câu CHỤP LẠI mức khi bên đặt đổi trên đơn đã xác nhận có bản chụp — dựng theo mốc `at` của lô, trải CUỐI lô, SAU câu nhật ký
 * `booker_changed` (chính nó `changes() > 0` nối từ câu UPDATE) nên chuỗi `changes() > 0` của các câu chụp nối thẳng từ UPDATE: UPDATE thua (đơn đã bị sửa / huỷ)
 * thì không câu nào ghi gì. Trigger `terms_*` rơi ⇒ cả lô rơi (bên đặt cũ giữ nguyên).
 */
export async function changeBooker(
  db: D1Database,
  orderId: string,
  staffId: string,
  change: { customerName: string; customerPhone: string; expectedUpdatedAt: string },
  booker: BookerWrite,
  detail: string,
  /** Kế hoạch 2026-11-05 Task 2: BẮT BUỘC, chỉ `congDoiBenDatTraSau` tạo được; câu gác của nó nối CUỐI lô. */
  qua: QuaCongDoiBen,
  /** ADR-0251 Q2.1: BẮT BUỘC — dòng phí chuyển từ bên đặt cũ sang bên mới (đơn dấu 1), chỉ lấy từ `phiSoChoLenh`; gác bằng id nhật ký `booker_changed` của chính lô. */
  phiSo: CauPhiSo,
  alsoChange?: (at: string) => D1PreparedStatement[],
  /** ADR-0213 PF10 (Task 11): bên đặt ĐỔI THẬT ⇒ xoá tư cách (cả hai cột, cùng câu — trigger `orders_acting_immutable` chỉ cho về NULL cả hai). Đơn thành đơn thường (luật hôm nay).
   * Nhật ký `booker_changed` đứng SAU câu này nên không mang tổ chức. */
  xoaTuCach = false,
  /** ADR-0218 Review Focus 4: đổi bên đặt trên NHÁP tính lại phí (cấp, chương trình theo đối tác). Câu xoá–chèn dòng phí và câu tiền đứng TRƯỚC câu UPDATE, gác bằng ĐÚNG mốc `expectedUpdatedAt` của câu UPDATE
   * (cùng khuôn `GAC_TRUOC`: lô nào thắng thì cả hai cùng chạy, thua thì cả hai cùng bỏ). */
  phiTruoc: readonly D1PreparedStatement[] = [],
  /** Lời chủ 25/12/2026 (đơn theo luật sổ mới): hai số của khách đổi trong CHÍNH câu đổi bên đặt, nên không có chuyện đổi được bên mà số ở lại. `seq` = lần sửa số khách gần nhất lúc
   * xét trần: có lần mới hơn thì cả lần đổi thua. null = không đổi số nào. */
  tienKhach: { k: number; x: number; seq: number; detail: string } | null = null,
): Promise<boolean> {
  const at = nextStamp(change.expectedUpdatedAt);
  // ADR-0225 Đ2 (sửa bởi ADR-0251 bổ sung 2026-12-10): đơn đã xác nhận mang dấu «chỉ thu hộ tiền mặt» ⇒ chụp lại theo bên đặt MỚI (cùng vế `VE_BEN_DAT_HUONG` với câu xác nhận). Dấu NULL (nháp / đơn trước ngày áp) giữ NULL.
  // ADR-0250 Đ4: dấu «đơn đối tác» `booker_partner_snapshot` chụp lại cùng cách. Biểu thức đọc bên đặt MỚI từ tham số (vế SET thấy dòng CŨ); bọc `(SELECT … FROM (SELECT ? AS pid) n)`
  // vì `benDatLaDoiTacSql` nhắc cột hai lần — mỗi vế giữ đúng MỘT dấu `?`.
  const dau = booker.before.length + phiTruoc.length;
  const auditId = crypto.randomUUID();
  const results = await db.batch([
    ...booker.before,
    ...phiTruoc,
    db
      .prepare(
        `UPDATE orders SET customer_name = ?, customer_phone = ?, booker_party_id = ${BOOKER_VALUE}, updated_at = ?,
           acting_party_id = CASE WHEN ? = 1 THEN NULL ELSE acting_party_id END, acting_link_kind = CASE WHEN ? = 1 THEN NULL ELSE acting_link_kind END,
           partner_cash_only = CASE WHEN partner_cash_only IS NULL THEN NULL
             ELSE (company_collects_snapshot IS NOT NULL OR (SELECT ${VE_BEN_DAT_HUONG("n.pid")} FROM (SELECT ? AS pid) n)) END | (agent_ledger_basis IS 1),
           booker_partner_snapshot = CASE WHEN booker_partner_snapshot IS NULL THEN NULL
             ELSE (SELECT ${benDatLaDoiTacSql("n.pid")} FROM (SELECT ? AS pid) n) END | (agent_ledger_basis IS 1)${tienKhach ? ", declared_deposit = ?, collect_on_behalf_amount = ?" : ""}
         WHERE id = ? AND status IN ('draft', 'confirmed') AND updated_at = ? AND (? IS NULL OR ${BOOKER_VALUE} IS NOT NULL)
           AND (agent_ledger_basis IS NOT 1 OR booker_party_id IS ? OR (SELECT ${VE_BEN_DAT_HUONG("n.pid")} FROM (SELECT ? AS pid) n))
           AND (COALESCE(transfer_fee_on_booker, 0) = 0 OR (SELECT ${VE_BEN_DAT_HUONG("n.pid")} FROM (SELECT ? AS pid) n)
                OR NOT EXISTS (SELECT 1 FROM order_item i WHERE i.order_id = orders.id AND i.line_kind = 'TRANSFER_FEE' AND i.line_total > 0))${tienKhach ? `
           AND agent_ledger_basis IS 1 AND COALESCE((SELECT MAX(a.seq) FROM order_money_adjustment a WHERE a.order_id = orders.id), 0) = ?` : ""}`,
      )
      // ADR-0251 Q1.4 (hẹp theo B4-R10): vế cuối — đơn dấu 1 CÓ dòng phí đưa đón chỉ đổi sang bên đặt cũng là đối tác được hưởng (route đã báo 409 trước; vế này canh lần đổi vai
      // chen giữa). Đơn dấu 1 không có phí đổi được như trước. Dấu không đổi ở đây.
      // ADR-0283 Đ1: vế đứng trước — đơn mang dấu luật sổ mới chỉ đổi sang bên đặt cũng là «đối tác trả phí», có phí đưa đón hay không. Bên đặt GIỮ NGUYÊN thì không xét vai:
      // đối tác đã thôi vai sau lúc xác nhận vẫn sửa được tên, số điện thoại khách. Cùng lý do, đơn này giữ hai dấu «đơn đối tác», «chỉ thu tiền mặt» bằng 1 (`| 1`): bên mới luôn là đối tác trả
      // phí nên hai dấu vốn luôn là 1; chụp lại lúc chỉ sửa tên khách của đối tác đã thôi vai sẽ đưa về 0. Đơn khác: `| 0`, không đổi.
      .bind(change.customerName, change.customerPhone, booker.partyId, at, xoaTuCach ? 1 : 0, xoaTuCach ? 1 : 0, booker.partyId, booker.partyId, ...(tienKhach ? [tienKhach.k, tienKhach.x] : []), orderId, change.expectedUpdatedAt, booker.partyId, booker.partyId, booker.partyId, booker.partyId, booker.partyId, ...(tienKhach ? [tienKhach.seq] : [])),
    auditStatement(db, { id: auditId, orderId, staffId, action: "booker_changed", at, detail }, "changes() > 0"),
    ...(tienKhach ? [auditStatement(db, { orderId, staffId, action: "customer_paid_changed", at, detail: tienKhach.detail }, "changes() > 0")] : []), // thua ⇒ câu trên 0 dòng ⇒ câu này 0 dòng, câu sau vẫn thấy đúng dấu thắng thua
    ...(alsoChange?.(at) ?? []),
    ...phiSo({ at, auditId }),
    ...qua.kem(at),
  ]);
  return (results[dau]!.meta.changes ?? 0) > 0;
}

/**
 * ADR-0047 §6 (Đợt 8): ghi MỘT dòng đếm máy gửi thân kiểu cũ (`client_outdated_body`) — người thao tác + nhãn màn hình, KHÔNG gắn đơn,
 * KHÔNG nội dung thân. Đếm hỏng KHÔNG được làm hỏng yêu cầu: nuốt lỗi, một dòng log không dữ liệu cá nhân.
 */
export async function demThanCu(db: D1Database, staffId: string, loai: LoaiThanCu): Promise<void> {
  try {
    // NGOÀI VÉ (ADR-0094, T17 — mục có tên trong src/shared/lan-gui-no.ts): câu đếm đứng TRƯỚC lô chính, không được mang vé của lệnh.
    const goc = dbNgoaiVe(db);
    await auditStatement(goc, { staffId, action: "client_outdated_body", at: new Date().toISOString(), targetType: "system", detail: NHAN_THAN_CU[loai] }).run();
  } catch {
    console.log(JSON.stringify({ level: "warn", event: "dem_than_cu_loi", loai }));
  }
}
