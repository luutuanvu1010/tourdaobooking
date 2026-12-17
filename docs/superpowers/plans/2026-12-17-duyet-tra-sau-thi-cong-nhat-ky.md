# Nhật ký thi công ADR-0273 («Duyệt trả sau» cho từng đơn) và ADR-0272 Đ2 (tiền bên đặt đang cầm) — 17/12/2026

Hồ sơ có ngày. Căn cứ: `docs/adr/ADR-0273-duyet-tra-sau-tung-don.md`, `docs/adr/ADR-0272-giu-ve-theo-nghia-vu-thanh-toan.md` (cả hai accepted 17/12, chủ gõ «Duyệt ADR-0273 (Đ1, Đ2). Duyệt ADR-0272 (Đ2).»), kế hoạch `2026-12-17-duyet-tra-sau-ke-hoach.md`. Vai phiên: soạn quyết định rồi THI CÔNG; không tự nghiệm thu (N8) — một người kiểm độc lập chỉ đọc soát trên lần lưu cuối.

## Đã làm
- **Dữ liệu:** migration `0239_duyet_tra_sau_tung_don.sql` — bảng chính sách `bil_credit_approval_policy` (billing), bảng dòng duyệt `ord_credit_approval` (orders), dựng lại trigger `orders_payment_term_locked` với một ngoại lệ, view `v_ord_don_tra_sau` thêm cột `credit_approved`. Số 0239 kiểm trên mọi nhánh và mọi bản làm việc riêng (lớn nhất 0238).
- **Quyền:** ba ô `credit.order.approve`, `credit.approval_policy.write`, `credit.approval_policy.view`; Bán hàng phụ trách được cộng ở ô duyệt (danh sách trắng ADR-0142).
- **Máy chủ:** cổng `kiemDuyetTraSau` và hai route chính sách ở billing; lệnh `POST /api/tra-sau/don/:id/duyet`, cờ nút và khối «theo duyệt» ở orders; ba hàm tiêm (`kiemDuyetTraSau`, `duyetTraSauBat`, `donDuVe`); nhánh sửa tăng «theo duyệt»; `tienDonVe` trừ tiền bên đặt đang cầm (ADR-0272 Đ2).
- **Giao diện:** nút và bảng nhập lý do ở trang đơn (`web/duyet-tra-sau.ts`); khối «Duyệt trả sau cho từng đơn» ở màn «Cấp độ đại lý» (`web/o-tra-sau.ts`). Bảng từ: việc «Duyệt trả sau», khái niệm «Trả sau theo duyệt».
- **Kiểm dữ liệu:** `R-CRD-6` bỏ qua đơn có dòng duyệt (luật cũ sẽ đỏ trên bản chạy thật ngay lần duyệt đầu); `R-CRD-8` mới bắt dòng duyệt mồ côi.
- **Việc kéo theo:** sổ dữ liệu, tờ khai Kernel 18 (dòng 4, 9, 10, 12), `docs/SYSTEM-DESIGN.md` mục 6 (z) và ba dòng API, `docs/SO-HANG-RAO.md` (bốn dòng), ảnh chụp route (683 → 686), danh sách cột tiền (55 → 60), Phụ lục xoá đơn thử (65 → 66 bảng, tệp sinh lại với đúng trần đang ghi), nhật ký thay đổi mục 3.106 (số tạm).

## Bài kiểm (trong `npm test`)
- `src/duyet-tra-sau-csdl.test.ts` — lưới cơ sở dữ liệu (bài kiểm 13, phần ràng buộc của 14).
- `src/shared/duyet-tra-sau.test.ts` — luật thuần hai mức trần, thứ tự từ chối.
- `src/duyet-tra-sau.test.ts` — bài kiểm 1–12, 14 của ADR-0273 qua ứng dụng thật trên SQLite tạm, cộng bài chạy mọi luật `R-CRD` sau khi duyệt, thêm khách, huỷ.
- `src/duyet-tra-sau-duong-ghi.test.ts` — bài kiểm 15 (bài quét).
- `src/ve-tien-ben-dat-cam.test.ts` — năm ca của ADR-0272 Đ2, cộng ca đơn có hoa hồng.

## Điều AI tự áp khi quyết định để mở (chủ bác được)
1. **Sửa tăng ở đơn theo duyệt cũng bị chặn khi bên đặt chờ hậu kiểm hoặc có đơn Trả sau quá hạn** (chỉ siết, như hai loại Trả sau đang có). ADR-0273 Đ1 mục 7 chỉ nêu hai mức trần và công tắc.
2. **Đơn đã «Khách đã trả đủ» trả mã chung `order_delivered`** (không phải mã riêng `don_da_giao`), đứng trước bước đọc lý do — theo luật NT-F7 «mọi route ghi của orders bị khoá sau Khách đã trả đủ bằng cùng một mã».
3. **Đơn nháp:** người lập bấm duyệt nhận 409 `don_con_nhap`; người khác nhận 404 (nháp riêng tư — ADR-0135).
4. **Câu hiện cho người dùng nói «cài đặt duyệt trả sau»**, không nói «chính sách»: bài canh chữ cấm «chính sách» ở nhãn nhật ký của bộ tệp hoa hồng (ở màn này chữ đó từng mang nghĩa «cấp»).
5. **ADR-0272 Đ2, hai chỗ ADR không nêu:** (a) đơn đại lý mở vé khi khách đã trả đủ theo sổ và «Công nợ còn lại» theo giá đại lý ≤ 0 — bên đặt nộp đúng giá đại lý, phần còn giữ là hoa hồng (ADR-0272 ghi «Giữ ADR-0182 Đ2 mục 12»; không làm vậy thì đơn có hoa hồng khoá vé mãi); (b) khoản mà người cầm tiền là chính người lập không trừ dù ghi vai bên đặt — tài khoản từng là Đối tác, nay là nhân viên (bài kiểm cũ của ADR-0170 giữ nguyên, không sửa).
6. **Hai hành động nhật ký mới xếp vào nhóm «ẩn» ở lịch sử đơn** (nội bộ lẫn phía đối tác): hai danh sách «cho phép» là danh sách chủ duyệt; trang đơn đã hiện người duyệt, lý do cho văn phòng.
7. **Cột `ord_credit_approval.created_by` theo khuôn `TEXT NULL`** (ADR-0003) kèm trigger `ord_credit_approval_actor` buộc có người duyệt.
8. **Sau lượt kiểm độc lập (chỉ siết):** lý do duyệt không nhận số điện thoại, email, mã vé (cùng hàm với lý do Xoá của Thùng rác); tên người duyệt và lý do chỉ gửi cho người có ô duyệt (Hướng dẫn viên, Thực tập không nhận); người duyệt có hồ sơ là bên đặt, hoặc đang gắn với tổ chức là bên đặt, bị chặn 403 (khuôn «không tự cấp hạn mức cho mình» của ADR-0172); lỗi đọc ở cổng tiền trả 503 thay vì 500.

## Hàng rào đã nới (chủ cần biết)
- **Trần dung lượng gói trang Đơn hàng 129.715 → 129.819 byte (+104):** ba ô quyền mới vào bản đồ quyền dùng chung (đã viết gọn bằng hằng chung; trước khi viết gọn là +178). ADR-0273 mục Trang ghép (4) nêu việc này; chủ duyệt riêng 17/12 (xem «Lời chủ» ở mục «Chưa làm / nợ»).
- **Danh sách trắng Bán hàng phụ trách thêm `credit.order.approve`:** đúng ADR-0273 Đ1 mục 1 («đơn mình lập hoặc đang phụ trách»).

## Đã quan sát chặn thật (P16)
Ghi ở `docs/SO-HANG-RAO.md`: lưới cơ sở dữ liệu (đỏ khi chưa có 0239); ba phép đột biến trên cổng máy chủ (bỏ chặn quyền Đối tác, bỏ chặn thiếu vé, bỏ câu gác phiên bản — mỗi phép đỏ đúng một bài; phép thứ ba lộ ra bài «hai lệnh cùng lúc» bản đầu không thử câu gác, đã viết lại); bài quét (thêm câu ghi lạ → đỏ); `R-CRD-6` trả về như cũ → bài nối hai đầu đỏ; ADR-0272 đỏ trước khi sửa mã.

## Chưa làm / nợ
- **Quản lý bán hàng có ô xem chính sách nhưng chưa có màn:** màn «Cấp độ đại lý» chỉ mở cho Kế toán, Quản trị, Toàn quyền. Quản lý bán hàng thấy mức trần qua câu từ chối lúc bấm duyệt.
- **Chưa có danh sách «các lần duyệt», chưa có bước soát lại lần tự duyệt** (ADR-0273 đã ghi «không làm lần này»).
- **Bảng giây `scripts/thoi-gian-test.json` sát ngưỡng 90 %:** thêm bốn bài mới bằng số đo ở máy; cần chép lại số đo của lượt kiểm GitHub gần nhất.
- **Kịch bản Chrome:** `docs/evidence/2026-12-17-duyet-tra-sau/kich-ban/duyet-tra-sau-smoke.mjs` — 6/6 bước ở 390 và 1280 (17/12). Lượt đầu bắt được dòng «Trả sau theo duyệt» tràn ngang ở khổ 390 (kiểu giá trị không xuống dòng) và ô đánh dấu bật / tắt lệch hàng với nhãn; đã sửa, chạy lại đạt. Ảnh ở `docs/evidence/2026-12-17-duyet-tra-sau/anh/` (chỉ nằm trên máy).
- **Người chấm giao diện, người kiểm độc lập:** kết quả ghi ở mục cuối tệp này.
- **Lời chủ 17/12/2026 (gõ trong phiên thi công, sau khi đọc báo cáo của người kiểm độc lập), nguyên văn:** «Đồng ý nới trần gói trang Đơn hàng thêm 104 byte. Đồng ý hai luật mở vé ở đơn nhân viên lập.» Tức là chủ duyệt: (a) nới trần gói trang Đơn hàng 129.715 → 129.819 byte; (b) hai luật ở điều 5 mục «Điều AI tự áp» — 5(a) đơn đại lý do nhân viên lập mở vé khi khách đã trả đủ theo sổ và «Công nợ còn lại» theo giá đại lý ≤ 0; 5(b) khoản mà người cầm tiền là chính người lập không trừ. Các điều tự áp còn lại (1–4, 6–8) chủ chưa nói riêng; đều chỉ siết hoặc là chuyện bề mặt.
- **Người kiểm nêu, chưa làm:** gộp hồ sơ có đơn theo duyệt còn nợ không xét lại trần mỗi đối tác của hồ sơ nhận; ca khách lẻ ở ADR-0272 nhận câu «Đang chờ đối tác nộp tiền…» (chữ chưa hợp với khách lẻ); bài kiểm 5 của ADR-0272 mới kiểm số «đã thu» của đơn, chưa kiểm phiếu công nợ và Sổ công nợ bằng bài riêng (mã của hai nơi đó không đổi).
- Sổ bàn giao `docs/HANDOFF-N1.md` cho bản 3.105 và bản này: ghi sau khi triển khai.

## Phát hành (chủ tự chạy)
Có thay đổi dữ liệu 0239. Sau `npm run day-len`, chạy `npm run trien-khai`. Lệnh `day-len` sẽ hỏi lý do vì tệp luật kiểm dữ liệu `scripts/audit-checks.mjs` có sửa (R-CRD-6, R-CRD-8). Sau khi lên, chưa ai duyệt được cho tới khi Toàn quyền đặt mức trần ở màn «Cấp độ đại lý».

## Kết quả kiểm (17/12/2026)
- **Bộ kiểm đầy đủ `npm test` trên lần lưu `4b8484368`:** 12.484 bài, 0 đỏ, mã thoát 0 (hai lượt trước đó đỏ 27 rồi 3 bài, đều là danh sách của bài canh chưa khai; đã khai). `npm run typecheck`: 0 lỗi.
- **Người kiểm độc lập (chỉ đọc, trên `4b8484368`):** «đạt có điều kiện», không điểm Cao. Ba điểm Trung: (1) lý do duyệt chưa lọc số điện thoại, email — ĐÃ SỬA; (2) nới trần gói trang Đơn hàng chưa có câu riêng của chủ — CHỦ ĐÃ DUYỆT 17/12; (3) hai luật mở vé ở đơn nhân viên lập là luật tiền ngoài chữ ADR-0272 — CHỦ ĐÃ DUYỆT 17/12; kèm gợi ý chặn tự duyệt cho hồ sơ mình — ĐÃ SỬA. Điểm Thấp: thêm bài mức ứng dụng cho trần mỗi đối tác khi sửa tăng — ĐÃ THÊM; lỗi đọc trả 500 — ĐÃ SỬA thành 503; các điểm còn lại ghi ở «Chưa làm / nợ». Người kiểm đã tự làm năm phép sửa cố ý, mỗi phép có bài bắt.
- **Người chấm giao diện (chỉ đọc):** không điểm Nặng; tự chạy lại kịch bản Chrome 6/6. Điểm Nhỏ đã sửa: câu «Ghi lý do» còn hiện sau khi đã gõ; chỗ bấm để đặt mức trần khó nhận ra (thêm câu chỉ dẫn). Điểm Nhỏ để lại: nút «Lưu» của bảng cài đặt ngắn hơn nút của bảng duyệt (cùng dáng với bảng số gợi ý sẵn có ở màn này); ô số chưa có dấu chấm ngăn nghìn (như các ô số sẵn có); cột giá trị của khối «Thanh toán» không thẳng hàng với hai dòng cũ.
- **Sau các sửa trên (lần lưu `feb03a1a8`):** 28 tệp bài liên quan 437/437; kịch bản Chrome 6/6; e2e bốn kịch bản liên quan (`tra-sau`, `tra-sau-dich-vu`, `ve-dien-tu`, `cong-no-dai-ly`) 7/7 xanh trong 97 giây. CHƯA chạy lại trọn `npm test` sau các sửa này, chưa chạy e2e đủ bộ và đo khung toàn bộ — để lượt kiểm trên GitHub lúc nhập.

## Gộp bản chính 17/12 (sau khi lệnh nhập đầu dừng «không tiến thẳng được»)

- **Chuyện gì:** 15:12 phiên «Khách thanh toán trước» nhập ADR-0274 (mục nhật ký 3.106) vào bản chính, sau lượt kiểm bản chính của phiên này (15:03) và trước khi chủ chạy lệnh nhập. Lệnh nhập của nhánh này dừng đúng luật, không ghi gì.
- **Đã làm:** gộp bản chính vào nhánh (lần lưu `5073baef3`). Năm tệp va nhau: `src/shared/changelog.ts` (bản này nhập sau nên thành **3.107**, đứng trên 3.106), `src/shared/bang-tham-chieu-khai-niem.ts` (giữ cả hai khái niệm), `docs/adr/README.md` (0274, 0273, 0272), hai dòng import của `src/modules/billing/dat-coc.ts` (hợp của hai bên), `docs/BANG-THAM-CHIEU.md` (sinh lại bằng `npm run tham-chieu`). Dấu vân bài hướng dẫn `han-muc-tra-sau` ghi lại theo bản 3.107 (dấu neo và dấu chữ không đổi).
- **Chỗ hai tính năng gặp nhau về tiền:** khoản «Khách thanh toán trước» là khoản thu tiền mặt THƯỜNG, vai `STAFF`, người thu là người lập, không mang dấu khoản khai ⇒ `tienDonVe` đi đường cũ, không trừ (khớp ADR-0272 Đ2 mục 2). Đã thử ba ca qua ứng dụng thật: khách lẻ khai đủ ⇒ xem được vé; khai 400.000 / 1.000.000 ⇒ khoá, không báo «chờ đối tác nộp»; lập giùm đối tác khai đủ ⇒ xem được vé. Ca thứ ba ghim thành bài kiểm ở `src/ve-tien-ben-dat-cam.test.ts`.
- **Kiểm sau khi gộp:** `npm run typecheck` 0 lỗi; `npm test` trọn bộ 12.492 bài, đỏ ĐÚNG MỘT: bài canh `src/ben-thay-mat-xep-nhom.test.ts` (ADR-0213 Đ4.4) — tệp `src/modules/orders/duyet-tra-sau-route.ts` có hai chỗ đọc hồ sơ của người gọi chưa xếp nhóm. Gốc: hai chỗ này thêm ở lần sửa theo người kiểm độc lập (`feb03a1a8`, chặn tự duyệt cho hồ sơ mình), sau lượt trọn bộ trước đó; lượt kiểm sau lần sửa ấy chỉ chạy 28 tệp liên quan nên không thấy. Đã xếp cả hai vào nhóm `CHINH_NGUOI` (cùng nhóm với chỗ «tự đặt Trả sau» đang có); chạy lại bài canh cùng bốn tệp liên quan: 34/34.
- **Đã lên bản chạy thật:** chủ chạy `day-len` (GitHub xanh, lượt 50014875999) rồi `npm run trien-khai` lúc 16:12 ngày 17/12 — bản 3.107 kèm 3.106, migration 0239 đã áp, kiểm dữ liệu trên bản thật ĐẠT. Số liệu đầy đủ: `docs/HANDOFF-N1.md` mục đầu. Còn lại: Quản trị hệ thống đặt mức trần; chủ bấm thử.

## Kiểm chỉ đọc trên bản chạy thật (17/12, sau triển khai 3.107; chủ yêu cầu «nghiệm thu trên production»)

Người làm là phiên thi công, nên đây là bằng chứng đọc được, KHÔNG phải nghiệm thu (N8); không bấm nút ghi nào trên bản chạy thật (CLAUDE.md §8).

- Đường công khai: `/api/auth/config?t=…` báo 3.107, bảo trì tắt; `GET /api/tra-sau/chinh-sach-duyet` khi chưa đăng nhập trả 401 (đường không tồn tại trả 404); `js/cap-dai-ly.js`, `js/order.js` có chữ của khối cài đặt, nút «Duyệt trả sau», nhãn «Trả sau theo duyệt»; `js/order-form.js` có «Khách thanh toán trước».
- Trong Chrome của chủ (tài khoản Quản trị + Quản trị hệ thống, không ở chế độ «Xem như»): màn «Cấp độ đại lý» có khối «Duyệt trả sau cho từng đơn», dòng Trạng thái «Chưa đặt: chưa ai duyệt trả sau được.»; `GET /api/tra-sau/chinh-sach-duyet` trả 200 `{"chinhSach":null,"coQuyenDat":true}` (bảng mới đọc được ⇒ migration 0239 có trên bản thật); trang đơn TD-20261217-0002 (đối tác lập, thiếu 1 vé, chưa thu đủ) mở bình thường, KHÔNG có nút «Duyệt trả sau» — đúng thiết kế khi chưa đặt chính sách và đơn chưa đủ vé; màn Tạo đơn có ô «Khách thanh toán trước (₫)»; màn «Hạn mức trả sau» hiện đủ đối tác và số nợ như trước, không câu lỗi.
- CHƯA kiểm được vì phải ghi: bật chính sách và đặt trần; bấm «Duyệt trả sau» trên một đơn đủ điều kiện (vé mở, hạn trả, nợ tính cho đối tác, dòng nhật ký); luật ADR-0272 Đ2 trên một đơn thật. Phần này chủ tự bấm.

## Kiểm chỉ đọc lần hai trên bản chạy thật (17/12 tối, sau khi chủ bật và đặt mức trần)

Vẫn là bằng chứng đọc được, không phải nghiệm thu (N8); không bấm nút ghi nào.

- `GET /api/tra-sau/chinh-sach-duyet` (Chrome của chủ): đang bật, trần mỗi đơn 10.000.000 đ, trần mỗi đối tác 10.000.000 đ, thời hạn trả 24 giờ, ân hạn 0 giờ, áp dụng từ 20:05 17/12/2026. Màn «Cấp độ đại lý» hiện đúng các số này, dòng Trạng thái «Đang bật».
- Năm đơn đối tác Thanh toán ngay đã xác nhận, chưa thu (TD-20261217-0002 … 0006): máy chủ đều gửi cờ `duyetTraSau`; trang đơn 0006 có nút «Duyệt trả sau» trong khối Thanh toán, cạnh nút «Thanh toán đơn này cho công ty Tour Đảo» (3.105).
- **Đính chính mục kiểm lần một ở trên:** câu «không có nút … và đơn chưa đủ vé» sai ở vế sau. Nút chỉ xét quyền, trạng thái đơn và công tắc (`nutDuyetTraSau`, ADR-0273 Đ1 mục 12); vé, công nợ, hai mức trần lệnh xét lúc bấm và trả câu nói rõ đang vướng gì. Lần một không có nút chỉ vì chưa đặt chính sách.
- Cả năm đơn đều có dòng nhật ký «Thiếu vé · … · Vé hãng ngoài · thiếu 1» ⇒ bấm «Duyệt trả sau» lúc này sẽ bị từ chối `don_thieu_ve` (Đ1 mục 2f). CHƯA bấm để xem câu từ chối (là lệnh ghi). Muốn thử duyệt thật cần một đơn đã giữ đủ vé: nhập vé vào kho cho dịch vụ đó trước.
- Chủ hỏi «đơn chưa duyệt trả sau sao vẫn tự xác nhận»: bốn đơn đối tác lập có nhật ký «tự xác nhận khi Đối tác gửi đơn» — nhánh B của `POST /api/orders/:id/gui-don`, vì dịch vụ (nhóm Hòn Tằm, Thể thao biển) không gắn «Cần kiểm vé». Đúng thiết kế: xác nhận là bước kiểm vé (ADR-0136), không xét tiền; «Duyệt trả sau» đòi đơn ĐÃ xác nhận (Đ1 mục 2a). Cài đặt hiện có trên bản thật: ba nhóm (mã DTH, KON, NHD) và mười một dịch vụ đang «Cần kiểm vé»; «Nhân viên tự kiểm vé đơn mình lập» đang bật. Chỗ gạt: màn «Dịch vụ & giá», ô `catalog.confirm_flag.write` (Quản lý bán hàng, Quản trị, Toàn quyền).
