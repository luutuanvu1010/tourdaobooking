# Đề xuất quyết định A: Cửa mở vé và hạn mức trả sau chỉ xét số nợ với Tour Đảo

- Trạng thái: đề xuất, chờ chủ duyệt. AI soạn, không tự duyệt. Chưa có số ADR (phiên trên máy của chủ đặt số khi chép vào docs/adr/). Mã được đọc: 9418fd4d. Bản 2, sửa sau một vòng kiểm độc lập (mục 13).
- Việc lớn (tiền); hai quyết định chạm tiền (Đ2, Đ4); không migration, không ô quyền, không dòng sổ mới.
- **Xây trên lỗ đang hở: L1** (người kiểm chấm mức cao; đang vá ở một việc riêng, đi trước A; A không phát hành khi L1 chưa vá). Không chạm HC-5.19, HC-4.2: không migration, không ghi sổ.
- `B/`, `O/`, `V/` = `src/modules/` billing, orders, ve-dien-tu; `S/` = `src/shared/`. **(T)** chạy lệnh thật trên cơ sở dữ liệu tạm (khung `tests/audit/harness.mjs`); **(H)** chạy hàm thuần của kho; **(tay)** đi tay.

## 1. Tóm tắt cho chủ

**Đổi gì** (đơn của đối tác):
1. Vé mở khi đối tác đã trả đủ cho Tour Đảo (Phiếu công nợ về 0); thôi hỏi thêm «khách đã trả đủ giá bán lẻ chưa».
2. Xét hạn mức trả sau: đơn mới, và phần tăng khi sửa đơn, đo bằng số đối tác sẽ nợ (giá đại lý cộng phí đưa đón), không bằng giá bán lẻ.

**Vì sao.** Đây là hai chỗ cuối mà việc giữa Tour Đảo và đối tác còn nhìn tiền giữa đối tác và khách. Chưa đổi thì chưa bỏ được dòng khai «Khách đã trả bạn».

**Được.** Đơn 1.050.000 ₫ (đối tác trả 997.500 ₫) chiếm 997.500 ₫ hạn mức lúc xét, không phải 1.050.000 ₫. Vé mở cùng lúc Phiếu về 0; hôm nay có ca tổ chức đối tác trả đủ mà vé vẫn khoá.

**Mất.**
- Đơn văn phòng lập hộ: hai ca đang mở vé ngay sẽ phải chờ Kế toán xác nhận (câu 1).
- Đối tác còn nợ phí đưa đón thì vé chưa mở, dù khách đã trả đủ giá bán lẻ.
- Đối tác được trả sau ở nhiều đơn hơn; ở các đơn đó không còn chọn «Thanh toán ngay», nên cũng mất lựa chọn «Trả lúc check-in».
- Tour Đảo thu hộ đủ giá đại lý, chưa đủ giá bán lẻ: vé vẫn mở.

**Lỗi có sẵn, vá riêng trước A:** người của tổ chức đối tác tự ghi «Tôi thu» là Nền tảng coi như tổ chức đã trả; hạn mức trống lại dù chưa đồng nào về.

Không đổi dữ liệu. Lùi được tới khi đề xuất B có đơn đầu tiên (mục 8).

## 2. Quyết định

- **Đ1. Đơn nào:** đã xác nhận, chưa huỷ, có Phiếu công nợ, bên đặt mang một loại đối tác được hưởng khác «Khách lẻ». Ba nhóm theo người lập: (a) đối tác tự lập cho mình; (b) nhân viên Tour Đảo lập hộ; (c) người của tổ chức đối tác lập thay mặt tổ chức.
- **Đ2. Cửa mở vé** của đơn Thanh toán ngay thuộc Đ1, **cả ba nhóm**, kể cả đơn «Trả lúc check-in»: điều kiện tiền chỉ còn **Công nợ còn lại ≤ 0** của hàm «Công nợ đại lý»; không nhánh nào so với phải thu bán lẻ. Tổng công nợ ≤ 0 thì giữ cửa hôm nay.
- **Đ3.** Đã bỏ sau vòng kiểm (bản 1 để nhóm (c) ở cửa cũ tới khi vá L1).
- **Đ4. Hạn mức:** «số tiền của đơn này» ở cổng hạn mức là **«Đối tác trả Công ty»** = tổng giá đại lý + phí đưa đón (dòng thiếu mức tính giá bán lẻ): lúc lưu (bản chụp dự kiến), xác nhận (bản chụp ghi cùng lô), sửa tăng, và phép thử «Trả sau dùng được» của ADR-0224. Sửa tăng: qua cổng khi **Tổng công nợ tăng**, đo đúng phần tăng đó (kể cả đơn «theo duyệt»), dù tổng bán lẻ tăng hay giảm. Công thức «Đang nợ», «Hạn mức khả dụng» không đổi.
- **Đ5. Chữ** theo câu 2; chữ mới vào bảng tham chiếu.
- **Đ6.** Không migration, không dấu theo đơn; áp cho mọi đơn đã xác nhận.
- **Đ7. Tiền đề, không phải quyết định của A:** bản vá L1 đi trước. Mã đang lệch ADR-0182 Đ1 mục 6 («Không tính: khoản đại lý tự khai») và ADR-0170 Đ2 mục 2, nên là sửa mã, không cần quyết định mới.
- **Đ8. Giữ:** đơn Trả sau, đơn «Khách lẻ», đơn không phiếu; cửa huỷ, đổi bên đặt, nhắc hạn, «Duyệt trả sau» (đã đọc số nợ).

## 3. Ví dụ «xong khi»

Đơn mẫu: bán lẻ 1.050.000, mức 5 %, giá đại lý 997.500 (H). «Nay» = cờ mở vé của Nền tảng (T); «A» = Phiếu còn ≤ 0 (T). «/» ngăn hai thời điểm.

| # | Sự việc | Phiếu còn | Nay | A |
|---|---|---|---|---|
| 1 | (a) nộp 997.500 kèm khai «Khách đã trả bạn 1.050.000 ₫»: chờ, bị từ chối / đã xác nhận | 997.500 / 0 | khoá / mở | khoá / mở |
| 2 | (a) khách cọc đối tác 500.000, hướng dẫn viên thu 550.000 / đối tác nộp 447.500, đã xác nhận | 447.500 / 0 | khoá / mở | khoá / mở |
| 3 | (a) hướng dẫn viên «Tôi thu» hoặc Kế toán ghi «Công ty thu» 1.000.000 | −2.500 | khoá | **mở** |
| 4 | (a) quầy nhà cung cấp thu 1.050.000: chờ / Kế toán xác nhận | 997.500 / −52.500 | khoá / mở | khoá / mở |
| 5 | (b) Bán hàng «Tôi thu» 997.500 | 0 | khoá | **mở** |
| 6 | (b) Bán hàng ghi «Công ty thu» tiền mặt 1.050.000: chờ / Kế toán ghi nhận | 997.500 / −52.500 | mở / mở | **khoá** / mở |
| 7 | (b) quầy thu 1.050.000: chờ / Kế toán xác nhận | 997.500 / −52.500 | mở / mở | **khoá** / mở |
| 8 | (b) «bên đặt nhận» 1.050.000 / đối tác nộp 997.500 (cả qua ghi thay) | 997.500 / 0 | khoá / mở | khoá / mở |
| 9 | (b) giá đại lý 900.000 + phí 50.000, bán lẻ 1.000.000: «Tôi thu» 900.000 / 950.000 | 50.000 / 0 | khoá / khoá | khoá / **mở** |
| 10 | (b) phí 150.000, hoa hồng 100.000: «Tôi thu» đủ bán lẻ 1.000.000 | 50.000 | mở | **khoá** |
| 11 | (c) Kế toán ghi thay 997.500, đã xác nhận | 0 | khoá, đòi thêm 52.500 | **mở** |
| 12 | (c) người lập tự ghi «Tôi thu» 1.050.000, chưa đồng nào về | hôm nay −52.500 (sai, L1); sau bản vá 997.500 (tay) | khoá | khoá |

Còn buộc khai kèm thì bỏ vế bán lẻ **không đổi** luồng thường (1, 2, 4, 8): nộp không kèm khai bị 409 (T), nên sổ bán lẻ luôn đủ khi đối tác đã nộp. **Nới:** 3, 5, 9, 11. **Siết:** 6, 7, 10.

| # | Hạn mức | Nay | A |
|---|---|---|---|
| 13 | Hạn mức 1.000.000, chưa nợ, văn phòng lưu đơn mẫu Trả sau | từ chối (T): «Đơn trả sau 1.050.000 ₫ vượt hạn mức khả dụng của bên đặt là 1.000.000 ₫ (hạn mức 1.000.000 ₫, đang nợ 0 ₫).» | đo 997.500, qua (H) |
| 14 | Hạn mức 2.000.000, đã có một đơn: «Đang nợ» 997.500, khả dụng 1.002.500 ở màn Hạn mức trả sau và «Trả sau của tôi» (T). Lưu đơn thứ hai | từ chối (T) | qua, nợ 1.995.000 (H); hạn mức 1.994.999 thì từ chối (H) |
| 15 | Có phí: 900.000 + 50.000, bán lẻ 1.000.000 | đo 1.050.000; thành nợ 950.000 (T) | đo 950.000 (H) |
| 16 | Hạn mức 1.000.000, đối tác lưu đơn mẫu «Thanh toán ngay» | nhận (T) | từ chối, chỉ còn «Trả sau» (H) |

Thêm sau vòng kiểm. Dòng 18, 19: đơn Trả sau đã xác nhận gồm 2 người lớn, 1 trẻ em, 1 người cao tuổi; giá 500.000 / 400.000 / 300.000, hoa hồng mỗi khách 200.000 / 0 / 300.000; bán lẻ 1.700.000, Tổng công nợ 1.000.000; hạn mức hạ còn 1.050.000, khả dụng 50.000 (T).

| # | Sự việc | Nay | A |
|---|---|---|---|
| 17 | Đơn «Trả lúc check-in», nhóm (a) lẫn (b): hướng dẫn viên thu tiền mặt 1.000.000 / thu nốt 50.000; Phiếu −2.500 / −52.500 | khoá / mở (T) | **mở** / mở (T) |
| 18 | Bớt 1 người lớn, thêm 1 trẻ em: bán lẻ 1.600.000 (giảm 100.000), Tổng công nợ 1.100.000 (tăng 100.000) | lệnh qua, không qua cổng; «Đang nợ» 1.100.000 vượt hạn mức 1.050.000 (T) | **từ chối**: phần tăng 100.000 > khả dụng 50.000 (H) |
| 19 | Thêm 1 người cao tuổi: bán lẻ tăng 300.000, Tổng công nợ vẫn 1.000.000 (H) | từ chối (T): «Số tiền tăng thêm 300.000 ₫ vượt hạn mức khả dụng của bên đặt là 50.000 ₫ (hạn mức 1.050.000 ₫, đang nợ 1.000.000 ₫).» | **qua**: nợ không tăng |

Đơn mẫu hôm nay chiếm 1.050.000 lúc xét, 997.500 khi thành nợ; theo A là 997.500 cả hai lúc. Lúc phát hành không đối tác nào đổi trạng thái: «Đang nợ», quá hạn, cảnh báo vượt đều đọc số nợ đã có. Chỉ lần xét sau đó đổi, khi phần khả dụng nằm giữa hai cách đo.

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
| 0280 | «**Không đổi lượt này:** cửa hạn mức […] và **vế bán lẻ** của cửa mở vé […]; trình ở lượt sau.» | không thay; A là lượt đó |
| 0273, 0279, 0181 | không câu nào bị thay | 0273 Đ1 mục 7: «phần tăng» đo theo Tổng công nợ |

## 5. Không làm ở quyết định này

- Bản vá L1 (việc riêng, đi trước).
- Đơn «Khách lẻ» do nhân viên lập (2b), «hai cửa lập riêng», dời mốc ghi nợ.
- Phần của B (khai kèm, sổ, bước chốt, «Hoàn thành») và của C (biên nhận, ô cọc, số hướng dẫn viên cần thu).
- Vế «cọc của khách còn ở tay đối tác» ở cửa huỷ (`O/tra-sau-cong.ts:174-177`) và bước chốt (`B/rules.ts:1124`): tự về 0 khi B, C thôi sinh dòng giữ hộ cho ô cọc; bỏ sớm sẽ để lại dòng giữ hộ trên đơn huỷ.
- Luật vé riêng cho đơn «Trả lúc check-in» (ví dụ «thu hộ đủ là mở vé»).

## 6. Câu hỏi cho chủ

**Câu 1. Đơn văn phòng lập hộ đối tác mở vé theo luật nào?**
- (a) Một luật «đối tác hết nợ thì mở». Được: cùng số với Phiếu công nợ. Mất: nhân viên ghi «Công ty thu» tiền mặt, hoặc khách trả tại quầy nhà cung cấp, phải chờ Kế toán xác nhận (dòng 6, 7); ghi «Tôi thu» vẫn mở ngay.
- (b) Giữ cách hôm nay, thêm «hết nợ thì mở». Được: không ca nào bị siết. Mất: còn một cửa so giá bán lẻ; dòng 10 vẫn mở vé khi đối tác nợ phí.
- **Khuyến nghị (a).** Chưa có số liệu thật về hai ca bị siết.

**Câu 2. Chữ.**
- Câu khoá vé: (a) dùng lại hai câu đang có («Đang chờ đối tác nộp tiền về công ty nên chưa xem hoặc gửi được vé.»; «Vé mở sau khi Công ty ghi nhận bạn đã nộp tiền.»); (b) câu mới có số: «Đối tác còn nợ Tour Đảo 997.500 ₫ nên chưa xem hoặc gửi được vé.»; (c) câu mới không số: «Đối tác chưa trả đủ cho Tour Đảo nên chưa xem hoặc gửi được vé.» **Khuyến nghị (a):** không thêm chữ; số nợ đã có ở dòng «Đối tác nợ Tour Đảo» của trang đơn.
- Câu vượt hạn mức của văn phòng: (a) «Đơn trả sau này đối tác trả Công ty 997.500 ₫, vượt hạn mức khả dụng của bên đặt là …»; (b) khuôn cũ, đổi số: «Đơn trả sau 997.500 ₫ vượt …». **Khuyến nghị (a).** Câu không số của đối tác giữ nguyên.

## 7. Đối chiếu

- **Oracle** (`docs/Ref/Oracle-crm-triet-ly-va-checklist.md` dòng 31): hạn mức công nợ thuộc tài khoản của quan hệ thương mại, nên đo bằng số bên nợ phải trả; mỗi số tiền một hàm. A theo. **Lệch** C5 (`docs/Ref/tieu-chi-doi-chieu.md`): hai cửa chỉ canh ở mã vì số nợ là số tính (như ADR-0272, 0279).
- **MWG** (`docs/Ref/MWG-5-tru-cot.md`): T2 một sự thật (Phiếu, «Còn thu», cửa vé, hạn mức một số); T3 không dựa lời khai; T4 bước nhỏ. Không thêm bảng, màn, công tắc.
- **Kernel 18:** dòng 9, dòng 10; dòng 13 không đổi. Tờ khai chưa soát từng chữ.
- **Hiến chương:** 5.4; 5.6 (số đo lúc xác nhận dùng bản chụp ghi cùng lô); 5.1 (lệch trên); 5.17 (chưa có ca sổ vàng cho hai cửa); 5.27.
- **Chọn:** theo cả hai, chấp nhận lệch 5.1. Lỗi thật chặn được: dòng 11 (trả đủ mà vé khoá), 13, 14 (từ chối dù nợ thêm vẫn trong hạn mức), 18 (nợ vượt hạn mức mà không qua cổng); mở đường cho B.

## 8. Cửa một chiều hay hai chiều; cách lùi

- **Trước khi B phát hành:** hai chiều. Phát hành lại bản trước là về luật cũ. Không lấy lại được vé đã mở và đơn Trả sau đã xác nhận nhờ cách đo mới.
- **Sau khi B đã có đơn mang dấu luật mới:** không lùi riêng A, chỉ sửa tiến. Lý do: đơn đó không có khoản khai kèm, cửa cũ đòi sổ bán lẻ thu đủ nên sẽ khoá vé mãi; bản B (mục 8) cũng ghi: bản cũ không dùng được cho các đơn đó, chỉ sửa tiến.

## 9. Chuyển tiếp

- **Thứ tự cứng:** vá L1, rồi A (một luật cho cả ba nhóm), rồi B cùng C. A một mình vô hại: còn khai kèm thì chỉ đổi các ô in đậm của mục 3.
- **Áp mọi đơn, không dấu:** cửa chỉ đọc, không ghi sổ; số nợ đơn cũ, đơn mới đã là một hàm; có dấu thì hai luật vé chạy song song, và B cần A phủ đơn đang mở.
- Trước phát hành, phiên trên máy của chủ chạy lệnh chỉ đọc trên bản chạy thật (khuôn `scripts/bang-don-doi-so-adr-0280.mjs`): đơn đang mở đổi kết quả cửa vé; đối tác có phần khả dụng nằm giữa hai cách đo. Trình chủ.
- Vé đã mở mà theo A bị khoá (dòng 6, 7, 10): nhân viên không xem lại được ảnh tới khi hết nợ (đọc mã `S/tra-sau.ts:225`, chưa chạy); đường dẫn đã gửi khách vẫn xem được (`V/index.ts:1130`).
- Nháp Trả sau lưu trước A được xét lại lúc xác nhận theo cách đo mới; đơn Trả sau đã xác nhận không đổi gì.
- Duyệt cùng B, C thì cần trang ghép; mỗi lượt tối đa ba quyết định.

## 10. Cho người thi công

- **Cửa vé** `B/dat-coc.ts:44-100`: bỏ vế `t.daThu < t.phaiThu` (`:71`, `:88`); đơn thuộc Đ2 hỏi phiếu trước (`congNoNhieuDon`, `B/cong-no-dai-ly.ts:49`), cả nhánh trả sớm `:56`; bỏ điều kiện `coPhieuNopTien` của `:94-100` để nhóm (c) theo cùng luật. «Khác Khách lẻ»: `benDoiTacKhongLe` (`B/duyet-tra-sau-repo.ts:40`). Hàm không có nhánh «Trả lúc check-in»; không thêm. Kho vé vẫn so ở một hàm (`thuDu`, `V/rules.ts:37`); kiểu tiêm `S/router.ts:573, 870`. Câu khoá: `V/rules.ts:42`, `V/index.ts:167, 201, 821`, `S/ve-cau-khoa.ts`, `web/ve-don.ts:76`.
- **Hạn mức**, đổi số ở nơi gọi: `O/xac-nhan-chung.ts:308` (dời `chupDon`, `:353-357`, lên trước); `O/index.ts:1804, 2074` (lưu; `chupThuTheoThan`, `O/tinh-thu.ts:12`); `O/index.ts:1037-1040` (sửa tăng). Lối thoát sớm `tongMoi <= order.total` ở `O/tra-sau-cong.ts:133` đang so tổng bán lẻ: đổi thành «Tổng công nợ không tăng» (dòng 18, 19). Một hàm thuần chung với `ghepGiaDaiLy` (`O/gia-dai-ly.ts:34-71`) và `soTraCongTy` (`S/phi-ben-dat.ts:33`). Đổi tên `DonTraSau.total` (`O/tra-sau-cong.ts:39`) để sót nơi gọi thì typecheck đỏ. Câu: `S/tra-sau.ts:172`.
- **L1 (việc riêng):** gốc ở `B/service.ts:269` (vai `STAFF` cho «Tôi thu» của người có hồ sơ khác bên đặt), `B/cong-no-dai-ly.ts:77`, `B/rules.ts:201`. Luật vá do người điều phối chốt: trong `soChuaVeCongTy`, khoản vai `STAFF` chỉ được miễn khi người cầm không phải người phía đối tác; «người phía đối tác» đọc từ dữ liệu bền của đơn và hồ sơ (đơn lập thay mặt tổ chức; người cầm là hồ sơ người lập đơn hoặc người của tổ chức bên đặt), không dùng `created_by` của khoản thu.
- **Migration:** không. **`scripts/audit-checks.mjs`:** không đổi (R-BIL-1, 2, 13, 16, R-ORD-DC1 thuộc B).
- **Bài kiểm (đỏ trước):** tệp mới theo 19 dòng mục 3; «số đo lúc xác nhận = Tổng công nợ của phiếu ngay sau xác nhận». Phải đổi: `src/ve-tien-ben-dat-cam.test.ts`, `src/modules/ve-dien-tu/doi-tac-mo-ve.test.ts`, `src/khoan-nop-dai-ly.test.ts`, `src/tra-sau-xac-nhan.test.ts`, `src/tra-sau-duong-ghi.test.ts`, `src/tra-sau-doi-tac-chi-tra-sau.test.ts`, `src/tra-luc-checkin-don.test.ts`, `src/modules/orders/phi-don-xac-nhan.test.ts:210, 466`; e2e `tra-sau`, `khoan-nop`, `ve-dien-tu`, `tra-luc-checkin`.
- **Sổ vàng:** `golden/` chưa có ca cho hai cửa; thêm một tệp từ mục 3, chủ hoặc Kế toán xác nhận. **Kèm:** `docs/SO-HANG-RAO.md:920, 951, 963`; dòng «Hạn mức khả dụng» của bảng tham chiếu; kịch bản Chrome khối vé và màn Tạo đơn.

## 11. Giao diện với đề xuất B và C

Đã đọc lại mục 2, 8, 11 của bản B (bản sau kiểm) và bản C tối 24/12 (có thể còn đổi):
- **B** bỏ khai kèm, thêm dấu theo đơn, đóng đường ghi tiền khách phía đối tác. Bản B sau kiểm (Đ12): đơn mang dấu luật mới luôn theo công nợ đại lý; bước chốt, trang đơn, trần khoản nộp không hỏi điều kiện kênh thu nữa. Vì vậy A phải phủ cả nhóm (c): giữ cửa cũ thì đơn mang dấu sẽ khoá vé mãi. A không cần dấu của B, không đụng bước chốt và «Hoàn thành». Dấu của B chỉ chặn ghi mới; đơn cũ đã có «Tôi thu» của người tổ chức cần bản vá L1.
- **C:** A không đọc số «khách đã trả đối tác» và số «nhờ Tour Đảo thu hộ». Theo lời người điều phối, số hướng dẫn viên cần thu do một hàm thuần ở `src/shared/` tính; `billing` không đọc hai cột đó.
- **Đơn «Trả lúc check-in»:** cửa vé không có nhánh riêng (`B/dat-coc.ts:44-100`), nên Đ2 áp cả đơn này. Kết quả đổi ở đúng các ca của mục 3: nới ở dòng 3, 5 (dòng 17); siết ở dòng 6, 7 khi đơn do văn phòng lập hộ (suy từ mã; riêng dòng 17 đã chạy). Đối tác giữ cọc mà hướng dẫn viên chỉ thu phần còn lại (dòng 2) thì vé khoá tới khi đối tác nộp nốt, hôm nay cũng vậy. «Thu hộ đủ số nhờ thu là mở vé» là cho nợ qua lúc check-in, cần quyết định riêng.
- Màn quét vé báo vàng theo cùng cửa (`S/ket-qua-quet.ts:20`): sau A, ca dòng 3, 17 không còn báo vàng; số cần thu phải hiện ở chỗ của C.

## 12. Điều chưa kiểm, điều chưa chắc

- **L1 (T, người kiểm tái hiện được):** tổ chức có hạn mức 1.100.000; người quản lý lập đơn Trả sau thay mặt tổ chức, «Đang nợ» 997.500; tự ghi «Tôi thu» 1.050.000 thì «Đang nợ» về 0, Phiếu −52.500, đơn Trả sau thứ hai xác nhận được. Ở một đơn Thanh toán ngay cùng kiểu, bước «Xác nhận đối tác đã trả đủ» cũng qua (T). Sổ vẫn ghi cá nhân đó giữ 1.050.000. Chưa đếm đơn thật; chưa có mã của bản vá trong nhánh này nên dòng 12 cột sau vá là đi tay.
- Chưa nhìn màn chạy thật, chưa có số liệu thật: số đơn đang mở ở dòng 3, 5 đến 7, 9 đến 11, 17; công tắc «Khách của đối tác trả cho Công ty» bật hay tắt.
- Cột «A» là số Phiếu hôm nay hoặc hàm thuần, chưa có mã của A. Dòng 11, 12 chạy với người quản lý lập; thành viên lập mới chạy ca «Tôi thu».
- Chưa chạy: đơn «theo duyệt» sửa tăng; đơn có Tổng công nợ ≤ 0; tải thêm một lượt đọc phiếu mỗi lần xét vé.
- Câu vượt hạn mức nêu số theo giá đại lý: chưa soát mọi vai có ô xem hoa hồng. Chưa hỏi Kế toán về hai ca bị siết.

## 13. Vòng kiểm

Một người kiểm độc lập, chỉ đọc, soát bản 1 tối 24/12: L1 tái hiện được, chấm mức cao; 11 dòng của mục 3 chạy lại đúng; «đủ để trình nếu sửa mục Quan trọng». Đạt, không phải sửa: nơi gọi cổng hạn mức đủ; số đo mới lúc lưu và xác nhận không lớn hơn số cũ; «còn khai kèm thì không đổi luồng thường»; câu trích mục 4 đúng nguyên văn; có Đối chiếu. Bản 2 sửa:
- **Quyết định của người điều phối:** L1 vá trước ở việc riêng. Đ7 thành tiền đề; bỏ Đ3 (nhóm (c) theo Đ2 từ đầu); bỏ câu hỏi về L1; dòng 11, 12, mục 4, 9, 10 sửa theo.
- **Mục 8** viết lại: sau khi B có đơn mang dấu thì chỉ sửa tiến, khớp bản B.
- **Mục 1** thêm: ca dòng 16 mất cả «Trả lúc check-in» (`O/index.ts:1793-1794`; `S/tra-luc-checkin.ts:41, 54`).
- **«Trả lúc check-in»:** bỏ câu «giữ như hôm nay»; Đ2, mục 5, 11 nói rõ Đ2 áp cả đơn này; thêm dòng 17 (T).
- **Sửa tăng:** Đ4 nói rõ điều kiện qua cổng; thêm dòng 18, 19 (T cho hôm nay, H cho A); mục 10 chỉ lối thoát sớm `O/tra-sau-cong.ts:133`.
- **Mục 11** sửa câu về B (điều kiện kênh) và về C (hàm thuần ở `src/shared/`, `billing` không đọc hai cột).
