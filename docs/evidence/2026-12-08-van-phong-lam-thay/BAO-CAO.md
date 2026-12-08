# Kịch bản Chrome — Văn phòng làm thay đối tác (ADR-0246, bản 2 lát E), 8/12/2026

Kịch bản: `kich-ban/van-phong-lam-thay-smoke.mjs` (khuôn `docs/evidence/2026-11-25-khung-goc-dot-c/kich-ban/khoan-nop-smoke.mjs`). D1 local tạm, Chrome ẩn; tên, SĐT, số tài khoản là giả.

Chạy từ gốc kho, sau `npm run build:web`:

```
AXE_JS="$PWD/node_modules/axe-core/axe.min.js" CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-08-van-phong-lam-thay/kich-ban/van-phong-lam-thay-smoke.mjs
```

Đơn mẫu: TD101, 2 người lớn × 1.350.000 = 2.700.000; hồ sơ bên đặt «Lan» (cá nhân, vai Đại lý du lịch, KHÔNG tài khoản) có mức hoa hồng riêng 10% ⇒ giá đại lý 2.430.000. Mỗi khổ một đơn do tài khoản Bán hàng thử lập và xác nhận.

## Kết quả (8/12/2026): 10/10 bước đạt, axe chạy ở mọi bước (không vi phạm critical/serious)

| Bước | Khổ 390 | Khổ 1280 |
|---|---|---|
| 1. Bán hàng mở trang đơn ⇒ có nút «Thanh toán đơn này cho công ty Tour Đảo», không mã thô | đạt | đạt |
| 2. Mở phiếu ⇒ có QR; nút «Ghi đối tác đã chuyển tiền»; biểu mẫu có «còn phải nộp 2.430.000 ₫», «Khách đã trả đối tác 2.700.000 ₫», ô ảnh biên lai, ô gõ 16px; không có «Khách đã trả bạn» | đạt | đạt |
| 3. Chọn PNG, gửi ⇒ khoản «Chờ Kế toán xác nhận», nút ghi thay biến mất | đạt | đạt |
| 4. Kế toán (mở sau cùng): thẻ Thanh toán KHÔNG có nút «Bên kia đã nhận» cho lời khai ghi kèm khoản nộp đang chờ (thêm ở lượt sửa sau kiểm); mở phiếu ⇒ dòng «Khách đã trả đối tác 2.700.000 ₫» nằm ngay trên «Xác nhận đã nhận» | đạt | đạt |
| 5. Kế toán nhập mã giao dịch và số thực chuyển, xác nhận ⇒ «Kế toán đã xác nhận», «Công nợ còn lại: 0», dòng lời khai không còn | đạt | đạt |

## Ảnh (chỉ trên máy; `.gitignore` chặn, không vào kho)

Thư mục `docs/evidence/2026-12-08-van-phong-lam-thay/anh/`, mỗi tên có đuôi `-390` và `-1280`:

- `01-trang-don-ban-hang-*.png`: trang đơn của Bán hàng có nút mở phiếu.
- `02a-phieu-co-qr-*.png`: phiếu có QR «DL…».
- `02b-form-ghi-thay-*.png`: biểu mẫu ghi thay đang mở.
- `03-cho-ke-toan-*.png`: phiếu ở trạng thái «Chờ Kế toán xác nhận».
- `04a-ke-toan-the-thanh-toan-*.png`: thẻ Thanh toán của Kế toán khi khoản nộp còn chờ, không có nút «Bên kia đã nhận» (lượt sửa sau kiểm).
- `04-ke-toan-dong-khach-da-tra-*.png`: phiếu của Kế toán có dòng «Khách đã trả đối tác 2.700.000 ₫» trên nút «Xác nhận đã nhận».
- `05-da-xac-nhan-*.png`: phiếu sau khi xác nhận.

## Ghi chú

- Ảnh 04 có cảnh báo «Ảnh biên lai này trùng…» vì hai khổ gửi cùng một tệp PNG. Đây là đúng luật cờ ảnh trùng (chỉ cảnh báo), không phải lỗi.
- **Lượt sửa sau kiểm (8/12):** người chấm giao diện thấy thẻ Thanh toán phía sau còn nút «Bên kia đã nhận» cho chính lời khai ghi kèm (mức Trung, ADR-0246 Đ4). Đã sửa: máy chủ gửi cờ `kemKhoanNopCho`, giao diện ẩn nút. Bước 4 nay khẳng định nút vắng. Đã thấy bước này chặn thật: bỏ tạm điều kiện ẩn ở `web/order.ts` ⇒ bước 4 đỏ ở cả hai khổ → trả lại ⇒ 10/10.
