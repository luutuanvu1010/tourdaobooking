# ADR-0285 — kết quả kiểm trên trình duyệt (25/12/2026)

- Lệnh: `kich-ban/tra-ngay-smoke.mjs`, D1 tạm, khổ 390 và 1280, có `AXE_JS`. Kết quả: «TRA NGAY (ADR-0285) OK (8 bước)», axe không vi phạm critical/serious.
- Đã xem: câu báo và hai nút khi sửa vượt hạn mức; đổi lý do hoặc số khách thì câu và nút cũ biến mất, Lưu lại mới hiện; «Trả phần vượt» mở form điền sẵn 645.000; đối tác còn hạn mức thấy cả hai hình thức, chọn sẵn «Trả sau», đổi được.
- Người kiểm độc lập phần tiền (bản `06dcdf4ad`): đạt có điều kiện, không CHẶN, không NẶNG. Ba điểm VỪA đã xử lý: nút giữ số cũ (sửa, thêm bước 1b); `vuot` khác chữ ADR khi hạn mức bị hạ dưới nợ (ghi SYSTEM-DESIGN §16, chờ chủ ghi nhận); thiếu kết quả Chrome (tệp này).
- Dựa vào kịch bản Chrome, KHÔNG có bài trong `npm test`: phần nối nút với form (`web/order.ts`) và điền sẵn số (`web/khoan-nop-ui.ts`).
- Chưa kiểm: iPhone thật.
