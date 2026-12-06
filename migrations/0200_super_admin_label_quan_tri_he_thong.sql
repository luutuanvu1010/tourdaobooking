-- Đổi nhãn hiển thị của quyền SUPER_ADMIN từ "Toàn quyền" sang "Quản trị hệ thống" — chủ dự án chọn tên 2026-12-05, nguyên văn «Đồng ý cả 3 nhưng thêm lưu ý,
-- Đổi chữ Toàn quyền thành Quản trị hệ thống để tế nhị hơn»; đặc tả docs/superpowers/specs/2026-12-06-doi-ten-toan-quyen.md (chủ duyệt 2026-12-06). Không đổi mã
-- hay ý nghĩa quyền, chỉ đổi chữ (khuôn 0022, 0024). Không mã nào đọc cột name của bảng này lúc chạy (nguồn hiển thị thật là PERMISSION_LABEL ở
-- src/shared/permissions.ts) — cập nhật ở đây để dữ liệu khớp với mã, như bài src/roles-schema.test.ts đòi (ADR-0018 điều 2, «có test chặn lệch»).
-- LỆCH ĐẶC TẢ, có ghi: đặc tả chốt «không sửa cơ sở dữ liệu» vì sót bài trên. AI chuẩn bị tệp này theo luật «câu hỏi bị hết giờ» của chủ (chỉ chuẩn bị,
-- chưa chạy); tối 2026-12-06 chủ duyệt, nguyên văn «Chọn A, duyệt migration 0200» và «Duyệt cả hai, chọn A» (đặc tả: mục «Bổ sung sau duyệt»;
-- docs/quyen-hoan.json, lỗ HC-5.19).
-- Hoàn tác sau khi đã áp: một migration MỚI đặt lại tên cũ (UPDATE … SET name = 'Toàn quyền' WHERE code = 'SUPER_ADMIN'); không sửa tệp này.
UPDATE stf_permission_type SET name = 'Quản trị hệ thống' WHERE code = 'SUPER_ADMIN';
