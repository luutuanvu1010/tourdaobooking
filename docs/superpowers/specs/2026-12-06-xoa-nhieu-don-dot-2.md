# Xoá nhiều đơn, đợt 2: «Chọn tất cả», nhận đơn có tiền, tự huỷ đơn còn vé

> Đặc tả ngắn, **chờ chủ duyệt** (soạn 2026-12-06, phiên điều phối). Nối tiếp `2026-12-05-xoa-nhieu-don.md` (bản 3.70, đã lên production 2026-12-06 18:43).
> **Xây trên lỗ đang hở: HC-5.19** (sao lưu và khôi phục). Lý do: không thêm bảng, migration hay đường ghi mới; huỷ và xoá đều là lệnh có sẵn; cơ sở dữ liệu đã diễn tập khôi phục đạt 3/12.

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
Phiên xoá nhiều đơn chuyển sang ngày 06/12, vì các việc này cùng tệp với đợt 2. Làm song song thì hai bên vênh nhau và phải nới trần gói hai lần.
- **Sửa lỗi cấp vé thay.** «Huỷ vé» và «Bỏ lô» gọi cấp vé thay (`capVeThayChoDon` → `capVeSauXacNhan` → `dichVuChoVe`). Đường này không xem đơn còn hiệu lực, nên đơn đã huỷ hay đơn nháp mà còn phân bổ mở (do lô huỷ nuốt lỗi trả vé) lại được giữ thêm vé mới. Như vậy là trái hợp đồng ADR-0153 (kho vé chỉ đọc dòng dịch vụ **đã xác nhận**): mã lệch, sửa mã.
  - Xong khi: một đơn đã huỷ còn giữ 1 vé; huỷ vé đó ở trang Vé điện tử ⇒ không vé mới nào được giữ cho đơn, kho không hụt.
  - Bài kiểm phải đỏ trước. Kiểm hai đường «Gửi đơn» và cấp tay (`/api/ve/cap`) trước khi đặt cổng chung.
  - Thêm luật kiểm dữ liệu mức **cảnh báo**: phân bổ vé mở của đơn đã huỷ hay đơn nháp.
- **Hai lỗi nhỏ của 3.70** (mục 4 báo cáo `2026-12-06-xoa-nhieu-don-ket-qua.md`):
  - Sau kết quả «chưa rõ», bấm xoá lại mà nhận câu «đã ghi trước đó» thì tính là đã xoá.
  - Phiên đăng nhập hết hạn giữa lượt thì giữ bảng kết quả và nói rõ đơn nào chưa thử.
  - Dòng chặn thừa `if (nhieu && coTien)` đổi theo T1 và có bài kiểm riêng.
- **Ba điểm nhỏ của màn kết quả** (chấm giao diện 3.70 ngày 06/12, không có điểm Nặng):
  - S1: dòng đơn đã xoá vẫn ghi «Đã xác nhận», dễ tưởng đơn còn nguyên.
  - S9: câu tóm tắt cùng cỡ với tiêu đề nhóm «Đã xoá» / «Bỏ qua».
  - S10: lý do «Còn N khách trên chuyến chưa chạy xong.» thiếu câu hướng đi tiếp. Chữ tra `docs/BANG-THAM-CHIEU.md`; chưa có thì đưa chủ 2–3 cách viết lúc duyệt ảnh.
- **Kịch bản Chrome chức năng cho trang Đơn hàng:** chọn nhiều, chọn tất cả, xoá, bảng kết quả, ở cả khổ 390 và 1280.
  - Phủ cả các nhánh chưa chụp: «chưa rõ», «chưa thử», dừng cả lượt, đang xoá, lượt 50 đơn.
  - Ghi bản `v1-nguoi-phu-trach.mjs` là lỗi thời (đỏ 15/17 bước từ ADR-0142) ở `docs/KICH-BAN-CHROME.md`.
  - Máy đo giao diện báo nhầm T3 ở bảng phủ nền của hộp (`div.sheet-root.open` che trang đã `inert`): thêm vào danh sách bỏ qua của máy đo.
  - `docs/evidence/2026-12-01-thung-rac/kich-ban/thung-rac-smoke.mjs` đỏ bước 1–6 ở khổ 390 từ bản 3.70 (không thấy nút Xoá), theo phiên đổi tên 06/12. Xác định do kịch bản cũ hay nút thật sự mất trên điện thoại, rồi sửa đúng chỗ.
- **Tên quyền cao nhất:** đợt 2 thi công sau bản 3.71 (đổi tên). Mọi chữ giao diện mới dùng «Quản trị hệ thống»; bộ chặn chữ của 3.71 làm đỏ chuỗi có «Toàn quyền».

## 4. Loại việc và ba thay đổi chủ duyệt cùng trang này
- [x] **Việc lớn** (phạm vi xoá đơn có tiền, huỷ đơn hàng loạt, cổng giữ vé) ⇒ có người kiểm độc lập. Thi công **sau khi việc đổi tên «Toàn quyền» đã nhập**, vì hai việc cùng sửa chữ giao diện và bảng tham chiếu. Sửa `scripts/audit-checks.mjs` thì lệnh nhập sẽ hỏi lý do «đổi quy trình kiểm».
- **T1.** Lệnh xoá có cờ nhiều đơn **không còn bỏ qua đơn có tiền**. Điều này đảo lựa chọn của chủ ngày 5/12 («đơn đã có tiền thì bỏ qua»). Vẫn chỉ Toàn quyền.
- **T2.** Lệnh «Huỷ đơn» (`POST /api/orders/:id/status`) nhận thêm cờ nhiều đơn. Có cờ thì máy chủ đòi ô `data.trash.bulk` và (phương án A) từ chối đơn có tiền, cùng định nghĩa «có tiền» với lệnh xoá. Điều này đảo mục «Không tự huỷ đơn» của đặc tả 5/12.
- **T3.** Nới trần gói trang Đơn hàng 125.420 → **tối đa 128.000 byte** (hiện còn dư khoảng 440 byte). Mức này đã tính cả hai lỗi nhỏ ở mục 3b, để chỉ phải nới một lần. Vượt thì dừng, đưa số đo.
- Cần ADR: không. Mọi bước đi qua lệnh có sẵn với đủ cổng của chúng, và lúc xoá thì ADR-0238 và ADR-0164 Đ2 vẫn đúng. Nếu chủ chọn phương án B ở câu 1 thì nên có ADR.
- Kernel 18 chạm các dòng: 4 (quyền), 5 (vòng đời đơn), 8 (huỷ và xoá là hai lô riêng ⇒ có kết quả «đã huỷ, chưa xoá»), 12 (nhật ký), 16 (thông báo). Tờ khai không đổi; soát lại khi thi công.

## 5. Câu hỏi cho chủ
1. Đơn **vừa có tiền vừa còn vé hoặc khách trên chuyến**:
   - **(A, khuyến nghị)** Bỏ qua, ghi «huỷ tay trước để Kế toán lo phần tiền».
   - **(B)** Máy huỷ luôn rồi xoá. Tiền vẫn nguyên, nhưng chỉ Toàn quyền mở được đơn đã xoá, nên Kế toán muốn hoàn cọc thì phải nhờ khôi phục đơn trước.

   Khuyến nghị A, vì huỷ một đơn đã thu tiền kéo theo quyết định hoàn hay giữ cọc của khách. Quyết định đó nên do người làm từng đơn.

## 6. Điều AI tự quyết (chủ bác được)
- Tên nút: «Chọn tất cả» / «Bỏ chọn tất cả». Tên khác chủ có thể chọn: «Chọn hết», «Chọn cả danh sách». Thêm vào bảng tham chiếu.
- Giữ trần 50 đơn một lượt của đặc tả 5/12; «Chọn tất cả» chỉ chọn đơn đang hiện.
- Mỗi đơn đi theo thứ tự: thử xoá ⇒ nếu bị chặn vì còn vé hoặc còn khách, và đơn chưa huỷ, thì huỷ ⇒ xoá lại **một** lần. Không viết đường xoá hay đường huỷ thứ hai.
- Lý do huỷ dùng mã «Khác» kèm ghi chú, không thêm mã lý do mới.

## Đối chiếu
- **Oracle:** không xoá đơn còn giữ chỗ hay còn chứng từ mở; phải huỷ trước để trả chỗ giữ. Bản ghi tiền giữ nguyên. Mỗi bản ghi đi qua một lệnh có kiểm luật và để dấu vết riêng.
- **MWG:** chặn ở nguồn (máy chủ từ chối, không dựa vào giao diện); việc chạm tiền của khách do con người quyết.
- **Chọn:** dùng lại hai lệnh có sẵn; máy không đổi tiền; đơn có tiền mà phải huỷ thì để người làm tay. Cách này đúng quy mô Tour Đảo.
