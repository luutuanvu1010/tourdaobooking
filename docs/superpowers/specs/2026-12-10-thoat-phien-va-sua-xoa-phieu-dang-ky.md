# Đăng xuất phiên đăng ký; văn phòng sửa, xoá phiếu đăng ký đối tác

> Đặc tả ngắn (mẫu `MAU-DAC-TA-NGAN.md`). Lời chủ 10/12/2026, nguyên văn: «làm nhanh chức năng thoát tài khoản trong phiên Đăng ký đối tác, cho phép xóa,cập nhật, sửa bản ghi Đơn đăng ký đối tác, thông tin đối tác, tương tự như đơn hàng (đối với tài khoản quyền Admin, superadmin hoặc vai Nhân sự, Quản lý kinh doanh) Mục đích là để linh hoạt và nhanh chóng trong việc tạo , cập nhật tài khoản giúp ứng viên, hoặc xóa tài khoản ứng viên hoàn toàn khỏi hệ thống». Trạng thái: **đã duyệt 10/12/2026** — chủ gõ trong khung trò chuyện của phiên thi công, nguyên văn: «1-a, 2-a, 3-a, duyệt đặc tả» (chọn phương án (a) ở cả ba câu mục 5). Lời duyệt này là duyệt đặc tả; phần B còn cần văn bản quyết định riêng do chủ duyệt (mục 4) trước khi viết mã.

## 1. Việc gì, cho ai, vì sao
Văn phòng hay điền phiếu giúp nhiều người đăng ký trên cùng một máy. Hôm nay vào một phiếu rồi thì máy kẹt ở phiếu đó cho tới khi phiên hết hạn; phiếu gõ sai thì chỉ người đăng ký tự sửa được; phiếu thử, phiếu trùng thì không ai dọn được ngoài việc chờ máy tự dọn.

- **Phần A (việc nhỏ, đã làm):** nút «Đăng xuất» trên phiếu đăng ký.
- **Phần B (việc lớn, chờ duyệt):** văn phòng sửa thay và xoá phiếu đăng ký, kèm tài khoản và hồ sơ mà phiếu đã sinh ra.

## 2. Xong khi
- **A1.** Người đang ở phiếu (đang điền, chờ xác minh, đã duyệt chờ đặt PIN) bấm «Đăng xuất» ⇒ trang về bước nhập email, báo «Đã đăng xuất khỏi phiếu này. Phiếu vẫn được giữ; nhập lại email và mã để vào lại.». Tải lại trang vẫn ở bước email. Phiếu, ảnh, lịch sử không đổi.
- **B1 (sửa thay).** Người xác minh mở một phiếu ở hàng chờ, bấm «Sửa», sửa ô gõ sai, lưu ⇒ phiếu có một bản khai mới ghi tên người sửa và lý do; bản cũ vẫn còn trong lịch sử (không sửa đè).
- **B2 (xoá).** Người có «Quyền xoá» bấm «Xoá» trên một phiếu ⇒ phiếu, tài khoản và hồ sơ do phiếu đó sinh ra rời mọi màn hình trong một lần bấm, vào «Thùng rác» của Quản trị hệ thống, khôi phục được. Còn đơn hàng hay khoản tiền gắn với hồ sơ thì máy từ chối và nói rõ vướng gì.
- **Quyền:** theo ba câu hỏi ở mục 5. Đối tác, Tài xế, Bán hàng thường: không thấy hai nút này.

## 3. Không làm lần này
- Không xoá vĩnh viễn khỏi cơ sở dữ liệu (xem câu 1).
- Không đổi ai xác minh, ai duyệt phiếu (ADR-0219 giữ nguyên).
- Sửa thông tin đối tác đã có tài khoản: **đã có sẵn** ở Danh bạ và Quản lý tài khoản, không làm lại.

## 4. Loại việc
- [x] Phần A: việc nhỏ (không đọc, không ghi dữ liệu; chỉ xoá cookie của máy).
- [x] Phần B: việc lớn (quyền, dữ liệu) ⇒ có người kiểm độc lập. **Cần ADR mới** vì chạm ADR-0206 Đ3 (bản khai bất biến), ADR-0219 (ai xem giấy tờ), ADR-0238 (ai xoá, xoá là gì).

## 5. Câu hỏi cho chủ
1. **«Xoá hoàn toàn» là xoá kiểu nào?** Khuyến nghị **(a) vào Thùng rác** như đơn hàng: biến mất với mọi người trừ Quản trị hệ thống, khôi phục được; số điện thoại, email của người đó dùng lại để đăng ký mới được. Lý do: làm được ngay theo ADR-0238; (b) xoá vĩnh viễn cần sửa Hiến pháp ở kho luật trước (việc Đợt 2 của ADR-0238, chưa xong).
2. **Ai được xoá phiếu?** Khuyến nghị **(a) người đang giữ «Quyền xoá»** (Quản trị hệ thống cấp theo vai trò hoặc từng người), và thêm vai **Nhân sự** vào danh sách vai trò bật được «Quyền xoá» (hôm nay chỉ có Quản trị, Kế toán, Quản lý bán hàng). Lý do: một luật xoá cho cả Nền tảng; (b) cho thẳng bốn vai xoá không cần cấp thì nhanh hơn nhưng thành luật xoá thứ hai.
3. **Ai được sửa thay phiếu?** Khuyến nghị **(a) chỉ người xác minh** (Quản lý bán hàng, Quản trị hệ thống). Lý do: sửa phiếu là thấy số căn cước, ngày sinh, địa chỉ; ADR-0219 đang giấu các ô đó với Quản trị và Nhân sự. (b) mở cả bốn vai nghĩa là Quản trị và Nhân sự thấy giấy tờ, và điều đã thấy thì không thu hồi được.

## 6. Điều AI tự quyết (chủ bác được)
- Nút tên «Đăng xuất» (tên đã có trong bảng từ: «thoát máy này»), nằm trong thẻ tóm tắt đầu phiếu, kiểu nút chữ.
- Đăng xuất không hỏi lại (không mất gì: phiếu còn nguyên), không ghi lịch sử phiếu.
- Lệnh đăng xuất chạy cả khi đang bảo trì và khi phiên đã hết hạn.
- «Sửa thay» ghi thành bản khai mới, không sửa đè (giữ luật bản khai bất biến).

## Đối chiếu
- **Oracle:** đổi trạng thái qua một lệnh có dấu vết; không sửa đè chứng từ đã nộp mà thêm bản mới (lệnh và dấu vết). ⇒ B1 thêm bản khai, B2 đi qua lệnh Xoá sẵn có.
- **MWG:** một sự thật, một luật cho một việc; bước nhỏ. ⇒ dùng «Quyền xoá» đang có, không mở luật xoá riêng cho phiếu; làm A trước, B sau.
- **Chọn:** các phương án (a). Kernel 18: A không chạm dòng nào; B chạm dòng 4 (quyền) và 12 (nhật ký).
