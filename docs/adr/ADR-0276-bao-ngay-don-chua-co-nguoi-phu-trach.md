# ADR-0276 — Mặc định đơn phải được người phụ trách duyệt mới thành «Đã xác nhận»; thẻ Trang chủ hiện đơn ngay, bỏ điều kiện 15 phút

- **Trạng thái:** **proposed** 2026-12-18 (bản hai) — chờ chủ dự án duyệt. Chưa thi công. Bản một (sáng 18/12: «báo mạnh, không chặn») đã được chủ trả lời bằng hướng khác, nên viết lại trọn tệp; bản một còn trong lịch sử Git (lần lưu `c98f1ceeb`). Tên tệp giữ theo bản một để đường dẫn không đổi.
- **Loại:** việc lớn — đổi luồng xác nhận đơn (hợp đồng giữa các phần). Không migration, không đổi bảng quyền, không đổi cách tính tiền. Mọi việc xảy ra lúc xác nhận (giữ vé, chụp mức giá, ghi phí lên sổ) dời về lúc người phụ trách duyệt. **Cửa:** hai chiều — gỡ mã, hoặc ghi «không cần» cho nhóm dịch vụ ở màn cài đặt kiểm vé, là về hành vi cũ.
- **Nguồn:** đặc tả ngắn `docs/superpowers/specs/2026-12-18-bao-don-chua-co-nguoi-phu-trach.md` (hai lời chủ 18/12 chép nguyên văn ở đó). Khi hai văn bản lệch nhau, ADR này thắng.
- **Sửa:**
  - **ADR-0136 Đ1**, bước ba của cách đọc cờ: dịch vụ không có dòng riêng, nhóm cũng không có dòng thì từ nay là **cần** (trước: không cần). Dịch vụ nhập tay cũng là cần.
  - **ADR-0136 Đ3**, câu «đơn cần xác nhận mà bấm Xác nhận ⇒ 409»: không áp cho người được tự quyết ở Đ2 dưới đây khi lý do duy nhất là mặc định mới.
  - **ADR-0142 QĐ3**, mục «tự mời chính mình»: người được tự quyết xác nhận thẳng đơn mình lập mà không mời ai thì cũng thành người phụ trách, như đã tự mời mình.
  - **ADR-0142 Đ6**, điều kiện thứ sáu («đã qua 15 phút giờ hành chính»): bỏ.
- **Giữ:** phần còn lại của ADR-0136 (Gửi / Rút lại / Còn vé – Hết vé, khoá khi chờ, ai quyết định ở Đ5, hạn 15 phút của yêu cầu chỉ là cờ «quá hạn», nhánh B của Gửi đơn cho dịch vụ ghi rõ «không cần»); phần còn lại của ADR-0142 (ô riêng, lời mời, 15 phút ưu tiên về **quyền bấm** của người được mời, Đ4 «ai xác nhận người đó phụ trách», Đ7 thông báo); ADR-0169 Đ5 (ai đổi được cờ); ADR-0153 (giữ vé ngay sau xác nhận); ADR-0272 Đ2, ADR-0273 (cửa tiền nằm ở mở vé và «Duyệt trả sau»); ADR-0258 Đ2.
- **Kernel 18:** dòng 9 (Luồng, giữ, duyệt). Tờ khai không đổi.
- **Xây trên lỗ đang hở:** không. `docs/quyen-hoan.json` (18/12) không có mục nào ở vùng xác nhận đơn hay ô người phụ trách.

## Bối cảnh

Chủ dự án 18/12, lời thứ nhất: đơn do đối tác tự lập đang tự xác nhận, «không ai biết đơn đó tồn tại để còn hỗ trợ, thu tiền». Lời thứ hai, sau khi đọc bản một: «luôn luôn có 1 chút chặn mặc định là người phụ trách phải duyệt đơn thì đơn đó mới coi là được xác nhận», và đơn đã gửi «buộc phải hiển thị ngay lập tức trên trang chủ hoặc trang đơn hàng, loại bỏ điều kiện thời gian là 15 phút».

Đối chiếu mã (18/12, chỉ đọc):

1. Khung «đơn chờ người duyệt» đã có từ ADR-0136 và ADR-0142: Đối tác bấm «Gửi đơn», đơn chờ; người giữ ô xét duyệt (Bán hàng, Quản trị, Quản trị hệ thống; Quản lý bán hàng vì luôn kèm quyền Bán hàng) bấm «Còn vé» thì đơn thành «Đã xác nhận» và **người bấm thành người phụ trách** trong cùng lô.
2. Nhưng khung đó chỉ chạy cho dịch vụ được ghi rõ là «cần». Dịch vụ không có dòng nào thì mặc định «không cần», nên đơn đối tác đi đường tự xác nhận, không ai phụ trách.
3. Lúc đơn được gửi chờ, nhóm xét duyệt đã nhận tin «Đơn … đang chờ xác nhận» ở ngăn «Của tôi» và thẻ Trang chủ «Đơn chờ xác nhận» tăng ngay. Riêng thẻ «Đơn chưa có người phụ trách» phải chờ 15 phút giờ hành chính (07:00–17:00).
4. Trang Đơn hàng của Bán hàng, Quản trị hiện mọi đơn đã xác nhận, đã hoàn thành ngay; đơn đang chờ nằm ở trang «Đơn chờ xác nhận», không nằm trong danh sách đơn (đơn chờ vẫn là nháp riêng của người lập, ADR-0135).
5. Trên bản chạy thật, năm đơn thử 17/12 đều tự xác nhận và chưa có người phụ trách.

## Đối chiếu

- **Oracle:** đơn chỉ sang «đã đặt» sau khi qua luật giữ; luật giữ là dữ liệu có hiệu lực, gắn theo loại hàng, và người có trách nhiệm gỡ giữ bằng một lệnh có dấu vết. Ở đây luật giữ là cờ theo dịch vụ hoặc nhóm; đổi giá trị mặc định của cờ là đủ, không thêm cơ chế.
- **MWG:** mỗi đơn có một người chịu trách nhiệm ngay từ đầu; làm từng bước nhỏ, dùng lại cái đã có.
- **Hiến chương:** 5.8 (bước của luồng gắn với vai trên đối tượng) nên người duyệt chính là người phụ trách của đơn; 5.10 (thông báo được phép thất lạc) nên chốt thật là trạng thái «chờ» và thẻ Trang chủ, không phải cái tin; điều hay đổi là dữ liệu nên đường miễn là dòng cờ có nhật ký, không phải sửa mã.
- **Chọn:** đổi mặc định sang «cần»; giữ đường miễn bằng dòng «không cần» ghi rõ; người văn phòng được tự quyết không thêm bước. Hợp quy mô khoảng 30 nhân viên: không thêm bảng, không thêm công tắc, không thêm ô quyền.

## Quyết định

1. **Đ1 — Mặc định đơn phải được duyệt.**
   - Dịch vụ không có dòng cờ riêng và nhóm của nó cũng không có dòng thì là **cần**. Dịch vụ nhập tay là cần.
   - Hệ quả, chạy bằng khung đã có: Đối tác bấm «Gửi đơn» thì đơn chờ; Thực tập phải bấm «Gửi kiểm vé»; người giữ ô xét duyệt bấm «Còn vé» thì đơn thành «Đã xác nhận» và người bấm thành người phụ trách (ô Bán hàng). «Hết vé», Huỷ, Rút lại như hôm nay.
   - Đơn đang chờ chưa giữ vé, chưa ghi gì lên sổ; các việc đó chạy lúc duyệt.
   - **Đường miễn:** dịch vụ hoặc nhóm có dòng «không cần» ghi rõ thì đơn chỉ gồm các dịch vụ đó vẫn tự xác nhận như hôm nay. Dòng ghi trước ngày phát hành vẫn có hiệu lực; trước khi phát hành phải liệt kê cho chủ xem.
2. **Đ2 — Người được tự quyết vẫn bấm một lần, và thành người phụ trách.**
   - Người được tự quyết = người lập là nội bộ (không giữ quyền Đối tác, không giữ quyền Thực tập), giữ ô xét duyệt, khi công tắc «tự xác nhận cho nhân viên nội bộ» đang Bật (ADR-0136 Đ5, không đổi).
   - Với đơn mình lập mà lý do duy nhất phải duyệt là mặc định ở Đ1, người đó bấm «Xác nhận» là xong, không phải «Gửi kiểm vé» rồi «Còn vé». Đơn có dịch vụ ghi rõ «cần», hoặc có lượt đón dưới mốc chưa đặt gấp, đi đường cũ.
   - Cùng lô: đơn không mời ai thì người bấm thành người phụ trách. Đơn đã mời một đồng nghiệp thì như hôm nay: lời mời mở, đồng nghiệp có 15 phút ưu tiên.
3. **Đ3 — Thẻ «Đơn chưa có người phụ trách» nhận đơn ngay.**
   - Bỏ điều kiện 15 phút giờ hành chính: đơn vào thẻ ngay lúc ghi nhận (lúc gửi chờ duyệt, hoặc lúc xác nhận), kể cả khi đang có người được mời.
   - Năm điều kiện kia của ADR-0142 Đ6 và phần «ai thấy» giữ nguyên.
   - 15 phút ưu tiên vẫn quyết định **ai được bấm** trong lúc có lời mời; chỉ không còn giấu đơn khỏi thẻ.

## Phương án bị bác

- **Chỉ báo mạnh, không chặn** (bản một): chủ đã chọn chặn.
- **Luôn chặn, bỏ hẳn đường miễn:** mất chỗ để chủ đổi luật bằng dữ liệu; đường miễn đã có sẵn, có nhật ký, không tốn mã.
- **Công tắc mới «đơn đối tác phải duyệt»:** thêm bảng và màn cài đặt cho việc mà cờ theo dịch vụ, theo nhóm đã làm được.
- **Bắt cả người được tự quyết đi hai bước:** mỗi đơn văn phòng lập sẽ bắn một tin «chờ xác nhận» cho cả nhóm rồi tự duyệt vài giây sau; thêm việc mà không thêm người kiểm.
- **Tin «Chờ Bán hàng nhận» trong hộp thông báo** (Đ1 của bản một): đường chính nay đã có tin «đang chờ xác nhận»; đơn đã xác nhận mà trống người phụ trách chỉ còn ở ca miễn và ca đồng nghiệp từ chối, thẻ ở Đ3 đã giữ.
- **Báo mọi người ngay cả khi đơn đã mời đích danh một Bán hàng:** giữ ADR-0142 Đ7 (chỉ người được mời nhận tin trong thời gian ưu tiên); người khác thấy đơn qua hai thẻ Trang chủ.

## Tiêu chí nghiệm thu

- Đối tác gửi đơn dịch vụ không có dòng cờ lúc 18:50 ⇒ câu trả lời «Đơn của bạn đã được gửi và chờ xác nhận»; đơn chưa «Đã xác nhận», chưa giữ vé. Bán hàng, Quản lý bán hàng, Quản trị, Quản trị hệ thống có tin «Đơn <mã> đang chờ xác nhận» ở «Của tôi»; hai thẻ «Đơn chờ xác nhận» và «Đơn chưa có người phụ trách» tăng 1 ngay, không chờ 07:15 hôm sau.
- Bán hàng A bấm «Còn vé» ⇒ đơn «Đã xác nhận», A là người phụ trách, vé được giữ; đơn rời hai thẻ.
- Dịch vụ có dòng «không cần» ⇒ Đối tác gửi là tự xác nhận như hôm nay, và đơn vào thẻ «Đơn chưa có người phụ trách» ngay.
- Bán hàng B lập đơn không mời ai, bấm «Xác nhận» ⇒ một lần bấm, B là người phụ trách, không ai khác nhận tin «chờ xác nhận». Công tắc tự xác nhận Tắt ⇒ B phải gửi chờ người khác duyệt.
- Thực tập lập đơn, bấm «Xác nhận» ⇒ bị từ chối với câu hướng dẫn «Gửi kiểm vé».
- Đơn có mời X ⇒ vào thẻ ngay; trong 15 phút ưu tiên chỉ X (và Quản trị, Quản trị hệ thống) duyệt được.
- Trước khi phát hành: danh sách dòng «không cần» còn hiệu lực trên bản chạy thật đã trình chủ.
- Bài kiểm đỏ trước, xanh sau cho luật thuần đọc cờ và luật thẻ; kịch bản e2e cho ba ca đầu.

## Hệ quả

- **Chủ cần biết trước khi duyệt:** Đối tác không còn được xác nhận tức thì. Đơn gửi lúc không ai trực thì chờ tới khi có người bấm (bấm được mọi giờ; không tự huỷ), và trong lúc chờ vé chưa được giữ. Mọi đơn đối tác cần một lần bấm của Bán hàng hoặc Quản trị. «Duyệt trả sau» đứng sau bước này.
- Các luật riêng của đường chờ nay áp cho mọi đơn đối tác: đang chờ thì người lập không sửa được (phải Rút lại), và đơn đã có khoản thu thì không gửi chờ được. Kế hoạch thi công phải rà từng cổng của hai đường trước khi viết mã.
- Sửa luật thuần đọc cờ (`src/shared/xac-nhan-don.ts`), đường xác nhận thẳng và điểm ghi nhận người phụ trách ở `orders`, luật thẻ (`src/shared/ban-hang-phu-trach.ts`), màn cài đặt kiểm vé (hiện đúng giá trị mặc định mới). Khoảng hai mươi kịch bản e2e đang dựa vào mặc định cũ phải khai rõ dòng «không cần» hoặc đổi kỳ vọng. Cập nhật `docs/SYSTEM-DESIGN.md` cùng lần lưu.
- Chữ trên màn hình không đổi lần này: vẫn «Gửi kiểm vé», «Còn vé», «Hết vé», «Đơn chờ xác nhận». Nếu chủ muốn đổi sang chữ «duyệt đơn» thì chọn tên qua bảng từ, bằng việc riêng.
- **Nợ từ ngữ có sẵn, không sửa ở đây:** «chưa có người phụ trách» đang mang hai nghĩa trên màn hình (ô Bán hàng ở thẻ Trang chủ, ô Hướng dẫn viên ở bộ lọc danh sách đơn).
