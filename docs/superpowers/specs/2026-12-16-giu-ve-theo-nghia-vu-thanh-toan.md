# Đặc tả ngắn — Máy chỉ giữ vé cho đơn khi nghĩa vụ thanh toán đã đạt

> **Trạng thái:** chờ chủ duyệt. Chủ đã chọn hướng 16/12/2026 trong khung trò chuyện, nguyên văn: «1a, 2a, 3a, viết đặc tả và quyết định mới». Quyết định đi kèm: `docs/adr/ADR-0272-giu-ve-theo-nghia-vu-thanh-toan.md` (đề xuất). Lời chọn hướng chưa phải lời duyệt hai văn bản này. Bản đầu qua một lượt soát độc lập chỉ đọc (hai điểm Cao); bản này đã sửa, người kiểm chưa đọc lại.

## 1. Việc gì, cho ai, vì sao
Hôm nay máy giữ vé cho đơn ngay lúc đơn được xác nhận và không xét tiền. Đơn Thanh toán ngay chưa trả đồng nào vì vậy vẫn chiếm vé trong kho, màn hình hiện «Thiếu vé» và nút «Cấp vé». Chủ dự án 16/12: «Đơn có nghĩa vụ thanh toán ngay nhưng chưa thanh toán. Vẫn được cấp vé. Điều này là sai.» Việc này làm cho việc giữ vé đi theo nghĩa vụ thanh toán của từng loại đơn, và vá một chỗ lệch: đơn nhân viên lập giùm đối tác mở được vé khi tiền còn ở tay đối tác.

Vé chưa hề bị lộ vì chuyện này. Ảnh và mã vé đã khoá theo tiền từ trước (dò 16/12: đơn chưa thu đang giữ 2 vé, mọi vai đều bị từ chối ở xem ảnh, gửi vé, tạo đường dẫn cho khách). Việc này sửa chuyện giữ chỗ trong kho.

## 2. Xong khi (ví dụ nhìn thấy được)
Đơn mẫu: 2 người lớn × 500.000 đ = 1.000.000 đ; kho có 3 vé.
- **Thanh toán ngay, chưa trả.** Đối tác chưa có hạn mức lập đơn và gửi ⇒ đơn được xác nhận như hôm nay, nhưng kho vẫn còn 3 vé. Khối vé trên trang đơn ghi «Người lớn: 0/2 vé» và câu «Máy giữ vé cho đơn khi đơn thu đủ tiền.»; không còn nhãn «Thiếu vé», không còn nút «Cấp vé».
- **Trả một phần.** Ghi thu 600.000 đ ⇒ vẫn 0/2 vé. Thu nốt 400.000 đ và tiền về công ty đủ 1.000.000 đ ⇒ máy tự giữ 2 vé, kho còn 1, không ai phải bấm gì; xem và gửi vé được.
- **Đơn nhân viên lập, tiền ở tay bên đặt.** Ghi «bên đặt nhận» 1.000.000 đ (tiền ở tay đối tác, hoặc ở tay chính khách lẻ) ⇒ 0/2 vé, không xem được vé (hôm nay: xem được). Tiền được nộp đủ về công ty ⇒ giữ 2 vé, xem được.
- **Đơn nhân viên lập, tiền phía Tour Đảo.** Nhân viên ghi «Tôi thu» hoặc «Công ty thu» 1.000.000 đ, kể cả chuyển khoản chưa được Kế toán xác nhận ⇒ giữ và xem được ngay, như hôm nay.
- **Trả sau.** Đối tác có hạn mức, đơn Trả sau trong hạn mức ⇒ giữ 2 vé ngay lúc xác nhận và xem được, như hôm nay.
- **Trả lúc check-in.** Giữ 2 vé ngay lúc xác nhận; chỉ xem và gửi được khi đã thu đủ tiền mặt, như hôm nay.
- **Đủ tiền mà kho hết vé.** Đơn hiện «Thiếu 2 vé» và nút «Cấp vé» như hôm nay. Khi lô vé mới vào kho, máy chỉ cấp bù cho đơn đã đủ tiền; đơn chưa đủ tiền không được cấp bù.
- **Quyền.** Không ô quyền nào đổi. Ai cố gọi thẳng lệnh «Cấp vé» cho đơn chưa đủ tiền thì máy chủ từ chối.

## 3. Không làm lần này
- Không đổi luật xem và gửi vé, trừ chỗ lệch «bên đặt nhận» nêu trên. Không đổi Trả sau, hạn mức, ân hạn.
- Không tự nhả vé khi tiền tụt lại sau lúc đã giữ (Kế toán sửa hay đảo khoản thu, đơn bỏ dấu «Trả lúc check-in»): vé đã giữ ở lại, vẫn khoá theo tiền.
- Không giữ chỗ có thời hạn, không tự huỷ đơn chưa trả.
- Không siết việc nhân viên Tour Đảo ghi «Tôi thu» hay «Công ty thu» (kể cả chuyển khoản chưa được Kế toán xác nhận), và khoản quầy nhà cung cấp thu: vẫn tính như hôm nay.
- Không đổi luật của đơn kiểu cũ không mang dấu «đơn đối tác»: vé Tour Đảo của đơn đó vẫn giữ và mở từ lúc xác nhận. Đơn lập mới không rơi vào ca này.
- Không sửa luật mở vé của đơn tổng tiền 0 đồng (hôm nay không mở được; sau việc này cũng không giữ).

## 4. Loại việc
- [ ] Việc nhỏ.
- [x] Việc lớn (tiền; sửa hai quyết định đã duyệt) ⇒ có người kiểm độc lập sau khi thi công.
- Cần ADR: có, ADR-0272.

## 5. Câu hỏi cho chủ
Không còn. Ba câu đã hỏi 16/12 và chủ đã trả lời: 1a (chỉ giữ vé khi tiền về công ty đủ), 2a (đơn nhân viên lập giùm đối tác tính tiền như đơn đối tác tự lập), 3a (đơn Trả lúc check-in giữ vé lúc xác nhận).

## 6. Điều AI tự quyết (chủ bác được)
- «Tiền về công ty đủ» dùng đúng luật mở vé đang có, tức một luật cho cả giữ và mở. Vì vậy tiền nhân viên Tour Đảo đang cầm vẫn tính là đã về.
- Câu 2a chỉ trừ tiền **bên đặt** đang cầm. Tiền quầy nhà cung cấp thu và chuyển khoản do nhân viên ghi chưa được Kế toán xác nhận vẫn tính như hôm nay; muốn siết thì cần quyết định riêng.
- Câu 2a áp cho mọi bên đặt, kể cả khách lẻ: hôm nay Bán hàng ghi «bên đặt nhận» ở đơn khách lẻ là mở được vé, sau việc này thì không.
- Dời ngày đi lúc đơn đang thiếu tiền: vé ngày cũ được trả, vé ngày mới chờ tới khi đơn thu đủ.
- Câu mới trên màn hình: «Máy giữ vé cho đơn khi đơn thu đủ tiền.» Các câu khoá vé đang có giữ nguyên.
- Tiền tụt lại sau khi đã giữ vé thì không tự nhả, để một khoản thu ghi nhầm không làm khách đã trả tiền mất vé.
- Không có bước dọn dữ liệu: đọc bản chạy thật 16/12, nhật ký chưa có dòng giữ vé, xem vé hay gửi vé nào.

## Đối chiếu
Xem mục Đối chiếu của ADR-0272 (một luật tiền cho giữ và mở; máy chủ chặn tại hàm giữ vé, không ở nút; không thêm bảng).
