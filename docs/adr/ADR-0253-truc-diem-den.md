# ADR-0253 — Trục «Điểm đến» (phần ba, bản 1)

- **Trạng thái:** **accepted** 2026-12-09 — chủ dự án gõ trong khung trò chuyện của phiên thi công phần ba bản 1, nguyên văn: *«Duyệt ADR-0253 và câu thêm vào Hiến chương 2.4; cho phép cạnh đọc catalog → locations; cho phép xây trên HC-5.19, có ghi lý do; nới trần gói trang Đơn hàng đúng số đo, tối đa 600 byte.»* Chủ không thêm vế tuỳ chọn, nên dùng ô `settings.ops` (Đ1.4) và chữ phương án đầu. AI soạn, không tự duyệt (Hiến pháp N3). Người kiểm dữ kiện độc lập (chỉ đọc) soát bản `c20c760d4` ngày 9/12: không điểm Cao, hai điểm Trung (bảng quyền ở trang ghép nói thiếu việc ô `settings.ops` đang canh; Đ1.4 lệch bản thiết kế mà chưa tự nhận) và ba điểm Thấp; đã sửa cả năm ở bản này.
- **Loại:** việc lớn (dữ liệu: một bảng mới, bốn bảng thêm cột, dựng lại trigger trên `orders`; luật: một câu thêm vào Hiến chương 2.4, một cạnh đọc mới giữa module). **Cửa:** hai chiều về hành vi (chỉ có một điểm đến thì không màn hình, con số nào đổi; bỏ tính năng thì cột mới để nguyên), một chiều về cột (cột đã thêm vào bảng đang có dữ liệu không gỡ).
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt:** 2 (Đ1, Đ2). Đ3 là câu luật đi kèm. Trang ghép: `docs/superpowers/specs/2026-12-08-diem-den-luot-1/TRANG-GHEP.md`.
- **Xây trên lỗ đang hở: HC-5.19** (sao lưu, khôi phục thử theo lịch; `docs/quyen-hoan.json`). Lý do xin xây: hai migration của bản này chỉ thêm một bảng (gieo một dòng), thêm cột có giá trị mặc định vào bốn bảng và dựng lại trigger; không xoá, không đổi nghĩa dòng dữ liệu nào đang có, không chạm số tiền; phần cơ sở dữ liệu đã diễn tập khôi phục đạt ngày 2026-12-03. Chủ cho phép ngày 2026-12-09 trong chính câu duyệt; chép ở `docs/quyen-hoan.json`, khoá `xay_tren_cho_phep_adr_0253`.
- **Dựa trên:** bản thiết kế `docs/superpowers/specs/2026-12-08-diem-den-design.md` (chủ duyệt 8/12/2026, «duyệt, lập kế hoạch đi»; ba lựa chọn «1-a», «2-a», «cách 1»); kế hoạch `docs/superpowers/plans/2026-12-08-diem-den-ban-1-truc-diem-den.md`. ADR-0010 (phạm vi quyền theo nơi chờ chi nhánh thứ hai), ADR-0058 (nhóm dịch vụ), ADR-0242 (Nền tảng là nguồn danh mục), ADR-0008 và ADR-0147 (địa điểm, khu vực đón), Hiến chương 2.4, 5.6, 5.26.
- **Sửa ADR cũ:** không đổi chữ nào của ADR đã duyệt. Luật X3 (nhóm Thuê xe không ghi nhà cung cấp mua lại; ADR-0057, ADR-0078 mục 4; trigger ở migration 0090) giữ nguyên NGHĨA; chỉ đổi cách máy nhận ra «nhóm Thuê xe» (Đ2.6).

## Bối cảnh

Lời chủ ngày 7/12/2026, nguyên văn: *«Thêm trục Region cho toàn bộ dịch vụ/nhóm dịch vụ hiện tại , hiện tại là khánh Hòa. Sắp tới sẽ mở thêm Phú Quốc, Đà Nẵng, Đà Lạt ,.... mà không ảnh hưởng tới hệ thống , đúng với tinh thần Oracle - 18 Kernel».* Ngày 8/12 chủ chọn tên «Điểm đến» (1-a), chưa phân quyền theo điểm đến (2-a), và một danh sách Điểm đến riêng gắn vào nhóm dịch vụ (cách 1).

Kiểm kê mã ngày 9/12/2026 (bản chính `aaafad79`): chưa bảng hay cột nào mang khái niệm vùng, tỉnh, điểm đến. Mã nhóm viết cứng trong mã nguồn chỉ có `TXE` (nhóm Thuê xe), ở đúng ba nơi: trigger `prc_supply_term_x3` (`migrations/0090_so_dai_ly_dot_1.sql`), hằng `NHOM_THUE_XE` (`src/shared/so-dai-ly-nhan.ts`, dùng ở route sổ đại lý của `orders`), bất biến `R-PRC-4` (`scripts/audit-checks.mjs`); mười ba mã nhóm gieo còn lại không xuất hiện ngoài migration. Nhóm dịch vụ và địa điểm đang do ô `admin.manage` sửa (Quản trị, Quản trị hệ thống). Ô `settings.ops` chỉ Quản trị hệ thống giữ.

## Quyết định

**Đ1 — Danh sách Điểm đến.**

1. Bảng mới `loc_destination` thuộc module `locations`: mã, tên, thứ tự, đang bật, là mặc định, dòng thương hiệu, khẩu hiệu (hai cột chữ để bản 2 dùng; bản 1 gieo đúng hai câu đang viết cứng trên ảnh gửi khách, chưa đọc). Công bố qua view `v_loc_destination` (mã, tên, đang bật, là mặc định, dòng thương hiệu, khẩu hiệu; hai cột chữ có sẵn từ bản 1 để bản 2 khỏi dựng lại view, theo đề nghị của phiên thi công bản 2 ngày 9/12).
2. **Mã do máy cấp** (Hiến chương 5.26), tiền tố mới `DD` trong bảng tiền tố mã; dòng gieo «Khánh Hoà» mang một mã đúng khuôn viết sẵn trong migration. Không tệp nào trong `src/`, `web/`, `scripts/`, `tests/` chứa mã đó; điểm đến mặc định nhận ra bằng cờ «mặc định». Có bài quét canh.
3. **Đúng một điểm đến mặc định** (chỉ mục duy nhất có điều kiện); điểm đến mặc định không tắt được và cờ mặc định không chuyển được (trigger). **Không xoá** (trigger). Tên đang bật không trùng.
4. **Ai quản:** chỉ Quản trị hệ thống thêm, đổi tên, đổi thứ tự, sửa chữ, bật, tắt; máy chủ hỏi ô đang có `settings.ops` (chỉ Quản trị hệ thống giữ), **không thêm ô quyền mới**. Lý do: gói trang Đơn hàng nhúng bảng quyền và đang sát trần cỡ; kết quả với người dùng như nhau. **Đây là lệch bản thiết kế đã duyệt** (Lát A.3 ghi một ô mới `destination.manage`); kế hoạch ngày 8/12 đã nêu sẵn đổi này để chủ quyết. Chủ muốn ô riêng thì nói trong câu duyệt (vế «ô quyền riêng» ở mục «Câu duyệt mẫu»): khi đó thêm một hàng vào bảng quyền và nới trần gói đúng số byte tăng, trong mức 600 byte ở «Điều phụ». Điểm đến mới sinh ra ở trạng thái TẮT. Mọi lệnh ghi nhật ký trước → sau, khoá lạc quan.
5. **Tắt nghĩa là:** không lập được đơn mới cho điểm đến đó; đơn, chuyến đã có chạy tiếp tới xong (xác nhận, sửa, hoàn tất được).
6. **Đọc:** một route cổng nhân viên trả mọi điểm đến (mã, tên, đang bật, mặc định) cho mọi tài khoản nhân viên. Luật hiện hay ẩn là MỘT hàm thuần dùng chung máy chủ và giao diện: màn quản lý, danh sách đơn, điều phối, «Chờ nhận» hiện ô và bộ lọc «Điểm đến» khi CÓ từ hai điểm đến (kể cả đang tắt); form đặt đơn hiện ô chọn khi có từ hai điểm đến ĐANG BẬT và chỉ liệt kê điểm đến đang bật.

**Đ2 — Thuộc về và chụp.**

1. **Nhóm dịch vụ** (`ctl_group`) và **địa điểm** (`loc_location`) mỗi bảng thêm cột mã điểm đến, bắt buộc, gieo mã Khánh Hoà cho mọi dòng đang có; trigger kiểm mã có trong `v_loc_destination`. Người sửa là người đang giữ ô của từng form (`admin.manage`); đổi điểm đến có nhật ký trước → sau. **Khu vực đón (`loc_zone`) không đổi.**
2. **Tên nhóm đang bật không trùng TRONG MỘT điểm đến** (thay chỉ mục `ctl_group_name_active` bằng chỉ mục theo điểm đến và tên): hai điểm đến được có nhóm cùng tên «Thuê xe».
3. **Điểm đến của một dịch vụ** = điểm đến của nhóm hiện hành của nó (kể cả nhóm đã tắt); chưa xếp nhóm ⇒ điểm đến mặc định. MỘT view công bố của `catalog` (`v_ctl_service_destination`) là nguồn duy nhất; không nơi nào tự nối nhóm với điểm đến.
4. **Đơn** (`orders`) và **chuyến xe** (`vc_trip`) mỗi bảng thêm cột mã điểm đến, bắt buộc, gieo Khánh Hoà cho mọi dòng đang có. Đây là **bản chụp lúc lập** (Hiến chương 5.6): đổi điểm đến của một nhóm không đổi đơn cũ. Đơn đổi điểm đến được khi còn nháp, rời nháp thì khoá (trigger). Chuyến đặt điểm đến lúc tạo, không sửa (trigger). Trigger của `vc_*` không đọc view điểm đến (khỏi nới danh sách view mà trigger vận chuyển được đọc); mã của chuyến do máy chủ kiểm lúc tạo.
5. **Một đơn một điểm đến:** lúc lập, lưu, tính thử, máy chủ kiểm mọi dòng dịch vụ danh mục có điểm đến trùng điểm đến của đơn, sai ⇒ 400 «Dịch vụ này thuộc điểm đến khác. Mỗi đơn chỉ đi một điểm đến; hãy lập đơn riêng.»; dòng nhập tay không kiểm. Lập đơn mới cho điểm đến đang tắt ⇒ 400 «Điểm đến này chưa nhận đơn.». Thân lệnh cũ vẫn chạy: lập đơn vắng điểm đến ⇒ mặc định; sửa đơn vắng điểm đến ⇒ giữ điểm đến đang lưu. `GET /api/catalog/for-order` nhận tham số điểm đến (vắng ⇒ mặc định; `tat-ca` ⇒ như hôm nay); `GET /api/catalog` không lọc. **Một chuyến một điểm đến:** xếp, thêm khi chuyến đang chạy, đổi chuyến của một chặng thì điểm đến của đơn phải trùng điểm đến của chuyến, sai ⇒ từ chối «Chuyến này thuộc điểm đến khác.».
6. **Nơi đón, nơi trả không bị ràng** theo điểm đến (điểm đến là nơi dịch vụ diễn ra; khách tour Đà Lạt vẫn được đón ở Nha Trang); gợi ý chỉ xếp địa điểm cùng điểm đến lên trước.
7. **Dấu «nhóm thuê xe»:** `ctl_group` thêm cột cờ, gieo 1 cho nhóm `TXE`. Cả ba nơi của luật X3 (trigger, route sổ đại lý, bất biến `R-PRC-4`) đọc cờ thay cho so chữ `'TXE'`, đổi cùng một bản phát hành. Nhóm `TXE` hành xử y như trước; nhóm thuê xe của nơi mới đánh dấu là theo luật. Form nhóm có ô đánh dấu, người giữ `admin.manage` đổi được, có nhật ký.
8. **Bất biến mới ở mức CẢNH BÁO** (không làm đỏ lần phát hành): liệt kê đơn chưa hoàn tất, chưa huỷ có dòng dịch vụ danh mục mà điểm đến hiện tại của dịch vụ khác điểm đến của đơn. Lý do không để mức lỗi: chụp ở mức đơn, không ở từng dòng; khi người quản chuyển một nhóm sang điểm đến khác (việc hợp lệ, mục 4 của bản thiết kế), các đơn còn mở của nhóm đó lệch một cách hợp lệ, và văn phòng cần biết chứ không cần chặn phát hành.

**Đ3 — Một câu thêm vào Hiến chương 2.4** (chữ chính thức, kèm chỗ đặt, ở `docs/superpowers/specs/2026-12-08-diem-den-luot-1/DE-XUAT-HIEN-CHUONG.md`; hai nơi cùng một câu): *«**Điểm đến** (`loc_destination`, ADR-0253) là danh sách phẳng các nơi Nền tảng bán dịch vụ; nó phân loại nhóm dịch vụ, địa điểm, đơn và chuyến xe, không phải đơn vị kinh doanh, không mang quyền, không mang pháp nhân.»* Câu hiện có về đơn vị kinh doanh giữ nguyên.

**Điều phụ (đi kèm, không phải quyết định riêng).**

- **Một cạnh đọc mới, chỉ tầng SQL:** `catalog → locations` (trigger của `ctl_group` và view `v_ctl_service_destination` đọc `v_loc_destination`); nới `ALLOWED_EDGES` theo Hiến pháp 9.4 sau khi ADR này có lời duyệt. `orders`, `van-chuyen`, `dispatch` đã có cạnh tới `locations`; `pricing` không nhận cạnh mới. `orders` công bố thêm view `v_ord_order_destination(id, destination_code)` cho «Đơn của tôi».
- **Thêm cột vào `orders` thì dựng lại hai trigger liệt kê từng cột** (`orders_delivered_lock`, `orders_trash_frozen_update`) để cột mới cũng bị khoá ở đơn đã giao và đơn ở Thùng rác. Đây là đổi trên trigger đang chạy, nên làm theo khuôn đã có (DROP rồi CREATE trong cùng tệp migration), có bài kiểm của từng trigger chạy ngay, và chạy `scripts/audit-invariants.mjs` trên bản thử.
- **Ba trigger khác cũng dựng lại, một view mới:** `prc_supply_term_x3` (đọc cờ thay `'TXE'`, cả nhánh `NEW.group_code` lẫn nhánh mã dịch vụ); `vc_trip_identity` (thêm «không sửa điểm đến của chuyến»). Cờ «nhóm thuê xe» công bố qua một view của `catalog` (theo mã nhóm và theo mã dịch vụ), vì trigger của `pricing` không được đọc thẳng `ctl_group`.
- **Số migration:** `0214` (điểm đến, nhóm, địa điểm), `0215` (đơn, chuyến). Số phiên bản đặt lúc nhập.
- **Mức nới trần gói trang Đơn hàng:** tối đa 600 byte so với trần lúc nhập; vượt mức đó thì dừng và hỏi lại.

## Chữ trên màn (mục 7 của bản thiết kế; phương án đầu dùng khi chủ không chọn khác)

| Chỗ dùng | Phương án |
|---|---|
| Tên trục (đã chốt 8/12) | «Điểm đến» |
| Tên màn quản lý | «Điểm đến» · «Danh sách điểm đến» |
| Nút | «Thêm điểm đến» · «＋ Điểm đến mới» |
| Nhãn điểm đến mặc định | «Mặc định» · «Điểm đến chính» |
| Lựa chọn đầu của bộ lọc | «Mọi điểm đến» · «Tất cả điểm đến» |
| Ô đánh dấu trên form nhóm (mới) | «Nhóm thuê xe» · «Áp luật thuê xe» · «Là nhóm thuê xe» |
| Các câu báo lỗi | như Đ2.5 và bản thiết kế mục 7 |

## Đối chiếu

- **Theo Oracle:** cấu hình thay cho sửa lõi (Oracle 5): mở nơi mới là thêm dữ liệu. Luật sát dữ liệu (Oracle 3): «một đơn một điểm đến», «chuyến một điểm đến» có cột chụp, trigger khoá và lớp máy chủ. Quyền theo phạm vi dữ liệu (Oracle 4): Oracle sẽ tách theo đơn vị kinh doanh; ở đây hoãn theo lời chủ 2-a và ADR-0010 vì chưa có đội riêng từng nơi.
- **Theo MWG:** một sự thật (T2): một view cho «dịch vụ thuộc điểm đến nào». Từng bước nhỏ (T4): bản 1 chỉ dựng trục, không đổi hành vi khi có một điểm đến; cài đặt theo điểm đến để bản 2. Chủ sở hữu rõ (T5): `locations` giữ danh sách, mỗi module giữ cột của mình.
- **Kernel 18:** dòng 3 (thêm «điểm đến» vào phần địa điểm; pháp nhân vẫn một), dòng 11 (danh mục tham chiếu có trục điểm đến). Tờ khai sửa cùng lần lưu.
- **Chọn:** cách 1 như chủ chọn 8/12. **Lệch có tên:** chưa có phạm vi quyền theo điểm đến (Oracle 4); bất biến khớp điểm đến chỉ ở mức cảnh báo (Đ2.8).

## Hệ quả

- Khi chỉ có Khánh Hoà: không ô, không bộ lọc, không con số nào đổi; mọi bài kiểm, sổ vàng, kịch bản e2e hiện có chạy nguyên đáp án.
- Hoa hồng, giá, phí đưa đón tự tách theo điểm đến vì đặt theo dịch vụ hoặc nhóm; mức «mọi dịch vụ» vẫn áp cho dịch vụ của nơi mới tới khi Kế toán đặt mức theo nhóm.
- Xe, tài xế, nhân viên chưa gắn điểm đến; công nợ, sổ, nhật ký, kho vé chưa có bộ lọc điểm đến; ảnh gửi khách chưa đổi chữ theo điểm đến (bản 2).
- Phiên «Một loại khách» bản 3 chạy song song cũng sửa `orders` và màn đặt đơn: bản nào nhập sau thì gộp bản chính và kiểm lại hai trigger dựng lại.

## Hoàn tác

Phát hành lại bản trước. Cột và bảng mới để nguyên (giá trị Khánh Hoà, không ai đọc); không bật điểm đến thứ hai. Sau khi quay về, trigger X3 trong cơ sở dữ liệu vẫn đọc cờ còn mã máy chủ bản cũ so `'TXE'`: hai cách cho cùng kết quả chừng nào cờ chỉ gắn cho nhóm `TXE`, nên trước khi quay về không được đánh dấu thêm nhóm thuê xe nào.

## Câu duyệt mẫu

Chủ gõ trong khung trò chuyện của phiên thi công phần ba bản 1 (đổi phần trong ngoặc nếu chọn khác):

> «Duyệt ADR-0253 và câu thêm vào Hiến chương 2.4; cho phép cạnh đọc catalog → locations; cho phép xây trên HC-5.19, có ghi lý do; nới trần gói trang Đơn hàng đúng số đo, tối đa 600 byte.»

Vế tuỳ chọn (thêm vào cuối câu nếu muốn khác đề nghị): «dùng ô quyền riêng cho điểm đến» (thay vì ô cài đặt vận hành có sẵn, Đ1.4); «chữ: …» (chọn chữ khác phương án đầu trong bảng «Chữ trên màn»).
