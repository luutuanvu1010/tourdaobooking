-- ADR-0255 (chủ duyệt 9/12/2026): Quản trị hệ thống chọn ô bắt buộc của phiếu đăng ký. Một cột mới trên dòng chính sách đăng ký (bảng chỉ-thêm, mỗi lần đổi là một dòng mới chép dòng cũ):
-- danh sách mã ô Quản trị hệ thống đặt «Bắt buộc», cách nhau dấu phẩy. Mã là mã mở, kiểm ở mã (src/shared/dang-ky-truong.ts `O_CHON_BAT_BUOC`; mã lạ bị bỏ qua), không CHECK liệt kê.
-- Giá trị mặc định giữ đúng hành vi trước ADR-0255: vai, ngày sinh, số căn cước bắt buộc; ba ô luôn bắt buộc (họ tên, số điện thoại, tên tổ chức) không nằm trong cột.
-- Ảnh căn cước, ảnh giấy chứng nhận đăng ký kinh doanh vẫn ở `dk_role_slot` (ADR-0233), không đổi ở đây. Chỉ thêm cột, không đụng dòng đang có ngoài giá trị mặc định.
-- Hoàn tác: mã cũ không đọc cột này; không cần migration ngược.
ALTER TABLE dk_policy ADD COLUMN form_required_fields TEXT NOT NULL DEFAULT 'vai,ngaySinh,giayTo.number';
