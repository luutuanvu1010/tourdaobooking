# Đặc tả ngắn: đơn đại lý theo số đại lý phải trả Tour Đảo («Khách đã trả đủ», Kế toán bấm được, cột «Còn thu»)

> Trạng thái: **chủ duyệt 21/12/2026**, nguyên văn: «Duyệt, 1a 2a 3a» (bản 2; câu hỏi 1, 2, 3 đều chọn (a)). Bước kế: ADR-0279 chờ chủ duyệt, rồi mới viết mã. Căn cứ, chủ dự án gõ 21/12/2026, nguyên văn: «khách đã trả đủ, ở đây chúng ta chỉ quan tâm đến số tiền Đối tác phải thanh toán (tùy theo cấp độ đại lý) cho công ty Tour đảo thôi, còn phần biên lai và số tiền khách lẻ phải trả cho đối tác thì không phải là vấn đề quan tâm ( nền tảng hỗ trợ đối tác lập biên lai để cấp cho khách thôi)»; rồi chọn «Ghi và soạn đặc tả». **Bản 2** sửa theo lời chủ cùng ngày, nguyên văn: «Kế toán cũng bấm được Xác nhận khách đã trả đủ, 6 - làm luôn việc hiển thị cột Còn thu ở tất cả các vai đều là phần công nợ còn lại của đại lý với công ty Tour đảo (hiện tại mới chỉ ở vai kế toán là hiển thị đúng)». Sổ việc chờ: `docs/BACKLOG.md` mục 89.

> **Đính chính 21/12/2026 (sau khi chủ duyệt; vòng kiểm độc lập của ADR-0279 tìm ra).** Hai câu ở mục 6 **sai sự thật**: (1) «Phần C không làm ai thấy thêm số mới» — sai: Bán hàng, Hướng dẫn viên, Thực tập sẽ thấy thêm số «đại lý còn nợ Tour Đảo» của đơn, vì số đó tính từ khoản đại lý đã nộp mà hôm nay họ không xem được; (2) dòng máy tự ghi ở phần A «dùng lại cơ chế đã duyệt» — thiếu: mã hôm nay cấm ghi khoản đó kèm bước «Khách đã trả đủ», nên phải mở một nhánh ghi mới. Bản đúng nằm ở ADR-0279 (Đ3 mục 3, Đ1 mục 4), chủ quyết lại ở lần duyệt ADR. Thân đặc tả giữ nguyên như lúc duyệt.

## 1. Việc gì, cho ai, vì sao
Văn phòng đang bấm «Xác nhận khách đã trả đủ» được khi khoản thu bằng **giá bán lẻ**: đó là cách ghi (b1) chủ chọn ngày 12/11 (ADR-0182 Đ2 mục 9). Nhưng người ghi lại ghi số đại lý chuyển về, tức **giá đại lý**. Ngày 21/12, cả 9 đơn đang mở trên bản chạy thật đều đã trả đủ giá đại lý (phiếu «Công nợ với Tour Đảo» còn 0, một đơn còn −10.000 ₫), mà vẫn kẹt ở «Còn thiếu …», số thiếu đúng bằng phần hoa hồng. Việc này gồm ba phần, cùng một nguyên tắc «với đơn đại lý, Nền tảng theo dõi số đại lý phải trả Tour Đảo»:
- **Phần A.** Đơn đại lý qua bước «Khách đã trả đủ» ngay khi đại lý đã trả đủ giá đại lý. Lúc bấm, máy tự ghi phần chênh là «khách đã trả đại lý» (dùng lại cơ chế «Khách đã trả bạn X ₫» đã duyệt 13/11), nên sổ vẫn về 0 và Tour Đảo không trả hoa hồng hai lần.
- **Phần B.** Kế toán cũng bấm được «Xác nhận khách đã trả đủ».
- **Phần C.** Cột «Còn thu» của đơn đại lý hiện **công nợ còn lại của đại lý với Tour Đảo** cho mọi vai, như Kế toán đang thấy (ADR-0226).

## 2. Xong khi (ví dụ nhìn thấy được)
- **A1 (đơn thật TD-20261215-0013):** phải thu 2.000.000 ₫, hoa hồng 300.000 ₫, giá đại lý 1.700.000 ₫, đại lý đã trả Tour Đảo 1.700.000 ₫, khoản thu đang ghi 1.700.000 ₫. Mở đơn thấy nút «Xác nhận khách đã trả đủ» bấm được, không còn câu «còn nợ 300.000 ₫». Hộp hỏi lại báo máy sẽ ghi thêm 300.000 ₫ khách đã trả đại lý. Bấm xong: đã thu 2.000.000 ₫, sổ ghi hoa hồng 300.000 ₫, Sổ công nợ của đại lý ở đơn này về **0**.
- **A2 (đại lý chưa trả đủ):** cũng đơn đó nhưng đại lý mới trả 1.000.000 ₫. Nút tắt, câu báo nói đại lý còn phải trả Tour Đảo **700.000 ₫**, không nói «còn thiếu» theo giá bán lẻ.
- **A3:** đơn không phải đơn đại lý giữ nguyên như hôm nay.
- **B1 (quyền):** tài khoản Kế toán mở đơn A1 thấy nút và bấm được; sau đó vẫn bấm «Hoàn thành» như cũ. Quản trị, Quản trị hệ thống, hướng dẫn viên đang phụ trách vẫn bấm được. Bán hàng, Thực tập, Đối tác vẫn **không**.
- **C1 (danh sách Đơn hàng, Trang chủ):** đơn A2 hiện «Còn thu» **700.000 ₫** với Bán hàng, Quản trị, Quản trị hệ thống, Kế toán, và với chính đại lý của đơn (hôm nay ngoài Kế toán, các vai khác thấy 1.000.000 ₫ theo giá bán lẻ). Đơn đã trả đủ giá đại lý hiện 0. Tour Đảo nợ lại thì hiện nhãn «Tour Đảo cần trả lại đối tác» như Kế toán đang thấy.
- **C2:** đơn chưa xác nhận thì cột để trống vì chưa có giá đại lý (như Kế toán hôm nay). Ai xem được đơn nào giữ nguyên: đại lý chỉ thấy số của đơn mình.

## 3. Không làm lần này
Không đổi cách đại lý tự gửi «Đã chuyển tiền», biên nhận gửi khách, công thức Công nợ đại lý (ADR-0182 Đ1). Không sửa các đơn đã qua «Khách đã trả đủ». Không đổi các luật chặn khác (thiếu nhà cung cấp, khoản đang đối chiếu, cọc trả sau còn ở tay đại lý). Không đổi cột «Tổng» và khối tiền ở trang chi tiết đơn (vẫn theo giá bán lẻ, cạnh đó đã có phiếu công nợ). Không bỏ dòng «còn … chưa nộp về công ty» bằng đúng hoa hồng hiện tạm trước bước «Khách đã trả đủ».

## 4. Loại việc
- [x] **Việc lớn (tiền, quyền)** ⇒ có người kiểm độc lập, thêm kịch bản e2e, chạy kịch bản trình duyệt cho danh sách Đơn hàng. Không cần migration (dự kiến).
- **Cần một ADR mới** do chủ duyệt, ba điều, kèm trang ghép: (Đ1) điều kiện «Khách đã trả đủ» của đơn đại lý, bổ sung ADR-0182 Đ2 mục 9; (Đ2) Kế toán bấm được, **đổi lựa chọn của chủ ngày 30/9** («Bán hàng, Kế toán không», ADR-0025 đ2); (Đ3) cột «Còn thu», mở rộng ADR-0226 Đ1 từ Kế toán sang mọi vai.
- **Xây trên lỗ đang hở: HC-5.19** (chủ đã chấp nhận rủi ro 22/11/2026). Không chạm HC-4.2.

## 5. Câu hỏi cho chủ
1. **Phần A áp cho cả đơn trả sau?** (a) Có. **Khuyến nghị (a):** cùng nguyên tắc; 8 trong 9 đơn đang kẹt là đơn trả sau. (b) Chỉ đơn trả trước.
2. **Khi Tour Đảo đang nợ lại đại lý** (ví dụ TD-20261218-0014 còn −10.000 ₫): (a) Vẫn cho bấm, khoản Tour Đảo nợ hiện ở Sổ công nợ để Kế toán trả. **Khuyến nghị (a):** đại lý đã trả đủ, giữ đơn lại không chặn được lỗi nào. (b) Chặn tới khi Kế toán xử lý xong.
3. **Màn «Việc của tôi» của hướng dẫn viên** có số «Còn lại» và câu nhắc thu tiền lúc check-in, dùng để thu tiền mặt của khách tại chỗ: (a) Giữ số khách còn phải trả ở riêng màn này. **Khuyến nghị (a):** đổi sang nợ đại lý thì hướng dẫn viên không còn biết phải thu của khách bao nhiêu. (b) Đổi luôn sang nợ đại lý.

## 6. Điều AI tự quyết (chủ bác được)
- «Đơn đại lý» và số nợ dùng đúng định nghĩa và hàm của ADR-0182 Đ1; phần C dùng lại đường Kế toán đang dùng (ADR-0226 Đ4, Đ5), không viết công thức thứ hai.
- Dòng máy tự ghi ở phần A: người thu là bên đặt, cùng **một lô** với bước «Khách đã trả đủ»; số do máy chủ tính, không nhận số từ trình duyệt.
- Phần B: mở ô quyền cho Kế toán ở mọi đơn (ô quyền không chia theo loại đơn). Kế toán bấm cả hai bước thì nhật ký vẫn ghi từng lần bấm, không thêm bước soát riêng.
- Phần C không làm ai thấy thêm số mới: nhân viên xem được tiền của một đơn cũng đã xem được hoa hồng của đơn đó (hai ô quyền cùng phạm vi), nên tự tính ra được giá đại lý; đại lý thì đã xem được phiếu công nợ của đơn mình. Tài khoản lai Kế toán + Đối tác của dữ liệu cũ đi đường cũ (ADR-0226 Đ1).
- Chữ: dùng nhãn đã chốt («Đối tác nợ Tour Đảo», «Tour Đảo cần trả lại đối tác», «Khách đã trả bạn X ₫»); chủ xem ảnh thật trước khi nhập.

## Đối chiếu
- **Theo Oracle:** mỗi số tiền một hàm (Oracle 1): nút, câu báo và cột cùng đọc hàm Công nợ đại lý. Quyền là ai × thao tác × phạm vi, máy chủ quyết (Oracle 4): phần B sửa một ô của bảng quyền, phần C do máy chủ chọn số gửi về. Oracle muốn tách người ghi và người chốt; phần B gộp hai bước vào tay Kế toán.
- **Theo MWG:** đúng quy mô: dùng lại cơ chế đã chạy, không thêm loại dòng sổ, không dựng lại (b2) mà chủ đã loại.
- **Kernel 18:** chạm dòng 4 (quyền), 9 (luồng, giữ, duyệt), 13 (hình chiếu tiền); tờ khai không phải sửa.
- **Chọn:** sửa ở điều kiện của bước và ở số máy chủ gửi về, giữ nguyên sổ. Lệch Oracle ở phần B là có chủ ý theo lời chủ: với đơn đại lý, bước «Khách đã trả đủ» nay dựa trên khoản đại lý nộp mà Kế toán đã xác nhận, nên Kế toán là người biết rõ nhất. Lỗi thật việc này chặn: đơn đã trả đủ bị kẹt, câu «chờ đối tác thanh toán» sai sự thật, mỗi vai thấy một số «Còn thu» khác nhau.
