-- Migration 0239 — ADR-0273 (chủ duyệt 2026-12-17): lệnh «Duyệt trả sau» cho từng đơn. Kế hoạch docs/superpowers/plans/2026-12-17-duyet-tra-sau-ke-hoach.md.
-- CHỈ MỞ RỘNG: hai bảng mới (chính sách của billing, dòng duyệt của orders), dựng lại MỘT trigger (khoá hình thức thanh toán của 0141, mở đúng một ngoại lệ) và MỘT view công bố
-- (giữ mọi cột cũ, thêm credit_approved). Không thêm, không đổi cột nào của `orders`. Tệp KHÔNG tự mở/đóng giao dịch. Không `CASE … END)` trong thân trigger.
-- HOÀN TÁC: D1 không có bước "down". Lùi bản mã an toàn: mã cũ không đọc hai bảng mới và không đọc cột mới của view; không còn lệnh nào chèn dòng duyệt thì ngoại lệ của
-- trigger không bao giờ mở. Đơn đã duyệt vẫn là đơn Trả sau thường (credit_basis trống — mã cũ coi như theo hạn mức).

-- 1. Chính sách duyệt (ADR-0273 Đ2): CHỈ THÊM, mỗi dòng một mốc hiệu lực; dòng áp dụng = dòng có `effective_at` lớn nhất không sau lúc bấm. Chưa có dòng nào, hoặc dòng áp
--    dụng có enabled = 0 ⇒ không ai duyệt được. Trần là tiền VNĐ nguyên, cùng trần kỹ thuật 10 tỷ của bil_credit_setting (0143). Dòng «tắt» vẫn mang đủ số (giữ số cũ).
CREATE TABLE bil_credit_approval_policy (
  id            TEXT PRIMARY KEY,
  enabled       INTEGER NOT NULL CHECK (enabled IN (0, 1)),
  order_ceiling INTEGER NOT NULL CHECK (typeof(order_ceiling) = 'integer' AND order_ceiling > 0 AND order_ceiling <= 10000000000),
  party_ceiling INTEGER NOT NULL CHECK (typeof(party_ceiling) = 'integer' AND party_ceiling > 0 AND party_ceiling <= 10000000000),
  term_hours    INTEGER NOT NULL CHECK (typeof(term_hours) = 'integer' AND term_hours BETWEEN 1 AND 8760),
  grace_hours   INTEGER NOT NULL CHECK (typeof(grace_hours) = 'integer' AND grace_hours BETWEEN 0 AND 8760),
  effective_at  TEXT NOT NULL UNIQUE,                  -- mốc hiệu lực (ISO UTC)
  created_at    TEXT NOT NULL,
  created_by    TEXT,                                  -- cột WHO không khoá ngoại (ADR-0003)
  updated_at    TEXT NOT NULL,
  updated_by    TEXT,
  CHECK (order_ceiling <= party_ceiling)
);
CREATE TRIGGER bil_credit_approval_policy_no_update BEFORE UPDATE ON bil_credit_approval_policy
BEGIN SELECT RAISE(ABORT, 'bil_append_only: chính sách duyệt trả sau chỉ thêm dòng mới, không sửa'); END;
CREATE TRIGGER bil_credit_approval_policy_no_delete BEFORE DELETE ON bil_credit_approval_policy
BEGIN SELECT RAISE(ABORT, 'bil_append_only: không xoá chính sách duyệt trả sau'); END;

-- 2. Dòng duyệt (ADR-0273 Đ1 mục 4): bảng của `orders`, CHỈ THÊM, mỗi đơn tối đa một dòng (khoá chính là đơn). Người duyệt = created_by, lúc duyệt = created_at.
--    debt_amount = «Công nợ còn lại» của đơn lúc duyệt; hai trần và hai số giờ là BẢN CHỤP đã áp (đổi chính sách sau đó không đổi dòng này). Số tiền chỉ kiểm ở máy chủ
--    (nợ là số tính từ sổ) — lớp này chỉ canh dạng số, trạng thái đơn và «một đơn một dòng».
CREATE TABLE ord_credit_approval (
  order_id      TEXT PRIMARY KEY REFERENCES orders(id),
  reason        TEXT NOT NULL CHECK (length(trim(reason)) > 0),
  debt_amount   INTEGER NOT NULL CHECK (typeof(debt_amount) = 'integer' AND debt_amount > 0),
  order_ceiling INTEGER NOT NULL CHECK (typeof(order_ceiling) = 'integer' AND order_ceiling > 0),
  party_ceiling INTEGER NOT NULL CHECK (typeof(party_ceiling) = 'integer' AND party_ceiling > 0),
  term_hours    INTEGER NOT NULL CHECK (typeof(term_hours) = 'integer' AND term_hours BETWEEN 1 AND 8760),
  grace_hours   INTEGER NOT NULL CHECK (typeof(grace_hours) = 'integer' AND grace_hours BETWEEN 0 AND 8760),
  self_approved INTEGER NOT NULL CHECK (self_approved IN (0, 1)),  -- người duyệt chính là người lập đơn (ADR-0273 Đ1 mục 8): đánh dấu, không chặn
  created_at    TEXT NOT NULL,
  created_by    TEXT,                                  -- người duyệt; cột WHO không khoá ngoại, khuôn TEXT NULL (ADR-0003) — trigger dưới buộc có giá trị
  updated_at    TEXT NOT NULL,
  updated_by    TEXT
);
-- Chỉ chèn khi đơn ĐANG đã xác nhận, ĐANG Thanh toán ngay, CHƯA «Khách đã trả đủ» (ADR-0273 Đ1 mục 10). Đơn không tồn tại ⇒ cũng chặn ở đây.
CREATE TRIGGER ord_credit_approval_state BEFORE INSERT ON ord_credit_approval
WHEN NOT EXISTS (SELECT 1 FROM orders o WHERE o.id = NEW.order_id AND o.status = 'confirmed' AND o.payment_term = 'PREPAID' AND o.delivered_at IS NULL)
BEGIN SELECT RAISE(ABORT, 'credit_approval_state: chỉ duyệt trả sau được đơn đã xác nhận, đang Thanh toán ngay, chưa «Khách đã trả đủ»'); END;
-- Dòng duyệt luôn do MỘT NGƯỜI bấm (không tác nhân tự động nào duyệt — ADR-0273 Đ2 mục 8): người duyệt không được trống.
CREATE TRIGGER ord_credit_approval_actor BEFORE INSERT ON ord_credit_approval
WHEN NEW.created_by IS NULL OR length(trim(NEW.created_by)) = 0
BEGIN SELECT RAISE(ABORT, 'credit_approval_actor: dòng duyệt trả sau phải có người duyệt'); END;
CREATE TRIGGER ord_credit_approval_no_update BEFORE UPDATE ON ord_credit_approval
BEGIN SELECT RAISE(ABORT, 'credit_approval_append_only: dòng duyệt trả sau chỉ thêm, không sửa'); END;
CREATE TRIGGER ord_credit_approval_no_delete BEFORE DELETE ON ord_credit_approval
BEGIN SELECT RAISE(ABORT, 'credit_approval_append_only: dòng duyệt trả sau chỉ thêm, không xoá'); END;
-- Thùng rác (khuôn 0196): không ghi vào bảng con của đơn đã xoá.
CREATE TRIGGER ord_credit_approval_khong_ghi_don_da_xoa BEFORE INSERT ON ord_credit_approval
WHEN EXISTS (SELECT 1 FROM v_ord_order_trash t WHERE t.order_id = NEW.order_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- 3. Khoá hình thức thanh toán (0141): dựng lại, mở ĐÚNG MỘT ngoại lệ — Thanh toán ngay → Trả sau, đơn đang đã xác nhận (và vẫn đã xác nhận sau câu ghi), đã có dòng duyệt của
--    chính đơn (dòng duyệt ghi trước, trong cùng lô), và chính câu ghi chụp đủ hai mốc hạn trả, hết ân hạn. Chiều ngược lại và mọi ca khác vẫn bị chặn như 0141.
DROP TRIGGER orders_payment_term_locked;
CREATE TRIGGER orders_payment_term_locked BEFORE UPDATE OF payment_term ON orders
WHEN NEW.payment_term <> OLD.payment_term AND OLD.status <> 'draft'
  AND NOT (OLD.payment_term = 'PREPAID' AND NEW.payment_term = 'CREDIT' AND OLD.status = 'confirmed' AND NEW.status = 'confirmed'
    AND NEW.credit_due_at IS NOT NULL AND NEW.credit_grace_until IS NOT NULL
    AND EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = OLD.id))
BEGIN SELECT RAISE(ABORT, 'payment_term_locked: hình thức thanh toán chỉ đổi được khi đơn còn nháp'); END;

-- 4. View công bố cho billing: giữ mọi cột của 0187, thêm credit_approved (1 = đơn Trả sau theo duyệt — có dòng duyệt; billing nhận ra đơn theo duyệt qua cột này,
--    không đọc bảng của orders).
DROP VIEW v_ord_don_tra_sau;
CREATE VIEW v_ord_don_tra_sau AS
  SELECT id, order_code, booker_party_id, status, delivered_at, credit_due_date, credit_due_at, credit_grace_until, credit_basis,
         EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = orders.id) AS credit_approved
  FROM orders WHERE payment_term = 'CREDIT';
