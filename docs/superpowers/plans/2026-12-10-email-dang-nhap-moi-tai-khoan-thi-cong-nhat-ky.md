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
| 1 | Nhân viên cũ thêm email ở «Tôi», đăng nhập lại bằng email + PIN; bằng số vẫn được | `email-dang-nhap-route.test.ts` «thêm: gửi mã…»; `dang-nhap-email.test.ts` «email đăng nhập + PIN ⇒ 200…»; e2e `email-dang-nhap` ca 1–2 | có bài, xanh (10/12) |
| 2 | PIN sai ở bước gửi mã: không gửi thư, lượt sai tính vào chống dò PIN | `email-dang-nhap-route.test.ts` «PIN sai ở bước gửi…»; e2e ca 5 (401, không dòng mã) | có bài, xanh |
| 3 | Mã gửi A, xác nhận kèm B: từ chối, cột không đổi | `email-dang-nhap.test.ts` «mã gửi tới A mà xác nhận kèm B…»; `email-dang-nhap-route.test.ts` cùng tên | có bài, xanh |
| 4 | Sai 5 lần hết mã; quá 10 phút từ chối; mã mới làm mã cũ hết dùng; vượt ba trần bị chặn; không khoá đăng nhập hay lớp hai | `email-dang-nhap.test.ts` «sai 5 lần…», «quá 10 phút…», «gửi mã mới thì mã cũ hết dùng…», ba bài «trần thư…» / «trần toàn hệ thống…», «trần theo tài khoản…» | có bài, xanh |
| 5 | Email của tài khoản khác: gửi trả như thường, xác nhận 409, hai cột không đổi | `email-dang-nhap-route.test.ts` «email đã là email đăng nhập của tài khoản khác…»; e2e ca 4 | có bài, xanh |
| 6 | Mã việc này không qua route xác nhận email lớp hai, và ngược lại | `email-dang-nhap.test.ts` «mã của việc này không qua /api/account/mfa/email/confirm…»; `email-dang-nhap-route.test.ts` «mã của việc này không qua route xác nhận email lớp hai…» | có bài, xanh |
| 7 | Sai bằng email 5 lần khoá cả đăng nhập bằng số 15 phút; Mở khoá gỡ cả hai; đăng nhập đúng gỡ cả hai | `dang-nhap-email.test.ts` «ADR-0259 Đ3 (thay đoạn ghim cũ)…», «…sai bằng số rồi đúng bằng số…», «…«Mở khoá» của Quản trị gỡ cả…» | có bài, xanh |
| 8 | Đổi email: thư báo tới email cũ; nhật ký «đổi» không chứa địa chỉ; không bảng nào chứa mã thô hay địa chỉ thô của khoá chống dò | `email-dang-nhap-route.test.ts` «đổi: thư báo đi tới email CŨ…», «không lộ…»; `email-dang-nhap.test.ts` «không bảng nào chứa mã thô…»; e2e ca 3 | có bài, xanh |
| 9 | Phiếu xoá dữ liệu cá nhân và lệnh xoá tài khoản làm cột về rỗng; email thêm lại được ở tài khoản khác | `src/email-dang-nhap-xoa.test.ts` «Xoá tài khoản…», «Thực hiện phiếu xoá dữ liệu cá nhân…» | có bài, xanh |
| 10 | npm test, typecheck, e2e, đo khung xanh; sáu phép sửa cố ý; chấm giao diện «Tôi» và Đăng nhập | typecheck 0 lỗi; e2e `email-dang-nhap` 5/5 chạy lẻ (10/12) | CHƯA: `npm test` đủ bộ, e2e đủ bộ (có audit-invariants), đo khung, người kiểm độc lập, người chấm giao diện (Task 9) |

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

Đã gom và làm ở mục «Sửa gom trước Task 9» cuối tệp (khái niệm còn thiếu, «Sẽ xoá», e2e).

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

## A — Task 3–6 (10/12/2026)

Commit: Task 3 `e26cb3d06`, Task 4 `889b6e00f`, Task 5 `6503277f0`, Task 6 `577556e57`. Báo cáo đủ: `.superpowers/sdd/2026-12-10-email-dang-nhap-moi-tai-khoan-ke-hoach/task-3-6-report.md`.

### Phán quyết của người thi công (ghi lúc quyết)

1. **Task 3:** `datEmailDangNhapStatements` / `goEmailDangNhapStatements` ở `staff/index.ts`, hai câu `defineSql` (`set_login_email`, `clear_login_email`) ở `staff/repository.ts`. Bài `src/modules/staff/email-dang-nhap.test.ts` gọi thẳng hai hàm hàng của repository (index.ts import thư mục nên `node --test` không nạp được). Khảo sát câu UPDATE `staff` (`src/migrations-thung-rac-ho-so.test.ts`) 8 → 10, đã rà và ghi lý do ở chỗ khai (sót ở Task 3, sửa trong commit Task 5).
2. **Task 4, hợp đồng:** theo đúng `src/shared/contracts.ts`: PIN sai ⇒ 401 `invalid_pin` (đổi từ 401 `invalid_credentials` của bộ chống dò); `same_email` 400; `login_email_taken` 409; `mail_failed` 502; `too_many_attempts` 429 có Retry-After (thêm biến thể chữ `gui_thu_email_dn` của `tooMany`, chữ chờ chọn). Trường mã là `code`.
3. **Chuẩn hoá email một hàm** `chuanHoaEmailMoi` ở auth (không ở `src/shared`, để không chạm gói giao diện): không dấu phẩy → NFC → `normalizeEmail` (khuôn chặt lớp hai) → `chuanHoaEmailDangNhap` (≤ 200, chữ thường, không khoảng trắng). `EMAIL_RE` cho mọi ký tự không phải khoảng trắng / «@», nên NFC có tác dụng với chữ có dấu.
4. **R4:** hàm duy nhất `goKhoaTheoEmailStatements(db, secret, email)` ở `auth/throttle.ts` (bọc `goKhoaDangNhapTheoEmailStatements(env, email)` ở index); route xác nhận gộp câu vào CHÍNH lô đặt cột — lô hỏng (409) thì khoá còn nguyên, không cần mục `NGOAI_VE`. Task 5 chỉ đổi ruột (băm + khoá đệm).
5. **Nhật ký:** mã tạm `login_email_set`, nhãn «Đặt email đăng nhập» (CHỜ CHỦ CHỌN), chi tiết cố định «thêm»/«đổi», tầng KHONG_CHAM; xếp vào hai danh sách ẩn của `lich-su-noi-bo.ts`, `lich-su-doi-tac.ts` cạnh `pin_changed`.
6. **Thư báo đổi email:** mẫu riêng `thuBaoDoiEmailDangNhap` + `guiThuBaoDoiEmailDangNhap` ở `auth/email-dang-nhap.ts` (khuôn `thuBaoNguoiQuanLyCu`), gửi trong `exec.waitUntil`, log chỉ `email_dn_notice_failed` + lý do cố định. Chữ chờ chọn — CHƯA khai khái niệm ở bảng tham chiếu (tệp khái niệm thuộc phần B): nợ cho điều phối.
7. **Rào nới đúng hai chỗ được cho:** `cua_ghi` hai mục; trần gói Đơn hàng 129.643 → 129.695 (+52 byte, đo thật; bỏ riêng thay đổi `BI_MAT` thì gói về ≤ trần cũ). Không nới rào nào khác. Các chỗ cập nhật theo (không phải nới): SNAPSHOT 657 → 659, `SO_ROUTE` bài xem-như-vai 657 → 659 (sót ở Task 4, sửa trong commit Task 5), số route ghi `lan-gui-phu-route` 319 → 321, ba danh sách Thùng rác, `BANG_STAFF`, hai dòng `bang-tham-chieu-viec.ts` (cho-chon), PHU_TRACH của `aut_login_email_code.code_hash` trỏ bài route.
8. **Task 5 (ADR-0259 Đ3 — THAY đoạn ghim cũ của ADR-0257 Đ6.2 ở `dang-nhap-email.test.ts`):** đăng nhập bằng email tra tài khoản (`findStaffByLogin`) trước, khoá `email:<khoaBamAuth(secret,"thr-email",email)>` + khoá theo số của tài khoản; email lạ ⇒ khoá đệm `email-dem:<cùng băm>` (theo địa chỉ, không chung toàn hệ thống — chung thì 5 lần email lạ sẽ làm mọi email lạ 429 còn email có thật 401, lộ). Đăng nhập đúng gỡ số + email, KHÔNG gỡ `mfa:`. Hàm dùng chung `unlockLoginStatements(env, {id, phone})` (async) gỡ `phone:`/`email:`(+đệm)/`mfa:` cho Mở khoá (cùng lô nhật ký), đặt lại PIN, đặt PIN bằng Face ID (lần ghi thứ hai như cũ) và đổi PIN (trong lô). Bỏ `unlockLogin`, `unlockPhone` (chỉ gỡ theo số). Giữ ngoại lệ tài khoản dùng thử (số dùng thử không đếm theo số).
9. **Task 6:** `parties` không có cạnh tới `staff` ⇒ lời tiêm `cauGoEmailDangNhap` của gốc lắp ráp (khuôn `cauAnDanhPhien`, thiếu tiêm ⇒ 503); lô Xoá tài khoản gọi thẳng staff (cạnh accounts → staff có sẵn). Không thêm cạnh. Chỉ số kết quả lô đọc `kq[0]` nên không lệch. `PHAN_GIU_LAI` không có mục email đăng nhập — đúng sự thật sau (a); chỉ thêm chú thích + bài canh.

### Lệch, nợ, bàn giao

- `src/bang-tham-chieu.test.ts`: tôi KHÔNG chạy lại `npm run tham-chieu` sau khi phần B nhập; điều phối chạy lại `docs/BANG-THAM-CHIEU.md` một lần cuối.
- Khái niệm «Thư báo đổi email đăng nhập» (chữ chờ chọn) chưa khai ở `bang-tham-chieu-khai-niem.ts`.
- Màn «Sẽ xoá» của phiếu xoá (`web/phieu-xoa.ts`, `web/ho-so-cua-toi.ts`) chưa nói email đăng nhập cũng bị xoá — việc giao diện.
- e2e chưa có ca cho việc này (gieo mã cần HMAC "email-dn" với SESSION_SECRET của e2e — mối lo #2 của D1).
- Câu 503 «Chưa thực hiện được: thiếu phần xoá email đăng nhập…» chỉ hiện khi cấu hình hỏng.

### Quan sát chặn thật (P16) — 10/12/2026, sửa cố ý → đỏ → hoàn nguyên → xanh

| # | Sửa cố ý | Bài đỏ |
|---|---|---|
| A1 | Bỏ câu gỡ khoá R4 khỏi lô xác nhận | `email-dang-nhap-route.test.ts` bài 7 |
| A2 | Regex trùng sai (`staff.phone_x`) | bài 5 |
| A3 | Chi tiết nhật ký kèm email | bài 6 |
| A4 | Bỏ nhánh PIN sai ở gửi mã | bài 2 |
| A5 | Thư báo gửi tới email mới | bài 6 |
| A6 | Đổi đường mục `cua_ghi` gửi mã | `route-write-guard.test.ts` 2 bài |
| A7 | Bỏ hai mục `BI_MAT` | `lan-gui-ve.test.ts` T16 |
| A8 | Bỏ lời gọi `doNhatKyHang` ở bài route | `nhat-ky-hang.test.ts` (2) |
| B1 | Email có tài khoản không trừ khoá số | `dang-nhap-email.test.ts` 3 bài |
| B2 | Khoá email lưu địa chỉ thô | 3 bài |
| B3 | Bỏ khoá đệm của email lạ | bài email lạ |
| B4 | Hàm dùng chung bỏ khoá email | bài Mở khoá |
| B5 | Đăng nhập bằng số không gỡ khoá email | bài trộn số/email |
| B6 | Đăng nhập đúng gỡ `mfa:` | bài «không gỡ mfa:» |
| C1 | Bỏ câu gỡ email ở lô Xoá tài khoản | `email-dang-nhap-xoa.test.ts` bài 1 |
| C2 | Bỏ câu gỡ email ở lô phiếu xoá | bài 3 |
| C3 | Bỏ lời tiêm ở `src/index.ts` | bài 3 (503) |

## Sửa gom trước Task 9 (10/12/2026)

Người thi công: trợ lý con «sửa gom», cùng worktree. Commit `cc4fabf63` (chữ, «Sẽ xoá»), `cdf200767` (e2e). Báo cáo đủ: `.superpowers/sdd/2026-12-10-email-dang-nhap-moi-tai-khoan-ke-hoach/gom-report.md`.

**Phán quyết (ghi lúc quyết):**
- G1 — Bảng tham chiếu: thêm hai khái niệm `cho-chon` ngay sau «Thư mã xác nhận email đăng nhập»: «Thư báo đổi email đăng nhập» (chủ đề + thân của `thuBaoDoiEmailDangNhap`) và «Câu báo của email đăng nhập» (mọi câu máy chủ của hai route, câu 503 `erasure_unavailable` của phiếu xoá, nhãn nhật ký «Đặt email đăng nhập»; khuôn gom của ADR-0247). Sinh lại `docs/BANG-THAM-CHIEU.md`.
- G2 — «Sẽ xoá» (ADR-0259 Đ6 a): KHÔNG thêm trường vào DTO xem trước phiếu xoá (parties không có cạnh tới staff; đọc `staff.login_email` là cạnh mới ⇒ ngoài phạm vi). Đổi chữ dòng sẵn có thành «IP, thông tin máy và email đăng nhập», giá trị «Có tài khoản, sẽ xoá» / «Không có tài khoản» (cờ `phienDangNhap` vốn nghĩa là «hồ sơ có tài khoản», nên câu đúng cả khi tài khoản chưa có email). Câu ở «Hồ sơ của tôi» thêm «email đăng nhập». Hai dòng việc tả lô xoá ở `bang-tham-chieu-viec.ts` nói thêm email đăng nhập bị gỡ. `src/shared/xoa-an-danh-hien-thi.ts` không có danh sách «Sẽ xoá» (chỉ `PHAN_GIU_LAI`, đã đúng và có bài canh) ⇒ không đổi. Không thêm phần tử, không thêm nút: `cap-nut`, `goi-trang-nhe` xanh, không nới rào nào.
- G3 — e2e `tests/e2e/email-dang-nhap.mjs` (khai ở `danh-sach.mjs` sau "hai-lop-email"): bốn tài khoản Bán hàng dùng một lần, email ngẫu nhiên. Mã: lệnh gửi mã THẬT tạo dòng (502 vì máy e2e không người gửi; `email_hash` đã đúng nên không cần SESSION_SECRET), kịch bản UPDATE `code_hash` = SHA-256("<staffId>:<id>:<mã>") — khuôn `gieoMaEmail`. Năm ca: (1) thêm; (2) đăng xuất, đăng nhập bằng email (gõ hoa) + PIN, rồi bằng số; (3) đổi sang email thứ hai — nhật ký «thêm», «đổi», không địa chỉ, email cũ 401, email mới 200; (4) email của tài khoản khác: gửi như thường, xác nhận 409 `login_email_taken`, hai cột không đổi, không dòng nhật ký; (5) PIN sai ở gửi mã: 401 `invalid_pin`, không dòng mã.
- G4 — Sửa chú thích `loginEmail` ở `src/shared/contracts.ts` (câu «CHỈ tài khoản do máy mở có» đã sai từ ADR-0259).

**Đã kiểm:** `npm run typecheck` 0 lỗi; bảng tham chiếu + bảng từ + cấp nút + gói trang nhẹ + hồ sơ của tôi + xoá email: 77/77; 39 tệp bài quét `web/` hoặc phiếu xoá: 305/305; `kiem-phan.test.ts` 19/19; `npm run test:e2e -- email-dang-nhap` xanh (5 ca, 49 giây). Chạy lẻ theo tên nên KHÔNG có audit-invariants cuối phần — để lượt e2e đủ bộ của Task 9.

**P16:** e2e mới không phải rào mới (các rào đã quan sát chặn ở D1, A, B); chưa làm phép sửa cố ý riêng cho kịch bản e2e.

**Còn lại cho Task 9:** `npm test` đủ bộ, e2e đủ bộ, đo khung, người kiểm độc lập, người chấm giao diện (thêm màn xem trước phiếu xoá và mục «Yêu cầu xoá dữ liệu» ở Hồ sơ của tôi vì chữ đổi).

## Sửa cuối trước Task 9 (10/12/2026)

Sau người kiểm độc lập (ĐẠT, không HIGH) và người chấm giao diện (không Nặng). Báo cáo đủ: `.superpowers/sdd/2026-12-10-email-dang-nhap-moi-tai-khoan-ke-hoach/fix-cuoi-report.md`.

**Phán quyết (ghi lúc quyết):**
- F1 — Bài `src/modules/accounts/mo-khoa-sau-doi-pin.test.ts`: đổi PIN và đặt lại PIN chạy cả ứng dụng trên SQLite thật (gieo `phone:`, `email:` + `email-dem:` dạng băm, `mfa:<id>` ⇒ sau lệnh cả bốn khoá về 0); Face ID cần chữ ký WebAuthn thật nên là bài tĩnh trên thân route `pin-by-passkey` (đúng một lời gọi `unlockLoginStatements` trong một `env.DB.batch`, sau `setPinStatement`).
- F2 — `src/shared/router.ts`: `cauGoEmailDangNhap` thành bắt buộc như `cauAnDanhPhien`; typecheck 0 lỗi (khung thử dùng router thật nên không phải sửa).
- F3 — Bổ sung dòng thiếu ở Task 3: khảo sát câu UPDATE `staff` ở `src/migrations-thung-rac-ho-so.test.ts` (`CAU_SUA_HO_SO_TAI_KHOAN`) đi từ 8 lên 10 (hai câu `set_login_email`, `clear_login_email`; đã rà và ghi lý do ngay chỗ khai). Là cập nhật số đếm đã rà, không nới rào.
- F4 — Giao diện khối «Email đăng nhập»: câu «Đã lưu…» dùng hộp `alert ok` (xanh thành công, lớp đã có) thay hộp vàng; nhãn «Mã PIN hiện tại» thêm khoảng trên bằng token `--s2` như nhãn «Nhập lại PIN mới» (không giá trị CSS mới). Câu 409 thành «Email này đang dùng để đăng nhập một tài khoản khác. Hãy nhập email khác.» (máy chủ, bài, `contracts.ts`, bảng tham chiếu cùng đổi; ADR đã duyệt không sửa); ở bước nhập mã, gặp 409 trang đưa người dùng về bước một kèm câu đó (mã đã tiêu). Chữ mới vẫn `cho-chon`.
- F5 — «Sẽ xoá» (thay phán quyết G2 về nhãn): trả nhãn «IP và thông tin máy đăng nhập» / «Có, sẽ xoá» như cũ, thêm dòng riêng «Email đăng nhập» / «Nếu có, sẽ gỡ» (hoặc «Không có tài khoản») — cột giá trị thẳng hàng; vẫn đúng sự thật vì cờ `phienDangNhap` nghĩa là «hồ sơ có tài khoản», tài khoản có thể chưa có email.
- F6 — T6 (hình nút): khối mới chỉ dùng `.nut` với ba cấp có sẵn `chinh`, `phu`, `loi` (không lớp, cỡ, bo góc mới); các nút cũ của trang /account đã tạo ra các hình còn lại. Chưa đo trước/sau bằng máy (không dựng được bản cơ sở), kết luận từ mã: khối không thêm hình nút mới ngoài ba cấp chuẩn; chủ quyết ngưỡng T6 của cả trang.

**P16 (sửa cố ý → đỏ → hoàn nguyên → xanh):** bỏ `unlockLoginStatements` ở dòng đổi PIN ⇒ bài đổi PIN đỏ; ở dòng Face ID ⇒ bài Face ID đỏ; ở dòng đặt lại PIN ⇒ bài đặt lại PIN đỏ (mỗi phép chỉ làm đỏ đúng một bài; hoàn nguyên ⇒ 3/3 xanh).
