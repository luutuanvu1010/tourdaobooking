# ADR-0273 — Lệnh «Duyệt trả sau»: người của Tour Đảo chuyển một đơn Thanh toán ngay đã xác nhận, đã giữ đủ vé, thành đơn Trả sau trong mức trần do Toàn quyền đặt

- **Trạng thái:** **proposed** 2026-12-17 — AI soạn, không tự duyệt (Hiến pháp N3). Yêu cầu của chủ dự án trong khung trò chuyện của phiên soạn, nguyên văn: *«ngay sau khi đơn được khởi tạo và vé được giữ thành công, mở 1 cơ chế cho phép quản lý bán hàng hoặc bán hàng hoặc kế toán phê duyệt đơn để lập tức biến đơn hàng đó thành đơn hàng thanh toán bằng tín dụng công nợ, ngay khi phê duyệt thì công nợ được ghi nhận cho vai đối tác đặt vé»*. Chủ chọn hướng, nguyên văn: *«Theo khuyến nghị cả ba, viết đặc tả và quyết định mới»* (1a: giữ vé lúc xác nhận như hôm nay; 2a: duyệt trong mức trần do Toàn quyền đặt; 3a: tự duyệt được, có đánh dấu). Lời chọn hướng chưa phải lời duyệt ADR này.
- **Đặc tả:** `docs/superpowers/specs/2026-12-17-duyet-tra-sau-tung-don.md` (chờ duyệt cùng lượt).
- **Loại:** việc lớn (tiền, quyền, dữ liệu). Một migration: hai bảng mới, dựng lại một trigger và một view. Ba ô quyền mới. **Hai thay đổi hợp đồng giữa các phần** (Đ1 mục 11). Người kiểm độc lập sau khi thi công. **Cửa:** hai chiều về mã (tắt công tắc là dừng); **một chiều theo từng đơn** (đơn đã duyệt không quay lại Thanh toán ngay).
- **Số quyết định chạm tiền, quyền, dữ liệu:** 2 (Đ1, Đ2). Cùng lượt duyệt còn ADR-0272 (Đ2), tổng 3.
- **Sửa:** ADR-0173 Đ1 mục 2 («Không cho» vượt hạn mức, không có ngoại lệ theo đơn: nay có đúng một ngoại lệ có tên, có trần, có dấu vết); khoá «hình thức thanh toán chỉ đổi được khi đơn còn nháp» của ADR-0168 (trigger `orders_payment_term_locked`, migration 0141: nay mở một chiều Thanh toán ngay → Trả sau qua lệnh duyệt).
- **Giữ:** ADR-0153 (máy giữ vé ngay sau xác nhận; ADR-0272 đã rút phần đổi điều này); ADR-0168, ADR-0172, phần còn lại của ADR-0173 (hạn mức, hạn trả theo giờ, ân hạn, nới hạn, nhắc hạn); ADR-0182 (công nợ đại lý theo giá đại lý); ADR-0188 (đổi bên đặt đơn Trả sau); ADR-0197 (cọc của khách); ADR-0198, ADR-0224 (đối tác thấy Trả sau ở dạng gọn); ADR-0230, ADR-0237 («Trả sau theo dịch vụ», «Trả lúc check-in»); ADR-0257 Đ5 (bên đặt chờ hậu kiểm không dùng được Trả sau); ADR-0170, ADR-0171, ADR-0175 (cổng mở vé).
- **Kernel 18:** dòng 4 (quyền), dòng 9 (luồng, giữ, duyệt), dòng 10 (chính sách có hiệu lực và bản chụp), dòng 12 (nhật ký). Dòng 13 (sổ tiền): không ghi dòng sổ mới. Thi công làm tờ khai sai thì sửa cùng lần lưu.
- **Lỗ đang hở:** sổ hạn `docs/quyen-hoan.json` đọc 17/12 không có mục nào thuộc công nợ, vé hay hình thức thanh toán.

## Bối cảnh (đọc mã 17/12/2026)
- Đơn chỉ thành Trả sau lúc lập hoặc lúc còn nháp: bên đặt có hạn mức (ADR-0168) hoặc đơn đủ điều kiện «Trả sau theo dịch vụ» (ADR-0230). Loại và hai mốc hạn trả, ân hạn chụp ở lô xác nhận (`traSauChoXacNhan`, `src/modules/orders/tra-sau-cong.ts`). Đơn rời nháp thì trigger `orders_payment_term_locked` chặn mọi câu đổi `payment_term`.
- ADR-0173 Đ1 mục 2 cấm ngoại lệ vượt hạn mức theo từng đơn. Ô ghi hạn mức `credit.limit.write` chỉ Quản trị (tới trần `bil_credit_setting.admin_limit_ceiling`) và Toàn quyền. Bán hàng, Quản lý bán hàng, Kế toán không có ô nào để cho nợ.
- Công nợ theo bên đặt đã có sẵn và không lưu cột: mọi đơn đại lý có «Phiếu công nợ với Tour Đảo» theo giá đại lý từ lúc xác nhận (ADR-0182, `src/modules/billing/cong-no-dai-ly.ts`); nợ Trả sau của một bên đặt là tổng «Công nợ còn lại» của các đơn trong view `v_ord_don_tra_sau` (đơn có `payment_term = 'CREDIT'`), tính ở `src/modules/billing/tra-sau.ts`.
- Cổng mở vé coi đơn Trả sau còn trong hạn là mở được trước khi thu (`moVeDuoc`, `src/shared/tra-sau.ts`). Vì vậy một đơn đổi thành Trả sau thì vé mở theo luật đang có, không phải sửa kho vé.
- Máy giữ vé cho đơn ngay sau xác nhận, không xét tiền (ADR-0153). Chủ chọn 1a: giữ nguyên điều này, nên ADR-0272 rút Đ1 và Đ3, chỉ còn Đ2.
- Đường tắt đang có: ở đơn nhân viên lập, ghi khoản thu «bên đặt nhận» đủ tiền là mở được vé dù tiền chưa về công ty. ADR-0272 Đ2 đóng đường này. ADR này mở đường chính thức thay cho nó: cho nợ có người chịu trách nhiệm, có trần, có hạn trả.
- Hai lưới cơ sở dữ liệu đang có vẫn áp cho lệnh mới: `orders_cho_hau_kiem_upd` (migration 0228) chặn câu đổi `payment_term` sang Trả sau khi bên đặt đang chờ hậu kiểm; `orders_delivered_lock` chặn mọi câu đổi đơn đã «Khách đã trả đủ». `orders_credit_basis_guard` (migration 0187) chỉ cho gắn loại Trả sau trong câu chụp hạn trả lần đầu.
- «Khách lẻ» là một loại đối tác (mã `LD_MUA_MOI`, ADR-0250) và thoả điều kiện «được hưởng» của trigger cấp hạn mức `bil_credit_limit_party_ok`. Muốn loại khách lẻ khỏi lệnh duyệt thì phải nói rõ (Đ1 mục 2c).

## Quyết định

**Đ1 — Lệnh «Duyệt trả sau» cho từng đơn.**
1. **Ai bấm được:** ô quyền mới `credit.order.approve`. Quản lý bán hàng, Kế toán, Quản trị, Toàn quyền: mọi đơn. Bán hàng: đơn mình lập hoặc đang phụ trách. Đối tác, Hướng dẫn viên, Thực tập, Tài xế, Nhân sự: không. Máy chủ quyết; trang chỉ theo cờ máy chủ gửi.
2. **Đơn duyệt được khi đủ cả các điều sau** (thiếu điều nào thì 409 với mã và câu riêng của điều đó):
   a. Đơn đã xác nhận, chưa huỷ, chưa «Khách đã trả đủ».
   b. Đơn đang là Thanh toán ngay và không mang dấu «Trả lúc check-in».
   c. Đơn mang dấu «đơn đối tác», và bên đặt đang mở ít nhất một loại đối tác được hưởng **không phải** «Khách lẻ».
   d. Bên đặt không đang chờ hậu kiểm, và không có đơn Trả sau nào (mọi loại) đã hết ân hạn còn nợ.
   e. «Công nợ còn lại» của đơn lớn hơn 0.
   f. Mọi dịch vụ «Có vé» của đơn đã giữ đủ vé. Đơn không có dịch vụ «Có vé» coi là đủ.
   g. Qua hai mức trần của Đ2.
   Không đọc được một trong các số trên thì 503, không đoán.
3. Người duyệt nhập **lý do** (bắt buộc). Không nhập số tiền, không nhập hạn trả.
4. **Một lô ghi:** (i) thêm một dòng duyệt vào bảng mới của `orders` (chỉ thêm; mỗi đơn tối đa một dòng): ai duyệt, lúc nào, lý do, «Công nợ còn lại» của đơn lúc duyệt, bản chụp hai mức trần và hai số giờ đã áp, cờ tự duyệt; (ii) đổi đơn sang Trả sau và chụp hai mốc hạn trả, hết ân hạn, tính từ lúc duyệt; (iii) câu gác phiên bản của bên đặt (`cauGacPhienBanTraSau` đang có: hai lệnh làm tăng nợ cùng lúc chỉ một lệnh qua); (iv) một dòng nhật ký `credit_order_approved`, không số điện thoại, không email.
5. **Sau lô, đơn là đơn Trả sau như mọi đơn Trả sau.** Vé mở theo cổng đang có. Nợ của đơn là «Công nợ còn lại» theo ADR-0182 và tính vào nợ Trả sau của bên đặt. Nhắc hạn, quá hạn khoá vé chưa mở, nới hạn, huỷ đơn còn nợ, đổi bên đặt: dùng nguyên luật đang có, không viết luật thứ hai.
6. **Nợ theo duyệt chiếm chỗ ở hai nơi:** tổng nợ theo duyệt của bên đặt (so với trần của Đ2), và hạn mức của bên đặt nếu có (đối tác đang nợ theo duyệt thì hạn mức khả dụng giảm đúng bằng số nợ đó). Không thêm giá trị mới cho cột loại Trả sau `credit_basis` (đổi ràng buộc của cột buộc dựng lại bảng `orders`); đơn theo duyệt nhận ra bằng dòng duyệt, và view `v_ord_don_tra_sau` công bố thêm dấu này cho `billing`.
7. **Sửa tăng tiền ở đơn theo duyệt** (thêm khách): phần tăng phải còn trong hai mức trần hiện hành của Đ2, không thì 409. Công tắc đang tắt thì không tăng được.
8. **Tự duyệt:** người bấm chính là người lập đơn thì lệnh vẫn qua. Dòng duyệt và nhật ký mang cờ tự duyệt; trang đơn hiện chữ «tự duyệt» cạnh tên người duyệt. Khuôn ADR-0187 Đ3 mức (a): đánh dấu, không chặn.
9. **Không có lệnh rút duyệt.** Đơn đã duyệt không quay lại Thanh toán ngay, vì vé có thể đã gửi cho khách. Muốn hết nợ thì thu đủ tiền, hoặc huỷ đơn theo luật huỷ đơn Trả sau đang có.
10. **Lưới ở cơ sở dữ liệu.** Trigger `orders_payment_term_locked` dựng lại, mở đúng một ngoại lệ: Thanh toán ngay → Trả sau, đơn đang ở trạng thái đã xác nhận, và đã có dòng duyệt của chính đơn đó (dòng duyệt ghi trước, trong cùng lô). Chiều ngược lại và mọi ca khác vẫn bị chặn. Bảng dòng duyệt: không sửa, không xoá; chỉ chèn được khi đơn đang đã xác nhận, đang Thanh toán ngay, chưa «Khách đã trả đủ». Số tiền (nợ, trần) chỉ kiểm ở máy chủ vì nợ là số tính từ sổ.
11. **Đổi hợp đồng giữa các phần (xin duyệt cùng ADR này).** Thêm hai hàm tiêm vào `src/shared/router.ts`, do gốc lắp ráp nối: (i) cổng duyệt của `billing`: đọc chính sách Đ2, nợ theo duyệt và đơn quá hạn của bên đặt, hạn mức, phiên bản; trả «đạt» kèm hai số giờ, hoặc mã từ chối; (ii) «đơn đã giữ đủ vé chưa» của kho vé. Route của lệnh nằm ở `orders` (nơi duy nhất ghi `payment_term`); `orders` không import `billing`, không import kho vé. View `v_ord_don_tra_sau` thêm một cột.
12. **Giao diện.** Nút trên trang đơn hiện theo cờ máy chủ. Khi chưa duyệt được, máy chủ trả câu nói rõ đang vướng điều gì. Tài khoản Đối tác thấy đơn thành «Trả sau» kèm hạn trả, không thấy số trần (theo ADR-0198). Tên nút và hai nhãn mới là tên tạm, chủ chọn ở đặc tả.

**Đ2 — Mức trần, số giờ và công tắc là cài đặt có ngày hiệu lực; chỉ Toàn quyền đặt.**
1. Bảng chính sách mới của `billing`, chỉ thêm, mỗi dòng một mốc hiệu lực: bật hoặc tắt; trần mỗi đơn; trần tổng nợ theo duyệt của một đối tác; số giờ trả; số giờ ân hạn. Dòng có mốc hiệu lực mới nhất không sau lúc bấm là dòng áp dụng.
2. Chưa có dòng nào, hoặc dòng áp dụng đang tắt: không ai duyệt được, kể cả Toàn quyền, và nút không hiện (khuôn ADR-0173 Đ1 mục 1).
3. **Hai mức trần:** «Công nợ còn lại» của đơn không vượt trần mỗi đơn; tổng «Công nợ còn lại» của các đơn theo duyệt của bên đặt, tính cả đơn đang duyệt, không vượt trần mỗi đối tác. Nợ được trả bớt thì chỗ trống trở lại.
4. **Hạn trả:** bên đặt có hạn mức đang hiệu lực thì dùng số giờ trả và ân hạn của hạn mức; không có thì dùng hai số giờ của chính sách. Hai mốc chụp vào đơn lúc duyệt; đổi chính sách sau đó không đổi đơn đã duyệt (ADR-0172 Đ3 mục 2).
5. **Quyền:** ô đặt `credit.approval_policy.write` chỉ Toàn quyền. Ô xem `credit.approval_policy.view`: Kế toán, Quản trị, Toàn quyền, Quản lý bán hàng. Mỗi lần đặt ghi nhật ký trước → sau.
6. **Ràng buộc ở cơ sở dữ liệu:** hai mức trần là số nguyên lớn hơn 0, không quá 10 tỷ đồng (cùng trần kỹ thuật của `bil_credit_setting`); trần mỗi đơn không lớn hơn trần mỗi đối tác; giờ trả từ 1 đến 8760, giờ ân hạn từ 0 đến 8760 (`kiemSoGio`).
7. Chỗ đặt trên màn hình: cùng màn với cài đặt công nợ đang có (màn «Cấp độ đại lý», ADR-0172 Đ1); vị trí chốt ở kế hoạch thi công.
8. **Về sau, không làm lần này:** chế độ «tự duyệt dưới một mức tiền» là thêm một giá trị vào bảng này và một nhánh ở cổng duyệt, qua quyết định riêng.

## Đối chiếu
- **Theo Oracle:** bán chịu ngoài hạn mức là một lần «nhả giữ tín dụng» do người có thẩm quyền bấm, trong hạn mức duyệt của vai, có dấu vết; điều hay đổi là dữ liệu có ngày hiệu lực (C4, C6, C7, C8). ⇒ một lệnh, một lô ghi, ô quyền riêng, bảng chính sách chỉ thêm.
- **Theo MWG:** máy chặn tại nguồn, không dựa lòng tin; phân quyền theo việc; đi từng bước nhỏ (C5, C11, C14). ⇒ trần và công tắc ở máy chủ, lưới chiều đổi ở cơ sở dữ liệu; chưa làm tự duyệt, chưa làm báo cáo riêng.
- **Một sự thật (C2):** không tạo khái niệm «được mở vé» thứ hai; đơn duyệt xong là đơn Trả sau.
- **Kernel 18:** dòng 4, 9, 10, 12. Thêm hai bảng thì sửa tờ khai dòng 10 cùng lần lưu thi công.
- **Chọn:** dùng lại Trả sau; thêm đúng một lệnh và một bảng chính sách. **Lệch C5 đã biết:** hai mức trần và điều kiện đủ vé chỉ kiểm ở máy chủ (nợ và số vé giữ là số tính, không có cột); cơ sở dữ liệu chỉ canh chiều đổi, trạng thái đơn và «mỗi đơn một dòng duyệt». Dựa vào bài kiểm và bài quét ở dưới.

## Phương án bị loại
- **Chưa trả thì chưa giữ vé, duyệt xong mới giữ (1b):** chủ loại; có thể cho nợ xong mới biết kho hết vé.
- **Chỉ duyệt trong hạn mức còn lại (2b):** chủ loại; đối tác còn hạn mức thì đơn đã tự là Trả sau.
- **Duyệt không trần (2c):** chủ loại; một nhân viên cho nợ bao nhiêu cũng được.
- **Người duyệt phải khác người lập đơn (3b), hoặc hai bước đề nghị rồi duyệt như ADR-0115:** chủ loại; chậm hơn chữ «lập tức» của yêu cầu.
- **Dấu «được mở vé» riêng, không đổi hình thức thanh toán:** hai khái niệm cho cùng một việc cho nợ; nhắc hạn, quá hạn, huỷ đơn còn nợ phải viết lần hai.
- **Giá trị thứ ba cho cột loại Trả sau:** phải dựng lại bảng `orders`.
- **Cấp hạn mức tạm cho đối tác:** hạn mức là quyết định cho mọi đơn về sau, và đơn đã rời nháp vẫn không đổi được hình thức.

## Bài kiểm (đỏ trước, xanh sau)
Đối tác Đ là đại lý chưa có hạn mức. Đơn mẫu 2 người lớn × 500.000 đ = 1.000.000 đ, giá đại lý 450.000 đ ⇒ «Công nợ còn lại» 900.000 đ; kho 3 vé; đơn đã xác nhận, giữ 2/2 vé, chưa thu. Chính sách: bật, trần mỗi đơn 5.000.000 đ, trần mỗi đối tác 10.000.000 đ, trả 72 giờ, ân hạn 24 giờ.
1. Chưa có chính sách, hoặc chính sách đang tắt ⇒ mọi vai nhận 409; phản hồi trang đơn không có cờ cho nút.
2. Bán hàng đang phụ trách bấm duyệt, có lý do ⇒ 200. Đơn thành Trả sau; hạn trả = lúc duyệt + 72 giờ, hết ân hạn = hạn trả + 24 giờ; nợ Trả sau của Đ = 900.000 đ; xem ảnh vé 200 (trước đó 403); có dòng duyệt ghi 900.000 đ, hai mức trần, hai số giờ; có dòng nhật ký.
3. Quyền: Bán hàng không lập, không phụ trách ⇒ 403; Đối tác, Hướng dẫn viên, Thực tập ⇒ 403; Quản lý bán hàng, Kế toán, Quản trị, Toàn quyền ⇒ 200 trên đơn bất kỳ.
4. Bán hàng lập giùm Đ rồi tự duyệt ⇒ 200, cờ tự duyệt bật; người khác duyệt ⇒ cờ tắt.
5. Trần mỗi đơn: đơn có công nợ 5.000.001 đ ⇒ 409; 5.000.000 đ ⇒ qua.
6. Trần mỗi đối tác: Đ đang nợ theo duyệt 9.500.000 đ, duyệt đơn 900.000 đ ⇒ 409; Đ nộp 400.000 đ và Kế toán xác nhận ⇒ duyệt được.
7. Đơn mới giữ 1/2 vé ⇒ 409 câu thiếu vé; vé vào kho, máy cấp bù đủ ⇒ duyệt được. Đơn không có dịch vụ «Có vé» ⇒ duyệt được.
8. Mỗi ca sau nhận 409 với mã riêng: đơn nháp; đơn huỷ; đơn «Khách đã trả đủ»; đơn đã là Trả sau; đơn «Trả lúc check-in»; đơn đã thu đủ; bên đặt chỉ mang loại «Khách lẻ»; bên đặt chờ hậu kiểm; bên đặt có đơn Trả sau quá hạn.
9. Thiếu lý do ⇒ 400.
10. Hai lệnh duyệt cùng lúc cho hai đơn của Đ mà cộng lại vượt trần mỗi đối tác ⇒ đúng một lệnh qua.
11. Bên đặt có hạn mức 20.000.000 đ, trả 48 giờ, ân hạn 12 giờ ⇒ hạn trả theo 48 và 12, không theo 72 và 24; sau duyệt, hạn mức khả dụng giảm 900.000 đ.
12. Sau duyệt: thêm 1 khách còn trong trần ⇒ qua; vượt trần ⇒ 409. Toàn quyền đặt chính sách mới ⇒ hai mốc hạn của đơn đã duyệt không đổi.
13. Lưới cơ sở dữ liệu: câu đổi thẳng Thanh toán ngay → Trả sau khi chưa có dòng duyệt ⇒ bị huỷ; Trả sau → Thanh toán ngay ⇒ bị huỷ; sửa hoặc xoá dòng duyệt ⇒ bị huỷ; dòng duyệt thứ hai của cùng đơn ⇒ lỗi.
14. Chính sách: Quản trị đặt ⇒ 403; Toàn quyền đặt ⇒ 200, thêm dòng mới, dòng cũ nguyên; trần mỗi đơn lớn hơn trần mỗi đối tác ⇒ 400.
15. Bài quét: ngoài lệnh duyệt, không nơi nào trong mã ghi `payment_term` của đơn đã rời nháp ⇒ đỏ nếu có. Thêm dòng vào `docs/SO-HANG-RAO.md` sau khi quan sát chặn thật.

## Hệ quả chủ cần biết
- Bán hàng, Quản lý bán hàng và Kế toán lần đầu có quyền cho nợ. Trần mỗi đối tác chỉ chặn nợ của **từng** đối tác; tổng nợ theo duyệt của cả công ty không có trần riêng (ví dụ trần 10.000.000 đ và 100 đối tác cùng được duyệt là tới 1 tỷ đồng).
- Đơn đã duyệt không quay lại Thanh toán ngay.
- Đơn chưa trả, chưa duyệt vẫn chiếm vé trong kho như hôm nay (hệ quả của 1a). Chưa có giữ chỗ có thời hạn.
- Đối tác có đơn Trả sau quá hạn thì không ai duyệt thêm được cho đối tác đó, cho tới khi đơn quá hạn được trả hoặc được nới hạn.
- Khách lẻ không được duyệt trả sau.
- Đối tác có hạn mức: nợ theo duyệt làm giảm hạn mức khả dụng.
- Tự duyệt chỉ được đánh dấu, chưa có danh sách «cần người thứ hai soát» cho các lần duyệt. Xem các lần duyệt qua nhật ký và danh sách đang nợ.
- Không có tin báo cho đối tác khi đơn được duyệt; đối tác thấy đơn đổi thành «Trả sau» khi mở đơn.
- Phát hành cần áp một thay đổi dữ liệu (chủ tự chạy). Bảng dòng duyệt là bảng con mới của đơn: kế hoạch thi công phải đưa nó vào các lệnh xoá đơn (Thùng rác, xoá đơn thử) và bộ kiểm dữ liệu.

## Hoàn tác
Dừng ngay, không cần phát hành: Toàn quyền đặt một dòng chính sách «tắt». Gỡ hẳn: gỡ nút, route và ba ô quyền rồi phát hành lại; trigger đã dựng lại có thể giữ nguyên (không còn lệnh nào tạo dòng duyệt thì ngoại lệ không bao giờ mở). Đơn đã duyệt vẫn là đơn Trả sau; hai bảng mới ở lại.

## Trang ghép (`CLAUDE.md` §9) — lượt duyệt gồm ADR-0272 (Đ2) và ADR-0273 (Đ1, Đ2)
(1) **Bảng:** `orders` — `payment_term` nay đổi được một chiều sau nháp, ba cột hạn trả được chụp lúc duyệt (trước đây chỉ lúc xác nhận); bảng dòng duyệt mới của `orders`; bảng chính sách mới của `billing`; view `v_ord_don_tra_sau` thêm một cột; `audit_log` nhận hai hành động mới (duyệt, đặt chính sách). ADR-0272 Đ2 không thêm, không đổi bảng nào.
(2) **Quyền:** ba ô mới (`credit.order.approve`, `credit.approval_policy.write`, `credit.approval_policy.view`); không ô cũ nào đổi. ADR-0272 Đ2 không đổi ô nào.
(3) **Cổng:** lệnh duyệt ở `orders` hỏi cổng của `billing` (trần, quá hạn, hậu kiểm) và kho vé (đủ vé); cổng mở vé không đổi một chữ, chỉ nhận thêm đơn Trả sau mới. ADR-0272 Đ2 đổi một nhánh của `tienDonVe` (tiền bên đặt đang cầm không tính cho vé). **Hai ADR đi thành cặp:** ADR-0272 Đ2 đóng đường tắt «bên đặt nhận», ADR-0273 mở đường duyệt chính thức. Nên vào cùng một bản phát hành; chỉ làm ADR-0272 Đ2 thì văn phòng mất cách mở vé cho đối tác quen chưa kịp nộp tiền. Thứ tự thi công: migration và bảng chính sách (Đ2) → cổng duyệt của `billing` → hai hàm tiêm → lệnh duyệt ở `orders` (Đ1) → giao diện → ADR-0272 Đ2 → người kiểm độc lập.

## Câu duyệt mẫu
«Duyệt ADR-0273 (Đ1, Đ2).»
