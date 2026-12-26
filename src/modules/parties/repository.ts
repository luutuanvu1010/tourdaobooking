// SQL của các bảng module parties sở hữu (pty_*). Mọi câu đi qua defineSql (ADR-0002 điều 8(b)) và import bằng đuôi .ts để bài kiểm
// kiến trúc nạp được tệp này. Câu SQL TĨNH: tham số tuỳ chọn viết `?N IS NULL OR …`; tham số đánh số ?N để dùng lại một giá trị.
// Đọc địa điểm CHỈ qua view công bố v_loc_location_label (ADR-0008); không đụng bảng loc_* trực tiếp.
import { O_TEP_TO_CHUC } from "../../shared/dang-ky-o-tep.ts";
import { defineSql } from "../../shared/sql-registry.ts";
import { LOAI_NGUOI_MUA_MOI } from "../../shared/roles.ts";
import { cauDemVuongMau, cauGacVuongMau, gacTuDem, trongTap } from "../../shared/thung-rac-ho-so.ts";
import type { ContactInput, OrgFields, PersonName, RelationshipInput, RoleInput } from "./rules.ts";
import type { GioiTinh } from "../../shared/xung-ho.ts";
import { dkienTuView, tinhDauXacMinh, type DauXacMinh, type DuKienXacMinh } from "../../shared/dau-xac-minh.ts";
import { VAI_CU_NOI_BO, composePersonName } from "./rules.ts";
import type { LoaiTep } from "./tep.ts";
import type { ChamTaiKhoan, LoaiCham } from "./xac-minh.ts";
import { DAU_DIA_CHI_PHIEU, DAU_LIEN_HE, DAU_NGAY_SINH_PHIEU, DAU_TEN, LY_DO_XOA_TEP_HET_GIU, LY_DO_XOA_TEP_PHIEU } from "./xoa-an-danh.ts";

export type PartyKind = "PERSON" | "ORGANIZATION";

export interface PartyListRow {
  id: string;
  party_kind: PartyKind;
  display_name: string;
  active: number;
  primary_phone: string | null;
  role_codes: string | null;
}
export interface PartyRow {
  id: string;
  party_kind: PartyKind;
  display_name: string;
  active: number;
  created_at: string;
  updated_at: string;
  family_name: string | null;
  middle_name: string | null;
  given_name: string | null;
  /** ADR-0084 Đ1: 'NAM' | 'NU' | NULL (= chưa ghi). Đọc thô — giá trị lạ (không qua mã) coi như chưa ghi ở DTO. */
  gender: string | null;
  /** ADR-0122 đ1: 'YYYY-MM-DD' | NULL. Chỉ ra DTO cho người được xem (src/modules/parties/rieng-tu.ts) — đừng đưa vào nhật ký, câu báo lỗi. */
  birth_date: string | null;
  legal_name: string | null;
  tax_code: string | null;
  address: string | null;
  invoice_email: string | null;
  /** ADR-0068: hồ sơ chính mà hồ sơ này đã gộp vào (NULL = chưa gộp), mốc gộp, tên hồ sơ chính. */
  merged_into_id: string | null;
  merged_at: string | null;
  merged_into_name: string | null;
}
export interface ContactRow { id: string; contact_kind_code: string; value: string; value_normalized: string; label: string | null; is_primary: number; valid_from_date: string; valid_to_date: string | null }
export interface RoleRow { id: string; role_type_code: string; role_name: string; location_id: string | null; location_name: string | null; valid_from_date: string; valid_to_date: string | null }
export interface RelationshipRow {
  id: string;
  relationship_type_code: string;
  type_name: string;
  from_party_id: string;
  from_name: string;
  to_party_id: string;
  to_name: string;
  valid_from_date: string;
  valid_to_date: string | null;
}
export interface TypeRow { code: string; name: string }

// ---- Đọc ---------------------------------------------------------------------------------------------------------
// ?1 = hôm nay (giờ VN) để tính "vai trò đang hiệu lực".
const LIST_SELECT = `SELECT p.id, p.party_kind, p.display_name, p.active,
  (SELECT c.value FROM pty_contact_point c WHERE c.party_id = p.id AND c.contact_kind_code = 'PHONE' AND c.is_primary = 1 AND c.valid_to_date IS NULL) AS primary_phone,
  (SELECT group_concat(r.role_type_code) FROM pty_party_role r
    WHERE r.party_id = p.id AND r.valid_from_date <= ?1 AND (r.valid_to_date IS NULL OR r.valid_to_date >= ?1)) AS role_codes
  FROM v_pty_party_label p`;

// ?2 loại, ?3 LIKE tên, ?4 LIKE số (chuẩn hoá — CHỈ liên hệ SĐT / email: chữ số của liên hệ ĐỊA CHỈ không được dò ra người, ADR-0122 đ5), ?5 mã vai trò, ?6 địa điểm, ?7 gồm cả đã ngưng, ?8 giới hạn, ?9 vị trí bắt đầu
// ADR-0238 Phần 2 (Task 5 Bước 1 — N1): hồ sơ ở Thùng rác (cả tập) không bao giờ vào danh sách, kể cả «gồm cả đã ngưng» — Toàn quyền xem ở trang «Dữ liệu đã xoá».
const LIST = defineSql(
  "parties",
  "list",
  `${LIST_SELECT}
   WHERE (?2 IS NULL OR p.party_kind = ?2)
     AND (?3 IS NULL OR p.display_name LIKE ?3 ESCAPE '\\'
          OR EXISTS (SELECT 1 FROM pty_contact_point c WHERE c.party_id = p.id AND c.valid_to_date IS NULL AND c.contact_kind_code IN ('PHONE', 'EMAIL')
                     AND c.value_normalized LIKE ?4 ESCAPE '\\'))
     AND ((?5 IS NULL AND ?6 IS NULL)
          OR EXISTS (SELECT 1 FROM pty_party_role r WHERE r.party_id = p.id AND (?5 IS NULL OR r.role_type_code = ?5) AND (?6 IS NULL OR r.location_id = ?6)
                       AND r.valid_from_date <= ?1 AND (r.valid_to_date IS NULL OR r.valid_to_date >= ?1)))
     AND NOT EXISTS (SELECT 1 FROM pty_party m WHERE m.id = p.id AND m.merged_into_id IS NOT NULL)
     AND (?7 = 1 OR p.active = 1)
     AND p.id NOT IN (SELECT x.party_id FROM v_pty_party_trash x)
   ORDER BY p.sort_key COLLATE NOCASE, p.id LIMIT ?8 OFFSET ?9`,
);

// ?2 = số điện thoại đã chuẩn hoá. Chỉ liên hệ đang mở. Không chặn tạo trùng — chỉ để giao diện hỏi "dùng có sẵn hay tạo mới" (ADR-0001 mục 8).
// ADR-0238 Phần 2 (Task 5 Bước 1 — N1): bỏ hồ sơ ở Thùng rác (cả tập). Số của hồ sơ đã xoá không giữ chỗ (kế hoạch «Quyết định»): tra trùng không thấy hồ sơ đã xoá.
const LOOKUP = defineSql(
  "parties",
  "lookup_phone",
  `${LIST_SELECT}
   WHERE p.id IN (SELECT c.party_id FROM pty_contact_point c WHERE c.contact_kind_code = 'PHONE' AND c.value_normalized = ?2 AND c.valid_to_date IS NULL)
     AND NOT EXISTS (SELECT 1 FROM pty_party m WHERE m.id = p.id AND m.merged_into_id IS NOT NULL)
     AND p.id NOT IN (SELECT x.party_id FROM v_pty_party_trash x)
   ORDER BY p.sort_key COLLATE NOCASE, p.id LIMIT 20`,
);

const FIND = defineSql(
  "parties",
  "find",
  `SELECT p.id, p.party_kind, p.display_name, p.active, p.created_at, p.updated_at, pe.family_name, pe.middle_name, pe.given_name, pe.gender, pe.birth_date,
          o.legal_name, o.tax_code, o.address, o.invoice_email, p.merged_into_id, p.merged_at, t.display_name AS merged_into_name
   FROM pty_party p LEFT JOIN pty_person pe ON pe.party_id = p.id LEFT JOIN pty_organization o ON o.party_id = p.id LEFT JOIN pty_party t ON t.id = p.merged_into_id
   WHERE p.id = ?1`,
);
const CONTACTS_OF = defineSql(
  "parties",
  "contacts_of",
  `SELECT id, contact_kind_code, value, value_normalized, label, is_primary, valid_from_date, valid_to_date FROM pty_contact_point WHERE party_id = ?1
   ORDER BY (valid_to_date IS NOT NULL), contact_kind_code, is_primary DESC, valid_from_date DESC`,
);
const ROLES_OF = defineSql(
  "parties",
  "roles_of",
  `SELECT r.id, r.role_type_code, t.name AS role_name, r.location_id, l.name AS location_name, r.valid_from_date, r.valid_to_date
   FROM pty_party_role r JOIN pty_role_type t ON t.code = r.role_type_code LEFT JOIN v_loc_location_label l ON l.id = r.location_id
   WHERE r.party_id = ?1 ORDER BY (r.valid_to_date IS NOT NULL), r.valid_from_date DESC, r.id`,
);
const RELATIONSHIPS_OF = defineSql(
  "parties",
  "relationships_of",
  `SELECT r.id, r.relationship_type_code, t.name AS type_name, r.from_party_id, f.display_name AS from_name, r.to_party_id, tp.display_name AS to_name,
          r.valid_from_date, r.valid_to_date
   FROM pty_party_relationship r JOIN pty_relationship_type t ON t.code = r.relationship_type_code
     JOIN v_pty_party_label f ON f.id = r.from_party_id JOIN v_pty_party_label tp ON tp.id = r.to_party_id
   WHERE r.from_party_id = ?1 OR r.to_party_id = ?1 ORDER BY (r.valid_to_date IS NOT NULL), r.valid_from_date DESC, r.id`,
);
// Mọi loại vai (cả vai đã ngưng) kèm nhóm: giao diện cần tên đúng của vai cũ để hiện; ô "thêm vai" tự lọc nhóm OTHER đang dùng.
// ADR-0117 điều 1: thêm / tắt / bật LOẠI ĐỐI TÁC (nhóm OTHER, cờ is_partner_label = 1). `sort_order` = 100 + số loại nhãn đã có, chỉ để xếp cuối. Cập nhật CHỈ chạm loại nhãn
// (`AND is_partner_label = 1`): năm vai bên ngoài cũ là vai đăng nhập, không tắt / bật ở đây. `active <> ?2`: đã đúng trạng thái ⇒ 0 dòng đổi (route trả 409 stale).
const LOAI_DOI_TAC_THEM = defineSql("parties", "partner_label_insert",
  `INSERT INTO pty_role_type (code, name, sort_order, active, role_group, is_partner_label, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, 100 + (SELECT count(*) FROM pty_role_type WHERE is_partner_label = 1), 1, 'OTHER', 1, ?3, ?4, ?3, ?4)`);
const LOAI_DOI_TAC_DAT = defineSql("parties", "partner_label_set_active",
  `UPDATE pty_role_type SET active = ?2, updated_at = ?3, updated_by = ?4 WHERE code = ?1 AND is_partner_label = 1 AND active <> ?2`);
// Mã định danh 5.26: đổi tên + ghi chú. `updated_at IS ?6` là khoá lạc quan (dòng chưa từng sửa có updated_at NULL ⇒ truocLuc null). Hai lớp giới hạn: câu này chỉ chạm
// loại nhãn hoặc vai bên ngoài; danh sách được hưởng chính xác (prc_beneficiary_role) do route pricing kiểm — parties không đọc bảng pricing.
const LOAI_DOI_TAC_SUA = defineSql("parties", "partner_label_update",
  `UPDATE pty_role_type SET name = ?2, note = ?3, updated_at = ?4, updated_by = ?5
   WHERE code = ?1 AND updated_at IS ?6 AND (is_partner_label = 1 OR role_group = 'EXTERNAL')`);
const ROLE_TYPES = defineSql("parties", "role_types",
  "SELECT code, name, role_group, active, is_partner_label, note, created_at, created_by, updated_at, updated_by FROM pty_role_type ORDER BY sort_order");
const RELATIONSHIP_TYPES = defineSql("parties", "relationship_types", "SELECT code, name FROM pty_relationship_type WHERE active = 1 ORDER BY sort_order");
// ADR-0024 điều 6 / 6.2: hồ sơ "công ty chủ" = hồ sơ đang mở vai ?1. LIMIT 2 để nơi gọi phân biệt "đúng một" với "không có / hơn một" (bốn trigger của
// migration *_ho_so_cong_ty_chu giữ đúng một). Hotline = liên hệ PHONE đang mở có nhãn "Hotline" (6.1; không phân biệt hoa thường), ưu tiên liên hệ chính
// rồi mới nhất; email = liên hệ EMAIL đang mở, ưu tiên liên hệ chính. KHÔNG trả Zalo (chưa nơi nào đọc; CompanyDto cố ý không có).
// Định danh công ty của hồ sơ `p` (+ tổ chức `o`): MỘT định nghĩa cho hai câu dưới (công ty chủ hiện tại; một hồ sơ sắp làm công ty chủ — Ruling T8),
// để "Hotline là gì" không có hai bản.
// «Liên hệ c là Hotline đang dùng»: MỘT định nghĩa cho câu định danh dưới và câu chặn ngừng dùng Hotline cuối cùng (HOTLINE_KHAC_CON_MO).
const LA_HOTLINE_MO = "c.contact_kind_code = 'PHONE' AND c.valid_to_date IS NULL AND lower(trim(c.label)) = 'hotline'";
const DINH_DANH_CONG_TY = `p.id, p.display_name, o.legal_name, o.tax_code, o.address,
     (SELECT c.value FROM pty_contact_point c WHERE c.party_id = p.id AND ${LA_HOTLINE_MO}
       ORDER BY c.is_primary DESC, c.valid_from_date DESC, c.created_at DESC, c.id LIMIT 1) AS hotline,
     (SELECT c.value FROM pty_contact_point c WHERE c.party_id = p.id AND c.contact_kind_code = 'EMAIL' AND c.valid_to_date IS NULL
       ORDER BY c.is_primary DESC, c.valid_from_date DESC, c.created_at DESC, c.id LIMIT 1) AS email`;
const OWNER_COMPANY = defineSql(
  "parties",
  "owner_company",
  `SELECT ${DINH_DANH_CONG_TY}
   FROM pty_party_role r JOIN pty_party p ON p.id = r.party_id LEFT JOIN pty_organization o ON o.party_id = p.id
   WHERE r.role_type_code = ?1 AND r.valid_to_date IS NULL LIMIT 2`,
);
// Ruling T8 (điều phối, áp ADR-0043 "không lúc nào trống"): định danh của MỘT hồ sơ ?1 — route gán "Công ty chủ" kiểm đủ mục trước khi đổi. Không có hồ sơ → không dòng.
const COMPANY_IDENTITY_OF = defineSql(
  "parties",
  "company_identity_of",
  `SELECT ${DINH_DANH_CONG_TY}
   FROM pty_party p LEFT JOIN pty_organization o ON o.party_id = p.id
   WHERE p.id = ?1`,
);

export interface ListFilter {
  today: string;
  kind: PartyKind | null;
  q: string | null; // dựng bằng mauLikeChua (escape LIKE, bọc %…%, ≤ 50 byte)
  phoneLike: string | null; // chỉ chữ số, bọc %…%
  roleCode: string | null;
  locationId: string | null;
  includeInactive: boolean;
  limit: number;
  offset: number;
}

export async function listParties(db: D1Database, f: ListFilter): Promise<{ rows: PartyListRow[]; hasMore: boolean }> {
  const { results } = await db
    .prepare(LIST)
    .bind(f.today, f.kind, f.q, f.phoneLike, f.roleCode, f.locationId, f.includeInactive ? 1 : 0, f.limit + 1, f.offset)
    .all<PartyListRow>();
  return { rows: results.slice(0, f.limit), hasMore: results.length > f.limit };
}

export async function findPartiesByPhone(db: D1Database, normalizedPhone: string, today: string): Promise<PartyListRow[]> {
  const { results } = await db.prepare(LOOKUP).bind(today, normalizedPhone).all<PartyListRow>();
  return results;
}

export function findParty(db: D1Database, id: string): Promise<PartyRow | null> {
  return db.prepare(FIND).bind(id).first<PartyRow>();
}

/** Hồ sơ + liên hệ + vai trò + quan hệ trong MỘT lượt gọi D1 (db.batch). Null nếu không có hồ sơ. */
export async function getPartyDetail(db: D1Database, id: string): Promise<{ party: PartyRow; contacts: ContactRow[]; roles: RoleRow[]; relationships: RelationshipRow[] } | null> {
  const [party, contacts, roles, relationships] = await db.batch([
    db.prepare(FIND).bind(id),
    db.prepare(CONTACTS_OF).bind(id),
    db.prepare(ROLES_OF).bind(id),
    db.prepare(RELATIONSHIPS_OF).bind(id),
  ]);
  const row = (party!.results as PartyRow[])[0];
  if (!row) return null;
  return { party: row, contacts: contacts!.results as ContactRow[], roles: roles!.results as RoleRow[], relationships: relationships!.results as RelationshipRow[] };
}

export interface RoleTypeRow { code: string; name: string; role_group: string; active: number; is_partner_label: number; note: string | null; created_at: string | null; created_by: string | null; updated_at: string | null; updated_by: string | null; /** ADR-0117: = is_partner_label = 1. */ partnerLabel: boolean }
export async function listRoleTypes(db: D1Database): Promise<RoleTypeRow[]> {
  return (await db.prepare(ROLE_TYPES).all<Omit<RoleTypeRow, "partnerLabel">>()).results.map((r) => ({ ...r, partnerLabel: r.is_partner_label === 1 }));
}
export const themLoaiDoiTacStatement = (db: D1Database, v: { code: string; ten: string; at: string; staffId: string }): D1PreparedStatement => db.prepare(LOAI_DOI_TAC_THEM).bind(v.code, v.ten, v.at, v.staffId);
export const datHoatDongLoaiDoiTacStatement = (db: D1Database, code: string, bat: boolean, at: string, staffId: string): D1PreparedStatement => db.prepare(LOAI_DOI_TAC_DAT).bind(code, bat ? 1 : 0, at, staffId);
export const suaLoaiDoiTacStatement = (db: D1Database, v: { code: string; ten: string; ghiChu: string | null; at: string; staffId: string; truocLuc: string | null }): D1PreparedStatement =>
  db.prepare(LOAI_DOI_TAC_SUA).bind(v.code, v.ten, v.ghiChu, v.at, v.staffId, v.truocLuc);
// ADR-0024 6.4: hồ sơ ?1 có đang mở vai ?2 (mã vai công ty chủ) không — câu tra dữ liệu dùng NỘI BỘ module (route ghi, respondParty). KHÔNG xuất qua index.ts.
const IS_OWNER_COMPANY = defineSql("parties", "is_owner_company", "SELECT 1 AS x FROM pty_party_role WHERE party_id = ?1 AND role_type_code = ?2 AND valid_to_date IS NULL LIMIT 1");
export async function isOwnerCompanyParty(db: D1Database, partyId: string, roleCode: string): Promise<boolean> {
  return (await db.prepare(IS_OWNER_COMPANY).bind(partyId, roleCode).first()) !== null;
}
// ADR-0048 B1.2 (lớp route): hồ sơ ?1 có đang mở vai Nhà xe đối tác không — đọc view v_pty_carrier của CHÍNH module (một định nghĩa "đang là nhà xe" với
// trigger 0038). Dùng NỘI BỘ module (route quan hệ "Tài xế của"). KHÔNG xuất qua index.ts — module khác hỏi "nhà xe nào" qua nhaXeDangHopTac.
const IS_CARRIER = defineSql("parties", "is_carrier", "SELECT 1 AS x FROM v_pty_carrier WHERE party_id = ?1 LIMIT 1");
export async function isCarrierParty(db: D1Database, partyId: string): Promise<boolean> {
  return (await db.prepare(IS_CARRIER).bind(partyId).first()) !== null;
}
export interface OwnerCompanyRow { id: string; display_name: string; legal_name: string | null; tax_code: string | null; address: string | null; hotline: string | null; email: string | null }
/** Các hồ sơ đang mở vai `roleCode` (tối đa 2) kèm định danh — chỉ `ownerCompany` của index.ts gọi, với mã vai công ty chủ. */
export async function ownerCompanyRows(db: D1Database, roleCode: string): Promise<OwnerCompanyRow[]> {
  return (await db.prepare(OWNER_COMPANY).bind(roleCode).all<OwnerCompanyRow>()).results;
}
// Sự cố 19/12/2026 (áp Ruling T8 «không lúc nào trống» ở cửa ngừng dùng liên hệ): liên hệ ?2 của hồ sơ ?1 có phải Hotline đang dùng không, và còn
// bao nhiêu Hotline đang dùng KHÁC. Route chặn khi hồ sơ là công ty chủ, ?2 là Hotline và không còn cái nào khác.
const HOTLINE_KHAC_CON_MO = defineSql(
  "parties",
  "hotline_khac_con_mo",
  `SELECT EXISTS (SELECT 1 FROM pty_contact_point c WHERE c.id = ?2 AND c.party_id = ?1 AND ${LA_HOTLINE_MO}) AS la_hotline,
          (SELECT count(*) FROM pty_contact_point c WHERE c.party_id = ?1 AND c.id <> ?2 AND ${LA_HOTLINE_MO}) AS con_lai`,
);
/** Ngừng dùng liên hệ `contactId` có làm hồ sơ `partyId` hết Hotline đang dùng không — NỘI BỘ module (route ngừng dùng liên hệ của công ty chủ). */
export async function laHotlineCuoiCung(db: D1Database, partyId: string, contactId: string): Promise<boolean> {
  const r = await db.prepare(HOTLINE_KHAC_CON_MO).bind(partyId, contactId).first<{ la_hotline: number; con_lai: number }>();
  return !!r && r.la_hotline === 1 && r.con_lai === 0;
}
/** Định danh công ty của một hồ sơ (null nếu không có hồ sơ) — NỘI BỘ module: route gán "Công ty chủ" kiểm đủ mục (Ruling T8). KHÔNG xuất qua index.ts. */
export async function companyIdentityOf(db: D1Database, partyId: string): Promise<OwnerCompanyRow | null> {
  return db.prepare(COMPANY_IDENTITY_OF).bind(partyId).first<OwnerCompanyRow>();
}
export async function listRelationshipTypes(db: D1Database): Promise<TypeRow[]> {
  return (await db.prepare(RELATIONSHIP_TYPES).all<TypeRow>()).results;
}

// ---- Ghi (trả CÂU LỆNH chưa chạy để gộp vào một db.batch() cùng nhật ký — ARCHITECTURE quy tắc 3) ------------------
const INSERT_PARTY = defineSql(
  "parties",
  "insert_party",
  "INSERT INTO pty_party (id, party_kind, display_name, active, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, 1, ?4, ?5, ?4, ?5)",
);
// ---- Bảo đảm bên đặt là đối tác (ADR-0250 Đ2; ADR-0098 Đ1, Đ5) -------------------------------------------------------------------------------
/**
 * MỘT điều kiện «hồ sơ cá nhân mang số này» cho cả câu tra trùng (`persons_by_phone_for_booker`) lẫn cổng của câu chèn hồ sơ mới (`insert_party_if_phone_free`): số chính đang mở,
 * hồ sơ CÁ NHÂN, chưa bị gộp, không ở Thùng rác — KỂ CẢ hồ sơ đã ngưng (gặp hồ sơ ngưng thì từ chối như hôm nay, không tạo hồ sơ thứ hai). `so` = tên tham số (vd "?1").
 * Hai câu lệch điều kiện thì hoặc sinh hồ sơ trùng, hoặc mọi lần lưu vấp cổng (bài src/modules/orders/ben-dat-bao-dam.test.ts).
 */
const HO_SO_CA_NHAN_CO_SO = (so: string): string =>
  `FROM pty_contact_point c JOIN pty_party p ON p.id = c.party_id
   WHERE c.contact_kind_code = 'PHONE' AND c.value_normalized = ${so} AND c.valid_to_date IS NULL
     AND p.party_kind = 'PERSON' AND p.merged_into_id IS NULL AND p.id NOT IN (SELECT x.party_id FROM v_pty_party_trash x)`;
const HO_SO_CA_NHAN_KHOP = defineSql("parties", "persons_by_phone_for_booker",
  `SELECT DISTINCT p.id, p.display_name, p.active ${HO_SO_CA_NHAN_CO_SO("?1")} ORDER BY p.id LIMIT 20`);
// Câu chèn hồ sơ mới CÓ CỔNG (ADR-0098 Đ5): đã có hồ sơ cá nhân mang số ?6 ⇒ loại hồ sơ thành NULL ⇒ câu vấp NOT NULL ⇒ cả lô lui (nơi gọi nhận lỗi
// `NOT NULL constraint failed: pty_party.party_kind` — `laLoiDuaHoSo` của orders — tra lại một lần và dùng hồ sơ kia). Không viết `INSERT … SELECT … WHERE NOT EXISTS`: dạng đó khiến
// SQLite mở mọi bảng con của pty_party để đếm khoá ngoại (bài EXPLAIN của src/architecture.test.ts đọc là «đọc trực tiếp bảng module khác»), và 0 dòng chèn không tự làm lô lui.
export const LOI_CONG_HO_SO_TRUNG_SO = "NOT NULL constraint failed: pty_party.party_kind";
const INSERT_PARTY_KHI_CHUA_CO_SO = defineSql("parties", "insert_party_if_phone_free",
  `INSERT INTO pty_party (id, party_kind, display_name, active, created_at, created_by, updated_at, updated_by)
   VALUES (?1, CASE WHEN EXISTS (SELECT 1 ${HO_SO_CA_NHAN_CO_SO("?6")}) THEN NULL ELSE ?2 END, ?3, 1, ?4, ?5, ?4, ?5)`);
// Đặc điểm của một hồ sơ để xét nó đứng tên đơn được không (luật thuần `xetBenDat`, rules.ts). «Nội bộ» = ĐÚNG điều kiện trigger 0095 (vai nhóm INTERNAL đang mở, hoặc vai cũ
// STAFF/SALES); «có vai bên ngoài» = vai nhóm EXTERNAL, loại đối tác (cờ), hoặc vai công ty chủ đang mở. Hồ sơ đã gộp / ở Thùng rác ⇒ không dòng (không dùng được).
const DAC_DIEM_BEN_DAT = defineSql("parties", "booker_facts",
  `SELECT p.party_kind, p.active,
     EXISTS (SELECT 1 FROM pty_party_role r JOIN pty_role_type t ON t.code = r.role_type_code WHERE r.party_id = p.id AND r.valid_to_date IS NULL
       AND (t.role_group = 'INTERNAL' OR r.role_type_code IN (${VAI_CU_NOI_BO.map((c) => `'${c}'`).join(", ")}))) AS noi_bo,
     EXISTS (SELECT 1 FROM pty_party_role r JOIN pty_role_type t ON t.code = r.role_type_code WHERE r.party_id = p.id AND r.valid_to_date IS NULL
       AND (t.role_group = 'EXTERNAL' OR t.is_partner_label = 1 OR r.role_type_code = 'OWNER_COMPANY')) AS co_vai_ngoai
   FROM pty_party p WHERE p.id = ?1 AND p.merged_into_id IS NULL AND p.id NOT IN (SELECT x.party_id FROM v_pty_party_trash x)`);
// Mở loại «Khách lẻ» cho hồ sơ có sẵn trong lô lưu đơn (ADR-0250 Đ2). Đã có dòng mở ⇒ 0 dòng (hai lần lưu đua nhau không sinh hai dòng); nhật ký đứng ngay sau với `changes() > 0`.
const GAN_LOAI_MUA_MOI = defineSql("parties", "add_new_buyer_type",
  `INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, '${LOAI_NGUOI_MUA_MOI}', NULL, ?3, NULL, ?4, ?5, ?4, ?5
   WHERE NOT EXISTS (SELECT 1 FROM pty_party_role r WHERE r.party_id = ?2 AND r.role_type_code = '${LOAI_NGUOI_MUA_MOI}' AND r.valid_to_date IS NULL)`);
// ADR-0250 (phán quyết B3-R14): dòng «Khách lẻ» của hồ sơ đã đóng mà ngày đóng chưa qua `?2` (đóng hôm nay) — gắn lại trong cùng ngày phải MỞ LẠI dòng này (câu REOPEN_ROLE), chèn dòng mới thì
// vấp trigger `party_role_overlap` (0011). Chỉ khi hồ sơ không còn dòng «Khách lẻ» đang mở.
const LOAI_MUA_MOI_DONG_TU_NGAY = defineSql("parties", "new_buyer_type_closed_since",
  `SELECT r.id FROM pty_party_role r WHERE r.party_id = ?1 AND r.role_type_code = '${LOAI_NGUOI_MUA_MOI}' AND r.valid_to_date IS NOT NULL AND r.valid_to_date >= ?2
     AND NOT EXISTS (SELECT 1 FROM pty_party_role o WHERE o.party_id = ?1 AND o.role_type_code = '${LOAI_NGUOI_MUA_MOI}' AND o.valid_to_date IS NULL)
   ORDER BY r.valid_to_date DESC LIMIT 1`);
export const loaiMuaMoiDongTuNgay = async (db: D1Database, partyId: string, ngay: string): Promise<string | null> =>
  (await db.prepare(LOAI_MUA_MOI_DONG_TU_NGAY).bind(partyId, ngay).first<{ id: string }>())?.id ?? null;
export interface HoSoKhopRow { id: string; display_name: string; active: number }
export const hoSoCaNhanTrungSo = async (db: D1Database, soChuan: string): Promise<HoSoKhopRow[]> => (await db.prepare(HO_SO_CA_NHAN_KHOP).bind(soChuan).all<HoSoKhopRow>()).results;
export interface DacDiemBenDatRow { party_kind: "PERSON" | "ORGANIZATION"; active: number; noi_bo: number; co_vai_ngoai: number }
export const dacDiemBenDat = (db: D1Database, partyId: string): Promise<DacDiemBenDatRow | null> => db.prepare(DAC_DIEM_BEN_DAT).bind(partyId).first<DacDiemBenDatRow>();
export const ganLoaiMuaMoiStatement = (db: D1Database, partyId: string, from: string, actorId: string, at: string): D1PreparedStatement =>
  db.prepare(GAN_LOAI_MUA_MOI).bind(crypto.randomUUID(), partyId, from, at, actorId);

const INSERT_PERSON = defineSql(
  "parties",
  "insert_person",
  `INSERT INTO pty_person (party_id, family_name, middle_name, given_name, gender, birth_date, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?7, ?8, ?5, ?6, ?5, ?6)`,
);
const INSERT_ORG = defineSql(
  "parties",
  "insert_org",
  `INSERT INTO pty_organization (party_id, legal_name, tax_code, address, invoice_email, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?6, ?7)`,
);
const INSERT_CONTACT = defineSql(
  "parties",
  "insert_contact",
  `INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, label, is_primary, valid_from_date, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?9, ?10)`,
);
const DEMOTE_PRIMARY = defineSql(
  "parties",
  "demote_primary",
  `UPDATE pty_contact_point SET is_primary = 0, updated_at = ?3, updated_by = ?4
   WHERE party_id = ?1 AND contact_kind_code = ?2 AND is_primary = 1 AND valid_to_date IS NULL`,
);
const END_CONTACT = defineSql(
  "parties",
  "end_contact",
  `UPDATE pty_contact_point SET valid_to_date = ?3, updated_at = ?4, updated_by = ?5
   WHERE id = ?1 AND party_id = ?2 AND valid_to_date IS NULL AND ?3 >= valid_from_date`,
);
const INSERT_ROLE = defineSql(
  "parties",
  "insert_role",
  `INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?7, ?8)`,
);
const END_ROLE = defineSql(
  "parties",
  "end_role",
  `UPDATE pty_party_role SET valid_to_date = ?3, updated_at = ?4, updated_by = ?5
   WHERE id = ?1 AND party_id = ?2 AND valid_to_date IS NULL AND ?3 >= valid_from_date`,
);
const INSERT_RELATIONSHIP = defineSql(
  "parties",
  "insert_relationship",
  `INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?7, ?8)`,
);
const END_RELATIONSHIP = defineSql(
  "parties",
  "end_relationship",
  `UPDATE pty_party_relationship SET valid_to_date = ?3, updated_at = ?4, updated_by = ?5
   WHERE id = ?1 AND (from_party_id = ?2 OR to_party_id = ?2) AND valid_to_date IS NULL AND ?3 >= valid_from_date`,
);
// Khoá lạc quan: mọi câu sửa hồ sơ mang cùng điều kiện "mốc cập nhật của pty_party còn đúng mốc client đã đọc"; câu sửa pty_party đứng CUỐI
// (nó đổi mốc) nên các câu trước và sau đều thấy cùng một trạng thái trong giao dịch db.batch. Không cần dựa vào bảng của module khác.
const UPDATE_PERSON = defineSql(
  "parties",
  "update_person",
  `UPDATE pty_person SET family_name = ?2, middle_name = ?3, given_name = ?4, gender = ?8, birth_date = ?9, updated_at = ?5, updated_by = ?6
   WHERE party_id = ?1 AND (SELECT updated_at FROM pty_party WHERE id = ?1) = ?7`,
);
const UPDATE_ORG = defineSql(
  "parties",
  "update_org",
  `UPDATE pty_organization SET legal_name = ?2, tax_code = ?3, address = ?4, invoice_email = ?5, updated_at = ?6, updated_by = ?7
   WHERE party_id = ?1 AND (SELECT updated_at FROM pty_party WHERE id = ?1) = ?8`,
);
// Đổi tên KHÔNG khoá lạc quan: dành cho quản trị viên đổi tên tài khoản (module staff gọi). Sửa hồ sơ từ giao diện dùng updatePartyStatements.
// Cờ "chỉ đổi khi câu NGAY TRƯỚC trong cùng db.batch() đã áp dụng" (`changes() > 0`): để người gọi ghép hai câu này vào một batch có
// câu CHỐT thắng/thua của mình (vị từ chốt nằm ở bảng module khác nên không viết được vào đây — ADR-0002 điều 8(b)). Chỉ đúng khi câu
// ngay trước là câu chốt hoặc một câu đã mang cùng điều kiện; vì vậy hai câu dưới đây phải đứng LIỀN NHAU và pty_party đi TRƯỚC
// (dòng pty_party chắc chắn có — khoá ngoại staff.party_id; dòng pty_person có thể thiếu ở dữ liệu di trú nửa chừng).
const RENAME_PARTY = defineSql(
  "parties",
  "rename_party",
  "UPDATE pty_party SET display_name = ?2, updated_at = ?3, updated_by = ?4 WHERE id = ?1 AND (?5 = 0 OR changes() > 0)",
);
const RENAME_PERSON = defineSql(
  "parties",
  "rename_person",
  "UPDATE pty_person SET family_name = ?2, middle_name = ?3, given_name = ?4, updated_at = ?5, updated_by = ?6 WHERE party_id = ?1 AND (?7 = 0 OR changes() > 0)",
);
const UPDATE_PARTY = defineSql(
  "parties",
  "update_party",
  "UPDATE pty_party SET display_name = ?2, active = ?3, updated_at = ?4, updated_by = ?5 WHERE id = ?1 AND updated_at = ?6",
);

const contactStatement = (db: D1Database, partyId: string, c: ContactInput, from: string, actorId: string | null, at: string): D1PreparedStatement =>
  db.prepare(INSERT_CONTACT).bind(crypto.randomUUID(), partyId, c.kind, c.value, c.valueNormalized, c.label, c.isPrimary ? 1 : 0, from, at, actorId);

const roleStatement = (db: D1Database, partyId: string, r: RoleInput, actorId: string | null, at: string): D1PreparedStatement =>
  db.prepare(INSERT_ROLE).bind(crypto.randomUUID(), partyId, r.roleTypeCode, r.locationId, r.from, r.to, at, actorId);

/** Tạo hồ sơ cá nhân (+ liên hệ + vai trò ban đầu). API công khai cho module khác (staff tạo tài khoản kèm hồ sơ + vai STAFF). */
export function newPersonStatements(
  db: D1Database,
  input: { name: PersonName; gender?: GioiTinh | null; birthDate?: string | null; contacts?: ContactInput[]; roles?: RoleInput[]; contactsFrom: string },
  actorId: string | null,
  at: string,
  /** ADR-0098 Đ5 (ADR-0250 Đ2): `chiKhiChuaCoSo` = số đã chuẩn hoá — chỉ chèn hồ sơ khi CHƯA có hồ sơ cá nhân mang số này (câu chèn có cổng; cổng chặn thì câu vấp NOT NULL, cả lô lui). */
  opts: { chiKhiChuaCoSo?: string } = {},
): { partyId: string; statements: D1PreparedStatement[] } {
  const partyId = crypto.randomUUID();
  const { name } = input;
  return {
    partyId,
    statements: [
      opts.chiKhiChuaCoSo === undefined
        ? db.prepare(INSERT_PARTY).bind(partyId, "PERSON", composePersonName(name), at, actorId)
        : db.prepare(INSERT_PARTY_KHI_CHUA_CO_SO).bind(partyId, "PERSON", composePersonName(name), at, actorId, opts.chiKhiChuaCoSo),
      db.prepare(INSERT_PERSON).bind(partyId, name.family, name.middle, name.given, at, actorId, input.gender ?? null, input.birthDate ?? null),
      ...(input.contacts ?? []).map((c) => contactStatement(db, partyId, c, input.contactsFrom, actorId, at)),
      ...(input.roles ?? []).map((r) => roleStatement(db, partyId, r, actorId, at)),
    ],
  };
}

export function newOrganizationStatements(
  db: D1Database,
  input: { org: OrgFields; contacts?: ContactInput[]; contactsFrom: string },
  actorId: string | null,
  at: string,
): { partyId: string; statements: D1PreparedStatement[] } {
  const partyId = crypto.randomUUID();
  const { org } = input;
  return {
    partyId,
    statements: [
      db.prepare(INSERT_PARTY).bind(partyId, "ORGANIZATION", org.displayName, at, actorId),
      db.prepare(INSERT_ORG).bind(partyId, org.legalName, org.taxCode, org.address, org.invoiceEmail, at, actorId),
      ...(input.contacts ?? []).map((c) => contactStatement(db, partyId, c, input.contactsFrom, actorId, at)),
    ],
  };
}

/** Sửa hồ sơ có khoá lạc quan. Kết quả db.batch: phần tử CUỐI (UPDATE pty_party) có changes() = 0 nghĩa là mốc đã cũ (409). */
export function updatePartyStatements(
  db: D1Database,
  id: string,
  // `gender`, `birthDate` ĐÃ quyết (route thay "vắng ô" bằng giá trị đang lưu — ADR-0084 Đ1, ADR-0122 đ1).
  v: { kind: "PERSON"; name: PersonName; gender: GioiTinh | null; birthDate: string | null; active: boolean; expectedUpdatedAt: string } | { kind: "ORGANIZATION"; org: OrgFields; active: boolean; expectedUpdatedAt: string },
  actorId: string,
  at: string,
  // ADR-0125 / ADR-0122 đ3: ngày sinh ĐỔI ⇒ đánh dấu "cần xác minh lại" (nếu đang DA_XAC_MINH), đứng TRƯỚC câu đổi mốc pty_party (câu cuối), cùng khoá lạc quan.
  canXacMinhLai = false,
): D1PreparedStatement[] {
  if (v.kind === "PERSON") {
    return [
      db.prepare(UPDATE_PERSON).bind(id, v.name.family, v.name.middle, v.name.given, at, actorId, v.expectedUpdatedAt, v.gender, v.birthDate),
      ...(canXacMinhLai ? [canXacMinhLaiStatement(db, { partyId: id, targetKind: "ATTRIBUTE", targetId: null, attributeCode: "NGAY_SINH", expectedUpdatedAt: v.expectedUpdatedAt, actorId, at })] : []),
      db.prepare(UPDATE_PARTY).bind(id, composePersonName(v.name), v.active ? 1 : 0, at, actorId, v.expectedUpdatedAt),
    ];
  }
  return [
    db.prepare(UPDATE_ORG).bind(id, v.org.legalName, v.org.taxCode, v.org.address, v.org.invoiceEmail, at, actorId, v.expectedUpdatedAt),
    db.prepare(UPDATE_PARTY).bind(id, v.org.displayName, v.active ? 1 : 0, at, actorId, v.expectedUpdatedAt),
  ];
}

/**
 * Đổi tên hồ sơ cá nhân (hai câu LIỀN NHAU, pty_party trước). `onlyIfPrevApplied` = true: chỉ đổi khi câu ngay trước trong cùng
 * `db.batch()` đã áp dụng (`changes() > 0`) — dùng khi người gọi có câu chốt thắng/thua đứng trước, để một lần sửa không nửa vời.
 */
export function renamePersonStatements(db: D1Database, partyId: string, name: PersonName, actorId: string, at: string, onlyIfPrevApplied = false): D1PreparedStatement[] {
  const guard = onlyIfPrevApplied ? 1 : 0;
  return [
    db.prepare(RENAME_PARTY).bind(partyId, composePersonName(name), at, actorId, guard),
    db.prepare(RENAME_PERSON).bind(partyId, name.family, name.middle, name.given, at, actorId, guard),
  ];
}

/** Thêm một liên hệ; nếu là liên hệ chính thì hạ liên hệ chính đang mở cùng loại xuống trước (một liên hệ chính mỗi loại). */
export function addContactStatements(db: D1Database, partyId: string, c: ContactInput, from: string, actorId: string, at: string): D1PreparedStatement[] {
  return [...(c.isPrimary ? [db.prepare(DEMOTE_PRIMARY).bind(partyId, c.kind, at, actorId)] : []), contactStatement(db, partyId, c, from, actorId, at)];
}
export const endContactStatement = (db: D1Database, partyId: string, contactId: string, to: string, actorId: string, at: string): D1PreparedStatement =>
  db.prepare(END_CONTACT).bind(contactId, partyId, to, at, actorId);

export const addRoleStatement = (db: D1Database, partyId: string, r: RoleInput, actorId: string, at: string): D1PreparedStatement => roleStatement(db, partyId, r, actorId, at);
export const endRoleStatement = (db: D1Database, partyId: string, roleId: string, to: string, actorId: string, at: string): D1PreparedStatement =>
  db.prepare(END_ROLE).bind(roleId, partyId, to, at, actorId);

export const addRelationshipStatement = (db: D1Database, r: RelationshipInput, actorId: string, at: string): D1PreparedStatement =>
  db.prepare(INSERT_RELATIONSHIP).bind(crypto.randomUUID(), r.fromPartyId, r.toPartyId, r.typeCode, r.from, r.to, at, actorId);
export const endRelationshipStatement = (db: D1Database, partyId: string, relationshipId: string, to: string, actorId: string, at: string): D1PreparedStatement =>
  db.prepare(END_RELATIONSHIP).bind(relationshipId, partyId, to, at, actorId);

// ---- Vai với Tour Đảo của hồ sơ gắn tài khoản (ADR-0018 điều 3) — CHỈ hàm sinh quyền của module staff dùng, qua index.ts ---------------------
export interface AccountRoleRow { id: string; role_type_code: string; valid_from_date: string; valid_to_date: string | null }
// ?2 = hôm nay (giờ VN). Vai không gắn nơi: đang mở, hoặc đã đóng TỪ hôm nay trở đi (để mở lại trong ngày thay vì chèn dòng chồng lấn).
const ACCOUNT_ROLES_OF = defineSql(
  "parties",
  "account_roles_of",
  `SELECT id, role_type_code, valid_from_date, valid_to_date FROM pty_party_role
   WHERE party_id = ?1 AND location_id IS NULL AND (valid_to_date IS NULL OR valid_to_date >= ?2)
   ORDER BY valid_from_date, id`,
);
// ?1 = mảng JSON các id hồ sơ. Vai KHÔNG GẮN NƠI đang mở, gộp theo hồ sơ — MỘT truy vấn cho cả danh sách tài khoản. Cùng điều kiện
// location_id IS NULL với ACCOUNT_ROLES_OF (Ruling R1): vai gắn một nơi cụ thể (HDV/tài xế tại một bến…) không phải vai tài khoản.
const OPEN_ROLE_CODES_FOR = defineSql(
  "parties",
  "open_role_codes_for",
  `SELECT party_id, group_concat(role_type_code) AS codes FROM pty_party_role
   WHERE party_id IN (SELECT value FROM json_each(?1)) AND location_id IS NULL AND valid_to_date IS NULL GROUP BY party_id`,
);
// Nhóm + trạng thái "đang dùng" của MỘT loại vai (route thêm vai: vai tài khoản → màn Quản lý tài khoản; loại đã ngưng → không gán mới — Ruling R6, ADR-0040 D3).
const ROLE_TYPE_OF = defineSql("parties", "role_type_of", "SELECT role_group, active, is_partner_label FROM pty_role_type WHERE code = ?1");
// ADR-0117 điều 4: hồ sơ nào trong ?1 (mảng JSON id) đang mang loại đối tác được hưởng — đọc view công bố của CHÍNH module (một định nghĩa với trigger stf_permission).
const HO_SO_MANG_NHAN = defineSql("parties", "ho_so_mang_nhan", "SELECT party_id FROM v_pty_party_partner_label WHERE party_id IN (SELECT value FROM json_each(?1))");
// ADR-0117 điều 4 (chiều 1, lớp route): vai ĐANG MỞ của hồ sơ ?1 kèm nhóm — "đang mở" = valid_to_date IS NULL, KHÔNG lọc nơi: đúng định nghĩa của trigger
// *_partner_label_conflict (và R-P8: cùng cách với nguồn sinh quyền), để lớp route không lỏng hơn lớp CSDL. Dùng hỏi luật «nội bộ» (rules.ts hoSoNoiBo).
const VAI_DANG_MO = defineSql(
  "parties",
  "vai_dang_mo",
  `SELECT r.role_type_code AS code, t.role_group AS grp FROM pty_party_role r JOIN pty_role_type t ON t.code = r.role_type_code
   WHERE r.party_id = ?1 AND r.valid_to_date IS NULL`,
);
// Nhóm + mã vai của MỘT dòng vai thuộc hồ sơ ?2 (route kết thúc vai: vai tài khoản → màn Quản lý tài khoản; vai "Công ty chủ" → ô company.legal.write, ADR-0024 6.5).
const ROLE_ROW_OF = defineSql(
  "parties",
  "role_row_of",
  "SELECT t.role_group, r.role_type_code FROM pty_party_role r JOIN pty_role_type t ON t.code = r.role_type_code WHERE r.id = ?1 AND r.party_id = ?2",
);
// Hai đầu của MỘT dòng quan hệ thuộc hồ sơ ?2 (ADR-0019 điều 2 / Q11: luật cấp bậc xét cả hai đầu khi kết thúc quan hệ). Không có dòng → null.
const RELATIONSHIP_ENDS = defineSql(
  "parties",
  "relationship_ends",
  "SELECT from_party_id, to_party_id, relationship_type_code FROM pty_party_relationship WHERE id = ?1 AND (from_party_id = ?2 OR to_party_id = ?2)",
);
const REOPEN_ROLE = defineSql(
  "parties",
  "reopen_role",
  "UPDATE pty_party_role SET valid_to_date = NULL, updated_at = ?3, updated_by = ?4 WHERE id = ?1 AND party_id = ?2 AND valid_to_date IS NOT NULL",
);

export async function accountRolesOf(db: D1Database, partyId: string, today: string): Promise<AccountRoleRow[]> {
  return (await db.prepare(ACCOUNT_ROLES_OF).bind(partyId, today).all<AccountRoleRow>()).results;
}
export async function openRoleCodesFor(db: D1Database, partyIds: readonly string[]): Promise<Map<string, string[]>> {
  if (partyIds.length === 0) return new Map();
  const { results } = await db.prepare(OPEN_ROLE_CODES_FOR).bind(JSON.stringify(partyIds)).all<{ party_id: string; codes: string }>();
  return new Map(results.map((r) => [r.party_id, r.codes.split(",")]));
}
/** Loại vai `code`: nhóm và còn dùng không; null nếu mã không có trong danh mục. */
export async function roleTypeOf(db: D1Database, code: string): Promise<{ group: string; active: boolean; partnerLabel: boolean } | null> {
  const r = await db.prepare(ROLE_TYPE_OF).bind(code).first<{ role_group: string; active: number; is_partner_label: number }>();
  return r ? { group: r.role_group, active: r.active === 1, partnerLabel: r.is_partner_label === 1 } : null;
}
/** ADR-0117: tập id (trong `partyIds`) đang mang loại đối tác được hưởng. */
export async function hoSoMangNhan(db: D1Database, partyIds: readonly string[]): Promise<Set<string>> {
  if (partyIds.length === 0) return new Set();
  const { results } = await db.prepare(HO_SO_MANG_NHAN).bind(JSON.stringify(partyIds)).all<{ party_id: string }>();
  return new Set(results.map((r) => r.party_id));
}
/** ADR-0117: vai đang mở (valid_to_date IS NULL, mọi nơi) của hồ sơ kèm nhóm. */
export async function vaiDangMo(db: D1Database, partyId: string): Promise<{ code: string; group: string }[]> {
  const { results } = await db.prepare(VAI_DANG_MO).bind(partyId).all<{ code: string; grp: string }>();
  return results.map((r) => ({ code: r.code, group: r.grp }));
}
export async function roleRowOf(db: D1Database, partyId: string, roleId: string): Promise<{ group: string; code: string } | null> {
  const r = await db.prepare(ROLE_ROW_OF).bind(roleId, partyId).first<{ role_group: string; role_type_code: string }>();
  return r ? { group: r.role_group, code: r.role_type_code } : null;
}
export async function relationshipEnds(db: D1Database, partyId: string, relationshipId: string): Promise<{ from: string; to: string; typeCode: string } | null> {
  const r = await db.prepare(RELATIONSHIP_ENDS).bind(relationshipId, partyId).first<{ from_party_id: string; to_party_id: string; relationship_type_code: string }>();
  return r ? { from: r.from_party_id, to: r.to_party_id, typeCode: r.relationship_type_code } : null;
}
export const reopenRoleStatement = (db: D1Database, partyId: string, roleId: string, actorId: string, at: string): D1PreparedStatement =>
  db.prepare(REOPEN_ROLE).bind(roleId, partyId, at, actorId);

// ---- Giấy tờ của người (ADR-0040 D2) -------------------------------------------------------------------------------------------------------------------
// Số giấy tờ là dữ liệu cá nhân: câu ĐỌC danh sách chỉ lấy `number_key` để CHE ở index.ts (cheSo) — không lấy `document_number`; số đầy đủ chỉ rời máy chủ
// ở route "xem đủ số". "Hiện hành" = chưa huỷ và không có dòng gia hạn CHƯA huỷ nối tiếp (khớp trigger *_superseded của migration *_giay_to_cua_nguoi).
export interface PersonDocRow {
  id: string;
  document_type_code: string;
  type_name: string;
  license_class_code: string | null;
  class_name: string | null;
  number_key: string | null;
  issued_date: string | null;
  issued_place: string | null;
  expiry_date: string | null;
  previous_id: string | null;
  voided_at: string | null;
  updated_at: string;
  is_current: number;
  /** 1 = dòng đã ẩn danh (ADR-0126): số che trả null + `daXoa`, không "xem đủ số", không gia hạn / sửa sai. */
  da_xoa: number;
}
// ADR-0126 (lát H-5): dòng đã ẨN DANH (erased_at) không còn là "hiện hành" — không gia hạn, không nhận phiếu tự khai, không chép dấu XOA… sang dòng sống mới.
const HIEN_HANH = "(d.voided_at IS NULL AND d.erased_at IS NULL AND NOT EXISTS (SELECT 1 FROM pty_person_document n WHERE n.previous_id = d.id AND n.voided_at IS NULL))";
/** Biểu thức «dòng giấy tờ của người đã ẩn danh» (bí danh bảng `d`) cho câu đọc ở giay-to-thung-rac-repo.ts — đặt Ở ĐÂY vì tên cột đó chỉ được xuất hiện trong tệp này
 *  (bài src/xoa-mot-lenh-co-ten.test.ts điều 2). Chỉ ĐỌC; không câu nào ngoài lệnh ẩn danh có tên được ghi cột. */
export const COT_GIAY_TO_NGUOI_DA_AN_DANH = "d.erased_at IS NOT NULL";
// ?1 = hồ sơ; ?2 = 1 chỉ dòng hiện hành (giấy tờ của tôi — R15 điểm 6). Thứ tự (quyết định thiết kế 3 của bản vẽ): hiện hành trước; trong đó ngày hết hạn
// tăng dần (đã hết → sắp hết → còn hạn), "không hạn" cuối; rồi thứ tự loại, mốc tạo. ADR-0247 Đ1: dòng ở «Dữ liệu đã xoá» rời danh sách của MỌI màn (văn phòng và «Giấy tờ của tôi»);
// dòng đã xoá luôn đã huỷ nên không phải tổ tiên của dòng hiện hành nào — chuỗi «Lịch sử (N)» không đứt.
const LIST_PERSON_DOCS = defineSql(
  "parties",
  "list_person_documents",
  `SELECT d.id, d.document_type_code, t.name AS type_name, d.license_class_code, c.name AS class_name, d.number_key, d.issued_date, d.issued_place, d.expiry_date,
          d.previous_id, d.voided_at, d.updated_at, ${HIEN_HANH} AS is_current, d.erased_at IS NOT NULL AS da_xoa
   FROM pty_person_document d JOIN pty_person_document_type t ON t.code = d.document_type_code LEFT JOIN pty_license_class c ON c.code = d.license_class_code
   WHERE d.party_id = ?1 AND (?2 = 0 OR ${HIEN_HANH}) AND NOT EXISTS (SELECT 1 FROM v_pty_person_document_trash x WHERE x.person_document_id = d.id)
   ORDER BY is_current DESC, d.expiry_date IS NULL, d.expiry_date, t.sort_order, d.created_at, d.id`,
);
const LIST_DOC_TYPES = defineSql(
  "parties",
  "list_person_document_types",
  "SELECT code, name, has_expiry, sort_order, active, updated_at FROM pty_person_document_type ORDER BY sort_order, code",
);
// Danh mục loại giấy tờ của TỔ CHỨC (ADR-0122 đ2) cho phần tổ chức của phiếu đăng ký (ADR-0212 Đ4): mã, tên loại, cờ hạn, cờ bật — không số. Tên để ô «Giấy phép thêm» của biểu mẫu công khai (đợt 2 Task 8).
const LIST_ORG_DOC_TYPES = defineSql("parties", "list_org_document_types_for_registration", "SELECT code, name, has_expiry, active FROM pty_organization_document_type ORDER BY sort_order, code");
export async function listOrgDocumentTypes(db: D1Database): Promise<{ code: string; name: string; has_expiry: number; active: number }[]> {
  return (await db.prepare(LIST_ORG_DOC_TYPES).all<{ code: string; name: string; has_expiry: number; active: number }>()).results;
}
const LIST_LICENSE_CLASSES = defineSql("parties", "list_license_classes", "SELECT code, name, sort_order, active, updated_at FROM pty_license_class ORDER BY sort_order, code");

export async function listPersonDocuments(db: D1Database, partyId: string, onlyCurrent: boolean): Promise<PersonDocRow[]> {
  return (await db.prepare(LIST_PERSON_DOCS).bind(partyId, onlyCurrent ? 1 : 0).all<PersonDocRow>()).results;
}
export interface DocTypeRow { code: string; name: string; has_expiry: number; sort_order: number; active: number; updated_at: string }
export interface LicenseClassRow { code: string; name: string; sort_order: number; active: number; updated_at: string }
export async function listPersonDocumentTypes(db: D1Database): Promise<DocTypeRow[]> {
  return (await db.prepare(LIST_DOC_TYPES).all<DocTypeRow>()).results;
}
export async function listLicenseClasses(db: D1Database): Promise<LicenseClassRow[]> {
  return (await db.prepare(LIST_LICENSE_CLASSES).all<LicenseClassRow>()).results;
}

// Một dòng giấy tờ của hồ sơ ?2 kèm cờ hiện hành — route ghi đọc trước khi quyết (gia hạn chép số của dòng này; sửa sai so với giá trị đang có).
// `document_number` chỉ ở trong máy chủ — KHÔNG bao giờ vào DTO, nhật ký, câu báo lỗi.
export interface PersonDocFull {
  id: string;
  party_id: string;
  document_type_code: string;
  document_number: string | null;
  number_key: string | null;
  license_class_code: string | null;
  issued_date: string | null;
  issued_place: string | null;
  expiry_date: string | null;
  previous_id: string | null;
  voided_at: string | null;
  updated_at: string;
  is_current: number;
  da_xoa: number;
}
const FIND_PERSON_DOC = defineSql(
  "parties",
  "find_person_document",
  `SELECT d.id, d.party_id, d.document_type_code, d.document_number, d.number_key, d.license_class_code, d.issued_date, d.issued_place, d.expiry_date,
          d.previous_id, d.voided_at, d.updated_at, ${HIEN_HANH} AS is_current, d.erased_at IS NOT NULL AS da_xoa
   FROM pty_person_document d WHERE d.id = ?1 AND d.party_id = ?2`,
);
const INSERT_PERSON_DOC = defineSql(
  "parties",
  "insert_person_document",
  `INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, license_class_code, issued_date, issued_place, expiry_date,
     previous_id, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?11, ?12)`,
);
// Sửa sai: MỘT câu tĩnh đặt đủ các trường sửa được (giá trị không đổi ghi lại như cũ) + khoá lạc quan updated_at. Không đổi người, loại, dòng trước (trigger
// *_identity của migration giữ). Dòng đã có dòng gia hạn / đã huỷ bị trigger chặn (lớp CSDL — route đã kiểm "hiện hành" trước, lớp route).
const UPDATE_PERSON_DOC = defineSql(
  "parties",
  "update_person_document",
  `UPDATE pty_person_document SET document_number = ?4, number_key = ?5, license_class_code = ?6, issued_date = ?7, issued_place = ?8, expiry_date = ?9,
     updated_at = ?10, updated_by = ?11
   WHERE id = ?1 AND party_id = ?2 AND updated_at = ?3`,
);
// "Nhập nhầm cả dòng" = huỷ dòng (không xoá — Hiến chương 5.5), cùng khoá lạc quan.
const VOID_PERSON_DOC = defineSql(
  "parties",
  "void_person_document",
  "UPDATE pty_person_document SET voided_at = ?4, updated_at = ?4, updated_by = ?5 WHERE id = ?1 AND party_id = ?2 AND updated_at = ?3",
);

// ADR-0238 Phần 2 (Task 6 — điểm nghẽn N8): vai và giấy tờ của hồ sơ ở Thùng rác để NGUYÊN (khôi phục y nguyên — P2-2), `pty_party.active` không đổi (tiêu chí 7) ⇒ hai câu dưới bỏ
// hồ sơ đó (cả tập, view v_pty_party_trash): danh sách giấy tờ sắp hết hạn và «nhà xe đang hợp tác» không còn nêu bản ghi đã xoá.
// ---- Giấy tờ sắp hết / đã hết hạn của TÀI XẾ (ADR-0040 D1) — nguồn của hàm công bố expiringDriverDocuments (parties/index.ts) cho Vận chuyển ---------------
// ?1 = mã vai tài khoản tài xế công ty, ?4 = mã vai tài khoản tài xế ĐỐI TÁC (ADR-0048 D1), ?2 = hôm nay (giờ VN), ?3 = hạn cuối (hôm nay + ngưỡng).
// "Tài xế" = hồ sơ ĐANG DÙNG, đang mở vai ?1 hoặc ?4 — lọc BÁO CÁO (không phải điều kiện cho phép; câu tra vai nằm trong parties — R-N1-12). Chỉ dòng HIỆN HÀNH
// có ngày hết hạn ≤ ?3 (kể cả đã quá hạn). carrier_names = TÊN các nhà xe người đó đang "thuộc" (luật một nguồn ở view v_pty_carrier_driver), NULL = không
// thuộc nhà xe nào. KHÔNG chọn cột số, nơi cấp, id giấy tờ, liên hệ, MST (bài giay-to-sap-het-han.test.ts khoá văn bản câu này).
const EXPIRING_DRIVER_DOCS = defineSql(
  "parties",
  "expiring_driver_documents",
  `SELECT p.id AS party_id, p.display_name, t.name AS type_name, c.name AS class_name, d.expiry_date,
          (SELECT group_concat(cp.display_name, ', ') FROM v_pty_carrier_driver cd JOIN pty_party cp ON cp.id = cd.carrier_party_id
            WHERE cd.driver_party_id = p.id) AS carrier_names
   FROM pty_person_document d JOIN pty_party p ON p.id = d.party_id JOIN pty_person_document_type t ON t.code = d.document_type_code
     LEFT JOIN pty_license_class c ON c.code = d.license_class_code
   WHERE p.active = 1 AND p.id NOT IN (SELECT x.party_id FROM v_pty_party_trash x) AND d.expiry_date IS NOT NULL AND d.expiry_date <= ?3 AND ${HIEN_HANH}
     AND EXISTS (SELECT 1 FROM pty_party_role r WHERE r.party_id = p.id AND r.role_type_code IN (?1, ?4) AND r.valid_from_date <= ?2
                   AND (r.valid_to_date IS NULL OR r.valid_to_date >= ?2))
   ORDER BY d.expiry_date, p.display_name, t.sort_order, d.id`,
);
export interface ExpiringDocRow { party_id: string; display_name: string; type_name: string; class_name: string | null; expiry_date: string; carrier_names: string | null }
export async function expiringDocumentsOfRoles(db: D1Database, roleCodes: readonly [string, string], today: string, until: string): Promise<ExpiringDocRow[]> {
  return (await db.prepare(EXPIRING_DRIVER_DOCS).bind(roleCodes[0], today, until, roleCodes[1]).all<ExpiringDocRow>()).results;
}

// ---- Nhà xe đang hợp tác (ADR-0048 D1) — nguồn của hàm công bố nhaXeDangHopTac (parties/index.ts) cho Vận chuyển ------------------------------------------
// Hồ sơ đang mở vai Nhà xe (view v_pty_carrier) + tên, loại hồ sơ + số tài xế "thuộc" (view v_pty_carrier_driver — luật một nguồn). Xếp theo khoá sắp
// tên kiểu Việt của v_pty_party_label. KHÔNG liên hệ, MST, tên pháp lý (bài giay-to-sap-het-han.test.ts khoá văn bản câu này).
const CARRIERS = defineSql(
  "parties",
  "carriers",
  `SELECT p.id AS party_id, p.display_name, p.party_kind,
          (SELECT count(*) FROM v_pty_carrier_driver cd WHERE cd.carrier_party_id = p.id) AS driver_count
   FROM v_pty_carrier c JOIN v_pty_party_label p ON p.id = c.party_id
   WHERE p.id NOT IN (SELECT x.party_id FROM v_pty_party_trash x)
   ORDER BY p.sort_key COLLATE NOCASE, p.id`,
);
export interface CarrierRow { party_id: string; display_name: string; party_kind: "PERSON" | "ORGANIZATION"; driver_count: number }
export async function listCarriers(db: D1Database): Promise<CarrierRow[]> {
  return (await db.prepare(CARRIERS).all<CarrierRow>()).results;
}

// ---- Tài xế cho điều phối xe (ADR-0049 D2) — nguồn của hàm công bố taiXeChoDieuPhoi (parties/index.ts) cho Vận chuyển -----------------------------------------
// ?1 = mã vai tài khoản tài xế công ty. "Tài xế" = hồ sơ cá nhân ĐANG DÙNG, và đang mở vai ?1 (tài xế công ty) hoặc có trong view v_pty_carrier_driver (tài
// xế nhà xe — luật một nguồn; kể cả người chưa có tài khoản, kể cả nhà xe cá nhân tự lái). "Đang mở" = `valid_to_date IS NULL` (R-P8, 29/9) — CÙNG cách với
// nguồn sinh quyền tài khoản (v_pty_open_role_group, OPEN_ROLE_CODES_FOR) và v_pty_carrier_driver, KHÔNG theo ngày (EXPIRING_DRIVER_DOCS còn tính theo ngày —
// nợ, nhật ký ADR-0049 N-13). carrier_ids = khoá các nhà xe người đó đang "thuộc" (nối ","), NULL = không thuộc nhà xe nào. Chỉ khoá + tên hiển thị.
const DRIVERS_FOR_DISPATCH = defineSql(
  "parties",
  "tai_xe_cho_dieu_phoi",
  `SELECT p.id AS party_id, p.display_name,
          EXISTS (SELECT 1 FROM pty_party_role r WHERE r.party_id = p.id AND r.role_type_code = ?1 AND r.valid_to_date IS NULL) AS la_cong_ty,
          (SELECT group_concat(cd.carrier_party_id) FROM v_pty_carrier_driver cd WHERE cd.driver_party_id = p.id) AS carrier_ids
   FROM v_pty_party_label p
   WHERE p.party_kind = 'PERSON' AND p.active = 1
     AND (EXISTS (SELECT 1 FROM pty_party_role r WHERE r.party_id = p.id AND r.role_type_code = ?1 AND r.valid_to_date IS NULL)
          OR EXISTS (SELECT 1 FROM v_pty_carrier_driver cd WHERE cd.driver_party_id = p.id))
   ORDER BY p.sort_key COLLATE NOCASE, p.id`,
);
export interface DriverForDispatchRow { party_id: string; display_name: string; la_cong_ty: 0 | 1; carrier_ids: string | null }
export async function driversForDispatch(db: D1Database, internalRole: string): Promise<DriverForDispatchRow[]> {
  return (await db.prepare(DRIVERS_FOR_DISPATCH).bind(internalRole).all<DriverForDispatchRow>()).results;
}
// ?1 = mảng JSON khoá hồ sơ tài xế. Giấy tờ HIỆN HÀNH (mọi loại — điều kiện xuất bến có thể đòi giấy bất kỳ): khoá dòng, mã loại, hạng, ngày hết hạn. KHÔNG
// chọn cột số, khoá số, nơi cấp, ngày cấp (bài tai-xe-dieu-phoi.test.ts khoá văn bản câu này).
const DRIVER_DOCS_FOR_DISPATCH = defineSql(
  "parties",
  "giay_to_tai_xe_cho_dieu_phoi",
  `SELECT d.party_id, d.id AS row_id, d.document_type_code, d.license_class_code, d.expiry_date
   FROM pty_person_document d JOIN pty_person_document_type t ON t.code = d.document_type_code
   WHERE d.party_id IN (SELECT value FROM json_each(?1)) AND ${HIEN_HANH}
   ORDER BY d.party_id, t.sort_order, d.id`,
);
export interface DriverDocForDispatchRow { party_id: string; row_id: string; document_type_code: string; license_class_code: string | null; expiry_date: string | null }
export async function driverDocsForDispatch(db: D1Database, partyIds: readonly string[]): Promise<DriverDocForDispatchRow[]> {
  return (await db.prepare(DRIVER_DOCS_FOR_DISPATCH).bind(JSON.stringify(partyIds)).all<DriverDocForDispatchRow>()).results;
}

// ---- Danh mục loại giấy tờ của người + hạng GPLX (Quản trị sửa — khuôn loc_location: dấu vết, active, khoá lạc quan; khoá chính là mã, Ruling R7) --------
const INSERT_DOC_TYPE = defineSql(
  "parties",
  "insert_person_document_type",
  `INSERT INTO pty_person_document_type (code, name, has_expiry, sort_order, active, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, 1, ?5, ?6, ?5, ?6)`,
);
// Mã không đổi được sau khi tạo (khoá chính; câu UPDATE không đặt `code`).
const UPDATE_DOC_TYPE = defineSql(
  "parties",
  "update_person_document_type",
  "UPDATE pty_person_document_type SET name = ?2, has_expiry = ?3, sort_order = ?4, active = ?5, updated_at = ?6, updated_by = ?7 WHERE code = ?1 AND updated_at = ?8",
);
const FIND_DOC_TYPE = defineSql("parties", "find_person_document_type", "SELECT code, name, has_expiry, sort_order, active, updated_at FROM pty_person_document_type WHERE code = ?1");
const INSERT_LICENSE_CLASS = defineSql(
  "parties",
  "insert_license_class",
  `INSERT INTO pty_license_class (code, name, sort_order, active, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, 1, ?4, ?5, ?4, ?5)`,
);
const UPDATE_LICENSE_CLASS = defineSql(
  "parties",
  "update_license_class",
  "UPDATE pty_license_class SET name = ?2, sort_order = ?3, active = ?4, updated_at = ?5, updated_by = ?6 WHERE code = ?1 AND updated_at = ?7",
);
const FIND_LICENSE_CLASS = defineSql("parties", "find_license_class", "SELECT code, name, sort_order, active, updated_at FROM pty_license_class WHERE code = ?1");

export const findPersonDocumentType = (db: D1Database, code: string): Promise<DocTypeRow | null> => db.prepare(FIND_DOC_TYPE).bind(code).first<DocTypeRow>();
export const findLicenseClass = (db: D1Database, code: string): Promise<LicenseClassRow | null> => db.prepare(FIND_LICENSE_CLASS).bind(code).first<LicenseClassRow>();
export const insertPersonDocTypeStatement = (db: D1Database, t: { code: string; name: string; hasExpiry: boolean; sortOrder: number }, actorId: string, at: string): D1PreparedStatement =>
  db.prepare(INSERT_DOC_TYPE).bind(t.code, t.name, t.hasExpiry ? 1 : 0, t.sortOrder, at, actorId);
export const updatePersonDocTypeStatement = (
  db: D1Database, code: string, t: { name: string; hasExpiry: boolean; sortOrder: number; active: boolean; expectedUpdatedAt: string }, actorId: string, at: string,
): D1PreparedStatement => db.prepare(UPDATE_DOC_TYPE).bind(code, t.name, t.hasExpiry ? 1 : 0, t.sortOrder, t.active ? 1 : 0, at, actorId, t.expectedUpdatedAt);
export const insertLicenseClassStatement = (db: D1Database, c: { code: string; name: string; sortOrder: number }, actorId: string, at: string): D1PreparedStatement =>
  db.prepare(INSERT_LICENSE_CLASS).bind(c.code, c.name, c.sortOrder, at, actorId);
export const updateLicenseClassStatement = (
  db: D1Database, code: string, c: { name: string; sortOrder: number; active: boolean; expectedUpdatedAt: string }, actorId: string, at: string,
): D1PreparedStatement => db.prepare(UPDATE_LICENSE_CLASS).bind(code, c.name, c.sortOrder, c.active ? 1 : 0, at, actorId, c.expectedUpdatedAt);

// "Xem đủ số" (ô party.document.reveal): số đầy đủ + tên loại của MỘT dòng thuộc hồ sơ ?2 — câu DUY NHẤT mà kết quả rời máy chủ có số đầy đủ.
const FIND_PERSON_DOC_NUMBER = defineSql(
  "parties",
  "find_person_document_number",
  `SELECT d.document_number, t.name AS type_name, d.erased_at IS NOT NULL AS da_xoa FROM pty_person_document d JOIN pty_person_document_type t ON t.code = d.document_type_code
   WHERE d.id = ?1 AND d.party_id = ?2`,
);
export function findPersonDocumentNumber(db: D1Database, docId: string, partyId: string): Promise<{ document_number: string | null; type_name: string; da_xoa: number } | null> {
  return db.prepare(FIND_PERSON_DOC_NUMBER).bind(docId, partyId).first<{ document_number: string | null; type_name: string; da_xoa: number }>();
}

export function findPersonDocument(db: D1Database, docId: string, partyId: string): Promise<PersonDocFull | null> {
  return db.prepare(FIND_PERSON_DOC).bind(docId, partyId).first<PersonDocFull>();
}
/** Giá trị của một dòng giấy tờ (đã kiểm ở luật thuần giay-to.ts). */
export interface PersonDocValues {
  typeCode: string;
  number: string | null;
  numberKey: string | null;
  classCode: string | null;
  issuedDate: string | null;
  issuedPlace: string | null;
  expiryDate: string | null;
}
export const insertPersonDocStatement = (db: D1Database, id: string, partyId: string, v: PersonDocValues, previousId: string | null, actorId: string, at: string): D1PreparedStatement =>
  db.prepare(INSERT_PERSON_DOC).bind(id, partyId, v.typeCode, v.number, v.numberKey, v.classCode, v.issuedDate, v.issuedPlace, v.expiryDate, previousId, at, actorId);
export const updatePersonDocStatement = (db: D1Database, id: string, partyId: string, expectedUpdatedAt: string, v: PersonDocValues, actorId: string, at: string): D1PreparedStatement =>
  db.prepare(UPDATE_PERSON_DOC).bind(id, partyId, expectedUpdatedAt, v.number, v.numberKey, v.classCode, v.issuedDate, v.issuedPlace, v.expiryDate, at, actorId);
export const voidPersonDocStatement = (db: D1Database, id: string, partyId: string, expectedUpdatedAt: string, actorId: string, at: string): D1PreparedStatement =>
  db.prepare(VOID_PERSON_DOC).bind(id, partyId, expectedUpdatedAt, at, actorId);

// ---- Gộp hồ sơ cá nhân (ADR-0068) -----------------------------------------------------------------------------------------------------------------------
// Lính gác TRẠNG THÁI (kế hoạch R1): hai hồ sơ còn đang dùng và chưa gộp. parties là module nghiêm, không đọc audit_log nên KHÔNG dùng wonGuard; lô thua cuộc
// đua (hồ sơ phụ đã bị lật ở lô khác) → mọi câu thành không-làm-gì, câu lật changes = 0 — TRỪ câu chép giấy tờ (GOP_CHEP_GIAY_TO): lô thua có giấy tờ cần
// chép thì HỎNG CẢ LÔ (không đổi gì) thay vì changes = 0. Ngoài ra MỌI lệch giữa lúc tính kế hoạch và lúc ghi (giấy tờ A đổi, B vừa có giấy tờ cùng loại,
// A còn dòng mở) cũng HỎNG CẢ LÔ (xem GOP_CHEP_GIAY_TO, GOP_LAT). Route: lỗi lô = đọc lại A rồi báo. Đoạn chữ tĩnh (không nhận đầu vào).
const LINH_GAC = (a: string, b: string): string => `(SELECT count(*) FROM pty_party g WHERE g.id IN (${a}, ${b}) AND g.active = 1 AND g.merged_into_id IS NULL) = 2`;

// ?1 id liên hệ, ?2 hồ sơ phụ, ?3 ngày đóng (hôm nay VN), ?4 lúc, ?5 người, ?6 hồ sơ chính
const GOP_DONG_LIEN_HE = defineSql(
  "parties",
  "gop_dong_lien_he",
  `UPDATE pty_contact_point SET valid_to_date = ?3, updated_at = ?4, updated_by = ?5
   WHERE id = ?1 AND party_id = ?2 AND (valid_to_date IS NULL OR valid_to_date > ?3) AND ?3 >= valid_from_date AND ${LINH_GAC("?2", "?6")}`,
);
// ?1 id mới, ?2 hồ sơ chính, ?3 loại, ?4 giá trị, ?5 chuẩn hoá, ?6 ghi chú, ?7 chính, ?8 từ ngày, ?9 lúc, ?10 người, ?11 hồ sơ phụ
const GOP_MO_LIEN_HE = defineSql(
  "parties",
  "gop_mo_lien_he",
  `INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, label, is_primary, valid_from_date, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?9, ?10 WHERE ${LINH_GAC("?11", "?2")}`,
);
// ?1 id vai, ?2 hồ sơ phụ, ?3 ngày đóng, ?4 lúc, ?5 người, ?6 hồ sơ chính
const GOP_DONG_VAI = defineSql(
  "parties",
  "gop_dong_vai",
  `UPDATE pty_party_role SET valid_to_date = ?3, updated_at = ?4, updated_by = ?5
   WHERE id = ?1 AND party_id = ?2 AND (valid_to_date IS NULL OR valid_to_date > ?3) AND ?3 >= valid_from_date AND ${LINH_GAC("?2", "?6")}`,
);
// ?1 id mới, ?2 hồ sơ chính, ?3 mã vai, ?4 nơi, ?5 từ ngày, ?6 đến ngày, ?7 lúc, ?8 người, ?9 hồ sơ phụ
const GOP_MO_VAI = defineSql(
  "parties",
  "gop_mo_vai",
  `INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?7, ?8 WHERE ${LINH_GAC("?9", "?2")}`,
);
// ?1 id quan hệ, ?2 hồ sơ phụ, ?3 ngày đóng, ?4 lúc, ?5 người, ?6 hồ sơ chính
const GOP_DONG_QUAN_HE = defineSql(
  "parties",
  "gop_dong_quan_he",
  `UPDATE pty_party_relationship SET valid_to_date = ?3, updated_at = ?4, updated_by = ?5
   WHERE id = ?1 AND (from_party_id = ?2 OR to_party_id = ?2) AND (valid_to_date IS NULL OR valid_to_date > ?3) AND ?3 >= valid_from_date AND ${LINH_GAC("?2", "?6")}`,
);
// ?1 id mới, ?2 từ, ?3 tới, ?4 loại, ?5 từ ngày, ?6 đến ngày, ?7 lúc, ?8 người, ?9 hồ sơ phụ, ?10 hồ sơ chính
const GOP_MO_QUAN_HE = defineSql(
  "parties",
  "gop_mo_quan_he",
  `INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?7, ?8 WHERE ${LINH_GAC("?9", "?10")}`,
);
// Huỷ một dòng giấy tờ của hồ sơ phụ (khoá lạc quan updated_at đã đọc). ?1 id, ?2 hồ sơ phụ, ?3 mốc đã đọc, ?4 lúc, ?5 người, ?6 hồ sơ chính
const GOP_HUY_GIAY_TO = defineSql(
  "parties",
  "gop_huy_giay_to",
  `UPDATE pty_person_document SET voided_at = ?4, updated_at = ?4, updated_by = ?5
   WHERE id = ?1 AND party_id = ?2 AND updated_at = ?3 AND voided_at IS NULL AND ${LINH_GAC("?2", "?6")}`,
);
// Chép nội dung một dòng hiện hành sang hồ sơ chính (dòng MỚI, không dòng trước). Số CHỈ đi trong câu lệnh — không bao giờ vào DTO, nhật ký, câu lỗi.
// Dạng VALUES một dòng (KHÔNG `INSERT … SELECT … WHERE`): dạng SELECT làm SQLite quét bảng con trỏ tới pty_person_document (vc_trip_departure_check_item
// của van-chuyen) để kiểm khoá ngoại — bài ranh giới ADR-0002 điều 8(b) chặn. Lính gác nằm ở cột party_id (NOT NULL): thua cuộc đua → party_id NULL → lỗi
// NOT NULL (hoặc trigger BEFORE INSERT báo trước) → CẢ LÔ huỷ, không dòng nào đổi. Đừng dùng INSERT OR IGNORE (nuốt cả lỗi duy nhất/CHECK → mất giấy tờ).
// Cùng ô party_id còn hai điều kiện (vòng sửa 1 — mọi lệch giữa lúc tính kế hoạch và lúc ghi HỎNG CẢ LÔ): (a) dòng nguồn ?13 VỪA bị chính lô này huỷ
// (voided_at = mốc lô) — khoá lạc quan của câu huỷ làm 0 dòng khi A sửa giấy tờ trong khe thì không chép bản cũ; (b) B chưa có dòng HIỆN HÀNH cùng loại (Đ4)
// ngoài các dòng chính lô này vừa chép (created_at = mốc lô, created_by = người gộp — A có thể có nhiều chuỗi cùng loại).
// ?1 id mới, ?2 hồ sơ chính, ?3 loại, ?4 số, ?5 khoá số, ?6 hạng, ?7 ngày cấp, ?8 nơi cấp, ?9 hết hạn, ?10 lúc, ?11 người, ?12 hồ sơ phụ, ?13 dòng nguồn
const GOP_CHEP_GIAY_TO = defineSql(
  "parties",
  "gop_chep_giay_to",
  `INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, license_class_code, issued_date, issued_place, expiry_date,
     previous_id, created_at, created_by, updated_at, updated_by)
   VALUES (?1, (SELECT ?2 WHERE ${LINH_GAC("?12", "?2")}
       AND EXISTS (SELECT 1 FROM pty_person_document s WHERE s.id = ?13 AND s.party_id = ?12 AND s.voided_at = ?10)
       AND NOT EXISTS (SELECT 1 FROM pty_person_document d WHERE d.party_id = ?2 AND d.document_type_code = ?3 AND NOT (d.created_at = ?10 AND d.created_by IS ?11)
                         AND ${HIEN_HANH})),
     ?3, ?4, ?5, ?6, ?7, ?8, ?9, NULL, ?10, ?11, ?10, ?11)`,
);
// Câu LẬT hồ sơ phụ — đứng SAU mọi câu chuyển và câu đổi người đặt đơn, NGAY TRƯỚC hai dòng nhật ký `changes() > 0`. ?1 phụ, ?2 chính, ?3 lúc, ?4 người,
// ?5 hôm nay. Vòng sửa 1 (Đ3): A còn liên hệ / công việc / quan hệ MỞ (valid_to_date NULL hoặc > hôm nay — câu đóng gặp 0 dòng, hoặc dòng thêm trong khe) →
// merged_into_id NULL cùng merged_at khác NULL → trigger party_merge_target (0056) ABORT → CẢ LÔ huỷ. Lính gác trạng thái sai → 0 dòng (lô thua), không lỗi.
const GOP_LAT = defineSql(
  "parties",
  "gop_lat",
  `UPDATE pty_party SET active = 0,
     merged_into_id = (SELECT ?2 WHERE NOT EXISTS (SELECT 1 FROM pty_contact_point c WHERE c.party_id = ?1 AND (c.valid_to_date IS NULL OR c.valid_to_date > ?5))
       AND NOT EXISTS (SELECT 1 FROM pty_party_role r WHERE r.party_id = ?1 AND (r.valid_to_date IS NULL OR r.valid_to_date > ?5))
       AND NOT EXISTS (SELECT 1 FROM pty_party_relationship x WHERE (x.from_party_id = ?1 OR x.to_party_id = ?1) AND (x.valid_to_date IS NULL OR x.valid_to_date > ?5))),
     merged_at = ?3, updated_at = ?3, updated_by = ?4
   WHERE id = ?1 AND ${LINH_GAC("?1", "?2")}`,
);

export interface GopDocRow extends PersonDocFull { type_name: string; class_name: string | null }
// MỌI dòng giấy tờ của hồ sơ (kể cả số — CHỈ để chép trong lô gộp; không bao giờ ra DTO). Thứ tự tạo.
const DOCS_FOR_MERGE = defineSql(
  "parties",
  "docs_for_merge",
  `SELECT d.id, d.party_id, d.document_type_code, t.name AS type_name, c.name AS class_name, d.document_number, d.number_key, d.license_class_code, d.issued_date,
          d.issued_place, d.expiry_date, d.previous_id, d.voided_at, d.updated_at, ${HIEN_HANH} AS is_current
   FROM pty_person_document d JOIN pty_person_document_type t ON t.code = d.document_type_code LEFT JOIN pty_license_class c ON c.code = d.license_class_code
   WHERE d.party_id = ?1 ORDER BY d.created_at, d.id`,
);
const MERGED_FROM = defineSql("parties", "merged_from", "SELECT id, display_name, merged_at FROM pty_party WHERE merged_into_id = ?1 ORDER BY merged_at, id");
// ADR-0139: SĐT liên hệ CHÍNH đang mở của một tập hồ sơ (mảng JSON ?1) — không SĐT đăng nhập (bảng staff), không số phụ.
const SDT_CHINH_CUA_HO_SO = defineSql(
  "parties",
  "sdt_chinh_cua_ho_so",
  `SELECT c.party_id, c.value FROM pty_contact_point c
   WHERE c.party_id IN (SELECT value FROM json_each(?1)) AND c.contact_kind_code = 'PHONE' AND c.is_primary = 1 AND c.valid_to_date IS NULL`,
);
export async function sdtChinhCuaHoSo(db: D1Database, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  return new Map((await db.prepare(SDT_CHINH_CUA_HO_SO).bind(JSON.stringify(ids)).all<{ party_id: string; value: string }>()).results.map((r) => [r.party_id, r.value]));
}
// Hồ sơ nghi trùng (Đ8) + hồ sơ khớp khi tạo tài khoản (Đ9): hồ sơ cá nhân đang dùng, chưa gộp; SĐT liên hệ đang mở của chúng.
// ADR-0238 Phần 2 (Task 5 vòng 2 — N3): hai câu so khớp (gợi ý khi tạo tài khoản, cặp nghi trùng, gợi ý của phiếu đăng ký) bỏ hồ sơ ở Thùng rác (cả tập — v_pty_party_trash). `pty_party.active`
// thô KHÔNG phản ánh Thùng rác (hồ sơ không bị sửa dòng nào — tiêu chí 7). Đây là GỢI Ý, không phải luật duy nhất (ruling 18: luật duy nhất vẫn đếm bản ghi đã xoá).
const PERSONS_FOR_MATCH = defineSql("parties", "persons_for_match", "SELECT id, display_name FROM pty_party WHERE party_kind = 'PERSON' AND active = 1 AND merged_into_id IS NULL AND NOT EXISTS (SELECT 1 FROM pty_erasure_request r WHERE r.party_id = pty_party.id AND r.status = 'DA_THUC_HIEN') AND id NOT IN (SELECT x.party_id FROM v_pty_party_trash x)"); // hồ sơ đã xoá dữ liệu mang tên dấu giữ chỗ chung, không đưa vào so khớp trùng (vòng sửa 1, m-4)
const OPEN_PERSON_PHONES = defineSql(
  "parties",
  "open_person_phones",
  `SELECT c.party_id, c.value_normalized FROM pty_contact_point c JOIN pty_party p ON p.id = c.party_id
   WHERE c.contact_kind_code = 'PHONE' AND c.valid_to_date IS NULL AND p.party_kind = 'PERSON' AND p.active = 1 AND p.merged_into_id IS NULL
     AND p.id NOT IN (SELECT x.party_id FROM v_pty_party_trash x)`,
);
// ?1 hôm nay, ?2 mảng JSON id hồ sơ — dòng danh sách (tên, SĐT chính, công việc hôm nay) cho các id đã biết.
const LIST_BY_IDS = defineSql("parties", "list_by_ids", `${LIST_SELECT} WHERE p.id IN (SELECT value FROM json_each(?2)) ORDER BY p.sort_key COLLATE NOCASE, p.id`);

export async function docsForMerge(db: D1Database, partyId: string): Promise<GopDocRow[]> {
  return (await db.prepare(DOCS_FOR_MERGE).bind(partyId).all<GopDocRow>()).results;
}
export async function mergedFromOf(db: D1Database, partyId: string): Promise<{ id: string; display_name: string; merged_at: string }[]> {
  return (await db.prepare(MERGED_FROM).bind(partyId).all<{ id: string; display_name: string; merged_at: string }>()).results;
}
export async function personsForMatch(db: D1Database): Promise<{ id: string; display_name: string }[]> {
  return (await db.prepare(PERSONS_FOR_MATCH).all<{ id: string; display_name: string }>()).results;
}
export async function openPersonPhones(db: D1Database): Promise<{ party_id: string; value_normalized: string }[]> {
  return (await db.prepare(OPEN_PERSON_PHONES).all<{ party_id: string; value_normalized: string }>()).results;
}
export async function listPartiesByIds(db: D1Database, ids: readonly string[], today: string): Promise<PartyListRow[]> {
  if (ids.length === 0) return [];
  return (await db.prepare(LIST_BY_IDS).bind(today, JSON.stringify(ids)).all<PartyListRow>()).results;
}

type Nguoi = { a: string; b: string; at: string; actorId: string };
export const gopDongLienHeStatement = (db: D1Database, v: Nguoi & { id: string; homNay: string }): D1PreparedStatement =>
  db.prepare(GOP_DONG_LIEN_HE).bind(v.id, v.a, v.homNay, v.at, v.actorId, v.b);
export const gopMoLienHeStatement = (
  db: D1Database, v: Nguoi & { kind: string; value: string; valueNormalized: string; label: string | null; isPrimary: boolean; from: string },
): D1PreparedStatement => db.prepare(GOP_MO_LIEN_HE).bind(crypto.randomUUID(), v.b, v.kind, v.value, v.valueNormalized, v.label, v.isPrimary ? 1 : 0, v.from, v.at, v.actorId, v.a);
export const gopDongVaiStatement = (db: D1Database, v: Nguoi & { id: string; homNay: string }): D1PreparedStatement =>
  db.prepare(GOP_DONG_VAI).bind(v.id, v.a, v.homNay, v.at, v.actorId, v.b);
export const gopMoVaiStatement = (db: D1Database, v: Nguoi & { code: string; locationId: string | null; from: string; to: string | null }): D1PreparedStatement =>
  db.prepare(GOP_MO_VAI).bind(crypto.randomUUID(), v.b, v.code, v.locationId, v.from, v.to, v.at, v.actorId, v.a);
export const gopDongQuanHeStatement = (db: D1Database, v: Nguoi & { id: string; homNay: string }): D1PreparedStatement =>
  db.prepare(GOP_DONG_QUAN_HE).bind(v.id, v.a, v.homNay, v.at, v.actorId, v.b);
export const gopMoQuanHeStatement = (db: D1Database, v: Nguoi & { fromId: string; toId: string; typeCode: string; from: string; to: string | null }): D1PreparedStatement =>
  db.prepare(GOP_MO_QUAN_HE).bind(crypto.randomUUID(), v.fromId, v.toId, v.typeCode, v.from, v.to, v.at, v.actorId, v.a, v.b);
export const gopHuyGiayToStatement = (db: D1Database, v: Nguoi & { id: string; expectedUpdatedAt: string }): D1PreparedStatement =>
  db.prepare(GOP_HUY_GIAY_TO).bind(v.id, v.a, v.expectedUpdatedAt, v.at, v.actorId, v.b);
export const gopChepGiayToStatement = (db: D1Database, v: Nguoi & { du: GopDocRow; id: string }): D1PreparedStatement =>
  db.prepare(GOP_CHEP_GIAY_TO).bind(
    v.id, v.b, v.du.document_type_code, v.du.document_number, v.du.number_key, v.du.license_class_code, v.du.issued_date, v.du.issued_place, v.du.expiry_date,
    v.at, v.actorId, v.a, v.du.id,
  );
export const gopLatStatement = (db: D1Database, v: Nguoi & { homNay: string }): D1PreparedStatement => db.prepare(GOP_LAT).bind(v.a, v.b, v.at, v.actorId, v.homNay);

// ---- Gộp hồ sơ mang ảnh (ADR-0068 Đ1 bước 4 + ADR-0123; ruling R15 kế hoạch 2026-10-16-goi-2-h2-kho-tep) ----
// Thêm dòng nối tệp → dòng giấy tờ MỚI vừa chép sang hồ sơ chính; dòng nối cũ (sang dòng đã huỷ của hồ sơ phụ) giữ nguyên — bảng chỉ-thêm.
// Dạng VALUES, lính gác ở cột target_id (NOT NULL) như GOP_CHEP_GIAY_TO: (a) dòng nối cũ tệp ?1 → dòng nguồn ?2 CÓ THẬT; (b) dòng mới ?3 thuộc hồ sơ chính ?4
// và do CHÍNH lô này tạo (created_at = mốc lô ?5). Sai một điều ⇒ target_id NULL ⇒ CẢ LÔ huỷ. Câu đứng SAU câu lật: trigger pty_attachment_link_target_ins
// chỉ nhận dòng giấy tờ của hồ sơ mà hồ sơ của tệp ĐÃ gộp vào.
// ?1 tệp, ?2 dòng giấy tờ nguồn, ?3 dòng giấy tờ mới, ?4 hồ sơ chính, ?5 lúc, ?6 người
const GOP_NOI_TEP = defineSql(
  "parties",
  "gop_noi_tep",
  `INSERT INTO pty_attachment_link (attachment_id, target_kind, target_id, created_at, created_by, updated_at, updated_by)
   VALUES (?1, 'PERSON_DOCUMENT',
     (SELECT ?3 WHERE EXISTS (SELECT 1 FROM pty_attachment_link l WHERE l.attachment_id = ?1 AND l.target_kind = 'PERSON_DOCUMENT' AND l.target_id = ?2)
        AND EXISTS (SELECT 1 FROM pty_person_document d WHERE d.id = ?3 AND d.party_id = ?4 AND d.created_at = ?5)),
     ?5, ?6, ?5, ?6)`,
);
// Ảnh còn hiệu lực (đã lưu, chưa quyết xoá) của các dòng giấy tờ ?1 (mảng JSON mã dòng) — route gộp đọc trước khi dựng lô.
const TEP_CUA_GIAY_TO = defineSql(
  "parties",
  "attachments_of_person_documents",
  `SELECT l.target_id AS doc_id, a.id AS tep_id FROM pty_attachment_link l JOIN pty_attachment a ON a.id = l.attachment_id
   WHERE l.target_kind = 'PERSON_DOCUMENT' AND l.target_id IN (SELECT value FROM json_each(?1)) AND a.stored_at IS NOT NULL AND a.purged_at IS NULL
   ORDER BY a.created_at, a.id`,
);
export const gopNoiTepStatement = (db: D1Database, v: { tepId: string; docCu: string; docMoi: string; b: string; at: string; actorId: string }): D1PreparedStatement =>
  db.prepare(GOP_NOI_TEP).bind(v.tepId, v.docCu, v.docMoi, v.b, v.at, v.actorId);
export async function tepCuaGiayTo(db: D1Database, docIds: readonly string[]): Promise<Map<string, string[]>> {
  const m = new Map<string, string[]>();
  if (docIds.length === 0) return m;
  const rows = (await db.prepare(TEP_CUA_GIAY_TO).bind(JSON.stringify(docIds)).all<{ doc_id: string; tep_id: string }>()).results;
  for (const r of rows) m.set(r.doc_id, [...(m.get(r.doc_id) ?? []), r.tep_id]);
  return m;
}

// ---- Tài khoản nhận tiền của công ty chủ (ADR-0108 đ2; migration 0087) — số tài khoản chỉ đi ra route có ô company.legal.write và hàm công bố cho QR. ----
export interface BankRow {
  code: string;
  bin: string;
  short_name: string;
  name: string;
}
const BANKS_ACTIVE = defineSql("parties", "banks_active", "SELECT code, bin, short_name, name FROM pty_bank WHERE active = 1 ORDER BY sort_order, short_name");
export async function activeBanks(db: D1Database): Promise<BankRow[]> {
  return (await db.prepare(BANKS_ACTIVE).all<BankRow>()).results;
}
const BANK_ACTIVE_BY_CODE = defineSql("parties", "bank_active_by_code", "SELECT code FROM pty_bank WHERE code = ?1 AND active = 1");
export async function bankActive(db: D1Database, code: string): Promise<boolean> {
  return (await db.prepare(BANK_ACTIVE_BY_CODE).bind(code).first()) !== null;
}
export interface BankAccountRow {
  id: string;
  bank_code: string;
  bank_short_name: string;
  account_number: string;
  account_name: string;
  valid_from: string;
}
const BANK_ACCOUNT_OPEN_OF = defineSql(
  "parties",
  "bank_account_open_of",
  `SELECT a.id, a.bank_code, b.short_name AS bank_short_name, a.account_number, a.account_name, a.valid_from
   FROM pty_bank_account a JOIN pty_bank b ON b.code = a.bank_code WHERE a.party_id = ?1 AND a.valid_to IS NULL`,
);
export async function bankAccountOpenOf(db: D1Database, partyId: string): Promise<BankAccountRow | null> {
  return db.prepare(BANK_ACCOUNT_OPEN_OF).bind(partyId).first<BankAccountRow>();
}
export interface OwnerBankAccountRow {
  cong_ty: string;
  bank_short_name: string;
  bin: string;
  account_number: string;
  account_name: string;
}
/** Tài khoản mở của hồ sơ ĐANG giữ vai ?1 ("Công ty chủ"). LIMIT 2: nơi gọi coi "không đúng một dòng" là chưa cài. */
const OWNER_BANK_ACCOUNT = defineSql(
  "parties",
  "owner_bank_account",
  `SELECT COALESCE(o.legal_name, p.display_name) AS cong_ty, b.short_name AS bank_short_name, b.bin, a.account_number, a.account_name
   FROM pty_party_role r JOIN pty_party p ON p.id = r.party_id LEFT JOIN pty_organization o ON o.party_id = p.id
   JOIN pty_bank_account a ON a.party_id = p.id AND a.valid_to IS NULL JOIN pty_bank b ON b.code = a.bank_code
   WHERE r.role_type_code = ?1 AND r.valid_to_date IS NULL LIMIT 2`,
);
export async function ownerBankAccountRows(db: D1Database, roleCode: string): Promise<OwnerBankAccountRow[]> {
  return (await db.prepare(OWNER_BANK_ACCOUNT).bind(roleCode).all<OwnerBankAccountRow>()).results;
}
const BANK_ACCOUNT_CLOSE = defineSql(
  "parties",
  "bank_account_close",
  "UPDATE pty_bank_account SET valid_to = ?3, updated_at = ?3, updated_by = ?4 WHERE id = ?1 AND party_id = ?2 AND valid_to IS NULL",
);
export const bankAccountCloseStatement = (db: D1Database, v: { id: string; partyId: string; at: string; by: string }) =>
  db.prepare(BANK_ACCOUNT_CLOSE).bind(v.id, v.partyId, v.at, v.by);
/** Mở dòng mới — lính gác: hồ sơ không còn dòng mở (câu đóng của CHÍNH lô đã chạy trước). Không áp ⇒ changes = 0 ⇒ route trả 409 stale. */
const BANK_ACCOUNT_INSERT = defineSql(
  "parties",
  "bank_account_insert",
  `INSERT INTO pty_bank_account (id, party_id, bank_code, account_number, account_name, valid_from, valid_to, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, NULL, ?6, ?7, ?6, ?7 WHERE NOT EXISTS (SELECT 1 FROM pty_bank_account WHERE party_id = ?2 AND valid_to IS NULL)`,
);
export const bankAccountInsertStatement = (
  db: D1Database,
  v: { id: string; partyId: string; bankCode: string; accountNumber: string; accountName: string; at: string; by: string },
) => db.prepare(BANK_ACCOUNT_INSERT).bind(v.id, v.partyId, v.bankCode, v.accountNumber, v.accountName, v.at, v.by);

// ---- Kho tệp hồ sơ (ADR-0123; migration 0104; lát H-2 Gói 2) — storage_key và content_hash là N3: CHỈ đi trong câu lệnh, KHÔNG BAO GIỜ ra DTO, nhật ký,
// câu lỗi. Tải lên ghi D1 TRƯỚC (dòng tệp + dòng nối, stored_at rỗng) rồi mới đặt R2, rồi mark_attachment_stored (ruling Q2 kế hoạch 2026-10-16-goi-2-h2-kho-tep).
export interface TepRow { id: string; content_kind: LoaiTep; byte_size: number; stored_at: string }
export interface TepTaiRow { id: string; storage_key: string; content_kind: LoaiTep; type_name: string }
const INSERT_TEP = defineSql(
  "parties",
  "insert_attachment",
  `INSERT INTO pty_attachment (id, party_id, storage_key, content_kind, byte_size, content_hash, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?7, ?8)`,
);
const INSERT_TEP_LINK = defineSql(
  "parties",
  "insert_attachment_link",
  "INSERT INTO pty_attachment_link (attachment_id, target_kind, target_id, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?4, ?5, ?4, ?5)",
);
const MARK_TEP_STORED = defineSql(
  "parties",
  "mark_attachment_stored",
  "UPDATE pty_attachment SET stored_at = ?2, updated_at = ?2 WHERE id = ?1 AND stored_at IS NULL AND purged_at IS NULL",
);
// Chỉ tệp ĐÃ LƯU, CHƯA quyết xoá, nối tới dòng giấy tờ ?2 của ĐÚNG hồ sơ ?1 (đường dẫn mang cả hai — không tin một mình mã tệp).
const LIST_TEP_CUA_GIAY_TO = defineSql(
  "parties",
  "list_attachments_of_person_document",
  `SELECT a.id, a.content_kind, a.byte_size, a.stored_at FROM pty_attachment a
   JOIN pty_attachment_link l ON l.attachment_id = a.id AND l.target_kind = 'PERSON_DOCUMENT' AND l.target_id = ?2
   JOIN pty_person_document d ON d.id = l.target_id AND d.party_id = ?1
   WHERE a.stored_at IS NOT NULL AND a.purged_at IS NULL ORDER BY a.stored_at, a.id`,
);
const FIND_TEP_DE_TAI = defineSql(
  "parties",
  "find_attachment_for_download",
  `SELECT a.id, a.storage_key, a.content_kind, t.name AS type_name FROM pty_attachment a
   JOIN pty_attachment_link l ON l.attachment_id = a.id AND l.target_kind = 'PERSON_DOCUMENT' AND l.target_id = ?2
   JOIN pty_person_document d ON d.id = l.target_id AND d.party_id = ?1
   JOIN pty_person_document_type t ON t.code = d.document_type_code
   WHERE a.id = ?3 AND a.stored_at IS NOT NULL AND a.purged_at IS NULL`,
);
// Quyết xoá (ADR-0123 đ6, ADR-0126 đ3): purged_at + mã lý do + băm về rỗng, MỘT lần (trigger một chiều). ?5 = điều kiện thêm cho tệp tải dở dang (Task 5):
// NULL = không điều kiện; có giá trị = chỉ khi stored_at còn rỗng và created_at < ?5 (tệp đã lưu xong trong khe thì KHÔNG bị quyết xoá).
const PURGE_TEP = defineSql(
  "parties",
  "purge_attachment",
  `UPDATE pty_attachment SET purged_at = ?2, purge_reason = ?3, content_hash = NULL, updated_at = ?2, updated_by = ?4
   WHERE id = ?1 AND purged_at IS NULL AND (?5 IS NULL OR (stored_at IS NULL AND created_at < ?5))`,
);
const MARK_TEP_R2_DELETED = defineSql(
  "parties",
  "mark_attachment_r2_deleted",
  "UPDATE pty_attachment SET r2_deleted_at = ?2, updated_at = ?2 WHERE id = ?1 AND purged_at IS NOT NULL AND r2_deleted_at IS NULL",
);

export const insertTepStatement = (
  db: D1Database, v: { id: string; partyId: string; key: string; loai: LoaiTep; kichThuoc: number; bam: string; at: string; actorId: string },
): D1PreparedStatement => db.prepare(INSERT_TEP).bind(v.id, v.partyId, v.key, v.loai, v.kichThuoc, v.bam, v.at, v.actorId);
export const insertTepLinkStatement = (
  db: D1Database, v: { tepId: string; kind: "PERSON_DOCUMENT" | "ORG_DOCUMENT"; targetId: string; at: string; actorId: string },
): D1PreparedStatement => db.prepare(INSERT_TEP_LINK).bind(v.tepId, v.kind, v.targetId, v.at, v.actorId);
export async function markTepStored(db: D1Database, id: string, at: string): Promise<number> {
  return (await db.prepare(MARK_TEP_STORED).bind(id, at).run()).meta.changes ?? 0;
}
export async function listTepCuaGiayTo(db: D1Database, partyId: string, docId: string): Promise<TepRow[]> {
  return (await db.prepare(LIST_TEP_CUA_GIAY_TO).bind(partyId, docId).all<TepRow>()).results;
}
export function findTepDeTai(db: D1Database, partyId: string, docId: string, tepId: string): Promise<TepTaiRow | null> {
  return db.prepare(FIND_TEP_DE_TAI).bind(partyId, docId, tepId).first<TepTaiRow>();
}
export const datChoXoaTepStatement = (db: D1Database, v: { id: string; lyDo: string; at: string; actorId: string; doDangTruoc?: string }): D1PreparedStatement =>
  db.prepare(PURGE_TEP).bind(v.id, v.at, v.lyDo, v.actorId, v.doDangTruoc ?? null);
export async function markTepR2Deleted(db: D1Database, id: string, at: string): Promise<number> {
  return (await db.prepare(MARK_TEP_R2_DELETED).bind(id, at).run()).meta.changes ?? 0;
}
export interface TepCanXoaRow { id: string; party_id: string; storage_key: string; purged_at: string | null; purge_reason: string | null; created_at: string }
/** Trần một lượt của hàng "chờ xoá" (ruling R16): cũ trước; câu đọc lấy thêm MỘT dòng để biết "còn nữa". */
export const TEP_CHO_XOA_MOT_LUOT = 50;
// Hàng "chờ xoá" (5.16): đã quyết xoá mà kho chưa xoá xong, HOẶC tải dở dang (chưa lưu, chưa quyết xoá) tạo trước ?1. Tối đa 50 dòng (+1 để biết còn nữa), cũ
// trước (ruling R16). storage_key chỉ để lệnh chạy lại xoá kho — route KHÔNG đưa ra DTO.
const LIST_TEP_CHO_XOA = defineSql(
  "parties",
  "list_attachments_pending_purge",
  `SELECT id, party_id, storage_key, purged_at, purge_reason, created_at FROM pty_attachment
   WHERE r2_deleted_at IS NULL AND (purged_at IS NOT NULL OR (stored_at IS NULL AND created_at < ?1))
   ORDER BY created_at, id LIMIT 51`,
);
/** Tối đa `TEP_CHO_XOA_MOT_LUOT` dòng cũ nhất; `conNua` = còn dòng sau lượt này. */
export async function listTepChoXoa(db: D1Database, doDangTruoc: string): Promise<{ ds: TepCanXoaRow[]; conNua: boolean }> {
  const r = (await db.prepare(LIST_TEP_CHO_XOA).bind(doDangTruoc).all<TepCanXoaRow>()).results;
  return { ds: r.slice(0, TEP_CHO_XOA_MOT_LUOT), conNua: r.length > TEP_CHO_XOA_MOT_LUOT };
}

// ---- Chính sách riêng tư + đồng ý + phiếu tự khai (ADR-0124, ADR-0126 đ1; lát H-3 Gói 2) ---------------------------------------------------------------
// Câu đọc phiếu KHÔNG chọn document_number (số đủ không bao giờ rời CSDL qua đường "của tôi"). Mọi câu chạm pty_self_submission chỉ dùng trong route /api/parties/cua-toi*
// (rào src/tu-khai-khong-len-nhan.test.ts — Hiến chương 5.23).
export interface PolicyRow { id: string; version: number; purposes: string; body: string; valid_from_at: string; erasure_days: number | null; session_retention_days: number | null; photo_retention_years: number | null }
export interface PhieuRow {
  id: string; subject_kind: string; status: string; policy_id: string; birth_date: string | null; address_value: string | null; document_type_code: string | null;
  type_name: string | null; number_key: string | null; license_class_code: string | null; class_name: string | null; issued_date: string | null;
  issued_place: string | null; expiry_date: string | null; created_at: string; decided_at: string | null; da_xoa: number;
}
const CURRENT_POLICY = defineSql("parties", "current_privacy_policy",
  "SELECT id, version, purposes, body, valid_from_at, erasure_days, session_retention_days, photo_retention_years FROM pty_privacy_policy WHERE valid_from_at <= ?1 ORDER BY version DESC LIMIT 1");
const MAX_POLICY_VERSION = defineSql("parties", "max_privacy_policy_version", "SELECT COALESCE(MAX(version), 0) AS v FROM pty_privacy_policy");
const INSERT_POLICY = defineSql("parties", "insert_privacy_policy",
  `INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by, erasure_days, session_retention_days, covers_org_data, covers_other_files, photo_retention_years)
   VALUES (?1, ?2, ?3, ?4, ?5, ?5, ?6, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`);
// Phiên bản chính sách mà quyết định MỚI NHẤT của hồ sơ là DONG_Y (vòng sửa 1, ruling I-2: rút được mọi phiên bản đang đồng ý, không chỉ bản hiện hành).
// Cùng khuôn "mới nhất" với trigger 0105 pty_self_submission_consent_ins và bất biến R-PTY-13 (created_at DESC, rowid DESC).
const CONSENTED_POLICIES = defineSql("parties", "consented_policies_of_party",
  `SELECT p.id, p.version FROM pty_privacy_policy p
   WHERE (SELECT c.decision FROM pty_consent c WHERE c.party_id = ?1 AND c.policy_id = p.id ORDER BY c.created_at DESC, c.rowid DESC LIMIT 1) = 'DONG_Y'
   ORDER BY p.version DESC`);
const INSERT_CONSENT = defineSql("parties", "insert_consent",
  "INSERT INTO pty_consent (id, party_id, policy_id, decision, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?5, ?6)");
const RUT_MOI_PHIEU_CHO = defineSql("parties", "withdraw_pending_self_submissions_of_party",
  `UPDATE pty_self_submission SET status = 'RUT', decided_at = ?2, decided_by = ?3, updated_at = ?2, updated_by = ?3
   WHERE party_id = ?1 AND policy_id = ?4 AND status = 'CHO_XAC_MINH'`);
const LIST_PHIEU = defineSql("parties", "list_self_submissions_of_party",
  `SELECT s.id, s.subject_kind, s.status, s.policy_id, s.birth_date, s.address_value, s.document_type_code, t.name AS type_name, s.number_key,
          s.license_class_code, c.name AS class_name, s.issued_date, s.issued_place, s.expiry_date, s.created_at, s.decided_at, (s.erased_at IS NOT NULL) AS da_xoa
   FROM pty_self_submission s
   LEFT JOIN pty_person_document_type t ON t.code = s.document_type_code
   LEFT JOIN pty_license_class c ON c.code = s.license_class_code
   WHERE s.party_id = ?1 ORDER BY s.created_at DESC, s.id DESC LIMIT 50`);

// ADR-0126 đ8 — số ngày giữ IP / User-Agent của phiên đã kết thúc: đọc từ chính sách phiên bản LỚN NHẤT (bản mới nhất thắng, kể cả khi rỗng). Không có con số nào trong mã.
const HAN_GIU_PHIEN = defineSql("parties", "privacy_policy_session_retention_days",
  "SELECT session_retention_days AS ngay FROM pty_privacy_policy WHERE valid_from_at <= ?1 ORDER BY version DESC LIMIT 1"); // cùng lọc hiệu lực với CURRENT_POLICY (vòng sửa 1, m-5)
export async function hanGiuPhienNgay(db: D1Database, nowIso: string = new Date().toISOString()): Promise<number | null> {
  const r = await db.prepare(HAN_GIU_PHIEN).bind(nowIso).first<{ ngay: number | null }>();
  return r?.ngay ?? null;
}
// ADR-0232 Đ2, Đ10 — số năm giữ Ảnh bàn giao của bản chính sách đang hiệu lực (cùng lọc hiệu lực với CURRENT_POLICY; bản mới nhất thắng, kể cả khi rỗng). Gốc lắp ráp
// tiêm vào ctx.soNamGiuAnh của anh-ban-giao. Rỗng ⇒ bản hiện hành chưa có mục ảnh ⇒ không nhận ảnh mới.
const SO_NAM_GIU_ANH = defineSql("parties", "privacy_policy_photo_retention_years",
  "SELECT photo_retention_years AS nam FROM pty_privacy_policy WHERE valid_from_at <= ?1 ORDER BY version DESC LIMIT 1");
export async function soNamGiuAnh(db: D1Database, nowIso: string = new Date().toISOString()): Promise<number | null> {
  const r = await db.prepare(SO_NAM_GIU_ANH).bind(nowIso).first<{ nam: number | null }>();
  return r?.nam ?? null;
}
export const chinhSachHienHanh = (db: D1Database, nowIso: string): Promise<PolicyRow | null> => db.prepare(CURRENT_POLICY).bind(nowIso).first<PolicyRow>();
export async function phienBanLonNhat(db: D1Database): Promise<number> {
  return (await db.prepare(MAX_POLICY_VERSION).first<{ v: number }>())?.v ?? 0;
}
/** `hanXuLyXoaNgay` → cột `erasure_days`, `hanGiuPhienNgay` → `session_retention_days` (ADR-0126 đ2, đ8): null = chưa có số; con số do người đăng nhập, mã không gieo. */
export const dangChinhSachStatement = (
  db: D1Database,
  v: { id: string; version: number; mucDich: string; noiDung: string; at: string; actorId: string; hanXuLyXoaNgay: number | null; hanGiuPhienNgay: number | null; coPhanToChuc: boolean; coTepKhac?: boolean; soNamGiuAnh: number | null },
): D1PreparedStatement => db.prepare(INSERT_POLICY).bind(v.id, v.version, v.mucDich, v.noiDung, v.at, v.actorId, v.hanXuLyXoaNgay, v.hanGiuPhienNgay, v.coPhanToChuc ? 1 : 0, v.coTepKhac ? 1 : 0, v.soNamGiuAnh);
export async function phienBanDangDongY(db: D1Database, partyId: string): Promise<{ id: string; version: number }[]> {
  return (await db.prepare(CONSENTED_POLICIES).bind(partyId).all<{ id: string; version: number }>()).results;
}
export const ghiDongYStatement = (db: D1Database, v: { id: string; partyId: string; policyId: string; quyetDinh: "DONG_Y" | "RUT"; at: string; actorId: string }): D1PreparedStatement =>
  db.prepare(INSERT_CONSENT).bind(v.id, v.partyId, v.policyId, v.quyetDinh, v.at, v.actorId);
/** Rút mọi phiếu ĐANG CHỜ của hồ sơ khai theo ĐÚNG phiên bản `policyId` (rút đồng ý phiên bản đó — ruling Q2 + I-2; bất biến R-PTY-13 xét theo phiên bản). */
export const rutMoiPhieuChoStatement = (db: D1Database, v: { partyId: string; policyId: string; at: string; actorId: string }): D1PreparedStatement =>
  db.prepare(RUT_MOI_PHIEU_CHO).bind(v.partyId, v.at, v.actorId, v.policyId);
export async function listPhieuCuaHoSo(db: D1Database, partyId: string): Promise<PhieuRow[]> {
  return (await db.prepare(LIST_PHIEU).bind(partyId).all<PhieuRow>()).results;
}
export interface PhieuTimRow { id: string; subject_kind: string; status: string }
const INSERT_PHIEU = defineSql("parties", "insert_self_submission",
  `INSERT INTO pty_self_submission (id, party_id, subject_kind, policy_id, birth_date, address_value, document_type_code, document_number, number_key,
     license_class_code, issued_date, issued_place, expiry_date, status, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, 'CHO_XAC_MINH', ?14, ?15, ?14, ?15
   WHERE (SELECT c.decision FROM pty_consent c WHERE c.party_id = ?2 AND c.policy_id = ?4 ORDER BY c.created_at DESC, c.rowid DESC LIMIT 1) = 'DONG_Y'`);
const FIND_PHIEU = defineSql("parties", "find_self_submission_of_party",
  "SELECT id, subject_kind, status FROM pty_self_submission WHERE id = ?1 AND party_id = ?2");
const RUT_PHIEU = defineSql("parties", "withdraw_self_submission",
  `UPDATE pty_self_submission SET status = 'RUT', decided_at = ?3, decided_by = ?4, updated_at = ?3, updated_by = ?4
   WHERE id = ?1 AND party_id = ?2 AND status = 'CHO_XAC_MINH'`);

/** Lô gửi phiếu: câu có LÍNH GÁC đồng ý (đồng ý bị rút trong khe ⇒ không chèn, changes() = 0); trigger pty_self_submission_consent_ins là lớp thứ hai. */
export const ghiPhieuStatement = (db: D1Database, v: {
  id: string; partyId: string; loai: string; policyId: string; ngaySinh: string | null; diaChi: string | null;
  giayTo: { typeCode: string; number: string | null; numberKey: string | null; classCode: string | null; issuedDate: string | null; issuedPlace: string | null; expiryDate: string | null } | null;
  at: string; actorId: string;
}): D1PreparedStatement => {
  const g = v.giayTo;
  return db.prepare(INSERT_PHIEU).bind(
    v.id, v.partyId, v.loai, v.policyId, v.ngaySinh, v.diaChi, g?.typeCode ?? null, g?.number ?? null, g?.numberKey ?? null, g?.classCode ?? null,
    g?.issuedDate ?? null, g?.issuedPlace ?? null, g?.expiryDate ?? null, v.at, v.actorId,
  );
};
export const timPhieuCuaHoSo = (db: D1Database, id: string, partyId: string): Promise<PhieuTimRow | null> => db.prepare(FIND_PHIEU).bind(id, partyId).first<PhieuTimRow>();
export const rutPhieuStatement = (db: D1Database, v: { id: string; partyId: string; at: string; actorId: string }): D1PreparedStatement =>
  db.prepare(RUT_PHIEU).bind(v.id, v.partyId, v.at, v.actorId);

// ---- Xác minh phiếu tự khai (ADR-0125; lát H-4 Gói 2) -------------------------------------------------------------------------------------------------
// LÍNH GÁC TÁCH NHIỆM VỤ nằm TRONG câu quyết (ADR-0125 đ5; Hiến chương 5.23 bảng thi hành). ?3 = người xác minh, ?4 = 1 nếu người đó giữ Toàn quyền (chốt cuối,
// chỉ bỏ vế b, c — vế a luôn áp + trigger 0107). View v_aud_cham_tai_khoan do module audit công bố (parties không đọc audit_log). Biên 30 ngày: strftime %f (R21).
// Số giấy tờ đủ CHỈ rời CSDL qua hàm "số đủ của phiếu chờ" (route "xem đủ số", ghi nhật ký TRƯỚC); các câu đọc khác không chọn document_number.
export interface PhieuChoRow {
  id: string; party_id: string; subject_kind: string; document_type_code: string | null; created_at: string; created_by: string | null; display_name: string; merged: number;
}
export interface PhieuXongRow {
  id: string; party_id: string; created_by: string | null; created_at: string; subject_kind: string; status: string; reason_code: string | null; decided_by: string | null; decided_at: string | null; verifier_touched_account: number | null;
}
export interface PhieuChiTietRow {
  id: string; party_id: string; subject_kind: string; policy_id: string; birth_date: string | null; address_value: string | null; document_type_code: string | null;
  type_name: string | null; number_key: string | null; license_class_code: string | null; class_name: string | null; issued_date: string | null; issued_place: string | null;
  expiry_date: string | null; status: string; created_by: string | null; created_at: string; merged: number; display_name: string;
}
const LIST_PHIEU_CHO = defineSql("parties", "list_pending_self_submissions",
  `SELECT s.id, s.party_id, s.subject_kind, s.document_type_code, s.created_at, s.created_by, p.display_name,
          CASE WHEN p.merged_into_id IS NULL THEN 0 ELSE 1 END AS merged
   FROM pty_self_submission s JOIN pty_party p ON p.id = s.party_id
   WHERE s.status = 'CHO_XAC_MINH' AND s.party_id NOT IN (SELECT x.party_id FROM v_pty_party_trash x) ORDER BY s.created_at, s.id LIMIT ?1`); // ADR-0238 Phần 2 (Task 5 Bước 5): bỏ phiếu của hồ sơ đã xoá
const LIST_PHIEU_XONG = defineSql("parties", "list_decided_self_submissions",
  `SELECT s.id, s.party_id, s.created_by, s.created_at, s.subject_kind, s.status, s.reason_code, s.decided_by, s.decided_at, v.verifier_touched_account
   FROM pty_self_submission s LEFT JOIN pty_verification v ON v.id = s.id
   WHERE s.status IN ('DA_CHAP_NHAN', 'TU_CHOI') ORDER BY s.decided_at DESC, s.id DESC LIMIT ?1`);
const FIND_PHIEU_XET = defineSql("parties", "find_self_submission_for_verify",
  `SELECT s.id, s.party_id, s.subject_kind, s.policy_id, s.birth_date, s.address_value, s.document_type_code, t.name AS type_name, s.number_key,
          s.license_class_code, c.name AS class_name, s.issued_date, s.issued_place, s.expiry_date, s.status, s.created_by, s.created_at,
          CASE WHEN p.merged_into_id IS NULL THEN 0 ELSE 1 END AS merged, p.display_name
   FROM pty_self_submission s JOIN pty_party p ON p.id = s.party_id
   LEFT JOIN pty_person_document_type t ON t.code = s.document_type_code
   LEFT JOIN pty_license_class c ON c.code = s.license_class_code
   WHERE s.id = ?1`);
const FIND_SO_DU = defineSql("parties", "find_pending_self_submission_number",
  `SELECT s.document_number, t.name AS type_name FROM pty_self_submission s JOIN pty_person_document_type t ON t.code = s.document_type_code
   WHERE s.id = ?1 AND s.status = 'CHO_XAC_MINH' AND s.document_number IS NOT NULL`);
const LIST_CHAM = defineSql("parties", "list_account_touches",
  "SELECT actor_id, account_id, loai, at FROM v_aud_cham_tai_khoan WHERE account_id IN (SELECT value FROM json_each(?1))");
const SO_O_HO_SO_KHAC = defineSql("parties", "self_submission_number_elsewhere",
  `SELECT 1 AS x FROM pty_person_document d WHERE d.party_id <> ?1 AND d.number_key = ?2 AND d.document_type_code = ?3 AND d.voided_at IS NULL LIMIT 1`);
export const listPhieuCho = async (db: D1Database, tran = 5000): Promise<PhieuChoRow[]> => (await db.prepare(LIST_PHIEU_CHO).bind(tran).all<PhieuChoRow>()).results;
export const listPhieuDaXuLy = async (db: D1Database, limit = 50): Promise<PhieuXongRow[]> => (await db.prepare(LIST_PHIEU_XONG).bind(limit).all<PhieuXongRow>()).results;
export const timPhieuChoXet = (db: D1Database, id: string): Promise<PhieuChiTietRow | null> => db.prepare(FIND_PHIEU_XET).bind(id).first<PhieuChiTietRow>();
export const soDuCuaPhieuCho = (db: D1Database, id: string): Promise<{ document_number: string; type_name: string } | null> =>
  db.prepare(FIND_SO_DU).bind(id).first<{ document_number: string; type_name: string }>();
export async function chamCuaTaiKhoan(db: D1Database, accountIds: readonly string[]): Promise<ChamTaiKhoan[]> {
  if (accountIds.length === 0) return [];
  const r = await db.prepare(LIST_CHAM).bind(JSON.stringify(accountIds)).all<{ actor_id: string; account_id: string; loai: LoaiCham; at: string }>();
  return r.results.map((x) => ({ actorId: x.actor_id, accountId: x.account_id, loai: x.loai, at: x.at }));
}
export async function trungSoHoSoKhac(db: D1Database, partyId: string, numberKey: string, typeCode: string): Promise<boolean> {
  return (await db.prepare(SO_O_HO_SO_KHAC).bind(partyId, numberKey, typeCode).first()) !== null;
}

const CHAM_CUA_NGUOI = (actor: string, alias: string): string =>
  `EXISTS (SELECT 1 FROM v_aud_cham_tai_khoan c WHERE c.account_id = ${alias}.created_by AND c.actor_id = ${actor}
     AND (c.loai IN ('TAO', 'VINH_VIEN') OR (c.loai = 'CUA_SO_30' AND c.at >= strftime('%Y-%m-%dT%H:%M:%fZ', ${alias}.created_at, '-30 days'))))`;
const DECIDE = defineSql("parties", "decide_self_submission",
  `UPDATE pty_self_submission SET status = ?2, reason_code = ?5, decided_at = ?6, decided_by = ?3, updated_at = ?6, updated_by = ?3
   WHERE id IN (SELECT s.id FROM pty_self_submission s WHERE s.id = ?1 AND s.status = 'CHO_XAC_MINH' AND s.created_by <> ?3
                  AND (?4 = 1 OR NOT ${CHAM_CUA_NGUOI("?3", "s")}))`);
export const quyetPhieuStatement = (db: D1Database, v: { id: string; ketLuan: "DA_CHAP_NHAN" | "TU_CHOI"; lyDo: string | null; actorId: string; at: string; laToanQuyen: boolean }): D1PreparedStatement =>
  db.prepare(DECIDE).bind(v.id, v.ketLuan, v.actorId, v.laToanQuyen ? 1 : 0, v.ketLuan === "TU_CHOI" ? v.lyDo : null, v.at);

// Điều kiện THẮNG cho mọi câu phụ thuộc trong cùng lô (parties không có wonGuard — module nghiêm): chính dòng phiếu đã mang người + lúc của lô này.
// ?1 = mã phiếu, ?2 = người xác minh, ?3 = lúc.
const DA_THANG = `EXISTS (SELECT 1 FROM pty_self_submission w WHERE w.id = ?1 AND w.status = 'DA_CHAP_NHAN' AND w.decided_by = ?2 AND w.decided_at = ?3)`;
const ACCEPT_BIRTH = defineSql("parties", "accept_self_submission_birth_date",
  `UPDATE pty_person SET birth_date = (SELECT s.birth_date FROM pty_self_submission s WHERE s.id = ?1), updated_at = ?3, updated_by = ?2
   WHERE party_id = (SELECT s.party_id FROM pty_self_submission s WHERE s.id = ?1) AND ${DA_THANG}`);
const ACCEPT_ADDRESS = defineSql("parties", "accept_self_submission_address",
  `INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, label, is_primary, valid_from_date, created_at, created_by, updated_at, updated_by)
   SELECT ?4, s.party_id, 'ADDRESS', s.address_value, ?5, NULL,
          CASE WHEN EXISTS (SELECT 1 FROM pty_contact_point c WHERE c.party_id = s.party_id AND c.contact_kind_code = 'ADDRESS' AND c.valid_to_date IS NULL) THEN 0 ELSE 1 END,
          ?6, ?3, ?2, ?3, ?2
   FROM pty_self_submission s WHERE s.id = ?1 AND ${DA_THANG}`);
// previous_id = dòng giấy tờ hiện hành cùng loại (GPLX: cùng HẠNG — `IS` coi NULL = NULL cho loại không có hạng; vòng sửa 1, I-4) của hồ sơ (chưa huỷ, chưa có dòng gia hạn) — tính TRONG câu ghi nên không lệch giữa lúc đọc và lúc ghi (R14).
// DẠNG `INSERT OR IGNORE … VALUES (subselect)` CÓ CHỦ Ý (không `INSERT … SELECT`): chèn nhiều dòng vào pty_person_document làm SQLite đọc bảng con của module khác
// (vc_trip_departure_check_item, khoá ngoại tới giấy tờ) và bài ranh giới SQL của architecture.test.ts đỏ — dạng VALUES một dòng thì không. Điều kiện thắng nằm ở `party_id`:
// lô thua ⇒ NULL ⇒ vi phạm NOT NULL ⇒ IGNORE bỏ dòng (0 dòng, không lỗi). IGNORE cũng nuốt vi phạm CHECK / UNIQUE, nhưng câu dòng xác minh liền sau trỏ tới dòng giấy tờ
// này và trigger đích (verification_target_mismatch) làm cả lô hỏng — còn trigger RAISE(ABORT) (số CCCD thuộc hồ sơ khác) vẫn ném lỗi như thường.
// Mỗi cột đọc qua CÙNG điều kiện thắng ⇒ lô thua đưa NULL vào MỌI cột (trigger của bảng không thấy dòng nửa vời, ví dụ gia hạn nối dòng của lô thắng).
const COT_THANG = (col: string): string => `(SELECT s.${col} FROM pty_self_submission s WHERE s.id = ?1 AND ${DA_THANG})`;
const ACCEPT_DOCUMENT = defineSql("parties", "accept_self_submission_document",
  `INSERT OR IGNORE INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, license_class_code, issued_date, issued_place, expiry_date,
     previous_id, created_at, created_by, updated_at, updated_by)
   VALUES (?4, ${COT_THANG("party_id")}, ${COT_THANG("document_type_code")}, ${COT_THANG("document_number")}, ${COT_THANG("number_key")}, ${COT_THANG("license_class_code")},
     ${COT_THANG("issued_date")}, ${COT_THANG("issued_place")}, ${COT_THANG("expiry_date")},
     (SELECT d.id FROM pty_person_document d WHERE d.party_id = ${COT_THANG("party_id")} AND d.document_type_code = ${COT_THANG("document_type_code")}
        AND d.license_class_code IS ${COT_THANG("license_class_code")}
        AND d.voided_at IS NULL AND d.erased_at IS NULL AND NOT EXISTS (SELECT 1 FROM pty_person_document n WHERE n.previous_id = d.id AND n.voided_at IS NULL)
        ORDER BY d.created_at DESC, d.id DESC LIMIT 1),
     ?3, ?2, ?3, ?2)`);
const ACCEPT_TOUCH_PARTY = defineSql("parties", "accept_self_submission_touch_party",
  `UPDATE pty_party SET updated_at = ?3, updated_by = ?2 WHERE id = (SELECT s.party_id FROM pty_self_submission s WHERE s.id = ?1) AND ${DA_THANG}`);
const ACCEPT_VERIFICATION = defineSql("parties", "accept_self_submission_verification",
  `INSERT INTO pty_verification (id, party_id, target_kind, target_id, attribute_code, outcome, reason_code, verifier_touched_account, created_at, created_by, updated_at, updated_by)
   SELECT s.id, s.party_id, ?4, ?5, ?6, 'DA_XAC_MINH', NULL, CASE WHEN ${CHAM_CUA_NGUOI("?2", "s")} THEN 1 ELSE 0 END, ?3, ?2, ?3, ?2
   FROM pty_self_submission s WHERE s.id = ?1 AND ${DA_THANG}`);
interface TuPhieu { id: string; actorId: string; at: string }
export const ghiNgaySinhTuPhieuStatement = (db: D1Database, v: TuPhieu): D1PreparedStatement => db.prepare(ACCEPT_BIRTH).bind(v.id, v.actorId, v.at);
/** `valueNormalized` = khoá so của địa chỉ (chữ thường — cùng luật `validateContact` ADDRESS); `today` = ngày VN. Giá trị địa chỉ chép NGUYÊN VĂN từ phiếu. */
export const ghiDiaChiTuPhieuStatement = (db: D1Database, v: TuPhieu & { contactId: string; valueNormalized: string; today: string }): D1PreparedStatement =>
  db.prepare(ACCEPT_ADDRESS).bind(v.id, v.actorId, v.at, v.contactId, v.valueNormalized, v.today);
export const ghiGiayToTuPhieuStatement = (db: D1Database, v: TuPhieu & { documentId: string }): D1PreparedStatement =>
  db.prepare(ACCEPT_DOCUMENT).bind(v.id, v.actorId, v.at, v.documentId);
export const lamMoiHoSoTuPhieuStatement = (db: D1Database, v: TuPhieu): D1PreparedStatement => db.prepare(ACCEPT_TOUCH_PARTY).bind(v.id, v.actorId, v.at);
export const ghiXacMinhTuPhieuStatement = (db: D1Database, v: TuPhieu & { targetKind: "ATTRIBUTE" | "CONTACT" | "PERSON_DOCUMENT"; targetId: string | null; attributeCode: string | null }): D1PreparedStatement =>
  db.prepare(ACCEPT_VERIFICATION).bind(v.id, v.actorId, v.at, v.targetKind, v.targetId, v.attributeCode);

// ---- ĐÁNH DẤU "CẦN XÁC MINH LẠI" khi giá trị đã xác minh bị sửa bởi đường khác (ADR-0125, ADR-0122 đ3; R16) ----------------------------------------------------
// Cùng điều kiện khoá lạc quan với câu sửa đứng ngay sau nó (cùng giao dịch ⇒ ghi khi và chỉ khi câu sửa ghi); chỉ khi kết quả xác minh MỚI NHẤT của đích là DA_XAC_MINH
// (đã cần xác minh lại / từ chối thì không thêm). Dòng xác minh chỉ-thêm (trigger no_update / no_delete); created_by = người sửa; cờ chạm tài khoản luôn 0 (CHECK).
// ?1 mã mới, ?2 hồ sơ, ?3 mốc kỳ vọng, ?4 người sửa, ?5 lúc, ?6 mã thuộc tính hoặc mã dòng giấy tờ.
const MARK_REVERIFY_ATTRIBUTE = defineSql("parties", "mark_reverify_attribute",
  `INSERT INTO pty_verification (id, party_id, target_kind, target_id, attribute_code, outcome, reason_code, verifier_touched_account, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, 'ATTRIBUTE', NULL, ?6, 'CAN_XAC_MINH_LAI', NULL, 0, ?5, ?4, ?5, ?4
   WHERE (SELECT updated_at FROM pty_party WHERE id = ?2) = ?3
     AND (SELECT v.outcome FROM pty_verification v WHERE v.party_id = ?2 AND v.target_kind = 'ATTRIBUTE' AND v.attribute_code = ?6 ORDER BY v.created_at DESC, v.rowid DESC LIMIT 1) = 'DA_XAC_MINH'`);
const MARK_REVERIFY_DOCUMENT = defineSql("parties", "mark_reverify_document",
  `INSERT INTO pty_verification (id, party_id, target_kind, target_id, attribute_code, outcome, reason_code, verifier_touched_account, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, 'PERSON_DOCUMENT', ?6, NULL, 'CAN_XAC_MINH_LAI', NULL, 0, ?5, ?4, ?5, ?4
   WHERE (SELECT updated_at FROM pty_person_document WHERE id = ?6 AND party_id = ?2) = ?3
     AND (SELECT v.outcome FROM pty_verification v WHERE v.party_id = ?2 AND v.target_kind = 'PERSON_DOCUMENT' AND v.target_id = ?6 ORDER BY v.created_at DESC, v.rowid DESC LIMIT 1) = 'DA_XAC_MINH'`);
export function canXacMinhLaiStatement(
  db: D1Database,
  v: { partyId: string; targetKind: "ATTRIBUTE" | "PERSON_DOCUMENT"; targetId: string | null; attributeCode: string | null; expectedUpdatedAt: string; actorId: string; at: string },
): D1PreparedStatement {
  return v.targetKind === "ATTRIBUTE"
    ? db.prepare(MARK_REVERIFY_ATTRIBUTE).bind(crypto.randomUUID(), v.partyId, v.expectedUpdatedAt, v.actorId, v.at, v.attributeCode)
    : db.prepare(MARK_REVERIFY_DOCUMENT).bind(crypto.randomUUID(), v.partyId, v.expectedUpdatedAt, v.actorId, v.at, v.targetId);
}

// ---- Xoá dữ liệu: phiếu yêu cầu xoá + ẩn danh hoá (ADR-0126; migration 0108; Hiến chương 5.24, 5.25; lát H-5 Gói 2) -----------------------------------------------
// Ẩn danh hoá là cửa MỘT CHIỀU: chỉ lô tám câu ẩn danh (hàm dựng lô ở cuối tệp) được đặt `erased_at` (ngoại lệ có tên — rào src/xoa-mot-lenh-co-ten.test.ts). Mỗi câu sau câu quyết mang LÍNH GÁC
// `DA_THANG_XOA` (parties không có wonGuard — module nghiêm): chính dòng phiếu đã mang người + lúc của lô này. Thời hạn (số ngày) KHÔNG có ở đây — chỉ đọc từ dòng chính sách.
// Dấu ẩn danh một nguồn ở xoa-an-danh.ts (khớp từng chữ với trigger 0108). Không giá trị nào dưới đây vào nhật ký / DTO mặc định / câu lỗi.
export interface PhieuXoaRow {
  id: string; party_id: string; policy_id: string | null; due_at: string | null; status: string; decided_at: string | null; decided_by: string | null;
  reason_code: string | null; name_kept: number | null; retained_codes: string | null; offsite_at: string | null; created_at: string; created_by: string;
}
/** `storage_key` chỉ để xoá kho SAU lô quyết xoá — route KHÔNG đưa ra DTO. `loai_giay_to` = tên loại giấy tờ đang nối (null = không nối đâu). */
/** `ho_so_da_xoa` (ruling 21, Task 5 vòng 3): hồ sơ của ảnh đang ở Thùng rác (cả tập) — hàng chờ dọn ảnh GIỮ dòng (ảnh vẫn phải dọn) nhưng route thay tên bằng chữ trung tính. */
export interface AnhHetGiuRow { id: string; party_id: string; storage_key: string; created_at: string; ten_ho_so: string; ho_so_da_xoa: number; loai_giay_to: string | null; ly_do: string }
export interface XemTruocXoa { giayTo: number; phieuTuKhai: number; lienHe: number; coNgaySinh: boolean; tep: number }

/** Tập hồ sơ của một phiếu: hồ sơ chính + hồ sơ đã gộp vào nó (một bước — ADR-0068 Đ3). `n` = số thứ tự tham số mang mã hồ sơ. */
const TAP_HO_SO_TU = (n: number): string => `(SELECT p.id FROM pty_party p WHERE p.id = ?${n} OR p.merged_into_id = ?${n})`;
const TAP_HO_SO = TAP_HO_SO_TU(4);
// ?1 = mã phiếu, ?2 = người thực hiện, ?3 = lúc.
const DA_THANG_XOA = `EXISTS (SELECT 1 FROM pty_erasure_request r WHERE r.id = ?1 AND r.status = 'DA_THUC_HIEN' AND r.decided_by = ?2 AND r.decided_at = ?3)`;
const DAU_SO = `'XOA' || upper(replace(id, '-', ''))`;
const GIU_TEN_CUA_PHIEU = `(SELECT name_kept FROM pty_erasure_request WHERE id = ?1) = 1`;

const COT_PHIEU_XOA = "id, party_id, policy_id, due_at, status, decided_at, decided_by, reason_code, name_kept, retained_codes, offsite_at, created_at, created_by";
const FIND_PHIEU_XOA = defineSql("parties", "find_erasure_request", `SELECT ${COT_PHIEU_XOA} FROM pty_erasure_request WHERE id = ?1`);
// Quá hạn lên đầu, rồi cũ trước; hạn rỗng không bao giờ quá hạn (R7). Trần 5 000 dòng. ?1 = bây giờ (ISO UTC).
const LIST_PHIEU_XOA_CHO = defineSql("parties", "list_pending_erasure_requests",
  `SELECT ${COT_PHIEU_XOA} FROM pty_erasure_request WHERE status = 'CHO_XU_LY'
   ORDER BY (due_at IS NOT NULL AND due_at <= ?1) DESC, created_at, id LIMIT 5000`);
const LIST_PHIEU_XOA_CUA_HO_SO = defineSql("parties", "list_erasure_requests_of_party",
  `SELECT ${COT_PHIEU_XOA} FROM pty_erasure_request WHERE party_id = ?1 ORDER BY created_at DESC, id DESC LIMIT 20`);
const LIST_PHIEU_CHUA_CHEP_NGOAI = defineSql("parties", "list_erasure_requests_not_offsite",
  "SELECT id, party_id, decided_at FROM pty_erasure_request WHERE status = 'DA_THUC_HIEN' AND offsite_at IS NULL ORDER BY decided_at, id LIMIT 100"); // 100 mỗi lượt (vòng sửa 1, m-2): mỗi tệp tốn một lần ghi D1 + một thao tác kho; route chạy lại tự lặp an toàn

// R6: số ngày CHỈ ở dòng chính sách — chính sách chưa có số, hoặc chưa đăng bản nào ⇒ policy_id / due_at rỗng (CHECK policy_id rỗng ⇒ due_at rỗng). "Hiện hành" = cùng nghĩa
// chinhSachHienHanh (đã có hiệu lực lúc gửi, phiên bản lớn nhất). ?1 mã phiếu, ?2 hồ sơ, ?3 người gửi, ?4 lúc.
const GUI_PHIEU_XOA = defineSql("parties", "insert_erasure_request",
  `INSERT INTO pty_erasure_request (id, party_id, policy_id, due_at, status, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, p.id,
          CASE WHEN p.erasure_days IS NULL THEN NULL ELSE strftime('%Y-%m-%dT%H:%M:%fZ', ?4, '+' || p.erasure_days || ' days') END,
          'CHO_XU_LY', ?4, ?3, ?4, ?3
   FROM (SELECT 1) LEFT JOIN (SELECT id, erasure_days FROM pty_privacy_policy WHERE valid_from_at <= ?4 ORDER BY version DESC LIMIT 1) p ON 1 = 1`);
// Rút phiếu tự khai đang chờ cùng lô với lúc gửi (R10): lính gác = phiếu xoá VỪA chèn (đúng mã, đúng người, đúng lúc, còn chờ). ?1 mã phiếu xoá, ?2 hồ sơ, ?3 người gửi, ?4 lúc.
const RUT_PHIEU_TU_KHAI_KHI_GUI_XOA = defineSql("parties", "withdraw_pending_self_submissions_on_erasure_request",
  `UPDATE pty_self_submission SET status = 'RUT', decided_at = ?4, decided_by = ?3, updated_at = ?4, updated_by = ?3
   WHERE party_id IN ${TAP_HO_SO_TU(2)} AND status = 'CHO_XAC_MINH'
     AND EXISTS (SELECT 1 FROM pty_erasure_request r WHERE r.id = ?1 AND r.party_id = ?2 AND r.status = 'CHO_XU_LY' AND r.created_by = ?3 AND r.created_at = ?4)`);
const RUT_PHIEU_XOA = defineSql("parties", "withdraw_erasure_request",
  `UPDATE pty_erasure_request SET status = 'RUT', decided_at = ?3, decided_by = ?2, updated_at = ?3, updated_by = ?2
   WHERE id = ?1 AND status = 'CHO_XU_LY' AND created_by = ?2`);
// Câu QUYẾT: người xử lý KHÁC người gửi (trigger decider là lớp hai). ?1 mã, ?2 người, ?3 lúc, ?4 giữ tên (0/1), ?5 mã phần giữ lại.
const QUYET_PHIEU_XOA = defineSql("parties", "decide_erasure_request",
  `UPDATE pty_erasure_request SET status = 'DA_THUC_HIEN', decided_at = ?3, decided_by = ?2, name_kept = ?4, retained_codes = ?5, updated_at = ?3, updated_by = ?2
   WHERE id = ?1 AND status = 'CHO_XU_LY' AND created_by <> ?2`);
// Câu CHẶN LÔ (vòng sửa 1, I-1): đứng ngay sau câu quyết. Lô thắng ⇒ lính gác sai ⇒ 0 dòng, không gì xảy ra. Lô THUA ⇒ đặt lại 'CHO_XU_LY' lên dòng đã rút / bị từ chối / do chính người gửi xử lý ⇒ trigger
// pty_erasure_request_status_one_way ABORT ⇒ D1 huỷ cả lô, nên câu sổ phiên của auth (không lính gác — module khác) KHÔNG chạy. ?1 mã, ?2 người, ?3 lúc (cùng bộ với DA_THANG_XOA).
const CHAN_LO_NEU_THUA_XOA = defineSql("parties", "erasure_batch_abort_if_lost",
  `UPDATE pty_erasure_request SET status = 'CHO_XU_LY' WHERE id = ?1 AND NOT (${DA_THANG_XOA})`);
const TU_CHOI_PHIEU_XOA = defineSql("parties", "reject_erasure_request",
  `UPDATE pty_erasure_request SET status = 'TU_CHOI', decided_at = ?3, decided_by = ?2, reason_code = ?4, updated_at = ?3, updated_by = ?2
   WHERE id = ?1 AND status = 'CHO_XU_LY' AND created_by <> ?2`);
const DANH_DAU_OFFSITE = defineSql("parties", "mark_erasure_request_offsite",
  "UPDATE pty_erasure_request SET offsite_at = ?2, updated_at = ?2 WHERE id = ?1 AND status = 'DA_THUC_HIEN' AND offsite_at IS NULL");

// Tám câu ẩn danh — thứ tự CỐ ĐỊNH (người kiểm đối chiếu). ?1 mã phiếu, ?2 người thực hiện, ?3 lúc quyết, ?4 hồ sơ chính, ?5 hôm nay giờ VN (chỉ câu liên hệ).
const AN_DANH_RUT_PHIEU_CHO = defineSql("parties", "an_danh_rut_phieu_cho",
  `UPDATE pty_self_submission SET status = 'RUT', decided_at = ?3, decided_by = ?2, updated_at = ?3, updated_by = ?2
   WHERE party_id IN ${TAP_HO_SO} AND status = 'CHO_XAC_MINH' AND ${DA_THANG_XOA}`);
const AN_DANH_PHIEU_TU_KHAI = defineSql("parties", "an_danh_phieu_tu_khai",
  `UPDATE pty_self_submission SET erased_at = ?3,
     birth_date = CASE WHEN birth_date IS NULL THEN NULL ELSE '${DAU_NGAY_SINH_PHIEU}' END,
     address_value = CASE WHEN address_value IS NULL THEN NULL ELSE '${DAU_DIA_CHI_PHIEU}' END,
     document_number = CASE WHEN document_number IS NULL THEN NULL ELSE ${DAU_SO} END,
     number_key = CASE WHEN number_key IS NULL THEN NULL ELSE ${DAU_SO} END,
     issued_place = NULL, updated_at = ?3, updated_by = ?2
   WHERE party_id IN ${TAP_HO_SO} AND erased_at IS NULL AND ${DA_THANG_XOA}`);
// R11: đánh dấu "cần xác minh lại" TRƯỚC khi đổi giá trị (thứ tự đọc "đánh dấu rồi đổi" giống H-4 R16). `party_id` PHẢI là khoá phân nhóm đầu: đích ATTRIBUTE có target_id rỗng,
// thiếu party_id thì NGAY_SINH đã xác minh của hồ sơ chính và hồ sơ đã gộp rơi chung một nhóm, chỉ một bên được đánh dấu.
const AN_DANH_XAC_MINH_LAI = defineSql("parties", "an_danh_xac_minh_lai",
  `INSERT INTO pty_verification (id, party_id, target_kind, target_id, attribute_code, outcome, reason_code, verifier_touched_account, created_at, created_by, updated_at, updated_by)
   SELECT lower(hex(randomblob(16))), v.party_id, v.target_kind, v.target_id, v.attribute_code, 'CAN_XAC_MINH_LAI', NULL, 0, ?3, ?2, ?3, ?2
   FROM (SELECT party_id, target_kind, target_id, attribute_code, outcome,
                ROW_NUMBER() OVER (PARTITION BY party_id, target_kind, target_id, attribute_code ORDER BY created_at DESC, rowid DESC) AS n
         FROM pty_verification WHERE party_id IN ${TAP_HO_SO}) v
   WHERE v.n = 1 AND v.outcome = 'DA_XAC_MINH' AND ${DA_THANG_XOA}`);
const AN_DANH_GIAY_TO = defineSql("parties", "an_danh_giay_to",
  `UPDATE pty_person_document SET erased_at = ?3,
     document_number = CASE WHEN document_number IS NULL THEN NULL ELSE ${DAU_SO} END,
     number_key = CASE WHEN number_key IS NULL THEN NULL ELSE ${DAU_SO} END,
     issued_place = NULL, updated_at = ?3, updated_by = ?2
   WHERE party_id IN ${TAP_HO_SO} AND erased_at IS NULL AND purged_at IS NULL AND ${DA_THANG_XOA}`); // giấy tờ đã xoá hẳn (ADR-0291) không còn gì để ẩn danh và đã đông cứng
// Liên hệ không có cột erased_at: "đã xoá" = dấu + đóng hiệu lực (đã đóng thì giữ ngày đóng cũ; chưa tới ngày bắt đầu thì đóng đúng ngày bắt đầu — CHECK valid_to >= valid_from).
const AN_DANH_LIEN_HE = defineSql("parties", "an_danh_lien_he",
  `UPDATE pty_contact_point SET value = '${DAU_LIEN_HE.value}', value_normalized = '${DAU_LIEN_HE.normalized}', label = NULL, is_primary = 0,
     valid_to_date = CASE WHEN valid_to_date IS NOT NULL THEN valid_to_date WHEN valid_from_date > ?5 THEN valid_from_date ELSE ?5 END,
     updated_at = ?3, updated_by = ?2
   WHERE party_id IN ${TAP_HO_SO}
     AND NOT (value = '${DAU_LIEN_HE.value}' AND value_normalized = '${DAU_LIEN_HE.normalized}' AND valid_to_date IS NOT NULL) AND ${DA_THANG_XOA}`);
const AN_DANH_NGUOI = defineSql("parties", "an_danh_nguoi",
  `UPDATE pty_person SET birth_date = NULL,
     family_name = CASE WHEN ${GIU_TEN_CUA_PHIEU} THEN family_name ELSE NULL END,
     middle_name = CASE WHEN ${GIU_TEN_CUA_PHIEU} THEN middle_name ELSE NULL END,
     given_name = CASE WHEN ${GIU_TEN_CUA_PHIEU} THEN given_name ELSE '${DAU_TEN}' END,
     updated_at = ?3, updated_by = ?2
   WHERE party_id IN ${TAP_HO_SO} AND party_id NOT IN (SELECT h.id FROM pty_party h WHERE h.purged_at IS NOT NULL) AND ${DA_THANG_XOA}`);
const AN_DANH_TEN_HO_SO = defineSql("parties", "an_danh_ten_ho_so",
  `UPDATE pty_party SET display_name = '${DAU_TEN}', updated_at = ?3, updated_by = ?2
   WHERE id IN ${TAP_HO_SO} AND purged_at IS NULL AND (SELECT name_kept FROM pty_erasure_request WHERE id = ?1) = 0 AND ${DA_THANG_XOA}`);
// R12: mọi tệp chưa quyết xoá của tập hồ sơ — theo hồ sơ nhận tệp HOẶC theo dòng nối tới giấy tờ của tập hồ sơ (không phân biệt loại nối). Xoá kho R2 làm SAU lô (route).
const AN_DANH_TEP = defineSql("parties", "an_danh_tep",
  `UPDATE pty_attachment SET purged_at = ?3, purge_reason = '${LY_DO_XOA_TEP_PHIEU}', content_hash = NULL, updated_at = ?3, updated_by = ?2
   WHERE purged_at IS NULL
     AND (party_id IN ${TAP_HO_SO}
          OR id IN (SELECT l.attachment_id FROM pty_attachment_link l JOIN pty_person_document d ON l.target_kind = 'PERSON_DOCUMENT' AND d.id = l.target_id
                    WHERE d.party_id IN ${TAP_HO_SO}))
     AND ${DA_THANG_XOA}`);

// Xem trước (số đếm thôi — không giá trị nào): ?1 = hồ sơ chính.
const XEM_TRUOC_XOA = defineSql("parties", "erasure_preview_counts",
  `SELECT
     (SELECT count(*) FROM pty_person_document d WHERE d.party_id IN ${TAP_HO_SO_TU(1)} AND d.erased_at IS NULL AND d.purged_at IS NULL) AS giay_to,
     (SELECT count(*) FROM pty_self_submission s WHERE s.party_id IN ${TAP_HO_SO_TU(1)} AND s.erased_at IS NULL) AS phieu_tu_khai,
     (SELECT count(*) FROM pty_contact_point c WHERE c.party_id IN ${TAP_HO_SO_TU(1)}
        AND NOT (c.value = '${DAU_LIEN_HE.value}' AND c.value_normalized = '${DAU_LIEN_HE.normalized}' AND c.valid_to_date IS NOT NULL)) AS lien_he,
     (SELECT count(*) FROM pty_person p WHERE p.party_id IN ${TAP_HO_SO_TU(1)} AND p.birth_date IS NOT NULL) AS co_ngay_sinh,
     (SELECT count(*) FROM pty_attachment a WHERE a.purged_at IS NULL
        AND (a.party_id IN ${TAP_HO_SO_TU(1)}
             OR a.id IN (SELECT l.attachment_id FROM pty_attachment_link l JOIN pty_person_document d ON l.target_kind = 'PERSON_DOCUMENT' AND d.id = l.target_id
                         WHERE d.party_id IN ${TAP_HO_SO_TU(1)}))) AS tep`);
// Tệp đã quyết xoá mà kho chưa xoá của tập hồ sơ — route lấy khoá kho để xoá R2 sau lô (storage_key chỉ để xoá, KHÔNG ra DTO).
const TEP_CHO_XOA_CUA_PHIEU = defineSql("parties", "list_attachments_pending_purge_of_party",
  `SELECT id, party_id, storage_key, purged_at, purge_reason, created_at FROM pty_attachment
   WHERE purged_at IS NOT NULL AND r2_deleted_at IS NULL
     AND (party_id IN ${TAP_HO_SO_TU(1)}
          OR id IN (SELECT l.attachment_id FROM pty_attachment_link l JOIN pty_person_document d ON l.target_kind = 'PERSON_DOCUMENT' AND d.id = l.target_id
                    WHERE d.party_id IN ${TAP_HO_SO_TU(1)}))
   ORDER BY created_at, id LIMIT 500`);

// ---- Ảnh hết lý do giữ (đ6, 5.25): HÌNH CHIẾU ĐỌC tính lúc mở (không bảng, không Cron). Còn lý do giữ khi có ít nhất một dòng nối tới (a) giấy tờ người / tổ chức HIỆN HÀNH
// (chưa huỷ, chưa ẩn danh, không dòng gia hạn chưa huỷ) còn hạn VÀ chủ còn ít nhất một vai chưa đóng, hoặc (b) phiếu tự khai đang chờ. `n` = số thứ tự tham số mang
// "hôm nay giờ VN" — MỘT hàm cho cả câu đọc lẫn lính gác của câu quyết xoá (tránh lệch số tham số giữa hai câu). Bí danh `a` = pty_attachment ở cả hai câu.
const VAI_CON = (n: number): string => `EXISTS (SELECT 1 FROM pty_party_role r WHERE r.party_id = d.party_id AND (r.valid_to_date IS NULL OR r.valid_to_date >= ?${n}))`;
const DONG_NOI_NGUOI = (dieuKien: string): string =>
  `EXISTS (SELECT 1 FROM pty_attachment_link l JOIN pty_person_document d ON l.target_kind = 'PERSON_DOCUMENT' AND d.id = l.target_id WHERE l.attachment_id = a.id AND ${dieuKien})`;
const DONG_NOI_TO_CHUC = (dieuKien: string): string =>
  `EXISTS (SELECT 1 FROM pty_attachment_link l JOIN pty_organization_document d ON l.target_kind = 'ORG_DOCUMENT' AND d.id = l.target_id WHERE l.attachment_id = a.id AND ${dieuKien})`;
const DONG_NOI_PHIEU = (dieuKien: string): string =>
  `EXISTS (SELECT 1 FROM pty_attachment_link l JOIN pty_self_submission s ON l.target_kind = 'SELF_SUBMISSION' AND s.id = l.target_id WHERE l.attachment_id = a.id AND ${dieuKien})`;
const CHUA_GIA_HAN_NGUOI = "NOT EXISTS (SELECT 1 FROM pty_person_document n WHERE n.previous_id = d.id AND n.voided_at IS NULL)";
const CHUA_GIA_HAN_TO_CHUC = "NOT EXISTS (SELECT 1 FROM pty_organization_document n WHERE n.previous_id = d.id AND n.voided_at IS NULL)";
// ADR-0247 (sửa 2026-12-08): KHÔNG có ngoại lệ «giữ ảnh» cho giấy tờ ở «Dữ liệu đã xoá». Dòng ở đó luôn là dòng đã huỷ, nên ảnh theo đúng Hiến chương 5.25: vào hàng «ảnh cần xoá»
// với lý do DA_HUY như mọi dòng đã huỷ khác.
const GIU_ANH = (n: number): string => [
  DONG_NOI_NGUOI(`d.voided_at IS NULL AND d.erased_at IS NULL AND ${CHUA_GIA_HAN_NGUOI} AND (d.expiry_date IS NULL OR d.expiry_date >= ?${n}) AND ${VAI_CON(n)}`),
  DONG_NOI_TO_CHUC(`d.voided_at IS NULL AND ${CHUA_GIA_HAN_TO_CHUC} AND (d.expiry_date IS NULL OR d.expiry_date >= ?${n}) AND ${VAI_CON(n)}`),
  DONG_NOI_PHIEU("s.status = 'CHO_XAC_MINH'"),
].join("\n OR ");
// Mã lý do (thứ tự ưu tiên khớp luật thuần `lyDoXoaAnh`): HET_QUAN_HE, DA_AN_DANH, DA_HUY, DA_GIA_HAN, HET_HAN, PHIEU_DA_XU_LY, KHONG_NOI. ?1 = hôm nay.
const LY_DO_ANH = `CASE
  WHEN ${DONG_NOI_NGUOI(`NOT ${VAI_CON(1)}`)} OR ${DONG_NOI_TO_CHUC(`NOT ${VAI_CON(1)}`)} THEN 'HET_QUAN_HE'
  WHEN ${DONG_NOI_NGUOI("d.erased_at IS NOT NULL")} THEN 'DA_AN_DANH'
  WHEN ${DONG_NOI_NGUOI("d.voided_at IS NOT NULL")} OR ${DONG_NOI_TO_CHUC("d.voided_at IS NOT NULL")} THEN 'DA_HUY'
  WHEN ${DONG_NOI_NGUOI(`NOT ${CHUA_GIA_HAN_NGUOI}`)} OR ${DONG_NOI_TO_CHUC(`NOT ${CHUA_GIA_HAN_TO_CHUC}`)} THEN 'DA_GIA_HAN'
  WHEN ${DONG_NOI_NGUOI("d.expiry_date < ?1")} OR ${DONG_NOI_TO_CHUC("d.expiry_date < ?1")} THEN 'HET_HAN'
  WHEN ${DONG_NOI_PHIEU("s.status <> 'CHO_XAC_MINH'")} THEN 'PHIEU_DA_XU_LY'
  ELSE 'KHONG_NOI' END`;
const LIST_ANH_HET_GIU = defineSql("parties", "list_attachments_without_keep_reason",
  `SELECT a.id, a.party_id, a.storage_key, a.created_at, p.display_name AS ten_ho_so,
     EXISTS (SELECT 1 FROM v_pty_party_trash x WHERE x.party_id = a.party_id) AS ho_so_da_xoa,
     COALESCE(
       (SELECT t.name FROM pty_attachment_link l JOIN pty_person_document d ON l.target_kind = 'PERSON_DOCUMENT' AND d.id = l.target_id
          JOIN pty_person_document_type t ON t.code = d.document_type_code WHERE l.attachment_id = a.id ORDER BY l.created_at, l.target_id LIMIT 1),
       (SELECT t.name FROM pty_attachment_link l JOIN pty_organization_document d ON l.target_kind = 'ORG_DOCUMENT' AND d.id = l.target_id
          JOIN pty_organization_document_type t ON t.code = d.document_type_code WHERE l.attachment_id = a.id ORDER BY l.created_at, l.target_id LIMIT 1)) AS loai_giay_to,
     ${LY_DO_ANH} AS ly_do
   FROM pty_attachment a JOIN pty_party p ON p.id = a.party_id
   WHERE a.purged_at IS NULL AND a.stored_at IS NOT NULL AND NOT (${GIU_ANH(1)})
     AND a.party_id NOT IN (SELECT value FROM json_each(?2))
   ORDER BY a.created_at, a.id LIMIT 500`);
// ?2 = mảng JSON mã hồ sơ NGOÀI phạm vi người bấm (lọc trong SQL để trần 500 không bị hồ sơ ngoài phạm vi chiếm hết — vòng sửa 1, m-3).
// Lính gác: đến lúc bấm tệp vẫn hết lý do giữ (đã có lại lý do giữ giữa lúc đọc danh sách và lúc bấm ⇒ 0 dòng). ?1 tệp, ?2 người, ?3 lúc, ?4 hôm nay.
const DAT_CHO_XOA_ANH_HET_GIU = defineSql("parties", "purge_attachment_without_keep_reason",
  `UPDATE pty_attachment AS a SET purged_at = ?3, purge_reason = '${LY_DO_XOA_TEP_HET_GIU}', content_hash = NULL, updated_at = ?3, updated_by = ?2
   WHERE a.id = ?1 AND a.purged_at IS NULL AND a.stored_at IS NOT NULL AND NOT (${GIU_ANH(4)})`);

// ---- Xử lý phiếu (route /api/parties/phieu-xoa*; ô party.erasure.process) ---------------------------------------------------------------------------------
export interface PhieuXoaCoTenRow extends PhieuXoaRow { display_name: string }
const COT_PHIEU_XOA_P = COT_PHIEU_XOA.split(", ").map((c) => `r.${c}`).join(", ");
const FIND_PHIEU_XOA_TEN = defineSql("parties", "find_erasure_request_named",
  `SELECT ${COT_PHIEU_XOA_P}, p.display_name FROM pty_erasure_request r JOIN pty_party p ON p.id = r.party_id WHERE r.id = ?1`);
const LIST_PHIEU_XOA_CHO_TEN = defineSql("parties", "list_pending_erasure_requests_named",
  `SELECT ${COT_PHIEU_XOA_P}, p.display_name FROM pty_erasure_request r JOIN pty_party p ON p.id = r.party_id WHERE r.status = 'CHO_XU_LY'
   ORDER BY (r.due_at IS NOT NULL AND r.due_at <= ?1) DESC, r.created_at, r.id LIMIT 5000`);
// Đã xử lý (thực hiện / từ chối / rút), mới nhất trước. Trần đọc 200 dòng để lọc cấp bậc rồi cắt 50 (khuôn hàng chờ xác minh).
const LIST_PHIEU_XOA_DA_XU_LY = defineSql("parties", "list_processed_erasure_requests",
  `SELECT ${COT_PHIEU_XOA} FROM pty_erasure_request WHERE status <> 'CHO_XU_LY' ORDER BY decided_at DESC, id DESC LIMIT 200`);
const DEM_HO_SO_GOP_VAO = defineSql("parties", "count_profiles_merged_into", "SELECT count(*) AS n FROM pty_party WHERE merged_into_id = ?1");
const TEP_CHO_XOA_LY_DO_PHIEU = defineSql("parties", "list_attachments_pending_purge_by_erasure",
  `SELECT id, party_id, storage_key, purged_at, purge_reason, created_at FROM pty_attachment
   WHERE purged_at IS NOT NULL AND r2_deleted_at IS NULL AND purge_reason IN ('${LY_DO_XOA_TEP_PHIEU}', '${LY_DO_XOA_TEP_HET_GIU}') ORDER BY created_at, id LIMIT 100`); // 100 mỗi lượt (m-2)
// Gộp bị chặn khi hồ sơ nào trong hai hồ sơ đang có / đã thực hiện phiếu xoá (ruling R16; lớp hai là trigger party_merge_erasure).
const CO_PHIEU_XOA_CHO_HOAC_DA = defineSql("parties", "count_open_or_done_erasure_requests",
  "SELECT count(*) AS n FROM pty_erasure_request WHERE party_id IN (?1, ?2) AND status IN ('CHO_XU_LY', 'DA_THUC_HIEN')");
export const timPhieuXoaCoTen = (db: D1Database, id: string): Promise<PhieuXoaCoTenRow | null> => db.prepare(FIND_PHIEU_XOA_TEN).bind(id).first<PhieuXoaCoTenRow>();
export async function listPhieuXoaChoCoTen(db: D1Database, nowIso: string): Promise<PhieuXoaCoTenRow[]> {
  return (await db.prepare(LIST_PHIEU_XOA_CHO_TEN).bind(nowIso).all<PhieuXoaCoTenRow>()).results;
}
export async function listPhieuXoaDaXuLy(db: D1Database): Promise<PhieuXoaRow[]> {
  return (await db.prepare(LIST_PHIEU_XOA_DA_XU_LY).all<PhieuXoaRow>()).results;
}
export async function demHoSoGopVao(db: D1Database, partyId: string): Promise<number> {
  return (await db.prepare(DEM_HO_SO_GOP_VAO).bind(partyId).first<{ n: number }>())?.n ?? 0;
}
export async function tepChoXoaLyDoPhieu(db: D1Database): Promise<TepCanXoaRow[]> {
  return (await db.prepare(TEP_CHO_XOA_LY_DO_PHIEU).all<TepCanXoaRow>()).results;
}
export async function coPhieuXoaChoHoacDa(db: D1Database, a: string, b: string): Promise<boolean> {
  return ((await db.prepare(CO_PHIEU_XOA_CHO_HOAC_DA).bind(a, b).first<{ n: number }>())?.n ?? 0) > 0;
}

export const timPhieuXoa = (db: D1Database, id: string): Promise<PhieuXoaRow | null> => db.prepare(FIND_PHIEU_XOA).bind(id).first<PhieuXoaRow>();
/** `nowIso` = bây giờ (ISO UTC) để đưa phiếu quá hạn lên đầu. */
export async function listPhieuXoaCho(db: D1Database, nowIso: string): Promise<PhieuXoaRow[]> {
  return (await db.prepare(LIST_PHIEU_XOA_CHO).bind(nowIso).all<PhieuXoaRow>()).results;
}
export async function listPhieuXoaCuaHoSo(db: D1Database, partyId: string): Promise<PhieuXoaRow[]> {
  return (await db.prepare(LIST_PHIEU_XOA_CUA_HO_SO).bind(partyId).all<PhieuXoaRow>()).results;
}
export async function listPhieuChuaChepNgoai(db: D1Database): Promise<{ id: string; party_id: string; decided_at: string }[]> {
  return (await db.prepare(LIST_PHIEU_CHUA_CHEP_NGOAI).all<{ id: string; party_id: string; decided_at: string }>()).results;
}
export async function demXemTruocXoa(db: D1Database, partyId: string): Promise<XemTruocXoa> {
  const r = await db.prepare(XEM_TRUOC_XOA).bind(partyId).first<{ giay_to: number; phieu_tu_khai: number; lien_he: number; co_ngay_sinh: number; tep: number }>();
  return { giayTo: r?.giay_to ?? 0, phieuTuKhai: r?.phieu_tu_khai ?? 0, lienHe: r?.lien_he ?? 0, coNgaySinh: (r?.co_ngay_sinh ?? 0) > 0, tep: r?.tep ?? 0 };
}
export async function tepChoXoaCuaPhieu(db: D1Database, partyId: string): Promise<TepCanXoaRow[]> {
  return (await db.prepare(TEP_CHO_XOA_CUA_PHIEU).bind(partyId).all<TepCanXoaRow>()).results;
}
export async function listAnhHetLyDoGiu(db: D1Database, homNay: string, hoSoNgoaiPham: readonly string[] = []): Promise<AnhHetGiuRow[]> {
  return (await db.prepare(LIST_ANH_HET_GIU).bind(homNay, JSON.stringify(hoSoNgoaiPham)).all<AnhHetGiuRow>()).results;
}

export const guiPhieuXoaStatement = (db: D1Database, v: { id: string; partyId: string; actorId: string; at: string }): D1PreparedStatement =>
  db.prepare(GUI_PHIEU_XOA).bind(v.id, v.partyId, v.actorId, v.at);
export const rutPhieuTuKhaiKhiGuiXoaStatement = (db: D1Database, v: { phieuXoaId: string; partyId: string; actorId: string; at: string }): D1PreparedStatement =>
  db.prepare(RUT_PHIEU_TU_KHAI_KHI_GUI_XOA).bind(v.phieuXoaId, v.partyId, v.actorId, v.at);
export const rutPhieuXoaStatement = (db: D1Database, v: { id: string; actorId: string; at: string }): D1PreparedStatement =>
  db.prepare(RUT_PHIEU_XOA).bind(v.id, v.actorId, v.at);
export const quyetPhieuXoaStatement = (db: D1Database, v: { id: string; actorId: string; at: string; giuTen: boolean; phanGiuLai: string }): D1PreparedStatement =>
  db.prepare(QUYET_PHIEU_XOA).bind(v.id, v.actorId, v.at, v.giuTen ? 1 : 0, v.phanGiuLai);
/** Đặt NGAY SAU câu quyết trong lô Thực hiện: nếu câu quyết thua thì ném lỗi `erasure_status_one_way` và D1 huỷ cả lô (câu sổ phiên của auth không chạy). Cùng ?1 ?2 ?3 với câu quyết. */
export const chanLoNeuThuaXoaStatement = (db: D1Database, v: { id: string; actorId: string; at: string }): D1PreparedStatement =>
  db.prepare(CHAN_LO_NEU_THUA_XOA).bind(v.id, v.actorId, v.at);
export const tuChoiPhieuXoaStatement = (db: D1Database, v: { id: string; actorId: string; at: string; lyDo: string }): D1PreparedStatement =>
  db.prepare(TU_CHOI_PHIEU_XOA).bind(v.id, v.actorId, v.at, v.lyDo);
export const danhDauOffsiteStatement = (db: D1Database, v: { id: string; at: string }): D1PreparedStatement => db.prepare(DANH_DAU_OFFSITE).bind(v.id, v.at);
/** Tám câu ẩn danh theo thứ tự CỐ ĐỊNH; đặt SAU `quyetPhieuXoaStatement` trong CÙNG một lô. Mỗi câu mang lính gác DA_THANG_XOA: câu quyết thua ⇒ mọi câu ở đây changes = 0.
 *  `actorId` / `at` PHẢI bằng đúng hai giá trị đã truyền cho câu quyết (lính gác so decided_by / decided_at). Chỉ route thực hiện được gọi (rào src/xoa-mot-lenh-co-ten.test.ts). */
export function anDanhStatements(db: D1Database, v: { id: string; partyId: string; actorId: string; at: string; homNay: string }): D1PreparedStatement[] {
  const b4 = (sql: string): D1PreparedStatement => db.prepare(sql).bind(v.id, v.actorId, v.at, v.partyId);
  return [
    b4(AN_DANH_RUT_PHIEU_CHO),
    b4(AN_DANH_PHIEU_TU_KHAI),
    b4(AN_DANH_XAC_MINH_LAI),
    b4(AN_DANH_GIAY_TO),
    db.prepare(AN_DANH_LIEN_HE).bind(v.id, v.actorId, v.at, v.partyId, v.homNay),
    b4(AN_DANH_NGUOI),
    b4(AN_DANH_TEN_HO_SO),
    b4(AN_DANH_TEP),
  ];
}
export const datChoXoaAnhHetGiuStatement = (db: D1Database, v: { tepId: string; actorId: string; at: string; homNay: string }): D1PreparedStatement =>
  db.prepare(DAT_CHO_XOA_ANH_HET_GIU).bind(v.tepId, v.actorId, v.at, v.homNay);

// ---- Tệp chờ của phiếu đăng ký (ADR-0208 Đ1, Đ2, Đ5, Đ7; migration 0171) — bảng pty_registration_attachment. Chỉ parties ghi; khoá kho và băm là N3, không ra DTO/nhật ký. ----
const INSERT_TEP_CHO = defineSql(
  "parties",
  "insert_registration_attachment",
  `INSERT INTO pty_registration_attachment (id, registration_id, slot, storage_key, content_kind, byte_size, content_hash, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?8, ?9
   WHERE ?10 IS NULL OR (SELECT count(*) FROM pty_registration_attachment WHERE registration_id = ?2) < ?10`,
);
const GO_TEP_CHO_CUA_O = defineSql(
  "parties",
  "purge_registration_attachment_slot",
  `UPDATE pty_registration_attachment SET purged_at = ?3, purge_reason = ?4, content_hash = NULL, updated_at = ?3
   WHERE registration_id = ?1 AND slot = ?2 AND purged_at IS NULL AND transferred_at IS NULL
     AND id <> ?5 AND EXISTS (SELECT 1 FROM pty_registration_attachment WHERE id = ?5)`,   // chỉ gỡ tệp cũ KHI tệp mới đã được chèn (trần phiếu có thể từ chối câu chèn)
);
// Người đăng ký tự gỡ tệp chờ của MỘT ô (đợt 2 Task 8): chỉ chạy khi câu liền trước trong lô (dòng lịch sử `GO_TEP` của dang-ky, có điều kiện trạng thái phiếu) đã đổi dòng.
const GO_TEP_CHO_CUA_O_NEU_TRUOC_DOI = defineSql(
  "parties",
  "purge_registration_attachment_slot_if_prev",
  `UPDATE pty_registration_attachment SET purged_at = ?3, purge_reason = ?4, content_hash = NULL, updated_at = ?3
   WHERE registration_id = ?1 AND slot = ?2 AND purged_at IS NULL AND transferred_at IS NULL AND changes() > 0`,
);
export const goTepChoCuaONeuTruocDoiStatement = (db: D1Database, v: { registrationId: string; slot: string; at: string; lyDo: string }): D1PreparedStatement =>
  db.prepare(GO_TEP_CHO_CUA_O_NEU_TRUOC_DOI).bind(v.registrationId, v.slot, v.at, v.lyDo);
const GO_TEP_CHO_CUA_PHIEU = defineSql(
  "parties",
  "purge_registration_attachment_all",
  `UPDATE pty_registration_attachment SET purged_at = ?2, purge_reason = ?3, content_hash = NULL, updated_at = ?2
   WHERE registration_id = ?1 AND purged_at IS NULL AND transferred_at IS NULL`,
);
const MARK_TEP_CHO_STORED = defineSql(
  "parties",
  "mark_registration_attachment_stored",
  "UPDATE pty_registration_attachment SET stored_at = ?2, updated_at = ?2 WHERE id = ?1 AND stored_at IS NULL AND purged_at IS NULL",
);
const FIND_TEP_CHO_TRUNG = defineSql(
  "parties",
  "find_registration_attachment_same_hash",
  `SELECT id, storage_key, stored_at FROM pty_registration_attachment
   WHERE registration_id = ?1 AND slot = ?2 AND content_hash = ?3 AND purged_at IS NULL AND transferred_at IS NULL`,
);
const DEM_TEP_CHO = defineSql(
  "parties",
  "count_registration_attachment",
  "SELECT count(*) AS n FROM pty_registration_attachment WHERE registration_id = ?1",
);
const TEP_CHO_THEO_O = defineSql(
  "parties",
  "registration_attachment_by_slot",
  `SELECT slot, stored_at FROM pty_registration_attachment
   WHERE registration_id = ?1 AND purged_at IS NULL AND transferred_at IS NULL ORDER BY slot, created_at`,
);
const TEP_CHO_DA_GO = defineSql(
  "parties",
  "registration_attachment_purged_pending_r2",
  `SELECT id, storage_key FROM pty_registration_attachment
   WHERE registration_id = ?1 AND purged_at IS NOT NULL AND r2_deleted_at IS NULL AND transferred_at IS NULL ORDER BY created_at, id`,
);
const MARK_TEP_CHO_R2_DELETED = defineSql(
  "parties",
  "mark_registration_attachment_r2_deleted",
  "UPDATE pty_registration_attachment SET r2_deleted_at = ?2, updated_at = ?2 WHERE id = ?1 AND purged_at IS NOT NULL AND r2_deleted_at IS NULL AND transferred_at IS NULL",
);
// Ô của phần tổ chức lấy từ MỘT nguồn (src/shared/dang-ky-o-tep.ts, ADR-0233): GPKD, giấy phép thêm, «Tệp khác của tổ chức». Mã ô đã qua khuôn [A-Z0-9_] (CHECK 0171) nên ghép vào câu tĩnh an toàn.
// Nối lúc duyệt: giấy phép thêm → dòng giấy phép thêm ?6 (chỉ khi có); mọi ô tổ chức khác (GPKD, «Tệp khác của tổ chức») → dòng GPKD ?5 (ADR-0233 Đ2).
const SQL_O_TO_CHUC = O_TEP_TO_CHUC.map((o) => {
  if (!/^[A-Z0-9_]+$/.test(o)) throw new Error("mã ô tệp sai khuôn");
  return `'${o}'`;
}).join(", ");
// Lúc duyệt (ADR-0208 Đ5): chèn dòng pty_attachment DÙNG LẠI mã và khoá kho của dòng chờ; nối vào dòng giấy tờ vừa tạo; đánh dấu đã chuyển + băm về rỗng; phần còn lại (chưa lưu) nhận quyết gỡ.
// Ô của PHẦN TỔ CHỨC (GPKD, GIAY_PHEP_THEM — ADR-0212 Đ4) KHÔNG BAO GIỜ đi về hồ sơ người: ba câu của hồ sơ người lọc chúng ra (nợ Task 5 → Task 7); ba câu `…_org` dưới đây chuyển chúng
// sang hồ sơ TỔ CHỨC, nối dòng giấy tờ tổ chức đúng loại.
const CHUYEN_TEP_CHO_CHEN = defineSql(
  "parties",
  "transfer_registration_attachment_insert",
  `INSERT INTO pty_attachment (id, party_id, storage_key, content_kind, byte_size, content_hash, stored_at, created_at, created_by, updated_at, updated_by)
   SELECT id, ?2, storage_key, content_kind, byte_size, content_hash, stored_at, ?3, ?4, ?3, ?4 FROM pty_registration_attachment
   WHERE registration_id = ?1 AND stored_at IS NOT NULL AND purged_at IS NULL AND transferred_at IS NULL AND slot NOT IN (${SQL_O_TO_CHUC})`,
);
const CHUYEN_TEP_CHO_NOI = defineSql(
  "parties",
  "transfer_registration_attachment_link",
  `INSERT INTO pty_attachment_link (attachment_id, target_kind, target_id, created_at, created_by, updated_at, updated_by)
   SELECT id, 'PERSON_DOCUMENT', ?2, ?3, ?4, ?3, ?4 FROM pty_registration_attachment
   WHERE registration_id = ?1 AND stored_at IS NOT NULL AND purged_at IS NULL AND transferred_at IS NULL AND slot NOT IN (${SQL_O_TO_CHUC})`,
);
const CHUYEN_TEP_CHO_DANH_DAU = defineSql(
  "parties",
  "transfer_registration_attachment_mark",
  `UPDATE pty_registration_attachment SET transferred_at = ?2, content_hash = NULL, updated_at = ?2, updated_by = ?3
   WHERE registration_id = ?1 AND stored_at IS NOT NULL AND purged_at IS NULL AND transferred_at IS NULL AND slot NOT IN (${SQL_O_TO_CHUC})`,
);
// Tệp của phần tổ chức → hồ sơ tổ chức ?2. Ô GPKD nối dòng GPKD ?5; ô GIAY_PHEP_THEM nối dòng giấy phép thêm ?6 — CHỈ khi có dòng đó (không khai giấy phép thêm ⇒ ảnh ở lại, câu gỡ phần còn
// lại của lô quyết gỡ). Cùng điều kiện ở cả ba câu ⇒ cùng tập dòng.
const DIEU_KIEN_TEP_TO_CHUC = `registration_id = ?1 AND stored_at IS NOT NULL AND purged_at IS NULL AND transferred_at IS NULL
     AND slot IN (${SQL_O_TO_CHUC}) AND (slot <> 'GIAY_PHEP_THEM' OR ?6 IS NOT NULL) AND (slot = 'GIAY_PHEP_THEM' OR ?5 IS NOT NULL)`; // ADR-0256: không dòng GPKD ⇒ không chuyển tệp ô GPKD
const CHUYEN_TEP_CHO_CHEN_TO_CHUC = defineSql(
  "parties",
  "transfer_registration_attachment_insert_org",
  `INSERT INTO pty_attachment (id, party_id, storage_key, content_kind, byte_size, content_hash, stored_at, created_at, created_by, updated_at, updated_by)
   SELECT id, ?2, storage_key, content_kind, byte_size, content_hash, stored_at, ?3, ?4, ?3, ?4 FROM pty_registration_attachment
   WHERE ${DIEU_KIEN_TEP_TO_CHUC}`,
);
const CHUYEN_TEP_CHO_NOI_TO_CHUC = defineSql(
  "parties",
  "transfer_registration_attachment_link_org",
  `INSERT INTO pty_attachment_link (attachment_id, target_kind, target_id, created_at, created_by, updated_at, updated_by)
   SELECT id, 'ORG_DOCUMENT', CASE slot WHEN 'GIAY_PHEP_THEM' THEN ?6 ELSE ?5 END, ?3, ?4, ?3, ?4 FROM pty_registration_attachment
   WHERE ${DIEU_KIEN_TEP_TO_CHUC} AND ?2 IS NOT NULL`,
);
const CHUYEN_TEP_CHO_DANH_DAU_TO_CHUC = defineSql(
  "parties",
  "transfer_registration_attachment_mark_org",
  `UPDATE pty_registration_attachment SET transferred_at = ?3, content_hash = NULL, updated_at = ?3, updated_by = ?4
   WHERE ${DIEU_KIEN_TEP_TO_CHUC} AND ?2 IS NOT NULL`,
);

export const insertTepChoStatement = (
  db: D1Database,
  v: { id: string; registrationId: string; slot: string; key: string; loai: LoaiTep; kichThuoc: number; bam: string; at: string; actorRef: string; toiDa: number | null },
): D1PreparedStatement => db.prepare(INSERT_TEP_CHO).bind(v.id, v.registrationId, v.slot, v.key, v.loai, v.kichThuoc, v.bam, v.at, v.actorRef, v.toiDa);
export const goTepChoCuaOStatement = (db: D1Database, v: { registrationId: string; slot: string; at: string; lyDo: string; tepMoiId: string }): D1PreparedStatement =>
  db.prepare(GO_TEP_CHO_CUA_O).bind(v.registrationId, v.slot, v.at, v.lyDo, v.tepMoiId);
export const goTepChoCuaPhieuStatement = (db: D1Database, v: { registrationId: string; at: string; lyDo: string }): D1PreparedStatement =>
  db.prepare(GO_TEP_CHO_CUA_PHIEU).bind(v.registrationId, v.at, v.lyDo);
export async function markTepChoStored(db: D1Database, id: string, at: string): Promise<number> {
  return (await db.prepare(MARK_TEP_CHO_STORED).bind(id, at).run()).meta.changes ?? 0;
}
export interface TepChoTrungRow { id: string; storage_key: string; stored_at: string | null }
export const findTepChoTrung = (db: D1Database, registrationId: string, slot: string, bam: string): Promise<TepChoTrungRow | null> =>
  db.prepare(FIND_TEP_CHO_TRUNG).bind(registrationId, slot, bam).first<TepChoTrungRow>();
export async function demTepChoCuaPhieu(db: D1Database, registrationId: string): Promise<number> {
  return (await db.prepare(DEM_TEP_CHO).bind(registrationId).first<{ n: number }>())?.n ?? 0;
}
export async function tepChoTheoO(db: D1Database, registrationId: string): Promise<{ slot: string; stored_at: string | null }[]> {
  return (await db.prepare(TEP_CHO_THEO_O).bind(registrationId).all<{ slot: string; stored_at: string | null }>()).results;
}
export async function tepChoDaGoCanXoaKho(db: D1Database, registrationId: string): Promise<{ id: string; storage_key: string }[]> {
  return (await db.prepare(TEP_CHO_DA_GO).bind(registrationId).all<{ id: string; storage_key: string }>()).results;
}
export async function markTepChoR2Deleted(db: D1Database, id: string, at: string): Promise<number> {
  return (await db.prepare(MARK_TEP_CHO_R2_DELETED).bind(id, at).run()).meta.changes ?? 0;
}
export const chuyenTepChoStatements = (db: D1Database, v: { registrationId: string; partyId: string; documentId: string; approverId: string; at: string }): D1PreparedStatement[] => [
  db.prepare(CHUYEN_TEP_CHO_CHEN).bind(v.registrationId, v.partyId, v.at, v.approverId),
  db.prepare(CHUYEN_TEP_CHO_NOI).bind(v.registrationId, v.documentId, v.at, v.approverId),
  db.prepare(CHUYEN_TEP_CHO_DANH_DAU).bind(v.registrationId, v.at, v.approverId),
];
export const chuyenTepChoToChucStatements = (
  db: D1Database, v: { registrationId: string; orgPartyId: string; gpkdDocId: string | null; extraDocId: string | null; approverId: string; at: string },
): D1PreparedStatement[] => {
  const tham = [v.registrationId, v.orgPartyId, v.at, v.approverId, v.gpkdDocId, v.extraDocId] as const;
  return [CHUYEN_TEP_CHO_CHEN_TO_CHUC, CHUYEN_TEP_CHO_NOI_TO_CHUC, CHUYEN_TEP_CHO_DANH_DAU_TO_CHUC].map((q) => db.prepare(q).bind(...tham));
};

// ---- Bước xác minh phiếu đăng ký (ADR-0207 Đ2, ADR-0208 Đ3, ADR-0210 Đ1; đợt 1 Task 6) ----
const HO_SO_THEO_SO = defineSql(
  "parties",
  "party_ids_by_document_number",
  "SELECT DISTINCT d.party_id AS id FROM pty_person_document d WHERE d.number_key = ?1 AND d.voided_at IS NULL AND d.erased_at IS NULL",
);
/** Mã hồ sơ cá nhân đang giữ một dòng giấy tờ CÒN HIỆU LỰC (chưa huỷ, chưa ẩn danh) mang đúng số chuẩn hoá. Chỉ mã, không số. */
export async function maHoSoTheoSoGiayTo(db: D1Database, numberKey: string): Promise<string[]> {
  return (await db.prepare(HO_SO_THEO_SO).bind(numberKey).all<{ id: string }>()).results.map((r) => r.id);
}
const MUC_XAC_MINH_BAT_BUOC = defineSql(
  "parties",
  "verification_requirement_of_kind",
  "SELECT item_kind, item_code FROM v_pty_verification_requirement WHERE subject_kind = ?1 ORDER BY item_kind, item_code",
);
export async function mucXacMinhBatBuocCua(db: D1Database, subjectKind: "PERSON" | "ORGANIZATION"): Promise<{ item_kind: string; item_code: string }[]> {
  return (await db.prepare(MUC_XAC_MINH_BAT_BUOC).bind(subjectKind).all<{ item_kind: string; item_code: string }>()).results;
}
// Dấu xác minh (ADR-0210 Đ2, Đ3): đọc DỮ KIỆN từ view công bố rồi đưa qua hàm thuần dùng chung. Chỉ ba màn của Đ3 gọi hàm này (bài src/dau-xac-minh-chi-de-biet.test.ts canh).
const DU_KIEN_XAC_MINH = defineSql(
  "parties",
  "verification_facts_of_parties",
  `SELECT party_id, item_kind, item_code, last_outcome, ever_passed, doc_id, expiry_date, is_partner, anonymized
   FROM v_pty_verification_facts WHERE party_id IN (SELECT value FROM json_each(?1))`,
);
/**
 * Dấu của từng hồ sơ trong `partyIds`. `coTaiKhoan` = tập hồ sơ CÓ tài khoản (do người gọi biết — view không đọc bảng tài khoản); `homNay` = `vnToday` (ngày giờ Việt Nam).
 * Hồ sơ không có trong CSDL hoặc khách lẻ ⇒ null (không hiện dấu).
 */
export async function dauXacMinhTheoHoSo(db: D1Database, partyIds: readonly string[], homNay: string, coTaiKhoan: ReadonlySet<string>): Promise<Map<string, DauXacMinh | null>> {
  const ids = [...new Set(partyIds)];
  const kq = new Map<string, DauXacMinh | null>(ids.map((id) => [id, null]));
  if (ids.length === 0) return kq;
  const hang = (await db.prepare(DU_KIEN_XAC_MINH).bind(JSON.stringify(ids)).all<Record<string, unknown>>()).results;
  const theoHoSo = new Map<string, DuKienXacMinh[]>();
  for (const h of hang) {
    const id = String(h.party_id);
    const ds = theoHoSo.get(id) ?? [];
    ds.push(dkienTuView(h));
    theoHoSo.set(id, ds);
  }
  for (const [id, ds] of theoHoSo) kq.set(id, tinhDauXacMinh(ds, homNay, coTaiKhoan.has(id)));
  return kq;
}
export interface TepChoXemRow { id: string; slot: string; content_kind: string; storage_key: string; stored_at: string | null }
const TEP_CHO_DE_XEM_DS = defineSql(
  "parties",
  "registration_attachment_for_review_list",
  `SELECT id, slot, content_kind, storage_key, stored_at FROM pty_registration_attachment
   WHERE registration_id = ?1 AND purged_at IS NULL AND transferred_at IS NULL AND stored_at IS NOT NULL ORDER BY slot, created_at`,
);
const TEP_CHO_DE_XEM_MOT = defineSql(
  "parties",
  "registration_attachment_for_review_one",
  `SELECT id, slot, content_kind, storage_key, stored_at FROM pty_registration_attachment
   WHERE registration_id = ?1 AND id = ?2 AND purged_at IS NULL AND transferred_at IS NULL AND stored_at IS NOT NULL`,
);
export async function tepChoDeXemDs(db: D1Database, registrationId: string): Promise<TepChoXemRow[]> {
  return (await db.prepare(TEP_CHO_DE_XEM_DS).bind(registrationId).all<TepChoXemRow>()).results;
}
export const tepChoDeXemMot = (db: D1Database, registrationId: string, id: string): Promise<TepChoXemRow | null> =>
  db.prepare(TEP_CHO_DE_XEM_MOT).bind(registrationId, id).first<TepChoXemRow>();
// Gỡ mọi tệp chờ của phiếu CHỈ KHI câu liền trước trong lô đổi đúng dòng (`changes() > 0`): phiếu bị người khác xử lý giữa chừng thì tệp ở lại (Task 6, từ chối).
const GO_TEP_CHO_CUA_PHIEU_NEU_TRUOC_DOI = defineSql(
  "parties",
  "purge_registration_attachment_all_if_prev",
  `UPDATE pty_registration_attachment SET purged_at = ?2, purge_reason = ?3, content_hash = NULL, updated_at = ?2
   WHERE registration_id = ?1 AND purged_at IS NULL AND transferred_at IS NULL AND changes() > 0`,
);
// Tác nhân dọn phiếu đăng ký (ADR-0208 Đ8 việc 3; đợt 1 Task 9) — quét TOÀN BẢNG, không theo một phiếu:
// (a) tệp «tải dở dang» quá mốc (chưa lưu, chưa gỡ, chưa chuyển, tạo trước ?1) ⇒ quyết gỡ TAI_LEN_DO_DANG; điều kiện nằm TRONG câu (tệp vừa lưu xong trong khe không bị đụng);
// (b) mọi tệp đã quyết gỡ mà kho chưa xoá (hàng «chờ xoá» — xoá kho hỏng ở lô trước, hay lần rút thứ hai không chạy lại) ⇒ xoá kho rồi đánh dấu. Không bao giờ chạm dòng đã chuyển.
const GO_TEP_CHO_DO_DANG = defineSql(
  "parties",
  "purge_registration_attachment_stalled",
  `UPDATE pty_registration_attachment SET purged_at = ?2, purge_reason = 'TAI_LEN_DO_DANG', content_hash = NULL, updated_at = ?2
   WHERE stored_at IS NULL AND purged_at IS NULL AND transferred_at IS NULL AND created_at <= ?1`,
);
const TEP_CHO_CHO_XOA_TOAN_BANG = defineSql(
  "parties",
  "registration_attachment_purged_pending_r2_all",
  `SELECT id, storage_key FROM pty_registration_attachment
   WHERE purged_at IS NOT NULL AND r2_deleted_at IS NULL AND transferred_at IS NULL ORDER BY purged_at, id LIMIT ?1`,
);
export async function goTepChoDoDang(db: D1Database, moc: string, at: string): Promise<number> {
  return (await db.prepare(GO_TEP_CHO_DO_DANG).bind(moc, at).run()).meta.changes ?? 0;
}
export async function tepChoChoXoaToanBang(db: D1Database, toiDa: number): Promise<{ id: string; storage_key: string }[]> {
  return (await db.prepare(TEP_CHO_CHO_XOA_TOAN_BANG).bind(toiDa).all<{ id: string; storage_key: string }>()).results;
}
export const goTepChoCuaPhieuNeuTruocDoiStatement = (db: D1Database, v: { registrationId: string; at: string; lyDo: string }): D1PreparedStatement =>
  db.prepare(GO_TEP_CHO_CUA_PHIEU_NEU_TRUOC_DOI).bind(v.registrationId, v.at, v.lyDo);

// ---- Lô DUYỆT phiếu đăng ký (ADR-0207 Đ5; đợt 1 Task 8) ----
// Mọi câu dưới đây là câu CHƯA CHẠY cho lô duyệt do gốc lắp ráp ghép (dang-ky không đọc / ghi bảng pty_*). Mã dòng do người gọi SINH SẴN (dòng xác minh trỏ được tới dòng giấy tờ),
// giá trị đã đọc từ bản khai bất biến TRƯỚC lô; KHÔNG câu nào đọc kết quả câu khác của lô. Câu chốt của dang-ky (trigger dk_decision_guard) làm hỏng CẢ lô khi phiếu không còn hợp lệ,
// nên các câu này không mang điều kiện thắng riêng. Câu chèn có `NOT EXISTS` chỉ để KHÔNG chép trùng vào hồ sơ có sẵn (vai đã mở, liên hệ đã có).
const DK_MO_HO_SO = defineSql("parties", "registration_open_party",
  "INSERT INTO pty_party (id, party_kind, display_name, active, created_at, created_by, updated_at, updated_by) VALUES (?1, 'PERSON', ?2, 1, ?3, ?4, ?3, ?4)");
const DK_MO_NGUOI = defineSql("parties", "registration_open_person",
  `INSERT INTO pty_person (party_id, family_name, middle_name, given_name, gender, birth_date, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, NULL, ?6, ?7, ?6, ?7)`);
// Vai với Tour Đảo (không gắn nơi) từ hôm nay; hồ sơ có sẵn đã MỞ đúng vai này thì không chèn (vai đóng trùng ngày ⇒ trigger chồng lấn làm hỏng lô — route báo 409).
const DK_MO_VAI = defineSql("parties", "registration_open_role",
  `INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, NULL, ?4, NULL, ?5, ?6, ?5, ?6
   WHERE NOT EXISTS (SELECT 1 FROM pty_party_role o WHERE o.party_id = ?2 AND o.role_type_code = ?3 AND o.location_id IS NULL AND o.valid_to_date IS NULL)`);
const DK_NGAY_SINH = defineSql("parties", "registration_set_birth_date",
  "UPDATE pty_person SET birth_date = ?2, updated_at = ?3, updated_by = ?4 WHERE party_id = ?1");
// Liên hệ: chỉ chèn khi hồ sơ CHƯA có liên hệ đang mở cùng loại, cùng khoá so; là liên hệ chính khi hồ sơ chưa có liên hệ chính cùng loại (chỉ mục pty_contact_primary_uq).
const DK_LIEN_HE = defineSql("parties", "registration_add_contact",
  `INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, label, is_primary, valid_from_date, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, NULL,
          CASE WHEN EXISTS (SELECT 1 FROM pty_contact_point c WHERE c.party_id = ?2 AND c.contact_kind_code = ?3 AND c.is_primary = 1 AND c.valid_to_date IS NULL) THEN 0 ELSE 1 END,
          ?6, ?7, ?8, ?7, ?8
   WHERE NOT EXISTS (SELECT 1 FROM pty_contact_point c WHERE c.party_id = ?2 AND c.contact_kind_code = ?3 AND c.value_normalized = ?5 AND c.valid_to_date IS NULL)`);
// Dòng giấy tờ: hồ sơ có sẵn đã có dòng HIỆN HÀNH cùng loại (GPLX: cùng hạng) thì dòng mới là dòng GIA HẠN — previous_id tính TRONG câu (khuôn ACCEPT_DOCUMENT; dạng VALUES một dòng
// để bài ranh giới SQL không thấy câu đọc bảng con của module khác). Trigger sẵn có canh số CCCD thuộc đúng một người.
const DK_GIAY_TO = defineSql("parties", "registration_add_document",
  `INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, license_class_code, issued_date, issued_place, expiry_date,
     previous_id, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9,
     (SELECT d.id FROM pty_person_document d WHERE d.party_id = ?2 AND d.document_type_code = ?3 AND d.license_class_code IS ?6
        AND d.voided_at IS NULL AND d.erased_at IS NULL AND NOT EXISTS (SELECT 1 FROM pty_person_document n WHERE n.previous_id = d.id AND n.voided_at IS NULL)
        ORDER BY d.created_at DESC, d.id DESC LIMIT 1),
     ?10, ?11, ?10, ?11)`);
// Dòng xác minh: người tạo = NGƯỜI XÁC MINH, giờ = GIỜ XÁC MINH (ADR-0207 Đ5 câu 5) — không phải người / giờ duyệt. Cờ = Toàn quyền làm cả hai bước (Đ1).
const DK_XAC_MINH = defineSql("parties", "registration_add_verification",
  `INSERT INTO pty_verification (id, party_id, target_kind, target_id, attribute_code, outcome, reason_code, verifier_touched_account, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, 'DA_XAC_MINH', NULL, ?6, ?7, ?8, ?7, ?8)`);
// HO_TEN chỉ «đạt» khi tên ĐANG CÓ của hồ sơ (ghép họ, đệm, tên theo đúng luật composePersonName: bỏ phần rỗng, nối bằng một dấu cách) BẰNG tên khai ?6 (I2 vòng sửa 1,
// phương án a). Hồ sơ mới: câu 2 vừa chèn đúng tên khai nên luôn ghi. Gắn hồ sơ có sẵn khác tên: không ghi dòng HO_TEN, không đổi tên hồ sơ.
const DK_XAC_MINH_TEN = defineSql("parties", "registration_add_name_verification",
  `INSERT INTO pty_verification (id, party_id, target_kind, target_id, attribute_code, outcome, reason_code, verifier_touched_account, created_at, created_by, updated_at, updated_by)
   SELECT ?1, p.party_id, 'ATTRIBUTE', NULL, 'HO_TEN', 'DA_XAC_MINH', NULL, ?3, ?4, ?5, ?4, ?5 FROM pty_person p
   WHERE p.party_id = ?2 AND COALESCE(NULLIF(p.family_name, '') || ' ', '') || COALESCE(NULLIF(p.middle_name, '') || ' ', '') || p.given_name = ?6`);
// Dòng đồng ý — câu LUÔN chạy của lô duyệt nên mang LÍNH GÁC TRẠNG THÁI hồ sơ đích (I1 vòng sửa 1): hồ sơ vừa bị ngưng / gộp sau lúc kiểm trước lô ⇒ party_id NULL ⇒ NOT NULL làm hỏng CẢ lô.
const DK_DONG_Y = defineSql("parties", "registration_add_consent",
  `INSERT INTO pty_consent (id, party_id, policy_id, decision, created_at, created_by, updated_at, updated_by)
   VALUES (?1, (SELECT g.id FROM pty_party g WHERE g.id = ?2 AND g.active = 1 AND g.merged_into_id IS NULL), ?3, 'DONG_Y', ?4, ?5, ?4, ?5)`);
// Quan hệ giới thiệu, cùng lính gác cho hồ sơ NGƯỜI GIỚI THIỆU (from_party_id NULL ⇒ hỏng cả lô).
const DK_GIOI_THIEU = defineSql("parties", "registration_add_referral",
  `INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
   VALUES (?1, (SELECT g.id FROM pty_party g WHERE g.id = ?2 AND g.active = 1 AND g.merged_into_id IS NULL), ?3, 'REFERRED_BY', ?4, NULL, ?5, ?6, ?5, ?6)`);
const DK_SO_O_HO_SO_KHAC = defineSql("parties", "registration_cccd_elsewhere",
  `SELECT 1 AS x FROM pty_person_document d WHERE d.document_type_code = 'CCCD' AND d.number_key = ?1 AND d.voided_at IS NULL AND (?2 IS NULL OR d.party_id <> ?2) LIMIT 1`);

export const dkMoHoSoStatements = (db: D1Database, v: { partyId: string; name: PersonName; gender: string | null; actorId: string; at: string }): D1PreparedStatement[] => [
  db.prepare(DK_MO_HO_SO).bind(v.partyId, composePersonName(v.name), v.at, v.actorId),
  db.prepare(DK_MO_NGUOI).bind(v.partyId, v.name.family, v.name.middle, v.name.given, v.gender, v.at, v.actorId),
];
export const dkMoVaiStatement = (db: D1Database, v: { id: string; partyId: string; roleCode: string; today: string; actorId: string; at: string }): D1PreparedStatement =>
  db.prepare(DK_MO_VAI).bind(v.id, v.partyId, v.roleCode, v.today, v.at, v.actorId);
export const dkNgaySinhStatement = (db: D1Database, v: { partyId: string; birthDate: string; actorId: string; at: string }): D1PreparedStatement =>
  db.prepare(DK_NGAY_SINH).bind(v.partyId, v.birthDate, v.at, v.actorId);
export const dkLienHeStatement = (db: D1Database, v: { id: string; partyId: string; kind: string; value: string; valueNormalized: string; today: string; actorId: string; at: string }): D1PreparedStatement =>
  db.prepare(DK_LIEN_HE).bind(v.id, v.partyId, v.kind, v.value, v.valueNormalized, v.today, v.at, v.actorId);
export const dkGiayToStatement = (db: D1Database, v: { id: string; partyId: string; doc: PersonDocValues; actorId: string; at: string }): D1PreparedStatement =>
  db.prepare(DK_GIAY_TO).bind(v.id, v.partyId, v.doc.typeCode, v.doc.number, v.doc.numberKey, v.doc.classCode, v.doc.issuedDate, v.doc.issuedPlace, v.doc.expiryDate, v.at, v.actorId);
export const dkXacMinhStatement = (
  db: D1Database,
  v: { id: string; partyId: string; targetKind: "ATTRIBUTE" | "PERSON_DOCUMENT" | "ORG_DOCUMENT"; targetId: string | null; attributeCode: string | null; co: 0 | 1; verifiedBy: string; verifiedAt: string },
): D1PreparedStatement => db.prepare(DK_XAC_MINH).bind(v.id, v.partyId, v.targetKind, v.targetId, v.attributeCode, v.co, v.verifiedAt, v.verifiedBy);
export const dkXacMinhTenStatement = (db: D1Database, v: { id: string; partyId: string; tenKhai: string; co: 0 | 1; verifiedBy: string; verifiedAt: string }): D1PreparedStatement =>
  db.prepare(DK_XAC_MINH_TEN).bind(v.id, v.partyId, v.co, v.verifiedAt, v.verifiedBy, v.tenKhai);
export const dkDongYStatement = (db: D1Database, v: { id: string; partyId: string; policyId: string; consentedAt: string; staffId: string }): D1PreparedStatement =>
  db.prepare(DK_DONG_Y).bind(v.id, v.partyId, v.policyId, v.consentedAt, v.staffId);
export const dkGioiThieuStatement = (db: D1Database, v: { id: string; referrerPartyId: string; partyId: string; today: string; actorId: string; at: string }): D1PreparedStatement =>
  db.prepare(DK_GIOI_THIEU).bind(v.id, v.referrerPartyId, v.partyId, v.today, v.at, v.actorId);
export async function dkSoCanCuocOHoSoKhac(db: D1Database, numberKey: string, partyId: string | null): Promise<boolean> {
  return (await db.prepare(DK_SO_O_HO_SO_KHAC).bind(numberKey, partyId).first()) !== null;
}

// ---- Phần TỔ CHỨC của phiếu đăng ký: đối chiếu Danh bạ tổ chức và kiểm trước lô (ADR-0212 Đ5; đợt 2 Task 6) ----
// Mã số thuế ở hồ sơ lưu «chữ số, có thể có dấu '-'» (0011); khoá của phiếu là 10 số [+ '-' + 3 số] (`chuanHoaMaSoThue`). So bằng cách bỏ '-' và khoảng trắng CẢ HAI bên.
// Chỉ trả mã hồ sơ — không mã số thuế, không số GPKD.
const DK_TO_CHUC_THEO_MST = defineSql("parties", "registration_org_by_tax",
  `SELECT p.id FROM pty_party p JOIN pty_organization o ON o.party_id = p.id
   WHERE p.party_kind = 'ORGANIZATION' AND p.active = 1 AND p.merged_into_id IS NULL AND o.tax_code IS NOT NULL
     AND replace(replace(o.tax_code, '-', ''), ' ', '') = replace(replace(?1, '-', ''), ' ', '')`);
const DK_TO_CHUC_THEO_GPKD = defineSql("parties", "registration_org_by_gpkd",
  `SELECT DISTINCT p.id FROM pty_organization_document d JOIN pty_party p ON p.id = d.party_id
   WHERE d.document_type_code = 'GPKD' AND d.number_key = ?1 AND d.voided_at IS NULL AND p.active = 1 AND p.merged_into_id IS NULL`);
// ADR-0238 Phần 2 (Task 5 vòng 2): tập tổ chức để so tên — cũng là CỔNG của mọi gợi ý tổ chức khớp (hoSoToChucKhop chỉ nhận mã có trong tập này, kể cả khớp mã số thuế / GPKD) — bỏ hồ sơ ở
// Thùng rác (cả tập). Gợi ý thôi: lưới của luật duy nhất (DK_GPKD_O_TO_CHUC_KHAC, DK_MST_O_TO_CHUC_KHAC) KHÔNG lọc — định danh của bản ghi đã xoá vẫn giữ chỗ (ruling 18).
const DK_TO_CHUC_DE_SO_TEN = defineSql("parties", "registration_orgs_for_name_match",
  `SELECT p.id, p.display_name, o.legal_name FROM pty_party p LEFT JOIN pty_organization o ON o.party_id = p.id
   WHERE p.party_kind = 'ORGANIZATION' AND p.active = 1 AND p.merged_into_id IS NULL AND p.id NOT IN (SELECT x.party_id FROM v_pty_party_trash x)`);
// Lưới của trigger pty_organization_document_gpkd_one_org_ins: dòng GPKD chưa huỷ mang khoá này ở hồ sơ KHÁC `?2` (null = mọi hồ sơ), BẤT KỂ hồ sơ đó đang dùng hay không (trigger cũng vậy).
const DK_GPKD_O_TO_CHUC_KHAC = defineSql("parties", "registration_gpkd_elsewhere",
  `SELECT 1 AS x FROM pty_organization_document d WHERE d.document_type_code = 'GPKD' AND d.number_key = ?1 AND d.voided_at IS NULL AND (?2 IS NULL OR d.party_id <> ?2) LIMIT 1`);
// Mã số thuế đã nằm ở hồ sơ tổ chức KHÁC `?2` chưa gộp (ADR-0212 Đ5 mục 4).
const DK_MST_O_TO_CHUC_KHAC = defineSql("parties", "registration_tax_elsewhere",
  `SELECT 1 AS x FROM pty_organization o JOIN pty_party p ON p.id = o.party_id
   WHERE p.merged_into_id IS NULL AND o.tax_code IS NOT NULL AND replace(replace(o.tax_code, '-', ''), ' ', '') = replace(replace(?1, '-', ''), ' ', '') AND (?2 IS NULL OR o.party_id <> ?2) LIMIT 1`);
// ---- Lô DUYỆT: phần tổ chức (ADR-0212 Đ6; đợt 2 Task 7). Câu CHƯA CHẠY, mã dòng sinh sẵn, giá trị đọc từ bản khai bất biến TRƯỚC lô. ----
// Hồ sơ tổ chức CÓ SẴN: chỉ điền cột pháp lý đang TRỐNG (người lạ không ghi đè tên pháp lý / mã số thuế / email hoá đơn của một công ty có sẵn — Đ5 mục 3; ruling T7-2). Hồ sơ mới: giá trị
// đã nằm trong câu chèn hồ sơ (newOrganizationStatements) nên câu này không đổi gì.
const DK_GIA_TRI_TO_CHUC = defineSql("parties", "registration_org_fill_legal",
  `UPDATE pty_organization SET legal_name = COALESCE(legal_name, ?2), tax_code = COALESCE(tax_code, ?3), address = COALESCE(address, ?4), invoice_email = COALESCE(invoice_email, ?5),
          updated_at = ?6, updated_by = ?7
   WHERE party_id = ?1 AND (legal_name IS NULL AND ?2 IS NOT NULL OR tax_code IS NULL AND ?3 IS NOT NULL OR address IS NULL AND ?4 IS NOT NULL OR invoice_email IS NULL AND ?5 IS NOT NULL)`);
// Dòng giấy tờ tổ chức: hồ sơ đã có dòng HIỆN HÀNH cùng loại ⇒ dòng mới là dòng GIA HẠN (previous_id tính TRONG câu — khuôn registration_add_document). Trigger một-GPKD-một-tổ-chức là lưới cuối.
const DK_GIAY_TO_TO_CHUC = defineSql("parties", "registration_add_org_document",
  `INSERT INTO pty_organization_document (id, party_id, document_type_code, document_number, number_key, issued_date, issued_place, expiry_date, previous_id, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8,
     (SELECT d.id FROM pty_organization_document d WHERE d.party_id = ?2 AND d.document_type_code = ?3 AND d.voided_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM pty_organization_document n WHERE n.previous_id = d.id AND n.voided_at IS NULL)
        ORDER BY d.created_at DESC, d.id DESC LIMIT 1),
     ?9, ?10, ?9, ?10)`);
// Dòng xác minh THUỘC TÍNH của tổ chức: chỉ ghi khi giá trị ĐANG CÓ của hồ sơ bằng giá trị khai ?7 (mã số thuế so bỏ '-' và khoảng trắng) — khuôn registration_add_name_verification:
// gắn hồ sơ có sẵn mang giá trị khác thì không khẳng định gì. Người tạo = người xác minh, giờ = giờ xác minh.
const DK_XAC_MINH_TO_CHUC = defineSql("parties", "registration_add_org_attribute_verification",
  `INSERT INTO pty_verification (id, party_id, target_kind, target_id, attribute_code, outcome, reason_code, verifier_touched_account, created_at, created_by, updated_at, updated_by)
   SELECT ?1, o.party_id, 'ATTRIBUTE', NULL, ?3, 'DA_XAC_MINH', NULL, ?4, ?5, ?6, ?5, ?6 FROM pty_organization o
   WHERE o.party_id = ?2 AND ?7 IS NOT NULL
     AND (CASE ?3 WHEN 'TEN_PHAP_LY' THEN o.legal_name WHEN 'DIA_CHI_TO_CHUC' THEN o.address WHEN 'EMAIL_HOA_DON' THEN o.invoice_email
            WHEN 'MA_SO_THUE' THEN replace(replace(o.tax_code, '-', ''), ' ', '') END)
         = (CASE ?3 WHEN 'MA_SO_THUE' THEN replace(replace(?7, '-', ''), ' ', '') ELSE ?7 END)`);
// «Người liên hệ của» (CONTACT_OF; người → tổ chức). Bỏ qua khi đã có dòng cùng cặp còn hiệu lực từ hôm nay trở đi (chỉ mục pty_relationship_open_uq và trigger chồng lấn ngày sẽ làm hỏng
// CẢ lô — điều phối PF7). Lính gác: hồ sơ tổ chức hết dùng / gộp ⇒ to_party_id NULL ⇒ hỏng cả lô.
const DK_LIEN_HE_CUA_TO_CHUC = defineSql("parties", "registration_add_contact_of_org",
  `INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, (SELECT g.id FROM pty_party g WHERE g.id = ?3 AND g.party_kind = 'ORGANIZATION' AND g.active = 1 AND g.merged_into_id IS NULL), 'CONTACT_OF', ?4, NULL, ?5, ?6, ?5, ?6
   WHERE NOT EXISTS (SELECT 1 FROM pty_party_relationship r WHERE r.from_party_id = ?2 AND r.to_party_id = ?3 AND r.relationship_type_code = 'CONTACT_OF'
                       AND (r.valid_to_date IS NULL OR r.valid_to_date >= ?4))`);
// «Người quản lý của» (MANAGER_OF; người → tổ chức MỚI sinh trong cùng lô duyệt — ADR-0213 Đ6, mốc B1 Task 13). Lính gác NULL-on-invalid: hồ sơ tổ chức hết dùng / gộp ⇒ to_party_id NULL ⇒
// hỏng CẢ lô. Lớp cuối: trigger hai đầu (người là hồ sơ cá nhân; tổ chức đang mang vai được hưởng — câu mở vai của tổ chức đứng TRƯỚC), chỉ mục một người quản lý mỗi tổ chức.
const DK_QUAN_LY_TO_CHUC = defineSql("parties", "registration_add_manager_of_org",
  `INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, (SELECT g.id FROM pty_party g WHERE g.id = ?3 AND g.party_kind = 'ORGANIZATION' AND g.active = 1 AND g.merged_into_id IS NULL), 'MANAGER_OF', ?4, NULL, ?5, ?6, ?5, ?6`);
export const dkQuanLyToChucStatement = (db: D1Database, v: { id: string; personPartyId: string; orgPartyId: string; today: string; actorId: string; at: string }): D1PreparedStatement =>
  db.prepare(DK_QUAN_LY_TO_CHUC).bind(v.id, v.personPartyId, v.orgPartyId, v.today, v.at, v.actorId);
export interface OrgDocInsert { id: string; typeCode: string; number: string | null; numberKey: string | null; issuedDate: string | null; issuedPlace: string | null; expiryDate: string | null }
export const dkGiaTriToChucStatement = (db: D1Database, v: { partyId: string; legalName: string | null; taxCode: string | null; address: string | null; invoiceEmail: string | null; actorId: string; at: string }): D1PreparedStatement =>
  db.prepare(DK_GIA_TRI_TO_CHUC).bind(v.partyId, v.legalName, v.taxCode, v.address, v.invoiceEmail, v.at, v.actorId);
export const dkGiayToToChucStatement = (db: D1Database, v: { partyId: string; doc: OrgDocInsert; actorId: string; at: string }): D1PreparedStatement =>
  db.prepare(DK_GIAY_TO_TO_CHUC).bind(v.doc.id, v.partyId, v.doc.typeCode, v.doc.number, v.doc.numberKey, v.doc.issuedDate, v.doc.issuedPlace, v.doc.expiryDate, v.at, v.actorId);
export const dkXacMinhToChucStatement = (db: D1Database, v: { id: string; partyId: string; attributeCode: string; giaTriKhai: string | null; co: 0 | 1; verifiedBy: string; verifiedAt: string }): D1PreparedStatement =>
  db.prepare(DK_XAC_MINH_TO_CHUC).bind(v.id, v.partyId, v.attributeCode, v.co, v.verifiedAt, v.verifiedBy, v.giaTriKhai);
export const dkLienHeCuaToChucStatement = (db: D1Database, v: { id: string; personPartyId: string; orgPartyId: string; today: string; actorId: string; at: string }): D1PreparedStatement =>
  db.prepare(DK_LIEN_HE_CUA_TO_CHUC).bind(v.id, v.personPartyId, v.orgPartyId, v.today, v.at, v.actorId);

export async function dkToChucTheoMst(db: D1Database, taxKey: string): Promise<string[]> {
  return (await db.prepare(DK_TO_CHUC_THEO_MST).bind(taxKey).all<{ id: string }>()).results.map((r) => r.id);
}
export async function dkToChucTheoGpkd(db: D1Database, gpkdKey: string): Promise<string[]> {
  return (await db.prepare(DK_TO_CHUC_THEO_GPKD).bind(gpkdKey).all<{ id: string }>()).results.map((r) => r.id);
}
export async function dkToChucDeSoTen(db: D1Database): Promise<{ id: string; display_name: string; legal_name: string | null }[]> {
  return (await db.prepare(DK_TO_CHUC_DE_SO_TEN).all<{ id: string; display_name: string; legal_name: string | null }>()).results;
}
// ADR-0256: dòng giấy chứng nhận đăng ký kinh doanh HIỆN HÀNH (chưa huỷ, chưa bị dòng gia hạn thay) của một tổ chức — phiếu không số gắn tổ chức có sẵn thì nối tệp vào dòng này.
const DK_GPKD_HIEN_HANH = defineSql("parties", "registration_org_current_gpkd",
  `SELECT d.id FROM pty_organization_document d WHERE d.party_id = ?1 AND d.document_type_code = 'GPKD' AND d.voided_at IS NULL
     AND NOT EXISTS (SELECT 1 FROM pty_organization_document n WHERE n.previous_id = d.id AND n.voided_at IS NULL)
   ORDER BY d.created_at DESC, d.id DESC LIMIT 1`);
export async function dkGpkdHienHanh(db: D1Database, partyId: string): Promise<string | null> {
  return (await db.prepare(DK_GPKD_HIEN_HANH).bind(partyId).first<{ id: string }>())?.id ?? null;
}
export async function dkGpkdOToChucKhac(db: D1Database, gpkdKey: string, partyId: string | null): Promise<boolean> {
  return (await db.prepare(DK_GPKD_O_TO_CHUC_KHAC).bind(gpkdKey, partyId).first()) !== null;
}
export async function dkMstOToChucKhac(db: D1Database, taxKey: string, partyId: string | null): Promise<boolean> {
  return (await db.prepare(DK_MST_O_TO_CHUC_KHAC).bind(taxKey, partyId).first()) !== null;
}

// ---- Tổ chức: người quản lý, thành viên, yêu cầu chuyển, thư báo người quản lý cũ (ADR-0213 Đ2.4–Đ2.8, Đ6; mốc B1 Task 10) ---------------------------------------
// «Vai được hưởng» của tổ chức ở tầng dữ liệu = vai nhóm bên ngoài HOẶC loại đối tác (cùng định nghĩa trigger pty_relationship_org_link_org và bất biến R-TC-4).
const TC_CO_VAI = (cot: string) => `EXISTS (SELECT 1 FROM pty_party_role r JOIN pty_role_type t ON t.code = r.role_type_code
  WHERE r.party_id = ${cot} AND r.valid_to_date IS NULL AND (t.role_group = 'EXTERNAL' OR (t.role_group = 'OTHER' AND t.is_partner_label = 1)))`;
/**
 * Lính gác của lô tổ chức (NULL-on-invalid trên `valid_from_date` NOT NULL — lô hỏng ở lỗi NOT NULL nhận ra được, trước mọi trigger chồng lấn):
 * - lệnh CHUYỂN (?gOld khác NULL): dòng người quản lý cũ ?gOld VỪA được CHÍNH lô này đóng với `replaced_by_id` = ?gNew — người khác đã chuyển trước thì sai;
 * - lệnh GIAO lần đầu (?gOld NULL): tổ chức ?org chưa có người quản lý đang mở.
 */
const TC_GAC = (gOld: string, gNew: string, org: string) => `(CASE WHEN ${gOld} IS NULL
    THEN NOT EXISTS (SELECT 1 FROM pty_party_relationship g WHERE g.to_party_id = ${org} AND g.relationship_type_code = 'MANAGER_OF' AND g.valid_to_date IS NULL)
    ELSE EXISTS (SELECT 1 FROM pty_party_relationship g WHERE g.id = ${gOld} AND g.to_party_id = ${org} AND g.replaced_by_id = ${gNew}) END)`;
/** Lỗi lính gác của lô tổ chức (route dịch thành 409 «Người quản lý của tổ chức vừa thay đổi»). */
export const LOI_GAC_TO_CHUC = /NOT NULL constraint failed: pty_party_relationship\.valid_from_date|UNIQUE constraint failed: pty_party_relationship/;

const TC_HO_SO = defineSql(
  "parties",
  "tc_ho_so",
  `SELECT p.id, p.party_kind, p.display_name, p.active, p.merged_into_id, ${TC_CO_VAI("p.id")} AS co_vai FROM pty_party p WHERE p.id = ?1`,
);
export interface TcHoSo { id: string; kind: string; ten: string; active: boolean; daGop: boolean; coVaiDoiTac: boolean }
export async function tcHoSo(db: D1Database, id: string): Promise<TcHoSo | null> {
  const r = await db.prepare(TC_HO_SO).bind(id).first<{ id: string; party_kind: string; display_name: string; active: number; merged_into_id: string | null; co_vai: number }>();
  return r ? { id: r.id, kind: r.party_kind, ten: r.display_name, active: r.active === 1, daGop: r.merged_into_id !== null, coVaiDoiTac: r.co_vai === 1 } : null;
}

const TC_LIEN_KET_MO = defineSql(
  "parties",
  "tc_lien_ket_mo",
  `SELECT r.id, r.from_party_id, r.relationship_type_code, r.valid_from_date, p.display_name FROM pty_party_relationship r JOIN pty_party p ON p.id = r.from_party_id
   WHERE r.to_party_id = ?1 AND r.relationship_type_code IN ('MANAGER_OF', 'MEMBER_OF') AND r.valid_to_date IS NULL
   ORDER BY r.relationship_type_code, p.display_name, r.id`,
);
export interface TcLienKet { id: string; personPartyId: string; loai: "MANAGER_OF" | "MEMBER_OF"; tuNgay: string; ten: string }
export async function tcLienKetMo(db: D1Database, org: string): Promise<TcLienKet[]> {
  const { results } = await db.prepare(TC_LIEN_KET_MO).bind(org).all<{ id: string; from_party_id: string; relationship_type_code: "MANAGER_OF" | "MEMBER_OF"; valid_from_date: string; display_name: string }>();
  return results.map((r) => ({ id: r.id, personPartyId: r.from_party_id, loai: r.relationship_type_code, tuNgay: r.valid_from_date, ten: r.display_name }));
}

// Tổ chức mà MỘT người đang gắn (ADR-0213 Đ3.1; Task 11): nguồn danh sách «Tư cách». Chỉ ứng viên — gốc lắp ráp lọc lại bằng `nguoiQuanLyCoHieuLuc` (Đ2.8, một định nghĩa)
// và vai được hưởng của tổ chức (pricing). Không đọc tài khoản (parties không đọc bảng staff).
const TC_TO_CHUC_CUA_NGUOI = defineSql(
  "parties",
  "tc_to_chuc_cua_nguoi",
  `SELECT r.to_party_id, r.relationship_type_code FROM pty_party_relationship r
   WHERE r.from_party_id = ?1 AND r.relationship_type_code IN ('MANAGER_OF', 'MEMBER_OF') AND r.valid_to_date IS NULL
   ORDER BY r.to_party_id`,
);
export async function tcToChucCuaNguoi(db: D1Database, person: string): Promise<{ orgPartyId: string; loai: "MANAGER_OF" | "MEMBER_OF" }[]> {
  const { results } = await db.prepare(TC_TO_CHUC_CUA_NGUOI).bind(person).all<{ to_party_id: string; relationship_type_code: "MANAGER_OF" | "MEMBER_OF" }>();
  return results.map((r) => ({ orgPartyId: r.to_party_id, loai: r.relationship_type_code }));
}

// LIÊN KẾT NGƯỜI → TỔ CHỨC, CẢ ĐÃ ĐÓNG (bản vá L1, 24–25/12/2026 — ADR-0182 Đ1 mục 6; ADR-0170 Đ2 mục 2): mọi dòng «Người quản lý của» / «Thành viên của» tới các tổ chức ?1
// (mảng JSON mã hồ sơ) kèm khoảng hiệu lực. billing (`phiaDoiTacNhieuDon`) so khoảng này với NGÀY GHI khoản thu để KHÔNG coi tiền người của tổ chức cầm là «nhân viên Tour Đảo
// cầm hộ» — đọc cả dòng đã đóng vì người rời tổ chức sau khi thu vẫn đang cầm tiền. Mã chỉ đóng dòng quan hệ bằng `valid_to_date`, không có đường nào xoá hay đổi đầu dòng (cơ sở
// dữ liệu KHÔNG chặn DELETE trên bảng này: ai thêm đường xoá phải xét lại nơi dùng). Chỉ khoá và ngày; không đọc tài khoản; không phải điều kiện cho phép.
const TC_LIEN_KET_CUA_TO_CHUC = defineSql(
  "parties",
  "tc_lien_ket_cua_to_chuc",
  `SELECT r.to_party_id, r.from_party_id, r.valid_from_date, r.valid_to_date FROM pty_party_relationship r
   WHERE r.relationship_type_code IN ('MANAGER_OF', 'MEMBER_OF') AND r.to_party_id IN (SELECT value FROM json_each(?1))`,
);
/** Tổ chức → các liên kết (đang mở lẫn đã đóng) của hồ sơ cá nhân tới nó. Tổ chức chưa từng có ai (hoặc hồ sơ không phải tổ chức) không có khoá. */
export async function tcLienKetCuaToChuc(db: D1Database, orgs: readonly string[]): Promise<Map<string, { personPartyId: string; tuNgay: string; denNgay: string | null }[]>> {
  const out = new Map<string, { personPartyId: string; tuNgay: string; denNgay: string | null }[]>();
  if (orgs.length === 0) return out;
  const { results } = await db.prepare(TC_LIEN_KET_CUA_TO_CHUC).bind(JSON.stringify(orgs)).all<{ to_party_id: string; from_party_id: string; valid_from_date: string; valid_to_date: string | null }>();
  for (const r of results) out.set(r.to_party_id, [...(out.get(r.to_party_id) ?? []), { personPartyId: r.from_party_id, tuNgay: r.valid_from_date, denNgay: r.valid_to_date }]);
  return out;
}

// ---- Chế độ thành viên của tổ chức (ADR-0213 Đ8.2, Đ8.3; mốc B2 Task 16) — bảng chỉ thêm pty_org_member_mode. Hiện hành = dòng mới nhất có valid_from_at <= ?2; không dòng ⇒ null
// (nơi gọi hiểu là «Soạn và gửi», mặc định Đ8.2). ?1 tổ chức, ?2 lúc xét.
const TC_CHE_DO = defineSql(
  "parties",
  "tc_che_do",
  `SELECT mode FROM pty_org_member_mode WHERE org_party_id = ?1 AND valid_from_at <= ?2 ORDER BY valid_from_at DESC LIMIT 1`,
);
export async function tcCheDo(db: D1Database, org: string, luc: string): Promise<"CHI_SOAN" | "SOAN_VA_GUI" | null> {
  return (await db.prepare(TC_CHE_DO).bind(org, luc).first<{ mode: "CHI_SOAN" | "SOAN_VA_GUI" }>())?.mode ?? null;
}
// Mốc mới nhất của chế độ thành viên (để dòng sau đi sau dòng trước). ?1 tổ chức.
const TC_CHE_DO_MOC = defineSql("parties", "tc_che_do_moc", "SELECT MAX(valid_from_at) AS moc FROM pty_org_member_mode WHERE org_party_id = ?1");
export async function tcCheDoMoc(db: D1Database, org: string): Promise<string | null> {
  return (await db.prepare(TC_CHE_DO_MOC).bind(org).first<{ moc: string | null }>())?.moc ?? null;
}
// Dòng chế độ mới. ?1 id, ?2 tổ chức, ?3 chế độ, ?4 hiệu lực từ, ?5 lúc ghi, ?6 người làm. Va UNIQUE(org, valid_from_at) ⇒ người gọi trả 409 (hai lần đổi cùng lúc).
const TC_DAT_CHE_DO = defineSql(
  "parties",
  "tc_dat_che_do",
  `INSERT INTO pty_org_member_mode (id, org_party_id, mode, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?5, ?6)`,
);
export const tcDatCheDoStatement = (db: D1Database, v: { id: string; org: string; cheDo: "CHI_SOAN" | "SOAN_VA_GUI"; tu: string; at: string; by: string }): D1PreparedStatement =>
  db.prepare(TC_DAT_CHE_DO).bind(v.id, v.org, v.cheDo, v.tu, v.at, v.by);

// Liên kết của tổ chức đã đóng TỪ ngày ?2 trở đi — lệnh mở lại cùng loại cho cùng người trong ngày đó sẽ vướng trigger chống chồng lấn (Đ2.9); route báo trước lô.
const TC_DONG_TU_NGAY = defineSql(
  "parties",
  "tc_dong_tu_ngay",
  `SELECT from_party_id, relationship_type_code FROM pty_party_relationship
   WHERE to_party_id = ?1 AND relationship_type_code IN ('MANAGER_OF', 'MEMBER_OF') AND valid_to_date IS NOT NULL AND valid_to_date >= ?2`,
);
export async function tcLienKetDongTuNgay(db: D1Database, org: string, ngay: string): Promise<{ personPartyId: string; loai: string }[]> {
  const { results } = await db.prepare(TC_DONG_TU_NGAY).bind(org, ngay).all<{ from_party_id: string; relationship_type_code: string }>();
  return results.map((r) => ({ personPartyId: r.from_party_id, loai: r.relationship_type_code }));
}

const TC_YEU_CAU_MO = defineSql(
  "parties",
  "tc_yeu_cau_mo",
  `SELECT q.id, q.proposed_person_party_id, p.display_name, q.created_at FROM pty_org_transfer_request q JOIN pty_party p ON p.id = q.proposed_person_party_id
   WHERE q.org_party_id = ?1 AND q.status = 'MO' AND q.proposed_person_party_id NOT IN (SELECT x.party_id FROM v_pty_party_trash x) ORDER BY q.created_at, q.id`,
);
// ADR-0238 Phần 2 (Task 5 Bước 3): yêu cầu chuyển quyền quản lý đang mở mà người được đề xuất đã ở Thùng rác KHÔNG hiện — màn tổ chức không nêu tên người đã xoá. Từ ruling 16 lệnh Xoá chặn
// người được đề xuất khi yêu cầu còn mở (DEM_YEU_CAU_CHUYEN_MO_CUA_TAP), nên lọc này chỉ phòng dữ liệu cũ / chèn tay; lô «giao người quản lý» vẫn đóng mọi yêu cầu đang mở của tổ chức.
export async function tcYeuCauMo(db: D1Database, org: string): Promise<{ id: string; personPartyId: string; ten: string; luc: string }[]> {
  const { results } = await db.prepare(TC_YEU_CAU_MO).bind(org).all<{ id: string; proposed_person_party_id: string; display_name: string; created_at: string }>();
  return results.map((r) => ({ id: r.id, personPartyId: r.proposed_person_party_id, ten: r.display_name, luc: r.created_at }));
}

// Thư báo người quản lý cũ mới nhất của tổ chức (Ruling R5: trạng thái nằm trên dòng MANAGER_OF vừa đóng).
const TC_THU_MOI_NHAT = defineSql(
  "parties",
  "tc_thu_moi_nhat",
  `SELECT id, from_party_id, notice_state, valid_to_date FROM pty_party_relationship
   WHERE to_party_id = ?1 AND relationship_type_code = 'MANAGER_OF' AND notice_state IS NOT NULL ORDER BY valid_to_date DESC, updated_at DESC, id LIMIT 1`,
);
export async function tcThuMoiNhat(db: D1Database, org: string): Promise<{ relationshipId: string; personPartyId: string; trangThai: "CHO" | "DA_GUI" | "KHONG_EMAIL"; ngay: string } | null> {
  const r = await db.prepare(TC_THU_MOI_NHAT).bind(org).first<{ id: string; from_party_id: string; notice_state: "CHO" | "DA_GUI" | "KHONG_EMAIL"; valid_to_date: string }>();
  return r ? { relationshipId: r.id, personPartyId: r.from_party_id, trangThai: r.notice_state, ngay: r.valid_to_date } : null;
}

// Email liên hệ đang mở của một hồ sơ (chỉ để GỬI thư báo — không bao giờ vào nhật ký, DTO, câu lỗi, log).
const TC_EMAIL = defineSql(
  "parties",
  "tc_email",
  `SELECT value FROM pty_contact_point WHERE party_id = ?1 AND contact_kind_code = 'EMAIL' AND valid_to_date IS NULL ORDER BY is_primary DESC, valid_from_date DESC, id LIMIT 1`,
);
export async function tcEmailCua(db: D1Database, partyId: string): Promise<string | null> {
  return (await db.prepare(TC_EMAIL).bind(partyId).first<{ value: string }>())?.value ?? null;
}

// Người quản lý đang mở + hai vế của «có hiệu lực» mà parties tự trả lời (hồ sơ chưa gộp, tổ chức còn vai). Vế tài khoản do gốc lắp ráp hỏi staff.
const TC_QUAN_LY_MO = defineSql(
  "parties",
  "tc_quan_ly_mo",
  `SELECT r.from_party_id, pp.merged_into_id, ${TC_CO_VAI("r.to_party_id")} AS co_vai
   FROM pty_party_relationship r JOIN pty_party pp ON pp.id = r.from_party_id
   WHERE r.to_party_id = ?1 AND r.relationship_type_code = 'MANAGER_OF' AND r.valid_to_date IS NULL`,
);
export async function tcQuanLyMo(db: D1Database, org: string): Promise<{ personPartyId: string; daGop: boolean; toChucCoVai: boolean } | null> {
  const r = await db.prepare(TC_QUAN_LY_MO).bind(org).first<{ from_party_id: string; merged_into_id: string | null; co_vai: number }>();
  return r ? { personPartyId: r.from_party_id, daGop: r.merged_into_id !== null, toChucCoVai: r.co_vai === 1 } : null;
}

// ---- Câu ghi (chưa chạy) ----
// Đóng người quản lý đang mở. ?1 id, ?2 tổ chức, ?3 ngày, ?4 replaced_by_id (NULL khi gỡ), ?5 notice_state (NULL khi gỡ), ?6 lúc, ?7 người
const TC_DONG_QUAN_LY = defineSql(
  "parties",
  "tc_dong_quan_ly",
  `UPDATE pty_party_relationship SET valid_to_date = ?3, replaced_by_id = ?4, notice_state = ?5, updated_at = ?6, updated_by = ?7
   WHERE id = ?1 AND to_party_id = ?2 AND relationship_type_code = 'MANAGER_OF' AND valid_to_date IS NULL`,
);
export const tcDongQuanLyStatement = (db: D1Database, v: { id: string; org: string; ngay: string; thay: string | null; thu: "CHO" | "KHONG_EMAIL" | null; at: string; by: string }): D1PreparedStatement =>
  db.prepare(TC_DONG_QUAN_LY).bind(v.id, v.org, v.ngay, v.thay, v.thu, v.at, v.by);

// Đóng một thành viên đang mở. ?1 id, ?2 tổ chức, ?3 ngày, ?4 lúc, ?5 người
const TC_DONG_THANH_VIEN = defineSql(
  "parties",
  "tc_dong_thanh_vien",
  `UPDATE pty_party_relationship SET valid_to_date = ?3, updated_at = ?4, updated_by = ?5
   WHERE id = ?1 AND to_party_id = ?2 AND relationship_type_code = 'MEMBER_OF' AND valid_to_date IS NULL`,
);
export const tcDongThanhVienStatement = (db: D1Database, v: { id: string; org: string; ngay: string; at: string; by: string }): D1PreparedStatement =>
  db.prepare(TC_DONG_THANH_VIEN).bind(v.id, v.org, v.ngay, v.at, v.by);

// Như trên, có lính gác của lô giao / chuyển (người mới đang là thành viên). ?6 gOld, ?7 gNew
const TC_DONG_THANH_VIEN_GAC = defineSql(
  "parties",
  "tc_dong_thanh_vien_gac",
  `UPDATE pty_party_relationship SET valid_to_date = ?3, updated_at = ?4, updated_by = ?5
   WHERE id = ?1 AND to_party_id = ?2 AND relationship_type_code = 'MEMBER_OF' AND valid_to_date IS NULL AND ${TC_GAC("?6", "?7", "?2")}`,
);
export const tcDongThanhVienGacStatement = (db: D1Database, v: { id: string; org: string; ngay: string; at: string; by: string; gOld: string | null; gNew: string }): D1PreparedStatement =>
  db.prepare(TC_DONG_THANH_VIEN_GAC).bind(v.id, v.org, v.ngay, v.at, v.by, v.gOld, v.gNew);

// Mở một liên kết (mã dòng sinh sẵn). Lính gác NULL-on-invalid ở valid_from_date. ?1 id, ?2 người, ?3 tổ chức, ?4 loại, ?5 ngày, ?6 gOld, ?7 gNew, ?8 lúc, ?9 người làm
const TC_MO_LIEN_KET = defineSql(
  "parties",
  "tc_mo_lien_ket",
  `INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, CASE WHEN ${TC_GAC("?6", "?7", "?3")} THEN ?5 ELSE NULL END, NULL, ?8, ?9, ?8, ?9`,
);
export const tcMoLienKetStatement = (
  db: D1Database, v: { id: string; person: string; org: string; loai: "MANAGER_OF" | "MEMBER_OF"; ngay: string; gOld: string | null; gNew: string; at: string; by: string },
): D1PreparedStatement => db.prepare(TC_MO_LIEN_KET).bind(v.id, v.person, v.org, v.loai, v.ngay, v.gOld, v.gNew, v.at, v.by);

// Yêu cầu chuyển đang mở của tổ chức → Đã xử lý (lệnh giao / chuyển của văn phòng). ?1 tổ chức, ?2 lúc, ?3 người
const TC_DONG_YEU_CAU = defineSql(
  "parties",
  "tc_dong_yeu_cau",
  `UPDATE pty_org_transfer_request SET status = 'DA_XU_LY', closed_at = ?2, closed_by = ?3, updated_at = ?2, updated_by = ?3 WHERE org_party_id = ?1 AND status = 'MO'`,
);
export const tcDongYeuCauStatement = (db: D1Database, org: string, at: string, by: string): D1PreparedStatement => db.prepare(TC_DONG_YEU_CAU).bind(org, at, by);

// Yêu cầu chuyển mới — chỉ khi tổ chức chưa có yêu cầu đang mở. ?1 id, ?2 tổ chức, ?3 tài khoản gửi, ?4 người đề xuất, ?5 lúc
const TC_TAO_YEU_CAU = defineSql(
  "parties",
  "tc_tao_yeu_cau",
  `INSERT INTO pty_org_transfer_request (id, org_party_id, requested_by_staff_id, proposed_person_party_id, status, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, 'MO', ?5, ?3, ?5, ?3 WHERE NOT EXISTS (SELECT 1 FROM pty_org_transfer_request q WHERE q.org_party_id = ?2 AND q.status = 'MO')`,
);
export const tcTaoYeuCauStatement = (db: D1Database, v: { id: string; org: string; staffId: string; person: string; at: string }): D1PreparedStatement =>
  db.prepare(TC_TAO_YEU_CAU).bind(v.id, v.org, v.staffId, v.person, v.at);

// Thư đã gửi: CHO → DA_GUI (một câu sau khi gửi xong; dòng không còn CHO thì không đổi). ?1 id, ?2 lúc
const TC_DAT_DA_GUI = defineSql(
  "parties",
  "tc_dat_da_gui",
  `UPDATE pty_party_relationship SET notice_state = 'DA_GUI', updated_at = ?2 WHERE id = ?1 AND notice_state = 'CHO'`,
);
export async function tcDatThuDaGui(db: D1Database, id: string, at: string): Promise<void> {
  await db.prepare(TC_DAT_DA_GUI).bind(id, at).run();
}

// ---- Lời mời vào tổ chức (ADR-0213 Đ7; mốc B2 Task 15) ----------------------------------------------------------------------------------------------------
// Bảng pty_org_invite (migration 0176). Mã 8 ký tự không bao giờ vào đây — chỉ code_hash. phone_key không bao giờ ra DTO, nhật ký, câu báo (chỉ để so).
// «Đang mở» của một tổ chức = MO còn hạn hoặc GIU_CHO_PHIEU (lời mời đang giữ cho phiếu không hết hạn). Ngày tính trần = ngày Việt Nam (mốc đầu ngày do route truyền vào, ISO UTC).
const LM_CHINH_SACH = defineSql(
  "parties",
  "lm_chinh_sach",
  `SELECT per_org_per_day, open_per_org, per_phone_per_day, code_days, wrong_per_hour FROM pty_org_invite_policy WHERE valid_from_at <= ?1 ORDER BY valid_from_at DESC, id DESC LIMIT 1`,
);
export interface LmChinhSach { per_org_per_day: number; open_per_org: number; per_phone_per_day: number; code_days: number; wrong_per_hour: number }
export const lmChinhSach = (db: D1Database, at: string): Promise<LmChinhSach | null> => db.prepare(LM_CHINH_SACH).bind(at).first<LmChinhSach>();

const LM_DEM_TO_CHUC_NGAY = (org: string, dauNgay: string) => `(SELECT COUNT(*) FROM pty_org_invite d WHERE d.org_party_id = ${org} AND d.created_at >= ${dauNgay})`;
const LM_DEM_TO_CHUC_MO = (org: string, at: string) => `(SELECT COUNT(*) FROM pty_org_invite d WHERE d.org_party_id = ${org} AND (d.status = 'GIU_CHO_PHIEU' OR (d.status = 'MO' AND d.expires_at > ${at})))`;
const LM_DEM_SO_NGAY = (so: string, dauNgay: string) => `(SELECT COUNT(*) FROM pty_org_invite d WHERE d.phone_key = ${so} AND d.created_at >= ${dauNgay})`;
// Tạo lời mời: trần NẰM TRONG câu (hai lệnh song song không vượt trần). ?1 id, ?2 tổ chức, ?3 số chuẩn hoá, ?4 băm mã, ?5 hạn, ?6 lúc, ?7 người tạo, ?8 đầu ngày VN (ISO UTC)
const LM_TAO = defineSql(
  "parties",
  "lm_tao",
  `INSERT INTO pty_org_invite (id, org_party_id, phone_key, code_hash, status, expires_at, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, 'MO', ?5, ?6, ?7, ?6, ?7 FROM pty_org_invite_policy c
   WHERE c.id = (SELECT id FROM pty_org_invite_policy WHERE valid_from_at <= ?6 ORDER BY valid_from_at DESC, id DESC LIMIT 1)
     AND ${LM_DEM_TO_CHUC_NGAY("?2", "?8")} < c.per_org_per_day AND ${LM_DEM_TO_CHUC_MO("?2", "?6")} < c.open_per_org AND ${LM_DEM_SO_NGAY("?3", "?8")} < c.per_phone_per_day`,
);
export const lmTaoStatement = (
  db: D1Database, v: { id: string; org: string; phoneKey: string; codeHash: string; expiresAt: string; at: string; by: string; dauNgay: string },
): D1PreparedStatement => db.prepare(LM_TAO).bind(v.id, v.org, v.phoneKey, v.codeHash, v.expiresAt, v.at, v.by, v.dauNgay);

// Ba số đếm của trần — đọc SAU khi câu tạo khớp 0 dòng, để chọn câu trả lời (409 nói thật / 429 trung tính). CÙNG biểu thức với câu tạo. ?1 tổ chức, ?2 số, ?3 lúc, ?4 đầu ngày
const LM_DEM = defineSql(
  "parties",
  "lm_dem",
  `SELECT ${LM_DEM_TO_CHUC_NGAY("?1", "?4")} AS to_chuc_ngay, ${LM_DEM_TO_CHUC_MO("?1", "?3")} AS to_chuc_mo, ${LM_DEM_SO_NGAY("?2", "?4")} AS so_ngay`,
);
export async function lmDem(db: D1Database, v: { org: string; phoneKey: string; at: string; dauNgay: string }): Promise<{ toChucNgay: number; toChucMo: number; soNgay: number }> {
  const r = await db.prepare(LM_DEM).bind(v.org, v.phoneKey, v.at, v.dauNgay).first<{ to_chuc_ngay: number; to_chuc_mo: number; so_ngay: number }>();
  return { toChucNgay: Number(r?.to_chuc_ngay ?? 0), toChucMo: Number(r?.to_chuc_mo ?? 0), soNgay: Number(r?.so_ngay ?? 0) };
}

// `org_da_xoa` (ADR-0238 Phần 2, Task 5 vòng 2): tổ chức mời đang ở Thùng rác (cả tập) — dòng lời mời ở màn xác minh / duyệt phiếu bỏ TÊN tổ chức, giữ câu trạng thái.
const LM_COT = `i.id, i.org_party_id, i.phone_key, i.status, i.expires_at, i.held_registration_id, i.created_by, i.created_at, p.display_name AS org_name,
  EXISTS (SELECT 1 FROM v_pty_party_trash x WHERE x.party_id = i.org_party_id) AS org_da_xoa`;
export interface LmDong {
  id: string; org_party_id: string; phone_key: string; status: "MO" | "GIU_CHO_PHIEU" | "DA_DUNG" | "DA_HUY" | "HET_HAN"; expires_at: string; held_registration_id: string | null;
  created_by: string | null; created_at: string; org_name: string; org_da_xoa?: number;
}
// ADR-0238 Phần 2 (Task 5 Bước 3): mã vào tổ chức của tổ chức ĐÃ XOÁ (cả tập — v_pty_party_trash) VẮNG MẶT khi tra theo mã — «Gửi» phiếu đăng ký (route công khai, không cổng ghi được)
// và «Nhận lời mời» bằng mã trả «mã sai» như mã không có; không giữ chỗ lời mời của tổ chức đã xoá. Tra theo mã dòng (LM_THEO_ID) giữ nguyên: lô duyệt / từ chối / dọn phiếu đang giữ cần đọc được.
const LM_THEO_BAM = defineSql("parties", "lm_theo_bam", `SELECT ${LM_COT} FROM pty_org_invite i JOIN pty_party p ON p.id = i.org_party_id WHERE i.code_hash = ?1
   AND i.org_party_id NOT IN (SELECT x.party_id FROM v_pty_party_trash x)`);
export const lmTheoBam = (db: D1Database, hash: string): Promise<LmDong | null> => db.prepare(LM_THEO_BAM).bind(hash).first<LmDong>();
const LM_THEO_ID = defineSql("parties", "lm_theo_id", `SELECT ${LM_COT} FROM pty_org_invite i JOIN pty_party p ON p.id = i.org_party_id WHERE i.id = ?1`);
export const lmTheoId = (db: D1Database, id: string): Promise<LmDong | null> => db.prepare(LM_THEO_ID).bind(id).first<LmDong>();

// Lời mời còn dùng được của MỘT tổ chức (màn tổ chức: mã định danh, trạng thái, hạn — không số điện thoại).
const LM_CUA_TO_CHUC = defineSql(
  "parties",
  "lm_cua_to_chuc",
  `SELECT id, status, expires_at, created_at FROM pty_org_invite WHERE org_party_id = ?1 AND (status = 'GIU_CHO_PHIEU' OR (status = 'MO' AND expires_at > ?2)) ORDER BY created_at DESC, id`,
);
export async function lmCuaToChuc(db: D1Database, org: string, at: string): Promise<{ id: string; trangThai: "MO" | "GIU_CHO_PHIEU"; hetHan: string; taoLuc: string }[]> {
  const { results } = await db.prepare(LM_CUA_TO_CHUC).bind(org, at).all<{ id: string; status: "MO" | "GIU_CHO_PHIEU"; expires_at: string; created_at: string }>();
  return results.map((r) => ({ id: r.id, trangThai: r.status, hetHan: r.expires_at, taoLuc: r.created_at }));
}
// Lời mời MỞ còn hạn gửi tới MỘT số (người được mời xem của chính mình — Đ7.4).
const LM_CUA_SO = defineSql(
  "parties",
  "lm_cua_so",
  `SELECT i.id, i.org_party_id, i.expires_at, p.display_name AS org_name FROM pty_org_invite i JOIN pty_party p ON p.id = i.org_party_id
   WHERE i.phone_key = ?1 AND i.status = 'MO' AND i.expires_at > ?2 AND i.org_party_id NOT IN (SELECT x.party_id FROM v_pty_party_trash x) ORDER BY i.created_at DESC, i.id`,
);
export async function lmCuaSo(db: D1Database, phoneKey: string, at: string): Promise<{ id: string; orgPartyId: string; tenToChuc: string; hetHan: string }[]> {
  const { results } = await db.prepare(LM_CUA_SO).bind(phoneKey, at).all<{ id: string; org_party_id: string; expires_at: string; org_name: string }>();
  return results.map((r) => ({ id: r.id, orgPartyId: r.org_party_id, tenToChuc: r.org_name, hetHan: r.expires_at }));
}

// ---- Câu ghi (chưa chạy) ----
// Huỷ lời mời còn mở / đang giữ (người mời hoặc văn phòng). ?1 id, ?2 tổ chức, ?3 lúc, ?4 người
const LM_HUY = defineSql(
  "parties",
  "lm_huy",
  `UPDATE pty_org_invite SET status = 'DA_HUY', cancelled_by = ?4, cancelled_at = ?3, updated_at = ?3, updated_by = ?4
   WHERE id = ?1 AND org_party_id = ?2 AND status IN ('MO', 'GIU_CHO_PHIEU')`,
);
export const lmHuyStatement = (db: D1Database, v: { id: string; org: string; at: string; by: string }): D1PreparedStatement => db.prepare(LM_HUY).bind(v.id, v.org, v.at, v.by);

/** Lỗi lính gác của lô lời mời: lời mời vừa đổi giữa lúc đọc và lúc ghi (NULL-on-invalid trên cột status NOT NULL — cả lô hỏng). */
export const LOI_GAC_LOI_MOI = /NOT NULL constraint failed: pty_org_invite\.status/;
// Lính gác NULL-on-invalid: CHỈ cột status nhận NULL khi không hợp lệ; mọi cột khác giữ nguyên giá trị cũ trong trường hợp đó (để trigger hình dạng không bắn trước — lỗi luôn là
// «NOT NULL constraint failed: pty_org_invite.status», route nhận ra bằng LOI_GAC_LOI_MOI).
const LM_GIU_HOP_LE = `((status = 'MO' OR (status = 'GIU_CHO_PHIEU' AND held_registration_id = ?2)) AND expires_at > ?4 AND phone_key = ?3)`;
const LM_DUNG_HOP_LE = `(status = 'MO' AND expires_at > ?4 AND phone_key = ?2)`;
const LM_DUNG_PHIEU_HOP_LE = `(status = 'GIU_CHO_PHIEU' AND held_registration_id = ?2 AND phone_key = ?3)`;
// Giữ chỗ cho phiếu lúc GỬI (Đ7.5). Lính gác NULL-on-invalid: lời mời không còn mở (hoặc không đang giữ cho chính phiếu này), quá hạn, khác số ⇒ status NULL ⇒ cả lô gửi hỏng.
// ?1 id, ?2 phiếu, ?3 số của bản khai, ?4 lúc
const LM_GIU_CHO = defineSql(
  "parties",
  "lm_giu_cho",
  `UPDATE pty_org_invite SET
     status = CASE WHEN ${LM_GIU_HOP_LE} THEN 'GIU_CHO_PHIEU' ELSE NULL END,
     held_registration_id = CASE WHEN ${LM_GIU_HOP_LE} THEN ?2 ELSE held_registration_id END, updated_at = ?4, updated_by = NULL
   WHERE id = ?1`,
);
export const lmGiuChoStatement = (db: D1Database, v: { id: string; registrationId: string; phoneKey: string; at: string }): D1PreparedStatement =>
  db.prepare(LM_GIU_CHO).bind(v.id, v.registrationId, v.phoneKey, v.at);
// Bỏ giữ chỗ (phiếu kết thúc không duyệt, bản khai đổi số): về MỞ nếu còn hạn, HẾT HẠN nếu đã quá. Chỉ lời mời ĐANG giữ cho đúng phiếu này. ?1 id, ?2 phiếu, ?3 lúc, ?4 người làm
const LM_BO_GIU = defineSql(
  "parties",
  "lm_bo_giu",
  `UPDATE pty_org_invite SET status = CASE WHEN expires_at > ?3 THEN 'MO' ELSE 'HET_HAN' END, held_registration_id = NULL, updated_at = ?3, updated_by = ?4
   WHERE id = ?1 AND held_registration_id = ?2 AND status = 'GIU_CHO_PHIEU'`,
);
export const lmBoGiuStatement = (db: D1Database, v: { id: string; registrationId: string; at: string; by: string | null }): D1PreparedStatement =>
  db.prepare(LM_BO_GIU).bind(v.id, v.registrationId, v.at, v.by);
// Người đã có tài khoản nhận lời mời (Đ7.4). Lính gác NULL-on-invalid: còn MỞ, còn hạn, số trùng số đăng nhập. ?1 id, ?2 số đăng nhập, ?3 tài khoản, ?4 lúc
const LM_DUNG = defineSql(
  "parties",
  "lm_dung",
  `UPDATE pty_org_invite SET status = CASE WHEN ${LM_DUNG_HOP_LE} THEN 'DA_DUNG' ELSE NULL END,
     used_by_staff_id = CASE WHEN ${LM_DUNG_HOP_LE} THEN ?3 ELSE used_by_staff_id END, used_at = CASE WHEN ${LM_DUNG_HOP_LE} THEN ?4 ELSE used_at END, updated_at = ?4, updated_by = ?3
   WHERE id = ?1`,
);
export const lmDungStatement = (db: D1Database, v: { id: string; phoneKey: string; staffId: string; at: string }): D1PreparedStatement =>
  db.prepare(LM_DUNG).bind(v.id, v.phoneKey, v.staffId, v.at);
// Lô duyệt phiếu dùng lời mời đang giữ (Đ7.5). Lính gác: đang giữ cho ĐÚNG phiếu này, số của bản khai đang duyệt trùng. Không xét hạn (giữ chỗ không hết hạn).
// ?1 id, ?2 phiếu, ?3 số đăng nhập của bản khai, ?4 tài khoản mới, ?5 lúc, ?6 người duyệt
const LM_DUNG_PHIEU = defineSql(
  "parties",
  "lm_dung_phieu",
  `UPDATE pty_org_invite SET status = CASE WHEN ${LM_DUNG_PHIEU_HOP_LE} THEN 'DA_DUNG' ELSE NULL END,
     used_by_staff_id = CASE WHEN ${LM_DUNG_PHIEU_HOP_LE} THEN ?4 ELSE used_by_staff_id END, used_at = CASE WHEN ${LM_DUNG_PHIEU_HOP_LE} THEN ?5 ELSE used_at END, updated_at = ?5, updated_by = ?6
   WHERE id = ?1`,
);
export const lmDungPhieuStatement = (db: D1Database, v: { id: string; registrationId: string; phoneKey: string; staffId: string; at: string; by: string }): D1PreparedStatement =>
  db.prepare(LM_DUNG_PHIEU).bind(v.id, v.registrationId, v.phoneKey, v.staffId, v.at, v.by);
// «Thành viên của» mở từ lời mời vừa dùng TRONG CÙNG lô (câu đứng ngay sau câu dùng): chỉ chèn khi lời mời đã DA_DUNG đúng lúc ?5. ?1 id, ?2 người, ?3 tổ chức, ?4 ngày, ?5 lúc, ?6 người làm, ?7 lời mời
const LM_THANH_VIEN = defineSql(
  "parties",
  "lm_thanh_vien",
  `INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, 'MEMBER_OF', ?4, NULL, ?5, ?6, ?5, ?6
   WHERE EXISTS (SELECT 1 FROM pty_org_invite i WHERE i.id = ?7 AND i.org_party_id = ?3 AND i.status = 'DA_DUNG' AND i.used_at = ?5)`,
);
export const lmThanhVienStatement = (db: D1Database, v: { id: string; person: string; org: string; ngay: string; at: string; by: string; inviteId: string }): D1PreparedStatement =>
  db.prepare(LM_THANH_VIEN).bind(v.id, v.person, v.org, v.ngay, v.at, v.by, v.inviteId);

// Tác nhân dọn (Ruling R6): lời mời MỞ quá hạn ⇒ HẾT HẠN (giữ chỗ không bao giờ hết hạn ở đây). ?1 lúc, ?2 người làm (mã tác nhân)
const LM_HET_HAN = defineSql(
  "parties",
  "lm_het_han",
  `UPDATE pty_org_invite SET status = 'HET_HAN', updated_at = ?1, updated_by = ?2 WHERE status = 'MO' AND expires_at <= ?1`,
);
export const lmHetHanStatement = (db: D1Database, at: string, by: string): D1PreparedStatement => db.prepare(LM_HET_HAN).bind(at, by);
/** Dấu ẩn danh thay số điện thoại của lời mời đã kết thúc quá hạn giữ. */
export const DAU_AN_DANH_LOI_MOI = "(đã ẩn)";
// Lời mời đã kết thúc (dùng / huỷ / hết hạn) từ trước ?1 ⇒ thay số bằng dấu ẩn danh, ghi erased_at. Dòng cuối không đổi gì ngoài hai cột này, nên updated_at = lúc kết thúc. ?1 mốc, ?2 lúc, ?3 người làm
const LM_AN_DANH = defineSql(
  "parties",
  "lm_an_danh",
  `UPDATE pty_org_invite SET phone_key = '${DAU_AN_DANH_LOI_MOI}', erased_at = ?2, updated_at = ?2, updated_by = ?3
   WHERE status IN ('DA_DUNG', 'DA_HUY', 'HET_HAN') AND erased_at IS NULL AND updated_at <= ?1`,
);
export const lmAnDanhStatement = (db: D1Database, moc: string, at: string, by: string): D1PreparedStatement => db.prepare(LM_AN_DANH).bind(moc, at, by);

// ---- ĐIỀU KIỆN CHẶN XOÁ HỒ SƠ / TÀI KHOẢN (ADR-0238 Phần 2, Task 2; kế hoạch 2026-12-03 «Quyết định»; ruling 6 của sổ điều phối) -------------------------------------
// Chỉ gốc lắp ráp gọi (src/index.ts: vuongXoaHoSo / cauGacXoaHoSo / vuongXoaTaiKhoan / cauGacXoaTaiKhoan). Câu đếm và câu gác dựng từ CÙNG một hằng biểu thức
// (src/shared/thung-rac-ho-so.ts — bài so đôi src/thung-rac-ho-so-cau-gac.test.ts).
/** TẬP HỒ SƠ: hồ sơ ?1 và mọi hồ sơ phụ đã gộp THẲNG vào nó (một bước — trigger 0056 cấm chuỗi gộp; khuôn TAP_HO_SO_TU). */
const TAP_HO_SO_XOA = defineSql("parties", "xoa_tap_ho_so", "SELECT p.id FROM pty_party p WHERE p.id = ?1 OR p.merged_into_id = ?1 ORDER BY p.id");
export async function tapHoSoXoa(db: D1Database, partyId: string): Promise<string[]> {
  return (await db.prepare(TAP_HO_SO_XOA).bind(partyId).all<{ id: string }>()).results.map((r) => r.id);
}
/**
 * Câu gác «tập hồ sơ không đổi» (?1 hồ sơ, ?2 mảng JSON tập đã đọc): có hồ sơ phụ MỚI gộp vào ?1 sau lúc đọc, hoặc chính ?1 vừa bị gộp vào hồ sơ khác ⇒ ném lỗi, cả lô Xoá lui
 * (mọi câu gác khác của lô xét trên tập đã đọc). Gộp không tách lại được (pty_party_merge_set_once) nên chỉ cần bắt phần THÊM.
 */
export const DK_TAP_HO_SO_DOI = `(EXISTS (SELECT 1 FROM pty_party p WHERE p.merged_into_id = ?1 AND p.id NOT IN (SELECT value FROM json_each(?2)))
     OR EXISTS (SELECT 1 FROM pty_party p WHERE p.id = ?1 AND p.merged_into_id IS NOT NULL))`;
const GAC_TAP_HO_SO = defineSql("parties", "xoa_gac_tap_ho_so", cauGacVuongMau("tap_ho_so_doi", DK_TAP_HO_SO_DOI));
export const cauGacTapHoSo = (db: D1Database, partyId: string, tap: readonly string[]): D1PreparedStatement => db.prepare(GAC_TAP_HO_SO).bind(partyId, JSON.stringify(tap));
/**
 * Ruling 6 của sổ điều phối (trigger 0198 khoá mọi câu sửa quan hệ có một đầu ở Thùng rác; cộng trigger 0175 «không đóng người quản lý khi tổ chức còn thành viên» ⇒ tổ chức còn sống
 * kẹt nếu xoá người còn quan hệ mở): còn QUAN HỆ MỞ (chưa có ngày kết thúc, mọi loại) giữa một hồ sơ của tập và một hồ sơ NGOÀI tập KHÔNG ở Thùng rác ⇒ chặn. Hai phần không chồng nhau:
 * «người quản lý của tổ chức» (MANAGER_OF đi từ tập — tổ chức có đúng một người quản lý, nên là người quản lý duy nhất; câu nói giao người mới) và mọi quan hệ còn lại (kể cả MANAGER_OF đi
 * VÀO tập khi xoá chính tổ chức). Quan hệ giữa hai hồ sơ cùng tập không tính (cùng vào Thùng rác). ?1 = TẬP HỒ SƠ (mảng JSON).
 */
const NGOAI_TAP_CON_SONG = (cot: string): string => `${cot} NOT IN (SELECT value FROM json_each(?1)) AND ${cot} NOT IN (SELECT x.party_id FROM v_pty_party_trash x)`;
export const DEM_QUAN_LY_TO_CHUC_CUA_TAP = `(SELECT count(*) FROM pty_party_relationship r WHERE r.valid_to_date IS NULL AND r.relationship_type_code = 'MANAGER_OF'
     AND ${trongTap("r.from_party_id")} AND ${NGOAI_TAP_CON_SONG("r.to_party_id")})`;
export const DEM_QUAN_HE_MO_CUA_TAP = `(SELECT count(*) FROM pty_party_relationship r WHERE r.valid_to_date IS NULL
     AND NOT (r.relationship_type_code = 'MANAGER_OF' AND ${trongTap("r.from_party_id")})
     AND ((${trongTap("r.from_party_id")} AND ${NGOAI_TAP_CON_SONG("r.to_party_id")}) OR (${trongTap("r.to_party_id")} AND ${NGOAI_TAP_CON_SONG("r.from_party_id")})))`;
const VUONG_QUAN_HE = defineSql("parties", "xoa_ho_so_vuong_quan_he",
  cauDemVuongMau([["quan_ly_to_chuc", DEM_QUAN_LY_TO_CHUC_CUA_TAP], ["quan_he_mo", DEM_QUAN_HE_MO_CUA_TAP]]));
const GAC_QUAN_LY = defineSql("parties", "xoa_ho_so_gac_quan_ly_to_chuc", gacTuDem("quan_ly_to_chuc", DEM_QUAN_LY_TO_CHUC_CUA_TAP));
const GAC_QUAN_HE = defineSql("parties", "xoa_ho_so_gac_quan_he_mo", gacTuDem("quan_he_mo", DEM_QUAN_HE_MO_CUA_TAP));
export async function demQuanHeCuaTap(db: D1Database, tap: readonly string[]): Promise<{ quan_ly_to_chuc: number; quan_he_mo: number }> {
  const r = await db.prepare(VUONG_QUAN_HE).bind(JSON.stringify(tap)).first<{ quan_ly_to_chuc: number; quan_he_mo: number }>();
  return { quan_ly_to_chuc: r?.quan_ly_to_chuc ?? 0, quan_he_mo: r?.quan_he_mo ?? 0 };
}
export const cauGacQuanHeCuaTap = (db: D1Database, tap: readonly string[]): D1PreparedStatement[] =>
  [db.prepare(GAC_QUAN_LY).bind(JSON.stringify(tap)), db.prepare(GAC_QUAN_HE).bind(JSON.stringify(tap))];
/**
 * Ruling 16 của sổ điều phối (Task 5 vòng 2), ?1 = TẬP HỒ SƠ (mảng JSON):
 * (a) lời mời vào tổ chức ĐANG GIỮ CHỖ cho một phiếu đăng ký chưa xong (`GIU_CHO_PHIEU` — mọi lô kết thúc phiếu: duyệt, từ chối ở hai bước, người đăng ký rút, tác nhân dọn hết hạn, đều
 *     bỏ giữ / dùng lời mời) ⇒ chặn xoá tổ chức: ba lệnh đóng phiếu phải bỏ giữ được nên tổ chức không vào Thùng rác trước. Lời mời MỞ chưa giữ không chặn (người nhận gặp «mã sai» / 410).
 * (b) yêu cầu đổi người quản lý ĐANG MỞ trỏ tập — ở tổ chức hay ở người được đề xuất ⇒ chặn, tới khi văn phòng giao người quản lý (lô giao đóng mọi yêu cầu đang mở của tổ chức).
 */
export const DEM_LOI_MOI_DANG_GIU_CUA_TAP = `(SELECT count(*) FROM pty_org_invite i WHERE i.status = 'GIU_CHO_PHIEU' AND ${trongTap("i.org_party_id")})`;
export const DEM_YEU_CAU_CHUYEN_MO_CUA_TAP = `(SELECT count(*) FROM pty_org_transfer_request q WHERE q.status = 'MO'
     AND (${trongTap("q.org_party_id")} OR ${trongTap("q.proposed_person_party_id")}))`;
const VUONG_TO_CHUC = defineSql("parties", "xoa_ho_so_vuong_to_chuc",
  cauDemVuongMau([["loi_moi_dang_giu", DEM_LOI_MOI_DANG_GIU_CUA_TAP], ["yeu_cau_chuyen_mo", DEM_YEU_CAU_CHUYEN_MO_CUA_TAP]]));
const GAC_LOI_MOI_DANG_GIU = defineSql("parties", "xoa_ho_so_gac_loi_moi_dang_giu", gacTuDem("loi_moi_dang_giu", DEM_LOI_MOI_DANG_GIU_CUA_TAP));
const GAC_YEU_CAU_CHUYEN_MO = defineSql("parties", "xoa_ho_so_gac_yeu_cau_chuyen_mo", gacTuDem("yeu_cau_chuyen_mo", DEM_YEU_CAU_CHUYEN_MO_CUA_TAP));
export async function demToChucCuaTap(db: D1Database, tap: readonly string[]): Promise<{ loi_moi_dang_giu: number; yeu_cau_chuyen_mo: number }> {
  const r = await db.prepare(VUONG_TO_CHUC).bind(JSON.stringify(tap)).first<{ loi_moi_dang_giu: number; yeu_cau_chuyen_mo: number }>();
  return { loi_moi_dang_giu: r?.loi_moi_dang_giu ?? 0, yeu_cau_chuyen_mo: r?.yeu_cau_chuyen_mo ?? 0 };
}
export const cauGacToChucCuaTap = (db: D1Database, tap: readonly string[]): D1PreparedStatement[] =>
  [db.prepare(GAC_LOI_MOI_DANG_GIU).bind(JSON.stringify(tap)), db.prepare(GAC_YEU_CAU_CHUYEN_MO).bind(JSON.stringify(tap))];

// ---- ADR-0257 Đ1.2 (f), Đ5.1 (Task 3): «có hồ sơ mang liên hệ này» và dấu «chờ hậu kiểm» ----
// Liên hệ trùng: MỌI dòng `pty_contact_point` — kể cả hồ sơ ngưng, đã gộp, ở Thùng rác, liên hệ đã đóng, hồ sơ tổ chức (không lọc gì: đọc chặt hơn chữ ADR, lệch thì phiếu về đường
// văn phòng — an toàn). ?1 = số đã chuẩn hoá (`normalizePhone`), ?2 = email chữ thường. Chỉ trả đúng / sai, không mã hồ sơ, không số.
const LIEN_HE_TRUNG = defineSql("parties", "co_ho_so_mang_lien_he",
  `SELECT (EXISTS (SELECT 1 FROM pty_contact_point c WHERE c.contact_kind_code = 'PHONE' AND c.value_normalized = ?1)
        OR EXISTS (SELECT 1 FROM pty_contact_point c WHERE c.contact_kind_code = 'EMAIL' AND c.value_normalized = ?2)) AS co`);
export async function coHoSoMangLienHeRow(db: D1Database, so: string, email: string): Promise<boolean> {
  return ((await db.prepare(LIEN_HE_TRUNG).bind(so, email).first<{ co: number }>())?.co ?? 0) === 1;
}
// Dấu chờ hậu kiểm (bảng chỉ-thêm pty_post_review_mark, migration 0228): ĐẶT = một dòng SET (chỉ mục một-SET-mỗi-hồ-sơ là lưới); GỠ = một dòng CLEAR trỏ dòng SET còn mở của chính hồ
// sơ (tra trong câu) — không có dấu đang mở ⇒ 0 dòng (người gọi đọc `changes`). `created_by` là chữ: mã tác nhân hoặc id tài khoản (ADR-0003, không khoá ngoại).
const DAT_DAU_CHO_HAU_KIEM = defineSql("parties", "dau_cho_hau_kiem_dat",
  `INSERT INTO pty_post_review_mark (id, party_id, kind, clears_id, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, 'SET', NULL, ?3, ?4, ?3, ?4)`);
const GO_DAU_CHO_HAU_KIEM = defineSql("parties", "dau_cho_hau_kiem_go",
  `INSERT INTO pty_post_review_mark (id, party_id, kind, clears_id, created_at, created_by, updated_at, updated_by)
   SELECT ?1, s.party_id, 'CLEAR', s.id, ?3, ?4, ?3, ?4 FROM pty_post_review_mark s
   WHERE s.party_id = ?2 AND s.kind = 'SET' AND NOT EXISTS (SELECT 1 FROM pty_post_review_mark c WHERE c.kind = 'CLEAR' AND c.clears_id = s.id)`);
export const datDauChoHauKiemStatement = (db: D1Database, v: { partyId: string; at: string; by: string }): D1PreparedStatement =>
  db.prepare(DAT_DAU_CHO_HAU_KIEM).bind(crypto.randomUUID(), v.partyId, v.at, v.by);
export const goDauChoHauKiemStatement = (db: D1Database, v: { partyId: string; at: string; by: string }): D1PreparedStatement =>
  db.prepare(GO_DAU_CHO_HAU_KIEM).bind(crypto.randomUUID(), v.partyId, v.at, v.by);
/** ADR-0257 Đ5.6: hồ sơ còn dấu chờ hậu kiểm (view của chính parties — cùng view billing, orders và trigger đơn đọc). Cổng gộp hồ sơ dùng. */
const DAU_CHO_HAU_KIEM_MO = defineSql("parties", "dau_cho_hau_kiem_mo", `SELECT 1 AS x FROM v_pty_post_review_pending WHERE party_id = ?1 LIMIT 1`);
export const dangChoHauKiem = async (db: D1Database, partyId: string): Promise<boolean> => (await db.prepare(DAU_CHO_HAU_KIEM_MO).bind(partyId).first()) !== null;
/** ADR-0257 Đ4.1 (ADR-0125): hồ sơ trong tập có phiếu tự khai «Hồ sơ của tôi» đang chờ xác minh — danh sách «Chờ hậu kiểm» của dang-ky hiện cờ, không nội dung phiếu. */
const CO_PHIEU_TU_KHAI_CHO = defineSql("parties", "co_phieu_tu_khai_cho",
  "SELECT DISTINCT party_id FROM pty_self_submission WHERE status = 'CHO_XAC_MINH' AND party_id IN (SELECT value FROM json_each(?1))");
export async function coPhieuTuKhaiChoRow(db: D1Database, partyIds: readonly string[]): Promise<Set<string>> {
  if (partyIds.length === 0) return new Set();
  return new Set((await db.prepare(CO_PHIEU_TU_KHAI_CHO).bind(JSON.stringify(partyIds)).all<{ party_id: string }>()).results.map((r) => r.party_id));
}
