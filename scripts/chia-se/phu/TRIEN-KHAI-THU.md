# Nơi chạy thử riêng

> **Không phát hành lên `booking.tourdao.vn` từ kho này.** Đó là hệ thống thật có khách thật, chỉ phát hành từ bản chính, do người phụ trách dự án làm. Phát hành từ đây có thể đè một bản cũ lên bản đang chạy, hoặc làm lệch cấu trúc cơ sở dữ liệu. Ai đang có quyền trong tài khoản Cloudflare của công ty cũng không chạy `wrangler deploy`, `rollback`, `secret` hay lệnh kèm `--remote` vào tài khoản đó.

`wrangler.jsonc` trong kho là cấu hình chạy thử: tên Worker khác, mã tài khoản và mã cơ sở dữ liệu để trống.

## Dựng nơi chạy thử

Muốn thử trên mạng mà không chạm dữ liệu thật: dùng một tài khoản Cloudflare khác, với `wrangler.jsonc` của kho (tên Worker `tourdao-sales-ban-sao`). Không bao giờ điền mã tài khoản hay mã cơ sở dữ liệu của hệ thống thật vào `wrangler.jsonc`; lệnh tạo nào báo tên đã tồn tại thì dừng, vì bạn đang ở nhầm tài khoản.

1. `npx wrangler login`, rồi điền mã tài khoản thử vào dòng `account_id` của `wrangler.jsonc` (xem bằng `npx wrangler whoami`).
2. `npx wrangler d1 create tourdao-sales-db`, chép mã vào dòng `database_id`. Nếu lệnh báo tên đã tồn tại thì bạn đang ở nhầm tài khoản: dừng lại.
3. Tạo sáu kho tệp: `npx wrangler r2 bucket create <tên>` cho từng tên: `tourdao-sales-ho-so`, `tourdao-sales-ho-tro`, `tourdao-sales-ve-dien-tu`, `tourdao-sales-bien-lai`, `tourdao-sales-anh-dich-vu`, `tourdao-sales-anh-ban-giao`.
4. `npx wrangler d1 migrations apply tourdao-sales-db --remote`, rồi `npx wrangler deploy`.
5. Đặt ba khoá bắt buộc, mỗi khoá một chuỗi ngẫu nhiên mới: `openssl rand -base64 48 | tr -d '\n' | npx wrangler secret put SESSION_SECRET` (tương tự cho `LAN_GUI_SECRET`; `MFA_ENCRYPTION_KEY` dùng `-base64 32`).

Các chỗ sửa `wrangler.jsonc` cho nơi chạy thử để ở một nhánh riêng, không đưa vào `main`. Gói miễn phí của Cloudflare có thể không đủ cho bước đăng nhập (lỗi 1102); khi đó tài khoản thử cần gói Workers trả tiền.
