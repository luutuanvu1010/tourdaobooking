# Xoá nhiều đơn, đợt 2: «Chọn tất cả», nhận đơn có tiền, tự huỷ đơn còn vé

> Đặc tả ngắn, **chủ đã duyệt** 2026-12-06 tối, **chưa giao thi công** (điều kiện ở dòng thứ ba): chủ dự án gõ trực tiếp ở phiên điều phối, nguyên văn «Duyệt cả hai, chọn A». «Cả hai» là hai câu duyệt mẫu phiên điều phối đã đưa. Câu của đặc tả này là «Duyệt đặc tả xoá nhiều đơn đợt 2, câu 1 chọn A; cho phép xây trên HC-5.19, có ghi lý do». Câu kia duyệt migration 0200 của bản 3.71 (xem «Trang ghép»). Soạn 2026-12-06, phiên điều phối. Nối tiếp `2026-12-05-xoa-nhieu-don.md` (bản 3.70, đã lên production 2026-12-06 18:43).
> **Xây trên lỗ đang hở: HC-5.19** (sao lưu và khôi phục). Lý do: không thêm bảng, migration hay đường ghi mới; huỷ và xoá đều là lệnh có sẵn; cơ sở dữ liệu đã diễn tập khôi phục đạt 3/12. Chủ cho phép trong cùng câu duyệt trên; xem dòng `xay_tren_cho_phep_xoa_nhieu_don_dot_2` ở `docs/quyen-hoan.json`.
> **Điều kiện trước khi giao thi công.** `CLAUDE.md` §9 đòi trang ghép có trước câu duyệt («không có trang ghép thì lượt duyệt chưa đủ điều kiện»), nhưng trang ghép ở cuối trang này viết bù SAU câu duyệt. Tối 06/12/2026, phiên điều phối đã báo chủ kết luận của nó: ghép hai quyết định không mở thêm cửa nào, chỉ có nguy cơ nhầm «Quản trị» với «Quản trị hệ thống» khi nghiệm thu. Chỉ giao thi công khi chủ không phản đối kết luận đó. Migration 0200 không phải chờ điều kiện này, vì chủ đã duyệt riêng nó bằng một câu một quyết định ở phiên xoá nhiều đơn («Chọn A, duyệt migration 0200»).

## 1. Việc gì, cho ai, vì sao
Chủ thử 3.70 ngày 6/12, nguyên văn: «đã thử xoá nhiều đơn, chạy tốt với đơn không liên quan đến tiền/vé», rồi xin: «(1) bấm 1 lần là chọn hết đơn, không phải click từng đơn, (2) xóa được luôn cả những đơn liên quan đến tiền và vé (hệ thống tự nhả vé/tiền) để xóa». Người dùng vẫn chỉ là Toàn quyền.

Cách làm: (1) nút «Chọn tất cả» trong bảng chọn. (2a) Đơn có tiền được xoá như xoá lẻ hôm nay: tiền giữ nguyên trong sổ, máy **không** «nhả» hay đổi khoản tiền nào. (2b) Đơn còn vé hoặc còn khách trên chuyến thì máy tự gọi lệnh «Huỷ đơn» có sẵn trước (lệnh này vốn trả vé và rút khách khỏi chuyến), rồi xoá.

## 2. Xong khi
- Bấm «Chọn tất cả» ⇒ tick mọi đơn **đang hiện** trong danh sách, tối đa 50 (danh sách 80 đơn thì tick 50 đơn đầu, dòng đếm «Đã chọn 50 / 50 đơn»). Nút đổi thành «Bỏ chọn tất cả». Đơn chưa hiện thì «Tải thêm» hoặc lọc trước, như hôm nay.
- Tick 5 đơn: (a) đơn sạch; (b) đơn đã huỷ, đã thu 100.000 đ; (c) đơn đã xác nhận giữ 2 vé chưa gửi khách, chưa có tiền; (d) đơn giữ vé và đã thu cọc 300.000 đ; (e) đơn có vé khách đã dùng. Hộp hỏi «Xoá 5 đơn?» có thêm câu: đơn còn vé hoặc còn khách trên chuyến (không có tiền) sẽ bị huỷ trước khi xoá, huỷ không đảo ngược được, vé đã gửi khách sẽ không dùng được nữa. Bấm «Xoá» ⇒ «Đã xoá 3 đơn (1 đơn máy huỷ trước). Bỏ qua 2 đơn», kèm mã đơn và lý do: (d) «đơn có tiền còn vé hoặc khách: huỷ tay trước để Kế toán lo phần tiền» (theo câu 1, phương án A); (e) «vé khách đã dùng».
- (b): khoản 100.000 đ vẫn nằm nguyên trong sổ của đơn; khôi phục đơn thì thấy lại đủ.
- (c): 2 vé về kho (vé đã gửi khách, nếu có, thành vé huỷ), y như bấm «Huỷ đơn» tay. Khôi phục (c) ⇒ đơn ở trạng thái Đã huỷ, không còn vé.
- Đơn có khách trên chuyến chưa xuất bến: khách được rút khỏi chuyến như huỷ tay. Xe đang chạy: đơn được huỷ nhưng chưa xoá được ⇒ dòng kết quả riêng «Đã huỷ, chưa xoá: còn khách trên chuyến chưa chạy xong».
- Mỗi đơn có dòng nhật ký huỷ và dòng nhật ký xoá riêng. Lý do huỷ ghi «Khác» kèm lý do người xoá gõ (trống thì «Xoá nhiều đơn»). Tin báo trong Nền tảng cho người phụ trách như huỷ tay; khách không nhận tin nào từ Nền tảng.
- Quản trị, Bán hàng, người chỉ có «Quyền xoá»: không thấy nút; gọi thẳng máy chủ kiểu nhiều đơn (xoá hoặc huỷ) bị từ chối.

## 3. Không làm lần này
Máy không huỷ, không hoàn, không đổi khoản tiền nào; không tự bỏ lượt quét vé đã dùng; không chọn quá 50 đơn một lượt; không xoá hẳn khỏi cơ sở dữ liệu (việc của ADR-0239); không làm nút «Huỷ nhiều đơn» riêng.

## 3b. Gộp thêm vào đợt này (không cần chủ quyết)
**Đã làm trước** ở nhánh `claude/xoa-nhieu-don-no-3b` (bản 3.72, phiên xoá nhiều đơn làm theo lời chủ «hoàn thành phiên, những việc nào chưa làm thì làm nốt»; kiểm độc lập ĐẠT; báo cáo `2026-12-06-xoa-nhieu-don-no-3b-ket-qua.md`). Phần này gồm:
- sửa lỗi cấp vé thay giữ vé cho đơn đã huỷ hay đơn nháp, trái hợp đồng ADR-0153 «chỉ dòng đã xác nhận»;
- hai lỗi nhỏ M2 và M3 của 3.70, cùng bài ghim dòng chặn thừa;
- kịch bản Chrome `xoa-nhieu-smoke.mjs` cho trang Đơn hàng ở khổ 390 và 1280, và ghi `v1-nguoi-phu-trach.mjs` là lỗi thời;
- luật kiểm dữ liệu R-VDT-10 mức cảnh báo: đơn đã huỷ hay đơn nháp còn giữ vé;
- S1: bảng kết quả gọi đơn bằng «mã · tên khách», không còn ghi «Đã xác nhận»;
- `thung-rac-smoke.mjs` đỏ ở khổ 390 hoá ra do kịch bản cũ: từ 3.68 nút «Xoá» nằm trong bảng «⋯». Đã có bản chép mở «⋯» trước khi bấm, chạy 8/8.

Đợt 2 xây tiếp trên bản đó. **Còn lại cho đợt 2:**
- Hai điểm nhỏ của màn kết quả (chấm giao diện 3.70 ngày 06/12):
  - S9: câu tóm tắt cùng cỡ với tiêu đề nhóm; duyệt bằng ảnh.
  - S10: lý do «Còn N khách trên chuyến chưa chạy xong.» thiếu câu hướng đi tiếp. Chữ tra `docs/BANG-THAM-CHIEU.md`; chưa có thì đưa chủ 2–3 cách viết lúc duyệt ảnh.
- Mở rộng `xoa-nhieu-smoke.mjs`:
  - phủ «Chọn tất cả», «huỷ trước khi xoá» và các nhánh chưa chụp: «chưa rõ», «chưa thử», dừng cả lượt, đang xoá, lượt 50 đơn;
  - máy đo giao diện báo nhầm T3 ở bảng phủ nền của hộp (`div.sheet-root.open` che trang đã `inert`), nên thêm vào danh sách bỏ qua của máy đo.
- **Tên quyền cao nhất:** đợt 2 thi công sau bản 3.71 (đổi tên). Mọi chữ giao diện mới dùng «Quản trị hệ thống»; bộ chặn chữ của 3.71 làm đỏ chuỗi có «Toàn quyền».

## 4. Loại việc và ba thay đổi chủ duyệt cùng trang này
- [x] **Việc lớn** (phạm vi xoá đơn có tiền, huỷ đơn hàng loạt, cổng giữ vé) ⇒ có người kiểm độc lập. Thi công **sau khi bản 3.71 (đổi tên) và 3.72 (nhánh `claude/xoa-nhieu-don-no-3b`) đã nhập**, vì các việc này cùng sửa chữ giao diện, bảng tham chiếu và trang Đơn hàng.
- **T1.** Lệnh xoá có cờ nhiều đơn **không còn bỏ qua đơn có tiền**. Điều này đảo lựa chọn của chủ ngày 5/12 («đơn đã có tiền thì bỏ qua»). Vẫn chỉ Toàn quyền.
- **T2.** Lệnh «Huỷ đơn» (`POST /api/orders/:id/status`) nhận thêm cờ nhiều đơn. Có cờ thì máy chủ đòi ô `data.trash.bulk` và (phương án A) từ chối đơn có tiền, cùng định nghĩa «có tiền» với lệnh xoá. Điều này đảo mục «Không tự huỷ đơn» của đặc tả 5/12.
- **T3.** Nới trần gói trang Đơn hàng 125.420 → **tối đa 128.000 byte**. Sau 3.71 và 3.72, gói **ước** khoảng 125.251 byte (125.213 byte đo trên nhánh 3b, cộng chừng 38 byte của đổi tên; chưa đo sau khi gộp), nên chỉ còn dư chừng 170 byte. Vượt mức mới thì dừng, đưa số đo.
- Cần ADR: không. Mọi bước đi qua lệnh có sẵn với đủ cổng của chúng, và lúc xoá thì ADR-0238 và ADR-0164 Đ2 vẫn đúng. Phương án B ở câu 1 mới cần ADR, nhưng chủ đã chọn A.
- Kernel 18 chạm các dòng: 4 (quyền), 5 (vòng đời đơn), 8 (huỷ và xoá là hai lô riêng ⇒ có kết quả «đã huỷ, chưa xoá»), 12 (nhật ký), 16 (thông báo). Tờ khai không đổi; soát lại khi thi công.

## 5. Câu hỏi cho chủ (đã trả lời)
1. Đơn **vừa có tiền vừa còn vé hoặc khách trên chuyến**. **Chủ chọn A** ngày 2026-12-06 (câu duyệt ở đầu trang).
   - **(A, khuyến nghị)** Bỏ qua, ghi «huỷ tay trước để Kế toán lo phần tiền».
   - **(B)** Máy huỷ luôn rồi xoá. Tiền vẫn nguyên, nhưng chỉ Toàn quyền mở được đơn đã xoá, nên Kế toán muốn hoàn cọc thì phải nhờ khôi phục đơn trước.

   Khuyến nghị A, vì huỷ một đơn đã thu tiền kéo theo quyết định hoàn hay giữ cọc của khách. Quyết định đó nên do người làm từng đơn.

## 6. Điều AI tự quyết (chủ bác được)
- Tên nút: «Chọn tất cả» / «Bỏ chọn tất cả». Tên khác chủ có thể chọn: «Chọn hết», «Chọn cả danh sách». Thêm vào bảng tham chiếu.
- Giữ trần 50 đơn một lượt của đặc tả 5/12; «Chọn tất cả» chỉ chọn đơn đang hiện.
- Mỗi đơn đi theo thứ tự: thử xoá ⇒ nếu bị chặn vì còn vé hoặc còn khách, và đơn chưa huỷ, thì huỷ ⇒ xoá lại **một** lần. Không viết đường xoá hay đường huỷ thứ hai.
- Lý do huỷ dùng mã «Khác» kèm ghi chú, không thêm mã lý do mới.

## Trang ghép (viết bù sau khi chủ duyệt)
Chủ duyệt hai quyết định trong một câu: đặc tả này, và migration 0200 của bản 3.71 (đổi tên «Toàn quyền» thành «Quản trị hệ thống»). Luật `CLAUDE.md` §9 đòi kèm trang ghép khi một lượt duyệt có từ hai quyết định trở lên. Lúc trình, phiên điều phối chưa kèm trang này, nên viết bù ở đây. Lượt duyệt có **3** quyết định chạm quyền hoặc dữ liệu (T1, T2, migration 0200), vừa đúng trần 3; T3 chỉ là trần gói.
1. **Bảng chứa loại gì.** Đợt 2 không thêm bảng, không thêm loại bản ghi vào bảng dùng chung. Đơn, vé đang giữ, chỗ trên chuyến và sổ tiền chỉ đi qua lệnh huỷ và lệnh xoá có sẵn. Migration 0200 chỉ đổi chữ ở cột `name` của dòng `SUPER_ADMIN` trong bảng `stf_permission_type`, và lúc chạy không mã nào đọc cột này.
2. **Dòng bản đồ quyền.** Không có ô quyền mới, không đổi ai giữ ô nào. Ô `data.trash.bulk` (chỉ `SUPER_ADMIN` có) được hỏi thêm ở một chỗ: lệnh «Huỷ đơn» khi gọi theo kiểu nhiều đơn (T2). Migration 0200 không đổi mã quyền và không đổi `MATRIX`.
3. **Cổng nào canh cửa nào.**
   - Xoá theo kiểu nhiều đơn vẫn qua cổng `data.trash.bulk`. T1 chỉ bỏ nhánh «bỏ qua đơn có tiền», không mở cửa mới.
   - Huỷ đơn gọi thường giữ nguyên cổng cũ. Gọi theo kiểu nhiều đơn thì phải có thêm `data.trash.bulk`, và đơn có tiền bị từ chối (phương án A). Tức là cờ nhiều đơn chỉ siết thêm, không nới.
   - Giao diện: nút «Chọn tất cả» và thanh xoá nhiều đơn hiện theo đúng điều kiện của 3.70. Migration 0200 đổi chữ hiển thị, không đổi điều kiện ẩn hay hiện.
   - **Dễ nhầm khi nghiệm thu:** sau 3.71, «Quản trị» (`ADMIN`) và «Quản trị hệ thống» (`SUPER_ADMIN`) là hai quyền khác nhau nhưng tên gần giống. Ở mục 2, người không thấy nút là `ADMIN`, còn người thấy nút là `SUPER_ADMIN`. Kịch bản kiểm phải đăng nhập theo mã quyền, không suy ra từ tên.

**Kết luận:** ghép hai quyết định lại không mở thêm cửa nào và không đổi nghĩa cổng nào. Điểm duy nhất cần để ý là hai tên quyền dễ nhầm khi nghiệm thu, đã ghi ở trên.

## Đối chiếu
- **Oracle:** không xoá đơn còn giữ chỗ hay còn chứng từ mở; phải huỷ trước để trả chỗ giữ. Bản ghi tiền giữ nguyên. Mỗi bản ghi đi qua một lệnh có kiểm luật và để dấu vết riêng.
- **MWG:** chặn ở nguồn (máy chủ từ chối, không dựa vào giao diện); việc chạm tiền của khách do con người quyết.
- **Chọn:** dùng lại hai lệnh có sẵn; máy không đổi tiền; đơn có tiền mà phải huỷ thì để người làm tay. Cách này đúng quy mô Tour Đảo.
