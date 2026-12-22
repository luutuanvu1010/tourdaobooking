# Rà 1 — MÁY CHỦ: mọi đường API trả con số tiền của đơn (chỉ đọc mã, 22/12/2026)

Cây làm việc: `.claude/worktrees/error-check-root-cause-3d6bfe`, nhánh `claude/doi-ten-doi-tac-da-tra-du`, đỉnh `c28dd5916`.
Cách làm: chỉ đọc mã bằng grep / sed. KHÔNG chạy test, không chạy máy chủ, không đọc dữ liệu thật. Mọi dòng dưới đây là điều đọc thấy trong mã; chỗ suy đoán ghi «chưa chắc».
Không đề xuất sửa — chỉ báo cáo.

Ký hiệu tệp: `B/` = `src/modules/billing/`, `O/` = `src/modules/orders/`, `R/` = `src/modules/receipt/`, `S/` = `src/shared/`.
Ký hiệu số nhận: **BL** = bộ số bán lẻ (giá khách trả); **NỢ** = bộ số nợ đại lý (giá đại lý); **—** = 403/404 hoặc không có số.

---

## 0. Nền: ma trận quyền và hai hàm chọn đường

**Thứ tự cột của `row(...)`** (`S/permissions.ts:54-59`):
`SALES, ACCOUNTING, ADMIN, FIELD, PARTNER, SUPER_ADMIN, INTERN, DRIVER, DRIVER_PARTNER, HR, SALES_MANAGER (mặc định none), DATA_TRASH (mặc định none)`.
`can()` lấy HỢP các ô của mọi mã tài khoản giữ. SALES_MANAGER luôn đi kèm SALES (CLAUDE.md §1) nên ở mọi ô tiền dưới đây SALES_MANAGER = như SALES, trừ khi ghi riêng.

Các ô liên quan tiền (số dòng trong `S/permissions.ts`):

| Ô | SALES | ACC | ADMIN | FIELD | PARTNER | SUPER | INTERN | DRIVER | DRV_P | HR | dòng |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `order.view` | any | any | any | assigned | own | any | own | none | none | none | 112 |
| `money.view` | any | any | any | assigned | own | any | own | none | none | none | 113 |
| `contact.view` | any | any | any | assigned | ownOrAssigned | any | own | none | none | none | 115 |
| `order.terms.view` (hoa hồng của đơn) | any | any | any | assigned | own | any | own | none | none | none | 285 |
| `payment.receive` | own | any | any | assigned | own | any | own | none | none | none | 161 |
| `order.handover` («Khách đã trả đủ») | none | any | any | assigned | none | any | none | — | — | — | 197 |
| `order.complete` | none | any | none | none | none | any | none | — | — | — | 199 |
| `ledger.view` | own | any | own | own | none | any | own | none | none | none | 201 |
| `ledger.write` | none | any | none | none | none | any | none | — | — | — | 203 |
| `credit.limit.view` (xem hạn mức, xem phiếu công nợ) | none | any | any | none | none | any | none | — | — | — | 228 |
| `credit.own.view` | none | none | none | none | own | any | none | — | — | — | 252 |
| `dai-ly.nop.xem` | none | any | any | none | own | any | none | — | — | — | 180 |
| `dai-ly.nop.ghi-thay` | ownOrAssigned | any | none | none | none | any | none | — | — | — | 182 |
| `supply.terms.view` (giá vốn) | none | any | any | none | none | any | none | — | — | — | 279 |
| `partner.commission.view` (bảng mức) | any | any | any | none | none | any | none | — | — | — | 216 |

Cổng thô của router: `OFFICE_GATE = SALES, ACCOUNTING, ADMIN, SUPER_ADMIN` (`S/permissions.ts:607`); `ORDERS_GATE = SALES, ACCOUNTING, ADMIN, FIELD, PARTNER, SUPER_ADMIN, INTERN` (`:612`). DRIVER, DRIVER_PARTNER, HR không vào cổng `orders` / `office` ⇒ **không nhận số tiền nào của đơn ở mọi route dưới đây** (hai mã tài xế chỉ có route `…/cuoc-cua-toi*`, grep `total|conLai|daThu|phaiThu|soTien` trong `src/modules/van-chuyen/*.ts` ngoài test chỉ ra các tệp `tien-xe*`, `cuu-ho.ts` = tiền xe thuê, không phải tiền đơn).

**Hai hàm «chọn số nào gửi» cho đơn đại lý** (`S/no-doi-tac-ke-toan.ts`):
- `keToanThuan(who)` (`:13`): có ACCOUNTING và KHÔNG có SALES / SALES_MANAGER / ADMIN / SUPER_ADMIN / PARTNER / DRIVER_PARTNER.
- `duongSoDonDaiLy(who)` (`:26`): `ke-toan-thuan` | `nhan-vien` (không giữ PARTNER) | `doi-tac` (chỉ giữ PARTNER) | `cu` (tài khoản lai mã nội bộ + PARTNER).
- Nơi dùng (lệnh: `grep -rn "keToanThuan\|duongSoDonDaiLy" src web --include='*.ts' | grep -v test`): CHỈ ba chỗ máy chủ — `O/index.ts:2891` (`boTongDonDaiLy`), `B/index.ts:701` (balances), `B/index.ts:740` (unpaid-summary). Không route nào khác phân nhánh theo hai hàm này.

**«Đơn đại lý» là gì** (`O/gia-dai-ly.ts:59` và `:77-82`): bên đặt mang dấu đối tác (`donDoiTacSql` — đơn đã rời nháp đọc DẤU CHỤP, nháp đọc vai hiện tại, `O/thuong-mai-repo.ts:74-78`) HOẶC người lập HIỆN LÀ Đối tác thuần (`nguoiLapDoiTacThuan`, đọc quyền HIỆN TẠI của tài khoản, không chụp — `O/gia-dai-ly.ts:85-92`).

---

## 1. Bảng kê route có tiền

Cột «Vai nhận gì» tính cho **đơn đại lý ĐÃ XÁC NHẬN**. S = SALES (và SALES_MANAGER), A = ACCOUNTING thuần, AD = ADMIN, SA = SUPER_ADMIN, F = FIELD, P = PARTNER thuần, I = INTERN. DRIVER / DRIVER_PARTNER / HR: «—» ở mọi dòng (xem mục 0).

### 1A. Module billing (`B/index.ts`)

| # | Route; tệp:dòng | Trường tiền ← hàm | Cổng quyền | Vai nhận gì (đơn đại lý đã xác nhận) | Lệch |
|---|---|---|---|---|---|
| 1 | `GET /api/orders/:id/payments`; `B/index.ts:221` | `phaiThu, giamTru, daThu, conLai, du, chuaRo` ← `tienCuaDon` (`B/service.ts:489`) gọi `conLai()` (`B/rules.ts:113`) trên phải thu của `thongTinGiaoDon` (`O/hoan-tat.ts:36`) hoặc, đơn đã «Khách đã trả đủ», `phaiThuHienHanhNhieuDon` (`B/thay-lan-thu-repo.ts:12`). `banDangGiu`, `keToan.dangGiu[]` ← `soDuTheoBen(boNoPhanDinh(lines))` bỏ dòng `PHI_DUA_DON` (`B/service.ts:512, 548, 560`). `lyDoChuaGiao.cau` có thể mang **số nợ đại lý** ← `lyDoChuaGiaoDuoc` + `theoCongNoDaiLy` (`B/rules.ts:992, 1080`), số lấy từ `phieuCongNoCuaDon`. `mayGhiKhachDaTra` ← `phanMayGhi` (`B/rules.ts:1065`) = còn lại bán lẻ. `coc` (đơn huỷ) ← `cocCuaDon` → `soTienCoc` (`B/rules.ts:477`). `lanThu[].soTien` = số đã ghi. | cổng `orders`; `order.view` rồi `money.view` với `scopeXem = {ownerId, assigned, quanLyBenDat, laBenDat}` (`:228-235`). KHÔNG nhánh `keToanThuan`. Khối `keToan` chỉ khi `ledger.write` (`nguoiGoi`, `:128`). Số nợ trong câu lý do: Đối tác chỉ ở đơn mở được phiếu (`phieuDaiLyChoNguoiXem`, `:204-213`); người nội bộ: mọi người qua `money.view`. | S, AD, SA, F (đơn phụ trách), I (đơn mình lập): **BL** (+ câu có số NỢ khi đơn chưa giao, còn thiếu cả hai bộ). **A: BL** (+ khối `keToan`). **P** (đơn mình lập / đứng tên mình / tổ chức mình quản lý): **BL** + `banDangGiu` (+ câu số NỢ nếu mở được phiếu). | (iii)-1, (i)-4 |
| 2 | `POST /api/ledger/balances`; `B/index.ts:675` | `balances[id].{phaiThu,daThu,conLai,du,chuaRo}` ← `tienNhieuDon` (`B/service.ts:612`). `noDoiTac[id].{no, thuHoTienMat}` ← `congNoNhieuDon` (`B/cong-no-dai-ly.ts:34`) → `tinhConLai` (`B/rules.ts:1208`), `thuHoTienMat` (`B/rules.ts:1161`); nhãn ← `nhanNoDoiTac` (`S/no-doi-tac-ke-toan.ts:33`). | cổng `orders`; từng đơn `order.view` + `money.view` theo phạm vi đơn (`:688-695`). Nhánh `duongSoDonDaiLy` (`:701-717`): `ke-toan-thuan` luôn NỢ; `nhan-vien` NỢ khi có thêm `order.terms.view` trong phạm vi đơn, trừ khi thân gửi `banLe: true`; `doi-tac` NỢ ở đơn đã xác nhận mở được phiếu (`xemDuocPhieuCongNo`); `cu` đường cũ. | **A: NỢ** (không bao giờ BL). S, AD, SA, F, I: **NỢ** mặc định; gửi `banLe:true` ⇒ **BL**. **P: NỢ** ở đơn mở được phiếu; đơn khác ⇒ **BL**. Tài khoản lai (nội bộ + PARTNER): **BL**. Đơn đại lý NHÁP / ĐÃ HUỶ: người đi đường NỢ không nhận số nào (`:698-699`); riêng `doi-tac` vẫn nhận BL cho nháp / huỷ (`:709-716` chỉ đưa đơn `confirmed` vào tập `daiLy`). | (iii)-2 |
| 3 | `GET /api/ledger/unpaid-summary`; `B/index.ts:733` | `count, total, earliestDate` ← `donDangThuTien` (`O/hoan-tat.ts:70`) + `tienNhieuDon`, cộng `conLai` BÁN LẺ từng đơn (`:742-750`). | cổng `orders`; `order.view` + `money.view` KHÔNG ngữ cảnh (= any). Nhánh `keToanThuan` (`:740`): bỏ HẲN đơn đại lý. | S, AD, SA: **BL** (cộng cả còn lại bán lẻ của đơn đại lý). **A: không số nào của đơn đại lý** (đơn đại lý rơi khỏi cả `count` lẫn `total`; nợ đại lý KHÔNG được cộng thay). F, P, I: — (403). | **(ii)-1** (đã biết, xác nhận lại) |
| 4 | `GET /api/ledger/mine` («Sổ của tôi»); `B/index.ts:755` | `dangGiu, khoanPhanDinh, dong[].{soTien, soDu}` ← `soCuaToi` (`B/service.ts:1258`) cộng TỪNG dòng sổ của hồ sơ, tách bằng `congVaoTach` / `tachKhoanPhanDinh` (`B/rules.ts:902-913`). | cổng `staff`; `ledger.view` own. | S, A, AD, SA, F, I: tiền CHÍNH MÌNH đang giữ (mọi đơn, mọi loại dòng kể cả phí đưa đón và hoa hồng). P: — (403, ô none). | (i)-4 |
| 5 | `GET /api/ledger` («Sổ công nợ»); `B/index.ts:762` | `soDu[].dangGiu`, `tongDangGiu, tongCongTyNo, tongPhanDinh`, `choXacNhan[].soTien`, `chuaRo[].soTien` ← `soCongNo` (`B/service.ts:1299`), số dư đọc view (`balancesWithOwner`) rồi `tachSoDu`. | cổng `office`; `ledger.view` any. | A, SA: số dư sổ theo BÊN (không theo giá đại lý, không theo bán lẻ — là tiền đang giữ ròng trên dòng sổ). Vai khác: —. | **(i)-3** |
| 6 | `GET /api/ledger/ben/:partyId`; `B/index.ts:792` | `soDu` (view `balanceOfParty`), `dangGiu/congTyNo/khoanPhanDinh.{don[].soTien, tong}`, `congCacDon`, `lech` ← `soCongNoBen` (`B/service.ts:1325`) + `nhomDonCuaBen` (`B/rules.ts:933`). | `ledger.view` any; chặn `holdsPartner`. | A, SA (không lai Đối tác). | (i)-3, (i)-4 |
| 7 | `GET /api/ledger/coc`, `/coc/doi-chieu`, `/coc/dem`; `B/index.ts:804-812` | số cọc đơn huỷ ← `danhSachCoc`, `doiChieuCoc`, `demCoc` (`B/coc.ts:419-460`) → `soTienCoc` (`B/rules.ts:477`). | `ledger.view` any. | A, SA. | — |
| 8 | `GET /api/ledger/khoan-nop-cho`; `B/index.ts:490` | `ds[].soTien`, `khachDaTraKem` ← số ĐÃ LƯU của khoản nộp (`nopChoTatCa`). | `dai-ly.nop.xem` không ngữ cảnh; chặn `holdsPartner`. | A, AD, SA. | (v) số đã lưu lúc đại lý khai |
| 9 | `GET /api/ledger/adjustment-requests`; `B/index.ts:949` | số tiền yêu cầu điều chỉnh ← `danhSachYeuCau` (số đã lưu). | `ledger.write` hoặc `ledger.adjust.approve`; chặn `holdsPartner`. | A, AD, SA. | — |
| 10 | `GET /api/ledger/phan-dinh`; `:1005` — `GET /api/ledger/phan-dinh-cua-toi`; `:1059` | số tiền phiếu phân định ← `danhSachPhanDinh`, `khoanCuaToi` (`B/phan-dinh.ts`). | (a) `attribution.request` / `attribution.decide` / `ledger.write`, chặn `holdsPartner`; (b) `ledger.view` own. | (a) A, AD, SA; (b) như dòng 4. | — |
| 11 | `GET /api/ledger/ky`; `B/index.ts:1295` | bảng kiểm khoá tháng: `amount`, `soDuCuoiThang` ← `kySoResponse` (`B/service.ts:1351`), `soDuTheoBenTaiNgay`. | `ledger.view` any. | A, SA. | — |
| 12 | `GET /api/tra-sau/han-muc`; `B/index.ts:1077` | `hanMuc` (đã lưu), `dangNo` = `tongHanMuc`, `dangNoDichVu`, `soDonNo…` ← `noCacBenDat` (`B/tra-sau.ts:47`) → `congNoNhieuDon(...).no`. **`conDuocDung` = `Math.max(0, h.hanMuc - n.tongHanMuc)` tính NGAY TRONG ROUTE** (`:1088`). | cổng `office`; `credit.limit.view`; chặn `holdsPartner`. | A, AD, SA: **NỢ** (đã kẹp ≥ 0, đơn huỷ = 0, CHỈ đơn Trả sau). | (i)-5, (iii)-3 |
| 13 | `GET /api/tra-sau/han-muc/:partyId` (`:1107`) và `/don` (`:1095`) | như dòng 12; `don[].no` ← `noCuaBenDat`. `conDuocDung` tính trong route (`:1115`). | như 12. | A, AD, SA: NỢ. | (i)-5 |
| 14 | `GET /api/tra-sau/cua-toi`; `B/index.ts:1245` | `hanMuc, dangNo, dangNoDichVu, conDuocDung, don[].no` ← `hanMucHieuLuc` + `noCuaBenDat`; `conDuocDung` tính trong route (`:1250`). | cổng `orders`; `credit.own.view` own; hồ sơ lấy từ phiên. | **P: NỢ** (kẹp ≥ 0, chỉ đơn Trả sau) + **thấy `hanMuc`**. SA (ô any, hồ sơ của phiên). Vai khác: —. | (i)-5; «chưa chắc»-1 |
| 15 | `GET /api/tra-sau/con-duoc-dung`; `B/index.ts:1265` | `conDuocDung` (tính trong route, `:1290`), `coDonQuaHan`. | cổng `orders`; `order.create`. Đối tác bị ép về hồ sơ / tư cách của phiên. | S, AD, SA, I, P: hạn mức còn lại của bên đặt đang chọn (NỢ làm nền). A, F: — (không `order.create`). | (i)-5 |
| 16 | `GET /api/tra-sau/chinh-sach-duyet` (`B/duyet-tra-sau-route.ts:23`), `GET /api/tra-sau/goi-y` (`B/index.ts:1184`), `GET /api/tra-sau/dich-vu` (`B/tra-sau-dich-vu-route.ts:71`), `GET /api/kenh-thu-doi-tac` (`:1221`) | số CẤU HÌNH (trần, gợi ý hạn mức), không phải tiền của đơn. | `credit.approval_policy.view` / `credit.limit.view` / `credit.service_rule.view` / `billing.partner_channel.view`. | A, AD, SA (+ SALES_MANAGER ở chính sách duyệt). | — |
| 17 | `GET /api/orders/:id/nhap-ke-toan`; `B/index.ts:640` | KHÔNG có số tiền (chỉ dấu đã nhập). | `accounting.entry.view`. | — | — |

Route GHI của billing (`POST …/payments`, `/khoan-nop*`, `/coc/*`, `/delivered`, `/completed`, `/ledger/settlements|refunds|adjustments|…`): trả `{ ok }` + `Location` theo các chỗ đã đọc (`:487, :631…`); **chưa đọc hết thân phản hồi của từng route ghi** — không khẳng định «không route ghi nào trả số».

### 1B. Module orders

| # | Route; tệp:dòng | Trường tiền ← hàm | Cổng quyền | Vai nhận gì | Lệch |
|---|---|---|---|---|---|
| 18 | `GET /api/orders` (danh sách); `O/index.ts:1574` | `orders[].total` ← `listOrders` → `toSummaryDtos` (`O/repository.ts:550`) → `computeEffectiveMoney` (`:1561`). Cờ `xemPhieu` (không phải số). | ba nhánh any / own / assigned của `order.view` + `money.view` + `contact.view` (`:1583-1591`). Nhánh `keToanThuan`: `boTongDonDaiLy` (`:1694`, hàm ở `:2890`) bỏ `total` của đơn đại lý. | S, AD, SA, F, P, I: **BL** (`total`). **A: không có `total`** (số nợ lấy ở dòng 2). | (iii)-1 |
| 19 | `GET /api/orders/dashboard` (Trang chủ); `O/index.ts:1383` | `today/tomorrow/dayAfter[].total` ← `chuyenDonTrongNgay` → `toSummaryDtos`; `revenueWeek.{total, daily[].total}` ← `getDashboard` (`O/repository.ts:872`), cộng `total` hiện hành của đơn do CHÍNH người xem lập. | `order.view` + `money.view` + `contact.view` KHÔNG ngữ cảnh. `boTongDonDaiLy` cho ba ngày «Chuyến đón» (`:1389`). `revenueWeek` KHÔNG qua bộ lọc nào. | S, AD, SA: **BL**. **A: «Chuyến đón» không `total`** ở đơn đại lý; `revenueWeek` = 0 trong thực tế vì Kế toán không lập đơn. F, P, I: — (403). | (ii)-2 |
| 20 | `GET /api/orders/:id` (chi tiết); `O/index.ts:1823` | `order.{subtotal, discount, total, giamGiaHieuLuc, declaredDeposit, phiDuaDon…}`, giá từng dòng ← `loadOrderView` (`effectiveMoney`). `traSau.no` ← `traSauTrenDon` (`:1217`) → `traSauCuaDon` (`B/tra-sau.ts:85`) → `congNoNhieuDon`. `canhBaoGiamGia.vuot` ← `canhBaoGiamGiaDon` + `tongHoaHongDon` (`O/thuong-mai.ts:151`). | `order.view`, `money.view`, `contact.view` với `scopeXem` (`:1849, 1863`). **KHÔNG có nhánh `keToanThuan`**; `dtoBenDat` (`:338`) chỉ che tên bên đặt. | Mọi vai xem được đơn (S, A, AD, SA, F phụ trách, P của mình / đứng tên mình, I của mình): **BL đầy đủ** (+ `traSau.no` = NỢ kẹp ≥ 0 nếu đơn Trả sau). | **(iii)-1** |
| 21 | `GET /api/orders/:id/thuong-mai` (khối «Phần đối tác»); `O/index.ts:2789` | từng dòng `thanhTien, hoaHong, giaDaiLy`; `tong.{thanhTien, hoaHong, giaDaiLy}`; `phiDon`; **`traCongTy`** ← `dungThuongMai` (`O/thuong-mai.ts:157`) + `tinhDongDoiTac` (`S/hoa-hong-dong.ts:65`) + `soTraCongTy` (`S/phi-ben-dat.ts:33`). Văn phòng có thêm `muc`, `nhaCungCap.giaVon` (chỉ `supply.terms.view`). | `order.view` + `order.terms.view` theo đơn; luật `cheDoThuongMai` (`O/thuong-mai.ts:101`): tài khoản giữ PARTNER chỉ đơn CHÍNH MÌNH LẬP và người hưởng là mình / tổ chức mình quản lý, khác ⇒ 404. | S, A, AD, SA, F (phụ trách), I (đơn mình): DTO văn phòng — thành tiền BL từng dòng + hoa hồng + giá đại lý + `traCongTy` (TỔNG phải trả, chưa trừ đã thu). **P: DTO hẹp** cùng các số trên (không tỷ lệ) — NHƯNG chỉ ở đơn chính mình lập; đơn nhân viên lập đứng tên mình ⇒ 404. | **(i)-1**, (iii)-4 |
| 22 | `POST /api/orders/tinh-thu` (tính thử, chỉ đọc); `O/index.ts:1447` | như dòng 21 cho đơn CHƯA lưu ← `dungTinhThu` (`O/tinh-thu.ts:27`). | `order.create` + `holdsPartner`. | P (và tài khoản lai). | (v): theo bảng mức HÔM NAY, chưa chụp |
| 23 | `GET /api/orders/cho-xac-nhan`; `O/xac-nhan-route.ts:181` | `don[].tong` ← `o.total` của `findOrder` (`:198`). | `order.confirm.review` (S, AD, SA). | S, AD, SA: BL của đơn đang chờ (nháp). | — |
| 24 | `GET /api/dispatch/mine` («Việc của tôi»); `src/modules/dispatch/index.ts:253` | `assignments[].total` ← `getMyAssignments` (`O/index.ts:1130`). | cổng `staff`; `contact.view` + `money.view` với `{assigned:true}`. | S, A, AD, SA, F: **BL**. P, I: — (403). Không nhánh `keToanThuan`. | (iii)-1 |
| 25 | `GET /api/orders/pool` (`O/index.ts:1406`), `/chua-co-ban-hang` (`O/xac-nhan-route.ts:208`), `/thung-rac` (`O/thung-rac-route.ts:78`), `/dem-nhap`, `/nguoi-lap`, `/:id/passengers` | KHÔNG có số tiền (đã đọc thân DTO ở các dòng nêu). | — | — | — |

### 1C. Module receipt (`R/index.ts`)

| # | Route; tệp:dòng | Trường tiền ← hàm | Cổng quyền | Vai nhận gì | Lệch |
|---|---|---|---|---|---|
| 26 | `GET /api/orders/:id/receipt` (biên nhận); `R/index.ts:34` | `subtotal, discount, total` (từ `donChoBienNhan`), `daTra, conLai, giamTru` ← `soTienBienNhan` (`B/index.ts:1336`) → `tienNhieuDon`; `phan[].{daTra, conLai}` ← `chiaPhanBienNhan` (`R/rules.ts:49`); `huy.*` ← `cocChoBienNhan` → `soTienCoc`. | `order.view` + `money.view` + `contact.view` với `scopeXem`. Không nhánh `keToanThuan`. | Mọi vai xem được đơn: **BL** (giấy gửi khách). | (iii)-1 |
| 27 | `GET /api/orders/:id/qr-thanh-toan`; `R/index.ts:59` | `qr.{soTien, conLai}` ← `soTienChoQr` (`B/index.ts:1342`) → `tienNhieuDon`; kiểm `kiemSoTienQr` (`R/rules.ts:191`). | `order.view` + `money.view`. Tài khoản Đối tác (`laTaiKhoanDoiTac`) ⇒ `{coQr:false}` (`:76`); đơn dấu Tắt ADR-0178 ⇒ `{coQr:false}` (`:78`). | S, A, AD, SA, F, I: **BL còn lại**. **P: không số** (dùng phiếu công nợ). | — |
| 28 | `GET /api/orders/:id/cong-no-dai-ly` (phiếu công nợ); `R/index.ts:93` | `phieu.{dong[].giaDaiLy, tong, daThu, conLai}`, `hanTra`, QR số = `tran` ← `soNopCuaDon` (`B/khoan-nop.ts:65`) → `phieuCongNoCuaDon` → `congNoNhieuDon`; `tran` ← `tranNop` (`S/cong-no-dai-ly.ts:45`); `nopCho`, `congTyCho`; `khachDaTra` = còn lại BÁN LẺ (`B/khoan-nop.ts:72`), chỉ gửi khi được ghi khoản nộp; `khoan[]` (khoản nộp đã lưu). DTO: `dungPhieuCongNo` (`R/rules.ts:223`). | `order.view` rồi `xemDuocPhieuCongNo` (`S/cong-no-dai-ly.ts:22`: `credit.limit.view` cho nội bộ; Đối tác = bên đặt / người tổ chức) HOẶC `lamThayBenDat` (`dai-ly.nop.ghi-thay`). Chỉ đơn đã xác nhận. | **A, AD, SA: NỢ đủ**. **P** (bên đặt, người quản lý tổ chức, thành viên trên đơn mình lập): **NỢ đủ**. **S**: chỉ khi làm thay được (đơn mình lập / phụ trách VÀ đối tác không tự ghi được) ⇒ NỢ; còn lại 403. **F, I: —** (403). | (iii)-5 |

### 1D. Module khác

| # | Route; tệp:dòng | Trường tiền | Cổng quyền | Ghi chú |
|---|---|---|---|---|
| 29 | `POST /api/ve/quet` (quét vé); `src/modules/ve-dien-tu/index.ts:1034`, câu ở `:1081` | câu «Đơn chưa thu đủ, còn thiếu X đ» với **X = `max(0, don.tien.phaiThu − don.tien.daThu)` tính NGAY TRONG ROUTE**; `tien` ← `tienDonVe` (`B/dat-coc.ts:44`), trong đó `daThu` ĐÃ TRỪ tiền người lập / bên đặt còn giữ và khoản chờ xác nhận. | `ve.quet.*`; số chỉ hiện khi `money.view` trên đơn (`xemTien`, `src/index.ts:939`). | **(i)-2** |
| 30 | `GET /api/ve/don/:orderId`; `ve-dien-tu/index.ts:787` | KHÔNG số tiền; chỉ cờ `thuDu`, `choDoiTacNop`, `nguoiLapCamTien`, `traSauQuaHan` suy từ `tienDonVe`. | `order.view` + (`isOffice` hoặc `ve.cap.send`). | cờ dẫn xuất từ tiền |
| 31 | `GET /api/van-chuyen/chuyen/:id/chi-phi`, `GET /api/van-chuyen/chi-phi`; `van-chuyen/index.ts:1269, 1351` | chi phí XE THUÊ của chuyến (không phải tiền đơn). | `transport.cost.view` (A, AD, SA). | ngoài hai bộ số của đơn |
| 32 | `GET /api/pricing/hoa-hong*`, `/muc-ta*`, `/ho-so/:id/hoa-hong`, `/cung-ung`, `/phi-don*` (`src/modules/pricing/index.ts:653…1385`, `phi-don-route.ts`) | BẢNG MỨC / tỷ lệ / phí (cấu hình), không phải tiền của một đơn. | cổng `office` / `admin` + ô `partner.commission.*`, `supply.terms.*`. | **chưa đọc từng route** của pricing; chỉ xếp loại theo tên và chú thích |
| 33 | Thông báo, Bảng tin, trợ lý Mai | Lệnh: `grep -rlE 'total\b|conLai|daThu|phaiThu|soTien|amount|tienNhieuDon|congNo|money|dongTien|hoaHong' src/modules/{thongbao,bangtin,tro-ly}` ⇒ thongbao: không tệp nào; bangtin: không tệp nào; tro-ly: chỉ `conLai` của TRẦN CHI PHÍ AI (`tro-ly/index.ts:44-52`), `grep "orders\|billing\|v_ord\|v_bil" src/modules/tro-ly/*.ts` không ra dòng đọc đơn. Tin nhắc hạn trả sau chỉ ghi chữ «Nhắc hạn trả sau», không số (`B/tra-sau-nhac.ts:44-46`). | — | Không thấy số tiền của đơn. «chưa chắc»: tin đổi đơn dựng từ `audit_log.detail` (`thongbao/repository.ts:33-36`) — chưa rà hết mọi chuỗi `detail` trong kho. |

---

## 2. Các chỗ LỆCH (đánh số để trang ghép dùng lại)

### Loại (i) — cùng một khái niệm, hai hàm khác nhau

**(i)-1 «Tổng đối tác phải trả Tour Đảo» có hai công thức.**
- Khối «Phần đối tác» (dòng 21, 22): `traCongTy = soTraCongTy(tong.giaDaiLy, phiDon)` (`O/thuong-mai.ts:167`). Còn MỘT dòng thiếu mức ⇒ `tong.giaDaiLy = null` ⇒ `traCongTy = null` (`O/thuong-mai.ts:159-164`).
- Phiếu công nợ (dòng 28, 2, 12-14): `tong = g.tong + suaHoaHong` (`B/cong-no-dai-ly.ts:74`), trong đó dòng thiếu mức tính THEO GIÁ BÁN LẺ (`giaDaiLy: t.giaDaiLy ?? t.thanhTien`, `O/gia-dai-ly.ts:51`) và cộng thêm phần sửa hoa hồng sau «Khách đã trả đủ» lấy từ sổ (`B/cong-no-dai-ly.ts:71-74`).
- Hệ quả đọc được từ mã: cùng một đơn, khối «Phần đối tác» có thể không có số (null) hoặc thiếu phần `suaHoaHong`, trong khi phiếu công nợ có số. Chú thích mã tự nói «cùng số Phiếu công nợ» (`O/thuong-mai.ts:165`) — chỉ đúng khi đủ mức và chưa có điều chỉnh hoa hồng sau giao. Bài `src/cong-no-dai-ly.test.ts` được nêu là khoá trùng (`O/gia-dai-ly.ts:3`) — **chưa chạy, chưa đọc bài đó**.

**(i)-2 «Còn thiếu» ở màn quét vé là công thức thứ ba.** `ve-dien-tu/index.ts:1081` tự trừ `phaiThu − daThu` trong route, với `daThu` của `tienDonVe` (đã trừ tiền chưa về công ty — `B/dat-coc.ts:61, 67, 84`). Số này khác `conLai` bán lẻ của `conLai()` (dòng 1, 2) và khác «Công nợ còn lại». Với đơn đại lý nó vẫn so theo giá BÁN LẺ.

**(i)-3 Màn «Sổ công nợ» của Kế toán (dòng 5, 6) không dùng hàm «Công nợ đại lý».** `soCongNo` / `soCongNoBen` đọc số dư trên DÒNG SỔ (tiền đang giữ ròng), còn «Công nợ còn lại» của đối tác tính ở `congNoNhieuDon` từ giá đại lý chụp + khoản thu. Trước «Khách đã trả đủ», sổ chưa có dòng hoa hồng / giá đại lý (dòng thương mại sinh ở phiếu «Đã giao» — `sinhPhieuDaGiao`, `B/rules.ts:799`), nên số dư một đối tác ở «Sổ công nợ» ≠ tổng «Công nợ còn lại» các đơn của đối tác đó. **Không có route nào trả «tổng công nợ đại lý của một đối tác trên mọi đơn»**: `/api/tra-sau/han-muc*` chỉ cộng đơn Trả sau (`donTraSauCuaCacBen`, `B/tra-sau.ts:48`) và bỏ đơn có nợ ≤ 0 (`:53`). «chưa chắc» nhãn trên giao diện của hai màn này (ngoài phạm vi máy chủ).

**(i)-4 «Tiền đang giữ chưa nộp về công ty» có bốn tập dòng khác nhau.**
- Trang đơn (`banDangGiu`, `keToan.dangGiu`): mọi dòng trừ `ATTRIBUTION` và `PHI_DUA_DON` — CÓ tính dòng hoa hồng / giá vốn (`B/service.ts:511-512`).
- «Công nợ đại lý» (`conGiu`): bỏ bốn loại `HOA_HONG, GIAM_GIA_BEN_DAT, GIA_VON, PHI_DUA_DON` (`B/rules.ts:33`, `B/cong-no-dai-ly.ts:67`) rồi qua `soChuaVeCongTy` (`B/rules.ts:169`).
- «Sổ của tôi» và chi tiết một bên (`soCuaToi`, `nhomDonCuaBen`): MỌI dòng, kể cả `PHI_DUA_DON` (rơi vào `khac`, `B/rules.ts:908-913`), chỉ tách khoản phân định.
- «Sổ công nợ» danh sách: view số dư trừ khoản phân định (`tachSoDu`, `B/service.ts:1286`).
- Cọc Trả sau (`cocConGiu`): `soKhaiChuaNop` trên mọi dòng trừ `PHI_DUA_DON` (`B/rules.ts:145-160`).
Hệ quả: Kế toán mở trang đơn thấy «còn X chưa nộp» của một đối tác (không gồm phí đưa đón), mở «Sổ công nợ» → chi tiết bên đó thấy số của cùng đơn CÓ gồm phí đưa đón. Mã có chú thích đây là chủ ý của ADR-0251 Q3.2 (`B/service.ts:511`).

**(i)-5 «Hạn mức còn lại» không có hàm nguồn.** Biểu thức `Math.max(0, h.hanMuc - no.tongHanMuc)` chép tay ở BỐN route (`B/index.ts:1088, 1115, 1250, 1290`). Cổng thật khi lưu / xác nhận là `quyetTraSau` qua `kiemTraSau` (`B/tra-sau.ts:127-152`) và xét đơn mới theo `soTienDon: d.total` = TỔNG BÁN LẺ của đơn (`O/tra-sau-cong.ts:43, 58`), trong khi nợ đang có (`noHanMuc`) tính theo giá đại lý. Chú thích mã nói cố ý «chỉ chặt hơn» (`B/tra-sau.ts:133-134`). Hệ quả đọc được: «còn được dùng» hiển thị có thể ≥ số thật sự đặt thêm được theo giá đại lý nhưng cổng lại so bằng số bán lẻ.

**(i)-6 «Đã thu / đã trả» có bốn định nghĩa.** (a) bán lẻ: `conLai().daThu` = mọi khoản thu còn hiệu lực trừ hoàn (`B/rules.ts:113-124`); (b) nợ đại lý: `tinhConLai().daThu` = tiền ĐÃ VỀ công ty + phí đã nộp (`B/rules.ts:1208-1211`); (c) cọc đơn huỷ: `soTienCoc().daTra` = bỏ khoản đang đối chiếu (`B/rules.ts:487-489`); (d) mở vé: `tienDonVe().daThu` (`B/dat-coc.ts:44`). Mỗi cái ra ở route riêng (dòng 1/2/26, 28/2, 1/7/26, 29/30).

### Loại (ii) — vẫn cộng số bán lẻ cho đơn đại lý trong khi nơi khác đã theo nợ

**(ii)-1 `GET /api/ledger/unpaid-summary` (ô «Còn thiếu tiền» Trang chủ) — xác nhận lại.** `B/index.ts:740-750`: với Bán hàng, Quản lý bán hàng, Quản trị, Toàn quyền, ô cộng `conLai` BÁN LẺ của đơn đại lý; với Kế toán thuần đơn đại lý bị bỏ hẳn, KHÔNG thay bằng «Công nợ còn lại». Trong khi cột «Còn thu» của danh sách (dòng 2) đã gửi số nợ cho cùng những người này từ ADR-0279 Đ3. Hai màn cùng một người, cùng tập đơn, hai nền số.

**(ii)-2 `revenueWeek` («Doanh thu của tôi») ở `GET /api/orders/dashboard`.** `O/repository.ts:917-931` cộng `total` hiện hành (bán lẻ) của mọi đơn đã xác nhận do người xem lập, kể cả đơn đại lý; không qua `boTongDonDaiLy`. «chưa chắc» có chủ ý (chú thích gọi là «giá trị đơn, không phải số còn phải thu», `O/repository.ts:913`).

**(ii)-3 `GET /api/dispatch/mine`** (dòng 24): `total` bán lẻ cho mọi đơn đang phụ trách, không lọc đơn đại lý, không nhánh Kế toán thuần. (Với «Việc của tôi», chủ đã chọn 3a giữ số bán lẻ — `B/index.ts:699-700` — nên đây là nhất quán với lựa chọn đó; chỉ lệch ở chỗ Kế toán thuần gọi route này vẫn nhận `total` bán lẻ.)

**(ii)-4 Cổng mở vé và câu quét vé** (dòng 29, 30) vẫn đòi «khách đã trả đủ theo giá BÁN LẺ» cho đơn đại lý trước khi xét nợ (`B/dat-coc.ts:71, 88`: `t.daThu < t.phaiThu` ⇒ giữ khoá), trong khi bước «Khách đã trả đủ» đã theo «Công nợ còn lại» (ADR-0279 Đ1, `B/rules.ts:1049-1054`).

### Loại (iii) — hai vai xem cùng một đơn, cùng nhãn, hai con số

**(iii)-1 Kế toán thuần: bị cắt số bán lẻ ở 3 route nhưng vẫn nhận đủ ở 5 route khác.** Cắt: `GET /api/orders` (`total`), `GET /api/orders/dashboard` (ba ngày «Chuyến đón»), `POST /api/ledger/balances`. KHÔNG cắt: `GET /api/orders/:id` (`subtotal/discount/total` và giá từng dòng — `O/index.ts:1920-1921`, `dtoBenDat` chỉ che tên), `GET /api/orders/:id/payments` (`phaiThu/daThu/conLai` bán lẻ), `GET /api/orders/:id/receipt`, `GET /api/orders/:id/qr-thanh-toan`, `GET /api/dispatch/mine`. Tức «Kế toán thuần không xem giá đối tác bán cho khách» (ADR-0226) chỉ đúng ở màn danh sách, không đúng ở trang đơn.

**(iii)-2 Cột «Còn thu» của danh sách (dòng 2) — cùng đơn đại lý đã xác nhận:** Kế toán thuần, nhân viên, Đối tác-mở-được-phiếu nhận NỢ; tài khoản lai (nội bộ + PARTNER, đường `cu`) và Đối tác không mở được phiếu của đơn đó nhận còn lại BÁN LẺ trong cùng khoá `balances[id].conLai`. Đơn đại lý nháp / đã huỷ: nhân viên không nhận số nào, Đối tác thuần vẫn nhận số bán lẻ (`B/index.ts:709-718`).

**(iii)-3 «Nợ» của cùng một đơn: giữ dấu ở phiếu, kẹp ≥ 0 ở Trả sau.** Phiếu công nợ và `noDoiTac.no` giữ dấu âm = «Tour Đảo cần trả lại đối tác» (`B/cong-no-dai-ly.ts:84-88`, `S/no-doi-tac-ke-toan.ts:33`); `traSau.no` ở trang đơn, `don[].no` ở «Trả sau của tôi» và ở màn hạn mức là `Math.max(0, conLai)`, đơn huỷ = 0 (`B/cong-no-dai-ly.ts:88`), đơn có nợ ≤ 0 không vào danh sách (`B/tra-sau.ts:53`). Chủ ý ghi ở ADR-0168 Đ3 (theo chú thích). Đối tác đã nộp dư: phiếu báo số âm, «Trả sau của tôi» im lặng.

**(iii)-4 Khối «Phần đối tác» (dòng 21): Đối tác chỉ thấy ở đơn CHÍNH MÌNH LẬP.** Luật 1 của `cheDoThuongMai` (`O/thuong-mai.ts:106`) trả 404 cho tài khoản giữ PARTNER khi đơn không do mình lập — kể cả đơn nhân viên lập ĐỨNG TÊN mình (ADR-0271 cho xem đơn và mở phiếu công nợ ở các đơn đó). Ở đơn ấy đối tác thấy phiếu công nợ (NỢ) nhưng không thấy bảng hoa hồng từng dòng; văn phòng thì thấy cả hai.

**(iii)-5 Bán hàng / HDV / Thực tập nhận số «Công nợ còn lại» qua dòng 1 và 2 nhưng KHÔNG mở được phiếu công nợ (dòng 28)** — trừ Bán hàng ở ca làm thay. Họ có con số cuối mà không có phần giải thích (Tổng công nợ, Đã thu, khoản chờ). Đúng theo `xemDuocPhieuCongNo` (`S/cong-no-dai-ly.ts:19-26`) và ADR-0279 Đ3 «mọi vai»; ghi lại vì hai luật «ai xem nợ» không trùng tập người.

**(iii)-6 Câu lý do giữ «Khách đã trả đủ» (dòng 1):** người có `phieuDaiLy` nhận «Đối tác còn nợ Tour Đảo X» (X = nợ đại lý, `S/cong-no-dai-ly.ts:57`); tài khoản giữ PARTNER không mở được phiếu của đơn nhận câu cũ «Còn thiếu Y» với Y = còn lại BÁN LẺ (`B/rules.ts:1055-1058`). Cùng ô «đang giữ vì…», hai số.

### Loại (iv) — số tính ngoài hàm nguồn / ở trình duyệt

Máy chủ (tính trong thân route thay vì trong hàm luật):
- `conDuocDung` ở bốn route (xem (i)-5).
- «còn thiếu» ở quét vé (xem (i)-2).
- `congTyCho` cộng trong `congNoNhieuDon` (`B/cong-no-dai-ly.ts:86`) và `nopCho` cộng trong `soNopCuaDon` (`B/khoan-nop.ts:68`) — trong hàm của billing, không phải route (ghi cho đủ).

Trình duyệt (lướt nhanh, KHÔNG phải phạm vi chính; lệnh: `grep -rnE "\b(phaiThu|conLai|daThu|dangNo|hanMuc|no|total|soTien|thuHoTienMat)\b\s*[-+]" web --include='*.ts'`):
- `web/order.ts:1150` — `tienMat = d.soTien - d.choXacNhan` (tách «đang giữ» thành tiền mặt / chờ xác nhận).
- `web/to-chuc.ts:161`, `web/tra-sau-cua-toi.ts:19`, `web/o-tra-sau.ts:63, 110` — `r.dangNo + r.dangNoDichVu` (tổng nợ cộng ở trình duyệt; máy chủ có `NoBenDat.tong` nhưng không gửi — `B/tra-sau.ts:27`).
- `web/phan-dinh.ts:189` — `Math.max(0, t.daThu - pd.soTien)` (số gợi ý trong ô nhập).
- `NoDoiTacDto`: hợp đồng ghi «số hiện là |no|» (`S/contracts.ts:3069`) — trị tuyệt đối lấy ở giao diện, nhãn do máy chủ chọn.
Chưa rà toàn bộ `web/` — phần này cần người rà giao diện xác nhận.

### Loại (v) — số có thể cũ / bản chụp

| Số | Bản chụp lúc nào | Chỗ đọc |
|---|---|---|
| Mức hoa hồng, người hưởng, nhà cung cấp của từng dịch vụ | lúc XÁC NHẬN đơn (hoặc lần ghi mức tay sau cùng) — bản `chup` | `O/gia-dai-ly.ts:1-3`, `O/thuong-mai.ts:58-60` |
| Thành tiền / số khách dùng để nhân mức | HIỆN HÀNH (đã áp sửa số khách) — không chụp | `O/gia-dai-ly.ts:42-49` |
| Phải thu của đơn đã «Khách đã trả đủ» | `due_snapshot` lúc bấm bước đó, trừ giảm trừ đã phân định (view `v_bil_phai_thu_hien_hanh`) | `B/thay-lan-thu-repo.ts:8-16` |
| Dấu «đơn đối tác» của đơn đã rời nháp | chụp lúc rời nháp (`donDoiTacSql`) | `O/thuong-mai-repo.ts:74-78` |
| «Người lập là Đối tác thuần» (vế hai của «đơn đại lý») | KHÔNG chụp — đọc quyền HIỆN TẠI của tài khoản người lập mỗi lần tính | `O/gia-dai-ly.ts:85-92`, `:66-68`. Hệ quả đọc được từ mã: đổi quyền tài khoản người lập có thể làm một đơn cũ (bên đặt không mang dấu đối tác) đổi giữa «đơn đại lý» và «đơn thường» ở mọi route NỢ. «chưa chắc» còn ca thật sau 10/12 khi mọi đơn đều có bên đặt. |
| Dấu kênh thu (ADR-0178), dấu phí bên đặt trả | chụp trên đơn | `B/service.ts:575-586`, `O/hoan-tat.ts:15-16` |
| Khoản nộp của đại lý, yêu cầu điều chỉnh, phiếu phân định, khoản thu | số ĐÃ LƯU lúc ghi | dòng 8, 9, 10 |
| «Công nợ còn lại», `no` Trả sau, `conDuocDung`, số dư sổ | KHÔNG lưu cột, tính lại mỗi lời gọi tại một mốc `bayGio` | `B/tra-sau.ts:1-2`, `B/index.ts:1079` |
| Chữ trong Lịch sử đơn / tin đổi đơn | chữ đóng băng lúc ghi nhật ký | `O/index.ts:1877-1883` |
| Tính thử của đối tác (dòng 22) | bảng mức HÔM NAY, trước khi chụp — có thể khác số sau xác nhận | `O/index.ts:1473-1484` |

Không thấy bộ nhớ đệm (cache) số tiền nào ở máy chủ (lệnh: `grep -rn "caches\.\|KV\b\|\.put(" src/modules/billing/*.ts | grep -v test` — **chưa chạy lệnh này**; kết luận chỉ dựa trên các hàm đã đọc: mọi hàm đọc D1 trực tiếp).

---

## 3. Danh sách sự thật về tiền (khái niệm → hàm nguồn → nơi tính lại ngoài nguồn)

| Khái niệm | Hàm NGUỒN | Nơi tính lại / biến thể ngoài nguồn |
|---|---|---|
| **Phải thu bán lẻ** (tổng khách phải trả hiện hành) | `effectiveMoney` qua `computeEffectiveMoney` (`O/repository.ts:1561`); công bố cho billing: `phaiThuCua` → `thongTinGiaoDon` / `phaiThuNhieuDon` (`O/hoan-tat.ts:13, 36, 61`). Đơn đã giao: `phaiThuHienHanhNhieuDon` (`B/thay-lan-thu-repo.ts:12`). | Không thấy nơi tính lại. Hai nguồn theo giai đoạn (trước / sau «Khách đã trả đủ») — chú thích nói có bài `src/phai-thu-mot-ham.test.ts` canh (chưa chạy). |
| **Đã thu (bán lẻ)** | `conLai()` (`B/rules.ts:113`) qua `tienNhieuDon` / `tienCuaDon`. | Biến thể: `tienDonVe().daThu` (`B/dat-coc.ts:44`), `soTienCoc().daTra` (`B/rules.ts:487`) — xem (i)-6. |
| **Còn lại bán lẻ / Dư chờ hoàn** | `conLai()` (`B/rules.ts:113`). | `ve-dien-tu/index.ts:1081` (tự trừ); `R/rules.ts:112` (`max(0, p.tong − p.da)` cho từng PHẦN của biên nhận); `kiemSoTienQr` dùng lại `conLai` (không tính lại). |
| **Tổng công nợ đại lý** (giá đại lý + phí đưa đón) | `giaDaiLyNhieuDon` / `ghepGiaDaiLy` (`O/gia-dai-ly.ts:27, 65`) + `suaHoaHong` trong `congNoNhieuDon` (`B/cong-no-dai-ly.ts:71-74`). | `dungThuongMai().traCongTy` (`O/thuong-mai.ts:167`) và `dungTinhThu().traCongTy` (`O/tinh-thu.ts:39`) — xem (i)-1. |
| **Đã thu (của phiếu công nợ)** | `tinhConLai` (`B/rules.ts:1208`) với đầu vào từ `soChuaVeCongTy` (`B/rules.ts:169`), `phiDaNop` (`:1203`). | Không thấy. |
| **Công nợ còn lại** (giữ dấu) | `congNoNhieuDon` → `phieu.conLai` (`B/cong-no-dai-ly.ts:84-88`); một đơn: `phieuCongNoCuaDon` (`:99`). Dùng ở: phiếu (dòng 28), `noDoiTac` (dòng 2), lý do giữ / lệnh «Khách đã trả đủ» (`phieuDaiLyCuaDon`, `B/index.ts:197`), mở vé (`B/dat-coc.ts:73`). | Biến thể kẹp: `KetQuaCongNo.no` (≥ 0, đơn huỷ 0) cho Trả sau (`:88`) — xem (iii)-3. Trần khoản nộp / số QR: `tranNop` (`S/cong-no-dai-ly.ts:45`) = còn lại − khoản chờ. |
| **Nợ của đơn KHÔNG phải đơn đại lý (Trả sau)** | `noMotDon` (`S/tra-sau.ts:45`) gọi trong `congNoNhieuDon` (`B/cong-no-dai-ly.ts:93`). | Không thấy. |
| **Tổng đang nợ của một bên đặt** | `noCacBenDat` (`B/tra-sau.ts:47`): `tong`, `tongHanMuc`, `tongDichVu`, `tongTheoDuyet` — CHỈ đơn Trả sau. | `dangNo + dangNoDichVu` cộng ở trình duyệt (xem (iv)). Không có tổng cho đơn Thanh toán ngay — xem (i)-3. |
| **Hạn mức còn lại** | KHÔNG có hàm nguồn. | Bốn chỗ chép tay `B/index.ts:1088, 1115, 1250, 1290`; cổng thật `quyetTraSau` (`S/tra-sau.ts`, gọi ở `B/tra-sau.ts:148`) — xem (i)-5. |
| **Hoa hồng từng dòng / giá đại lý từng dòng** | `tinhDongDoiTac` (`S/hoa-hong-dong.ts:65`), gọi qua `tinhCacDong` (`O/thuong-mai.ts:126`) và `ghepGiaDaiLy` (`O/gia-dai-ly.ts:50`). | Tổng hoa hồng có hai chế độ đếm `tinh0` / `null` (`tongHoaHongDon`, `O/thuong-mai.ts:151`); hoa hồng TRÊN SỔ sau giao là dòng `HOA_HONG` (`sinhPhieuDaGiao`, `B/rules.ts:799`) — «chưa chắc» hai số luôn khớp sau điều chỉnh có duyệt (phần chênh được cộng vào `suaHoaHong`). |
| **Tiền đang giữ chưa nộp về công ty** | Không có MỘT hàm. Gần nhất: `soDuTheoBen` (`B/rules.ts:916`) cho trang đơn; `soChuaVeCongTy` (`:169`) cho công nợ / vé. | `soCuaToi` (`B/service.ts:1258`), `nhomDonCuaBen` (`B/rules.ts:933`), `tachSoDu` trên view (`B/service.ts:1286`), `soKhaiChuaNop` (`B/rules.ts:145`), `tienBenDatCam` (`:215`) — xem (i)-4. |
| **Khoản chờ Kế toán xác nhận / đang đối chiếu** | `khoanChoXacNhan` (`B/rules.ts:274`). | `khoanMoiDoiChieu` (`:292`) cho lý do giữ; `congTyCho` cộng tại `B/cong-no-dai-ly.ts:86`; `pendingCompany` (SQL) cho «Sổ công nợ» (`B/service.ts:1300`) — «chưa chắc» câu SQL trùng định nghĩa với hàm thuần (chưa đọc câu SQL). |
| **Tour Đảo đã thu hộ tiền mặt** | `thuHoTienMat` (`B/rules.ts:1161`). | Không thấy. |
| **Đặt cọc / «Khách thanh toán trước» (lời khai trên đơn nháp)** | cột `declaredDeposit` của đơn (`S/contracts.ts:494-499`): chỉ có nghĩa khi đơn còn nháp, rời nháp = 0, tiền đọc từ sổ. | Phần khai đã thành khoản thu: `phanKhaiCuaDon` (`B/khoan-khai.ts`, chưa đọc thân) + `soKhaiChuaNop` (`cocConGiu`). |
| **Cọc của đơn huỷ** (đã trả, còn giữ, đã duyệt, đã chi, đã chuyển, chờ chi) | `soTienCoc` (`B/rules.ts:477`). | Chú thích nói trigger và view `v_bil_coc_don` «theo đúng định nghĩa này» (`B/rules.ts:127`) — chưa đối chiếu SQL. |
| **Phí đưa đón** | `phiHieuLuc` (`O/money-adjustment.ts`, gọi ở `O/gia-dai-ly.ts:53`); trên sổ: `phiTrenSo` (`B/rules.ts:1174`). | Đã nộp cho phí: `phiDaNop` (`:1203`). Phí vào / không vào phải thu của khách theo dấu `transfer_fee_on_booker` (`O/hoan-tat.ts:15-16`). |
| **Doanh thu của tôi tuần này** | `getDashboard` (`O/repository.ts:872`). | Không thấy — nền bán lẻ, xem (ii)-2. |
| **Còn thiếu tiền (ô Trang chủ)** | KHÔNG có hàm — vòng cộng trong route `B/index.ts:742-750`. | xem (ii)-1. |
| **Khách đã trả (máy tự ghi ở «Khách đã trả đủ»)** | `phanMayGhi` (`B/rules.ts:1065`) = còn lại bán lẻ khi đơn đi luật công nợ. | Phiếu gửi `khachDaTra = max(0, conLai bán lẻ)` (`B/khoan-nop.ts:72`) — cùng nền, tính ở chỗ khác. |

---

## 4. Đối chiếu với ví dụ của chủ («phải trả» ở màn đối tác = «Còn phải thu» ở màn Kế toán)

Theo mã, phép bằng nhau này **đúng ở ba cặp**, vì cả hai phía cùng gọi `congNoNhieuDon`:
1. Phiếu công nợ của đơn: đối tác và Kế toán gọi CÙNG route dòng 28, cùng `phieu.conLai`.
2. Cột «Còn thu» danh sách: `noDoiTac[id].no` (dòng 2) — đối tác (đơn mở được phiếu) và Kế toán thuần cùng số, cùng dấu.
3. Đơn Trả sau: `don[].no` ở «Trả sau của tôi» (dòng 14) và ở màn hạn mức của Kế toán (dòng 13) — cùng `noCuaBenDat`.

Và **không bảo đảm ở năm chỗ**: (i)-1 (`traCongTy` của khối «Phần đối tác» so với `tong` của phiếu), (i)-3 («Sổ công nợ» của Kế toán theo dòng sổ), (ii)-1 (ô «Còn thiếu tiền»), (iii)-2 (tài khoản lai / đối tác không mở được phiếu), (iii)-3 (kẹp ≥ 0 so với giữ dấu).

## 5. Điều CHƯA kiểm

- Chưa chạy bài kiểm nào; mọi câu «có bài canh» là trích chú thích mã.
- Chưa đọc thân phản hồi của mọi route GHI; chưa đọc từng route của `pricing` (bảng mức) và `catalog` (giá danh mục — `GET /api/catalog/for-order` trả bảng giá, không phải tiền đơn).
- Chưa đọc câu SQL của các view số dư (`balancesWithOwner`, `pendingCompany`, `v_bil_coc_don`) nên không khẳng định chúng trùng định nghĩa với hàm thuần.
- Phần trình duyệt ở mục (iv) chỉ là lướt bằng một lệnh grep.
- Nhãn chữ trên màn («Còn thu», «Còn phải thu», «phải trả»…) không thuộc phạm vi rà máy chủ; các nhận định «cùng nhãn» ở mục (iii) dựa trên tên trường DTO và chú thích hợp đồng, cần người rà giao diện xác nhận.
