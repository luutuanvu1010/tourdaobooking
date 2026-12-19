-- Migration 0240 — ADR-0278 (chủ duyệt 2026-12-19): «Duyệt trả sau» được cả khi kho còn thiếu vé ở dịch vụ «Cần kiểm vé» đã được bấm «Còn vé»; hạn trả tính từ lúc đơn giữ đủ vé.
-- Số: 19/12 `main` có tới 0239; không nhánh nào (cục bộ, worktree) giữ số ≥ 0240.
-- CHỈ MỞ RỘNG: thêm MỘT cột vào `ord_credit_approval` (mặc định 0 — dòng cũ không đổi nghĩa), dựng lại HAI trigger của 0239 (thêm vế cho dòng mang cờ, vế cũ giữ nguyên chữ),
-- thêm MỘT trigger canh câu chụp hạn. Không đổi cột nào của `orders`, không đổi view. Tệp KHÔNG tự mở/đóng giao dịch. Không `CASE … END)` trong thân trigger.
-- HOÀN TÁC: D1 không có bước "down". Lùi bản mã an toàn: mã cũ không ghi cột mới (mặc định 0) nên mọi lần duyệt cũ đi đúng vế cũ của hai trigger; đơn đã duyệt lúc chờ vé mà còn
-- trống hạn thì mã cũ coi là Trả sau trong hạn (luật đọc hạn trống của src/shared/tra-sau.ts) — xem mục Hoàn tác của ADR-0278.

-- 1. Cờ «duyệt lúc còn chờ vé» (ADR-0278 Đ2 mục 2): chèn một lần cùng dòng duyệt; bảng chỉ thêm (trigger no_update của 0239) nên cờ không đổi được.
ALTER TABLE ord_credit_approval ADD COLUMN awaiting_tickets INTEGER NOT NULL DEFAULT 0 CHECK (awaiting_tickets IN (0, 1));

-- 2. Dòng mang cờ chỉ chèn được khi đơn có một yêu cầu xác nhận khép bằng «Còn vé, xác nhận đơn» ĐÚNG lúc đơn được xác nhận lần hiện tại (lô «Còn vé» ghi `confirmed_at` và
--    `decided_at` cùng một mốc — xac-nhan-route.ts). «Còn vé» của một lần xác nhận cũ (đã rút xác nhận) không tính. Cờ «Cần kiểm vé» tại hai mốc chỉ kiểm ở máy chủ (lệch C5 đã biết).
CREATE TRIGGER ord_credit_approval_waiting BEFORE INSERT ON ord_credit_approval
WHEN NEW.awaiting_tickets = 1 AND NOT EXISTS (
  SELECT 1 FROM ord_confirm_request r JOIN orders o ON o.id = r.order_id
  WHERE r.order_id = NEW.order_id AND r.outcome = 'XAC_NHAN' AND r.ticket = 'CON_VE' AND r.decided_at = o.confirmed_at)
BEGIN SELECT RAISE(ABORT, 'credit_approval_waiting: chỉ duyệt trả sau lúc còn chờ vé được đơn đã có «Còn vé, xác nhận đơn»'); END;

-- 3. Khoá hình thức thanh toán: dựng lại bản 0239, ngoại lệ Thanh toán ngay → Trả sau nay nhận HAI dạng hạn của câu đổi:
--    (a) đủ hai mốc (như 0239); (b) cả hai mốc trống — CHỈ khi dòng duyệt của chính đơn mang cờ chờ vé. Một mốc có, một mốc trống: không bao giờ. Mọi ca khác chặn như 0141.
DROP TRIGGER orders_payment_term_locked;
CREATE TRIGGER orders_payment_term_locked BEFORE UPDATE OF payment_term ON orders
WHEN NEW.payment_term <> OLD.payment_term AND OLD.status <> 'draft'
  AND NOT (OLD.payment_term = 'PREPAID' AND NEW.payment_term = 'CREDIT' AND OLD.status = 'confirmed' AND NEW.status = 'confirmed'
    AND EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = OLD.id)
    AND ((NEW.credit_due_at IS NOT NULL AND NEW.credit_grace_until IS NOT NULL)
      OR (NEW.credit_due_at IS NULL AND NEW.credit_grace_until IS NULL
        AND EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = OLD.id AND a.awaiting_tickets = 1))))
BEGIN SELECT RAISE(ABORT, 'payment_term_locked: hình thức thanh toán chỉ đổi được khi đơn còn nháp'); END;

-- 4. Câu chụp hạn khi đơn giữ đủ vé (ADR-0278 Đ2 mục 3, 6, 10.c): đơn có dòng duyệt mang cờ, hạn đang trống, câu ghi đặt hạn ⇒ phải đủ hai mốc; hạn trả không sớm hơn lúc duyệt
--    + số giờ trả của dòng duyệt; hết ân hạn cách hạn trả ĐÚNG số giờ ân hạn của dòng duyệt; đơn đang đã xác nhận. (Đã có hạn thì `orders_credit_due_forward_only` của 0143 canh.)
--    So mốc bằng mili-giây nguyên (khuôn 0143) để tránh sai số dấu phẩy động của julianday.
CREATE TRIGGER orders_credit_due_on_tickets BEFORE UPDATE OF credit_due_at, credit_grace_until ON orders
WHEN OLD.credit_due_at IS NULL AND (NEW.credit_due_at IS NOT NULL OR NEW.credit_grace_until IS NOT NULL)
  AND EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = OLD.id AND a.awaiting_tickets = 1)
  AND (NEW.credit_due_at IS NULL OR NEW.credit_grace_until IS NULL OR NEW.status <> 'confirmed'
    OR EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = OLD.id
      AND (round((julianday(NEW.credit_due_at) - julianday(a.created_at)) * 86400000) < a.term_hours * 3600000
        OR round((julianday(NEW.credit_grace_until) - julianday(NEW.credit_due_at)) * 86400000) <> a.grace_hours * 3600000)))
BEGIN SELECT RAISE(ABORT, 'credit_due_on_tickets: hạn trả khi đủ vé phải tính theo số giờ đã chụp lúc duyệt'); END;
