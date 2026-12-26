# Đối tác tự xem tổng mình còn phải trả Tour Đảo (phần 1b của việc tách hai luồng tiền)

- **Ngày:** 2026-12-24. **Trạng thái:** đặc tả ngắn, bản 1, **chủ đã duyệt 24/12/2026**: chủ dự án bấm nút trả lời «Duyệt phần 1b» cho câu «Đặc tả phần 1b: bạn duyệt theo khuyến nghị ở ba câu hỏi, hay cần sửa?» (lựa chọn kia là «Sửa phần 1b»). Người chép hiểu là: câu 1 chọn **a** (mục mới là danh sách duy nhất; «Trả sau của tôi» giữ hai câu, bỏ danh sách đơn); câu 2 chọn các chữ ở cột khuyến nghị (tên mục «Công nợ với Tour Đảo»; dòng tổng «Bạn còn phải trả Tour Đảo … ₫»; chiều ngược «Tour Đảo cần trả lại bạn … ₫»; câu trống «Bạn không còn khoản nào phải trả Tour Đảo.»; «chỉ gồm đơn bạn lập»); câu 3 chọn **a** (thành viên có mục, chỉ gồm đơn chính họ lập). Chủ nói khác thì sửa dòng này. Đặc tả chưa qua người kiểm độc lập hay phiên thẩm định. AI soạn, không tự duyệt. Chưa có dòng mã nào. Kế hoạch thi công: `docs/superpowers/plans/2026-12-24-doi-tac-xem-tong-phai-tra-ke-hoach.md`.
- **Nguồn:** chủ dự án bấm «Soạn phần 1b» ngày 24/12/2026; bản nghiên cứu `docs/superpowers/specs/2026-12-24-nghien-cuu-tach-hai-luong-thanh-toan.md` (mục 9 phần 1b, mục 17); đặc tả phần 1 đã duyệt `docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md`.
- **Mã được đọc:** bản chính `9418fd4d`: mục «Trả sau của tôi» (`web/tra-sau-cua-toi.ts`, `GET /api/tra-sau/cua-toi`), luật ai mở được Phiếu công nợ (`src/shared/cong-no-dai-ly.ts`), ô quyền `credit.own.view`, quyết định 0271, 0198, 0081. Chưa nhìn màn chạy thật.

## 1. Việc gì, cho ai, vì sao

Hôm nay đối tác chỉ thấy số phải trả Tour Đảo của từng đơn (cột «Còn thu», Phiếu công nợ). Họ không có nơi nào xem tổng. Mục «Trả sau của tôi» ở trang «Của tôi» chỉ cộng đơn trả sau, nên đối tác thanh toán ngay không có gì để xem. Việc này thêm vào trang «Của tôi» một mục cho tài khoản Đối tác: tổng còn phải trả Tour Đảo và danh sách các đơn còn phải trả, mỗi đơn có lối mở Phiếu để chuyển tiền. Chỉ thêm hiển thị; không đổi luật tiền nào.

**Không ai thấy số nào mới:** mỗi số ở mục này là tổng của những đơn mà chính người đó hôm nay đã mở được Phiếu công nợ.

## 2. Màn trông thế nào

- Một mục mới ở trang «Của tôi», đứng ngay dưới phần tài khoản, chỉ hiện cho tài khoản Đối tác.
- Dòng đầu, chữ lớn: «Bạn còn phải trả Tour Đảo … ₫».
- Các dòng phụ, chỉ hiện khi khác 0: «trong đó quá hạn … ₫» (nhấn mạnh); «trong đó … ₫ chờ Kế toán xác nhận»; «Tour Đảo cần trả lại bạn … ₫» (đứng riêng, không trừ vào số phải trả).
- Danh sách đơn còn phải trả. Mỗi đơn: mã đơn, ngày đi, số còn phải trả, hạn trả nếu là đơn trả sau, dấu quá hạn nếu có, và «đang chờ Kế toán xác nhận … ₫» nếu đã bấm «Đã chuyển tiền». Bấm vào đơn thì mở Phiếu công nợ của đơn đó (nơi có mã QR và nút «Đã chuyển tiền» như hôm nay).
- Thứ tự: đơn quá hạn trước; rồi ngày đi gần nhất; rồi số lớn.
- Người quản lý của một tổ chức đối tác thấy thêm một nhóm mang tên tổ chức, với tổng và danh sách của mọi đơn đứng tên tổ chức. Thành viên của tổ chức thấy nhóm mang tên tổ chức kèm chữ «chỉ gồm đơn bạn lập».
- Không còn khoản nào: «Bạn không còn khoản nào phải trả Tour Đảo.» Mục vẫn hiện, để đối tác biết xem ở đâu.
- Lỗi tải: mục báo lỗi và có nút thử lại; không được lặng lẽ ẩn đi, vì ẩn sẽ bị hiểu là hết nợ.
- Không hiện hạn mức hay hạn mức còn lại (giữ quyết định 0198).

## 3. Xong khi (ví dụ nhìn thấy được)

- **Ví dụ 1.** Lễ tân A có hai đơn đã xác nhận đứng tên mình. Đơn 1 (thanh toán ngay, đi 28/12): phải trả 997.500 ₫, chưa trả. Đơn 2 (trả sau, còn trong hạn): phải trả 950.000 ₫, đã chuyển 500.000 ₫ và Kế toán đã xác nhận. A mở «Của tôi», thấy «Bạn còn phải trả Tour Đảo 1.447.500 ₫» và hai đơn: đơn 1 «997.500 ₫ · đi 28/12», đơn 2 «450.000 ₫ · hạn trả …».
- **Ví dụ 2, khoản chờ.** A bấm «Đã chuyển tiền» 997.500 ₫ cho đơn 1. Dòng đầu vẫn 1.447.500 ₫, thêm «trong đó 997.500 ₫ chờ Kế toán xác nhận». Kế toán xác nhận xong, A mở lại: «Bạn còn phải trả Tour Đảo 450.000 ₫», đơn 1 hết khỏi danh sách.
- **Ví dụ 3, quá hạn.** Đơn 2 quá hạn trả. Thêm dòng «trong đó quá hạn 450.000 ₫»; đơn 2 đứng đầu danh sách, có dấu «Quá hạn».
- **Ví dụ 4, Tour Đảo thu dư.** Đối tác B có một đơn mà hướng dẫn viên đã thu của khách 1.000.000 ₫ trong khi B chỉ phải trả 950.000 ₫, và một đơn khác còn phải trả 300.000 ₫. B thấy «Bạn còn phải trả Tour Đảo 300.000 ₫» và dòng riêng «Tour Đảo cần trả lại bạn 50.000 ₫». Hai số không tự trừ cho nhau.
- **Ví dụ 5, tổ chức.** Chị C là người quản lý của Công ty lữ hành X. X có ba đơn còn phải trả, tổng 5.000.000 ₫; trong đó anh D (thành viên) lập hai đơn, tổng 3.200.000 ₫. C thấy nhóm «Công ty X»: 5.000.000 ₫, ba đơn. D thấy nhóm «Công ty X · chỉ gồm đơn bạn lập»: 3.200.000 ₫, hai đơn. Cả C và D mở được Phiếu để xem nhưng không có nút «Đã chuyển tiền» (như hôm nay: văn phòng ghi thay).
- **Ví dụ 6, khớp các nơi khác.** Số của một đơn ở mục này bằng số trên Phiếu công nợ và ở cột «Còn thu» của danh sách Đơn hàng. Tổng của A ở đây bằng hàng của A trong thẻ «Đối tác nợ» của Kế toán (phần 1).
- **Đơn nào được tính:** như phần 1 (đã xác nhận, chưa huỷ, chưa «Hoàn thành», có Phiếu, số khác 0), và chỉ những đơn người xem mở được Phiếu.
- **Quyền:** tài khoản nhân viên không có mục này. Tài khoản vừa là nhân viên vừa giữ quyền Đối tác không có mục này. Máy chủ lấy hồ sơ từ phiên đăng nhập, không nhận mã hồ sơ từ trình duyệt; đối tác không cách nào xem được số của đối tác khác.
- **Điện thoại (khổ 390):** không cuộn ngang, không cắt số.

## 4. Không làm lần này

- Không làm «sổ theo tháng» cho đối tác của quyết định 0081 (số dư theo sổ, hoa hồng từng đơn). Mục này đọc số của Phiếu công nợ, không đọc sổ.
- Không cho một lần chuyển tiền trả nhiều đơn; không nút «trả hết».
- Không đổi Phiếu công nợ, không đổi nút «Đã chuyển tiền», không đổi ai được bấm nút đó.
- Không báo đẩy, không nhắc nợ tự động.
- Không đưa tổng lên đầu danh sách Đơn hàng (trang đó đang sát trần cỡ gói).

## 5. Loại việc

- [ ] Việc nhỏ.
- [x] Việc lớn (hiển thị tiền cho đối tác) ⇒ thi công xong phải có người kiểm độc lập, chỉ đọc, và người đánh giá giao diện ở khổ 390 và 1280.
- Cần ADR không: không, nếu chủ chọn 1b ở câu hỏi 1. Không đổi ô quyền, không ai thấy số mới, gỡ đi là về như cũ. Nếu chủ chọn 1a thì cách hiện của mục «Trả sau của tôi» (quyết định 0173 Đ3 mục 3, 0198 Đ1 mục 5) đổi theo; đặc tả này ghi lời chủ làm căn cứ, chủ muốn có ADR riêng thì nói.

## 6. Câu hỏi cho chủ

1. **Mục mới và mục «Trả sau của tôi» sống chung thế nào?**
   - a (khuyến nghị): mục mới là danh sách duy nhất các đơn còn phải trả. Mục «Trả sau của tôi» giữ hai câu đang có (thời hạn trả và ân hạn; số đang nợ trả sau), bỏ danh sách đơn. Lý do: một đơn trả sau không hiện ở hai nơi với hai kiểu chữ.
   - b: thêm mục mới, giữ nguyên «Trả sau của tôi». Đơn trả sau sẽ hiện ở cả hai mục.
2. **Chữ trên màn** (chưa có dòng riêng trong bảng tên):
   - Tên mục: «Công nợ với Tour Đảo» (khuyến nghị; đối tác đã quen qua «Phiếu công nợ với Tour Đảo») / «Tiền phải trả Tour Đảo».
   - Dòng tổng: «Bạn còn phải trả Tour Đảo … ₫» (tên bạn đã chọn ngày 22/12 cho trang đơn).
   - Chiều ngược khi chính đối tác đọc: «Tour Đảo cần trả lại bạn … ₫» (khuyến nghị; cùng kiểu «Bạn còn phải trả») / giữ «Tour Đảo cần trả lại đối tác … ₫» như ở màn của Kế toán.
   - Câu trống: «Bạn không còn khoản nào phải trả Tour Đảo.»
   - Chữ của thành viên: «chỉ gồm đơn bạn lập».
3. **Thành viên của tổ chức có mục này không?**
   - a (khuyến nghị): có, chỉ gồm đơn chính họ lập, ghi rõ chữ «chỉ gồm đơn bạn lập». Họ đã xem được từng Phiếu của các đơn đó.
   - b: không; chỉ đối tác cá nhân và người quản lý của tổ chức có mục này.

## 7. Điều AI tự quyết (chủ bác được)

- Đặt ở trang «Của tôi», không dựng trang riêng, không đặt ở danh sách Đơn hàng.
- Mục luôn hiện cho tài khoản Đối tác, kể cả khi không còn khoản nào.
- Tổng là cộng các đơn đang phải trả; phần Tour Đảo cần trả lại đứng riêng, không trừ (đúng cách phần 1 đang cộng).
- Số tính ở máy chủ bằng đúng hàm gom của phần 1; trình duyệt chỉ vẽ. Vì vậy phần 1b thi công **sau** phần 1.
- Đơn đã vào Thùng rác: vẫn tính vào tổng, hiện một dòng «Đơn đã xoá» không kèm mã đơn (đối tác không nhận mã đơn đã xoá, theo luật đang có). Người thi công đối chiếu lại quyết định 0165 trước khi làm.
- Bấm vào đơn thì mở thẳng Phiếu công nợ, dùng lối mở Phiếu đang có.
- Kèm một mục mới trong bài Hướng dẫn Đối tác về cách xem tổng và cách trả tiền cho Tour Đảo. Bài hiện chưa nhắc «Thanh toán đơn này cho công ty Tour Đảo» hay «Đã chuyển tiền» (người soạn đã tìm trong `src/shared/huong-dan-doi-tac.ts`, không thấy).

## 8. Đối chiếu

- **Theo Oracle:** quyền xét đủ ai × thao tác × phạm vi dữ liệu, ở máy chủ: hồ sơ lấy từ phiên, phạm vi là đúng những đơn người đó mở được Phiếu. Một số tiền một hàm: dùng lại hàm gom của phần 1.
- **Theo MWG:** một sự thật, mỗi vai một góc nhìn: số đối tác thấy ở đây chính là số Kế toán thấy ở thẻ «Đối tác nợ». Đúng quy mô: một mục trên trang có sẵn, không dựng màn mới.
- **Kernel 18:** chạm dòng 4 (quyền và phạm vi dữ liệu: không đổi ô, thêm một đường đọc), 13 và 15; tờ khai không phải sửa.
- **Chọn:** thêm một chỗ nhìn cho đối tác, không đổi quyền. Lỗi thật nó chặn: đối tác thanh toán ngay không biết tổng mình còn phải trả, phải mở từng đơn hoặc gọi văn phòng. Lệch có chủ ý: không làm theo cách của quyết định 0081 (đọc sổ), vì theo hướng chủ đã chọn, sổ không lúc nào ghi đối tác đang nợ.

## 9. Cho phiên thi công

- Thi công ở phiên trên máy của chủ, sau khi phần 1 đã có câu đọc «đơn được tính» và hàm gom (V1, V2 của kế hoạch phần 1). Phiên đám mây không đưa được mã ra.
- Route mới, cổng `orders`, hỏi `can(staff, "credit.own.view", { ownerId: staff.id })` như `GET /api/tra-sau/cua-toi` (`src/modules/billing/index.ts`); chỉ nhận tài khoản Đối tác theo `laTaiKhoanDoiTac` (`src/shared/cong-no-dai-ly.ts`). Hồ sơ: `staff.partyId`; tổ chức mình quản lý: `toChucToiQuanLy()` (đã tiêm cho route trên); thành viên và đơn mình lập: cùng hàm đang quyết cờ «xem được phiếu» của quyết định 0271 Đ2, không viết vị từ thứ hai.
- Phạm vi đơn của một người = đúng tập đơn mà `xemDuocPhieuCongNo` trả «được». Viết bài so đôi: với cùng dữ liệu, mọi đơn trong mục đều mở được Phiếu bằng tài khoản đó, và không đơn nào mở được Phiếu mà có số khác 0 lại thiếu trong mục.
- Màn: mục mới ở `public/account.html`, vẽ ở một tệp cạnh `web/tra-sau-cua-toi.ts`; khởi chạy từ `web/account.ts`. Chữ thuần đặt ở `src/shared/`, có bài kiểm. Nếu chủ chọn 1a: hai câu của `dongTraSauCuaToi` (`src/shared/han-muc-tra-sau-hien-thi.ts`) giữ nguyên, chỉ bỏ danh sách đơn ở `web/tra-sau-cua-toi.ts`; bài của quyết định 0198 (chữ không chứa số hạn mức) phải giữ xanh.
- Bài kiểm viết đỏ trước: sáu ví dụ ở mục 3; ca quyền (nhân viên, tài khoản lai, đối tác khác); ca không nhận mã hồ sơ từ trình duyệt; ca lỗi tải hiện lỗi chứ không ẩn. Kịch bản Chrome ở khổ 390 và 1280.
- Hàm quyết cờ «xem được phiếu» của tổ chức: `xemPhieuToChuc` (`src/modules/orders/index.ts:169`), nhận `{ laQuanLyCuaBen, tuCachCuaToi }` do gốc lắp ráp tiêm; `GET /api/orders` đang tính cờ này cho từng hàng.
- Chưa kiểm khi soạn: trang «Của tôi» của đối tác trên điện thoại hiện dài tới đâu.

## Sửa đổi 25/12/2026: đơn trong Thùng rác KHÔNG tính

- Lời chủ 25/12/2026 (phiên trên máy của chủ, nguyên văn): «tôi đã quyết «Không tính» đơn trong Thùng rác (25/12, ở phiên thi công thẻ «Đối tác nợ»). Thẻ và mục của đối tác (phần 1b) đều không tính đơn đã xoá; không thêm ngoại lệ vào bài canh Thùng rác. Hai nhánh tham khảo claude/doi-tac-no và claude/doi-tac-xem-tong còn tính, đừng theo chúng ở điểm này.»
- Thay gạch «Đơn đã vào Thùng rác: vẫn tính vào tổng…» ở trên: mục của đối tác không cộng, không hiện dòng «Đơn đã xoá».

## Sửa đổi 26/12/2026: đơn đã «Hoàn thành» còn nợ thì được tính

- Lời chủ 26/12/2026: được hỏi «Bạn đồng ý tính cả đơn «Hoàn thành» còn nợ vào mục của đối tác và thẻ «Đối tác nợ» của Kế toán chứ?», chủ trả lời «đồng ý» (phiên điều phối trên máy của chủ).
- Thay chữ «chưa «Hoàn thành»» ở mục 3, gạch «Đơn nào được tính»: đơn đã «Hoàn thành» mà Công nợ còn lại vẫn dương thì được tính, cả Thanh toán ngay lẫn Trả sau, đơn cách cũ lẫn đơn theo cách ghi sổ mới. Đơn «Hoàn thành» đã hết nợ không hiện. Đơn «Hoàn thành» mà Tour Đảo cần trả lại đối tác: chủ chưa được hỏi, giữ như trước (không tính). Đơn đã huỷ, trong Thùng rác, đã xoá hẳn vẫn không tính.
