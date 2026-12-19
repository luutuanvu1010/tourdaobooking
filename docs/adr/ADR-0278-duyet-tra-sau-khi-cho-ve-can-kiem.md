# ADR-0278 — «Duyệt trả sau» được cả khi kho còn thiếu vé, chỉ ở dịch vụ «Cần kiểm vé» đã được bấm «Còn vé»; hạn trả tính từ lúc đơn giữ đủ vé

- **Trạng thái:** **accepted** 2026-12-19. Chủ dự án trả lời trong khung trò chuyện của phiên soạn, nguyên văn: *«Duyệt theo khuyến nghị»*. Đó là câu trả lời cho câu hỏi «Bạn duyệt ADR-0278 theo hai khuyến nghị chứ?», hỏi ngay dưới câu duyệt mẫu «Duyệt ADR-0278 (Đ1, Đ2, Đ3): câu 1 — a, câu 2 — a.». Người soạn ghi đây là lời duyệt Đ1, Đ2, Đ3 với câu 1 — (a) (mốc muộn nhất 00:00 ngày đi) và câu 2 — (a) (chữ «Hạn trả: tính khi đủ vé»), và nói rõ cách hiểu này với chủ trước khi thi công. Trước đó: proposed cùng ngày, AI soạn, không tự duyệt (Hiến pháp N3).
  - Lời chủ dự án ngày 19/12/2026 nêu lý do, nguyên văn: *«với những vé cần duyệt thủ công như Vinpearl có ăn, cần khách đặt trước, rồi mới nhập vé từ nhà cung cấp Vinpearl về kho»*.
  - Câu chọn hướng, nguyên văn: *«(4) a- khuyến nghị, chỉ cho duyệt thiếu vé ở dịch vụ đã gắn cần kiểm vé»*. Hướng (a) đã đưa chủ gồm ba phần:
    - (i) chỉ dịch vụ hoặc nhóm gắn «Cần kiểm vé» được miễn điều kiện đủ vé;
    - (ii) chỉ khi người phụ trách đã bấm «Còn vé»;
    - (iii) hạn trả và hết ân hạn tính từ lúc đơn giữ đủ vé, không tính từ lúc duyệt.
  - Câu chọn hướng chưa phải lời duyệt ADR này.
  - Bản đầu (lần lưu `dadfde463`) đã qua một lượt soát độc lập chỉ đọc. Kết luận: «chưa nên trình nguyên bản», có hai điểm Cao:
    - mốc muộn nhất đụng lưới cơ sở dữ liệu khi duyệt đúng ngày đi;
    - dấu «Còn vé» không chứng minh được dịch vụ đó đã được kiểm vé.
    - Kèm theo đó: thiếu tác nhân tự động, sót luật kiểm `R-CRD-1`, và vài chỗ đọc hạn chưa nêu.
  - Bản này đã sửa theo lượt soát đó; người kiểm chưa đọc lại bản này.
- **Đặc tả:** `docs/superpowers/specs/2026-12-19-duyet-tra-sau-khi-cho-ve-can-kiem.md`. Khi hai văn bản lệch nhau, ADR này thắng.
- **Loại:** việc lớn (tiền, dữ liệu, quyền).
  - **Một migration:** thêm một cột vào bảng dòng duyệt, dựng lại hai trigger, thêm một trigger. Không thêm bảng.
  - **Quyền:** thêm một tác nhân tự động kèm một ô quyền riêng của nó (Đ3). Không thêm ô quyền nào cho người.
  - **Hai thay đổi hợp đồng giữa các phần** (Đ2 mục 9).
  - Có người kiểm độc lập sau khi thi công.
  - **Cửa:** hai chiều về mã; một chiều theo từng đơn như ADR-0273 (đơn đã duyệt không quay lại Thanh toán ngay).
- **Số quyết định chạm tiền, dữ liệu, quyền:** 3 (Đ1, Đ2, Đ3).
- **Sửa ADR-0273:**
  - Đ1 mục 2.f (đủ vé);
  - Đ1 mục 4 (ii) («chụp hai mốc … tính từ lúc duyệt»);
  - Đ1 mục 10 (trigger khoá hình thức thanh toán, bảng dòng duyệt);
  - Đ1 mục 11 (ii) (hàm «đủ vé» trả thêm dịch vụ nào thiếu);
  - Đ2 mục 4 («hai mốc chụp vào đơn lúc duyệt»).
- **Mở rộng:** ADR-0186 Đ1, Đ2 (danh sách tác nhân tự động và quyền của từng tác nhân): thêm một tác nhân (Đ3).
- **Giữ:**
  - mọi điều còn lại của ADR-0273: ai bấm, lý do bắt buộc, hai mức trần, tự duyệt có đánh dấu, không rút duyệt, sửa tăng theo trần duyệt;
  - ADR-0272 Đ2;
  - ADR-0136 Đ1 và ADR-0277 Đ1 (cách đọc cờ «Cần kiểm vé»);
  - ADR-0142 Đ4 (người bấm «Còn vé» thành người phụ trách);
  - ADR-0153 (máy giữ vé ngay sau xác nhận);
  - ADR-0175 Đ1.5a (cấp bù khi lô vào kho);
  - ADR-0168 Đ3, ADR-0173 (nhắc hạn, quá hạn, nới hạn, huỷ đơn Trả sau còn nợ).
- **Kernel 18:** dòng 4 (quyền của tác nhân), dòng 9 (luồng, giữ, duyệt), dòng 10 (bản chụp có hiệu lực), dòng 12 (nhật ký). Không thêm bảng, nên tờ khai không phải sửa. Thi công thấy tờ khai sai thì sửa cùng lần lưu.
- **Xây trên lỗ đang hở:** không. `docs/quyen-hoan.json` (đọc 19/12) chỉ có ba mục về hoá đơn và xác minh giấy tờ, không mục nào về công nợ, vé hay hình thức thanh toán.

## Bối cảnh (đọc mã bản 3.110, 19/12/2026)

1. **Lệnh duyệt hỏi «đủ vé» cho cả đơn.** Lệnh (`src/modules/orders/duyet-tra-sau-route.ts`) hỏi hàm tiêm `donDuVe` ở gốc lắp ráp. Hàm dùng `conThieuVe` của kho vé và chỉ trả «đủ» hoặc «thiếu» cho cả đơn. Thiếu thì lệnh trả 409 `don_thieu_ve`. Nút vẫn hiện ở đơn thiếu vé, vì cờ nút không xét vé (ADR-0273 Đ1 mục 12).
2. **Hạn trả đang chụp lúc duyệt.**
   - Lô duyệt chụp ba cột hạn của đơn (`credit_due_at`, `credit_grace_until`, `credit_due_date`) bằng lúc duyệt cộng số giờ.
   - Trigger `orders_payment_term_locked` (migration 0239) chỉ mở ngoại lệ Thanh toán ngay → Trả sau khi chính câu ghi có đủ hai mốc.
   - Chính sách trên bản chạy thật (đọc 17/12): trả 24 giờ, ân hạn 0 giờ.
   - Nếu giữ cách chụp này cho đơn chưa có vé, đơn sẽ quá hạn trước khi nhà cung cấp giao vé. Một đơn quá hạn lại chặn mọi lần duyệt khác của bên đặt (ADR-0273 Đ1 mục 2.d).
3. **Mã đã coi «chưa có hạn trả» là trong hạn.**
   - `trangThaiHan`, `quaHan`, `tinNhacDenLuc` (`src/shared/tra-sau.ts`) trả «trong hạn», «không quá hạn», «không nhắc» khi hạn trả trống. Câu tìm đơn để nhắc hạn của Cron bỏ đơn không có hạn.
   - Cổng mở vé coi đơn Trả sau chưa có hạn là chưa quá hạn.
   - Danh sách đang nợ, «Trả sau của tôi», biên nhận và phiếu công nợ đã nhận hạn trống (kiểu `hanTra: string | null`).
   - Lệnh nới hạn từ chối đơn chưa có hạn trả (409).
   - Cổng đổi bên đặt, cổng sửa tăng và cổng huỷ chỉ đọc nợ, không đọc hạn.
   - Nợ của đơn vẫn tính đủ vào nợ của bên đặt, vì nợ đọc từ view `v_ord_don_tra_sau` và không phụ thuộc hạn.
   - Riêng câu báo ngay sau khi bấm duyệt (`web/duyet-tra-sau.ts`) đọc hạn trả mà không xét hạn trống.
4. **Ba luật kiểm dữ liệu đòi đơn Trả sau đã xác nhận có hạn** (`scripts/audit-checks.mjs`): `R-CRD-1` (cột ngày `credit_due_date`), `R-CRD-4` và `R-CRD-8` (hai mốc giờ).
5. **Cờ «Cần kiểm vé» và dấu «Còn vé».**
   - Cờ đọc ngay trong `orders` (`tinhCanXacNhan`, `src/modules/orders/xac-nhan-chung.ts`): dòng riêng của dịch vụ, rồi dòng của nhóm; không có dòng nào thì không cần (ADR-0277 Đ1).
   - Cờ là dữ liệu có mốc hiệu lực (`ord_service_confirm_flag`, đọc bằng `coHienHanh(db, lúc)`), nên đọc được cờ đúng tại một lúc đã qua.
   - Đơn có dịch vụ «cần» không xác nhận thẳng được (ADR-0136 Đ3), mà phải qua yêu cầu xác nhận. Người giữ ô xét duyệt bấm «Còn vé, xác nhận đơn» thì yêu cầu khép với kết quả `XAC_NHAN`, vé `CON_VE` trong bảng `ord_confirm_request` của `orders`, và người bấm thành người phụ trách (ADR-0142 Đ4).
   - Người lập nội bộ tự quyết đơn của mình (ADR-0136 Đ5) cũng đi qua yêu cầu này, nên cũng có dòng `CON_VE`.
   - Bảng không ghi yêu cầu mở vì lý do gì. Yêu cầu còn mở vì đặt gấp, thiếu giờ đón, hoặc thiếu phí đưa đón.
6. **Các đường giữ vé.**
   - Mọi đường giữ vé cho một đơn đã xác nhận đều đi qua hai hàm của gốc lắp ráp (`src/index.ts`):
     - `capVeSauXacNhan`: sau xác nhận, nút «Cấp vé», cấp bù khi lô vào kho, cấp thay khi huỷ vé lẻ hoặc bỏ lô;
     - `canBangVeSauSuaKhach`: sau sửa số khách, dời ngày.
   - Cả hai chạy ở lần ghi thứ hai và nuốt lỗi (`src/shared/lan-gui-no.ts`).
   - Đơn cũng có thể hết thiếu mà không qua hai hàm này, ví dụ khi dịch vụ bị gỡ ô «Có vé».
   - Cron chạy mỗi 15 phút (`wrangler.jsonc`).
   - Tác nhân tự động là danh sách đóng sáu mã, mỗi mã giữ đúng một ô quyền (`MA_TAC_NHAN`, `QUYEN_TAC_NHAN`, `src/shared/permissions.ts`).

## Quyết định

**Đ1 — Khi nào đơn còn thiếu vé vẫn duyệt được.** ADR-0273 Đ1 mục 2.f đổi thành:

1. Mọi dịch vụ «Có vé» của đơn phải đã giữ đủ vé, **trừ** dịch vụ đang thiếu mà thoả cả hai điều sau:
   a. Đơn đã có một yêu cầu xác nhận khép bằng **«Còn vé, xác nhận đơn»** (`ord_confirm_request`: kết quả `XAC_NHAN`, vé `CON_VE`), và dịch vụ đó đã có trong đơn lúc bấm.
   b. Dịch vụ đó **cần kiểm vé** theo cờ có hiệu lực ở **cả lúc bấm «Còn vé» lẫn lúc bấm duyệt** (cách đọc của ADR-0136 Đ1 và ADR-0277 Đ1: dòng riêng của dịch vụ, rồi dòng của nhóm). Đòi cờ ở lúc bấm «Còn vé» để chắc người bấm đã phải kiểm vé của chính dịch vụ này, chứ không chỉ duyệt vì giờ đón hay đặt gấp.
2. Đơn còn thiếu ở một dịch vụ «Có vé» không cần kiểm vé thì trả 409 `don_thieu_ve` như hôm nay. Đơn thiếu ở dịch vụ cần kiểm vé mà không thoả mục 1.a hoặc 1.b thì trả 409 với mã riêng `don_chua_con_ve`. Câu từ chối chỉ dùng tên đã có trong bảng từ («Cần kiểm vé», «Còn vé, xác nhận đơn»).
3. Không đọc được danh sách dịch vụ thiếu vé, hoặc không đọc được cờ, thì trả 503, không đoán.
4. Mọi điều khác của ADR-0273 Đ1 mục 2 giữ nguyên, kể cả hai mức trần. **Nợ của đơn chưa có vé vẫn tính đủ** vào trần mỗi đơn, trần mỗi đối tác, và vào nợ theo hạn mức nếu bên đặt có hạn mức (ADR-0273 Đ1 mục 6).

**Đ2 — Hạn trả tính từ lúc đơn giữ đủ vé.**

1. **Duyệt lúc đơn đã đủ vé:** như hôm nay, hai mốc tính từ lúc duyệt.
2. **Duyệt lúc đơn còn thiếu vé theo Đ1:**
   - Lô duyệt đổi đơn sang Trả sau nhưng **để trống** ba cột hạn (`credit_due_at`, `credit_grace_until`, `credit_due_date`).
   - Dòng duyệt mang thêm cờ «duyệt lúc còn chờ vé». Đây là cột mới, chèn một lần, không đổi được.
   - Hai số giờ trả và ân hạn vẫn chụp vào dòng duyệt như hôm nay: theo hạn mức nếu bên đặt có hạn mức, không thì theo chính sách.
3. **Lúc chụp hạn.**
   - Ngay sau mỗi lần chạy `capVeSauXacNhan` và `canBangVeSauSuaKhach`, gốc lắp ráp hỏi lại kho vé xem đơn còn thiếu không. Hết thiếu thì chạy **câu chụp hạn** của `orders`.
   - Mốc gốc là lúc lần giữ vé đó chạy xong. Hạn trả = mốc gốc + số giờ trả trên dòng duyệt. Hết ân hạn = hạn trả + số giờ ân hạn trên dòng duyệt.
   - Đổi chính sách hay hạn mức sau lúc duyệt không đổi hai số giờ này.
   - **Đơn đang chờ hạn** là đơn thoả đủ các điều: đang Trả sau, đã xác nhận, chưa huỷ, chưa «Khách đã trả đủ», không ở Thùng rác, có dòng duyệt mang cờ ở mục 2, và hạn trả còn trống. Định nghĩa này dùng chung cho câu chụp, lượt Cron ở mục 4 và luật kiểm ở mục 10.d.
   - Câu chụp chỉ ghi cho đơn đang chờ hạn, nên chạy lại bao nhiêu lần cũng không đổi gì.
   - Câu chụp không đổi mốc sửa đơn (`updated_at`). Nhờ vậy người đang mở màn sửa đơn không bị báo «đơn vừa được người khác đổi» vô cớ. Kế hoạch thi công kiểm lại điều này với các trigger.
   - Cùng lô có một dòng nhật ký. Dòng này ghi tên người đã làm lần giữ vé đó (người bấm «Cấp vé», người xác nhận lô vào kho, hay người sửa số khách), mang nhãn theo câu chủ chọn ở đặc tả mục 5 câu 2, và không ghi số điện thoại hay email.
4. **Lưới bắt bù.**
   - Câu chụp ở mục 3 là lần ghi thứ hai và nuốt lỗi như đường cấp vé (khai ở `lan-gui-no.ts`). Đơn cũng có thể hết thiếu mà không qua đường giữ vé (Bối cảnh 6).
   - Vì vậy mỗi lượt Cron 15 phút quét các đơn đang chờ hạn và hỏi kho vé. Đơn đã đủ vé thì chụp hạn với mốc gốc là lúc quét.
   - Mỗi đơn chụp trong một lô riêng, để một đơn hỏng không kéo hỏng cả lượt.
   - Lượt quét chạy bằng tác nhân tự động của Đ3.
5. **Chụp đúng một lần.**
   - Sau khi đã có hạn, đơn thiếu vé trở lại (thêm khách, huỷ vé lẻ, bỏ lô, dời ngày) thì hạn **không** đặt lại.
   - Muốn lùi hạn thì dùng lệnh nới hạn đang có (ADR-0173 Đ1 mục 3).
   - Điều này khớp trigger «hạn trả chỉ lùi về sau» của migration 0143.
6. **Mốc muộn nhất khi vé mãi không về đủ:** theo câu chủ chọn ở đặc tả mục 5 câu 1.
   - Khuyến nghị (a): tới 00:00 (giờ Việt Nam) của ngày đi sớm nhất trong các dịch vụ còn thiếu vé mà đơn vẫn đang chờ hạn, thì lượt Cron ở mục 4 chụp hạn.
   - Mốc gốc lúc đó là **mốc muộn hơn** trong hai mốc: 00:00 ngày đi đó, và lúc duyệt.
   - Ví dụ: duyệt 25/12 10:00 cho chuyến đi 25/12 thì mốc gốc là 25/12 10:00, hạn trả 26/12 10:00. Duyệt trước ngày đi thì mốc gốc là 00:00 ngày đi.
   - Nhờ vậy hạn trả không bao giờ sớm hơn lúc duyệt + số giờ trả (mục 10.c).
7. **Trong lúc chưa có hạn.**
   - Đơn là đơn Trả sau trong hạn: không nhắc hạn, không quá hạn, không chặn lần duyệt khác của bên đặt (ADR-0273 Đ1 mục 2.d).
   - Vé về tới đâu thì xem, gửi được tới đó, theo cổng mở vé đang có của đơn Trả sau.
   - Lệnh nới hạn từ chối như hôm nay, kèm câu nói rõ đơn đang chờ đủ vé.
   - Bốn chỗ hiện chữ chủ chọn ở đặc tả mục 5 câu 2 thay cho ngày giờ hạn trả: trang đơn, danh sách đang nợ, «Trả sau của tôi» của đối tác, và câu báo ngay sau khi bấm duyệt (`web/duyet-tra-sau.ts`).
   - Chữ này dựa vào dữ kiện «đơn Trả sau đã xác nhận mà hạn trả trống»; sau migration, chỉ đơn đang chờ hạn rơi vào ca này. Vì vậy không thêm trường mới cho phía đối tác, và đối tác vẫn không thấy dòng duyệt.
   - Ở danh sách đang nợ, đơn chưa có hạn xếp sau mọi đơn đã có hạn.
8. **Nhà cung cấp từ chối, hoặc khách không đi:** huỷ đơn theo luật huỷ đơn Trả sau đang có (ADR-0168 Đ3 mục 3, ADR-0175 Đ2.6, ADR-0197). Đơn chưa có vé hãng ngoài nào đã mở thì văn phòng huỷ được. Đơn huỷ thì nợ về 0 và chỗ trống ở hai mức trần trở lại. Không có luật huỷ mới.
9. **Hợp đồng giữa các phần (xin duyệt cùng ADR này):**
   - (i) Hàm tiêm «đơn đã giữ đủ vé chưa» (ADR-0273 Đ1 mục 11 (ii)) trả thêm **mã các dịch vụ đang thiếu**, để `orders` so với cờ «Cần kiểm vé» của chính mình. Hàm vẫn trả ba trạng thái: đủ, thiếu (kèm danh sách), không đọc được.
   - (ii) `orders` công bố một câu chụp hạn (câu D1 chưa chạy) qua `index.ts`. Gốc lắp ráp gọi câu này ở hai đường giữ vé và ở lượt Cron. `orders` vẫn không import kho vé, và kho vé vẫn không import `orders`.
   - Kiểu trả về của lệnh duyệt (`DuyetTraSauResponse`) nhận hai mốc trống. Cột mới vào `docs/data-dictionary.json` rồi chạy `npm run dict`.
10. **Lưới ở cơ sở dữ liệu (migration mới):**
    a. Bảng `ord_credit_approval` thêm cột cờ ở mục 2, mặc định 0; dòng cũ là 0. Trigger chèn dòng duyệt: cờ bằng 1 thì đơn phải có yêu cầu xác nhận khép bằng «Còn vé».
    b. Trigger `orders_payment_term_locked` dựng lại. Ngoại lệ Thanh toán ngay → Trả sau cho phép hai mốc trống **chỉ khi** dòng duyệt của đơn mang cờ. Không mang cờ thì vẫn đòi đủ hai mốc như 0239.
    c. Trigger mới canh câu chụp, ở đơn có dòng duyệt mang cờ khi hạn đang trống:
       - hạn trả không sớm hơn lúc duyệt + số giờ trả của dòng duyệt;
       - hết ân hạn cách hạn trả đúng số giờ ân hạn của dòng duyệt;
       - đơn đang ở trạng thái đã xác nhận.
    d. Ba luật kiểm dữ liệu `R-CRD-1`, `R-CRD-4`, `R-CRD-8` nới cho đúng ca đơn có dòng duyệt mang cờ mà hạn còn trống. `R-CRD-8` cũng không báo đơn đã huỷ khi hạn còn trống. Thêm một luật mới bắt đơn đang chờ hạn đã qua mốc muộn nhất ở mục 6 mà vẫn chưa có hạn, tức là lượt bắt bù đã hỏng. Nếu chủ chọn (b) ở câu 1 thì luật này chỉ cảnh báo đơn đang chờ hạn đã qua ngày đi.
    **Lệch C5 đã biết** (như ADR-0273): hai điều «thiếu vé thật» và «dịch vụ thiếu là dịch vụ cần kiểm vé» chỉ kiểm ở máy chủ, vì số vé đang giữ và cờ hiện hành là số tính ra. Cơ sở dữ liệu chỉ canh dấu «Còn vé», chiều đổi hình thức, và cách chụp hạn.
11. **Chỗ hở nhỏ đã biết:** vé có thể về đủ giữa lúc lệnh duyệt đọc «thiếu» và lúc lô duyệt ghi. Khi đó đơn đủ vé mà hạn còn trống, và phải chờ lượt Cron kế tiếp (tối đa 15 phút) mới có hạn. Chấp nhận, vì chỗ lệch có lợi cho đối tác và đã có lưới.
12. **Hoàn tác không cần phát hành:** Toàn quyền đặt chính sách «tắt» (ADR-0273 Đ2 mục 2) thì không ai duyệt được nữa. Đơn đã duyệt lúc chờ vé vẫn được chụp hạn khi vé về.

**Đ3 — Một tác nhân tự động mới cho lượt bắt bù.** Theo ADR-0186, việc định giờ nào ghi dữ liệu cũng phải có mã tác nhân riêng, và chỉ giữ đúng ô quyền nó cần.

1. Thêm mã tác nhân thứ bảy vào `MA_TAC_NHAN` (tên mã chốt ở kế hoạch, ví dụ `TINH_HAN_KHI_DU_VE`). Tác nhân giữ đúng một ô quyền mới chỉ dành cho nó (ví dụ `credit.due.set_on_tickets`). Ô này không thuộc nhóm ô ghi tiền `O_GHI_TIEN`, không cấp cho vai người nào, và không có trên màn phân quyền.
2. Tác nhân chỉ làm một việc: chạy câu chụp hạn của Đ2 cho đơn đang chờ hạn, theo hai số giờ đã chụp lúc người duyệt. Nó không tự ra số tiền, không đổi hình thức thanh toán, không duyệt đơn nào.
3. Dòng nhật ký của lượt quét mang mã tác nhân (`audit_log.agent_code`), không ghi tên người. Bài canh tác nhân tự động (`src/tac-nhan-tu-dong.test.ts`) nhận thêm đúng một chỗ dựng tác nhân, ở lượt Cron.

## Đối chiếu

- **Theo Oracle:** nhả giữ tín dụng là một lệnh có người chịu trách nhiệm, có trần, có dấu vết. Điều kiện đi kèm là dữ liệu đã ghi (ở đây là quyết định «Còn vé» và cờ có hiệu lực lúc đó), không phải lời khai lúc bấm. Tính hạn thanh toán từ lúc giao hàng chứ không từ lúc ký đơn là cách quen thuộc của bán chịu (C4, C7, C8).
- **Theo MWG:** máy chặn tại nguồn, không dựa vào lòng tin; đi từng bước nhỏ, dùng lại cái đã có (C5, C11, C14). Vì vậy ADR chỉ mở đúng một ngoại lệ cho đúng loại vé chủ nêu, và dùng lại dấu «Còn vé», luật đọc hạn trống, luật huỷ đang có.
- **Một sự thật (C2):** không thêm trạng thái «đơn chờ vé» thứ hai. «Chưa có hạn trả» suy ra từ ba cột hạn đang có và dòng duyệt.
- **Tác vụ tự động (C9):** lượt Cron chỉ chụp hạn theo hai số giờ đã chụp lúc người duyệt, không tự ra số tiền, có định danh và ô quyền riêng (Đ3; HC 5.11, ADR-0186).
- **Kernel 18:** dòng 4, 9, 10, 12. Tờ khai không phải sửa. Nếu dòng 4 của tờ khai liệt kê từng tác nhân thì thi công thêm tác nhân mới cùng lần lưu.
- **Chọn:** để trống hạn tới khi đủ vé, chụp ở đường giữ vé, có lưới Cron chạy bằng tác nhân riêng.
  - Đã loại phương án ghi hạn tạm lúc duyệt rồi lùi về sau. Với 24 giờ, ân hạn 0, đơn sẽ quá hạn trước khi có vé, bắn tin nhắc quá hạn, và chặn các lần duyệt khác của đối tác. Đó đúng là điều phần (iii) muốn tránh.

## Phương án bị loại

- **Miễn đủ vé cho mọi dịch vụ «Có vé»:** chủ chọn chỉ dịch vụ «Cần kiểm vé».
- **Miễn khi chưa có ai bấm «Còn vé»:** sẽ cho nợ khi chưa ai xác nhận nhà cung cấp còn chỗ.
- **Chỉ đòi có dòng «Còn vé», không đòi cờ ở lúc bấm:** dấu đó có thể sinh ra vì đặt gấp hay thiếu giờ đón, khi chưa ai hỏi nhà cung cấp.
- **Ghi lý do vào yêu cầu xác nhận:** chặt hơn, nhưng phải đổi bảng và mọi đường gửi kiểm vé. Cờ có mốc hiệu lực đã đủ để biết lúc đó dịch vụ có cần kiểm vé hay không.
- **Hạn tính từ lúc duyệt như hôm nay:** đối tác quá hạn oan (Bối cảnh 2).
- **Ghi hạn tạm rồi lùi khi vé về:** lý do ở mục Đối chiếu.
- **Không có lưới Cron, chỉ chụp ở đường giữ vé:** lần ghi thứ hai hỏng, hoặc đơn hết thiếu mà không qua đường giữ vé, thì món nợ không bao giờ đến hạn.
- **Cho lượt Cron dùng tác nhân nhắc hạn đang có:** mỗi tác nhân giữ đúng một việc và một ô quyền (ADR-0186 Đ2); nhắc hạn chỉ gửi tin, không ghi đơn.
- **Đặt lại hạn mỗi lần đơn thiếu vé rồi đủ lại:** trigger chỉ cho lùi hạn, và hạn sẽ trôi mãi theo việc thêm khách.

## Bài kiểm (đỏ trước, xanh sau)

Dữ kiện chung:
- Đối tác Đ là đại lý chưa có hạn mức.
- Dịch vụ V (Vinpearl có ăn) gắn «Cần kiểm vé» từ trước khi có đơn, là dịch vụ «Có vé», vé hãng ngoài.
- Đơn 2 người lớn × 500.000 đ, giá đại lý 450.000 đ, nên «Công nợ còn lại» là 900.000 đ.
- Kho V có 0 vé. Đ gửi đơn, Bán hàng A bấm «Còn vé, xác nhận đơn», nên đơn đã xác nhận và đang giữ 0/2 vé.
- Chính sách: bật, trần mỗi đơn 10.000.000 đ, trần mỗi đối tác 10.000.000 đ, trả 24 giờ, ân hạn 0 giờ.

1. A bấm «Duyệt trả sau» lúc 19/12 10:00, có lý do, thì được 200.
   - Đơn thành Trả sau, ba cột hạn trống, dòng duyệt mang cờ.
   - Nợ Trả sau của Đ là 900.000 đ.
   - Trang đơn hiện chữ chờ đủ vé, và không có tin nhắc hạn.
2. Kế toán xác nhận lô 2 vé V vào kho lúc 20/12 15:00.
   - Máy cấp bù 2/2 vé.
   - Hạn trả là 21/12 15:00, hết ân hạn là 21/12 15:00.
   - Có một dòng nhật ký chụp hạn, ghi tên Kế toán.
   - Chạy lại «Cấp vé» thì hạn không đổi.
3. Lô vào kho chỉ có 1 vé: đơn giữ 1/2 vé, hạn vẫn trống. Vé thứ nhất xem được, vì đơn là Trả sau trong hạn.
4. Các ca bị từ chối:
   - Đơn có thêm dịch vụ W «Có vé» không cần kiểm vé, đang thiếu: 409 `don_thieu_ve`.
   - Đơn V thiếu vé, đã xác nhận thẳng trước khi V được gắn «Cần kiểm vé»: 409 `don_chua_con_ve`.
   - Đơn V có «Còn vé», nhưng yêu cầu đó mở vì đặt gấp, lúc V chưa gắn «Cần kiểm vé»: 409 `don_chua_con_ve`.
5. Đ đang nợ theo duyệt 9.500.000 đ ở đơn khác. Duyệt đơn V (900.000 đ, chưa có vé) thì nhận 409 vượt trần mỗi đối tác.
   - 5b (ca riêng): đối tác Đ2 có hạn mức 20.000.000 đ, chưa nợ gì. Duyệt đơn V của Đ2 khi chưa có vé thì hạn mức khả dụng của Đ2 còn 19.100.000 đ.
6. Trong lúc đơn V chờ vé, Đ có một đơn Thanh toán ngay khác đã đủ vé: đơn đó vẫn duyệt được, vì đơn V không quá hạn.
7. Lần chụp ở đường giữ vé hỏng (giả lập): lượt Cron kế tiếp chụp hạn với mốc gốc là lúc quét.
8. Mốc muộn nhất, theo câu chủ chọn (a):
   - Duyệt 19/12, ngày đi 25/12, tới 25/12 00:00 vẫn thiếu vé: lượt Cron chụp hạn trả 26/12 00:00 giờ Việt Nam.
   - Duyệt 25/12 10:00 cho chuyến 25/12 còn thiếu vé: hạn trả 26/12 10:00, và câu chụp không bị lưới cơ sở dữ liệu huỷ.
   - 8b. Đơn có dòng duyệt mang cờ mà nằm trong Thùng rác, hoặc đã huỷ: lượt Cron bỏ qua, các đơn khác trong cùng lượt vẫn được chụp. Lượt Cron ghi nhật ký bằng mã tác nhân mới, không ghi tên người, và bài canh tác nhân xanh.
9. Sau khi đã có hạn, thêm 1 khách làm đơn thiếu vé lại: hạn không đổi.
10. Huỷ đơn V khi chưa có vé: huỷ được, nợ về 0, và trần mỗi đối tác trống lại 900.000 đ.
11. Đơn đã đủ vé lúc duyệt: mọi bài kiểm của ADR-0273 vẫn xanh, không sửa bài nào ngoài kiểu của hàm «đủ vé».
12. Lưới cơ sở dữ liệu, mỗi câu sau đều bị huỷ:
    - câu đổi Thanh toán ngay → Trả sau để trống hạn, khi dòng duyệt không mang cờ;
    - câu chèn dòng duyệt mang cờ, khi đơn không có «Còn vé»;
    - câu chụp hạn sớm hơn lúc duyệt + 24 giờ;
    - câu chụp có ân hạn lệch số giờ đã chụp.
    Sau khi quan sát lưới chặn thật, thêm dòng vào `docs/SO-HANG-RAO.md`.
13. Kiểm dữ liệu: `R-CRD-1`, `R-CRD-4`, `R-CRD-8` không báo đơn ở bài 1. Luật mới báo đơn ở bài 8 nếu lượt Cron không chạy.
14. Ngay sau khi bấm duyệt một đơn chờ vé, câu báo trên màn hiện chữ chủ chọn, không hiện ngày giờ sai hay báo lỗi.

## Hệ quả chủ cần biết

- Đối tác có thể nợ một đơn chưa có vé nào. Món nợ đó chiếm chỗ ở hai mức trần, và ở hạn mức nếu có, ngay từ lúc duyệt.
- Trong lúc chờ vé, đơn không có hạn trả, không nhắc, không quá hạn. Nếu chủ không chọn mốc muộn nhất (đặc tả câu 1 phương án (b)), món nợ của đơn mà vé mãi không về sẽ không bao giờ đến hạn, cho tới khi có người huỷ đơn.
- Hạn trả chỉ tính một lần, lúc đơn lần đầu đủ vé. Đơn thiếu vé lại sau đó thì hạn không lùi.
- Vé về một phần thì phần đó xem, gửi được ngay, vì đơn đã là Trả sau.
- Điều kiện «Còn vé» đọc từ dữ liệu. Hai loại đơn sau không duyệt thiếu vé được:
  - đơn đã xác nhận trước khi dịch vụ được gắn «Cần kiểm vé»;
  - đơn có «Còn vé», nhưng lúc bấm thì dịch vụ chưa gắn cờ.
- Nền tảng có thêm một tác nhân tự động (thứ bảy), chỉ để tính hạn trả khi vé về. Tác nhân này không giữ quyền nào của người.
- Phát hành cần áp một thay đổi dữ liệu, do chủ tự chạy. Vì có đổi `scripts/audit-checks.mjs`, lệnh nhập sẽ hỏi lý do.

## Hoàn tác

- **Dừng ngay:** Toàn quyền đặt chính sách «tắt».
- **Gỡ hẳn:** gỡ nhánh miễn ở lệnh duyệt, câu chụp, lượt Cron và tác nhân mới, rồi phát hành lại. Cột mới và các trigger dựng lại thì giữ nguyên: không còn lệnh nào chèn dòng duyệt mang cờ, nên ngoại lệ không bao giờ mở.
- **Đơn đã duyệt lúc chờ vé mà chưa có hạn khi gỡ:** chạy lượt chụp lần cuối, hoặc nới hạn bằng tay. Kế hoạch thi công ghi cách làm.

## Câu duyệt mẫu

«Duyệt ADR-0278 (Đ1, Đ2, Đ3): câu 1 — a, câu 2 — a.»
