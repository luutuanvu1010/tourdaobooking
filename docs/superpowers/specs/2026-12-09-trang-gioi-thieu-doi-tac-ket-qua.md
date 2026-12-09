# Kết quả — Phần giới thiệu trên trang /dang-ky (2026-12-09)

> Mẫu `MAU-BAO-CAO-KET-QUA.md`. Đặc tả: `2026-12-09-trang-gioi-thieu-doi-tac.md` (chủ duyệt 9/12, hướng A). Kế hoạch: `docs/superpowers/plans/2026-12-09-trang-gioi-thieu-doi-tac.md`. Nhánh `claude/tour-dao-signup-redesign-bccac2` (đã nhập bản chính `a6101ca28`, bản 3.86). Hồ sơ có ngày: không sửa lại sau này.

## 1. Kết quả
Khi Nền tảng đang nhận đăng ký, bước nhập email của `/dang-ky` hiện phần giới thiệu: thanh đầu trang, dải mở đầu có ảnh và thẻ đăng ký, dải con số, bốn quyền lợi, sáu ưu điểm của Nền tảng, «Dành cho ai», ba bước, hỏi đáp, dải mời và chân trang. Nút «Gửi mã» nằm trong thẻ. Bước nhập mã, điền phiếu, đặt mã PIN và trang tạm ngừng nhận đăng ký giữ nguyên như bản 3.86. Không đổi dữ liệu, quyền, API máy chủ; không migration.

## 2. Xem tận mắt
Trang xem riêng tư của chủ dự án (ảnh trang thật cạnh mockup, hai khổ, chụp với bộ núm của bản chạy thật): https://claude.ai/artifact/M1BZw2gQnz4w9JtBDUAkBu . Ảnh không vào kho (ADR-0215 Đ3); chụp lại bằng kịch bản `docs/evidence/2026-12-09-trang-gioi-thieu/kich-ban/gioi-thieu-smoke.mjs` (biến `GIAO_DIEN_CSS` = tệp `/giao-dien.css` đã tải của bản chạy thật).

## 3. Máy đã kiểm
| Ví dụ «xong khi» của đặc tả | Cách kiểm | Kết quả |
|---|---|---|
| Điện thoại 390: ảnh, tiêu đề, thẻ có ô Email và «Gửi mã» trong thẻ; gửi mã thì sang bước mã, phần giới thiệu ẩn | kịch bản Chrome bước 390-A, 390-C; phím Enter ở bước 390-f | đạt |
| Máy tính 1280: bố cục hướng A, bốn con số, dòng đối tác lớn | kịch bản Chrome 1280-A; ảnh | đạt (tiêu đề 32px, xem mục 6) |
| Chân trang và nút «Gọi», «Nhắn Zalo» lấy từ `GET /api/company`; không đọc được thì ẩn | kịch bản Chrome (e) hai khổ, (a) chặn yêu cầu ở 390; bài `src/dang-ky-gioi-thieu.test.ts`, `src/shared/trang-gioi-thieu-noi-dung.test.ts` | đạt |
| «Dành cho ai» theo loại đang mở; tắt một loại thì thẻ biến mất; hỏi đáp liệt kê ô bắt buộc | kịch bản Chrome 1280-b (tắt `TAXI_DRIVER`: 4 → 3 thẻ) và bước A; bài kiểm hàm `theDanhChoAi`, `cauGiayTo` | đạt |
| Còn phiên đăng ký thì vào thẳng phiếu; tắt nhận đăng ký thì trang như cũ | kịch bản Chrome 1280-d, 390-D, 1280-D; kịch bản cũ `dang-ky-smoke.mjs` 18/18 | đạt (bước đặt PIN chỉ canh tĩnh, xem mục 4) |
| Đổi chủ đề Tĩnh ↔ Biển: nút trên dải tối vẫn nổi | kịch bản Chrome (c) hai khổ: chữ «Đăng ký ngay» / nền nút 17,7–17,9; nền nút / nền dải 13,9; chữ «Gọi» / nền dải 13,9; chữ «Gửi mã» / nền 9,5 (Tĩnh) và 5,4 (Biển); axe không lỗi nặng | đạt |
| `npm test`, typecheck, kịch bản cũ, người chấm giao diện | `npm test` 11.831 bài: 11.827 đạt, 0 đỏ, 4 để sau; `npm run typecheck` 0 lỗi; đo khung toàn bảng `do-khung-ci.mjs` 5.451 ô, 0 ô không đạt (trang `/dang-ky` đo ở trạng thái đóng); phép đo khung trên trạng thái giới thiệu (`chamO`) rỗng ở hai khổ | đạt |

Soát độc lập (chỉ đọc): mã và luật ĐẠT (không tệp luật, không bài kiểm có sẵn nào bị sửa, không trần nào bị nâng; ba số `demTepKieu` vẫn 1981 · 112 · 11); người chấm giao diện ĐẠT CÓ ĐIỀU KIỆN với tám điểm Nhỏ (bảy đã sửa, một không làm: liên kết «Chính sách riêng tư» ở chân trang); người tìm lỗi hành vi không dựng được lỗi mức Cao; người kiểm lại xác nhận 13/14 điểm sửa, điểm còn lại (tên thẻ thẳng hàng) đã sửa sau đó và có phép đo trong kịch bản.

## 4. Chưa kiểm
- Chưa thử trên iPhone thật và trên bản chạy thật (ô xác minh Cloudflare thật, loại đang mở và ô bắt buộc của dữ liệu thật, tốc độ tải ảnh qua mạng di động).
- Bước đặt PIN không chạy trong kịch bản mới: chỉ có bài tĩnh canh `vePhieu` gọi `tatGioiThieu()` và kịch bản cũ đi qua bước đó.
- «Đổi hotline ở Danh bạ thì trang thấy số mới» chưa thử trực tiếp; suy ra từ việc trang đọc `GET /api/company` mỗi lần mở (không đệm) và ca (e).
- Không chạy `npm run test:e2e` (việc này không chạm API, migration).
- Người chấm giao diện chưa chấm lại sau lượt sửa cuối; lượt đó do người kiểm độc lập đối chiếu ảnh và phép đo.

## 5. Phát hành
Cần triển khai; không migration. Mục nhật ký 3.87 đã thêm (bước A.0 đặt lại số nếu nhánh khác vào trước). Chủ dự án chạy, trong Terminal của máy Mac: `cd /Users/tuanbao/Documents/Projects/ctytnhhtourdao/tourdao-sales && npm run day-len -- claude/tour-dao-signup-redesign-bccac2` (gõ `c` thường), rồi `npm run trien-khai` ở cùng thư mục. Lệnh nhập không hỏi lý do đổi quy trình kiểm hay tệp luật (nhánh không chạm các tệp đó).

## 6. Điểm khác đặc tả (chủ bác được)
1. Không thêm khuôn thứ tám: ADR-0222 Đ2 chốt bảy khuôn; phần giới thiệu ghi vào sổ ngoại lệ `SO_NGOAI_LE` (ngày duyệt 9/12/2026, nguồn là lời duyệt đặc tả và ảnh mockup).
2. Tiêu đề lớn nhất 32px (`--fs-step-14`), mockup 48px: thang sáu cỡ chữ có máy canh; thêm cỡ là việc chủ quyết.
3. Tiêu đề «tour đảo Nha Trang» thay «tour biển đảo Nha Trang» (bảng chữ đã loại bắt chữ «đảo» ngoài các cụm được miễn).
4. Nút «Đăng ký ngay» trên dải tối là nút thường của bộ (nền trắng), không thêm màu theo chủ đề vào kho chủ đề.
5. Chưa ghi chữ nút mới vào bảng tham chiếu: hai tệp nguồn của bảng là tệp luật; các nút mới không phải nút chính nên máy không đòi dòng.
6. Sáu câu quảng cáo viết lại cho khớp tính năng của tài khoản Đối tác (kế hoạch mục 3); dải lỗi, dải báo nằm ngay trên thẻ đăng ký (không nằm trong thẻ); liên kết «Đăng nhập» ở thanh đầu là liên kết chữ; chân trang không có liên kết «Chính sách riêng tư» (chưa có trang công khai cho chính sách).
7. Hotline lấy từ hồ sơ công ty chủ: máy thử và bản chạy thật đang là 0845 256 256, khác số 0849 256 256 trên tourdao.vn — chờ chủ xem số nào đúng.
