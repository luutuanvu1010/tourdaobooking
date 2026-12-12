// SQL của module pricing (ADR-0077, ADR-0078 B1; ADR-0117 lần 2): các bảng prc_* + đọc view công bố của parties (v_pty_open_role, v_pty_party_label) và catalog
// (v_ctl_service_group). Không JOIN bảng của module khác (Hiến chương 5.3). Câu TĨNH.
import { defineSql } from "../../shared/sql-registry.ts";
import { cauDemVuongMau, cauGacVuongMau, gacTuDem, trongTap } from "../../shared/thung-rac-ho-so.ts";

export interface RuleRow {
  id: string; target_party_id: string | null; target_role_code: string | null; scope: "SERVICE" | "GROUP" | "ALL"; catalog_code: string | null; group_code: string | null;
  kind: "RATE" | "PER_PAX"; rate_bp: number | null; per_pax_amount: number | null; valid_from_date: string; valid_to_date: string | null; note: string | null; target_name: string | null;
  /** Đích thứ ba (ADR-0117 lần 2, migration 0097): mã mức TA; `tier_name` = tên mức (cùng module, JOIN được) — null ở câu `rules_on` (chọn mức không cần tên). */
  target_tier_code: string | null; tier_name: string | null;
  /** ADR-0133: số tiền trẻ em / người cao tuổi của dòng phụ `prc_commission_rule_pax` (người lớn = per_pax_amount). Cả hai null = dòng không khai theo loại. */
  pax_child: number | null; pax_senior: number | null;
  /** ADR-0148 (migration 0126): dấu huỷ (dòng chưa đơn nào chụp, đã thay hẳn), dòng mà dòng này thay, lý do sửa. Câu «tra» loại dòng huỷ; câu «lịch sử» trả cả dòng huỷ. */
  voided_at: string | null; replaces_id: string | null; change_reason: string | null;
}
export interface TierRow { code: string; name: string; active: number; note: string | null; created_at: string; created_by: string | null; updated_at: string; updated_by: string | null }
export interface RoleTierRow { id: string; role_type_code: string; tier_code: string; valid_from_date: string; valid_to_date: string | null; voided_at: string | null; replaces_id: string | null; change_reason: string | null }
/** ADR-0138 (migration 0118): mức TA gắn riêng cho một hồ sơ. */
export interface PartyTierRow { id: string; party_id: string; tier_code: string; valid_from_date: string; valid_to_date: string | null; voided_at: string | null; replaces_id: string | null; change_reason: string | null }
export interface TermRow {
  id: string; scope: "SERVICE" | "GROUP" | "ALL"; catalog_code: string | null; group_code: string | null; seller_party_id: string; supplier_party_id: string | null;
  cost_rate_bp: number | null; valid_from_date: string; valid_to_date: string | null; note: string | null; seller_name: string | null;
}
const COT_MUC = `r.id, r.target_party_id, r.target_role_code, r.scope, r.catalog_code, r.group_code, r.kind, r.rate_bp, r.per_pax_amount, r.valid_from_date, r.valid_to_date, r.note, r.target_tier_code, p.child_amount AS pax_child, p.senior_amount AS pax_senior,
  r.voided_at, r.replaces_id, r.change_reason`;
const COT_DK = `t.id, t.scope, t.catalog_code, t.group_code, t.seller_party_id, t.supplier_party_id, t.cost_rate_bp, t.valid_from_date, t.valid_to_date, t.note`;
// ADR-0238 Phần 2 (Task 6 phần 2): dòng mức / điều khoản trỏ hồ sơ ở Thùng rác (chỉ dòng đã hết hạn hay đã huỷ — dòng còn hiệu lực / sắp áp chặn lệnh Xoá, P2-2) để nguyên tới khi
// khôi phục và RỜI hai màn danh sách nhờ lọc đọc (view công bố v_pty_party_trash, cả tập hồ sơ). Câu theo NGÀY (rules_on, terms_on — tính tiền) và theo mã không đổi.
// ADR-0238 Phần 3 (Task 3, Bước 2): cùng cách lọc đọc cho mức ĐÃ XOÁ và mức của vai trò / cấp đã xoá (dòng giữ nguyên — khôi phục y nguyên); `rules_on` / `rule_by_id` KHÔNG lọc (ruling 4).
const MUC_TAT_CA = defineSql("pricing", "rules_all",
  `SELECT ${COT_MUC}, l.display_name AS target_name, mt.name AS tier_name FROM prc_commission_rule r LEFT JOIN prc_commission_rule_pax p ON p.rule_id = r.id LEFT JOIN v_pty_party_label l ON l.id = r.target_party_id
     LEFT JOIN prc_rate_tier mt ON mt.code = r.target_tier_code
   WHERE (r.target_party_id IS NULL OR r.target_party_id NOT IN (SELECT t.party_id FROM v_pty_party_trash t))
     AND r.id NOT IN (SELECT x.rule_id FROM v_prc_commission_rule_trash x)
     AND (r.target_tier_code IS NULL OR r.target_tier_code NOT IN (SELECT x.tier_code FROM v_prc_rate_tier_trash x))
     AND (r.target_role_code IS NULL OR r.target_role_code NOT IN (SELECT x.role_type_code FROM v_pty_role_type_trash x))
   ORDER BY (r.voided_at IS NOT NULL), (r.valid_to_date IS NOT NULL), r.valid_from_date DESC, r.id`);
const MUC_NGAY = defineSql("pricing", "rules_on",
  `SELECT ${COT_MUC}, NULL AS target_name, NULL AS tier_name FROM prc_commission_rule r LEFT JOIN prc_commission_rule_pax p ON p.rule_id = r.id
   WHERE r.voided_at IS NULL AND r.valid_from_date <= ?1 AND (r.valid_to_date IS NULL OR r.valid_to_date >= ?1)`);
const MUC_ID = defineSql("pricing", "rule_by_id", `SELECT ${COT_MUC}, l.display_name AS target_name, mt.name AS tier_name FROM prc_commission_rule r LEFT JOIN prc_commission_rule_pax p ON p.rule_id = r.id LEFT JOIN v_pty_party_label l ON l.id = r.target_party_id
   LEFT JOIN prc_rate_tier mt ON mt.code = r.target_tier_code WHERE r.id = ?1`);
const MUC_THEM = defineSql("pricing", "rule_insert",
  `INSERT INTO prc_commission_rule (id, target_party_id, target_role_code, scope, catalog_code, group_code, kind, rate_bp, per_pax_amount, valid_from_date, valid_to_date, note,
     created_at, created_by, updated_at, updated_by, target_tier_code) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?13, ?14, ?15)`);
const MUC_PAX_THEM = defineSql("pricing", "rule_pax_insert",
  `INSERT INTO prc_commission_rule_pax (rule_id, adult_amount, child_amount, senior_amount, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?5, ?6)`);
// Đóng / rút ngắn (ADR-0148): khoá lạc quan = ngày kết thúc ĐÃ ĐỌC (?5; NULL = chưa có) và chưa huỷ — người khác vừa đóng / rút ngắn / huỷ ⇒ 0 dòng ⇒ 409, không ghi đè.
const MUC_DONG = defineSql("pricing", "rule_close",
  `UPDATE prc_commission_rule SET valid_to_date = ?2, updated_at = ?3, updated_by = ?4 WHERE id = ?1 AND voided_at IS NULL AND valid_to_date IS ?5`);
// Huỷ (ADR-0148 Đ1.2 — chỉ dòng chưa đơn nào chụp; máy chủ hỏi trước qua `ctx`): cùng khoá lạc quan. Không đổi ngày (trigger close_only chặn đổi cột khác cùng lúc).
const MUC_HUY = defineSql("pricing", "rule_void",
  `UPDATE prc_commission_rule SET voided_at = ?2, voided_by = ?3, updated_at = ?2, updated_by = ?3 WHERE id = ?1 AND voided_at IS NULL AND valid_to_date IS ?4`);
// Dòng thay thế của «Sửa»: ngày bắt đầu NOT NULL chỉ có khi câu huỷ / đóng đứng ngay trước đã đổi được dòng cũ (khuôn MUC_DOI_THEM — VALUES + CASE).
const MUC_SUA_THEM = defineSql("pricing", "rule_edit_insert",
  `INSERT INTO prc_commission_rule (id, target_party_id, target_role_code, scope, catalog_code, group_code, kind, rate_bp, per_pax_amount, valid_from_date, valid_to_date, note,
     created_at, created_by, updated_at, updated_by, target_tier_code, replaces_id, change_reason)
   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, CASE WHEN changes() > 0 THEN ?10 END, ?11, ?12, ?13, ?14, ?13, ?14, ?15, ?16, ?17)`);
// «Đổi mức» (một bước): dòng mới mang ĐÍCH (ba loại) + phạm vi của dòng cũ (nơi gọi truyền từ dòng đã đọc). Điều kiện `changes() > 0` = câu đóng ngay trước đã đóng được dòng cũ: nếu không,
// `valid_from_date` thành NULL ⇒ vi phạm NOT NULL ⇒ cả lô bị huỷ (không dòng mới, không nhật ký) và route trả 409 `stale`. Dùng VALUES + CASE thay vì `INSERT … SELECT … WHERE changes() > 0`
// vì dạng INSERT…SELECT vào bảng có con của module khác (ord_service_terms) bị `architecture.test.ts` tính là đọc xuyên module.
const MUC_DOI_THEM = defineSql("pricing", "rule_change_insert",
  `INSERT INTO prc_commission_rule (id, target_party_id, target_role_code, scope, catalog_code, group_code, kind, rate_bp, per_pax_amount, valid_from_date, valid_to_date, note,
     created_at, created_by, updated_at, updated_by, target_tier_code)
   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, CASE WHEN changes() > 0 THEN ?10 END, ?11, ?12, ?13, ?14, ?13, ?14, ?15)`);
// Dòng phụ theo loại khách của dòng mới: chỉ chèn khi dòng mới đã có (câu chèn dòng đứng ngay trước đã chạy).
const MUC_DOI_PAX_THEM = defineSql("pricing", "rule_change_pax_insert",
  `INSERT INTO prc_commission_rule_pax (rule_id, adult_amount, child_amount, senior_amount, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?5, ?6 WHERE changes() > 0`);
const DK_TAT_CA = defineSql("pricing", "terms_all",
  `SELECT ${COT_DK}, l.display_name AS seller_name FROM prc_supply_term t LEFT JOIN v_pty_party_label l ON l.id = t.seller_party_id
   WHERE t.seller_party_id NOT IN (SELECT x.party_id FROM v_pty_party_trash x)
   ORDER BY (t.valid_to_date IS NOT NULL), t.valid_from_date DESC, t.id`);
const DK_NGAY = defineSql("pricing", "terms_on",
  `SELECT ${COT_DK}, NULL AS seller_name FROM prc_supply_term t WHERE t.valid_from_date <= ?1 AND (t.valid_to_date IS NULL OR t.valid_to_date >= ?1)`);
const DK_ID = defineSql("pricing", "term_by_id", `SELECT ${COT_DK}, l.display_name AS seller_name FROM prc_supply_term t LEFT JOIN v_pty_party_label l ON l.id = t.seller_party_id WHERE t.id = ?1`);
const DK_THEM = defineSql("pricing", "term_insert",
  `INSERT INTO prc_supply_term (id, scope, catalog_code, group_code, seller_party_id, supplier_party_id, cost_rate_bp, valid_from_date, valid_to_date, note,
     created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?11, ?12)`);
const DK_DONG = defineSql("pricing", "term_close",
  `UPDATE prc_supply_term SET valid_to_date = ?2, updated_at = ?3, updated_by = ?4 WHERE id = ?1 AND valid_to_date IS NULL`);
const VAI_HUONG = defineSql("pricing", "beneficiary_roles", "SELECT role_type_code FROM prc_beneficiary_role WHERE active = 1 ORDER BY role_type_code");
// ADR-0117: kèm cờ loại đối tác (view công bố v_pty_role_type) — Q1 (A): hồ sơ mang loại đối tác đã tắt ⇒ KHONG_HUONG chứ không NONE.
const VAI_MO = defineSql("pricing", "open_roles_of",
  `SELECT r.role_type_code, r.role_group, t.is_partner_label FROM v_pty_open_role r JOIN v_pty_role_type t ON t.code = r.role_type_code WHERE r.party_id = ?1`);
// ADR-0117 điều 1: danh sách vai được hưởng ĐỦ hai trạng thái (màn "Loại đối tác" cần thấy cả loại đang tắt); `VAI_HUONG` ở trên chỉ lấy dòng đang bật.
const VAI_HUONG_TAT_CA = defineSql("pricing", "beneficiary_roles_all", "SELECT role_type_code, active FROM prc_beneficiary_role ORDER BY role_type_code");
// Mã định danh 5.26: tên người tạo / người sửa loại đối tác qua view công bố nhãn nhân viên của staff (cạnh pricing → staff, chỉ tầng SQL); số hồ sơ đang mang từng loại qua
// v_pty_open_role (chỉ đếm). Một tham số JSON (`json_each`) — câu tĩnh dù số id đổi.
// Tên «người tạo / người sửa» của danh mục (Mã định danh 5.26). ADR-0238 Phần 2 (Task 6 phần 2): tài khoản ở Thùng rác không trả tên (không phải dòng lịch sử của P2-1) ⇒ màn hiện trống
// như «không còn tên» (view công bố v_stf_staff_trash).
const TEN_NHAN_VIEN = defineSql("pricing", "staff_labels",
  "SELECT id, label FROM v_stf_staff_label WHERE id IN (SELECT value FROM json_each(?1)) AND id NOT IN (SELECT t.staff_id FROM v_stf_staff_trash t)");
// ADR-0238 Phần 2 (Task 6 Bước 2; ruling 7a): vai của hồ sơ ở Thùng rác để nguyên (P2-2) nên số «hồ sơ đang mang loại» bỏ hồ sơ đó (cả tập, view công bố v_pty_party_trash).
const SO_HO_SO_THEO_VAI = defineSql("pricing", "open_role_counts",
  "SELECT role_type_code, count(DISTINCT party_id) AS n FROM v_pty_open_role WHERE party_id NOT IN (SELECT t.party_id FROM v_pty_party_trash t) GROUP BY role_type_code");
const VAI_HUONG_THEM = defineSql("pricing", "beneficiary_role_insert",
  `INSERT INTO prc_beneficiary_role (role_type_code, active, created_at, created_by, updated_at, updated_by) VALUES (?1, 1, ?2, ?3, ?2, ?3)`);
// Không có `AND active <> ?2`: dòng lệch cờ (đặt tay) vẫn được kéo về đúng trạng thái. `changes() > 0` = câu đứng ngay trước (cập nhật loại ở parties) đã đổi dòng —
// bên thua một lượt tranh chấp không ghi gì (khuôn của nhật ký "changes() > 0").
const VAI_HUONG_DAT = defineSql("pricing", "beneficiary_role_set_active",
  `UPDATE prc_beneficiary_role SET active = ?2, updated_at = ?3, updated_by = ?4 WHERE role_type_code = ?1 AND changes() > 0`);
// ADR-0155 Đ2.5: MỌI cặp (hồ sơ, vai trò được hưởng đang bật) — một câu cho cột «Cấp độ đại lý» (không lặp theo hồ sơ). Cùng điều kiện nối với `LA_HUONG` và `VAI_MO`
// (view công bố v_pty_open_role, vai được hưởng đang bật); chỉ mã hồ sơ + mã vai, không tên, không liên hệ.
// ADR-0238 Phần 2 (Task 6): vai của hồ sơ ở Thùng rác để NGUYÊN (khôi phục y nguyên — P2-2) nên câu bỏ hồ sơ đó (cả tập, view công bố v_pty_party_trash): cột «Cấp độ đại lý» và cấp của
// tổ chức không còn nêu mã hồ sơ đã xoá.
const VAI_MO_CUA_NGUOI_HUONG = defineSql("pricing", "open_beneficiary_roles_all",
  `SELECT r.party_id, r.role_type_code FROM v_pty_open_role r JOIN prc_beneficiary_role b ON b.role_type_code = r.role_type_code AND b.active = 1
   WHERE r.party_id NOT IN (SELECT t.party_id FROM v_pty_party_trash t) ORDER BY r.party_id, r.role_type_code`);
// Màn «Cấp độ đại lý» (đặc tả 2026-11-04-man-cap-dai-ly): hồ sơ đang mở mang vai trò được hưởng, kèm nhãn và có tài khoản hay chưa. Chỉ view công bố của parties, staff (mã, tên, loại hồ sơ); không liên hệ.
const HO_SO_CAP_DAI_LY = defineSql("pricing", "cap_dai_ly_parties",
  `SELECT l.id, l.display_name, l.party_kind, EXISTS (SELECT 1 FROM v_stf_staff_label s WHERE s.party_id = l.id) AS co_tai_khoan FROM v_pty_party_label l
   WHERE l.active = 1 AND EXISTS (SELECT 1 FROM v_pty_open_role r JOIN prc_beneficiary_role b ON b.role_type_code = r.role_type_code AND b.active = 1 WHERE r.party_id = l.id)`);
const LA_HUONG = defineSql("pricing", "is_beneficiary",
  `SELECT 1 AS ok FROM v_pty_open_role r JOIN prc_beneficiary_role b ON b.role_type_code = r.role_type_code AND b.active = 1 WHERE r.party_id = ?1 LIMIT 1`);
// Task 11 (Ruling 21): CÙNG điều kiện `is_beneficiary` (không xét `active` của hồ sơ — đúng điều máy chủ dùng để ÉP bên đặt cho tài khoản Đối tác) + tên hồ sơ qua view công bố. Chỉ id + tên.
// ADR-0155 C3: việc của hồ sơ buộc phải xử lý TRƯỚC khi gỡ vai được hưởng cuối cùng — cùng nghĩa R-PRC-5 (chưa hết hạn, chưa huỷ; dòng bắt đầu tương lai cũng tính, vì rồi sẽ có hiệu lực).
// ?1 hồ sơ, ?2 hôm nay (ngày VN), ?3 mảng JSON mã vai CÒN LẠI sau khi gỡ. `vai` = còn vai trong danh sách được hưởng đang bật (cùng điều kiện `is_beneficiary`).
const VIEC_DO_KHI_THOI_VAI = defineSql("pricing", "party_open_work_on_role_end",
  `SELECT
     (SELECT count(*) FROM prc_party_tier g WHERE g.party_id = ?1 AND g.voided_at IS NULL AND (g.valid_to_date IS NULL OR g.valid_to_date >= ?2)) AS cap,
     (SELECT count(*) FROM prc_commission_rule r WHERE r.target_party_id = ?1 AND r.voided_at IS NULL AND (r.valid_to_date IS NULL OR r.valid_to_date >= ?2)) AS muc,
     (SELECT count(*) FROM prc_beneficiary_role b WHERE b.active = 1 AND b.role_type_code IN (SELECT value FROM json_each(?3))) AS con_huong`);
export const viecDoKhiThoiVai = async (db: D1Database, v: { partyId: string; homNay: string; vaiConLai: readonly string[] }): Promise<{ capRiengMo: boolean; mucRiengMo: boolean; conVaiHuong: boolean }> => {
  const r = await db.prepare(VIEC_DO_KHI_THOI_VAI).bind(v.partyId, v.homNay, JSON.stringify(v.vaiConLai)).first<{ cap: number; muc: number; con_huong: number }>();
  return { capRiengMo: (r?.cap ?? 0) > 0, mucRiengMo: (r?.muc ?? 0) > 0, conVaiHuong: (r?.con_huong ?? 0) > 0 };
};
const HUONG_CUA_HO_SO = defineSql("pricing", "beneficiary_of_party",
  `SELECT l.id, l.display_name FROM v_pty_party_label l
   WHERE l.id = ?1 AND EXISTS (SELECT 1 FROM v_pty_open_role r JOIN prc_beneficiary_role b ON b.role_type_code = r.role_type_code AND b.active = 1 WHERE r.party_id = l.id)`);
const NHOM_CUA = defineSql("pricing", "groups_of", "SELECT catalog_code, group_code FROM v_ctl_service_group WHERE catalog_code IN (SELECT value FROM json_each(?1))");
// ?1 đã thoát ký tự đặc biệt của LIKE và cắt ≤ 48 byte (phần giữa của mauLikeChua ở nơi gọi); rỗng = không lọc theo tên.
// ?2 = mã loại được hưởng KHÔNG tính khi xét «có vai được hưởng» ('' = tính mọi loại). Người không có party.view truyền `LD_MUA_MOI` (sửa sau kiểm độc lập bản 3, ADR-0250 Đ6):
// hồ sơ mà mọi vai được hưởng đang mở chỉ là «Khách lẻ» (khách mua lẻ người khác lập) không ra; hồ sơ còn mang loại đối tác khác vẫn ra như trước bản 3.
const TIM_HUONG = defineSql("pricing", "find_beneficiaries",
  `SELECT l.id, l.display_name, l.party_kind FROM v_pty_party_label l
   WHERE l.active = 1 AND EXISTS (SELECT 1 FROM v_pty_open_role r JOIN prc_beneficiary_role b ON b.role_type_code = r.role_type_code AND b.active = 1 WHERE r.party_id = l.id AND r.role_type_code <> ?2)
     AND (?1 = '' OR l.display_name LIKE '%' || ?1 || '%' ESCAPE '\\') ORDER BY l.display_name LIMIT 20`);
// Việc 3 (kế hoạch 16 việc, 21/11/2026): tìm người hưởng theo SỐ ĐIỆN THOẠI. ?1 = mảng JSON id hồ sơ do parties trả theo số liên hệ đang mở (`findPartiesByPhone` —
// pricing không đọc bảng liên hệ); giữ ĐÚNG hai điều kiện của TIM_HUONG (hồ sơ còn dùng + mang vai được hưởng đang bật). Không trả liên hệ.
const TIM_HUONG_TRONG = defineSql("pricing", "find_beneficiaries_among",
  `SELECT l.id, l.display_name, l.party_kind FROM v_pty_party_label l
   WHERE l.id IN (SELECT value FROM json_each(?1)) AND l.active = 1
     AND EXISTS (SELECT 1 FROM v_pty_open_role r JOIN prc_beneficiary_role b ON b.role_type_code = r.role_type_code AND b.active = 1 WHERE r.party_id = l.id)
   ORDER BY l.display_name LIMIT 20`);
// ===== Mức TA dùng chung (ADR-0117 lần 2, migration 0096): prc_rate_tier (mức), prc_role_tier (gắn loại↔mức theo ngày). Khoá tên `name_key` do máy chủ ghi, không đọc ra. =====
const MUC_TA_TAT_CA = defineSql("pricing", "rate_tiers_all", "SELECT code, name, active, note, created_at, created_by, updated_at, updated_by FROM prc_rate_tier ORDER BY name_key, code");
const MUC_TA_MA = defineSql("pricing", "rate_tier_by_code", "SELECT code, name, active, note, created_at, created_by, updated_at, updated_by FROM prc_rate_tier WHERE code = ?1");
const MUC_TA_THEM = defineSql("pricing", "rate_tier_insert",
  `INSERT INTO prc_rate_tier (code, name, name_key, active, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, 1, ?4, ?5, ?4, ?5)`);
// Chỉ đổi dòng khi mức CHƯA ở trạng thái đích ⇒ bên thua một lượt tranh chấp không ghi gì (nhật ký đi theo `changes() > 0`).
const MUC_TA_DAT = defineSql("pricing", "rate_tier_set_active", "UPDATE prc_rate_tier SET active = ?2, updated_at = ?3, updated_by = ?4 WHERE code = ?1 AND active <> ?2");
// Mã định danh 5.26: đổi tên + ghi chú cấp đại lý, khoá lạc quan theo `updated_at` (cột này NOT NULL nên so bằng). `name_key` do nơi gọi tính (kiemTenMucTa).
const MUC_TA_SUA = defineSql("pricing", "rate_tier_update",
  "UPDATE prc_rate_tier SET name = ?2, name_key = ?3, note = ?4, updated_at = ?5, updated_by = ?6 WHERE code = ?1 AND updated_at = ?7");
const COT_GAN = "g.id, g.role_type_code, g.tier_code, g.valid_from_date, g.valid_to_date, g.voided_at, g.replaces_id, g.change_reason";
const GAN_TAT_CA = defineSql("pricing", "role_tiers_all", `SELECT ${COT_GAN} FROM prc_role_tier g ORDER BY (g.voided_at IS NOT NULL), (g.valid_to_date IS NOT NULL), g.valid_from_date DESC, g.id`);
// Gắn hiệu lực ở ?1 (cho `chonMuc`): KHÔNG lọc theo `prc_rate_tier.active` — mức đã tắt vẫn áp cho gắn đang có (N-23).
const GAN_NGAY = defineSql("pricing", "role_tiers_on",
  `SELECT ${COT_GAN} FROM prc_role_tier g WHERE g.voided_at IS NULL AND g.valid_from_date <= ?1 AND (g.valid_to_date IS NULL OR g.valid_to_date >= ?1)`);
const GAN_ID = defineSql("pricing", "role_tier_by_id", `SELECT ${COT_GAN} FROM prc_role_tier g WHERE g.id = ?1`);
const GAN_THEM = defineSql("pricing", "role_tier_insert",
  `INSERT INTO prc_role_tier (id, role_type_code, tier_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?6, ?7)`);
// Đổi chính sách của loại: chèn gắn mới ngay sau câu đóng gắn cũ trong cùng lô. Ngày bắt đầu NOT NULL chỉ có khi câu đóng đổi được dòng (changes() > 0) ⇒ gắn cũ đã đóng bằng
// đường khác thì cả lô lỗi NOT NULL, không sinh gắn mới. Dùng VALUES + CASE (INSERT…SELECT bị bài kiến trúc tính là đọc xuyên module).
const GAN_DOI_THEM = defineSql("pricing", "role_tier_change_insert",
  `INSERT INTO prc_role_tier (id, role_type_code, tier_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, CASE WHEN changes() > 0 THEN ?4 END, NULL, ?5, ?6, ?5, ?6)`);
const GAN_DONG = defineSql("pricing", "role_tier_close",
  `UPDATE prc_role_tier SET valid_to_date = ?2, updated_at = ?3, updated_by = ?4 WHERE id = ?1 AND voided_at IS NULL AND valid_to_date IS ?5`);
const GAN_HUY = defineSql("pricing", "role_tier_void",
  `UPDATE prc_role_tier SET voided_at = ?2, voided_by = ?3, updated_at = ?2, updated_by = ?3 WHERE id = ?1 AND voided_at IS NULL AND valid_to_date IS ?4`);
const GAN_SUA_THEM = defineSql("pricing", "role_tier_edit_insert",
  `INSERT INTO prc_role_tier (id, role_type_code, tier_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by, replaces_id, change_reason)
   VALUES (?1, ?2, ?3, CASE WHEN changes() > 0 THEN ?4 END, ?5, ?6, ?7, ?6, ?7, ?8, ?9)`);
// Cảnh báo N-17 (Ruling điều phối): dòng riêng theo LOẠI (bậc 4–6, thắng TA) còn hiệu lực trong khoảng [?2, ?3 | mãi], của loại ?1 VÀ của mọi loại mà một hồ sơ đang mang loại ?1
// cũng đang mang (đọc qua view công bố v_pty_open_role) — với hồ sơ ấy, dòng riêng của loại kia vẫn thắng dòng TA.
const DONG_RIENG_CHO_GAN = defineSql("pricing", "role_rules_for_tier_link",
  `SELECT ${COT_MUC}, NULL AS target_name, NULL AS tier_name FROM prc_commission_rule r LEFT JOIN prc_commission_rule_pax p ON p.rule_id = r.id
   WHERE r.target_role_code IS NOT NULL AND r.voided_at IS NULL
     AND (r.target_role_code = ?1 OR r.target_role_code IN (SELECT o2.role_type_code FROM v_pty_open_role o1 JOIN v_pty_open_role o2 ON o2.party_id = o1.party_id WHERE o1.role_type_code = ?1))
     AND r.valid_from_date <= COALESCE(?3, '9999-12-31') AND COALESCE(r.valid_to_date, '9999-12-31') >= ?2
   ORDER BY r.target_role_code, r.valid_from_date, r.id`);
// ADR-0138 (migration 0118): gắn mức RIÊNG của MỘT hồ sơ — mọi dòng CHƯA HUỶ (đang mở trước, rồi mới nhất). Ít dòng mỗi hồ sơ; lọc ngày ở `chonMuc` / `hieuLuc`.
// Câu TRA (docBangChoChup, khối «Hoa hồng hiện hành»): dòng huỷ (ADR-0148) không bao giờ vào `chonMuc` — CSDL không có lớp chặn cho gắn (bản chụp chỉ ghi mã dòng mức).
// KHÔNG lọc theo `prc_rate_tier.active` — như gắn theo loại (N-23).
const COT_GAN_RIENG = "g.id, g.party_id, g.tier_code, g.valid_from_date, g.valid_to_date, g.voided_at, g.replaces_id, g.change_reason";
const GAN_RIENG_HO_SO = defineSql("pricing", "party_tiers_of",
  `SELECT ${COT_GAN_RIENG} FROM prc_party_tier g WHERE g.party_id = ?1 AND g.voided_at IS NULL ORDER BY (g.valid_to_date IS NOT NULL), g.valid_from_date DESC, g.id`);
// Câu LỊCH SỬ (khối hồ sơ, trường `ganRieng` — N5): MỌI lần gắn riêng của MỘT hồ sơ, kể cả đã huỷ, mới → cũ; cùng ngày bắt đầu (huỷ–thay giữ ngày cũ) thì lần chưa huỷ đứng
// trước. Không bao giờ đưa vào `chonMuc` / `tomTatHoaHongHoSo` — câu tra là GAN_RIENG_HO_SO ở trên.
const GAN_RIENG_LICH_SU = defineSql("pricing", "party_tiers_history",
  `SELECT ${COT_GAN_RIENG} FROM prc_party_tier g WHERE g.party_id = ?1 ORDER BY g.valid_from_date DESC, (g.voided_at IS NOT NULL), g.created_at DESC, g.id`);
const GAN_RIENG_ID = defineSql("pricing", "party_tier_by_id", `SELECT ${COT_GAN_RIENG} FROM prc_party_tier g WHERE g.id = ?1`);
const GAN_RIENG_THEM = defineSql("pricing", "party_tier_insert",
  `INSERT INTO prc_party_tier (id, party_id, tier_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?6, ?7)`);
const GAN_RIENG_DONG = defineSql("pricing", "party_tier_close",
  `UPDATE prc_party_tier SET valid_to_date = ?2, updated_at = ?3, updated_by = ?4 WHERE id = ?1 AND voided_at IS NULL AND valid_to_date IS ?5`);
// ADR-0151 «Đổi cấp riêng»: khuôn GAN_DOI_THEM — chèn cấp riêng mới ngay sau câu đóng cấp riêng cũ (GAN_RIENG_DONG) trong cùng lô; ngày bắt đầu NOT NULL chỉ có khi câu đóng
// đổi được dòng ⇒ dòng cũ đã bị ngừng / sửa / đổi bằng đường khác thì cả lô lỗi NOT NULL. Không `replaces_id`, không lý do: đây là chuyển cấp, không phải sửa sai.
const GAN_RIENG_DOI_THEM = defineSql("pricing", "party_tier_change_insert",
  `INSERT INTO prc_party_tier (id, party_id, tier_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, CASE WHEN changes() > 0 THEN ?4 END, NULL, ?5, ?6, ?5, ?6)`);
const GAN_RIENG_HUY = defineSql("pricing", "party_tier_void",
  `UPDATE prc_party_tier SET voided_at = ?2, voided_by = ?3, updated_at = ?2, updated_by = ?3 WHERE id = ?1 AND voided_at IS NULL AND valid_to_date IS ?4`);
const GAN_RIENG_SUA_THEM = defineSql("pricing", "party_tier_edit_insert",
  `INSERT INTO prc_party_tier (id, party_id, tier_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by, replaces_id, change_reason)
   VALUES (?1, ?2, ?3, CASE WHEN changes() > 0 THEN ?4 END, ?5, ?6, ?7, ?6, ?7, ?8, ?9)`);
// Màn «Mức TA»: gắn mức riêng đang và sắp hiệu lực (chưa ngừng, hoặc ngừng từ hôm nay trở đi), chưa huỷ. Tên hồ sơ qua view công bố v_pty_party_label; không SĐT/email.
const GAN_RIENG_DANG_SAP = defineSql("pricing", "party_tiers_current",
  `SELECT g.id, g.party_id, l.display_name AS party_name, g.tier_code, t.name AS tier_name, g.valid_from_date, g.valid_to_date
   FROM prc_party_tier g JOIN v_pty_party_label l ON l.id = g.party_id JOIN prc_rate_tier t ON t.code = g.tier_code
   WHERE g.voided_at IS NULL AND (g.valid_to_date IS NULL OR g.valid_to_date >= ?1)
   ORDER BY g.valid_from_date, l.display_name, g.id`);
const NHA_CUNG_CAP = defineSql("pricing", "suppliers",
  `SELECT l.id, l.display_name FROM v_pty_party_label l WHERE l.active = 1 AND EXISTS (SELECT 1 FROM v_pty_open_role r WHERE r.party_id = l.id AND r.role_type_code = 'SUPPLIER')
   ORDER BY l.display_name`);
// ADR-0161 Đ3 (migration 0137): giới hạn nhập mức hoa hồng, CHỈ-THÊM — dòng hiệu lực = `valid_from_at` lớn nhất (khuôn `ord_confirm_policy`). Khoá lạc quan của route đổi = mốc `valid_from_at` đã đọc.
const GIOI_HAN_MOI_NHAT = defineSql("pricing", "entry_limit_latest", "SELECT max_rate_bp, amount_step, valid_from_at FROM prc_entry_limit_policy ORDER BY valid_from_at DESC LIMIT 1");
// Khoá lạc quan NẰM TRONG câu chèn: chỉ chèn khi dòng mới nhất vẫn có mốc ?7 (mốc route đã đọc và so). Hai yêu cầu cùng `tuLuc` cùng qua bước so ở route thì chỉ MỘT câu chèn được,
// câu kia chèn 0 dòng (`changes() = 0`) ⇒ nhật ký gắn `changes() > 0` không ghi và route trả 409 `stale`.
const GIOI_HAN_THEM = defineSql("pricing", "entry_limit_insert",
  `INSERT INTO prc_entry_limit_policy (id, max_rate_bp, amount_step, valid_from_at, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?5, ?6 WHERE (SELECT max(valid_from_at) FROM prc_entry_limit_policy) = ?7`);

// ===== Cấp cho đối tác tự đăng ký (ADR-0209; migration 0172) =====
// MỘT đoạn «dòng hiệu lực của loại X lúc T» cho cả đọc lẫn ghi: `valid_from_at` lớn nhất ≤ T (UNIQUE theo loại + mốc nên không hoà). Đoạn nhận hai chỗ giữ tham số đặt tên ở nơi dùng.
export const HIEU_LUC = (loai: string, luc: string) =>
  `(SELECT e.id FROM prc_signup_tier_policy e WHERE e.role_type_code = ${loai} AND e.valid_from_at <= ${luc} ORDER BY e.valid_from_at DESC LIMIT 1)`;
const CS_DK_HIEU_LUC = defineSql("pricing", "signup_tier_effective_all",
  `SELECT p.id, p.role_type_code, p.tier_code, p.valid_from_at FROM prc_signup_tier_policy p WHERE p.id = ${HIEU_LUC("p.role_type_code", "?1")}`);
const CS_DK_CUA_LOAI = defineSql("pricing", "signup_tier_effective_of_role",
  `SELECT p.id, p.tier_code, t.name AS tier_name FROM prc_signup_tier_policy p LEFT JOIN prc_rate_tier t ON t.code = p.tier_code WHERE p.id = ${HIEU_LUC("?1", "?2")}`);
// Đặt chính sách: khoá lạc quan = dòng người đặt đã thấy (?6; NULL = chưa có dòng nào) phải còn là dòng MỚI NHẤT của loại (không xét mốc ≤ ?4: lệnh của người khác lấy mốc SAU
// mốc của mình nhưng ghi TRƯỚC thì vẫn bị bắt) — người khác vừa đặt ⇒ 0 dòng ⇒ 409, nhật ký `changes() > 0` không ghi.
const CS_DK_THEM = defineSql("pricing", "signup_tier_insert",
  `INSERT INTO prc_signup_tier_policy (id, role_type_code, tier_code, valid_from_at, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?4, ?5, ?4, ?5
   WHERE (SELECT e.id FROM prc_signup_tier_policy e WHERE e.role_type_code = ?2 ORDER BY e.valid_from_at DESC LIMIT 1) IS ?6`);
// Câu 8 của lô duyệt phiếu đăng ký (ADR-0209 Đ3). WHERE lặp ĐÚNG mọi trigger BEFORE INSERT của prc_party_tier để câu chèn 0 dòng thay vì làm hỏng lô:
//   prc_party_tier_tier_ok (cấp đang bật), prc_party_tier_party_ok (hồ sơ đang mở vai thuộc loại được hưởng còn bật — nguyên văn, đọc v_pty_open_role; câu mở vai đứng trước trong lô),
//   prc_party_tier_overlap (bản 0126: dòng chưa huỷ có ngày kết thúc ≥ ngày bắt đầu mới, vì dòng mới không có ngày kết thúc), born_clean / replaces_ok (bốn cột huỷ / thay để NULL).
// Thêm: dòng chính sách vẫn là dòng hiệu lực người duyệt đã đọc (?7) — người đặt vừa đổi giữa lúc bấm ⇒ bỏ qua, nhật ký không ghi sai cấp; dòng đó không phải «không đặt»;
// vai người duyệt chọn còn trong danh sách được hưởng đang bật (view công bố v_prc_beneficiary_role). Ngày bắt đầu = ngày duyệt giờ Việt Nam (?4, nơi gọi truyền), không date('now').
const CS_DK_AP = defineSql("pricing", "signup_tier_apply_on_approval",
  `INSERT INTO prc_party_tier (id, party_id, tier_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, p.tier_code, ?4, NULL, ?5, ?6, ?5, ?6 FROM prc_signup_tier_policy p
   WHERE p.id = ?7 AND p.id = ${HIEU_LUC("?3", "?5")}
     AND p.tier_code IS NOT NULL
     AND EXISTS (SELECT 1 FROM prc_rate_tier t WHERE t.code = p.tier_code AND t.active = 1)
     AND EXISTS (SELECT 1 FROM v_prc_beneficiary_role vb WHERE vb.role_type_code = ?3)
     AND EXISTS (SELECT 1 FROM v_pty_open_role r JOIN prc_beneficiary_role b ON b.role_type_code = r.role_type_code AND b.active = 1 WHERE r.party_id = ?2)
     AND NOT EXISTS (SELECT 1 FROM prc_party_tier o WHERE o.voided_at IS NULL AND o.party_id = ?2 AND COALESCE(o.valid_to_date, '9999-12-31') >= ?4)`);

// «Cấp sẽ áp» (ADR-0209 Đ3; Task 12 mục I-1): hồ sơ đã có cấp riêng chưa huỷ, khoảng ngày giao [ngày duyệt, mãi mãi) — ĐÚNG điều kiện NOT EXISTS cuối của CS_DK_AP.
const CS_DK_CO_CAP_RIENG = defineSql("pricing", "signup_tier_party_has_tier",
  `SELECT 1 AS co FROM prc_party_tier o WHERE o.voided_at IS NULL AND o.party_id = ?1 AND COALESCE(o.valid_to_date, '9999-12-31') >= ?2 LIMIT 1`);
export const coCapRiengTuNgay = async (db: D1Database, partyId: string, ngay: string): Promise<boolean> => (await db.prepare(CS_DK_CO_CAP_RIENG).bind(partyId, ngay).first()) !== null;

export const allRules = async (db: D1Database) => (await db.prepare(MUC_TAT_CA).all<RuleRow>()).results;
export const rulesOn = async (db: D1Database, ngay: string) => (await db.prepare(MUC_NGAY).bind(ngay).all<RuleRow>()).results;
export const ruleById = (db: D1Database, id: string) => db.prepare(MUC_ID).bind(id).first<RuleRow>();
export const insertRuleStatement = (db: D1Database, id: string, v: { targetPartyId: string | null; targetRoleCode: string | null; targetTierCode?: string | null; scope: string; catalogCode: string | null;
  groupCode: string | null; kind: string; rateBp: number | null; perPaxAmount: number | null; validFrom: string; validTo: string | null; note: string | null }, at: string, by: string) =>
  db.prepare(MUC_THEM).bind(id, v.targetPartyId, v.targetRoleCode, v.scope, v.catalogCode, v.groupCode, v.kind, v.rateBp, v.perPaxAmount, v.validFrom, v.validTo, v.note, at, by, v.targetTierCode ?? null);
/** Số tiền theo loại của dòng mức (ADR-0133), chèn SAU `insertRuleStatement` trong cùng lô: trigger bắt buộc người lớn = per_pax_amount của dòng. */
export const insertRulePaxStatement = (db: D1Database, ruleId: string, t: { adult: number; child: number; senior: number }, at: string, by: string) =>
  db.prepare(MUC_PAX_THEM).bind(ruleId, t.adult, t.child, t.senior, at, by);
/**
 * Lô «Đổi mức»: [đóng dòng cũ hết `denNgayCu`, chèn dòng mới từ `v.validFrom` chép đích + phạm vi của dòng cũ, (dòng phụ theo loại)]. Nơi gọi nối nhật ký `changes() > 0` ngay sau.
 * Dòng cũ đã đóng bằng đường khác ⇒ câu đóng `changes() = 0` ⇒ câu chèn làm cả lô lỗi (NOT NULL), không sinh dòng nào.
 */
export const cauDoiMuc = (db: D1Database, cuId: string, moiId: string, denNgayCu: string,
  cu: { targetPartyId: string | null; targetRoleCode: string | null; targetTierCode: string | null; scope: string; catalogCode: string | null; groupCode: string | null },
  v: { kind: string; rateBp: number | null; perPaxAmount: number | null; theoLoai?: { adult: number; child: number; senior: number } | null; validFrom: string; validTo: string | null; note: string | null },
  at: string, by: string): D1PreparedStatement[] => [
  db.prepare(MUC_DONG).bind(cuId, denNgayCu, at, by, null),
  db.prepare(MUC_DOI_THEM).bind(moiId, cu.targetPartyId, cu.targetRoleCode, cu.scope, cu.catalogCode, cu.groupCode, v.kind, v.rateBp, v.perPaxAmount, v.validFrom, v.validTo, v.note, at, by, cu.targetTierCode),
  ...(v.theoLoai ? [db.prepare(MUC_DOI_PAX_THEM).bind(moiId, v.theoLoai.adult, v.theoLoai.child, v.theoLoai.senior, at, by)] : []),
];
/** Đóng / rút ngắn dòng mức về `den`; `denDaDoc` = ngày kết thúc lúc route đọc dòng (khoá lạc quan). */
export const closeRuleStatement = (db: D1Database, id: string, den: string, denDaDoc: string | null, at: string, by: string) => db.prepare(MUC_DONG).bind(id, den, at, by, denDaDoc);
/** Cách «Sửa» xử lý dòng cũ (ADR-0148 Đ1, luật `kiemSua`): HUY = huỷ (chưa đơn nào chụp); DONG = đóng / rút ngắn về `den` (đã có đơn chụp). */
export type XuLyDongCu = { cach: "HUY" } | { cach: "DONG"; den: string };
const cauDongCu = (db: D1Database, sqlHuy: string, sqlDong: string, cuId: string, denDaDoc: string | null, xl: XuLyDongCu, at: string, by: string): D1PreparedStatement =>
  xl.cach === "HUY" ? db.prepare(sqlHuy).bind(cuId, at, by, denDaDoc) : db.prepare(sqlDong).bind(cuId, xl.den, at, by, denDaDoc);
/**
 * Lô «Sửa» dòng mức: [huỷ / đóng dòng cũ, chèn dòng mới mang `replaces_id` + lý do (đích + phạm vi chép từ dòng cũ), (dòng phụ theo loại)]. Nơi gọi nối nhật ký `changes() > 0` ngay sau.
 * Dòng cũ đã bị người khác đổi (khoá lạc quan) ⇒ câu đầu 0 dòng ⇒ câu chèn lỗi NOT NULL / trigger, cả lô huỷ.
 */
export const cauSuaMuc = (db: D1Database, cuId: string, denDaDoc: string | null, xl: XuLyDongCu, moiId: string,
  cu: { targetPartyId: string | null; targetRoleCode: string | null; targetTierCode: string | null; scope: string; catalogCode: string | null; groupCode: string | null },
  v: { kind: string; rateBp: number | null; perPaxAmount: number | null; theoLoai?: { adult: number; child: number; senior: number } | null; validFrom: string; validTo: string | null; note: string | null },
  lyDo: string, at: string, by: string): D1PreparedStatement[] => [
  cauDongCu(db, MUC_HUY, MUC_DONG, cuId, denDaDoc, xl, at, by),
  db.prepare(MUC_SUA_THEM).bind(moiId, cu.targetPartyId, cu.targetRoleCode, cu.scope, cu.catalogCode, cu.groupCode, v.kind, v.rateBp, v.perPaxAmount, v.validFrom, v.validTo, v.note, at, by,
    cu.targetTierCode, cuId, lyDo),
  ...(v.theoLoai ? [db.prepare(MUC_DOI_PAX_THEM).bind(moiId, v.theoLoai.adult, v.theoLoai.child, v.theoLoai.senior, at, by)] : []),
];
export const allTerms = async (db: D1Database) => (await db.prepare(DK_TAT_CA).all<TermRow>()).results;
export const termsOn = async (db: D1Database, ngay: string) => (await db.prepare(DK_NGAY).bind(ngay).all<TermRow>()).results;
export const termById = (db: D1Database, id: string) => db.prepare(DK_ID).bind(id).first<TermRow>();
export const insertTermStatement = (db: D1Database, id: string, v: { scope: string; catalogCode: string | null; groupCode: string | null; sellerPartyId: string; supplierPartyId: string | null;
  costRateBp: number | null; validFrom: string; validTo: string | null; note: string | null }, at: string, by: string) =>
  db.prepare(DK_THEM).bind(id, v.scope, v.catalogCode, v.groupCode, v.sellerPartyId, v.supplierPartyId, v.costRateBp, v.validFrom, v.validTo, v.note, at, by);
export const closeTermStatement = (db: D1Database, id: string, den: string, at: string, by: string) => db.prepare(DK_DONG).bind(id, den, at, by);
export const beneficiaryRoles = async (db: D1Database): Promise<string[]> => (await db.prepare(VAI_HUONG).all<{ role_type_code: string }>()).results.map((r) => r.role_type_code);
export const openRolesOf = async (db: D1Database, partyId: string) => (await db.prepare(VAI_MO).bind(partyId).all<{ role_type_code: string; role_group: string; is_partner_label: number }>()).results;
/**
 * ADR-0250 (phán quyết B3-R13): vai đang mở của bên đặt CỘNG loại đối tác `vaiSeCo` mà CHÍNH lô lưu đơn sắp mở cho hồ sơ (tạo hồ sơ người mua mới, hoặc gắn thêm loại «Khách lẻ»)
 * — các luật đọc cơ sở dữ liệu TRƯỚC lô (luật «không bán», trần giảm giá theo hoa hồng, phí đưa đón theo cấp) tính như hồ sơ đã mang loại đó. `vaiSeCo` chỉ là mã loại đối tác
 * (nhóm OTHER, cờ loại đối tác — như dòng gieo của migration 0225); `partyId` null hoặc hồ sơ chưa có ⇒ chỉ vai sẽ có. Không có `vaiSeCo` ⇒ y như `openRolesOf`.
 */
export async function vaiMoKemSeCo(db: D1Database, partyId: string | null, vaiSeCo: string | null | undefined) {
  const vai = partyId ? await openRolesOf(db, partyId) : [];
  return vaiSeCo && !vai.some((r) => r.role_type_code === vaiSeCo) ? [...vai, { role_type_code: vaiSeCo, role_group: "OTHER", is_partner_label: 1 }] : vai;
}
/** ADR-0155 Đ2.5: mọi (hồ sơ, vai trò được hưởng) đang mở — đầu vào của `GET /api/pricing/cap-hien-hanh`. */
export const openBeneficiaryRolesAll = async (db: D1Database): Promise<{ party_id: string; role_type_code: string }[]> =>
  (await db.prepare(VAI_MO_CUA_NGUOI_HUONG).all<{ party_id: string; role_type_code: string }>()).results;
export const hoSoCapDaiLy = async (db: D1Database): Promise<{ id: string; display_name: string; party_kind: "PERSON" | "ORGANIZATION"; co_tai_khoan: number }[]> =>
  (await db.prepare(HO_SO_CAP_DAI_LY).all<{ id: string; display_name: string; party_kind: "PERSON" | "ORGANIZATION"; co_tai_khoan: number }>()).results;
export const beneficiaryRolesAll = async (db: D1Database): Promise<{ role_type_code: string; active: number }[]> => (await db.prepare(VAI_HUONG_TAT_CA).all<{ role_type_code: string; active: number }>()).results;
export const tenNhanVienTheoId = async (db: D1Database, ids: readonly string[]): Promise<Map<string, string>> => ids.length === 0 ? new Map()
  : new Map((await db.prepare(TEN_NHAN_VIEN).bind(JSON.stringify([...new Set(ids)])).all<{ id: string; label: string }>()).results.map((r) => [r.id, r.label]));
export const soHoSoTheoVai = async (db: D1Database): Promise<Map<string, number>> =>
  new Map((await db.prepare(SO_HO_SO_THEO_VAI).all<{ role_type_code: string; n: number }>()).results.map((r) => [r.role_type_code, Number(r.n)]));
export const insertBeneficiaryStatement = (db: D1Database, code: string, at: string, by: string) => db.prepare(VAI_HUONG_THEM).bind(code, at, by);
export const setBeneficiaryActiveStatement = (db: D1Database, code: string, active: boolean, at: string, by: string) => db.prepare(VAI_HUONG_DAT).bind(code, active ? 1 : 0, at, by);
export const isBeneficiary = async (db: D1Database, partyId: string): Promise<boolean> => (await db.prepare(LA_HUONG).bind(partyId).first()) !== null;
export const huongCuaHoSo = async (db: D1Database, partyId: string): Promise<{ partyId: string; ten: string } | null> => {
  const r = await db.prepare(HUONG_CUA_HO_SO).bind(partyId).first<{ id: string; display_name: string }>();
  return r ? { partyId: r.id, ten: r.display_name } : null;
};
export const groupsOf = async (db: D1Database, codes: readonly string[]): Promise<Map<string, string | null>> =>
  new Map((await db.prepare(NHOM_CUA).bind(JSON.stringify(codes)).all<{ catalog_code: string; group_code: string | null }>()).results.map((r) => [r.catalog_code, r.group_code]));
export const findBeneficiaries = async (db: D1Database, q: string, /** mã loại không tính là «được hưởng» khi tìm; '' = mọi loại */ boLoai = "") => (await db.prepare(TIM_HUONG).bind(q, boLoai).all<{ id: string; display_name: string; party_kind: "PERSON" | "ORGANIZATION" }>()).results;
export const findBeneficiariesAmong = async (db: D1Database, partyIds: readonly string[]) =>
  partyIds.length ? (await db.prepare(TIM_HUONG_TRONG).bind(JSON.stringify(partyIds)).all<{ id: string; display_name: string; party_kind: "PERSON" | "ORGANIZATION" }>()).results : [];
export const suppliers = async (db: D1Database) => (await db.prepare(NHA_CUNG_CAP).all<{ id: string; display_name: string }>()).results;
export const rateTiers = async (db: D1Database) => (await db.prepare(MUC_TA_TAT_CA).all<TierRow>()).results;
export const rateTierByCode = (db: D1Database, code: string) => db.prepare(MUC_TA_MA).bind(code).first<TierRow>();
export const insertRateTierStatement = (db: D1Database, v: { code: string; ten: string; khoa: string }, at: string, by: string) => db.prepare(MUC_TA_THEM).bind(v.code, v.ten, v.khoa, at, by);
export const suaMucTaStatement = (db: D1Database, v: { code: string; ten: string; khoa: string; ghiChu: string | null; at: string; staffId: string; truocLuc: string }) =>
  db.prepare(MUC_TA_SUA).bind(v.code, v.ten, v.khoa, v.ghiChu, v.at, v.staffId, v.truocLuc);
export const setRateTierActiveStatement = (db: D1Database, code: string, active: boolean, at: string, by: string) => db.prepare(MUC_TA_DAT).bind(code, active ? 1 : 0, at, by);
export const roleTiersAll = async (db: D1Database) => (await db.prepare(GAN_TAT_CA).all<RoleTierRow>()).results;
export const roleTiersOn = async (db: D1Database, ngay: string) => (await db.prepare(GAN_NGAY).bind(ngay).all<RoleTierRow>()).results;
export const roleTierById = (db: D1Database, id: string) => db.prepare(GAN_ID).bind(id).first<RoleTierRow>();
export const insertRoleTierStatement = (db: D1Database, id: string, v: { roleTypeCode: string; tierCode: string; validFrom: string; validTo: string | null }, at: string, by: string) =>
  db.prepare(GAN_THEM).bind(id, v.roleTypeCode, v.tierCode, v.validFrom, v.validTo, at, by);
/** Lô «Đổi chính sách»: [đóng gắn cũ hết `denNgayCu`, chèn gắn mới từ `tuNgay` cùng loại]. Nơi gọi nối nhật ký `changes() > 0` ngay sau. */
export const cauDoiChinhSach = (db: D1Database, cuId: string, moiId: string, denNgayCu: string, roleTypeCode: string, tierCode: string, tuNgay: string, at: string, by: string): D1PreparedStatement[] => [
  db.prepare(GAN_DONG).bind(cuId, denNgayCu, at, by, null),
  db.prepare(GAN_DOI_THEM).bind(moiId, roleTypeCode, tierCode, tuNgay, at, by),
];
export const closeRoleTierStatement = (db: D1Database, id: string, den: string, denDaDoc: string | null, at: string, by: string) => db.prepare(GAN_DONG).bind(id, den, at, by, denDaDoc);
/** Lô «Sửa» gắn loại ↔ chính sách: [huỷ / đóng gắn cũ, chèn gắn mới cùng loại mang `replaces_id` + lý do]. Nơi gọi nối nhật ký `changes() > 0`. */
export const cauSuaGanLoai = (db: D1Database, cuId: string, denDaDoc: string | null, xl: XuLyDongCu, moiId: string, roleTypeCode: string,
  v: { tierCode: string; validFrom: string; validTo: string | null }, lyDo: string, at: string, by: string): D1PreparedStatement[] => [
  cauDongCu(db, GAN_HUY, GAN_DONG, cuId, denDaDoc, xl, at, by),
  db.prepare(GAN_SUA_THEM).bind(moiId, roleTypeCode, v.tierCode, v.validFrom, v.validTo, at, by, cuId, lyDo),
];
export const partyTiersOf = async (db: D1Database, partyId: string) => (await db.prepare(GAN_RIENG_HO_SO).bind(partyId).all<PartyTierRow>()).results;
export const partyTiersHistory = async (db: D1Database, partyId: string) => (await db.prepare(GAN_RIENG_LICH_SU).bind(partyId).all<PartyTierRow>()).results;
export interface GanRiengRow { id: string; party_id: string; party_name: string; tier_code: string; tier_name: string; valid_from_date: string; valid_to_date: string | null }
export const partyTiersCurrent = async (db: D1Database, homNay: string) => (await db.prepare(GAN_RIENG_DANG_SAP).bind(homNay).all<GanRiengRow>()).results;
export const partyTierById = (db: D1Database, id: string) => db.prepare(GAN_RIENG_ID).bind(id).first<PartyTierRow>();
export const insertPartyTierStatement = (db: D1Database, id: string, v: { partyId: string; tierCode: string; validFrom: string; validTo: string | null }, at: string, by: string) =>
  db.prepare(GAN_RIENG_THEM).bind(id, v.partyId, v.tierCode, v.validFrom, v.validTo, at, by);
export const closePartyTierStatement = (db: D1Database, id: string, den: string, denDaDoc: string | null, at: string, by: string) => db.prepare(GAN_RIENG_DONG).bind(id, den, at, by, denDaDoc);
/** Lô «Đổi cấp riêng» (ADR-0151 Đ4): [đóng cấp riêng cũ hết `denNgayCu` (khoá lạc quan: chưa có ngày ngừng), chèn cấp riêng mới từ `tuNgay` cùng hồ sơ]. Nơi gọi nối nhật ký `changes() > 0`. */
export const cauDoiCapRieng = (db: D1Database, cuId: string, moiId: string, denNgayCu: string, partyId: string, tierCode: string, tuNgay: string, at: string, by: string): D1PreparedStatement[] => [
  db.prepare(GAN_RIENG_DONG).bind(cuId, denNgayCu, at, by, null),
  db.prepare(GAN_RIENG_DOI_THEM).bind(moiId, partyId, tierCode, tuNgay, at, by),
];
/** Lô «Sửa» gắn đối tác ↔ chính sách: [huỷ / đóng gắn cũ, chèn gắn mới cùng hồ sơ mang `replaces_id` + lý do]. Nơi gọi nối nhật ký `changes() > 0`. */
export const cauSuaGanRieng = (db: D1Database, cuId: string, denDaDoc: string | null, xl: XuLyDongCu, moiId: string, partyId: string,
  v: { tierCode: string; validFrom: string; validTo: string | null }, lyDo: string, at: string, by: string): D1PreparedStatement[] => [
  cauDongCu(db, GAN_RIENG_HUY, GAN_RIENG_DONG, cuId, denDaDoc, xl, at, by),
  db.prepare(GAN_RIENG_SUA_THEM).bind(moiId, partyId, v.tierCode, v.validFrom, v.validTo, at, by, cuId, lyDo),
];
export const roleRulesForTierLink = async (db: D1Database, roleTypeCode: string, tu: string, den: string | null) =>
  (await db.prepare(DONG_RIENG_CHO_GAN).bind(roleTypeCode, tu, den).all<RuleRow>()).results;
export interface GioiHanNhapRow { max_rate_bp: number; amount_step: number; valid_from_at: string }
/** Dòng giới hạn nhập đang hiệu lực (`valid_from_at` lớn nhất); null chỉ khi bảng rỗng (không xảy ra sau migration 0137 — dòng gieo, bảng chỉ-thêm). */
export const gioiHanNhapMoiNhat = (db: D1Database): Promise<GioiHanNhapRow | null> => db.prepare(GIOI_HAN_MOI_NHAT).first<GioiHanNhapRow>();
export interface CsDangKyRow { id: string; role_type_code: string; tier_code: string | null; valid_from_at: string }
/** Dòng chính sách hiệu lực lúc `luc` của MỌI loại có dòng (loại chưa từng đặt thì vắng). */
export const csDangKyHieuLuc = async (db: D1Database, luc: string) => (await db.prepare(CS_DK_HIEU_LUC).bind(luc).all<CsDangKyRow>()).results;
/** Dòng chính sách hiệu lực lúc `luc` của MỘT loại (kèm tên cấp, không lọc cấp đang bật — câu áp tự xét). */
export const csDangKyCuaLoai = (db: D1Database, loai: string, luc: string) => db.prepare(CS_DK_CUA_LOAI).bind(loai, luc).first<{ id: string; tier_code: string | null; tier_name: string | null }>();
export const cauThemCsDangKy = (db: D1Database, v: { id: string; loai: string; tierCode: string | null; at: string; by: string; dangHieuLuc: string | null }): D1PreparedStatement =>
  db.prepare(CS_DK_THEM).bind(v.id, v.loai, v.tierCode, v.at, v.by, v.dangHieuLuc);
export const cauApCsDangKy = (db: D1Database, v: { id: string; partyId: string; roleCode: string; ngayDuyet: string; at: string; approverId: string; policyId: string }): D1PreparedStatement =>
  db.prepare(CS_DK_AP).bind(v.id, v.partyId, v.roleCode, v.ngayDuyet, v.at, v.approverId, v.policyId);
export const cauThemGioiHanNhap =(db: D1Database, v: { id: string; tranTyLeBp: number; buocTien: number; tuLuc: string; tuLucDaDoc: string; at: string; by: string }): D1PreparedStatement =>
  db.prepare(GIOI_HAN_THEM).bind(v.id, v.tranTyLeBp, v.buocTien, v.tuLuc, v.at, v.by, v.tuLucDaDoc);

// ---- Điều kiện chặn XOÁ HỒ SƠ / TÀI KHOẢN (ADR-0238 Phần 2, Task 2; lời chủ P2-2 2026-12-03: thoả thuận thương mại còn hiệu lực hoặc sắp áp thì phải đóng trước) -------------------
// ?1 = TẬP HỒ SƠ (mảng JSON), ?2 = hôm nay (ngày Việt Nam). «Còn hiệu lực hoặc sắp áp» = chưa huỷ và ngày cuối chưa qua (cùng nghĩa R-PRC-5 / VIEC_DO_KHI_THOI_VAI). CHỈ gốc lắp ráp gọi.
// Đường đóng thật: điều khoản — màn «Nhà cung cấp» (POST /api/pricing/cung-ung/:id/dong); mức riêng — màn «Hoa hồng đối tác» (/hoa-hong/:id/dong); cấp riêng — màn «Cấp độ đại lý» và
// Danh bạ (/muc-rieng/:id/ket-thuc). Điều khoản bị lô XÁC NHẬN ĐƠN chép vào ord_service_terms (DK_NGAY ở ngày xác nhận) — xoá nhà cung cấp còn điều khoản mở sẽ làm hỏng xác nhận đơn của
// người khác (trigger xoa_hs_ord_service_terms), nên điều kiện này là bắt buộc, không phải lọc đọc.
export const DEM_DIEU_KHOAN_CUA_TAP = `(SELECT count(*) FROM prc_supply_term t WHERE (${trongTap("t.seller_party_id")} OR ${trongTap("t.supplier_party_id")})
     AND (t.valid_to_date IS NULL OR t.valid_to_date >= ?2))`;
export const DEM_MUC_RIENG_CUA_TAP = `(SELECT count(*) FROM prc_commission_rule r WHERE ${trongTap("r.target_party_id")} AND r.voided_at IS NULL
     AND (r.valid_to_date IS NULL OR r.valid_to_date >= ?2))`;
export const DEM_CAP_RIENG_CUA_TAP = `(SELECT count(*) FROM prc_party_tier g WHERE ${trongTap("g.party_id")} AND g.voided_at IS NULL
     AND (g.valid_to_date IS NULL OR g.valid_to_date >= ?2))`;
/**
 * Vòng sửa 1 (ruling 14): THỜI HẠN mọi điều khoản nhà cung cấp của tập (cả đã kết thúc) — mảng JSON [mã, ngày bắt đầu, ngày cuối|null] theo mã — để orders đếm đơn chờ «Chụp bù» (chép theo
 * ngày xác nhận đã qua). Chỉ điều khoản nhà cung cấp: `termsOn` / `DK_NGAY` chỉ chép loại này sang bên khác bên đặt (người hưởng của bản chụp là chính bên đặt). Câu gác dùng ĐÚNG biểu
 * thức này làm dấu vân: điều khoản của tập thêm / sửa sau lúc đọc ⇒ ném `dieu_khoan_doi` (khuôn phiên bản của nợ Trả sau — phần đơn ở orders mới cùng biểu thức).
 */
export const DK_KY_DIEU_KHOAN_CUA_TAP = `(SELECT json_group_array(json_array(k.id, k.valid_from_date, k.valid_to_date)) FROM (SELECT t.id, t.valid_from_date, t.valid_to_date
     FROM prc_supply_term t WHERE ${trongTap("t.seller_party_id")} OR ${trongTap("t.supplier_party_id")} ORDER BY t.id) k)`;
const KY_DIEU_KHOAN = defineSql("pricing", "xoa_ho_so_ky_dieu_khoan", `SELECT ${DK_KY_DIEU_KHOAN_CUA_TAP} AS ky`);
const GAC_KY_DIEU_KHOAN = defineSql("pricing", "xoa_ho_so_gac_ky_dieu_khoan", cauGacVuongMau("dieu_khoan_doi", `${DK_KY_DIEU_KHOAN_CUA_TAP} IS NOT ?2`));
export async function kyDieuKhoanCuaTap(db: D1Database, tap: readonly string[]): Promise<string> {
  return (await db.prepare(KY_DIEU_KHOAN).bind(JSON.stringify(tap)).first<{ ky: string }>())?.ky ?? "[]";
}
export const cauGacKyDieuKhoanCuaTap = (db: D1Database, tap: readonly string[], ky: string): D1PreparedStatement => db.prepare(GAC_KY_DIEU_KHOAN).bind(JSON.stringify(tap), ky);
const VUONG_XOA = defineSql("pricing", "xoa_ho_so_vuong",
  cauDemVuongMau([["dieu_khoan_cung_ung", DEM_DIEU_KHOAN_CUA_TAP], ["muc_hoa_hong_rieng", DEM_MUC_RIENG_CUA_TAP], ["cap_rieng", DEM_CAP_RIENG_CUA_TAP]]));
const GAC_DIEU_KHOAN = defineSql("pricing", "xoa_ho_so_gac_dieu_khoan", gacTuDem("dieu_khoan_cung_ung", DEM_DIEU_KHOAN_CUA_TAP));
const GAC_MUC_RIENG = defineSql("pricing", "xoa_ho_so_gac_muc_rieng", gacTuDem("muc_hoa_hong_rieng", DEM_MUC_RIENG_CUA_TAP));
const GAC_CAP_RIENG = defineSql("pricing", "xoa_ho_so_gac_cap_rieng", gacTuDem("cap_rieng", DEM_CAP_RIENG_CUA_TAP));
export async function demThoaThuanCuaTap(db: D1Database, tap: readonly string[], homNay: string): Promise<{ dieu_khoan_cung_ung: number; muc_hoa_hong_rieng: number; cap_rieng: number }> {
  const r = await db.prepare(VUONG_XOA).bind(JSON.stringify(tap), homNay).first<{ dieu_khoan_cung_ung: number; muc_hoa_hong_rieng: number; cap_rieng: number }>();
  return { dieu_khoan_cung_ung: r?.dieu_khoan_cung_ung ?? 0, muc_hoa_hong_rieng: r?.muc_hoa_hong_rieng ?? 0, cap_rieng: r?.cap_rieng ?? 0 };
}
export const cauGacThoaThuanCuaTap = (db: D1Database, tap: readonly string[], homNay: string): D1PreparedStatement[] =>
  [GAC_DIEU_KHOAN, GAC_MUC_RIENG, GAC_CAP_RIENG].map((sql) => db.prepare(sql).bind(JSON.stringify(tap), homNay));

// ---- Điều kiện chặn XOÁ DỊCH VỤ (ADR-0238 Phần 3, Task 2; kế hoạch «không còn gì đang áp theo») — ?1 = mã dịch vụ, ?2 = hôm nay (ngày Việt Nam). «Còn hiệu lực hoặc sắp áp» = CÙNG vế của
// điều kiện Xoá hồ sơ ở trên (`DEM_MUC_RIENG_CUA_TAP`, `DEM_DIEU_KHOAN_CUA_TAP`: chưa huỷ, ngày cuối chưa qua). Câu đếm và câu gác từ CÙNG hằng. CHỈ gốc lắp ráp gọi.
export const DEM_MUC_THEO_DICH_VU = `(SELECT count(*) FROM prc_commission_rule r WHERE r.scope = 'SERVICE' AND r.catalog_code = ?1 AND r.voided_at IS NULL
     AND (r.valid_to_date IS NULL OR r.valid_to_date >= ?2))`;
export const DEM_DIEU_KHOAN_THEO_DICH_VU = `(SELECT count(*) FROM prc_supply_term t WHERE t.scope = 'SERVICE' AND t.catalog_code = ?1
     AND (t.valid_to_date IS NULL OR t.valid_to_date >= ?2))`;
const VUONG_XOA_DICH_VU = defineSql("pricing", "xoa_dich_vu_vuong", cauDemVuongMau([["dv_muc_hoa_hong", DEM_MUC_THEO_DICH_VU], ["dv_dieu_khoan", DEM_DIEU_KHOAN_THEO_DICH_VU]]));
const GAC_MUC_DICH_VU = defineSql("pricing", "xoa_dich_vu_gac_muc", gacTuDem("dv_muc_hoa_hong", DEM_MUC_THEO_DICH_VU));
const GAC_DIEU_KHOAN_DICH_VU = defineSql("pricing", "xoa_dich_vu_gac_dieu_khoan", gacTuDem("dv_dieu_khoan", DEM_DIEU_KHOAN_THEO_DICH_VU));
export async function demThoaThuanTheoDichVu(db: D1Database, ma: string, homNay: string): Promise<{ dv_muc_hoa_hong: number; dv_dieu_khoan: number }> {
  const r = await db.prepare(VUONG_XOA_DICH_VU).bind(ma, homNay).first<{ dv_muc_hoa_hong: number; dv_dieu_khoan: number }>();
  return { dv_muc_hoa_hong: r?.dv_muc_hoa_hong ?? 0, dv_dieu_khoan: r?.dv_dieu_khoan ?? 0 };
}
export const cauGacThoaThuanTheoDichVu = (db: D1Database, ma: string, homNay: string): D1PreparedStatement[] =>
  [GAC_MUC_DICH_VU, GAC_DIEU_KHOAN_DICH_VU].map((sql) => db.prepare(sql).bind(ma, homNay));

// ==== ADR-0267 bản một — phần của pricing trong Xoá NHÓM DỊCH VỤ: mức hoa hồng và điều khoản nhà cung cấp theo nhóm ?1 còn hiệu lực hoặc sắp áp (?2 = hôm nay giờ Việt Nam). Cùng
// khuôn `DEM_MUC_THEO_DICH_VU` / `DEM_DIEU_KHOAN_THEO_DICH_VU`. ====
export const DEM_MUC_THEO_NHOM = `(SELECT count(*) FROM prc_commission_rule r WHERE r.group_code = ?1 AND r.voided_at IS NULL
     AND (r.valid_to_date IS NULL OR r.valid_to_date >= ?2))`;
export const DEM_DIEU_KHOAN_THEO_NHOM = `(SELECT count(*) FROM prc_supply_term t WHERE t.group_code = ?1
     AND (t.valid_to_date IS NULL OR t.valid_to_date >= ?2))`;
const VUONG_XOA_NHOM = defineSql("pricing", "xoa_nhom_vuong", cauDemVuongMau([["nhom_hoa_hong", DEM_MUC_THEO_NHOM], ["nhom_dieu_khoan", DEM_DIEU_KHOAN_THEO_NHOM]]));
const GAC_MUC_NHOM = defineSql("pricing", "xoa_nhom_gac_muc", gacTuDem("nhom_hoa_hong", DEM_MUC_THEO_NHOM));
const GAC_DIEU_KHOAN_NHOM = defineSql("pricing", "xoa_nhom_gac_dieu_khoan", gacTuDem("nhom_dieu_khoan", DEM_DIEU_KHOAN_THEO_NHOM));
export async function demThoaThuanTheoNhom(db: D1Database, ma: string, homNay: string): Promise<{ nhom_hoa_hong: number; nhom_dieu_khoan: number }> {
  const r = await db.prepare(VUONG_XOA_NHOM).bind(ma, homNay).first<{ nhom_hoa_hong: number; nhom_dieu_khoan: number }>();
  return { nhom_hoa_hong: r?.nhom_hoa_hong ?? 0, nhom_dieu_khoan: r?.nhom_dieu_khoan ?? 0 };
}
export const cauGacThoaThuanTheoNhom = (db: D1Database, ma: string, homNay: string): D1PreparedStatement[] =>
  [GAC_MUC_NHOM, GAC_DIEU_KHOAN_NHOM].map((sql) => db.prepare(sql).bind(ma, homNay));
