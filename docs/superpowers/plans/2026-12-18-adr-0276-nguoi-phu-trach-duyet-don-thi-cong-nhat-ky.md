# Nhật ký thi công ADR-0276 (mặc định đơn phải được người phụ trách duyệt; thẻ Trang chủ bỏ 15 phút) — 18/12/2026

Hồ sơ có ngày. Căn cứ: `docs/adr/ADR-0276-bao-ngay-don-chua-co-nguoi-phu-trach.md` (accepted 18/12, chủ gõ «Duyệt ADR-0276 (Đ1, Đ2, Đ3).»), kế hoạch `2026-12-18-adr-0276-nguoi-phu-trach-duyet-don-ke-hoach.md`. Vai phiên: THI CÔNG; không tự nghiệm thu (N8) — một người kiểm độc lập chỉ đọc soát trên lần lưu cuối. Không migration, không đổi bảng quyền, không đổi công thức tiền.

## Đã làm (theo tám việc của kế hoạch)
1. **Luật thuần đọc cờ** (`src/shared/xac-nhan-don.ts`): dịch vụ không có dòng riêng và nhóm không có dòng ⇒ «cần»; dịch vụ nhập tay ⇒ «cần»; dòng «không cần» ghi rõ là đường miễn. `canXacNhan` trả thêm `chiMacDinh`; tách `coGhiRo` (một cách đọc dòng cho máy chủ và màn cài đặt). Không thêm mã lý do (mặc định dùng lại `DICH_VU`), không thêm chữ.
2. **Ba cửa ở máy chủ** (`src/modules/orders/xac-nhan-chung.ts`): `tinhCanXacNhan` trả `chiMacDinh`; `tuQuyetDonMinhLap` dùng lại `duocQuyetDinh`; MỘT hàm `phaiGuiCho` cho `POST /api/orders/:id/status` (`index.ts`), «Gửi đơn» (`xac-nhan-route.ts`) và cờ `xacNhan.canXacNhan` của chi tiết đơn (luật nút `order-view.ts` không đổi).
3. **Người bấm thành người phụ trách** (`src/modules/orders/ban-hang-ghi-nhan.ts`): `soanGhiNhan` nhận `tuNhanKhiKhongMoi` (bắt buộc), nơi gọi tính bằng `tuNhanKhiXacNhanThang` (giữ ô xét duyệt, không Đối tác, không Thực tập); vế «có hồ sơ» `soanGhiNhan` xét trên hồ sơ người bấm; chỉ áp ở điểm xác nhận ngay, đơn không mời ai. Câu mở ô nối CUỐI lô xác nhận.
4. **Thẻ Trang chủ** (`src/shared/ban-hang-phu-trach.ts`): `vaoTheCanhBao` bỏ vế 15 phút giờ hành chính và không nhận đồng hồ nữa; năm vế kia, mốc phát hành, `cachThayTheCanhBao` giữ nguyên.
5. **Màn cài đặt kiểm vé** (`src/shared/dich-vu-kiem-ve.ts`, `POST /api/cai-dat/xac-nhan-don`, `web/catalog.ts`): vé / nhóm chưa có dòng hiện là đang cần; chữ nguồn «Mặc định: cần kiểm»; «Theo nhóm» chỉ khi nhóm có dòng cờ (cờ `theoNhom` thay `coNhom`); nhánh ghi so với giá trị hiệu lực (không dòng ⇒ «cần») nên gạt tắt ghi được dòng «không cần». Chữ cũ «Mặc định: không cần kiểm» KHÔNG có trong nguồn bảng từ nên `docs/BANG-THAM-CHIEU.md` không đổi vì nó.
6. **Bộ kiểm:** xem hai mục dưới.
7. **Tài liệu:** `docs/SYSTEM-DESIGN.md` (bảng dữ liệu, §6 d2 thêm đoạn ADR-0276, §6 j2, bốn dòng bảng API), `docs/CHANGE-GUIDE.md` (công thức «Đánh dấu dịch vụ cần xác nhận», dòng Kiểm, bẫy 105), `docs/data-dictionary.json` + `docs/DATA-DICTIONARY.md` (ghi chú bảng cờ), `tests/e2e/README.md`, nhật ký thay đổi mục **3.109** (số tạm, ngày 18/12), dấu vân bài hướng dẫn «Đánh dấu vé cần kiểm vé», tệp này.
8. **Kiểm cuối:** mục «Kết quả kiểm».

## Bài kiểm
- **Mới (đỏ trước, xanh sau):**
  - `src/shared/xac-nhan-don.test.ts` — viết lại nhóm `canXacNhan` theo mặc định mới: đỏ 6 bài trước khi sửa luật, xanh 13/13.
  - `src/shared/ban-hang-phu-trach.test.ts` — thẻ vào ngay (kể cả ghi nhận 18:50, 16:55): đỏ 3, xanh 30/30.
  - `src/shared/dich-vu-kiem-ve.test.ts` — đỏ 4, xanh 8/8.
  - `src/modules/orders/xac-nhan-cai-dat.test.ts` — gạt tắt ghi dòng «không cần», gửi «cần» theo mặc định không ghi: đỏ 4, xanh 9/9.
  - `src/modules/orders/nguoi-phu-trach-duyet-don.test.ts` (mới, 12 bài, cả ứng dụng trên SQLite): sau việc 1 và trước khi nối ba cửa đỏ 4 trên 11 bài lúc đó (cờ khối xác nhận, `/status` 409 với người được tự quyết, «Gửi đơn» của Quản trị hệ thống ra nhánh A, người bấm chưa thành người phụ trách); 7 bài còn lại đã xanh nhờ việc 1 (đỏ của chúng là đỏ của luật thuần). Sau khi nối: 11/11; bài thứ 12 (người bấm chưa gắn hồ sơ) thêm sau lượt kiểm đầy đủ đầu, viết khi mã đã xanh.
  - `tests/e2e/nguoi-phu-trach-duyet-don.mjs` (mới, sáu ca của tiêu chí nghiệm thu, có lô vé thật để thấy «đang chờ chưa giữ vé, duyệt mới giữ»): viết sau khi mã xanh; đã quan sát đỏ bằng phép đột biến (xem «Đã quan sát chặn thật»).
- **Khung thử:**
  - `tests/audit/harness.mjs`: `khaiKhongCanKiemVe` (một chỗ khai đường miễn); `w.xacNhanDon` khai đường miễn cho đơn của Đối tác / Thực tập (người lập văn phòng không khai — họ đi đường mặc định theo Đ2); `dungTuMigration` cố định mốc dòng gieo công tắc tự xác nhận (xem «Điều AI tự áp» 5).
  - `tests/audit/xac-nhan-khung.mjs`: khai sẵn ZA1, ZB1; bài kiểm đường mặc định truyền `kiemVeMacDinh: true`.
  - `tests/e2e/lib.mjs`: `khaiKhongCanKiemVe`; `ensureFakeCatalog` khai sẵn `ZE*` (cùng một lệnh ghi với câu chèn danh mục).
- **Bài / kịch bản CŨ chỉ thêm dòng «không cần» ở chỗ gieo (ý bài không đổi):**
  - Đơn vị, gọi thẳng «Gửi đơn» của Đối tác: `src/ben-dat-xem-don-route`, `src/quan-ly-ben-dat-route`, `src/so-vang-thay-mat-to-chuc`, `src/tra-sau-no-doi-tac`, `src/lich-su-don-doi-tac`, `src/modules/billing/kenh-thu-cong`, `…/billing/phi-don-so`, `…/orders/loc-don-route`, `…/orders/phi-don-gia-goc-route`, `…/orders/phi-don-xac-nhan`, `…/orders/thanh-vien-route`, `…/orders/tinh-thu-route`, `…/thongbao/tin-doi-hop`, `…/van-chuyen/xep-chua-co-noi-don` (đuôi `.test.ts`).
  - Đơn vị, qua trợ giúp `w.xacNhanDon` (không sửa tệp bài): 18 tệp, ví dụ `da-giao-thuong-mai`, `billing/ben-kia`, `orders/thuong-mai-route`, `orders/tran-giam-gia-don`, `receipt/bien-nhan`, `so-la-doi-tac`.
  - e2e: `so-dai-ly-dot-2` (ZSD2T, ZSD2I), `ve-dien-tu` (ZVD1–3), `ve-tour-dao` (ZTD1–3), `tra-sau` (ZTS1), `tra-sau-dich-vu` (ZSD1, ZSD2), `luat-ban` (ZLB1–5).
- **Bài / kịch bản CŨ đổi cách dựng hoặc đổi kỳ vọng, và vì sao:**
  - `src/modules/dispatch/ban-hang-route.test.ts`: đơn «đã xác nhận, chưa ai phụ trách» nay dựng bằng `chuaAiPhuTrach` (A xác nhận rồi Quản trị bỏ trống) vì A xác nhận thẳng đã là người phụ trách (Đ2); hai bài đua «Đổi người / Bỏ trống» bỏ bước A bấm Nhận (A đã là người phụ trách); bài thẻ bỏ việc lùi giờ «đủ 15 phút» (Đ3).
  - `src/modules/orders/ban-hang-phu-trach-quyen.test.ts`, `src/khoan-nop-dai-ly.test.ts` (hai chỗ): B thành người phụ trách bằng route «Đổi» của Quản trị thay cho chèn thẳng dòng ô (đơn đã có A phụ trách ⇒ chèn thẳng va UNIQUE).
  - `src/thung-rac-ho-so-dieu-kien.test.ts`: người lập xác nhận thẳng nay vướng thêm «ban_hang_phu_trach» khi xét xoá tài khoản (kỳ vọng `["don_dang_lam", "ban_hang_phu_trach"]`); một chỗ khép dòng ô bằng giờ hiện tại.
  - `src/thung-rac-route-ghi.test.ts`, `tests/audit/thung-rac-ho-so-khung.mjs`: bỏ bước «Đổi sang A» / «TK bấm Nhận» (nay là 409 vì đã là người phụ trách), thay bằng khẳng định họ đã là người phụ trách. `tests/audit/thung-rac-quet-khung.mjs`: ghế «SALES phụ trách» khác người lập ⇒ người lập mời ghế đó trên nháp.
  - `src/modules/orders/chup-xac-nhan.test.ts`: lô xác nhận có thêm câu mở ô người phụ trách ở CUỐI (chỉ số câu khác không đổi).
  - `src/modules/accounts/quan-ly-ban-hang.test.ts`, `tests/audit/thung-rac-cau-hinh-khung.mjs`, `src/modules/orders/xac-nhan-cai-dat.test.ts`: gửi «cần» cho dịch vụ đang cần theo mặc định không ghi dòng ⇒ bài gạt tắt trước (hoặc tắt rồi bật) để có dòng cờ.
  - e2e `ban-hang-phu-trach`: ca 6 (hai người Nhận cùng lúc) thêm bước Quản trị bỏ trống; kịch bản nay TRẢ công tắc tự xác nhận ở `finally` (trước đây để Tắt lại cho D1 chung — vô hại trước ADR-0276, nay làm kịch bản sau bị 409).
  - e2e `nhap-tay-va-gia-doi-tac` ca 10g: Thực tập xác nhận nháp cũ có dịch vụ nhập tay — 403 (luật giá R2) → 409 `confirm_request_required`, vì dịch vụ nhập tay nay là «cần» và cổng đó đứng trước R2 ở `/status`.
  - e2e `bangtin` ca 5d: Bán hàng xác nhận thẳng không còn tin phụ «Chờ Bán hàng nhận» (đã là người phụ trách); thêm đơn Đối tác tự xác nhận theo đường miễn để tin phụ đó vẫn được kiểm.
- Không xoá bài nào.

## Điều AI tự áp khi kế hoạch và ADR để mở (chủ bác được)
1. **«Gửi kiểm vé» (`gui-xac-nhan`) vẫn mở cho người được tự quyết** khi đơn chỉ «cần» vì mặc định: giao diện không hiện nút đó cho họ, nhưng gọi thẳng thì đơn vào hàng chờ như thường (không trả `confirm_not_required`). Kế hoạch chỉ kể ba cửa.
2. **Đơn đã mời một đồng nghiệp mà người đó không còn hợp lệ lúc xác nhận** (`khong_con_hop_le`): giữ như trước — không mở lời mời và người bấm cũng KHÔNG tự thành người phụ trách (ADR nói «đơn không mời ai»). Đơn vào thẻ.
3. **Công tắc cả nhóm ở màn cài đặt hiện Bật khi nhóm chưa có dòng** (giá trị hiệu lực), để gạt tắt gửi được «không cần». Hệ quả: muốn có dòng «cần» GHI RÕ cho một vé / nhóm đang theo mặc định thì phải gạt tắt rồi gạt bật (route không ghi khi gửi đúng giá trị hiệu lực — luật có từ ADR-0136).
4. **Nhật ký thay đổi, gạch thứ năm** không nêu tên vai gạt công tắc (ô `catalog.confirm_flag.write`: Quản lý bán hàng, Quản trị, Quản trị hệ thống — rộng hơn «Quản trị hệ thống» trong lời giao việc).
5. **Khung thử cố định mốc dòng gieo công tắc tự xác nhận về 01/01/2026** (`coDinhMocCongTacTuXacNhan` trong `dungTuMigration`: gỡ trigger chống sửa, sửa một cột của một dòng, dựng lại nguyên văn trigger). Lý do: migration gieo dòng đó với giờ thật lúc dựng bản mẫu; bài chạy đồng hồ giả đọc ra «Tắt» tuỳ tiến trình nào dựng bản mẫu trước, và từ ADR-0276 mọi lần văn phòng xác nhận thẳng đều đọc công tắc. Chỉ CSDL thử; không đổi giá trị, không thêm dòng.
6. **Khung thử đơn vị không khai đường miễn đồng loạt:** chỉ khai ở `xac-nhan-khung`, ở trợ giúp `w.xacNhanDon` cho Đối tác / Thực tập, và ở 14 tệp gọi thẳng «Gửi đơn». Phần lớn bài (văn phòng lập và xác nhận) vì thế chạy trên đúng đường mặc định mới + tự quyết. Bộ e2e thì khai ở `ensureFakeCatalog` như lời giao việc.

## Hàng rào đã nới
Không. Hai chỗ suýt chạm, xử lý không nới:
- **Bảng giây `scripts/thoi-gian-test.json`** (bài `src/kiem-phan.test.ts` đòi ≥ 90 % tệp có số đo): thêm một tệp bài mới làm tỷ lệ tụt còn 1137/1264 ⇒ đỏ. Đã thêm số đo của chính tệp mới (đo ở máy: 0,6 giây) như tiền lệ 17/12; bảng vẫn sát ngưỡng — cần chép lại số đo của lượt kiểm GitHub.
- **Máy canh Hướng dẫn** (`src/huong-dan-may-canh.test.ts`): hai tệp neo của bài «Đánh dấu vé cần kiểm vé» đổi ⇒ đỏ. Đã đọc lại bài (chữ bài vẫn đúng, không sửa) rồi ghi dấu vân bằng `npm run huong-dan:xem-lai -- dich-vu-can-kiem-ve`.
- **Bài canh xếp nhóm chỗ đọc hồ sơ người gọi** (`src/ben-thay-mat-xep-nhom.test.ts`, ADR-0213 Đ4.4): lượt `npm test` đầy đủ đầu đỏ đúng bài này vì `tuNhanKhiXacNhanThang` đọc `staff.partyId` ở một tệp chưa có trong bảng. KHÔNG thêm dòng vào bảng của bài canh: bỏ chỗ đọc đó (vế «có hồ sơ» vốn đã được `soanGhiNhan` xét), hành vi không đổi.
Trần gói trang, trần chữ, danh sách cho phép: không đụng.

## Đã quan sát chặn thật (P16)
- Luật thuần, luật thẻ, luật màn cài đặt, route cài đặt, bài route mới: đỏ trước khi sửa mã (số bài ở mục «Bài kiểm»).
- Kịch bản e2e mới: sửa cố ý `canXacNhan` cho dịch vụ không dòng về «không cần» ⇒ `nguoi-phu-trach-duyet-don` đỏ ngay ca 1 (Đối tác nhận 200 nhánh B thay vì 201 nhánh A) ⇒ hoàn nguyên.
- Chưa thêm dòng nào vào `docs/SO-HANG-RAO.md` (các bài trên là bài kiểm thường, không phải hàng rào máy mới).

## Chưa làm / nợ / điều cần chủ hoặc phiên điều phối biết
- **Hệ quả vận hành cần biết:** nhân viên văn phòng xác nhận thẳng đơn mình lập nay đứng tên người phụ trách của đơn đó, nên khi Xoá / ngừng tài khoản người ấy sẽ vướng thêm điều kiện «đang là người phụ trách đơn chưa giao» (trước chỉ vướng «đơn đang làm») — phải «Đổi» người phụ trách trước. Tin «Chờ Bán hàng nhận» trên Bảng tin chỉ còn phát cho đơn Đối tác tự xác nhận theo đường miễn và ca đồng nghiệp từ chối.
- **Kịch bản Chrome chưa chạy, chưa sửa.** `ql-ban-hang-smoke.mjs` (bản ở `docs/evidence/2026-11-26-khung-goc-dot-d2/kich-ban/`) giả định công tắc «Cần kiểm vé» bắt đầu ở Tắt (bấm một lần ⇒ Bật) — nay công tắc mặc định Bật nên kịch bản sẽ đỏ ở bước đó. `xac-nhan-smoke.mjs` (trang đơn) chưa soát. Chưa giao người chấm giao diện (màn Dịch vụ & giá đổi giá trị mặc định của công tắc và một dòng chữ).
- **Màn hẹp «Dịch vụ & giá»:** luật «nhóm có vé cần kiểm thì mở sẵn» giữ nguyên, nên nay gần như mọi nhóm mở sẵn. Có đổi luật mở sẵn hay không là việc chọn giao diện, chưa làm.
- **Chữ còn lệch nhẹ, chưa sửa (chữ trên màn hình không đổi lần này):** bài hướng dẫn «Đánh dấu vé cần kiểm vé» chưa nói vé chưa gạt đang là cần kiểm; bài hướng dẫn Phí đưa đón có câu «Đơn do Đối tác gửi: nếu Nền tảng tính được phí thì đơn xác nhận luôn» (nay chỉ đúng với dịch vụ được miễn); mô tả «thật sự làm» của nút «Xác nhận đơn» trong bảng tham chiếu chưa nhắc việc người bấm thành người phụ trách.
- **Không có cách ghi thẳng dòng «cần» cho thứ đang cần theo mặc định** (phải tắt rồi bật) — xem «Điều AI tự áp» 3.
- **`tests/e2e/thoi-gian.json`** chưa có số đo của kịch bản mới (tính 15 giây khi chia nhóm; ở máy chạy 36 giây).
- **Đo khung gốc (`npm run do-khung`) chưa chạy.** Kịch bản gieo của nó (`scripts/giao-dien/do-khung-ci.mjs`) gửi «cần» cho ZDK1 rồi «Gửi kiểm vé» — đọc mã thì vẫn chạy được (đơn theo mặc định vẫn gửi kiểm vé được), chưa chạy thật.
- **Trước khi phát hành (việc của phiên điều phối, tiêu chí nghiệm thu của ADR):** trình chủ danh sách dòng «không cần» còn hiệu lực và trạng thái công tắc tự xác nhận nội bộ đọc từ bản chạy thật.
- **Lệnh nhập:** `tests/e2e/lib.mjs` là tệp điều khiển việc kiểm ⇒ `day-len` sẽ hỏi lý do (thêm `khaiKhongCanKiemVe`, `ensureFakeCatalog` khai đường miễn cho `ZE*`). `tests/e2e/danh-sach.mjs` và `scripts/thoi-gian-test.json` thuộc nhóm chỉ liệt kê.

## Kết quả kiểm (18/12/2026)
Người thi công tự chạy; đây là bằng chứng chạy được, chưa phải nghiệm thu (N8) — chờ người kiểm độc lập.
- **`npm run typecheck`:** 0 lỗi, mã thoát 0 (chạy lại sau lần sửa cuối).
- **Trước khi sửa mã (làm mốc):** 240 tệp bài liên quan, 3.056 bài, 0 đỏ.
- **Lượt tìm đỏ sau khi đổi luật:** 599 tệp bài liên quan, 6.565 bài, đỏ 153 ở 48 tệp; sau khi chỉnh khung thử và bài: 6.631 bài, đỏ 1 (máy canh Hướng dẫn, đã xử lý).
- **`npm test` đầy đủ, lượt một** (mã ở lần lưu `9ac815858`, tài liệu chưa lưu): bước 1 có 12.510 bài, đỏ 1 (`src/ben-thay-mat-xep-nhom.test.ts` — xem «Hàng rào»), mã thoát 1; bước 2 (bài đo giờ của hook) 1/1.
- **`npm test` đầy đủ, lượt hai** (sau lần lưu sửa `31731f5be`, cùng cây tài liệu của lần lưu này): bước 0 «kho trợ lý khớp mã»; bước 1 có 12.511 bài, 12.507 đạt, 0 đỏ, 4 «todo» có sẵn; bước 2 1/1; **mã thoát 0**. (Chạy hai lượt đầy đủ thay vì một, vì lượt một đỏ và phải sửa mã.)
- **e2e:** chạy trọn bộ MỘT lần để tìm đỏ — 707 giây, 9/116 đỏ (`ban-hang-phu-trach`, `nhap-tay-va-gia-doi-tac`, `bangtin`, `luat-ban`, `so-dai-ly-dot-2`, `ve-dien-tu`, `ve-tour-dao`, `tra-sau`, `tra-sau-dich-vu`); `audit-invariants` cuối bộ đạt. Sau khi sửa, chạy lại 13 kịch bản đã thêm / sửa / liên quan (`xac-nhan-don`, `ban-hang-phu-trach`, `gui-don`, `doi-tac-chua-co-vai-tro`, `nguoi-phu-trach-duyet-don`, cùng tám kịch bản đã sửa còn lại) trên mã cuối: **16/16 xanh** (13 kịch bản + ba bước kiểm log), 181 giây, mã thoát 0. CHƯA chạy lại trọn bộ e2e sau các sửa: các kịch bản còn lại không đổi và đã xanh ở lượt trọn bộ; mã chạy thật sau lượt đó chỉ đổi một chỗ không đổi hành vi (lần lưu `31731f5be`).
- **Chưa chạy:** kịch bản Chrome, đo khung gốc, `npm run kiem-truoc-nhap`, người chấm giao diện, người kiểm độc lập.

## Vòng sửa sau kiểm độc lập (18/12)
Các mục phía trên là hồ sơ của lượt thi công đầu, giữ nguyên; mục này ghi điều đã đổi sau đó (các dòng «chưa làm» về kịch bản Chrome, chữ hướng dẫn, luật mở sẵn nhóm, số đo e2e ở trên nay xem ở đây).

**Kết luận của người kiểm độc lập (chỉ đọc).** Đã đọc `a0442b16a..a19e64ce9`: không lỗi nặng; 83 + 276 + 223 bài chỉ định đều qua; ba cấu hình `tsc` 0 lỗi. CHƯA kiểm e2e và chưa thử phá.

**Điểm lệch chữ nhỏ, giữ theo kế hoạch, chờ trình chủ.** Người bấm xác nhận thẳng thành người phụ trách cả ở đường miễn (dịch vụ đã gạt tắt «Cần kiểm vé») và khi công tắc «Nhân viên tự kiểm vé đơn mình lập» Tắt. ADR Đ2 chỉ viết cho người được tự quyết; kế hoạch ghi rõ đây là điều AI tự áp để không còn đơn đã xác nhận mà không ai phụ trách («Điều AI tự áp» ở trên).

**Sáu việc của vòng này** (lần lưu `790e05573` cho việc 1–4; việc 6–7 ở lần lưu kế tiếp):
1. **Nhật ký thay đổi 3.109.** Câu «Bán hàng, Quản trị tự lập đơn vẫn bấm Xác nhận một lần» rộng hơn mã. Nay hai gạch: chỉ khi công tắc «Nhân viên tự kiểm vé đơn mình lập» đang bật (tên đúng như màn Dịch vụ & giá, `web/catalog-kiem-ve.ts`); vé đã gạt bật riêng «Cần kiểm vé» thì đơn vẫn phải «Gửi kiểm vé» như trước, công tắc tắt thì vé «Mặc định: cần kiểm» cũng vậy. Mỗi gạch ≤ 160 ký tự (155, 149).
2. **Luật mở sẵn nhóm ở màn hẹp «Dịch vụ & giá»** (`moSanNhomKiemVe`, `src/shared/dich-vu-kiem-ve.ts`): vế ba đổi thành «nhóm có vé KHÔNG cần kiểm» (`soCan < dichVu.length`); hai vế đầu giữ. **Phiên điều phối tự quyết** (bề mặt, đổi lại được): nhóm mở sẵn để chỉ ra ngoại lệ, mà từ ADR-0276 ngoại lệ là vé được miễn. Bài `src/shared/dich-vu-kiem-ve.test.ts` đỏ trước (mặc định ra `[true, true, true]`), xanh sau.
3. **Chữ nay sai sự thật, sửa tối thiểu, không đặt từ mới.** Bài hướng dẫn `phi-don` bước 4 (đơn Đối tác gửi chờ người kiểm vé; riêng dịch vụ đã gạt tắt «Cần kiểm vé» mới xác nhận luôn khi tính được phí); bài `dich-vu-can-kiem-ve` thêm một gạch «vé chưa ai gạt thì mặc định là cần kiểm vé»; bảng tham chiếu nút «Xác nhận đơn» (khi nào bấm được, người bấm thành người phụ trách) và nút «Gửi đơn» (mặc định mọi dịch vụ cần kiểm vé). Đã `npm run tham-chieu`, đọc lại hai bài rồi `npm run huong-dan:xem-lai` cho cả hai. Không vướng trần chữ nào.
4. **`tests/e2e/thoi-gian.json`:** thêm `nguoi-phu-trach-duyet-don: 36` (chạy riêng một lần: 36,0 giây, 4/4 xanh kể cả ba bước kiểm log).
5. **Luật giá với Thực tập trên đường «Gửi kiểm vé» → «Còn vé» — chỉ điều tra, không sửa mã, không viết bài.** Bước «Gửi kiểm vé» không xét luật giá (`src/modules/orders/xac-nhan-route.ts`, chú thích đầu route `gui-xac-nhan`). Bước «Còn vé» CÓ xét (`kiemCongXacNhan`, `src/modules/orders/xac-nhan-chung.ts`, gọi `viPhamGiaDanhMuc(actor, …)`) nhưng theo NGƯỜI BẤM Còn vé, không theo người lập; người bấm là Bán hàng / Quản trị nên luật không chặn (`viPhamGiaDanhMuc` ở `price-guards.ts` trả rỗng khi người thao tác không giữ quyền Đối tác / Thực tập). Cổng «giá danh mục đã đổi» cho đơn người lập là Đối tác / Thực tập chỉ bắt dòng danh mục có giá đã lưu khác giá hôm nay, không bắt dòng nhập tay hay dòng lệch đơn giá. Hệ quả: nháp CŨ của Thực tập có dịch vụ nhập tay (mục 10g của `tests/e2e/nhap-tay-va-gia-doi-tac.mjs`; nháp mới thì luật giá đã chặn lúc lập và lúc lưu) được người duyệt cho qua. Đây là điều ADR-0136 đã chốt ở mục «Làm rõ 25/10» («với đơn của Thực tập … giữ như hôm nay (xét theo người bấm Còn vé)»). Thử bằng bài nháp ngoài kho (khung `xac-nhan-khung.mjs`, nháp của Thực tập sửa thẳng trong cơ sở dữ liệu thành lệch giá / có dòng nhập tay): `/status` 409 `confirm_request_required`, `gui-xac-nhan` 201, Bán hàng khác «Còn vé» 200, đơn «đã xác nhận».
6. **Kịch bản Chrome** — bản chép 18/12 ở `docs/evidence/2026-12-18-adr-0276/kich-ban/` (bản cũ là hồ sơ có ngày, giữ nguyên), bảng `docs/KICH-BAN-CHROME.md` trỏ sang; mỗi chỗ đổi có dòng «[18/12]». Máy có `axe.min.js`, mọi lượt đặt `AXE_JS`. Ảnh ra ngoài kho.

   | Kịch bản | Bản cũ chạy 18/12 | Bản chép 18/12 | Còn đỏ (đỏ sẵn, không do ADR-0276, chưa chữa) |
   |---|---|---|---|
   | `xac-nhan-smoke.mjs` (bản 06/12) | 0 bước: đỏ ở phần dựng dữ liệu, «Chọn đối tác cho đơn.» (ADR-0250 Đ3, từ 9/12) | 10/10 ✓, có axe | không |
   | `ban-hang-phu-trach-smoke.mjs` (bản 27/10) | 0 bước: tài khoản Đối tác thử thiếu `vai` (ADR-0185); dừng mà không tắt máy thử | 15 ✓ / 3 ✗, có axe | 2, 2c: axe ở nút chuông; 9-doi-tac: form của Đối tác không còn khối «Người phụ trách» (chủ đổi 20/11) |
   | `ql-ban-hang-smoke.mjs` (bản D2), hai khổ | 3 ✓ / 5 ✗ (2, 3, 5, 6, 7) | 5 ✓ / 3 ✗; axe chưa chạy tới (nằm ở bước 2 và 6) | 2: nút đồng bộ `#pull` không còn; 6, 7: màn đủ không còn công tắc cả nhóm `ca-nhom` |

   Chỗ chữa do ADR-0276: công tắc «Cần kiểm vé» của vé và của nhóm bắt đầu ở Bật (ql bước 3, 5); đơn Đối tác gửi có vé chưa ai gạt thì chờ (xac-nhan thêm bước 4a; ban-hang O3: X bấm «Còn vé» thay «Nhận phụ trách»); nhánh B chỉ còn với dịch vụ đã gạt tắt (xac-nhan bước 4 gạt tắt TTB06 trước, dời sau bước 5); người xác nhận thẳng thành người phụ trách (ban-hang O2, O5 dựng bằng «mời một Bán hàng thứ ba rồi người đó từ chối»); thẻ «Đơn chưa có người phụ trách» hiện ngay (bỏ chờ 65 giây); gửi «cần» cho vé đang cần theo mặc định không ghi dòng nào nên kịch bản gạt tắt rồi gạt bật TD101 để có vé «gạt bật riêng».

   **Người thi công tự quyết thêm (phiên điều phối bác được):** hai kịch bản đầu đỏ sẵn ngay ở phần dựng dữ liệu nên không bước nào chạy tới; bản chép vá hai chỗ dựng dữ liệu đó (tài khoản Đối tác thử kèm `vai`; đơn của Bán hàng kèm `bookerPartyId` của một tài khoản Đối tác dựng riêng), đánh dấu «[18/12 — đỏ sẵn]», để quan sát được các bước của ADR-0276. Không chữa bước giao diện đỏ sẵn nào. Ba chỗ `docs/CHANGE-GUIDE.md` trỏ thẳng vào bản kịch bản cũ nay trỏ về bảng.

**Thấy thêm khi chạy kịch bản, chưa sửa (ngoài phạm vi vòng này):**
- **Chuông thông báo, lỗi có sẵn (không do ADR-0276):** người có hơn 9 tin chưa đọc thì chuông hiện «9+» còn tên đọc của nút là «Thông báo, N tin chưa đọc» ⇒ axe báo `label-content-name-mismatch` mức serious (`web/thong-bao-ui.ts`, `nhanSo` ở `web/thong-bao-logic.ts`; hai tệp không đổi từ `a0442b16a`). Bấm gì, thấy gì: Bán hàng được mời (X) mở một đơn có lời mời ở khổ 390 hoặc 1040 khi đang có hơn 9 tin. Chưa xác định được bản 27/10 trước ADR-0276 có vượt 9 tin không (bản đó không chạy được).
- **Không ghi thẳng được dòng «cần» cho vé đang cần theo mặc định** (đã nêu ở «Chưa làm / nợ»): trên màn, công tắc đã ở Bật với nguồn «Mặc định: cần kiểm»; muốn vé thành «gạt bật riêng» (để Bán hàng tự lập cũng phải «Gửi kiểm vé») thì phải gạt tắt rồi gạt bật. Lời gọi gửi «cần» trả 200 mà không ghi gì. Vẫn chờ chủ chọn.
- Ba bước đỏ sẵn của `ql-ban-hang-smoke.mjs` và bước 9-doi-tac: kịch bản lỗi thời, không phải lỗi giao diện. Bước 6 của ql còn một chỗ sẽ lệch do ADR-0276 khi chữa xong chỗ chờ (lọc «Cần kiểm vé» nay ra cả vé theo mặc định).

**Kết quả kiểm vòng này** (người thi công tự chạy, chưa phải nghiệm thu): `npm run typecheck` 0 lỗi, mã thoát 0. 24 tệp bài chỉ định tên (bảng tham chiếu, bảng từ giao diện, máy canh Hướng dẫn và ba bài `huong-dan*`, `changelog`, `app-info`, `dich-vu-kiem-ve`, `kiem-phan`, `release-lib`, `claude-md-gioi-han`, `goi-trang-nhe`, `kiem-truoc-nhap`, `claude-guard-luat` và các bài đọc những tệp vừa đổi): 444 bài, 444 đạt, mã thoát 0. `scripts/sinh-so-do-trang.mjs`: «kho trợ lý khớp mã, không đổi». KHÔNG chạy `npm test` đầy đủ, KHÔNG chạy trọn bộ e2e (phiên điều phối chạy `npm run kiem-truoc-nhap`). Tiến trình thử của vòng này (wrangler dev, Chrome ẩn) đã tắt hết; hai tiến trình sót do bản 27/10 dừng giữa chừng đã dừng theo số tiến trình.
