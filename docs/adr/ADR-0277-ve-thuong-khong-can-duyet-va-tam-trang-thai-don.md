# ADR-0277 — Vé thông thường không cần người phụ trách duyệt (chốt chặn là tiền); huy hiệu của đơn hiện tám trạng thái tính từ dữ liệu đang có

- **Trạng thái:** **accepted** 2026-12-19 — chủ dự án gõ trong phiên, nguyên văn: «Điều 1 - a giữ tên đang có, điều 2 -chấp nhận , theo khuyến nghị .» Câu này trả lời bản ba, là bản mở đầu bằng câu duyệt mẫu «Duyệt ADR-0277 bản ba (Đ1, Đ2): giữ ba tên đang có, chấp nhận chỗ lệch có chủ ý.» dành cho trường hợp chủ đồng ý cả hai khuyến nghị. Trước đó, tối 18/12, chủ gõ: «tóm lại giờ là thế nào, duyệt ADR00277 bản 2 chứ ? hãy chạy subagent để duỵệt giúp tôi, yêu cầu bám sát luật hệ thống và không được đoán mò, cần gì thêm thì phải hỏi tôi». Người soạn ghi hai lời này là lời duyệt Đ1 và Đ2 với hai lựa chọn: phương án (a) ở điều chọn thứ nhất, và chấp nhận chỗ lệch có chủ ý ở điều chọn thứ hai; cách hiểu này đã được nói rõ với chủ ở đầu câu trả lời kế tiếp, trước khi thi công. Nội dung Đ1, Đ2 theo lựa chọn chủ gõ 18/12: «Tôi quyết (1) - 1a, cần quyết định mới, 2- 2a, theo khuyến nghị, 3- ok đổi thành 8 tên trạng thái». Trước khi duyệt đã qua hai vòng soát độc lập chỉ đọc: vòng một soát sự thật của bản một (rút Đ3 mở vé cho Đối tác đứng tên); vòng hai thẩm định bản hai theo từng điều luật, kết luận «đủ điều kiện sau khi sửa và sau khi chủ trả lời»; bản ba sửa theo đó.
- **Loại:** việc lớn — luồng xác nhận đơn (Đ1); chữ trạng thái và một phép đọc tiền hàng loạt cho danh sách (Đ2). Không migration, không thêm bảng, không thêm ô quyền, cột trạng thái của đơn vẫn ba giá trị, không đổi luật tiền nào. **Cửa:** hai chiều — gỡ mã là hành vi về như cũ, không có bước dữ liệu; đơn đã được xác nhận trong lúc Đ1 chạy thì vẫn là đơn đã xác nhận (trạng thái đơn chỉ đi tới).
- **Xây trên lỗ đang hở:** không. `docs/quyen-hoan.json` không có mục nào ở vùng đơn, vé hay tiền của đơn.
- **Nguồn:** đặc tả ngắn `docs/superpowers/specs/2026-12-18-tam-trang-thai-don-ve-thuong-khong-can-duyet.md` (lời chủ chép nguyên văn ở đó). Khi hai văn bản lệch nhau, ADR này thắng.
- **Sửa:**
  - **ADR-0276 Đ1 và Đ2:** thu hồi. Cách đọc cờ «cần kiểm vé» trở lại đúng ADR-0136 Đ1 như trước ngày 18/12: dịch vụ không có dòng riêng, nhóm cũng không có dòng, hoặc dịch vụ nhập tay thì **không cần**. Các điều ADR-0276 đã sửa (ADR-0136 Đ1 và Đ3, ADR-0100 mục 5, ADR-0228 Đ3, ADR-0258 Đ2, ADR-0142 QĐ3, chữ dưới công tắc) có hiệu lực lại nguyên văn.
  - **ADR-0024 đ3 và ADR-0025 đ9** (tên hiển thị «Khách đã trả đủ», «Hoàn thành» suy từ hai mốc) và **lời chủ 7/11/2026** (đặc tả `docs/superpowers/specs/2026-11-05-doi-chu-da-giao.md`): bước «Khách đã trả đủ» giữ nguyên tên, nút, mốc và luật; chỉ thôi làm tên ở huy hiệu trạng thái (Đ2 điểm 3).
  - **Bảng tham chiếu** (`src/shared/bang-tham-chieu-khai-niem.ts`, Hiến chương 5.27): thêm bốn tên mới về tiền và nghĩa của chúng; ghi «Đã xác nhận», «Chưa xác nhận», «Đã huỷ» còn là tên nhóm.
  - Chủ chọn phương án (a) nên **không** sửa ADR-0166 mục 4 («Chữ «Nháp» không dùng lại trên giao diện», chủ chọn 4/11), ADR-0030 điều 3, và chữ «chờ xác nhận» của ADR-0136 Đ10, ADR-0135 Đ3, ADR-0142.
- **Giữ:** ADR-0276 Đ3 (thẻ «Đơn chưa có người phụ trách» hiện đơn ngay, không chờ 15 phút); phần còn lại của ADR-0136 và ADR-0142; ADR-0045 (báo đẩy khi đơn được xác nhận); ADR-0153 (máy giữ vé ngay sau khi xác nhận; vé đã xem không trả về kho); ADR-0168 Đ3, ADR-0170, ADR-0182, ADR-0272 (luật tiền mở vé); ADR-0170 Đ1 mục 1 (đơn văn phòng lập hộ thì Đối tác bên đặt không xem vé); ADR-0226 (Kế toán thuần không thấy số bán lẻ của đơn đối tác); ADR-0273; ADR-0246; ADR-0271; ADR-0166 và ADR-0030 (hai tên «Chưa xác nhận», «Chờ xác nhận»); ADR-0024 điều 4 (vùng đơn không đọc bảng của vùng tiền); ADR-0167.

## Bối cảnh (đọc mã bản 3.109, 18/12/2026)

1. Sáng 18/12 chủ duyệt ADR-0276: mọi dịch vụ chưa có dòng cờ mặc định là «cần», nên đơn Đối tác gửi phải chờ người giữ ô xét duyệt bấm «Còn vé». Bản 3.109 chạy thật lúc 14:41. Chiều cùng ngày chủ mô tả luồng mong muốn, trong đó vé thông thường của Đối tác «không cần xác nhận thủ công bởi người phụ trách» và chốt chặn là Kế toán xác nhận tiền. Hai lời trái nhau ở đúng điểm này; chủ chọn lời sau (1a).
2. Phần lớn luồng chủ mô tả đã chạy từ trước 3.109, chỉ khác tên gọi. Đơn Đối tác gửi với dịch vụ không cần kiểm vé được xác nhận ngay; máy giữ vé nhưng vé khoá tới khi đủ tiền. Ở đơn đã xác nhận có nút «Thanh toán đơn này cho công ty Tour Đảo» mở phiếu công nợ; mã QR hiện khi đơn còn nợ và công ty đã cài tài khoản nhận tiền. Đối tác bấm «Đã chuyển tiền» kèm ảnh biên lai; Kế toán hoặc Quản trị hệ thống xác nhận khoản nộp kèm mã giao dịch. «Hết vé» là huỷ đơn với lý do «Hết chỗ». «Duyệt trả sau» đổi đơn đã xác nhận sang Trả sau và mở vé.
3. Nền tảng không có trạng thái nào nói về tiền. Cột trạng thái của đơn có ba giá trị. Sáu tên người dùng thấy («Chưa xác nhận», «Chờ xác nhận», «Đã xác nhận», «Khách đã trả đủ», «Hoàn thành», «Đã huỷ») do một hàm ở `src/shared/order-status-label.ts` suy ra. Hàm đó được gọi cả ở biên nhận gửi khách, ba nút lọc, câu báo lỗi chuyển trạng thái, phiếu hỗ trợ, sổ công nợ, dải «Đơn của tôi»; nhiều chỗ trong số đó chỉ có ba giá trị của cột.
4. Danh sách đơn hôm nay không mang ba thứ cần để ra tên mới: hình thức thanh toán của đơn, «đã đủ tiền theo luật mở vé», và tình trạng hoàn tiền của đơn huỷ. Phép tính «đủ tiền» (`tienDonVe`, vùng tiền) đang tính từng đơn một và có ba nhánh: đơn Đối tác tự lập, đơn nhân viên lập mà bên đặt đang cầm tiền, đơn nhân viên lập khác. Vùng tiền đưa phép tính này ra qua cửa của nó và gốc lắp ráp (`src/index.ts`) trao cho route vé; vùng vé không tự đọc bảng tiền.
5. Báo cho văn phòng khi đơn được xác nhận, đọc từ mã, chưa chạy thử: đơn chưa có Hướng dẫn viên thì người giữ ô nhận đơn (Bán hàng, Quản trị, Hướng dẫn viên, Quản trị hệ thống; không gồm Kế toán) nhận tin «Có đơn mới <mã>, chưa có Hướng dẫn viên» ở ngăn «Của tôi», và tin ở ngăn đó có báo đẩy xuống điện thoại (ADR-0045). Tin riêng «Đơn <mã> đang Chờ Bán hàng nhận» chỉ ở Bảng tin, không báo đẩy. Theo ADR-0276 Đ3 đơn hiện ngay ở thẻ Trang chủ «Đơn chưa có người phụ trách».
6. Bước «Khách đã trả đủ» là bước chốt sau tour do hướng dẫn viên hoặc Quản trị bấm; chủ đặt tên này ngày 7/11 vì lúc đó tiền chưa chắc đã về công ty, tiền về đủ là bước «Hoàn thành» của Kế toán. Trang chủ hôm nay không có thẻ nào cho đơn sẵn sàng bấm «Hoàn thành».
7. Ô xem đơn và ô xem tiền có cùng phạm vi ở mọi vai (`src/shared/permissions.ts`), nên ai xem được một đơn thì cũng đã xem được tiền của đơn đó.

## Quyết định

**Đ1 — Vé thông thường không cần người phụ trách duyệt.**

1. Cách đọc cờ trở lại như trước bản 3.109: dịch vụ không có dòng riêng, nhóm cũng không có dòng, hoặc dịch vụ nhập tay thì **không cần kiểm vé**. Chỉ dịch vụ hoặc nhóm được gạt bật «Cần kiểm vé» (ví dụ vé Vinpearl có ăn) mới cần. Lượt đón dưới hạn chốt chưa đặt gấp vẫn làm đơn «cần» như ADR-0136.
2. Đối tác «Gửi đơn» với đơn không cần kiểm vé: đơn được xác nhận ngay, máy giữ vé, vé khoá tới khi đủ tiền theo luật mở vé đang có. Thiếu giờ đón lượt đầu sát hạn chốt hoặc thiếu phí đưa đón thì đơn vẫn chờ như ADR-0228 và ADR-0258.
3. Thực tập tự xác nhận được đơn mình lập với dịch vụ không cần kiểm vé, như trước 3.109 (ADR-0100 mục 5).
4. Nhân viên văn phòng bấm «Xác nhận đơn» như trước 3.109: việc bấm không làm người bấm thành người phụ trách. Người phụ trách chỉ có theo đúng ADR-0142 (người lập là Bán hàng tự mời mình thì thành người phụ trách ngay; mời người khác thì chờ người đó nhận; không mời ai thì ô để trống).
5. Đơn có dịch vụ cần kiểm vé: không đổi. Đối tác «Gửi đơn» hoặc nhân viên «Gửi kiểm vé» thì đơn chờ; người giữ ô xét duyệt bấm «Còn vé, xác nhận đơn» hoặc «Hết vé».
6. Văn phòng biết đơn tồn tại bằng những thứ đang có và được giữ nguyên: thẻ «Đơn chưa có người phụ trách» hiện đơn ngay (ADR-0276 Đ3), tin «Đơn <mã> đang Chờ Bán hàng nhận» ở Bảng tin, và tin kèm báo đẩy của ADR-0045 nêu ở Bối cảnh 5. Quyết định này không thêm và không bớt báo đẩy nào.
7. Mọi dòng cờ đã ghi, kể cả dòng «không cần» ghi trong lúc 3.109 chạy, giữ nguyên hiệu lực. Đơn đang chờ lúc triển khai vẫn chờ tới khi có người quyết hoặc người lập «Rút lại» rồi gửi lại.
8. Chữ dưới công tắc trở lại «Mặc định: không cần kiểm»; vé và nhóm chưa có dòng hiện công tắc ở Tắt.

**Đ2 — Huy hiệu trạng thái của đơn hiện một trong tám tên, máy tính từ dữ liệu đang có.**

| # | Tên ở huy hiệu (phương án a, chủ chọn) | Tên chủ nêu 18/12 (phương án b, không chọn) | Đơn nào mang tên này |
|---|---|---|---|
| 1 | **Chưa xác nhận** (tên đang có) | Nháp | chưa xác nhận, chưa gửi đi |
| 2 | **Chờ xác nhận** (tên đang có) | Chờ duyệt vé | chưa xác nhận, đang có một yêu cầu xác nhận mở, vì bất kỳ lý do nào (vé, giờ đón, phí đưa đón, đặt gấp) |
| 3 | **Chờ thanh toán** (mới) | như bên trái | đã xác nhận, hình thức Thanh toán ngay, chưa đủ tiền |
| 4 | **Xác nhận và chờ thanh toán** (mới) | như bên trái | đã xác nhận, hình thức Trả sau (theo hạn mức, theo dịch vụ, hoặc theo «Duyệt trả sau»), còn nợ |
| 5 | **Đã thanh toán** (mới) | như bên trái | đã xác nhận, đã đủ tiền, Kế toán chưa bấm «Hoàn thành» |
| 6 | **Hoàn thành** (tên đang có) | Đã hoàn thành | Kế toán đã bấm «Hoàn thành» |
| 7 | **Đã huỷ** (tên đang có) | Hủy | đã huỷ vì bất kỳ lý do nào, kể cả «Hết vé», và không thuộc dòng 8 |
| 8 | **Đã hoàn tiền** (mới) | như bên trái | đã huỷ, đã có khoản hoàn trả cho khách và không còn khoản hoàn nào chờ chi |

1. **Ở đâu.** Huy hiệu trạng thái của đơn ở danh sách Đơn hàng, ở trang danh sách đơn đang chờ, và ở đầu trang chi tiết đơn; cho nhân viên và Đối tác. Đơn ở Thùng rác giữ nhãn riêng «Đơn đã xoá», không thuộc tám tên.
2. **«Đủ tiền» ghép từ hai số đang có, không đặt luật tiền mới.** Đơn Thanh toán ngay: «đủ tiền» là đúng kết quả «đã thu đủ» mà phép tính của vùng tiền (`tienDonVe`) đang trả cho cổng mở vé (ADR-0170 Đ2, ADR-0182, ADR-0272 Đ2). Ở đơn Đối tác tự lập, kết quả đó chỉ nhận tiền đã về công ty và đã được Kế toán xác nhận; ở đơn nhân viên lập, nó nhận cả tiền nhân viên đã thu, theo luật chủ duyệt 17/12. Đơn Trả sau: «đủ tiền» là số nợ của đơn bằng 0, đúng số đang hiện ở khối Thanh toán («còn nợ …», «Đã thu đủ»). Đây là điều kiện để đặt TÊN, khác với cổng mở vé của đơn Trả sau (vé mở trước khi trả); cổng vé không đổi. Với đơn thuộc diện đối tác và Thanh toán ngay, lúc đơn sang «Đã thanh toán» cũng là lúc vé mở; với đơn khác (đơn khách lẻ có vé mở ngay khi xác nhận, đơn Trả sau, đơn không có vé điện tử) tên chỉ nói về tiền.
3. **Tên chỉ theo việc duyệt và theo tiền, không theo bước «Khách đã trả đủ».** Bước đó giữ nguyên nút, mốc, luật khoá đơn và tên bước trong mọi câu đang có. Huy hiệu không còn cho biết đơn đã qua bước đó. Đơn đã qua bước đó mà tiền chưa đủ theo điểm 2 vẫn hiện «Chờ thanh toán».
4. **Hai mức tên.** Tám tên trên là tên chi tiết ở huy hiệu. Ba tên nhóm theo cột trạng thái («Chưa xác nhận», «Đã xác nhận», «Đã huỷ») vẫn dùng ở ba nút lọc của danh sách và trong câu báo khi một lệnh chuyển trạng thái bị từ chối.
5. **Nơi đặt mã, theo cách đang có.** Hàm đặt tên là hàm thuần ở `src/shared/`, không đọc cơ sở dữ liệu. Số liệu tiền do vùng tiền cung cấp qua cửa của nó; gốc lắp ráp trao cho route của danh sách và route chi tiết đơn, như đang trao `tienDonVe` cho route vé. Vùng đơn không đọc bảng của vùng tiền (Hiến chương 5.3, ADR-0024 điều 4). Phép đọc hàng loạt cho danh sách phải cho đúng kết quả của phép tính từng đơn ở cả ba nhánh của nó; không được thành một cách tính thứ hai (Hiến chương 5.4). Máy chủ gửi tên kèm từng đơn; màn không tự tính.
6. **Giữ chữ đang có, không đổi lần này:** chữ khách đọc ở biên nhận và ảnh gửi khách; phiếu hỗ trợ; sổ công nợ; dải «Đơn của tôi»; tên nút và công tắc; nhật ký đã ghi.
7. **Ai thấy.** Ai xem được đơn thì thấy huy hiệu của đơn đó. Vì ô xem đơn và ô xem tiền cùng phạm vi ở mọi vai (Bối cảnh 7), huy hiệu không cho ai biết thêm điều họ chưa được xem. Kế toán thuần vẫn không thấy số bán lẻ của đơn đối tác (ADR-0226); huy hiệu chỉ là tên, không kèm số.

## Hai điều chủ đã chọn khi duyệt (19/12/2026)

Chủ chọn **phương án (a)** ở điều thứ nhất và **chấp nhận** ở điều thứ hai. Phần dưới giữ nguyên chữ lúc trình để còn tra lý do.

**Điều chọn thứ nhất — ba tên trùng nghĩa với tên đang có** (chữ người dùng thấy do chủ chọn, Hiến chương 5.27).

- **(a) Giữ ba tên đang có** «Chưa xác nhận», «Chờ xác nhận», «Hoàn thành», và giữ «Đã huỷ»; chỉ thêm bốn tên mới về tiền. Không đảo điều chủ chọn 4/11 (ADR-0166 mục 4: «Chữ «Nháp» không dùng lại trên giao diện»). «Chờ xác nhận» đúng cho mọi lý do chờ. Không chỗ nào khác trên màn phải đổi chữ. **Người soạn khuyến nghị (a). Chủ chọn (a).**
- **(b) Dùng tên chủ nêu 18/12** «Nháp», «Chờ duyệt vé», «Đã hoàn thành», «Hủy». Phải đảo ADR-0166 mục 4. «Chờ duyệt vé» sẽ hiện cả ở đơn chờ vì giờ đón hay phí đưa đón. Tên cũ đang nằm ở nhiều chỗ khác trên màn (đo thô, chưa đếm chính xác: chữ «chờ xác nhận» ở 79 dòng thuộc 56 tệp, gồm thẻ Trang chủ, trang danh sách chờ, tin báo, câu báo sau «Gửi đơn», bài hướng dẫn, kho trợ lý); theo luật một khái niệm một tên các chỗ đó phải đổi theo. «Hủy» trùng chữ với nút «Huỷ». Không chọn.

**Điều chọn thứ hai — chấp nhận một chỗ lệch có chủ ý khỏi Hiến chương 5.27** (muốn lệch phải có ADR ghi «lệch có chủ ý» và chủ duyệt).

- Chỗ lệch: huy hiệu chi tiết hơn ba nút lọc và các màn phụ. Cụ thể: tên «Đã huỷ» mang hai phạm vi (nút lọc «Đã huỷ» gồm cả đơn đang hiện «Đã hoàn tiền», còn huy hiệu «Đã huỷ» thì không); tên «Chưa xác nhận» cũng vậy (đã thế từ trước); phiếu hỗ trợ, sổ công nợ và dải «Đơn của tôi» vẫn hiện tên nhóm «Đã xác nhận» ở đơn mà huy hiệu ghi «Chờ thanh toán» hay «Đã thanh toán».
- **Chấp nhận:** ADR này ghi đây là **lệch có chủ ý**; khi thi công ghi thêm một dòng ở `docs/SYSTEM-DESIGN.md` §16 và nghĩa của hai mức tên ở bảng tham chiếu. Dọn khi chủ giao việc đổi các màn phụ; không đặt hạn. **Người soạn khuyến nghị chấp nhận. Chủ chấp nhận.**
- **Không chấp nhận:** phải đổi cùng lúc ba nút lọc (lọc theo tiền ở máy chủ), phiếu hỗ trợ, sổ công nợ, dải «Đơn của tôi» và câu báo lỗi. Phạm vi lớn hơn nhiều. Không chọn.

## Không làm

- **Không mở vé cho Đối tác đứng tên trên đơn do nhân viên lập giùm** (Đ3 của bản một, đã rút). ADR-0170 Đ1 mục 1 đã chủ ý loại ca này. Xem vé là đóng dấu vé «đã lộ», và vé đã lộ không trả về kho. Một ô quyền `ve.cap.send` đang gác chung xem vé, gửi vé, cấp vé, tạo và thu hồi đường dẫn, nên không cấp riêng «xem và gửi» được nếu không thêm ô quyền. Hai việc còn mở `BL-DC-HUY-GHI-TAY`, `BL-DC-CHUYEN-CONG-TY-GIU` ở `docs/BACKLOG.md` nằm đúng vùng này. Muốn mở thì cần một quyết định riêng.
- Không đổi luật báo đẩy; không tự huỷ đơn chờ thanh toán lâu; không lọc theo tám tên; không đổi tên nút; không cho Kế toán lập đơn; không gộp bước «Lưu» và «Xác nhận đơn» của nhân viên.

## Trang ghép (`CLAUDE.md` §9)

Đ1 và Đ2 độc lập: Đ1 đổi lúc nào đơn được xác nhận, Đ2 chỉ đổi tên hiện ra; làm riêng, gỡ riêng được. Không bảng nào nhận loại dữ liệu mới. Không dòng nào của bản đồ quyền đổi; không cổng route nào đổi; không chỗ giao diện ẩn hay hiện theo quyền nào đổi nghĩa. Chỗ hai điều gặp nhau: đơn Đối tác được xác nhận ngay theo Đ1 sẽ mang tên «Chờ thanh toán» của Đ2. Thứ tự thi công: Đ1 (gỡ phần Đ1, Đ2 của ADR-0276, giữ Đ3) → hàm thuần đặt tên và bảng tham chiếu → phép đọc tiền hàng loạt ở vùng tiền kèm bài so với phép tính từng đơn → máy chủ gửi tên → huy hiệu ở ba màn → người kiểm độc lập.

## Đối chiếu

- **Oracle:** trạng thái người dùng thấy là giá trị suy ra từ các sự kiện đã ghi (đơn được xác nhận, khoản thu, khoản hoàn), không phải một cột thứ hai phải giữ cho khớp; mọi lần đổi thật vẫn đi qua một lệnh có kiểm quyền và dấu vết. Việc «vé nào phải duyệt» là dữ liệu có hiệu lực do người có quyền gạt, không sửa mã.
- **MWG:** một chữ cho một trạng thái; làm từng bước nhỏ, đổi tên hiển thị trước, không đổi dữ liệu.
- **Hiến chương (các điều đã duyệt):** 1.4 và 5.4 (một sự thật, mỗi số tiền một hàm) nên «đủ tiền» dùng lại số của vùng tiền và phép đọc hàng loạt phải trùng kết quả; 5.3 nên vùng đơn không đọc bảng tiền; 5.27 (một khái niệm một tên): phương án (a) giữ tên đang có nên không sinh tên trùng nghĩa, nhưng hai mức tên vẫn là một chỗ **lệch có chủ ý**, chủ đã chấp nhận ở điều chọn thứ hai.
- **Kernel 18:** chạm dòng 5 (vòng đời đơn: chỉ đổi tên hiển thị), dòng 9 (luồng, giữ, duyệt: Đ1), dòng 13 (hình chiếu tiền: thêm một phép đọc). Tờ khai không cần sửa.
- **Chọn:** theo ba lựa chọn của chủ. Hợp quy mô khoảng 30 nhân viên: không thêm bảng, không thêm công tắc, không thêm ô quyền.

## Phương án bị loại

- **Lưu tám trạng thái vào cơ sở dữ liệu (2b):** hai nơi cùng giữ một sự thật, khó quay lại. Chủ không chọn.
- **Giữ mặc định «cần» của ADR-0276 rồi gạt tắt từng nhóm vé thông thường:** làm được ngay không cần mã, nhưng mỗi vé thêm sau lại rơi vào «cần». Chủ chọn 1a.
- **Gán «Đã thanh toán» cho mọi đơn đã qua bước «Khách đã trả đủ»** (bản một): trái lời chủ 7/11.
- **Tách «Đã duyệt vé và chờ thanh toán» và «Không có vé và hủy đơn» thành trạng thái riêng (3b):** chủ chọn gộp.

## Tiêu chí nghiệm thu

1. Đối tác chưa có hạn mức gửi đơn với dịch vụ không có dòng cờ ⇒ đơn được xác nhận ngay, huy hiệu «Chờ thanh toán»; vé đã giữ, Đối tác chưa xem được; đơn có ngay ở thẻ «Đơn chưa có người phụ trách».
2. Cùng đơn đó: Bán hàng có tin «Có đơn mới <mã>, chưa có Hướng dẫn viên» ở ngăn «Của tôi» (bài kiểm ghi lại hành vi đang có; nếu kết quả khác Bối cảnh 5 thì báo chủ, không sửa luật báo).
3. Đối tác bấm «Đã chuyển tiền» kèm biên lai ⇒ vẫn «Chờ thanh toán». Kế toán xác nhận khoản nộp đủ ⇒ «Đã thanh toán», và Đối tác xem được vé.
4. Đơn có dịch vụ gạt bật «Cần kiểm vé»: Đối tác gửi ⇒ «Chờ xác nhận»; «Còn vé, xác nhận đơn» ⇒ «Chờ thanh toán»; «Hết vé» ⇒ «Đã huỷ». Đơn vé thông thường chờ vì thiếu phí đưa đón ⇒ cũng «Chờ xác nhận».
5. Nhân viên lập đơn cho đối tác rồi «Xác nhận đơn» ⇒ «Chờ thanh toán», ô người phụ trách trống nếu không mời ai; «Duyệt trả sau» ⇒ «Xác nhận và chờ thanh toán» và vé mở; trả hết nợ ⇒ «Đã thanh toán»; «Hoàn thành» ⇒ «Hoàn thành».
6. Đối tác có hạn mức gửi đơn vé thông thường ⇒ «Xác nhận và chờ thanh toán», xem được vé ngay.
7. Đơn đã qua bước «Khách đã trả đủ» mà Đối tác chưa nộp đủ về công ty ⇒ «Chờ thanh toán». Đơn «Trả lúc check-in» chưa thu ⇒ «Chờ thanh toán».
8. Đơn huỷ không có tiền ⇒ «Đã huỷ». Đơn huỷ có tiền, đã ghi chi hoàn và không còn khoản chờ chi ⇒ «Đã hoàn tiền». Đơn mới lưu ⇒ «Chưa xác nhận». Thực tập tự xác nhận được đơn vé thông thường.
9. Đ1 điểm 7 và 8: một dòng «không cần» ghi trước lúc triển khai vẫn có hiệu lực; vé chưa có dòng hiện công tắc Tắt và chữ «Mặc định: không cần kiểm».
10. Mọi đơn không ở Thùng rác có đúng một tên trong tám tên (bài kiểm duyệt hết các tổ hợp trạng thái, hình thức, đủ tiền, hoàn tiền). Đơn ở Thùng rác vẫn «Đơn đã xoá».
11. Tên ở huy hiệu của một đơn trên danh sách luôn trùng tên ở trang chi tiết của chính đơn đó; phép đọc tiền hàng loạt trùng kết quả phép tính từng đơn trên cả ba nhánh (đơn Đối tác tự lập, đơn nhân viên lập có bên đặt cầm tiền, đơn nhân viên lập khác).
12. Không đổi một chữ: biên nhận và ảnh gửi khách, ba nút lọc, câu báo lỗi chuyển trạng thái, phiếu hỗ trợ, sổ công nợ, dải «Đơn của tôi».
13. Bảng tham chiếu có đủ bốn tên mới kèm nghĩa và nghĩa của hai mức tên; bài canh bảng tham chiếu xanh.
14. Đo thời gian máy chủ trả danh sách 50 đơn trước và sau trên cùng dữ liệu thử; tăng quá 20 % thì dừng và trình chủ con số. Gói trang Đơn hàng không vượt trần dung lượng đang có; vượt thì dừng và trình chủ số byte.
15. Kịch bản bấm thử trên trình duyệt cho danh sách Đơn hàng và trang đơn chạy lại; bài đo khung giao diện đạt.
16. Không migration; cột trạng thái vẫn ba giá trị; bảng quyền không đổi.
17. Mỗi việc đỏ trước, xanh sau. Người kiểm độc lập đối chiếu mã với đúng ADR này và đặc tả, xếp mọi thay đổi vào «có nêu», «không nêu nhưng bắt buộc», «làm thêm»; phần «làm thêm» gỡ trước khi đưa lệnh nhập.

## Hệ quả chủ cần biết

- **Đảo hai điều của ADR-0276 sau chưa đầy một ngày.** Đơn Đối tác với vé thông thường lại được xác nhận tức thì; không còn «người phụ trách duyệt mọi đơn». Chốt chặn là tiền: vé khoá tới khi đủ tiền.
- **Báo về điện thoại đổi nội dung, đọc từ mã và chưa chạy thử.** Ở bản 3.109 người xét duyệt nhận báo «đơn đang chờ xác nhận». Theo Đ1, với vé thông thường họ nhận báo «Có đơn mới <mã>, chưa có Hướng dẫn viên» (tin của ADR-0045), không còn tin «chờ xác nhận». Kế toán không nhận tin này.
- **Vé vẫn bị giữ khi chưa trả tiền.** Đơn «Chờ thanh toán» mà Đối tác không trả thì vé nằm đó tới khi có người huỷ đơn.
- Thực tập tự xác nhận lại được đơn vé thông thường. Người văn phòng xác nhận thẳng không còn tự thành người phụ trách.
- Ở đơn nhân viên lập, «Đã thanh toán» có thể hiện khi tiền còn nằm ở nhân viên đã thu, chưa về công ty, vì đó là luật mở vé đang có.
- **Huy hiệu không còn cho biết đơn đã qua bước «Khách đã trả đủ».** Kế toán muốn tìm đơn sẵn sàng bấm «Hoàn thành» phải mở từng đơn; hôm nay Trang chủ không có thẻ nào cho việc này.
- Đơn «Trả lúc check-in» hiện «Chờ thanh toán» tới khi thu tiền mặt tại điểm. Đơn huỷ được hoàn một phần, công ty giữ phần còn lại, vẫn hiện «Đã hoàn tiền». Nút lọc «Đã huỷ» gồm cả đơn đang hiện «Đã hoàn tiền».
- **Không phải việc nhỏ.** Toàn bộ ADR-0276 chạm 54 tệp ngoài tài liệu (14 tệp mã và khung thử, 40 tệp bài kiểm); phần của Đ3 nằm trong số đó và được giữ, phần riêng của Đ1 và Đ2 chưa tách ra đếm. Đ2 cần thêm phép đọc tiền hàng loạt ở vùng tiền; tuy không đổi luật nhưng là mã chạm tiền nên phải có người kiểm độc lập.
- Cần triển khai sau khi nhập bản chính; không có bước áp thay đổi dữ liệu. Trong lúc chờ, chủ có thể tự gạt tắt «Cần kiểm vé» cho các nhóm vé thông thường để bản 3.109 chạy gần như Đ1.

## Hoàn tác

Gỡ mã của từng điều là hành vi về như trước; không có dữ liệu phải chuyển lại. Hai điều độc lập, gỡ riêng được. Đơn đã được xác nhận trong lúc Đ1 chạy vẫn là đơn đã xác nhận.

## Lời duyệt

Xem dòng «Trạng thái» ở đầu tệp.
