# Đặc tả ngắn — Duyệt trả sau cho từng đơn

> **Trạng thái:** đã duyệt 17/12/2026 cùng quyết định đi kèm — chủ gõ trong phiên soạn, nguyên văn: «Duyệt ADR-0273 (Đ1, Đ2). Duyệt ADR-0272 (Đ2).»; chủ không nêu điều muốn đổi, nên câu hỏi ở mục 5 theo phương án (a). Yêu cầu của chủ 17/12/2026, nguyên văn: «ngay sau khi đơn được khởi tạo và vé được giữ thành công, mở 1 cơ chế cho phép quản lý bán hàng hoặc bán hàng hoặc kế toán phê duyệt đơn để lập tức biến đơn hàng đó thành đơn hàng thanh toán bằng tín dụng công nợ, ngay khi phê duyệt thì công nợ được ghi nhận cho vai đối tác đặt vé». Chủ chọn hướng: «Theo khuyến nghị cả ba, viết đặc tả và quyết định mới». Quyết định đi kèm: `docs/adr/ADR-0273-duyet-tra-sau-tung-don.md` (đã duyệt 17/12). Bản đầu qua một lượt soát độc lập chỉ đọc (hai điểm Cao); bản này đã sửa, người kiểm chưa đọc lại.

## 1. Việc gì, cho ai, vì sao
Hôm nay một đơn chỉ thành «Trả sau» khi đối tác đã có hạn mức, và phải chọn từ lúc lập đơn. Đối tác chưa có hạn mức, hoặc đã dùng hết, thì đơn là «Thanh toán ngay» và vé khoá tới khi tiền về công ty. Văn phòng không có cách chính thức nào để cho một đối tác quen nợ riêng một đơn.

Việc này thêm một nút để Quản lý bán hàng, Bán hàng hoặc Kế toán duyệt cho một đơn đã xác nhận, đã giữ đủ vé, thành đơn «Trả sau». Duyệt xong thì vé mở ngay, đơn có hạn trả, và số nợ tính vào công nợ của đối tác đặt đơn. Số tiền được duyệt nằm trong mức trần do Toàn quyền đặt.

## 2. Xong khi (ví dụ nhìn thấy được)
Đối tác Đ là đại lý chưa có hạn mức. Đơn mẫu: 2 người lớn × 500.000 đ = 1.000.000 đ, giá đại lý 450.000 đ nên công nợ của đơn là 900.000 đ. Đơn đã xác nhận, giữ 2/2 vé, chưa thu. Toàn quyền đã đặt: trần mỗi đơn 5.000.000 đ, trần mỗi đối tác 10.000.000 đ, trả trong 72 giờ, ân hạn 24 giờ.
- **Duyệt.** Bán hàng phụ trách đơn mở trang đơn, bấm «Duyệt trả sau», nhập lý do ⇒ đơn hiện «Trả sau», hạn trả là 72 giờ sau lúc duyệt; xem và gửi vé được ngay; đối tác Đ đang nợ 900.000 đ.
- **Trần mỗi đơn.** Đơn có công nợ 5.000.001 đ ⇒ máy từ chối, nói rõ vượt trần mỗi đơn.
- **Trần mỗi đối tác.** Đ đang nợ theo duyệt 9.500.000 đ, duyệt thêm đơn 900.000 đ ⇒ máy từ chối. Đ nộp 400.000 đ và Kế toán xác nhận ⇒ duyệt được.
- **Chưa đủ vé.** Đơn mới giữ 1/2 vé ⇒ chưa duyệt được, máy nói đơn còn thiếu vé. Vé vào kho, máy cấp bù đủ ⇒ duyệt được.
- **Đối tác đã có hạn mức.** Đối tác có hạn mức 20.000.000 đ nhưng chỉ còn dùng được 100.000 đ ⇒ đơn 900.000 đ vẫn duyệt được vì còn trong hai mức trần. Sau đó nợ của đối tác vượt hạn mức, nên đối tác không lập thêm được đơn trả sau theo hạn mức cho tới khi trả bớt.
- **Chưa đặt trần hoặc đang tắt.** Không ai thấy nút, không ai duyệt được.
- **Không duyệt được:** đơn nháp, đơn huỷ, đơn «Khách đã trả đủ», đơn đã là Trả sau, đơn «Trả lúc check-in», đơn đã thu đủ, bên đặt là khách lẻ, bên đặt đang chờ hậu kiểm, bên đặt còn đơn trả sau quá hạn.
- **Quyền.** Quản lý bán hàng, Kế toán, Quản trị, Toàn quyền: duyệt mọi đơn. Bán hàng: chỉ đơn mình lập hoặc đang phụ trách. Đối tác, Hướng dẫn viên, Thực tập: không thấy nút. Tài khoản đang giữ quyền Đối tác thì không duyệt được, dù có giữ thêm quyền Bán hàng. Chỉ Toàn quyền đặt được mức trần.
- **Tự duyệt.** Bán hàng lập đơn giùm đối tác rồi tự duyệt ⇒ được, trang đơn ghi «tự duyệt» cạnh tên người duyệt.
- **Tài khoản Đối tác.** Mở đơn thấy «Trả sau» và hạn trả; không thấy số trần, tên người duyệt, lý do.

## 3. Không làm lần này
- Không có nút rút duyệt: đơn đã duyệt không quay lại «Thanh toán ngay».
- Không tự duyệt bằng máy (ví dụ «tự duyệt dưới một mức tiền»). Bảng cài đặt đã chừa chỗ, thêm sau bằng quyết định riêng.
- Không có trần tổng nợ theo duyệt của cả công ty, chỉ có trần mỗi đơn và mỗi đối tác. Lệnh duyệt cũng không xét hạn mức còn lại của đối tác.
- Không có danh sách «cần người thứ hai soát» cho các lần tự duyệt, không có báo cáo riêng về các lần duyệt, không gửi tin cho đối tác khi đơn được duyệt.
- Không đổi lúc máy giữ vé: đơn chưa trả, chưa duyệt vẫn giữ vé như hôm nay. Không có giữ chỗ có thời hạn.
- Không đổi hạn mức, «Trả sau theo dịch vụ», «Trả lúc check-in».

## 4. Loại việc
- [ ] Việc nhỏ.
- [x] Việc lớn (tiền, quyền, dữ liệu; sửa hai quyết định đã duyệt; có một thay đổi dữ liệu khi phát hành) ⇒ có người kiểm độc lập sau khi thi công.
- Cần ADR: có, ADR-0273 (Đ1, Đ2).

## 5. Câu hỏi cho chủ
1. **Tên nút và nhãn loại đơn** (chưa có trong bảng từ). Ba lựa chọn: (a) nút «Duyệt trả sau», loại «Trả sau theo duyệt»; (b) nút «Cho trả sau», loại «Trả sau theo duyệt»; (c) nút «Duyệt công nợ», loại «Công nợ theo duyệt». Khuyến nghị (a): dùng lại đúng chữ «Trả sau» đang có, nên người dùng không phải học từ mới. Văn bản này tạm viết theo (a).

## 6. Điều AI tự quyết (chủ bác được)
- Đơn duyệt xong là đơn «Trả sau» thật, không tạo loại đơn mới: nhắc hạn, quá hạn khoá vé chưa mở, nới hạn, huỷ đơn còn nợ dùng nguyên luật đang có.
- Số nợ là «Công nợ còn lại» theo giá đại lý như phiếu công nợ đang có; không ghi dòng sổ mới.
- Người duyệt phải nhập lý do, không nhập số tiền hay hạn trả. Hạn trả lấy theo hạn mức của đối tác nếu có, không thì theo số giờ Toàn quyền đặt.
- Lệnh duyệt chỉ xét hai mức trần, không xét hạn mức còn lại; số nợ theo duyệt vẫn tính vào nợ theo hạn mức của đối tác.
- Thêm khách vào đơn đã duyệt: phần tiền tăng phải còn trong hai mức trần, kể cả khi đối tác có hạn mức.
- Khách lẻ, đối tác chờ hậu kiểm, đối tác còn đơn quá hạn: không duyệt được.
- Tài khoản giữ quyền Đối tác không duyệt được, để không ai tự cho mình nợ.
- Quyền duyệt không xếp vào nhóm «quyền tiền» mà chỉ Toàn quyền gán được: ai giữ quyền Bán hàng là duyệt được đơn của mình.
- Ô đặt mức trần nằm cùng màn với cài đặt công nợ đang có.
- Quản trị và Toàn quyền cũng duyệt được, theo lệ chung của bảng quyền.

## Đối chiếu
Xem mục Đối chiếu của ADR-0273 (một lệnh có quyền, có trần, có dấu vết; mức trần là cài đặt có ngày hiệu lực; không tạo khái niệm thứ hai cho việc cho nợ).
