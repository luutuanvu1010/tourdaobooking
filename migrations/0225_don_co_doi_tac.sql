-- Migration 0225 (số tạm 0208 lúc thi công; đổi khi gộp sau 0224) — ADR-0250 (chủ duyệt 2026-12-09): mọi đơn có đối tác đứng tên. Đ1 loại đối tác «Khách lẻ» (LD_MUA_MOI), Đ4 dấu «đơn đối tác» chụp theo đơn,
-- Đ7 «khách thuần» coi «Khách lẻ» như Khách hàng. Phán quyết điều phối B3-R1 (dựng lại CẢ hai trigger liệt kê cột của orders), B3-R2 (dựng lại CẢ hai view), B3-R6
-- (điền dấu bằng biểu thức CŨ, không vế công ty chủ). Xây trên lỗ đang hở HC-5.19: khoá cho phép `xay_tren_cho_phep_adr_0250` ở docs/quyen-hoan.json.
-- CHỈ MỞ RỘNG (expand): một cột cho phép trống, một trigger mới, ba trigger TẠO LẠI giữ tên (chép NGUYÊN thân bản mới nhất, chỉ cộng cột mới), hai view TẠO LẠI giữ tên
-- và cột, một loại đối tác, một mốc kiểm. Không xoá dòng nào. Tệp KHÔNG tự mở/đóng giao dịch. Không `CASE … END)` trong thân trigger.
-- HOÀN TÁC: D1 không có bước "down"; phát hành lại bản trước — mã cũ không đọc cột mới; «Khách lẻ» với mã cũ là một loại đối tác thường (ADR-0250 mục Hoàn tác).

-- 1. Cột. NULL = đơn còn nháp (đọc vai hiện tại của bên đặt). 1 = đơn đối tác, 0 = không — chụp ở câu xác nhận (order_confirm), chụp lại ở «Đổi khách» (changeBooker).
ALTER TABLE orders ADD COLUMN booker_partner_snapshot INTEGER CHECK (booker_partner_snapshot IS NULL OR booker_partner_snapshot IN (0, 1));

-- 2. Gỡ các trigger chặn câu điền TRƯỚC khi điền (bài học 0143, 0187): khoá «Khách đã trả đủ» (0187) và hai khoá Thùng rác (0196) — orders_trash_frozen_booker là
-- BEFORE UPDATE mọi cột nên chặn câu điền trên đơn ở Thùng rác. Cả ba dựng lại ở mục 5, vẫn trong cùng lần áp.
-- Các trigger BEFORE UPDATE ON orders còn lại không vướng câu điền: loại `UPDATE OF <cột khác>` không bắn (câu điền chỉ SET booker_partner_snapshot);
-- orders_confirm_requires_trip (0008), orders_confirm_requires_leg_date (0034) chỉ xét lúc đổi sang confirmed (câu điền không đổi trạng thái); orders_money_update (0007)
-- xét công thức tiền của dòng MỚI ở mọi UPDATE — không đơn nào vi phạm được, vì orders_money_insert (cùng công thức, 0007, chưa từng gỡ) canh lúc tạo và mọi lần sửa
-- sau đó qua chính orders_money_update (cùng lập luận ở 0187 mục 2).
DROP TRIGGER orders_delivered_lock;
DROP TRIGGER orders_trash_frozen_update;
DROP TRIGGER orders_trash_frozen_booker;

-- 3. Điền mọi đơn đã rời nháp (xác nhận, huỷ, đã giao, ở Thùng rác) theo vai bên đặt LÚC ÁP, đúng biểu thức CŨ của bốn nơi đọc (BOOKER_LA_DOI_TAC, DON_DAI_LY_NHIEU…):
-- vai mở có trong danh sách được hưởng đang bật, KHÔNG vế công ty chủ (B3-R6) — để không đơn nào đổi giấy, tiền hay vé lúc phát hành. Chạy TRƯỚC khi gieo «Khách lẻ» (mục 6).
UPDATE orders SET booker_partner_snapshot = EXISTS (SELECT 1 FROM v_pty_open_role r JOIN v_prc_beneficiary_role b ON b.role_type_code = r.role_type_code
  WHERE r.party_id = orders.booker_party_id)
WHERE status <> 'draft';

-- 4. Cách đổi dấu (khuôn orders_partner_cash_only_guard của 0184): NULL → giá trị CHỈ trong chính câu xác nhận (draft → confirmed); giá trị → NULL không bao giờ;
-- 0 ↔ 1 được («Đổi khách» chụp lại theo bên đặt mới). Tạo SAU câu điền (câu điền không đổi trạng thái nên trigger này sẽ chặn nó).
CREATE TRIGGER orders_booker_partner_snapshot_guard BEFORE UPDATE OF booker_partner_snapshot ON orders
WHEN (OLD.booker_partner_snapshot IS NULL AND NEW.booker_partner_snapshot IS NOT NULL AND NOT (OLD.status = 'draft' AND NEW.status = 'confirmed'))
  OR (OLD.booker_partner_snapshot IS NOT NULL AND NEW.booker_partner_snapshot IS NULL)
BEGIN SELECT RAISE(ABORT, 'booker_partner_snapshot_locked: dấu «đơn đối tác» chỉ chụp lúc xác nhận và khi đổi khách, không gỡ được'); END;

-- 5. Dựng lại ba trigger đã gỡ ở mục 2. orders_delivered_lock: chép NGUYÊN thân 0224 (bản 0187 + destination_code của 0223 + transfer_fee_on_booker
-- của 0224), thêm booker_partner_snapshot ở cả hai trường hợp được phép (NT-R6, NT-R6b ở src/migrations-orders-da-giao.test.ts). orders_trash_frozen_update: chép NGUYÊN
-- danh sách 0224, thêm cột vào UPDATE OF (bài cotLotThungRac). orders_trash_frozen_booker: chép NGUYÊN 0196 (bản mới nhất), không đổi. «Song song với phiên Điểm đến bản 1» (ADR-0250 Hệ quả): bản nhập sau dựng lại với danh sách cột của bản nhập trước cộng cột của mình.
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
    AND NEW.transfer_fee_on_booker IS OLD.transfer_fee_on_booker
    AND NEW.booker_partner_snapshot IS OLD.booker_partner_snapshot)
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
    AND NEW.transfer_fee_on_booker IS OLD.transfer_fee_on_booker
    AND NEW.booker_partner_snapshot IS OLD.booker_partner_snapshot)
BEGIN SELECT RAISE(ABORT, 'order_delivered: đơn đã tới bước Khách đã trả đủ, không sửa được'); END;

CREATE TRIGGER orders_trash_frozen_update BEFORE UPDATE OF
    id, order_code, staff_id, status, customer_name, customer_phone, customer_email, customer_note, subtotal, discount, total,
    deposit_amount, deposit_method, remaining_amount, payment_note, created_at, confirmed_at, delivered_at, delivered_by, completed_at, completed_by,
    manifest_exempt, declared_deposit, sales_invitee_party_id, payment_term, credit_due_date, credit_due_at, credit_grace_until,
    company_collects_snapshot, acting_party_id, acting_link_kind, partner_cash_only, credit_basis, destination_code, transfer_fee_on_booker, booker_partner_snapshot
  ON orders
WHEN EXISTS (SELECT 1 FROM v_ord_order_trash t WHERE t.order_id = OLD.id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER orders_trash_frozen_booker BEFORE UPDATE ON orders
WHEN EXISTS (SELECT 1 FROM v_ord_order_trash t WHERE t.order_id = OLD.id)
  AND NOT (NEW.booker_party_id IS NOT NULL AND NEW.booker_party_id IS NOT OLD.booker_party_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- 6. Loại đối tác «Khách lẻ» (ADR-0250 Đ1) — SAU câu điền ở mục 3. Nhóm OTHER, cờ loại đối tác (trigger pty_role_type_partner_label_other, 0095), đang bật; sort_order theo
-- khuôn partner_label_insert (100 + số loại nhãn đã có). Danh sách được hưởng: đang bật (trigger prc_beneficiary_role_kind đòi OTHER + cờ — dòng mục trên phải có trước).
-- Không gieo cấp, không gieo mức: Kế toán gán ở màn Cấp độ đại lý sau phát hành (R-PRC-MM1 nhắc).
INSERT INTO pty_role_type (code, name, sort_order, active, role_group, is_partner_label, created_at, created_by, updated_at, updated_by)
VALUES ('LD_MUA_MOI', 'Khách lẻ', 100 + (SELECT count(*) FROM pty_role_type WHERE is_partner_label = 1), 1, 'OTHER', 1,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'he-thong', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'he-thong');
INSERT INTO prc_beneficiary_role (role_type_code, active, created_at, created_by, updated_at, updated_by)
VALUES ('LD_MUA_MOI', 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'he-thong', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'he-thong');

-- 7. «Khách thuần» (ADR-0250 Đ7, B3-R2): dựng lại HAI view của 0135 (giữ tên, giữ cột) coi «Khách lẻ» như Khách hàng. Trigger bil_attribution_ruling_check (0135) đọc
-- v_pty_khach_thuan theo tên lúc chạy, không đổi. phan-dinh-repo.ts đọc cả hai view.
DROP VIEW v_pty_khach_thuan;
CREATE VIEW v_pty_khach_thuan AS
  SELECT DISTINCT r.party_id FROM pty_party_role r
  WHERE r.role_type_code IN ('CUSTOMER', 'LD_MUA_MOI') AND r.valid_to_date IS NULL
    AND NOT EXISTS (SELECT 1 FROM pty_party_role x WHERE x.party_id = r.party_id AND x.role_type_code NOT IN ('CUSTOMER', 'LD_MUA_MOI') AND x.valid_to_date IS NULL);
DROP VIEW v_pty_co_vai_khac_khach;
CREATE VIEW v_pty_co_vai_khac_khach AS
  SELECT DISTINCT party_id FROM pty_party_role WHERE role_type_code NOT IN ('CUSTOMER', 'LD_MUA_MOI') AND valid_to_date IS NULL;

-- 8. Mốc kiểm R-ORD-BD1 (ADR-0250 Đ4; khuôn 0090): đơn xác nhận TỪ mốc mà dấu khác 1 hoặc không có bên đặt = LỖI. Mốc = lúc áp. Chỉ-thêm.
INSERT INTO ord_audit_cutoff (code, cutoff_at, created_at, created_by, updated_at, updated_by)
VALUES ('R-ORD-BD1', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'he-thong', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'he-thong');
