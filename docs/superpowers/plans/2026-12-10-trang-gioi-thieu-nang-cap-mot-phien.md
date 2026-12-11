# Kế hoạch gọn: nâng cấp trang giới thiệu và dọn việc treo trong một phiên (2026-12-10)

> Chủ 10/12, nguyên văn: «soạn kế hoạch nhanh gọn, trọng tâm để làm những việc còn treo chỉ trong 1 phiên, không cần kiểm quán nhiều, tập trung vào việc nâng cấp landingpage theo ý đã nói».
> «Ý đã nói» là hướng 2: Quản trị tự sửa chữ và con số của trang giới thiệu trong Nền tảng. Đặc tả của hướng 2 là `docs/superpowers/specs/2026-12-10-tu-sua-chu-trang-gioi-thieu.md`.

## Bước 0 — một câu duyệt của chủ (bắt buộc, vì có bảng mới và quyền)
Đặc tả còn ba câu hỏi. Kế hoạch đi theo khuyến nghị cho cả ba:
1. Chỉ **Quản trị hệ thống** được sửa. Dùng lại quyền đang mở công tắc «Nhận đăng ký mới».
2. Bảng chữ đã loại **không áp** cho chữ quảng cáo. Máy chỉ kiểm độ dài, ô trống, số điện thoại và email.
3. Tên khối là **«Nội dung trang giới thiệu»**.

Chủ gõ: *«Duyệt hướng 2 theo ba khuyến nghị; cho nới rào ghi cài đặt đăng ký thêm một đường lưu; cho phép xây trên HC-5.19.»* Phiên thi công ghi câu này thành một ADR ngắn (số kế tiếp, hôm nay là 0260) rồi mới viết mã.

## Bước 1 — chữ và con số tự sửa được (trọng tâm)
- Migration thêm bảng chỉ thêm dòng của module `dang-ky`, theo khuôn `dk_policy`, gồm 14 cột có kiểu và có trần độ dài. Gieo dòng đầu bằng đúng chữ đang chạy.
- `GET /api/dang-ky/cau-hinh` trả kèm nội dung, đọc riêng. Đọc lỗi thì trang ẩn phần giới thiệu, đăng ký vẫn chạy.
- Thêm route lưu (quyền `registration.policy.write`). Máy chủ kiểm trần độ dài, ô trống, số điện thoại và email; có khoá «có người vừa sửa»; nhật ký chỉ ghi tên các ô đã đổi.
- Thêm khối «Nội dung trang giới thiệu» trên màn «Phiếu đăng ký đối tác».
- `web/dang-ky-gioi-thieu.ts` đọc 14 ô từ máy chủ thay cho `GIOI_THIEU`. Phần còn lại của trang giữ nguyên trong mã.

## Bước 2 — sửa nhỏ giao diện trang giới thiệu (do người chấm nêu)
- Khổ 390: rút gọn khoảng trên của phần đầu trang để ô email lọt vào màn đầu.
- Thẻ «Bạn đăng ký cho công ty» dùng cùng khoảng cách và màu chữ phụ như các thẻ vai.
- Bỏ một chỗ lặp «Đối tác toàn quốc của Vinpearl, Sun Group». Sau bước 1, chủ tự bỏ được điểm nổi thứ ba; trong mã chỉ cần giữ dải đối tác lớn.

## Bước 3 — việc treo không cần viết mã (chủ tự làm trên Nền tảng, phiên chỉ nhắc)
- Tên vai «Hướng dẫn viên - Tour Guide»: đổi tên ở chỗ cài loại đối tác.
- Số hotline: chọn một số rồi sửa ở hồ sơ công ty (Danh bạ). Số hỗ trợ ở màn Đăng nhập lấy từ nguồn nào thì phiên kiểm rồi báo chủ.
- Thử ô «Xác minh bạn là con người» trên iPhone thật.
- Xem chính sách riêng tư có nhắc tới «email đăng nhập».
- Chọn tên cho các nút và câu chữ mới của 3.89 và 3.91 trong bảng tham chiếu.

## Kiểm (tối thiểu, theo luật)
- Viết bài kiểm cho luật mới: trần độ dài, chặn số điện thoại và email, khoá «có người vừa sửa», ẩn phần giới thiệu khi đọc lỗi.
- Chạy đủ bộ kiểm **một lần** ở cuối, gồm `npm test`, typecheck, e2e và do-khung.
- **Một** người kiểm độc lập đọc lại một lượt. Luật dự án bắt buộc bước này vì việc có bảng mới. Không có người soát từng bước.
- Chụp trang ở khổ 390 và 1280 cho chủ xem trước khi nhập.

## Phát hành
Một lần nhập, một lần triển khai. Phiên điều phối xếp lượt sau bản «Điểm đến» (3.92). Không cần bật bảo trì, vì chỉ thêm bảng và không đổi dữ liệu cũ.
