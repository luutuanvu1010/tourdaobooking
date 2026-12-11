# Đặc tả ngắn: bộ lọc và ô tìm cho các màn danh sách (11/12/2026)

> Theo mẫu `MAU-DAC-TA-NGAN.md`. Chủ giao 11/12/2026: «kiểm lại giao diện, thêm những bộ lọc cần thiết để người dùng dễ dàng lọc và tìm dữ liệu». Trạng thái: **bản 1a đã làm; bản 1b và bản 2 chờ chủ duyệt**.

## 1. Việc gì, cho ai, vì sao
Rà mọi màn có danh sách của Nền tảng (bản 3.96). Các màn dùng hằng ngày (Đơn hàng, Danh bạ, Hỗ trợ, Sổ công nợ, Vé điện tử, lịch sử hỏi đáp của trợ lý) đã có ô tìm và bộ lọc đủ dùng. Còn tám màn danh sách dài mà thiếu ô tìm hoặc thiếu bộ lọc, chủ yếu là màn của Quản trị, Kế toán và Quản trị hệ thống. Việc này thêm đúng phần thiếu, dùng lại kiểu ô tìm và nút lọc đang có, không dựng kiểu mới.

## 2. Xong khi (ví dụ nhìn thấy được)
**Bản 1a, đã làm (chỉ giao diện, lọc trên dữ liệu đã tải):**
- Quản trị mở «Quản lý tài khoản», gõ «hai» vào ô «Tìm (tên hoặc số điện thoại)»: bảng chỉ còn người tên Hải, Hai; gõ «0905» thì còn người có số chứa 0905; không ai khớp thì hiện «Không có tài khoản nào khớp.». Ô tìm lọc tiếp trong vai trò đang chọn.
- Quản trị mở «Dịch vụ & giá», gõ «hai san» (không dấu): vẫn ra «Buffet hải sản». Trước đây phải gõ đúng dấu.

**Bản 1b, chờ duyệt (chỉ giao diện, không đổi máy chủ):**
- «Dữ liệu đã xoá»: ô tìm theo mã đơn, tên.
- «Đối chiếu vé», danh sách lượt quét: ô tìm theo số cuối của vé, dịch vụ, người quét.
- «Địa điểm»: ô tìm theo tên; chọn loại và khu vực.
- «Cấp độ đại lý»: lọc theo cấp đang áp và «Đang bật Trả sau».
- «Quản lý tài khoản»: thêm nút lọc trạng thái (đang dùng, ngưng, chưa kích hoạt, bị khoá).
- «Hạn mức trả sau»: ô tìm tên đối tác.

**Bản 2, chờ duyệt (phải đổi cả máy chủ, là việc lớn):**
- «Nhật ký»: lọc theo khoảng ngày và theo người thao tác (hiện chỉ có ô tìm chung và chọn một hành động).
- «Phiếu đăng ký đối tác»: ô tìm tên, số điện thoại, mã phiếu. Hiện máy chủ chỉ trả 200 phiếu mỗi hàng, phiếu thứ 201 không với tới được.

## 3. Không làm lần này
- Không đổi màn Đơn hàng, Danh bạ, Hỗ trợ, Sổ công nợ, Vé điện tử: đã đủ.
- Không thêm chọn thứ tự sắp xếp, không thêm phân trang mới ngoài bản 2.
- Không gộp các hàm bỏ dấu đang lặp ở nhiều tệp thành một (ghi nợ kỹ thuật, không ai thấy trên màn hình).
- Danh mục vài chục dòng (loại giấy tờ, lý do điều phối, luật bán, xe…) không thêm ô tìm.

## 4. Loại việc
- [x] Bản 1a, 1b: việc nhỏ (giao diện, lọc trên dữ liệu người đó vốn đã được xem). Kiểm bằng bài kiểm cạnh luật lọc, kịch bản Chrome của màn và người đánh giá giao diện.
- [x] Bản 2: việc lớn (đổi lời gọi máy chủ của Nhật ký và Phiếu đăng ký) ⇒ có người kiểm độc lập. Không cần ADR: chỉ thêm điều kiện lọc trên dữ liệu vai đó đã được đọc, không đổi quyền, không đổi dữ liệu.
- Đối chiếu ba khung: quyền do máy chủ quyết giữ nguyên (lọc không mở thêm dữ liệu); một sự thật: luật lọc là hàm thuần ở `src/shared/`, màn hình chỉ gọi; đúng quy mô: lọc ở trình duyệt cho danh sách dưới vài nghìn dòng, chỉ Nhật ký và Phiếu đăng ký mới cần máy chủ. Kernel 18: không chạm dòng nào về dữ liệu, tiền, quyền.

## 5. Câu hỏi cho chủ
1. **Duyệt bản 1b và bản 2?** Khuyến nghị: duyệt cả hai, làm 1b trước (thấy ngay), bản 2 sau.
2. **Chữ của bốn nút lọc trạng thái tài khoản** chưa có trong bảng tham chiếu. Khuyến nghị: «Đang dùng», «Đã ngưng», «Chưa kích hoạt», «Bị khoá» (trùng chữ huy hiệu đang hiện trên từng dòng, nếu lệch thì lấy chữ huy hiệu).

## 6. Điều AI tự quyết (chủ bác được)
- Làm ngay bản 1a vì nhỏ, đảo ngược được và chủ đã bảo «thêm».
- Ô tìm tài khoản dùng nguyên chữ «Tìm (tên hoặc số điện thoại)» của Danh bạ, không đặt chữ mới.
- Mọi ô tìm mới đều tìm không dấu, không phân biệt hoa thường, bằng một hàm chung (`khopChuTim`).
- Lựa chọn lọc không lưu lên máy chủ; ô tìm không nhớ qua lần mở sau.

## Phụ lục: kết quả rà (chỉ đọc mã, 11/12/2026)
Bảng kiểm kê đủ từng màn (đang có gì, thiếu gì, lọc ở trình duyệt hay máy chủ) do một trợ lý chỉ đọc lập; số dòng «khi dùng thật» là ước lượng, chưa đo trên dữ liệu thật. Thành phần dùng lại: `thanhLoc()`, `truong()` ở `web/khung.ts`; nút `.vien[aria-pressed]`; `khopChuTim` ở `src/shared/loc-dich-vu-kho.ts`; khuôn lọc máy chủ có ngày, người, ô tìm: `veLichSu()` ở `web/tro-ly-cai-dat.ts`.
