// TỆP SQL "NỬA NGHIÊM" của module orders cho THÙNG RÁC CỦA ĐƠN (ADR-0238 Đ1, Đ6; migration 0196 — bảng `ord_order_trash`; hằng `NUA_NGHIEM` ở src/architecture.test.ts).
// Mọi câu đăng ký bằng `defineSql` (câu TĨNH, tham số ?N) và chịu bài EXPLAIN: chỉ chạm bảng của orders và view công bố `v_stf_staff_label` (tên người xoá), `v_pty_party_trash` (câu
// gác bên đặt đã xoá — Phần 2 Task 6). KHÔNG bao giờ nhắc
// bảng tiền của billing — «đơn đã có tiền» tới qua `ctx.donDaCoTien` do gốc lắp ráp tiêm; tệp này chỉ xét lời khai đặt cọc của chính đơn (`orders.declared_deposit`).
// Import kèm đuôi .ts, KHÔNG import module khác lúc chạy (bài kiểm kiến trúc nạp tệp này thẳng bằng Node): câu nhật ký (`auditStatement`) do route ghép vào lô.
//
// KHUÔN LÔ (rút từ vòng soát Task 2): «Xoá» = MỘT câu chèn dòng mở (lính gác «chưa có dòng mở» TRONG câu; chỉ mục duy nhất một phần là lưới thứ hai) rồi nhật ký `changes() > 0`.
// Không lô nào ở đây sửa `orders` hay chèn bảng bị trigger `*_khong_ghi_don_da_xoa` canh: lô xoá chèn dòng Thùng rác SAU mọi câu như thế (hôm nay không có câu nào), lô khôi phục
// sửa dòng Thùng rác TRƯỚC mọi câu như thế — đơn ra khỏi Thùng rác y nguyên (Trọng tâm soát 5: không đổi cả `orders.updated_at`).
import { defineSql } from "../../shared/sql-registry.ts";
import { DAU_CHAN_XOA } from "../../shared/thung-rac.ts";
import { cauDemVuongMau, gacTuDem, trongTap } from "../../shared/thung-rac-ho-so.ts";

const BIET_DANH = /^[A-Za-z_][A-Za-z0-9_]*$/;
/**
 * Đoạn điều kiện «đơn còn sống» (không có dòng Thùng rác mở) để ghép vào câu cũ của orders — `bietDanh` = bí danh của bảng `orders` trong câu đó. CHỈ dùng trong module orders
 * (đọc thẳng bảng `ord_order_trash`); KHÔNG xuất qua `index.ts` — module khác lọc bằng view công bố `v_ord_order_trash` hoặc `locDonConSong` / `donTrongThungRac`.
 */
export function DIEU_KIEN_DON_CON_SONG(bietDanh: string): string {
  if (!BIET_DANH.test(bietDanh)) throw new Error(`DIEU_KIEN_DON_CON_SONG: bí danh không hợp lệ «${bietDanh}»`);
  return `NOT EXISTS (SELECT 1 FROM ord_order_trash t_xoa WHERE t_xoa.order_id = ${bietDanh}.id AND t_xoa.restored_at IS NULL)`;
}

// ---- Đọc ------------------------------------------------------------------------------------------------------------------------------------------

export interface DonDeXoaRow {
  id: string;
  order_code: string;
  staff_id: string;
  status: "draft" | "confirmed" | "cancelled";
  declared_deposit: number;
}
/** Dữ kiện của MỘT đơn cho lệnh Xoá / Khôi phục: người lập (ô `order.modify` của người xoá), trạng thái (nháp chỉ người lập ghi — ADR-0135 Đ2), lời khai đặt cọc (ADR-0238 Đ4). */
const DON_DE_XOA = defineSql("orders", "thung_rac_don_de_xoa", "SELECT o.id, o.order_code, o.staff_id, o.status, o.declared_deposit FROM orders o WHERE o.id = ?1");
export const donDeXoa = (db: D1Database, orderId: string): Promise<DonDeXoaRow | null> => db.prepare(DON_DE_XOA).bind(orderId).first<DonDeXoaRow>();

const TRONG_THUNG_RAC = defineSql(
  "orders",
  "thung_rac_co_dong_mo",
  "SELECT EXISTS (SELECT 1 FROM ord_order_trash t WHERE t.order_id = ?1 AND t.restored_at IS NULL) AS co",
);
/** Đơn đang ở Thùng rác (có dòng mở). Một truy vấn. */
export async function donTrongThungRac(db: D1Database, orderId: string): Promise<boolean> {
  return ((await db.prepare(TRONG_THUNG_RAC).bind(orderId).first<{ co: number }>())?.co ?? 0) !== 0;
}

const NHAP_NGUOI_LAP_XOA = defineSql(
  "orders",
  "thung_rac_nhap_nguoi_lap_xoa",
  `SELECT EXISTS (SELECT 1 FROM ord_order_trash t JOIN orders o ON o.id = t.order_id
                  WHERE t.order_id = ?1 AND t.restored_at IS NULL AND o.status = 'draft' AND t.deleted_by = o.staff_id) AS co`,
);
/**
 * Nháp đang ở Thùng rác mà người xoá là CHÍNH người lập (chủ dự án 2026-12-01, C6 — ngoại lệ có tên của ADR-0135: Toàn quyền đọc được nháp đó từ trang «Thùng rác»).
 * Dòng Thùng rác do người khác đặt không tính (lệnh Xoá nháp chỉ người lập gọi được — ADR-0135 Đ2). Một truy vấn.
 */
export async function nhapNguoiLapDaXoa(db: D1Database, orderId: string): Promise<boolean> {
  return ((await db.prepare(NHAP_NGUOI_LAP_XOA).bind(orderId).first<{ co: number }>())?.co ?? 0) !== 0;
}

const DON_CON_SONG_TRONG = defineSql(
  "orders",
  "thung_rac_don_con_song_trong",
  `SELECT o.id FROM orders o WHERE o.id IN (SELECT value FROM json_each(?1)) AND ${DIEU_KIEN_DON_CON_SONG("o")}`,
);
/** Trong `orderIds`, các đơn CÓ THẬT và KHÔNG ở Thùng rác. Mảng rỗng ⇒ tập rỗng, không truy vấn. Một truy vấn, một tham số (mảng JSON). */
export async function locDonConSong(db: D1Database, orderIds: readonly string[]): Promise<Set<string>> {
  if (orderIds.length === 0) return new Set();
  const rows = (await db.prepare(DON_CON_SONG_TRONG).bind(JSON.stringify([...new Set(orderIds)])).all<{ id: string }>()).results;
  return new Set(rows.map((r) => r.id));
}

export interface DonTrongThungRacRow {
  id: string;
  order_code: string;
  customer_name: string;
  nguoi_xoa: string;
  deleted_at: string;
  reason: string;
}
/** Trang «Thùng rác» (ADR-0238 Đ6 — chỉ Toàn quyền, route hỏi `data.restore`): mọi đơn đang có dòng mở, mới xoá trước. Tên khách đủ (Toàn quyền xem đủ); người xoá = tên hiển thị. */
const DANH_SACH = defineSql(
  "orders",
  "thung_rac_danh_sach",
  `SELECT t.order_id AS id, o.order_code, o.customer_name, COALESCE(s.label, '') AS nguoi_xoa, t.deleted_at, t.reason
   FROM ord_order_trash t JOIN orders o ON o.id = t.order_id LEFT JOIN v_stf_staff_label s ON s.id = t.deleted_by
   WHERE t.restored_at IS NULL AND o.purged_at IS NULL -- ADR-0288: đơn đã xoá hẳn không còn ở trang
   ORDER BY t.deleted_at DESC, t.order_id`,
);
export async function danhSachThungRac(db: D1Database): Promise<DonTrongThungRacRow[]> {
  return (await db.prepare(DANH_SACH).all<DonTrongThungRacRow>()).results;
}

// ---- Ghi (câu CHƯA CHẠY — route ghép vào một `db.batch` cùng nhật ký) -----------------------------------------------------------------------------

/** Xoá: chèn dòng mở CHỈ KHI đơn chưa có dòng mở (?2). Thua đua ⇒ `changes() = 0` (hoặc va chỉ mục `ord_order_trash_open_uq`) — route trả 409 `da_xoa`. */
const CHEN = defineSql(
  "orders",
  "thung_rac_chen",
  `INSERT INTO ord_order_trash (id, order_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?3, ?4, ?3, ?4
   WHERE NOT EXISTS (SELECT 1 FROM ord_order_trash t WHERE t.order_id = ?2 AND t.restored_at IS NULL)`,
);
export const cauChenThungRac = (db: D1Database, v: { id: string; orderId: string; at: string; by: string; lyDo: string }): D1PreparedStatement =>
  db.prepare(CHEN).bind(v.id, v.orderId, v.at, v.by, v.lyDo);

/** Khôi phục: đặt ba cột khôi phục (một lần — trigger `ord_order_trash_restore_once`) của dòng ĐANG MỞ. Không có dòng mở ⇒ `changes() = 0` — route trả 409. */
const KHOI_PHUC = defineSql(
  "orders",
  "thung_rac_khoi_phuc",
  `UPDATE ord_order_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3
   WHERE order_id = ?1 AND restored_at IS NULL`,
);
export const cauKhoiPhucThungRac = (db: D1Database, v: { orderId: string; at: string; by: string; lyDo: string }): D1PreparedStatement =>
  db.prepare(KHOI_PHUC).bind(v.orderId, v.at, v.by, v.lyDo);

/**
 * Câu gác CHƯA CHẠY của lô Xoá (vòng sửa 1, I-1 — cùng khuôn câu gác của billing / van-chuyen / ve-dien-tu): lời khai đặt cọc của đơn > 0 (đọc thận trọng «khoản cọc» — ADR-0238 Đ4)
 * ⇒ `json_extract` với đường dẫn hỏng ném lỗi mang dấu `DAU_CHAN_XOA.tien` ⇒ cả lô lui. Route chỉ thêm câu này khi luật «đơn có tiền chỉ Toàn quyền» áp cho người gọi.
 */
const CHAN_LOI_KHAI_COC = defineSql(
  "orders",
  "thung_rac_chan_loi_khai_coc",
  `SELECT json_extract('{}', '${DAU_CHAN_XOA.tien}') WHERE (SELECT o.declared_deposit FROM orders o WHERE o.id = ?1) > 0`,
);
export const cauChanLoiKhaiCoc = (db: D1Database, orderId: string): D1PreparedStatement => db.prepare(CHAN_LOI_KHAI_COC).bind(orderId);

/** Lỗi va chỉ mục «một dòng mở mỗi đơn» (hai lệnh Xoá cùng lúc). Lỗi khác ⇒ false, để không nuốt lỗi thật. */
export const laVaDongMoThungRac = (e: unknown): boolean => /UNIQUE constraint failed: ord_order_trash\.order_id/.test(e instanceof Error ? e.message : String(e));

// ---- Điều kiện chặn XOÁ HỒ SƠ / TÀI KHOẢN (ADR-0238 Phần 2, Task 2; kế hoạch 2026-12-03 «Quyết định») -----------------------------------------------------------
// CHỈ gốc lắp ráp gọi (qua index.ts). Câu đếm và câu gác dựng từ CÙNG một hằng biểu thức (bài so đôi src/thung-rac-ho-so-cau-gac.test.ts). Đơn ĐÃ XOÁ không tính ở điều kiện nào.

/**
 * Bộ cột hồ sơ là BÊN của đơn (ruling 12): hai cột của `orders`, ba cột hồ sơ của `ord_service_terms`. MỘT nguồn cho «đơn gắn với hồ sơ» (`DEM_DON_GAN_HO_SO`, điều kiện Xoá) và cho
 * lệnh Khôi phục đơn (`hoSoBenCuaDon` — đơn trở lại không được trỏ hồ sơ đang ở Thùng rác; ADR-0238 Phần 2, Task 6, ruling 10c).
 */
export const COT_BEN_DON = { orders: ["booker_party_id", "acting_party_id"], ord_service_terms: ["beneficiary_party_id", "seller_party_id", "supplier_party_id"] } as const;
/**
 * «Đơn gắn với hồ sơ» (ADR-0164 Đ2; ruling 12 của sổ điều phối): đơn CHƯA XOÁ — kể cả đã huỷ, đã giao — mà hồ sơ của TẬP (?1, mảng JSON) là BÊN của đơn: bên đặt, bên thay mặt,
 * hoặc một trong ba cột hồ sơ của bản chụp phần đối tác (`ord_service_terms`: người hưởng, bên bán, nhà cung cấp — mọi dòng, kể cả dòng đã thay). Áp cho cả hồ sơ gắn tài khoản.
 * Người được mời Bán hàng (`sales_invitee_party_id`) KHÔNG phải bên của đơn: chỉ chặn qua việc dở (`DEM_DON_DUOC_MOI_BAN_HANG`), đúng lời chủ P2-1.
 * Bất biến `R-PTY-XOA-2` (Task 7) phải dùng ĐÚNG tập cột này.
 */
export const DEM_DON_GAN_HO_SO = `(SELECT count(*) FROM orders o WHERE o.id IN (
     SELECT x.id FROM orders x WHERE ${COT_BEN_DON.orders.map((c) => trongTap(`x.${c}`)).join(" OR ")}
     UNION SELECT t.order_id FROM ord_service_terms t WHERE ${COT_BEN_DON.ord_service_terms.map((c) => trongTap(`t.${c}`)).join(" OR ")})
   AND ${DIEU_KIEN_DON_CON_SONG("o")})`;
/** Mọi hồ sơ là BÊN của đơn ?1 (theo `COT_BEN_DON`, mọi dòng bản chụp kể cả dòng đã thay), cột `p` — MỘT đoạn cho câu đọc lẫn câu gác của lô Khôi phục. */
const BEN_CUA_DON = `SELECT DISTINCT p FROM (
     ${COT_BEN_DON.orders.map((c) => `SELECT ${c} AS p FROM orders WHERE id = ?1`).join(" UNION ALL ")}
     UNION ALL ${COT_BEN_DON.ord_service_terms.map((c) => `SELECT ${c} AS p FROM ord_service_terms WHERE order_id = ?1`).join(" UNION ALL ")}) WHERE p IS NOT NULL`;
const HO_SO_BEN_CUA_DON = defineSql("orders", "thung_rac_ho_so_ben_cua_don", BEN_CUA_DON);
export async function hoSoBenCuaDon(db: D1Database, orderId: string): Promise<string[]> {
  const r = await db.prepare(HO_SO_BEN_CUA_DON).bind(orderId).all<{ p: string }>();
  return r.results.map((x) => x.p);
}
/**
 * Câu gác CHƯA CHẠY của lô KHÔI PHỤC ĐƠN (đợt sửa cuối Task 7b mục 7; soát Task 6 phần 1, nhỏ 4): cổng `chanGhiHoSoDaXoa(...hoSoBenCuaDon)` của route kiểm TRƯỚC lô — lệnh Xoá hồ sơ chạy
 * chen giữa (đơn đang ở Thùng rác nên không chặn nó) sẽ để lại đơn sống trỏ hồ sơ đã xoá (trái R-PTY-XOA-2). Câu này dựng từ CÙNG đoạn `BEN_CUA_DON`, đứng ĐẦU lô: một bên của đơn đang ở
 * Thùng rác (tập hồ sơ — kể cả hồ sơ phụ — qua view công bố `v_pty_party_trash`) ⇒ ném lỗi mang dấu `DAU_KHOI_PHUC_BEN_DA_XOA` ⇒ cả lô lui; route trả 409 `ho_so_cua_don_da_xoa`.
 */
export const DAU_KHOI_PHUC_BEN_DA_XOA = "khoi_phuc_don_ben_da_xoa";
const GAC_KHOI_PHUC_BEN_DA_XOA = defineSql("orders", "thung_rac_gac_khoi_phuc_ben_da_xoa",
  `SELECT json_extract('{}', '${DAU_KHOI_PHUC_BEN_DA_XOA}') WHERE EXISTS (SELECT 1 FROM (${BEN_CUA_DON}) b WHERE b.p IN (SELECT t.party_id FROM v_pty_party_trash t))`);
export const cauGacKhoiPhucBenDaXoa = (db: D1Database, orderId: string): D1PreparedStatement => db.prepare(GAC_KHOI_PHUC_BEN_DA_XOA).bind(orderId);
export const laGacKhoiPhucBenDaXoa = (e: unknown): boolean => (e instanceof Error ? e.message : String(e)).includes(DAU_KHOI_PHUC_BEN_DA_XOA);
/**
 * Câu gác của lô LẬP / LƯU NHÁP (ADR-0238 Phần 2, Task 6 — ruling 4; khuôn `SELECT json_extract('{}', '<dấu>') WHERE …` của DAU_CHAN_XOA): bên đặt gửi lên đã vào Thùng rác giữa lúc route
 * kiểm và lúc lô chạy ⇒ `BOOKER_VALUE` của repository.ts ra NULL, đơn sẽ lặng lẽ mất bên đặt. Câu này đứng TRƯỚC câu ghi đơn: dấu mở đầu bằng `da_xoa:` ⇒ đường hỏng làm cả lô lui và router
 * trả 410 «Dữ liệu này đã bị xoá» như lỗi `da_xoa:` của trigger 0198. Tập hồ sơ (cả hồ sơ phụ đã gộp) đọc qua view công bố `v_pty_party_trash` của parties.
 */
const GAC_BEN_DAT_DA_XOA = defineSql("orders", "thung_rac_ho_so_gac_ben_dat",
  "SELECT json_extract('{}', 'da_xoa: ben_dat') WHERE ?1 IN (SELECT t.party_id FROM v_pty_party_trash t)");
export const cauGacBenDatDaXoa = (db: D1Database, partyId: string | null): D1PreparedStatement[] => (partyId === null ? [] : [db.prepare(GAC_BEN_DAT_DA_XOA).bind(partyId)]);
/**
 * Việc dở của người được mời Bán hàng (ruling 12): đơn CHƯA XOÁ có hồ sơ của tập ở `sales_invitee_party_id`, còn nháp (kể cả chờ xác nhận) hoặc đã xác nhận chưa giao. Đơn đã giao,
 * đã huỷ không chặn. Áp cho mọi hồ sơ (kể cả tài khoản lai ngoài công ty).
 */
export const DEM_DON_DUOC_MOI_BAN_HANG = `(SELECT count(*) FROM orders o WHERE ${trongTap("o.sales_invitee_party_id")} AND o.status IN ('draft', 'confirmed') AND o.delivered_at IS NULL
     AND ${DIEU_KIEN_DON_CON_SONG("o")})`;
const DON_GAN_HO_SO = defineSql("orders", "thung_rac_ho_so_don_gan",
  cauDemVuongMau([["don_chua_xoa", DEM_DON_GAN_HO_SO], ["ban_hang_duoc_moi", DEM_DON_DUOC_MOI_BAN_HANG]]));
const GAC_DON_GAN_HO_SO = defineSql("orders", "thung_rac_ho_so_gac_don_gan", gacTuDem("don_chua_xoa", DEM_DON_GAN_HO_SO));
const GAC_DON_DUOC_MOI = defineSql("orders", "thung_rac_ho_so_gac_duoc_moi_ban_hang", gacTuDem("ban_hang_duoc_moi", DEM_DON_DUOC_MOI_BAN_HANG));
export async function demDonGanHoSo(db: D1Database, tap: readonly string[]): Promise<{ don_chua_xoa: number; ban_hang_duoc_moi: number }> {
  const r = await db.prepare(DON_GAN_HO_SO).bind(JSON.stringify(tap)).first<{ don_chua_xoa: number; ban_hang_duoc_moi: number }>();
  return { don_chua_xoa: r?.don_chua_xoa ?? 0, ban_hang_duoc_moi: r?.ban_hang_duoc_moi ?? 0 };
}
export const cauGacDonGanHoSo = (db: D1Database, tap: readonly string[]): D1PreparedStatement[] =>
  [db.prepare(GAC_DON_GAN_HO_SO).bind(JSON.stringify(tap)), db.prepare(GAC_DON_DUOC_MOI).bind(JSON.stringify(tap))];

/**
 * «Việc dở» của TÀI KHOẢN ?1 ở orders (kế hoạch «Quyết định»): đơn do chính người đó LẬP (`orders.staff_id`) còn nháp (kể cả chờ xác nhận) hoặc đã xác nhận chưa giao, chưa xoá.
 * Đơn huỷ KHÔNG tính. «Đang phụ trách» là dữ liệu của dispatch (DEM_DON_DANG_PHU_TRACH_CUA_TAP).
 */
export const DEM_DON_DANG_LAM = `(SELECT count(*) FROM orders o WHERE o.staff_id = ?1 AND o.status IN ('draft', 'confirmed') AND o.delivered_at IS NULL AND ${DIEU_KIEN_DON_CON_SONG("o")})`;
const DON_DANG_LAM = defineSql("orders", "thung_rac_tai_khoan_don_dang_lam", cauDemVuongMau([["don_dang_lam", DEM_DON_DANG_LAM]]));
const GAC_DON_DANG_LAM = defineSql("orders", "thung_rac_tai_khoan_gac_don_dang_lam", gacTuDem("don_dang_lam", DEM_DON_DANG_LAM));
export async function demDonDangLam(db: D1Database, staffId: string): Promise<{ don_dang_lam: number }> {
  return { don_dang_lam: (await db.prepare(DON_DANG_LAM).bind(staffId).first<{ don_dang_lam: number }>())?.don_dang_lam ?? 0 };
}
export const cauGacDonDangLam = (db: D1Database, staffId: string): D1PreparedStatement => db.prepare(GAC_DON_DANG_LAM).bind(staffId);

// ---- Điều kiện chặn XOÁ DỊCH VỤ (ADR-0238 Phần 3, Task 2; kế hoạch «không còn gì đang áp theo»; ruling 3) --------------------------------------------------------------------
// CHỈ gốc lắp ráp gọi (qua index.ts). ?1 = mã dịch vụ, ?2 = mốc ISO lúc gọi. Câu đếm và câu gác dựng từ CÙNG một hằng (bài so đôi src/thung-rac-ho-so-cau-gac.test.ts).
/**
 * Đơn có dịch vụ ?1 mà CHƯA XONG — nháp (kể cả chờ xác nhận) hoặc đã xác nhận chưa giao (cùng vế «chưa xong» với `DEM_DON_DANG_LAM`) — KỂ CẢ đơn ở Thùng rác (ruling 3: khôi phục đơn thì dịch vụ
 * phải còn chọn được). Đơn đã giao, đã huỷ không chặn (bản chụp giữ tên, giá — Trọng tâm 2).
 */
export const DEM_DON_CHUA_XONG_THEO_DICH_VU = `(SELECT count(*) FROM orders o WHERE o.status IN ('draft', 'confirmed') AND o.delivered_at IS NULL
     AND EXISTS (SELECT 1 FROM order_service s WHERE s.order_id = o.id AND s.catalog_code = ?1))`;
/** Tập con đang ở Thùng rác của `DEM_DON_CHUA_XONG_THEO_DICH_VU` — chỉ để câu 409 nói «trong đó N đơn ở Thùng rác — nhờ Toàn quyền» (ruling 3); câu gác của tập lớn phủ. */
export const DEM_DON_CHUA_XONG_THEO_DICH_VU_O_THUNG_RAC = `(SELECT count(*) FROM orders o WHERE o.status IN ('draft', 'confirmed') AND o.delivered_at IS NULL
     AND EXISTS (SELECT 1 FROM order_service s WHERE s.order_id = o.id AND s.catalog_code = ?1) AND NOT ${DIEU_KIEN_DON_CON_SONG("o")})`;
/** Dấu «Trả lúc check-in» theo DỊCH VỤ ?1 còn mở (gỡ dấu đặt `valid_to` — cùng vế «dòng hiện hành» `valid_to IS NULL` của danh sách dấu, cộng dòng đóng ở tương lai). */
export const DEM_DAU_TRA_CHECKIN_THEO_DICH_VU = `(SELECT count(*) FROM ord_checkin_service_rule r WHERE r.target_kind = 'SERVICE' AND r.target_code = ?1
     AND (r.valid_to IS NULL OR r.valid_to > ?2))`;
const VUONG_XOA_DICH_VU = defineSql("orders", "thung_rac_dich_vu_vuong",
  cauDemVuongMau([["dv_don_chua_xong", DEM_DON_CHUA_XONG_THEO_DICH_VU], ["dv_don_o_thung_rac", DEM_DON_CHUA_XONG_THEO_DICH_VU_O_THUNG_RAC], ["dv_tra_checkin", DEM_DAU_TRA_CHECKIN_THEO_DICH_VU]]));
const GAC_DON_DICH_VU = defineSql("orders", "thung_rac_dich_vu_gac_don", gacTuDem("dv_don_chua_xong", DEM_DON_CHUA_XONG_THEO_DICH_VU));
const GAC_TRA_CHECKIN_DICH_VU = defineSql("orders", "thung_rac_dich_vu_gac_tra_checkin", gacTuDem("dv_tra_checkin", DEM_DAU_TRA_CHECKIN_THEO_DICH_VU));
export async function demVuongDichVuOrders(db: D1Database, ma: string, bayGio: string): Promise<{ dv_don_chua_xong: number; dv_don_o_thung_rac: number; dv_tra_checkin: number }> {
  const r = await db.prepare(VUONG_XOA_DICH_VU).bind(ma, bayGio).first<{ dv_don_chua_xong: number; dv_don_o_thung_rac: number; dv_tra_checkin: number }>();
  return { dv_don_chua_xong: r?.dv_don_chua_xong ?? 0, dv_don_o_thung_rac: r?.dv_don_o_thung_rac ?? 0, dv_tra_checkin: r?.dv_tra_checkin ?? 0 };
}
export const cauGacDichVuOrders = (db: D1Database, ma: string, bayGio: string): D1PreparedStatement[] =>
  [db.prepare(GAC_DON_DICH_VU).bind(ma), db.prepare(GAC_TRA_CHECKIN_DICH_VU).bind(ma, bayGio)];
