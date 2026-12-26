// SQL THÙNG RÁC CỦA TÀI KHOẢN (ADR-0238 Phần 2, Task 3; migration 0198 — bảng stf_staff_trash, view v_stf_staff_trash). Tệp NGHIÊM (STRICT của src/architecture.test.ts): mọi câu
// qua `defineSql` (câu TĨNH, tham số ?N, bài EXPLAIN). Chỉ chạm bảng của staff và view công bố v_pty_party_label (tên hồ sơ — cạnh staff → parties có sẵn).
// Câu ghi trả CHƯA CHẠY: module accounts ghép vào MỘT `db.batch()` cùng câu gác, câu ngưng tài khoản, nhật ký (accounts không có SQL riêng).
// KHUÔN LÔ (khác Phần 1): câu chèn KHÔNG có lính gác «chưa có dòng mở» — lô Xoá tài khoản có nhiều câu không điều kiện sau nó, nên lần xoá thứ hai phải ĐỔ CẢ LÔ ở chỉ mục duy nhất một
// phần `stf_staff_trash_open_uq` (route dịch `laVaDongMoThungRacTaiKhoan` ra 409 «đã xoá»), không được lặng lẽ chèn 0 dòng rồi chạy tiếp. Lô Khôi phục đặt câu gác «đang ở Thùng rác»
// (`cauGacDangOThungRacTaiKhoan`) ĐẦU lô vì cùng lý do.
// Import kèm đuôi .ts (bài kiểm kiến trúc nạp tệp này thẳng bằng Node).
import { defineSql } from "../../shared/sql-registry.ts";
import { NO_PARTY_LABEL } from "./repository.ts";
import { DAU_HO_SO_VUA_GAN_TAI_KHOAN } from "../../shared/thung-rac-ho-so.ts";

/** Dấu của câu gác lô Khôi phục: tài khoản không còn dòng mở (người khác vừa khôi phục). Chữ thường + gạch dưới, không chứa / không nằm trong dấu nào của DAU_VUONG_XOA, DAU_CHAN_XOA. */
export const DAU_KHONG_O_THUNG_RAC_TAI_KHOAN = "khoi_phuc_tai_khoan_khong_o_thung_rac";

const TRONG_THUNG_RAC = defineSql("staff", "thung_rac_tai_khoan_co_dong_mo", "SELECT EXISTS (SELECT 1 FROM v_stf_staff_trash x WHERE x.staff_id = ?1) AS co");
/** Tài khoản đang ở Thùng rác (có dòng mở). Một truy vấn. */
export async function taiKhoanTrongThungRac(db: D1Database, staffId: string): Promise<boolean> {
  return ((await db.prepare(TRONG_THUNG_RAC).bind(staffId).first<{ co: number }>())?.co ?? 0) !== 0;
}
/**
 * MỌI tài khoản đang ở Thùng rác (ADR-0238 Phần 2, Task 5 Bước 2 — N4): đường đọc của màn Quản lý tài khoản (danh sách, sổ phiên, khối «Người giữ Quyền xoá») lọc bằng tập này — MỘT truy vấn
 * cho cả màn. Câu chung `LIST` / `listAll` KHÔNG đổi (module khác — dispatch, thongbao, feedback — đọc nó theo luật riêng; lọc ở đó là Task 6).
 */
const DA_XOA_TAT_CA = defineSql("staff", "thung_rac_tai_khoan_tat_ca", "SELECT x.staff_id FROM v_stf_staff_trash x");
export async function taiKhoanDaXoaTatCa(db: D1Database): Promise<Set<string>> {
  return new Set((await db.prepare(DA_XOA_TAT_CA).all<{ staff_id: string }>()).results.map((r) => r.staff_id));
}

/** Xoá: dòng mở. `?5` = lý do (NULL khi người xoá để trống — cột nhận NULL, 0198). Lần hai vấp chỉ mục duy nhất một phần ⇒ cả lô lui. */
const CHEN = defineSql(
  "staff",
  "thung_rac_tai_khoan_chen",
  `INSERT INTO stf_staff_trash (id, staff_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?3, ?4, ?3, ?4)`,
);
export const cauChenThungRacTaiKhoan = (db: D1Database, v: { staffId: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement =>
  db.prepare(CHEN).bind(crypto.randomUUID(), v.staffId, v.at, v.by, v.lyDo);
/** Lỗi lô Xoá do đã có dòng mở (hai lệnh Xoá cùng lúc). */
export const laVaDongMoThungRacTaiKhoan = (e: unknown): boolean => /UNIQUE constraint failed: stf_staff_trash\.staff_id/.test(e instanceof Error ? e.message : String(e));

/** Câu gác ĐẦU lô Khôi phục: không còn dòng mở ⇒ ném lỗi mang dấu ⇒ cả lô lui (không câu quyền nào chạy cho tài khoản không ở Thùng rác). */
const GAC_DANG_O = defineSql(
  "staff",
  "thung_rac_tai_khoan_gac_dang_o",
  `SELECT json_extract('{}', '${DAU_KHONG_O_THUNG_RAC_TAI_KHOAN}') WHERE NOT EXISTS (SELECT 1 FROM stf_staff_trash t WHERE t.staff_id = ?1 AND t.restored_at IS NULL)`,
);
export const cauGacDangOThungRacTaiKhoan = (db: D1Database, staffId: string): D1PreparedStatement => db.prepare(GAC_DANG_O).bind(staffId);
export const laKhongOThungRacTaiKhoan = (e: unknown): boolean => (e instanceof Error ? e.message : String(e)).includes(DAU_KHONG_O_THUNG_RAC_TAI_KHOAN);

/**
 * Khôi phục: đóng dòng mở (một lần — trigger xoa_tk_trash_restore_once). PHẢI đứng TRƯỚC mọi câu chèn stf_permission của cùng lô: trigger xoa_tk_stf_permission đọc Thùng rác lúc chèn
 * (ruling 9 của sổ điều phối).
 */
const KHOI_PHUC = defineSql(
  "staff",
  "thung_rac_tai_khoan_khoi_phuc",
  `UPDATE stf_staff_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3
   WHERE staff_id = ?1 AND restored_at IS NULL`,
);
export const cauKhoiPhucThungRacTaiKhoan = (db: D1Database, v: { staffId: string; at: string; by: string; lyDo: string }): D1PreparedStatement =>
  db.prepare(KHOI_PHUC).bind(v.staffId, v.at, v.by, v.lyDo);

/**
 * Câu gác của lô Xoá HỒ SƠ (không phải lô Xoá tài khoản): hồ sơ `?1` vẫn chưa có tài khoản nào — tài khoản được tạo trên hồ sơ giữa lúc đọc (`partyAccount`) và lúc ghi ⇒ ném lỗi
 * mang dấu ⇒ cả lô lui (không để hồ sơ của một tài khoản còn sống ở Thùng rác như hồ sơ riêng lẻ, khiến lệnh Xoá tài khoản sau đó vấp chỉ mục «một dòng mở»). Hồ sơ phụ đã gộp
 * không xét: gộp chặn hồ sơ phụ có tài khoản (parties/gop.ts `merge_source_has_account`). parties không đọc bảng staff ⇒ gốc lắp ráp tiêm câu này vào route của parties.
 */
const GAC_HO_SO_CHUA_CO_TAI_KHOAN = defineSql(
  "staff",
  "thung_rac_gac_ho_so_chua_co_tai_khoan",
  `SELECT json_extract('{}', '${DAU_HO_SO_VUA_GAN_TAI_KHOAN}') WHERE EXISTS (SELECT 1 FROM staff s WHERE s.party_id = ?1)`,
);
export const cauGacHoSoChuaCoTaiKhoan = (db: D1Database, partyId: string): D1PreparedStatement => db.prepare(GAC_HO_SO_CHUA_CO_TAI_KHOAN).bind(partyId);

export interface TaiKhoanTrongThungRacRow { id: string; ten: string; ho_so_id: string | null; nguoi_xoa: string; deleted_at: string; reason: string | null }
/**
 * Trang «Thùng rác» (ADR-0238 Đ6 — route hỏi `data.restore`): mọi tài khoản đang có dòng mở, mới xoá trước. Tên = tên hồ sơ (Toàn quyền xem đủ); người xoá = tên hiển thị. Không SĐT.
 * `ho_so_id` (đợt sửa cuối Task 7b mục 17): lối «mở bản ghi đầy đủ» — hồ sơ của tài khoản ở Danh bạ (Toàn quyền mở thẳng, ruling 8a); NULL = tài khoản chưa có hồ sơ (dữ liệu cũ).
 */
const DANH_SACH = defineSql(
  "staff",
  "thung_rac_tai_khoan_danh_sach",
  `SELECT t.staff_id AS id, COALESCE(pl.display_name, '${NO_PARTY_LABEL}') AS ten, s.party_id AS ho_so_id, COALESCE(sl.label, '') AS nguoi_xoa, t.deleted_at, t.reason
   FROM stf_staff_trash t JOIN staff s ON s.id = t.staff_id LEFT JOIN v_pty_party_label pl ON pl.id = s.party_id LEFT JOIN v_stf_staff_label sl ON sl.id = t.deleted_by
   WHERE t.restored_at IS NULL AND s.purged_at IS NULL
   ORDER BY t.deleted_at DESC, t.staff_id`,
);
export async function danhSachThungRacTaiKhoan(db: D1Database): Promise<TaiKhoanTrongThungRacRow[]> {
  return (await db.prepare(DANH_SACH).all<TaiKhoanTrongThungRacRow>()).results;
}
