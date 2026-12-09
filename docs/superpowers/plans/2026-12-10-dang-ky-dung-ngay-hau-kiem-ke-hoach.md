# Kế hoạch thi công: đăng ký xong dùng ngay, Tour Đảo hậu kiểm sau (ADR-0257)

> **Cho người thi công:** dùng `superpowers:subagent-driven-development` (khuyến nghị) hoặc `superpowers:executing-plans`, làm từng task theo thứ tự; bước dùng ô `- [ ]`. Trước khi bắt đầu đọc ADR-0257 (đủ), trang ghép và đề xuất Hiến chương ở `docs/superpowers/specs/2026-12-10-dang-ky-dung-ngay-hau-kiem/`, đặc tả `docs/superpowers/specs/2026-12-10-dang-ky-dung-ngay-hau-kiem.md`. Mỗi task: bài kiểm đỏ trước, xanh sau (`CLAUDE.md` §7); thi công kiểu B (người kiểm độc lập chỉ ở Task 9, lỗi nhỏ ghi sổ, sửa gom).

**Mục tiêu:** một bản phát hành. Khi công tắc «Mở tài khoản ngay» bật, phiếu cá nhân lần đầu, không phần tổ chức, không trùng ai được tác nhân mở tài khoản ngay trong lời gọi gửi phiếu, với mã PIN người đăng ký đặt trên phiếu; đăng nhập được bằng số hoặc email; chưa trả sau kiểu nào tới khi một người hậu kiểm «Đạt». Mọi phiếu khác đi đường cũ.

**ADR:** ADR-0257 **accepted** 2026-12-10 (lời duyệt nguyên văn ở dòng Trạng thái). Xây trên HC-5.19 (khoá `xay_tren_cho_phep_adr_0257` ở `docs/quyen-hoan.json`). **Kernel 18:** dòng 1, 2, 4, 9, 10, 12.

**Kiểm kê:** đọc mã ngày 10/12/2026 ở bản chính máy `295180d12`. Mọi tên trong ADR mục «Tên giữ chỗ» kiểm lại ở Task 0.

## Ràng buộc chung

- **Công tắc gieo TẮT;** bật là việc của chủ trên bản chạy thật, sau khi bản đã triển khai.
- **Mọi ca không mở trả đúng thân của phiếu thường** (cùng mã trạng thái, cùng thân, `deepEqual`), chạy đủ chuỗi tra theo thứ tự cố định. Lô mở hỏng giữa chừng: phiếu ở `CHO_XAC_MINH`, người đăng ký nhận câu thường, log không kèm dữ liệu khai.
- **PIN không bao giờ vào bảng `dk_*`,** không vào nhật ký, không vào log.
- **Máy không bao giờ** gắn hồ sơ có sẵn, mở phiếu có phần tổ chức hay mã mời, mở phiếu gửi lại, mở khi một điều kiện đọc không được.
- **Đối tác cũ, tài khoản văn phòng tạo, hồ sơ duyệt bởi người: không đổi gì** (không dấu chờ hậu kiểm, không email đăng nhập).
- **Không cửa cấp phiên mới:** `src/modules/auth/cap-phien-bon-cua.test.ts` giữ bốn cửa.
- **Không cạnh module mới:** `billing`, `orders` đọc dấu qua view công bố của `parties`.
- **Chữ mới** vào bảng tham chiếu (`src/shared/bang-tham-chieu*.ts`, `npm run tham-chieu`) ở trạng thái chờ chọn: «Mở tài khoản ngay», «Chờ hậu kiểm», «Đạt», «Cần bổ sung», «Ngưng tài khoản», «Số điện thoại hoặc email», «Tài khoản đã mở», «Bạn sẽ đăng nhập bằng số điện thoại … hoặc email … cùng mã PIN này.», «Trả sau mở sau khi Tour Đảo kiểm tài khoản của bạn.», «Máy mở tài khoản» (tên tác nhân ở Nhật ký). Tra bảng trước khi đặt chữ nào khác.
- **Song song:** phiên «Thiết kế lại trang đăng ký» (nhánh `claude/tour-dao-signup-redesign-bccac2`, đặc tả `2026-12-10-tu-sua-chu-trang-gioi-thieu.md`) cũng thêm bảng vào module `dang-ky` và sửa `web/dang-ky.ts`, `web/dang-ky-gioi-thieu.ts`. Không chung bảng. Gộp bản chính ngay trước Task 1 và trước Task 7; số migration lấy lúc viết.

## Trọng tâm soát

1. Hai phiếu khác email, cùng số, gửi sát nhau ⇒ đúng một tài khoản; phiếu kia chờ văn phòng, nhận câu thường, không 500.
2. Hai **người** trùng nhau ở xác minh và duyệt vẫn bị vế «cùng người» chặn; chỗ nới chỉ mở khi cả hai là mã tác nhân.
3. Văn phòng lập đơn thay cho bên đặt chờ hậu kiểm: không trả sau, không «Trả lúc check-in»; đổi bên đặt một đơn đã xác nhận sang bên đặt đó bị trigger chặn khi bỏ qua máy chủ.
4. Đăng nhập: sai email, sai PIN, tài khoản ngưng, email chưa có ⇒ cùng một thân 401; bộ đếm khoá theo email; bảo trì chặn theo email.
5. Email đăng nhập chép từ `dk_identity` trước câu chuyển phiếu sang `DA_DUYET` (trigger `dk_registration_close_identity` hạ `is_open`).

## Người lập kế hoạch quyết (chủ bác được)

1. Chữ điều 5.29 của Hiến chương áp ở **Task 0**; hai dòng 5.11, 5.29 của bảng thi hành áp ở **Task 8**, khi đã có tên bài và ngày thấy chặn (bảng thi hành chỉ ghi cơ chế đã có). Lệch nhỏ so với câu «áp trong lần lưu đầu» của `DE-XUAT-HIEN-CHUONG.md`, cùng một phiên thi công.
2. Lõi duyệt và kích hoạt tách thành hàm dùng chung (Task 2) thay cho gọi route từ tác nhân: route cần `Ctx<"accounts">`, tác nhân không có.
3. Thư «Cần bổ sung» là một loại thư mới của `dang-ky` (khuôn ADR-0206 Đ13: không tên, không số, không liên kết).

### Task 0: chuẩn bị (không mã sản phẩm)

- [ ] Gộp bản chính mới nhất vào nhánh thi công; `npm ci` nếu `package-lock.json` đổi.
- [ ] Kiểm kê tên: `dk_decision_guard` bản mới nhất (hôm nay migration 0221), các trigger «Trả lúc check-in» (0187, 0194; bảng `ord_checkin_payment`), cột `orders.booker_party_id`, `MA_TAC_NHAN`, `BI_MAT`, `R-DK-*` trống kế tiếp, số migration lớn nhất mọi nhánh chưa gộp (`CLAUDE.md` §10). Ghi bảng tên thật vào sổ thi công `docs/superpowers/plans/2026-12-10-dang-ky-dung-ngay-hau-kiem-thi-cong-nhat-ky.md`.
- [ ] Kiểm kê **mọi đường** làm một đơn thành trả sau hoặc bật «Trả lúc check-in» (lưu, xác nhận, sửa tăng, đổi bên đặt, gộp hồ sơ, bảng `ord_checkin_payment`), ghi vào sổ; Task 4 phải phủ từng đường.
- [ ] Áp chữ điều 5.29 theo `DE-XUAT-HIEN-CHUONG.md` mục 1 vào `docs/ARCHITECTURE.md`, thêm một vế vào dòng Trạng thái đầu tệp (ngày, lời duyệt). Lưu.

### Task 1: dữ liệu (một migration)

- [ ] Bài đỏ trước (`src/migrations-hau-kiem.test.ts`, tên giữ chỗ): cột công tắc `dk_policy` mặc định 0; cột email đăng nhập `staff` duy nhất khi có giá trị; bảng dấu chờ hậu kiểm của `parties` và bảng kết luận hậu kiểm của `dang-ky` chặn sửa, xoá; view chờ hậu kiểm của `parties`.
- [ ] Dựng lại `dk_decision_guard` từ bản mới nhất: thêm vế tác nhân (công tắc, phần tổ chức hoặc mã mời, kết luận khác «hồ sơ mới», phiên bản khác 1, người xác minh không phải tác nhân; vế ngược); nới vế `dk_decision_same_person` **chỉ** khi người xác minh và người quyết cùng là `TU_MO_TAI_KHOAN`. Bài: mỗi vế một ca đỏ; hai người trùng vẫn đỏ.
- [ ] Trigger kết luận hậu kiểm: phiếu phải có quyết định `DUYET` của tác nhân; chặn kết luận cuối lần hai.
- [ ] Dựng lại trigger đơn: chặn trả sau hoặc «Trả lúc check-in» khi bên đặt trong view chờ hậu kiểm; gắn cột trạng thái **và** `booker_party_id`; phủ cả đường bật «Trả lúc check-in» ở `ord_checkin_payment` nếu Task 0 thấy đường đó sống sau xác nhận.
- [ ] `docs/data-dictionary.json` + `npm run dict`. Chạy `npm run db:migrate:local`.

### Task 2: lõi duyệt và kích hoạt dùng chung (đổi cấu trúc, không đổi hành vi)

- [ ] Tách từ `xacMinhDat` (`xac-minh-route.ts`), `duyetPhieu` (`duyet-route.ts`), `datPinKichHoat` (`kich-hoat-route.ts`) phần lõi nhận «người làm» (tài khoản hoặc mã tác nhân) và trả câu lệnh chưa chạy. Route cũ gọi lõi; mọi bài sẵn có của ba route xanh nguyên, không sửa bài.
- [ ] Câu tạo tài khoản (`createPartnerAccountOnPartyStatements` hoặc biến thể ở `src/modules/staff/index.ts`) nhận thêm email đăng nhập tuỳ chọn.

### Task 3: tác nhân và lệnh mở ngay

- [ ] `src/shared/permissions.ts`: ô `registration.auto_open` (hàng «chỉ Toàn quyền» + tác nhân), mã `TU_MO_TAI_KHOAN` trong `MA_TAC_NHAN`; nhãn nhật ký «Máy mở tài khoản».
- [ ] `parties`: hàm công bố `coHoSoMangLienHe(số, email)` trả đúng/sai, tính cả hồ sơ đã gộp, ở Thùng rác; câu đặt và gỡ dấu chờ hậu kiểm.
- [ ] `dang-ky`: tệp mới chứa `moNgaySauKhiGui` (tệp duy nhất dựng tác nhân này): `can()` trước, đọc đủ điều kiện Đ1.2 theo thứ tự cố định, lô = xác minh của tác nhân + `DUYET` + lô duyệt (email đăng nhập, dấu chờ hậu kiểm) + `KICH_HOAT` (PIN, bật tài khoản) theo Đ2. Nhật ký `staff_created` mang `agent_code`.
- [ ] `guiPhieu` (`phieu-route.ts`): nhận `pin` khi công tắc bật; `validateFreshPin`; quá 30 phút từ mốc bắt đầu phiên ⇒ 401 `can_ma_moi` (kiểm mốc đặt ở `/xac-nhan`); gọi `moNgaySauKhiGui` sau lô gửi; ca mở trả thân mới (tài khoản đã mở, định danh đăng nhập đã che), mọi ca khác trả thân cũ.
- [ ] `src/shared/lan-gui-bi-mat.ts`: thêm route gửi phiếu vào `BI_MAT`.
- [ ] `src/tac-nhan-tu-dong.test.ts`: thêm tệp dựng; hàm chỉ được nhập ở `phieu-route.ts`; chuỗi mã tác nhân chỉ ở bốn chỗ (ADR Đ3). Quan sát đỏ: gọi hàm từ route khác.
- [ ] Bài: ca mở (đăng nhập được bằng số và email); tám ca không mở `deepEqual`; PIN không có trong bảng `dk_*`; hai lời gọi song song cùng số.

### Task 4: cổng tiền

- [ ] `quyetTraSau` (`src/shared/tra-sau.ts`): `choHauKiem` bắt buộc, từ chối `cho_hau_kiem` trước mọi nhánh; bài kiểu (thiếu tham số không biên dịch) và bài mọi nhánh.
- [ ] `src/modules/billing/tra-sau.ts`: đọc view chờ hậu kiểm của `parties` theo bên đặt, truyền vào.
- [ ] «Trả lúc check-in»: hàm thuần ở `src/shared/tra-luc-checkin.ts` nhận cùng dữ kiện; lập, lưu nháp, `kiemCongXacNhan` (`src/modules/orders/xac-nhan-chung.ts`) chặn theo bên đặt; form ẩn lựa chọn.
- [ ] `PUT /api/orders/:id/booker` (`src/modules/orders/index.ts`): đơn trả sau hoặc «Trả lúc check-in» sang bên đặt chờ hậu kiểm ⇒ 409.
- [ ] Gộp hồ sơ (`src/modules/parties/gop.ts`, `gop-lo.ts`): một trong hai chờ hậu kiểm ⇒ 409, câu nói hậu kiểm trước.
- [ ] Bất biến `R-DK-9` (số kiểm lại ở Task 0) trong `scripts/audit-checks.mjs` + `src/audit-invariants.test.ts`.
- [ ] Quan sát đỏ cho trigger đơn: tắt cổng máy chủ cố ý ⇒ trigger chặn ⇒ hoàn nguyên.

### Task 5: email đăng nhập

- [ ] `staff`: hàm tra tài khoản theo email đăng nhập; `authenticate` nhận định danh số hoặc email.
- [ ] `POST /api/auth/login` (`src/modules/auth/index.ts`): một ô định danh; có «@» ⇒ email; cổng bảo trì tra theo email; `verifyPinThrottled` thêm khoá `email:` (cùng `PHONE_LIMIT`), khoá tự hết hạn; câu 400 đổi thành «Cần số điện thoại hoặc email và mã PIN 6 số.».
- [ ] Bài: bốn ca sai cùng thân; bộ đếm theo email; bảo trì theo email; `cap-phien-bon-cua.test.ts` xanh.
- [ ] `web/login.ts`: ô «Số điện thoại hoặc email» (ô gõ 16px, kiểu bàn phím phù hợp). `web/account.ts` (trang Tôi): dòng «Đăng nhập bằng: …» chỉ đọc.

### Task 6: hậu kiểm

- [ ] Route cổng `office` (đường giữ chỗ `POST /api/dang-ky/hau-kiem/:id/{dat,bo-sung,ngung}`), hỏi `registration.verify` + `party.view`; «Đạt» đòi «Đã gọi số điện thoại»; «Ngưng tài khoản» chỉ khi còn chờ hậu kiểm, dùng câu ngưng sẵn có của `staff` trong cùng lô; lô có câu chốt ở bảng kết luận; nhật ký người làm, không số, email.
- [ ] Danh sách «Chờ hậu kiểm» trong hàng chờ (`xemHangCho`, `web/dang-ky-hang-cho.ts` hoặc `web/xac-minh-hang-cho.ts` — chọn theo nơi Quản lý bán hàng đang xem): lúc mở, vai, «có phiếu tự khai đang chờ», lối sang hồ sơ; tên chỉ khi có `party.view`; nút chỉ cho người giữ ô.
- [ ] Thư «Cần bổ sung» (`mail.ts`, `thu-bao.ts`) và thẻ trên trang chủ đối tác trỏ «Hồ sơ của tôi».
- [ ] Bài: 403 khi thiếu ô; 409 các ca ADR Đ4; sau «Đạt» trả sau mở (bài nối với Task 4).

### Task 7: trang đăng ký và màn chính sách

- [ ] Gộp bản chính lần nữa (phiên trang giới thiệu có thể đã vào).
- [ ] `GET` cấu hình công khai của `dang-ky`: thêm đúng trạng thái công tắc.
- [ ] `web/dang-ky.ts` / `web/phieu-dang-ky.ts`: khi công tắc bật và phiếu không phần tổ chức, thêm ô mã PIN gõ hai lần và câu «Bạn sẽ đăng nhập bằng…»; ca mở ⇒ màn «Tài khoản đã mở» có nút «Đăng nhập» (điền sẵn định danh); `can_ma_moi` ⇒ xin mã email mới tại chỗ, giữ chữ đã gõ trong trang. Dựng bằng `h()`, không `innerHTML`, giá trị CSS bằng token (`web/CLAUDE.md`).
- [ ] `web/dang-ky-chinh-sach.ts`: công tắc «Mở tài khoản ngay» (chỉ Toàn quyền), lưu thành dòng chính sách mới có nhật ký như «Nhận đăng ký mới».

### Task 8: e2e, kịch bản Chrome, tài liệu

- [ ] `tests/e2e/dang-ky.mjs`: ca mở ngay đầu cuối (gửi phiếu → đăng nhập bằng email → đơn thanh toán ngay được, trả sau bị chặn → hậu kiểm «Đạt» → trả sau theo dịch vụ được); ca trùng đi đường cũ; cuối chạy `audit-invariants`.
- [ ] Kịch bản Chrome cho trang đăng ký, màn đăng nhập, hàng chờ (`docs/KICH-BAN-CHROME.md`).
- [ ] Áp hai dòng 5.11, 5.29 của bảng thi hành (`DE-XUAT-HIEN-CHUONG.md` mục 2, 3) với tên bài thật; `docs/SO-HANG-RAO.md` mỗi rào mới kèm ngày thấy chặn; `docs/kernel-18.md` dòng 1, 2, 4, 9, 10, 12; `docs/SYSTEM-DESIGN.md` §6, §7; `docs/CHANGE-GUIDE.md` nếu có công thức đổi; hướng dẫn đối tác (`src/shared/huong-dan-doi-tac.ts`: đăng nhập bằng số hoặc email).
- [ ] Mục nhật ký thay đổi mới (bước A.0, số phiên bản lấy lúc nhập).

### Task 9: kiểm độc lập, đánh giá giao diện, lệnh cho chủ

- [ ] `npm test`, `npm run typecheck` (0 lỗi), `npm run build:web`, `npm run test:e2e`, `npm run do-khung`: một lần ở cuối, đủ.
- [ ] Người kiểm độc lập chỉ đọc (`nguoi-kiem-doc-lap`), giao kèm mã lần lưu; làm đúng sáu phép sửa cố ý, mỗi phép đúng một bài đỏ: bỏ vế công tắc ở câu chốt; nới vế «cùng người» cho mọi người; cho một ca trùng trả thân khác; bỏ `choHauKiem` ở cổng xác nhận; bỏ cột bên đặt khỏi trigger đơn; gọi hàm mở từ route khác.
- [ ] Người đánh giá giao diện (`nguoi-danh-gia-giao-dien`) cho trang đăng ký, màn đăng nhập, hàng chờ, ở khổ 390 và 1280.
- [ ] Báo cáo theo `docs/superpowers/specs/MAU-BAO-CAO-KET-QUA.md`; đưa chủ lệnh `day-len` (một khối `cd <thư mục gốc> && …`), nói rõ có cần triển khai; nhắc việc của chủ trước khi bật công tắc (ADR-0257 «Hệ quả»).

## Nợ biết trước (không làm bản này)

Đổi hay gỡ email đăng nhập; «Quên mã PIN» qua email; email đăng nhập cho tài khoản cũ; cân thời gian trả lời giữa ca mở và ca không mở; bảng mở khoá theo email cho Quản trị; trần số tài khoản mỗi ngày (chỉ thêm nếu thấy rác).
