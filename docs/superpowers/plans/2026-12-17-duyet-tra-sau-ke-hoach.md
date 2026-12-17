# Kế hoạch thi công — «Duyệt trả sau» cho từng đơn (ADR-0273) và tiền bên đặt đang cầm (ADR-0272 Đ2)

> Lập 17/12/2026, sau khi chủ dự án gõ «Duyệt ADR-0273 (Đ1, Đ2). Duyệt ADR-0272 (Đ2).». Đặc tả: `docs/superpowers/specs/2026-12-17-duyet-tra-sau-tung-don.md`, `docs/superpowers/specs/2026-12-16-giu-ve-theo-nghia-vu-thanh-toan.md`. Việc lớn (tiền, quyền, dữ liệu): mỗi việc đỏ trước xanh sau, cuối cùng một người kiểm độc lập chỉ đọc. Sổ điều phối: `2026-12-17-duyet-tra-sau-thi-cong-nhat-ky.md`.

## Kiểm trước khi làm (17/12)
- Không phiên nào khác làm việc này (`git worktree list`, danh sách phiên không lọc). Số migration lớn nhất ở mọi nhánh và mọi bản làm việc riêng là 0238 ⇒ dùng **0239**.
- Sổ hạn `docs/quyen-hoan.json`: không mục nào thuộc công nợ, vé, hình thức thanh toán.

## Tên chốt cho mã (ADR để mở, kế hoạch chốt)
- Bảng chính sách (billing): `bil_credit_approval_policy`. Bảng dòng duyệt (orders): `ord_credit_approval`, khoá chính là `order_id`.
- View `v_ord_don_tra_sau` thêm cột `credit_approved` (0/1).
- Route: `POST /api/tra-sau/don/:id/duyet` (orders, thân `{ lyDo }`); `GET` và `POST /api/tra-sau/chinh-sach-duyet` (billing).
- Hàm tiêm: `ctx.kiemDuyetTraSau` (billing), `ctx.donDuVe` (kho vé, ba trạng thái `du` / `thieu` / `khong_doc_duoc`).
- Loại ở mã: `CoSoTraSau` thêm `"APPROVAL"`; giá trị cột `credit_basis` vẫn chỉ `LIMIT` / `SERVICE` (kiểu riêng `CoSoCot`).
- Nhật ký: `credit_order_approved`, `credit_approval_policy_set`.
- Chữ: nút «Duyệt trả sau», nhãn loại «Trả sau theo duyệt», chữ «tự duyệt» (phương án (a) của đặc tả).

## Điều AI tự áp khi ADR không nói (chủ bác được)
- Sửa tăng ở đơn theo duyệt cũng bị chặn khi bên đặt có đơn Trả sau quá hạn hoặc đang chờ hậu kiểm, như hai loại Trả sau đang có (chỉ siết).
- Khối đặt chính sách nằm ở màn «Cấp độ đại lý», ngay dưới khối cài đặt Trả sau; người có ô xem mà không có ô đặt thấy số, không thấy nút lưu.
- Mốc hiệu lực của dòng chính sách là lúc Toàn quyền bấm lưu (không cho đặt trước ngày); bảng đã có cột mốc nên thêm «đặt trước ngày» sau này không phải đổi bảng.

## Việc (làm theo thứ tự)
1. **Migration 0239 và luật thuần.** Hai bảng, ràng buộc của ADR-0273 Đ2 mục 6, trigger chỉ-thêm, trigger chèn dòng duyệt (đơn đã xác nhận, Thanh toán ngay, chưa «Khách đã trả đủ»), dựng lại `orders_payment_term_locked` với một ngoại lệ, dựng lại view. Luật thuần `src/shared/duyet-tra-sau.ts` (hai trần, kiểm chính sách, câu báo). Bài: lưới cơ sở dữ liệu (bài kiểm 13 của ADR), luật thuần.
2. **Ô quyền.** Ba ô ở `src/shared/permissions.ts`; bài ghim từng ô, bài «mỗi ô được máy chủ hỏi», tên ô cho trợ lý.
3. **Cổng duyệt và chính sách ở billing.** `duyet-tra-sau.ts`, `duyet-tra-sau-repo.ts`, hai route chính sách; `noCacBenDat` tách thêm tổng nợ theo duyệt.
4. **Hai hàm tiêm** ở `src/shared/router.ts` và `src/index.ts`.
5. **Lệnh duyệt ở orders** và cờ cho trang đơn (`duyetTraSau`), nhãn loại, cờ tự duyệt; tài khoản Đối tác không nhận tên người duyệt, lý do, số trần.
6. **Nhánh sửa tăng «theo duyệt»** ở `congSuaTangTraSau` và cổng của billing.
7. **Giao diện:** nút và bảng nhập lý do trên trang đơn; khối chính sách ở «Cấp độ đại lý».
8. **ADR-0272 Đ2:** một nhánh trong `tienDonVe`.
9. **Việc kéo theo:** `docs/data-dictionary.json` + `npm run dict`; `docs/SYSTEM-DESIGN.md`; tờ khai `docs/kernel-18.md` dòng 10; bảng từ; phân loại hai hành động nhật ký ở lịch sử nội bộ và lịch sử phía đối tác; bảng dòng duyệt trong lệnh xoá đơn (Thùng rác, xoá vĩnh viễn, xoá đơn thử) và bộ kiểm dữ liệu; bài quét «không nơi nào khác ghi `payment_term` của đơn đã rời nháp» + dòng `docs/SO-HANG-RAO.md` sau khi quan sát chặn thật; mục nhật ký thay đổi.
10. **Kiểm:** `npm test`, `npm run typecheck`, e2e, kịch bản Chrome của trang đơn; một người kiểm độc lập chỉ đọc trên lần lưu cuối.

## Xong khi
Mười lăm bài kiểm của ADR-0273 và năm bài kiểm của ADR-0272 có bài máy tương ứng và xanh; bộ kiểm đủ xanh; người kiểm độc lập không còn điểm Cao hay Trung.

## Phát hành
Cần áp một thay đổi dữ liệu (0239) rồi triển khai; chủ tự chạy `npm run day-len`, `npm run trien-khai`. Sau khi lên, chưa ai duyệt được cho tới khi Toàn quyền đặt chính sách ở màn «Cấp độ đại lý».
