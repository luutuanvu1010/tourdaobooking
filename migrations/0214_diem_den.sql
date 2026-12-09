-- ADR-0253 (accepted 2026-12-09) — trục «Điểm đến», phần ba bản 1, Task 1: danh sách Điểm đến của module locations.
-- Đ1.1: bảng loc_destination (mã, tên, thứ tự, đang bật, mặc định, dòng thương hiệu, khẩu hiệu) + view công bố v_loc_destination.
-- Đ1.2: mã do máy cấp (tiền tố DD, src/shared/ma-dinh-danh.ts); dòng gieo «Khánh Hoà» mang MỘT mã đúng khuôn viết sẵn ở đây. Không tệp nào trong src/, web/,
--       scripts/, tests/ chứa mã đó (bài src/diem-den-ma-gieo.test.ts) — điểm đến mặc định nhận ra bằng cờ is_default.
-- Đ1.3: đúng một mặc định (chỉ mục duy nhất có điều kiện); mặc định không tắt, cờ mặc định không chuyển (trigger); không xoá (trigger); tên đang bật không trùng.
-- Hai dòng chữ gieo đúng THUONG_HIEU, KHAU_HIEU đang viết cứng ở src/shared/order-confirmation.ts (bản 2 mới đọc; bài src/migrations-diem-den.test.ts so khớp).
-- Số 0214: chủ chốt ở ADR-0253 «Điều phụ» (0215 để dành cho đơn và chuyến xe).
-- HOÀN TÁC: phát hành lại bản trước; bảng và cột mới để nguyên (giá trị Khánh Hoà, không ai đọc); không bật điểm đến thứ hai.
CREATE TABLE loc_destination (
  code TEXT PRIMARY KEY CHECK (length(code) = 11 AND code GLOB 'DD_[A-Z][A-Z][A-Z][A-Z][A-Z][A-Z][A-Z][A-Z]'),
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 60),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN 0 AND 9999),
  active INTEGER NOT NULL DEFAULT 0 CHECK (active IN (0, 1)),
  is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
  brand_line TEXT NOT NULL DEFAULT '' CHECK (length(brand_line) <= 80),
  tagline TEXT NOT NULL DEFAULT '' CHECK (length(tagline) <= 160),
  created_at TEXT NOT NULL,
  created_by TEXT,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);

INSERT INTO loc_destination (code, name, sort_order, active, is_default, brand_line, tagline, created_at, updated_at)
VALUES ('DD_KQHWMTRA', 'Khánh Hoà', 0, 1, 1, 'Tour Đảo Nha Trang', 'Trải nghiệm biển đảo tuyệt vời tại Khánh Hòa', '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z');

CREATE UNIQUE INDEX loc_destination_mot_mac_dinh ON loc_destination (is_default) WHERE is_default = 1;
CREATE UNIQUE INDEX loc_destination_name_active ON loc_destination (name) WHERE active = 1;

CREATE TRIGGER loc_destination_no_delete BEFORE DELETE ON loc_destination
BEGIN
  SELECT RAISE(ABORT, 'loc_destination_no_delete: không xoá điểm đến, chỉ tắt.');
END;

CREATE TRIGGER loc_destination_mac_dinh_luon_bat BEFORE UPDATE OF active ON loc_destination
WHEN OLD.is_default = 1 AND NEW.active = 0
BEGIN
  SELECT RAISE(ABORT, 'loc_destination_mac_dinh_luon_bat: điểm đến mặc định luôn bật.');
END;

CREATE TRIGGER loc_destination_co_mac_dinh_khong_doi BEFORE UPDATE OF is_default ON loc_destination
WHEN NEW.is_default IS NOT OLD.is_default
BEGIN
  SELECT RAISE(ABORT, 'loc_destination_co_mac_dinh_khong_doi: cờ mặc định của điểm đến không chuyển được.');
END;

CREATE VIEW v_loc_destination AS
  SELECT code, name, active, is_default, brand_line, tagline FROM loc_destination;
