# Triển khai và vận hành

Trang này nói cách phát hành lên `booking.tourdao.vn`, cách giữ an toàn cơ sở dữ liệu và kho tệp, và cách dựng một nơi chạy thử riêng. Đây là hệ thống thật có khách thật: làm đúng thứ tự, mỗi lần một người.

## Hệ thống chạy thật

| Thành phần | Tên trên Cloudflare | Dùng để |
|---|---|---|
| Worker | `tourdao-sales` | Máy chủ và giao diện |
| Tên miền | `booking.tourdao.vn` | Địa chỉ người dùng mở |
| Cơ sở dữ liệu D1 | `tourdao-sales-db` | Toàn bộ dữ liệu nghiệp vụ |
| Kho tệp R2 | `tourdao-sales-ho-so`, `-ho-tro`, `-ve-dien-tu`, `-bien-lai`, `-anh-dich-vu`, `-anh-ban-giao` | Giấy tờ, tệp góp ý, vé, biên lai, ảnh dịch vụ, ảnh bàn giao |
| Durable Object | `BangTin` | Bảng tin cập nhật tức thời |
| Lịch chạy | 15 phút một lần | Việc định kỳ |

Khoá bí mật (`SESSION_SECRET`, `LAN_GUI_SECRET`, `MFA_ENCRYPTION_KEY`, `TURNSTILE_SECRET_KEY`, `VAPID_PRIVATE_KEY`, `OPENAI_API_KEY`) nằm trên Worker; xem danh sách ở Worker → Settings → Variables and Secrets. Không ai cần biết giá trị. Đổi `SESSION_SECRET` là mọi người bị đăng xuất.

Quyền cần có: vai **Administrator** trong tài khoản Cloudflare của công ty (sửa Worker, D1, R2).

## Chuẩn bị một lần: tệp cấu hình thật

`wrangler.jsonc` trong kho là cấu hình **chạy thử**: tên Worker khác, mã tài khoản và mã cơ sở dữ liệu để trống. Mọi lệnh với hệ thống thật dùng một tệp riêng `wrangler.production.jsonc`: chép từ `wrangler.jsonc` rồi đổi đúng bốn chỗ.

| Chỗ | Giá trị |
|---|---|
| `name` | `tourdao-sales` |
| `account_id` | Mã tài khoản công ty, xem bằng `npx wrangler whoami` |
| `database_id` | Mã của `tourdao-sales-db`, xem bằng `npx wrangler d1 list` |
| thêm `routes` | `[{ "pattern": "booking.tourdao.vn", "custom_domain": true }]` |

**Đổi đủ bốn chỗ.** Điền mã thật mà quên đổi `name` thì Cloudflare tạo một Worker thứ hai dùng chung dữ liệu thật. Kiểm trước khi dùng: lệnh dưới phải in lịch sử các lần triển khai cũ của `tourdao-sales`.

```bash
npx wrangler deployments list --config wrangler.production.jsonc
```

Tên Worker, tên cơ sở dữ liệu, tên kho tệp và các mã đó không phải bí mật; lưu `wrangler.production.jsonc` vào kho để cả nhóm dùng chung.

## Mỗi lần phát hành

Chỉ phát hành từ `main` của kho này, sau khi `npm run typecheck`, `npm test` và `npm run test:e2e` đều xanh.

1. Thêm một mục lên đầu `src/shared/changelog.ts`, số phiên bản tăng 1, viết lời thường cho nhân viên.
2. Lấy bản sao lưu và mốc khôi phục, **ghi lại mốc**:

```bash
npx wrangler d1 export tourdao-sales-db --remote --output sao-luu-<ngày>.local.sql --config wrangler.production.jsonc
npx wrangler d1 time-travel info tourdao-sales-db --config wrangler.production.jsonc
```

3. Có tệp mới trong `migrations/` thì áp. Áp lên dữ liệu thật thì không lùi từng tệp được; chỉ lùi được cả cơ sở dữ liệu về mốc ở bước 2.

```bash
npx wrangler d1 migrations apply tourdao-sales-db --remote --config wrangler.production.jsonc
```

4. Đưa mã lên: `npx wrangler deploy --config wrangler.production.jsonc`.
5. Kiểm: mở `booking.tourdao.vn`, đăng nhập, chân trang đúng số phiên bản mới; xem nhật ký trực tiếp bằng `npx wrangler tail --config wrangler.production.jsonc`.

## Khi hỏng

- Mã lỗi: `npx wrangler rollback --config wrangler.production.jsonc` đưa bản trước trở lại.
- Dữ liệu hỏng sau khi áp migration: `npx wrangler d1 time-travel restore tourdao-sales-db --bookmark=<mốc đã ghi> --config wrangler.production.jsonc`. Mọi thay đổi sau mốc đó mất, nên báo người phụ trách trước khi làm.

## Cơ sở dữ liệu và kho tệp

- Xem dữ liệu ở trang Cloudflare → D1, hoặc bằng `npx wrangler d1 execute tourdao-sales-db --remote --command "SELECT …" --config wrangler.production.jsonc`. Chỉ dùng câu đọc.
- Không sửa, xoá dữ liệu bằng tay. Thay đổi dữ liệu đi qua Nền tảng (có nhật ký) hoặc qua một tệp migration đã duyệt.
- Kiểm dữ liệu (chỉ đọc): `node scripts/audit-invariants.mjs --db remote`. Lệnh đọc `wrangler.jsonc`, nên chạy từ một bản lấy về riêng mà `wrangler.jsonc` là cấu hình thật.
- Sao lưu ít nhất mỗi tuần (lệnh ở bước 2). Tệp sao lưu và tệp trong R2 chứa dữ liệu cá nhân của khách: không đưa vào kho, không gửi qua chat, không tải về máy cá nhân khi không cần.

## Nơi chạy thử riêng (tuỳ chọn)

Muốn thử trên mạng mà không chạm dữ liệu thật: dùng một tài khoản Cloudflare khác, với `wrangler.jsonc` của kho (tên Worker `tourdao-sales-ban-sao`). Không bao giờ điền mã tài khoản hay mã cơ sở dữ liệu của hệ thống thật vào `wrangler.jsonc`; lệnh tạo nào báo tên đã tồn tại thì dừng, vì bạn đang ở nhầm tài khoản.

1. `npx wrangler login`, rồi điền mã tài khoản thử vào dòng `account_id` của `wrangler.jsonc` (xem bằng `npx wrangler whoami`).
2. `npx wrangler d1 create tourdao-sales-db`, chép mã vào dòng `database_id`. Nếu lệnh báo tên đã tồn tại thì bạn đang ở nhầm tài khoản: dừng lại.
3. Tạo sáu kho tệp: `npx wrangler r2 bucket create <tên>` cho từng tên trong bảng trên.
4. `npx wrangler d1 migrations apply tourdao-sales-db --remote`, rồi `npx wrangler deploy`.
5. Đặt ba khoá bắt buộc, mỗi khoá một chuỗi ngẫu nhiên mới: `openssl rand -base64 48 | tr -d '\n' | npx wrangler secret put SESSION_SECRET` (tương tự cho `LAN_GUI_SECRET`; `MFA_ENCRYPTION_KEY` dùng `-base64 32`).

Các chỗ sửa `wrangler.jsonc` cho nơi chạy thử để ở một nhánh riêng, không đưa vào `main`. Gói miễn phí của Cloudflare có thể không đủ cho bước đăng nhập (lỗi 1102); khi đó tài khoản thử cần gói Workers trả tiền.
