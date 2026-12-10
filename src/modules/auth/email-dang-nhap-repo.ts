// SQL mã email đăng nhập (ADR-0259 Đ2; migration 0229): bảng `aut_login_email_code` của auth. Mọi câu đi qua defineSql (ADR-0002 điều 8(b)), SQL TĨNH, import đuôi .ts.
// Chỉ băm: email_hash (HMAC có khoá, mục đích "email-dn"), code_hash ("<staffId>:<id>:<mã>"). Không câu nào trả code_hash ra ngoài tệp này.
import { defineSql } from "../../shared/sql-registry.ts";

// Trần toàn hệ thống (ADR-0259 Đ2.3: 60 thư mỗi giờ) đếm dòng của chính bảng này trong một giờ qua — khuôn MA_CHEN của dang-ky. Không dùng khoá login_attempt: câu dọn chung
// (attempt_prune) xoá dòng quá 15 phút nên trần một giờ đặt ở đó thành trần 15 phút (sổ thi công 2026-12-10, Task 2). Dòng mã không bao giờ bị xoá nên câu đếm luôn đúng.
// Cả câu huỷ lẫn câu chèn cùng đòi điều kiện trần, chạy trong MỘT lô: vượt trần thì mã đang mở cũ KHÔNG bị huỷ và không dòng nào được chèn (người gọi thấy changes = 0).
const LEC_REVOKE_OPEN = defineSql("auth", "login_email_code_revoke_open",
  "UPDATE aut_login_email_code SET revoked_at = ?2, updated_at = ?2, updated_by = ?1 WHERE staff_id = ?1 AND used_at IS NULL AND revoked_at IS NULL " +
    "AND (SELECT count(*) FROM aut_login_email_code WHERE created_at > ?3) < ?4");
const LEC_INSERT = defineSql("auth", "login_email_code_insert",
  "INSERT INTO aut_login_email_code (id, staff_id, email_hash, code_hash, created_at, created_by, updated_at, updated_by, expires_at, attempts, used_at, revoked_at) " +
    "SELECT ?1, ?2, ?3, ?4, ?5, ?2, ?5, ?2, ?6, 0, NULL, NULL WHERE (SELECT count(*) FROM aut_login_email_code WHERE created_at > ?7) < ?8");
// Dòng cũ nhất trong cửa sổ một giờ — chỉ để tính «thử lại sau» khi vượt trần toàn hệ thống.
const LEC_OLDEST_SINCE = defineSql("auth", "login_email_code_oldest_since", "SELECT min(created_at) AS oldest FROM aut_login_email_code WHERE created_at > ?1");
// Mã đang mở (chưa dùng, chưa huỷ) của tài khoản — kể cả đã hết hạn hay đủ 5 lần, để người gọi phân biệt «hết dùng» với «sai». Không trả băm.
const LEC_OPEN = defineSql("auth", "login_email_code_open",
  "SELECT id, expires_at, attempts FROM aut_login_email_code WHERE staff_id = ?1 AND used_at IS NULL AND revoked_at IS NULL ORDER BY created_at DESC, id DESC LIMIT 1");
// Tiêu MỘT lần: đúng mã, ĐÚNG băm địa chỉ (mã gửi tới A không gắn được B — ADR-0259 Đ2.2), còn hạn, chưa đủ 5 lần. Người gọi đòi changes = 1 (hai lần nhập song song chỉ một thắng).
const LEC_TRY = defineSql("auth", "login_email_code_try",
  "UPDATE aut_login_email_code SET used_at = ?4, updated_at = ?4, updated_by = ?2 WHERE id = ?1 AND staff_id = ?2 AND code_hash = ?3 AND email_hash = ?5 " +
    "AND used_at IS NULL AND revoked_at IS NULL AND expires_at > ?4 AND attempts < 5");
// Đếm lần nhập sai; dừng ở 5 (CHECK attempts BETWEEN 0 AND 5).
const LEC_BUMP = defineSql("auth", "login_email_code_bump",
  "UPDATE aut_login_email_code SET attempts = attempts + 1, updated_at = ?2 WHERE id = ?1 AND attempts < 5 AND used_at IS NULL AND revoked_at IS NULL");

export const loginEmailCodeRevokeOpenStatement = (db: D1Database, v: { staffId: string; at: string; since: string; tran: number }): D1PreparedStatement =>
  db.prepare(LEC_REVOKE_OPEN).bind(v.staffId, v.at, v.since, v.tran);
export const loginEmailCodeInsertStatement = (
  db: D1Database, v: { id: string; staffId: string; emailHash: string; codeHash: string; at: string; expiresAt: string; since: string; tran: number },
): D1PreparedStatement => db.prepare(LEC_INSERT).bind(v.id, v.staffId, v.emailHash, v.codeHash, v.at, v.expiresAt, v.since, v.tran);
export const loginEmailCodeOldestSince = async (db: D1Database, since: string): Promise<string | null> =>
  (await db.prepare(LEC_OLDEST_SINCE).bind(since).first<{ oldest: string | null }>())?.oldest ?? null;
export const loginEmailCodeOpen = (db: D1Database, staffId: string): Promise<{ id: string; expires_at: string; attempts: number } | null> =>
  db.prepare(LEC_OPEN).bind(staffId).first<{ id: string; expires_at: string; attempts: number }>();
export const loginEmailCodeTryStatement = (db: D1Database, v: { id: string; staffId: string; codeHash: string; at: string; emailHash: string }): D1PreparedStatement =>
  db.prepare(LEC_TRY).bind(v.id, v.staffId, v.codeHash, v.at, v.emailHash);
export const loginEmailCodeBumpStatement = (db: D1Database, id: string, at: string): D1PreparedStatement => db.prepare(LEC_BUMP).bind(id, at);
