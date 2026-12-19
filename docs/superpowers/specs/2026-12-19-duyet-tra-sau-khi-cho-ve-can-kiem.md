# Đặc tả ngắn — «Duyệt trả sau» khi còn chờ vé ở dịch vụ «Cần kiểm vé» (19/12/2026)

> Quyết định đi kèm: `docs/adr/ADR-0278-duyet-tra-sau-khi-cho-ve-can-kiem.md` (accepted 19/12, chủ trả lời «Duyệt theo khuyến nghị»: câu 1 — a, câu 2 — a «Hạn trả: tính khi đủ vé»). Khi hai văn bản lệch nhau, ADR thắng.

## 1. Việc gì, cho ai, vì sao
Lời chủ 19/12, nguyên văn: *«với những vé cần duyệt thủ công như Vinpearl có ăn, cần khách đặt trước, rồi mới nhập vé từ nhà cung cấp Vinpearl về kho»*; chọn hướng: *«(4) a- khuyến nghị, chỉ cho duyệt thiếu vé ở dịch vụ đã gắn cần kiểm vé»*. Hôm nay Bán hàng, Kế toán, Quản trị bấm «Duyệt trả sau» ở đơn chưa có vé thì bị từ chối, nên công ty phải mua vé trước khi đối tác cam kết trả. Sau việc này, ở dịch vụ gắn «Cần kiểm vé» mà người phụ trách đã bấm «Còn vé, xác nhận đơn», văn phòng duyệt cho nợ được ngay, rồi mới đặt vé với nhà cung cấp; hạn trả chỉ bắt đầu khi vé về đủ.

## 2. Xong khi
Đơn của đại lý Đ (chưa có hạn mức): Vinpearl có ăn (gắn «Cần kiểm vé»), 2 người lớn × 500.000 đ, giá đại lý 450.000 đ ⇒ công nợ 900.000 đ; kho 0 vé; chính sách đang có: trần 10 triệu mỗi đơn, 10 triệu mỗi đối tác, trả 24 giờ, ân hạn 0.
- Đ gửi đơn; Bán hàng A bấm «Còn vé, xác nhận đơn», rồi «Duyệt trả sau» lúc 19/12 10:00 ⇒ đơn thành «Trả sau», chỗ hạn trả hiện chữ chủ chọn ở câu 2 (ví dụ «Hạn trả: tính khi đủ vé»); nợ Trả sau của Đ = 900.000 đ.
- Kế toán xác nhận lô 2 vé vào kho lúc 20/12 15:00 ⇒ máy cấp 2 vé cho đơn; hạn trả hiện 21/12 15:00; Đ xem và gửi được vé.
- Lô chỉ có 1 vé ⇒ Đ xem được 1 vé, hạn trả vẫn chờ.
- Đơn có thêm một dịch vụ «Có vé» thường đang thiếu ⇒ lệnh từ chối «thiếu vé» như hôm nay. Đơn chưa có ai bấm «Còn vé» ⇒ từ chối với câu riêng.
- Đ đã nợ theo duyệt 9.500.000 đ ⇒ duyệt đơn 900.000 đ chưa có vé bị từ chối vượt trần mỗi đối tác.
- Trong lúc đơn chờ vé, Đ không bị coi là quá hạn: đơn khác của Đ vẫn duyệt được.
- Nhà cung cấp hết chỗ ⇒ văn phòng huỷ đơn như huỷ đơn Trả sau hôm nay; nợ về 0.
- Đơn đã đủ vé lúc duyệt ⇒ mọi thứ như hôm nay.
- Quyền không đổi: ai bấm «Duyệt trả sau» được hôm nay thì vẫn vậy, không thêm ai.

## 3. Không làm lần này
Không miễn cho dịch vụ «Có vé» thường; không tự đặt vé với nhà cung cấp; không tin báo mới cho đối tác khi vé về; không đổi hai mức trần, công tắc, ô quyền; không lùi lại hạn khi đơn thiếu vé trở lại sau khi đã có hạn; không đổi luật huỷ; không đổi cờ nút «Duyệt trả sau».

## 4. Loại việc
- [x] Việc lớn (tiền, dữ liệu, quyền) ⇒ người kiểm độc lập. Cần ADR (ADR-0278, ba điều), có một thay đổi dữ liệu do chủ tự áp khi phát hành, và một tác nhân tự động mới chỉ để tính hạn trả khi vé về (không giữ quyền nào của người).

## 5. Câu hỏi cho chủ (hai câu)
1. **Vé mãi không về đủ thì hạn trả tính từ đâu?** Vì nếu không có mốc muộn nhất, món nợ của đơn mà nhà cung cấp im lặng sẽ không bao giờ đến hạn, không nhắc, không chặn, cho tới khi có người nhớ huỷ đơn.
   - **(a) Khuyến nghị:** tới 00:00 ngày đi mà vẫn thiếu vé thì máy tính hạn trả từ lúc đó (ví dụ ngày đi 25/12 ⇒ hạn 26/12 00:00). Lý do: tới ngày đi thì vé hoặc đã có, hoặc chuyến đã không đi được và phải huỷ; mọi món nợ đều có hạn.
   - (b) Không có mốc muộn nhất: chỉ tính hạn khi vé về đủ; văn phòng tự theo dõi và huỷ.
2. **Chữ hiện ở chỗ hạn trả khi đơn còn chờ vé** (chữ mới, phải vào bảng từ). Vì chữ này hiện cho cả đối tác ở «Trả sau của tôi» và trong câu từ chối khi ai đó bấm lùi hạn.
   - **(a) Khuyến nghị:** «Hạn trả: tính khi đủ vé» — nói đúng điều sẽ xảy ra, ngắn.
   - (b) «Chờ đủ vé mới tính hạn trả».
   - (c) «Chưa có hạn trả (chờ vé)».

## 6. Điều AI tự quyết (chủ bác được)
- Dịch vụ chỉ được miễn khi cờ «Cần kiểm vé» bật **cả lúc bấm «Còn vé» lẫn lúc bấm duyệt**: để chắc người bấm «Còn vé» đã phải hỏi nhà cung cấp về chính dịch vụ này, chứ không chỉ duyệt đơn vì giờ đón hay đặt gấp.
- Chuyến đi ngay trong ngày duyệt mà còn thiếu vé (theo câu 1 a): hạn tính từ lúc duyệt, không từ 00:00 ngày đi, để hạn không bao giờ sớm hơn lúc duyệt.
- Ở danh sách đang nợ, đơn còn chờ vé xếp sau các đơn đã có hạn.
- Hai số giờ trả và ân hạn lấy theo lúc duyệt (đã ghi ở dòng duyệt), không theo chính sách lúc vé về.
- Hạn tính một lần, lúc đơn lần đầu đủ vé; thiếu lại sau đó thì không lùi hạn (muốn lùi dùng nút lùi hạn đang có).
- Có lượt tự động mỗi 15 phút bắt bù khi lần tính hạn ngay sau cấp vé bị lỗi; lượt này ghi nhật ký bằng tên tác nhân tự động, không tên người.
