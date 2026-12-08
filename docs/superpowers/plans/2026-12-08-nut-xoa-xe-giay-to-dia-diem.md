# Kế hoạch thi công: nút «Xoá» cho xe, giấy tờ và địa điểm (ADR-0247)

- **Ngày:** 2026-12-08. **Quyết định:** `docs/adr/ADR-0247-nut-xoa-cho-xe-giay-to-va-dia-diem.md` (đọc trước; tiêu chí nghiệm thu nằm ở đó).
- **Nguồn:** một lượt rà chỉ đọc toàn bộ khuôn «Xoá» hiện có (8/12). Điều ghi «chưa kiểm» là chưa ai đọc mã; người thi công tự đọc rồi quyết theo khuôn cũ.
- **Luật chung cho mọi gói:** không xoá cứng; không sửa migration cũ; không đổi giá trị ô quyền; chữ giao diện lấy từ `docs/BANG-THAM-CHIEU.md`; không `innerHTML`; module chỉ ghi bảng của mình, đọc xuyên module qua view. Gói song song KHÔNG lưu (commit), KHÔNG chạy `npm test` đủ bộ (chạy riêng từng tệp bằng `node --test <tệp>` và `npm run typecheck`); người điều phối chạy đủ bộ một lần ở cuối.

## A. Khuôn hiện có (mẫu: dịch vụ, cấp độ đại lý)

- **Bảng** (`migrations/0199_thung_rac_cau_hinh.sql`): `id`, `<khoá> REFERENCES bảng gốc`, `deleted_at`, `deleted_by` (TEXT, không khoá ngoại), `reason` (NULL được), `restored_at/_by`, `restore_reason`, bốn cột dấu vết; CHECK ba cột khôi phục đi cùng; chỉ mục duy nhất một phần `<bảng>_open_uq … WHERE restored_at IS NULL`; view `v_<tiền tố>_…_trash` (khoá + `deleted_at`, chỉ dòng mở). «Đã xoá» = có dòng mở; bản ghi gốc không đổi.
- **Trigger, bốn nhóm:** (1) `*_trash_no_delete`, `*_trash_restore_once` (báo `thung_rac:`); (2) «đã nghỉ mới vào được» `*_trash_chua_tat` (báo `chua_tat:`); (3) khoá trạng thái nghỉ của bản ghi gốc khi đang ở thùng rác (báo `da_xoa:`); (4) chặn chèn dòng con trỏ bản ghi đã xoá, đọc view (báo `da_xoa:`).
- **Lệnh Xoá** (`thungRacDichVuRoutes` ở `src/modules/catalog/thung-rac-route.ts`, `thungRacHoaHongRoutes` ở `src/modules/pricing/thung-rac-route.ts`), thứ tự cố định: 403 `can(staff,"data.trash")` → 404 → 403 `quyenXoa<Loại>()` (`src/shared/quyen-xoa.ts`) → 400 `kiemLyDoTuyChon` → 409 `DA_XOA()` → 409 chưa nghỉ (chỉ loại hai bước) → 503 khi `ctx.vuongXoaCauHinh` trả null → 409 `con_vuong` (`thanVuongXoa`) → MỘT `db.batch`: câu gác (`ctx.cauGacXoaCauHinh`, dựng từ cùng hằng đếm bằng `gacTuDem`) → câu chèn thùng rác → `auditStatement`. Lỗi lô dịch bằng `laVaDongMo…`, `laLoiDaXoa`, `laLoiChuaTat`, `loaiVuongXoa` + `vuongSauGac`.
- **Xoá một bước** (dịch vụ, ADR-0242 Đ3): lô tự đưa về trạng thái nghỉ (`cauNgungBanKhiXoa`) rồi mới chèn. ADR-0247 Đ3 chọn khuôn này cho cả năm loại mới.
- **Khôi phục:** `can(staff,"data.restore")`, lý do bắt buộc (`kiemLyDoXoa`), lô = câu khôi phục + nhật ký gác `changes() > 0`; không tự bật lại.
- **Giấu khi đọc:** module chủ lọc bằng hàm `ma…DaXoa()` hoặc view; module không có cạnh dùng `ctx.maCauHinhDaXoa`. View nhãn không lọc, nên lịch sử vẫn có tên.
- **Cổng ghi:** `ctx.chanGhiCauHinhDaXoa(loai, …ma)` (thân chung `chanGhiTheoThungRac` ở `src/shared/router.ts`) → 410 `da_xoa`; thiếu hàm tiêm → 503. Router bắt lời `da_xoa:` của trigger → 410. Gốc lắp ráp `src/index.ts` rẽ theo `LoaiCauHinhXoa` ở bốn hàm `cauHinhTrongThungRac`, `maCauHinhDaXoa`, `vuongXoaCauHinh`, `cauGacXoaCauHinh`.
- **Còn vướng:** mã và câu ở `DAU_VUONG_XOA` / `CAU_VUONG_XOA` (`src/shared/thung-rac-ho-so.ts`); màn xử lý ở `DICH_VUONG_XOA` (`src/shared/chi-dan-vuong-xoa.ts`).
- **Màn «Dữ liệu đã xoá»:** `LOAI_DA_XOA` (`src/shared/du-lieu-da-xoa-hien-thi.ts`) → khối `tr-<loại>` ở `public/thung-rac.html` → `taiKhoi()` trong `web/thung-rac.ts`, mỗi khối một `GET /api/<module>/thung-rac` → `nutKhoiPhuc`. Nút Xoá ở màn gốc dùng `hopXoaCauHinh` (`web/xoa-cau-hinh.ts`), nhận đường dẫn bất kỳ.
- **Quyền:** `data.trash`, `data.restore` đã có ở `src/shared/permissions.ts`. KHÔNG thêm ô mới.

## B. Năm loại mới

Cả ba ô sửa (`vehicle.manage`, `party.document.write`, `admin.manage`) hôm nay là `quanTri()`.

**1. Xe** — `vc_vehicle` (`status` active / maintenance / retired; `valid_to_date`). Ô sửa `vehicle.manage`.
- Trỏ tới: `vc_trip.vehicle_id`, `vc_trip_departure_check`, `vc_trip_departure_waiver`, `vc_unavailability`, `vc_vehicle_document`. Đã có trigger `vc_vehicle_trip_retire` (xe còn chuyến PLANNED / RUNNING thì không ngừng dùng được).
- Luật: lô Xoá tự «Ngừng dùng» rồi chèn dấu; chỉ xe đã ngừng dùng mới vào được (trigger); khoá mọi câu sửa xe khi đang ở đó. Vướng: chuyến chưa chạy xong; khung bận chưa rút còn ở tương lai.
- Đã tự loại nhờ lọc `status <> 'retired'`: `XE_DIEU_PHOI`, `EXPIRING_VEHICLE_DOCS`, `VEHICLE_COUNT_BY_OWNER`, `PLATE_HOLDER`.
- Phải lọc thêm: `LIST_VEHICLES`, `LIST_VEHICLES_OF_OWNER` (`src/modules/van-chuyen/repository.ts`); `GET /xe/:id` trả 410, riêng người có `data.restore` mở thẳng được (khuôn chủ xe đã xoá đang có); các GET khung bận xe.
- Cửa ghi phải 410: `PUT /xe/:id`, `…/giay-to*`, `…/ban*`, tạo / sửa chuyến có `vehicleId`.
- Lịch sử: `XE_THEO_ID`, `XE_CUA_DON`, bảng kê (`src/modules/van-chuyen/tien-xe-repo.ts`) và màn tài xế đọc `plate_number` theo id, KHÔNG lọc. `CHASSIS_HOLDER`, `PLATE_HOLDER` vẫn giữ chỗ.

**2. Giấy tờ xe** — `vc_vehicle_document` (`voided_at`, chuỗi `previous_id`). Ô sửa `vehicle.manage`.
- «Hiện hành» = chưa huỷ và chưa có dòng gia hạn (trigger `vc_vehicle_document_one_current`, chỉ mục `next_uq`, `HIEN_HANH`, `GIAY_TO_XE_HIEN_HANH`, bất biến R-VC-11). KHÔNG sửa định nghĩa này.
- Luật: chỉ dòng không hiện hành vào được thùng rác; dòng hiện hành thì lô Xoá tự huỷ dòng trước bằng `voidVehicleDocStatement` có sẵn.
- Phải lọc: `LIST_VEHICLE_DOCS`, `FIND_VEHICLE_DOC`. Cửa ghi 410: `gia-han`, `sua-sai`.
- `vc_trip_departure_check_item` là bản chụp, chuyến cũ không đổi.

**3. Giấy tờ của hồ sơ là người** — `pty_person_document` (`voided_at`, `erased_at`, `previous_id`). Ô sửa `party.document.write`, kèm cấp bậc `ctx.partyAccount` (`linked && !manageable` thì từ chối).
- Luật: như giấy tờ xe (lô tự huỷ bằng `voidPersonDocStatement`). Dòng `erased_at` không cho xoá.
- Đã tự loại vì chỉ đọc dòng hiện hành: `expiringDriverDocuments`, `v_pty_verification_facts`, giấy lái cho xuất bến, tra trùng số.
- Phải lọc: `listPersonDocuments` (cả `GET /api/parties/documents/mine`), `findPersonDocument`, `findPersonDocumentNumber`, danh sách tệp.
- Cửa ghi 410: `renew`, `correct`, `reveal`, `tep`.
- Bảng thùng rác KHÔNG đặt cột `party_id` (bài quét «cột trỏ hồ sơ» của `src/migrations-thung-rac-ho-so.test.ts` sẽ đòi trigger hoặc dòng miễn).
- Lô ẩn danh và lô gộp hồ sơ có UPDATE `pty_person_document`: trigger khoá sửa phải miễn có tên cho hai lô đó. **Chưa kiểm** từng câu.
- **Ảnh (ADR-0247 Đ6):** dòng đã huỷ làm ảnh đính kèm rơi vào hàng «ảnh cần xoá» (`LY_DO_ANH` = `DA_HUY`). Giấy tờ đang ở thùng rác thì KHÔNG được vào hàng đó.

**4. Giấy tờ của hồ sơ là tổ chức** — `pty_organization_document` (cùng hình với bảng người, không có `erased_at`, không có `license_class_code`). **Chưa kiểm** các câu đọc và cửa ghi; làm đối xứng với loại 3, dùng chung màn. Ở màn «Dữ liệu đã xoá» gộp với loại 3 thành một khối «Giấy tờ của hồ sơ» nếu khuôn cho phép, hai bảng dấu riêng.

**5. Địa điểm** — `loc_location` (`code` duy nhất, `active`, `quick_pick_order`, `zone_code`). Ô sửa `admin.manage`.
- Trỏ tới: `ord_transfer_leg.pickup_/dropoff_location_id`, `vc_trip_stop.location_id`, `vc_leg_template.default_dropoff_location_id`, `vc_transfer_request.meet_location_id`, `pty_party_role.location_id`, `dsp_assignment.location_id`.
- Luật: lô Xoá tự «Ngưng dùng» (`active = 0`) rồi chèn; khoá sửa khi đang ở đó. Vướng: chặng còn mở của đơn chưa xong; điểm dừng của chuyến PLANNED / RUNNING; mẫu chặng hiện hành; đề nghị chuyển khách PENDING; vai đang mở gắn địa điểm; phân công đang mở.
- Đã tự loại: mọi ô chọn lọc `active` (`LOCATION_ACTIVE` của orders; `web/order-form.ts`, `web/parties.ts`, `web/catalog.ts`).
- Phải lọc: `listLocations` (`GET /api/locations` hôm nay trả cả dòng đã ngưng cho mọi tài khoản), `findLocation`, lọc `?location=` của `GET /api/parties`.
- Lịch sử: `v_loc_location_label` KHÔNG sửa. Địa điểm đã xoá vẫn tính vào «khu vực còn địa điểm».

## C. Các gói

**Tên bảng và view:** `vc_vehicle_trash(vehicle_id)`, `vc_vehicle_document_trash(vehicle_document_id)`, `pty_person_document_trash(person_document_id)`, `pty_organization_document_trash(organization_document_id)`, `loc_location_trash(location_id)`; view `v_vc_vehicle_trash`, `v_vc_vehicle_document_trash`, `v_pty_person_document_trash`, `v_pty_organization_document_trash`, `v_loc_location_trash`.

**Migration:** MỘT tệp, số **0203** (nhánh `claude/project-audit-ai-standards-e6d98d` giữ `0202_tien_la_so_nguyen.sql`; đếm lại bằng `ls migrations` và các nhánh chưa gộp trước khi đặt). Gồm: năm bảng, năm chỉ mục, năm view; trigger của bảng thùng rác; trigger «đã nghỉ mới vào»; trigger khoá sửa bản ghi gốc; trigger chặn chèn dòng con: `vc_trip` (chèn và đổi `vehicle_id`), `vc_unavailability`, `vc_vehicle_document` (xe đã xoá; `previous_id` đã xoá), `pty_person_document.previous_id`, `pty_organization_document.previous_id`, `pty_party_role.location_id`, `dsp_assignment.location_id`. KHÔNG trigger trên `vc_*` đọc `v_loc_location_trash` và KHÔNG trên `ord_transfer_leg` (ADR-0247 Đ7).

**Gói NỀN (làm trước, một mình):** migration; `docs/data-dictionary.json` (cả `hangDuLieu`) rồi `npm run dict`; bài mới `src/migrations-thung-rac-van-hanh.test.ts`; `src/shared/`: `thung-rac-cau-hinh.ts` (mở rộng `LoaiCauHinhXoa`, dùng lại cổng `ctx.*CauHinh*`), `thung-rac-ho-so.ts` (mã vướng mới), `chi-dan-vuong-xoa.ts`, `quyen-xoa.ts` (hàm quyền xoá cho từng loại), `du-lieu-da-xoa-hien-thi.ts`, `contracts.ts`, `audit-actions.ts`, `lich-su-noi-bo.ts`, `lich-su-doi-tac.ts`; `src/index.ts` (nhánh mới ở bốn hàm rẽ loại, trỏ tới hàm có tên chốt trước); khung route đủ cổng quyền trả 503 «chưa dựng» ở các tệp route mới; khai `TEP_ROUTE_PHU`, `GUARDS` (`tests/audit/gom-route.mjs`), `STRICT` (`src/architecture.test.ts`), danh sách và số route; `public/thung-rac.html`, `web/thung-rac.ts` (khối mới). Gói nền để lại cuối tệp này một mục «Tên đã chốt» liệt kê tên hàm, đường dẫn route, mã vướng mà ba gói sau phải dùng đúng.

**Ba gói song song, chia theo MODULE:**
- **Gói 1 — Vận chuyển.** Tạo `src/modules/van-chuyen/{thung-rac-repo.ts, thung-rac-route.ts, dia-diem-vuong-repo.ts}`. Sửa `src/modules/van-chuyen/{index.ts, repository.ts, chuyen-repo.ts}`, `web/{xe.ts, xe-chi-tiet.ts, xe-sua.ts}`. Việc: xe, giấy tờ xe, phần vướng và cổng ghi của địa điểm trong vận chuyển.
- **Gói 2 — Hồ sơ.** Tạo `src/modules/parties/{giay-to-thung-rac-repo.ts, giay-to-thung-rac-route.ts}`. Sửa `src/modules/parties/{index.ts, repository.ts}`, `web/{parties.ts, giay-to-ui.ts, account.ts, tai-xe.ts}`, thêm ca ở `src/giay-to-khong-lo-so.test.ts`. Việc: giấy tờ người và tổ chức, ảnh (Đ6), vướng và cổng «vai gắn địa điểm».
- **Gói 3 — Địa điểm.** Tạo `src/modules/locations/{thung-rac-repo.ts, thung-rac-route.ts}` và một tệp vướng mới ở mỗi module `orders`, `dispatch`. Sửa `src/modules/locations/{index.ts, repository.ts}`, `web/locations.ts`.

**Gói GHÉP (sau cùng):** `scripts/audit-checks.mjs` (bất biến «một dòng mở» và dòng con cho năm bảng), kịch bản e2e mới, tài liệu (`docs/SYSTEM-DESIGN.md`, `docs/CHANGE-GUIDE.md`, `docs/KICH-BAN-CHROME.md`), bảng tham chiếu (`npm run tham-chieu`), mục nhật ký thay đổi.

## D. Hàng rào sẽ đỏ nếu quên

- Số và danh sách route: `src/route-access.test.ts`; `SO_ROUTE` ở `src/xem-nhu-vai-khong-lo-toan-quyen.test.ts`.
- Ba bảng xếp nhóm route ghi: `tests/audit/{thung-rac-route-ghi-ds.mjs, thung-rac-ho-so-ghi-ds.mjs, thung-rac-cau-hinh-ghi-ds.mjs}` (tệp thứ ba có `DA_GAN_CONG_CAU_HINH`, `LOAI_CONG_CAU_HINH`, `TRAN_MIEN_CAU_HINH`, `SAN_CAN_CONG_CAU_HINH`).
- Ba khung quét đường đọc (mọi GET mới phải được xếp): `tests/audit/{thung-rac-quet-khung.mjs, thung-rac-ho-so-khung.mjs, thung-rac-cau-hinh-khung.mjs}`.
- Route xoá: `src/route-write-guard.test.ts` (luật ROUTE_XOA, `TEP_ROUTE_PHU`).
- Kiến trúc và từ điển: `src/architecture.test.ts` (`STRICT`, K-A-1, tiền tố bảng / view, `VIEW_CHO_TRIGGER_VC`, từ điển khớp lược đồ, `DATA-DICTIONARY.md` khớp bản sinh); `src/hang-du-lieu.test.ts`.
- Lược đồ cũ: `src/migrations-thung-rac-ho-so.test.ts` (cột trỏ hồ sơ; `CAU_SUA_HO_SO_TAI_KHOAN` ghim số câu UPDATE trên `pty_*`); `src/migrations-dung-lai-muc.test.ts`.
- Bất biến: `scripts/audit-checks.mjs`; `src/audit-invariants.test.ts`.
- Giao diện: `src/shared/du-lieu-da-xoa-hien-thi.test.ts`, `src/thung-rac-giao-dien.test.ts`, `src/khong-con-chu-thung-rac.test.ts`, `src/bang-tham-chieu.test.ts` (nguồn `src/shared/bang-tham-chieu-viec.ts`, `bang-tham-chieu-khai-niem.ts`), `src/shared/chi-dan-vuong-xoa.test.ts`, `src/thung-rac-ho-so-cau-gac.test.ts`.
- Trần gói: `src/goi-trang-nhe.test.ts`, `TRAN_ORDERS`; gói Đơn hàng chỉ còn dư khoảng 100 byte và nhúng `permissions.ts`, `thung-rac.ts`, `muc-giao-dien.ts`: ĐỪNG thêm chữ vào ba tệp đó.
- e2e và Chrome: `tests/e2e/danh-sach.mjs` (`ALL`), `scripts/kiem-phan.mjs`, `docs/KICH-BAN-CHROME.md`.
- Không phải sửa `BANG_CI` (không có trang mới). Chưa kiểm `src/so-do-kien-truc.test.ts`.

## E. Chỗ chưa đọc mã

Thân các route nhận địa điểm ở `dispatch`, ở vai của `parties`, và các route chuyến (`them-diem`, `cap-nhat-diem`, `mau-chang`, đề nghị) đã kiểm `active` chưa; các GET khung bận xe; `web/phieu-xoa.ts`; các câu đọc và cửa ghi của `pty_organization_document`.
