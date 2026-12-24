# Sổ điều phối thi công: thẻ «Đối tác nợ» trong màn Sổ công nợ

> Kế hoạch: `docs/superpowers/plans/2026-12-24-man-tong-no-doi-tac-ke-hoach.md`. Đặc tả: `docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md` (chủ duyệt 24/12/2026). Phiên thi công: phiên đám mây 24/12/2026, bản làm việc riêng `.claude/worktrees/the-doi-tac-no`, nhánh `the-doi-tac-no`, gốc `9418fd4d`. Người thi công không tự nghiệm thu (N8).

## Trạng thái từng việc

| # | Trạng thái | Bằng chứng |
|---|---|---|
| V0 | **Thiếu một tệp.** Đặc tả và kế hoạch đã chép nguyên văn (lần lưu `cc06fbf`). Bản nghiên cứu `2026-12-24-nghien-cuu-tach-hai-luong-thanh-toan.md` chưa có: chủ đang giữ, đã hỏi một lần trong phiên | `node --test src/chi-duong-tinh.test.ts` 4/4 |
| V1 | Xong | `src/modules/billing/doi-tac-no-repo.test.ts` 5/5; `src/modules/orders/ben-dat-chi-khach-le.test.ts` 2/2; `src/architecture.test.ts` xanh |
| V2 | Xong | `src/modules/billing/doi-tac-no-luat.test.ts` 16/16 (ví dụ 1, 3, 4, 5, 6, 7 đúng từng đồng) |
| V3 | Xong | `src/modules/billing/doi-tac-no-route.test.ts` 8/8 (quyền, ví dụ 2, 6, 8, không đổi `GET /api/ledger`, không ghi gì) |
| V4 | Xong, không phải sửa `congNoNhieuDon` | `src/modules/billing/doi-tac-no-toc-do.test.ts`: xem «Con số đo» |
| V5 | Xong | Kịch bản Chrome `docs/evidence/2026-12-24-the-doi-tac-no/kich-ban/the-doi-tac-no-smoke.mjs`: 20/20 bước ở khổ 390 và 1280 (ví dụ 1, 2, 3, 4, 6, 7, 8; hai thẻ tải riêng; không cuộn ngang; axe); kịch bản cũ của thẻ «Tiền đang giữ» (`so-cong-no-nop-truoc-smoke.mjs`) chạy lại 8/8 |
| V6 | **Thiếu mục Hướng dẫn Kế toán** (chờ chủ, câu 1). Đã làm: tám dòng bảng tham chiếu, Phiếu gọi «Tour Đảo cần trả lại đối tác», mục nhật ký thay đổi 3.118 (số tạm), `docs/SYSTEM-DESIGN.md`, `docs/KICH-BAN-CHROME.md`, hai dòng sổ hàng rào | Bài canh bảng tham chiếu và bài nhật ký thay đổi xanh |
| V7 | Xem mục «Kiểm cuối» | |

## Vòng kiểm kế hoạch trước V1 (người kiểm độc lập, chỉ đọc, 24/12)

Kết luận của người kiểm: làm được V1–V5 sau khi sửa các điểm nặng; V6 vướng trần bài Hướng dẫn. Mọi tệp:dòng của đặc tả mục 9, 10 và của kế hoạch còn đúng ở `9418fd4d`. Từng phát hiện và cách xử lý:

| Phát hiện | Xử lý |
|---|---|
| Chặn: bài Hướng dẫn Kế toán đã chạm trần 30 phút đọc (dư 1 chữ, `src/shared/huong-dan.test.ts`) | **Chờ chủ quyết** (câu 1 ở «Chờ chủ»). Không nới trần, không tự cắt chữ cũ |
| Nặng: kế hoạch thiếu các bài đòi khai route mới | Đã khai, đều theo hướng siết: xem «Bài canh đã khai» |
| Nặng: đơn trong Thùng rác (Phiếu của đơn đã xoá trả 410; chữ «Đơn đã xoá» thay hay kèm mã) | Xem ruling R1: đơn đã xoá không vào thẻ |
| Nặng: vị từ «Khách lẻ» | Ruling R2 |
| Nặng: ví dụ 8 không luôn đúng (đơn «Hoàn thành» còn nợ; cột «Đang nợ» chỉ là phần hạn mức) | Ruling R4 |
| Vừa: «thêm view» mâu thuẫn «không migration» | Ruling R3 |
| Vừa: đơn đang ân hạn, đơn chưa có hạn, đơn «Trả lúc check-in» vào ô nào | Ruling R5; **chờ chủ** câu 2, 3 |
| Vừa: tài khoản lai mở được màn nhưng route mới 403 | V5: ẩn thẻ với tài khoản giữ quyền Đối tác (cùng cổng máy chủ) |
| Vừa: chữ chưa có trong Luật 2 của kế hoạch | Ruling R6 |
| Vừa: đo tốc độ phải gồm đơn không hiện | Bài đo gieo 750 đơn phải tính cho 550 đơn hiện |
| Vừa: khoản chờ lớn hơn số còn lại; khoản văn phòng ghi thay; «Công ty thu» chờ | Ruling R7 |
| Vừa: «ngày đi gần nhất» chưa rõ | Ruling R8 |
| Nhẹ: đụng `#ben=` / `#tu-ghi`; trần gói Đơn hàng còn 27 byte | V5: thẻ mới không dùng `#` của thẻ cũ; không thêm mã vào tệp mà gói Đơn hàng nhúng |

## Ruling (quyết định của người thi công, chủ bác được)

- **R1. Đơn trong Thùng rác KHÔNG vào thẻ. LỆCH CÓ CHỦ Ý so với đặc tả** (mục 3 «Đơn trong Thùng rác vẫn tính, hiện chữ "Đơn đã xoá" thay mã đơn»; mục 7). Lý do: ADR-0165 Đ2 và ADR-0238 Đ4 (đã duyệt, đứng trên đặc tả theo `CLAUDE.md` §2) quy định «số tính từ đơn thì lọc, số tính từ sổ thì giữ». Ba số của thẻ là số của Phiếu công nợ: tính từ đơn, cùng nguồn với cột «Còn thu» (`POST /api/ledger/balances`) và Phiếu, hai nơi này đã ẩn đơn đã xoá. Bài quét `tests/audit/thung-rac-quet-khung.mjs` giữ luật đó: làm theo đặc tả thì phải thêm route vào danh sách ngoại lệ, tức nới hàng rào, việc AI không được tự làm (N9, Điều 9.4). Quan sát chặn thật 24/12: bản đầu (đơn đã xoá vẫn tính) làm bài quét đỏ («thân có dấu maDon, id», «số còn tính đơn đã xoá»); thêm `is_trashed = 0` thì xanh. Hệ quả: với đối tác trả sau có đơn đã xoá còn nợ, dòng «trong đó trả sau» nhỏ hơn «Đang nợ» ở màn Hạn mức trả sau (màn đó vẫn tính đơn đã xoá theo lựa chọn C2 của chủ ngày 1/12). **Chờ chủ** câu 4.
- **R2. «Chỉ mang loại Khách lẻ»** = hồ sơ đang mở loại «Khách lẻ» VÀ không phải «đối tác trả phí» (`VE_BEN_DAT_HUONG`, vị từ của dấu phí đưa đón, đúng lời kế hoạch «không viết vị từ thứ hai»). Đọc hiện trạng theo hồ sơ (không theo dấu chụp từng đơn) để một bên đặt không nằm ở hai nhóm; một câu cho cả tập hồ sơ (`benDatChiKhachLe`, hàm công bố của `orders`). Hồ sơ không còn mở loại đối tác nào mà còn đơn đại lý cũ thì nằm ở nhóm đối tác, không bị giấu sau nút «Khách lẻ». Khác đề nghị của người kiểm (dùng định nghĩa loại đối tác của `benDoiTacKhongLe`): giữ theo kế hoạch.
- **R3. Không migration.** Danh sách đơn đọc bốn view công bố sẵn có (`v_ord_order_state`, `v_ord_order_booker`, `v_ord_order_label`, `v_ord_don_tra_sau`) trong tệp nghiêm mới `src/modules/billing/doi-tac-no-repo.ts` (đã khai ở `STRICT`). Ngày đi lấy qua hàm công bố sẵn có `phaiThuNhieuDon` của `orders` (không view nào có ngày đi của đơn chưa huỷ).
- **R4. Ví dụ 8** khoá bằng `dangNo + dangNoDichVu` của `GET /api/tra-sau/han-muc` (= `tong` của `noCacBenDat`), trên dữ liệu không có đơn «Hoàn thành» còn nợ và không có đơn trả sau đã xoá. Hai ngoại lệ đó (thẻ không tính, màn Hạn mức có tính) ghi ở báo cáo cho chủ; không sửa thẻ cho khớp.
- **R5. Phân ô tổng theo đúng lời kế hoạch:** «Quá hạn» dùng hàm `quaHan` của `src/shared/tra-sau.ts` (đã hết ân hạn còn nợ), nên đơn đã qua hạn trả mà còn ân hạn và đơn trả sau chưa có hạn nằm ở «Trả sau trong hạn»; hình thức lấy theo `payment_term`, nên đơn «Trả lúc check-in» (là `PREPAID`) nằm ở «Thanh toán ngay chưa trả». Đơn mà Tour Đảo cần trả lại không bao giờ «quá hạn».
- **R6. Chữ.** Chỉ dùng chữ có trong đặc tả đã duyệt hoặc chữ đang có sẵn trên Nền tảng (ô tìm «Tìm theo tên»; hai câu «Không tìm thấy bên nào tên …», «Không có bên nào trong nhóm này.» và «Xem thêm … bên» của chính màn này; khối lỗi kèm «Thử lại» của khung chung). Tổng riêng của khách lẻ nằm ngay trên nút lọc «Khách lẻ», không thêm nhãn.
- **R7. Khoản chờ** = khoản nộp ở trạng thái chờ Kế toán xác nhận (`bil_agent_remittance`, gồm cả khoản văn phòng ghi thay). Số hiện là PHẦN của «Công nợ còn lại» đang chờ: không vượt số còn lại; đơn mà Tour Đảo cần trả lại thì 0. Khoản «Công ty thu» chờ đối chiếu KHÔNG hiện là chờ (kế hoạch: muốn hiện thì hỏi chủ).
- **R8. «Ngày đi gần nhất»** = ngày đi SỚM NHẤT trong các đơn được tính của bên đó; ngày đã qua đứng trước ngày sắp tới; bên không có ngày đi đứng sau cùng. Trong một hàng: đơn quá hạn trước, rồi ngày đi sớm, rồi số còn lại lớn.
- **R9. Tài khoản lai** (kể cả Kế toán + Đối tác): route mới trả 403 với câu sẵn có của chi tiết một bên. `GET /api/ledger` không đổi.

## Bài canh đã khai (đều theo hướng siết, không thêm ngoại lệ nào)

- `src/architecture.test.ts`: tệp `modules/billing/doi-tac-no-repo.ts` vào `STRICT` (chịu bài EXPLAIN).
- `src/route-access.test.ts`: thêm dòng ảnh chụp, 686 → 687 route.
- `tests/audit/thung-rac-quet-khung.mjs`: route vào `PHAI_NHAY`; bài tĩnh đếm route dưới `/api/ledger` 16 → 17, route mới vào nhóm «tính từ đơn, PHẢI lọc».
- `tests/audit/thung-rac-ho-so-khung.mjs`: route vào `KHONG_VOI_TOI_HO_SO` kèm lý do cấu trúc (hồ sơ còn là bên đặt của đơn chưa xoá thì lệnh Xoá bị chặn). Người kiểm độc lập ở V7 cần soát riêng dòng này.
- Hai bài «số lạ» (`src/so-la-thuong-mai-toan-nen-tang.test.ts`, `src/so-la-doi-tac.test.ts`) tự quét route GET mới: xanh, không phải khai gì.

## Con số đo (V4, 24/12/2026, máy phiên đám mây 4 nhân, SQLite trong bộ nhớ của khung thử)

- 550 đơn hiện (500 của 40 đối tác, 50 của khách lẻ) trên 750 đơn phải tính (thêm 50 đơn đã trả đủ, 150 đơn không có Phiếu): **51 mili giây** (nhanh nhất trong 3 lần: 52, 51, 51), **24 câu truy vấn**. Tải 100 đơn: 18 mili giây, cũng 24 câu. Trần của đặc tả: 2.000 mili giây.
- Số câu không lớn theo số đơn, nên không sửa đường đọc khoản khai của `congNoNhieuDon` (đường đó chỉ truy vấn khi đơn có khoản chuyển từ đơn huỷ).
- Giới hạn: đây là số của phần máy chủ trên SQLite trong bộ nhớ; D1 thật mất thêm một lượt mạng cho mỗi câu (24 câu). Chưa đo trên bản chạy thật.

## Ghi thêm khi làm V5, V6

- **Bố cục thẻ mới (người thi công chọn, chủ bác được):** bấm một đối tác thì danh sách nhường chỗ cho chi tiết ở MỌI khổ (thẻ «Tiền đang giữ» ở màn rộng là hai cột). Lý do: khuôn «bảng có danh sách dòng thay thế» của khung gốc chỉ hiện bảng khi khối rộng từ 800; để ở cột phải thì khổ 1280 chỉ còn khoảng 640 nên không bao giờ ra bảng của ví dụ 1. Ngày đi và hạn trả là dòng phụ dưới mã đơn, thành cột riêng khi khối từ 1040.
- **Câu dẫn cũ của màn** («Mỗi bên còn bao nhiêu tiền chưa nộp về công ty…») chuyển vào thẻ «Tiền đang giữ», đứng sau câu dẫn mới, vì nó chỉ đúng với thẻ đó.
- **Mở lại thẻ đang lỗi thì thẻ tự tải lại**; nút «Thử lại» vẫn có trong khối lỗi.
- **Tệp chữ `src/shared/nhan-no-doi-tac.ts`:** tách hàm `nhanNoDoiTac` khỏi `no-doi-tac-ke-toan.ts` vì bài canh «giao diện hỏi bảng quyền» đỏ khi giao diện nhập tệp có luật «Kế toán thuần» (quan sát 24/12: «no-doi-tac-ke-toan.ts:14 hỏi mã "ACCOUNTING"»). Không thêm mục cho phép vào bài canh; tệp cũ xuất lại hàm cho nơi gọi cũ.
- **Bảng tham chiếu:** tệp nguồn phần khái niệm chỉ sửa bằng công cụ sửa tệp (móc chặn đúng hai lần sửa bằng dòng lệnh ngày 24/12, chưa ghi gì). Tám dòng mới mang trạng thái «đã chốt» theo lời duyệt đặc tả; chủ cần xem lại vì lời duyệt là một lần bấm cho cả đặc tả.
- **Máy phiên đám mây chạy kịch bản Chrome** bằng Chromium có sẵn; kết nối giữ-sống của `fetch` tới `wrangler dev` hay bị đóng nên kịch bản mới tự thử lại ở hàm `call` của nó, còn kịch bản cũ chạy kèm một tệp nạp trước ngoài kho. Một lần chạy kịch bản cũ đỏ vì «database is locked» của máy chủ thử (lỗi hạ tầng), chạy lại xanh.

## Chờ chủ

1. Bài Hướng dẫn Kế toán đã chạm trần: cắt chữ cũ (người thi công đề xuất đoạn cắt), hay chưa thêm mục lần này, hay nới trần.
2. Đơn trả sau đã qua hạn trả mà còn ân hạn: «Trả sau trong hạn» (đang làm) hay «Quá hạn».
3. Đơn «Trả lúc check-in»: «Thanh toán ngay chưa trả» (đang làm) hay cách khác.
4. Đơn trong Thùng rác: không vào thẻ theo ADR-0165, ADR-0238 (đang làm), hay vẫn tính như đặc tả (cần lời duyệt riêng để thêm ngoại lệ vào bài quét).
5. Tệp bản nghiên cứu để hoàn tất V0.
