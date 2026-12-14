// SQL của bảng `staff` và `stf_*`. Mọi câu đi qua defineSql (ADR-0002 điều 8(b)) và tệp này import bằng đuôi .ts để bài kiểm kiến trúc nạp được.
// Tên người dùng KHÔNG đọc từ cột staff.full_name (cột chết, ADR-0005) mà từ hồ sơ qua view công bố v_pty_party_label (LEFT JOIN: tài khoản
// chưa có hồ sơ — khoảng giữa hai lần triển khai N1 — vẫn hiện, nhãn "(chưa có hồ sơ)"). Quyền đọc từ stf_permission trong CÙNG một truy vấn
// (D1 giới hạn số truy vấn mỗi lần gọi Worker và getActiveStaff chạy ở mọi request). Không có SELECT * (R-N1-14).
import { PERMISSION_CODES, isPermissionCode, type PermissionCode } from "../../shared/permissions.ts";
import { defineSql } from "../../shared/sql-registry.ts";
import { GOC_QUYEN_XOA_THU_TU, ROLES, ROLE_CODES, type GocQuyenXoa } from "../../shared/roles.ts";
import { cauChotMau } from "../../shared/quyen-xoa-theo-vai.ts";
import { cauDemVuongMau, cauGacVuongMau, gacTuDem } from "../../shared/thung-rac-ho-so.ts";

export const NO_PARTY_LABEL = "(chưa có hồ sơ)";

/** Hàng tài khoản dùng cho hiển thị/quản trị (KHÔNG có pin_hash). */
export interface StaffRow {
  id: string;
  phone: string;
  active: number;
  created_at: string;
  credentials_changed_at: number | null;
  /** Lần đăng nhập thành công gần nhất (ISO UTC); null = chưa từng (kể từ migration 0015). */
  last_login_at: string | null;
  party_id: string | null;
  label: string;
  /** group_concat mã quyền đang mở; null nếu không có quyền nào. */
  permissions: string | null;
}
/** Hàng dùng khi xác thực: thêm pin_hash. */
export interface StaffAuthRow extends StaffRow {
  pin_hash: string;
  /** Chỉ câu find_by_id: nút thanh dưới đã chọn (ADR-0187 Đ2.3), khoá trang cách nhau dấu phẩy; null = mặc định. */
  thanh_duoi?: string | null;
  /** Chỉ câu find_by_id: email đăng nhập (ADR-0257 Đ6) — chỉ tài khoản do máy mở có; null = không. Không nằm trong COLUMNS (danh sách Quản lý tài khoản không mang). */
  login_email?: string | null;
}

export const parsePermissions = (s: string | null): PermissionCode[] =>
  PERMISSION_CODES.filter((code) => (s ?? "").split(",").filter(isPermissionCode).includes(code));

const COLUMNS = `s.id, s.phone, s.active, s.created_at, s.credentials_changed_at, s.last_login_at, s.party_id,
  COALESCE(pl.display_name, '${NO_PARTY_LABEL}') AS label,
  (SELECT group_concat(p.permission_type_code) FROM stf_permission p WHERE p.staff_id = s.id AND p.valid_to_at IS NULL) AS permissions`;
const FROM = "FROM staff s LEFT JOIN v_pty_party_label pl ON pl.id = s.party_id";

const FIND_BY_PHONE = defineSql("staff", "find_by_phone", `SELECT ${COLUMNS}, s.pin_hash ${FROM} WHERE s.phone = ?1`);
// ADR-0187 Đ2.3: thêm cột con `thanh_duoi` (nút thanh dưới đã chọn) NGAY TRONG câu này — câu chạy ở mọi request (getActiveStaff), nên GET /api/auth/me vẫn
// đúng 3 câu đọc (src/modules/auth/nen-moi-yeu-cau.test.ts). Không thêm vào COLUMNS chung (LIST dùng nó).
const FIND_BY_ID = defineSql("staff", "find_by_id", `SELECT ${COLUMNS}, s.pin_hash, (SELECT g.trang FROM stf_thanh_duoi g WHERE g.staff_id = s.id) AS thanh_duoi, s.login_email ${FROM} WHERE s.id = ?1`);
// ADR-0257 Đ6.2: tra tài khoản theo email đăng nhập (đã chữ thường hoá — `chuanHoaEmailDangNhap`). Chỉ mục duy nhất staff_login_email_uq ⇒ tối đa một dòng; kể cả tài khoản ngưng
// (người gọi tự xét `active`, như find_by_phone).
const FIND_BY_LOGIN_EMAIL = defineSql("staff", "find_by_login_email", `SELECT ${COLUMNS}, s.pin_hash ${FROM} WHERE s.login_email = ?1`);
// Ghi đè tại chỗ (một dòng mỗi tài khoản — sở thích hiển thị, lịch sử ở nhật ký); ?2 NULL = «Về mặc định», không xoá dòng (migration 0153).
const UPSERT_THANH_DUOI = defineSql(
  "staff",
  "upsert_thanh_duoi",
  `INSERT INTO stf_thanh_duoi (staff_id, trang, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?1, ?3, ?1)
   ON CONFLICT(staff_id) DO UPDATE SET trang = excluded.trang, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
);
// ADR-0013 điều 4: hồ sơ gắn tài khoản nào (kể cả tài khoản đang ngưng). staff_party_uq ⇒ tối đa một dòng.
const LIST = defineSql("staff", "list", `SELECT ${COLUMNS} ${FROM} ORDER BY s.active DESC, pl.sort_key COLLATE NOCASE, s.created_at`);

/** Đếm quản trị viên đang hoạt động (có quyền ADMIN đang mở). */
const COUNT_ACTIVE_ADMINS = defineSql(
  "staff",
  "count_active_admins",
  `SELECT count(*) AS n FROM staff s JOIN stf_permission p ON p.staff_id = s.id AND p.permission_type_code = 'ADMIN' AND p.valid_to_at IS NULL WHERE s.active = 1`,
);

// Câu bảo vệ "còn quản trị viên hoạt động KHÁC tài khoản ?N" — nằm ngay trong câu ghi nên hai admin sửa nhau cùng lúc cũng không thể làm hết admin
// (D1 tuần tự hoá các batch). ?N là id tài khoản bị ảnh hưởng.
const OTHER_ADMIN = (n: number): string =>
  `(SELECT count(*) FROM staff s2 JOIN stf_permission p2 ON p2.staff_id = s2.id AND p2.permission_type_code = 'ADMIN' AND p2.valid_to_at IS NULL WHERE s2.active = 1 AND s2.id <> ?${n}) >= 1`;

// «Toàn quyền CÒN LẠI» — MỘT định nghĩa cho ba chỗ: câu đếm + câu gác của lệnh Xoá tài khoản (DEM_TOAN_QUYEN_CON_LAI, ?1), và câu bảo vệ trong lô ngưng / gỡ quyền (OTHER_SUPER_ADMIN).
// Đang hoạt động (`staff.active = 1` — view v_stf_toan_quyen KHÔNG lọc active), không ở Thùng rác (v_stf_staff_trash), khác `?n`, giữ SUPER_ADMIN đang mở.
const TOAN_QUYEN_CON_LAI = (n: number): string =>
  `(SELECT count(*) FROM staff s WHERE s.active = 1 AND s.id <> ?${n} AND s.id NOT IN (SELECT x.staff_id FROM v_stf_staff_trash x)
     AND EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = s.id AND p.permission_type_code = 'SUPER_ADMIN' AND p.valid_to_at IS NULL))`;
// Câu bảo vệ «còn Toàn quyền hoạt động KHÁC tài khoản ?N» — đứng trong câu ghi như OTHER_ADMIN: hai Toàn quyền ngưng / gỡ quyền của nhau cùng lúc thì lô sau thua (D1 tuần tự hoá các batch).
const OTHER_SUPER_ADMIN = (n: number): string => `${TOAN_QUYEN_CON_LAI(n)} >= 1`;

// role/full_name là cột CHẾT (ADR-0005): ghi hằng để thoả NOT NULL, không ai đọc. full_name ghi '' (không sao chép tên hồ sơ để khỏi lệch).
// ?6 = hạn ân hạn bảo mật hai lớp (ADR-0074 điều 1; `mfaGraceOnCreate` của rules.ts) — NULL với tài khoản chỉ có quyền bên ngoài.
const INSERT_STAFF = defineSql(
  "staff",
  "insert",
  `INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id, mfa_grace_until) VALUES (?1, '', ?2, ?3, 'sales', 1, ?4, ?5, ?6)`,
);
// Biến thể TẮT (ADR-0207 Đ5; đợt 1 Task 7): tài khoản sinh lúc DUYỆT phiếu đăng ký, `active = 0` tới khi người đăng ký tự đặt PIN (Đ6). Không ghi hạn lớp hai (chỉ vai bên ngoài — bài cham-tai-khoan.test.ts ghim tập câu ghi cột đó).
const INSERT_STAFF_INACTIVE = defineSql(
  "staff",
  "insert_inactive",
  `INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id, login_email) VALUES (?1, '', ?2, ?3, 'sales', 0, ?4, ?5, ?6)`,
);
// Kích hoạt (ADR-0207 Đ6): đặt PIN + bật + đẩy credentials_changed_at. `active = 0` trong WHERE: lệnh lặp / tài khoản đã bật KHÔNG bị ghi đè PIN.
const SET_PIN_ACTIVATE = defineSql(
  "staff",
  "set_pin_activate",
  "UPDATE staff SET pin_hash = ?2, active = 1, credentials_changed_at = ?3 WHERE id = ?1 AND active = 0",
);
// ADR-0074: hai mốc của cổng lớp hai ở đăng nhập (module auth đọc qua `mfaDeadlinesOf` của index.ts — không đọc thẳng bảng staff).
const MFA_DEADLINES = defineSql("staff", "mfa_deadlines", "SELECT mfa_grace_until, mfa_enroll_until FROM staff WHERE id = ?1");
export async function mfaDeadlinesRow(db: D1Database, id: string): Promise<{ mfa_grace_until: string | null; mfa_enroll_until: string | null } | null> {
  return db.prepare(MFA_DEADLINES).bind(id).first<{ mfa_grace_until: string | null; mfa_enroll_until: string | null }>();
}
// Nhãn "Hai lớp" ở danh sách Quản lý tài khoản (kế hoạch Task 6): hạn ân hạn của MỌI tài khoản trong một câu.
const MFA_GRACE_ALL = defineSql("staff", "mfa_grace_all", "SELECT id, mfa_grace_until FROM staff");
export async function mfaGraceAll(db: D1Database): Promise<Map<string, string | null>> {
  return new Map((await db.prepare(MFA_GRACE_ALL).all<{ id: string; mfa_grace_until: string | null }>()).results.map((r) => [r.id, r.mfa_grace_until]));
}
// Ân hạn 14 ngày khi trở thành nội bộ / kích hoạt lại (ADR-0074 điều 1): CHỈ khi tài khoản đang hoạt động và CHƯA từng có hạn (NULL). Hạn đã qua không gia hạn
// tự động (vòng sửa 1 Task 6 — điều phối quyết): đi đường Quản trị tắt lớp hai → cửa sổ 24 giờ.
const MFA_GRACE_IF_NULL = defineSql("staff", "mfa_grace_if_null", "UPDATE staff SET mfa_grace_until = ?2 WHERE id = ?1 AND active = 1 AND mfa_grace_until IS NULL");
export const mfaGraceIfNullRow = (db: D1Database, id: string, until: string): D1PreparedStatement => db.prepare(MFA_GRACE_IF_NULL).bind(id, until);
// Cửa sổ bật lại 24 giờ sau khi Quản trị/Toàn quyền tắt lớp hai (ADR-0074 điều 5); NULL = không mở (tài khoản bên ngoài — ADR-G1 chưa duyệt) hoặc đã bật xong.
const MFA_ENROLL_SET = defineSql("staff", "mfa_enroll_set", "UPDATE staff SET mfa_enroll_until = ?2 WHERE id = ?1");
export const mfaEnrollSetRow = (db: D1Database, id: string, until: string | null): D1PreparedStatement => db.prepare(MFA_ENROLL_SET).bind(id, until);
// phone/active tuỳ chọn (COALESCE); ?4 = 1 khi thay đổi này có thể làm mất một quản trị viên (ngưng tài khoản đang là ADMIN); ?5 = 1 khi có thể làm mất một Toàn quyền (ngưng tài khoản đang là SUPER_ADMIN).
const UPDATE_STAFF = defineSql(
  "staff",
  "update",
  `UPDATE staff SET phone = COALESCE(?2, phone), active = COALESCE(?3, active) WHERE id = ?1 AND (?4 = 0 OR ${OTHER_ADMIN(1)}) AND (?5 = 0 OR ${OTHER_SUPER_ADMIN(1)})`,
);
// ADR-0259 Đ2.2: đặt email đăng nhập của CHÍNH tài khoản (email đã chuẩn hoá ở route; mã đã tiêu trước lô — cách (b)) và gỡ về rỗng (Đ6 câu 1 = a: hai lô xoá).
// Không điều kiện nào khác: chỉ mục staff_login_email_uq là lưới chặn trùng cuối cùng (lô hỏng ⇒ route trả 409); CHECK của cột (migration 0228) chặn chữ hoa / khoảng trắng.
const SET_LOGIN_EMAIL = defineSql("staff", "set_login_email", "UPDATE staff SET login_email = ?2 WHERE id = ?1");
const CLEAR_LOGIN_EMAIL = defineSql("staff", "clear_login_email", "UPDATE staff SET login_email = NULL WHERE id = ?1 AND login_email IS NOT NULL");
export const datEmailDangNhapRow = (db: D1Database, id: string, email: string): D1PreparedStatement => db.prepare(SET_LOGIN_EMAIL).bind(id, email);
export const goEmailDangNhapRow = (db: D1Database, id: string): D1PreparedStatement => db.prepare(CLEAR_LOGIN_EMAIL).bind(id);
const RECORD_LOGIN = defineSql("staff", "record_login", "UPDATE staff SET last_login_at = ?2 WHERE id = ?1");
/** Tên HIỂN THỊ theo id tài khoản (view công bố của chính module) — ruling R-P20: CHỈ id + nhãn, không SĐT, không email, không quyền. */
const LABELS_BY_IDS = defineSql("staff", "labels_by_ids", "SELECT id, label FROM v_stf_staff_label WHERE id IN (SELECT value FROM json_each(?1))");
export async function labelsByIds(db: D1Database, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  return new Map((await db.prepare(LABELS_BY_IDS).bind(JSON.stringify(ids)).all<{ id: string; label: string }>()).results.map((r) => [r.id, r.label]));
}
// ADR-0075 điều 7: chủ của các dòng sổ phiên — tên hiển thị + mốc lưới credentials_changed_at (để màn sổ phiên tính trạng thái theo lưới). Không SĐT, không quyền.
const SESSION_OWNERS = defineSql(
  "staff",
  "session_owners_by_ids",
  `SELECT s.id, COALESCE(pl.display_name, '${NO_PARTY_LABEL}') AS label, s.credentials_changed_at,
    (SELECT group_concat(p.permission_type_code) FROM stf_permission p WHERE p.staff_id = s.id AND p.valid_to_at IS NULL) AS permissions
   ${FROM} WHERE s.id IN (SELECT value FROM json_each(?1))`,
);
export async function sessionOwnersByIds(
  db: D1Database,
  ids: readonly string[],
): Promise<Map<string, { label: string; credentialsChangedAt: number | null; permissions: PermissionCode[] }>> {
  if (ids.length === 0) return new Map();
  const { results } = await db.prepare(SESSION_OWNERS).bind(JSON.stringify(ids)).all<{ id: string; label: string; credentials_changed_at: number | null; permissions: string | null }>();
  return new Map(results.map((r) => [r.id, { label: r.label, credentialsChangedAt: r.credentials_changed_at, permissions: parsePermissions(r.permissions) }]));
}
// ADR-0125 đ3, đ5: MỌI tài khoản cho route xác minh phiếu tự khai — chỉ id, hoạt động, hồ sơ gắn, mã quyền ĐANG HIỆU LỰC (cùng điều kiện `valid_to_at IS NULL` của câu đọc quyền ở trên).
// Không SĐT, không email, không tên. MỘT truy vấn (quy mô ~30 nhân viên + ~1000 đối tác — ADR-0014).
const TAI_KHOAN_CHO_XAC_MINH = defineSql("staff", "tai_khoan_cho_xac_minh",
  `SELECT s.id, s.active, s.party_id,
    (SELECT group_concat(p.permission_type_code) FROM stf_permission p WHERE p.staff_id = s.id AND p.valid_to_at IS NULL) AS permissions
   FROM staff s`);
export async function taiKhoanChoXacMinhRows(db: D1Database): Promise<{ id: string; permissions: PermissionCode[]; active: boolean; partyId: string | null }[]> {
  const { results } = await db.prepare(TAI_KHOAN_CHO_XAC_MINH).all<{ id: string; active: number; party_id: string | null; permissions: string | null }>();
  return results.map((r) => ({ id: r.id, permissions: parsePermissions(r.permissions), active: r.active === 1, partyId: r.party_id }));
}
const SET_PIN = defineSql("staff", "set_pin", "UPDATE staff SET pin_hash = ?2, credentials_changed_at = ?3 WHERE id = ?1");
const TOUCH_CREDENTIALS = defineSql("staff", "touch_credentials", "UPDATE staff SET credentials_changed_at = ?2 WHERE id = ?1");
// Chỉ đẩy khi câu NGAY TRƯỚC trong cùng batch có đổi dòng (gỡ passkey): changes() trong WHERE nhìn thấy câu đã hoàn tất trước đó — cùng cơ chế với nhật ký `onlyIf`.
const TOUCH_CREDENTIALS_IF_CHANGED = defineSql("staff", "touch_credentials_if_changed", "UPDATE staff SET credentials_changed_at = ?2 WHERE id = ?1 AND changes() > 0");
const INSERT_PERMISSION = defineSql(
  "staff",
  "insert_permission",
  `INSERT OR IGNORE INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?4, ?5, ?4, ?5 WHERE (?6 = 0 OR ${OTHER_ADMIN(2)})`,
);
const CLOSE_PERMISSION = defineSql(
  "staff",
  "close_permission",
  `UPDATE stf_permission SET valid_to_at = ?3, updated_at = ?3, updated_by = ?4
   WHERE staff_id = ?1 AND permission_type_code = ?2 AND valid_to_at IS NULL AND (?5 = 0 OR ${OTHER_ADMIN(1)})`,
);

export const findByPhone = (db: D1Database, phone: string): Promise<StaffAuthRow | null> => db.prepare(FIND_BY_PHONE).bind(phone).first<StaffAuthRow>();
export const findByLoginEmail = (db: D1Database, email: string): Promise<StaffAuthRow | null> => db.prepare(FIND_BY_LOGIN_EMAIL).bind(email).first<StaffAuthRow>();
// ADR-0257 Đ1.2 (e): số (đã chuẩn hoá) đã là số đăng nhập, hoặc email (chữ thường) đã là email đăng nhập, của BẤT KỲ tài khoản nào — kể cả ngưng, ở Thùng rác (dòng staff không bao giờ
// bị xoá). Chỉ đúng / sai. Chỉ mục staff.phone UNIQUE và staff_login_email_uq là lưới cuối cho hai lời gọi song song.
const DINH_DANH_DA_DUNG = defineSql("staff", "dinh_danh_dang_nhap_da_dung",
  "SELECT (EXISTS (SELECT 1 FROM staff s WHERE s.phone = ?1) OR EXISTS (SELECT 1 FROM staff s WHERE s.login_email = ?2)) AS co");
export async function dinhDanhDangNhapDaDungRow(db: D1Database, phone: string, email: string): Promise<boolean> {
  return ((await db.prepare(DINH_DANH_DA_DUNG).bind(phone, email).first<{ co: number }>())?.co ?? 0) === 1;
}
// ADR-0263 Đ3: email (chữ thường) là email đăng nhập của tài khoản nào — đang hoạt động (active = 1, không ở Thùng rác) hay đang ngưng (active = 0 — kể cả chưa kích hoạt — hoặc
// đang ở Thùng rác). Không trả mã tài khoản. Chỉ mục staff_login_email_uq: tối đa một dòng.
const TRANG_THAI_EMAIL_DN = defineSql("staff", "trang_thai_email_dang_nhap",
  "SELECT CASE WHEN s.active = 1 AND NOT EXISTS (SELECT 1 FROM stf_staff_trash t WHERE t.staff_id = s.id AND t.restored_at IS NULL) THEN 'hoat-dong' ELSE 'ngung' END AS tt " +
    "FROM staff s WHERE s.login_email = ?1");
export async function trangThaiEmailDangNhapRow(db: D1Database, email: string): Promise<"hoat-dong" | "ngung" | null> {
  return (await db.prepare(TRANG_THAI_EMAIL_DN).bind(email).first<{ tt: "hoat-dong" | "ngung" }>())?.tt ?? null;
}
export const findById = (db: D1Database, id: string): Promise<StaffAuthRow | null> => db.prepare(FIND_BY_ID).bind(id).first<StaffAuthRow>();

export async function listAll(db: D1Database): Promise<StaffRow[]> {
  return (await db.prepare(LIST).all<StaffRow>()).results;
}

export async function countActiveAdmins(db: D1Database): Promise<number> {
  return (await db.prepare(COUNT_ACTIVE_ADMINS).first<{ n: number }>())?.n ?? 0;
}

export const insertStaffStatement = (
  db: D1Database, v: { id: string; phone: string; pinHash: string; createdAt: string; partyId: string; mfaGraceUntil: string | null },
): D1PreparedStatement => db.prepare(INSERT_STAFF).bind(v.id, v.phone, v.pinHash, v.createdAt, v.partyId, v.mfaGraceUntil);

/** `loginEmail` (ADR-0257 Đ6.1): email đăng nhập đã chuẩn hoá mà lô mở của tác nhân truyền; vắng ⇒ NULL. Từ ADR-0259 mọi tài khoản tự thêm / đổi qua `datEmailDangNhapRow`. Chỉ mục staff_login_email_uq là lưới trùng. */
export const insertStaffInactiveStatement = (
  db: D1Database, v: { id: string; phone: string; pinHash: string; createdAt: string; partyId: string; loginEmail?: string | null },
): D1PreparedStatement => db.prepare(INSERT_STAFF_INACTIVE).bind(v.id, v.phone, v.pinHash, v.createdAt, v.partyId, v.loginEmail ?? null);

// Kích hoạt đường văn phòng (rà soát 14/12/2026, mục 1): email người đăng ký VỪA chứng minh bằng mã mới thành email đăng nhập, để «Quên mã PIN» qua email dùng được.
// Chỉ khi tài khoản còn chưa kích hoạt, chưa có email đăng nhập, và email chưa thuộc tài khoản nào (không cướp; khớp 0 dòng thì lô vẫn chạy — chỉ mục staff_login_email_uq là lưới cuối).
// Đứng TRƯỚC câu đặt PIN trong lô: câu canh 0 dòng của lô kích hoạt đọc số dòng của câu đặt PIN.
const SET_LOGIN_EMAIL_ACTIVATE = defineSql(
  "staff",
  "set_login_email_activate",
  "UPDATE staff SET login_email = ?2 WHERE id = ?1 AND active = 0 AND login_email IS NULL AND NOT EXISTS (SELECT 1 FROM staff x WHERE x.login_email = ?2)",
);
export const setLoginEmailActivateStatement = (db: D1Database, id: string, email: string): D1PreparedStatement => db.prepare(SET_LOGIN_EMAIL_ACTIVATE).bind(id, email);

export const setPinActivateStatement = (db: D1Database, id: string, pinHash: string, at: number): D1PreparedStatement => db.prepare(SET_PIN_ACTIVATE).bind(id, pinHash, at);

export const updateStaffStatement = (db: D1Database, id: string, patch: { phone?: string; active?: boolean }, losesAdmin: boolean, losesSuperAdmin = false): D1PreparedStatement =>
  db.prepare(UPDATE_STAFF).bind(id, patch.phone ?? null, patch.active === undefined ? null : patch.active ? 1 : 0, losesAdmin ? 1 : 0, losesSuperAdmin ? 1 : 0);

export const recordLoginRow = (db: D1Database, id: string, at: string): Promise<D1Result> => db.prepare(RECORD_LOGIN).bind(id, at).run();

export const setPinStatement = (db: D1Database, id: string, pinHash: string, at: number): D1PreparedStatement => db.prepare(SET_PIN).bind(id, pinHash, at);

export const touchCredentialsStatement = (db: D1Database, id: string, at: number, onlyIfPreviousChanged: boolean): D1PreparedStatement =>
  db.prepare(onlyIfPreviousChanged ? TOUCH_CREDENTIALS_IF_CHANGED : TOUCH_CREDENTIALS).bind(id, at);

export const insertPermissionStatement = (db: D1Database, staffId: string, code: PermissionCode, actorId: string | null, at: string, guarded: boolean): D1PreparedStatement =>
  db.prepare(INSERT_PERMISSION).bind(crypto.randomUUID(), staffId, code, at, actorId, guarded ? 1 : 0);

export const closePermissionStatement = (db: D1Database, staffId: string, code: PermissionCode, actorId: string, at: string, guarded: boolean): D1PreparedStatement =>
  db.prepare(CLOSE_PERMISSION).bind(staffId, code, at, actorId, guarded ? 1 : 0);

// ---- Chỉnh quyền tay (ADR-0018 điều 3) — bảng stf_permission_adjustment ------------------------------------------------------------------------------
export interface AdjustmentRow { id: string; permission_type_code: string; direction: string; reason: string }
// Mới nhất trước: lý do của lần chỉnh gần nhất đứng đầu (giao diện điền sẵn).
const OPEN_ADJUSTMENTS = defineSql(
  "staff",
  "open_adjustments",
  "SELECT id, permission_type_code, direction, reason FROM stf_permission_adjustment WHERE staff_id = ?1 AND valid_to_at IS NULL ORDER BY valid_from_at DESC, permission_type_code",
);
// ?7 = 1 khi lần đổi này gỡ ADMIN: mang CÙNG điều kiện "còn quản trị viên khác" với các câu quyền (xem setPermissionStatements của index.ts).
const INSERT_ADJUSTMENT = defineSql(
  "staff",
  "insert_adjustment",
  `INSERT INTO stf_permission_adjustment (id, staff_id, permission_type_code, direction, reason, valid_from_at, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?6, ?8, ?6, ?8 WHERE (?7 = 0 OR ${OTHER_ADMIN(2)})`,
);
const CLOSE_ADJUSTMENT = defineSql(
  "staff",
  "close_adjustment",
  `UPDATE stf_permission_adjustment SET valid_to_at = ?3, updated_at = ?3, updated_by = ?4
   WHERE id = ?1 AND staff_id = ?2 AND valid_to_at IS NULL AND (?5 = 0 OR ${OTHER_ADMIN(2)})`,
);
const ACCOUNT_OF_PARTY = defineSql("staff", "account_of_party", "SELECT id FROM staff WHERE party_id = ?1");

export async function openAdjustments(db: D1Database, staffId: string): Promise<AdjustmentRow[]> {
  return (await db.prepare(OPEN_ADJUSTMENTS).bind(staffId).all<AdjustmentRow>()).results;
}

// ADR-0068 Đ8 (lý do LOGIN_PHONE) + Đ9 (hồ sơ khớp có tài khoản?): SĐT đăng nhập của mọi tài khoản có hồ sơ; tài khoản của một tập hồ sơ (mảng JSON ?1).
const PHONES_BY_PARTY = defineSql("staff", "phones_by_party", "SELECT party_id, phone FROM staff WHERE party_id IS NOT NULL");
const ACCOUNTS_OF_PARTIES = defineSql("staff", "accounts_of_parties", "SELECT party_id FROM staff WHERE party_id IN (SELECT value FROM json_each(?1))");
export async function phonesByParty(db: D1Database): Promise<{ partyId: string; phone: string }[]> {
  return (await db.prepare(PHONES_BY_PARTY).all<{ party_id: string; phone: string }>()).results.map((r) => ({ partyId: r.party_id, phone: r.phone }));
}
export async function partiesWithAccount(db: D1Database, partyIds: readonly string[]): Promise<Set<string>> {
  if (partyIds.length === 0) return new Set();
  return new Set((await db.prepare(ACCOUNTS_OF_PARTIES).bind(JSON.stringify(partyIds)).all<{ party_id: string }>()).results.map((r) => r.party_id));
}
// ADR-0213 (mốc B1 Task 14): hồ sơ nào trong tập có liên kết «Người quản lý của» / «Thành viên của» đang mở (view công bố v_pty_org_link) — cho màn Quản lý tài khoản: tài khoản chỉ làm cho tổ chức
// không phải «thiếu vai trò». Chỉ đọc khoá.
const PARTIES_WITH_ORG_LINK = defineSql("staff", "parties_with_org_link", "SELECT DISTINCT person_party_id AS party_id FROM v_pty_org_link WHERE person_party_id IN (SELECT value FROM json_each(?1))");
export async function partiesWithOrgLink(db: D1Database, partyIds: readonly string[]): Promise<Set<string>> {
  if (partyIds.length === 0) return new Set();
  return new Set((await db.prepare(PARTIES_WITH_ORG_LINK).bind(JSON.stringify(partyIds)).all<{ party_id: string }>()).results.map((r) => r.party_id));
}
export const insertAdjustmentStatement = (
  db: D1Database,
  v: { staffId: string; code: PermissionCode; direction: "ADD" | "REMOVE"; reason: string; at: string; actorId: string; guarded: boolean },
): D1PreparedStatement => db.prepare(INSERT_ADJUSTMENT).bind(crypto.randomUUID(), v.staffId, v.code, v.direction, v.reason, v.at, v.guarded ? 1 : 0, v.actorId);
export const closeAdjustmentStatement = (db: D1Database, v: { id: string; staffId: string; at: string; actorId: string; guarded: boolean }): D1PreparedStatement =>
  db.prepare(CLOSE_ADJUSTMENT).bind(v.id, v.staffId, v.at, v.actorId, v.guarded ? 1 : 0);
export async function accountIdOfParty(db: D1Database, partyId: string): Promise<string | null> {
  return (await db.prepare(ACCOUNT_OF_PARTY).bind(partyId).first<{ id: string }>())?.id ?? null;
}

export const upsertThanhDuoiStatement = (db: D1Database, staffId: string, trang: string | null, at: string): D1PreparedStatement =>
  db.prepare(UPSERT_THANH_DUOI).bind(staffId, trang, at);

// =================================================================================================================================================
// «Quyền xoá» THEO VAI TRÒ (ADR-0240; migration 0197): chính sách, CÂU CHỌN TÀI KHOẢN DÙNG CHUNG và các câu chốt. SQL ghép từ hằng ở đây nên câu đọc và câu chốt cùng một biểu thức
// (bài src/modules/staff/quyen-xoa-theo-vai-cau-chot.test.ts so từng chữ). Muốn bỏ qua tài khoản đã xoá (ADR-0238 Phần 2) hay đổi cách chọn: sửa MỘT chỗ là `CHON_TAI_KHOAN_TU`.
// =================================================================================================================================================
const SQL_MA_VAI_NOI_BO = ROLE_CODES.filter((r) => ROLES[r].group === "INTERNAL").map((r) => `'${r}'`).join(", ");
const SQL_MA_VAI_TAT_CA = ROLE_CODES.map((r) => `'${r}'`).join(", ");

/** Dòng chính sách hiệu lực của một quyền gốc = dòng có valid_from_at lớn nhất; không có dòng = TẮT (0). Biểu thức dùng cho CẢ câu đọc dấu vân lẫn câu chốt. */
const bieuThucBatCuaGoc = (g: GocQuyenXoa): string =>
  `COALESCE((SELECT p.enabled FROM stf_role_grant_policy p WHERE p.root_permission_code = '${g}' AND p.granted_permission_code = 'DATA_TRASH' ORDER BY p.valid_from_at DESC LIMIT 1), 0)`;
/** Dấu vân chính sách: bốn ký tự 0/1 (ADR-0264 Đ3) theo GOC_QUYEN_XOA_THU_TU (cùng `dauVanChinhSach` của src/shared/roles.ts). */
export const SQL_DAU_VAN_CHINH_SACH = GOC_QUYEN_XOA_THU_TU.map((g) => `(${bieuThucBatCuaGoc(g)})`).join(" || ");

/**
 * CÂU CHỌN TÀI KHOẢN DÙNG CHUNG (đặc tả §8 «Thứ tự với Phần 2»): tài khoản có hồ sơ và đang mở ít nhất một vai tài khoản NỘI BỘ, KỂ CẢ ĐANG NGƯNG. Vai bên ngoài không có ở đây vì «Quyền xoá» không bao giờ
 * tới vai bên ngoài (effectivePermissions loại) — thu hẹp CÓ CHỦ Ý để dấu vân vài KB thay vì cả ~1000 tài khoản đối tác. «Đang mở» theo view v_pty_account_open_role: cùng định nghĩa với nguồn sinh quyền.
 * BỎ QUA tài khoản ở Thùng rác (ADR-0238 Phần 2, Task 3 Bước 0; view v_stf_staff_trash): trigger xoa_tk_stf_permission chặn chèn quyền cho nó nên một tài khoản đã xoá sẽ làm đổ cả lô đổi công tắc.
 * Khôi phục tài khoản phải tính lại «Quyền xoá» theo L1 trong cùng lô (đóng dòng Thùng rác TRƯỚC mọi câu chèn stf_permission). Tài khoản vào Thùng rác giữa lúc xem trước và lúc lưu làm dấu vân đổi ⇒ 409.
 */
export const CHON_TAI_KHOAN_TU = `FROM staff s WHERE s.party_id IS NOT NULL AND EXISTS (SELECT 1 FROM v_pty_account_open_role r WHERE r.party_id = s.party_id AND r.role_type_code IN (${SQL_MA_VAI_NOI_BO})) AND NOT EXISTS (SELECT 1 FROM v_stf_staff_trash tr WHERE tr.staff_id = s.id)`;
const lietKe = (nguon: string): string => `COALESCE((SELECT group_concat(c, ',') FROM (${nguon} ORDER BY 1)), '')`;
const SQL_VAI = lietKe(`SELECT r2.role_type_code AS c FROM v_pty_account_open_role r2 WHERE r2.party_id = s.party_id AND r2.role_type_code IN (${SQL_MA_VAI_NOI_BO})`);
const SQL_QUYEN = lietKe(`SELECT p3.permission_type_code AS c FROM stf_permission p3 WHERE p3.staff_id = s.id AND p3.valid_to_at IS NULL`);
const SQL_CONG = lietKe(`SELECT a4.permission_type_code AS c FROM stf_permission_adjustment a4 WHERE a4.staff_id = s.id AND a4.valid_to_at IS NULL AND a4.direction = 'ADD'`);
const SQL_BOT = lietKe(`SELECT a5.permission_type_code AS c FROM stf_permission_adjustment a5 WHERE a5.staff_id = s.id AND a5.valid_to_at IS NULL AND a5.direction = 'REMOVE'`);
/** Một dòng văn bản cho mỗi tài khoản: mọi thứ L1 dùng làm đầu vào (id, hoạt động, vai, quyền mở, cộng, bớt). Ghép các dòng theo id ⇒ dấu vân. */
export const SQL_DONG_VAN_TAI_KHOAN = `s.id || '|' || s.active || '|' || ${SQL_VAI} || '|' || ${SQL_QUYEN} || '|' || ${SQL_CONG} || '|' || ${SQL_BOT}`;
export const DAU_VAN_NGAN_CACH_DONG = ";";
export const DAU_VAN_NGAN_CACH_PHAN = "#";

/** Câu chọn tài khoản + đầu vào L1 của từng người, theo id (MỘT truy vấn). Cột `t` là dòng văn bản; dấu vân = dấu chính sách + '#' + các `t` nối bằng ';'. */
const DOC_TAI_KHOAN_CONG_TAC = defineSql(
  "staff",
  "quyen_xoa_doc_tai_khoan",
  `SELECT s.id, s.active, ${SQL_VAI} AS vai, ${SQL_QUYEN} AS quyen, ${SQL_CONG} AS cong, ${SQL_BOT} AS bot, ${SQL_DONG_VAN_TAI_KHOAN} AS t ${CHON_TAI_KHOAN_TU} ORDER BY s.id`,
);
export interface HangTaiKhoanCongTac { id: string; active: number; vai: string; quyen: string; cong: string; bot: string; t: string }
export async function docHangTaiKhoanCongTac(db: D1Database): Promise<HangTaiKhoanCongTac[]> {
  return (await db.prepare(DOC_TAI_KHOAN_CONG_TAC).all<HangTaiKhoanCongTac>()).results;
}

/** Chính sách hiện hành: dòng hiệu lực của từng quyền gốc, kèm tên người đổi và lúc đổi (nhãn tài khoản qua view v_stf_staff_label). */
const DOC_CHINH_SACH = defineSql(
  "staff",
  "quyen_xoa_doc_chinh_sach",
  `SELECT p.root_permission_code AS goc, p.enabled AS bat, p.valid_from_at AS luc, l.label AS nguoi
   FROM stf_role_grant_policy p LEFT JOIN v_stf_staff_label l ON l.id = p.created_by
   WHERE p.granted_permission_code = 'DATA_TRASH'
     AND p.valid_from_at = (SELECT max(q.valid_from_at) FROM stf_role_grant_policy q WHERE q.root_permission_code = p.root_permission_code AND q.granted_permission_code = p.granted_permission_code)`,
);
export interface HangChinhSach { goc: string; bat: number; luc: string; nguoi: string | null }
export async function docHangChinhSach(db: D1Database): Promise<HangChinhSach[]> {
  return (await db.prepare(DOC_CHINH_SACH).all<HangChinhSach>()).results;
}
/** Dấu vân chính sách đọc thẳng từ CSDL bằng ĐÚNG biểu thức của câu chốt (bài kiểm đối chiếu với `dauVanChinhSach` ở phía TypeScript). */
const DOC_DAU_VAN = defineSql("staff", "quyen_xoa_doc_dau_van", `SELECT ${SQL_DAU_VAN_CHINH_SACH} AS dau`);
export async function docDauVanChinhSach(db: D1Database): Promise<string> {
  return (await db.prepare(DOC_DAU_VAN).first<{ dau: string }>())?.dau ?? GOC_QUYEN_XOA_THU_TU.map(() => "0").join("");
}

const CHEN_CHINH_SACH = defineSql(
  "staff",
  "quyen_xoa_chen_chinh_sach",
  `INSERT INTO stf_role_grant_policy (id, root_permission_code, granted_permission_code, enabled, valid_from_at, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, 'DATA_TRASH', ?3, ?4, ?4, ?5, ?4, ?5)`,
);
export const chenChinhSachStatement = (db: D1Database, v: { goc: GocQuyenXoa; bat: boolean; at: string; by: string }): D1PreparedStatement =>
  db.prepare(CHEN_CHINH_SACH).bind(crypto.randomUUID(), v.goc, v.bat ? 1 : 0, v.at, v.by);

/** Số tài khoản KIỂU CŨ (không giữ vai tài khoản nào đang mở) đang giữ quyền gốc `?1` — không nhận quyền qua công tắc (ADR-0240 Đ5); chỉ để xem trước nêu số. */
const DEM_KIEU_CU = defineSql(
  "staff",
  "quyen_xoa_dem_kieu_cu",
  // ADR-0238 Phần 2 (Task 6 Bước 2; ruling 9): tài khoản ở Thùng rác không đếm (quyền của nó để nguyên tới khi khôi phục) — câu đọc này không đi qua câu chọn tài khoản chung.
  `SELECT count(DISTINCT s.id) AS n FROM staff s JOIN v_stf_quyen_mo q ON q.staff_id = s.id AND q.permission_code = ?1
   WHERE NOT EXISTS (SELECT 1 FROM v_pty_account_open_role r WHERE r.party_id = s.party_id AND r.role_type_code IN (${SQL_MA_VAI_TAT_CA}))
     AND s.id NOT IN (SELECT t.staff_id FROM v_stf_staff_trash t)`,
);
export async function demTaiKhoanKieuCuGiuQuyen(db: D1Database, goc: GocQuyenXoa): Promise<number> {
  return (await db.prepare(DEM_KIEU_CU).bind(goc).first<{ n: number }>())?.n ?? 0;
}

/**
 * Người đang giữ dòng «Cộng thêm» «Quyền xoá» — «cấp riêng» ở danh sách tài khoản. ADR-0238 Phần 2 (Task 5 Bước 2; ruling 9): bỏ tài khoản ở Thùng rác (dòng «Cộng thêm» của nó để nguyên
 * để khôi phục y nguyên, nhưng không hiện ở khối «Người giữ Quyền xoá»). Chỉ accounts gọi (màn Quản lý tài khoản).
 */
const NGUOI_CAP_RIENG = defineSql(
  "staff",
  "quyen_xoa_nguoi_cap_rieng",
  `SELECT staff_id FROM stf_permission_adjustment WHERE permission_type_code = 'DATA_TRASH' AND direction = 'ADD' AND valid_to_at IS NULL
     AND staff_id NOT IN (SELECT x.staff_id FROM v_stf_staff_trash x)`,
);
export async function docNguoiCapRiengQuyenXoa(db: D1Database): Promise<Set<string>> {
  return new Set((await db.prepare(NGUOI_CAP_RIENG).all<{ staff_id: string }>()).results.map((r) => r.staff_id));
}

// ---- Câu chốt (cả lô thất bại — khuôn DAU_CHAN_XOA; dấu ở src/shared/quyen-xoa-theo-vai.ts) -------------------------------------------------------
/** Lô đổi vai và lô tạo tài khoản: chính sách vẫn là bản vừa đọc (`IS NOT` vì «không dòng» cho ra 0 qua COALESCE, so chuỗi ba ký tự). */
export const DIEU_KIEN_HONG_CHINH_SACH = `(${SQL_DAU_VAN_CHINH_SACH}) IS NOT ?1`;
const CHOT_CHINH_SACH = defineSql("staff", "quyen_xoa_chot_chinh_sach", cauChotMau("chinhSach", DIEU_KIEN_HONG_CHINH_SACH));
export const cauChotChinhSach = (db: D1Database, dau: string): D1PreparedStatement => db.prepare(CHOT_CHINH_SACH).bind(dau);

/** Lô đổi công tắc: chính sách, vai đang mở, quyền đang mở và dòng cộng/bớt của mọi tài khoản được chọn vẫn như lúc đọc (một dấu vân gộp). */
export const DIEU_KIEN_HONG_DOI_CONG_TAC =
  `((${SQL_DAU_VAN_CHINH_SACH}) || '${DAU_VAN_NGAN_CACH_PHAN}' || COALESCE((SELECT group_concat(x.t, '${DAU_VAN_NGAN_CACH_DONG}') FROM (SELECT ${SQL_DONG_VAN_TAI_KHOAN} AS t ${CHON_TAI_KHOAN_TU} ORDER BY s.id) x), '')) IS NOT ?1`;
const CHOT_DOI_CONG_TAC = defineSql("staff", "quyen_xoa_chot_doi_cong_tac", cauChotMau("chinhSach", DIEU_KIEN_HONG_DOI_CONG_TAC));
export const cauChotDoiCongTac = (db: D1Database, dauVan: string): D1PreparedStatement => db.prepare(CHOT_DOI_CONG_TAC).bind(dauVan);

/** Nhánh gỡ Quản trị của lô đổi vai: không còn quản trị viên hoạt động nào KHÁC tài khoản `?1` ⇒ ném lỗi mang dấu `quanTriKhac` (accounts dịch ra LAST_ADMIN). Thay câu «có điều kiện» của lô hai cũ. */
export const DIEU_KIEN_HONG_QUAN_TRI_KHAC = `NOT (${OTHER_ADMIN(1)})`;
const CHOT_QUAN_TRI_KHAC = defineSql("staff", "quyen_xoa_chot_quan_tri_khac", cauChotMau("quanTriKhac", DIEU_KIEN_HONG_QUAN_TRI_KHAC));
export const cauChotQuanTriKhac = (db: D1Database, staffId: string): D1PreparedStatement => db.prepare(CHOT_QUAN_TRI_KHAC).bind(staffId);

/** Nhánh làm mất SUPER_ADMIN của lô đổi vai: tài khoản `?1` đang hoạt động mà không còn Toàn quyền hoạt động nào KHÁC ⇒ ném lỗi mang dấu `toanQuyenKhac` (accounts dịch ra câu «còn ít nhất một Toàn quyền»). Chỉ đặt khi lô thật sự gỡ SUPER_ADMIN. */
export const DIEU_KIEN_HONG_TOAN_QUYEN_KHAC = `EXISTS (SELECT 1 FROM staff t WHERE t.id = ?1 AND t.active = 1) AND NOT (${OTHER_SUPER_ADMIN(1)})`;
const CHOT_TOAN_QUYEN_KHAC = defineSql("staff", "quyen_xoa_chot_toan_quyen_khac", cauChotMau("toanQuyenKhac", DIEU_KIEN_HONG_TOAN_QUYEN_KHAC));
export const cauChotToanQuyenKhac = (db: D1Database, staffId: string): D1PreparedStatement => db.prepare(CHOT_TOAN_QUYEN_KHAC).bind(staffId);
// ---- TÀI KHOẢN GỐC (ADR-0270; migration 0238) -----------------------------------------------------------------------------------------------------------------
// Bảng CHỈ-THÊM `stf_tai_khoan_goc`: mỗi lần chuyển gốc một dòng mới có mốc; gốc HIỆN TẠI = dòng mốc lớn nhất (view `v_stf_tai_khoan_goc`). Rỗng (máy thử chưa gieo) ⇒ null ⇒
// không ai là gốc. Luật «không gỡ quyền, không ngưng, không xoá» và «chỉ gốc chuyển» nằm ở trigger `goc_*`.
const DOC_TAI_KHOAN_GOC = defineSql("staff", "tai_khoan_goc_doc", `SELECT g.staff_id FROM v_stf_tai_khoan_goc g`);
/** Mã tài khoản gốc hiện tại, hoặc null khi chưa có dòng gốc. */
export async function docTaiKhoanGoc(db: D1Database): Promise<string | null> {
  return (await db.prepare(DOC_TAI_KHOAN_GOC).first<{ staff_id: string }>())?.staff_id ?? null;
}
// ?1 = mã dòng mới, ?2 = tài khoản gốc MỚI, ?3 = tài khoản gốc HIỆN TẠI (cũng là người chuyển), ?4 = lúc chuyển (mốc hiệu lực). `WHERE … = ?3`: hai lần chuyển cùng lúc ⇒
// lần sau không chèn dòng nào (changes() = 0). Trigger goc_chi_goc_chuyen kiểm lại: người chuyển là gốc hiện tại; tài khoản mới khác gốc, đang hoạt động, đang giữ SUPER_ADMIN;
// mốc lớn hơn mốc hiện tại — sai thì NÉM 'goc: doi_sai', cả lô lui. Tài khoản mới ở dữ liệu đã xoá: trigger xoa_tk_stf_tai_khoan_goc ném 'da_xoa:'.
const CHUYEN_TAI_KHOAN_GOC = defineSql(
  "staff", "tai_khoan_goc_chuyen",
  `INSERT INTO stf_tai_khoan_goc (id, staff_id, valid_from_at, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?4, ?4, ?3, ?4, ?3 WHERE (SELECT g.staff_id FROM v_stf_tai_khoan_goc g) = ?3`,
);
export const chuyenTaiKhoanGocStatement = (db: D1Database, moi: string, cu: string, at: string): D1PreparedStatement => db.prepare(CHUYEN_TAI_KHOAN_GOC).bind(crypto.randomUUID(), moi, cu, at);

// ---- Điều kiện chặn XOÁ TÀI KHOẢN (ADR-0238 Phần 2, Task 2; kế hoạch 2026-12-03 «Quyết định», Trọng tâm soát 2) ------------------------------------------------------------
// ?1 = tài khoản bị xoá. CHỈ gốc lắp ráp gọi. Câu đếm và câu gác dựng từ CÙNG hằng; câu gác đứng đầu lô Xoá (hai Toàn quyền xoá lẫn nhau cùng lúc ⇒ lô sau vấp câu gác).
/** Toàn quyền CÒN LẠI (định nghĩa ở TOAN_QUYEN_CON_LAI, đầu tệp — dùng chung với câu bảo vệ ngưng / gỡ quyền): khác `?1`. */
export const DEM_TOAN_QUYEN_CON_LAI = TOAN_QUYEN_CON_LAI(1);
const DEM_TQ = defineSql("staff", "xoa_dem_toan_quyen_con_lai", `SELECT ${DEM_TOAN_QUYEN_CON_LAI} AS n`);
export async function demToanQuyenConLai(db: D1Database, tru: string): Promise<number> {
  return (await db.prepare(DEM_TQ).bind(tru).first<{ n: number }>())?.n ?? 0;
}
const GIU_QUYEN = (ma: "SUPER_ADMIN" | "ADMIN"): string =>
  `EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = ?1 AND p.permission_type_code = '${ma}' AND p.valid_to_at IS NULL)`;
/** «Toàn quyền cuối cùng»: tài khoản đang giữ SUPER_ADMIN và không còn Toàn quyền nào khác (xét trong câu — quyền cấp chen giữa cũng bị bắt). Tài khoản không giữ thì không bị chặn nhầm. */
export const DEM_TOAN_QUYEN_CUOI = `(${GIU_QUYEN("SUPER_ADMIN")} AND ${DEM_TOAN_QUYEN_CON_LAI} = 0)`;
/** «Quản trị viên cuối cùng» (bất biến R-N1-5 đếm quyền ADMIN): CHÍNH câu bảo vệ OTHER_ADMIN có sẵn, chỉ khi tài khoản bị xoá đang giữ ADMIN — xoá Kế toán không bị chặn nhầm. */
export const DEM_QUAN_TRI_CUOI = `(${GIU_QUYEN("ADMIN")} AND NOT ${OTHER_ADMIN(1)})`;
const VUONG_XOA = defineSql("staff", "xoa_tai_khoan_vuong", cauDemVuongMau([["toan_quyen_cuoi", DEM_TOAN_QUYEN_CUOI], ["quan_tri_cuoi", DEM_QUAN_TRI_CUOI]]));
const GAC_TOAN_QUYEN = defineSql("staff", "xoa_tai_khoan_gac_toan_quyen", gacTuDem("toan_quyen_cuoi", DEM_TOAN_QUYEN_CUOI));
const GAC_QUAN_TRI = defineSql("staff", "xoa_tai_khoan_gac_quan_tri", gacTuDem("quan_tri_cuoi", DEM_QUAN_TRI_CUOI));
/** Hồ sơ gắn tài khoản (?2, NULL = chưa có) vẫn là hồ sơ đã đọc — đổi giữa lúc đọc và lúc ghi thì mọi câu gác theo tập hồ sơ đã xét sai hồ sơ. */
export const DK_HO_SO_TAI_KHOAN_DOI = `(SELECT s.party_id FROM staff s WHERE s.id = ?1) IS NOT ?2`;
const GAC_HO_SO = defineSql("staff", "xoa_tai_khoan_gac_ho_so", cauGacVuongMau("ho_so_tai_khoan_doi", DK_HO_SO_TAI_KHOAN_DOI));
export async function demQuyenCuoi(db: D1Database, staffId: string): Promise<{ toan_quyen_cuoi: number; quan_tri_cuoi: number }> {
  const r = await db.prepare(VUONG_XOA).bind(staffId).first<{ toan_quyen_cuoi: number; quan_tri_cuoi: number }>();
  return { toan_quyen_cuoi: r?.toan_quyen_cuoi ?? 0, quan_tri_cuoi: r?.quan_tri_cuoi ?? 0 };
}
export const cauGacTaiKhoan = (db: D1Database, staffId: string, partyId: string | null): D1PreparedStatement[] =>
  [db.prepare(GAC_HO_SO).bind(staffId, partyId), db.prepare(GAC_TOAN_QUYEN).bind(staffId), db.prepare(GAC_QUAN_TRI).bind(staffId)];
