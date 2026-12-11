-- Migration 0229 — ADR-0259 (accepted 2026-12-10): mọi tài khoản tự thêm email đăng nhập bằng mã gửi qua email — Task 1 của kế hoạch 2026-12-10 (phần dữ liệu, MỘT tệp).
-- Số: bản chính tới 0228; không nhánh cục bộ nào có 0229 trở lên (phán quyết R2 của phiên điều phối, sổ thi công 2026-12-10).
-- Xây trên lỗ đang hở HC-5.19 (chủ cho phép, khoá xay_tren_cho_phep_adr_0259 ở docs/quyen-hoan.json): CHỈ THÊM một bảng mã chỉ chứa băm, hai chỉ mục, một trigger.
-- Không sửa dòng nào đã có, không view mới (cách (b) của ADR Đ2.2 — phán quyết R1: tiêu mã ngoài vé rồi một lô {ghi staff.login_email, nhật ký}).
-- HOÀN TÁC: D1 không có bước "down". Mã cũ không đọc bảng này; lùi bản thì bảng nằm yên.

-- Bảng mã của auth. KHÔNG lưu địa chỉ email, KHÔNG lưu mã thô:
--   email_hash = HMAC-SHA256 có khoá (dẫn xuất từ SESSION_SECRET, mục đích "email-dn" — src/modules/auth/khoa-bam.ts) của địa chỉ đã chuẩn hoá. Có khoá vì email dễ đoán:
--                băm trần dò ngược được (khuôn khoaBam của đăng ký, phán quyết R3).
--   code_hash  = SHA-256("<staffId>:<id>:<mã>") (emailCodeHash của mfa-email.ts).
-- Mã sống 10 phút (expires_at), tối đa 5 lần nhập (attempts). Không xoá dòng: dùng = used_at, gửi mã mới = revoked_at cho mã đang mở cũ.
-- Mục đích RIÊNG, không dùng aut_mfa_email_code purpose 'enroll' (ADR-0259 Đ2.4): mã của việc này không mở được bước bật lớp hai và ngược lại.
-- Cột WHO (created_by / updated_by) là TEXT NULL, không khoá ngoại (ADR-0003).
CREATE TABLE aut_login_email_code (
  id TEXT PRIMARY KEY,
  staff_id TEXT NOT NULL REFERENCES staff(id),
  email_hash TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  created_by TEXT,
  updated_at TEXT NOT NULL,
  updated_by TEXT,
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  used_at TEXT,
  revoked_at TEXT
);
-- Lưới: mỗi tài khoản tối đa MỘT mã đang mở. Lô gửi mã luôn huỷ mã đang mở cũ trước khi chèn (mã hết hạn chưa dùng cũng bị huỷ ở đó).
CREATE UNIQUE INDEX aut_login_email_code_one_open ON aut_login_email_code (staff_id) WHERE used_at IS NULL AND revoked_at IS NULL;
-- Trần toàn hệ thống 60 thư mỗi giờ (ADR-0259 Đ2.3) đếm dòng của bảng này trong một giờ qua (khuôn MA_CHEN của dang-ky) — chỉ mục cho câu đếm.
CREATE INDEX aut_login_email_code_created ON aut_login_email_code (created_at);

-- Luật Thùng rác tài khoản (ADR-0164 Đ4, migration 0198; bài src/migrations-thung-rac-ho-so.test.ts): tài khoản đã xoá không nhận dòng mới.
CREATE TRIGGER xoa_tk_aut_login_email_code BEFORE INSERT ON aut_login_email_code
WHEN EXISTS (SELECT 1 FROM v_stf_staff_trash t WHERE t.staff_id = NEW.staff_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
