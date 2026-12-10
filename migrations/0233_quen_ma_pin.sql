-- Migration 0233 — ADR-0263 (accepted 2026-12-10): «Quên mã PIN» qua email đăng nhập — bảng mã của auth.
-- Số: lớn nhất mọi nhánh cục bộ và nhánh xa là 0232 (nhánh ADR-0262 «Nội dung trang giới thiệu», chưa gộp lúc thi công 10/12) ⇒ 0233.
-- Xây trên lỗ đang hở HC-5.19 (chủ cho phép, khoá xay_tren_cho_phep_adr_0263 ở docs/quyen-hoan.json): CHỈ THÊM một bảng mã chỉ chứa băm, hai chỉ mục, một trigger.
-- Không sửa dòng nào đã có, không view mới (khuôn 0229 của ADR-0259).
-- HOÀN TÁC: D1 không có bước "down". Mã cũ không đọc bảng này; lùi bản thì bảng nằm yên.

-- Bảng mã của auth. KHÔNG lưu địa chỉ email, KHÔNG lưu mã thô:
--   email_hash = HMAC-SHA256 có khoá (dẫn xuất từ SESSION_SECRET, mục đích RIÊNG "quen-pin" — src/modules/auth/khoa-bam.ts) của email đăng nhập đã chuẩn hoá.
--   code_hash  = SHA-256("<staffId>:<id>:<mã>") (emailCodeHash của mfa-email.ts).
-- Mã sống 10 phút (expires_at), tối đa 5 lần nhập (attempts). Không xoá dòng: dùng = used_at, gửi mã mới = revoked_at cho mã đang mở cũ.
-- Mục đích RIÊNG (ADR-0263 Đ2.3): bảng riêng, không dùng aut_login_email_code / aut_mfa_email_code / dk_email_code — mã của việc này không dùng được ở ba việc kia và ngược lại.
-- Cột WHO (created_by / updated_by) là TEXT NULL, không khoá ngoại (ADR-0003). Người làm là chính tài khoản (staff_id) — người chưa đăng nhập, đã chứng minh hộp thư.
CREATE TABLE aut_pin_reset_code (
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
-- Lưới: mỗi tài khoản tối đa MỘT mã đang mở. Lô gửi mã luôn huỷ mã đang mở cũ trước khi chèn (ADR-0263 Đ2.1: mã mới làm mã cũ hết dùng).
CREATE UNIQUE INDEX aut_pin_reset_code_one_open ON aut_pin_reset_code (staff_id) WHERE used_at IS NULL AND revoked_at IS NULL;
-- Trần toàn Nền tảng 60 thư mỗi giờ (ADR-0263 Đ2.3) đếm dòng của bảng này trong một giờ qua (khuôn 0229) — chỉ mục cho câu đếm.
CREATE INDEX aut_pin_reset_code_created ON aut_pin_reset_code (created_at);

-- Luật Thùng rác tài khoản (ADR-0164 Đ4, migration 0198; bài src/migrations-thung-rac-ho-so.test.ts): tài khoản đã xoá không nhận dòng mới.
-- Route lọc tài khoản ở Thùng rác TRƯỚC câu chèn (cùng câu trả lời như email lạ); trigger là lưới cuối.
CREATE TRIGGER xoa_tk_aut_pin_reset_code BEFORE INSERT ON aut_pin_reset_code
WHEN EXISTS (SELECT 1 FROM v_stf_staff_trash t WHERE t.staff_id = NEW.staff_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
