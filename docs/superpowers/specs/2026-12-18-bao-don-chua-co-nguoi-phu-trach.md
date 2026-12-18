# Đặc tả ngắn — Đơn phải được người phụ trách duyệt mới thành «Đã xác nhận»; Trang chủ hiện đơn ngay

- **Ngày:** 2026-12-18 (bản hai). **Trạng thái:** chủ duyệt 18/12 («Duyệt ADR-0276 (Đ1, Đ2, Đ3).»); đóng băng từ đây. **Quyết định kèm:** `docs/adr/ADR-0276-bao-ngay-don-chua-co-nguoi-phu-trach.md`. Bản một (sáng 18/12, «báo mạnh, không chặn») còn trong lịch sử Git.
- **Lời chủ thứ nhất (18/12), nguyên văn:** «Một đơn (với đối tác phải thanh toán ngay) được lập bởi vai đối tác đang được tự động xét duyệt, điều này dường như là một sự lỏng lẻo vì không ai biết đơn đó tồn tại để còn hỗ trợ, thu tiền. Giải pháp cần được đưa ra để đơn lập ra sẽ có 1 chốt chặn mặc định thông báo cho bán hàng, quản lý bán hàng, quản trị biết được».
- **Lời chủ thứ hai (18/12), nguyên văn:** «luôn luôn có 1 chút chặn mặc định là người phụ trách phải duyệt đơn thì đơn đó mới coi là được xác nhận, đó là chốt chặn mặc định. Ngoài ra với mỗi đơn hàng đang ở trạng thái đã gửi, tức là chờ xác nhận đã xác nhận hoặc đã hoàn thành trong ngày thì buộc phải hiển thị ngay lập tức trên trang chủ hoặc trang đơn hàng, loại bỏ điều kiện thời gian là 15 phút».

## 1. Việc gì, cho ai, vì sao

Nền tảng đã có sẵn đường «đơn chờ người duyệt»: Đối tác gửi đơn, đơn chờ; một Bán hàng hoặc Quản trị bấm «Còn vé» thì đơn thành «Đã xác nhận» và người bấm thành người phụ trách của đơn. Nhưng đường này hôm nay chỉ chạy cho dịch vụ được đánh dấu «cần kiểm vé». Dịch vụ chưa đánh dấu thì mặc định «không cần», nên đơn đối tác tự xác nhận và không ai phụ trách.

Việc này đổi mặc định: dịch vụ chưa đánh dấu gì cũng **phải có người duyệt**. Đồng thời bỏ điều kiện chờ 15 phút của thẻ Trang chủ «Đơn chưa có người phụ trách».

## 2. Xong khi (ví dụ nhìn thấy được)

- **Ví dụ 1 (đối tác gửi).** Đối tác ATA6 gửi đơn vé Hòn Tằm 740.000 đ lúc 18:50. Đối tác thấy «Đơn của bạn đã được gửi và chờ xác nhận». Bán hàng, Quản lý bán hàng, Quản trị thấy ngay tin «Đơn TD-… đang chờ xác nhận» ở ngăn «Của tôi», và trên Trang chủ hai thẻ «Đơn chờ xác nhận», «Đơn chưa có người phụ trách» cùng tăng 1. Vé chưa được giữ.
- **Ví dụ 2 (duyệt).** Bán hàng A mở đơn, bấm «Còn vé». Đơn thành «Đã xác nhận», A là người phụ trách, vé được giữ, đơn rời hai thẻ. A thấy «Còn lại 740.000 ₫» để lo việc thu tiền hoặc «Duyệt trả sau».
- **Ví dụ 3 (văn phòng tự lập).** Bán hàng B lập đơn cho khách, không mời ai, bấm «Xác nhận» một lần như hôm nay. Đơn xác nhận ngay và B là người phụ trách. Không ai khác bị báo.
- **Ví dụ 4 (miễn có chủ ý).** Quản trị hệ thống gạt nhóm «Vé tham quan» sang «không cần» ở màn cài đặt kiểm vé. Từ đó đơn đối tác chỉ gồm dịch vụ nhóm này lại tự xác nhận như hôm nay, và vào thẻ «Đơn chưa có người phụ trách» ngay.

## 3. Không làm lần này

- Không đổi chữ trên màn hình: vẫn «Gửi kiểm vé», «Còn vé», «Hết vé», «Đơn chờ xác nhận». Ngoại lệ duy nhất là dòng chữ dưới công tắc ở màn cài đặt (mục 6).
- Không thêm tin «Chờ Bán hàng nhận» vào hộp thông báo (điều Đ1 của bản một): đường chính nay đã có tin «đang chờ xác nhận».
- Không đưa đơn đang chờ vào danh sách ở trang Đơn hàng: đơn chờ có trang riêng «Đơn chờ xác nhận», mở từ thẻ Trang chủ. Đơn đã xác nhận, đã hoàn thành vốn đã hiện ngay ở trang Đơn hàng.
- Không nhắc lại sau N phút, không tự huỷ đơn chờ lâu.
- Không đổi 15 phút ưu tiên của người được mời: trong thời gian đó chỉ người được mời (và Quản trị) bấm duyệt được. Chỉ bỏ việc giấu đơn khỏi thẻ.

## 4. Loại việc

- [ ] Việc nhỏ.
- [x] Việc lớn: đổi luồng xác nhận đơn. Không migration, không đổi bảng quyền, không đổi cách tính tiền. Có người kiểm độc lập sau thi công.
- Cần ADR: có — ADR-0276 sửa ADR-0136 Đ1, Đ3; ADR-0100 mục 5; ADR-0228 Đ3 và ADR-0258 Đ2 (vế «xác nhận ngay»); ADR-0142 QĐ3, Đ5, Đ6.

## 5. Điều chủ cần biết trước khi duyệt

- Đối tác không còn được xác nhận tức thì. Đơn gửi lúc không ai trực thì chờ tới khi có người bấm (bấm được mọi giờ, kể cả buổi tối), và trong lúc chờ vé chưa được giữ.
- Mọi đơn đối tác cần một lần bấm của Bán hàng hoặc Quản trị.
- **Việc này đảo lại điều chủ duyệt 22/11** (ADR-0228): khi đó chủ nêu mục đích «cho đơn được hoàn tất ở màn của đối tác, không bị nghẽn». Muốn giữ mục đích đó cho nhóm dịch vụ nào thì gạt nhóm đó sang «không cần».
- Giá và phí đưa đón chốt theo ngày duyệt. Nếu bảng giá đổi giữa lúc gửi và lúc duyệt thì số chốt có thể khác số đối tác thấy lúc gửi.
- Đơn có ngày đi sát (hôm nay, ngày mai) mà chờ qua đêm có thể rơi vào hạn chốt đón 6 giờ, lúc đó cần Quản trị đặt gấp, hoặc qua luôn ngày đi.
- Thực tập cũng không tự xác nhận được nữa, phải gửi chờ (đảo điều chủ chọn giữ ở ADR-0100 mục 5).
- Đơn đang chờ thì đối tác không sửa được, muốn sửa phải bấm «Rút lại».
- Một đơn đối tác mới nằm ở cả hai thẻ Trang chủ cho tới khi được duyệt.
- Khối lượng: thiết kế nhỏ nhưng bộ kiểm phải sửa nhiều (22 kịch bản dùng «Gửi đơn», 65 kịch bản có bước xác nhận; chưa đếm số đổi kỳ vọng thật).

## 6. Điều AI tự quyết (chủ bác được)

- **Giữ đường miễn theo dịch vụ hoặc nhóm.** Lý do: màn cài đặt đã có sẵn, mỗi lần gạt có nhật ký, và đây là chỗ để chủ đổi luật bằng dữ liệu mà không sửa mã. Chủ muốn «luôn luôn, không miễn» thì nói, tôi bỏ đường miễn.
- **Văn phòng tự lập đơn vẫn bấm một lần** và thành người phụ trách. Lý do: bắt đi hai bước thì mỗi đơn văn phòng bắn một tin chờ cho cả nhóm rồi tự duyệt vài giây sau.
- **Đơn đã mời đích danh một Bán hàng:** chỉ người đó nhận tin trong 15 phút ưu tiên, như hôm nay; người khác thấy đơn ở hai thẻ Trang chủ.
- **Chữ dưới công tắc «Cần kiểm vé»** ở màn cài đặt: hôm nay là «Mặc định: không cần kiểm» (chủ chọn 9/11), sẽ sai sau khi đổi mặc định. Hai tên để chọn: «Mặc định: cần kiểm» (khuyến nghị, đối xứng với chữ cũ) hoặc «Mặc định: cần duyệt». Chủ không nói gì thì dùng tên khuyến nghị.
- **Chưa kiểm trên bản chạy thật:** có dòng «không cần» nào đang hiệu lực hay không, và công tắc «tự xác nhận cho nhân viên nội bộ» đang Bật hay Tắt (Tắt thì mọi đơn văn phòng cũng phải có người khác duyệt). Tiêu chí nghiệm thu buộc trình chủ hai dữ kiện này trước khi phát hành.
- **Đã qua một vòng kiểm độc lập chỉ đọc (18/12):** mười dữ kiện hiện trạng đúng với mã; các quyết định cũ bị đảo và hệ quả ở mục 5 được bổ sung theo kết quả kiểm.
