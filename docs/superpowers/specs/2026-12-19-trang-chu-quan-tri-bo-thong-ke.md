# Đặc tả ngắn: Trang chủ của Quản trị bỏ thống kê, ẩn lưới lối tắt điện thoại, dải đơn chờ xác nhận màu đỏ (19/12/2026)

> Trạng thái: **chủ duyệt 19/12/2026**, nguyên văn: «Duyệt, 1a và 2a» (câu hỏi 1 chọn (a), câu hỏi 2 chọn (a)). Căn cứ: câu chủ gõ 19/12/2026, nguyên văn: «1- Chỉ vai riêng quản trị, nếu 1 người có nhiều vai thì chỉ cần có vai quản trị là cũng được coi là nằm trong phạm vi điều chỉnh, 2- Ok , 3- ok theo khuyến nghị». Ảnh thật trước/đề xuất chụp trên máy thử (chỉ nằm trên máy, ADR-0215 Đ3).

## 1. Việc gì, cho ai, vì sao
Người giữ quyền Quản trị mở Trang chủ để xử lý việc, không để xem doanh thu của riêng mình. Ba đổi chỉ đổi hiển thị, không đổi dữ liệu, quyền hay tiền: (1) tài khoản có quyền **Quản trị** (`ADMIN`, kể cả khi kèm quyền khác) không còn phần thống kê, danh sách việc đang chờ lên đầu; (2) lưới lối tắt trên Trang chủ điện thoại được ẩn để lấy chỗ; (3) dải «N đơn chờ xác nhận» tô đỏ để nổi bật.

## 2. Xong khi
- **Ý 1, máy tính 1280:** tài khoản Quản trị (một mình, hoặc Quản trị + Bán hàng, hoặc Quản trị + Quản trị hệ thống) mở Trang chủ: không còn thẻ «Doanh thu của tôi · tuần này» và biểu đồ tuần; «Đang chờ bạn» (và «Cần xem lại» khi có) ở cột trái như nay, cột phải chỉ còn «Đơn đi».
- **Ý 1, điện thoại 390:** cùng tài khoản: không còn bốn ô số («Còn thiếu», «Doanh thu của tôi», «Đơn nháp», «Chưa phụ trách»); ngay dưới ô tìm là dải «N đơn chờ xác nhận», sau đó là danh sách việc (xem câu hỏi 2), «Cần xem lại», rồi «Đơn đi».
- **Ý 1, người không đổi:** tài khoản chỉ Quản trị hệ thống (không kèm Quản trị), Bán hàng, Kế toán, Quản lý bán hàng: Trang chủ giống hệt hôm nay ở cả hai khổ.
- **Ý 2, điện thoại 390:** người thuộc phạm vi ở câu hỏi 1 không còn thấy hàng ô «Danh bạ · Điều phối xe · Xe · Tất cả»; thanh dưới (tự chọn nút, ADR-0187) giữ nguyên. Máy tính không đổi (thẻ lối tắt máy tính vẫn còn).
- **Ý 3:** có đơn chờ xác nhận thì dải ở điện thoại («2 đơn chờ xác nhận ›») và dải việc gấp ở máy tính («2 đơn chờ xác nhận», nút «Xem đơn chờ xác nhận») có nền hồng nhạt, viền và chữ đỏ, dùng đúng bộ màu nguy hiểm đã có (không thêm màu). Không có đơn chờ thì không có dải. Số đơn vẫn do máy chủ đếm theo quyền từng người; chữ trên dải giữ nguyên.
- `npm test`, `npm run typecheck` xanh; bản chép mới của kịch bản Chrome Trang chủ chạy xanh ở 390 và 1280; người chấm giao diện chấm ảnh; chủ duyệt ảnh sau.

## 3. Không làm lần này
- Không thêm dải mới cho đơn Trả sau quá hạn trả: Trang chủ hiện chưa có dải nào như vậy; làm là tính năng mới.
- Không tô đỏ các dòng trong «Đang chờ bạn», không đổi cách đếm, ngưỡng 2 giờ hay hạn 15 phút.
- Không đổi chữ trạng thái: «đơn chờ xác nhận» đã trùng tên số 2 của ADR-0277 Đ2 («Chờ xác nhận»); Đ2 chưa vào bản chính (tạm rút ngày 19/12), khi Đ2 vào thì đối chiếu lại.
- Không đổi Trang chủ của người không thuộc phạm vi; không đổi «Duyệt trả sau khi thiếu vé» (phiên khác).

## 4. Loại việc
- [x] Việc nhỏ (giao diện, không dữ liệu, không quyền, không tiền).
- Một điểm chạm hàng rào: luật giao diện bắt hỏi bảng quyền (`can(…)`), nhưng ý 1 chủ định nghĩa bằng **chính quyền Quản trị**, nên phải thêm một dòng ngoại lệ có lý do vào bài canh `src/giao-dien-hoi-bang-quyen.test.ts` (như ngoại lệ ADR-0198 đã có). Đây là nới hàng rào một chỗ, chỉ cho một hàm thuần đặt ở `src/shared/` ⇒ có người kiểm độc lập soát riêng dòng đó. Không cần ADR (đổi hiển thị, quay lại được).

## 5. Câu hỏi cho chủ
1. **Ẩn lưới lối tắt điện thoại cho ai?** (a, khuyến nghị) **chỉ tài khoản có Quản trị**, cùng phạm vi ý 1: họ không mất lối vào trang nào, vì các trang trong lưới đều có ở tab «Thiết lập» hoặc trang «Tôi». (b) mọi tài khoản: Quản lý bán hàng và Kế toán mất lối duy nhất tới «Dịch vụ & giá» trên điện thoại. (c) giữ lại mỗi ô «Tất cả».
2. **Điện thoại của Quản trị có hiện danh sách «Đang chờ bạn» không?** Hôm nay danh sách này chỉ có ở máy tính; điện thoại dùng bốn ô số thay. (a, khuyến nghị) **có**: bỏ ô số mà không có danh sách thì Quản trị mất số «Chưa phụ trách», «Còn thiếu» trên điện thoại; tôi dựng kiểu dòng cho khổ điện thoại theo đúng dòng máy tính. (b) không: điện thoại chỉ còn dải đơn chờ, «Cần xem lại», «Đơn đi».

## 6. Điều AI tự quyết (chủ bác được)
- Ý 3 tô đỏ **cả hai dải** (điện thoại và máy tính) bằng ba màu nguy hiểm đã có (nền, viền, chữ, độ tương phản 8:1); nút «Xem đơn chờ xác nhận» giữ màu nút chính.
- Ý 1 dùng thứ tự trang sẵn có, không thêm khối mới; máy tính giữ thẻ lối tắt.
- Nói một lần (P18): sau việc này, Trang chủ của tài khoản **chỉ Quản trị hệ thống** sẽ khác tài khoản **Quản trị + Quản trị hệ thống** (luật cũ của kịch bản ẩn/hiện theo quyền đòi hai bên giống hệt); tài khoản của chủ nếu có quyền Quản trị cũng mất phần thống kê.
- Phát hiện, không sửa: chữ «Đơn nháp» vẫn còn ở ô số điện thoại và dòng «Đang chờ bạn», trong khi bảng tham chiếu đã bỏ chữ «Nháp» (ADR-0166).
