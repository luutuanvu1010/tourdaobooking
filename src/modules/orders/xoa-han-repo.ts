// «XOÁ HẲN» ĐƠN, phần của orders (ADR-0288 Đ3, Đ4, Đ6; migration 0243): vé xoá, mọi bảng con của đơn, ghi rỗng dòng gốc, sổ xoá. Tệp nửa nghiêm: mọi câu qua defineSql.
import { defineSql } from "../../shared/sql-registry.ts";
import { CO_VE, phanXoaHan, sqlDem, sqlGac, sqlXoa, type BangXoaHan, type CauXoaHan } from "../../shared/xoa-han-sql.ts";

const THEO_DON = (x: string) => `order_id ${x}`;
const BANG: readonly BangXoaHan[] = [
  ["ord_service_terms_pax", (x) => `terms_id IN (SELECT id FROM ord_service_terms WHERE order_id ${x})`],
  ["ord_service_terms", THEO_DON],
  ["order_item", THEO_DON],
  ["order_money_adjustment", THEO_DON],
  ["ord_passenger", THEO_DON],
  ["ord_transfer_leg", THEO_DON],
  ["order_service", THEO_DON],
  ["ord_cancel_reason", THEO_DON],
  ["ord_checkin_payment", THEO_DON],
  ["ord_confirm_request", THEO_DON],
  ["ord_credit_approval", THEO_DON],
  ["ord_member_submit", THEO_DON],
  ["ord_xac_nhan_phi_gac", THEO_DON],
  // Các lần «Xoá» / «Khôi phục» đã khép; dòng đang mở ở lại (ghi đè lý do) để mọi đường đọc tiếp tục lọc đơn này.
  ["ord_order_trash", (x) => `restored_at IS NOT NULL AND order_id ${x}`],
];
const DEM = defineSql("orders", "xoa_han_dem", sqlDem(BANG));
const GAC = defineSql("orders", "xoa_han_gac", sqlGac(BANG));
const XOA_ORD_SERVICE_TERMS_PAX = defineSql("orders", "xoa_han_ord_service_terms_pax", sqlXoa(BANG[0]!));
const XOA_ORD_SERVICE_TERMS = defineSql("orders", "xoa_han_ord_service_terms", sqlXoa(BANG[1]!));
const XOA_ORDER_ITEM = defineSql("orders", "xoa_han_order_item", sqlXoa(BANG[2]!));
const XOA_ORDER_MONEY_ADJUSTMENT = defineSql("orders", "xoa_han_order_money_adjustment", sqlXoa(BANG[3]!));
const XOA_ORD_PASSENGER = defineSql("orders", "xoa_han_ord_passenger", sqlXoa(BANG[4]!));
const XOA_ORD_TRANSFER_LEG = defineSql("orders", "xoa_han_ord_transfer_leg", sqlXoa(BANG[5]!));
const XOA_ORDER_SERVICE = defineSql("orders", "xoa_han_order_service", sqlXoa(BANG[6]!));
const XOA_ORD_CANCEL_REASON = defineSql("orders", "xoa_han_ord_cancel_reason", sqlXoa(BANG[7]!));
const XOA_ORD_CHECKIN_PAYMENT = defineSql("orders", "xoa_han_ord_checkin_payment", sqlXoa(BANG[8]!));
const XOA_ORD_CONFIRM_REQUEST = defineSql("orders", "xoa_han_ord_confirm_request", sqlXoa(BANG[9]!));
const XOA_ORD_CREDIT_APPROVAL = defineSql("orders", "xoa_han_ord_credit_approval", sqlXoa(BANG[10]!));
const XOA_ORD_MEMBER_SUBMIT = defineSql("orders", "xoa_han_ord_member_submit", sqlXoa(BANG[11]!));
const XOA_ORD_XAC_NHAN_PHI_GAC = defineSql("orders", "xoa_han_ord_xac_nhan_phi_gac", sqlXoa(BANG[12]!));
const XOA_ORD_ORDER_TRASH = defineSql("orders", "xoa_han_ord_order_trash", sqlXoa(BANG[13]!));
const CAU: CauXoaHan = { dem: DEM, gac: GAC, xoa: [XOA_ORD_SERVICE_TERMS_PAX, XOA_ORD_SERVICE_TERMS, XOA_ORDER_ITEM, XOA_ORDER_MONEY_ADJUSTMENT, XOA_ORD_PASSENGER, XOA_ORD_TRANSFER_LEG, XOA_ORDER_SERVICE, XOA_ORD_CANCEL_REASON, XOA_ORD_CHECKIN_PAYMENT, XOA_ORD_CONFIRM_REQUEST, XOA_ORD_CREDIT_APPROVAL, XOA_ORD_MEMBER_SUBMIT, XOA_ORD_XAC_NHAN_PHI_GAC, XOA_ORD_ORDER_TRASH] };
export const xoaHanDonHang = phanXoaHan(CAU);

const VE_CHEN = defineSql("orders", "xoa_han_ve_chen", "INSERT INTO ord_purge_ticket (order_id, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?2, ?3)");
export const cauCapVeXoa = (db: D1Database, orderId: string, at: string, by: string): D1PreparedStatement => db.prepare(VE_CHEN).bind(orderId, at, by);
const VE_RUT = defineSql("orders", "xoa_han_ve_rut", "DELETE FROM ord_purge_ticket WHERE order_id IN (SELECT order_id FROM v_ord_purge_ticket)");
export const cauRutVeXoa = (db: D1Database): D1PreparedStatement => db.prepare(VE_RUT);

/** Sổ xoá: chụp ai / lúc nào đã «Xoá» lần đầu từ dòng đang mở. ?1 id, ?2 đơn, ?3 bây giờ, ?4 người, ?5 lý do, ?6 có tiền, ?7 xác nhận chứng từ, ?8 tháng đã khoá bị chạm, ?9 số dòng theo bảng. */
const SO_XOA = defineSql(
  "orders",
  "xoa_han_ghi_so",
  `INSERT INTO ord_purge_log (id, order_id, purged_at, purged_by, reason, trashed_at, trashed_by, had_money, document_confirmed, closed_periods, row_counts, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, t.deleted_at, t.deleted_by, ?6, ?7, ?8, ?9, ?3, ?4, ?3, ?4 FROM ord_order_trash t WHERE t.order_id = ?2 AND t.restored_at IS NULL`,
);
export const cauGhiSoXoa = (
  db: D1Database,
  v: { id: string; orderId: string; at: string; by: string; lyDo: string; coTien: boolean; xacNhanChungTu: boolean; thangDaKhoa: readonly string[]; soDong: Readonly<Record<string, number>> },
): D1PreparedStatement =>
  db.prepare(SO_XOA).bind(v.id, v.orderId, v.at, v.by, v.lyDo, v.coTien ? 1 : 0, v.xacNhanChungTu ? 1 : 0, JSON.stringify(v.thangDaKhoa), JSON.stringify(v.soDong));

/** Lý do «Xoá» lần đầu là chữ tự do ⇒ thay bằng chữ cố định (sổ xoá giữ lý do xoá hẳn). */
const THUNG_RAC_GHI_DE = defineSql("orders", "xoa_han_ghi_de_ly_do", `UPDATE ord_order_trash SET reason = 'Đã xoá hẳn', updated_at = ?1, updated_by = ?2 WHERE restored_at IS NULL AND order_id ${CO_VE}`);
/**
 * Ghi rỗng dòng gốc (N5 điều kiện (4)). Cột bắt buộc nhận giá trị giữ chỗ không mang thông tin của đơn: chữ rỗng, số 0, người bấm (`staff_id` là khoá ngoại), mốc xoá hẳn,
 * trạng thái «đã huỷ», điểm đến đầu tiên trong danh sách (cột bắt buộc trỏ một điểm đến có thật). Ở lại đúng hai thứ của đơn: `id` và `order_code`.
 */
const GHI_RONG = defineSql(
  "orders",
  "xoa_han_ghi_rong_don",
  `UPDATE orders SET purged_at = ?1, staff_id = ?2, status = 'cancelled', customer_name = '', customer_phone = '', customer_email = NULL, customer_note = NULL,
     subtotal = 0, discount = 0, total = 0, deposit_amount = 0, deposit_method = NULL, remaining_amount = 0, payment_note = NULL, created_at = ?1, updated_at = ?1, confirmed_at = NULL,
     booker_party_id = NULL, delivered_at = NULL, delivered_by = NULL, completed_at = NULL, completed_by = NULL, manifest_exempt = 0, declared_deposit = 0, sales_invitee_party_id = NULL,
     payment_term = 'PREPAID', credit_due_date = NULL, credit_due_at = NULL, credit_grace_until = NULL, company_collects_snapshot = NULL, acting_party_id = NULL, acting_link_kind = NULL,
     partner_cash_only = NULL, credit_basis = NULL, destination_code = (SELECT min(d.code) FROM v_loc_destination d), transfer_fee_on_booker = NULL, booker_partner_snapshot = NULL, agent_ledger_basis = NULL,
     collect_on_behalf_amount = 0, collect_on_behalf_reviewed = 0
   WHERE id ${CO_VE}`,
);
export const cauGhiRongDon = (db: D1Database, at: string, by: string): D1PreparedStatement[] => [db.prepare(THUNG_RAC_GHI_DE).bind(at, by), db.prepare(GHI_RONG).bind(at, by)];

/** Đơn trong ?1 (mảng JSON) đang ở «Dữ liệu đã xoá» và chưa xoá hẳn. */
const DOC = defineSql(
  "orders",
  "xoa_han_doc_don",
  `SELECT o.id, o.order_code, o.declared_deposit FROM orders o JOIN ord_order_trash t ON t.order_id = o.id AND t.restored_at IS NULL
   WHERE o.purged_at IS NULL AND o.id IN (SELECT value FROM json_each(?1))`,
);
export const docDonXoaHan = async (db: D1Database, ids: readonly string[]) => (await db.prepare(DOC).bind(JSON.stringify(ids)).all<{ id: string; order_code: string; declared_deposit: number }>()).results;
const MA_DON = defineSql("orders", "xoa_han_ma_don", "SELECT id, order_code FROM orders WHERE id IN (SELECT value FROM json_each(?1))");
export const maDonTheoId = async (db: D1Database, ids: readonly string[]): Promise<Map<string, string>> =>
  new Map((await db.prepare(MA_DON).bind(JSON.stringify(ids)).all<{ id: string; order_code: string }>()).results.map((r) => [r.id, r.order_code]));
const DA_XOA_HAN = defineSql("orders", "xoa_han_da_xoa_han", "SELECT 1 AS co FROM orders WHERE id = ?1 AND purged_at IS NOT NULL");
/** Đơn đã xoá hẳn: mở thẳng đường dẫn thì MỌI người, kể cả Toàn quyền, nhận «đã bị xoá» (không còn gì để xem hay khôi phục). */
export const donDaXoaHan = async (db: D1Database, orderId: string): Promise<boolean> => (await db.prepare(DA_XOA_HAN).bind(orderId).first()) !== null;
