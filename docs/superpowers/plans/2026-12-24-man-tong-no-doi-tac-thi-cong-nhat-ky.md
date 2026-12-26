# Sổ điều phối thi công: thẻ «Đối tác nợ» trong màn Sổ công nợ

> Kế hoạch: `docs/superpowers/plans/2026-12-24-man-tong-no-doi-tac-ke-hoach.md`. Đặc tả: `docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md` (chủ duyệt 24/12/2026). Phiên thi công: phiên đám mây 24/12/2026, bản làm việc riêng `.claude/worktrees/the-doi-tac-no`, nhánh `the-doi-tac-no`, gốc `9418fd4d`. Người thi công không tự nghiệm thu (N8).

## Trạng thái từng việc

| # | Trạng thái | Bằng chứng |
|---|---|---|
| V0 | **Thiếu một tệp.** Đặc tả và kế hoạch đã chép nguyên văn (lần lưu `cc06fbf`). Bản nghiên cứu `2026-12-24-nghien-cuu-tach-hai-luong-thanh-toan.md` chưa có: chủ đang giữ, đã hỏi một lần trong phiên | `node --test src/chi-duong-tinh.test.ts` 4/4 |
| V1 | Xong; sửa 25/12 (cờ «Khách lẻ», người lập) | `src/modules/billing/doi-tac-no-repo.test.ts` 7/7 (ngày 24/12: 5/5, kèm tệp `ben-dat-chi-khach-le.test.ts` của `orders` 2/2, tệp này đã gỡ ngày 25/12 cùng hàm của nó); `src/architecture.test.ts` xanh |
| V2 | Xong; sửa 25/12 («ngày đi gần nhất», «hôm nay» theo giờ Việt Nam) | `src/modules/billing/doi-tac-no-luat.test.ts` 20/20 (ngày 24/12: 16/16; ví dụ 1, 3, 4, 5, 6, 7 đúng từng đồng) |
| V3 | Xong; sửa 25/12 | `src/modules/billing/doi-tac-no-route.test.ts` 10/10 (ngày 24/12: 8/8; quyền, ví dụ 2, 6, 8, không đổi `GET /api/ledger`, không ghi gì, thiếu mức, thành viên tổ chức đi đường thật, đơn đã xoá rời thẻ, khách lẻ) |
| V4 | Xong, không phải sửa `congNoNhieuDon` | `src/modules/billing/doi-tac-no-toc-do.test.ts`: xem «Con số đo» |
| V5 | Xong | Kịch bản Chrome `docs/evidence/2026-12-24-the-doi-tac-no/kich-ban/the-doi-tac-no-smoke.mjs`: 20/20 bước ở khổ 390 và 1280 (chạy lại ngày 25/12 trên bản cuối) (ví dụ 1, 2, 3, 4, 6, 7, 8; hai thẻ tải riêng; không cuộn ngang; axe); kịch bản cũ của thẻ «Tiền đang giữ» (`so-cong-no-nop-truoc-smoke.mjs`) chạy lại 8/8 |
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

- **R1 (CHỦ ĐÃ QUYẾT ngày 25/12: «Không tính»; lịch sử ở mục «Đơn trong Thùng rác»).** Đơn trong Thùng rác KHÔNG vào thẻ. LỆCH CÓ CHỦ Ý so với đặc tả (mục 3 «Đơn trong Thùng rác vẫn tính, hiện chữ "Đơn đã xoá" thay mã đơn»; mục 7). Lý do: ADR-0165 Đ2 và ADR-0238 Đ4 (đã duyệt, đứng trên đặc tả theo `CLAUDE.md` §2) quy định «số tính từ đơn thì lọc, số tính từ sổ thì giữ». Ba số của thẻ là số của Phiếu công nợ: tính từ đơn, cùng nguồn với cột «Còn thu» (`POST /api/ledger/balances`) và Phiếu, hai nơi này đã ẩn đơn đã xoá. Bài quét `tests/audit/thung-rac-quet-khung.mjs` giữ luật đó: làm theo đặc tả thì phải thêm route vào danh sách ngoại lệ, tức nới hàng rào, việc AI không được tự làm (N9, Điều 9.4). Quan sát chặn thật 24/12: bản đầu (đơn đã xoá vẫn tính) làm bài quét đỏ («thân có dấu maDon, id», «số còn tính đơn đã xoá»); thêm `is_trashed = 0` thì xanh. Hệ quả: với đối tác trả sau có đơn đã xoá còn nợ, dòng «trong đó trả sau» nhỏ hơn «Đang nợ» ở màn Hạn mức trả sau (màn đó vẫn tính đơn đã xoá theo lựa chọn C2 của chủ ngày 1/12). **Chờ chủ** câu 4.
- **R2 (ĐÃ THAY ngày 25/12, xem mục «Sửa sau lượt kiểm kế hoạch» điểm 2). Lời cũ:** «Chỉ mang loại Khách lẻ» = hồ sơ đang mở loại «Khách lẻ» VÀ không phải «đối tác trả phí» (`VE_BEN_DAT_HUONG`, vị từ của dấu phí đưa đón, đúng lời kế hoạch «không viết vị từ thứ hai»). Đọc hiện trạng theo hồ sơ (không theo dấu chụp từng đơn) để một bên đặt không nằm ở hai nhóm; một câu cho cả tập hồ sơ (`benDatChiKhachLe`, hàm công bố của `orders`). Hồ sơ không còn mở loại đối tác nào mà còn đơn đại lý cũ thì nằm ở nhóm đối tác, không bị giấu sau nút «Khách lẻ». Khác đề nghị của người kiểm (dùng định nghĩa loại đối tác của `benDoiTacKhongLe`): giữ theo kế hoạch.
- **R3. Không migration.** Danh sách đơn đọc bốn view công bố sẵn có (`v_ord_order_state`, `v_ord_order_booker`, `v_ord_order_label`, `v_ord_don_tra_sau`) trong tệp nghiêm mới `src/modules/billing/doi-tac-no-repo.ts` (đã khai ở `STRICT`). Ngày đi lấy qua hàm công bố sẵn có `phaiThuNhieuDon` của `orders` (không view nào có ngày đi của đơn chưa huỷ).
- **R4. Ví dụ 8** khoá bằng `dangNo + dangNoDichVu` của `GET /api/tra-sau/han-muc` (= `tong` của `noCacBenDat`), trên dữ liệu không có đơn «Hoàn thành» còn nợ và không có đơn trả sau đã xoá. Hai ngoại lệ đó (thẻ không tính, màn Hạn mức có tính) ghi ở báo cáo cho chủ; không sửa thẻ cho khớp.
- **R5. Phân ô tổng theo đúng lời kế hoạch:** «Quá hạn» dùng hàm `quaHan` của `src/shared/tra-sau.ts` (đã hết ân hạn còn nợ), nên đơn đã qua hạn trả mà còn ân hạn và đơn trả sau chưa có hạn nằm ở «Trả sau trong hạn»; hình thức lấy theo `payment_term`, nên đơn «Trả lúc check-in» (là `PREPAID`) nằm ở «Thanh toán ngay chưa trả». Đơn mà Tour Đảo cần trả lại không bao giờ «quá hạn».
- **R6. Chữ.** Chỉ dùng chữ có trong đặc tả đã duyệt hoặc chữ đang có sẵn trên Nền tảng (ô tìm «Tìm theo tên»; hai câu «Không tìm thấy bên nào tên …», «Không có bên nào trong nhóm này.» và «Xem thêm … bên» của chính màn này; khối lỗi kèm «Thử lại» của khung chung). Tổng riêng của khách lẻ nằm ngay trên nút lọc «Khách lẻ», không thêm nhãn.
- **R7. Khoản chờ** = khoản nộp ở trạng thái chờ Kế toán xác nhận (`bil_agent_remittance`, gồm cả khoản văn phòng ghi thay). Số hiện là PHẦN của «Công nợ còn lại» đang chờ: không vượt số còn lại; đơn mà Tour Đảo cần trả lại thì 0. Khoản «Công ty thu» chờ đối chiếu KHÔNG hiện là chờ (kế hoạch: muốn hiện thì hỏi chủ).
- **R8 (ĐÃ THAY ngày 25/12, xem mục «Sửa sau lượt kiểm kế hoạch» điểm 1). Lời cũ:** «Ngày đi gần nhất» = ngày đi SỚM NHẤT trong các đơn được tính của bên đó; ngày đã qua đứng trước ngày sắp tới; bên không có ngày đi đứng sau cùng. Trong một hàng: đơn quá hạn trước, rồi ngày đi sớm, rồi số còn lại lớn.
- **R9. Tài khoản lai** (kể cả Kế toán + Đối tác): route mới trả 403 với câu sẵn có của chi tiết một bên. `GET /api/ledger` không đổi.

## Bài canh đã khai (không thêm tên nào vào danh sách ngoại lệ)

- `src/architecture.test.ts`: tệp `modules/billing/doi-tac-no-repo.ts` vào `STRICT` (chịu bài EXPLAIN). Siết.
- `src/route-access.test.ts`: thêm dòng ảnh chụp, 686 → 687 route. Cập nhật bắt buộc khi thêm route.
- `tests/audit/thung-rac-quet-khung.mjs`: route vào `PHAI_NHAY`; bài tĩnh đếm route dưới `/api/ledger` 16 → 17. Route mới ở nhóm «tính từ đơn, PHẢI lọc». Siết. (Ngày 25/12 có một lần lưu thử đưa route vào danh sách ngoại lệ; đã hoàn lại sau khi chủ quyết «Không tính».)
- `tests/audit/thung-rac-ho-so-khung.mjs`: route vào `KHONG_VOI_TOI_HO_SO` kèm lý do cấu trúc (hồ sơ còn là bên đặt của đơn chưa xoá thì lệnh Xoá bị chặn). **Đây KHÔNG phải siết** (sửa lời theo người kiểm độc lập ở V7): là một lời xếp loại tay, miễn cho route này việc chứng minh bài quét hồ sơ «với tới» nó; phép dò dấu vết sau khi xoá vẫn chạy trên route. Người kiểm đã đối chiếu lý do với mã (`DEM_DON_GAN_HO_SO`) và thấy đúng; gỡ dòng này thì bài quét hồ sơ đỏ.
- `scripts/thoi-gian-test.json`: thêm số đo của năm tệp kiểm mới. Bài «bảng giây» đòi ít nhất 90 % tệp kiểm có số đo; năm tệp mới kéo tỷ lệ xuống 89,7 % nên bài đỏ. Số ghi vào là số đo trên MÁY PHIÊN (0,2 đến 4,3 giây), không phải số của GitHub: máy phiên không tải được tệp kết quả của lượt kiểm trên GitHub (mạng của phiên chặn máy chủ lưu tệp). Lượt kiểm đầu trên GitHub nên chép lại số thật.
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

## Kiểm cuối (V7, 24/12/2026)

**Người kiểm độc lập (chỉ đọc, trên `6ce9abe`): «đạt có điều kiện».** Số tiền và quyền đúng: ba số lấy thẳng từ Phiếu, chỉ cộng ở luật thuần, khách lẻ không vào bốn ô tổng, trình duyệt không cộng trừ tiền; họ tự dựng một ca qua route thật (quá hạn 900.000, ân hạn 500.000, cần trả lại 100.000) và khớp tính tay; tự làm lại phép gỡ kiểm quyền trên bản sao (đỏ rồi xanh). Phát hiện và cách xử lý:

| Phát hiện | Xử lý |
|---|---|
| Nặng: đơn Thùng rác làm trái đặc tả đã duyệt, chưa có lời chủ. Lý do ADR có cơ sở nhưng không kín (ADR-0238 Đ1 vẫn cho Sổ công nợ hiện «Đơn đã xoá»; nợ Trả sau vẫn tính đơn đã xoá). Hệ quả: đơn thanh toán ngay chưa thu đồng nào không có dòng sổ, xoá đi thì nợ không còn ở thẻ nào; đơn «chưa có tiền» thì người được cấp «Quyền xoá» xoá được. Người thi công đáng lẽ phải dừng và hỏi | **Chờ chủ** (câu 4). Người thi công nhận: đã nêu với chủ ngay khi bài quét đỏ và làm tiếp theo ADR, nhưng chưa dừng phần việc này để chờ lời chủ |
| Vừa: khoản chờ bị cắt ở 200 (dùng lại danh sách hàng chờ có `LIMIT 200`) | **Đã sửa:** câu đọc riêng `remittances_pending_by_orders` cộng theo từng đơn, không trần; bài «khoản chờ KHÔNG bị cắt ở 200» đỏ trước (200.000 thay vì 205.000), xanh sau |
| Vừa: hai gạch của mục 3 chưa có bài khoá (đơn thiếu mức hoa hồng; đơn đứng tên tổ chức) | **Đã thêm** hai bài route. Bài thiếu mức đã thấy chặn thật: đổi cờ thành `false` thì đỏ |
| Nhẹ: chỉ còn khách lẻ nợ thì câu trống sai | **Đã sửa:** không đối tác nào nợ thì ghi đúng câu của đặc tả |
| Nhẹ: nút «Khách lẻ» chỉ in tổng nợ, không in phần cần trả lại | Chưa sửa: nút chỉ đủ chỗ cho một số; phần cần trả lại hiện ở từng hàng |
| Nhẹ: «ngày đi gần nhất» là tự diễn giải (R8); bên chỉ có phần cần trả lại có thể đứng trên bên đang nợ | Giữ đúng thứ tự của đặc tả, không thêm tiêu chí; ghi vào «Chờ chủ» câu 6 |
| Nhẹ: sổ ghi quá «đều theo hướng siết» | **Đã sửa lời** ở mục «Bài canh đã khai» |
| Nhẹ: chưa có kịch bản thử đầu-cuối (`tests/e2e`) cho route mới | **Chưa làm:** bộ thử đầu-cuối có đăng nhập không chạy được trên máy phiên (bước xác minh đăng nhập cần mạng ngoài, máy chủ trả 503); không viết kịch bản mà không chạy được. Route đã có bài route trên máy chủ thật và kịch bản Chrome đi qua HTTP thật |
| Nhẹ: bảng màn của tài liệu thiết kế thiếu câu «tài khoản giữ quyền Đối tác không có thẻ mới» | **Đã thêm** |

**Người đánh giá giao diện (chỉ đọc, khổ 390 và 1280, máy đo + ảnh kịch bản): thẻ mới không có phát hiện mức nặng.** Một phát hiện nặng ở thẻ «Tiền đang giữ» là lỗi CÓ SẴN, không do lần sửa này: liên kết «Khoá sổ tháng ›» ở khổ 390 chỉ cao 18 (dưới 44), **không sửa ở việc này** (ngoài phạm vi), ghi cho chủ. Điểm nhỏ đã sửa: dòng «trong đó … chờ Kế toán xác nhận» nay đứng sau con số nó nói tới (hàng, thẻ con, ô bảng) và không lặp ở tóm tắt chi tiết; bốn ô tổng chia đều bề ngang và thẳng hàng (biến thể mới `data-o="deu"` của dải số); số ở ô chiều ngược của bảng thẳng hàng với hai số cạnh; ô tìm ẩn khi thẻ chưa có số. Điểm nhỏ chưa sửa: thẻ mới ở điện thoại không có lối sang Khoá sổ tháng; hàng chỉ có đơn trả sau lặp cùng một số («1 đơn · 300.000 ₫ · trong đó trả sau 300.000 ₫», giữ để khớp ví dụ 8); trạng thái rỗng không có lối đi tiếp (đúng câu đặc tả); «Công ty» và «công ty» trong câu dẫn của thẻ cũ (câu mới chép nguyên văn đặc tả, câu cũ không đổi); liên kết mã đơn ở thẻ con thấp hơn 44. Chưa chấm được bằng máy: trạng thái có dữ liệu (máy đo chỉ tới trạng thái rỗng), tên dài, hơn 50 đối tác, khối rộng từ 1040.

**Lệnh và kết quả sau khi sửa:** ghi ở báo cáo `docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac-ket-qua.md`.

## Sửa sau lượt kiểm kế hoạch (25/12/2026)

**Nguồn.** Kế hoạch tôi nhận trong lời giao việc là bản TRƯỚC lượt kiểm độc lập của phiên lập kế hoạch (phiên điều phối «Tách biệt hai luồng thanh toán A/B»). Sáng 25/12 phiên đó nhắn sang mục thêm sau lượt kiểm, tên «Sửa sau lượt kiểm kế hoạch (24/12/2026) — thắng các dòng phía trên khi lệch», mười điểm, kèm câu SQL và hàm của bản phần 1 viết dở bên đó. Đây là tin giữa hai phiên, **chưa qua tay chủ**: tôi đối chiếu từng điểm với mã và đặc tả đã duyệt rồi mới làm; điểm nào không khớp đặc tả thì không làm.

| # | Điểm của lượt kiểm kế hoạch | Bản này |
|---|---|---|
| 1 | Giữ dòng theo từng đơn, kèm người lập; «ngày đi gần nhất» = ngày đi sớm nhất trong các đơn còn nợ chưa đi, mọi đơn còn nợ đều đã đi thì ngày muộn nhất | **Đã sửa.** `donNoDoiTac` (`src/modules/billing/doi-tac-no.ts`) trả từng đơn kèm `nguoiLapId`; thân trả cho Kế toán dựng từng trường nên không mang mã người lập (bài luật «Đầu ra cho màn KHÔNG mang mã người lập», bài route tổ chức). Hàm thuần `ngayDiGanNhat` thay R8; ba bài luật đỏ trước (cách cũ ra 20/12, 10/12 và ngày của đơn cần trả lại), xanh sau. Hệ quả: bên chỉ có phần cần trả lại không có ngày nên đứng sau bên đang nợ (điểm nhẹ của người kiểm V7) |
| 2 | «Khách lẻ» không mượn vị từ phí đưa đón; đọc `v_pty_open_role` đúng định nghĩa | **Đã sửa, thay R2.** Cờ `chi_khach_le` nằm ngay trong câu `doi_tac_no_orders`: đang mở «Khách lẻ» và không mở loại đối tác nào khác, «loại đối tác» theo định nghĩa billing đang dùng cho hạn mức và «Duyệt trả sau» (nhóm EXTERNAL, hoặc nhóm OTHER có nhãn đối tác). Chỗ khác với cách cũ, đã có bài đỏ trước: hồ sơ «Khách lẻ» mang thêm loại không nằm trong danh sách được hưởng (tài xế đối tác) hoặc loại đã bị tắt hưởng nay về nhóm đối tác. Hàm `benDatChiKhachLe` và tệp kiểm của nó ở `orders` đã gỡ; hai tệp của `orders` trở lại đúng bản chính |
| 3 | Đơn trong Thùng rác: nội bộ thấy «mã · Đơn đã xoá», không có nút «Mở Phiếu» | **Không áp dụng:** chủ quyết ngày 25/12 «Không tính», đơn đã xoá không vào thẻ (mục «Đơn trong Thùng rác») |
| 4 | Số chờ không lấy từ `tranNop`; lấy từ khoản nộp chờ | Đã đúng từ V7 (câu riêng `remittances_pending_by_orders`, không trần 200) |
| 5 | Quá hạn dùng `quaHan`; ân hạn và «chờ vé» thuộc «Trả sau trong hạn» | Đã đúng (R5) |
| 6 | Ví dụ 3 chỉ đúng trước bước «Đối tác đã trả đủ»; bài kiểm ghim trước bước đó | Đã đúng: kịch bản Chrome dựng ví dụ 3 qua route thật và không bấm bước «Đối tác đã trả đủ» cho đơn của B; bài luật ghim số. Chưa thêm bài route riêng cho hai thẻ ngược chiều |
| 7 | Ví dụ 8: dữ liệu so không có đơn «Hoàn thành» còn nợ; thêm một ca chứng minh chỗ khác | Nửa đầu đã đúng (R4). **Chưa làm** ca chứng minh chỗ khác: chưa tìm được đường thật dựng đơn «Hoàn thành» mà còn nợ trả sau |
| 8 | Khai route ở các bài canh, tài liệu, sổ hàng rào | Đã làm từ V3, V6 |
| 9 | Đo trước rồi mới quyết đổi đường đọc khoản khai | Đã làm ở V4. Số đo lại sau lượt sửa này: 100 mili giây (125, 100, 133) cho 550 đơn hiện, **23 câu** (bớt một câu vì cờ «Khách lẻ» nằm trong câu đọc đơn) |
| 10 | Chữ chỉ lấy từ đặc tả, bảng tham chiếu, mã | Đã đúng (R6) |

Thêm: bài route «đơn của thành viên tổ chức» nay đi đường thật (thành viên soạn thay mặt tổ chức, gửi người quản lý, người quản lý «Gửi đơn»), thay cho dữ liệu chèn tay.

## Đơn trong Thùng rác: chủ quyết «Không tính» (25/12/2026)

**Kết cục: đơn trong Thùng rác KHÔNG vào thẻ** (R1 giữ nguyên), theo lời chủ: chủ gõ «Không tính» trong phiên thi công ngày 25/12/2026, trả lời câu «Đơn đã xoá mà đối tác còn nợ: bạn cho tính và hiện ở thẻ «Đối tác nợ» chứ?». Hai lựa chọn đã trình kèm mặt trái của từng cái; chủ chọn «Không tính».

**Lịch sử ngắn, để người sau khỏi làm lại:**
- 24/12: bản thi công đầu không tính đơn đã xoá (theo hai quyết định 0165, 0238), trái gạch «Đơn trong Thùng rác vẫn tính» của đặc tả; người kiểm độc lập V7 xếp việc tự làm trái đặc tả là mức nặng, cần lời chủ.
- 25/12 sáng: phiên điều phối báo chủ đã trả lời «ok theo khuyến nghị» (khuyến nghị đã trình là «có tính»). Tôi cho một phiên phụ chỉ đọc mở nhật ký phiên đó để kiểm: câu của chủ có thật, nhưng bản tóm tắt mà chủ trả lời không nhắc riêng câu Thùng rác. Tôi làm thử «có tính» ở một lần lưu riêng (`d523555`): câu đọc thôi lọc Thùng rác, dòng mang «mã · Đơn đã xoá», không «Mở Phiếu», một tên ngoại lệ mới ở bài quét đơn đã xoá (nới hàng rào) kèm tên ở danh sách «số giữ nguyên khi xoá», bên đặt đã xoá thì rời thẻ. Hai lượt kiểm độc lập và một lượt đánh giá giao diện đã soát bản đó (mục «Kiểm lại ngày 25/12»).
- 25/12, sau khi tôi hỏi thẳng một câu: chủ trả lời «Không tính». **Đã hoàn lại nguyên lần lưu `d523555`** (`git revert`): mã, bài kiểm, hai bài quét Thùng rác, kịch bản Chrome, hai luật CSS và dòng nhật ký thay đổi của nó đều trở về như trước. Không còn tên ngoại lệ nào mới ở hai bài quét Thùng rác: route ở nhóm «tính từ đơn, PHẢI lọc» như ngày 24/12.

**Hệ quả của cách đã chọn, chủ đã được nêu trước khi chọn:** đơn thanh toán ngay chưa thu đồng nào không có dòng sổ, nên bị xoá thì khoản nợ của nó không hiện ở thẻ nào; khôi phục đơn thì hiện lại. Với đối tác trả sau có đơn đã xoá còn nợ, dòng «trong đó trả sau» của thẻ nhỏ hơn «Đang nợ» ở màn Hạn mức trả sau (màn đó vẫn tính đơn đã xoá theo lựa chọn C2 của chủ ngày 1/12).

**Còn lại cho chủ:** đặc tả đã duyệt vẫn ghi «Đơn trong Thùng rác vẫn tính» (mục 3, 7). AI không sửa đặc tả đã duyệt; chỗ lệch này ghi ở `docs/SYSTEM-DESIGN.md` §16 để chủ ghi một dòng lịch sử vào đặc tả. Phần 1b («đối tác tự xem») dùng chung hàm `donNoDoiTac` nên cũng không tính đơn đã xoá, trừ khi chủ nói khác cho phần đó.

## Kiểm lại ngày 25/12 (trên lần lưu «đơn trong Thùng rác vẫn tính», lúc kiểm mang mã `ae9e703`)

> **Đọc mục này như lịch sử.** Sau các lượt kiểm dưới đây chủ quyết «Không tính» và lần lưu «đơn trong Thùng rác vẫn tính» đã được hoàn lại. Vì vậy các phát hiện về đơn đã xoá, chỗ nới bài canh, `SO_GIU_NGUYEN`, bên đặt đã xoá, dòng nhật ký thay đổi và hai điểm giao diện của dòng «Đơn đã xoá» KHÔNG còn áp dụng cho mã hiện tại. Phần còn giá trị: xác nhận về tiền, quyền, «Khách lẻ», «ngày đi gần nhất», mã người lập không lọt ra thân; hai bài khoá mới («nhãn đối tác», «ranh nửa đêm»); và lỗi có sẵn về vùng chạm của liên kết mã đơn trên điện thoại. Bản sau khi hoàn lại chưa qua một lượt kiểm độc lập riêng: nó là bản đã được kiểm trừ đi đúng một lần lưu, và đã chạy lại các bài kiểm (xem báo cáo).

**Người kiểm độc lập (chỉ đọc), lượt hai: «đạt có điều kiện».** Phủ mọi lần lưu sau lượt đầu (`9512536`, `34ace2b`, `50f0622`, `ae9e703`). Họ xác nhận: tiền đúng (tự dựng ca 5 đơn được tính, 1 đơn «Hoàn thành», 1 khách lẻ qua route thật, khớp tính tay; ba số từng đơn bằng Phiếu; không có công thức tiền thứ hai, trình duyệt không cộng trừ); «Khách lẻ» đúng nghĩa; mã người lập và hai cờ nội bộ không lọt ra thân; xoá 4 đơn thì mọi số, tổng, khoản chờ, thứ tự y nguyên; cột «Còn thu», Phiếu, «Còn thiếu tiền», `GET /api/ledger` không đổi hành vi; sửa cố ý 14 chỗ thì 12 chỗ làm bài đỏ. Lệnh họ chạy: kiểm kiểu 0 lỗi; bốn tệp của thẻ 40/40; bốn tệp quét Thùng rác 52/52; bảy tệp canh 148/148. Phát hiện và cách xử lý:

| Phát hiện | Xử lý |
|---|---|
| Nặng: báo cáo kết quả còn nói ngược mã (viết ngày 24/12, chưa sửa) | **Đã viết lại** (bản 2 của báo cáo) |
| Nặng: hai chỗ nới hàng rào chưa được chủ duyệt đủ; riêng việc hiện tên bên đặt đã xoá thì chủ chưa hề được hỏi, và lý do ghi ở bài quét hồ sơ («sổ tiền») không đúng | **Đã thu hẹp còn một chỗ nới:** bên đặt đã xoá nay rời thẻ, bài quét hồ sơ không thêm ngoại lệ. Chỗ nới còn lại (bài quét đơn) ghi rõ ở mọi nơi là CHƯA được chủ duyệt riêng và cần dòng bổ sung cho hai quyết định 0165, 0238 |
| Vừa: có cách hẹp hơn, là thêm route vào `SO_GIU_NGUYEN` | **Đã thêm** (siết); bốn tệp quét 52/52 |
| Vừa: nhánh «nhóm OTHER có nhãn đối tác» của luật «Khách lẻ» không có bài khoá | **Đã thêm** ca tạo loại đối tác qua đường thật; bỏ nhánh đó thì bài đỏ, hoàn nguyên thì xanh |
| Vừa: khoản của đơn đã xoá không thu được trong Nền tảng nếu không khôi phục đơn | Không sửa mã (đúng luật Thùng rác hiện có). **Ghi cho chủ** ở mục «Đơn trong Thùng rác», ở báo cáo và trong dòng nhật ký thay đổi |
| Nhẹ: chú thích bài route nói quá lời chủ | **Đã sửa** (thêm «chủ chưa gõ riêng») |
| Nhẹ: không bài nào khoá «hôm nay» theo giờ Việt Nam | **Đã thêm**: «hôm nay» nay tính ngay trong luật thuần từ mốc giờ; bài mới đỏ khi đổi sang cắt chuỗi UTC |
| Nhẹ: sổ còn chỗ cũ (R4, dòng V1, 20/20); sổ hàng rào ghi «ba bài» / «bốn bài» | **Đã sửa** |
| Nhẹ: bên mà mọi đơn đã đi từ lâu đứng trên bên đi ngày mai | Giữ: đúng mục «Sửa sau lượt kiểm kế hoạch» điểm 1. Ghi cho chủ ở báo cáo |
| Nhẹ: mục nhật ký thay đổi không nói đơn đã xoá vẫn tính | **Đã thêm** một dòng |

**Người đánh giá giao diện (chỉ đọc), lượt hai, chỉ chấm dòng của đơn đã xoá:** không có phát hiện mức nặng do lần sửa này. Họ tự dựng ca một đối tác có cả đơn còn sống lẫn đơn đã xoá ở bốn khổ (360, 390, 1024, 1280). Phát hiện và cách xử lý:

| Phát hiện | Xử lý |
|---|---|
| Vừa: ở khổ 1024 (dòng thẻ có nút nằm bên) cột số của dòng có nút và dòng không nút lệch nhau (860 so với 976) | **Đã sửa:** nút «Mở Phiếu» ở dòng thẻ luôn nằm dưới (biến thể mới `data-nut-xuong="luon"` của khung). Chạy lại kịch bản của người đánh giá: mép số của hai loại dòng trùng nhau ở cả bốn khổ (1024: 976 và 976) |
| Nhẹ: ở khổ 1280 nhãn gãy thành «… · Đơn đã» / «xoá» | **Đã sửa:** ô mã của đơn đã xoá đứng trong bảng không ngắt dòng (luật chung của khung, không nhắc tên màn) |
| Nặng, có sẵn từ V5: liên kết mã đơn ở dòng thẻ chỉ cao 20 (dưới 44) | **Chưa sửa.** Liên kết này là ô mã đơn dùng chung `oMaDon` của nhiều màn; sửa riêng một màn sẽ lệch khuôn, sửa chung là việc khác. Dòng còn có nút «Mở Phiếu» đủ cỡ |
| Nhẹ, có sẵn ở thẻ «Tiền đang giữ»: mã của đơn đã xoá vẫn là liên kết, chữ «Đơn đã xoá» nằm dòng dưới | Không sửa ở việc này (ngoài phạm vi); ghi cho chủ |
| Điều chủ nên biết: đặc tả ghi «thay mã đơn», màn hiện cả mã lẫn chữ | Ghi cho chủ ở báo cáo |

**Người kiểm độc lập soát lại phần sửa (lượt ba, chỉ đọc, trên `59bc429`): «đạt có điều kiện».** Mã và bài kiểm đã sửa đúng, không thấy lỗi mới làm sai số. Họ xác nhận: bỏ bên đặt đã xoá không bỏ nhầm bên đặt còn sống (view Thùng rác của hồ sơ gồm hồ sơ đã xoá và hồ sơ phụ đã gộp vào nó; lệnh Xoá đếm đơn chưa xoá trên cả tập đó; ca gộp họ chỉ đọc mã, chưa chạy riêng); bốn ô tổng, nhóm khách lẻ và danh sách cộng từ cùng một tập; `SO_GIU_NGUYEN`, bài «nhãn đối tác», bài «ranh nửa đêm» đều đỏ khi sửa cố ý. Lệnh họ chạy trên bản chép của `59bc429`: kiểm kiểu 0 lỗi; bốn tệp của thẻ 41/41; bốn tệp quét Thùng rác 52/52; mười tệp canh 181/181. Điều kiện còn lại đều là chữ, đã xử lý ở các lần lưu sau đó:

| Phát hiện lượt ba | Xử lý |
|---|---|
| Vừa: sổ ghi «đã viết lại báo cáo» khi báo cáo chưa có trong lần lưu được kiểm | Báo cáo bản 2 nằm ở lần lưu ngay sau; từ đó câu này đúng |
| Vừa: đếm sai «năm bài Thùng rác» (thật là bốn: route 2, tầng đọc 1, luật 1) | **Đã sửa** ở sổ hàng rào, sổ này và thông điệp lần lưu |
| Vừa: ca khoản nợ biến mất khi xoá cả đơn lẫn bên đặt phải nói rõ hơn cho chủ, kèm chỗ khác với nợ trả sau và việc người có «Quyền xoá» cũng làm được | **Đã ghi** ở mục «Đơn trong Thùng rác», `docs/SYSTEM-DESIGN.md` §16 và báo cáo (mục 6, câu 1) |
| Nhẹ: dòng nhật ký thay đổi không đúng khi đối tác cũng đã bị xoá | **Đã sửa** câu chữ (trong trần 160 ký tự của bài canh) |

Họ chưa kiểm: `npm test` trọn bộ, kịch bản Chrome, hai chỗ sửa giao diện (chỉ đọc CSS). Luật không ngắt dòng `.bang [data-don-da-xoa]` áp cho mọi bảng của khung có ô mã đơn chung; tôi đã tra: hôm nay chưa bảng nào khác dùng ô đó (các nơi khác dùng nó trong danh sách dòng), nên chưa màn nào khác đổi.

## Chờ chủ

1. Bài Hướng dẫn Kế toán đã chạm trần: cắt chữ cũ (người thi công đề xuất đoạn cắt), hay chưa thêm mục lần này, hay nới trần.
2. Đơn trả sau đã qua hạn trả mà còn ân hạn: «Trả sau trong hạn» (đang làm) hay «Quá hạn».
3. Đơn «Trả lúc check-in»: «Thanh toán ngay chưa trả» (đang làm) hay cách khác.
4. (Đã đóng 25/12: chủ quyết «Không tính». Đơn trong Thùng rác không vào thẻ; lần lưu làm thử «có tính» đã hoàn lại.)
5. Tệp bản nghiên cứu để hoàn tất V0.
6. (Đã đóng 25/12: «ngày đi gần nhất» làm theo mục «Sửa sau lượt kiểm kế hoạch» điểm 1.)

## Đưa lên nền 3.120, thành bản 3.121 (26/12/2026; người thi công ghi, CHƯA có người kiểm độc lập)

Phiên trên máy của chủ, nhánh `claude/the-doi-tac-no-3121` từ `8bd61fb16` (bản 3.120 đang chạy thật), gộp nguyên lịch sử nhánh `the-doi-tac-no` (`1a28e656e`). Không migration, không ô quyền mới, không đổi công thức tiền nào.

**Đổi so với mã cũ:**
- Phần chờ Kế toán của thẻ nay gồm cả tiền mặt nhân viên thu hộ đang chờ (`PhieuCongNo.nhanVienCho`, ADR-0287).
- Từng đơn có thêm dòng «Tour Đảo đã trả lại đối tác» (ADR-0283 Đ7) và «Tour Đảo hoàn cho khách nhiều hơn đã thu», cùng hàm chữ với Phiếu; thiếu hai dòng này thì ba số không cộng ra Công nợ còn lại.
- Ghi «Công ty trả» ở thẻ «Tiền đang giữ» (nút có từ 3.120) thì thẻ «Đối tác nợ» đọc lại số ở lần mở tới.
- Phiếu: chỉ đơn theo cách cũ đổi «Tour Đảo nợ đại lý» thành «Tour Đảo cần trả lại đối tác»; đơn theo cách ghi sổ mới giữ «Tour Đảo nợ lại đối tác» của 3.120.

**Ruling (chọn theo khuyến nghị, chủ bác được):**
- **R10.** Tiền mặt nhân viên chờ tính là «chờ Kế toán xác nhận» trên thẻ và ở nút lọc «Có khoản chờ». Lý do: QR của Phiếu đã trừ số này (ADR-0287 mục 4); không ghi thì Kế toán gọi đòi cả số khách đã đưa. Thay một phần R7; khoản «Công ty thu» chờ đối chiếu vẫn không hiện.
- **R11.** Thẻ gọi chiều ngược bằng một tên «Tour Đảo cần trả lại đối tác» cho cả hai loại đơn, như danh sách Đơn hàng và Trang chủ ở 3.120. Mở Phiếu của đơn theo cách ghi sổ mới thì thấy «Tour Đảo nợ lại đối tác».
- **R12.** Giữ đúng đặc tả: đơn đã «Hoàn thành» không vào thẻ. Hệ quả mới ở cách ghi sổ mới: Kế toán điều chỉnh tăng nợ SAU «Hoàn thành» thì khoản đó chỉ có ở thẻ «Tiền đang giữ», nhóm «Đối tác nợ theo sổ». Xem «Chờ chủ» câu 7.

**Vì sao hai thẻ có thể ra hai số cho cùng một đối tác:** năm trường hợp ở `docs/SYSTEM-DESIGN.md`, đoạn Sổ công nợ; bốn trường hợp có bài khoá ở `src/the-doi-tac-no-so-moi.test.ts` (trường hợp huỷ, Thùng rác: phần thẻ có bài, phần sổ theo bài cũ).

**Bằng chứng đỏ trước xanh sau:** `src/the-doi-tac-no-so-moi.test.ts` chạy trên mã vừa gộp: 3 trên 11 bài đỏ đúng chỗ (tiền mặt chờ ra 0), sửa xong 11/11. `theKhopPhieu` chạy sau từng bước của mọi ca sổ vàng cách ghi sổ mới.

**Bảy phép phá có chủ ý:** đều đỏ, đã hoàn nguyên; số bài đỏ từng phép ở `docs/SO-HANG-RAO.md` (dòng cuối).

**Kịch bản Chrome của thẻ:** thêm năm bước cho cách ghi sổ mới, 25/25 ở khổ 390 và 1280. Xem ảnh thấy ở 1280 mã đơn và ngày đi bị bẻ giữa chừng vì dòng «đã trả lại» chiếm chỗ; đã sửa bằng biến thể bảng `data-chu-phu="xuong"` (`public/app.css`), chạy lại đạt.

**Kết quả kiểm (26/12/2026, máy của chủ):** `npm run typecheck` 0 lỗi; `npm test` 13.207 bài, 13.203 đạt, 0 đỏ, 4 bài «để sau» có sẵn, kèm bài đo giờ hook 1/1; e2e 11 bộ xanh (so-luong-a-vi-du nay so thẻ với Phiếu, cong-no-dai-ly, khoan-nop, khoan-nop-thay, so-tien, tra-sau, thung-rac, tien-khach-tren-don, tach-nhiem-vu, khoa-thang, pwa); kịch bản Chrome: thẻ 25/25, `so-cong-no-so-moi-smoke` 12/12, `so-cong-no-nop-truoc-smoke` 8/8 (lượt đầu đứt kết nối với máy chủ thử lúc dựng dữ liệu, chạy lại đạt). Chưa chạy: đủ bộ e2e, iPhone thật, dữ liệu thật.

**Sự cố trong phiên:** lệnh gộp đầu tiên chạy nhầm ở worktree `so-luong-a` (đứng sai thư mục), để lại một lần gộp dở, chưa lưu. Móc chặn lệnh huỷ gộp nên người thi công không tự hoàn tác, đã báo phiên điều phối ngay lúc đó; cuối phiên worktree đó đã sạch trở lại (người khác hoàn tác).

**Chờ chủ, thêm:**
7. Đơn đã «Hoàn thành» mà có điều chỉnh làm đối tác nợ thêm: để như đặc tả (chỉ thấy ở «Đối tác nợ theo sổ»; khuyến nghị cho bản này), hay cho vào thẻ «Đối tác nợ».

**Đã đóng:** câu 1 (bài Hướng dẫn Kế toán): chủ chọn «Để làm sau».

## Sửa sau hai lượt kiểm độc lập bản 3.121 (26/12/2026; người thi công ghi)

Điều phối chuyển phát hiện của người kiểm và người đánh giá giao diện. Lỗi «Công ty trả» ở đơn cách cũ đã chốt sửa ở mục riêng bên dưới, sau khi chủ đồng ý.

| Phát hiện | Xử lý |
|---|---|
| Nặng (M2): ô tổng đè chữ khi số lớn | Khuôn dải số tiền của hai thẻ: ô không bao giờ hẹp hơn con số, hết chỗ thì xuống hàng. Bước đo trong kịch bản Chrome: 320, 360, 390, 430, 768, 1280, tới 9.999.999.999 ₫ |
| Màn khác dùng cùng khuôn dải số: chỉ có Điều phối | Đo thấy lỗi có sẵn: chữ phụ dài («2 sắp tới hạn chốt · 1 quá hạn chốt») đè ô bên cạnh ở cả năm khổ đo. Đã cho chữ phụ xuống dòng ở khuôn chung; đo lại 360, 390, 430, 768, 1280 không còn đè |
| Nặng (S8): số nợ không thẳng cột | Hàng hai cột ở mọi khổ (`data-hang-so`): tên, số nợ thẳng mép phải; chữ khác xuống dòng phụ |
| Nặng (S10): không nói vì sao hai thẻ khác số | Mỗi thẻ một câu (`CAU_KHAC_THE`) |
| Tiền: «Công ty thu» chờ đối chiếu không hiện là chờ | Cộng `congTyCho`. Đảo ruling R7 ở điểm này |
| Tiền: không biết tiền đang ở người của đối tác | Ghi chú ở hàng và ở đơn, không tên |
| Ô nợ không nói phần đang chờ | Máy chủ gửi `tong.cho`; ba ô nợ ghi «trong đó … chờ Kế toán xác nhận» |
| «trong đó trả sau» lặp tổng; chưa nói cách xếp; «Khách lẻ» lệch ô tổng; nút «Mở Phiếu» trùng tên khi đọc; mất tiêu điểm bàn phím; đổi thẻ mất đối tác; ba số khác thứ tự; tên không dấu cách | Đã sửa cả tám; kịch bản Chrome kiểm từng điểm |
| Chú thích «trả sau» bằng «Đang nợ» sai ở hai ca | Đã sửa chú thích; hai ca ghi ở SYSTEM-DESIGN |
| `src/modules/dang-ky/duyet-route.test.ts` đỏ oan khi mã ngẫu nhiên chứa «0912» | Soát trên chuỗi đã bỏ UUID, kèm ca chứng minh vẫn bắt số điện thoại thật |

**Kết quả kiểm:** typecheck 0 lỗi; `npm test` 13.213 bài, 13.209 đạt, 0 đỏ, 4 bài «để sau» có sẵn; e2e 11 bộ xanh; kịch bản Chrome của thẻ 33/33 (sau phần ADR-0290: 35/35), `so-cong-no-so-moi-smoke` 12/12, `so-cong-no-nop-truoc-smoke` 8/8. Đỏ trước xanh sau: bỏ `congTyCho` hoặc `phiaDoiTacGiu` khỏi thẻ thì bài đỏ; chèn số điện thoại vào nhật ký thật thì bài duyệt phiếu đăng ký đỏ.

## Phiếu của đơn cách cũ trừ khoản «Công ty trả» (ADR-0290; 26/12/2026; người thi công ghi, CHƯA có người kiểm độc lập)

Lời chủ và phạm vi: ADR-0290. Sửa ở `rules.ts` (`congTyTraDonCu`, `traChuaTinh`, phép đi từng dòng dùng chung với `soSauChot`) và `congNoNhieuDon`; không màn nào có công thức riêng.

- **Đỏ trước:** bảy bài đầu của `src/cong-ty-tra-don-cach-cu.test.ts` đỏ cả bảy trên mã trước khi sửa; sửa xong xanh, không đổi kỳ vọng nào của sổ vàng hay của mẫu «đơn dấu 0».
- **Trọng tài là sổ:** phép thử ngẫu nhiên chạy lệnh thật (hướng dẫn viên thu, đối tác nộp, khách trả đối tác, quầy, hoàn khách, bớt khách, chốt, trả, huỷ lần trả, điều chỉnh hoa hồng có duyệt, phí đưa đón). Chín hạt giống, mỗi hạt 288 đơn: Phiếu = sổ ở mọi bước sau chốt.
- **So hai bản mã:** cùng lượt đó, mọi trường của đơn chưa có «Công ty trả» và của đơn theo cách ghi sổ mới y nguyên bản 3.120 (`8bd61fb16`), khoảng 2.000 lần so mỗi hạt. Chạy lại: `git archive 8bd61fb16 src | tar -x -C <thư mục>` rồi `SO_BAN_CU=<thư mục>/src SO_VONG=8 HAT_GIONG=<số> node --test src/cong-ty-tra-don-cach-cu.test.ts`.
- **Ba phép phá:** bỏ phần mất, cộng đôi, để giá vốn vào Phiếu ⇒ đều đỏ; hoàn nguyên.
- **Rà nơi đọc số nợ:** đổi ở Phiếu (cả ảnh gửi đối tác), trang đơn, «Còn thu», thẻ «Đối tác nợ». Cửa mở vé, hạn mức, trần nộp, QR, nhắc hạn, cổng huỷ chỉ xét số dương: không đổi lúc trả xong, chỉ đúng hơn khi nợ tăng lại sau lần trả. «Hoàn thành», Sổ công nợ, khoá sổ tháng đọc sổ: không đổi.
- **Không áp:** tiền trả ghi bằng yêu cầu điều chỉnh (câu còn mở của ADR-0290).
- **Kết quả kiểm trên `dad0f50d5`:** typecheck 0 lỗi; `npm test` 13.223 bài, 13.219 đạt, 0 đỏ, 4 bài «để sau». Trên `905761fe5`: e2e 11 bộ xanh, kịch bản Chrome của thẻ 35/35, `so-cong-no-so-moi-smoke` 12/12; `so-cong-no-nop-truoc-smoke` hai lượt đầu đứt kết nối với máy chủ thử lúc dựng dữ liệu (cùng dòng 47), lượt ba 8/8. Lệnh `bang-don-cong-ty-tra` chạy được với `--db local`; chưa ai chạy trên bản chạy thật.

## Lượt kiểm tiền thứ hai: KHÔNG ĐẠT, đã sửa (26/12/2026; nhánh `claude/the-doi-tac-no-3122`; người thi công ghi, CHƯA có người kiểm độc lập lại)

Mục «Phiếu của đơn cách cũ trừ khoản «Công ty trả»» ở trên tả bản đầu; chỗ nào khác mục này thì mục này đúng.

- **Lỗi nặng do bản đầu sinh ra:** đơn có điều chỉnh «Tiền chưa nộp về công ty» rồi trả lại đối tác thì Phiếu quay ra đòi đối tác đúng số vừa trả, kèm mã QR. Hàm `traChuaTinh` suy phần mất từ khoản nộp ròng với mốc 0, trong khi phần công thức thấy còn tuỳ tiền đối tác đang giữ. Phép thử ngẫu nhiên lúc đó chỉ điều chỉnh hoa hồng nên không gặp.
- **Cách sửa:** bỏ `traChuaTinh`; `soCongThucKhongThay` đo thẳng hiệu giữa số dư sổ của bên đặt và phần công thức đã đưa vào. Gợi ý «tính công thức cũ trên tập dòng đã bỏ lần trả rồi cộng lại» đã xét trên giấy: đúng ca 1, 2 nhưng ca 3 (đã trả rồi điều chỉnh đối tác nợ thêm) vẫn mất phần điều chỉnh, nên không chọn.
- **Chủ đồng ý thêm «sửa luôn»:** trả lại bằng yêu cầu điều chỉnh Quyết toán cũng được trừ (ADR-0290 mục 2).
- **Bằng chứng:** ba ca của người kiểm và ca trả bằng điều chỉnh đỏ trước, xanh sau. Phép thử ngẫu nhiên thêm điều chỉnh mọi loại cả hai chiều và huỷ dòng điều chỉnh; mười hai hạt giống, mỗi hạt 288 đơn, Phiếu = sổ ở mọi đơn đã có lần trả; đơn chưa có lần trả nào và đơn cách mới y nguyên bản 3.120 (khoảng 2.300 lần so mỗi hạt).
- **Ngoài lời duyệt, không sửa:** đơn chưa có lần trả nào mà điều chỉnh «Tiền chưa nộp về công ty», «Hoàn khách», «Giảm giá do bên đặt chịu» sau bước chốt thì Phiếu khác sổ từ 3.120. Có bài ghim; câu còn mở của ADR-0290.
- **Giao diện lượt hai:** cột số có nhãn «Đối tác nợ» / «Cần trả lại»; lọc «Cần trả lại» hoặc đối tác không nợ gì thì số đậm là số cần trả; dòng phụ của ô «Quá hạn» hết đỏ; hai câu giải thích viết ngắn, đúng cho cả hai loại đơn.

## Gộp bản chính, thành bản 3.123 (26/12/2026)

- Gộp `origin/main` ở `26fff3731` (bản 3.122 đang chạy thật: «Xoá hẳn» đơn của 3.121, trang đơn của Đối tác theo ADR-0289). Các chỗ ghi «3.121», «3.122» cho thẻ ở những mục trên của sổ này là số tạm lúc đó; số phát hành là **3.123**.
- **«Xoá hẳn» đơn và thẻ:** `src/xoa-han-don-the-doi-tac-no.test.ts`, cho cả đơn cách cũ và cách mới. Đối tác có bốn đơn, xoá hẳn đơn đã có «Công ty trả» và đơn có khoản nộp chờ: hai đơn đó rời thẻ, Phiếu và sổ, hai đơn còn lại không đổi số nào, vẫn trả tiếp được; xoá đơn duy nhất thì đối tác rời cả hai thẻ, hạn mức hết nợ.
- **Trang đơn của Đối tác (ADR-0289) khi đơn đã có khoản trả lại:** tên nút chọn theo số nợ của Phiếu nên tự đúng: còn được trả lại hoặc đã trả hết ⇒ «Xem phiếu công nợ», không mã QR; nợ tăng lại sau lần trả ⇒ «Quét QR thanh toán» kèm mã. Có ba bước trong kịch bản Chrome của thẻ.
- **Kết quả kiểm ở `c0bfea4b4`** (người thi công chạy, CHƯA có người kiểm độc lập): typecheck 0; `npm test` 13.283 bài, 13.279 đạt, 0 đỏ, 4 việc để dành; e2e 18/18; Chrome thẻ 38 bước, sổ cách mới 12, nộp trước 8, đều đạt. Phép thử ngẫu nhiên 12 hạt, mỗi hạt so hai bản mã với đúng mã 3.122 đang chạy: đơn chưa có lần trả lại và đơn cách mới không đổi số nào; đơn đã có lần trả lại thì Phiếu bằng sổ.

## Lượt kiểm thứ ba (26/12/2026, trên `456aa1eec`)

- **Tiền (người kiểm độc lập): đạt có điều kiện**, điều kiện là chủ duyệt mục 4 và 6 của ADR-0290. Đơn đã có lần trả: 608 lượt đối chiếu, không lượt nào lệch sổ (không tính đối tác kiêm nhà cung cấp); 6.458 lượt đơn chưa có lần trả hoặc đơn cách mới y nguyên mã 3.122. `npm test` thoát 0. Các điểm để bản sau ghi ở «Câu còn mở» của ADR-0290.
- **Giao diện: đạt**, không còn mục Nặng; bốn kịch bản Chrome thoát 0. Ba điểm nhỏ để bản sau: «Đã thu» trên Phiếu và trang đơn khác nhau khi có điều chỉnh sau lần trả; khoảng cách trong hàng ở 390; dòng «Cần trả lại» của bảng tham chiếu còn ghi «chỉ dùng trên nút lọc».
- **Chủ duyệt** cả hai mục 4 và 6: «duyệt cả hai điểm, chạy trọn bộ kiểm luôn».
