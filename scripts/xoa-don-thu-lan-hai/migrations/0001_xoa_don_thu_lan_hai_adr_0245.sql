-- Xoá MỘT LẦN toàn bộ đơn hàng thử, kể cả đơn đã có tiền, cùng mức hoa hồng và cấp độ đại lý (ADR-0245). Tệp SINH MÁY bằng sinh-tep-xoa.mjs; không sửa tay.
-- Chỉ chủ dự án chạy, theo README.md ở thư mục cha. Tệp này nằm NGOÀI migrations/ của Nền tảng: không lọt vào bộ kiểm hay lần triển khai nào.
-- Chốt chặn: một loại có nhiều dòng hơn số chủ đã đếm thì câu SELECT tương ứng ném lỗi «bad JSON path: 'CHOT_CHAN_ADR_0245 …'» và tệp dừng TRƯỚC mọi câu gỡ trigger, sửa hay xoá.
-- Câu chốt không tạo bảng tạm, nên dừng ở đây không để lại gì trong cơ sở dữ liệu.
SELECT json_extract('{}', 'CHOT_CHAN_ADR_0245 don: số đơn nhiều hơn số đã đếm, chưa xoá gì') WHERE (SELECT count(*) FROM orders) > 214;
SELECT json_extract('{}', 'CHOT_CHAN_ADR_0245 phieu_thu: số phiếu thu nhiều hơn số đã đếm, chưa xoá gì') WHERE (SELECT count(*) FROM bil_payment_receipt) > 86;
SELECT json_extract('{}', 'CHOT_CHAN_ADR_0245 chuyen: số chuyến xe nhiều hơn số đã đếm, chưa xoá gì') WHERE (SELECT count(*) FROM vc_trip) > 3;
SELECT json_extract('{}', 'CHOT_CHAN_ADR_0245 ve_da_cap: số vé đã cấp nhiều hơn số đã đếm, chưa xoá gì') WHERE (SELECT count(*) FROM vdt_allocation) > 132;
SELECT json_extract('{}', 'CHOT_CHAN_ADR_0245 muc_hoa_hong: số mức hoa hồng nhiều hơn số đã đếm, chưa xoá gì') WHERE (SELECT count(*) FROM prc_commission_rule) > 633;
SELECT json_extract('{}', 'CHOT_CHAN_ADR_0245 cap: số cấp độ đại lý nhiều hơn số đã đếm, chưa xoá gì') WHERE (SELECT count(*) FROM prc_rate_tier) > 8;

PRAGMA defer_foreign_keys = ON;

-- Gỡ 72 trigger; đặt lại nguyên văn ở cuối tệp.
DROP TRIGGER abg_erasure_request_no_delete;
DROP TRIGGER abg_photo_no_delete;
DROP TRIGGER audit_log_no_delete;
DROP TRIGGER bil_accounting_entry_no_delete;
DROP TRIGGER bil_adjustment_request_no_delete;
DROP TRIGGER bil_agent_remittance_no_delete;
DROP TRIGGER bil_attribution_no_delete;
DROP TRIGGER bil_credit_reminder_no_delete;
DROP TRIGGER bil_credit_tier_default_no_delete;
DROP TRIGGER bil_debt_line_no_delete;
DROP TRIGGER bil_deposit_approval_no_delete;
DROP TRIGGER bil_outside_refund_no_delete;
DROP TRIGGER bil_payment_receipt_no_delete;
DROP TRIGGER bil_posting_no_delete;
DROP TRIGGER bil_receipt_bank_txn_no_delete;
DROP TRIGGER bil_receipt_proof_no_delete;
DROP TRIGGER bil_receipt_recon_no_delete;
DROP TRIGGER bil_remittance_bank_txn_no_delete;
DROP TRIGGER bil_remittance_proof_no_delete;
DROP TRIGGER bil_soat_tu_ghi_no_delete;
DROP TRIGGER dsp_release_event_no_delete;
DROP TRIGGER dsp_sales_invite_no_delete;
DROP TRIGGER dsp_sales_owner_no_delete;
DROP TRIGGER ord_cancel_reason_no_delete;
DROP TRIGGER ord_checkin_payment_no_delete;
DROP TRIGGER ord_confirm_request_no_delete;
DROP TRIGGER ord_credit_approval_no_delete;
DROP TRIGGER ord_member_submit_no_delete;
DROP TRIGGER ord_order_trash_no_delete;
DROP TRIGGER ord_passenger_delivered_lock_del;
DROP TRIGGER ord_passenger_no_delete;
DROP TRIGGER ord_purge_log_no_delete;
DROP TRIGGER ord_purge_ticket_close_when_done;
DROP TRIGGER ord_service_terms_no_delete;
DROP TRIGGER ord_service_terms_pax_no_delete;
DROP TRIGGER ord_transfer_leg_delivered_lock_del;
DROP TRIGGER ord_transfer_leg_no_delete;
DROP TRIGGER order_item_delivered_lock_del;
DROP TRIGGER order_item_frozen_delete;
DROP TRIGGER order_money_adjustment_frozen_delete;
DROP TRIGGER order_service_delivered_lock_del;
DROP TRIGGER order_service_frozen_delete;
DROP TRIGGER orders_no_delete;
DROP TRIGGER prc_commission_rule_no_delete;
DROP TRIGGER prc_commission_rule_pax_no_delete;
DROP TRIGGER prc_party_tier_no_delete;
DROP TRIGGER prc_rate_tier_no_delete;
DROP TRIGGER prc_role_tier_no_delete;
DROP TRIGGER prc_signup_tier_policy_no_delete;
DROP TRIGGER prc_transfer_fee_tier_discount_no_delete;
DROP TRIGGER vc_leg_appt_ack_no_delete;
DROP TRIGGER vc_refuse_deadline_no_delete;
DROP TRIGGER vc_transfer_check_no_delete;
DROP TRIGGER vc_transfer_request_no_delete;
DROP TRIGGER vc_trip_allocation_no_delete;
DROP TRIGGER vc_trip_cost_line_no_delete;
DROP TRIGGER vc_trip_departure_check_item_no_delete;
DROP TRIGGER vc_trip_departure_check_no_delete;
DROP TRIGGER vc_trip_departure_waiver_no_delete;
DROP TRIGGER vc_trip_driver_no_delete;
DROP TRIGGER vc_trip_event_no_delete;
DROP TRIGGER vc_trip_manifest_no_delete;
DROP TRIGGER vc_trip_no_delete;
DROP TRIGGER vc_trip_stop_no_delete;
DROP TRIGGER vc_trip_trash_no_delete;
DROP TRIGGER vdt_allocation_no_delete;
DROP TRIGGER vdt_delivery_no_delete;
DROP TRIGGER vdt_guest_link_no_delete;
DROP TRIGGER vdt_scan_no_delete;
DROP TRIGGER vdt_ticket_opened_guard;
DROP TRIGGER xoa_cap_trash_no_delete;
DROP TRIGGER xoa_muc_trash_no_delete;

-- Vé đã mở ảnh có thể đã tới tay người khác: ghi dấu mở trước khi xoá phân bổ, để trigger chặn nhập lại vĩnh viễn (ADR-0245 Đ1 mục 4).
UPDATE vdt_ticket SET opened_at = (SELECT max(a.revealed_at) FROM vdt_allocation a WHERE a.ticket_id = vdt_ticket.id), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE opened_at IS NULL AND EXISTS (SELECT 1 FROM vdt_allocation a WHERE a.ticket_id = vdt_ticket.id AND a.revealed_at IS NOT NULL);
-- Vé đang cấp cho đơn chuyển sang huỷ, không về kho. Có purged_at thì việc định kỳ xoá ảnh vé trên kho sau hạn lưu.
UPDATE vdt_ticket SET status = 'VOID', purged_at = COALESCE(purged_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE status = 'ALLOCATED';

-- Vé hỗ trợ (Góp ý / Báo lỗi) giữ lại, chỉ bỏ liên kết tới đơn sắp xoá, kể cả mã đơn trong ngữ cảnh mà màn vé đọc lại.
UPDATE fbk_ticket SET order_id = NULL, order_code = NULL WHERE order_id IS NOT NULL OR order_code IS NOT NULL;
UPDATE fbk_ticket SET context = json_remove(context, '$.orderCode') WHERE json_valid(context) AND json_extract(context, '$.orderCode') IS NOT NULL;

-- Xoá 68 bảng, con trước cha. Sổ soát «tự ghi» chỉ xoá dòng gắn đơn và dòng đi theo nhật ký bị xoá; nhật ký chỉ xoá dòng gắn đơn và dòng cùng id với sự kiện chuyến (R-VC-6).
DELETE FROM abg_photo;
DELETE FROM bil_accounting_entry;
DELETE FROM bil_credit_reminder;
DELETE FROM bil_credit_tier_default;
DELETE FROM bil_debt_line;
DELETE FROM bil_outside_refund;
DELETE FROM bil_receipt_bank_txn;
DELETE FROM bil_receipt_proof;
DELETE FROM bil_receipt_recon;
DELETE FROM bil_remittance_bank_txn;
DELETE FROM bil_remittance_proof;
DELETE FROM bil_soat_tu_ghi WHERE order_id IS NOT NULL OR audit_id IN (SELECT id FROM audit_log WHERE order_id IS NOT NULL OR id IN (SELECT id FROM vc_trip_event));
DELETE FROM dsp_assignment;
DELETE FROM dsp_release_event;
DELETE FROM dsp_sales_invite;
DELETE FROM dsp_sales_owner;
DELETE FROM ord_cancel_reason;
DELETE FROM ord_checkin_payment;
DELETE FROM ord_confirm_request;
DELETE FROM ord_credit_approval;
DELETE FROM ord_member_submit;
DELETE FROM ord_order_trash;
DELETE FROM ord_passenger;
DELETE FROM ord_purge_log;
DELETE FROM ord_purge_ticket;
DELETE FROM ord_service_terms_pax;
DELETE FROM order_item;
DELETE FROM order_money_adjustment;
DELETE FROM prc_commission_rule_pax;
DELETE FROM prc_commission_rule_trash;
DELETE FROM prc_party_tier;
DELETE FROM prc_rate_tier_trash;
DELETE FROM prc_role_tier;
DELETE FROM prc_signup_tier_policy;
DELETE FROM prc_transfer_fee_tier_discount;
DELETE FROM vc_leg_appt_ack;
DELETE FROM vc_refuse_deadline;
DELETE FROM vc_transfer_check;
DELETE FROM vc_trip_cost_line;
DELETE FROM vc_trip_departure_check_item;
DELETE FROM vc_trip_driver;
DELETE FROM vc_trip_manifest;
DELETE FROM vc_trip_trash;
DELETE FROM vdt_delivery;
DELETE FROM vdt_guest_link;
DELETE FROM vdt_scan;
DELETE FROM abg_erasure_request;
DELETE FROM audit_log WHERE order_id IS NOT NULL OR id IN (SELECT id FROM vc_trip_event);
DELETE FROM bil_agent_remittance;
DELETE FROM bil_payment_receipt;
DELETE FROM ord_service_terms;
DELETE FROM ord_transfer_leg;
DELETE FROM vc_trip_departure_check;
DELETE FROM vc_trip_departure_waiver;
DELETE FROM vdt_allocation;
DELETE FROM bil_attribution;
DELETE FROM bil_deposit_approval;
DELETE FROM bil_posting;
DELETE FROM order_service;
DELETE FROM prc_commission_rule;
DELETE FROM vc_trip_event;
DELETE FROM bil_adjustment_request;
DELETE FROM prc_rate_tier;
DELETE FROM vc_trip_allocation;
DELETE FROM orders;
DELETE FROM vc_transfer_request;
DELETE FROM vc_trip_stop;
DELETE FROM vc_trip;

-- Đặt lại trigger nguyên văn (bài src/xoa-don-thu-lan-hai.test.ts so toàn bộ lược đồ trước và sau).
CREATE TRIGGER abg_erasure_request_no_delete BEFORE DELETE ON abg_erasure_request
BEGIN SELECT RAISE(ABORT, 'erasure_request_no_delete: yêu cầu xoá ảnh không xoá dòng'); END;
CREATE TRIGGER abg_photo_no_delete BEFORE DELETE ON abg_photo
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'photo_no_delete: ảnh bàn giao không xoá dòng — quyết gỡ bằng purged_at'); END;
CREATE TRIGGER audit_log_no_delete BEFORE DELETE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit_append_only: nhật ký không được xoá'); END;
CREATE TRIGGER bil_accounting_entry_no_delete BEFORE DELETE ON bil_accounting_entry
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'bil_append_only: dấu nhập phần mềm kế toán không xoá được — bỏ dấu bằng dòng mới có lý do'); END;
CREATE TRIGGER bil_adjustment_request_no_delete BEFORE DELETE ON bil_adjustment_request
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'bil_append_only: yêu cầu điều chỉnh không xoá được'); END;
CREATE TRIGGER bil_agent_remittance_no_delete BEFORE DELETE ON bil_agent_remittance
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'remittance_no_delete: khoản nộp không xoá'); END;
CREATE TRIGGER bil_attribution_no_delete BEFORE DELETE ON bil_attribution
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'bil_append_only: bil_attribution chỉ thêm'); END;
CREATE TRIGGER bil_credit_reminder_no_delete BEFORE DELETE ON bil_credit_reminder
WHEN NOT EXISTS (SELECT 1 FROM bil_credit_reminder WHERE rowid = OLD.rowid AND ((party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
  AND (NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: tin nhắc trả sau đã gửi không xoá'); END;
CREATE TRIGGER bil_credit_tier_default_no_delete BEFORE DELETE ON bil_credit_tier_default
WHEN NOT EXISTS (SELECT 1 FROM bil_credit_tier_default WHERE rowid = OLD.rowid AND ((tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap'))))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: không xoá số gợi ý theo cấp — sửa số'); END;
CREATE TRIGGER bil_debt_line_no_delete BEFORE DELETE ON bil_debt_line
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = COALESCE(OLD.order_id, (SELECT p.order_id FROM bil_posting p WHERE p.id = OLD.posting_id)))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: dòng nợ không xoá được — sai thì ghi dòng đảo'); END;
CREATE TRIGGER bil_deposit_approval_no_delete BEFORE DELETE ON bil_deposit_approval
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'bil_append_only: khoản duyệt không xoá được'); END;
CREATE TRIGGER bil_outside_refund_no_delete BEFORE DELETE ON bil_outside_refund
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'bil_append_only: dòng đã hoàn ngoài hệ thống không xoá được'); END;
CREATE TRIGGER bil_payment_receipt_no_delete BEFORE DELETE ON bil_payment_receipt
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'bil_append_only: lần thu không xoá được — sai thì ghi dòng đảo'); END;
CREATE TRIGGER bil_posting_no_delete BEFORE DELETE ON bil_posting
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'bil_append_only: phiếu sổ không xoá được'); END;
CREATE TRIGGER bil_receipt_bank_txn_no_delete BEFORE DELETE ON bil_receipt_bank_txn
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = (SELECT r.order_id FROM bil_payment_receipt r WHERE r.id = OLD.receipt_id))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: mã giao dịch đã gắn không xoá được'); END;
CREATE TRIGGER bil_receipt_proof_no_delete BEFORE DELETE ON bil_receipt_proof
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = (SELECT r.order_id FROM bil_payment_receipt r WHERE r.id = OLD.receipt_id))
BEGIN SELECT RAISE(ABORT, 'proof_no_delete: ảnh biên lai không xoá dòng — quyết xoá bằng purged_at'); END;
CREATE TRIGGER bil_receipt_recon_no_delete BEFORE DELETE ON bil_receipt_recon
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = (SELECT r.order_id FROM bil_payment_receipt r WHERE r.id = OLD.receipt_id))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: dấu đối chiếu không xoá được'); END;
CREATE TRIGGER bil_remittance_bank_txn_no_delete BEFORE DELETE ON bil_remittance_bank_txn
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = (SELECT r.order_id FROM bil_agent_remittance r WHERE r.id = OLD.remittance_id))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: mã giao dịch của khoản nộp đã gắn không xoá được'); END;
CREATE TRIGGER bil_remittance_proof_no_delete BEFORE DELETE ON bil_remittance_proof
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = (SELECT r.order_id FROM bil_agent_remittance r WHERE r.id = OLD.remittance_id))
BEGIN SELECT RAISE(ABORT, 'proof_no_delete: ảnh biên lai không xoá dòng — quyết xoá bằng purged_at'); END;
CREATE TRIGGER bil_soat_tu_ghi_no_delete BEFORE DELETE ON bil_soat_tu_ghi
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'bil_append_only: dòng soát không xoá'); END;
CREATE TRIGGER dsp_release_event_no_delete BEFORE DELETE ON dsp_release_event
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'dsp_release_event_append_only: sổ sự kiện phân công không xoá'); END;
CREATE TRIGGER dsp_sales_invite_no_delete BEFORE DELETE ON dsp_sales_invite
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'dsp_sales_invite_no_delete: lời mời không xoá, chỉ khép'); END;
CREATE TRIGGER dsp_sales_owner_no_delete BEFORE DELETE ON dsp_sales_owner
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'dsp_sales_owner_no_delete: dòng Bán hàng phụ trách không xoá, chỉ khép'); END;
CREATE TRIGGER ord_cancel_reason_no_delete BEFORE DELETE ON ord_cancel_reason
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'ord_append_only: lý do huỷ không xoá được'); END;
CREATE TRIGGER ord_checkin_payment_no_delete BEFORE DELETE ON ord_checkin_payment
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'checkin_payment_append_only: lựa chọn «Trả lúc check-in» chỉ thêm, không xoá'); END;
CREATE TRIGGER ord_confirm_request_no_delete BEFORE DELETE ON ord_confirm_request
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'ord_confirm_request_no_delete: yêu cầu xác nhận không xoá'); END;
CREATE TRIGGER ord_credit_approval_no_delete BEFORE DELETE ON ord_credit_approval
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'credit_approval_append_only: dòng duyệt trả sau chỉ thêm, không xoá'); END;
CREATE TRIGGER ord_member_submit_no_delete BEFORE DELETE ON ord_member_submit
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'ord_member_submit_no_delete: dòng chờ người quản lý không xoá'); END;
CREATE TRIGGER ord_order_trash_no_delete BEFORE DELETE ON ord_order_trash
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng Thùng rác, lịch sử xoá và khôi phục được giữ mãi'); END;
CREATE TRIGGER ord_passenger_delivered_lock_del BEFORE DELETE ON ord_passenger
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
  AND ((SELECT delivered_at FROM orders WHERE id = OLD.order_id) IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'order_delivered: đơn đã Đã giao – không xoá hành khách'); END;
CREATE TRIGGER ord_passenger_no_delete BEFORE DELETE ON ord_passenger
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
  AND ((SELECT status FROM orders WHERE id = OLD.order_id) <> 'draft')
BEGIN SELECT RAISE(ABORT, 'passenger_frozen: đơn không còn nháp — nhập nhầm thì huỷ dòng'); END;
CREATE TRIGGER ord_purge_log_no_delete BEFORE DELETE ON ord_purge_log BEGIN SELECT RAISE(ABORT, 'purge_log_append_only: sổ xoá không xoá được'); END;
CREATE TRIGGER ord_purge_ticket_close_when_done BEFORE DELETE ON ord_purge_ticket
WHEN NOT EXISTS (SELECT 1 FROM orders o JOIN ord_purge_log l ON l.order_id = o.id WHERE o.id = OLD.order_id AND o.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: chưa ghi rỗng đơn hoặc chưa ghi sổ xoá'); END;
CREATE TRIGGER ord_service_terms_no_delete BEFORE DELETE ON ord_service_terms
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'terms_append_only: bản chụp không xoá được'); END;
CREATE TRIGGER ord_service_terms_pax_no_delete BEFORE DELETE ON ord_service_terms_pax
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = (SELECT t.order_id FROM ord_service_terms t WHERE t.id = OLD.terms_id))
BEGIN SELECT RAISE(ABORT, 'terms_append_only: bản chụp số theo loại không xoá được'); END;
CREATE TRIGGER ord_transfer_leg_delivered_lock_del BEFORE DELETE ON ord_transfer_leg
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
  AND ((SELECT delivered_at FROM orders WHERE id = OLD.order_id) IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'order_delivered: đơn đã Đã giao – không xoá chặng đưa đón'); END;
CREATE TRIGGER ord_transfer_leg_no_delete BEFORE DELETE ON ord_transfer_leg
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
  AND ((SELECT status FROM orders WHERE id = OLD.order_id) <> 'draft')
BEGIN SELECT RAISE(ABORT, 'leg_frozen: đơn không còn nháp — bỏ chặng thì đóng dòng'); END;
CREATE TRIGGER order_item_delivered_lock_del BEFORE DELETE ON order_item
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
  AND ((SELECT delivered_at FROM orders WHERE id = OLD.order_id) IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'order_delivered: đơn đã Đã giao – không xoá dòng tiền'); END;
CREATE TRIGGER order_item_frozen_delete BEFORE DELETE ON order_item
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
  AND ((SELECT status FROM orders WHERE id = OLD.order_id) <> 'draft')
BEGIN SELECT RAISE(ABORT, 'order_money_frozen: đơn đã xác nhận / đã huỷ — dòng tiền không đổi được'); END;
CREATE TRIGGER order_money_adjustment_frozen_delete BEFORE DELETE ON order_money_adjustment
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'append_only: dòng điều chỉnh không xoá được'); END;
CREATE TRIGGER order_service_delivered_lock_del BEFORE DELETE ON order_service
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
  AND ((SELECT delivered_at FROM orders WHERE id = OLD.order_id) IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'order_delivered: đơn đã Đã giao – không xoá dịch vụ'); END;
CREATE TRIGGER order_service_frozen_delete BEFORE DELETE ON order_service
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
  AND ((SELECT status FROM orders WHERE id = OLD.order_id) <> 'draft')
BEGIN SELECT RAISE(ABORT, 'order_frozen: đơn không còn ở trạng thái nháp'); END;
CREATE TRIGGER orders_no_delete BEFORE DELETE ON orders
WHEN OLD.status <> 'draft'
BEGIN SELECT RAISE(ABORT, 'order_frozen: đơn không còn ở trạng thái nháp — không xoá; huỷ đơn thì chuyển trạng thái Đã huỷ'); END;
CREATE TRIGGER prc_commission_rule_no_delete BEFORE DELETE ON prc_commission_rule
WHEN NOT EXISTS (SELECT 1 FROM prc_commission_rule WHERE rowid = OLD.rowid AND ((purged_at IS NULL AND catalog_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu')) OR (purged_at IS NULL AND group_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu')) OR (purged_at IS NULL AND target_tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap')) OR (purged_at IS NULL AND target_role_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'loai_doi_tac')) OR (purged_at IS NULL AND target_party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: không xoá dòng mức — đóng hiệu lực'); END;
CREATE TRIGGER prc_commission_rule_pax_no_delete BEFORE DELETE ON prc_commission_rule_pax
WHEN NOT EXISTS (SELECT 1 FROM prc_commission_rule_pax WHERE rowid = OLD.rowid AND ((rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND catalog_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu'))) OR (rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND group_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu'))) OR (rule_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'muc')) OR (rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap'))) OR (rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_role_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'loai_doi_tac'))) OR (rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so')))))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: số tiền theo loại không xoá được'); END;
CREATE TRIGGER prc_party_tier_no_delete BEFORE DELETE ON prc_party_tier
WHEN NOT EXISTS (SELECT 1 FROM prc_party_tier WHERE rowid = OLD.rowid AND ((tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap')) OR (party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so'))))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: không xoá gắn mức riêng — đóng hiệu lực'); END;
CREATE TRIGGER prc_rate_tier_no_delete BEFORE DELETE ON prc_rate_tier
BEGIN SELECT RAISE(ABORT, 'prc_append_only: không xoá mức TA — tắt bằng active = 0'); END;
CREATE TRIGGER prc_role_tier_no_delete BEFORE DELETE ON prc_role_tier
WHEN NOT EXISTS (SELECT 1 FROM prc_role_tier WHERE rowid = OLD.rowid AND ((tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap')) OR (role_type_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'loai_doi_tac'))))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: không xoá gắn loại-mức — đóng hiệu lực'); END;
CREATE TRIGGER prc_signup_tier_policy_no_delete BEFORE DELETE ON prc_signup_tier_policy
WHEN NOT EXISTS (SELECT 1 FROM prc_signup_tier_policy WHERE rowid = OLD.rowid AND ((tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap')) OR (role_type_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'loai_doi_tac'))))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: chính sách cấp cho đối tác tự đăng ký không xoá'); END;
CREATE TRIGGER prc_transfer_fee_tier_discount_no_delete BEFORE DELETE ON prc_transfer_fee_tier_discount
WHEN NOT EXISTS (SELECT 1 FROM prc_transfer_fee_tier_discount WHERE rowid = OLD.rowid AND ((tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap'))))
BEGIN SELECT RAISE(ABORT, 'prc_append_only: không xoá mức giảm phí đưa đón — đóng hiệu lực'); END;
CREATE TRIGGER vc_leg_appt_ack_no_delete BEFORE DELETE ON vc_leg_appt_ack
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_leg ve WHERE ve.leg_id = OLD.leg_id)
BEGIN SELECT RAISE(ABORT, 'gb_append_only: mốc giờ hẹn chỉ thêm — không xoá'); END;
CREATE TRIGGER vc_refuse_deadline_no_delete BEFORE DELETE ON vc_refuse_deadline
WHEN NOT EXISTS (SELECT 1 FROM vc_refuse_deadline WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
BEGIN SELECT RAISE(ABORT, 'rd_no_delete: hạn từ chối không xoá'); END;
CREATE TRIGGER vc_transfer_check_no_delete BEFORE DELETE ON vc_transfer_check
BEGIN SELECT RAISE(ABORT, 'ck_append_only: dòng kiểm chuyển khách chỉ thêm'); END;
CREATE TRIGGER vc_transfer_request_no_delete BEFORE DELETE ON vc_transfer_request
BEGIN SELECT RAISE(ABORT, 'ck_append_only: đề nghị chuyển khách không xoá'); END;
CREATE TRIGGER vc_trip_allocation_no_delete BEFORE DELETE ON vc_trip_allocation
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_allocation WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
  AND (NOT EXISTS (SELECT 1 FROM v_ord_purge_leg ve WHERE ve.leg_id = OLD.leg_id))
BEGIN SELECT RAISE(ABORT, 'lc04_no_delete: suất không xoá — đóng dòng'); END;
CREATE TRIGGER vc_trip_cost_line_no_delete BEFORE DELETE ON vc_trip_cost_line
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_cost_line WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
BEGIN SELECT RAISE(ABORT, 'vc_cost_append_only: dòng chi phí không xoá'); END;
CREATE TRIGGER vc_trip_departure_check_item_no_delete BEFORE DELETE ON vc_trip_departure_check_item
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_departure_check_item WHERE rowid = OLD.rowid AND ((check_id IN (SELECT id FROM vc_trip_departure_check WHERE trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe')))))
BEGIN SELECT RAISE(ABORT, 'vc_trip_append_only: dòng con bản chụp không xoá'); END;
CREATE TRIGGER vc_trip_departure_check_no_delete BEFORE DELETE ON vc_trip_departure_check
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_departure_check WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
BEGIN SELECT RAISE(ABORT, 'vc_trip_append_only: bản chụp điều kiện xuất bến không xoá'); END;
CREATE TRIGGER vc_trip_departure_waiver_no_delete BEFORE DELETE ON vc_trip_departure_waiver
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_departure_waiver WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
BEGIN SELECT RAISE(ABORT, 'vc_trip_append_only: dòng cho phép chạy thiếu giấy tờ không xoá'); END;
CREATE TRIGGER vc_trip_driver_no_delete BEFORE DELETE ON vc_trip_driver
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_driver WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
BEGIN SELECT RAISE(ABORT, 'lc04_no_delete: dòng tài xế không xoá — đóng dòng'); END;
CREATE TRIGGER vc_trip_event_no_delete BEFORE DELETE ON vc_trip_event
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_event WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
BEGIN SELECT RAISE(ABORT, 'vc_trip_append_only: sự kiện chuyến không xoá'); END;
CREATE TRIGGER vc_trip_manifest_no_delete BEFORE DELETE ON vc_trip_manifest
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_manifest WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
  AND (NOT EXISTS (SELECT 1 FROM vc_trip_allocation s JOIN v_ord_purge_leg ve ON ve.leg_id = s.leg_id WHERE s.id = OLD.allocation_id))
BEGIN SELECT RAISE(ABORT, 'vc_trip_append_only: bản chốt danh sách không xoá'); END;
CREATE TRIGGER vc_trip_no_delete BEFORE DELETE ON vc_trip
BEGIN SELECT RAISE(ABORT, 'lc04_no_delete: chuyến không xoá — huỷ chuyến'); END;
CREATE TRIGGER vc_trip_stop_no_delete BEFORE DELETE ON vc_trip_stop
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_stop WHERE rowid = OLD.rowid AND ((trip_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'chuyen_xe'))))
BEGIN SELECT RAISE(ABORT, 'lc04_no_delete: điểm dừng không xoá — bỏ qua điểm'); END;
CREATE TRIGGER vc_trip_trash_no_delete BEFORE DELETE ON vc_trip_trash
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng dấu đã xoá, lịch sử xoá và khôi phục được giữ mãi'); END;
CREATE TRIGGER vdt_allocation_no_delete BEFORE DELETE ON vdt_allocation
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'vdt_append_only: phân bổ vé chỉ thêm'); END;
CREATE TRIGGER vdt_delivery_no_delete BEFORE DELETE ON vdt_delivery
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = (SELECT a.order_id FROM vdt_allocation a WHERE a.id = OLD.allocation_id))
BEGIN SELECT RAISE(ABORT, 'vdt_append_only: lần giao vé chỉ thêm'); END;
CREATE TRIGGER vdt_guest_link_no_delete BEFORE DELETE ON vdt_guest_link
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'vdt_append_only: đường dẫn khách không xoá được — thu hồi'); END;
CREATE TRIGGER vdt_scan_no_delete BEFORE DELETE ON vdt_scan
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = COALESCE(OLD.order_id, (SELECT a.order_id FROM vdt_allocation a WHERE a.id = OLD.allocation_id)))
BEGIN SELECT RAISE(ABORT, 'vdt_append_only: lượt quét vé không xoá được — bỏ lượt quét'); END;
CREATE TRIGGER vdt_ticket_opened_guard BEFORE UPDATE OF opened_at, opened_by ON vdt_ticket
WHEN NOT EXISTS (SELECT 1 FROM vdt_allocation a JOIN v_ord_purge_ticket ve ON ve.order_id = a.order_id WHERE a.ticket_id = OLD.id AND a.revealed_at IS NOT NULL)
  AND ((NEW.opened_at IS NOT OLD.opened_at OR NEW.opened_by IS NOT OLD.opened_by)
  AND (OLD.opened_at IS NOT NULL OR NEW.opened_at IS NULL OR OLD.withdrawn_at IS NULL OR OLD.stored_at IS NULL
    OR EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND s.ticket_code = OLD.ticket_code)
    OR EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND s.content_hash = OLD.content_hash)
    OR EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND (length(s.ticket_code) = 36 AND length(OLD.ticket_code) = 36 AND s.ticket_code NOT GLOB '*[^0-9]*' AND OLD.ticket_code NOT GLOB '*[^0-9]*' AND substr(s.ticket_code, -12) = substr(OLD.ticket_code, -12)))))
BEGIN SELECT RAISE(ABORT, 'vdt_one_way: dấu mở ảnh chỉ ghi một lần, chỉ cho vé đã rút không còn bản đang bán'); END;
CREATE TRIGGER xoa_cap_trash_no_delete BEFORE DELETE ON prc_rate_tier_trash
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng Thùng rác, lịch sử xoá và khôi phục được giữ mãi'); END;
CREATE TRIGGER xoa_muc_trash_no_delete BEFORE DELETE ON prc_commission_rule_trash
WHEN NOT EXISTS (SELECT 1 FROM prc_commission_rule_trash WHERE rowid = OLD.rowid AND ((rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND catalog_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu'))) OR (rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND group_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu'))) OR (rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_tier_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'cap'))) OR (rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_role_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'loai_doi_tac'))) OR (rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND target_party_id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'ho_so')))))
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng Thùng rác, lịch sử xoá và khôi phục được giữ mãi'); END;
