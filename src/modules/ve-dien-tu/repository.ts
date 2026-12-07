// SQL của kho vé điện tử (`vdt_*`, migration 0131, ADR-0153 Đ1 — đã duyệt 31/10). Câu tĩnh qua defineSql (module nghiêm).
// Mã vé, nội dung QR, khoá kho KHÔNG bao giờ vào nhật ký / phản hồi ghi / câu lỗi: hàm đọc ở đây không có bản trả mã vé thô ra ngoài module.
import { defineSql } from "../../shared/sql-registry.ts";
import { DAU_CHAN_XOA } from "../../shared/thung-rac.ts";
import { cauDemVuongMau, gacTuDem } from "../../shared/thung-rac-ho-so.ts";
import type { NguonVe } from "../../shared/nguon-ve.ts";

const DEM_VE_THEO_TRANG_THAI = defineSql("ve-dien-tu", "dem_ve_theo_trang_thai", "SELECT status, count(*) AS so FROM vdt_ticket GROUP BY status");

/** Số vé theo trạng thái (không mã, không ảnh). Dùng làm câu chạm đầu tiên của khung; thống kê theo dịch vụ/nhóm làm ở Task 4c. */
export const demVeTheoTrangThai = async (db: D1Database): Promise<Record<string, number>> => {
  const { results } = await db.prepare(DEM_VE_THEO_TRANG_THAI).all<{ status: string; so: number }>();
  return Object.fromEntries(results.map((r) => [r.status, r.so]));
};

// ===== Giữ chỗ (ADR-0153 Đ1 mục 3). Ba câu tĩnh; CHẠY TRONG MỘT `db.batch` do cap-ve.ts dựng: UPDATE vé → INSERT phân bổ → (nhật ký, gác `changes() > 0`).
// Lô đúng loại khách ra trước, hết mới sang lô dùng chung (ADR-0157 Đ2), để đơn nhiều loại khách không bị báo thiếu oan; trong mỗi nhóm theo hạn gần nhất.
// Tự giới hạn bằng chính SQL: số vé lấy = max(0, cần − đang giữ của dịch vụ/nhóm đó LÚC CHẠY) nên hai lô soạn cùng lúc không thể giữ thừa (D1 chạy từng lô trọn vẹn).
// KHÔNG đọc `audit_log` (module nghiêm): cổng là chính trạng thái vé.
const GIU_VE = defineSql(
  "ve-dien-tu",
  "giu_ve",
  `UPDATE vdt_ticket SET status = 'ALLOCATED', updated_at = ?6, updated_by = ?7
   WHERE id IN (
     SELECT t.id FROM vdt_ticket t JOIN vdt_batch b ON b.id = t.batch_id
     WHERE b.catalog_code = ?1 AND b.pax_group IN (?2, 'ALL') AND b.source = ?8 AND b.status = 'ACTIVE' AND t.status = 'AVAILABLE' AND t.stored_at IS NOT NULL AND t.valid_from <= ?3 AND t.valid_to >= ?3
     ORDER BY b.pax_group = 'ALL', t.valid_to, t.id
     LIMIT max(0, ?4 - (SELECT count(*) FROM vdt_allocation a WHERE a.order_service_id = ?5 AND a.pax_group = ?2 AND a.released_at IS NULL)))`,
);
const GHI_PHAN_BO = defineSql(
  "ve-dien-tu",
  "ghi_phan_bo",
  `INSERT INTO vdt_allocation (id, ticket_id, order_id, order_service_id, pax_group, slot_no, allocated_at, allocated_by, created_at, created_by, updated_at, updated_by)
   SELECT lower(hex(randomblob(16))), x.id, ?3, ?4, ?2,
          x.rn + (SELECT COALESCE(MAX(a.slot_no), 0) FROM vdt_allocation a WHERE a.order_service_id = ?4 AND a.pax_group = ?2 AND a.released_at IS NULL),
          ?5, ?6, ?5, ?6, ?5, ?6
   FROM (SELECT t.id AS id, ROW_NUMBER() OVER (ORDER BY t.valid_to, t.id) AS rn
         FROM vdt_ticket t JOIN vdt_batch b ON b.id = t.batch_id
         WHERE t.status = 'ALLOCATED' AND t.updated_at = ?5 AND b.catalog_code = ?1 AND b.pax_group IN (?2, 'ALL')
           AND NOT EXISTS (SELECT 1 FROM vdt_allocation a WHERE a.ticket_id = t.id AND a.released_at IS NULL)) x
   WHERE x.rn <= max(0, ?7 - (SELECT count(*) FROM vdt_allocation a WHERE a.order_service_id = ?4 AND a.pax_group = ?2 AND a.released_at IS NULL))`,
);
const DEM_DANG_GIU = defineSql(
  "ve-dien-tu",
  "dem_dang_giu",
  "SELECT pax_group, count(*) AS so FROM vdt_allocation WHERE order_service_id = ?1 AND released_at IS NULL GROUP BY pax_group",
);

/** `nguonVe`: ô «Vé do ai phát» của dịch vụ LÚC GIỮ (ADR-0175 Đ1.5) — chỉ giữ vé từ lô cùng nguồn. Bắt buộc, không có mặc định ở module này. */
export interface GiuChoVe { catalogCode: string; nhom: string; ngayDi: string; can: number; orderId: string; serviceId: string; at: string; by: string | null; nguonVe: NguonVe }

/** Câu UPDATE vé: AVAILABLE → ALLOCATED (chưa chạy). */
export const cauGiuVe = (db: D1Database, p: GiuChoVe): D1PreparedStatement => db.prepare(GIU_VE).bind(p.catalogCode, p.nhom, p.ngayDi, p.can, p.serviceId, p.at, p.by, p.nguonVe);
/** Câu INSERT phân bổ cho mọi vé vừa chuyển ALLOCATED mà chưa có chỗ (chưa chạy). */
export const cauGhiPhanBo = (db: D1Database, p: GiuChoVe): D1PreparedStatement => db.prepare(GHI_PHAN_BO).bind(p.catalogCode, p.nhom, p.orderId, p.serviceId, p.at, p.by, p.can);

/** Số vé đang giữ của một dòng dịch vụ theo nhóm (đếm, không mã vé). */
export const demDangGiu = async (db: D1Database, serviceId: string): Promise<Record<string, number>> => {
  const { results } = await db.prepare(DEM_DANG_GIU).bind(serviceId).all<{ pax_group: string; so: number }>();
  return Object.fromEntries(results.map((r) => [r.pax_group, r.so]));
};

// ===== Trả vé (ADR-0153 Đ1 mục 6). Hai câu tĩnh + nhật ký gác `changes() > 0` sau câu vé; chạy TRONG lô huỷ / sửa của orders (Task 5).
// Chọn dòng trả: theo nhóm (khi giảm số khách) — vé CHƯA lộ trước, vị trí lớn trước; `?5` = số cần giữ lại, `?6` = 1 nếu CHỈ được trả vé chưa lộ (giảm số khách), 0 nếu trả hết (huỷ).
const TRA_PHAN_BO = defineSql(
  "ve-dien-tu",
  "tra_phan_bo",
  `UPDATE vdt_allocation SET released_at = ?3, release_reason = ?4, updated_at = ?3, updated_by = ?7
   WHERE id IN (
     SELECT a.id FROM vdt_allocation a
     WHERE a.order_id = ?1 AND a.released_at IS NULL AND (?2 IS NULL OR a.order_service_id = ?2) AND a.pax_group = ?8 AND (?6 = 0 OR a.revealed_at IS NULL)
     ORDER BY (a.revealed_at IS NULL) DESC, a.slot_no DESC
     LIMIT max(0, (SELECT count(*) FROM vdt_allocation c WHERE c.order_id = ?1 AND c.released_at IS NULL AND (?2 IS NULL OR c.order_service_id = ?2) AND c.pax_group = ?8) - ?5))
     AND (?9 IS NULL OR EXISTS (SELECT 1 FROM v_ord_order_state s WHERE s.id = ?1 AND s.status = ?9))`,
);
// Vé chỉ về kho khi KHÔNG còn phân bổ đang mở: một lô cân lại nhiều dịch vụ cùng `at` có thể trả vé ở dịch vụ này rồi cấp lại đúng vé đó cho dịch vụ khác (người kiểm 01/11).
const TRA_VE_VE_KHO = defineSql(
  "ve-dien-tu",
  "tra_ve_ve_kho",
  `UPDATE vdt_ticket SET updated_at = ?3, updated_by = ?4,
          status = CASE WHEN EXISTS (SELECT 1 FROM vdt_allocation r WHERE r.ticket_id = vdt_ticket.id AND r.revealed_at IS NOT NULL) OR valid_to < ?5 THEN 'VOID' ELSE 'AVAILABLE' END
   WHERE status = 'ALLOCATED' AND id IN (SELECT ticket_id FROM vdt_allocation WHERE order_id = ?1 AND released_at = ?3 AND release_reason = ?2)
     AND NOT EXISTS (SELECT 1 FROM vdt_allocation o WHERE o.ticket_id = vdt_ticket.id AND o.released_at IS NULL)`,
);
const DEM_TRA = defineSql(
  "ve-dien-tu",
  "dem_tra",
  `SELECT pax_group, count(*) AS dang_giu, sum(revealed_at IS NULL) AS chua_lo FROM vdt_allocation
   WHERE order_id = ?1 AND released_at IS NULL AND (?2 IS NULL OR order_service_id = ?2) GROUP BY pax_group`,
);

// Trả vé LỆCH NGÀY (V1 kiểm toán 14/11): dịch vụ của đơn ĐÃ XÁC NHẬN dời ngày đi; phân bổ đang mở mà vé không còn trùm ngày mới thì đóng (lý do GIAM_SO_KHACH — CHECK của bảng không có mã
// lý do riêng và không có migration cho việc này). Vé CHƯA lộ về kho / vé ĐÃ lộ sang VOID là việc của `TRA_VE_VE_KHO` (cùng `at` + lý do). Vé ĐÃ DÙNG (lượt quét DA_TINH chưa bỏ) không đụng.
// Cổng trạng thái đơn `?6` như `TRA_PHAN_BO`: chỉ trả khi đơn còn `confirmed` (lệnh dời ngày chạy SAU lô nên đơn vừa huỷ thì không trả nhầm).
const TRA_PHAN_BO_LECH_NGAY = defineSql(
  "ve-dien-tu",
  "tra_phan_bo_lech_ngay",
  `UPDATE vdt_allocation SET released_at = ?3, release_reason = 'GIAM_SO_KHACH', updated_at = ?3, updated_by = ?4
   WHERE order_id = ?1 AND order_service_id = ?2 AND released_at IS NULL
     AND ticket_id IN (SELECT t.id FROM vdt_ticket t WHERE t.valid_from > ?5 OR t.valid_to < ?5)
     AND NOT EXISTS (SELECT 1 FROM vdt_scan s WHERE s.ticket_id = vdt_allocation.ticket_id AND s.ket_qua = 'DA_TINH' AND s.voided_at IS NULL)
     AND EXISTS (SELECT 1 FROM v_ord_order_state o WHERE o.id = ?1 AND o.status = ?6)`,
);
export const cauTraPhanBoLechNgay = (db: D1Database, p: { orderId: string; serviceId: string; at: string; by: string | null; ngayDi: string }): D1PreparedStatement =>
  db.prepare(TRA_PHAN_BO_LECH_NGAY).bind(p.orderId, p.serviceId, p.at, p.by, p.ngayDi, "confirmed");
export interface TraVeNhom { orderId: string; serviceId: string | null; nhom: string; lyDo: string; at: string; by: string | null; conLai: number; chiVeChuaLo: boolean;
  /** Cổng trạng thái đơn (view công bố `v_ord_order_state` của orders): chỉ trả khi đơn ĐANG ở trạng thái này — lô huỷ thua thì không trả nhầm vé của đơn còn sống. null = không cổng. */
  chiKhiDon: "cancelled" | "draft" | null }
export const cauTraPhanBo = (db: D1Database, p: TraVeNhom): D1PreparedStatement =>
  db.prepare(TRA_PHAN_BO).bind(p.orderId, p.serviceId, p.at, p.lyDo, p.conLai, p.chiVeChuaLo ? 1 : 0, p.by, p.nhom, p.chiKhiDon);
export const cauVeVeKho = (db: D1Database, p: { orderId: string; lyDo: string; at: string; by: string | null; homNay: string }): D1PreparedStatement =>
  db.prepare(TRA_VE_VE_KHO).bind(p.orderId, p.lyDo, p.at, p.by, p.homNay);
/** Đếm vé đang giữ của đơn (tuỳ chọn một dòng dịch vụ) theo nhóm: tổng và số CHƯA lộ — để biết có cảnh báo «vé đã giao còn thừa» hay không. */
export const demTraTheoNhom = async (db: D1Database, orderId: string, serviceId: string | null): Promise<Record<string, { dangGiu: number; chuaLo: number }>> => {
  const { results } = await db.prepare(DEM_TRA).bind(orderId, serviceId).all<{ pax_group: string; dang_giu: number; chua_lo: number }>();
  return Object.fromEntries(results.map((r) => [r.pax_group, { dangGiu: r.dang_giu, chuaLo: r.chua_lo ?? 0 }]));
};

// ===== Kho tệp (ADR-0153 Đ1 mục 7; khuôn feedback/repository.ts của ADR-0144). Dòng vé chèn trước với `stored_at` rỗng ("tải dở dang"); chỉ vé ĐÃ lưu vào kho (`stored_at`
// có giá trị) mới được giữ chỗ (xem GIU_VE). Thu hồi = đặt `purged_at` + `VOID`; đối tượng R2 xoá SAU, `r2_deleted_at` ghi khi đã xoá (còn rỗng = "chờ xoá", thấy được và chạy lại được).
const LIST_VE_CHO_DAT = defineSql(
  "ve-dien-tu",
  "list_ve_cho_dat",
  "SELECT id, storage_key, content_kind FROM vdt_ticket WHERE batch_id = ?1 AND stored_at IS NULL AND purged_at IS NULL ORDER BY id",
);
const DANH_DAU_DA_LUU = defineSql("ve-dien-tu", "danh_dau_da_luu", "UPDATE vdt_ticket SET stored_at = ?2, updated_at = ?2 WHERE id = ?1 AND stored_at IS NULL AND purged_at IS NULL");
const DAT_CHO_XOA = defineSql(
  "ve-dien-tu",
  "dat_cho_xoa",
  // Chỉ thu hồi vé KHÔNG còn phân bổ mở: vé đang giữ cho đơn phải được trả đúng đường (soanTraVe, lý do THU_HOI) — không để phân bổ «ma» trỏ vào vé đã VOID.
  "UPDATE vdt_ticket SET purged_at = ?2, status = 'VOID', updated_at = ?2, updated_by = ?3 WHERE id = ?1 AND purged_at IS NULL AND NOT EXISTS (SELECT 1 FROM vdt_allocation a WHERE a.ticket_id = ?1 AND a.released_at IS NULL)",
);
// Rút vé CHƯA TỪNG phát ra khỏi kho (ADR-0156 Đ2 mục 2): như thu hồi, thêm dấu `withdrawn_at` nên mã và băm được nhập lại. Trigger `vdt_ticket_withdrawn_guard` chặn đặt dấu cho vé từng có phân bổ.
const RUT_VE_CHUA_PHAT = defineSql(
  "ve-dien-tu",
  "rut_ve_chua_phat",
  "UPDATE vdt_ticket SET purged_at = COALESCE(purged_at, ?2), withdrawn_at = ?2, status = 'VOID', updated_at = ?2, updated_by = ?3 WHERE id = ?1 AND withdrawn_at IS NULL AND NOT EXISTS (SELECT 1 FROM vdt_allocation a WHERE a.ticket_id = ?1)",
);
const LIST_CHO_XOA = defineSql(
  "ve-dien-tu",
  "list_cho_xoa",
  "SELECT id, storage_key FROM vdt_ticket WHERE purged_at IS NOT NULL AND r2_deleted_at IS NULL AND purged_at <= ?1 ORDER BY purged_at, id LIMIT ?2",
);
const DANH_DAU_DA_XOA_R2 = defineSql("ve-dien-tu", "danh_dau_da_xoa_r2", "UPDATE vdt_ticket SET r2_deleted_at = ?2, updated_at = ?2 WHERE id = ?1 AND r2_deleted_at IS NULL");

export interface VeChoDat { id: string; storage_key: string; content_kind: string }
export interface VeCanXoa { id: string; storage_key: string }
export const listVeChoDat = async (db: D1Database, batchId: string): Promise<VeChoDat[]> => (await db.prepare(LIST_VE_CHO_DAT).bind(batchId).all<VeChoDat>()).results;
export const danhDauDaLuu = async (db: D1Database, id: string, at: string): Promise<number> => (await db.prepare(DANH_DAU_DA_LUU).bind(id, at).run()).meta.changes;
/** Câu thu hồi (chưa chạy) — người gọi gộp với nhật ký trong một lô. */
export const cauDatChoXoa = (db: D1Database, id: string, at: string, by: string | null): D1PreparedStatement => db.prepare(DAT_CHO_XOA).bind(id, at, by);
export const cauRutVeChuaPhat = (db: D1Database, id: string, at: string, by: string | null): D1PreparedStatement => db.prepare(RUT_VE_CHUA_PHAT).bind(id, at, by);
export const listChoXoa = async (db: D1Database, truocMoc: string, gioiHan: number): Promise<VeCanXoa[]> => (await db.prepare(LIST_CHO_XOA).bind(truocMoc, gioiHan).all<VeCanXoa>()).results;
export const danhDauDaXoaR2 = async (db: D1Database, id: string, at: string): Promise<number> => (await db.prepare(DANH_DAU_DA_XOA_R2).bind(id, at).run()).meta.changes;

// ===== Nhập lô (ADR-0153; Task 4c). Lô tạo PENDING, thêm vé từng đợt (dòng vé `stored_at` rỗng tới khi kho nhận), xác nhận ⇒ ACTIVE (mới được giữ chỗ).
const CHEN_LO = defineSql(
  "ve-dien-tu",
  "chen_lo",
  `INSERT INTO vdt_batch (id, catalog_code, pax_group, printed_name, status, source, support_phone, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?4, 'PENDING', ?7, ?8, ?5, ?6, ?5, ?6)`,
);
const DOC_LO = defineSql("ve-dien-tu", "doc_lo", "SELECT id, catalog_code, pax_group, printed_name, status, source FROM vdt_batch WHERE id = ?1");
const CHEN_VE = defineSql(
  "ve-dien-tu",
  "chen_ve",
  `INSERT INTO vdt_ticket (id, batch_id, ticket_code, valid_from, valid_to, slot_time, storage_key, content_kind, byte_size, content_hash, status, created_at, created_by, updated_at, updated_by, serial)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'AVAILABLE', ?11, ?12, ?11, ?12, ?13
   WHERE EXISTS (SELECT 1 FROM vdt_batch b WHERE b.id = ?2 AND b.status = 'PENDING')
     AND NOT EXISTS (SELECT 1 FROM vdt_ticket t WHERE (t.withdrawn_at IS NULL OR t.opened_at IS NOT NULL) AND (t.ticket_code = ?3 OR t.content_hash = ?10))
     AND NOT EXISTS (SELECT 1 FROM vdt_ticket t WHERE t.serial = ?13)
     AND NOT EXISTS (SELECT 1 FROM vdt_ticket t WHERE t.opened_at IS NOT NULL AND (length(t.ticket_code) = 36 AND length(?3) = 36 AND t.ticket_code NOT GLOB '*[^0-9]*' AND ?3 NOT GLOB '*[^0-9]*' AND substr(t.ticket_code, -12) = substr(?3, -12)))`,
);
const MA_VE_DA_CO = defineSql("ve-dien-tu", "ma_ve_da_co", "SELECT ticket_code FROM vdt_ticket WHERE withdrawn_at IS NULL AND ticket_code IN (SELECT value FROM json_each(?1))");
// Trùng mã hoặc trùng số S/N với vé đã mở (nhà cung cấp có thể phát lại chuỗi khác cho cùng S/N). Trả chính mã được hỏi.
const MA_VE_DA_MO = defineSql(
  "ve-dien-tu",
  "ma_ve_da_mo",
  `SELECT j.value AS ticket_code FROM json_each(?1) j
   WHERE EXISTS (SELECT 1 FROM vdt_ticket t WHERE t.opened_at IS NOT NULL AND (t.ticket_code = j.value OR (length(t.ticket_code) = 36 AND length(j.value) = 36 AND t.ticket_code NOT GLOB '*[^0-9]*' AND j.value NOT GLOB '*[^0-9]*' AND substr(t.ticket_code, -12) = substr(j.value, -12))))`,
);
const BAM_DA_MO = defineSql("ve-dien-tu", "bam_da_mo", "SELECT content_hash FROM vdt_ticket WHERE opened_at IS NOT NULL AND content_hash IN (SELECT value FROM json_each(?1))");
const BAM_DA_CO = defineSql("ve-dien-tu", "bam_da_co", "SELECT content_hash FROM vdt_ticket WHERE withdrawn_at IS NULL AND content_hash IN (SELECT value FROM json_each(?1))");
// Bỏ lô (ADR-0156 Đ2 mục 3): chỉ lô chưa có vé nào TỪNG được giữ chỗ (kể cả đã trả). Một lô: lô → nhật ký (`changes() > 0`) → vé; câu vé gác bằng chính dấu của câu lô nên lô thua thì không rút vé nào.
const BO_LO = defineSql(
  "ve-dien-tu",
  "bo_lo",
  `UPDATE vdt_batch SET status = 'VOID', last_cmd_id = ?4, updated_at = ?2, updated_by = ?3
   WHERE id = ?1 AND status <> 'VOID' AND NOT EXISTS (SELECT 1 FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id WHERE t.batch_id = ?1)`,
);
const RUT_VE_CUA_LO = defineSql(
  "ve-dien-tu",
  "rut_ve_cua_lo",
  `UPDATE vdt_ticket SET purged_at = COALESCE(purged_at, ?2), withdrawn_at = ?2, status = 'VOID', updated_at = ?2, updated_by = ?3
   WHERE batch_id = ?1 AND withdrawn_at IS NULL AND EXISTS (SELECT 1 FROM vdt_batch b WHERE b.id = ?1 AND b.status = 'VOID' AND b.last_cmd_id = ?4)`,
);
// Lô dở lên đầu: lô dở không bán được và là lối ra duy nhất của nó, nên không được để trôi khỏi danh sách có giới hạn. Lô dở bỏ dần thì lô sau tự lộ ra.
const DS_LO_BO_DUOC = defineSql(
  "ve-dien-tu",
  "ds_lo_bo_duoc",
  `SELECT b.id, b.catalog_code, b.pax_group, b.printed_name, b.status, b.source, b.created_at,
          (SELECT count(*) FROM vdt_ticket t WHERE t.batch_id = b.id AND t.stored_at IS NOT NULL AND t.purged_at IS NULL) AS so_ve
   FROM vdt_batch b
   WHERE b.status <> 'VOID' AND b.source IN (SELECT value FROM json_each(?2)) AND NOT EXISTS (SELECT 1 FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id WHERE t.batch_id = b.id)
   ORDER BY (b.status = 'PENDING') DESC, b.created_at DESC, b.id LIMIT ?1`,
);
// ADR-0217 Phần B: mọi lô chưa huỷ kèm cờ `da_cap` (có suất từng được cấp) — để màn kho mở được cả lô đã cấp. Mặc định `DS_LO_BO_DUOC` giữ nguyên.
const DS_LO_TAT_CA = defineSql(
  "ve-dien-tu",
  "ds_lo_tat_ca",
  `SELECT b.id, b.catalog_code, b.pax_group, b.printed_name, b.status, b.source, b.created_at,
          (SELECT count(*) FROM vdt_ticket t WHERE t.batch_id = b.id AND t.stored_at IS NOT NULL AND t.purged_at IS NULL) AS so_ve,
          EXISTS (SELECT 1 FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id WHERE t.batch_id = b.id) AS da_cap
   FROM vdt_batch b
   WHERE b.status <> 'VOID' AND b.source IN (SELECT value FROM json_each(?2))
   ORDER BY (b.status = 'PENDING') DESC, b.created_at DESC, b.id LIMIT ?1 OFFSET ?3`,
);
// Bộ lọc «Lô trong kho» (kế hoạch 16 việc 21/11, Việc 4): khoá + chữ của MỌI lô chưa huỷ thuộc các nguồn được xem, CÙNG thứ tự `DS_LO_TAT_CA`. Route lọc bằng luật chung
// src/shared/loc-dich-vu-kho.ts (tìm không phân biệt dấu — SQLite `LIKE` chỉ gộp hoa thường chữ ASCII) rồi mới cắt trang, sau đó đọc đủ cột của ≤ 50 lô bằng `LO_THEO_ID`.
const KHOA_LO_TAT_CA = defineSql(
  "ve-dien-tu",
  "khoa_lo_tat_ca",
  `SELECT b.id, b.catalog_code, b.printed_name FROM vdt_batch b
   WHERE b.status <> 'VOID' AND b.source IN (SELECT value FROM json_each(?1))
   ORDER BY (b.status = 'PENDING') DESC, b.created_at DESC, b.id`,
);
// Đủ cột như `DS_LO_TAT_CA` cho một danh sách id (một trang đã lọc); gác nguồn và trạng thái lần nữa (lô vừa huỷ giữa hai câu thì rơi khỏi trang). Route tự xếp lại theo thứ tự id.
const LO_THEO_ID = defineSql(
  "ve-dien-tu",
  "lo_theo_id",
  `SELECT b.id, b.catalog_code, b.pax_group, b.printed_name, b.status, b.source, b.created_at,
          (SELECT count(*) FROM vdt_ticket t WHERE t.batch_id = b.id AND t.stored_at IS NOT NULL AND t.purged_at IS NULL) AS so_ve,
          EXISTS (SELECT 1 FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id WHERE t.batch_id = b.id) AS da_cap
   FROM vdt_batch b
   WHERE b.id IN (SELECT value FROM json_each(?1)) AND b.status <> 'VOID' AND b.source IN (SELECT value FROM json_each(?2))`,
);
// Lô đã huỷ gần đây (chủ quyết 2/11/2026): để tra cứu. Mã đầy đủ KHÔNG ra khỏi câu đọc; không khoá kho, không dấu vân. Vé chưa từng vào kho (`stored_at` rỗng) không tính; lô không có vé nào vào kho (trang tự huỷ lô nhập hỏng hết) không hiện vì không có gì để tra.
// Lúc huỷ và mã người huỷ lấy từ `updated_*` của lô (tên do route đổi qua `nhanNhanVien` được tiêm, không thêm cạnh sang staff): lô VOID không còn câu nào ghi (`SUA_MA_TOUR`, `KICH_HOAT_LO`, `BO_LO` đều gác trạng thái, trigger `vdt_batch_one_way` chặn đổi lại).
const DS_LO_DA_HUY = defineSql(
  "ve-dien-tu",
  "ds_lo_da_huy",
  `SELECT b.id, b.catalog_code, b.pax_group, b.printed_name, b.source, b.updated_at AS huy_luc, b.updated_by AS huy_boi,
          t.id AS ve_id, CASE WHEN length(t.ticket_code) > 4 THEN substr(t.ticket_code, -4) ELSE '' END AS duoi_ma, t.valid_from, t.valid_to, t.opened_at, t.r2_deleted_at,
          (EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND s.ticket_code = t.ticket_code)
           OR EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND s.content_hash = t.content_hash)
           OR EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND (length(s.ticket_code) = 36 AND length(t.ticket_code) = 36 AND s.ticket_code NOT GLOB '*[^0-9]*' AND t.ticket_code NOT GLOB '*[^0-9]*' AND substr(s.ticket_code, -12) = substr(t.ticket_code, -12)))) AS da_nhap_lai
   FROM (SELECT * FROM vdt_batch x WHERE x.status = 'VOID' AND x.updated_at >= ?1 AND x.source IN (SELECT value FROM json_each(?3)) AND EXISTS (SELECT 1 FROM vdt_ticket v WHERE v.batch_id = x.id AND v.stored_at IS NOT NULL) ORDER BY x.updated_at DESC, x.id LIMIT ?2) b
   JOIN vdt_ticket t ON t.batch_id = b.id AND t.stored_at IS NOT NULL
   ORDER BY b.updated_at DESC, b.id, t.valid_from, t.id`,
);
// Mở ảnh vé của lô đã huỷ (chủ quyết 2/11/2026): trong hạn lưu, vé đã vào kho, ảnh chưa xoá. `MO_ANH_VE` tự gác lại cả ở câu ghi, vì nhập lại có thể chen giữa lúc đọc và lúc ghi;
// `CHEN_VE` gác chiều ngược lại. D1 chạy tuần tự nên hai câu không thể cùng thắng.
const DOC_VE_LO_HUY = defineSql(
  "ve-dien-tu",
  "doc_ve_lo_huy",
  `SELECT t.id, t.storage_key, t.content_kind, t.opened_at, b.source,
          (EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND s.ticket_code = t.ticket_code)
           OR EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND s.content_hash = t.content_hash)
           OR EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND (length(s.ticket_code) = 36 AND length(t.ticket_code) = 36 AND s.ticket_code NOT GLOB '*[^0-9]*' AND t.ticket_code NOT GLOB '*[^0-9]*' AND substr(s.ticket_code, -12) = substr(t.ticket_code, -12)))) AS da_nhap_lai
   FROM vdt_ticket t JOIN vdt_batch b ON b.id = t.batch_id
   WHERE t.id = ?1 AND t.withdrawn_at IS NOT NULL AND t.stored_at IS NOT NULL AND t.r2_deleted_at IS NULL AND b.status = 'VOID' AND b.updated_at >= ?2`,
);
const MO_ANH_VE = defineSql(
  "ve-dien-tu",
  "mo_anh_ve",
  `UPDATE vdt_ticket SET opened_at = ?2, opened_by = ?3, updated_at = ?2, updated_by = ?3
   WHERE id = ?1 AND opened_at IS NULL AND withdrawn_at IS NOT NULL AND stored_at IS NOT NULL AND r2_deleted_at IS NULL
     AND EXISTS (SELECT 1 FROM vdt_batch b WHERE b.id = vdt_ticket.batch_id AND b.status = 'VOID' AND b.updated_at >= ?4)
     AND NOT EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND s.ticket_code = vdt_ticket.ticket_code)
     AND NOT EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND s.content_hash = vdt_ticket.content_hash)
     AND NOT EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND (length(s.ticket_code) = 36 AND length(vdt_ticket.ticket_code) = 36 AND s.ticket_code NOT GLOB '*[^0-9]*' AND vdt_ticket.ticket_code NOT GLOB '*[^0-9]*' AND substr(s.ticket_code, -12) = substr(vdt_ticket.ticket_code, -12)))`,
);
const DOC_TRAN_LO = defineSql("ve-dien-tu", "doc_tran_lo", "SELECT batch_limit, version FROM vdt_setting WHERE id = 'default'");
const DOI_TRAN_LO = defineSql(
  "ve-dien-tu",
  "doi_tran_lo",
  "UPDATE vdt_setting SET batch_limit = ?1, version = version + 1, updated_at = ?3, updated_by = ?4 WHERE id = 'default' AND version = ?2",
);
const KICH_HOAT_LO = defineSql(
  "ve-dien-tu",
  "kich_hoat_lo",
  `UPDATE vdt_batch SET status = 'ACTIVE', updated_at = ?2, updated_by = ?3
   WHERE id = ?1 AND status = 'PENDING' AND EXISTS (SELECT 1 FROM vdt_ticket t WHERE t.batch_id = ?1 AND t.stored_at IS NOT NULL AND t.purged_at IS NULL)`,
);
const DEM_VE_CUA_LO = defineSql(
  "ve-dien-tu",
  "dem_ve_cua_lo",
  "SELECT sum(withdrawn_at IS NULL) AS tong, sum(stored_at IS NOT NULL AND purged_at IS NULL) AS da_luu FROM vdt_ticket WHERE batch_id = ?1",
);
const SUA_MA_TOUR = defineSql("ve-dien-tu", "sua_ma_tour", "UPDATE vdt_batch SET catalog_code = ?2, updated_at = ?3, updated_by = ?4 WHERE id = ?1 AND status <> 'VOID'");
const THONG_KE_KHO = defineSql(
  "ve-dien-tu",
  "thong_ke_kho",
  `SELECT b.catalog_code AS catalog_code, b.pax_group AS pax_group, b.source AS source,
          sum(t.status = 'AVAILABLE' AND t.stored_at IS NOT NULL AND t.valid_to >= ?1) AS con_trong,
          sum(t.status = 'AVAILABLE' AND t.stored_at IS NOT NULL AND t.valid_to >= ?1 AND t.valid_to <= ?2) AS sap_het_han,
          sum(t.status = 'ALLOCATED') AS da_giu,
          sum(EXISTS (SELECT 1 FROM vdt_allocation a JOIN vdt_delivery d ON d.allocation_id = a.id WHERE a.ticket_id = t.id)) AS da_giao
   FROM vdt_ticket t JOIN vdt_batch b ON b.id = t.batch_id
   WHERE b.status = 'ACTIVE' AND b.source IN (SELECT value FROM json_each(?3)) GROUP BY b.catalog_code, b.pax_group, b.source ORDER BY b.catalog_code, b.pax_group, b.source`,
);

export interface LoRow { id: string; catalog_code: string; pax_group: string; printed_name: string; status: string; source: NguonVe }
export interface VeMoi { id: string; batchId: string; soSeri: string; maVe: string; tuNgay: string; denNgay: string; gio: string | null; khoa: string; loaiNoiDung: string; coBytes: number; bam: string; at: string; by: string | null }
export interface DongKho { catalog_code: string; pax_group: string; source: NguonVe; con_trong: number; sap_het_han: number; da_giu: number; da_giao: number }

/** `soHoTro` (ADR-0231): bản chụp hotline in trên vé của lô Tour Đảo, dạng chuẩn; null với lô hãng ngoài hoặc trình duyệt cũ không gửi. */
export const cauChenLo = (db: D1Database, p: { id: string; catalogCode: string; nhom: string; tenSanPham: string; at: string; by: string | null; nguon: NguonVe; soHoTro: string | null }): D1PreparedStatement =>
  db.prepare(CHEN_LO).bind(p.id, p.catalogCode, p.nhom, p.tenSanPham, p.at, p.by, p.nguon, p.soHoTro);
export const docLo = (db: D1Database, id: string): Promise<LoRow | null> => db.prepare(DOC_LO).bind(id).first<LoRow>();
/** Chèn một vé vào lô PENDING; trùng mã vé hoặc lô không còn PENDING ⇒ câu không chèn gì (changes 0). */
export const cauChenVe = (db: D1Database, v: VeMoi): D1PreparedStatement =>
  db.prepare(CHEN_VE).bind(v.id, v.batchId, v.maVe, v.tuNgay, v.denNgay, v.gio, v.khoa, v.loaiNoiDung, v.coBytes, v.bam, v.at, v.by, v.soSeri);
export const maVeDaCo = async (db: D1Database, ma: readonly string[]): Promise<Set<string>> =>
  new Set((await db.prepare(MA_VE_DA_CO).bind(JSON.stringify(ma)).all<{ ticket_code: string }>()).results.map((r) => r.ticket_code));
export const maVeDaMo = async (db: D1Database, ma: readonly string[]): Promise<Set<string>> =>
  new Set((await db.prepare(MA_VE_DA_MO).bind(JSON.stringify(ma)).all<{ ticket_code: string }>()).results.map((r) => r.ticket_code));
export const bamDaCo = async (db: D1Database, bam: readonly string[]): Promise<Set<string>> =>
  new Set((await db.prepare(BAM_DA_CO).bind(JSON.stringify(bam)).all<{ content_hash: string }>()).results.map((r) => r.content_hash));
export const bamDaMo = async (db: D1Database, bam: readonly string[]): Promise<Set<string>> =>
  new Set((await db.prepare(BAM_DA_MO).bind(JSON.stringify(bam)).all<{ content_hash: string }>()).results.map((r) => r.content_hash));
/** `lenh`: dấu lệnh của lần Bỏ lô này; câu rút vé chỉ chạy khi chính lệnh này thắng (khuôn `last_cmd_id`, không so mốc thời gian). */
export const cauBoLo = (db: D1Database, id: string, at: string, by: string | null, lenh: string): D1PreparedStatement => db.prepare(BO_LO).bind(id, at, by, lenh);
export const cauRutVeCuaLo = (db: D1Database, id: string, at: string, by: string | null, lenh: string): D1PreparedStatement => db.prepare(RUT_VE_CUA_LO).bind(id, at, by, lenh);
export interface LoBoDuoc { id: string; catalog_code: string; pax_group: string; printed_name: string; status: string; source: NguonVe; created_at: string; so_ve: number }
/** `nguon`: chỉ các nguồn người gọi được xem (lọc NGAY TRONG câu, để giới hạn số dòng không bị lô nguồn khác chiếm chỗ). */
export interface LoTatCa extends LoBoDuoc { da_cap: number }
/** `boQua` = số dòng bỏ qua (chia trang, ADR-0217 chủ chốt 18/11); trang sau nhận `gioiHan + 1` dòng để biết còn trang sau. */
export const dsLoTatCa = async (db: D1Database, gioiHan: number, nguon: readonly NguonVe[], boQua = 0): Promise<LoTatCa[]> => (await db.prepare(DS_LO_TAT_CA).bind(gioiHan, JSON.stringify(nguon), boQua).all<LoTatCa>()).results;
/** Việc 4: khoá + chữ của mọi lô chưa huỷ (để lọc trước khi chia trang). */
export const dsKhoaLoTatCa = async (db: D1Database, nguon: readonly NguonVe[]): Promise<{ id: string; catalog_code: string; printed_name: string }[]> =>
  (await db.prepare(KHOA_LO_TAT_CA).bind(JSON.stringify(nguon)).all<{ id: string; catalog_code: string; printed_name: string }>()).results;
/** Việc 4: đủ cột của các lô theo id, GIỮ thứ tự `ids` (id không còn hợp lệ thì bỏ). */
export const dsLoTheoId = async (db: D1Database, ids: readonly string[], nguon: readonly NguonVe[]): Promise<LoTatCa[]> => {
  if (ids.length === 0) return [];
  const theoId = new Map((await db.prepare(LO_THEO_ID).bind(JSON.stringify(ids), JSON.stringify(nguon)).all<LoTatCa>()).results.map((r) => [r.id, r]));
  return ids.flatMap((id) => theoId.get(id) ?? []);
};
export const dsLoBoDuoc = async (db: D1Database, gioiHan: number, nguon: readonly NguonVe[]): Promise<LoBoDuoc[]> => (await db.prepare(DS_LO_BO_DUOC).bind(gioiHan, JSON.stringify(nguon)).all<LoBoDuoc>()).results;
/** Mỗi dòng một vé. */
export interface DongLoDaHuy { id: string; catalog_code: string; pax_group: string; printed_name: string; source: NguonVe; huy_luc: string; huy_boi: string | null; ve_id: string; duoi_ma: string; valid_from: string; valid_to: string; opened_at: string | null; r2_deleted_at: string | null; da_nhap_lai: number }
export const dsLoDaHuy = async (db: D1Database, tuLuc: string, gioiHan: number, nguon: readonly NguonVe[]): Promise<DongLoDaHuy[]> => (await db.prepare(DS_LO_DA_HUY).bind(tuLuc, gioiHan, JSON.stringify(nguon)).all<DongLoDaHuy>()).results;
export interface VeLoHuy { id: string; storage_key: string; content_kind: string; opened_at: string | null; source: NguonVe; da_nhap_lai: number }
export const docVeLoHuy = (db: D1Database, id: string, tuLuc: string): Promise<VeLoHuy | null> => db.prepare(DOC_VE_LO_HUY).bind(id, tuLuc).first<VeLoHuy>();
export const cauMoAnhVe = (db: D1Database, id: string, at: string, by: string, tuLuc: string): D1PreparedStatement => db.prepare(MO_ANH_VE).bind(id, at, by, tuLuc);
export const docCaiDatVe = (db: D1Database): Promise<{ batch_limit: number; version: number } | null> => db.prepare(DOC_TRAN_LO).first<{ batch_limit: number; version: number }>();
export const cauDoiTranLo = (db: D1Database, p: { tranLo: number; version: number; at: string; by: string | null }): D1PreparedStatement => db.prepare(DOI_TRAN_LO).bind(p.tranLo, p.version, p.at, p.by);
export const cauKichHoatLo = (db: D1Database, id: string, at: string, by: string | null): D1PreparedStatement => db.prepare(KICH_HOAT_LO).bind(id, at, by);
export const demVeCuaLo = async (db: D1Database, id: string): Promise<{ tong: number; daLuu: number }> => {
  const r = await db.prepare(DEM_VE_CUA_LO).bind(id).first<{ tong: number | null; da_luu: number | null }>();
  return { tong: r?.tong ?? 0, daLuu: r?.da_luu ?? 0 };
};
export const cauSuaMaTour = (db: D1Database, id: string, maTour: string, at: string, by: string | null): D1PreparedStatement => db.prepare(SUA_MA_TOUR).bind(id, maTour, at, by);
export const thongKeKho = async (db: D1Database, homNay: string, hanSapHet: string, nguon: readonly NguonVe[]): Promise<DongKho[]> => (await db.prepare(THONG_KE_KHO).bind(homNay, hanSapHet, JSON.stringify(nguon)).all<DongKho>()).results;

// ===== Xem ảnh và giao vé (ADR-0153 Đ3; Task 6). Câu đọc KHÔNG trả mã vé / nội dung QR: ảnh đọc từ kho theo `storage_key` rồi trả thẳng thân phản hồi. =============
const PHAN_BO_DE_XEM = defineSql(
  "ve-dien-tu",
  "phan_bo_de_xem",
  `SELECT a.id, a.order_id, a.order_service_id, a.slot_no, a.revealed_at, t.storage_key, t.content_kind, b.source AS nguon FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id
   JOIN vdt_batch b ON b.id = t.batch_id WHERE a.id = ?1 AND a.released_at IS NULL AND t.stored_at IS NOT NULL AND t.purged_at IS NULL`,
);
// Câu bảo vệ NỐI VÀO lô huỷ của người giữ quyền Đối tác (ADR-0170 Đ3): có vé đã mở thì `json_extract` với đường dẫn hỏng ném lỗi ⇒ cả lô lui. Đường dẫn là dấu nhận ra lỗi (`DAU_LOI_VE_DA_MO`).
const CHAN_VE_DA_MO = defineSql("ve-dien-tu", "chan_ve_da_mo", "SELECT json_extract('{}', 'don_da_mo_ve') WHERE EXISTS (SELECT 1 FROM vdt_allocation WHERE order_id = ?1 AND revealed_at IS NOT NULL)");
export const cauChanVeDaMo = (db: D1Database, orderId: string): D1PreparedStatement => db.prepare(CHAN_VE_DA_MO).bind(orderId);
// ADR-0175 Đ2.6: câu bảo vệ của cổng huỷ Trả sau còn nợ (văn phòng) chỉ tính vé HÃNG NGOÀI đã mở — vé Tour Đảo đã mở không chặn (huỷ thì vé chết, hết nợ). CÙNG dấu nhận ra lỗi
// với `CHAN_VE_DA_MO` (đường dẫn `json_extract` hỏng) để `dichLoiLoHuy` dịch như cũ. Tính cả phân bổ đã trả (vé đã lộ không về kho), như `VE_DA_MO`.
const CHAN_VE_HANG_NGOAI_DA_MO = defineSql(
  "ve-dien-tu",
  "chan_ve_hang_ngoai_da_mo",
  `SELECT json_extract('{}', 'don_da_mo_ve') WHERE EXISTS (SELECT 1 FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id JOIN vdt_batch b ON b.id = t.batch_id
   WHERE a.order_id = ?1 AND a.revealed_at IS NOT NULL AND b.source = 'HANG_NGOAI')`,
);
export const cauChanVeHangNgoaiDaMo = (db: D1Database, orderId: string): D1PreparedStatement => db.prepare(CHAN_VE_HANG_NGOAI_DA_MO).bind(orderId);
// ADR-0175 Đ3 mục 3: câu bảo vệ ĐỨNG ĐẦU phần vé của lô huỷ / rút xác nhận — đơn có lượt quét DA_TINH chưa bỏ thì `json_extract` với đường dẫn hỏng ném lỗi ⇒ cả lô lui. Chỉ DA_TINH chưa bỏ chặn
// (CHI_XEM, TU_CHOI không). Đường dẫn khác `don_da_mo_ve` nên nơi dịch lỗi phân biệt được hai câu (`DAU_LOI_VE_DA_DUNG`).
const CHAN_VE_DA_DUNG = defineSql("ve-dien-tu", "chan_ve_da_dung", "SELECT json_extract('{}', 'don_co_ve_da_dung') WHERE EXISTS (SELECT 1 FROM vdt_scan WHERE order_id = ?1 AND ket_qua = 'DA_TINH' AND voided_at IS NULL)");
export const cauChanVeDaDung = (db: D1Database, orderId: string): D1PreparedStatement => db.prepare(CHAN_VE_DA_DUNG).bind(orderId);
// Số khách đã dùng vé theo dòng dịch vụ (lượt DA_TINH chưa bỏ; vé đoàn cộng `so_khach`) — chặn giảm số khách xuống dưới số này.
const SO_VE_DA_DUNG = defineSql(
  "ve-dien-tu",
  "so_ve_da_dung_theo_dich_vu",
  "SELECT order_service_id AS service_id, sum(so_khach) AS n FROM vdt_scan WHERE order_id = ?1 AND ket_qua = 'DA_TINH' AND voided_at IS NULL AND order_service_id IS NOT NULL GROUP BY order_service_id",
);
export const soVeDaDungTheoDichVu = async (db: D1Database, orderId: string): Promise<Map<string, number>> =>
  new Map((await db.prepare(SO_VE_DA_DUNG).bind(orderId).all<{ service_id: string; n: number }>()).results.map((r) => [r.service_id, r.n]));
// Câu gác NỐI VÀO lô sửa số khách (cùng mẹo `json_extract` hỏng như `CHAN_VE_DA_DUNG`): tổng khách đã dùng vé của ĐÚNG dòng dịch vụ lớn hơn số khách mới ⇒ cả lô lui. Đóng cửa sổ giữa
// lúc đọc (`soVeDaDungTheoDichVu`) và lúc ghi: lượt quét chen vào vẫn bị chặn. Dấu lỗi `duoi_so_ve_da_dung`.
const CHAN_DUOI_SO_DA_DUNG = defineSql(
  "ve-dien-tu",
  "chan_duoi_so_da_dung",
  "SELECT json_extract('{}', 'duoi_so_ve_da_dung') WHERE (SELECT coalesce(sum(so_khach), 0) FROM vdt_scan WHERE order_id = ?1 AND order_service_id = ?2 AND ket_qua = 'DA_TINH' AND voided_at IS NULL) > ?3",
);
export const cauChanDuoiSoDaDung = (db: D1Database, orderId: string, serviceId: string, soKhachMoi: number): D1PreparedStatement => db.prepare(CHAN_DUOI_SO_DA_DUNG).bind(orderId, serviceId, soKhachMoi);
const PHAN_BO_CON_GIU = defineSql("ve-dien-tu", "phan_bo_con_giu", "SELECT 1 AS co FROM vdt_allocation WHERE id = ?1 AND released_at IS NULL");
/** Phân bổ còn được đơn giữ (chưa trả về kho). Đọc LẠI sau khi đóng dấu lộ để biết lệnh huỷ có chen vào giữa không. */
export const phanBoConGiu = async (db: D1Database, allocId: string): Promise<boolean> => (await db.prepare(PHAN_BO_CON_GIU).bind(allocId).first()) !== null;
const CHU_DON = defineSql("ve-dien-tu", "chu_don", "SELECT staff_id FROM v_ord_order_owner WHERE id = ?1");
const PHAN_BO_MO_CUA_DON = defineSql(
  "ve-dien-tu",
  "phan_bo_mo_cua_don",
  "SELECT id FROM vdt_allocation WHERE order_id = ?1 AND released_at IS NULL AND (?2 IS NULL OR order_service_id = ?2) ORDER BY order_service_id, pax_group, slot_no",
);
const PHAN_BO_MO_KEM_LO = defineSql(
  "ve-dien-tu",
  "phan_bo_mo_kem_lo",
  `SELECT a.id, a.revealed_at IS NOT NULL AS lo, b.source AS nguon FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id JOIN vdt_batch b ON b.id = t.batch_id
   WHERE a.order_id = ?1 AND a.released_at IS NULL AND (?2 IS NULL OR a.order_service_id = ?2) ORDER BY a.order_service_id, a.pax_group, a.slot_no`,
);
const DANH_DAU_LO = defineSql("ve-dien-tu", "danh_dau_lo", "UPDATE vdt_allocation SET revealed_at = ?2, updated_at = ?2, updated_by = ?3 WHERE id = ?1 AND revealed_at IS NULL AND released_at IS NULL");
const CHEN_GIAO = defineSql(
  "ve-dien-tu",
  "chen_giao",
  "INSERT OR IGNORE INTO vdt_delivery (id, allocation_id, channel, delivered_by, delivered_at, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?5, ?3, ?4, ?4, ?3, ?4, ?3)",
);

export interface PhanBoDeXem { id: string; order_id: string; order_service_id: string; slot_no: number; revealed_at: string | null; storage_key: string; content_kind: string; nguon: NguonVe }
export const docPhanBoDeXem = (db: D1Database, id: string): Promise<PhanBoDeXem | null> => db.prepare(PHAN_BO_DE_XEM).bind(id).first<PhanBoDeXem>();
/** Người lập đơn (view công bố của orders) — để hỏi `can(…, { ownerId })`. null = không có đơn. */
export const docChuDon = async (db: D1Database, orderId: string): Promise<string | null> => (await db.prepare(CHU_DON).bind(orderId).first<{ staff_id: string }>())?.staff_id ?? null;
export const docPhanBoMoCuaDon = async (db: D1Database, orderId: string, serviceId: string | null): Promise<string[]> =>
  (await db.prepare(PHAN_BO_MO_CUA_DON).bind(orderId, serviceId).all<{ id: string }>()).results.map((r) => r.id);
/** Như `docPhanBoMoCuaDon` nhưng kèm cờ «đã lộ» và nguồn vé (lô) của từng phân bổ — để cổng mở vé quyết theo từng vé (ADR-0168 Đ3 mục 1, ADR-0175 Đ2.5). */
export const docPhanBoMoKemLo = async (db: D1Database, orderId: string, serviceId: string | null): Promise<{ id: string; lo: boolean; nguon: NguonVe }[]> =>
  (await db.prepare(PHAN_BO_MO_KEM_LO).bind(orderId, serviceId).all<{ id: string; lo: number; nguon: NguonVe }>()).results.map((r) => ({ id: r.id, lo: r.lo === 1, nguon: r.nguon }));
/** Đóng dấu «đã lộ» MỘT LẦN (dòng đã có dấu thì câu không đổi gì). */
export const cauDanhDauLo = (db: D1Database, allocId: string, at: string, by: string | null): D1PreparedStatement => db.prepare(DANH_DAU_LO).bind(allocId, at, by);
export const cauChenGiao = (db: D1Database, p: { id: string; allocId: string; by: string | null; at: string; kenh: "ZALO" | "LINK" }): D1PreparedStatement =>
  db.prepare(CHEN_GIAO).bind(p.id, p.allocId, p.by, p.at, p.kenh);

// ===== Đường dẫn khách (ADR-0153 Đ2; Task 7). CHỈ lưu băm token. =====================================================================================================
const CHEN_LINK = defineSql("ve-dien-tu", "chen_link", "INSERT INTO vdt_guest_link (id, order_id, token_hash, expires_at, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?5, ?6)");
const THU_HOI_LINK = defineSql("ve-dien-tu", "thu_hoi_link", "UPDATE vdt_guest_link SET revoked_at = ?2, updated_at = ?2, updated_by = ?3 WHERE id = ?1 AND revoked_at IS NULL");
const DOC_LINK_THEO_BAM = defineSql("ve-dien-tu", "doc_link_theo_bam", "SELECT id, order_id, token_hash, expires_at, revoked_at FROM vdt_guest_link WHERE token_hash = ?1");
const DOC_LINK_THEO_ID = defineSql("ve-dien-tu", "doc_link_theo_id", "SELECT id, order_id, revoked_at FROM vdt_guest_link WHERE id = ?1");
const DEM_MO_LINK = defineSql("ve-dien-tu", "dem_mo_link", "UPDATE vdt_guest_link SET opened_count = opened_count + 1, updated_at = ?2 WHERE id = ?1");
const DS_LINK_CUA_DON = defineSql("ve-dien-tu", "ds_link_cua_don", "SELECT id, expires_at, revoked_at, opened_count FROM vdt_guest_link WHERE order_id = ?1 ORDER BY created_at DESC, id");
const HAN_CUOI_CUA_DON = defineSql(
  "ve-dien-tu",
  "han_cuoi_cua_don",
  "SELECT max(t.valid_to) AS den FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id WHERE a.order_id = ?1 AND a.released_at IS NULL AND t.stored_at IS NOT NULL AND t.purged_at IS NULL",
);
const VE_CUA_LINK = defineSql(
  "ve-dien-tu",
  "ve_cua_link",
  `SELECT a.id, a.pax_group, a.revealed_at, t.valid_from, t.valid_to, t.storage_key, t.content_kind, b.source AS nguon FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id
   JOIN vdt_batch b ON b.id = t.batch_id WHERE a.order_id = ?1 AND a.released_at IS NULL AND t.stored_at IS NOT NULL AND t.purged_at IS NULL ORDER BY a.order_service_id, a.pax_group, a.slot_no`,
);

export interface LinkKhach { id: string; order_id: string; token_hash: string; expires_at: string; revoked_at: string | null }
export const cauChenLink = (db: D1Database, p: { id: string; orderId: string; bam: string; hetHan: string; at: string; by: string | null }): D1PreparedStatement =>
  db.prepare(CHEN_LINK).bind(p.id, p.orderId, p.bam, p.hetHan, p.at, p.by);
export const cauThuHoiLink = (db: D1Database, id: string, at: string, by: string | null): D1PreparedStatement => db.prepare(THU_HOI_LINK).bind(id, at, by);
export const docLinkTheoBam = (db: D1Database, bam: string): Promise<LinkKhach | null> => db.prepare(DOC_LINK_THEO_BAM).bind(bam).first<LinkKhach>();
export const docLinkTheoId = (db: D1Database, id: string): Promise<{ id: string; order_id: string; revoked_at: string | null } | null> => db.prepare(DOC_LINK_THEO_ID).bind(id).first();
export const cauDemMoLink = (db: D1Database, id: string, at: string): D1PreparedStatement => db.prepare(DEM_MO_LINK).bind(id, at);
export const docLinkCuaDon = async (db: D1Database, orderId: string): Promise<{ id: string; expires_at: string; revoked_at: string | null; opened_count: number }[]> =>
  (await db.prepare(DS_LINK_CUA_DON).bind(orderId).all<{ id: string; expires_at: string; revoked_at: string | null; opened_count: number }>()).results;
export const docHanCuoiCuaDon = async (db: D1Database, orderId: string): Promise<string | null> => (await db.prepare(HAN_CUOI_CUA_DON).bind(orderId).first<{ den: string | null }>())?.den ?? null;
export interface VeCuaLink { id: string; pax_group: string; revealed_at: string | null; valid_from: string; valid_to: string; storage_key: string; content_kind: string; nguon: NguonVe }
export const docVeCuaLink = async (db: D1Database, orderId: string): Promise<VeCuaLink[]> => (await db.prepare(VE_CUA_LINK).bind(orderId).all<VeCuaLink>()).results;

const CON_TRONG_CUA_LO = defineSql("ve-dien-tu", "con_trong_cua_lo", "SELECT count(*) AS n FROM vdt_ticket WHERE batch_id = ?1 AND status = 'AVAILABLE' AND stored_at IS NOT NULL AND purged_at IS NULL");
/** Số vé còn trống (chưa giữ) của MỘT lô — vòng cấp bù dừng khi lô hết vé. */
export const conTrongCuaLo = async (db: D1Database, batchId: string): Promise<number> => (await db.prepare(CON_TRONG_CUA_LO).bind(batchId).first<{ n: number }>())?.n ?? 0;
const DA_BAO_THIEU = defineSql(
  "ve-dien-tu",
  "da_bao_thieu_ve_gan_day",
  "SELECT 1 AS co FROM v_aud_ledger_event WHERE order_id = ?1 AND action = 've_thieu' AND target_type = 've' AND target_id = ?2 AND created_at >= ?3 LIMIT 1",
);
/** Đơn đã có tin «thiếu vé» của nguồn này từ mốc `tu` (đọc view công bố của audit — chống lặp tin, vòng sửa 1 I-2). */
export const daBaoThieuVeGanDay = async (db: D1Database, orderId: string, nguon: string, tu: string): Promise<boolean> =>
  (await db.prepare(DA_BAO_THIEU).bind(orderId, nguon, tu).first<{ co: number }>()) !== null;
const DK_GIU_CUA_DON = "FROM vdt_allocation WHERE order_id = ?1 AND released_at IS NULL";
const GIU_CUA_DON = defineSql("ve-dien-tu", "giu_cua_don", `SELECT count(*) AS n ${DK_GIU_CUA_DON}`);
/** Số phân bổ đơn đang giữ (đếm trước / sau một lần cấp bù để biết đơn có được cấp thêm không). */
export const demGiuCuaDon = async (db: D1Database, orderId: string): Promise<number> => (await db.prepare(GIU_CUA_DON).bind(orderId).first<{ n: number }>())?.n ?? 0;
// ADR-0238 (vòng sửa 1 của người soát Task 3, I-1): câu gác CHƯA CHẠY của lô Xoá đơn — CÙNG điều kiện với `demGiuCuaDon` («vé đã cấp chưa đóng»); còn phân bổ đang giữ thì `json_extract` với
// đường dẫn hỏng ném lỗi mang dấu `DAU_CHAN_XOA.ve` ⇒ cả lô Xoá lui (cấp vé chen giữa lúc đọc và lúc ghi vẫn bị chặn). Khuôn `CHAN_DUOI_SO_DA_DUNG`.
const CHAN_XOA_VE_DA_CAP = defineSql("ve-dien-tu", "chan_xoa_ve_da_cap", `SELECT json_extract('{}', '${DAU_CHAN_XOA.ve}') WHERE EXISTS (SELECT 1 ${DK_GIU_CUA_DON})`);
export const cauChanXoaVeDaCap = (db: D1Database, orderId: string): D1PreparedStatement => db.prepare(CHAN_XOA_VE_DA_CAP).bind(orderId);
const TRANG_THAI_DON = defineSql("ve-dien-tu", "trang_thai_don", "SELECT status FROM v_ord_order_state WHERE id = ?1");
/** Trạng thái đơn (view công bố của orders); null = không có đơn. */
const VE_DA_MO = defineSql("ve-dien-tu", "ve_da_mo_cua_don", "SELECT 1 AS co FROM vdt_allocation WHERE order_id = ?1 AND revealed_at IS NOT NULL LIMIT 1");
/** Đơn đã có vé bị lộ (xem ảnh / giao) chưa — kể cả phân bổ đã trả: vé đã lộ không về kho (ADR-0168 Đ3 mục 3). */
export const veDaMoCuaDon = async (db: D1Database, orderId: string): Promise<boolean> => (await db.prepare(VE_DA_MO).bind(orderId).first()) !== null;
const VE_HANG_NGOAI_DA_MO = defineSql(
  "ve-dien-tu",
  "ve_hang_ngoai_da_mo_cua_don",
  `SELECT 1 AS co FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id JOIN vdt_batch b ON b.id = t.batch_id
   WHERE a.order_id = ?1 AND a.revealed_at IS NOT NULL AND b.source = 'HANG_NGOAI' LIMIT 1`,
);
/** ADR-0175 Đ2.6: như `veDaMoCuaDon` nhưng CHỈ vé hãng ngoài (lô `HANG_NGOAI`) — cho cổng huỷ đơn Trả sau còn nợ của văn phòng. Kể cả phân bổ đã trả. */
export const veHangNgoaiDaMoCuaDon = async (db: D1Database, orderId: string): Promise<boolean> => (await db.prepare(VE_HANG_NGOAI_DA_MO).bind(orderId).first()) !== null;
export const docTrangThaiDon = async (db: D1Database, orderId: string): Promise<string | null> => (await db.prepare(TRANG_THAI_DON).bind(orderId).first<{ status: string }>())?.status ?? null;
// ADR-0238 Đ1 (Task 6): đơn đang ở Thùng rác — cột `is_trashed` của CÙNG view công bố `v_ord_order_state` (0196), không view mới.
const DON_DA_XOA = defineSql("ve-dien-tu", "don_da_xoa", "SELECT 1 AS co FROM v_ord_order_state WHERE id = ?1 AND is_trashed = 1");
export const donDaXoa = async (db: D1Database, orderId: string): Promise<boolean> => (await db.prepare(DON_DA_XOA).bind(orderId).first()) !== null;
// Cấp vé thay (ADR-0217 Đ3 mục 4) chỉ cho đơn ĐANG XÁC NHẬN, không ở Thùng rác — ADR-0153: kho vé chỉ đọc dòng dịch vụ đã xác nhận. Một câu cho cả danh sách, CÙNG view công bố `v_ord_order_state`.
const DON_XAC_NHAN_CON_SONG = defineSql(
  "ve-dien-tu",
  "don_xac_nhan_con_song",
  "SELECT id FROM v_ord_order_state WHERE id IN (SELECT value FROM json_each(?1)) AND status = 'confirmed' AND is_trashed = 0",
);
export const donXacNhanConSong = async (db: D1Database, ids: readonly string[]): Promise<Set<string>> =>
  ids.length === 0 ? new Set() : new Set((await db.prepare(DON_XAC_NHAN_CON_SONG).bind(JSON.stringify(ids)).all<{ id: string }>()).results.map((r) => r.id));
/** Đơn của một phân bổ, KỂ CẢ phân bổ đã trả (lệnh Xoá đòi mọi vé của đơn đã trả — ADR-0164 Đ2): để ảnh vé của đơn đã xoá trả 410 chứ không 404 như phân bổ lạ. */
const DON_CUA_PHAN_BO = defineSql("ve-dien-tu", "don_cua_phan_bo", "SELECT order_id FROM vdt_allocation WHERE id = ?1");
export const donCuaPhanBo = async (db: D1Database, allocationId: string): Promise<string | null> => (await db.prepare(DON_CUA_PHAN_BO).bind(allocationId).first<{ order_id: string }>())?.order_id ?? null;

// ---- Quét vé Tour Đảo (ADR-0175 Đ3; migration 0155) ----------------------------------------------------------------------------------------------------------------
/** Vé theo MÃ (tham số, không vào chuỗi SQL): vé + lô + phân bổ MỚI NHẤT (vé trả về kho rồi cấp lại có nhiều phân bổ). Trả cả vé hãng ngoài: luật thuần gộp «lạ» và «hãng ngoài» thành một câu. */
const SELECT_VE_QUET = `SELECT t.id AS ticket_id, t.serial AS so_seri, t.status AS ve_status, t.valid_from, t.valid_to, substr(t.ticket_code, -4) AS cuoi, b.source AS nguon, b.printed_name, b.pax_group AS nhom_lo,
          a.id AS allocation_id, a.order_id, a.order_service_id, a.pax_group AS nhom, a.revealed_at, a.released_at
   FROM vdt_ticket t JOIN vdt_batch b ON b.id = t.batch_id
   LEFT JOIN vdt_allocation a ON a.id = (SELECT x.id FROM vdt_allocation x WHERE x.ticket_id = t.id ORDER BY x.allocated_at DESC, x.id DESC LIMIT 1)`;
const DOC_VE_QUET = defineSql("ve-dien-tu", "doc_ve_quet", `${SELECT_VE_QUET}\n   WHERE t.ticket_code = ?1`);
/** ADR-0217 Đ2: cùng câu trả, tra theo SỐ SÊ-RI (không bí mật) thay cho mã QR. */
const DOC_VE_QUET_THEO_SERI = defineSql("ve-dien-tu", "doc_ve_quet_theo_seri", `${SELECT_VE_QUET}\n   WHERE t.serial = ?1`);
export const docVeQuetTheoSeri = (db: D1Database, soSeri: string): Promise<VeQuetRow | null> => db.prepare(DOC_VE_QUET_THEO_SERI).bind(soSeri).first<VeQuetRow>();
export interface VeQuetRow { ticket_id: string; so_seri: string | null; ve_status: string; valid_from: string; valid_to: string; cuoi: string; nguon: NguonVe; printed_name: string; nhom_lo: string; allocation_id: string | null; order_id: string | null; order_service_id: string | null; nhom: string | null; revealed_at: string | null;
  /** ADR-0238 (Task 6 vòng sửa 1): phân bổ mới nhất đã trả chưa — vé đã về kho mà phân bổ cũ thuộc đơn đã xoá thì quét như vé trong kho (không đơn). */ released_at: string | null }
export const docVeQuet = (db: D1Database, ma: string): Promise<VeQuetRow | null> => db.prepare(DOC_VE_QUET).bind(ma).first<VeQuetRow>();

/** Lượt DA_TINH chưa bỏ gần nhất của vé. Tên người quét do route hỏi `ctx.nhanNhanVien` (module này không đọc `staff`). */
const DOC_LUOT_DA_TINH = defineSql(
  "ve-dien-tu",
  "doc_luot_da_tinh",
  `SELECT id, scanned_at, scanned_by FROM vdt_scan WHERE ticket_id = ?1 AND ket_qua = 'DA_TINH' AND voided_at IS NULL ORDER BY scanned_at DESC, id DESC LIMIT 1`,
);
export const docLuotDaTinh = (db: D1Database, ticketId: string): Promise<{ id: string; scanned_at: string; scanned_by: string | null } | null> => db.prepare(DOC_LUOT_DA_TINH).bind(ticketId).first<{ id: string; scanned_at: string; scanned_by: string | null }>();

const DEM_LUOT_DA_TINH = defineSql("ve-dien-tu", "dem_luot_da_tinh", "SELECT count(*) AS n FROM vdt_scan WHERE order_service_id = ?1 AND ket_qua = 'DA_TINH' AND voided_at IS NULL");
export const demLuotDaTinh = async (db: D1Database, serviceId: string): Promise<number> => (await db.prepare(DEM_LUOT_DA_TINH).bind(serviceId).first<{ n: number }>())?.n ?? 0;

/**
 * Câu chèn lượt quét CÓ GÁC. DA_TINH chỉ vào khi vé còn ALLOCATED, phân bổ này đã lộ và chưa có DA_TINH chưa bỏ (hai máy cùng quét: chỉ mục `vdt_scan_mot_lan` là hàng rào cuối, `OR IGNORE` để bên thua
 * không làm hỏng cả lô — `changes()` = 0 ⇒ nhật ký đi sau không ghi). CHI_XEM và TU_CHOI chỉ thêm dòng. Cờ xác nhận: 1 / 0, hoặc NULL khi không áp.
 */
const CHEN_LUOT_QUET = defineSql(
  "ve-dien-tu",
  "chen_luot_quet",
  `INSERT OR IGNORE INTO vdt_scan (id, ticket_id, allocation_id, order_id, order_service_id, ket_qua, ly_do, so_khach, xac_nhan_lech_ngay, xac_nhan_chua_thu, xac_nhan_vuot_khach, scanned_at, scanned_by, ve_doan, created_at, created_by, updated_at, updated_by, nhap_tay)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, 1, ?8, ?9, ?10, ?11, ?12, 0, ?11, ?12, ?11, ?12, ?13
   WHERE ?6 <> 'DA_TINH' OR (
     EXISTS (SELECT 1 FROM vdt_ticket t WHERE t.id = ?2 AND t.status = 'ALLOCATED')
     AND EXISTS (SELECT 1 FROM vdt_allocation a WHERE a.id = ?3 AND a.ticket_id = ?2 AND a.revealed_at IS NOT NULL AND a.released_at IS NULL)
     AND NOT EXISTS (SELECT 1 FROM vdt_scan s WHERE s.ticket_id = ?2 AND s.ket_qua = 'DA_TINH' AND s.voided_at IS NULL AND s.ve_doan = 0))`,
);
export interface LuotQuetVao { id: string; ticketId: string; allocationId: string | null; orderId: string | null; serviceId: string | null; ketQua: "DA_TINH" | "CHI_XEM" | "TU_CHOI"; lyDo: string; xacNhan: { lechNgay: boolean | null; chuaThu: boolean | null; vuotKhach: boolean | null }; at: string; by: string;
  /** ADR-0217 Đ2: lượt do GÕ số sê-ri (cờ `nhap_tay`, bất biến). Mặc định quét QR. */ nhapTay?: boolean }
const co = (v: boolean | null): number | null => (v === null ? null : v ? 1 : 0);
export const cauChenLuotQuet = (db: D1Database, p: LuotQuetVao): D1PreparedStatement =>
  db.prepare(CHEN_LUOT_QUET).bind(p.id, p.ticketId, p.allocationId, p.orderId, p.serviceId, p.ketQua, p.lyDo, co(p.xacNhan.lechNgay), co(p.xacNhan.chuaThu), co(p.xacNhan.vuotKhach), p.at, p.by, p.nhapTay === true ? 1 : 0);

const CO_LUOT_QUET = defineSql("ve-dien-tu", "co_luot_quet", "SELECT 1 AS co FROM vdt_scan WHERE id = ?1");
/** Lượt quét mang mã này đã vào sổ chưa (sau lô: biết mình thắng hay thua cạnh tranh mà không dựa vào `changes()` của máy chủ D1). */
export const coLuotQuet = async (db: D1Database, id: string): Promise<boolean> => (await db.prepare(CO_LUOT_QUET).bind(id).first()) !== null;

const DOC_LUOT_QUET = defineSql("ve-dien-tu", "doc_luot_quet", "SELECT id, order_id, scanned_by, scanned_at, voided_at, voided_by FROM vdt_scan WHERE id = ?1");
export interface LuotQuetRow { id: string; order_id: string | null; scanned_by: string | null; scanned_at: string; voided_at: string | null; voided_by: string | null }
export const docLuotQuet = (db: D1Database, id: string): Promise<LuotQuetRow | null> => db.prepare(DOC_LUOT_QUET).bind(id).first<LuotQuetRow>();

const BO_LUOT_QUET = defineSql("ve-dien-tu", "bo_luot_quet", "UPDATE vdt_scan SET voided_at = ?2, voided_by = ?3, void_reason = ?4, updated_at = ?2, updated_by = ?3 WHERE id = ?1 AND voided_at IS NULL");
export const cauBoLuotQuet = (db: D1Database, id: string, at: string, by: string, lyDo: string): D1PreparedStatement => db.prepare(BO_LUOT_QUET).bind(id, at, by, lyDo);

// ---- Đối chiếu, theo dõi người quét, sổ vé Tour Đảo (ADR-0175 §2.7) -----------------------------------------------------------------------------
/** Số khách đã dùng vé theo dòng dịch vụ, cho cả một lô dòng (mảng JSON ở ?1): lượt DA_TINH chưa bỏ, vé đoàn cộng `so_khach`. */
const DA_DUNG_THEO_DICH_VU_LO = defineSql(
  "ve-dien-tu",
  "da_dung_theo_dich_vu_lo",
  "SELECT order_service_id AS service_id, sum(so_khach) AS n FROM vdt_scan WHERE ket_qua = 'DA_TINH' AND voided_at IS NULL AND order_service_id IN (SELECT value FROM json_each(?1)) GROUP BY order_service_id",
);
export const daDungTheoDichVuLo = async (db: D1Database, serviceIds: readonly string[]): Promise<Map<string, number>> =>
  serviceIds.length === 0 ? new Map() : new Map((await db.prepare(DA_DUNG_THEO_DICH_VU_LO).bind(JSON.stringify(serviceIds)).all<{ service_id: string; n: number }>()).results.map((r) => [r.service_id, r.n]));

/**
 * Số lượt quét của từng người trong MỘT ngày giờ Việt Nam (?1 = YYYY-MM-DD): đã tính, chỉ xem, từ chối (chưa bỏ) và số lượt đã bỏ. Không mã vé, không tên khách.
 * GIỮ lượt quét vé của đơn ở Thùng rác (chủ C7(a) 2026-12-01, «theo khuyến nghị cả bốn»: lượt quét là việc người quét đã làm, như lượt Từ chối) — chỉ số theo người, không mã đơn.
 * Danh sách lượt «đã dùng» để bỏ (`luot_da_tinh_theo_ngay`) vẫn bỏ đơn đã xoá.
 */
const NGUOI_QUET_THEO_NGAY = defineSql(
  "ve-dien-tu",
  "nguoi_quet_theo_ngay",
  `SELECT scanned_by AS nguoi,
          coalesce(sum(voided_at IS NULL AND ket_qua = 'DA_TINH'), 0) AS da_tinh,
          coalesce(sum(voided_at IS NULL AND ket_qua = 'CHI_XEM'), 0) AS chi_xem,
          coalesce(sum(voided_at IS NULL AND ket_qua = 'TU_CHOI'), 0) AS tu_choi,
          coalesce(sum(voided_at IS NOT NULL), 0) AS da_bo
   FROM vdt_scan WHERE date(scanned_at, '+7 hours') = ?1
   GROUP BY scanned_by ORDER BY scanned_by LIMIT 500`,
);
export interface NguoiQuetRow { nguoi: string | null; da_tinh: number; chi_xem: number; tu_choi: number; da_bo: number }
export const nguoiQuetTheoNgay = async (db: D1Database, ngay: string): Promise<NguoiQuetRow[]> => (await db.prepare(NGUOI_QUET_THEO_NGAY).bind(ngay).all<NguoiQuetRow>()).results;

/**
 * Sổ vé Tour Đảo: mỗi vé của lô đã vào kho hoặc đã huỷ (lô còn «đang soạn» chưa tính) thuộc ĐÚNG MỘT ô — trong kho · đã cấp chưa mở · đã mở chưa dùng · đã dùng · đã huỷ. Vé chết (VOID) thuộc
 * «đã huỷ» kể cả khi từng mở hay từng quét. `da_tao` đếm riêng, KHÔNG cộng từ năm ô, để bất biến R-VDT-9 có cái để so.
 */
const SO_VE_TOUR_DAO = defineSql(
  "ve-dien-tu",
  "so_ve_tour_dao",
  `SELECT count(*) AS da_tao,
          coalesce(sum(status = 'AVAILABLE'), 0) AS trong_kho,
          coalesce(sum(status = 'ALLOCATED' AND mo = 1 AND lo = 0), 0) AS da_cap_chua_mo,
          coalesce(sum(status = 'ALLOCATED' AND mo = 1 AND lo = 1 AND dung = 0), 0) AS da_mo_chua_dung,
          coalesce(sum(status = 'ALLOCATED' AND mo = 1 AND lo = 1 AND dung = 1), 0) AS da_dung,
          coalesce(sum(status = 'VOID'), 0) AS da_huy
   FROM (SELECT t.status AS status,
                (SELECT count(*) FROM vdt_allocation a WHERE a.ticket_id = t.id AND a.released_at IS NULL) AS mo,
                (SELECT count(*) FROM vdt_allocation a WHERE a.ticket_id = t.id AND a.released_at IS NULL AND a.revealed_at IS NOT NULL) AS lo,
                EXISTS (SELECT 1 FROM vdt_scan s WHERE s.ticket_id = t.id AND s.ket_qua = 'DA_TINH' AND s.voided_at IS NULL) AS dung
         FROM vdt_ticket t JOIN vdt_batch b ON b.id = t.batch_id WHERE b.source = 'TOUR_DAO' AND b.status <> 'PENDING')`,
);
export interface SoVeRow { da_tao: number; trong_kho: number; da_cap_chua_mo: number; da_mo_chua_dung: number; da_dung: number; da_huy: number }
export const soVeTourDao = async (db: D1Database): Promise<SoVeRow> => (await db.prepare(SO_VE_TOUR_DAO).first<SoVeRow>())!;

/**
 * Lượt quét tính «đã dùng» chưa bỏ của MỘT ngày giờ Việt Nam (?1) — cho Quản trị, Toàn quyền bỏ lượt quét quá 5 phút. Chỉ 4 ký tự cuối mã, tên dịch vụ in trên vé, người quét, giờ.
 * Bỏ lượt của đơn ở Thùng rác (ADR-0238 Đ1) — phòng thủ: vé đã dùng chặn mọi đường trả vé nên đơn có lượt «đã dùng» chưa bỏ không xoá được.
 */
const LUOT_DA_TINH_THEO_NGAY = defineSql(
  "ve-dien-tu",
  "luot_da_tinh_theo_ngay",
  `SELECT s.id AS id, s.scanned_at AS scanned_at, s.scanned_by AS scanned_by, b.printed_name AS dich_vu, substr(t.ticket_code, -4) AS so_cuoi
   FROM vdt_scan s JOIN vdt_ticket t ON t.id = s.ticket_id JOIN vdt_batch b ON b.id = t.batch_id
   WHERE s.ket_qua = 'DA_TINH' AND s.voided_at IS NULL AND date(s.scanned_at, '+7 hours') = ?1
     AND NOT EXISTS (SELECT 1 FROM v_ord_order_state o WHERE o.id = s.order_id AND o.is_trashed = 1)
   ORDER BY s.scanned_at DESC, s.id LIMIT 200`,
);
export interface LuotDaTinhRow { id: string; scanned_at: string; scanned_by: string | null; dich_vu: string; so_cuoi: string }
export const luotDaTinhTheoNgay = async (db: D1Database, ngay: string): Promise<LuotDaTinhRow[]> => (await db.prepare(LUOT_DA_TINH_THEO_NGAY).bind(ngay).all<LuotDaTinhRow>()).results;

// ===== ADR-0217 (migration 0177): số sê-ri, huỷ vé lẻ, huỷ lô đã cấp, danh sách vé của lô. Số sê-ri KHÔNG bí mật; mã vé và khoá kho vẫn không ra khỏi câu đọc nào ở đây. =====
const CHEN_SO_SERI = defineSql(
  "ve-dien-tu",
  "chen_so_seri",
  "INSERT INTO vdt_serial (serial, batch_id, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?4, ?3, ?4)",
);
/** Câu ghi một số sê-ri vào sổ cấp số (chưa chạy). Đứng TRƯỚC câu chèn vé trong cùng `db.batch`. */
export const cauChenSoSeri = (db: D1Database, p: { soSeri: string; batchId: string; at: string; by: string | null }): D1PreparedStatement =>
  db.prepare(CHEN_SO_SERI).bind(p.soSeri, p.batchId, p.at, p.by);
// Số đã cấp cho đúng lô này mà chưa vé nào mang: lô Tour Đảo chỉ nhận vé mang số như vậy.
const SO_SERI_CON_DUNG_DUOC = defineSql(
  "ve-dien-tu",
  "so_seri_con_dung_duoc",
  `SELECT s.serial FROM vdt_serial s WHERE s.batch_id = ?1 AND s.serial IN (SELECT value FROM json_each(?2))
   AND NOT EXISTS (SELECT 1 FROM vdt_ticket t WHERE t.serial = s.serial)`,
);
export const soSeriConDungDuoc = async (db: D1Database, batchId: string, soSeri: readonly string[]): Promise<Set<string>> =>
  soSeri.length === 0 ? new Set() : new Set((await db.prepare(SO_SERI_CON_DUNG_DUOC).bind(batchId, JSON.stringify(soSeri)).all<{ serial: string }>()).results.map((r) => r.serial));
const SO_SERI_CUA_VE_LO = defineSql("ve-dien-tu", "so_seri_cua_ve_lo", "SELECT id, serial FROM vdt_ticket WHERE batch_id = ?1 AND id IN (SELECT value FROM json_each(?2))");
/** Số sê-ri của các vé vừa chèn (đọc lại theo khoá vé, để trả về cho người gọi). */
export const soSeriCuaVe = async (db: D1Database, batchId: string, veIds: readonly string[]): Promise<Map<string, string>> =>
  veIds.length === 0 ? new Map() : new Map((await db.prepare(SO_SERI_CUA_VE_LO).bind(batchId, JSON.stringify(veIds)).all<{ id: string; serial: string }>()).results.map((r) => [r.id, r.serial]));

// ---- Huỷ vé lẻ ----
const DOC_VE_DE_HUY = defineSql(
  "ve-dien-tu",
  "doc_ve_de_huy",
  `SELECT t.id AS ticket_id, t.serial AS so_seri, t.status AS ve_status, t.voided_at, t.voided_by, b.id AS batch_id, b.source AS nguon, b.status AS lo_status, b.catalog_code, b.pax_group AS nhom_lo,
          a.id AS alloc_id, a.order_id, a.order_service_id, a.revealed_at,
          EXISTS (SELECT 1 FROM vdt_scan s WHERE s.ticket_id = t.id AND s.ket_qua = 'DA_TINH' AND s.voided_at IS NULL) AS da_dung
   FROM vdt_ticket t JOIN vdt_batch b ON b.id = t.batch_id
   LEFT JOIN vdt_allocation a ON a.ticket_id = t.id AND a.released_at IS NULL
   WHERE t.serial = ?1`,
);
export interface VeDeHuyRow { ticket_id: string; so_seri: string; ve_status: string; voided_at: string | null; voided_by: string | null; batch_id: string; nguon: NguonVe; lo_status: string; catalog_code: string; nhom_lo: string;
  alloc_id: string | null; order_id: string | null; order_service_id: string | null; revealed_at: string | null; da_dung: number }
export const docVeDeHuy = (db: D1Database, soSeri: string): Promise<VeDeHuyRow | null> => db.prepare(DOC_VE_DE_HUY).bind(soSeri).first<VeDeHuyRow>();
// Câu bảo vệ ĐỨNG ĐẦU lô huỷ vé (mẹo `json_extract` hỏng như `CHAN_VE_DA_DUNG`): vé đã huỷ, đã dùng, hoặc vé hãng ngoài đã mở chen vào giữa lúc đọc và lúc ghi ⇒ cả lô lui. Dấu lỗi `huy_ve_khong_duoc`.
const CHAN_HUY_VE = defineSql(
  "ve-dien-tu",
  "chan_huy_ve",
  `SELECT json_extract('{}', 'huy_ve_khong_duoc') WHERE EXISTS (
     SELECT 1 FROM vdt_ticket t JOIN vdt_batch b ON b.id = t.batch_id
     WHERE t.id = ?1 AND (t.status = 'VOID'
       OR EXISTS (SELECT 1 FROM vdt_scan s WHERE s.ticket_id = t.id AND s.ket_qua = 'DA_TINH' AND s.voided_at IS NULL)
       OR (b.source = 'HANG_NGOAI' AND EXISTS (SELECT 1 FROM vdt_allocation a WHERE a.ticket_id = t.id AND a.released_at IS NULL AND a.revealed_at IS NOT NULL))))`,
);
export const DAU_LOI_HUY_VE = "huy_ve_khong_duoc";
export const cauChanHuyVe = (db: D1Database, ticketId: string): D1PreparedStatement => db.prepare(CHAN_HUY_VE).bind(ticketId);
const THU_HOI_PHAN_BO_CUA_VE = defineSql(
  "ve-dien-tu",
  "thu_hoi_phan_bo_cua_ve",
  "UPDATE vdt_allocation SET released_at = ?2, release_reason = 'THU_HOI', updated_at = ?2, updated_by = ?3 WHERE ticket_id = ?1 AND released_at IS NULL",
);
export const cauThuHoiPhanBoCuaVe = (db: D1Database, ticketId: string, at: string, by: string | null): D1PreparedStatement => db.prepare(THU_HOI_PHAN_BO_CUA_VE).bind(ticketId, at, by);
const HUY_VE = defineSql(
  "ve-dien-tu",
  "huy_ve",
  `UPDATE vdt_ticket SET status = 'VOID', voided_at = ?2, voided_by = ?3, void_reason = ?4, updated_at = ?2, updated_by = ?3
   WHERE id = ?1 AND status <> 'VOID' AND NOT EXISTS (SELECT 1 FROM vdt_allocation a WHERE a.ticket_id = ?1 AND a.released_at IS NULL)`,
);
export const cauHuyVe = (db: D1Database, ticketId: string, at: string, by: string | null, lyDo: string): D1PreparedStatement => db.prepare(HUY_VE).bind(ticketId, at, by, lyDo);
// ADR-0217 (chủ chọn 18/11): vé HÃNG NGOÀI vừa huỷ mà CHƯA TỪNG có dòng phân bổ nào (kể cả đã trả) được đặt thêm dấu rút để mã và băm nhập lại được (khuôn ADR-0156 Đ2 mục 2).
// Đứng SAU câu huỷ (trigger `vdt_ticket_withdrawn_guard` đòi status VOID và không phân bổ). Vé từng giữ cho đơn và mọi vé Tour Đảo: không đặt (không nhập lại được).
const RUT_VE_HANG_NGOAI_SAU_HUY = defineSql(
  "ve-dien-tu",
  "rut_ve_hang_ngoai_sau_huy",
  `UPDATE vdt_ticket SET purged_at = COALESCE(purged_at, ?2), withdrawn_at = ?2
   WHERE id = ?1 AND status = 'VOID' AND withdrawn_at IS NULL AND voided_at = ?2
     AND NOT EXISTS (SELECT 1 FROM vdt_allocation a WHERE a.ticket_id = ?1)
     AND EXISTS (SELECT 1 FROM vdt_batch b WHERE b.id = vdt_ticket.batch_id AND b.source = 'HANG_NGOAI')`,
);
export const cauRutVeHangNgoaiSauHuy = (db: D1Database, ticketId: string, at: string): D1PreparedStatement => db.prepare(RUT_VE_HANG_NGOAI_SAU_HUY).bind(ticketId, at);

// ---- Huỷ phần còn lại của lô đã cấp ----
const LO_TUNG_CAP = defineSql("ve-dien-tu", "lo_tung_cap", "SELECT 1 AS co FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id WHERE t.batch_id = ?1 LIMIT 1");
/** Lô đã từng có vé nào được giữ cho đơn (kể cả đã trả): đi đường «huỷ lô đã cấp»; chưa từng thì đi đường cũ của ADR-0156. */
export const loTungCap = async (db: D1Database, batchId: string): Promise<boolean> => (await db.prepare(LO_TUNG_CAP).bind(batchId).first()) !== null;
// Bản xem trước: máy chủ đếm, người xem không tự tính. Một vé «huỷ được» = chưa huỷ, chưa dùng, không phải vé hãng ngoài đã mở (bảng ADR-0217 Đ3 mục 2).
const XEM_TRUOC_HUY_LO = defineSql(
  "ve-dien-tu",
  "xem_truoc_huy_lo",
  `SELECT count(*) AS tong,
          coalesce(sum(x.con_song AND x.dung), 0) AS giu_da_dung,
          coalesce(sum(x.con_song AND NOT x.dung AND x.hn_mo), 0) AS giu_hang_ngoai_da_mo,
          coalesce(sum(x.con_song AND NOT x.dung AND NOT x.hn_mo), 0) AS huy_duoc,
          coalesce(sum(x.con_song AND NOT x.dung AND NOT x.hn_mo AND x.co_phan_bo), 0) AS tra_suat,
          coalesce(sum(x.con_song AND NOT x.dung AND NOT x.hn_mo AND x.lo), 0) AS da_gui,
          count(DISTINCT CASE WHEN x.con_song AND NOT x.dung AND NOT x.hn_mo THEN x.order_id END) AS don_cap_thay
   FROM (SELECT t.status <> 'VOID' AS con_song, a.id IS NOT NULL AS co_phan_bo, a.revealed_at IS NOT NULL AS lo, a.order_id AS order_id,
                (b.source = 'HANG_NGOAI' AND a.revealed_at IS NOT NULL) AS hn_mo,
                EXISTS (SELECT 1 FROM vdt_scan s WHERE s.ticket_id = t.id AND s.ket_qua = 'DA_TINH' AND s.voided_at IS NULL) AS dung
         FROM vdt_ticket t JOIN vdt_batch b ON b.id = t.batch_id
         LEFT JOIN vdt_allocation a ON a.ticket_id = t.id AND a.released_at IS NULL
         WHERE t.batch_id = ?1 AND t.withdrawn_at IS NULL AND t.stored_at IS NOT NULL) x`,
);
export interface XemTruocHuyLo { tong: number; giu_da_dung: number; giu_hang_ngoai_da_mo: number; huy_duoc: number; tra_suat: number; da_gui: number; don_cap_thay: number }
export const xemTruocHuyLo = async (db: D1Database, batchId: string): Promise<XemTruocHuyLo> => (await db.prepare(XEM_TRUOC_HUY_LO).bind(batchId).first<XemTruocHuyLo>())!;
// Đơn có suất bị trả khi huỷ lô (để cấp vé thay và ghi dấu vết vào lịch sử đơn). Cùng bộ lọc «huỷ được».
const DON_BI_TRA_SUAT_CUA_LO = defineSql(
  "ve-dien-tu",
  "don_bi_tra_suat_cua_lo",
  `SELECT DISTINCT a.order_id FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id JOIN vdt_batch b ON b.id = t.batch_id
   WHERE t.batch_id = ?1 AND a.released_at IS NULL AND t.status <> 'VOID'
     AND NOT EXISTS (SELECT 1 FROM vdt_scan s WHERE s.ticket_id = t.id AND s.ket_qua = 'DA_TINH' AND s.voided_at IS NULL)
     AND NOT (b.source = 'HANG_NGOAI' AND a.revealed_at IS NOT NULL)
   ORDER BY a.order_id LIMIT ?2`,
);
export const donBiTraSuatCuaLo = async (db: D1Database, batchId: string, toiDa: number): Promise<string[]> =>
  (await db.prepare(DON_BI_TRA_SUAT_CUA_LO).bind(batchId, toiDa).all<{ order_id: string }>()).results.map((r) => r.order_id);
// Một lô D1: lô → VOID (đặt dấu lệnh; câu sau chỉ chạy khi chính lệnh này thắng) → trả suất → huỷ vé. Vé giữ nguyên không bị đụng vì mỗi câu sau lọc đúng bảng «huỷ được».
const BO_LO_DA_CAP = defineSql(
  "ve-dien-tu",
  "bo_lo_da_cap",
  `UPDATE vdt_batch SET status = 'VOID', last_cmd_id = ?4, updated_at = ?2, updated_by = ?3
   WHERE id = ?1 AND status <> 'VOID' AND EXISTS (SELECT 1 FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id WHERE t.batch_id = ?1)`,
);
const THU_HOI_PHAN_BO_CUA_LO = defineSql(
  "ve-dien-tu",
  "thu_hoi_phan_bo_cua_lo",
  `UPDATE vdt_allocation SET released_at = ?2, release_reason = 'THU_HOI', updated_at = ?2, updated_by = ?3
   WHERE released_at IS NULL
     AND ticket_id IN (SELECT t.id FROM vdt_ticket t WHERE t.batch_id = ?1 AND t.status <> 'VOID'
       AND NOT EXISTS (SELECT 1 FROM vdt_scan s WHERE s.ticket_id = t.id AND s.ket_qua = 'DA_TINH' AND s.voided_at IS NULL))
     AND NOT (revealed_at IS NOT NULL AND EXISTS (SELECT 1 FROM vdt_batch h WHERE h.id = ?1 AND h.source = 'HANG_NGOAI'))
     AND EXISTS (SELECT 1 FROM vdt_batch c WHERE c.id = ?1 AND c.last_cmd_id = ?4)`,
);
const HUY_VE_CUA_LO = defineSql(
  "ve-dien-tu",
  "huy_ve_cua_lo",
  `UPDATE vdt_ticket SET status = 'VOID', voided_at = ?2, voided_by = ?3, void_reason = ?5, updated_at = ?2, updated_by = ?3
   WHERE batch_id = ?1 AND status <> 'VOID' AND withdrawn_at IS NULL
     AND NOT EXISTS (SELECT 1 FROM vdt_scan s WHERE s.ticket_id = vdt_ticket.id AND s.ket_qua = 'DA_TINH' AND s.voided_at IS NULL)
     AND NOT EXISTS (SELECT 1 FROM vdt_allocation a WHERE a.ticket_id = vdt_ticket.id AND a.released_at IS NULL)
     AND EXISTS (SELECT 1 FROM vdt_batch c WHERE c.id = ?1 AND c.last_cmd_id = ?4)`,
);
export const cauBoLoDaCap = (db: D1Database, id: string, at: string, by: string | null, lenh: string): D1PreparedStatement => db.prepare(BO_LO_DA_CAP).bind(id, at, by, lenh);
export const cauThuHoiPhanBoCuaLo = (db: D1Database, id: string, at: string, by: string | null, lenh: string): D1PreparedStatement => db.prepare(THU_HOI_PHAN_BO_CUA_LO).bind(id, at, by, lenh);
const RUT_VE_HANG_NGOAI_SAU_HUY_LO = defineSql(
  "ve-dien-tu",
  "rut_ve_hang_ngoai_sau_huy_lo",
  `UPDATE vdt_ticket SET purged_at = COALESCE(purged_at, ?2), withdrawn_at = ?2
   WHERE batch_id = ?1 AND status = 'VOID' AND withdrawn_at IS NULL AND voided_at = ?2
     AND NOT EXISTS (SELECT 1 FROM vdt_allocation a WHERE a.ticket_id = vdt_ticket.id)
     AND EXISTS (SELECT 1 FROM vdt_batch c WHERE c.id = ?1 AND c.source = 'HANG_NGOAI' AND c.last_cmd_id = ?3)`,
);
/** Đứng SAU `cauHuyVeCuaLo`: rút các vé hãng ngoài vừa huỷ mà chưa từng giữ cho đơn (nhập lại được). */
export const cauRutVeHangNgoaiSauHuyLo = (db: D1Database, id: string, at: string, lenh: string): D1PreparedStatement => db.prepare(RUT_VE_HANG_NGOAI_SAU_HUY_LO).bind(id, at, lenh);
export const cauHuyVeCuaLo = (db: D1Database, id: string, at: string, by: string | null, lenh: string, lyDo: string): D1PreparedStatement => db.prepare(HUY_VE_CUA_LO).bind(id, at, by, lenh, lyDo);
/** Điều kiện cho dòng nhật ký đi kèm lô huỷ lô đã cấp: chỉ ghi khi CHÍNH lệnh này thắng lô. `id`, `lenh` là UUID đã kiểm ở route. */
export const dieuKienLenhHuyLoThang = (batchId: string, lenh: string): string => {
  if (!/^[0-9a-f-]{36}$/.test(batchId) || !/^[0-9a-f-]{36}$/.test(lenh)) throw new Error("dieuKienLenhHuyLoThang: mã không hợp lệ");
  return `EXISTS (SELECT 1 FROM vdt_batch b WHERE b.id = '${batchId}' AND b.last_cmd_id = '${lenh}')`;
};

// ---- Danh sách vé của lô và tìm theo số sê-ri: số sê-ri, hạn, tình trạng; KHÔNG mã vé, KHÔNG khoá kho. Mã đơn do route lọc theo `order.view`. ----
const SELECT_VE_TRONG_LO = `SELECT t.id AS ve_id, t.serial AS so_seri, t.valid_from, t.valid_to, t.status AS ve_status, t.voided_at, t.voided_by, t.void_reason, t.withdrawn_at, b.id AS batch_id, b.source AS nguon, b.catalog_code, b.pax_group AS nhom_lo, b.printed_name, b.status AS lo_status,
          a.order_id, a.order_service_id, a.id IS NOT NULL AS co_phan_bo, a.revealed_at IS NOT NULL AS da_lo,
          EXISTS (SELECT 1 FROM vdt_scan s WHERE s.ticket_id = t.id AND s.ket_qua = 'DA_TINH' AND s.voided_at IS NULL) AS da_dung,
          EXISTS (SELECT 1 FROM vdt_allocation x WHERE x.ticket_id = t.id) AS tung_giu,
          CASE WHEN t.withdrawn_at IS NULL THEN 0 ELSE (EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND s.ticket_code = t.ticket_code)
           OR EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND s.content_hash = t.content_hash)
           OR EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND (length(s.ticket_code) = 36 AND length(t.ticket_code) = 36 AND s.ticket_code NOT GLOB '*[^0-9]*' AND t.ticket_code NOT GLOB '*[^0-9]*' AND substr(s.ticket_code, -12) = substr(t.ticket_code, -12)))) END AS da_nhap_lai
   FROM vdt_ticket t JOIN vdt_batch b ON b.id = t.batch_id
   LEFT JOIN vdt_allocation a ON a.ticket_id = t.id AND a.released_at IS NULL`;
// Vé hiện trong danh sách: vé còn trong sổ, và vé HUỶ qua đường ADR-0217 (có `voided_at`) dù đã rút để nhập lại được. Vé rút theo đường cũ (lô chưa cấp, không `voided_at`) vẫn ẩn: đã có mục «Lô đã huỷ gần đây».
const VE_TRONG_LO = defineSql("ve-dien-tu", "ve_trong_lo", `${SELECT_VE_TRONG_LO}\n   WHERE t.batch_id = ?1 AND (t.withdrawn_at IS NULL OR t.voided_at IS NOT NULL) AND t.stored_at IS NOT NULL ORDER BY t.valid_to, t.serial LIMIT ?2 OFFSET ?3`);
const TONG_VE_TRONG_LO = defineSql("ve-dien-tu", "tong_ve_trong_lo", "SELECT count(*) AS n FROM vdt_ticket t WHERE t.batch_id = ?1 AND (t.withdrawn_at IS NULL OR t.voided_at IS NOT NULL) AND t.stored_at IS NOT NULL");
const VE_THEO_SO_SERI = defineSql("ve-dien-tu", "ve_theo_so_seri", `${SELECT_VE_TRONG_LO}\n   WHERE t.serial = ?1 AND (t.withdrawn_at IS NULL OR t.voided_at IS NOT NULL) AND t.stored_at IS NOT NULL`);
export interface VeTrongLoRow { ve_id: string; so_seri: string; valid_from: string; valid_to: string; ve_status: string; voided_at: string | null; voided_by: string | null; void_reason: string | null; withdrawn_at: string | null; batch_id: string; nguon: NguonVe; catalog_code: string; nhom_lo: string; printed_name: string; lo_status: string;
  order_id: string | null; order_service_id: string | null; co_phan_bo: number; da_lo: number; da_dung: number; tung_giu: number; da_nhap_lai: number }
/** Một trang vé (`gioiHan` dòng, bỏ qua `boQua`); route xin `gioiHan + 1` để biết còn trang sau. */
export const veTrongLo = async (db: D1Database, batchId: string, gioiHan: number, boQua: number): Promise<VeTrongLoRow[]> => (await db.prepare(VE_TRONG_LO).bind(batchId, gioiHan, boQua).all<VeTrongLoRow>()).results;
export const tongVeTrongLo = async (db: D1Database, batchId: string): Promise<number> => (await db.prepare(TONG_VE_TRONG_LO).bind(batchId).first<{ n: number }>())?.n ?? 0;
export const veTheoSoSeri = (db: D1Database, soSeri: string): Promise<VeTrongLoRow | null> => db.prepare(VE_THEO_SO_SERI).bind(soSeri).first<VeTrongLoRow>();
// Đặc tả 2026-12-08-xem-tung-ve-cua-don: vé ĐƠN ĐANG GIỮ (phân bổ mở — cùng điều kiện «vé đã cấp chưa đóng» của lệnh Xoá) và lượt «đã dùng» chưa bỏ của đơn (cùng điều kiện
// câu chặn Huỷ đơn `CHAN_VE_DA_DUNG`: theo `order_id` của lượt, không theo phân bổ) — để giao diện bỏ đúng những lượt đang chặn huỷ.
const VE_CUA_DON = defineSql("ve-dien-tu", "ve_cua_don", `${SELECT_VE_TRONG_LO}\n   WHERE a.order_id = ?1 ORDER BY b.catalog_code, a.pax_group, a.slot_no`);
export const veCuaDon = async (db: D1Database, orderId: string): Promise<VeTrongLoRow[]> => (await db.prepare(VE_CUA_DON).bind(orderId).all<VeTrongLoRow>()).results;
const LUOT_DA_DUNG_CUA_DON = defineSql("ve-dien-tu", "luot_da_dung_cua_don",
  "SELECT s.id, t.serial AS so_seri, s.scanned_at, s.scanned_by FROM vdt_scan s JOIN vdt_ticket t ON t.id = s.ticket_id WHERE s.order_id = ?1 AND s.ket_qua = 'DA_TINH' AND s.voided_at IS NULL ORDER BY s.scanned_at, s.id");
export interface LuotDaDungRow { id: string; so_seri: string; scanned_at: string; scanned_by: string | null }
export const luotDaDungCuaDon = async (db: D1Database, orderId: string): Promise<LuotDaDungRow[]> => (await db.prepare(LUOT_DA_DUNG_CUA_DON).bind(orderId).all<LuotDaDungRow>()).results;

// ---- Điều kiện chặn XOÁ DỊCH VỤ (ADR-0238 Phần 3, Task 2; kế hoạch «lô vé còn vé chưa dùng») — ?1 = mã dịch vụ, ?2 = hôm nay (ngày Việt Nam). CHỈ gốc lắp ráp gọi.
/** Lô vé (chưa bỏ) của dịch vụ còn ít nhất một vé CHƯA DÙNG: chưa cấp cho đơn (`AVAILABLE`) và còn hạn. Vé đã cấp thuộc đơn — đơn chưa xong đã chặn ở orders. */
export const DEM_LO_VE_CON_VE_THEO_DICH_VU = `(SELECT count(*) FROM vdt_batch b WHERE b.catalog_code = ?1 AND b.status <> 'VOID'
     AND EXISTS (SELECT 1 FROM vdt_ticket t WHERE t.batch_id = b.id AND t.status = 'AVAILABLE' AND t.valid_to >= ?2))`;
const VUONG_XOA_DICH_VU = defineSql("ve-dien-tu", "xoa_dich_vu_vuong", cauDemVuongMau([["dv_lo_ve", DEM_LO_VE_CON_VE_THEO_DICH_VU]]));
const GAC_XOA_DICH_VU = defineSql("ve-dien-tu", "xoa_dich_vu_gac", gacTuDem("dv_lo_ve", DEM_LO_VE_CON_VE_THEO_DICH_VU));
export async function demLoVeTheoDichVu(db: D1Database, ma: string, homNay: string): Promise<{ dv_lo_ve: number }> {
  return { dv_lo_ve: (await db.prepare(VUONG_XOA_DICH_VU).bind(ma, homNay).first<{ dv_lo_ve: number }>())?.dv_lo_ve ?? 0 };
}
export const cauGacLoVeTheoDichVu = (db: D1Database, ma: string, homNay: string): D1PreparedStatement => db.prepare(GAC_XOA_DICH_VU).bind(ma, homNay);
