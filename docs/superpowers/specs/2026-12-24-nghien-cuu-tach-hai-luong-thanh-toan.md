# Nghiên cứu: tách hai luồng tiền của đơn đối tác — luồng A (Tour Đảo ↔ đối tác) và luồng B (đối tác ↔ khách lẻ)

- **Ngày:** 2026-12-24. **Trạng thái:** bản nghiên cứu để chủ dự án chọn hướng, **bản 5** (bản 4 viết lại sau lượt kiểm thứ ba do chủ yêu cầu; bản 5 sửa thêm theo lượt soát lại bản 4; khuyến nghị đã đổi so với bản 3, xem mục 16; sau đó bổ sung theo lượt thẩm định bán hàng và trải nghiệm người dùng, xem mục 17). **Chưa phải đặc tả, chưa phải quyết định.** Chưa sửa dòng mã hay dòng dữ liệu nào. AI soạn, không tự duyệt (Hiến pháp N3).
- **Hướng chủ đã chọn (24/12/2026):** chủ dự án bấm nút trả lời «Theo khuyến nghị» cho câu «Ba câu ở mục 7 của bản 5: bạn chọn theo khuyến nghị, hay trả lời từng câu?» (lựa chọn kia là «Sửa từng câu»). Người chép hiểu là: câu 1 **có**; câu 2 **Cách Chốt**; câu 3 **(2) không đòi lúc này, soạn (3) nếu muốn có tiền từ đơn huỷ**. Đây là chọn hướng trên một bản nghiên cứu, **chưa phải lời duyệt ADR**: mỗi phần của lộ trình vẫn cần đặc tả và, ở phần đổi luật đã duyệt (phần 2, 3, 4), một ADR do chủ duyệt. Chủ nói khác thì sửa dòng này.
- **Nguồn (chủ dự án, 24/12/2026, nguyên văn):** «Bây giờ hệ thống cần tách bạch 2 luồng thanh toán và theo dõi khác nhau , luồng A giữa công ty tour đảo với đối tác, luồng B là giữa đối tác với khách lẻ. Hiện tại đang dùng chính mức hoa hồng của đại lý làm cầu nối giữa 2 luồng A và B này, điều đó gây nên những bất tiện nhất định trong việc theo dõi công nợ và hiển thị . Hãy nghiên cứu việc tách bạch 2 luồng A và B với 2 Booking engine riêng biệt và không cấn trừ khoản thu trước của đối tác vào công nợ».
- **Lời chủ tối 24/12/2026 (gõ trong khung trò chuyện, nguyên văn):** «thực hiện tiếp các công việc khác ở những phien song song cho tới khi hoàn thành, mục tiêu cao n hất chỉ có 1.  tách luồng tính toán công nợ của công ty Tour đảo với đôi tác, và của đối tác với khách hàng, trong đó không theo dõi công nợ của đối tác với khách hàng (mà chỉ hỗ trợ lập phiếu thu mà thôi)». Người chép hiểu là: thôi «tạm dừng», soạn tiếp ngay các phần đổi luật tiền (2a, 3, 4); phần «hai cửa lập riêng» (5) và đơn «Khách lẻ» (2b) không thuộc mục tiêu cao nhất này, để sau. Đây là lời giao việc và lời nhắc lại hướng, **chưa phải lời duyệt** cho từng đề xuất quyết định; các đề xuất nằm ở `docs/superpowers/specs/2026-12-24-tach-hai-luong-de-xuat/`.
- **Chủ duyệt ba đề xuất A, B, C ngày 25/12/2026:** «ok theo khuyến nghị». Nguyên văn câu hỏi, phạm vi và ba điều chủ chưa nói rõ: dòng «Lời duyệt» ở đầu `docs/superpowers/specs/2026-12-24-tach-hai-luong-de-xuat/TRANG-GHEP.md`.
- **Mã được đọc:** bản chính `9418fd4d` (sau bản 3.117). Chỉ đọc mã và tài liệu. **Chưa nhìn màn chạy thật; phiên này không đọc được dữ liệu của bản chạy thật.**
- **Nếu làm:** việc lớn (tiền, dữ liệu). Mỗi bước cần đặc tả ngắn, quyết định (ADR) do chủ duyệt, người kiểm độc lập sau thi công.
- **Hai nửa:** mục 1 đến 9 viết cho chủ dự án, lời thường. Mục 10 trở đi cho người thi công, có tên tệp và số dòng.

---

## 1. Kết luận, và ba điều cần bạn quyết

**Tách được.** Việc gồm hai phần. Phần thứ nhất làm được trước, sau khi bạn trả lời câu 1 và câu 3, và không phải đổi cách ghi sổ từ gốc:

1. **Đưa tiền của luồng B ra khỏi sổ của Công ty.** Tiền khách lẻ trả cho đối tác thôi được ghi là «đối tác đang giữ hộ Tour Đảo», thôi được trừ qua lại với tiền đối tác nộp. Nó chỉ còn nằm trên biên nhận gửi khách.
2. **Bỏ hoa hồng khỏi sổ.** Sổ ghi thẳng «đối tác nợ Tour Đảo theo giá đại lý». Hoa hồng chỉ còn là cách tính ra giá đại lý lúc đặt.

**Ba điều cần bạn quyết** (chi tiết và ví dụ ở mục 7):

1. Tiền khách lẻ trả cho đối tác ra hẳn khỏi sổ của Công ty, Kế toán thôi xác nhận khoản này: **có hay không?**
2. Sổ ghi «đối tác nợ» **vào lúc nào**: giữ ở bước chốt như hôm nay (tôi khuyến nghị), hay dời về lúc xác nhận đơn?
3. Đơn huỷ mà khách đã đưa cọc cho đối tác: Tour Đảo **có đòi khoản cọc đó** như luật ngày 2/10 không?

Việc làm «hai Booking engine» theo hình nào (mục 5) quyết sau cũng được, vì nó chỉ cần ở các bước cuối.

**Điều bạn nên biết về chính bản này:** ở bản trước tôi đề nghị dời luôn thời điểm ghi nợ về lúc xác nhận đơn và coi đó là hướng duy nhất. Lượt kiểm thứ ba chỉ ra đó là một quyết định lớn bị giấu trong đề nghị, có hệ quả tới bảng khoá sổ tháng, và có một cách nhỏ hơn. Bản này trình cả hai cách và đổi khuyến nghị sang cách nhỏ hơn. Cách nhỏ hơn cũng có cái giá riêng, nêu thẳng ở mục 4.

## 2. Tôi hiểu yêu cầu thế nào

- **Luồng A:** tiền giữa Công ty Tour Đảo và đối tác. Đối tác trả Tour Đảo theo giá đại lý, cộng phí đưa đón. Đây là công nợ mà Nền tảng phải theo dõi.
- **Luồng B:** tiền giữa đối tác và khách lẻ của họ. Khách trả đối tác theo giá bán lẻ. Nền tảng chỉ giúp đối tác lập biên nhận cho khách.
- **«Khoản thu trước của đối tác»** đọc được theo hai nghĩa:
  - (a) tiền đối tác đã thu trước của khách lẻ (ô «Khách thanh toán trước», ô «Khách đặt cọc cho đối tác», khoản «Tôi thu» do đối tác ghi);
  - (b) tiền Tour Đảo đã thu trước của đối tác, tức tiền đối tác chuyển cho Tour Đảo khi đơn chưa tới bước chốt.

  Tôi nghiêng về (a), vì ngày 25/9 bạn dùng gần đúng chữ này: hoa hồng «trừ số đã thu trước của khách là số thực nhận». Cách tôi khuyến nghị ở mục 4 đưa khoản (a) ra khỏi sổ và để khoản (b) đứng riêng trên Sổ công nợ. Riêng Phiếu công nợ thì vẫn lấy số nợ trừ số đã nộp để ra số còn phải trả.
- **«2 Booking engine»:** hai cửa lập riêng. Cửa thứ nhất để đối tác đặt dịch vụ với Tour Đảo, theo giá đại lý. Cửa thứ hai để đối tác bán cho khách của mình, theo giá bán lẻ, ra biên nhận. Hôm nay cả hai nằm chung một màn lập đơn và một đơn.

## 3. Hôm nay đang chạy thế nào, và vì sao bất tiện

Ví dụ lấy đúng đơn bạn đã bấm thử ngày 17/12: giá bán lẻ 1.050.000 ₫, đối tác trả Tour Đảo 997.500 ₫ (hoa hồng 52.500 ₫), khách trả trước cho đối tác 500.000 ₫.

| Lúc | Sổ công nợ hôm nay ghi về đối tác | Đối tác thật sự còn nợ Tour Đảo (Phiếu công nợ) |
|---|---|---|
| 1. Đơn vừa được xác nhận | chưa ghi gì | 997.500 ₫ |
| 2. Khách trả trước cho đối tác 500.000 ₫ | «Đang giữ 500.000 ₫» | 997.500 ₫ |
| 3. Đối tác tự bấm «Đã chuyển tiền» 997.500 ₫. Form bắt khai kèm «Khách đã trả bạn 550.000 ₫» (là 1.050.000 trừ 500.000 khách đã trả) | «Đang giữ 1.050.000 ₫» | 997.500 ₫, có khoản chờ Kế toán |
| 4. Kế toán xác nhận khoản nộp | «Đang giữ 52.500 ₫» | 0 ₫ |
| 5. Từ ngày đi, bấm «Xác nhận đối tác đã trả đủ» | ghi dòng hoa hồng 52.500 ₫, sổ về 0 | 0 ₫ |

Cả năm thời điểm đã được người kiểm độc lập dựng lại bằng lệnh thật trên một đơn thử cùng số, và ra đúng các số trên (mục 15). Chưa ai nhìn màn chạy thật.

Điều bất tiện nhìn thấy trong bảng:

1. **Sổ công nợ và Phiếu công nợ nói hai số khác nhau cho cùng một đơn** ở cả bốn thời điểm trước bước chốt của ví dụ này.
2. **Khoản khách trả trước nằm trong sổ nợ của đối tác và bị trừ qua lại với tiền đối tác nộp** (dòng 2 đến 4): 997.500 ₫ nộp vào được trừ với 1.050.000 ₫ «đang giữ».
3. **Muốn trả tiền cho Tour Đảo, đối tác phải khai một số của luồng B.** Dòng «Khách đã trả bạn 550.000 ₫» là số Nền tảng không biết có thật hay không, và đối tác không sửa được. Nếu Kế toán từ chối khoản nộp, lời khai này vẫn ở lại sổ.
4. **Đối tác đã trả đủ mà sổ vẫn ghi họ «đang giữ» 52.500 ₫**, trong ví dụ này đúng bằng hoa hồng, cho tới khi có người bấm bước chốt. Bước này chỉ bấm được từ ngày đi. Đây là chỗ hoa hồng làm cầu nối theo đúng nghĩa đen.
5. **Không có nơi nào cho biết tổng một đối tác đang nợ Tour Đảo trên mọi đơn.** Sổ công nợ không hiện đối tác chưa có dòng sổ; màn hạn mức chỉ cộng đơn trả sau.
6. **Hai cửa vẫn đòi theo giá bán lẻ.** Cửa mở vé của đơn thanh toán ngay đòi sổ ghi khách đã trả đủ giá bán lẻ. Cửa hạn mức trả sau đo đơn mới theo giá bán lẻ, trong khi nợ đang có đo theo giá đại lý. Ví dụ: lúc xét, đơn này chiếm 1.050.000 ₫ hạn mức; khi đã thành nợ thì chỉ tính 997.500 ₫.
7. **Mỗi lần sửa lại thêm một ngoại lệ.** Ba quyết định gần nhất (0279, 0280, 0281) đã phải thêm ba ngoại lệ có tên của luật cũ, một dấu riêng trên dòng nộp, khái niệm «khoản nộp trước chờ chốt», và ba chỗ luật chỉ canh được ở mã chứ không canh được ở cơ sở dữ liệu.

Lượt rà ngày 22/12 đã gọi tên nguyên nhân: «một đơn của đối tác đang có hai bộ số chạy song song». Bản nghiên cứu này là bước tiếp theo của lượt rà đó.

## 4. Hai cách tách sổ

Cả hai cách đều đưa tiền khách trả đối tác ra khỏi sổ, bỏ dòng khai kèm «Khách đã trả bạn», và bỏ dòng hoa hồng. Chúng khác nhau ở một điểm: **sổ ghi «đối tác nợ Tour Đảo» vào lúc nào.**

- **Cách Chốt: ghi nợ khi chốt (khuyến nghị).** Như hôm nay, nợ chỉ lên sổ ở bước «Đối tác đã trả đủ». Bước này chỉ bấm được từ ngày đi và khi đối tác đã hết nợ, nên dòng nợ vừa ghi là được trừ hết ngay. Tiền đối tác chuyển trước đó đứng riêng dưới tên «Đối tác nộp trước» (tên này đã có từ bản 3.116). Hệ quả: **Sổ công nợ không lúc nào ghi đối tác đang nợ**; số còn nợ xem ở Phiếu công nợ và ở màn tổng nợ mới.
- **Cách Xác nhận: ghi nợ ngay khi đơn được xác nhận.** Đơn vừa xác nhận là sổ ghi đối tác nợ; tiền đối tác chuyển tới đâu trừ nợ tới đó. Sổ công nợ lúc nào cũng cho biết đối tác còn nợ bao nhiêu.

Cùng ví dụ ở mục 3:

| Lúc | Sổ theo Cách Chốt | Sổ theo Cách Xác nhận | Phiếu công nợ (cả hai cách) |
|---|---|---|---|
| 1. Đơn vừa được xác nhận | chưa ghi gì | Đối tác nợ 997.500 ₫ | còn 997.500 ₫ |
| 2. Khách trả trước cho đối tác 500.000 ₫ | chưa ghi gì | Đối tác nợ 997.500 ₫ | còn 997.500 ₫ |
| 3. Đối tác bấm «Đã chuyển tiền» 997.500 ₫ | chưa ghi gì, có khoản chờ Kế toán | Đối tác nợ 997.500 ₫, có khoản chờ | còn 997.500 ₫ |
| 4. Kế toán xác nhận | «Nộp trước 997.500 ₫» | Hết nợ | còn 0 ₫ |
| 5. Bước chốt, từ ngày đi | ghi nợ 997.500 ₫, trừ với khoản nộp trước, về 0 | không ghi thêm gì | còn 0 ₫ |

500.000 ₫ khách đưa đối tác không xuất hiện ở cột nào: nó chỉ nằm trên biên nhận của khách.

Với đơn trả sau mà đối tác chưa trả, kể cả khi tour đã đi: theo Cách Chốt sổ vẫn chưa ghi gì (bước chốt chưa bấm được), số nợ 997.500 ₫ chỉ hiện ở Phiếu công nợ và màn tổng nợ; theo Cách Xác nhận sổ ghi «Đối tác nợ 997.500 ₫» từ lúc xác nhận.

| | Cách Chốt | Cách Xác nhận |
|---|---|---|
| Được | Nhỏ hơn nhiều; dùng lại phần «nộp trước» vừa phát hành. Bảng khoá sổ tháng không ghi nợ của tour chưa đi. Giữ thời điểm ghi sổ theo lời bạn 1/10 («đơn "Đã giao" thì sổ ghi ngay ai nợ ai»). Trên Sổ công nợ, tiền đối tác nộp trước đứng riêng, không trừ qua lại với khoản nào. Chia được thành các phần nhỏ, phát hành riêng. | Sổ công nợ và Phiếu công nợ là một số ở mọi lúc. Luật «không nộp quá số nợ» canh được ngay ở cơ sở dữ liệu. Bỏ được khái niệm «nộp trước» và nhiều ngoại lệ. |
| Mất | Sổ công nợ và bảng khoá sổ tháng không lúc nào ghi đối tác đang nợ, kể cả đơn trả sau đã đi mà chưa trả; việc theo dõi nợ nằm ở Phiếu công nợ và màn tổng nợ mới (phần 1 ở mục 9). Bảng khoá sổ tháng sẽ ghi tiền nộp trước của tour chưa đi thành số âm (trong ví dụ là −997.500 ₫, hôm nay là +52.500 ₫), phải thêm nhãn «Nộp trước» để không đọc nhầm là Công ty nợ. Luật «không nộp quá số nợ» vẫn chỉ canh ở mã. Nộp dư trước bước chốt (ví dụ bớt khách sau khi đã nộp) chưa có nút trả lại. | Bảng khoá sổ tháng đổi nghĩa: đơn xác nhận 28/12, đi 5/1 sẽ làm bảng tháng 12 ghi đối tác nợ 997.500 ₫ cho một tour chưa đi. Đi ngược lời bạn 1/10 và hai quyết định đã duyệt nói «nợ không phải một loại dòng sổ mới». Theo nghĩa (b), tiền nộp trước bị trừ thẳng vào nợ. Phải làm một lần lớn. |

Cách Xác nhận không mất đi: nếu sau này bạn muốn chính Sổ công nợ cho biết ai đang nợ bao nhiêu, làm tiếp từ Cách Chốt được. Còn một hướng thứ ba tôi chưa xét kỹ: ghi nợ vào ngày đi, không chờ đối tác trả đủ; khi đó sổ sẽ hiện nợ của đơn trả sau đã đi mà chưa trả. Hướng này lớn, vì phải tách hai việc đang gắn trong một bước chốt.

**Hoa hồng.** Ở cả hai cách, bảng mức hoa hồng theo cấp vẫn là nơi Công ty đặt giá cho đối tác: giá công bố trừ mức đó ra giá đại lý.

**Đơn đứng tên loại đối tác «Khách lẻ»** (người mua trực tiếp của Tour Đảo). Người đứng tên chính là khách và họ trả thẳng cho Tour Đảo, nên đơn này chỉ có luồng A. Còn ba chỗ phải thiết kế riêng, nêu ở mục 11: ô «Khách thanh toán trước» trên đơn loại này ghi vào đâu; mức hoa hồng của cấp gán cho «Khách lẻ» nếu khác 0 thì khách trả theo giá nào; và cửa mở vé.

## 5. «Hai Booking engine»: ba hình

Phần sổ ở mục 4 không phụ thuộc mục này. Ba hình khác nhau ở màn hình và ở nơi lưu phần luồng B. **Chưa cần quyết ngay**; tới phần 5 của lộ trình mới cần.

| Hình | Làm gì | Được | Mất |
|---|---|---|---|
| **1. Một đơn, vài ô riêng cho khách** | Giữ một màn lập đơn. Phần luồng B chỉ là vài ô (giảm giá cho khách, khách đã trả trước) dùng để in biên nhận. | Ít đổi thói quen, ít việc nhất. | Hai luồng vẫn nhập chung một màn. Chưa đúng ý «hai cửa riêng». |
| **2. Một đơn đặt và một phiếu bán cho khách** (khuyến nghị) | Cửa thứ nhất: đối tác, hoặc văn phòng lập giùm, đặt dịch vụ với Tour Đảo; thấy giá đại lý, phí và số phải trả Tour Đảo. Cửa thứ hai: từ đơn đó, đối tác mở phiếu bán cho khách để ghi giảm giá, khách đã trả trước, rồi tạo biên nhận. | Tách thật ở cả màn, dữ liệu và sổ. Cửa thứ hai không bắt buộc, không làm chậm việc gửi đơn. Hợp việc bạn đã cho bỏ ô cọc khỏi màn tạo đơn của đối tác (quyết định 0225). | Đối tác qua hai bước khi cần biên nhận. Nhiều việc hơn hình 1. Chưa có số liệu bao nhiêu đơn cần biên nhận. |
| **3. Hai ứng dụng riêng** | Cửa bán cho khách thành một sản phẩm riêng: trang bán tour mang tên đối tác, khách tự đặt, tự trả. | Đối tác có công cụ bán hàng thật. | Lớn hơn nhiều. Vượt nhu cầu hôm nay. Làm sau được, trên nền hình 2. |

**Biến thể do lượt thẩm định 24/12 đề nghị, «hình 2 gọn»:** tách thật ở sổ và ở chứng từ như hình 2, nhưng trên màn hình phần bán cho khách là một thẻ tuỳ chọn ngay trên trang đơn sau khi gửi đơn, không phải một lối vào riêng. Lý do: lễ tân biết giá bán và số khách đã trả ngay lúc khách đứng ở quầy; tách thành cửa mở sau thì dễ quên, và khi quên thì biên nhận in «Phải thu» bằng cả giá. Bạn đã viết «2 Booking engine riêng biệt»; riêng tới mức màn hình, hay chỉ tới mức sổ và chứng từ, là điều bạn quyết khi tới phần 5. Trước đó nên đếm trên bản chạy thật: bao nhiêu đối tác tự lập đơn, bao nhiêu đơn có giảm giá hoặc có khách trả trước.

## 6. Chỗ hai luồng còn chạm nhau

Sổ luồng A không đọc số khách trả cho đối tác. Nhưng hai luồng vẫn dùng chung vài thứ, cần nói rõ để không ai tưởng chúng rời hẳn nhau:

1. **Phía Tour Đảo thu tiền của khách trên đơn của đối tác.** Có hai ca: hướng dẫn viên hoặc nhân viên thu tiền mặt (kể cả đơn «Trả lúc check-in»), và khách trả tại quầy nhà cung cấp. Đề nghị giữ đúng luật đang có: tiền mặt nhân viên cầm tính là đối tác đã trả Tour Đảo ngay; tiền tại quầy tính khi Kế toán xác nhận. Thu nhiều hơn số đối tác nợ thì Tour Đảo nợ lại đối tác phần dư. Ca mẫu bạn đã duyệt giữ nguyên kết quả: dịch vụ 1.000.000 ₫, hoa hồng 100.000 ₫, phí đưa đón 50.000 ₫, khách trả hướng dẫn viên 1.000.000 ₫ thì Tour Đảo nợ lại đối tác 50.000 ₫.
2. **Trả lại phần Tour Đảo nợ đối tác.** Hôm nay chưa màn nào có nút «công ty trả»; muốn trả phải đi yêu cầu điều chỉnh có người thứ hai duyệt, và chưa có cách bù sang đơn khác. Việc này phải làm, vì sau khi tách, «Tour Đảo nợ lại đối tác» sẽ gặp thường hơn (thu hộ dư, bớt khách sau khi đã nộp, huỷ đơn). Riêng tiền nộp dư trước bước chốt, luật hiện nay còn chặn lệnh trả lại; phải xét lại luật đó.
3. **Số hướng dẫn viên cần thu của khách lúc check-in.** Đề nghị thành một ô của đơn luồng A («nhờ Tour Đảo thu hộ … ₫»), do đối tác điền, để luồng A không phải đọc ngược phiếu của luồng B.
4. **Biên nhận của khách** in cả phần phía Tour Đảo đã thu, để khách thấy đủ số mình đã trả.
5. **Dùng chung từ gốc:** giá công bố (là gốc để tính giá đại lý), số khách, và luật «giảm giá cho khách không quá phần chênh giữa giá công bố và giá đại lý».
6. **Đơn huỷ còn cọc ở tay đối tác:** câu 3 ở mục 7.

## 7. Ba điều cần bạn quyết

**Câu 1. Tiền khách lẻ trả cho đối tác ra hẳn khỏi sổ của Công ty?**
- Có (khuyến nghị): khoản 500.000 ₫ trong ví dụ chỉ in trên biên nhận. Sổ không ghi đối tác «đang giữ», Kế toán thôi bấm «bên kia đã nhận» cho loại tiền này, không ai nhắc nợ khách. Hệ quả: số trên biên nhận là số phía đối tác tự khai, không ai xác minh. Bạn đã chấp nhận điều này cho riêng ô «Khách thanh toán trước» ngày 17/12; ở đây nó áp cho mọi khoản khách trả đối tác.
- Không: giữ như hôm nay; khi đó chỉ sửa được hiển thị, không bỏ được việc trừ qua lại.
- Nếu «khoản thu trước của đối tác» bạn muốn nói là tiền đối tác chuyển trước cho Tour Đảo (nghĩa b), xin nói rõ; khi đó Cách Chốt ở câu 2 là cách giữ khoản đó đứng riêng.

**Câu 2. Sổ ghi «đối tác nợ» vào lúc nào?** Cách Chốt (giữ ở bước chốt, khuyến nghị) hay Cách Xác nhận (ngay lúc xác nhận). Bảng so sánh ở mục 4. Điều cần cân nhắc nhất: theo Cách Chốt, Sổ công nợ không lúc nào ghi đối tác đang nợ; bạn và Kế toán theo dõi nợ ở Phiếu công nợ và màn tổng nợ. Nếu bạn muốn chính Sổ công nợ cho biết ai đang nợ bao nhiêu thì đó là Cách Xác nhận, làm lớn hơn nhiều.

**Câu 3. Đơn huỷ mà khách đã đưa cọc cho đối tác, Tour Đảo có đòi khoản cọc đó không?** Ví dụ: khách đã đưa đối tác 500.000 ₫, rồi khách huỷ.
- (1) Giữ luật ngày 2/10 (quyết định 0089): cọc là tiền của Công ty, đối tác nợ Tour Đảo 500.000 ₫, mặc định trừ vào kỳ đối soát. Lời bạn khi đó: «Thông thường là trừ vào đối soát, dù cách nào thì bản chất là không đổi». Vẫn làm được khi câu 1 là «có»: lúc huỷ, sổ ghi một lần khoản 500.000 ₫ theo số phía đối tác đã khai trên biên nhận. Điểm yếu: số đó do đối tác tự khai, khai ít thì nợ ít.
- (2) Không đòi: tiền khách đưa đối tác là việc giữa họ. Tour Đảo không thu được gì từ khoản cọc đó; đối tác giữ hoặc tự trả lại khách. Tour Đảo chỉ xét phần đối tác đã chuyển cho mình: nếu đối tác đã chuyển 300.000 ₫ thì theo luật hôm nay sổ ghi Tour Đảo nợ lại 300.000 ₫; giữ lại hay trả lại là câu để sau ở mục 8.
- (3) Thu phí huỷ theo một chính sách riêng (ví dụ theo số ngày trước ngày đi), không phụ thuộc khách đã đưa đối tác bao nhiêu. Phải soạn chính sách đó.

Khuyến nghị: (2) lúc này, và soạn (3) nếu bạn muốn có tiền từ đơn huỷ. Lý do: sau khi tách, Tour Đảo không còn cách biết chắc khách đã đưa đối tác bao nhiêu, nên (1) chỉ đòi được theo số đối tác tự khai. Cái giá của (2): Tour Đảo bỏ một khoản mà theo luật 2/10 đang có quyền đòi.

**Chủ trả lời 24/12/2026:** «Theo khuyến nghị» cho cả ba câu (xem dòng «Hướng chủ đã chọn» ở đầu tệp). Đặc tả phần 1: `docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md`.

## 8. Điều tôi đề nghị, và điều để sau

**Đề nghị (bạn bác được):**
1. Phía Tour Đảo thu tiền của khách trên đơn đối tác thì ghi như điểm 1 mục 6, giữ nguyên kết quả đang có.
2. Giá bán cho khách trên biên nhận giữ như hôm nay. Cho đối tác tự đặt giá bán là một quyết định kinh doanh riêng.
3. Giữ bảng mức hoa hồng làm nguồn tính giá đại lý. Chưa lập bảng giá đại lý riêng.
4. Sửa luật tiền trước, làm hai cửa lập sau.
5. Tên hai cửa, tên phiếu luồng B, tên nhóm mới trên Sổ công nợ, và việc giữ chữ «hoa hồng» hay đổi tên trên màn của đối tác: tới bước đặc tả tôi đưa hai ba tên cho bạn chọn.

**Để sau, sẽ hỏi ở đặc tả của từng phần:**
- Hình của «hai Booking engine» (mục 5).
- Đơn đang mở lúc đổi luật. Cần biết trước: các đơn trên bản chạy thật đã là đơn thật chưa, và có bao nhiêu đơn đang mở. Phiên này không đọc được bản chạy thật.
- Đơn huỷ sau khi đối tác đã chuyển tiền: giữ lại hay trả lại. Hôm nay sổ ghi Tour Đảo nợ lại đúng số đã nộp.
- Hoàn tiền, bồi thường sau bước chốt làm đổi số nợ của đối tác thế nào.
- Hai điều kiện đang chặn bước chốt mà thuộc luồng B: khách trả dư, và cọc của đơn trả sau còn ở tay đối tác (lời bạn 12/11).
- Đơn «Khách lẻ»: ba chỗ nêu ở cuối mục 4.
- Việc đổi từ «đối tác hưởng hoa hồng» sang «đối tác mua theo giá đại lý rồi bán lại» có ý nghĩa gì về chứng từ, thuế: nên hỏi Kế toán **trước phần 3**, vì nó quyết định chữ trên màn và trên chứng từ. Nền tảng hôm nay không làm sổ thuế.
- Lượt thẩm định 24/12 nêu thêm các điều chỉ bạn quyết được:
  - Tour Đảo thu hộ dư thì trả lại đối tác bằng cách nào: chuyển khoản từng đơn, bù vào đơn sau, hay đối soát theo kỳ (lời bạn 2/10: «thông thường là trừ vào đối soát»).
  - Ai xác nhận tiền chuyển khoản ngoài giờ hành chính, khi cửa mở vé của đơn «Khách lẻ» phải chờ Kế toán (phần 2b).
  - Biên nhận gửi khách đang mang thương hiệu và đường dây nóng của Tour Đảo; khi số trên đó do đối tác tự khai thì biên nhận đứng tên ai, có thêm dòng «số do đối tác ghi nhận» không.
  - Đối tác có được tự sửa giảm giá và số khách đã trả sau khi đơn xác nhận không; ô «nhờ Tour Đảo thu hộ» sửa được tới lúc nào.
  - Đơn thanh toán ngay chưa trả thì lúc nào tính là quá hạn.
  - Có cho một lần chuyển tiền trả nhiều đơn không.

## 9. Lộ trình, rủi ro, điều chưa kiểm

**Lộ trình theo Cách Chốt, chia thành các phần nhỏ, mỗi phần một bản phát hành và một lượt duyệt riêng.** Thứ tự dưới đây là suy từ đọc mã, chưa thử.
1. **Màn tổng số mỗi đối tác đang nợ Tour Đảo**, lấy đúng ba số của Phiếu công nợ từng đơn. Chỉ thêm hiển thị, không đổi luật nào. Giải điều bất tiện số 5. Đặc tả: `docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md`.
   - **1b (thẩm định đề nghị thêm):** màn để chính đối tác xem tổng mình còn phải trả Tour Đảo, làm ngay sau phần 1. Đây là lợi ích sớm nhất cho số đông đối tác. Chạm quyền, cần đặc tả riêng.
2. **Cửa mở vé và hạn mức trả sau chỉ xét số nợ với Tour Đảo.** Phải đi trước phần 3, nếu không đơn đối tác đã trả đủ sẽ không mở được vé. Giải điều số 6. Thẩm định đề nghị tách làm hai: **2a** là đơn của đối tác (cửa vé và hạn mức chỉ xét số nợ; hạn mức được nới vì đo theo giá đại lý); **2b** là cửa vé của đơn «Khách lẻ» do nhân viên lập bị siết (phải chờ Kế toán xác nhận tiền chuyển khoản), một quyết định vận hành riêng vì dễ gây vướng vào buổi tối và cuối tuần.
3. **Bỏ dòng khai kèm «Khách đã trả bạn» khi nộp tiền; tiền khách trả đối tác thôi vào sổ.** Cần câu 1 và câu 3. Giải điều số 2, 3, 4. Sau phần này sổ ghi «Nộp trước» bằng số đối tác đã chuyển (đơn có phí đưa đón thì trừ phần phí), và bảng khoá sổ tháng phải có nhãn «Nộp trước». Ba việc phải định ở đặc tả của phần này; nếu không định được thì gộp phần 3 với phần 4:
   - số khách đã trả đối tác lưu ở đâu để in biên nhận, và hướng dẫn viên xem số cần thu ở đâu (ô «nhờ Tour Đảo thu hộ» ở mục 6), để không thu trùng. Thẩm định coi đây là điều kiện cứng: ô thu hộ và con số trên màn của hướng dẫn viên **phải đổi cùng bản với phần 3**, không làm sau;
   - một nhóm nhỏ đơn còn theo luật bán lẻ cũ (ví dụ người của một tổ chức đối tác lập đơn) hôm nay chỉ nộp được tiền khi sổ ghi họ đang giữ tiền khách; phải xử nhóm này trước;
   - cho tới phần 4, mỗi lần bấm bước chốt máy vẫn tự ghi một khoản «khách đã trả đối tác» bằng cả giá bán lẻ, kèm dòng hoa hồng. Tức là sau phần 3, tiền khách trả đối tác mới chỉ ra khỏi sổ ở quãng trước bước chốt.
4. **Bước chốt ghi thẳng dòng «đối tác nợ theo giá đại lý»**, cùng dòng «Tour Đảo đã thu hộ» nếu có, thay cho cặp «khách đã trả (máy ghi)» và «hoa hồng» hôm nay. Bước «Hoàn thành» bỏ điều kiện thu đủ giá bán lẻ. Cùng phần này: nút trả lại phần Tour Đảo nợ đối tác; cách xử các lệnh sửa sau bước chốt (hoàn tiền, bồi thường, sửa khoản thu, sửa mức hoa hồng); và đơn «Khách lẻ». Sau phần này hoa hồng không còn trên sổ.
5. **Phiếu bán cho khách và hai cửa lập riêng** (theo hình bạn chọn ở mục 5).
6. **Nếu bạn chọn Cách Xác nhận:** dời thời điểm ghi nợ về lúc xác nhận, làm sau cùng, như một quyết định riêng.

**Rủi ro bạn cần biết:**
- Phần 3 và 4 thay một phần lựa chọn của bạn ngày 12/11 (khi đó có hai cách ghi sổ, bạn chọn cách đang chạy hôm nay; cách ghi thẳng theo công nợ không được chọn). Cần quyết định mới ghi rõ câu nào bị thay.
- Số trên biên nhận của khách là số phía đối tác tự khai, không ai xác minh (câu 1). Hiến chương có điều «giá trị tự khai không lên chứng từ khi chưa có người khác xác minh»; theo chữ thì biên nhận luồng B thuộc diện này, nên cần bạn chấp nhận rõ khi duyệt.
- Việc chạm vào sổ tiền. Các ca mẫu về tiền phải được bạn hoặc Kế toán xác nhận lại từng đồng trước khi mã được nhận.
- Hai việc an toàn còn để mở mà việc này xây lên trên: chưa diễn tập khôi phục dữ liệu đủ, và phần còn lại của việc «bút toán điều chỉnh phải có người thứ hai duyệt». Mỗi lượt duyệt cần thêm một câu cho phép, như các lần trước.
- Đơn xác nhận trước và sau mỗi phần có thể chạy hai luật khác nhau trong một thời gian. Theo Cách Chốt việc này nhẹ: phần 3 chỉ là thôi ghi thêm, đơn cũ vẫn tính đúng. Theo Cách Xác nhận thì nặng: một đối tác có cả hai loại đơn thì các màn cộng theo đối tác phải được thiết kế để không cộng lẫn hai nghĩa.

**Chưa kiểm:**
- Chưa nhìn màn chạy thật, chưa bấm thử trên bản chạy thật.
- Chưa có số liệu thật: số đơn đang mở, số đơn có tiền phía Tour Đảo thu hộ, mức hoa hồng của cấp gán cho «Khách lẻ».
- Chưa hỏi Kế toán về cách làm ngoài đời: đối tác thường chuyển tiền lúc nào, khách hay trả cho ai.
- Hai cách ở mục 4 và lộ trình ở trên mới là phác thảo đi tay; chưa có mã nên chưa thử được.
- Kết quả các lượt kiểm: mục 16.

---

## 10. Hiện trạng trong mã (cho người thi công)

Viết tắt: `B/` = `src/modules/billing/`, `O/` = `src/modules/orders/`, `M/` = `migrations/`. Dấu «Kiểm»: T = người soạn tự mở mã đọc; K = người kiểm độc lập đã đối chiếu (lượt một hoặc lượt ba); R = lấy từ lượt kiểm kê hoặc lượt phản biện của trợ lý phụ, người soạn chưa mở lại.

### 10.1 Sổ hôm nay là mô hình gộp

- Dòng sổ ở bảng `bil_debt_line`, tám loại (`B/rules.ts:23`): `HELD`, `SETTLEMENT`, `REFUND`, `HOA_HONG`, `GIAM_GIA_BEN_DAT`, `GIA_VON`, `ATTRIBUTION`, `PHI_DUA_DON`. (T)
- Đồng khách trả mà người thu không phải Công ty sinh dòng `HELD` người thu → Công ty, **kể cả khi người thu là chính đối tác đứng tên đơn** (vai `BOOKER`): `sinhDongLanThu`, `B/rules.ts:657`. Trừ lời khai «khách trả bên kia» do người khác (không phải Kế toán) ghi: chưa sinh dòng cho tới khi Kế toán xác nhận (`laLoiKhaiBenKia`). (T, K)
- Nghĩa vụ theo giá đại lý **không** được ghi lúc xác nhận. Tới bước «Đối tác đã trả đủ» sổ mới ghi `HOA_HONG` (Công ty → người hưởng) và `GIAM_GIA_BEN_DAT` (người hưởng → Công ty): `sinhPhieuDaGiao`, `B/rules.ts:860`. Số dư sau bước = giữ hộ + giảm giá − hoa hồng − đã nộp. (T)
- Riêng phí đưa đón của đơn mang dấu `orders.transfer_fee_on_booker` = 1 đã ghi nghĩa vụ ngay lúc xác nhận, bằng dòng `PHI_DUA_DON` bên đặt → Công ty, cùng lô với bốn lệnh (xác nhận, sửa số khách, huỷ, đổi bên đặt): ADR-0251 Q2, `cauPhiDonTrenSo` ở `B/phi-don-so.ts:24` (T). Trên màn Sổ công nợ, dòng này rơi vào nhóm «bên này đang giữ», vì `nhomDonCuaBen` (`B/rules.ts:996`) xếp mọi số dư dương vào nhóm đó (T; người phản biện đã chạy hàm: phí 50.000 ra «đang giữ 50.000»). **Đơn mà bên đặt chỉ mang vai «Khách lẻ» mang dấu 0** (ADR-0251, mục «Sửa đổi 2026-12-09»): phí nằm trong tổng của khách, sổ không có dòng `PHI_DUA_DON`, nhưng «Công nợ đại lý» vẫn cộng phí (`O/gia-dai-ly.ts`). (T cho ADR; K cho mã)
- Bản chụp lúc xác nhận (`ord_service_terms`) chỉ chụp **mức** hoa hồng; số tiền hoa hồng và giá đại lý luôn tính lại: giá đại lý = thành tiền − hoa hồng (`src/shared/hoa-hong-dong.ts:74`). Không có bảng giá đại lý riêng. (K)
- Người hưởng của đơn luôn là bên đặt khi hồ sơ đó mang vai được hưởng (ADR-0077 Phần A1 mục 3) (T); `chupDon` (`src/modules/pricing/rules.ts:187`) không sinh hai người hưởng (K).

### 10.2 Số nợ luồng A đang được suy ngược từ tiền luồng B

`tinhConLai`, `B/rules.ts:1305` (T):

```
Tổng công nợ = Σ giá đại lý + phí + phần sửa hoa hồng sau chốt
Đã thu = max(0, tổng khoản khách trả − đang đối chiếu − bên đặt và người thu khác còn giữ)
         + phần nộp cho phí (phiDaNop) + tiền quầy đã xác nhận + phần nộp vượt tiền đang giữ (nopVuotGiu)
Công nợ còn lại = Tổng công nợ − Đã thu
```

Khoản nộp thật của đối tác chủ yếu vào «Đã thu» gián tiếp, qua việc làm giảm số «còn giữ». Thứ tự trừ cố định: tiền khách đang giữ trước, rồi phí, phần dư mới là «nộp vượt» (`phiDaNop` `:1274`, `nopVuotGiu` `:1282`). Tiền mặt nhân viên Tour Đảo cầm hộ (vai `STAFF`, người thu khác người lập) được tính là đã về ngay, không chờ xác nhận (ADR-0182 Đ1 mục 6 (c); `soChuaVeCongTy`, `B/rules.ts:171`); khoản «Công ty thu» do người khác khai thì phải chờ. Người kiểm đã thử: «Tôi thu» 1.000.000 của hướng dẫn viên làm nợ 900.000 thành −100.000; «Công ty thu» thì nợ chưa đổi. (T, K)

### 10.3 Các chỗ hoa hồng hoặc tiền bán lẻ nối vào luật luồng A

Lượt kiểm kê máy chủ đếm 40 điểm; con số này không ai kiểm lại được vì danh sách không nằm trong kho. Mười lăm điểm chính dưới đây đã được hai người kiểm đối chiếu tệp và nội dung:

| # | Chỗ | Nội dung |
|---|---|---|
| 1 | `B/cong-no-dai-ly.ts:49-125` | «còn giữ» tính từ khoản thu bán lẻ và dòng `HELD`; sửa hoa hồng sau chốt cộng vào tổng nợ |
| 2 | `B/rules.ts:1062` (`lyDoChuaGiaoDuoc`) | bước chốt xét nợ luồng A, nhưng vẫn bị chặn bởi khoản đang chờ đối chiếu, khoản chưa rõ người thu, khách trả dư, cọc trả sau còn ở tay đối tác |
| 3 | `B/khoan-nop.ts:60-78, 126-131, 157-170` | lệnh nộp tiền buộc khai kèm X = phải thu bán lẻ còn lại («Khách đã trả bạn X ₫»); gửi số khác thì 409; đối tác tự ghi (hoặc Kế toán ghi thay) thì khoản kèm sinh `HELD` ngay; người khác ghi thay (ADR-0246) thì khoản kèm là lời khai chờ, thành `HELD` khi Kế toán xác nhận khoản nộp; từ chối khoản nộp thì khoản kèm vẫn ở lại |
| 4 | `B/rules.ts:1135`, `:682`; `B/service.ts` (`daGiao`) | máy tự ghi phần bán lẻ còn thiếu ở bước chốt (ADR-0279 Đ1 mục 4); sau khi đã có điểm 3 thì thường bằng 0 |
| 5 | `M/0045_billing_so_cong_no.sql:234` | trigger `bil_posting_delivered_paid`: lúc chốt, đã thu bán lẻ phải đúng bằng phải thu bán lẻ. Đây là lý do có điểm 3 và 4 |
| 6 | `M/0241_nop_theo_cong_no_dai_ly.sql` | cột dấu `agent_debt_basis` và bản trigger `bil_debt_line_settlement_no_flip` có ngoại lệ, cho ca đối tác nộp nhiều hơn số đang giữ; trần của dòng mang dấu chỉ canh ở mã |
| 7 | `B/rules.ts:360` (`nopTruocChoChot`) | «khoản nộp trước chờ chốt» (ADR-0281); hôm nay là ca hiếm, vì điểm 3 luôn làm số đang giữ lớn lên trước |
| 8 | `B/dat-coc.ts:44-99` (`tienDonVe`) | cửa mở vé đơn Thanh toán ngay: đường thường là tiền bán lẻ đã về Công ty đủ; đường thêm cho đơn đối tác lập và đơn nhân viên lập có khoản bên đặt nhận: khách đã trả đủ bán lẻ theo sổ **và** nợ luồng A ≤ 0. Đơn văn phòng lập không có khoản bên đặt nhận thì không xét nợ |
| 9 | `O/xac-nhan-chung.ts:308`, `O/tra-sau-cong.ts` | cửa hạn mức trả sau đo đơn mới theo tổng bán lẻ cộng phí; nợ đang có đo theo giá đại lý |
| 10 | `B/dat-coc.ts` (`cauDatCocKhiXacNhan`) | ô «Khách thanh toán trước» / «Khách đặt cọc cho đối tác» (cùng cột `orders.declared_deposit`) thành khoản thu và dòng `HELD` lúc xác nhận: vai `BOOKER` trên bên đặt; riêng tài khoản Đối tác lập đơn mà hồ sơ người lập khác bên đặt (thành viên tổ chức, ADR-0213) thì vai `STAFF`, `HELD` trên cá nhân người lập (`:119-121`). Đơn «Khách lẻ» do văn phòng lập: số khai được ghi là tiền chính khách đó đang giữ (ADR-0275, «Điều chưa chắc») |
| 11 | `O/price-guards.ts:169-174` | trần giảm giá cho khách = tổng hoa hồng của đơn |
| 12 | `B/service.ts` (`soCongNo`, `soCongNoBen`), `B/rules.ts:996` | Sổ công nợ là một số dư gộp `HELD` + hoa hồng + nộp; không có «tổng đối tác nợ theo giá đại lý»; bên chưa có dòng sổ thì không hiện |
| 13 | `B/service.ts:836`, `B/rules.ts:1179`, `M/0135` | bước «Hoàn thành» đòi cả đã thu bán lẻ = phải thu (`due_mismatch`, ADR-0088 điều 5) lẫn hết nợ gộp |
| 14 | `scripts/audit-checks.mjs` | bất biến R-BIL-1, 2, 13, 16 và R-ORD-DC1 khoá mô hình gộp |
| 15 | `O/repository.ts:904` | «Doanh thu của tôi» cộng tổng bán lẻ kể cả đơn đối tác; nó đọc tổng của đơn nên không đổi theo cách ghi sổ |

Thêm bốn chỗ dựa trên dòng `HELD` của bên đặt hoặc trên cách cộng sổ: cọc của đơn huỷ («Đã huỷ — cọc còn giữ», `src/shared/so-cong-no-hien-thi.ts:9`; ADR-0089 đ11, đ12; K); trần hoàn khách của người đang giữ (trigger `bil_refund_within_held`, `M/0224:117-127`; K); chuyển cọc sang đơn khác (ADR-0089, ADR-0120; K); bảng kiểm khoá tháng cộng mọi loại dòng theo ngày phát sinh (`balancesAt`, `B/repository.ts:143-154`; T).

### 10.4 Bề mặt màn hình

Các dòng dưới đây đã được người kiểm lượt ba mở `web/` đối chiếu, trừ chỗ ghi R:

- **Luồng A:** Phiếu công nợ với Tour Đảo (`GET /api/orders/:id/cong-no-dai-ly`), nhưng form «Đã chuyển tiền» nằm trong phiếu còn mang số của luồng B (`nop.khachDaTra`, dòng «Khách đã trả bạn X ₫»); «Trả sau của tôi»; dòng «Đối tác nợ Tour Đảo» ở trang đơn; khối tính thử «Bạn trả Công ty».
- **Luồng B về hiển thị:** biên nhận mẫu HD-02-DT; «Khách đã trả trước» và «Phải thu» đọc từ cùng bảng khoản thu với luồng A (R).
- **Trộn:** màn Sổ công nợ (nặng nhất); danh sách khoản thu và dòng «Đã thu» ở thẻ «Thanh toán»; hộp «Nhập khoản thu» (số điền sẵn là còn lại bán lẻ dù dòng chính của thẻ là số nợ); dòng «… đang giữ X tiền khách của đơn này, gồm cả hoa hồng» (khối Kế toán); ô «Còn thiếu» ở Trang chủ; cột «Còn thu» (cùng cột chứa hai loại số tuỳ đơn); «Việc của tôi» (xin số bán lẻ).
- **Thiếu:** đối tác không có màn tổng số phải trả Tour Đảo cho đơn Thanh toán ngay. Sổ cho đối tác theo ADR-0081 (ô `ledger.partner.view`) đã duyệt nhưng chưa có trong mã. Route `GET /api/ledger/mine` là «Sổ của tôi» của tài khoản nội bộ, cột Đối tác của ô `ledger.view` là `none`, và không màn nào gọi.
- «Thu hộ đối tác» (ADR-0183, trạng thái proposed) không có trong mã. Thứ đang chạy là «Tour Đảo đã thu hộ tiền mặt» (`src/shared/no-doi-tac-ke-toan.ts`), chỉ để hiển thị. Lệnh «công ty trả» có ở máy chủ, chưa màn nào có nút (`docs/BACKLOG.md`, mục `BL-DL-NUT-CONG-TY-TRA`; T).

### 10.5 Quy mô (đếm bằng `grep -w` ngày 24/12; hai người kiểm đã đếm lại)

- 12 tệp không phải bài kiểm trong `src/modules/` nhắc `HELD`, `HOA_HONG` hoặc `SETTLEMENT`, cả 12 ở `billing`. 61 tệp bài kiểm trong `src/`. 10 tệp migration.
- Phạm vi thật rộng hơn: nhiều nơi dùng gián tiếp qua `congNoNhieuDon`, `tienNhieuDon`, `tienDonVe`, `traSauCuaDon`.
- Ca sổ vàng phải xét lại: `golden/so-cong-no-luot-2.json`, `hoan-tat-cong-no.json`, `dat-coc-truoc.json`, `dieu-chinh-cong-no.json`, `don-huy-coc.json`, `phi-dua-don*.json`.

## 11. Hai phương án sổ (phác, chưa phải thiết kế)

### 11.1 Phần chung của cả hai

1. **Tiền khách trả phía đối tác không sinh dòng sổ.** «Phía đối tác» = bên đặt, và người lập là tài khoản Đối tác thuộc tổ chức bên đặt (ADR-0213); định nghĩa theo người thu thuộc phía nào, không theo vai ghi trên khoản.
2. **Lệnh nộp tiền bỏ khoản khai kèm.** Sau khi bỏ, hàm thuần hiện có vẫn cho đúng số (người phản biện đã chạy: không khai X, nộp 997.500 thì phiếu còn 0, sổ −997.500, «Nộp trước 997.500»; bước chốt máy ghi 1.050.000 cùng hoa hồng 52.500, sổ về 0). Route hôm nay còn ép X (`B/khoan-nop.ts:157-158`). Hai điều kiện (người phản biện đã chạy hàm): (i) số khách trả đối tác không được nằm ở bảng khoản thu; nếu còn khoản thu 500.000 mà không có dòng sổ thì bước chốt kiểu hôm nay chỉ ghi 550.000 và sau chốt sổ ghi Công ty nợ đối tác 500.000, sai; (ii) đơn ngoài luật công nợ (hai nhóm của ADR-0280 Đ1 mục 9) vẫn theo trần «không quá số đang giữ» (`B/khoan-nop.ts:259-263`), không còn dòng giữ hộ thì khoản nộp bị từ chối `settlement_exceeds_held` và bước chốt theo luật bán lẻ bị kẹt; phải xử nhóm này trước.
3. **Cửa mở vé và hạn mức chỉ xét số nợ luồng A.** Phải đi trước điểm 2: không có khoản khai kèm thì vế «đủ bán lẻ theo sổ» của `tienDonVe` không bao giờ đạt (suy từ `B/dat-coc.ts:88`, chưa thử).
4. **Tiền phía Tour Đảo thu của khách** giữ đúng luật «Đã thu» hôm nay (ADR-0182 Đ1 mục 6, ADR-0280 Đ2). Để ghi việc giảm nợ thành dòng sổ cần **một loại dòng riêng, được phép làm sổ đổi dấu** (Tour Đảo nợ lại đối tác khi thu dư); dòng nộp `SETTLEMENT` không làm được vì trigger cấm đổi dấu (`M/0241`). ADR-0079 câu C1 phương án B đã từng trình đúng cặp này: `MUA_GIA_DAI_LY` (người hưởng nợ Tour Đảo) và `THU_HO` (Tour Đảo nợ người hưởng); khi đó chủ chọn phương án A. Theo Cách Chốt, dòng thu hộ phải ghi **cùng lô chốt** với dòng nghĩa vụ (ghi sớm hơn thì Sổ báo «Công ty nợ» sớm); thiếu nó thì ca hướng dẫn viên thu 1.000.000 (SV-PD-41) ra +950.000 thay vì −50.000 và «Hoàn thành» kẹt (người phản biện đã chạy).
5. **Đường trả lại phần Tour Đảo nợ đối tác** phải có nút và luật riêng (ca thu hộ dư, bớt khách sau khi nộp, huỷ, đổi bên đặt, tăng mức hoa hồng sau khi nộp). Hôm nay chỉ có yêu cầu điều chỉnh có người thứ hai duyệt; không có bù sang đơn khác.
6. **Bước chốt ghi thẳng nghĩa vụ theo giá đại lý**, không sinh `HOA_HONG`, `GIAM_GIA_BEN_DAT` cho bên đặt, không có khoản máy ghi. `GIA_VON` (Công ty ↔ nhà cung cấp) không đổi. Trigger `bil_posting_delivered_paid`, vế `due_mismatch` của «Hoàn thành» và bất biến R-BIL-1 phải đổi cùng bản.
7. **Dấu theo đơn**, ghi một lần lúc xác nhận (khuôn `orders.transfer_fee_on_booker`), để đơn cũ và đơn mới đi đúng luật của mình. Mọi nơi đọc hỏi một hàm.

### 11.2 Cách Chốt: giữ mốc ghi nợ ở bước chốt

- Trước bước chốt: sổ chỉ có dòng nộp mang dấu `agent_debt_basis` («Đối tác nộp trước», ADR-0280 Đ3, ADR-0281) và dòng phí `PHI_DUA_DON` (đã ghi lúc xác nhận từ ADR-0251). Số nợ vẫn do hàm «Công nợ đại lý» tính; công thức gọn lại vì không còn vế «còn giữ».
- Trần khoản nộp vẫn canh ở mã (như ADR-0280 Đ3 mục 3).
- Màn Sổ công nợ thêm tổng «Công nợ còn lại» theo đối tác, đọc từ hàm (phần 1). Phải chọn một định nghĩa: theo đối tác thì sổ bù trừ giữa các đơn, còn hạn mức thì «đơn âm không bù đơn khác» (ADR-0168).
- Sổ và bảng kiểm khoá tháng không lúc nào ghi đối tác đang nợ, vì bước chốt chỉ qua khi nợ ≤ 0 (`B/rules.ts:1114-1118`). Bảng kiểm chỉ in «Số dư» có dấu, không có nhãn «Nộp trước» (`web/khoa-thang.ts`; ADR-0281 Đ3 mục 4 để nguyên bảng này): tiền nộp trước của tour chưa đi sẽ là số âm lớn; phải thêm nhãn trong phần 3. (R)
- Đơn có phí, người phản biện đã chạy hàm với giá đại lý 900.000, phí 50.000: vừa xác nhận «Đang giữ 50.000», phiếu còn 950.000; nộp 30.000 thì «Đang giữ 20.000»; nộp 500.000 thì «Nộp trước 450.000», phiếu còn 450.000; nộp 950.000 thì «Nộp trước 900.000», phiếu còn 0. Không ra số vô lý, nhưng «Nộp trước» bằng số đã chuyển trừ phí, và phí chưa nộp hiện là «đang giữ». Hai mốc ghi cho một đơn: phí lúc xác nhận, tiền dịch vụ lúc chốt.
- Phần nộp dư trước chốt (bớt khách, tăng mức hoa hồng sau khi nộp đủ) bị luật của ADR-0281 Đ2 giữ lại: lệnh «công ty trả» bị từ chối `tra_khoan_nop_truoc`, chỉ còn yêu cầu điều chỉnh có duyệt. Phải xét lại trần đó khi dựng nút trả. (R)
- Sửa mức hoa hồng trước chốt không cần dòng sổ nào, hàm tự đổi.
- Giữa phần 3 và phần 4, khoản máy ghi lúc chốt bằng toàn bộ giá bán lẻ và mang tên người bấm; hàng «tự ghi đơn mình lập chờ soát» có thể phình (suy luận).
- Hướng chưa xét: ghi nợ vào ngày đi, tách khỏi điều kiện «đã trả đủ».

### 11.3 Cách Xác nhận: ghi nợ ngay lúc xác nhận

- Thêm dòng nghĩa vụ trong lô xác nhận, theo khuôn `PHI_DUA_DON`. Các lệnh làm số đổi phải ghi dòng chênh cùng lô: xác nhận, sửa số khách, huỷ, đổi bên đặt, và sửa mức sau xác nhận. Hai lệnh «ghi mức tay» và «chụp bù» hôm nay không nhận câu sổ nào, cần điểm tiêm mới (`O/index.ts`; R). Sau bước chốt chỉ còn đường yêu cầu điều chỉnh loại «Hoa hồng» (`B/dieu-chinh.ts:23-27`; R); phải quyết loại dòng nghĩa vụ có nhận điều chỉnh có duyệt không.
- Khoản nộp trừ thẳng vào nợ; bản trigger gốc «sổ không đổi dấu» tự canh được; không cần dấu, không cần «nộp trước».
- **Hệ quả phải trình chủ:**
  - Bảng kiểm khoá tháng (`kySoResponse`, `balancesAt`) sẽ gồm nợ của tour chưa đi; hôm nay đơn xác nhận tháng này đi tháng sau gần như không góp gì.
  - Màn Sổ công nợ xếp dòng nghĩa vụ vào nhóm «bên này đang giữ»; cần nhóm và tên mới.
  - Lệch mốc hai phía: nợ của đối tác ghi lúc xác nhận, giá vốn nhà cung cấp vẫn ghi lúc chốt.
  - Mọi đơn đã xác nhận thành «đơn đã có dòng tiền» (`BANG_TIEN_CUA_DON`, `B/repository.ts:656`; T), kéo theo luật xoá và huỷ nhiều đơn (R).
  - Huỷ đơn: bù nghĩa vụ về 0 nghĩa là ngầm chọn «trả lại hết số đã nộp»; phải quyết rõ.
  - Cần bất biến thường trực «tổng dòng nghĩa vụ trên sổ = tổng công nợ tính lại» (như ADR-0251 Q2.4), vì số tiền nghĩa vụ đóng băng trên sổ còn công thức thì tính lại.
  - Đi ngược: lời chủ 1/10 (nguồn của ADR-0079, 0080), ADR-0168 Đ2 mục 8, ADR-0273 Đ1 mục 5.
- Mục `BL-DL-SO-GHI-NGHIA-VU-LUC-XAC-NHAN` của `docs/BACKLOG.md` (ý tưởng 22/12) là cách này.

### 11.4 Các cửa (phần điều kiện về tiền)

Các điều kiện khác của từng cửa (ngày đi, thiếu mức, khoản «Công ty thu» đang chờ đối chiếu, vé…) giữ nguyên trừ khi đặc tả nói khác.

| Cửa | Điều kiện tiền hôm nay | Đích (cả hai cách) |
|---|---|---|
| Bước «Đối tác đã trả đủ» | nợ luồng A ≤ 0; trigger đòi thu đủ bán lẻ; thêm khách trả dư, cọc trả sau ở tay đối tác (lời chủ 12/11 «Chặn tới khi nộp») | nợ luồng A ≤ 0; hai điều kiện luồng B cuối là đảo lời chủ nếu bỏ, phải hỏi ở đặc tả |
| Mở vé (Thanh toán ngay) | xem dòng 8 bảng 10.3 | nợ luồng A ≤ 0 |
| «Hoàn thành» | thu đủ bán lẻ và hết nợ gộp | không bên nào còn nợ Công ty ở đơn |
| Hạn mức trả sau (đơn mới) | tổng bán lẻ + phí | giá đại lý + phí |
| «Duyệt trả sau», huỷ, nhắc hạn | đọc hàm «Công nợ đại lý», có chỗ kèm cọc của khách | số nợ luồng A |
| Chặn xoá hồ sơ | hàm «Công nợ đại lý» và số dư sổ của mọi cặp nợ (`B/xoa-ho-so.ts`) | như cũ, trên số mới |

### 11.5 Luồng B

1. Bước đầu, số khách trả phía đối tác giữ ở chỗ đang có (cột `orders.declared_deposit`, `orders.discount`), chỉ dùng để in biên nhận.
2. Nếu chọn hình 2 ở mục 5: một module riêng sở hữu bảng riêng (ADR-0002), **không ghi bảng `bil_`**. Phiếu là đối tượng nghiệp vụ (Hiến chương K5); biên nhận là chứng từ dựng từ nó (K6). Hiến chương 4.3 «một sổ» giữ được với điều kiện **không quyết định nào của luồng A đọc phiếu luồng B**.
3. Phiếu không nên lưu bản sao giá từng dòng của `orders` (người phản biện dẫn ADR-0002 điều 7; người soạn chưa đọc điều đó). Dời giảm giá khỏi `orders` chạm trigger tổng tiền; chưa tính công.
4. Số hướng dẫn viên cần thu lúc check-in: đề nghị là một ô của đơn luồng A (ý của ADR-0183, đang proposed), để `billing` không phải đọc module luồng B và không sinh vòng phụ thuộc (Hiến chương 5.3).
5. Biên nhận (`receipt`) đọc số của luồng B và khoản phía Tour Đảo đã thu của khách (từ `billing`, qua đường công bố). Hiến chương 4.4: biên nhận không chứa hoa hồng, công nợ.

### 11.6 Việc phải thiết kế riêng, chưa có lời giải ở bản này

- **Đơn huỷ** (câu 3 mục 7; ADR-0089 đ11, đ12; ADR-0120; trigger `bil_refund_within_held`). Và nhánh đối tác đã nộp rồi huỷ: theo ADR-0280 tiêu chí 11 và ADR-0281 Đ2 mục 4, hôm nay sổ ghi Tour Đảo nợ lại đúng số đã nộp và trả được; bộ máy duyệt hoàn của ADR-0089 chạy trên khoản thu của khách, chưa phủ khoản nộp của đối tác (R).
- **Phân định trách nhiệm, «Thay lần thu», điều chỉnh có duyệt** (ADR-0088, 0116, 0115): bất biến «đã thu bán lẻ = phải thu» và trần tăng nợ theo phải thu bán lẻ (`kiemDieuChinh`, `B/rules.ts:446`) hết nghĩa với đơn mới. Lộ trình phải nói rõ: đơn luật mới gặp các lệnh này thì từ chối bằng câu rõ, hoặc làm luôn trong phần 4.
- **Đơn «Khách lẻ»:** ô «Khách thanh toán trước» (ẩn ô, hay coi là tiền Tour Đảo thu); mức của cấp gán cho «Khách lẻ» khác 0 thì biên nhận và mã QR ghi giá công bố còn Phiếu ghi số thấp hơn (ADR-0250 Đ1 không gieo cấp, không gieo mức; nên có luật «mức của loại này bằng 0» hoặc hỏi chủ); cửa vé của đơn nhân viên lập hôm nay tính cả chuyển khoản chưa đối chiếu, theo «nợ ≤ 0» sẽ phải chờ Kế toán, tức siết (R).
- **Đơn do thành viên tổ chức lập:** thành viên không có nút «Đã chuyển tiền» (R); nhóm «dấu Tắt, người lập khác bên đặt» của ADR-0280 Đ1 mục 9 phải xét lại.
- **Chưa xét:** tài khoản lai Bán hàng + Đối tác thuộc phía nào; khoản nộp có ngày chuyển rơi vào tháng đã khoá; một lần chuyển tiền cho nhiều đơn; khách của đơn đối tác lỡ chuyển khoản vào Công ty; ai đứng tên trên biên nhận luồng B.

## 12. Quyết định cũ bị chạm

Cột «Cách»: C = cả hai cách chạm; Y = chỉ Cách Xác nhận chạm; — = không bị thay. Người soạn đã đọc trọn ADR-0182, 0275, 0279, 0280, 0281 và phần quyết định của 0251; đọc phần điều được nhắc của 0077, 0079, 0080, 0089, 0168, 0273. Các ADR còn lại do hai người kiểm đọc phần điều được nhắc. Bước đặc tả vẫn phải đọc trọn trước khi viết câu «thay».

| ADR hoặc lời chủ | Điều | Việc với đơn mới | Cách |
|---|---|---|---|
| 0026 điều 4; 0079 điều 3 | ai cầm tiền khách thì có dòng giữ hộ nợ Tour Đảo, kể cả đại lý tự thu | thay cho phía đối tác; giữ cho nhân viên và quầy nhà cung cấp | C |
| Lời chủ 25/9 và 1/10 (nguồn của 0079, 0080) | hoa hồng «trừ số đã thu trước của khách»; «bù trừ hoa hồng với tiền đại lý đang giữ» | thay: không còn bù trừ; đây chính là yêu cầu 24/12 | C |
| Lời chủ 1/10 | «đơn "Đã giao" thì sổ ghi ngay ai nợ ai» | Cách Chốt giữ; Cách Xác nhận đổi mốc | Y |
| 0079 điều 2 | dòng `HOA_HONG`, `GIAM_GIA_BEN_DAT` ở phiếu chốt (phương án A; phương án B là cặp `MUA_GIA_DAI_LY`, `THU_HO`) | thôi sinh cho bên đặt; `GIA_VON` giữ | C |
| 0025; 0088 điều 5; migration 0045, 0083, 0135 | chốt bước và «Hoàn thành» đòi thu đủ bán lẻ | điều kiện tiền là số nợ luồng A | C |
| 0182 Đ1 mục 6 | định nghĩa «Đã thu» | giữ nghĩa (tiền Tour Đảo thật nhận), bỏ vế «còn giữ» | C |
| 0182 Đ2 mục 9 (chủ chọn b1 ngày 12/11) | sổ gộp; «Khách đã trả bạn X ₫» kèm khoản nộp | thay; hướng mới gần với b2, phương án không được chọn khi đó | C |
| 0246 | văn phòng ghi thay khoản nộp, cũng khai kèm X; Đ4 công nhận lời khai kèm | bỏ phần khai kèm | C |
| 0182 Đ2 mục 12; 0170 Đ2; 0272 Đ2 | cửa mở vé | chỉ xét số nợ | C |
| 0168 Đ2 (cổng hạn mức); 0224 | hạn mức đo đơn mới theo bán lẻ | đo theo giá đại lý + phí | C |
| 0168 Đ2 mục 8; 0273 Đ1 mục 5 | 0168: «Xác nhận đơn `CREDIT` không sinh dòng sổ. Nợ không phải một loại dòng sổ mới.»; 0273: «Ghi nhận công nợ» là số tính từ sổ, «không phải một dòng sổ mới» | Cách Xác nhận thay | Y |
| 0273; 0181 | «Duyệt trả sau», nhắc và ân hạn | giữ luật; số đọc theo nguồn mới | — |
| 0177 | nợ trả sau sau bước chốt | đã bị 0182 thay; không còn áp | — |
| 0132 | lời khai «khách trả cho đại lý» chờ Kế toán | hết cần cho phía đối tác (nới một kiểm soát đã duyệt: câu 1); giữ cho quầy nhà cung cấp | C |
| 0274, 0275; 0159, 0197 | ô trả trước, ô cọc thành khoản thu và dòng giữ hộ | chỉ còn để in biên nhận | C |
| 0089 đ11, đ12; lời chủ 2/10; 0120 | cọc đơn huỷ là tiền của Công ty; đại lý cầm cọc thì trừ vào kỳ đối soát; chuyển cọc | câu 3 | C |
| Lời chủ 12/11 «Chặn tới khi nộp» | cọc trả sau còn ở tay đối tác thì chưa chốt được | thành thừa nếu câu 1 là «có»; phải ghi là đảo lời chủ | C |
| 0088; 0116; 0115 | thay lần thu, phân định trách nhiệm, điều chỉnh có duyệt | xét lại bất biến và trần theo bán lẻ (11.6) | C |
| 0092 Đ2 | nộp, trả không vượt số đang nợ theo sổ | Cách Chốt: giữ ngoại lệ của 0280 Đ3; Cách Xác nhận: hết cần ngoại lệ | — |
| 0279 Đ1 mục 4 đến 8 | khoản máy tự ghi | bỏ ở phần 4 | C |
| 0280 Đ3; 0281 | dấu trên dòng nộp; «khoản nộp trước chờ chốt» | Cách Chốt dùng tiếp, thành đường chính; Cách Xác nhận không cần cho đơn mới | — |
| 0280 Đ1 mục 9 | hai nhóm đơn còn theo luật bán lẻ | xét lại | C |
| 0251 Q3.1; bản sửa 9/12 | khoản nộp trừ tiền giữ trước rồi mới tới phí; đơn «Khách lẻ» dấu 0 | không còn «tiền giữ» nên không cần thứ tự; đơn «Khách lẻ» xem 11.6 | C |
| 0178; 0225; 0237 | công tắc «Khách của đối tác trả cho Công ty»; chỉ thu hộ tiền mặt; «Trả lúc check-in» | giữ; thành luật của điểm chạm ở mục 6 | — |
| 0183 (proposed) | ô cọc, «Thu hộ đối tác», biên nhận đơn đại lý | trùng vùng; phải xử lý cùng lúc (rút, hoặc viết lại) | C |
| 0080 | quyết toán tháng, khoá kỳ | Cách Chốt giữ; Cách Xác nhận đổi nghĩa bảng kiểm | Y |
| 0238 Đ4 | «đơn đã có tiền» và luật xoá | Cách Xác nhận làm mọi đơn đã xác nhận thành đơn có tiền (R) | Y |
| 0081 | đối tác xem sổ: đã duyệt, chưa có trong mã | xét làm cùng phần 1 | — |

Mỗi lượt duyệt tối đa ba quyết định chạm quyền, dữ liệu (CLAUDE.md §9), nên việc này cần nhiều lượt duyệt, mỗi lượt một trang ghép.

## 13. Đối chiếu

- **Theo Oracle** (`docs/Ref/Oracle-crm-triet-ly-va-checklist.md`): luật phải luôn đúng nằm sát dữ liệu (nguyên lý 3) — Cách Xác nhận đưa trần khoản nộp về lại trigger; Cách Chốt vẫn canh ở mã, là chỗ lệch có sẵn từ ADR-0280. Lớp «tài khoản giao dịch, hạn mức công nợ» (mục II của tài liệu đó) gắn với quan hệ thương mại, tức đối tác; người đi tour là liên hệ, không phải bên nợ: cả hai cách đều theo. «Một sự thật, mỗi số tiền một hàm» là tiêu chí CLAUDE.md §2 gán cho Oracle 1 và MWG T1, T2: Cách Xác nhận còn một nơi sinh; Cách Chốt còn hai (dòng sổ sau chốt, hàm tính trước chốt) nhưng hết mâu thuẫn về nghĩa. Thêm, từ hiểu biết chung về phân hệ công nợ phải thu của Oracle, không nằm trong tài liệu của kho: nghĩa vụ được ghi khi giao dịch hoàn tất, tiền nhận trước đứng thành loại riêng cho tới khi áp vào đúng hoá đơn. Câu này mô tả **Cách Chốt** (ADR-0281 mục Đối chiếu đã nêu), không phải Cách Xác nhận.
- **Theo MWG** (`docs/Ref/MWG-5-tru-cot.md`): một sự thật (T2); kiểm soát bằng thiết kế (T3) — đối tác không phải khai số mình không muốn khai; chuẩn hoá trước, từng bước (T4) — Cách Chốt chia được thành phần nhỏ, và cần Kế toán xác nhận cách làm ngoài đời bằng văn bản trước phần 3. Không sao chép quy mô — loại hình 3 của mục 5.
- **Kernel 18** (`docs/kernel-18.md`): chạm dòng 5 (đối tượng có vòng đời: phiếu luồng B), 6 (chứng từ: biên nhận), 9 (luồng, giữ, duyệt: các cửa), 10 (bản chụp: dấu theo đơn), 13 (hình chiếu tiền: loại dòng mới). Tờ khai phải sửa dòng 5, 6 và 13 khi thi công.
- **Hiến chương:** 1.1 («ai đang giữ tiền của ai»: phía đối tác không giữ tiền của Tour Đảo, họ nợ Tour Đảo); 4.2 (tiền là hình chiếu của sự kiện: Cách Chốt lấy sự kiện «đã giao», Cách Xác nhận lấy sự kiện «xác nhận»); 4.3 (một sổ: giữ, điều kiện ở 11.5); 5.1 (bất biến hai lớp: Cách Xác nhận khôi phục, Cách Chốt chưa); 5.4 (một hàm một số); 5.6 (mốc chụp mức không đổi ở cả hai cách; Cách Xác nhận đổi mốc ghi nghĩa vụ, là mốc của ADR-0079); 5.14 (hai trục thời gian, khoá kỳ: dòng chênh sau khi khoá ghi vào kỳ đang mở; Cách Xác nhận đổi nghĩa số dư cuối tháng); 5.17 (sổ vàng: phải duyệt lại ca mẫu); 5.23 (giá trị tự khai không lên chứng từ khi chưa có người khác xác minh: theo chữ, biên nhận luồng B thuộc diện này; là chỗ lệch cần chủ chấp nhận rõ, như ADR-0275 Đ2 đã bỏ bước Kế toán xác nhận theo lời chủ).
- **Chọn:** Cách Chốt, đi từng phần; để ngỏ Cách Xác nhận. Lỗi thật nó chặn: khoản khách trả trước bị ghi thành nợ của đối tác và trừ qua lại với tiền nộp; đối tác phải khai «khách đã trả» mới nộp được tiền; sổ ghi đối tác «đang giữ» hoa hồng sau khi đã trả đủ; không có tổng nợ theo đối tác. Chỗ lệch cần chủ biết: 5.1 (trần nộp ở mã), 5.23 (biên nhận tự khai), và thời gian đơn cũ, đơn mới chạy hai luật.

## 14. Chuyển tiếp

- Theo Cách Chốt, chuyển tiếp nhẹ: phần 3 chỉ là thôi ghi dòng giữ hộ và khoản khai kèm cho đơn mới; hàm hiện có vẫn tính đúng đơn đã có dòng giữ hộ (người phản biện đã chạy). Ba lối ở gạch thứ tư dưới đây chủ yếu là chuyện của phần 4 và của Cách Xác nhận.
- Theo khuôn mở rộng rồi thu gọn: mỗi phần thêm đường mới theo dấu của đơn, giữ đường cũ cho đơn cũ. «Dọn đường cũ» chỉ gỡ được đường ghi; đường đọc các loại dòng cũ phải giữ mãi vì sổ chỉ-thêm.
- **Bẫy khi hai luật chạy song song** (người phản biện đã chạy hàm): một đối tác có đơn cũ «đang giữ 1.050.000» và đơn theo Cách Xác nhận «nợ 997.500» thì màn cộng theo đối tác ra «đang giữ 2.047.500», trong khi nợ thật là 1.995.000. Màn Sổ công nợ, bảng khoá tháng và câu chặn xoá hồ sơ phải nằm trong phạm vi của phần đổi luật.
- Chuyển cọc từ đơn huỷ luật cũ sang đơn luật mới sinh dòng giữ hộ trên đơn mới (ADR-0089 đ6; R): phải có luật.
- **Đơn đang mở lúc đổi luật**, ba lối: (a) đơn đã xác nhận giữ luật cũ tới khi xong; (b) ghi bù một lần cho mọi đơn đang mở; (c) đơn đang mở chưa có dòng sổ nào của phía đối tác thì chuyển sang luật mới mà không sửa dòng nào, đơn còn lại giữ luật cũ. Chọn lối nào cần số liệu thật: ADR-0279 ghi 9 đơn đang mở ngày 21/12; chưa ai kiểm lại, và chưa rõ dữ liệu đơn đã là dữ liệu thật chưa.
- Trước mỗi bản: trình chủ danh sách đơn đang mở bị ảnh hưởng, đọc từ bản chạy thật (khuôn tiêu chí 14 của ADR-0280). Phiên đám mây không đọc được bản chạy thật; việc này phải làm ở phiên trên máy của chủ.

## 15. Cách tính ví dụ

- **Ví dụ mục 3.** Người soạn chạy hàm thật của kho ở lần lưu `9418fd4d` (`tinhConLai`, `phiDaNop`, `nopVuotGiu`, `soDuCap`, `sinhPhieuDaGiao`, `phanMayGhi` ở `B/rules.ts`). Người kiểm lượt ba dựng lại cả năm thời điểm **qua lệnh thật** (giá 1.050.000, mức 5 %, khai trước 500.000; hai biến thể văn phòng lập và đối tác lập, ra cùng số): sổ 0; 500.000; 1.050.000; 52.500; 0. Chữ màn tính bằng `cauSoDu`: «Đang giữ 500.000 ₫», «Đang giữ 1.050.000 ₫», «Đang giữ 52.500 ₫». Phiếu còn 997.500; 997.500; 997.500; 0; 0. Gửi X = 0 bị 409; khoản máy ghi lúc chốt bằng 0.
- **Bảng mục 4.** Cột Cách Chốt ở thời điểm 4 dựa trên hàm thuần hiện có khi không có khoản khai kèm và không có dòng giữ hộ của bên đặt (người phản biện đã chạy: sổ −997.500, «Nộp trước 997.500», phiếu còn 0). Thời điểm 5 theo phần 4 (ghi thẳng dòng nghĩa vụ) là đi tay, chưa có mã. Cột Cách Xác nhận toàn bộ là đi tay. Ca có phí ở 11.2 do người phản biện chạy bằng hàm thật.
- **Ca thu hộ.** Người kiểm lượt ba thử: «Tôi thu» tiền mặt 1.000.000 của hướng dẫn viên trên đơn nợ 900.000 thì nợ thành −100.000; «Công ty thu» thì nợ chưa đổi. Ca 50.000 ở mục 6 là SV-PD-41 (`golden/phi-dua-don.json`).

## 16. Vòng kiểm

- **Lượt một (24/12, chỉ đọc, trên bản 1): «chưa đạt».** Điểm chặn: ví dụ mục 3 bỏ sót dòng khai kèm bắt buộc của form nộp tiền, sai hai trên bốn thời điểm. Sáu điểm cao (tiền nhân viên cầm, các cửa so bán lẻ, đơn «Khách lẻ», đơn huỷ còn cọc, cọc của thành viên tổ chức, biên nhận đọc tiền Tour Đảo thu). Đã sửa ở bản 2.
- **Lượt hai (cùng người kiểm, trên bản 2): «đạt có điều kiện».** Bốn điểm vừa, đã sửa ở bản 3.
- **Lượt ba (chủ yêu cầu, hai trợ lý phụ mới, chưa từng đọc bản này, trên bản 3):**
  - **Người kiểm dữ kiện: «đạt có điều kiện», không điểm chặn.** Ví dụ mục 3 đúng cả năm thời điểm khi dựng bằng lệnh thật. Ba điểm cao: câu về lựa chọn 12/11 dễ đọc ngược (b1 là cách chủ chọn, b2 là cách không được chọn); đoạn đơn huỷ bỏ sót ADR-0089 đ11, đ12 và lời chủ 2/10; bảng quyết định cũ thiếu ADR-0168 Đ2 mục 8 và ADR-0273 Đ1 mục 5. Ba điểm vừa (0177 đã bị 0182 thay; Phiếu công nợ còn mang số luồng B ở form nộp; ô «Khách thanh toán trước» của đơn «Khách lẻ») và mười điểm thấp. Người kiểm chạy bốn tệp bài kiểm liên quan: 136 trên 136 đạt; chạy `npm test` trọn bộ thì không xong trong giới hạn 25 phút, nên **không xác nhận** con số của người soạn ở dòng cuối mục này.
  - **Người phản biện thiết kế: «chưa đủ để trình chủ».** Điểm chặn: bản 3 giấu một quyết định lớn (dời mốc ghi nợ về lúc xác nhận) trong đề nghị, không nêu phương án khác, không nêu hệ quả tới bảng khoá tháng, lời chủ 1/10, tên nhóm trên Sổ công nợ. Sáu điểm cao: đơn huỷ phải hỏi ngay; điểm chạm chưa có dòng giảm nợ và đường trả lại; «bước 1 không chia nhỏ được» không đứng; bẫy khi hai luật chạy song song; lộ trình thiếu chỗ cho đơn huỷ, phân định, sửa mức; ba câu hỏi chưa phải ba câu quan trọng nhất.
  - **Người soạn đã tự mở mã và ADR kiểm lại** các điểm chặn và cao của cả hai (lời chủ 1/10 ở ADR-0079, 0080; `balancesAt`; `nhomDonCuaBen`; ADR-0089 đ11, đ12; ADR-0168 Đ2 mục 8; ADR-0273 Đ1 mục 5; `BANG_TIEN_CUA_DON`) và thấy đúng.
  - **Bản 4 sửa theo cả hai:** trình hai cách sổ, đổi khuyến nghị sang Cách Chốt; đổi ba câu hỏi; lộ trình thành các phần; viết lại mục 6, 11, 12, 13, 14; nửa cho chủ bớt số hiệu.
- **Soát lại bản 4 (người phản biện của lượt ba, chỉ đọc): «đủ để trình chủ nếu sửa bốn điểm».** Điểm chặn và phần lớn điểm cao của lượt ba được xác nhận đã giải đúng. Cách Chốt đứng được với đơn đi luật công nợ: người phản biện đã chạy hàm thật cho ví dụ mục 4 và cho ca có phí. Bốn điểm cao mới, đã sửa ở bản 5:
  - theo Cách Chốt, Sổ công nợ và bảng khoá tháng không lúc nào ghi đối tác đang nợ, và bảng khoá tháng hiện tiền nộp trước thành số âm không nhãn; phải nói thẳng ở mục 4 và ở câu 2;
  - phần 3 của lộ trình còn ba việc chưa định (đơn ngoài luật công nợ; nơi lưu số khách trả đối tác và số hướng dẫn viên cần thu; khoản thu không có dòng sổ làm lệch bước chốt);
  - phần 4 thiếu dòng «Tour Đảo thu hộ», làm sai ca hướng dẫn viên thu dư;
  - câu 3 thiếu một lựa chọn và chưa công bằng.
  - Cũng đã sửa các câu nói quá ở nửa cho chủ, và đổi tên hai cách từ «X», «Y» thành «Chốt», «Xác nhận».
- **Bản 5 chưa được soát lại** về dữ kiện và thiết kế sổ; lượt thẩm định ở mục 17 đọc nó từ góc bán hàng và trải nghiệm.
- **Bộ kiểm máy của kho** (`npm test`, người soạn chạy trên bản làm việc riêng có bản 3): thoát 0 ở cả hai bước; bước một 12.606 bài, 12.602 đạt, 0 đỏ, 4 để ngỏ; bước hai 1 trên 1 đạt. Lượt chạy đầu đỏ hơn 50 tệp vì máy đám mây chưa cài gói; cài xong chạy lại thì xanh. Kết quả này chỉ cho biết tệp tài liệu mới không làm đỏ bài nào; người kiểm lượt ba không tái hiện được trọn bộ.

## 17. Thẩm định bán hàng và trải nghiệm người dùng (24/12, theo yêu cầu của chủ)

Một phiên phụ đóng vai kiến trúc sư hệ thống bán hàng kiêm chuyên gia trải nghiệm người dùng, chỉ đọc, đọc bản 5 và đặc tả phần 1, mở mã các màn đang chạy (không có ảnh màn hình, không chạy Nền tảng). Đây là ý kiến chuyên gia; lời duyệt là của chủ.

- **Hướng tách và Cách Chốt:** đồng ý đi tiếp.
- **Đặc tả phần 1:** «nên duyệt có điều kiện»; năm điều kiện đã được đưa vào bản 2 của đặc tả.
- **«Hai Booking engine»:** chưa cần quyết; nghiêng về «hình 2 gọn» (đã ghi ở mục 5). Chưa có số liệu để chọn hình; việc tạo biên nhận hôm nay không để lại dấu nào nên không đếm được ai dùng.
- **Hành trình, đếm theo mã:** lễ tân tự đặt, có biên nhận, tự chuyển tiền hôm nay qua 2 trang và 2 bảng trượt, khoảng 13 đến 16 lần chạm. Hình 2 như viết ở mục 5 làm biên nhận thêm một bảng nhập và mất lối biên nhận tự mở; hình 2 gọn giữ số lần chạm như hôm nay.
- **Số chính trên màn đặt của đối tác:** nên là «Bạn trả Tour Đảo … ₫», dòng phụ là giá công bố và «bạn được … ₫». Trên iPhone hôm nay thanh đáy chỉ có «Tổng» theo giá bán lẻ; «Bạn trả Công ty» nằm trong phần phải chạm mới mở. Giữ chữ «hoa hồng» trên màn của đối tác ở giai đoạn này.
- **Ô «nhờ Tour Đảo thu hộ»:** đặt ở bước đặt với Tour Đảo, dưới «Hình thức thanh toán», chỉ hiện khi chọn «Trả lúc check-in»; hướng dẫn viên chỉ thấy một dòng «Cần thu của khách … ₫»; biên nhận của khách in cùng con số đó.
- **Lộ trình:** giữ khung; thêm 1b, tách phần 2 thành 2a và 2b, ô thu hộ đi cùng phần 3 (đã ghi ở mục 9). Đổi luật tiền nên rơi vào đầu tháng, ngay sau khi khoá sổ tháng trước, tránh cao điểm Tết. Phần 5 nên bật thử cho một nhóm nhỏ đối tác trước.
- **Thắng nhanh không chờ đổi luật tiền:** sửa bài Hướng dẫn Đối tác (chưa có mục trả tiền cho Tour Đảo; ghi tên nút cũ «Xem ảnh gửi khách»; tự mâu thuẫn về giảm giá) và thêm mục Sổ công nợ vào Hướng dẫn Kế toán; sửa câu nhắc «Còn lại … đã điền sẵn» ở form «Nhập khoản thu» của đơn đi luật công nợ; gom bốn tên đang dùng cho cùng một nghĩa vụ («Bạn trả Công ty», «Bạn còn phải trả Tour Đảo», «Công nợ còn lại», «Đang nợ»); đưa «Bạn trả Công ty» ra thanh đáy của màn đặt trên iPhone.
- **Điều chỉ chủ quyết được:** đã ghi ở mục 8.
- Người soạn đã tự mở mã kiểm ba điểm của bản thẩm định (xem mục 9 của đặc tả phần 1); các điểm còn lại lấy theo bản thẩm định, chưa mở lại.
