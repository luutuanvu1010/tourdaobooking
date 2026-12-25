# Bản giao: việc tách hai luồng tiền, từ phiên đám mây điều phối sang phiên trên máy của chủ

> Hồ sơ có ngày. **Bản 2, sáng 25/12/2026** (bản 1 viết đêm 24/12). Người viết: phiên đám mây «Tách biệt hai luồng thanh toán A/B» (vai điều phối, lập kế hoạch). Chủ dự án yêu cầu sáng 25/12: «chuyển phiên làm việc từ đám mây sang cục bộ». Phiên đám mây không đẩy được lên GitHub (`CLAUDE.md` §8), nên mọi thứ nằm trong **tệp gói** gửi kèm. Từ lúc bàn giao, phiên đám mây dừng viết mã; phiên trên máy của chủ làm tiếp. Đọc tệp này trước khi làm gì.

## 1. Tình trạng một trang

| Việc | Trạng thái | Ở đâu | Việc còn lại |
|---|---|---|---|
| Hướng và ba quyết định A, B, C | **Chủ duyệt 25/12** («ok theo khuyến nghị») và **cho phép** xây trên HC-5.19, HC-4.2 («cho phép»). Nguyên văn ở đầu `docs/superpowers/specs/2026-12-24-tach-hai-luong-de-xuat/TRANG-GHEP.md` | ADR-0282, 0283, 0284 (**số tạm**) trong `docs/adr/` | Kiểm số ADR với mọi nhánh chưa gộp trên máy của chủ; đổi số nếu trùng |
| Bản vá lỗi «Tôi thu» (L1) | Viết xong; bốn lượt kiểm độc lập, lượt cuối đạt; `npm test` trọn bộ xanh trên máy đám mây | nhánh `claude/va-l1-toi-thu-to-chuc` | mục 5 |
| Quyết định A (cửa mở vé, hạn mức) | **Đã viết mã**, Đ1–Đ9 có bài kiểm xanh; **chưa** kiểm độc lập, **chưa** chạy `npm test` trọn bộ | nhánh `claude/a-cua-ve-han-muc` (đứng trên bản vá L1) | mục 6 |
| Quyết định B cùng C (tách sổ, phiếu thu) | **Chưa có dòng mã nào.** Có kế hoạch mười lát | `docs/superpowers/plans/2026-12-25-so-chi-luong-a-va-phieu-thu-ke-hoach.md` | mục 7 |
| Phần 1: thẻ «Đối tác nợ» | Chủ chọn giữ bản của phiên đám mây «Thi công thẻ «Đối tác nợ» trong Sổ công nợ» (nhánh `the-doi-tac-no` ở máy phiên đó; tệp gói do phiên đó gửi riêng). Bản ở gói này (`claude/doi-tac-no`) chỉ để tham khảo | mục 8 | mục 8 |
| Phần 1b: mục «Công nợ với Tour Đảo» của đối tác | Máy chủ đã viết trên bản phần 1 của gói này (tham khảo); phải dựng lại trên bản phần 1 được giữ | nhánh `claude/doi-tac-xem-tong` | mục 8 |

Thứ tự phát hành đã định (trang ghép): **vá L1 → A → B cùng C trong một bản**. Phần 1 và 1b chỉ thêm hiển thị, đi lúc nào cũng được.

## 2. Các nhánh trong tệp gói

Gốc chung: bản chính `9418fd4d`. Không nhánh nào đã lên GitHub.

| Nhánh | Nội dung | Đã kiểm | Chưa kiểm |
|---|---|---|---|
| `claude/tach-hai-luong-nghien-cuu` | Chỉ tài liệu: bản nghiên cứu, hai đặc tả phần 1 và 1b, hai kế hoạch của chúng, ba đề xuất, trang ghép, ba ADR số tạm và mục lục, kế hoạch B cùng C, bản giao này | đường dẫn và các bài canh tài liệu | — |
| `claude/va-l1-toi-thu-to-chuc` | Bản vá L1, 13 lần lưu | bốn lượt kiểm độc lập; `npm test` trọn bộ | e2e; dữ liệu thật |
| `claude/a-cua-ve-han-muc` | Quyết định A, 4 lần lưu trên bản vá L1 (lần cuối ghi «DỞ» ở thân: phần sổ vàng mới có lớp 1) | bài của người thi công: 943 bài liên quan xanh, typecheck 0 lỗi | kiểm độc lập; `npm test` trọn bộ; e2e; kịch bản Chrome |
| `claude/doi-tac-no` | Phần 1, bản của phiên điều phối (máy chủ đạt kiểm độc lập; màn hai thẻ dở, chưa mở trên trình duyệt). **Tham khảo, không dùng để gộp** | — | — |
| `claude/doi-tac-xem-tong` | Phần 1b máy chủ (W1, W2) trên `claude/doi-tac-no`. **Tham khảo** | bài luật, bài route, bài so đôi với Phiếu | kiểm độc lập |

## 3. Lời chủ đã có, và điều còn chờ chủ

Đã có (nguyên văn và phạm vi ở đầu trang ghép): duyệt A, B, C theo mọi phương án khuyến nghị; cho phép xây trên HC-5.19, HC-4.2; phần 1 giữ bản của phiên kia; đơn trong Thùng rác **KHÔNG tính** (đính chính 25/12/2026; bản trước của dòng này ghi «có tính» là phiên điều phối suy sai). Lời chủ 25/12/2026 (phiên trên máy của chủ, nguyên văn): «tôi đã quyết «Không tính» đơn trong Thùng rác (25/12, ở phiên thi công thẻ «Đối tác nợ»). Thẻ và mục của đối tác (phần 1b) đều không tính đơn đã xoá; không thêm ngoại lệ vào bài canh Thùng rác. Hai nhánh tham khảo claude/doi-tac-no và claude/doi-tac-xem-tong còn tính, đừng theo chúng ở điểm này.»

Còn chờ chủ:
1. Câu giải thích trên Phiếu khi người của tổ chức đang cầm tiền của đơn (mục 5): «Số còn lại đang do người của đối tác giữ, chờ người đó nộp về Tour Đảo.» hoặc «Chờ người thu tiền của đơn này nộp về Tour Đảo.»
2. Hạn và người chịu trách nhiệm cho mục sổ hạn L1, nếu bản vá chưa phát hành ngay (mục 10).
3. Ca sổ vàng mới của A (21 ca) và của B, C: chủ hoặc Kế toán xác nhận từng đồng.
4. Ý kiến Kế toán: chứng từ, thuế khi sổ ghi «đối tác trả theo giá đại lý»; cách trả lại đối tác ngoài đời; tiền mặt đang chờ Kế toán có tính là hướng dẫn viên đã thu không.
5. Bỏ danh sách đơn khỏi «Trả sau của tôi» (chủ đã chọn khi duyệt phần 1b): khi thêm mục «Sửa đổi» vào ADR-0173, ADR-0198 bằng công cụ sửa tệp, chủ được hỏi lại.
6. Các điểm người thi công A nêu (mục 6).

**Cách chủ muốn được hỏi** (lời chủ 25/12: «quá dài tôi không hiểu»): kết luận trước, lời thường, một quyết định một lần, có khuyến nghị; đừng trình nhiều câu hỏi nhỏ.

## 4. Việc của phiên trên máy của chủ, theo thứ tự

1. Nhận gói (mục 9). Đưa nhánh tài liệu vào kho trước, một lần lưu chỉ có tài liệu; kiểm số ADR và số migration với mọi nhánh, bản làm việc riêng chưa gộp.
2. Bản vá L1 (mục 5): lệnh chỉ đọc trên bản chạy thật, e2e, trình chủ; chủ nhập và phát hành.
3. Quyết định A (mục 6): làm nốt việc còn lại, kiểm độc lập, chủ nhập và phát hành.
4. Quyết định B cùng C (mục 7): thi công theo kế hoạch mười lát.
5. Phần 1 theo bản được giữ, rồi phần 1b (mục 8).
6. Không đẩy, không nhập, không phát hành thay chủ.

## 5. Bản vá L1 (lỗi «Tôi thu» của người tổ chức đối tác)

- **Lỗi** (có trong mã `9418fd4d`; ba phiên độc lập tái hiện; mức HIGH): người của một tổ chức đối tác lập đơn thay mặt tổ chức rồi tự ghi «Tôi thu» thì hàm «Công nợ đại lý» coi là tiền đã về: Phiếu hết nợ, hạn mức trống lại, bước «Đối tác đã trả đủ» qua. Trái ADR-0182 Đ1 mục 6. Gốc: `src/modules/billing/service.ts:269`, `cong-no-dai-ly.ts:77`, `rules.ts:201`.
- **Bản vá:** phía đọc, không migration, không sửa dữ liệu. Người phía đối tác = người lập của đơn lập thay mặt tổ chức, hoặc hồ sơ có liên kết quản lý, thành viên tới tổ chức bên đặt **có hiệu lực vào ngày ghi khoản thu** (lần theo khoản gốc khi khoản bị sửa hoặc chuyển từ đơn huỷ, theo người cầm tiền). Tiền họ cầm chỉ tính là đã về theo số họ đã nộp. Trần khoản nộp của tổ chức trừ phần người của họ đang cầm. Thêm hai hàm công bố (`orders`, `parties`) và lệnh chỉ đọc `scripts/bang-don-dinh-l1.mjs`.
- **Kết quả cuối** (lần lưu `df59eb4`): lượt kiểm độc lập cuối **đạt**. `npm test` trên máy đám mây: bước một 12.651 bài, 12.647 đạt, 0 đỏ, 4 todo có sẵn; bước hai 1/1; thoát 0.
- **Điểm nhỏ chưa sửa:** `mocGhiGoc` (`src/modules/billing/rules.ts:227-242`) tốn thời gian tăng rất nhanh khi chuỗi chuyển cọc dài mà mỗi đơn có nhiều khoản chuyển cùng người cầm (ba khoản mỗi đơn: 10 lần chuyển 0,2 giây; 12 lần 1,8 giây; 14 lần 21 giây). Nên nhớ cả kết quả trung gian, kèm một bài đo.
- **Cần chủ đồng ý khi nhập:** khai thêm một hàm công bố vào bài khoá danh sách hàm của `parties` (bài TC-3) và một lời gọi vào `src/doc-dong-so-phi.test.ts`.
- **Còn hở, bản vá không đụng** (có từ mã cũ): bước «Hoàn thành» của đơn tổ chức còn kẹt phần hoa hồng treo trên cá nhân người cầm tiền; cửa mở vé của đơn nhân viên lập cho tổ chức khi Kế toán ghi người của tổ chức làm người thu, và cửa mở vé xét quyền Đối tác hiện tại của người lập (hai chỗ này quyết định A đóng).
- **Chưa có chữ:** khi trần nộp bằng 0 vì người của tổ chức đang cầm tiền, Phiếu ghi còn nợ mà không có câu giải thích (mục 3 điều 1). Chỗ gắn: `src/modules/receipt/rules.ts:244`, `src/modules/billing/khoan-nop.ts:52`, hằng câu cạnh `src/shared/cong-no-dai-ly.ts:76`.
- **Trước khi phát hành:** `node scripts/bang-don-dinh-l1.mjs --db remote` (chỉ đọc; chủ tự chạy), trình chủ danh sách đơn đang dính; chạy e2e.

## 6. Quyết định A: việc còn lại (theo báo cáo của người thi công, chưa ai kiểm)

- Đã có bốn lần lưu: `1383543` cửa vé, `855dea0` hạn mức, `711f6bc` màn quét và Hướng dẫn, `e478799` tài liệu và sổ vàng (thân ghi «DỞ»). Lưu ý: riêng `1383543` làm bài `huong-dan-may-canh` đỏ, `711f6bc` sửa.
- Bảng 21 dòng ở mục 3 của đề xuất A: đủ 21 dòng có bài chạy thật (`src/cua-ve-theo-cong-no.test.ts`, `src/han-muc-theo-cong-no.test.ts`). Bài cũ đổi đáp án theo quyết định: ba bài ở `src/modules/ve-dien-tu/doi-tac-mo-ve.test.ts`, một bài I-4 ở `src/modules/billing/dat-coc-route.test.ts`. Hai câu mới đã vào bảng tham chiếu.
- **Còn lại, theo thứ tự:** (1) `npm test` trọn bộ; (2) lớp 2 cho `golden/cua-ve-han-muc-doi-tac.json`; (3) rà và chạy e2e `tra-sau`, `khoan-nop`, `ve-dien-tu`, `tra-luc-checkin`; (4) rà `docs/kernel-18.md`; (5) lệnh chỉ đọc liệt kê đơn đang mở đổi kết quả cửa vé và đối tác ở dải giữa hai cách đo hạn mức, chạy trên bản thật, trình chủ; (6) kịch bản Chrome; (7) người kiểm độc lập, chạy lại các phép phá ghi ở sổ hàng rào (M1–M4, H1–H5, S1–S2); (8) đặt số ADR thật, bỏ dòng tạm ở `docs/SYSTEM-DESIGN.md` §16.
- **Điều người thi công muốn có người quyết:** (a) đơn có Phiếu mà bên đặt nay chỉ còn «Khách lẻ»: đang giữ cách đo cũ, kẽ ở dòng 18 còn ở ca đó; (b) hai vị từ «khác Khách lẻ» ở `billing` và `orders` có thể lệch, chưa có bài so; (c) một ca siết ngoài bảng: tài khoản đã thôi quyền Đối tác không còn tự mở vé; (d) câu khoá vé cho tài khoản Đối tác xem đơn không do mình lập; (e) 21 ca sổ vàng chờ xác nhận; (f) hai đoạn Hướng dẫn đã viết lại.

## 7. Quyết định B cùng C: kế hoạch và kết quả kiểm kế hoạch

- Kế hoạch: `docs/superpowers/plans/2026-12-25-so-chi-luong-a-va-phieu-thu-ke-hoach.md` (mười lát L0–L9; L2 ∥ L3, L7 ∥ L8 làm song song được theo người lập kế hoạch). Gốc thi công: nhánh `claude/a-cua-ve-han-muc` sau khi A qua kiểm.
- Người lập kế hoạch tự báo năm chỗ ba văn bản còn hở khi đem ra thi công: trigger `orders_declared_deposit_within_total` chỉ xét nháp (kế hoạch giữ nguyên); cột «nhờ thu hộ» mặc định 0 (theo C); số cần thu trên màn quét vé chưa văn bản nào quyết; chưa nói màn nào để Quản trị hệ thống đặt mốc bắt đầu; bảy nhóm chữ chưa có ở cột khuyến nghị (liệt kê ở L0 của kế hoạch).
- **Kết quả kiểm độc lập kế hoạch:** (xem dòng «Kiểm kế hoạch» ở cuối mục này; nếu chưa có thì kế hoạch CHƯA được kiểm, phải cho kiểm trước khi làm L1)

## 8. Phần 1 và 1b

- Phần 1 bị làm hai lần. Phiên đám mây «Thi công thẻ «Đối tác nợ» trong Sổ công nợ» làm trọn V1–V7 trên nhánh `the-doi-tac-no` (theo báo cáo của nó: `npm test` 12.640 đạt, kịch bản trình duyệt 20/20, kiểm độc lập «đạt có điều kiện»). Chủ chọn giữ bản đó. Phiên điều phối đã gửi phiên đó mười điểm của lượt kiểm kế hoạch (cách nhận ra «Khách lẻ», mỗi đơn kèm người lập, số chờ, quá hạn, ví dụ 3 và 8…) và lựa chọn «đơn trong Thùng rác có tính» (**đã bị lời chủ «Không tính» thay**, xem mục 3); phiên đó nói sẽ sửa, cho kiểm lại rồi gửi chủ **một tệp gói riêng** của nhánh `the-doi-tac-no`.
- Khi nhận bản đó: đối chiếu lại với mục «Sửa sau lượt kiểm kế hoạch» ở cuối `docs/superpowers/plans/2026-12-24-man-tong-no-doi-tac-ke-hoach.md`. Không gộp nhánh `claude/doi-tac-no` của gói này.
- Phần 1b: theo `docs/superpowers/plans/2026-12-24-doi-tac-xem-tong-phai-tra-ke-hoach.md` (mục «Sửa sau lượt kiểm kế hoạch» thắng), dựng trên bản phần 1 được giữ; lấy hai lần lưu của `claude/doi-tac-xem-tong` làm mẫu, **trừ chỗ tính đơn đã xoá** (mục 3) (route `GET /api/cong-no/cua-toi`, luật thuần, bài so đôi).

## 9. Cách nhận tệp gói

Đứng ở thư mục gốc của kho trên máy của chủ, thay `<đường dẫn tệp gói>` bằng nơi đã lưu tệp:

```bash
git bundle verify "<đường dẫn tệp gói>"
```

```bash
git fetch "<đường dẫn tệp gói>" "refs/heads/claude/*:refs/heads/claude/*"
```

Lệnh thứ hai chỉ tạo các nhánh `claude/…` ở máy, không đụng `main`, không đẩy gì lên GitHub.

## 10. Mục sổ hạn đề nghị cho L1 (chủ định hạn và người chịu trách nhiệm)

```json
{
  "ma": "L1-TOI-THU-TO-CHUC",
  "muc_do": "HIGH",
  "ly_do": "Người của tổ chức đối tác lập đơn thay mặt tổ chức rồi tự ghi «Tôi thu» thì hàm «Công nợ đại lý» coi là tiền đã về: Phiếu hết nợ, hạn mức trả sau trống lại, bước «Đối tác đã trả đủ» qua, trong khi chưa đồng nào về Công ty. Trái ADR-0182 Đ1 mục 6. Tái hiện 24/12/2026 trên mã 9418fd4d bởi ba phiên độc lập.",
  "ke_hoach": "Nhập và phát hành nhánh claude/va-l1-toi-thu-to-chuc (vá phía đọc, không migration). Trước đó chạy scripts/bang-don-dinh-l1.mjs --db remote và trình chủ danh sách đơn đang dính.",
  "han": "<chủ định>",
  "nguoi_chiu_trach_nhiem": "chủ dự án",
  "nguon": "Phiên soạn đề xuất A ngày 24/12/2026; docs/superpowers/plans/2026-12-24-tach-hai-luong-ban-giao.md mục 5."
}
```

Bản vá phát hành ngay thì không cần mục này.

## 11. Điều chưa ai kiểm

- e2e cho mọi nhánh (máy đám mây không ra được dịch vụ xác minh đăng nhập).
- Màn chạy thật, iPhone thật, dữ liệu của bản chạy thật (số đơn đang mở, đơn của tổ chức đối tác đã dính L1, đơn có phần quầy nhà cung cấp, đối tác ở dải giữa hai cách đo hạn mức).
- Mã của quyết định A chưa qua kiểm độc lập.
- Các chỗ sửa sau lượt soát lần ba của ba đề xuất và trang ghép; ba ADR số tạm (phiên chép chỉ đối chiếu câu trích, chưa đọc trọn bảy ADR cũ mà đề xuất B dặn đọc).
