# Báo cáo kết quả — ADR-0259 «mọi tài khoản tự thêm email đăng nhập» (10/12/2026)

> Theo mẫu `docs/superpowers/specs/MAU-BAO-CAO-KET-QUA.md`. Hồ sơ có ngày; sổ thi công: `2026-12-10-email-dang-nhap-moi-tai-khoan-thi-cong-nhat-ky.md`.

## 1. Kết quả
Mọi tài khoản đang hoạt động giờ tự thêm hoặc đổi email đăng nhập ở trang «Tôi». Người dùng gõ email và PIN, nhận mã 6 số qua email, rồi nhập mã. Từ đó họ đăng nhập được bằng email hoặc bằng số như cũ. Lượt thử PIN vẫn chỉ 5 lần mỗi 15 phút cho mỗi tài khoản, dù gõ bằng số hay bằng email. Khi xoá dữ liệu cá nhân hay xoá tài khoản thì email đăng nhập được gỡ.

## 2. Xem tận mắt
Ảnh khổ 390 và 1280 (chỉ trên máy, không vào kho): `docs/evidence/2026-12-10-email-dang-nhap/anh/` (trang «Tôi»: chưa có, gửi mã, nhập mã, đã lưu, đổi), `bo-sung/anh/` (lỗi PIN sai, lỗi trùng 409), `xoa/anh/` (danh sách «Sẽ xoá»). Kịch bản: `docs/evidence/2026-12-10-email-dang-nhap/kich-ban/email-dang-nhap-smoke.mjs`.

## 3. Máy đã kiểm
| «Xong khi» (ADR) | Cách kiểm | Kết quả |
|---|---|---|
| 1 Thêm email, đăng nhập lại bằng email; bằng số vẫn được | e2e `email-dang-nhap` | đạt |
| 2 PIN sai ở bước gửi mã: không thư, tính lượt sai | bài route + e2e | đạt |
| 3 Mã gửi A, xác nhận kèm B: từ chối | bài auth + bài route | đạt |
| 4 Sai 5 lần, quá 10 phút, mã mới thay mã cũ, ba trần thư; không khoá đăng nhập hay lớp hai | `src/modules/auth/email-dang-nhap.test.ts` | đạt |
| 5 Email của người khác: gửi như thường, xác nhận 409, hai cột không đổi | bài route + e2e | đạt |
| 6 Mã việc này không qua xác nhận lớp hai, và ngược lại | bài auth + bài route | đạt |
| 7 Sai bằng email khoá cả bằng số; Mở khoá, đăng nhập đúng gỡ cả hai | `src/modules/auth/dang-nhap-email.test.ts`; thêm bài gỡ khoá ở đặt lại PIN, Face ID, đổi PIN | đạt |
| 8 Đổi email: thư báo tới email cũ; nhật ký không chứa địa chỉ; không bảng nào chứa mã hay địa chỉ thô | bài route có bộ gửi giả; `hang-du-lieu`, `nhat-ky-hang` | đạt |
| 9 Xoá dữ liệu cá nhân, xoá tài khoản: cột về rỗng, email dùng lại được | bài parties, bài Thùng rác tài khoản | đạt |
| 10 Bộ kiểm đủ: npm test, typecheck, build:web, e2e, đo khung | chủ 10/12 «không cần kiểm nữa, chạy luôn»: không chạy đủ bộ trên máy; bộ kiểm đủ chạy trên GitHub trong lệnh nhập | trên máy: typecheck 0 lỗi, build:web đạt, 660 bài rào và đếm sau khi gộp 3.90 đạt; e2e chỉ chạy kịch bản `email-dang-nhap` (5/5); đo khung chưa chạy |

Người kiểm độc lập (chỉ đọc, lần lưu `7b0bad89f`): **ĐẠT**, không có lỗ mức cao. Sáu phép sửa cố ý của kế hoạch đều bị bài kiểm chặn đúng chỗ. Ba điểm nhỏ người kiểm nêu đã sửa ở `ee61a8727`. Người chấm giao diện: không có lỗi chặn hay nặng; năm điểm nhỏ đã sửa cùng lần lưu đó.

Rào được nới, đúng ba rào chủ cho: hai route ở `cua_ghi`; trần gói trang Đơn hàng +52 byte (dưới mức 120); hai tên ở `NGOAI_VE`. Không có cạnh module mới.

## 4. Chưa kiểm
- Chưa thử trên iPhone thật. Màn Đăng nhập ở khổ 1280 chưa chụp được, vì các trang dùng chung kho cookie nên máy chụp bị chuyển sang Trang chủ.
- Chưa gửi thư thật (bài kiểm dùng bộ gửi giả; e2e gieo mã bằng SQL).
- Kiểu nút trên trang «Tôi» ở khổ 1280 vượt ngưỡng của máy đo; đọc mã cho thấy khối mới không thêm kiểu nút, nhưng chưa đo trước và sau bằng máy.
- Chính sách riêng tư đang đăng có nêu mục đích «email đăng nhập» cho mọi tài khoản chưa: việc pháp lý của chủ.
- Mọi chữ mới (tên khối, nút, câu báo, hai thư, nhãn nhật ký «Đặt email đăng nhập») đang chờ chủ chọn.

## 5. Phát hành
- Phiên bản 3.91, nhập ngay sau 3.90 theo lệnh chủ (vượt «Điểm đến» bản 2, bản đó đổi số khi gộp). Có migration `0229` (thêm bảng mã) và đổi bộ chống dò PIN, nên **cần triển khai, có bật bảo trì**.
- Lệnh nhập và lệnh triển khai do phiên điều phối «Đơn giản hóa quy trình đăng ký» đưa chủ.
- Sau triển khai không có bước tay bắt buộc. Không cần bí mật mới (dùng lại `SESSION_SECRET`).
