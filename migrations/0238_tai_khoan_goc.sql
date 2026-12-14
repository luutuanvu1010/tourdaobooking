-- Migration 0238 — ADR-0270: TÀI KHOẢN GỐC của Nền tảng. Không ai gỡ được quyền Quản trị hệ thống (SUPER_ADMIN), ngưng hay xoá tài khoản gốc; chỉ CHÍNH tài khoản gốc
-- chuyển được tài khoản gốc sang một Quản trị hệ thống khác đang hoạt động.
-- CHỈ THÊM: bảng CHỈ-THÊM `stf_tai_khoan_goc` (module staff), chỉ mục duy nhất theo mốc, view `v_stf_tai_khoan_goc`, bảy trigger tên `goc_*` và một trigger
-- `xoa_tk_stf_tai_khoan_goc` theo khuôn 0198 (tên staff_% / stf_% dành cho migration siết B5 — src/migrations-n1.test.ts). Không sửa dòng nào, không thêm cột vào bảng cũ.
--
-- Khuôn bảng chính sách của Nền tảng (như stf_role_grant_policy, 0197): mỗi lần chuyển gốc là MỘT DÒNG MỚI có mốc hiệu lực `valid_from_at`; dòng cũ không sửa, không xoá —
-- lịch sử «ai từng là gốc, từ lúc nào, ai chuyển» nằm ngay trong bảng. Tài khoản gốc HIỆN TẠI = dòng có mốc lớn nhất (view). `created_by` = người chuyển (gốc liền trước);
-- NULL = dòng gieo của migration này. Mốc phải đúng dạng ISO có mili giây (CHECK bằng strftime — không dùng GLOB: D1 giới hạn mẫu LIKE / GLOB 50 byte) để so chuỗi đúng thứ tự thời gian; mốc rác sẽ khoá mọi lần chuyển sau.
-- Giới hạn đã biết (SQL chạy tay, Nền tảng không có câu nào như vậy): `INSERT OR REPLACE` không bắn trigger cấm xoá (recursive_triggers tắt); gỡ trigger thì hết lưới.
--
-- «Gốc» ghi theo MÃ TÀI KHOẢN, không theo số điện thoại: đổi số đăng nhập thì tài khoản vẫn được giữ. Dòng gieo tìm tài khoản đang dùng số của chủ dự án (cùng số migration
-- 0016 đã gieo); chỉ gieo khi tài khoản đó đang hoạt động, đang giữ SUPER_ADMIN và không ở dữ liệu đã xoá. Máy thử không có số này ⇒ bảng rỗng ⇒ không trigger nào chặn ai.
--
-- Luật ở lớp CSDL (máy chủ kiểm trước bằng hàm thuần để trả câu rõ; trigger là lưới cuối, chặn mọi đường ghi của Nền tảng nào quên kiểm):
--   goc_giu_toan_quyen      đóng dòng SUPER_ADMIN đang mở của tài khoản gốc hiện tại, hoặc đổi mã quyền / chủ của dòng đó → 'goc: khong_go_quyen'
--   goc_khong_xoa_quyen     xoá cứng dòng SUPER_ADMIN đang mở của tài khoản gốc hiện tại                     → 'goc: khong_go_quyen'
--   goc_khong_ngung         staff.active 1 → khác 1 của tài khoản gốc hiện tại                               → 'goc: khong_ngung'
--   goc_khong_vao_thung_rac chèn dòng dấu «đã xoá» cho tài khoản gốc hiện tại                                → 'goc: khong_xoa'
--   goc_chi_goc_chuyen      chèn dòng gốc mới mà tài khoản nhận không hoạt động / không giữ SUPER_ADMIN đang mở; và khi ĐÃ có gốc: người chuyển (created_by) không phải
--                           gốc hiện tại, người nhận chính là gốc hiện tại, hoặc mốc không lớn hơn mốc hiện tại  → 'goc: doi_sai'
--   goc_khong_sua_dong      sửa bất kỳ dòng nào của bảng                                                     → 'goc: khong_sua_dong'
--   goc_khong_xoa_dong      xoá bất kỳ dòng nào của bảng                                                     → 'goc: khong_xoa_dong'
--   xoa_tk_stf_tai_khoan_goc chèn dòng gốc trỏ tài khoản đang ở dữ liệu đã xoá (khuôn ADR-0164 Đ4)           → 'da_xoa: …'

CREATE TABLE stf_tai_khoan_goc (
  id            TEXT PRIMARY KEY,
  staff_id      TEXT NOT NULL REFERENCES staff(id),
  valid_from_at TEXT NOT NULL CHECK (strftime('%Y-%m-%dT%H:%M:%fZ', valid_from_at) IS valid_from_at),
  created_at    TEXT NOT NULL,
  created_by    TEXT,
  updated_at    TEXT NOT NULL,
  updated_by    TEXT
);

CREATE UNIQUE INDEX stf_tai_khoan_goc_moc_uq ON stf_tai_khoan_goc(valid_from_at);

-- Tài khoản gốc HIỆN TẠI: không dòng (chưa có gốc) hoặc đúng một dòng.
CREATE VIEW v_stf_tai_khoan_goc AS
  SELECT g.staff_id, g.valid_from_at FROM stf_tai_khoan_goc g ORDER BY g.valid_from_at DESC LIMIT 1;

INSERT INTO stf_tai_khoan_goc (id, staff_id, valid_from_at, created_at, created_by, updated_at, updated_by)
SELECT 'goc-0238', s.id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL
FROM staff s
WHERE s.phone = '0989929373' AND s.active = 1
  AND EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = s.id AND p.permission_type_code = 'SUPER_ADMIN' AND p.valid_to_at IS NULL)
  AND s.id NOT IN (SELECT x.staff_id FROM v_stf_staff_trash x);

CREATE TRIGGER goc_giu_toan_quyen BEFORE UPDATE ON stf_permission
WHEN OLD.permission_type_code = 'SUPER_ADMIN' AND OLD.valid_to_at IS NULL
  AND (NEW.valid_to_at IS NOT NULL OR NEW.permission_type_code IS NOT 'SUPER_ADMIN' OR NEW.staff_id IS NOT OLD.staff_id)
  AND EXISTS (SELECT 1 FROM v_stf_tai_khoan_goc g WHERE g.staff_id = OLD.staff_id)
BEGIN SELECT RAISE(ABORT, 'goc: khong_go_quyen'); END;

CREATE TRIGGER goc_khong_xoa_quyen BEFORE DELETE ON stf_permission
WHEN OLD.permission_type_code = 'SUPER_ADMIN' AND OLD.valid_to_at IS NULL
  AND EXISTS (SELECT 1 FROM v_stf_tai_khoan_goc g WHERE g.staff_id = OLD.staff_id)
BEGIN SELECT RAISE(ABORT, 'goc: khong_go_quyen'); END;

CREATE TRIGGER goc_khong_ngung BEFORE UPDATE OF active ON staff
WHEN OLD.active = 1 AND NEW.active <> 1
  AND EXISTS (SELECT 1 FROM v_stf_tai_khoan_goc g WHERE g.staff_id = OLD.id)
BEGIN SELECT RAISE(ABORT, 'goc: khong_ngung'); END;

CREATE TRIGGER goc_khong_vao_thung_rac BEFORE INSERT ON stf_staff_trash
WHEN EXISTS (SELECT 1 FROM v_stf_tai_khoan_goc g WHERE g.staff_id = NEW.staff_id)
BEGIN SELECT RAISE(ABORT, 'goc: khong_xoa'); END;

-- Khuôn ADR-0164 Đ4 (quét lược đồ ở src/migrations-thung-rac-ho-so.test.ts): cột trỏ tài khoản có trigger chặn chèn khi tài khoản đã ở dữ liệu đã xoá.
CREATE TRIGGER xoa_tk_stf_tai_khoan_goc BEFORE INSERT ON stf_tai_khoan_goc
WHEN EXISTS (SELECT 1 FROM v_stf_staff_trash t WHERE t.staff_id = NEW.staff_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER goc_chi_goc_chuyen BEFORE INSERT ON stf_tai_khoan_goc
WHEN NOT EXISTS (SELECT 1 FROM staff s WHERE s.id = NEW.staff_id AND s.active = 1)
  OR NOT EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = NEW.staff_id AND p.permission_type_code = 'SUPER_ADMIN' AND p.valid_to_at IS NULL)
  OR EXISTS (SELECT 1 FROM v_stf_tai_khoan_goc g
             WHERE NEW.created_by IS NOT g.staff_id OR NEW.staff_id = g.staff_id OR NEW.valid_from_at <= g.valid_from_at)
BEGIN SELECT RAISE(ABORT, 'goc: doi_sai'); END;

CREATE TRIGGER goc_khong_sua_dong BEFORE UPDATE ON stf_tai_khoan_goc
BEGIN SELECT RAISE(ABORT, 'goc: khong_sua_dong'); END;

CREATE TRIGGER goc_khong_xoa_dong BEFORE DELETE ON stf_tai_khoan_goc
BEGIN SELECT RAISE(ABORT, 'goc: khong_xoa_dong'); END;
