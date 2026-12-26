# Tiếp nhận dự án

Trang này dẫn người mới từ lúc nhận lời mời vào kho tới lúc gửi việc đầu tiên. Làm lần lượt; mỗi bước có một dấu hiệu để bạn tự biết mình đã làm đúng.

## 1. Bạn nhận được gì

Kho này chứa mã của Nền tảng đang chạy tại `booking.tourdao.vn`: máy chủ, giao diện, cấu trúc cơ sở dữ liệu, bài kiểm của sản phẩm và công cụ dựng, chạy thử. `main` là bản chép của bản chính tại lần làm mới gần nhất. Xem phiên bản của bản chép:

```bash
node scripts/in-phien-ban.mjs version
```

Hệ thống chạy thật do người phụ trách dự án phát hành từ bản chính; kho này không dùng để phát hành. Dựng nơi chạy thử riêng: [docs/TRIEN-KHAI-THU.md](docs/TRIEN-KHAI-THU.md).

Trong ghi chú của mã có những số hiệu quyết định (chữ «ADR» kèm một con số). Cần hiểu lý do của một đoạn mã thì hỏi người phụ trách dự án.

## 2. Chuẩn bị máy

- Tài khoản GitHub đã nhận lời mời vào kho. Bật xác minh hai bước cho tài khoản.
- Git, npm và **Node 22, từ bản 22.18 trở lên** (bản cũ hơn không chạy thẳng được tệp `.ts`). Kiểm bằng `node --version`.
- Các lệnh viết cho macOS và Linux; dùng Windows thì làm trong WSL.

## 3. Chạy Nền tảng trên máy

```bash
npm ci
cp .dev.vars.example .dev.vars
```

Mở `.dev.vars` và điền ba khoá bắt buộc, mỗi khoá một chuỗi ngẫu nhiên tự sinh:

```bash
openssl rand -base64 48 | tr -d '\n'   # chạy hai lần: SESSION_SECRET và LAN_GUI_SECRET (hai giá trị khác nhau)
openssl rand -base64 32 | tr -d '\n'   # MFA_ENCRYPTION_KEY
```

Tạo cơ sở dữ liệu thử (lệnh hỏi thì trả lời `y`; lần đầu mất khoảng một phút):

```bash
npm run db:migrate:local
```

Tạo tài khoản đầu tiên. Số điện thoại là số bịa, 10 chữ số, bắt đầu bằng 0. Mã PIN 6 chữ số; dãy dễ đoán bị từ chối.

```bash
node scripts/create-staff.mjs "Quản trị thử" <số điện thoại 10 số> <PIN 6 số> SALES,ADMIN > staff.local.sql
npx wrangler d1 execute tourdao-sales-db --local --file staff.local.sql
rm staff.local.sql
npm run dev
```

**Đạt khi:** mở `http://localhost:8787`, đăng nhập được, trang chủ chào «Quản trị thử». Hộp hỏi bật Face ID thì bấm **Để sau**. Cơ sở dữ liệu thử ban đầu trống; nhập dữ liệu bịa qua giao diện, bắt đầu từ mục **Dịch vụ & giá**.

## 4. Chạy bộ kiểm

```bash
npm run typecheck              # phải 0 lỗi
npm test                       # dòng cuối phải là «bộ kiểm thoát 0»
npm run test:e2e -- platform   # một kịch bản đầu-cuối; cần mạng
```

**Đạt khi:** cả ba xanh trước khi bạn sửa gì. Đỏ ngay từ đầu thì thường do máy: kiểm bản Node, tắt mọi `npm run dev` còn chạy. Danh sách kịch bản đầu-cuối ở `tests/e2e/danh-sach.mjs`.

## 5. Đọc mã theo thứ tự này

| Thứ tự | Đọc | Để biết |
|---|---|---|
| 1 | `README.md`, mục Cấu trúc thư mục | Cái gì nằm ở đâu |
| 2 | `src/index.ts` | Danh sách module, bộ định tuyến, việc chạy định kỳ |
| 3 | `src/shared/permissions.ts` | Ai được làm gì |
| 4 | `src/modules/orders/` | Một module trọn vẹn |
| 5 | `web/orders.ts`, `web/dom.ts` | Giao diện; hàm `h()` dựng mọi phần tử |
| 6 | `docs/DATA-DICTIONARY.md`, `migrations/` | Từng bảng, từng cột |
| 7 | `docs/BANG-THAM-CHIEU.md` | Tên gọi chuẩn và chữ trên từng nút |
| 8 | `tests/e2e/orders.mjs`, `tests/e2e/lib.mjs` | Cách viết kịch bản đầu-cuối |
| 9 | `src/architecture.test.ts` | Ranh giới giữa các module, do máy kiểm |

## 6. Việc đầu tiên

1. Tách nhánh: `git switch -c viec/<mô-tả-ngắn-không-dấu> main`.
2. Viết bài kiểm trước, sửa mã sau; chạy ba lệnh ở mục 4.
3. `git push -u origin <tên nhánh>`, mở yêu cầu nhập vào `main`, điền mẫu.
4. Chờ người phụ trách dự án xem; sửa theo nhận xét. Không ai bấm gộp ở kho này: việc được nhận đi vào bản chính, rồi về lại `main` ở lần làm mới. Yêu cầu nhập được đóng thì xoá nhánh.

Lấy bản mới của `main` về nhánh đang làm: `git fetch origin && git merge origin/main`, rồi `npm ci` và `npm run db:migrate:local`.

## 7. Những chỗ hay vấp

- `npm ci` có thể in cảnh báo bảo mật của công cụ chạy trên máy; chúng không nằm trong mã chạy thật. Nâng công cụ thì làm thành một yêu cầu nhập riêng.
- `public/js/` và `public/sw.js` do máy sinh. `npm run dev` tự dựng; chỉ cần dựng lại thì `npm run build:web`.
- Một `wrangler dev` cũ còn chạy làm bộ thử đầu-cuối báo «database is locked»: tắt hết rồi chạy lại.
- Chỉ chạy `npm run types` khi đổi `wrangler.jsonc`, và đọc chú thích `BANG_TIN_HAN_GIAY` trong `.dev.vars.example` trước.

## 8. Hỏi ai, báo gì

| Khi | Làm gì |
|---|---|
| Cần hiểu nghiệp vụ hoặc lý do thiết kế | Hỏi người phụ trách dự án |
| Nghi lộ khoá bí mật, thấy lỗ hổng | Làm theo [SECURITY.md](SECURITY.md) |
| Thấy hướng dẫn sai hoặc thiếu | Sửa trong nhánh của bạn và gửi yêu cầu nhập |
