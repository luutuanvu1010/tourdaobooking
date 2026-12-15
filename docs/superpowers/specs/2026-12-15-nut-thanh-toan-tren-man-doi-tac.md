# Nút «Thanh toán đơn này cho công ty Tour Đảo» luôn có trên màn hình của đối tác

> Trạng thái: **chờ chủ duyệt** (15/12/2026). Chưa có dòng mã nào. Lời chủ 15/12, nguyên văn: «tức bất kỳ đối tác nào tạo đơn , hoặc vai nội bộ tạo đơn giùm đối tác, thì trong bảng điều khiển , màn hình hiển thị của đối tác luôn phải hiển thị nút này».

## 1. Việc gì, cho ai, vì sao
Đối tác cần thấy và trả được tiền cho mọi đơn đứng tên mình, dù đơn do họ tự lập hay nhân viên Tour Đảo lập giùm. Hôm nay có ba chỗ hở:
- **Đơn nhân viên lập giùm:** đối tác không thấy đơn trong danh sách và không mở được, vì ô xem đơn của Đối tác tính theo người lập (ADR-0246 đã ghi nhận, để ngoài phạm vi). Không có đơn nên không có nút.
- **Đơn đứng tên tổ chức, người quản lý tổ chức xem:** máy chủ cho xem phiếu nhưng trang đơn giấu nút (`web/order.ts` gọi `xemDuocPhieuCongNo` thiếu cờ người quản lý). Đây là lỗi.
- **Danh sách đơn của đối tác:** không có nút; phải mở từng đơn rồi cuộn xuống cuối khối «Hoa hồng của bạn».

## 2. Xong khi
1. Bán hàng lập giùm đối tác A (có tài khoản) một đơn 740.000 đ, hoa hồng 96.000 đ, rồi xác nhận. A đăng nhập: thấy đơn trong danh sách, có nút; bấm nút thấy phiếu «Công nợ còn lại 644.000 đ» và mã QR đúng 644.000 đ; bấm «Đã chuyển tiền» kèm biên lai được, Kế toán xác nhận như hôm nay.
2. A tự lập đơn và đơn đã xác nhận: nút có ở danh sách và ở trang đơn.
3. Người quản lý tổ chức B mở đơn đứng tên B: thấy nút, xem được phiếu và QR.
4. Đơn đã trả đủ: nút vẫn còn, phiếu ghi còn lại 0 đ, không có QR.
5. Đối tác C không thấy, không mở được đơn và phiếu của A. Đơn nháp nhân viên đang soạn cho A thì A chưa thấy.
6. Nhân viên đã ghi «đối tác đã chuyển tiền» và khoản còn chờ: A không ghi thêm được khoản thứ hai (luật hôm nay: mỗi đơn một khoản chờ).

## 3. Không làm lần này
- Đối tác không sửa, không huỷ được đơn nhân viên lập giùm; chỉ xem và trả tiền.
- Không đổi ai thấy nút ở phía nhân viên. Không đổi cách tính công nợ, hoa hồng.
- Người quản lý tổ chức vẫn chỉ xem phiếu, chưa tự bấm «Đã chuyển tiền» (ADR-0213); văn phòng ghi thay như ADR-0246.
- Bên đặt chưa có tài khoản thì không có màn hình để hiện; văn phòng làm thay như hôm nay.

## 4. Loại việc
- [x] Việc lớn (quyền xem đơn, xem tiền) ⇒ có người kiểm độc lập. Dự kiến không cần migration.
- Cần ADR: có, một ADR ngắn mở rộng ADR-0014 (Đối tác xem đơn «của mình»), ADR-0182 Đ2 mục 2, ADR-0246 Đ1. Soạn sau khi chủ duyệt trang này.
- Kernel 18: dòng quyền. **Đối chiếu:** Oracle — khách hàng xem mọi đơn và công nợ của chính tài khoản mình, không phụ thuộc người nhập đơn; MWG — một người một hồ sơ, mọi kênh cùng thấy một đơn. Chọn: «của mình» với Đối tác = mình lập **hoặc** mình là bên đặt (đơn đã gửi lên Tour Đảo), dùng lại khuôn cờ người quản lý sẵn có của ADR-0213, không thêm ô quyền.

## 5. Câu hỏi cho chủ
1. **Thành viên thường của một tổ chức, tự lập đơn thay mặt tổ chức: có thấy nút không?** Phiếu cho họ biết giá tổ chức được hưởng, tức suy ra hoa hồng; ADR-0213 hiện chỉ để người quản lý thấy công nợ tổ chức. **Khuyến nghị: không**, chỉ người quản lý thấy. Chọn «có» thì đúng chữ «bất kỳ đối tác nào tạo đơn», đổi lại nhân viên của đại lý biết giá gốc của đại lý.

## 6. Điều AI tự quyết (chủ bác được)
- Đơn chưa xác nhận: giữ câu «Phiếu công nợ có sau khi đơn được xác nhận», chưa hiện nút, vì số tiền chưa chốt và máy chủ chưa cấp phiếu. Đơn đã huỷ: không có nút.
- «Bảng điều khiển» của đối tác hiểu là danh sách Đơn hàng (màn đầu tiên đối tác vào). Nút ở danh sách mở trang đơn và bật sẵn phiếu.
- Trang Đơn hàng đang sát trần dung lượng; nếu vượt thì trình chủ số đo, không tự nới.
- Đối tác thấy đơn lập giùm qua đúng bản dữ liệu đã lọc cho Đối tác hôm nay (không giá vốn). Khi thi công phải soát ghi chú nội bộ và lịch sử của nhân viên, chỗ nào lộ thì ẩn.
- Đơn cũ đã xác nhận đứng tên đối tác cũng hiện ra, không chỉ đơn mới.
