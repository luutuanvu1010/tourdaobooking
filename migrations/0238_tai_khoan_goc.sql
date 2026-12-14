-- Migration 0238 — ADR-0270: TÀI KHOẢN GỐC của Nền tảng. Không ai gỡ được quyền Quản trị hệ thống (SUPER_ADMIN), ngưng hay xoá tài khoản gốc; chỉ CHÍNH tài khoản gốc
-- chuyển được vai «gốc» sang một Quản trị hệ thống khác đang hoạt động.
-- CHỈ THÊM: một bảng một dòng `stf_tai_khoan_goc` (module staff), view `v_stf_tai_khoan_goc`, sáu trigger tên `goc_*` và một trigger `xoa_tk_stf_tai_khoan_goc` theo khuôn 0198 (tên staff_% / stf_% dành cho migration siết B5 —
-- src/migrations-n1.test.ts). Không sửa dòng nào, không thêm cột vào bảng cũ, không nới hàng rào nào.
--
-- «Gốc» ghi theo MÃ TÀI KHOẢN, không theo số điện thoại: đổi số đăng nhập thì tài khoản vẫn được giữ. Dòng gieo tìm tài khoản đang dùng số của chủ dự án (cùng số migration
-- 0016 đã gieo); chỉ gieo khi tài khoản đó đang hoạt động, đang giữ SUPER_ADMIN và không ở Thùng rác. Máy thử không có số này ⇒ bảng rỗng ⇒ không trigger nào chặn ai.
--
-- Luật ở lớp CSDL (máy chủ kiểm trước bằng hàm thuần để trả câu rõ; trigger là lưới cuối, chặn cả đường ghi nào quên kiểm):
--   goc_giu_toan_quyen      đóng dòng SUPER_ADMIN đang mở của tài khoản gốc (UPDATE valid_to_at)          → 'goc: khong_go_quyen'
--   goc_khong_xoa_quyen     xoá cứng dòng SUPER_ADMIN đang mở của tài khoản gốc                           → 'goc: khong_go_quyen'
--   goc_khong_ngung         staff.active 1 → 0 của tài khoản gốc                                          → 'goc: khong_ngung'
--   goc_khong_vao_thung_rac chèn dòng Thùng rác cho tài khoản gốc                                         → 'goc: khong_xoa'
--   goc_chi_goc_doi         đổi staff_id của dòng gốc mà người đổi (updated_by) không phải gốc cũ, hoặc tài khoản mới
--                           không hoạt động / không giữ SUPER_ADMIN đang mở / đang ở Thùng rác            → 'goc: doi_sai'
--   goc_khong_xoa_dong      xoá dòng gốc                                                                  → 'goc: khong_xoa_dong'
-- Chèn dòng thứ hai: PRIMARY KEY + CHECK (id = 'goc') chặn.

CREATE TABLE stf_tai_khoan_goc (
  id         TEXT PRIMARY KEY CHECK (id = 'goc'),
  staff_id   TEXT NOT NULL REFERENCES staff(id),
  created_at TEXT NOT NULL,
  created_by TEXT,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);

CREATE VIEW v_stf_tai_khoan_goc AS
  SELECT staff_id FROM stf_tai_khoan_goc;

INSERT INTO stf_tai_khoan_goc (id, staff_id, created_at, created_by, updated_at, updated_by)
SELECT 'goc', s.id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL
FROM staff s
WHERE s.phone = '0989929373' AND s.active = 1
  AND EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = s.id AND p.permission_type_code = 'SUPER_ADMIN' AND p.valid_to_at IS NULL)
  AND s.id NOT IN (SELECT x.staff_id FROM v_stf_staff_trash x);

CREATE TRIGGER goc_giu_toan_quyen BEFORE UPDATE OF valid_to_at ON stf_permission
WHEN OLD.permission_type_code = 'SUPER_ADMIN' AND OLD.valid_to_at IS NULL AND NEW.valid_to_at IS NOT NULL
  AND EXISTS (SELECT 1 FROM stf_tai_khoan_goc g WHERE g.staff_id = OLD.staff_id)
BEGIN SELECT RAISE(ABORT, 'goc: khong_go_quyen'); END;

CREATE TRIGGER goc_khong_xoa_quyen BEFORE DELETE ON stf_permission
WHEN OLD.permission_type_code = 'SUPER_ADMIN' AND OLD.valid_to_at IS NULL
  AND EXISTS (SELECT 1 FROM stf_tai_khoan_goc g WHERE g.staff_id = OLD.staff_id)
BEGIN SELECT RAISE(ABORT, 'goc: khong_go_quyen'); END;

CREATE TRIGGER goc_khong_ngung BEFORE UPDATE OF active ON staff
WHEN OLD.active = 1 AND NEW.active <> 1
  AND EXISTS (SELECT 1 FROM stf_tai_khoan_goc g WHERE g.staff_id = OLD.id)
BEGIN SELECT RAISE(ABORT, 'goc: khong_ngung'); END;

CREATE TRIGGER goc_khong_vao_thung_rac BEFORE INSERT ON stf_staff_trash
WHEN EXISTS (SELECT 1 FROM stf_tai_khoan_goc g WHERE g.staff_id = NEW.staff_id)
BEGIN SELECT RAISE(ABORT, 'goc: khong_xoa'); END;

-- Khuôn ADR-0164 Đ4 (quét lược đồ ở src/migrations-thung-rac-ho-so.test.ts): cột trỏ tài khoản có trigger chặn chèn khi tài khoản đã ở dữ liệu đã xoá.
CREATE TRIGGER xoa_tk_stf_tai_khoan_goc BEFORE INSERT ON stf_tai_khoan_goc
WHEN EXISTS (SELECT 1 FROM v_stf_staff_trash t WHERE t.staff_id = NEW.staff_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER goc_chi_goc_doi BEFORE UPDATE ON stf_tai_khoan_goc
WHEN NEW.id IS NOT OLD.id
  OR (NEW.staff_id IS NOT OLD.staff_id AND (
       NEW.updated_by IS NOT OLD.staff_id
    OR NOT EXISTS (SELECT 1 FROM staff s WHERE s.id = NEW.staff_id AND s.active = 1)
    OR NOT EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = NEW.staff_id AND p.permission_type_code = 'SUPER_ADMIN' AND p.valid_to_at IS NULL)
    OR EXISTS (SELECT 1 FROM v_stf_staff_trash x WHERE x.staff_id = NEW.staff_id)))
BEGIN SELECT RAISE(ABORT, 'goc: doi_sai'); END;

CREATE TRIGGER goc_khong_xoa_dong BEFORE DELETE ON stf_tai_khoan_goc
BEGIN SELECT RAISE(ABORT, 'goc: khong_xoa_dong'); END;
