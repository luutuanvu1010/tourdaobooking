# Rà 5 — Vận chuyển, tài xế: «một sự thật, mỗi vai một góc nhìn»

Ngày rà: 22/12/2026. Người rà: trợ lý chỉ đọc (không sửa tệp, không chạy bài kiểm, không chạy máy chủ).
Cây mã: `.claude/worktrees/error-check-root-cause-3d6bfe`, nhánh `claude/doi-ten-doi-tac-da-tra-du`, đỉnh `0b667e5e8`.
Mọi đường dẫn dưới đây tính từ gốc cây mã đó. «Chắc» = đã đọc đúng dòng mã; «chắc vừa» = đọc mã một phía, chưa lần hết đường gọi; «chưa chắc» = suy ra, chưa đọc tới.

Viết tắt vai: ĐP/QT = Quản trị, Quản trị hệ thống (người điều phối có quyền cao); BH = Bán hàng (cũng là người xếp xe); KT = Kế toán; HDV = Hướng dẫn viên (mã `FIELD`); TXCT = Tài xế công ty (`DRIVER`); TXĐT = Tài xế đối tác (`DRIVER_PARTNER`); ĐT = Đối tác (`PARTNER`).

---

## 1. Ai vào được phần vận chuyển (nền để đọc các bảng sau)

| Lớp | Nội dung | Nguồn |
|---|---|---|
| Cổng «văn phòng» | Chỉ BH, KT, QT, Quản trị hệ thống. HDV, ĐT, Thực tập, TXCT, TXĐT bị từ chối với câu «Tài khoản này chỉ dùng cho việc được giao, không dùng màn hình này.» | `src/shared/permissions.ts:603` (`OFFICE_GATE`), `src/shared/router.ts:1015` |
| Mọi route xe, chuyến, điều phối, bảng giá, bảng kê | Đều khai cổng «văn phòng» (trừ ba nhóm dưới) | `src/modules/van-chuyen/index.ts:530`–`:1845`, `:2345`–`:2677` |
| Route của người lái | Cổng «mọi tài khoản đăng nhập», rồi hỏi ô `trip.view` phạm vi «đang lái»; chuyến không phải mình lái trả 404 (kể cả văn phòng) | `src/modules/van-chuyen/index.ts:1875`–`:2332`, hàm `dangLai` `:175` |
| Route mẫu lượt đưa đón | Cổng «đơn» (để form đơn dùng) | `src/modules/van-chuyen/index.ts:1025` |
| Ô `trip.view` | BH, KT, QT, QTHT: mọi chuyến. TXCT, TXĐT: chỉ chuyến đang lái. HDV, ĐT, Thực tập, Nhân sự: không | `src/shared/permissions.ts:427` |
| Ô `trip.dispatch` (xếp, rút, dời, huỷ, tạo, sửa) | BH, QT, QTHT | `:428` |
| Ô `trip.progress` (cho xe chạy, đã tới, đã đón, vắng, đã trả, kết thúc) | BH, QT, QTHT bấm thay; TXCT, TXĐT trên chuyến mình lái; KT không | `:441` |
| Ô `trip.override` (cho chạy dù thiếu giấy, phá lệ) | QT, QTHT; giấy Kiểm định / Bảo hiểm: chỉ QTHT | `:429`–`:430` |
| Ô `vehicle.manage` (xe, giấy tờ xe, lịch xe bận, sắp hết hạn) | QT, QTHT | `:410` |
| Ô tiền xe (`transport.rate.*`, `transport.cost.*`) | KT, QT, QTHT | `:414`–`:419` |

Hệ quả đọc được ngay: **HDV và Đối tác không có màn vận chuyển nào** (không cổng, không ô). Kế toán thấy bảng điều phối và chi tiết chuyến nhưng không có nút lệnh nào.

Menu theo vai: `src/shared/muc-giao-dien.ts:92`–`:108` (điều kiện hiện), `:248`–`:261` (thanh bên), `:307`–`:320` (thanh dưới điện thoại). Trang đầu của tài xế: `src/shared/start-page.ts:56`–`:64`.

---

## 2. Bảng: sự thật — màn — nhãn — nguồn — ai thấy — ai quyết

| # | Sự thật | Màn (tệp:dòng) | Nhãn nguyên văn | Nguồn dữ liệu | Vai thấy / không / rút gọn | Máy chủ hay trình duyệt quyết |
|---|---|---|---|---|---|---|
| 1 | Chuyến: mã, ngày, giờ, xe, tài xế, tải | Chi tiết chuyến `web/chuyen.ts:266`–`:277` | «Xe», «Tài xế», «Tải», «Còn N chỗ», «Điểm dừng» | `GET /api/van-chuyen/chuyen/:id` (`trip.view` mọi chuyến) | BH, KT, QT, QTHT thấy đủ. Người khác 403 | Máy chủ. Riêng «Còn N chỗ» trình duyệt tự trừ (`web/chuyen.ts:269`) |
| 2 | Chuyến của người lái | `web/cuoc.ts:47`–`:82` (danh sách), `web/cuoc-chuyen.ts` (một chuyến) | «Cuốc của tôi», «Hôm nay / Ngày mai / Ngày kia», dòng «biển số · N khách · N điểm đón · N điểm trả» | `GET /api/van-chuyen/cuoc-cua-toi` và `…/:id`; DTO `src/modules/van-chuyen/tai-xe-dto.ts:39`–`:127` | TXCT, TXĐT: chỉ chuyến đang lái, bản rút gọn (không tiền, không ghi chú đơn, không người lập, không số giấy tờ) | Máy chủ (danh sách trắng từng khoá, `tai-xe-dto.ts:1`–`:9`) |
| 3 | Trạng thái chuyến | Chi tiết chuyến, cuốc, xe trên đơn | «Đã lên kế hoạch», «Đang chạy», «Đã kết thúc», «Kết thúc gián đoạn», «Đã huỷ» | Một bảng nhãn `src/shared/dieu-phoi-kieu.ts:120`–`:126`, máy chủ gửi kèm `trangThaiNhan` (`tai-xe-dto.ts:46`, `:95`; `dieu-phoi-dto.ts:118`) | Mọi vai xem chuyến | Máy chủ; nhưng xem mục B2 về các tên khác |
| 4 | Trạng thái lượt đưa đón (chưa xếp, đã xếp, chờ đón, đã đón n/N…) | Bảng điều phối `web/dieu-phoi.ts` | «Chưa xếp», «Đã xếp», «Chờ đón», «Đã đón», «Đã trả», «Xong», «Giữ: …», «Đã bỏ» | Hình chiếu tính lúc đọc, không lưu: `src/shared/dieu-phoi-trang-thai.ts:15`–`:25`, `:48`–`:86` | BH, KT, QT, QTHT. Người lập đơn là ĐT, HDV: không | Máy chủ dựng dữ liệu, một hàm thuần dùng chung |
| 5 | Nơi đón của lượt (ở đơn) | Chi tiết đơn, form đơn | «Nơi đón», «Chưa có nơi đón» | Bảng lượt đưa đón của đơn (`ord_transfer_leg`, `src/modules/orders/CLAUDE.md`) | Theo ô `contact.view` của đơn (ĐT đơn mình, HDV đơn phụ trách) | Máy chủ |
| 6 | Nơi của điểm dừng (ở chuyến) | Chi tiết chuyến, màn tài xế | tên nơi trên thẻ điểm; «ĐÓN · HẸN hh:mm · XE TỚI hh:mm», «TRẢ» (`src/shared/tien-do-man.ts:163`, `:211`) | **Bản chép** trên điểm dừng của chuyến: `tenNoi` = tên địa điểm danh mục, hoặc chữ tự do đã che dãy ≥ 8 chữ số (`src/modules/van-chuyen/dieu-phoi-dto.ts:41`, `src/shared/text-guards.ts:38`–`:48`) | Văn phòng và người lái thấy cùng chữ | Máy chủ. Lệch với đơn được phát hiện bằng khoá so sánh nơi (`src/shared/dieu-phoi-kiem.ts:340`–`:345`) |
| 7 | Giờ hẹn đón | Điểm đón trên chuyến | «HẸN hh:mm» | Đọc **thẳng từ lượt của đơn lúc xem**, lấy giờ sớm nhất trong các suất ở điểm (`dieu-phoi-dto.ts:163`–`:171`) | Văn phòng, người lái | Máy chủ |
| 8 | Giờ xe tới điểm | Điểm đón | «XE TỚI hh:mm» (chỉ hiện khi khác giờ hẹn) | Cột giờ của điểm dừng, văn phòng đặt (`dieu-phoi-dto.ts:179`) | Văn phòng, người lái | Máy chủ gửi; trình duyệt quyết có hiện không (`tien-do-man.ts:159`–`:163`) |
| 9 | Số khách ở điểm / trên chuyến | Thẻ điểm, thẻ cuốc | «N khách» | Đếm suất khách đang mở **của chuyến**, không phải số khách của đơn (`dieu-phoi-dto.ts:162`, `:179`; `tai-xe-dto.ts:48`) | Văn phòng, người lái | Máy chủ; máy tự đồng bộ theo đơn khi chuyến chưa chạy (xem A2) |
| 10 | Tên, năm sinh khách | Chi tiết chuyến (văn phòng); màn người lái | tên khách, hoặc «Khách N» khi không có tên (`tien-do-man.ts:192`) | Hàm hẹp của đơn `hanhKhachChoChuyen` | Văn phòng: luôn. TXCT: từ 00:00 ngày chạy. TXĐT: trong ngày chạy **và** sau hạn từ chối; trên màn chỉ sau khi bấm «Cho xe chạy» | Máy chủ quyết khung (`src/shared/dieu-phoi-kiem.ts:599`–`:622`, `van-chuyen/index.ts:194`–`:210`); riêng vế «TXĐT chỉ sau khi cho xe chạy» do **trình duyệt** quyết (`tien-do-man.ts:328`–`:332`) |
| 11 | Tên và số của người liên hệ đơn | Màn người lái, dòng «Liên hệ: <tên>» + số bấm gọi (`web/cuoc-chuyen.ts:718`–`:722`) | «Liên hệ: …» | `lienHeChoTaiXe`, chỉ ở lần đọc chi tiết, chỉ trong khung (`van-chuyen/index.ts:1902`; `tai-xe-dto.ts:114`–`:116`) | TXCT, TXĐT trong khung. Chi tiết chuyến của văn phòng **không** có số liên hệ (xem ở đơn) | Máy chủ |
| 12 | Mã đơn của suất | Màn người lái (trong câu điều kiện), chi tiết chuyến | mã `TD-…` | `suat[].maDon` | Văn phòng luôn; TXCT luôn; TXĐT chỉ trong khung (`tai-xe-dto.ts:84`, `:106`); đơn đã xoá: «Đơn đã xoá» | Máy chủ |
| 13 | Người đi kèm (HDV) | Chi tiết chuyến, màn người lái | «Người đi kèm: <tên>» | Suất loại «tổ lái» của chuyến | Văn phòng; TXCT, TXĐT thấy tên mọi lúc; **số của người đi kèm chỉ TXCT, trong ngày chạy** (`tai-xe-dto.ts:109`–`:110`, ADR-0139) | Máy chủ |
| 14 | Tên dịch vụ của suất, nút gửi «Ảnh bàn giao» | Màn người lái | tên dịch vụ dưới điểm đón | `themCongTy` (`dieu-phoi-route.ts:508`–`:526`) | Chỉ TXCT trong ngày chạy (ADR-0139, ADR-0232 Đ4). TXĐT không | Máy chủ |
| 15 | Điều kiện còn thiếu trước khi xe chạy | Chi tiết chuyến («Điều kiện cho xe chạy», `web/chuyen.ts:330`); màn người lái | Văn phòng: câu + «Ai xử lý». Người lái: câu + «(văn phòng lo)», hoặc «Đủ điều kiện cho xe chạy» (`src/shared/dieu-phoi-hien-thi.ts:40`–`:52`); thẻ cuốc: «Bị giữ» (`tien-do-man.ts:277`) | Một hàm kiểm chung với lệnh cho xe chạy (`dieu-phoi-route.ts:467`–`:483`) | Văn phòng đủ chi tiết; TXCT có chi tiết kèm mã đơn; TXĐT ngoài khung và ở danh sách: chỉ câu gốc (`tai-xe-dto.ts:34`, `:51`, `:117`) | Máy chủ |
| 16 | «Cho chạy dù thiếu giấy tờ» | Chi tiết chuyến (nút, lý do), lịch chung, cuốc, Trang chủ QT (số đếm) | nút «Cho chạy dù thiếu giấy tờ»; nhãn vàng nêu tên loại giấy | `POST …/chuyen/:id/cho-chay-thieu-giay` (`van-chuyen/index.ts:2599`), `GET …/cho-chay-thieu/dem` (`:1159`) | Bấm: QT, QTHT (giấy cứng: chỉ QTHT). Nhãn: văn phòng + người lái (chỉ tên loại giấy, không lý do, không người cho phép — `tai-xe-dto.ts:69`–`:70`). Người lái còn nhận tin (`src/shared/tin-chuyen.ts` hành động `trip_departure_waived`) | Máy chủ. Nút hiện theo `trip.override` (`web/chuyen.ts:71`, `:74`, `:156`) |
| 17 | Xe: biển số, số chỗ, chủ xe, giấy tờ, hạn | `web/xe.ts`, `web/xe-chi-tiet.ts`, `web/xe-sua.ts` | «Xe», «Chủ xe», «Nhà xe: <tên>», «N người», «Không có giấy sắp hết hạn» (`web/xe.ts:29`, `:42`, `:62`) | `GET/POST/PUT /api/van-chuyen/xe*` (`vehicle.manage`) | QT, QTHT. BH, KT chỉ thấy biển số, số chỗ, chủ xe qua lịch chung và form chuyến (`web/dieu-phoi.ts:740`, `web/chuyen-sua.ts:124`) | Máy chủ |
| 18 | Giấy tờ sắp hết hạn (xe + tài xế) | `web/giay-to-sap-het-han.ts:34` | «Trong N ngày tới · gồm cả giấy đã hết hạn · N giấy» | `GET /api/van-chuyen/sap-het-han` (`van-chuyen/index.ts:1164`–`:1181`), không số giấy | QT, QTHT; đổi mốc nhắc: chỉ QTHT (`web/giay-to-sap-het-han.ts:36`) | Máy chủ |
| 19 | Giấy tờ của chính người lái | `web/tai-xe.ts:38`–`:56`, trang «Tôi» | «Giấy tờ của tôi», «Hết hạn dd/mm/yyyy», «Chưa có giấy tờ nào. Báo văn phòng để cập nhật.» | `GET /api/parties/documents/mine` (số che) | TXCT, TXĐT (và nhân viên nội bộ); tài khoản mang quyền Đối tác không có mục (`src/shared/giay-to-hien-thi.ts:16`) | Máy chủ + trình duyệt ẩn mục |
| 20 | Tiền xe thuê: bảng giá, chi phí chuyến, bảng kê | `web/bang-gia-xe.ts`, `web/bang-ke-xe.ts`, khối chi phí trong chi tiết chuyến (`web/chi-phi-chuyen.ts:34`–`:35`) | «Bảng giá thuê xe», «Bảng kê chi phí xe thuê», trạng thái «Đã phát sinh (đã chạy xong) · Chưa chạy · Đang chạy · Đã huỷ…» (`web/bang-ke-xe.ts:69`) | `…/bang-gia*`, `…/chi-phi*` | KT, QT, QTHT. BH không (chỉ thấy tên tuyến, `van-chuyen/index.ts:1221`). Người lái, HDV, ĐT: không bao giờ (`permissions.ts:416`–`:417`) | Máy chủ; «Số tiền do máy chủ tính — trang KHÔNG cộng» (`public/bang-ke-xe.html:7`) |
| 21 | Hạn chốt trước giờ đón (mốc 6 giờ), cảnh báo sắp tới hạn | `web/chinh-sach-dieu-phoi.ts:149`–`:150`, `:280`–`:282` | «Hạn chốt trước giờ đón (phút)», «Cảnh báo sắp tới hạn chốt (phút)»; nhãn thẻ «Quá hạn chốt», «Sắp tới hạn chốt» (`src/shared/dieu-phoi-man.ts:45`–`:46`) | `…/chinh-sach-dieu-phoi` (QTHT), `…/moc-ra-lenh` (QT, QTHT) | Đặt: QT (chế độ hẹp, `web/chinh-sach-dieu-phoi.ts:330`), QTHT. Nhãn: mọi người xem bảng điều phối | Máy chủ; không tắt được (`van-chuyen/chinh-sach.ts:57`) |
| 22 | Lý do điều phối (danh mục lý do) | `web/ly-do-dieu-phoi.ts:216` | «Lý do điều phối» | `…/ly-do` cổng quản trị | QT, QTHT sửa. Người lái chỉ nhận nhãn lý do của nhóm «kết thúc gián đoạn» và «từ chối chuyến» (`tai-xe-dto.ts:119`, `:125`) | Máy chủ |
| 23 | Lịch xe bận | `web/lich-xe-ban.ts:39` | «Lịch xe bận» | `…/xe/:id/ban`, `…/ban-xe` (`vehicle.manage`) | QT, QTHT | Máy chủ |
| 24 | Tài xế báo bận | `web/ban.ts:176` (người lái); dải «Tài xế bận» ở bảng điều phối (`web/dieu-phoi.ts:89`, `:146`) | «Báo bận của tôi»; «Tài xế bận» | `…/ban*` (tự mình), `…/ban-tai-xe` (`trip.dispatch`) | Ghi: chỉ TXĐT (`permissions.ts:460`). Xem dải: BH, QT, QTHT — không kèm lý do. KT không | Máy chủ |
| 25 | Xe đón của một đơn | Chi tiết đơn `web/order.ts:243`–`:256` | «Xe đón», «Chưa xếp xe», dòng «Xe <biển> · Tài xế <tên> · N khách · <trạng thái chuyến>» (`src/shared/xe-tren-don.ts:10`–`:14`) | `GET /api/van-chuyen/xe-cua-don/:orderId` (`van-chuyen/index.ts:2625`) | BH, KT, QT, QTHT. **ĐT, HDV, Thực tập, người lái: không** (ADR-0059 điều 4) | Máy chủ + trình duyệt không gọi (`xe-tren-don.ts:8`) |
| 26 | Đề nghị chuyển khách giữa hai xe | `web/de-nghi.ts`, thẻ trong màn người lái | «Đề nghị chuyển khách», «Nhờ xe khác đón», «Nhận / Không nhận» | `…/de-nghi*`, `…/cuoc-cua-toi/:id/de-nghi` | Gửi/nhận: TXCT, TXĐT đang lái. Duyệt/bác: QT, QTHT. Xem danh sách: mọi người có `trip.view` qua đường gọi; mục menu chỉ QT, QTHT (`muc-giao-dien.ts:94`–`:95`) | Máy chủ |

---

## 3. Các chỗ lệch

### (A) Cùng một sự thật, hai màn hay hai vai thấy khác

**A1. Nơi đón ở chuyến là bản chép; đơn đổi nơi đón thì chuyến giữ chữ cũ tới khi văn phòng bấm cập nhật.**
- Điểm dừng mang tên nơi riêng (`dieu-phoi-dto.ts:41`, `:178`). Máy đồng bộ tự chạy khi đơn đổi chỉ xử lý **khách** (đóng/mở suất), không xử lý nơi (`src/shared/dong-bo-chuyen.ts:5`–`:14`).
- Chuyến chưa chạy: sinh lý do giữ «Nơi đón / trả đã đổi sau khi xếp — cập nhật điểm» (`src/shared/ly-do-giu.ts:55`), xe không cho chạy được; người lái thấy câu đó kèm «(văn phòng lo)» nhưng **thẻ điểm vẫn ghi nơi cũ**.
- Chuyến đang chạy: chỉ có cảnh báo ở lịch chung của văn phòng «Nơi đón / trả của đơn khác điểm của xe» (`src/shared/dieu-phoi-lich-chung.ts:72`, `:148`–`:159`, ghi chú mã: «chỉ báo, để văn phòng gọi tài xế»). Người lái không nhận dấu gì: DTO người lái bỏ cờ lệch `lechDon` (so `dieu-phoi-dto.ts:180` với danh sách khoá ở `tai-xe-dto.ts:99`–`:103`), và điều kiện còn thiếu rỗng khi chuyến không còn «lên kế hoạch» (`dieu-phoi-route.ts:475`).
- Quyết định đứng sau: ADR-0050 VK1-B (so nơi), ADR-0104 Đ2.7 (máy không ghi lên xe đang chạy), ADR-0112 (nút tay báo người lái). Mức: **chắc** về hành vi mã; việc đây có phải điều chủ muốn hay không là câu để chủ quyết.

**A2. Số khách: ở đơn là số của đơn; ở chuyến là số suất đang mở.**
- Chuyến chưa chạy: máy tự đóng/mở suất theo đơn trong cùng lô ghi (`dong-bo-chuyen.ts:5`–`:12`), nên hai số khớp, trừ ba ca máy cố ý giữ lệch: thừa suất mà mọi suất đã mang tên («Xếp thừa»), tăng người khi xe hết chỗ («chưa xếp đủ người»), và lượt nằm trên hơn một chuyến (`dong-bo-chuyen.ts:8`–`:11`). Cả ba đều hiện thành nhãn/lý do giữ ở văn phòng.
- Chuyến đang chạy: máy không ghi gì, chỉ trả câu nhắc cho người sửa đơn (`dong-bo-chuyen.ts:12`–`:13`). Người lái vẫn thấy số cũ cho tới khi văn phòng «Báo huỷ» hoặc «Thêm điểm đón / thêm khách».
- Quyết định: ADR-0104 Đ2. Mức: **chắc**.

**A3. Chi tiết đơn nói trạng thái CHUYẾN, không nói trạng thái lượt của chính đơn đó.**
- Dòng «Xe đón» chỉ ghép biển số, tên tài xế, số khách, trạng thái chuyến (`xe-tren-don.ts:13`–`:15`; DTO `dieu-phoi-dto.ts:246`–`:252`). Khách của đơn đã được đón, bị ghi «Vắng», hay «Khách đã huỷ» thì đơn vẫn chỉ ghi «Đang chạy»; chi tiết đó chỉ có ở bảng điều phối và chi tiết chuyến (`dieu-phoi-trang-thai.ts:56`–`:61`).
- Quyết định: ADR-0059 (phạm vi là «biển số xe trên chi tiết đơn»). Mức: **chắc**. Không phải hai số mâu thuẫn, mà là bản rút gọn hơn.

**A4. Trạng thái chuyến: máy chủ một nguồn, nhưng thẻ cuốc của người lái tự đổi nhãn.**
- Chuyến chưa chạy còn điều kiện thiếu: thẻ cuốc ghi «Bị giữ» thay cho «Đã lên kế hoạch» (`tien-do-man.ts:276`–`:278`). Bảng điều phối cũng có chú giải «Bị giữ» (`web/dieu-phoi.ts:355`). Cùng luật, do trình duyệt suy từ danh sách điều kiện máy chủ gửi. Mức: **chắc**; không mâu thuẫn.

**A5. Số chỗ còn lại: hai nơi tính, cùng phép trừ.**
- Máy chủ: `choTrong = số chỗ − tải` (`src/modules/van-chuyen/cuu-ho.ts:25`, `:49`). Trình duyệt: «Còn N chỗ» tự trừ từ cùng hai số (`web/chuyen.ts:269`). Hôm nay khớp; là hai chỗ viết cùng một phép. Mức: **chắc**. Chưa kiểm `tải` có tính người đi kèm không (**chưa kiểm**).

**A6. Chữ tự do của nơi đón bị che dãy số dài ở chuyến.**
- Điểm dừng không thuộc danh mục hiện qua `maskLongDigits` (che dãy từ 8 chữ số, `text-guards.ts:38`–`:48`); ở đơn, người có quyền xem liên hệ thấy chữ gốc. Người lái trong ngày chạy vẫn nhận số liên hệ qua dòng «Liên hệ» riêng. Quyết định: ADR-0030 S23-2, ADR-0047. Mức: **chắc**.

### (B) Một sự thật nhiều tên, hoặc một tên hai nghĩa

**B1. «Cuốc» và «chuyến» là một thứ, đổi tên giữa hai màn liền nhau.**
- Danh sách: «Cuốc của tôi» (`public/cuoc.html:3`, `muc-giao-dien.ts:231`), «Cuốc xe» (`public/tai-xe.html:15`), «Không có cuốc nào.» (`web/cuoc.ts:82`), «Tài khoản này không có cuốc xe.» (`web/cuoc.ts:33`).
- Bấm vào một dòng: trang tên «Chuyến của tôi» (`public/cuoc-chuyen.html:3`), nút «Mở chuyến đang chạy» (`web/cuoc.ts:79`), «Từ chối chuyến» (`web/cuoc-chuyen.ts:889`), tin báo «Bạn được xếp lái chuyến …» (`src/shared/tin-chuyen.ts`, nhánh `xep_lai`).
- Bảng từ ngữ có khái niệm «Chuyến xe» (`src/shared/bang-tham-chieu-khai-niem.ts:1269`, còn ở trạng thái chờ chủ chọn) nhưng **không có khái niệm «Cuốc»**. Lệnh: `grep -n -i 'ten: "[^"]*cuốc' src/shared/bang-tham-chieu-khai-niem.ts` → không dòng nào; chữ «cuốc» chỉ xuất hiện 1 lần trong tệp, trong lời giải nghĩa nhãn vàng (`:1493`).
- Mức: **chắc**.

**B2. Trạng thái «chưa chạy» có ba tên.**
- «Đã lên kế hoạch» (`dieu-phoi-kieu.ts:121`; hiện ở chi tiết chuyến, cuốc, xe trên đơn).
- «Lên kế hoạch» (chú giải bảng điều phối `web/dieu-phoi.ts:355`; bảng từ ngữ `bang-tham-chieu-khai-niem.ts:1270`).
- «Chưa chạy» (bảng chọn xe nhận `src/shared/xe-dang-chay-man.ts:134`; bảng kê `src/shared/tien-xe-hien-thi.ts:87`, `web/bang-ke-xe.ts:69`; dải «Chuyến về trạng thái chưa chạy» `web/chuyen.ts:532`; câu lỗi «Xe chưa chạy — …» `dieu-phoi-route.ts:77`, `:89`).
- Tương tự trạng thái cuối: «Đã kết thúc» (`dieu-phoi-kieu.ts:123`) / «Xong» (chú giải `web/dieu-phoi.ts:355`) / «Đã phát sinh (đã chạy xong)» (`web/bang-ke-xe.ts:69`). Mức: **chắc**.

**B3. «Tài xế đối tác» (tên vai, tên quyền) và «Tài xế nhà xe» (nhãn trên chuyến).**
- Vai/quyền: «Tài xế đối tác» (`permissions.ts:19`, `roles.ts:55`). Chi tiết chuyến ghi loại người lái là «Tài xế công ty» / «Tài xế nhà xe» (`web/chuyen.ts:267`).
- Cùng nhóm: «Nhà xe đối tác» (tên hồ sơ, `bang-tham-chieu-khai-niem.ts:1415`), «nhà xe <tên>» (`web/chuyen.ts:266`), «xe thuê» (bảng giá, bảng kê, `web/chuyen-sua.ts:153`), «xe công ty». Không thấy chữ «xe đối tác» trong chuỗi hiện ra (5 lần trong `web/` đều là chú thích mã — **chắc vừa**, đếm bằng `grep -rho 'xe đối tác' web/*.ts`).
- Mức: **chắc**.

**B4. «Cho xe chạy» là tên nút, «xuất bến» còn ở tên trang nội bộ và tên tệp.**
- Chữ hiện ra đã thống nhất «Cho xe chạy»: nút (`web/cuoc-chuyen.ts:969`, `web/chuyen.ts:443`), trang «Điều kiện cho xe chạy» (`public/dieu-kien-xuat-ben.html`), nhãn nhật ký (`src/shared/audit-actions.ts:399`), sự kiện «Xe chạy» (`dieu-phoi-kieu.ts:71`). Chữ «xuất bến» chỉ còn trong tên tệp, mã, chú thích. Lệnh: `grep -n -i 'xuất bến'` trên 14 tệp giao diện/chữ dùng chung, lọc chuỗi trong ngoặc → không còn chuỗi hiện ra. **Không lệch** (ghi để khỏi rà lại).

**B5. «Đặt gấp» (tên nút) và «Điều chỉnh khẩn cấp» (tên dấu trên thẻ).**
- `src/shared/dieu-phoi-man.ts:47`. Có quyết định: ADR-0107 mục 8. Mức: **chắc**; có chủ ý.

**B6. Tên mục menu khác tên trang.**
- Menu «Bảng kê chi phí xe» (`muc-giao-dien.ts:356`) — trang «Bảng kê chi phí xe thuê» (`public/bang-ke-xe.html:10`). Menu «Xe & giấy tờ» (`:259`) / «Xe» (`:359`) — trang «Xe». Trang sắp hết hạn: tiêu đề thanh «Sắp hết hạn», tiêu đề trang «Giấy tờ sắp hết hạn». Mức: **chắc**; bề mặt.

**B7. «Hạn chốt» đã thống nhất trên chữ hiện ra.** Chữ «mốc», «sát mốc», «dưới mốc 6 giờ» chỉ còn trong chú thích và tên mã (`dieu-phoi-man.ts:45`–`:46`, `dat-gap-hien-thi.ts:15`–`:17`). **Không lệch.**

### (C) Nhãn sai ngôi với người đọc

**C1. Người lái đọc câu viết cho người xếp xe.** Câu điều kiện còn thiếu lấy nguyên từ bảng lý do giữ rồi gắn đuôi «(văn phòng lo)» (`dieu-phoi-hien-thi.ts:40`–`:52`). Vài câu là lời sai khiến dành cho văn phòng hoặc nói về người lái ở ngôi thứ ba:
- «Nơi đón / trả đã đổi sau khi xếp — cập nhật điểm» (`ly-do-giu.ts:55`)
- «Khách trong xe không còn trong đơn — bấm Cập nhật khách theo đơn» (`ly-do-giu.ts:58`; người lái không có nút này)
- «Điểm trả đứng trước điểm đón — đổi thứ tự điểm rồi cho xe chạy» (`ly-do-giu.ts:63`)
- «Tài xế chưa có giấy phép lái xe còn dùng được», «Tài xế trùng giờ với chuyến khác», «Tài xế không thuộc chủ của xe này» (`ly-do-giu.ts:74`–`:78`) — người lái đang đọc về chính mình.
- Quyết định đứng sau: ruling H15 «(văn phòng lo)» (`web/cuoc-chuyen.ts:3`). Mức: **chắc**.

**C2. Đuôi «(văn phòng lo)» gắn cho cả lý do mà bảng ghi người xử lý là Quản trị hoặc Quản trị hệ thống** (giấy tờ: `ly-do-giu.ts:78`–`:81`, `aiXuLy: "QUAN_TRI"`). Hàm dựng câu cho người lái không đọc cột «ai xử lý» (`dieu-phoi-hien-thi.ts:50`–`:52`). Văn phòng thì thấy đúng «Ai xử lý: Quản trị». Mức: **chắc**; với người lái, «văn phòng» có thể đã đủ nghĩa — để chủ xét.

**C3. Câu đúng ngôi (ghi nhận, không lệch):** «Bạn được xếp lái …», «Bạn không còn lái …», «Bạn thấy tên khách và số liên hệ từ …» (`src/shared/tu-choi-man.ts:50`–`:51`), «Chuyến này không còn giao cho bạn.» (`:64`), «Giấy tờ của tôi», «Báo bận của tôi».

**C4. Chú thích mã còn ghi «trang của tài xế công ty» trong khi tài xế đối tác cũng dùng** (`web/cuoc.ts:1`, `:32`; `muc-giao-dien.ts:160`, `:248`; `start-page.ts:25`). Chỉ là chú thích, không hiện ra. Mức: **chắc**.

### (D) Màn nói điều máy chủ không bảo đảm

**D1. Trang đầu của người lái nói «hôm nay và ngày mai», màn cuốc hiện ba ngày.**
- «Xem cuốc của tôi — hôm nay và ngày mai» (`web/tai-xe.ts:24`). Màn cuốc gọi `den = hôm nay + 2` và vẽ ba nhóm «Hôm nay», «Ngày mai», «Ngày kia» (`web/cuoc.ts:47`; `tien-do-man.ts:294`–`:296`, ghi chú «góp ý T3»). Mức: **chắc**.

**D2. Màn xe và màn «Giấy tờ sắp hết hạn» không báo giấy BẮT BUỘC CÒN THIẾU, trong khi cổng cho xe chạy thì chặn.**
- Danh sách xe: «Không có giấy sắp hết hạn» khi không dòng giấy nào tới mốc (`web/xe.ts:62`; `src/shared/giay-to-hien-thi.ts:155`–`:161`); chi tiết xe: «Chưa có giấy tờ nào.» (`giay-to-hien-thi.ts:165`). Cả hai chỉ xét giấy ĐÃ NHẬP.
- Cổng cho xe chạy xét theo bảng «Điều kiện cho xe chạy»: thiếu loại bắt buộc, hoặc hết hạn **trước giờ chuyến kết thúc** → giữ (`dieu-phoi-route.ts:447`–`:449`, `:455`–`:461`; câu «Xe thiếu hoặc hết hạn giấy tờ bắt buộc» `ly-do-giu.ts:81`).
- Hai màn cũng dùng hai mốc so khác nhau: «sắp hết hạn» = hôm nay + số ngày nhắc (`van-chuyen/index.ts:1167`–`:1169`); cổng = giờ kết thúc dự kiến của chuyến.
- Lệnh: `grep -n 'thiếu\|Thiếu\|bắt buộc' web/xe-chi-tiet.ts web/xe.ts web/giay-to-sap-het-han.ts` → chỉ một dòng chú thích về «lý do bắt buộc» khi sửa sai. Chưa tìm thấy ADR nói màn xe phải (hay không phải) báo giấy thiếu. Mức: **chắc vừa**.

**D3. Tải phụ hỏng thì màn im lặng, trông như «không có».**
- Chi tiết đơn: tải «Xe đón» hỏng → bỏ qua, không khối, không câu báo (`web/order.ts:2162`, `.catch(() => null)`).
- Bảng điều phối: tải «nhắc gọi báo khách» và dải «Tài xế bận» hỏng → bỏ qua (`web/dieu-phoi.ts:88`–`:89`). Form chuyến: tuyến, tài xế bận (`web/chuyen-sua.ts:83`, `:85`).
- Mức: **chắc** về mã; tần suất ngoài đời **chưa kiểm**.

**D4. Điều đã kiểm và KHÔNG lệch:** «đã cho xe chạy», «đã tới», «đã đón», «đã trả» đều lấy từ sự kiện máy chủ ghi (`tai-xe-dto.ts:96`–`:97`; `dieu-phoi-dto.ts:180`, `:206`–`:207`); nút «Từ chối chuyến» chỉ theo cờ máy chủ (`tu-choi-man.ts:21`–`:23`, `web/cuoc-chuyen.ts:888`); đồng hồ «Đã chờ N phút» chỉ là chữ (`web/cuoc-chuyen.ts:310`–`:316`); nút kết thúc dùng chung một hàm với máy chủ (ghi chú C57, `web/cuoc-chuyen.ts:18`–`:19`).

### (E) Thiếu / thừa

**E1. Đối tác và HDV không biết xe nào đón khách của mình.** Khối «Xe đón» chỉ cho người xem được mọi chuyến VÀ mọi đơn (`xe-tren-don.ts:8`; `van-chuyen/index.ts:2626`). Đối tác lập đơn (lễ tân, lữ hành, taxi, cộng tác viên), HDV đang phụ trách đơn, Thực tập đều không có biển số, tên người lái, trạng thái xe.
- Quyết định: ADR-0059 điều 4 và ADR-0049 «Hướng dẫn viên, Đối tác không thấy» (`docs/adr/ADR-0059-bien-so-xe-tren-chi-tiet-don.md:6`, `:13`, `:45`). Mức: **chắc**. Có chủ ý; ghi ở đây vì chạm đúng nguyên tắc «đầy đủ, phù hợp với vai».

**E2. HDV được gắn làm «người đi kèm» trên chuyến không thấy chuyến, không nhận tin.** Người lái thấy tên HDV (TXCT thấy cả số), còn HDV không có màn nào nói xe, giờ, điểm hẹn. Đã ghi nợ: `docs/BACKLOG.md:167` (mã BL-CREW-TIN, lỗi HT-23, hẹn xử lý ở V5). Mức: **chắc**.

**E3. Người lái không xem trước được tên khách và số liên hệ vào tối hôm trước.** Khung mở từ 00:00 ngày chạy (`dieu-phoi-kiem.ts:599`–`:604`, `:626`–`:629`); chuyến 05:00 sáng thì đêm trước chỉ có nơi, giờ, số khách. Màn có nói rõ «Bạn thấy tên khách và số liên hệ từ …» (`tu-choi-man.ts:50`). Quyết định: ADR-0049 D3, ADR-0053 D7.2. Mức: **chắc**; có chủ ý.

**E4. Tài xế đối tác: máy chủ đã gửi tên và số liên hệ, trình duyệt giấu tới khi bấm «Cho xe chạy».** Trong khung, DTO có `hoTen`, `lienHe` cho cả hai loại người lái (`tai-xe-dto.ts:108`, `:114`); màn trước khi chạy chỉ vẽ cho TXCT (`tien-do-man.ts:328`–`:332`; `web/cuoc-chuyen.ts:866`). Tức «TXĐT chỉ thấy sau khi cho xe chạy» là luật ở trình duyệt, không phải ở máy chủ. Quyết định: đề xuất 25/10, chủ duyệt Q1 a (`web/cuoc-chuyen.ts:31`–`:33`). Mức: **chắc**.

**E5. Văn phòng không có số của người lái trên màn chuyến.** DTO người lái của chuyến chỉ có mã hồ sơ, tên, loại (`src/shared/contracts.ts:2267`); lệnh `grep -n 'tel:' web/chuyen.ts web/dieu-phoi.ts web/xe-dang-chay.ts` → không dòng nào. Trong khi cảnh báo A1 ghi «để văn phòng gọi tài xế». Chiều ngược lại thì có: người lái có nút «Gọi văn phòng» (`web/cuoc-chuyen.ts:893`). Mức: **chắc vừa** (chưa rà màn Danh bạ xem BH có tra được số ở đó không).

**E6. Người lái có thấy điều không thuộc việc mình không?** Đã kiểm, **không thấy thừa**: DTO dựng từng khoá, không tiền, không ghi chú đơn, không người lập/phụ trách, không số giấy, không lý do cho chạy thiếu giấy (`tai-xe-dto.ts:1`–`:9`, `:69`–`:70`); chuyến người khác → 404 (`van-chuyen/index.ts:1893`); thẻ đề nghị chuyển khách không tên khách (`web/cuoc-chuyen.ts:29`). Xe nhận trong bảng «nhờ xe khác» có tên người lái xe kia + mã chuyến + chỗ trống (`xe-dang-chay-man.ts:260`) — là thông tin của chuyến khác nhưng cần cho việc. Mức: **chắc**.

**E7. So Tài xế công ty với Tài xế đối tác.**

| Điểm khác | TXCT | TXĐT | Lý do ghi trong mã |
|---|---|---|---|
| Thấy tên khách, liên hệ | Từ 00:00 ngày chạy, ngay trước khi cho xe chạy | Ngày chạy và sau hạn từ chối; trên màn chỉ sau khi cho xe chạy | ADR-0053 D7.2 (`dieu-phoi-kiem.ts:606`–`:622`); đề xuất 25/10 (`tien-do-man.ts:321`–`:327`) |
| Mã đơn | Luôn | Chỉ trong khung | G-A4-7 (`tai-xe-dto.ts:84`) |
| Chi tiết điều kiện còn thiếu | Có chi tiết | Ngoài khung chỉ câu gốc | `tai-xe-dto.ts:30`–`:34` |
| «Từ chối chuyến», dải hạn từ chối | Không | Có | ADR-0053 D8 (`permissions.ts:451`–`:456`) |
| «Báo bận của tôi» | Không | Có | ADR-0053 D9 (`permissions.ts:457`–`:460`) |
| «Bổ sung tên» khách | Có | Không | Chủ 5/10 «chỉ tài xế công ty» (`permissions.ts:442`–`:445`) |
| Số của người đi kèm, tên dịch vụ | Có (ngày chạy) | Không | ADR-0139 (`tai-xe-dto.ts:5`–`:6`) |
| Gửi/xem «Ảnh bàn giao» | Có | Không | ADR-0232 Đ4 (`permissions.ts:169`–`:173`) |
| «Trả khách ở: <nơi>» dưới tên khách | Có | Không | Đề xuất 25/10 Q2 a (`tien-do-man.ts:334`–`:343`) |
| Quét vé (chỉ xem) | Có | Không | ADR-0175 §2.9 (`permissions.ts:66`, `:331`) |
| Tự chọn nút thanh dưới | Có | Không | `permissions.ts:380`–`:382` |
| Tin «điều chỉnh công nợ» | — | Ẩn mã đơn | `src/shared/thong-bao.ts:428` |
| Kèm quyền khác | Được (kiêm văn phòng) | Không, đứng một mình | ADR-0048 LC-1b (`roles.ts:367`–`:374`) |

Mọi dòng đều có lý do ghi cạnh mã. Điểm chung: xem và bấm tiến độ chuyến mình lái, chuyển khách giữa hai xe, giấy tờ của mình, góp ý, hỏi trợ lý (`permissions.ts:427`, `:441`, `:450`).

### (F) Kịp thời

**F1. Màn nào tự làm mới theo tin gì.**

| Màn | Tin chuyến | Tin đơn | Nối lại |
|---|---|---|---|
| Bảng điều phối | có `web/dieu-phoi.ts:886` | có `:889` | có `:887` |
| Chi tiết chuyến (văn phòng) | có `web/chuyen.ts:1478` (lọc theo mã chuyến) | **không** | có `:1483` |
| Xe đang chạy | có `web/xe-dang-chay.ts` cuối tệp | **không** | có |
| Cuốc của tôi | có `web/cuoc.ts:95` | **không** | có `:96` |
| Chuyến của người lái | có `web/cuoc-chuyen.ts:1090` | **không** | có `:1095` |
| Chi tiết đơn (khối «Xe đón») | **không** | có `web/order.ts:2195` | có `:2198` |

**F2. Đơn đổi mà không sinh sự kiện chuyến thì màn chuyến đang mở không tự đổi.** Đổi nơi đón không ghi gì lên chuyến (A1); đổi giờ đón thì «HẸN» được đọc lại từ đơn nhưng chỉ khi màn tải lại. Người lái có nhận tin vào hộp thông báo «Văn phòng vừa đổi giờ đón ở chuyến … — mở để xem» (`tin-chuyen.ts`, hàm `tinGioHenCho`), còn trang đang mở có tự vẽ lại hay không thì **chưa chắc** (chưa lần đường phát tin đơn tới tài khoản người lái). Đổi nơi đón: **không có tin nào cho người lái** cho tới khi văn phòng bấm cập nhật điểm («Văn phòng vừa đổi điểm đón ở …», `tin-chuyen.ts` nhánh `xe_chay_doi`, ADR-0112). Mức: **chắc vừa**.

**F3. Chi tiết đơn đang mở không tự đổi khi xe được xếp, xe chạy, xe đổi** (không nghe tin chuyến, F1). Mức: **chắc**.

**F4. Xếp, rút, dời khách trong hạn bình thường: người lái không nhận tin** — chỉ có tin khi lệnh có bỏ qua luật (`tin-chuyen.ts:9`–`:14`, `:26`–`:28`: «Không bỏ qua luật nào → không ai nhận»). Màn đang mở vẫn tự tải lại nhờ sự kiện chuyến (`web/cuoc.ts:95`). Quyết định: ADR-0104 Đ1 mục 6, lời chủ 8/10. Mức: **chắc**; có chủ ý.

**F5. Ai nhận tin chuyến.** Người lái đang có dòng lái lúc sự kiện; người có quyền xếp xe; người duyệt đề nghị leo thang. HDV, Đối tác, Thực tập, người lập đơn không có quyền xem chuyến: **không bao giờ** (`tin-chuyen.ts:155`; ADR-0052 Q1). Người lập / phụ trách đơn là văn phòng nhận tin «giờ hẹn đổi … — gọi báo khách» (`tinGioHenCho`).

**F6. Mất mạng trên màn người lái:** giữ dữ liệu cũ và hiện dải «Mất mạng — dữ liệu lúc HH:MM» (`web/cuoc-chuyen.ts:15`–`:16`, `:1081`–`:1084`). Trung thực về độ cũ. **Không lệch.**

### (G) Nút/lệnh hiện cho vai mà máy chủ từ chối, hoặc ngược lại

Đã đối chiếu 106 route của `src/modules/van-chuyen/index.ts` với ô quyền đầu tiên mỗi route hỏi (lệnh `awk` ghép `route(` với `can(staff, "…")`) và với điều kiện hiện nút ở trình duyệt.

| Lệnh | Trình duyệt hiện theo | Máy chủ hỏi | Kết luận |
|---|---|---|---|
| Xếp, rút, dời, huỷ chuyến, tạo/sửa chuyến | `trip.dispatch` (`web/chuyen.ts:64`, `web/dieu-phoi.ts:63`, `web/chuyen-sua.ts:56`) | `trip.dispatch` | Khớp |
| Cho xe chạy thay, đã tới, đã đón thay… | `trip.progress` (`web/chuyen.ts:69`) | `trip.progress` (`:2345`–`:2575`) | Khớp |
| Cho chạy dù thiếu giấy | `trip.override`, giấy cứng `trip.override.giay_to_cung` (`web/chuyen.ts:71`, `:74`) | cùng ô (`:2599`) | Khớp |
| Điều chỉnh khẩn cấp | `trip.urgent_adjust` (`web/chuyen.ts:67`) | cùng ô | Khớp |
| Duyệt/bác đề nghị chuyển khách | `trip.override` (`web/de-nghi.ts:27`) | cùng ô (`:1632`, `:1654`) | Khớp |
| Bổ sung tên, chuyển khách, từ chối, báo bận (người lái) | đúng ô của từng lệnh (`web/cuoc-chuyen.ts:1052`–`:1054`, `web/ban.ts:176`) | cùng ô | Khớp |
| Quản lý xe, giấy tờ, lịch bận | `vehicle.manage` (`web/xe.ts:97`, `web/xe-sua.ts:31`, `web/lich-xe-ban.ts:39`) | cùng ô | Khớp |
| Tiền xe | `transport.*` (`web/bang-gia-xe.ts:30`, `web/chi-phi-chuyen.ts:34`–`:35`) | cùng ô | Khớp |

Ba điểm nhỏ ngoài bảng:
- **G1.** Trang «Đề nghị chuyển khách»: mục menu chỉ cho QT, QTHT (`muc-giao-dien.ts:95`), nhưng đường đọc danh sách mở cho mọi người xem được chuyến (`van-chuyen/index.ts:1620`). BH, KT gõ thẳng địa chỉ sẽ thấy danh sách chỉ đọc. Mã có ghi chủ ý («Đường gọi chính hỏi trip.view (rộng hơn)», `:94`). Mức: **chắc**.
- **G2.** Trang «Chính sách điều phối» hiện trong menu cho Quản trị (chỉ để đặt hạn chốt); trang con «Điều kiện cho xe chạy» thì Quản trị vào sẽ gặp câu «Chỉ Quản trị hệ thống xem và đổi được điều kiện cho xe chạy.» (`web/dieu-kien-xuat-ben.ts:228`–`:229`). Nghĩa là Quản trị — người được ghi là «ai xử lý» của lý do thiếu giấy — không xem được bảng điều kiện đang áp. Mức: **chắc**; chưa tìm ADR nói rõ (ô `settings.ops`, ADR-0128 Q1 chỉ nới phần hạn chốt).
- **G3.** Quản trị hệ thống có ô chuyển khách «mọi chuyến» nhưng máy chủ vẫn trả 404 nếu không phải người đang lái (`permissions.ts:446`–`:450`; `van-chuyen/index.ts:1911`). Trình duyệt hỏi đúng ô đó (`web/cuoc-chuyen.ts:1053`) nhưng màn chỉ mở được khi có chuyến mình lái, nên không lộ nút thừa. Mức: **chắc vừa**.

---

## 4. (H) Câu hỏi «gom mọi vai bên ngoài thành một nhóm Đối tác» — chỉ liệt kê sự thật

### H1. Hiện mã đang gom và đang tách ở đâu

**Đã có sẵn một nhóm chung, tên là «Bên ngoài»:**
- Sáu vai nghề thuộc nhóm `EXTERNAL`: Công ty lữ hành, Hướng dẫn viên độc lập, Lễ tân khách sạn, Tài xế taxi (giới thiệu khách), Cộng tác viên, Tài xế đối tác (`src/shared/roles.ts:48`–`:55`). Nhãn nhóm: «Nội bộ» / «Bên ngoài» (`roles.ts:70`), hiện ở ô chọn vai (`web/role-picker.ts:71`).
- Một hằng «quyền bên ngoài» gồm đúng hai mã `PARTNER`, `DRIVER_PARTNER` (`permissions.ts:38`–`:40`). Dùng chung cho: luật «tài khoản bên ngoài chỉ giữ quyền bên ngoài» (`roles.ts:219`–`:228`, `:320`–`:321`; trigger `migrations/0037_tai_xe_doi_tac.sql:10`–`:15`), nghĩa «Toàn công ty» của thông báo (`src/shared/thong-bao.ts:201`–`:204`), «tài khoản nội bộ» của bảo mật hai lớp (`src/modules/auth/mfa-rules.ts:8`–`:9`), luật hồ sơ nội bộ (`src/modules/staff/rules.ts:95`–`:98`), nhóm hỗ trợ của Góp ý (`src/modules/feedback/quyen.ts:23`, `:39`), cảnh báo «Nhiều máy» (`src/shared/chinh-sach-dang-nhap.ts:15`–`:18`), các câu kiểm dữ liệu (`scripts/audit-checks.mjs:330`–`:347`, `:2316`, `:2748`, `:3133`–`:3143`).

**Những chỗ mã TÁCH `DRIVER_PARTNER` khỏi `PARTNER`:**

| Loại | Chỗ | Nội dung |
|---|---|---|
| Tên hiện ra | `permissions.ts:13`, `:19` | «Đối tác» và «Tài xế đối tác» là hai nhãn quyền |
| Vai nghề | `roles.ts:53`–`:55` | Tài xế đối tác sinh `DRIVER_PARTNER`, «KHÔNG phải bên đặt», không sinh `PARTNER` |
| Luật đứng một mình | `roles.ts:194`–`:198`, `:315`–`:318`, `:367`–`:374`; trigger `migrations/0037…:16`–`:23` | Không đi cùng vai bên ngoài khác, không giữ thêm quyền nào; câu «một người chọn một: đối tác đặt đơn hoặc tài xế đối tác» |
| Cổng route | `permissions.ts:608` | Cổng «đơn» có `PARTNER`, không có `DRIVER_PARTNER` |
| Ô quyền (cột) | `permissions.ts:112`–`:161`, `:252`, `:285`, `:334` | `PARTNER` có ít nhất 15 ô về đơn, tiền đơn, liên hệ, gửi đơn, nộp tiền, hạn mức của mình, gửi vé, cộng ô tự chọn nút thanh dưới (`:382`); `DRIVER_PARTNER` không có ô nào trong số đó. (Đếm trên các hàng viết bằng `row(`; hàng viết kiểu khác chưa đếm.) |
| Ô quyền (cột) | `permissions.ts:427`, `:441`, `:450`, `:456`, `:460`, `:354` | `DRIVER_PARTNER` có 6 ô về chuyến, báo bận, giấy tờ của mình; `PARTNER` không có ô nào trong số đó |
| Hàm «có quyền Đối tác» | `permissions.ts:642` (`holdsPartner`), dùng ở khoảng 80 tệp | Chỉ xét mã `PARTNER`: luật giá danh mục, không giảm giá, không nhập tay, DTO thương mại hẹp, ẩn tên người làm trong thông báo, ẩn mục «Giấy tờ của tôi» (`giay-to-hien-thi.ts:16`), không nhận đơn chờ… |
| Trang đầu, menu | `start-page.ts:56`–`:70`; `muc-giao-dien.ts:159`–`:163`, `:316`–`:317` | Đối tác về «Đơn hàng»; tài xế đối tác về «Cuốc của tôi», có «Báo bận» |
| Hồ sơ không tài khoản | `roles.ts:58`–`:65` | Năm vai sinh `PARTNER` gắn được ở Danh bạ; Tài xế đối tác thì không |
| Đăng ký công khai | `src/shared/dang-ky-vai.ts:52`–`:53` | «Chưa mở được cho Tài xế đối tác: biểu mẫu chưa có ô bằng lái và hạng…» |
| Tin báo | `tin-chuyen.ts:155`; `thong-bao.ts:428` | Tin chuyến đi theo dòng lái; tin điều chỉnh công nợ ẩn mã đơn với tài xế đối tác |
| Hướng dẫn | `src/shared/huong-dan-tai-xe.ts:8` | Bài hướng dẫn tài xế dùng chung cho hai loại tài xế, tách khỏi bài của đối tác |
| Hoa hồng | ghi chú trong bộ nhớ dự án (chủ 3/11): chỉ «Tài xế taxi (giới thiệu khách)» hưởng hoa hồng, Tài xế đối tác không — **chưa kiểm** trong mã ở lượt rà này |

### H2. Nếu chỉ gom về TÊN NHÓM hiển thị — những chỗ mang chữ

- Nhãn nhóm vai «Bên ngoài» (`roles.ts:70`; hiện ở `web/role-picker.ts:71`).
- Câu luật có chữ «bên ngoài»: `roles.ts:314`, `:318`, `:321` («Tài khoản bên ngoài chỉ giữ quyền bên ngoài (Đối tác hoặc Tài xế đối tác)…»); trigger `migrations/0037…:15` (câu lỗi của cơ sở dữ liệu — tệp đã áp, không sửa được, chỉ thêm tệp mới).
- Nhãn quyền «Đối tác» (`permissions.ts:13`) — **đang là tên của MỘT mã quyền**, đồng thời sẽ thành tên nhóm: một tên hai nghĩa nếu không đổi một trong hai. Nhãn này đi tới ô tick quyền, lọc tài khoản, «Xem như vai trò khác», gửi thông báo theo nhóm, chọn vai xem hướng dẫn (các tệp dùng `PERMISSION_LABEL` / `MA_VAI`: `web/staff.ts`, `web/gui-thong-bao.ts`, `web/huong-dan.ts`, `web/account.ts`, `web/home.ts`, `web/shell.ts`, `web/role-picker.ts`, `web/quyen-xoa-vai-tro.ts`, `web/bang-dieu-khien-truong.ts`, `src/shared/xem-nhu-vai*.ts`, `src/shared/loc-tai-khoan.ts`, `src/shared/ui-truong.ts`, `src/shared/huong-dan-bai.ts`, `src/modules/thongbao/index.ts`).
- Câu cảnh báo đăng nhập: «Quyền Đối tác gồm cả lữ hành, HDV độc lập, lễ tân, taxi, cộng tác viên — không chọn riêng được từng loại.» (`chinh-sach-dang-nhap.ts:17`).
- Bảng từ ngữ: mục «Tài xế» `bang-tham-chieu-khai-niem.ts:132`–`:134`, «Tài xế đối tác» `:141`–`:145`, «Nhà xe đối tác» `:1415`–`:1416`; bài hướng dẫn Nhân sự liệt kê nhóm «Nội bộ» (`src/shared/huong-dan-nhan-su.ts:26`).
- Nhãn «Tài xế nhà xe» trên chuyến (`web/chuyen.ts:267`, xem B3).
- Bài kiểm chữ nút và bảng từ ngữ sẽ đỏ nếu chữ lệch bảng (`CLAUDE.md` §7, ADR-0167) — **chưa chạy**.

### H3. Nếu gom cả QUYỀN (một mã cho mọi người bên ngoài) — những luật bị chạm

- ADR-0048: «Không dùng lại `PARTNER`: `PARTNER` là bên đặt, lập đơn và xem tiền đơn của mình» (`docs/adr/ADR-0048-nha-xe-doi-tac-va-tai-xe-doi-tac.md:103`); LC-1b «tài khoản giữ `DRIVER_PARTNER` không giữ quyền nào khác» (`:121`); câu sửa ADR-0018 điều 9 «mọi thực thể bên ngoài là bên đặt, **trừ Tài xế đối tác**» (`:148`).
- Hai trigger cơ sở dữ liệu của `migrations/0037_tai_xe_doi_tac.sql` (LC-1, LC-1b) và các câu kiểm dữ liệu ở `scripts/audit-checks.mjs` nêu trên.
- Cổng «đơn» (`permissions.ts:608`): người lái sẽ vào được màn đơn, lập đơn (`order.create` của `PARTNER` là «mọi», `:116`).
- Mọi nơi dùng `holdsPartner` sẽ áp cho người lái: luật giá, mục «Giấy tờ của tôi» bị ẩn (`giay-to-hien-thi.ts:16`), hoa hồng/công nợ đối tác, phần «bên đặt» của đơn.
- Chiều ngược lại: lễ tân, lữ hành… sẽ mang ô chuyến `trip.view`, `trip.progress`, `trip.refuse` (vô hại khi không có dòng lái, nhưng `coCuocCuaToi` đọc ô để hiện tab «Cuốc của tôi» cho họ — `start-page.ts:38`), và `unavailability.self` («Báo bận»).
- Khung xem khách của tài xế đối tác dựa vào ô `trip.refuse` (`van-chuyen/index.ts:195`; ghi chú «đóng ô này thì khung RỘNG ra», `permissions.ts:453`–`:454`).
- Bài ghim «cả hàng» của cột tài xế đối tác (`permissions.ts:102`–`:103`, bài ở `src/shared/permissions.test.ts`) và bài đối chiếu trigger (`src/migrations-tai-xe-doi-tac.test.ts`) — **chưa chạy**.
- Trang đầu (`start-page.ts:56`–`:61`): người vừa có cổng đơn vừa có cuốc sẽ về «Đơn hàng» trước.

---

## 5. Bảng cuối: mỗi sự thật của vận chuyển — nguồn duy nhất — các tên đang dùng — vai nào thấy

| Sự thật | Nguồn duy nhất | Các tên đang dùng trên màn | Vai thấy |
|---|---|---|---|
| Chuyến (mã, ngày, giờ, xe, người lái) | Bảng chuyến của module vận chuyển; đọc qua `…/lich`, `…/chuyen/:id`, `…/cuoc-cua-toi*` | «Chuyến», «Chuyến xe», «Cuốc», «Cuốc xe», «Chuyến của tôi» | BH, KT, QT, QTHT (mọi chuyến); TXCT, TXĐT (chuyến mình lái, bản rút gọn) |
| Trạng thái chuyến | Cột trạng thái của chuyến + sự kiện; nhãn `dieu-phoi-kieu.ts:120` | «Đã lên kế hoạch» / «Lên kế hoạch» / «Chưa chạy» / «Bị giữ»; «Đang chạy»; «Đã kết thúc» / «Xong» / «Đã phát sinh»; «Kết thúc gián đoạn»; «Đã huỷ» | Như trên; thêm dòng «Xe đón» trên đơn cho BH, KT, QT, QTHT |
| Trạng thái lượt đưa đón | Hình chiếu tính lúc đọc `dieu-phoi-trang-thai.ts` | «Chưa xếp», «Đã xếp», «Chờ đón», «Đã đón», «Đã trả», «Xong», «Giữ…», «Đã bỏ» | BH, KT, QT, QTHT |
| Nơi đón (của đơn) | Lượt đưa đón của đơn | «Nơi đón», «Chưa có nơi đón» | Người xem được liên hệ của đơn |
| Nơi của điểm dừng (của chuyến) | Bản chép trên điểm dừng; so với đơn bằng khoá nơi | tên nơi; «ĐÓN», «TRẢ», «Điểm đón», «Điểm dừng», «Điểm kế tiếp» | Văn phòng, người lái |
| Giờ hẹn đón | Lượt đưa đón của đơn (đọc lúc xem) | «HẸN hh:mm», «giờ hẹn», «giờ đón» | Văn phòng, người lái |
| Giờ xe tới | Điểm dừng của chuyến | «XE TỚI hh:mm» | Văn phòng, người lái |
| Số khách | Đơn: số của đơn. Chuyến: số suất khách mở | «N khách», «Tải x/y», «Còn N chỗ», «N người» (số chỗ của xe ở màn Xe) | Văn phòng, người lái |
| Tên, năm sinh khách | Danh sách hành khách của đơn | tên khách, «Khách N», «Suất của khách», «Thiếu tên» | Văn phòng luôn; người lái trong khung |
| Liên hệ của đơn | Đơn | «Liên hệ: <tên>» + số | Người lái trong khung; văn phòng xem ở đơn |
| Người đi kèm | Suất «tổ lái» của chuyến | «Người đi kèm» | Văn phòng; người lái (tên); TXCT thêm số |
| Điều kiện cho xe chạy | Bảng điều kiện + một hàm kiểm | «Điều kiện cho xe chạy», «Đủ điều kiện cho xe chạy», «Bị giữ», «(văn phòng lo)», «Ai xử lý» | Bảng: QTHT. Kết quả: văn phòng, người lái |
| Cho chạy dù thiếu giấy | Dòng cho phép của chuyến | «Cho chạy dù thiếu giấy tờ», nhãn vàng theo tên loại giấy | Bấm: QT, QTHT. Nhãn: văn phòng, người lái |
| Hạn chốt, cảnh báo sắp tới hạn | Chính sách điều phối (có ngày hiệu lực) | «Hạn chốt trước giờ đón», «Quá hạn chốt», «Sắp tới hạn chốt», «Đặt gấp» / «Điều chỉnh khẩn cấp» | Đặt: QT, QTHT. Nhãn: văn phòng |
| Xe (biển số, số chỗ, chủ xe) | Bảng xe | «Xe», «Chủ xe», «Nhà xe: …», «xe công ty», «xe thuê» | Quản lý: QT, QTHT. Tóm tắt: BH, KT qua lịch; người lái thấy biển số, số chỗ |
| Giấy tờ xe, hạn | Dòng giấy tờ hiện hành của xe | «Giấy tờ sắp hết hạn», «Còn N ngày», «Đã hết hạn N ngày», «Không có giấy sắp hết hạn» | QT, QTHT |
| Giấy tờ của người lái | Hồ sơ người (module hồ sơ) | «Giấy tờ của tôi»; trong lý do giữ: «Giấy phép lái xe…» | Chính người đó (số che); QT, QTHT qua danh sách sắp hết hạn (không số) |
| Tiền xe thuê | Bảng giá theo nhà xe + dòng chi phí chuyến | «Bảng giá thuê xe», «Bảng kê chi phí xe thuê» / «Bảng kê chi phí xe», «Giá & chi phí» | KT, QT, QTHT |
| Lý do điều phối | Danh mục lý do | «Lý do điều phối», nhãn lý do từng nhóm | Sửa: QT, QTHT. Chọn: người bấm lệnh |
| Lịch xe bận | Khung bận của xe | «Lịch xe bận» | QT, QTHT |
| Tài xế bận | Khung bận tự báo | «Báo bận của tôi», «Báo bận», «Tài xế bận» | Ghi: TXĐT. Xem: BH, QT, QTHT |
| Xe đón của đơn | Suất của chuyến nối tới lượt của đơn | «Xe đón», «Chưa xếp xe» | BH, KT, QT, QTHT. Không: ĐT, HDV, Thực tập |

---

## 6. Điều chưa kiểm ở lượt này

- Không chạy bài kiểm, không mở màn thật; mọi kết luận từ đọc mã.
- Chưa đọc hết `web/dieu-phoi.ts`, `web/chuyen.ts`, `web/chuyen-sua.ts`, `web/bang-gia-xe.ts`, `web/lich-xe-ban.ts` từng dòng — chỉ đọc chỗ hỏi quyền, chỗ gọi máy chủ và chữ chính.
- Chưa lần đường phát tin đơn (tin tức thời) tới tài khoản người lái (F2).
- Chưa kiểm `tải` của chuyến có tính người đi kèm không (A5).
- Chưa rà module `dispatch` (người phụ trách đơn) vì không thuộc xe/chuyến; chỉ ghi nhận `orders` không gọi `van-chuyen`.
- Chưa kiểm phần hoa hồng liên quan «tài xế taxi» và «tài xế đối tác» (H1, dòng cuối).
- Chưa rà màn Danh bạ xem văn phòng tra số người lái ở đâu (E5).
