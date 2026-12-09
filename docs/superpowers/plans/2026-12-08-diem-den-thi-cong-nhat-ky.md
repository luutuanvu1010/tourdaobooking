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

## Task 3 — một đơn một điểm đến: lệch kế hoạch, quyết định lúc thi công (9/12/2026)

1. **Migration chung Task 3 + 4** (ruling của điều phối): `migrations/0215_don_va_chuyen_theo_diem_den.sql` gồm cả phần `vc_trip` (cột + dựng lại `vc_trip_identity`), lưu ở lần lưu Task 3; mã Task 4 đọc cột ở lần lưu sau. Kiểm kê trigger sống (dựng mọi migration, đọc `sqlite_master`): chỉ `orders_delivered_lock` (bản mới nhất 0187) và `orders_trash_frozen_update` (0196) liệt kê từng cột của `orders`; `vc_trip` chỉ `vc_trip_identity` cần thêm. Hai trigger khoá liệt kê cột được tạo SAU các trigger mới của cột trong tệp (SQLite chạy trigger tạo sau trước) để câu «đã giao» / «đã xoá» vẫn là câu báo đầu.
2. **Trigger mới:** `orders_destination_co_that_ins/_upd` (đọc `v_loc_destination`), `orders_destination_locked` (khuôn 0141); view `v_ord_order_destination(id, destination_code)`; chỉ mục `orders_destination_created (destination_code, created_at)`.
3. **Thân lệnh:** `docDiemDen` (rules.ts) đọc khoá `diemDen` của thân GỐC (trước khi «Ẩn thông tin khách» viết lại), sau mọi cổng 403. `diemDenChoLenh` (service.ts): lập ⇒ vắng = mặc định, mã phải có thật và đang bật; sửa nháp ⇒ vắng hoặc trùng = giữ (kể cả đã tắt); mã KHÁC ⇒ như lập. **Chọn chặt hơn (kế hoạch không nói):** nháp đổi SANG điểm đến đang tắt ⇒ 400 «Điểm đến này chưa nhận đơn.»; mã sai dạng hoặc không có ⇒ 400 «Điểm đến không có trong danh sách điểm đến.» (câu của Task 2).
4. **Luật khớp** đặt trong `dichVuVaChang` ngay sau vòng kiểm từng dịch vụ, trước câu «một ngày đi» (thứ tự câu cũ không đổi). `validationContext(db, orderId, diemDenCuaDon)` — tham số BẮT BUỘC, luôn điền `diemDenCuaDichVu` (view `v_ctl_service_destination`, câu mới ở `chang-hanh-khach-repo.ts`) và `diemDenCuaDon`. Bài canh trong `src/don-mot-diem-den.test.ts` (ba nơi gọi đều truyền `dd.ma`). Lập đơn ghi `destination_code` trong câu chèn; lưu nháp `COALESCE(?, destination_code)`.
5. **Đường lập đơn khác:** chỉ `createOrder` / `updateDraftOrder` chèn / sửa `orders` (kiểm kê `INSERT INTO orders`); đơn thành viên soạn và Đối tác thay mặt tổ chức đi cùng route `POST/PUT /api/orders` nên theo thân như đơn thường; khung thử chèn thẳng dùng DEFAULT của cột.
6. **`for-order`:** mã kiểm bằng SQL của catalog (`nhanDiemDen`), không import locations; lọc dịch vụ theo `v_ctl_service_destination` (qua `diemDenTheoDichVu` có sẵn) và nhóm theo `ctl_group.destination_code`; điểm đến đang tắt vẫn đọc được (sửa nháp có sẵn).
7. **DTO:** `OrderDto.diemDen: { ma, ten }` (tên qua `LEFT JOIN v_loc_destination` trong `ORDER_SELECT`), `OrderSummaryDto` Pick thêm `diemDen` (danh sách đơn và Trang chủ). Không bài so nguyên hình DTO đơn nào phải sửa.
8. **Bộ lọc danh sách:** `LocDon`/`LocDonMan` thêm `diemDen`; **lệch nhẹ:** dạng mã (`^DD_[A-Z]{8}$`) và «hai giá trị» kiểm ở ROUTE `GET /api/orders` (400 câu Task 2), không ở `docLocDon` — để gói trang Đơn hàng khỏi mang thêm câu báo. Chưa có chip lọc (cần chữ mới — Task 5). Gói trang Đơn hàng vẫn tăng 96 byte ⇒ nới `TRAN_ORDERS` 128.934 → 129.030 theo câu duyệt ADR-0253 (tối đa 600 byte cả bản 1; còn 504).
9. **Bản chụp form** (`src/shared/nhap-tam-don.ts`) chụp nguyên thân lưu nháp (`o`) nên tự mang `diemDen` khi Task 5 gửi khoá này — không sửa mã, thêm một bài.
10. **Bất biến `R-ORD-18w`** (warn vĩnh viễn, đếm SỐ ĐƠN; bỏ đơn huỷ, đơn đã hoàn tất, đơn ở Thùng rác; dòng nhập tay không đếm).
11. **Tệp sinh** `src/shared/tro-ly-cau-truc.ts` chạy lại bộ sinh (cũ từ Task 2 — mô tả phân hệ Dịch vụ, Địa điểm có cạnh mới); `npm test` vốn tự sinh trước bước 1.

## Kết quả Task 3

- **Không đỏ trước theo nghĩa chặt:** migration và mã route viết TRƯỚC bài (`src/migrations-don-diem-den.test.ts`, `src/don-mot-diem-den.test.ts` viết sau, xanh ngay khi chạy đúng thân). Đỏ chỉ được quan sát bằng sửa cố ý → đỏ → hoàn nguyên, ghi ở `docs/SO-HANG-RAO.md` (khoá sau nháp; hai trigger liệt kê cột; luật khớp).
- Xanh: 340 tệp bài (mọi bài `orders`, `catalog`, bài nhắc `/api/orders`, `/api/catalog`, `loc-don`, hai bài trigger, kiến trúc, bất biến, hạng dữ liệu, hàng rào route): 3.951/3.972; 18 đỏ = 3 bài sổ dữ liệu / tệp sinh (chạy trước khi `npm run dict`, chạy lại xanh) + 15 bài `tests/audit/doi-tac.test.mjs`, `tests/audit/redteam.test.mjs` (KHÔNG thuộc `npm test`; đỏ y hệt trên bản `7b644216b` sạch — 15/35). `npm run typecheck` 0 lỗi.
- Lần lưu Task 3: `3a9444066`.

## Task 4 — chuyến xe một điểm đến; bộ lọc điều phối và «Chờ nhận»: lệch kế hoạch, quyết định lúc thi công (9/12/2026)

1. **Không migration mới:** cột `vc_trip.destination_code` và `vc_trip_identity` đã ở `0215` (lần lưu Task 3). Trigger `vc_*` không đọc view của locations.
2. **`ChangLichChung.diemDen`** (orders, câu `leg_lich_chung` đọc thêm `o.destination_code`; bài liệt kê khoá `lich-chung-chang.test.ts` thêm khoá). `ChangVao.diemDen` và `KiemXepVao.chuyen.diemDen` khai BẮT BUỘC (tsc chỉ đúng ba nơi gọi `kiemXep` + `changVao`).
3. **Lý do chặn mới** `DIEM_DEN_KHAC` trong bộ mã đóng `MA_GIU` (`src/shared/ly-do-giu.ts`, «Chuyến này thuộc điểm đến khác.», văn phòng xử lý) — chỉ là lý do CHẶN lệnh, không bao giờ là lý do giữ. Route trả 409 mã `diem_den_khac`, câu `CAU_CHUYEN_KHAC_DIEM_DEN` (bảng `MA_LOI_THEO_GIU`, `THONG_BAO_409` ở `dieu-phoi-route.ts`).
4. **Tạo chuyến:** `docTaoChuyen` nhận `diemDen?` (sai dạng ⇒ 400); route: vắng ⇒ `diemDenMacDinh`, mã phải có trong danh sách qua `diemDenCoThat` (export mới của `locations/index.ts`; kể cả điểm đến đang tắt — đơn có sẵn vẫn cần xe) ⇒ 400 «Điểm đến không có trong danh sách điểm đến.»; lệnh lặp (cùng `requestId`) không kiểm lại. `TRIP_INSERT` ghi `destination_code`.
5. **DTO:** `ChuyenTomTatDto.diemDen` (mã), `ChangLichDto.diemDen` (mã) — màn tra tên qua `GET /api/diem-den` (Task 5). DTO tài xế không đổi.
6. **Bộ lọc:** `BoLoc.diemDen` ("" = mọi), `LOC_TRONG`, `dangLoc`, `locChangChuaXep`. `GET /api/orders/pool?diemDen=` lọc ở máy chủ qua `diemDenCuaCacDon` (không thêm trường vào phần hẹp `pool.ts`); `GET /api/dispatch/mine?diemDen=` lọc qua câu mới `don_theo_diem_den` (dispatch, đọc `v_ord_order_destination`). Mã sai dạng ở hai route ⇒ 400 câu của Task 2. Lịch chung `GET /api/van-chuyen/lich` KHÔNG lọc ở máy chủ (màn lọc bằng `BoLoc`, như ca / chiều / nơi trả).
7. **Bài so nguyên hình được THÊM khoá** (không đổi đáp án khác): danh sách khoá của `lichChungChang` (`lich-chung-chang.test.ts`), danh sách trắng khoá chặng của `GET /lich` (`dieu-phoi.test.ts`); hai khuôn dữ liệu thuần (`dieu-phoi-kiem.test.ts`, `dieu-phoi-loc.test.ts`) thêm trường `diemDen`.
8. **Trần gói trang Đơn hàng** tăng thêm 113 byte (trang nhúng bộ mã `MA_GIU` cho cảnh báo lúc xác nhận) ⇒ `TRAN_ORDERS` 129.030 → 129.143; cả bản 1 đã dùng 209 / 600 byte được duyệt.

## Kết quả Task 4

- **Không đỏ trước theo nghĩa chặt:** `kiemXep` và lý do `DIEM_DEN_KHAC` viết TRƯỚC bài thuần và `src/modules/van-chuyen/chuyen-diem-den.test.ts`. Đỏ chỉ quan sát bằng sửa cố ý (bỏ điều kiện trong `kiemXep` ⇒ 4 bài đỏ) → hoàn nguyên, ghi ở `docs/SO-HANG-RAO.md`.
- Xanh: 118 tệp bài (mọi bài `van-chuyen`, `dispatch`, `src/shared/dieu-phoi*`, `ly-do-giu`, bảng tham chiếu, bài nhắc lịch chung / pool / `dispatch/mine` / `BoLoc`, `orders-cong-bo`, kiến trúc, bất biến, hạng dữ liệu, hàng rào route, gói trang, hai bài Task 3): 1.471/1.473 lần đầu, 2 đỏ là bài so khoá DTO lịch chung (thêm khoá) và trần gói (nới) — chạy lại xanh. `npm run typecheck` 0 lỗi.

## Nợ sau Task 3–4

- Câu mới chưa có trong bảng tham chiếu (Task 5/6 đưa chủ chọn): mã 409 `diem_den_khac` dùng đúng câu ADR; không có câu mới nào khác ngoài các câu ADR và câu Task 2.
- Nhật ký `updated` của lưu nháp chưa ghi «điểm đến A → B» khi nháp đổi điểm đến (cần chữ mới — để chủ chọn ở Task 5/6).
- Chưa quan sát chặn thật trigger `vc_trip_identity` vế điểm đến bằng sửa cố ý (bài `migrations-don-diem-den.test.ts` kiểm thân trigger, `chuyen-diem-den.test.ts` kiểm `UPDATE` bị chặn).
- Lý do `DIEM_DEN_KHAC` chỉ chặn lệnh; suất chèn bằng SQL tay không bị trigger nào so điểm đến.
- «Hoàn tất» đơn PQ sau khi chuyển nhóm (Trọng tâm soát 1) chỉ kiểm bằng trigger `orders_delivered_lock` (cột không đổi khi hoàn tất); chưa có bài route đi hết Đã giao → Hoàn thành cho đơn đó.
- `docLocDaNho` (src/shared/loc-don.ts) không kiểm dạng `diemDen` nhớ trên máy (bỏ để giữ trần gói): giá trị hỏng do sửa tay bộ nhớ trình duyệt sẽ làm danh sách đơn nhận 400 thay vì rơi về «không lọc»; chú thích đầu hàm còn nói «cùng luật máy chủ» — lệch nhỏ, Task 5 xử lý cùng màn lọc.

## Ruling của điều phối trước Task 5 (9/12/2026; đã chốt, không hỏi chủ)

- **R1:** đơn nháp đổi SANG điểm đến đang tắt ⇒ 400 «Điểm đến này chưa nhận đơn.» — giữ cách Task 3 đã làm (mục 3 ở trên), theo ADR Đ1.5 «tắt = không lập đơn mới cho nó». Nháp giữ nguyên điểm đến đã tắt của chính nó thì vẫn lưu được.
- **R2:** tạo chuyến nhận điểm đến đang tắt (chỉ đòi có trong danh sách), vì Đ1.5 «đơn, chuyến đã có chạy tiếp tới xong» cần xếp xe được. Bài route Task 4 còn thiếu, viết ở Task 5: `src/modules/van-chuyen/chuyen-diem-den.test.ts` bài «R2 …» (tắt PQ qua route rồi tạo chuyến PQ ⇒ 201, `vc_trip.destination_code` = PQ). Quan sát đỏ thật: cho `diemDenTonTai` đòi `active = 1` ⇒ bài R2 đỏ (1/1) → hoàn nguyên → xanh.

## Task 5 — giao diện: lệch kế hoạch, quyết định lúc thi công (9/12/2026)

1. **Ô «Điểm đến» của danh sách đơn ở tệp PHỤ ngoài gói trang** (`web/don-diem-den.ts`, nạp bằng thẻ thứ hai của `public/orders.html`, khuôn `web/giu-cho-dai.ts`): dựng ô dùng chung vào gói Đơn hàng tốn ~1.100 byte (vượt 391 còn lại). Tệp phụ gọi thẳng `fetch("/api/diem-den")` (không kéo `web/api.ts`), dựng ô cạnh nút «Lọc», báo trang bằng sự kiện `dd-loc`. Trang chỉ còn: nghe sự kiện, nhãn điểm đến trên dòng đơn, «Xoá lọc» giữ điểm đến, ô lọc dịch vụ gọi `for-order?diemDen=tat-ca`. Hệ quả: có từ hai điểm đến và đã nhớ một điểm đến thì danh sách tải hai lần lúc mở (lần đầu mọi điểm đến, rồi lọc). Một điểm đến: không sự kiện, trang y như trước. Bộ lọc nhớ riêng `td.locDon.v1` không còn là nguồn của điểm đến (trang đặt `diemDen: null` lúc mở) — nợ `docLocDaNho` của Task 3–4 vì vậy không còn tác dụng.
2. **Ô lọc dịch vụ của danh sách đơn luôn gọi `tat-ca`** (kế hoạch: «điểm đến đang lọc hoặc tat-ca»): ô dịch vụ đã gỡ khỏi bảng lọc (YC-0013), chỉ còn lấy tên cho chip của bộ lọc nhớ từ bản cũ; `tat-ca` đúng cho mọi trường hợp và không phải tải lại khi đổi điểm đến.
3. **`web/catalog-picker.ts` không sửa:** bộ chọn tự bỏ nhóm không còn khi nạp danh mục mới (`nhomHieuLuc`), ô «Điểm đến» đặt ở đầu form (`#buoc-slot`), không trong bộ chọn.
4. **Form đặt đơn** (`oDiemDenForm`): đơn mới lấy lựa chọn nhớ khi ô hiện; sửa nháp lấy điểm đến của đơn từ lời gọi sớm `donDau` (dùng chung với lần nạp đầu của `loadOrder`); nháp của điểm đến đã tắt vẫn có trong ô. Ô ẩn ⇒ thân lưu không có khoá `diemDen`, danh mục gọi đúng như trước (`thamSoDiemDen` rỗng với mặc định); nháp điểm đến khác mặc định mà ô ẩn (hai điểm đến, một tắt) vẫn nạp danh mục theo điểm đến của đơn. Đổi khi còn dịch vụ DANH MỤC ⇒ câu «Bỏ các dịch vụ đã chọn rồi mới đổi điểm đến.», ô quay về giá trị cũ (dịch vụ nhập tay không ràng điểm đến nên không chặn). Bản chụp (ADR-0192) mang `diemDen` trong thân; khôi phục đặt điểm đến và nạp danh mục TRƯỚC khi dựng thẻ (`apBanChup` thành hàm async).
5. **Gợi ý nơi đón, nơi trả** (`DiemChon.diemDen`, `uuTienDiemDen`) và «Chọn nhanh» (`diemChonNhanh(ds, uuTien)`) xếp theo điểm đến của đơn, xếp lại khi đổi điểm đến.
6. **Điều phối:** bộ lọc ở đầu trang (cạnh ngày), lọc cột «Chưa xếp» và dòng thời gian theo xe (chuyến khác điểm đến ẩn); đổi ngày, «Bỏ lọc» của cột giữ điểm đến; nút «Bỏ lọc» chỉ hiện khi lọc ca / chiều / nơi trả. Tạo chuyến ở bảng trượt: đang lọc ⇒ gửi mã; «Mọi điểm đến» ⇒ ô «Điểm đến» bắt chọn. **Màn sửa chuyến** (`/chuyen-sua`, tạo mới) KHÔNG có bộ lọc riêng: điền sẵn lựa chọn nhớ chung (cùng khoá với điều phối), có ô «Điểm đến» luôn hiện khi có từ hai (đổi được). Hộp «Xếp vào chuyến…» của bảng điều phối chưa ẩn chuyến khác điểm đến (máy chủ 409 đúng câu) — nợ.
7. **`/chuyen`:** «Thêm lượt đưa đón» chỉ liệt kê chặng cùng điểm đến (`chonThemDiem(l, diemDen)`); «Chuyển sang xe khác» chỉ liệt kê chuyến đích cùng điểm đến (thêm, kế hoạch không nêu).
8. **Danh mục:** bộ lọc ở đầu khối Nhóm dịch vụ lọc cả dòng nhóm và danh sách dịch vụ (`CatalogAdminItemDto.diemDen`); dòng nhóm ghi tên điểm đến khi có từ hai. Form nhóm (khung «Thêm nhóm» và khung «Đổi tên» có sẵn) thêm ô «Điểm đến» (khi có từ hai) và ô đánh dấu «Nhóm thuê xe» (LUÔN hiện, kể cả một điểm đến — đây là một ô của nhóm, không phải ô điểm đến; ADR Đ2.7 «form nhóm có ô đánh dấu»). Khung sửa chỉ gửi khoá đã đổi. Dòng nhắc «‹n› dịch vụ «Chưa phân loại» đang tính vào điểm đến ‹tên›…» khi có từ hai và n > 0.
9. **Địa điểm:** ô «Điểm đến» ở hai khung thêm / sửa và tên điểm đến sau mã trên dòng (khi có từ hai); khung sửa chỉ gửi khi đổi.
10. **Trang đơn:** tên điểm đến ở hàng đầu trang (cạnh ngày, số khách) khi có từ hai.
11. **Màn «Điểm đến»** (`/diem-den`, khuôn Thiết lập): mục ở Thiết lập › Hệ thống (trước «Cài đặt lập đơn», biểu tượng `grid` — `map` và `pin` đã mang nghĩa khác ở thanh bên) và ở trang Tôi; `TRANG.diemDen` `hien`/`moTrang` cùng hàm ô settings.ops; đường gọi chính `GET /api/diem-den/quan`. Hướng dẫn: một mục ở `src/shared/huong-dan-quan-tri.ts` (bài máy canh đòi mọi mục thanh bên có chữ hướng dẫn). BANG_CI + giây ước (`scripts/giao-dien/thoi-gian-khung.json`, 153,7 như «cai-dat-lap-don»).
12. **Bài so nguyên hình được sửa đáp án có chủ ý** (mục menu mới đã duyệt trong ADR): `src/menu-thiet-lap-nhieu-tang.test.ts` (Hệ thống 4 → 5), `src/muc-giao-dien-menu-moi.test.ts` (thêm `diemDen` vào danh sách trang có lối thanh bên). Ảnh chụp `src/muc-giao-dien-hien-trang.json` không phải chụp lại (mục mới được bỏ qua theo thiết kế bài).
13. **Gói Đơn hàng:** 129.143 → 129.528 (+385; bản 1 dùng 594 / 600). Phần tăng: nghe `dd-loc`, nhãn dòng, `tat-ca`, ba dòng bảng mục.

## Kết quả Task 5

- Đỏ trước: `src/shared/diem-den.test.ts` + `src/shared/chon-nhanh.test.ts` (thiếu export, 2 tệp đỏ) và `src/o-diem-den-web.test.ts` (chưa có tệp) trước khi viết mã. Bài nối dây `src/diem-den-giao-dien.test.ts` viết sau mã; quan sát đỏ thật bằng sửa cố ý (bỏ khoá `diemDen` khỏi thân lưu ⇒ 1 đỏ / 9) → hoàn nguyên. Bài `chonThemDiem` (xe-dang-chay-man) viết sau mã, chưa quan sát đỏ.
- Xanh: 322 tệp bài (mọi bài nhắc tới các tệp web đã sửa, bảng mục, `PAGES`/`build:web`/`sw-policy`, bảng tham chiếu, khung gốc, lưới bố cục, cấp nút, hướng dẫn, BANG_CI, gói trang, cộng năm tệp bài mới / sửa của Task 5 và `chuyen-diem-den` có bài R2): 3.244 / 3.244. `npm run typecheck` 0 lỗi; `npm run build:web` xanh. KHÔNG chạy `npm test` đủ bộ, e2e, kịch bản Chrome (Task 6).
- Chữ mới chưa có trong bảng tham chiếu (chờ chủ chọn, liệt kê trong báo cáo Task 5): «Chọn điểm đến» / «Chọn điểm đến.», dòng nhắc «Chưa phân loại», các câu báo của màn «Điểm đến», câu mô tả khối, nhãn ô «Tên», «Thứ tự», mục hướng dẫn; hàng «Điểm đến: sửa» khai `cho-chon`.
- Sửa sau lần lưu `5b61d13e3` (tự rà trước khi giao): (a) ô chọn của form nhóm / form địa điểm từng ghi vào bộ nhớ chung của bộ lọc ⇒ gán một địa điểm cho Phú Quốc làm đổi điểm đến mà danh sách đơn, điều phối mở ra lần sau; nay chỉ bộ lọc (`boLocDiemDen`) và form đặt đơn ghi (`nho`), có bài, quan sát đỏ (bỏ điều kiện ⇒ 1 đỏ / 5) → hoàn nguyên; (b) thân tính thử hoa hồng (`POST /api/orders/tinh-thu`, form Đối tác) chưa mang `diemDen` ⇒ đơn Phú Quốc tính thử sẽ 400 «Dịch vụ này thuộc điểm đến khác…»; nay mang khoá khi ô hiện (bài nối dây). Ảnh chụp `src/muc-giao-dien-hien-trang.json` CHƯA chụp lại (công thức z16(e)): mục mới chưa được ghim.

## Task 6 — e2e, kịch bản Chrome, tài liệu: lệch kế hoạch, quyết định lúc thi công (9/12/2026)

1. **e2e `tests/e2e/diem-den.mjs`** đứng ngay trước `anh-ban-giao` (cuối danh sách, `passkey` vẫn cuối): cách ly cho kịch bản sau cùng nhóm — điểm đến thử để lại ở trạng thái TẮT (điểm đến không xoá được), dịch vụ thử NGỪNG BÁN ở `finally` (nhóm thử còn bật vì nhóm còn dịch vụ không tắt được — `group_not_empty`); chuyến chạy NGÀY KIA. Dịch vụ thêm qua `POST /api/catalog` (ADR-0242). Giây ước 71,6 ở `tests/e2e/thoi-gian.json` đo trên máy, chưa có số GitHub.
2. **Lỗi thật do kịch bản Chrome bắt** (Task 5 để lọt): `veODiemDen` ở `web/order-form.ts` gắn ô sau chỗ giữ `#buoc-slot`, nhưng thanh bước đã `replaceWith` chỗ giữ đó lúc nạp trang ⇒ khi có từ hai điểm đến đang bật, `byId` ném lỗi, form không có ô. Sửa: gắn sau `thanhBuoc.root`. Bài canh văn bản mới trong `src/diem-den-giao-dien.test.ts` (đỏ trước 1/10, xanh sau); kịch bản Chrome đỏ B2 trước, 6/6 sau. Gói trang Đơn hàng không đổi (sửa ở form đặt đơn).
3. **Kernel 18:** sửa dòng 3 và 11 theo ADR-0253 («Kernel 18: dòng 3 …, dòng 11 …»); dòng 10 mà mục 4 bảng việc nêu thuộc bản 2 (khung giờ đón, ngày thu phí theo điểm đến) — chưa sửa. Cột «Lệch có ADR» không thêm (ADR-0253 không phải lệch).
4. **Nhật ký thay đổi:** câu về bộ lọc sửa sau lượt bộ kiểm đủ cho đúng luật «có» (bộ lọc hiện ngay khi có điểm đến thứ hai, kể cả đang tắt) khác luật «đang bật» (ô form đặt đơn); bài nhật ký thay đổi chạy lại xanh. Mục 3.83, ngày 10/12 — SỐ TẠM sau 3.82 của bản chính; bài canh đòi số tăng nên không để trống được. Runbook triển khai (bước áp 0214, 0215) chưa viết ở `docs/HANDOFF-N1.md` — để Task 7 lúc đưa lệnh cho chủ.
5. **Bảng tham chiếu:** không thêm tên mới. Câu, nhãn mới của Task 1–5 vẫn chờ chủ chọn (danh sách ở mục «Nợ» các task trên).
6. **Kịch bản Chrome cũ:** chạy 13 kịch bản của các màn Task 5 đã đổi; đỏ đều có căn cứ là có sẵn trên bản chính, riêng `hdv-viec-cua-toi-smoke` dừng ở bước dựng dữ liệu (ghi lần thu 409) chưa chứng minh trên bản chính. Chi tiết: `docs/evidence/2026-12-09-diem-den/kich-ban/README-kich-ban.md`.
7. Worktree thiếu `axe-core` trong `node_modules` (cây cũ) ⇒ chạy `npm ci` trước khi đo.

## Kết quả Task 6

- `TMPDIR=$(mktemp -d) npm test` một lần: 11.788 bài, 11.784 đạt, 0 đỏ, 4 «để sau» (todo); bài đo giờ của hook 1/1. Không bài đỏ giả nào phải chạy lại.
- `TMPDIR=$(mktemp -d) npm run test:e2e` một lần: 108/108 kịch bản xanh (3 nhóm), `audit-invariants` cuối mỗi nhóm xanh, bốn bước kiểm log xanh. Lượt riêng `npm run test:e2e -- diem-den` trên D1 mới: xanh.
- `npm run typecheck` 0 lỗi; `npm run build:web` xanh.
- Kịch bản Chrome `diem-den-smoke.mjs` 8/8 (AXE_JS có đặt; thêm trạng thái hai điểm đến mà một tắt sau lượt bộ kiểm đủ — chỉ đổi kịch bản và chữ nhật ký thay đổi, không đổi mã chạy), ảnh ở `docs/evidence/2026-12-09-diem-den/anh/` (chỉ trên máy).

## Sửa sau lượt chấm giao diện (9/12/2026, sau lần lưu 6231e0f25)

Năm phát hiện của người chấm (ảnh chấm ở thư mục nháp của phiên điều phối, không vào kho):
1. **Nặng — Danh mục 390, hai điểm đến:** bộ lọc «Điểm đến» chen vào hàng tiêu đề khối «Nhóm dịch vụ» bóp tiêu đề ba dòng. Sửa: bộ lọc rời khỏi `.khoi-viec` thành phần tử riêng `.khoi-loc` (nhãn đứng trước ô, cùng đường cơ sở); khối hẹp ⇒ hàng riêng dưới tiêu đề, tiêu đề và «+ Thêm nhóm» giữ một hàng; khung trang từ 560 ⇒ lưới khối thêm cột giữa (`:has(> .khoi-loc)`), ba phần tử hàng đầu canh `baseline`. Một điểm đến: `locEl` null ⇒ DOM y như trước (khoi-viec chỉ có nút).
2. **Điều phối 390:** ô «Điểm đến» gắn sau cả hàng bộ chọn ngày (`.hang`), không còn chen sau «Thứ Tư · hôm nay»; CSS: hàng riêng kín bề ngang, canh trái; từ 560 `order: 1` để bộ chọn ngày và «+ Chuyến mới» giữ một hàng. Bài nối dây ở `src/diem-den-giao-dien.test.ts` đổi theo.
3. **Đơn hàng 390 + 1280:** thanh lọc có ô «Điểm đến» (nhãn trên) canh đáy (`.thanh-loc:has(> .o-diem-den)`), nút «Lọc» ngang đáy ô. Chỉ CSS — `web/orders.ts` không đổi, gói trang Đơn hàng không đổi byte.
4. **Mũi tên ô chọn:** mọi ô «Điểm đến» (ô dùng chung `chonDiemDen`, ô bảng «Chuyến mới» ở Điều phối, ô form chuyến) mang dấu `data-mui-ve`; luật mũi tên vẽ sẵn có của khung gốc (`:is(.khoi, .thanh-loc) select…`) thêm bộ chọn `select[data-mui-ve]`, không giá trị mới. Ô «Xe», «Tài xế» cùng bảng vẫn mũi tên mặc định (ngoài phạm vi). Bundle bộ v2 sinh lại (`scripts/sinh-bundle-bo-v2.mjs`).
5. **Máy chủ:** `PUT /api/orders/:id` nháp đổi điểm đến ghi thêm «điểm đến: A → B» (TÊN, đọc qua view `v_loc_destination` bằng câu mới `destination_names_pair` ở `chang-hanh-khach-repo.ts`) vào nhật ký `updated`. Bài (d) ở `src/don-mot-diem-den.test.ts` đỏ trước (detail null), xanh sau; lưu lại không đổi điểm đến ⇒ không có đoạn này.

Kịch bản Chrome `diem-den-smoke.mjs` thêm: B3 mở hộp «Thêm nhóm», đòi `appearance: none` cho ô trong hộp và bộ lọc, chụp `b3-them-nhom-hai-*`; B2 dò ô mẫu `select[data-mui-ve]` ở Điều phối. Chạy lại 8/8.

## Gộp bản chính cd6b5a394 (9/12) — đổi số phiên bản

Bản dấu «*» của trang đăng ký giữ 3.83 và vào bản chính trước; bản này đổi số thành **3.84** lúc gộp (chỗ vướng duy nhất ở `src/shared/changelog.ts`, gỡ bằng tay: mục 3.84 đứng trên 3.83). Các chỗ ghi «3.83» ở trên trong sổ này là số tạm cũ. Bản 3.84 phải triển khai SAU 3.83.

## Gộp bản chính 199da02fa (9/12, có ADR-0255 3.84, migration 0218)

Số phiên bản đổi thành **3.85**. Theo luật «ai gộp sau tự đổi tên tệp lên số lớn nhất lúc gộp + 1» (`docs/adr/README.md`), hai migration đổi tên: `0214_diem_den.sql` → **`0219_diem_den.sql`**, `0215_don_va_chuyen_theo_diem_den.sql` → **`0220_don_va_chuyen_theo_diem_den.sql`** (nội dung không đổi). ADR-0253 đã duyệt còn ghi 0214, 0215 (không sửa ADR đã duyệt); các tài liệu mô tả đã sửa. Bản 2 (ADR-0254, giữ 0216, 0217) gộp sau thì đặt số sau 0220. Bản 3.85 triển khai SAU 3.84.

## Gộp bản chính d9a4d1b7d (9/12, có ADR-0256 3.85, migration 0221)

Số phiên bản đổi thành **3.86**; hai migration đổi tên lần nữa: `0219_diem_den.sql` → **`0222_diem_den.sql`**, `0220_don_va_chuyen_theo_diem_den.sql` → **`0223_don_va_chuyen_theo_diem_den.sql`** (nội dung không đổi). Bản 3.86 triển khai SAU 3.85.

## Sửa lỗi đo «chữ đậm vượt trần» ở màn Điểm đến (9/12)

Lượt kiểm GitHub báo `diem-den` 29 % > 28 % (khuôn Thiết lập) ở mọi bề rộng: với một điểm đến, vùng nội dung có 7 đoạn chữ hiện (h1 ẩn khỏi mắt), 2 đậm — tiêu đề khối «Điểm đến» và nút «Thêm điểm đến» mang `data-cap="chinh"`. Sửa gốc ở `web/diem-den.ts`: nút thêm ở đầu khối thành nút phụ như mọi màn Thiết lập khác (`danh-muc-giay-to-khoi.ts`, `ly-do-dieu-phoi.ts`); chữ nút không đổi. Còn 1/7 ≈ 14 %. Đo mảnh 1/5 (`do-khung-ci.mjs --manh 1/5 --song-song 8`): mã thoát 0, `diem-den` 79 bề rộng 0 ô không đạt. Bài học: `do-man.mjs` (cham-may.mjs) không đo tỉ lệ chữ đậm, kịch bản Chrome của Điểm đến chỉ kiểm hành vi; phép đo này chỉ có ở `do-khung-goc.mjs` / `do-khung-ci.mjs`.
- Sửa lại (cùng ngày, người điều phối): đổi nút sang «phụ» làm đỏ `src/cap-nut.test.ts` (bảng động từ ADR-0234 Đ4: «Thêm…» là nút chính; trần 25 chỉ được hạ). Trả nút về «chính»; thay vào đó dòng điểm đến hiện «Dòng thương hiệu» (dữ liệu thật của điểm đến, chữ thường) dưới tên ⇒ 2/8 đoạn đậm = 25 % < 28 %. Đo `do-khung-ci.mjs --manh 1/5 --song-song 8`: đạt, mã thoát 0, diem-den 79/79 ô. Bài học: lượt chấm giao diện dùng `do-man.mjs` (bộ `cham-may.mjs`, không có phép đo tỉ lệ chữ đậm) và kịch bản Chrome chỉ kiểm hành vi; phép đo tiLeDam chỉ chạy trong `do-khung-ci.mjs` / `do-khung-goc.mjs` ⇒ màn MỚI khai khuôn phải đo bằng `do-khung-ci.mjs` (đúng mảnh) trước khi giao lệnh nhập.
