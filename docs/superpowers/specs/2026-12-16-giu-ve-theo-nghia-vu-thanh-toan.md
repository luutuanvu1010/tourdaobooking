# Đặc tả ngắn — Ở đơn nhân viên lập, tiền bên đặt đang cầm không mở được vé

> **Trạng thái:** đã duyệt 17/12/2026 cùng quyết định đi kèm — chủ gõ trong phiên soạn, nguyên văn: «Duyệt ADR-0273 (Đ1, Đ2). Duyệt ADR-0272 (Đ2).»; thu gọn 17/12/2026. Bản 16/12 có ba phần (giữ vé theo tiền, tiền bên đặt đang cầm, ngoại lệ «Trả lúc check-in»), viết theo lời chủ «1a, 2a, 3a, viết đặc tả và quyết định mới». Ngày 17/12 chủ giao việc «Duyệt trả sau» và chọn «Theo khuyến nghị cả ba», trong đó máy vẫn giữ vé ngay lúc xác nhận như hôm nay. Vì vậy phần giữ vé theo tiền và phần «Trả lúc check-in» đã rút; đặc tả này chỉ còn phần tiền bên đặt đang cầm. Quyết định đi kèm: `docs/adr/ADR-0272-giu-ve-theo-nghia-vu-thanh-toan.md` (đã duyệt 17/12, còn Đ2). Việc đi cặp: `docs/superpowers/specs/2026-12-17-duyet-tra-sau-tung-don.md`. Bản cũ còn trong lịch sử Git.

## 1. Việc gì, cho ai, vì sao
Ở đơn do nhân viên Tour Đảo lập, hôm nay chỉ cần ghi khoản thu «bên đặt nhận» đủ tiền là xem và gửi được vé, dù tiền còn ở tay đối tác hoặc ở tay chính khách lẻ. Cùng tình trạng tiền đó mà đối tác tự lập đơn thì vé bị khoá. Việc này làm hai trường hợp giống nhau: tiền chưa về công ty thì vé chưa mở.

Việc giữ vé không đổi: máy vẫn giữ vé cho đơn ngay lúc xác nhận.

## 2. Xong khi (ví dụ nhìn thấy được)
Đơn mẫu: 2 người lớn × 500.000 đ = 1.000.000 đ; đơn đã xác nhận, đang giữ 2 vé.
- **Tiền ở tay bên đặt.** Nhân viên lập giùm đối tác, ghi «bên đặt nhận» 1.000.000 đ ⇒ vẫn giữ 2 vé nhưng không xem, không gửi được vé (hôm nay: xem được), kèm câu «Đang chờ đối tác nộp tiền về công ty nên chưa xem hoặc gửi được vé.». Đối tác nộp đủ về công ty và Kế toán xác nhận ⇒ xem được.
- **Khách lẻ.** Nhân viên lập đơn cho khách lẻ, ghi «bên đặt nhận» 1.000.000 đ ⇒ không xem được vé.
- **Tiền phía Tour Đảo.** Nhân viên ghi «Tôi thu» hoặc «Công ty thu» 1.000.000 đ, kể cả chuyển khoản chưa được Kế toán xác nhận, hoặc quầy nhà cung cấp thu ⇒ xem được ngay, như hôm nay.
- **Đơn đối tác tự lập.** Không đổi gì.
- **Quyền.** Không ô quyền nào đổi.

## 3. Không làm lần này
- Không đổi lúc máy giữ vé, không đổi nhãn «Thiếu vé» và nút «Cấp vé».
- Không siết việc nhân viên Tour Đảo ghi «Tôi thu» hay «Công ty thu», và khoản quầy nhà cung cấp thu.
- Không đổi số «đã thu», «còn lại» ở các màn tiền; chỉ đổi số dùng cho vé.

## 4. Loại việc
- [ ] Việc nhỏ.
- [x] Việc lớn (tiền; sửa một quyết định đã duyệt) ⇒ có người kiểm độc lập sau khi thi công.
- Cần ADR: có, ADR-0272 (Đ2).

## 5. Câu hỏi cho chủ
Không còn. Chủ đã chọn 2a ngày 16/12.

## 6. Điều AI tự quyết (chủ bác được)
- Chỉ trừ tiền **bên đặt** đang cầm. Tiền quầy nhà cung cấp thu và chuyển khoản do nhân viên ghi chưa được Kế toán xác nhận vẫn tính như hôm nay; muốn siết thì cần quyết định riêng.
- Áp cho mọi bên đặt, kể cả khách lẻ.
- Dùng lại câu khoá vé đang có, không thêm chữ mới.
- Nên phát hành cùng việc «Duyệt trả sau», để văn phòng còn một đường chính thức mở vé cho đối tác chưa kịp nộp tiền.

## Đối chiếu
Xem mục Đối chiếu của ADR-0272 (một hàm ra số «đã thu» cho vé; tiền chưa qua tay công ty thì chưa là đã thu; không thêm bảng).
