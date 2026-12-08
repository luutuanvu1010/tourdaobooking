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

## F. Tên đã chốt (gói NỀN ghi 2026-12-08 — ba gói module dùng ĐÚNG tên, không đổi chữ ký)

Gói NỀN giữ các tệp dùng chung (`src/index.ts`, `src/shared/*`, `tests/audit/*`, các bài canh). Ba gói module chỉ điền THÂN trong tệp của module mình; cần đổi tệp dùng chung thì ghi ở báo cáo cho người điều phối.

### F1. Cơ sở dữ liệu — `migrations/0203_thung_rac_van_hanh.sql` (bài `src/migrations-thung-rac-van-hanh.test.ts`)

| Loại | Bảng dấu (cột khoá) | View (hai cột: khoá, `deleted_at`) | «Đã nghỉ» mới vào được |
|---|---|---|---|
| Xe | `vc_vehicle_trash(vehicle_id)` | `v_vc_vehicle_trash` | `status = 'retired'` |
| Giấy tờ xe | `vc_vehicle_document_trash(vehicle_document_id)` | `v_vc_vehicle_document_trash` | dòng ĐÃ HUỶ (`voided_at` có giá trị) |
| Giấy tờ của người | `pty_person_document_trash(person_document_id)` | `v_pty_person_document_trash` | dòng ĐÃ HUỶ, chưa ẩn danh (`erased_at` trống) |
| Giấy tờ của tổ chức | `pty_organization_document_trash(organization_document_id)` | `v_pty_organization_document_trash` | dòng ĐÃ HUỶ |
| Địa điểm | `loc_location_trash(location_id)` | `v_loc_location_trash` | `active = 0` |

- Cột chung như 0199: `id, <khoá>, deleted_at, deleted_by, reason, restored_at, restored_by, restore_reason, created_at, created_by, updated_at, updated_by`; chỉ mục `<bảng>_open_uq`.
- Lời báo của trigger: `da_xoa:` (router dịch 410), `thung_rac:` (dòng dấu), `chua_tat:` (chưa nghỉ), `da_an_danh:` (giấy tờ của người đã ẩn danh — mới).
- 34 trigger. Bảng `vc_*`: tên `vc_…`, thân chỉ đọc bảng `vc_` (đọc thẳng bảng dấu, không đọc view). Module khác: `xoa_gtn_…` (giấy tờ người), `xoa_gtt_…` (giấy tờ tổ chức), `xoa_dd_…` (địa điểm).
- **Lệch kế hoạch, cần người điều phối biết:** kế hoạch ghi «chỉ dòng không hiện hành vào được»; tệp chỉ nhận dòng ĐÃ HUỶ. Dòng chưa huỷ mà đã có dòng gia hạn KHÔNG vào được: route trả 409 `giay_to_da_gia_han`, người dùng xoá dòng gia hạn trước (mới → cũ thì dòng nào cũng xoá được). Lý do ở lời đầu migration, mục (2): ADR-0247 Đ3 viết «trở về như một dòng đã huỷ»; dòng chưa huỷ nằm trong dữ liệu đã xoá sẽ thành hiện hành trở lại khi dòng gia hạn của nó bị huỷ; lô gộp hồ sơ huỷ mọi dòng chưa huỷ của hồ sơ phụ. Muốn nhận cả dòng đã có dòng gia hạn thì phải thêm trigger chặn huỷ dòng gia hạn của nó và miễn cho lô gộp — chưa làm.
- Miễn có tên, đúng một: lô thực hiện phiếu xoá dữ liệu cá nhân được ẩn danh dòng giấy tờ của người đang ở dữ liệu đã xoá (`xoa_gtn_sua_pty_person_document`). Lô gộp hồ sơ không cần miễn.
- Giấy tờ của xe đã xoá và của hồ sơ đã xoá không nhận dấu riêng (`da_xoa:`); giấy tờ của xe đã xoá bị khoá sửa.
- Không trigger: bảng `vc_*` trỏ địa điểm, `ord_transfer_leg` (ADR-0247 Đ7).

### F2. Mã loại

- `LoaiCauHinhXoa` (`src/shared/thung-rac-cau-hinh.ts`), dùng cho `ctx.chanGhiCauHinhDaXoa`, `ctx.vuongXoaCauHinh`, `ctx.cauGacXoaCauHinh`, `ctx.maCauHinhDaXoa`: `"xe"`, `"giay_to_xe"`, `"giay_to_nguoi"`, `"giay_to_to_chuc"`, `"dia_diem"`. Mã truyền vào là mã của CHÍNH bản ghi (mã xe; mã dòng giấy tờ; mã địa điểm). Hằng `LOAI_XOA_VAN_HANH` kê năm mã.
- `LoaiDaXoa` (`src/shared/du-lieu-da-xoa-hien-thi.ts`, khối của trang «Dữ liệu đã xoá»): `"xe"` «Xe», `"giay_to_xe"` «Giấy tờ xe», `"giay_to_ho_so"` «Giấy tờ của hồ sơ» (người và tổ chức chung), `"dia_diem"` «Địa điểm». Mã phần tử: `tr-xe`, `tr-giay-to-xe`, `tr-giay-to-ho-so`, `tr-dia-diem`.

### F3. Quyền (`src/shared/quyen-xoa.ts`, đã có tên ở `GUARDS`)

- `quyenXoaXe(who)`, `quyenXoaGiayToXe(who)`: `data.trash` → `vehicle.manage`.
- `quyenXoaGiayToNguoi(who, tk)`, `quyenXoaGiayToToChuc(who, tk)`: `data.trash` → `party.document.write` → cấp bậc; `tk` nhận thẳng kết quả `ctx.partyAccount(id)`.
- `quyenXoaDiaDiem(who)`: `data.trash` → `admin.manage`.
- Câu «ngoài phạm vi»: `cauTuChoiXoa(ma, "xe" | "giay_to_ho_so" | "dia_diem")`. Giao diện ẩn / hiện nút «Xoá» bằng chính các hàm này (`.duoc`).

### F4. Mã «còn vướng» (`DAU_VUONG_XOA`, `CAU_VUONG_XOA` ở `src/shared/thung-rac-ho-so.ts`; đích ở `DICH_VUONG_XOA`)

| Mã | Module đếm và gác | Màn xử lý |
|---|---|---|
| `xe_chuyen_chua_xong` | van-chuyen | Điều phối xe |
| `xe_khung_ban` | van-chuyen | Lịch xe bận |
| `dd_chang_don` | orders | Đơn hàng |
| `dd_diem_dung`, `dd_mau_chang`, `dd_de_nghi_chuyen` | van-chuyen | Điều phối xe; Dịch vụ & giá; Đề nghị chuyển khách |
| `dd_vai_mo` | parties | Danh bạ |
| `dd_phan_cong` | dispatch | Đơn hàng |

Giấy tờ không có mã «còn vướng». Câu là chữ AI viết, chờ chủ chọn; module chủ được sửa câu cho khớp điều kiện đếm của mình. `dd_vai_mo` phải đếm mọi dòng vai CHƯA KẾT THÚC (ngày kết thúc trống hoặc ở tương lai), không chỉ dòng mở.

### F5. Mã và câu trạng thái (`src/shared/thung-rac-cau-hinh.ts`)

- 409 đua «chưa nghỉ»: mã `MA_CHUA_TAT`, câu `CAU_XE_CHUA_NGUNG_DUNG`, `CAU_DIA_DIEM_CHUA_NGUNG_DUNG`, `CAU_GIAY_TO_CHUA_HUY` (dịch bằng `laLoiChuaTat`).
- 409 `MA_GIAY_TO_DA_GIA_HAN` + `CAU_GIAY_TO_DA_GIA_HAN`; 409 `MA_GIAY_TO_DA_AN_DANH` + `CAU_GIAY_TO_DA_AN_DANH` (lỗi lô dịch bằng `laLoiGiayToDaAnDanh`).
- Khôi phục khi không còn dòng mở: 409 `khong_o_thung_rac` + `CAU_XE_KHONG_O_THUNG_RAC`, `CAU_GIAY_TO_KHONG_O_THUNG_RAC`, `CAU_DIA_DIEM_KHONG_O_THUNG_RAC`.
- Câu hậu quả hộp «Khôi phục»: `HAU_QUA_KHOI_PHUC_XE`, `_GIAY_TO_XE`, `_GIAY_TO_HO_SO`, `_DIA_DIEM` (`du-lieu-da-xoa-hien-thi.ts`).
- Khung chưa dựng: 503 `MA_CHUA_DUNG_XOA` + `CAU_CHUA_DUNG_XOA` — gói nào dựng xong thân thì bỏ khỏi tệp route của mình; gói GHÉP xoá hằng khi không còn ai dùng.

### F6. Nhật ký (`src/shared/audit-actions.ts`; đã xếp «ẩn» ở hai bảng lịch sử)

`vehicle_trashed` / `vehicle_restored`, `vehicle_document_trashed` / `vehicle_document_restored` (nhóm `vehicle`, đích mã xe); `party_document_trashed` / `party_document_restored`, `party_org_document_trashed` / `party_org_document_restored` (nhóm `party`, đích mã HỒ SƠ); `location_trashed` / `location_restored` (nhóm `location`, đích mã địa điểm). Chi tiết chỉ lý do (và tên loại giấy tờ); không số giấy tờ, không nơi cấp.

### F7. Route (cổng `office`; đã khai ở `TEP_ROUTE_PHU`, bài chụp mức truy cập, ba danh sách route ghi, ba khung quét đường đọc)

| Tệp | Hàm xuất | Đường dẫn | Trả về |
|---|---|---|---|
| `van-chuyen/thung-rac-route.ts` | `thungRacVanChuyenRoutes()` | `GET /api/van-chuyen/thung-rac` | `ThungRacVanChuyenResponse { xe, giayToXe }` |
| | | `POST /api/van-chuyen/xe/:id/xoa`, `…/khoi-phuc` | `{ ok: true }` |
| | | `POST /api/van-chuyen/xe/:id/giay-to/:did/xoa`, `…/khoi-phuc` | `{ ok: true }` |
| `parties/giay-to-thung-rac-route.ts` | `giayToThungRacRoutes()` | `GET /api/parties/documents/thung-rac` | `ThungRacGiayToHoSoResponse { giayTo }` |
| | | `POST /api/parties/:id/documents/:did/xoa`, `…/khoi-phuc` (người và tổ chức chung, loại theo kiểu hồ sơ) | `{ ok: true }` |
| `locations/thung-rac-route.ts` | `thungRacDiaDiemRoutes()` | `GET /api/locations/thung-rac` | `ThungRacDiaDiemResponse { diaDiem }` |
| | | `POST /api/locations/:id/xoa`, `…/khoi-phuc` | `{ ok: true }` |

Thân lệnh: `{ lyDo?: string }`. Khung đã có đủ cổng tới chỗ ghi «GÓI n ĐIỀN»; thứ tự mã đầy đủ ở lời đầu từng tệp route. Kiểu dòng của ba hợp đồng ở `src/shared/contracts.ts` (`XeTrongThungRacDto`, `GiayToXeTrongThungRacDto`, `GiayToHoSoTrongThungRacDto`, `DiaDiemTrongThungRacDto`). Trang «Dữ liệu đã xoá» đã gọi đúng ba đường đọc và bốn đường khôi phục.

### F8. Hàm repo — chữ ký (gốc lắp ráp đã nối; hàm «khung» đang ném `chua_dung:`)

`src/modules/van-chuyen/thung-rac-repo.ts` (đã khai STRICT):
- Đã dựng: `xeTrongThungRac(db, id)`, `maXeDaXoa(db)`, `giayToXeTrongThungRac(db, id)`, `maGiayToXeDaXoa(db)`, `laVaDongMoThungRacXe(e)`, `laVaDongMoThungRacGiayToXe(e)`.
- Khung: `cauNgungDungKhiXoaXe(db, { id, homNay, at, by })`, `cauChenThungRacXe(db, { id, at, by, lyDo })`, `cauKhoiPhucThungRacXe(db, { id, at, by, lyDo })`, `danhSachThungRacXe(db)`, `cauChenThungRacGiayToXe(db, { id, at, by, lyDo })`, `cauKhoiPhucThungRacGiayToXe(db, { id, at, by, lyDo })`, `danhSachThungRacGiayToXe(db)`, `demVuongXe(db, id, homNay, bayGio)`, `cauGacXe(db, id, homNay, bayGio)`, `demVuongDiaDiemVanChuyen(db, id, homNay, bayGio)`, `cauGacDiaDiemVanChuyen(db, id, homNay, bayGio)`.

`src/modules/parties/giay-to-thung-rac-repo.ts` (đã khai STRICT):
- Đã dựng: `giayToNguoiTrongThungRac(db, id)`, `maGiayToNguoiDaXoa(db)`, `giayToToChucTrongThungRac(db, id)`, `maGiayToToChucDaXoa(db)`, `laVaDongMoThungRacGiayToNguoi(e)`, `laVaDongMoThungRacGiayToToChuc(e)`.
- Khung: `cauChenThungRacGiayTo(db, loai, { id, at, by, lyDo })`, `cauKhoiPhucThungRacGiayTo(db, loai, { id, at, by, lyDo })` với `loai: "nguoi" | "to_chuc"`; `danhSachThungRacGiayToHoSo(db)`; `demVuongDiaDiemParties(db, id, homNay, bayGio)`, `cauGacDiaDiemParties(db, id, homNay, bayGio)`.

`src/modules/locations/thung-rac-repo.ts` (đã khai STRICT):
- Đã dựng: `diaDiemTrongThungRac(db, id)`, `maDiaDiemDaXoa(db)`, `laVaDongMoThungRacDiaDiem(e)`.
- Khung: `cauNgungDungKhiXoaDiaDiem(db, { id, at, by })`, `cauChenThungRacDiaDiem(db, { id, at, by, lyDo })`, `cauKhoiPhucThungRacDiaDiem(db, { id, at, by, lyDo })`, `danhSachThungRacDiaDiem(db)`.

`src/modules/orders/dia-diem-vuong-repo.ts`, `src/modules/dispatch/dia-diem-vuong-repo.ts` (khung, CHƯA khai ở bài kiến trúc vì chưa có câu SQL): `demVuongDiaDiemOrders` / `cauGacDiaDiemOrders`, `demVuongDiaDiemDispatch` / `cauGacDiaDiemDispatch`, cùng chữ ký `(db, id, homNay, bayGio)`.

Hàm đếm trả `Partial<Record<MaVuongXoa, number>>`; hàm gác trả `D1PreparedStatement[]`; câu đếm và câu gác dựng từ CÙNG hằng (`cauDemVuongMau`, `gacTuDem`). `src/index.ts`: xe gọi `demVuongXe` / `cauGacXe`; ba loại giấy tờ trả danh sách rỗng; địa điểm ghép bốn module. Tập mã đã xoá cho module không có cạnh: `ctx.maCauHinhDaXoa("<loại>")`.

### F9. Việc để lại cho từng gói

**Gói 1 — Vận chuyển.** Điền thân `van-chuyen/thung-rac-repo.ts` và `thung-rac-route.ts` (không cần tạo `dia-diem-vuong-repo.ts`: phần vướng địa điểm của vận chuyển đã có chỗ trong `thung-rac-repo.ts`). Lọc đọc, 410 khi mở xe đã xoá, nút «Xoá» ở ba màn xe như mục B. Cổng ghi `ctx.chanGhiCauHinhDaXoa`: `"xe"` cho sửa xe, thêm / gia hạn / sửa sai giấy tờ, khung bận, tạo và sửa chuyến có `vehicleId`; `"giay_to_xe"` cho gia hạn, sửa sai; `"dia_diem"` cho thêm điểm, cập nhật điểm, mẫu chặng, đề nghị chuyển khách.

**Gói 2 — Hồ sơ.** Điền thân `parties/giay-to-thung-rac-repo.ts` và `giay-to-thung-rac-route.ts`. Giấy tờ tổ chức chưa có câu huỷ dòng và chưa có đường đọc nào: thêm câu huỷ thì sửa số đếm `CAU_SUA_HO_SO_TAI_KHOAN` ở `src/migrations-thung-rac-ho-so.test.ts`. Lọc đọc giấy tờ, ảnh (Đ6), cổng `"giay_to_nguoi"` cho gia hạn, sửa sai, xem đủ số, tệp; cổng `"dia_diem"` cho thêm vai gắn địa điểm; lọc `?location=`. Dòng đã xoá vẫn có thể bị lô ẩn danh xử lý sau đó (đã miễn ở trigger).

**Gói 3 — Địa điểm.** Điền thân `locations/thung-rac-repo.ts`, `thung-rac-route.ts`, hai tệp `dia-diem-vuong-repo.ts` của orders và dispatch (thêm câu `defineSql` thì khai tệp ở `NUA_NGHIEM` / `STRICT` của `src/architecture.test.ts`). Cổng `"dia_diem"` cho sửa địa điểm và các route của orders, dispatch nhận mã địa điểm. `GET /api/locations` lọc bằng `maDiaDiemDaXoa`.

**Bài sẽ đỏ đúng lúc gói dựng thân thật (chủ ý):**
- `src/giay-to-khong-lo-so.test.ts`: năm ca «(khung)» ghim 503 — gói 1 (hai ca giấy tờ xe), gói 2 (ba ca giấy tờ của hồ sơ) thay bằng ca thật.
- Ba khung quét đường đọc: ba dòng «KHUNG của ADR-0247» ở `KHONG_DOC_DON`, `KHONG_DOC_HO_SO`, `KHONG_DOC_CAU_HINH` — route trả 200 thì bài báo «thừa» hoặc «sai», gói xếp lại.
- `tests/audit/thung-rac-cau-hinh-ghi-ds.mjs`: route nào gắn `chanGhiCauHinhDaXoa` thì chuyển dòng từ `KHONG_CHAM_CAU_HINH` sang `DA_GAN_CONG_CAU_HINH` (kèm tập loại).
- `src/thung-rac-ho-so-cau-gac.test.ts`: cặp câu đếm / câu gác mới.
- `src/thung-rac-van-hanh-khung.test.ts` (bài mới của gói NỀN, chạy route thật): các dòng `KHUNG(…)` ghim 503 `chua_dung` — gói thay bằng kết quả thật; các dòng cổng quyền (403, 404, 409 đã xoá, 410 hồ sơ đã xoá) giữ nguyên.

**Hai bẫy gói NỀN đã vấp, gói sau tránh:** thêm hàm xuất ở `src/modules/parties/index.ts` thì sửa danh sách ghim ở `src/modules/parties/tai-xe-dieu-phoi.test.ts` (bài TC-3); sửa `public/*.html` hoặc nút ở `web/` thì chạy `node scripts/sinh-so-do-trang.mjs` (bài `src/shared/tro-ly.test.ts` so tệp sinh).

**Gói GHÉP, thêm ngoài mục C:**
- `MANG_MA_CAU_HINH` chưa phủ đường dẫn mang mã xe, giấy tờ, địa điểm, nên bài quét ghi CHƯA ép route cũ phải gắn cổng của năm loại mới. Tám lệnh Xoá / Khôi phục mới đang xếp «không chạm» vì trần «miễn» của bài chỉ được giảm. Người điều phối quyết: mở rộng `MANG_MA_CAU_HINH` (khi đó tám lệnh phải sang «miễn», tức nâng trần 25 → 33 — là nới hàng rào, cần chủ duyệt), hoặc giữ như hiện nay và soát tay danh sách route cần cổng ở trên.
- Bảng tham chiếu: nhãn bốn khối, câu của F4, F5, nhãn nhật ký F6, câu «ngoài phạm vi» F3; sửa đoạn dẫn của trang «Dữ liệu đã xoá» (đang chỉ kể đơn, hồ sơ, tài khoản, dịch vụ, bảng hoa hồng).
- Bỏ `MA_CHUA_DUNG_XOA`, `CAU_CHUA_DUNG_XOA` khi không còn khung nào.

## G. Quyết định của người điều phối sau gói NỀN (2026-12-08)

1. **Giấy tờ chỉ vào «Dữ liệu đã xoá» khi dòng đã huỷ** (gói NỀN lệch kế hoạch, mục B ghi «không còn hiện hành»): nhận. ADR-0247 Đ4 đã thêm câu «dòng cũ đã được gia hạn thì xoá dòng mới hơn trước».
2. **Hàng rào cửa ghi:** KHÔNG mở rộng `MANG_MA_CAU_HINH`, KHÔNG nâng trần «miễn». Thay vào đó thêm một luật RIÊNG, chỉ siết: `MANG_MA_VAN_HANH` và `LENH_XOA_VAN_HANH` ở `tests/audit/thung-rac-cau-hinh-ghi-ds.mjs`, bài «ADR-0247: route ghi mang mã xe, giấy tờ, địa điểm…» ở `src/thung-rac-cau-hinh-ghi.test.ts`. Bài này ĐANG ĐỎ có chủ ý và kể đúng 11 route phải gắn cổng `ctx.chanGhiCauHinhDaXoa` rồi chuyển dòng từ `KHONG_CHAM_CAU_HINH` sang `DA_GAN_CONG_CAU_HINH`:
   - Gói 1: `PUT /api/van-chuyen/xe/:id`; `POST /api/van-chuyen/xe/:id/ban`; `POST …/ban/:bid/rut`; `POST …/giay-to`; `POST …/giay-to/:did/gia-han`; `POST …/giay-to/:did/sua-sai`.
   - Gói 2: `POST /api/parties/:id/documents/:did/correct`, `…/renew`, `…/reveal`, `…/tep`.
   - Gói 3: `PUT /api/locations/:id`.
   Route nhận mã xe / địa điểm trong THÂN (tạo, sửa chuyến; thêm điểm; mẫu chặng; đề nghị chuyển khách; vai gắn địa điểm; phân công; chặng của đơn) máy không thấy: mỗi gói tự gắn cổng theo F9 và ghi rõ trong báo cáo route nào đã gắn.
3. **Tệp dùng chung khi ba gói chạy song song** (`tests/audit/*-ds.mjs`, `tests/audit/*-khung.mjs`, `src/architecture.test.ts`, `src/giay-to-khong-lo-so.test.ts`, `src/thung-rac-van-hanh-khung.test.ts`, `src/thung-rac-ho-so-cau-gac.test.ts`, `src/route-access.test.ts`, tệp này): chỉ sửa ĐÚNG dòng của gói mình bằng thao tác thay chuỗi nhỏ; không ghi đè cả tệp; không định dạng lại.

## H. Kết quả chấm giao diện và rà kịch bản cũ (2026-12-08, tối)

Người chấm giao diện (`nguoi-danh-gia-giao-dien`, chỉ đọc) chấm năm màn ở khổ 390 và 1280 trên lần lưu `7e211db3d`. Không có phát hiện «Chặn việc»; một phát hiện Nặng, còn lại Nhỏ.

1. **Nặng, đã sửa:** nút «Xoá» giấy tờ ở mục «Giấy tờ» của Danh bạ là nút đỏ đặc (`vc-btn vc-btn-danger`), nổi hơn nút việc chính và khác dáng «Xoá» hồ sơ ngay bên dưới. Đổi sang `.nut[data-cap="nguy-hiem"]` (viền đỏ, như mọi nút «Xoá» khác của ADR-0247); luật cỡ của hàng nút `.vc-dt-actions` nhận thêm `.nut` để nút cùng cỡ với «Sửa sai», «Gia hạn». Ảnh sau sửa: `5a-danh-ba-giay-to-1280.png`, `5b-danh-ba-giay-to-390.png` (trên máy).
2. **Nhỏ, không sửa ở đợt này (ghi lại, không chặn):**
   - Sửa xe khổ rộng: «Ngừng dùng xe» và «Xoá» cùng dáng viền đỏ, đứng liền nhau.
   - Sửa xe khổ hẹp: câu «Xe không bị xoá — giấy tờ và lịch sử vẫn giữ.» của khối «Ngừng dùng xe» nay dễ bị hiểu là xe không xoá được. Đổi câu là việc chữ, chờ chủ.
   - Hộp «còn vướng» ở khổ 390: điều vướng thứ hai nằm dưới mép hộp; thân hộp cuộn được (`.sheet-body` có `overflow-y: auto`) nhưng không có dấu hiệu cuộn. Đặc điểm của hộp trượt dùng chung, có từ trước.
   - Tiêu đề hộp: biển số bị ngắt dòng ở dấu gạch («79A-» / «852.01»). Có từ trước ở mọi hộp mang biển số.
   - Địa điểm khổ rộng: mỗi dòng một nút «Xoá», thành một cột chín nút.
   - «Dữ liệu đã xoá»: bốn khối mới nằm sau các khối rỗng; dòng địa điểm in `<tên> · <mã>` (chữ đang `cho-chon`).
   - Máy đo: T9 (mã địa điểm in dưới tên ở màn Địa điểm) và T6 (số hình nút) không đạt; T9 và T6 ở `/xe` có từ trước.
3. **Người chấm chưa kiểm được:** câu «còn vướng» của giấy tờ xe và giấy tờ hồ sơ (không dựng được ca vướng); khối «Giấy tờ xe» có dòng ở «Dữ liệu đã xoá»; «Khôi phục» giấy tờ hồ sơ và địa điểm chưa bấm ở lượt chấm (kịch bản `nut-xoa-van-hanh-smoke.mjs` và bộ thử đầu-cuối có bấm); iPhone thật.
4. **Kịch bản Chrome cũ:** `giay-to-nguoi-smoke.mjs` có bản chép 08/12 (7/7 xanh, chạy lại sau khi sửa điểm 1 vẫn 7/7); `xe-smoke.mjs` đỏ bốn bước 2, 3, 8b, 9 — đối chứng trên bản chính `e650d7d32` đỏ đúng bốn bước đó, không do nhánh. Căn cứ: `docs/evidence/2026-12-08-nut-xoa-van-hanh/kich-ban/README-kich-ban.md`.
