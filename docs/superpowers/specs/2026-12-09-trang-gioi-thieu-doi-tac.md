# Trang giới thiệu đối tác trên /dang-ky (đặc tả ngắn, 2026-12-09)

> Mẫu `MAU-DAC-TA-NGAN.md`. Mockup chủ đã chọn (hướng A): trang xem riêng tư https://claude.ai/artifact/M1BZw2gQnz4w9JtBDUAkBu ; mã mockup `docs/superpowers/specs/2026-12-09-trang-gioi-thieu-doi-tac/mockup.html` (ảnh chỉ ở máy, ADR-0215 Đ3). Lời chủ 9/12, nguyên văn: «ok hướng A, với tinh thần là giữ những giá trị đang thiết lập, chỉ đổi duy nhất "Hàng trăm" thành + 300 đối tác doanh nghiệp và không ngừng tăng».

## 1. Việc gì, cho ai, vì sao
Trang `/dang-ky` hôm nay chỉ có một ô email. Việc này thêm phần giới thiệu phía trên bước nhập email để hướng dẫn viên, cộng tác viên, lễ tân, tài xế và công ty lữ hành thấy được lợi ích làm đối tác (chiết khấu, hỗ trợ, ưu việt của Nền tảng) rồi đăng ký ngay trong thẻ ở đầu trang. Các bước sau email (mã, phiếu, duyệt, đặt PIN) giữ nguyên.

## 2. Xong khi
- Người lạ mở `/dang-ky` trên điện thoại khổ 390: thấy ảnh thuyền buồm, tiêu đề «Bán vé, tour biển đảo Nha Trang. Nhận chiết khấu đến 10%.», thẻ «Đăng ký làm đối tác» có ô Email và nút «Gửi mã» nằm TRONG thẻ (không dính đáy màn). Nhập email, bấm «Gửi mã» ⇒ sang bước nhập mã như hôm nay và phần giới thiệu ẩn đi.
- Máy tính khổ 1280: bố cục đúng ảnh hướng A. Dải con số: «2022», «150+ tỷ», «Đến 10%», «300+ — Đối tác doanh nghiệp và không ngừng tăng»; dòng «Đối tác toàn quốc của Vinpearl, Sun Group» (chữ, không logo).
- Chân trang hiện tên pháp lý, mã số thuế, địa chỉ, hotline đọc từ `GET /api/company`; nút «Gọi …» và «Nhắn Zalo» dùng đúng hotline đó. Đổi hotline ở hồ sơ công ty chủ trong Danh bạ ⇒ tải lại trang thấy số mới. Không đọc được ⇒ ẩn nút gọi và Zalo, trang vẫn đăng ký được.
- Mục «Ai có thể trở thành đối tác?» hiện đúng các loại đang mở ở cài đặt đăng ký (`/api/dang-ky/cau-hinh`, `loaiMo`): Quản trị hệ thống tắt «Tài xế taxi» ⇒ tải lại, thẻ đó biến mất. Loại thuộc phần tổ chức (Công ty lữ hành) hiện ở thẻ rộng. Hỏi đáp «Tôi cần chuẩn bị giấy tờ gì?» liệt kê đúng các ô đang bắt buộc.
- Người còn phiên đăng ký tải lại `/dang-ky` ⇒ vào thẳng phiếu, không thấy phần giới thiệu; bước đặt PIN cũng vậy. Công tắc «Nhận đăng ký mới» tắt ⇒ trang trở về đúng như hôm nay.
- Đổi chủ đề ở màn Giao diện (Tĩnh ↔ Biển) ⇒ trang đổi màu theo; nút trên dải nền tối vẫn nổi ở cả hai chủ đề.
- `npm test` xanh, `npm run typecheck` 0 lỗi; kịch bản Chrome của trang đăng ký chạy lại đạt; người chấm giao diện không còn lỗi mức Nặng ở khổ 390 và 1280.

## 3. Không làm lần này
Màn cho văn phòng tự sửa chữ quảng cáo; cho Google tìm thấy trang (giữ `noindex`); bản tiếng Anh; logo Vinpearl, Sun Group; thanh «Đăng ký ngay» dính đáy trên điện thoại; mọi bước sau email; cập nhật tệp Figma (đi theo BACKLOG 84).

## 4. Loại việc
- [x] Việc nhỏ về giao diện: không đổi dữ liệu, quyền, tiền, không migration. Có mở rộng hệ thống thiết kế (mục 6) nên chủ duyệt bằng ảnh như các khuôn trang trước; người chấm giao diện kiểm trước khi đưa ảnh.
- Cần ADR không: không (đảo ngược được bằng một lần phát hành).

## 5. Câu hỏi cho chủ
Không còn câu hỏi.

## 6. Điều AI tự quyết (chủ bác được)
- **Khớp hệ thống thiết kế:** thêm khuôn trang thứ tám «Giới thiệu» vào `KHUON` (`src/shared/khung-goc.ts`); sáu khối dùng chung (đầu trang có ảnh, dải con số, lưới thẻ, ba bước, hỏi đáp, dải mời) vào lớp «Thành phần chung v2», chỉ dùng thông số; hai cỡ chữ tiêu đề lớn (32px điện thoại, 48px máy tính) vào nhóm «Riêng của Tour Đảo Booking»; màu chỉ lấy từ kho chủ đề, thêm một màu «nút trên nền tối» theo từng chủ đề (Biển: san hô; Tĩnh: nền trắng chữ xanh đậm).
- **Một nguồn cho nội dung:** chữ và con số quảng cáo gom vào một tệp thuần `src/shared/trang-gioi-thieu-noi-dung.ts` (đổi chữ = nhắn AI sửa một chỗ); thông tin công ty lấy từ hồ sơ công ty chủ; loại đối tác, ô bắt buộc lấy từ cài đặt đăng ký. Chữ nút mới («Đăng ký ngay», «Đăng ký cho công ty», «Gọi …», «Nhắn Zalo») vào `docs/BANG-THAM-CHIEU.md` ở trạng thái chờ chọn.
- **Giữ nguyên chữ như mockup**, kể cả «chiết khấu cao nhất thị trường» (chủ đã nghe lưu ý về Luật Quảng cáo và chọn giữ); «vé Sun» ghi «Sun World»; «300+» viết cùng kiểu «150+ tỷ».
- **Thẻ đăng ký:** tiêu đề «Đăng ký làm đối tác» (chữ tiêu đề trang hôm nay chuyển vào thẻ), câu giải thích và «* là ô bắt buộc» dùng lại chữ đang có (`CHU_DANG_KY.giaiThichEmail`, `CAU_O_BAT_BUOC`); khối không lặp tiêu đề «Bắt đầu bằng email» khi phần giới thiệu đang hiện. Dải lỗi, dải báo nằm trong thẻ.
- **Ảnh:** chép bốn ảnh từ tourdao.vn vào Nền tảng (trang chỉ được tải ảnh cùng tên miền), nén mỗi ảnh không quá 250 KB, không nạp sẵn vào bộ nhớ đệm của nhân viên.
