# Nhật ký thi công — ADR-0259 «mọi tài khoản tự thêm email đăng nhập»

- Kế hoạch: `docs/superpowers/plans/2026-12-10-email-dang-nhap-moi-tai-khoan-ke-hoach.md`. ADR: `docs/adr/ADR-0259-moi-tai-khoan-tu-them-email-dang-nhap.md` (accepted 10/12/2026).
- Worktree `.claude/worktrees/dang-ky-dung-ngay-85aac6`, nhánh `claude/loving-sutherland-11bd94`. Sổ này là hồ sơ có ngày: ghi phán quyết, lệch kế hoạch, nợ và kết quả từng task; không sửa lại cho khớp về sau.

## Phán quyết của phiên điều phối (10/12/2026, trước lần giao D1)

1. Gom task thành năm lần giao: D1 = Task 1 + 2, D2 = Task 3 + 4, D3 = Task 5 + 6, D4 = Task 7, D5 = Task 8. Task 0 và Task 9 do điều phối tự làm.
2. **Cách (b) của ADR Đ2.2:** tiêu mã trước bằng một lệnh ghi ngoài vé (khuôn `kiemMaBatEmail`), rồi một lô gồm câu ghi cột `staff.login_email` và dòng nhật ký. Lý do: cách (a) bắt câu ghi của `staff` đọc một view của `auth`, tức thêm một cạnh module mới, điều kế hoạch nói phải dừng hỏi chủ. Giá nếu sai: khi lô hỏng vì trùng (409) thì mã đã bị tiêu, người dùng phải xin mã mới; bất biến «cột không đổi khi mã chưa hợp lệ» vẫn giữ. Không thêm view `v_aut_*`.
3. Số migration **0229**. Bản chính tới 0228; không nhánh nào (`git ls-tree` mọi nhánh cục bộ) có 0229 trở lên; 0225–0227 chỉ nằm ở worktree của phiên khác.
4. `npm test`, e2e, đo khung đủ bộ chỉ chạy MỘT lần ở Task 9; giữa chừng chỉ `node --test` tệp liên quan và `npm run typecheck`.
5. Người kiểm độc lập chỉ ở Task 9, làm đúng sáu phép sửa cố ý của kế hoạch.

## Task 0 — chuẩn bị (10/12/2026)

Gộp `claude/tour-dao-signup-redesign-bccac2` (`7b52f6b35`) vào nhánh thi công; `origin/main` = `5bc632522` đã có sẵn trong nhánh. `npm ci` thoát 0.

### Bảng kiểm «Xong khi» (ADR-0259)

| # | Hành vi | Bài kiểm | Trạng thái |
|---|---|---|---|
| 1 | Nhân viên cũ thêm email ở «Tôi», đăng nhập lại bằng email + PIN; bằng số vẫn được | | |
| 2 | PIN sai ở bước gửi mã: không gửi thư, lượt sai tính vào chống dò PIN | | |
| 3 | Mã gửi A, xác nhận kèm B: từ chối, cột không đổi | | |
| 4 | Sai 5 lần hết mã; quá 10 phút từ chối; mã mới làm mã cũ hết dùng; vượt ba trần bị chặn; không khoá đăng nhập hay lớp hai | | |
| 5 | Email của tài khoản khác: gửi trả như thường, xác nhận 409, hai cột không đổi | | |
| 6 | Mã việc này không qua route xác nhận email lớp hai, và ngược lại | | |
| 7 | Sai bằng email 5 lần khoá cả đăng nhập bằng số 15 phút; Mở khoá gỡ cả hai; đăng nhập đúng gỡ cả hai | | |
| 8 | Đổi email: thư báo tới email cũ; nhật ký «đổi» không chứa địa chỉ; không bảng nào chứa mã thô hay địa chỉ thô của khoá chống dò | | |
| 9 | Phiếu xoá dữ liệu cá nhân và lệnh xoá tài khoản làm cột về rỗng; email thêm lại được ở tài khoản khác | | |
| 10 | npm test, typecheck, e2e, đo khung xanh; sáu phép sửa cố ý; chấm giao diện «Tôi» và Đăng nhập | | |

## D1 — Task 1 (migration) + Task 2 (auth: phát mã, kiểm mã) (10/12/2026)

### Phán quyết của người thi công (ghi lúc quyết)

1. **Cách (b), không view** (theo R1): migration 0229 chỉ thêm bảng `aut_login_email_code`, chỉ mục duy nhất một phần `aut_login_email_code_one_open (staff_id) WHERE used_at IS NULL AND revoked_at IS NULL`, chỉ mục `aut_login_email_code_created (created_at)` và trigger `xoa_tk_aut_login_email_code`. Không `v_aut_*`.
2. **Trần toàn hệ thống 60 thư mỗi giờ đếm dòng của bảng mã, không dùng khoá `login_attempt`** (lệch brief Task 2, vốn ghi «một khoá toàn hệ thống»). Lý do: câu dọn chung `attempt_prune` xoá mọi khoá không `dk:`/`moi:` quá 15 phút, nên khoá một giờ đặt ở đó thành trần 15 phút; muốn giữ phải sửa câu dọn chung và thêm câu dọn riêng. Tiền lệ: `MA_CHEN` của dang-ky (câu chèn có điều kiện đếm `dk_email_code` một giờ qua). Câu huỷ mã đang mở và câu chèn cùng đòi điều kiện trần trong MỘT lô, nên vượt trần thì mã đang mở cũ không bị huỷ. Dòng mã không bao giờ bị xoá nên câu đếm luôn đúng. Câu dọn chung KHÔNG sửa; ba khoá còn lại (`email-dn-mail:<id>`, `email-dn-nhan:<băm>`, `email-dn:<id>`) đều cửa sổ 15 phút nên câu dọn chung dọn đúng.
3. **Khoá băm có khoá ở auth** (`src/modules/auth/khoa-bam.ts`, `khoaBamAuth(secret, "email-dn" | "thr-email", giaTri)`): chép khuôn `khoaBam` vì auth không import dang-ky; khoá dẫn xuất riêng "td-auth-bam-v1". Task 5 dùng lại mục đích "thr-email". `code_hash` giữ `emailCodeHash` (SHA-256 "<staffId>:<id>:<mã>") như brief.
4. **So băm địa chỉ nằm ở MỘT chỗ**: điều kiện `email_hash = ?` của câu tiêu `login_email_code_try`; sai địa chỉ thì như sai mã (đếm một lần sai cho mã đó).
5. Trần sau chặn thì trả lại lượt đã đặt của trần trước (không thư nào đi). Gửi hỏng thì lượt vẫn tính và dòng mã vẫn còn (khuôn `guiMaBatEmail`).
6. SQL ở tệp nghiêm mới `src/modules/auth/email-dang-nhap-repo.ts`, khai vào `STRICT` của `src/architecture.test.ts` (siết). Cột N4 mới `aut_login_email_code.code_hash` thêm vào `N4_GHIM` (`src/hang-du-lieu.test.ts`) và `PHU_TRACH` (`tests/audit/nhat-ky-hang.mjs`) — đều là siết.
7. Thư mã: mẫu riêng `thuMaEmailDangNhap` ở auth (tiền lệ `emailBody`), chữ chờ chủ chọn, khai khái niệm «Thư mã xác nhận email đăng nhập» (`cho-chon`) ở bảng khái niệm của bảng tham chiếu.
8. Rào nới (3) dùng đúng hai mục `NGOAI_VE`: `src/modules/auth/email-dang-nhap.ts#guiMaEmailDangNhap`, `#kiemMaEmailDangNhap`, có chú thích trích lời chủ. Không nới rào nào khác.
9. Hàm gỡ khoá chống dò theo email (R4) KHÔNG làm ở D1: brief Task 1–2 không giao; ghi cho điều phối.

### Quan sát chặn thật (P16) — 10/12/2026, sửa cố ý → đỏ → hoàn nguyên → xanh

| # | Sửa cố ý | Bài đỏ |
|---|---|---|
| 1 | Bỏ trigger `xoa_tk_aut_login_email_code` | `src/migrations-email-dang-nhap.test.ts` (e); `src/migrations-thung-rac-ho-so.test.ts` «quét lược đồ» |
| 2 | Chỉ mục «một mã đang mở» thành chỉ mục thường | `src/migrations-email-dang-nhap.test.ts` (d) |
| 3 | CHECK `attempts BETWEEN 0 AND 6` | `src/migrations-email-dang-nhap.test.ts` (c) |
| 4 | Câu tiêu bỏ so `email_hash` (`OR 1`) | `email-dang-nhap.test.ts` «mã gửi tới A mà xác nhận kèm B» |
| 5 | Trần thư theo tài khoản 3 → 4 | `email-dang-nhap.test.ts` «trần thư theo tài khoản» |
| 6 | Trần theo địa chỉ nhận 3 → 99 | `email-dang-nhap.test.ts` «trần thư theo địa chỉ nhận» |
| 7 | Trần toàn hệ thống 60 → 61 | `email-dang-nhap.test.ts` «trần toàn hệ thống» |
| 8 | Bỏ vế `attempts >= 5` (trần theo mã) | `email-dang-nhap.test.ts` «sai 5 lần thì mã hết dùng» |
| 9 | Trần sai theo tài khoản 5 → 6 | `email-dang-nhap.test.ts` «trần theo tài khoản» (và ca «không bảng nào chứa mã thô», dùng hằng) |
| 10 | Khoá lần sai thành `mfa:<id>` | `email-dang-nhap.test.ts` «trần theo tài khoản … không khoá mfa: hay phone:» |
| 11 | Đổi tên mục `NGOAI_VE` của `kiemMaEmailDangNhap` | `src/lan-gui-no.test.ts` T17 |
| 12 | Hạ `aut_login_email_code.code_hash` N4 → N2 | `src/hang-du-lieu.test.ts` «N3 và N4 ghim nguyên văn» |

Hoàn nguyên xong, sáu tệp bài liên quan xanh (48/48).

## Nợ, lỗi nhỏ (sửa gom trước Task 9)

(chưa có)

## B — Task 7–8 (giao diện, tài liệu) (10/12/2026)

Người thi công: trợ lý con phần B, làm trong CÙNG worktree với phần A (phán quyết điều phối: lần giao đầu vào worktree `email-dn-giao-dien-tam` bị hook cách ly worktree chặn, không lách). Không `git add`, không lưu: điều phối lưu sau khi A xong.

**Phán quyết / lệch:**
- B1 — Luật thuần ở tệp MỚI `src/shared/email-dang-nhap-hien-thi.ts` (`emailDangNhapTuO`, `dongEmailDangNhap`, `CHUA_CO_EMAIL_DANG_NHAP`), không thêm vào `dinh-danh-dang-nhap.ts`: gói Đơn hàng đo 129.639 / trần 129.643 trước khi làm và kéo `hai-lop-hien-thi.ts`; tệp mới chỉ `web/account.ts` nhập. `hai-lop-hien-thi.ts` không đụng.
- B2 — Khối riêng `<section id="email-dang-nhap">` (trước `#mfa`), id `email-dn-*`: định danh đăng nhập khác yếu tố lớp hai (ADR-0001), để bài / kịch bản hai lớp không bắt nhầm. Không thêm CSS (chỉ lớp có sẵn: `khoi`, `khoi-dau`, `mfa-enroll`, `actions`, `alert`, `muted`, `maint-state`, `mfa-note`, `oMaSau`).
- B3 — Câu lỗi cả hai bước = nguyên câu máy chủ (`loiGuiThu`); KHÔNG `loiHaiLop` (thay mọi 429 bằng câu lớp hai). Lỗi thì xoá ô PIN / ô mã.
- B4 — «Gửi lại mã» (phụ) đổi thành «Quay lại» (chữ dùng chung): nút thứ hai «Gửi lại mã» cấp phụ làm `src/cap-nut.test.ts` vượt trần 25 (đỏ thật, đã thấy 26 > 25); gửi mã mới vốn phải nhập lại PIN nên về bước một là đúng luồng. Nút mở «Thêm email đăng nhập» cấp chính / «Đổi email đăng nhập» cấp phụ theo bảng động từ.
- B5 — Dòng «Đăng nhập bằng» dựng / thay bằng `datDongDangNhapBang` từ `r.loginEmail` (cả khi trước đó chưa có dòng, cả lần đổi thứ hai trong cùng trang); `/api/auth/me` không đổi.
- B6 — Chữ gợi ý màn Đăng nhập: «09xx xxx xxx hoặc ten@vidu.com».
- B7 — `TEN_NHIEU_HANG` thêm «Gửi mã» loại `cho-chu` (đăng ký đối tác và email đăng nhập là hai việc khác nhau cùng tên; dòng việc của A làm bài «tên nhiều hàng» đỏ). Chủ chọn có tách tên không.
- B8 — Nhật ký thay đổi: SỐ TẠM 3.91 (sau 3.89 trên nhánh, 3.90 đang xếp hàng); bước A.0 lúc nhập đặt lại số.
- B9 — Tài liệu: sửa câu «chỉ tài khoản tự mở có email» ở `docs/data-dictionary.json` (+ `npm run dict`), hai mục khái niệm «Số điện thoại hoặc email», «Đăng nhập bằng», chú thích `web/account.ts`; thêm khái niệm «Email đăng nhập» (cho-chon); `docs/SYSTEM-DESIGN.md` §4 (đoạn «Email đăng nhập»), §5 (cột `login_email`, bảng `aut_login_email_code`, dòng migration 0229); `docs/kernel-18.md` dòng 1, 4, 8, 12, 14, 16. Câu về gỡ khi xoá (Đ6 a) viết theo ADR, chưa đối chiếu mã của A.

**Kịch bản Chrome:** `docs/evidence/2026-12-10-email-dang-nhap/kich-ban/email-dang-nhap-smoke.mjs` (5 bước, 390 + 1280), dòng ở `docs/KICH-BAN-CHROME.md`. VIẾT, CHƯA CHẠY (route của A chưa xong lúc viết); chỉ `node --check`.

**P16:** rào mới duy nhất của B là bài luật thuần `email-dang-nhap-hien-thi.test.ts`: đỏ trước (ERR_MODULE_NOT_FOUND khi chưa có tệp), xanh sau (4/4). Bài `cap-nut` đã quan sát chặn thật nút «Gửi lại mã» thứ hai (26 > 25) rồi xanh sau khi đổi sang «Quay lại».

**Nợ của B:** chạy kịch bản Chrome có `AXE_JS`; người chấm giao diện chấm trang Tôi và màn Đăng nhập 390 + 1280 (Task 9).
