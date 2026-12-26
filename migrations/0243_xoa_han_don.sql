-- Migration 0243 — «Xoá hẳn» đơn từ «Dữ liệu đã xoá» (ADR-0288, chủ dự án duyệt 2026-12-26; Hiến pháp v6.0.0 N5 phần Ranh giới, Hiến chương v4.0.0 5.5, 5.14 ở kho luật gốc).
-- Kế hoạch: docs/superpowers/plans/2026-12-26-xoa-han-don-adr-0288.md. KHÔNG áp lên bản chính thức trước khi dự án nâng ghim luật (ADR-0288 Đ7).
--
-- (1) VÉ XOÁ `ord_purge_ticket`: một dòng cho mỗi đơn, chèn ở ĐẦU lô và xoá ở CUỐI cùng lô. Mọi trigger chặn xoá / chặn sửa dưới đây chỉ nhường khi đơn có vé. Vé chỉ cấp được cho đơn
--     đang ở «Dữ liệu đã xoá» và chưa xoá hẳn; vé chỉ rút được khi đơn đã ghi rỗng và đã có dòng sổ xoá ⇒ một lô dở dang không thể thành công. Ngoài lô không bao giờ còn vé (R-ORD-XH-1).
-- (2) DÒNG GỐC `orders` ở lại, chỉ còn mã đơn, `purged_at` và giá trị giữ chỗ (N5 điều kiện (4)): nhật ký trỏ tới bằng khoá ngoại, mã đơn không cấp lại. Dòng «đã xoá» của nó vẫn mở nên mọi
--     đường đọc của ADR-0238 tiếp tục lọc đơn này.
-- (3) SỔ XOÁ `ord_purge_log`: chỉ thêm. Không tên khách, không số tiền, không mã giao dịch (N5 điều kiện (3)).
-- (4) `bil_purged_bank_txn`: phần tiền của một mã giao dịch ngân hàng đã mất theo đơn xoá hẳn, để phần đó không gắn lại được cho đơn khác (ADR-0288 «Làm rõ» mục 1, 2). Không mã đơn.
-- (5) `bil_purge_file`, `abg_purge_file`: hàng chờ gỡ tệp ảnh khỏi kho sau khi lô thành công (Hiến chương 5.16).
-- (6) 69 trigger dựng lại NGUYÊN VĂN, chỉ thêm vế «trừ khi có vé xoá» (bài src/migrations-xoa-han-don.test.ts so từng trigger với bản trước 0243). `audit_log` KHÔNG nhường.
-- Trước khi gộp: soát số migration với main; dựng lại phần (6) nếu main đã đổi trigger nào ở đây.

ALTER TABLE orders ADD COLUMN purged_at TEXT;

CREATE TABLE ord_purge_ticket (
  order_id TEXT PRIMARY KEY REFERENCES orders(id),
  created_at TEXT NOT NULL,
  created_by TEXT,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);
CREATE TABLE ord_purge_log (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id),
  purged_at TEXT NOT NULL,
  purged_by TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
  trashed_at TEXT NOT NULL,
  trashed_by TEXT NOT NULL,
  had_money INTEGER NOT NULL CHECK (had_money IN (0, 1)),
  document_confirmed INTEGER NOT NULL CHECK (document_confirmed IN (0, 1)),
  closed_periods TEXT NOT NULL CHECK (json_valid(closed_periods) AND json_type(closed_periods) = 'array'),
  row_counts TEXT NOT NULL CHECK (json_valid(row_counts) AND json_type(row_counts) = 'object'),
  created_at TEXT NOT NULL,
  created_by TEXT,
  updated_at TEXT NOT NULL,
  updated_by TEXT,
  CHECK (had_money = 0 OR document_confirmed = 1)
);
CREATE TABLE bil_purged_bank_txn (
  id TEXT PRIMARY KEY,
  txn_code TEXT NOT NULL CHECK (length(trim(txn_code)) > 0),
  transferred_amount INTEGER NOT NULL CHECK (typeof(transferred_amount) = 'integer' AND transferred_amount > 0),
  purged_amount INTEGER NOT NULL CHECK (typeof(purged_amount) = 'integer' AND purged_amount > 0 AND purged_amount <= transferred_amount),
  created_at TEXT NOT NULL,
  created_by TEXT,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);
CREATE INDEX bil_purged_bank_txn_code_idx ON bil_purged_bank_txn (txn_code);
CREATE TABLE bil_purge_file (
  id TEXT PRIMARY KEY,
  storage_key TEXT NOT NULL UNIQUE,
  r2_deleted_at TEXT,
  created_at TEXT NOT NULL,
  created_by TEXT,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);
CREATE TABLE abg_purge_file (
  id TEXT PRIMARY KEY,
  storage_key TEXT NOT NULL UNIQUE,
  r2_deleted_at TEXT,
  created_at TEXT NOT NULL,
  created_by TEXT,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);

CREATE VIEW v_ord_purge_ticket AS SELECT order_id FROM ord_purge_ticket;
CREATE VIEW v_ord_order_purged AS SELECT id AS order_id, purged_at FROM orders WHERE purged_at IS NOT NULL;
CREATE VIEW v_ord_purge_leg AS SELECT l.id AS leg_id, l.order_id AS order_id FROM ord_transfer_leg l JOIN ord_purge_ticket t ON t.order_id = l.order_id;

CREATE TRIGGER ord_purge_ticket_only_trashed BEFORE INSERT ON ord_purge_ticket
WHEN NOT EXISTS (SELECT 1 FROM ord_order_trash t WHERE t.order_id = NEW.order_id AND t.restored_at IS NULL)
  OR EXISTS (SELECT 1 FROM orders o WHERE o.id = NEW.order_id AND o.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: chỉ xoá hẳn đơn đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER ord_purge_ticket_no_update BEFORE UPDATE ON ord_purge_ticket
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: vé xoá không sửa'); END;
CREATE TRIGGER ord_purge_ticket_close_when_done BEFORE DELETE ON ord_purge_ticket
WHEN NOT EXISTS (SELECT 1 FROM orders o JOIN ord_purge_log l ON l.order_id = o.id WHERE o.id = OLD.order_id AND o.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: chưa ghi rỗng đơn hoặc chưa ghi sổ xoá'); END;

CREATE TRIGGER orders_purged_at_needs_ticket BEFORE UPDATE OF purged_at ON orders
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id))
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dấu đã xoá hẳn chỉ ghi một lần, khi có vé xoá'); END;
CREATE TRIGGER orders_purged_at_insert BEFORE INSERT ON orders WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: đơn mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER orders_purged_frozen BEFORE UPDATE ON orders WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER ord_order_trash_purged_no_restore BEFORE UPDATE ON ord_order_trash
WHEN EXISTS (SELECT 1 FROM orders o WHERE o.id = OLD.order_id AND o.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: đơn đã xoá hẳn, không khôi phục được'); END;

CREATE TRIGGER ord_purge_log_needs_ticket BEFORE INSERT ON ord_purge_log
WHEN NOT EXISTS (SELECT 1 FROM ord_purge_ticket t WHERE t.order_id = NEW.order_id)
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: sổ xoá chỉ ghi trong lô xoá hẳn'); END;
CREATE TRIGGER ord_purge_log_no_update BEFORE UPDATE ON ord_purge_log BEGIN SELECT RAISE(ABORT, 'purge_log_append_only: sổ xoá không sửa được'); END;
CREATE TRIGGER ord_purge_log_no_delete BEFORE DELETE ON ord_purge_log BEGIN SELECT RAISE(ABORT, 'purge_log_append_only: sổ xoá không xoá được'); END;
CREATE TRIGGER bil_purged_bank_txn_no_update BEFORE UPDATE ON bil_purged_bank_txn BEGIN SELECT RAISE(ABORT, 'bil_append_only: phần tiền đã mất của mã giao dịch không sửa được'); END;
CREATE TRIGGER bil_purged_bank_txn_no_delete BEFORE DELETE ON bil_purged_bank_txn BEGIN SELECT RAISE(ABORT, 'bil_append_only: phần tiền đã mất của mã giao dịch không xoá được'); END;
CREATE TRIGGER bil_purge_file_one_way BEFORE UPDATE ON bil_purge_file
WHEN NEW.id IS NOT OLD.id OR NEW.storage_key IS NOT OLD.storage_key OR OLD.r2_deleted_at IS NOT NULL OR NEW.r2_deleted_at IS NULL
BEGIN SELECT RAISE(ABORT, 'purge_file_one_way: hàng chờ gỡ tệp chỉ đóng dấu đã gỡ một lần'); END;
CREATE TRIGGER bil_purge_file_no_delete BEFORE DELETE ON bil_purge_file BEGIN SELECT RAISE(ABORT, 'purge_file_no_delete: hàng chờ gỡ tệp không xoá dòng'); END;
CREATE TRIGGER abg_purge_file_one_way BEFORE UPDATE ON abg_purge_file
WHEN NEW.id IS NOT OLD.id OR NEW.storage_key IS NOT OLD.storage_key OR OLD.r2_deleted_at IS NOT NULL OR NEW.r2_deleted_at IS NULL
BEGIN SELECT RAISE(ABORT, 'purge_file_one_way: hàng chờ gỡ tệp chỉ đóng dấu đã gỡ một lần'); END;
CREATE TRIGGER abg_purge_file_no_delete BEFORE DELETE ON abg_purge_file BEGIN SELECT RAISE(ABORT, 'purge_file_no_delete: hàng chờ gỡ tệp không xoá dòng'); END;

-- Mã giao dịch: hai bảng gắn mã xét thêm phần đã mất theo đơn xoá hẳn (hai trigger cũ của mỗi bảng giữ nguyên).
CREATE TRIGGER bil_receipt_bank_txn_purged_mismatch BEFORE INSERT ON bil_receipt_bank_txn
WHEN EXISTS (SELECT 1 FROM bil_purged_bank_txn d WHERE d.txn_code = NEW.txn_code AND d.transferred_amount <> NEW.transferred_amount)
BEGIN SELECT RAISE(ABORT, 'bank_txn_amount_mismatch: số tiền thực chuyển khác số đã ghi cho mã này'); END;
CREATE TRIGGER bil_receipt_bank_txn_purged_over BEFORE INSERT ON bil_receipt_bank_txn
WHEN EXISTS (SELECT 1 FROM bil_purged_bank_txn d WHERE d.txn_code = NEW.txn_code)
  AND (SELECT COALESCE(SUM(r.amount), 0) FROM bil_receipt_bank_txn t JOIN bil_payment_receipt r ON r.id = t.receipt_id WHERE t.txn_code = NEW.txn_code AND r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id))
    + (SELECT COALESCE(SUM(a.amount), 0) FROM bil_remittance_bank_txn t JOIN bil_agent_remittance a ON a.id = t.remittance_id WHERE t.txn_code = NEW.txn_code AND a.status_code <> 'REJECTED')
    + (SELECT SUM(d.purged_amount) FROM bil_purged_bank_txn d WHERE d.txn_code = NEW.txn_code)
    + COALESCE((SELECT amount FROM bil_payment_receipt WHERE id = NEW.receipt_id), 0) > NEW.transferred_amount
BEGIN SELECT RAISE(ABORT, 'bank_txn_over: tổng các khoản gắn mã vượt số tiền thực chuyển'); END;
CREATE TRIGGER bil_remittance_bank_txn_purged_mismatch BEFORE INSERT ON bil_remittance_bank_txn
WHEN EXISTS (SELECT 1 FROM bil_purged_bank_txn d WHERE d.txn_code = NEW.txn_code AND d.transferred_amount <> NEW.transferred_amount)
BEGIN SELECT RAISE(ABORT, 'bank_txn_amount_mismatch: số tiền thực chuyển khác số đã ghi cho mã này'); END;
CREATE TRIGGER bil_remittance_bank_txn_purged_over BEFORE INSERT ON bil_remittance_bank_txn
WHEN EXISTS (SELECT 1 FROM bil_purged_bank_txn d WHERE d.txn_code = NEW.txn_code)
  AND (SELECT COALESCE(SUM(r.amount), 0) FROM bil_receipt_bank_txn t JOIN bil_payment_receipt r ON r.id = t.receipt_id WHERE t.txn_code = NEW.txn_code AND r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id))
    + (SELECT COALESCE(SUM(a.amount), 0) FROM bil_remittance_bank_txn t JOIN bil_agent_remittance a ON a.id = t.remittance_id WHERE t.txn_code = NEW.txn_code AND a.status_code <> 'REJECTED')
    + (SELECT SUM(d.purged_amount) FROM bil_purged_bank_txn d WHERE d.txn_code = NEW.txn_code)
    + COALESCE((SELECT amount FROM bil_agent_remittance WHERE id = NEW.remittance_id), 0) > NEW.transferred_amount
BEGIN SELECT RAISE(ABORT, 'bank_txn_over: tổng các khoản gắn mã vượt số tiền thực chuyển'); END;

-- Đơn đã xoá hẳn: chặn ghi mới ở bảng có cột trỏ đơn mà 0196 chủ ý không chặn (lệnh sổ tiền vẫn chạy trên đơn «đã xoá», ADR-0165 Đ3) — với đơn xoá hẳn thì không còn gì để ghi.
CREATE TRIGGER bil_accounting_entry_khong_ghi_don_xoa_han BEFORE INSERT ON bil_accounting_entry
WHEN EXISTS (SELECT 1 FROM v_ord_order_purged d WHERE d.order_id IN (NEW.order_id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER bil_adjustment_request_khong_ghi_don_xoa_han BEFORE INSERT ON bil_adjustment_request
WHEN EXISTS (SELECT 1 FROM v_ord_order_purged d WHERE d.order_id IN (NEW.order_id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER bil_agent_remittance_khong_ghi_don_xoa_han BEFORE INSERT ON bil_agent_remittance
WHEN EXISTS (SELECT 1 FROM v_ord_order_purged d WHERE d.order_id IN (NEW.order_id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER bil_attribution_khong_ghi_don_xoa_han BEFORE INSERT ON bil_attribution
WHEN EXISTS (SELECT 1 FROM v_ord_order_purged d WHERE d.order_id IN (NEW.order_id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER bil_debt_line_khong_ghi_don_xoa_han BEFORE INSERT ON bil_debt_line
WHEN EXISTS (SELECT 1 FROM v_ord_order_purged d WHERE d.order_id IN (NEW.order_id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER bil_outside_refund_khong_ghi_don_xoa_han BEFORE INSERT ON bil_outside_refund
WHEN EXISTS (SELECT 1 FROM v_ord_order_purged d WHERE d.order_id IN (NEW.order_id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER bil_posting_khong_ghi_don_xoa_han BEFORE INSERT ON bil_posting
WHEN EXISTS (SELECT 1 FROM v_ord_order_purged d WHERE d.order_id IN (NEW.order_id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER bil_soat_tu_ghi_khong_ghi_don_xoa_han BEFORE INSERT ON bil_soat_tu_ghi
WHEN EXISTS (SELECT 1 FROM v_ord_order_purged d WHERE d.order_id IN (NEW.order_id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER ord_order_trash_khong_ghi_don_xoa_han BEFORE INSERT ON ord_order_trash
WHEN EXISTS (SELECT 1 FROM v_ord_order_purged d WHERE d.order_id IN (NEW.order_id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- (6) 69 trigger dựng lại, thêm vế nhường cho vé xoá.
DROP TRIGGER order_service_frozen_delete;
CREATE TRIGGER order_service_frozen_delete BEFORE DELETE ON order_service
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
  AND ((SELECT status FROM orders WHERE id = OLD.order_id) <> 'draft')
BEGIN SELECT RAISE(ABORT, 'order_frozen: đơn không còn ở trạng thái nháp'); END;
DROP TRIGGER order_money_adjustment_frozen_delete;
CREATE TRIGGER order_money_adjustment_frozen_delete BEFORE DELETE ON order_money_adjustment
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'append_only: dòng điều chỉnh không xoá được'); END;
DROP TRIGGER ord_transfer_leg_no_delete;
CREATE TRIGGER ord_transfer_leg_no_delete BEFORE DELETE ON ord_transfer_leg
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
  AND ((SELECT status FROM orders WHERE id = OLD.order_id) <> 'draft')
BEGIN SELECT RAISE(ABORT, 'leg_frozen: đơn không còn nháp — bỏ chặng thì đóng dòng'); END;
DROP TRIGGER ord_passenger_no_delete;
CREATE TRIGGER ord_passenger_no_delete BEFORE DELETE ON ord_passenger
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
  AND ((SELECT status FROM orders WHERE id = OLD.order_id) <> 'draft')
BEGIN SELECT RAISE(ABORT, 'passenger_frozen: đơn không còn nháp — nhập nhầm thì huỷ dòng'); END;
DROP TRIGGER vc_trip_allocation_no_delete;
CREATE TRIGGER vc_trip_allocation_no_delete BEFORE DELETE ON vc_trip_allocation
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_leg ve WHERE ve.leg_id = OLD.leg_id)
BEGIN SELECT RAISE(ABORT, 'lc04_no_delete: suất không xoá — đóng dòng'); END;
DROP TRIGGER vc_trip_event_no_update;
CREATE TRIGGER vc_trip_event_no_update BEFORE UPDATE ON vc_trip_event
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_allocation s JOIN v_ord_purge_leg ve ON ve.leg_id = s.leg_id WHERE s.id = OLD.allocation_id)
BEGIN SELECT RAISE(ABORT, 'vc_trip_append_only: sự kiện chuyến không sửa'); END;
DROP TRIGGER vc_trip_manifest_no_delete;
CREATE TRIGGER vc_trip_manifest_no_delete BEFORE DELETE ON vc_trip_manifest
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_allocation s JOIN v_ord_purge_leg ve ON ve.leg_id = s.leg_id WHERE s.id = OLD.allocation_id)
BEGIN SELECT RAISE(ABORT, 'vc_trip_append_only: bản chốt danh sách không xoá'); END;
DROP TRIGGER vc_trip_stop_trip_final_upd;
CREATE TRIGGER vc_trip_stop_trip_final_upd BEFORE UPDATE ON vc_trip_stop
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_allocation s JOIN v_ord_purge_leg ve ON ve.leg_id = s.leg_id WHERE OLD.id IN (s.board_stop_id, s.alight_stop_id))
  AND ((SELECT status FROM vc_trip WHERE id = OLD.trip_id) IN ('ENDED', 'ENDED_INTERRUPTED', 'CANCELLED'))
BEGIN SELECT RAISE(ABORT, 'lc06_final: chuyến đã kết thúc hoặc huỷ — không sửa'); END;
DROP TRIGGER vc_leg_appt_ack_no_delete;
CREATE TRIGGER vc_leg_appt_ack_no_delete BEFORE DELETE ON vc_leg_appt_ack
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_leg ve WHERE ve.leg_id = OLD.leg_id)
BEGIN SELECT RAISE(ABORT, 'gb_append_only: mốc giờ hẹn chỉ thêm — không xoá'); END;
DROP TRIGGER orders_delivered_from_confirmed;
CREATE TRIGGER orders_delivered_from_confirmed BEFORE UPDATE OF delivered_at, delivered_by ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND ((NEW.delivered_at IS NOT OLD.delivered_at OR NEW.delivered_by IS NOT OLD.delivered_by)
  AND NOT (OLD.delivered_at IS NULL AND OLD.delivered_by IS NULL AND OLD.status = 'confirmed' AND NEW.status = 'confirmed'
           AND NEW.delivered_at IS NOT NULL AND NEW.delivered_by IS NOT NULL))
BEGIN SELECT RAISE(ABORT, 'order_delivered: mốc Đã giao chỉ đặt một lần, từ đơn đã xác nhận'); END;
DROP TRIGGER orders_completed_after_delivered;
CREATE TRIGGER orders_completed_after_delivered BEFORE UPDATE OF completed_at, completed_by ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND ((NEW.completed_at IS NOT OLD.completed_at OR NEW.completed_by IS NOT OLD.completed_by)
  AND NOT (OLD.completed_at IS NULL AND OLD.completed_by IS NULL AND OLD.delivered_at IS NOT NULL
           AND NEW.completed_at IS NOT NULL AND NEW.completed_by IS NOT NULL))
BEGIN SELECT RAISE(ABORT, 'order_completed: mốc Hoàn thành chỉ đặt một lần, sau Đã giao'); END;
DROP TRIGGER order_service_delivered_lock_del;
CREATE TRIGGER order_service_delivered_lock_del BEFORE DELETE ON order_service
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
  AND ((SELECT delivered_at FROM orders WHERE id = OLD.order_id) IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'order_delivered: đơn đã Đã giao – không xoá dịch vụ'); END;
DROP TRIGGER order_item_delivered_lock_del;
CREATE TRIGGER order_item_delivered_lock_del BEFORE DELETE ON order_item
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
  AND ((SELECT delivered_at FROM orders WHERE id = OLD.order_id) IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'order_delivered: đơn đã Đã giao – không xoá dòng tiền'); END;
DROP TRIGGER ord_transfer_leg_delivered_lock_del;
CREATE TRIGGER ord_transfer_leg_delivered_lock_del BEFORE DELETE ON ord_transfer_leg
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
  AND ((SELECT delivered_at FROM orders WHERE id = OLD.order_id) IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'order_delivered: đơn đã Đã giao – không xoá chặng đưa đón'); END;
DROP TRIGGER ord_passenger_delivered_lock_del;
CREATE TRIGGER ord_passenger_delivered_lock_del BEFORE DELETE ON ord_passenger
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
  AND ((SELECT delivered_at FROM orders WHERE id = OLD.order_id) IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'order_delivered: đơn đã Đã giao – không xoá hành khách'); END;
DROP TRIGGER bil_payment_receipt_no_delete;
CREATE TRIGGER bil_payment_receipt_no_delete BEFORE DELETE ON bil_payment_receipt
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'bil_append_only: lần thu không xoá được — sai thì ghi dòng đảo'); END;
DROP TRIGGER bil_posting_no_delete;
CREATE TRIGGER bil_posting_no_delete BEFORE DELETE ON bil_posting
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'bil_append_only: phiếu sổ không xoá được'); END;
DROP TRIGGER bil_debt_line_no_delete;
CREATE TRIGGER bil_debt_line_no_delete BEFORE DELETE ON bil_debt_line
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = COALESCE(OLD.order_id, (SELECT p.order_id FROM bil_posting p WHERE p.id = OLD.posting_id)))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: dòng nợ không xoá được — sai thì ghi dòng đảo'); END;
DROP TRIGGER bil_accounting_entry_no_delete;
CREATE TRIGGER bil_accounting_entry_no_delete BEFORE DELETE ON bil_accounting_entry
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'bil_append_only: dấu nhập phần mềm kế toán không xoá được — bỏ dấu bằng dòng mới có lý do'); END;
DROP TRIGGER vc_trip_stop_identity;
CREATE TRIGGER vc_trip_stop_identity BEFORE UPDATE ON vc_trip_stop
WHEN NOT EXISTS (SELECT 1 FROM vc_trip_allocation s JOIN v_ord_purge_leg ve ON ve.leg_id = s.leg_id WHERE OLD.id IN (s.board_stop_id, s.alight_stop_id))
  AND (NEW.id IS NOT OLD.id OR NEW.trip_id IS NOT OLD.trip_id OR NEW.kind IS NOT OLD.kind OR NEW.location_id IS NOT OLD.location_id
  OR NEW.place_text IS NOT OLD.place_text OR NEW.place_key IS NOT OLD.place_key OR NEW.added_while_running IS NOT OLD.added_while_running
  OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by)
BEGIN SELECT RAISE(ABORT, 'lc04_identity: không đổi chuyến, loại, nơi, khoá nơi, cờ thêm khi chạy của điểm dừng'); END;
DROP TRIGGER ord_cancel_reason_no_delete;
CREATE TRIGGER ord_cancel_reason_no_delete BEFORE DELETE ON ord_cancel_reason
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'ord_append_only: lý do huỷ không xoá được'); END;
DROP TRIGGER orders_cancel_requires_reason;
CREATE TRIGGER orders_cancel_requires_reason BEFORE UPDATE OF status ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND (NEW.status = 'cancelled' AND OLD.status IS NOT 'cancelled'
  AND NOT EXISTS (SELECT 1 FROM ord_cancel_reason r WHERE r.order_id = NEW.id))
BEGIN SELECT RAISE(ABORT, 'cancel_reason_required: đơn huỷ phải có lý do huỷ'); END;
DROP TRIGGER bil_deposit_approval_no_delete;
CREATE TRIGGER bil_deposit_approval_no_delete BEFORE DELETE ON bil_deposit_approval
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'bil_append_only: khoản duyệt không xoá được'); END;
DROP TRIGGER bil_outside_refund_no_delete;
CREATE TRIGGER bil_outside_refund_no_delete BEFORE DELETE ON bil_outside_refund
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'bil_append_only: dòng đã hoàn ngoài hệ thống không xoá được'); END;
DROP TRIGGER order_item_frozen_delete;
CREATE TRIGGER order_item_frozen_delete BEFORE DELETE ON order_item
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
  AND ((SELECT status FROM orders WHERE id = OLD.order_id) <> 'draft')
BEGIN SELECT RAISE(ABORT, 'order_money_frozen: đơn đã xác nhận / đã huỷ — dòng tiền không đổi được'); END;
DROP TRIGGER orders_money_frozen;
CREATE TRIGGER orders_money_frozen BEFORE UPDATE OF subtotal, discount, total ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND (OLD.status <> 'draft' AND (NEW.subtotal IS NOT OLD.subtotal OR NEW.discount IS NOT OLD.discount OR NEW.total IS NOT OLD.total))
BEGIN SELECT RAISE(ABORT, 'order_money_frozen: đơn đã xác nhận / đã huỷ — tạm tính, giảm giá, tổng không đổi được'); END;
DROP TRIGGER bil_receipt_bank_txn_no_delete;
CREATE TRIGGER bil_receipt_bank_txn_no_delete BEFORE DELETE ON bil_receipt_bank_txn
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = (SELECT r.order_id FROM bil_payment_receipt r WHERE r.id = OLD.receipt_id))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: mã giao dịch đã gắn không xoá được'); END;
DROP TRIGGER ord_service_terms_no_delete;
CREATE TRIGGER ord_service_terms_no_delete BEFORE DELETE ON ord_service_terms
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'terms_append_only: bản chụp không xoá được'); END;
DROP TRIGGER bil_adjustment_request_no_delete;
CREATE TRIGGER bil_adjustment_request_no_delete BEFORE DELETE ON bil_adjustment_request
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'bil_append_only: yêu cầu điều chỉnh không xoá được'); END;
DROP TRIGGER bil_receipt_recon_no_delete;
CREATE TRIGGER bil_receipt_recon_no_delete BEFORE DELETE ON bil_receipt_recon
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = (SELECT r.order_id FROM bil_payment_receipt r WHERE r.id = OLD.receipt_id))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: dấu đối chiếu không xoá được'); END;
DROP TRIGGER ord_service_terms_pax_no_delete;
CREATE TRIGGER ord_service_terms_pax_no_delete BEFORE DELETE ON ord_service_terms_pax
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = (SELECT t.order_id FROM ord_service_terms t WHERE t.id = OLD.terms_id))
BEGIN SELECT RAISE(ABORT, 'terms_append_only: bản chụp số theo loại không xoá được'); END;
DROP TRIGGER dsp_release_event_no_delete;
CREATE TRIGGER dsp_release_event_no_delete BEFORE DELETE ON dsp_release_event
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'dsp_release_event_append_only: sổ sự kiện phân công không xoá'); END;
DROP TRIGGER ord_confirm_request_no_delete;
CREATE TRIGGER ord_confirm_request_no_delete BEFORE DELETE ON ord_confirm_request
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'ord_confirm_request_no_delete: yêu cầu xác nhận không xoá'); END;
DROP TRIGGER vdt_allocation_no_delete;
CREATE TRIGGER vdt_allocation_no_delete BEFORE DELETE ON vdt_allocation
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'vdt_append_only: phân bổ vé chỉ thêm'); END;
DROP TRIGGER vdt_delivery_no_delete;
CREATE TRIGGER vdt_delivery_no_delete BEFORE DELETE ON vdt_delivery
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = (SELECT a.order_id FROM vdt_allocation a WHERE a.id = OLD.allocation_id))
BEGIN SELECT RAISE(ABORT, 'vdt_append_only: lần giao vé chỉ thêm'); END;
DROP TRIGGER vdt_guest_link_no_delete;
CREATE TRIGGER vdt_guest_link_no_delete BEFORE DELETE ON vdt_guest_link
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'vdt_append_only: đường dẫn khách không xoá được — thu hồi'); END;
DROP TRIGGER vdt_ticket_opened_guard;
CREATE TRIGGER vdt_ticket_opened_guard BEFORE UPDATE OF opened_at, opened_by ON vdt_ticket
WHEN NOT EXISTS (SELECT 1 FROM vdt_allocation a JOIN v_ord_purge_ticket ve ON ve.order_id = a.order_id WHERE a.ticket_id = OLD.id AND a.revealed_at IS NOT NULL)
  AND ((NEW.opened_at IS NOT OLD.opened_at OR NEW.opened_by IS NOT OLD.opened_by)
  AND (OLD.opened_at IS NOT NULL OR NEW.opened_at IS NULL OR OLD.withdrawn_at IS NULL OR OLD.stored_at IS NULL
    OR EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND s.ticket_code = OLD.ticket_code)
    OR EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND s.content_hash = OLD.content_hash)
    OR EXISTS (SELECT 1 FROM vdt_ticket s WHERE s.withdrawn_at IS NULL AND (length(s.ticket_code) = 36 AND length(OLD.ticket_code) = 36 AND s.ticket_code NOT GLOB '*[^0-9]*' AND OLD.ticket_code NOT GLOB '*[^0-9]*' AND substr(s.ticket_code, -12) = substr(OLD.ticket_code, -12)))))
BEGIN SELECT RAISE(ABORT, 'vdt_one_way: dấu mở ảnh chỉ ghi một lần, chỉ cho vé đã rút không còn bản đang bán'); END;
DROP TRIGGER orders_manifest_exempt_immutable;
CREATE TRIGGER orders_manifest_exempt_immutable BEFORE UPDATE OF manifest_exempt ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND (NEW.manifest_exempt IS NOT OLD.manifest_exempt)
BEGIN SELECT RAISE(ABORT, 'orders_manifest_exempt_immutable: không sửa dấu miễn danh sách khách của đơn'); END;
DROP TRIGGER bil_attribution_no_delete;
CREATE TRIGGER bil_attribution_no_delete BEFORE DELETE ON bil_attribution
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'bil_append_only: bil_attribution chỉ thêm'); END;
DROP TRIGGER dsp_sales_owner_no_delete;
CREATE TRIGGER dsp_sales_owner_no_delete BEFORE DELETE ON dsp_sales_owner
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'dsp_sales_owner_no_delete: dòng Bán hàng phụ trách không xoá, chỉ khép'); END;
DROP TRIGGER dsp_sales_invite_no_delete;
CREATE TRIGGER dsp_sales_invite_no_delete BEFORE DELETE ON dsp_sales_invite
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'dsp_sales_invite_no_delete: lời mời không xoá, chỉ khép'); END;
DROP TRIGGER bil_credit_reminder_no_delete;
CREATE TRIGGER bil_credit_reminder_no_delete BEFORE DELETE ON bil_credit_reminder
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'bil_append_only: tin nhắc trả sau đã gửi không xoá'); END;
DROP TRIGGER orders_credit_due_forward_only;
CREATE TRIGGER orders_credit_due_forward_only BEFORE UPDATE OF credit_due_at, credit_grace_until ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND (OLD.credit_due_at IS NOT NULL AND (NEW.credit_due_at IS NULL OR NEW.credit_grace_until IS NULL OR NEW.credit_due_at <= OLD.credit_due_at
  OR round((julianday(NEW.credit_grace_until) - julianday(NEW.credit_due_at)) * 86400000) <> round((julianday(OLD.credit_grace_until) - julianday(OLD.credit_due_at)) * 86400000)))
BEGIN SELECT RAISE(ABORT, 'credit_due_forward_only: hạn trả chỉ lùi về sau, giữ nguyên số giờ ân hạn'); END;
DROP TRIGGER orders_company_collects_locked;
CREATE TRIGGER orders_company_collects_locked BEFORE UPDATE OF company_collects_snapshot ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND (OLD.company_collects_snapshot IS NOT NEW.company_collects_snapshot)
BEGIN SELECT RAISE(ABORT, 'company_collects_locked: dấu Khách của đối tác trả cho Công ty chụp một lần lúc lập đơn, không đổi'); END;
DROP TRIGGER bil_soat_tu_ghi_no_delete;
CREATE TRIGGER bil_soat_tu_ghi_no_delete BEFORE DELETE ON bil_soat_tu_ghi
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'bil_append_only: dòng soát không xoá'); END;
DROP TRIGGER vdt_scan_no_delete;
CREATE TRIGGER vdt_scan_no_delete BEFORE DELETE ON vdt_scan
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = COALESCE(OLD.order_id, (SELECT a.order_id FROM vdt_allocation a WHERE a.id = OLD.allocation_id)))
BEGIN SELECT RAISE(ABORT, 'vdt_append_only: lượt quét vé không xoá được — bỏ lượt quét'); END;
DROP TRIGGER bil_receipt_proof_no_delete;
CREATE TRIGGER bil_receipt_proof_no_delete BEFORE DELETE ON bil_receipt_proof
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = (SELECT r.order_id FROM bil_payment_receipt r WHERE r.id = OLD.receipt_id))
BEGIN SELECT RAISE(ABORT, 'proof_no_delete: ảnh biên lai không xoá dòng — quyết xoá bằng purged_at'); END;
DROP TRIGGER bil_agent_remittance_no_delete;
CREATE TRIGGER bil_agent_remittance_no_delete BEFORE DELETE ON bil_agent_remittance
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'remittance_no_delete: khoản nộp không xoá'); END;
DROP TRIGGER bil_remittance_proof_no_delete;
CREATE TRIGGER bil_remittance_proof_no_delete BEFORE DELETE ON bil_remittance_proof
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = (SELECT r.order_id FROM bil_agent_remittance r WHERE r.id = OLD.remittance_id))
BEGIN SELECT RAISE(ABORT, 'proof_no_delete: ảnh biên lai không xoá dòng — quyết xoá bằng purged_at'); END;
DROP TRIGGER bil_remittance_bank_txn_no_delete;
CREATE TRIGGER bil_remittance_bank_txn_no_delete BEFORE DELETE ON bil_remittance_bank_txn
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = (SELECT r.order_id FROM bil_agent_remittance r WHERE r.id = OLD.remittance_id))
BEGIN SELECT RAISE(ABORT, 'bil_append_only: mã giao dịch của khoản nộp đã gắn không xoá được'); END;
DROP TRIGGER ord_member_submit_no_delete;
CREATE TRIGGER ord_member_submit_no_delete BEFORE DELETE ON ord_member_submit
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'ord_member_submit_no_delete: dòng chờ người quản lý không xoá'); END;
DROP TRIGGER orders_partner_cash_only_guard;
CREATE TRIGGER orders_partner_cash_only_guard BEFORE UPDATE OF partner_cash_only ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND ((OLD.partner_cash_only IS NULL AND NEW.partner_cash_only IS NOT NULL AND NOT (OLD.status = 'draft' AND NEW.status = 'confirmed'))
  OR (OLD.partner_cash_only IS NOT NULL AND NEW.partner_cash_only IS NULL))
BEGIN SELECT RAISE(ABORT, 'partner_cash_only_locked: dấu «đơn đối tác chỉ thu hộ tiền mặt» chỉ gắn lúc xác nhận, không gỡ được'); END;
DROP TRIGGER orders_credit_basis_guard;
CREATE TRIGGER orders_credit_basis_guard BEFORE UPDATE OF credit_basis ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND (NEW.credit_basis IS NOT OLD.credit_basis
  AND (OLD.credit_basis IS NOT NULL
    OR NOT (OLD.credit_due_at IS NULL AND NEW.credit_due_at IS NOT NULL AND NEW.payment_term = 'CREDIT' AND OLD.status <> 'draft')))
BEGIN SELECT RAISE(ABORT, 'credit_basis_locked: loại trả sau chỉ chụp một lần lúc xác nhận, không đổi được'); END;
DROP TRIGGER ord_checkin_payment_no_delete;
CREATE TRIGGER ord_checkin_payment_no_delete BEFORE DELETE ON ord_checkin_payment
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'checkin_payment_append_only: lựa chọn «Trả lúc check-in» chỉ thêm, không xoá'); END;
DROP TRIGGER abg_photo_no_delete;
CREATE TRIGGER abg_photo_no_delete BEFORE DELETE ON abg_photo
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'photo_no_delete: ảnh bàn giao không xoá dòng — quyết gỡ bằng purged_at'); END;
DROP TRIGGER ord_order_trash_no_delete;
CREATE TRIGGER ord_order_trash_no_delete BEFORE DELETE ON ord_order_trash
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng Thùng rác, lịch sử xoá và khôi phục được giữ mãi'); END;
DROP TRIGGER ord_order_trash_restore_once;
CREATE TRIGGER ord_order_trash_restore_once BEFORE UPDATE ON ord_order_trash
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
  AND (OLD.restored_at IS NOT NULL
  OR NEW.restored_at IS NULL OR NEW.restored_by IS NULL OR NEW.restore_reason IS NULL
  OR NEW.id IS NOT OLD.id OR NEW.order_id IS NOT OLD.order_id OR NEW.deleted_at IS NOT OLD.deleted_at OR NEW.deleted_by IS NOT OLD.deleted_by
  OR NEW.reason IS NOT OLD.reason OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by)
BEGIN SELECT RAISE(ABORT, 'thung_rac: dòng Thùng rác chỉ khôi phục được một lần, các cột khác không đổi'); END;
DROP TRIGGER orders_destination_locked;
CREATE TRIGGER orders_destination_locked BEFORE UPDATE OF destination_code ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND (NEW.destination_code IS NOT OLD.destination_code AND OLD.status <> 'draft')
BEGIN SELECT RAISE(ABORT, 'destination_locked: điểm đến của đơn chỉ đổi được khi đơn còn nháp'); END;
DROP TRIGGER orders_transfer_fee_on_booker_guard;
CREATE TRIGGER orders_transfer_fee_on_booker_guard BEFORE UPDATE OF transfer_fee_on_booker ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND (NEW.transfer_fee_on_booker IS NOT OLD.transfer_fee_on_booker
  AND (OLD.transfer_fee_on_booker IS NOT NULL OR NOT (OLD.status = 'draft' AND NEW.status = 'confirmed')))
BEGIN SELECT RAISE(ABORT, 'transfer_fee_on_booker_locked: dấu «phí đưa đón do bên đặt trả» chỉ ghi một lần lúc xác nhận, không đổi được'); END;
DROP TRIGGER orders_booker_partner_snapshot_guard;
CREATE TRIGGER orders_booker_partner_snapshot_guard BEFORE UPDATE OF booker_partner_snapshot ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND ((OLD.booker_partner_snapshot IS NULL AND NEW.booker_partner_snapshot IS NOT NULL AND NOT (OLD.status = 'draft' AND NEW.status = 'confirmed'))
  OR (OLD.booker_partner_snapshot IS NOT NULL AND NEW.booker_partner_snapshot IS NULL))
BEGIN SELECT RAISE(ABORT, 'booker_partner_snapshot_locked: dấu «đơn đối tác» chỉ chụp lúc xác nhận và khi đổi khách, không gỡ được'); END;
DROP TRIGGER orders_trash_frozen_booker;
CREATE TRIGGER orders_trash_frozen_booker BEFORE UPDATE ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND (EXISTS (SELECT 1 FROM v_ord_order_trash t WHERE t.order_id = OLD.id)
  AND NOT (NEW.booker_party_id IS NOT NULL AND NEW.booker_party_id IS NOT OLD.booker_party_id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
DROP TRIGGER ord_credit_approval_no_delete;
CREATE TRIGGER ord_credit_approval_no_delete BEFORE DELETE ON ord_credit_approval
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'credit_approval_append_only: dòng duyệt trả sau chỉ thêm, không xoá'); END;
DROP TRIGGER orders_payment_term_locked;
CREATE TRIGGER orders_payment_term_locked BEFORE UPDATE OF payment_term ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND (NEW.payment_term <> OLD.payment_term AND OLD.status <> 'draft'
  AND NOT (OLD.payment_term = 'PREPAID' AND NEW.payment_term = 'CREDIT' AND OLD.status = 'confirmed' AND NEW.status = 'confirmed'
    AND EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = OLD.id)
    AND ((NEW.credit_due_at IS NOT NULL AND NEW.credit_grace_until IS NOT NULL)
      OR (NEW.credit_due_at IS NULL AND NEW.credit_grace_until IS NULL
        AND EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = OLD.id AND a.awaiting_tickets = 1)))))
BEGIN SELECT RAISE(ABORT, 'payment_term_locked: hình thức thanh toán chỉ đổi được khi đơn còn nháp'); END;
DROP TRIGGER orders_credit_due_on_tickets;
CREATE TRIGGER orders_credit_due_on_tickets BEFORE UPDATE OF credit_due_at, credit_grace_until ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND (OLD.credit_due_at IS NULL AND (NEW.credit_due_at IS NOT NULL OR NEW.credit_grace_until IS NOT NULL)
  AND EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = OLD.id AND a.awaiting_tickets = 1)
  AND (NEW.credit_due_at IS NULL OR NEW.credit_grace_until IS NULL OR NEW.status <> 'confirmed'
    OR EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = OLD.id
      AND (round((julianday(NEW.credit_due_at) - julianday(a.created_at)) * 86400000) < a.term_hours * 3600000
        OR round((julianday(NEW.credit_grace_until) - julianday(NEW.credit_due_at)) * 86400000) <> a.grace_hours * 3600000))))
BEGIN SELECT RAISE(ABORT, 'credit_due_on_tickets: hạn trả khi đủ vé phải tính theo số giờ đã chụp lúc duyệt'); END;
DROP TRIGGER orders_agent_ledger_basis_guard;
CREATE TRIGGER orders_agent_ledger_basis_guard BEFORE UPDATE OF agent_ledger_basis ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND (NEW.agent_ledger_basis IS NOT OLD.agent_ledger_basis
  AND (OLD.agent_ledger_basis IS NOT NULL OR NOT (OLD.status = 'draft' AND NEW.status = 'confirmed')
    OR (NEW.agent_ledger_basis IS 1 AND NEW.transfer_fee_on_booker IS NOT 1)))
BEGIN SELECT RAISE(ABORT, 'agent_ledger_basis_locked: dấu luật sổ của đơn chỉ ghi một lần lúc xác nhận, cùng dấu phí đưa đón, không đổi được'); END;
DROP TRIGGER orders_declared_deposit_locked;
CREATE TRIGGER orders_declared_deposit_locked BEFORE UPDATE OF declared_deposit ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND (NEW.declared_deposit <> OLD.declared_deposit
  AND (OLD.status <> 'draft' OR EXISTS (SELECT 1 FROM ord_confirm_request y WHERE y.order_id = OLD.id AND y.decided_at IS NULL))
  AND NOT (OLD.agent_ledger_basis IS 1 AND OLD.status = 'confirmed' AND NEW.status = 'confirmed' AND OLD.completed_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'declared_deposit_locked: lời khai đặt cọc đã khoá'); END;
DROP TRIGGER orders_collect_on_behalf_locked;
CREATE TRIGGER orders_collect_on_behalf_locked BEFORE UPDATE OF collect_on_behalf_amount ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND (NEW.collect_on_behalf_amount IS NOT OLD.collect_on_behalf_amount
  AND (OLD.status <> 'draft' OR EXISTS (SELECT 1 FROM ord_confirm_request y WHERE y.order_id = OLD.id AND y.decided_at IS NULL))
  AND NOT (OLD.agent_ledger_basis IS 1 AND OLD.status = 'confirmed' AND NEW.status = 'confirmed' AND OLD.delivered_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'collect_on_behalf_locked: số nhờ Tour Đảo thu hộ đã khoá'); END;
DROP TRIGGER orders_delivered_lock;
CREATE TRIGGER orders_delivered_lock BEFORE UPDATE ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND (OLD.delivered_at IS NOT NULL
  AND NOT (OLD.completed_at IS NULL AND NEW.completed_at IS NOT NULL
    AND NEW.id IS OLD.id AND NEW.order_code IS OLD.order_code AND NEW.purged_at IS OLD.purged_at AND NEW.staff_id IS OLD.staff_id AND NEW.status IS OLD.status
    AND NEW.customer_name IS OLD.customer_name AND NEW.customer_phone IS OLD.customer_phone AND NEW.customer_email IS OLD.customer_email
    AND NEW.customer_note IS OLD.customer_note AND NEW.subtotal IS OLD.subtotal AND NEW.discount IS OLD.discount AND NEW.total IS OLD.total
    AND NEW.deposit_amount IS OLD.deposit_amount AND NEW.deposit_method IS OLD.deposit_method AND NEW.remaining_amount IS OLD.remaining_amount
    AND NEW.payment_note IS OLD.payment_note AND NEW.created_at IS OLD.created_at AND NEW.confirmed_at IS OLD.confirmed_at
    AND NEW.booker_party_id IS OLD.booker_party_id AND NEW.delivered_at IS OLD.delivered_at AND NEW.delivered_by IS OLD.delivered_by
    AND NEW.manifest_exempt IS OLD.manifest_exempt AND NEW.declared_deposit IS OLD.declared_deposit AND NEW.sales_invitee_party_id IS OLD.sales_invitee_party_id
    AND NEW.payment_term IS OLD.payment_term AND NEW.credit_due_date IS OLD.credit_due_date
    AND NEW.credit_due_at IS OLD.credit_due_at AND NEW.credit_grace_until IS OLD.credit_grace_until
    AND NEW.company_collects_snapshot IS OLD.company_collects_snapshot
    AND NEW.acting_party_id IS OLD.acting_party_id AND NEW.acting_link_kind IS OLD.acting_link_kind
    AND NEW.partner_cash_only IS OLD.partner_cash_only AND NEW.credit_basis IS OLD.credit_basis
    AND NEW.destination_code IS OLD.destination_code
    AND NEW.transfer_fee_on_booker IS OLD.transfer_fee_on_booker
    AND NEW.booker_partner_snapshot IS OLD.booker_partner_snapshot
    AND NEW.agent_ledger_basis IS OLD.agent_ledger_basis AND NEW.collect_on_behalf_amount IS OLD.collect_on_behalf_amount
    AND NEW.collect_on_behalf_reviewed IS OLD.collect_on_behalf_reviewed)
  AND NOT (OLD.payment_term = 'CREDIT' AND NEW.credit_due_at IS NOT NULL AND NEW.credit_due_at IS NOT OLD.credit_due_at
    AND NEW.id IS OLD.id AND NEW.order_code IS OLD.order_code AND NEW.purged_at IS OLD.purged_at AND NEW.staff_id IS OLD.staff_id AND NEW.status IS OLD.status
    AND NEW.customer_name IS OLD.customer_name AND NEW.customer_phone IS OLD.customer_phone AND NEW.customer_email IS OLD.customer_email
    AND NEW.customer_note IS OLD.customer_note AND NEW.subtotal IS OLD.subtotal AND NEW.discount IS OLD.discount AND NEW.total IS OLD.total
    AND NEW.deposit_amount IS OLD.deposit_amount AND NEW.deposit_method IS OLD.deposit_method AND NEW.remaining_amount IS OLD.remaining_amount
    AND NEW.payment_note IS OLD.payment_note AND NEW.created_at IS OLD.created_at AND NEW.confirmed_at IS OLD.confirmed_at
    AND NEW.booker_party_id IS OLD.booker_party_id AND NEW.delivered_at IS OLD.delivered_at AND NEW.delivered_by IS OLD.delivered_by
    AND NEW.completed_at IS OLD.completed_at AND NEW.completed_by IS OLD.completed_by
    AND NEW.manifest_exempt IS OLD.manifest_exempt AND NEW.declared_deposit IS OLD.declared_deposit AND NEW.sales_invitee_party_id IS OLD.sales_invitee_party_id
    AND NEW.payment_term IS OLD.payment_term
    AND NEW.company_collects_snapshot IS OLD.company_collects_snapshot
    AND NEW.acting_party_id IS OLD.acting_party_id AND NEW.acting_link_kind IS OLD.acting_link_kind
    AND NEW.partner_cash_only IS OLD.partner_cash_only AND NEW.credit_basis IS OLD.credit_basis
    AND NEW.destination_code IS OLD.destination_code
    AND NEW.transfer_fee_on_booker IS OLD.transfer_fee_on_booker
    AND NEW.booker_partner_snapshot IS OLD.booker_partner_snapshot
    AND NEW.agent_ledger_basis IS OLD.agent_ledger_basis AND NEW.collect_on_behalf_amount IS OLD.collect_on_behalf_amount
    AND NEW.collect_on_behalf_reviewed IS OLD.collect_on_behalf_reviewed)
  AND NOT (OLD.agent_ledger_basis IS 1 AND OLD.completed_at IS NULL AND NEW.declared_deposit IS NOT OLD.declared_deposit
    AND NEW.id IS OLD.id AND NEW.order_code IS OLD.order_code AND NEW.purged_at IS OLD.purged_at AND NEW.staff_id IS OLD.staff_id AND NEW.status IS OLD.status
    AND NEW.customer_name IS OLD.customer_name AND NEW.customer_phone IS OLD.customer_phone AND NEW.customer_email IS OLD.customer_email
    AND NEW.customer_note IS OLD.customer_note AND NEW.subtotal IS OLD.subtotal AND NEW.discount IS OLD.discount AND NEW.total IS OLD.total
    AND NEW.deposit_amount IS OLD.deposit_amount AND NEW.deposit_method IS OLD.deposit_method AND NEW.remaining_amount IS OLD.remaining_amount
    AND NEW.payment_note IS OLD.payment_note AND NEW.created_at IS OLD.created_at AND NEW.confirmed_at IS OLD.confirmed_at
    AND NEW.booker_party_id IS OLD.booker_party_id AND NEW.delivered_at IS OLD.delivered_at AND NEW.delivered_by IS OLD.delivered_by
    AND NEW.completed_at IS OLD.completed_at AND NEW.completed_by IS OLD.completed_by
    AND NEW.manifest_exempt IS OLD.manifest_exempt AND NEW.sales_invitee_party_id IS OLD.sales_invitee_party_id
    AND NEW.payment_term IS OLD.payment_term AND NEW.credit_due_date IS OLD.credit_due_date
    AND NEW.credit_due_at IS OLD.credit_due_at AND NEW.credit_grace_until IS OLD.credit_grace_until
    AND NEW.company_collects_snapshot IS OLD.company_collects_snapshot
    AND NEW.acting_party_id IS OLD.acting_party_id AND NEW.acting_link_kind IS OLD.acting_link_kind
    AND NEW.partner_cash_only IS OLD.partner_cash_only AND NEW.credit_basis IS OLD.credit_basis
    AND NEW.destination_code IS OLD.destination_code
    AND NEW.transfer_fee_on_booker IS OLD.transfer_fee_on_booker
    AND NEW.booker_partner_snapshot IS OLD.booker_partner_snapshot
    AND NEW.agent_ledger_basis IS OLD.agent_ledger_basis AND NEW.collect_on_behalf_amount IS OLD.collect_on_behalf_amount
    AND NEW.collect_on_behalf_reviewed IS OLD.collect_on_behalf_reviewed))
BEGIN SELECT RAISE(ABORT, 'order_delivered: đơn đã tới bước Khách đã trả đủ, không sửa được'); END;
DROP TRIGGER orders_trash_frozen_update;
CREATE TRIGGER orders_trash_frozen_update BEFORE UPDATE OF id, purged_at, order_code, staff_id, status, customer_name, customer_phone, customer_email, customer_note, subtotal, discount, total,
    deposit_amount, deposit_method, remaining_amount, payment_note, created_at, confirmed_at, delivered_at, delivered_by, completed_at, completed_by,
    manifest_exempt, declared_deposit, sales_invitee_party_id, payment_term, credit_due_date, credit_due_at, credit_grace_until,
    company_collects_snapshot, acting_party_id, acting_link_kind, partner_cash_only, credit_basis, destination_code, transfer_fee_on_booker, booker_partner_snapshot,
    agent_ledger_basis, collect_on_behalf_amount, collect_on_behalf_reviewed
  ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_ord_purge_ticket ve WHERE ve.order_id = OLD.id)
  AND (EXISTS (SELECT 1 FROM v_ord_order_trash t WHERE t.order_id = OLD.id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
