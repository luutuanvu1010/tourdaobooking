// «XOÁ HẲN» ĐƠN, phần của Ảnh bàn giao (ADR-0288 Đ3 mục 5; migration 0243): khoá tệp vào hàng chờ `abg_purge_file` TRONG lô, dòng ảnh mất; tệp gỡ khỏi kho SAU lô (Hiến chương 5.16).
import { defineSql } from "../../shared/sql-registry.ts";
import { phanXoaHan, sqlDem, sqlGac, sqlXoa, type BangXoaHan, type CauXoaHan } from "../../shared/xoa-han-sql.ts";

const BANG: readonly BangXoaHan[] = [["abg_photo", (x) => `order_id ${x}`]];
const DEM = defineSql("anh-ban-giao", "xoa_han_dem", sqlDem(BANG));
const GAC = defineSql("anh-ban-giao", "xoa_han_gac", sqlGac(BANG));
const XOA_ABG_PHOTO = defineSql("anh-ban-giao", "xoa_han_abg_photo", sqlXoa(BANG[0]!));
const CAU: CauXoaHan = { dem: DEM, gac: GAC, xoa: [XOA_ABG_PHOTO] };
/** ?1 = bây giờ, ?2 = người bấm. */
const VAO_HANG_CHO = defineSql(
  "anh-ban-giao",
  "xoa_han_tep_vao_hang_cho",
  `INSERT INTO abg_purge_file (id, storage_key, created_at, created_by, updated_at, updated_by)
   SELECT lower(hex(randomblob(16))), k.khoa, ?1, ?2, ?1, ?2 FROM (
     SELECT thumb_key AS khoa FROM abg_photo WHERE r2_deleted_at IS NULL AND order_id IN (SELECT order_id FROM v_ord_purge_ticket)
     UNION SELECT view_key FROM abg_photo WHERE r2_deleted_at IS NULL AND order_id IN (SELECT order_id FROM v_ord_purge_ticket)) k`,
);
export const xoaHanAnhBanGiao = phanXoaHan(CAU, (db, v) => [db.prepare(VAO_HANG_CHO).bind(v.at, v.by)]);

const CHO_GO = defineSql("anh-ban-giao", "xoa_han_tep_cho_go", "SELECT id, storage_key FROM abg_purge_file WHERE r2_deleted_at IS NULL ORDER BY created_at, id LIMIT ?1");
const DA_GO = defineSql("anh-ban-giao", "xoa_han_tep_da_go", "UPDATE abg_purge_file SET r2_deleted_at = ?2, updated_at = ?2 WHERE id = ?1 AND r2_deleted_at IS NULL");
export const tepXoaHanChoGo = async (db: D1Database, toiDa: number) => (await db.prepare(CHO_GO).bind(toiDa).all<{ id: string; storage_key: string }>()).results;
export const danhDauTepXoaHanDaGo = async (db: D1Database, id: string, at: string): Promise<number> => (await db.prepare(DA_GO).bind(id, at).run()).meta.changes;
