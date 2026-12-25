-- Migration 0242 (số tạm, đặt lại lúc gộp) — ADR-0283 «Sổ của Công ty chỉ ghi luồng A» và ADR-0284 «Luồng B chỉ lập phiếu thu» (chủ duyệt 25/12/2026). MỘT tệp chung cho hai ADR
-- (trang ghép mục 4 điểm 5). Xây trên lỗ đang hở HC-5.19 và HC-4.2 — khoá `xay_tren_cho_phep_adr_0283`, `xay_tren_cho_phep_adr_0284` ở docs/quyen-hoan.json.
-- Phần này là lát L1 (nền): dấu theo đơn, mốc bắt đầu, cột «nhờ Tour Đảo thu hộ», hai loại dòng sổ. Các lát L2, L5, L6 nối tiếp vào CUỐI tệp cho tới khi tệp được đóng để phát hành;
-- mỗi tên trigger chỉ có một câu CREATE trong tệp.
-- CHỈ THÊM: hai cột, một bảng, hai loại dòng, một view, năm trigger mới; TẠO LẠI (giữ tên) ba trigger. KHÔNG câu UPDATE nào: đơn cũ giữ dấu trống (NULL) và số thu hộ 0, đọc như luật cũ.
-- Vì đơn cũ mang NULL, mọi trigger xét dấu bằng `IS 1` / `IS NOT 1` — viết `<> 1` là thôi canh mọi đơn cũ. Tệp KHÔNG tự mở/đóng giao dịch. Không `CASE … END)` trong thân trigger.
-- Chưa có dòng nào ở bil_ledger_basis_start ⇒ không đơn nào mang dấu 1 ⇒ hệ thống chạy như trước migration.
-- HOÀN TÁC: D1 không có bước «down». Chưa đặt mốc thì phát hành lại bản trước dùng được (mã cũ không đọc cột mới); đã có đơn dấu 1 thì chỉ sửa tiến (ADR-0283 «Cửa và cách lùi»).

-- 1. Hai cột của `orders`.
-- Dấu luật sổ: NULL = nháp, hoặc đơn xác nhận trước migration này (luật cũ); 0 = luật cũ; 1 = luật mới (bên đặt là «đối tác trả phí» và ngày xác nhận từ mốc bắt đầu trở đi).
ALTER TABLE orders ADD COLUMN agent_ledger_basis INTEGER CHECK (agent_ledger_basis IS NULL OR agent_ledger_basis IN (0, 1));
-- Số tiền đối tác nhờ Tour Đảo thu hộ khách lúc check-in (ADR-0284 Đ3 mục 3). Trần (phần Tour Đảo trừ số khách đã trả đối tác) chỉ canh ở máy chủ (ADR-0284 Đ4 mục 5).
ALTER TABLE orders ADD COLUMN collect_on_behalf_amount INTEGER NOT NULL DEFAULT 0 CHECK (typeof(collect_on_behalf_amount) = 'integer' AND collect_on_behalf_amount >= 0);

-- 2. Cách ghi dấu (khuôn orders_transfer_fee_on_booker_guard của 0224): NULL → 0 hoặc 1 CHỈ trong chính câu xác nhận (nháp → xác nhận), không đổi sau đó, không về NULL. Dấu 1 chỉ đi cùng
-- dấu phí đưa đón 1: câu xác nhận ghi hai dấu bằng CÙNG một vị từ «đối tác trả phí», nên lệch nhau là dữ liệu ghi ngoài đường của mã.
CREATE TRIGGER orders_agent_ledger_basis_guard BEFORE UPDATE OF agent_ledger_basis ON orders
WHEN NEW.agent_ledger_basis IS NOT OLD.agent_ledger_basis
  AND (OLD.agent_ledger_basis IS NOT NULL OR NOT (OLD.status = 'draft' AND NEW.status = 'confirmed')
    OR (NEW.agent_ledger_basis IS 1 AND NEW.transfer_fee_on_booker IS NOT 1))
BEGIN SELECT RAISE(ABORT, 'agent_ledger_basis_locked: dấu luật sổ của đơn chỉ ghi một lần lúc xác nhận, cùng dấu phí đưa đón, không đổi được'); END;
CREATE TRIGGER orders_agent_ledger_basis_insert BEFORE INSERT ON orders
WHEN NEW.agent_ledger_basis IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'agent_ledger_basis_locked: đơn mới không được mang sẵn dấu luật sổ'); END;

-- 3. Khoá hai số của khách theo trạng thái (ADR-0284 Đ4 mục 1, 4). Nháp chưa gửi: đổi được cả hai. Nháp đang chờ xác nhận: khoá cả hai. Đã xác nhận: CHỈ đơn dấu 1 đổi được —
-- «khách đã trả đối tác» (declared_deposit) tới khi «Hoàn thành» hoặc huỷ, «nhờ thu hộ» tới bước «Đối tác đã trả đủ» hoặc huỷ. Đơn dấu 0 hoặc trống: khoá như trước (thân cũ ở 0136).
DROP TRIGGER orders_declared_deposit_locked;
CREATE TRIGGER orders_declared_deposit_locked BEFORE UPDATE OF declared_deposit ON orders
WHEN NEW.declared_deposit <> OLD.declared_deposit
  AND (OLD.status <> 'draft' OR EXISTS (SELECT 1 FROM ord_confirm_request y WHERE y.order_id = OLD.id AND y.decided_at IS NULL))
  AND NOT (OLD.agent_ledger_basis IS 1 AND OLD.status = 'confirmed' AND NEW.status = 'confirmed' AND OLD.completed_at IS NULL)
BEGIN SELECT RAISE(ABORT, 'declared_deposit_locked: lời khai đặt cọc đã khoá'); END;
CREATE TRIGGER orders_collect_on_behalf_locked BEFORE UPDATE OF collect_on_behalf_amount ON orders
WHEN NEW.collect_on_behalf_amount IS NOT OLD.collect_on_behalf_amount
  AND (OLD.status <> 'draft' OR EXISTS (SELECT 1 FROM ord_confirm_request y WHERE y.order_id = OLD.id AND y.decided_at IS NULL))
  AND NOT (OLD.agent_ledger_basis IS 1 AND OLD.status = 'confirmed' AND NEW.status = 'confirmed' AND OLD.delivered_at IS NULL)
BEGIN SELECT RAISE(ABORT, 'collect_on_behalf_locked: số nhờ Tour Đảo thu hộ đã khoá'); END;

-- 4. Khoá «đơn đã xong» phủ MỌI cột (NT-R6, NT-R6b, NT-R6c ở src/migrations-orders-da-giao.test.ts): chép NGUYÊN thân 0225 (bản mới nhất), thêm hai cột mới ở cả hai trường hợp đang được phép,
-- và trường hợp được phép THỨ BA: đơn dấu 1 chưa «Hoàn thành» chỉ đổi «khách đã trả đối tác» (kèm giờ sửa) — số đó của luồng B, không vào sổ (ADR-0284 Đ4 mục 4).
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
    AND NEW.destination_code IS OLD.destination_code
    AND NEW.transfer_fee_on_booker IS OLD.transfer_fee_on_booker
    AND NEW.booker_partner_snapshot IS OLD.booker_partner_snapshot
    AND NEW.agent_ledger_basis IS OLD.agent_ledger_basis AND NEW.collect_on_behalf_amount IS OLD.collect_on_behalf_amount)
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
    AND NEW.booker_partner_snapshot IS OLD.booker_partner_snapshot
    AND NEW.agent_ledger_basis IS OLD.agent_ledger_basis AND NEW.collect_on_behalf_amount IS OLD.collect_on_behalf_amount)
  AND NOT (OLD.agent_ledger_basis IS 1 AND OLD.completed_at IS NULL AND NEW.declared_deposit IS NOT OLD.declared_deposit
    AND NEW.id IS OLD.id AND NEW.order_code IS OLD.order_code AND NEW.staff_id IS OLD.staff_id AND NEW.status IS OLD.status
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
    AND NEW.agent_ledger_basis IS OLD.agent_ledger_basis AND NEW.collect_on_behalf_amount IS OLD.collect_on_behalf_amount)
BEGIN SELECT RAISE(ABORT, 'order_delivered: đơn đã tới bước Khách đã trả đủ, không sửa được'); END;

-- 5. Khoá Thùng rác phủ MỌI cột trừ hai cột của hình gộp hồ sơ (bài cotLotThungRac): chép NGUYÊN danh sách 0225, thêm hai cột mới. orders_trash_frozen_booker không liệt kê cột nên không dựng lại.
DROP TRIGGER orders_trash_frozen_update;
CREATE TRIGGER orders_trash_frozen_update BEFORE UPDATE OF
    id, order_code, staff_id, status, customer_name, customer_phone, customer_email, customer_note, subtotal, discount, total,
    deposit_amount, deposit_method, remaining_amount, payment_note, created_at, confirmed_at, delivered_at, delivered_by, completed_at, completed_by,
    manifest_exempt, declared_deposit, sales_invitee_party_id, payment_term, credit_due_date, credit_due_at, credit_grace_until,
    company_collects_snapshot, acting_party_id, acting_link_kind, partner_cash_only, credit_basis, destination_code, transfer_fee_on_booker, booker_partner_snapshot,
    agent_ledger_basis, collect_on_behalf_amount
  ON orders
WHEN EXISTS (SELECT 1 FROM v_ord_order_trash t WHERE t.order_id = OLD.id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- 6. View công bố cho billing (khuôn v_ord_phi_ben_dat của 0224): chỉ khoá + dấu. Hai số của khách KHÔNG công bố: billing không được đọc chúng (trang ghép mục 4 điểm 3).
CREATE VIEW v_ord_so_luong_a AS SELECT id, agent_ledger_basis FROM orders;

-- 7. Mốc bắt đầu luật mới (ADR-0283 Đ1; khuôn prc_transfer_fee_start của 0165): chỉ thêm; dòng có valid_from_at mới nhất là hiện hành; start_date NULL = dừng (đơn mới về luật cũ, đơn đã mang
-- dấu 1 giữ nguyên). Ngày có giá trị thì không trước ngày ghi (giờ Việt Nam). Không gieo dòng nào.
CREATE TABLE bil_ledger_basis_start (
  id TEXT PRIMARY KEY,
  start_date TEXT CHECK (start_date IS NULL OR (date(start_date) IS start_date AND start_date >= date(created_at, '+7 hours'))),
  valid_from_at TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL CHECK (date(created_at) IS NOT NULL),
  created_by TEXT,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);
CREATE TRIGGER bil_ledger_basis_start_no_update BEFORE UPDATE ON bil_ledger_basis_start
BEGIN SELECT RAISE(ABORT, 'bil_append_only: không sửa ngày bắt đầu luật sổ mới — thêm dòng mới'); END;
CREATE TRIGGER bil_ledger_basis_start_no_delete BEFORE DELETE ON bil_ledger_basis_start
BEGIN SELECT RAISE(ABORT, 'bil_append_only: không xoá ngày bắt đầu luật sổ mới — thêm dòng mới'); END;

-- 8. Hai loại dòng sổ của bước chốt ở đơn dấu 1 (ADR-0283 Đ5, tên chủ duyệt ở câu 3). Lát L1 chưa có lệnh nào ghi hai loại này.
INSERT INTO bil_debt_kind (code, name, sort_order, active) VALUES
  ('MUA_GIA_DAI_LY', 'Đối tác phải trả theo giá đại lý', 12, 1),
  ('THU_HO', 'Tour Đảo đã thu hộ', 13, 1);
