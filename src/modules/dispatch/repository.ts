// SQL của bảng `dsp_*` (migration 0014) — người phụ trách đơn = dòng `HANDLE` hạt đơn đang mở (ADR-0006 điều 3). Mọi câu đi qua defineSql
// (ADR-0002 điều 8(b)) và tệp này import bằng đuôi .ts để bài kiểm kiến trúc nạp được. Đọc hồ sơ/tài khoản CHỈ qua view công bố (`v_dsp_order_handler`
// đã ghép nhãn); KHÔNG đọc `audit_log`, `orders`, `staff`… trực tiếp.
//
// Đổi người = ĐÓNG dòng cũ + MỞ dòng mới trong MỘT `db.batch()` (không xoá cứng). Câu chốt thắng/thua là câu ĐẦU của batch; mỗi câu sau nó chỉ áp dụng
// khi câu NGAY TRƯỚC đã áp dụng (`changes() > 0`): `changes()` là số dòng của câu ghi vừa xong, nên chuỗi chốt → mở dòng mới → nhật ký chỉ đi tiếp khi
// câu trước đó thắng — bên thua không để lại dòng nào, kể cả dòng nhật ký.
import { defineSql } from "../../shared/sql-registry.ts";
import { cauDemVuongMau, gacTuDem, trongTap } from "../../shared/thung-rac-ho-so.ts";

export interface HandlerRow {
  order_id: string;
  party_id: string;
  /** Tài khoản của hồ sơ đó; null nếu hồ sơ chưa/không còn tài khoản. */
  staff_id: string | null;
  label: string;
}

const COLUMNS = "order_id, party_id, staff_id, label";

// `json_each(?1)` nhận MẢNG JSON các id: câu SQL vẫn TĨNH dù số id thay đổi (tối đa 100 — luật ở rules.ts).
const HANDLERS_OF_ORDERS = defineSql("dispatch", "handlers_of_orders", `SELECT ${COLUMNS} FROM v_dsp_order_handler WHERE order_id IN (SELECT value FROM json_each(?1))`);
const HANDLER_OF_ORDER = defineSql("dispatch", "handler_of_order", `SELECT ${COLUMNS} FROM v_dsp_order_handler WHERE order_id = ?1`);
// ADR-0135 Đ5: người phụ trách CHỌN SẴN trên đơn NHÁP chưa là người phụ trách thật — dòng mở trên nháp không sinh quyền (mất ngay khi đơn rời trạng thái nháp: lúc
// xác nhận dòng ấy trở thành người phụ trách thật). Trạng thái đơn đọc qua view công bố v_ord_order_state.
const IS_HANDLER = defineSql(
  "dispatch",
  "is_handler",
  `SELECT 1 AS ok FROM v_dsp_order_handler h JOIN v_ord_order_state o ON o.id = h.order_id WHERE h.order_id = ?1 AND h.staff_id = ?2 AND o.status <> 'draft'`,
);
const HANDLED_ORDER_IDS = defineSql(
  "dispatch",
  "handled_order_ids",
  `SELECT h.order_id FROM v_dsp_order_handler h JOIN v_ord_order_state o ON o.id = h.order_id WHERE h.staff_id = ?1 AND o.status <> 'draft'`,
);

// Dòng HANDLE mới: ?1 id, ?2 đơn, ?3 hồ sơ người nhận, ?4 thời điểm (UTC), ?5 người thao tác (cột WHO: TEXT NULL, không khoá ngoại — ADR-0003).
const INSERT_COLUMNS = "id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by";
const NEW_ROW = "?1, ?2, 'HANDLE', ?3, 'PENDING', ?4, ?4, ?5, ?4, ?5";
/** Đơn MỚI: người được CHỌN lúc lập đơn (gộp vào batch tạo đơn — ADR-0030 S20-4; đơn vừa tạo trong cùng lô nên chưa thể có dòng nào đang mở). */
const INSERT_HANDLER = defineSql("dispatch", "insert_handler", `INSERT INTO dsp_assignment (${INSERT_COLUMNS}) VALUES (${NEW_ROW})`);
/** Sau câu ĐÓNG dòng cũ: chỉ mở dòng mới nếu câu đóng đã áp dụng. */
const INSERT_HANDLER_AFTER_CLOSE = defineSql("dispatch", "insert_handler_after_close", `INSERT INTO dsp_assignment (${INSERT_COLUMNS}) SELECT ${NEW_ROW} WHERE changes() > 0`);
/** Nhận đơn CHƯA có người phụ trách: chính câu mở dòng là câu chốt — chỉ chèn khi lúc ghi vẫn chưa có dòng đang mở (chỉ mục duy nhất là lưới cuối). */
const INSERT_HANDLER_IF_NONE = defineSql(
  "dispatch",
  "insert_handler_if_none",
  `INSERT INTO dsp_assignment (${INSERT_COLUMNS}) SELECT ${NEW_ROW}
   WHERE NOT EXISTS (SELECT 1 FROM dsp_assignment WHERE order_id = ?2 AND task_kind_code = 'HANDLE' AND valid_to_at IS NULL)`,
);
// ĐÓNG dòng cũ — câu chốt của đổi người: chỉ áp dụng nếu người phụ trách đang mở VẪN là ?2 (người route đã đọc). `max` giữ `valid_to_at >= valid_from_at`
// (CHECK của bảng) dù đồng hồ hai máy chủ lệch nhau vài mili-giây.
// KHOÁ LẠC QUAN THEO GIÁ TRỊ `party_id`, KHÔNG theo phiên bản dòng: không chặn ABA. Nếu giữa lúc route đọc (người A) và lúc ghi, người phụ trách đi A → B → A (dòng A thứ hai)
// thì câu chốt vẫn thắng và đóng dòng A thứ hai. Đây là "lost update" LÀNH TÍNH và có chủ ý: khi ghi, trạng thái thật vẫn là "A phụ trách" đúng như người thao tác đã thấy,
// mọi lần đổi trung gian đều còn nguyên trong lịch sử và nhật ký, và bất biến "mỗi đơn đúng một HANDLE đang mở" không bị vi phạm. Muốn chặn cả ABA thì phải so khớp id dòng
// HANDLE (hoặc thêm số phiên bản) — chưa cần vì không mất dữ liệu nào; đừng "sửa" bằng cách bỏ điều kiện `party_id`, đó mới là điều làm bên thua đua ghi đè người thắng.
const CLOSE_HANDLER = defineSql(
  "dispatch",
  "close_handler",
  `UPDATE dsp_assignment SET valid_to_at = max(?3, valid_from_at), updated_at = ?3, updated_by = ?4
   WHERE order_id = ?1 AND task_kind_code = 'HANDLE' AND valid_to_at IS NULL AND party_id = ?2`,
);

/**
 * Biến thể «sau chốt» của câu đóng (ADR-0032 điều 5, kế hoạch 2026-10-23 mục 4d): câu thứ HAI của lô Từ chối — chỉ đóng khi câu NGAY TRƯỚC (chèn sự kiện
 * REFUSE có điều kiện hạn mức) đã chèn. KHÔNG sửa `CLOSE_HANDLER` (câu chốt của đổi người).
 */
const CLOSE_HANDLER_SAU_CHOT = defineSql(
  "dispatch",
  "close_handler_sau_chot",
  `UPDATE dsp_assignment SET valid_to_at = max(?3, valid_from_at), updated_at = ?3, updated_by = ?4
   WHERE order_id = ?1 AND task_kind_code = 'HANDLE' AND valid_to_at IS NULL AND party_id = ?2 AND changes() > 0`,
);

export async function findHandlersOf(db: D1Database, orderIds: readonly string[]): Promise<HandlerRow[]> {
  return (await db.prepare(HANDLERS_OF_ORDERS).bind(JSON.stringify(orderIds)).all<HandlerRow>()).results;
}

export const findHandlerOf = (db: D1Database, orderId: string): Promise<HandlerRow | null> => db.prepare(HANDLER_OF_ORDER).bind(orderId).first<HandlerRow>();

/** `staffId` có phải người phụ trách đang mở của đơn không. */
export async function isHandler(db: D1Database, staffId: string, orderId: string): Promise<boolean> {
  return (await db.prepare(IS_HANDLER).bind(orderId, staffId).first()) !== null;
}

/** Mọi đơn mà `staffId` ĐANG là người phụ trách (HANDLE đang mở) — dùng cho GET /api/dispatch/mine (màn "việc của tôi"). */
export async function findHandledOrderIds(db: D1Database, staffId: string): Promise<string[]> {
  const { results } = await db.prepare(HANDLED_ORDER_IDS).bind(staffId).all<{ order_id: string }>();
  return results.map((r) => r.order_id);
}

const DON_DA_XOA_TRONG = defineSql(
  "dispatch",
  "don_da_xoa_trong",
  `SELECT order_id FROM v_ord_order_trash WHERE order_id IN (SELECT value FROM json_each(?1))`,
);
/**
 * ADR-0238 Đ1 (Task 5): trong `orderIds`, các đơn ĐANG ở Thùng rác (view công bố của orders). Route đọc theo danh sách mã (người phụ trách, Bán hàng phụ trách, «Việc của tôi») bỏ
 * hẳn các mã này khỏi kết quả — mã lạ (không có đơn) vẫn theo hợp đồng cũ của từng route. Mảng rỗng ⇒ tập rỗng, không truy vấn.
 */
export async function donDaXoaTrong(db: D1Database, orderIds: readonly string[]): Promise<Set<string>> {
  if (orderIds.length === 0) return new Set();
  const { results } = await db.prepare(DON_DA_XOA_TRONG).bind(JSON.stringify([...new Set(orderIds)])).all<{ order_id: string }>();
  return new Set(results.map((r) => r.order_id));
}

const DON_THEO_DIEM_DEN = defineSql(
  "dispatch",
  "don_theo_diem_den",
  `SELECT id FROM v_ord_order_destination WHERE destination_code = ?2 AND id IN (SELECT value FROM json_each(?1))`,
);
/** ADR-0253 Đ2.5: trong `orderIds`, các đơn mang điểm đến `diemDen` (view công bố `v_ord_order_destination` của orders). Mảng rỗng ⇒ tập rỗng, không truy vấn. */
export async function donTheoDiemDen(db: D1Database, orderIds: readonly string[], diemDen: string): Promise<Set<string>> {
  if (orderIds.length === 0) return new Set();
  const { results } = await db.prepare(DON_THEO_DIEM_DEN).bind(JSON.stringify([...new Set(orderIds)]), diemDen).all<{ id: string }>();
  return new Set(results.map((r) => r.id));
}

/** Dòng HANDLE mới. `at` (UTC) = lúc có hiệu lực; `actorId` = người thao tác (cột WHO). */
export interface NewHandler {
  id: string;
  orderId: string;
  partyId: string;
  at: string;
  actorId: string | null;
}

const bindNew = (db: D1Database, sql: string, h: NewHandler): D1PreparedStatement => db.prepare(sql).bind(h.id, h.orderId, h.partyId, h.at, h.actorId);

export const insertHandlerStatement = (db: D1Database, h: NewHandler): D1PreparedStatement => bindNew(db, INSERT_HANDLER, h);
export const insertHandlerAfterCloseStatement = (db: D1Database, h: NewHandler): D1PreparedStatement => bindNew(db, INSERT_HANDLER_AFTER_CLOSE, h);
export const insertHandlerIfNoneStatement = (db: D1Database, h: NewHandler): D1PreparedStatement => bindNew(db, INSERT_HANDLER_IF_NONE, h);

/** Câu chốt: đóng dòng đang mở của `partyId` (người phụ trách route đã đọc). `meta.changes` = 0 ⇒ người phụ trách đã đổi giữa lúc đọc và ghi. */
export const closeHandlerStatement = (db: D1Database, orderId: string, partyId: string, at: string, actorId: string): D1PreparedStatement =>
  db.prepare(CLOSE_HANDLER).bind(orderId, partyId, at, actorId);

/** Câu đóng thứ hai của lô Từ chối: như `closeHandlerStatement` nhưng chỉ áp khi câu ngay trước (sự kiện REFUSE) đã chèn. */
export const closeHandlerSauChotStatement = (db: D1Database, orderId: string, partyId: string, at: string, actorId: string): D1PreparedStatement =>
  db.prepare(CLOSE_HANDLER_SAU_CHOT).bind(orderId, partyId, at, actorId);

// ---- Sổ tiền lượt 1 (ADR-0024 điều 2, ADR-0025 điều 3c/5) ------------------------------------------------------------------------------------------
/**
 * CÂU BẢO VỆ "người này VẪN là người phụ trách đang mở của đơn" cho lô "Đã giao – đã thu đủ" của billing (cạnh billing → dispatch CHỈ cho câu này — ADR-0024
 * đ2): không đổi giá trị nào (`updated_at = updated_at`), chỉ để `changes()` = 1 khi còn đúng người; câu `orders` đứng ngay sau có `AND changes() > 0`.
 * Đổi người phụ trách KHÔNG đổi `orders.updated_at`, nên khoá lạc quan của đơn không bắt được — câu này đóng khe đó.
 */
const GUARD_HANDLER = defineSql(
  "dispatch",
  "guard_handler",
  `UPDATE dsp_assignment SET updated_at = updated_at WHERE order_id = ?1 AND task_kind_code = 'HANDLE' AND valid_to_at IS NULL AND party_id = ?2`,
);
export const guardHandlerStatement = (db: D1Database, orderId: string, partyId: string): D1PreparedStatement => db.prepare(GUARD_HANDLER).bind(orderId, partyId);

/** Đơn đã "Đã giao – đã thu đủ" chưa (view công bố của orders) — route ghi của dispatch từ chối sớm (ADR-0025 điều 5, bản làm mới §3 mục 12). */
const ORDER_DELIVERED = defineSql("dispatch", "order_delivered", `SELECT delivered_at FROM v_ord_order_state WHERE id = ?1`);
export async function orderDelivered(db: D1Database, orderId: string): Promise<boolean> {
  return ((await db.prepare(ORDER_DELIVERED).bind(orderId).first<{ delivered_at: string | null }>())?.delivered_at ?? null) !== null;
}

/** ADR-0068 Đ2: số đơn CHƯA XONG (chưa huỷ, chưa Đã giao) mà hồ sơ ?1 đang là người phụ trách (HANDLE đang mở). Đọc trạng thái đơn qua view công bố của orders. */
const SO_DON_DANG_PHU_TRACH = defineSql(
  "dispatch",
  "so_don_dang_phu_trach",
  `SELECT count(*) AS n FROM dsp_assignment a JOIN v_ord_order_state o ON o.id = a.order_id
   WHERE a.party_id = ?1 AND a.task_kind_code = 'HANDLE' AND a.valid_to_at IS NULL AND o.status <> 'cancelled' AND o.delivered_at IS NULL`,
);
export async function soDonDangPhuTrach(db: D1Database, partyId: string): Promise<number> {
  return (await db.prepare(SO_DON_DANG_PHU_TRACH).bind(partyId).first<{ n: number }>())?.n ?? 0;
}

// ---- Điều kiện chặn XOÁ HỒ SƠ / TÀI KHOẢN (ADR-0238 Phần 2, Task 2; kế hoạch 2026-12-03 «Quyết định») -----------------------------------------------------------
// «Đang phụ trách» (kể cả Bán hàng phụ trách) là việc dở: đơn chưa huỷ, chưa giao, CHƯA XOÁ (`is_trashed` của view công bố v_ord_order_state — `soDonDangPhuTrach` cũ không lọc).
// ?1 = TẬP HỒ SƠ (mảng JSON). Câu đếm và câu gác dựng từ CÙNG hằng (bài so đôi src/thung-rac-ho-so-cau-gac.test.ts). CHỈ gốc lắp ráp gọi.
export const DEM_DON_DANG_PHU_TRACH_CUA_TAP = `(SELECT count(DISTINCT a.order_id) FROM dsp_assignment a JOIN v_ord_order_state o ON o.id = a.order_id
   WHERE ${trongTap("a.party_id")} AND a.task_kind_code = 'HANDLE' AND a.valid_to_at IS NULL AND o.status <> 'cancelled' AND o.delivered_at IS NULL AND o.is_trashed = 0)`;
export const DEM_BAN_HANG_PHU_TRACH_CUA_TAP = `(SELECT count(DISTINCT s.order_id) FROM dsp_sales_owner s JOIN v_ord_order_state o ON o.id = s.order_id
   WHERE ${trongTap("s.party_id")} AND s.valid_to_at IS NULL AND o.status <> 'cancelled' AND o.delivered_at IS NULL AND o.is_trashed = 0)`;
const VUONG_XOA = defineSql("dispatch", "xoa_ho_so_vuong",
  cauDemVuongMau([["don_dang_phu_trach", DEM_DON_DANG_PHU_TRACH_CUA_TAP], ["ban_hang_phu_trach", DEM_BAN_HANG_PHU_TRACH_CUA_TAP]]));
const GAC_PHU_TRACH = defineSql("dispatch", "xoa_ho_so_gac_phu_trach", gacTuDem("don_dang_phu_trach", DEM_DON_DANG_PHU_TRACH_CUA_TAP));
const GAC_BAN_HANG = defineSql("dispatch", "xoa_ho_so_gac_ban_hang", gacTuDem("ban_hang_phu_trach", DEM_BAN_HANG_PHU_TRACH_CUA_TAP));
export async function demPhuTrachCuaTap(db: D1Database, tap: readonly string[]): Promise<{ don_dang_phu_trach: number; ban_hang_phu_trach: number }> {
  const r = await db.prepare(VUONG_XOA).bind(JSON.stringify(tap)).first<{ don_dang_phu_trach: number; ban_hang_phu_trach: number }>();
  return { don_dang_phu_trach: r?.don_dang_phu_trach ?? 0, ban_hang_phu_trach: r?.ban_hang_phu_trach ?? 0 };
}
export const cauGacPhuTrachCuaTap = (db: D1Database, tap: readonly string[]): D1PreparedStatement[] =>
  [db.prepare(GAC_PHU_TRACH).bind(JSON.stringify(tap)), db.prepare(GAC_BAN_HANG).bind(JSON.stringify(tap))];
