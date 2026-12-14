# Tiếp nhận dự án

Trang này dẫn người mới từ lúc nhận lời mời vào kho tới lúc gửi việc đầu tiên. Làm lần lượt từ trên xuống. Mỗi bước có một dấu hiệu để bạn tự biết mình đã làm đúng.

## 1. Bạn nhận được gì

Kho này chứa **mã sản phẩm** của Nền tảng: máy chủ, giao diện, cấu trúc cơ sở dữ liệu và phần lớn bài kiểm. Kho là bản chép một chiều từ bản chính do chủ dự án giữ: nhánh `main` chỉ đổi khi chủ dự án làm mới từ bản chính. Xem kho đang theo phiên bản nào:

```bash
node scripts/in-phien-ban.mjs version
```

Những thứ sau **không có trong kho** và ở lại bản chính do chủ dự án giữ: tài liệu thiết kế và hồ sơ quyết định, công cụ phát hành, khoá bí mật, dữ liệu thật, và một phần bài kiểm. Từ đó có hai điều nên biết ngay:

- Trong ghi chú của mã có những số hiệu quyết định (chữ «ADR» kèm một con số) và tên tài liệu trỏ tới văn bản bạn không có. Cần hiểu lý do của một đoạn mã thì hỏi chủ dự án.
- Bộ kiểm ở đây xanh chưa có nghĩa là xong. Khi việc của bạn về bản chính, nó được chạy lại với bộ kiểm đủ, nhiều bài hơn ở đây.

Bạn làm mọi việc phát triển trên máy mình, với cơ sở dữ liệu thử của riêng bạn. Bạn không cần quyền nào ở bản chạy thật.

## 2. Chuẩn bị máy

- Tài khoản GitHub đã nhận lời mời vào kho này. Nên bật xác minh hai bước cho tài khoản.
- Git, npm và **Node 22, từ bản 22.18 trở lên**. Bản cũ hơn không chạy thẳng được tệp `.ts`, nên bài kiểm sẽ báo lỗi không hiểu đuôi tệp. Kiểm bằng `node --version`.
- Các lệnh trong kho viết cho macOS và Linux. Chưa ai chạy thử trên Windows; nếu dùng Windows, hãy làm trong WSL.

## 3. Chạy Nền tảng trên máy

Lấy kho về (địa chỉ ở nút **Code** trên trang kho), vào thư mục của kho rồi cài:

```bash
npm ci
cp .dev.vars.example .dev.vars
```

Mở `.dev.vars` và điền ba khoá bắt buộc. Mỗi khoá là một chuỗi ngẫu nhiên bạn tự sinh; tệp này chỉ nằm trên máy bạn.

```bash
openssl rand -base64 48 | tr -d '\n'   # chạy hai lần, dán vào SESSION_SECRET và LAN_GUI_SECRET (hai giá trị khác nhau)
openssl rand -base64 32 | tr -d '\n'   # dán vào MFA_ENCRYPTION_KEY
```

Tạo cơ sở dữ liệu thử. Lệnh hỏi xác nhận thì trả lời `y`; lần đầu mất khoảng một phút vì phải áp hơn hai trăm tệp cấu trúc.

```bash
npm run db:migrate:local
```

Tạo tài khoản đầu tiên. Số điện thoại là số bịa, đủ 10 chữ số và bắt đầu bằng số 0. Mã PIN gồm 6 chữ số; dãy dễ đoán (sáu số giống nhau, dãy tăng dần hoặc giảm dần) bị từ chối.

```bash
node scripts/create-staff.mjs "Quản trị thử" <số điện thoại 10 số> <PIN 6 số> SALES,ADMIN > staff.local.sql
npx wrangler d1 execute tourdao-sales-db --local --file staff.local.sql
rm staff.local.sql
```

Chạy và mở `http://localhost:8787`:

```bash
npm run dev
```

**Đạt khi:** bạn đăng nhập được bằng số điện thoại và mã PIN vừa tạo, và trang chủ chào đúng tên «Quản trị thử». Hộp hỏi bật Face ID thì bấm **Để sau**.

Cơ sở dữ liệu thử ban đầu trống: chưa có dịch vụ, khách hay xe. Bạn tự nhập dữ liệu bịa qua giao diện, bắt đầu từ mục **Dịch vụ & giá**. Không nhập số điện thoại, tên hay giấy tờ của khách thật.

## 4. Chạy bộ kiểm

```bash
npm run typecheck              # vài giây, phải 0 lỗi
npm test                       # toàn bộ bài kiểm; dòng cuối phải là «bộ kiểm thoát 0»
npm run test:e2e -- platform   # một kịch bản đầu-cuối; cần mạng
```

**Đạt khi:** cả ba lệnh xanh trên bản bạn vừa lấy về, trước khi bạn sửa gì. Nếu đỏ ngay từ đầu thì nguyên nhân thường ở máy: kiểm lại phiên bản Node, và tắt mọi cửa sổ `npm run dev` còn chạy trước khi chạy bộ thử đầu-cuối.

Tên các kịch bản đầu-cuối nằm ở `tests/e2e/danh-sach.mjs`. Chạy trọn bộ bằng `npm run test:e2e`, mất lâu hơn nhiều.

## 5. Đọc mã theo thứ tự này

| Thứ tự | Đọc | Để biết |
|---|---|---|
| 1 | `README.md`, mục Cấu trúc thư mục | Cái gì nằm ở đâu |
| 2 | `src/index.ts` | Danh sách module, bộ định tuyến, việc chạy định kỳ |
| 3 | `src/shared/permissions.ts` | Ai được làm gì: bảng quyền của toàn Nền tảng |
| 4 | `src/modules/orders/` | Một module trọn vẹn: `index.ts` là cửa công khai, bài kiểm nằm cạnh tệp mã |
| 5 | `web/orders.ts`, `web/order-form.ts`, `web/dom.ts` | Giao diện của module đó; hàm `h()` dùng để dựng mọi phần tử |
| 6 | `docs/DATA-DICTIONARY.md`, thư mục `migrations/` | Từng bảng, từng cột của cơ sở dữ liệu |
| 7 | `docs/BANG-THAM-CHIEU.md` | Tên gọi chuẩn của từng khái niệm và chữ trên từng nút |
| 8 | `tests/e2e/orders.mjs`, `tests/e2e/lib.mjs` | Cách viết một kịch bản đầu-cuối |
| 9 | `src/architecture.test.ts` | Ranh giới giữa các module, do máy kiểm |

## 6. Việc đầu tiên: đi trọn một vòng

1. Nhận một việc nhỏ từ chủ dự án.
2. Tách nhánh từ `main`: `git switch -c viec/<mô-tả-ngắn-không-dấu> main`.
3. Viết bài kiểm trước cho đỏ, sửa mã cho xanh.
4. Chạy ba lệnh ở mục 4.
5. Đẩy nhánh lên GitHub (`git push -u origin <tên nhánh>`), mở yêu cầu nhập (pull request) vào `main` và điền mẫu có sẵn.
6. Báo chủ dự án.

Sau đó là phần của chủ dự án: đưa việc về bản chính và chạy bộ kiểm đủ ở đó. Kết quả được báo ngay trong yêu cầu nhập: cần sửa gì, hoặc đã nhận. Việc đã nhận lên bản chạy thật ở lần phát hành kế tiếp, và về lại `main` của kho này ở lần làm mới kế tiếp. Khi thấy việc của mình đã có trong `main`, bạn đóng yêu cầu nhập.

**Không ai bấm nút gộp ở kho này**, kể cả với việc của mình. Yêu cầu nhập ở đây là nơi đề xuất và trao đổi; `main` chỉ đổi khi chủ dự án làm mới từ bản chính.

Trong lúc chờ, cứ làm việc kế tiếp trên một nhánh mới tách từ `main`. Nếu việc kế tiếp phải dựa vào việc đang chờ thì báo chủ dự án, để việc đang chờ được xem trước.

Khi chủ dự án báo có bản mới, lấy `main` về nhánh đang làm; lệnh ở [README](README.md), mục Nhận bản mới từ bản chính. Nếu lúc gộp bị vướng: chỗ không thuộc việc của bạn thì giữ phần của `main`; chỗ thuộc việc của bạn mà không chắc thì dừng lại và hỏi chủ dự án.

Chi tiết về nhánh, lời ghi lần lưu, luật viết mã và migration: [CONTRIBUTING.md](CONTRIBUTING.md).

## 7. Những chỗ hay vấp

- `npm ci` có thể in cảnh báo bảo mật của công cụ chạy thử trên máy. Các công cụ đó không nằm trong mã chạy thật. Đừng chạy `npm audit fix`: việc nâng công cụ làm ở bản chính, rồi về đây ở lần làm mới.
- `public/js/` và `public/sw.js` do máy sinh, không nằm trong kho. `npm run dev` tự dựng; còn nếu chỉ cần dựng lại thì chạy `npm run build:web`.
- Bộ thử đầu-cuối tự mở máy chủ riêng trên cơ sở dữ liệu tạm. Một `wrangler dev` cũ còn chạy sót hay làm nó báo «database is locked»: tắt hết rồi chạy lại.
- Số phiên bản và nhật ký thay đổi nằm ở `src/shared/changelog.ts`. Đừng sửa tệp này: chủ dự án ghi khi phát hành.
- Thêm migration thì xin số tệp trước, vì bản chính cũng đang thêm.
- Chỉ chạy `npm run types` khi bạn đổi `wrangler.jsonc`, và đọc chú thích về `BANG_TIN_HAN_GIAY` trong `.dev.vars.example` trước khi chạy.
- Chữ trên giao diện viết tiếng Việt có dấu, tra tên gọi ở `docs/BANG-THAM-CHIEU.md`. Hệ thống được gọi là «Nền tảng».

## 8. Chạy thử trên mạng

Muốn mở bản của nhóm bằng điện thoại hay cho người khác xem thì cần một nơi chạy thử trên Cloudflare, ở một tài khoản riêng do chủ dự án lập. Các bước ở [docs/TRIEN-KHAI-THU.md](docs/TRIEN-KHAI-THU.md). Chưa nhận được lời mời vào tài khoản thử thì chưa làm phần này; mọi việc ở các mục trên không cần tới nó.

## 9. Hỏi ai, báo gì

| Khi | Làm gì |
|---|---|
| Cần hiểu nghiệp vụ, lý do thiết kế, hoặc xin số migration | Hỏi chủ dự án |
| Nghi lộ khoá bí mật, thấy lỗ hổng | Làm theo [SECURITY.md](SECURITY.md) |
| Thấy một bước trong các trang hướng dẫn sai hoặc thiếu | Sửa ngay trong nhánh của bạn và gửi yêu cầu nhập |
