# ADR-0282 — Đơn của đối tác: cửa mở vé và hạn mức trả sau chỉ xét số nợ với Tour Đảo

- **Trạng thái:** **accepted 2026-12-25** — chủ dự án trả lời trong khung trò chuyện của phiên điều phối, nguyên văn: **«ok theo khuyến nghị»**, cho câu «Bạn duyệt tách A/B theo khuyến nghị chứ?». Ngay trước đó chủ gõ «tóm tắt phiên, quá dài tôi không hiểu; đơn giản tách 2 luồng A/B thôi mà»; phiên điều phối tóm tắt lại bằng lời thường (sau khi tách: sổ của Công ty chỉ ghi đối tác phải trả Tour Đảo bao nhiêu và đã trả bao nhiêu; tiền khách trả đối tác không vào sổ, đối tác tự ghi một con số để in phiếu thu; hoa hồng không còn là một dòng trên sổ; vé mở khi đối tác trả đủ cho Tour Đảo. Ba cái giá: đơn đã chạy theo cách mới không quay về cách cũ; số «khách đã trả» trên phiếu thu do đối tác tự ghi; sau khi chốt đơn muốn sửa khoản thu phải có hai người duyệt), và nói rõ «Trả lời «Duyệt theo khuyến nghị». Khi đó tôi lấy phương án khuyến nghị cho mọi câu hỏi nhỏ còn lại, không hỏi thêm». Người chép hiểu là: duyệt ba đề xuất A, B, C, mọi câu hỏi lấy phương án khuyến nghị; với bản này là câu 1 phương án (a) và các chữ của câu 2 theo khuyến nghị. AI ghi lại dòng này (chép từ dòng «Lời duyệt của chủ» ở đầu trang ghép; AI soạn, không tự duyệt).
  - **Điều chủ chưa nói rõ, có liên quan tới ADR này** (phiên thi công xin một câu trước khi làm phần tương ứng): (ii) câu giải thích trên Phiếu khi người của tổ chức đang cầm tiền (thuộc bản vá lỗi «Tôi thu» đi trước ADR này; hai phương án đã trình, chưa có khuyến nghị); (iii) hạn và người chịu trách nhiệm của mục sổ hạn cho lỗi «Tôi thu» nếu bản vá chưa phát hành ngay. Điều (i), câu cho phép xây trên HC-5.19 và HC-4.2, đã có lời chủ «cho phép» cùng ngày 25/12/2026 và thuộc ADR-0283, ADR-0284; ADR này không chạm hai mục đó (không migration, không ghi sổ).
  - Lời duyệt dựa trên bản tóm tắt ngắn. Danh sách đầy đủ các điều cần chấp nhận nằm ở mục 1 của trang ghép, đã gửi chủ dưới dạng tệp từ trước; phần của ADR này được chép ở mục «Hệ quả» dưới đây.
- **Ngày:** 2026-12-25 (ngày chủ duyệt; bản đề xuất soạn 2026-12-24, bản 4).
- **Số:** 0282 là **số tạm**. Bản chính và mọi nhánh có trong kho của phiên chép (`main`, `origin/main`, năm nhánh `claude/…`, liệt kê 25/12/2026) đang tới 0281. Phiên trên máy của chủ đổi số nếu trùng khi gộp: đổi tên tệp, dòng mục lục, và mọi chỗ ba ADR 0282, 0283, 0284 trỏ nhau.
- **Lệnh hoặc lời của chủ (nguyên văn, chép ở đầu `docs/superpowers/specs/2026-12-24-nghien-cuu-tach-hai-luong-thanh-toan.md`):**
  - 24/12/2026: «Bây giờ hệ thống cần tách bạch 2 luồng thanh toán và theo dõi khác nhau , luồng A giữa công ty tour đảo với đối tác, luồng B là giữa đối tác với khách lẻ. Hiện tại đang dùng chính mức hoa hồng của đại lý làm cầu nối giữa 2 luồng A và B này, điều đó gây nên những bất tiện nhất định trong việc theo dõi công nợ và hiển thị . Hãy nghiên cứu việc tách bạch 2 luồng A và B với 2 Booking engine riêng biệt và không cấn trừ khoản thu trước của đối tác vào công nợ».
  - Tối 24/12/2026: «thực hiện tiếp các công việc khác ở những phien song song cho tới khi hoàn thành, mục tiêu cao n hất chỉ có 1.  tách luồng tính toán công nợ của công ty Tour đảo với đôi tác, và của đối tác với khách hàng, trong đó không theo dõi công nợ của đối tác với khách hàng (mà chỉ hỗ trợ lập phiếu thu mà thôi)».
  - 25/12/2026: «ok theo khuyến nghị» (dòng Trạng thái).
- **Đặc tả:** `docs/superpowers/specs/2026-12-24-tach-hai-luong-de-xuat/A-cua-mo-ve-va-han-muc.md` (bản 4; ADR này chép mục 1 đến 9 của bản đó). Trang ghép của cả lượt: `docs/superpowers/specs/2026-12-24-tach-hai-luong-de-xuat/TRANG-GHEP.md`; chỗ nào bản đề xuất nói khác trang ghép thì trang ghép thắng. Các phần **không chép vào đây, vẫn nằm ở bản đề xuất**: mục 10 «Cho người thi công» (tệp, dòng mã, bài kiểm phải đổi), mục 11 «Giao diện với đề xuất B và C», mục 12 «Điều chưa kiểm, điều chưa chắc», mục 13 «Vòng kiểm». Bản giao cho phiên trên máy của chủ: `docs/superpowers/plans/2026-12-24-tach-hai-luong-ban-giao.md`.
- **Loại:** việc lớn (tiền). Hai quyết định chạm tiền (Đ2, Đ4) và một quyết định về nghĩa, chữ của màn quét vé (Đ9). Không migration, không ô quyền, không dòng sổ mới.
- **Cửa:** hai chiều tới khi ADR-0283 có đơn mang dấu luật mới đầu tiên; sau đó không lùi riêng ADR này, chỉ sửa tiến (mục «Hệ quả», phần cửa và cách lùi).
- **Xây trên lỗ đang hở: L1, mức cao** (người kiểm độc lập chấm HIGH): người của tổ chức đối tác tự ghi «Tôi thu» là Nền tảng coi như tổ chức đã trả; hạn mức trống lại dù chưa đồng nào về. Đang vá ở nhánh riêng, đi trước ADR này; ADR này không phát hành khi L1 chưa vá. Bản vá chưa phát hành thì L1 phải có mục trong `docs/quyen-hoan.json`, hạn và người chịu trách nhiệm do chủ định (điều (iii) ở dòng Trạng thái; mục đề nghị ở mục 7 của bản giao). Không chạm HC-5.19, HC-4.2: không migration, không ghi sổ.
- **Quan hệ với ADR cũ** (người soạn ghi đã đọc trọn phần quyết định của ADR-0168, 0170 (Đ2), 0181, 0182 (Đ1 đến Đ3), 0224, 0272, 0273, 0279, 0280; người chép đã tìm lại từng câu trích dưới đây trong tệp ADR gốc ngày 25/12/2026, đều có):
  - **Thay** ADR-0182 Đ2 mục 12 («vé mở khi **cả hai** đúng: (i) khách đã trả đủ theo sổ […]; và (ii) **Công nợ còn lại theo Đ1 ≤ 0**»; «Đơn của nhân viên văn phòng không đổi.»): chỉ còn (ii); áp cả nhóm (b), (c) của Đ1.
  - **Thay** ADR-0182 Đ2 mục 11 (tài khoản Đối tác không có phiếu «**giữ cổng vé cùng cách ghi như hôm nay**»): nhóm (c) theo Đ2.
  - **Thay** ADR-0170 Đ2 mục 1, 2 («số tính để mở vé chỉ gồm tiền đã về công ty»; «Đơn do nhân viên văn phòng lập giữ quy tắc cũ»): Đ2, so số nợ.
  - **Sửa** ADR-0272 Đ2 mục 2, 3 («**Không trừ** […] khoản «Công ty thu», kể cả chuyển khoản do nhân viên ghi đang chờ Kế toán xác nhận; khoản quầy nhà cung cấp thu»; «Luật áp cho mọi bên đặt, kể cả khách lẻ.»): ở đơn thuộc Đ1, khoản chờ Kế toán chưa tính (Đ2); ADR-0272 còn áp cho đơn «Khách lẻ», đơn không phiếu.
  - **Sửa** ADR-0168 Đ2 mục 3, 5 («nợ + đơn này vượt hạn mức»; «làm tăng phải thu của đơn `CREDIT` đã xác nhận»): «đơn này» = «Đối tác trả Công ty»; «tăng Tổng công nợ».
  - **Sửa** ADR-0197 mục 3, ADR-0251 Q1 mục 6, ADR-0224 Đ1 mục 2 («Hạn mức trả sau kiểm trên toàn bộ tổng đơn»; «số đo vẫn là tiền dịch vụ sau giảm + phí»; «**tổng tiền của chính đơn này**»): số đo là «Đối tác trả Công ty»; vẫn cộng phí, không trừ cọc.
  - **Không câu nào bị thay** ở ADR-0280, 0273, 0279, 0181. ADR-0280 ghi «**Không đổi lượt này:** […] trình ở lượt sau.»; ADR này là lượt đó. ADR-0273 Đ1 mục 7: «phần tăng» đo theo Tổng công nợ.
  - **Lời chủ cũ:** ADR này không thay lời chủ cũ nào. Các lời chủ cũ bị thay ở lượt duyệt này thuộc ADR-0283, ADR-0284 (điều 1 phần «Chung» ở mục «Hệ quả»).

## Bối cảnh

ADR-0279, 0280 đã đưa bước chốt, trang đơn và ô tổng Trang chủ của đơn đối tác về một số: số đối tác còn nợ Tour Đảo. ADR-0280 để lại hai chỗ «không đổi lượt này»: cửa hạn mức trả sau xét đơn mới theo tổng bán lẻ, và vế bán lẻ của cửa mở vé. Đây là hai chỗ cuối mà việc giữa Tour Đảo và đối tác còn nhìn tiền giữa đối tác và khách. Chưa đổi thì chưa bỏ được dòng khai «Khách đã trả bạn» (việc của ADR-0283).

Hôm nay một đơn 1.050.000 ₫ (đối tác trả 997.500 ₫) chiếm 1.050.000 ₫ hạn mức lúc xét, 997.500 ₫ khi thành nợ. Có ca tổ chức đối tác trả đủ mà vé vẫn khoá. Có một kẽ: sửa số khách làm nợ tăng mà tổng bán lẻ không tăng thì không bị xét hạn mức (dựng thử: nợ 1.100.000 ₫ vượt hạn mức 1.050.000 ₫).

Khi soạn lộ ra lỗi có sẵn L1 (dòng «Xây trên lỗ đang hở»). Mã đang lệch ADR-0182 Đ1 mục 6 nên bản vá là sửa mã, không cần quyết định mới, và đi trước ADR này.

## Quyết định

Số Đ giữ đúng như bản đề xuất. Câu nào bản đề xuất để ở mục «Câu hỏi cho chủ» thì ở đây đã ghi phương án chủ duyệt theo khuyến nghị.

- **Đ1. Đơn nào:** đã xác nhận, chưa huỷ, có Phiếu công nợ, bên đặt mang một loại đối tác được hưởng khác «Khách lẻ». Ba nhóm theo người lập: (a) đối tác tự lập cho mình; (b) nhân viên Tour Đảo lập hộ; (c) người của tổ chức đối tác lập thay mặt tổ chức.
- **Đ2. Cửa mở vé** của đơn Thanh toán ngay thuộc Đ1, **cả ba nhóm**, kể cả đơn «Trả lúc check-in»: điều kiện tiền chỉ còn **Công nợ còn lại ≤ 0** của hàm «Công nợ đại lý»; không nhánh nào so với phải thu bán lẻ. Tổng công nợ ≤ 0 thì giữ cửa hôm nay.
  - **Đã chốt (câu 1, phương án a):** đơn văn phòng lập hộ đối tác (nhóm (b)) mở vé theo cùng một luật «đối tác hết nợ thì mở», cùng số với Phiếu công nợ. Ghi «Tôi thu» vẫn mở ngay. Ba ca đang mở vé ngay sẽ khoá (dòng 6, 7, 10 ở mục «Tiêu chí nghiệm thu»; dòng 7, 10 gặp được trên màn, dòng 6 chỉ khi gọi thẳng máy chủ). Lúc duyệt chưa có số liệu thật về ba ca bị siết.
- **Đ3.** Đã bỏ sau vòng kiểm.
- **Đ4. Hạn mức:** «số tiền của đơn này» ở cổng hạn mức là **«Đối tác trả Công ty»** = tổng giá đại lý + phí đưa đón (dòng thiếu mức tính giá bán lẻ): lúc lưu (bản chụp dự kiến), xác nhận (bản chụp ghi cùng lô), sửa tăng, và phép thử «Trả sau dùng được» của ADR-0224. Sửa tăng: qua cổng khi **Tổng công nợ tăng**, đo đúng phần tăng đó (kể cả đơn «theo duyệt»), bất kể tổng bán lẻ. Công thức «Đang nợ», «Hạn mức khả dụng» không đổi.
- **Đ5. Chữ** (đã chốt theo khuyến nghị của câu 2); chữ mới vào bảng tham chiếu:
  - Câu khoá vé: **giữ hai câu đang có**, «Đang chờ đối tác nộp tiền về công ty nên chưa xem hoặc gửi được vé.» và «Vé mở sau khi Công ty ghi nhận bạn đã nộp tiền.».
  - Câu vượt hạn mức của văn phòng: «Đơn trả sau này đối tác trả Công ty 997.500 ₫, vượt hạn mức khả dụng của bên đặt là …» (số là «Đối tác trả Công ty» của đơn). Câu không số của đối tác giữ nguyên.
  - Câu vàng ở màn quét vé cho đơn của đối tác: xem Đ9.
- **Đ6.** Không migration, không dấu theo đơn; áp cho mọi đơn đã xác nhận.
- **Đ7. Tiền đề, không phải quyết định của ADR này:** bản vá L1 đi trước. Mã đang lệch ADR-0182 Đ1 mục 6 («**Không** tính: khoản đại lý tự khai («Tôi thu») […]») và ADR-0170 Đ2 mục 2, nên chỉ là sửa mã.
- **Đ8. Giữ:** đơn Trả sau, đơn «Khách lẻ», đơn không phiếu; cửa huỷ, đổi bên đặt, nhắc hạn, «Duyệt trả sau» (đã đọc số nợ).
- **Đ9. Màn quét vé.** Ở đơn thuộc Đ1 (kể cả đơn Trả sau quá hạn), cảnh báo vàng lúc quét hiện khi vé đã giao mà cửa tiền không đạt; sau ADR này điều đó nghĩa là «đối tác còn nợ Tour Đảo». Vì vậy:
  - (i) thôi dùng câu «Đơn chưa thu đủ, báo văn phòng trước khi thu khách» và thôi hiện số «còn thiếu … đ» (số đó nay là nợ của đối tác, không phải số cần thu của khách);
  - (ii) **đã chốt (câu 2, phương án b cho bản này):** ở bản phát hành của ADR này dùng một câu chung cho mọi đơn thuộc Đ1, «Đối tác chưa trả đủ cho Tour Đảo, báo văn phòng trước khi cho khách đi.». **Đã chốt (phương án a, khi ADR-0283 cùng ADR-0284 phát hành,** lúc đã có số «Cần thu của khách»): tách hai câu theo dấu «Trả lúc check-in»; đơn thường «Đối tác chưa trả đủ cho Tour Đảo, báo văn phòng. Không thu thêm của khách.»; đơn «Trả lúc check-in» «Đối tác chưa trả đủ cho Tour Đảo. Xem số cần thu của khách ở Việc của tôi, thu xong thì quét lại.»;
  - (iii) vẫn là cảnh báo, người quét xác nhận thì cho đi; mã kết quả không đổi.
  - Người thấy câu là người quét vé: Bán hàng, Quản lý bán hàng, Kế toán, Quản trị, Quản trị hệ thống, Hướng dẫn viên, Tài xế công ty. Đơn «Khách lẻ», đơn không phiếu giữ câu hôm nay. **Chờ ADR-0284:** hiện số cần thu hộ ngay trên màn quét.

### Phương án đã cân nhắc, không chọn

- Câu 1 (b), giữ cách hôm nay cho đơn văn phòng lập hộ và thêm «hết nợ thì mở»: không ca nào bị siết, nhưng còn một cửa so giá bán lẻ; dòng 10 vẫn mở vé khi đối tác nợ phí.
- Câu khoá vé (b), câu mới «Đối tác chưa trả đủ cho Tour Đảo nên chưa xem hoặc gửi được vé.», có hoặc không kèm số nợ: không chọn, giữ hai câu đang có.
- Câu vượt hạn mức (b), khuôn cũ đổi số, «Đơn trả sau 997.500 ₫ vượt …»: không chọn.
- Câu vàng màn quét (a) dùng ngay ở bản này: hỏng khi ADR này đi trước ADR-0284 (số ở «Việc của tôi» lúc đó vẫn là «còn lại theo giá bán»; câu «Không thu thêm của khách» chỏi với chính màn đó; người quét không phải hướng dẫn viên không có màn đó).
- Câu vàng màn quét (c), giữ câu hôm nay: câu đó bảo đừng thu, trong khi ở đơn «Trả lúc check-in» chính khoản thu hộ làm hết nợ.

## Hệ quả

**Được.** Đơn 1.050.000 ₫ (đối tác trả 997.500 ₫) chiếm 997.500 ₫ hạn mức lúc xét, không phải 1.050.000 ₫. Vé mở cùng lúc Phiếu về 0. Đóng kẽ sửa số khách làm nợ vượt hạn mức mà không qua cổng.

**Mất.** Đơn văn phòng lập hộ có ba ca đang mở vé ngay sẽ khoá: khách trả tại quầy nhà cung cấp, chờ Kế toán xác nhận; phí đưa đón lớn hơn hoa hồng mà đối tác chưa trả phí; nhân viên ghi «Công ty thu» tiền mặt, chờ Kế toán (ca này màn không cho chọn ở đơn của đối tác, chỉ gặp khi gọi thẳng máy chủ hoặc ở đơn cũ).

### Điều chủ chấp nhận khi duyệt

Chép đúng mục 1 của trang ghép, khối «Điều cần chủ chấp nhận rõ khi duyệt» (mỗi điều là một cái giá đã nằm trong phần quyết định), phần «Chung» và phần «Của A»; số điều giữ như trang ghép.

*Chung*

1. **Thay lời chủ cũ:** 12/11 «chặn bước chốt tới khi đối tác nộp cọc» (B); 2/10 «cọc đơn huỷ là tiền của Công ty, trừ vào đối soát» cho phía đối tác (C; chủ đã chọn 24/12); 11/11 đối tác không tự huỷ đơn trả sau còn cọc (C); 17/12 ô «khách đã trả» ẩn khi chọn «Trả lúc check-in» (C).
2. **Vài luật chỉ máy chủ canh**, cơ sở dữ liệu không tự chặn (lệch Hiến chương 5.1): hai cửa của A; số tiền của hai loại dòng sổ mới và trần khoản nộp của B; trần hai số của khách của C.
3. **Cửa một chiều:** đơn đã xác nhận theo luật mới không quay về luật cũ; sau khi có đơn luật mới đầu tiên, lùi bản là sửa tiến (cả A).
4. **Một bản lớn** cho B cùng C (lệch nguyên tắc «từng bước nhỏ»): tách đôi thì ở giữa bước chốt kiểu cũ vẫn ghi cả giá bán lẻ vào sổ.
5. **Xây khi việc an toàn còn mở:** HC-5.19 (diễn tập khôi phục dữ liệu), HC-4.2 (điều chỉnh sổ cần người thứ hai): cần một câu cho phép. Lỗi «Tôi thu» phải vá và phát hành trước; nếu chưa thì phải có mục trong sổ hạn (`docs/quyen-hoan.json`) với người chịu trách nhiệm và hạn do chủ định.
6. **Nên hỏi Kế toán bằng văn bản trước khi viết mã:** chứng từ, thuế khi sổ ghi «đối tác trả theo giá đại lý» thay cho «hưởng hoa hồng»; cách trả lại đối tác ngoài đời; ba ca vé bị siết của A; tiền mặt đang chờ Kế toán có tính là hướng dẫn viên đã thu không.

*Của A*

7. Đối tác có phần hạn mức còn lại nằm giữa hai cách đo sẽ bị buộc «Trả sau» ở đơn đó và mất «Trả lúc check-in»: Công ty cho nợ ở nhiều đơn hơn.
8. Sau khi phát hành, vé đã mở có thể khoá lại ở **ba** ca bị siết (đơn văn phòng lập hộ: tiền mặt «Công ty thu» chờ Kế toán, tiền tại quầy chờ Kế toán, đối tác còn nợ phí đưa đón).
9. Câu vàng ở màn quét vé đổi nghĩa và đổi chữ cho đơn của đối tác.

9a. A nới cửa ở chiều ngược lại: vé mở khi đối tác hết nợ dù khách chưa trả đủ giá bán (ví dụ Tour Đảo thu hộ đủ giá đại lý).

9b. Sau khi đóng một kẽ có sẵn (sửa số khách làm nợ vượt hạn mức mà không qua cổng), sửa số khách của đơn trả sau có thể bị từ chối vì vượt hạn mức.

Người chép ghi: trong phần «Chung», ADR này dính điều 2 (hai cửa chỉ canh ở mã máy chủ), điều 3, vế lỗi «Tôi thu» của điều 5 và vế «ba ca vé bị siết» của điều 6. Điều 1, điều 4 và vế HC-5.19, HC-4.2 của điều 5 thuộc ADR-0283, ADR-0284; câu cho phép của vế đó chủ đã trả lời «cho phép» ngày 25/12/2026 (ghi ở hai ADR ấy).

### Cửa và cách lùi

- **Trước khi ADR-0283 phát hành:** hai chiều. Phát hành lại bản trước là về luật cũ. Không lấy lại được vé đã mở và đơn Trả sau đã xác nhận nhờ cách đo mới.
- **Sau khi ADR-0283 đã có đơn mang dấu luật mới:** không lùi riêng ADR này, chỉ sửa tiến. Lý do: đơn đó không có khoản khai kèm, cửa cũ đòi sổ bán lẻ thu đủ nên sẽ khoá vé mãi; bản cũ cũng không dùng được cho các đơn đó.

### Chuyển tiếp và thứ tự phát hành

- **Thứ tự cứng:** vá L1, rồi ADR này (một luật cho cả ba nhóm), rồi ADR-0283 cùng ADR-0284. ADR này một mình vô hại: còn khai kèm thì chỉ đổi các ô in đậm ở mục «Tiêu chí nghiệm thu».
- **Áp mọi đơn, không dấu:** cửa chỉ đọc, không ghi sổ; số nợ đơn cũ, đơn mới đã là một hàm; ADR-0283 cần ADR này phủ cả đơn đang mở.
- Trước phát hành, phiên trên máy của chủ chạy lệnh chỉ đọc trên bản chạy thật (khuôn `scripts/bang-don-doi-so-adr-0280.mjs`), trình chủ: đơn đang mở đổi kết quả cửa vé; đối tác có phần khả dụng nằm giữa hai cách đo.
- Vé đã mở mà theo ADR này bị khoá (dòng 6, 7, 10): nhân viên không xem lại được ảnh tới khi hết nợ (đọc mã `src/shared/tra-sau.ts:225`, chưa chạy); đường dẫn đã gửi khách vẫn xem được (`src/modules/ve-dien-tu/index.ts:1130`); lúc quét, các vé đó ra cảnh báo vàng của Đ9.
- Nháp Trả sau lưu trước ADR này được xét lại lúc xác nhận theo cách đo mới; đơn Trả sau đã xác nhận không đổi gì.
- Lúc phát hành không đối tác nào đổi trạng thái; chỉ lần xét sau đó đổi, khi phần khả dụng nằm giữa hai cách đo.

## Đối chiếu

- **Theo Oracle** (`docs/Ref/Oracle-crm-triet-ly-va-checklist.md` dòng 31): hạn mức công nợ thuộc tài khoản của quan hệ thương mại, nên đo bằng số bên nợ phải trả; mỗi số tiền một hàm. ADR này theo. **Lệch** C5 (`docs/Ref/tieu-chi-doi-chieu.md`): hai cửa chỉ canh ở mã vì số nợ là số tính (như ADR-0272, 0279).
- **Theo MWG** (`docs/Ref/MWG-5-tru-cot.md`): T2 một sự thật (Phiếu, «Còn thu», cửa vé, hạn mức một số); T3 không dựa lời khai; T4 bước nhỏ, không thêm bảng, màn, công tắc.
- **Kernel 18:** dòng 9, 10; dòng 13 không đổi. **Hiến chương:** 5.4; 5.6 (số đo lúc xác nhận dùng bản chụp ghi cùng lô); 5.1 (lệch trên); 5.17 (chưa có ca sổ vàng cho hai cửa); 5.27.
- **Chọn:** theo cả hai, chấp nhận lệch 5.1. Lỗi thật chặn được: dòng 11 (trả đủ mà vé khoá), 13, 14 (từ chối dù nợ thêm vẫn trong hạn mức), 18 (nợ vượt hạn mức mà không qua cổng); mở đường cho ADR-0283.

## Tiêu chí nghiệm thu (viết trước khi làm)

Chép mục 3 của bản đề xuất. **(T)** = chạy lệnh thật trên cơ sở dữ liệu tạm (khung `tests/audit/harness.mjs`), ở mã `9418fd4d`; **(H)** = chạy hàm thuần của kho; **(tay)** = đi tay, chưa có mã.

Đơn mẫu: bán lẻ 1.050.000, mức 5 %, giá đại lý 997.500 (H). «Nay» = cờ mở vé của Nền tảng (T); «A» = Phiếu còn ≤ 0 (T). «/» ngăn hai thời điểm. Cột «A» là số Phiếu hôm nay hoặc hàm thuần, chưa có mã của ADR này.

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

Dòng 2, 20, 21 là hành vi hôm nay, ADR này không đổi. Hôm nay khi đối tác nộp trước, form buộc khai kèm «Khách đã trả bạn 550.000 ₫», nên sau khi thu hộ sổ bán lẻ ghi khách trả dư 550.000 (T).

Đơn mẫu hôm nay chiếm 1.050.000 lúc xét, 997.500 khi thành nợ; theo ADR này là 997.500 cả hai lúc.

Kèm theo (mục 10 của bản đề xuất): bài kiểm mới viết đỏ trước theo 21 dòng trên, có ca «số đo lúc xác nhận = Tổng công nợ của phiếu ngay sau xác nhận»; `golden/` chưa có ca cho hai cửa, thêm một tệp từ bảng này do chủ hoặc Kế toán xác nhận.

## Không làm

- Bản vá L1 (việc riêng, đi trước).
- Đơn «Khách lẻ» do nhân viên lập (phần 2b), «hai cửa lập riêng», dời mốc ghi nợ.
- Phần của ADR-0283 và của ADR-0284.
- Vế «cọc của khách còn ở tay đối tác» ở cửa huỷ (`src/modules/orders/tra-sau-cong.ts:174-177`) và bước chốt (`src/modules/billing/rules.ts:1124`): tự về 0 khi ADR-0283, ADR-0284 thôi sinh dòng giữ hộ cho ô cọc.
- Luật vé riêng cho đơn «Trả lúc check-in» (ví dụ «thu hộ đủ là mở vé»): cần quyết định riêng nếu chủ muốn.

## Trang ghép (CLAUDE.md §9)

Lượt duyệt 25/12/2026 gồm ba quyết định chạm tiền, dữ liệu (ADR-0282, 0283, 0284), đúng trần 3. Trang ghép chung: `docs/superpowers/specs/2026-12-24-tach-hai-luong-de-xuat/TRANG-GHEP.md`. Phần của ADR này:

- **Bảng chứa loại gì.** ADR này không đổi bảng nào (trang ghép mục 2).
- **Bản đồ quyền.** Không ô nào đổi giá trị, không ô mới. Đổi là nghĩa của ba cửa (trang ghép mục 3):

| Cửa hoặc chỗ trên màn | Ai | Hôm nay xét gì | Sau ADR này |
|---|---|---|---|
| Mở vé (đơn đối tác, thanh toán ngay, kể cả «Trả lúc check-in») | mọi người xem vé | đơn đối tác tự lập: khách trả đủ theo sổ **và** đối tác hết nợ; đơn văn phòng lập hộ: khách trả đủ theo sổ, không xét nợ | chỉ đối tác hết nợ; áp cả đơn văn phòng lập hộ và đơn của tổ chức |
| Câu vàng ở màn quét vé | người quét vé | «Đơn chưa thu đủ, báo văn phòng trước khi thu khách» | đơn đối tác: câu mới theo Đ9 |
| Hạn mức trả sau | người lưu, xác nhận, sửa tăng đơn | giá bán lẻ + phí | số đối tác trả Công ty; sửa tăng đo theo phần tăng của số nợ |

- **Điều trang ghép định, dính ADR này** (trang ghép mục 4, thắng khi lệch): hàm «Công nợ đại lý», cửa mở vé, hạn mức không đọc số «khách đã trả» lẫn số «nhờ thu hộ» của ADR-0284 (điểm 3, có bài quét canh); bản vá lỗi «Tôi thu» xét theo người **cầm** tiền là người phía đối tác, không theo người ghi khoản (điểm 1); ADR này lùi được tới khi ADR-0283 có đơn luật mới đầu tiên (điểm 8).
- **Chỗ chỉ lộ ra khi ghép** (trang ghép mục 5): G1 (nếu giữ cửa vé cũ cho đơn của tổ chức đối tác thì đơn luật mới của ADR-0283 khoá vé mãi, nên một luật cho cả ba nhóm); G2 (đơn «Trả lúc check-in»: vé mở đúng lúc hướng dẫn viên ghi xong khoản thu hộ, không sớm hơn; là hành vi hôm nay, ADR này không đổi); G9 (màn quét vé, Đ9).
