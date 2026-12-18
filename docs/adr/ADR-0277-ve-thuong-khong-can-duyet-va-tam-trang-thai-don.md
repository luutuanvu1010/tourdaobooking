# ADR-0277 — Vé thông thường không cần người phụ trách duyệt (chốt chặn là tiền); huy hiệu của đơn hiện tám trạng thái tính từ dữ liệu đang có

- **Trạng thái:** **proposed** 2026-12-18, bản hai sau một vòng kiểm độc lập chỉ đọc — chờ chủ dự án duyệt. Viết theo lựa chọn chủ gõ trong phiên, nguyên văn: «Tôi quyết (1) - 1a, cần quyết định mới, 2- 2a, theo khuyến nghị, 3- ok đổi thành 8 tên trạng thái». Bản một còn có Đ3 (mở vé cho Đối tác đứng tên trên đơn nhân viên lập giùm); vòng kiểm cho thấy Đ3 trái một điều đã duyệt và không làm được như viết, nên đã rút (mục «Không làm»).
- **Loại:** việc lớn — luồng xác nhận đơn (Đ1); chữ trạng thái và một phép đọc tiền hàng loạt cho danh sách (Đ2). Không migration, không thêm bảng, không thêm ô quyền, cột trạng thái của đơn vẫn ba giá trị, không đổi luật tiền nào. **Cửa:** hai chiều — gỡ mã là về như cũ, không có bước dữ liệu.
- **Nguồn:** đặc tả ngắn `docs/superpowers/specs/2026-12-18-tam-trang-thai-don-ve-thuong-khong-can-duyet.md` (lời chủ chép nguyên văn ở đó). Khi hai văn bản lệch nhau, ADR này thắng.
- **Sửa:**
  - **ADR-0276 Đ1 và Đ2:** thu hồi. Cách đọc cờ «cần kiểm vé» trở lại đúng ADR-0136 Đ1 như trước ngày 18/12: dịch vụ không có dòng riêng, nhóm cũng không có dòng, hoặc dịch vụ nhập tay thì **không cần**. Các điều ADR-0276 đã sửa (ADR-0136 Đ1 và Đ3, ADR-0100 mục 5, ADR-0228 Đ3, ADR-0258 Đ2, ADR-0142 QĐ3, chữ dưới công tắc) có hiệu lực lại nguyên văn.
  - **ADR-0030 điều 3, ADR-0166 câu 5, ADR-0024 đ3, ADR-0025 đ9:** tên ở **huy hiệu trạng thái** của đơn trên màn nhân viên và Đối tác thay bằng tám tên ở Đ2. Chữ khách đọc và ba tên nhóm giữ nguyên (Đ2 điểm 4, 6).
  - **Lời chủ 7/11/2026** (đặc tả `docs/superpowers/specs/2026-11-05-doi-chu-da-giao.md`) về bước «Khách đã trả đủ»: bước giữ nguyên tên, nút, mốc và luật; chỉ thôi làm tên ở huy hiệu (Đ2 điểm 3).
- **Giữ:** ADR-0276 Đ3 (thẻ «Đơn chưa có người phụ trách» hiện đơn ngay, không chờ 15 phút); phần còn lại của ADR-0136 và ADR-0142; ADR-0153 (máy giữ vé ngay sau khi xác nhận; vé đã xem không trả về kho); ADR-0168 Đ3, ADR-0170, ADR-0182, ADR-0272 (luật tiền mở vé); ADR-0170 Đ1 mục 1 (vé thuộc người lập, đơn văn phòng lập hộ thì Đối tác bên đặt không xem vé); ADR-0273 (Duyệt trả sau từng đơn); ADR-0246 (văn phòng ghi thay khoản nộp); ADR-0271; ADR-0167 (bảng tham chiếu là nguồn của từ ngữ).

## Bối cảnh (đọc mã bản 3.109, 18/12/2026)

1. Sáng 18/12 chủ duyệt ADR-0276: mọi dịch vụ chưa có dòng cờ mặc định là «cần», nên đơn Đối tác gửi phải chờ người giữ ô xét duyệt bấm «Còn vé». Bản 3.109 chạy thật lúc 14:41. Chiều cùng ngày chủ mô tả luồng mong muốn, trong đó vé thông thường của Đối tác «không cần xác nhận thủ công bởi người phụ trách» và chốt chặn là Kế toán xác nhận tiền. Hai lời trái nhau ở đúng điểm này; chủ chọn lời sau (1a).
2. Phần lớn luồng chủ mô tả đã chạy từ trước 3.109, chỉ khác tên gọi. Đơn Đối tác gửi với dịch vụ không cần kiểm vé được xác nhận ngay; máy giữ vé nhưng vé khoá tới khi đủ tiền. Ở đơn đã xác nhận có nút «Thanh toán đơn này cho công ty Tour Đảo» mở phiếu công nợ; mã QR hiện khi đơn còn nợ và công ty đã cài tài khoản nhận tiền. Đối tác bấm «Đã chuyển tiền» kèm ảnh biên lai; Kế toán hoặc Quản trị hệ thống xác nhận khoản nộp kèm mã giao dịch. «Hết vé» là huỷ đơn với lý do «Hết chỗ». «Duyệt trả sau» đổi đơn đã xác nhận sang Trả sau và mở vé.
3. Nền tảng không có trạng thái nào nói về tiền. Cột trạng thái của đơn có ba giá trị. Sáu tên người dùng thấy («Chưa xác nhận», «Chờ xác nhận», «Đã xác nhận», «Khách đã trả đủ», «Hoàn thành», «Đã huỷ») do một hàm ở `src/shared/order-status-label.ts` suy ra. Hàm đó được gọi cả ở biên nhận gửi khách, ba nút lọc, câu báo lỗi chuyển trạng thái, phiếu hỗ trợ, sổ công nợ; nhiều chỗ trong số đó chỉ có ba giá trị của cột, không có số tiền.
4. Danh sách đơn hôm nay không mang dữ liệu «đã đủ tiền theo luật mở vé» cho từng đơn. Phép tính đó (`tienDonVe`, vùng tiền) đang tính từng đơn một và có ba nhánh: đơn Đối tác tự lập, đơn nhân viên lập mà bên đặt đang cầm tiền, đơn nhân viên lập khác.
5. Khi một đơn được xác nhận mà chưa có người phụ trách và không mời ai, nhóm nhận Bán hàng phụ trách có tin «Đơn <mã> đang Chờ Bán hàng nhận» trong Bảng tin. Tin này **không** kèm báo đẩy xuống điện thoại. Theo ADR-0276 Đ3 đơn hiện ngay ở thẻ Trang chủ «Đơn chưa có người phụ trách».
6. Bước «Khách đã trả đủ» là bước chốt sau tour do hướng dẫn viên hoặc Quản trị bấm; chủ đặt tên này ngày 7/11 vì lúc đó tiền chưa chắc đã về công ty, tiền về đủ là bước «Hoàn thành» của Kế toán.

## Quyết định

**Đ1 — Vé thông thường không cần người phụ trách duyệt.**

1. Cách đọc cờ trở lại như trước bản 3.109: dịch vụ không có dòng riêng, nhóm cũng không có dòng, hoặc dịch vụ nhập tay thì **không cần kiểm vé**. Chỉ dịch vụ hoặc nhóm được gạt bật «Cần kiểm vé» (ví dụ vé Vinpearl có ăn) mới cần. Lượt đón dưới hạn chốt chưa đặt gấp vẫn làm đơn «cần» như ADR-0136.
2. Đối tác «Gửi đơn» với đơn không cần kiểm vé: đơn được xác nhận ngay, máy giữ vé, vé khoá tới khi đủ tiền theo luật mở vé đang có. Thiếu giờ đón lượt đầu sát hạn chốt hoặc thiếu phí đưa đón thì đơn vẫn chờ như ADR-0228 và ADR-0258.
3. Thực tập tự xác nhận được đơn mình lập với dịch vụ không cần kiểm vé, như trước 3.109 (ADR-0100 mục 5).
4. Nhân viên văn phòng bấm «Xác nhận đơn» như trước 3.109. Người bấm KHÔNG tự thành người phụ trách; đơn không mời ai thì ô người phụ trách để trống (ADR-0142 QĐ3).
5. Đơn có dịch vụ cần kiểm vé: không đổi. Đối tác «Gửi đơn» hoặc nhân viên «Gửi kiểm vé» thì đơn chờ; người giữ ô xét duyệt bấm «Còn vé, xác nhận đơn» hoặc «Hết vé».
6. Văn phòng biết đơn tồn tại bằng hai thứ đang có và được giữ: thẻ «Đơn chưa có người phụ trách» hiện đơn ngay (ADR-0276 Đ3) và tin «Đơn <mã> đang Chờ Bán hàng nhận» trong Bảng tin. Quyết định này không thêm báo đẩy xuống điện thoại.
7. Mọi dòng cờ đã ghi, kể cả dòng «không cần» ghi trong lúc 3.109 chạy, giữ nguyên hiệu lực. Đơn đang chờ lúc triển khai vẫn chờ tới khi có người quyết hoặc người lập «Rút lại» rồi gửi lại.
8. Chữ dưới công tắc trở lại «Mặc định: không cần kiểm»; vé và nhóm chưa có dòng hiện công tắc ở Tắt.

**Đ2 — Huy hiệu trạng thái của đơn hiện một trong tám tên, máy tính từ dữ liệu đang có.**

| # | Tên ở huy hiệu | Đơn nào mang tên này | Bản 3.109 đang hiện |
|---|---|---|---|
| 1 | **Nháp** | chưa xác nhận, chưa gửi đi | «Chưa xác nhận» |
| 2 | **Chờ duyệt vé** | chưa xác nhận, đang có một yêu cầu xác nhận mở | «Chờ xác nhận» |
| 3 | **Chờ thanh toán** | đã xác nhận, hình thức Thanh toán ngay, chưa đủ tiền | «Đã xác nhận» hoặc «Khách đã trả đủ» |
| 4 | **Xác nhận và chờ thanh toán** | đã xác nhận, hình thức Trả sau (theo hạn mức, theo dịch vụ, hoặc theo «Duyệt trả sau»), còn nợ | «Đã xác nhận» hoặc «Khách đã trả đủ» |
| 5 | **Đã thanh toán** | đã xác nhận, đã đủ tiền, Kế toán chưa bấm «Hoàn thành» | «Đã xác nhận» hoặc «Khách đã trả đủ» |
| 6 | **Đã hoàn thành** | Kế toán đã bấm «Hoàn thành» | «Hoàn thành» |
| 7 | **Đã huỷ** | đã huỷ vì bất kỳ lý do nào, kể cả «Hết vé», và không thuộc dòng 8 | «Đã huỷ» |
| 8 | **Đã hoàn tiền** | đã huỷ, đã có khoản hoàn trả cho khách và không còn khoản hoàn nào chờ chi | «Đã huỷ» |

1. **Ở đâu.** Huy hiệu trạng thái của đơn ở danh sách Đơn hàng, ở trang danh sách đơn đang chờ, và ở đầu trang chi tiết đơn; cho nhân viên và Đối tác.
2. **«Đủ tiền» không phải luật mới.** Dùng lại đúng phép tính tiền đang quyết việc mở vé của đơn (ADR-0170 Đ2, ADR-0182, ADR-0272 Đ2). Ở đơn Đối tác tự lập, phép tính đó chỉ nhận tiền đã về công ty và đã được Kế toán xác nhận. Ở đơn nhân viên lập, nó nhận cả tiền nhân viên đã thu, theo luật chủ duyệt 17/12. Đơn Trả sau là đủ khi không còn nợ. Với đơn thuộc diện đối tác và Thanh toán ngay, lúc đơn sang «Đã thanh toán» cũng là lúc vé mở. Với các đơn khác (đơn khách lẻ có vé mở ngay khi xác nhận, đơn Trả sau có vé mở trước, đơn không có vé điện tử) tên trạng thái chỉ nói về tiền.
3. **Tên chỉ theo việc duyệt và theo tiền, không theo bước «Khách đã trả đủ».** Bước đó giữ nguyên nút, mốc, luật khoá đơn và tên bước trong mọi câu đang có. Huy hiệu không còn cho biết đơn đã qua bước đó. Đơn đã qua bước đó mà tiền chưa đủ theo điểm 2 vẫn hiện «Chờ thanh toán».
4. **Hai lớp tên.** Tám tên trên là tên hiển thị ở huy hiệu. Ba tên nhóm theo cột trạng thái («Chưa xác nhận», «Đã xác nhận», «Đã huỷ») vẫn dùng ở ba nút lọc của danh sách và trong câu báo khi một lệnh chuyển trạng thái bị từ chối.
5. **Một nguồn.** Máy chủ tính tên bằng một hàm mới và gửi kèm từng đơn; màn không tự tính. Danh sách cần thêm một phép đọc tiền hàng loạt ở vùng tiền: chỉ đọc, cùng kết quả với phép tính từng đơn đang có.
6. **Giữ chữ đang có, không đổi lần này:** chữ khách đọc ở biên nhận và ảnh gửi khách; phiếu hỗ trợ; sổ công nợ; dải «Đơn của tôi»; đơn ở Thùng rác («Đơn đã xoá»); tên nút và công tắc; nhật ký đã ghi.
7. **Tên thứ hai, chủ nên xem lại khi duyệt.** Chủ chọn «Chờ duyệt vé». Hai điều vòng kiểm nêu: (a) đơn vé thông thường của Đối tác vẫn có thể chờ vì thiếu giờ đón sát hạn chốt, thiếu phí đưa đón hoặc đặt gấp, và các đơn đó cũng mang tên này dù không liên quan vé; (b) Nền tảng đang gọi trạng thái này là «chờ xác nhận» ở khoảng 25 chỗ (thẻ Trang chủ và trang «Đơn chờ xác nhận», dải ở chi tiết đơn, tin báo, câu báo sau «Gửi đơn», câu lỗi, bài hướng dẫn, kho trợ lý). Nếu chủ giữ «Chờ duyệt vé» thì các chỗ đó đổi theo trong cùng việc này, theo luật một khái niệm một tên. Nếu chủ giữ tên đang có **«Chờ xác nhận»** thì tên đúng cho mọi lý do chờ và không chỗ nào phải đổi. Người soạn khuyến nghị giữ «Chờ xác nhận».
8. **Tên thứ bảy.** Ghi «Đã huỷ» (chủ viết «Hủy») vì «Huỷ» đang là tên nút, một tên không mang hai nghĩa. Chủ muốn «Hủy» thì ghi khi duyệt.

## Không làm

- **Không mở vé cho Đối tác đứng tên trên đơn do nhân viên lập giùm** (Đ3 của bản một, đã rút). ADR-0170 Đ1 mục 1 đã chủ ý loại ca này. Xem vé là đóng dấu vé «đã lộ», và vé đã lộ không trả về kho, nên Đối tác bấm xem là nhân viên lập đơn mất khả năng lấy lại vé khi đổi số khách hay huỷ. Một ô quyền `ve.cap.send` đang gác chung xem vé, gửi vé, cấp vé, tạo và thu hồi đường dẫn, nên không cấp riêng «xem và gửi» được nếu không thêm ô quyền. Hai việc còn mở `BL-DC-HUY-GHI-TAY`, `BL-DC-CHUYEN-CONG-TY-GIU` ở `docs/BACKLOG.md` nằm đúng vùng này. Muốn mở thì cần một quyết định riêng.
- Không thêm báo đẩy cho đơn tự xác nhận; không tự huỷ đơn chờ thanh toán lâu; không lọc theo tám trạng thái; không đổi tên nút; không cho Kế toán lập đơn; không gộp bước «Lưu» và «Xác nhận đơn» của nhân viên.

## Đối chiếu

- **Oracle:** trạng thái người dùng thấy là giá trị suy ra từ các sự kiện đã ghi (đơn được xác nhận, khoản thu, khoản hoàn), không phải một cột thứ hai phải giữ cho khớp; mọi lần đổi thật vẫn đi qua một lệnh có kiểm quyền và dấu vết. Việc «vé nào phải duyệt» là dữ liệu có hiệu lực do người có quyền gạt, không sửa mã.
- **MWG:** một chữ cho một trạng thái; làm từng bước nhỏ, đổi tên hiển thị trước, không đổi dữ liệu.
- **Hiến chương:** 1.4 và 5.4 (một sự thật, mỗi số tiền một hàm) nên «đủ tiền» dùng lại phép tính mở vé; 5.27 (một khái niệm một tên) nên tên thứ hai hoặc giữ tên đang có, hoặc đổi ở mọi chỗ.
- **Kernel 18:** chạm dòng 5 (vòng đời đơn: chỉ đổi tên hiển thị), dòng 9 (luồng, giữ, duyệt: Đ1), dòng 13 (hình chiếu tiền: thêm một phép đọc). Tờ khai không cần sửa.
- **Chọn:** theo ba lựa chọn của chủ. Hợp quy mô khoảng 30 nhân viên: không thêm bảng, không thêm công tắc, không thêm ô quyền.

## Phương án bị loại

- **Lưu tám trạng thái vào cơ sở dữ liệu (2b):** hai nơi cùng giữ một sự thật, khó quay lại. Chủ không chọn.
- **Giữ mặc định «cần» của ADR-0276 rồi gạt tắt từng nhóm vé thông thường:** làm được ngay không cần mã, nhưng mỗi vé thêm sau lại rơi vào «cần». Chủ chọn 1a.
- **Gán «Đã thanh toán» cho mọi đơn đã qua bước «Khách đã trả đủ»** (bản một): trái lời chủ 7/11, vì ở bước đó tiền chưa chắc đã về công ty.
- **Tách «Đã duyệt vé và chờ thanh toán» và «Không có vé và hủy đơn» thành trạng thái riêng (3b):** chủ chọn gộp.

## Tiêu chí nghiệm thu

1. Đối tác chưa có hạn mức gửi đơn với dịch vụ không có dòng cờ ⇒ đơn được xác nhận ngay, huy hiệu «Chờ thanh toán»; vé đã giữ, Đối tác chưa xem được; đơn có ngay ở thẻ «Đơn chưa có người phụ trách».
2. Đối tác bấm «Đã chuyển tiền» kèm biên lai ⇒ vẫn «Chờ thanh toán». Kế toán xác nhận khoản nộp đủ ⇒ «Đã thanh toán» và Đối tác xem được vé. Nếu luật mở vé đang có không mở ở bước này thì báo chủ, không sửa luật tiền.
3. Đơn có dịch vụ gạt bật «Cần kiểm vé»: Đối tác gửi ⇒ tên thứ hai; «Còn vé, xác nhận đơn» ⇒ «Chờ thanh toán»; «Hết vé» ⇒ «Đã huỷ».
4. Nhân viên lập đơn cho đối tác rồi «Xác nhận đơn» ⇒ «Chờ thanh toán», ô người phụ trách trống nếu không mời ai; «Duyệt trả sau» ⇒ «Xác nhận và chờ thanh toán» và vé mở; trả hết nợ ⇒ «Đã thanh toán»; «Hoàn thành» ⇒ «Đã hoàn thành».
5. Đối tác có hạn mức gửi đơn vé thông thường ⇒ «Xác nhận và chờ thanh toán», xem được vé ngay.
6. Đơn đã qua bước «Khách đã trả đủ» mà Đối tác chưa nộp đủ về công ty ⇒ «Chờ thanh toán». Đơn «Trả lúc check-in» chưa thu ⇒ «Chờ thanh toán».
7. Đơn huỷ không có tiền ⇒ «Đã huỷ». Đơn huỷ có tiền, đã ghi chi hoàn và không còn khoản chờ chi ⇒ «Đã hoàn tiền». Đơn mới lưu ⇒ «Nháp». Thực tập tự xác nhận được đơn vé thông thường.
8. Biên nhận gửi khách, ba nút lọc và câu báo lỗi chuyển trạng thái không đổi một chữ. Mọi đơn có đúng một tên trong tám tên (bài kiểm duyệt hết các tổ hợp).
9. Tên ở huy hiệu của một đơn trên danh sách luôn trùng tên ở trang chi tiết của chính đơn đó (bài kiểm so hai đường tính).
10. Đo thời gian máy chủ trả danh sách 50 đơn trước và sau trên cùng dữ liệu thử; tăng quá 20 % thì dừng và trình chủ con số.
11. Không migration; cột trạng thái vẫn ba giá trị; bảng quyền không đổi.
12. Mỗi việc đỏ trước, xanh sau. Người kiểm độc lập đối chiếu mã với đúng ADR này và đặc tả, xếp mọi thay đổi vào «có nêu», «không nêu nhưng bắt buộc», «làm thêm»; phần «làm thêm» gỡ trước khi đưa lệnh nhập.

## Hệ quả chủ cần biết

- **Đảo hai điều của ADR-0276 sau chưa đầy một ngày.** Đơn Đối tác với vé thông thường lại được xác nhận tức thì; không còn «người phụ trách duyệt mọi đơn». Chốt chặn là tiền: vé khoá tới khi đủ tiền.
- **Máy của Bán hàng không rung khi Đối tác gửi đơn vé thông thường.** Đơn chỉ hiện ở thẻ Trang chủ và có tin trong Bảng tin. Ở bản 3.109, đơn chờ duyệt có báo đẩy; quay về Đ1 thì mất điều đó cho vé thông thường.
- **Vé vẫn bị giữ khi chưa trả tiền.** Đơn «Chờ thanh toán» mà Đối tác không trả thì vé nằm đó tới khi có người huỷ đơn.
- Thực tập tự xác nhận lại được đơn vé thông thường. Người văn phòng xác nhận thẳng không còn tự thành người phụ trách.
- Ở đơn nhân viên lập, «Đã thanh toán» có thể hiện khi tiền còn nằm ở nhân viên đã thu, chưa về công ty, vì đó là luật mở vé đang có.
- **Huy hiệu không còn cho biết đơn đã qua bước «Khách đã trả đủ».** Kế toán muốn tìm đơn sẵn sàng bấm «Hoàn thành» phải mở từng đơn; hôm nay Trang chủ không có thẻ nào cho việc này.
- Đơn «Trả lúc check-in» hiện «Chờ thanh toán» tới khi thu tiền mặt tại điểm. Đơn huỷ được hoàn một phần, công ty giữ phần còn lại, vẫn hiện «Đã hoàn tiền».
- **Không phải việc nhỏ.** Gỡ Đ1 và Đ2 của ADR-0276 chạm khoảng 35 tệp. Đ2 cần thêm một phép đọc tiền hàng loạt ở vùng tiền cho danh sách; tuy không đổi luật nhưng là mã chạm tiền nên phải có người kiểm độc lập. Trang Đơn hàng đang sát trần dung lượng; vượt thì trình chủ số đo, không tự nới.
- Phiếu hỗ trợ, sổ công nợ và dải «Đơn của tôi» vẫn hiện tên cũ của nhóm; là việc để sau nếu chủ muốn.
- Cần triển khai sau khi nhập bản chính; không có bước áp thay đổi dữ liệu. Trong lúc chờ, chủ có thể tự gạt tắt «Cần kiểm vé» cho các nhóm vé thông thường để bản 3.109 chạy gần như Đ1.

## Hoàn tác

Gỡ mã của từng điều là về như trước; không có dữ liệu phải chuyển lại. Hai điều độc lập, gỡ riêng được.

## Câu duyệt mẫu

«Duyệt ADR-0277 (Đ1, Đ2).» — tên thứ hai là «Chờ duyệt vé» như chủ đã chọn. Hoặc: «Duyệt ADR-0277 (Đ1, Đ2), tên thứ hai giữ «Chờ xác nhận».»
