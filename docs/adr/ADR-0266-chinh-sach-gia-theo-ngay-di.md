# ADR-0266 — Chính sách giá theo ngày đi cho nhóm dịch vụ: bảng giá chỉ-thêm, chính sách bắt đầu muộn hơn thắng

- **Trạng thái:** **accepted** 2026-12-11 — chủ dự án gõ trực tiếp trong khung trò chuyện của phiên soạn, nguyên văn: *«Duyệt ADR-0266 (ba quyết định A, B, C); cho phép xây trên HC-5.19, có ghi lý do.»*. Lời cho phép chép ở `docs/quyen-hoan.json`, khoá `xay_tren_cho_phep_adr_0266`. Chưa thi công. Lịch sử: **proposed** 2026-12-11 — AI soạn, không tự duyệt (Hiến pháp N3). Chưa có dòng mã nào của ba quyết định dưới đây. Bản đầu (`2b599e834`) qua một lượt soát dữ kiện độc lập chỉ đọc: một Cao, sáu Trung, năm Thấp, kết luận «đạt có điều kiện»; bản này đã sửa cả mười hai; người kiểm chưa đọc lại bản sửa.
- **Đặc tả đã duyệt:** `docs/superpowers/specs/2026-12-11-chinh-sach-gia-theo-ngay-di.md` — chủ 11/12, nguyên văn «duyệt theo khuyến nghị» (câu 1a, 2a, 3a; mục «Điều AI tự quyết» giữ nguyên). Lời duyệt đặc tả không phải lời duyệt ADR này.
- **Số:** 0266 (kiểm 11/12 trên mọi nhánh cục bộ và `origin/*`: số lớn nhất là 0265, ở nhánh `claude/adr-0265-xoa-vinh-vien`). **Ngày:** 2026-12-11.
- **Loại:** việc lớn — tiền (giá bán của dòng đơn), dữ liệu (hai bảng chỉ-thêm mới của `catalog`, một cột mới của `order_item`), quyền (hai ô mới). Người kiểm độc lập chỉ đọc sau khi thi công; sổ vàng ca tính giá do Kế toán xác nhận (Hiến chương 5.17). **Cửa:** hai chiều cho hành vi (kết thúc mọi chính sách là giá về như cũ); một chiều mềm cho dữ liệu (bảng chỉ-thêm ở lại).
- **Lượt duyệt:** ba quyết định chạm tiền, quyền, dữ liệu (đúng trần 3 của `CLAUDE.md` §9): **A** = Đ1 (dữ liệu), **B** = Đ2 (luật tính giá), **C** = Đ3 (quyền và duyệt). Trang ghép ở cuối tệp.
- **Xây trên lỗ đang hở: HC-5.19** (sao lưu, khôi phục thử; `docs/quyen-hoan.json`). Lý do xin xây: migration chỉ thêm hai bảng chỉ-thêm, một cột cho phép trống và trigger siết; không xoá, không sửa dòng nào đã có; bảng rỗng không đổi giá nào; phần cơ sở dữ liệu đã diễn tập khôi phục đạt 2026-12-03. Cần câu cho phép của chủ, ghi khoá `xay_tren_cho_phep_adr_0266`.
- **Mở rộng:** ADR-0242 Đ2 (giá do Nền tảng giữ: thêm lớp giá theo ngày đi trên giá hiện tại), ADR-0229 (giá mùa vụ nay cộng trên giá sau chính sách thay vì giá hiện tại). **Giữ nguyên:** ADR-0229 toàn bộ luật mùa vụ (trần %, làm tròn, hoa hồng không tính phần tăng mùa vụ, người duyệt khác người đặt); ADR-0242 nút «Sửa» (đổi giá hiện tại cho mọi ngày không có chính sách); ADR-0058 nhóm; ADR-0220 ngừng bán theo ngày; phí đưa đón (ADR-0218) không đổi.
- **Kernel 18:** dòng 4 (quyền), 9 (duyệt), 10 (chính sách có hiệu lực và bản chụp), 11 (danh mục), 12 (nhật ký). Tờ khai sửa cùng lần lưu thi công nếu lệch.

## Bối cảnh (đọc mã 11/12/2026)
Mỗi dịch vụ có một bộ bốn giá trong `catalog_item` (ADR-0242); «Sửa» đổi giá đó, áp ngay cho mọi ngày đi. Giá mùa vụ (`ctl_seasonal_price`, ADR-0229) chỉ cộng thêm %/số tiền theo ngày đi, không đặt được một giá cụ thể. Máy chủ tính giá một dòng đơn ở đúng một chỗ: `giaDaCongMuaVu` (`src/modules/orders/service-rules.ts`), dữ liệu lấy qua `giaMuaVuChoDon` của `catalog`; form lập đơn xem trước theo từng khoảng ngày (`giaTheoNgay` trong `GET /api/catalog/for-order`). Dòng đơn chụp `base_price` (giá trước mùa vụ), `seasonal_rule_id`, `seasonal_increase` (migration 0189). Hoa hồng theo tỷ lệ tính trên thành tiền trừ phần tăng mùa vụ (`coSoHoaHong`).

## Quyết định

### Đ1 — Dữ liệu: chính sách là một bảng giá chỉ-thêm theo nhóm (quyết định A)
1. Bảng `ctl_price_policy` (module `catalog`): một dòng = một chính sách của **một nhóm** (`group_code`), khoảng ngày đi `[from_date, to_date]` (ngày dân sự Việt Nam, gồm hai đầu, `to_date ≥ from_date`), ghi chú ≤ 200 ký tự, người và lúc đặt, duyệt, kết thúc — cùng khuôn `ctl_seasonal_price`.
2. Bảng `ctl_price_policy_line`: một dòng = giá của **một dịch vụ** trong chính sách: `policy_id`, `catalog_code`, bốn giá (số nguyên đồng ≥ 0 hoặc trống). Mỗi chính sách ít nhất một dòng; mỗi dịch vụ tối đa một dòng trong một chính sách. Form làm sẵn mọi dịch vụ **đang thuộc nhóm** với giá hiện tại; người đặt sửa ô cần đổi, xoá dòng không muốn đưa vào.
3. **Chỉ thêm, luật ở cơ sở dữ liệu** (Hiến chương 5.1, 5.12): trigger cấm xoá cả hai bảng; `ctl_price_policy` cấm sửa mọi cột trừ đặt mốc duyệt một lần (khi chưa kết thúc) và mốc kết thúc một lần; `ctl_price_policy_line` cấm **mọi** câu sửa; dòng giá chỉ chèn được khi chính sách chưa duyệt, chưa kết thúc (`BEFORE INSERT … WHEN` đọc bảng cha, cùng module; trong một lô D1 cha chèn trước con); cấm đặt mốc duyệt khi chính sách chưa có dòng giá nào; `UNIQUE (policy_id, catalog_code)`; `CHECK` người duyệt khác người đặt như 0188; bốn cột giá `CHECK (x IS NULL OR (typeof(x) = 'integer' AND x >= 0))` và khai vào `COT_TIEN_CHECK` (`scripts/cot-tien.mjs`, bài `src/tien-la-so-nguyen.test.ts`). Đặt nhầm thì «Kết thúc» rồi đặt lại.
4. **Không chặn chồng ngày** (khác giá mùa vụ): chồng ngày là cách dùng bình thường, Đ2 chọn ra một chính sách.
5. Máy chủ kiểm trước khi ghi: ngày cuối không ở quá khứ; mã dịch vụ có thật và đang thuộc nhóm lúc đặt; giá là số nguyên ≥ 0; mỗi dòng có ít nhất một ô giá; **không có ô giá cho loại khách mà dịch vụ đang không bán** (form không hiện ô đó; máy chủ trả 400 nếu vẫn gửi) — vì chỗ tính giá bỏ qua loại khách không bán, một ô như vậy sẽ bị bỏ qua im lặng. Đặt, duyệt, kết thúc: mỗi lệnh một lô ghi cùng dòng nhật ký (`catalog_price_policy_added`, `_approved`, `_ended`; chi tiết: mã nhóm, khoảng ngày, số dòng — không chép bảng giá vào nhật ký, xem bảng).
6. `order_item` thêm cột `price_policy_id` (cho phép trống, không khoá ngoại vì bảng của module khác). `base_price` giữ nghĩa «giá trước mùa vụ» — nay là giá sau chính sách. Trigger khoá cột khi đơn không còn nháp, như trigger 0189.

### Đ2 — Luật tính giá một dòng (quyết định B)
1. **Chọn chính sách** cho dịch vụ D ở ngày đi N: trong các chính sách **đã duyệt, chưa kết thúc**, có khoảng chứa N **và có dòng cho D**, lấy chính sách có `from_date` **muộn nhất**; cùng `from_date` thì chính sách **duyệt sau** thắng; vẫn hoà (cùng mốc duyệt tới mili-giây) thì `id` lớn hơn thắng. Chọn theo dòng của D, không theo nhóm hiện hành của D (dịch vụ đổi nhóm vẫn giữ giá đã đặt; dịch vụ vào nhóm sau khi đặt không có dòng ⇒ không chính sách).
2. **Giá gốc của dòng** = ô giá của loại khách trong chính sách được chọn; ô trống hoặc không có chính sách ⇒ giá hiện tại của dịch vụ (ô trống **không** có nghĩa ngừng bán; loại khách mà dịch vụ không bán thì chính sách cũng không mở bán).
3. **Giá mùa vụ cộng sau** (câu 2a): `giá cuối = apQuyTac(giá gốc ở bước 2, quy tắc mùa vụ)`, công thức và trần của ADR-0229 giữ nguyên. Hoa hồng theo tỷ lệ tự tính trên giá chính sách (là giá gốc), vẫn trừ phần tăng mùa vụ.
4. **Một hàm thuần** `src/shared/chinh-sach-gia.ts` (không I/O) chọn chính sách và trả giá gốc; máy chủ (`giaDaCongMuaVu`), form xem trước (`giaTheoNgay`, cắt khoảng ngày theo cả chính sách lẫn mùa vụ) và hai chỗ so «giá danh mục đã đổi» dùng chung. Sổ vàng `chinh-sach-gia.so-vang.json` có đủ các ca ở mục «Bài kiểm».
5. **Đơn đã lưu giữ bản chụp** (đúng hành vi hôm nay của giá mùa vụ, không phải «tính lại khi mở / lưu» như câu ở mục 6 của đặc tả — câu đó sai với mã, ADR này sửa): dịch vụ đã lưu cùng mã, cùng số khách, cùng ngày đi giữ giá đã chụp (nhánh `kept`, `service-rules.ts`); chỉ chọn lại hoặc đổi ngày mới tính lại. Đơn nháp mà chính sách mới làm lệch giá được gắn cờ «giá danh mục đã đổi» (`catalogStatusOf`); cổng `congGiaDanhMucDoi` chặn Đối tác và Thực tập xác nhận đơn đó, văn phòng vẫn xác nhận được với giá cũ. Không ngày đi ⇒ không chính sách.
6. **Đổi ngày đi của đơn đã lưu** (cổng `congCungMua`, `orders/cong-ban.ts`, gọi ở `xac-nhan-route.ts` và `orders/index.ts`): «cùng mùa» mở rộng thành «cùng mùa **và cùng chính sách**» — ngày mới phải cho đúng chính sách đã chụp ở `price_policy_id` (hoặc vẫn không chính sách nếu đã chụp trống), không thì 409 như `seasonal_date_changed` hôm nay (đơn đã xác nhận: huỷ và lập đơn mới; đơn nháp: sửa đơn để tính lại). Thiếu cổng này thì đơn đã xác nhận dời ngày sang khoảng chính sách khác giữ giá cũ im lặng.

### Đ3 — Quyền và người duyệt (quyết định C)
1. Hai ô mới ở `src/shared/permissions.ts`: `catalog.price_policy.write` (xem, đặt, kết thúc) và `catalog.price_policy.approve` (duyệt), cùng hàng `keToanQuanLy()` như giá mùa vụ: Quản lý bán hàng, Quản trị, Toàn quyền, Kế toán. Chỉ văn phòng, không ai giữ quyền Đối tác. Màn hẹp (`dungManHepDichVu`) thêm ô `write` vào điều kiện cho đủ nghĩa; tập người vào được không đổi, vì cùng hàng với ô mùa vụ đang mở màn hẹp cho Kế toán.
2. **Người duyệt khác người đặt** (câu 3a): kiểm ở máy chủ và bằng `CHECK` của bảng, như ADR-0229 10c.
3. Bán hàng, Thực tập, Đối tác, Tài xế không thấy nút; Đối tác chỉ thấy giá cuối khi lập đơn.

## Chữ trên màn (HC 5.27 — chủ chọn khi xem ảnh thật)
Tên tạm «Chính sách giá» (lời của chủ), nút ở dòng nhóm của Dịch vụ & giá; các nút «Thêm chính sách», «Duyệt», «Kết thúc»; trạng thái «Chờ duyệt», «Đang áp», «Sắp áp». Chưa có trong `docs/BANG-THAM-CHIEU.md` ⇒ lúc trình ảnh đưa 2–3 tên cho mỗi chữ mới.

## Đối chiếu
- **Oracle:** bảng giá (price list) có dòng theo sản phẩm và ngày hiệu lực; một hàm định giá; đơn chụp giá và mã bảng giá lúc lập; sửa giá là thêm dòng mới có người duyệt. ⇒ Đ1, Đ2 mục 4, Đ1 mục 6.
- **MWG:** giá do văn phòng đặt tập trung, hai người (đặt, duyệt); bước nhỏ: chỉ theo nhóm, chỉ ngày đi. ⇒ Đ3, «Phương án bị loại».
- **Chọn:** như trên; hợp quy mô (~30 nhân viên): không thêm module, không thêm hệ thống giá riêng; đặt trong `catalog` cạnh giá mùa vụ, dùng lại khuôn bảng chỉ-thêm và chỗ tính đã có.

## Phương án bị loại
- **Một mức % chung cho cả nhóm:** không đặt được «1.150.000 đ/vé»; chủ chọn 1a.
- **Chính sách thay luôn giá mùa vụ:** mất cách tăng giá dịp Tết mà không phải chép lại cả bảng; chủ chọn 2a.
- **Lưu là áp:** một lần bấm đổi giá cả năm không ai soát; chủ chọn 3a.
- **Chính sách đặt sau luôn thắng (theo lúc tạo):** chủ nói «ngày bắt đầu của chính sách mới sẽ là ưu tiên» ⇒ theo `from_date`.
- **Chặn chồng ngày như giá mùa vụ:** buộc kết thúc chính sách cũ trước, trái ví dụ của chủ (cũ 1/4–30/6, mới 20/6–31/8).
- **Chính sách cho một dịch vụ lẻ:** để sau (đặc tả mục 3); một nhóm một dịch vụ đã làm được việc đó.

## Bài kiểm (đỏ trước, xanh sau)
1. Hàm thuần (sổ vàng): A 01/04–30/06 giá 1.100.000, B 20/06–31/08 giá 1.200.000, giá hiện tại 1.000.000 ⇒ ngày đi 19/06 = 1.100.000; 20/06 = 1.200.000; 30/06 = 1.200.000; 31/08 = 1.200.000; 01/09 = 1.000.000. B đặt sau nhưng 01/03–31/12 ⇒ 01/04–30/06 vẫn A. Cùng `from_date` ⇒ duyệt sau thắng. Chờ duyệt / đã kết thúc ⇒ bỏ qua. Ô trống ⇒ giá hiện tại (B thắng ngày chồng mà ô của B trống ⇒ giá hiện tại, **không** rơi về giá của A). Cùng `from_date`, cùng mốc duyệt ⇒ `id` lớn hơn thắng. Có mùa vụ +10 % ở 25/06 ⇒ 1.320.000.
2. Máy chủ: đơn 2 người lớn ngày đi 05/01/2027, chính sách 01/01–31/12/2027 giá 1.150.000 ⇒ thành tiền 2.300.000, `base_price` 1.150.000, `price_policy_id` đúng; ngày đi 31/12/2026 ⇒ 2.000.000, `price_policy_id` trống. Trình duyệt gửi `catalogPriceSeen` cũ (giá trước khi chính sách được duyệt) ⇒ 409 `catalog_changed` như hôm nay.
3. Quyền: Bán hàng, Đối tác ⇒ 403 cả ba lệnh; người đặt tự duyệt ⇒ 403 và `CHECK` chặn khi chèn thẳng; Kế toán đặt, Quản lý bán hàng duyệt ⇒ đạt.
4. Trigger: xoá, sửa dòng giá, chèn dòng giá sau khi duyệt, duyệt chính sách không có dòng, hai dòng cùng dịch vụ trong một chính sách, giá không phải số nguyên ⇒ cơ sở dữ liệu từ chối; đơn đã xác nhận đổi `price_policy_id` ⇒ từ chối.
4b. Đổi ngày đi: đơn đã xác nhận chụp chính sách A, dời ngày sang khoảng của B hoặc ra ngoài mọi chính sách ⇒ 409; dời trong khoảng A mà A vẫn thắng ⇒ cho đổi.
5. Đơn đã xác nhận trước khi chính sách được duyệt ⇒ số tiền không đổi; đơn nháp lưu trước ⇒ giữ giá cũ, có cờ «giá danh mục đã đổi», Đối tác xác nhận ⇒ bị chặn. Form xem trước và máy chủ ra cùng một số (bài so khớp như ADR-0229 Đ7).

## Chỗ phải chạm khi thi công (để người kiểm đối chiếu)
- **Nạp dữ liệu chính sách** ở ba nơi đang gọi `giaMuaVuChoDon` (`orders/service.ts` hai chỗ, `xac-nhan-chung.ts`): chính sách đang áp **và** chính sách đã chụp trên đơn dù đã kết thúc (như `ids` của mùa vụ); kiểu `ServiceContext["muaVu"]` mở rộng theo.
- **Cột chụp đi suốt đường đọc / ghi của dòng đơn:** nhánh `kept` (`service-rules.ts`), `ITEM_SELECT`, `ITEM_COLS`, DTO dòng (`orders/repository.ts`).
- **Phía `catalog` và trình duyệt:** `giaTheoNgay` dựng khi có mùa vụ **hoặc** chính sách (`catalog/index.ts`); `apGiaTheoNgay` (`src/shared/service-form.ts`) cắt khoảng theo cả hai; danh sách «còn vướng khi xoá dịch vụ» (ADR-0238, `CAU_VUONG_XOA`) thêm «chính sách giá đang áp hoặc chờ duyệt».
- **Chỗ hiện cho người:** chi tiết dòng đơn phía văn phòng ghi «Theo chính sách giá <từ ngày–đến ngày>» khi `price_policy_id` có; Đối tác không thấy dòng này.
- **Phụ:** `src/shared/audit-actions.ts` (ba mã mới, nhãn tiếng Việt), bảng tham chiếu (`src/shared/bang-tham-chieu-*.ts`), `src/shared/lich-su-doi-tac.ts` (ẩn với Đối tác), `docs/data-dictionary.json` + `npm run dict`; màn mới có thể chạm trần gói giao diện.

## Hệ quả chủ cần biết
- **Chính sách vừa duyệt không tự đổi giá đơn nháp đã lưu:** đơn nháp giữ giá cũ và hiện cờ «giá danh mục đã đổi»; Đối tác, Thực tập phải bỏ dịch vụ rồi chọn lại mới xác nhận được; văn phòng vẫn xác nhận được với giá cũ (Đ2 mục 5).
- **AI tự quyết, chủ bác được:** chính sách gắn với từng dịch vụ đã có trong bảng giá lúc đặt, không gắn với nhóm hiện hành — dịch vụ chuyển sang nhóm khác vẫn mang giá đã đặt; nhóm chỉ là phạm vi lúc đặt (Đ2 mục 1).
- Đơn đã xác nhận không dời ngày đi sang khoảng chính sách khác được; phải huỷ và lập đơn mới (Đ2 mục 6), như giá mùa vụ hôm nay.
- Giá trong chính sách là **số đóng băng lúc đặt**: dòng nào để nguyên giá làm sẵn thì sau đó «Sửa» giá hiện tại cũng không đổi giá trong khoảng ngày của chính sách. Muốn dòng đó theo giá hiện tại thì xoá dòng khỏi chính sách lúc đặt.
- Chính sách đặt sau nhưng bắt đầu sớm hơn chỉ lấp những ngày chính sách kia không phủ (Đ2 mục 1).
- Có một migration (số lấy lúc thi công theo các nhánh đang chờ; số lớn nhất hiện là 0235) ⇒ sau khi nhập bản chính **cần triển khai** và áp migration.
- Không có trần cho giá chính sách (khác trần % mùa vụ): người duyệt là lưới chặn gõ nhầm.

## Hoàn tác
Kết thúc mọi chính sách đang áp là giá về giá hiện tại ngay; gỡ nút và hàm là về như cũ. Bảng và cột mới để lại (chỉ-thêm, cho phép trống). Đơn đã xác nhận giữ giá đã chụp.

## Trang ghép (`CLAUDE.md` §9)
- **Ba quyết định đụng nhau ở đâu:** B đọc dữ liệu của A và chỉ tính chính sách đã qua bước duyệt của C. A và C làm riêng được (chưa đổi giá nào) trước B; B là bước đổi tiền.
- **Bảng dùng chung nhận loại dữ liệu mới:** `order_item` nhận thêm một cột bản chụp (mã chính sách). `audit_log` nhận ba mã hành động mới. Hai bảng mới chỉ chứa một loại thực thể mỗi bảng (chính sách; dòng giá của chính sách).
- **Cổng canh cửa:** ba route mới khai `access` văn phòng và hỏi `can()` ô mới trong thân; giao diện ẩn nút theo cùng hai ô (trang hỏi bảng quyền, Hiến chương 5.28); màn hẹp của Kế toán thêm ô `write` vào điều kiện nhưng tập người vào không đổi. Cổng đổi ngày đi `congCungMua` đổi nghĩa (xét thêm chính sách).
- **Thứ tự thi công đề nghị:** A + C (bảng, lệnh, màn đặt/duyệt) → B (hàm thuần + sổ vàng → máy chủ → form xem trước). Mỗi phần có người kiểm độc lập.

## Câu duyệt mẫu
«Duyệt ADR-0266 (ba quyết định A, B, C); cho phép xây trên HC-5.19, có ghi lý do.»
