-- Migration 0245 — phần tiếp của 0244 (ADR-0291): dựng lại 74 trigger của van-chuyen, dang-ky, orders, billing, NGUYÊN VĂN cộng vế «trừ khi có vé».
-- Tách tệp vì D1 không nhận một tệp quá khoảng 100 KB. DỰNG BẰNG MÁY: scripts/xoa-han/sinh.mjs.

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
DROP TRIGGER bil_credit_limit_no_delete;
CREATE TRIGGER bil_credit_limit_no_delete BEFORE DELETE ON bil_credit_limit
WHEN NOT EXISTS (SELECT 1 FROM bil_credit_limit WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: không xoá hạn mức trả sau — đóng hiệu lực'); END;
DROP TRIGGER bil_credit_guard_no_delete;
CREATE TRIGGER bil_credit_guard_no_delete BEFORE DELETE ON bil_credit_guard
WHEN NOT EXISTS (SELECT 1 FROM bil_credit_guard WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: không xoá dòng phiên bản hạn mức'); END;
DROP TRIGGER bil_credit_tier_default_no_delete;
CREATE TRIGGER bil_credit_tier_default_no_delete BEFORE DELETE ON bil_credit_tier_default
WHEN NOT EXISTS (SELECT 1 FROM bil_credit_tier_default WHERE rowid = OLD.rowid AND ((tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap'))))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: không xoá số gợi ý theo cấp — sửa số'); END;
DROP TRIGGER vc_trip_departure_waiver_no_delete;
CREATE TRIGGER vc_trip_departure_waiver_no_delete BEFORE DELETE ON vc_trip_departure_waiver
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_departure_waiver WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
BEGIN SELECT RAISE(ABORT, 'vc_trip_append_only: dòng cho phép chạy thiếu giấy tờ không xoá'); END;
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
DROP TRIGGER bil_service_credit_rule_no_delete;
CREATE TRIGGER bil_service_credit_rule_no_delete BEFORE DELETE ON bil_service_credit_rule
WHEN NOT EXISTS (SELECT 1 FROM bil_service_credit_rule WHERE rowid = OLD.rowid AND ((target_kind = 'SERVICE' AND target_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu')) OR (target_kind = 'GROUP' AND target_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu'))))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: không xoá dấu Trả sau theo dịch vụ — gỡ dấu'); END;
DROP TRIGGER dk_role_slot_no_delete;
CREATE TRIGGER dk_role_slot_no_delete BEFORE DELETE ON dk_role_slot
WHEN NOT EXISTS (SELECT 1 FROM dk_role_slot WHERE rowid = OLD.rowid AND ((role_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'loai_doi_tac'))))
BEGIN SELECT RAISE(ABORT, 'dk_role_slot_append_only: ô tệp theo vai không xoá'); END;
DROP TRIGGER ord_checkin_service_rule_no_delete;
CREATE TRIGGER ord_checkin_service_rule_no_delete BEFORE DELETE ON ord_checkin_service_rule
WHEN NOT EXISTS (SELECT 1 FROM ord_checkin_service_rule WHERE rowid = OLD.rowid AND ((target_kind = 'SERVICE' AND target_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu')) OR (target_kind = 'GROUP' AND target_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu'))))
BEGIN SELECT RAISE(ABORT, 'ord_append_only: không xoá dấu «Trả lúc check-in» theo dịch vụ — gỡ dấu'); END;
DROP TRIGGER xoa_hs_sua_dk_registration;
CREATE TRIGGER xoa_hs_sua_dk_registration BEFORE UPDATE OF match_party_id, referrer_party_id, org_match_party_id, party_id ON dk_registration
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'phieu_dang_ky' AND ve.code = OLD.id)
  AND ((NEW.match_party_id IS NOT OLD.match_party_id AND EXISTS (SELECT 1 FROM v_pty_party_trash t WHERE t.party_id = NEW.match_party_id))
  OR (NEW.referrer_party_id IS NOT OLD.referrer_party_id AND EXISTS (SELECT 1 FROM v_pty_party_trash t WHERE t.party_id = NEW.referrer_party_id))
  OR (NEW.org_match_party_id IS NOT OLD.org_match_party_id AND EXISTS (SELECT 1 FROM v_pty_party_trash t WHERE t.party_id = NEW.org_match_party_id))
  OR (NEW.party_id IS NOT OLD.party_id AND EXISTS (SELECT 1 FROM v_pty_party_trash t WHERE t.party_id = NEW.party_id)))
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
DROP TRIGGER dk_submission_org_no_delete;
CREATE TRIGGER dk_submission_org_no_delete BEFORE DELETE ON dk_submission_org
WHEN NOT EXISTS (SELECT 1 FROM dk_submission_org WHERE rowid = OLD.rowid AND ((registration_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'phieu_dang_ky'))))
BEGIN SELECT RAISE(ABORT, 'dk_submission_org_content: phần tổ chức của bản khai không xoá'); END;
DROP TRIGGER vc_trip_identity;
CREATE TRIGGER vc_trip_identity BEFORE UPDATE ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (NEW.id IS NOT OLD.id OR NEW.code IS NOT OLD.code OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
  OR NEW.destination_code IS NOT OLD.destination_code)
BEGIN SELECT RAISE(ABORT, 'lc04_identity: không đổi mã, mốc tạo của chuyến'); END;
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
DROP TRIGGER vc_trip_khong_sua_da_xoa;
CREATE TRIGGER vc_trip_khong_sua_da_xoa BEFORE UPDATE ON vc_trip
WHEN NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'chuyen_xe' AND ve.code = OLD.id)
  AND (EXISTS (SELECT 1 FROM vc_trip_trash t WHERE t.restored_at IS NULL AND t.trip_id IN (OLD.id, NEW.id)))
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
