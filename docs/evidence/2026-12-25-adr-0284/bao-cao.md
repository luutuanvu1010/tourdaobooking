# ADR-0284, lát L4b — kết quả kiểm trên trình duyệt (25/12/2026; người thi công ghi, chưa có người chấm giao diện)

- Lệnh: `kich-ban/hai-luong-tien-smoke.mjs`, D1 tạm, mốc đặt trên D1 tạm, khổ 390 và 1280, có `AXE_JS`. Kết quả: «HAI LUONG TIEN (ADR-0284) OK (26 bước)». axe không vi phạm critical/serious, trừ nút chuông khi hơn 9 tin chưa đọc: lỗi có từ trước, kịch bản loại riêng nút đó và ghi rõ trong mã.
- Đủ vai: Bán hàng (người lập), Đối tác, Hướng dẫn viên, Kế toán, Quản trị, Quản trị hệ thống. Công ty có tài khoản nhận tiền.
- Đã xem bằng mắt: khối đặt ngày bắt đầu, form của Bán hàng và Đối tác, trang đơn bốn vai, «Việc của tôi», bảng đổi đối tác, đơn huỷ, giấy xác nhận và giấy báo huỷ vẽ thật.
- Lỗi thật tìm ra nhờ xem ảnh và kịch bản, đã sửa: trang đơn của hướng dẫn viên còn khối «Phần đối tác» (có giá bán, hoa hồng) và dòng «Đối tác nợ Tour Đảo». Kịch bản nay đòi trang đó không có số nào trong hai số ấy.
- Ảnh không vào kho (ADR-0215 Đ3).
- Kịch bản cũ của mọi màn đã chạm, chạy trên mã mới: đạt trọn 14 bộ — `tra-truoc-smoke` (8), `dat-coc-smoke` (18), `don-doi-tac-theo-no-smoke` (11), `tra-ngay-smoke` (10), `tinh-thu-hoa-hong-smoke` (13), `mot-loai-khach-smoke` (8), `phi-don-ben-dat-smoke` (7), `mau-hd-02-dt` (3), `nut-thanh-toan-doi-tac-smoke` (9), `van-phong-lam-thay-smoke` (10), `duyet-tra-sau-smoke` (6), `khoan-nop-smoke` (10), `to-chuc-b1-smoke` (9), `diem-den-smoke` (8).
- Chín bộ đỏ, đã chạy lại trên mã trước L4b (`18f37eb81`): đỏ ĐÚNG các bước đó, cùng câu lỗi, nên không do lát này. `a2-smoke-order`, `a2-smoke-sheet`, `hdv-viec-cua-toi-smoke` chết lúc dựng dữ liệu (đơn nay phải có đối tác, ADR-0250); `a2-smoke-form` dừng sau 10 bước; `doi-tac-lap-don-smoke` bước 4; `xac-nhan-smoke` bước 1, 5; `ban-hang-phu-trach-smoke` bước 2, 2c, 3, 9; `don-dai-ly-theo-no-smoke` bước 2, 3 ở hai khổ; `v1-xac-nhan-png` cả 13 bước. Thẻ «Việc của tôi» của đơn cũ vì vậy kiểm bằng bước 3a của kịch bản mới.
- Chưa kiểm: iPhone thật; màn quét vé với đơn theo cách ghi sổ mới trên trình duyệt (câu do máy chủ chọn, có bài trong `npm test`; mã màn không đổi).

## Lượt sửa L4 (cùng ngày; người thi công ghi)

- «HAI LUONG TIEN (ADR-0284) OK (32 bước)», 390 và 1280, có `AXE_JS`. Bước mới: nháp soạn trước ngày bắt đầu; số nhờ thu hộ 0 mở lại không bị điền đè; ô và câu báo ngay dưới hình thức thanh toán, thấy không cần cuộn; lỗi dưới ô của form sửa hai số; hướng dẫn viên hết phải thu, thu một phần, danh sách Đơn hàng; số cần chuyển trên phiếu công nợ; đặt ngày xa hơn; quét vé còn phải thu và đã thu xong.
- Màn quét vé kiểm bằng ô số sê-ri, chưa thử camera.
