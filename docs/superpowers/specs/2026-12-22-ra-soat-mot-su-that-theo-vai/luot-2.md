# Rà soát «một sự thật, mỗi vai một góc nhìn» — lượt 2: đơn ngoài phần tiền, xe và tài xế, vé, hồ sơ, tài khoản

Ngày 22/12/2026. Tiếp `README.md` (lượt 1) cùng thư mục; đề bài, cách rà và cách đọc cột «Kiểm» như ở đó.
Mã được rà: bản chính `48615e3f7` (bản chạy thật 3.115). Chỉ đọc mã; **chưa nhìn màn chạy thật, chưa chạy bài kiểm nào**.

Lời chủ dự án 22/12 sau lượt 1 (nguyên văn): «Bạn hiểu đúng, cứ rà tiếp rồi trình bảng chỗ lệch, đồng thời ta nên gom tất cả các vai bên ngoài công ty dạng như : Tài xế đối tác, lễ tân... chung trong 1 nhóm là Đối tác».

## 1. Điều đang đúng

1. Các nút về đơn (Sửa, Xác nhận đơn, Gửi kiểm vé, Gửi đơn, Rút lại, Huỷ, Sửa đưa đón, Đổi khách) theo cờ máy chủ. Đơn nháp chỉ người lập thấy (ADR-0135).
2. Phần xe: 106 đường đối chiếu với nút đều khớp. Các mốc «đã chạy, đã đón, đã trả» lấy từ sự kiện của máy chủ. Giờ hẹn đón đọc thẳng từ đơn, một nguồn. Tài xế không thấy tiền, không thấy khách của chuyến khác. Mười ba điểm khác nhau giữa Tài xế công ty và Tài xế đối tác đều có lý do ghi cạnh mã.
3. Tài khoản: quyền đọc lại ở mỗi yêu cầu nên đổi là có hiệu lực ngay. Dấu «Đã xác minh», huy hiệu trạng thái tài khoản, các nút Đặt lại PIN, Mở khoá, Ngưng dùng cùng luật hai phía. Menu so với đường vào có bài máy ép cho mọi tập quyền.

## 2. Bảng chỗ lệch (đánh mã nối tiếp lượt 1)

### F. Đơn hàng, ngoài phần tiền

| Mã | Điều thấy | Loại | Kiểm | Đứng sau |
|---|---|---|---|---|
| F1 | «Số khách» của một đơn có bốn cách tính: thẻ đơn và đầu trang đơn cộng dồn mọi dịch vụ; khối Hành khách lấy dịch vụ đông nhất; Đơn chờ xác nhận cộng dồn nhưng bỏ em bé; hướng dẫn viên xem theo từng dịch vụ. | hai con số | C | — |
| F2 | Ô «Chưa phụ trách N» ở Trang chủ đếm cả đơn đã qua ngày đi và đã «Hoàn thành», khác số «Chờ nhận» của hướng dẫn viên. Các ô số về đơn mở trang Đơn hàng, trang này áp bộ lọc nhớ từ lần trước nên số và danh sách không khớp. | hai con số | C | — |
| F3 | Chữ «phụ trách» chỉ hai người khác nhau: hướng dẫn viên («Chưa phụ trách», ảnh gửi khách ghi «Nhân viên phụ trách») và Bán hàng («Người phụ trách», «Đơn chưa có người phụ trách»). Hai con số đứng cạnh nhau trên Trang chủ. | một tên hai nghĩa | C | ADR-0276 |
| F4 | Khi công tắc «đối tác không nhập khách» bật, ô «Khách» chứa tên và số của chính đối tác. Chỉ trang đơn biết điều này; danh sách, Trang chủ, nút «Gọi khách» của hướng dẫn viên, dòng «Họ tên khách» trên ảnh vẫn in như người đi tour. | nói sai sự thật | C | ADR-0154; chưa kiểm công tắc trên bản chạy thật |
| F5 | Bên đặt có bảy tên («Bên đặt (đối tác)», «Hồ sơ khách», «Đổi khách»…). Danh sách đơn không có bên đặt cho vai nào: không cột, không tìm, không lọc theo đối tác. | nhiều tên, thiếu | C | — |
| F6 | Hướng dẫn viên không thấy vé và xe đón của đơn mình dẫn. Đối tác đứng tên đơn do văn phòng lập giùm thấy đơn và tiền nhưng không thấy vé, không thấy người phụ trách. | thiếu | Đ (phần vé) | ADR-0170 Đ1 có trước ADR-0271 |
| F7 | Lịch sử của đối tác không có chính việc «Gửi đơn» của họ; «Hết vé» chỉ còn chữ «Công ty huỷ». Mọi vai nội bộ trừ Quản trị hệ thống không thấy ai xác nhận, ai huỷ. | thiếu | C | ADR-0131 |
| F8 | Ảnh «THÔNG BÁO HUỶ ĐƠN» của đơn chưa từng có hướng dẫn viên vẫn in «Đơn khởi tạo thành công và đang chờ hướng dẫn viên nhận khách». | nói sai sự thật | Đ | — |
| F9 | Huy hiệu «Đã xác nhận» không nói gì khi đơn còn thiếu vé; việc cấp vé chạy riêng, lỗi không báo. | nói thiếu | C | ADR-0153 |
| F10 | Câu «Chỉ ‹người lập›, Hướng dẫn viên của đơn hoặc quản trị viên mới được sửa…» trái với quyền thật (hướng dẫn viên không sửa được) và trái câu mà chính hướng dẫn viên đọc. | nói sai sự thật | Đ | — |
| F11 | Nút «Cấp vé» hiện cho mọi người đọc được khối vé khi đơn thiếu vé, không hỏi quyền. Kế toán, và Bán hàng xem đơn không phải của mình, bấm thì máy chủ từ chối. | nút lệch máy chủ | Đ | — |
| F12 | Hàng «Chờ nhận» của hướng dẫn viên không loại đơn đã «Khách đã trả đủ», nên có nút «Nhận» mà bấm bị từ chối. Phát sinh từ khi Kế toán bấm được bước đó sớm. | nút lệch máy chủ | Đ | hệ quả của ADR-0279 Đ2 |
| F13 | Người quản lý tổ chức: thẻ ghi «Chờ xác nhận», trang đơn ghi «Chưa xác nhận» cho cùng một đơn nháp. | hai trạng thái | C | — |
| F14 | Xoá vào Thùng rác và Khôi phục không phát tin làm mới cho các màn đang mở. | kịp thời | Đ | — |
| F15 | «Đơn chưa có người phụ trách N»: máy chủ trả danh sách nhưng màn chỉ dùng con số; bộ lọc Đơn hàng không có điều kiện tương ứng. | thiếu | C | ADR-0276, ADR-0277 |

### G. Xe, chuyến, tài xế

| Mã | Điều thấy | Loại | Kiểm | Đứng sau |
|---|---|---|---|---|
| G1 | Nơi đón ở chuyến là bản chép từ đơn. Đơn đổi nơi đón thì thẻ điểm của tài xế vẫn ghi nơi cũ tới khi văn phòng bấm cập nhật. Chuyến chưa chạy có dòng nhắc; chuyến đang chạy thì tài xế không nhận dấu gì. | số cũ | C | ADR-0050, ADR-0104 Đ2.7 |
| G2 | Số khách ở chuyến chỉ tự theo đơn khi xe chưa chạy. Dòng «Xe đón» trên đơn chỉ nói trạng thái chuyến, không nói khách của đơn đã được đón hay vắng. | số cũ, thiếu | C | — |
| G3 | «Cuốc của tôi» bấm vào thành «Chuyến của tôi». Trạng thái chưa chạy có ba tên («Đã lên kế hoạch», «Lên kế hoạch», «Chưa chạy»). Vai tên «Tài xế đối tác» nhưng trên chuyến ghi «Tài xế nhà xe». | nhiều tên | Đ (một phần) | — |
| G4 | Tài xế đọc câu viết cho người xếp xe («bấm Cập nhật khách theo đơn», «Tài xế chưa có giấy phép lái xe…»), gắn đuôi «(văn phòng lo)» cả khi người xử lý là Quản trị. | sai ngôi | C | — |
| G5 | Trang đầu của tài xế ghi «hôm nay và ngày mai» nhưng màn hiện ba ngày. | nói sai sự thật | Đ | — |
| G6 | Màn Xe ghi «Không có giấy sắp hết hạn» dù xe thiếu giấy bắt buộc; cửa cho xe chạy thì chặn, và so hạn theo giờ kết thúc chuyến. | nói thiếu | Đ (chữ) | chưa thấy quyết định |
| G7 | Đối tác, hướng dẫn viên, Thực tập không thấy xe nào đón khách của mình. Hướng dẫn viên đi kèm xe không thấy chuyến, không nhận tin. | thiếu | C | ADR-0059 điều 4 (chủ ý); BACKLOG `BL-CREW-TIN` |
| G8 | Với Tài xế đối tác, máy chủ đã gửi tên và số liên hệ của khách; trình duyệt giấu tới khi bấm «Cho xe chạy». | giấu ở trình duyệt | Đ (một phần) | chủ duyệt 25/10/2026 |
| G9 | Văn phòng không có số liên hệ của tài xế trên màn chuyến. | thiếu | C | — |
| G10 | Màn của tài xế và chi tiết chuyến chỉ nghe tin về chuyến, không nghe tin về đơn; chi tiết đơn không nghe tin về chuyến. | kịp thời | C | ADR-0104 (một phần) |
| G11 | Quản trị là người xử lý giấy tờ xe nhưng không xem được bảng «Điều kiện cho xe chạy». | thiếu | C | — |

### H. Vé, hồ sơ, tài khoản và quyền

| Mã | Điều thấy | Loại | Kiểm | Đứng sau |
|---|---|---|---|---|
| H1 | «Đã giữ cho đơn», «đã giao», «Đã gửi khách», «Đã mở» đếm theo ba định nghĩa ở ba màn Kho vé, Từng vé, Đối chiếu. | hai con số | C | — |
| H2 | Hướng dẫn của Nhân sự bảo tick được vai «Kế toán», nhưng giao diện giấu và máy chủ từ chối. | nói sai sự thật | Đ | ADR-0090 |
| H3 | Bảng tham chiếu ghi Nhân sự chỉ lo tài khoản; thực tế Nhân sự còn xét phiếu đăng ký chờ xác minh, duyệt mở tài khoản, nhận Quyền xoá. Máy chủ đúng, chữ chưa theo. | nói thiếu | Đ | ADR-0125, 0219, 0264 |
| H4 | Hướng dẫn của Đối tác và bảng tham chiếu vẫn ghi «chỉ thấy đơn do chính mình lập», trái ADR-0271. | nói sai sự thật | Đ | ADR-0271 |
| H5 | Quản lý tài khoản gọi người theo nghề («Lễ tân khách sạn»); chính người đó ở trang «Tôi», thanh bên, Trang chủ chỉ thấy «Đối tác». | hai tên theo vai | Đ | — |
| H6 | Cột «Vai trò / quyền» chỉ in tên vai; tài khoản được chỉnh riêng (cộng, bớt quyền) trông y như không chỉnh. | thiếu | Đ (một phần) | — |
| H7 | Chữ «vai trò» chỉ ba thứ: nghề (Quản lý tài khoản), loại tài khoản («Xem như vai trò khác»), nhóm hưởng hoa hồng. Cùng dữ liệu ở Danh bạ lại tên «Công việc». | một tên ba nghĩa | C | bảng tham chiếu đã ghi nhận hai nghĩa |
| H8 | Quyền cao nhất có ba tên cùng hiện: «Quản trị hệ thống», «người phụ trách hệ thống», vai «IT». Quản trị có «Quản trị» và «quản trị viên». | nhiều tên | C | ADR-0042, lời chủ 5/12 |
| H9 | «Đại lý» và «đối tác» chỉ cùng một đối tượng, dùng lẫn giữa các màn (đếm chuỗi hiển thị: «đối tác» 369, «đại lý» 141, «bên đặt» 39). | nhiều tên | Đ | — |
| H10 | Đối tác cá nhân không có chỗ đọc «Cấp độ đại lý» của chính mình; chỉ người quản lý tổ chức đọc được. | thiếu | C | — |
| H11 | Kho vé, Đối chiếu, Quản lý tài khoản, Danh bạ không tự làm mới. | kịp thời | C | — |

Tổng lượt 2: 37 điều thấy (F 15, G 11, H 11); phiên lập kế hoạch đã tự kiểm 16 (có điều mới kiểm một phần). Cả hai lượt: 71 điều thấy, 40 đã tự kiểm.

Sửa một câu của lượt 1: «không thấy nút nào hiện rồi bị máy chủ từ chối» chỉ đúng cho các nút về tiền. Lượt 2 thấy hai nút như vậy (F11, F12).

## 3. Về ý «gom mọi vai bên ngoài vào một nhóm Đối tác» (chỉ sự thật, chưa có đề nghị)

- Mã đã có một nhóm chung tên «Bên ngoài» gồm sáu vai nghề: Công ty lữ hành, Hướng dẫn viên độc lập, Lễ tân khách sạn, Tài xế taxi (giới thiệu khách), Cộng tác viên, Tài xế đối tác. Chữ «Bên ngoài» chỉ hiện ở khối gán vai, câu lỗi gán vai và Hướng dẫn của Nhân sự.
- Năm vai đầu chung một loại tài khoản (Đối tác). «Tài xế đối tác» là loại tài khoản riêng, đứng một mình (ADR-0048, có luật ở cơ sở dữ liệu): chỉ có các ô về chuyến, báo bận, giấy tờ; không vào màn đơn; chưa mở đăng ký công khai; không hưởng hoa hồng (lời chủ 3/11/2026).
- Chữ «Đối tác» đứng một mình hôm nay mang ba nghĩa: tên một loại tài khoản; cách gọi chung bên mua; nửa tên «Tài xế đối tác», «Nhà xe đối tác».
- Gom về TÊN nhóm: đổi nhãn nhóm «Bên ngoài», ba câu luật có chữ «bên ngoài», bảng tham chiếu, câu cảnh báo đăng nhập. Phải xử chuyện «Đối tác» vừa là tên nhóm vừa là tên một loại tài khoản.
- Gom cả QUYỀN: chạm ADR-0048 và ADR-0018 điều 9, hai luật ở cơ sở dữ liệu, cửa vào màn đơn (tài xế đối tác sẽ lập được đơn), mọi nơi xét «là tài khoản Đối tác» (giá, hoa hồng, giấy tờ), mục «Cuốc của tôi» sẽ hiện cho lễ tân và lữ hành.

## 4. Chưa rà, chưa kiểm

- Chưa nhìn màn chạy thật ở vai nào; chưa bấm thử; chưa thử trên iPhone.
- Form Tạo / Sửa đơn theo từng vai mới lấy nhãn; tài khoản mang cả quyền nội bộ lẫn Đối tác chưa rà riêng.
- Chưa đọc hết các màn: phiếu đăng ký và hàng chờ, Địa điểm, giấy tờ của người, Phiên đăng nhập, Nhật ký, Thùng rác, Thiết lập (mới soát cổng quyền và chữ chính).
- Phần hoa hồng của tài xế taxi; nơi văn phòng tra số tài xế; đường tin từ đơn tới tài xế.
- Các dòng ghi C ở bảng trên.

## Phụ lục

- `phu-luc-4-du-lieu-don-theo-vai.md`: 42 điều thấy về đơn, bảng «mỗi sự thật của đơn».
- `phu-luc-5-van-chuyen-tai-xe.md`: 26 sự thật về vận chuyển, bảng so Tài xế công ty với Tài xế đối tác, mục gom nhóm.
- `phu-luc-6-ve-ho-so-tai-khoan.md`: 18 điểm lệch về vé, hồ sơ, tài khoản, mục gom nhóm.
