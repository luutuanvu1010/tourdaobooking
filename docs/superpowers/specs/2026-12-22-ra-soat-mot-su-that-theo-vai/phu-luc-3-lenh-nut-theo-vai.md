# Rà 3 — LỆNH và NÚT về tiền và trạng thái đơn, theo từng vai

Ngày rà: 22/12/2026. Người rà: trợ lý chỉ đọc (không sửa tệp nào trong kho, không chạy `npm test`, không chạy lệnh mạng).
Cây mã: `.claude/worktrees/error-check-root-cause-3d6bfe`, nhánh `claude/doi-ten-doi-tac-da-tra-du`, đỉnh `c28dd5916`.
Mọi đường dẫn dưới đây tính từ gốc kho. Điều chưa đọc tới ghi «chưa kiểm»; điều suy ra mà chưa có bằng chứng trực tiếp ghi «chưa chắc».

Viết tắt vai: BH = Bán hàng (SALES) · QLBH = Quản lý bán hàng (SALES_MANAGER, luôn kèm SALES) · KT = Kế toán (ACCOUNTING) · QT = Quản trị (ADMIN) · TQ = Quản trị hệ thống / Toàn quyền (SUPER_ADMIN) · HDV = Hướng dẫn viên (FIELD) · ĐT = Đối tác (PARTNER) · TT = Thực tập (INTERN) · TX = Tài xế (DRIVER) · TXĐT = Tài xế đối tác (DRIVER_PARTNER) · NS = Nhân sự (HR).

---

## 0. Nền: cách đọc ma trận quyền

- Thứ tự cột của `row(...)`: `SALES, ACCOUNTING, ADMIN, FIELD, PARTNER, SUPER_ADMIN, INTERN, DRIVER, DRIVER_PARTNER, HR, SALES_MANAGER (mặc định none), DATA_TRASH (mặc định none)` — `src/shared/permissions.ts:54-60`.
- Phạm vi: `none / own (người lập đơn) / assigned (người phụ trách) / ownOrAssigned / any` — `permissions.ts:46`. `can()` lấy HỢP các ô của mọi mã quyền tài khoản giữ — `permissions.ts:575-580`.
- Cổng thô của router: `office` = BH, KT, QT, TQ (`permissions.ts:607`); `orders` = BH, KT, QT, HDV, ĐT, TQ, TT (`permissions.ts:612`). **TX, TXĐT, NS không qua cổng nào trong hai cổng này và mọi ô tiền / trạng thái đơn của ba vai đó là `none`** (đọc từng hàng ở `permissions.ts:112-292`) ⇒ trong các bảng dưới ba vai này luôn là «không», tôi không lặp lại.
- QLBH: cột riêng chỉ có thêm `credit.order.approve` (any), `checkin.service_rule.*`, `catalog.*`…; mọi lệnh tiền còn lại QLBH làm được đúng như BH vì luôn kèm SALES (`permissions.ts:171`, `:247`).
- «Ghi tiền» theo ADR-0090 là bốn ô `ledger.write, payment.refund, order.complete, accounting.entry.mark` — QT không có ô nào (`permissions.ts:490`).
- `laKeToan` trong billing = giữ ô `ledger.write` (KT, TQ) — `src/modules/billing/index.ts:121-128`.

Lệnh grep đã dùng để lập danh sách lệnh: `grep -n 'route("\(POST\|PUT\|PATCH\|DELETE\)"' src/modules/{billing,orders,pricing,dispatch,receipt}/*.ts` (bỏ tệp `.test.ts`); đối chiếu với bảng tham chiếu việc bằng `awk` lọc `duongLenh` chứa `ledger|payments|khoan-nop|coc|delivered|completed|tra-sau|status|quyet-dinh|gui-don|money-edit|thuong-mai|hoa-hong|handler-…`.

---

## 1–2. Bảng lệnh (mỗi dòng một lệnh đổi dữ liệu)

Cột «Vai được»: chỉ ghi vai được; vai không ghi = máy chủ từ chối. Cột «Điều kiện hiện nút»: **MC** = cờ do máy chủ gửi; **TD** = trình duyệt tự suy (ghi rõ có dùng chung hàm / bảng quyền với máy chủ hay không).

### A. Trạng thái đơn

| # | Tên nút (nguyên văn) | Route (tệp:dòng) | Ô quyền + phạm vi máy chủ kiểm | Vai được | Nơi nút hiện + điều kiện | Nhật ký |
|---|---|---|---|---|---|---|
| A1 | «Xác nhận đơn» | `POST /api/orders/:id/status` (`src/modules/orders/index.ts:2653`) với `status: confirmed` | `order.modify` {người lập, người phụ trách} (`index.ts:2665`; `permissions.ts:117`); người lập giữ quyền Đối tác bị chặn, phải «Gửi đơn» (`index.ts:2669`) | BH (đơn mình / đang phụ trách), QT, TQ, TT (đơn mình). ĐT: không (409 phải gửi đơn) | `web/order.ts:1728-1729`; cờ `canModify` MC (`orders/index.ts:1922`) + `orderActions` dùng chung (`src/shared/order-view.ts:148-166`) | `confirmed`, có chi tiết (`orders/repository.ts:1356`) |
| A2 | «Gửi đơn» | `POST /api/orders/:id/gui-don` (`src/modules/orders/xac-nhan-route.ts:289`) | `order.submit` {own, người quản lý bên đặt} (`permissions.ts:133`) | ĐT (đơn mình), TQ theo ô nhưng câu từ chối nói «Chỉ tài khoản Đối tác» | `web/xac-nhan-don-ui.ts:84`; theo `orderActions.submit` (cờ `giuDoiTacLap` MC) | `order_confirm_requested` |
| A3 | «Gửi kiểm vé» · «Rút lại» | `…/gui-xac-nhan` (`xac-nhan-route.ts:235`), `…/rut-xac-nhan` (`:390`) | `order.modify` {người lập, phụ trách} | BH, QT, TQ, TT; ĐT chỉ «Rút lại» | `web/xac-nhan-don-ui.ts:55`, `:71` | `order_confirm_requested`, `order_confirm_withdrawn` |
| A4 | «Còn vé, xác nhận đơn» · «Hết vé» · «Huỷ» · «Đặt gấp» | `POST /api/orders/:id/quyet-dinh` (`xac-nhan-route.ts:431`) | `order.confirm.review` any (`permissions.ts:130`) + `duocQuyetDinh` (không tự quyết đơn mình) | BH, QT, TQ. KT, HDV, ĐT, TT: không | `web/xac-nhan-don-ui.ts:394`; cờ `quyetDinhDuoc` MC | `confirmed` / `cancelled` / `order_leg_short_notice` |
| A5 | «Huỷ đơn» (văn phòng, đối tác) | `POST /api/orders/:id/status` với `status: cancelled` (`orders/index.ts:2653`, nhánh huỷ `:2679-2702`) | `order.modify` {người lập, phụ trách}; lý do bắt buộc; nhóm «Công ty huỷ» cần `order.cancel.classify` (`:2681`); ĐT không huỷ đơn đã mở vé (`:2679`); đơn Trả sau còn nợ đã mở vé bị chặn (`:2684`); đơn đã «Khách đã trả đủ» bị chặn (`:2670`) | BH (mình / phụ trách), QT, TQ, ĐT (đơn tự lập), TT (đơn mình). **KT: không**. Đơn do nhân viên lập giùm: ĐT không huỷ được (ownerId ≠ mình) | `web/order.ts:1962`, `:1979`; `canModify` MC, `coVeDaMo` MC (`orders/index.ts:1932`); danh sách lý do theo `can(order.cancel.classify)` TD dùng chung bảng quyền (`web/order.ts:1984`) | `cancelled` kèm lý do; ĐT chỉ thấy nhãn nhóm lý do (`src/shared/lich-su-doi-tac.ts:37`) |
| A6 | «Huỷ đơn» (hướng dẫn viên) | `POST /api/orders/:id/handler-cancel` (`src/modules/dispatch/index.ts:343`), cổng `staff` | `order.cancel` {assigned} (`permissions.ts:142`); chỉ đơn đã xác nhận, chưa qua ngày đi (`dispatch/index.ts:352-354`) | HDV đang phụ trách, TQ | `web/viec-cua-toi.ts:568`, `:246`; `myJobActions` TD (hàm dùng chung, `viec-cua-toi.ts:536`) | `order_cancelled_by_field` kèm nhãn lý do |
| A7 | «Phân loại lý do» (đơn huỷ) | `POST /api/orders/:id/cancel-reason` (`orders/index.ts:2760`) | `order.cancel.classify` any (`permissions.ts:145`) | QT, TQ | `web/order.ts:942-946`; cờ `coThePhanLoai` MC (`billing/index.ts:239`) | `order_cancel_reason_classified` |
| A8 | «Sửa số khách dịch vụ» / «Lưu số khách» | `POST /api/orders/:id/money-edit` (`orders/index.ts:2423`), cổng `office` | `order.money.edit` {own} (`index.ts:2429`; `permissions.ts:141`) | BH (đơn mình lập), **KT mọi đơn**, QT, TQ | `web/order.ts:1813`, `web/sheet-so-khach.ts`; `duocSuaSoKhachVanPhong` TD dùng chung bảng quyền (`src/shared/so-khach-van-phong.ts:46-48`) + `suaSoKhach` MC | `order_money_adjusted`, có trước→sau và lý do |
| A9 | «Sửa số khách» (HDV) | `POST /api/orders/:id/handler-money-edit` (`dispatch/index.ts:388`) | ô `order.money.edit` đúng `assigned` + đang phụ trách, hoặc TQ (`:398-399`); hết ngày đi thì chặn | HDV đang phụ trách, TQ | `web/viec-cua-toi.ts:543`; `myJobActions` TD | `order_money_adjusted_by_field` |
| A10 | «Xác nhận khách đã trả đủ» | `POST /api/orders/:id/delivered` (`src/modules/billing/index.ts:596`), cổng `orders` | `order.handover` {assigned} (`index.ts:601`; `permissions.ts:197`) | **KT mọi đơn, QT mọi đơn, HDV đang phụ trách, TQ**. BH, QLBH, ĐT, TT: không | `web/order.ts:774` (hiện khi `quyenGiao` MC), `:1242-1243` (mờ khi `coTheGiao` MC sai). Cờ: `billing/index.ts:257`, `service.ts:508`, `:550-551` | `order_delivered` **không có chi tiết** (`service.ts:798`); khoản máy ghi có dòng `payment_recorded` chữ «lúc xác nhận khách đã trả đủ», không số tiền (`service.ts:366`) |
| A11 | «Hoàn thành» | `POST /api/orders/:id/completed` (`billing/index.ts:624`), cổng `office` | `order.complete` any (`permissions.ts:199`) | KT, TQ. **QT: không** | `web/order.ts:775`, `:1242-1243`; cờ `quyenHoanThanh`, `coTheHoanThanh` MC (`service.ts:554-555`) | `order_completed`, không chi tiết (`service.ts:851`) |
| A12 | «Xoá» / «Khôi phục» đơn | `…/xoa` (`orders/thung-rac-route.ts:86`), `…/khoi-phuc` (`:140`) | `data.trash` / `data.restore`; đơn có tiền bị chặn (tên tham số `donDaCoTien`, `cauChanDonCoTien` ở `:86`) | người giữ «Quyền xoá», TQ | `web/order.ts:1870-1872` (TD: `quyenXoaDon` dùng chung) | `order_trashed`, `order_restored` — **chưa đọc kỹ thân route** |

### B. Tiền của đơn đang sống (trước «Hoàn thành»)

| # | Tên nút | Route | Ô quyền + phạm vi | Vai được | Nơi nút + điều kiện | Nhật ký |
|---|---|---|---|---|---|---|
| B1 | «Nhập khoản thu» (và «Ghi khoản thu này» trong bảng QR) | `POST /api/orders/:id/payments` (`billing/index.ts:276`) | `payment.receive` {own, assigned} (`:285`; `permissions.ts:161`); đơn huỷ thêm `ledger.write` (`:287`); sau «Khách đã trả đủ» ⇒ 409; người không phải KT chỉ ghi người thu = mình / Công ty / lời khai «khách trả bên kia» (chú thích `:271-273`) | BH (đơn mình lập), KT, QT, HDV đang phụ trách, ĐT (đơn **tự lập**), TT (đơn mình), TQ | `web/order.ts:750-754`, `:1270`, `:1411`; cờ `coTheGhiThu` MC (`billing/index.ts:256`, `service.ts:549`); lựa chọn người thu do `luaChonNguoiThu` dựng từ dữ liệu MC (`src/shared/ben-kia-hien-thi.ts:26-37`) | `payment_recorded` chữ «trả trước», **không số tiền, không người thu** (`service.ts:366`) |
| B2 | «QR thanh toán» (không ghi gì) | `GET /api/orders/:id/qr-thanh-toan` (`src/modules/receipt/index.ts:60-88`) | `order.view` + `money.view`; tài khoản Đối tác nhận «không có QR» (`receipt/index.ts:76`) | BH, KT, QT, HDV, TT, TQ | `web/order.ts:761`: TD — `conLai > 0` (số **bán lẻ**), đơn đã xác nhận, không phải tài khoản Đối tác, `kenhThu.congTyThu !== false` | không (chỉ đọc) |
| B3 | «Thanh toán đơn này cho công ty Tour Đảo» (không ghi gì) | `GET /api/orders/:id/cong-no-dai-ly` (`receipt/index.ts:93`) | `order.view` rồi `xemDuocPhieuCongNo` (`src/shared/cong-no-dai-ly.ts:22-26`): KT, QT, TQ qua `credit.limit.view`; ĐT là bên đặt / người quản lý tổ chức / thành viên trên đơn mình lập; hoặc «làm thay» (`receipt/index.ts:107-109`) | ĐT, KT, QT, TQ, BH làm thay (lập / phụ trách đơn mà đối tác không tự ghi được). **HDV, TT: không** | `web/order.ts:767-772`, `:1507-1508`; `public/orders.html` + `web/orders.ts:133-138` (danh sách, chỉ ĐT). Cờ `xemPhieu` MC (`orders/index.ts:1918-1919`, `:1689`) | không |
| B4 | «Đã chuyển tiền» | `POST /api/orders/:id/khoan-nop` (`billing/index.ts:369`) | `coPhieuNopTien` (tài khoản Đối tác **chính là bên đặt**) + `dai-ly.nop.ghi` (`:376`; `permissions.ts:178`) | ĐT là bên đặt (kể cả đơn do nhân viên lập giùm). Người quản lý tổ chức / thành viên: **không** | `web/khoan-nop-ui.ts:168-177`; cờ `ghiDuoc` MC (`receipt/index.ts:115-116`: không còn khoản chờ, còn trần) | `agent_remittance_recorded` có số tiền, ngày chuyển, mã ảnh (`billing/khoan-nop.ts:189`) + `payment_recorded` cho «Khách đã trả bạn X» |
| B5 | «Ghi đối tác đã chuyển tiền» | `POST /api/orders/:id/khoan-nop-thay` (`billing/index.ts:386`) | `dai-ly.nop.ghi-thay` {own, assigned} + `lamThayBenDat` (`:394-395`; `permissions.ts:182`) | BH (đơn mình lập / đang phụ trách), KT, TQ. **QT: không** | `web/khoan-nop-ui.ts:172`; cờ `ghiThay` MC (`receipt/index.ts:117`) | `agent_remittance_recorded_for` |
| B6 | «Xác nhận đã nhận» · «Từ chối» (khoản nộp) | `…/khoan-nop/:nopId/xac-nhan` (`billing/index.ts:465`), `…/tu-choi` (`:478`) | `dai-ly.nop.xac-nhan` any, không giữ quyền Đối tác (`:466`, `:479`; `permissions.ts:179`); người quyết ≠ người ghi (`khoan-nop.ts:223`, `:297`) | KT, TQ. QT: không | `web/khoan-nop-ui.ts:35-36`; cờ `xacNhanDuoc` MC (`receipt/index.ts:121`), `laNguoiGhi` MC (`khoan-nop.ts:118`) | `agent_remittance_confirmed` (số tiền), `agent_remittance_rejected` (số tiền + lý do) (`khoan-nop.ts:272`, `:304`) |
| B7 | «Xác nhận đã nhận» (khoản «Công ty thu») | `POST /api/ledger/company-receipts/:id/confirm` (`billing/index.ts:869`) | `ledger.write` | KT, TQ | `web/order.ts:1021-1027` (khối chỉ có khi MC gửi `keToan`, `service.ts:557-564`) | `ledger_company_received`, không chi tiết (`service.ts:934`) |
| B8 | «Bên kia đã nhận» | `POST /api/ledger/counterparty-receipts/:id/confirm` (`billing/index.ts:882`) | `ledger.write` | KT, TQ | `web/order.ts:1049`, `web/home.ts:354` | `ledger_counterparty_confirmed`, không chi tiết (`service.ts:992`) |
| B9 | «Sửa khoản thu đã ghi» · «Ghi bù khoản thu» | `POST /api/ledger/receipt-replacements` (`billing/index.ts:986`) | `ledger.write` | KT, TQ | `web/order.ts:1086`, `:1203` | `ledger_receipt_replaced` có chi tiết + lý do ≥ 10 ký tự (`thay-lan-thu.ts:212`) |
| B10 | «Huỷ khoản thu» · «Huỷ khoản trả lại» | `POST /api/ledger/adjustments` (`billing/index.ts:925`) | `ledger.write` + `duocHuyKhoanSo` (`billing/index.ts:930`) | KT, TQ | `web/order.ts:1113` | `ledger_reversal` kèm lý do (`service.ts:1172`, `:1217`) |
| B11 | «Đã nộp về công ty» | `POST /api/ledger/settlements` (`billing/index.ts:894`) | `ledger.write` | KT, TQ | `web/order.ts:1158` | `ledger_settlement` **không gắn đơn** (không `orderId`), chữ «nộp về công ty · n đơn» (`service.ts:1052`) |
| B12 | «Ghi hoàn cho khách» | `POST /api/ledger/refunds` (`billing/index.ts:908`) | `payment.refund` (`permissions.ts:184`) | KT, TQ | `web/order.ts:1174` | `ledger_refund` **không chi tiết** (không số, không người trả, không lý do) (`service.ts:1107`) |
| B13 | «Đề nghị phân định» | `POST /api/ledger/phan-dinh` (`billing/index.ts:1011`) | `attribution.request` (`permissions.ts:210`) | KT, QT, TQ | `web/order.ts:1126-1140`; TD `can(attribution.request)` dùng chung bảng quyền | `attribution_requested` có số + lý do (`phan-dinh.ts:67`) |
| B14 | «Phân định» · «Đổi bên chịu» | `…/phan-dinh/:id/quyet` (`:1017`), `…/doi-ben-chiu` (`:1023`) | `attribution.decide` (`permissions.ts:211`) | QT, TQ | `web/phan-dinh.ts:219` | `attribution_ruled` |
| B15 | «Ghi sổ theo phân định» · «Ghi khoản thu đòi được» | `…/phan-dinh/:id/ghi` (`:1030`), `…/huy` (`:1044`) | `ledger.write` (+ `payment.refund` nếu có tiền ra) | KT, TQ | `web/phan-dinh.ts:178`, `:185` | `attribution_posted` |
| B16 | «Gửi yêu cầu chờ duyệt» (điều chỉnh công nợ) · «Rút yêu cầu» | `POST /api/ledger/adjustments` (yêu cầu), `…/adjustment-requests/:id/withdraw` (`:976`) | `ledger.write`, không giữ quyền Đối tác | KT, TQ | `web/dieu-chinh-cong-no.ts:179`, `:95` | `ledger_adjustment_requested` (`dieu-chinh.ts:112-113`) |
| B17 | «Duyệt» · «Từ chối» (điều chỉnh công nợ) | `…/adjustment-requests/:id/approve` (`:957`), `…/reject` (`:968`) | `ledger.adjust.approve` (`permissions.ts:207`); người duyệt ≠ người tạo | KT, QT, TQ | `web/dieu-chinh-cong-no.ts:84`, `:89` | `ledger_adjustment_approved` + `ledger_adjustment` có chi tiết (`dieu-chinh.ts:164-168`) |
| B18 | «Đã nhập phần mềm kế toán» | `POST /api/orders/:id/nhap-ke-toan` (`billing/index.ts:658`) | `accounting.entry.mark` (`permissions.ts:292`) | KT, TQ | cờ `coTheGhi` MC (`billing/index.ts:651`) | có (`nhap-ke-toan.ts:57`) |
| B19 | «Khoá tháng MM/YYYY» | `POST /api/ledger/ky/:period/khoa` (`billing/index.ts:1301`) | `ledger.period.close` (`permissions.ts:214`) | KT, TQ | `web/khoa-thang.ts:83`; cờ `coQuyenKhoa` MC | `ledger_period_closed` (theo bảng tham chiếu, `bang-tham-chieu-viec.ts:2356`; **chưa đọc thân route**) |
| B20 | «Đã soát» | `POST /api/ledger/tu-ghi/:id/da-soat` (`billing/index.ts:781`) | `ledger.write`, không Đối tác | KT, TQ (khác người ghi) | `web/so-cong-no.ts:159` | `ledger_self_write_reviewed` (`tu-ghi.ts:46`) |

### C. Tiền của đơn đã huỷ

| # | Tên nút | Route | Ô quyền | Vai được | Nơi nút (cờ MC ở `billing/index.ts:238-248`) | Nhật ký |
|---|---|---|---|---|---|---|
| C1 | «Duyệt hoàn thu trước» | `POST /api/orders/:id/coc/duyet` (`billing/index.ts:506`) | `deposit.refund.approve` (`permissions.ts:188`) | QT, TQ. **KT: không** | `web/order.ts:954-964` (`coTheDuyet`) | `deposit_refund_approved` + lý do (`coc.ts:218`) |
| C2 | «Duyệt chuyển sang đơn mới» | cùng route, `loai: chuyen` | `deposit.transfer.approve` (`permissions.ts:191`) | KT, QT, TQ | `web/order.ts:958`, `:964` (`coTheDuyetChuyen`) | `deposit_transfer_approved` + lý do |
| C3 | «Huỷ duyệt» | `…/coc/duyet/:id/huy` (`:520`) | một trong hai ô trên | KT (khoản chuyển), QT, TQ | `web/order.ts:898-902` | `deposit_approval_voided` + lý do (`coc.ts:244`) |
| C4 | «Ghi chi hoàn» | `…/coc/chi` (`:534`) | `payment.refund`; người chi ≠ người duyệt | KT, TQ | `web/order.ts:868-872` (`coTheChi`) | `deposit_refund_paid` **không chi tiết** (`coc.ts:284`) |
| C5 | «Chuyển tiền sang đơn mới» | `…/coc/chuyen` (`:552`) | `ledger.write` | KT, TQ | `web/order.ts:880-890` (`coTheChuyen`) | `deposit_transferred_out` / `_in` không chi tiết (`coc.ts:341-342`) |
| C6 | «Ghi đã hoàn ngoài hệ thống» | `…/coc/hoan-ngoai` (`:570`) | `deposit.outside.record` (`permissions.ts:193`) | TQ | `web/order.ts:977-981` | `deposit_outside_recorded` + lý do |
| C7 | «Xác nhận · Từ chối» (dòng hoàn ngoài) | `…/coc/hoan-ngoai/:id/xac-nhan` (`:582`) | `deposit.refund.approve` | QT, TQ | `web/order.ts:922` | `deposit_outside_confirmed` / `_rejected` |

### D. Trả sau, hạn mức, hoa hồng

| # | Tên nút | Route | Ô quyền | Vai được | Nơi nút + điều kiện | Nhật ký |
|---|---|---|---|---|---|---|
| D1 | «Duyệt trả sau» | `POST /api/tra-sau/don/:id/duyet` (`src/modules/orders/duyet-tra-sau-route.ts:63`), cổng `office` | `credit.order.approve` {own, assigned} và không giữ quyền Đối tác (`:70`; `permissions.ts:247`); không tự duyệt cho bên đặt là mình (`:105`) | BH (đơn mình lập / phụ trách), QLBH, KT, QT, TQ | `web/order.ts:705`, `web/duyet-tra-sau.ts:36-66`; cờ `duyetTraSau` MC (`orders/index.ts:1929`, `:1236-1243`) | `credit_order_approved` rất đủ: công nợ, hai trần, hạn trả, tự duyệt, lý do (`duyet-tra-sau-route.ts:117-120`) |
| D2 | «Ân hạn» | `POST /api/tra-sau/don/:id/an-han` (`orders/index.ts:2473`) | `credit.due.extend` (`permissions.ts:243`) | QT, TQ | `web/an-han-tra-sau.ts:70` | `credit_due_extended` có trước→sau + lý do (`orders/index.ts:2497-2500`) |
| D3 | «Cấp hạn mức / Điều chỉnh hạn mức» · «Đóng hạn mức» | `POST /api/tra-sau/han-muc` (`billing/index.ts:1124`), `…/ngung` (`:1156`) | `credit.limit.write` (`permissions.ts:227`) | QT (trong mức tối đa), TQ | `web/o-tra-sau.ts:136`, `:159`; cờ `coQuyenSua` MC | `credit_limit_set` (số mới, **không có số cũ**) (`billing/index.ts:1148`), `credit_limit_stopped` |
| D4 | «Lưu» cài đặt chung trả sau | `…/muc-toi-da` (`:1172`), `PUT …/goi-y/:cap` (`:1196`), `…/chinh-sach-duyet` (`duyet-tra-sau-route.ts:28`) | `credit.ceiling.write` (TQ) · `credit.limit.write` (QT, TQ) · `credit.approval_policy.write` (TQ) | như cột trước | `web/o-tra-sau.ts:208`, `:417` | `credit_ceiling_set`, `credit_tier_default_set`, `credit_approval_policy_set` (cái sau có trước→sau, `duyet-tra-sau-route.ts:37`) |
| D5 | «Tắt · Bật» công tắc «Khách của đối tác trả cho Công ty» | `POST /api/kenh-thu-doi-tac` (`billing/index.ts:1226`) | `billing.partner_channel.write` | TQ | `web/o-tra-sau.ts:312` | `partner_channel_set` |
| D6 | «Lấy hoa hồng theo bảng mức» | `POST /api/orders/:id/chup-bu` (`orders/index.ts:1516`) | `order.terms.override`, không Đối tác (`:1517`; `permissions.ts:286`) | KT, QT, TQ. **BH: không** | `web/chup-bu.ts:38`, `web/phan-doi-tac.ts:152` | `ord_terms_backfilled` |
| D7 | «Sửa hoa hồng, nhà cung cấp» | `POST /api/orders/:id/thuong-mai/:serviceId` (`orders/index.ts:2820`) | `order.terms.override`, không Đối tác (`:2821`) | KT, QT, TQ | `web/phan-doi-tac.ts:321` | `order_terms_manual` có trước→sau (`orders/index.ts:2861`; `orders/thuong-mai.ts:301`) |
| D8 | Bảng mức hoa hồng: «＋ Thêm mức riêng…», «Đổi», «Sửa», «Ngừng», «Đổi cấp»… | `/api/pricing/hoa-hong*`, `/muc-ta*`, `/muc-rieng*` (`src/modules/pricing/index.ts:662-1314`) | `partner.commission.write` (`permissions.ts:217`) — **chưa đọc từng thân route**, lấy theo chú thích ma trận | KT, QT, TQ | `web/hoa-hong-*.ts` (danh sách ở `bang-tham-chieu-viec.ts:1683-1924`) | `prc_*` |

---

## 3. Các điểm LỆCH

### (a) Nút hiện mà máy chủ từ chối, hoặc máy chủ cho mà không có nút

- **a1. Máy chủ nhận khoản thu kèm lệnh «Xác nhận khách đã trả đủ», không màn nào gửi.** Route đọc `lanThu` trong thân (`billing/index.ts:603-604`) và khi có thì lệnh đi **luật cũ theo sổ bán lẻ**, bỏ qua điều kiện công nợ đại lý (`service.ts:761-763`: `xetCongNo = lt === null …`). Giao diện chỉ gửi `{ khachDaTraDoiTac }` (`web/order.ts:1254`). Sổ thi công ADR-0279 cũng tự ghi điểm này là «chưa khớp nguyên tắc» (`docs/superpowers/plans/2026-12-21-adr-0279-thi-cong-nhat-ky.md`, mục 7).
- **a2. Quản trị mở được phiếu «Thanh toán đơn này cho công ty Tour Đảo» nhưng trong phiếu không có việc gì để làm.** QT qua `credit.limit.view` (`cong-no-dai-ly.ts:25`) nên có nút (`orders/index.ts:1918-1919`); nhưng QT không có `dai-ly.nop.ghi-thay` (`permissions.ts:182`) và không có `dai-ly.nop.xac-nhan` (`permissions.ts:179`). Không phải lỗi quyền; là nút mang chữ «Thanh toán» mà với vai này chỉ là xem.
- **a3. Toàn quyền có ô `dai-ly.nop.ghi` và `order.submit` (any) nhưng route đòi «tài khoản Đối tác»** (`billing/index.ts:376`; câu từ chối `xac-nhan-route.ts` dòng `order.submit`: «Chỉ tài khoản Đối tác mới dùng nút Gửi đơn»). Ma trận nói «được», route nói «không»; đã được chú thích là có chủ ý (`permissions.ts:178`). Giao diện theo route (cờ `ghiDuoc`) nên không có nút hỏng.
- **a4. Không tìm thấy nút nào hiện cho một vai rồi bị 403 ở các lệnh tiền chính** (A10, A11, B1, B4–B6, C1–C7, D1–D2): mọi nút này đi theo cờ máy chủ tính bằng đúng ô của route ghi (`billing/index.ts:238-266`, `receipt/index.ts:115-121`, `orders/index.ts:1236-1243`). Phạm vi kiểm: `web/order.ts`, `web/khoan-nop-ui.ts`, `web/viec-cua-toi.ts`, `web/duyet-tra-sau.ts`. **Chưa kiểm** từng nút ở `web/so-cong-no.ts`, `web/phan-dinh.ts`, `web/hoa-hong-*.ts`, `web/o-tra-sau.ts` ngoài các dòng đã dẫn.

### (b) Điều kiện hiện nút tự suy ở trình duyệt, khác luật máy chủ

- **b1. Nút «Xác nhận khách đã trả đủ» KHÔNG tự suy** — bật / tắt theo `coTheGiao` của máy chủ (`web/order.ts:1243`), cùng hàm luật với lệnh bấm (`service.ts:500-508` và `:763-770`). Ví dụ trong đề bài (hiện theo số bán lẻ) **không xảy ra ở nút**. Chỗ lệch nằm ở con số đứng cạnh nút, xem (c1), (e1).
- **b2. Nút «QR thanh toán» tự suy theo `t.conLai > 0`, là số còn lại BÁN LẺ** (`web/order.ts:761`). Ở đơn đại lý, Bán hàng làm thay thấy cùng lúc «QR thanh toán» (QR số bán lẻ vào tài khoản công ty) và «Thanh toán đơn này cho công ty Tour Đảo» (QR số giá đại lý vào cùng tài khoản, tiền tố DL — `cong-no-dai-ly.ts:15`). Máy chủ cũng tính QR đầu theo số bán lẻ (`receipt/index.ts:79-81`) nên không lệch luật, nhưng lệch với nguyên tắc «chỉ theo dõi nợ đại lý – Tour Đảo».
- **b3. «Việc của tôi» của HDV tự suy nút «Sửa số khách», «Huỷ đơn», «Từ chối đơn»** bằng `myJobActions` theo trạng thái và ngày đi (`web/viec-cua-toi.ts:536`) — hàm dùng chung, máy chủ kiểm lại cùng luật ngày đi (`dispatch/index.ts:354`, `:402`). **Chưa đối chiếu từng nhánh** của `myJobActions` với máy chủ.
- **b4. Khối «Đề nghị phân định», danh sách lý do huỷ «Công ty huỷ», nút «Sửa số khách dịch vụ»** tự suy ở trình duyệt nhưng gọi đúng `can()` của bảng quyền dùng chung (`web/order.ts:1127`, `:1984`; `so-khach-van-phong.ts:46-48`) — không thấy lệch.

### (c) Chữ nói một điều, lệnh làm điều khác (với đơn đại lý)

- **c1. «Xác nhận khách đã trả đủ» — luật thật không xét «khách».** Với đơn đại lý, máy chủ cho qua khi **Công nợ còn lại của đại lý với Tour Đảo ≤ 0**, và phần khách chưa trả trên sổ thì **máy tự ghi** là «khách đã trả đối tác» trong cùng lần bấm (`rules.ts:1043-1048`; `service.ts:786-791`; `rules.ts:1065-1066`). Hệ thống không hề biết khách đã trả đại lý hay chưa. Tên nút (`web/order.ts:1242`), câu hỏi lại «Xác nhận khách đã trả đủ?» (`:1248`), băng báo «Khách đã trả đủ. Đơn đã khoá.» (`:1256`), câu 403 (`billing/index.ts:81`), dòng «Khách đã trả đủ: đơn đã khoá.» ở Việc của tôi (`web/viec-cua-toi.ts:594`) đều khẳng định điều về khách. Chủ đã nêu ý đổi tên bước này (`docs/BACKLOG.md` mục 89, lần lưu `cd1b14fbd`).
- **c2. Bảng tham chiếu việc mô tả luật chặt hơn mã đang chạy.** Bảng ghi: «Đơn đại lý (ADR-0279): bấm được khi đại lý đã trả đủ cho Tour Đảo (Công nợ còn lại không còn dương)» (`src/shared/bang-tham-chieu-viec.ts:512-513`). Mã: chỉ chặn khi **cả** công nợ đại lý > 0 **và** sổ bán lẻ còn thiếu (`rules.ts:1048`: `input.congNoDaiLy > 0 && input.so.conLai > 0`). Tức đại lý còn nợ Tour Đảo nhưng sổ bán lẻ đã ghi đủ (đại lý đang cầm tiền khách) thì **vẫn bấm được**. Chú thích mã gọi đây là luật tạm «CHỜ CHỦ QUYẾT» (`rules.ts:1045-1047`); sổ thi công ghi chủ đã trả lời theo hướng «chỉ theo dõi nợ đại lý» nhưng luật chặn chưa thi công, cần quyết định bổ sung (nhật ký ADR-0279 mục 7–8).
- **c3. Câu chặn «Đối tác còn nợ Tour Đảo X ₫ — chờ đối tác thanh toán.» kèm «Ai xử lý: Kế toán».** (`cong-no-dai-ly.ts:57`; `rules.ts:1048`; ghép ở `web/order.ts:740`.) Người phải hành động là đối tác; kiểu `AiXuLy` không có giá trị «Đối tác» (`rules.ts:968`). Đối tác mở đơn mình sẽ đọc «Ai xử lý: Kế toán».
  Thêm: do c2, câu này **không còn hiện** khi sổ bán lẻ đã đủ, dù đại lý còn nợ — và HDV / Bán hàng gỡ được câu này bằng cách «Nhập khoản thu» cho đủ số bán lẻ chứ không cần đối tác thanh toán.
- **c4. Câu «Đơn trả sau còn nợ X ₫ — chờ đối tác thanh toán.» dùng số BÁN LẺ còn lại** (`src/shared/tra-sau.ts:34`, gọi với `input.so.conLai` ở `rules.ts:1050`). Nhánh này chạy khi đơn Trả sau không đi luật công nợ (`congNoDaiLy` null: bên được hưởng khác bên đặt, đơn mang dấu Tắt do người khác lập, hoặc người xem là tài khoản Đối tác không mở được phiếu — `rules.ts:1080-1086`, `billing/index.ts:204-213`). Chữ nói «nợ», số là giá bán lẻ. **Chưa chắc** tần suất ngoài đời.
- **c5. «Thanh toán đơn này cho công ty Tour Đảo» không thanh toán gì.** Nút chỉ mở phiếu và mã QR, «Không ghi gì» (`bang-tham-chieu-viec.ts:119-123`; `web/order.ts:1506-1511`). Việc ghi thật là nút «Đã chuyển tiền» bên trong (`web/khoan-nop-ui.ts:168`), rồi còn chờ Kế toán «Xác nhận đã nhận» mới trừ nợ (`bang-tham-chieu-viec.ts:361-363`). Khi phiếu không còn gì để nộp (trần = 0 hoặc đang có khoản chờ) nút vẫn mang chữ «Thanh toán» (`receipt/index.ts:115-117`).
- **c6. Hộp hỏi lại: «Máy sẽ ghi khách đã trả đối tác X ₫.»** (`cong-no-dai-ly.ts:59`; `web/order.ts:1248`). Người bấm (HDV, Kế toán, Quản trị) xác nhận một sự việc giữa khách và đại lý mà Nền tảng không theo dõi.
- **c7. Người xử lý ghi cứng «Hướng dẫn viên» ở chỗ nay Kế toán và Quản trị cũng bấm được:** «Chưa tới ngày đi…» (`rules.ts:1029`), «Còn thiếu X ₫ — ghi thêm khoản thu hoặc sửa đơn trước.» (`rules.ts:1052`), «Đơn chưa tới bước Khách đã trả đủ.» (`rules.ts:1119`). ADR-0279 Đ2 đã mở ô cho Kế toán (`permissions.ts:196-197`).
- **c8. Bước «Hoàn thành» gọi khoản đại lý nợ bằng tên khác:** «Còn người chưa nộp tiền về công ty: ‹tên› còn X ₫ chưa nộp — ghi nộp tiền / xác nhận công ty đã nhận trước.» (`rules.ts:1123-1128`). Ở bước trước cùng loại khoản này tên là «Đối tác còn nợ Tour Đảo». **Chưa kiểm** số X ở đây (số dư theo bên trên sổ, `service.ts:509`, `:836`) có bằng «Công nợ còn lại» của phiếu công nợ hay không.

### (d) Một việc hai tên, hoặc một tên hai việc

- **d1. Nhãn «Đã thu» chỉ hai con số khác nhau trên cùng một đơn.** Thẻ Thanh toán: sau bước «Khách đã trả đủ» dòng tiền đổi nhãn thành «Đã thu» (`src/shared/nhan-tien.ts`, nhánh `deliveredAt`; `web/order.ts:699`) — là tổng khoản thu **bán lẻ**, gồm cả tiền đại lý đang cầm và khoản máy tự ghi. Phiếu công nợ: «Đã thu» (`web/order.ts:1526`) — là số **Tour Đảo thật sự nhận** theo giá đại lý. Kế toán, Quản trị, Bán hàng làm thay và Đối tác đều thấy cả hai.
- **d2. «Xác nhận đã nhận» là hai lệnh khác nhau.** (i) Khoản «Công ty thu» do người khác khai: `…/company-receipts/:id/confirm` (`web/order.ts:1027`). (ii) Khoản nộp của đại lý: `…/khoan-nop/:id/xac-nhan`, sinh phiếu quyết toán, trừ công nợ và công nhận luôn lời khai «Khách đã trả đối tác» (`web/khoan-nop-ui.ts:35`, `:97`). Bảng tham chiếu ghi tên này «chờ chủ» ở cả hai dòng (`bang-tham-chieu-viec.ts:346-351`, `:391-396`).
- **d3. Cùng một sự việc «đối tác chuyển tiền cho Tour Đảo» có ít nhất ba đường ghi, ba tên:** Đối tác bấm «Đã chuyển tiền» (B4); văn phòng bấm «Ghi đối tác đã chuyển tiền» (B5); Kế toán còn ghi được bằng «Nhập khoản thu» chọn «Công ty (vào tài khoản công ty)» (B1, `ben-kia-hien-thi.ts:33`) hoặc «Đã nộp về công ty» (B11). Đối tác cũng tự chọn được «Công ty (vào tài khoản công ty)» trong «Nhập khoản thu» (`web/order.ts:747`; cờ `bienLaiKhiCongTyCk` ở `service.ts:543`). Máy có câu chặn khai trùng hai đường (`cong-no-dai-ly.ts:88`), tức thừa nhận hai đường cùng tả một lần tiền.
- **d4. «Thanh toán đơn này cho công ty Tour Đảo» cùng chữ cho hai việc:** với Đối tác là đi trả nợ; với Kế toán là nơi xác nhận / từ chối khoản nộp; với Bán hàng là nơi ghi thay; với Quản trị chỉ xem (`web/order.ts:762-772`).
- **d5. «Huỷ đơn» hai luật theo vai:** văn phòng / đối tác đi `/status` (lý do theo nhóm, huỷ được cả sau ngày đi — A5); HDV đi `/handler-cancel` (danh sách lý do khác, hết ngày đi thì không huỷ — A6). Mã nhật ký cũng khác (`cancelled` và `order_cancelled_by_field`).
- **d6. «Sửa số khách» (HDV) và «Sửa số khách dịch vụ» / «Lưu số khách» (văn phòng)** là cùng một việc, hai tên, hai route (A8, A9; `bang-tham-chieu-viec.ts:635`, `:1236`, `:1300`).
- **d7. «Nhập khoản thu» và «Ghi khoản thu này»** cùng route B1 (`web/order.ts:1270`, `:1411`); bảng từ giữ tên thứ hai có chủ ý (`src/shared/bang-tu-giao-dien.ts:95-98`).
- **d8. Cùng một đơn, cùng một bước, hai người xem nhận hai câu giữ khác nhau về bản chất.** Người nội bộ luôn nhận câu theo công nợ đại lý; tài khoản giữ quyền Đối tác chỉ nhận câu đó khi mở được phiếu, không thì nhận câu cũ theo số bán lẻ (`billing/index.ts:204-213`, `:264-266`). Có chủ ý (ADR-0271 Đ2) nhưng là hai «sự thật» cho một trạng thái.

### (e) Người bấm không tự biết điều kiện

- **e1. Hướng dẫn viên và bước «Xác nhận khách đã trả đủ» ở đơn đại lý.**
  - Thấy trước khi bấm: ở «Việc của tôi» là số **bán lẻ** («Còn thu», xin riêng bằng `banLe: true` — `web/viec-cua-toi.ts:605-607`); ở trang đơn là Tổng cộng, «Khách hàng đã trả trước», «Còn lại» bán lẻ (`web/order.ts:691-700`). HDV **không mở được** phiếu công nợ (`cong-no-dai-ly.ts:19`, `:25`; ô `dai-ly.nop.ghi-thay` của FIELD = none).
  - Điều kiện thật: Công nợ còn lại của đại lý. HDV chỉ biết qua một dòng chữ «Đang giữ đơn: Đối tác còn nợ Tour Đảo X ₫ — chờ đối tác thanh toán. Ai xử lý: Kế toán.» (`web/order.ts:737-741`).
  - Câu này đủ để biết phải nhờ Kế toán, nhưng (i) không nói HDV tự gỡ được bằng cách ghi đủ khoản thu bán lẻ (do c2); (ii) khi bấm bị 409, máy chỉ trả câu, không kèm «ai xử lý» (`service.ts:770`), trang tải lại mới hiện đủ.
  - Khi không bị chặn mà máy sẽ tự ghi X > 0: HDV chỉ thấy câu «Máy sẽ ghi khách đã trả đối tác X ₫» trong hộp hỏi lại (`web/order.ts:1246-1248`) — HDV không có cách nào kiểm điều đó.
- **e2. Con số nợ đại lý lọt ra cho vai không được xem phiếu.** Đường đọc trang đơn chỉ lọc tài khoản giữ quyền Đối tác; mọi người nội bộ xem được tiền của đơn (HDV phụ trách, Bán hàng, Thực tập trên đơn mình) đều nhận phiếu để dựng câu giữ (`billing/index.ts:204-213`, `:266`), nên đọc được «Đối tác còn nợ Tour Đảo X ₫». Trong khi luật xem phiếu ghi rõ «Bán hàng, Hướng dẫn viên, Thực tập: không» (`cong-no-dai-ly.ts:19`). **Chưa chắc** đây là hở hay chủ ý: ba vai này có `order.terms.view` trong phạm vi đơn (`permissions.ts:285`), tức vốn xem được hoa hồng của đơn.
- **e3. «Duyệt trả sau»: hộp hỏi không cho biết số nợ sẽ duyệt, hai mức trần, hạn trả.** Hộp chỉ có một câu chung và ô lý do (`web/duyet-tra-sau.ts:39-45`). Bán hàng không có `credit.approval_policy.view` lẫn `credit.limit.view` (`permissions.ts:228`, `:250`). Khi bị chặn, câu máy trả có nêu số (`src/shared/duyet-tra-sau.ts:61-63`) — đủ để hiểu, nhưng chỉ biết sau khi bấm.
- **e4. Đối tác bấm «Đã chuyển tiền»:** cùng lần gửi máy ghi luôn «Khách đã trả bạn X ₫»; form có hiện số X và câu «Gửi khoản này cũng ghi nhận số tiền trên là khách đã trả cho bạn.» (`web/khoan-nop-ui.ts:128-129`) — đủ thông tin, nhưng đối tác không bỏ hay sửa được X (`:151`).
- **e5. Kế toán bấm «Hoàn thành»:** thấy đủ tên và số từng bên còn nợ (`rules.ts:1123-1126`) — không thấy thiếu.

### (f) Dấu vết

- **f1. `order_delivered` không có chi tiết** (`service.ts:798`): không ghi Công nợ còn lại lúc bấm, không ghi đơn đi luật công nợ hay luật bán lẻ, không ghi số X máy tự ghi. Khoản máy ghi chỉ để lại dòng `payment_recorded` chữ «lúc xác nhận khách đã trả đủ» (`service.ts:366`), **không phân biệt được với khoản người bấm tự nhập**, không số tiền, không người thu trong nhật ký (số nằm ở bảng khoản thu).
- **f2. Nhật ký tiền thiếu số / thiếu lý do:** `payment_recorded` (không số, không người thu — `service.ts:366`), `ledger_refund` (trống — `service.ts:1107`), `deposit_refund_paid` (trống — `coc.ts:284`), `deposit_transferred_out/in` (trống — `coc.ts:341-342`), `ledger_company_received` và `ledger_counterparty_confirmed` (trống — `service.ts:934`, `:992`), `order_completed` (trống — `service.ts:851`). `credit_limit_set` ghi số mới, không ghi số cũ (`billing/index.ts:1148`). Số tiền các lệnh này có trong bảng sổ; điều thiếu là dòng nhật ký không tự đọc được.
- **f3. Lịch sử đơn ẩn chính các bước tiền của quan hệ đại lý – Tour Đảo.** Với mọi người nội bộ trừ Toàn quyền, và với Đối tác, lịch sử đơn **không có** dòng nào của khoản nộp: ghi, ghi thay, xác nhận, từ chối (`src/shared/lich-su-noi-bo.ts:122-125`; `src/shared/lich-su-doi-tac.ts:109-110`). Chú thích ghi «mặc định ẩn … cho tới khi chủ xếp loại». Kế toán mở lịch sử đơn thấy «Xác nhận đã nhận» của khoản «Công ty thu» (`ledger_company_received`, `lich-su-noi-bo.ts:48`) nhưng không thấy «Xác nhận đã nhận» của khoản nộp.
- **f4. Cũng ẩn với người nội bộ không phải Toàn quyền:** «Duyệt trả sau», «Ân hạn» (`lich-su-noi-bo.ts:81`), «Bên kia đã nhận» (`:109`), «Đã nộp về công ty» (`:76`; dòng này vốn không gắn đơn), mọi dòng phân định (`:81`). Trong khi «Ghi hoàn cho khách», «Sửa khoản thu đã ghi», duyệt hoàn / chuyển cọc lại hiện. Ranh giới hiện / ẩn không theo một quy tắc dễ nói bằng lời.
- **f5. Đối tác thấy trong lịch sử:** lập, sửa, xác nhận, huỷ (chỉ nhãn nhóm lý do), sửa số khách (cắt lý do), `payment_recorded`, `order_delivered`, `order_completed` (`lich-su-doi-tac.ts:27-43`). Đối tác **không thấy**: khoản nộp của chính mình, Duyệt trả sau và Ân hạn trên đơn của mình (`:100`), hoàn tiền (`:56`). Mọi dòng trả cho người không phải Toàn quyền đều không có tên người làm (`lich-su-noi-bo.ts:1-4`, ADR-0131).

---

## 4. Riêng tài khoản Đối tác: mọi nút tiền trên đơn đứng tên mình

Hai loại đơn: **(I)** đơn tự lập; **(II)** đơn nhân viên lập giùm, đối tác là bên đặt (xem được nhờ ADR-0271, cờ `laBenDat` chỉ áp bốn ô XEM — `permissions.ts:515`).

| Nút / dòng | Đơn (I) tự lập | Đơn (II) lập giùm | Dẫn tới số nào |
|---|---|---|---|
| Thẻ «Thanh toán»: Tạm tính, Giảm giá, Tổng cộng, «Khách hàng đã trả trước» / «Đã thu», «Còn lại» (`web/order.ts:691-700`) | thấy | thấy | **Giá bán lẻ** và tiền khách lẻ đã trả. Đây là quan hệ khách – đại lý, thứ chủ nói Nền tảng không theo dõi |
| «Nhập khoản thu», đặt ngay dưới «Còn lại» (`web/order.ts:750-753`) | có (đơn đã xác nhận, chưa «Khách đã trả đủ») | **không** (`payment.receive` own = người lập, `billing/index.ts:256`) | Số **bán lẻ**: ô tiền điền sẵn «Còn lại». Người thu chỉ «Tôi thu», hoặc thêm «Công ty (vào tài khoản công ty)» khi công tắc ADR-0178 bật (`ben-kia-hien-thi.ts:26-35`). Không đụng Công nợ còn lại, trừ khoản «Công ty thu» chờ đối chiếu làm giảm trần nộp (`cong-no-dai-ly.ts:45`) |
| «Thanh toán đơn này cho công ty Tour Đảo» (`web/order.ts:767-771`; danh sách `web/orders.ts:133-138`) | có khi đơn đã xác nhận và là đơn đại lý | có (bên đặt là mình) | Mở phiếu: Tổng công nợ (giá đại lý), Đã thu (Tour Đảo đã nhận), **Công nợ còn lại**, hạn trả, QR đúng số còn được nộp (`web/order.ts:1525-1527`). Đơn nháp: câu «Phiếu công nợ có sau khi đơn được xác nhận.» (`:773`) |
| «Đã chuyển tiền» trong phiếu (`web/khoan-nop-ui.ts:168-177`) | có khi còn trần và không có khoản chờ | có (điều kiện là hồ sơ mình = bên đặt, không phải người lập — `receipt/index.ts:115`) | Số nộp ≤ trần = Công nợ còn lại − khoản nộp chờ − khoản «Công ty thu» chờ (`cong-no-dai-ly.ts:45`). **Kèm theo**: máy ghi «Khách đã trả bạn X ₫» với X = phần bán lẻ chưa có trên sổ (`khoan-nop-ui.ts:113`, `:128`) |
| «Xem biên lai» của khoản nộp (`khoan-nop-ui.ts:20`) và của khoản thu | có | khoản nộp: có; ảnh khoản thu: không (`payment.proof.view` own, `permissions.ts:165`) | không số |
| Dòng «Đang giữ đơn: …» (`web/order.ts:737-741`) | thấy | thấy | Mở được phiếu ⇒ «Đối tác còn nợ Tour Đảo X ₫ — chờ đối tác thanh toán. Ai xử lý: Kế toán» (X = công nợ đại lý). Không mở được phiếu ⇒ câu cũ theo số bán lẻ (`billing/index.ts:204-213`) |
| «Gửi đơn», «Rút lại» (A2, A3) | có | không | không số; đổi trạng thái |
| «Huỷ đơn» (A5) | có, trừ đơn đã mở vé hoặc đã «Khách đã trả đủ» | **không** | Đơn đã có tiền mà huỷ thì tiền sang khối «Tiền của đơn huỷ»; Đối tác chỉ xem, mọi nút ở đó thuộc KT / QT / TQ (cờ ở `billing/index.ts:238-248`) |
| «Tạo biên nhận cho khách» (`bang-tham-chieu-viec.ts:104-105`) | có | chưa kiểm | Biên nhận theo **giá bán lẻ**, không ghi gì |
| Danh sách «Đơn hàng»: cột tiền (`web/orders.ts:142-154`) | đơn đã xác nhận có phiếu: **số nợ đại lý**; đơn khác: số bán lẻ | như bên trái | `billing/index.ts:698-727` (đường `doi-tac`) |
| Trang «Trả sau của tôi» (`web/tra-sau-cua-toi.ts`) | chỉ xem | chỉ xem | Hạn mức đã ẩn số (ADR-0198), đang nợ, từng đơn nợ — **chưa đọc thân trang** |

Đối tác **không có**: «Xác nhận khách đã trả đủ», «Hoàn thành», «QR thanh toán» (`web/order.ts:761`), «Duyệt trả sau» (`duyet-tra-sau-route.ts:70`), «Sửa số khách dịch vụ» (`permissions.ts:141`), mọi nút khối Kế toán, mọi nút tiền đơn huỷ, sổ công nợ (`ledger.view` = none, `permissions.ts:201`).

Điều đáng nêu nhất ở phần này: trên cùng một trang đơn, Đối tác có **hai nút tiền dẫn tới hai hệ số khác nhau** — «Nhập khoản thu» (số bán lẻ, quan hệ khách – đại lý) đứng ngay dưới «Còn lại», còn nút về khoản thật sự phải trả Tour Đảo nằm cuối khối «Hoa hồng của bạn». Thẻ «Thanh toán» không có dòng nào ghi Công nợ còn lại với Tour Đảo; số đó chỉ hiện sau khi bấm mở phiếu, hoặc ở danh sách đơn.

---

## 5. Bảng tóm tắt «Lệnh × Vai»

Ký hiệu: **B** = bấm được và có nút · **b** = bấm được trong phạm vi hẹp (đơn mình lập / đang phụ trách / là bên đặt) · **x** = chỉ xem (thấy nút nhưng bên trong không có lệnh cho vai này) · **–** = không. TX, TXĐT, NS: «–» ở mọi dòng. QLBH = như BH, trừ dòng có ghi riêng.

| Lệnh | BH | QLBH | KT | QT | TQ | HDV | ĐT | TT |
|---|---|---|---|---|---|---|---|---|
| Xác nhận đơn (A1) | b | b | – | B | B | – | – (phải Gửi đơn) | b |
| Gửi đơn (A2) | – | – | – | – | – (route chặn) | – | b | – |
| Còn vé / Hết vé / Huỷ đơn chờ (A4) | B | B | – | B | B | – | – | – |
| Huỷ đơn (A5, A6) | b | b | – | B | B | b (trước hết ngày đi) | b (đơn tự lập, chưa mở vé) | b |
| Sửa số khách sau xác nhận (A8, A9) | b | b | B | B | B | b | – | – |
| Nhập khoản thu (B1) | b | b | B | B | B | b | b (đơn tự lập) | b |
| QR thanh toán — số bán lẻ (B2) | B | B | B | B | B | b | – | b |
| Thanh toán đơn này cho công ty Tour Đảo — mở phiếu (B3) | b (làm thay) | b | B | x | B | – | b | – |
| Đã chuyển tiền (B4) | – | – | – | – | – | – | b (là bên đặt) | – |
| Ghi đối tác đã chuyển tiền (B5) | b | b | B | – | B | – | – | – |
| Xác nhận đã nhận / Từ chối khoản nộp (B6) | – | – | B | – | B | – | – | – |
| Xác nhận đã nhận «Công ty thu», Bên kia đã nhận (B7, B8) | – | – | B | – | B | – | – | – |
| Sửa / Huỷ khoản thu, Ghi bù (B9, B10) | – | – | B | – | B | – | – | – |
| Đã nộp về công ty (B11) | – | – | B | – | B | – | – | – |
| Ghi hoàn cho khách (B12) | – | – | B | – | B | – | – | – |
| **Xác nhận khách đã trả đủ (A10)** | – | – | **B** | **B** | **B** | **b** | – | – |
| **Hoàn thành (A11)** | – | – | **B** | – | **B** | – | – | – |
| Đề nghị phân định (B13) | – | – | B | B | B | – | – | – |
| Phân định ai chịu (B14) | – | – | – | B | B | – | – | – |
| Gửi yêu cầu điều chỉnh công nợ (B16) | – | – | B | – | B | – | – | – |
| Duyệt điều chỉnh công nợ (B17) | – | – | B | B | B | – | – | – |
| Duyệt hoàn thu trước của đơn huỷ (C1) | – | – | – | B | B | – | – | – |
| Ghi chi hoàn đơn huỷ (C4) | – | – | B | – | B | – | – | – |
| Duyệt trả sau (D1) | b | **B** | B | B | B | – | – | – |
| Ân hạn (D2) | – | – | – | B | B | – | – | – |
| Cấp / đóng hạn mức (D3) | – | – | – | B | B | – | – | – |
| Lấy / Sửa hoa hồng của đơn (D6, D7) | – | – | B | B | B | – | – | – |
| Khoá tháng (B19) | – | – | B | – | B | – | – | – |

---

## 6. Điều chưa kiểm (để người đọc không hiểu nhầm là «không có»)

- Chưa đọc thân các route `pricing` (hoa hồng, mức TA, phí đưa đón), `thung-rac-route.ts`, `ledger/ky/:period/khoa`; cột quyền của nhóm này lấy theo chú thích ma trận.
- Chưa đối chiếu từng nút ở `web/so-cong-no.ts`, `web/phan-dinh.ts`, `web/hoa-hong-*.ts`, `web/o-tra-sau.ts`, `web/home.ts` (ngoài các dòng đã dẫn) với ô máy chủ.
- Chưa kiểm số «còn … chưa nộp» ở bước Hoàn thành có trùng «Công nợ còn lại» của phiếu công nợ (c8).
- Chưa mở Nền tảng chạy thật; mọi điều trên là đọc mã, không phải quan sát màn hình.
- Không xét các lệnh vé (cấp vé, mở vé theo cổng tiền) dù chúng phụ thuộc trạng thái tiền.
