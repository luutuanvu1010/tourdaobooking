-- Migration 0221 — ADR-0256 (accepted 2026-12-09): «Số giấy chứng nhận đăng ký kinh doanh» của phiếu đăng ký do Quản trị hệ thống chọn bắt buộc hay không.
-- Số: 0219, 0220 đã có trên nhánh chưa gộp (Điểm đến); đã liệt kê migrations/ của mọi nhánh cục bộ ngày 9/12.
--
-- (1) Dựng lại `dk_submission_org` (0174) để hai cột số GPKD nhận NULL — SQLite không bỏ được NOT NULL bằng ALTER. Khuôn 0156: bảng mới → chép NGUYÊN mọi dòng → bỏ bảng cũ → đổi tên →
--     dựng lại bốn trigger của bảng (DROP TABLE mang trigger đi theo). Không bảng nào có khoá ngoại trỏ vào bảng này. Trigger `dk_decision_guard` (trên dk_decision, 0174) ĐỌC bảng này nên
--     được bỏ TRƯỚC và dựng lại NGUYÊN VĂN 0174 SAU khi đổi tên (đổi tên bảng không được để trigger trỏ vào bảng chưa có). Không dòng nào đổi giá trị; bảng bất biến không bị vi phạm vì
--     chép nguyên id, mốc, người ghi.
-- (2) Chèn MỘT dòng chính sách đăng ký mới chép dòng đang hiệu lực, thêm `toChuc.soGpkd` vào danh sách ô bắt buộc — để lúc lên bản không gì đổi (khuôn 0191: mốc = bây giờ hoặc 1 ms sau
--     dòng đang hiệu lực; không đè dòng hẹn giờ tương lai). Hoàn tác: mã cũ không đọc mã ô mới; bảng dựng lại tương thích ngược (chỉ nới NOT NULL).
DROP TRIGGER dk_decision_guard;

CREATE TABLE dk_submission_org_moi (
  id                      TEXT PRIMARY KEY,
  registration_id         TEXT NOT NULL REFERENCES dk_registration(id),
  version                 INTEGER NOT NULL CHECK (version >= 1),
  display_name            TEXT NOT NULL CHECK (length(trim(display_name)) BETWEEN 1 AND 200),
  legal_name              TEXT CHECK (legal_name IS NULL OR length(trim(legal_name)) BETWEEN 1 AND 300),
  tax_code                TEXT CHECK (tax_code IS NULL OR length(trim(tax_code)) BETWEEN 1 AND 40),
  tax_key                 TEXT CHECK (tax_key IS NULL OR length(tax_key) BETWEEN 1 AND 40),
  address                 TEXT CHECK (address IS NULL OR length(trim(address)) BETWEEN 1 AND 300),
  invoice_email           TEXT CHECK (invoice_email IS NULL OR length(trim(invoice_email)) BETWEEN 1 AND 200),
  phone_value             TEXT CHECK (phone_value IS NULL OR length(trim(phone_value)) BETWEEN 1 AND 40),
  phone_key               TEXT CHECK (phone_key IS NULL OR length(phone_key) BETWEEN 1 AND 40),
  gpkd_number             TEXT CHECK (gpkd_number IS NULL OR length(trim(gpkd_number)) BETWEEN 1 AND 40),
  gpkd_key                TEXT CHECK (gpkd_key IS NULL OR (gpkd_key = upper(gpkd_key) AND length(gpkd_key) BETWEEN 1 AND 40)),
  gpkd_issued_date        TEXT CHECK (gpkd_issued_date IS NULL OR date(gpkd_issued_date) IS gpkd_issued_date),
  gpkd_issued_place       TEXT CHECK (gpkd_issued_place IS NULL OR length(trim(gpkd_issued_place)) BETWEEN 1 AND 200),
  extra_type_code         TEXT,
  extra_number            TEXT CHECK (extra_number IS NULL OR length(trim(extra_number)) BETWEEN 1 AND 40),
  extra_key               TEXT CHECK (extra_key IS NULL OR (extra_key = upper(extra_key) AND length(extra_key) BETWEEN 1 AND 40)),
  extra_issued_date       TEXT CHECK (extra_issued_date IS NULL OR date(extra_issued_date) IS extra_issued_date),
  extra_issued_place      TEXT CHECK (extra_issued_place IS NULL OR length(trim(extra_issued_place)) BETWEEN 1 AND 200),
  extra_expiry_date       TEXT CHECK (extra_expiry_date IS NULL OR date(extra_expiry_date) IS extra_expiry_date),
  authority_confirmed_at  TEXT NOT NULL,
  erased_at               TEXT,
  created_at              TEXT NOT NULL,
  created_by              TEXT,
  updated_at              TEXT NOT NULL,
  updated_by              TEXT,
  UNIQUE (registration_id, version),
  CHECK ((tax_code IS NULL) = (tax_key IS NULL)),
  CHECK ((phone_value IS NULL) = (phone_key IS NULL)),
  CHECK ((gpkd_number IS NULL) = (gpkd_key IS NULL)),
  CHECK ((extra_number IS NULL) = (extra_key IS NULL)),
  CHECK (extra_type_code IS NOT NULL OR (extra_number IS NULL AND extra_issued_date IS NULL AND extra_issued_place IS NULL AND extra_expiry_date IS NULL)),
  CHECK (extra_expiry_date IS NULL OR extra_issued_date IS NULL OR extra_expiry_date >= extra_issued_date)
);
INSERT INTO dk_submission_org_moi (id, registration_id, version, display_name, legal_name, tax_code, tax_key, address, invoice_email, phone_value, phone_key, gpkd_number, gpkd_key,
  gpkd_issued_date, gpkd_issued_place, extra_type_code, extra_number, extra_key, extra_issued_date, extra_issued_place, extra_expiry_date, authority_confirmed_at, erased_at,
  created_at, created_by, updated_at, updated_by)
SELECT id, registration_id, version, display_name, legal_name, tax_code, tax_key, address, invoice_email, phone_value, phone_key, gpkd_number, gpkd_key,
  gpkd_issued_date, gpkd_issued_place, extra_type_code, extra_number, extra_key, extra_issued_date, extra_issued_place, extra_expiry_date, authority_confirmed_at, erased_at,
  created_at, created_by, updated_at, updated_by
FROM dk_submission_org;
DROP TABLE dk_submission_org;
ALTER TABLE dk_submission_org_moi RENAME TO dk_submission_org;

-- Bốn trigger của bảng — như 0174, trừ dấu ẩn danh của số GPKD: không có số thì giữ NULL (như mã số thuế).
CREATE TRIGGER dk_submission_org_version BEFORE INSERT ON dk_submission_org
WHEN NEW.version IS NOT (SELECT current_version + 1 FROM dk_registration WHERE id = NEW.registration_id)
  OR NOT EXISTS (SELECT 1 FROM dk_submission s WHERE s.registration_id = NEW.registration_id AND s.version = NEW.version)
BEGIN SELECT RAISE(ABORT, 'dk_submission_org_version: phần tổ chức phải đi cùng bản khai kế tiếp của phiếu'); END;
CREATE TRIGGER dk_submission_org_content BEFORE UPDATE ON dk_submission_org
WHEN NOT (OLD.erased_at IS NULL AND NEW.erased_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'dk_submission_org_content: phần tổ chức của bản khai bất biến, chỉ ẩn danh được một lần'); END;
CREATE TRIGGER dk_submission_org_erase_shape BEFORE UPDATE ON dk_submission_org
WHEN OLD.erased_at IS NULL AND NEW.erased_at IS NOT NULL AND (
     NEW.id IS NOT OLD.id OR NEW.registration_id IS NOT OLD.registration_id OR NEW.version IS NOT OLD.version
  OR NEW.authority_confirmed_at IS NOT OLD.authority_confirmed_at OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
  OR NEW.extra_type_code IS NOT OLD.extra_type_code OR NEW.gpkd_issued_date IS NOT OLD.gpkd_issued_date
  OR NEW.extra_issued_date IS NOT OLD.extra_issued_date OR NEW.extra_expiry_date IS NOT OLD.extra_expiry_date
  OR NEW.display_name IS NOT '(đã ẩn)'
  OR NEW.legal_name IS NOT NULL OR NEW.address IS NOT NULL OR NEW.invoice_email IS NOT NULL OR NEW.phone_value IS NOT NULL OR NEW.phone_key IS NOT NULL
  OR NEW.gpkd_issued_place IS NOT NULL OR NEW.extra_issued_place IS NOT NULL
  OR NEW.tax_code IS NOT (CASE WHEN OLD.tax_code IS NULL THEN NULL ELSE 'XOA' || upper(replace(OLD.id, '-', '')) END)
  OR NEW.tax_key IS NOT (CASE WHEN OLD.tax_key IS NULL THEN NULL ELSE 'XOA' || upper(replace(OLD.id, '-', '')) END)
  OR NEW.gpkd_number IS NOT (CASE WHEN OLD.gpkd_number IS NULL THEN NULL ELSE 'XOA' || upper(replace(OLD.id, '-', '')) END)
  OR NEW.gpkd_key IS NOT (CASE WHEN OLD.gpkd_key IS NULL THEN NULL ELSE 'XOA' || upper(replace(OLD.id, '-', '')) END)
  OR NEW.extra_number IS NOT (CASE WHEN OLD.extra_number IS NULL THEN NULL ELSE 'XOA' || upper(replace(OLD.id, '-', '')) END)
  OR NEW.extra_key IS NOT (CASE WHEN OLD.extra_key IS NULL THEN NULL ELSE 'XOA' || upper(replace(OLD.id, '-', '')) END))
BEGIN SELECT RAISE(ABORT, 'dk_submission_org_erase_shape: ẩn danh hoá chỉ thay giá trị khai bằng dấu — không sửa khoá hay chứng cứ'); END;
CREATE TRIGGER dk_submission_org_no_delete BEFORE DELETE ON dk_submission_org
BEGIN SELECT RAISE(ABORT, 'dk_submission_org_content: phần tổ chức của bản khai không xoá'); END;

-- dk_decision_guard: nguyên văn 0174.
CREATE TRIGGER dk_decision_guard BEFORE INSERT ON dk_decision
BEGIN
  SELECT RAISE(ABORT, 'dk_decision_state: phiếu không còn ở bước chờ duyệt')
    WHERE NEW.kind = 'DUYET' AND (SELECT status FROM dk_registration WHERE id = NEW.registration_id) IS NOT 'CHO_DUYET';
  SELECT RAISE(ABORT, 'dk_decision_version: bản khai đã đổi sau khi mở màn duyệt')
    WHERE NEW.kind = 'DUYET' AND NEW.version IS NOT (SELECT current_version FROM dk_registration WHERE id = NEW.registration_id);
  SELECT RAISE(ABORT, 'dk_decision_no_match: chưa có kết luận Danh bạ cho phiếu')
    WHERE NEW.kind = 'DUYET' AND (SELECT match_kind FROM dk_registration WHERE id = NEW.registration_id) IS NULL;
  SELECT RAISE(ABORT, 'dk_decision_no_org_match: chưa có kết luận Danh bạ cho tổ chức của phiếu')
    WHERE NEW.kind = 'DUYET' AND (SELECT org_match_kind FROM dk_registration WHERE id = NEW.registration_id) IS NULL
      AND EXISTS (SELECT 1 FROM dk_submission_org o WHERE o.registration_id = NEW.registration_id AND o.version = NEW.version);
  SELECT RAISE(ABORT, 'dk_decision_not_verified: bản khai này chưa được xác minh đạt')
    WHERE NEW.kind = 'DUYET' AND (SELECT verified_by IS NULL OR verified_version IS NOT current_version FROM dk_registration WHERE id = NEW.registration_id);
  SELECT RAISE(ABORT, 'dk_decision_same_person: người duyệt phải khác người xác minh')
    WHERE NEW.kind = 'DUYET' AND NEW.super_admin_flag = 0 AND NEW.decided_by IS (SELECT verified_by FROM dk_registration WHERE id = NEW.registration_id);
  SELECT RAISE(ABORT, 'dk_activation_state: phiếu chưa được duyệt')
    WHERE NEW.kind = 'KICH_HOAT' AND (SELECT status FROM dk_registration WHERE id = NEW.registration_id) IS NOT 'DA_DUYET';
  SELECT RAISE(ABORT, 'dk_activation_done: tài khoản của phiếu đã kích hoạt')
    WHERE NEW.kind = 'KICH_HOAT' AND ((SELECT activated_at FROM dk_registration WHERE id = NEW.registration_id) IS NOT NULL
      OR EXISTS (SELECT 1 FROM dk_decision WHERE registration_id = NEW.registration_id AND kind = 'KICH_HOAT'));
  SELECT RAISE(ABORT, 'dk_activation_late: quá hạn đặt mã PIN, cần gửi lại lời mời')
    WHERE NEW.kind = 'KICH_HOAT' AND NOT COALESCE(NEW.decided_at <= (SELECT activation_deadline_at FROM dk_registration WHERE id = NEW.registration_id), 0);
END;

-- (2) Giữ «Bắt buộc» cho số GPKD lúc lên bản (ADR-0256 Đ1).
INSERT INTO dk_policy (id, registration_open, open_role_codes, code_digits, code_ttl_minutes, code_max_attempts, ask_per_mailbox, ask_per_network, ask_window_minutes, ask_global_per_hour,
  session_idle_minutes, session_max_hours, draft_expire_days, supplement_expire_days, activation_days, activation_grace_days, photo_max_mb, photo_max_count, anonymize_days, files_per_network_hour,
  phieu_required_items, form_required_fields, valid_from_at, created_at, created_by, updated_at, updated_by)
SELECT 'mig-0221', p.registration_open, p.open_role_codes, p.code_digits, p.code_ttl_minutes, p.code_max_attempts, p.ask_per_mailbox, p.ask_per_network, p.ask_window_minutes, p.ask_global_per_hour,
  p.session_idle_minutes, p.session_max_hours, p.draft_expire_days, p.supplement_expire_days, p.activation_days, p.activation_grace_days, p.photo_max_mb, p.photo_max_count, p.anonymize_days, p.files_per_network_hour,
  p.phieu_required_items,
  CASE WHEN p.form_required_fields = '' THEN 'toChuc.soGpkd' ELSE p.form_required_fields || ',toChuc.soGpkd' END,
  strftime('%Y-%m-%dT%H:%M:%fZ', max(julianday('now'), julianday(p.valid_from_at) + 0.001 / 86400.0)),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL
FROM dk_policy p
WHERE p.valid_from_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  AND p.valid_from_at = (SELECT max(valid_from_at) FROM dk_policy WHERE valid_from_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
