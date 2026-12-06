# Xoá nhiều đơn: báo cáo kết quả

> Theo `MAU-BAO-CAO-KET-QUA.md`, ngày 2026-12-06. Đặc tả: `2026-12-05-xoa-nhieu-don.md` (chủ duyệt 2026-12-05). Nhánh `claude/xoa-nhieu-don`, đã gộp nhánh Phần 3 (ADR-0238, bản 3.69); mục nhật ký thay đổi số 3.70.

## 1. Kết quả
Người giữ quyền cao nhất bấm «Chọn nhiều đơn» ở trang «Đơn hàng», tick tối đa 50 đơn đang hiện, bấm «Xoá đơn đã chọn» rồi xác nhận bằng hộp xoá chung. Máy gọi lần lượt lệnh xoá một đơn cho từng đơn, không có đường xoá thứ hai. Đơn đã có tiền, còn vé, còn khách trên chuyến hoặc bị từ chối vì lý do khác thì được bỏ qua; cuối lượt liệt kê mã đơn, tên khách và lý do. Mất mạng giữa chừng thì dừng, báo đơn nào đã xoá, đơn nào chưa rõ, đơn nào chưa thử.

## 2. Xem tận mắt
Ảnh khổ 390 chụp bằng máy đo giao diện, chỉ nằm trên máy (ADR-0215 Đ3). Màn kết quả khổ 1280 chưa chụp lại sau lần sửa cuối.

## 3. Máy đã kiểm
| Ví dụ «xong khi» | Cách kiểm | Kết quả |
|---|---|---|
| Xoá 4 đơn: 1 xoá, 3 bỏ qua kèm lý do | `src/thung-rac-don.test.ts`, `src/shared/xoa-nhieu.test.ts`; e2e `thung-rac` mục 3b | đạt |
| Đơn đã thu tiền nguyên vẹn, xoá lẻ vẫn được | bài bỏ qua đơn có tiền, kể cả tiền chen vào giữa lúc đọc và lúc ghi | đạt |
| Quản trị, Bán hàng, người chỉ có «Quyền xoá» bị từ chối | bài ghim bảng quyền; bài 403 `khong_co_quyen_xoa_nhieu` (người kiểm thử phá cố ý: đỏ đúng chỗ) | đạt |
| Mỗi đơn một dòng nhật ký, khôi phục được | e2e `thung-rac` | đạt |
| Mất mạng ⇒ dừng, báo ba nhóm | `src/shared/xoa-nhieu.test.ts` | đạt |

Lần chạy cuối, sau khi gộp Phần 3 (đầu nhánh 93ed62c11): `npm run typecheck` 0 lỗi; `npm test` 11.484 bài, 11.480 đạt, 0 lỗi, thoát 0; `npm run test:e2e -- thung-rac` 4/4.

Người kiểm độc lập soát ba lượt; phát hiện của hai lượt đầu đã sửa, lượt thứ ba (sau khi gộp Phần 3) kết luận **đạt**. Người chấm giao diện: các phát hiện (bố cục vỡ, kết quả chỉ có mã) đã sửa.

## 4. Chưa kiểm, còn nợ
- Chưa thử trên iPhone thật; màn kết quả khổ 1280 chưa chụp lại sau lần sửa cuối.
- **M2:** sau một kết quả «chưa rõ», bấm xoá lại đơn đó có thể nhận câu «đã ghi trước đó» thay vì kết quả xoá rõ ràng.
- **M3:** phiên đăng nhập hết hạn giữa lượt thì mất bảng kết quả của lượt đó; đơn đã xoá vẫn xem được ở «Dữ liệu đã xoá».
- Dòng `if (nhieu && coTien)` ở `src/modules/orders/thung-rac-route.ts` là tầng chặn thừa: bỏ đi thì câu gác trong lô vẫn chặn, nhưng chưa có bài kiểm riêng cho nó (người kiểm lượt 3, mức nhỏ).
- Kịch bản Chrome cũ của trang «Đơn hàng» (`docs/evidence/2026-09-21-v1-0/kich-ban/v1-nguoi-phu-trach.mjs`) hỏng từ trước việc này: 15/17 bước đỏ y hệt trên bản chính, vì còn chữ cũ trước ADR-0142. Cần sửa riêng.
- Nghi vấn, chưa kiểm bằng chạy thử: «Huỷ vé» (`/api/ve/huy-ve`) và huỷ theo lô cấp vé thay thế mà không xem đơn còn hiệu lực hay không.
- Đổi tên «Toàn quyền» thành «Quản trị hệ thống»: đặc tả riêng `2026-12-06-doi-ten-toan-quyen.md`, chờ chủ duyệt.

## 5. Phát hành
Cần triển khai (ô quyền mới `data.trash.bulk`); không migration. Lệnh nhập vào bản chính và lệnh triển khai do phiên điều phối đưa, sau khi nhánh Phần 3 đã nhập. Hai lệnh phiên này đưa chiều 2026-12-05 không còn dùng.
