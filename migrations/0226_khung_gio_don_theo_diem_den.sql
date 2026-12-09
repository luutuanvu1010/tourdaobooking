-- ADR-0254 (accepted 2026-12-09) Đ1.1 — khung giờ đón theo điểm đến. Module orders. CHỈ THÊM (expand): hai cột, hai trigger chèn; không dựng lại bảng, không
-- chạm trigger cũ (ord_pickup_slot_policy_no_update / _no_delete vẫn cấm sửa, xoá ⇒ chỉ cần canh lúc CHÈN), không đụng bảng orders.
-- Số TẠM 0226 do phiên điều phối giữ lúc giao việc (bản chính dừng ở 0223); kiểm lại lúc gộp theo CLAUDE.md §10.
-- destination_code: NULL (hoặc rỗng) = dòng CHUNG cho mọi điểm đến; dòng đang có (gieo 0115 và mọi dòng đã ghi) giữ NULL ⇒ vẫn là giá trị chung.
-- use_common: 1 = điểm đến QUAY VỀ giá trị chung (Đ1.3) — dòng vẫn điền slots_json, note (máy chủ chép của dòng chung lúc ghi; máy không đọc chúng).
-- Không gieo dòng riêng nào. Luật tra «riêng rồi chung» nằm ở mã (một hàm của orders, Đ1.2).
-- HOÀN TÁC: xem «Hoàn tác» của ADR-0254 (ghi lại giá trị chung trên bản mới TRƯỚC khi phát hành lại bản cũ); cột để nguyên.
ALTER TABLE ord_pickup_slot_policy ADD COLUMN destination_code TEXT;
ALTER TABLE ord_pickup_slot_policy ADD COLUMN use_common INTEGER NOT NULL DEFAULT 0 CHECK (use_common IN (0, 1));

-- Mã có thật: đọc view công bố của locations (cạnh orders → locations đã có; khuôn orders_destination_co_that_ins của 0223). Điểm đến đang TẮT vẫn đặt được
-- (chuẩn bị xong rồi mới bật). Mã rỗng / NULL = chung, không kiểm.
CREATE TRIGGER ord_pickup_slot_policy_destination_co_that BEFORE INSERT ON ord_pickup_slot_policy
WHEN COALESCE(NEW.destination_code, '') <> '' AND NOT EXISTS (SELECT 1 FROM v_loc_destination d WHERE d.code = NEW.destination_code)
BEGIN SELECT RAISE(ABORT, 'ord_pickup_slot_policy_destination_co_that: điểm đến của khung giờ đón không có trong danh sách điểm đến.'); END;

-- Dòng chung không mang «dùng giá trị chung» (Đ1.1).
CREATE TRIGGER ord_pickup_slot_policy_chung_khong_dung_chung BEFORE INSERT ON ord_pickup_slot_policy
WHEN COALESCE(NEW.destination_code, '') = '' AND NEW.use_common <> 0
BEGIN SELECT RAISE(ABORT, 'ord_pickup_slot_policy_chung_khong_dung_chung: dòng chung cho mọi điểm đến không mang cờ dùng giá trị chung.'); END;
