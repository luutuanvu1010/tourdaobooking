# ADR-0293 — Form lập đơn: ẩn dịch vụ ngừng bán đúng ngày đi; đơn mới không chọn ngày đã qua

- **Trạng thái:** **accepted 2026-12-26** — chủ dự án gõ trong khung trò chuyện của phiên nhập các PR của kho nhóm Tdbooking, nguyên văn: **«phương án nào cho ba câu của lượt 2b theo khuyến nghị,»**, cho ba câu: (1) dịch vụ ngừng bán theo ngày, khuyến nghị «ẩn khỏi ô chọn khi ngày đi trúng khoảng ngừng bán; máy chủ vẫn chặn như cũ»; (2) ngày khởi hành đã qua ở đơn mới, khuyến nghị «chặn ngay ở form; đơn chưa chọn ngày vẫn lưu nháp được»; (3) Bán hàng lập đơn có tự thành người phụ trách không, khuyến nghị «không, giữ điều bạn chốt 19/12». Văn bản này AI soạn SAU câu trả lời; mục đánh dấu (người soạn) là cách áp do AI chọn.
- **Loại:** đổi luật ở form lập đơn; hợp đồng API thêm một trường tuỳ chọn. **Cửa:** hai chiều; không migration, không quyền, không tiền.
- **Số:** 0293 (26/12/2026: số lớn nhất ở mọi nhánh trên máy là 0292).
- **Quan hệ với quyết định cũ:** **sửa** ADR-0220 Đ5 ở vế «Form lập đơn: dịch vụ vẫn hiện; báo lỗi của máy chủ khi lưu». **Giữ nguyên** ADR-0277 Đ1 điểm 4 (không mời ai thì ô người phụ trách để trống).

## Quyết định

**Đ1 — Ẩn khỏi ô chọn dịch vụ** khi ngày khởi hành đã chọn nằm trong khoảng «Ngừng bán theo ngày» của dịch vụ hoặc của nhóm. (người soạn) Chưa chọn ngày thì hiện hết. Người lập đơn, kể cả Đối tác, nhờ vậy nhận trước khoảng ngày ngừng bán (chỉ ngày, không ghi chú, không người đặt). Dịch vụ đã có trong đơn không bị gỡ khi đổi ngày; lúc lưu máy chủ báo lỗi như trước. Cổng thật vẫn ở máy chủ, mọi cửa ghi đơn. `GET /api/catalog/for-order` kèm khoảng ngày; danh mục chung không kèm.

**Đ2 — Đơn mới không nhận ngày khởi hành đã qua ở form**, (người soạn) cho mọi vai. Chưa chọn ngày thì vẫn lưu đơn chưa xác nhận được. Sửa đơn có sẵn không bị chặn. (người soạn) Chỉ là chặn sớm ở form: bước xác nhận vốn đã từ chối ngày đã qua ở máy chủ và cơ sở dữ liệu.

**Đ3 — Không nhập PR 9:** người lập đơn không tự thành người phụ trách.

## Đối chiếu

- **Oracle:** luật đúng nằm ở máy chủ và dữ liệu, form chỉ giúp chọn đúng (Oracle 3): cổng chặn ngừng bán và cổng xác nhận giữ nguyên.
- **MWG:** chặn tại nguồn (T3): người bán không thấy thứ không bán được ngày đó, đỡ lập xong mới báo lỗi.
- **Chọn:** dùng lại bảng khoảng ngày sẵn có, không thêm thành phần. Kernel 18: không đổi dòng nào.

## Được và mất

- **Được:** ít đơn bị từ chối lúc lưu; không gõ nhầm ngày đã qua.
- **Mất:** dịch vụ vắng khỏi ô chọn; form chỉ nói lý do khi khung chọn trống (nhóm đang mở, hoặc kết quả tìm, chỉ có dịch vụ ngừng bán ngày đó); không nhập bù được đơn của ngày đã qua qua form.

## Tiêu chí nghiệm thu

1. Chọn ngày trong khoảng ngừng bán: dịch vụ không có trong ô chọn; đổi sang ngày khác hoặc xoá ngày thì hiện lại.
2. Đơn mới có ngày hôm qua: bấm lưu báo lỗi, không tạo đơn. Không chọn ngày: lưu được đơn chưa xác nhận.
3. Sửa đơn nháp cũ mang ngày đã qua: lưu được như trước.
4. Gọi thẳng máy chủ với dịch vụ ngừng bán đúng ngày: vẫn bị từ chối.
