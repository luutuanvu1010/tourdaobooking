# Rà soát «một sự thật, mỗi vai một góc nhìn» — lượt 1: tiền, trạng thái đơn, lệnh về tiền

Ngày 22/12/2026. Hồ sơ có ngày: viết xong là đóng băng; có gì mới thì viết bản mới trỏ về bản này.
Mã được rà: bản chính `48615e3f7` (bản chạy thật 3.115). Chỉ đọc mã; **chưa nhìn màn chạy thật, chưa chạy bài kiểm nào**.

## 1. Đề bài (lời chủ dự án, 22/12/2026, nguyên văn)

«trước khi soạn chung 1 quyết định, cần rà lại toàn bộ hiển thị về mặt dữ liệu (tiền, đơn, lệnh, nút, giao diện) đối với từng màn hình theo từng vai (lễ tân, hướng dẫn viên, tài xế, lữ hành, kế toán, quản trị, bán hàng, quản lý bán hàng, nhân sự) để đảm bảo 1 điều rằng : Sự thật của hệ thống được hiển thị trung thực, đầy đủ, kịp thời; mỗi vai tượng trưng cho 1 góc nhìn với sự thật đó, nó không làm thay đổi bản chất của sự vật và đồng thời phù hợp với chính vai đó. Ví dụ: Đối với màn của đối tác thì nút "Thanh toán đơn này cho công ty Tour đảo" là thanh toán công nợ với giá đại lý của đơn đó giữa đối tác và công ty Tour đảo. Phần phải trả ở màn đối tác, chính là khoản Còn phải thu ở màn kế toán.»

Cùng ngày, ở phiên thi công ADR-0279: «hệ thống chỉ theo dõi công nợ giữa đại lý và công ty Tour đảo, không theo dõi công nợ giữa khách lẻ và đại lý».

## 2. Cách rà

- Ba người rà chỉ đọc, mỗi người một mặt: máy chủ gửi số nào cho ai (phụ lục 1), màn hình ghi nhãn gì (phụ lục 2), nút nào hiện cho ai và máy chủ có cho bấm không (phụ lục 3). Mỗi khẳng định ở phụ lục kèm tệp:dòng.
- Phiên lập kế hoạch tự mở mã kiểm lại các phát hiện ghi «đã kiểm» ở bảng dưới. Phát hiện ghi «chưa tự kiểm» là lời của người rà, chưa phải kết luận.
- Bảng chia cột theo **mã quyền**, không theo tên nghề: lễ tân khách sạn, công ty lữ hành, tài xế taxi, cộng tác viên, hướng dẫn viên độc lập đều chạy trên một mã quyền Đối tác, nên thấy cùng một màn. Khác nhau giữa các loại đối tác nằm ở cấp đại lý và chính sách bán, không nằm ở màn hình.
- Phát hiện ở đây là «điều thấy». Chỗ nào có quyết định của chủ đứng sau thì ghi rõ; chỗ đó không phải lỗi mã, mà là quyết định cũ cần chủ xem lại dưới nguyên tắc mới.

## 3. Điều đang đúng

1. Ví dụ của chủ đúng trong mã: «Công nợ còn lại» trên phiếu của đối tác, số ở cột «Còn thu» của đơn đại lý đã xác nhận, lý do giữ bước «Khách đã trả đủ» và cửa mở vé cùng lấy từ một hàm (`congNoNhieuDon`). Đã kiểm.
2. Tài xế công ty, Tài xế đối tác, Nhân sự không nhận số tiền đơn ở đường nào.
3. Các nút tiền chính bật tắt theo cờ do máy chủ tính bằng đúng luật của lệnh; không thấy nút nào hiện rồi bị máy chủ từ chối.
4. Không số tiền nào lưu ở trình duyệt; lớp chạy nền không giữ bản cũ của dữ liệu. Trang chủ, Đơn hàng, trang đơn, Việc của tôi, Đơn chờ xác nhận tự làm mới.
5. Thông báo, Bảng tin, trợ lý Mai không chèn số tiền của đơn.

## 4. Nguyên nhân chung

Một đơn của đối tác đang có **hai bộ số chạy song song**: bộ bán lẻ (khách trả đối tác) và bộ nợ (đối tác trả Tour Đảo). Nguyên tắc 22/12 nói Nền tảng chỉ theo dõi bộ thứ hai. Nhưng bộ bán lẻ vẫn là số chính ở trang đơn, ở màn của hướng dẫn viên, ở ô tổng Trang chủ, ở cửa mở vé, ở cửa hạn mức trả sau và ở tên bước «Khách đã trả đủ». Chỉ ba chỗ trong máy chủ biết đổi sang bộ nợ (danh sách đơn, cột «Còn thu», ô tổng của riêng Kế toán). Phần lớn phát hiện dưới đây là hệ quả của việc chuyển dở dang này.

## 5. Bảng chỗ lệch

Cột «Kiểm»: Đ = phiên lập kế hoạch đã tự mở mã kiểm; C = chưa tự kiểm. Cột «Đứng sau»: quyết định của chủ hoặc mục việc đã có.

### A. Trung thực — cùng một thứ mà hai con số

| Mã | Điều thấy | Ai gặp | Kiểm | Đứng sau |
|---|---|---|---|---|
| A1 | Danh sách đơn in số nợ của đối tác; mở đơn ra, thẻ «Thanh toán» in «Còn lại» theo giá bán lẻ. Trang đơn không có dòng nào in số nợ, trừ phiếu sau nút bấm. | mọi vai thấy tiền | Đ | — |
| A2 | Ô tổng «Còn thiếu tiền» ở Trang chủ: Bán hàng, Quản trị cộng số bán lẻ của cả đơn đại lý; Kế toán thì bỏ hẳn đơn đại lý, tức tổng «còn phải thu» của Kế toán **không gồm** nợ của đối tác. | Bán hàng, Quản trị, Kế toán | Đ | BACKLOG `BL-DL-O-CON-THIEU-TIEN` |
| A3 | Chữ «Đã thu» chỉ hai số trên cùng một đơn: ở thẻ «Thanh toán» là tổng khoản thu bán lẻ (gồm tiền đối tác cầm và khoản máy tự ghi); ở phiếu là tiền Tour Đảo thật sự đã nhận. | Kế toán, Quản trị, Đối tác | C | — |
| A4 | Cột «Còn thu» với Đối tác: đơn nháp là số bán lẻ, xác nhận xong thành số nợ. | Đối tác | Đ | ADR-0279 Đ3 mục 4 |
| A5 | Cửa hạn mức trả sau xét đơn mới theo **tổng bán lẻ**, trong khi nợ đang có tính theo giá đại lý. «Hạn mức còn lại» không có một hàm nguồn, chép tay ở bốn đường. | Đối tác, Kế toán | Đ (tổng bán lẻ) | ADR-0168, ADR-0224 |
| A6 | Cửa mở vé và màn Quét vé đòi đủ tiền theo giá bán lẻ trước khi xét nợ. | Đối tác, người quét vé | C | ADR-0182 Đ2 mục 12, ADR-0272 ghi «Giữ» |
| A7 | «Tổng đối tác phải trả» có hai cách tính khi đơn thiếu mức hoa hồng: khối «Phần đối tác» để trống, phiếu công nợ tính theo giá bán lẻ. | Đối tác, Kế toán | Đ (một phần) | — |
| A8 | «Tiền đang giữ chưa nộp về công ty» tính trên bốn tập dòng khác nhau ở bốn nơi (trang đơn, Sổ công nợ, Sổ của tôi, công nợ đại lý). | Kế toán, người thu tiền | C | — |
| A9 | Sổ công nợ của Kế toán tính theo dòng sổ, không dùng «công nợ đại lý». Không nơi nào cho tổng nợ của một đối tác trên mọi đơn; màn hạn mức chỉ cộng đơn trả sau. | Kế toán | C | — |
| A10 | Cùng một đơn: phiếu giữ số âm («Tour Đảo cần trả lại»), còn số nợ của trả sau kẹp về 0. | Kế toán, Đối tác | Đ | — |
| A11 | «Doanh thu của tôi» ở Trang chủ cộng tổng bán lẻ kể cả đơn đại lý. | Bán hàng | Đ | chưa rõ có chủ ý |
| A12 | Kế toán (chỉ giữ quyền Kế toán) bị cắt số bán lẻ ở danh sách và Trang chủ, nhưng mở đơn ra vẫn thấy đủ. | Kế toán | Đ | ADR-0226 Đ3 |

### B. Trung thực — một con số mà nhiều tên, hoặc sai ngôi

| Mã | Điều thấy | Kiểm | Đứng sau |
|---|---|---|---|
| B1 | Số khách còn phải trả (bán lẻ) có ít nhất tám tên: «Còn thu», «còn lại», «Còn lại», «Khách còn phải trả», «Phải thu», «Còn thiếu», «Còn phải thu», «Đủ tiền». | Đ (một phần) | — |
| B2 | Số đối tác nợ Tour Đảo có bảy tên: «Đối tác nợ Tour Đảo», «Công nợ còn lại», «còn nợ», «nợ», «Đang nợ», «còn phải nộp», và số trần dưới đầu cột «Còn thu». Chiều ngược có hai tên. Chữ «đối tác» và «đại lý» dùng lẫn trong một phiếu. | Đ (một phần) | — |
| B3 | Đối tác đọc về chính mình ở ngôi thứ ba: «Đối tác nợ Tour Đảo», «Đối tác còn nợ Tour Đảo … chờ đối tác thanh toán. Ai xử lý: Kế toán.» Mã đã có khuôn hai câu theo người đọc («Bạn trả Công ty» / «Đối tác trả Công ty») nhưng chưa áp cho các nhãn này. | Đ | — |
| B4 | Bảng tham chiếu chưa có mục cho «Còn thu», «Còn lại», «Còn thiếu», «Đối tác nợ Tour Đảo». | C | ADR-0167 |

### C. Trung thực — màn hình, lệnh nói điều luật không bảo đảm

| Mã | Điều thấy | Kiểm | Đứng sau |
|---|---|---|---|
| C1 | Nút «Xác nhận khách đã trả đủ», câu hỏi lại và băng báo «Khách đã trả đủ. Đơn đã khoá.» khẳng định việc Nền tảng không theo dõi. Với đơn đại lý, phần bán lẻ còn thiếu do máy tự ghi «khách đã trả đối tác». | Đ | BACKLOG `BL-DL-DOI-TEN-BUOC` |
| C2 | Đơn đại lý qua được bước này khi sổ bán lẻ đủ dù đối tác chưa nộp. Bảng tham chiếu lại ghi «bấm được khi đại lý đã trả đủ cho Tour Đảo», tức nói chặt hơn mã. | Đ | ADR-0279, luật «chặn theo nợ» chờ quyết định |
| C3 | Huy hiệu «Khách đã trả đủ» đứng cùng trang với dòng «‹tên› còn … chưa nộp về công ty». | Đ | như C2 |
| C4 | Câu chặn «Đối tác còn nợ Tour Đảo…» luôn kèm «Ai xử lý: Kế toán»; danh sách người xử lý không có «Đối tác». Ba câu chặn khác còn ghi cứng «Hướng dẫn viên» dù Kế toán, Quản trị nay bấm được. | Đ | — |
| C5 | «Thanh toán đơn này cho công ty Tour Đảo» chỉ mở phiếu và mã QR; việc ghi là nút «Đã chuyển tiền» bên trong. Một lần đối tác chuyển tiền có ít nhất ba đường ghi với ba tên. Bán hàng làm thay còn thấy hai mã QR cùng vào tài khoản công ty với hai số khác nhau. | Đ (QR) | ADR-0182, ADR-0246 |
| C6 | Câu «Đơn trả sau còn nợ X — chờ đối tác thanh toán» dùng số bán lẻ ở nhánh đơn không đi luật công nợ. | Đ | ADR-0168 |
| C7 | Máy chủ còn nhận khoản thu gửi kèm lệnh «Khách đã trả đủ» và khi có thì đi luật cũ theo bán lẻ; không màn nào gửi. | C | ADR-0279 Đ1 mục 4 |

### D. Đầy đủ — vai thiếu điều cần biết

| Mã | Điều thấy | Kiểm | Đứng sau |
|---|---|---|---|
| D1 | Hướng dẫn viên bấm bước tiền nhưng chỉ có số bán lẻ, không mở được phiếu công nợ. Số nợ của đối tác vẫn lọt tới họ qua câu «Đang giữ đơn», trong khi luật xem phiếu ghi ba vai Bán hàng, Hướng dẫn viên, Thực tập «không». | Đ (luật xem phiếu) | ADR-0279 (chủ đã biết và chấp nhận ba vai thấy số nợ) |
| D2 | Đối tác không có màn tổng số phải trả cho Tour Đảo. Trang đơn của họ toàn số bán lẻ; số nợ chỉ có trong phiếu và ở danh sách. Hai nút tiền dẫn tới hai hệ số: «Nhập khoản thu» (bán lẻ) và «Thanh toán đơn này…» (nợ). | Đ (một phần) | — |
| D3 | Đơn nhân viên lập giùm, đứng tên đối tác: đối tác có phiếu công nợ nhưng không có bảng hoa hồng. | Đ | ADR-0271 |
| D4 | Lịch sử đơn ẩn mọi dòng về khoản nộp của đối tác (ghi, ghi thay, xác nhận, từ chối) với cả đối tác lẫn nhân viên, trừ Quản trị hệ thống. Cũng ẩn Duyệt trả sau, Ân hạn. | Đ | chú thích trong mã: «ẩn tới khi chủ xếp loại» |
| D5 | Nhật ký của bước «Khách đã trả đủ» không ghi số nợ lúc bấm, luật nào cho qua, số máy tự ghi; khoản máy ghi không phân biệt với khoản người nhập. | Đ | — |
| D6 | Máy chủ có «Sổ của tôi» nhưng không màn nào gọi. | Đ | ADR-0026 đ7 |
| D7 | Chip trạng thái ở «Việc của tôi» và bộ lọc Đơn hàng chỉ có ba nấc; lọc «Đã xác nhận» ra cả đơn đã «Khách đã trả đủ» và «Hoàn thành». | Đ | — |
| D8 | Hộp «Duyệt trả sau» không hiện số nợ, trần, hạn trả; chỉ biết khi bị chặn. | C | ADR-0273 |

### E. Kịp thời

| Mã | Điều thấy | Kiểm |
|---|---|---|
| E1 | Bảy màn không tự làm mới khi người khác ghi tiền: Sổ công nợ, Hạn mức trả sau, Điều chỉnh công nợ, Khoá sổ tháng, Phân định, Trả sau của tôi, Tổ chức. | C |
| E2 | Đối tác là bên đặt của đơn do văn phòng lập không được báo khi Kế toán xác nhận khoản nộp. | C |
| E3 | Phiếu công nợ đang mở giữ số lúc mở. | C |

Tổng: 34 điều thấy (A 12, B 4, C 7, D 8, E 3). Phiên lập kế hoạch đã tự kiểm 24 điều (có điều mới kiểm một phần), 10 điều chưa tự kiểm. Điều nào có quyết định của chủ hoặc mục sổ việc đứng sau thì xem cột «Đứng sau».

## 6. Đề nghị của người soạn (chưa được chủ duyệt)

1. Quyết định bổ sung nên đặt một luật chung thay vì vá từng chỗ: **với đơn của đối tác, bộ số chính trên mọi màn và mọi cửa là nợ với Tour Đảo; bộ bán lẻ lùi về vai trò «giá bán cho khách và biên lai cho khách»**. Luật «chặn theo nợ» và việc đổi tên bước là hai hệ quả của luật này, cùng với A1, A2, A5, A6, C1 đến C4.
2. Mỗi khái niệm tiền một tên, một hàm nguồn, khai trong bảng tham chiếu; bài kiểm máy canh hai chiều (nhãn lạ thì đỏ, hàm tính lại ngoài nguồn thì đỏ). Bảng «sự thật về tiền» ở phụ lục 1 mục 3 là điểm xuất phát.
3. Nhãn theo người đọc: đối tác đọc «Bạn còn phải trả Tour Đảo», nhân viên đọc «Đối tác còn nợ Tour Đảo», cùng một số. Tên do chủ chọn.

## 7. Chưa rà, chưa kiểm

- Lượt 2: các màn không có tiền (xe, điều phối, vé, hồ sơ, tài khoản, nhân sự) theo từng vai.
- Chưa nhìn màn chạy thật ở vai nào; chưa bấm thử; chưa thử trên iPhone.
- Chưa đọc: câu lệnh của các bảng xem số dư, thân các đường của bảng mức hoa hồng, bộ vẽ ảnh biên nhận, các bài Hướng dẫn.
- Các dòng ghi C ở bảng trên.

## Phụ lục

- `phu-luc-1-may-chu-tien.md`: 33 đường có tiền, hàm nguồn, cổng quyền, bảng «sự thật về tiền».
- `phu-luc-2-giao-dien-nhan.md`: từng màn theo vai, nhãn nguyên văn, bảng «mỗi khái niệm, các nhãn đang dùng».
- `phu-luc-3-lenh-nut-theo-vai.md`: khoảng 50 lệnh, bảng «Lệnh × Vai» 28 dòng, mục riêng của Đối tác.
