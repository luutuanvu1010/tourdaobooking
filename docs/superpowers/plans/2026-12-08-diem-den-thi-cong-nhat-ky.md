# Nhật ký thi công phần ba bản 1 — trục «Điểm đến» (ADR-0253)

- Kế hoạch: `docs/superpowers/plans/2026-12-08-diem-den-ban-1-truc-diem-den.md`. ADR: `docs/adr/ADR-0253-truc-diem-den.md` (accepted 9/12/2026). Bảng việc: `docs/superpowers/plans/2026-12-08-diem-den-danh-sach-viec.md`.
- Worktree `.claude/worktrees/diem-den-ban-1-999e07`, nhánh `claude/diem-den-ban-1-999e07`, rẽ từ `91dcaf619`. Sổ này là hồ sơ có ngày: ghi ruling, lệch kế hoạch, nợ và kết quả từng task; không sửa lại cho khớp về sau.

## Ruling của điều phối (9/12/2026, trước Task 1)

1. **MỘT migration cho Task 1 + 2:** `migrations/0214_diem_den.sql` (kế hoạch ghi hai tệp). Số 0215 để dành cho Task 3–4. Tệp 0214 sửa giữa hai lần lưu của nhánh (chưa lên `main` nên hàng rào tệp cấm sửa không áp).
2. **Quyền quản điểm đến:** ô có sẵn `settings.ops`, không thêm hàng vào bảng quyền (ADR Đ1.4). Nhóm và địa điểm vẫn `admin.manage`.
3. **View `v_loc_destination` sáu cột** (code, name, active, is_default, brand_line, tagline) theo ADR Đ1.1 — mục Task 1 của kế hoạch ghi bốn cột là chữ cũ.
4. **Mã gieo** không được xuất hiện ở `src/`, `web/`, `scripts/`, `tests/` (kể cả bài kiểm): mọi bài tìm điểm đến mặc định bằng `is_default = 1`.

## Task 1 bước 0 — kiểm kê (9/12/2026, bản `91dcaf619`)

- Mã nhóm gieo của `0055_nhom_dich_vu.sql` (14 mã) không xuất hiện ngoài migration, trừ `TXE`: `src/shared/so-dai-ly-nhan.ts` (`NHOM_THUE_XE`, dùng ở route ghi mức tay `src/modules/orders/index.ts` qua `nhomCuaMa` của `thuong-mai-repo.ts`), `scripts/audit-checks.mjs` (`R-PRC-4`), `migrations/0090_so_dai_ly_dot_1.sql` (trigger `prc_supply_term_x3`). Khớp ADR mục «Bối cảnh».
- Số route lúc bắt đầu là **649** (kế hoạch ghi 637 ngày 8/12); route ghi có đăng nhập **314**.
- `locations` là module nghiêm (STRICT), cạnh chỉ tới `audit`; `catalog` LEGACY, SQL mới ở `nhom-repo.ts` (nửa nghiêm).

## Task 1 — danh sách Điểm đến: lệch kế hoạch, quyết định lúc thi công

1. **Route ở `locations/index.ts`**, không tách tệp route phụ. SQL ở tệp nghiêm mới `diem-den-repo.ts` (khai ở `STRICT`).
2. **Nhật ký:** hai hành động mới `destination_created` («Thêm điểm đến»), `destination_updated` («Sửa điểm đến»), nhóm `location`; xếp vào danh sách ẩn của lịch sử đơn (nội bộ và Đối tác) như `location_zone_*`. Chi tiết sửa: «<tên cũ>: tên A → B; thứ tự …; đang tắt → đang bật; dòng thương hiệu «…» → «…»; khẩu hiệu …». Không đổi gì ⇒ 200, không ghi.
3. **Câu lỗi (chưa có trong bảng tham chiếu — Task 6 đưa chủ chọn):** «Chỉ Quản trị hệ thống được quản lý điểm đến.» (403), «Không tìm thấy điểm đến.» (404), «Điểm đến mặc định luôn bật, không tắt được.» (409 `destination_default`), «Tên «…» trùng với một điểm đến đang bật.» (409 `destination_name_taken`), «Điểm đến vừa được người khác sửa, hãy tải lại rồi sửa tiếp.» (409 `stale`), «Tên điểm đến là bắt buộc.» và các câu kiểm thân.
4. **Giới hạn cỡ chữ** (không có trong kế hoạch, tự đặt, bề mặt): tên 1–60 ký tự, dòng thương hiệu ≤ 80, khẩu hiệu ≤ 160; có `CHECK` ở bảng.
5. **Ngoại lệ hàng rào 2 (NỚI có căn cứ, Điều 9.4):** `GET /api/diem-den` vào `TU_PHUC_VU_STAFF` của `src/route-write-guard.test.ts` — route cổng `staff` không hỏi ô nào, đúng ADR Đ1.6 và trang ghép mục 3 («mọi tài khoản nhân viên»). Người kiểm độc lập soi dòng này.
6. **Danh sách hàng rào route đã khai:** `SNAPSHOT` + hai số đếm (653) ở `src/route-access.test.ts`; `SO_ROUTE` = 653; route ghi có đăng nhập = 316 (`src/lan-gui-phu-route.test.ts`); `POST /api/diem-den`, `PUT /api/diem-den/:ma` vào `thung-rac-route-ghi-ds.mjs` (`CAI_DAT`), `thung-rac-ho-so-ghi-ds.mjs` (`CAI_DAT`), `thung-rac-cau-hinh-ghi-ds.mjs` (`NOI_BO`). `permissions.test.ts`, `permission-enforcement.test.ts` không cần sửa (không ô mới).

## Kết quả Task 1

- Đỏ trước: 17 bài đỏ / 1 xanh (năm tệp bài mới, chưa có mã).
- Xanh: năm tệp bài mới 28/28; `src/architecture.test.ts`, `src/hang-du-lieu.test.ts`, `src/audit-invariants.test.ts` 332/332; mười tệp hàng rào route 157/157; bảng tham chiếu, nhật ký, mã định danh, mọi bài của `locations` 112/112; `npm run typecheck` 0 lỗi.
- Quan sát chặn thật (ghi ở `docs/SO-HANG-RAO.md`): trigger mặc định luôn bật; bài quét mã gieo.

## Nợ

- Câu lỗi và nhãn nhật ký mới chưa có dòng ở bảng tham chiếu (`src/shared/bang-tham-chieu*.ts`) — Task 5/6 (màn «Điểm đến»).
