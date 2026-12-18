# Kế hoạch thi công — Mặc định đơn phải được người phụ trách duyệt; thẻ Trang chủ bỏ 15 phút (ADR-0276)

> Lập 18/12/2026, sau khi chủ dự án gõ «Duyệt ADR-0276 (Đ1, Đ2, Đ3).». Quyết định: `docs/adr/ADR-0276-bao-ngay-don-chua-co-nguoi-phu-trach.md`; đặc tả: `docs/superpowers/specs/2026-12-18-bao-don-chua-co-nguoi-phu-trach.md`. Việc lớn (luồng xác nhận đơn): mỗi việc đỏ trước xanh sau, cuối cùng một người kiểm độc lập chỉ đọc. Sổ điều phối: `2026-12-18-adr-0276-nguoi-phu-trach-duyet-don-thi-cong-nhat-ky.md` cùng thư mục.

## Kiểm trước khi làm (18/12)
- Không phiên nào khác đang sửa vùng xác nhận đơn, người phụ trách, thẻ Trang chủ (`git worktree list`, danh sách phiên không lọc; phiên «Khách thanh toán trước» đã nhập bản chính, không còn phần riêng). Nhánh không chậm hơn bản chính.
- Không migration. Sổ hạn `docs/quyen-hoan.json`: không mục nào ở vùng này.

## Tên chốt cho mã (ADR để mở, kế hoạch chốt)
- Luật thuần `canXacNhan` (`src/shared/xac-nhan-don.ts`) trả thêm `chiMacDinh`: đúng khi đơn «cần» **chỉ** vì mặc định mới, tức không dịch vụ nào có dòng riêng hay dòng nhóm «cần», và không có lượt đón dưới mốc chưa đặt gấp. Mảng lý do `vi` giữ nguyên bốn mã đang có (mặc định mới dùng lại `DICH_VU`); **không thêm mã lý do, không thêm chữ mới trên màn hình**.
- `tinhCanXacNhan` (`src/modules/orders/xac-nhan-chung.ts`) trả thêm `chiMacDinh`.
- «Người được tự quyết đơn mình lập» = `duocQuyetDinh` với `laNguoiLap: true`, không ai đang được ưu tiên: giữ ô `order.confirm.review`, không giữ quyền Đối tác, không giữ quyền Thực tập, công tắc tự xác nhận nội bộ Bật. Một hàm dùng chung cho ba nơi dưới đây.
- Đường xác nhận thẳng (`POST /api/orders/:id/status`) và «Gửi đơn»: chỉ đòi gửi chờ khi `can && !(chiMacDinh && tự quyết)`.
- Cờ `canXacNhan` của khối xác nhận ở chi tiết đơn: đã trừ ca người xem được tự quyết, để luật nút (`src/shared/order-view.ts`) không phải đổi.
- `soanGhiNhan` (`src/modules/orders/ban-hang-ghi-nhan.ts`): đơn không mời ai mà người bấm giữ ô xét duyệt, không giữ quyền Đối tác hay Thực tập, có hồ sơ ⇒ mở ô người phụ trách cho người bấm như ca «tự mời mình». Chỉ áp ở đường xác nhận ngay (`canKiem: false`).
- `vaoTheCanhBao` (`src/shared/ban-hang-phu-trach.ts`): bỏ vế «đã qua 15 phút giờ hành chính»; năm vế kia và mốc phát hành giữ nguyên.
- Màn cài đặt kiểm vé: dịch vụ không có dòng nào hiện là đang «cần», chữ nguồn «Mặc định: cần kiểm»; gạt tắt phải ghi được dòng «không cần».

## Điều AI tự áp khi ADR không nói (chủ bác được)
- Người bấm xác nhận thẳng thành người phụ trách cả khi đơn thuộc đường miễn («không cần» ghi rõ), miễn đủ ba điều kiện ở mục `soanGhiNhan` — cùng tinh thần ADR-0142 Đ4 «ai xác nhận người đó phụ trách».
- Quản trị hệ thống không giữ quyền Đối tác dùng «Gửi đơn» với đơn mình lập cũng được tự quyết như nút «Xác nhận».
- Bộ kiểm: kịch bản cũ đang ngầm dựa vào mặc định «không cần» thì khai rõ dòng «không cần» cho dịch vụ hoặc nhóm mẫu ở chỗ gieo dữ liệu thử (ưu tiên một chỗ chung), để chúng tiếp tục kiểm đường miễn; kịch bản mới kiểm đường mặc định. Không gieo dòng «không cần» nào trong mã chạy thật hay migration.

## Việc (làm theo thứ tự)
1. **Luật thuần đọc cờ** và bài kiểm cạnh tệp: mặc định «cần», dịch vụ nhập tay «cần», `chiMacDinh`.
2. **Ba cửa ở máy chủ:** `/status`, «Gửi đơn», khối xác nhận của chi tiết đơn; hàm «tự quyết» dùng chung.
3. **Người bấm thành người phụ trách** ở đường xác nhận ngay khi không mời ai.
4. **Thẻ Trang chủ** bỏ điều kiện 15 phút.
5. **Màn cài đặt kiểm vé:** giá trị hiệu lực, số «vé cần kiểm», chữ nguồn, nhánh ghi cờ; cập nhật bảng từ nếu chữ có trong `docs/BANG-THAM-CHIEU.md`.
6. **Bộ kiểm:** bài đơn vị chạm tới; kịch bản e2e mới cho ba ca đầu của tiêu chí nghiệm thu (Đối tác gửi rồi chờ, Bán hàng bấm «Còn vé» thành người phụ trách, Bán hàng tự lập bấm một lần), ca Thực tập, ca đường miễn; sửa kịch bản cũ theo mục trên.
7. **Tài liệu cùng lần lưu:** `docs/SYSTEM-DESIGN.md` (luồng xác nhận, thẻ), `docs/CHANGE-GUIDE.md` nếu có công thức nhắc mặc định cũ, mục nhật ký thay đổi cho bản phát hành kế tiếp (lời thường cho nhân viên), sổ điều phối.
8. **Kiểm cuối một lần:** `npm run typecheck`, `npm test`, e2e; ghi kết quả vào sổ điều phối.

## Xong khi
Đủ các dòng ở mục «Tiêu chí nghiệm thu» của ADR-0276, trừ dòng «trước khi phát hành» (đọc bản chạy thật, phiên điều phối làm).
