# Đặc tả ngắn — Đơn đã xác nhận mà chưa có người phụ trách phải được báo ngay và nằm trên Trang chủ

- **Ngày:** 2026-12-18. **Trạng thái:** đề xuất, chờ chủ duyệt. **Quyết định kèm:** `docs/adr/ADR-0276-bao-ngay-don-chua-co-nguoi-phu-trach.md`.
- **Lời chủ (18/12), nguyên văn:** «Một đơn (với đối tác phải thanh toán ngay) được lập bởi vai đối tác đang được tự động xét duyệt, điều này dường như là một sự lỏng lẻo vì không ai biết đơn đó tồn tại để còn hỗ trợ, thu tiền. Giải pháp cần được đưa ra để đơn lập ra sẽ có 1 chốt chặn mặc định thông báo cho bán hàng, quản lý bán hàng, quản trị biết được».

## 1. Việc gì, cho ai, vì sao

Nền tảng đã có ô «Người phụ trách» của Bán hàng trên mỗi đơn và thẻ «Đơn chưa có người phụ trách» ở Trang chủ (ADR-0142). Nhưng với đơn đối tác tự gửi mà không mời ai, hôm nay có ba chỗ yếu (đã đối chiếu mã và bản chạy thật 18/12, chỉ đọc):

1. **Câu tin nói sai việc.** Bán hàng, Quản lý bán hàng, Quản trị nhận tin «Có đơn mới TD-…, chưa có Hướng dẫn viên». Câu này nói về Hướng dẫn viên, không nói đơn cần một Bán hàng nhận lo, nên dễ bị bỏ qua (đơn chỉ có vé thì không cần Hướng dẫn viên).
2. **Thẻ Trang chủ hiện trễ.** Đơn chỉ vào thẻ sau 15 phút giờ hành chính (07:00–17:00). Ba đơn đối tác gửi lúc 18:41–18:50 ngày 17/12 tới 06:11 sáng 18/12 vẫn chưa vào thẻ; thẻ chỉ có một đơn gửi lúc 16:24.
3. **«Chờ Bán hàng nhận» chỉ là tin nổi.** Ai không mở Nền tảng đúng lúc đó thì không thấy, không lưu lại ở đâu.

Việc này sửa ba chỗ đó để mỗi đơn đã xác nhận mà chưa có người phụ trách đều tới tay nhóm Bán hàng ngay, và nằm yên trên Trang chủ tới khi có người bấm «Nhận phụ trách». Đơn vẫn tự xác nhận và giữ vé như hôm nay; cửa tiền vẫn là cửa mở vé (ADR-0272, ADR-0273).

## 2. Xong khi (ví dụ nhìn thấy được)

- **Ví dụ 1 (ngoài giờ).** Đối tác ATA6 gửi đơn vé Hòn Tằm 740.000 đ lúc 18:50, không mời ai. Trong vài giây: Bán hàng, Quản lý bán hàng, Quản trị thấy chuông có số đỏ và tin ở ngăn «Của tôi»: «Đơn TD-… đang Chờ Bán hàng nhận»; máy nào đã bật thông báo thì hiện câu đó trên màn hình khoá. Mở Trang chủ, thẻ «Đơn chưa có người phụ trách» đã tăng 1 ngay, không chờ tới 07:15 hôm sau.
- **Ví dụ 2 (nhận).** Bán hàng A mở đơn, bấm «Nhận phụ trách». Đơn rời thẻ Trang chủ của mọi người; tin «Chờ Bán hàng nhận» của người khác trở về dạng tin thường như hôm nay. A thấy «Còn lại 740.000 ₫» và các nút tiền A được dùng (kể cả «Duyệt trả sau» nếu chính sách đang bật).
- **Ví dụ 3 (có mời).** Đối tác mời Bán hàng X lúc lập. Như hôm nay: chỉ X nhận lời mời, 15 phút ưu tiên giữ nguyên, đơn chưa vào thẻ trong thời gian đó. X từ chối hoặc hết ưu tiên thì đơn vào thẻ ngay, và tin «Chờ Bán hàng nhận» hiện ở lần mở hộp thông báo kế tiếp (lúc này không có cú báo lên điện thoại mới).
- **Ai không đổi.** Kế toán vẫn thấy «Đơn TD-… vừa được xác nhận» ở ngăn «Tất cả». Tài khoản chỉ có quyền Hướng dẫn viên vẫn thấy «chưa có Hướng dẫn viên». Đối tác không nhận tin này.
- **Không trùng.** Mỗi người, mỗi đơn chỉ một tin cho lần xác nhận: tin mới thay tin «chưa có Hướng dẫn viên», không cộng thêm.

## 3. Không làm lần này

- Không chặn xác nhận, không đổi lúc giữ vé (phương án (b) ở mục 5).
- Không đưa chữ «chưa thanh toán» vào câu tin, không thêm danh sách «đơn Thanh toán ngay chưa thu đủ». Người nhận phụ trách mở đơn là thấy số còn lại. Ghi `docs/BACKLOG.md` nếu chủ muốn làm tiếp.
- Không nhắc lại sau N phút, không báo cấp trên khi quá lâu chưa ai nhận.
- Không bật thông báo thay nhân viên: báo lên màn hình khoá chỉ tới máy mà chính người đó đã bật (Tài khoản › Thông báo).
- Không báo đẩy lúc người được mời từ chối (hôm nay cũng không); thẻ Trang chủ lo phần này.

## 4. Loại việc

- [ ] Việc nhỏ.
- [x] Việc sửa hai quyết định đã duyệt (ADR-0142 Đ6, Đ7; ADR-0045) về hiển thị và người nhận tin. Không migration, không đổi bảng quyền, không chạm tiền. Vẫn có người kiểm độc lập vì đổi «ai thấy tin gì».
- Cần ADR: có, vì mã lệch quyết định đã duyệt là lỗi; ADR-0276 sửa đúng hai điều đó.

## 5. Câu hỏi cho chủ

1. **Báo mạnh hay chặn thật?**
   - **(a) Báo mạnh, không chặn — khuyến nghị.** Đơn vẫn tự xác nhận, giữ vé ngay; văn phòng được báo ngay và đơn nằm trên Trang chủ tới khi có người nhận. Lý do: tiền đã có cửa riêng (chưa đủ tiền hoặc chưa duyệt trả sau thì không xem được vé); đối tác gửi buổi tối không phải chờ tới sáng; thông báo theo Hiến chương 5.10 được phép thất lạc nên chốt thật phải là danh sách theo trạng thái (thẻ Trang chủ), không phải riêng cái tin.
   - **(b) Chặn thật.** Đơn đối tác Thanh toán ngay luôn chờ văn phòng bấm «Còn vé» rồi mới xác nhận và giữ vé. Được: không đơn nào qua mà thiếu người xem. Mất: đơn gửi sau 17 giờ chờ tới sáng mới giữ vé; mọi đơn đều cần một lần bấm của văn phòng; «Duyệt trả sau» cũng phải chờ bước này.

## 6. Điều AI tự quyết (chủ bác được)

- **Chữ của tin:** «Đơn TD-… đang Chờ Bán hàng nhận» — đúng câu của tin nổi hôm nay và đúng chữ «Chờ Bán hàng nhận» trên trang đơn. Bản đầu của đặc tả này đề nghị «…, chưa có người phụ trách»; người kiểm độc lập (18/12) chỉ ra chữ đó đang dùng cho ô Hướng dẫn viên ở bộ lọc danh sách đơn, nên đổi để không thêm một tên hai nghĩa.
- **Đã qua một vòng kiểm độc lập chỉ đọc (18/12):** tám dữ kiện về hiện trạng đúng với mã; ba chỗ chưa rõ đã sửa trong ADR-0276 (điều kiện lời mời của tin khớp với thẻ; chữ của tin; tin không kèm tên người làm).
- **Áp cho mọi đơn đã xác nhận chưa có người phụ trách**, không riêng đơn đối tác Thanh toán ngay: một luật, cùng điều kiện với thẻ Trang chủ, không thêm nhánh riêng.
- **Người nhận** = đúng nhóm bấm được «Nhận phụ trách» (Bán hàng, Quản lý bán hàng vì luôn kèm quyền Bán hàng, Quản trị, Quản trị hệ thống). Kế toán không nhận vì lời chủ không nêu.
