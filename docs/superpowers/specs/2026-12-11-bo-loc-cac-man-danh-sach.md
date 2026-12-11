# Đặc tả ngắn: bộ lọc và ô tìm cho các màn danh sách (11/12/2026)

> Theo mẫu `MAU-DAC-TA-NGAN.md`. Chủ giao 11/12/2026: «kiểm lại giao diện, thêm những bộ lọc cần thiết để người dùng dễ dàng lọc và tìm dữ liệu». Trạng thái: **bản 1a, 1b đã làm (chủ duyệt 11/12/2026: «Duyệt, làm 1b trước»); bản 2 đã làm phần Nhật ký; phần Phiếu đăng ký làm hẹp hơn đặc tả, xem ghi chú cuối tệp**.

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

## Ghi chú thi công bản 1b (11/12/2026)
- Làm đúng sáu màn. Ba chỗ làm gọn hơn chữ đặc tả, chủ bác được: «Địa điểm» dùng MỘT ô tìm khớp cả tên, loại, khu vực, địa chỉ thay cho hai ô chọn; «Cấp độ đại lý» mở rộng ô tìm sang tên vai trò và tên cấp thay cho nút lọc theo cấp, và KHÔNG thêm nút «Đang bật Trả sau» (màn «Hạn mức trả sau» đã liệt kê đúng nhóm đó, nay có ô tìm); «Quản lý tài khoản» lọc trạng thái bằng một ô chọn, nhãn lấy theo huy hiệu đang hiện («Ngưng», «Bị khoá đăng nhập») thay cho chữ đề nghị ở câu 2.
- «Dữ liệu đã xoá» tìm cả theo người xoá và lý do (chữ đã có trên dòng).
- Ô tìm của các màn này lọc trên dòng đã vẽ bằng một hàm chung `web/loc-dong.ts`; luật so chữ vẫn là `khopChuTim`.
- Bài Hướng dẫn «Đối chiếu vé Tour Đảo» và «Xem đối tác đang nợ Trả sau» thêm một câu về ô tìm.

## Ghi chú thi công bản 2 (11/12/2026, chủ: «Làm đợt 2»)
- **Nhật ký:** máy chủ nhận thêm ba điều kiện chỉ thu hẹp: «Từ ngày», «Đến ngày» (ngày dân sự giờ Việt Nam, đổi sang mốc lưu bằng `vnLocalToIso`; «đến» tính hết ngày) và «Người thao tác» (chữ khớp tên NGƯỜI LÀM, khác ô tìm chung vốn khớp cả người bị tác động). Lọc trong SQL trước giới hạn số dòng, cộng dồn với lớp giấu thao tác im lặng và lớp giấu dòng thương mại; quyền xem trang không đổi. Bài kiểm: `src/modules/audit/loc-ngay-nguoi.test.ts`. Người thao tác là ô gõ tên, không phải ô chọn người (không cần gọi sang phân hệ tài khoản).
- **Phiếu đăng ký đối tác: KHÔNG làm tìm ở máy chủ theo tên, số điện thoại.** Hàng chờ chỉ trả mã, loại, mốc; tên hồ sơ chỉ tới người giữ quyền xem Danh bạ (ADR-0207 Đ4, mã ở `src/modules/dang-ky/xac-minh-route.ts`); cho tìm theo tên hay số ở máy chủ sẽ thành lối dò dữ liệu cá nhân cho người không được xem hồ sơ. Đây là đổi phạm vi dữ liệu nên phải do chủ quyết bằng ADR, AI không tự làm (CLAUDE.md §3). Đã làm phần an toàn: một ô tìm lọc trên các dòng đã tải của cả hai danh sách theo chữ đang hiện (mã phiếu, vai trò, trạng thái; tên hồ sơ chỉ ở dòng của người vốn được xem).
- **Còn hở:** phiếu vượt trần 200 mỗi hàng vẫn không với tới được. Hôm nay hàng chờ chưa gần trần (chưa đo trên bản chạy thật). Cách vá không lộ dữ liệu: máy chủ nhận lọc theo trạng thái và tìm theo mã phiếu; chưa làm, chờ chủ chọn.
- **Sau kiểm độc lập và chấm giao diện (không có phát hiện chặn hay nặng):** thanh lọc Nhật ký cho cả năm ô mang nhãn để thẳng hàng; khoảng ngày ngược báo rõ cách sửa và bỏ danh sách cũ; Phiếu đăng ký ẩn ô tìm khi chưa có phiếu. Giới hạn đã biết, để nguyên: ô «Người thao tác» và ô tìm chung của Nhật ký so chữ ở máy chủ nên phải gõ có dấu, và không khớp dòng do máy tự làm («Hệ thống (tự động)»).
