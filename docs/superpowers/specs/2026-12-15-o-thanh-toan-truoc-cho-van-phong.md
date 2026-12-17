# Đặc tả ngắn — Ô thanh toán trước cho văn phòng ở màn Tạo đơn

> Ngày 2026-12-15. Trạng thái: **chủ đã trả lời ba câu 17/12** (nguyên văn ở mục 7); quyết định kèm theo: ADR-0274 (đề xuất). Lời chủ 15/12: «thêm lại ô thanh toán trước cho văn phòng khi tạo đơn». Mẫu: `MAU-DAC-TA-NGAN.md`.

## 1. Việc gì, cho ai, vì sao
Nhân viên văn phòng lập đơn mà khách đã đưa tiền trước thì hôm nay phải lưu đơn, xác nhận đơn, rồi mới vào trang đơn bấm «Nhập khoản thu». Ô đã bị bỏ ngày 26/10 theo ADR-0135 Đ8 (tiền chỉ vào sổ sau khi đơn xác nhận). Việc này trả lại một ô để ghi số tiền ấy ngay lúc lập đơn, mà vẫn giữ luật «đơn nháp không ghi thu» (ADR-0135 Đ7).

Cách làm đề xuất: dùng lại đúng khuôn của ô «Khách đặt cọc cho đối tác» (ADR-0159). Khi đơn còn nháp, số gõ vào chỉ là **số khai**, chưa vào sổ. Khi đơn được xác nhận, máy chủ sinh khoản thu trong **cùng lần ghi** với việc xác nhận; từ đó mọi nơi đọc từ sổ.

## 2. Xong khi (ví dụ nhìn thấy được)
- Nhân viên Bán hàng mở Tạo đơn, bước Thanh toán thấy ô mới. Đơn 2 người lớn × 450.000 đ = 900.000 đ, gõ 300.000 đ ⇒ Tóm tắt hiện «Khách còn phải trả 600.000 đ». Lưu nháp: trang đơn hiện số 300.000 đ kèm chữ «chờ xác nhận», thẻ Thanh toán chưa có khoản thu nào.
- Bấm «Xác nhận đơn»: thẻ Thanh toán có đúng một khoản thu 300.000 đ, còn lại 600.000 đ. Bấm lại hay tải lại không sinh khoản thứ hai.
- Gõ 1.000.000 đ cho đơn 900.000 đ ⇒ báo ngay tại ô, không lưu được.
- Đơn nháp bị huỷ hoặc xoá trước khi xác nhận ⇒ sổ không có khoản thu nào.
- Quyền: mọi tài khoản văn phòng lập được đơn đều thấy ô. Tài khoản Đối tác không thấy ô này (họ vẫn dùng ô «Khách đặt cọc cho đối tác» theo công tắc sẵn có). Máy chủ kiểm lại, không tin màn hình.
- Đơn chọn «Trả lúc check-in» ⇒ ô ẩn, như ô cọc của đối tác.

## 3. Không làm lần này
- Không cho ghi thu lên đơn nháp (Đ7 giữ nguyên). Không mở lại mã QR cho đơn nháp.
- Không đổi ô và luật cọc của Đối tác. Không đổi nút «Nhập khoản thu» ở trang đơn.
- Không thêm công tắc bật / tắt cho ô mới.

## 4. Loại việc
- [x] Việc lớn (tiền; có thể thêm cột dữ liệu tuỳ câu 2) ⇒ có người kiểm độc lập, chạy cả bộ thử API.
- Cần ADR: **có**. ADR mới sửa một phần ADR-0135 Đ8 (trả lại ô) và mở rộng ADR-0159 (số khai cho cả đơn văn phòng). ADR-0135 từng bác phương án «giữ ô, ghi sau xác nhận» vì sợ người lập tưởng đã ghi; ADR-0159 sau đó đã làm đúng cách này cho Đối tác với chữ «chờ xác nhận», nên lý do bác không còn đứng.
- Đối chiếu: Oracle và Hiến chương đòi tiền chỉ vào sổ qua một lệnh, cùng lô với dấu vết ⇒ số khai rồi sinh khoản thu lúc xác nhận là đúng; ghi thu thẳng lên nháp thì trái. MWG: một hàm cho một số tiền ⇒ dùng lại hàm sinh khoản thu sẵn có, không viết đường thứ hai. Kernel 18: chạm dòng tiền và dòng dấu vết; tờ khai không đổi.

## 5. Câu hỏi cho chủ
1. **Tiền vào sổ lúc nào?** (a) *Khuyến nghị:* số khai khi nháp, thành khoản thu lúc xác nhận — giữ luật cũ, đơn nháp bị bỏ không để lại tiền treo. (b) Ghi thu ngay khi lưu nháp như trước 26/10 — nhanh hơn một bước nhưng mở lại lỗ «nháp có tiền rồi bị huỷ».
2. **Ghi ai thu, bằng gì?** (a) *Khuyến nghị:* dưới ô có hai lựa chọn «Tiền mặt, tôi đang giữ» và «Chuyển khoản vào tài khoản Công ty» — sổ đúng ngay từ đầu, nhân viên không bị ghi nợ oan; cần thêm cột dữ liệu. (b) Chỉ một ô số tiền, máy coi là tiền mặt người lập đang giữ; khách chuyển khoản thì sau đó phải sửa khoản thu — làm nhanh hơn, không thêm cột, nhưng dễ sai sổ.
3. **Tên ô?** (1) *Khuyến nghị:* «Khách thanh toán trước» (đúng chữ bạn dùng); (2) «Khách trả trước»; (3) «Khách đặt cọc».

## 6. Điều AI tự quyết (chủ bác được)
- Ô chỉ dành cho người lập không giữ quyền Đối tác; tài khoản vừa văn phòng vừa Đối tác giữ ô của Đối tác như hôm nay.
- Số khai không vượt tổng đơn; sửa được khi đơn còn nháp; khoá sau khi xác nhận.
- Với lựa chọn chuyển khoản, khoản thu sinh ra đi theo đúng luật hiện có của khoản thu chuyển khoản (chưa kiểm chi tiết luật này; kiểm ở bước kế hoạch).
- Chưa kiểm: đơn văn phòng phải «Gửi xác nhận» cho người kiểm vé thì ai bấm xác nhận cũng sinh khoản thu ghi tên người lập, như ô của Đối tác.

## 7. Lời chốt của chủ (17/12) — thắng các mục trên nếu lệch
Nguyên văn: «1- Tiền vào sổ lúc xác nhận đơn, 2- Tôi thu tiền mặt, (vì công ty không thu giùm đối tác nữa nên không thể có ô chuyển vào tài khoản công ty) , 2- Khách thanh toán trước».
- Câu 1: phương án (a) — số khai khi nháp, thành khoản thu lúc xác nhận.
- Câu 2: chỉ tiền mặt do người lập thu; không có lựa chọn chuyển khoản ⇒ không thêm cột dữ liệu.
- Câu 3: tên ô «Khách thanh toán trước».
