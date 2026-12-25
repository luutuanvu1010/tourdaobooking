# ADR-0283, lát L6 — kết quả kiểm trên trình duyệt (25/12/2026; người thi công ghi, chưa có người chấm giao diện)

- Lệnh: `kich-ban/so-cong-no-so-moi-smoke.mjs`, D1 tạm, mốc đặt trên D1 tạm, khổ 390 và 1280, có `AXE_JS`. Kết quả: «SO CONG NO SO MOI (ADR-0283 L6) OK (12 bước)», axe không vi phạm critical/serious.
- BƯỚC CHỐT DỰNG TAY bằng SQL (lát L5 chưa ghép). Ghép xong phải chạy lại với nút thật.
- Màn đã xem: Sổ công nợ (danh sách, chi tiết, form «Công ty trả»), khoá tháng, điều chỉnh công nợ, form «Ghi đã trả lại tiền thừa» ở trang đơn. Bên chỉ có đơn luật cũ giữ đúng chữ cũ.
- Lỗi thật kịch bản tìm ra, đã sửa: bấm «Công ty trả» không mở form (gán thuộc tính `form` chỉ đọc của nút). Xem ảnh: hai nút chân bảng dính nhau, đã sửa.
- Ảnh không vào kho (ADR-0215 Đ3).
- Chưa kiểm: iPhone thật; người chấm giao diện.
