# Tour Đảo Booking — bản sao làm việc nhóm

Mã nguồn của **Nền tảng đặt dịch vụ nội bộ** Công ty TNHH Tour Đảo (Nha Trang). Nhân viên dùng Nền tảng để lập và xác nhận đơn dịch vụ tour, điều phối xe đưa đón, theo dõi thu chi và công nợ; đối tác đặt dịch vụ qua tài khoản riêng.

Kho này là **bản sao để làm việc nhóm**. Bản chính do chủ dự án giữ ở một kho khác. Việc bạn làm ở đây được chủ dự án xem và kiểm, rồi mới được đưa vào bản chính và bản chạy thật.

> **Phạm vi sử dụng.** Mã thuộc Công ty TNHH Tour Đảo và là tài liệu nội bộ: không sao chép, không chuyển ra ngoài công ty. Chi tiết ở [LICENSE](LICENSE).

**Mới nhận dự án?** Bắt đầu ở [TIEP-NHAN.md](TIEP-NHAN.md): trang đó dẫn bạn từ lúc nhận lời mời tới lúc gửi việc đầu tiên, kèm cách tự kiểm ở từng bước.

## Mục lục

- [Công nghệ](#công-nghệ)
- [Bắt đầu nhanh](#bắt-đầu-nhanh)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Kiểm trước khi gửi việc](#kiểm-trước-khi-gửi-việc)
- [Quy trình làm việc](#quy-trình-làm-việc)
- [Nhận bản mới từ bản chính](#nhận-bản-mới-từ-bản-chính)
- [Chạy thử trên Cloudflare](#chạy-thử-trên-cloudflare)
- [Bảo mật](#bảo-mật)

## Công nghệ

| Phần | Dùng gì |
|---|---|
| Máy chủ | Cloudflare Workers, TypeScript, không có thư viện lúc chạy |
| Dữ liệu | Cloudflare D1 (SQLite); tệp đính kèm ở R2; Bảng tin dùng Durable Objects |
| Giao diện | TypeScript thuần, không React; đóng gói bằng esbuild; cài được lên điện thoại |
| Kiểm thử | `node --test` chạy thẳng tệp `.ts` trên Node 22; bộ thử đầu-cuối chạy trên cơ sở dữ liệu tạm |

## Bắt đầu nhanh

Cần **Node 22** (từ bản 22.18) và npm.

```bash
cp .dev.vars.example .dev.vars   # điền các khoá theo chú thích trong tệp; tệp này không vào kho
npm ci
npm run db:migrate:local         # tạo cơ sở dữ liệu thử trên máy
npm run dev                      # chạy ở http://localhost:8787, tự dựng web/ thành public/js/
```

Cách điền khoá, tạo tài khoản đầu tiên và tự kiểm từng bước: xem [TIEP-NHAN.md](TIEP-NHAN.md), mục 3. Máy của bạn dùng cơ sở dữ liệu thử riêng, không chạm dữ liệu thật.

## Cấu trúc thư mục

| Đường dẫn | Chứa gì |
|---|---|
| `src/index.ts` | Gốc lắp ráp của máy chủ: danh sách module, bộ định tuyến, việc chạy định kỳ |
| `src/modules/<tên>/` | Mỗi module một vùng nghiệp vụ (đơn hàng, danh mục, hồ sơ, công nợ, điều phối xe…). `index.ts` là cửa công khai của module |
| `src/shared/` | Luật thuần dùng chung cho máy chủ và giao diện |
| `web/` | Mã giao diện; lệnh dựng xuất ra `public/js/` |
| `public/` | Tệp tĩnh: HTML, CSS, ảnh, phông chữ. `public/js/` và `public/sw.js` do máy sinh, không nằm trong kho |
| `migrations/` | Cấu trúc cơ sở dữ liệu, mỗi thay đổi một tệp, chỉ thêm không sửa |
| `tests/e2e/` | Bộ thử đầu-cuối: gọi API thật trên cơ sở dữ liệu tạm |
| `tests/audit/` | Khung thử và dữ liệu gieo dùng chung của các bài kiểm |
| `golden/` | Các ca tính tiền mẫu |
| `scripts/` | Công cụ dựng, kiểm, tạo tài khoản |
| `docs/` | Từ điển dữ liệu, bảng tham chiếu chữ giao diện, hướng dẫn chạy thử trên Cloudflare |

## Kiểm trước khi gửi việc

```bash
npm run typecheck   # phải 0 lỗi
npm test            # toàn bộ bài kiểm, khoảng mười phút
npm run test:e2e    # bộ thử đầu-cuối; cần mạng
```

Chạy một tệp: `node --test src/shared/service-form.test.ts`. Chạy một kịch bản đầu-cuối: `npm run test:e2e -- <tên>`, ví dụ `npm run test:e2e -- orders`.

Kho này không có máy kiểm tự động trên GitHub, nên ba lệnh trên là lớp kiểm của chính bạn. Khi việc về bản chính, nó được kiểm lại đủ bộ.

## Quy trình làm việc

1. Nhận việc từ chủ dự án. Mỗi việc một nhánh riêng, tách từ `main`.
2. Viết bài kiểm trước, sửa mã sau; tự chạy ba lệnh kiểm ở trên.
3. Mở yêu cầu nhập (pull request) vào `main` của kho này và điền mẫu có sẵn.
4. Báo chủ dự án. Chủ dự án đưa việc về bản chính, chạy bộ kiểm đủ ở đó, rồi báo kết quả ngay trong yêu cầu nhập.
5. Việc đã nhận về lại `main` ở lần làm mới kế tiếp; khi đó bạn đóng yêu cầu nhập của mình. Không ai bấm nút gộp ở kho này.

Luật viết mã, cách đặt tên nhánh và lời ghi lần lưu: xem [CONTRIBUTING.md](CONTRIBUTING.md).

## Nhận bản mới từ bản chính

Bản sao không tự cập nhật theo bản chính. Kho có hai nhánh dài hạn:

| Nhánh | Dùng để |
|---|---|
| `main` | Nhánh mặc định: nơi tách nhánh việc và nhắm yêu cầu nhập. Chỉ đổi khi chủ dự án làm mới từ bản chính |
| `tu-ban-chinh` | Cùng nội dung với `main` sau mỗi lần làm mới; giữ làm bản đối chiếu |

Hai nhánh này không khoá bằng máy. Không ghi thẳng và không gộp yêu cầu nhập vào chúng là quy ước cả nhóm cùng giữ.

Mỗi lần có bản mới, chủ dự án đưa nó vào cả hai nhánh rồi báo cho nhóm. Phần của bạn là lấy `main` về nhánh đang làm:

```bash
git fetch origin
git merge origin/main   # gộp thường, không squash, không rebase
npm ci
npm run db:migrate:local
```

## Chạy thử trên Cloudflare

Bản sao có thể chạy trên mạng ở một **tài khoản Cloudflare riêng dùng để thử**, tách hẳn khỏi bản chạy thật. Các bước ở [docs/TRIEN-KHAI-THU.md](docs/TRIEN-KHAI-THU.md); bước 8 của trang đó là cách nối kho GitHub này với Cloudflare để tự triển khai.

Không triển khai bản sao vào tài khoản Cloudflare đang chạy bản thật, và không điền mã tài khoản hay mã cơ sở dữ liệu của bản thật vào `wrangler.jsonc`.

## Bảo mật

- Không đưa khoá bí mật, số điện thoại hay tên khách thật vào kho, vào yêu cầu nhập hay vào dữ liệu thử.
- Tệp `.dev.vars` chỉ nằm trên máy bạn.
- Nghi lộ khoá hoặc thấy lỗ hổng: làm theo [SECURITY.md](SECURITY.md).
