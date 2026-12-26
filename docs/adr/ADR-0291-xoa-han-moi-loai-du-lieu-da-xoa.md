# ADR-0291 — «Xoá hẳn» cho mọi loại trong «Dữ liệu đã xoá»

- **Trạng thái:** **accepted 2026-12-26**, theo chuỗi lời chủ ghi dưới đây. Lời cuối, nguyên văn: **«duyệt và bỏ mốc chờ, cần lên ngay»**, trả lời câu «Bạn có duyệt câu chữ sửa hai câu này trong luật gốc, và cho áp dụng ngay không chờ 7 ngày, không?». Đ4 theo hướng **B** (xoá hẳn được cả hồ sơ người từng thao tác, đủ bốn giới hạn của Hiến chương 4.5 mới). Luật gốc `v5.0.0` đã nhập `main` và gắn tag cùng ngày (4dfa586).
  - **Hai rủi ro**, chủ nhận 26/12/2026, nguyên văn: «chấp nhận», trả lời câu «Bạn có nhận hai rủi ro trên cho lần phát hành «Xoá hẳn» 15 loại này không?»: (1) bản sao bộ luật trong dự án vẫn là bản cũ, còn ghi cấm xoá hẳn, cập nhật sau; (2) ảnh giấy tờ, biên lai đã xoá hẳn không lấy lại được vì kho ảnh chưa sao lưu (HC-5.19).
  - **HC-4.2**, chủ cho phép 26/12/2026, nguyên văn: «có», trả lời câu «Bạn có cho phép một người (Toàn quyền hoặc Quản trị) tự xoá hẳn đối tác và chuyến xe có tiền, không cần người thứ hai duyệt, giống như đơn hàng không?».
  - **Còn lại trước khi phát hành:** người kiểm độc lập, lượt thử trên bản sao dữ liệu thật, lệnh của chủ.
- **Lời yêu cầu ban đầu** cùng ngày, nguyên văn: «tiếp tục tương tự xoá với những bản ghi khác : dịch vụ, đối tác,mức hoa hồng... tóm lại những gì là dữ liệu: đã nhập vào được thì đều cho phép xoá».
- **Lời chủ sau khi đọc bản đề xuất** (26/12/2026, nguyên văn): «làm chung 1 đợt phát hành». Người chép hiểu là lệnh bắt đầu xây, gộp ba đợt ở Đ2 thành **một lần phát hành**; làm theo Đ4 cách A vì đó là cách duy nhất luật gốc hiện cho. Chủ **chưa nói rõ** hai điều: chọn A hay B, và nhận việc phát hành khi bộ luật trong dự án chưa cập nhật cùng hai lỗ đang hở. Xây trên nhánh thì đi tiếp; **không phát hành** khi chủ chưa xác nhận.
- **Lời chủ tiếp theo** (26/12/2026), khi được hỏi có đồng ý cách A (không xoá hẳn tài khoản và người từng thao tác) và nhận hai rủi ro (luật dự án chưa cập nhật, kho ảnh chưa sao lưu) không, nguyên văn: «không, xoá ở đây tức là giống như đơn hàng : xoá khỏi giao diện đồng thời có bước xoá hẳn khỏi thùng rác, áp dụng với cả 15 loại dữ liệu». Nghĩa là: cả 15 loại đi **hai bước** («Xoá» đưa vào «Dữ liệu đã xoá», rồi «Xoá hẳn»). Chủ **không nhận cách A**; chưa nói tới sửa luật gốc và chưa nhận hai rủi ro. Mã trên nhánh vẫn từ chối hồ sơ của người có tài khoản vì luật gốc hiện cấm; chỗ từ chối nằm ở một dòng duy nhất (`scripts/xoa-han/khai.mjs`, loại `ho_so`, câu `tai_khoan`) để gỡ được khi luật cho.
- **Lời chủ về luật gốc** (26/12/2026), nguyên văn: «sửa luật gốc để đảm bảo thực thi kế hoạch được». Chủ quyết sửa luật gốc để xoá hẳn được cả hồ sơ người từng thao tác; **câu chữ còn chờ chủ duyệt** (`docs/superpowers/specs/2026-12-26-de-xuat-sua-luat-xoa-han-nguoi.md`). Mã của phần này xây trước, nằm sau một hằng số mặc định **đóng**; chỉ mở khi chủ đã duyệt câu chữ.
- **Loại:** việc lớn (dữ liệu, quyền, có chạm tiền ở hồ sơ đối tác và chuyến xe). **Cửa:** quyền là hai chiều; **mỗi lần xoá là một chiều**.
- **Số:** 0291 (26/12/2026: 0289 và 0290 đã có ở nhánh khác). **Số quyết định chạm quyền/dữ liệu trong lượt duyệt: 1.**
- **Quan hệ:** mở rộng lệnh «Xoá hẳn» của [ADR-0288](ADR-0288-xoa-han-don-tu-du-lieu-da-xoa-ke-ca-don-co-tien.md) từ đơn sang loại khác; **thay** phần còn gác của ADR-0239. Vẫn là **một** lệnh có tên (Hiến pháp N5 chỉ cho mỗi dự án một lệnh).
- **Luật:** kho luật gốc `v4.0.0` (N5 sáu điều kiện; Hiến chương 5.5, 4.5) đã đủ cho ADR này, **không cần sửa thêm luật**, trừ khi chủ chọn B ở Đ4. Bản sao luật trong dự án còn v2.3.0 và vẫn ghi cấm: cùng chỗ lệch có tên như ADR-0288, cần chủ nhận cho cả ADR này.
- **Xây trên lỗ đang hở:** HC-5.19 (kho tệp chưa sao lưu), HC-4.2 (xoá bút toán chỉ một người bấm).
- **Kernel 18:** dòng 4, 5, 8, 12, 13.

## Đ1 — Ai

Như đơn: **Toàn quyền** và **Quản trị**, nhập lại PIN, ghi lý do. Quản trị vì vậy thấy thêm các khối khác của «Dữ liệu đã xoá» (hôm nay chỉ thấy khối «Đơn hàng»); «Khôi phục» vẫn chỉ Toàn quyền. Trợ lý AI và tác vụ tự động không gọi được.

## Đ2 — Loại nào

Mọi loại đang có trong «Dữ liệu đã xoá», trừ tài khoản (Đ4). Hôm nay trang có 17 loại; đơn đã xong, còn 15 loại, làm chung một lần phát hành (lời chủ), thi công theo ba nhóm:

| Đợt | Loại | Vì sao đứng ở đây |
|---|---|---|
| 1 | dịch vụ, nhóm dịch vụ, đặc điểm dịch vụ, mức hoa hồng, cấp độ đại lý, vai trò | chủ nêu tên; không mang tiền |
| 2 | hồ sơ khách và đối tác, giấy tờ hồ sơ, phiếu đăng ký | chủ nêu tên; có dữ liệu cá nhân, ảnh giấy tờ, tiền nộp |
| 3 | xe, giấy tờ xe, địa điểm, khu vực, điểm đến, chuyến xe | chuyến xe có tiền thuê xe |

**Dữ liệu chưa có nút «Xoá» nào** (ví dụ khoản thu lẻ, bảng giá, hạn mức, vé hỗ trợ) không thuộc ADR này. Phần lớn đi theo đơn hay hồ sơ chứa nó. Đợt 1 kèm một bảng kê các loại đó để chủ chọn loại nào cần thêm nút.

## Đ3 — Khi nào máy từ chối

Luật chỉ cho xoá bản ghi **không còn dữ liệu nào đang dùng trỏ tới**. Máy từ chối và nói rõ vướng gì:

- **Dịch vụ:** còn đơn (kể cả đã hoàn thành) dùng nó.
- **Mức hoa hồng, cấp, vai trò, nhóm, đặc điểm:** còn đơn chụp nó, còn hồ sơ hay cấu hình khác đang mang nó.
- **Đối tác, khách:** còn đứng tên một đơn, một lần thu, một món nợ, một chuyến, hoặc còn thành viên.
- **Xe, địa điểm, chuyến:** còn chuyến, đơn, lượt đón dùng nó.

Bản ghi đang nằm trong «Dữ liệu đã xoá» **vẫn tính là còn dùng**, vì còn khôi phục được. Xoá hẳn nó trước, hoặc chọn cùng lượt trong một loại. Đơn đã xoá hẳn thì không tính.

Ví dụ: đối tác A có đơn X đã xoá hẳn và đơn Y đã hoàn thành. Xoá hẳn A bị từ chối: «Còn 1 đơn đang đứng tên đối tác này». Đối tác B chỉ có đơn đã xoá hẳn thì xoá hẳn được.

## Đ4 — Con người (**câu cần chủ chọn**)

Hiến chương 4.5, 5.5 cấm lệnh này xoá người **đã từng làm việc hay từng thao tác**. Nhật ký chỉ ghi mã người làm; mất tên người thì nhật ký không trả lời được «ai làm».

- **A (khuyến nghị):** giữ luật. Không xoá hẳn: tài khoản, hồ sơ nhân viên, và hồ sơ **cá nhân** của đối tác đã từng đăng nhập thao tác. Chúng ở lại «Dữ liệu đã xoá», không ai khác thấy. **Tổ chức** đối tác, khách, và cá nhân chưa từng thao tác thì xoá hẳn được.
- **B:** sửa luật gốc lần nữa để xoá được cả nhóm này. Nhật ký cũ của họ chỉ còn hiện «Người dùng đã xoá».

## Đ5 — Mất gì, giữ gì

- **Mất:** nội dung bản ghi và mọi dòng thuộc riêng nó (ví dụ đối tác: liên hệ, vai trò, giấy tờ, tài khoản ngân hàng, mức hoa hồng riêng, hạn mức, khoản nộp chỉ của nó); ảnh giấy tờ được gỡ khỏi kho tệp, lỗi thì có hàng chờ gỡ lại. Danh sách khai sẵn theo module chủ, không `CASCADE`.
- **Giữ:** nhật ký; một dòng sổ xoá (loại, mã, ai, lúc nào, lý do, số dòng theo bảng); dòng gốc rỗng chỉ còn mã, dấu và thời điểm. Không màn hình nào hiện dòng này.
- **Mã không cấp lại:** mã dịch vụ đã xoá hẳn không dùng lại được. Biển số xe, số điện thoại, mã số thuế là nội dung nên bị xoá rỗng và nhập lại được cho bản ghi mới.
- **Có tiền riêng** (khoản nộp của đối tác, tiền thuê xe của chuyến): như đơn, phải tích ô xác nhận chứng từ đã lưu ngoài; mã giao dịch ngân hàng không dùng lại được phần đã mất. **Hợp đồng và hồ sơ thuế** còn hạn lưu: từ chối.

## Đ6 — Cách làm

Dùng lại khung của ADR-0288: vé xoá trong cùng lô (thêm loại bản ghi), sổ xoá, PIN, trần 5 bản ghi mỗi lệnh và 50 mỗi lượt chọn, hộp xác nhận, lệnh thử trên bản sao dữ liệu thật. Mỗi module tự khai câu xoá của mình. Mọi trigger chặn xoá, chặn sửa liên quan nhường đúng vé, kể cả trigger của bảng gốc.

## Đối chiếu

- **Oracle:** theo hiểu biết của người soạn (chưa đối chiếu tài liệu), dữ liệu chủ chỉ được dọn khi không còn giao dịch tham chiếu; ADR này theo đúng hướng đó ở Đ3.
- **MWG:** T3 chặn bằng thiết kế: cơ sở dữ liệu từ chối, không dựa vào người bấm nhớ. T4 từng bước nhỏ: ba đợt.
- **Chọn:** một khung chung, thêm từng loại; không viết lại phần đơn đã chạy.

## Xong khi (mỗi đợt)

1. Toàn quyền và Quản trị xoá hẳn được một hoặc nhiều bản ghi của loại đó; vai khác bị từ chối, kể cả người có «Quyền xoá».
2. Hai đối tác ở ví dụ Đ3: A bị từ chối đúng câu, B xoá được.
3. Mức hoa hồng một đơn đã chụp: bị từ chối; hoa hồng của đơn đó không đổi một đồng.
4. Sau khi xoá: bản ghi không còn ở màn hình nào trừ Nhật ký; mọi bảng không còn dòng riêng của nó; sổ xoá đúng một dòng; nhật ký cũ nguyên.
5. Tạo dịch vụ mới với mã của dịch vụ đã xoá hẳn: bị từ chối, câu báo rõ.
6. `DELETE` không có vé bị cơ sở dữ liệu từ chối (quan sát chặn thật, ghi sổ hàng rào). Bảng mới trỏ tới một loại mà chưa khai cách xử lý thì `npm test` đỏ.
7. Lượt thử trên bản sao dữ liệu thật và `audit-invariants` đạt, không sinh cảnh báo giả (lỗi đã gặp ở 3.121: `R-VH-XOA-8`).

## Hệ quả chủ cần biết

- **Không khôi phục riêng từng bản ghi được.**
- **Thứ tự dọn:** đơn trước, rồi đối tác, rồi dịch vụ và cấu hình.
- Dịch vụ, đối tác của đơn đang giữ thì ở lại chừng nào đơn đó còn.
- Quản trị xoá hẳn được cả hồ sơ đối tác, nên tài khoản Quản trị bị lộ gây hại lớn hơn.

## Trang ghép

- **Bảng dùng chung:** `ord_purge_ticket` và `ord_purge_log` hiện thuộc `orders` và chỉ nhận mã đơn. Kế hoạch chọn mở rộng hay lập bảng chung; sổ xoá cũ không được sửa.
- **ADR-0289, 0290** (nhánh khác, chưa gộp): chạm trang đơn của đối tác và phiếu công nợ; kế hoạch đợt 2 rà lại.
- **Đơn đã xoá hẳn** mang điểm đến gán lại (`orders.destination_code`, mã đầu danh sách): đợt 3 không được để dòng rỗng đó chặn việc xoá hẳn điểm đến.

## Điều người soạn tự chọn (chủ bác được)

Chia ba đợt; Quản trị thấy mọi khối; bản ghi trong «Dữ liệu đã xoá» vẫn tính là còn dùng; đơn đã hoàn thành cũng giữ dịch vụ; loại chưa có nút «Xoá» để sau.

## Làm rõ khi thi công (26/12/2026, sau người kiểm độc lập)

Mã chặt hơn thân bài ở các điểm sau; chỗ nào khác nhau thì đọc theo mục này.

1. **Tiền của đối tác (Đ5):** hồ sơ còn bất kỳ lần thu, khoản nộp, món nợ hay điều chỉnh nào thì bị **từ chối**, không xoá theo. Khoản nộp luôn gắn với đơn, nên mất khi xoá hẳn đơn. Vì vậy lệnh này không ghi `bil_purged_bank_txn`. Chỉ chuyến xe có tiền riêng (tiền thuê xe) và phải xác nhận chứng từ.
2. **Hợp đồng, hồ sơ thuế (Đ5):** máy **không có** phép từ chối riêng. Đã rà lược đồ: Nền tảng không giữ tệp hợp đồng hay hồ sơ thuế; giấy tờ chỉ gồm căn cước, bằng lái, khám sức khoẻ, tập huấn, đăng ký kinh doanh, giấy phép ngành và giấy tờ xe. Thêm loại giấy tờ hợp đồng hay thuế thì phải thêm phép từ chối trước.
3. **Vai đã đóng (Hiến chương 4.5 (a)):** còn vai hồ sơ hay quyền tài khoản đang mở thì từ chối, lô không tự đóng. **Hôm nay không có lệnh nào đóng hết vai của một người:** màn Quản lý tài khoản đòi ít nhất một vai và một quyền, và hồ sơ đã «Xoá» thì cơ sở dữ liệu chặn sửa vai. Hệ quả: chưa xoá hẳn được hồ sơ người có tài khoản. Đường ngắn nhất: thêm một lệnh riêng «đóng mọi vai và quyền» cho tài khoản đã ngưng, có nhật ký, chạy trước hoặc trong «Xoá».
4. **Lịch sử của bản ghi còn sống:** cấp từng gán cho vai hay đối tác, đặc điểm từng gắn vào dịch vụ hay nhóm thì từ chối, kể cả lần đã kết thúc. Vẫn xoá theo, có lý do: quan hệ và điều khoản nhà cung cấp giữa hai bên (dòng chung; giữ thì hai bên chặn nhau mãi), mức hoa hồng, giá và luật bán chỉ nói về đúng dịch vụ hay nhóm bị xoá (không còn nghĩa khi mục đó mất), lịch sử gán cấp của chính vai bị xoá.
5. **Ảnh dịch vụ** ở lại kho (ADR-0201 Đ3 mục 2).

## Câu duyệt mẫu

«Duyệt ADR-0291, chọn A; phát hành khi bộ luật trong dự án chưa cập nhật; cho phép xây trên HC-5.19 và HC-4.2.»
