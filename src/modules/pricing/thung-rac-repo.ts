// TỆP SQL NGHIÊM của pricing cho XOÁ CẤU HÌNH BẢNG HOA HỒNG (ADR-0238 Phần 3, Task 3; migration 0199 — bảng prc_rate_tier_trash, prc_commission_rule_trash và view của chúng; dấu của
// VAI TRÒ ở parties — pty_role_type_trash, đọc qua view công bố v_pty_role_type_trash). Mọi câu qua `defineSql` (câu TĨNH, tham số ?N, bài EXPLAIN — STRICT của src/architecture.test.ts).
// Hai phần: (1) điều kiện chặn Xoá «không còn gì đang áp theo» — mỗi điều kiện MỘT hằng biểu thức, câu đếm và câu gác dựng từ CÙNG hằng (bài so đôi src/thung-rac-ho-so-cau-gac.test.ts);
// (2) câu ghi / đọc Thùng rác của cấp và mức. Câu ghi trả CHƯA CHẠY — route ghép nhật ký vào cùng lô. Import kèm đuôi .ts (bài kiểm kiến trúc nạp tệp này thẳng bằng Node).
import { defineSql } from "../../shared/sql-registry.ts";
import { cauDemVuongMau, gacTuDem } from "../../shared/thung-rac-ho-so.ts";
import { DAU_LOAI_CON_HUONG } from "../../shared/thung-rac-cau-hinh.ts";
import { HIEU_LUC } from "./repository.ts";

// ---- Điều kiện chặn XOÁ VAI TRÒ — phần của pricing (kế hoạch «không còn gì đang áp theo»: mức, gắn cấp mặc định, chính sách đăng ký). ?1 = mã vai trò, ?2 = hôm nay (ngày Việt Nam),
// ?3 = bây giờ (ISO). «Còn hiệu lực hoặc sắp áp» = CÙNG vế của điều kiện Xoá hồ sơ / dịch vụ (chưa huỷ, ngày cuối chưa qua — `DEM_MUC_THEO_DICH_VU`). CHỈ gốc lắp ráp gọi.
export const DEM_MUC_THEO_LOAI = `(SELECT count(*) FROM prc_commission_rule r WHERE r.target_role_code = ?1 AND r.voided_at IS NULL
     AND (r.valid_to_date IS NULL OR r.valid_to_date >= ?2))`;
/** Gắn vai trò ↔ cấp (cấp mặc định của vai trò) chưa huỷ, ngày cuối chưa qua — kể cả gắn SẮP có hiệu lực (ruling 5; cùng vế `dangSap` của số «soLoai»). */
export const DEM_GAN_CAP_THEO_LOAI = `(SELECT count(*) FROM prc_role_tier g WHERE g.role_type_code = ?1 AND g.voided_at IS NULL
     AND (g.valid_to_date IS NULL OR g.valid_to_date >= ?2))`;
/**
 * «Cấp cho đối tác tự đăng ký» (ADR-0209) của vai trò: dòng chính sách ĐANG hiệu lực (đoạn `HIEU_LUC` — một định nghĩa với lô duyệt) hoặc dòng đặt cho tương lai, có cấp (khác «Theo cấp của
 * vai trò»). Bảng chỉ-thêm: đếm lịch sử thì vai trò không bao giờ xoá được.
 */
export const DEM_CAP_TU_DANG_KY_THEO_LOAI = `(SELECT count(*) FROM prc_signup_tier_policy p WHERE p.role_type_code = ?1 AND p.tier_code IS NOT NULL
     AND (p.valid_from_at > ?3 OR p.id = ${HIEU_LUC("?1", "?3")}))`;
const VUONG_LOAI = defineSql("pricing", "xoa_loai_vuong",
  cauDemVuongMau([["ld_muc_hoa_hong", DEM_MUC_THEO_LOAI], ["ld_gan_cap", DEM_GAN_CAP_THEO_LOAI], ["ld_cap_tu_dang_ky", DEM_CAP_TU_DANG_KY_THEO_LOAI]]));
const GAC_LOAI_MUC = defineSql("pricing", "xoa_loai_gac_muc", gacTuDem("ld_muc_hoa_hong", DEM_MUC_THEO_LOAI));
const GAC_LOAI_GAN_CAP = defineSql("pricing", "xoa_loai_gac_gan_cap", gacTuDem("ld_gan_cap", DEM_GAN_CAP_THEO_LOAI));
const GAC_LOAI_CAP_DANG_KY = defineSql("pricing", "xoa_loai_gac_cap_tu_dang_ky", gacTuDem("ld_cap_tu_dang_ky", DEM_CAP_TU_DANG_KY_THEO_LOAI));
export async function demVuongLoaiDoiTacGia(db: D1Database, ma: string, homNay: string, bayGio: string): Promise<{ ld_muc_hoa_hong: number; ld_gan_cap: number; ld_cap_tu_dang_ky: number }> {
  const r = await db.prepare(VUONG_LOAI).bind(ma, homNay, bayGio).first<{ ld_muc_hoa_hong: number; ld_gan_cap: number; ld_cap_tu_dang_ky: number }>();
  return { ld_muc_hoa_hong: r?.ld_muc_hoa_hong ?? 0, ld_gan_cap: r?.ld_gan_cap ?? 0, ld_cap_tu_dang_ky: r?.ld_cap_tu_dang_ky ?? 0 };
}
export const cauGacLoaiDoiTacGia = (db: D1Database, ma: string, homNay: string, bayGio: string): D1PreparedStatement[] => [
  db.prepare(GAC_LOAI_MUC).bind(ma, homNay), db.prepare(GAC_LOAI_GAN_CAP).bind(ma, homNay), db.prepare(GAC_LOAI_CAP_DANG_KY).bind(ma, homNay, bayGio),
];
/**
 * Câu gác «dòng được hưởng vẫn tắt» của lô Xoá vai trò (ruling 11: nửa `prc_beneficiary_role.active = 0` CHỈ ở máy chủ — parties không có cạnh tới pricing, trigger không đọc được bảng này).
 * Ai đó bật lại giữa lúc route đọc và lúc ghi ⇒ ném lỗi mang `DAU_LOAI_CON_HUONG` ⇒ cả lô lui, route trả 409 «chưa tắt». Đứng TRƯỚC câu chèn dòng Thùng rác (ruling 12).
 */
const GAC_LOAI_CON_HUONG = defineSql("pricing", "xoa_loai_gac_con_huong",
  `SELECT json_extract('{}', '${DAU_LOAI_CON_HUONG}') WHERE EXISTS (SELECT 1 FROM prc_beneficiary_role b WHERE b.role_type_code = ?1 AND b.active <> 0)`);
export const cauGacLoaiConHuong = (db: D1Database, ma: string): D1PreparedStatement => db.prepare(GAC_LOAI_CON_HUONG).bind(ma);

// ---- Điều kiện chặn XOÁ CẤP ĐỘ ĐẠI LÝ — phần của pricing (kế hoạch: vai trò và đối tác đang gắn, dòng mức còn áp, chính sách đăng ký; giảm phí, điều kiện phí ở tệp repo của bảng đó).
// ?1 = mã cấp, ?2 = hôm nay (ngày Việt Nam), ?3 = bây giờ (ISO). «Khoá cấp» không dừng gắn đang áp (kiểm kê mục 3). Gắn: chưa huỷ, ngày cuối chưa qua (ngày cuối tính cả ngày đó — `hieuLuc`), KỂ
// CẢ gắn sắp có hiệu lực (ruling 5) — đúng vế `dangSap` của số «soLoai» và câu `party_tiers_current` của số «soDoiTac», là tập CHA của vị từ `conMo` (ruling 10; không lô gộp nào chép gắn cấp).
// Cấp riêng của hồ sơ đã xoá vẫn tính (ruling 10) — dòng chỉ đếm «trong đó N hồ sơ đã xoá» (view công bố v_pty_party_trash). CHỈ gốc lắp ráp gọi.
export const DEM_GAN_LOAI_THEO_CAP = `(SELECT count(*) FROM prc_role_tier g WHERE g.tier_code = ?1 AND g.voided_at IS NULL AND (g.valid_to_date IS NULL OR g.valid_to_date >= ?2))`;
export const DEM_GAN_DOI_TAC_THEO_CAP = `(SELECT count(DISTINCT g.party_id) FROM prc_party_tier g WHERE g.tier_code = ?1 AND g.voided_at IS NULL
     AND (g.valid_to_date IS NULL OR g.valid_to_date >= ?2))`;
export const DEM_GAN_DOI_TAC_DA_XOA_THEO_CAP = `(SELECT count(DISTINCT g.party_id) FROM prc_party_tier g WHERE g.tier_code = ?1 AND g.voided_at IS NULL
     AND (g.valid_to_date IS NULL OR g.valid_to_date >= ?2) AND g.party_id IN (SELECT t.party_id FROM v_pty_party_trash t))`;
export const DEM_MUC_THEO_CAP = `(SELECT count(*) FROM prc_commission_rule r WHERE r.target_tier_code = ?1 AND r.voided_at IS NULL
     AND (r.valid_to_date IS NULL OR r.valid_to_date >= ?2))`;
/** Vai trò mà «Cấp cho đối tác tự đăng ký» đang (hoặc sắp) chọn cấp này — dòng hiện hành của từng vai trò (đoạn `HIEU_LUC`) hoặc dòng đặt cho tương lai. */
export const DEM_CAP_TU_DANG_KY_THEO_CAP = `(SELECT count(DISTINCT p.role_type_code) FROM prc_signup_tier_policy p WHERE p.tier_code = ?1
     AND (p.valid_from_at > ?3 OR p.id = ${HIEU_LUC("p.role_type_code", "?3")}))`;
const VUONG_CAP = defineSql("pricing", "xoa_cap_vuong", cauDemVuongMau([
  ["ct_gan_loai", DEM_GAN_LOAI_THEO_CAP], ["ct_gan_doi_tac", DEM_GAN_DOI_TAC_THEO_CAP], ["ct_doi_tac_da_xoa", DEM_GAN_DOI_TAC_DA_XOA_THEO_CAP], ["ct_muc_hoa_hong", DEM_MUC_THEO_CAP],
  ["ct_cap_tu_dang_ky", DEM_CAP_TU_DANG_KY_THEO_CAP],
]));
const GAC_CAP_GAN_LOAI = defineSql("pricing", "xoa_cap_gac_gan_loai", gacTuDem("ct_gan_loai", DEM_GAN_LOAI_THEO_CAP));
const GAC_CAP_GAN_DOI_TAC = defineSql("pricing", "xoa_cap_gac_gan_doi_tac", gacTuDem("ct_gan_doi_tac", DEM_GAN_DOI_TAC_THEO_CAP));
const GAC_CAP_MUC = defineSql("pricing", "xoa_cap_gac_muc", gacTuDem("ct_muc_hoa_hong", DEM_MUC_THEO_CAP));
const GAC_CAP_DANG_KY = defineSql("pricing", "xoa_cap_gac_cap_tu_dang_ky", gacTuDem("ct_cap_tu_dang_ky", DEM_CAP_TU_DANG_KY_THEO_CAP));
type DemCap = { ct_gan_loai: number; ct_gan_doi_tac: number; ct_doi_tac_da_xoa: number; ct_muc_hoa_hong: number; ct_cap_tu_dang_ky: number };
export async function demVuongCapGia(db: D1Database, ma: string, homNay: string, bayGio: string): Promise<DemCap> {
  const r = await db.prepare(VUONG_CAP).bind(ma, homNay, bayGio).first<DemCap>();
  return { ct_gan_loai: r?.ct_gan_loai ?? 0, ct_gan_doi_tac: r?.ct_gan_doi_tac ?? 0, ct_doi_tac_da_xoa: r?.ct_doi_tac_da_xoa ?? 0, ct_muc_hoa_hong: r?.ct_muc_hoa_hong ?? 0, ct_cap_tu_dang_ky: r?.ct_cap_tu_dang_ky ?? 0 };
}
export const cauGacCapGia = (db: D1Database, ma: string, homNay: string, bayGio: string): D1PreparedStatement[] => [
  db.prepare(GAC_CAP_GAN_LOAI).bind(ma, homNay), db.prepare(GAC_CAP_GAN_DOI_TAC).bind(ma, homNay), db.prepare(GAC_CAP_MUC).bind(ma, homNay), db.prepare(GAC_CAP_DANG_KY).bind(ma, homNay, bayGio),
];

// ---- Thùng rác của CẤP (prc_rate_tier_trash, view v_prc_rate_tier_trash). Câu chèn không lính gác «chưa có dòng mở» (chỉ mục duy nhất một phần ⇒ cả lô lui); cấp chưa khoá ⇒ trigger
// `xoa_cap_trash_chua_tat` ném `chua_tat:`.
const CAP_TRONG_THUNG_RAC = defineSql("pricing", "thung_rac_cap_da_xoa", "SELECT EXISTS (SELECT 1 FROM v_prc_rate_tier_trash t WHERE t.tier_code = ?1) AS co");
export async function capTrongThungRac(db: D1Database, code: string): Promise<boolean> {
  return ((await db.prepare(CAP_TRONG_THUNG_RAC).bind(code).first<{ co: number }>())?.co ?? 0) !== 0;
}
const MA_CAP_DA_XOA = defineSql("pricing", "thung_rac_cap_ma_da_xoa", "SELECT t.tier_code FROM v_prc_rate_tier_trash t");
/** Mọi mã cấp đang ở Thùng rác — lọc ĐỌC của danh sách cấp (dòng `prc_rate_tier` giữ nguyên; tên vẫn tra được cho lịch sử). */
export async function maCapDaXoa(db: D1Database): Promise<Set<string>> {
  return new Set((await db.prepare(MA_CAP_DA_XOA).all<{ tier_code: string }>()).results.map((r) => r.tier_code));
}
const CHEN_CAP = defineSql("pricing", "thung_rac_cap_chen",
  `INSERT INTO prc_rate_tier_trash (id, tier_code, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?4, ?5, ?3, ?4, ?3, ?4)`);
export const cauChenThungRacCap = (db: D1Database, v: { code: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement =>
  db.prepare(CHEN_CAP).bind(crypto.randomUUID(), v.code, v.at, v.by, v.lyDo);
export const laVaDongMoThungRacCap = (e: unknown): boolean => /UNIQUE constraint failed: prc_rate_tier_trash\.tier_code/.test(e instanceof Error ? e.message : String(e));
const KHOI_PHUC_CAP = defineSql("pricing", "thung_rac_cap_khoi_phuc",
  `UPDATE prc_rate_tier_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3 WHERE tier_code = ?1 AND restored_at IS NULL`);
export const cauKhoiPhucThungRacCap = (db: D1Database, v: { code: string; at: string; by: string; lyDo: string }): D1PreparedStatement => db.prepare(KHOI_PHUC_CAP).bind(v.code, v.at, v.by, v.lyDo);
export interface CapTrongThungRacRow { code: string; name: string; deleted_by: string; deleted_at: string; reason: string | null }
const DANH_SACH_CAP = defineSql("pricing", "thung_rac_cap_danh_sach",
  `SELECT t.tier_code AS code, m.name, t.deleted_by, t.deleted_at, t.reason FROM prc_rate_tier_trash t JOIN prc_rate_tier m ON m.code = t.tier_code
   WHERE t.restored_at IS NULL AND m.purged_at IS NULL ORDER BY t.deleted_at DESC, t.tier_code`);
export async function danhSachThungRacCap(db: D1Database): Promise<CapTrongThungRacRow[]> {
  return (await db.prepare(DANH_SACH_CAP).all<CapTrongThungRacRow>()).results;
}

// ---- Thùng rác của MỨC (prc_commission_rule_trash, view v_prc_commission_rule_trash). Câu chèn không lính gác «chưa có dòng mở» (chỉ mục duy nhất một phần ⇒ cả lô lui); mức còn hiệu lực /
// sắp áp ⇒ trigger `xoa_muc_trash_chua_tat` ném `chua_tat:`. Dòng mức KHÔNG bị sửa (tiêu chí 7): «Xoá» khác «huỷ» (kế hoạch «Quyết định»).
const MUC_TRONG_THUNG_RAC = defineSql("pricing", "thung_rac_muc_da_xoa", "SELECT EXISTS (SELECT 1 FROM v_prc_commission_rule_trash t WHERE t.rule_id = ?1) AS co");
export async function mucTrongThungRac(db: D1Database, id: string): Promise<boolean> {
  return ((await db.prepare(MUC_TRONG_THUNG_RAC).bind(id).first<{ co: number }>())?.co ?? 0) !== 0;
}
const CHEN_MUC = defineSql("pricing", "thung_rac_muc_chen",
  `INSERT INTO prc_commission_rule_trash (id, rule_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?4, ?5, ?3, ?4, ?3, ?4)`);
export const cauChenThungRacMuc = (db: D1Database, v: { id: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement =>
  db.prepare(CHEN_MUC).bind(crypto.randomUUID(), v.id, v.at, v.by, v.lyDo);
export const laVaDongMoThungRacMuc = (e: unknown): boolean => /UNIQUE constraint failed: prc_commission_rule_trash\.rule_id/.test(e instanceof Error ? e.message : String(e));
const KHOI_PHUC_MUC = defineSql("pricing", "thung_rac_muc_khoi_phuc",
  `UPDATE prc_commission_rule_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3 WHERE rule_id = ?1 AND restored_at IS NULL`);
export const cauKhoiPhucThungRacMuc = (db: D1Database, v: { id: string; at: string; by: string; lyDo: string }): D1PreparedStatement => db.prepare(KHOI_PHUC_MUC).bind(v.id, v.at, v.by, v.lyDo);
export interface MucTrongThungRacRow {
  id: string; target_role_code: string | null; target_tier_code: string | null; tier_name: string | null; target_party_id: string | null;
  scope: "SERVICE" | "GROUP" | "ALL"; catalog_code: string | null; group_code: string | null; kind: "RATE" | "PER_PAX"; rate_bp: number | null; per_pax_amount: number | null;
  valid_from_date: string; valid_to_date: string | null; voided_at: string | null; deleted_by: string; deleted_at: string; reason: string | null;
}
/**
 * Trang «Thùng rác»: mức đang có dòng mở, mới xoá trước; tên cấp (cùng module) để route dựng câu mô tả. KHÔNG đọc tên hồ sơ đích (mức riêng của một đối tác hiện «một đối tác»): route
 * không đọc nguồn hồ sơ — bài quét đọc Phần 2 tự xếp «không đọc hồ sơ» (quyết định 19 Task 3).
 */
const DANH_SACH_MUC = defineSql("pricing", "thung_rac_muc_danh_sach",
  `SELECT t.rule_id AS id, r.target_role_code, r.target_tier_code, mt.name AS tier_name, r.target_party_id, r.scope, r.catalog_code, r.group_code, r.kind,
     r.rate_bp, r.per_pax_amount, r.valid_from_date, r.valid_to_date, r.voided_at, t.deleted_by, t.deleted_at, t.reason
   FROM prc_commission_rule_trash t JOIN prc_commission_rule r ON r.id = t.rule_id LEFT JOIN prc_rate_tier mt ON mt.code = r.target_tier_code
   WHERE t.restored_at IS NULL AND r.purged_at IS NULL ORDER BY t.deleted_at DESC, t.rule_id`);
export async function danhSachThungRacMuc(db: D1Database): Promise<MucTrongThungRacRow[]> {
  return (await db.prepare(DANH_SACH_MUC).all<MucTrongThungRacRow>()).results;
}
