# ADR-0258 — Đơn đối tác chưa có nơi đón vẫn xác nhận được; văn phòng điền sau, Điều phối xe giữ lượt; công tắc miễn nơi đón ở mọi lượt, kể cả chiều về

- **Trạng thái:** **accepted** 2026-12-11 — chủ dự án gõ trong phiên thi công, nguyên văn: «1-a, 2-a, duyệt ADR-0258, nên nhớ rằng ,ở màn hình của Quản trị hệ thống, cho phép bỏ qua yêu cầu bắt buộc nhập nơi đón, giờ đón đối với đơn được tạo bởi đối tác, vì chỉ cần đơn được gửi thành công thì những thông tin đó sẽ được vai nội bộ bổ sung». AI soạn (bản đề xuất 10/12) và chép lời duyệt, không tự duyệt.
- **Nguyên tắc chủ nhắc khi duyệt:** đơn do đối tác tạo chỉ cần gửi được; nơi đón, giờ đón do vai nội bộ bổ sung sau; Quản trị hệ thống bật, tắt việc miễn ở màn của mình (trang Cài đặt lập đơn: «Đối tác không nhập nơi đón», «Đơn đối tác không cần giờ đón»). Giờ đón đã theo nguyên tắc này trước ADR này: form đối tác không có ô giờ (ADR-0154 Đ1.1), thiếu giờ không làm Gửi đơn thất bại mà chỉ quyết đơn có chờ văn phòng không (ADR-0228 Đ3); ADR này không đổi phần giờ.
- **Lời chủ 10/12/2026** (trả lời bốn trường hợp phiên điều phối nêu), nguyên văn: «1- Đồng ý công tắc chỉ áp dụng cho tài khoản đối tác, 2- Đối tác gửi đơn chưa có nơi đón thì vẫn được xác nhận ngay , tóm lại là đơn vẫn được gửi. 3- Có dịch vụ cài 2 chiều, 4- loại bỏ mốc 6 tiếng để chuyển sang đặt gấp, không áp dụng ngưỡng 6 tiếng, mà là 15 phút (thay đổi trong bảng điều khiển của Admin được)».
- **Loại:** việc lớn (luồng xác nhận đơn, dữ liệu lượt đón của đơn đã xác nhận, lệnh xếp xe). **Cửa:** hai chiều — không migration, không đổi bảng; quay về hành vi cũ bằng một bản sửa mã.
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt:** 3 (Đ2, Đ3, Đ4).
- **Quan hệ với ADR cũ** (không sửa chữ ADR nào):
  - **Thay** ADR-0221 Đ3 (đơn không xác nhận được khi còn lượt thiếu nơi đón; 409 `pickup_place_required` ở mọi cửa xác nhận) và câu «Điều phối xe chỉ đọc đơn đã xác nhận nên không nhận lượt thiếu nơi đón» ở trang ghép của ADR-0221.
  - **Sửa** ADR-0221 Đ2: máy chủ ghi chữ tạm cho mọi lượt thiếu nơi đón, không chỉ chiều đi; luật an toàn chỉ còn quyết form HIỆN gì, không quyết đòi nơi đón.
  - **Giữ** ADR-0221 Đ1 (công tắc và ai được áp — ý 1 của chủ), ADR-0047 (lượt luôn có nơi đón trong cơ sở dữ liệu, bằng chữ tạm khi chưa biết), ADR-0134 (chọn Đón thì có lượt mở), ADR-0136 Đ7 (bảng «Còn vé» vẫn có ô nơi đón), ADR-0147 Đ3 (phí đã chụp không đổi khi thêm, bỏ lượt sau xác nhận), ADR-0228 Đ3 (khuôn «xác nhận ngay, văn phòng chốt sau, xe chưa xếp được tới khi có»).
- **Ngoài phạm vi:** ý 4 (hạn chốt 360 phút → 15 phút) không cần mã: ô «Hạn chốt trước giờ đón (phút)» ở Vận chuyển › Chính sách điều phối, Quản trị hệ thống tự đổi.
- **Xây trên lỗ đang hở:** không (không migration, HC-5.19 không chạm).

## Bối cảnh

ADR-0221 cho tài khoản Đối tác gửi đơn không nơi đón (máy chủ ghi chữ tạm «(chưa ghi nơi đón)»), nhưng chặn mọi cửa xác nhận tới khi văn phòng điền nơi đón ở «Còn vé». Hai hệ quả chủ không muốn: đơn đối tác không bao giờ tự xác nhận được dù dịch vụ không cần kiểm vé, và dịch vụ cài «Hai chiều» (mẫu tạo sẵn lượt về) thì form đối tác hiện đủ ô, lượt về thiếu nơi đón bị máy chủ trả 400. Bản chạy thật có dịch vụ cài hai chiều (lời chủ, ý 3). Điều phối xe gộp các khách cùng khoá nơi vào một điểm dừng, và mọi lượt mang chữ tạm có chung một khoá nơi.

## Quyết định

**Đ1 — Giữ (ý 1).** Công tắc «Đối tác không nhập nơi đón» chỉ áp cho tài khoản giữ quyền Đối tác, kể cả tài khoản lai (ADR-0221 Đ1). Văn phòng lập đơn, kể cả lập thay đối tác, vẫn nhập nơi đón.

**Đ2 — Thiếu nơi đón không chặn xác nhận ở cửa nào (ý 2, thay ADR-0221 Đ3).**
- Gửi đơn: lượt mang chữ tạm không còn đẩy đơn sang văn phòng. Đơn đi nhánh nào theo các luật khác (dịch vụ cần kiểm vé, lượt dưới hạn chốt, thiếu giờ theo công tắc giờ đón, thiếu phí). Dịch vụ không cần kiểm vé thì đơn xác nhận ngay.
- «Còn vé, xác nhận đơn»: ô «Nơi đón» của lượt đang thiếu vẫn có, không bắt buộc. Ghi thì ghi trong cùng lô xác nhận như ADR-0221.
- «Xác nhận đơn» của văn phòng cũng không xét. Mã lỗi 409 `pickup_place_required` bỏ.

**Đ3 — Sau xác nhận (câu 1 của chủ).**
- Người điền: người có ô «Sửa đưa đón» (`order.trip.edit`, không thêm quyền) — Bán hàng phụ trách sau khi nhận đơn, người phụ trách đơn, Quản trị, Quản trị hệ thống. Đối tác không tự điền. Sửa một lượt chưa có nơi đón thì chọn nơi đón cùng lúc (luật kiểm lượt không đổi).
- Điều phối xe (chủ chọn 1-a): lượt chưa có nơi đón không lên xe được (xếp, dời sang chuyến khác, thêm khi xe đang chạy đều bị từ chối); lý do giữ mới «Lượt đưa đón chưa có nơi đón», người xử lý Văn phòng; cổng cho xe chạy cũng giữ chuyến có lượt như vậy. Cùng khuôn lượt chưa có giờ (`CHUA_CO_GIO`), theo Hiến chương 5.7 (giữ đối tượng thiếu điều kiện, hiện lý do và người xử lý; đã duyệt). Danh sách lượt chờ xếp hiện «Chưa có nơi đón» thay chữ tạm.
- Chi tiết đơn hiện «Chưa có nơi đón»; đối tác thấy thêm «Văn phòng sẽ điền nơi đón.» (như ADR-0221). Biên nhận gửi khách không đổi: lượt chưa có nơi đón thì không ghi địa chỉ đón.

**Đ4 — Khi công tắc áp, không lượt nào bắt nơi đón (ý 3, sửa ADR-0221 Đ2).**
- Máy chủ ghi chữ tạm cho mọi lượt thiếu nơi đón, chiều đi lẫn chiều về, khi người gọi giữ quyền Đối tác và công tắc bật. Người khác vẫn bị từ chối «cần nơi đón».
- Form đối tác không báo «chưa có nơi đón» ở lượt nào khi công tắc áp, kể cả khi form đang hiện đủ ô.
- Dịch vụ cài «Hai chiều» (chủ chọn 2-a): form hiện gọn hai dòng «Chiều đi», «Chiều về» (lượt chưa có nơi đón ghi «Chưa có nơi đón»), không ô nào bắt buộc; đối tác bấm vào dòng để sửa, hoặc bỏ chiều về khi khách không về.

## Hai câu chủ chọn (chủ chọn 1-a, 2-a ngày 11/12)

**Câu 1 — Điều phối xe làm gì với lượt «Chưa có nơi đón»?**
- (a) *Khuyến nghị.* Chưa xếp lên xe được tới khi văn phòng điền nơi đón. Được: không xe nào chạy mà tài xế không biết đón ở đâu; khách khác nhau không bị dồn vào một điểm dừng. Mất: người xếp xe phải chờ văn phòng điền.
- (b) Xếp được, nhưng xe không được chạy tới khi có nơi đón (như lượt chưa có nơi trả). Được: xếp xe sớm. Mất: các lượt thiếu nơi đón trên một chuyến dồn vào một điểm dừng chung; điền xong phải bấm «cập nhật điểm» thêm một lần.

**Câu 2 — Dịch vụ cài «Hai chiều»: form đối tác hiện thế nào khi bấm «Đón»?**
- (a) *Khuyến nghị.* Hiện gọn hai dòng «Chiều đi», «Chiều về», không bắt nhập gì; bỏ được chiều về. Được: đối tác thấy đơn có chiều về và bỏ được khi khách không về. Mất: dài hơn dịch vụ một chiều hai dòng.
- (b) Ẩn hết như dịch vụ một chiều; chiều về theo cài đặt dịch vụ (cùng ngày đi, giờ về gợi ý, điểm đón chiều về là điểm trả mặc định nếu có). Được: gọn nhất. Mất: đối tác không thấy, không bỏ được chiều về; khách không về thì phí chiều về đã tính lúc xác nhận không tự bỏ khi văn phòng bỏ lượt (ADR-0147 Đ3 — phải điều chỉnh sổ công nợ có người thứ hai duyệt).

## Trang ghép

- **Bảng `ord_transfer_leg` nay chứa:** lượt có nơi đón thật; lượt mang chữ tạm của dữ liệu cũ; lượt mang chữ tạm của đơn nháp do tài khoản giữ quyền Đối tác lập lúc công tắc bật (ADR-0221); **mới:** lượt mang chữ tạm — chiều đi hoặc chiều về — của đơn đã xác nhận, chờ văn phòng điền.
- **Quyền (không đổi ô nào):** điền sau xác nhận `order.trip.edit` (Bán hàng `ownOrAssigned`, Bán hàng phụ trách nằm trong danh sách được giao; Quản trị, Quản trị hệ thống `any`; Đối tác `none`); điền lúc Còn vé `order.confirm.review`; xếp xe `trip.dispatch`; bật, tắt công tắc `settings.ops`.
- **Cổng nào canh cửa nào:** lập, lưu nháp — máy chủ ghi chữ tạm cho mọi lượt thiếu nơi đón chỉ khi người gọi giữ quyền Đối tác và công tắc bật. Xác nhận (Gửi đơn hai nhánh, Còn vé, Xác nhận đơn) — không xét nơi đón. Sửa đưa đón — lượt được sửa phải có nơi đón thật. Điều phối — lệnh xếp, dời, thêm khi xe chạy từ chối lượt mang chữ tạm; cổng cho xe chạy giữ chuyến có lượt như vậy. Giao diện — form đối tác bỏ báo thiếu nơi đón ở mọi lượt khi công tắc áp; ô nơi đón ở Còn vé không bắt buộc; Điều phối và chi tiết đơn hiện «Chưa có nơi đón».

## Đối chiếu (ADR-0160)

- **Theo Oracle:** đơn được đặt khi dòng còn thiếu thông tin giao hàng, nhưng dòng bị giữ ở bước giao, có lý do và người gỡ — đúng khuôn «giữ» của Hiến chương 5.7. Lệnh xếp xe vẫn đi qua một cổng có kiểm luật ở máy chủ.
- **Theo MWG:** đúng quy mô — không thêm hàng chờ hay màn mới; dùng lại nút «Sửa đưa đón», bộ mã lý do giữ của Điều phối, và kiểm định kỳ R-ORD-12 làm danh sách nhắc văn phòng.
- **Kernel 18:** chạm dòng 5 (vòng đời đơn: cổng xác nhận bớt một điều kiện) và dòng 9 (luồng, giữ: thêm một lý do giữ). Tờ khai không phải sửa.
- **Chọn:** luật «lượt chưa có nơi đón không lên xe» ở máy chủ, một hàm thuần dùng chung máy chủ và màn hình như `CHUA_CO_GIO`, không trigger mới (không migration). Bất biến lõi «lượt luôn có nơi đón» vẫn ở cơ sở dữ liệu như ADR-0047.

## Hệ quả

- Không migration. Mã lỗi `pickup_place_required` bỏ; trình duyệt còn bản cũ chỉ còn đoạn xử lý vô hại.
- Đơn đối tác có lượt thiếu nơi đón: phải có người mở đơn điền trước khi xếp xe. Chiều về không tự đi theo khi điền nơi đón chiều đi, nên điền cả nơi trả chiều về.
- Kiểm định kỳ R-ORD-12 sẽ đếm khác 0 trong lúc chờ văn phòng điền (cảnh báo, không chặn phát hành). Sửa chú thích của kiểm này làm lệnh nhập (`day-len`) hỏi lý do đổi tệp kiểm.
- Lượt mang chữ tạm, dù sinh từ đâu (kể cả dữ liệu cũ), đều bị Điều phối giữ như nhau.

## Tiêu chí nghiệm thu

- Công tắc bật, tài khoản Đối tác, dịch vụ không cần kiểm vé, «Đơn đối tác không cần giờ đón» bật: chọn «Đón», không gõ nơi đón, bấm Gửi đơn ⇒ đơn xác nhận ngay; chi tiết đơn ghi «Chưa có nơi đón».
- Đơn chờ văn phòng: bấm «Còn vé, xác nhận đơn» không ghi nơi đón ⇒ xác nhận được; có ghi ⇒ lượt có nơi đón thật.
- Dịch vụ cài «Hai chiều», công tắc bật, tài khoản Đối tác: không nhập nơi đón ở lượt nào vẫn lưu, gửi được (trước đây 400).
- Xếp lượt «Chưa có nơi đón» vào chuyến ⇒ bị từ chối với lý do «Lượt đưa đón chưa có nơi đón»; điền nơi đón bằng «Sửa đưa đón» xong ⇒ xếp được.
- Dịch vụ «Hai chiều», tài khoản Đối tác, công tắc bật: bấm «Đón» ⇒ form hiện hai dòng gọn «Chiều đi», «Chiều về» ghi «Chưa có nơi đón», không báo lỗi; bỏ được chiều về.
- Tài khoản Bán hàng gửi lượt không nơi đón ⇒ vẫn 400 «cần nơi đón». Công tắc tắt ⇒ Đối tác vẫn phải nhập nơi đón.

## Điều AI tự quyết (chủ bác được)

- Nhãn ô ở bảng Còn vé bỏ «(bắt buộc)», thành «Nơi đón · <chiều> · <dịch vụ>»; bỏ câu báo tại lượt «Ghi nơi đón cho lượt này.».
- Lý do giữ mới «Lượt đưa đón chưa có nơi đón»: ghép hai chữ đã có, cùng khuôn lý do «Lượt đưa đón chưa có nơi trả».
- Biên nhận gửi khách không đổi.
- R-ORD-12 giữ mức cảnh báo, nghĩa mới là danh sách nhắc văn phòng điền nơi đón.
