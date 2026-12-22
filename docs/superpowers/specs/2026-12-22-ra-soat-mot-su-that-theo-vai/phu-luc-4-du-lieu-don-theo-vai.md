# Rà 4 — Dữ liệu của ĐƠN HÀNG (không tính tiền) theo từng vai

Ngày 22/12/2026. Chỉ đọc mã ở cây làm việc `error-check-root-cause-3d6bfe` (đỉnh `0b667e5e8`). **Chưa nhìn màn chạy thật, chưa chạy bài kiểm nào, chưa bấm thử.**
Tiền đã rà ở lượt 1 (`docs/superpowers/specs/2026-12-22-ra-soat-mot-su-that-theo-vai/`), ở đây không rà lại; chỗ nào lượt 1 đã ghi thì chỉ trỏ về.

Mức chắc chắn: **Chắc** = đã đọc cả đầu máy chủ lẫn đầu màn hình; **Khá chắc** = đọc mã một mạch, chưa chạy; **Chưa chắc** = suy đoán, cần người kiểm.

## 0. Vai và ô quyền dùng trong báo cáo

Viết tắt: BH = Bán hàng (`SALES`), QLBH = Quản lý bán hàng (`SALES_MANAGER`, luôn kèm `SALES` nên như BH trừ khi ghi khác), KT = Kế toán, QT = Quản trị, QTHT = Quản trị hệ thống, HDV = Hướng dẫn viên (`FIELD`), TT = Thực tập, NS = Nhân sự, TX = Tài xế công ty.
**Nhóm «Đối tác» (bên ngoài công ty)** gồm `PARTNER` và `DRIVER_PARTNER` (`src/shared/permissions.ts:37`). Mọi nghề bên ngoài (lữ hành, lễ tân, taxi, cộng tác viên, HDV độc lập) chạy chung mã `PARTNER`, cùng một màn. Dòng con khác nhau thật sự trong mã:

| Dòng con của «Đối tác» | Định nghĩa trong mã | Khác gì |
|---|---|---|
| ĐT-tự lập | người lập đơn = chính tài khoản (`orders.staff_id`) | đủ: sửa nháp, «Gửi đơn», huỷ, hành khách, vé |
| ĐT-đứng tên | hồ sơ là bên đặt, đơn do người khác lập, đã rời nháp (`laBenDatCuaDon`, `src/shared/ben-dat-cua-toi.ts:11`; ADR-0271) | chỉ xem; người lập đổi thành «Tour Đảo»; không vé, không người phụ trách |
| ĐT-quản lý tổ chức | người quản lý có hiệu lực của tổ chức là bên đặt (ADR-0213) | thấy đơn đã gửi lên của thành viên; thay nháp thành viên |
| ĐT-thành viên | lập đơn thay mặt tổ chức (`acting_link_kind = MEMBER`) | không «Gửi đơn», gửi người quản lý |
| Tài xế đối tác | `DRIVER_PARTNER` | **không vào màn đơn nào** (`order.view` = none, `permissions.ts:112`); chỉ thấy khách qua chuyến mình lái — ngoài phạm vi rà này |

Ô quyền quyết định ai thấy gì của đơn (`src/shared/permissions.ts`): `order.view` :112 (BH/KT/QT/QTHT mọi đơn; HDV đơn đang phụ trách; ĐT, TT đơn mình lập; TX, TXĐT, NS không), `order.history.view` :114, `contact.view` :115, `order.modify` :117, `order.trip.edit` :118, `order.confirm.review` :130, `order.submit` :133, `order.cancel` :142, `dispatch.assign/claim` :146–147, `dispatch.sales.*` :150–152, `ve.cap.send` :334, `order.pool.view` :345, `trip.view` :427, `data.trash/restore` :477–478.

## 1. Bảng: sự thật — màn — nhãn — nguồn — ai thấy — ai quyết

«MC» = máy chủ quyết; «TD» = trình duyệt tự suy.

| Sự thật | Màn (tệp:dòng) | Nhãn nguyên văn | Nguồn (route, trường) | Ai thấy | MC / TD |
|---|---|---|---|---|---|
| Mã đơn | thẻ đơn, phần xổ `web/order-card.ts:171`; trang đơn thanh trên `web/order.ts:1616`; Đơn chờ xác nhận `web/cho-xac-nhan.ts:34`; Việc của tôi; ảnh gửi khách `src/shared/order-confirmation.ts:215` | «Mã đơn: …», «Mã đơn» | `GET /api/orders` `orderCode`; `GET /api/orders/:id` | mọi vai xem được đơn | MC |
| Trạng thái | thẻ `order-card.ts:95`; trang đơn `order.ts:658`; ảnh `order-confirmation.ts:214`; Việc của tôi `src/shared/viec-cua-toi.ts:55`; bộ lọc `src/shared/loc-don.ts:122`; «Chọn nhiều đơn» `web/orders.ts:234` | «Chưa xác nhận», «Chờ xác nhận», «Đã xác nhận», «Khách đã trả đủ», «Hoàn thành», «Đã huỷ»; riêng HDV có «Đã đi tour» | `status`, `deliveredAt`, `completedAt`, cờ `dangCho` (thẻ: `repository.ts` `donDangChoXacNhan`; trang: `xacNhan.yeuCau`) → `trangThaiHienThi` (`src/shared/order-status-label.ts:31`) | mọi vai; khách đọc ảnh luôn thấy «Chờ xác nhận» cho đơn nháp (`src/modules/receipt/rules.ts:143`, ADR-0166 câu 5) | MC, trừ «Đã đi tour» (TD theo ngày) |
| Đơn nháp của người khác | danh sách | (không hiện) | `repository.ts:642` «nháp chỉ hiện cho người lập» (ADR-0135 Đ1) | chỉ người lập; người xét duyệt thấy ở «Đơn chờ xác nhận»; người quản lý tổ chức thấy nháp đã gửi lên | MC |
| Người lập | thẻ phần xổ `order-card.ts:174`; trang đơn `order.ts:652`; bộ lọc `web/orders.ts` (ô «Người lập») | «Người lập: …», «Lập ‹giờ› bởi ‹tên›», «Đơn tôi lập» | `staffName` | BH, KT, QT, QTHT, HDV, TT, ĐT-tự lập; ĐT-đứng tên nhận «Tour Đảo» (`ben-dat-cua-toi.ts:15`, ADR-0271 Đ1 mục 5); ẩn được ở trang đơn theo chính sách (ADR-0195) | MC (che); TD (ẩn theo chính sách) |
| Hướng dẫn viên của đơn (mã gọi là «người phụ trách», ô HANDLE) | thẻ phần xổ `web/orders.ts:181–182`; trang đơn `order.ts:545–567`; form `web/order-form.ts:568–577`; ảnh `order-confirmation.ts:215` | «HDV: ‹tên›», chip «Chờ nhận», khối «Hướng dẫn viên», ảnh: «Nhân viên phụ trách» | `GET /api/dispatch/handlers` (`src/modules/dispatch/index.ts:205`) | BH, KT, QT, QTHT; HDV lấy tên từ phiên; **ĐT, TT không** (403, ADR-0019; `handler-view.ts` `hoiDuocNguoiPhuTrach`) | MC |
| Bán hàng phụ trách (màn gọi là «Người phụ trách») | thẻ `orders.ts:199`; trang đơn `order.ts:581–632`; form `order-form.ts:601–613` | «Phụ trách: ‹tên›», «Đang mời ‹X› · còn N phút», «Chờ Bán hàng nhận», khối «Người phụ trách» | `GET /api/dispatch/ban-hang` (`src/modules/dispatch/ban-hang-route.ts:56`) | BH, KT, QT, QTHT, HDV đủ; ĐT-tự lập, TT **chỉ tên** (:72, :90); ĐT-đứng tên không có dòng (không qua `order.view` ở :82) | MC |
| Bên đặt | trang đơn `order.ts:1662`; form `web/o-doi-tac.ts:234` | «Bên đặt (đối tác)» / «Hồ sơ khách»; giá trị trống: «Chưa gắn hồ sơ khách», «Đã có đối tác» | `bookerName`, `bookerLaDoiTac`, `coBenDat` | BH, KT, QT, QTHT, HDV, ĐT; TT chỉ biết «Đã có đối tác» (`orders/index.ts:337–339`, ADR-0250 Đ6). **Danh sách đơn không có trường này cho ai** (`contracts.ts:587–611`) | MC |
| Tên khách, số liên hệ | thẻ `order-card.ts:94,111–115`; Trang chủ `web/home.ts:141–164`; trang đơn `order.ts:1658–1659`; Việc của tôi `web/viec-cua-toi.ts:579–580`; ảnh `order-confirmation.ts:224,237` | cột «Khách»; «Tên», «Số điện thoại»; «Gọi»; ảnh: «Họ tên», «Họ tên khách» | `customerName`, `customerPhone`; cổng `contact.view` (`orders/index.ts:1589–1591`, :1864) | BH, KT, QT, QTHT; HDV đơn phụ trách; ĐT, TT đơn mình; người xét duyệt đơn chờ **bị cắt** (`xac-nhan-chung.ts:556`); hàng chờ của HDV không có | MC |
| Số khách | thẻ `order-card.ts:118`; đầu trang đơn `order.ts:644` (`soKhachDon`); khối Hành khách `order.ts:343`; Đơn chờ xác nhận `cho-xac-nhan.ts:24`; Việc của tôi `viec-cua-toi.ts:367` | «2NL 1TE»; «8 người lớn, 1 trẻ em»; «x/y khách đã có tên»; «N khách» | `pax` (cộng mọi dịch vụ), `soKhachDoan`, `soKhach` | mọi vai xem được đơn | MC, bốn công thức (xem A1) |
| Dịch vụ | thẻ `order-card.ts:79–82`; trang đơn `web/order-services.ts:55` | «‹dịch vụ đầu› +N dịch vụ»; khối «Dịch vụ» | `serviceNames`, `services[]` | mọi vai xem được đơn | MC |
| Ngày đi | thẻ `order-card.ts:85`; đầu trang đơn `order.ts:643`; Đơn chờ xác nhận `cho-xac-nhan.ts:24`; Việc của tôi `viec-cua-toi.ts:27` | cột «Ngày đi», «Chưa có ngày đón»; «Chưa có ngày khởi hành»; «Đi ngày …», «Chưa có ngày đi»; ảnh «Khởi hành» | `trip.departDate` (dịch vụ đầu), `services[].departDate` | mọi vai | MC, ba cách chọn (xem A3) |
| Nơi đón, giờ đón | thẻ `order-card.ts:126–128`; Trang chủ `home.ts:153`; trang đơn khối «Đưa đón» `order.ts:301–321`; Việc của tôi `viec-cua-toi.ts:368`; hàng chờ `src/modules/orders/pool.ts:57`; ảnh `order-confirmation.ts:237,247–248,279` | «Đón tại …»; «Đón: …»; «Chưa chốt giờ», «Chưa có nơi đón», «Chưa chốt nơi trả»; ảnh: «Xe đón khách», «Địa chỉ», «Địa chỉ đón», «Giờ đón» | lượt đưa đón `legs[]`; thẻ dùng dẫn xuất `chieuDiDau` (`src/shared/chang-dua-don.ts:327`) | mọi vai xem được đơn; hàng chờ của HDV: nơi đón đã che dãy số (ADR-0030 S23-2) | MC |
| Xe, tài xế đón | trang đơn `order.ts:246–258` | «Xe đón», «Chưa xếp xe» | `GET /api/van-chuyen/xe-cua-don/:id`; cổng `trip.view` + `order.view` mọi đơn (`src/shared/xe-tren-don.ts:8`) | BH, KT, QT, QTHT; **HDV, ĐT, TT không** | MC |
| Hành khách (họ tên, năm sinh) | trang đơn `order.ts:338–361` | khối «Hành khách», «x/y khách đã có tên» | `GET /api/orders/:id/passengers` (`orders/index.ts:2373`), cổng `contact.view` | BH, KT, QT, QTHT, HDV phụ trách, ĐT, TT đơn mình, ĐT-đứng tên | MC |
| Vé trên đơn | trang đơn `web/ve-don.ts:38–73` | khối «Vé điện tử»; «‹nhóm›: x/y vé», «Thiếu N vé», «Đã dùng x/y», nút «Cấp vé» | `GET /api/ve/don/:orderId` (`src/modules/ve-dien-tu/index.ts:787`) | BH, KT, QT, QTHT; ĐT-tự lập; **HDV, TT, ĐT-đứng tên không** (:794; ADR-0170 Đ1) | MC (dữ liệu); TD dựng khối theo `order.ts:1671` |
| «Cần kiểm vé» / lý do chờ | trang đơn dải `web/xac-nhan-don-ui.ts:91–100`; Đơn chờ xác nhận `cho-xac-nhan.ts:35–36` | «Chờ xác nhận · còn N phút · ‹lý do›», «Quá hạn», «Cần Quản trị đặt gấp» | khối `xacNhan` (`src/modules/orders/xac-nhan-chung.ts:567`); `GET /api/orders/cho-xac-nhan` | người lập; người giữ `order.confirm.review` (BH, QT, QTHT) | MC |
| Ghi chú khách, ghi chú dịch vụ | thẻ phần xổ `order-card.ts:176`; trang đơn `order.ts:1661`; Việc của tôi `viec-cua-toi.ts:349` | «Ghi chú», «Ghi chú: …» | `customerNote`, `services[].note` | như tên khách; người xét duyệt: ghi chú khách bị cắt, ghi chú dịch vụ của đơn đối tác bị che dãy số (`xac-nhan-chung.ts:559`) | MC |
| Lý do huỷ | trang đơn, **trong khối tiền** `order.ts:853`; lịch sử | «Lý do huỷ: ‹lý do› · ‹nhóm› · ngày …»; «Tiền của đơn huỷ» | `GET /api/orders/:id/payments` → `coc.lyDoNhan` (`src/modules/billing/coc.ts:150`) | ai tải được khối tiền; lịch sử của ĐT chỉ còn nhãn nhóm (`src/shared/lich-su-doi-tac.ts:37`) | MC |
| Lịch sử thay đổi | trang đơn `order.ts:1682–1699` | khối «Lịch sử»; nhãn hành động ở `src/shared/audit-actions.ts` | `history` (`orders/index.ts:1878–1884`) | QTHT đủ tên; nội bộ khác: danh sách cho phép, **không tên** (`src/shared/lich-su-noi-bo.ts`, ADR-0131); ĐT: danh sách hẹp hơn (`lich-su-doi-tac.ts:27–44`); BH chỉ đơn mình lập / phụ trách | MC |
| Đơn trong Thùng rác | `web/thung-rac.ts:356`; dải ở trang đơn `order.ts:1932–1958` | «Đơn này đã bị xoá.», «Khôi phục» | `GET /api/orders/thung-rac` (`src/modules/orders/thung-rac-route.ts:78`): mã đơn, tên khách, ai xoá, lúc, lý do | chỉ QTHT (`data.restore`); người khác mở đường dẫn nhận 410 | MC |

## 2. Chỗ lệch

Cột «Đứng sau» ghi quyết định tìm thấy trong chú thích cạnh mã; có quyết định thì đây không phải lỗi mã mà là điều cần chủ xem lại dưới nguyên tắc mới.

### (A) Cùng một sự thật, hai giá trị

| Mã | Điều thấy | Tệp:dòng | Chắc | Đứng sau |
|---|---|---|---|---|
| A1 | **«Số khách» của một đơn có bốn cách tính.** Thẻ đơn, Trang chủ, đầu trang đơn: cộng dồn mọi dịch vụ, đủ bốn loại (đoàn 4 người mua 2 dịch vụ hiện «8NL», «8 người lớn»). Khối Hành khách ngay bên dưới: «x/**4** khách đã có tên» (dịch vụ đông nhất). Đơn chờ xác nhận: cộng dồn nhưng **bỏ em bé**. Việc của tôi và vé: theo từng dịch vụ. | `repository.ts:183`; `src/shared/order-view.ts:75–79`; `src/shared/hanh-khach.ts:162`; `xac-nhan-route.ts:194`; `viec-cua-toi.ts:367` | Chắc | ADR-0047 R9 (đoàn = dịch vụ đông nhất); bản 1.39 (cộng mọi dịch vụ). Không thấy quyết định nào đặt hai cách cạnh nhau |
| A2 | **Người quản lý tổ chức** mở nháp của thành viên đang chờ văn phòng: thẻ ở danh sách ghi «Chờ xác nhận», trang đơn ghi «Chưa xác nhận». Thẻ lấy cờ theo đơn; trang lấy theo khối `xacNhan`, mà khối này là `null` với người không phải người lập và không giữ ô xét duyệt. | `repository.ts` (cờ `dangCho`, khối `toSummaryDtos`); `xac-nhan-chung.ts:572`; `order.ts:660` | Khá chắc | — |
| A3 | **«Ngày đi của đơn» có ba cách chọn**: thẻ và đầu trang đơn lấy dịch vụ đầu tiên; Đơn chờ xác nhận lấy ngày sớm nhất; Việc của tôi và hàng chờ lấy ngày muộn nhất. Chỉ lệch ở đơn cũ có dịch vụ khác ngày. | `repository.ts:174–186`; `order.ts:642–643`; `xac-nhan-route.ts:190`; `src/shared/viec-cua-toi.ts:34`; `pool.ts:40` | Chắc về mã; ảnh hưởng hẹp | ADR-0021 (một ngày cho cả đơn); «đơn cũ lệch ngày» còn mở |
| A4 | **«Chưa phụ trách ‹N› · Chờ người nhận»** ở Trang chủ đếm mọi đơn đã xác nhận chưa có HDV, **kể cả đơn đã qua ngày đi, đã «Khách đã trả đủ», đã «Hoàn thành»** (không ai nhận được nữa). «Chờ nhận ‹M›» của HDV chỉ gồm đơn chưa qua ngày đi. Hai màn cùng nói «chờ nhận», hai con số. | `repository.ts:900–902`; `pool.ts:79–83`; `home.ts:857` | Chắc | ADR-0020 đ7, ADR-0030 S20-13, ADR-0135 Đ3 (chỉ nói «đã xác nhận») |
| A5 | **Nơi đón**: lượt chưa có nơi đón thì trang đơn in «Chưa có nơi đón»; thẻ đơn, Trang chủ, Việc của tôi của HDV **không in gì** (dẫn xuất trả `null`). Thẻ chỉ mang nơi đón của dịch vụ đầu; lượt chiều về không hiện ở thẻ và Việc của tôi. | `chang-dua-don.ts:327`; `order-card.ts:126`; `viec-cua-toi.ts:368`; `order.ts:318` | Chắc | ADR-0221 Đ3, ADR-0258 |
| A6 | Nơi đón, số khách ở **chuyến xe** là bản do máy đồng bộ chép từ đơn; khi máy không nối được (`capNhatTay`) thì chuyến giữ số cũ tới khi người xếp xe bấm cập nhật. Câu nhắc chỉ hiện một lần cho người vừa sửa. | `src/shared/contracts.ts:811`; `order.ts:202` | Chưa chắc (chưa đọc phần chuyến) | ADR-0104 Đ2 |
| — | Trạng thái ở «Việc của tôi», bộ lọc và «Chọn nhiều đơn» khác huy hiệu trên thẻ: **đã ghi ở lượt 1** (README mục 5 dòng D7; phụ lục 2 mục D1). | | | |

### (B) Một sự thật nhiều tên, một tên hai thứ

| Mã | Điều thấy | Tệp:dòng | Chắc | Đứng sau |
|---|---|---|---|---|
| B1 | **Chữ «phụ trách» chỉ hai người khác nhau.** Hướng dẫn viên của đơn: «HDV: …», khối «Hướng dẫn viên», «Chờ nhận», «Đơn chưa có HDV nhận»; nhưng cũng là «Chưa phụ trách» (ô số điện thoại), «Chưa có người phụ trách» (chip lọc; ô chọn lại ghi «Chỉ đơn chưa có Hướng dẫn viên»), «Nhân viên phụ trách» (ảnh gửi khách), «Bạn chưa được giao phụ trách đơn nào» (Việc của tôi). Bán hàng phụ trách: «Phụ trách: …», khối «Người phụ trách», «Đơn chưa có người phụ trách». Thẻ «Đơn chưa có người phụ trách» và ô «Chưa phụ trách» đứng cùng Trang chủ, là hai con số của hai người khác nhau. | `handler-view.ts:12,17`; `ban-hang-dong.ts:6`; `home.ts:857`; `viec-cua-ban.ts:120,137–138`; `loc-don.ts:128`; `orders.ts:399`; `order-confirmation.ts:215`; `viec-cua-toi.ts:404`; `order.ts:567,628` | Chắc | ADR-0030 điều 3 (Q-A2), ADR-0142 và lời chủ 5/11 đặt tên hai khối; các nhãn cũ chưa đổi theo |
| B2 | **Bên đặt có ít nhất bảy tên**: «Bên đặt (đối tác)», «Hồ sơ khách», «Bên đặt:», ô «Đặt qua đối tác», nút «Đổi khách», dòng lịch sử «Đổi khách» kèm chữ «hồ sơ khách “…”», giá trị «Chưa gắn hồ sơ khách» / «Đã có đối tác». Nút đổi bên đặt mang chữ «khách». | `phan-doi-tac-hien-thi.ts:109–112`; `o-doi-tac.ts:234`; `src/shared/o-doi-tac.ts:15`; `booker.ts:67–69`; `order.ts:1787`; `audit-actions.ts:246`; `orders/index.ts:342` | Chắc | ADR-0011, ADR-0250 (7/12: chỉ phục vụ đối tác) |
| B3 | **Chữ «Khách» chỉ hai người.** Khi công tắc «Đối tác không nhập tên, số điện thoại khách» bật, máy chủ điền tên và số **của chính tài khoản đối tác** vào ô khách. Trang đơn biết và bỏ dòng «Tên»; còn cột «Khách» ở danh sách, dòng Trang chủ, «Gọi khách ‹tên›» của HDV, «Họ tên khách» trên ảnh gửi khách vẫn in tên đối tác như tên người đi tour. | `src/modules/orders/an-thong-tin-khach.ts` (`thanLapDonKhiAn`); `order.ts:1657–1659`; `order-card.ts:94`; `home.ts:164`; `viec-cua-toi.ts:579–580`; `receipt/rules.ts:145` | Chắc về mã; chưa kiểm công tắc đang bật hay tắt trên bản chạy thật | ADR-0154 Đ2, ADR-0228 |
| B4 | **Ngày đi**: «Ngày đi» (đầu cột), «Chưa có ngày đón» (ngay trong cột đó), «Chưa có ngày khởi hành», «Chưa có ngày đi», «Đi ngày», «Khởi hành». | `public/orders.html:23`; `order-card.ts:85`; `order.ts:643`; `cho-xac-nhan.ts:24`; `viec-cua-toi.ts:28`; `trip-form.ts:89` | Chắc | — |
| B5 | **Nơi đón**: «Đón tại», «Đón:», «Nơi đón», «Điểm đón» (bảng điều khiển trường), «Xe đón khách», «Địa chỉ», «Địa chỉ đón». | `order-card.ts:127`; `viec-cua-toi.ts:368`; `xac-nhan-hien-thi.ts:91`; `ui-truong.ts:220`; `order-confirmation.ts:237,248,279` | Chắc | — |
| B6 | **Bước xác nhận**: nút «Gửi kiểm vé» (văn phòng) và «Gửi đơn» (đối tác) cùng ghi một dòng lịch sử «Gửi kiểm vé»; trạng thái «Chờ xác nhận»; thẻ «Đơn chờ xác nhận» có nút «Kiểm vé»; bảng «Xác nhận đơn» có «Còn vé, xác nhận đơn»; lịch sử «Rút lại yêu cầu xác nhận». Ô Trang chủ vẫn ghi «Đơn nháp» trong khi trạng thái đã đổi tên thành «Chưa xác nhận». | `xac-nhan-hien-thi.ts:8,15`; `audit-actions.ts:56–57`; `viec-cua-ban.ts:117,133`; `home.ts:854`; `order-status-label.ts:11` | Chắc | ADR-0136, ADR-0166 |
| B7 | Câu giải thích quyền dùng chữ **«quản trị viên»**, không phải tên vai nào trên màn («Quản trị», «Quản trị hệ thống»). | `order-view.ts:126,138` | Chắc | — |

### (C) Sai ngôi với người đọc

| Mã | Điều thấy | Tệp:dòng | Chắc | Đứng sau |
|---|---|---|---|---|
| C1 | Đối tác mở đơn của mình đọc **«Bên đặt (đối tác): ‹tên chính họ›»**; ở form là «Bên đặt: ‹tên›». | `order.ts:1662`; `o-doi-tac.ts:234` | Chắc | — |
| C2 | Người không sửa được đơn đọc «Chỉ ‹người lập› (người lập đơn), **Hướng dẫn viên của đơn** hoặc quản trị viên mới được sửa, xác nhận hoặc huỷ đơn này». Hướng dẫn viên mở chính đơn đó lại đọc «Hướng dẫn viên không sửa, xác nhận hoặc huỷ đơn ở trang này». Ô quyền: HDV không sửa được (`order.modify` = none); «người phụ trách sửa được» chỉ đúng khi người đó giữ quyền Bán hàng. ĐT-đứng tên đọc «Chỉ Tour Đảo (người lập đơn), Hướng dẫn viên của đơn hoặc quản trị viên…». | `order-view.ts:117–128,138`; `permissions.ts:117` | Chắc | ADR-0009; lời chủ 5/11 đổi «người phụ trách» thành «Hướng dẫn viên» |
| C3 | Huy hiệu **«Cần Quản trị đặt gấp»** trong khi Bán hàng cũng đặt gấp được, và câu khác cùng tệp ghi «Nhờ Bán hàng hoặc Quản trị». | `xac-nhan-hien-thi.ts:11,61`; `permissions.ts:122` | Chắc | ADR-0107 (Bán hàng tự đặt gấp) |
| C4 | Khách đọc ảnh thấy «Nhân viên phụ trách: ‹tên HDV›»; trong Nền tảng «Người phụ trách» là Bán hàng. Tên Bán hàng phụ trách không có trên ảnh. | `order-confirmation.ts:215` | Chắc | Quyết định chủ 28/9 (trước ADR-0142) |

### (D) Màn nói điều máy chủ không bảo đảm

| Mã | Điều thấy | Tệp:dòng | Chắc | Đứng sau |
|---|---|---|---|---|
| D1 | **Ảnh gửi khách của đơn đã huỷ** (tên «THÔNG BÁO HUỶ ĐƠN DỊCH VỤ») hoặc đã xong mà chưa từng có HDV vẫn in câu «Đơn khởi tạo thành công và đang chờ hướng dẫn viên nhận khách». Câu này chỉ xét «không có HDV», không xét trạng thái. | `order-confirmation.ts:209–216,87` | Khá chắc (không thấy bài kiểm nào cho ca huỷ + không HDV) | Quyết định chủ 28/9 chỉ nói đơn mới |
| D2 | **Huy hiệu «Đã xác nhận» không nói gì về vé.** Lệnh xác nhận thắng trước, cấp vé chạy ở lô riêng sau đó và «lỗi nuốt». Thiếu vé chỉ hiện trong khối «Vé điện tử» của trang đơn, mà HDV, Thực tập, ĐT-đứng tên không có khối đó; danh sách đơn không có dấu thiếu vé cho ai. | `orders/index.ts:2751`; `ve-don.ts:66,73`; `ve-dien-tu/index.ts:794` | Chắc | ADR-0153, ADR-0174 |
| D3 | Ảnh của đơn nháp **chưa gửi cho ai kiểm** vẫn mang tên «XÁC NHẬN ĐƠN DỊCH VỤ» và huy hiệu «Chờ xác nhận», trong khi nội bộ ghi «Chưa xác nhận» (chưa ai được giao việc). | `receipt/rules.ts:141–143`; `order-confirmation.ts:213`; `order.ts:174` | Chắc | ADR-0166 câu 5 (chủ chọn có chủ ý) |
| D4 | **Bảng điều khiển trường có màn «Danh sách đơn»** (Ghi chú khách, Điểm đón, Người lập, Giờ lập, Số khách): Quản trị hệ thống đặt ẩn được, nhưng màn Đơn hàng không đọc chính sách nên không ẩn. | `ui-truong.ts:79–80,219–223`; `web/orders.ts`, `web/order-card.ts` (không nhập `chinh-sach-giao-dien`) | Chắc | BACKLOG mục 69 `BL-GD-DS-DON` (nợ đã ghi vì trần dung lượng gói trang) |
| D5 | Ẩn «Người lập» ở Chi tiết đơn chỉ bỏ chữ ở dòng đầu trang; câu «Chỉ ‹tên người lập› (người lập đơn)…» ngay dưới vẫn in tên. | `order.ts:652,1718` | Chắc | ADR-0195 (ẩn chỉ là ẩn hiển thị) |
| D6 | Chip «Đã đi tour» của HDV do trình duyệt tự suy theo ngày: đã ghi ở lượt 1 (D1). | `viec-cua-toi.ts:55–57` | | |

### (E) Thiếu điều cần biết, hoặc thừa

| Mã | Điều thấy | Vai | Tệp:dòng | Chắc | Đứng sau |
|---|---|---|---|---|---|
| E1 | **Danh sách đơn không có bên đặt.** Không cột, không dòng trong phần xổ, ô tìm không tìm theo tên đối tác (chỉ mã đơn, tên khách, số khách, tên người lập), bộ lọc không có ô đối tác. Kế toán thấy «Đối tác nợ Tour Đảo ‹số›» trên dòng mà không biết đối tác nào nếu chưa mở đơn. | KT, BH, QT, QTHT | `contracts.ts:587–611`; `repository.ts:699`; `loc-don.ts:76` | Chắc | — |
| E2 | **Hướng dẫn viên** không có khối «Vé điện tử» (không biết đơn mình dẫn còn thiếu vé) và không có dòng «Xe đón» (xe nào, tài xế nào đón khách). Thẻ «Việc của tôi» không báo «chưa có nơi đón», không có lượt chiều về, số hiệu chuyến bay. Nơi đón đầy đủ chỉ có khi bấm «Xem đơn». | HDV | `ve-dien-tu/index.ts:794`; `order.ts:1671`; `xe-tren-don.ts:8`; `viec-cua-toi.ts:353–372` | Chắc | ADR-0170 Đ1 mục 4; ADR-0059 (chưa tra có chủ ý với HDV không) |
| E3 | **ĐT-đứng tên** (đơn văn phòng lập giùm): không thấy vé của đơn mình, không thấy ai phụ trách, không thấy xe. Ô gửi vé chỉ tính «đơn do chính tài khoản lập». | Đối tác | `permissions.ts:334`; `ban-hang-route.ts:82`; `order.ts:1671` | Chắc | ADR-0170 Đ1 (có trước ADR-0271) |
| E4 | **Lịch sử đơn của đối tác** không có dòng nào cho chính việc họ bấm «Gửi đơn», «Rút lại», không có việc cấp vé, thiếu vé, ai nhận phụ trách. Đơn bị «Hết vé» hiện thành «Huỷ đơn» kèm đúng chữ «Công ty huỷ»; chữ «Hết chỗ» chỉ có ở khối «Tiền của đơn huỷ». | Đối tác | `lich-su-doi-tac.ts:27–44,54,86,95`; `xac-nhan-route.ts:472` | Chắc | Chủ duyệt danh sách 13/10 (lỗi D-1); các loại dòng mới «ẩn tới khi chủ xếp loại» |
| E5 | Mọi vai nội bộ trừ Quản trị hệ thống **không thấy ai** xác nhận, ai huỷ, ai sửa đơn (lịch sử bỏ tên ở mọi dòng). | BH, QLBH, KT, QT, HDV, TT | `lich-su-doi-tac.ts` (`anNguoiLam`); `orders/index.ts:1882–1883` | Chắc | ADR-0131 (chủ duyệt 18/10) |
| E6 | **«Đơn chưa có người phụ trách ‹N›»**: máy chủ trả cả danh sách đơn, màn chỉ dùng con số; nút «Xem đơn» mở danh sách chung; bộ lọc Đơn hàng không có điều kiện «chưa có Bán hàng phụ trách» (ô «phụ trách» của bộ lọc là HDV). Người xem không có cách nào ra đúng N đơn đó. | BH, QT, QTHT, KT | `xac-nhan-route.ts:208–231`; `home.ts:960`; `viec-cua-ban.ts:120`; `loc-don.ts:128` | Chắc | ADR-0142 Đ6, ADR-0276 (phần huy hiệu theo ghi chú dự án còn dở — chưa kiểm) |
| E7 | **Lý do huỷ nằm trong khối tiền** («Tiền của đơn huỷ»), không ở đầu trang cạnh huy hiệu «Đã huỷ»; lời gọi tiền hỏng thì trang không còn chỗ nào nói vì sao huỷ ngoài lịch sử. Thẻ danh sách không có lý do huỷ. | mọi vai | `order.ts:743,853`; `order.ts:2153–2154` | Chắc | ADR-0089 |
| E8 | **Khối biến mất lặng lẽ khi tải lỗi**: «Hành khách», «Xe đón», «Người phụ trách», «Vé điện tử» (403/404) không hiện gì khi lời gọi hỏng, trông giống «không có». Chỉ khối «Hướng dẫn viên» và dòng tiền nói «Chưa tải được». | mọi vai | `order.ts:2157–2162,464–470,1665`; `ban-hang-view.ts:37`; `ve-don.ts:45` | Chắc | chú thích «ẩn khối, không đoán» |
| E9 | (Thừa, có quyết định) Đối tác và Thực tập thấy **tên nhân viên Bán hàng phụ trách** trên đơn mình lập, trong khi ở đơn lập giùm tên người lập bị thay bằng «Tour Đảo» với lý do «không biết nhân viên nào». Hai quyết định ngược hướng. | Đối tác, TT | `ban-hang-route.ts:72,90`; `ben-dat-cua-toi.ts:7–8` | Chắc | ADR-0142; ADR-0271 Đ1 mục 5 |
| E10 | Đơn HDV đang phụ trách bị huỷ thì **rời hẳn «Việc của tôi»**, không có dòng «đã huỷ»; chỉ còn thấy ở Đơn hàng. | HDV | `orders/index.ts:1137` | Chắc | ADR-0030 S23-8 |

### (F) Kịp thời

| Mã | Điều thấy | Tệp:dòng | Chắc |
|---|---|---|---|
| F1 | **Số ở Trang chủ không dẫn tới đúng danh sách.** Các ô «Đơn nháp», «Chưa phụ trách», thẻ «Đơn chưa có HDV nhận», «Đơn chưa có người phụ trách» đều mở `/orders` trần; trang Đơn hàng chỉ đọc `?q=` và áp **bộ lọc nhớ từ lần trước** trên máy. Bấm ô «5» có thể ra danh sách không liên quan. | `home.ts:827`; `viec-cua-ban.ts:120,133,138`; `orders.ts:42–63,83` | Chắc |
| F2 | **Xoá đơn vào Thùng rác và Khôi phục không phát tin làm mới** (tệp route không gọi `baoThayDoi`). Người đang mở danh sách vẫn thấy đơn; bấm vào mới gặp «Dữ liệu này đã bị xoá». | `src/modules/orders/thung-rac-route.ts` (`grep -n "bao"` không ra dòng nào) | Khá chắc |
| F3 | Huy hiệu số ở mục «Đơn hàng» của thanh bên chỉ nạp một lần lúc mở trang, không nghe tin đơn đổi. | `web/shell.ts:213–220,266–269` (`grep -n "don-thay-doi" web/shell.ts` không ra) | Chắc |
| F4 | Trang Thùng rác chỉ tải lại khi nối lại mạng (`can-tai-lai`), không nghe tin đơn đổi. | `web/thung-rac.ts:419` | Chắc |
| F5 | Đối tác là bên đặt của đơn do người khác lập, và người quản lý tổ chức, không nằm trong danh sách nhận tin của đơn: đã ghi ở lượt 1 (phụ lục 2, F4). Điều này áp cho **mọi** đổi của đơn (xác nhận, huỷ, đổi nơi đón), không riêng tiền. | `src/shared/bang-tin.ts:136–141` | Chắc |
| — | Các màn có nghe tin: Trang chủ, Đơn hàng, trang đơn, Việc của tôi, Đơn chờ xác nhận, form sửa đơn (`order-form.ts:1876`), Điều phối. | | |

### (G) Nút và lệnh về đơn

| Mã | Điều thấy | Tệp:dòng | Chắc | Đứng sau |
|---|---|---|---|---|
| G1 | **Nút «Cấp vé» hiện cho người máy chủ từ chối.** Khối «Vé điện tử» hiện nút mỗi khi còn thiếu vé, không xét quyền. Kế toán (ô gửi vé = none) và Bán hàng không phải người lập hay người phụ trách bấm thì nhận 403 «Bạn không có quyền xem hoặc gửi vé của đơn này». Kế toán còn đọc câu «Nhập thêm vé vào kho rồi bấm Cấp vé». | `ve-don.ts:68,73`; `order.ts:1709` (`coQuyenGui: true`); `ve-dien-tu/index.ts:917–924,172–173`; `permissions.ts:334` | Chắc | — |
| G2 | **Nút «Nhận» ở hàng chờ của HDV hiện cho đơn không nhận được.** Hàng chờ không loại đơn đã «Khách đã trả đủ»; từ khi Kế toán bấm được bước đó trước ngày đi, đơn như vậy vẫn nằm trong «Chờ nhận», bấm «Nhận» nhận 409. | `repository.ts:742–749`; `pool.ts:79–83`; `dispatch/index.ts:299` | Khá chắc | ADR-0279 Đ2 (mở bước cho Kế toán) |
| G3 | Chiều ngược: máy chủ cho Bán hàng, Quản trị **tự nhận làm HDV** (`dispatch.claim` = any) nhưng màn chỉ hiện «Nhận làm HDV» cho tài khoản giữ quyền Hướng dẫn viên. | `handler-view.ts:72–73`; `permissions.ts:147` | Chắc | Lời chủ 5/11 («chỉ ẩn trên màn hình, máy chủ không đổi») |
| G4 | Ở «Đơn chờ xác nhận» mọi dòng đều có «Kiểm vé», kể cả đơn đang trong thời gian ưu tiên của người được mời; người khác mở ra không có bảng quyết định (máy chủ trả 409 kèm tên người được mời nếu gửi lệnh). Danh sách không ghi đơn đang mời ai. | `cho-xac-nhan.ts:42`; `xac-nhan-route.ts:181–203,463–467` | Khá chắc | ADR-0142 Đ5 |
| G5 | Nút «Xoá» suy «đang phụ trách» từ cờ sửa được của máy chủ; sau «Khách đã trả đủ» cờ đó tắt nên người phụ trách giữ Quyền xoá không thấy nút. Chưa đọc route xoá để biết máy chủ có cho hay không. | `order.ts:1870–1872` | Chưa chắc | ADR-0238; phụ lục 3 dòng A12 |
| G6 | Các nút «Sửa», «Xác nhận đơn», «Gửi kiểm vé», «Gửi đơn», «Rút lại», «Huỷ đơn», «Sửa đưa đón», «Đổi khách», «Sửa danh sách hành khách», đổi người phụ trách: theo cờ máy chủ (`canModify`, `xacNhan`, `laBanHangPhuTrach`, `coVeDaMo`) hoặc theo cùng hàm quyền; **không thấy chỗ nào hiện rồi bị từ chối**. Riêng «người lập giữ quyền Đối tác» trình duyệt tự suy, máy chủ vẫn chặn. | `order-view.ts:148–193`; `order.ts:1577–1586` | Khá chắc | ADR-0136 |

## 3. Mỗi sự thật của đơn — nguồn duy nhất — các tên đang dùng — vai nào thấy

| Sự thật | Nguồn duy nhất trong mã | Các tên đang dùng trên màn | Vai thấy |
|---|---|---|---|
| Mã đơn | `orders.order_code` | «Mã đơn» | mọi vai xem được đơn |
| Trạng thái đơn | `trangThaiHienThi` (`order-status-label.ts:31`) trên `status` + hai mốc + cờ `dangCho` | «Chưa xác nhận», «Chờ xác nhận», «Đã xác nhận», «Khách đã trả đủ», «Hoàn thành», «Đã huỷ»; lệch: «Đơn nháp», «Đã đi tour» | mọi vai; khách (ảnh) không có «Chưa xác nhận» |
| Người lập | `orders.staff_id` → `staffName` | «Người lập», «Lập … bởi …», «(người lập đơn)», «Đơn tôi lập»; với ĐT-đứng tên: «Tour Đảo» | BH, KT, QT, QTHT, HDV, TT, ĐT |
| Hướng dẫn viên của đơn | dòng phân công HANDLE đang mở (`v_dsp_order_handler`, module dispatch) | «HDV:», «Hướng dẫn viên», «Chờ nhận», «Chưa phụ trách», «Chưa có người phụ trách», «Đơn chưa có HDV nhận», «Nhân viên phụ trách» (ảnh) | BH, KT, QT, QTHT, HDV (chính mình); ĐT, TT không |
| Bán hàng phụ trách | `banHangCuaDon` (module dispatch, ADR-0142) | «Phụ trách:», «Người phụ trách», «Chờ Bán hàng nhận», «Đang mời …», «Đơn chưa có người phụ trách» | BH, KT, QT, QTHT, HDV; ĐT-tự lập, TT chỉ tên; ĐT-đứng tên không |
| Bên đặt | `orders.booker_party_id` → `bookerName`, cờ `bookerLaDoiTac` | «Bên đặt (đối tác)», «Hồ sơ khách», «Bên đặt:», «Đặt qua đối tác», «Đổi khách», «Chưa gắn hồ sơ khách», «Đã có đối tác» | BH, KT, QT, QTHT, HDV, ĐT; TT chỉ cờ; **không ai thấy ở danh sách** |
| Tên, số liên hệ khách | `orders.customer_name / customer_phone` (có thể là của chính đối tác — ADR-0154) | «Khách», «Tên», «Số điện thoại», «Họ tên», «Họ tên khách», «Gọi khách» | người qua `contact.view`; người xét duyệt đơn chờ không |
| Số khách | `order_service.pax_*` + dòng điều chỉnh gần nhất | «2NL 1TE», «8 người lớn», «N khách», «x/y khách đã có tên», «Số khách» — bốn công thức (A1) | mọi vai xem được đơn |
| Dịch vụ | `order_service` | «Dịch vụ», «‹tên› +N dịch vụ» | mọi vai |
| Ngày đi | `order_service.depart_date` | «Ngày đi», «ngày đón», «ngày khởi hành», «Khởi hành», «Đi ngày» — ba cách chọn (A3) | mọi vai |
| Nơi đón, giờ đón | lượt đưa đón còn hiệu lực (`legs`); bản rút gọn `chieuDiDau` | «Đón tại», «Đón:», «Nơi đón», «Điểm đón», «Xe đón khách», «Địa chỉ», «Địa chỉ đón», «Giờ đón», «Chưa chốt giờ», «Chưa có nơi đón» | mọi vai xem được đơn; hàng chờ HDV (đã che số) |
| Xe và tài xế đón | phân bổ của chuyến (module van-chuyen) | «Xe đón», «Chưa xếp xe» | BH, KT, QT, QTHT |
| Hành khách | `ord_passenger` qua `GET …/passengers` | «Hành khách», «khách đã có tên» | người qua `contact.view` |
| Vé trên đơn | phân bổ vé (module ve-dien-tu) | «Vé điện tử», «Thiếu N vé», «Đã dùng x/y», «Cần kiểm vé», «Cấp vé» | BH, KT, QT, QTHT, ĐT-tự lập |
| Đơn đang chờ ai quyết | `ord_confirm_request` còn mở + lời mời Bán hàng | «Chờ xác nhận · còn N phút», «Quá hạn», «Đơn chờ xác nhận», «Kiểm vé», «Cần Quản trị đặt gấp» | người lập; BH, QT, QTHT |
| Lý do huỷ | dòng huỷ hiện hành (`reason_code`, `group_code`) | «Lý do huỷ», nhãn nhóm «Công ty huỷ» …; lịch sử «Huỷ đơn» | nội bộ đủ; ĐT: đủ ở khối tiền, chỉ nhóm ở lịch sử |
| Lịch sử thay đổi | `audit_log` qua ba lớp lọc (`lichSuTheoVai`, `lichSuNoiBo`, `lichSuChoDoiTac`) | «Lịch sử»; nhãn ở `audit-actions.ts` | QTHT đủ tên; nội bộ không tên; ĐT danh sách hẹp |
| Đơn đã xoá | bảng Thùng rác của đơn | «Thùng rác», «Đơn này đã bị xoá.», «Khôi phục» | QTHT |

## 4. Lệnh đã dùng và điều chưa rà

Lệnh tìm chính (đều chạy tại gốc cây làm việc):
- `grep -nE '^  "(order|contact|dispatch|trash|data|ve|…)[^"]*":' src/shared/permissions.ts` — các ô quyền của đơn.
- `grep -nE '(method|path|pattern):|"(GET|POST|PUT|PATCH|DELETE)"' src/modules/orders/index.ts`, `grep -n 'route("' …/xac-nhan-route.ts`, `…/dispatch/index.ts`, `…/dispatch/ban-hang-route.ts`, `…/ve-dien-tu/index.ts`, `…/thung-rac-route.ts`.
- `grep -nE '"[^"]*[À-ỹ][^"]*"|`[^`]*[À-ỹ][^`]*`'` trên `web/order.ts`, `web/home.ts`, `web/viec-cua-toi.ts`, `web/ve-don.ts`, `web/order-services.ts`, `src/shared/loc-don.ts` — nhãn nguyên văn.
- `grep -rnoE "(Người lập|Nhân viên phụ trách|Người bán|Bên đặt|Hồ sơ khách|Đổi khách|Khách hàng|Người phụ trách|HDV:|Phụ trách:)"` trên các tệp màn đơn và `src/shared/order-confirmation.ts`.
- `grep -rn "NOI_DON_CHUA_GHI"`, `grep -rn "soKhachDoan"`, `grep -rnE "pax\.adult.*pax\.child.*pax\.senior"`, `grep -rn "Chưa có ngày"`.
- `grep -rn '"danh-sach-don"\|"chi-tiet-don"' web src`, `grep -rn "chinhSach\.(an|batBuoc)(" web` — nơi áp chính sách ẩn trường.
- `grep -n "don-thay-doi\|can-tai-lai\|visibilitychange\|pageshow\|setInterval"` trên `web/thung-rac.ts`, `web/shell.ts`, `web/account.ts`, `web/order-form.ts`; `grep -n "bao" src/modules/orders/thung-rac-route.ts`.
- `grep -rn "chua-co-ban-hang" web`, `grep -rn "PENDING_HANDLER_TEXT"`, `grep -n "Cấp vé" docs/…/phu-luc-3-lenh-nut-theo-vai.md` (lượt 1 chưa ghi nút này).

Chưa rà, chưa kiểm:
- Chưa đọc form Tạo / Sửa đơn (`web/order-form.ts`, `web/service-card.ts`) theo từng vai: mới lấy nhãn bên đặt, hai khối người phụ trách và nơi áp chính sách ẩn trường.
- Chưa đọc phần chuyến xe (nơi đón ở chuyến, màn tài xế) — A6 là suy đoán.
- Chưa đọc `web/thanh-vien-don-ui.ts` (nháp thành viên tổ chức): A2 chưa xét chữ mà khối đó tự in.
- Chưa đọc bộ vẽ ảnh (`web/confirmation-image.ts`) ngoài chỗ in câu chờ nhận; chưa đọc đường dẫn biên nhận công khai cho khách.
- Chưa đọc thông báo đẩy và hộp thông báo (module thongbao) xem tin gửi ai khi đơn đổi.
- Chưa kiểm trên bản chạy thật: công tắc ADR-0154 đang bật hay tắt (B3), có đơn nào rơi vào ca G2, D1.
- Tài khoản lai (vừa nội bộ vừa Đối tác) không rà riêng; mã áp nguyên tắc «có quyền Đối tác là áp».
