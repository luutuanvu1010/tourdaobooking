# Đặc tả ngắn — Chính sách giá theo ngày đi cho nhóm dịch vụ

- **Ngày:** 2026-12-11 · **Trạng thái:** **chủ duyệt** 2026-12-11, gõ trong khung trò chuyện, nguyên văn «duyệt theo khuyến nghị» ⇒ câu 1 (a), câu 2 (a), câu 3 (a); mục 6 giữ nguyên. Bước kế: ADR. **Xây trên lỗ đang hở: HC-5.19** (thêm bảng mới; phần cơ sở dữ liệu đã diễn tập khôi phục đạt 3/12) — ADR sẽ xin câu cho phép.
- **Nguồn:** chủ dự án 11/12, nguyên văn: «thiết lập chính sách giá cho từng nhóm dịch vụ theo khoảng thời gian cụ thể, và ngày bắt đầu của chính sách mới sẽ là ưu tiên và có thể đè lên chính sách giá cũ. Ví dụ, chính sách cũ từ ngày 1 tháng 4 đến 30 tháng 6, nhưng chính sách mới có thể từ 20 tháng 6 đến 40 tháng 8. Thì ngày 20 tháng 6 sẽ áp luôn chính sách mới». («40 tháng 8» hiểu là 31/8.) Kế hoạch kiểm toán 14/11, Đợt 4 «Bảng giá có hiệu lực theo ngày».
- **Mã liên quan:** giá dịch vụ một mức (`catalog_item`, ADR-0242); giá mùa vụ (`ctl_seasonal_price`, `src/shared/gia-mua-vu.ts`, ADR-0229); chỗ máy chủ tính giá một dòng: `giaDaCongMuaVu` ở `src/modules/orders/service-rules.ts`.

## 1. Việc gì, cho ai, vì sao
Hôm nay mỗi dịch vụ chỉ có một giá, sửa là áp ngay cho mọi ngày. Quản lý bán hàng / Kế toán cần **đặt trước** giá cho một nhóm (ví dụ nhóm Vinpearl) áp cho các chuyến có **ngày đi** trong một khoảng, để không phải nhớ ngày mà sửa tay, và đơn lập hôm nay cho chuyến năm sau tính đúng giá năm sau.

## 2. Xong khi (ví dụ nhìn thấy được)
- **Đặt:** Quản lý bán hàng mở Dịch vụ & giá › dòng nhóm Vinpearl › nút «Chính sách giá» › «Thêm chính sách»: chọn Từ ngày đi 01/01/2027, Đến hết ngày đi 31/12/2027, bảng hiện mọi dịch vụ đang thuộc nhóm với giá hiện tại làm sẵn; sửa «Vé Vinpearl» người lớn thành 1.150.000 → Lưu. Chính sách hiện «Chờ duyệt».
- **Duyệt:** một người **khác** (Kế toán) bấm «Duyệt» → chính sách hiện «Đang áp từ 01/01/2027».
- **Tính tiền:** giá hiện tại vé người lớn 1.000.000 đ. Đơn ngày đi 31/12/2026, 2 người lớn ⇒ 2.000.000 đ. Đơn ngày đi 05/01/2027, 2 người lớn ⇒ 2.300.000 đ (lập đơn hôm nay vẫn tính 2.300.000 đ vì theo ngày đi).
- **Đè theo ngày bắt đầu (ví dụ của chủ):** A: 01/04–30/06/2027 giá 1.100.000; B: 20/06–31/08/2027 giá 1.200.000. Ngày đi 19/06 ⇒ 1.100.000; 20/06 và 30/06 ⇒ 1.200.000; 31/08 ⇒ 1.200.000; 01/09 ⇒ giá hiện tại 1.000.000.
- **Cộng giá mùa vụ (nếu chủ chọn 2a):** ngày đi 25/06 có thêm giá mùa vụ +10 % ⇒ 1.200.000 × 1,1 = 1.320.000 đ.
- **Quyền:** Quản lý bán hàng, Quản trị, Toàn quyền, Kế toán đặt và duyệt được (người duyệt ≠ người đặt); Bán hàng, Đối tác không thấy nút; Đối tác chỉ thấy giá cuối khi lập đơn.
- **Đơn cũ không đổi:** đơn đã xác nhận giữ giá đã chụp; dòng đơn ghi lại chính sách nào đã áp (xem được ở chi tiết dòng / Nhật ký).

## 3. Không làm lần này
Chính sách cho **một dịch vụ lẻ** (chỉ theo nhóm); giá theo **ngày bán**; giảm giá hàng loạt theo % cho cả nhóm; giá riêng từng đại lý; đổi phí đưa đón; nhập chính sách từ tệp Excel.

## 4. Loại việc
- [x] **Việc lớn** (tiền, dữ liệu, quyền) ⇒ người kiểm độc lập; sổ vàng ca tính tiền Kế toán xác nhận (Hiến chương 5.17).
- **Cần ADR:** có — bảng giá mới và thứ tự ưu tiên là quyết định khó quay lại. Soạn sau khi chủ duyệt đặc tả này.

## 5. Câu hỏi cho chủ (ba câu, mỗi câu kèm khuyến nghị)
1. **Chính sách chứa gì?** **(a) Khuyến nghị:** một bảng giá cụ thể cho từng dịch vụ trong nhóm, đủ bốn loại khách (đúng ví dụ «1.150.000 đ/vé»; các dịch vụ trong một nhóm thường khác giá nhau). (b) Một mức tăng/giảm % chung cho cả nhóm.
2. **Còn giá mùa vụ thì sao?** **(a) Khuyến nghị:** giữ — chính sách thay *giá gốc*, giá mùa vụ (dịp Tết…) vẫn cộng thêm trên đó như hôm nay. (b) Chính sách thay luôn giá mùa vụ; ngừng dùng giá mùa vụ.
3. **Có cần người thứ hai duyệt?** **(a) Khuyến nghị:** có, người duyệt khác người đặt — như giá mùa vụ (chủ chốt 21/11 câu 10c), vì một lần bấm đổi giá cả năm. (b) Lưu là áp, không duyệt.

## 6. Điều AI tự quyết (chủ bác được)
- **Thứ tự ưu tiên:** ở một ngày đi, trong các chính sách đã duyệt còn hiệu lực chứa ngày đó, chính sách có **Từ ngày muộn nhất** thắng; cùng Từ ngày thì chính sách **duyệt sau** thắng. Hệ quả cần chủ biết: chính sách đặt sau nhưng bắt đầu *sớm hơn* (B: 01/03–31/12, A: 01/04–30/06) chỉ lấp khoảng A không phủ — A vẫn thắng 01/04–30/06. Chồng ngày được phép (khác giá mùa vụ).
- **Ngoài mọi chính sách** ⇒ giá hiện tại của dịch vụ (giá sửa bằng «Sửa»). Dịch vụ vào nhóm sau khi đặt chính sách, hoặc ô giá để trống ⇒ dùng giá hiện tại cho dịch vụ / loại khách đó (để trống **không** có nghĩa là ngừng bán).
- **Không sửa chính sách đã đặt:** đặt nhầm thì «Kết thúc» rồi đặt lại; bảng chỉ thêm, không xoá (như giá mùa vụ, Hiến chương 5.12).
- **Hoa hồng đại lý** tính trên giá chính sách như trên giá gốc (chính sách là giá gốc, không phải phần tăng mùa vụ ADR-0229 10a).
- **Tên tạm trên giao diện «Chính sách giá»** (lời của chủ); chưa có trong bảng tham chiếu — lúc trình ảnh đưa 2–3 tên để chủ chọn.
- **Đơn nháp** chưa xác nhận tính lại theo chính sách khi mở/lưu, như giá mùa vụ hôm nay.

**Đối chiếu (ADR-0160):** Oracle — bảng giá (price list) có ngày hiệu lực từng dòng, một hàm tính giá, đơn chụp giá lúc lập; MWG — giá do văn phòng đặt tập trung, có người duyệt. Chọn: một bảng chỉ-thêm của module `catalog`, máy chủ tính ở đúng một chỗ (`giaDaCongMuaVu`), đơn chụp mã chính sách — vừa quy mô ~30 nhân viên, không thêm hệ thống mới.
