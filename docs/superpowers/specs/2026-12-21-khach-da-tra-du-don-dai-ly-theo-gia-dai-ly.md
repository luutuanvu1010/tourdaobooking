# Đặc tả ngắn: đơn đại lý bấm «Xác nhận khách đã trả đủ» khi đại lý đã trả đủ giá đại lý

> Trạng thái: **chờ chủ duyệt** (soạn 21/12/2026). Căn cứ, chủ dự án gõ 21/12/2026, nguyên văn: «khách đã trả đủ, ở đây chúng ta chỉ quan tâm đến số tiền Đối tác phải thanh toán (tùy theo cấp độ đại lý) cho công ty Tour đảo thôi, còn phần biên lai và số tiền khách lẻ phải trả cho đối tác thì không phải là vấn đề quan tâm ( nền tảng hỗ trợ đối tác lập biên lai để cấp cho khách thôi)»; rồi chọn «Ghi và soạn đặc tả». Sổ việc chờ: `docs/BACKLOG.md` mục 89.

## 1. Việc gì, cho ai, vì sao
Văn phòng đang bấm «Xác nhận khách đã trả đủ» được khi khoản thu bằng **giá bán lẻ**: đó là cách ghi (b1) chủ chọn ngày 12/11 (ADR-0182 Đ2 mục 9). Nhưng người ghi lại ghi số đại lý chuyển về, tức **giá đại lý**. Ngày 21/12, cả 9 đơn đang mở trên bản chạy thật đều đã trả đủ giá đại lý (phiếu «Công nợ với Tour Đảo» còn 0, một đơn còn −10.000 ₫), mà vẫn kẹt ở «Còn thiếu …», số thiếu đúng bằng phần hoa hồng. Việc này cho phép đơn đại lý qua bước đó ngay khi đại lý đã trả đủ giá đại lý. Lúc bấm, máy tự ghi phần chênh là «khách đã trả đại lý», tức dùng lại cơ chế «Khách đã trả bạn X ₫» đã duyệt 13/11. Nhờ vậy sổ vẫn về 0 và Tour Đảo không trả hoa hồng hai lần.

## 2. Xong khi (ví dụ nhìn thấy được)
- **Ví dụ 1 (đơn thật TD-20261215-0013):** phải thu 2.000.000 ₫, hoa hồng 300.000 ₫, giá đại lý 1.700.000 ₫, đại lý ATA3 đã trả Tour Đảo 1.700.000 ₫, khoản thu đang ghi 1.700.000 ₫. Quản trị mở đơn và thấy nút «Xác nhận khách đã trả đủ» bấm được, không còn câu «Còn thiếu 300.000 ₫». Hộp hỏi lại báo máy sẽ ghi thêm 300.000 ₫ khách đã trả đại lý. Bấm xong: đã thu 2.000.000 ₫, sổ ghi hoa hồng 300.000 ₫ cho ATA3, Sổ công nợ của ATA3 ở đơn này về **0**, phiếu công nợ vẫn còn **0**.
- **Ví dụ 2 (đại lý chưa trả đủ):** cũng đơn đó nhưng đại lý mới trả 1.000.000 ₫, tức công nợ còn 700.000 ₫. Nút vẫn tắt, câu báo nói đại lý còn phải trả Tour Đảo 700.000 ₫. Câu không nói «còn thiếu» theo giá bán lẻ.
- **Ví dụ 3 (đơn không phải đơn đại lý):** giữ nguyên như hôm nay, vẫn so khoản thu với giá bán lẻ.
- **Ví dụ 4 (đơn trả sau, như TD-20261210-0002):** công nợ còn 0 thì không còn câu sai «Đơn trả sau còn nợ 86.000 ₫ — chờ đối tác thanh toán»; nút bấm được như ví dụ 1.
- **Quyền:** không đổi. Người bấm được vẫn là Quản trị, Quản trị hệ thống, hướng dẫn viên đang phụ trách đơn; Kế toán vẫn chỉ bấm «Hoàn thành».

## 3. Không làm lần này
Không đổi cách đại lý tự gửi «Đã chuyển tiền». Không đổi biên nhận gửi khách. Không đổi công thức Công nợ đại lý (ADR-0182 Đ1). Không sửa các đơn đã qua «Khách đã trả đủ». Không bỏ dòng «còn … chưa nộp về công ty» bằng đúng hoa hồng, hiện tạm từ lúc xác nhận tới «Khách đã trả đủ» (nợ cũ của ADR-0182). Không đổi các luật chặn khác (thiếu nhà cung cấp, khoản đang đối chiếu, cọc trả sau còn ở tay đại lý).

## 4. Loại việc
- [x] **Việc lớn (tiền)** ⇒ có người kiểm độc lập, thêm kịch bản e2e. Không cần migration (dự kiến, kiểm lại lúc lập kế hoạch).
- **Cần ADR mới** do chủ duyệt: đổi điều kiện «Khách đã trả đủ» của đơn đại lý mà ADR-0182 Đ2 mục 9 (lỗi C1) đã giải thích. ADR mới bổ sung ADR-0182, không sửa nó.
- **Xây trên lỗ đang hở: HC-5.19** (diễn tập khôi phục chưa đủ; chủ đã chấp nhận rủi ro 22/11/2026). Không chạm HC-4.2, vì đây không phải bút toán điều chỉnh.

## 5. Câu hỏi cho chủ
1. **Áp cho cả đơn trả sau?** (a) Có, cho mọi đơn đại lý. **Khuyến nghị (a):** cùng một nguyên tắc, và 8 trong 9 đơn đang kẹt là đơn trả sau. (b) Chỉ đơn trả trước.
2. **Khi Tour Đảo đang nợ lại đại lý** (công nợ âm, ví dụ TD-20261218-0014 còn −10.000 ₫): (a) Vẫn cho bấm; khoản Tour Đảo nợ hiện ở Sổ công nợ để Kế toán trả. **Khuyến nghị (a):** đại lý đã trả đủ, giữ đơn lại không chặn được lỗi nào. (b) Chặn tới khi Kế toán xử lý xong khoản dư.

## 6. Điều AI tự quyết (chủ bác được)
- «Đơn đại lý» dùng đúng định nghĩa của ADR-0182 Đ1 mục 1; công nợ đọc từ phần «Công nợ đại lý» sẵn có, không viết công thức thứ hai.
- Dòng máy tự ghi: người thu là bên đặt, hình thức «Khác», ghi trong **cùng một lô** với bước «Khách đã trả đủ» (một câu hỏng thì không ghi gì). Số tiền do máy chủ tính, không nhận số từ trình duyệt.
- Chữ trong hộp hỏi lại dùng khái niệm đã chốt «Khách đã trả bạn X ₫», viết theo ngôi văn phòng. Chủ xem ảnh thật trước khi nhập.

## Đối chiếu
- **Theo Oracle:** mỗi số tiền một hàm (Oracle 1): điều kiện mới đọc đúng hàm Công nợ đại lý, không tính lại ở màn hình. Đổi trạng thái qua một lệnh có kiểm luật, một lô ghi, có nhật ký (Oracle 2).
- **Theo MWG:** đúng quy mô: dùng lại cơ chế «Khách đã trả bạn X ₫» đã chạy từ 13/11, không thêm loại dòng sổ, không đổi mô hình sổ, không dựng lại (b2) mà chủ đã loại.
- **Kernel 18:** chạm dòng 9 (luồng, giữ, duyệt) và dòng 13 (hình chiếu tiền); tờ khai không phải sửa.
- **Chọn:** sửa ở điều kiện của bước, giữ nguyên sổ. Lỗi thật mà việc này chặn: đơn đã trả đủ bị kẹt, và câu «chờ đối tác thanh toán» nói sai sự thật.
