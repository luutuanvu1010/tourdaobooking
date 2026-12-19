# ADR-0278 — «Duyệt trả sau» được cả khi kho còn thiếu vé, chỉ ở dịch vụ «Cần kiểm vé» đã được bấm «Còn vé»; hạn trả tính từ lúc đơn giữ đủ vé

- **Trạng thái:** **proposed** 2026-12-19 — AI soạn, không tự duyệt (Hiến pháp N3). Lời chủ dự án ngày 19/12/2026, lý do, nguyên văn: *«với những vé cần duyệt thủ công như Vinpearl có ăn, cần khách đặt trước, rồi mới nhập vé từ nhà cung cấp Vinpearl về kho»*. Câu chọn hướng, nguyên văn: *«(4) a- khuyến nghị, chỉ cho duyệt thiếu vé ở dịch vụ đã gắn cần kiểm vé»*. Hướng (a) đưa chủ gồm ba phần: (i) chỉ dịch vụ / nhóm gắn «Cần kiểm vé» được miễn điều kiện đủ vé; (ii) chỉ khi người phụ trách đã bấm «Còn vé»; (iii) hạn trả và hết ân hạn tính từ lúc đơn giữ đủ vé, không từ lúc duyệt. Câu chọn hướng chưa phải lời duyệt ADR này.
- **Đặc tả:** `docs/superpowers/specs/2026-12-19-duyet-tra-sau-khi-cho-ve-can-kiem.md`. Khi hai văn bản lệch nhau, ADR này thắng.
- **Loại:** việc lớn (tiền, dữ liệu). **Một migration** (thêm một cột vào bảng dòng duyệt, dựng lại hai trigger, thêm một trigger). Không ô quyền mới, không bảng mới. **Hai thay đổi hợp đồng giữa các phần** (Đ2 mục 6). Người kiểm độc lập sau khi thi công. **Cửa:** hai chiều về mã; một chiều theo từng đơn như ADR-0273 (đơn đã duyệt không quay lại Thanh toán ngay).
- **Số quyết định chạm tiền, dữ liệu:** 2 (Đ1, Đ2).
- **Sửa ADR-0273:** Đ1 mục 2.f (đủ vé); Đ1 mục 4 (ii) («chụp hai mốc … tính từ lúc duyệt»); Đ1 mục 10 (trigger khoá hình thức thanh toán, bảng dòng duyệt); Đ1 mục 11 (ii) (hàm «đủ vé» trả thêm dịch vụ nào thiếu); Đ2 mục 4 («hai mốc chụp vào đơn lúc duyệt»).
- **Giữ:** mọi điều còn lại của ADR-0273 (ai bấm, lý do bắt buộc, hai mức trần, tự duyệt có đánh dấu, không rút duyệt, sửa tăng theo trần duyệt); ADR-0272 Đ2; ADR-0136 Đ1 và ADR-0277 Đ1 (cách đọc cờ «Cần kiểm vé»); ADR-0142 Đ4 (người bấm «Còn vé» thành người phụ trách); ADR-0153 (máy giữ vé ngay sau xác nhận); ADR-0175 Đ1.5a (cấp bù khi lô vào kho); ADR-0168 Đ3, ADR-0173 (nhắc hạn, quá hạn, nới hạn, huỷ đơn Trả sau còn nợ); ADR-0186 (tác nhân tự động).
- **Kernel 18:** dòng 9 (luồng, giữ, duyệt), dòng 10 (bản chụp có hiệu lực), dòng 12 (nhật ký). Không thêm bảng nên tờ khai không phải sửa; thi công thấy tờ khai sai thì sửa cùng lần lưu.
- **Xây trên lỗ đang hở:** không. `docs/quyen-hoan.json` (đọc 19/12) chỉ có ba mục về hoá đơn và xác minh giấy tờ, không mục nào về công nợ, vé hay hình thức thanh toán.

## Bối cảnh (đọc mã bản 3.110, 19/12/2026)

1. Lệnh duyệt (`src/modules/orders/duyet-tra-sau-route.ts`) hỏi hàm tiêm `donDuVe` ở gốc lắp ráp. Hàm dùng `conThieuVe` của kho vé và chỉ trả «đủ» hoặc «thiếu» cho cả đơn. Thiếu ⇒ 409 `don_thieu_ve`. Nút vẫn hiện ở đơn thiếu vé vì cờ nút không xét vé (ADR-0273 Đ1 mục 12).
2. Lô duyệt chụp ba cột hạn của đơn (`credit_due_at`, `credit_grace_until`, `credit_due_date`) bằng lúc duyệt cộng số giờ. Trigger `orders_payment_term_locked` (migration 0239) chỉ mở ngoại lệ Thanh toán ngay → Trả sau khi chính câu ghi có đủ hai mốc. Chính sách trên bản chạy thật (đọc 17/12): trả 24 giờ, ân hạn 0 giờ. Nếu giữ cách chụp này cho đơn chưa có vé, đơn sẽ quá hạn trước khi nhà cung cấp giao vé, và một đơn quá hạn chặn mọi lần duyệt khác của bên đặt (ADR-0273 Đ1 mục 2.d).
3. Luật đọc hạn đã coi «chưa có hạn trả» là trong hạn: `trangThaiHan`, `quaHan`, `tinNhacDenLuc` (`src/shared/tra-sau.ts`) trả «trong hạn», «không quá hạn», «không nhắc» khi hạn trả trống. Danh sách đang nợ và «Trả sau của tôi» đã nhận hạn trống (kiểu `hanTra: string | null`). Lệnh nới hạn từ chối đơn chưa có hạn trả (409). Nợ của đơn vẫn tính đủ vào nợ của bên đặt, vì nợ đọc từ view `v_ord_don_tra_sau`, không phụ thuộc hạn.
4. Hai luật kiểm dữ liệu đòi đơn Trả sau đã xác nhận có đủ hai mốc: `R-CRD-4` và `R-CRD-8` (`scripts/audit-checks.mjs`).
5. Cờ «Cần kiểm vé» đọc ngay trong `orders` (`tinhCanXacNhan`, `src/modules/orders/xac-nhan-chung.ts`): dòng riêng của dịch vụ, rồi dòng của nhóm; không có thì không cần (ADR-0277 Đ1). Đơn có dịch vụ «cần» không xác nhận thẳng được (ADR-0136 Đ3): phải qua yêu cầu xác nhận. Người giữ ô xét duyệt bấm «Còn vé, xác nhận đơn» thì yêu cầu khép với kết quả `XAC_NHAN`, vé `CON_VE` trong bảng `ord_confirm_request` của `orders`, và người bấm thành người phụ trách (ADR-0142 Đ4). Người lập nội bộ tự quyết đơn mình (ADR-0136 Đ5) cũng đi qua yêu cầu này, nên cũng có dòng `CON_VE`.
6. Mọi đường giữ vé cho một đơn đã xác nhận đều đi qua hai hàm của gốc lắp ráp (`src/index.ts`): `capVeSauXacNhan` (sau xác nhận, nút «Cấp vé», cấp bù khi lô vào kho, cấp thay khi huỷ vé lẻ hoặc bỏ lô) và `canBangVeSauSuaKhach` (sau sửa số khách, dời ngày). Cả hai chạy ở lần ghi thứ hai và nuốt lỗi (`src/shared/lan-gui-no.ts`). Cron chạy mỗi 15 phút (`wrangler.jsonc`).

## Quyết định

**Đ1 — Khi nào đơn còn thiếu vé vẫn duyệt được.** ADR-0273 Đ1 mục 2.f đổi thành:

1. Mọi dịch vụ «Có vé» của đơn đã giữ đủ vé, **trừ** dịch vụ đang thiếu mà thoả cả hai điều:
   a. Dịch vụ đó **cần kiểm vé** theo cờ hiện hành lúc bấm duyệt (cách đọc của ADR-0136 Đ1 và ADR-0277 Đ1: dòng riêng của dịch vụ, rồi dòng của nhóm).
   b. Đơn đã có một yêu cầu xác nhận khép bằng **«Còn vé, xác nhận đơn»** (`ord_confirm_request`: kết quả `XAC_NHAN`, vé `CON_VE`).
2. Đơn còn thiếu ở một dịch vụ «Có vé» không cần kiểm vé ⇒ 409 `don_thieu_ve` như hôm nay. Đơn thiếu ở dịch vụ cần kiểm vé mà chưa có «Còn vé» ⇒ 409 với mã riêng `don_chua_con_ve`.
3. Không đọc được danh sách dịch vụ thiếu vé, hoặc không đọc được cờ, ⇒ 503, không đoán.
4. Mọi điều khác của ADR-0273 Đ1 mục 2 giữ nguyên, kể cả hai mức trần: **nợ của đơn chưa có vé vẫn tính đủ** vào trần mỗi đơn, trần mỗi đối tác, và nợ theo hạn mức của bên đặt nếu bên đặt có hạn mức (ADR-0273 Đ1 mục 6).

**Đ2 — Hạn trả tính từ lúc đơn giữ đủ vé.**

1. **Duyệt lúc đơn đã đủ vé:** như hôm nay, hai mốc tính từ lúc duyệt.
2. **Duyệt lúc đơn còn thiếu vé theo Đ1:** lô duyệt đổi đơn sang Trả sau nhưng **để trống** ba cột hạn. Dòng duyệt mang thêm cờ «duyệt lúc còn chờ vé» (cột mới, chèn một lần, không đổi được). Hai số giờ trả và ân hạn vẫn chụp vào dòng duyệt như hôm nay (theo hạn mức nếu bên đặt có, không thì theo chính sách).
3. **Lúc chụp:** gốc lắp ráp, ngay sau mỗi lần chạy `capVeSauXacNhan` và `canBangVeSauSuaKhach`, hỏi lại kho vé xem đơn còn thiếu không; hết thiếu thì chạy **câu chụp hạn** của `orders`. Mốc gốc là lúc lần giữ vé đó chạy xong. Hạn trả = mốc gốc + số giờ trả trên dòng duyệt; hết ân hạn = hạn trả + số giờ ân hạn trên dòng duyệt. Đổi chính sách hay hạn mức sau lúc duyệt không đổi hai số giờ này.
   Câu chụp chỉ ghi khi đơn đang Trả sau, đã xác nhận, chưa «Khách đã trả đủ», không ở Thùng rác, có dòng duyệt mang cờ ở mục 2, và hạn trả còn trống. Vì vậy chạy lại bao nhiêu lần cũng không đổi gì. Cùng lô có một dòng nhật ký (hành động mới, nhãn theo câu chủ chọn ở đặc tả mục 5 câu 2), không số điện thoại, không email.
4. **Lưới bắt bù:** câu chụp ở mục 3 là lần ghi thứ hai và nuốt lỗi như đường cấp vé (khai ở `lan-gui-no.ts`). Mỗi lượt Cron 15 phút quét các đơn có dòng duyệt mang cờ mà hạn còn trống, hỏi kho vé, đủ thì chụp với mốc gốc là lúc quét. Lượt quét ghi nhật ký bằng định danh tác nhân tự động của ADR-0186, không ghi tên người.
5. **Chụp đúng một lần.** Sau khi đã có hạn, đơn thiếu vé trở lại (thêm khách, huỷ vé lẻ, bỏ lô, dời ngày) thì hạn **không** đặt lại; muốn lùi hạn thì dùng lệnh nới hạn đang có (ADR-0173 Đ1 mục 3). Điều này khớp trigger «hạn trả chỉ lùi về sau» của migration 0143.
6. **Mốc muộn nhất khi vé mãi không về đủ:** theo câu chủ chọn ở đặc tả mục 5 câu 1. Khuyến nghị (a): tới 00:00 (giờ Việt Nam) của ngày đi sớm nhất trong các dịch vụ còn thiếu vé mà đơn vẫn chưa đủ, lượt Cron ở mục 4 chụp hạn với mốc gốc là 00:00 ngày đó.
7. **Trong lúc chưa có hạn:** đơn là đơn Trả sau trong hạn. Không nhắc hạn, không quá hạn, không chặn lần duyệt khác của bên đặt (ADR-0273 Đ1 mục 2.d). Vé về tới đâu thì xem, gửi được tới đó, theo cổng mở vé đang có của đơn Trả sau. Lệnh nới hạn từ chối như hôm nay, kèm câu nói rõ đơn đang chờ đủ vé. Trang đơn, danh sách đang nợ và «Trả sau của tôi» của đối tác hiện chữ chủ chọn ở đặc tả mục 5 câu 2 thay cho ngày giờ hạn trả.
8. **Nhà cung cấp từ chối, hoặc khách không đi:** huỷ đơn theo luật huỷ đơn Trả sau đang có (ADR-0168 Đ3 mục 3, ADR-0175 Đ2.6, ADR-0197). Đơn chưa có vé hãng ngoài nào đã mở thì văn phòng huỷ được; đơn huỷ thì nợ về 0 và chỗ trống ở hai mức trần trở lại. Không có luật huỷ mới.
9. **Hợp đồng giữa các phần (xin duyệt cùng ADR này):**
   (i) Hàm tiêm «đơn đã giữ đủ vé chưa» (ADR-0273 Đ1 mục 11 (ii)) trả thêm **mã các dịch vụ đang thiếu**, để `orders` so với cờ «Cần kiểm vé» của chính mình. Vẫn ba trạng thái: đủ, thiếu (kèm danh sách), không đọc được.
   (ii) `orders` công bố một câu chụp hạn (câu D1 chưa chạy) qua `index.ts`; gốc lắp ráp gọi nó ở hai đường giữ vé và ở lượt Cron. `orders` vẫn không import kho vé, kho vé vẫn không import `orders`.
   Kiểu trả về của lệnh duyệt (`DuyetTraSauResponse`) nhận hai mốc trống.
10. **Lưới ở cơ sở dữ liệu (migration mới):**
    a. Bảng `ord_credit_approval` thêm cột cờ ở mục 2, mặc định 0; dòng cũ là 0. Trigger chèn dòng duyệt: cờ bằng 1 thì đơn phải có yêu cầu xác nhận khép bằng «Còn vé».
    b. Trigger `orders_payment_term_locked` dựng lại: ngoại lệ Thanh toán ngay → Trả sau cho phép hai mốc trống **chỉ khi** dòng duyệt của đơn mang cờ; không mang cờ thì vẫn đòi đủ hai mốc như 0239.
    c. Trigger mới cho câu chụp ở đơn có dòng duyệt mang cờ, khi hạn đang trống: hạn trả không sớm hơn lúc duyệt + số giờ trả của dòng duyệt; hết ân hạn cách hạn trả đúng số giờ ân hạn của dòng duyệt; đơn đang ở trạng thái đã xác nhận.
    d. Hai luật kiểm dữ liệu `R-CRD-4`, `R-CRD-8` nới cho đúng ca đơn có dòng duyệt mang cờ mà hạn còn trống. Thêm một luật mới bắt đơn như vậy đã qua mốc muộn nhất ở mục 6 mà vẫn chưa có hạn (nghĩa là lượt bắt bù đã hỏng).
    **Lệch C5 đã biết** (như ADR-0273): «thiếu vé thật» và «dịch vụ thiếu là dịch vụ cần kiểm vé» chỉ kiểm ở máy chủ, vì số vé giữ và cờ hiện hành là số tính; cơ sở dữ liệu canh dấu «Còn vé», chiều đổi hình thức, và cách chụp hạn.
11. **Hoàn tác không cần phát hành:** Toàn quyền đặt chính sách «tắt» (ADR-0273 Đ2 mục 2) thì không ai duyệt được nữa; đơn đã duyệt lúc chờ vé vẫn được chụp hạn khi vé về.

## Đối chiếu

- **Theo Oracle:** nhả giữ tín dụng là một lệnh có người chịu trách nhiệm, có trần, có dấu vết; điều kiện đi kèm là dữ liệu đã ghi (ở đây là quyết định «Còn vé»), không phải lời khai lúc bấm. Hạn thanh toán tính từ sự kiện giao hàng chứ không từ lúc ký đơn là cách quen thuộc của bán chịu (C4, C7, C8).
- **Theo MWG:** máy chặn tại nguồn, không dựa vào lòng tin; đi từng bước nhỏ, dùng lại cái đã có (C5, C11, C14). ⇒ chỉ mở đúng một ngoại lệ cho đúng loại vé chủ nêu, dùng lại dấu «Còn vé», luật đọc hạn trống và luật huỷ đang có.
- **Một sự thật (C2):** không thêm trạng thái «đơn chờ vé» thứ hai; «chưa có hạn trả» suy ra từ ba cột hạn đang có và dòng duyệt.
- **Tác vụ tự động (C9):** lượt Cron chỉ chụp hạn theo hai số giờ đã chụp lúc người duyệt, không tự ra số tiền, có định danh riêng (HC 5.11, ADR-0186).
- **Kernel 18:** dòng 9, 10, 12. Tờ khai không phải sửa.
- **Chọn:** để trống hạn tới khi đủ vé, chụp ở đường giữ vé và có lưới Cron. **Phương án ghi hạn tạm lúc duyệt rồi lùi về sau** bị loại: với 24 giờ, ân hạn 0, đơn quá hạn trước khi có vé, bắn tin nhắc quá hạn và chặn các lần duyệt khác của đối tác, đúng điều phần (iii) muốn tránh.

## Phương án bị loại

- **Miễn đủ vé cho mọi dịch vụ «Có vé»:** chủ chọn chỉ dịch vụ «Cần kiểm vé».
- **Miễn khi chưa có ai bấm «Còn vé»:** cho nợ khi chưa ai xác nhận nhà cung cấp còn chỗ.
- **Hạn tính từ lúc duyệt như hôm nay:** đối tác quá hạn oan (Bối cảnh 2).
- **Ghi hạn tạm rồi lùi khi vé về:** như trên, ở mục Đối chiếu.
- **Không có lưới Cron, chỉ chụp ở đường giữ vé:** lần ghi thứ hai hỏng thì món nợ không bao giờ đến hạn.
- **Đặt lại hạn mỗi lần đơn thiếu vé rồi đủ lại:** trigger chỉ cho lùi hạn; hạn trôi mãi theo việc thêm khách.

## Bài kiểm (đỏ trước, xanh sau)

Đối tác Đ là đại lý chưa có hạn mức. Dịch vụ V (Vinpearl có ăn) gắn «Cần kiểm vé», «Có vé», vé hãng ngoài. Đơn 2 người lớn × 500.000 đ, giá đại lý 450.000 đ ⇒ «Công nợ còn lại» 900.000 đ. Kho V: 0 vé. Đ gửi đơn, Bán hàng A bấm «Còn vé, xác nhận đơn» ⇒ đơn đã xác nhận, giữ 0/2 vé. Chính sách: bật, trần mỗi đơn 10.000.000 đ, trần mỗi đối tác 10.000.000 đ, trả 24 giờ, ân hạn 0 giờ.
1. A bấm «Duyệt trả sau» lúc 19/12 10:00, có lý do ⇒ 200. Đơn thành Trả sau, ba cột hạn trống, dòng duyệt mang cờ, nợ Trả sau của Đ = 900.000 đ. Trang đơn hiện chữ chờ đủ vé; không có tin nhắc hạn.
2. Kế toán xác nhận lô 2 vé V vào kho lúc 20/12 15:00 ⇒ máy cấp bù 2/2, hạn trả = 21/12 15:00, hết ân hạn = 21/12 15:00, có một dòng nhật ký chụp hạn. Chạy lại «Cấp vé» ⇒ hạn không đổi.
3. Lô vào kho chỉ 1 vé ⇒ giữ 1/2, hạn vẫn trống; vé thứ nhất xem được (Trả sau trong hạn).
4. Đơn có thêm dịch vụ W «Có vé» không cần kiểm vé, đang thiếu ⇒ 409 `don_thieu_ve`. Đơn V thiếu vé nhưng chưa có «Còn vé» (cờ «Cần kiểm vé» bật sau khi đơn đã xác nhận) ⇒ 409 `don_chua_con_ve`.
5. Đ đang nợ theo duyệt 9.500.000 đ ở đơn khác ⇒ duyệt đơn V (900.000 đ, chưa có vé) ⇒ 409 vượt trần mỗi đối tác. Bên đặt có hạn mức 20.000.000 đ ⇒ sau duyệt, hạn mức khả dụng còn 19.100.000 đ dù đơn chưa có vé.
6. Trong lúc đơn V chờ vé, Đ có đơn Thanh toán ngay khác đủ vé ⇒ duyệt được (đơn V không quá hạn).
7. Lần chụp ở đường giữ vé hỏng (giả lập) ⇒ lượt Cron kế tiếp chụp với mốc gốc là lúc quét, nhật ký mang định danh tác nhân tự động.
8. Mốc muộn nhất (theo câu chủ chọn): ngày đi 25/12, tới 25/12 00:00 vẫn thiếu ⇒ lượt Cron chụp hạn trả 26/12 00:00 giờ Việt Nam.
9. Sau khi có hạn, thêm 1 khách làm thiếu lại ⇒ hạn không đổi.
10. Huỷ đơn V khi chưa có vé ⇒ huỷ được, nợ về 0, trần mỗi đối tác trống lại 900.000 đ.
11. Đơn đã đủ vé lúc duyệt ⇒ mọi bài kiểm của ADR-0273 vẫn xanh, không sửa bài nào ngoài kiểu của hàm «đủ vé».
12. Lưới cơ sở dữ liệu: câu đổi Thanh toán ngay → Trả sau để trống hạn mà dòng duyệt không mang cờ ⇒ bị huỷ; chèn dòng duyệt mang cờ khi đơn không có «Còn vé» ⇒ bị huỷ; câu chụp hạn sớm hơn lúc duyệt + 24 giờ, hoặc ân hạn lệch số giờ đã chụp ⇒ bị huỷ. Thêm dòng vào `docs/SO-HANG-RAO.md` sau khi quan sát chặn thật.
13. Kiểm dữ liệu: `R-CRD-4`, `R-CRD-8` không báo đơn ở bài 1; luật mới báo đơn ở bài 8 nếu lượt Cron không chạy.

## Hệ quả chủ cần biết

- Đối tác có thể nợ một đơn chưa có vé nào. Món nợ đó chiếm chỗ ở hai mức trần (và hạn mức nếu có) ngay từ lúc duyệt.
- Trong lúc chờ vé, đơn không có hạn trả, không nhắc, không quá hạn. Nếu chủ không chọn mốc muộn nhất (đặc tả câu 1 phương án (b)), món nợ của đơn mà vé mãi không về sẽ không bao giờ đến hạn cho tới khi có người huỷ đơn.
- Hạn trả chỉ tính một lần, lúc đơn lần đầu đủ vé. Thiếu lại sau đó không làm hạn lùi.
- Vé về một phần thì phần đó xem, gửi được ngay, vì đơn đã là Trả sau.
- Điều kiện «Còn vé» đọc từ dữ liệu: đơn đã xác nhận trước khi dịch vụ được gắn «Cần kiểm vé» không có dấu đó, nên không duyệt thiếu vé được.
- Phát hành cần áp một thay đổi dữ liệu (chủ tự chạy). Đổi `scripts/audit-checks.mjs` nên lệnh nhập sẽ hỏi lý do.

## Hoàn tác

Dừng ngay: Toàn quyền đặt chính sách «tắt». Gỡ hẳn: gỡ nhánh miễn ở lệnh duyệt, câu chụp và lượt Cron rồi phát hành lại; cột mới và các trigger dựng lại giữ nguyên (không còn lệnh nào chèn dòng duyệt mang cờ thì ngoại lệ không bao giờ mở). Đơn đã duyệt lúc chờ vé mà chưa có hạn khi gỡ: chạy lượt chụp lần cuối hoặc nới hạn bằng tay, kế hoạch thi công ghi cách làm.

## Câu duyệt mẫu

«Duyệt ADR-0278 (Đ1, Đ2): câu 1 — a, câu 2 — a.»
