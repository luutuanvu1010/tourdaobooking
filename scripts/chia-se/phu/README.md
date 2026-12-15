# Tour Đảo Booking

Mã nguồn của **Nền tảng đặt dịch vụ nội bộ** Công ty TNHH Tour Đảo (Nha Trang), chạy tại `booking.tourdao.vn`. Nhân viên dùng Nền tảng để lập và xác nhận đơn dịch vụ tour, điều phối xe đưa đón, theo dõi thu chi và công nợ; đối tác đặt dịch vụ qua tài khoản riêng.

Kho này là nơi phát triển và phát hành chính thức của Nền tảng.

> **Phạm vi sử dụng.** Mã thuộc Công ty TNHH Tour Đảo và là tài liệu nội bộ: không sao chép, không chuyển ra ngoài công ty. Chi tiết ở [LICENSE](LICENSE).

**Mới vào dự án?** Bắt đầu ở [TIEP-NHAN.md](TIEP-NHAN.md).

## Mục lục

- [Công nghệ](#công-nghệ)
- [Bắt đầu nhanh](#bắt-đầu-nhanh)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Quy trình làm việc](#quy-trình-làm-việc)
- [Phát hành](#phát-hành)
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
npm ci
cp .dev.vars.example .dev.vars   # điền ba khoá theo chú thích trong tệp; tệp này không vào kho
npm run db:migrate:local         # tạo cơ sở dữ liệu thử trên máy
npm run dev                      # chạy ở http://localhost:8787
```

Cách tạo tài khoản đầu tiên và tự kiểm từng bước: [TIEP-NHAN.md](TIEP-NHAN.md), mục 3. Máy của bạn dùng cơ sở dữ liệu thử riêng, không chạm dữ liệu thật.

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
| `scripts/` | Công cụ dựng, kiểm, tạo tài khoản, kiểm dữ liệu |
| `docs/` | Từ điển dữ liệu, bảng tham chiếu chữ giao diện, hướng dẫn triển khai |

## Quy trình làm việc

1. Mỗi việc một nhánh riêng tách từ `main`.
2. Viết bài kiểm trước, sửa mã sau; chạy `npm run typecheck`, `npm test` (và `npm run test:e2e -- <kịch bản>` khi chạm API hoặc cơ sở dữ liệu).
3. Mở yêu cầu nhập (pull request) vào `main`, điền mẫu có sẵn.
4. Một người khác duyệt rồi gộp. Người viết không tự duyệt việc của mình.

Kho không có máy kiểm tự động trên GitHub: các lệnh kiểm ở trên là lớp kiểm bắt buộc trước khi gửi và trước khi duyệt. Luật viết mã: [CONTRIBUTING.md](CONTRIBUTING.md).

## Phát hành

Chỉ phát hành lên `booking.tourdao.vn` từ nhánh `main` của kho này. Các bước, cách sao lưu và cách quay lại: [docs/TRIEN-KHAI-THU.md](docs/TRIEN-KHAI-THU.md).

## Bảo mật

- Không đưa khoá bí mật, số điện thoại hay tên khách thật vào kho, vào yêu cầu nhập hay vào dữ liệu thử.
- Tệp `.dev.vars` chỉ nằm trên máy bạn.
- Nghi lộ khoá hoặc thấy lỗ hổng: làm theo [SECURITY.md](SECURITY.md).
