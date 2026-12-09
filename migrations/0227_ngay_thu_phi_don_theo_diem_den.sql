-- ADR-0254 (accepted 2026-12-09) Đ2.1 — ngày bắt đầu thu phí đưa đón theo điểm đến. Module pricing. CHỈ THÊM (expand): hai cột; không dựng lại bảng, không
-- chạm trigger cũ (prc_transfer_fee_start_no_update / _no_delete vẫn cấm sửa, xoá).
-- Số TẠM 0227 do phiên điều phối giữ lúc giao việc; kiểm lại lúc gộp theo CLAUDE.md §10.
-- destination_code: NULL (hoặc rỗng) = ngày CHUNG; dòng đang có giữ NULL ⇒ vẫn là ngày chung. use_common = 1: điểm đến quay về ngày chung (Đ2.4).
-- Đ2.3: KHÔNG có trigger kiểm mã điểm đến — thân trigger của pricing chỉ đọc view của module được phụ thuộc (ADR-0024 điều 5), pricing không phụ thuộc
-- locations ⇒ kiểm mã ở bảng này DỰA VÀO MÁY CHỦ (lệch có tên). «Dòng chung không mang use_common = 1» là CHECK của cột (tham chiếu cột vừa thêm ở câu trên —
-- tiền lệ CHECK nhiều cột khi ADD COLUMN: 0040, 0058, 0115).
-- HOÀN TÁC: xem «Hoàn tác» của ADR-0254; cột để nguyên.
ALTER TABLE prc_transfer_fee_start ADD COLUMN destination_code TEXT;
ALTER TABLE prc_transfer_fee_start ADD COLUMN use_common INTEGER NOT NULL DEFAULT 0
  CHECK (use_common IN (0, 1) AND (use_common = 0 OR COALESCE(destination_code, '') <> ''));
