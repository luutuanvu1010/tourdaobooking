-- Migration 0242 (số tạm, đặt lại lúc gộp) — ADR-0283 «Sổ của Công ty chỉ ghi luồng A» và ADR-0284 «Luồng B chỉ lập phiếu thu» (chủ duyệt 25/12/2026). MỘT tệp chung cho hai ADR
-- (trang ghép mục 4 điểm 5). Xây trên lỗ đang hở HC-5.19 và HC-4.2 — khoá `xay_tren_cho_phep_adr_0283`, `xay_tren_cho_phep_adr_0284` ở docs/quyen-hoan.json.
-- Mục 1–8 là lát L1 (nền): dấu theo đơn, mốc bắt đầu, cột «nhờ Tour Đảo thu hộ», hai loại dòng sổ. Mục 9–11 là lát L2: tiền khách phía đối tác không vào sổ, tiền mặt nhân viên thu
-- chờ Kế toán xác nhận (ADR-0287). Các lát L5, L6 nối tiếp vào CUỐI tệp cho tới khi tệp được đóng để phát hành;
-- mỗi tên trigger chỉ có một câu CREATE trong tệp.
-- CHỈ THÊM: ba cột, một bảng, hai loại dòng, một view, tám trigger mới; TẠO LẠI (giữ tên) năm trigger và view `v_bil_coc_don`. KHÔNG câu UPDATE nào: đơn cũ giữ dấu trống (NULL) và số thu hộ 0, đọc như luật cũ.
-- Vì đơn cũ mang NULL, mọi trigger xét dấu bằng `IS 1` / `IS NOT 1` — viết `<> 1` là thôi canh mọi đơn cũ. Tệp KHÔNG tự mở/đóng giao dịch. Không `CASE … END)` trong thân trigger.
-- Chưa có dòng nào ở bil_ledger_basis_start ⇒ không đơn nào mang dấu 1 ⇒ hệ thống chạy như trước migration.
-- HOÀN TÁC: D1 không có bước «down». Chưa đặt mốc thì phát hành lại bản trước dùng được (mã cũ không đọc cột mới); đã có đơn dấu 1 thì chỉ sửa tiến (ADR-0283 «Cửa và cách lùi»).

-- 1. Ba cột của `orders`.
-- Dấu luật sổ: NULL = nháp, hoặc đơn xác nhận trước migration này (luật cũ); 0 = luật cũ; 1 = luật mới (bên đặt là «đối tác trả phí» và ngày xác nhận từ mốc bắt đầu trở đi).
ALTER TABLE orders ADD COLUMN agent_ledger_basis INTEGER CHECK (agent_ledger_basis IS NULL OR agent_ledger_basis IN (0, 1));
-- Số tiền đối tác nhờ Tour Đảo thu hộ khách lúc check-in (ADR-0284 Đ3 mục 3). Trần (phần Tour Đảo trừ số khách đã trả đối tác) chỉ canh ở máy chủ (ADR-0284 Đ4 mục 5).
ALTER TABLE orders ADD COLUMN collect_on_behalf_amount INTEGER NOT NULL DEFAULT 0 CHECK (typeof(collect_on_behalf_amount) = 'integer' AND collect_on_behalf_amount >= 0);

-- Đã có người xem số nhờ thu hộ lúc soạn đơn chưa (lời chủ 25/12/2026, câu nháp soạn dở): 1 = lần lưu gần nhất người lập thấy ô số đó (kể cả khi để 0). 0 = chưa ai xem, ví dụ nháp
-- «Trả lúc check-in» soạn trước ngày bắt đầu, khi màn chưa có ô này.
ALTER TABLE orders ADD COLUMN collect_on_behalf_reviewed INTEGER NOT NULL DEFAULT 0 CHECK (collect_on_behalf_reviewed IN (0, 1));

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

-- 3b. Đơn sẽ theo luật mới, «Trả lúc check-in», số nhờ thu hộ 0 mà chưa ai xem số đó ⇒ không xác nhận được, qua cửa nào cũng vậy (lưới cuối của `congThuHoXacNhan`). Dấu 0 hoặc trống: không xét.
CREATE TRIGGER orders_collect_on_behalf_unreviewed BEFORE UPDATE OF status ON orders
WHEN OLD.status = 'draft' AND NEW.status = 'confirmed' AND NEW.agent_ledger_basis IS 1
  AND NEW.collect_on_behalf_amount = 0 AND NEW.collect_on_behalf_reviewed = 0
  AND EXISTS (SELECT 1 FROM v_ord_tra_luc_checkin c WHERE c.order_id = NEW.id)
BEGIN SELECT RAISE(ABORT, 'collect_on_behalf_unreviewed: chưa ai xem số nhờ Tour Đảo thu hộ của đơn này'); END;

-- 4. Khoá «đơn đã xong» phủ MỌI cột (NT-R6, NT-R6b, NT-R6c ở src/migrations-orders-da-giao.test.ts): chép NGUYÊN thân 0225 (bản mới nhất), thêm các cột mới ở cả hai trường hợp đang được phép,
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
    AND NEW.agent_ledger_basis IS OLD.agent_ledger_basis AND NEW.collect_on_behalf_amount IS OLD.collect_on_behalf_amount
    AND NEW.collect_on_behalf_reviewed IS OLD.collect_on_behalf_reviewed)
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
    AND NEW.agent_ledger_basis IS OLD.agent_ledger_basis AND NEW.collect_on_behalf_amount IS OLD.collect_on_behalf_amount
    AND NEW.collect_on_behalf_reviewed IS OLD.collect_on_behalf_reviewed)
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
    AND NEW.agent_ledger_basis IS OLD.agent_ledger_basis AND NEW.collect_on_behalf_amount IS OLD.collect_on_behalf_amount
    AND NEW.collect_on_behalf_reviewed IS OLD.collect_on_behalf_reviewed)
BEGIN SELECT RAISE(ABORT, 'order_delivered: đơn đã tới bước Khách đã trả đủ, không sửa được'); END;

-- 5. Khoá Thùng rác phủ MỌI cột trừ hai cột của hình gộp hồ sơ (bài cotLotThungRac): chép NGUYÊN danh sách 0225, thêm các cột mới. orders_trash_frozen_booker không liệt kê cột nên không dựng lại.
DROP TRIGGER orders_trash_frozen_update;
CREATE TRIGGER orders_trash_frozen_update BEFORE UPDATE OF
    id, order_code, staff_id, status, customer_name, customer_phone, customer_email, customer_note, subtotal, discount, total,
    deposit_amount, deposit_method, remaining_amount, payment_note, created_at, confirmed_at, delivered_at, delivered_by, completed_at, completed_by,
    manifest_exempt, declared_deposit, sales_invitee_party_id, payment_term, credit_due_date, credit_due_at, credit_grace_until,
    company_collects_snapshot, acting_party_id, acting_link_kind, partner_cash_only, credit_basis, destination_code, transfer_fee_on_booker, booker_partner_snapshot,
    agent_ledger_basis, collect_on_behalf_amount, collect_on_behalf_reviewed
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

-- 9. Tiền khách trả PHÍA ĐỐI TÁC không vào sổ của đơn dấu 1 (ADR-0283 Đ2, lớp (7)): không khoản thu vai bên đặt, không dòng giữ hộ của bên đặt, không dòng hoa hồng, không dòng giảm giá bên
-- đặt chịu. Vế «người GHI giữ quyền Đối tác» chỉ máy chủ canh (cơ sở dữ liệu không biết quyền lúc ghi). Dòng ĐẢO được nhận: gốc của nó đã qua lớp này. Đơn dấu 0 hoặc trống: không đổi.
-- «Bên đặt» = bên đặt HIỆN TẠI của đơn (view công bố), nên đổi bên đặt sang chính người đang được ghi là người thu thì lần ghi sau bị chặn.
CREATE TRIGGER bil_receipt_basis_partner BEFORE INSERT ON bil_payment_receipt
WHEN NEW.kind_code = 'CUSTOMER_PAYMENT' AND NEW.reverses_id IS NULL
  AND EXISTS (SELECT 1 FROM v_ord_so_luong_a s JOIN v_ord_order_booker b ON b.id = s.id
    WHERE s.id = NEW.order_id AND s.agent_ledger_basis IS 1 AND (NEW.collector_role_code = 'BOOKER' OR NEW.collector_party_id = b.booker_party_id))
BEGIN SELECT RAISE(ABORT, 'partner_side_money: đơn theo luật sổ mới không ghi tiền khách trả cho đối tác'); END;
CREATE TRIGGER bil_debt_line_basis_partner BEFORE INSERT ON bil_debt_line
WHEN NEW.reverses_line_id IS NULL AND NEW.kind_code IN ('HELD', 'HOA_HONG', 'GIAM_GIA_BEN_DAT')
  AND EXISTS (SELECT 1 FROM v_ord_so_luong_a s JOIN v_ord_order_booker b ON b.id = s.id
    WHERE s.id = NEW.order_id AND s.agent_ledger_basis IS 1
      AND (NEW.kind_code IN ('HOA_HONG', 'GIAM_GIA_BEN_DAT') OR b.booker_party_id IN (NEW.debtor_party_id, NEW.creditor_party_id)))
BEGIN SELECT RAISE(ABORT, 'partner_side_money: đơn theo luật sổ mới không có dòng giữ hộ của bên đặt, hoa hồng, giảm giá bên đặt'); END;

-- 10. Dấu chờ DECLARED nhận thêm TIỀN MẶT nhân viên thu ở đơn dấu 1 (ADR-0287 mục 1) — tạo lại từ 0112. Khoản của nhân viên ở đơn cũ, hoặc không phải tiền mặt: vẫn bị chặn như trước.
-- `bil_receipt_recon_confirmed`, `bil_receipt_recon_confirmed_txn` (chỉ đòi mã ngân hàng cho Công ty thu chuyển khoản) và `bil_posting_delivered_reconciling` (không xét vai) KHÔNG cần tạo lại.
DROP TRIGGER bil_receipt_recon_declared;
CREATE TRIGGER bil_receipt_recon_declared BEFORE INSERT ON bil_receipt_recon
WHEN NEW.kind_code = 'DECLARED' AND NOT EXISTS (
  SELECT 1 FROM bil_payment_receipt r WHERE r.id = NEW.receipt_id AND r.kind_code = 'CUSTOMER_PAYMENT' AND r.reverses_id IS NULL AND r.transfer_of_id IS NULL
    AND ((r.collector_role_code = 'COMPANY' AND r.method_code = 'BANK_TRANSFER') OR r.collector_role_code IN ('BOOKER', 'SUPPLIER')
      OR (r.collector_role_code = 'STAFF' AND r.method_code = 'CASH' AND EXISTS (SELECT 1 FROM v_ord_so_luong_a s WHERE s.id = r.order_id AND s.agent_ledger_basis IS 1))))
BEGIN SELECT RAISE(ABORT, 'recon_receipt_invalid: chỉ đánh dấu đối chiếu cho lần thu chuyển khoản “Công ty thu” của khách, khoản khách trả cho bên đặt / tại quầy nhà cung cấp, hoặc tiền mặt nhân viên thu ở đơn theo luật sổ mới'); END;

-- 11. View cọc và trigger đảo khoản thu: «đang đối chiếu» gồm khoản của nhân viên còn dấu chờ (ADR-0287) — chép NGUYÊN 0112 mục (9), thêm 'STAFF' vào ba danh sách vai của vế «khoản mới»
-- (HAI NƠI với `VAI_DOI_CHIEU`, src/modules/billing/rules.ts). Đơn cũ không có dấu chờ nào trên khoản của nhân viên nên số không đổi.
DROP TRIGGER bil_payment_receipt_coc_reversal;
DROP VIEW v_bil_coc_don;
CREATE VIEW v_bil_coc_don AS
  SELECT t.order_id AS order_id,
         t.da_tra AS da_tra,
         t.dang_doi_chieu AS dang_doi_chieu,
         t.hoan_truoc_huy AS hoan_truoc_huy,
         t.duyet + t.ngoai AS da_duyet,
         t.chi + t.ngoai AS da_chi,
         t.chuyen AS da_chuyen,
         t.ngoai AS hoan_ngoai,
         t.da_tra - t.hoan_truoc_huy AS con_giu_luc_huy,
         t.da_tra - t.hoan_truoc_huy - t.chi - t.ngoai - t.chuyen AS con_giu,
         t.duyet - t.chi - t.chuyen AS cho_chi
  FROM (
    SELECT c.order_id AS order_id,
           SUM(c.tra) AS da_tra, SUM(c.doi_chieu) AS dang_doi_chieu, SUM(c.hoan_truoc) AS hoan_truoc_huy,
           SUM(c.duyet) AS duyet, SUM(c.chi) AS chi, SUM(c.chuyen) AS chuyen, SUM(c.ngoai) AS ngoai
    FROM (
      -- (a) lần thu còn hiệu lực: đã trả / đang đối chiếu
      SELECT r.order_id AS order_id,
             CASE WHEN (r.collector_role_code = 'COMPANY' AND EXISTS (
                    SELECT 1 FROM bil_debt_line l WHERE l.receipt_id = r.id AND l.kind_code = 'HELD' AND l.reverses_line_id IS NULL
                      AND NOT EXISTS (SELECT 1 FROM bil_debt_line d WHERE d.reverses_line_id = l.id)
                      AND (SELECT COALESCE(SUM(CASE WHEN b.debtor_party_id = l.debtor_party_id THEN b.amount ELSE -b.amount END), 0) FROM bil_debt_line b
                           WHERE b.order_id = l.order_id AND ((b.debtor_party_id = l.debtor_party_id AND b.creditor_party_id = l.creditor_party_id)
                                                           OR (b.debtor_party_id = l.creditor_party_id AND b.creditor_party_id = l.debtor_party_id))) >= l.amount)) OR (r.collector_role_code IN ('COMPANY', 'BOOKER', 'SUPPLIER', 'STAFF') AND EXISTS (SELECT 1 FROM bil_receipt_recon dc WHERE dc.receipt_id = r.id AND dc.kind_code = 'DECLARED' AND NOT EXISTS (SELECT 1 FROM bil_receipt_recon xc WHERE xc.receipt_id = r.id AND xc.kind_code = 'CONFIRMED'))) THEN 0 ELSE r.amount END AS tra,
             CASE WHEN (r.collector_role_code = 'COMPANY' AND EXISTS (
                    SELECT 1 FROM bil_debt_line l WHERE l.receipt_id = r.id AND l.kind_code = 'HELD' AND l.reverses_line_id IS NULL
                      AND NOT EXISTS (SELECT 1 FROM bil_debt_line d WHERE d.reverses_line_id = l.id)
                      AND (SELECT COALESCE(SUM(CASE WHEN b.debtor_party_id = l.debtor_party_id THEN b.amount ELSE -b.amount END), 0) FROM bil_debt_line b
                           WHERE b.order_id = l.order_id AND ((b.debtor_party_id = l.debtor_party_id AND b.creditor_party_id = l.creditor_party_id)
                                                           OR (b.debtor_party_id = l.creditor_party_id AND b.creditor_party_id = l.debtor_party_id))) >= l.amount)) OR (r.collector_role_code IN ('COMPANY', 'BOOKER', 'SUPPLIER', 'STAFF') AND EXISTS (SELECT 1 FROM bil_receipt_recon dc WHERE dc.receipt_id = r.id AND dc.kind_code = 'DECLARED' AND NOT EXISTS (SELECT 1 FROM bil_receipt_recon xc WHERE xc.receipt_id = r.id AND xc.kind_code = 'CONFIRMED'))) THEN r.amount ELSE 0 END AS doi_chieu,
             0 AS hoan_truoc, 0 AS duyet, 0 AS chi, 0 AS chuyen, 0 AS ngoai
      FROM bil_payment_receipt r
      WHERE r.kind_code = 'CUSTOMER_PAYMENT' AND r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)
      UNION ALL
      -- (b)(c) lần trả lại khách còn hiệu lực: không khoản duyệt = hoàn trước huỷ; khoản REFUND = chi; khoản TRANSFER = chuyển
      SELECT r.order_id, 0, 0,
             CASE WHEN r.approval_id IS NULL THEN r.amount ELSE 0 END,
             0,
             CASE WHEN a.kind_code = 'REFUND' THEN r.amount ELSE 0 END,
             CASE WHEN a.kind_code = 'TRANSFER' THEN r.amount ELSE 0 END,
             0
      FROM bil_payment_receipt r LEFT JOIN bil_deposit_approval a ON a.id = r.approval_id
      WHERE r.kind_code = 'CUSTOMER_REFUND' AND r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)
      UNION ALL
      -- (d) khoản duyệt: gốc cộng, huỷ duyệt trừ
      SELECT a.order_id, 0, 0, 0, CASE WHEN a.voids_id IS NULL THEN a.amount ELSE -a.amount END, 0, 0, 0
      FROM bil_deposit_approval a
      UNION ALL
      -- (e) hoàn ngoài hệ thống ĐÃ xác nhận
      SELECT g.order_id, 0, 0, 0, 0, 0, 0, g.amount
      FROM bil_outside_refund g
      WHERE g.kind_code = 'RECORD' AND EXISTS (SELECT 1 FROM bil_outside_refund c WHERE c.target_id = g.id AND c.kind_code = 'CONFIRM')
    ) c
    GROUP BY c.order_id
  ) t;

CREATE TRIGGER bil_payment_receipt_coc_reversal BEFORE INSERT ON bil_payment_receipt
WHEN NEW.reverses_id IS NOT NULL AND EXISTS (SELECT 1 FROM bil_deposit_approval a WHERE a.order_id = NEW.order_id)
  AND COALESCE((SELECT v.da_duyet FROM v_bil_coc_don v WHERE v.order_id = NEW.order_id), 0) > (
    COALESCE((SELECT v.con_giu_luc_huy FROM v_bil_coc_don v WHERE v.order_id = NEW.order_id), 0)
    - (SELECT CASE WHEN g.kind_code = 'CUSTOMER_PAYMENT' AND NOT ((g.collector_role_code = 'COMPANY' AND EXISTS (
                      SELECT 1 FROM bil_debt_line l WHERE l.receipt_id = g.id AND l.kind_code = 'HELD' AND l.reverses_line_id IS NULL
                        AND NOT EXISTS (SELECT 1 FROM bil_debt_line d WHERE d.reverses_line_id = l.id)
                      AND (SELECT COALESCE(SUM(CASE WHEN b.debtor_party_id = l.debtor_party_id THEN b.amount ELSE -b.amount END), 0) FROM bil_debt_line b
                           WHERE b.order_id = l.order_id AND ((b.debtor_party_id = l.debtor_party_id AND b.creditor_party_id = l.creditor_party_id)
                                                           OR (b.debtor_party_id = l.creditor_party_id AND b.creditor_party_id = l.debtor_party_id))) >= l.amount)) OR (g.collector_role_code IN ('COMPANY', 'BOOKER', 'SUPPLIER', 'STAFF') AND EXISTS (SELECT 1 FROM bil_receipt_recon dc WHERE dc.receipt_id = g.id AND dc.kind_code = 'DECLARED' AND NOT EXISTS (SELECT 1 FROM bil_receipt_recon xc WHERE xc.receipt_id = g.id AND xc.kind_code = 'CONFIRMED')))) THEN g.amount
                   WHEN g.kind_code = 'CUSTOMER_REFUND' AND g.approval_id IS NULL THEN -g.amount
                   ELSE 0 END
       FROM bil_payment_receipt g WHERE g.id = NEW.reverses_id))
BEGIN SELECT RAISE(ABORT, 'coc_paid_below_approved: đảo lần thu làm đã trả dưới tổng duyệt hoàn cọc'); END;


-- ============================================================================================================================================================================
-- LÁT L5 — bước chốt ghi thẳng, «Hoàn thành» (ADR-0283 Đ5–Đ8). Mục 12–14 TẠO LẠI ba trigger (chép NGUYÊN bản mới nhất, chỉ thêm phần của đơn dấu 1); mục 15 là lưới cho hai loại dòng mới.
-- Chỉ thêm khối này vào cuối tệp; không câu UPDATE nào. Đơn dấu 0 hoặc trống: mọi vế cũ giữ nguyên (xét dấu bằng IS 1).
-- ============================================================================================================================================================================

-- 12. Phiếu chốt (nguồn 0045): đơn dấu 1 KHÔNG so tổng khoản thu với phải thu bán lẻ — sổ của đơn đó không ghi tiền khách trả đối tác. Vế «người thu chưa rõ» giữ cho MỌI đơn.
DROP TRIGGER bil_posting_delivered_paid;
CREATE TRIGGER bil_posting_delivered_paid BEFORE INSERT ON bil_posting
WHEN NEW.kind_code = 'DELIVERED' AND (
  COALESCE((SELECT SUM(CASE WHEN r.kind_code = 'CUSTOMER_REFUND' THEN -r.amount ELSE r.amount END) FROM bil_payment_receipt r
            WHERE r.order_id = NEW.order_id AND r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)), 0)
    IS NOT NEW.due_snapshot AND NOT EXISTS (SELECT 1 FROM v_ord_so_luong_a s WHERE s.id = NEW.order_id AND s.agent_ledger_basis IS 1)
  OR EXISTS (SELECT 1 FROM bil_payment_receipt r WHERE r.order_id = NEW.order_id AND r.collector_role_code = 'UNKNOWN' AND r.reverses_id IS NULL
             AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)))
BEGIN SELECT RAISE(ABORT, 'delivered_not_paid: đã thu chưa khớp phải thu, hoặc còn lần thu chưa rõ người thu'); END;

-- 12b. Số thu hộ máy chủ đã đọc, chụp trên phiếu chốt của đơn dấu 1 — KỂ CẢ 0. Không có vế này thì khoản thu chen giữa lúc đọc và lúc ghi lọt mất khi số đọc được là 0: lô không có dòng THU_HO nên lưới
-- (e) của mục 15 không chạy, đơn chốt xong mà tiền không ở dòng nào. Lệch hoặc thiếu số ⇒ cả lô lui, kể cả mốc chốt của đơn.
ALTER TABLE bil_posting ADD COLUMN collected_snapshot INTEGER CHECK (collected_snapshot IS NULL OR (kind_code = 'DELIVERED' AND typeof(collected_snapshot) = 'integer' AND collected_snapshot >= 0));
CREATE TRIGGER bil_posting_basis_collected BEFORE INSERT ON bil_posting
WHEN NEW.kind_code = 'DELIVERED' AND EXISTS (SELECT 1 FROM v_ord_so_luong_a s WHERE s.id = NEW.order_id AND s.agent_ledger_basis IS 1)
  AND NEW.collected_snapshot IS NOT COALESCE((
    SELECT SUM(CASE WHEN r.kind_code = 'CUSTOMER_REFUND' THEN -r.amount ELSE r.amount END) FROM bil_payment_receipt r
    WHERE r.order_id = NEW.order_id AND r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)), 0)
BEGIN SELECT RAISE(ABORT, 'basis_collected_mismatch: số thu hộ đã đọc khác tổng khoản thu của đơn'); END;

-- 13. Phiếu «Hoàn thành» (nguồn 0135): đơn dấu 1 bỏ vế «đã thu bán lẻ bằng phải thu» (Đ8). Vế «còn bên nợ Công ty» nằm ở bil_posting_completed_settled, KHÔNG đổi.
DROP TRIGGER bil_posting_completed_due;
CREATE TRIGGER bil_posting_completed_due BEFORE INSERT ON bil_posting
WHEN NEW.kind_code = 'COMPLETED' AND NOT EXISTS (SELECT 1 FROM v_ord_so_luong_a s WHERE s.id = NEW.order_id AND s.agent_ledger_basis IS 1) AND EXISTS (
  SELECT 1 FROM v_bil_phai_thu_hien_hanh g WHERE g.order_id = NEW.order_id
    AND g.phai_thu IS NOT COALESCE((
      SELECT SUM(CASE WHEN r.kind_code = 'CUSTOMER_REFUND' THEN -r.amount ELSE r.amount END) FROM bil_payment_receipt r
      WHERE r.order_id = NEW.order_id AND r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)), 0))
BEGIN SELECT RAISE(ABORT, 'completed_due_mismatch: số đã thu khác phải thu lúc Đã giao'); END;

-- 14. Trần hoàn tiền cho khách của người đang giữ (nguồn 0224): nghĩa vụ theo giá đại lý và thu hộ không phải tiền khách đang giữ. HAI NƠI với `ghiHoanKhach` (billing/service.ts).
DROP TRIGGER bil_refund_within_held;
CREATE TRIGGER bil_refund_within_held BEFORE INSERT ON bil_payment_receipt
WHEN NEW.kind_code = 'CUSTOMER_REFUND' AND NEW.reverses_id IS NULL
  AND EXISTS (SELECT 1 FROM v_pty_owner_company)
  AND NEW.collector_party_id NOT IN (SELECT party_id FROM v_pty_owner_company)
  AND NEW.amount > COALESCE((
    SELECT SUM(CASE WHEN l.debtor_party_id = NEW.collector_party_id THEN l.amount ELSE -l.amount END) FROM bil_debt_line l
    WHERE l.order_id = NEW.order_id AND l.kind_code NOT IN ('ATTRIBUTION', 'PHI_DUA_DON', 'MUA_GIA_DAI_LY', 'THU_HO')
      AND ((l.debtor_party_id = NEW.collector_party_id AND l.creditor_party_id IN (SELECT party_id FROM v_pty_owner_company))
        OR (l.creditor_party_id = NEW.collector_party_id AND l.debtor_party_id IN (SELECT party_id FROM v_pty_owner_company)))), 0)
BEGIN SELECT RAISE(ABORT, 'refund_exceeds_held: số hoàn vượt số người trả đang giữ cho đơn'); END;

-- 15. Lưới của hai loại dòng mới (khuôn 0112 mục 5).
-- (a) Chỉ ở đơn dấu 1, chỉ trên phiếu chốt hoặc phiếu điều chỉnh có duyệt — kể cả dòng ĐẢO: «Huỷ dòng sổ» của một người không được xoá nghĩa vụ của đối tác.
CREATE TRIGGER bil_debt_line_basis_place BEFORE INSERT ON bil_debt_line
WHEN NEW.kind_code IN ('MUA_GIA_DAI_LY', 'THU_HO') AND (
  NOT EXISTS (SELECT 1 FROM v_ord_so_luong_a s WHERE s.id = NEW.order_id AND s.agent_ledger_basis IS 1)
  OR NOT EXISTS (SELECT 1 FROM bil_posting p WHERE p.id = NEW.posting_id AND p.kind_code IN ('DELIVERED', 'ADJUSTMENT')))
BEGIN SELECT RAISE(ABORT, 'basis_line_invalid: dòng nghĩa vụ theo giá đại lý, thu hộ chỉ có ở đơn theo luật sổ mới, trên phiếu chốt hoặc phiếu điều chỉnh'); END;
-- (b) Dòng của PHIẾU CHỐT đúng chiều, đúng hai bên: bên đặt nợ Công ty (nghĩa vụ), Công ty nợ bên đặt (thu hộ). Dòng của phiếu điều chỉnh không bị ràng chiều (giảm nợ là dòng ngược).
CREATE TRIGGER bil_debt_line_basis_direction BEFORE INSERT ON bil_debt_line
WHEN NEW.kind_code IN ('MUA_GIA_DAI_LY', 'THU_HO') AND EXISTS (SELECT 1 FROM bil_posting p WHERE p.id = NEW.posting_id AND p.kind_code = 'DELIVERED')
  AND NOT ((CASE WHEN NEW.kind_code = 'MUA_GIA_DAI_LY' THEN NEW.creditor_party_id ELSE NEW.debtor_party_id END) IN (SELECT party_id FROM v_pty_owner_company)
    AND EXISTS (SELECT 1 FROM v_ord_order_booker b WHERE b.id = NEW.order_id
      AND b.booker_party_id = (CASE WHEN NEW.kind_code = 'MUA_GIA_DAI_LY' THEN NEW.debtor_party_id ELSE NEW.creditor_party_id END)))
BEGIN SELECT RAISE(ABORT, 'basis_line_invalid: dòng của phiếu chốt sai chiều hoặc sai bên'); END;
-- (c) Mỗi phiếu tối đa một dòng mỗi loại.
CREATE UNIQUE INDEX bil_debt_line_one_basis ON bil_debt_line(posting_id, kind_code) WHERE kind_code IN ('MUA_GIA_DAI_LY', 'THU_HO');
-- (d) Nghĩa vụ không vượt thành tiền trước giảm của đơn (phiếu chốt thiếu số này thì không nhận dòng nghĩa vụ). Số đúng từng đồng: máy chủ tính bằng cùng hàm của Phiếu công nợ.
CREATE TRIGGER bil_debt_line_basis_gross BEFORE INSERT ON bil_debt_line
WHEN NEW.kind_code = 'MUA_GIA_DAI_LY'
  AND EXISTS (SELECT 1 FROM bil_posting p WHERE p.id = NEW.posting_id AND p.kind_code = 'DELIVERED' AND NEW.amount > COALESCE(p.gross_snapshot, -1))
BEGIN SELECT RAISE(ABORT, 'basis_line_invalid: nghĩa vụ theo giá đại lý vượt thành tiền trước giảm của đơn'); END;
-- (e) Thu hộ của phiếu chốt = tổng khoản thu ròng của đơn (đơn dấu 1 không có khoản thu phía đối tác — mục 9). Khoản thu chen giữa lúc máy chủ đọc và lúc ghi ⇒ cả lô chốt lui.
CREATE TRIGGER bil_debt_line_basis_collected BEFORE INSERT ON bil_debt_line
WHEN NEW.kind_code = 'THU_HO' AND EXISTS (SELECT 1 FROM bil_posting p WHERE p.id = NEW.posting_id AND p.kind_code = 'DELIVERED')
  AND NEW.amount IS NOT COALESCE((
    SELECT SUM(CASE WHEN r.kind_code = 'CUSTOMER_REFUND' THEN -r.amount ELSE r.amount END) FROM bil_payment_receipt r
    WHERE r.order_id = NEW.order_id AND r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)), 0)
BEGIN SELECT RAISE(ABORT, 'basis_collected_mismatch: thu hộ của phiếu chốt phải bằng tổng khoản thu của đơn'); END;

-- ==== LÁT L6 (ADR-0283 Đ9, Đ10; ADR-0281) ====
-- L6-1. Đơn dấu 1 chưa huỷ, chưa chốt: số Công ty «nợ» phía đối tác là tiền nộp trước, không trả bằng phiếu quyết toán (chỉ qua yêu cầu điều chỉnh hai người — phiếu ADJUSTMENT không đi
-- qua đây). «Phía đối tác» = bên đặt hiện tại, hoặc bên có dòng nộp mang dấu ở đơn (HAI NƠI với `laPhiaDoiTacSoMoi`, src/modules/billing/so-moi-rules.ts). Dòng đảo, dòng nộp, bên khác,
-- đơn dấu 0 hoặc trống: không đổi. Đặt tên riêng, không đụng `bil_debt_line_settlement_no_flip`.
CREATE TRIGGER bil_debt_line_basis_pay_early BEFORE INSERT ON bil_debt_line
WHEN NEW.kind_code = 'SETTLEMENT' AND NEW.reverses_line_id IS NULL AND NEW.order_id IS NOT NULL
  AND NEW.creditor_party_id IN (SELECT party_id FROM v_pty_owner_company)
  AND EXISTS (SELECT 1 FROM bil_posting p WHERE p.id = NEW.posting_id AND p.kind_code = 'SETTLEMENT')
  AND EXISTS (SELECT 1 FROM v_ord_so_luong_a s JOIN v_ord_order_state t ON t.id = s.id WHERE s.id = NEW.order_id AND s.agent_ledger_basis IS 1 AND t.status <> 'cancelled' AND t.delivered_at IS NULL)
  AND (EXISTS (SELECT 1 FROM v_ord_order_booker b WHERE b.id = NEW.order_id AND b.booker_party_id = NEW.debtor_party_id)
    OR EXISTS (SELECT 1 FROM bil_debt_line n WHERE n.order_id = NEW.order_id AND n.agent_debt_basis = 1 AND n.creditor_party_id = NEW.debtor_party_id))
BEGIN SELECT RAISE(ABORT, 'tra_truoc_chot: đơn theo luật sổ mới chưa tới bước Đối tác đã trả đủ — tiền đối tác nộp trước chỉ trả lại qua yêu cầu điều chỉnh'); END;
-- L6-2. Đơn dấu 1 ĐÃ chốt không nhận khoản thu, khoản trả khách, dòng đảo khoản thu nào (ADR-0283 Đ9): lệnh «Sửa khoản thu đã ghi» và hoàn sau chốt hết ở đơn này. `bil_receipt_after_delivered`
-- (0135) còn mở cho lô thay và lô phân định của đơn cũ nên không đủ. Số đọc từ sổ sau chốt, khoản thu đổi mà sổ không đổi là lệch mãi. Đơn dấu 0 hoặc trống: không đổi.
CREATE TRIGGER bil_receipt_basis_delivered BEFORE INSERT ON bil_payment_receipt
WHEN EXISTS (SELECT 1 FROM v_ord_so_luong_a s JOIN v_ord_order_state t ON t.id = s.id WHERE s.id = NEW.order_id AND s.agent_ledger_basis IS 1 AND t.delivered_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'don_moi_da_chot: đơn theo luật sổ mới đã tới bước Đối tác đã trả đủ — không ghi, sửa, huỷ khoản thu hay hoàn khách'); END;
-- L6-3. «Hoàn tiền, bồi thường» (phân định trách nhiệm, ADR-0116) không áp cho đơn dấu 1: luật đó dựa trên «đã thu bán lẻ bằng phải thu» (ADR-0283 Đ9, để sau).
CREATE TRIGGER bil_attribution_basis BEFORE INSERT ON bil_attribution
WHEN EXISTS (SELECT 1 FROM v_ord_so_luong_a s WHERE s.id = NEW.order_id AND s.agent_ledger_basis IS 1)
BEGIN SELECT RAISE(ABORT, 'don_moi_da_chot: đơn theo luật sổ mới không dùng quyết định ai chịu'); END;
