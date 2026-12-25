# ADR-0285 — kết quả kiểm trên trình duyệt (25/12/2026)

- Lệnh: `kich-ban/tra-ngay-smoke.mjs`, D1 tạm, khổ 390 và 1280, có `AXE_JS`. Kết quả: «TRA NGAY (ADR-0285) OK (10 bước)», axe không vi phạm critical/serious.
- Đã xem: câu báo và hai nút khi sửa vượt hạn mức; đổi lý do hoặc số khách thì câu và nút cũ biến mất, Lưu lại mới hiện; «Trả phần vượt» mở form điền sẵn 645.000; đối tác còn hạn mức thấy cả hai hình thức, chọn sẵn «Trả sau», đổi được.
- Người kiểm độc lập phần tiền (bản `06dcdf4ad`): đạt có điều kiện, không CHẶN, không NẶNG. Ba điểm VỪA đã xử lý: nút giữ số cũ (sửa, thêm bước 1b); `vuot` khác chữ ADR khi hạn mức bị hạ dưới nợ (ghi SYSTEM-DESIGN §16, chờ chủ ghi nhận); thiếu kết quả Chrome (tệp này).
- Dựa vào kịch bản Chrome, KHÔNG có bài trong `npm test`: phần nối nút với form (`web/order.ts`) và điền sẵn số (`web/khoan-nop-ui.ts`).
- Chưa kiểm: iPhone thật.
- Người chấm giao diện (bản `06dcdf4ad`): chưa đạt, ba lỗi do phần đổi này. Đã sửa: (1) «Trả phần vượt» mà QR đòi cả số còn lại ⇒ không hiện QR khi số chọn khác số trên QR; (2) form nằm khuất dưới QR ⇒ cuộn form vào tầm nhìn sau khi QR vẽ xong; (3) đối tác chọn «Thanh toán ngay» vẫn thấy «Nhận vé trước…» ⇒ câu đó chỉ hiện khi chọn «Trả sau». Kịch bản nay cài tài khoản nhận tiền, có bước 2b cho «Trả hết».
- Chạy lại, đạt: `van-phong-lam-thay-smoke.mjs` (10 bước), `nut-thanh-toan-doi-tac-smoke.mjs` (9 bước).
- Để lại, có sẵn từ trước: form ghi thay ghi kèm «Khách đã trả đối tác» cả số khách còn thiếu dù đối tác chỉ nộp phần vượt (ADR-0246); câu từ chối khi nợ nằm ở đơn khác không chỉ lối đi tiếp; khoảng cách ô trong form.
- Chủ dự án 25/12/2026 đổi cách sửa (1): «trả phần vượt hay trả hết thì cũng đều hiện mã QR cho khớp số tiền». Nay QR 645.000 khi trả phần vượt, 2.430.000 khi trả hết; sửa số ở ô thì QR đổi theo; số quá mức thì không QR; «Thôi» rồi mở lại vẫn khớp (bước 2, 2b, cả hai khổ).
- Người kiểm độc lập phần QR (bản `d952e2f4f`): đạt, không CHẶN, không NẶNG. Đã vá: mất mạng thì QR tự xin lại (bước 2 có ca này); lời gọi cũ hỏng muộn không xoá QR mới; trần giảm giữa chừng thì phiếu vẫn mở; thêm bài kiểm trần khi có tiền «Công ty thu» chờ.
- ADR-0286: bước 2 nay kiểm cả dòng «Khách đã trả đối tác»: ẩn khi nộp một phần (645.000), hiện lại khi gõ đủ 2.430.000. Lượt chạy cuối: OK (10 bước).
- Người kiểm độc lập ADR-0286 (bản `f2e7486d3`): không CHẶN, không NẶNG; đi trọn luồng thì sổ về đúng, hoa hồng ghi một lần. Đã vá: người khác ghi khoản nộp chen giữa thì máy chủ trả QR = trần, màn không vẽ số lệch ô (bước 2 có ca này và ca «lời gọi cũ hỏng muộn»; phép phá bỏ câu so số: đỏ). Chưa có ca trình duyệt cho «trần giảm giữa chừng».
- Hệ quả của ADR-0286 cần chủ biết: (a) sau khi nộp một phần, biên nhận gửi khách ghi khách chưa trả, tới khi có người nhập ở «Nhập khoản thu» hoặc đối tác trả đủ; (b) nút «nộp» thẳng trên Sổ công nợ báo «còn 0 ₫ chưa nộp» cho phần nợ còn lại, Kế toán đi đường «Ghi đối tác đã chuyển tiền».
- Chủ dự án 25/12/2026, hỏi thêm ô «Khách đã trả đối tác bao nhiêu?» ở form hay giữ như vừa làm: trả lời «2» (giữ, không thêm ô).
