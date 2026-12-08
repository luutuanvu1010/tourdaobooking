# Kế hoạch thi công bản 1: trục «Điểm đến» (lát A, B, C, D)

> **Cho người thi công:** dùng `superpowers:subagent-driven-development` (khuyến nghị) hoặc `superpowers:executing-plans`, làm từng task theo thứ tự; bước dùng ô đánh dấu `- [ ]`. Trước khi bắt đầu, đọc lát A đến D ở mục 12 và mục 6, 7, 8, 10, 14 của bản thiết kế, rồi mục «Ràng buộc chung» của bảng việc `docs/superpowers/plans/2026-12-08-diem-den-danh-sach-viec.md`. **Làm sau khi mọi bản của phần một và phần hai đã vào bản chính.** Kế hoạch này viết tới mức giao diện mã và tiêu chí trên mã ngày 8/12 (bản chính `c325b057`); **Task 1 bước 0 là kiểm kê lại rồi chốt từng bước**, vì `orders`, form đặt đơn và danh mục sẽ đã đổi.

**Mục tiêu:** có danh sách Điểm đến do Quản trị hệ thống quản; mỗi nhóm dịch vụ, địa điểm, đơn, chuyến xe mang đúng một điểm đến, dữ liệu đang có mang điểm đến mặc định (Khánh Hoà); thêm được điểm đến thứ hai cùng nhóm, dịch vụ của nó và lập đơn riêng cho nó; khi chỉ có một điểm đến thì không màn hình, con số hay bài kiểm nào đổi.

**Kiến trúc:** bảng `loc_destination` thuộc module `locations`, công bố qua view `v_loc_destination`. `ctl_group` mang mã điểm đến; MỘT view của `catalog` (`v_ctl_service_destination`) trả điểm đến của từng dịch vụ (nhóm hiện hành, không nhóm thì mặc định). Đơn và chuyến xe CHỤP mã điểm đến vào cột riêng, khoá bằng trigger. Hiện hay ẩn ô «Điểm đến» do một hàm thuần dùng chung quyết. Luật riêng của nhóm Thuê xe chuyển từ so mã `'TXE'` sang đọc một cờ trên nhóm.

**Công nghệ:** TypeScript (Cloudflare Worker, D1), `node --test`, esbuild; không thêm thư viện.

**Đặc tả:** `docs/superpowers/specs/2026-12-08-diem-den-design.md`, lát A, B, C, D.

**Xây trên lỗ đang hở: HC-5.19** (có migration). **Kernel 18:** dòng 3, 11.

**Đối chiếu:** Oracle 5 (điểm đến là dữ liệu, không sửa lõi khi thêm nơi mới), Oracle 3 và MWG T3 (một đơn một điểm đến có cột chụp và trigger), MWG T2 (một view cho «dịch vụ thuộc điểm đến nào»). Lệch có tên: chưa có phạm vi quyền theo điểm đến (Oracle 4), theo lời chủ 2-a và ADR-0010.

## Ràng buộc riêng của bản 1

- **Mã điểm đến do máy cấp** (`sinhMa`, tiền tố mới `DD` trong `TIEN_TO_MA`), kể cả dòng gieo (một mã đúng khuôn viết sẵn trong migration). Không tệp nào ngoài migration chứa mã đó; điểm đến mặc định tìm bằng cờ. Có bài quét.
- **Một cạnh mới, chỉ tầng SQL:** `catalog → locations` (trigger của `ctl_group` và view của `catalog` đọc `v_loc_destination`). `van-chuyen`, `orders`, `dispatch` đã có cạnh tới `locations`. `pricing` không nhận cạnh mới. **Trigger của `vc_*` không đọc view điểm đến** (khỏi nới danh sách trắng `VIEW_CHO_TRIGGER_VC`): điểm đến của chuyến do máy chủ chép từ lệnh tạo, trigger chỉ khoá không cho sửa.
- **Thêm cột vào `orders` thì tạo lại HAI trigger liệt kê từng cột:** `orders_delivered_lock` (bài NT-R6 ở `src/migrations-orders-da-giao.test.ts`) và `orders_trash_frozen_update` (`migrations/0196_thung_rac_don.sql`; bài ở `src/migrations-thung-rac-don.test.ts`). Chạy cả hai bài đó ngay ở Task 3, không đợi `npm test` cuối bản.
- **Cột mới bắt buộc thêm bằng `ALTER TABLE … ADD COLUMN … NOT NULL DEFAULT '<mã gieo>'`** với mã gieo viết hằng trong migration (SQLite đòi DEFAULT hằng; không kèm được khoá ngoại). DEFAULT này giữ cho hàng trăm bài kiểm đang chèn thẳng `orders`, `vc_trip`, `ctl_group`, `loc_location` chạy nguyên. Kiểm «mã có thật»: `ctl_group`, `loc_location`, `orders` bằng trigger đọc `v_loc_destination` (ba module đều có cạnh tới `locations` sau ADR); `vc_trip` kiểm ở máy chủ.
- **SQL mới của `catalog` chỉ đặt ở `nhom-repo.ts`; của `orders` chỉ ở `chang-hanh-khach-repo.ts`** (tệp nửa nghiêm).
- **Không thêm hàng vào bảng quyền:** quản điểm đến hỏi ô đang có `settings.ops` (chỉ Quản trị hệ thống). Lý do: gói Đơn hàng nhúng `permissions.ts` và đang sát trần. Nêu trong ADR để chủ duyệt; chủ muốn ô riêng thì thêm hàng và xin nới trần.
- **Thân lệnh cũ không mang điểm đến vẫn chạy:** LẬP đơn mà vắng thì máy chủ dùng điểm đến mặc định; SỬA đơn (`PUT /api/orders/:id`) mà vắng thì GIỮ điểm đến đang lưu. Không kịch bản e2e hay bài hiện có nào phải sửa thân.
- **`GET /api/catalog` (danh mục cho Sổ đại lý, kho vé và các màn khác) KHÔNG lọc theo điểm đến.** Chỉ `GET /api/catalog/for-order` nhận tham số: một mã, hoặc `tat-ca` (trả mọi điểm đến; dùng cho ô lọc dịch vụ của danh sách đơn ở `web/orders.ts`), vắng ⇒ mặc định.
- **Nơi đón, nơi trả không bị kiểm theo điểm đến.**
- **«Không đổi gì khi có một điểm đến» nghĩa là không sửa ĐÁP ÁN của bài hiện có.** Bài so nguyên hình một kiểu (ví dụ `src/shared/loc-don.test.ts` so `LocDon`) được thêm trường mới vào giá trị mong đợi. Trường mới của `ServiceContext` khai TUỲ CHỌN (như `muaVu?`) để bài thuần cũ chạy nguyên; `validationContext` luôn điền, và có bài canh điều đó.
- **Chữ:** mục 7 của bản thiết kế, phương án đầu.

## Trọng tâm soát

1. **Đổi điểm đến của một nhóm khi nhóm đang có đơn nháp, đơn đã xác nhận** ⇒ đơn đã xác nhận giữ điểm đến cũ và vẫn sửa, hoàn tất được; đơn nháp lưu lại thì bị từ chối bằng câu rõ nếu dịch vụ không còn khớp. Task 3 ca (e).
2. **Tắt điểm đến thứ hai khi nó còn đơn, chuyến đang chạy** ⇒ danh sách đơn và bảng điều phối vẫn có bộ lọc và nhãn; form đặt đơn không còn ô chọn; đơn cũ vẫn xác nhận, hoàn tất được. Task 1 ca luật hiện ẩn, Task 3 ca (f), Task 5.
3. **Dịch vụ chưa xếp nhóm, dịch vụ ở nhóm đã tắt, dòng nhập tay** ⇒ chưa xếp nhóm thì tính về điểm đến mặc định; nhóm đã TẮT thì dịch vụ vẫn theo điểm đến của nhóm đó (không rơi về mặc định, để tắt một nhóm Phú Quốc không đẩy dịch vụ sang form Khánh Hoà); dòng nhập tay theo đơn; không ca nào làm lưu đơn hỏng khi chỉ có một điểm đến. Task 2 ca (b), Task 3 ca (c).
4. **Nhóm thuê xe mang mã khác `TXE`** ⇒ luật X3 chặn ở trigger, ở route ghi mức tay và bị bất biến `R-PRC-4` bắt; nhóm `TXE` hành xử y như trước. Task 2 ca (d).
5. **Đối tác thay mặt tổ chức, đơn do thành viên soạn** ⇒ điểm đến đi theo thân lệnh như đơn thường; route tính thử hoa hồng kiểm cùng luật. Task 3 ca (g).

## Người lập kế hoạch quyết

- **Quyền quản điểm đến dùng `settings.ops`** (xem ràng buộc).
- **Chụp điểm đến ở mức đơn**, không ở từng dòng dịch vụ. Vì chủ được chuyển một nhóm sang điểm đến khác bằng tay (mục 4 và 16 của bản thiết kế), các đơn còn mở của nhóm đó sẽ lệch một cách hợp lệ; nên bất biến mới ở mức CẢNH BÁO (không làm đỏ lần phát hành), liệt kê đơn chưa hoàn tất có dịch vụ khác điểm đến của đơn để văn phòng biết.
- **`van-chuyen` biết điểm đến của chặng qua `lichChungChang`** (thêm trường vào `ChangLichChung`). `dispatch` («Đơn của tôi») đọc qua một view công bố mới của `orders`: `v_ord_order_destination(id, destination_code)`.
- **Bộ lọc «Điểm đến» nhớ theo máy bằng một tệp nhỏ dùng chung** theo khuôn `web/tu-cach-nho.ts` (một khoá `localStorage`, bọc try/catch); cả form đặt đơn, danh sách đơn, điều phối, «Chờ nhận» đọc chung khoá đó.
- **Tên nhóm đang bật không trùng trong một điểm đến:** thay chỉ mục `ctl_group_name_active` bằng chỉ mục theo (điểm đến, tên).
- **Danh sách «Chọn nhanh» và gợi ý nơi đón xếp địa điểm của điểm đến của đơn lên trước,** không ẩn địa điểm khác.

---

### Task 0: ADR lượt 1 (cổng: chủ duyệt rồi mới làm Task 1)

**Tệp:** tạo `docs/adr/ADR-<số kế tiếp>-truc-diem-den.md`, `docs/superpowers/specs/2026-12-08-diem-den-luot-1/DE-XUAT-HIEN-CHUONG.md`, `…/TRANG-GHEP.md`; sửa `docs/adr/README.md`, `docs/quyen-hoan.json`. Chỉ dùng công cụ sửa tệp. Việc của phiên điều phối.

- [ ] **Bước 1: soạn ADR**, hai quyết định:
  - Đ1. Danh sách Điểm đến: bảng, mã máy cấp, đúng một mặc định không tắt được, không xoá; ai quản (ô `settings.ops`); tắt nghĩa là gì; route đọc cho mọi tài khoản.
  - Đ2. Thuộc về và chụp: nhóm dịch vụ và địa điểm mang điểm đến; điểm đến của dịch vụ theo nhóm hiện hành; đơn và chuyến xe chụp điểm đến, khoá sau nháp; một đơn một điểm đến; chuyến một điểm đến; nơi đón không bị ràng; khu vực đón không đổi. Kèm: dấu «nhóm thuê xe» thay mã `TXE` ở ba nơi của luật X3; chỉ mục tên nhóm theo điểm đến.
  - Điều phụ: cạnh `catalog → locations` chỉ tầng SQL (Hiến pháp 9.4); luật hiện và ẩn ô «Điểm đến»; mức nới `TRAN_ORDERS` tối đa 600 byte.
  - Bảng «Chữ trên màn» (mục 7 của bản thiết kế, cộng nhãn ô đánh dấu nhóm thuê xe: đưa chủ chọn, ví dụ «Nhóm thuê xe» · «Là nhóm thuê xe» · «Áp luật thuê xe»). Đối chiếu. Hệ quả (gồm: bất biến «đơn khớp điểm đến» ở mức cảnh báo và lý do). Hoàn tác (phát hành lại bản trước; cột mới để nguyên; không bật điểm đến thứ hai). Dòng «Xây trên lỗ đang hở: HC-5.19».
- [ ] **Bước 2: đề xuất một câu thêm vào Hiến chương 2.4:** «Điểm đến là danh sách phẳng các nơi Nền tảng bán dịch vụ; nó phân loại nhóm dịch vụ, địa điểm, đơn và chuyến xe, không phải đơn vị kinh doanh, không mang quyền, không mang pháp nhân.» Sửa dòng tương ứng của bảng thi hành.
- [ ] **Bước 3: trang ghép:** bảng `loc_*`, `ctl_group`, `orders`, `vc_trip` nay mang thêm gì; ô `settings.ops` nay canh thêm việc gì; route nào ở cổng nào; chỗ giao diện nào ẩn hiện theo luật mới.
- [ ] **Bước 4: trình chủ;** ghi lời duyệt, câu cho phép; **lưu.**

### Task 1: danh sách Điểm đến

**Tệp:** tạo `migrations/<số kế tiếp>_diem_den.sql`, `src/modules/locations/diem-den-repo.ts`, `diem-den-rules.ts` (+ bài cạnh), `src/shared/diem-den.ts` (+ bài), `src/migrations-diem-den.test.ts`; sửa `src/modules/locations/index.ts`, `src/shared/ma-dinh-danh.ts`, `src/shared/contracts.ts`, `src/shared/audit-actions.ts`, `src/architecture.test.ts` (tệp nghiêm mới), `docs/data-dictionary.json`, `src/hang-du-lieu.test.ts`, các bài ở bảng «Hàng rào phải khai».

**Giao diện mã (sinh ra):**
```ts
// src/shared/ma-dinh-danh.ts — thêm { tienTo: "DD", loai: "Điểm đến" }
// src/shared/contracts.ts
export interface DiemDenDto { ma: string; ten: string; dangBat: boolean; macDinh: boolean }
export interface DiemDenQuanDto extends DiemDenDto { thuTu: number; dongThuongHieu: string; khauHieu: string; updatedAt: string }
// src/shared/diem-den.ts — luật hiện và ẩn, dùng chung máy chủ và giao diện
/** Màn quản lý, danh sách đơn, điều phối, «Chờ nhận»: hiện ô và bộ lọc khi CÓ từ hai điểm đến. */
export function hienBoLocDiemDen(ds: readonly DiemDenDto[]): boolean;
/** Form đặt đơn: hiện ô chọn khi có từ hai điểm đến ĐANG BẬT; trả danh sách được chọn. */
export function diemDenChonDuoc(ds: readonly DiemDenDto[]): { hien: boolean; chon: DiemDenDto[]; macDinh: string };
// src/modules/locations (xuất qua index.ts)
export async function diemDenMacDinh(db: D1Database): Promise<string>;
export async function diemDenDangBat(db: D1Database, ma: string): Promise<boolean>;
```

| Route | Cổng, ô | Việc |
|---|---|---|
| `GET /api/diem-den` | `staff` | Mọi điểm đến (`DiemDenDto[]`) |
| `GET /api/diem-den/quan` | `admin`, `settings.ops` | Danh sách đủ cho màn quản |
| `POST /api/diem-den` | `admin`, `settings.ops` | Thêm (tên, thứ tự, hai dòng chữ); sinh ra ở trạng thái TẮT |
| `PUT /api/diem-den/:ma` | `admin`, `settings.ops` | Sửa tên, thứ tự, chữ, bật, tắt; khoá lạc quan `expectedUpdatedAt`; nhật ký trước → sau |

Migration: bảng `loc_destination` (mã, tên, thứ tự, `active`, `is_default`, `brand_line`, `tagline`, cột hệ thống); gieo một dòng Khánh Hoà (`active = 1`, `is_default = 1`, hai dòng chữ đúng bằng `THUONG_HIEU`, `KHAU_HIEU` hiện có); chỉ mục duy nhất một mặc định; trigger: không xoá, mặc định không tắt được, cờ mặc định không đổi; tên đang bật không trùng; view `v_loc_destination(code, name, active, is_default)`.

- [ ] **Bước 0: kiểm kê lại** mọi tệp, hàm, route nêu ở mục «Giao diện mã» của cả năm task (danh sách đầy đủ ở từng task); đọc các bài ở bảng «Hàng rào phải khai»; quét mã nhóm gieo viết cứng (`grep` 14 mã của `migrations/0055_nhom_dich_vu.sql` trong `src/`, `scripts/`, `migrations/`, `web/`); sửa kế hoạch nếu khác; ghi sổ điều phối.
- [ ] **Bước 1: bài kiểm đỏ:** migration (đúng một mặc định; tắt mặc định ⇒ lỗi; xoá ⇒ lỗi; hai tên đang bật trùng ⇒ lỗi); luật thuần (`hienBoLocDiemDen`: một ⇒ sai; hai mà một tắt ⇒ đúng; `diemDenChonDuoc`: hai mà một tắt ⇒ `hien: false`; hai đang bật ⇒ `hien: true`, `chon` chỉ gồm đang bật); route (Quản trị, Bán hàng gọi route quản ⇒ 403; thêm ⇒ mã khớp `^DD_[A-Z]{8}$`, `dangBat: false`; sửa với `expectedUpdatedAt` cũ ⇒ 409; nhật ký có trước → sau); bài quét: mã của dòng gieo không xuất hiện trong `src/`, `web/`, `scripts/`, `tests/`.
- [ ] **Bước 2–4:** chạy đỏ; viết; chạy xanh; `npm run typecheck`; `npm run dict`; khai hàng rào route.
- [ ] **Bước 5: quan sát chặn thật** trigger mặc định và bài quét mã; ghi `docs/SO-HANG-RAO.md`. **Lưu** `git commit -m "Điểm đến: danh sách, mã máy cấp, luật hiện và ẩn dùng chung"`.

### Task 2: nhóm dịch vụ và địa điểm thuộc điểm đến; dấu «nhóm thuê xe»

**Tệp:** tạo `migrations/<số kế tiếp>_nhom_va_dia_diem_theo_diem_den.sql`, bài migration; sửa `src/modules/catalog/nhom-repo.ts`, `nhom-rules.ts`, `index.ts` (route nhóm, `catalogForOrderForm`), `src/modules/locations/repository.ts`, `rules.ts`, `index.ts`, `src/modules/orders/thuong-mai-repo.ts` và `index.ts` (chỗ dùng `NHOM_THUE_XE`), `src/shared/so-dai-ly-nhan.ts`, `scripts/audit-checks.mjs` (`R-PRC-4`), `src/audit-invariants.test.ts`, `src/shared/contracts.ts`, `src/architecture.test.ts` (cạnh mới, sau khi ADR có lời duyệt).

**Giao diện mã:**
- Dùng: `v_loc_destination`, `diemDenMacDinh` (Task 1).
- Sinh ra:
```ts
// contracts.ts
export interface CatalogAdminGroupDto /* thêm */ { diemDen: string; laNhomThueXe: boolean }
export interface LocationDto /* thêm */ { diemDen: string }
// PATCH /api/catalog/groups/:code và POST /api/catalog/groups nhận thêm { diemDen?, laNhomThueXe? }; PUT/POST /api/locations nhận thêm { diemDen? }
// orders/thuong-mai-repo.ts — thay nhomCuaMa === NHOM_THUE_XE
export async function laDichVuThueXe(db: D1Database, catalogCode: string): Promise<boolean>;
```
Migration: `ctl_group` thêm `destination_code` (bắt buộc, gieo mã mặc định), `is_vehicle_rental` (0/1, gieo 1 cho `TXE`); `loc_location` thêm `destination_code`; trigger kiểm mã có trong `v_loc_destination`; thay chỉ mục tên nhóm; view `v_ctl_service_destination(catalog_code, destination_code)` (nhóm hiện hành; không nhóm ⇒ mặc định); view `v_ctl_service_group` giữ nguyên, thêm view hoặc cột công bố cờ thuê xe; tạo lại trigger `prc_supply_term_x3` đọc cờ thay cho `'TXE'`.

- [ ] **Bước 1: bài kiểm đỏ:** (a) sau migration mọi nhóm, địa điểm mang mã mặc định; (b) view: dịch vụ có nhóm ⇒ điểm đến của nhóm; chưa xếp nhóm ⇒ mặc định; đổi nhóm ⇒ theo nhóm mới; nhóm bị tắt ⇒ VẪN theo điểm đến của nhóm đó; (c) hai nhóm cùng tên khác điểm đến ⇒ được, cùng điểm đến ⇒ lỗi; (d) nhóm mới có cờ thuê xe, mã khác `TXE`: chèn điều khoản cung ứng có nhà cung cấp ⇒ trigger chặn; route ghi mức tay của dòng dịch vụ thuộc nhóm đó ⇒ bị từ chối như `TXE` hôm nay; `R-PRC-4` bắt một dòng gieo sai; nhóm `TXE` cho đúng các kết quả cũ; (e) route nhóm: đổi điểm đến và đổi dấu «nhóm thuê xe» đều ghi nhật ký trước → sau; mã điểm đến lạ ⇒ 400; (f) chuỗi `TXE` trong nháy đơn LẪN nháy kép không còn trong `src/`, `scripts/` ngoài tệp test; (g) DTO dịch vụ của màn danh mục mang `diemDen` lấy từ `v_ctl_service_destination` (giao diện không tự nối nhóm với điểm đến).
- [ ] **Bước 2–4:** chạy đỏ; viết; chạy xanh cùng `node --test src/architecture.test.ts src/audit-invariants.test.ts`; `npm run typecheck`; `npm run dict`.
- [ ] **Bước 5: quan sát chặn thật** trigger X3 mới và cạnh `catalog → locations` (bỏ cạnh ⇒ bài kiến trúc đỏ); ghi `docs/SO-HANG-RAO.md`. **Lưu** `git commit -m "Điểm đến: nhóm dịch vụ và địa điểm thuộc điểm đến; luật nhóm thuê xe đọc dấu trên nhóm"`.

### Task 3: một đơn một điểm đến

**Tệp:** tạo `migrations/<số kế tiếp>_don_theo_diem_den.sql`, `src/don-mot-diem-den.test.ts`; sửa `src/modules/orders/repository.ts` (câu chèn đơn, câu sửa đơn, câu danh sách), `src/shared/nhap-tam-don.ts` (bản chụp form mang điểm đến), `src/migrations-thung-rac-don.test.ts`, `src/modules/orders/rules.ts` (`dichVuVaChang`, `validateOrder`, `kiemDichVuCuaThan`), `service-rules.ts` (`ServiceContext`), `service.ts` (`validationContext`), `index.ts` (lập, sửa, tính thử, danh sách), `chang-hanh-khach-repo.ts`, `src/modules/catalog/index.ts` (`catalogForOrderForm`, route `for-order`), `src/shared/contracts.ts` (`OrderInput`, DTO đơn), `src/shared/loc-don.ts`, `scripts/audit-checks.mjs`, `src/migrations-orders-da-giao.test.ts`.

**Giao diện mã:**
- Dùng: `v_ctl_service_destination`, `diemDenMacDinh`, `diemDenDangBat`.
- Sinh ra:
```ts
// contracts.ts — OrderInput thêm
diemDen?: string; // lập đơn: vắng ⇒ điểm đến mặc định; sửa đơn: vắng ⇒ giữ điểm đến đang lưu
// DTO đơn (chi tiết và dòng danh sách) thêm
diemDen: { ma: string; ten: string };
// loc-don.ts — LocDon và LocDonMan thêm
diemDen: string | null; // tham số URL `diemDen`
// GET /api/catalog/for-order?diemDen=<mã | tat-ca> — vắng ⇒ mặc định; mã ⇒ chỉ dịch vụ và nhóm của điểm đến đó; tat-ca ⇒ như hôm nay
// ServiceContext thêm (TUỲ CHỌN; vắng ⇒ luật khớp điểm đến không chạy — chỉ bài thuần cũ được vắng)
diemDenCuaDichVu?: ReadonlyMap<string, string>; diemDenCuaDon?: string;
// view công bố mới của orders
// v_ord_order_destination(id, destination_code)
```
Luật trong `dichVuVaChang`: mỗi dòng dịch vụ danh mục phải có `diemDenCuaDichVu.get(mã) === diemDenCuaDon`, sai ⇒ lỗi với câu «Dịch vụ này thuộc điểm đến khác. Mỗi đơn chỉ đi một điểm đến; hãy lập đơn riêng.»; dòng nhập tay bỏ qua. Lập đơn mới với điểm đến đang tắt ⇒ 400 «Điểm đến này chưa nhận đơn.»; sửa, xác nhận đơn đã có của điểm đến đang tắt ⇒ được.
Migration: `orders.destination_code` (bắt buộc, `DEFAULT` hằng là mã gieo); trigger kiểm mã có trong `v_loc_destination`; trigger khoá sau nháp theo khuôn `orders_payment_term_locked`; tạo lại `orders_delivered_lock` VÀ `orders_trash_frozen_update` thêm cột mới; view `v_ord_order_destination`; chỉ mục cho lọc.

- [ ] **Bước 1: bài kiểm đỏ** (`src/don-mot-diem-den.test.ts`, route thật, gieo điểm đến thứ hai «PQ» đang bật cùng một nhóm và một dịch vụ): (a) lập đơn với thân không có `diemDen` ⇒ đơn mang mã mặc định, mọi kết quả khác như cũ; `PUT` một đơn nháp PQ với thân không có `diemDen` ⇒ đơn vẫn là PQ; `GET /api/catalog` trả đủ dịch vụ của mọi điểm đến; `for-order?diemDen=tat-ca` cũng vậy; (b) `for-order` với mặc định không trả dịch vụ PQ, với PQ chỉ trả dịch vụ PQ và nhóm của nó; (c) đơn PQ gồm một dịch vụ PQ và một dòng nhập tay ⇒ 201; thêm một dịch vụ mặc định ⇒ 400 đúng câu; (d) đơn nháp đổi `diemDen` (sau khi đổi hết dịch vụ) ⇒ được; đơn đã xác nhận ⇒ trigger chặn; (e) chuyển nhóm PQ sang điểm đến mặc định: đơn PQ đã xác nhận vẫn mang PQ, vẫn sửa số khách và hoàn tất được; đơn nháp PQ lưu lại ⇒ 400; (f) tắt PQ: lập đơn mới ⇒ 400; đơn PQ đã có vẫn xác nhận được; (g) `POST /api/orders/tinh-thu` với thân PQ có dịch vụ mặc định ⇒ 400 cùng câu; (h) `GET /api/orders?diemDen=<PQ>` chỉ trả đơn PQ; (i) nơi đón của đơn PQ là địa điểm mang điểm đến mặc định ⇒ 201. Bất biến mới (mã kế tiếp lúc làm, mức CẢNH BÁO): đơn chưa hoàn tất, chưa huỷ có dòng dịch vụ danh mục mà điểm đến hiện tại của dịch vụ khác điểm đến của đơn; gieo sai ⇒ liệt kê đúng một dòng; `--strict` không đỏ vì nó. Bài canh: `validationContext` luôn điền hai trường điểm đến (route lập, sửa, tính thử không bao giờ bỏ qua luật khớp).
- [ ] **Bước 2–4:** chạy đỏ; viết; chạy xanh cùng mọi bài của `src/modules/orders/`, bài NT-R6 và `src/migrations-thung-rac-don.test.ts`; `npm run typecheck`; `npm run dict`.
- [ ] **Bước 5: quan sát chặn thật** trigger khoá cột; ghi `docs/SO-HANG-RAO.md`. **Lưu** `git commit -m "Điểm đến: một đơn một điểm đến, danh sách dịch vụ và danh sách đơn theo điểm đến"`.

### Task 4: chuyến xe một điểm đến; bộ lọc điều phối và «Chờ nhận»

**Tệp:** tạo `migrations/<số kế tiếp>_chuyen_theo_diem_den.sql`, bài; sửa `src/modules/orders/index.ts` (`ChangLichChung`, `lichChungChang`, route `pool`), `src/modules/van-chuyen/dieu-phoi-than.ts` (`docTaoChuyen`), `dieu-phoi.ts` (`LenhTaoChuyen`, `loTaoChuyen`), `dieu-phoi-lenh.ts` (CẢ BA nơi gọi `kiemXep`: xếp, thêm khi chuyến đang chạy, đổi chuyến), DTO chuyến ở `src/shared/contracts.ts` (thêm `diemDen`), `docs/data-dictionary.json`, `src/shared/dieu-phoi-kiem.ts` (`kiemXep`), `src/shared/dieu-phoi-loc.ts` (`BoLoc`), `src/modules/van-chuyen/index.ts` (route lịch, danh sách chuyến), `src/modules/dispatch/index.ts` (`mine`).

**Giao diện mã (sinh ra):**
```ts
// orders — ChangLichChung thêm
diemDen: string;
// van-chuyen — LenhTaoChuyen.chuyen thêm
diemDen: string; // thân tạo chuyến vắng ⇒ mặc định; mã không có trong danh sách ⇒ 400 (kiểm ở máy chủ)
// dieu-phoi-kiem.ts — KiemXepVao thêm điểm đến của chuyến và của chặng; khác ⇒ lý do chặn mới, câu «Chuyến này thuộc điểm đến khác.»
// dieu-phoi-loc.ts
export interface BoLoc { ca: CaDon | ""; chieu: "OUT" | "RETURN" | ""; noiTra: string; diemDen: string } // "" = mọi điểm đến
```
Migration: `vc_trip.destination_code` (bắt buộc, gieo mã mặc định); tạo lại `vc_trip_identity` thêm «không sửa điểm đến». Trigger không đọc view của `locations`.

- [ ] **Bước 1: bài kiểm đỏ:** tạo chuyến không gửi điểm đến ⇒ mặc định; gửi `diemDen` PQ ⇒ chuyến PQ, DTO chuyến mang `diemDen`; xếp chặng của đơn PQ lên chuyến mặc định ⇒ bị từ chối đúng câu, không ghi gì, ở CẢ BA lệnh (xếp, thêm khi đang chạy, đổi chuyến); lên chuyến PQ ⇒ được; `UPDATE vc_trip.destination_code` ⇒ trigger chặn; `locChangChuaXep` với `diemDen` chỉ giữ chặng của điểm đến đó, `""` giữ hết; `GET /api/orders/pool?diemDen=` và `GET /api/dispatch/mine?diemDen=` lọc đúng; tài xế gọi `…/cuoc-cua-toi` không đổi gì.
- [ ] **Bước 2–4:** chạy đỏ; viết; chạy xanh cùng `node --test src/modules/van-chuyen/ src/shared/dieu-phoi-kiem.test.ts src/orders-cong-bo.test.ts`; `npm run typecheck`; `npm run dict`. **Lưu** `git commit -m "Điểm đến: chuyến xe một điểm đến; bộ lọc điều phối và «Chờ nhận»"`.

### Task 5: giao diện

**Tệp:** tạo `web/diem-den.ts`, `public/diem-den.html`, `web/diem-den-nho.ts` (nhớ lựa chọn, khuôn `web/tu-cach-nho.ts`), `web/o-diem-den.ts` (ô chọn và bộ lọc dùng chung); sửa `web/catalog.ts` (form nhóm có ô «Điểm đến» và ô đánh dấu «nhóm thuê xe», ô lọc, dòng nhắc «Chưa phân loại»), `web/locations.ts` (form địa điểm), `web/order-form.ts`, `web/catalog-picker.ts`, `web/khoi-dua-don.ts`, `src/shared/chon-nhanh.ts`, `web/orders.ts` (bộ lọc; ô lọc dịch vụ gọi `for-order` với điểm đến đang lọc hoặc `tat-ca`) và trang đơn, `web/dieu-phoi.ts` và `web/chuyen-sua.ts` (hai nơi tạo chuyến), `web/chuyen.ts` (chọn chặng thêm vào chuyến), `web/viec-cua-toi.ts`, `src/shared/sw-policy.ts`, `package.json` (`build:web`), điều hướng.

- [ ] **Bước 1: bài kiểm đỏ** (DOM giả, hai bộ dữ liệu: một điểm đến; hai điểm đến trong đó một tắt; hai đang bật):
  - Một điểm đến: form đặt đơn, danh mục, form nhóm, form địa điểm, danh sách đơn, điều phối, «Chờ nhận» KHÔNG có ô hay bộ lọc «Điểm đến»; DOM các phần khác y như trước.
  - Hai, một tắt: form nhóm, form địa điểm, danh sách đơn, điều phối, danh mục CÓ; form đặt đơn KHÔNG.
  - Tạo chuyến (ở bảng điều phối và ở màn sửa chuyến): khi có từ hai điểm đến, thân gửi mang `diemDen` = điểm đến đang lọc; đang lọc «Mọi điểm đến» thì form bắt chọn một điểm đến trước khi tạo. Chọn chặng thêm vào chuyến chỉ liệt kê chặng cùng điểm đến với chuyến.
  - Form nhóm: ô đánh dấu «nhóm thuê xe» (nhãn do chủ chọn trong ADR lượt 1; Task 0 đưa hai ba tên).
  - Sửa một đơn nháp PQ: ô «Điểm đến» mang PQ (không phải lựa chọn đã nhớ), danh mục nạp theo PQ; bản chụp form khôi phục đúng điểm đến.
  - Hai đang bật: form đặt đơn MỚI có ô «Điểm đến» ở đầu, giá trị đầu là lựa chọn đã nhớ; đổi khi đã có dòng dịch vụ ⇒ hiện câu «Bỏ các dịch vụ đã chọn rồi mới đổi điểm đến.» và không đổi; đổi khi trống ⇒ nạp lại danh mục với tham số mới; thân lưu mang `diemDen`.
  - «Chọn nhanh» và gợi ý nơi đón: địa điểm của điểm đến của đơn đứng trước, địa điểm khác vẫn có.
  - Trang đơn và dòng danh sách hiện nhãn điểm đến chỉ khi có từ hai.
  - Màn «Điểm đến»: thêm, sửa, bật, tắt; dòng mặc định có nhãn «Mặc định» và không có nút tắt; chỉ Quản trị hệ thống thấy lối vào.
  - `diemChonNhanh` nhận thêm điểm đến ưu tiên, giữ thứ tự cũ khi không truyền.
- [ ] **Bước 2–4:** chạy đỏ; viết (trang mới theo công thức c của `docs/CHANGE-GUIDE.md`); `npm run build:web`; `node --test src/goi-trang-nhe.test.ts` (vượt `TRAN_ORDERS` thì nới đúng số byte tăng trong mức đã duyệt); `npm run typecheck`. **Lưu.**

### Task 6: e2e, kịch bản Chrome, tài liệu

- [ ] **Bước 1: e2e** `tests/e2e/diem-den.mjs`: thêm điểm đến, nhóm, dịch vụ, bật; lập đơn cho điểm đến mới; đơn trộn bị từ chối; tạo chuyến và xếp chặng; tắt điểm đến; `audit-invariants` sạch. Mọi kịch bản e2e hiện có chạy nguyên, không sửa thân.
- [ ] **Bước 2: kịch bản Chrome** form đặt đơn, danh mục, điều phối ở hai trạng thái (một, hai điểm đến), khổ 390 và 1280; thêm dòng ở `docs/KICH-BAN-CHROME.md`.
- [ ] **Bước 3: tài liệu** (`docs/SYSTEM-DESIGN.md`, `docs/CHANGE-GUIDE.md` thêm công thức «mở một điểm đến mới», `docs/kernel-18.md` dòng 3 và 11, runbook), bảng tham chiếu, hướng dẫn, mục nhật ký thay đổi.
- [ ] **Bước 4:** gộp bản chính; MỘT lần `TMPDIR=$(mktemp -d) npm test`, MỘT lần `TMPDIR=$(mktemp -d) npm run test:e2e`. **Lưu.**

### Task 7: kiểm độc lập, đánh giá giao diện, lệnh cho chủ

- [ ] **Bước 1:** `nguoi-kiem-doc-lap` (kèm mã lần lưu), trần sửa cố ý sáu phép: (1) bỏ luật khớp điểm đến trong `dichVuVaChang`; (2) cho `for-order` bỏ qua tham số; (3) trả lại `'TXE'` viết cứng ở trigger X3; (4) bỏ kiểm điểm đến trong `kiemXep`; (5) cho `diemDenChonDuoc` hiện khi chỉ một điểm đến đang bật; (6) bỏ cột mới khỏi `orders_delivered_lock`, rồi khỏi `orders_trash_frozen_update`. Mỗi phép phải làm đúng một bài đã nêu đỏ.
- [ ] **Bước 2:** `nguoi-danh-gia-giao-dien`: màn «Điểm đến», form đặt đơn hai trạng thái, danh mục, điều phối.
- [ ] **Bước 3–5:** sửa; gửi chủ ảnh hai khổ, nêu riêng điều văn bản duyệt không nói tới; MỘT khối `npm run day-len`, nói rõ cần `npm run trien-khai` (có migration); cập nhật bảng việc.

## Nợ biết trước

- Xe, tài xế, nhân viên chưa gắn điểm đến; quyền chưa theo điểm đến (ADR-0010).
- Công nợ, sổ, nhật ký, kho vé chưa có bộ lọc điểm đến.
- Bất biến «đơn khớp điểm đến» chỉ ở mức cảnh báo và không soát đơn đã hoàn tất.
- Ảnh mẫu đối tác vẫn in số hỗ trợ chung của Công ty cho mọi điểm đến.
