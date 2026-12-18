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
