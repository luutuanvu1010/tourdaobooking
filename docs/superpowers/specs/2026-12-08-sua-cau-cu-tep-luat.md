# Sửa câu đã cũ trong các tệp luật AI đọc: kết quả và phần chờ duyệt — 2026-12-08

Hồ sơ có ngày, viết xong đóng băng. Đây là việc 2 ở mục 6 của `2026-12-08-ra-soat-nen-mong-theo-anthropic-kernel-18-mwg.md`, làm theo đúng danh sách ở mục II.3 của hồ sơ đó. Người làm: phiên AI trên nhánh `claude/lucid-agnesi-04b7b4`, vai thi công, không tự nghiệm thu (Hiến pháp P15, N8). Bản chính lúc làm: `3f0349fcd`. Việc này không đổi nghĩa luật nào và không thêm luật mới: chỉ sửa câu mô tả hiện trạng đã sai, và thay danh sách dễ cũ bằng câu trỏ tới bài kiểm đang giữ danh sách đó.

## 1. Trang cho chủ dự án

Năm tệp đã được sửa trên nhánh và có hiệu lực khi bạn nhập nhánh vào bản chính: tệp luật gốc, tệp luật phần máy chủ, tệp luật giao diện, tờ khai Kernel 18 và Phần II của Hiến chương kiến trúc. Các câu nói danh mục «đồng bộ Google Sheet», danh sách module ghi thiếu, câu «ngoại lệ duy nhất» về xoá hẳn dữ liệu và câu «chưa có đường xoá đơn» đều đã đúng với mã hôm nay. Tệp luật gốc có thêm một chỗ nói rõ «Toàn quyền» trong các tệp luật chính là quyền mà màn hình nay ghi «Quản trị hệ thống».

Ba việc còn chờ bạn, vì luật chỉ cho bạn quyết:

1. **Phần I của Hiến chương kiến trúc.** Có 13 chỗ đã cũ, phần lớn ở bảng ghi hiện trạng cuối Phần I. Mười một chỗ là sửa câu. Hai chỗ có chữ thêm: một dòng mới dưới tiêu đề bảng, nói bảng có thể cũ và chỉ nơi ghi hiện trạng sát nhất, và một vế ghi ngày sửa ở đầu tệp. Tôi soạn sẵn chữ mới ở mục 3 và chưa ghi vào tệp. Bạn nói «Duyệt Phần I» thì tôi ghi.
2. **ADR-0160** (ba khung đối chiếu) còn ghi «đề xuất», dù nội dung đã ở bản chính từ 24/11 và chính ADR đó viết «nhập vào bản chính là duyệt». Bạn nói «Duyệt ADR-0160» thì tôi đổi dòng trạng thái và mục lục.
3. **Dòng 12 của tờ khai Kernel 18** (che dãy số trong phần chữ tự do của nhật ký) quá hạn từ 31/10, nên máy kiểm tờ khai hôm nay vẫn báo không đạt. Hồ sơ rà soát khuyến nghị gia hạn tới ngày nhập dữ liệu thật và ghi vào sổ hạn để máy canh. Tôi để nguyên dòng này.

## 2. Bảng việc theo mục II.3

| Mục II.3 | Tệp | Kết quả |
|---|---|---|
| 1 | `CLAUDE.md` §1 | Đã sửa: «chọn từ danh mục nhập trên Nền tảng, ADR-0242» |
| 2 | `CLAUDE.md` §5 | Đã sửa: e2e cần mạng chỉ vì siteverify của Turnstile. Kiểm: `tests/e2e/catalog.mjs:3`; không kịch bản nào gọi Google Sheet; `tests/e2e/admin.mjs:229` (đồng bộ nhân viên từ Sheet đã gỡ). Chú thích cũ ở `tests/e2e/run.mjs:4` không phải tệp luật, để ở mục 6 |
| 3 | `CLAUDE.md` §7, `src/CLAUDE.md`, `docs/ARCHITECTURE.md` Phần II | Đã sửa, bỏ chữ «duy nhất» đã sai. `CLAUDE.md` §7: «ngoại lệ chỉ theo tên đã duyệt, xem `src/CLAUDE.md` mục Dữ liệu». Hai tệp kia: «ngoại lệ chỉ theo tên, khai ở bài R-N1-9 của `src/architecture.test.ts`; đã duyệt: `XOA_CUNG_NHAP`, dòng `ord_*` của đơn nháp xoá–chèn lại khi lưu nháp — ADR-0047; thêm tên là nới hàng rào, cần chủ duyệt». Vế cuối là luật đã có (Hiến pháp Điều 9.4, `CLAUDE.md` §3), giữ vai của chữ «duy nhất». Không nêu `XOA_CUNG_KY_THUAT`, vì chú thích của hằng đó còn ghi «chờ chủ duyệt» |
| 4 | `src/CLAUDE.md` | Đã sửa: bỏ danh sách 16 module (thật có 25), trỏ `ALLOWED_EDGES`; bỏ danh sách 11 module nghiêm (bài kiểm khai 19), trỏ `STRICT`; bỏ «sau này `bil_`», trỏ `TABLE_PREFIX`. Trần byte trong bài kiểm giữ nguyên: tệp còn trong khoảng cho phép |
| 5 | `web/CLAUDE.md` | Đã sửa: thêm ba dòng chỉ đường (khuôn trang, ngôn ngữ thị giác, kho chủ đề) và câu «giá trị token lúc chạy: núm đã đặt (ADR-0087) > chủ đề > `:root`». Để vừa trần 8.300 byte, bỏ phần «(đọc đúng mục, đừng đọc hết)» ở tiêu đề mục; ý đó đã có ở `CLAUDE.md` §6 |
| 6, Phần I | `docs/ARCHITECTURE.md` | Chưa ghi: đề xuất ở mục 3, chờ chủ dự án (Hiến pháp N9, Hiến chương 6.4) |
| 6, Phần II | `docs/ARCHITECTURE.md` | Đã sửa bốn dòng: sơ đồ tầng (thêm câu «danh sách đủ ở `ALLOWED_EDGES`», giữ nguyên ghi chú ranh giới của từng module); module nghiêm (trỏ `STRICT`); tiền tố bảng (bỏ «sau này `bil_`», thêm «danh sách đủ: `TABLE_PREFIX`»); «Hiện mã không có đường xoá đơn» thành «mã máy chủ và `migrations/` không có câu `DELETE` nào trên bảng `orders`; nút «Xoá» chỉ ghi dấu vào `ord_order_trash`; ngoài ra chỉ có các tập lệnh xoá một lần dữ liệu thử ngoài Nền tảng của ADR-0158 và ADR-0245, chỉ chủ dự án chạy» |
| 7 | `docs/kernel-18.md` | Đã sửa ba chỗ: kết quả máy kiểm ngày 08/12 (không đạt, 1 lỗi ở dòng 12, 0 cảnh báo); dịch vụ khôi phục «mang giá đang có trên Nền tảng» (ADR-0242 Đ1, Đ3); bỏ câu trỏ mục F-02 (đã đóng 2026-10-05, lần lưu `3bf5fb7df`). Không sửa: «Người duyệt: chưa», dòng 12, mục «Kiểm lại bằng người» (việc của chủ dự án và của người kiểm) |
| 8 | `docs/adr/ADR-0160-*.md`, `docs/adr/README.md` | Chưa sửa: đổi trạng thái ADR là quyền của chủ dự án (mục 4) |
| 9 | `docs/adr/ADR-0211-*.md` | Ngoài phạm vi: dòng ghi lời duyệt nằm ở nhánh `claude/ai-agent-assistants-strategy-f05ea3` |
| 10 | `CLAUDE.md` §1 | Đã sửa: `SUPER_ADMIN` («Toàn quyền»; nhãn màn hình «Quản trị hệ thống»). Các chỗ «Toàn quyền» khác giữ nguyên theo quyết định đã có: `2026-12-06-doi-ten-toan-quyen.md` mục 3 ghi không sửa `CLAUDE.md`, ADR, đặc tả cũ |
| 11 | tệp ngoài kho | Ngoài phạm vi |

Cỡ tệp sau khi sửa (trần của `src/claude-md-gioi-han.test.ts`): `CLAUDE.md` 27.997 byte (28.000), `src/CLAUDE.md` 10.454 (10.500), `web/CLAUDE.md` 8.291 (8.300).

## 3. Đề xuất sửa Phần I của Hiến chương (chưa ghi vào `docs/ARCHITECTURE.md`)

Không điều luật nào đổi chữ. Mười ba chỗ dưới đây là hai ô ví dụ của bảng lõi, tiêu đề bảng thi hành, hai cột mô tả hiện trạng của bảng đó, và dòng «Trạng thái» đầu tệp. Mười một chỗ chỉ thay câu đã kiểm là sai bằng câu đã kiểm là đúng. Hai chỗ có chữ thêm: chỗ 3 thêm một dòng mới vào Phần I, chỗ 13 thêm vế ghi lần sửa mà Hiến chương 6.4 đòi. Hàng nào không nêu ở đây thì chưa rà lại. Bằng chứng kiểm ngày 08/12 trên `3f0349fcd`.

1. **K11.** Hiện có: «danh mục dịch vụ (đồng bộ Sheet), bảng tra cứu, địa điểm». Đề xuất: «danh mục dịch vụ (nhập trên Nền tảng, ADR-0242), bảng tra cứu, địa điểm». Bằng chứng: ADR-0242 Đ1.
2. **K14.** Hiện có: «Google Sheet, Cloudflare, email — chạy lại không sinh trùng (lặp an toàn)». Đề xuất: «Cloudflare, email, đăng nhập Google, tin đẩy — chạy lại không sinh trùng (lặp an toàn)». Bằng chứng: ADR-0242 Đ1.4 (không bản nào còn đọc Google Sheet); `docs/kernel-18.md` dòng 14.
3. **Tiêu đề bảng thi hành (có chữ THÊM vào Phần I).** Bỏ «— cập nhật 2026-09-25», thêm ngay dưới tiêu đề một dòng mới: «Mỗi hàng ghi hiện trạng lúc hàng đó được viết hoặc sửa lần cuối, không phải hôm nay. Hiện trạng sát nhất của từng thành phần lõi: `docs/kernel-18.md`; hạn của các chỗ còn hở: `docs/quyen-hoan.json`; từng hàng rào: `docs/SO-HANG-RAO.md`.»
4. **Hàng 1.4, cột «Lệch hiện có».** Hiện có: «biên nhận hôm nay dựng ở trình duyệt từ cả đơn (`src/shared/order-confirmation.ts:220`)». Đề xuất: «—». Bằng chứng: module `receipt` dựng `ReceiptDto` ở máy chủ; `web/confirmation-dialog.ts` chỉ vẽ ảnh từ dữ liệu đó.
5. **Hàng 4.4.** Hiện có: cột cưỡng chế «dựa vào kỷ luật», cột lệch «như 1.4», cột nguồn «—». Đề xuất: cột cưỡng chế «`src/modules/receipt/bien-nhan.test.ts` (bài NT-B1: máy chủ dựng biên nhận theo danh sách trường được phép)», cột lệch «—», cột nguồn «ADR-0024 đ1, ADR-0026 đ11».
6. **Hàng K4 / 5.8, cột «Lệch hiện có».** Hiện có: «(hạn 15/10, 30/11, 31/12)». Đề xuất: «(hạn ghi trong tệp đó)». Bằng chứng: sổ hạn nay còn năm ô, hạn 2026-12-31 và 2027-06-30.
7. **Hàng 4.2 / 5.5.** Cột cưỡng chế thêm: «; sổ công nợ: trigger chặn sửa, xoá `bil_posting` và `bil_debt_line` (0045)». Cột lệch bỏ: «sổ công nợ chưa có; ».
8. **Hàng 5.1.** Cột cưỡng chế, thêm sau «0017 (trạng thái chỉ đi tiến)»: «, 0081 (khoá dòng tiền của đơn không còn nháp), 0202 (cột tiền chỉ nhận số nguyên đồng: trigger ở 48 cột của 27 bảng; ba cột tiền còn lại có `CHECK typeof` từ lúc tạo cột; danh sách cột một bản ở `scripts/cot-tien.mjs`)»; sau «`audit-invariants`» thêm «(câu `R-TIEN-1` soi dữ liệu tiền có từ trước)». Cột lệch bỏ: «khoá tiền đơn đã xác nhận **chỉ ở mã** (đặc tả 2026-09-22 bước B chưa làm); ». Bằng chứng: `migrations/0081_khoa_tien_don_xac_nhan.sql`. Vế 0202 kiểm ngày 09/12 trên `beb9a4507`, sau khi nhánh ép tiền vào bản chính: `migrations/0202_tien_la_so_nguyen.sql` (54 trigger); bài `src/tien-la-so-nguyen.test.ts` thử từng cột; `scripts/audit-invariants.mjs` chạy các câu của `scripts/audit-checks.mjs`, trong đó có `R-TIEN-1`; mục 3 của đặc tả `docs/superpowers/specs/2026-12-08-ep-tien-la-so-nguyen-o-co-so-du-lieu.md` dặn ai sửa Phần I lần tới thì thêm vế này.
9. **Hàng 5.11.** Hiện có: «ba tác nhân, mỗi tác nhân một ô, không ô tiền hay `admin.manage`, chỉ ba việc định giờ dựng tác nhân». Đề xuất: «các tác nhân khai ở `QUYEN_TAC_NHAN` (`src/shared/permissions.ts`), mỗi tác nhân một ô, không ô ghi tiền hay `admin.manage`, chỉ việc định giờ dựng được tác nhân». Bằng chứng: `QUYEN_TAC_NHAN` có năm tác nhân; tên bài ở `src/tac-nhan-tu-dong.test.ts`.
10. **Hàng 5.14.** Hiện có: cột cưỡng chế «**chưa có**», cột lệch «sổ tiền chưa có; bảng hiện có dùng `created_at` + ngày dân sự riêng lẻ», cột nguồn «Enterprise OS». Đề xuất: cột cưỡng chế «cột `occurred_date` (ngày phát sinh) tách khỏi `created_at` trên bảng tiền; khoá tháng ở module `ky-so` (`ky_period_close`, migration 0090): trigger `*_period_closed` chặn ghi vào tháng đã khoá trên bốn bảng tiền có ngày phát sinh», cột lệch «—», cột nguồn «Enterprise OS, ADR-0080».
11. **Hàng 5.17, cột «Lệch hiện có».** Hiện có: «các ca **chờ chủ/Kế toán xác nhận**; **chưa chạy trên mã sổ** (sổ công nợ chưa có)». Đề xuất: «một phần ca còn **chờ chủ/Kế toán xác nhận** (ca chờ không tính đạt); ca đã xác nhận chạy trên mã sổ thật (lớp 2 của `src/so-vang.test.ts`)».
12. **Sáu hàng 5.20 đến 5.25** (viết ngày 2026-10-16, trước khi Gói 2 thi công). Cột cưỡng chế, hiện có: «dựa vào kỷ luật; hướng rào: … (lát H-x)». Đề xuất: «rào của lát H-x và phần còn dựa vào kỷ luật: các dòng «lát H-x» ở `docs/SO-HANG-RAO.md`» (5.20 là H-0, 5.21 là H-3, 5.22 là H-2, 5.23 là H-4, 5.24 và 5.25 là H-5). Câu này không nói rào đã đủ: sổ hàng rào còn dòng ghi «Dựa vào kỷ luật — KHÔNG có hàng rào máy» ở lát H-5 và «CHƯA có hàng rào máy» ở lát H-4. Ở 5.24 giữ nguyên chữ «xây trên lỗ đang hở HC-5.19». Cột lệch bỏ các câu «chưa có sổ hạng; chưa quan sát chặn thật», «chưa có chính sách có phiên bản», «chưa có kho tệp hồ sơ», «chưa có phiếu tự khai»; ở 5.24 thay «(chưa diễn tập khôi phục)» bằng «(diễn tập 2026-12-03 đạt phần cơ sở dữ liệu; mục còn mở ở `docs/quyen-hoan.json`)»; ở 5.25 giữ «thời hạn xoá theo luật chờ luật sư» (chưa kiểm). Bằng chứng: mọi tệp bài kiểm mà sổ hàng rào nêu cho các lát H-0 đến H-5 đều có trên bản chính; các bảng `pty_privacy_policy`, `pty_consent`, `pty_self_submission`, `pty_verification` và kho tệp `HO_SO` đã có.
13. **Dòng «Trạng thái» đầu tệp** (Hiến chương 6.4 đòi ghi ngày và lý do mỗi lần sửa). Thêm một vế: «bảng thi hành và hai ô K11, K14: sửa câu mô tả hiện trạng đã cũ, không đổi điều nào (2026-12-08, chủ duyệt …)».

## 4. Hai câu khác chờ chủ dự án

- **ADR-0160.** Dòng trạng thái và dòng mục lục ở `docs/adr/README.md` còn ghi «proposed». ADR soạn trên nhánh ngày 2026-11-03 (`1a821741f`); sổ ghi của `main` cho thấy chủ dự án nhập nhánh đó ngày 2026-11-24 lúc 16:28, bản chính tiến thẳng tới `92b8fc08e`. Chữ đề xuất: «**accepted** 2026-11-24 — chủ dự án nhập nhánh vào bản chính (tới `92b8fc08e`); theo chính ADR này, nhập là duyệt». Nhánh `worktree-rut-gon-claude-md` (chưa nhập, lần lưu cuối 24/11) đã soạn sẵn dòng tương tự.
- **Dòng 12 của tờ khai Kernel 18** (`PH-TDS-01`): xem mục 7 ở Phần I của hồ sơ rà soát.

## 5. Trang ghép

Ba câu ở mục 1 đều là sửa giấy tờ. Số quyết định chạm quyền hay dữ liệu: 0 (trần 3). Không bảng nào nhận thêm loại dữ liệu mới, không dòng nào của bản đồ quyền đổi, không cổng nào đổi. Ba câu không phụ thuộc nhau: duyệt câu nào thì ghi câu đó.

## 6. Thấy thêm khi làm, chưa sửa vì ngoài danh sách

- Hằng `XOA_CUNG_KY_THUAT` của `src/architecture.test.ts` (xoá dòng cũ ở hai bảng đếm kỹ thuật của phần đăng ký) đã ở bản chính từ đợt 1 đăng ký, nhưng chú thích của nó và hàng 5.29 của bảng thi hành vẫn ghi «chờ chủ duyệt». Đây là một câu duyệt còn treo của chủ dự án, không thuộc việc này.
- `src/CLAUDE.md` còn câu «Riêng `orders`: SQL mới chỉ ở tệp nửa nghiêm `orders/chang-hanh-khach-repo.ts`». Danh sách `NUA_NGHIEM` của bài kiểm nay có nhiều tệp của `orders` (không chỉ tệp đó) và của `catalog`; số tệp tăng dần theo từng bản phát hành, nên câu sửa không nên ghi số.
- `tests/e2e/run.mjs:4` và `tests/e2e/README.md:29` còn ghi kịch bản đọc Google Sheet thật.
- Chú thích ở `LEGACY_TABLES` của `src/architecture.test.ts` còn ghi «danh mục đồng bộ Sheet».
- Mục «Token» của `web/CLAUDE.md` tả ba nhóm; phần `:root` của `public/app.css` nay có nhiều nhóm hơn thế.
- Nhiều dòng của `docs/SO-HANG-RAO.md` cho Gói 2 còn ghi «CHƯA gộp» dù bài kiểm đã ở bản chính.
- Nhánh `worktree-rut-gon-claude-md` (24/11, chưa nhập) cũng sửa `CLAUDE.md`, ADR-0160 và bài kiểm cỡ tệp. Nhập nhánh đó sau lần này sẽ phải ghép tay.

## 7. Cách kiểm

Ở bản đầu, mỗi tệp `CLAUDE.md` ghi đúng một lần bằng công cụ sửa tệp, để chủ dự án được hỏi. Trước khi ghi, dựng bản mong đợi từ bản chép ở thư mục tạm bằng một danh sách thay chữ (mỗi chuỗi cũ phải xuất hiện đúng một lần), đo byte, rồi so từng byte với tệp sau khi ghi. Sau vòng kiểm 1, tệp gốc và tệp phần máy chủ ghi thêm một lần, mỗi lần đúng một câu; hai lần này soát bằng `git diff`. Tổng cộng năm lần ghi vào tệp luật, đều bằng công cụ sửa tệp, là đường có hộp hỏi chủ dự án. Máy kiểm tờ khai của kho luật gốc chạy lại sau khi sửa: vẫn đúng một lỗi ở dòng 12, 0 cảnh báo. Kết quả bộ kiểm đủ ghi ở cuối mục 8.

## 8. Kết quả kiểm độc lập

Vòng 1: trợ lý `nguoi-kiem-doc-lap`, chỉ đọc, trên bản sao riêng ở lần lưu `81a70b333`. Kết luận: «chưa sẵn sàng; có sau khi sửa N1, N2», không có lỗi chặn. Người kiểm tự chạy ba bài canh (82 đạt), đo cỡ ba tệp, chạy máy kiểm tờ khai, và xác nhận: `docs/ARCHITECTURE.md` chỉ đổi bốn dòng của Phần II; không tệp nào ngoài phạm vi bị đổi; chữ «hiện có» của 13 chỗ đề xuất khớp nguyên văn; chữ «đề xuất» đúng với mã. Phát hiện và cách xử lý:

- **N1 (nên sửa).** Câu «ngoại lệ chỉ theo tên: hằng `XOA_CUNG_*`» che luôn `XOA_CUNG_KY_THUAT` còn chờ chủ duyệt, và đọc như một luật mở. Đã sửa ở cả ba tệp như dòng 3 của bảng mục 2.
- **N2 (nên sửa).** Câu «mã không có câu `DELETE` nào trên bảng `orders`» sót tập lệnh xoá một lần dữ liệu thử của ADR-0158 (`scripts/don-du-lieu-thu/migrations/0001_xoa_du_lieu_thu_adr_0158.sql:113`). Đã sửa câu ở Phần II. Sau khi nhập bản chính `dc9ac9b8d` (ADR-0245, chiều 08/12), có thêm tập lệnh `scripts/xoa-don-thu-lan-hai/` cũng có câu `DELETE` trên bảng `orders`; câu ở Phần II đã nêu cả hai tập lệnh.
- **N3 (nên sửa, ở bản đề xuất).** Chữ đề xuất cho sáu hàng 5.20 đến 5.25 nghe như rào đã đủ. Đã viết lại chỗ 12 của mục 3.
- **M1.** Chưa nói vì sao bỏ qua `tests/e2e/run.mjs:4`: đã thêm vào dòng 2 của bảng mục 2. **M2.** Bỏ phần trong ngoặc ở tiêu đề `web/CLAUDE.md` làm mất lời dặn tại chỗ, nhưng ý còn ở `CLAUDE.md` §6: giữ nguyên. **M3.** Chỗ 3 của đề xuất là chữ thêm vào Phần I: đã ghi rõ ở mục 1 và mục 3. **M4.** `92b8fc08e` là đỉnh nhánh lúc nhập, không phải lần lưu tạo ADR-0160: đã viết lại mục 4 theo sổ ghi của `main`. **M5.** Sơ đồ tầng còn liệt kê một số module: đúng như câu mở đã nói, giữ nguyên.

Người kiểm không kiểm được: `npm test` đủ bộ, e2e, kịch bản Chrome (đề bài dặn không chạy); việc tập lệnh ADR-0158 đã chạy trên bản chạy thật hay chưa.

Vòng 2: cùng trợ lý đó soát lần lưu `4236b8b85` (phần sửa theo vòng 1). Kết luận: «sẵn sàng trình chủ». N1, N2, N3, M1, M3, M4 đã đóng; không có phát hiện mới ở mức chặn hay nên sửa. Người kiểm xác nhận vế «thêm tên là nới hàng rào, cần chủ duyệt» là luật đã có (chữ báo lỗi của chính bài kiểm ở `src/architecture.test.ts`, Hiến pháp Điều 9.4), và diff vòng 2 chỉ chạm hai dòng của Phần II. Một ghi nhận nhỏ, giữ nguyên: tên `XOA_CUNG_NHAP` nay chỉ còn ở `src/CLAUDE.md`, tệp chỉ tự nạp khi AI đọc tệp trong `src/`; câu «không xoá cứng» vẫn ở tệp gốc.

Bộ kiểm đủ, phiên thi công chạy một lần trên `4236b8b85` (`TMPDIR=$(mktemp -d) npm test`, 08/12 lúc 14:37 đến 14:45): bước 1 có 11.594 bài, 11.590 đạt, 0 đỏ, 4 để sau; bước 2 (bài đo giờ của hook) 1 đạt; mã thoát 0. Không chạy e2e và kịch bản Chrome: lần này không đổi mã, đường lệnh, lược đồ hay giao diện. Sau `4236b8b85`, nhánh có thêm: một lần lưu chỉ sửa tệp kết quả này (`c97251bd7`); một lần nhập bản chính `dc9ac9b8d` (ADR-0245); một lần lưu sửa câu về `DELETE` trên `orders` ở Phần II cho khớp tập lệnh mới của ADR-0245 (`65977d5f0`); một lần nhập bản chính `e650d7d32` (tài liệu phần hai, phần ba của phiên đăng ký; chủ gác ADR-0239). Bộ kiểm đủ sẽ chạy lại trên đỉnh cuối cùng trước khi đưa lệnh nhập.

Vòng 3: cùng trợ lý đó soát phần chênh từ `4236b8b85` tới `d8b19f08e` (ngày 09/12). Kết luận: «sẵn sàng trình chủ», không có phát hiện mới. Người kiểm tìm câu xoá bảng `orders` rộng hơn phiên thi công (có ngoặc kép, ngoặc vuông, xuống dòng giữa hai chữ, chuỗi TypeScript; ở `src`, `migrations`, `web`, `scripts`, `tests`, trừ tệp kiểm thử): chỉ có đúng hai tập lệnh mà câu Phần II nêu. Người kiểm cũng xác nhận: hai lần nhập bản chính không đổi năm tệp đã sửa (từ `4236b8b85` chỉ `65977d5f0` đổi một dòng của Phần II); việc gác ADR-0239 và tập lệnh của ADR-0245 không làm câu nào đã sửa, hay chỗ nào trong 13 chỗ đề xuất, thành sai; ba bài canh 82 đạt, 21 bài liên quan 375 đạt, máy kiểm tờ khai ngày 09/12 vẫn đúng một lỗi ở dòng 12. Chưa soát: vế migration 0202 cho chỗ 8, chỉ ghi sau khi nhánh ép tiền vào bản chính.

Sáng 09/12 nhánh ép tiền vào bản chính (`ceba96f1d`). Nhánh này gộp bản chính đó (`beb9a4507`): nhánh ép tiền đổi 17 tệp, trong đó hồ sơ rà soát 08/12 đã có sẵn ở nhánh này và giống hệt, nên lần gộp đổi 16 tệp ở đây; lần gộp không đổi năm tệp đã sửa và tệp kết quả này. Sau đó vế 0202 được ghi vào chỗ 8 của mục 3, với số cột, bảng và trigger đếm lại trên bản đã gộp.

Vòng 4: cùng trợ lý đó soát phần chênh từ `46eff03cb` tới `3f3da8bb9` (lần gộp nhánh ép tiền và vế 0202). Kết luận: «sẵn sàng trình chủ». Người kiểm tự đếm lại trên bản đã gộp: 27 bảng và 48 cột rào bằng trigger, 3 cột có `CHECK typeof`, 54 trigger; `R-TIEN-1` do `scripts/audit-invariants.mjs` chạy. Hai mốc chèn của chỗ 8 mỗi mốc có đúng một lần ở hàng 5.1, và 0202 không làm hàng nào khác của bảng thi hành hay câu nào đã sửa thành sai. Một điểm Nhẹ: đoạn trên từng ghi «17 tệp» mà không nói một tệp đã có sẵn; đã viết lại như trên.

Bộ kiểm đủ, phiên thi công chạy lần hai trên `3f3da8bb9` (`TMPDIR=$(mktemp -d) npm test`, 09/12 lúc 05:16 đến 05:31): bước 1 có 11.618 bài, 11.614 đạt, 0 đỏ, 4 để sau; bước 2 (bài đo giờ của hook) 1 đạt; mã thoát 0.

Sau đó nhánh này nhường hai bản phát hành có migration nhập trước: bản 0203 (nút «Xoá» cho xe, giấy tờ, địa điểm, ADR-0247) và bản 0204, vì bản 0204 sửa hàng 4 của `docs/kernel-18.md`, sát hàng 5 mà nhánh này sửa. Bản 0203 vào bản chính sáng 09/12 (`8659d9c5c`); nhánh này gộp nó (`595bde95d`), không tệp nào bị sửa ở cả hai phía. Rà lại sau lần gộp: các hằng `XOA_CUNG_*` không đổi; câu `DELETE` trên bảng `orders` vẫn chỉ ở hai tập lệnh mà Phần II nêu; danh sách `NUA_NGHIEM` có thêm một tệp của `orders`, nên câu ở mục 6 bỏ con số.

Bản 0204 (văn phòng làm thay đối tác, ADR-0246, bản 3.82) vào bản chính sáng 09/12 (`d8c8677b5`). Nhánh này gộp nó (`ce36c2950`) và vướng đúng một chỗ ở `docs/kernel-18.md`: hàng 4 (bản 0204 thêm vế ADR-0246) nằm ngay trên hàng 5 mà nhánh này sửa. Gỡ bằng cách giữ cả hai. Kiểm: so với bản chính, tờ khai chỉ còn ba chỗ của nhánh này (dòng 3, hàng 5, hàng 14); so với đỉnh trước khi gộp, chỉ thêm hàng 4 của bản 0204, giống hệt bản chính; máy kiểm tờ khai vẫn đúng một lỗi ở dòng 12. Rà lại vì ADR-0246 thêm một ngoại lệ ghi tiền cho Bán hàng: không câu nào trong năm tệp đã sửa, trong 13 chỗ đề xuất hay trong bảng thi hành ở Phần I nói «quyền tiền chỉ Toàn quyền», nên không câu nào thành thiếu; hàng 4 của tờ khai đã mang vế ADR-0246 từ bản 0204. Sổ hạn vẫn năm ô, hạn 2026-12-31 và 2027-06-30 (bản 0204 chỉ thêm một trường vào một ô có sẵn), nên bằng chứng của chỗ 6 vẫn đúng.

Vòng 5: cùng trợ lý đó soát phần chênh từ `db07ef138` tới `82c7faadd` (hai lần gộp bản 0203, 0204 và cách gỡ vướng tờ khai). Kết luận: «sẵn sàng trình chủ», không có phát hiện mới. Người kiểm tự chạy hai phép so của tờ khai, xác nhận không còn dấu vướng và máy kiểm tờ khai vẫn đúng một lỗi ở dòng 12. Bốn tệp còn lại đã sửa không đổi. Bản 0203 và 0204 không làm câu nào đã sửa, hay chỗ nào trong 13 chỗ đề xuất, thành sai hoặc thiếu: người kiểm đếm lại `ALLOWED_EDGES` (25 khoá), `STRICT` (19 module), `QUYEN_TAC_NHAN` (năm tác nhân) và sổ hạn (năm ô). Ba bài canh 82 đạt.

Bộ kiểm đủ, phiên thi công chạy lần ba trên `82c7faadd` (`TMPDIR=$(mktemp -d) npm test`, 09/12 lúc 08:00 đến 08:06): bước 1 có 11.702 bài, 11.698 đạt, 0 đỏ, 4 để sau; bước 2 (bài đo giờ của hook) 1 đạt; mã thoát 0.

## Đối chiếu

Việc này không có lựa chọn nào chạm dữ liệu, quyền, tiền, luồng hay ranh giới. Theo MWG (một sự thật, kiểm soát bằng thiết kế): danh sách module, module nghiêm và tiền tố bảng chỉ còn một bản, nằm ở bài kiểm mà máy đã canh; tệp luật chỉ trỏ tới. Riêng ngoại lệ xoá cứng, tệp luật nêu tên đã duyệt và trỏ tới bài kiểm giữ danh sách. Theo Anthropic: tệp luật không tả cấu trúc mà AI tự đọc được từ mã, và được gỡ câu đã cũ. Kernel 18: tờ khai sửa ba câu mô tả, không dòng nào đổi trạng thái.
