# Đặc tả ngắn: nút «Xoá» hiện đúng người có quyền, và chỉ dẫn bấm được khi xoá bị vướng

**Chủ duyệt 2026-12-08, nguyên văn: «Duyệt cả ba»** — câu 1 có, câu 2 xe để việc sau, câu 3 tên nút «Mở <tên màn>». Phần 1 cần thêm câu duyệt ADR-0244 trước khi nhập bản chính.

Ngày 2026-12-08. Lời chủ: «sửa việc không hiện chức năng Xóa bản ghi với tài khoản có quyền xóa (ví dụ vai Quản trị không nhìn thấy nút xóa đối với đơn hàng), tương tự với bản ghi khác như: tour, xe… Đồng thời với việc xóa, nếu bị vướng không xóa được thì phải có chỉ dẫn cụ thể và nhanh, dễ thao tác để người dùng làm theo để có thể hành động xóa được, cảnh báo an toàn nếu cần».

## 1. Việc gì, cho ai, vì sao

**Đã kiểm 08/12 (chỉ đọc, bản chạy thật):** công tắc «Quyền xoá» của vai Quản trị **đang bật**, và mọi tài khoản Quản trị đã nhận quyền (xem trước bật công tắc: «không đổi», 0 người có thêm). Tức là tài khoản Quản trị THẬT thấy nút «Xoá» (trong menu «⋯» ở trang chi tiết đơn). Chỗ không thấy là chế độ **«Xem như vai trò Quản trị»** của Quản trị hệ thống: chế độ này chỉ mang đúng mã vai, bỏ «Quyền xoá» (`quyenHieuLuc`, `src/shared/xem-nhu-vai.ts`). ADR-0240 mục «Hệ quả chủ cần biết» đã ghi đây là giới hạn chấp nhận («chỉ là hiển thị thiếu, không hở quyền»). Chủ đã hỏi đúng câu này ngày 4/12. Vì vậy phần 1 là **sửa chế độ xem như cho khớp tài khoản thật**, không phải sửa quyền.

**Xe, địa điểm, chuyến xe không có nút «Xoá» theo luật đã duyệt** (ADR-0238 Đ5: Đợt 1 chỉ đơn, hồ sơ, tài khoản, cấu hình gồm dịch vụ «tour»). Xe hôm nay chỉ có «Ngừng dùng». Thêm loại mới phải qua một ADR ngắn (Đ5), vì mỗi loại phải lọc mọi đường đọc.

**Phần 2, chỉ dẫn khi vướng:** máy chủ đã trả câu nêu lý do và tên màn phải tới («Hãy … ở màn «Danh bạ» trước»), nhưng hộp chỉ in chữ: người dùng phải tự đóng hộp, tự tìm màn, tự tìm bản ghi. Đơn hàng còn tệ hơn: «Còn 2 khách trên chuyến chưa chạy xong» không nói làm gì tiếp. Việc này biến mỗi lý do thành **một dòng có nút mở đúng chỗ xử lý**, kèm cảnh báo an toàn ở những lý do chạm tiền, khách đã đi, vé đã gửi.

## 2. Xong khi
- **Xem như:** Quản trị hệ thống bật «Xem như vai trò Quản trị» (công tắc Quản trị đang bật). Mở một đơn chưa có tiền, bấm «⋯», thấy «Xoá». Tắt công tắc Quản trị ⇒ ở chế độ xem như không thấy nữa. Vai có công tắc tắt (Kế toán hôm nay): không thấy. Vai không thể có «Quyền xoá» (Bán hàng, Đối tác, Tài xế, Thực tập, Nhân sự): không thấy.
- **Đơn còn khách trên chuyến:** Quản trị xoá đơn có 2 khách trên chuyến chưa chạy. Hộp hiện: «Còn 2 khách trên chuyến chưa chạy xong. Gỡ khách khỏi chuyến hoặc huỷ chuyến trước.» kèm nút «Mở Điều phối xe» mở ngày đi gần nhất chưa qua của đơn (máy chủ không trả ngày chuyến; thi công 08/12). Không xoá gì.
- **Hồ sơ còn vướng nhiều điều:** Quản trị xoá một đại lý còn 3 đơn chưa xoá và 1 mức hoa hồng riêng. Hộp hiện hai dòng, mỗi dòng một nút: «Mở Đơn hàng» (lọc sẵn theo đại lý đó nếu màn đã có bộ lọc này — chưa kiểm) và «Mở Hoa hồng đối tác». Làm xong hai việc, bấm «Xoá» lại thì qua.
- **Dịch vụ còn vướng:** tương tự, mỗi dòng (giá mùa vụ, ngừng bán theo ngày, luật bán, lô vé…) có nút mở đúng mục của dịch vụ đó.
- **Cảnh báo an toàn** (chữ đỏ, đứng trước nút): đơn có tiền («chỉ Quản trị hệ thống xoá được; đừng huỷ khoản thu để lách»), công nợ chưa quyết toán («quyết toán sai làm lệch sổ; nhờ Kế toán»), vé đã gửi khách hoặc khách đã đi («khách đang cầm vé sẽ không dùng được nữa»).
- Lý do không tự gỡ được (cần Quản trị hệ thống; Quản trị hệ thống cuối cùng): không có nút mở màn, chỉ câu nói rõ nhờ ai.
- Máy chủ không đổi điều kiện xoá nào; mọi nút chỉ mở màn, không tự ghi gì.

## 3. Không làm lần này
Không thêm loại xoá mới (xe, địa điểm, chuyến xe) — nếu chủ muốn, AI soạn ADR riêng (câu 2). Không cho người không có «Quyền xoá» thấy nút. Không đổi điều kiện xoá, không đổi cơ sở dữ liệu. Không tự làm hộ các bước gỡ (trừ chuỗi bỏ lượt quét, huỷ đơn đã có từ 3.79).

## 4. Loại việc
- [x] Việc lớn (chế độ xem như chạm quyền hiệu lực của phiên) ⇒ người kiểm độc lập + người chấm giao diện.
- Cần ADR không: phần 1 sửa câu «giới hạn chấp nhận» của ADR-0240 ⇒ một ADR ngắn sửa đổi (chủ duyệt cùng đặc tả này). Phần 2 không cần ADR.

## 5. Câu hỏi cho chủ
1. **Chế độ «Xem như vai trò» có mang «Quyền xoá» theo công tắc của vai đó không?** Khuyến nghị: **có**. Lý do: xem như dùng để kiểm «nhân viên vai này thấy gì»; hôm nay nó trả lời sai, nên chủ đã ba lần tưởng là lỗi. Mất: Quản trị hệ thống đang xem như cũng bấm Xoá được thật (vốn đã có quyền này).
2. **Xe (và địa điểm) có cần nút «Xoá» không?** Khuyến nghị: **chưa, đặt vào việc sau**: xe đã có «Ngừng dùng» và còn gắn chuyến cũ, giấy tờ; thêm loại xoá mới cần ADR riêng. Nếu chủ cần, AI soạn ADR đó sau khi xong việc này.
3. **Tên nút mở màn** (chưa có ở bảng tham chiếu): khuyến nghị **«Mở <tên màn>»** (ví dụ «Mở Điều phối xe»); phương án khác: «Đi tới <tên màn>», «Xử lý ở <tên màn>».

## 6. Điều AI tự quyết (chủ bác được)
- Mỗi mã vướng khai một đích (màn + bộ lọc theo bản ghi khi màn đó đã có bộ lọc); mã chưa có đích thì chỉ hiện câu, không nút giả. Bài kiểm ép mọi mã vướng phải khai đích hoặc khai «không đích».
- Câu chỉ dẫn và câu cảnh báo mới khai bảng tham chiếu, trạng thái «cho-chon».
- Trang «Đơn hàng» (danh sách) đang ở trần dung lượng; phần chỉ dẫn đặt ở trang chi tiết đơn và các trang khác. Nếu vẫn phải chạm trang danh sách thì xin chủ nới trần riêng.

## Đối chiếu
- **Oracle (quyền ai × thao tác × phạm vi, máy chủ quyết):** chế độ xem như là «giả lập trách nhiệm»; Oracle giả lập đủ các quyền gắn với trách nhiệm đó, nên mang «Quyền xoá» theo công tắc vai là đúng. Máy chủ vẫn hỏi `can()` như cũ.
- **MWG (quy trình đứng, người tuyến đầu làm theo được ngay):** lỗi phải chỉ bước tiếp theo bấm được, không bắt nhân viên nhớ đường; nhưng không tự làm hộ việc chạm tiền.
- **Chọn:** sửa hiển thị và chỉ đường; không mở rộng quyền, không thêm đường ghi.
