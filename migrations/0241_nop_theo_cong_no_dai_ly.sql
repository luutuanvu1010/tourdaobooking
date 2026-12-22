-- Migration 0241 — KHOẢN NỘP THEO CÔNG NỢ ĐẠI LÝ (ADR-0280 Đ3 mục 3, chủ duyệt 22/12/2026 «Duyệt 0280»). Module `billing`. Chỉ THÊM một cột và THAY một trigger; không sửa
-- dòng dữ liệu nào, không bảng mới, không loại dòng sổ mới. Tệp migration 0080 (nơi tạo trigger cũ) không sửa.
--
-- Vì sao: đơn của đối tác mà đối tác còn nợ Tour Đảo nhưng không giữ (đủ) tiền khách của đơn — khách không phải trả đồng nào vì giảm giá lớn hơn hoa hồng, khách trả tại quầy
-- nhà cung cấp… — thì bản 3.115 không có đường nộp: trigger «sổ không đổi dấu» của 0080 chỉ cho nộp tới số đang nợ THEO SỔ. ADR-0280 Đ3: khoản nộp của BÊN ĐẶT, đi đường «khoản
-- nộp» (ADR-0182 phần B), lấy trần là Công nợ còn lại. Dòng nộp đó mang dấu `agent_debt_basis = 1`. Ghi quyết toán trực tiếp và mọi khoản nộp, trả khác giữ trần cũ (dấu 0).
--
-- Lệch có chủ ý (ADR-0280 Đ3 mục 3; cùng loại ADR-0279 Đ1 mục 8): trigger KHÔNG tính được Công nợ còn lại (số đó đọc từ bản chụp hoa hồng ở máy chủ), nên trần của dòng mang dấu
-- chỉ canh ở mã (src/modules/billing/khoan-nop.ts, đọc sát trước lô). Lưới sau: bài soát R-BIL-13 bản mới (scripts/audit-checks.mjs) xét riêng dòng mang dấu với trần là số nợ.
-- Thân trigger chỉ đọc bảng bil_ và hai view công bố `v_pty_owner_company`, `v_ord_order_booker` (cạnh billing → parties / orders đã khai; khuôn 0204) — ADR-0024 điều 5.

-- (a) Dấu «nộp theo công nợ đại lý»: 0 = dòng thường (mặc định, mọi dòng đã có); 1 = dòng nộp của bên đặt theo ADR-0280 Đ3. Bảng dòng sổ chỉ-thêm nên dấu không đổi sau khi ghi.
ALTER TABLE bil_debt_line ADD COLUMN agent_debt_basis INTEGER NOT NULL DEFAULT 0 CHECK (agent_debt_basis IN (0, 1));

-- (b) Dấu chỉ đặt được trên dòng NỘP gốc gắn đơn (quyết toán chiều nộp: công ty là bên nợ của dòng) mà bên nộp là BÊN ĐẶT hiện tại của đơn. Trigger tự kiểm, không tin mã.
CREATE TRIGGER bil_debt_line_agent_debt_basis BEFORE INSERT ON bil_debt_line
WHEN NEW.agent_debt_basis = 1 AND NOT (
  NEW.kind_code = 'SETTLEMENT' AND NEW.reverses_line_id IS NULL AND NEW.order_id IS NOT NULL
  AND NEW.debtor_party_id IN (SELECT party_id FROM v_pty_owner_company)
  AND EXISTS (SELECT 1 FROM v_ord_order_booker b WHERE b.id = NEW.order_id AND b.booker_party_id = NEW.creditor_party_id))
BEGIN SELECT RAISE(ABORT, 'agent_debt_basis_invalid: dấu nộp theo công nợ đại lý chỉ đặt được trên dòng nộp của bên đặt của đơn'); END;

-- (c) Thay trigger «sổ không đổi dấu» của 0080 bằng bản có thêm ĐÚNG một trường hợp được phép: dòng mang dấu (đã qua trigger (b)) không bị so với số đang nợ theo sổ.
-- Mọi điều kiện khác giữ nguyên chữ 0080.
DROP TRIGGER bil_debt_line_settlement_no_flip;
CREATE TRIGGER bil_debt_line_settlement_no_flip BEFORE INSERT ON bil_debt_line
WHEN NEW.kind_code = 'SETTLEMENT' AND NEW.reverses_line_id IS NULL AND NEW.order_id IS NOT NULL
  AND NEW.agent_debt_basis = 0
  AND (NEW.creditor_party_id IN (SELECT party_id FROM v_pty_owner_company) OR NEW.debtor_party_id IN (SELECT party_id FROM v_pty_owner_company))
  AND (
    -- số dư hiện tại của bên với công ty trên đơn (dương = bên nợ công ty), nhân `dau`: nộp (công ty là bên nợ của dòng) = +1, trả = −1 ⇒ phải ≥ số của dòng
    SELECT COALESCE(SUM(CASE WHEN l.debtor_party_id = x.ben THEN l.amount ELSE -l.amount END), 0) * x.dau
    FROM (SELECT CASE WHEN NEW.debtor_party_id IN (SELECT party_id FROM v_pty_owner_company) THEN NEW.creditor_party_id ELSE NEW.debtor_party_id END AS ben,
                 CASE WHEN NEW.debtor_party_id IN (SELECT party_id FROM v_pty_owner_company) THEN NEW.debtor_party_id ELSE NEW.creditor_party_id END AS ct,
                 CASE WHEN NEW.debtor_party_id IN (SELECT party_id FROM v_pty_owner_company) THEN 1 ELSE -1 END AS dau) x
    LEFT JOIN bil_debt_line l ON l.order_id = NEW.order_id
      AND ((l.debtor_party_id = x.ben AND l.creditor_party_id = x.ct) OR (l.debtor_party_id = x.ct AND l.creditor_party_id = x.ben))
  ) < NEW.amount
BEGIN SELECT RAISE(ABORT, 'settlement_sign_flip: nộp / trả vượt số đang nợ — số dư không được đổi dấu'); END;
