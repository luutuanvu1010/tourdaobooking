// TỆP SQL "NỬA NGHIÊM" của catalog cho THÙNG RÁC CỦA DỊCH VỤ (ADR-0238 Phần 3, Task 2; migration 0199 — bảng `ctl_service_trash`, view `v_ctl_service_trash`; hằng `NUA_NGHIEM` ở
// src/architecture.test.ts). Mọi câu qua `defineSql` (câu TĨNH, tham số ?N, bài EXPLAIN); chỉ chạm bảng của catalog. Câu ghi trả CHƯA CHẠY — route ghép nhật ký vào cùng lô.
// Câu chèn KHÔNG có lính gác «chưa có dòng mở»: lần hai vấp chỉ mục duy nhất một phần `ctl_service_trash_open_uq` ⇒ CẢ LÔ lui (route dịch ra 409 «đã xoá»). Dịch vụ chưa ngừng bán ⇒ trigger
// `xoa_dv_trash_chua_tat` (ruling 11) ném `chua_tat:` ⇒ cả lô lui. Import kèm đuôi .ts (bài kiểm kiến trúc nạp tệp này thẳng bằng Node).
import { defineSql } from "../../shared/sql-registry.ts";

const TRONG_THUNG_RAC = defineSql("catalog", "thung_rac_dich_vu_da_xoa", "SELECT EXISTS (SELECT 1 FROM v_ctl_service_trash t WHERE t.catalog_code = ?1) AS co");
/** Dịch vụ đang ở Thùng rác (có dòng mở). Một truy vấn. */
export async function dichVuTrongThungRac(db: D1Database, code: string): Promise<boolean> {
  return ((await db.prepare(TRONG_THUNG_RAC).bind(code).first<{ co: number }>())?.co ?? 0) !== 0;
}

const MA_DA_XOA = defineSql("catalog", "thung_rac_dich_vu_ma_da_xoa", "SELECT t.catalog_code FROM v_ctl_service_trash t");
/**
 * Mọi mã dịch vụ đang ở Thùng rác (bảng nhỏ: chỉ dịch vụ đã ngừng bán rồi xoá). Lọc ĐỌC của danh mục «còn sống» (`danhMucConSong`, các màn danh sách) — dòng của dịch vụ giữ nguyên trong
 * `catalog_item` (đồng bộ Sheet vẫn sửa — P3-1), chỉ rời màn hình.
 */
export async function maDichVuDaXoa(db: D1Database): Promise<Set<string>> {
  return new Set((await db.prepare(MA_DA_XOA).all<{ catalog_code: string }>()).results.map((r) => r.catalog_code));
}

/** Xoá: dòng mở. `?5` = lý do (NULL khi người xoá để trống — cột nhận NULL, 0199). */
const CHEN = defineSql(
  "catalog",
  "thung_rac_dich_vu_chen",
  `INSERT INTO ctl_service_trash (id, catalog_code, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?3, ?4, ?3, ?4)`,
);
export const cauChenThungRacDichVu = (db: D1Database, v: { code: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement =>
  db.prepare(CHEN).bind(crypto.randomUUID(), v.code, v.at, v.by, v.lyDo);
/** Lỗi lô Xoá do dịch vụ đã có dòng mở (hai lệnh Xoá cùng lúc). */
export const laVaDongMoThungRacDichVu = (e: unknown): boolean => /UNIQUE constraint failed: ctl_service_trash\.catalog_code/.test(e instanceof Error ? e.message : String(e));

/** Khôi phục: đóng dòng mở (một lần — trigger xoa_dv_trash_restore_once). Không dòng mở ⇒ `changes() = 0`. Dịch vụ không bị sửa dòng nào: vẫn ngừng bán (tiêu chí 7, Đ6). */
const KHOI_PHUC = defineSql(
  "catalog",
  "thung_rac_dich_vu_khoi_phuc",
  `UPDATE ctl_service_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3
   WHERE catalog_code = ?1 AND restored_at IS NULL`,
);
export const cauKhoiPhucThungRacDichVu = (db: D1Database, v: { code: string; at: string; by: string; lyDo: string }): D1PreparedStatement =>
  db.prepare(KHOI_PHUC).bind(v.code, v.at, v.by, v.lyDo);

export interface DichVuTrongThungRacRow { code: string; name: string; deleted_by: string; deleted_at: string; reason: string | null }
/**
 * Trang «Thùng rác» (ADR-0238 Đ6 — route hỏi `data.restore`): dịch vụ đang có dòng mở, mới xoá trước. Tên Sheet (route đổi ra tên hiển thị); `deleted_by` là mã tài khoản — route đổi ra tên qua
 * `ctx.nhanNhanVien` (catalog không phụ thuộc staff).
 */
const DANH_SACH = defineSql(
  "catalog",
  "thung_rac_dich_vu_danh_sach",
  `SELECT t.catalog_code AS code, i.name, t.deleted_by, t.deleted_at, t.reason
   FROM ctl_service_trash t JOIN catalog_item i ON i.code = t.catalog_code
   WHERE t.restored_at IS NULL AND i.purged_at IS NULL
   ORDER BY t.deleted_at DESC, t.catalog_code`,
);
export async function danhSachThungRacDichVu(db: D1Database): Promise<DichVuTrongThungRacRow[]> {
  return (await db.prepare(DANH_SACH).all<DichVuTrongThungRacRow>()).results;
}

/**
 * ADR-0242 Đ3.2: «Ngừng bán» của lô Xoá — đặt `catalog_override.hidden = 1` (dòng mới: giá ghi đè rỗng `'{}'`; dòng có sẵn: chỉ đổi cờ và người, lúc sửa, giữ phần còn lại). Đã ngừng bán
 * sẵn ⇒ khớp 0 dòng (`changes() = 0`), nhật ký «Ngừng bán dịch vụ» đi sau gác bằng `changes() > 0`. Đứng TRƯỚC câu chèn dòng Thùng rác (trigger `xoa_dv_trash_chua_tat` đòi hidden = 1;
 * trigger `xoa_dv_catalog_override` chặn câu này khi dịch vụ đã ở Thùng rác — đua hai lệnh Xoá ⇒ cả lô lui).
 */
const NGUNG_BAN = defineSql(
  "catalog",
  "thung_rac_dich_vu_ngung_ban",
  `INSERT INTO catalog_override (code, hidden, prices_json, base_json, updated_by, updated_at) VALUES (?1, 1, '{}', '{}', ?2, ?3)
   ON CONFLICT(code) DO UPDATE SET hidden = 1, updated_by = excluded.updated_by, updated_at = excluded.updated_at WHERE catalog_override.hidden = 0`,
);
export const cauNgungBanKhiXoa = (db: D1Database, v: { code: string; at: string; by: string }): D1PreparedStatement => db.prepare(NGUNG_BAN).bind(v.code, v.by, v.at);
