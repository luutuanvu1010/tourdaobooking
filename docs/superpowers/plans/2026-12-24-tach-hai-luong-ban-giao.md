# Bản giao: việc tách hai luồng tiền, từ phiên đám mây điều phối sang phiên trên máy của chủ

> Hồ sơ có ngày (viết đêm 24 rạng 25/12/2026). Người viết: phiên đám mây «Tách biệt hai luồng thanh toán A/B» (vai điều phối, lập kế hoạch). Phiên đám mây không đẩy được lên GitHub (`CLAUDE.md` §8), nên mọi thứ dưới đây nằm trong **tệp gói** gửi kèm cho chủ dự án. Người nhận: phiên trên máy của chủ. Đọc tệp này trước khi làm gì.

## 1. Tình trạng một trang

| Việc | Trạng thái | Ở đâu | Chờ gì |
|---|---|---|---|
| Bản nghiên cứu, hướng chủ chọn | Xong; chủ chọn «Theo khuyến nghị» 24/12 | `docs/superpowers/specs/2026-12-24-nghien-cuu-tach-hai-luong-thanh-toan.md` | — |
| Phần 1: thẻ «Đối tác nợ» (Kế toán) | Đặc tả chủ duyệt 24/12. **Làm hai lần ở hai phiên** (mục 3) | nhánh `the-doi-tac-no` của phiên kia; nhánh `claude/doi-tac-no` trong gói này | Chủ đã chọn 25/12 theo khuyến nghị: giữ bản của phiên kia; đơn trong Thùng rác có tính |
| Phần 1b: mục «Công nợ với Tour Đảo» (đối tác) | Đặc tả chủ duyệt 24/12. Máy chủ (W1, W2) đã viết trên bản phần 1 của gói này; màn chưa làm | nhánh `claude/doi-tac-xem-tong` | Phụ thuộc lựa chọn ở phần 1 |
| Bản vá lỗi «Tôi thu» (L1) | Đã viết; bốn lượt kiểm độc lập; kết quả bộ kiểm máy ở mục 4 | nhánh `claude/va-l1-toi-thu-to-chuc` | Chạy lệnh chỉ đọc trên bản chạy thật; e2e; chủ nhập và phát hành |
| Đề xuất A, B, C và trang ghép | Đã qua ba lượt kiểm độc lập; **chủ duyệt 25/12/2026 «ok theo khuyến nghị»** (nguyên văn ở đầu trang ghép) | `docs/superpowers/specs/2026-12-24-tach-hai-luong-de-xuat/` | Chép thành ADR, lập kế hoạch, thi công; ba điều chủ chưa nói rõ (mục 8) |

Thứ tự phát hành đã định ở trang ghép: **vá L1 → A → B cùng C**. Phần 1 và 1b chỉ thêm hiển thị, đi lúc nào cũng được.

## 2. Các nhánh trong tệp gói

Gốc chung: bản chính `9418fd4d`. Không nhánh nào đã lên GitHub.

| Nhánh | Nội dung | Đã kiểm | Chưa kiểm |
|---|---|---|---|
| `claude/tach-hai-luong-nghien-cuu` | Chỉ tài liệu: bản nghiên cứu, hai đặc tả đã duyệt, hai kế hoạch (đã sửa sau kiểm), ba đề xuất, trang ghép, bản giao này | `src/chi-duong-tinh.test.ts` sau mỗi lần lưu | — |
| `claude/va-l1-toi-thu-to-chuc` | Bản vá L1 (mục 4) | bốn lượt kiểm độc lập; bộ kiểm máy trọn bộ | e2e; dữ liệu thật |
| `claude/doi-tac-no` | Phần 1, bản của phiên điều phối: máy chủ V1–V4 (kiểm độc lập: đạt); chữ, bảng tham chiếu, sửa chữ Phiếu; **màn hai thẻ còn dở, chưa mở trên trình duyệt** (lần lưu cuối ghi «dở») | các bài của phần máy chủ | bộ kiểm máy trọn bộ; kịch bản Chrome; hai bài đang đỏ (`src/bo-v2-khop-ma.test.ts`, `src/kiem-phan.test.ts`) |
| `claude/doi-tac-xem-tong` | Phần 1b máy chủ (W1, W2), dựng trên `claude/doi-tac-no` ở lần lưu `a1fa292` | bài luật, bài route, bài so đôi với Phiếu, các bài quét | kiểm độc lập; màn; bộ kiểm máy trọn bộ |

## 3. Phần 1 bị làm hai lần

- Phiên đám mây «Thi công thẻ «Đối tác nợ» trong Sổ công nợ» (mở từ thẻ ngày 24/12) đã làm trọn V1–V7 trên nhánh `the-doi-tac-no` ở máy của phiên đó. Theo báo cáo của nó: bộ kiểm máy trọn bộ 12.640 đạt (một bài đỏ đã sửa), kịch bản trình duyệt 20/20, kiểm độc lập «đạt có điều kiện», đã có đánh giá giao diện. Nó **không tính** đơn trong Thùng rác (theo ADR-0165, ADR-0238), chưa thêm mục Hướng dẫn Kế toán, và soạn theo kế hoạch **trước** lượt kiểm kế hoạch (chưa có mười điểm sửa ở cuối kế hoạch phần 1).
- Phiên điều phối không biết, cho viết lại ở đây. Bản ở đây **có tính** đơn trong Thùng rác (theo đặc tả chủ duyệt) và phải thêm dòng vào danh sách ngoại lệ của hai bài quét Thùng rác.
- Khuyến nghị của phiên điều phối: giữ bản của phiên kia cho phần 1; đối chiếu nó với mười điểm «Sửa sau lượt kiểm kế hoạch» (nhất là cách nhận ra «Khách lẻ», và mỗi đơn phải kèm người lập để phần 1b lọc được); rồi dựng lại phần 1b trên bản đó, lấy hai lần lưu của `claude/doi-tac-xem-tong` làm mẫu.
- **Chủ chọn 25/12/2026 («ok theo khuyến nghị»): giữ bản của phiên kia; đơn trong Thùng rác có tính.** Không gộp cả hai bản phần 1.

## 4. Bản vá L1 (lỗi «Tôi thu» của người tổ chức đối tác)

- **Lỗi** (có trong mã `9418fd4d`; phiên điều phối tự chạy lại, hai người kiểm độc lập tái hiện; mức HIGH): người của một tổ chức đối tác lập đơn thay mặt tổ chức rồi tự ghi «Tôi thu» thì hàm «Công nợ đại lý» coi là tiền đã về: Phiếu hết nợ, hạn mức trống lại, bước «Đối tác đã trả đủ» qua. Trái ADR-0182 Đ1 mục 6. Gốc: `src/modules/billing/service.ts:269`, `cong-no-dai-ly.ts:77`, `rules.ts:201`.
- **Bản vá:** phía đọc, không migration, không sửa dữ liệu. Người phía đối tác = người lập của đơn lập thay mặt tổ chức, hoặc hồ sơ có liên kết quản lý, thành viên tới tổ chức bên đặt **có hiệu lực vào ngày ghi khoản thu** (lần theo khoản gốc khi khoản bị sửa hoặc chuyển từ đơn huỷ). Tiền họ cầm chỉ tính là đã về theo số họ đã nộp. Trần khoản nộp của tổ chức trừ phần người của họ đang cầm. Thêm hai hàm công bố (`orders`, `parties`) và một lệnh chỉ đọc `scripts/bang-don-dinh-l1.mjs`.
- **Đã kiểm:** bốn lượt kiểm độc lập (lượt cuối chỉ xét ba lần lưu sau cùng); các nhóm khác không đổi số; không nới bài kiểm nào. Kết quả lượt kiểm cuối và bộ kiểm máy trọn bộ: xem dòng «Kết quả cuối» ở cuối mục này.
- **Cần chủ đồng ý khi nhập:** khai thêm một hàm công bố vào bài khoá danh sách hàm của `parties` (bài TC-3) và một lời gọi vào `src/doc-dong-so-phi.test.ts`.
- **Còn hở, bản vá không đụng** (đều có từ mã cũ): bước «Hoàn thành» của đơn tổ chức còn kẹt phần hoa hồng treo trên cá nhân người cầm tiền; cửa mở vé của đơn nhân viên lập cho tổ chức khi Kế toán ghi người của tổ chức làm người thu; cửa mở vé xét quyền Đối tác hiện tại của người lập. Hai chỗ về cửa vé được đề xuất A đóng.
- **Chưa có chữ:** khi trần nộp bằng 0 vì người của tổ chức đang cầm tiền, Phiếu ghi còn nợ mà không có câu giải thích. Chủ chọn một trong hai câu (đã trình); chỗ gắn: `src/modules/receipt/rules.ts:244`, `src/modules/billing/khoan-nop.ts:52`, hằng câu cạnh `src/shared/cong-no-dai-ly.ts:76`.
- **Trước khi phát hành:** chạy `node scripts/bang-don-dinh-l1.mjs --db remote` (chỉ đọc; chủ tự chạy) và trình chủ danh sách đơn đang dính; chạy e2e.
- **Sổ hạn:** nếu bản vá chưa phát hành ngay thì thêm mục vào `docs/quyen-hoan.json` (`phat_hien`); mục đề nghị ở mục 7. Bản vá phát hành rồi thì không cần mục.
- **Kết quả cuối** (lần lưu `df59eb4`, mười ba lần lưu trên `9418fd4d`): lượt kiểm độc lập cuối **đạt**. Bộ kiểm máy trọn bộ (`npm test`) chạy trên máy đám mây: bước một 12.651 bài, 12.647 đạt, 0 đỏ, 4 todo có sẵn; bước hai 1/1 đạt; thoát 0. Tệp bài của bản vá: 40 bài; trên mã gốc 28 trong 37 bài của lượt trước đỏ, tức lỗi được tái hiện trước khi vá.
- **Một điểm nhỏ người kiểm cuối nêu, chưa sửa:** hàm lần về khoản gốc (`mocGhiGoc`, `src/modules/billing/rules.ts:227-242`) tốn thời gian tăng rất nhanh khi một chuỗi chuyển cọc dài mà mỗi đơn có nhiều khoản chuyển cùng người cầm (hàm thuần, ba khoản mỗi đơn: 10 lần chuyển 0,2 giây; 12 lần 1,8 giây; 14 lần 21 giây). Ca này khó gặp ngoài đời. Nên nhớ cả kết quả trung gian; phiên trên máy của chủ sửa kèm một bài đo, rồi chạy lại bộ kiểm.

## 5. Việc của phiên trên máy của chủ, theo thứ tự

1. Nhận gói (mục 6). Chép nhánh tài liệu vào kho trước, một lần lưu chỉ có tài liệu.
2. Bản vá L1: lệnh chỉ đọc trên bản chạy thật, e2e, trình chủ, chủ nhập và phát hành.
3. Phần 1 theo bản chủ chọn; rồi phần 1b (kế hoạch phần 1b, mục «Sửa sau lượt kiểm kế hoạch»).
4. Khi chủ duyệt A, B, C: chép từng bản thành ADR bằng công cụ sửa tệp (đặt số sau khi liệt kê mọi nhánh chưa gộp), cập nhật mục lục ADR, ghi nguyên văn lời duyệt; lập kế hoạch thi công từng bản; thi công theo thứ tự A rồi B cùng C.
5. Không đẩy, không nhập, không phát hành thay chủ.

## 6. Cách nhận tệp gói

Đứng ở thư mục gốc của kho trên máy của chủ, thay `<đường dẫn tệp gói>` bằng nơi đã lưu tệp:

```bash
git bundle verify "<đường dẫn tệp gói>"
```

```bash
git fetch "<đường dẫn tệp gói>" "refs/heads/claude/*:refs/heads/claude/*"
```

Lệnh thứ hai chỉ tạo các nhánh `claude/…` ở máy, không đụng `main`, không đẩy gì lên GitHub.

## 7. Mục sổ hạn đề nghị cho L1 (chủ định hạn và người chịu trách nhiệm)

```json
{
  "ma": "L1-TOI-THU-TO-CHUC",
  "muc_do": "HIGH",
  "ly_do": "Người của tổ chức đối tác lập đơn thay mặt tổ chức rồi tự ghi «Tôi thu» thì hàm «Công nợ đại lý» coi là tiền đã về: Phiếu hết nợ, hạn mức trả sau trống lại, bước «Đối tác đã trả đủ» qua, trong khi chưa đồng nào về Công ty. Trái ADR-0182 Đ1 mục 6. Tái hiện 24/12/2026 trên mã 9418fd4d bởi ba phiên độc lập.",
  "ke_hoach": "Nhập và phát hành nhánh claude/va-l1-toi-thu-to-chuc (vá phía đọc, không migration). Trước đó chạy scripts/bang-don-dinh-l1.mjs --db remote và trình chủ danh sách đơn đang dính.",
  "han": "<chủ định>",
  "nguoi_chiu_trach_nhiem": "chủ dự án",
  "nguon": "Phiên soạn đề xuất A ngày 24/12/2026; docs/superpowers/plans/2026-12-24-tach-hai-luong-ban-giao.md mục 4."
}
```

## 8. Quyết định đang chờ chủ

**Cập nhật 25/12/2026:** chủ trả lời «ok theo khuyến nghị»; mục 1, 2, 3 dưới đây đã xong theo khuyến nghị (nguyên văn và phạm vi ở đầu trang ghép). Còn chờ: mục 4, 5, 6. Câu cho phép xây trên HC-5.19, HC-4.2: chủ đã trả lời «cho phép» ngày 25/12/2026 (nguyên văn ở đầu trang ghép).

1. Phần 1 giữ bản nào (mục 3).
2. Đơn trong Thùng rác mà đối tác còn nợ có tính vào thẻ và vào mục của đối tác không. Tính thì phải thêm ngoại lệ vào bài quét Thùng rác (nới một hàng rào) và nên ghi dòng sửa đổi cho ADR-0165, ADR-0238.
3. Duyệt A, B, C (trang ghép mục 1: bảy câu hỏi, một gói chữ, các điều cần chấp nhận rõ; câu cho phép xây trên HC-5.19, HC-4.2).
4. Câu giải thích trên Phiếu khi người của tổ chức đang cầm tiền (mục 4).
5. Bỏ danh sách đơn khỏi «Trả sau của tôi» (chủ đã chọn khi duyệt phần 1b): khi sửa ADR-0173, ADR-0198 bằng công cụ sửa tệp, chủ sẽ được hỏi lại.
6. Hạn và người chịu trách nhiệm cho mục sổ hạn L1, nếu bản vá chưa phát hành ngay.

## 9. Điều chưa ai kiểm

- e2e cho mọi nhánh (máy đám mây không ra được dịch vụ xác minh đăng nhập).
- Màn chạy thật, iPhone thật, dữ liệu của bản chạy thật (số đơn đang mở, đơn của tổ chức đối tác đã dính L1, đơn có phần quầy nhà cung cấp, đối tác ở dải giữa hai cách đo hạn mức).
- Ý kiến Kế toán về chứng từ, thuế khi sổ ghi «đối tác trả theo giá đại lý»; cách trả lại đối tác ngoài đời.
- Các chỗ sửa sau lượt soát lần ba của A, B, C và trang ghép.
