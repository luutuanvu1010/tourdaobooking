-- Đổi nhãn hiển thị của quyền SUPER_ADMIN từ "Toàn quyền" sang "Quản trị hệ thống" — chủ dự án chọn tên 2026-12-05, nguyên văn «Đồng ý cả 3 nhưng thêm lưu ý,
-- Đổi chữ Toàn quyền thành Quản trị hệ thống để tế nhị hơn»; đặc tả docs/superpowers/specs/2026-12-06-doi-ten-toan-quyen.md (chủ duyệt 2026-12-06). Không đổi mã
-- hay ý nghĩa quyền, chỉ đổi chữ (khuôn 0022, 0024). Không mã nào đọc cột name của bảng này lúc chạy (nguồn hiển thị thật là PERMISSION_LABEL ở
-- src/shared/permissions.ts) — cập nhật ở đây để dữ liệu khớp với mã, như bài src/roles-schema.test.ts đòi (ADR-0018 điều 2, «có test chặn lệch»).
-- LỆCH ĐẶC TẢ, có ghi: đặc tả chốt «không sửa cơ sở dữ liệu» vì sót bài trên. Chủ chưa trả lời câu hỏi; AI chuẩn bị tệp này theo luật «câu hỏi bị hết giờ»
-- của chủ (câu đụng dữ liệu ⇒ chỉ chuẩn bị, chưa chạy). Chủ duyệt thật khi chạy `npm run trien-khai`: bước áp migration hỏi lại, có điểm khôi phục.
-- Hoàn tác sau khi đã áp: một migration MỚI đặt lại tên cũ (UPDATE … SET name = 'Toàn quyền' WHERE code = 'SUPER_ADMIN'); không sửa tệp này.
UPDATE stf_permission_type SET name = 'Quản trị hệ thống' WHERE code = 'SUPER_ADMIN';
