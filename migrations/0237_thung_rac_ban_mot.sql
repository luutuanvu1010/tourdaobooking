-- Migration 0237 — Dấu «đã xoá» của năm loại bản ghi, BẢN MỘT của ADR-0267 (Đ1, Đ3, Đ4, Đ6, Đ7; khuôn 0199, 0203): chuyến xe (vc_trip), điểm đến (loc_destination), khu vực
-- địa điểm (loc_zone), nhóm dịch vụ (ctl_group), đặc điểm dịch vụ (ctl_attribute). Kế hoạch docs/superpowers/plans/2026-12-11-phu-not-nut-xoa-ban-mot.md. Số 0237: ngày
-- 2026-12-12 `ls migrations` dừng ở 0236 và không nhánh nào trên máy giữ tệp từ 0237 trở lên. Xây trên lỗ đang hở HC-5.19 (chủ cho phép — docs/quyen-hoan.json).
-- CHỈ THÊM: năm bảng dấu ở module chủ của bản ghi gốc, năm chỉ mục duy nhất một phần, năm view v_*_trash, trigger. Không DROP, không ALTER, không sửa dòng nào, không tạo lại
-- trigger cũ; v_loc_destination, v_loc_zone_label giữ nguyên (lịch sử vẫn có tên — Đ4). Không nới hàng rào nào (ALLOWED_EDGES, VIEW_CHO_TRIGGER_VC, LEGACY_TABLES).
-- «Đã xoá» ⇔ có MỘT dòng MỞ (restored_at NULL) ở bảng dấu. Xoá MỘT bước (Đ3): lô Xoá của máy chủ tự đưa bản ghi về trạng thái nghỉ TRƯỚC câu chèn dấu — riêng chuyến xe
-- máy chủ KHÔNG tự huỷ. Khôi phục chỉ đóng dòng dấu, không tự bật lại gì.
-- Lời báo: «da_xoa: » (router dịch 410); «thung_rac: » của chính bảng dấu; «chua_tat: » của trigger «đã nghỉ mới vào được» (route dịch 409).
-- TÊN TRIGGER. Bảng vc_*: tiền tố vc_, thân CHỈ đọc bảng vc_ (đọc THẲNG vc_trip_trash, không view). Module khác: xoa_dden_ (điểm đến), xoa_kv_ (khu vực), xoa_nhom_ (nhóm dịch
-- vụ), xoa_ddv_ (đặc điểm dịch vụ), thân đọc view dấu. Không CASE trong thân trigger.
--
-- (1) DÒNG DẤU: không xoá; chỉ một lần khôi phục; mọi cột khác không đổi — mười trigger.
-- (2) «ĐÃ NGHỈ MỚI VÀO ĐƯỢC»: chuyến xe ⇒ status IN ('CANCELLED', 'ENDED', 'ENDED_INTERRUPTED'); điểm đến, khu vực, nhóm, đặc điểm ⇒ active = 0. Điểm đến mặc định và khu vực
--     NGOAI_VUNG không tắt được (trigger có sẵn của 0222, 0164) nên không bao giờ vào được.
-- (3) KHOÁ BẢN GHI GỐC khi đang ở dữ liệu đã xoá: mọi câu sửa vc_trip, loc_destination, loc_zone, ctl_group, ctl_attribute; và mọi câu sửa GIÁ TRỊ (ctl_attribute_value) của
--     đặc điểm đã xoá — giá trị ẩn theo đặc điểm cha, bản một chưa có dấu riêng cho giá trị (kế hoạch E-3 phương án (b)).
-- (4) CHẶN GẮN DÒNG CON MỚI vào bản ghi đã xoá (BEFORE INSERT; cột đổi được thì thêm BEFORE UPDATE OF):
--     chuyến xe — vc_trip_cost_line, vc_trip_event (cả related_trip_id), vc_trip_allocation, vc_trip_driver, vc_trip_stop, vc_transfer_request (đi hoặc đến),
--       vc_trip_departure_waiver;
--     điểm đến — loc_location.destination_code (chèn, đổi sang), ctl_group.destination_code (chèn, đổi sang; trigger của catalog đọc v_loc_destination_trash — cạnh catalog →
--       locations tầng SQL có từ 0222);
--     khu vực — không trigger mới: loc_location_zone_dang_bat_ins / _upd (0164) đã chặn gán khu vực đã ngưng, mà khu vực đã xoá luôn đã ngưng và bị khoá sửa;
--     nhóm dịch vụ — ctl_sales_pause, ctl_seasonal_price, ctl_price_policy, ctl_group_ticket_source (catalog); prc_commission_rule, prc_supply_term, prc_sales_block (pricing,
--       đọc v_ctl_group_trash — cạnh pricing → catalog đã khai). ctl_service_group, ctl_attribute_assignment đã bị trigger «nhóm đang tắt» có sẵn chặn;
--     đặc điểm — ctl_attribute_value (thêm giá trị vào đặc điểm đã xoá). ctl_attribute_assignment và prc_sales_block đã bị trigger «đặc điểm đang tắt» có sẵn chặn.
--     KHÔNG trigger («dựa vào máy chủ» — ADR-0267 Đ6, kế hoạch D-3, D-4): orders.destination_code và vc_trip.destination_code trỏ điểm đến đã xoá (trigger vc_* không được đọc
--       view của locations; lệnh lập đơn, tạo chuyến đã từ chối điểm đến tắt) — bài soát dữ liệu cảnh báo phần này.
--
-- KHẢO SÁT CÂU GHI (đọc mã ngày 2026-12-12): mọi câu UPDATE trên năm bảng gốc đều sửa MỘT dòng theo khoá (chuyen-repo.ts — các lệnh chuyến; diem-den-repo.ts, vung-repo.ts,
-- nhom-repo.ts, dac-diem-repo.ts — cửa sửa). Không lô nhiều dòng, không Cron ⇒ khoá mọi câu sửa không làm đổ lô nào của bản ghi khác.

CREATE TABLE vc_trip_trash (
  id             TEXT PRIMARY KEY,
  trip_id        TEXT NOT NULL REFERENCES vc_trip(id),
  deleted_at     TEXT NOT NULL,
  deleted_by     TEXT NOT NULL,
  reason         TEXT CHECK (reason IS NULL OR length(trim(reason)) > 0),
  restored_at    TEXT,
  restored_by    TEXT,
  restore_reason TEXT CHECK (restore_reason IS NULL OR length(trim(restore_reason)) > 0),
  created_at     TEXT NOT NULL,
  created_by     TEXT,
  updated_at     TEXT NOT NULL,
  updated_by     TEXT,
  CHECK ((restored_at IS NULL) = (restored_by IS NULL) AND (restored_at IS NULL) = (restore_reason IS NULL))
);
CREATE UNIQUE INDEX vc_trip_trash_open_uq ON vc_trip_trash(trip_id) WHERE restored_at IS NULL;

CREATE TABLE loc_destination_trash (
  id               TEXT PRIMARY KEY,
  destination_code TEXT NOT NULL REFERENCES loc_destination(code),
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
CREATE UNIQUE INDEX loc_destination_trash_open_uq ON loc_destination_trash(destination_code) WHERE restored_at IS NULL;

CREATE TABLE loc_zone_trash (
  id             TEXT PRIMARY KEY,
  zone_code      TEXT NOT NULL REFERENCES loc_zone(code),
  deleted_at     TEXT NOT NULL,
  deleted_by     TEXT NOT NULL,
  reason         TEXT CHECK (reason IS NULL OR length(trim(reason)) > 0),
  restored_at    TEXT,
  restored_by    TEXT,
  restore_reason TEXT CHECK (restore_reason IS NULL OR length(trim(restore_reason)) > 0),
  created_at     TEXT NOT NULL,
  created_by     TEXT,
  updated_at     TEXT NOT NULL,
  updated_by     TEXT,
  CHECK ((restored_at IS NULL) = (restored_by IS NULL) AND (restored_at IS NULL) = (restore_reason IS NULL))
);
CREATE UNIQUE INDEX loc_zone_trash_open_uq ON loc_zone_trash(zone_code) WHERE restored_at IS NULL;

CREATE TABLE ctl_group_trash (
  id             TEXT PRIMARY KEY,
  group_code     TEXT NOT NULL REFERENCES ctl_group(code),
  deleted_at     TEXT NOT NULL,
  deleted_by     TEXT NOT NULL,
  reason         TEXT CHECK (reason IS NULL OR length(trim(reason)) > 0),
  restored_at    TEXT,
  restored_by    TEXT,
  restore_reason TEXT CHECK (restore_reason IS NULL OR length(trim(restore_reason)) > 0),
  created_at     TEXT NOT NULL,
  created_by     TEXT,
  updated_at     TEXT NOT NULL,
  updated_by     TEXT,
  CHECK ((restored_at IS NULL) = (restored_by IS NULL) AND (restored_at IS NULL) = (restore_reason IS NULL))
);
CREATE UNIQUE INDEX ctl_group_trash_open_uq ON ctl_group_trash(group_code) WHERE restored_at IS NULL;

CREATE TABLE ctl_attribute_trash (
  id             TEXT PRIMARY KEY,
  attribute_code TEXT NOT NULL REFERENCES ctl_attribute(code),
  deleted_at     TEXT NOT NULL,
  deleted_by     TEXT NOT NULL,
  reason         TEXT CHECK (reason IS NULL OR length(trim(reason)) > 0),
  restored_at    TEXT,
  restored_by    TEXT,
  restore_reason TEXT CHECK (restore_reason IS NULL OR length(trim(restore_reason)) > 0),
  created_at     TEXT NOT NULL,
  created_by     TEXT,
  updated_at     TEXT NOT NULL,
  updated_by     TEXT,
  CHECK ((restored_at IS NULL) = (restored_by IS NULL) AND (restored_at IS NULL) = (restore_reason IS NULL))
);
CREATE UNIQUE INDEX ctl_attribute_trash_open_uq ON ctl_attribute_trash(attribute_code) WHERE restored_at IS NULL;

-- View công bố: bản ghi đang ở dữ liệu đã xoá (chỉ khoá + mốc xoá; không người xoá, không lý do).
CREATE VIEW v_vc_trip_trash AS
  SELECT trip_id, deleted_at FROM vc_trip_trash WHERE restored_at IS NULL;
CREATE VIEW v_loc_destination_trash AS
  SELECT destination_code, deleted_at FROM loc_destination_trash WHERE restored_at IS NULL;
CREATE VIEW v_loc_zone_trash AS
  SELECT zone_code, deleted_at FROM loc_zone_trash WHERE restored_at IS NULL;
CREATE VIEW v_ctl_group_trash AS
  SELECT group_code, deleted_at FROM ctl_group_trash WHERE restored_at IS NULL;
CREATE VIEW v_ctl_attribute_trash AS
  SELECT attribute_code, deleted_at FROM ctl_attribute_trash WHERE restored_at IS NULL;

-- (1) DÒNG DẤU của năm bảng: không xoá; chỉ một lần khôi phục, mọi cột khác không đổi.
CREATE TRIGGER vc_trip_trash_no_delete BEFORE DELETE ON vc_trip_trash
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng dấu đã xoá, lịch sử xoá và khôi phục được giữ mãi'); END;

CREATE TRIGGER vc_trip_trash_restore_once BEFORE UPDATE ON vc_trip_trash
WHEN OLD.restored_at IS NOT NULL
  OR NEW.restored_at IS NULL OR NEW.restored_by IS NULL OR NEW.restore_reason IS NULL
  OR NEW.id IS NOT OLD.id OR NEW.trip_id IS NOT OLD.trip_id OR NEW.deleted_at IS NOT OLD.deleted_at OR NEW.deleted_by IS NOT OLD.deleted_by
  OR NEW.reason IS NOT OLD.reason OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
BEGIN SELECT RAISE(ABORT, 'thung_rac: dòng dấu đã xoá chỉ khôi phục được một lần, các cột khác không đổi'); END;

CREATE TRIGGER xoa_dden_trash_no_delete BEFORE DELETE ON loc_destination_trash
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng dấu đã xoá, lịch sử xoá và khôi phục được giữ mãi'); END;

CREATE TRIGGER xoa_dden_trash_restore_once BEFORE UPDATE ON loc_destination_trash
WHEN OLD.restored_at IS NOT NULL
  OR NEW.restored_at IS NULL OR NEW.restored_by IS NULL OR NEW.restore_reason IS NULL
  OR NEW.id IS NOT OLD.id OR NEW.destination_code IS NOT OLD.destination_code OR NEW.deleted_at IS NOT OLD.deleted_at OR NEW.deleted_by IS NOT OLD.deleted_by
  OR NEW.reason IS NOT OLD.reason OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
BEGIN SELECT RAISE(ABORT, 'thung_rac: dòng dấu đã xoá chỉ khôi phục được một lần, các cột khác không đổi'); END;

CREATE TRIGGER xoa_kv_trash_no_delete BEFORE DELETE ON loc_zone_trash
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng dấu đã xoá, lịch sử xoá và khôi phục được giữ mãi'); END;

CREATE TRIGGER xoa_kv_trash_restore_once BEFORE UPDATE ON loc_zone_trash
WHEN OLD.restored_at IS NOT NULL
  OR NEW.restored_at IS NULL OR NEW.restored_by IS NULL OR NEW.restore_reason IS NULL
  OR NEW.id IS NOT OLD.id OR NEW.zone_code IS NOT OLD.zone_code OR NEW.deleted_at IS NOT OLD.deleted_at OR NEW.deleted_by IS NOT OLD.deleted_by
  OR NEW.reason IS NOT OLD.reason OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
BEGIN SELECT RAISE(ABORT, 'thung_rac: dòng dấu đã xoá chỉ khôi phục được một lần, các cột khác không đổi'); END;

CREATE TRIGGER xoa_nhom_trash_no_delete BEFORE DELETE ON ctl_group_trash
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng dấu đã xoá, lịch sử xoá và khôi phục được giữ mãi'); END;

CREATE TRIGGER xoa_nhom_trash_restore_once BEFORE UPDATE ON ctl_group_trash
WHEN OLD.restored_at IS NOT NULL
  OR NEW.restored_at IS NULL OR NEW.restored_by IS NULL OR NEW.restore_reason IS NULL
  OR NEW.id IS NOT OLD.id OR NEW.group_code IS NOT OLD.group_code OR NEW.deleted_at IS NOT OLD.deleted_at OR NEW.deleted_by IS NOT OLD.deleted_by
  OR NEW.reason IS NOT OLD.reason OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
BEGIN SELECT RAISE(ABORT, 'thung_rac: dòng dấu đã xoá chỉ khôi phục được một lần, các cột khác không đổi'); END;

CREATE TRIGGER xoa_ddv_trash_no_delete BEFORE DELETE ON ctl_attribute_trash
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng dấu đã xoá, lịch sử xoá và khôi phục được giữ mãi'); END;

CREATE TRIGGER xoa_ddv_trash_restore_once BEFORE UPDATE ON ctl_attribute_trash
WHEN OLD.restored_at IS NOT NULL
  OR NEW.restored_at IS NULL OR NEW.restored_by IS NULL OR NEW.restore_reason IS NULL
  OR NEW.id IS NOT OLD.id OR NEW.attribute_code IS NOT OLD.attribute_code OR NEW.deleted_at IS NOT OLD.deleted_at OR NEW.deleted_by IS NOT OLD.deleted_by
  OR NEW.reason IS NOT OLD.reason OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
BEGIN SELECT RAISE(ABORT, 'thung_rac: dòng dấu đã xoá chỉ khôi phục được một lần, các cột khác không đổi'); END;

-- ==== CHUYẾN XE (van-chuyen) ==============================================================================================================================
-- (2) Chuyến chỉ vào được khi đã huỷ hoặc đã kết thúc (máy chủ không tự huỷ — ADR-0267 Đ3).
CREATE TRIGGER vc_trip_trash_chua_tat BEFORE INSERT ON vc_trip_trash
WHEN NEW.restored_at IS NULL AND NOT EXISTS (SELECT 1 FROM vc_trip c WHERE c.id = NEW.trip_id AND c.status IN ('CANCELLED', 'ENDED', 'ENDED_INTERRUPTED'))
BEGIN SELECT RAISE(ABORT, 'chua_tat: chuyến xe chưa huỷ và chưa kết thúc — phải huỷ chuyến trước khi xoá'); END;

-- (3) Khoá chuyến đã xoá: mọi câu sửa.
CREATE TRIGGER vc_trip_khong_sua_da_xoa BEFORE UPDATE ON vc_trip
WHEN EXISTS (SELECT 1 FROM vc_trip_trash t WHERE t.restored_at IS NULL AND t.trip_id IN (OLD.id, NEW.id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- (4) Không gắn dòng con mới vào chuyến đã xoá.
CREATE TRIGGER vc_trip_cost_line_khong_ghi_chuyen_da_xoa BEFORE INSERT ON vc_trip_cost_line
WHEN EXISTS (SELECT 1 FROM vc_trip_trash t WHERE t.restored_at IS NULL AND t.trip_id = NEW.trip_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER vc_trip_event_khong_ghi_chuyen_da_xoa BEFORE INSERT ON vc_trip_event
WHEN EXISTS (SELECT 1 FROM vc_trip_trash t WHERE t.restored_at IS NULL AND (t.trip_id = NEW.trip_id OR t.trip_id = NEW.related_trip_id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER vc_trip_allocation_khong_ghi_chuyen_da_xoa BEFORE INSERT ON vc_trip_allocation
WHEN EXISTS (SELECT 1 FROM vc_trip_trash t WHERE t.restored_at IS NULL AND t.trip_id = NEW.trip_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER vc_trip_driver_khong_ghi_chuyen_da_xoa BEFORE INSERT ON vc_trip_driver
WHEN EXISTS (SELECT 1 FROM vc_trip_trash t WHERE t.restored_at IS NULL AND t.trip_id = NEW.trip_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER vc_trip_stop_khong_ghi_chuyen_da_xoa BEFORE INSERT ON vc_trip_stop
WHEN EXISTS (SELECT 1 FROM vc_trip_trash t WHERE t.restored_at IS NULL AND t.trip_id = NEW.trip_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER vc_transfer_request_khong_ghi_chuyen_da_xoa BEFORE INSERT ON vc_transfer_request
WHEN EXISTS (SELECT 1 FROM vc_trip_trash t WHERE t.restored_at IS NULL AND t.trip_id IN (NEW.from_trip_id, NEW.to_trip_id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER vc_trip_departure_waiver_khong_ghi_chuyen_da_xoa BEFORE INSERT ON vc_trip_departure_waiver
WHEN EXISTS (SELECT 1 FROM vc_trip_trash t WHERE t.restored_at IS NULL AND t.trip_id = NEW.trip_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- ==== ĐIỂM ĐẾN (locations; dòng con ở locations, catalog) ===================================================================================================
CREATE TRIGGER xoa_dden_trash_chua_tat BEFORE INSERT ON loc_destination_trash
WHEN NEW.restored_at IS NULL AND NOT EXISTS (SELECT 1 FROM loc_destination d WHERE d.code = NEW.destination_code AND d.active = 0)
BEGIN SELECT RAISE(ABORT, 'chua_tat: điểm đến đang bật — phải tắt trước khi xoá'); END;

CREATE TRIGGER xoa_dden_sua_loc_destination BEFORE UPDATE ON loc_destination
WHEN EXISTS (SELECT 1 FROM v_loc_destination_trash t WHERE t.destination_code IN (OLD.code, NEW.code))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER xoa_dden_loc_location BEFORE INSERT ON loc_location
WHEN EXISTS (SELECT 1 FROM v_loc_destination_trash t WHERE t.destination_code = NEW.destination_code)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER xoa_dden_sua_loc_location BEFORE UPDATE OF destination_code ON loc_location
WHEN NEW.destination_code IS NOT OLD.destination_code AND EXISTS (SELECT 1 FROM v_loc_destination_trash t WHERE t.destination_code = NEW.destination_code)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER xoa_dden_ctl_group BEFORE INSERT ON ctl_group
WHEN EXISTS (SELECT 1 FROM v_loc_destination_trash t WHERE t.destination_code = NEW.destination_code)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER xoa_dden_sua_ctl_group BEFORE UPDATE OF destination_code ON ctl_group
WHEN NEW.destination_code IS NOT OLD.destination_code AND EXISTS (SELECT 1 FROM v_loc_destination_trash t WHERE t.destination_code = NEW.destination_code)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- ==== KHU VỰC ĐỊA ĐIỂM (locations) ==========================================================================================================================
CREATE TRIGGER xoa_kv_trash_chua_tat BEFORE INSERT ON loc_zone_trash
WHEN NEW.restored_at IS NULL AND NOT EXISTS (SELECT 1 FROM loc_zone z WHERE z.code = NEW.zone_code AND z.active = 0)
BEGIN SELECT RAISE(ABORT, 'chua_tat: khu vực đang dùng — phải ngưng trước khi xoá'); END;

CREATE TRIGGER xoa_kv_sua_loc_zone BEFORE UPDATE ON loc_zone
WHEN EXISTS (SELECT 1 FROM v_loc_zone_trash t WHERE t.zone_code IN (OLD.code, NEW.code))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- ==== NHÓM DỊCH VỤ (catalog; dòng con ở catalog, pricing) ===================================================================================================
CREATE TRIGGER xoa_nhom_trash_chua_tat BEFORE INSERT ON ctl_group_trash
WHEN NEW.restored_at IS NULL AND NOT EXISTS (SELECT 1 FROM ctl_group g WHERE g.code = NEW.group_code AND g.active = 0)
BEGIN SELECT RAISE(ABORT, 'chua_tat: nhóm dịch vụ đang bật — phải tắt trước khi xoá'); END;

CREATE TRIGGER xoa_nhom_sua_ctl_group BEFORE UPDATE ON ctl_group
WHEN EXISTS (SELECT 1 FROM v_ctl_group_trash t WHERE t.group_code IN (OLD.code, NEW.code))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER xoa_nhom_ctl_sales_pause BEFORE INSERT ON ctl_sales_pause
WHEN EXISTS (SELECT 1 FROM v_ctl_group_trash t WHERE t.group_code = NEW.group_code)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER xoa_nhom_ctl_seasonal_price BEFORE INSERT ON ctl_seasonal_price
WHEN EXISTS (SELECT 1 FROM v_ctl_group_trash t WHERE t.group_code = NEW.group_code)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER xoa_nhom_ctl_price_policy BEFORE INSERT ON ctl_price_policy
WHEN EXISTS (SELECT 1 FROM v_ctl_group_trash t WHERE t.group_code = NEW.group_code)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER xoa_nhom_ctl_group_ticket_source BEFORE INSERT ON ctl_group_ticket_source
WHEN EXISTS (SELECT 1 FROM v_ctl_group_trash t WHERE t.group_code = NEW.group_code)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER xoa_nhom_prc_commission_rule BEFORE INSERT ON prc_commission_rule
WHEN EXISTS (SELECT 1 FROM v_ctl_group_trash t WHERE t.group_code = NEW.group_code)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER xoa_nhom_prc_supply_term BEFORE INSERT ON prc_supply_term
WHEN EXISTS (SELECT 1 FROM v_ctl_group_trash t WHERE t.group_code = NEW.group_code)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER xoa_nhom_prc_sales_block BEFORE INSERT ON prc_sales_block
WHEN EXISTS (SELECT 1 FROM v_ctl_group_trash t WHERE t.group_code = NEW.group_code)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- ==== ĐẶC ĐIỂM DỊCH VỤ (catalog) ============================================================================================================================
CREATE TRIGGER xoa_ddv_trash_chua_tat BEFORE INSERT ON ctl_attribute_trash
WHEN NEW.restored_at IS NULL AND NOT EXISTS (SELECT 1 FROM ctl_attribute a WHERE a.code = NEW.attribute_code AND a.active = 0)
BEGIN SELECT RAISE(ABORT, 'chua_tat: đặc điểm dịch vụ đang dùng — phải tắt trước khi xoá'); END;

CREATE TRIGGER xoa_ddv_sua_ctl_attribute BEFORE UPDATE ON ctl_attribute
WHEN EXISTS (SELECT 1 FROM v_ctl_attribute_trash t WHERE t.attribute_code IN (OLD.code, NEW.code))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- Giá trị ẩn theo đặc điểm cha: không sửa, không thêm giá trị của đặc điểm đã xoá.
CREATE TRIGGER xoa_ddv_sua_ctl_attribute_value BEFORE UPDATE ON ctl_attribute_value
WHEN EXISTS (SELECT 1 FROM v_ctl_attribute_trash t WHERE t.attribute_code IN (OLD.attribute_code, NEW.attribute_code))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER xoa_ddv_ctl_attribute_value BEFORE INSERT ON ctl_attribute_value
WHEN EXISTS (SELECT 1 FROM v_ctl_attribute_trash t WHERE t.attribute_code = NEW.attribute_code)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
