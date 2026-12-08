-- 0202: «Tiền là số nguyên đồng» ở lớp cơ sở dữ liệu (Hiến chương 5.1; đặc tả docs/superpowers/specs/2026-12-08-ep-tien-la-so-nguyen-o-co-so-du-lieu.md).
-- Trước tệp này cơ sở dữ liệu chỉ ép kiểu số ở 5 trên 51 cột tiền (ba cột bằng typeof, hai cột bằng `= round()` còn nhận số thực cực lớn). Các cột còn lại, gồm cả
-- sổ công nợ, nhận số lẻ lẫn chữ nếu có câu SQL chạy tay, kịch bản nhập dữ liệu hay mã viết sau quên kiểm: kiểu INTEGER của SQLite chỉ là «ưu tiên kiểu»,
-- 100.5 vẫn lưu thành real và '12abc' lưu thành text.
-- SQLite không thêm được CHECK vào bảng đã có (phải dựng lại bảng), nên rào bằng trigger: mỗi bảng một trigger trước khi chèn và một trigger trước khi sửa cột tiền.
-- Tệp này rào 48 cột ở 27 bảng (54 trigger).
-- Điều kiện `typeof(NEW.cột) NOT IN ('integer', 'null')`: SQLite đổi kiểu theo cột TRƯỚC khi trigger chạy, nên số thực tròn (cách D1 gửi số JavaScript, vd 450000.0)
-- đã thành số nguyên và qua; số lẻ, chữ, số vượt cỡ số nguyên 64 bit (vd 1e30) không đổi được nên bị chặn. Rỗng (NULL) không phải việc của rào này: cột bắt buộc đã có NOT NULL.
-- Trigger SỬA chỉ xét cột có giá trị ĐỔI (`NEW.cột IS NOT OLD.cột`): dòng mang giá trị hỏng có từ trước tệp này vẫn sửa được các cột khác và sửa được chính cột đó về
-- số nguyên, nhưng không ghi thêm được giá trị hỏng mới — rào không làm kẹt dữ liệu đang có.
-- Chỉ THÊM trigger: không đổi bảng, không đụng dữ liệu đang có (dữ liệu có sẵn do câu kiểm R-TIEN-1 ở scripts/audit-checks.mjs soi).
-- Danh sách cột: scripts/cot-tien.mjs — bài src/tien-la-so-nguyen.test.ts ép tệp này khớp danh sách đó và thử TỪNG cột. Hoàn tác: một migration mới DROP 54 trigger dưới đây.

-- ---- Sổ công nợ (module billing) ----
CREATE TRIGGER bil_adjustment_request_money_integer_insert BEFORE INSERT ON bil_adjustment_request
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_adjustment_request.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: bil_adjustment_request.cap_snapshot phải là số nguyên đồng') WHERE typeof(NEW.cap_snapshot) NOT IN ('integer', 'null');
END;
CREATE TRIGGER bil_adjustment_request_money_integer_update BEFORE UPDATE OF amount, cap_snapshot ON bil_adjustment_request
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_adjustment_request.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null') AND NEW.amount IS NOT OLD.amount;
  SELECT RAISE(ABORT, 'money_not_integer: bil_adjustment_request.cap_snapshot phải là số nguyên đồng') WHERE typeof(NEW.cap_snapshot) NOT IN ('integer', 'null') AND NEW.cap_snapshot IS NOT OLD.cap_snapshot;
END;
CREATE TRIGGER bil_agent_remittance_money_integer_insert BEFORE INSERT ON bil_agent_remittance
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_agent_remittance.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null');
END;
CREATE TRIGGER bil_agent_remittance_money_integer_update BEFORE UPDATE OF amount ON bil_agent_remittance
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_agent_remittance.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null') AND NEW.amount IS NOT OLD.amount;
END;
CREATE TRIGGER bil_attribution_money_integer_insert BEFORE INSERT ON bil_attribution
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_attribution.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null');
END;
CREATE TRIGGER bil_attribution_money_integer_update BEFORE UPDATE OF amount ON bil_attribution
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_attribution.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null') AND NEW.amount IS NOT OLD.amount;
END;
CREATE TRIGGER bil_credit_limit_money_integer_insert BEFORE INSERT ON bil_credit_limit
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_credit_limit.limit_amount phải là số nguyên đồng') WHERE typeof(NEW.limit_amount) NOT IN ('integer', 'null');
END;
CREATE TRIGGER bil_credit_limit_money_integer_update BEFORE UPDATE OF limit_amount ON bil_credit_limit
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_credit_limit.limit_amount phải là số nguyên đồng') WHERE typeof(NEW.limit_amount) NOT IN ('integer', 'null') AND NEW.limit_amount IS NOT OLD.limit_amount;
END;
CREATE TRIGGER bil_credit_setting_money_integer_insert BEFORE INSERT ON bil_credit_setting
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_credit_setting.admin_limit_ceiling phải là số nguyên đồng') WHERE typeof(NEW.admin_limit_ceiling) NOT IN ('integer', 'null');
END;
CREATE TRIGGER bil_credit_setting_money_integer_update BEFORE UPDATE OF admin_limit_ceiling ON bil_credit_setting
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_credit_setting.admin_limit_ceiling phải là số nguyên đồng') WHERE typeof(NEW.admin_limit_ceiling) NOT IN ('integer', 'null') AND NEW.admin_limit_ceiling IS NOT OLD.admin_limit_ceiling;
END;
CREATE TRIGGER bil_credit_tier_default_money_integer_insert BEFORE INSERT ON bil_credit_tier_default
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_credit_tier_default.limit_amount phải là số nguyên đồng') WHERE typeof(NEW.limit_amount) NOT IN ('integer', 'null');
END;
CREATE TRIGGER bil_credit_tier_default_money_integer_update BEFORE UPDATE OF limit_amount ON bil_credit_tier_default
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_credit_tier_default.limit_amount phải là số nguyên đồng') WHERE typeof(NEW.limit_amount) NOT IN ('integer', 'null') AND NEW.limit_amount IS NOT OLD.limit_amount;
END;
CREATE TRIGGER bil_debt_line_money_integer_insert BEFORE INSERT ON bil_debt_line
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_debt_line.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null');
END;
CREATE TRIGGER bil_debt_line_money_integer_update BEFORE UPDATE OF amount ON bil_debt_line
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_debt_line.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null') AND NEW.amount IS NOT OLD.amount;
END;
CREATE TRIGGER bil_deposit_approval_money_integer_insert BEFORE INSERT ON bil_deposit_approval
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_deposit_approval.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null');
END;
CREATE TRIGGER bil_deposit_approval_money_integer_update BEFORE UPDATE OF amount ON bil_deposit_approval
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_deposit_approval.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null') AND NEW.amount IS NOT OLD.amount;
END;
CREATE TRIGGER bil_outside_refund_money_integer_insert BEFORE INSERT ON bil_outside_refund
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_outside_refund.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null');
END;
CREATE TRIGGER bil_outside_refund_money_integer_update BEFORE UPDATE OF amount ON bil_outside_refund
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_outside_refund.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null') AND NEW.amount IS NOT OLD.amount;
END;
CREATE TRIGGER bil_payment_receipt_money_integer_insert BEFORE INSERT ON bil_payment_receipt
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_payment_receipt.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null');
END;
CREATE TRIGGER bil_payment_receipt_money_integer_update BEFORE UPDATE OF amount ON bil_payment_receipt
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_payment_receipt.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null') AND NEW.amount IS NOT OLD.amount;
END;
CREATE TRIGGER bil_posting_money_integer_insert BEFORE INSERT ON bil_posting
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_posting.due_snapshot phải là số nguyên đồng') WHERE typeof(NEW.due_snapshot) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: bil_posting.gross_snapshot phải là số nguyên đồng') WHERE typeof(NEW.gross_snapshot) NOT IN ('integer', 'null');
END;
CREATE TRIGGER bil_posting_money_integer_update BEFORE UPDATE OF due_snapshot, gross_snapshot ON bil_posting
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_posting.due_snapshot phải là số nguyên đồng') WHERE typeof(NEW.due_snapshot) NOT IN ('integer', 'null') AND NEW.due_snapshot IS NOT OLD.due_snapshot;
  SELECT RAISE(ABORT, 'money_not_integer: bil_posting.gross_snapshot phải là số nguyên đồng') WHERE typeof(NEW.gross_snapshot) NOT IN ('integer', 'null') AND NEW.gross_snapshot IS NOT OLD.gross_snapshot;
END;
CREATE TRIGGER bil_receipt_bank_txn_money_integer_insert BEFORE INSERT ON bil_receipt_bank_txn
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_receipt_bank_txn.transferred_amount phải là số nguyên đồng') WHERE typeof(NEW.transferred_amount) NOT IN ('integer', 'null');
END;
CREATE TRIGGER bil_receipt_bank_txn_money_integer_update BEFORE UPDATE OF transferred_amount ON bil_receipt_bank_txn
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_receipt_bank_txn.transferred_amount phải là số nguyên đồng') WHERE typeof(NEW.transferred_amount) NOT IN ('integer', 'null') AND NEW.transferred_amount IS NOT OLD.transferred_amount;
END;
CREATE TRIGGER bil_remittance_bank_txn_money_integer_insert BEFORE INSERT ON bil_remittance_bank_txn
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_remittance_bank_txn.transferred_amount phải là số nguyên đồng') WHERE typeof(NEW.transferred_amount) NOT IN ('integer', 'null');
END;
CREATE TRIGGER bil_remittance_bank_txn_money_integer_update BEFORE UPDATE OF transferred_amount ON bil_remittance_bank_txn
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: bil_remittance_bank_txn.transferred_amount phải là số nguyên đồng') WHERE typeof(NEW.transferred_amount) NOT IN ('integer', 'null') AND NEW.transferred_amount IS NOT OLD.transferred_amount;
END;

-- ---- Danh mục và giá đưa đón (module catalog) ----
CREATE TRIGGER catalog_item_money_integer_insert BEFORE INSERT ON catalog_item
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: catalog_item.price_adult phải là số nguyên đồng') WHERE typeof(NEW.price_adult) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: catalog_item.price_child phải là số nguyên đồng') WHERE typeof(NEW.price_child) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: catalog_item.price_senior phải là số nguyên đồng') WHERE typeof(NEW.price_senior) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: catalog_item.price_infant phải là số nguyên đồng') WHERE typeof(NEW.price_infant) NOT IN ('integer', 'null');
END;
CREATE TRIGGER catalog_item_money_integer_update BEFORE UPDATE OF price_adult, price_child, price_senior, price_infant ON catalog_item
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: catalog_item.price_adult phải là số nguyên đồng') WHERE typeof(NEW.price_adult) NOT IN ('integer', 'null') AND NEW.price_adult IS NOT OLD.price_adult;
  SELECT RAISE(ABORT, 'money_not_integer: catalog_item.price_child phải là số nguyên đồng') WHERE typeof(NEW.price_child) NOT IN ('integer', 'null') AND NEW.price_child IS NOT OLD.price_child;
  SELECT RAISE(ABORT, 'money_not_integer: catalog_item.price_senior phải là số nguyên đồng') WHERE typeof(NEW.price_senior) NOT IN ('integer', 'null') AND NEW.price_senior IS NOT OLD.price_senior;
  SELECT RAISE(ABORT, 'money_not_integer: catalog_item.price_infant phải là số nguyên đồng') WHERE typeof(NEW.price_infant) NOT IN ('integer', 'null') AND NEW.price_infant IS NOT OLD.price_infant;
END;
CREATE TRIGGER ctl_service_transfer_price_money_integer_insert BEFORE INSERT ON ctl_service_transfer_price
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: ctl_service_transfer_price.per_pax_price phải là số nguyên đồng') WHERE typeof(NEW.per_pax_price) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: ctl_service_transfer_price.private_price phải là số nguyên đồng') WHERE typeof(NEW.private_price) NOT IN ('integer', 'null');
END;
CREATE TRIGGER ctl_service_transfer_price_money_integer_update BEFORE UPDATE OF per_pax_price, private_price ON ctl_service_transfer_price
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: ctl_service_transfer_price.per_pax_price phải là số nguyên đồng') WHERE typeof(NEW.per_pax_price) NOT IN ('integer', 'null') AND NEW.per_pax_price IS NOT OLD.per_pax_price;
  SELECT RAISE(ABORT, 'money_not_integer: ctl_service_transfer_price.private_price phải là số nguyên đồng') WHERE typeof(NEW.private_price) NOT IN ('integer', 'null') AND NEW.private_price IS NOT OLD.private_price;
END;

-- ---- Đơn (module orders) ----
CREATE TRIGGER ord_service_terms_money_integer_insert BEFORE INSERT ON ord_service_terms
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: ord_service_terms.commission_per_pax phải là số nguyên đồng') WHERE typeof(NEW.commission_per_pax) NOT IN ('integer', 'null');
END;
CREATE TRIGGER ord_service_terms_money_integer_update BEFORE UPDATE OF commission_per_pax ON ord_service_terms
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: ord_service_terms.commission_per_pax phải là số nguyên đồng') WHERE typeof(NEW.commission_per_pax) NOT IN ('integer', 'null') AND NEW.commission_per_pax IS NOT OLD.commission_per_pax;
END;
CREATE TRIGGER ord_service_terms_pax_money_integer_insert BEFORE INSERT ON ord_service_terms_pax
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: ord_service_terms_pax.adult_amount phải là số nguyên đồng') WHERE typeof(NEW.adult_amount) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: ord_service_terms_pax.child_amount phải là số nguyên đồng') WHERE typeof(NEW.child_amount) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: ord_service_terms_pax.senior_amount phải là số nguyên đồng') WHERE typeof(NEW.senior_amount) NOT IN ('integer', 'null');
END;
CREATE TRIGGER ord_service_terms_pax_money_integer_update BEFORE UPDATE OF adult_amount, child_amount, senior_amount ON ord_service_terms_pax
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: ord_service_terms_pax.adult_amount phải là số nguyên đồng') WHERE typeof(NEW.adult_amount) NOT IN ('integer', 'null') AND NEW.adult_amount IS NOT OLD.adult_amount;
  SELECT RAISE(ABORT, 'money_not_integer: ord_service_terms_pax.child_amount phải là số nguyên đồng') WHERE typeof(NEW.child_amount) NOT IN ('integer', 'null') AND NEW.child_amount IS NOT OLD.child_amount;
  SELECT RAISE(ABORT, 'money_not_integer: ord_service_terms_pax.senior_amount phải là số nguyên đồng') WHERE typeof(NEW.senior_amount) NOT IN ('integer', 'null') AND NEW.senior_amount IS NOT OLD.senior_amount;
END;
CREATE TRIGGER order_item_money_integer_insert BEFORE INSERT ON order_item
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: order_item.unit_price phải là số nguyên đồng') WHERE typeof(NEW.unit_price) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: order_item.line_total phải là số nguyên đồng') WHERE typeof(NEW.line_total) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: order_item.catalog_price phải là số nguyên đồng') WHERE typeof(NEW.catalog_price) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: order_item.fee_base_price phải là số nguyên đồng') WHERE typeof(NEW.fee_base_price) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: order_item.fee_tier_discount phải là số nguyên đồng') WHERE typeof(NEW.fee_tier_discount) NOT IN ('integer', 'null');
END;
CREATE TRIGGER order_item_money_integer_update BEFORE UPDATE OF unit_price, line_total, catalog_price, fee_base_price, fee_tier_discount ON order_item
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: order_item.unit_price phải là số nguyên đồng') WHERE typeof(NEW.unit_price) NOT IN ('integer', 'null') AND NEW.unit_price IS NOT OLD.unit_price;
  SELECT RAISE(ABORT, 'money_not_integer: order_item.line_total phải là số nguyên đồng') WHERE typeof(NEW.line_total) NOT IN ('integer', 'null') AND NEW.line_total IS NOT OLD.line_total;
  SELECT RAISE(ABORT, 'money_not_integer: order_item.catalog_price phải là số nguyên đồng') WHERE typeof(NEW.catalog_price) NOT IN ('integer', 'null') AND NEW.catalog_price IS NOT OLD.catalog_price;
  SELECT RAISE(ABORT, 'money_not_integer: order_item.fee_base_price phải là số nguyên đồng') WHERE typeof(NEW.fee_base_price) NOT IN ('integer', 'null') AND NEW.fee_base_price IS NOT OLD.fee_base_price;
  SELECT RAISE(ABORT, 'money_not_integer: order_item.fee_tier_discount phải là số nguyên đồng') WHERE typeof(NEW.fee_tier_discount) NOT IN ('integer', 'null') AND NEW.fee_tier_discount IS NOT OLD.fee_tier_discount;
END;
CREATE TRIGGER order_money_adjustment_money_integer_insert BEFORE INSERT ON order_money_adjustment
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: order_money_adjustment.subtotal_before phải là số nguyên đồng') WHERE typeof(NEW.subtotal_before) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: order_money_adjustment.subtotal_after phải là số nguyên đồng') WHERE typeof(NEW.subtotal_after) NOT IN ('integer', 'null');
END;
CREATE TRIGGER order_money_adjustment_money_integer_update BEFORE UPDATE OF subtotal_before, subtotal_after ON order_money_adjustment
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: order_money_adjustment.subtotal_before phải là số nguyên đồng') WHERE typeof(NEW.subtotal_before) NOT IN ('integer', 'null') AND NEW.subtotal_before IS NOT OLD.subtotal_before;
  SELECT RAISE(ABORT, 'money_not_integer: order_money_adjustment.subtotal_after phải là số nguyên đồng') WHERE typeof(NEW.subtotal_after) NOT IN ('integer', 'null') AND NEW.subtotal_after IS NOT OLD.subtotal_after;
END;
CREATE TRIGGER orders_money_integer_insert BEFORE INSERT ON orders
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: orders.subtotal phải là số nguyên đồng') WHERE typeof(NEW.subtotal) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: orders.discount phải là số nguyên đồng') WHERE typeof(NEW.discount) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: orders.total phải là số nguyên đồng') WHERE typeof(NEW.total) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: orders.deposit_amount phải là số nguyên đồng') WHERE typeof(NEW.deposit_amount) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: orders.remaining_amount phải là số nguyên đồng') WHERE typeof(NEW.remaining_amount) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: orders.declared_deposit phải là số nguyên đồng') WHERE typeof(NEW.declared_deposit) NOT IN ('integer', 'null');
END;
CREATE TRIGGER orders_money_integer_update BEFORE UPDATE OF subtotal, discount, total, deposit_amount, remaining_amount, declared_deposit ON orders
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: orders.subtotal phải là số nguyên đồng') WHERE typeof(NEW.subtotal) NOT IN ('integer', 'null') AND NEW.subtotal IS NOT OLD.subtotal;
  SELECT RAISE(ABORT, 'money_not_integer: orders.discount phải là số nguyên đồng') WHERE typeof(NEW.discount) NOT IN ('integer', 'null') AND NEW.discount IS NOT OLD.discount;
  SELECT RAISE(ABORT, 'money_not_integer: orders.total phải là số nguyên đồng') WHERE typeof(NEW.total) NOT IN ('integer', 'null') AND NEW.total IS NOT OLD.total;
  SELECT RAISE(ABORT, 'money_not_integer: orders.deposit_amount phải là số nguyên đồng') WHERE typeof(NEW.deposit_amount) NOT IN ('integer', 'null') AND NEW.deposit_amount IS NOT OLD.deposit_amount;
  SELECT RAISE(ABORT, 'money_not_integer: orders.remaining_amount phải là số nguyên đồng') WHERE typeof(NEW.remaining_amount) NOT IN ('integer', 'null') AND NEW.remaining_amount IS NOT OLD.remaining_amount;
  SELECT RAISE(ABORT, 'money_not_integer: orders.declared_deposit phải là số nguyên đồng') WHERE typeof(NEW.declared_deposit) NOT IN ('integer', 'null') AND NEW.declared_deposit IS NOT OLD.declared_deposit;
END;

-- ---- Mức hoa hồng, phí đưa đón, bước số tiền khi nhập (module pricing) ----
CREATE TRIGGER prc_commission_rule_money_integer_insert BEFORE INSERT ON prc_commission_rule
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: prc_commission_rule.per_pax_amount phải là số nguyên đồng') WHERE typeof(NEW.per_pax_amount) NOT IN ('integer', 'null');
END;
CREATE TRIGGER prc_commission_rule_money_integer_update BEFORE UPDATE OF per_pax_amount ON prc_commission_rule
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: prc_commission_rule.per_pax_amount phải là số nguyên đồng') WHERE typeof(NEW.per_pax_amount) NOT IN ('integer', 'null') AND NEW.per_pax_amount IS NOT OLD.per_pax_amount;
END;
CREATE TRIGGER prc_commission_rule_pax_money_integer_insert BEFORE INSERT ON prc_commission_rule_pax
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: prc_commission_rule_pax.adult_amount phải là số nguyên đồng') WHERE typeof(NEW.adult_amount) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: prc_commission_rule_pax.child_amount phải là số nguyên đồng') WHERE typeof(NEW.child_amount) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: prc_commission_rule_pax.senior_amount phải là số nguyên đồng') WHERE typeof(NEW.senior_amount) NOT IN ('integer', 'null');
END;
CREATE TRIGGER prc_commission_rule_pax_money_integer_update BEFORE UPDATE OF adult_amount, child_amount, senior_amount ON prc_commission_rule_pax
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: prc_commission_rule_pax.adult_amount phải là số nguyên đồng') WHERE typeof(NEW.adult_amount) NOT IN ('integer', 'null') AND NEW.adult_amount IS NOT OLD.adult_amount;
  SELECT RAISE(ABORT, 'money_not_integer: prc_commission_rule_pax.child_amount phải là số nguyên đồng') WHERE typeof(NEW.child_amount) NOT IN ('integer', 'null') AND NEW.child_amount IS NOT OLD.child_amount;
  SELECT RAISE(ABORT, 'money_not_integer: prc_commission_rule_pax.senior_amount phải là số nguyên đồng') WHERE typeof(NEW.senior_amount) NOT IN ('integer', 'null') AND NEW.senior_amount IS NOT OLD.senior_amount;
END;
CREATE TRIGGER prc_entry_limit_policy_money_integer_insert BEFORE INSERT ON prc_entry_limit_policy
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: prc_entry_limit_policy.amount_step phải là số nguyên đồng') WHERE typeof(NEW.amount_step) NOT IN ('integer', 'null');
END;
CREATE TRIGGER prc_entry_limit_policy_money_integer_update BEFORE UPDATE OF amount_step ON prc_entry_limit_policy
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: prc_entry_limit_policy.amount_step phải là số nguyên đồng') WHERE typeof(NEW.amount_step) NOT IN ('integer', 'null') AND NEW.amount_step IS NOT OLD.amount_step;
END;
CREATE TRIGGER prc_transfer_fee_rule_money_integer_insert BEFORE INSERT ON prc_transfer_fee_rule
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: prc_transfer_fee_rule.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null');
END;
CREATE TRIGGER prc_transfer_fee_rule_money_integer_update BEFORE UPDATE OF amount ON prc_transfer_fee_rule
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: prc_transfer_fee_rule.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null') AND NEW.amount IS NOT OLD.amount;
END;
CREATE TRIGGER prc_transfer_fee_tier_discount_money_integer_insert BEFORE INSERT ON prc_transfer_fee_tier_discount
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: prc_transfer_fee_tier_discount.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null');
END;
CREATE TRIGGER prc_transfer_fee_tier_discount_money_integer_update BEFORE UPDATE OF amount ON prc_transfer_fee_tier_discount
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: prc_transfer_fee_tier_discount.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null') AND NEW.amount IS NOT OLD.amount;
END;

-- ---- Giá thuê xe và chi phí chuyến (module van-chuyen) ----
CREATE TRIGGER vc_rental_rate_money_integer_insert BEFORE INSERT ON vc_rental_rate
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: vc_rental_rate.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null');
END;
CREATE TRIGGER vc_rental_rate_money_integer_update BEFORE UPDATE OF amount ON vc_rental_rate
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: vc_rental_rate.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null') AND NEW.amount IS NOT OLD.amount;
END;
CREATE TRIGGER vc_trip_cost_line_money_integer_insert BEFORE INSERT ON vc_trip_cost_line
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: vc_trip_cost_line.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null');
  SELECT RAISE(ABORT, 'money_not_integer: vc_trip_cost_line.unit_amount_snapshot phải là số nguyên đồng') WHERE typeof(NEW.unit_amount_snapshot) NOT IN ('integer', 'null');
END;
CREATE TRIGGER vc_trip_cost_line_money_integer_update BEFORE UPDATE OF amount, unit_amount_snapshot ON vc_trip_cost_line
BEGIN
  SELECT RAISE(ABORT, 'money_not_integer: vc_trip_cost_line.amount phải là số nguyên đồng') WHERE typeof(NEW.amount) NOT IN ('integer', 'null') AND NEW.amount IS NOT OLD.amount;
  SELECT RAISE(ABORT, 'money_not_integer: vc_trip_cost_line.unit_amount_snapshot phải là số nguyên đồng') WHERE typeof(NEW.unit_amount_snapshot) NOT IN ('integer', 'null') AND NEW.unit_amount_snapshot IS NOT OLD.unit_amount_snapshot;
END;
