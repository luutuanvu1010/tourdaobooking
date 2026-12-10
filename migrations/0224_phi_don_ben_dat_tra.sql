-- Migration 0224 — ADR-0251 Q1, Q2, Q3.2 (accepted 2026-12-09; kế hoạch bản 4 Task 2): phí đưa đón chỉ đối tác trả Công ty. Module `orders` (dấu, trigger tiền) và `billing`
-- (loại dòng / loại phiếu, trigger sổ). Xây trên lỗ đang hở HC-5.19 và HC-4.2 — khoá `xay_tren_cho_phep_adr_0251` ở docs/quyen-hoan.json.
-- CHỈ MỞ RỘNG: một cột cho phép trống, một view, một trigger gác mới; TẠO LẠI (giữ tên) sáu trigger: orders_trash_frozen_booker (0196, chép nguyên — chỉ gỡ để câu điền qua), orders_delivered_lock (chép NGUYÊN thân 0187, thêm cột mới ở cả hai
-- nhánh — NT-R6), orders_trash_frozen_update (0196, thêm cột mới), orders_confirm_subtotal_matches (0081, hiểu dấu), bil_posting_order_required (0112, thêm loại phiếu), bil_refund_within_held (0135, bỏ dòng phí).
-- Dữ liệu: điền dấu 0 cho mọi đơn đã rời nháp (không đổi số nào); viết lại tổng của đơn NHÁP có dòng phí VÀ bên đặt hiện là đối tác được hưởng (đơn đã xác nhận không đổi).
-- Tệp KHÔNG tự mở/đóng giao dịch. Không `CASE … END)` trong thân trigger. Thân trigger chỉ đọc bảng cùng module hoặc view công bố.
-- HOÀN TÁC: D1 không có bước «down». Mã cũ không đọc cột mới; nhưng đơn đã xác nhận theo luật mới (dấu 1) có tổng KHÔNG gồm phí — lùi bản mã là cửa một chiều với các đơn đó
-- (ADR-0251 mục Hoàn tác). Bật chế độ bảo trì trong lúc áp (mã cũ lưu nháp sẽ ghi lại tổng gồm phí).

-- 1. Dấu trên đơn. NULL = đơn chưa từng xác nhận (nháp; nháp huỷ thẳng giữ NULL). 0 = luật cũ (phí trong tổng của khách). 1 = luật mới: bên đặt lúc xác nhận là hồ sơ được
-- hưởng hoa hồng (cùng vế EXISTS với BOOKER_LA_DOI_TAC của orders/repository.ts) — phí không nằm trong tổng của khách, bên đặt nợ Công ty khoản phí trên sổ (PHI_DUA_DON).
ALTER TABLE orders ADD COLUMN transfer_fee_on_booker INTEGER CHECK (transfer_fee_on_booker IS NULL OR transfer_fee_on_booker IN (0, 1));

-- 2. Điền đơn cũ: mọi đơn đã rời nháp mang luật cũ. Gỡ TRƯỚC ba khoá chặn câu điền (bài học 0143, 0187; khuôn 0225 mục 2): khoá «Khách đã trả đủ» (0187 — khoá cũ
-- không biết cột mới nên chặn mọi UPDATE trên đơn đã giao) và hai khoá Thùng rác (0196 — orders_trash_frozen_booker là BEFORE UPDATE mọi cột nên chặn câu điền trên đơn
-- ở Thùng rác; orders_trash_frozen_update chặn câu viết lại tổng ở mục 3 trên nháp ở Thùng rác). Lần áp production đầu 10/12/2026 vấp đúng chỗ này (`da_xoa`).
-- Cả ba dựng lại ở mục 5, 5b, 5c, vẫn trong cùng lần áp. Trigger gác (mục 4) tạo SAU câu điền (câu điền không đổi trạng thái nên trigger sẽ chặn nó). Câu điền không đổi tiền,
-- không đổi trạng thái: các trigger khác trên orders không vướng (`orders_money_update` xét giá trị MỚI, mà tiền không đổi — lập luận như 0187 mục 2).
DROP TRIGGER orders_delivered_lock;
DROP TRIGGER orders_trash_frozen_update;
DROP TRIGGER orders_trash_frozen_booker;
UPDATE orders SET transfer_fee_on_booker = 0 WHERE status <> 'draft';

-- 3. Đơn NHÁP có dòng phí VÀ bên đặt hiện là đối tác được hưởng: trừ tổng dòng phí khỏi tạm tính, tổng, còn lại (ADR-0251 Q1.3). Nháp không đối tác giữ tổng gồm phí như hôm nay.
-- Gác thêm (phán quyết B4-R3 của người thi công): bỏ qua nháp mà lời khai đặt cọc hoặc cọc cũ lớn hơn tổng MỚI — migration không tự sửa lời khai / cọc (ADR không cho);
-- trigger 0136 / 0007 sẽ chặn cả lần áp nếu cố viết. Nháp đó giữ tổng gồm phí; lần lưu nháp hoặc xác nhận kế tiếp tính lại và báo người lập như mọi lời khai vượt tổng.
UPDATE orders SET
    subtotal = subtotal - (SELECT SUM(i.line_total) FROM order_item i WHERE i.order_id = orders.id AND i.line_kind = 'TRANSFER_FEE'),
    total = total - (SELECT SUM(i.line_total) FROM order_item i WHERE i.order_id = orders.id AND i.line_kind = 'TRANSFER_FEE'),
    remaining_amount = remaining_amount - (SELECT SUM(i.line_total) FROM order_item i WHERE i.order_id = orders.id AND i.line_kind = 'TRANSFER_FEE')
  WHERE status = 'draft'
    AND EXISTS (SELECT 1 FROM order_item i WHERE i.order_id = orders.id AND i.line_kind = 'TRANSFER_FEE' AND i.line_total > 0)
    AND EXISTS (SELECT 1 FROM v_pty_open_role r JOIN v_prc_beneficiary_role b ON b.role_type_code = r.role_type_code WHERE r.party_id = orders.booker_party_id)
    AND total - (SELECT SUM(i.line_total) FROM order_item i WHERE i.order_id = orders.id AND i.line_kind = 'TRANSFER_FEE') >= declared_deposit
    AND total - (SELECT SUM(i.line_total) FROM order_item i WHERE i.order_id = orders.id AND i.line_kind = 'TRANSFER_FEE') >= deposit_amount
    AND subtotal - (SELECT SUM(i.line_total) FROM order_item i WHERE i.order_id = orders.id AND i.line_kind = 'TRANSFER_FEE') >= 0;

-- 4. Cách đổi dấu (khuôn orders_partner_cash_only_guard của 0184): NULL → 0 hoặc 1 CHỈ trong chính câu xác nhận (nháp → xác nhận); giá trị đã có không đổi (kể cả «Đổi khách»
-- sau xác nhận — khác partner_cash_only); không về NULL.
CREATE TRIGGER orders_transfer_fee_on_booker_guard BEFORE UPDATE OF transfer_fee_on_booker ON orders
WHEN NEW.transfer_fee_on_booker IS NOT OLD.transfer_fee_on_booker
  AND (OLD.transfer_fee_on_booker IS NOT NULL OR NOT (OLD.status = 'draft' AND NEW.status = 'confirmed'))
BEGIN SELECT RAISE(ABORT, 'transfer_fee_on_booker_locked: dấu «phí đưa đón do bên đặt trả» chỉ ghi một lần lúc xác nhận, không đổi được'); END;

-- 5. Khoá «đơn đã xong» phủ MỌI cột (NT-R6, NT-R6b ở src/migrations-orders-da-giao.test.ts): chép NGUYÊN thân 0223 (bản 0187 + destination_code), thêm transfer_fee_on_booker ở cả hai nhánh. (Bản cũ đã gỡ ở mục 2.)
CREATE TRIGGER orders_delivered_lock BEFORE UPDATE ON orders
WHEN OLD.delivered_at IS NOT NULL
  AND NOT (OLD.completed_at IS NULL AND NEW.completed_at IS NOT NULL
    AND NEW.id IS OLD.id AND NEW.order_code IS OLD.order_code AND NEW.staff_id IS OLD.staff_id AND NEW.status IS OLD.status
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
    AND NEW.transfer_fee_on_booker IS OLD.transfer_fee_on_booker)
  AND NOT (OLD.payment_term = 'CREDIT' AND NEW.credit_due_at IS NOT NULL AND NEW.credit_due_at IS NOT OLD.credit_due_at
    AND NEW.id IS OLD.id AND NEW.order_code IS OLD.order_code AND NEW.staff_id IS OLD.staff_id AND NEW.status IS OLD.status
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
    AND NEW.transfer_fee_on_booker IS OLD.transfer_fee_on_booker)
BEGIN SELECT RAISE(ABORT, 'order_delivered: đơn đã tới bước Khách đã trả đủ, không sửa được'); END;

-- 5b. Khoá Thùng rác phủ MỌI cột trừ hai cột của hình gộp hồ sơ (0196; bài cotLotThungRac ở src/migrations-thung-rac-don.test.ts): TẠO LẠI orders_trash_frozen_update, chép
-- NGUYÊN danh sách 0223 (bản 0196 + destination_code), thêm transfer_fee_on_booker. Thân, điều kiện, lời báo không đổi. (Bản cũ đã gỡ ở mục 2.)
CREATE TRIGGER orders_trash_frozen_update BEFORE UPDATE OF
    id, order_code, staff_id, status, customer_name, customer_phone, customer_email, customer_note, subtotal, discount, total,
    deposit_amount, deposit_method, remaining_amount, payment_note, created_at, confirmed_at, delivered_at, delivered_by, completed_at, completed_by,
    manifest_exempt, declared_deposit, sales_invitee_party_id, payment_term, credit_due_date, credit_due_at, credit_grace_until,
    company_collects_snapshot, acting_party_id, acting_link_kind, partner_cash_only, credit_basis, destination_code, transfer_fee_on_booker
  ON orders
WHEN EXISTS (SELECT 1 FROM v_ord_order_trash t WHERE t.order_id = OLD.id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- 5c. Dựng lại orders_trash_frozen_booker (gỡ ở mục 2): chép NGUYÊN 0196 (bản mới nhất), không đổi.
CREATE TRIGGER orders_trash_frozen_booker BEFORE UPDATE ON orders
WHEN EXISTS (SELECT 1 FROM v_ord_order_trash t WHERE t.order_id = OLD.id)
  AND NOT (NEW.booker_party_id IS NOT NULL AND NEW.booker_party_id IS NOT OLD.booker_party_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- 6. Khớp tạm tính LÚC xác nhận (0081 mục 3) hiểu dấu: dấu 1 ⇒ tạm tính = Σ thành tiền dòng DỊCH VỤ (phí không nằm trong tổng của khách); dấu 0 hoặc để trống ⇒ Σ MỌI dòng
-- như trước. Máy chủ quyết dấu trước lô (`chuanBiPhiDonXacNhan`) bằng cùng vị từ với câu xác nhận; vai bên đặt đổi giữa lúc đọc và lúc ghi ⇒ trigger này huỷ cả lô (an toàn).
DROP TRIGGER orders_confirm_subtotal_matches;
CREATE TRIGGER orders_confirm_subtotal_matches BEFORE UPDATE OF status ON orders
WHEN NEW.status = 'confirmed' AND OLD.status <> 'confirmed'
  AND NEW.subtotal IS NOT (SELECT COALESCE(SUM(i.line_total), 0) FROM order_item i WHERE i.order_id = NEW.id
    AND (COALESCE(NEW.transfer_fee_on_booker, 0) = 0 OR i.line_kind = 'SERVICE'))
BEGIN SELECT RAISE(ABORT, 'order_subtotal_mismatch: tạm tính của đơn khác tổng thành tiền các dòng'); END;

-- 7. Sổ (ADR-0251 Q2): loại dòng và loại phiếu `PHI_DUA_DON` — khoản bên đặt nợ Công ty về phí đưa đón (không phải tiền khách giữ hộ, không phải dòng thương mại). Không có
-- đường điều chỉnh tay (Q2.5, kiểm ở mã `dieu-chinh.ts`). Phiếu phí luôn gắn một đơn: TẠO LẠI bil_posting_order_required (nguồn 0112; chỉ thêm 'PHI_DUA_DON').
INSERT INTO bil_debt_kind (code, name, sort_order, active) VALUES ('PHI_DUA_DON', 'Phí đưa đón', 11, 1);
INSERT INTO bil_posting_kind (code, name, sort_order, active) VALUES ('PHI_DUA_DON', 'Phí đưa đón', 11, 1);
DROP TRIGGER bil_posting_order_required;
CREATE TRIGGER bil_posting_order_required BEFORE INSERT ON bil_posting
WHEN NEW.kind_code IN ('DELIVERED', 'COMPLETED', 'RECEIPT', 'REFUND', 'COMPANY_RECEIVED', 'COUNTERPARTY_CONFIRMED', 'PHI_DUA_DON') AND NEW.order_id IS NULL
BEGIN SELECT RAISE(ABORT, 'bil_order_required: phiếu loại này phải gắn một đơn'); END;

-- 8. Trần hoàn tiền cho khách của người đang giữ (ADR-0251 Q3.2): TẠO LẠI bil_refund_within_held (nguồn 0135) — đổi DUY NHẤT: số «đang giữ» không tính thêm dòng
-- PHI_DUA_DON (nợ phí không phải tiền khách mà bên đặt cầm). Hai nơi: hàm máy chủ `kiemHoanNguoiGiu` phải bỏ cùng loại (Task 5 kế hoạch bản 4).
DROP TRIGGER bil_refund_within_held;
CREATE TRIGGER bil_refund_within_held BEFORE INSERT ON bil_payment_receipt
WHEN NEW.kind_code = 'CUSTOMER_REFUND' AND NEW.reverses_id IS NULL
  AND EXISTS (SELECT 1 FROM v_pty_owner_company)
  AND NEW.collector_party_id NOT IN (SELECT party_id FROM v_pty_owner_company)
  AND NEW.amount > COALESCE((
    SELECT SUM(CASE WHEN l.debtor_party_id = NEW.collector_party_id THEN l.amount ELSE -l.amount END) FROM bil_debt_line l
    WHERE l.order_id = NEW.order_id AND l.kind_code NOT IN ('ATTRIBUTION', 'PHI_DUA_DON')
      AND ((l.debtor_party_id = NEW.collector_party_id AND l.creditor_party_id IN (SELECT party_id FROM v_pty_owner_company))
        OR (l.creditor_party_id = NEW.collector_party_id AND l.debtor_party_id IN (SELECT party_id FROM v_pty_owner_company)))), 0)
BEGIN SELECT RAISE(ABORT, 'refund_exceeds_held: số hoàn vượt số người trả đang giữ cho đơn'); END;

-- 9. View công bố cho billing (khuôn v_ord_thu_ho_tien_mat của 0184): chỉ khoá + dấu.
CREATE VIEW v_ord_phi_ben_dat AS SELECT id, transfer_fee_on_booker FROM orders;

-- 10. View công bố của audit cho billing (ADR-0251 Q2.1, khuôn v_aud_order_cmd của 0089): phiếu «Phí đưa đón» chỉ chèn khi dòng nhật ký của CHÍNH lệnh làm phí đổi đã ghi.
-- View hẹp RIÊNG — không nới v_aud_order_event (hộp thư) hay v_aud_order_cmd (cổng chuyến): hai tập đó có nghĩa khác, bài kiểm ghim từng tập.
CREATE VIEW v_aud_phi_don_cmd AS
  SELECT id, order_id, action FROM audit_log
   WHERE order_id IS NOT NULL
     AND action IN ('confirmed', 'cancelled', 'order_cancelled_by_field', 'order_money_adjusted', 'order_money_adjusted_by_field', 'booker_changed');

-- 11. Mốc của kiểm định kỳ R-ORD-PD-4 (khuôn ord_audit_cutoff 0090 / 0112; kế hoạch bản 4 Task 7): đơn xác nhận TỪ lúc áp migration này phải mang dấu (0 hoặc 1) — mã luôn ghi dấu
-- trong câu xác nhận (phán quyết B4-R5); dấu trống sau mốc là đơn xác nhận ngoài đường của mã. Mốc = lúc áp.
INSERT INTO ord_audit_cutoff (code, cutoff_at, created_at, created_by, updated_at, updated_by)
VALUES ('R-ORD-PD-4', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'he-thong', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'he-thong');
