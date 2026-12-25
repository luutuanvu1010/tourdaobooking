# Đề xuất quyết định A: Cửa mở vé và hạn mức trả sau chỉ xét số nợ với Tour Đảo

- Trạng thái: **chủ đã duyệt 25/12/2026, «ok theo khuyến nghị»** (nguyên văn và phạm vi: dòng «Lời duyệt» ở đầu `TRANG-GHEP.md`); trước đó là đề xuất. AI soạn, không tự duyệt. Chưa có số ADR (phiên trên máy của chủ đặt số khi chép vào docs/adr/). Mã được đọc: 9418fd4d. Bản 4, sửa sau một vòng kiểm độc lập và hai lượt soát lại (mục 13).
- Việc lớn (tiền); hai quyết định chạm tiền (Đ2, Đ4) và một quyết định về nghĩa, chữ của màn quét vé (Đ9); không migration, không ô quyền, không dòng sổ mới.
- **Xây trên lỗ đang hở: L1, mức cao** (người kiểm độc lập chấm HIGH). Đang vá ở nhánh riêng, đi trước A; A không phát hành khi L1 chưa vá. Bản vá chưa phát hành thì L1 phải có mục trong `docs/quyen-hoan.json` (phiên điều phối soạn mục đề nghị, chủ định hạn). Không chạm HC-5.19, HC-4.2: không migration, không ghi sổ.
- `B/`, `O/`, `V/` = `src/modules/` billing, orders, ve-dien-tu; `S/` = `src/shared/`. **(T)** chạy lệnh thật trên cơ sở dữ liệu tạm (khung `tests/audit/harness.mjs`); **(H)** chạy hàm thuần của kho; **(tay)** đi tay.

## 1. Tóm tắt cho chủ

**Đổi gì** (đơn của đối tác):
1. Vé mở khi đối tác đã trả đủ cho Tour Đảo (Phiếu công nợ về 0); thôi hỏi thêm «khách đã trả đủ giá bán lẻ chưa».
2. Xét hạn mức trả sau: đơn mới, và phần tăng khi sửa đơn, đo bằng số đối tác sẽ nợ (giá đại lý cộng phí đưa đón), không bằng giá bán lẻ.
3. Màn quét vé thôi báo «Đơn chưa thu đủ, báo văn phòng trước khi thu khách» ở đơn của đối tác; báo đúng việc là đối tác chưa trả đủ.

**Vì sao.** Đây là hai chỗ cuối mà việc giữa Tour Đảo và đối tác còn nhìn tiền giữa đối tác và khách. Chưa đổi thì chưa bỏ được dòng khai «Khách đã trả bạn».

**Được.** Đơn 1.050.000 ₫ (đối tác trả 997.500 ₫) chiếm 997.500 ₫ hạn mức lúc xét, không phải 1.050.000 ₫. Vé mở cùng lúc Phiếu về 0; hôm nay có ca tổ chức đối tác trả đủ mà vé vẫn khoá. Đóng một kẽ đang có: sửa số khách làm nợ tăng mà tổng bán lẻ không tăng thì hôm nay không bị xét hạn mức (dựng thử: nợ 1.100.000 ₫ vượt hạn mức 1.050.000 ₫).

**Mất.** Đơn văn phòng lập hộ có ba ca đang mở vé ngay sẽ khoá (câu 1): khách trả tại quầy nhà cung cấp, chờ Kế toán xác nhận; phí đưa đón lớn hơn hoa hồng mà đối tác chưa trả phí; nhân viên ghi «Công ty thu» tiền mặt, chờ Kế toán (ca này màn không cho chọn ở đơn của đối tác, chỉ gặp khi gọi thẳng máy chủ hoặc ở đơn cũ).

**Cần bạn chấp nhận rõ khi duyệt:**
- Đối tác có phần hạn mức còn lại nằm giữa hai cách đo sẽ bị buộc «Trả sau» ở đơn đó và mất lựa chọn «Trả lúc check-in». Tức Công ty cho nợ ở nhiều đơn hơn.
- Sau khi phát hành, vé đã mở có thể khoá lại ở ba ca bị siết nêu trên.
- Cửa vé được nới ở chiều ngược lại: vé mở khi đối tác hết nợ dù khách chưa trả đủ giá bán (ví dụ Tour Đảo thu hộ đủ giá đại lý).
- Sau khi đóng kẽ nói ở mục «Được», sửa số khách của đơn trả sau có thể bị từ chối vì vượt hạn mức dù tổng giá bán không tăng; hôm nay không xảy ra.
- Hai cửa này chỉ được canh ở mã máy chủ, không có lớp canh ở cơ sở dữ liệu.

**Lỗi có sẵn, mức cao, vá riêng trước A:** người của tổ chức đối tác tự ghi «Tôi thu» là Nền tảng coi như tổ chức đã trả; hạn mức trống lại dù chưa đồng nào về.

Không đổi dữ liệu. Lùi được tới khi đề xuất B có đơn đầu tiên (mục 8).

## 2. Quyết định

- **Đ1. Đơn nào:** đã xác nhận, chưa huỷ, có Phiếu công nợ, bên đặt mang một loại đối tác được hưởng khác «Khách lẻ». Ba nhóm theo người lập: (a) đối tác tự lập cho mình; (b) nhân viên Tour Đảo lập hộ; (c) người của tổ chức đối tác lập thay mặt tổ chức.
- **Đ2. Cửa mở vé** của đơn Thanh toán ngay thuộc Đ1, **cả ba nhóm**, kể cả đơn «Trả lúc check-in»: điều kiện tiền chỉ còn **Công nợ còn lại ≤ 0** của hàm «Công nợ đại lý»; không nhánh nào so với phải thu bán lẻ. Tổng công nợ ≤ 0 thì giữ cửa hôm nay.
- **Đ3.** Đã bỏ sau vòng kiểm.
- **Đ4. Hạn mức:** «số tiền của đơn này» ở cổng hạn mức là **«Đối tác trả Công ty»** = tổng giá đại lý + phí đưa đón (dòng thiếu mức tính giá bán lẻ): lúc lưu (bản chụp dự kiến), xác nhận (bản chụp ghi cùng lô), sửa tăng, và phép thử «Trả sau dùng được» của ADR-0224. Sửa tăng: qua cổng khi **Tổng công nợ tăng**, đo đúng phần tăng đó (kể cả đơn «theo duyệt»), bất kể tổng bán lẻ. Công thức «Đang nợ», «Hạn mức khả dụng» không đổi.
- **Đ5. Chữ** theo câu 2; chữ mới vào bảng tham chiếu.
- **Đ6.** Không migration, không dấu theo đơn; áp cho mọi đơn đã xác nhận.
- **Đ7. Tiền đề, không phải quyết định của A:** bản vá L1 đi trước. Mã đang lệch ADR-0182 Đ1 mục 6 («Không tính: khoản đại lý tự khai») và ADR-0170 Đ2 mục 2, nên chỉ là sửa mã.
- **Đ8. Giữ:** đơn Trả sau, đơn «Khách lẻ», đơn không phiếu; cửa huỷ, đổi bên đặt, nhắc hạn, «Duyệt trả sau» (đã đọc số nợ).
- **Đ9. Màn quét vé.** Ở đơn thuộc Đ1 (kể cả đơn Trả sau quá hạn), cảnh báo vàng lúc quét hiện khi vé đã giao mà cửa tiền không đạt; sau A điều đó nghĩa là «đối tác còn nợ Tour Đảo». Vì vậy: (i) thôi dùng câu «Đơn chưa thu đủ, báo văn phòng trước khi thu khách» và thôi hiện số «còn thiếu … đ» (số đó nay là nợ của đối tác, không phải số cần thu của khách); (ii) ở bản A dùng một câu chung cho mọi đơn thuộc Đ1 (chữ: câu 2); tách hai ca theo dấu «Trả lúc check-in» để tới bản B cùng C, khi đã có số «Cần thu của khách»; (iii) vẫn là cảnh báo, người quét xác nhận thì cho đi; mã kết quả không đổi. Đơn «Khách lẻ», đơn không phiếu giữ câu hôm nay. **Chờ C:** hiện số cần thu hộ ngay trên màn quét.

## 3. Ví dụ «xong khi»

Đơn mẫu: bán lẻ 1.050.000, mức 5 %, giá đại lý 997.500 (H). «Nay» = cờ mở vé của Nền tảng (T); «A» = Phiếu còn ≤ 0 (T). «/» ngăn hai thời điểm.

| # | Sự việc | Phiếu còn | Nay | A |
|---|---|---|---|---|
| 1 | (a) nộp 997.500 kèm khai «Khách đã trả bạn 1.050.000 ₫»: chờ, bị từ chối / đã xác nhận | 997.500 / 0 | khoá / mở | khoá / mở |
| 2 | (a) khách cọc đối tác 500.000, hướng dẫn viên thu 550.000 / đối tác nộp 447.500, đã xác nhận | 447.500 / 0 | khoá / mở | khoá / mở |
| 3 | (a) hướng dẫn viên «Tôi thu» hoặc Kế toán ghi «Công ty thu» 1.000.000 | −2.500 | khoá | **mở** |
| 4 | (a) quầy nhà cung cấp thu 1.050.000: chờ / Kế toán xác nhận | 997.500 / −52.500 | khoá / mở | khoá / mở |
| 5 | (b) Bán hàng «Tôi thu» 997.500 | 0 | khoá | **mở** |
| 6 | (b) Bán hàng ghi «Công ty thu» tiền mặt 1.050.000 (màn không có lựa chọn này; gọi thẳng máy chủ thì nhận): chờ / Kế toán ghi nhận | 997.500 / −52.500 | mở / mở | **khoá** / mở |
| 7 | (b) quầy thu 1.050.000: chờ / Kế toán xác nhận | 997.500 / −52.500 | mở / mở | **khoá** / mở |
| 8 | (b) «bên đặt nhận» 1.050.000 / đối tác nộp 997.500 (cả qua ghi thay) | 997.500 / 0 | khoá / mở | khoá / mở |
| 9 | (b) giá đại lý 900.000 + phí 50.000, bán lẻ 1.000.000: «Tôi thu» 900.000 / 950.000 | 50.000 / 0 | khoá / khoá | khoá / **mở** |
| 10 | (b) phí 150.000, hoa hồng 100.000: «Tôi thu» đủ bán lẻ 1.000.000 | 50.000 | mở | **khoá** |
| 11 | (c) Kế toán ghi thay 997.500, đã xác nhận | 0 | khoá, đòi thêm 52.500 | **mở** |
| 12 | (c) người lập tự ghi «Tôi thu» 1.050.000, chưa đồng nào về | hôm nay −52.500 (sai, L1); sau bản vá 997.500 (tay) | khoá | khoá |

Còn buộc khai kèm thì bỏ vế bán lẻ **không đổi** luồng thường (1, 2, 4, 8): nộp không kèm khai bị 409 (T), nên sổ bán lẻ luôn đủ khi đối tác đã nộp. **Nới:** 3, 5, 9, 11. **Siết:** 6, 7, 10.

| # | Hạn mức | Nay | A |
|---|---|---|---|
| 13 | Hạn mức 1.000.000, chưa nợ, văn phòng lưu đơn mẫu Trả sau | từ chối (T): «Đơn trả sau 1.050.000 ₫ vượt hạn mức khả dụng của bên đặt là 1.000.000 ₫ (…).» | đo 997.500, qua (H) |
| 14 | Hạn mức 2.000.000, đã có một đơn: «Đang nợ» 997.500, khả dụng 1.002.500 ở màn Hạn mức trả sau và «Trả sau của tôi» (T). Lưu đơn thứ hai | từ chối (T) | qua, nợ 1.995.000 (H); hạn mức 1.994.999 thì từ chối (H) |
| 15 | Có phí: 900.000 + 50.000, bán lẻ 1.000.000 | đo 1.050.000; thành nợ 950.000 (T) | đo 950.000 (H) |
| 16 | Hạn mức 1.000.000, đối tác lưu đơn mẫu «Thanh toán ngay» | nhận (T) | từ chối, chỉ còn «Trả sau» (H) |

Dòng 18, 19: đơn Trả sau đã xác nhận, 2 người lớn, 1 trẻ em, 1 người cao tuổi; giá 500.000 / 400.000 / 300.000, hoa hồng mỗi khách 200.000 / 0 / 300.000; bán lẻ 1.700.000, Tổng công nợ 1.000.000; hạn mức hạ còn 1.050.000, khả dụng 50.000 (T).

| # | Sự việc | Nay | A |
|---|---|---|---|
| 17 | Đơn «Trả lúc check-in», nhóm (a) lẫn (b): hướng dẫn viên thu tiền mặt 1.000.000 / thu nốt 50.000; Phiếu −2.500 / −52.500 | khoá / mở (T) | **mở** / mở (T) |
| 18 | Bớt 1 người lớn, thêm 1 trẻ em: bán lẻ 1.600.000 (giảm 100.000), Tổng công nợ 1.100.000 (tăng 100.000) | lệnh qua, không qua cổng; «Đang nợ» 1.100.000 vượt hạn mức 1.050.000 (T) | **từ chối**: phần tăng 100.000 > khả dụng 50.000 (H) |
| 19 | Thêm 1 người cao tuổi: bán lẻ tăng 300.000, Tổng công nợ vẫn 1.000.000 (H) | từ chối (T): «Số tiền tăng thêm 300.000 ₫ vượt hạn mức khả dụng của bên đặt là 50.000 ₫ (…).» | **qua**: nợ không tăng |
| 20 | Đơn «Trả lúc check-in», khách đã đưa đối tác 500.000, nhóm (a) lẫn (b): đối tác nộp 447.500 trước, Phiếu còn 550.000 / hướng dẫn viên thu 550.000, Phiếu 0 | khoá / mở (T) | khoá / mở (T) |
| 21 | như 20, đối tác nộp đủ 997.500 trước, Phiếu 0 / hướng dẫn viên thu 550.000, Phiếu −550.000 (Tour Đảo nợ lại đối tác) | mở / mở (T) | mở / mở (T) |

Dòng 2, 20, 21 là hành vi hôm nay, A không đổi (mục 11). Hôm nay khi đối tác nộp trước, form buộc khai kèm «Khách đã trả bạn 550.000 ₫», nên sau khi thu hộ sổ bán lẻ ghi khách trả dư 550.000 (T).

Đơn mẫu hôm nay chiếm 1.050.000 lúc xét, 997.500 khi thành nợ; theo A là 997.500 cả hai lúc. Lúc phát hành không đối tác nào đổi trạng thái; chỉ lần xét sau đó đổi, khi phần khả dụng nằm giữa hai cách đo.

## 4. Thay, sửa điều nào của quyết định cũ

Đã đọc trọn phần quyết định của ADR-0168, 0170 (Đ2), 0181, 0182 (Đ1 đến Đ3), 0224, 0272, 0273, 0279, 0280.

| ADR, điều | Nguyên văn | Thay bằng |
|---|---|---|
| 0182 Đ2 mục 12 | «vé mở khi **cả hai** đúng: (i) khách đã trả đủ theo sổ […]; và (ii) **Công nợ còn lại theo Đ1 ≤ 0**»; «Đơn của nhân viên văn phòng không đổi.» | chỉ còn (ii); áp cả nhóm (b), (c) |
| 0182 Đ2 mục 11 | tài khoản Đối tác không có phiếu «**giữ cổng vé cùng cách ghi như hôm nay**» | nhóm (c) theo Đ2 |
| 0170 Đ2 mục 1, 2 | «số tính để mở vé chỉ gồm tiền đã về công ty»; «Đơn do nhân viên văn phòng lập giữ quy tắc cũ» | Đ2: so số nợ |
| 0272 Đ2 mục 2, 3 | «**Không trừ** […] khoản «Công ty thu», kể cả chuyển khoản do nhân viên ghi đang chờ Kế toán xác nhận; khoản quầy nhà cung cấp thu»; «Luật áp cho mọi bên đặt, kể cả khách lẻ.» | Đ2: khoản chờ Kế toán chưa tính; 0272 còn áp cho đơn «Khách lẻ», đơn không phiếu |
| 0168 Đ2 mục 3, 5 | «nợ + đơn này vượt hạn mức»; «làm tăng phải thu của đơn `CREDIT` đã xác nhận» | «đơn này» = «Đối tác trả Công ty»; «tăng Tổng công nợ» |
| 0197 mục 3; 0251 Q1 mục 6; 0224 Đ1 mục 2 | «Hạn mức trả sau kiểm trên toàn bộ tổng đơn»; «số đo vẫn là tiền dịch vụ sau giảm + phí»; «**tổng tiền của chính đơn này**» | «Đối tác trả Công ty»; vẫn cộng phí, không trừ cọc |
| 0280, 0273, 0279, 0181 | không câu nào bị thay; 0280 ghi «**Không đổi lượt này:** […] trình ở lượt sau.» | A là lượt đó; 0273 Đ1 mục 7: «phần tăng» đo theo Tổng công nợ |

## 5. Không làm ở quyết định này

- Bản vá L1 (việc riêng, đi trước).
- Đơn «Khách lẻ» do nhân viên lập (2b), «hai cửa lập riêng», dời mốc ghi nợ.
- Phần của B và của C (mục 11).
- Vế «cọc của khách còn ở tay đối tác» ở cửa huỷ (`O/tra-sau-cong.ts:174-177`) và bước chốt (`B/rules.ts:1124`): tự về 0 khi B, C thôi sinh dòng giữ hộ cho ô cọc.
- Luật vé riêng cho đơn «Trả lúc check-in» (ví dụ «thu hộ đủ là mở vé»).

## 6. Câu hỏi cho chủ

**Câu 1. Đơn văn phòng lập hộ đối tác mở vé theo luật nào?**
- (a) Một luật «đối tác hết nợ thì mở». Được: cùng số với Phiếu công nợ. Mất: ba ca siết (dòng 7, 10 gặp được trên màn; dòng 6 chỉ khi gọi thẳng máy chủ). Ghi «Tôi thu» vẫn mở ngay.
- (b) Giữ cách hôm nay, thêm «hết nợ thì mở». Được: không ca nào bị siết. Mất: còn một cửa so giá bán lẻ; dòng 10 vẫn mở vé khi đối tác nợ phí.
- **Khuyến nghị (a).** Chưa có số liệu thật về ba ca bị siết.

**Câu 2. Chữ.**
- Câu khoá vé: (a) dùng lại hai câu đang có («Đang chờ đối tác nộp tiền về công ty nên chưa xem hoặc gửi được vé.»; «Vé mở sau khi Công ty ghi nhận bạn đã nộp tiền.»); (b) câu mới: «Đối tác chưa trả đủ cho Tour Đảo nên chưa xem hoặc gửi được vé.», có hoặc không kèm số nợ. **Khuyến nghị (a).**
- Câu vượt hạn mức của văn phòng: (a) «Đơn trả sau này đối tác trả Công ty 997.500 ₫, vượt hạn mức khả dụng của bên đặt là …»; (b) khuôn cũ, đổi số: «Đơn trả sau 997.500 ₫ vượt …». **Khuyến nghị (a).** Câu không số của đối tác giữ nguyên.
- Câu vàng ở màn quét cho đơn của đối tác (Đ9). Người thấy là người quét vé: Bán hàng, Quản lý bán hàng, Kế toán, Quản trị, Quản trị hệ thống, Hướng dẫn viên, Tài xế công ty. (a) hai câu theo dấu «Trả lúc check-in»: đơn thường «Đối tác chưa trả đủ cho Tour Đảo, báo văn phòng. Không thu thêm của khách.»; đơn «Trả lúc check-in» «Đối tác chưa trả đủ cho Tour Đảo. Xem số cần thu của khách ở Việc của tôi, thu xong thì quét lại.»; (b) một câu chung «Đối tác chưa trả đủ cho Tour Đảo, báo văn phòng trước khi cho khách đi.»; (c) giữ câu hôm nay; mất: bảo đừng thu, trong khi ở đơn «Trả lúc check-in» chính khoản thu hộ làm hết nợ. **Khuyến nghị (b) cho bản A.** Phương án (a) hỏng khi A đi trước C: số ở «Việc của tôi» lúc đó vẫn là «còn lại theo giá bán»; câu «Không thu thêm của khách» chỏi với chính màn đó; người quét không phải hướng dẫn viên không có màn đó. (a) là chữ của bản phát hành B cùng C, khi đã có số «Cần thu của khách».

## 7. Đối chiếu

- **Oracle** (`docs/Ref/Oracle-crm-triet-ly-va-checklist.md` dòng 31): hạn mức công nợ thuộc tài khoản của quan hệ thương mại, nên đo bằng số bên nợ phải trả; mỗi số tiền một hàm. A theo. **Lệch** C5 (`docs/Ref/tieu-chi-doi-chieu.md`): hai cửa chỉ canh ở mã vì số nợ là số tính (như ADR-0272, 0279).
- **MWG** (`docs/Ref/MWG-5-tru-cot.md`): T2 một sự thật (Phiếu, «Còn thu», cửa vé, hạn mức một số); T3 không dựa lời khai; T4 bước nhỏ, không thêm bảng, màn, công tắc.
- **Kernel 18:** dòng 9, 10; dòng 13 không đổi. **Hiến chương:** 5.4; 5.6 (số đo lúc xác nhận dùng bản chụp ghi cùng lô); 5.1 (lệch trên); 5.17 (chưa có ca sổ vàng cho hai cửa); 5.27.
- **Chọn:** theo cả hai, chấp nhận lệch 5.1. Lỗi thật chặn được: dòng 11 (trả đủ mà vé khoá), 13, 14 (từ chối dù nợ thêm vẫn trong hạn mức), 18 (nợ vượt hạn mức mà không qua cổng); mở đường cho B.

## 8. Cửa một chiều hay hai chiều; cách lùi

- **Trước khi B phát hành:** hai chiều. Phát hành lại bản trước là về luật cũ. Không lấy lại được vé đã mở và đơn Trả sau đã xác nhận nhờ cách đo mới.
- **Sau khi B đã có đơn mang dấu luật mới:** không lùi riêng A, chỉ sửa tiến. Lý do: đơn đó không có khoản khai kèm, cửa cũ đòi sổ bán lẻ thu đủ nên sẽ khoá vé mãi; bản B (mục 8) cũng ghi: bản cũ không dùng được cho các đơn đó, chỉ sửa tiến.

## 9. Chuyển tiếp

- **Thứ tự cứng:** vá L1, rồi A (một luật cho cả ba nhóm), rồi B cùng C. A một mình vô hại: còn khai kèm thì chỉ đổi các ô in đậm của mục 3.
- **Áp mọi đơn, không dấu:** cửa chỉ đọc, không ghi sổ; số nợ đơn cũ, đơn mới đã là một hàm; B cần A phủ cả đơn đang mở.
- Trước phát hành, phiên trên máy của chủ chạy lệnh chỉ đọc trên bản chạy thật (khuôn `scripts/bang-don-doi-so-adr-0280.mjs`), trình chủ: đơn đang mở đổi kết quả cửa vé; đối tác có phần khả dụng nằm giữa hai cách đo.
- Vé đã mở mà theo A bị khoá (dòng 6, 7, 10): nhân viên không xem lại được ảnh tới khi hết nợ (đọc mã `S/tra-sau.ts:225`, chưa chạy); đường dẫn đã gửi khách vẫn xem được (`V/index.ts:1130`); lúc quét, các vé đó ra cảnh báo vàng của Đ9.
- Nháp Trả sau lưu trước A được xét lại lúc xác nhận theo cách đo mới; đơn Trả sau đã xác nhận không đổi gì.

## 10. Cho người thi công

- **Cửa vé** `B/dat-coc.ts:44-100`. Bỏ vế `t.daThu < t.phaiThu` (`:71`, `:88`) là **chưa đủ**: hai chỗ trả về khi cửa đạt (`:74`, `:89`) và nhánh trả sớm (`:56`) vẫn đưa `daThu: t.daThu, phaiThu: t.phaiThu` (số bán lẻ), mà kho vé so `daThu ≥ phaiThu` (`thuDu`, `V/rules.ts:37`); đơn mà sổ không ghi tiền khách (đơn luật mới của B) sẽ khoá mãi. Phải đổi **cặp số trả về** cho đơn thuộc Đ2: đọc phiếu trước mọi nhánh (`congNoNhieuDon`, `B/cong-no-dai-ly.ts:49`), rồi (1) trả `daThu` = Đã thu, `phaiThu` = Tổng công nợ của phiếu, hoặc (2) thêm một trường riêng vào kiểu tiêm (`S/router.ts:573, 870`) cho `thuDu` đọc. Khuyến nghị (2): `choDoiTacNop` (`V/rules.ts:42`), `nguoiLapCamTien` (`V/index.ts:201`), số «còn thiếu» của màn quét (`V/index.ts:1081`) đọc cùng cặp số, phải sửa cùng lúc. Bỏ điều kiện `coPhieuNopTien` (`:94-100`) cho nhóm (c). «Khác Khách lẻ»: `benDoiTacKhongLe` (`B/duyet-tra-sau-repo.ts:40`). Câu khoá: `V/index.ts:167, 821`, `S/ve-cau-khoa.ts`.
- **Màn quét (Đ9):** câu ở `S/ket-qua-quet.ts:39`, cờ ở `:55`, nối số «còn thiếu» ở `V/index.ts:1081`. Ở bản A route chỉ cần biết đơn thuộc Đ1; dấu «Trả lúc check-in» (`donChoQuet`, `O/index.ts:668`; đã đọc ở `B/kenh-thu-repo.ts:67`) để tới bản B cùng C. Số ở «Việc của tôi» hôm nay là còn lại theo giá bán (`web/viec-cua-toi.ts:593`). Mã `CHUA_THU_DU` và ô xác nhận (`web/quet-ve-may.ts:24`) giữ nguyên; người quét theo hai ô `ve.quet.tinh`, `ve.quet.xem` (`S/permissions.ts:330-331`), không đổi. Bài phải đổi: `src/shared/ket-qua-quet.test.ts`, `V/quet-route.test.ts` (`:264`, `:445`).
- **Hạn mức**, đổi số ở nơi gọi: `O/xac-nhan-chung.ts:308` (dời `chupDon`, `:353-357`, lên trước); `O/index.ts:1804, 2074` (lưu; `chupThuTheoThan`, `O/tinh-thu.ts:12`); `O/index.ts:1037-1040` (sửa tăng). Lối thoát sớm `tongMoi <= order.total` ở `O/tra-sau-cong.ts:133` đang so tổng bán lẻ: đổi thành «Tổng công nợ không tăng» (dòng 18, 19). Một hàm thuần chung với `ghepGiaDaiLy` (`O/gia-dai-ly.ts:34-71`). Đổi tên `DonTraSau.total` (`O/tra-sau-cong.ts:39`) để sót nơi gọi thì typecheck đỏ. Câu: `S/tra-sau.ts:172`.
- **L1 (việc riêng):** gốc ở `B/service.ts:269`, `B/cong-no-dai-ly.ts:77`, `B/rules.ts:201`. Luật vá do người điều phối chốt, xét theo người cầm tiền: trong `soChuaVeCongTy`, khoản vai `STAFF` chỉ được miễn khi người cầm không phải người phía đối tác; «người phía đối tác» đọc từ dữ liệu bền của đơn và hồ sơ (đơn lập thay mặt tổ chức; người cầm là hồ sơ người lập đơn hoặc người của tổ chức bên đặt), không dùng `created_by` của khoản thu.
- **Migration:** không. **`scripts/audit-checks.mjs`:** không đổi (R-BIL-1, 2, 13, 16, R-ORD-DC1 thuộc B).
- **Bài kiểm (đỏ trước):** tệp mới theo 21 dòng mục 3; «số đo lúc xác nhận = Tổng công nợ của phiếu ngay sau xác nhận». Phải đổi: `src/ve-tien-ben-dat-cam.test.ts`, `src/modules/ve-dien-tu/doi-tac-mo-ve.test.ts`, `src/tra-sau-xac-nhan.test.ts`, `src/tra-sau-duong-ghi.test.ts`, `src/modules/orders/phi-don-xac-nhan.test.ts:210, 466`; e2e `tra-sau`, `khoan-nop`, `ve-dien-tu`.
- **Sổ vàng:** `golden/` chưa có ca cho hai cửa; thêm một tệp từ mục 3, chủ hoặc Kế toán xác nhận. **Kèm:** `docs/SO-HANG-RAO.md:920, 951, 963`; dòng «Hạn mức khả dụng» của bảng tham chiếu; kịch bản Chrome khối vé, màn quét, màn Tạo đơn.

## 11. Giao diện với đề xuất B và C

Đã đọc lại mục 2, 8, 11 của bản B (bản sau kiểm) và bản C tối 24/12 (có thể còn đổi):
- **B** bỏ khai kèm, thêm dấu theo đơn, đóng đường ghi tiền khách phía đối tác. Bản B sau kiểm (Đ12): đơn mang dấu luật mới luôn theo công nợ đại lý, không hỏi điều kiện kênh thu nữa. Vì vậy A phải phủ cả nhóm (c): giữ cửa cũ thì đơn mang dấu sẽ khoá vé mãi. A không cần dấu của B, không đụng bước chốt và «Hoàn thành».
- **C:** A không đọc số «khách đã trả đối tác» và số «nhờ Tour Đảo thu hộ». Theo lời người điều phối, số hướng dẫn viên cần thu do một hàm thuần ở `src/shared/` tính; `billing` không đọc hai cột đó.
- **Đơn «Trả lúc check-in»:** cửa vé không có nhánh riêng (`B/dat-coc.ts:44-100`), nên Đ2 áp cả đơn này. Trình tự (dòng 2, 20, 21, đã chạy): trước khi hướng dẫn viên ghi thu thì chưa có đồng thu hộ nào. Đối tác chuyển 447.500, Phiếu còn 550.000, vé khoá; hướng dẫn viên ghi thu 550.000 thì Phiếu về 0, vé mở đúng lúc đó. Muốn có vé trước giờ check-in thì đối tác phải chuyển đủ 997.500; sau khi thu hộ, Tour Đảo nợ lại đối tác 550.000. **Đây là hành vi hôm nay ở cả nhóm (a) và (b); A không đổi.** A chỉ đổi: thu hộ đủ giá đại lý mà thiếu so với bán lẻ thì vé mở (dòng 17, cả hai nhóm); ở nhóm (b), ba ca siết của dòng 6, 7, 10 (suy từ mã cho đơn check-in). «Thu hộ đủ số nhờ thu là mở vé» là cho nợ qua lúc check-in, cần quyết định riêng.
- **Màn quét vé:** Đ9 là phần A tự làm được trước B, C. Đơn chưa hết nợ thì vé chưa giao, màn quét báo đỏ «Vé chưa được giao cho khách, báo văn phòng»; hôm nay cũng vậy (bài `V/quet-route.test.ts:286`), A không đổi. Sau A, ca dòng 3, 17 quét ra xanh dù khách còn thiếu so với giá bán lẻ. Chờ B cùng C: số cần thu hộ trên màn quét và ở «Việc của tôi», và chữ tách hai ca (phương án (a) của câu 2).

## 12. Điều chưa kiểm, điều chưa chắc

- **L1 (T, hai người kiểm tái hiện được):** người quản lý lập đơn Trả sau thay mặt tổ chức, «Đang nợ» 997.500; tự ghi «Tôi thu» 1.050.000 thì «Đang nợ» về 0, đơn Trả sau thứ hai xác nhận được, bước chốt cũng qua. Chưa đếm đơn thật; chưa có mã bản vá ở nhánh này nên dòng 12 cột sau vá là đi tay.
- Chưa nhìn màn chạy thật, chưa có số liệu thật: số đơn đang mở ở dòng 3, 5 đến 7, 9 đến 11, 17.
- Cột «A» là số Phiếu hôm nay hoặc hàm thuần, chưa có mã của A; vì vậy ca vàng của màn quét sau A cũng chưa chạy được (hai tệp bài quét hiện có chạy xanh ở mã này). Dòng 11, 12 chạy với người quản lý lập.
- Chưa chạy: đơn «theo duyệt» sửa tăng; đơn có Tổng công nợ ≤ 0; tải thêm một lượt đọc phiếu mỗi lần xét vé.
- Dòng 6: màn bỏ lựa chọn «Công ty» ở đơn mang dấu «chỉ thu hộ tiền mặt» (`S/ben-kia-hien-thi.ts:32-33`, `web/order.ts:755`); máy chủ vẫn nhận tiền mặt (T). Đơn cũ không mang dấu thì màn còn lựa chọn đó: chưa đếm.
- Câu vượt hạn mức nêu số theo giá đại lý: chưa soát mọi vai có ô xem hoa hồng. Chưa hỏi Kế toán về ba ca bị siết.

## 13. Vòng kiểm

**Lượt một** (một người kiểm độc lập, chỉ đọc, bản 1): L1 tái hiện được, mức cao; 11 dòng mục 3 chạy lại đúng; «đủ để trình nếu sửa mục Quan trọng». Bản 2 đã sửa: L1 vá trước (Đ7 thành tiền đề, bỏ Đ3 và câu hỏi về L1); mục 8, 11 khớp bản B, C; thêm dòng 17 đến 19.

**Lượt soát lại** (người kiểm độc lập khác, bản 2): cả lượt «chưa đủ để trình». Xác nhận đúng: Đ3 đã bỏ, lối thoát sửa tăng, đường lùi, dòng 17 đến 19; A đi một mình không có ca xấu mới. Bản 3 sửa, người soạn tự mở mã từng điểm:
1. (Nặng) Màn quét đổi nghĩa: thêm Đ9, chữ ở câu 2, người thấy câu, tệp và bài ở mục 10, phần chờ C. Mã cho thấy vàng chỉ hiện khi vé đã giao (`S/ket-qua-quet.ts:68, 74`); đơn đối tác chưa hết nợ ra đỏ «chưa giao».
2. «Trả lúc check-in»: chạy ba trình tự cho nhóm (a) và (b), thêm dòng 20, 21; mục 11 ghi rõ đây là hành vi hôm nay.
3. Mục 10: bỏ vế so chưa đủ, phải đổi cặp số trả về (`B/dat-coc.ts:56, 74, 89`).
4. Mục 1, câu 1: ba ca siết; dòng 6 chỉ gọi được qua máy chủ ở đơn của đối tác (đã chạy).
5. Mục 1 «Được»: A đóng kẽ của dòng 18.
6. Mục 1 thêm khối «Cần bạn chấp nhận rõ khi duyệt».
7. Đầu tệp: L1 mức cao, vá ở nhánh riêng, phải có mục trong sổ hạn khi bản vá chưa phát hành.

**Lượt soát lần ba** (bản 3): «đủ để trình chủ nếu sửa». Bản 4 sửa:
1. Câu vàng màn quét: khuyến nghị đổi sang (b), một câu chung, cho bản A; (a) để tới bản B cùng C. Đ9, mục 10, 11 sửa theo (số ở «Việc của tôi» hôm nay: `web/viec-cua-toi.ts:593`).
2. Mục 1, khối «Cần bạn chấp nhận rõ»: thêm việc cửa vé được nới ở chiều ngược lại, và việc sửa số khách đơn trả sau có thể bị từ chối sau khi đóng kẽ dòng 18.
3. Mục 10, dòng L1: giữ chữ «xét theo người cầm tiền, không dùng `created_by`».
