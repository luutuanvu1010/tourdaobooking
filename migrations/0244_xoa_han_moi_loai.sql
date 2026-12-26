-- Migration 0244 — «Xoá hẳn» mọi loại trong «Dữ liệu đã xoá» (ADR-0291; Hiến pháp v6.0.0 N5 phần Ranh giới, Hiến chương v4.0.0 5.5 ở kho luật gốc). Nối tiếp 0243 (đơn).
-- DỰNG BẰNG MÁY: scripts/xoa-han/sinh.mjs từ scripts/xoa-han/khai.mjs. Trước khi gộp: soát số migration với main; main đã đổi trigger nào ở phần (4) thì dựng lại.
--
-- (1) VÉ `aud_purge_ticket` (loại, mã): chèn ở đầu lô, rút ở cuối cùng lô; không cấp cho bản ghi đã có dòng sổ xoá, không rút khi chưa ghi sổ. Ngoài lô không bao giờ còn vé (R-XH-1).
--     Bảng đặt ở module nhật ký (audit) vì mọi module đều đã được phép đọc view của nó; điều kiện «đang ở dữ liệu đã xoá» vì vậy nằm ở trigger của từng bảng gốc (`*_xoa_han_can_ve`).
-- (2) SỔ XOÁ `aud_purge_log`: chỉ thêm; loại, mã, ai, lúc nào, lý do, số dòng theo bảng. Không tên, không số tiền.
-- (3) `purged_at` ở 16 bảng gốc: dòng ở lại chỉ còn mã và giá trị giữ chỗ; dấu «đã xoá» vẫn mở nên mọi đường đọc tiếp tục lọc. `aud_purge_file`: hàng chờ gỡ tệp khỏi kho.
-- (4) 167 trigger dựng lại NGUYÊN VĂN, chỉ thêm vế «trừ khi có vé» (bài src/migrations-xoa-han-moi-loai.test.ts). `audit_log` KHÔNG nhường.

CREATE TABLE aud_purge_ticket (
  kind TEXT NOT NULL,
  code TEXT NOT NULL,
  created_at TEXT NOT NULL,
  created_by TEXT,
  updated_at TEXT NOT NULL,
  updated_by TEXT,
  PRIMARY KEY (kind, code)
);
CREATE TABLE aud_purge_log (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (length(trim(kind)) > 0),
  code TEXT NOT NULL CHECK (length(trim(code)) > 0),
  purged_at TEXT NOT NULL,
  purged_by TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
  had_money INTEGER NOT NULL CHECK (had_money IN (0, 1)),
  document_confirmed INTEGER NOT NULL CHECK (document_confirmed IN (0, 1)),
  row_counts TEXT NOT NULL CHECK (json_valid(row_counts) AND json_type(row_counts) = 'object'),
  created_at TEXT NOT NULL,
  created_by TEXT,
  updated_at TEXT NOT NULL,
  updated_by TEXT,
  UNIQUE (kind, code),
  CHECK (had_money = 0 OR document_confirmed = 1)
);
CREATE TABLE aud_purge_file (
  id TEXT PRIMARY KEY,
  bucket TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  r2_deleted_at TEXT,
  created_at TEXT NOT NULL,
  created_by TEXT,
  updated_at TEXT NOT NULL,
  updated_by TEXT,
  UNIQUE (bucket, storage_key)
);
CREATE VIEW v_aud_purge_ticket AS SELECT kind, code FROM aud_purge_ticket;
-- Tài khoản của người đang có vé «Xoá hẳn» hồ sơ: câu xoá của các module giữ dữ liệu theo tài khoản đọc view này.
CREATE VIEW v_stf_purge_account AS SELECT s.id AS staff_id FROM staff s JOIN v_aud_purge_ticket ve ON ve.kind = 'ho_so' AND ve.code = s.party_id;

CREATE TRIGGER aud_purge_ticket_once BEFORE INSERT ON aud_purge_ticket WHEN EXISTS (SELECT 1 FROM aud_purge_log l WHERE l.kind = NEW.kind AND l.code = NEW.code)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: bản ghi đã xoá hẳn'); END;
CREATE TRIGGER aud_purge_ticket_no_update BEFORE UPDATE ON aud_purge_ticket BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: vé xoá không sửa'); END;
CREATE TRIGGER aud_purge_ticket_close_when_done BEFORE DELETE ON aud_purge_ticket WHEN NOT EXISTS (SELECT 1 FROM aud_purge_log l WHERE l.kind = OLD.kind AND l.code = OLD.code)
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: chưa ghi sổ xoá'); END;
CREATE TRIGGER aud_purge_log_needs_ticket BEFORE INSERT ON aud_purge_log WHEN NOT EXISTS (SELECT 1 FROM aud_purge_ticket t WHERE t.kind = NEW.kind AND t.code = NEW.code)
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: sổ xoá chỉ ghi trong lô xoá hẳn'); END;
CREATE TRIGGER aud_purge_log_no_update BEFORE UPDATE ON aud_purge_log BEGIN SELECT RAISE(ABORT, 'purge_log_append_only: sổ xoá không sửa được'); END;
CREATE TRIGGER aud_purge_log_no_delete BEFORE DELETE ON aud_purge_log BEGIN SELECT RAISE(ABORT, 'purge_log_append_only: sổ xoá không xoá được'); END;
CREATE TRIGGER aud_purge_file_one_way BEFORE UPDATE ON aud_purge_file
WHEN NEW.id IS NOT OLD.id OR NEW.bucket IS NOT OLD.bucket OR NEW.storage_key IS NOT OLD.storage_key OR OLD.r2_deleted_at IS NOT NULL OR NEW.r2_deleted_at IS NULL
BEGIN SELECT RAISE(ABORT, 'purge_file_one_way: hàng chờ gỡ tệp chỉ đóng dấu đã gỡ một lần'); END;
CREATE TRIGGER aud_purge_file_no_delete BEFORE DELETE ON aud_purge_file BEGIN SELECT RAISE(ABORT, 'purge_file_no_delete: hàng chờ gỡ tệp không xoá dòng'); END;

ALTER TABLE catalog_item ADD COLUMN purged_at TEXT;
ALTER TABLE ctl_group ADD COLUMN purged_at TEXT;
ALTER TABLE ctl_attribute ADD COLUMN purged_at TEXT;
ALTER TABLE prc_commission_rule ADD COLUMN purged_at TEXT;
ALTER TABLE prc_rate_tier ADD COLUMN purged_at TEXT;
ALTER TABLE pty_role_type ADD COLUMN purged_at TEXT;
ALTER TABLE pty_party ADD COLUMN purged_at TEXT;
ALTER TABLE pty_person_document ADD COLUMN purged_at TEXT;
ALTER TABLE pty_organization_document ADD COLUMN purged_at TEXT;
ALTER TABLE dk_registration ADD COLUMN purged_at TEXT;
ALTER TABLE vc_vehicle ADD COLUMN purged_at TEXT;
ALTER TABLE vc_vehicle_document ADD COLUMN purged_at TEXT;
ALTER TABLE loc_location ADD COLUMN purged_at TEXT;
ALTER TABLE loc_zone ADD COLUMN purged_at TEXT;
ALTER TABLE loc_destination ADD COLUMN purged_at TEXT;
ALTER TABLE vc_trip ADD COLUMN purged_at TEXT;
ALTER TABLE staff ADD COLUMN purged_at TEXT;

DROP TRIGGER ntf_ack_frozen_delete;
CREATE TRIGGER ntf_ack_frozen_delete BEFORE DELETE ON ntf_ack
WHEN NOT EXISTS (SELECT 1 FROM ntf_ack WHERE rowid = OLD.rowid AND ((staff_id IN (SELECT a.staff_id FROM v_stf_purge_account a))))
BEGIN SELECT RAISE(ABORT, 'append_only: xác nhận đã hiểu không xoá được'); END;
DROP TRIGGER pty_person_document_no_delete;
CREATE TRIGGER pty_person_document_no_delete BEFORE DELETE ON pty_person_document
WHEN NOT EXISTS (SELECT 1 FROM pty_person_document WHERE rowid = OLD.rowid AND ((purged_at IS NULL AND party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
BEGIN SELECT RAISE(ABORT, 'person_document_no_delete: giấy tờ không xoá — nhập nhầm thì huỷ dòng'); END;
DROP TRIGGER pty_person_document_identity;
CREATE TRIGGER pty_person_document_identity BEFORE UPDATE ON pty_person_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_nguoi' AND ve.code = OLD.id)
  AND (NEW.id IS NOT OLD.id OR NEW.party_id IS NOT OLD.party_id OR NEW.document_type_code IS NOT OLD.document_type_code
  OR NEW.previous_id IS NOT OLD.previous_id OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by)
BEGIN SELECT RAISE(ABORT, 'person_document_identity: không đổi người, loại, dòng trước, mốc tạo'); END;
DROP TRIGGER pty_person_document_cccd_one_person_upd;
CREATE TRIGGER pty_person_document_cccd_one_person_upd BEFORE UPDATE OF number_key ON pty_person_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_nguoi' AND ve.code = OLD.id)
  AND (NEW.document_type_code = 'CCCD' AND NEW.voided_at IS NULL AND EXISTS (
  SELECT 1 FROM pty_person_document o
  WHERE o.id <> NEW.id AND o.document_type_code = 'CCCD' AND o.number_key = NEW.number_key AND o.party_id <> NEW.party_id AND o.voided_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'person_document_cccd_other_person: số CCCD này đã thuộc một hồ sơ khác'); END;
DROP TRIGGER vc_vehicle_document_no_delete;
CREATE TRIGGER vc_vehicle_document_no_delete BEFORE DELETE ON vc_vehicle_document
WHEN NOT EXISTS (SELECT 1 FROM vc_vehicle_document WHERE rowid = OLD.rowid AND ((purged_at IS NULL AND vehicle_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'xe'))))
BEGIN SELECT RAISE(ABORT, 'vehicle_document_no_delete: giấy tờ xe không xoá — nhập nhầm thì huỷ dòng'); END;
DROP TRIGGER vc_vehicle_document_superseded;
CREATE TRIGGER vc_vehicle_document_superseded BEFORE UPDATE ON vc_vehicle_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_xe' AND ve.code = OLD.id)
  AND (EXISTS (SELECT 1 FROM vc_vehicle_document n WHERE n.previous_id = OLD.id AND n.voided_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'vehicle_document_superseded: giấy tờ đã có dòng gia hạn — không sửa đè'); END;
DROP TRIGGER vc_vehicle_document_voided;
CREATE TRIGGER vc_vehicle_document_voided BEFORE UPDATE ON vc_vehicle_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_xe' AND ve.code = OLD.id)
  AND (OLD.voided_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'vehicle_document_voided: dòng đã huỷ — không sửa'); END;
DROP TRIGGER vc_vehicle_document_identity;
CREATE TRIGGER vc_vehicle_document_identity BEFORE UPDATE ON vc_vehicle_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_xe' AND ve.code = OLD.id)
  AND (NEW.id IS NOT OLD.id OR NEW.vehicle_id IS NOT OLD.vehicle_id OR NEW.document_type_code IS NOT OLD.document_type_code
  OR NEW.previous_id IS NOT OLD.previous_id OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by)
BEGIN SELECT RAISE(ABORT, 'vehicle_document_identity: không đổi xe, loại, dòng trước, mốc tạo'); END;
DROP TRIGGER vc_vehicle_owner_upd;
CREATE TRIGGER vc_vehicle_owner_upd BEFORE UPDATE OF owner_party_id ON vc_vehicle
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'xe' AND ve.code = OLD.id)
  AND (NEW.owner_party_id IS NOT OLD.owner_party_id
  AND NEW.owner_party_id NOT IN (SELECT party_id FROM v_pty_owner_company UNION SELECT party_id FROM v_pty_carrier))
BEGIN SELECT RAISE(ABORT, 'vehicle_owner_not_allowed: chủ xe phải là công ty chủ hoặc nhà xe đối tác đang hợp tác'); END;
DROP TRIGGER vc_trip_driver_no_delete;
CREATE TRIGGER vc_trip_driver_no_delete BEFORE DELETE ON vc_trip_driver
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_driver WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
BEGIN SELECT RAISE(ABORT, 'lc04_no_delete: dòng tài xế không xoá — đóng dòng'); END;
DROP TRIGGER vc_trip_stop_no_delete;
CREATE TRIGGER vc_trip_stop_no_delete BEFORE DELETE ON vc_trip_stop
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_stop WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
BEGIN SELECT RAISE(ABORT, 'lc04_no_delete: điểm dừng không xoá — bỏ qua điểm'); END;
DROP TRIGGER vc_trip_event_no_delete;
CREATE TRIGGER vc_trip_event_no_delete BEFORE DELETE ON vc_trip_event
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_event WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
BEGIN SELECT RAISE(ABORT, 'vc_trip_append_only: sự kiện chuyến không xoá'); END;
DROP TRIGGER vc_trip_departure_check_no_delete;
CREATE TRIGGER vc_trip_departure_check_no_delete BEFORE DELETE ON vc_trip_departure_check
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_departure_check WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
BEGIN SELECT RAISE(ABORT, 'vc_trip_append_only: bản chụp điều kiện xuất bến không xoá'); END;
DROP TRIGGER vc_trip_departure_check_item_no_delete;
CREATE TRIGGER vc_trip_departure_check_item_no_delete BEFORE DELETE ON vc_trip_departure_check_item
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_departure_check_item WHERE rowid = OLD.rowid AND ((check_id IN (SELECT id FROM vc_trip_departure_check WHERE trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe')))))
BEGIN SELECT RAISE(ABORT, 'vc_trip_append_only: dòng con bản chụp không xoá'); END;
DROP TRIGGER vc_trip_vehicle_capacity;
CREATE TRIGGER vc_trip_vehicle_capacity BEFORE UPDATE OF vehicle_id ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.vehicle_id IS NOT OLD.vehicle_id
  AND (SELECT count(*) FROM vc_trip_allocation a WHERE a.trip_id = NEW.id AND a.valid_to_at IS NULL AND a.status IN ('WAITING', 'BOARDED'))
    > (SELECT passenger_capacity FROM vc_vehicle WHERE id = NEW.vehicle_id))
BEGIN SELECT RAISE(ABORT, 'lc02_capacity: xe mới ít chỗ hơn số người đã xếp'); END;
DROP TRIGGER vc_vehicle_trip_capacity;
CREATE TRIGGER vc_vehicle_trip_capacity BEFORE UPDATE OF passenger_capacity ON vc_vehicle
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'xe' AND ve.code = OLD.id)
  AND (NEW.passenger_capacity < OLD.passenger_capacity
  AND EXISTS (SELECT 1 FROM vc_trip t WHERE t.vehicle_id = NEW.id AND t.status IN ('PLANNED', 'RUNNING')
    AND (SELECT count(*) FROM vc_trip_allocation a WHERE a.trip_id = t.id AND a.valid_to_at IS NULL AND a.status IN ('WAITING', 'BOARDED')) > NEW.passenger_capacity))
BEGIN SELECT RAISE(ABORT, 'lc02_capacity: xe còn chuyến chưa kết thúc chở nhiều người hơn số chỗ mới'); END;
DROP TRIGGER vc_vehicle_trip_retire;
CREATE TRIGGER vc_vehicle_trip_retire BEFORE UPDATE OF status ON vc_vehicle
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'xe' AND ve.code = OLD.id)
  AND (NEW.status = 'retired' AND OLD.status <> 'retired'
  AND EXISTS (SELECT 1 FROM vc_trip t WHERE t.vehicle_id = NEW.id AND t.status IN ('PLANNED', 'RUNNING')))
BEGIN SELECT RAISE(ABORT, 'lc02_capacity: xe còn chuyến chưa kết thúc — không ngừng dùng được'); END;
DROP TRIGGER vc_trip_overlap_upd;
CREATE TRIGGER vc_trip_overlap_upd BEFORE UPDATE OF planned_start_ms, planned_end_ms, vehicle_id ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.status <> 'CANCELLED'
  AND (NEW.planned_start_ms IS NOT OLD.planned_start_ms OR NEW.planned_end_ms IS NOT OLD.planned_end_ms OR NEW.vehicle_id IS NOT OLD.vehicle_id)
  AND (EXISTS (
        SELECT 1 FROM vc_trip o
         WHERE o.id <> NEW.id AND o.vehicle_id = NEW.vehicle_id AND o.status <> 'CANCELLED'
           AND o.planned_start_ms < NEW.planned_end_ms AND NEW.planned_start_ms < COALESCE(o.ended_ms, o.planned_end_ms))
    OR EXISTS (
        SELECT 1 FROM vc_trip_driver d
          JOIN vc_trip_driver d2 ON d2.driver_party_id = d.driver_party_id AND d2.valid_to_at IS NULL AND d2.trip_id <> NEW.id
          JOIN vc_trip o ON o.id = d2.trip_id
         WHERE d.trip_id = NEW.id AND d.valid_to_at IS NULL AND o.status <> 'CANCELLED'
           AND o.planned_start_ms < NEW.planned_end_ms AND NEW.planned_start_ms < COALESCE(o.ended_ms, o.planned_end_ms))))
BEGIN SELECT RAISE(ABORT, 'lc03_overlap: xe hoặc tài xế đã có chuyến trùng giờ'); END;
DROP TRIGGER vc_trip_driver_one_running;
CREATE TRIGGER vc_trip_driver_one_running BEFORE UPDATE OF status ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.status = 'RUNNING' AND OLD.status <> 'RUNNING' AND EXISTS (
  SELECT 1 FROM vc_trip_driver d
    JOIN vc_trip_driver d2 ON d2.driver_party_id = d.driver_party_id AND d2.valid_to_at IS NULL AND d2.trip_id <> NEW.id
    JOIN vc_trip o ON o.id = d2.trip_id AND o.status = 'RUNNING'
   WHERE d.trip_id = NEW.id AND d.valid_to_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'lc03_overlap: tài xế đang chạy chuyến khác'); END;
DROP TRIGGER vc_trip_running_requires_check;
CREATE TRIGGER vc_trip_running_requires_check BEFORE UPDATE OF status ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.status = 'RUNNING' AND OLD.status = 'PLANNED' AND NOT EXISTS (
  SELECT 1 FROM vc_trip_departure_check c WHERE c.trip_id = NEW.id AND c.ket_qua = 'DAT' AND c.cmd_id = NEW.last_cmd_id))
BEGIN SELECT RAISE(ABORT, 'lc05_departure_check: chưa có kết quả kiểm điều kiện xuất bến đạt của lệnh này'); END;
DROP TRIGGER vc_trip_departed_after_plan;
CREATE TRIGGER vc_trip_departed_after_plan BEFORE UPDATE OF status ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.status = 'RUNNING' AND OLD.status = 'PLANNED'
  AND NEW.departed_at < (SELECT max(e.created_at) FROM vc_trip_event e WHERE (e.trip_id = NEW.id OR e.related_trip_id = NEW.id) AND e.id <> NEW.last_cmd_id))
BEGIN SELECT RAISE(ABORT, 'vk1a_departed_before_plan: giờ xuất bến sớm hơn lần sửa kế hoạch cuối của chuyến'); END;
DROP TRIGGER vc_trip_final_frozen;
CREATE TRIGGER vc_trip_final_frozen BEFORE UPDATE ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (OLD.status IN ('ENDED', 'ENDED_INTERRUPTED', 'CANCELLED'))
BEGIN SELECT RAISE(ABORT, 'lc06_final: chuyến đã kết thúc hoặc huỷ — không sửa'); END;
DROP TRIGGER vc_vehicle_trip_owner_upd;
CREATE TRIGGER vc_vehicle_trip_owner_upd BEFORE UPDATE OF owner_party_id ON vc_vehicle
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'xe' AND ve.code = OLD.id)
  AND (NEW.owner_party_id IS NOT OLD.owner_party_id
  AND EXISTS (SELECT 1 FROM vc_trip t WHERE t.vehicle_id = NEW.id AND t.status IN ('PLANNED', 'RUNNING')))
BEGIN SELECT RAISE(ABORT, 'lc13_owner: xe còn chuyến chưa kết thúc — không đổi chủ xe'); END;
DROP TRIGGER vc_trip_running_locked_vehicle;
CREATE TRIGGER vc_trip_running_locked_vehicle BEFORE UPDATE OF vehicle_id ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (OLD.status = 'RUNNING' AND NEW.vehicle_id IS NOT OLD.vehicle_id)
BEGIN SELECT RAISE(ABORT, 'lc15_running: xe đang chạy — không đổi xe'); END;
DROP TRIGGER vc_trip_end_requires_settled;
CREATE TRIGGER vc_trip_end_requires_settled BEFORE UPDATE OF status ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.status IN ('ENDED', 'ENDED_INTERRUPTED') AND OLD.status = 'RUNNING' AND (
  EXISTS (SELECT 1 FROM vc_trip_allocation a WHERE a.trip_id = NEW.id AND a.valid_to_at IS NULL AND a.status IN ('WAITING', 'BOARDED'))
  OR EXISTS (SELECT 1 FROM vc_trip_stop s WHERE s.trip_id = NEW.id AND s.status IN ('PENDING', 'ARRIVED'))))
BEGIN SELECT RAISE(ABORT, 'lc16_unsettled: còn khách hoặc điểm chưa xong'); END;
DROP TRIGGER tl_luot_hoi_no_delete;
CREATE TRIGGER tl_luot_hoi_no_delete BEFORE DELETE ON tl_luot_hoi
WHEN NOT EXISTS (SELECT 1 FROM tl_luot_hoi WHERE rowid = OLD.rowid AND ((staff_id IN (SELECT a.staff_id FROM v_stf_purge_account a))))
BEGIN SELECT RAISE(ABORT, 'tl_append_only: lượt hỏi trợ lý không xoá'); END;
DROP TRIGGER tl_hoi_dap_no_delete;
CREATE TRIGGER tl_hoi_dap_no_delete BEFORE DELETE ON tl_hoi_dap
WHEN NOT EXISTS (SELECT 1 FROM tl_hoi_dap WHERE rowid = OLD.rowid AND ((staff_id IN (SELECT a.staff_id FROM v_stf_purge_account a))))
BEGIN SELECT RAISE(ABORT, 'tl_append_only: lịch sử hỏi đáp không xoá'); END;
DROP TRIGGER ctl_service_group_no_delete;
CREATE TRIGGER ctl_service_group_no_delete BEFORE DELETE ON ctl_service_group
WHEN NOT EXISTS (SELECT 1 FROM ctl_service_group WHERE rowid = OLD.rowid AND ((service_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu'))))
BEGIN SELECT RAISE(ABORT, 'ctl_append_only: lịch sử nhóm chỉ thêm'); END;
DROP TRIGGER pty_party_merge_set_once;
CREATE TRIGGER pty_party_merge_set_once BEFORE UPDATE OF merged_into_id, merged_at ON pty_party
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'ho_so' AND ve.code = OLD.id)
  AND (OLD.merged_into_id IS NOT NULL AND (NEW.merged_into_id IS NOT OLD.merged_into_id OR NEW.merged_at IS NOT OLD.merged_at))
BEGIN SELECT RAISE(ABORT, 'party_merge_set_once: hồ sơ đã gộp — không đổi hay bỏ dấu gộp'); END;
DROP TRIGGER pty_party_merge_target;
CREATE TRIGGER pty_party_merge_target BEFORE UPDATE OF merged_into_id, merged_at ON pty_party
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'ho_so' AND ve.code = OLD.id)
  AND (OLD.merged_into_id IS NULL AND (NEW.merged_into_id IS NOT NULL OR NEW.merged_at IS NOT NULL) AND (
  NEW.merged_into_id IS NULL OR NEW.merged_at IS NULL
  OR NEW.merged_into_id = NEW.id
  OR NEW.active <> 0
  OR NEW.party_kind <> 'PERSON'
  OR NOT EXISTS (SELECT 1 FROM pty_party t WHERE t.id = NEW.merged_into_id AND t.party_kind = 'PERSON' AND t.active = 1 AND t.merged_into_id IS NULL)
  OR EXISTS (SELECT 1 FROM pty_party s WHERE s.merged_into_id = NEW.id)))
BEGIN SELECT RAISE(ABORT, 'party_merge_target: gộp phải từ hồ sơ cá nhân sang hồ sơ cá nhân đang dùng, chưa gộp, không chuỗi, kèm ngưng dùng và mốc gộp'); END;
DROP TRIGGER pty_party_merge_no_reopen;
CREATE TRIGGER pty_party_merge_no_reopen BEFORE UPDATE OF active ON pty_party
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'ho_so' AND ve.code = OLD.id)
  AND (OLD.merged_into_id IS NOT NULL AND NEW.active <> 0)
BEGIN SELECT RAISE(ABORT, 'party_merge_no_reopen: hồ sơ đã gộp — không bật lại'); END;
DROP TRIGGER vc_unavailability_no_delete;
CREATE TRIGGER vc_unavailability_no_delete BEFORE DELETE ON vc_unavailability
WHEN NOT EXISTS (SELECT 1 FROM vc_unavailability WHERE rowid = OLD.rowid AND ((driver_party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so')) OR (vehicle_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'xe'))))
BEGIN SELECT RAISE(ABORT, 'vc_unavailability_append_only: khung bận không xoá — rút khung'); END;
DROP TRIGGER vc_trip_unavailable_upd;
CREATE TRIGGER vc_trip_unavailable_upd BEFORE UPDATE OF planned_start_ms, planned_end_ms, vehicle_id ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.status <> 'CANCELLED'
  AND (NEW.planned_start_ms IS NOT OLD.planned_start_ms OR NEW.planned_end_ms IS NOT OLD.planned_end_ms OR NEW.vehicle_id IS NOT OLD.vehicle_id)
  AND EXISTS (
  SELECT 1 FROM vc_unavailability u
   WHERE u.subject = 'VEHICLE' AND u.vehicle_id = NEW.vehicle_id AND u.withdrawn_at IS NULL
     AND u.start_ms < NEW.planned_end_ms AND NEW.planned_start_ms < u.end_ms))
BEGIN SELECT RAISE(ABORT, 'lc03_unavailable: xe có lịch bận trùng giờ chuyến'); END;
DROP TRIGGER vc_rental_rate_no_delete;
CREATE TRIGGER vc_rental_rate_no_delete BEFORE DELETE ON vc_rental_rate
WHEN NOT EXISTS (SELECT 1 FROM vc_rental_rate WHERE rowid = OLD.rowid AND ((carrier_party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
BEGIN SELECT RAISE(ABORT, 'vc_rate_append_only: dòng giá không xoá'); END;
DROP TRIGGER vc_trip_rented_change;
CREATE TRIGGER vc_trip_rented_change BEFORE UPDATE OF vehicle_id, carrier_party_id ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND ((NEW.vehicle_id IS NOT OLD.vehicle_id OR NEW.carrier_party_id IS NOT OLD.carrier_party_id)
  AND NEW.rented IS NOT (CASE WHEN EXISTS (SELECT 1 FROM v_pty_owner_company o WHERE o.party_id = NEW.carrier_party_id) THEN 0
                              WHEN EXISTS (SELECT 1 FROM v_pty_carrier c WHERE c.party_id = NEW.carrier_party_id) THEN 1
                              ELSE NEW.rented END))
BEGIN SELECT RAISE(ABORT, 'vc_rented_change: cờ xe thuê phải khớp chủ xe mới'); END;
DROP TRIGGER vc_trip_rented_lower;
CREATE TRIGGER vc_trip_rented_lower BEFORE UPDATE OF rented ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (OLD.rented = 1 AND NEW.rented = 0 AND NOT EXISTS (SELECT 1 FROM v_pty_owner_company o WHERE o.party_id = NEW.carrier_party_id))
BEGIN SELECT RAISE(ABORT, 'vc_rented_lower: chuyến xe thuê chỉ thôi là xe thuê khi đổi sang xe công ty'); END;
DROP TRIGGER vc_trip_rented_alone;
CREATE TRIGGER vc_trip_rented_alone BEFORE UPDATE OF rented ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.rented IS NOT OLD.rented AND NEW.vehicle_id IS OLD.vehicle_id AND NEW.carrier_party_id IS OLD.carrier_party_id)
BEGIN SELECT RAISE(ABORT, 'vc_rented_alone: không đổi riêng cờ xe thuê'); END;
DROP TRIGGER vc_trip_route_locked;
CREATE TRIGGER vc_trip_route_locked BEFORE UPDATE OF route_code ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.route_code IS NOT OLD.route_code AND OLD.status <> 'PLANNED')
BEGIN SELECT RAISE(ABORT, 'vc_route_locked: chuyến đã chạy — không đổi tuyến'); END;
DROP TRIGGER vc_trip_cost_line_no_delete;
CREATE TRIGGER vc_trip_cost_line_no_delete BEFORE DELETE ON vc_trip_cost_line
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_cost_line WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
BEGIN SELECT RAISE(ABORT, 'vc_cost_append_only: dòng chi phí không xoá'); END;
DROP TRIGGER vc_trip_thieu_gia;
CREATE TRIGGER vc_trip_thieu_gia BEFORE UPDATE OF status ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.status = 'RUNNING' AND OLD.status = 'PLANNED' AND NEW.rented = 1 AND NOT EXISTS (
  SELECT 1 FROM vc_trip_cost_line l WHERE l.trip_id = NEW.id AND l.kind IN ('SNAPSHOT', 'AGREED')
    AND NOT EXISTS (SELECT 1 FROM vc_trip_cost_line r WHERE r.reverses_id = l.id)))
BEGIN SELECT RAISE(ABORT, 'thieu_gia: chuyến xe thuê chưa có giá — không xuất bến'); END;
DROP TRIGGER vc_trip_departure_stop_order;
CREATE TRIGGER vc_trip_departure_stop_order BEFORE UPDATE OF status ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.status = 'RUNNING' AND OLD.status = 'PLANNED' AND EXISTS (
  SELECT 1 FROM vc_trip_allocation a
    JOIN vc_trip_stop b ON b.id = a.board_stop_id
    JOIN vc_trip_stop d ON d.id = a.alight_stop_id
   WHERE a.trip_id = NEW.id AND a.valid_to_at IS NULL AND a.status = 'WAITING' AND d.seq <= b.seq))
BEGIN SELECT RAISE(ABORT, 'lc19_tra_truoc_don: điểm trả đứng trước điểm đón của khách chờ lên — đổi thứ tự điểm rồi xuất bến'); END;
DROP TRIGGER vc_trip_departure_window;
CREATE TRIGGER vc_trip_departure_window BEFORE UPDATE OF status ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.status = 'RUNNING' AND OLD.status = 'PLANNED' AND (
  NEW.departed_ms IS NULL OR NEW.departed_at IS NULL
  OR NOT EXISTS (SELECT 1 FROM vc_dispatch_policy p WHERE p.valid_from_at <= NEW.departed_at)
  OR NEW.departed_ms < NEW.planned_start_ms - 60000 * (
    SELECT p.departure_window_minutes FROM vc_dispatch_policy p WHERE p.valid_from_at <= NEW.departed_at ORDER BY p.valid_from_at DESC LIMIT 1)))
BEGIN SELECT RAISE(ABORT, 'lc20_ngoai_cua_so: chưa tới giờ được xuất bến theo cửa sổ của chính sách điều phối'); END;
DROP TRIGGER vc_trip_status_forward;
CREATE TRIGGER vc_trip_status_forward BEFORE UPDATE OF status ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.status IS NOT OLD.status
  AND NOT ((OLD.status = 'PLANNED' AND NEW.status IN ('RUNNING', 'CANCELLED')) OR (OLD.status = 'RUNNING' AND NEW.status IN ('ENDED', 'ENDED_INTERRUPTED'))
        OR (OLD.status = 'RUNNING' AND NEW.status = 'PLANNED'
            AND EXISTS (SELECT 1 FROM vc_trip_event e WHERE e.id = NEW.last_cmd_id AND e.trip_id = NEW.id AND e.kind = 'DEPARTURE_REVOKED'))))
BEGIN SELECT RAISE(ABORT, 'lc07_forward: trạng thái chuyến chỉ đi tiến'); END;
DROP TRIGGER vc_trip_stop_changed_balance;
CREATE TRIGGER vc_trip_stop_changed_balance AFTER UPDATE OF version ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.version = OLD.version AND EXISTS (SELECT 1 FROM vc_trip_event k WHERE k.id = NEW.last_cmd_id AND k.kind = 'ALLOCATION_STOP_CHANGED') AND EXISTS (
  SELECT 1 FROM vc_trip_allocation x
   WHERE x.trip_id = NEW.id AND ((x.close_reason = 'STOP_CHANGED' AND x.closed_cmd_id = NEW.last_cmd_id) OR x.opened_cmd_id = NEW.last_cmd_id)
     AND (SELECT count(*) FROM vc_trip_allocation c WHERE c.trip_id = NEW.id AND c.close_reason = 'STOP_CHANGED' AND c.closed_cmd_id = NEW.last_cmd_id
            AND c.leg_id IS x.leg_id AND c.passenger_key IS x.passenger_key)
      <> (SELECT count(*) FROM vc_trip_allocation o WHERE o.trip_id = NEW.id AND o.opened_cmd_id = NEW.last_cmd_id
            AND o.leg_id IS x.leg_id AND o.passenger_key IS x.passenger_key)))
BEGIN SELECT RAISE(ABORT, 'd53a_balance: cập nhật điểm phải mở lại đúng mỗi khách vừa đóng, cùng chuyến, cùng chặng'); END;
DROP TRIGGER vc_trip_correction_balance;
CREATE TRIGGER vc_trip_correction_balance AFTER UPDATE OF version ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.version = OLD.version AND EXISTS (SELECT 1 FROM vc_trip_event k WHERE k.id = NEW.last_cmd_id AND k.kind = 'CORRECTION') AND NOT (
  (SELECT count(*) FROM vc_trip_allocation c WHERE c.trip_id = NEW.id AND c.closed_cmd_id = NEW.last_cmd_id) = 1
  AND (SELECT count(*) FROM vc_trip_allocation o WHERE o.trip_id = NEW.id AND o.opened_cmd_id = NEW.last_cmd_id) = 1
  AND EXISTS (SELECT 1 FROM vc_trip_allocation o JOIN vc_trip_event k ON k.id = NEW.last_cmd_id
               WHERE o.trip_id = NEW.id AND o.opened_cmd_id = NEW.last_cmd_id AND o.corrects_allocation_id = k.allocation_id)))
BEGIN SELECT RAISE(ABORT, 'dc_balance: điều chỉnh phải đóng đúng một suất và mở đúng một suất thay thế trỏ về nó'); END;
DROP TRIGGER pty_bank_account_no_delete;
CREATE TRIGGER pty_bank_account_no_delete BEFORE DELETE ON pty_bank_account
WHEN NOT EXISTS (SELECT 1 FROM pty_bank_account WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
BEGIN SELECT RAISE(ABORT, 'bank_account_append_only: không xoá tài khoản nhận tiền'); END;
DROP TRIGGER prc_beneficiary_role_no_delete;
CREATE TRIGGER prc_beneficiary_role_no_delete BEFORE DELETE ON prc_beneficiary_role
WHEN NOT EXISTS (SELECT 1 FROM prc_beneficiary_role WHERE rowid = OLD.rowid AND ((role_type_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'loai_doi_tac'))))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: không xoá vai được hưởng — tắt bằng active = 0'); END;
DROP TRIGGER prc_supply_term_no_delete;
CREATE TRIGGER prc_supply_term_no_delete BEFORE DELETE ON prc_supply_term
WHEN NOT EXISTS (SELECT 1 FROM prc_supply_term WHERE rowid = OLD.rowid AND ((catalog_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu')) OR (group_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu')) OR ((seller_party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so') OR supplier_party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so')))))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: không xoá điều khoản — đóng hiệu lực'); END;
DROP TRIGGER vc_refuse_deadline_no_delete;
CREATE TRIGGER vc_refuse_deadline_no_delete BEFORE DELETE ON vc_refuse_deadline
WHEN NOT EXISTS (SELECT 1 FROM vc_refuse_deadline WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
BEGIN SELECT RAISE(ABORT, 'rd_no_delete: hạn từ chối không xoá'); END;
DROP TRIGGER vc_trip_refuse_deadline_move;
CREATE TRIGGER vc_trip_refuse_deadline_move AFTER UPDATE OF planned_start_ms ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
BEGIN
  UPDATE vc_refuse_deadline
     SET deadline_ms = NEW.planned_start_ms - lead_minutes * 60000, updated_at = NEW.updated_at, updated_by = NEW.updated_by
   WHERE trip_id = NEW.id AND deadline_ms > NEW.planned_start_ms - lead_minutes * 60000;
END;
DROP TRIGGER vc_trip_driver_unavailable_upd;
CREATE TRIGGER vc_trip_driver_unavailable_upd BEFORE UPDATE OF planned_start_ms, planned_end_ms ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.status <> 'CANCELLED'
  AND (NEW.planned_start_ms IS NOT OLD.planned_start_ms OR NEW.planned_end_ms IS NOT OLD.planned_end_ms)
  AND EXISTS (
  SELECT 1 FROM vc_trip_driver d JOIN vc_unavailability u
      ON u.subject = 'DRIVER' AND u.driver_party_id = d.driver_party_id AND u.withdrawn_at IS NULL
   WHERE d.trip_id = NEW.id AND d.valid_to_at IS NULL AND u.start_ms < NEW.planned_end_ms AND NEW.planned_start_ms < u.end_ms))
BEGIN SELECT RAISE(ABORT, 'lc03_driver_unavailable: tài xế có khung bận trùng giờ chuyến'); END;
DROP TRIGGER vc_trip_revoke_no_progress;
CREATE TRIGGER vc_trip_revoke_no_progress BEFORE UPDATE OF status ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (OLD.status = 'RUNNING' AND NEW.status = 'PLANNED' AND EXISTS (
  SELECT 1 FROM vc_trip_event x
   WHERE x.id <> NEW.last_cmd_id
     AND ((x.trip_id = NEW.id AND x.kind NOT IN ('DEPARTED', 'DEPARTURE_REVOKED', 'TRANSFER_SENT', 'TRANSFER_WITHDRAWN', 'TRANSFER_DECLINED',
                                                  'TRANSFER_EXPIRED', 'TRANSFER_ESCALATED', 'TRANSFER_REJECTED'))
       OR (x.related_trip_id = NEW.id AND x.kind = 'TRANSFER_CONFIRMED'))
     AND x.rowid > (SELECT max(d.rowid) FROM vc_trip_event d WHERE d.trip_id = NEW.id AND d.kind = 'DEPARTED')))
BEGIN SELECT RAISE(ABORT, 'dc_revoke_progress: chuyến đã có tiến độ sau xuất bến — không thu hồi được'); END;
DROP TRIGGER pty_role_type_partner_label_immutable;
CREATE TRIGGER pty_role_type_partner_label_immutable BEFORE UPDATE ON pty_role_type
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'loai_doi_tac' AND ve.code = OLD.code)
  AND ((NEW.is_partner_label IS NOT OLD.is_partner_label OR NEW.role_group IS NOT OLD.role_group)
  AND ((NEW.is_partner_label = 1 AND NEW.role_group <> 'OTHER')
       OR EXISTS (SELECT 1 FROM pty_party_role r WHERE r.role_type_code = OLD.code)))
BEGIN SELECT RAISE(ABORT, 'partner_label_immutable: không đổi nhóm hay cờ loại đối tác khi đã có hồ sơ dùng'); END;
DROP TRIGGER prc_rate_tier_update_scope;
CREATE TRIGGER prc_rate_tier_update_scope BEFORE UPDATE ON prc_rate_tier
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'cap' AND ve.code = OLD.code)
  AND (NEW.code IS NOT OLD.code OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by)
BEGIN SELECT RAISE(ABORT, 'prc_append_only: mức TA chỉ đổi được tên, khoá tên, active và người/giờ cập nhật'); END;
DROP TRIGGER prc_role_tier_no_delete;
CREATE TRIGGER prc_role_tier_no_delete BEFORE DELETE ON prc_role_tier
WHEN NOT EXISTS (SELECT 1 FROM prc_role_tier WHERE rowid = OLD.rowid AND ((tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap')) OR (role_type_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'loai_doi_tac'))))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: không xoá gắn loại-mức — đóng hiệu lực'); END;
DROP TRIGGER prc_commission_rule_no_delete;
CREATE TRIGGER prc_commission_rule_no_delete BEFORE DELETE ON prc_commission_rule
WHEN NOT EXISTS (SELECT 1 FROM prc_commission_rule WHERE rowid = OLD.rowid AND ((purged_at IS NULL AND catalog_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu')) OR (purged_at IS NULL AND group_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu')) OR (purged_at IS NULL AND target_tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap')) OR (purged_at IS NULL AND target_role_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'loai_doi_tac')) OR (purged_at IS NULL AND target_party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: không xoá dòng mức — đóng hiệu lực'); END;
DROP TRIGGER pty_organization_document_no_delete;
CREATE TRIGGER pty_organization_document_no_delete BEFORE DELETE ON pty_organization_document
WHEN NOT EXISTS (SELECT 1 FROM pty_organization_document WHERE rowid = OLD.rowid AND ((purged_at IS NULL AND party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
BEGIN SELECT RAISE(ABORT, 'organization_document_no_delete: giấy tờ không xoá — nhập nhầm thì huỷ dòng'); END;
DROP TRIGGER pty_organization_document_superseded;
CREATE TRIGGER pty_organization_document_superseded BEFORE UPDATE ON pty_organization_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_to_chuc' AND ve.code = OLD.id)
  AND (EXISTS (SELECT 1 FROM pty_organization_document n WHERE n.previous_id = OLD.id AND n.voided_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'organization_document_superseded: giấy tờ đã có dòng gia hạn — không sửa đè'); END;
DROP TRIGGER pty_organization_document_voided;
CREATE TRIGGER pty_organization_document_voided BEFORE UPDATE ON pty_organization_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_to_chuc' AND ve.code = OLD.id)
  AND (OLD.voided_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'organization_document_voided: dòng đã huỷ — không sửa'); END;
DROP TRIGGER pty_organization_document_identity;
CREATE TRIGGER pty_organization_document_identity BEFORE UPDATE ON pty_organization_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_to_chuc' AND ve.code = OLD.id)
  AND (NEW.id IS NOT OLD.id OR NEW.party_id IS NOT OLD.party_id OR NEW.document_type_code IS NOT OLD.document_type_code
  OR NEW.previous_id IS NOT OLD.previous_id OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by)
BEGIN SELECT RAISE(ABORT, 'organization_document_identity: không đổi tổ chức, loại, dòng trước, mốc tạo'); END;
DROP TRIGGER pty_organization_document_gpkd_one_org_upd;
CREATE TRIGGER pty_organization_document_gpkd_one_org_upd BEFORE UPDATE OF number_key ON pty_organization_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_to_chuc' AND ve.code = OLD.id)
  AND (NEW.document_type_code = 'GPKD' AND NEW.voided_at IS NULL AND EXISTS (
  SELECT 1 FROM pty_organization_document o
  WHERE o.id <> NEW.id AND o.document_type_code = 'GPKD' AND o.number_key = NEW.number_key AND o.party_id <> NEW.party_id AND o.voided_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'organization_document_gpkd_other_org: số giấy chứng nhận đăng ký kinh doanh này đã thuộc một tổ chức khác'); END;
DROP TRIGGER pty_verification_no_delete;
CREATE TRIGGER pty_verification_no_delete BEFORE DELETE ON pty_verification
WHEN NOT EXISTS (SELECT 1 FROM pty_verification WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so')) OR (target_kind = 'PERSON_DOCUMENT' AND target_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'giay_to_nguoi')) OR (target_kind = 'ORG_DOCUMENT' AND target_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'giay_to_to_chuc'))))
BEGIN SELECT RAISE(ABORT, 'verification_append_only: kết quả xác minh không xoá'); END;
DROP TRIGGER pty_consent_no_delete;
CREATE TRIGGER pty_consent_no_delete BEFORE DELETE ON pty_consent
WHEN NOT EXISTS (SELECT 1 FROM pty_consent WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
BEGIN SELECT RAISE(ABORT, 'consent_append_only: đồng ý không xoá'); END;
DROP TRIGGER pty_attachment_no_delete;
CREATE TRIGGER pty_attachment_no_delete BEFORE DELETE ON pty_attachment
WHEN NOT EXISTS (SELECT 1 FROM pty_attachment WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so')) OR (party_id IN (SELECT party_id FROM pty_person_document WHERE id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'giay_to_nguoi')) AND NOT EXISTS (SELECT 1 FROM pty_attachment_link k WHERE k.attachment_id = pty_attachment.id)) OR (party_id IN (SELECT party_id FROM pty_organization_document WHERE id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'giay_to_to_chuc')) AND NOT EXISTS (SELECT 1 FROM pty_attachment_link k WHERE k.attachment_id = pty_attachment.id))))
BEGIN SELECT RAISE(ABORT, 'attachment_no_delete: tệp hồ sơ không xoá dòng — quyết xoá bằng purged_at'); END;
DROP TRIGGER pty_attachment_link_no_delete;
CREATE TRIGGER pty_attachment_link_no_delete BEFORE DELETE ON pty_attachment_link
WHEN NOT EXISTS (SELECT 1 FROM pty_attachment_link WHERE rowid = OLD.rowid AND ((attachment_id IN (SELECT id FROM pty_attachment WHERE party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))) OR (target_kind = 'PERSON_DOCUMENT' AND target_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'giay_to_nguoi')) OR (target_kind = 'ORG_DOCUMENT' AND target_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'giay_to_to_chuc'))))
BEGIN SELECT RAISE(ABORT, 'attachment_link_append_only: dòng nối tệp không xoá'); END;
DROP TRIGGER pty_self_submission_no_delete;
CREATE TRIGGER pty_self_submission_no_delete BEFORE DELETE ON pty_self_submission
WHEN NOT EXISTS (SELECT 1 FROM pty_self_submission WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
BEGIN SELECT RAISE(ABORT, 'self_submission_no_delete: phiếu tự khai không xoá'); END;
DROP TRIGGER pty_person_document_superseded;
CREATE TRIGGER pty_person_document_superseded BEFORE UPDATE ON pty_person_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_nguoi' AND ve.code = OLD.id)
  AND (EXISTS (SELECT 1 FROM pty_person_document n WHERE n.previous_id = OLD.id AND n.voided_at IS NULL)
  AND NOT (OLD.erased_at IS NULL AND NEW.erased_at IS NOT NULL))
BEGIN SELECT RAISE(ABORT, 'person_document_superseded: giấy tờ đã có dòng gia hạn — không sửa đè'); END;
DROP TRIGGER pty_person_document_voided;
CREATE TRIGGER pty_person_document_voided BEFORE UPDATE ON pty_person_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_nguoi' AND ve.code = OLD.id)
  AND (OLD.voided_at IS NOT NULL AND NOT (OLD.erased_at IS NULL AND NEW.erased_at IS NOT NULL))
BEGIN SELECT RAISE(ABORT, 'person_document_voided: dòng đã huỷ — không sửa'); END;
DROP TRIGGER pty_person_document_erase_shape;
CREATE TRIGGER pty_person_document_erase_shape BEFORE UPDATE ON pty_person_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_nguoi' AND ve.code = OLD.id)
  AND (OLD.erased_at IS NULL AND NEW.erased_at IS NOT NULL AND (
     NEW.document_number IS NOT (CASE WHEN OLD.document_number IS NULL THEN NULL ELSE 'XOA' || upper(replace(OLD.id, '-', '')) END)
  OR NEW.number_key IS NOT (CASE WHEN OLD.number_key IS NULL THEN NULL ELSE 'XOA' || upper(replace(OLD.id, '-', '')) END)
  OR NEW.issued_place IS NOT NULL
  OR NEW.license_class_code IS NOT OLD.license_class_code OR NEW.issued_date IS NOT OLD.issued_date
  OR NEW.expiry_date IS NOT OLD.expiry_date OR NEW.voided_at IS NOT OLD.voided_at))
BEGIN SELECT RAISE(ABORT, 'person_document_erase_shape: ẩn danh hoá chỉ thay số bằng dấu và xoá nơi cấp — không sửa cột khác'); END;
DROP TRIGGER pty_person_document_erased_frozen;
CREATE TRIGGER pty_person_document_erased_frozen BEFORE UPDATE ON pty_person_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_nguoi' AND ve.code = OLD.id)
  AND (OLD.erased_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'person_document_erased: dòng đã ẩn danh hoá — không sửa'); END;
DROP TRIGGER pty_party_merge_erasure;
CREATE TRIGGER pty_party_merge_erasure BEFORE UPDATE OF merged_into_id ON pty_party
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'ho_so' AND ve.code = OLD.id)
  AND (NEW.merged_into_id IS NOT NULL AND EXISTS (
  SELECT 1 FROM pty_erasure_request r WHERE r.party_id IN (NEW.id, NEW.merged_into_id) AND r.status IN ('CHO_XU_LY', 'DA_THUC_HIEN')))
BEGIN SELECT RAISE(ABORT, 'party_merge_erasure: hồ sơ đang có hoặc đã thực hiện yêu cầu xoá dữ liệu — không gộp'); END;
DROP TRIGGER vc_trip_vehicle_carrier_upd;
CREATE TRIGGER vc_trip_vehicle_carrier_upd BEFORE UPDATE OF vehicle_id, carrier_party_id ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND ((NEW.vehicle_id IS NOT OLD.vehicle_id OR NEW.carrier_party_id IS NOT OLD.carrier_party_id) AND (
  NEW.carrier_party_id IS NOT (SELECT owner_party_id FROM vc_vehicle WHERE id = NEW.vehicle_id)
  OR (EXISTS (SELECT 1 FROM v_pty_carrier c WHERE c.party_id = NEW.carrier_party_id)
    AND EXISTS (SELECT 1 FROM vc_trip_driver d WHERE d.trip_id = NEW.id AND d.valid_to_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM v_pty_carrier_driver cd WHERE cd.carrier_party_id = NEW.carrier_party_id AND cd.driver_party_id = d.driver_party_id)
      AND EXISTS (SELECT 1 FROM v_pty_carrier_driver cd2 WHERE cd2.driver_party_id = d.driver_party_id)))
  OR (NOT EXISTS (SELECT 1 FROM v_pty_carrier c WHERE c.party_id = NEW.carrier_party_id)
    AND EXISTS (SELECT 1 FROM vc_trip_driver d JOIN v_pty_carrier_driver cd ON cd.driver_party_id = d.driver_party_id
                 WHERE d.trip_id = NEW.id AND d.valid_to_at IS NULL))))
BEGIN SELECT RAISE(ABORT, 'lc13_cross: tài xế không thuộc chủ của xe mới'); END;
DROP TRIGGER ord_pickup_slot_policy_no_delete;
CREATE TRIGGER ord_pickup_slot_policy_no_delete BEFORE DELETE ON ord_pickup_slot_policy
WHEN NOT EXISTS (SELECT 1 FROM ord_pickup_slot_policy WHERE rowid = OLD.rowid AND ((destination_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'diem_den'))))
BEGIN SELECT RAISE(ABORT, 'ord_policy_append_only: chính sách khung giờ đón không xoá'); END;
DROP TRIGGER prc_commission_rule_pax_no_delete;
CREATE TRIGGER prc_commission_rule_pax_no_delete BEFORE DELETE ON prc_commission_rule_pax
WHEN NOT EXISTS (SELECT 1 FROM prc_commission_rule_pax WHERE rowid = OLD.rowid AND ((rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND catalog_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu'))) OR (rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND group_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu'))) OR (rule_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'muc')) OR (rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap'))) OR (rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_role_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'loai_doi_tac'))) OR (rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so')))))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: số tiền theo loại không xoá được'); END;
DROP TRIGGER prc_party_tier_no_delete;
CREATE TRIGGER prc_party_tier_no_delete BEFORE DELETE ON prc_party_tier
WHEN NOT EXISTS (SELECT 1 FROM prc_party_tier WHERE rowid = OLD.rowid AND ((tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap')) OR (party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: không xoá gắn mức riêng — đóng hiệu lực'); END;
DROP TRIGGER prc_commission_rule_close_only;
CREATE TRIGGER prc_commission_rule_close_only BEFORE UPDATE ON prc_commission_rule
WHEN NOT (EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'muc' AND ve.code = OLD.id) OR EXISTS (SELECT 1 FROM prc_commission_rule WHERE rowid = OLD.rowid AND ((replaces_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND catalog_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu'))) OR (replaces_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND group_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu'))) OR (replaces_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'muc')) OR (replaces_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap'))) OR (replaces_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_role_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'loai_doi_tac'))) OR (replaces_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))))
  AND (OLD.voided_at IS NOT NULL OR NEW.id IS NOT OLD.id OR NEW.target_party_id IS NOT OLD.target_party_id
  OR NEW.target_role_code IS NOT OLD.target_role_code OR NEW.target_tier_code IS NOT OLD.target_tier_code OR NEW.scope IS NOT OLD.scope
  OR NEW.catalog_code IS NOT OLD.catalog_code OR NEW.group_code IS NOT OLD.group_code
  OR NEW.kind IS NOT OLD.kind OR NEW.rate_bp IS NOT OLD.rate_bp OR NEW.per_pax_amount IS NOT OLD.per_pax_amount OR NEW.valid_from_date IS NOT OLD.valid_from_date
  OR NEW.note IS NOT OLD.note OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
  OR NEW.replaces_id IS NOT OLD.replaces_id OR NEW.change_reason IS NOT OLD.change_reason
  OR NOT ((NEW.voided_at IS NULL AND NEW.voided_by IS NULL AND NEW.valid_to_date IS NOT NULL AND (OLD.valid_to_date IS NULL OR NEW.valid_to_date < OLD.valid_to_date))
       OR (NEW.voided_at IS NOT NULL AND NEW.voided_by IS NOT NULL AND NEW.valid_to_date IS OLD.valid_to_date)))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: dòng mức chỉ được đóng, rút ngắn ngày kết thúc, hoặc huỷ một lần — sửa số thì thêm dòng mới'); END;
DROP TRIGGER prc_role_tier_close_only;
CREATE TRIGGER prc_role_tier_close_only BEFORE UPDATE ON prc_role_tier
WHEN NOT EXISTS (SELECT 1 FROM prc_role_tier WHERE rowid = OLD.rowid AND ((replaces_id IN (SELECT id FROM prc_role_tier WHERE tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap')))))
  AND (OLD.voided_at IS NOT NULL OR NEW.id IS NOT OLD.id OR NEW.role_type_code IS NOT OLD.role_type_code
  OR NEW.tier_code IS NOT OLD.tier_code OR NEW.valid_from_date IS NOT OLD.valid_from_date OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
  OR NEW.replaces_id IS NOT OLD.replaces_id OR NEW.change_reason IS NOT OLD.change_reason
  OR NOT ((NEW.voided_at IS NULL AND NEW.voided_by IS NULL AND NEW.valid_to_date IS NOT NULL AND (OLD.valid_to_date IS NULL OR NEW.valid_to_date < OLD.valid_to_date))
       OR (NEW.voided_at IS NOT NULL AND NEW.voided_by IS NOT NULL AND NEW.valid_to_date IS OLD.valid_to_date)))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: gắn loại-mức chỉ được đóng, rút ngắn ngày kết thúc, hoặc huỷ một lần — đổi chính sách thì thêm gắn mới'); END;
DROP TRIGGER prc_party_tier_close_only;
CREATE TRIGGER prc_party_tier_close_only BEFORE UPDATE ON prc_party_tier
WHEN NOT EXISTS (SELECT 1 FROM prc_party_tier WHERE rowid = OLD.rowid AND ((replaces_id IN (SELECT id FROM prc_party_tier WHERE tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap')))))
  AND (OLD.voided_at IS NOT NULL OR NEW.id IS NOT OLD.id OR NEW.party_id IS NOT OLD.party_id
  OR NEW.tier_code IS NOT OLD.tier_code OR NEW.valid_from_date IS NOT OLD.valid_from_date OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
  OR NEW.replaces_id IS NOT OLD.replaces_id OR NEW.change_reason IS NOT OLD.change_reason
  OR NOT ((NEW.voided_at IS NULL AND NEW.voided_by IS NULL AND NEW.valid_to_date IS NOT NULL AND (OLD.valid_to_date IS NULL OR NEW.valid_to_date < OLD.valid_to_date))
       OR (NEW.voided_at IS NOT NULL AND NEW.voided_by IS NOT NULL AND NEW.valid_to_date IS OLD.valid_to_date)))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: gắn mức riêng chỉ được đóng, rút ngắn ngày kết thúc, hoặc huỷ một lần — đổi chính sách thì thêm gắn mới'); END;
DROP TRIGGER ctl_service_transfer_rule_no_delete;
CREATE TRIGGER ctl_service_transfer_rule_no_delete BEFORE DELETE ON ctl_service_transfer_rule
WHEN NOT EXISTS (SELECT 1 FROM ctl_service_transfer_rule WHERE rowid = OLD.rowid AND ((service_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu'))))
BEGIN SELECT RAISE(ABORT, 'ctl_append_only: quy tắc đưa đón của dịch vụ chỉ thêm'); END;
DROP TRIGGER ctl_attribute_keep_key;
CREATE TRIGGER ctl_attribute_keep_key BEFORE UPDATE ON ctl_attribute
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'dac_diem' AND ve.code = OLD.code)
  AND (NEW.code IS NOT OLD.code OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by)
BEGIN SELECT RAISE(ABORT, 'ctl_append_only: không đổi mã hay dấu vết tạo của đặc điểm'); END;
DROP TRIGGER ctl_attribute_value_no_delete;
CREATE TRIGGER ctl_attribute_value_no_delete BEFORE DELETE ON ctl_attribute_value
WHEN NOT EXISTS (SELECT 1 FROM ctl_attribute_value WHERE rowid = OLD.rowid AND ((attribute_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dac_diem'))))
BEGIN SELECT RAISE(ABORT, 'ctl_append_only: giá trị đặc điểm không xoá được — tắt giá trị'); END;
DROP TRIGGER ctl_attribute_assignment_no_delete;
CREATE TRIGGER ctl_attribute_assignment_no_delete BEFORE DELETE ON ctl_attribute_assignment
WHEN NOT EXISTS (SELECT 1 FROM ctl_attribute_assignment WHERE rowid = OLD.rowid AND ((service_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu')) OR (group_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu')) OR (attribute_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dac_diem'))))
BEGIN SELECT RAISE(ABORT, 'ctl_append_only: gắn đặc điểm chỉ thêm'); END;
DROP TRIGGER ctl_attribute_off_in_use;
CREATE TRIGGER ctl_attribute_off_in_use BEFORE UPDATE OF active ON ctl_attribute
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'dac_diem' AND ve.code = OLD.code)
  AND (NEW.active = 0 AND OLD.active = 1 AND EXISTS (SELECT 1 FROM ctl_attribute_assignment s WHERE s.attribute_code = NEW.code AND s.valid_to_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'ctl_attribute_in_use: đặc điểm còn dịch vụ hoặc nhóm đang mang — bỏ giá trị trước khi tắt'); END;
DROP TRIGGER prc_sales_block_no_delete;
CREATE TRIGGER prc_sales_block_no_delete BEFORE DELETE ON prc_sales_block
WHEN NOT EXISTS (SELECT 1 FROM prc_sales_block WHERE rowid = OLD.rowid AND ((catalog_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu')) OR (group_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu')) OR (attribute_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dac_diem')) OR (role_type_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'loai_doi_tac'))))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: không xoá luật bán — đặt ngày kết thúc'); END;
DROP TRIGGER bil_credit_limit_no_delete;
CREATE TRIGGER bil_credit_limit_no_delete BEFORE DELETE ON bil_credit_limit
WHEN NOT EXISTS (SELECT 1 FROM bil_credit_limit WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: không xoá hạn mức trả sau — đóng hiệu lực'); END;
DROP TRIGGER bil_credit_guard_no_delete;
CREATE TRIGGER bil_credit_guard_no_delete BEFORE DELETE ON bil_credit_guard
WHEN NOT EXISTS (SELECT 1 FROM bil_credit_guard WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: không xoá dòng phiên bản hạn mức'); END;
DROP TRIGGER ctl_service_ticket_flag_no_delete;
CREATE TRIGGER ctl_service_ticket_flag_no_delete BEFORE DELETE ON ctl_service_ticket_flag
WHEN NOT EXISTS (SELECT 1 FROM ctl_service_ticket_flag WHERE rowid = OLD.rowid AND ((scope = 'SERVICE' AND code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu')) OR (scope = 'GROUP' AND code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu'))))
BEGIN SELECT RAISE(ABORT, 'ctl_service_ticket_flag_append_only: ô Có vé không xoá'); END;
DROP TRIGGER bil_credit_tier_default_no_delete;
CREATE TRIGGER bil_credit_tier_default_no_delete BEFORE DELETE ON bil_credit_tier_default
WHEN NOT EXISTS (SELECT 1 FROM bil_credit_tier_default WHERE rowid = OLD.rowid AND ((tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap'))))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: không xoá số gợi ý theo cấp — sửa số'); END;
DROP TRIGGER vc_trip_departure_waiver_no_delete;
CREATE TRIGGER vc_trip_departure_waiver_no_delete BEFORE DELETE ON vc_trip_departure_waiver
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_departure_waiver WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
BEGIN SELECT RAISE(ABORT, 'vc_trip_append_only: dòng cho phép chạy thiếu giấy tờ không xoá'); END;
DROP TRIGGER ctl_service_ticket_source_no_delete;
CREATE TRIGGER ctl_service_ticket_source_no_delete BEFORE DELETE ON ctl_service_ticket_source
WHEN NOT EXISTS (SELECT 1 FROM ctl_service_ticket_source WHERE rowid = OLD.rowid AND ((code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu'))))
BEGIN SELECT RAISE(ABORT, 'ctl_service_ticket_source_append_only: ô Vé do ai phát không xoá'); END;
DROP TRIGGER ctl_service_detail_no_delete;
CREATE TRIGGER ctl_service_detail_no_delete BEFORE DELETE ON ctl_service_detail
WHEN NOT EXISTS (SELECT 1 FROM ctl_service_detail WHERE rowid = OLD.rowid AND ((code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu'))))
BEGIN SELECT RAISE(ABORT, 'ctl_service_detail_append_only: chi tiết dịch vụ không xoá'); END;
DROP TRIGGER loc_zone_ngoai_vung_luon_bat;
CREATE TRIGGER loc_zone_ngoai_vung_luon_bat BEFORE UPDATE OF active ON loc_zone
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'khu_vuc' AND ve.code = OLD.code)
  AND (OLD.code = 'NGOAI_VUNG' AND NEW.active = 0)
BEGIN
  SELECT RAISE(ABORT, 'loc_zone_ngoai_vung_luon_bat: khu vực NGOAI_VUNG luôn bật.');
END;
DROP TRIGGER loc_zone_con_dia_diem;
CREATE TRIGGER loc_zone_con_dia_diem BEFORE UPDATE OF active ON loc_zone
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'khu_vuc' AND ve.code = OLD.code)
  AND (NEW.active = 0 AND EXISTS (SELECT 1 FROM loc_location WHERE zone_code = OLD.code))
BEGIN
  SELECT RAISE(ABORT, 'loc_zone_con_dia_diem: khu vực còn địa điểm, không ngưng được.');
END;
DROP TRIGGER loc_location_zone_dang_bat_upd;
CREATE TRIGGER loc_location_zone_dang_bat_upd BEFORE UPDATE OF zone_code ON loc_location
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'dia_diem' AND ve.code = OLD.id)
  AND (NEW.zone_code IS NOT NULL AND NOT EXISTS (SELECT 1 FROM loc_zone WHERE code = NEW.zone_code AND active = 1))
BEGIN
  SELECT RAISE(ABORT, 'loc_location_zone_dang_bat: khu vực đã ngưng, không gán cho địa điểm.');
END;
DROP TRIGGER prc_transfer_fee_start_no_delete;
CREATE TRIGGER prc_transfer_fee_start_no_delete BEFORE DELETE ON prc_transfer_fee_start
WHEN NOT EXISTS (SELECT 1 FROM prc_transfer_fee_start WHERE rowid = OLD.rowid AND ((destination_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'diem_den'))))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: không xoá ngày bắt đầu áp phí đưa đón — thêm dòng mới'); END;
DROP TRIGGER dk_registration_transition;
CREATE TRIGGER dk_registration_transition BEFORE UPDATE OF status ON dk_registration
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'phieu_dang_ky' AND ve.code = OLD.id)
  AND (NEW.status IS NOT OLD.status AND NOT (
     (OLD.status = 'DANG_DIEN'    AND NEW.status = 'CHO_XAC_MINH')
  OR (OLD.status = 'CHO_XAC_MINH' AND NEW.status IN ('CAN_BO_SUNG', 'CHO_DUYET'))
  OR (OLD.status = 'CAN_BO_SUNG'  AND NEW.status = 'CHO_XAC_MINH')
  OR (OLD.status = 'CHO_DUYET'    AND NEW.status IN ('DA_DUYET', 'CHO_XAC_MINH'))
  OR (OLD.status IN ('DANG_DIEN', 'CHO_XAC_MINH', 'CAN_BO_SUNG', 'CHO_DUYET') AND NEW.status IN ('TU_CHOI', 'DA_RUT', 'HET_HAN'))
))
BEGIN SELECT RAISE(ABORT, 'dk_registration_transition: chuyển trạng thái trái đồ thị của phiếu đăng ký'); END;
DROP TRIGGER dk_registration_deadline;
CREATE TRIGGER dk_registration_deadline BEFORE UPDATE OF activation_deadline_at ON dk_registration
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'phieu_dang_ky' AND ve.code = OLD.id)
  AND (NEW.activation_deadline_at IS NOT OLD.activation_deadline_at AND NOT (NEW.status = 'DA_DUYET' AND OLD.activated_at IS NULL AND NEW.activated_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'dk_registration_deadline: chỉ đổi hạn kích hoạt khi phiếu đã duyệt và chưa kích hoạt'); END;
DROP TRIGGER dk_registration_close_identity;
CREATE TRIGGER dk_registration_close_identity AFTER UPDATE OF status ON dk_registration
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'phieu_dang_ky' AND ve.code = OLD.id)
  AND (NEW.status IN ('DA_DUYET', 'TU_CHOI', 'DA_RUT', 'HET_HAN') AND NEW.status IS NOT OLD.status)
BEGIN UPDATE dk_identity SET is_open = 0, updated_at = NEW.updated_at WHERE registration_id = NEW.id AND is_open = 1; END;
DROP TRIGGER dk_identity_no_delete;
CREATE TRIGGER dk_identity_no_delete BEFORE DELETE ON dk_identity
WHEN NOT EXISTS (SELECT 1 FROM dk_identity WHERE rowid = OLD.rowid AND ((registration_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'phieu_dang_ky'))))
BEGIN SELECT RAISE(ABORT, 'dk_identity_no_delete: danh tính của phiếu không xoá'); END;
DROP TRIGGER dk_submission_no_delete;
CREATE TRIGGER dk_submission_no_delete BEFORE DELETE ON dk_submission
WHEN NOT EXISTS (SELECT 1 FROM dk_submission WHERE rowid = OLD.rowid AND ((registration_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'phieu_dang_ky'))))
BEGIN SELECT RAISE(ABORT, 'dk_submission_content: bản khai không xoá'); END;
DROP TRIGGER dk_item_result_no_delete;
CREATE TRIGGER dk_item_result_no_delete BEFORE DELETE ON dk_item_result
WHEN NOT EXISTS (SELECT 1 FROM dk_item_result WHERE rowid = OLD.rowid AND ((registration_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'phieu_dang_ky'))))
BEGIN SELECT RAISE(ABORT, 'dk_append_only: kết luận từng mục không xoá'); END;
DROP TRIGGER dk_decision_no_delete;
CREATE TRIGGER dk_decision_no_delete BEFORE DELETE ON dk_decision
WHEN NOT EXISTS (SELECT 1 FROM dk_decision WHERE rowid = OLD.rowid AND ((registration_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'phieu_dang_ky'))))
BEGIN SELECT RAISE(ABORT, 'dk_append_only: quyết định của phiếu không xoá'); END;
DROP TRIGGER dk_event_no_delete;
CREATE TRIGGER dk_event_no_delete BEFORE DELETE ON dk_event
WHEN NOT EXISTS (SELECT 1 FROM dk_event WHERE rowid = OLD.rowid AND ((registration_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'phieu_dang_ky'))))
BEGIN SELECT RAISE(ABORT, 'dk_append_only: lịch sử phiếu không xoá'); END;
DROP TRIGGER pty_registration_attachment_no_delete;
CREATE TRIGGER pty_registration_attachment_no_delete BEFORE DELETE ON pty_registration_attachment
WHEN NOT EXISTS (SELECT 1 FROM pty_registration_attachment WHERE rowid = OLD.rowid AND ((registration_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'phieu_dang_ky'))))
BEGIN SELECT RAISE(ABORT, 'registration_attachment_no_delete: tệp chờ không xoá dòng — quyết gỡ bằng purged_at'); END;
DROP TRIGGER pty_person_name_reverify;
CREATE TRIGGER pty_person_name_reverify AFTER UPDATE OF family_name, middle_name, given_name ON pty_person
WHEN NOT EXISTS (SELECT 1 FROM pty_person WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
  AND ((OLD.family_name IS NOT NEW.family_name OR OLD.middle_name IS NOT NEW.middle_name OR OLD.given_name IS NOT NEW.given_name)
  AND (SELECT v.outcome FROM pty_verification v WHERE v.party_id = NEW.party_id AND v.target_kind = 'ATTRIBUTE' AND v.attribute_code = 'HO_TEN' ORDER BY v.created_at DESC, v.rowid DESC LIMIT 1) = 'DA_XAC_MINH')
BEGIN
  INSERT INTO pty_verification (id, party_id, target_kind, target_id, attribute_code, outcome, reason_code, verifier_touched_account, created_at, created_by, updated_at, updated_by)
  VALUES (lower(hex(randomblob(16))), NEW.party_id, 'ATTRIBUTE', NULL, 'HO_TEN', 'CAN_XAC_MINH_LAI', NULL, 0, NEW.updated_at, NEW.updated_by, NEW.updated_at, NEW.updated_by);
END;
DROP TRIGGER prc_signup_tier_policy_no_delete;
CREATE TRIGGER prc_signup_tier_policy_no_delete BEFORE DELETE ON prc_signup_tier_policy
WHEN NOT EXISTS (SELECT 1 FROM prc_signup_tier_policy WHERE rowid = OLD.rowid AND ((tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap')) OR (role_type_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'loai_doi_tac'))))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: chính sách cấp cho đối tác tự đăng ký không xoá'); END;
DROP TRIGGER dk_registration_org_match_shape;
CREATE TRIGGER dk_registration_org_match_shape BEFORE UPDATE OF org_match_kind, org_match_party_id ON dk_registration
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'phieu_dang_ky' AND ve.code = OLD.id)
  AND (NOT ((NEW.org_match_kind IS NULL AND NEW.org_match_party_id IS NULL) OR (NEW.org_match_kind IS 'NEW' AND NEW.org_match_party_id IS NULL)
  OR (NEW.org_match_kind IS 'EXISTING' AND NEW.org_match_party_id IS NOT NULL)))
BEGIN SELECT RAISE(ABORT, 'dk_registration_org_match_shape: gắn tổ chức có sẵn phải kèm hồ sơ, hồ sơ tổ chức mới thì không'); END;
DROP TRIGGER dk_registration_immutable;
CREATE TRIGGER dk_registration_immutable BEFORE UPDATE ON dk_registration
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'phieu_dang_ky' AND ve.code = OLD.id)
  AND (NEW.id IS NOT OLD.id OR NEW.kind IS NOT OLD.kind OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
  OR (NEW.role_code IS NOT OLD.role_code AND OLD.current_version > 0)
  OR (NEW.org_role_code IS NOT OLD.org_role_code AND OLD.current_version > 0)
  OR (NEW.current_version IS NOT OLD.current_version AND NEW.current_version IS NOT OLD.current_version + 1))
BEGIN SELECT RAISE(ABORT, 'dk_registration_immutable: cột gốc của phiếu không sửa; số bản khai chỉ tăng đúng 1'); END;
DROP TRIGGER dk_registration_return_clear;
CREATE TRIGGER dk_registration_return_clear BEFORE UPDATE OF status ON dk_registration
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'phieu_dang_ky' AND ve.code = OLD.id)
  AND (OLD.status = 'CHO_DUYET' AND NEW.status = 'CHO_XAC_MINH'
  AND (NEW.verified_by IS NOT NULL OR NEW.verified_version IS NOT NULL OR NEW.verified_at IS NOT NULL OR NEW.match_kind IS NOT NULL OR NEW.match_party_id IS NOT NULL OR NEW.referrer_party_id IS NOT NULL
    OR NEW.org_match_kind IS NOT NULL OR NEW.org_match_party_id IS NOT NULL))
BEGIN SELECT RAISE(ABORT, 'dk_registration_return_clear: trả về xác minh phải xoá kết luận Danh bạ và người xác minh'); END;
DROP TRIGGER pty_org_transfer_request_no_delete;
CREATE TRIGGER pty_org_transfer_request_no_delete BEFORE DELETE ON pty_org_transfer_request
WHEN NOT EXISTS (SELECT 1 FROM pty_org_transfer_request WHERE rowid = OLD.rowid AND (((org_party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so') OR proposed_person_party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so')))))
BEGIN SELECT RAISE(ABORT, 'pty_org_transfer_request_no_delete: không xoá yêu cầu chuyển quyền'); END;
DROP TRIGGER pty_org_invite_no_delete;
CREATE TRIGGER pty_org_invite_no_delete BEFORE DELETE ON pty_org_invite
WHEN NOT EXISTS (SELECT 1 FROM pty_org_invite WHERE rowid = OLD.rowid AND ((org_party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
BEGIN SELECT RAISE(ABORT, 'pty_org_invite_no_delete: không xoá lời mời'); END;
DROP TRIGGER pty_org_member_mode_no_delete;
CREATE TRIGGER pty_org_member_mode_no_delete BEFORE DELETE ON pty_org_member_mode
WHEN NOT EXISTS (SELECT 1 FROM pty_org_member_mode WHERE rowid = OLD.rowid AND ((org_party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
BEGIN SELECT RAISE(ABORT, 'pty_org_member_mode_append_only: chế độ thành viên chỉ thêm dòng mới'); END;
DROP TRIGGER ctl_service_transfer_price_no_delete;
CREATE TRIGGER ctl_service_transfer_price_no_delete BEFORE DELETE ON ctl_service_transfer_price
WHEN NOT EXISTS (SELECT 1 FROM ctl_service_transfer_price WHERE rowid = OLD.rowid AND ((catalog_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu'))))
BEGIN SELECT RAISE(ABORT, 'ctl_service_transfer_price_append_only: giá gốc phí đưa đón không xoá'); END;
DROP TRIGGER prc_transfer_fee_tier_discount_no_delete;
CREATE TRIGGER prc_transfer_fee_tier_discount_no_delete BEFORE DELETE ON prc_transfer_fee_tier_discount
WHEN NOT EXISTS (SELECT 1 FROM prc_transfer_fee_tier_discount WHERE rowid = OLD.rowid AND ((tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap'))))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: không xoá mức giảm phí đưa đón — đóng hiệu lực'); END;
DROP TRIGGER ctl_sales_pause_no_delete;
CREATE TRIGGER ctl_sales_pause_no_delete BEFORE DELETE ON ctl_sales_pause
WHEN NOT EXISTS (SELECT 1 FROM ctl_sales_pause WHERE rowid = OLD.rowid AND ((catalog_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu')) OR (group_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu'))))
BEGIN SELECT RAISE(ABORT, 'ctl_append_only: không xoá khoảng ngừng bán — bấm Kết thúc'); END;
DROP TRIGGER ctl_service_support_phone_no_delete;
CREATE TRIGGER ctl_service_support_phone_no_delete BEFORE DELETE ON ctl_service_support_phone
WHEN NOT EXISTS (SELECT 1 FROM ctl_service_support_phone WHERE rowid = OLD.rowid AND ((code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu'))))
BEGIN SELECT RAISE(ABORT, 'ctl_service_support_phone_append_only: ô Hotline trên vé không xoá'); END;
DROP TRIGGER ctl_group_ticket_source_no_delete;
CREATE TRIGGER ctl_group_ticket_source_no_delete BEFORE DELETE ON ctl_group_ticket_source
WHEN NOT EXISTS (SELECT 1 FROM ctl_group_ticket_source WHERE rowid = OLD.rowid AND ((group_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu'))))
BEGIN SELECT RAISE(ABORT, 'ctl_group_ticket_source_append_only: ô Vé do ai phát của nhóm không xoá'); END;
DROP TRIGGER bil_service_credit_rule_no_delete;
CREATE TRIGGER bil_service_credit_rule_no_delete BEFORE DELETE ON bil_service_credit_rule
WHEN NOT EXISTS (SELECT 1 FROM bil_service_credit_rule WHERE rowid = OLD.rowid AND ((target_kind = 'SERVICE' AND target_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu')) OR (target_kind = 'GROUP' AND target_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu'))))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: không xoá dấu Trả sau theo dịch vụ — gỡ dấu'); END;
DROP TRIGGER ctl_seasonal_price_no_delete;
CREATE TRIGGER ctl_seasonal_price_no_delete BEFORE DELETE ON ctl_seasonal_price
WHEN NOT EXISTS (SELECT 1 FROM ctl_seasonal_price WHERE rowid = OLD.rowid AND ((catalog_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu')) OR (group_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu'))))
BEGIN SELECT RAISE(ABORT, 'ctl_append_only: không xoá quy tắc giá mùa vụ — bấm Kết thúc'); END;
DROP TRIGGER dk_role_slot_no_delete;
CREATE TRIGGER dk_role_slot_no_delete BEFORE DELETE ON dk_role_slot
WHEN NOT EXISTS (SELECT 1 FROM dk_role_slot WHERE rowid = OLD.rowid AND ((role_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'loai_doi_tac'))))
BEGIN SELECT RAISE(ABORT, 'dk_role_slot_append_only: ô tệp theo vai không xoá'); END;
DROP TRIGGER ord_checkin_service_rule_no_delete;
CREATE TRIGGER ord_checkin_service_rule_no_delete BEFORE DELETE ON ord_checkin_service_rule
WHEN NOT EXISTS (SELECT 1 FROM ord_checkin_service_rule WHERE rowid = OLD.rowid AND ((target_kind = 'SERVICE' AND target_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu')) OR (target_kind = 'GROUP' AND target_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu'))))
BEGIN SELECT RAISE(ABORT, 'ord_append_only: không xoá dấu «Trả lúc check-in» theo dịch vụ — gỡ dấu'); END;
DROP TRIGGER xoa_hs_sua_pty_party;
CREATE TRIGGER xoa_hs_sua_pty_party BEFORE UPDATE ON pty_party
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'ho_so' AND ve.code = OLD.id)
  AND ((EXISTS (SELECT 1 FROM v_pty_party_trash t WHERE t.party_id = OLD.id)
      OR (NEW.merged_into_id IS NOT OLD.merged_into_id AND EXISTS (SELECT 1 FROM v_pty_party_trash t WHERE t.party_id = NEW.merged_into_id)))
  AND NOT (NEW.merged_into_id IS OLD.merged_into_id AND EXISTS (SELECT 1 FROM pty_erasure_request r
    WHERE r.status = 'DA_THUC_HIEN' AND r.decided_at = NEW.updated_at AND r.decided_by = NEW.updated_by AND (r.party_id = OLD.id OR r.party_id = OLD.merged_into_id))))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_hs_sua_pty_person;
CREATE TRIGGER xoa_hs_sua_pty_person BEFORE UPDATE ON pty_person
WHEN NOT EXISTS (SELECT 1 FROM pty_person WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
  AND (EXISTS (SELECT 1 FROM v_pty_party_trash t WHERE t.party_id IN (OLD.party_id, NEW.party_id))
  AND NOT (NEW.party_id IS OLD.party_id AND EXISTS (SELECT 1 FROM pty_erasure_request r
    WHERE r.status = 'DA_THUC_HIEN' AND r.decided_at = NEW.updated_at AND r.decided_by = NEW.updated_by
      AND (r.party_id = OLD.party_id OR r.party_id = (SELECT p.merged_into_id FROM pty_party p WHERE p.id = OLD.party_id)))))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_hs_sua_pty_organization;
CREATE TRIGGER xoa_hs_sua_pty_organization BEFORE UPDATE ON pty_organization
WHEN NOT EXISTS (SELECT 1 FROM pty_organization WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
  AND (EXISTS (SELECT 1 FROM v_pty_party_trash t WHERE t.party_id IN (OLD.party_id, NEW.party_id)))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_hs_sua_pty_person_document;
CREATE TRIGGER xoa_hs_sua_pty_person_document BEFORE UPDATE ON pty_person_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_nguoi' AND ve.code = OLD.id)
  AND (EXISTS (SELECT 1 FROM v_pty_party_trash t WHERE t.party_id IN (OLD.party_id, NEW.party_id))
  AND NOT (NEW.party_id IS OLD.party_id AND EXISTS (SELECT 1 FROM pty_erasure_request r
    WHERE r.status = 'DA_THUC_HIEN' AND r.decided_at = NEW.updated_at AND r.decided_by = NEW.updated_by
      AND (r.party_id = OLD.party_id OR r.party_id = (SELECT p.merged_into_id FROM pty_party p WHERE p.id = OLD.party_id)))))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_hs_sua_pty_organization_document;
CREATE TRIGGER xoa_hs_sua_pty_organization_document BEFORE UPDATE ON pty_organization_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_to_chuc' AND ve.code = OLD.id)
  AND (EXISTS (SELECT 1 FROM v_pty_party_trash t WHERE t.party_id IN (OLD.party_id, NEW.party_id)))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_hs_sua_dk_registration;
CREATE TRIGGER xoa_hs_sua_dk_registration BEFORE UPDATE OF match_party_id, referrer_party_id, org_match_party_id, party_id ON dk_registration
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'phieu_dang_ky' AND ve.code = OLD.id)
  AND ((NEW.match_party_id IS NOT OLD.match_party_id AND EXISTS (SELECT 1 FROM v_pty_party_trash t WHERE t.party_id = NEW.match_party_id))
  OR (NEW.referrer_party_id IS NOT OLD.referrer_party_id AND EXISTS (SELECT 1 FROM v_pty_party_trash t WHERE t.party_id = NEW.referrer_party_id))
  OR (NEW.org_match_party_id IS NOT OLD.org_match_party_id AND EXISTS (SELECT 1 FROM v_pty_party_trash t WHERE t.party_id = NEW.org_match_party_id))
  OR (NEW.party_id IS NOT OLD.party_id AND EXISTS (SELECT 1 FROM v_pty_party_trash t WHERE t.party_id = NEW.party_id)))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_hs_sua_staff;
CREATE TRIGGER xoa_hs_sua_staff BEFORE UPDATE OF party_id ON staff
WHEN NOT EXISTS (SELECT 1 FROM staff WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
  AND (NEW.party_id IS NOT OLD.party_id AND EXISTS (SELECT 1 FROM v_pty_party_trash t WHERE t.party_id = NEW.party_id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_tk_khong_mo_lai;
CREATE TRIGGER xoa_tk_khong_mo_lai BEFORE UPDATE OF active ON staff
WHEN NOT EXISTS (SELECT 1 FROM staff WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
  AND (NEW.active = 1 AND EXISTS (SELECT 1 FROM v_stf_staff_trash t WHERE t.staff_id = OLD.id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_tk_sua;
CREATE TRIGGER xoa_tk_sua BEFORE UPDATE ON staff
WHEN NOT EXISTS (SELECT 1 FROM staff WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
  AND ((NEW.phone IS NOT OLD.phone OR NEW.party_id IS NOT OLD.party_id) AND EXISTS (SELECT 1 FROM v_stf_staff_trash t WHERE t.staff_id = OLD.id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_muc_trash_no_delete;
CREATE TRIGGER xoa_muc_trash_no_delete BEFORE DELETE ON prc_commission_rule_trash
WHEN NOT EXISTS (SELECT 1 FROM prc_commission_rule_trash WHERE rowid = OLD.rowid AND ((rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND catalog_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu'))) OR (rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND group_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu'))) OR (rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap'))) OR (rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_role_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'loai_doi_tac'))) OR (rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so')))))
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng Thùng rác, lịch sử xoá và khôi phục được giữ mãi'); END;
DROP TRIGGER xoa_dv_sua_catalog_override;
CREATE TRIGGER xoa_dv_sua_catalog_override BEFORE UPDATE ON catalog_override
WHEN NOT EXISTS (SELECT 1 FROM catalog_override WHERE rowid = OLD.rowid AND ((code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu'))))
  AND (EXISTS (SELECT 1 FROM v_ctl_service_trash t WHERE t.catalog_code IN (OLD.code, NEW.code)))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_ld_sua_pty_role_type;
CREATE TRIGGER xoa_ld_sua_pty_role_type BEFORE UPDATE ON pty_role_type
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'loai_doi_tac' AND ve.code = OLD.code)
  AND (EXISTS (SELECT 1 FROM v_pty_role_type_trash t WHERE t.role_type_code IN (OLD.code, NEW.code))
  AND (NEW.code IS NOT OLD.code OR NEW.active <> 0 OR NEW.name IS NOT OLD.name OR NEW.note IS NOT OLD.note))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_cap_sua_prc_rate_tier;
CREATE TRIGGER xoa_cap_sua_prc_rate_tier BEFORE UPDATE ON prc_rate_tier
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'cap' AND ve.code = OLD.code)
  AND (EXISTS (SELECT 1 FROM v_prc_rate_tier_trash t WHERE t.tier_code IN (OLD.code, NEW.code))
  AND (NEW.code IS NOT OLD.code OR NEW.active <> 0 OR NEW.name IS NOT OLD.name OR NEW.name_key IS NOT OLD.name_key OR NEW.note IS NOT OLD.note))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_muc_sua_prc_commission_rule;
CREATE TRIGGER xoa_muc_sua_prc_commission_rule BEFORE UPDATE ON prc_commission_rule
WHEN NOT (EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'muc' AND ve.code = OLD.id) OR EXISTS (SELECT 1 FROM prc_commission_rule WHERE rowid = OLD.rowid AND ((replaces_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND catalog_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu'))) OR (replaces_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND group_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu'))) OR (replaces_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'muc')) OR (replaces_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap'))) OR (replaces_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_role_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'loai_doi_tac'))) OR (replaces_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))))
  AND (EXISTS (SELECT 1 FROM v_prc_commission_rule_trash t WHERE t.rule_id = OLD.id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_ld_sua_dk_registration;
CREATE TRIGGER xoa_ld_sua_dk_registration BEFORE UPDATE OF role_code, org_role_code ON dk_registration
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'phieu_dang_ky' AND ve.code = OLD.id)
  AND ((NEW.role_code IS NOT OLD.role_code AND EXISTS (SELECT 1 FROM v_pty_role_type_trash t WHERE t.role_type_code = NEW.role_code))
  OR (NEW.org_role_code IS NOT OLD.org_role_code AND EXISTS (SELECT 1 FROM v_pty_role_type_trash t WHERE t.role_type_code = NEW.org_role_code)))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER vc_vehicle_khong_sua_da_xoa;
CREATE TRIGGER vc_vehicle_khong_sua_da_xoa BEFORE UPDATE ON vc_vehicle
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'xe' AND ve.code = OLD.id)
  AND (EXISTS (SELECT 1 FROM vc_vehicle_trash t WHERE t.restored_at IS NULL AND t.vehicle_id IN (OLD.id, NEW.id)))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER vc_trip_khong_doi_sang_xe_da_xoa;
CREATE TRIGGER vc_trip_khong_doi_sang_xe_da_xoa BEFORE UPDATE OF vehicle_id ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.vehicle_id IS NOT OLD.vehicle_id AND EXISTS (SELECT 1 FROM vc_vehicle_trash t WHERE t.restored_at IS NULL AND t.vehicle_id = NEW.vehicle_id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER vc_vehicle_document_trash_no_delete;
CREATE TRIGGER vc_vehicle_document_trash_no_delete BEFORE DELETE ON vc_vehicle_document_trash
WHEN NOT EXISTS (SELECT 1 FROM vc_vehicle_document_trash WHERE rowid = OLD.rowid AND ((vehicle_document_id IN (SELECT id FROM vc_vehicle_document WHERE purged_at IS NULL AND vehicle_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'xe')))))
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng dấu đã xoá, lịch sử xoá và khôi phục được giữ mãi'); END;
DROP TRIGGER vc_vehicle_document_khong_sua_da_xoa;
CREATE TRIGGER vc_vehicle_document_khong_sua_da_xoa BEFORE UPDATE ON vc_vehicle_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_xe' AND ve.code = OLD.id)
  AND (EXISTS (SELECT 1 FROM vc_vehicle_document_trash t WHERE t.restored_at IS NULL AND t.vehicle_document_id IN (OLD.id, NEW.id))
  OR EXISTS (SELECT 1 FROM vc_vehicle_trash t WHERE t.restored_at IS NULL AND t.vehicle_id IN (OLD.vehicle_id, NEW.vehicle_id)))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_gtn_trash_no_delete;
CREATE TRIGGER xoa_gtn_trash_no_delete BEFORE DELETE ON pty_person_document_trash
WHEN NOT EXISTS (SELECT 1 FROM pty_person_document_trash WHERE rowid = OLD.rowid AND ((person_document_id IN (SELECT id FROM pty_person_document WHERE purged_at IS NULL AND party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so')))))
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng dấu đã xoá, lịch sử xoá và khôi phục được giữ mãi'); END;
DROP TRIGGER xoa_gtn_sua_pty_person_document;
CREATE TRIGGER xoa_gtn_sua_pty_person_document BEFORE UPDATE ON pty_person_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_nguoi' AND ve.code = OLD.id)
  AND (EXISTS (SELECT 1 FROM v_pty_person_document_trash t WHERE t.person_document_id IN (OLD.id, NEW.id))
  AND NOT (NEW.id IS OLD.id AND NEW.party_id IS OLD.party_id AND OLD.erased_at IS NULL AND NEW.erased_at IS NOT NULL
    AND EXISTS (SELECT 1 FROM pty_erasure_request r
      WHERE r.status = 'DA_THUC_HIEN' AND r.decided_at = NEW.updated_at AND r.decided_by = NEW.updated_by
        AND (r.party_id = OLD.party_id OR r.party_id = (SELECT p.merged_into_id FROM pty_party p WHERE p.id = OLD.party_id)))))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_gtt_trash_no_delete;
CREATE TRIGGER xoa_gtt_trash_no_delete BEFORE DELETE ON pty_organization_document_trash
WHEN NOT EXISTS (SELECT 1 FROM pty_organization_document_trash WHERE rowid = OLD.rowid AND ((organization_document_id IN (SELECT id FROM pty_organization_document WHERE purged_at IS NULL AND party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so')))))
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng dấu đã xoá, lịch sử xoá và khôi phục được giữ mãi'); END;
DROP TRIGGER xoa_gtt_sua_pty_organization_document;
CREATE TRIGGER xoa_gtt_sua_pty_organization_document BEFORE UPDATE ON pty_organization_document
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_to_chuc' AND ve.code = OLD.id)
  AND (EXISTS (SELECT 1 FROM v_pty_organization_document_trash t WHERE t.organization_document_id IN (OLD.id, NEW.id)))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_dd_sua_loc_location;
CREATE TRIGGER xoa_dd_sua_loc_location BEFORE UPDATE ON loc_location
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'dia_diem' AND ve.code = OLD.id)
  AND (EXISTS (SELECT 1 FROM v_loc_location_trash t WHERE t.location_id IN (OLD.id, NEW.id)))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER dk_submission_org_no_delete;
CREATE TRIGGER dk_submission_org_no_delete BEFORE DELETE ON dk_submission_org
WHEN NOT EXISTS (SELECT 1 FROM dk_submission_org WHERE rowid = OLD.rowid AND ((registration_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'phieu_dang_ky'))))
BEGIN SELECT RAISE(ABORT, 'dk_submission_org_content: phần tổ chức của bản khai không xoá'); END;
DROP TRIGGER loc_destination_mac_dinh_luon_bat;
CREATE TRIGGER loc_destination_mac_dinh_luon_bat BEFORE UPDATE OF active ON loc_destination
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'diem_den' AND ve.code = OLD.code)
  AND (OLD.is_default = 1 AND NEW.active = 0)
BEGIN
  SELECT RAISE(ABORT, 'loc_destination_mac_dinh_luon_bat: điểm đến mặc định luôn bật.');
END;
DROP TRIGGER loc_destination_co_mac_dinh_khong_doi;
CREATE TRIGGER loc_destination_co_mac_dinh_khong_doi BEFORE UPDATE OF is_default ON loc_destination
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'diem_den' AND ve.code = OLD.code)
  AND (NEW.is_default IS NOT OLD.is_default)
BEGIN
  SELECT RAISE(ABORT, 'loc_destination_co_mac_dinh_khong_doi: cờ mặc định của điểm đến không chuyển được.');
END;
DROP TRIGGER ctl_group_destination_co_that_upd;
CREATE TRIGGER ctl_group_destination_co_that_upd BEFORE UPDATE OF destination_code ON ctl_group
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'nhom_dich_vu' AND ve.code = OLD.code)
  AND (NOT EXISTS (SELECT 1 FROM v_loc_destination d WHERE d.code = NEW.destination_code))
BEGIN
  SELECT RAISE(ABORT, 'ctl_group_destination_co_that: điểm đến của nhóm không có trong danh sách điểm đến.');
END;
DROP TRIGGER loc_location_destination_co_that_upd;
CREATE TRIGGER loc_location_destination_co_that_upd BEFORE UPDATE OF destination_code ON loc_location
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'dia_diem' AND ve.code = OLD.id)
  AND (NOT EXISTS (SELECT 1 FROM v_loc_destination d WHERE d.code = NEW.destination_code))
BEGIN
  SELECT RAISE(ABORT, 'loc_location_destination_co_that: điểm đến của địa điểm không có trong danh sách điểm đến.');
END;
DROP TRIGGER vc_trip_identity;
CREATE TRIGGER vc_trip_identity BEFORE UPDATE ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.id IS NOT OLD.id OR NEW.code IS NOT OLD.code OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
  OR NEW.destination_code IS NOT OLD.destination_code)
BEGIN SELECT RAISE(ABORT, 'lc04_identity: không đổi mã, mốc tạo của chuyến'); END;
DROP TRIGGER pty_post_review_mark_no_delete;
CREATE TRIGGER pty_post_review_mark_no_delete BEFORE DELETE ON pty_post_review_mark
WHEN NOT EXISTS (SELECT 1 FROM pty_post_review_mark WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
BEGIN SELECT RAISE(ABORT, 'pty_post_review_append_only: dấu chờ hậu kiểm không xoá'); END;
DROP TRIGGER dk_post_review_no_delete;
CREATE TRIGGER dk_post_review_no_delete BEFORE DELETE ON dk_post_review
WHEN NOT EXISTS (SELECT 1 FROM dk_post_review WHERE rowid = OLD.rowid AND ((registration_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'phieu_dang_ky'))))
BEGIN SELECT RAISE(ABORT, 'dk_append_only: kết luận hậu kiểm không xoá'); END;
DROP TRIGGER dk_trash_restore_once;
CREATE TRIGGER dk_trash_restore_once BEFORE UPDATE ON dk_registration_trash
WHEN NOT EXISTS (SELECT 1 FROM dk_registration_trash WHERE rowid = OLD.rowid AND ((identity_id IS NOT NULL AND registration_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'phieu_dang_ky'))))
  AND (OLD.restored_at IS NOT NULL OR NEW.restored_at IS NULL
  OR NEW.id IS NOT OLD.id OR NEW.registration_id IS NOT OLD.registration_id OR NEW.identity_id IS NOT OLD.identity_id
  OR NEW.deleted_at IS NOT OLD.deleted_at OR NEW.deleted_by IS NOT OLD.deleted_by OR NEW.reason IS NOT OLD.reason
  OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by)
BEGIN SELECT RAISE(ABORT, 'dk_trash_restore_once: dấu xoá phiếu chỉ đóng một lần'); END;
DROP TRIGGER dk_registration_trash_frozen;
CREATE TRIGGER dk_registration_trash_frozen BEFORE UPDATE ON dk_registration
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'phieu_dang_ky' AND ve.code = OLD.id)
  AND (EXISTS (SELECT 1 FROM dk_registration_trash t WHERE t.registration_id = NEW.id AND t.restored_at IS NULL)
  AND ((NEW.status IS NOT OLD.status AND NEW.status IS NOT 'HET_HAN') OR NEW.current_version IS NOT OLD.current_version))
BEGIN SELECT RAISE(ABORT, 'dk_registration_da_xoa: phiếu đã ở Thùng rác'); END;
DROP TRIGGER ctl_price_policy_no_delete;
CREATE TRIGGER ctl_price_policy_no_delete BEFORE DELETE ON ctl_price_policy
WHEN NOT EXISTS (SELECT 1 FROM ctl_price_policy WHERE rowid = OLD.rowid AND ((group_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu'))))
BEGIN SELECT RAISE(ABORT, 'ctl_append_only: không xoá chính sách giá — bấm Kết thúc'); END;
DROP TRIGGER ctl_price_policy_line_no_delete;
CREATE TRIGGER ctl_price_policy_line_no_delete BEFORE DELETE ON ctl_price_policy_line
WHEN NOT EXISTS (SELECT 1 FROM ctl_price_policy_line WHERE rowid = OLD.rowid AND ((catalog_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu')) OR (policy_id IN (SELECT id FROM ctl_price_policy WHERE group_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu')))))
BEGIN SELECT RAISE(ABORT, 'ctl_append_only: không xoá dòng giá của chính sách — kết thúc chính sách rồi đặt lại'); END;
DROP TRIGGER vc_trip_khong_sua_da_xoa;
CREATE TRIGGER vc_trip_khong_sua_da_xoa BEFORE UPDATE ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (EXISTS (SELECT 1 FROM vc_trip_trash t WHERE t.restored_at IS NULL AND t.trip_id IN (OLD.id, NEW.id)))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_dden_sua_loc_destination;
CREATE TRIGGER xoa_dden_sua_loc_destination BEFORE UPDATE ON loc_destination
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'diem_den' AND ve.code = OLD.code)
  AND (EXISTS (SELECT 1 FROM v_loc_destination_trash t WHERE t.destination_code IN (OLD.code, NEW.code)))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_dden_sua_loc_location;
CREATE TRIGGER xoa_dden_sua_loc_location BEFORE UPDATE OF destination_code ON loc_location
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'dia_diem' AND ve.code = OLD.id)
  AND (NEW.destination_code IS NOT OLD.destination_code AND EXISTS (SELECT 1 FROM v_loc_destination_trash t WHERE t.destination_code = NEW.destination_code))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_dden_sua_ctl_group;
CREATE TRIGGER xoa_dden_sua_ctl_group BEFORE UPDATE OF destination_code ON ctl_group
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'nhom_dich_vu' AND ve.code = OLD.code)
  AND (NEW.destination_code IS NOT OLD.destination_code AND EXISTS (SELECT 1 FROM v_loc_destination_trash t WHERE t.destination_code = NEW.destination_code))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_kv_sua_loc_zone;
CREATE TRIGGER xoa_kv_sua_loc_zone BEFORE UPDATE ON loc_zone
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'khu_vuc' AND ve.code = OLD.code)
  AND (EXISTS (SELECT 1 FROM v_loc_zone_trash t WHERE t.zone_code IN (OLD.code, NEW.code)))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_nhom_sua_ctl_group;
CREATE TRIGGER xoa_nhom_sua_ctl_group BEFORE UPDATE ON ctl_group
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'nhom_dich_vu' AND ve.code = OLD.code)
  AND (EXISTS (SELECT 1 FROM v_ctl_group_trash t WHERE t.group_code IN (OLD.code, NEW.code)))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER xoa_ddv_sua_ctl_attribute;
CREATE TRIGGER xoa_ddv_sua_ctl_attribute BEFORE UPDATE ON ctl_attribute
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'dac_diem' AND ve.code = OLD.code)
  AND (EXISTS (SELECT 1 FROM v_ctl_attribute_trash t WHERE t.attribute_code IN (OLD.code, NEW.code)))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER vc_trip_allocation_no_delete;
CREATE TRIGGER vc_trip_allocation_no_delete BEFORE DELETE ON vc_trip_allocation
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_allocation WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
  AND (NOT EXISTS (SELECT 1 FROM v_ord_purge_leg ve WHERE ve.leg_id = OLD.leg_id))
BEGIN SELECT RAISE(ABORT, 'lc04_no_delete: suất không xoá — đóng dòng'); END;
DROP TRIGGER vc_trip_manifest_no_delete;
CREATE TRIGGER vc_trip_manifest_no_delete BEFORE DELETE ON vc_trip_manifest
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_manifest WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
  AND (NOT EXISTS (SELECT 1 FROM vc_trip_allocation s JOIN v_ord_purge_leg ve ON ve.leg_id = s.leg_id WHERE s.id = OLD.allocation_id))
BEGIN SELECT RAISE(ABORT, 'vc_trip_append_only: bản chốt danh sách không xoá'); END;
DROP TRIGGER bil_credit_reminder_no_delete;
CREATE TRIGGER bil_credit_reminder_no_delete BEFORE DELETE ON bil_credit_reminder
WHEN NOT EXISTS (SELECT 1 FROM bil_credit_reminder WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
  AND (NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: tin nhắc trả sau đã gửi không xoá'); END;

CREATE TRIGGER catalog_item_xoa_han_can_ve BEFORE UPDATE OF purged_at ON catalog_item
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'dich_vu' AND ve.code = OLD.code)
  OR NOT EXISTS (SELECT 1 FROM ctl_service_trash t WHERE t.catalog_code = OLD.code AND t.restored_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: dấu đã xoá hẳn chỉ ghi một lần, khi có vé và bản ghi đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER catalog_item_xoa_han_chen BEFORE INSERT ON catalog_item WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER catalog_item_xoa_han_dong_cung BEFORE UPDATE ON catalog_item WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER ctl_service_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON ctl_service_trash WHEN EXISTS (SELECT 1 FROM catalog_item g WHERE g.code = OLD.catalog_code AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: bản ghi đã xoá hẳn, không khôi phục được'); END;
CREATE TRIGGER ctl_group_xoa_han_can_ve BEFORE UPDATE OF purged_at ON ctl_group
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'nhom_dich_vu' AND ve.code = OLD.code)
  OR NOT EXISTS (SELECT 1 FROM ctl_group_trash t WHERE t.group_code = OLD.code AND t.restored_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: dấu đã xoá hẳn chỉ ghi một lần, khi có vé và bản ghi đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER ctl_group_xoa_han_chen BEFORE INSERT ON ctl_group WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER ctl_group_xoa_han_dong_cung BEFORE UPDATE ON ctl_group WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER ctl_group_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON ctl_group_trash WHEN EXISTS (SELECT 1 FROM ctl_group g WHERE g.code = OLD.group_code AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: bản ghi đã xoá hẳn, không khôi phục được'); END;
CREATE TRIGGER ctl_attribute_xoa_han_can_ve BEFORE UPDATE OF purged_at ON ctl_attribute
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'dac_diem' AND ve.code = OLD.code)
  OR NOT EXISTS (SELECT 1 FROM ctl_attribute_trash t WHERE t.attribute_code = OLD.code AND t.restored_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: dấu đã xoá hẳn chỉ ghi một lần, khi có vé và bản ghi đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER ctl_attribute_xoa_han_chen BEFORE INSERT ON ctl_attribute WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER ctl_attribute_xoa_han_dong_cung BEFORE UPDATE ON ctl_attribute WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER ctl_attribute_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON ctl_attribute_trash WHEN EXISTS (SELECT 1 FROM ctl_attribute g WHERE g.code = OLD.attribute_code AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: bản ghi đã xoá hẳn, không khôi phục được'); END;
CREATE TRIGGER prc_commission_rule_xoa_han_can_ve BEFORE UPDATE OF purged_at ON prc_commission_rule
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'muc' AND ve.code = OLD.id)
  OR NOT EXISTS (SELECT 1 FROM prc_commission_rule_trash t WHERE t.rule_id = OLD.id AND t.restored_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: dấu đã xoá hẳn chỉ ghi một lần, khi có vé và bản ghi đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER prc_commission_rule_xoa_han_chen BEFORE INSERT ON prc_commission_rule WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER prc_commission_rule_xoa_han_dong_cung BEFORE UPDATE ON prc_commission_rule WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER prc_commission_rule_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON prc_commission_rule_trash WHEN EXISTS (SELECT 1 FROM prc_commission_rule g WHERE g.id = OLD.rule_id AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: bản ghi đã xoá hẳn, không khôi phục được'); END;
CREATE TRIGGER prc_rate_tier_xoa_han_can_ve BEFORE UPDATE OF purged_at ON prc_rate_tier
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'cap' AND ve.code = OLD.code)
  OR NOT EXISTS (SELECT 1 FROM prc_rate_tier_trash t WHERE t.tier_code = OLD.code AND t.restored_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: dấu đã xoá hẳn chỉ ghi một lần, khi có vé và bản ghi đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER prc_rate_tier_xoa_han_chen BEFORE INSERT ON prc_rate_tier WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER prc_rate_tier_xoa_han_dong_cung BEFORE UPDATE ON prc_rate_tier WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER prc_rate_tier_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON prc_rate_tier_trash WHEN EXISTS (SELECT 1 FROM prc_rate_tier g WHERE g.code = OLD.tier_code AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: bản ghi đã xoá hẳn, không khôi phục được'); END;
CREATE TRIGGER pty_role_type_xoa_han_can_ve BEFORE UPDATE OF purged_at ON pty_role_type
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'loai_doi_tac' AND ve.code = OLD.code)
  OR NOT EXISTS (SELECT 1 FROM pty_role_type_trash t WHERE t.role_type_code = OLD.code AND t.restored_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: dấu đã xoá hẳn chỉ ghi một lần, khi có vé và bản ghi đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER pty_role_type_xoa_han_chen BEFORE INSERT ON pty_role_type WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER pty_role_type_xoa_han_dong_cung BEFORE UPDATE ON pty_role_type WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER pty_role_type_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON pty_role_type_trash WHEN EXISTS (SELECT 1 FROM pty_role_type g WHERE g.code = OLD.role_type_code AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: bản ghi đã xoá hẳn, không khôi phục được'); END;
CREATE TRIGGER pty_party_xoa_han_can_ve BEFORE UPDATE OF purged_at ON pty_party
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'ho_so' AND ve.code = OLD.id)
  OR NOT EXISTS (SELECT 1 FROM pty_party_trash t WHERE t.party_id = OLD.id AND t.restored_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: dấu đã xoá hẳn chỉ ghi một lần, khi có vé và bản ghi đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER pty_party_xoa_han_chen BEFORE INSERT ON pty_party WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER pty_party_xoa_han_dong_cung BEFORE UPDATE ON pty_party WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER pty_party_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON pty_party_trash WHEN EXISTS (SELECT 1 FROM pty_party g WHERE g.id = OLD.party_id AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: bản ghi đã xoá hẳn, không khôi phục được'); END;
CREATE TRIGGER pty_person_document_xoa_han_can_ve BEFORE UPDATE OF purged_at ON pty_person_document
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_nguoi' AND ve.code = OLD.id)
  OR NOT EXISTS (SELECT 1 FROM pty_person_document_trash t WHERE t.person_document_id = OLD.id AND t.restored_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: dấu đã xoá hẳn chỉ ghi một lần, khi có vé và bản ghi đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER pty_person_document_xoa_han_chen BEFORE INSERT ON pty_person_document WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER pty_person_document_xoa_han_dong_cung BEFORE UPDATE ON pty_person_document WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER pty_person_document_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON pty_person_document_trash WHEN EXISTS (SELECT 1 FROM pty_person_document g WHERE g.id = OLD.person_document_id AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: bản ghi đã xoá hẳn, không khôi phục được'); END;
CREATE TRIGGER pty_organization_document_xoa_han_can_ve BEFORE UPDATE OF purged_at ON pty_organization_document
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_to_chuc' AND ve.code = OLD.id)
  OR NOT EXISTS (SELECT 1 FROM pty_organization_document_trash t WHERE t.organization_document_id = OLD.id AND t.restored_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: dấu đã xoá hẳn chỉ ghi một lần, khi có vé và bản ghi đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER pty_organization_document_xoa_han_chen BEFORE INSERT ON pty_organization_document WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER pty_organization_document_xoa_han_dong_cung BEFORE UPDATE ON pty_organization_document WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER pty_organization_document_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON pty_organization_document_trash WHEN EXISTS (SELECT 1 FROM pty_organization_document g WHERE g.id = OLD.organization_document_id AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: bản ghi đã xoá hẳn, không khôi phục được'); END;
CREATE TRIGGER dk_registration_xoa_han_can_ve BEFORE UPDATE OF purged_at ON dk_registration
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'phieu_dang_ky' AND ve.code = OLD.id)
  OR NOT EXISTS (SELECT 1 FROM dk_registration_trash t WHERE t.registration_id = OLD.id AND t.restored_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: dấu đã xoá hẳn chỉ ghi một lần, khi có vé và bản ghi đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER dk_registration_xoa_han_chen BEFORE INSERT ON dk_registration WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER dk_registration_xoa_han_dong_cung BEFORE UPDATE ON dk_registration WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER dk_registration_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON dk_registration_trash WHEN EXISTS (SELECT 1 FROM dk_registration g WHERE g.id = OLD.registration_id AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: bản ghi đã xoá hẳn, không khôi phục được'); END;
CREATE TRIGGER vc_vehicle_xoa_han_can_ve BEFORE UPDATE OF purged_at ON vc_vehicle
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'xe' AND ve.code = OLD.id)
  OR NOT EXISTS (SELECT 1 FROM vc_vehicle_trash t WHERE t.vehicle_id = OLD.id AND t.restored_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: dấu đã xoá hẳn chỉ ghi một lần, khi có vé và bản ghi đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER vc_vehicle_xoa_han_chen BEFORE INSERT ON vc_vehicle WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER vc_vehicle_xoa_han_dong_cung BEFORE UPDATE ON vc_vehicle WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER vc_vehicle_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON vc_vehicle_trash WHEN EXISTS (SELECT 1 FROM vc_vehicle g WHERE g.id = OLD.vehicle_id AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: bản ghi đã xoá hẳn, không khôi phục được'); END;
CREATE TRIGGER vc_vehicle_document_xoa_han_can_ve BEFORE UPDATE OF purged_at ON vc_vehicle_document
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'giay_to_xe' AND ve.code = OLD.id)
  OR NOT EXISTS (SELECT 1 FROM vc_vehicle_document_trash t WHERE t.vehicle_document_id = OLD.id AND t.restored_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: dấu đã xoá hẳn chỉ ghi một lần, khi có vé và bản ghi đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER vc_vehicle_document_xoa_han_chen BEFORE INSERT ON vc_vehicle_document WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER vc_vehicle_document_xoa_han_dong_cung BEFORE UPDATE ON vc_vehicle_document WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER vc_vehicle_document_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON vc_vehicle_document_trash WHEN EXISTS (SELECT 1 FROM vc_vehicle_document g WHERE g.id = OLD.vehicle_document_id AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: bản ghi đã xoá hẳn, không khôi phục được'); END;
CREATE TRIGGER loc_location_xoa_han_can_ve BEFORE UPDATE OF purged_at ON loc_location
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'dia_diem' AND ve.code = OLD.id)
  OR NOT EXISTS (SELECT 1 FROM loc_location_trash t WHERE t.location_id = OLD.id AND t.restored_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: dấu đã xoá hẳn chỉ ghi một lần, khi có vé và bản ghi đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER loc_location_xoa_han_chen BEFORE INSERT ON loc_location WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER loc_location_xoa_han_dong_cung BEFORE UPDATE ON loc_location WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER loc_location_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON loc_location_trash WHEN EXISTS (SELECT 1 FROM loc_location g WHERE g.id = OLD.location_id AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: bản ghi đã xoá hẳn, không khôi phục được'); END;
CREATE TRIGGER loc_zone_xoa_han_can_ve BEFORE UPDATE OF purged_at ON loc_zone
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'khu_vuc' AND ve.code = OLD.code)
  OR NOT EXISTS (SELECT 1 FROM loc_zone_trash t WHERE t.zone_code = OLD.code AND t.restored_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: dấu đã xoá hẳn chỉ ghi một lần, khi có vé và bản ghi đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER loc_zone_xoa_han_chen BEFORE INSERT ON loc_zone WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER loc_zone_xoa_han_dong_cung BEFORE UPDATE ON loc_zone WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER loc_zone_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON loc_zone_trash WHEN EXISTS (SELECT 1 FROM loc_zone g WHERE g.code = OLD.zone_code AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: bản ghi đã xoá hẳn, không khôi phục được'); END;
CREATE TRIGGER loc_destination_xoa_han_can_ve BEFORE UPDATE OF purged_at ON loc_destination
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'diem_den' AND ve.code = OLD.code)
  OR NOT EXISTS (SELECT 1 FROM loc_destination_trash t WHERE t.destination_code = OLD.code AND t.restored_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: dấu đã xoá hẳn chỉ ghi một lần, khi có vé và bản ghi đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER loc_destination_xoa_han_chen BEFORE INSERT ON loc_destination WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER loc_destination_xoa_han_dong_cung BEFORE UPDATE ON loc_destination WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER loc_destination_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON loc_destination_trash WHEN EXISTS (SELECT 1 FROM loc_destination g WHERE g.code = OLD.destination_code AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: bản ghi đã xoá hẳn, không khôi phục được'); END;
CREATE TRIGGER vc_trip_xoa_han_can_ve BEFORE UPDATE OF purged_at ON vc_trip
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  OR NOT EXISTS (SELECT 1 FROM vc_trip_trash t WHERE t.trip_id = OLD.id AND t.restored_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: dấu đã xoá hẳn chỉ ghi một lần, khi có vé và bản ghi đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER vc_trip_xoa_han_chen BEFORE INSERT ON vc_trip WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER vc_trip_xoa_han_dong_cung BEFORE UPDATE ON vc_trip WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER vc_trip_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON vc_trip_trash WHEN EXISTS (SELECT 1 FROM vc_trip g WHERE g.id = OLD.trip_id AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: bản ghi đã xoá hẳn, không khôi phục được'); END;
CREATE TRIGGER staff_xoa_han_can_ve BEFORE UPDATE OF purged_at ON staff
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR OLD.active <> 0 OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'ho_so' AND ve.code = OLD.party_id)
  OR NOT EXISTS (SELECT 1 FROM stf_staff_trash t WHERE t.staff_id = OLD.id AND t.restored_at IS NULL) OR EXISTS (SELECT 1 FROM v_stf_tai_khoan_goc g WHERE g.staff_id = OLD.id))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: chỉ ghi rỗng tài khoản đã ngưng, đang ở dữ liệu đã xoá, không phải tài khoản gốc'); END;
CREATE TRIGGER staff_xoa_han_chen BEFORE INSERT ON staff WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER staff_xoa_han_dong_cung BEFORE UPDATE ON staff WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER stf_staff_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON stf_staff_trash WHEN EXISTS (SELECT 1 FROM staff g WHERE g.id = OLD.staff_id AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: tài khoản đã xoá hẳn, không khôi phục được'); END;
