-- ADR-0253 (accepted 2026-12-09) — trục «Điểm đến», phần ba bản 1, Task 3 + Task 4: đơn và chuyến xe CHỤP điểm đến (Đ2.4).
-- CHỈ MỞ RỘNG (expand): hai cột mới (NOT NULL, DEFAULT là mã gieo viết hằng — SQLite đòi DEFAULT hằng; mọi dòng đang có mang Khánh Hoà, bài cũ chèn thẳng không
-- nêu cột vẫn chạy), bốn trigger mới, một view công bố, một chỉ mục; TẠO LẠI (giữ tên, giữ nguyên câu báo) ba trigger liệt kê cột: orders_delivered_lock (bản 0187,
-- thêm destination_code ở CẢ HAI nhánh được phép — NT-R6), orders_trash_frozen_update (bản 0196, thêm destination_code vào UPDATE OF — bài cotLotThungRac),
-- vc_trip_identity (bản 0042, thêm «không sửa điểm đến của chuyến»). Mã gieo KHÔNG xuất hiện ngoài migration (bài src/diem-den-ma-gieo.test.ts).
-- Thứ tự: hai trigger khoá liệt kê cột được tạo SAU các trigger mới của cột destination_code (SQLite chạy trigger tạo sau trước) — để câu báo «đã giao» / «đã xoá»
-- vẫn là câu đầu tiên mà người sửa đơn đã giao / đơn đã xoá nhận.
-- HOÀN TÁC: phát hành lại bản trước; cột mới để nguyên (giá trị Khánh Hoà, mã cũ không đọc); không bật điểm đến thứ hai.

-- ===== Đơn (orders) — Task 3 =====
ALTER TABLE orders ADD COLUMN destination_code TEXT NOT NULL DEFAULT 'DD_KQHWMTRA';

-- Mã có thật: đọc view công bố của locations (cạnh orders → locations đã có). Điểm đến đang TẮT vẫn qua ở CSDL: «không nhận đơn mới» là luật của lệnh lập đơn ở
-- máy chủ (Đ1.5); đơn đã có của điểm đến tắt vẫn sửa, xác nhận được.
CREATE TRIGGER orders_destination_co_that_ins BEFORE INSERT ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_loc_destination d WHERE d.code = NEW.destination_code)
BEGIN SELECT RAISE(ABORT, 'orders_destination_co_that: điểm đến của đơn không có trong danh sách điểm đến.'); END;
CREATE TRIGGER orders_destination_co_that_upd BEFORE UPDATE OF destination_code ON orders
WHEN NOT EXISTS (SELECT 1 FROM v_loc_destination d WHERE d.code = NEW.destination_code)
BEGIN SELECT RAISE(ABORT, 'orders_destination_co_that: điểm đến của đơn không có trong danh sách điểm đến.'); END;

-- Đ2.4: bản chụp lúc lập — đổi được khi đơn còn nháp, rời nháp thì khoá (khuôn orders_payment_term_locked, 0141).
CREATE TRIGGER orders_destination_locked BEFORE UPDATE OF destination_code ON orders
WHEN NEW.destination_code IS NOT OLD.destination_code AND OLD.status <> 'draft'
BEGIN SELECT RAISE(ABORT, 'destination_locked: điểm đến của đơn chỉ đổi được khi đơn còn nháp'); END;

-- Khoá «đơn đã xong» phủ MỌI cột (NT-R6, NT-R6b ở src/migrations-orders-da-giao.test.ts): chép NGUYÊN thân 0187, thêm destination_code ở cả hai nhánh.
DROP TRIGGER orders_delivered_lock;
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
    AND NEW.destination_code IS OLD.destination_code)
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
    AND NEW.destination_code IS OLD.destination_code)
BEGIN SELECT RAISE(ABORT, 'order_delivered: đơn đã tới bước Khách đã trả đủ, không sửa được'); END;

-- Khoá Thùng rác (0196): thêm cột vào orders thì PHẢI tạo lại orders_trash_frozen_update liệt kê cột đó (bài cotLotThungRac bắt). Chép nguyên, thêm destination_code.
DROP TRIGGER orders_trash_frozen_update;
CREATE TRIGGER orders_trash_frozen_update BEFORE UPDATE OF
    id, order_code, staff_id, status, customer_name, customer_phone, customer_email, customer_note, subtotal, discount, total,
    deposit_amount, deposit_method, remaining_amount, payment_note, created_at, confirmed_at, delivered_at, delivered_by, completed_at, completed_by,
    manifest_exempt, declared_deposit, sales_invitee_party_id, payment_term, credit_due_date, credit_due_at, credit_grace_until,
    company_collects_snapshot, acting_party_id, acting_link_kind, partner_cash_only, credit_basis, destination_code
  ON orders
WHEN EXISTS (SELECT 1 FROM v_ord_order_trash t WHERE t.order_id = OLD.id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- View công bố cho dispatch («Đơn của tôi» lọc theo điểm đến) và module khác: chỉ khoá + mã.
CREATE VIEW v_ord_order_destination AS
  SELECT id, destination_code FROM orders;

-- Lọc danh sách đơn theo điểm đến (GET /api/orders?diemDen=).
CREATE INDEX orders_destination_created ON orders (destination_code, created_at);

-- ===== Chuyến xe (vc_trip) — Task 4 =====
-- Điểm đến đặt lúc tạo chuyến (máy chủ kiểm mã có thật qua hàm của locations); trigger vc_* KHÔNG đọc view của locations (khỏi nới VIEW_CHO_TRIGGER_VC).
ALTER TABLE vc_trip ADD COLUMN destination_code TEXT NOT NULL DEFAULT 'DD_KQHWMTRA';

-- Chép nguyên thân 0042 (giữ câu báo lc04_identity), thêm «không sửa điểm đến của chuyến».
DROP TRIGGER vc_trip_identity;
CREATE TRIGGER vc_trip_identity BEFORE UPDATE ON vc_trip
WHEN NEW.id IS NOT OLD.id OR NEW.code IS NOT OLD.code OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
  OR NEW.destination_code IS NOT OLD.destination_code
BEGIN SELECT RAISE(ABORT, 'lc04_identity: không đổi mã, mốc tạo của chuyến'); END;
