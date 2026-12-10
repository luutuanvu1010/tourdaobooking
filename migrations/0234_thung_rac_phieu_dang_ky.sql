-- ADR-0264 (chủ duyệt 10/12/2026): văn phòng xoá phiếu đăng ký vào Thùng rác (Đ2) và sửa thay bản khai (Đ1).
-- CHỈ THÊM: bảng chỉ-thêm dk_registration_trash (module dang-ky, khuôn pty_party_trash của 0198), chỉ mục duy nhất một phần, view công bố v_dk_registration_trash, trigger.
-- Không sửa, không xoá dòng nào đã có. Xây trên lỗ đang hở HC-5.19 — chủ cho phép (docs/quyen-hoan.json, khoá xay_tren_cho_phep_adr_0264).
--
-- «Phiếu đã xoá» ⇔ có dòng MỞ (restored_at NULL) trong dk_registration_trash. Xoá KHÔNG đổi trạng thái phiếu (Khôi phục về đúng trạng thái cũ, Đ2 mục 6).
-- `identity_id` = danh tính mà lô Xoá hạ `is_open` (phiếu chưa kết thúc — nhả email, Đ2 mục 4); NULL khi không có danh tính đang mở. Lô Khôi phục đọc nó để chèn danh tính MỚI cùng email
-- (danh tính đã đóng không mở lại được — trigger dk_identity_shape).
CREATE TABLE dk_registration_trash (
  id               TEXT PRIMARY KEY,
  registration_id  TEXT NOT NULL REFERENCES dk_registration(id),
  identity_id      TEXT REFERENCES dk_identity(id),
  deleted_at       TEXT NOT NULL,
  deleted_by       TEXT NOT NULL,
  reason           TEXT CHECK (reason IS NULL OR length(trim(reason)) > 0),
  restored_at      TEXT,
  restored_by      TEXT,
  restore_reason   TEXT CHECK (restore_reason IS NULL OR length(trim(restore_reason)) > 0),
  created_at       TEXT NOT NULL,
  created_by       TEXT,
  updated_at       TEXT NOT NULL,
  updated_by       TEXT,
  CHECK ((restored_at IS NULL) = (restored_by IS NULL) AND (restored_at IS NULL) = (restore_reason IS NULL))
);
-- Mỗi phiếu tối đa MỘT dòng mở: hai người cùng xoá ⇒ người sau vấp chỉ mục, cả lô lui.
CREATE UNIQUE INDEX dk_registration_trash_open_uq ON dk_registration_trash(registration_id) WHERE restored_at IS NULL;

-- View công bố (đọc xuyên module chỉ qua view): phiếu đang ở Thùng rác. Chỉ khoá + mốc.
CREATE VIEW v_dk_registration_trash AS
  SELECT t.registration_id AS registration_id, t.deleted_at AS deleted_at FROM dk_registration_trash t WHERE t.restored_at IS NULL;

-- Chỉ thêm: không xoá; chỉ đóng dòng mở MỘT lần (ghi ba cột khôi phục + cột cập nhật), mọi cột khác bất biến.
CREATE TRIGGER dk_trash_no_delete BEFORE DELETE ON dk_registration_trash
BEGIN SELECT RAISE(ABORT, 'dk_trash_no_delete: dấu xoá phiếu không xoá'); END;
CREATE TRIGGER dk_trash_restore_once BEFORE UPDATE ON dk_registration_trash
WHEN OLD.restored_at IS NOT NULL OR NEW.restored_at IS NULL
  OR NEW.id IS NOT OLD.id OR NEW.registration_id IS NOT OLD.registration_id OR NEW.identity_id IS NOT OLD.identity_id
  OR NEW.deleted_at IS NOT OLD.deleted_at OR NEW.deleted_by IS NOT OLD.deleted_by OR NEW.reason IS NOT OLD.reason
  OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
BEGIN SELECT RAISE(ABORT, 'dk_trash_restore_once: dấu xoá phiếu chỉ đóng một lần'); END;

-- Phiếu ở Thùng rác ĐỨNG YÊN (Đ2 mục 1, 8): không đổi trạng thái, không thêm bản khai — trừ máy dọn cho HẾT HẠN (Đ2 mục 8: dữ liệu cá nhân không nằm lại quá hạn).
-- Mọi lệnh của văn phòng và của người đăng ký trên phiếu đã xoá vì thế vấp ở đây dù đã qua lớp đọc của máy chủ (chặn tại nguồn).
CREATE TRIGGER dk_registration_trash_frozen BEFORE UPDATE ON dk_registration
WHEN EXISTS (SELECT 1 FROM dk_registration_trash t WHERE t.registration_id = NEW.id AND t.restored_at IS NULL)
  AND ((NEW.status IS NOT OLD.status AND NEW.status IS NOT 'HET_HAN') OR NEW.current_version IS NOT OLD.current_version)
BEGIN SELECT RAISE(ABORT, 'dk_registration_da_xoa: phiếu đã ở Thùng rác'); END;
-- Không mở danh tính mới cho phiếu đang ở Thùng rác (email đã nhả phải ở lại nhả). Lô Khôi phục đóng dòng Thùng rác TRƯỚC câu chèn danh tính.
CREATE TRIGGER dk_identity_trash_no_open BEFORE INSERT ON dk_identity
WHEN NEW.is_open = 1 AND EXISTS (SELECT 1 FROM dk_registration_trash t WHERE t.registration_id = NEW.registration_id AND t.restored_at IS NULL)
BEGIN SELECT RAISE(ABORT, 'dk_registration_da_xoa: phiếu đã ở Thùng rác'); END;

-- ADR-0264 Đ1 mục 4 (quyết định A): TRIGGER SIẾT của «văn phòng sửa thay». Câu chèn của người đăng ký chỉ chạy ở Đang điền / Cần bổ sung (điều kiện trong câu); nên bản khai chèn khi phiếu
-- đang CHỜ XÁC MINH chỉ có thể là sửa thay — và phải có dòng lịch sử SUA_THAY CÙNG LÔ (cùng người đứng tên, cùng lúc) đứng tên một NHÂN VIÊN có thật (view công bố của staff). Luật
-- «chỉ Chờ xác minh, chỉ người xác minh» vì thế không nằm riêng ở mã máy chủ. Ô quyền (registration.verify + party.view) vẫn do máy chủ hỏi.
CREATE TRIGGER dk_submission_sua_thay BEFORE INSERT ON dk_submission
WHEN (SELECT r.status FROM dk_registration r WHERE r.id = NEW.registration_id) = 'CHO_XAC_MINH'
  AND NOT EXISTS (SELECT 1 FROM dk_event e
                  WHERE e.registration_id = NEW.registration_id AND e.command = 'SUA_THAY' AND e.actor_kind = 'STAFF'
                    AND e.actor_ref = NEW.created_by AND e.at = NEW.created_at
                    AND EXISTS (SELECT 1 FROM v_stf_staff_label l WHERE l.id = e.actor_ref))
BEGIN SELECT RAISE(ABORT, 'dk_submission_sua_thay: bản khai chèn khi phiếu chờ xác minh phải là văn phòng sửa thay, có dòng lịch sử cùng lô đứng tên nhân viên'); END;
