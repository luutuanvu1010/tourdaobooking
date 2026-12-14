# Chạy thử bản sao trên Cloudflare

Trang này giúp nhóm đưa bản sao lên một **nơi chạy thử** trên Cloudflare, để mở được bằng điện thoại và cho người khác xem. Nơi chạy thử dùng cơ sở dữ liệu trống và tài khoản tự tạo; nó không dính gì tới bản chạy thật.

> **Chưa thử thật.** Các bước dưới đây soạn theo tài liệu của Cloudflare và theo cách bản chính dựng môi trường thử, nhưng chưa ai chạy trọn một lượt trên tài khoản thật. Gặp chỗ khác với mô tả thì dừng lại, sửa trang này trong nhánh của bạn và báo chủ dự án.

## Ba điều không được làm

1. **Không dùng tài khoản Cloudflare đang chạy bản thật.** Nơi chạy thử nằm ở một tài khoản Cloudflare riêng do chủ dự án lập cho việc thử.
2. Không điền mã tài khoản hay mã cơ sở dữ liệu của bản thật vào `wrangler.jsonc`.
3. Không nhập dữ liệu khách thật. Địa chỉ chạy thử là công khai: ai biết địa chỉ cũng mở được trang đăng nhập.

## Cần có trước

- Lời mời vào tài khoản Cloudflare **dùng để thử** (chủ dự án gửi). Đó phải là một tài khoản riêng, không phải tài khoản đang chạy bản thật ở `booking.tourdao.vn`. Bạn có thể đã được mời vào cả tài khoản của bản thật; bước 1 có cách phân biệt.
- Tài khoản đó đã đăng ký R2 (kho tệp). Cloudflare đòi đăng ký R2 trước khi dùng, kể cả khi chỉ dùng phần miễn phí; việc này do người quản lý tài khoản làm.
- Node 22, đã chạy `npm ci` trong kho.
- Riêng bước 8 (nối kho GitHub với Cloudflare): ứng dụng GitHub **Cloudflare Workers & Pages** đã được cài cho tổ chức và chỉ chọn kho này. Việc cài do chủ dự án làm, vì chỉ người quản trị tổ chức trên GitHub cài được.

## Nhánh `chay-thu`

Nhánh `main` của kho này chỉ đổi khi chủ dự án làm mới từ bản chính, nên các chỗ sửa `wrangler.jsonc` trong trang này không nằm ở `main`. Chúng nằm ở một nhánh riêng của nhóm tên `chay-thu`. Nhánh này không bao giờ về bản chính.

```bash
git fetch origin
git switch chay-thu                  # khi nhánh đã có trên kho
git switch -c chay-thu origin/main   # khi chưa ai tạo
```

Mọi lệnh ở các bước dưới chạy khi đang đứng ở `chay-thu`.

## Bước 1. Đăng nhập và ghim tài khoản

```bash
npx wrangler login
npx wrangler whoami
```

Lệnh thứ hai in tên tài khoản và mã tài khoản (Account ID). Kiểm đúng là tài khoản thử, rồi mở `wrangler.jsonc` và thay chữ `DIEN_MA_TAI_KHOAN_CLOUDFLARE_THU` ở dòng `account_id` bằng mã đó.

Dòng `account_id` là cái chốt của kho này: có nó, mọi lệnh `wrangler` chỉ ghi vào đúng tài khoản thử. Máy đang đăng nhập một tài khoản khác thì lệnh báo lỗi chứ không ghi nhầm chỗ. Đừng xoá dòng này.

Trước khi làm tiếp, kiểm chắc mã vừa điền không phải của tài khoản đang chạy bản thật:

```bash
npx wrangler deployments list --name tourdao-sales
```

Ở tài khoản thử, lệnh phải báo Worker này không tồn tại (mã 10007). Nếu lệnh in ra danh sách các lần triển khai thì bạn đang đứng ở tài khoản của bản chạy thật: trả dòng `account_id` về như cũ, dừng lại và báo chủ dự án. Lệnh này chỉ đọc, không đổi gì.

## Bước 2. Tạo cơ sở dữ liệu

```bash
npx wrangler d1 create tourdao-sales-db
```

Nếu wrangler hỏi có tự thêm vào tệp cấu hình không, trả lời **n**. Chép mã `database_id` nó in ra, rồi thay dãy số 0 ở dòng `database_id` trong `wrangler.jsonc` bằng mã đó.

> **Nếu lệnh báo tên này đã tồn tại thì DỪNG.** Tài khoản thử không bao giờ có sẵn cơ sở dữ liệu tên `tourdao-sales-db`. Thấy báo như vậy nghĩa là bạn đang đứng ở nhầm tài khoản: kiểm lại bước 1, đừng làm tiếp.

Mã tài khoản và mã cơ sở dữ liệu không phải bí mật. Lưu hai chỗ sửa này vào nhánh `chay-thu` và đẩy nhánh lên, để cả nhóm và bước tự triển khai dùng chung.

## Bước 3. Tạo sáu kho tệp

Chạy lần lượt. Wrangler hỏi sửa tệp cấu hình thì trả lời **n**, vì tên kho đã có sẵn trong `wrangler.jsonc`.

```bash
npx wrangler r2 bucket create tourdao-sales-ho-so
npx wrangler r2 bucket create tourdao-sales-ho-tro
npx wrangler r2 bucket create tourdao-sales-ve-dien-tu
npx wrangler r2 bucket create tourdao-sales-bien-lai
npx wrangler r2 bucket create tourdao-sales-anh-dich-vu
npx wrangler r2 bucket create tourdao-sales-anh-ban-giao
```

Cũng như ở bước 2: lệnh nào báo kho đã tồn tại thì dừng và kiểm lại tài khoản, vì tài khoản thử không có sẵn kho nào mang các tên này.

## Bước 4. Áp cấu trúc dữ liệu

```bash
npx wrangler d1 migrations apply tourdao-sales-db --remote
```

Lệnh liệt kê các tệp trong `migrations/` chưa áp rồi hỏi xác nhận. Lần đầu có vài trăm tệp nên mất một lúc.

## Bước 5. Triển khai lần đầu

```bash
npx wrangler deploy
```

Lệnh tự dựng giao diện rồi đưa lên, và in địa chỉ dạng `https://tourdao-sales-ban-sao.<tên miền con của tài khoản>.workers.dev`. Lúc này mọi API còn trả lỗi 500 vì chưa có khoá; làm tiếp bước 6.

## Bước 6. Đặt ba khoá bắt buộc

Mỗi lệnh tự sinh một chuỗi ngẫu nhiên và đặt thẳng lên Cloudflare, không hiện ra màn hình. Đừng dùng lại khoá ở máy mình.

```bash
openssl rand -base64 48 | tr -d '\n' | npx wrangler secret put SESSION_SECRET
openssl rand -base64 48 | tr -d '\n' | npx wrangler secret put LAN_GUI_SECRET
openssl rand -base64 32 | tr -d '\n' | npx wrangler secret put MFA_ENCRYPTION_KEY
```

Các khoá khác trong `.dev.vars.example` (chống máy tự đăng nhập, thông báo điện thoại, trợ lý) để trống được: tính năng tương ứng tự tắt.

## Bước 7. Tạo tài khoản đầu tiên

```bash
node scripts/create-staff.mjs "Quản trị thử" <số điện thoại 10 số> <PIN 6 số> SALES,ADMIN > staff.local.sql
npx wrangler d1 execute tourdao-sales-db --remote --file staff.local.sql
```

Tệp `staff.local.sql` không vào kho (đã có trong `.gitignore`); xoá nó sau khi chạy xong. Nếu lệnh thứ hai báo lỗi xác thực dù đã đăng nhập, hãy chạy từng câu trong tệp bằng `--command "<câu SQL>"` thay cho `--file`.

Mở địa chỉ ở bước 5 và đăng nhập bằng số điện thoại và PIN vừa tạo. Tài khoản nội bộ có 14 ngày trước khi phải bật bảo mật hai lớp; ở nơi chạy thử hãy dùng ứng dụng tạo mã, vì thư không gửi được.

## Bước 8 (tuỳ chọn). Nối kho GitHub với Cloudflare để tự triển khai

Nối xong thì mỗi lần có mã mới ở nhánh `chay-thu`, Cloudflare tự dựng và triển khai lên nơi chạy thử. Làm bước này sau bước 5, vì Worker phải có sẵn.

**Phần của chủ dự án, làm một lần trên GitHub.** Cài ứng dụng **Cloudflare Workers & Pages** cho tổ chức; ở mục chọn kho, chọn **Only select repositories** và chỉ chọn kho bản sao này.

**Phần của bạn, trong tài khoản Cloudflare thử.** Vào **Workers & Pages** → chọn `tourdao-sales-ban-sao` → **Settings** → **Builds** → **Connect**. Cloudflare hỏi quyền với tài khoản GitHub của bạn; đồng ý, chọn kho này rồi đặt:

| Ô | Giá trị |
|---|---|
| Git branch | `chay-thu` |
| Build command | để trống |
| Deploy command | `npx wrangler deploy` |
| API token | **Create new token** |

Ô Build command để trống được, vì lệnh `npx wrangler deploy` tự chạy lệnh dựng giao diện khai trong `wrangler.jsonc`. Sau lần dựng đầu, mở địa chỉ chạy thử và kiểm trang đăng nhập hiện đủ.

Ba điều cần nhớ:

- Tên Worker trên Cloudflare phải trùng dòng `name` trong `wrangler.jsonc` (`tourdao-sales-ban-sao`), nếu không bước dựng báo lỗi.
- Bước tự động **không áp migration**: khoá mà Cloudflare tự tạo cho việc dựng không có quyền với cơ sở dữ liệu. Trước khi đẩy vào `chay-thu` một thay đổi có migration mới, chạy lại lệnh ở bước 4.
- Không cần dựng cho các nhánh khác thì tắt **Enable Preview Builds** ở cùng trang.

Nếu bước nối hoặc bước dựng báo lỗi:

| Thấy gì | Làm gì |
|---|---|
| Không thấy kho này trong danh sách lúc bấm Connect | Ứng dụng GitHub chưa được cài cho kho này, hoặc tài khoản GitHub của bạn không chọn được. Nhờ chủ dự án cài, hoặc nhờ chủ dự án bấm Connect giúp |
| Lỗi mã 7003 | Dòng `account_id` trong `wrangler.jsonc` của nhánh đang dựng không phải của tài khoản Cloudflare này. Kiểm lại bước 1, và kiểm nhánh đã nối là `chay-thu` |
| Lỗi tên Worker không khớp | Xem điều thứ nhất ở trên |
| Lỗi xác thực lúc triển khai | Có thể khoá tự tạo thiếu quyền với cơ sở dữ liệu. Tạo một khoá riêng có thêm quyền sửa D1 rồi chọn khoá đó ở ô API token |
| Lỗi do khác phiên bản Node | Máy dựng của Cloudflare mặc định dùng Node 24. Thêm biến dựng `NODE_VERSION` với giá trị `22` |

## Đưa việc đang làm lên nơi chạy thử

- Gộp nhánh việc của bạn vào `chay-thu` rồi đẩy lên. Đã bật bước 8 thì Cloudflare tự triển khai; chưa bật thì chạy `npx wrangler deploy` khi đang đứng ở `chay-thu`.
- Mỗi lần `main` có bản mới, gộp `origin/main` vào `chay-thu`. Nếu lúc gộp bị vướng thì giữ phần của `main`: bản về từ bản chính là bản chuẩn, kể cả khi nó khác bản bạn đã đưa lên thử. Riêng các chỗ sửa `wrangler.jsonc` chỉ để chạy thử thì giữ phần của `chay-thu`.
- `chay-thu` là nơi thử chung và có thể chứa nhiều việc chưa được nhận. Đừng tách nhánh việc từ nó, và đừng mở yêu cầu nhập từ nó.

## Giới hạn nên biết

| Việc | Gói miễn phí của Cloudflare |
|---|---|
| Số yêu cầu | 100.000 mỗi ngày |
| Thời gian xử lý mỗi yêu cầu | 10 mili giây |
| Cơ sở dữ liệu D1 | 500 MB mỗi cơ sở dữ liệu |
| Kho tệp R2 | 10 GB |
| Dựng từ GitHub | 3.000 phút mỗi tháng; mỗi lần dựng tối đa 20 phút, mỗi lúc một lần dựng |

- Bước đăng nhập băm mã PIN khá nặng và có thể vượt mức 10 mili giây của gói miễn phí. Nếu đăng nhập báo lỗi vượt giới hạn xử lý (mã 1102) thì tài khoản thử cần gói Workers trả tiền. Chưa thử.
- Gửi thư (mã xác nhận, thư góp ý) cần một tên miền đã đăng ký gửi thư trong tài khoản. Tài khoản thử chưa có thì các tính năng gửi thư không chạy; phần còn lại không bị ảnh hưởng. Nếu lệnh triển khai báo lỗi ở mục `send_email`, xoá dòng đó trong `wrangler.jsonc` ở nhánh `chay-thu`.
- Đăng nhập bằng Face ID gắn với tên miền. Muốn thử thì sửa `PASSKEY_RP_ID` và `PASSKEY_ORIGIN` trong `wrangler.jsonc` thành địa chỉ chạy thử; để nguyên thì Face ID không dùng được ở nơi chạy thử.
- Trình duyệt Safari đời cũ có thể chặn Bảng tin ở địa chỉ chạy thử, vì `public/_headers` chỉ nêu tên miền của bản thật.

Các chỗ sửa `wrangler.jsonc` chỉ để chạy thử (mã tài khoản, mã cơ sở dữ liệu, hai biến Face ID, dòng `send_email`) chỉ nằm ở nhánh `chay-thu`. Đừng đưa chúng vào nhánh việc hay yêu cầu nhập.
