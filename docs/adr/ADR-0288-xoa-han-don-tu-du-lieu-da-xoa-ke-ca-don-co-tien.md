# ADR-0288 — «Xoá hẳn» đơn từ «Dữ liệu đã xoá», kể cả đơn có tiền

- **Trạng thái:** **accepted 2026-12-26** — chủ dự án gõ trong khung trò chuyện, nguyên văn: **«thay đổi ngay và áp dụng trên luật gốc mà không cần chờ 7 ngày, duyệt quyết định»**, trả lời câu duyệt mẫu ở cuối tệp. Người chép hiểu lời này gồm cả phần cho phép xây trên HC-5.19 và HC-4.2 của câu mẫu; chủ nói khác thì sửa lại. Chủ bỏ mốc 7 ngày của Hiến pháp 9.2 cho riêng lần sửa luật này, sau khi đã được báo về mốc; không phải trường hợp khẩn cấp. **Chỉ có hiệu lực thi công khi `playbook/` đã nâng ghim** (Đ7 bước 3). Lời yêu cầu ban đầu cùng ngày, nguyên văn:
  - «trong phần Dữ liệu đã xoá, cho phép Toàn quyền hoặc Quản trị  xoá từng đơn hoặc xoá tất cả đơn được chọn. Đây là 1 quyết định mới, toàn quyền là tôi»;
  - sau khi được báo một lần rằng xoá hẳn đang bị Hiến pháp chặn (P18): «1- xoá ở thùng rác là xoá hẳn mọi dấu vết (ngoại trừ nhật ký) , xoá luôn tiền liên quan đến hệ thống, coi như nó chưa từng tồn tại, cần sửa hiến pháp thì sửa , 2- Mọi đơn kể cả đơn có tiền».
- **Loại:** việc lớn (dữ liệu, quyền, tiền, luật). **Cửa:** quyền là hai chiều; **mỗi lần xoá là một chiều**.
- **Số:** 0288 (26/12/2026: số lớn nhất ở mọi nhánh trên máy là 0287). **Số quyết định chạm quyền/dữ liệu trong lượt duyệt: 1.**
- **Quan hệ với quyết định cũ:**
  - **Thay** [ADR-0239](ADR-0239-toan-quyen-xoa-vinh-vien-tu-cho-cho.md) (proposed, tạm gác 8/12) cho phần **đơn hàng**. Dùng lại: vé xoá trong cùng lô, giữ dòng gốc rỗng, sổ xoá, mã không cấp lại. Đổi: thêm Quản trị; xoá cả tiền (trái lựa chọn (a) của chủ ngày 1/12, lời mới thắng); xoá nhiều đơn một lần. Loại bản ghi khác của ADR-0239 vẫn gác.
  - **Sửa** ADR-0238 ở một điểm: Quản trị cũng thấy khối «Đơn hàng» của «Dữ liệu đã xoá» (trước đây chỉ Toàn quyền thấy). Phần còn lại giữ nguyên; «Khôi phục» vẫn chỉ Toàn quyền.
  - Không mở lại ADR-0245 (tệp xoá một lần, đã hết hiệu lực).
- **Xây trên lỗ đang hở:** **HC-5.19** (`docs/quyen-hoan.json`). Phần cơ sở dữ liệu đã diễn tập khôi phục đạt 3/12; sáu kho tệp chưa sao lưu, nên **ảnh đã xoá hẳn thì không có đường lấy lại**. **HC-4.2** (bút toán điều chỉnh chưa có người duyệt riêng): lệnh này xoá cả bút toán điều chỉnh mà chỉ cần một người bấm, nên chạm lỗ này. Chủ cho phép thì ghi khoá `xay_tren_cho_phep_adr_0288` ở cả hai mục.
- **Luật bị chạm:** Hiến pháp N5, 5.8; Hiến chương hệ thống 4.2, 4.2a, 5.5, 5.14. Kho luật gốc đã cho «xoá vĩnh viễn có tên» từ 11/12 (Hiến pháp v5.0.0, Hiến chương v3.0.0), nhưng (i) chỉ vai cao nhất được chạy và (ii) không được chạm sổ, chứng từ. Lời chủ vượt cả hai, nên phải sửa thêm: `docs/superpowers/specs/2026-12-26-de-xuat-sua-luat-xoa-han-co-tien.md`.
- **Kernel 18:** dòng 4 (quyền), 5 (vòng đời), 8 (ranh giới giao dịch), 12 (nhật ký), 13 (sổ tiền). Sửa tờ khai cùng lần lưu khi thi công.

## Đ1 — Ai, đơn nào

- **Toàn quyền** và **Quản trị** (`ADMIN`), qua một ô quyền mới (gợi ý `order.purge`). Mọi quyền khác bị từ chối, kể cả người có «Quyền xoá» (`DATA_TRASH`). Trợ lý AI và tác vụ tự động không gọi được.
- **Mọi đơn đang nằm trong «Dữ liệu đã xoá»**, có tiền hay không, tháng đã khoá sổ hay chưa. Đơn chưa «Xoá» lần đầu thì không có nút.
- Quản trị mở được trang «Dữ liệu đã xoá» nhưng **chỉ thấy khối «Đơn hàng»**, không có nút «Khôi phục» (người soạn chọn; chủ chỉ nói quyền xoá).

## Đ2 — Màn hình

- Mỗi đơn có ô chọn và nút **«Xoá hẳn»**; đầu khối có «Chọn tất cả» (theo danh sách đang lọc) và «Xoá hẳn đơn đã chọn (n)». Chữ «Xoá hẳn» theo `docs/BANG-THAM-CHIEU.md` (xoá thật luôn mang chữ «hẳn»).
- Hộp xác nhận ghi: số đơn, mã từng đơn, **bao nhiêu đơn có tiền và tổng tiền đã thu sẽ biến mất**, câu «Không khôi phục được», ô lý do bắt buộc, ô nhập lại **mã PIN** của người bấm (luật đòi xác nhận lại danh tính; Nền tảng chưa có cơ chế này, phải xây).
- Có đơn có tiền thì phải tích thêm một ô: «Các đơn này không còn chứng từ phải lưu theo pháp luật, hoặc chứng từ đã được lưu ngoài Nền tảng». Đây là điều kiện (5) mới của đề xuất sửa luật.
- Mỗi đơn một lô ghi riêng, tất cả hoặc không; riêng các đơn dính tiền với nhau (Đ5) đi chung một lô. Đơn nào không xoá được thì ở lại danh sách, báo rõ lý do; các đơn khác vẫn xoá.

## Đ3 — Xoá những gì

Trong một lô, theo danh sách bảng khai sẵn của từng module chủ, không `CASCADE`:

1. **Đơn:** dịch vụ, dòng tiền, điều chỉnh, hành khách, lượt đưa đón, điều khoản đã chụp, yêu cầu xác nhận, lý do huỷ, người phụ trách, lời mời.
2. **Tiền:** lần thu, phiếu sổ, dòng công nợ, bút toán, duyệt cọc, hoàn tiền, đối chiếu và mã giao dịch ngân hàng, khoản đại lý nộp, phân định trách nhiệm, yêu cầu điều chỉnh, tin nhắc, dòng ảnh biên lai.
3. **Chuyến xe:** suất của khách thuộc đơn trên chuyến đã chạy, dòng danh sách khách trỏ tới suất đó, và địa chỉ đón chỉ của khách đó ở điểm dừng (kế hoạch rà từng bảng). **Chuyến và tiền thuê xe của chuyến giữ nguyên**, vì chuyến có thể chở khách đơn khác.
4. **Vé:** lần cấp, đường dẫn khách, lượt quét. Vé đã cấp thành «đã huỷ», không về kho (như ADR-0245), để khách cũ không dùng lại được.
5. **Tệp ảnh** (bàn giao, biên lai, khoản nộp): gỡ khỏi kho tệp sau khi lô thành công; lỗi thì có trạng thái chờ để gỡ lại.
6. Vé hỗ trợ (Góp ý / Báo lỗi) giữ lại, bỏ liên kết và mã đơn. Thông báo nhắc tới đơn: xoá (danh sách bảng do kế hoạch đếm).

Đếm lược đồ 26/12 (dựng 0001–0242 trong bộ nhớ): 28 khoá ngoại từ 27 bảng trỏ thẳng tới `orders`; 33 bảng tới được đơn qua khoá ngoại, gồm `audit_log`. Ngoài ra có bảng trỏ bằng mã, không khoá ngoại (`vc_trip_allocation`, `vdt_allocation`, `vdt_scan`, `abg_photo`, `bil_credit_reminder`, `fbk_ticket`…), nên kế hoạch phải đếm bằng máy và có bài kiểm: bảng mới trỏ tới đơn mà chưa khai cách xoá thì `npm test` đỏ.

## Đ4 — Giữ lại những gì

- **Nhật ký** (`audit_log`): nguyên vẹn, đúng lời chủ. Nhật ký cũ của đơn có thể còn tên khách.
- **Dòng gốc của đơn** chỉ còn mã đơn, dấu đã xoá hẳn và thời điểm; mọi nội dung khác rỗng. Cột bắt buộc có giá trị (như người lập, tên khách) nhận một giá trị giữ chỗ không mang thông tin; kế hoạch liệt kê từng cột. Luật buộc giữ dòng này và sổ xoá, không phải lựa chọn. Lý do: nhật ký trỏ tới đơn bằng khoá liên kết, và mã đơn đã gửi khách không được cấp lại cho đơn khác. **Không màn hình nào hiện dòng này**, trừ Nhật ký.
- **Sổ xoá** (bảng mới, chỉ thêm, là một phần của nhật ký): ai, lúc nào, lý do, mã đơn, ai đã «Xoá» lần đầu, có tiền hay không, có chạm tháng đã khoá hay không, số dòng đã xoá theo bảng, lời xác nhận về chứng từ, **mã giao dịch ngân hàng của các khoản đã xoá** (để chặn dùng lại, Đ5). Không ghi tên khách, không ghi số tiền. Chỉ Toàn quyền đọc.
- Hồ sơ khách, đại lý, đối tác; vé đã huỷ; chuyến xe; đơn khác.

## Đ5 — Tiền sau khi xoá

- Mọi con số (công nợ đối tác, doanh thu, hoa hồng, báo cáo) tính lại như đơn chưa từng có, **kể cả tháng đã khoá sổ và báo cáo đã in**.
- Ví dụ: đối tác A nợ 5.000.000 đ gồm đơn X 2.000.000 đ và đơn Y 3.000.000 đ. Xoá hẳn đơn X thì A còn nợ 3.000.000 đ. Nếu đơn X đã thu 500.000 đ thì tổng đã thu của tháng đó giảm 500.000 đ.
- **Tiền thật không đổi.** Tiền đã vào ngân hàng hay quỹ vẫn ở đó; Nền tảng chỉ thôi biết về nó.
- **Đơn dính tiền với đơn khác** (cọc hoặc lần thu chuyển từ đơn này sang đơn kia): bị từ chối, nêu mã đơn kia. Chọn xoá cả hai thì được, trong cùng một lô. Lý do: xoá một đầu sẽ làm sai số tiền của đơn còn lại, có thể là đơn thật.
- **Một lần chuyển khoản trả cho nhiều đơn:** ví dụ khách chuyển 5.000.000 đ, chia đơn X 2.000.000 đ và đơn Y 3.000.000 đ. Xoá hẳn đơn X thì đơn Y vẫn 3.000.000 đ, và phần 2.000.000 đ **không gắn lại được** cho đơn khác. Mã giao dịch đã nằm trong sổ xoá thì không nhận thêm khoản thu nào. Không chặn thì cùng một số tiền bị tính hai lần.

## Đ6 — Chặn mọi đường khác

- Trigger chặn xoá và chặn sửa chỉ nhường khi có **vé xoá** ghi trong cùng lô, đúng mã đơn, huỷ ở cuối lô. Xoá bằng đường khác vẫn bị cơ sở dữ liệu từ chối. Nhật ký và sổ xoá không nhường, kể cả khi có vé.
- Đơn được «Khôi phục» giữa lúc xem và lúc bấm thì từ chối.
- `audit-invariants` phải đạt sau khi xoá.

## Đ7 — Thứ tự

1. Chủ **duyệt tạm** ADR này và đề xuất sửa luật. Duyệt tạm chỉ có hiệu lực khi bước 2 và 3 xong; chủ rút phần sửa luật thì ADR này bỏ.
2. Sửa luật ở kho luật gốc: chủ phê chuẩn 26/12, không chờ 7 ngày; chữ mới nằm ở nhánh `xoa-han-co-tien` của kho đó (Hiến pháp v6.0.0, Hiến chương v4.0.0). Còn lại: chủ nhập `main`, gắn tag `v4.0.0`.
3. Nâng ghim `playbook/` của dự án lên tag đó. **Đây là một việc lớn riêng, lâu hơn 7 ngày chờ.** Dự án còn ghim v2.3.0; điều kiện của lần nâng ghim (gồm bản Development, `wrangler.dev.jsonc` hiện còn mã toàn số 0) theo `docs/superpowers/specs/2026-10-05-doi-chieu-bo-luat-v2.md`.
4. Kế hoạch, thi công, người kiểm độc lập. Thử trên bản sao dữ liệu trước.
5. Phát hành. Sao lưu ngay trước lần xoá hẳn đầu tiên.

## Đối chiếu

- **Oracle:** theo hiểu biết của người soạn (chưa đối chiếu tài liệu), giao dịch đã ghi sổ không xoá mà ghi đảo; dọn dữ liệu cũ bằng chương trình có tên, có vết. ADR này lệch ở chỗ xoá cả dòng sổ, theo lời chủ; giữ phần «có tên, có vết».
- **MWG:** T3 chặn bằng thiết kế: vé xoá, nhập lại PIN, hai bước. T2 một sự thật: xoá trọn ở mọi bảng, không để số lẻ ở báo cáo.
- **Chọn:** theo lời chủ; bù bằng dòng gốc rỗng, sổ xoá, và từ chối đơn dính tiền với đơn khác. Quy mô nhỏ: thêm một ô quyền, một bảng, không dịch vụ mới.

## Hệ quả chủ cần biết

- **Không có đường quay lại cho từng đơn.** Khôi phục cơ sở dữ liệu là đưa cả hệ thống về lúc trước, mất dữ liệu mới sau đó.
- **Đơn thật có thu tiền:** pháp luật kế toán buộc lưu chứng từ nhiều năm (thời hạn cụ thể: hỏi kế toán, người soạn chưa kiểm). Nền tảng không biết đơn nào thuộc diện này, chỉ hỏi người bấm.
- Quản trị xoá hẳn được cả đơn có tiền, nên một tài khoản Quản trị bị lộ có thể xoá mọi đơn đang ở «Dữ liệu đã xoá». Đơn đang mở phải qua nút «Xoá» trước. Quản trị còn tự cấp được vai Quản trị cho người khác, nên số người xoá hẳn được không cố định.
- «Mọi dấu vết» chỉ trong Nền tảng: ảnh, PDF đã xuất, tin đã gửi khách và bản sao lưu cũ vẫn còn.

## Xong khi

1. Toàn quyền và Quản trị xoá hẳn được một đơn và nhiều đơn đã chọn; mọi vai còn lại đều bị từ chối, kể cả Kế toán, Quản lý bán hàng có kèm «Quyền xoá».
2. Ví dụ ở Đ5 ra đúng 3.000.000 đ và tổng đã thu giảm đúng 500.000 đ.
3. Sau khi xoá: tìm mã đơn ở mọi màn hình trừ Nhật ký không thấy; mọi bảng ở Đ3 không còn dòng của đơn; nhật ký cũ còn nguyên; sổ xoá có đúng một dòng.
4. Xoá hẳn đơn có mã lớn nhất trong ngày rồi lập đơn mới: không trùng mã cũ.
5. Đơn có cọc chuyển sang đơn khác: bị từ chối, nêu mã đơn kia; chọn cả hai thì xoá được. Ví dụ chuyển khoản 5.000.000 đ ở Đ5: gắn lại mã giao dịch cho đơn thứ ba bị từ chối.
6. Sai PIN, thiếu lý do, hoặc thiếu ô xác nhận chứng từ khi có tiền: từ chối, không dòng nào mất.
7. `DELETE` không có vé xoá bị cơ sở dữ liệu từ chối (quan sát chặn thật, ghi `docs/SO-HANG-RAO.md`).
8. Chuyến đã chạy có khách của hai đơn: xoá một đơn, khách và tiền của đơn kia không đổi.
9. `audit-invariants` đạt.

## Điều người soạn tự chọn (chủ bác được)

Ô xác nhận về chứng từ khi đơn có tiền; lý do bắt buộc; giữ vé hỗ trợ (nội dung tin có thể còn tên khách hay mã đơn do người gửi tự gõ); giữ mã giao dịch ngân hàng trong sổ xoá; nhập lại bằng PIN (luật chỉ đòi xác nhận lại danh tính); Quản trị không có «Khôi phục» và chỉ thấy khối đơn; từ chối đơn dính tiền với đơn khác; vé đã cấp thành huỷ; giữ chuyến xe và tiền thuê xe; sổ xoá không ghi số tiền.

## Trang ghép

- **Bảng dùng chung nhận dữ liệu mới:** `orders` nhận trạng thái cuối «đã xoá hẳn»; mọi đường đọc `orders` phải bỏ dòng này, nối tiếp bộ quét của ADR-0238.
- **Ghép với ADR-0283 đến 0287 (sổ mới):** mốc bắt đầu cách ghi sổ mới và dấu luật của đơn khác không đổi. Tiền mặt đang chờ Kế toán xác nhận của đơn bị xoá cũng mất.
- **Ghép với khoá tháng:** khoá vẫn chặn mọi đường ghi khác; chỉ vé xoá đi qua.

## Làm rõ sau khi duyệt (**chủ xác nhận 26/12/2026**: «đồng ý cả bốn điểm làm rõ»)

Người kiểm độc lập thấy thân bài chưa khớp luật mới ở bốn chỗ. Các điểm dưới đây **thay** chữ tương ứng ở trên. Luật gốc: chủ đã nhập `main` và gắn tag `v4.0.0` cùng ngày.

1. **Mã giao dịch ngân hàng không nằm trong sổ xoá** (thay Đ4; N5 (3) cấm sổ xoá ghi nội dung đã xoá). Nền tảng giữ một danh sách riêng: mã giao dịch, số thực chuyển, phần đã mất theo đơn bị xoá; không ghi tên khách, không ghi mã đơn. Dùng cho cả khoản thu và khoản đại lý nộp.
2. **Chặn theo phần tiền, không chặn cả mã** (thay Đ5). Ví dụ chuyển 5.000.000 đ, đã xoá hẳn đơn X 2.000.000 đ: mã đó còn dùng được tối đa 3.000.000 đ. Đơn Y vẫn sửa lại khoản thu của mình được; đơn thứ ba không lấy được 2.000.000 đ kia. Vì mỗi đơn giữ khoản thu riêng, chung mã giao dịch không tính là «dính tiền» với nhau.
3. **Sổ xoá ghi rõ từng tháng đã khoá bị chạm**, không chỉ có hay không (Hiến chương 5.14).
4. **Thuế và hợp đồng.** Luật mới vẫn cấm xoá hồ sơ thuế và hợp đồng còn hạn lưu. Theo cách hiểu của người soạn, Nền tảng hiện chỉ giữ **số** hoá đơn, bản hoá đơn nằm ở phần mềm hoá đơn; nên đơn có số hoá đơn vẫn xoá hẳn được, nhưng hộp xác nhận phải nêu số hoá đơn và người bấm xác nhận hoá đơn đã lưu ở ngoài. Kế hoạch phải rà lại; nếu Nền tảng có giữ chính tệp hoá đơn hay hợp đồng thì đơn đó bị từ chối.

Ghi thêm: «duyệt tạm» và «7 ngày» ở Đ7 bước 1 và câu duyệt mẫu là lịch sử. Giá trị giữ chỗ ở Đ4 chỉ dùng cho cột không cho phép rỗng, không mang thông tin. Hai lựa chọn của người soạn chưa khai: chỉ Toàn quyền đọc sổ xoá; chặn dùng lại phần tiền của mã giao dịch.

## Đổi thứ tự ở Đ7 (lời chủ 26/12/2026)

Chủ gõ, nguyên văn: «không cần tạo bản chạy thử, làm luôn trên bản thật vì dữ liệu hầu hết là demo».

- **Bỏ bản Development** cho lần này. Thay bằng một lượt thử trên bản sao dữ liệu thật ở máy của chủ (`scripts/thu-xoa-han-tren-ban-sao.mjs`), phải đạt trước khi phát hành.
- **Chủ xác nhận 26/12/2026**, nguyên văn: «đồng ý phát hành bản 3.121 trước, cập nhật bộ luật sau». Phát hành trước, nâng ghim `playbook/` sau. Bộ luật mới đòi mọi lần phát hành qua một môi trường thử, nên nâng ghim khi chưa có môi trường đó thì mọi bản sau đều trái luật. Trong lúc chờ, lệnh này dựa vào luật gốc `v4.0.0` chủ đã phê chuẩn; bản sao luật trong dự án (v2.3.0) vẫn ghi cấm. Đây là chỗ lệch có tên, chủ nhận, trả khi nâng ghim.
- «Hầu hết là demo»: từ 25/12 trên bản chạy thật có đơn thật. Lệnh chỉ xoá đơn người bấm chọn, trong «Dữ liệu đã xoá».

## Câu duyệt mẫu

«Duyệt tạm ADR-0288 và đề xuất sửa luật ngày 26/12, chốt sau 7 ngày nếu tôi không rút, cho ghi vào kho luật gốc; cho phép xây trên HC-5.19 và HC-4.2, có ghi lý do.»

Lý do ghi sổ: chủ cần xoá hẳn đơn thử và đơn lập nhầm, kể cả đơn có tiền; cơ sở dữ liệu đã diễn tập khôi phục đạt 3/12; mỗi lần xoá có sổ xoá không sửa được.
