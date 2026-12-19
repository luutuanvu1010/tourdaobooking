# Nhật ký thi công ADR-0277 (vé thông thường không cần duyệt; huy hiệu tám trạng thái) — 19/12/2026

Chuẩn: `docs/adr/ADR-0277-ve-thuong-khong-can-duyet-va-tam-trang-thai-don.md` và đặc tả `docs/superpowers/specs/2026-12-18-tam-trang-thai-don-ve-thuong-khong-can-duyet.md`. Kế hoạch: `docs/superpowers/plans/2026-12-19-adr-0277-ve-thuong-va-tam-trang-thai-ke-hoach.md`. Nhánh `claude/pricing-policy-time-period-3fe385`; gốc của lượt này `71e25580a`; bản chính lúc bắt đầu `b70fd3fd0` (bản 3.109). Người thi công tự chạy các lệnh dưới; đây là bằng chứng chạy được, chưa phải nghiệm thu (N8).

## Việc 1 — Đ1: thu hồi Đ1 và Đ2 của ADR-0276, giữ Đ3

**Đã làm.** 39 tệp ngoài `docs/` đổi trong `a0442b16a..b70fd3fd0` trở về đúng nội dung ở `a0442b16a` (mã chạy: `src/shared/xac-nhan-don.ts`, `src/shared/dich-vu-kiem-ve.ts`, `src/shared/contracts.ts`, `src/modules/orders/index.ts`, `xac-nhan-chung.ts`, `ban-hang-ghi-nhan.ts`, `web/catalog.ts`; khung thử `tests/audit/harness.mjs`, `xac-nhan-khung.mjs`, ba khung thùng rác, `tests/e2e/lib.mjs`; các bài và kịch bản đã chỉnh cho mặc định «cần»; chữ bài hướng dẫn, dấu của bài và hai mô tả nút trong bảng tham chiếu). `src/modules/orders/xac-nhan-route.ts` trở về đúng nội dung ở lần lưu `8a07feeee` (= `a0442b16a` cộng chỗ gọi của Đ3).

**Giữ lại, khác `a0442b16a`:**
- Đ3 của ADR-0276: `src/shared/ban-hang-phu-trach.ts` và bài cạnh nó (đúng nội dung `8a07feeee`); chỗ gọi `vaoTheCanhBao` ở route `GET /api/orders/chua-co-ban-hang`; phần «thẻ nhận đơn ngay, không lùi giờ» của `src/modules/dispatch/ban-hang-route.test.ts`.
- Mục nhật ký thay đổi 3.109 (đã phát hành, là lịch sử).
- Hai tệp bài mới của ADR-0276 viết lại thành bài của ADR-0277 Đ1, giữ tên tệp (để sổ thứ tự và sổ đo giờ không phải đổi): `src/modules/orders/nguoi-phu-trach-duyet-don.test.ts` (9 bài) và `tests/e2e/nguoi-phu-trach-duyet-don.mjs` (năm ca). Kéo theo: dòng của hai tệp ở `scripts/thoi-gian-test.json`, `tests/e2e/thoi-gian.json`, `tests/e2e/danh-sach.mjs`, `tests/e2e/README.md`.

**Đỏ trước, xanh sau.**
- Bài đơn vị mới chạy trên mã 3.109 (khung không khai dòng cờ): 6 / 9 đỏ — Đối tác gửi ra nhánh A (201) thay vì xác nhận ngay; nhân viên xác nhận đơn nhập tay khi công tắc tự kiểm vé Tắt nhận 409; khối xác nhận của Thực tập đòi gửi chờ; người bấm xác nhận thành người phụ trách; gửi «không cần» cho vé chưa có dòng lại ghi một dòng; tin «chưa có Hướng dẫn viên» không có vì đơn còn chờ. Ba bài xanh sẵn vì hành vi không đổi (vé gạt bật, lời mời theo ADR-0142, dòng riêng thắng dòng nhóm). Sau khi gỡ: 9 / 9 xanh.
- Ba tệp bài cũ đưa về `a0442b16a` (`src/shared/xac-nhan-don.test.ts`, `src/shared/dich-vu-kiem-ve.test.ts`, `src/modules/orders/xac-nhan-cai-dat.test.ts`) chạy trên mã 3.109: 27 bài, 14 đỏ; sau khi gỡ: xanh.
- Kịch bản e2e mới chạy trên mã 3.109: đỏ ở ca (1) (`201 !== 200`, nhánh A); sau khi gỡ: xanh.

**Tiêu chí 2 (tin báo) — kết quả ĐÚNG như Bối cảnh 5 của ADR, không sửa luật báo.** Đối tác gửi đơn vé thông thường, đơn chưa có Hướng dẫn viên: Bán hàng có đúng một tin loại `cho_nhan` ở ngăn «Của tôi», câu «Có đơn mới <mã>, chưa có Hướng dẫn viên», không có tin «đang chờ xác nhận»; Kế toán không có tin này. Bài: `src/modules/orders/nguoi-phu-trach-duyet-don.test.ts` (bài «tiêu chí 2»), e2e ca (1). Câu lấy từ `src/shared/thong-bao.ts` (`CAU.cho_nhan.khongTen`).

**Kết quả lệnh (sau khi gỡ).** `tsc` máy chủ và `web/`: 0 lỗi. 359 tệp bài chỉ định tên (mọi bài đọc xác nhận đơn, người phụ trách, kiểm vé, khung thùng rác, cùng bài canh bảng tham chiếu, hướng dẫn, nhật ký thay đổi, `kiem-phan`, `release-lib`, `claude-md-gioi-han`, `architecture`, `goi-trang-nhe`): 4.398 bài, 4.395 đạt, 0 đỏ, 3 «todo» có sẵn, mã thoát 0. e2e chạy RIÊNG từng kịch bản đã chạm, mỗi lượt mã thoát 0: `nguoi-phu-trach-duyet-don` (34,0 giây), `ban-hang-phu-trach`, `luat-ban`, `nhap-tay-va-gia-doi-tac`, `so-dai-ly-dot-2`, `tra-sau-dich-vu`, `tra-sau`, `ve-dien-tu`, `ve-tour-dao`.

**Chưa làm ở việc này (để Việc 6):** `docs/SYSTEM-DESIGN.md`, `docs/CHANGE-GUIDE.md`, `docs/data-dictionary.json` còn câu của ADR-0276 Đ1, Đ2; mục nhật ký thay đổi 3.110; đọc lại hai bài hướng dẫn rồi ghi dấu.

## Việc 2 — Đ2: hàm thuần đặt tên và bảng tham chiếu

**Đã làm.** Tệp mới `src/shared/ten-trang-thai-don.ts`: `tenTrangThaiDon` (thuần, không đọc cơ sở dữ liệu) nhận giá trị cột trạng thái, cờ đang chờ, mốc «Hoàn thành», cờ Trả sau, cờ «đủ tiền», cờ «đã hoàn tiền»; trả khoá (một trong tám dòng của bảng Đ2), tên, và lớp màu ĐANG CÓ mà huy hiệu dùng lại. Thứ tự xét đúng kế hoạch: đơn huỷ → đơn chưa xác nhận → đơn đã xác nhận (mốc «Hoàn thành» → đủ tiền → Trả sau → còn lại). Mốc «Khách đã trả đủ» không phải đầu vào. Bốn tên đang có lấy từ `STATUS_LABEL`, `NHAN_DANG_CHO_XAC_NHAN` và chính hàm cũ `trangThaiHienThi` (cho «Hoàn thành»), không gõ lại chuỗi. Hai hàm nhỏ ghép đầu vào: `duTienChoTen` (Đ2 điểm 2) và `daHoanTienChoTen` (bảng Đ2 dòng 8: `daChi > 0` và `choChi ≤ 0` — hai số của khối tiền đơn huỷ). `src/shared/order-status-label.ts` không đổi một chữ.

**Bảng tham chiếu** (`src/shared/bang-tham-chieu-khai-niem.ts`, sinh lại `docs/BANG-THAM-CHIEU.md`: 249 → 253 khái niệm): thêm «Chờ thanh toán», «Xác nhận và chờ thanh toán», «Đã thanh toán», «Đã hoàn tiền» kèm nghĩa theo chữ của bảng Đ2 và Đ2 điểm 2, «đã chốt» trỏ ADR-0277; «Chưa xác nhận», «Đã xác nhận», «Đã huỷ» ghi còn là tên nhóm (hai mức tên); «Khách đã trả đủ» ghi là tên bước, không còn là tên ở huy hiệu.

**Đỏ trước, xanh sau.** `src/shared/ten-trang-thai-don.test.ts` (7 bài): bài bảng tham chiếu đỏ («thiếu khái niệm «Chờ thanh toán»») trước khi sửa bảng, xanh sau. Hàm đặt tên viết trước bài nên quan sát chặn bằng phép đột biến: đảo thứ tự «đủ tiền» / «Trả sau» ⇒ bài 96 tổ hợp và bài ví dụ đỏ ⇒ hoàn nguyên. Sau cùng: 7 / 7; cùng `src/bang-tham-chieu.test.ts`, `src/bang-tu-giao-dien.test.ts`, `src/khong-con-chu-thung-rac.test.ts`, `src/shared/order-status-label.test.ts`: 46 bài, 0 đỏ. `tsc` 0 lỗi.

## Việc 3 — Đ2: số liệu tiền cho danh sách (vùng tiền)

**Đã làm, chỉ đọc, không luật tiền mới.**
- `src/modules/billing/dat-coc.ts`: thân `tienDonVe` tách thành MỘT hàm quyết định `tinhTienDonVe` nhận «nguồn đọc». `tienDonVe(db, đơn)` dùng nguồn đọc từng đơn (đúng các câu cũ) nên cổng mở vé không đổi; đã so từng dòng: thân hàm mới trùng thân hàm cũ sau khi thay chỗ đọc (không dòng nào khác). Thêm `tienVeNhieuDon(db, các đơn)`: nạp tiền, người lập, khoản thu, dòng sổ, dấu đối chiếu, đơn Trả sau và nợ theo LÔ (số câu không phụ thuộc số đơn; đọc theo người lập thì nhớ lại theo từng người), rồi gọi CHÍNH `tinhTienDonVe` cho từng đơn. Hai nhánh hiếm (khoản chuyển từ đơn huỷ; phiếu theo giá đại lý) vẫn đọc theo từng đơn như bản gốc.
- `src/modules/billing/coc.ts`: `hoanCuaCacDonHuy(db, các đơn huỷ)` trả «đã chi», «chờ chi» bằng CHÍNH hàm `soTienCoc` của khối tiền đơn huỷ, đầu vào đọc theo lô.
- Ba câu SQL đọc theo lô mới (đều qua `defineSql`, chỉ `SELECT`): đơn Trả sau theo tập mã (`tra-sau-repo.ts`), khoản duyệt và dòng «đã hoàn ngoài hệ thống» theo tập mã (`coc-repo.ts`). Các câu đọc theo lô khác (tiền, khoản thu, dòng sổ, dấu đối chiếu) đã có sẵn.
- Cửa của vùng tiền (`src/modules/billing/index.ts`) xuất thêm `tienVeNhieuDon`, `hoanCuaCacDonHuy`. Chưa nơi nào gọi (Việc 4 nối).

**Bài so từng đơn với hàng loạt** (`src/modules/billing/tien-ve-nhieu-don.test.ts`, 4 bài, tiêu chí 11): sau TỪNG bước ghi, với MỌI đơn đang có trong cơ sở dữ liệu, so `tienVeNhieuDon` với `tienDonVe`, so với cổng vé thật (`GET /api/ve/don/:id`), và so `hoanCuaCacDonHuy` với khối `coc` của `GET /api/orders/:id/payments`. Phủ: đơn Đối tác tự lập (chưa thu; tự giữ; khai «Công ty thu» chờ Kế toán rồi được xác nhận; nộp từng phần; lời khai «bên đặt nhận»; khoản nộp «Đã chuyển tiền» chờ rồi được xác nhận theo giá đại lý), đơn nhân viên lập có bên đặt cầm tiền (chờ xác nhận, đã xác nhận chưa nộp, nộp một phần, nộp đủ; nhân viên thu một phần + bên đặt cầm một phần), đơn nhân viên lập khác (chưa thu, thu một phần, tự thu đủ, Kế toán thu đủ), đơn Trả sau còn nợ và hết nợ (số nợ trùng số ở trang đơn), đơn huỷ không tiền / chưa duyệt / duyệt chưa chi / chi một phần / chi hết. Để gọi được hai hàm mới, gói của khung thử (`tests/audit/harness.mjs`) xuất thêm hai tên.

**Quan sát chặn thật (P16).** Ba phép đột biến, mỗi lần đỏ rồi hoàn nguyên: bỏ dấu đối chiếu ở nguồn đọc theo lô ⇒ bài nhánh 1 và nhánh 2 đỏ; bỏ khoản duyệt ở `hoanCuaCacDonHuy` ⇒ bài đơn huỷ đỏ; đặt nợ Trả sau về 0 ⇒ bài Trả sau đỏ.

**Bài canh phải khai thêm (không nới):** `src/doc-dong-so-phi.test.ts` (ADR-0251 Q3.2) đếm mọi chỗ đọc dòng sổ; hai chỗ đọc theo lô mới (`dongCuaCacDon` ở `dat-coc.ts` và `coc.ts`) được khai vào đúng nhóm đang có của chính tệp đó (bỏ phí / không liên quan), kèm lý do: cùng hàm quyết định, cùng bộ lọc.

**Kết quả lệnh.** `tsc` 0 lỗi. 176 tệp bài chỉ định tên (mọi bài của `billing`, `ve-dien-tu`, các bài vé, Trả sau, khoản nộp, công nợ, cọc, sổ đại lý, `architecture`, `route-access`, `kiem-phan`, `tests/audit/query-plan.test.mjs`): 1.775 bài, 0 đỏ sau khi thêm số đo của tệp bài mới vào `scripts/thoi-gian-test.json` (lượt đầu đỏ đúng một bài `kiem-phan` vì thiếu số đo đó).

## Việc 4 — Đ2: máy chủ gửi tên trạng thái — ĐÃ NỐI, nhưng DỪNG ở tiêu chí 14 (đo danh sách 50 đơn)

**DỪNG VÀ BÁO (chỗ dừng thứ hai của lệnh giao việc): thời gian máy chủ trả danh sách 50 đơn tăng quá 20 %.**
- Trước (mã ở lần lưu việc 3): trung vị **1,27 ms** (ba lượt chạy: 1,268 / 1,269 / 1,274). Sau: trung vị **3,47 ms** (3,472 / 3,438 / 3,481). Tăng khoảng **+173 %**.
- Số câu đọc cơ sở dữ liệu của MỘT lần gọi danh sách: trước **9**, sau **60** (28 câu khác nhau; không còn câu nào chạy theo từng đơn — số câu không phụ thuộc số đơn, chỉ phụ thuộc số người lập khác nhau trong trang).
- Cách đo: `docs/evidence/2026-12-19-adr-0277/kich-ban/do-danh-sach-50-don.mjs` — tự dựng 50 đơn đủ loại qua route thật trên khung thử (SQLite trong tiến trình), 5 lượt làm nóng, 31 lượt đo, lấy trung vị; người xem là Quản trị. Con số chỉ so được «trước / sau» trên cùng máy; trên D1 thật mỗi câu đọc là một lượt đi về nên số câu (9 → 60) mới là thứ đáng nhìn. Chưa đo trên D1 thật.
- 51 câu thêm đến từ đâu (đếm bằng cách bọc `prepare` của khung thử): đọc theo lô cho phép tính mở vé ≈ 8 (tiền, người lập, khoản thu, dòng sổ, dấu đối chiếu, đơn Trả sau); nợ của đơn Trả sau qua `congNoNhieuDon` ≈ 12; phiếu «Công nợ đại lý» cho nhánh mở vé theo giá đại lý qua `congNoNhieuDon` lần hai ≈ 13; khối tiền của đơn huỷ 5; phần còn lại là đọc theo từng người lập (quyền Đối tác, hồ sơ) và hồ sơ công ty.
- Vì sao không tự gỡ tiếp: mọi cách đặt tên theo đúng Đ2 điểm 2 («đủ tiền» = đúng kết quả `tienDonVe`) đều phải đọc tiền cho cả trang, tức tối thiểu thêm khoảng 8 câu lên nền 9 câu — không cách nào ở dưới +20 %. Gộp hai lần gọi `congNoNhieuDon` thành một và dùng lại khoản thu đã đọc có thể bớt khoảng 12–20 câu nhưng phải sửa sâu hơn vào các hàm đọc của vùng tiền; chưa làm, chờ quyết.
- **Việc 5, 6, 7 CHƯA bắt đầu** vì phụ thuộc quyết định này (cách máy chủ gửi tên có thể đổi).

**Đã làm (đã lưu để người kiểm đọc được mã thật; chưa coi là đạt).**
- `src/shared/ten-trang-thai-don.ts`: thêm kiểu `TienDatTen` (số liệu tiền vùng tiền trao cho vùng đơn) và `tenTrangThaiTheoTien` — ghép `tenTrangThaiDon` + `duTienChoTen` + `daHoanTienChoTen`; không có số liệu tiền thì coi như chưa đủ tiền, chưa hoàn tiền.
- `src/shared/router.ts` + `src/index.ts`: hàm tiêm `tienDatTen({ daXacNhan, daHuy })`. Gốc lắp ráp gọi `billing.tienVeNhieuDon`, `billing.hoanCuaCacDonHuy` rồi so «đã thu đủ» bằng CHÍNH `thuDu` của cổng mở vé (`src/modules/ve-dien-tu/index.ts` xuất thêm hàm này — một dòng xuất, không đổi hành vi).
- `src/modules/orders/ten-trang-thai.ts` (mới): một chỗ đặt tên cho danh sách và chi tiết; chỉ hỏi tiền cho đơn đã xác nhận chưa «Hoàn thành» và đơn đã huỷ. Vùng đơn không đọc bảng tiền.
- `GET /api/orders`: mỗi đơn kèm `tenTrangThai { khoa, ten, lop }`. `GET /api/orders/:id`: kèm `tenTrangThai` ở cả nhánh thường lẫn nhánh riêng của người xét duyệt đọc đơn đang chờ; đơn ở Thùng rác KHÔNG gửi (Đ2 điểm 1). `GET /api/orders/cho-xac-nhan`: mỗi dòng kèm `tenTrangThai` («Chờ xác nhận»). Kiểu khai ở `src/shared/contracts.ts`.
- `src/modules/billing/dat-coc.ts` (thêm sau lần lưu việc 3): phiếu «Công nợ đại lý», bên đặt và quyền của người lập cũng đi qua «nguồn đọc»; bản hàng loạt tính phiếu MỘT lượt cho cả tập bằng chính `congNoNhieuDon`. Thân phần quyết định vẫn trùng từng dòng với bản đang chạy thật sau khi thay chỗ đọc (đã so bằng máy, cả `tinhTienDonVe` lẫn `moVeTheoGiaDaiLy`).

**Bài (đỏ trước, xanh sau).**
- `src/ten-trang-thai-don-route.test.ts` (mới, 7 bài, qua route thật; đặt ở gốc `src/` vì bài canh ADR-0024 điều 4 cấm tệp trong `src/modules/orders/` nhắc bảng `bil_`): tiêu chí 1, 3, 8 (Đối tác lưu ⇒ «Chưa xác nhận»; gửi ⇒ «Chờ thanh toán», máy giữ 2 vé, Đối tác chưa xem được; «Đã chuyển tiền» ⇒ vẫn «Chờ thanh toán»; Kế toán xác nhận khoản nộp ⇒ «Đã thanh toán», Đối tác xem được 2 vé); tiêu chí 4 (vé gạt bật ⇒ «Chờ xác nhận» ở danh sách, chi tiết, danh sách đơn đang chờ; Còn vé ⇒ «Chờ thanh toán»; Hết vé ⇒ «Đã huỷ»); tiêu chí 5 (nhân viên lập cho đối tác, ô người phụ trách trống; «Duyệt trả sau» ⇒ «Xác nhận và chờ thanh toán», vé mở; trả hết nợ ⇒ «Đã thanh toán»; «Hoàn thành»); tiêu chí 6 (Đối tác có hạn mức ⇒ «Xác nhận và chờ thanh toán», xem vé ngay); tiêu chí 7 (đơn Đối tác đã qua «Khách đã trả đủ» mà chưa nộp ⇒ «Chờ thanh toán»; «Trả lúc check-in» chưa thu ⇒ «Chờ thanh toán»; bước «Khách đã trả đủ» không đổi tên); tiêu chí 8, 10 (huỷ không tiền, duyệt chưa chi, chi một phần ⇒ «Đã huỷ»; chi hết ⇒ «Đã hoàn tiền»; Thực tập tự xác nhận; đơn ở Thùng rác không mang tên). Mỗi lần đọc tên, hàm `ten()` so tên ở danh sách với tên ở chi tiết (tiêu chí 11), với nhiều người xem (Đối tác, Bán hàng, Quản trị, Kế toán).
- `src/modules/orders/phi-don-gia-goc-route.test.ts`: thêm hai khẳng định cho tiêu chí 4 «chờ vì thiếu phí đưa đón ⇒ «Chờ xác nhận»», rồi «Còn vé» ⇒ «Chờ thanh toán».
- Quan sát đỏ (P16), mỗi lần hoàn nguyên: (a) gốc lắp ráp không trao số liệu tiền ⇒ 5/7 đỏ; (b) danh sách không gửi tên (như trước khi làm) ⇒ 7/7 đỏ; (c) danh sách tính khác chi tiết ⇒ bài «Hoàn thành» đỏ; (d) phiếu theo lô luôn rỗng ⇒ 2/4 bài so của vùng tiền đỏ.
- **Tiêu chí 3 không phải dừng:** sau khi Kế toán xác nhận khoản nộp đủ theo giá đại lý, luật mở vé đang có coi là «đã thu đủ» (nhánh `moVeTheoGiaDaiLy`), tên ra «Đã thanh toán», Đối tác xem được vé.

**Kết quả lệnh.** `npm run typecheck` 0 lỗi. 347 tệp bài chỉ định tên (mọi bài của `orders`, `billing`, `ve-dien-tu`, `dispatch`, các bài route gốc liên quan, `architecture`, `route-access`, `kiem-phan`, `huong-dan-may-canh`, `bang-tham-chieu`, `goi-trang-nhe`): 3.590 bài, 3.588 đạt, 0 đỏ, 2 todo, thoát 0. Hai bài hướng dẫn neo vào `src/modules/ve-dien-tu/index.ts` («Kho vé điện tử», «Đối chiếu vé Tour Đảo») đã đọc lại — tệp chỉ thêm một dòng xuất, nội dung bài vẫn đúng — rồi ghi dấu bằng `npm run huong-dan:xem-lai`. Chưa chạy e2e nào sau việc 4.

**Đo sớm cho việc 5 (thử rồi hoàn nguyên, không lưu):** gói trang Đơn hàng đang đúng trần 129.819 byte. Thẻ đơn dùng tên máy chủ gửi mà GIỮ phép tính cũ làm dự phòng ⇒ 129.858 byte (vượt trần 39 byte — sẽ phải dừng). Thẻ đơn CHỈ dùng tên máy chủ gửi, bỏ phép tính cũ khỏi thẻ ⇒ 129.543 byte (dưới trần 276 byte), nhưng khi đó mọi nơi dùng chung thẻ đơn (trang mẫu giao diện) phải tự đưa tên.

**Cách hiểu đã áp, cần người kiểm soát lại (không phải hành vi mới ngoài ADR, nhưng ADR không viết từng chữ):**
- «Đã hoàn tiền» = «đã chi» > 0 và «chờ chi» ≤ 0, hai số của khối tiền đơn huỷ (`soTienCoc`): «đã chi» gồm cả khoản hoàn ngoài hệ thống đã được xác nhận; «chờ chi» gồm cả khoản đã duyệt chuyển sang đơn khác mà chưa chuyển.
- Đơn tổng 0 đồng đã xác nhận: cổng mở vé đòi «phải thu > 0» nên tên ra «Chờ thanh toán» (đúng chữ Đ2 điểm 2; thấy nhưng không sửa).
- Tên ở chi tiết không phụ thuộc người xem; người xét duyệt mở đơn đang chờ cũng nhận tên «Chờ xác nhận».
- Các route khác dùng chung kiểu dòng đơn (Trang chủ) không gửi tên: ADR chỉ nêu ba màn.

## Tách Đ1 lên trước (19/12)

**Lý do.** Việc 4 dừng ở tiêu chí 14 (danh sách 50 đơn: 1,27 ms → 3,47 ms; 9 → 60 câu đọc mỗi lần gọi), chờ chủ dự án quyết về tốc độ. Phần Đ1 không phụ thuộc quyết định đó nên được đưa lên trước.

**Sắp xếp nhánh (phiên điều phối làm).** Phần Đ2 đang dở (việc 2–4) giữ nguyên ở nhánh `claude/adr-0277-d2-dang-lam`, lần lưu `8fc46b914`; lượt này không đụng nhánh đó. Trên nhánh làm việc `claude/pricing-policy-time-period-3fe385`, ba lần lưu của việc 2–4 được rút tạm bằng lần lưu `727ced6e5`. Sau lần rút, mã ngoài bài kiểm chỉ còn khác bản trước ADR-0276 (`a0442b16a`) ở ba tệp: `src/modules/orders/xac-nhan-route.ts`, `src/shared/ban-hang-phu-trach.ts` (Đ3) và `src/shared/changelog.ts`.

**Hai dữ kiện phiên điều phối đọc trên bản chạy thật lúc 19/12 (chỉ đọc).**
- Công tắc «Nhân viên tự kiểm vé đơn mình lập» đang BẬT.
- Dòng cờ kiểm vé đang hiệu lực: 3 dòng «không cần» (vé IRTBTD4, LPCBT, TBTB6) và 14 dòng «cần» (nhóm DTH, KON, NHD; vé IRTBA1, IRTBA4, IRTBTDA1, IRTBTDA4, IRTDA4, IRTKA, TTKPA, TTTGA, TTTHA, VB350, VB500). Theo ADR-0277 Đ1 điểm 7 các dòng này giữ hiệu lực; không có bước dọn nào.
- Danh sách đơn trên bản chạy thật trả lời trung vị 116 ms (lượt đọc nền 54 ms) với 2 đơn.

**Việc A — nhật ký thay đổi.** Thêm mục 3.110 (số tạm, ngày 19/12/2026) ở `src/shared/changelog.ts`, năm gạch, chỉ nói điều Đ1 làm; mục 3.109 giữ nguyên. Gạch thứ năm viết khác lời giao một chỗ, vì mã thật: vé chưa ai gạt mà THUỘC một nhóm thì chữ dưới công tắc là «Theo nhóm»; chỉ vé ở nhóm «Chưa phân loại» mới ghi «Mặc định: không cần kiểm» (`nhanNguonKiemVe`, `src/shared/dich-vu-kiem-ve.ts`; đúng như trước bản 3.109). Kịch bản trình duyệt đã thấy thật: vé thử TD101 (chưa phân loại) hiện công tắc Tắt và «Mặc định: không cần kiểm».

**Việc B — tài liệu sống.**
- `docs/SYSTEM-DESIGN.md`: các dòng mà ADR-0276 Đ1, Đ2 đã sửa (bảng `ord_confirm_policy`, đoạn «Bước xác nhận», đoạn «Gửi đơn», mục j2 «Mời và nhận», ba dòng API `/status`, `/gui-don`, `/cai-dat/xac-nhan-don`) trả về lời trước ADR-0276; đoạn «Mặc định đơn phải được người phụ trách duyệt … CHƯA lên production» thay bằng đoạn «Vé thông thường không cần người phụ trách duyệt (ADR-0277 Đ1)», giữ gạch về thẻ (ADR-0276 Đ3); dòng bảng `ord_service_confirm_flag` ghi rõ «không có dòng ⇒ không cần». Câu Đ3 ở mục «Đọc» giữ nguyên. Không thêm dòng §16 (thuộc Đ2).
- `docs/CHANGE-GUIDE.md`: công thức «Đánh dấu một dịch vụ / nhóm cần xác nhận» và bẫy 105 viết lại theo Đ1 (bỏ các tên hàm, trợ giúp đã gỡ: `phaiGuiCho`, `tuNhanKhiDiThang`, `khaiKhongCanKiemVe`, `kiemVeMacDinh`, `coDinhMocCongTacTuXacNhan`).
- `docs/data-dictionary.json` + `npm run dict`: ghi chú bảng cờ nói đúng mặc định «không cần».
- `docs/BANG-THAM-CHIEU.md`: không đổi (nguồn của nó đã về đúng ở việc 1, bản sinh đã khớp).
- Bài hướng dẫn «Đánh dấu vé cần kiểm vé» (đã trả về lời cũ ở việc 1): đọc lại, đúng với Đ1; máy canh không đòi ghi dấu lại.
- Thấy nhưng không sửa: dòng API `/api/cai-dat/xac-nhan-don` vẫn ghi cổng «admin», «chỉ Toàn quyền» trong khi route là `office` + ô `catalog.confirm_flag.write` (lỗi tài liệu có từ trước ADR-0276).

**Việc C — kịch bản trình duyệt của Đ1** (bản chép 19/12 ở `docs/evidence/2026-12-19-adr-0277/kich-ban/`, chạy kèm `AXE_JS`, ảnh ra ngoài kho; bảng `docs/KICH-BAN-CHROME.md` đã trỏ sang bản 19/12 ở bốn dòng):
- `xac-nhan-smoke.mjs` = bản 06/12 + phần vá đỏ sẵn của bản 18/12 (đơn Bán hàng lập kèm đối tác, ADR-0250 Đ3). 9 bước, 9/9 ✓; axe có chạy (bước 1, 4, 5, 2, 2c, 3b). Bước 4: Đối tác «Gửi đơn» vé thông thường ⇒ câu B, đơn được xác nhận ngay.
- `ban-hang-phu-trach-smoke.mjs` = bản 27/10 + phần vá đỏ sẵn (tài khoản Đối tác kèm `vai`, đơn kèm đối tác) + Đ3 (bước 5c không chờ 65 giây). 18 bước, 14 ✓ / 4 ✗; axe có chạy. Đỏ sẵn, không do việc này, không sửa: bước 2, 2c, 3 (axe ở nút chuông «9+» khi người xem có hơn 9 tin chưa đọc — `web/thong-bao-ui.ts`; mọi phép so khác của ba bước đạt; bản 18/12 bước 3 xanh vì lúc đó người xem ít tin hơn) và bước 9-doi-tac (form của Đối tác không còn khối «Người phụ trách» từ 20/11). O2, O5 lập không mời ai rồi «Xác nhận đơn» ⇒ «Chờ Bán hàng nhận» (không ai thành người phụ trách); thẻ hiện đơn ngay (bước 5c, 6, 8 xanh).
- `ql-ban-hang-smoke.mjs` = đúng bản D2 (26/11) + một khẳng định về chữ dưới công tắc. Hai khổ 390 và 1040 đều 5 ✓ (1, 3, 4, 5, 5b) / 3 ✗ (2, 6, 7 — đỏ sẵn như đã ghi ngày 18/12: nút `#pull` không còn; màn đủ không còn `ca-nhom`). Phép kiểm axe của kịch bản nằm ở bước 2 và 6 nên chưa chạy tới. Bước 3: công tắc của vé chưa ai gạt bắt đầu ở Tắt.
- Tiến trình thử: số tiến trình `wrangler dev` / Chrome ẩn trên máy trước và sau mỗi lượt chạy bằng nhau (8, của phiên khác) — không sót tiến trình của lượt này.
