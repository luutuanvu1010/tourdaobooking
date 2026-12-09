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

-- ===== Task 2 (ADR-0253 Đ2.1–Đ2.3, Đ2.7): nhóm dịch vụ và địa điểm thuộc điểm đến; dấu «nhóm thuê xe» =========================================
-- Cột mới bắt buộc, DEFAULT là mã gieo viết hằng (SQLite đòi DEFAULT hằng; ALTER … ADD COLUMN có DEFAULT khác NULL thì không kèm được khoá ngoại) — mọi dòng
-- đang có mang Khánh Hoà; bài cũ chèn thẳng không nêu cột vẫn chạy. «Mã có thật» kiểm bằng trigger đọc view công bố v_loc_destination (cạnh catalog → locations
-- chỉ tầng SQL, chủ cho phép 9/12/2026). Điểm đến đang TẮT vẫn gán được (trang ghép mục 5: chuẩn bị xong rồi mới bật).
ALTER TABLE ctl_group ADD COLUMN destination_code TEXT NOT NULL DEFAULT 'DD_KQHWMTRA';
ALTER TABLE ctl_group ADD COLUMN is_vehicle_rental INTEGER NOT NULL DEFAULT 0 CHECK (is_vehicle_rental IN (0, 1));
ALTER TABLE loc_location ADD COLUMN destination_code TEXT NOT NULL DEFAULT 'DD_KQHWMTRA';

-- Đ2.7: nhóm Thuê xe gieo từ 0055 mang dấu (thay so mã ở ba nơi của luật X3).
UPDATE ctl_group SET is_vehicle_rental = 1 WHERE code = 'TXE';

CREATE TRIGGER ctl_group_destination_co_that_ins BEFORE INSERT ON ctl_group
WHEN NOT EXISTS (SELECT 1 FROM v_loc_destination d WHERE d.code = NEW.destination_code)
BEGIN
  SELECT RAISE(ABORT, 'ctl_group_destination_co_that: điểm đến của nhóm không có trong danh sách điểm đến.');
END;
CREATE TRIGGER ctl_group_destination_co_that_upd BEFORE UPDATE OF destination_code ON ctl_group
WHEN NOT EXISTS (SELECT 1 FROM v_loc_destination d WHERE d.code = NEW.destination_code)
BEGIN
  SELECT RAISE(ABORT, 'ctl_group_destination_co_that: điểm đến của nhóm không có trong danh sách điểm đến.');
END;
CREATE TRIGGER loc_location_destination_co_that_ins BEFORE INSERT ON loc_location
WHEN NOT EXISTS (SELECT 1 FROM v_loc_destination d WHERE d.code = NEW.destination_code)
BEGIN
  SELECT RAISE(ABORT, 'loc_location_destination_co_that: điểm đến của địa điểm không có trong danh sách điểm đến.');
END;
CREATE TRIGGER loc_location_destination_co_that_upd BEFORE UPDATE OF destination_code ON loc_location
WHEN NOT EXISTS (SELECT 1 FROM v_loc_destination d WHERE d.code = NEW.destination_code)
BEGIN
  SELECT RAISE(ABORT, 'loc_location_destination_co_that: điểm đến của địa điểm không có trong danh sách điểm đến.');
END;

-- Đ2.2: tên nhóm đang bật không trùng TRONG MỘT điểm đến (thay chỉ mục 0055).
DROP INDEX ctl_group_name_active;
CREATE UNIQUE INDEX ctl_group_dest_name_active ON ctl_group (destination_code, name) WHERE active = 1;

-- Đ2.3: điểm đến của một dịch vụ = điểm đến của nhóm HIỆN HÀNH (v_ctl_service_group, kể cả nhóm đã tắt); chưa xếp nhóm / Chưa phân loại ⇒ điểm đến mặc định
-- (tìm bằng cờ). MỘT nguồn duy nhất — không nơi nào tự nối nhóm với điểm đến. Mỗi dịch vụ của catalog_item đúng một dòng.
CREATE VIEW v_ctl_service_destination AS
  SELECT i.code AS catalog_code,
         COALESCE(g.destination_code, (SELECT d.code FROM v_loc_destination d WHERE d.is_default = 1)) AS destination_code
  FROM catalog_item i
  LEFT JOIN v_ctl_service_group sg ON sg.catalog_code = i.code
  LEFT JOIN ctl_group g ON g.code = sg.group_code;

-- Đ2.7: dấu «nhóm thuê xe» công bố cho module khác (trigger của pricing, orders, bất biến R-PRC-4 không đọc thẳng ctl_group). Không xét nhóm đang bật hay tắt
-- (cùng nghĩa so mã 'TXE' cũ).
CREATE VIEW v_ctl_vehicle_rental_group AS
  SELECT code AS group_code FROM ctl_group WHERE is_vehicle_rental = 1;
CREATE VIEW v_ctl_vehicle_rental_service AS
  SELECT sg.catalog_code FROM v_ctl_service_group sg JOIN ctl_group g ON g.code = sg.group_code WHERE g.is_vehicle_rental = 1;

-- Luật X3 (ADR-0057, ADR-0078 mục 4; trigger gốc ở 0090): giữ NGHĨA, đổi cách nhận ra nhóm Thuê xe — đọc dấu qua view thay cho so mã. Hai nhánh như cũ:
-- điều khoản theo nhóm mang dấu, hoặc theo mã dịch vụ đang thuộc nhóm mang dấu.
DROP TRIGGER prc_supply_term_x3;
CREATE TRIGGER prc_supply_term_x3 BEFORE INSERT ON prc_supply_term
WHEN NEW.supplier_party_id IS NOT NULL AND (EXISTS (SELECT 1 FROM v_ctl_vehicle_rental_group v WHERE v.group_code = NEW.group_code)
  OR EXISTS (SELECT 1 FROM v_ctl_vehicle_rental_service s WHERE s.catalog_code = NEW.catalog_code))
BEGIN SELECT RAISE(ABORT, 'prc_transfer_no_supplier: dịch vụ nhóm Thuê xe không ghi nhà cung cấp mua lại (luật X3)'); END;
