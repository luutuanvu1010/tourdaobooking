# Nhật ký thi công — ADR-0257 «đăng ký xong dùng ngay, Tour Đảo hậu kiểm sau»

- Kế hoạch: `docs/superpowers/plans/2026-12-10-dang-ky-dung-ngay-hau-kiem-ke-hoach.md`. ADR: `docs/adr/ADR-0257-dang-ky-dung-ngay-hau-kiem.md` (accepted 10/12/2026). Đặc tả: `docs/superpowers/specs/2026-12-10-dang-ky-dung-ngay-hau-kiem.md`. Trang ghép, đề xuất Hiến chương: `docs/superpowers/specs/2026-12-10-dang-ky-dung-ngay-hau-kiem/`.
- Worktree `.claude/worktrees/hungry-mendeleev-eb4eec`, nhánh `claude/hungry-mendeleev-eb4eec`, gốc thi công `3bef97741`. Sổ này là hồ sơ có ngày: ghi phán quyết, lệch kế hoạch, nợ và kết quả từng task; không sửa lại cho khớp về sau.

## Phán quyết của phiên điều phối (10/12/2026, trước lần giao D1)

1. Gom mười task thành bảy lần giao: D1 = Task 0 + 1, D2 = Task 2 + 3, D3 = Task 4, D4 = Task 5 + 6, D5 = Task 7, D6 = Task 8; Task 9 do điều phối tự làm (lời chủ «gộp việc, 6–8 lần giao»).
2. Người rà từng task (chỉ đọc) chạy nền, không chặn lần giao sau; lỗi Critical / Important chuyển vào lần giao kế hoặc vòng sửa; lỗi Minor ghi sổ này, sửa gom trước Task 9.
3. Người kiểm độc lập (`nguoi-kiem-doc-lap`) chỉ ở Task 9, làm đúng sáu phép sửa cố ý của kế hoạch.
4. Số migration dự kiến **0228** (bản chính tới 0224; nhánh chưa gộp `diem-den-ban-2` tới 0227, `mot-loai-khach-ban-3` có 0225); người thi công kiểm lại lúc viết.
5. `npm test`, e2e, đo khung đủ bộ chỉ chạy MỘT lần ở Task 9; giữa chừng chỉ `node --test` tệp liên quan và `npm run typecheck`.
6. **Trigger đơn viết MỚI, tên mới.** Migration 0225 của nhánh chưa gộp `mot-loai-khach-ban-3` dựng lại `orders_delivered_lock`, `orders_trash_frozen_update`, `orders_trash_frozen_booker` và có câu điền `UPDATE orders SET booker_partner_snapshot`; `diem-den-ban-2` (0226, 0227) không chạm trigger `orders` hay `dk_*`. Để không va thứ tự gộp, lưới cơ sở dữ liệu của Đ5.4 là trigger MỚI (BEFORE INSERT và BEFORE UPDATE OF cột trạng thái, `booker_party_id`, cột kiểu trả), KHÔNG dựng lại trigger cũ nào của `orders`, danh sách cột KHÔNG gồm `booker_partner_snapshot`. Đúng nghĩa ADR (lưới gắn cả trạng thái lẫn bên đặt); lệch chữ «dựng lại» của ADR — chủ bác được (đổi thành dựng lại sau khi 0225 vào bản chính).
7. `dk_decision_guard`: không nhánh nào khác chạm ⇒ dựng lại từ bản mới nhất (0221) như kế hoạch.
8. Giữ chỗ (số 0228, bảng, module) đã ghi ở tờ ghi chú chung của nhóm phiên (`thi-cong-adr-0257-giu-cho.md`).

## Task 0 — chuẩn bị, kiểm kê (10/12/2026, bản `3bef97741`)

**Gộp bản chính:** điều phối đã gộp `claude/dang-ky-dung-ngay-85aac6` (tiến thẳng tới `11298eacc`) và bản chính ⇒ `3bef97741`, đã `npm ci`.

**Số migration.** `ls migrations` tới `0224_phi_don_ben_dat_tra.sql`. Mọi nhánh cục bộ và nhánh xa (`git ls-tree --name-only <nhánh> migrations/`): lớn nhất `0227_ngay_thu_phi_don_theo_diem_den.sql` (`claude/diem-den-ban-2-55356f`), kế đó `0225_don_co_doi_tac.sql` (`claude/mot-loai-khach-ban-3-9ab134`), còn lại ≤ 0224. Không tờ ghi chú nào giữ 0228 trở lên ngoài giữ chỗ của chính phiên này ⇒ **0228** đúng.

**Bảng tên thật (trước Task 1).**

| Thứ | Tên thật, nơi ở |
|---|---|
| Câu chốt | `dk_decision_guard` BEFORE INSERT ON `dk_decision`; bản mới nhất `migrations/0221_so_gpkd_chon_duoc_bat_buoc.sql` = chép nguyên 0174 (vế `dk_decision_state`, `_version`, `_no_match`, `_no_org_match`, `_not_verified`, `_same_person` (chỉ khi `super_admin_flag = 0`), `dk_activation_state`, `_done`, `_late`). Thông báo được máy chủ dịch ở `loiLoDuyet` (`src/modules/dang-ky/xac-minh.ts`) theo tiền tố. |
| Chính sách đăng ký | `dk_policy`, chỉ-thêm; dòng hiệu lực = `valid_from_at` lớn nhất ≤ lúc xét (câu máy chủ `policy_current` ở `src/modules/dang-ky/repository.ts`, tham số ISO giờ UTC). Câu đổi công tắc `policy_switch_insert` (cùng tệp) chép từng cột của dòng đang hiệu lực. |
| Phiếu | `dk_registration`: `match_kind` ('NEW' / 'EXISTING'), `verified_by`, `verified_version`, `current_version`, `org_role_code`, `org_match_kind`, `invite_id` (mã mời, 0176). Phần tổ chức: bảng `dk_submission_org` (mỗi phiên bản một dòng). Danh tính email: `dk_identity.subject` (chữ thường). |
| «Trả lúc check-in» | Bảng chỉ-thêm `ord_checkin_payment` (0187: `order_id`, `enabled`, `valid_from_at`; dòng hiệu lực = `valid_from_at` lớn nhất); view `v_ord_tra_luc_checkin`. Trigger: `ord_checkin_payment_draft_only` (BEFORE INSERT — chỉ khi đơn còn nháp), `ord_checkin_payment_no_update`, `_no_delete`; `orders_checkin_payment_prepaid` (0187) và `orders_checkin_service_allowed` (0194) đều BEFORE UPDATE OF `status` ON `orders`, chỉ vế nháp → xác nhận; `bil_receipt_checkin_cash_only` (billing). |
| Cột quyết trả sau | `orders.payment_term` ('PREPAID' / 'CREDIT'; khoá sau nháp bởi `orders_payment_term_locked`); `orders.credit_basis` ('LIMIT' theo hạn mức / 'SERVICE' theo dịch vụ, chụp MỘT lần ở câu chụp hạn trả của lô xác nhận — `orders_credit_basis_guard`); `credit_due_at`, `credit_grace_until`, `credit_due_date`. Đơn «Trả lúc check-in» vẫn `payment_term = 'PREPAID'`. |
| Bên đặt | `orders.booker_party_id` (tham chiếu logic tới hồ sơ). Trigger cùng khuôn đọc view của `parties`: `xoa_hs_sua_orders` đọc `v_pty_party_trash` (cạnh `orders → parties` có sẵn ở `ALLOWED_EDGES`). |
| Tác nhân | `MA_TAC_NHAN` (`src/shared/permissions.ts`): `DONG_BO_DANH_MUC`, `NHAC_HAN_TRA_SAU`, `DON_ANH_VE`, `DON_PHIEU_DANG_KY`, `SOAT_TIEN_HANG_NGAY`; quyền ở `QUYEN_TAC_NHAN`; bài `src/tac-nhan-tu-dong.test.ts`. |
| Đường có bí mật | `BI_MAT` (`src/shared/lan-gui-bi-mat.ts`) hôm nay không có route `dang-ky`; `/api/dang-ky/phieu/gui` đang nằm trong `KHONG_VE` (route ghi công khai, cùng tệp) — Task 3 xét quan hệ hai danh sách. |
| Bất biến | `R-DK-1` … `R-DK-8` đã dùng (`scripts/audit-checks.mjs`, `src/audit-invariants.test.ts`) ⇒ **`R-DK-9` trống**, dùng cho Đ5.5. |

**Mọi đường làm một đơn thành trả sau hoặc bật «Trả lúc check-in»** (Task 4 phủ từng dòng; mọi câu `UPDATE orders` trong mã máy chủ đã quét, chỉ module `orders` ghi bảng này):

| # | Đường (route) | Hàm, tệp | Ghi gì |
|---|---|---|---|
| 1 | `POST /api/orders` (lập) | `createOrder` (`src/modules/orders/repository.ts`, câu `INSERT INTO orders` luôn `status = 'draft'`); cổng `congTraSauKhiLuu` (`tra-sau-cong.ts`), `traLucCheckinHopLe` (`src/shared/tra-luc-checkin.ts`) gọi ở `src/modules/orders/index.ts` | `payment_term` của nháp; dòng `ord_checkin_payment` (`checkinInsert`, `chang-hanh-khach-repo.ts`) |
| 2 | `PUT /api/orders/:id` (lưu nháp) | `updateDraftOrder` (`repository.ts`, câu sửa `WHERE status = 'draft'`); cùng hai cổng trên ở `index.ts` | `payment_term`; dòng `ord_checkin_payment` (`checkinInsertIfDraft`) |
| 3 | `POST /api/orders/:id/status` (xác nhận) | `kiemCongXacNhan` (`xac-nhan-chung.ts`) → `traSauChoXacNhan` (`tra-sau-cong.ts`) → `soanXacNhan` (`repository.ts`): câu `order_confirm` (`chang-hanh-khach-repo.ts`, nháp → xác nhận) rồi câu chụp hạn trả + `credit_basis` (`tra-sau-cong.ts`) | đơn trả sau hoặc «Trả lúc check-in» thành đã xác nhận |
| 4 | `POST /api/orders/:id/gui-don` (Đối tác gửi đơn) | như #3, ở `src/modules/orders/xac-nhan-route.ts` | như #3 |
| 5 | `POST /api/orders/:id/quyet-dinh` (xét duyệt yêu cầu xác nhận) | như #3, ở `xac-nhan-route.ts` | như #3 |
| 6 | `POST /api/orders/:id/money-edit` (văn phòng) và `POST /api/orders/:id/handler-money-edit` (người phụ trách, module `dispatch`) | `soanSuaSoKhach` → `congSuaTangTraSau` (`tra-sau-cong.ts`), `editMoneyAsHandler` (`orders/index.ts`) | tăng nợ của đơn trả sau đã xác nhận (không đổi hình thức) |
| 7 | `PUT /api/orders/:id/booker` (đổi bên đặt, nháp lẫn đã xác nhận) | `congDoiBenDatTraSau` (`tra-sau-cong.ts`) → `changeBooker` (`repository.ts`, câu `UPDATE orders SET … booker_party_id = …`) | đơn trả sau / «Trả lúc check-in» đổi sang bên đặt khác |
| 8 | `POST /api/parties/:id/merge` (gộp hồ sơ, module `parties`) | kiểm ở `parties/index.ts` (qua `ctx.gopHoSo`), lô `gop-lo.ts`; câu `doi_nguoi_dat_gop` (`src/modules/orders/nguoi-dat-gop-repo.ts`, gốc lắp ráp tiêm `ctx.gopHoSo.cauDoiDon`) đổi `booker_party_id` của mọi đơn nháp VÀ đã xác nhận chưa giao | đơn trả sau / «Trả lúc check-in» đã xác nhận đổi bên đặt |
| 9 | Bảng `ord_checkin_payment` sau xác nhận | — | **không sống**: `ord_checkin_payment_draft_only` (0187) chặn mọi câu chèn khi đơn đã rời nháp |

Đường KHÔNG đổi hình thức trả hay bên đặt (đã soát): huỷ (`huy-don-repo.ts`), giao / hoàn tất (`hoan-tat-repo.ts`), chạm mốc (`order_touch*`), chụp bù (`thuong-mai-repo.ts`), sửa hạn trả (`chang-hanh-khach-repo.ts`, câu dời hạn — chỉ đơn đã là trả sau), người mời bán hàng (`xac-nhan-repo.ts`, chỉ nháp).

**Cột người làm có khoá ngoại tới tài khoản** trong các câu của lô duyệt (`loDuyetDangKy`, `src/index.ts`): quét `PRAGMA foreign_key_list` mọi bảng `pty_*`, `prc_*`, `stf_*`, `staff`, `audit_log`, `dk_*` ⇒ chỉ **`audit_log.staff_id`** (nhật ký của tác nhân ghi rỗng, mang `agent_code` — ADR-0186 Đ4) và `stf_permission.staff_id` (chính tài khoản mới, không phải người làm). Bảng `staff` không có cột người làm. Mọi cột `created_by`, `updated_by`, `voided_by` của `pty_*`, `prc_*`, `stf_permission` là chữ không khoá ngoại; không trigger nào của các bảng trong lô duyệt phiếu cá nhân đối chiếu cột người làm với `staff` (các trigger có đối chiếu chỉ ở `vc_*`, `bil_debt_line`, `pty_org_transfer_request`, `ord_member_submit`, `stf_staff_trash` — ngoài lô).

**Hiến chương 5.29.** Đoạn «Đang có» của `DE-XUAT-HIEN-CHUONG.md` mục 1 khớp nguyên chữ `docs/ARCHITECTURE.md` hiện tại (không lệch). Áp mục 1 (một đoạn chèn trong cùng đoạn văn của điều 5.29, ngay trước câu «Cửa công khai nào thêm sau…»; «, ADR-0257» vào câu Nguồn) và thêm một vế vào dòng Trạng thái đầu tệp (ngày, lời duyệt nguyên văn). Mục 2, 3 (bảng thi hành) để Task 8 — dòng Trạng thái ghi rõ «chưa áp».

## Phán quyết của người thi công (Task 0–1)

1. **Không trigger trên `ord_checkin_payment`** (đường #9 không sống sau xác nhận). Lưới «Trả lúc check-in» nằm ở trigger đơn mới, vế trạng thái (nháp → xác nhận) và vế bên đặt.
2. **Định nghĩa «có phần tổ chức hoặc mã mời»** (MỘT định nghĩa cho câu chốt và cho kiểm ở máy chủ Task 3): phiếu có dòng `dk_submission_org` (mọi phiên bản) HOẶC `dk_registration.invite_id`, `org_role_code`, `org_match_kind` khác NULL. Chặt hơn chữ ADR (thêm `org_role_code`, `org_match_kind`); lệch thì về đường văn phòng (an toàn).
3. **Câu chốt đọc công tắc ở dòng chính sách hiệu lực tại mốc `max(NEW.decided_at, giờ CSDL lúc chạy)`.** Đọc theo giờ lúc chạy để «tắt công tắc chặn cả lời gọi đang chạy» (ADR mục Hoàn tác) đúng; lấy max với `decided_at` để bài kiểm tất định (dòng chính sách và mốc quyết ở năm 2990). Không có dòng hiệu lực ⇒ coi là tắt (`IS NOT 1`).
4. **Thêm một vế siết ngoài chữ ADR:** quyết định của tác nhân không được mang cờ Toàn quyền (`super_admin_flag = 1` là đường miễn thứ hai của vế «cùng người»).
5. **Mỗi vế mới một tiền tố thông báo riêng** (`dk_decision_agent_switch`, `_org`, `_match`, `_version`, `_verifier`, `_only`, `_flag`) để bài kiểm khẳng định đúng vế. `loiLoDuyet` hôm nay không dịch các tiền tố này (lỗi lạ ⇒ 500) — Task 3 xử lý trong lô mở (lô hỏng ⇒ phiếu đứng `CHỜ XÁC MINH`, trả thân thường).
6. **Cột «đã gọi số» tên `call_confirmed`** (không `called_phone`): tên có chữ `phone` bị bài hạng dữ liệu 5.20 (`src/hang-du-lieu.test.ts`) coi là cột số điện thoại, phải ≥ N2; cột chỉ là cờ 0/1 nên đổi tên thay vì thêm ngoại lệ.
7. **Câu `policy_switch_insert` chép nguyên `auto_open`** (`src/modules/dang-ky/repository.ts`, cùng lần lưu Task 1): bài «chép ĐỦ mọi cột» (`src/modules/dang-ky/chinh-sach-route.test.ts` ca 7) đỏ ngay khi thêm cột — hàng rào sẵn có chặn thật. Task 7 đổi thành tham số (vắng thì chép dòng cũ, khuôn `form_required_fields`).
8. **Bảng dấu chờ hậu kiểm có trigger Thùng rác** `xoa_hs_pty_post_review_mark` (không đặt / gỡ dấu trên hồ sơ đã xoá) và vào nhóm `KHONG_CHAN_SUA_HO_SO` (lý do «bảng chỉ-thêm») của `src/migrations-thung-rac-ho-so.test.ts` — bài quét lược đồ đòi mọi cột trỏ hồ sơ có trigger hoặc dòng miễn.
9. **Thiết kế dấu chờ hậu kiểm:** dòng gỡ trỏ dòng đặt qua `clears_id` (không so mốc); mỗi hồ sơ tối đa một dòng đặt (chỉ mục một phần) ⇒ sau «Đạt» không đặt lại được (ADR Đ5.1 chỉ có «một dòng đặt khi mở, một dòng gỡ khi Đạt»).
10. **Kết luận hậu kiểm:** CHECK «Đạt» đòi `call_confirmed = 1` và «Cần bổ sung» đòi `reason_codes` (chỉ «Cần bổ sung» mang mã) — lưới cơ sở dữ liệu thêm cho 409 của máy chủ (Task 6).

## Task 1 — dữ liệu (10/12/2026): kết quả

- Migration `migrations/0228_dang_ky_dung_ngay_hau_kiem.sql`; bài `src/migrations-hau-kiem.test.ts` (11 ca).
- **Đỏ trước:** 11/11 ca đỏ khi chưa có migration (`no such column: auto_open`, `table staff has no column named login_email`, `no such table: pty_post_review_mark`, ca câu chốt vướng `dk_decision_same_person`…).
- **Xanh:** 11/11; lượt kiểm liên quan 498/498 (bài mới, `architecture`, `hang-du-lieu`, `migrations-dang-ky`, `audit-invariants`, `migrations-thung-rac-ho-so`, `migrations-n1`, hai bài «Trả lúc check-in», `migrations-d1-ghep-select`, `tac-nhan-tu-dong`, `chinh-sach-route`, `duyet-route`, `claude-md-gioi-han`); mọi `src/migrations-*.test.ts` 1012/1012; bài `dang-ky`, gộp hồ sơ, `staff`, đăng nhập chưa kích hoạt, bốn cửa cấp phiên 388/388; `npm run typecheck` 0 lỗi; `npm run db:migrate:local` áp được 0228 trên D1 local.
- **Bài cũ sửa vì thêm cột (đáp án không đổi):** `src/migrations-dang-ky.test.ts` ca (b) và `src/audit-invariants.test.ts` ca R-DK-7 chèn `dk_policy` theo vị trí cột — thêm `auto_open` vào cuối. `src/migrations-thung-rac-ho-so.test.ts`: thêm `pty_post_review_mark` vào `KHONG_CHAN_SUA_HO_SO`.

**Bằng chứng rào (P16) — mỗi phép sửa cố ý → bài đỏ → hoàn nguyên → xanh (ngày 2026-12-10):**
- Rào `dk_decision_guard` vế công tắc — phép phá: vế `dk_decision_agent_switch` thành `WHERE 0 AND …` — bài đỏ `src/migrations-hau-kiem.test.ts`: «(f) câu chốt — mỗi vế tác nhân một ca đỏ» (thiếu lỗi «không dòng bật») — ngày 2026-12-10.
- Rào `dk_decision_guard` vế phần tổ chức / mã mời — phép phá: vế `dk_decision_agent_org` thành `WHERE 0 AND …` — bài đỏ cùng tệp, cùng ca (thiếu lỗi «bản khai có phần tổ chức») — ngày 2026-12-10.
- Rào `dk_decision_guard` vế ngược (tác nhân xác minh thì chỉ tác nhân quyết) — phép phá: vế `dk_decision_agent_only` thành `WHERE 0 AND …` — bài đỏ cùng ca (thiếu lỗi «tác nhân xác minh, người quyết») — ngày 2026-12-10.
- Rào `dk_decision_guard` chỗ nới «cùng người» chỉ cho tác nhân — phép phá: nới vế `dk_decision_same_person` cho mọi người (`AND 0`) — bài đỏ «(f) câu chốt — chỗ nới chỉ cho tác nhân: hai NGƯỜI trùng nhau…» — ngày 2026-12-10.
- Rào bảng chỉ-thêm `pty_post_review_mark` — phép phá: `pty_post_review_mark_no_update` thêm `WHEN 0` — bài đỏ «(d) dấu chờ hậu kiểm (parties)…» — ngày 2026-12-10.
- Rào bảng chỉ-thêm `dk_post_review` — phép phá: `dk_post_review_no_delete` thêm `WHEN 0` — bài đỏ «(e) kết luận hậu kiểm (dang-ky)…» — ngày 2026-12-10.
- Rào `dk_post_review_guard` vế «phải có DUYỆT của tác nhân» — phép phá: vế `dk_post_review_not_agent` thành `WHERE 0 AND …` — bài đỏ ca (e) (thiếu lỗi «phiếu do người duyệt») — ngày 2026-12-10.
- Rào `dk_post_review_guard` vế «kết luận cuối lần hai» — phép phá: vế `dk_post_review_closed` thành `WHERE 0 AND …` — bài đỏ ca (e) (thiếu lỗi «sau «Đạt»: DAT») — ngày 2026-12-10.
- Rào `orders_cho_hau_kiem_upd` vế trạng thái — phép phá: bỏ `status` khỏi `UPDATE OF` — bài đỏ «(g) trigger đơn — vế trạng thái…» (thiếu lỗi «trả sau») — ngày 2026-12-10.
- Rào `orders_cho_hau_kiem_upd` vế bên đặt — phép phá: bỏ `booker_party_id` khỏi `UPDATE OF` — bài đỏ «(g) trigger đơn — vế bên đặt…» (đổi bên đặt, trạng thái giữ nguyên; thiếu lỗi «trả sau») — ngày 2026-12-10.
- Rào chỉ mục `staff_login_email_uq` (email đăng nhập duy nhất) — phép phá: bỏ `UNIQUE` — bài đỏ «(c) email đăng nhập của staff…» (thiếu lỗi «trùng email đăng nhập») — ngày 2026-12-10.
- Rào `orders_cho_hau_kiem_ins` (chèn thẳng đơn đã xác nhận) — phép phá: `WHEN 0 AND …` — bài đỏ «(g) trigger đơn — chèn thẳng đơn đã xác nhận trả sau…» — ngày 2026-12-10.
- Rào `pty_post_review_mark_clear_target` — phép phá: `WHEN 0 AND …` — bài đỏ «(d) dấu chờ hậu kiểm…» (thiếu lỗi «gỡ dấu của hồ sơ khác») — ngày 2026-12-10.
- Rào `xoa_hs_pty_post_review_mark` (hồ sơ ở Thùng rác) — phép phá: `WHEN 0 AND …` — bài đỏ ca (d) (thiếu lỗi `da_xoa:`) — ngày 2026-12-10.
- Rào `dk_decision_guard` vế hồ sơ mới — phép phá: vế `dk_decision_agent_match` thành `WHERE 0 AND …` — bài đỏ «(f) mỗi vế…» (thiếu lỗi «gắn hồ sơ có sẵn») — ngày 2026-12-10.
- Rào `dk_decision_guard` vế lần gửi đầu — phép phá: vế `dk_decision_agent_version` thành `WHERE 0 AND …` — bài đỏ cùng ca (thiếu lỗi «lần gửi thứ hai») — ngày 2026-12-10.
- Rào `dk_decision_guard` vế người xác minh là tác nhân — phép phá: vế `dk_decision_agent_verifier` thành `WHERE 0 AND …` — bài đỏ cùng ca (thiếu lỗi «người xác minh, tác nhân quyết») — ngày 2026-12-10.
- Rào `dk_decision_guard` vế không cờ Toàn quyền — phép phá: vế `dk_decision_agent_flag` thành `WHERE 0 AND …` — bài đỏ cùng ca (thiếu lỗi «tác nhân mang cờ Toàn quyền») — ngày 2026-12-10.
- Rào sẵn có thấy chặn thật: bài `src/modules/dang-ky/chinh-sach-route.test.ts` ca (7) «Câu đổi chính sách chép ĐỦ mọi cột» đỏ khi thêm cột `auto_open` mà câu `policy_switch_insert` chưa chép — sửa câu, xanh — ngày 2026-12-10.

- **Bất biến không soi lại vế «cùng người»:** đã quét `scripts/audit-checks.mjs` (`verified_by`, `decided_by`, `dk_decision`, `super_admin_flag`): R-DK-1…8 chỉ đọc `dk_registration.staff_id` (chính tài khoản), không bất biến nào so người duyệt với người xác minh hay nối cột người làm của `dk_*` với `staff` ⇒ chỗ nới không làm bất biến nào báo nhầm.

## Nợ, việc chuyển cho task sau (từ Task 0–1)

- **Task 3:** `loiLoDuyet` chưa dịch các tiền tố `dk_decision_agent_*` (lỗi lạ ⇒ 500) — lô mở hỏng phải về phiếu `CHỜ XÁC MINH` + thân thường. Điều kiện (b) ở máy chủ dùng ĐÚNG định nghĩa ở phán quyết 2. Bài quét chuỗi `TU_MO_TAI_KHOAN` không quét `migrations/` (chuỗi có trong 0228). `/api/dang-ky/phieu/gui` đang ở `KHONG_VE` — xét cách thêm vào `BI_MAT`. Cột người làm: chỉ `audit_log.staff_id` có khoá ngoại (ghi rỗng, `agent_code`).
- **Task 4:** phủ chín đường ở bảng Task 0; gộp hồ sơ (đường #8) đổi bên đặt đơn đã xác nhận — trigger mới chặn khi bên nhận chờ hậu kiểm, máy chủ phải chặn trước (409). Sau «Ngưng tài khoản» dấu còn nguyên: Đ5.6 cho gộp lại nhưng `parties` không đọc `dk_*` — kết luận cuối phải tới cổng gộp qua `ctx` (Task 4/6). `R-DK-9` so mốc đơn thành trả sau với `created_at` của dòng SET / CLEAR.
- **Task 7:** câu `policy_switch_insert` nhận tham số công tắc (vắng thì chép); mọi migration sau chèn dòng `dk_policy` phải nêu `auto_open`.

## Task 2–3 (lần giao D2) — lõi dùng chung, tác nhân mở tài khoản ngay (10/12/2026)

- **Task 2** (`72cc35d88`, đổi cấu trúc, không đổi hành vi): kiểu `NguoiLamPhieu` (tài khoản | tác nhân) ở `src/shared/dang-ky-duyet.ts`; `LoDuyetDangKyVao.approverId` thành `nguoiDuyet`; lõi `cauKetLuanMuc`, `cauXacMinhDat`, `cauKichHoat` ở `src/modules/dang-ky/lo-chung.ts`; câu tạo tài khoản nhận `loginEmail` tuỳ chọn. Không sửa tệp bài nào: sáu tệp bài 165/165 trước và sau; lượt rộng 141 tệp bài 2121 đạt, chỉ 8 ca `tests/audit/redteam.test.mjs` đỏ — đỏ y hệt trên bản gốc `22f549155`. Lần lưu đầu (`5151122d5`) làm đỏ rào `src/modules/accounts/phien-cung-lo.test.ts` (chỗ gọi `datPinKichHoatStatements` dời sang lõi) — đã sửa trong cùng lần lưu (amend, chưa đẩy): chỗ gọi đứng lại trong mảng lô của route kích hoạt, truyền vào lõi.
- **Task 3** (`d5b6732ca`): xem báo cáo `.superpowers/sdd/2026-12-10-dang-ky-dung-ngay-hau-kiem-ke-hoach/d2-report.md`.

### Phán quyết của người thi công (Task 2–3)

1. **Người làm của CẢ lô mở là tác nhân** (ADR Đ2 «người làm là tác nhân»): `verified_by`, `decided_by` của cả hai dòng quyết định (`DUYET`, `KICH_HOAT`), `updated_by`, lịch sử `dk_event` dòng `AGENT`, mọi dòng nhật ký của lô (`registration_item_concluded`, `registration_verified`, `prc_party_tier_set`, `staff_created`, `registration_activated`) `staff_id` rỗng + `agent_code`. Khác đường người ở bước kích hoạt (đường người: tài khoản mới đứng tên).
2. **PIN tách khỏi thân ngay khi đọc**, trước kiểm tập trường (không thêm vào tệp ánh xạ trường). Công tắc bật + có PIN: PIN sai dạng (`validateFreshPin`) ⇒ 400 `invalid_input` TRƯỚC lô gửi (lỗi của chính thân lệnh, không tra ai — như mọi ô khai sai dạng); quá 30 phút ⇒ 401 `can_ma_moi` TRƯỚC lô gửi và trước mọi tra trùng. Công tắc tắt, hay `pin` vắng / null ⇒ PIN bị bỏ, phiếu thường. Công tắc bật mà không PIN ⇒ phiếu thường (điều kiện d).
3. **Mốc 30 phút:** quá hạn khi `bây giờ − mốc bắt đầu > 30 phút` (đúng 30 phút vẫn được; `PHUT_PHIEN_MO_NGAY`). Mốc đặt ở `/xac-nhan` (`taoPhienDangKy` lấy mốc = lúc nhập đúng mã) — bài `mo-ngay.test.ts` (12) kiểm; các route khác cấp lại cookie giữ mốc.
4. **Thứ tự đọc cố định** (đọc hết rồi mới quyết, lỗi đọc ⇒ không mở): chính sách → phiếu → phần tổ chức mọi phiên bản → bản khai lần 1 → danh tính của cookie → số / email đăng nhập (staff) → liên hệ trùng (parties) → căn cước thuộc hồ sơ khác → vai → tên vai.
5. **Chặt hơn chữ ADR (mọi lệch về đường văn phòng):** liên hệ trùng tính MỌI dòng `pty_contact_point` (kể cả liên hệ đã đóng, hồ sơ ngưng, hồ sơ tổ chức); email liên lạc của danh tính phải trùng email đã chứng minh; phiếu chưa có người xác minh, kết luận Danh bạ, người giới thiệu; căn cước không thuộc hồ sơ khác; vai phải sinh đúng quyền Đối tác — **Tài xế đối tác (`DRIVER_PARTNER`) không mở ngay** (ADR không nói; chiều an toàn; hôm nay vai này cũng chưa mở được cho phiếu đăng ký) — và qua `roleAssignmentProblem` như một người duyệt không giữ Quản trị.
6. **Thân trả về ca mở** (`TaiKhoanDaMoDto`, `src/shared/contracts.ts`): `{ taiKhoanDaMo: true, maPhieu, trangThai: "DA_DUYET", nhanTrangThai, dangNhap: { soDienThoai: "091•••••78", email: "ng•••@example.com" } }`; phiên đăng ký kết thúc (cookie `Max-Age=0`), không cấp `td_session`.
7. **Tên tác nhân ở Nhật ký** «Máy mở tài khoản» (chờ chủ chọn): bảng `TEN_TAC_NHAN_NHAT_KY` ở `src/modules/audit/repository.ts` — «tệp nhãn nhật ký» phía máy chủ của ADR Đ3; giao diện không nạp. Tác nhân khác vẫn «Hệ thống (tự động)».
8. **Rào `phien-cung-lo` thêm đúng một chỗ gọi có tên** (`mo-ngay.ts`) cho `datPinKichHoatStatements` — cùng lý do ngoại lệ (tài khoản tắt do chính lô vừa tạo, chưa có phiên nào); mỗi tệp một lời gọi, vẫn nằm thẳng trong mảng lô. Đây là nới một rào có sẵn theo hệ quả của ADR-0257 Đ2.4 — người kiểm độc lập Task 9 xem lại.
9. **BI_MAT** thêm `POST /api/dang-ky/phieu/gui`; route vẫn ở `KHONG_VE` (công khai, máy khách không sinh vé) nên dòng BI_MAT là khai báo theo ADR Đ7.
10. `loiLoDuyet` dịch tiền tố `dk_decision_agent_` thành 409 `registration_state_changed` (đường người thực tế không tới — lô của máy là một lô). Lô mở: MỌI lỗi ⇒ không mở, log chỉ mã đã dịch hoặc tên lỗi.
11. Lô mở thành công mà xoá kho tệp chờ lỗi ⇒ vẫn trả ca mở (tài khoản đã mở), log tên lỗi.
12. Đặt dấu chờ hậu kiểm không thêm dòng lịch sử hay nhật ký riêng (dòng `pty_post_review_mark` mang `created_by` = mã tác nhân).

### Bằng chứng rào (P16) — Task 2–3, mỗi phép sửa cố ý → bài đỏ → hoàn nguyên (`cmp` nguyên trạng) → xanh (ngày 2026-12-10)
- Rào mức hàm của tác nhân mở ngay (`src/tac-nhan-tu-dong.test.ts`) — phép phá: nhập và nhắc `moNgaySauKhiGui` ở `kich-hoat-route.ts` — bài đỏ `src/tac-nhan-tu-dong.test.ts`: «ADR-0257 Đ3: hàm mở tài khoản ngay chỉ được nhập và gọi đúng một lần ở route gửi phiếu…» — ngày 2026-12-10.
- Rào tác nhân đúng một ô — phép phá: thêm ô `party.view` cho tác nhân mở ngay — bài đỏ `src/tac-nhan-tu-dong.test.ts`: «N7: sáu tác nhân… mỗi tác nhân đúng một ô…» và «N7: can(tác nhân, ô) đúng ở ô của nó…» — ngày 2026-12-10.
- Cổng máy chủ (e) số / email đăng nhập đã dùng (`mo-ngay.ts`) — phép phá: bỏ điều kiện `daDung` — bài đỏ `src/modules/dang-ky/mo-ngay.test.ts`: (3) «số điện thoại là số đăng nhập…», (4) «email đã chứng minh là email đăng nhập…» (lưới chỉ mục duy nhất vẫn chặn lô, nhưng bài đòi quyết từ lần đọc, không nhờ lô hỏng) — ngày 2026-12-10.
- Cổng máy chủ (f) liên hệ trùng — phép phá: bỏ điều kiện `trungLienHe` — bài đỏ `mo-ngay.test.ts`: (5) «số trùng liên hệ của hồ sơ thường, đã gộp, Thùng rác, đã đóng», (6) «email trùng liên hệ» — ngày 2026-12-10.
- Cổng máy chủ (b) phần tổ chức / mã mời — phép phá: bỏ điều kiện — bài đỏ `mo-ngay.test.ts`: (7) «phiếu có phần tổ chức», (8) «phiếu có mã mời» (câu chốt 0228 vẫn chặn lô — bài bắt lô hỏng) — ngày 2026-12-10.
- Cổng máy chủ (c) lần gửi đầu — phép phá: bỏ `current_version === 1` — bài đỏ `mo-ngay.test.ts`: (9) «lần gửi thứ hai» — ngày 2026-12-10.
- Cổng route 30 phút — phép phá: bỏ dòng trả `can_ma_moi` ở `guiPhieu` — bài đỏ `mo-ngay.test.ts`: (12) «mốc 30 phút…» — ngày 2026-12-10.
- Cổng route PIN sai dạng — phép phá: bỏ dòng trả 400 — bài đỏ `mo-ngay.test.ts`: (13) «PIN sai dạng khi công tắc bật ⇒ 400…» — ngày 2026-12-10.
- PIN không vào bảng `dk_*` — phép phá: lô mở ghi PIN vào `dk_registration.reason_code` — bài đỏ `mo-ngay.test.ts`: (1) «ca mở…», (14) «hai lời gọi song song…» (bộ quét mọi ô chữ của mọi bảng `dk_*`) — ngày 2026-12-10.
- BI_MAT có route gửi phiếu — phép phá: bỏ dòng ở `src/shared/lan-gui-bi-mat.ts` — bài đỏ `mo-ngay.test.ts`: (16) «route gửi phiếu nằm trong BI_MAT…» — ngày 2026-12-10.
- Rào `src/modules/accounts/phien-cung-lo.test.ts` sau khi thêm chỗ có tên — phép phá: thêm chỗ gọi `datPinKichHoatStatements` thứ ba ở `duyet-route.ts` — bài đỏ «đường kích hoạt (datPinKichHoatStatements) nằm trong rào…» — ngày 2026-12-10.
- Rào sẵn có thấy chặn thật: `src/modules/accounts/phien-cung-lo.test.ts` đỏ khi lần lưu Task 2 đầu dời chỗ gọi đặt PIN sang lõi; `src/xoa-mot-lenh-co-ten.test.ts` (2) đỏ khi câu đọc danh tính mới viết `erased_at` trong `dang-ky/repository.ts` (đổi sang `contact_email IS NOT NULL`); `src/modules/parties/tai-xe-dieu-phoi.test.ts` «TC-3 … xuất đúng …» đỏ khi parties công bố ba tên mới (sửa bài có chủ đích) — ngày 2026-12-10.

### Nợ, việc chuyển cho task sau (từ Task 2–3)
- **Cần chủ duyệt:** gói trang Đơn hàng vượt trần `src/goi-trang-nhe.test.ts` +115 byte (129.528 → 129.643: bản đồ quyền +90 — ô `registration.auto_open`, mã tác nhân; danh sách bí mật +25 — route gửi phiếu). Trần CHƯA sửa (nới trần cần lời chủ, «trần = đúng số đo»).
- **Task 4:** dấu đặt bởi `cauDatDauChoHauKiem` trong lô mở; đọc qua view `v_pty_post_review_pending`.
- **Task 5:** `staff.login_email` đã ghi ở lô mở (chữ thường, = `dk_identity.subject`); đăng nhập bằng email chưa có.
- **Task 6:** câu gỡ dấu `cauGoDauChoHauKiem(db, { partyId, at, by })` (parties) — 0 dòng khi hồ sơ không còn dấu mở (đọc `changes`). SQL nào cần mã tác nhân thì truyền THAM SỐ, đừng viết chuỗi mã ở tệp khác bốn chỗ của bài tác nhân.
- **Task 7:** thân ca mở `TaiKhoanDaMoDto` (nhận bằng `taiKhoanDaMo === true`); `can_ma_moi` là 401 mã riêng (web/api.ts chỉ đưa về /login với mã `unauthenticated`); PIN sai dạng 400 `invalid_input` câu của `validateFreshPin`; bấm «Gửi» lần nữa sau khi đã mở ⇒ 409 `registration_approved` (phiếu ĐÃ DUYỆT); trang tự điền sẵn định danh từ chữ người dùng vừa gõ (thân chỉ có dạng che).
- `tests/audit/redteam.test.mjs`: 8 ca đỏ cả trên bản gốc `22f549155` (không do D2) — phiên điều phối xem ở lượt đủ bộ Task 9.

**Bổ sung (cùng ngày, sau soát lại bằng chứng P16 của Task 2–3):**
- Đã chạy lại ba phép phá để đọc ĐÚNG câu báo của bài đỏ (lần đầu kịch bản chỉ giữ dòng `not ok`): phép «ghi PIN vào `dk_registration.reason_code`» ⇒ bài (1), (14) đỏ ở câu `PIN nằm trong dk_registration.reason_code` (bộ quét bắt, không phải lô hỏng); bỏ (e) ⇒ (3), (4) đỏ ở câu «không lô mở nào chạy rồi hỏng (… `dk_mo_ngay_lo_hong` … `registration_conflict`)»; bỏ (b) ⇒ (7), (8) và bỏ (c) ⇒ (9) đỏ ở cùng câu đó (`registration_state_changed` — câu chốt 0228 chặn lô). Các dòng P16 ở trên giữ nguyên, nay có câu báo xác nhận.
- Thêm một lần quan sát: Rào «PIN không vào bảng `dk_*`» ở ca KHÔNG mở — phép phá: route chép PIN vào chữ người giới thiệu của bản khai (`dk_submission.referrer_text`) — bài đỏ `src/modules/dang-ky/mo-ngay.test.ts` (2)–(9), (14), (15) ở câu `PIN nằm trong dk_submission.referrer_text` — ngày 2026-12-10.
- Phán quyết 8 (rào `phien-cung-lo` thêm một chỗ gọi có tên) là NỚI một rào có sẵn (Hiến pháp Điều 9.4 chỉ cho AI tự siết) ⇒ **cần chủ duyệt**, cùng nhóm với lần nới trần gói trang Đơn hàng +115 byte. Chưa có lời duyệt; người kiểm độc lập Task 9 xem lại.

## Task 4 (lần giao D3) — cổng tiền theo dấu chờ hậu kiểm (10/12/2026)

Báo cáo đủ: `.superpowers/sdd/2026-12-10-dang-ky-dung-ngay-hau-kiem-ke-hoach/d3-report.md`.

**Phủ chín đường** (bảng Task 0): (1) lập, (2) lưu nháp — Trả sau qua `congTraSauKhiLuu` → `kiemTraSau` (billing đọc `v_pty_post_review_pending` theo bên đặt, truyền `choHauKiem` vào `quyetTraSau`), «Trả lúc check-in» qua `traLucCheckinHopLe` (nhận `choHauKiem` bắt buộc); (3) `/status`, (4) Gửi đơn, (5) Còn vé — Trả sau qua `traSauChoXacNhan` → `kiemTraSau`, «Trả lúc check-in» qua `congCheckinChoHauKiem` trong `kiemCongXacNhan`; thêm Gửi kiểm vé (chốt riêng như dấu theo dịch vụ ADR-0237); (6) sửa tăng (văn phòng, người phụ trách) qua `congSuaTangTraSau` → `kiemTraSau`; (7) đổi bên đặt — chốt riêng ở route (đơn Trả sau hoặc «Trả lúc check-in», nháp lẫn đã xác nhận, đứng TRƯỚC cổng Trả sau) cộng `congDoiBenDatTraSau` → `kiemTraSau`; (8) gộp hồ sơ — kế hoạch gộp (`gop.ts`) nhận trạng thái dấu của hai hồ sơ (`ctx.hauKiemDaKetLuan` tiêm từ dang-ky) và số đơn tiền sẽ dời (`donNguoiDat.tienDoi`); (9) `ord_checkin_payment` sau xác nhận không sống — có bài khẳng định trigger 0187 chặn.

### Phán quyết của người thi công (Task 4)
1. **`quyetTraSau` và cổng «Trả lúc check-in» của máy chủ đóng khi thiếu cờ** (`choHauKiem !== false` ⇒ từ chối): lời gọi JS không kiểu (bài kiểm, kịch bản) thiếu cờ thì chặn — phía an toàn về tiền. Bài cũ gọi thẳng `quyetTraSau` / `traLucCheckinHopLe` sửa thêm `choHauKiem: false` (đáp án không đổi). Hai hàm của MÀN GỢI Ý (`trangThaiTuConDuocDung`, `traLucCheckinDuocChon`) dùng `=== true`: bản giao diện lệch bản máy chủ (lùi bản, bộ nhớ đệm của Nền tảng cài lên iPhone) không được ẩn Trả sau của mọi người; máy chủ chặn thật.
2. **Hai mã lỗi:** cổng máy chủ trả 409 `cho_hau_kiem`; lỗi `cho_hau_kiem:` của lưới cơ sở dữ liệu (trigger 0228) dịch thành 409 `cho_hau_kiem_csdl` (`CHO_HAU_KIEM_LUOI` ở `tra-sau-cong.ts`, dùng ở `dichLoiXacNhan`, `dichLoiTraSau`), gộp hồ sơ dịch thành `merge_cho_hau_kiem_giu_lai`. Mã riêng để biết lưới đã phải chặn (cổng để lọt) và để bài «lưới còn» đỏ khi cổng bị tắt.
3. **Hai câu** (chờ chủ chọn, bảng tham chiếu): đối tác — nguyên văn Đ5.7 «Trả sau mở sau khi Tour Đảo kiểm tài khoản của bạn.»; văn phòng (lập thay, xét duyệt, đổi bên đặt, lưới) — «Bên đặt đang chờ Tour Đảo hậu kiểm tài khoản nên chưa dùng được trả sau hay «Trả lúc check-in».» Chọn câu theo NGƯỜI GỬI (`laDoiTacTraSau`), khuôn ADR-0198 Đ1.4.
4. **ADR-0224 với đối tác chờ hậu kiểm:** `trangThaiTuKetQua(cho_hau_kiem)` = «không có» ⇒ đối tác được «Thanh toán ngay» (không kẹt giữa luật ép Trả sau và cổng chờ hậu kiểm). Có bài route.
5. **Đổi bên đặt chặn cả NHÁP** (Đ5.3 không giới hạn đơn đã xác nhận); chốt riêng ở route đứng trước cổng Trả sau nên đơn còn nợ cũng nhận câu hậu kiểm. Dùng `checkinTheoBenDat` với `chon` = «đơn Trả sau hoặc mang «Trả lúc check-in»».
6. **Gộp hồ sơ — lệch chữ phán quyết điều phối (chữ giao diện, đảo ngược được):** câu 409 khi hồ sơ GIỮ LẠI còn dấu sau «Ngưng» KHÔNG khuyên «Chọn hồ sơ kia làm hồ sơ giữ lại…», vì hồ sơ mang dấu luôn có tài khoản (máy mở) và hồ sơ có tài khoản không làm hồ sơ phụ được (`merge_source_has_account`, mọi tài khoản kể cả đã ngưng) — lời khuyên chỉ vào ngõ cụt. Câu dùng: «Hồ sơ chính còn dấu chờ hậu kiểm (tài khoản đã ngưng) nên không nhận đơn trả sau hay «Trả lúc check-in» đã xác nhận của hồ sơ phụ. Hai hồ sơ này chưa gộp được.» Chờ chủ chọn.
7. **Gộp hồ sơ — đếm đúng tập trigger:** `donNguoiDat.tienDoi` đếm đơn đã xác nhận, chưa giao, trả sau hoặc dòng «Trả lúc check-in» hiệu lực bật (cùng WHERE với câu `doi_nguoi_dat_gop` và điều kiện trigger). Cổng ADR-0188 4(a) sẵn có (hồ sơ phụ có đơn Trả sau đã xác nhận, KỂ CẢ đã giao ⇒ hỏi `kiemTraSau` của hồ sơ chính) nay trả `cho_hau_kiem` khi hồ sơ chính còn dấu ⇒ cũng chặn (`merge_cho_hau_kiem_giu_lai`, không nhân đôi) — đúng tinh thần ADR-0188 (hồ sơ chính phải nhận được Trả sau), chặt hơn tập trigger ở ca chỉ có đơn đã giao.
8. **Lời tiêm `ctx.hauKiemDaKetLuan`** (khuôn `chuaKichHoat`, bắt buộc ở kiểu): app dựng thiếu ⇒ `false` = chưa kết luận ⇒ chặn (phía an toàn). parties tự đọc dấu của mình (`dangChoHauKiem`), chỉ hỏi dang-ky khi còn dấu.
9. **Form Tạo đơn** (`web/order-form.ts`): `con-duoc-dung` trả thêm `choHauKiem` (đúng / sai của chính bên đặt đang hỏi); khối hình thức hiện câu Đ5.7 (văn phòng: câu bên đặt), chỉ «Thanh toán ngay». Hai bài khoá danh sách trường của đường này (`src/modules/billing/tra-sau.test.ts`, `src/tra-sau-duong-ghi.test.ts`) cập nhật thêm `choHauKiem` — rào «không lộ thêm trường» được sửa theo một trường mới có tên, người kiểm độc lập Task 9 xem lại. Kịch bản Chrome của form để Task 8.
10. **R-DK-9:** mốc = max(lúc xác nhận, lần `booker_changed` cuối); vi phạm khi bên đặt hiện hành còn dấu tới nay, hoặc mốc rơi vào [SET, CLEAR). Giới hạn ghi trong chú thích: đơn dời sang bằng gộp (không nhật ký theo đơn) vào lúc đang chờ rồi «Đạt» thì không thấy — chỉ có khi lách cổng gộp.

### Bằng chứng rào (P16) — Task 4, mỗi phép sửa cố ý → bài đỏ → hoàn nguyên (`cmp` nguyên trạng) → xanh (ngày 2026-12-10)
Bài route `src/cho-hau-kiem-cong-tien.test.ts` mặc định GỠ hai trigger `orders_cho_hau_kiem_*` nên chỉ cổng máy chủ chặn được; kịch bản phá ở `p16.mjs` (thư mục tạm của phiên).
- Rào cổng Trả sau của billing (`kiemTraSau` đọc `v_pty_post_review_pending`, truyền `choHauKiem` vào `quyetTraSau`) — phép phá: truyền `choHauKiem: false` — bài đỏ `src/cho-hau-kiem-cong-tien.test.ts`: (1), (2), (3), (4), (5), (6), «lưới còn», «nối Task 6» (8 / 12) — ngày 2026-12-10.
- Rào `quyetTraSau` từ chối trước mọi nhánh — phép phá: bỏ dòng `if (i.choHauKiem !== false) return …` — bài đỏ `src/shared/tra-sau-cho-hau-kiem.test.ts`: «Đ5.2: choHauKiem = true ⇒ cho_hau_kiem ở MỌI nhánh…», «Đ5.2 phía an toàn…» — ngày 2026-12-10.
- Rào bài KIỂU (`src/shared/tra-sau-kieu-bat-buoc.ts`) — phép phá: `choHauKiem?: boolean` ở `quyetTraSau` và `checkinTheoBenDat` — `npm run typecheck` đỏ: `TS2578: Unused '@ts-expect-error' directive` (dòng 9, 11) — ngày 2026-12-10.
- Rào «Trả lúc check-in» ở cửa xác nhận (`congCheckinChoHauKiem` trong `kiemCongXacNhan`) — phép phá: hàm luôn trả `null` — bài đỏ cùng tệp: (3), (4), (5), «lưới còn» — ngày 2026-12-10.
- Rào «Trả lúc check-in» lúc lập — phép phá: `choHauKiem: false` ở `POST /api/orders` — bài đỏ cùng tệp: (1) — ngày 2026-12-10.
- Rào «Trả lúc check-in» lúc lưu nháp — phép phá: `choHauKiem: false` ở `PUT /api/orders/:id` — bài đỏ cùng tệp: (2) — ngày 2026-12-10.
- Rào đổi bên đặt (chốt riêng ở `PUT /api/orders/:id/booker`) — phép phá: bỏ dòng trả 409 — bài đỏ cùng tệp: (7), «lưới còn» — ngày 2026-12-10.
- Rào Gửi kiểm vé (`POST …/gui-xac-nhan`) — phép phá: bỏ chốt `congCheckinChoHauKiem` — bài đỏ cùng tệp: (5) — ngày 2026-12-10.
- **Rào trigger đơn `orders_cho_hau_kiem_upd` qua route (lưới cơ sở dữ liệu, yêu cầu của lần giao D3)** — phép phá: tắt CẢ cổng Trả sau của billing, chốt «Trả lúc check-in» ở cửa xác nhận, chốt đổi bên đặt — bài đỏ `src/cho-hau-kiem-cong-tien.test.ts`: «lưới còn (trigger 0228 KHÔNG gỡ)…», câu báo: xác nhận Trả sau `409 cho_hau_kiem_csdl`, xác nhận «Trả lúc check-in» `409 cho_hau_kiem_csdl`, đổi bên đặt đơn «Trả lúc check-in» đã xác nhận `409 cho_hau_kiem_csdl` (vế bên đặt), đổi bên đặt đơn Trả sau còn nợ `409 tra_sau_con_no_doi_ben_dat` (luật nợ đứng trước) — tức trigger chặn thật cả vế trạng thái lẫn vế bên đặt khi cổng máy chủ để lọt — ngày 2026-12-10.
- Rào dịch lỗi lưới ở lô xác nhận (`dichLoiXacNhan`) — phép phá: bỏ dòng `laLoiChoHauKiem` — bài đỏ cùng tệp: «lưới cơ sở dữ liệu: dấu đặt CHEN…» (route trả 500 `internal`, nhật ký `unhandled … cho_hau_kiem:`) — ngày 2026-12-10.
- Rào dịch lỗi lưới ở lô đổi bên đặt (`dichLoiTraSau`) — phép phá: bỏ dòng `laLoiChoHauKiem` — bài đỏ cùng ca (500 ở `PUT …/booker`) — ngày 2026-12-10.
- Rào `con-duoc-dung` trả dấu cho form — phép phá: `choHauKiem: false` — bài đỏ cùng tệp: «con-duoc-dung (form)…» — ngày 2026-12-10.
- Rào gộp hồ sơ «hậu kiểm trước» (`keHoachGop`, `merge_cho_hau_kiem`) — phép phá: vế `hauKiem.a/b === "CHO"` thành `0` — bài đỏ `src/modules/parties/gop.test.ts` «ADR-0257 Đ5.6: một trong hai hồ sơ chờ hậu kiểm…» và `src/gop-ho-so-hau-kiem.test.ts` ca 1, 2 — ngày 2026-12-10.
- Rào gộp hồ sơ «hồ sơ giữ lại còn dấu» (`merge_cho_hau_kiem_giu_lai`) — phép phá: vế thành `0` — bài đỏ `gop.test.ts` «…sau «Ngưng tài khoản»…» và `src/gop-ho-so-hau-kiem.test.ts` ca 3 — ngày 2026-12-10.
- Rào lời tiêm kết luận cuối (`ctx.hauKiemDaKetLuan`) — phép phá: `hauKiemGop` luôn trả `DA_KET_LUAN` — bài đỏ `src/gop-ho-so-hau-kiem.test.ts` ca 1, 2 — ngày 2026-12-10.
- Rào dịch lỗi lưới ở lô gộp — phép phá: bỏ dòng `laLoiChoHauKiem` ở catch của `POST /api/parties/:id/merge` — bài đỏ `src/gop-ho-so-hau-kiem.test.ts` ca 4 (lưới, `merge_stale`) — ngày 2026-12-10.
- Rào đếm `tienDoi` (đúng tập trigger) — phép phá: đếm mọi đơn đã xác nhận chưa giao — bài đỏ `src/modules/orders/nguoi-dat-gop.test.ts` (hai ca) — ngày 2026-12-10.
- Rào bất biến `R-DK-9` — phép phá (1): `WHERE 0 AND …` — bài đỏ `src/audit-invariants.test.ts` «R-DK-9 …» (0 !== 1); phép phá (2): bỏ vế khoảng [SET, CLEAR) — cùng bài đỏ (1 !== 2) — ngày 2026-12-10.
- Rào `orders_cho_hau_kiem_upd` vế `payment_term` (chưa quan sát ở D1) — phép phá: bỏ `payment_term` khỏi `UPDATE OF` — bài đỏ `src/migrations-hau-kiem.test.ts` «(g) trigger đơn — vế cột kiểu trả…» (`Missing expected exception: đổi sang trả sau sau xác nhận`) — ngày 2026-12-10.
- Rào `orders_cho_hau_kiem_upd` vế `credit_basis` (chưa quan sát ở D1) — phép phá: bỏ `credit_basis` khỏi `UPDATE OF` — cùng bài đỏ (`Missing expected exception: ghi loại trả sau`) — ngày 2026-12-10.

### Nợ, việc chuyển cho task sau (từ Task 4)
- **Task 6:** bài «sau Đạt trả sau mở» đã có dạng mô phỏng (`src/cho-hau-kiem-cong-tien.test.ts` «nối Task 6», gỡ dấu bằng `goDauChoHauKiemStatement`); khi có route «Đạt» thật thì gọi route. «Ngưng tài khoản» KHÔNG gỡ dấu ⇒ cổng tiền chặn mãi (đúng ý ADR); kết luận cuối đọc qua `hauKiemDaKetLuan` (dang-ky).
- **Task 8:** kịch bản Chrome màn Tạo đơn (khối hình thức khi bên đặt chờ hậu kiểm: chỉ «Thanh toán ngay» + câu Đ5.7); `docs/SO-HANG-RAO.md` lấy các dòng P16 trên; bảng thi hành 5.29 nêu `quyetTraSau` + trigger + `R-DK-9`.
- **Task 9 (người kiểm độc lập):** phép «bỏ `choHauKiem` ở cổng xác nhận» ⇒ bài `src/cho-hau-kiem-cong-tien.test.ts` (3)–(5) đỏ (trigger đã gỡ trong bài); hai bài khoá trường của `con-duoc-dung` đã thêm `choHauKiem` (xem phán quyết 9).
- **Chủ chọn chữ:** bốn câu mới ở bảng tham chiếu (trạng thái chờ chọn), đặc biệt câu gộp hồ sơ lệch gợi ý của phán quyết điều phối (phán quyết 6).
- Gói trang Đơn hàng (`web/orders.ts`): Task 4 không thêm byte (129.643 trước và sau); gói Tạo đơn (`web/order-form.ts`, không có trần) +463 byte.

## Task 2–3 vòng sửa 1 (sau lượt rà task D2, 10/12/2026) — `8ee6b5b47`

- **Hai việc «cần chủ duyệt» của Task 2–3 nay ĐÃ DUYỆT:** chủ dự án 10/12/2026 (chat ở phiên thi công `hungry-mendeleev`), nguyên văn *«duyệt cả hai, căn cước chọn a»* — ghi ở ADR-0257 mục «Bổ sung sau duyệt (2026-12-10)». (1) Trần gói trang Đơn hàng `src/goi-trang-nhe.test.ts` 129.528 → 129.643 (+115; đo lại sau cổng tiền Task 4: đúng 129.643), chú thích chép lời duyệt. (2) Rào `src/modules/accounts/phien-cung-lo.test.ts` thêm chỗ gọi có tên của `mo-ngay.ts` (phán quyết 8 của Task 2–3), chú thích chép lời duyệt. Các dòng «cần chủ duyệt» ở mục Task 2–3 phía trên giữ nguyên (sổ là hồ sơ có ngày); dòng này thay chúng.
- **Điều kiện không mở mới** (ADR-0257 «Bổ sung sau duyệt», chủ được báo, không bác): bản khai có chữ «Người giới thiệu» khác rỗng ⇒ không mở, thân thường. Đặt trong chuỗi đọc cố định ngay sau điều kiện số điện thoại; bản khai đọc thêm `referrer_text` (câu `submission_for_approval`).
- **Bài thêm** (`src/modules/dang-ky/mo-ngay.test.ts`): (18) ca mở ở cấu hình bản chạy thật — «Cấp cho đối tác tự đăng ký» đã đặt cho vai, phiếu có ảnh căn cước đã lưu ⇒ lô chạy đủ: một dòng `prc_party_tier` (người ghi = mã tác nhân), nhật ký `prc_party_tier_set` `staff_id` rỗng + `agent_code`, tệp thành `pty_attachment` nối dòng giấy tờ căn cước, không log `dk_mo_ngay` (lô không hỏng) — XANH ngay lần đầu (mã đúng, không phải lỗi thật); (19) chữ người giới thiệu ⇒ thân thường; (20) căn cước thuộc hồ sơ khác ⇒ thân thường. Chú thích bài (14): có thể quyết ở lần đọc (e), lưới chỉ mục duy nhất do bài (15) phủ.
- Rào «không mở khi có chữ người giới thiệu» (`mo-ngay.ts`) — phép phá: bỏ điều kiện — bài đỏ `src/modules/dang-ky/mo-ngay.test.ts` (19) (tài khoản mở, thân khác phiếu thường) — ngày 2026-12-10.
- Rào «không mở khi căn cước thuộc hồ sơ khác» (`mo-ngay.ts`, điều kiện `canCuocKhac`) — phép phá: bỏ điều kiện — bài đỏ `mo-ngay.test.ts` (20) ở câu «không lô mở nào chạy rồi hỏng (… `document_other_person`)» (lưới trigger vẫn chặn lô; bài đòi quyết từ lần đọc) — ngày 2026-12-10.

## Task 5 (lần giao D4) — email đăng nhập (10/12/2026)

- **Đã làm:** luật thuần `src/shared/dinh-danh-dang-nhap.ts` (`docDinhDanh`, `chuanHoaEmailDangNhap`, `dinhDanhCoVeDu`, `locODinhDanh`, `cauDangNhapBang`; dùng chung máy chủ ↔ màn Đăng nhập); `staff`: câu `find_by_login_email`, `authenticate(db, dinhDanh, pin)` tra theo số hoặc email, hàm công bố `findStaffByLogin` (cổng bảo trì), `getActiveStaff` mang `loginEmail` khi có (cột đọc trong câu `find_by_id`, không thêm câu đọc; không vào `COLUMNS` nên danh sách Quản lý tài khoản không mang); `auth`: `verifyPinThrottled` thêm khoá `email:<địa chỉ chữ thường>` cùng trần `PHONE_LIMIT` (email sai dạng chỉ đếm theo địa chỉ mạng), route đăng nhập tra bảo trì qua `findStaffByLogin`, câu 400 mới; `web/login.ts` + `public/login.html` ô «Số điện thoại hoặc email» (`type="text"`, `autocomplete="username"`, không ép bàn phím số); `web/account.ts` dòng chỉ đọc «Đăng nhập bằng: …». Bài: `src/modules/auth/dang-nhap-email.test.ts` (7 ca), `src/shared/dinh-danh-dang-nhap.test.ts` (4 ca), thêm ca đăng nhập bằng email ở `mo-ngay.test.ts` (1) (nợ D2).

### Phán quyết của người thi công (Task 5)
1. **Trường thân giữ tên `phone`** cho ô định danh (số hoặc email): đổi tên thì trang Đăng nhập cũ còn trong bộ nhớ đệm của máy (service worker), `tests/e2e/lib.mjs` `login()` và Task 7 đều hỏng. Chỉ đổi nghĩa, không đổi hợp đồng.
2. **Câu 401 giữ nguyên** «Số điện thoại hoặc mã PIN không đúng.» cho mọi ca (kể cả ca email): ADR Đ6.2 chỉ đòi cùng thân; đổi câu là chữ mới chưa có trong danh sách «Chữ mới» của kế hoạch. Ghi ở bảng tham chiếu (khái niệm «Số điện thoại hoặc email») để chủ chọn lại nếu muốn.
3. **Email chữ thường hoá TRƯỚC khi tra và trước khi đếm** (mọi cách viết hoa chung một khoá `email:`); email sai dạng cột `staff.login_email` (3–200 ký tự, «@» không đứng đầu, không khoảng trắng bên trong) không ghi khoá email nào — như số hỏng không ghi khoá số; vẫn băm PIN giả, trả cùng thân 401.
4. **Đổi PIN, bật Face ID** gọi `verifyPinThrottled` với `staff.phone` ⇒ đi đúng đường số như trước (khoá `phone:`, miễn của bản dùng thử giữ nguyên).
5. **`loginEmail` chỉ ở hồ sơ của phiên** (`/api/auth/me`), không ở thân trả lời của lệnh đăng nhập (hồ sơ lúc đăng nhập dựng từ câu tra theo định danh); trang Tôi đọc từ `/me`.
6. **Ô định danh trên màn Đăng nhập:** chỉ chữ số và dấu cách thì lọc như ô số cũ (13 ký tự); có chữ cái, «@» hay ký tự khác thì giữ nguyên (tối đa 200) — không lọc mất chữ của email; nhãn chữ giữ nguyên chỗ, placeholder «09xx xxx xxx» giữ nguyên (bản thiết kế); id ô giữ `phone` (kịch bản Chrome, e2e dùng).

### Bằng chứng rào (P16) — Task 5, mỗi phép sửa cố ý → bài đỏ → hoàn nguyên (shasum trước = sau) → xanh (ngày 2026-12-10)
- Rào «mọi ca sai đăng nhập cùng một thân 401» (`verifyPinThrottled`) — phép phá: ca email trả câu khác («Email hoặc mã PIN không đúng.») — bài đỏ `src/modules/auth/dang-nhap-email.test.ts`: «mọi ca sai trả CÙNG một thân 401 với ca sai số…» — ngày 2026-12-10.
- Rào «bộ đếm theo email» (khoá `email:` của `verifyPinThrottled`) — phép phá: bỏ khoá email khỏi danh sách khoá — bài đỏ `dang-nhap-email.test.ts`: «bộ đếm theo email: đủ trần lần sai ⇒ 429…» — ngày 2026-12-10.
- Rào «bảo trì tra theo email» (route đăng nhập, `findStaffByLogin`) — phép phá: định danh có «@» thì không tra tài khoản — bài đỏ `dang-nhap-email.test.ts`: «bảo trì: tra tài khoản theo email như theo số…» (Toàn quyền đăng nhập bằng email bị 503) — ngày 2026-12-10.
- Rào «chữ thường hoá email trước khi tra và đếm» (`chuanHoaEmailDangNhap`) — phép phá: bỏ `toLowerCase()` — bài đỏ `dang-nhap-email.test.ts` (ca 1, 3, 5) và `src/modules/dang-ky/mo-ngay.test.ts` (1) (đăng nhập bằng email gõ hoa) — ngày 2026-12-10.
- `src/modules/auth/cap-phien-bon-cua.test.ts` xanh (vẫn bốn cửa cấp phiên; route đăng nhập không thêm lời gọi `issueLoginSession`).

## Task 6 (lần giao D4) — hậu kiểm (10/12/2026)

- **Đã làm:** route `POST /api/dang-ky/hau-kiem/:id/{dat,bo-sung,ngung}` (cổng `office`, thân hỏi `registration.verify` VÀ `party.view`, cổng hồ sơ + tài khoản đã xoá) và `GET /api/dang-ky/hau-kiem/cua-toi` (cổng `staff`, ô `party.self.view` chính mình) — hàm xử lý `src/modules/dang-ky/hau-kiem-route.ts`; SQL ở `dang-ky/repository.ts` (`post_review_registration`, `post_review_insert`, `post_review_notice`, `post_review_queue`, `post_review_mine`); danh sách «Chờ hậu kiểm» thêm vào thân `GET /api/dang-ky/hang-cho` (trường `hauKiem`); `parties` công bố `hoSoCoPhieuTuKhaiCho`; `staff` công bố `emailDangNhapCuaTaiKhoan`; `mo-ngay.ts` xuất `MA_MAY_MO_TAI_KHOAN` (chữ mã cho tham số SQL); thư `thuHauKiemBoSung` / `guiThuHauKiem` (`mail.ts`); ba hành động nhật ký `registration_post_review_{passed,supplement,suspended}`; thẻ đối tác ở tệp phụ `web/the-hau-kiem.ts` (nạp riêng ở `public/orders.html`, ngoài gói trang Đơn hàng); khối «Chờ hậu kiểm» ở `web/dang-ky-hang-cho.ts`. Bài `src/modules/dang-ky/hau-kiem-route.test.ts` (10 ca).

### Phán quyết của người thi công (Task 6)
1. **`:id` là mã phiếu** (DK_…) đã sinh tài khoản; phiếu không do máy mở ⇒ 409 `hau_kiem_khong_ap_dung`; mã lạ ⇒ 404.
2. **Thư «Cần bổ sung» tới EMAIL ĐĂNG NHẬP** của tài khoản (danh tính của phiếu đã ẩn danh ở lô kích hoạt nên đường thư `THU_*` của phiếu không gửi được). Trạng thái thư ghi bằng lệnh `dk_event` RIÊNG `HK_THU_CHO` (trong lô) / `HK_THU_GUI` / `HK_THU_LOI` (sau khi gửi) — không vào `LOAI_THU` (tránh `guiLaiThu`, `thuCuaDong` của phiếu). «Gửi lại» = bấm «Cần bổ sung» lần nữa.
3. **Thư chỉ lời báo:** không tên, không số, KHÔNG cả mã phiếu và lý do (chữ «không số» của ADR đọc chặt), không liên kết, không tên miền; mục cụ thể chỉ ở thẻ sau khi đăng nhập.
4. **Nhật ký:** `target_type 'party'`, `target_id` = mã phiếu (khuôn các dòng `registration_*`); «Ngưng tài khoản» gỡ được Face ID thì thêm `passkey_removed` như lô ngưng của Quản lý tài khoản (phần của «câu ngưng sẵn có»).
5. **«Ngưng tài khoản» với tài khoản đã được giao quyền nội bộ ⇒ 409 `hau_kiem_tai_khoan_noi_bo`** (chặt hơn ADR): câu ngưng của staff mang vị từ «còn Quản trị / Toàn quyền khác» khi đích giữ quyền đó; câu chốt thua thì phần ngưng không chạy mà dòng kết luận vẫn ghi — nên chặn trước, ngưng ở Quản lý tài khoản.
6. **Hai lớp, hai mã 409:** máy chủ kiểm trước (`hau_kiem_da_ket_luan`, `hau_kiem_khong_ap_dung`, `hau_kiem_chua_goi`); trigger `dk_post_review_guard` là lưới, lỗi của nó dịch thành `hau_kiem_da_doi` (không 500) — để bài thấy lớp nào chặn.
7. **Danh sách «Chờ hậu kiểm»** hiện cho mọi người giữ `registration.queue.view` (Quản lý bán hàng, Quản trị, Nhân sự, Toàn quyền); tên hồ sơ và lối sang Danh bạ chỉ khi giữ `party.view`; tài khoản ở Thùng rác không hiện (khuôn hàng chờ phiếu); trần 200 + cờ «còn nữa».
8. **Thẻ đối tác ở trang Đơn hàng bằng tệp phụ ngoài gói** (khuôn `web/don-diem-den.ts`): gói `web/orders.ts` đứng đúng trần (129.643 byte, không đổi). Route thẻ hỏi `party.self.view` (ô của «Hồ sơ của tôi» mà thẻ trỏ tới) thay vì thêm mục vào `TU_PHUC_VU_STAFF` (bài ghi rõ thêm mục là nới). Bản nhớ khung nói người xem mọi đơn ⇒ tệp phụ không gọi.
9. **Rào `src/modules/accounts/phien-cung-lo.test.ts` `SO_CHO` 9 → 10:** lô «Ngưng tài khoản» của hậu kiểm gọi `touchCredentialsStatement` cùng `endAllSessionsIfSuspendedStatement` trong cùng nhóm (TUÂN luật (1)); chỉ số đếm đổi — không thêm ngoại lệ. Người kiểm độc lập Task 9 xem lại.
10. **Danh sách có tên ở `src/route-write-guard.test.ts`** (bài ADR-0219): thêm `DK_HAU_KIEM` (ba route — cùng hai ô của bước xác minh, không ô xem tệp) và `DK_STAFF_CUA_TOI` (thẻ — đòi `party.self.view` phạm vi chính mình). Siết: route mới chịu đúng luật cũ.
11. **Lý do «Cần bổ sung»:** mảng 1…9 mã KHÁC NHAU của danh sách đóng `LY_DO_PHIEU` (ADR-0207 Đ3), lưu theo thứ tự danh sách (`reason_codes` cách dấu phẩy); thân sai ⇒ 400.
12. **Ba kết luận cùng cổng «cả hai»** (hồ sơ + tài khoản đã xoá) ở `tests/audit/thung-rac-ho-so-ghi-ds.mjs`; ở danh sách đơn: `TAI_KHOAN`; ở danh sách cấu hình: nhóm mới `HAU_KIEM` (chỉ mã phiếu và mã lý do của danh sách đóng); thẻ đối tác ở `KHONG_DOC_CAU_HINH`.

### Bằng chứng rào (P16) — Task 6, mỗi phép sửa cố ý → bài đỏ → hoàn nguyên (shasum trước = sau) → xanh (ngày 2026-12-10)
- Rào «hậu kiểm hỏi registration.verify» (thân route `…/ngung`) — phép phá: bỏ `!can(ctx.staff, "registration.verify")` — bài đỏ `src/modules/dang-ky/hau-kiem-route.test.ts` «403 khi thiếu ô…» (Quản trị qua cổng office, nay không bị chặn) và `src/route-write-guard.test.ts` «ADR-0219: …» — ngày 2026-12-10.
- Rào «hậu kiểm hỏi party.view» (thân route `…/dat`) — phép phá: bỏ `|| !can(ctx.staff, "party.view")` — bài đỏ `src/route-write-guard.test.ts` «ADR-0219: …»; bài route KHÔNG đỏ (mọi mã qua cổng office đều giữ party.view — ca «có verify, thiếu party.view» bị cổng chặn trước thân; giới hạn ghi ở đầu bài) — ngày 2026-12-10.
- Rào «Đạt đòi Đã gọi số điện thoại» (máy chủ, 409 `hau_kiem_chua_goi`) — phép phá: bỏ câu trả 409 — bài đỏ `hau-kiem-route.test.ts` «Đạt: thiếu Đã gọi… ⇒ 409…» — ngày 2026-12-10.
- Rào «kết luận chỉ khi còn chờ hậu kiểm» (máy chủ, 409 `hau_kiem_da_ket_luan` — gồm «Ngưng với tài khoản không chờ») — phép phá: bỏ kiểm `da_ket_luan` — bài đỏ `hau-kiem-route.test.ts` «Đạt…» và «Ngưng tài khoản khi còn chờ…» (trigger vẫn chặn nhưng trả mã lưới `hau_kiem_da_doi`) — ngày 2026-12-10.
- Rào «lỗi trigger bảng kết luận ⇒ 409, không 500» (`chayLo`) — phép phá: bỏ nhánh dịch lỗi — bài đỏ `hau-kiem-route.test.ts` «lưới cơ sở dữ liệu: có người Đạt chen giữa…» (route 500) — ngày 2026-12-10. Bản thân trigger `dk_post_review_guard` (kết luận cuối lần hai) đã quan sát chặn ở D1 (phép phá 8); ca route này quan sát nó chặn qua route thật (chen một dòng DAT ngay trước lô).
- Rào «chỉ phiếu do máy mở» (máy chủ, 409 `hau_kiem_khong_ap_dung`) — phép phá: bỏ kiểm `may_mo` — bài đỏ `hau-kiem-route.test.ts` «phiếu không do máy mở ⇒ 409…» — ngày 2026-12-10.
- Rào «thư Cần bổ sung chỉ lời báo» (`thuHauKiemBoSung`) — phép phá: thêm một dòng liên kết `https://…` — bài đỏ `hau-kiem-route.test.ts` «Cần bổ sung hai lần được…» — ngày 2026-12-10.
- Rào «tên hồ sơ chỉ khi party.view» (`dsHauKiem`) — phép phá: hỏi `registration.queue.view` thay `party.view` — bài đỏ `hau-kiem-route.test.ts` «danh sách Chờ hậu kiểm…» — ngày 2026-12-10.
- Rào «Ngưng dùng câu ngưng sẵn có, kết thúc mọi phiên trong cùng lô» — phép phá: bỏ `endAllSessionsIfSuspendedStatement` — bài đỏ `hau-kiem-route.test.ts` «Ngưng tài khoản khi còn chờ…» và `src/modules/accounts/phien-cung-lo.test.ts` «mỗi lô … ngưng tài khoản có câu kết thúc phiên» — ngày 2026-12-10.
- Rào «Đạt gỡ dấu chờ hậu kiểm» (lô Đạt) — phép phá: bỏ câu gỡ dấu — bài đỏ `hau-kiem-route.test.ts` «Đạt…», «sau Đạt cổng tiền mở…», «sau Đạt … đơn Trả sau theo dịch vụ» — ngày 2026-12-10.
- Rào «thẻ đối tác hỏi party.self.view» (route `…/cua-toi`) — phép phá: bỏ câu hỏi — bài đỏ `src/route-write-guard.test.ts` «ADR-0219: …» và «hàng rào 2 (1c)…» — ngày 2026-12-10.

### Nợ, việc chuyển cho task sau (từ Task 4–6, D4)
- **CẦN QUYẾT (bảng việc):** `src/bang-tham-chieu.test.ts` điều 3 đỏ — ba nút ghi mới ở `web/dang-ky-hang-cho.ts` («Cần bổ sung», «Ngưng tài khoản», dòng danh sách «Chờ hậu kiểm» bị máy coi là nút ghi) chưa có dòng ở `src/shared/bang-tham-chieu-viec.ts`; nút «Đạt» của hậu kiểm lọt bài vì trùng khoá tệp + chữ với hàng «Đạt · Không đạt» của bước xác minh (khai sai việc). Phiên điều phối dặn KHÔNG sửa tệp này ⇒ dừng phần này; dòng nháp ở báo cáo D4.
- **Task 7:** trang đăng ký điền sẵn ô định danh; thẻ đối tác nằm đầu `main` của /orders (chưa chạy kịch bản Chrome).
- **Task 8:** kịch bản Chrome màn Đăng nhập (ô «Số điện thoại hoặc email»), trang Tôi (dòng «Đăng nhập bằng»), hàng chờ (khối «Chờ hậu kiểm»), trang Đơn hàng của đối tác (thẻ); e2e đầu cuối gửi phiếu → đăng nhập bằng email → hậu kiểm; `docs/SO-HANG-RAO.md` lấy các dòng P16 Task 5, Task 6.
- **Có sẵn, không do D4:** `src/shared/tro-ly-van-nghia.test.ts` C4 đỏ cả ở `5ea5bc0f2` (trước D4) — số đoạn khớp mạnh của kho trợ lý; điều phối xem ở lượt đủ bộ.

## Task 7–8 (lần giao D5) — trang đăng ký, công tắc, siết quyền xem, e2e, nhật ký thay đổi (10/12/2026)

- Lần lưu: `57fd0c321` (Task 7), `f137a684a` (siết `choHauKiem`), `a68cd196d` (nhật ký thay đổi 3.89), `a6916b9a7` + lần lưu cuối (e2e).
- Phán quyết (bề mặt): khối «Mã PIN» ẩn cả khi có mã vào tổ chức hoặc chữ người giới thiệu (máy chủ không mở các ca đó); PIN để trống ⇒ phiếu thường; điền sẵn email ở màn Đăng nhập qua sessionStorage (không qua địa chỉ trang); 409 sau lần gửi kèm PIN ⇒ đọc lại phiếu, 401 hoặc «Đã duyệt» ⇒ màn «Tài khoản đã mở» không định danh che.
- e2e trả sau dùng HẠN MỨC (không phải «Trả sau theo dịch vụ») để chứng minh cổng: dấu «Trả sau theo dịch vụ» làm Thanh toán ngay bị bắt buộc trả sau với dịch vụ đó (`tra_sau_bat_buoc_doi_tac`), dựng dữ liệu vé tốn giờ.

### Bằng chứng rào (P16) — D5 (ngày 2026-12-10)
- Rào siết quyền xem `choHauKiem` ở `GET /api/tra-sau/con-duoc-dung` — phép phá: điều kiện `xemDauHauKiem` thành `true || …` — bài đỏ `src/cho-hau-kiem-cong-tien.test.ts`: «con-duoc-dung (siết quyền xem…)» (Thực tập thấy true) — hoàn nguyên `cmp` nguyên trạng ⇒ xanh — ngày 2026-12-10.
- Bài khoá tập khoá cấu hình công khai (`src/modules/dang-ky/chinh-sach-route.test.ts` «ADR-0257 Đ7: công tắc…») — đỏ trước khi có mã (thiếu `moTaiKhoanNgay`), xanh sau — ngày 2026-12-10.

### Nợ (D5, theo lời chủ «cần nhanh nhất, kiểm ít thôi» — phiên điều phối 10/12 cho BỎ các việc dưới)
- Chưa làm: kịch bản Chrome cho trang đăng ký (ô PIN, màn «Tài khoản đã mở»), màn Đăng nhập (ô «Số điện thoại hoặc email»), danh sách «Chờ hậu kiểm»; dòng `docs/KICH-BAN-CHROME.md`.
- Chưa làm: `docs/SYSTEM-DESIGN.md` §6, §7; `docs/CHANGE-GUIDE.md`; `docs/kernel-18.md` dòng 1, 2, 4, 9, 10, 12; `docs/SO-HANG-RAO.md` (mọi rào mới của ADR-0257 — dòng P16 nằm ở sổ này, chép sang sau); hai dòng 5.11, 5.29 của bảng thi hành `docs/ARCHITECTURE.md` (`DE-XUAT-HIEN-CHUONG.md` mục 2, 3); `src/shared/huong-dan-doi-tac.ts` (đăng nhập bằng số hoặc email).
- e2e chạy MỘT lần: mọi bước nghiệp vụ (1–7, gồm 6b–6e mới, R-DK-1…9 = 0) xanh; bước khôi phục cuối đỏ 409 `stale` vì dùng id chính sách cũ sau khi 6b/6e thêm dòng — đã sửa (đọc dòng hiện hành), CHƯA chạy lại.
- Rà D3 m2: cổng ADR-0188 đổi `cho_hau_kiem` thành `merge_cho_hau_kiem_giu_lai` cả khi `tienDoi = 0` — câu báo sai ở ca chỉ có đơn đã giao.
- Rà D3 m3: hai lỗ R-DK-9 — `booker_changed` ghi cả khi chỉ sửa tên/số; đơn chuyển bên đặt sau khoảng chờ không bị bắt.
- Rà D3 m4: tên `checkinTheoBenDat` dùng cho cả Trả sau — nên đổi tên trung tính.
- Rà D3 m5: `hauKiemGop` đọc lỗi ⇒ 500, nên 503 như `TRA_SAU_CHUA_KIEM`.
- Rà D3 m7: thiếu bài `PUT /api/orders/:id` đổi bên đặt sang hồ sơ chờ hậu kiểm khi lưu nháp.
- Câu 409 `cho_hau_kiem` lúc lưu đơn lộ trạng thái chờ hậu kiểm của bên đặt cho người lập đơn (kể cả Thực tập) — nằm trong phần lộ đã ghi ở ADR-0257.
- Câu 401 đăng nhập vẫn «Số điện thoại hoặc mã PIN không đúng.» khi người dùng gõ email — chữ chờ chủ chọn.
- Câu 409 gộp «hồ sơ giữ lại còn dấu chờ hậu kiểm» chờ chủ chọn chữ.
- Trang đăng ký: phiếu đã mở ngay mà người dùng quay lại /dang-ky, nhập mã email ⇒ thấy bước «Đặt mã PIN để kích hoạt» như phiếu đã kích hoạt theo đường cũ (có từ trước, `PhieuDangKyDto` không mang dấu đã kích hoạt).

## Sửa bảy bài đỏ của lượt kiểm GitHub (10/12/2026)
Cả bảy là bài canh chưa được cập nhật theo mã mới của nhánh, không phải hành vi sai; không nới rào, trần hay danh sách chặn nào.

### Phán quyết của người thi công
- `src/tat-thong-bao-dung-may.test.ts`: route hậu kiểm «Ngưng tài khoản» gọi `dongBangTin({ staffId, tatThongBao: true })` ở `dang-ky/hau-kiem-route.ts` (tệp hàm xử lý, không có `route(`). Xếp loại = thao tác bảo mật (true), cùng loại `PATCH /api/staff/:id` (ngưng ở Quản lý tài khoản). Bài thêm khối xếp loại THEO HÀM cho tệp đó (ghim `{ hauKiemNgung: [true] }`, «Đạt», «Cần bổ sung» không gọi) và ghim `hauKiemNgung` chỉ được gọi ở route `POST /api/dang-ky/hau-kiem/:id/ngung`; phần xếp loại tách thành hàm `xepLoai` dùng chung, các dạng xếp loại không đổi.
- `src/tu-khai-khong-len-nhan.test.ts` (2): tập ghim thêm `co_phieu_tu_khai_cho` (sửa rào có lý do theo `docs/CHANGE-GUIDE.md` mục tự khai — «không nới im lặng»): câu chỉ đọc trạng thái (`party_id` theo `status = 'CHO_XAC_MINH'`), không chọn cột giá trị, phục vụ cờ «có phiếu tự khai đang chờ» mà ADR-0257 Đ4.1 đòi. Tập ghim lớn thêm một câu — ghi ở đây để người kiểm thấy.
- `src/dang-ky-truong-khop-cot.test.ts` (1): `web/dang-ky.ts` viết tay `"dienThoai"` ở khối mã PIN. Thêm `KHOA_DIEN_THOAI_DANG_NHAP` ở `src/shared/dang-ky-truong.ts`, RÚT từ tệp ánh xạ (trường cá nhân có `noiLuu` chứa `staff.phone`), theo khuôn `KHOA_VAI` / `NHOM_TO_CHUC`. PIN KHÔNG vào tệp ánh xạ (bất biến 2: PIN không vào `dk_*`).
- `src/bang-tu-giao-dien.test.ts`: nhãn «Vai» của danh sách «Chờ hậu kiểm» đổi thành «Vai người dùng» (tên đã chốt ở bảng tham chiếu, cùng tên ô của trang đăng ký) — chữ «vai» đứng một mình đã bỏ.
- `src/sua-giao-dien-bon-y-noi-day.test.ts` H1: `coKhoi` có thêm vế `choHk` (ADR-0257 Đ5.7: khối «Hình thức thanh toán» phải hiện để nói câu chờ hậu kiểm); mẫu chữ của bài cập nhật đúng biểu thức mới, ba điều khác của H1 (vị trí chỗ chứa, hiện / ẩn cùng khối) giữ nguyên.
- `src/huong-dan-may-canh.test.ts`: tệp neo `src/shared/han-muc-tra-sau-hien-thi.ts` đổi (Task 4). Đọc lại bài «Cấp hạn mức trả sau cho đối tác»: câu mở đầu «được cấp hạn mức thì đặt được đơn trả sau» nay sai với tài khoản do máy mở còn chờ hậu kiểm ⇒ thêm một dòng ở «Điều dễ sai», rồi `npm run huong-dan:xem-lai -- han-muc-tra-sau` (chỉ dòng của bài đó đổi). Bài A4 (30 phút) xanh.
- `src/shared/tro-ly-van-nghia.test.ts` C4: câu «đổi mã PIN thế nào» 9 → 11. Hai đoạn thêm (đo bằng `khopManh` trên bản chính và bản nhánh): «Cấu trúc Nền tảng › Việc: mở tài khoản ngay khi gửi phiếu (Nền tảng tự làm)» (Task 3 `d5b6732ca` — vì thế bài đỏ từ trước D4) và «Sơ đồ trang › Đăng ký làm đối tác» (mục «Mã PIN», Task 7 `57fd0c321`). Cả hai nói đúng về mã PIN nên không sửa chữ; ghi số đo mới kèm lý do theo luật của bài; 11 < trần 12.

### Bằng chứng rào (P16) — ngày 2026-12-10
- Rào xếp loại `dongBangTin` của hậu kiểm — phép phá: đổi `tatThongBao: true` thành `false` ở `hauKiemNgung` — bài đỏ `src/tat-thong-bao-dung-may.test.ts`: «ADR-0046 điểm 2–3: MỌI route gọi dongBangTin khai cờ tatThongBao đúng loại …» (`hauKiemNgung: [false]` ≠ `[true]`) → hoàn nguyên (chép lại bản lưu) → xanh — ngày 2026-12-10.
