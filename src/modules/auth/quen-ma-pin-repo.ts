// SQL mã «Quên mã PIN» (ADR-0263 Đ2; migration 0235): bảng `aut_pin_reset_code` của auth. Khuôn email-dang-nhap-repo.ts (ADR-0259). Mọi câu đi qua defineSql, SQL TĨNH.
// Chỉ băm: email_hash (HMAC có khoá, mục đích "quen-pin"), code_hash ("<staffId>:<id>:<mã>"). Không câu nào trả code_hash ra ngoài tệp này.
import { defineSql } from "../../shared/sql-registry.ts";

// Trần toàn Nền tảng (60 thư mỗi giờ) đếm dòng của chính bảng này trong một giờ qua. Câu huỷ lẫn câu chèn cùng đòi điều kiện trần, chạy trong MỘT lô: vượt trần thì mã đang mở cũ
// KHÔNG bị huỷ và không dòng nào được chèn (người gọi thấy changes = 0).
const PRC_REVOKE_OPEN = defineSql("auth", "pin_reset_code_revoke_open",
  "UPDATE aut_pin_reset_code SET revoked_at = ?2, updated_at = ?2, updated_by = ?1 WHERE staff_id = ?1 AND used_at IS NULL AND revoked_at IS NULL " +
    "AND (SELECT count(*) FROM aut_pin_reset_code WHERE created_at > ?3) < ?4");
const PRC_INSERT = defineSql("auth", "pin_reset_code_insert",
  "INSERT INTO aut_pin_reset_code (id, staff_id, email_hash, code_hash, created_at, created_by, updated_at, updated_by, expires_at, attempts, used_at, revoked_at) " +
    "SELECT ?1, ?2, ?3, ?4, ?5, ?2, ?5, ?2, ?6, 0, NULL, NULL WHERE (SELECT count(*) FROM aut_pin_reset_code WHERE created_at > ?7) < ?8");
// Mã đang mở (chưa dùng, chưa huỷ) của tài khoản — kể cả đã hết hạn hay đủ 5 lần. Không trả băm.
const PRC_OPEN = defineSql("auth", "pin_reset_code_open",
  "SELECT id, expires_at, attempts FROM aut_pin_reset_code WHERE staff_id = ?1 AND used_at IS NULL AND revoked_at IS NULL ORDER BY created_at DESC, id DESC LIMIT 1");
// Tiêu MỘT lần: đúng mã, ĐÚNG băm địa chỉ, còn hạn, chưa đủ 5 lần. Người gọi đòi changes = 1 (hai lần nhập song song chỉ một thắng).
const PRC_TRY = defineSql("auth", "pin_reset_code_try",
  "UPDATE aut_pin_reset_code SET used_at = ?4, updated_at = ?4, updated_by = ?2 WHERE id = ?1 AND staff_id = ?2 AND code_hash = ?3 AND email_hash = ?5 " +
    "AND used_at IS NULL AND revoked_at IS NULL AND expires_at > ?4 AND attempts < 5");
// Đếm lần nhập sai; dừng ở 5 (CHECK attempts BETWEEN 0 AND 5).
const PRC_BUMP = defineSql("auth", "pin_reset_code_bump",
  "UPDATE aut_pin_reset_code SET attempts = attempts + 1, updated_at = ?2 WHERE id = ?1 AND attempts < 5 AND used_at IS NULL AND revoked_at IS NULL");

export const pinResetCodeRevokeOpenStatement = (db: D1Database, v: { staffId: string; at: string; since: string; tran: number }): D1PreparedStatement =>
  db.prepare(PRC_REVOKE_OPEN).bind(v.staffId, v.at, v.since, v.tran);
export const pinResetCodeInsertStatement = (
  db: D1Database, v: { id: string; staffId: string; emailHash: string; codeHash: string; at: string; expiresAt: string; since: string; tran: number },
): D1PreparedStatement => db.prepare(PRC_INSERT).bind(v.id, v.staffId, v.emailHash, v.codeHash, v.at, v.expiresAt, v.since, v.tran);
export const pinResetCodeOpen = (db: D1Database, staffId: string): Promise<{ id: string; expires_at: string; attempts: number } | null> =>
  db.prepare(PRC_OPEN).bind(staffId).first<{ id: string; expires_at: string; attempts: number }>();
export const pinResetCodeTryStatement = (db: D1Database, v: { id: string; staffId: string; codeHash: string; at: string; emailHash: string }): D1PreparedStatement =>
  db.prepare(PRC_TRY).bind(v.id, v.staffId, v.codeHash, v.at, v.emailHash);
export const pinResetCodeBumpStatement = (db: D1Database, id: string, at: string): D1PreparedStatement => db.prepare(PRC_BUMP).bind(id, at);
