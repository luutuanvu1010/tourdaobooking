# Đề xuất sửa Hiến chương hệ thống: lệnh xoá vĩnh viễn được chạy trên hồ sơ con người

- **Ngày:** 2026-12-26. **Người soạn:** AI, phiên tourdao-sales (chỉ đề xuất; chưa ghi vào kho luật gốc).
- **Trạng thái:** chờ chủ dự án phê chuẩn đúng câu chữ ở A.2.
- **Lời chủ 2026-12-26, nguyên văn:** «không, xoá ở đây tức là giống như đơn hàng : xoá khỏi giao diện đồng thời có bước xoá hẳn khỏi thùng rác, áp dụng với cả 15 loại dữ liệu»; rồi, sau khi được báo nhật ký cũ sẽ mất tên người: «sửa luật gốc để đảm bảo thực thi kế hoạch được».
- **Nền so chữ:** kho `master-project-framework`, tag `v4.0.0` (Hiến pháp v6.0.0, Hiến chương v4.0.0).
- **Phần A** cho kho luật gốc. **Phần B** chỉ cho tourdao-sales, đi cùng [ADR-0291](../../adr/ADR-0291-xoa-han-moi-loai-du-lieu-da-xoa.md).

## Phần A. Đề xuất cho kho luật gốc

### A.1 Tóm tắt

Hiến pháp N5 không cấm riêng con người; chỗ cấm nằm ở Hiến chương 4.5 và 5.5. Đề xuất cho lệnh xoá vĩnh viễn chạy cả trên hồ sơ người đã nghỉ, với bốn giới hạn riêng. Sáu điều kiện của N5 giữ nguyên, nhất là điều kiện (2): còn dữ liệu đang dùng trỏ tới người đó thì từ chối.

### A.2 Chữ đề xuất

**Hiến chương 4.5.** Hiện là:

> 4.5 Con người tách khỏi tài khoản đăng nhập và khỏi quan hệ làm việc. Nghỉ việc là đóng vai và ngưng tài khoản, không xoá người.

đổi thành:

> 4.5 Con người tách khỏi tài khoản đăng nhập và khỏi quan hệ làm việc. Nghỉ việc là đóng vai và ngưng tài khoản, không xoá người. Ngoại lệ có tên duy nhất là lệnh xoá vĩnh viễn nêu ở 5.5, khi đủ bốn giới hạn: (a) mọi vai của người đó đã đóng, tài khoản đăng nhập đã ngưng và không còn phiên nào; (b) không phải người đang chạy lệnh, không phải người cuối cùng giữ vai cao nhất; (c) dòng tài khoản giữ lại mã, mọi thông tin đăng nhập bị xoá và tài khoản không bao giờ mở lại được; (d) nhật ký giữ nguyên mã của người đó, nơi hiện tên thì hiện một nhãn chung cho người đã xoá, và người chạy lệnh được báo trước điều này trong từng lần chạy.

**Hiến chương 5.5.** Hiện là:

> Lệnh đó không bao giờ chạm dòng sổ của bản ghi khác, nhật ký hay sổ ghi việc xoá, và không xoá con người đã từng có quan hệ làm việc hay đã từng là người thao tác trong nhật ký (4.5 giữ nguyên).

đổi thành:

> Lệnh đó không bao giờ chạm dòng sổ của bản ghi khác, nhật ký hay sổ ghi việc xoá, và chỉ xoá con người đã từng có quan hệ làm việc hay đã từng là người thao tác trong nhật ký khi đủ bốn giới hạn ở 4.5.

Hiến pháp, và các câu khác của Hiến chương (5.12, 5.20, 5.24, 5.26): không đổi chữ.

### A.3 Phân loại và lịch

Thay đổi lớn, nới một điều cấm (9.3): Hiến chương v4.0.0 lên v5.0.0; tag kho đề xuất `v5.0.0`, chủ đặt. Điều 9.2 đòi 7 ngày cân nhắc, không có lý do an toàn khẩn cấp để rút ngắn; bỏ mốc này là quyết định của chủ, phải nói rõ cho lần này.

### A.4 Rủi ro mới (9.4) và cách giảm

| Rủi ro | Giảm bằng |
|---|---|
| Nhật ký cũ không còn cho biết tên người làm | mã người còn trong nhật ký và sổ ghi việc xoá; bản sao lưu cũ còn tên tới khi hết hạn giữ. **Đây là chỗ nới thật** |
| Người có quyền xoá dấu vết của đồng phạm hay của chính mình | không xoá được chính mình; nhật ký của lần xoá ghi ai chạy; còn dữ liệu đang dùng (lần thu, món nợ, đơn) trỏ tới thì từ chối |
| Mất hồ sơ lao động, thuế thu nhập phải lưu | N5 (5): hồ sơ thuế và hợp đồng còn hạn lưu vẫn không bị xoá |
| Xói mòn: nới lần thứ ba trong một tháng cho cùng một lệnh | vẫn một lệnh có tên; sáu điều kiện N5 không đổi |

### A.5 Phương án đã loại

1. **Giữ luật:** người từng thao tác chỉ ẩn. Người soạn khuyến nghị; chủ không chọn.
2. **Xoá cả mã người trong nhật ký.** Loại: phá N5 (3), nhật ký không bao giờ bị sửa.
3. **Chép tên vào sổ ghi việc xoá.** Loại: N5 (3) cấm sổ đó ghi nội dung đã xoá, và như vậy thì không còn là xoá hẳn.

## Phần B. Riêng tourdao-sales

1. Áp cho hồ sơ người trong 15 loại của ADR-0291. **Tài khoản** không phải loại riêng: xoá hẳn hồ sơ của người có tài khoản thì tài khoản của họ, đã ở «Dữ liệu đã xoá», bị ghi rỗng cùng lô.
2. Nhãn chung: «Người dùng đã xoá» (thêm vào bảng tham chiếu chữ).
3. Hộp xác nhận nêu: «Nhật ký cũ của người này sẽ hiện «Người dùng đã xoá».»
4. Tài khoản gốc, hồ sơ công ty chủ: luôn từ chối.
5. Nhật ký cũ có dòng đã ghi sẵn họ tên trong nội dung; các dòng đó giữ nguyên.
6. Bản sao luật trong dự án vẫn là v2.3.0, nâng ghim sau, như ADR-0288 và 0291.

## Câu duyệt mẫu

«Duyệt câu chữ sửa Hiến chương 4.5 và 5.5 ngày 26/12, áp dụng ngay không chờ 7 ngày.»
