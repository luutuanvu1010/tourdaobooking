// SQL của mốc bắt đầu luật sổ mới (ADR-0283 Đ1; migration 0242): bảng `bil_ledger_basis_start`, CHỈ THÊM; dòng có `valid_from_at` mới nhất là hiện hành; `start_date` NULL = dừng.
// Module NGHIÊM: mọi câu qua `defineSql` (câu TĨNH, tham số ?N). Import kèm đuôi .ts (bài kiểm kiến trúc nạp tệp này thẳng bằng Node).
import { defineSql } from "../../shared/sql-registry.ts";

const MOC_HIEN_HANH = defineSql("billing", "ledger_basis_start_current", `SELECT start_date, valid_from_at FROM bil_ledger_basis_start ORDER BY valid_from_at DESC LIMIT 1`);
/** Dòng hiện hành; `tuLuc` null = chưa ai đặt mốc lần nào. */
export async function mocHienHanh(db: D1Database): Promise<{ ngay: string | null; tuLuc: string | null }> {
  const r = await db.prepare(MOC_HIEN_HANH).first<{ start_date: string | null; valid_from_at: string }>();
  return { ngay: r?.start_date ?? null, tuLuc: r?.valid_from_at ?? null };
}

// Khoá chống ghi đè nằm TRONG câu chèn: chỉ chèn khi dòng mới nhất vẫn đúng là dòng người đặt đã đọc (?6; NULL = chưa có dòng nào).
const MOC_THEM = defineSql(
  "billing",
  "ledger_basis_start_insert",
  `INSERT INTO bil_ledger_basis_start (id, start_date, valid_from_at, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?4, ?5 WHERE (SELECT max(valid_from_at) FROM bil_ledger_basis_start) IS ?6`,
);
export const themMocStatement = (db: D1Database, v: { id: string; ngay: string | null; tuLuc: string; at: string; by: string; tuLucDaDoc: string | null }): D1PreparedStatement =>
  db.prepare(MOC_THEM).bind(v.id, v.ngay, v.tuLuc, v.at, v.by, v.tuLucDaDoc);
