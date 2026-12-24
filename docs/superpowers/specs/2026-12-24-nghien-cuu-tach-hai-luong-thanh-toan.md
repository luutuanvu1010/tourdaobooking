# Nghiên cứu: tách hai luồng tiền của đơn đối tác — luồng A (Tour Đảo ↔ đối tác) và luồng B (đối tác ↔ khách lẻ)

- **Ngày:** 2026-12-24. **Trạng thái:** bản nghiên cứu để chủ dự án chọn hướng, **bản 3** (sửa sau hai lượt soát độc lập; xem mục 16). **Chưa phải đặc tả, chưa phải quyết định.** Chưa sửa dòng mã hay dòng dữ liệu nào. AI soạn, không tự duyệt (Hiến pháp N3).
- **Nguồn (chủ dự án, 24/12/2026, nguyên văn):** «Bây giờ hệ thống cần tách bạch 2 luồng thanh toán và theo dõi khác nhau , luồng A giữa công ty tour đảo với đối tác, luồng B là giữa đối tác với khách lẻ. Hiện tại đang dùng chính mức hoa hồng của đại lý làm cầu nối giữa 2 luồng A và B này, điều đó gây nên những bất tiện nhất định trong việc theo dõi công nợ và hiển thị . Hãy nghiên cứu việc tách bạch 2 luồng A và B với 2 Booking engine riêng biệt và không cấn trừ khoản thu trước của đối tác vào công nợ».
- **Mã được đọc:** bản chính `9418fd4d` (sau bản 3.117). Chỉ đọc mã và tài liệu. **Chưa nhìn màn chạy thật; phiên này không đọc được dữ liệu của bản chạy thật.**
- **Nếu làm:** việc lớn (tiền, dữ liệu). Mỗi bước cần đặc tả ngắn, quyết định (ADR) do chủ duyệt, người kiểm độc lập sau thi công.
- **Hai nửa:** mục 1 đến 9 viết cho chủ dự án, lời thường. Mục 10 trở đi cho người thi công, có tên tệp và số dòng.

---

## 1. Kết luận

1. **Tách được, và nên tách.** Gốc của sự bất tiện là sổ đang ghi theo kiểu: đối tác giữ hộ Tour Đảo toàn bộ tiền bán lẻ của khách, rồi tới bước chốt Tour Đảo mới ghi trả lại hoa hồng. Trong khi đó lời bạn ngày 21/12 là «chúng ta chỉ quan tâm đến số tiền Đối tác phải thanh toán (tùy theo cấp độ đại lý) cho công ty Tour đảo thôi», và ngày 22/12 là «hệ thống chỉ theo dõi công nợ giữa đại lý và công ty Tour đảo, không theo dõi công nợ giữa khách lẻ và đại lý». Vì cách ghi sổ và cách nhìn đó lệch nhau, hoa hồng phải đứng giữa để đổi số bán lẻ thành số nợ.
2. **Hướng đề nghị:** luồng A có sổ riêng, ghi thẳng «đối tác nợ Tour Đảo bằng giá đại lý» ngay lúc đơn được xác nhận, và chỉ giảm khi tiền thật về phía Tour Đảo. Luồng B thành một phiếu riêng của đối tác (giá bán cho khách, khách đã trả trước, biên nhận). Phiếu đó không vào sổ của Công ty và không cấn trừ gì với nợ.
3. **Hoa hồng** chỉ còn là cách tính ra giá đại lý lúc đặt. Nó thôi là một dòng trong sổ.
4. **Cái giá:** đây là việc đổi cách ghi sổ. Ngày 12/11 bạn đã chọn cách ghi hiện nay («Duyệt, chọn cách 1»); cách này khi đó gọi là phương án b2 và được người soạn đánh giá là rộng hơn nhiều. Từ đó tới nay ba quyết định 0279, 0280, 0281 đã làm trước một phần (trang đơn, bước chốt, ô tổng đã theo số nợ), nên phần còn lại nhỏ hơn hồi đó. Nó vẫn là việc lớn, và bước đầu tiên không chia nhỏ hơn được (mục 9).

## 2. Tôi hiểu yêu cầu thế nào

- **Luồng A:** tiền giữa Công ty Tour Đảo và đối tác. Đối tác trả Tour Đảo theo giá đại lý, cộng phí đưa đón. Đây là công nợ mà Nền tảng phải theo dõi.
- **Luồng B:** tiền giữa đối tác và khách lẻ của họ. Khách trả đối tác theo giá bán lẻ. Nền tảng chỉ giúp đối tác lập biên nhận cho khách.
- **«Khoản thu trước của đối tác»:** tôi hiểu là tiền khách lẻ đã trả trước cho đối tác (ô «Khách thanh toán trước», ô «Khách đặt cọc cho đối tác», khoản «Tôi thu» do đối tác ghi). «Không cấn trừ» nghĩa là khoản này không xuất hiện trong sổ nợ giữa đối tác với Công ty và không trừ qua lại với tiền đối tác nộp. Nếu bạn muốn nói khoản khác thì xem câu 1 ở mục 7.
- **«2 Booking engine»:** hai cửa lập riêng. Cửa thứ nhất để đối tác đặt dịch vụ với Tour Đảo, theo giá đại lý. Cửa thứ hai để đối tác bán cho khách của mình, theo giá bán lẻ, ra biên nhận. Hôm nay cả hai nằm chung một màn lập đơn và một đơn.

## 3. Hôm nay đang chạy thế nào, và vì sao bất tiện

Ví dụ lấy đúng đơn bạn đã bấm thử ngày 17/12: giá bán lẻ 1.050.000 ₫, đối tác trả Tour Đảo 997.500 ₫ (hoa hồng 52.500 ₫), khách trả trước cho đối tác 500.000 ₫.

| Lúc | Sổ công nợ hôm nay ghi về đối tác | Phiếu công nợ hôm nay | Sau khi tách (sổ và phiếu là một số) |
|---|---|---|---|
| 1. Đơn vừa được xác nhận | chưa ghi gì | còn 997.500 ₫ | Đối tác nợ 997.500 ₫ |
| 2. Khách trả trước cho đối tác 500.000 ₫ | «Đang giữ 500.000 ₫» | còn 997.500 ₫ | Đối tác nợ 997.500 ₫ (500.000 ₫ chỉ nằm trên biên nhận của khách) |
| 3. Đối tác tự bấm «Đã chuyển tiền» 997.500 ₫. Form bắt khai kèm «Khách đã trả bạn 550.000 ₫» | «Đang giữ 1.050.000 ₫» | còn 997.500 ₫, có khoản chờ Kế toán | Đối tác nợ 997.500 ₫, có khoản chờ Kế toán |
| 4. Kế toán xác nhận khoản nộp | «Đang giữ 52.500 ₫» (đúng bằng hoa hồng) | còn 0 ₫ | Hết nợ |
| 5. Từ ngày đi, bấm «Xác nhận đối tác đã trả đủ» | ghi dòng hoa hồng 52.500 ₫, sổ về 0 | còn 0 ₫ | Hết nợ, không ghi thêm gì |

Các con số tôi tính bằng chính hàm tính của Nền tảng, và người kiểm độc lập đã chạy lại chuỗi này qua lệnh thật trên một đơn thử khác số (mục 15). Chữ «Đang giữ» lấy theo mã của màn Sổ công nợ; chưa ai nhìn màn chạy thật.

Điều bất tiện nhìn thấy ngay trong bảng:

1. **Sổ công nợ và Phiếu công nợ nói hai số khác nhau cho cùng một đơn ở mọi thời điểm trước bước chốt.** Sổ lần lượt nói 0, rồi «đang giữ 500.000», rồi «đang giữ 1.050.000», rồi «đang giữ 52.500»; số đối tác thật sự còn nợ Tour Đảo lần lượt là 997.500, 997.500, 997.500, 0.
2. **Khoản khách trả trước nằm trong sổ nợ của đối tác và bị cấn trừ với tiền đối tác nộp** (dòng 2 đến 4): 997.500 ₫ nộp vào được trừ với 1.050.000 ₫ «đang giữ». Đây đúng là điều bạn muốn bỏ.
3. **Muốn trả tiền cho Tour Đảo, đối tác phải khai một số của luồng B.** Dòng «Khách đã trả bạn 550.000 ₫» là số Nền tảng không biết có thật hay không; đối tác không sửa được số đó. Nếu Kế toán từ chối khoản nộp, lời khai này vẫn ở lại sổ. (Văn phòng ghi thay đối tác cũng phải khai số này; khi đó nó là lời khai chờ Kế toán.)
4. **Đối tác đã trả đủ mà sổ vẫn ghi họ «đang giữ» đúng bằng hoa hồng** (dòng 4), cho tới khi có người bấm bước chốt, mà bước này chỉ bấm được từ ngày đi. Đây là chỗ hoa hồng làm cầu nối theo đúng nghĩa đen.
5. **Không có nơi nào cho biết tổng một đối tác đang nợ Tour Đảo trên mọi đơn.** Sổ công nợ cộng theo dòng sổ nên thiếu các đơn chưa có ai trả gì; màn hạn mức chỉ cộng đơn trả sau.
6. **Hai cửa vẫn đòi theo giá bán lẻ:** cửa mở vé đòi sổ ghi khách đã trả đủ giá bán lẻ rồi mới xét nợ; cửa hạn mức trả sau đo đơn mới theo giá bán lẻ trong khi nợ đang có đo theo giá đại lý.
7. **Mỗi lần sửa lại thêm một ngoại lệ.** Riêng ba quyết định 0279, 0280, 0281 đã phải thêm: ba ngoại lệ có tên của luật cũ (0132, 0178, 0092), một dấu riêng trên dòng nộp, một định nghĩa «khoản nộp trước chờ chốt», ba chỗ luật chỉ canh ở mã mà không canh được ở cơ sở dữ liệu (0279 Đ1 mục 8, 0280 Đ3 mục 3, 0281 Đ2 mục 2), và hai nhóm đơn vẫn phải theo luật bán lẻ cũ.

Lượt rà ngày 22/12 (`docs/superpowers/specs/2026-12-22-ra-soat-mot-su-that-theo-vai/README.md`) đã gọi tên nguyên nhân này: «một đơn của đối tác đang có hai bộ số chạy song song». Bản nghiên cứu này là bước tiếp theo của lượt rà đó.

## 4. Sau khi tách sẽ chạy thế nào

**Luồng A, sổ của Công ty.**
1. Đơn được xác nhận thì sổ ghi ngay một dòng: đối tác nợ Tour Đảo đúng bằng số trên Phiếu công nợ hôm nay (tổng giá đại lý cộng phí đưa đón). Với đơn của đối tác, phí đưa đón đã được ghi đúng kiểu này từ quyết định 0251; việc mới là áp cùng khuôn cho tiền dịch vụ.
2. Nợ chỉ giảm khi tiền thật về phía Tour Đảo: đối tác chuyển tiền và Kế toán xác nhận, hoặc phía Tour Đảo thu tiền của khách trên đơn đó (mục 6).
3. Sửa số khách, sửa mức, huỷ đơn, đổi đối tác đứng tên thì sổ ghi thêm một dòng phần chênh, trong cùng lần ghi.
4. Phiếu công nợ, Sổ công nợ, cột «Còn thu», bước «Đối tác đã trả đủ», cửa mở vé, hạn mức trả sau, nhắc hạn đều đọc cùng một số từ sổ.
5. Sổ thôi ghi «đối tác đang giữ tiền khách», thôi ghi dòng hoa hồng cho đối tác đứng tên đơn, thôi có dòng khai kèm «Khách đã trả bạn» và khoản máy tự ghi.

**Luồng B, phiếu của đối tác.**
1. Giá bán cho khách, giảm giá cho khách, khách đã trả trước cho đối tác nằm trên một phiếu riêng gắn với đơn.
2. Phiếu do phía đối tác tự khai (người đứng tên đơn, người của tổ chức đó, hoặc văn phòng khai giùm). Kế toán không xác nhận, không ai nhắc nợ khách.
3. Biên nhận gửi khách dựng từ phiếu này, cộng với phần phía Tour Đảo đã thu của khách nếu có (mục 6), để khách thấy đủ số mình đã trả.
4. Sửa phiếu không làm đổi một số nào ở luồng A.

**Hoa hồng.** Bảng mức hoa hồng theo cấp vẫn là nơi Công ty đặt giá cho đối tác. Lúc đặt, Nền tảng lấy giá công bố trừ mức đó ra giá đại lý. Sau đó không còn dòng sổ nào mang tên hoa hồng cho đối tác đứng tên đơn.

**Đơn đứng tên loại đối tác «Khách lẻ»** (người mua trực tiếp của Tour Đảo). Ở đơn này người đứng tên chính là khách, họ trả thẳng cho Tour Đảo, nên chỉ có luồng A, không cần phiếu luồng B. Số họ nợ là số trên Phiếu công nợ hôm nay; phí đưa đón của loại đơn này vẫn nằm trong tổng của khách như quyết định 0251 (bản sửa 9/12). Điều này đúng khi mức hoa hồng của cấp gán cho «Khách lẻ» là 0. Mức đó là dữ liệu do Công ty đặt và tôi chưa đọc được trên bản chạy thật; nếu nó khác 0 thì biên nhận ghi giá công bố còn Phiếu ghi số thấp hơn, và phải hỏi bạn khách trả theo giá nào.

## 5. Ba cách làm «hai Booking engine»

Phần sổ ở mục 4 giống nhau trong cả ba cách. Ba cách khác nhau ở màn hình và ở nơi lưu phần luồng B.

| Cách | Làm gì | Được | Mất |
|---|---|---|---|
| **1. Một đơn, hai khối tách bạch** | Giữ một màn lập đơn. Trên đơn có hai khối riêng: «đối tác trả Tour Đảo» và «khách trả đối tác». | Ít đổi thói quen, ít việc nhất ở phần màn. | Hai luồng vẫn nhập chung một màn, dễ nhập lẫn. Chưa đúng ý «hai cửa riêng». |
| **2. Một đơn đặt và một phiếu bán cho khách** (khuyến nghị) | Cửa thứ nhất: đối tác, hoặc văn phòng lập giùm, đặt dịch vụ với Tour Đảo; chỉ thấy giá đại lý, phí và số phải trả Tour Đảo. Cửa thứ hai: từ đơn đó, đối tác mở phiếu bán cho khách để ghi giá bán, giảm giá, khách đã trả trước, rồi tạo biên nhận. | Tách thật ở cả màn, dữ liệu và sổ. Khớp lời bạn 22/12. Cửa thứ hai không bắt buộc, không làm chậm việc gửi đơn. | Đối tác qua hai bước khi cần biên nhận. Nhiều việc hơn cách 1 ở phần màn. |
| **3. Hai ứng dụng riêng** | Cửa bán cho khách thành một sản phẩm riêng: trang bán tour mang tên đối tác, khách tự đặt, tự trả. | Đối tác có công cụ bán hàng thật. | Lớn hơn nhiều (trang công khai, thanh toán trực tuyến, bảo mật). Vượt nhu cầu hôm nay. Làm sau được, trên nền cách 2. |

**Nếu bạn chưa muốn đổi cách ghi sổ ngay**, có một bước đệm rẻ, không đụng tới sổ: màn Sổ công nợ hiện thêm cho mỗi đối tác tổng số họ còn nợ Tour Đảo, lấy đúng số của Phiếu công nợ. Bước này cho Kế toán một nơi xem tổng nợ theo đối tác, nhưng không bỏ được việc cấn trừ khoản khách trả trước, không bỏ được dòng khai kèm «Khách đã trả bạn», và hai con số «đang giữ» với «còn nợ» vẫn cùng nằm trên màn.

## 6. Chỗ hai luồng còn chạm nhau: phía Tour Đảo thu tiền của khách trên đơn của đối tác

Với đơn của đối tác có hai ca: hướng dẫn viên hoặc nhân viên thu tiền mặt của khách (kể cả đơn «Trả lúc check-in»), và khách trả tại quầy nhà cung cấp. Ở cả hai, tiền của khách lẻ đi thẳng tới phía Tour Đảo mà không qua tay đối tác. (Từ quyết định 0225, ở đơn của đối tác phía Tour Đảo chỉ thu hộ tiền mặt; khách chuyển khoản thẳng vào Công ty chỉ còn ở đơn «Khách lẻ», theo đoạn «Bổ sung 2026-12-10» của quyết định 0251.)

Đề nghị giữ đúng luật đang có, chỉ đổi cách ghi:
- Tiền mặt hướng dẫn viên hoặc nhân viên cầm: tính là đối tác đã trả Tour Đảo **ngay**, không chờ Kế toán (như hôm nay); người cầm tiền nợ lại Công ty cho tới khi nộp.
- Tiền khách trả tại quầy nhà cung cấp: tính là đối tác đã trả khi Kế toán xác nhận (như quyết định 0280).
- Thu nhiều hơn số đối tác nợ thì Tour Đảo nợ lại đối tác phần dư. Ca mẫu bạn đã duyệt ở quyết định 0251 giữ nguyên kết quả: dịch vụ 1.000.000 ₫, hoa hồng 100.000 ₫, phí đưa đón 50.000 ₫, khách trả hướng dẫn viên 1.000.000 ₫ thì Tour Đảo nợ lại đối tác 50.000 ₫.

Hai luồng chạm nhau ở đúng hai điểm, cả hai theo một chiều rõ ràng: (1) số hướng dẫn viên cần thu của khách lúc check-in lấy từ phiếu luồng B; (2) số phía Tour Đảo đã thu của khách được biên nhận đọc lại để in. Sổ luồng A không bao giờ đọc số khách trả cho đối tác.

## 7. Điều cần bạn quyết

**Câu 1. «Khoản thu trước của đối tác» là khoản nào?**
- a (tôi đang hiểu, khuyến nghị): tiền khách lẻ trả trước cho đối tác. Sau khi tách, khoản này chỉ nằm trên biên nhận của khách, không hiện trong sổ nợ với Công ty.
- b: tiền đối tác chuyển trước cho Tour Đảo khi đơn chưa tới bước chốt. Theo hướng tách, khoản này trừ thẳng vào nợ của đúng đơn đó, vì nó là tiền trả cho đơn đó. Nếu bạn muốn nó đứng riêng như một khoản ứng trước, không tự trừ vào nợ, thì là một thiết kế khác và tôi cần nghe thêm.

**Câu 2. Làm «hai Booking engine» theo cách nào ở mục 5?** Khuyến nghị cách 2. Lý do: tách thật cả ba tầng, mà không dựng thêm sản phẩm mới.

**Câu 3. Đơn đang mở lúc chuyển sang luật mới thì xử lý thế nào?**
- a (khuyến nghị): đơn đã xác nhận trước ngày chuyển giữ luật cũ tới khi xong; đơn xác nhận từ ngày chuyển theo luật mới. Không sửa dòng sổ nào của đơn thật. Trong một thời gian Nền tảng chạy hai cách ghi song song.
- b: chuyển cả đơn đang mở sang luật mới bằng một lần ghi bù vào sổ. Gọn hơn sau ngày chuyển, nhưng phải sửa sổ của đơn thật trong lúc việc diễn tập khôi phục dữ liệu còn để mở (mã HC-5.19).

## 8. Điều tôi đề nghị tự quyết (bạn bác được)

1. Phía Tour Đảo thu tiền của khách trên đơn đối tác thì ghi như mục 6, giữ nguyên kết quả đang có.
2. Luồng B chỉ là số phía đối tác tự khai để in biên nhận; Kế toán không xác nhận. Đây là tôi suy rộng từ ba lời của bạn: 17/12 (nói riêng về ô «Khách thanh toán trước»: «chỉ ảnh hưởng đến biên lai gửi cho khách lẻ, không ảnh hưởng đến công nợ của đối tác»), 21/12 và 22/12 (trích ở mục 1). Hệ quả: bước «Kế toán xác nhận bên kia đã nhận» thôi áp cho tiền khách trả đối tác; vẫn giữ cho tiền khách trả tại quầy nhà cung cấp.
3. Đơn đứng tên «Khách lẻ» chỉ có luồng A, như cuối mục 4 (kèm giả định mức của «Khách lẻ» là 0 nêu ở đó).
4. Giá bán cho khách trên biên nhận giữ như hôm nay: giá công bố, giảm giá không quá phần chênh giữa giá công bố và giá đại lý. Cho đối tác tự đặt giá bán là một quyết định kinh doanh riêng, không cần cho việc tách.
5. Giữ bảng mức hoa hồng làm nguồn tính giá đại lý. Chưa lập bảng giá đại lý riêng.
6. Làm sổ trước, màn sau. Sửa màn trước thì sổ bên dưới vẫn trộn và phải thêm ngoại lệ mới.
7. Tên hai cửa, tên phiếu luồng B, và việc giữ chữ «hoa hồng» hay đổi thành tên khác trên màn của đối tác: để tới bước đặc tả, tôi đưa hai ba tên cho bạn chọn.

## 9. Lộ trình, rủi ro, điều chưa kiểm

**Lộ trình đề nghị, mỗi bước một bản phát hành, mỗi bước một lượt duyệt riêng:**
1. **Bước gốc, không chia nhỏ được:** sổ luồng A ghi nợ ngay lúc xác nhận, cho đơn mới. Trong cùng bản phải đổi luôn mọi chỗ đang đòi «thu đủ theo giá bán lẻ»: bước «Đối tác đã trả đủ», bước «Hoàn thành», cửa mở vé và các bài soát sổ. Bỏ dòng khai kèm «Khách đã trả bạn … ₫» và khoản máy tự ghi. Số khách trả cho đối tác vẫn được giữ để in biên nhận, nhưng không sinh dòng sổ. Lý do phải làm chung: nếu chỉ đổi sổ mà giữ các cửa cũ thì đơn mới không qua được bước chốt và không mở được vé.
2. **Hạn mức trả sau đo theo giá đại lý;** thêm màn tổng số một đối tác đang nợ Tour Đảo; xét lại ô «Còn thiếu» và «Doanh thu của tôi».
3. **Phiếu bán cho khách thành phần riêng:** chuyển các ô «Khách thanh toán trước», «Khách đặt cọc cho đối tác», «Giảm giá cho khách» sang phiếu; biên nhận đọc từ phiếu.
4. **Hai cửa lập riêng** trên màn của đối tác và của văn phòng (nếu bạn chọn cách 2).
5. **Dọn đường cũ** khi các đơn theo luật cũ đã xong hết.

**Rủi ro bạn cần biết:**
- Hướng này thay lựa chọn «cách 1» của bạn ngày 12/11 (quyết định 0182) và ba mục «phương án đã loại» ở 0279, 0280, 0281. Cần một quyết định mới ghi rõ câu nào bị thay. Một phần mã vừa phát hành ở bản 3.116 (dấu trên dòng nộp, «khoản nộp trước chờ chốt») sẽ chỉ còn dùng cho đơn cũ.
- **Đơn huỷ mà khách đã đưa cọc cho đối tác.** Hôm nay sổ ghi đối tác đang giữ khoản cọc đó, và theo quyết định 0089 tiền trả trước của đơn khách huỷ mặc định là cọc Công ty giữ lại; việc hoàn khách và chuyển cọc sang đơn khác cũng dựa trên dòng sổ này. Theo luật mới, tiền khách đưa đối tác không vào sổ, nên phải quyết lại: khi đơn huỷ, đối tác nợ Tour Đảo khoản gì. Tôi sẽ hỏi bạn câu này ở đặc tả bước 1.
- **Số trên biên nhận của khách là số phía đối tác tự khai, không ai xác minh** (đề nghị 2 ở mục 8). Bạn đã chấp nhận điều này cho ô «Khách thanh toán trước» ngày 17/12; theo hướng tách nó áp cho mọi số khách trả đối tác. Một điều của Hiến chương về «tự khai phải có người xác minh» (5.23) viết cho dữ liệu về con người; nếu hiểu rộng sang tiền thì đây là chỗ lệch cần bạn chấp nhận rõ khi duyệt.
- Việc chạm vào sổ tiền. Các ca mẫu về tiền phải được bạn hoặc Kế toán xác nhận lại từng đồng trước khi mã được nhận.
- Hai việc an toàn đang để mở mà việc này xây lên trên: chưa diễn tập khôi phục dữ liệu đủ (HC-5.19) và bút toán điều chỉnh chưa có người duyệt thứ hai ở mọi đường (HC-4.2). Mỗi lượt duyệt cần thêm một câu cho phép, như các lần trước.
- Trong thời gian chuyển, Nền tảng có hai cách ghi sổ song song (nếu chọn 3a). Đơn trả sau có hạn trả dài nên thời gian này có thể kéo vài tuần tới vài tháng; chưa đo.

**Sẽ hỏi bạn ở đặc tả từng bước (chưa cần trả lời bây giờ):** đơn huỷ còn cọc ở tay đối tác (trên đây); hoàn tiền và bồi thường sau bước chốt làm đổi số nợ của đối tác thế nào; khách trả dư cho đối tác có còn chặn bước chốt không.

**Chưa kiểm:**
- Chưa nhìn màn chạy thật, chưa bấm thử.
- Chưa biết trên bản chạy thật có bao nhiêu đơn đang mở, bao nhiêu đơn thuộc hai nhóm còn theo luật bán lẻ, bao nhiêu đơn có tiền phía Tour Đảo thu hộ.
- Chưa hỏi Kế toán về cách làm ngoài đời: đối tác thường chuyển tiền lúc nào, khách hay trả cho ai.
- Mô hình ở mục 4, 6, 11 mới là phác thảo; chưa có mã nên chưa thử được.
- Kết quả hai lượt soát độc lập chỉ đọc: mục 16.

---

## 10. Hiện trạng trong mã (cho người thi công)

Viết tắt: `B/` = `src/modules/billing/`, `O/` = `src/modules/orders/`, `M/` = `migrations/`. Cột «Kiểm»: T = người soạn tự mở mã đọc; K = người kiểm độc lập đã đối chiếu ở lượt soát thứ nhất; R = lấy từ hai lượt kiểm kê chỉ đọc của trợ lý phụ trong phiên này, chưa ai mở lại từng dòng.

### 10.1 Sổ hôm nay là mô hình gộp

- Dòng sổ ở bảng `bil_debt_line`, tám loại (`B/rules.ts:23`): `HELD`, `SETTLEMENT`, `REFUND`, `HOA_HONG`, `GIAM_GIA_BEN_DAT`, `GIA_VON`, `ATTRIBUTION`, `PHI_DUA_DON`. (T)
- Mọi đồng khách trả mà người thu không phải Công ty sinh dòng `HELD` người thu → Công ty, **kể cả khi người thu là chính đối tác đứng tên đơn** (vai `BOOKER`): `sinhDongLanThu`, `B/rules.ts:657`. Số của dòng là số bán lẻ khách trả. (T)
- Nghĩa vụ theo giá đại lý **không** được ghi lúc xác nhận. Tới bước «Đối tác đã trả đủ» sổ mới ghi `HOA_HONG` (Công ty → người hưởng) và `GIAM_GIA_BEN_DAT` (người hưởng → Công ty): `sinhPhieuDaGiao`, `B/rules.ts:860`. Số dư sau bước = giữ hộ + giảm giá − hoa hồng − đã nộp. (T)
- Riêng phí đưa đón của đơn mang dấu `orders.transfer_fee_on_booker` = 1 đã ghi nghĩa vụ ngay lúc xác nhận, bằng dòng `PHI_DUA_DON` bên đặt → Công ty, cùng lô với bốn lệnh (xác nhận, sửa số khách, huỷ, đổi bên đặt): ADR-0251 Q2, `cauPhiDonTrenSo` ở `B/phi-don-so.ts:24` (T). Đây là khuôn có sẵn gần nhất với mô hình đích. **Đơn mà bên đặt chỉ mang vai «Khách lẻ» mang dấu 0** (ADR-0251, mục «Sửa đổi 2026-12-09»): phí nằm trong tổng của khách, sổ không có dòng `PHI_DUA_DON`, nhưng «Công nợ đại lý» vẫn cộng phí (`O/gia-dai-ly.ts`). (T cho ADR; K cho mã)
- Bản chụp lúc xác nhận (`ord_service_terms`) chỉ chụp **mức** hoa hồng; số tiền hoa hồng và giá đại lý luôn tính lại: giá đại lý = thành tiền − hoa hồng (`src/shared/hoa-hong-dong.ts:74`). Không có bảng giá đại lý riêng. (K)
- Người hưởng của đơn luôn là bên đặt khi hồ sơ đó mang vai được hưởng (ADR-0077 Phần A1 mục 3) (T); `chupDon` (`src/modules/pricing/rules.ts:187`) không sinh hai người hưởng (K).

### 10.2 Số nợ luồng A đang được suy ngược từ tiền luồng B

`tinhConLai`, `B/rules.ts:1305` (T):

```
Đã thu = max(0, tổng khoản khách trả − đang đối chiếu − bên đặt và người thu khác còn giữ)
         + phần nộp cho phí (phiDaNop) + tiền quầy đã xác nhận + phần nộp vượt tiền đang giữ (nopVuotGiu)
Công nợ còn lại = (Σ giá đại lý + phí) − Đã thu
```

Khoản nộp thật của đối tác chủ yếu vào «Đã thu» gián tiếp, qua việc làm giảm số «còn giữ». Thứ tự trừ cố định: tiền khách đang giữ trước, rồi phí, phần dư mới là «nộp vượt» (`phiDaNop` `:1274`, `nopVuotGiu` `:1282`). Tiền nhân viên Tour Đảo cầm hộ (vai `STAFF`, người thu khác người lập) được tính là đã về ngay, không chờ xác nhận (ADR-0182 Đ1 mục 6 (c); `soChuaVeCongTy`, `B/rules.ts:171`). (T)

### 10.3 Các chỗ hoa hồng hoặc tiền bán lẻ nối vào luật luồng A

Lượt kiểm kê máy chủ đếm 40 điểm (con số này chưa ai kiểm lại). Mười lăm điểm chính dưới đây đã được người kiểm độc lập đối chiếu tệp và nội dung:

| # | Chỗ | Nội dung |
|---|---|---|
| 1 | `B/cong-no-dai-ly.ts:49-125` | «còn giữ» tính từ khoản thu bán lẻ và dòng `HELD`; sửa hoa hồng sau chốt cộng vào tổng nợ |
| 2 | `B/rules.ts:1062` (`lyDoChuaGiaoDuoc`) | bước chốt xét nợ luồng A, nhưng vẫn bị chặn bởi khoản đang chờ đối chiếu, khoản chưa rõ người thu, khách trả dư, cọc trả sau còn ở tay đối tác |
| 3 | `B/khoan-nop.ts:60-78, 157-170` | lệnh nộp tiền buộc khai kèm X = phải thu bán lẻ còn lại («Khách đã trả bạn X ₫»); gửi số khác thì 409; đối tác tự ghi (hoặc Kế toán ghi thay) thì khoản kèm sinh `HELD` ngay; người khác ghi thay (ADR-0246) thì khoản kèm là lời khai chờ, thành `HELD` khi Kế toán xác nhận khoản nộp (ADR-0246 Đ4); từ chối khoản nộp thì khoản kèm vẫn ở lại (dòng sổ, hoặc lời khai chờ) |
| 4 | `B/rules.ts:1135`, `:682`; `B/service.ts` (`daGiao`) | máy tự ghi phần bán lẻ còn thiếu ở bước chốt (ADR-0279 Đ1 mục 4); sau khi đã có điểm 3 thì thường bằng 0 |
| 5 | `M/0045_billing_so_cong_no.sql:234` | trigger `bil_posting_delivered_paid`: lúc chốt, đã thu bán lẻ phải đúng bằng phải thu bán lẻ. Đây là lý do có điểm 3 và 4 |
| 6 | `M/0241_nop_theo_cong_no_dai_ly.sql` | cột dấu `agent_debt_basis` và bản trigger `bil_debt_line_settlement_no_flip` có ngoại lệ, cho ca đối tác nộp nhiều hơn số đang giữ; trần của dòng mang dấu chỉ canh ở mã |
| 7 | `B/rules.ts:360` (`nopTruocChoChot`) | «khoản nộp trước chờ chốt» (ADR-0281); ca hiếm, chỉ khi nợ lớn hơn số bán lẻ đang giữ |
| 8 | `B/dat-coc.ts:44-99` (`tienDonVe`) | cửa mở vé đơn Thanh toán ngay: khách đã trả đủ bán lẻ theo sổ **và** nợ luồng A ≤ 0; hai nhánh riêng cho đơn đối tác lập và đơn nhân viên lập |
| 9 | `O/xac-nhan-chung.ts:308`, `O/tra-sau-cong.ts` | cửa hạn mức trả sau đo đơn mới theo tổng bán lẻ cộng phí; nợ đang có đo theo giá đại lý |
| 10 | `B/dat-coc.ts` (`cauDatCocKhiXacNhan`) | ô «Khách thanh toán trước» / «Khách đặt cọc cho đối tác» (cùng cột `orders.declared_deposit`) thành khoản thu và dòng `HELD` lúc xác nhận: vai `BOOKER` trên bên đặt; riêng tài khoản Đối tác lập đơn mà hồ sơ người lập khác bên đặt (thành viên tổ chức, ADR-0213) thì vai `STAFF`, `HELD` trên cá nhân người lập (`:119-121`) |
| 11 | `O/price-guards.ts:169-174` | trần giảm giá cho khách = tổng hoa hồng của đơn |
| 12 | `B/service.ts` (`soCongNo`, `soCongNoBen`), `B/rules.ts:996` | Sổ công nợ là một số dư gộp `HELD` + hoa hồng + nộp; không có «tổng đối tác nợ theo giá đại lý» |
| 13 | `B/service.ts:836`, `B/rules.ts:1179`, `M/0135` | bước «Hoàn thành» đòi cả đã thu bán lẻ = phải thu (`due_mismatch`) lẫn hết nợ gộp |
| 14 | `scripts/audit-checks.mjs` | bất biến R-BIL-1, 2, 13, 16 và R-ORD-DC1 khoá mô hình gộp |
| 15 | `O/repository.ts:904` | «Doanh thu của tôi» cộng tổng bán lẻ kể cả đơn đối tác |

Thêm ba chỗ dựa trên dòng `HELD` của bên đặt mà mô hình đích phải xử lý (K): cọc của đơn huỷ («Đã huỷ — cọc còn giữ», `src/shared/so-cong-no-hien-thi.ts:9`; ADR-0089); trần hoàn khách của người đang giữ (trigger `bil_refund_within_held`, `M/0224:117-127`); chuyển cọc sang đơn khác (ADR-0089, ADR-0120).

### 10.4 Bề mặt màn hình

Lượt kiểm kê màn hình xếp từng số vào A, B hay trộn (R; đây là nhận định của người rà):

- **Sạch luồng A:** Phiếu công nợ với Tour Đảo (`GET /api/orders/:id/cong-no-dai-ly`), «Trả sau của tôi», dòng «Đối tác nợ Tour Đảo» ở trang đơn, khối tính thử «Bạn trả Công ty».
- **Sạch luồng B về hiển thị:** biên nhận mẫu HD-02-DT; nhưng «Khách đã trả trước» và «Phải thu» đọc từ cùng bảng khoản thu với luồng A.
- **Trộn:** màn Sổ công nợ (nặng nhất); danh sách khoản thu và dòng «Đã thu» ở thẻ «Thanh toán»; hộp «Nhập khoản thu» (số điền sẵn là còn lại bán lẻ dù dòng chính của thẻ là số nợ); dòng «… đang giữ X tiền khách của đơn này, gồm cả hoa hồng»; form nộp tiền có dòng «Khách đã trả bạn X ₫»; ô «Còn thiếu» ở Trang chủ; cột «Còn thu» (cùng cột chứa hai loại số tuỳ đơn); «Việc của tôi» (số khách còn phải trả, theo bán lẻ).
- **Thiếu:** đối tác không có màn tổng số phải trả Tour Đảo cho đơn Thanh toán ngay. Sổ cho đối tác theo ADR-0081 (ô `ledger.partner.view`) đã duyệt nhưng **chưa có trong mã** (grep không thấy; T). Route `GET /api/ledger/mine` là «Sổ của tôi» của tài khoản nội bộ, cột Đối tác của ô `ledger.view` là `none`, và không màn nào gọi (T, K).
- «Thu hộ đối tác» (ADR-0183, trạng thái proposed) **không có trong mã** (K). Thứ đang chạy là «Tour Đảo đã thu hộ tiền mặt» (`src/shared/no-doi-tac-ke-toan.ts`), chỉ để hiển thị.

### 10.5 Quy mô (đếm bằng grep ngày 24/12; K đã đếm lại)

- 12 tệp không phải bài kiểm trong `src/modules/` nhắc `HELD`, `HOA_HONG` hoặc `SETTLEMENT`, cả 12 ở `billing`. 61 tệp bài kiểm trong `src/`. 10 tệp migration.
- Phạm vi thật rộng hơn: nhiều nơi dùng gián tiếp qua `congNoNhieuDon`, `tienNhieuDon`, `tienDonVe`, `traSauCuaDon`.
- Ca sổ vàng phải xét lại: `golden/so-cong-no-luot-2.json`, `hoan-tat-cong-no.json`, `dat-coc-truoc.json`, `dieu-chinh-cong-no.json`, `don-huy-coc.json`, `phi-dua-don*.json`.

## 11. Mô hình đích (phác, chưa phải thiết kế)

**Sổ luồng A.**
1. Thêm một loại dòng cho tiền dịch vụ theo giá đại lý (tên chờ chủ chọn): bên đặt → Công ty, ghi **trong lô xác nhận**, theo khuôn `PHI_DUA_DON`. Tổng nghĩa vụ ghi lên sổ của một đơn phải bằng đúng «Tổng công nợ» của Phiếu hôm nay; với đơn «Khách lẻ» (dấu phí 0, sổ không có dòng phí) phần phí phải nằm trong dòng mới hoặc một dòng phí riêng, nếu không sẽ mất phí; mức hoa hồng của «Khách lẻ» là dữ liệu (ADR-0250 Đ1 không gieo cấp, không gieo mức), khác 0 thì biên nhận và Phiếu là hai số, phải hỏi chủ. Các lệnh làm số đổi, mỗi lệnh ghi dòng chênh trong cùng lô: xác nhận, sửa số khách, sửa mức sau xác nhận (ghi tay, chụp bù, điều chỉnh có duyệt), huỷ, đổi bên đặt, và phân định trách nhiệm sau chốt nếu nó làm đổi số đối tác nợ (ADR-0116; chưa quyết). Không có đường ghi tay cho loại dòng này.
2. Khoản nộp của đối tác vẫn là `SETTLEMENT`. Trần là số dư trên sổ, nên bản trigger gốc «sổ không đổi dấu» (ADR-0092 Đ2) tự canh được; đơn mới không cần dấu `agent_debt_basis`, không cần «khoản nộp trước chờ chốt», không cần khai kèm.
3. Tiền phía Tour Đảo thu của khách: giữ đúng luật «Đã thu» hôm nay (ADR-0182 Đ1 mục 6, ADR-0280 Đ2). Tiền mặt nhân viên cầm (loại c) giảm nợ của bên đặt ngay; khoản «Công ty thu» và khoản quầy nhà cung cấp (loại a, d) giảm nợ khi Kế toán xác nhận. Người đang cầm tiền (nhân viên, quầy) vẫn có dòng giữ hộ với Công ty như hôm nay. Cách ghi dòng giảm nợ là việc của đặc tả bước 1.
4. Tiền khách trả cho **phía đối tác** không sinh dòng sổ. «Phía đối tác» = bên đặt, và người lập là tài khoản Đối tác thuộc tổ chức bên đặt (ADR-0213); định nghĩa theo người thu thuộc phía nào, không theo vai ghi trên khoản. Không sinh `HOA_HONG`, `GIAM_GIA_BEN_DAT` cho bên đặt; không có khoản máy ghi. `GIA_VON` (Công ty ↔ nhà cung cấp) không đổi.
5. Hàm «Công nợ đại lý» của đơn mới trả đúng số dư sổ giữa bên đặt và Công ty ở đơn, tính trên các loại dòng của luồng A; dòng `ATTRIBUTION` có vào số này không là việc phải quyết ở đặc tả (hôm nay nó được tách riêng). Một nguồn cho phiếu, Sổ công nợ, cột «Còn thu» và mọi cửa (Hiến chương 5.4).
6. Dấu theo đơn, ghi một lần lúc xác nhận (khuôn `orders.transfer_fee_on_booker`): đơn cũ 0, đơn mới 1. Mọi nơi đọc hỏi một hàm.

**Các cửa (đơn mới).** Cột «Đích» chỉ nói **điều kiện về tiền**; các điều kiện khác của từng cửa (ngày đi, thiếu mức, khoản «Công ty thu» đang chờ đối chiếu, vé…) giữ nguyên trừ khi đặc tả nói khác.

| Cửa | Điều kiện tiền hôm nay | Đích |
|---|---|---|
| Bước «Đối tác đã trả đủ» | nợ luồng A ≤ 0; trigger đòi thu đủ bán lẻ; thêm khách trả dư, cọc trả sau ở tay đối tác | số dư luồng A ≤ 0; hai điều kiện luồng B cuối: quyết ở đặc tả |
| Mở vé (Thanh toán ngay) | đủ bán lẻ theo sổ **và** nợ ≤ 0 | số dư luồng A ≤ 0 |
| «Hoàn thành» | thu đủ bán lẻ và hết nợ gộp | không bên nào còn nợ Công ty ở đơn |
| Hạn mức trả sau (đơn mới) | tổng bán lẻ + phí | giá đại lý + phí |
| «Duyệt trả sau», huỷ, nhắc hạn, chặn xoá hồ sơ | đọc hàm «Công nợ đại lý», có chỗ kèm cọc của khách | số dư luồng A |

Ba hàng đầu phải đổi **cùng bản** với việc đổi cách ghi sổ (mục 9 bước 1): trigger `bil_posting_delivered_paid`, vế `due_mismatch` của «Hoàn thành» (trigger ở `M/0135`), phép so `t.daThu >= t.phaiThu` của cửa vé và bất biến R-BIL-1 đều so số bán lẻ.

**Luồng B.**
1. Một module riêng, sở hữu bảng riêng (ADR-0002), **không ghi bảng `bil_`**. Bước đầu mỗi đơn tối đa một phiếu; cấu trúc để ngỏ cho nhiều phiếu một đơn về sau.
2. Phiếu giữ: giá bán cho khách từng dòng (mặc định giá công bố), giảm giá cho khách, khách đã trả trước cho phía đối tác.
3. Biên nhận (`receipt`) dựng từ phiếu **và** từ khoản phía Tour Đảo đã thu của khách ở đơn (đọc `billing` qua đường công bố), để «khách đã trả» trên biên nhận đủ cả hai nguồn. Hiến chương 4.4: biên nhận không chứa hoa hồng, công nợ.
4. «Việc của tôi» và đơn «Trả lúc check-in»: số hướng dẫn viên cần thu của khách = giá bán trên phiếu − giảm giá − khách đã trả phía đối tác − phía Tour Đảo đã thu. Đây là chỗ luồng B cấp số cho người đi thu; tiền thu được đi vào luồng A theo điểm 3 của sổ.
5. Phiếu là một đối tượng nghiệp vụ của module riêng (Hiến chương K5); biên nhận là chứng từ dựng từ nó (K6). Phiếu không phải sổ thứ hai: Hiến chương 4.3 «một sổ» được giữ, sổ của Công ty chỉ có luồng A.
6. Trước khi có module riêng (bước 1, 2 của lộ trình): số khách trả phía đối tác được giữ ở chỗ đang có (cột `orders.declared_deposit`, hoặc khoản thu không sinh dòng sổ) để in biên nhận; chọn chỗ nào là việc của đặc tả bước 1.

**Việc phải thiết kế riêng, chưa có lời giải ở bản này:**
- **Đơn huỷ còn cọc ở tay đối tác** (ADR-0089: tiền trả trước của đơn khách huỷ mặc định là cọc giữ lại; ADR-0120: chuyển cọc sang đơn khác; trigger `bil_refund_within_held`). Theo mô hình đích sổ không còn dòng đối tác giữ cọc, nên phải quyết: đơn huỷ thì đối tác nợ Tour Đảo gì (không gì, một khoản phí huỷ theo chính sách, hay phần đã nộp được giữ lại), và ai hoàn khách.
- **Phân định trách nhiệm và «Thay lần thu» sau chốt** (ADR-0088, ADR-0116): hôm nay giữ bất biến «đã thu bán lẻ = phải thu»; với đơn mới bất biến này không còn nghĩa.
- **Yêu cầu điều chỉnh có duyệt** (ADR-0115): trần tăng nợ hôm nay tính theo phải thu bán lẻ (`kiemDieuChinh`, `B/rules.ts:446`).

**Phương án đệm (rẻ, không đổi cách ghi):** màn Sổ công nợ hiện thêm, cho mỗi đối tác, tổng «Công nợ còn lại» đọc từ hàm «Công nợ đại lý». Giải được điểm 5 của mục 3 và một phần điểm 1, không giải được điểm 2 đến 4. Là thêm một hình chiếu thứ hai của cùng số tiền.

**Phương án «không đổi mô hình sổ»** (tiếp tục như 0279, 0280, 0281): làm được từng chỗ, nhưng mỗi ca mới thêm một ngoại lệ; Sổ công nợ vẫn nói khác Phiếu công nợ trước bước chốt; khoản thu trước của đối tác vẫn bị cấn trừ trên sổ. Không đáp ứng yêu cầu 24/12.

## 12. Quyết định cũ bị chạm

Người soạn đã đọc trọn ADR-0182, 0275, 0279, 0280, 0281 và phần quyết định của 0251; đọc một phần 0077, 0079. Các ADR còn lại người soạn mới đọc dòng mục lục. Người kiểm độc lập đã đọc phần điều được nhắc của các dòng có từ bản 1 và không thấy dòng nào gán sai (trừ dòng 0081, đã sửa); các dòng thêm ở bản 2 (0246, 0273, 0177, 0181, 0089, 0120, 0225) mới được đối chiếu ở mức tên và mã. Bước đặc tả vẫn phải đọc trọn trước khi viết câu «thay».

| ADR | Điều | Việc với đơn mới |
|---|---|---|
| 0026 điều 4; 0079 điều 3 | ai cầm tiền khách thì có dòng giữ hộ nợ Tour Đảo, kể cả đại lý tự thu | thay cho phía đối tác; giữ cho nhân viên và quầy nhà cung cấp |
| 0079 điều 2 | dòng `HOA_HONG`, `GIAM_GIA_BEN_DAT` ở phiếu chốt | thôi sinh cho bên đặt; `GIA_VON` giữ |
| ADR-0025; migration 0045, 0083, 0135 | chốt bước và «Hoàn thành» đòi thu đủ bán lẻ | điều kiện tiền là số dư luồng A |
| 0182 Đ1 mục 6 | định nghĩa «Đã thu» | giữ nghĩa (tiền Tour Đảo thật nhận), đổi nguồn: đọc từ sổ |
| 0182 Đ2 mục 9 (cách b1) | sổ gộp; «Khách đã trả bạn X ₫» kèm khoản nộp | thay. Đây là phương án (b2) chủ không chọn ngày 12/11; cần lời chủ đảo lại |
| 0246 | văn phòng ghi thay khoản nộp, cũng khai kèm X; Đ4 công nhận lời khai kèm | bỏ phần khai kèm |
| 0182 Đ2 mục 12; 0170 Đ2; 0272 Đ2 | cửa mở vé | thay bằng một vế công nợ |
| 0168 Đ2; 0224 | hạn mức đo đơn mới theo bán lẻ | đo theo giá đại lý + phí |
| 0273; 0177, 0181 | «Duyệt trả sau», nợ trả sau sau chốt, nhắc và ân hạn | giữ luật; số đọc từ sổ |
| 0132 | lời khai «khách trả cho đại lý» chờ Kế toán | hết cần cho phía đối tác; giữ cho quầy nhà cung cấp |
| 0274, 0275; 0159, 0197 | ô trả trước, ô cọc thành khoản thu và dòng giữ hộ | chuyển sang phiếu luồng B |
| 0089; 0120 | đơn huỷ: cọc mặc định giữ, hoàn hai bước, chuyển cọc | phải thiết kế lại cho cọc ở tay đối tác (mục 11) |
| 0088; 0116; 0115 | thay lần thu, phân định trách nhiệm, điều chỉnh có duyệt | phải xét lại bất biến và trần theo bán lẻ (mục 11) |
| 0092 Đ2 | nộp, trả không vượt số đang nợ theo sổ | giữ, và hết cần ngoại lệ của 0280 Đ3 |
| 0279 Đ1 mục 4 đến 8 | khoản máy tự ghi | bỏ |
| 0280 Đ3; 0281 | dấu trên dòng nộp; «khoản nộp trước chờ chốt» | không cần cho đơn mới; giữ cho đơn cũ |
| 0280 Đ1 mục 9 | hai nhóm đơn còn theo luật bán lẻ | xét lại: đơn mới có còn rơi vào hai nhóm không |
| 0251 Q3.1; bản sửa 9/12 | khoản nộp trừ tiền giữ trước rồi mới tới phí; đơn «Khách lẻ» dấu 0 | phí và tiền dịch vụ cùng là nợ, không cần thứ tự; đơn «Khách lẻ» xem mục 11 điểm 1 |
| 0178; 0225; 0237 | công tắc «Khách của đối tác trả cho Công ty»; chỉ thu hộ tiền mặt; «Trả lúc check-in» | giữ; thành luật của điểm chạm ở mục 6 |
| 0080 | quyết toán tháng, khoá kỳ | giữ |
| 0081 | đối tác xem sổ: đã duyệt, chưa có trong mã | xét làm cùng màn tổng nợ ở bước 2 |

Ba mục «phương án đã loại» bị đảo: ADR-0279 và 0280 (đổi sang b2), ADR-0281 («ghi nghĩa vụ của đối tác vào sổ ngay lúc xác nhận đơn … để thành lượt riêng nếu chủ muốn»). Mỗi lượt duyệt tối đa ba quyết định chạm quyền, dữ liệu (CLAUDE.md §9), nên việc này cần ít nhất hai lượt duyệt, mỗi lượt một trang ghép.

## 13. Đối chiếu

- **Theo Oracle** (`docs/Ref/Oracle-crm-triet-ly-va-checklist.md`): luật phải luôn đúng nằm sát dữ liệu (nguyên lý 3) — hôm nay trần khoản nộp và điều kiện chốt chỉ canh ở mã vì cơ sở dữ liệu không có nghĩa vụ để so; đích đưa chúng về lại trigger. Lớp «tài khoản giao dịch, hạn mức công nợ» (mục II của tài liệu đó) gắn với quan hệ thương mại, tức đối tác; người đi tour là liên hệ, không phải bên nợ. «Một sự thật, mỗi số tiền một hàm» là tiêu chí CLAUDE.md §2 gán cho Oracle 1 và MWG T1, T2: hôm nay số nợ có hai nơi sinh (dòng sổ và công thức bên cạnh), đích còn một. Thêm, từ hiểu biết chung về phân hệ công nợ phải thu của Oracle, không nằm trong tài liệu của kho: nghĩa vụ được ghi khi giao dịch hoàn tất, tiền nhận trước đứng thành loại riêng cho tới khi áp vào đúng hoá đơn; ADR-0281 mục Đối chiếu đã nêu ý này.
- **Theo MWG** (`docs/Ref/MWG-5-tru-cot.md`): một sự thật (T2) — Sổ công nợ và Phiếu công nợ phải là một số. Kiểm soát bằng thiết kế (T3) — luật về lại cơ sở dữ liệu; đối tác không phải khai số mình không muốn khai. Chuẩn hoá trước, từng bước (T4) — cần Kế toán xác nhận cách làm ngoài đời bằng văn bản trước bước 1; đi nhiều bản, nhưng bước 1 không chia nhỏ được. Không sao chép quy mô — vì thế loại cách 3.
- **Kernel 18** (`docs/kernel-18.md`): chạm dòng 5 (đối tượng có vòng đời: phiếu luồng B), 6 (chứng từ: biên nhận), 9 (luồng, giữ, duyệt: các cửa), 10 (bản chụp: dấu theo đơn), 13 (hình chiếu tiền: loại dòng mới). Tờ khai phải sửa dòng 6 và 13 khi thi công.
- **Hiến chương:** 1.1 («ai đang giữ tiền của ai»: theo luật mới phía đối tác không giữ tiền của Tour Đảo, họ nợ Tour Đảo); 4.2 (tiền là hình chiếu của sự kiện: nghĩa vụ sinh từ sự kiện xác nhận); 4.3 (một sổ: giữ); 5.1 (bất biến hai lớp: khôi phục cho trần nộp và điều kiện chốt); 5.4 (một hàm một số: khôi phục); 5.6 (chụp tại mốc: không đổi mốc); 5.17 (sổ vàng: phải duyệt lại ca mẫu); 5.23 (tự khai và xác minh — điều này viết cho dữ liệu về con người; nếu hiểu rộng sang số tiền tự khai thì số phía đối tác khai lên biên nhận của chính họ là lời khai không ai xác minh, cần chủ chấp nhận rõ ở ADR, như ADR-0275 Đ2 đã bỏ bước Kế toán xác nhận theo lời chủ).
- **Chọn:** đổi mô hình sổ sang ghi nghĩa vụ lúc xác nhận, theo khuôn phí đưa đón đã chạy; luồng B thành phiếu riêng. Lỗi thật nó chặn: Sổ công nợ nói khác Phiếu công nợ suốt thời gian trước chốt; khoản khách trả trước bị ghi thành nợ của đối tác và cấn trừ với tiền nộp; đối tác phải khai «khách đã trả» mới nộp được tiền; sổ ghi đối tác «đang giữ» hoa hồng sau khi đã trả đủ. Chỗ lệch cần chủ biết: trong thời gian chuyển có hai cách ghi song song (lệch 5.4); ADR của bước 1 phải ghi hạn gỡ đường cũ bằng ngày.

## 14. Chuyển tiếp

- Theo khuôn mở rộng rồi thu gọn: bản đầu thêm dấu theo đơn và đường ghi mới, giữ nguyên đường cũ cho đơn dấu 0; bản cuối gỡ đường cũ khi bài đếm chỉ đọc trên bản chạy thật cho thấy không còn đơn dấu 0 đang mở.
- Migration chỉ thêm (cột dấu, loại dòng, trigger mới có điều kiện theo dấu); không sửa dòng sổ có sẵn nếu chủ chọn 3a. Trigger cũ so bán lẻ phải được thay bằng bản có điều kiện theo dấu trong cùng migration.
- Trước mỗi bản: trình chủ danh sách đơn đang mở bị ảnh hưởng, đọc từ bản chạy thật (khuôn tiêu chí 14 của ADR-0280).
- Mục `BL-DL-SO-GHI-NGHIA-VU-LUC-XAC-NHAN` của `docs/BACKLOG.md` (ý tưởng 22/12) là phần lõi của bước 1 ở đây.

## 15. Cách tính ví dụ ở mục 3

- Người soạn chạy hàm thật của kho ở lần lưu `9418fd4d`: `tinhConLai`, `phiDaNop`, `nopVuotGiu`, `soDuCap`, `sinhPhieuDaGiao`, `phanMayGhi` (`B/rules.ts`). Phần «còn giữ» mô phỏng theo khuôn `soKhaiChuaNop` cho một người giữ; không dựng cơ sở dữ liệu, không gọi route. Kết quả năm thời điểm: số dư trên sổ 0; 500.000; 1.050.000; 52.500; 0. Công nợ còn lại của phiếu 997.500; 997.500; 997.500; 0; 0. Khoản máy ghi ở bước chốt 0. Tệp tính thử nằm ngoài kho.
- Dòng khai kèm 550.000 ₫ ở thời điểm 3 theo `B/khoan-nop.ts:76` (X = phải thu bán lẻ còn lại) và `:157-158` (gửi số khác thì bị từ chối).
- Người kiểm độc lập chạy chuỗi này qua lệnh thật của ứng dụng trên đơn thử giá 1.000.000 ₫, giá đại lý 800.000 ₫, khách trả trước 500.000 ₫: sổ lần lượt 500.000, rồi 200.000 sau khi khoản nộp được xác nhận, rồi 0 sau bước chốt; gửi X = 0 bị 409. Bài có sẵn `src/khoan-nop-dai-ly.test.ts` cho cùng khuôn.

## 16. Vòng kiểm

- **Lượt soát độc lập thứ nhất (24/12, chỉ đọc, trên bản 1): «chưa đạt».** Một điểm chặn và sáu điểm cao, đã sửa ở bản 2:
  - Chặn: ví dụ mục 3 của bản 1 bỏ sót dòng khai kèm bắt buộc của form nộp tiền, nên sai hai trên bốn thời điểm (bản 1 ghi «Nộp trước 497.500 ₫» và «máy ghi 550.000 ₫ lúc chốt»; đúng là «Đang giữ 52.500 ₫» và máy ghi 0). Bảng, các điểm bất tiện, mục 13 và 15 đã viết lại.
  - Cao: tiền nhân viên cầm giảm nợ ngay, không chờ Kế toán (mục 6, 11); bước 1 của lộ trình phải đổi cùng lúc các cửa so bán lẻ, kể cả «Hoàn thành» (mục 9, 11); đơn «Khách lẻ» và phí của nó (mục 4, 10.1, 11); đơn huỷ còn cọc ở tay đối tác (mục 9, 11, 12); khoản cọc do thành viên tổ chức khai (mục 10.3, 11); biên nhận và «Việc của tôi» phải đọc cả tiền phía Tour Đảo đã thu (mục 4, 6, 11).
  - Vừa và thấp: thêm các lệnh và ADR còn thiếu (0089, 0092, 0116, 0088, 0115, 0246, 0273, 0177, 0181, mục đã loại của 0281); sửa câu về «Sổ của tôi» và ADR-0081; bỏ ngoặc kép ở câu người soạn tự diễn đạt; ghi rõ chỗ suy rộng ở mục 8; sửa số dòng lệch; thêm tệp sổ vàng; sửa cách gán K5, K6 và «Oracle 1».
  - Người kiểm xác nhận đúng: thời điểm 1 và 2 của ví dụ; ba câu của mục 10.1; mười lăm dòng bảng 10.3; cửa hạn mức trả sau; ca SV-PD-41 (`golden/phi-dua-don.json`); các số đếm; lời chủ 12/11, 17/12, 22/12; «Thu hộ đối tác» không có trong mã.
  - Người kiểm chưa kiểm: `npm test` trọn bộ, màn thật, dữ liệu thật, từng mục R của 10.4, con số 40 điểm.
- **Lượt soát độc lập thứ hai (24/12, chỉ đọc, trên bản 2): «đạt có điều kiện».** Không còn điểm chặn hay điểm cao. Mọi phát hiện lượt một được xác nhận đã sửa đúng; năm thời điểm của ví dụ mục 3 đúng, thời điểm 3 và 4 đã chạy qua lệnh thật trên đơn thử (mục 15). Bốn điểm vừa và ba điểm thấp, đã sửa ở bản 3:
  - khoản khai kèm khi văn phòng ghi thay là lời khai chờ, không sinh dòng giữ hộ ngay (mục 3, 10.3);
  - `0083`, `0135` ở bảng mục 12 là số migration, không phải số ADR;
  - câu «đơn Khách lẻ chỉ có luồng A» ngầm giả định mức hoa hồng của «Khách lẻ» bằng 0 (mục 4, 8, 11);
  - phương án đệm và chỗ có thể lệch Hiến chương 5.23 phải nói ở nửa cho chủ (mục 5, 9);
  - thấp: không gán lý do «b2 quá rộng» cho chủ; nói đúng mức người kiểm đã đọc các ADR; dẫn thêm đoạn bổ sung 10/12 của ADR-0251.
  - Người kiểm chưa chạy được ca văn phòng ghi thay (bài tạm bị 403); điểm đó dựa trên đọc mã `B/khoan-nop.ts:126-131`, người soạn đã đọc lại cùng đoạn.
- **Bản 3 không được soát lại lần ba.**
- **Bộ kiểm máy của kho** (`npm test`, chạy trên bản làm việc riêng có tệp này): xanh, thoát 0 ở cả hai bước. Bước một: 12.606 bài, 12.602 đạt, 0 đỏ, 4 bài để ngỏ (todo). Bước hai (bài đo giờ của hook, chạy một mình): 1 trên 1 đạt. Lượt chạy đầu đỏ hơn 50 tệp vì máy đám mây chưa cài gói `esbuild`, `wrangler`; cài xong (`npm ci`) chạy lại thì xanh. Bản nghiên cứu chỉ thêm một tệp tài liệu nên kết quả này chỉ cho biết tệp mới không làm đỏ bài nào.
