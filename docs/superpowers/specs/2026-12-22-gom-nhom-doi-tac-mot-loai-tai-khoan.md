# Đặc tả ngắn: gom mọi vai bên ngoài vào một nhóm «Đối tác», gom cả quyền

> Trạng thái: **đề xuất, chờ chủ duyệt** (lượt duyệt thứ hai; lượt thứ nhất là đặc tả tiền `2026-12-22-don-doi-tac-so-chinh-la-no-voi-tour-dao.md`, trang ghép nằm ở cuối tệp đó). Người soạn: phiên lập kế hoạch, 22/12/2026. Đã qua một lượt soát dữ kiện độc lập cùng ngày (kết quả lần đầu «chưa đạt», bản này đã sửa theo). Nguồn: BACKLOG mục 90; hồ sơ rà `2026-12-22-ra-soat-mot-su-that-theo-vai/luot-2.md` mục 3.

## 1. Việc gì, cho ai, vì sao

Lời chủ dự án 22/12/2026: «ta nên gom tất cả các vai bên ngoài công ty dạng như : Tài xế đối tác, lễ tân... chung trong 1 nhóm là Đối tác», rồi chọn «Gom cả quyền».

Hôm nay người bên ngoài có sáu nghề nhưng chạy trên **hai loại tài khoản**. Năm nghề (Công ty lữ hành, Hướng dẫn viên độc lập, Lễ tân khách sạn, Tài xế taxi giới thiệu khách, Cộng tác viên) chung loại «Đối tác». Riêng «Tài xế đối tác» là loại riêng, không được giữ thêm quyền nào (ADR-0048 mục 2). Sau việc này chỉ còn **một loại tài khoản «Đối tác»**. Khác nhau giữa các nghề nằm ở dữ liệu của hồ sơ (nghề, cấp đại lý, có được giao chuyến hay không), không nằm ở loại tài khoản.

Số liệu đọc từ bảng quyền (159 dòng): hai loại cùng mở 6 dòng; «Đối tác» mở riêng 19 dòng (xem và lập đơn, tiền của đơn mình, khoản nộp, gửi vé…); «Tài xế đối tác» mở riêng 6 dòng (chuyến mình lái: xem, bấm tiến độ, chuyển, từ chối; báo bận; giấy tờ của mình). Loại tài khoản mới mở đủ 31 dòng đó; 128 dòng còn lại vẫn đóng như hôm nay.

## 2. Xong khi (ví dụ nhìn thấy được)

- **Tài xế đối tác** đăng nhập: vẫn có đủ các mục của tài xế như hôm nay (trang giấy tờ, «Cuốc của tôi», «Báo bận», «Hỗ trợ»), và thêm Trang chủ, Đơn hàng như một lễ tân.
- **Lễ tân, lữ hành** đăng nhập: màn không đổi; không hiện «Cuốc của tôi», «Báo bận» vì hồ sơ không mang nghề Tài xế đối tác.
- **Một người hai nghề:** Quản trị gắn cho cùng một hồ sơ cả «Tài xế đối tác» lẫn «Tài xế taxi (giới thiệu khách)». Hôm nay bị từ chối với câu «Vai trò Tài xế đối tác không đi cùng vai trò bên ngoài khác — một người chọn một: đối tác đặt đơn hoặc tài xế đối tác.»; sau việc này gắn được, và đơn người đó lập có hoa hồng theo nghề thứ hai.
- **Tài xế đối tác lập đơn:** tuỳ câu hỏi ở mục 5. Hôm nay nếu chỉ mở quyền mà không sửa gì thêm thì đơn của họ **bị chặn ở bước xác nhận và «Gửi đơn»**, vì hai cửa này đòi bên đặt là đối tác được hưởng hoa hồng (ADR-0185 Đ1, ADR-0250 Đ3), còn nghề «Tài xế đối tác» không nằm trong danh sách được hưởng.
- **Quản lý tài khoản:** người bên ngoài chỉ còn một ô quyền «Đối tác»; nhóm nghề «Bên ngoài» đổi tên thành «Đối tác».
- **Không đổi:** gán quyền nội bộ (ví dụ Kế toán) cho người bên ngoài vẫn bị từ chối. Tài xế đối tác vẫn chỉ thấy chuyến mình lái, không thấy đơn của người khác, hồ sơ người khác, tin «Toàn công ty». Tài xế công ty (nhân viên) không đổi gì.
- Tài khoản tài xế đối tác đang có tự chuyển sang loại mới trong lần phát hành, không phải tạo lại.

## 3. Không làm lần này

- Không cấp tài khoản cho nhà xe đối tác (tổ chức); không đổi luật xe và tài xế của nhà xe.
- Không đổi tên nghề «Tài xế đối tác», «Nhà xe đối tác».
- Không đụng vai nội bộ (Tài xế công ty, Hướng dẫn viên nội bộ…).
- Không gộp hai chữ «đối tác» và «đại lý» đang dùng lẫn trên màn (việc riêng về từ ngữ, tên do chủ chọn).

## 4. Loại việc

- [x] Việc lớn (quyền, dữ liệu) ⇒ có người kiểm độc lập.
- **Cần ADR: có.** Việc này đảo các điều chủ đã duyệt:
  - ADR-0048 mục 2 (duyệt 28/9/2026): «không dùng lại quyền Đối tác cho tài xế», «tài xế đối tác không thấy đơn hàng và mọi con số tiền», luật «đứng một mình» có khoá ở cơ sở dữ liệu (migration 0037); kèm các câu ADR-0048 đã sửa ở ADR-0018 điều 2, 5, 9, ADR-0034 điều 6 (ai nhận tin «Toàn công ty») và ADR-0040 D2.
  - Theo người kiểm độc lập, còn chạm: ADR-0053 D7 (tài xế đối tác «không bao giờ thấy số tiền»; sau gom họ thấy tiền của đơn chính họ lập), ADR-0083 điều 1b, ADR-0155 (gắn nghề ở Danh bạ), ADR-0071 (Nhân sự tạo tài khoản tài xế đối tác), và ADR-0185 Đ1, ADR-0250 Đ3 nếu chủ chọn cho tài xế đối tác lập đơn. Người soạn chưa tự đọc lại từng điều; ADR sẽ đối chiếu từng câu.
  - Kernel 18: dòng 2 (Bên, vai, quan hệ) và dòng 4 (Quyền và phạm vi dữ liệu).
- **Phạm vi ước lượng:** 26 tệp mã, 127 tệp bài kiểm có nhắc mã cũ; một migration mới (bỏ khoá «đứng một mình», chuyển tài khoản); không sửa migration cũ. Các mục «Cuốc của tôi», «Báo bận», trang giấy tờ, trang mở đầu của tài xế và luật phiếu đăng ký hôm nay xét theo loại tài khoản, phải đổi sang xét theo nghề của hồ sơ; không đổi thì tài xế đối tác mất mục «Báo bận», còn lễ tân lại có mục «Cuốc của tôi». Làm trong hai lần phát hành: lần đầu mở loại mới và chuyển tài khoản, lần sau mới bỏ mã cũ.
- **Đối chiếu.** Theo Oracle: một bên một hồ sơ, nhiều vai; quyền là «ai × thao tác × phạm vi dữ liệu». Lái xe và bán hàng là hai vai của cùng một bên, phạm vi «chuyến mình lái», «đơn mình lập» đã tự tách dữ liệu, nên không cần hai loại tài khoản. Theo MWG: đi từng bước nhỏ, đúng quy mô, nên chia hai lần phát hành và không dựng thêm lớp quyền mới. Chọn: một loại tài khoản, khác biệt nằm ở dữ liệu hồ sơ. Điểm lệch đã nêu với chủ một lần: tài xế đối tác được mở thêm 19 dòng mà việc lái xe không cần.

## 5. Câu hỏi cho chủ

1. **Người chỉ mang nghề «Tài xế đối tác» có được tự lập và gửi đơn không, và hưởng gì?** Tôi hỏi vì hai lời của bạn đang kéo về hai phía: ngày 3/11 bạn nói tài xế đối tác không hưởng hoa hồng; ngày 7/12 bạn nói mọi người mua đều là đối tác có cấp. Câu trả lời quyết định có phải sửa hai cửa xác nhận đơn hay không.
   - (a) **Khuyến nghị: chưa.** Lái xe là nghề «Tài xế đối tác»; ai vừa lái xe vừa giới thiệu khách thì văn phòng gắn thêm một nghề bán (ví dụ «Tài xế taxi (giới thiệu khách)»), khi đó lập đơn và hưởng hoa hồng theo nghề bán. Nút «Tạo đơn» chỉ hiện khi hồ sơ có nghề bán. Giữ nguyên lời 3/11, không sửa hai cửa xác nhận, không ai được thêm tiền ngoài ý bạn.
   - (b) Được lập và gửi đơn, hoa hồng 0 đ: thêm nghề này vào danh sách với mức 0. Đơn 2 người lớn × 450.000 đ ⇒ họ trả Tour Đảo đủ 900.000 đ.
   - (c) Như mọi đối tác mới đăng ký: vào cấp mặc định và hưởng theo cấp. Đảo lời 3/11.

## 6. Điều AI tự quyết (chủ bác được)

- Bỏ hẳn loại tài khoản «Tài xế đối tác», không giữ hai loại rồi cho đi chung. Lý do: giữ hai loại thì vẫn là hai tên cho một nhóm người.
- Các mục riêng của tài xế hiện theo nghề của hồ sơ, không hiện cho mọi đối tác.
- Cài đặt đăng nhập riêng của loại «Tài xế đối tác» (thời hạn phiên, nhiều máy) nhập về cài đặt của «Đối tác».
- Tin gửi riêng cho mọi tài xế đối tác đổi sang gửi theo nghề.
- Thứ tự: làm sau quyết định về tiền (đặc tả kia), vì bản 3.115 đang chạy một luật tạm.

## 7. Chưa kiểm

Chưa đếm số tài khoản tài xế đối tác trên bản chạy thật (phiên này không được đọc cơ sở dữ liệu thật). Chưa nhìn màn nào ở vai tài xế đối tác. Phạm vi sửa là số tệp có nhắc mã cũ, chưa phải số dòng phải sửa. Chưa rà khung «tài xế thấy khách» (ADR-0053 D7), thông báo chuông và bảng tin sau khi gom.
