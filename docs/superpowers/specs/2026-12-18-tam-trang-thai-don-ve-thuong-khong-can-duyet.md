# Đặc tả ngắn — Vé thông thường không cần người phụ trách duyệt; huy hiệu của đơn hiện tám trạng thái

> Trạng thái: **chủ duyệt 19/12/2026** cùng ADR-0277, nguyên văn: «Điều 1 - a giữ tên đang có, điều 2 -chấp nhận , theo khuyến nghị .» — tức phương án (a) ở câu 1 mục 5 và chấp nhận ở câu 2 mục 5. Tên thứ nhất, thứ hai, thứ sáu trong các ví dụ là «Chưa xác nhận», «Chờ xác nhận», «Hoàn thành». **Đóng băng từ đây.** Bản ba, sau một vòng kiểm sự thật và một vòng thẩm định theo luật. Quyết định: `docs/adr/ADR-0277-ve-thuong-khong-can-duyet-va-tam-trang-thai-don.md`. Khi hai văn bản lệch nhau, ADR thắng.

## 1. Việc gì, cho ai, vì sao

Chiều 18/12, sau khi bản 3.109 (ADR-0276) chạy thật, chủ dự án mô tả lại luồng đơn mong muốn. Nguyên văn phần chính: «(1.1) đối với vai đối tác … đơn không cần xác nhận thủ công bởi người phụ trách mà ở trạng thái "Chờ thanh toán", có nút Thanh toán cho công ty Tour đảo để thanh toán với QR, sau đó vai Kế toán được quyền xác nhận thanh toán và chuyển đơn sang trạng thái Đã thanh toán, lúc này đơn cho phép đối tác xem vé … (2.1) Đơn được tạo bởi vai đối tác sau khi khởi tạo đơn sẽ chuyển sang trạng thái "Chờ xác nhận vé" … Tóm lại, đơn gồm nhiều trạng thái khác nhau: Nháp, Hủy, Chờ thanh toán (với vé thông thường), Chờ duyệt vé (với vé cần duyệt bổ sung như vé Vinpearl có ăn), Đã duyệt vé và chờ thanh toán, Không có vé và hủy đơn, Đã thanh toán, Đã hoàn tiền, Đã hoàn thành.»

Sau khi được đối chiếu với hiện trạng, chủ quyết, nguyên văn: «Tôi quyết (1) - 1a, cần quyết định mới, 2- 2a, theo khuyến nghị, 3- ok đổi thành 8 tên trạng thái». Ba lựa chọn đó là:

- **1a:** vé thông thường của Đối tác không cần người phụ trách duyệt; chốt chặn là Kế toán xác nhận tiền.
- **2a:** chỉ đổi tên hiện trên màn, máy tính ra từ dữ liệu đang có, không đổi cách lưu.
- **3a:** gộp còn tám tên trạng thái.

Chủ hỏi thêm, nguyên văn: «Tại sao đối tác đứng tên trên đơn do nhân viên lập giùm thì không xem được vé, kể cả khi đã trả đủ, điều đó liệu có bất hợp lý ?» Trả lời sau vòng kiểm: đó là điều đã duyệt có chủ ý (ADR-0170 Đ1 mục 1), vì xem vé là đóng dấu vé «đã lộ» và vé đã lộ không trả về kho. Việc này **không** nằm trong quyết định lần này (mục 3).

## 2. Xong khi (ví dụ nhìn thấy được)

- **Ví dụ 1 (vé thường, Đối tác chưa có hạn mức).** Đối tác lập đơn vé không được gạt «Cần kiểm vé», bấm «Gửi đơn». Huy hiệu của đơn ghi **«Chờ thanh toán»**; vé đã được giữ nhưng Đối tác chưa xem được. Bán hàng mở Trang chủ thấy đơn ngay ở thẻ «Đơn chưa có người phụ trách», và có tin «Có đơn mới <mã>, chưa có Hướng dẫn viên» (đọc từ mã, chưa chạy thử). Đối tác bấm «Thanh toán đơn này cho công ty Tour Đảo», chuyển khoản theo mã QR, bấm «Đã chuyển tiền» kèm ảnh biên lai: đơn vẫn «Chờ thanh toán». Kế toán xác nhận khoản nộp đủ: đơn thành **«Đã thanh toán»**, Đối tác xem được vé.
- **Ví dụ 2 (vé cần duyệt).** Quản trị hệ thống đã gạt bật «Cần kiểm vé» cho vé Vinpearl có ăn. Đối tác gửi đơn có vé đó: đơn mang tên thứ hai (**«Chờ xác nhận»** theo phương án a; «Chờ duyệt vé» theo phương án b). Bán hàng bấm «Còn vé, xác nhận đơn»: «Chờ thanh toán». Bấm «Hết vé»: **«Đã huỷ»**, lý do «Hết chỗ».
- **Ví dụ 3 (nhân viên lập, duyệt trả sau).** Bán hàng lập đơn cho một đối tác, bấm «Xác nhận đơn»: «Chờ thanh toán». Kế toán bấm «Duyệt trả sau»: **«Xác nhận và chờ thanh toán»**, vé mở. Đối tác trả hết nợ: «Đã thanh toán». Kế toán bấm «Hoàn thành»: tên thứ sáu (**«Hoàn thành»** theo phương án a; «Đã hoàn thành» theo phương án b).
- **Ví dụ 4 (hoàn tiền).** Đơn đã có tiền bị huỷ: «Đã huỷ». Quản trị duyệt hoàn, Kế toán ghi chi hoàn, không còn khoản hoàn nào chờ chi: **«Đã hoàn tiền»**.
- **Ví dụ 5 (chưa gửi).** Đơn mới lưu, chưa gửi, chưa xác nhận: tên thứ nhất (**«Chưa xác nhận»** theo phương án a; «Nháp» theo phương án b).
- **Ví dụ 6 (bước sau tour).** Hướng dẫn viên bấm «Xác nhận khách đã trả đủ» ở một đơn mà Đối tác chưa nộp tiền về công ty: huy hiệu vẫn «Chờ thanh toán».
- **Quyền:** không đổi ai được làm gì.

## 3. Không làm lần này

- Không mở vé cho Đối tác đứng tên trên đơn do nhân viên lập giùm. Cần quyết định riêng (lý do ở ADR-0277 mục «Không làm»).
- Không đổi cách lưu: cột trạng thái của đơn vẫn ba giá trị; không thêm bảng, không migration.
- Không đổi luật tiền nào: khi nào vé mở, ai xác nhận khoản nộp, «Duyệt trả sau», hoàn tiền giữ nguyên. «Đã thanh toán» dùng lại đúng phép tính đang quyết việc mở vé.
- Không đổi bước «Khách đã trả đủ»: nút, mốc, luật và tên bước giữ nguyên; chỉ huy hiệu không còn hiện tên đó.
- Không đổi tên nút và công tắc; không đổi ba nút lọc ở danh sách Đơn hàng; không đổi câu báo lỗi chuyển trạng thái.
- Không đổi chữ khách đọc (biên nhận, ảnh gửi khách); không đổi phiếu hỗ trợ, sổ công nợ, dải «Đơn của tôi».
- Không đổi luật báo đẩy; không tự huỷ đơn chờ thanh toán lâu; không cho Kế toán lập đơn.

## 4. Loại việc

- [ ] Việc nhỏ.
- [x] Việc lớn (luồng xác nhận đơn; chữ trạng thái; một phép đọc tiền hàng loạt) ⇒ có người kiểm độc lập, đối chiếu với đúng ADR-0277 và tệp này.
- Cần ADR: có, ADR-0277.

## 5. Câu hỏi cho chủ

Hai điều chủ chọn khi duyệt (ADR-0277, mục «Hai điều chủ chọn khi duyệt»):

1. **Ba tên trùng nghĩa với tên đang có.** (a) Giữ «Chưa xác nhận», «Chờ xác nhận», «Hoàn thành», «Đã huỷ» và chỉ thêm bốn tên mới về tiền: không đảo điều chủ chọn 4/11 («Chữ «Nháp» không dùng lại trên giao diện»), không chỗ nào khác phải đổi chữ. (b) Dùng «Nháp», «Chờ duyệt vé», «Đã hoàn thành», «Hủy»: phải đảo điều 4/11, đổi chữ ở nhiều chỗ khác (chưa đếm chính xác), và «Chờ duyệt vé» hiện cả ở đơn chờ vì giờ đón hay phí. Người soạn khuyến nghị (a).
2. **Chấp nhận một chỗ lệch có chủ ý khỏi luật «một khái niệm một tên».** Huy hiệu chi tiết hơn ba nút lọc và các màn phụ (phiếu hỗ trợ, sổ công nợ, dải «Đơn của tôi»). Chấp nhận thì ghi rõ là lệch có chủ ý; không chấp nhận thì phải đổi mọi màn cùng lúc, lớn hơn nhiều. Người soạn khuyến nghị chấp nhận.

## 6. Điều AI tự quyết (chủ bác được)

Theo lời chủ 18/12 «không đụng những gì không được đề cập», mục này không chứa thay đổi hành vi nào và không chứa lựa chọn chữ nào: mọi điều cần quyết nằm trong ADR-0277 để chủ duyệt.
