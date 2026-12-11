# Đặc tả ngắn: phủ nốt sửa, xoá, ngưng cho mọi loại dữ liệu nhập vào

> Ngày 11/12/2026. Trạng thái: **chủ đã chọn ba câu ở mục 5** — 11/12/2026, trả lời «Theo khuyến nghị» (bấm nút trả lời), tức 1(a), 2(a), 3(a). Quyết định kiến trúc: ADR-0267 (đang đề xuất, chờ câu duyệt riêng). Lời chủ 11/12: «cho phép Quản trị hệ thống, Quản trị được phép xóa một số bản ghi như: Danh bạ, xe, giấy tờ… Tóm lại tất cả những dữ liệu gì nhập vào đều có cơ chế cho phép sửa, cập nhật, xóa, đình chỉ». Nối tiếp ADR-0238, ADR-0240, ADR-0247, ADR-0264 (không thay điều nào).

## 1. Việc gì, cho ai, vì sao

Hiện trạng (rà mã bản chính 11/12, chưa bấm thử trên bản chạy thật): mười ba loại đã có nút «Xoá» vào «Dữ liệu đã xoá» và khôi phục được, gồm đơn hàng, hồ sơ khách / đại lý / đối tác, tài khoản, dịch vụ, vai trò đối tác, cấp độ đại lý, mức hoa hồng, xe, giấy tờ xe, giấy tờ của người và của tổ chức, địa điểm, phiếu đăng ký. Hai chỗ còn hụt so với lời chủ:

- **Quản trị chưa tự xoá được.** Nút «Xoá» chỉ hiện với người có «Quyền xoá». Quản trị hệ thống luôn có; Quản trị chỉ có khi Quản trị hệ thống bật công tắc «Quyền xoá» cho vai Quản trị (ADR-0240, lúc phát hành công tắc tắt).
- **Một số loại chưa có «Xoá»:** chuyến xe, điểm đến, khu vực địa điểm, nhóm dịch vụ và đặc điểm dịch vụ, liên hệ và quan hệ của hồ sơ (cũng chưa có sửa riêng), tài khoản nhận tiền của hồ sơ, góp ý / báo lỗi.

Việc này phủ nốt hai chỗ đó, dùng lại đúng khuôn đang chạy: xoá là ẩn khỏi mọi màn, khôi phục được, có ghi nhật ký, còn đang được dùng thì máy chủ báo «còn vướng» và không cho xoá.

## 2. Xong khi

- Quản trị (sau khi công tắc bật) mở một xe đã ngừng dùng, bấm «Xoá», xe rời danh sách; Quản trị hệ thống mở «Dữ liệu đã xoá», bấm «Khôi phục», xe trở lại.
- Quản trị mở một chuyến xe đã huỷ, bấm «Xoá», chuyến rời danh sách. Chuyến đang chạy hoặc còn khách: không có nút, gọi thẳng máy chủ thì bị từ chối kèm lý do.
- Quản trị mở hồ sơ, sửa được một dòng liên hệ ghi sai, hoặc xoá dòng đó.
- Nhân viên Bán hàng không có «Quyền xoá»: không thấy nút «Xoá» ở bất kỳ loại nào.
- Mỗi loại mới có bài kiểm: người không có quyền bị từ chối; bản ghi đã xoá không còn lộ ở màn nào; khôi phục trả về đúng trạng thái trước khi xoá.

## 3. Không làm lần này

- **Xoá mất hẳn.** Mọi «Xoá» vẫn là ẩn và khôi phục được (Hiến chương 5.5; muốn xoá mất hẳn phải sửa Hiến pháp).
- **Sổ tiền** (khoản thu, khoản nộp, dòng sổ, quyết toán): ghi sai thì ghi dòng đảo, không sửa, không xoá (Hiến chương 4.2). **Nhật ký** không bao giờ xoá.
- **Vé đã cấp** (đã có huỷ vé), **thông báo đã gửi** (đã có thu hồi).
- Đơn đã có tiền vẫn chỉ Quản trị hệ thống xoá được (ADR-0238).

## 4. Loại việc

- [x] Việc lớn (dữ liệu, quyền) ⇒ có người kiểm độc lập.
- Cần ADR: có, một ADR ngắn theo khuôn ADR-0247, có đoạn Đối chiếu. Sơ bộ: Oracle và MWG đều giữ bản ghi, đóng hiệu lực thay cho xoá thật, quyền xoá do máy chủ quyết theo vai; cách đang làm khớp cả hai, nên chỉ mở rộng số loại, không đổi cơ chế.
- Chạm Kernel 18: dòng dữ liệu, quyền, dấu vết (ghi cụ thể trong ADR).

## 5. Câu hỏi cho chủ

1. **Quản trị có «Quyền xoá» bằng cách nào?** (a) Khuyến nghị: bạn bật công tắc «Quyền xoá» cho vai Quản trị trên Nền tảng. Có sẵn, không cần sửa mã, tắt lại được. (b) Sửa luật để Quản trị luôn có, không tắt được: phải thay một điều của ADR-0240.
2. **Đợt này phủ những loại nào?** (a) Khuyến nghị: bảy loại ở mục 1. (b) Thêm cả các bảng có ngày hiệu lực (giá theo mùa, mức riêng, luật bán, phí đơn): các bảng này đã có «kết thúc», xoá thêm dễ làm đơn cũ mất căn cứ tính tiền, nên tôi khuyên để sau.
3. **Ai được «Khôi phục»?** (a) Khuyến nghị: giữ như nay, chỉ Quản trị hệ thống, để một người xoá nhầm không tự che. (b) Cho cả Quản trị.

## 6. Điều AI tự quyết (chủ bác được)

- Điều kiện xoá từng loại theo khuôn cũ: phải ngưng / huỷ / kết thúc trước, còn được dùng thì chặn.
- Hộp xác nhận «Xoá» dùng đúng một câu chủ đã chốt 3/12; lý do xoá không bắt buộc.
- Chia hai bản phát hành: bản một là chuyến xe, điểm đến, khu vực, nhóm và đặc điểm dịch vụ; bản hai là liên hệ, quan hệ, tài khoản nhận tiền của hồ sơ, góp ý.
- Chưa kiểm: công tắc «Quyền xoá» của vai Quản trị trên bản chạy thật hiện đang bật hay tắt.
