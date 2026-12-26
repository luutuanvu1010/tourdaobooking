# Đề xuất sửa Hiến pháp và Hiến chương hệ thống: lệnh xoá vĩnh viễn được chạm tiền và được giao thêm một vai

- **Ngày:** 2026-12-26. **Người soạn:** AI, phiên tourdao-sales (chỉ đề xuất; không phê chuẩn, không ghi vào kho luật gốc).
- **Trạng thái:** **chủ dự án phê chuẩn 2026-12-26**, nguyên văn: «thay đổi ngay và áp dụng trên luật gốc mà không cần chờ 7 ngày, duyệt quyết định». Mốc 7 ngày (9.2) không giữ, theo quyết định của chủ, cho riêng lần này. Đã chép vào nhánh `xoa-han-co-tien` của kho luật gốc; các câu về chờ 7 ngày ở A.3 và Phần B là lịch sử.
- **Lời chủ dự án 2026-12-26, nguyên văn:** «1- xoá ở thùng rác là xoá hẳn mọi dấu vết (ngoại trừ nhật ký) , xoá luôn tiền liên quan đến hệ thống, coi như nó chưa từng tồn tại, cần sửa hiến pháp thì sửa , 2- Mọi đơn kể cả đơn có tiền». Người được chạy, cùng ngày: «cho phép Toàn quyền hoặc Quản trị».
- **Nền so chữ:** kho `master-project-framework`, tag `v3.0.0` (Hiến pháp v5.0.0, Hiến chương hệ thống v3.0.0), đọc trên GitHub 26/12.
- **Phần A** chép nguyên sang `specs/inbox/` của kho gốc. **Phần B** chỉ cho tourdao-sales. Quyết định đi kèm: [ADR-0288](../../adr/ADR-0288-xoa-han-don-tu-du-lieu-da-xoa-ke-ca-don-co-tien.md).

## Phần A. Đề xuất cho kho luật gốc

### A.1 Tóm tắt

Bản 5.0.0 cho một lệnh xoá vĩnh viễn có tên, chỉ vai cao nhất chạy, không chạm sổ. Đề xuất này nới hai chỗ: chủ dự án được chỉ định thêm đúng một vai; và lệnh được xoá phần tiền thuộc riêng bản ghi khi người chạy xác nhận không còn nghĩa vụ lưu giữ trong hệ thống. Bốn điều kiện còn lại giữ nguyên.

### A.2 Chữ đề xuất

**Hiến pháp, N5, phần Ranh giới, điều kiện (1).** Hiện là:

> (1) Chỉ người giữ vai cao nhất do chủ dự án chỉ định được chạy lệnh, xác nhận lại danh tính ngay trước mỗi lần chạy; tác nhân tự động và AI không được chạy.

đổi thành:

> (1) Chỉ người giữ vai cao nhất, và nhiều nhất một vai quản trị khác do chủ dự án chỉ định trong bản ghi quyết định, được chạy lệnh, xác nhận lại danh tính ngay trước mỗi lần chạy; tác nhân tự động và AI không được chạy.

**Hiến pháp, N5, phần Ranh giới, điều kiện (5).** Hiện là:

> (5) Không xoá phần mà nghĩa vụ pháp lý với bên ngoài còn bắt giữ (sổ, bút toán, chứng từ kế toán, thuế, hợp đồng) khi chưa hết thời hạn lưu giữ do người có chuyên môn xác nhận.

đổi thành:

> (5) Phần tiền của bản ghi (dòng sổ, bút toán, chứng từ) chỉ bị xoá khi thuộc riêng bản ghi đó, và người chạy lệnh xác nhận, trong từng lần chạy, rằng phần đó không thuộc nghĩa vụ lưu giữ theo pháp luật hoặc đã được lưu ở nơi khác; lời xác nhận đi vào sổ ghi việc xoá. Phần tiền còn dính với bản ghi khác không bị xoá thì lệnh từ chối. Hồ sơ thuế và hợp đồng vẫn không bị xoá khi chưa hết thời hạn lưu giữ do người có chuyên môn xác nhận.

**Hiến chương hệ thống, 5.5.** Bốn chỗ đổi:

1. Hiện là «…, chỉ trên đối tượng không còn phần nào thuộc điều kiện (5) của phần đó.», đổi thành:
   > …, chỉ trên đối tượng thoả điều kiện (5) của phần đó.
2. Hiện là «xoá các dòng phụ thuộc thuộc riêng bản ghi theo danh sách khai sẵn», đổi thành:
   > xoá các dòng phụ thuộc thuộc riêng bản ghi, gồm cả dòng sổ và điều chỉnh của riêng nó, theo danh sách khai sẵn
3. Hiện là «Lệnh đó không bao giờ chạm sổ, nhật ký, điều chỉnh hay sổ ghi việc xoá», đổi thành:
   > Lệnh đó không bao giờ chạm dòng sổ của bản ghi khác, nhật ký hay sổ ghi việc xoá
4. Hiện là «Ngoại lệ có tên của hai câu trên, và của câu «không sửa và không xoá» ở 4.2a», đổi thành:
   > Ngoại lệ có tên của hai câu trên, của câu «Sổ, nhật ký và điều chỉnh là chỉ-thêm» (chỉ cho sổ và điều chỉnh, không cho nhật ký), và của câu «không sửa và không xoá» ở 4.2a

**Hiến chương hệ thống, 5.14.** Thêm vào cuối:

> Lệnh xoá vĩnh viễn nêu ở 5.5 được xoá dòng thuộc kỳ đã khoá; sổ ghi việc xoá phải ghi rõ kỳ bị chạm.

**Hiến chương hệ thống, 4.2a.** Không đổi chữ: câu trỏ về 5.5 đã có.

### A.3 Phân loại và lịch

Thay đổi lớn, nới một điều cấm (9.3): Hiến pháp v5.0.0 lên v6.0.0, Hiến chương v3.0.0 lên v4.0.0, tag kho do chủ đặt. 7 ngày cân nhắc kể từ ngày ghi nhận; không có lý do an toàn khẩn cấp để rút ngắn. Ghi CHANGELOG trước khi có hiệu lực (9.6), không hồi tố (9.5).

### A.4 Rủi ro mới (9.4) và cách giảm

| Rủi ro | Giảm bằng |
|---|---|
| Xoá nhầm chứng từ pháp luật buộc lưu | lời xác nhận từng lần, có tên người và nằm trong sổ xoá. **Chỉ là lời khai, máy không kiểm được** |
| Dùng lệnh để che gian lận tiền | nhật ký và sổ ghi việc xoá không xoá được; phải qua bước đưa ra khỏi sử dụng trước |
| Số liệu kỳ đã khoá, báo cáo đã in không còn khớp | sổ ghi việc xoá ghi kỳ bị chạm |
| Bỏ đòi hỏi «người có chuyên môn xác nhận» cho sổ và chứng từ kế toán | thuế và hợp đồng vẫn giữ đòi hỏi đó; phần sổ dựa vào lời người chạy, **đây là chỗ nới thật** |
| Thêm vai thì thêm tài khoản có thể bị chiếm; luật giới hạn số vai, **không giới hạn số người** giữ vai đó | xác nhận lại danh tính mỗi lần; dự án tự quyết ai được cấp vai |
| Sai số tiền của bản ghi khác | từ chối khi còn dính bản ghi khác |
| Xói mòn: nới lần thứ hai trong một tháng cho cùng một lệnh | vẫn đúng một lệnh có tên; mọi đường khác vẫn cấm |

### A.5 Phương án đã loại

1. **Giữ bản 5.0.0:** chỉ vai cao nhất xoá, chỉ bản ghi không có tiền. Loại vì trái lời chủ 26/12.
2. **Chỉ ẩn thêm một lớp, dữ liệu còn trong máy.** Loại vì chủ chọn xoá hẳn.
3. **Ghi dòng đảo cho tiền về 0 rồi giữ sổ.** Đúng 4.2a và 5.5 hiện hành, nhưng còn dấu vết trong sổ, trái «coi như nó chưa từng tồn tại».
4. **Bỏ hẳn điều kiện (5).** Loại vì mất luôn chỗ nhắc nghĩa vụ pháp lý.

### A.6 Điều chủ chốt khi phê chuẩn

Đọc 9.4 theo tiền lệ 4.0.0 và 5.0.0 (nới được khi đã nêu rủi ro mới); nhận rằng điều kiện (5) mới dựa vào lời khai của người chạy.

## Phần B. Riêng tourdao-sales

1. **Ghi nhận:** sau khi chủ duyệt tạm, chép Phần A vào `specs/inbox/` ở kho gốc. Ngày lần lưu đó là ngày 0. Việc của phiên ở kho gốc; chủ tự đẩy lên GitHub.
2. **Sau 7 ngày:** chủ phê chuẩn, kho gốc sửa chữ, ghi CHANGELOG, chủ gắn tag.
3. **Nâng ghim:** dự án còn ghim Hiến pháp v2.3.0. Luật mới chỉ áp cho dự án khi nâng ghim, mỗi lần nâng ghim chủ duyệt.
4. **Phần I `docs/ARCHITECTURE.md`** 5.5 (và điều khoá kỳ tương ứng) phải trỏ về ngoại lệ này trong chính lần nâng ghim.
