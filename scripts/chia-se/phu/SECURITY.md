# Bảo mật

Kho này chứa mã nguồn nội bộ của Công ty TNHH Tour Đảo. Trang này nói bạn cần làm gì khi nghi có sự cố.

## Khi nghi lộ khoá bí mật

1. Báo ngay cho người phụ trách dự án qua kênh liên lạc nội bộ của công ty. Đừng chờ tìm hiểu xong mới báo.
2. Đổi khoá đó ở nơi nó được dùng: máy của bạn, hoặc trên Worker (`npx wrangler secret put <TÊN> --config wrangler.production.jsonc`).
3. Không sửa lịch sử kho để xoá dấu vết. Để người phụ trách dự án quyết cách xử lý.

## Khi thấy lỗ hổng trong mã

Báo riêng cho người phụ trách dự án. Không mô tả chi tiết cách khai thác trong yêu cầu nhập, lời ghi lần lưu hay mục vấn đề của kho.

## Luôn luôn

- Không đưa khoá bí mật vào kho. Khoá ở máy nằm trong `.dev.vars`; khoá của bản chạy thử đặt bằng `npx wrangler secret put`.
- Không dùng số điện thoại, tên hay giấy tờ của khách thật để thử. Dùng dữ liệu tự bịa.
- Không chép mã ra ngoài công ty.
- Bản chạy thử trên Cloudflare có địa chỉ công khai: ai biết địa chỉ cũng mở được trang đăng nhập. Đừng nhập dữ liệu thật vào đó.
