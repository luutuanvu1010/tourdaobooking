# Kế hoạch thi công: phủ nốt nút «Xoá», BẢN MỘT (ADR-0267 Đ7)

- **Ngày:** 2026-12-11. **Quyết định:** `docs/adr/ADR-0267-phu-not-nut-xoa-cho-bay-loai-con-thieu.md` (đã duyệt; tiêu chí nghiệm thu 1, 2, 5, 6, 7, 8 thuộc bản này). **Xây trên lỗ đang hở: HC-5.19** (chủ cho phép, `docs/quyen-hoan.json` khoá `xay_tren_cho_phep_adr_0267`).
- **Phạm vi:** chuyến xe; điểm đến; khu vực địa điểm; nhóm dịch vụ; đặc điểm dịch vụ (kèm giá trị của đặc điểm, xem E-3). Bản hai (liên hệ, quan hệ, tài khoản nhận tiền, góp ý) KHÔNG làm ở đây.
- **Khuôn chép:** kế hoạch `docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md` mục A (khuôn), D (hàng rào sẽ đỏ), F (cách chốt tên), G-2 (luật riêng cho cửa ghi); migration `0203_thung_rac_van_hanh.sql`, `0199_thung_rac_cau_hinh.sql`. Không chép lại ở đây.
- **Nguồn:** người lập kế hoạch đọc mã ở nhánh này ngày 11/12. Chỗ ghi «chưa kiểm» là chưa đọc mã; người thi công đọc rồi quyết theo khuôn cũ, chỉ siết.
- **Luật chung:** không xoá cứng; không sửa migration cũ; không thêm, không đổi giá trị ô quyền; chữ giao diện tra `docs/BANG-THAM-CHIEU.md`, chưa có thì khai `cho-chon`; không `innerHTML`; module chỉ ghi bảng của mình.

## A. Hiện trạng đọc từ mã

**A1. Chuyến xe** (module nghiêm `van-chuyen`).
- Bảng gốc `vc_trip` (`migrations/0042_chuyen_xe.sql:18`). Trạng thái `status`: `PLANNED`, `RUNNING`, **`ENDED`** (hoàn tất), **`ENDED_INTERRUPTED`** (kết thúc gián đoạn), **`CANCELLED`** (huỷ; bắt buộc `cancel_reason_code`). «Đã nghỉ» = ba trạng thái sau.
- Ô quyền thật: mọi lệnh điều phối, kể cả huỷ, hỏi `trip.dispatch` (`src/modules/van-chuyen/index.ts:1382` tạo, `:1474` sửa, `:1758` huỷ). `trip.dispatch` = Bán hàng, Quản trị, Quản trị hệ thống (`src/shared/permissions.ts:415`). `trip.override` (`:416`, chỉ Quản trị trở lên) chỉ là ô phá lệ và duyệt đề nghị, KHÔNG phải ô sửa chuyến. Xem chuyến: `trip.view`.
- Bảng trỏ tới chuyến: `vc_trip_driver`, `vc_trip_stop`, `vc_trip_allocation`, `vc_trip_event` (cả `related_trip_id`), `vc_trip_departure_check`, `vc_trip_manifest` (đều 0042); `vc_trip_cost_line` (0073); `vc_refuse_deadline` (0092); `vc_transfer_request.from_trip_id` / `to_trip_id` (0093, trạng thái chờ là `PENDING`); `vc_trip_departure_waiver` (0147). `bil_debt_line.trip_id` là cột dự trữ, luôn trống (`migrations/0045_billing_so_cong_no.sql:125`).
- **Tiền xe:** chỉ có `vc_trip_cost_line` (chỉ-thêm; loại `SNAPSHOT`, `AGREED`, `ADJUSTMENT`, `REVERSAL`) và khoá tháng qua view `v_ky_closed_period`. **Trong mã KHÔNG có bảng hay trạng thái «quyết toán» cho tiền xe.** Lô huỷ chuyến tự đảo mọi dòng chi phí còn hiệu lực (`index.ts:1765`). Xem E-0.
- Nơi đọc chuyến (phải lọc): `tripsByDate`, `tripsTouching`, `tripsEndedBetween`, `tripCountByDate`, `tripsByIds` (`chuyen-repo.ts:99–108, 278`); `GET /api/van-chuyen/lich`, `…/chuyen/:id`, `…/cuoc-cua-toi*`, `…/xe-cua-don/:orderId`, `…/chi-phi` (bảng kê), `…/chuyen/:id/chi-phi`, `…/de-nghi*`. `chuyen-repo.ts` có 66 câu chạm `vc_trip`: **chưa kiểm từng câu**; câu tính xe bận, giờ lái chỉ quan tâm chuyến chưa xong nên không đổi.
- Màn: `web/dieu-phoi.ts`, `web/chuyen.ts`, `web/chuyen-sua.ts`, `web/xe-dang-chay.ts`, `web/chi-phi-chuyen.ts`, `web/bang-ke-xe.ts`, `web/cuoc.ts`, `web/cuoc-chuyen.ts`.
- Chưa kiểm: suất khách của chuyến `ENDED` có còn dòng mở (`valid_to_at` trống) hay không.

**A2. Điểm đến** (`locations`).
- Bảng gốc `loc_destination` (`migrations/0222_diem_den.sql:9`), khoá `code`; nghỉ = `active = 0`; dòng `is_default = 1` luôn bật (trigger `loc_destination_mac_dinh_luon_bat`). View `v_loc_destination` (không lọc).
- **Ô quyền thật: `settings.ops`** ở cả ba cửa quản (`src/modules/locations/index.ts:168, 174, 192`; cổng `admin`). `settings.ops` = `chiToanQuyen()` (`permissions.ts:328`): **chỉ Quản trị hệ thống. Quản trị (ADMIN) hôm nay KHÔNG sửa được điểm đến**, nên theo Đ2 cũng không xoá được, kể cả khi có «Quyền xoá». Khớp câu «Hệ quả» của ADR.
- Trỏ tới: `ctl_group.destination_code`, `loc_location.destination_code` (0222); `orders.destination_code` (khoá khi rời nháp), `vc_trip.destination_code` (0223, không đổi được); `ord_pickup_slot_policy.destination_code` (0230), `prc_transfer_fee_start.destination_code` (0231). Bốn cặp trigger `*_destination_co_that` đọc `v_loc_destination`; điểm đến đang TẮT vẫn gán được cho nhóm và địa điểm.
- Ô chọn và màn: `GET /api/diem-den` (cổng `staff`) cho `web/diem-den-tai.ts`, `web/don-diem-den.ts`; màn quản `web/diem-den.ts` (`GET /api/diem-den/quan`); nhóm dịch vụ và địa điểm chọn điểm đến ở `web/catalog.ts`, `web/locations.ts`.

**A3. Khu vực địa điểm** (`locations`).
- Bảng gốc `loc_zone` (`migrations/0164_vung_don.sql:7`), khoá `code`; nghỉ = `active = 0`; dòng `NGOAI_VUNG` luôn bật. View `v_loc_zone_label`, `v_loc_location_zone`.
- Ô quyền thật: `admin.manage` (`locations/index.ts:225, 242`; cổng `admin`) = Quản trị, Quản trị hệ thống.
- Trỏ tới: `loc_location.zone_code` (khoá ngoại); `order_item.fee_zone_code` (bản chụp chữ, không khoá). Trigger `loc_zone_con_dia_diem` đã chặn ngưng khi còn BẤT KỲ địa điểm nào mang khu vực, kể cả địa điểm đã xoá (ADR-0247 đã ghi). Route trả 409 `zone_in_use` (`index.ts:250`).
- Màn: `web/locations.ts` (danh sách khu vực, ô chọn khu vực của địa điểm). Chưa kiểm: bảng phí đón của `pricing` có giữ mã khu vực dưới tên cột khác không.

**A4. Nhóm dịch vụ** (`catalog`, LEGACY; SQL nhóm chỉ ở `catalog/nhom-repo.ts`).
- Bảng gốc `ctl_group` (`migrations/0055_nhom_dich_vu.sql:10`), khoá `code`; nghỉ = `active = 0`. «Chưa phân loại» không phải một dòng.
- Ô quyền thật: `admin.manage` (`src/modules/catalog/index.ts:395, 404, 437`; cổng `admin`).
- Trỏ tới: `ctl_service_group` (lịch sử gán; dòng `seq` lớn nhất là hiện hành), `ctl_attribute_assignment.group_code`, `ctl_sales_pause`, `ctl_group_ticket_source`, `ctl_seasonal_price`, `ctl_price_policy` (bắt buộc có nhóm); của `pricing`: `prc_commission_rule` (0090, 0097), `prc_supply_term`, `prc_sales_block` (phạm vi GROUP, hoặc ATTRIBUTE kèm nhóm). Tắt nhóm hôm nay bị chặn khi nhóm còn dịch vụ, **đếm cả dịch vụ đã xoá** (`demDichVuGacTatNhom`, `nhom-repo.ts:146`; 409 `group_not_empty`).
- Màn và ô chọn: `web/catalog.ts`, `web/so-dai-ly-ui.ts`, `web/dac-diem-dich-vu.ts`, `web/luat-ban.ts`; ô chọn nhóm khi xếp dịch vụ, lập mức hoa hồng, luật bán, giá mùa vụ, chính sách giá.

**A5. Đặc điểm dịch vụ** (`catalog`).
- **Ba bảng** (`migrations/0128_dac_diem_dich_vu.sql`): `ctl_attribute` (đặc điểm; nghỉ = `active = 0`), `ctl_attribute_value` (giá trị của đặc điểm; nghỉ = `active = 0`), `ctl_attribute_assignment` (gán giá trị cho MỘT dịch vụ hoặc MỘT nhóm; có `valid_from_at` / `valid_to_at`, chỉ đóng được). View `v_ctl_service_attribute`, `v_ctl_attribute_value`.
- Ô quyền thật: định nghĩa đặc điểm, giá trị, gán theo nhóm hỏi `admin.manage` VÀ không giữ quyền Đối tác (`src/modules/catalog/dac-diem-route.ts:134, 168, 191, 226, 260`). Gán cho một dịch vụ là ô khác (`catalog.attribute.assign`, `:283`), không thuộc việc này.
- **Luật bán** trỏ thẳng: `prc_sales_block.attribute_code`, `value_code` khi `scope = 'ATTRIBUTE'` (`migrations/0129_luat_ban.sql:15–16`); hiệu lực theo `valid_to_date`. **Chính sách giá KHÔNG trỏ đặc điểm**: `ctl_price_policy` chỉ trỏ nhóm (`0236:14`). Đã có trigger `ctl_attribute_off_in_use`, `ctl_attribute_value_off_in_use`: còn dòng gán mở thì không tắt được.
- Màn: `web/dac-diem-dich-vu.ts`, `web/catalog.ts`, `web/luat-ban.ts`, `web/shell.ts` (số đếm chưa khai).

## B. Thiết kế từng loại

Cột của bảng dấu, chỉ mục `<bảng>_open_uq`, view hai cột, bốn nhóm trigger, thứ tự mã của lệnh Xoá và Khôi phục: đúng khuôn mục A của kế hoạch 08/12. Tất cả xoá MỘT BƯỚC (Đ3), riêng chuyến xe không tự huỷ. Khôi phục: `data.restore`, lý do bắt buộc, không tự bật lại.

| Loại | Bảng dấu (cột khoá) | View | «Đã nghỉ» mới vào được (`*_trash_chua_tat`) | Mã loại (`LoaiCauHinhXoa`) |
|---|---|---|---|---|
| Chuyến xe | `vc_trip_trash(trip_id)` | `v_vc_trip_trash` | `status IN ('CANCELLED','ENDED','ENDED_INTERRUPTED')` | `chuyen_xe` |
| Điểm đến | `loc_destination_trash(destination_code)` | `v_loc_destination_trash` | `active = 0` (mặc định không bao giờ vào được) | `diem_den` |
| Khu vực | `loc_zone_trash(zone_code)` | `v_loc_zone_trash` | `active = 0` | `khu_vuc` |
| Nhóm dịch vụ | `ctl_group_trash(group_code)` | `v_ctl_group_trash` | `active = 0` | `nhom_dich_vu` |
| Đặc điểm | `ctl_attribute_trash(attribute_code)` | `v_ctl_attribute_trash` | `active = 0` | `dac_diem` |
| Giá trị đặc điểm (E-3) | `ctl_attribute_value_trash(value_code)` | `v_ctl_attribute_value_trash` | `active = 0` | `gia_tri_dac_diem` |

**B1. Chuyến xe.**
- Quyền: `quyenXoaChuyenXe(who)` = `data.trash` → `trip.dispatch`. Câu ngoài phạm vi khoá `chuyen_xe`.
- Thứ tự 409: `DA_XOA` → chuyến chưa huỷ / chưa kết thúc (`MA_CHUA_TAT`; **không tự huỷ**) → còn vướng: (a) còn suất khách mở chưa xong (`kind = 'PASSENGER'`, `valid_to_at` trống, `status IN ('WAITING','BOARDED')`); (b) tiền xe, theo câu trả lời E-0, khuyến nghị: còn BẤT KỲ dòng `vc_trip_cost_line` nào; (c) siết thêm: còn đề nghị chuyển khách `PENDING` trỏ chuyến (đi hoặc đến).
- Trigger (tên `vc_…`, thân CHỈ đọc bảng `vc_`, đọc thẳng `vc_trip_trash`): khoá mọi `UPDATE vc_trip` khi có dòng dấu mở; chặn chèn `vc_trip_cost_line`, `vc_trip_event`, `vc_trip_allocation`, `vc_trip_driver`, `vc_trip_stop`, `vc_transfer_request`, `vc_trip_departure_waiver` trỏ chuyến đã xoá (báo `da_xoa:`). Sự kiện «xoá chuyến» KHÔNG ghi vào `vc_trip_event`, chỉ ghi `audit_log`.
- Route (thêm vào `van-chuyen/thung-rac-route.ts`, cổng `office`): `POST /api/van-chuyen/chuyen/:id/xoa`, `…/khoi-phuc`; `GET /api/van-chuyen/thung-rac` trả thêm `chuyen`. Lô Xoá: câu gác (cùng hằng với câu đếm) → chèn dấu → nhật ký. Chuyến dùng `version` + `last_cmd_id`: lô Xoá KHÔNG sửa `vc_trip` nên không cần dấu lệnh; đua với lệnh khác do trigger khoá sửa và `*_trash_chua_tat` chặn.
- Cửa ghi 410 (`ctx.chanGhiCauHinhDaXoa("chuyen_xe", id)`): mọi `POST|PUT /api/van-chuyen/chuyen/:id*` (gồm bốn cửa chi phí) và các `…/cuoc-cua-toi/:id/*`. Đọc: `GET …/chuyen/:id` trả 410, riêng người có `data.restore` mở được (khuôn xe đã xoá); các danh sách ở A1 lọc bằng `maChuyenDaXoa()`.
- Nhật ký: `trip_trashed`, `trip_restored` (nhóm chuyến, `order_id` NULL, chi tiết = mã chuyến + ngày chạy + lý do).

**B2. Điểm đến.**
- Quyền: `quyenXoaDiemDen(who)` = `data.trash` → `settings.ops`. Hệ quả: hôm nay chỉ Quản trị hệ thống xoá được.
- 409: `DA_XOA` → là điểm đến mặc định (dùng lại mã `destination_default` và câu đang có) → còn vướng: nhóm dịch vụ chưa xoá mang điểm đến (catalog đếm); địa điểm chưa xoá mang điểm đến (locations); đơn chưa xong, không ở dữ liệu đã xoá, mang điểm đến (orders đếm); siết thêm: chuyến `PLANNED` / `RUNNING` mang điểm đến (van-chuyen đếm). Lô tự tắt (`active = 0`) rồi chèn dấu.
- Trigger: khoá sửa `loc_destination` khi ở dữ liệu đã xoá; chặn gán điểm đến đã xoá cho `loc_location` (cùng module) và cho `ctl_group` (trigger của catalog đọc `v_loc_destination_trash`; cạnh catalog → locations tầng SQL đã có từ 0222). KHÔNG sửa `v_loc_destination` (lịch sử giữ tên, Đ4). `orders` và `vc_trip`: **dựa vào máy chủ** (lệnh lập đơn, tạo chuyến đã từ chối điểm đến tắt; trigger `vc_*` không được đọc view của locations).
- Route (`locations/thung-rac-route.ts`): `POST /api/diem-den/:ma/xoa`, `…/khoi-phuc`; `GET /api/locations/thung-rac` trả thêm `diemDen`, `khuVuc`. Cửa ghi 410: `PUT /api/diem-den/:ma`. Lọc: `danhSachDiemDenRows` cho cả `GET /api/diem-den` và `…/quan`.
- Nhật ký: `destination_trashed`, `destination_restored`. Dòng riêng theo điểm đến ở `ord_pickup_slot_policy`, `prc_transfer_fee_start`: không chặn, để nguyên (bảng có hiệu lực, ngoài phạm vi ADR); chưa kiểm màn cài đặt có còn hiện dòng của điểm đến đã xoá không, có thì lọc.

**B3. Khu vực địa điểm.**
- Quyền: `quyenXoaKhuVuc(who)` = `data.trash` → `admin.manage`.
- 409: `DA_XOA` → là «Ngoài khu vực» (dùng lại `zone_required`) → còn vướng: còn địa điểm mang khu vực. **Siết so với ADR:** đếm cả địa điểm đã xoá, vì trigger `loc_zone_con_dia_diem` đang chặn ngưng như vậy; câu vướng nói rõ «trong đó n địa điểm đã xoá» (khuôn `cauTrongDoDichVuDaXoa`). Lô tự ngưng rồi chèn dấu.
- Trigger: khoá sửa `loc_zone` khi ở dữ liệu đã xoá. Gán khu vực đã xoá cho địa điểm đã bị `loc_location_zone_dang_bat_*` chặn (khu vực đã ngưng), không cần trigger mới. View nhãn không sửa.
- Route: `POST /api/location-zones/:code/xoa`, `…/khoi-phuc`. Cửa ghi 410: `PUT /api/location-zones/:code`. Lọc danh sách khu vực ở `vung-repo.ts`.
- Nhật ký: `location_zone_trashed`, `location_zone_restored`.

**B4. Nhóm dịch vụ.**
- Quyền: `quyenXoaNhomDichVu(who)` = `data.trash` → `admin.manage`.
- 409 còn vướng: còn dịch vụ thuộc nhóm (**siết:** đếm cả dịch vụ đã xoá, đúng luật tắt nhóm hôm nay); còn dòng gán đặc điểm theo nhóm đang mở; còn chính sách giá, giá mùa vụ, ngừng bán theo ngày của nhóm chưa hết hạn (catalog đếm); còn mức hoa hồng, điều khoản cung ứng, luật bán theo nhóm chưa kết thúc (pricing đếm, ghép ở `src/index.ts` như `dich_vu`). Lô tự tắt rồi chèn dấu.
- Trigger: khoá sửa `ctl_group` khi ở dữ liệu đã xoá; `ctl_service_group`, `ctl_attribute_assignment` đã chặn gán vào nhóm tắt. Chèn dòng mới trỏ nhóm đã xoá ở `ctl_sales_pause`, `ctl_seasonal_price`, `ctl_price_policy`, `ctl_group_ticket_source`: thêm trigger catalog; ba bảng `prc_*`: trigger pricing đọc `v_ctl_group_trash` (cạnh pricing → catalog đã khai).
- Route (`catalog/thung-rac-route.ts`): `POST /api/catalog/groups/:code/xoa`, `…/khoi-phuc`; `GET /api/catalog/thung-rac` trả thêm `nhom`, `dacDiem`. Cửa ghi 410: `PATCH /api/catalog/groups/:code`, `PUT /api/catalog/groups/:code/dac-diem/:attr`, và `PUT /api/catalog/group-assignments` khi thân mang mã nhóm đã xoá. Lọc: danh sách nhóm và mọi ô chọn nhóm (`nhomChoForm`); lịch sử nhóm của dịch vụ vẫn hiện tên.
- SQL mới CHỈ ở `nhom-repo.ts` hoặc tệp nửa nghiêm mới `catalog/nhom-thung-rac-repo.ts` (khai `NUA_NGHIEM`), mọi câu qua `defineSql`.
- Nhật ký: `catalog_group_trashed`, `catalog_group_restored`.

**B5. Đặc điểm dịch vụ (và giá trị).**
- Quyền: `quyenXoaDacDiem(who)` = `data.trash` → `admin.manage` và không `holdsPartner` (đúng cửa định nghĩa hôm nay). Giá trị dùng cùng hàm.
- 409 còn vướng: còn dòng gán mở mang đặc điểm / giá trị (dịch vụ hoặc nhóm); còn luật bán chưa kết thúc trỏ đặc điểm / giá trị (`valid_to_date` trống hoặc từ hôm nay trở đi; pricing đếm). Vế «chính sách giá» của ADR không áp được cho đặc điểm (A5), đã chuyển sang nhóm (B4). Xoá đặc điểm còn giá trị chưa xoá: lô tự tắt cả các giá trị của nó, KHÔNG chèn dấu cho từng giá trị (giá trị ẩn theo đặc điểm cha khi đọc).
- Trigger: khoá sửa `ctl_attribute`, `ctl_attribute_value` khi ở dữ liệu đã xoá; chặn thêm giá trị vào đặc điểm đã xoá. `prc_sales_block_value_ok` đã chặn luật mới trỏ đặc điểm / giá trị tắt.
- Route: `POST /api/catalog/dac-diem/:code/xoa`, `…/khoi-phuc`; `POST /api/catalog/dac-diem/gia-tri/:code/xoa`, `…/khoi-phuc`. Cửa ghi 410: hai `PATCH` định nghĩa, `POST …/dac-diem/:code/gia-tri`, hai `PUT` gán khi mã đặc điểm hoặc giá trị đã xoá. Lọc: `GET /api/catalog/dac-diem`, `…/dem-chua-khai`, ô chọn ở luật bán.
- SQL mới ở `catalog/dac-diem-repo.ts` nếu tệp đã nửa nghiêm (chưa kiểm), không thì tệp nửa nghiêm mới. Nhật ký: `ctl_attribute_trashed` / `_restored`, `ctl_attribute_value_trashed` / `_restored`.

**B6. Dùng chung.**
- `src/shared/thung-rac-cau-hinh.ts`: sáu mã loại mới, hằng `LOAI_XOA_BAN_MOT`; câu «chưa nghỉ» chỉ cần cho chuyến xe (`CAU_CHUYEN_CHUA_HUY`, chờ chủ chọn chữ); câu «không còn trong dữ liệu đã xoá» cho từng loại.
- `src/shared/thung-rac-ho-so.ts` + `chi-dan-vuong-xoa.ts`: mã vướng mới, đề nghị `cx_con_khach`, `cx_tien_xe`, `cx_de_nghi_chuyen`, `dden_nhom`, `dden_dia_diem`, `dden_don_chua_xong`, `dden_chuyen_chua_xong`, `kv_dia_diem`, `nhom_con_dich_vu`, `nhom_dac_diem`, `nhom_gia`, `nhom_hoa_hong`, `nhom_dieu_khoan`, `nhom_luat_ban`, `dd_dang_gan`, `dd_luat_ban`. Câu do AI viết, khai `cho-chon` (E-2).
- `src/shared/du-lieu-da-xoa-hien-thi.ts`, `public/thung-rac.html`, `web/thung-rac.ts`: năm khối mới `tr-chuyen-xe` «Chuyến xe», `tr-diem-den` «Điểm đến», `tr-khu-vuc` «Khu vực», `tr-nhom-dich-vu` «Nhóm dịch vụ», `tr-dac-diem` «Đặc điểm dịch vụ» (đặc điểm và giá trị chung một khối). Trang lên 17 khối: xếp thứ tự và gom nhóm bằng lớp khung đang có, đưa ảnh cho chủ xem trước (ADR «Hệ quả»).
- Bất biến mới ở `scripts/audit-checks.mjs`, nối dãy `R-VH-XOA-5…` (kiểm số kế tiếp lúc làm): (5) mỗi bản ghi tối đa một dòng dấu mở ở sáu bảng; (6) bản ghi có dòng mở phải đang nghỉ (vế trạng thái chép ĐÚNG điều kiện WHEN của sáu trigger `*_trash_chua_tat`, bài `src/audit-invariants.test.ts` so từng chữ); (7) không dòng con TẠO SAU lúc xoá ở các bảng có trigger; (8, CẢNH BÁO) đơn và chuyến tạo sau lúc điểm đến bị xoá (chỗ dựa vào máy chủ).
- Nút «Xoá» ở màn gốc: `hopXoaCauHinh` (`web/xoa-cau-hinh.ts`), ẩn / hiện bằng chính hàm `quyenXoa…().duoc`; chuyến xe chỉ hiện khi chuyến đã huỷ hoặc đã kết thúc.

## C. Task

**Task 1 — NỀN (một mình, trước).** Tệp: migration mới (số ở D-1); `src/migrations-thung-rac-ban-mot.test.ts` (mới); `src/shared/{thung-rac-cau-hinh,thung-rac-ho-so,chi-dan-vuong-xoa,quyen-xoa,du-lieu-da-xoa-hien-thi,contracts,audit-actions,lich-su-noi-bo,lich-su-doi-tac}.ts`; `src/index.ts` (bốn hàm rẽ loại); khung route trả 503 «chưa dựng» có đủ cổng quyền; `tests/audit/*` (GUARDS, `TEP_ROUTE_PHU`, ba danh sách route ghi, ba khung quét đọc, thêm biểu thức `MANG_MA_BAN_MOT` + `LENH_XOA_BAN_MOT` theo khuôn G-2, chỉ siết); `src/architecture.test.ts`; `src/route-access.test.ts`, `SO_ROUTE`; `public/thung-rac.html`, `web/thung-rac.ts`.
- Đỏ trước: bài migration (dấu thứ hai bị từ chối; bản ghi chưa nghỉ không vào được; sửa bản ghi đã xoá bị `da_xoa:`; xoá dòng dấu bị từ chối; khôi phục một lần; trigger `vc_*` không đọc tên ngoài); `quyen-xoa.test.ts` (năm hàm × các vai: Quản trị có «Quyền xoá» xoá được chuyến, khu vực, nhóm, đặc điểm nhưng KHÔNG xoá được điểm đến; Kế toán có «Quyền xoá» ngoài phạm vi cả năm; Bán hàng có «Quyền xoá» chỉ được chuyến xe).
- Xong khi: các bài trên xanh; `npm run typecheck` 0 lỗi; cuối tệp này có mục «Tên đã chốt» (bảng, view, mã loại, hàm quyền, mã vướng, route, chữ ký hàm repo) cho ba task sau.

**Task 2 — Chuyến xe** (song song sau Task 1). Tệp: `src/modules/van-chuyen/{thung-rac-repo.ts,thung-rac-route.ts,index.ts,chuyen-repo.ts,tien-xe-repo.ts}`, `web/{chuyen.ts,dieu-phoi.ts,bang-ke-xe.ts,cuoc.ts}`.
- Đỏ trước (`src/modules/van-chuyen/thung-rac-chuyen.test.ts`): chuyến `PLANNED` → 409 chưa huỷ, không ghi gì; chuyến đã huỷ → 200, rời `lich`, `cuoc-cua-toi`, `xe-cua-don`, bảng kê; còn tiền xe (theo E-0) → 409 kèm câu; không `data.trash` hoặc không `trip.dispatch` → 403; lệnh ghi vào chuyến đã xoá → 410; khôi phục chỉ `data.restore`, chuyến về đúng trạng thái cũ.
- Xong khi: bài trên xanh; `thu-tu-lo.test.ts` và các bài chuyến cũ vẫn xanh; báo cáo liệt kê từng câu đọc đã lọc và từng route đã gắn cổng.

**Task 3 — Điểm đến và khu vực** (song song). Tệp: `src/modules/locations/{thung-rac-repo.ts,thung-rac-route.ts,index.ts,diem-den-repo.ts,vung-repo.ts}`; tệp đếm vướng mới ở `orders` (nửa nghiêm), `van-chuyen`, `catalog` (`nhom-repo.ts`); `web/{diem-den.ts,locations.ts}`.
- Đỏ trước: mở rộng `locations/thung-rac.test.ts`: điểm đến mặc định → 409; còn nhóm, địa điểm, đơn chưa xong, chuyến chưa xong → 409 từng mã; điểm đến trống → 200, rời `GET /api/diem-den`, đơn cũ vẫn hiện tên; Quản trị có «Quyền xoá» → 403 với điểm đến, 200 với khu vực; khu vực còn địa điểm (kể cả đã xoá) → 409; «Ngoài khu vực» → 409; `PUT` vào bản ghi đã xoá → 410; cặp câu đếm / câu gác ở `src/thung-rac-ho-so-cau-gac.test.ts`.
- Xong khi: bài xanh; bài điểm đến cũ (`diem-den-route.test.ts`, `src/diem-den-ma-gieo.test.ts`, `src/migrations-diem-den.test.ts`) vẫn xanh.

**Task 4 — Nhóm và đặc điểm dịch vụ** (song song). Tệp: `src/modules/catalog/{thung-rac-repo.ts,thung-rac-route.ts,index.ts,nhom-repo.ts,dac-diem-repo.ts,dac-diem-route.ts}`; tệp đếm vướng ở `pricing`; `web/{catalog.ts,dac-diem-dich-vu.ts,luat-ban.ts}`.
- Đỏ trước: nhóm còn dịch vụ → 409 (câu có «trong đó n dịch vụ đã xoá»); nhóm còn chính sách giá / mức hoa hồng / luật bán chưa hết → 409 từng mã; nhóm trống → 200, rời danh sách và ô chọn, lịch sử nhóm của dịch vụ vẫn hiện tên; đặc điểm còn dòng gán mở hoặc luật bán hiệu lực → 409; xoá đặc điểm thì các giá trị cùng ẩn; tài khoản giữ quyền Đối tác → 403; cửa ghi → 410.
- Xong khi: bài xanh; `nhom-route.test.ts`, `dac-diem-route.test.ts`, `for-order-luat-ban.test.ts` vẫn xanh; gói trang `catalog` không vượt trần.

**Task 5 — GHÉP và nghiệm thu** (sau cùng, một mình). `scripts/audit-checks.mjs` + `src/audit-invariants.test.ts` (R-VH-XOA mới; quan sát chặn thật một lần: sửa cố ý → đỏ → hoàn nguyên); kịch bản `tests/e2e/thung-rac-ban-mot.mjs` (khai ở `tests/e2e/danh-sach.mjs`, `scripts/kiem-phan.mjs`) phủ tiêu chí 1, 2, 5, 6, 7 của ADR; `docs/data-dictionary.json` (cả `hangDuLieu`) + `npm run dict`; `docs/SYSTEM-DESIGN.md` (§5, §7, danh sách loại ở «Dữ liệu đã xoá»); `docs/CHANGE-GUIDE.md`, `docs/KICH-BAN-CHROME.md`; bảng tham chiếu (`npm run tham-chieu`: nhãn năm khối, câu vướng, câu ngoài phạm vi, nhãn nhật ký; chữ mới `cho-chon`); `node scripts/sinh-so-do-trang.mjs`; `docs/SO-HANG-RAO.md` (dòng cho trigger sáu bảng dấu, luật `MANG_MA_BAN_MOT`, bất biến mới, kèm ngày quan sát chặn thật); mục nhật ký thay đổi mới ở đầu; sổ thi công `docs/superpowers/plans/2026-12-11-phu-not-nut-xoa-ban-mot-thi-cong-nhat-ky.md`.
- Chạy MỘT lần ở cuối: `npm test`, `npm run typecheck`, `npm run test:e2e`. Lưu (commit) rồi giao `nguoi-kiem-doc-lap` (đọc mã, chạy lại lệnh, đối chiếu Đ2 từng dòng) và `nguoi-danh-gia-giao-dien` (màn Điều phối xe, chi tiết chuyến, Điểm đến, Địa điểm, Dịch vụ & giá, Đặc điểm dịch vụ, «Dữ liệu đã xoá»; khổ 390 và 1280). Chỉ báo «đạt» theo hai báo cáo đó.
- Xong khi: ba lệnh xanh, bất biến đạt trên D1 local, hai người kiểm không còn phát hiện mức Nặng trở lên, ảnh trang «Dữ liệu đã xoá» đã gửi chủ.

Task 2, 3, 4 chạy song song KHÔNG lưu, KHÔNG chạy `npm test` đủ bộ (chỉ `node --test <tệp>` và `npm run typecheck`); tệp dùng chung chỉ sửa đúng dòng của mình (khuôn G-3 của kế hoạch 08/12).

## D. Rủi ro và bẫy

1. **Số migration:** `ls migrations | tail -3` ngày 11/12 cho `0234`, `0235`, `0236` ⇒ số kế tiếp **0237** (`0237_thung_rac_ban_mot.sql`). Quét các nhánh có trên máy không thấy tệp từ 0237 trở lên; ADR-0265 «xoá mất hẳn» đang ở bản sửa riêng khác có thể giữ số, **chưa kiểm được**. Lúc thi công chạy lại `git ls-tree --name-only <nhánh> migrations/` cho mọi nhánh chưa gộp. Bản hai sẽ cần một số nữa.
2. **Áp migration lỗi thì D1 huỷ trọn tệp:** tệp chỉ THÊM bảng, view, trigger; không `UPDATE` dòng cũ, không tạo lại trigger cũ.
3. **Trigger `vc_*`:** thân chỉ đọc bảng `vc_` và view trong `VIEW_CHO_TRIGGER_VC` (`src/architecture.test.ts`). Không thêm view vào danh sách đó (là nới hàng rào). Vì vậy «chuyến mới không mang điểm đến đã xoá» là **dựa vào máy chủ**.
4. **Chỗ chỉ có lớp máy chủ (ghi rõ theo Đ6):** đơn mới và chuyến mới với điểm đến đã xoá; lọc ô chọn ở giao diện; 410 của các route nhận mã trong THÂN (`group-assignments`, tạo chuyến); «giá trị ẩn theo đặc điểm cha». Bất biến cảnh báo (8) soát phần đơn và chuyến.
5. **Module nghiêm:** `van-chuyen`, `locations`, `pricing` mọi câu qua `defineSql`, câu tĩnh, có EXPLAIN. `catalog` và `orders` là LEGACY: SQL mới chỉ ở tệp nửa nghiêm, khai `NUA_NGHIEM`.
6. **Ba bộ trần giao diện đang kín:** không thêm màu, cỡ chữ, bóng; bố cục mới viết trong phần khung; nút «Xoá» dùng `.nut[data-cap="nguy-hiem"]` có sẵn. **Trần gói trang** (`src/goi-trang-nhe.test.ts`): gói Đơn hàng gần chạm trần và nhúng `permissions.ts`, `thung-rac.ts`, `muc-giao-dien.ts`; ĐỪNG thêm chữ vào ba tệp đó; hàm quyền mới nằm ở `quyen-xoa.ts`, kiểm gói Đơn hàng có kéo tệp này không trước khi thêm câu dài.
7. **Chuyến xe và hồ sơ đã xoá:** `chiTietChuyen` gọi `anMaTaiXeDaXoa`; chuyến đã xoá mở bởi người có `data.restore` phải vẫn qua hàm đó. Nhật ký `trip_*` giữ `order_id` NULL.
8. **Câu đếm và câu gác cùng một hằng** (`cauDemVuongMau`, `gacTuDem`); thiếu hàm tiêm thì 503, không coi là «không vướng».
9. **Bẫy đã vấp ở ADR-0247:** thêm hàm xuất ở `parties/index.ts` phải sửa danh sách ghim; sửa `public/*.html` phải chạy `sinh-so-do-trang`; bài quét «cột trỏ hồ sơ» đòi bảng dấu không mang cột `party_id`.
10. **Khôi phục điểm đến, nhóm:** bản ghi về trạng thái tắt; tên trùng với bản ghi đang bật không sao vì chỉ mục tên chỉ xét dòng đang bật; bật lại bằng tay mới vấp luật trùng tên có sẵn.
11. **Máy bận:** e2e đỏ lẻ thì chạy riêng phần đó; hai bộ kiểm cùng lúc dùng `TMPDIR=$(mktemp -d)`.

## E. Câu phải hỏi chủ khi thi công

**E-0. Chỗ ADR-0267 lệch mã thật (không tự hoà giải, hỏi cùng lượt với E-1):**
- Đ2 dòng chuyến xe viết «còn khoản tiền xe **chưa quyết toán**». Mã không có khái niệm quyết toán tiền xe (A1): chỉ có dòng chi phí chỉ-thêm và khoá tháng.
- Đ2 dòng đặc điểm viết «còn luật bán **hoặc chính sách giá** trỏ tới». Chính sách giá chỉ trỏ nhóm, không trỏ đặc điểm (A5). Kế hoạch đã chuyển điều kiện này sang nhóm dịch vụ (chỉ siết); báo để chủ biết, không cần chọn.
- Không thấy điều nào của ADR trái Hiến chương Phần I trong phần đã đọc (4.2, 5.5, 5.3); chưa đọc lại toàn bộ Phần I.

**E-1. Chuyến xe đã có tiền xe thì có xoá được không?** (chạm tiền, sổ)
- (a) **Khuyến nghị:** chuyến có BẤT KỲ dòng chi phí nào, kể cả đã đảo hết, thì không xoá được. Bảng kê tiền xe và tháng đã khoá giữ nguyên từng dòng; mất: chuyến xe thuê đã chụp giá sẽ không bao giờ xoá được.
- (b) Chỉ chặn khi còn dòng chi phí chưa đảo: xoá được chuyến thuê đã huỷ; bảng kê phải quyết thêm có hiện dòng của chuyến đã xoá không.
- Hết giờ không trả lời: làm (a).

**E-2. Chữ mới chưa có trong bảng tham chiếu:** nhãn năm khối, câu «chuyến chưa huỷ», 16 câu «còn vướng», 5 câu ngoài phạm vi. Khuyến nghị: thi công bằng chữ AI viết, khai `cho-chon`, đưa chủ MỘT bảng chữ kèm ảnh ở cuối Task 5, không chặn thi công.

**E-3. «Giá trị của đặc điểm» có nút «Xoá» riêng không?** (ADR chỉ nói «đặc điểm dịch vụ»)
- (a) **Khuyến nghị:** có, cùng khuôn, chung khối «Đặc điểm dịch vụ»; đúng lời giao «dữ liệu gì nhập vào đều xoá được».
- (b) Chưa, bản một chỉ xoá cả đặc điểm; giá trị ghi sai thì tắt như hôm nay. Bớt một bảng dấu.
- Hết giờ không trả lời: làm (b) (ít dữ liệu mới hơn, đảo ngược được), ghi nợ vào sổ thi công.
