# Đặc tả ngắn: xem từng vé của đơn và gỡ vé ngay ở trang đơn (chờ chủ duyệt)

Ngày 2026-12-08. Lời chủ: «khi xóa đơn hiện thông báo "Còn 2 vé đã cấp chưa đóng" thì làm sao để ngay trong bảng điều khiển có thể biết được vé đó đã sử dụng ngày nào và hủy nhanh được».

## 1. Việc gì, cho ai, vì sao
Hôm nay câu «Còn N vé đã cấp chưa đóng» không nói vé nào, ở trạng thái gì. Muốn gỡ, người dùng phải tự đoán ngày dùng, vào «Đối chiếu vé» bỏ lượt quét theo ngày, rồi vào «Kho vé» gõ số sê-ri để «Huỷ vé». Việc này thêm vào khối «Vé điện tử» ở trang chi tiết đơn một danh sách TỪNG VÉ: số sê-ri, dịch vụ, nhóm khách, trạng thái (chưa gửi khách / đã gửi khách / đã dùng lúc giờ, ngày, ai quét), và nút gỡ đúng cho từng trạng thái. Câu báo khi xoá đơn có thêm lối «Xem vé của đơn» mở thẳng tới danh sách đó.

Mã hiện có (đã đọc): vé đã dùng chặn cả Huỷ đơn lẫn Huỷ vé (ADR-0175 Đ3); chỉ Quản trị, Quản trị hệ thống bỏ được lượt quét sau 5 phút (ADR-0175 Đ3 mục 7); Huỷ vé trên đơn đang xác nhận làm máy cấp vé thay (ADR-0217). Việc này **không đổi luật nào trong ba điều đó**, chỉ gọi lại đúng các lệnh đang có.

## 2. Xong khi
- Quản trị hệ thống xoá đơn D có 2 vé, một vé quét lúc 09:12 05/12 bởi «Lan». Câu báo ghi «Còn 2 vé đã cấp chưa đóng.» kèm lối «Xem vé của đơn». Bấm lối thì mở trang đơn D, cuộn tới «Vé điện tử», thấy 2 dòng: «Số …1234 · Đã dùng 09:12 05/12/2026 · Lan» và «Số …5678 · Đã gửi khách».
- Dòng vé đã dùng có nút «Bỏ lượt quét» (hộp lý do, như ở Đối chiếu vé). Bỏ xong, dòng đổi thành «Đã gửi khách».
- Đơn đang xác nhận: không có nút Huỷ vé từng dòng (huỷ thì máy cấp vé thay). Khối ghi một câu: «Muốn gỡ hết vé: huỷ đơn; vé chưa gửi về kho, vé đã gửi bị huỷ.» Đơn đã huỷ mà còn giữ vé: mỗi dòng có «Huỷ vé» (gõ bốn chữ cuối nếu vé đã gửi khách, như ở Kho vé).
- Sau khi gỡ, xoá lại đơn D (một hoặc nhiều) thì qua.
- Quyền: danh sách từng vé chỉ hiện cho người đang thấy Kho vé (Quản trị, Quản trị hệ thống, Kế toán, Quản lý bán hàng, Bán hàng). Nút «Bỏ lượt quét» chỉ hiện cho Quản trị, Quản trị hệ thống. Đối tác, Tài xế, Thực tập không thấy danh sách. Máy chủ kiểm lại từng lệnh như hôm nay.

## 3. Không làm lần này
Không để lệnh xoá nhiều đơn tự bỏ lượt quét hay tự huỷ vé. Không đổi điều kiện xoá đơn. Không thêm quyền mới, không đổi cơ sở dữ liệu. Không đụng đơn có tiền (Huỷ đơn vẫn theo luật cũ).

## 4. Loại việc
- [x] Việc lớn (đọc vé theo quyền, gọi lệnh ghi vé) ⇒ có người kiểm độc lập và người chấm giao diện.
- Cần ADR không: không. Chỉ thêm một đường ĐỌC (vé của một đơn kèm lượt quét) và nối lại các nút đã có.

## 5. Câu hỏi cho chủ
1. **Vé đã dùng: máy có tự bỏ lượt quét khi xoá đơn không?** Khuyến nghị: **không**, mỗi vé bỏ bằng tay, có lý do. Lý do: «đã dùng» nghĩa là khách đã đi thật. Tự bỏ hàng loạt sẽ xoá dấu vết đó và làm sai số đối chiếu khách thực tế.

## 6. Điều AI tự quyết (chủ bác được)
- Hiện đủ số sê-ri, như Kho vé đang hiện cho cùng các vai. Không hiện tên khách hay số điện thoại.
- Câu «Muốn gỡ hết vé: huỷ đơn…» do AI đặt, trạng thái «cho-chon» ở bảng tham chiếu. Chữ «Xem vé của đơn» cũng vậy.
