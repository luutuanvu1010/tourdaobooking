// TỆP SQL NGHIÊM của locations cho «XOÁ» ĐỊA ĐIỂM (ADR-0247; migration 0203 — bảng loc_location_trash, view v_loc_location_trash). Mọi câu qua `defineSql` (câu TĨNH, tham số ?N, bài
// EXPLAIN — STRICT của src/architecture.test.ts); chỉ chạm bảng của locations.
// GÓI NỀN (2026-12-08) dựng: hai hàm ĐỌC dấu (gốc lắp ráp dùng cho cổng ghi `ctx.chanGhiCauHinhDaXoa` và tập mã đã xoá — module khác lọc ô chọn, lọc `?location=`) và hàm dịch lỗi chỉ
// mục. GÓI 3 (Địa điểm) dựng các hàm còn lại, đúng tên và chữ ký đã chốt (kế hoạch
// docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md, mục «Tên đã chốt»). Điều kiện «còn vướng» của địa điểm nằm ở bốn module chủ dữ liệu (orders, van-chuyen, parties, dispatch), gốc lắp
// ráp ghép — locations không đọc bảng của module nào. Import kèm đuôi .ts.
import { defineSql } from "../../shared/sql-registry.ts";

// ---- Đọc dấu (đã dựng) ------------------------------------------------------------------------------------------------------------------------------------------
const DIA_DIEM_DA_XOA = defineSql("locations", "thung_rac_dia_diem_da_xoa", "SELECT EXISTS (SELECT 1 FROM v_loc_location_trash t WHERE t.location_id = ?1) AS co");
/** Địa điểm đang ở dữ liệu đã xoá (có dòng mở). Một truy vấn. */
export async function diaDiemTrongThungRac(db: D1Database, id: string): Promise<boolean> {
  return ((await db.prepare(DIA_DIEM_DA_XOA).bind(id).first<{ co: number }>())?.co ?? 0) !== 0;
}
const MA_DIA_DIEM_DA_XOA = defineSql("locations", "thung_rac_dia_diem_ma_da_xoa", "SELECT t.location_id FROM v_loc_location_trash t");
/** Mọi mã địa điểm đang ở dữ liệu đã xoá — lọc ĐỌC của danh sách địa điểm và ô chọn (dòng `loc_location` giữ nguyên; `v_loc_location_label` vẫn trả tên cho đơn cũ, chuyến cũ). */
export async function maDiaDiemDaXoa(db: D1Database): Promise<Set<string>> {
  return new Set((await db.prepare(MA_DIA_DIEM_DA_XOA).all<{ location_id: string }>()).results.map((r) => r.location_id));
}
/** Lỗi lô Xoá do địa điểm đã có dòng mở (hai lệnh Xoá cùng lúc — chỉ mục duy nhất một phần của 0203). */
export const laVaDongMoThungRacDiaDiem = (e: unknown): boolean => /UNIQUE constraint failed: loc_location_trash\.location_id/.test(e instanceof Error ? e.message : String(e));

// ---- Lô Xoá, Khôi phục, danh sách (GÓI 3 dựng 2026-12-08) -------------------------------------------------------------------------------------------------------
/**
 * Xoá MỘT bước (ADR-0247 Đ3): «Ngưng dùng» của lô Xoá — đặt `active = 0`; địa điểm đã ngưng sẵn ⇒ khớp 0 dòng (nhật ký `location_updated` đi sau gác bằng `changes() > 0`). Đứng TRƯỚC câu
 * chèn dấu (trigger `xoa_dd_trash_chua_tat` đòi `active = 0`; trigger `xoa_dd_sua_loc_location` chặn câu này khi địa điểm đã ở dữ liệu đã xoá — đua hai lệnh Xoá ⇒ cả lô lui).
 */
const NGUNG_DUNG = defineSql("locations", "thung_rac_dia_diem_ngung_dung", "UPDATE loc_location SET active = 0, updated_at = ?2, updated_by = ?3 WHERE id = ?1 AND active = 1");
export function cauNgungDungKhiXoaDiaDiem(db: D1Database, v: { id: string; at: string; by: string }): D1PreparedStatement {
  return db.prepare(NGUNG_DUNG).bind(v.id, v.at, v.by);
}
/** Chèn dòng dấu MỞ của địa điểm. `lyDo` NULL khi người xoá để trống. Không lính gác «chưa có dòng mở»: lần hai vấp chỉ mục `loc_location_trash_open_uq` ⇒ cả lô lui. */
const CHEN = defineSql(
  "locations",
  "thung_rac_dia_diem_chen",
  `INSERT INTO loc_location_trash (id, location_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?3, ?4, ?3, ?4)`,
);
export function cauChenThungRacDiaDiem(db: D1Database, v: { id: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement {
  return db.prepare(CHEN).bind(crypto.randomUUID(), v.id, v.at, v.by, v.lyDo);
}
/** Khôi phục: đóng dòng mở (một lần — trigger `xoa_dd_trash_restore_once`). Không dòng mở ⇒ `changes() = 0`. Dòng địa điểm không đổi: vẫn ngưng dùng. */
const KHOI_PHUC = defineSql(
  "locations",
  "thung_rac_dia_diem_khoi_phuc",
  `UPDATE loc_location_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3
   WHERE location_id = ?1 AND restored_at IS NULL`,
);
export function cauKhoiPhucThungRacDiaDiem(db: D1Database, v: { id: string; at: string; by: string; lyDo: string }): D1PreparedStatement {
  return db.prepare(KHOI_PHUC).bind(v.id, v.at, v.by, v.lyDo);
}
export interface DiaDiemTrongThungRacRow { id: string; code: string; name: string; deleted_by: string; deleted_at: string; reason: string | null }
/** Khối «Địa điểm» của trang «Dữ liệu đã xoá»: địa điểm đang có dòng mở, mới xoá trước. `deleted_by` là mã tài khoản — route đổi ra tên qua `ctx.nhanNhanVien`. */
const DANH_SACH = defineSql(
  "locations",
  "thung_rac_dia_diem_danh_sach",
  `SELECT l.id, l.code, l.name, t.deleted_by, t.deleted_at, t.reason
   FROM loc_location_trash t JOIN loc_location l ON l.id = t.location_id
   WHERE t.restored_at IS NULL
   ORDER BY t.deleted_at DESC, l.code`,
);
export async function danhSachThungRacDiaDiem(db: D1Database): Promise<DiaDiemTrongThungRacRow[]> {
  return (await db.prepare(DANH_SACH).all<DiaDiemTrongThungRacRow>()).results;
}
