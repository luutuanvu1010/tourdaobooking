# ADR-0267 — Phủ nốt nút «Xoá» cho bảy loại còn thiếu, thêm «Sửa» cho liên hệ của hồ sơ

- **Trạng thái:** **accepted** 2026-12-11 — chủ dự án gõ trong khung trò chuyện của phiên soạn, nguyên văn: *«Duyệt ADR-0267; cho phép xây trên HC-5.19, có ghi lý do»*. Lời cho phép chép ở `docs/quyen-hoan.json`, khoá `xay_tren_cho_phep_adr_0267`. Lúc duyệt chưa có dòng mã nào; thi công theo kế hoạch `docs/superpowers/plans/2026-12-11-phu-not-nut-xoa-ban-mot.md`. AI soạn, không tự duyệt (Hiến pháp N3). Lời giao của chủ dự án 11/12/2026, gõ ở khung trò chuyện, nguyên văn: *«thiết kế thêm tính năng cho phép Quản trị hệ thống, Quản trị , được phép xóa một số bản ghi như : Danh bạ, xe, giấy tờ..... . Tóm lại tất cả những dữ liệu gì nhập vào đều có cơ chế cho phép sửa, cập nhật, xóa, đình chỉ.... được»*. Ba câu của đặc tả chủ trả lời *«Theo khuyến nghị»* (bấm nút trả lời; chưa phải câu duyệt ADR này).
- **Đặc tả:** `docs/superpowers/specs/2026-12-11-phu-not-sua-xoa-ngung-moi-loai-du-lieu.md`.
- **Loại:** việc lớn (dữ liệu: bảng dấu đã xoá mới cùng trigger; quyền: hàm quyền xoá cho bảy loại). **Cửa:** hai chiều (chỉ thêm bảng; không dòng cũ nào đổi; bỏ nút thì bảng mới để trống).
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt:** 1.
- **Xây trên lỗ đang hở: HC-5.19** (sao lưu, khôi phục thử theo lịch; `docs/quyen-hoan.json`). Lý do xin xây: như ADR-0238, ADR-0240, ADR-0247, quyết định này chỉ THÊM trạng thái «đã xoá»; không dòng nào bị xoá thật, nên không làm tăng phần dữ liệu có thể mất; phần cơ sở dữ liệu đã diễn tập khôi phục đạt ngày 2026-12-03.
- **Dựa trên:** ADR-0238 Đ1 (nghĩa của «Xoá»), Đ3 (ai xoá được gì), Đ5 (thêm loại bằng một ADR ngắn), Đ6 («Khôi phục»); ADR-0240 («Quyền xoá» theo vai trò); ADR-0242 Đ3 (xoá một bước); ADR-0247 (khuôn bảng dấu, trigger, 409, 410).
- **Sửa ADR cũ:** không đổi chữ nào. «Chuyến xe» và «phiếu hỗ trợ» nằm trong mục «Không làm lần này» của ADR-0247; nay do ADR này quyết.

## Bối cảnh (đọc mã ở bản chính ngày 11/12/2026)

Mười ba loại đã có nút «Xoá» vào «Dữ liệu đã xoá» (ADR-0238, 0247, 0264). Còn bảy loại người dùng nhập mà chưa xoá được: chuyến xe; điểm đến; khu vực địa điểm; nhóm dịch vụ và đặc điểm dịch vụ; liên hệ và quan hệ của hồ sơ; tài khoản nhận tiền của hồ sơ; góp ý / báo lỗi. Liên hệ của hồ sơ chỉ có thêm và kết thúc, ghi sai không sửa được. Quản trị chưa tự xoá được không phải do thiếu mã: công tắc «Quyền xoá» của vai Quản trị (ADR-0240) do Quản trị hệ thống bật ở «Quản lý tài khoản»; chủ chọn tự bật, không đổi luật.

## Quyết định

**Đ1 — Bảy loại nhận nút «Xoá»** (liên hệ và quan hệ của hồ sơ tính một loại, hai dòng ở bảng Đ2 vì khác ô quyền), đúng nghĩa ADR-0238 Đ1: bản ghi vào «Dữ liệu đã xoá», rời mọi danh sách, ô chọn và màn của mọi vai; không dòng nào bị xoá thật; Quản trị hệ thống thấy và «Khôi phục» được.

**Đ2 — Ai xoá được.** Đủ cả hai: có «Quyền xoá» (`data.trash`) và có ô sửa của chính loại đó hôm nay. Không thêm ô quyền, không đổi giá trị ô nào.

| Loại | Ô sửa đi kèm hôm nay | Điều kiện trước, máy chủ tự làm trong cùng lô (Đ3) | Còn vướng thì chặn (409) |
|---|---|---|---|
| Chuyến xe | ô điều phối chuyến | chuyến đã huỷ hoặc đã hoàn tất mới xoá được; máy chủ KHÔNG tự huỷ | chuyến chưa huỷ, còn khách, còn khoản tiền xe chưa quyết toán |
| Điểm đến | ô sửa điểm đến | tự tắt | còn dịch vụ, địa điểm hoặc đơn chưa xong gắn điểm đến |
| Khu vực địa điểm | ô quản lý địa điểm | tự ngưng | còn địa điểm chưa xoá thuộc khu vực |
| Nhóm dịch vụ, đặc điểm dịch vụ | ô sửa nhóm và đặc điểm | tự ngưng | còn dịch vụ chưa xoá thuộc nhóm; đặc điểm còn luật bán hoặc chính sách giá đang hiệu lực trỏ tới |
| Liên hệ của hồ sơ | ô sửa hồ sơ (hồ sơ gắn tài khoản: thêm luật cấp bậc) | tự kết thúc | là liên hệ dùng để đăng nhập hoặc nhận mã |
| Quan hệ của hồ sơ | ô quản trị | tự kết thúc | quan hệ đang là căn cứ của quyền xem (quản lý tổ chức, tài xế của nhà xe) mà còn việc dở |
| Tài khoản nhận tiền của hồ sơ | ô sửa tài khoản nhận tiền | — | còn khoản chi chờ xác nhận dùng tài khoản đó |
| Góp ý / báo lỗi | ô tiếp nhận góp ý (hôm nay chỉ Quản trị hệ thống) | phải đã đóng | đang xử lý |

Hệ quả: Quản trị không xoá được góp ý và điểm đến nếu hôm nay không sửa được chúng; muốn mở thì là quyết định quyền riêng. «Khôi phục» giữ ô `data.restore` (chỉ Quản trị hệ thống), theo lựa chọn 3(a) của chủ.

**Đ3 — Xoá một bước, khôi phục không tự bật lại** (ADR-0242 Đ3, ADR-0247 Đ3). Riêng chuyến xe: máy chủ không tự huỷ chuyến khi xoá, vì huỷ chuyến có hệ quả với khách và tài xế; người dùng huỷ trước, rồi mới xoá.

**Đ4 — Lịch sử giữ tên.** Đơn, chuyến và sổ cũ vẫn hiện tên điểm đến, khu vực, nhóm dịch vụ, người liên hệ đã xoá. Mã của bản ghi đã xoá vẫn giữ chỗ.

**Đ5 — «Sửa» cho liên hệ của hồ sơ.** Thêm lệnh sửa sai một dòng liên hệ (cùng ô quyền với thêm liên hệ), ghi nhật ký trước → sau nhưng không ghi số điện thoại, email vào nhật ký. Liên hệ dùng để đăng nhập không sửa ở đây, vẫn đi đường đổi thông tin đăng nhập đã có.

**Đ6 — Lớp chặn** theo khuôn ADR-0247 Đ7: bảng dấu đã xoá do module chủ giữ, công bố qua view; trigger (không xoá dòng dấu, khôi phục một lần, chưa nghỉ thì chưa vào được, đã xoá thì không sửa được); cửa ghi trả 410; bài soát bất biến dữ liệu cho từng loại. Chỗ nào chỉ có lớp máy chủ thì kế hoạch thi công phải ghi rõ «dựa vào máy chủ».

**Đ7 — Hai bản phát hành.** Bản một: chuyến xe, điểm đến, khu vực địa điểm, nhóm và đặc điểm dịch vụ. Bản hai: liên hệ (sửa và xoá), quan hệ, tài khoản nhận tiền của hồ sơ, góp ý.

## Không làm lần này

Xoá mất hẳn (ADR-0265 đang đề xuất ở bản sửa riêng khác). Sổ tiền: khoản thu, khoản nộp, dòng sổ, quyết toán (Hiến chương 4.2: ghi dòng đảo). Nhật ký. Vé đã cấp (đã có huỷ). Thông báo đã gửi (đã có thu hồi). Các bảng có ngày hiệu lực: giá theo mùa, chính sách giá, mức riêng, luật bán, phí đơn (đã có kết thúc; lựa chọn 2(a) của chủ). Hành khách của đơn (sửa trong đơn). Đổi ô quyền của bất kỳ vai nào. Đổi công tắc «Quyền xoá» (chủ tự bật).

## Đối chiếu

- **Oracle** (một sự thật; lệnh và dấu vết; luật sát dữ liệu): bản ghi chính còn giao dịch trỏ tới thì chỉ đóng hiệu lực, không xoá; mỗi lần đóng là một lệnh có kiểm quyền, để lại ai, lúc nào, lý do. Đ1, Đ3, Đ6 làm đúng vậy. Oracle cho sửa điểm liên lạc của một bên và giữ lịch sử; Đ5 theo đó.
- **MWG** (quyền theo vai và phạm vi; từng bước nhỏ): ai quản thứ gì mới thao tác thứ đó, cấp trên khôi phục. Đ2 giữ đúng; Đ7 chia hai bước nhỏ.
- **Chọn:** dùng lại nguyên khuôn của mười ba loại trước, không thêm quyền, không thêm màn mới ngoài khối ở «Dữ liệu đã xoá». Hợp quy mô khoảng 30 nhân viên: luật «còn vướng» đếm trực tiếp.
- **Kernel 18:** chạm dòng **4** (quyền: hàm quyền xoá mới, không ô mới), **5** (vòng đời: trạng thái đã xoá của bảy loại), **12** (nhật ký xoá, khôi phục, sửa liên hệ). Tờ khai không phải sửa chữ.

## Trang ghép (`CLAUDE.md` §9)

1. **Bảng nào nhận loại dữ liệu mới.** Mỗi module chủ giữ dấu đã xoá của bản ghi mình: vận chuyển (chuyến xe), địa điểm (điểm đến, khu vực), danh mục (nhóm, đặc điểm), hồ sơ (liên hệ, quan hệ, tài khoản nhận tiền), góp ý. `audit_log` nhận hành động xoá và khôi phục của từng loại, thêm hành động sửa liên hệ.
2. **Dòng bản đồ quyền chạm.** Không thêm, không đổi giá trị ô nào. Hàm quyền xoá mới đọc `data.trash` kèm ô sửa của từng loại.
3. **Cổng nào canh cửa nào.** Route xoá đứng sau cổng hiện có của loại đó và hỏi hàm quyền xoá trong thân xử lý; route khôi phục hỏi `data.restore`. Giao diện chỉ ẩn/hiện nút theo cùng hàm, không phải cổng.

## Hệ quả chủ cần biết

- Xoá chuyến xe không huỷ hộ chuyến: phải huỷ trước.
- Khôi phục trả bản ghi về ở trạng thái nghỉ (đã tắt, đã ngưng, đã kết thúc); muốn dùng lại thì bật lại bằng tay.
- Mỗi bản phát hành có bước áp thay đổi dữ liệu (thêm bảng).
- Số loại ở «Dữ liệu đã xoá» tăng thêm tám khối; trang đó có thể cần gom nhóm, sẽ đưa ảnh cho chủ xem trước.

## Tiêu chí nghiệm thu

1. Quản trị có «Quyền xoá» mở một chuyến xe đã huỷ, bấm «Xoá»: chuyến rời mọi danh sách. Chuyến chưa huỷ: không có nút; gọi thẳng máy chủ bị từ chối 409 kèm câu chỉ chỗ vướng.
2. Xoá một khu vực không còn địa điểm, một nhóm dịch vụ không còn dịch vụ: rời danh sách và ô chọn; đơn cũ vẫn hiện tên. Còn bản ghi con thì 409.
3. Sửa một dòng liên hệ ghi sai của hồ sơ: màn hiện giá trị mới; nhật ký có dòng sửa, không chứa số điện thoại hay email.
4. Xoá một liên hệ, một quan hệ đã hết việc dở, một tài khoản nhận tiền không còn khoản chờ: rời màn hồ sơ.
5. Người không có «Quyền xoá», hoặc có nhưng không sửa được loại đó: không thấy nút; gọi thẳng máy chủ bị từ chối 403.
6. Quản trị hệ thống thấy từng loại ở «Dữ liệu đã xoá» kèm người xoá, lúc xoá, lý do; «Khôi phục» đưa bản ghi về trạng thái nghỉ. Quản trị không thấy nút «Khôi phục».
7. Gọi thẳng một cửa ghi vào bản ghi đã xoá: 410.
8. `npm test`, `npm run typecheck`, `npm run test:e2e` xanh; bài soát bất biến dữ liệu đạt; người kiểm độc lập báo đạt; người chấm giao diện chấm các màn có nút mới.

## Điều AI tự quyết (chủ bác được)

- Tách «liên hệ» và «quan hệ» thành hai dòng ở bảng Đ2, vì hai ô quyền khác nhau.
- Dùng lại chữ đã có trong bảng từ ngữ («Xoá», «Khôi phục», «Dữ liệu đã xoá», «Sửa»); câu «còn vướng» mới chưa có trong bảng thì đưa chủ chọn lúc thi công.
- Danh sách «còn vướng» ở Đ2 là khung; kế hoạch thi công đọc mã từng loại và có thể thêm điều chặn (chỉ siết), không bớt.

## Câu duyệt mẫu

«Duyệt ADR-0267; cho phép xây trên HC-5.19, có ghi lý do.»
