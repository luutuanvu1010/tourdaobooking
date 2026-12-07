// TỆP SQL "NỬA NGHIÊM" của lệnh «Thêm / Sửa dịch vụ» (ADR-0242 Đ2; hằng `NUA_NGHIEM` ở src/architecture.test.ts). Câu ghi `catalog_item` do NGƯỜI phát (trước đây chỉ đồng bộ
// Sheet ghi bảng này — repository.ts applySync). Mọi câu qua `defineSql` (câu TĨNH, tham số ?N, bài EXPLAIN). Câu trả CHƯA CHẠY — route ghép nhật ký và dòng chỉ-thêm vào cùng lô.
// Import kèm đuôi .ts và KHÔNG import module khác lúc chạy (bài kiểm kiến trúc nạp tệp này thẳng bằng Node).
import { defineSql } from "../../shared/sql-registry.ts";
import type { DichVuNhap } from "../../shared/sua-dich-vu.ts";

/** Thêm: dòng mới `in_sheet = 1`, `sheet_row = NULL` (không còn dòng Sheet nào). Trùng mã (rất hiếm — mã ngẫu nhiên) ⇒ lỗi khoá chính, cả lô lui. */
const THEM = defineSql(
  "catalog",
  "catalog_item_insert_manual",
  `INSERT INTO catalog_item (code, name, unit, price_adult, price_child, price_senior, price_infant, note_child, note_senior, note_infant, sheet_row, in_sheet, first_seen_at, updated_at)
   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, NULL, 1, ?11, ?11)`,
);
export const cauThemDichVu = (db: D1Database, v: { ma: string; dv: DichVuNhap; at: string }): D1PreparedStatement =>
  db.prepare(THEM).bind(v.ma, v.dv.ten, v.dv.donVi, v.dv.gia.adult, v.dv.gia.child, v.dv.gia.senior, v.dv.gia.infant, v.dv.ghiChu.child, v.dv.ghiChu.senior, v.dv.ghiChu.infant, v.at);

/**
 * Sửa: KHOÁ LẠC QUAN trong câu (`updated_at = ?13` — mốc người sửa đã thấy). Thua (người khác vừa sửa) ⇒ khớp 0 dòng; route đọc `meta.changes` và trả 409. Câu nhật ký và các dòng
 * chỉ-thêm đi sau trong cùng lô tự gác theo kết quả câu này. Không đổi mã.
 */
const SUA = defineSql(
  "catalog",
  "catalog_item_update_manual",
  `UPDATE catalog_item SET name = ?2, unit = ?3, price_adult = ?4, price_child = ?5, price_senior = ?6, price_infant = ?7, note_child = ?8, note_senior = ?9, note_infant = ?10,
     sheet_row = NULL, in_sheet = 1, updated_at = ?11
   WHERE code = ?1 AND updated_at = ?12`,
);
export const cauSuaDichVu = (db: D1Database, v: { ma: string; dv: DichVuNhap; at: string; updatedAtCu: string }): D1PreparedStatement =>
  db
    .prepare(SUA)
    .bind(v.ma, v.dv.ten, v.dv.donVi, v.dv.gia.adult, v.dv.gia.child, v.dv.gia.senior, v.dv.gia.infant, v.dv.ghiChu.child, v.dv.ghiChu.senior, v.dv.ghiChu.infant, v.at, v.updatedAtCu);
