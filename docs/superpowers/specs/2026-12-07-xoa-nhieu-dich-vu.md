# Xoá nhiều dịch vụ một lần

> Đặc tả ngắn, **chủ duyệt 07/12/2026**, nguyên văn «Duyệt cả hai» (câu 1: chỉ Quản trị hệ thống; câu 2: đổi câu hộp xoá cho mọi hộp xoá). Chủ giao 07/12, nguyên văn: «Có, làm tiếp», trả lời câu «Làm thêm nút xoá nhiều dịch vụ một lần không?» sau khi bản 3.75 (ADR-0242) lên production. Khuôn theo việc đã duyệt `2026-12-05-xoa-nhieu-don.md`.

## 1. Việc gì, cho ai, vì sao
Bản 3.75 chỉ cho xoá từng dịch vụ một, bằng nút «Xoá» trên mỗi dòng. Màn «Dịch vụ & giá» đã có ô tick chọn nhiều dịch vụ, nhưng thanh chọn nhiều hiện chỉ có nút «Chuyển N dịch vụ» sang nhóm khác. Việc này thêm một nút để xoá các dịch vụ đã chọn trong một lượt. Dịch vụ nào bị chặn thì máy bỏ qua và nói lại lý do.

## 2. Xong khi
- Quản trị hệ thống mở «Dịch vụ & giá», tick 3 dịch vụ (2 dịch vụ sạch, 1 dịch vụ còn đơn nháp), rồi bấm «Xoá 3 dịch vụ». Hộp «Xoá 3 dịch vụ?» hiện ra, có một ô lý do dùng chung, không bắt buộc. Bấm «Xoá» thì thấy «Đã xoá 2 dịch vụ. Bỏ qua 1 dịch vụ», kèm tên dịch vụ bị bỏ qua và lý do «còn vướng» giống câu của nút xoá lẻ.
- Hai dịch vụ đã xoá rời danh sách, vào «Dữ liệu đã xoá», khôi phục được như xoá lẻ. Mỗi dịch vụ có dòng nhật ký riêng. Dịch vụ bị bỏ qua vẫn đang bán.
- Quyền (câu 1): **chỉ Quản trị hệ thống** thấy nút. Quản trị, người chỉ có «Quyền xoá» và Bán hàng không thấy nút. Gọi thẳng máy chủ theo kiểu xoá nhiều thì bị từ chối; nút xoá lẻ của họ vẫn như hôm nay.
- Chọn quá 50 dịch vụ thì nút báo «Tối đa 50 dịch vụ một lần» và không gửi, giống nút chuyển nhóm.
- Mất mạng giữa chừng thì máy dừng, báo dịch vụ nào đã xoá, dịch vụ nào chưa rõ, dịch vụ nào chưa thử.
- Đạt kịch bản Chrome ở khổ 390 và 1280.

## 3. Không làm lần này
Không xoá hẳn khỏi cơ sở dữ liệu. Không khôi phục nhiều dịch vụ một lượt. Không đụng tới dịch vụ nằm trong đơn đã lập (đơn giữ giá cũ như hôm nay). Không gỡ phần mã đồng bộ Sheet cũ (việc của lần phát hành sau theo ADR-0242).

## 4. Loại việc
- [x] **Việc lớn** (quyền, xoá dữ liệu), nên có người kiểm độc lập và người chấm giao diện.
- Lệnh xoá dịch vụ (`POST /api/catalog/:code/xoa`) nhận thêm cờ «xoá trong lượt nhiều dịch vụ». Có cờ thì máy chủ đòi ô quyền xoá nhiều. Không có cờ thì lệnh chạy y như cũ.
- Không cần ADR: thay đổi chỉ siết thêm, dịch vụ xoá vẫn khôi phục được, và không có migration.
- Kernel 18: chạm dòng 4 (quyền) và dòng 12 (nhật ký); soát lại tờ khai khi thi công.

## 5. Câu hỏi cho chủ (đã trả lời 07/12: «Duyệt cả hai», theo khuyến nghị)
1. **Ai được xoá nhiều dịch vụ?** Khuyến nghị: chỉ Quản trị hệ thống, giống luật xoá nhiều đơn, dùng chung ô quyền xoá nhiều. Lý do: xoá một lượt sai thì ảnh hưởng rộng, nên giữ cho quyền cao nhất như chủ đã chốt cho đơn ngày 5/12. Phương án khác: thêm người có «Quyền xoá». Phương án này rộng hơn, và người có «Quyền xoá» hiện chưa được xoá nhiều đơn.
2. **Sửa câu «Đây là thao tác không thể đảo ngược.» trong hộp xoá?** Câu này sai với dịch vụ và đơn, vì cả hai đều khôi phục được. Câu đang dùng chung cho mọi hộp xoá. Khuyến nghị: đổi thành «Dữ liệu đã xoá vẫn khôi phục được ở mục Dữ liệu đã xoá.», áp cho mọi hộp xoá. Phương án khác: giữ nguyên câu, hoặc để chủ tự đặt câu khác.

## 6. Điều AI tự quyết (chủ bác được)
- Xoá **lần lượt từng dịch vụ** qua đúng lệnh xoá lẻ, không viết đường xoá thứ hai. Đây là khuôn đã duyệt cho đơn: mỗi dịch vụ vẫn qua đủ cổng quyền, «còn vướng» và câu gác trong lô.
- Chữ trên nút là «Xoá N dịch vụ», đặt cạnh «Chuyển N dịch vụ», và hộp hỏi là «Xoá N dịch vụ?». Hai chữ này ghi «chờ chọn» trong bảng từ ngữ để chủ đổi nếu chưa ưng.
- Dùng lại hàm tóm tắt kết quả của xoá nhiều đơn, đổi chữ «đơn» thành «dịch vụ». Nếu hàm đó không nhận được chữ khác thì tách phần chung ra, không chép lại.

## Đối chiếu
Oracle: thao tác hàng loạt vẫn là nhiều lệnh, mỗi bản ghi kiểm luật và để dấu vết riêng, kết quả trả về danh sách lỗi. MWG: chặn ở nguồn, không dựa vào người bấm cẩn thận. Cách chọn: dùng lại lệnh xoá lẻ và khuôn đã duyệt của xoá nhiều đơn, hợp quy mô Tour Đảo, không thêm bảng hay đường mới.
