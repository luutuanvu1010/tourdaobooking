# ADR-0247 — Nút «Xoá» cho xe, giấy tờ và địa điểm

- **Trạng thái:** **accepted** 2026-12-09 — chủ dự án gõ trong khung trò chuyện, nguyên văn: *«Duyệt ADR-0247; cho phép xây trên HC-5.19, có ghi lý do.»*. Lời giao ban đầu ngày 2026-12-08, nguyên văn, gõ ở khung trò chuyện: *«làm nốt nút Xoá cho xe, giấy tờ, địa điểm cho tới khi hoàn tất và ra lệnh triển khai»*. AI soạn 2026-12-08, không tự duyệt (Hiến pháp N3); theo tiền lệ ADR-0238 (lời giao khác với duyệt ADR) nên bản thi công chờ câu duyệt riêng này rồi mới nhập vào bản chính. Lúc duyệt, bản thi công đã qua người kiểm độc lập chỉ đọc (phần máy chủ: đạt ở vòng hai) và người chấm giao diện (một phát hiện Nặng, đã sửa); chi tiết ở `docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md`.
- **Loại:** việc lớn (dữ liệu: năm bảng mới cùng trigger; quyền: thêm hàm quyền xoá cho năm loại). **Cửa:** hai chiều (chỉ thêm bảng; không dòng cũ nào đổi; bỏ nút thì bảng mới để trống).
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt:** 1.
- **Xây trên lỗ đang hở: HC-5.19** (sao lưu, khôi phục thử theo lịch; `docs/quyen-hoan.json`). Lý do xin xây: như ADR-0238 và ADR-0240, quyết định này chỉ THÊM trạng thái «đã xoá»; không dòng nào bị xoá thật, nên không làm tăng phần dữ liệu có thể mất; phần cơ sở dữ liệu đã diễn tập khôi phục đạt ngày 2026-12-03. Chủ dự án cho phép ngày 2026-12-09 trong chính câu duyệt ở dòng Trạng thái; lời cho phép chép ở `docs/quyen-hoan.json`, khoá `xay_tren_cho_phep_adr_0247`.
- **Dựa trên:** [ADR-0238](ADR-0238-nguoi-duoc-cap-quyen-xoa-du-lieu-vao-cho-chi-toan-quyen-thay.md) Đ1 (nghĩa của «Xoá»), Đ3 (ai xoá được gì), Đ5 («thêm loại nào sau này thì bằng một ADR ngắn»), Đ6 (trang của Quản trị hệ thống, «Khôi phục»); [ADR-0240](ADR-0240-quyen-xoa-theo-vai-tro-va-ten-du-lieu-da-xoa.md) (tên «Dữ liệu đã xoá», «Quyền xoá» theo vai trò); ADR-0242 Đ3 (xoá một bước); [ADR-0244](ADR-0244-xem-nhu-vai-tro-mang-quyen-xoa-theo-cong-tac.md).
- **Sửa ADR cũ:** không đổi chữ nào. Danh sách «không thuộc quyết định này» ở ADR-0238 Đ5 có «xe, địa điểm»; hai loại đó, cùng giấy tờ, nay do ADR này quyết.

## Bối cảnh (đọc mã ở bản chính ngày 8/12/2026)

Chủ dự án 8/12 nêu mục tiêu, nguyên văn: *«tất cả dữ liệu nhập vào như : đơn, khách, xe, giấy tờ,.... đều có thể sửa, thêm ,xóa được tùy theo vai trò sử dụng»*. Nút «Xoá» đã có cho bảy loại (đơn hàng; hồ sơ; tài khoản; dịch vụ; vai trò đối tác; cấp độ đại lý; mức hoa hồng). Xe, giấy tờ của xe, giấy tờ của hồ sơ và địa điểm mới có thêm và sửa. Giấy tờ đã có «Sửa sai → Nhập nhầm cả dòng (huỷ dòng này)», nhưng dòng đã huỷ vẫn nằm trong lịch sử giấy tờ.

## Quyết định

**Đ1 — Năm loại bản ghi nhận nút «Xoá»**, đúng nghĩa ADR-0238 Đ1: xe; giấy tờ của xe; giấy tờ của hồ sơ là người; giấy tờ của hồ sơ là tổ chức; địa điểm. Bản ghi vào «Dữ liệu đã xoá», rời mọi danh sách, ô chọn và màn của mọi vai, kể cả người vừa xoá. Không dòng nào bị xoá thật. Quản trị hệ thống thấy ở «Dữ liệu đã xoá» và «Khôi phục» được.

**Đ2 — Ai xoá được.** Đủ cả hai, hỏi cùng một bảng quyền (ADR-0238 Đ3): có «Quyền xoá» (`data.trash`) và có ô sửa của loại đó. Không thêm ô quyền mới.

| Loại | Ô sửa đi kèm | Hôm nay ai giữ ô đó |
|---|---|---|
| Xe, giấy tờ của xe | `vehicle.manage` | Quản trị, Quản trị hệ thống |
| Giấy tờ của hồ sơ (người, tổ chức) | `party.document.write`, kèm luật cấp bậc tài khoản như cửa sửa giấy tờ hôm nay | Quản trị, Quản trị hệ thống |
| Địa điểm | `admin.manage` | Quản trị, Quản trị hệ thống |

Hệ quả: Kế toán và Quản lý bán hàng không xoá được năm loại này dù có «Quyền xoá», vì hôm nay họ không sửa được chúng. «Khôi phục» giữ ô `data.restore` (chỉ Quản trị hệ thống).

**Đ3 — Xoá một bước** (ADR-0242 Đ3). Người dùng chỉ bấm «Xoá» và ghi lý do. Trong cùng một lô ghi, máy chủ tự đưa bản ghi về trạng thái nghỉ rồi mới ghi dấu đã xoá: xe về «Ngừng dùng»; địa điểm về «Ngưng dùng»; giấy tờ đang hiện hành thì huỷ dòng. «Khôi phục» không tự bật lại: xe trở về ở trạng thái ngừng dùng, địa điểm ở trạng thái ngưng dùng, giấy tờ trở về như một dòng đã huỷ trong lịch sử.

**Đ4 — Còn đang được dùng thì chưa xoá được.** Máy chủ từ chối (409) kèm câu chỉ chỗ cần xử lý trước, theo khuôn «còn vướng» đã có.

- Xe: còn chuyến chưa chạy xong (luật ngừng dùng xe có sẵn); còn khung bận chưa rút ở tương lai.
- Địa điểm: còn chặng đưa đón của đơn chưa xong; còn điểm dừng của chuyến chưa chạy xong; còn mẫu chặng hiện hành; còn đề nghị chuyển khách đang chờ; còn vai đang mở gắn địa điểm; còn phân công đang mở.
- Giấy tờ: dòng đã ẩn danh theo yêu cầu xoá dữ liệu cá nhân thì không vào «Dữ liệu đã xoá» (nó đã rỗng, và thuộc luồng khác). Dòng cũ đã được gia hạn (chưa huỷ, đã có dòng mới thay) thì chưa xoá riêng được: phải xoá dòng mới hơn trước. Xoá theo thứ tự từ mới tới cũ thì dòng nào cũng xoá được. Lý do: dấu đã xoá chỉ nhận dòng đã huỷ, để một dòng nằm trong «Dữ liệu đã xoá» không bao giờ tự thành hiện hành trở lại.

**Đ5 — Lịch sử giữ tên** (tiền lệ ADR-0238 Phần 2, P2-1). Chuyến đã chạy, bảng kê tiền xe và đơn cũ vẫn hiện biển số xe và tên địa điểm. Số khung của xe đã xoá vẫn giữ chỗ, không nhập trùng được. Biển số thì theo luật có sẵn: xe đã ngừng dùng không giữ biển số (xe bán đi rồi đăng ký lại cùng biển là có thật), mà xe đã xoá luôn là xe đã ngừng dùng, nên nó cũng không giữ biển. Xoá xe thì giấy tờ và khung bận của xe ẩn theo xe, không thành dòng riêng trong «Dữ liệu đã xoá»; khôi phục xe thì chúng về nguyên.

**Đ6 — Ảnh giấy tờ theo luật đã có, không thêm ngoại lệ** (Hiến chương 5.25: ảnh giấy tờ chỉ giữ khi giấy tờ chưa hết hạn, chưa bị thay, chưa huỷ). Giấy tờ ở «Dữ liệu đã xoá» luôn là dòng đã huỷ (Đ3), nên ảnh của nó vào hàng «ảnh cần xoá» như ảnh của mọi dòng đã huỷ khác. Bản đề xuất đầu ghi «giữ ảnh để khôi phục về đủ»; đã bỏ trước khi trình, vì trái 5.25 và không có ích: khôi phục xong giấy tờ vẫn là dòng đã huỷ, ảnh vẫn thuộc hàng cần xoá.

**Đ7 — Lớp chặn.** Bảng dấu đã xoá và bản ghi gốc có trigger ở cơ sở dữ liệu (không xoá dòng dấu, khôi phục một lần, chưa nghỉ thì chưa vào được, đang ở «Dữ liệu đã xoá» thì không sửa được, không gắn dòng con mới vào bản ghi đã xoá). Cửa ghi của máy chủ trả 410 «Dữ liệu này đã bị xoá». Hai chỗ **chỉ có lớp máy chủ và bài soát dữ liệu, không có trigger**: bảng của vận chuyển trỏ tới địa điểm, và chặng đưa đón của đơn. Lý do: thêm trigger ở đó phải nới danh sách view mà trigger của vận chuyển được đọc, và đơn nháp lưu lại bằng xoá rồi chèn (ADR-0047). Ghi là «dựa vào máy chủ» cho hai chỗ này.

## Không làm lần này

Chuyến xe (đã có «Huỷ»), vé, dòng sổ tiền, nhóm hỗ trợ và phiếu hỗ trợ. Xoá mất hẳn (ADR-0239, chủ gác 8/12). Đổi ô quyền của bất kỳ vai nào.

## Đối chiếu

- **Oracle** (một sự thật; lệnh và dấu vết; luật sát dữ liệu): bản ghi chính không bị xoá khi còn giao dịch trỏ tới, chỉ đóng hiệu lực; mọi lần đóng đi qua một lệnh có kiểm quyền và để lại ai, lúc nào, lý do. Đ1, Đ3, Đ4, Đ7 làm đúng như vậy. Oracle cho quản trị viên tự mở thêm quyền theo trách nhiệm; ở đây quyền xoá đi kèm đúng ô sửa đã có (Hiến chương 5.8).
- **MWG** (quyền theo vai và phạm vi; từng bước nhỏ): nhân viên chỉ thao tác trên thứ mình quản lý, cấp trên khôi phục. Đ2 giữ đúng: ai sửa được loại nào thì mới xoá được loại đó.
- **Chọn:** dùng lại nguyên khuôn của bảy loại trước, không thêm quyền, không thêm màn; phần mới chỉ là năm bảng dấu và các chỗ lọc khi đọc. Hợp quy mô khoảng 30 nhân viên: ít xe và ít địa điểm, nên luật «còn vướng» đếm trực tiếp, không cần hàng đợi.
- **Kernel 18:** chạm dòng **4** (quyền: năm hàm quyền xoá mới, không ô mới), **5** (vòng đời: trạng thái đã xoá của năm loại), **12** (nhật ký xoá và khôi phục). Tờ khai `docs/kernel-18.md` không phải sửa chữ.

## Trang ghép (`CLAUDE.md` §9)

1. **Bảng nào nhận loại dữ liệu mới.** Mỗi module chủ giữ dấu đã xoá của bản ghi mình và công bố qua view: vận chuyển (`vc_vehicle_trash`, `vc_vehicle_document_trash`), hồ sơ (`pty_person_document_trash`, `pty_organization_document_trash`), địa điểm (`loc_location_trash`). `audit_log` nhận mười hành động mới (xoá và khôi phục của năm loại).
2. **Dòng bản đồ quyền chạm.** Không thêm, không đổi giá trị ô nào. Hàm quyền xoá mới đọc kèm `data.trash` với `vehicle.manage`, `party.document.write`, `admin.manage`.
3. **Cổng nào canh cửa nào.** Route xoá đứng sau cổng văn phòng và hỏi hàm quyền xoá trong thân xử lý; route khôi phục và danh sách đã xoá hỏi `data.restore`. Mọi cửa ghi vào bản ghi đã xoá trả 410. **Chỗ giao diện ẩn/hiện:** nút «Xoá» trên màn xe, giấy tờ, địa điểm chỉ hiện khi hàm quyền xoá cho phép; giao diện không phải cổng.

## Hệ quả chủ cần biết

- Xoá giấy tờ đang hiện hành của xe thì xe thành «thiếu giấy», và chuyến của xe đó bị nhắc như mọi trường hợp thiếu giấy hôm nay.
- Khôi phục giấy tờ không làm nó thành hiện hành lại; muốn dùng tiếp thì nhập dòng mới.
- Địa điểm đã xoá vẫn tính là «khu vực còn địa điểm» khi xét tắt một khu vực (tiền lệ của nhóm dịch vụ).
- **Ảnh của giấy tờ đã xoá vào hàng «ảnh cần xoá»** (Đ6), như ảnh của giấy tờ đã huỷ hôm nay. Nếu ảnh đã bị xoá khỏi kho rồi mới khôi phục giấy tờ, thì giấy tờ về mà không còn ảnh. Trong lúc giấy tờ nằm ở «Dữ liệu đã xoá», không ai mở được ảnh của nó.
- Giấy tờ của hồ sơ đã gộp không xoá, không khôi phục được, như mọi cửa sửa giấy tờ khác của hồ sơ đã gộp.
- Thêm năm bảng vào cơ sở dữ liệu, nên lần triển khai này có bước áp thay đổi dữ liệu.

## Bổ sung khi thi công (2026-12-08, trước khi chủ duyệt)

Các điểm dưới đây lộ ra khi viết mã. Người thi công chọn theo khuôn cũ; chủ duyệt ADR là duyệt cả các điểm này.

1. **Đơn cũ giữ địa điểm đã xoá không bị khoá.** Đơn đó vẫn hiện tên địa điểm và vẫn sửa được phần khác. Chọn MỚI một địa điểm đã xoá thì bị từ chối bằng luật «điểm đã ngưng dùng» có sẵn (400), vì địa điểm đã xoá luôn ở trạng thái ngưng dùng và trigger khoá không cho bật lại.
2. **Đơn đang ở «Dữ liệu đã xoá» cũng cản việc xoá địa điểm**, đúng tiền lệ của dịch vụ (ADR-0238 Phần 3: thứ dùng nó đang ở thùng rác vẫn cản). Bản thi công đầu cho xoá; người kiểm độc lập chỉ ra rằng khi đó khôi phục đơn xong, điều phối xếp xe cho đơn ấy sẽ bị từ chối vì điểm đã xoá, nên đã đổi lại. Muốn xoá địa điểm thì Quản trị hệ thống khôi phục đơn, đổi nơi đón, rồi xoá.
3. **Mã của bản ghi đã xoá vẫn giữ chỗ:** mã địa điểm và số khung. Nhập trùng thì báo «đã có», dù người dùng không thấy bản ghi đó. Biển số không giữ chỗ (Đ5). Bản thi công đầu có giữ biển số và làm một xe đang dùng cùng biển không sửa được nữa; người kiểm độc lập bắt được, đã bỏ.
4. **Ẩn theo bản ghi cha.** Giấy tờ của xe đã xoá và giấy tờ của hồ sơ đã xoá không hiện thành dòng riêng trong «Dữ liệu đã xoá»; khôi phục bản ghi cha thì chúng hiện lại.
5. **Giấy tờ của hồ sơ là tổ chức** hôm nay chưa có màn nào hiện, nên lệnh xoá và khôi phục mới chỉ có ở máy chủ; chưa có nút.
6. **Xoá dòng giấy tờ hiện hành mới nhất** thì dòng cũ đã gia hạn trước đó thành hiện hành trở lại, giống «huỷ dòng» hôm nay.
7. **Ảnh của giấy tờ đã xoá** không mở được (410) cho tới khi khôi phục.

## Tiêu chí nghiệm thu

1. Quản trị có «Quyền xoá» mở một xe không còn chuyến chưa chạy, bấm «Xoá», ghi lý do: xe biến khỏi danh sách xe và ô chọn xe của mọi vai; chuyến đã chạy bằng xe đó vẫn hiện biển số.
2. Cùng người đó xoá một xe còn chuyến chưa chạy: bị từ chối, có câu nói rõ còn vướng gì.
3. Xoá một giấy tờ của xe, một giấy tờ của hồ sơ người, một giấy tờ của hồ sơ tổ chức: dòng rời lịch sử giấy tờ ở mọi màn, kể cả màn của tài xế và đối tác; ảnh của nó không mở được và nằm ở hàng «ảnh cần xoá».
4. Xoá một địa điểm không còn được dùng: rời danh sách địa điểm và mọi ô chọn; đơn cũ vẫn hiện tên. Địa điểm còn chặng của đơn chưa xong thì bị từ chối kèm chỉ dẫn.
5. Kế toán, Quản lý bán hàng có «Quyền xoá» không thấy nút «Xoá» ở năm loại này; gọi thẳng máy chủ bị từ chối (403).
6. Quản trị hệ thống thấy năm loại ở «Dữ liệu đã xoá» kèm người xoá, lúc xoá, lý do; bấm «Khôi phục» thì bản ghi hiện lại ở trạng thái nghỉ.
7. Gọi thẳng một cửa ghi vào bản ghi đã xoá: 410.
8. `npm test`, `npm run typecheck`, `npm run test:e2e` xanh; bài soát bất biến dữ liệu đạt; người kiểm độc lập báo đạt.

## Điều AI tự quyết (chủ bác được)

- Gộp «giấy tờ của hồ sơ là tổ chức» vào cùng đợt, dù lời giao chỉ ghi «giấy tờ», vì nó dùng chung màn với giấy tờ của người.
- Dùng lại chữ đã có trong bảng từ ngữ («Xoá», «Khôi phục», «Dữ liệu đã xoá»); không đặt tên mới.

## Câu duyệt mẫu

«Duyệt ADR-0247; cho phép xây trên HC-5.19, có ghi lý do.»
