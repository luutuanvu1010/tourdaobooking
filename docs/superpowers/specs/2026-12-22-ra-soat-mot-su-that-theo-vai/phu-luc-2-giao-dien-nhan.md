# Rà 2 — Giao diện và nhãn: tiền, trạng thái đơn theo từng vai

Ngày rà: 22/12/2026. Nhánh `claude/doi-ten-doi-tac-da-tra-du`, đỉnh `c28dd5916`. Chỉ đọc mã (grep / sed / Read); không chạy bài kiểm, không mở trình duyệt, không đọc bản chạy thật. Mọi dòng dưới đây là điều đọc thấy trong mã; chỗ suy đoán ghi «chưa chắc».

Viết tắt vai: BH = Bán hàng (SALES), QLBH = Quản lý bán hàng (luôn kèm SALES), KT = Kế toán, «KT thuần» = Kế toán không kèm BH/QLBH/QT/QTHT/Đối tác (`keToanThuan`, src/shared/no-doi-tac-ke-toan.ts:14), QT = Quản trị (ADMIN), QTHT = Quản trị hệ thống (SUPER_ADMIN), HDV = Hướng dẫn viên (FIELD), ĐT = Đối tác (PARTNER, gồm lữ hành, lễ tân, tài xế taxi, cộng tác viên, HDV độc lập), TT = Thực tập, TX = Tài xế công ty, TXĐT = Tài xế đối tác, NS = Nhân sự.

Nền quyền dùng để suy «vai nào thấy» (src/shared/permissions.ts, thứ tự cột ở dòng 54–58):
- `money.view` (dòng 113): BH any, KT any, QT any, HDV assigned, ĐT own, QTHT any, TT own; TX, TXĐT, NS none.
- `order.terms.view` (dòng 285): giống hệt `money.view`.
- `credit.limit.view` (dòng 228): KT, QT, QTHT. `credit.own.view` (dòng 252): ĐT own, QTHT.
- `ledger.view` (dòng 201): KT any, QTHT any; BH, QT, HDV, TT own; ĐT none. `ledger.write` (dòng 203): KT, QTHT.
- `order.handover` («Xác nhận khách đã trả đủ», dòng 198): KT, QT, QTHT any; HDV assigned; BH, ĐT none. `order.complete` (dòng 199): KT, QTHT.
- `dai-ly.nop.ghi-thay` (dòng 182): BH ownOrAssigned, KT any, QTHT.

Hai bộ số của đơn đại lý trong mã: số BÁN LẺ (`tienNhieuDon` → `phaiThu / daThu / conLai`, src/modules/billing/service.ts:612) và số NỢ ĐẠI LÝ (`congNoNhieuDon` → `phieu.tong / daThu / conLai`, src/modules/billing/cong-no-dai-ly.ts:34; công thức ở đầu tệp, dòng 1–5).

---

## 1. Bảng theo màn hình

### 1.1 Đơn hàng — web/orders.ts, web/order-card.ts, public/orders.html

| Chỗ (tệp:dòng) | Nhãn nguyên văn | Trường in | Điều kiện | Vai thấy |
|---|---|---|---|---|
| orders.html:23 | đầu cột «Còn thu» + nút «i»; «Trạng thái» | — | luôn có ở khổ bảng (vùng ≥ 800) | mọi vai vào được /orders |
| orders.html:26 | «Với đơn của đối tác, số ở cột này là khoản công nợ của đối tác với Công ty TNHH Tour Đảo. Với đơn khác, đây là số tiền khách còn phải trả.» | — | ô ghi chú mở khi bấm «i»; «i» chỉ hiện khi có dòng mang `data-an-bang="n"` (chú thích orders.html:24–25) | như trên |
| order-card.ts:188–191 | «Còn thu » + số; phần xổ «Đã trả » + số | `balances[id].conLai`, `.daThu` (POST /api/ledger/balances, orders.ts:147–152) | đơn có trong `balances`: đơn không phải đơn đại lý; đơn đại lý của tài khoản lai (đường «cu»); với ĐT: đơn đại lý CHƯA xác nhận / đã huỷ / không mở được phiếu (billing/index.ts:709–717) | BH, QLBH, QT, QTHT, KT, HDV (đơn phụ trách), ĐT, TT (đơn mình) |
| order-card.ts:188–191 | «Đối tác nợ Tour Đảo » hoặc «Tour Đảo cần trả lại đối tác » + số; phần xổ «Tour Đảo đã thu hộ tiền mặt » + số | `noDoiTac[id].nhan / .no / .nhanThuHo / .thuHoTienMat` (nhãn máy chủ chọn, no-doi-tac-ke-toan.ts:33–37) | đơn đại lý ĐÃ XÁC NHẬN; KT thuần luôn; vai nội bộ khác khi có cả `money.view` và `order.terms.view` ở đơn đó; ĐT ở đơn mở được phiếu (billing/index.ts:701–728). Ở khổ bảng nhãn «Đối tác nợ Tour Đảo» bị ẩn (`data-an-bang="n"`), chỉ còn số dưới đầu cột «Còn thu»; nhãn chiều ngược vẫn hiện | mọi vai có tiền ở trên, kể cả ĐT |
| (không có gì) | ô tiền ẩn | — | đơn đại lý nháp / đã huỷ với KT thuần và vai nội bộ: bị bỏ khỏi `balances` mà không có `noDoiTac` (billing/index.ts:719–727) | KT thuần, BH, QT, QTHT, HDV, TT |
| order-card.ts:171 | «Tổng » + số | `OrderSummary.total` (bán lẻ) | vắng khi KT thuần xem đơn đại lý (orders/index.ts:2887–2891) | mọi vai trừ KT thuần ở đơn đại lý |
| order-card.ts:96–97 | huy hiệu trạng thái | `trangThaiHienThi(o)` (src/shared/order-status-label.ts:33) | luôn | mọi vai |
| orders.html:28, orders.ts:132–136 | nút «Thanh toán đơn này cho công ty Tour Đảo» | cờ `o.xemPhieu` | máy chủ chỉ gửi cho tài khoản Đối tác, đơn đại lý đã xác nhận (orders/index.ts:1680–1690) | ĐT |
| orders.ts:385, loc-don.ts:122 | bộ lọc «Chưa xác nhận», «Đã xác nhận», «Đã huỷ» | `STATUS_LABEL` | ba giá trị gốc | mọi vai |
| orders.ts:234 | dòng mô tả ở «Chọn nhiều đơn»: «‹tên khách› · ‹trạng thái›» | `STATUS_LABEL[o.status]` | người có `data.trash.bulk` (orders.ts:509) | QTHT, người giữ «Quyền xoá» |

### 1.2 Trang chủ — web/home.ts, src/shared/viec-cua-ban.ts

ĐT, TX, NS không vào Trang chủ (`homeRedirect`, src/shared/start-page.ts:56–64; home.ts:908–912).

| Chỗ | Nhãn | Trường | Điều kiện | Vai thấy |
|---|---|---|---|---|
| home.ts:849–850 | ô «Còn thiếu», phụ «N đơn» / «Không có đơn nào» / «Chưa tải được số» | `UnpaidSummaryResponse.total / .count` (GET /api/ledger/unpaid-summary) | điện thoại; ẩn với người giữ ADMIN (home.ts:837–841). Máy chủ: tổng `conLai` BÁN LẺ của đơn đã xác nhận chưa «Khách đã trả đủ»; KT thuần thì BỎ HẲN đơn đại lý, không cộng số nợ thay (billing/index.ts:733–751) | BH, QLBH, KT, QTHT |
| viec-cua-ban.ts:135–136 | thẻ «Đơn còn thiếu tiền», phụ «Còn phải thu ‹số›» / «Chưa tải được số tiền còn thu», nút «Ghi thu» (có `ledger.write`) hoặc «Xem đơn», đều dẫn tới /orders | cùng số trên | `hien: xemDon` | BH, QLBH, KT, QT, QTHT |
| home.ts:105, 853 | «Doanh thu của tôi · tuần này» / «Doanh thu của tôi», phụ «Tuần này · N đơn» | `DashboardResponse.revenueWeek.total` | người lập được đơn (`coOSoCuaToi`, viec-cua-ban.ts:101) | BH, QLBH, QTHT (QT bị ẩn phần thống kê) |
| home.ts:177–179 | số + «còn lại» (khối «Chuyến đón») | `balances[id].conLai` > 0 | như cột «Còn thu» bán lẻ | BH, QLBH, KT, QT, QTHT |
| home.ts:180–181 | «Đủ tiền» | `balances[id].conLai === 0` (trình duyệt suy từ số) | — | như trên |
| home.ts:175–176 | số + «Đối tác nợ Tour Đảo» / «Tour Đảo cần trả lại đối tác» | `noDoiTac[id]` | đơn đại lý đã xác nhận | như trên |
| home.ts:174 | «—» | — | không có cả hai (đơn đại lý nháp/huỷ, hoặc lỗi tải) | như trên |
| home.ts:351, 366 | «Xác nhận bên nhận đã nhận tiền», số khoản | `CocListResponse.doiChieu[].soTien` | `ledger.view` any, không Đối tác (home.ts:387) | KT, QTHT |

Khối «Chuyến đón» không in trạng thái đơn.

### 1.3 Trang một đơn — web/order.ts và tệp nó nhập

| Chỗ | Nhãn | Trường | Điều kiện | Vai thấy |
|---|---|---|---|---|
| order.ts:657–662 | huy hiệu trạng thái | `trangThaiHienThi({...order, dangCho})` | luôn | mọi vai mở được đơn |
| order.ts:691 | «Tạm tính», «Giảm giá», «Tổng cộng» | `order.subtotal / discount / total` (bán lẻ) | không có điều kiện theo vai; máy chủ không bỏ số này cho KT thuần ở trang đơn (`keToanThuan` chỉ dùng ở orders/index.ts:2887 và billing/index.ts:701, 740) | mọi vai có `money.view` ở đơn |
| order.ts:695 | «Khách đặt cọc cho đối tác (chờ xác nhận)» / «Khách thanh toán trước (chờ xác nhận)» | `order.declaredDeposit` | đơn nháp, số > 0; nhãn theo `declaredDepositCuaDoiTac` (dat-coc-truoc.ts:25–27) | như trên |
| order.ts:699 | «Khách hàng đã trả trước» (chưa tới bước) / «Đã thu» (sau bước) | `payments.daThu` (bán lẻ; nhãn nhan-tien.ts:7–21) | `tien` tải được, không phải đơn huỷ | như trên |
| order.ts:700 | «Còn lại» hoặc «Khách trả dư … — chờ Kế toán hoàn» | `payments.conLai`, `.du` (bán lẻ) | như trên | như trên |
| order.ts:702 | «Đã thu / còn lại: Chưa tải được» | — | `tien` null | như trên |
| order.ts:703, an-han-tra-sau.ts:21–29 | «Hình thức thanh toán»; «Hạn trả: Trong hạn · còn nợ ‹số›» / «Đã thu đủ» | `traSau.no` (số NỢ theo giá đại lý với đơn đại lý — `KetQuaCongNo.no`) | đơn Trả sau đã xác nhận | mọi vai mở được đơn, kể cả ĐT |
| order.ts:779 | «Phải thu đã trừ ‹số› theo phân định trách nhiệm.» | `payments.giamTru` | > 0 | như trên |
| order.ts:728–732 | «Đang giữ đơn: ‹câu› Ai xử lý: ‹ai›.» | `payments.lyDoChuaGiao` / `lyDoChuaHoanThanh` (câu máy chủ, billing/rules.ts:992–1056, 1118–1133) | đơn đã xác nhận, chưa Hoàn thành | mọi vai có tiền, kể cả ĐT (không lọc theo vai) |
| order.ts:1154, 1158 | «‹tên› còn ‹số› chưa nộp về công ty», nút «Đã nộp về công ty» | `payments.keToan.dangGiu[]` | máy chủ chỉ gửi `keToan` khi `laKeToan`; nút khi `ghiSoNoiBo(ledger.write)` | KT, QTHT |
| order.ts:1204 | «Đơn đã ở bước Khách đã trả đủ nhưng sổ còn thiếu ‹số› (dữ liệu cũ)…», nút «Ghi bù khoản thu» | `payments.conLai` | đã tới bước, `conLai > 0` | KT, QTHT |
| order.ts:1242–1256 | nút «Xác nhận khách đã trả đủ», «Hoàn thành»; hộp hỏi «… Máy sẽ ghi khách đã trả đối tác ‹số›.» «Bạn còn ‹số› chưa nộp về công ty — nhớ nộp.»; báo «Khách đã trả đủ. Đơn đã khoá.» | cờ `quyenGiao`, `coTheGiao`, `mayGhiKhachDaTra`, `banDangGiu` | cờ máy chủ | KT, QT, QTHT, HDV phụ trách; «Hoàn thành»: KT, QTHT |
| order.ts:1637 | «Đơn đã ở bước Khách đã trả đủ — đơn đã khoá…» | `deliveredAt` | — | mọi vai |
| order.ts:1508 | nút «Thanh toán đơn này cho công ty Tour Đảo» | cờ `xemPhieu` (orders/index.ts:1914–1919) | đơn đại lý đã xác nhận; ĐT là bên đặt / quản lý tổ chức / thành viên lập; KT, QT, QTHT; BH ở đơn mình lập hoặc phụ trách (`lamThayBenDat`) | ĐT, KT, QT, QTHT, BH (một phần). HDV, TT, BH ở đơn người khác: không |
| order.ts:1524–1528 | phiếu «Phiếu công nợ với Tour Đảo»: từng dòng «‹dịch vụ› — ‹giá đại lý›», «Tổng công nợ», «Đã thu», «Công nợ còn lại» hoặc «Tour Đảo nợ đại lý», «Hạn trả» | `PhieuCongNoDto.dong / tong / daThu / conLai / hanTra` | như nút | như nút |
| khoan-nop-ui.ts:126, 129; cong-no-dai-ly.ts:50–63 | «Số tiền đã chuyển (còn phải nộp ‹số›)», «Khách đã trả bạn ‹số›» (ĐT) / «Khách đã trả đối tác ‹số›» (văn phòng ghi thay), nút «Đã chuyển tiền» / «Ghi đối tác đã chuyển tiền» | `PhieuNopDto.tran / khachDaTra / ghiDuoc / ghiThay` | cờ máy chủ | ĐT bên đặt; BH/KT/QTHT ghi thay |
| phan-doi-tac.ts:101–106, 130–133 | khối «Phần đối tác»: «Thành tiền», «Khách tính», «Mức», «Hoa hồng», «Giá đại lý», «Nhà cung cấp»; «Tổng thành tiền», «Tổng hoa hồng», «Tổng giá đại lý»; thêm «Phí đưa đón», «Đối tác trả Công ty» | `ThuongMaiVanPhongDto` | `order.terms.view`; hai dòng cuối chỉ khi đơn «phí bên đặt trả» (phan-doi-tac.ts:137–140) | BH, QLBH, KT, QT, QTHT, HDV phụ trách, TT đơn mình |
| phan-doi-tac.ts:184, 191–194 | khối «Hoa hồng của bạn»: «Thành tiền», «Hoa hồng», «Giá đại lý»; «Tổng thành tiền», «Tổng hoa hồng», «Tổng giá đại lý»; thêm «Phí đưa đón», «Bạn trả Công ty» | `ThuongMaiDoiTacDto` | máy chủ chọn dạng DTO Đối tác | ĐT |

### 1.4 Tạo / Sửa đơn — web/order-form.ts, public/order-form.html

| Chỗ | Nhãn | Trường | Điều kiện | Vai thấy |
|---|---|---|---|---|
| order-form.html:71–73, 97–99, 105 | «Tạm tính», «Giảm giá», «Tổng cộng», «· Tổng ‹số›» | trình duyệt tính thử, máy chủ tính lại khi lưu | luôn | người lập đơn (BH, QLBH, QT, QTHT, ĐT, TT) |
| order-form.html:74–75, 101 | «Khách đặt cọc cho đối tác» / «Khách thanh toán trước»; «Khách còn phải trả» | ô `declaredDeposit` | khi có ô số khai | như trên |
| tinh-thu-hien-thi.ts:11–14, 25–41 | khối «Hoa hồng của bạn (dự kiến)»: «Thành tiền», «Hoa hồng», «Phí đưa đón», «Bạn trả Công ty» | POST /api/orders/tinh-thu | tài khoản Đối tác, đơn mới (order-form.ts:1716) | ĐT |

### 1.5 Việc của tôi — web/viec-cua-toi.ts

| Chỗ | Nhãn | Trường | Điều kiện | Vai thấy |
|---|---|---|---|---|
| viec-cua-toi.ts:586–590 | «Tổng tiền», «Khách hàng đã trả trước» / «Đã thu», «Còn lại» | `a.total`; `balances[id].daThu / conLai` gọi với `banLe: true` (dòng 607) ⇒ luôn số BÁN LẺ | đơn mình phụ trách | HDV và người phụ trách đơn |
| viec-cua-toi.ts:594 | «Khách đã trả đủ: đơn đã khoá.» / «Hoàn thành.» | `balances[id].daGiao / hoanThanh` | — | như trên |
| src/shared/viec-cua-toi.ts:55–57 | chip «Chưa xác nhận», «Đã xác nhận», «Đã đi tour» | `myJobChip(status, departed)` | không dùng `trangThaiHienThi` | như trên |

### 1.6 Đơn chờ xác nhận — web/cho-xac-nhan.ts:39

«… · Tổng ‹số›» (`d.tong`, tô màu «còn nợ» `money-due`). Người có `order.confirm.review`.

### 1.7 Sổ công nợ — web/so-cong-no.ts, src/shared/so-cong-no-hien-thi.ts

Chỉ KT, QTHT (so-cong-no.ts:51). Nhãn: «Các bên đang giữ», «Công ty đang nợ», «Khoản phải nộp do phân định», «Số bên» (dòng 114); «Đang giữ ‹số›» / «Công ty nợ ‹số›» / «Không còn số dư» (so-cong-no-hien-thi.ts:15–19); «Bên này đang giữ», «Công ty nợ bên này», «Cộng các đơn», «= Số dư … ✓ Khớp» (dòng 226–234); «Khoản nộp chờ xác nhận (N)» (dòng 92). Trường: `SoCongNoResponse` (GET /api/ledger) — số dư trên DÒNG SỔ, không phải số của phiếu công nợ. Trạng thái đơn trong chi tiết: `nhanDonTrongSo` → `trangThaiHienThi` (so-cong-no-hien-thi.ts:7–11).

### 1.8 Hạn mức trả sau, Trả sau của tôi, Công nợ của tổ chức

| Chỗ | Nhãn | Trường | Vai thấy |
|---|---|---|---|
| han-muc-tra-sau.html:18; han-muc-tra-sau.ts:83–84, 47–58 | cột «Đang nợ», «Hạn mức khả dụng», «Quá hạn»; «Đơn còn nợ của ‹tên›», nút «Xem đơn nợ», dòng «nợ ‹số› · hạn trả …» (han-muc-tra-sau-hien-thi.ts:43–50) | `HanMucTraSauDto.dangNo / dangNoDichVu / conDuocDung`, `don[].no` | KT, QT, QTHT |
| tra-sau-cua-toi.ts:23–28; han-muc-tra-sau-hien-thi.ts:113–138 | «Trả sau của tôi»: «Bạn được trả sau, trả trong …»; «Đang nợ ‹số›»; «Không có đơn nào còn nợ.» | GET /api/tra-sau/cua-toi | ĐT (trang Tôi) |
| to-chuc.html:19; to-chuc.ts:161–167 | «Công nợ của tổ chức»: «Tổ chức được Trả sau…», «Không có đơn nào còn nợ.» | cùng route | ĐT quản lý tổ chức |

Nguồn đơn của ba màn này là view `v_ord_don_tra_sau` (billing/tra-sau-repo.ts:132–144), tức chỉ đơn Trả sau.

### 1.9 Điều chỉnh công nợ, Khoá sổ tháng, Phân định

- dieu-chinh-cong-no.ts:38, 134–135: «Bên nợ: …», «Bên được nợ: …». KT, QT, QTHT.
- khoa-thang.ts:53, 129–140: «Khoản thu chờ đối chiếu», «Khoản thu chưa rõ người thu tiền», «Khoản phải nộp do phân định: ‹số›», «Số dư». KT, QTHT.
- phan-dinh.ts:257–280: «Quá 60 ngày sau bước Khách đã trả đủ», «Đề nghị», «‹bên› chịu ‹số›», «Đã ghi sổ: ‹số› còn hiệu lực».

### 1.10 Hoa hồng đối tác (web/hoa-hong*.ts, so-dai-ly-ui.ts, cap-dai-ly.ts)

Là màn cài MỨC, không in số tiền theo đơn: `grep -nE "vnd\(|dongTien\(" web/hoa-hong*.ts web/so-dai-ly-ui.ts web/cap-dai-ly.ts web/tinh-thu-hoa-hong.ts` không ra dòng nào.

### 1.11 Chuyến, Điều phối, màn tài xế

`grep -nE "vnd\(|dongTien\(|vndShort\("` trên chuyen.ts, dieu-phoi.ts, dieu-phoi-ui.ts, cuoc.ts, cuoc-chuyen.ts, tai-xe.ts, xe-dang-chay.ts, chuyen-sua.ts: không có dòng nào. Tiền chỉ có ở chi phí xe: bang-ke-xe.ts:97, 156, 171 («Tổng nhóm», «Tổng cộng»), bang-gia-xe.ts:172, chi-phi-chuyen.ts:116 («Tổng chi phí»). Tài xế không thấy tiền đơn, khớp bảng quyền.

### 1.12 Biên nhận / ảnh gửi khách — src/shared/order-confirmation.ts, src/modules/receipt/rules.ts

| Chỗ | Nhãn | Trường |
|---|---|---|
| order-confirmation.ts:335–336, 359 (mẫu nội bộ) | «Tạm tính», «Giảm giá», «Tổng cộng», «Giảm sau khi giao», «Khách hàng đã trả trước» / «Đã thu», «Còn lại» | `ReceiptDto.subtotal / discount / total / daTra / conLai` (bán lẻ) |
| order-confirmation.ts:262–269 (mẫu đối tác HD-02-DT) | «Tổng giá công bố» / «Tạm tính», «Giảm giá», «Khách đã trả trước» / «Đã thu», «Phải thu» | cùng trường; «Phải thu» in `conLai` |
| order-confirmation.ts:367–375 | «Phần N · ‹người bán›», «Đã trả», «Còn lại» / «Trả tại quầy ‹tên›» | `phan[]` |
| receipt/rules.ts:143; order-confirmation.ts:214 | huy hiệu trạng thái trên ảnh | `trangThaiHienThi({… dangCho: true})` |

---

## 2. Phát hiện lệch

### (A) Một con số, nhiều nhãn

A1. Số BÁN LẺ còn lại của đơn (`conLai`) đang mang ít nhất tám tên: «Còn thu» (orders.html:23, order-card.ts:188) · «còn lại» (home.ts:178–179) · «Còn lại» (order.ts:700, viec-cua-toi.ts:590, order-confirmation.ts:359) · «Khách còn phải trả» (order-form.html:75, 101) · «Phải thu» (order-confirmation.ts:268, mẫu HD-02-DT) · «Còn thiếu» (home.ts:849; câu giữ «Còn thiếu ‹số› — ghi thêm khoản thu…», billing/rules.ts:1052) · «Còn phải thu» (viec-cua-ban.ts:136) · «số tiền còn thu» (viec-cua-ban.ts:136) · «còn phải thu» (so-tien-ghi-thu.ts:22). Khi bằng 0: «Đủ tiền» (home.ts:180).

A2. Số NỢ ĐẠI LÝ còn lại (`phieu.conLai`) mang các tên: «Đối tác nợ Tour Đảo» (no-doi-tac-ke-toan.ts:34; cột «Còn thu», Trang chủ) · «Công nợ còn lại» (order.ts:1527) · «Đối tác còn nợ Tour Đảo ‹số› — chờ đối tác thanh toán.» (cong-no-dai-ly.ts:57) · «còn nợ ‹số›» (an-han-tra-sau.ts:25–28) · «nợ ‹số›» (han-muc-tra-sau-hien-thi.ts:44) · «Đang nợ» (han-muc-tra-sau.html:18; han-muc-tra-sau-hien-thi.ts:134) · «còn phải nộp ‹số›» (khoan-nop-ui.ts:126; đây là `tran` = nợ còn lại trừ khoản đang chờ) · và đứng dưới đầu cột «Còn thu» không kèm nhãn ở khổ bảng (order-card.ts:191).

A3. Chiều ngược của A2 có hai tên cho cùng một tình huống: «Tour Đảo cần trả lại đối tác» (no-doi-tac-ke-toan.ts:34) và «Tour Đảo nợ đại lý» (order.ts:1527).

A4. Tổng phải trả theo giá đại lý: «Tổng giá đại lý» (phan-doi-tac.ts:132, 193) · «Tổng công nợ» (order.ts:1525) · «Đối tác trả Công ty» (phan-doi-tac-hien-thi.ts:180) · «Bạn trả Công ty» (tinh-thu-hien-thi.ts:12). Chưa chắc bốn số luôn bằng nhau: «Tổng công nợ» gồm phí đưa đón và phần sửa hoa hồng sau bước chốt (cong-no-dai-ly.ts:2, 70–73), «Tổng giá đại lý» thì không gồm phí (bang-tham-chieu-khai-niem.ts:1816).

A5. Tổng bán lẻ của đơn: «Tổng » (order-card.ts:171; cho-xac-nhan.ts:39) · «Tổng tiền» (viec-cua-toi.ts:586) · «Tổng cộng» (order.ts:691, order-form.html:73, biên nhận). Trước giảm giá: «Tạm tính» (order.ts:691) · «Tổng thành tiền» (phan-doi-tac.ts:130) · «Thành tiền» (tinh-thu-hien-thi.ts:29) · «Tổng giá công bố» (order-confirmation.ts:264). Chưa chắc «Tạm tính» và «Tổng thành tiền» luôn bằng nhau khi đơn có phí đưa đón.

A6. Tiền khách đã trả (bán lẻ): «Đã trả» (order-card.ts:188) · «Khách hàng đã trả trước» (nhan-tien.ts:20) · «Khách đã trả trước» (order-confirmation.ts:267, thiếu chữ «hàng») · «Đã thu» (nhan-tien.ts:16) · «Đã trả» ở từng phần của biên nhận (order-confirmation.ts:373).

A7. Bên đứng tên đơn: «đối tác» và «đại lý» dùng lẫn cho cùng một bên, ngay trong một phiếu: «Tour Đảo nợ đại lý» (order.ts:1527), «công ty đã nhận ‹số› của đại lý?» (khoan-nop-ui.ts:51), «Lý do từ chối (đại lý sẽ thấy)» (khoan-nop-ui.ts:79), trong khi nút là «Ghi đối tác đã chuyển tiền» (cong-no-dai-ly.ts:61) và nhãn cột là «Đối tác nợ Tour Đảo». Tài xế taxi, lễ tân cũng đọc chữ «đại lý».

A8. Bảng tham chiếu (src/shared/bang-tham-chieu-khai-niem.ts) có mục «Công nợ đại lý» (dòng 1471), «Giá đại lý» (1469), «Phải thu (biên nhận HD-02-DT)» (1480), «Bạn trả Công ty» (1814), «Đối tác trả Công ty» (1842), nhưng KHÔNG có mục `ten:` nào cho «Còn thu», «Còn lại», «Còn thiếu», «Còn phải thu», «Đối tác nợ Tour Đảo», «Tour Đảo cần trả lại đối tác», «Tour Đảo nợ đại lý», «Đủ tiền» (lệnh: `grep -noE 'ten: "(Còn[^"]*|Đối tác nợ[^"]*|Tour Đảo (cần|nợ|đã)[^"]*|Đã thu[^"]*|Tổng[^"]*|Phải[^"]*|…)"'` trên ba tệp bang-tham-chieu-khai-niem.ts, bang-tham-chieu-viec.ts, bang-tu-giao-dien.ts — chỉ ra «Chưa nộp về công ty», «Phải thu (biên nhận HD-02-DT)», «Bạn trả Công ty», «Đối tác trả Công ty»).

### (B) Một nhãn, hai con số

B1. Cột «Còn thu» (orders.html:23): số bán lẻ ở đơn thường, số nợ đại lý ở đơn đại lý đã xác nhận. Ô ghi chú orders.html:26 có nói điều này, nhưng ở khổ bảng nhãn riêng của dòng bị ẩn (order-card.ts:191). Riêng tài khoản ĐT: cùng một đơn của mình, lúc nháp cột in số bán lẻ («Còn thu», vì đơn chưa xác nhận vẫn nằm trong `balances` — billing/index.ts:709–717), xác nhận xong thì thành số nợ đại lý. Với vai nội bộ, đơn đại lý nháp không có số nào.

B2. Cùng một đơn đại lý, cùng một vai nội bộ: danh sách in số nợ đại lý (ADR-0279), mở đơn ra thẻ «Thanh toán» in «Còn lại» là số BÁN LẺ (order.ts:700), và «Việc của tôi» in «Còn lại» bán lẻ (viec-cua-toi.ts:590, 605–607, có chủ ý theo chú thích «chủ chọn 3a»). Trang đơn không có dòng nào in số nợ đại lý còn lại ngoài phiếu sau nút bấm và dòng «Hạn trả … còn nợ» của đơn Trả sau.

B3. KT thuần: danh sách và Trang chủ không bao giờ nhận số bán lẻ của đơn đại lý (billing/index.ts:698–701; orders/index.ts:2887–2891), nhưng trang một đơn vẫn in «Tạm tính / Giảm giá / Tổng cộng / Còn lại» bán lẻ không điều kiện (order.ts:691–700). Chưa chắc đây có chủ ý: ADR-0226 chỉ nêu ba đường đọc (đầu tệp no-doi-tac-ke-toan.ts:1–3).

B4. «Đã thu» trên cùng trang đơn là hai số: ở thẻ «Thanh toán» là tổng khoản thu bán lẻ (order.ts:699, `payments.daThu`), ở phiếu công nợ là tiền Tour Đảo THẬT SỰ đã nhận, đã trừ khoản đang đối chiếu và phần bên đặt còn giữ (order.ts:1526; cong-no-dai-ly.ts:3–4).

B5. «Phải thu»: trên biên nhận HD-02-DT là số khách CÒN phải trả (order-confirmation.ts:268), ở trang đơn «Phải thu đã trừ …» là TỔNG phải thu (order.ts:779). Bảng tham chiếu đã ghi nhận hai nghĩa này (bang-tham-chieu-khai-niem.ts:1480).

B6. Ô «Còn thiếu» / thẻ «Đơn còn thiếu tiền» (home.ts:849; viec-cua-ban.ts:135–136): với BH, QLBH, QT, QTHT là tổng BÁN LẺ của mọi đơn kể cả đơn đại lý, trong khi các dòng đơn đại lý cùng vai lại in số nợ đại lý ⇒ tổng ô không bằng cộng cột. Với KT thuần ô này bỏ hẳn đơn đại lý, tức «Còn phải thu» của Kế toán KHÔNG gồm khoản đối tác còn nợ (billing/index.ts:739–741). Đã có trong BACKLOG mục 89, mã `BL-DL-O-CON-THIEU-TIEN` (docs/BACKLOG.md:933 trở đi).

B7. «Đang nợ» (Hạn mức trả sau, Trả sau của tôi) chỉ cộng đơn Trả sau (view `v_ord_don_tra_sau`), còn «Đối tác nợ Tour Đảo» ở danh sách có ở mọi đơn đại lý đã xác nhận, kể cả «Thanh toán ngay». Chưa chắc phạm vi chính xác vì chưa đọc định nghĩa view.

B8. «Đang giữ ‹số›» ở Sổ công nợ là số dư trên dòng sổ (tiền khách mà một bên đang cầm), khác «Đối tác nợ Tour Đảo» (giá đại lý trừ tiền đã về). Hai số cùng nói «bên này còn nợ công ty» mà không màn nào đặt cạnh nhau. Chưa chắc hai số lệch bao nhiêu trước bước «Khách đã trả đủ».

### (C) Nhãn viết từ góc người khác

C1. Tài khoản ĐT đọc về chính mình ở ngôi thứ ba:
- «Đối tác nợ Tour Đảo ‹số›» trên thẻ đơn ở điện thoại (order-card.ts:188–191; máy chủ gửi cùng nhãn cho đường «doi-tac», billing/index.ts:727). Ở khổ bảng họ đọc đầu cột «Còn thu» — chữ của bên thu.
- Ô ghi chú orders.html:26 «…khoản công nợ của đối tác với Công ty TNHH Tour Đảo».
- «Đang giữ đơn: Đối tác còn nợ Tour Đảo ‹số› — chờ đối tác thanh toán. Ai xử lý: Kế toán.» (cong-no-dai-ly.ts:57; billing/rules.ts:1048; máy chủ gửi cho ĐT ở đơn mở được phiếu — billing/index.ts:264–266; order.ts:728–732 không đổi chữ theo vai). Người phải trả chính là người đang đọc, nhưng câu ghi «Ai xử lý: Kế toán».
- «Đơn trả sau còn nợ ‹số› — chờ đối tác thanh toán.» (tra-sau.ts:34).
- «Còn ‹số› tiền khách đặt cọc cho đối tác chưa nộp về Công ty — đối tác nộp xong mới bấm…» (billing/rules.ts:984–985).
- «Tour Đảo đã thu hộ tiền mặt ‹số›» (phần xổ của thẻ đơn) và «Đã thu», «Đã thu đủ» (order.ts:1526; an-han-tra-sau.ts:23): chữ của bên thu; với đối tác đó là «đã trả».
- «Khách đặt cọc cho đối tác» (dat-coc-truoc.ts:7–8) trên nháp cũ do chính ĐT lập.
- Trạng thái «Khách đã trả đủ» trên đơn của ĐT: «khách» ở đây, theo ADR-0279, thực chất xét theo số đối tác trả Tour Đảo.

C2. Chỗ đã viết đúng ngôi cho ĐT (để so): khối «Hoa hồng của bạn», «Bạn trả Công ty» (tinh-thu-hien-thi.ts:11–12), «Khách đã trả bạn ‹số›» so với «Khách đã trả đối tác ‹số›» (cong-no-dai-ly.ts:52, 63), «Bạn được trả sau…» (han-muc-tra-sau-hien-thi.ts:126), câu vé quá hạn có hai bản (tra-sau.ts:36, 38), tin nhắc hạn (thong-bao.ts:96–99). Nghĩa là mã đã có khuôn «một sự thật, hai câu theo vai» nhưng chưa áp cho các nhãn ở C1.

C3. Chiều ngược (nhân viên đọc chữ «bạn» của đối tác): không thấy. Hai câu có «Bạn» mà nhân viên đọc là nói đúng về họ: «Bạn còn ‹số› chưa nộp về công ty — nhớ nộp.» (order.ts:1248, số `banDangGiu` của chính người bấm), «Yêu cầu đang chờ bạn duyệt» (viec-cua-ban.ts:131). Khối «Hoa hồng của bạn» do máy chủ chọn theo dạng DTO Đối tác (phan-doi-tac.ts:170–196). Riêng tiêu đề khi lỗi là «Hoa hồng» trung tính (phan-doi-tac-hien-thi.ts:135).

C4. Khách lẻ đọc trên ảnh biên nhận huy hiệu trạng thái lấy thẳng từ nhãn nội bộ (receipt/rules.ts:143): đơn đã qua bước chốt sẽ in «Khách đã trả đủ» — khách đọc về mình ở ngôi thứ ba. Chưa chắc bộ vẽ có in huy hiệu ở mọi mẫu (chưa đọc web/confirmation-image.ts).

### (D) Trạng thái đơn và bước tiền

D1. Nguồn nhãn: thẻ đơn (order-card.ts:96), trang đơn (order.ts:660), Sổ công nợ (so-cong-no-hien-thi.ts:11), biên nhận (receipt/rules.ts:143) đều qua `trangThaiHienThi`. Ba chỗ KHÔNG qua:
- «Việc của tôi»: chip `myJobChip` (src/shared/viec-cua-toi.ts:55–57) chỉ có «Chưa xác nhận», «Đã xác nhận», «Đã đi tour». Đơn đã tới bước chốt vẫn mang chip «Đã đi tour», còn chữ «Khách đã trả đủ: đơn đã khoá.» là một dòng ghi chú viết tay (viec-cua-toi.ts:594). Đơn nháp đã gửi kiểm vé vẫn ghi «Chưa xác nhận», không «Chờ xác nhận».
- Bộ lọc trạng thái và chip lọc của Đơn hàng (orders.ts:385; loc-don.ts:122): ba giá trị gốc; lọc «Đã xác nhận» ra cả đơn mà huy hiệu trên dòng ghi «Khách đã trả đủ» hoặc «Hoàn thành»; không lọc riêng được hai bước này.
- «Chọn nhiều đơn» (orders.ts:234): `STATUS_LABEL[o.status]` ⇒ cùng một đơn, dòng trong hộp chọn ghi «Đã xác nhận» còn thẻ ghi «Khách đã trả đủ»; đơn nháp đang chờ ghi «Chưa xác nhận» còn thẻ ghi «Chờ xác nhận».

D2. Trình duyệt tự suy một «trạng thái tiền» riêng: «Đủ tiền» khi `conLai === 0` (home.ts:180–181). Đơn đủ tiền bán lẻ mà chưa ai bấm bước chốt thì Trang chủ ghi «Đủ tiền», trang đơn ghi «Đã xác nhận». Với đơn đại lý vai nội bộ không bao giờ thấy «Đủ tiền» (đi nhánh số nợ, nợ bằng 0 vẫn in «0 ₫» kèm nhãn «Đối tác nợ Tour Đảo», home.ts:175–176).

D3. Huy hiệu «Khách đã trả đủ» đứng cùng trang với câu nói tiền chưa về:
- Khối Kế toán «‹tên› còn ‹số› chưa nộp về công ty» (order.ts:1154) hiện khi đơn đã tới bước mà chưa Hoàn thành (order.ts:733).
- «Đang giữ đơn: Còn người chưa nộp tiền về công ty: … Ai xử lý: Kế toán.» (billing/rules.ts:1126–1128 qua order.ts:728–732) — dòng này mọi vai có tiền đều thấy, kể cả HDV, ĐT.
- «Đơn đã ở bước Khách đã trả đủ nhưng sổ còn thiếu ‹số› (dữ liệu cũ)» (order.ts:1204).
Bảng tham chiếu ghi rõ «Khách đã trả đủ chưa chắc là tiền đã về công ty» (bang-tham-chieu-khai-niem.ts:51), tức đây là nghĩa đã chốt của tên bước, nhưng chữ trên huy hiệu không tự nói điều đó.

D4. Đơn đại lý: bước «Khách đã trả đủ» có thể đạt khi sổ bán lẻ đủ mà đối tác CHƯA nộp đủ cho Tour Đảo (vế `input.so.conLai > 0` ở billing/rules.ts:1048, kèm chú thích «CHỜ CHỦ QUYẾT»). Khi đó huy hiệu «Khách đã trả đủ» đứng cạnh cột «Đối tác nợ Tour Đảo ‹số > 0›». Chiều kia: đối tác đã trả đủ giá đại lý thì máy tự ghi «khách đã trả đối tác ‹số›» (cong-no-dai-ly.ts:59) — một điều máy suy ra chứ không ai quan sát. Cả hai có quyết định của chủ đứng sau (ADR-0279; lời chủ 22/12 trong sổ ADR) và việc đổi tên bước đã ghi ở BACKLOG mục 89, mã `BL-DL-DOI-TEN-BUOC`.

D5. Câu «Ai xử lý» của lý do giữ là chữ cố định theo luật, không theo người xem: «Còn thiếu … Ai xử lý: Hướng dẫn viên» (billing/rules.ts:1052) hiện cả khi đơn không có HDV; «Chưa tới ngày đi … Ai xử lý: Hướng dẫn viên» (dòng 1029). Chưa chắc đây có phải lệch: chưa tra quyết định gốc.

### (E) Thiếu hoặc thừa

E1. Vai nội bộ thấy số nợ đại lý ở danh sách nhưng không mở được nơi giải thích số đó: HDV, TT, và BH ở đơn không phải mình lập / phụ trách có «Đối tác nợ Tour Đảo ‹số›» ở cột (điều kiện `money.view` + `order.terms.view`), nhưng nút phiếu chỉ có cho KT, QT, QTHT, BH «làm thay», ĐT (orders/index.ts:1914–1919; cong-no-dai-ly.ts:22–26). Ở trang đơn họ chỉ có «Còn lại» bán lẻ và «Tổng giá đại lý» (tổng, không phải còn lại).

E2. Đơn đại lý nháp hoặc đã huỷ: KT thuần và vai nội bộ không thấy số nào ở cột «Còn thu» và Trang chủ in «—» (billing/index.ts:719–727; home.ts:174). «—» ở Trang chủ trùng với dấu của «chưa tải được» (chú thích home.ts:172) nên không phân biệt được «không có số» với «lỗi tải».

E3. Tài khoản ĐT không có màn nào cho tổng số phải trả Tour Đảo qua mọi đơn: không vào Trang chủ (start-page.ts:56–58), «Trả sau của tôi» chỉ hiện khi có hạn mức hoặc đang nợ Trả sau (tra-sau-cua-toi.ts:19) và chỉ cộng đơn Trả sau. Đơn «Thanh toán ngay» còn nợ chỉ thấy từng dòng ở danh sách.

E4. Máy chủ có «Sổ của tôi» (GET /api/ledger/mine, billing/index.ts:754–758; ô `ledger.view` own cho BH, QT, HDV, TT) nhưng `grep -rn "ledger/mine" web public/*.html` không ra dòng nào: người đang cầm tiền của công ty chỉ thấy số mình giữ trong hộp hỏi lại lúc bấm bước chốt (order.ts:1248), không có màn tổng.

E5. QT (ADMIN) có `money.view` any và `credit.limit.view` nhưng không vào được Sổ công nợ và Khoá sổ tháng (so-cong-no.ts:51; khoa-thang.ts:53) — khớp bảng quyền (`ledger.view` own), ghi lại để chủ biết góc nhìn của QT không có «ai đang giữ bao nhiêu».

E6. KT thuần vẫn thấy số bán lẻ của đơn đại lý ở trang đơn (xem B3) và ở Sổ công nợ; nếu ý của ADR-0226 là «Kế toán thuần không xem giá bán lẻ của đối tác» thì đây là chỗ in thừa. Chưa chắc.

E7. Phần xổ của thẻ đơn với vai nội bộ không phải KT thuần: cùng lúc «Đối tác nợ Tour Đảo ‹nợ›» ở dòng, «Tour Đảo đã thu hộ tiền mặt ‹số›» và «Tổng ‹bán lẻ›» ở phần xổ (order-card.ts:171, 188–193) — tổng bán lẻ đứng cạnh số nợ theo giá đại lý, không có «Tổng công nợ» để đối.

### (F) Kịp thời

F1. Service worker không đệm `/api/*` (web/sw/sw.ts:2, 28; src/shared/sw-policy.ts `routeFor`: chỉ trang và tệp tĩnh). Không thấy số tiền nào lưu ở sessionStorage / localStorage (`grep -nE "sessionStorage|localStorage"` trên orders.ts, order.ts, home.ts: chỉ bộ lọc đã nhớ và hai câu báo một lần).

F2. Có làm mới tức thời qua Bảng tin (WebSocket, web/bangtin.ts): mọi lệnh ghi tiền phát tin `tien`, `chot_giao`, `hoan_thanh` (billing/index.ts:302–1055). Các màn nghe `don-thay-doi` / `can-tai-lai`: home.ts:935–936, orders.ts:284–285, order.ts:2195–2198, viec-cua-toi.ts:650–651, cho-xac-nhan.ts:64–65.

F3. Các màn tiền KHÔNG nghe tin, số chỉ đổi khi tải lại trang (`grep -nE "don-thay-doi|can-tai-lai|visibilitychange|pageshow|setInterval"` không ra dòng nào): so-cong-no.ts, han-muc-tra-sau.ts, dieu-chinh-cong-no.ts, khoa-thang.ts, phan-dinh.ts, account.ts + tra-sau-cua-toi.ts, to-chuc.ts.

F4. Tin của một đơn chỉ gửi tới nhóm «xem mọi đơn», người lập, người phụ trách, Bán hàng phụ trách (src/shared/bang-tin.ts:136–141). Tài khoản ĐT là bên đặt của đơn do văn phòng hoặc thành viên lập, và người quản lý tổ chức, KHÔNG nằm trong danh sách nhận ⇒ khi Kế toán xác nhận khoản nộp, số «Đối tác nợ Tour Đảo» trên màn của họ không tự đổi.

F5. Trang đơn đang mở một bảng trượt (kể cả phiếu công nợ) thì không tự vẽ lại, chỉ hiện dải «Đơn vừa được cập nhật — Tải lại» (order.ts:2143–2150). Số trên phiếu đang mở là số lúc mở.

F6. Tin về đơn do chính thẻ trình duyệt này vừa ghi trong 5 giây bị bỏ qua (order.ts:2195–2196; web/api.ts:74–79): người khác ghi tiền vào cùng đơn trong 5 giây đó thì trang không tải lại. Hẹp, ghi để biết.

F7. Trang chủ: số của khối «Chuyến đón» được vẽ lại mỗi phút từ bản nhớ `veGanNhat` mà không gọi máy chủ (home.ts:199–201) — chỉ để đổi giờ «Sắp tới», số tiền vẫn là số của lần tải gần nhất; có tin thì tải lại (F2).

### (G) Nút và máy chủ (chỉ ghi điều thấy rõ)

G1. Thẻ «Đơn còn thiếu tiền» có nút tên «Ghi thu» cho người có `ledger.write` nhưng chỉ dẫn tới /orders (viec-cua-ban.ts:135) — tên nút là một lệnh ghi, hành vi là mở danh sách. QT, BH, HDV ghi được khoản thu (`payment.receive`) thì lại thấy «Xem đơn».

G2. Nút phiếu trên hàng danh sách chỉ có cho ĐT; KT, QT, QTHT mở phiếu được nhưng phải vào trang đơn (orders/index.ts:1680–1690 so với 1914–1919). Có chủ ý theo chú thích ADR-0271 Đ2.

G3. Nút «QR thanh toán» ẩn theo điều kiện tính ở trình duyệt (order.ts:760) — máy chủ có kiểm lại (chú thích cùng dòng); không thấy chỗ nút hiện mà máy chủ từ chối. Các nút tiền còn lại đều theo cờ máy chủ (`coTheGhiThu`, `quyenGiao`, `xemPhieu`, `ghiDuoc`, `ghiThay`, `xacNhanDuoc`).

---

## 3. Mỗi khái niệm tiền — các nhãn đang dùng — nơi dùng

| Khái niệm | Nhãn đang dùng | Nơi dùng |
|---|---|---|
| Tổng bán lẻ của đơn (sau giảm giá) | «Tổng», «Tổng tiền», «Tổng cộng» | order-card.ts:171; cho-xac-nhan.ts:39; viec-cua-toi.ts:586; order.ts:691; order-form.html:73, 99, 105; order-confirmation.ts:336 |
| Tổng bán lẻ trước giảm giá | «Tạm tính», «Tổng thành tiền», «Thành tiền», «Tổng giá công bố» | order.ts:691; order-form.html:71; phan-doi-tac.ts:130, 191; tinh-thu-hien-thi.ts:29; order-confirmation.ts:264, 335 |
| Khách đã trả (bán lẻ) | «Đã trả», «Khách hàng đã trả trước», «Khách đã trả trước», «Đã thu» | order-card.ts:188; nhan-tien.ts:16, 20; order.ts:699; viec-cua-toi.ts:589; order-confirmation.ts:267, 359, 373 |
| Khách còn phải trả (bán lẻ) | «Còn thu», «còn lại», «Còn lại», «Khách còn phải trả», «Phải thu» (HD-02-DT), «Còn thiếu», «Còn phải thu», «số tiền còn thu», «còn phải thu»; bằng 0: «Đủ tiền» | orders.html:23; order-card.ts:188; home.ts:178–181, 849; order.ts:700; viec-cua-toi.ts:590; order-form.html:75, 101; order-confirmation.ts:268, 359; viec-cua-ban.ts:135–136; so-tien-ghi-thu.ts:14, 22; billing/rules.ts:1052 |
| Tổng phải thu của đơn (sổ) | «Phải thu» | order.ts:779; billing/rules.ts:1133 |
| Khách trả dư | «Khách trả dư», «Khách đã trả dư» | order.ts:700, 1175; billing/rules.ts:1057 |
| Số khai trước khi xác nhận | «Khách đặt cọc cho đối tác (chờ xác nhận)», «Khách thanh toán trước (chờ xác nhận)» | dat-coc-truoc.ts:7–8, 20–21; order.ts:695; order-form.html:74 |
| Hoa hồng của đối tác | «Hoa hồng», «Tổng hoa hồng», «Hoa hồng của bạn», «Hoa hồng của bạn (dự kiến)», «Phần đối tác» | phan-doi-tac.ts:104, 131, 184, 192; phan-doi-tac-hien-thi.ts:132–133; tinh-thu-hien-thi.ts:11, 30 |
| Giá đại lý một dòng | «Giá đại lý» | phan-doi-tac.ts:105, 184; order.ts:1524 (trong phiếu không có nhãn, chỉ «‹tên› — ‹số›») |
| Tổng đối tác phải trả Tour Đảo cho đơn | «Tổng giá đại lý», «Tổng công nợ», «Đối tác trả Công ty», «Bạn trả Công ty» | phan-doi-tac.ts:132, 193; order.ts:1525; phan-doi-tac-hien-thi.ts:180; tinh-thu-hien-thi.ts:12 |
| Tour Đảo đã nhận từ đơn đại lý | «Đã thu» (phiếu), «Tour Đảo đã thu hộ tiền mặt» (riêng phần tiền mặt thu hộ) | order.ts:1526; no-doi-tac-ke-toan.ts:37 |
| Đối tác còn nợ Tour Đảo (một đơn) | «Đối tác nợ Tour Đảo», «Công nợ còn lại», «Đối tác còn nợ Tour Đảo … — chờ đối tác thanh toán», «còn nợ», «nợ», «còn phải nộp» (đã trừ khoản chờ), số trần dưới đầu cột «Còn thu» | no-doi-tac-ke-toan.ts:34; order-card.ts:188–191; home.ts:175–176; order.ts:1527; cong-no-dai-ly.ts:57; an-han-tra-sau.ts:25–28; han-muc-tra-sau-hien-thi.ts:44; khoan-nop-ui.ts:126 |
| Chiều ngược: Tour Đảo nợ đối tác | «Tour Đảo cần trả lại đối tác», «Tour Đảo nợ đại lý» | no-doi-tac-ke-toan.ts:34; order.ts:1527 |
| Đối tác còn nợ (cộng nhiều đơn, chỉ đơn Trả sau) | «Đang nợ», «Đang nợ theo hạn mức», «Đơn còn nợ», «Công nợ của tổ chức» | han-muc-tra-sau.html:18; han-muc-tra-sau-hien-thi.ts:119, 134–137; han-muc-tra-sau.ts:47; to-chuc.html:19 |
| Hạn mức còn dùng được | «Hạn mức khả dụng» | han-muc-tra-sau.html:18; han-muc-tra-sau-hien-thi.ts:104, 118 |
| Khoản đối tác khai đã chuyển | «Khoản nộp», «Số tiền đã chuyển», «Đã chuyển tiền», «Ghi đối tác đã chuyển tiền» | cong-no-dai-ly.ts:48–50, 61; khoan-nop-ui.ts:25, 126 |
| Tiền của công ty một người đang cầm | «‹tên› còn … chưa nộp về công ty», «Bạn còn … chưa nộp về công ty», «Người chưa nộp tiền», «Còn người chưa nộp tiền về công ty», «Đang giữ», «Các bên đang giữ», «Bên này đang giữ» | order.ts:864, 1154, 1248; billing/rules.ts:1126; so-cong-no-hien-thi.ts:16; so-cong-no.ts:114, 226 |
| Công ty nợ một bên | «Công ty nợ», «Công ty đang nợ», «Công ty nợ bên này» | so-cong-no-hien-thi.ts:17; so-cong-no.ts:114, 227 |
| Doanh thu của người lập | «Doanh thu của tôi», «Doanh thu của tôi · tuần này» | home.ts:105, 853 |
| Bước chốt tiền | «Khách đã trả đủ» (huy hiệu), «Xác nhận khách đã trả đủ» (nút), «Khách đã trả đủ: đơn đã khoá.», «Đã thu đủ» (dòng Hạn trả), «Đủ tiền» (Trang chủ), «Hoàn thành» | order-status-label.ts:34–35; order.ts:1242; viec-cua-toi.ts:594; an-han-tra-sau.ts:23; home.ts:180 |

---

## 4. Lệnh đã dùng và điều chưa rà

Lệnh chính (đứng ở thư mục làm việc):
- `grep -rnoE "(Còn phải thu|Còn thu|Còn thiếu|Công nợ còn lại|Tổng công nợ|Đối tác nợ Tour Đảo|…)" web/*.ts src/shared/*.ts` (đếm theo tệp, bỏ `*.test.ts`).
- `grep -noE "(Còn phải thu|Còn thu|…|Khách đã trả đủ)" public/*.html`.
- `grep -rn "keToanThuan\|duongSoDonDaiLy" src/modules web` (chỉ ra orders/index.ts:21, 2887, 2891 và billing/index.ts:55, 699, 701, 740).
- `grep -rnE "trangThaiHienThi\(|STATUS_LABEL\[|huyHieuTrangThai\(" web/*.ts`.
- `grep -ln "don-thay-doi\|can-tai-lai" web/*.ts`; `grep -rnE "thayDoi: ?\"(tien|chot_giao|hoan_thanh)\"" src/modules/billing/*.ts`.
- `grep -rn "ledger/mine" web public/*.html` (không ra).
- `grep -nE "vnd\(|dongTien\(|vndShort\(" …` trên nhóm màn chuyến / tài xế / hoa hồng (kết quả ở 1.10, 1.11).

Chưa rà hoặc chưa chắc:
- Chưa mở trình duyệt: mọi điều về «ở khổ bảng nhãn bị ẩn» dựa vào chú thích và thuộc tính `data-an-bang`, chưa nhìn CSS chạy thật.
- Chưa đọc web/confirmation-image.ts, web/confirmation-dialog.ts (bộ vẽ ảnh), web/o-tra-sau.ts, web/parties.ts, web/ve-don.ts chi tiết, các bài Hướng dẫn (src/shared/huong-dan-*.ts) và nhật ký thay đổi; chữ ở đó có thể dùng thêm tên khác.
- Chưa đọc định nghĩa view `v_ord_don_tra_sau` và `v_ord_*` khác; B7, B8 vì vậy ghi «chưa chắc».
- Chưa đối chiếu từng phát hiện với mọi ADR: D4, B6 đã thấy có quyết định của chủ (ADR-0279, BACKLOG mục 89); B2 phần «Việc của tôi» có chú thích «chủ chọn 3a»; các mục khác chưa tra quyết định gốc nên chỉ là «điều thấy», chưa phải «lỗi».
- Câu của chủ «mọi đơn đều đứng tên một đối tác»: mã vẫn có nhánh «đơn không phải đơn đại lý» (`donDaiLyTrongTap`, src/modules/orders/gia-dai-ly.ts:77–82); chưa kiểm trên dữ liệu thật còn đơn loại đó không.
