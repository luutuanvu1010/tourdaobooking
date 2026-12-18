# Đặc tả ngắn — Vé thông thường không cần người phụ trách duyệt; đơn hiện tám trạng thái

> Trạng thái: **đề xuất 18/12/2026**, chờ chủ duyệt cùng ADR-0277. Quyết định: `docs/adr/ADR-0277-ve-thuong-khong-can-duyet-va-tam-trang-thai-don.md`. Khi hai văn bản lệch nhau, ADR thắng.

## 1. Việc gì, cho ai, vì sao

Chiều 18/12, sau khi bản 3.109 (ADR-0276) chạy thật, chủ dự án mô tả lại luồng đơn mong muốn. Nguyên văn phần chính: «(1.1) đối với vai đối tác … đơn không cần xác nhận thủ công bởi người phụ trách mà ở trạng thái "Chờ thanh toán", có nút Thanh toán cho công ty Tour đảo để thanh toán với QR, sau đó vai Kế toán được quyền xác nhận thanh toán và chuyển đơn sang trạng thái Đã thanh toán, lúc này đơn cho phép đối tác xem vé … (2.1) Đơn được tạo bởi vai đối tác sau khi khởi tạo đơn sẽ chuyển sang trạng thái "Chờ xác nhận vé" … Tóm lại, đơn gồm nhiều trạng thái khác nhau: Nháp, Hủy, Chờ thanh toán (với vé thông thường), Chờ duyệt vé (với vé cần duyệt bổ sung như vé Vinpearl có ăn), Đã duyệt vé và chờ thanh toán, Không có vé và hủy đơn, Đã thanh toán, Đã hoàn tiền, Đã hoàn thành.»

Sau khi được đối chiếu với hiện trạng, chủ quyết, nguyên văn: «Tôi quyết (1) - 1a, cần quyết định mới, 2- 2a, theo khuyến nghị, 3- ok đổi thành 8 tên trạng thái». Ba lựa chọn đó là:

- **1a:** vé thông thường của Đối tác không cần người phụ trách duyệt; chốt chặn là Kế toán xác nhận tiền.
- **2a:** chỉ đổi tên hiện trên màn, máy tính ra từ dữ liệu đang có, không đổi cách lưu.
- **3a:** gộp còn tám tên trạng thái.

Chủ hỏi thêm, nguyên văn: «Tại sao đối tác đứng tên trên đơn do nhân viên lập giùm thì không xem được vé, kể cả khi đã trả đủ, điều đó liệu có bất hợp lý ?» Người soạn đề xuất Đ3 để trả lời; chủ chưa quyết điều này.

## 2. Xong khi (ví dụ nhìn thấy được)

- **Ví dụ 1 (vé thường, Đối tác chưa có hạn mức).** Đối tác lập đơn vé không được gạt «Cần kiểm vé», bấm «Gửi đơn». Đơn hiện **«Chờ thanh toán»**; vé đã được giữ nhưng Đối tác chưa xem được. Bán hàng mở Trang chủ thấy đơn ngay ở thẻ «Đơn chưa có người phụ trách». Đối tác bấm «Thanh toán đơn này cho công ty Tour Đảo», chuyển khoản theo mã QR, bấm «Đã chuyển tiền» kèm ảnh biên lai: đơn vẫn «Chờ thanh toán». Kế toán xác nhận khoản nộp đủ: đơn thành **«Đã thanh toán»**, Đối tác xem được vé.
- **Ví dụ 2 (vé cần duyệt).** Quản trị hệ thống đã gạt bật «Cần kiểm vé» cho vé Vinpearl có ăn. Đối tác gửi đơn có vé đó: đơn hiện **«Chờ duyệt vé»**. Bán hàng bấm «Còn vé, xác nhận đơn»: đơn thành «Chờ thanh toán». Bấm «Hết vé»: đơn thành **«Đã huỷ»**, lý do «Hết chỗ».
- **Ví dụ 3 (nhân viên lập, duyệt trả sau).** Bán hàng lập đơn cho một đối tác, bấm «Xác nhận đơn»: «Chờ thanh toán». Kế toán bấm «Duyệt trả sau»: đơn thành **«Xác nhận và chờ thanh toán»**, vé mở. Đối tác trả hết nợ: «Đã thanh toán». Kế toán bấm «Hoàn thành»: **«Đã hoàn thành»**.
- **Ví dụ 4 (hoàn tiền).** Đơn đã có tiền bị huỷ: «Đã huỷ». Quản trị duyệt hoàn, Kế toán ghi chi hoàn, không còn khoản hoàn nào chờ chi: **«Đã hoàn tiền»**.
- **Ví dụ 5 (chưa gửi).** Đơn mới lưu, chưa gửi, chưa xác nhận: **«Nháp»**.
- **Ví dụ 6 (Đ3, nếu chủ duyệt).** Bán hàng B lập giùm đơn đứng tên Đối tác A. Trước khi đủ tiền, A mở đơn thấy câu vé còn khoá. Khi đủ tiền, A xem và gửi được vé. Đối tác C không thấy đơn. A vẫn không sửa, không huỷ được đơn.
- **Quyền:** Đ1 và Đ2 không đổi ai được làm gì. Đ3 thêm đúng một việc: Đối tác là bên đặt của đơn xem và gửi vé của đơn đó.

## 3. Không làm lần này

- Không đổi cách lưu: cột trạng thái của đơn vẫn ba giá trị; không thêm bảng, không migration.
- Không đổi luật tiền nào: khi nào vé mở, ai xác nhận khoản nộp, «Duyệt trả sau», hoàn tiền giữ nguyên. «Đã thanh toán» dùng đúng phép tính đang quyết việc mở vé.
- Không đổi tên nút («Xác nhận đơn», «Gửi kiểm vé», «Còn vé, xác nhận đơn», «Hết vé», «Lưu đơn (chưa xác nhận)», «Xác nhận khách đã trả đủ», «Hoàn thành»), không đổi công tắc «Cần kiểm vé».
- Không đổi ba nút lọc ở danh sách Đơn hàng; chưa lọc theo tám trạng thái.
- Không đổi chữ khách đọc (biên nhận, ảnh gửi khách).
- Không tự huỷ đơn chờ thanh toán lâu, không nhắc nợ tự động.
- Không cho Kế toán lập đơn; không gộp bước «Lưu» và «Xác nhận đơn» của nhân viên.
- Không mở vé cho người quản lý tổ chức hay thành viên tổ chức qua Đ3.

## 4. Loại việc

- [ ] Việc nhỏ.
- [x] Việc lớn (luồng xác nhận đơn, chữ trạng thái trên mọi màn, quyền xem vé) ⇒ có người kiểm độc lập, đối chiếu với đúng ADR-0277 và tệp này.
- Cần ADR: có, ADR-0277 (đảo hai điều của ADR-0276 đã duyệt; sửa nhãn do các ADR cũ chốt; Đ3 chạm quyền).

## 5. Câu hỏi cho chủ

Đã hỏi và chủ đã trả lời (mục 1). Còn một điều chủ quyết khi duyệt: có duyệt Đ3 hay không.

## 6. Điều AI tự quyết (chủ bác được)

Theo lời chủ 18/12 «không đụng những gì không được đề cập», mục này không chứa thay đổi hành vi nào. Mọi điều cần quyết đã nằm trong ADR-0277 để chủ duyệt. Hai chỗ người soạn chọn chữ khác lời chủ, nêu rõ trong ADR:

- Trạng thái thứ bảy ghi **«Đã huỷ»** (chủ viết «Hủy»), vì «Huỷ» đang là tên nút. Chủ muốn «Hủy» thì ghi khi duyệt.
- Trạng thái thứ hai ghi **«Chờ duyệt vé»** như chủ chọn, dù nút và công tắc đang dùng chữ «kiểm vé». Muốn một chữ thống nhất thì đổi thành «Chờ kiểm vé» khi duyệt.
