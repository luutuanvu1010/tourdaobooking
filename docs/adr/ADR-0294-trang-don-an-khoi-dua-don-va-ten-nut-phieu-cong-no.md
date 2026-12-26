# ADR-0294 — Trang đơn: ẩn khối «Đưa đón» khi đơn không có đưa đón; nút của văn phòng tên «Phiếu công nợ»

- **Trạng thái:** **accepted 2026-12-26** — chủ dự án gõ trong khung trò chuyện của phiên nhập các PR của kho nhóm Tdbooking, nguyên văn: **«ba câu lượt 2c đều theo khuyến nghị»**, cho ba câu: (1) khối «Đưa đón» khi đơn không có đưa đón, khuyến nghị «ẩn khối. Phải thêm một trường vào dữ liệu đơn, nên cần bạn cho phép bài sổ vàng bỏ qua đúng trường đó; không số tiền nào đổi», nút «Điền thông tin của tôi» giữ chỗ cũ; (2) ảnh gửi khách của đơn đối tác, khuyến nghị «giữ như hiện nay»; (3) tên nút phiếu công nợ phía văn phòng, khuyến nghị «Phiếu công nợ». Văn bản này AI soạn SAU câu trả lời; mục đánh dấu (người soạn) là cách áp do AI chọn.
- **Loại:** hiển thị; hợp đồng API thêm một cờ tuỳ chọn. **Cửa:** hai chiều; không migration, không quyền, không tiền.
- **Số:** 0294 (26/12/2026: số lớn nhất ở mọi nhánh trên máy là 0293).
- **Quan hệ với quyết định cũ:** **sửa** ADR-0289 Đ4 ở vế tên nút của văn phòng (lúc đó chờ chủ quyết). **Giữ nguyên** ADR-0254 Đ3, ADR-0284 Đ5 (ảnh gửi khách), ADR-0222 (chỗ nút «Điền thông tin của tôi»).

## Quyết định

**Đ1 — Trang đơn ẩn khối «Đưa đón» khi đơn không có đưa đón.** (người soạn) Nghĩa là: đơn có dịch vụ, mọi dịch vụ là dịch vụ danh mục đang tắt đưa đón (theo nhóm hoặc ô riêng «Không đón»), và đơn không còn chặng nào. Đơn cũ còn chặng, hoặc có dịch vụ nhập tay, thì khối vẫn hiện để không giấu dữ liệu; đơn chưa xác nhận còn dịch vụ chưa chọn «Đón» hay «Không đón» cũng vậy, vì bước xác nhận còn đòi chọn. Máy chủ tính, gửi cờ `khongDuaDon` ở phản hồi của riêng trang đơn và chỉ khi đúng; biên nhận, sổ tiền, danh sách không đổi. Nhờ gửi hẹp như vậy, bài sổ vàng «đơn dấu 0 không đổi» **không phải bỏ qua trường nào**: lời cho phép của chủ không dùng tới.

**Đ2 — Ảnh gửi khách của đơn đối tác giữ như hiện nay.** Không nhập phần ảnh của PR 11.

**Đ3 — Nút mở «Phiếu công nợ với Tour Đảo» của văn phòng tên là «Phiếu công nợ»** (Kế toán, Quản trị, Quản trị hệ thống, Bán hàng làm thay). Tài khoản Đối tác giữ «Quét QR thanh toán» / «Xem phiếu công nợ» (ADR-0289 Đ4, Đ7).

## Đối chiếu

- **Oracle:** màn hình chỉ là cửa, sự thật do máy chủ tính (Oracle 1): cờ lấy từ cùng nguồn với chốt chặn đưa đón lúc lập đơn.
- **MWG:** màn chỉ hiện thứ dùng được cho đơn đó; từng bước nhỏ (T4).
- **Chọn:** một cờ ở một route, không thêm thành phần. Kernel 18: không đổi dòng nào.

## Được và mất

- **Được:** trang đơn vé không đưa đón ngắn hơn; mỗi nút một tên đúng việc.
- **Mất:** thêm một câu đọc khi mở đơn không có chặng. Bật lại đưa đón cho dịch vụ thì khối hiện lại ở cả đơn cũ.

## Tiêu chí nghiệm thu

1. Đơn chỉ có dịch vụ tắt đưa đón, không chặng: trang đơn không có khối «Đưa đón», ở mọi vai xem được đơn.
2. Đơn có ít nhất một dịch vụ có đưa đón, hoặc còn chặng cũ, hoặc dịch vụ nhập tay: khối hiện như trước.
3. Kế toán mở đơn đối tác đã xác nhận: nút tên «Phiếu công nợ», bấm mở phiếu như trước.
4. `npm test` xanh, bài sổ vàng không đổi.
