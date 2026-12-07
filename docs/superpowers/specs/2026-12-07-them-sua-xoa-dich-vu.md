# Đặc tả ngắn — Thêm, sửa, xoá dịch vụ ngay trên Nền tảng

- **Trạng thái:** **chờ chủ duyệt** (soạn 2026-12-07). Yêu cầu nguyên văn của chủ: «hãy áp dụng việc thêm, xóa, sửa dịch vụ đi, hiện tại chưa thể xóa dịch vụ từ bảng điều khiển, cũng không thể sửa».
- **Đụng quyết định đã duyệt:** ADR-0201 Đ1 mục 1 ghi «Sheet vẫn là nguồn của mã, tên gốc, đơn vị, giá gốc. Thêm dịch vụ mới vẫn thêm ở Sheet». Cho thêm dịch vụ trên Nền tảng là đổi quyết định đó ⇒ cần **ADR mới** do chủ duyệt (CLAUDE.md §8, dòng cuối). Đặc tả này là bước hỏi hướng; ADR soạn theo câu trả lời câu 1.

## Hiện trạng (đã đọc mã, bản 3.74)
- **Dịch vụ sinh ra ở Google Sheet.** Cứ 15 phút máy đọc Sheet và ghi lại mã, tên, đơn vị, giá vào bảng `catalog_item` (`src/modules/catalog/service.ts` `syncCatalog`, `repository.ts` `applySync`). Dịch vụ rời Sheet bị đánh dấu «Không còn trong Sheet», không xoá.
- **Sửa đã có một phần, nhưng không sửa được «gốc».** Nút «Sửa chi tiết» chỉ sửa tên hiển thị, mô tả, ảnh (ADR-0201). Giá sửa qua «Ghi đè giá» giấu trong nút «⋯». Tên gốc, đơn vị, giá gốc thì Sheet ghi lại mỗi 15 phút, nên trên Nền tảng không sửa được.
- **Xoá đã có từ bản 3.69 (ADR-0238 Phần 3), là xoá mềm vào Thùng rác, khôi phục được.** Nhưng nút «Xoá» chỉ hiện khi dịch vụ đã «Ngừng bán» trước, người xem có «Quyền xoá» (Quản trị hệ thống hoặc người được cấp), và nằm trong «⋯». Máy còn từ chối khi dịch vụ đang có đơn chưa xong, mức hoa hồng, điều khoản, luật bán, phí đưa đón, giá mùa vụ… trỏ tới (`src/index.ts` `demVuongDichVu`). Nên rất dễ có cảm giác «không xoá được».
- **Thêm trên Nền tảng: chưa có.** Một dịch vụ tạo trên Nền tảng mà Sheet không có thì lần đồng bộ kế tiếp sẽ đánh dấu nó «Không còn trong Sheet» và ẩn khỏi form lập đơn (`rules.ts` `planSync`, `toForOrder`). Vì vậy phải chốt nguồn trước khi làm.

## 1. Việc gì, cho ai, vì sao
Quản trị và Quản trị hệ thống thêm, sửa, xoá dịch vụ ngay trên màn «Dịch vụ và Giá», không phải mở Google Sheet. Hôm nay họ phải sửa Sheet rồi chờ tối đa 15 phút, còn nút xoá thì khó tìm và hay bị chặn.

## 2. Xong khi (viết theo khuyến nghị — đổi theo câu trả lời)
- Quản trị mở «Dịch vụ và Giá», bấm «+ Thêm dịch vụ», gõ tên «Lặn biển Hòn Mun», đơn vị «người», giá người lớn 650.000 đ, trẻ em 450.000 đ, bấm Lưu ⇒ dịch vụ hiện trong danh sách và trong ô chọn dịch vụ khi lập đơn; 15 phút sau vẫn còn nguyên.
- Quản trị bấm «Sửa» một dịch vụ, đổi giá người lớn 650.000 ⇒ 700.000 đ, Lưu ⇒ đơn mới có dòng 2 người lớn × 700.000 = 1.400.000 đ; đơn đã lập trước đó giữ 650.000 đ (đơn chụp giá lúc lập).
- Quản trị hệ thống bấm «Xoá» thẳng trên dòng dịch vụ đang bán ⇒ hộp hỏi lại ⇒ đồng ý ⇒ máy ngừng bán rồi đưa vào Thùng rác trong cùng một lần ghi; dịch vụ rời danh sách. Vào «Thùng rác» bấm «Khôi phục» ⇒ dịch vụ trở lại, ở trạng thái «Đã ngừng bán».
- Dịch vụ còn đơn chưa xong trỏ tới ⇒ bấm Xoá thấy câu nói rõ «còn N đơn chưa xong», không xoá.
- Bán hàng, Kế toán, Đối tác, Thực tập: không thấy nút Thêm / Sửa / Xoá; gọi thẳng máy chủ bị từ chối 403.
- `npm test`, `npm run typecheck`, e2e danh mục và kịch bản Chrome màn «Dịch vụ và Giá» xanh; người kiểm độc lập đạt.

## 3. Không làm lần này
Đổi mã của dịch vụ đã có (đơn, vé, hoa hồng trỏ theo mã — ADR-0201 Đ2). Đổi cách tính tiền (giá trọn lượt, em bé 0 đ). Xoá cứng. Đổi luật hoa hồng, giá mùa vụ.

## 4. Loại việc
- [x] Việc lớn (dữ liệu, quyền, nguồn sự thật) ⇒ người kiểm độc lập. Cần ADR mới (thay một phần ADR-0201 Đ1.1).

## 5. Câu hỏi cho chủ (ba câu)
1. **Từ nay dịch vụ sống ở đâu?**
   - **A (khuyến nghị):** Nền tảng là nơi duy nhất. Lấy danh sách hiện có làm điểm xuất phát, tắt đồng bộ Sheet. Được: một nơi sửa, không ai bị đè. Mất: thôi sửa giá bằng Sheet.
   - B: Hai nguồn — dịch vụ cũ vẫn theo Sheet, dịch vụ mới tạo trên Nền tảng. Được: giữ thói quen Sheet. Mất: hai nơi sửa, dễ nhầm sửa chỗ nào thì có tác dụng.
   - C: Giữ Sheet là nguồn, chỉ đưa nút sửa/xoá hiện có ra chỗ dễ thấy; thêm dịch vụ vẫn ở Sheet.
   - Lý do khuyến nghị A: «mỗi thực thể một nơi sinh» (Hiến chương 1.4, Oracle 1); dữ liệu hiện là demo nên chuyển nguồn lúc này ít rủi ro nhất.
2. **Lúc bạn thử xoá, chuyện gì xảy ra?** (a) không thấy nút Xoá; (b) bấm rồi máy báo không xoá được; (c) chưa thử. Để biết sửa đúng chỗ. Khuyến nghị dù (a) hay (b): nút Xoá hiện thẳng trên dòng, máy tự ngừng bán khi xoá; vẫn chặn khi còn đơn chưa xong (để đơn thật sau này không mất dịch vụ), nhưng câu báo nói rõ vì sao.
3. **Giá «ghi đè» xử lý sao (chỉ khi chọn A)?** Khuyến nghị: gộp thành một giá duy nhất — giá đang ghi đè thành giá chính, bỏ nút «Ghi đè giá», chỉ còn nút «Sửa». Phương án khác: giữ hai lớp như hôm nay.

## 6. Điều AI tự quyết (chủ bác được)
- Mã dịch vụ mới do máy cấp theo khuôn Hiến chương 5.26 (`DV_` + 8 chữ hoa); mã cũ từ Sheet giữ nguyên.
- Quyền: Thêm và Sửa = Quản trị, Quản trị hệ thống (cùng người đang sửa giá hôm nay, ô `admin.manage`); Xoá = người có «Quyền xoá» như hiện tại; Khôi phục = Quản trị hệ thống.
- Mỗi lần thêm / sửa ghi nhật ký: ai, lúc nào, giá trước → sau.

## Đối chiếu (Oracle / MWG)
- **Oracle:** danh mục sản phẩm là dữ liệu gốc có một chủ, sửa qua một lệnh có kiểm quyền và dấu vết; xoá là ngừng hiệu lực, không xoá cứng ⇒ hợp phương án A cùng Thùng rác hiện có.
- **MWG:** sản phẩm sinh ở một hệ lõi tự xây, kênh khác chỉ đọc; bảng tính là công cụ tạm giai đoạn đầu ⇒ A là bước «từ bảng tính lên hệ lõi», đúng quy mô ~30 nhân viên.
- **Chọn:** A — một sự thật, không thêm thành phần mới (bỏ bớt một vòng đồng bộ).
