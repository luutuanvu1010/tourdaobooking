# ADR-0277 — Vé thông thường không cần người phụ trách duyệt (chốt chặn là tiền); đơn hiện tám trạng thái tính từ dữ liệu đang có; Đối tác đứng tên xem được vé khi vé đã mở

- **Trạng thái:** **proposed** 2026-12-18 — chờ chủ dự án duyệt. Đ1 và Đ2 viết theo lựa chọn chủ gõ trong phiên, nguyên văn: «Tôi quyết (1) - 1a, cần quyết định mới, 2- 2a, theo khuyến nghị, 3- ok đổi thành 8 tên trạng thái». Đ3 là đề xuất của người soạn để trả lời câu chủ hỏi («…liệu có bất hợp lý ?»); chủ CHƯA quyết Đ3.
- **Loại:** việc lớn — luồng xác nhận đơn (Đ1), chữ trạng thái trên mọi màn (Đ2), quyền xem vé (Đ3). Không migration, không thêm bảng, cột trạng thái của đơn vẫn ba giá trị, không đổi luật tiền nào. **Cửa:** hai chiều — gỡ mã là về như cũ, không có bước dữ liệu.
- **Nguồn:** đặc tả ngắn `docs/superpowers/specs/2026-12-18-tam-trang-thai-don-ve-thuong-khong-can-duyet.md` (lời chủ chép nguyên văn ở đó). Khi hai văn bản lệch nhau, ADR này thắng.
- **Sửa:**
  - **ADR-0276 Đ1 và Đ2:** thu hồi. Cách đọc cờ «cần kiểm vé» trở lại đúng ADR-0136 Đ1 như trước ngày 18/12: dịch vụ không có dòng riêng, nhóm cũng không có dòng, hoặc dịch vụ nhập tay thì **không cần**. Các dòng «Sửa» của ADR-0276 về ADR-0136 Đ1 và Đ3, ADR-0100 mục 5, ADR-0228 Đ3, ADR-0258 Đ2, ADR-0142 QĐ3 và chữ «Mặc định: không cần kiểm» vì thế hết hiệu lực; các điều cũ đó có hiệu lực lại nguyên văn.
  - **ADR-0030 điều 3 và ADR-0166 câu 5** (hai nhãn «Chưa xác nhận», «Chờ xác nhận» của đơn chưa xác nhận), **ADR-0024 đ3 và ADR-0025 đ9** (nhãn «Khách đã trả đủ», «Hoàn thành» suy từ hai mốc): bộ nhãn trạng thái hiển thị thay bằng tám tên ở Đ2. Hai mốc, hai nút chốt và luật của chúng giữ nguyên.
  - **ADR-0271 Đ1 mục 2**, vế «không nhận vé qua cờ này», và **ADR-0170** (vé thuộc người lập): thêm trường hợp ở Đ3.
- **Giữ:** ADR-0276 Đ3 (thẻ «Đơn chưa có người phụ trách» hiện đơn ngay, không chờ 15 phút); phần còn lại của ADR-0136 và ADR-0142; ADR-0153 (máy giữ vé ngay sau khi xác nhận); ADR-0168 Đ3 (một hàm quyết việc mở vé); ADR-0170 và ADR-0272 (luật tiền mở vé, giữ vé khi chưa thanh toán); ADR-0273 (Duyệt trả sau từng đơn); ADR-0182 và ADR-0246 (khoản nộp của đối tác, Kế toán xác nhận); phần còn lại của ADR-0271; ADR-0167 (bảng tham chiếu là nguồn của từ ngữ).

## Bối cảnh (đọc mã bản 3.109, 18/12/2026)

1. Sáng 18/12 chủ duyệt ADR-0276: mọi dịch vụ chưa có dòng cờ mặc định là «cần», nên đơn Đối tác gửi phải chờ người giữ ô xét duyệt bấm «Còn vé». Bản 3.109 chạy thật lúc 14:41. Chiều cùng ngày chủ mô tả luồng mong muốn, trong đó vé thông thường của Đối tác «không cần xác nhận thủ công bởi người phụ trách» và chốt chặn là Kế toán xác nhận tiền. Hai lời trái nhau ở đúng điểm này; chủ chọn lời sau (1a).
2. Phần lớn luồng chủ mô tả đã chạy từ trước 3.109, chỉ khác tên gọi. Đơn Đối tác gửi với dịch vụ không cần kiểm vé được xác nhận ngay; máy giữ vé nhưng vé khoá tới khi đủ tiền; ở đơn đã xác nhận có nút «Thanh toán đơn này cho công ty Tour Đảo» mở phiếu công nợ kèm mã QR; Đối tác bấm «Đã chuyển tiền» kèm ảnh biên lai; Kế toán hoặc Quản trị hệ thống xác nhận khoản nộp kèm mã giao dịch thì vé mở. «Hết vé» là huỷ đơn với lý do «Hết chỗ». «Duyệt trả sau» đổi đơn đã xác nhận sang Trả sau và mở vé.
3. Nền tảng không có trạng thái nào nói về tiền. Cột trạng thái của đơn có ba giá trị (chưa xác nhận, đã xác nhận, đã huỷ). Sáu nhãn người dùng thấy («Chưa xác nhận», «Chờ xác nhận», «Đã xác nhận», «Khách đã trả đủ», «Hoàn thành», «Đã huỷ») do một hàm ở `src/shared/order-status-label.ts` suy ra. Đơn «Đã xác nhận» hiện cùng một nhãn dù đã trả tiền hay chưa.
4. Đối tác là bên đặt của một đơn do nhân viên lập giùm không xem được vé của đơn đó, kể cả khi đã trả đủ. Lý do ghi ở ADR-0271: quyết định đó chỉ mở bốn ô xem (đơn, tiền, lịch sử, liên hệ khách) để giữ phạm vi hẹp, và giữ ADR-0170 «vé thuộc người lập». Đó là giới hạn phạm vi của lần ấy, không phải kết luận rằng mở vé có rủi ro.
5. Khi một đơn được xác nhận mà chưa có người phụ trách, nhóm nhận Bán hàng phụ trách đã có tin «Đơn <mã> đang Chờ Bán hàng nhận», và theo ADR-0276 Đ3 đơn hiện ngay ở thẻ Trang chủ «Đơn chưa có người phụ trách».

## Quyết định

**Đ1 — Vé thông thường không cần người phụ trách duyệt.**

1. Cách đọc cờ trở lại như trước bản 3.109: dịch vụ không có dòng riêng, nhóm cũng không có dòng, hoặc dịch vụ nhập tay thì **không cần kiểm vé**. Chỉ dịch vụ hoặc nhóm được gạt bật «Cần kiểm vé» (ví dụ vé Vinpearl có ăn) mới cần. Lượt đón dưới hạn chốt chưa đặt gấp vẫn làm đơn «cần» như ADR-0136.
2. Đối tác «Gửi đơn» với đơn không cần kiểm vé: đơn được xác nhận ngay, máy giữ vé, vé khoá tới khi đủ tiền theo luật mở vé đang có. Thiếu giờ đón lượt đầu sát hạn chốt hoặc thiếu phí đưa đón thì đơn vẫn chờ như ADR-0228 và ADR-0258.
3. Thực tập tự xác nhận được đơn mình lập với dịch vụ không cần kiểm vé, như trước 3.109 (ADR-0100 mục 5).
4. Nhân viên văn phòng bấm «Xác nhận đơn» như trước 3.109. Người bấm KHÔNG tự thành người phụ trách; đơn không mời ai thì ô người phụ trách để trống (ADR-0142 QĐ3).
5. Đơn có dịch vụ cần kiểm vé: không đổi. Đối tác «Gửi đơn» hoặc nhân viên «Gửi kiểm vé» thì đơn chờ; người giữ ô xét duyệt bấm «Còn vé, xác nhận đơn» hoặc «Hết vé».
6. Văn phòng biết đơn tồn tại bằng hai thứ đang có và được giữ: thẻ «Đơn chưa có người phụ trách» hiện đơn ngay (ADR-0276 Đ3) và tin «Đơn <mã> đang Chờ Bán hàng nhận».
7. Mọi dòng cờ đã ghi, kể cả dòng «không cần» ghi trong lúc 3.109 chạy, giữ nguyên hiệu lực. Đơn đang chờ lúc triển khai vẫn chờ tới khi có người quyết hoặc người lập «Rút lại» rồi gửi lại.
8. Chữ dưới công tắc trở lại «Mặc định: không cần kiểm»; vé và nhóm chưa có dòng hiện công tắc ở Tắt.

**Đ2 — Đơn hiện một trong tám trạng thái, máy tính từ dữ liệu đang có.**

| # | Tên hiện trên màn | Đơn nào mang tên này | Bản 3.109 đang hiện |
|---|---|---|---|
| 1 | **Nháp** | chưa xác nhận, chưa gửi đi | «Chưa xác nhận» |
| 2 | **Chờ duyệt vé** | chưa xác nhận, đang có một yêu cầu xác nhận mở | «Chờ xác nhận» |
| 3 | **Chờ thanh toán** | đã xác nhận, hình thức Thanh toán ngay, chưa đủ tiền | «Đã xác nhận» |
| 4 | **Xác nhận và chờ thanh toán** | đã xác nhận, hình thức Trả sau (theo hạn mức, theo dịch vụ, hoặc theo «Duyệt trả sau»), còn nợ | «Đã xác nhận» |
| 5 | **Đã thanh toán** | đã xác nhận, đã đủ tiền, Kế toán chưa bấm «Hoàn thành» | «Đã xác nhận» hoặc «Khách đã trả đủ» |
| 6 | **Đã hoàn thành** | Kế toán đã bấm «Hoàn thành» | «Hoàn thành» |
| 7 | **Đã huỷ** | đã huỷ vì bất kỳ lý do nào, kể cả «Hết vé», và không thuộc dòng 8 | «Đã huỷ» |
| 8 | **Đã hoàn tiền** | đã huỷ, đã có khoản hoàn trả cho khách và không còn khoản hoàn nào chờ chi | «Đã huỷ» |

1. **«Đủ tiền» không phải luật mới.** Với đơn Thanh toán ngay, «đủ tiền» dùng đúng phép tính đang quyết việc mở vé (ADR-0168 Đ3, ADR-0170, ADR-0272). Vì vậy đơn chuyển sang «Đã thanh toán» đúng lúc vé mở được vì tiền. Ở đơn Đối tác tự lập, phép tính đó chỉ nhận tiền đã về công ty và đã được Kế toán xác nhận. Ở đơn nhân viên lập, nó nhận cả tiền nhân viên đã thu, theo luật chủ duyệt 17/12. Với đơn Trả sau, «đủ tiền» là không còn nợ.
2. **Một nguồn.** Máy chủ tính tên trạng thái bằng một hàm; mọi màn chỉ hiện tên đó. Cột trạng thái trong cơ sở dữ liệu và mọi lệnh chuyển trạng thái không đổi.
3. **Tên mới thay tên cũ ở mọi chỗ Nền tảng gọi tên trạng thái của đơn cho nhân viên và Đối tác** (luật một khái niệm một tên, Hiến chương 5.27): huy hiệu trạng thái ở danh sách Đơn hàng, chi tiết đơn, Trang chủ và các màn khác đang hiện huy hiệu đó; và các chỗ đang gọi trạng thái thứ hai là «chờ xác nhận»: thẻ Trang chủ và trang «Đơn chờ xác nhận», dải «Chờ xác nhận · còn N phút» ở chi tiết đơn, tin «Đơn <mã> đang chờ xác nhận», câu báo sau khi Đối tác «Gửi đơn», câu lỗi, bài hướng dẫn và kho trợ lý. Bảng tham chiếu cập nhật trong cùng lần.
4. **Không đổi:** tên nút và công tắc; ba nút lọc ở danh sách Đơn hàng (chúng là ba nhóm theo cột trạng thái, mỗi nhóm gồm vài tên ở bảng trên); chữ khách đọc ở biên nhận và ảnh gửi khách; chữ «chờ xác nhận» khi nói về một khoản tiền chờ Kế toán xác nhận (nghĩa khác); nhật ký đã ghi.
5. Nhãn «Khách đã trả đủ» không còn là tên trạng thái. Nút «Xác nhận khách đã trả đủ», mốc của nó và mọi luật dựa trên mốc đó giữ nguyên; đơn ở mốc đó hiện «Đã thanh toán».
6. **Hai chỗ chữ khác lời chủ, chủ sửa được khi duyệt.** Dòng 7 ghi «Đã huỷ» (chủ viết «Hủy») vì «Huỷ» đang là tên nút, một tên không mang hai nghĩa. Dòng 2 ghi «Chờ duyệt vé» như chủ chọn dù nút và công tắc đang dùng chữ «kiểm vé»; muốn một chữ thống nhất thì ghi «Chờ kiểm vé».

**Đ3 — Đối tác đứng tên trên đơn do nhân viên lập giùm xem và gửi được vé của đơn đó khi vé đã mở.** (đề xuất, chủ có thể không duyệt)

1. Ai: tài khoản Đối tác mà hồ sơ chính là bên đặt của đơn, tức đúng những người ADR-0271 Đ1 đã cho xem đơn. Không gồm người quản lý tổ chức và thành viên tổ chức.
2. Khi nào: khi cổng mở vé của chính đơn đó đã đạt, như với mọi người xem vé khác. Không thêm, không nới cổng tiền.
3. Làm được: xem vé và gửi vé cho khách, như ở đơn mình lập. Vẫn không sửa đơn, không huỷ, không sửa hành khách, không cấp vé.

## Đối chiếu

- **Oracle:** trạng thái người dùng thấy là giá trị suy ra từ các sự kiện đã ghi (đơn được xác nhận, khoản thu, khoản hoàn), không phải một cột thứ hai phải giữ cho khớp; mọi lần đổi thật vẫn đi qua một lệnh có kiểm quyền và dấu vết. Việc «vé nào phải duyệt» là dữ liệu có hiệu lực do người có quyền gạt, không sửa mã. Quyền là ai × thao tác × phạm vi dữ liệu: Đ3 cấp đúng một thao tác trên đúng đơn đứng tên mình.
- **MWG:** một chữ cho một trạng thái trên mọi màn và mọi vai; làm từng bước nhỏ, đổi tên hiển thị trước, không đổi dữ liệu.
- **Hiến chương:** 1.4 và 5.4 (một sự thật, mỗi số tiền một hàm) nên «đủ tiền» dùng lại hàm mở vé; 5.27 (một khái niệm một tên) nên tên mới thay tên cũ ở mọi chỗ gọi tên trạng thái; 5.8 và K4 (quyền theo phạm vi dữ liệu) cho Đ3.
- **Kernel 18:** chạm dòng 5 (vòng đời đơn: chỉ đổi tên hiển thị), dòng 9 (luồng, giữ, duyệt: Đ1), dòng 4 (quyền và phạm vi dữ liệu: Đ3). Tờ khai không cần sửa.
- **Chọn:** theo ba lựa chọn của chủ. Hợp quy mô khoảng 30 nhân viên: không thêm bảng, không thêm công tắc, không thêm ô quyền.

## Phương án bị loại

- **Lưu tám trạng thái vào cơ sở dữ liệu (2b):** hai nơi cùng giữ một sự thật, phải có lệnh giữ cho khớp, khó quay lại. Chủ không chọn.
- **Giữ mặc định «cần» của ADR-0276 rồi gạt tắt từng nhóm vé thông thường:** làm được ngay không cần mã, nhưng mỗi vé thêm sau lại rơi vào «cần». Chủ chọn 1a.
- **Chỉ đổi huy hiệu, để nguyên chữ «chờ xác nhận» ở thẻ, tin và hướng dẫn:** cùng một màn có hai tên cho một trạng thái.
- **Tách «Đã duyệt vé và chờ thanh toán» và «Không có vé và hủy đơn» thành trạng thái riêng (3b):** chủ chọn gộp.

## Tiêu chí nghiệm thu

1. Đối tác chưa có hạn mức gửi đơn với dịch vụ không có dòng cờ ⇒ đơn được xác nhận ngay và hiện «Chờ thanh toán»; vé đã giữ, Đối tác chưa xem được; đơn có ngay ở thẻ «Đơn chưa có người phụ trách».
2. Đối tác bấm «Đã chuyển tiền» kèm biên lai ⇒ đơn vẫn «Chờ thanh toán». Kế toán xác nhận khoản nộp đủ ⇒ «Đã thanh toán» và Đối tác xem được vé.
3. Đơn có dịch vụ gạt bật «Cần kiểm vé»: Đối tác gửi ⇒ «Chờ duyệt vé»; «Còn vé, xác nhận đơn» ⇒ «Chờ thanh toán»; «Hết vé» ⇒ «Đã huỷ».
4. Nhân viên lập đơn cho đối tác rồi «Xác nhận đơn» ⇒ «Chờ thanh toán», ô người phụ trách trống nếu không mời ai; «Duyệt trả sau» ⇒ «Xác nhận và chờ thanh toán» và vé mở; trả hết nợ ⇒ «Đã thanh toán»; «Hoàn thành» ⇒ «Đã hoàn thành».
5. Đối tác có hạn mức gửi đơn vé thông thường ⇒ «Xác nhận và chờ thanh toán», xem được vé ngay.
6. Đơn huỷ không có tiền ⇒ «Đã huỷ». Đơn huỷ có tiền, đã ghi chi hoàn và không còn khoản chờ chi ⇒ «Đã hoàn tiền».
7. Đơn mới lưu ⇒ «Nháp». Thực tập tự xác nhận được đơn vé thông thường.
8. Trên màn của nhân viên và Đối tác không còn chữ «Chờ xác nhận» hay «Chưa xác nhận» dùng làm tên trạng thái đơn; biên nhận gửi khách không đổi; ba nút lọc không đổi.
9. Nếu Đ3 được duyệt: Đối tác A đứng tên đơn do Bán hàng B lập ⇒ chưa đủ tiền thì thấy câu vé còn khoá, đủ tiền thì xem và gửi được vé; Đối tác C không mở được; A không sửa, không huỷ được.
10. Không migration; cột trạng thái vẫn ba giá trị; bảng quyền không đổi ngoài Đ3.
11. Mỗi việc đỏ trước, xanh sau. Người kiểm độc lập đối chiếu mã với đúng ADR này và đặc tả, xếp mọi thay đổi vào «có nêu», «không nêu nhưng bắt buộc», «làm thêm»; phần «làm thêm» gỡ trước khi đưa lệnh nhập.

## Hệ quả chủ cần biết

- **Đảo hai điều của ADR-0276 sau chưa đầy một ngày.** Đơn Đối tác với vé thông thường lại được xác nhận tức thì; không còn «người phụ trách duyệt mọi đơn». Chốt chặn là tiền: vé khoá tới khi Kế toán xác nhận.
- **Vé vẫn bị giữ khi chưa trả tiền.** Máy giữ vé ngay lúc xác nhận (ADR-0153, ADR-0272). Đơn «Chờ thanh toán» mà Đối tác không trả thì vé nằm đó tới khi có người huỷ đơn; quyết định này không thêm việc tự huỷ.
- Thực tập tự xác nhận lại được đơn vé thông thường. Người văn phòng xác nhận thẳng không còn tự thành người phụ trách.
- Ở đơn nhân viên lập, «Đã thanh toán» có thể hiện khi tiền còn nằm ở nhân viên đã thu, chưa về công ty, vì đó là luật mở vé đang có.
- Nhãn «Khách đã trả đủ» biến khỏi huy hiệu; muốn biết đơn đã qua bước đó phải mở đơn.
- Ba nút lọc giữ nguyên nên chưa lọc được riêng «Chờ thanh toán».
- Nút vẫn ghi «kiểm vé» trong khi trạng thái ghi «duyệt vé»: hai chữ cho một việc, là nợ từ ngữ nếu chủ giữ «Chờ duyệt vé».
- Danh sách đơn phải tính tiền của từng đơn mới ra được tên trạng thái: phải đo tốc độ trước khi phát hành (chưa đo). Trang Đơn hàng đang sát trần dung lượng; vượt thì trình chủ số đo, không tự nới.
- Đ3: Đối tác và nhân viên lập đơn cùng gửi được vé cho khách; khách có thể nhận vé hai lần.
- Cần triển khai sau khi nhập bản chính; không có bước áp thay đổi dữ liệu. Trong lúc chờ, chủ có thể tự gạt tắt «Cần kiểm vé» cho các nhóm vé thông thường để bản 3.109 chạy gần như Đ1.

## Hoàn tác

Gỡ mã của từng điều là về như trước; không có dữ liệu phải chuyển lại. Ba điều độc lập, gỡ riêng được.

## Câu duyệt mẫu

«Duyệt ADR-0277 (Đ1, Đ2, Đ3).» hoặc, nếu chưa muốn mở vé cho Đối tác đứng tên: «Duyệt ADR-0277 (Đ1, Đ2).»
