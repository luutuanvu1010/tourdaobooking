# ADR-0292 — Phiếu đăng ký đối tác: danh sách hiện họ tên, số điện thoại; tin báo khi có phiếu mới

- **Trạng thái:** **accepted 2026-12-26** — chủ dự án gõ trong khung trò chuyện của phiên nhập các PR của kho nhóm Tdbooking, nguyên văn: **«1 và 2 đều theo khuyến nghị»**, cho hai câu: (1) «PR 6: danh sách phiếu đăng ký hiện thêm gì?», khuyến nghị «hiện họ tên và số điện thoại ở danh sách; email chỉ hiện khi mở phiếu»; (2) «PR 7: ai nhận tin «Có phiếu đăng ký đối tác mới»?», khuyến nghị «Quản lý bán hàng và Quản trị hệ thống, là những người xác minh được phiếu». Văn bản này AI soạn SAU câu trả lời; mục đánh dấu (người soạn) là cách áp do AI chọn.
- **Loại:** việc lớn (dữ liệu cá nhân ai thấy; ai nhận tin). **Cửa:** hai chiều; không migration, không ô quyền mới.
- **Số:** 0292 (26/12/2026: số lớn nhất ở mọi nhánh trên máy là 0291).
- **Quan hệ với quyết định cũ:** **bổ sung** ADR-0207 Đ4 (người duyệt thấy họ tên, số điện thoại, loại, kết luận): thêm **email** khi mở phiếu. **Bổ sung** ADR-0219 (hàng chờ chỉ mã, loại, mốc): thêm họ tên, số điện thoại ở dòng mở được. **Dựa vào** ADR-0036 (màn hình khoá), ADR-0238 (dữ liệu đã xoá không lộ).

## Quyết định

**Đ1 — Danh sách phiếu hiện họ tên và số điện thoại; email chỉ khi mở phiếu.** (người soạn) Máy chủ chỉ trả hai trường này ở dòng mà người xem mở được nội dung: phiếu CHỜ XÁC MINH cho người xác minh, CHỜ DUYỆT cho người duyệt (gồm Nhân sự). Dòng khác không có. Danh sách không bao giờ trả email, số giấy tờ. Hai màn chi tiết (xác minh, duyệt) thêm email.

**Đ2 — Tin «Có phiếu đăng ký đối tác mới» chỉ gửi người xác minh được phiếu:** Quản lý bán hàng, Quản trị hệ thống, ở chuông và màn hình khoá. Bán hàng không nhận (họ không mở được trang phiếu). (người soạn) Hỏi bằng bảng quyền (`registration.verify` và `party.view`), không theo tên vai.

**Đ3 — (người soạn) Tin chỉ có mã phiếu và tên vai trò**, không tên người, không liên hệ. Vai trò đã vào «Dữ liệu đã xoá» thì tin không nêu tên vai, nên bài canh Thùng rác không phải thêm ngoại lệ nào. Chỉ lần gửi đầu; gửi lại sau bổ sung không thêm tin. Phiếu được máy mở tài khoản ngay (ADR-0257) cũng có tin, vì còn bước hậu kiểm do cùng nhóm người làm. Lỗi khi đọc phiếu thì hộp thông báo chỉ thiếu tin này; lỗi khi báo không làm hỏng lệnh gửi phiếu của người đăng ký.

## Đối chiếu

- **Oracle:** quyền theo ai, thao tác, phạm vi dữ liệu, máy chủ quyết (Oracle 4): liên hệ lọc ngay trong câu đọc theo đúng luật của màn chi tiết; module thông báo không đọc bảng của module đăng ký mà nhận qua cổng (Oracle 1).
- **MWG:** mỗi người chỉ thấy và chỉ bị báo việc của mình (T5).
- **Chọn:** hẹp hơn bản của kho nhóm ở hai điểm (email, Bán hàng); không thêm thành phần. Kernel 18: không đổi dòng nào.

## Được và mất

- **Được:** gọi được người đăng ký ngay từ danh sách; phiếu mới không nằm chờ vì không ai biết.
- **Mất:** người xử lý thấy liên hệ của nhiều phiếu một lúc (tối đa 200 dòng), thay vì mở từng phiếu; Nhân sự thấy thêm email khi mở phiếu chờ duyệt. Tin ở lại chuông tới 30 ngày dù phiếu đã xử lý.

## Tiêu chí nghiệm thu

1. Quản lý bán hàng mở danh sách: phiếu chờ xác minh có họ tên, số điện thoại; phản hồi của máy chủ không có email. Nhân sự chỉ thấy hai trường này ở phiếu chờ duyệt.
2. Mở phiếu (xác minh, duyệt): có email.
3. Gửi một phiếu mới: đúng Quản lý bán hàng và Quản trị hệ thống có một tin, bấm mở trang phiếu; Bán hàng, Quản trị, Nhân sự, Kế toán, Đối tác không có.
4. `npm test` xanh, danh sách ngoại lệ của bài canh Thùng rác không dài thêm.
