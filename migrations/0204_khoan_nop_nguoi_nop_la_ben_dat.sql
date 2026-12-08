-- ADR-0246 Đ5 (chủ duyệt 8/12/2026): người nộp của MỌI khoản nộp đại lý phải là bên đặt của đơn lúc ghi (đọc qua view công bố `v_ord_order_booker` của orders).
-- Đường của đối tác (`POST /api/orders/:id/khoan-nop`) vốn đã thoả (vị từ `coPhieuNopTien` đòi hồ sơ của phiên bằng bên đặt); đường ghi thay của văn phòng
-- (`POST /api/orders/:id/khoan-nop-thay`) ghi người nộp = bên đặt. Trigger chỉ SIẾT: đơn không có bên đặt, đơn lạ, người nộp khác bên đặt ⇒ huỷ câu chèn.
-- Chỉ thêm trigger, không đổi bảng, không đụng dữ liệu đang có. Hoàn tác: một migration mới `DROP TRIGGER bil_agent_remittance_payer_is_booker`.
CREATE TRIGGER bil_agent_remittance_payer_is_booker BEFORE INSERT ON bil_agent_remittance
WHEN NOT EXISTS (SELECT 1 FROM v_ord_order_booker b WHERE b.id = NEW.order_id AND b.booker_party_id = NEW.agent_party_id)
BEGIN SELECT RAISE(ABORT, 'remittance_payer_not_booker: người nộp phải là bên đặt của đơn'); END;
