// SQL CHUNG của «Xoá hẳn» từng loại (ADR-0291; migration *_xoa_han_moi_loai): vé xoá, sổ xoá, hàng chờ gỡ tệp. Ba bảng ở module nhật ký vì mọi module đều được đọc view của nó.
// Mọi câu qua `defineSql` + bài EXPLAIN (tệp nửa nghiêm của audit).
import { defineSql } from "../../shared/sql-registry.ts";

const CAP_VE = defineSql("audit", "xoa_han_loai_ve_cap", "INSERT INTO aud_purge_ticket (kind, code, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?4, ?3, ?4)");
const RUT_VE = defineSql("audit", "xoa_han_loai_ve_rut", "DELETE FROM aud_purge_ticket WHERE (kind, code) IN (SELECT kind, code FROM v_aud_purge_ticket)");
const GHI_SO = defineSql(
  "audit",
  "xoa_han_loai_ghi_so",
  `INSERT INTO aud_purge_log (id, kind, code, purged_at, purged_by, reason, had_money, document_confirmed, row_counts, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?4, ?5, ?4, ?5)`,
);
/** ?1 = kho, ?2 = mảng JSON khoá tệp. Khoá đã ở hàng chờ thì bỏ qua (hai phiên bản mô tả dịch vụ có thể chung một ảnh). */
const VAO_HANG_CHO = defineSql(
  "audit",
  "xoa_han_loai_tep_vao_hang_cho",
  `INSERT INTO aud_purge_file (id, bucket, storage_key, created_at, created_by, updated_at, updated_by)
   SELECT lower(hex(randomblob(16))), ?1, j.value, ?3, ?4, ?3, ?4 FROM json_each(?2) j
   WHERE NOT EXISTS (SELECT 1 FROM aud_purge_file f WHERE f.bucket = ?1 AND f.storage_key = j.value)`,
);
const CHO_GO = defineSql("audit", "xoa_han_loai_tep_cho_go", "SELECT id, bucket, storage_key FROM aud_purge_file WHERE r2_deleted_at IS NULL ORDER BY created_at, id LIMIT ?1");
const DA_GO = defineSql("audit", "xoa_han_loai_tep_da_go", "UPDATE aud_purge_file SET r2_deleted_at = ?2, updated_at = ?2 WHERE id = ?1 AND r2_deleted_at IS NULL");

export interface DongSoXoa { kind: string; code: string; at: string; by: string; lyDo: string; coTien: boolean; xacNhanChungTu: boolean; soDong: Readonly<Record<string, number>> }
export const cauCapVe = (db: D1Database, kind: string, code: string, at: string, by: string) => db.prepare(CAP_VE).bind(kind, code, at, by);
export const cauRutVe = (db: D1Database) => db.prepare(RUT_VE);
export const cauGhiSo = (db: D1Database, d: DongSoXoa) =>
  db.prepare(GHI_SO).bind(crypto.randomUUID(), d.kind, d.code, d.at, d.by, d.lyDo, d.coTien ? 1 : 0, d.xacNhanChungTu ? 1 : 0, JSON.stringify(d.soDong));
export const cauTepVaoHangCho = (db: D1Database, kho: string, khoa: readonly string[], at: string, by: string) => db.prepare(VAO_HANG_CHO).bind(kho, JSON.stringify(khoa), at, by);
export const tepChoGo = async (db: D1Database, toiDa: number) => (await db.prepare(CHO_GO).bind(toiDa).all<{ id: string; bucket: string; storage_key: string }>()).results;
export const danhDauDaGo = async (db: D1Database, id: string, at: string): Promise<void> => { await db.prepare(DA_GO).bind(id, at).run(); };
