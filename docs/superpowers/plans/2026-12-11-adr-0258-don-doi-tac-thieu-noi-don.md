# Kế hoạch thi công ADR-0258 — đơn đối tác chưa có nơi đón (11/12/2026)

Nguồn: `docs/adr/ADR-0258-don-doi-tac-chua-co-noi-don-van-xac-nhan.md` (chủ duyệt 11/12: «1-a, 2-a, duyệt ADR-0258»). Nhánh `claude/compassionate-nash-32977f`, đã gộp main c2bd585d9. Không migration. Nhật ký thay đổi: số tạm, phiên điều phối chỉnh khi xếp lượt nhập.

Mỗi task: bài kiểm đỏ trước, xanh sau. Việc lớn (luồng xác nhận, dữ liệu lượt, lệnh xếp xe) ⇒ người kiểm độc lập chỉ đọc sau cùng; màn đổi ⇒ người đánh giá giao diện.

| # | Việc | Tệp chính | Bài kiểm (đỏ trước) |
|---|---|---|---|
| 1 | Chữ tạm cho mọi lượt thiếu nơi đón (chiều đi, chiều về) khi người gọi giữ quyền Đối tác và công tắc bật | `src/shared/noi-don-tam.ts` (`dienNoiDonTam`), chú thích `noi-don-doi-tac.ts` | `noi-don-tam.test.ts`; `noi-don-doi-tac.test.ts` (A3: chiều về 201, Bán hàng vẫn 400) |
| 2 | Bỏ cổng 409 `pickup_place_required` ở mọi cửa xác nhận; Gửi đơn không đi nhánh A vì thiếu nơi đón | `xac-nhan-chung.ts` (`kiemCongXacNhan`, bỏ `congThieuNoiDon`, `CAU_THIEU_NOI_DON`), `xac-nhan-route.ts` (Gửi đơn, Còn vé), `contracts.ts`, `order-errors.ts` | `noi-don-doi-tac.test.ts` (B: Còn vé không nơi đón 200; `/status` 200; Gửi đơn dịch vụ không cần kiểm vé + «không cần giờ» bật ⇒ nhánh B, đơn xác nhận, lượt giữ chữ tạm) |
| 3 | Điều phối: mã giữ `CHUA_CO_NOI_DON` «Lượt đưa đón chưa có nơi đón» (Văn phòng); chặn ở `kiemXep` (xếp, dời, thêm khi chạy), giữ ở `kiemXuatBen`; nhãn «Chưa có nơi đón» ở lượt chờ xếp | `src/shared/ly-do-giu.ts`, `dieu-phoi-kieu.ts` (`ChangVao.coNoiDon`), `dieu-phoi-kiem.ts`, `src/modules/van-chuyen/dieu-phoi-doc.ts`, `dieu-phoi-route.ts`, `src/shared/dieu-phoi-man.ts`, chỗ dựng nhãn lượt của lịch chung | `dieu-phoi-kiem.test.ts`, `ly-do-giu.test.ts`, bài route xếp trên ứng dụng thật |
| 4 | Form đối tác: tách «miễn nơi đón» (mọi lượt, khi công tắc áp) khỏi «ẩn hết lượt» (luật an toàn giữ nguyên); dòng gọn ghi «Chưa có nơi đón»; dịch vụ hai chiều hiện gọn hai dòng, bỏ được chiều về | `src/shared/chang-form.ts` (`loiChang`, `changNenGon`, `tomTatChang`), `web/order-form.ts`, `web/service-card.ts`, `web/khoi-dua-don.ts` | `chang-form.test.ts`, `src/adr-0221-noi-day.test.ts` (cập nhật nối dây) |
| 5 | Bảng «Còn vé»: ô nơi đón không bắt buộc, bỏ báo tại lượt và xử lý 409 | `src/shared/xac-nhan-hien-thi.ts`, `web/xac-nhan-don-ui.ts` | `xac-nhan-hien-thi.test.ts`, `adr-0221-noi-day.test.ts` |
| 6 | Bảng từ (ba mục nơi đón), chú thích R-ORD-12, `SYSTEM-DESIGN.md` / `CHANGE-GUIDE.md` nếu nhắc cổng cũ, nhật ký thay đổi | `src/shared/bang-tham-chieu-khai-niem.ts` → `npm run tham-chieu`, `scripts/audit-checks.mjs`, `src/shared/changelog.ts` | bài bảng từ có sẵn |
| 7 | E2E: `tests/e2e/gui-don.mjs` ca (9) viết lại theo luật mới (Còn vé không nơi đón 200; nhánh B khi «không cần giờ» bật; đơn hai chiều 201); xếp lượt chữ tạm 409, điền rồi xếp được | `tests/e2e/gui-don.mjs` (+ tệp e2e điều phối nếu cần) | chính nó |
| 8 | Kiểm: typecheck, `npm test`, `npm run test:e2e`, kịch bản Chrome form đối tác + Còn vé + Điều phối; người kiểm độc lập; người đánh giá giao diện | — | — |

Điều cố ý không làm: không đổi phần giờ đón (đã đúng nguyên tắc chủ nhắc — ADR-0154 Đ1.1, ADR-0228 Đ3); không trigger mới (tiền lệ `CHUA_CO_GIO`); không đổi biên nhận; không dọn lan sang luồng lập đơn khác.

## Sau đánh giá giao diện (11/12)

- **Đã sửa — S7 Nặng:** thẻ «Chưa xếp» của bảng Điều phối trông như lượt xếp được. Nay `trangThaiChang` gắn nhãn `CHUA_CO_NOI_DON`, thẻ hiện chip «Chưa có nơi đón» (khuôn chip «Chưa chốt giờ»); bấm xếp vẫn bị máy chủ chặn, câu từ chối ghi «Lượt đưa đón chưa có nơi đón · Ai xử lý: Văn phòng». Thẻ vì thế ghi «Chưa có nơi đón» hai lần (chip và dòng tuyến), giống thẻ «Chưa chốt giờ» có từ trước.
- **Nợ nhỏ, chưa làm** (mỗi mục cần một câu giao diện mới — theo bảng từ phải đưa chủ chọn chữ, không tự đặt; gói trang Đơn hàng còn khoảng 180 byte dưới trần):
  - S7 Nhỏ — trang chi tiết đơn, khối «Đưa đón»: lượt «Chưa có nơi đón» chưa có dòng nhắc kiểu «Cần nơi trả trước khi xếp xe» / «Cần giờ đón trước khi xếp xe» (ảnh `04-don-da-xac-nhan-chua-noi-don-390.png`, `-1280.png`).
  - S10 Nhỏ — bảng «Còn vé»: ô «Nơi đón · Chiều đi · …» không còn bắt buộc nhưng chưa nói để trống thì lượt chờ văn phòng điền trước khi xếp xe (ảnh `03-con-ve-o-khong-bat-buoc-1280.png`).
  - Ảnh ở thư mục ngoài kho `~/tourdao-adr-0258/anh/` (ADR-0215 Đ3).
