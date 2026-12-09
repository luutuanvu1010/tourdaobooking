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

- Lần lưu Task 1: `66f460857`. Bỏ sót ở lần lưu đó, sửa ở lần lưu Task 2: bảng `BANG_STAFF` của `src/tai-xe-cong.test.ts` (mọi route cổng staff phải có một dòng mã trả cho Tài xế) chưa có `GET /api/diem-den` — thêm dòng (200, không nhạy cảm). Bảng «Hàng rào phải khai» của kế hoạch đăng ký không liệt kê bài này; nên thêm vào bảng đó khi có route cổng staff mới.

## Task 2 — nhóm dịch vụ và địa điểm thuộc điểm đến; dấu «nhóm thuê xe»: lệch kế hoạch, quyết định lúc thi công

1. **Cùng tệp 0214** (ruling 1): cột `ctl_group.destination_code`, `ctl_group.is_vehicle_rental` (gieo 1 cho `TXE`), `loc_location.destination_code` (NOT NULL DEFAULT mã gieo); bốn trigger `*_destination_co_that_ins/_upd` đọc `v_loc_destination`; chỉ mục `ctl_group_name_active` thay bằng `ctl_group_dest_name_active (destination_code, name) WHERE active = 1`.
2. **View công bố của `catalog`:** `v_ctl_service_destination(catalog_code, destination_code)` (mỗi dòng `catalog_item` một dòng; nhóm hiện hành theo `v_ctl_service_group`, kể cả nhóm tắt; không nhóm ⇒ mặc định tìm bằng `is_default = 1`); hai view dấu thuê xe `v_ctl_vehicle_rental_group(group_code)`, `v_ctl_vehicle_rental_service(catalog_code)` — không xét nhóm bật hay tắt, cùng nghĩa so `'TXE'` cũ.
3. **Luật X3 ba nơi:** trigger `prc_supply_term_x3` DROP + CREATE đọc hai view (giữ nguyên câu báo); `R-PRC-4` đọc hai view; `orders`: `nhomCuaMa` + `NHOM_THUE_XE` thay bằng `laDichVuThueXe(db, catalogCode)` ở tệp nửa nghiêm `thuong-mai-repo.ts` (đúng tệp kế hoạch nêu; câu cũ `NHOM_CUA_MA` sửa tại chỗ, không câu SQL thô mới ở `repository.ts`). `NHOM_THUE_XE` gỡ khỏi `src/shared/so-dai-ly-nhan.ts` (không bài nào dùng).
4. **Route nhóm** (`POST`, `PATCH /api/catalog/groups*`): nhận `diemDen?` (mã `DD_…`; lạ ⇒ 400 «Điểm đến không có trong danh sách điểm đến.»), `laNhomThueXe?` (sai kiểu ⇒ 400). Vắng ⇒ POST: mặc định / không phải thuê xe; PATCH: giữ (câu `GROUP_UPDATE` thêm `COALESCE(?9…)`, `COALESCE(?10…)`). Kiểm trùng tên theo điểm đến ở cả POST, PATCH (đổi tên, bật lại, CHUYỂN sang điểm đến khác). Nhật ký dùng hành động có sẵn `catalog_group_updated` với «điểm đến A → B», «nhóm thuê xe: không → có»; `catalog_group_created` nêu điểm đến (khi có từ hai điểm đến) và «nhóm thuê xe» khi bật. Câu 409 trùng tên thêm «ở cùng điểm đến».
5. **`catalog` kiểm mã điểm đến bằng SQL** (`nhanDiemDen` ở `nhom-repo.ts` đọc `v_loc_destination`), KHÔNG import `locations` — đúng «chỉ tầng SQL».
6. **Route địa điểm** (`POST /api/locations`, `PUT /api/locations/:id`): nhận `diemDen?`; vắng ⇒ thêm: mặc định (câu chèn tự lấy theo cờ), sửa: giữ; mã lạ ⇒ 400; đổi ghi vào nhật ký `location_updated` « — điểm đến: A → B». Điểm đến đang tắt vẫn gán được (trang ghép mục 5).
7. **DTO:** `CatalogAdminGroupDto` + `diemDen`, `laNhomThueXe`; `CatalogAdminItemDto` + `diemDen` (từ `v_ctl_service_destination`, qua `diemDenTheoDichVu`); `LocationDto` + `diemDen`. Ba bài so nguyên hình khoá DTO nhóm (`danh-muc-lap-don`, `dua-don-nhom-route`, `nhom-route`) thêm hai khoá mới vào giá trị mong đợi (đúng ràng buộc «không sửa đáp án, được thêm trường»).
8. **`ALLOWED_EDGES`:** `catalog: ["audit", "locations"]` kèm chú thích ADR-0253 và lời cho phép của chủ.
9. **Sổ dữ liệu:** ba view mới, bốn cột mới (hạng N1), `logicalRefs` cho `ctl_group.destination_code` → `loc_destination` qua `v_loc_destination`; `npm run dict`.

## Kết quả Task 2

- Đỏ trước: 10 bài đỏ ở ba tệp mới / sửa (`migrations-diem-den` phần Task 2, `khong-con-ma-txe`, `nhom-diem-den-route`) + 2 bài (`R-PRC-4 (ADR-0253 Đ2.7)`, `(6g)`).
- Xanh: bài Task 1 + Task 2 30/30; lượt kiểm cuối 1664/1664 bài: 106 tệp bài chạm nhóm, địa điểm, điều khoản cung ứng, danh mục cộng mọi bài của `catalog`, `locations`, `src/architecture.test.ts`, `src/audit-invariants.test.ts`, `src/hang-du-lieu.test.ts`, mười hai tệp hàng rào route, nhật ký, bảng tham chiếu, mã định danh; `npm run typecheck` 0 lỗi.
- Quan sát chặn thật (ghi ở `docs/SO-HANG-RAO.md`): trigger X3 mới; cạnh `catalog → locations`.

## Nợ

- Câu lỗi và nhãn nhật ký mới chưa có dòng ở bảng tham chiếu (`src/shared/bang-tham-chieu*.ts`) — Task 5/6 (màn «Điểm đến»); nhãn ô «Nhóm thuê xe» (phương án đầu của ADR) chưa dùng ở đâu vì chưa có giao diện.
- `GET /api/catalog/for-order` chưa lọc theo điểm đến, `catalogForOrderForm` chưa nhận tham số — Task 3 (kế hoạch xếp vào đó).
- Bài cạnh `ALLOWED_EDGES` cho phép cả import mã `catalog → locations`; «chỉ tầng SQL» dựa vào kỷ luật (ghi ở sổ hàng rào).
- Bất biến «đơn khớp điểm đến» (Đ2.8) thuộc Task 3.
