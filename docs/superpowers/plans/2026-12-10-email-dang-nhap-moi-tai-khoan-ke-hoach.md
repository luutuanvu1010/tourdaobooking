# Kế hoạch thi công ADR-0259 — Mọi tài khoản tự thêm email đăng nhập (2026-12-10)

> **Căn cứ:** `docs/adr/ADR-0259-moi-tai-khoan-tu-them-email-dang-nhap.md`, accepted ngày 10/12/2026. Lời chủ, nguyên văn: «Duyệt ADR-0259, câu 1 chọn a; cho nới ba rào theo mục Hệ quả; cho phép xây trên HC-5.19.» ADR là chuẩn; kế hoạch này chỉ là cách làm. Hai bên lệch nhau thì làm theo ADR và ghi phán quyết vào sổ thi công.
> **Vai:** phiên lập kế hoạch là «Thiết kế lại trang đăng ký Tour đảo», nhánh `claude/tour-dao-signup-redesign-bccac2`. Thi công giao cho **phiên khác** (Hiến pháp P15). Người thi công không tự nghiệm thu (N8).
> **Bằng chứng nền:** báo cáo của ba người đọc mã và hai người soát ADR ngày 10/12, đã tóm vào các mục dưới đây. Số dòng là số tại lần lưu `abfb522da`; khi thi công phải đọc lại, không tin số dòng.

## Ràng buộc chung (mọi task)
- Mỗi task làm bài kiểm đỏ trước rồi mới xanh. Mỗi rào mới phải được thấy chặn thật một lần: sửa cố ý thì bài đỏ, hoàn nguyên thì xanh (P16). Ghi lại trong sổ thi công `docs/superpowers/plans/2026-12-10-email-dang-nhap-moi-tai-khoan-thi-cong-nhat-ky.md`.
- **Không có email, mã thô hay địa chỉ thô** ở các nơi sau: nhật ký, log máy, câu lỗi, DTO của người khác, bảng chống dò PIN (Hiến chương 5.12, 5.20; ADR-0074 Đ8). Chỉ trả email đầy đủ về cho chính chủ tài khoản.
- Chỉ module `staff` ghi bảng `staff`, qua một hàm công bố trả câu lệnh chưa chạy. `accounts` gộp các câu lệnh đó với nhật ký vào một lô. `auth` không ghi nhật ký. Cạnh được phép đọc ở `src/architecture.test.ts`. Không viết SQL mới trong `accounts`, vì đây là module cũ.
- Email luôn chuẩn hoá như nhau: khuôn chặt `a@b.c` của lớp hai, không quá 200 ký tự, không có dấu cách hay dấu phẩy, rồi `chuanHoaEmailDangNhap`, đếm theo NFC.
- Giao diện: dựng bằng `h()`, không dùng `innerHTML`; ô gõ 16px; mọi giá trị CSS lấy qua token (`web/CLAUDE.md`). Mọi chữ mới vào bảng tham chiếu ở trạng thái `cho-chon`.
- Ba rào được nới đúng như ADR mục Hệ quả, mỗi chỗ nới có chú thích trích lời chủ. Ngoài ba rào đó, không nới rào nào khác. Gặp rào khác phải nới thì DỪNG và hỏi chủ.
- Không tự đẩy, không tự triển khai (`CLAUDE.md` §8).

## Task 0 — Chuẩn bị
1. Nhánh thi công cắt từ bản chính, rồi gộp nhánh `claude/tour-dao-signup-redesign-bccac2`. Nhánh này mang ADR-0259, kế hoạch này, phần 3.87 của sổ bàn giao và bản nháp đặc tả hướng 2 (chỉ là tài liệu). Gộp xong chạy `npm ci`.
2. Lấy số migration. Liệt kê số trong `migrations/` của mọi nhánh chưa gộp, theo `CLAUDE.md` §10. Hôm nay số trống là 0229. Ghi số đã lấy vào sổ.
3. Mở sổ thi công, chép mục «Xong khi» của ADR thành bảng kiểm.

## Task 1 — Migration: bảng mã của việc này
- Thêm bảng của `auth`; tên đề xuất là `aut_login_email_code`. Các cột: `id`; `staff_id`, trỏ `staff`; `code_hash`; `email_hash`, là HMAC có khoá bí mật của địa chỉ đã chuẩn hoá, khuôn `khoaBam` của đăng ký; `created_at`; `expires_at`; `attempts` (CHECK không quá 5); `used_at`; `revoked_at`.
- Thêm chỉ mục duy nhất «một mã đang mở mỗi tài khoản», và trigger `xoa_tk_<bảng>` theo luật Thùng rác tài khoản (`src/migrations-thung-rac-ho-so.test.ts`).
- Nếu chọn cách (a) của ADR Đ2.2 thì thêm một view công bố `v_aut_*` cho câu gác. Chọn cách nào thì ghi phán quyết vào sổ.
- Không xoá cứng: mã hết dùng thì đánh dấu, theo khuôn `aut_mfa_email_code`.
- Cập nhật `docs/data-dictionary.json`, rồi chạy `npm run dict`. Kèm bài kiểm migration.

## Task 2 — `auth`: phát mã và kiểm mã
- `guiMaEmailDangNhap(staffId, email)` làm các việc sau, ngoài vé (`dbNgoaiVe`):
  - kiểm ba trần, mỗi trần một khoá riêng: `email-dn-mail:<id>` 3 thư mỗi 15 phút; `email-dn-nhan:<HMAC>` 3 thư mỗi 15 phút; một khoá toàn hệ thống 60 thư mỗi giờ;
  - huỷ mã đang mở;
  - ghi dòng mã mới (`newEmailCode`, `emailCodeHash`);
  - gửi thư bằng `guiThu` theo mẫu riêng (chữ chờ chọn), không dùng `emailBody` của lớp hai.
- `kiemMaEmailDangNhap(staffId, ma, email)`: so `email_hash` và `code_hash`, kiểm còn hạn, đếm lần sai theo mã (tối đa 5) và theo tài khoản (khoá `email-dn:<id>`, 5 lần mỗi 15 phút). Có hai cách, tuỳ phán quyết ở Task 1: hàm tiêu mã ngoài vé như `kiemMaBatEmail`, hoặc hàm trả câu lệnh gác qua view.
- Thêm tên các hàm ghi ngoài vé vào `NGOAI_VE` (`src/shared/lan-gui-no.ts`). Đây là rào nới (3) chủ đã duyệt; chú thích trích lời chủ.
- Bài kiểm, dựng theo khuôn `src/modules/auth/hai-lop-email.test.ts` có bộ gửi giả:
  - mã gửi tới A mà xác nhận kèm B thì bị từ chối;
  - sai 5 lần thì mã hết dùng;
  - quá 10 phút thì bị từ chối;
  - gửi mã mới thì mã cũ hết dùng;
  - vượt mỗi trần thì bị chặn, nhưng không khoá `mfa:` hay `phone:`;
  - mã của việc này không qua được `/api/account/mfa/email/confirm`, và ngược lại;
  - không bảng nào chứa mã thô.

## Task 3 — `staff`: hàm ghi và hàm gỡ
- `datEmailDangNhapStatements(staffId, email)` (UPDATE) và `goEmailDangNhapStatements(staffId)` (đặt NULL), viết bằng `defineSql` ở `repository.ts` và công bố ở `index.ts`. Chỉ mục `staff_login_email_uq` là lưới chặn trùng cuối cùng.
- Sửa chú thích «chỉ lô tự mở ghi» ở `staff/index.ts` và `staff/repository.ts`.

## Task 4 — `accounts`: hai route
- `POST /api/account/email-dang-nhap/gui-ma` (thân: email và PIN). Thứ tự xử lý:
  1. `verifyPinThrottled(staff.phone, pin)`; PIN sai thì không gửi.
  2. Kiểm dạng email.
  3. Trùng email đang dùng của chính mình thì báo «đã là email đăng nhập».
  4. Gọi `guiMaEmailDangNhap`.
  5. Trả cùng một câu, kể cả khi email đã thuộc tài khoản khác.
- `POST /api/account/email-dang-nhap/xac-nhan` (thân: email và mã):
  1. Gọi `kiemMaEmailDangNhap`.
  2. Chạy một lô gồm: tiêu mã (nếu theo cách a), câu của `datEmailDangNhapStatements`, và một dòng nhật ký.
  3. Lỗi chỉ mục duy nhất thì trả 409 «Email này đang dùng để đăng nhập một tài khoản khác.»
  4. Thành công thì gỡ khoá chống dò theo địa chỉ mới.
  5. Nếu có email cũ, gửi thư báo tới đó bằng `waitUntil`, theo khuôn `thuBaoNguoiQuanLyCu`/`guiThuSauLo`.
  6. Trả về `loginEmail` mới.
- Cả hai route khai `access: "staff"`. Thêm hai mục ngoại lệ tự phục vụ vào `docs/quyen-hoan.json` mục `cua_ghi` (rào nới (1)). Khai cả hai route vào `BI_MAT` (`src/shared/lan-gui-bi-mat.ts`).
- Nâng trần ở `src/goi-trang-nhe.test.ts`: đo lại gói Đơn hàng, đặt trần đúng bằng số đo, tối đa +120 byte so với 129.643 (rào nới (2)). Chú thích trích lời chủ. Vượt 120 byte thì DỪNG và hỏi chủ.
- Hành động nhật ký mới đặt ở `src/shared/audit-actions.ts`, nhóm `staff`, chi tiết cố định «thêm» hoặc «đổi», xếp tầng KHONG_CHAM ở `src/modules/audit/cham-tai-khoan.ts`. Tên hành động chờ chủ chọn.
- Cập nhật theo:
  - SNAPSHOT và số đếm route ở `src/route-access.test.ts`;
  - ba danh sách route ghi ở `tests/audit/thung-rac-*-ghi-ds.mjs`;
  - `BANG_STAFF` ở `src/tai-xe-cong.test.ts`;
  - hai dòng việc ở `src/shared/bang-tham-chieu-viec.ts`, trạng thái `cho-chon`.

## Task 5 — Chống dò PIN theo tài khoản (ADR Đ3)
- `verifyPinThrottled`: khi đăng nhập bằng email, tra tài khoản trước, rồi đặt chỗ vào khoá theo email cộng khoá theo số của tài khoản đó. Email lạ thì dùng một khoá đệm, để số khoá luôn bằng nhau. Khoá theo email lưu HMAC của địa chỉ, không lưu thô.
- Đăng nhập đúng thì gỡ cả hai khoá.
- Một hàm dùng chung «gỡ khoá đăng nhập của tài khoản» gỡ ba khoá `phone:`, `email:` và `mfa:`. Hàm này dùng cho Mở khoá (`accounts`), đặt lại PIN, đặt PIN bằng Face ID và đổi PIN (`throttle.ts`).
- Đổi bài `src/modules/auth/dang-nhap-email.test.ts`, đoạn đang ghim hành vi cũ. Ghi rõ trong sổ rằng đây là thay đổi do ADR-0259 Đ3.
- Giữ nguyên ngoại lệ của tài khoản dùng thử và bài «bốn cửa cấp phiên».

## Task 6 — Gỡ email khi xoá (câu 1 = a)
- Lô thực hiện phiếu xoá dữ liệu cá nhân (`src/modules/parties/xoa-an-danh.ts`, ADR-0126) gọi `goEmailDangNhapStatements` cho tài khoản của hồ sơ, nếu có. Sửa danh sách «phần giữ lại» ở `src/shared/xoa-an-danh-hien-thi.ts` cho đúng sự thật.
- Lô xoá tài khoản (đưa vào Thùng rác; người thi công tìm route ghi `staff_trashed`) cũng gọi hàm này. Khôi phục tài khoản không trả lại email. Tài khoản chỉ tạm ngưng thì giữ email.
- Kiểm cạnh module trước. Nếu `parties` chưa được gọi `staff` thì làm theo khuôn «lời tiêm của gốc lắp ráp» mà ADR-0257 đã dùng, không thêm cạnh mới. Phải thêm cạnh thì DỪNG và hỏi chủ.
- Bài kiểm: xoá xong thì cột rỗng, và email đó thêm lại được ở tài khoản khác.

## Task 7 — Giao diện
- Trang «Tôi» (`web/account.ts`, `public/account.html`): thêm khối «Email đăng nhập», chép khuôn `khoiBatEmail` cùng `oMaSau`, `loiGuiThu` ở `web/hai-lop-ui.ts`.
  - Bước một: ô email, ô PIN, nút «Gửi mã».
  - Bước hai: ô mã 6 số, nút «Xác nhận».
  - Xác nhận xong thì cập nhật dòng «Đăng nhập bằng» từ phản hồi. `/api/auth/me` không thêm câu đọc nào (bài `nen-moi-yeu-cau.test.ts` ghim 3 câu).
- Màn Đăng nhập: đổi chữ gợi ý ở `public/login.html` thành chữ nói cả số lẫn email.
- Chạy `npm run build:web`. Viết kịch bản Chrome cho trang «Tôi» ở khổ 390 và 1280, chạy đo khung.

## Task 8 — Tài liệu và nhật ký thay đổi
- Sửa câu «chỉ tài khoản tự mở có email» ở các chỗ sau:
  - `docs/data-dictionary.json`;
  - `src/shared/bang-tham-chieu-khai-niem.ts`, các mục «Số điện thoại hoặc email» và «Đăng nhập bằng»;
  - `web/account.ts`.
- Cập nhật `docs/SYSTEM-DESIGN.md` (đăng nhập, dữ liệu) và `docs/kernel-18.md` (các dòng 1, 4, 8, 12, 14, 16).
- Thêm vào `docs/SO-HANG-RAO.md` một dòng cho mỗi rào mới, có ngày quan sát chặn thật.
- Thêm mục nhật ký thay đổi (bước A.0). Số phiên bản đặt lúc nhập, sau bản 3 (3.90) đang xếp hàng.

## Task 9 — Kiểm toàn bộ, một lần ở cuối
- Chạy `npm test`, `npm run typecheck` (0 lỗi), `npm run build:web`, `npm run test:e2e`, rồi `npm run do-khung`. Kịch bản e2e mới gieo mã bằng SQL theo khuôn `gieoMaEmail`, phủ các ca: thêm, đổi, trùng 409, đăng nhập bằng email.
- **Người kiểm độc lập**, chỉ đọc, làm các phép sửa cố ý; mỗi phép phải làm đúng một bài đỏ:
  1. bỏ phép so băm địa chỉ;
  2. dùng chung mục đích hoặc bảng của lớp hai;
  3. bỏ khoá theo số khi đăng nhập bằng email;
  4. bỏ kiểm PIN ở bước gửi mã;
  5. bỏ câu gỡ email trong lô xoá;
  6. ghi email vào nhật ký.
- **Người chấm giao diện** chấm trang «Tôi» và màn Đăng nhập ở khổ 390 và 1280.
- Viết báo cáo theo `docs/superpowers/specs/MAU-BAO-CAO-KET-QUA.md`.
- Đưa chủ **một** lệnh `day-len` (một khối `cd <gốc> && …`), theo lịch của phiên điều phối, tức sau bản 3. Nói rõ có cần triển khai không. Có migration nên cần triển khai, và nên bật bảo trì vì đổi bộ chống dò PIN.

## Điều chủ còn phải làm (không chặn thi công)
- Chọn tên cho các chữ mới, gồm tên khối, nút, câu báo và hai thư.
- Tự xem chính sách riêng tư đang đăng (ý 14 của phiếu duyệt).
