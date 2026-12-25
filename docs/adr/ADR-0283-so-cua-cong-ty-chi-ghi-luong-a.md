# ADR-0283 — Sổ của Công ty chỉ ghi luồng A: tiền khách trả đối tác ra khỏi sổ; bước chốt ghi thẳng số đối tác nợ

- **Trạng thái:** **accepted 2026-12-25** — chủ dự án trả lời trong khung trò chuyện của phiên điều phối, nguyên văn: **«ok theo khuyến nghị»**, cho câu «Bạn duyệt tách A/B theo khuyến nghị chứ?». Ngay trước đó chủ gõ «tóm tắt phiên, quá dài tôi không hiểu; đơn giản tách 2 luồng A/B thôi mà»; phiên điều phối tóm tắt lại bằng lời thường (sau khi tách: sổ của Công ty chỉ ghi đối tác phải trả Tour Đảo bao nhiêu và đã trả bao nhiêu; tiền khách trả đối tác không vào sổ, đối tác tự ghi một con số để in phiếu thu; hoa hồng không còn là một dòng trên sổ; vé mở khi đối tác trả đủ cho Tour Đảo. Ba cái giá: đơn đã chạy theo cách mới không quay về cách cũ; số «khách đã trả» trên phiếu thu do đối tác tự ghi; sau khi chốt đơn muốn sửa khoản thu phải có hai người duyệt), và nói rõ «Trả lời «Duyệt theo khuyến nghị». Khi đó tôi lấy phương án khuyến nghị cho mọi câu hỏi nhỏ còn lại, không hỏi thêm». Người chép hiểu là: duyệt ba đề xuất A, B, C, mọi câu hỏi lấy phương án khuyến nghị; với bản này là câu 1 phương án (a), câu 2 phương án (a), câu 3 các chữ ở cột khuyến nghị, câu 4 phương án (a). AI ghi lại dòng này (chép từ dòng «Lời duyệt của chủ» ở đầu trang ghép; AI soạn, không tự duyệt).
  - **Điều chủ chưa nói rõ, có liên quan tới ADR này** (phiên thi công xin một câu trước khi làm phần tương ứng): (ii) câu giải thích trên Phiếu khi người của tổ chức đang cầm tiền (thuộc bản vá lỗi «Tôi thu»; hai phương án đã trình, chưa có khuyến nghị); (iii) hạn và người chịu trách nhiệm của mục sổ hạn cho lỗi «Tôi thu» nếu bản vá chưa phát hành ngay. Bản vá đó là tiền đề cứng của ADR này (mục «Hệ quả», phần thứ tự phát hành). Điều (i), câu cho phép xây trên HC-5.19 và HC-4.2, đã có lời chủ: xem gạch «Xây trên lỗ đang hở».
  - Lời duyệt dựa trên bản tóm tắt ngắn. Danh sách đầy đủ các điều cần chấp nhận nằm ở mục 1 của trang ghép, đã gửi chủ dưới dạng tệp từ trước; phần của ADR này được chép ở mục «Hệ quả» dưới đây.
- **Ngày:** 2026-12-25 (ngày chủ duyệt; bản đề xuất soạn 2026-12-24, sửa sau ba lượt kiểm).
- **Số:** 0283 là **số tạm**. Bản chính và mọi nhánh có trong kho của phiên chép (`main`, `origin/main`, năm nhánh `claude/…`, liệt kê 25/12/2026) đang tới 0281. Phiên trên máy của chủ đổi số nếu trùng khi gộp: đổi tên tệp, dòng mục lục, và mọi chỗ ba ADR 0282, 0283, 0284 trỏ nhau.
- **Lệnh hoặc lời của chủ (nguyên văn, chép ở đầu `docs/superpowers/specs/2026-12-24-nghien-cuu-tach-hai-luong-thanh-toan.md`):**
  - 24/12/2026: «Bây giờ hệ thống cần tách bạch 2 luồng thanh toán và theo dõi khác nhau , luồng A giữa công ty tour đảo với đối tác, luồng B là giữa đối tác với khách lẻ. Hiện tại đang dùng chính mức hoa hồng của đại lý làm cầu nối giữa 2 luồng A và B này, điều đó gây nên những bất tiện nhất định trong việc theo dõi công nợ và hiển thị . Hãy nghiên cứu việc tách bạch 2 luồng A và B với 2 Booking engine riêng biệt và không cấn trừ khoản thu trước của đối tác vào công nợ».
  - 24/12/2026, chủ bấm nút trả lời «Theo khuyến nghị» cho ba câu của bản nghiên cứu; người chép bản nghiên cứu hiểu là: tiền khách lẻ trả đối tác ra khỏi sổ của Công ty; sổ ghi «đối tác nợ» ở bước chốt như cũ («Cách Chốt»); đơn huỷ mà khách đã đưa cọc cho đối tác thì lúc này không đòi khoản cọc đó.
  - Tối 24/12/2026: «thực hiện tiếp các công việc khác ở những phien song song cho tới khi hoàn thành, mục tiêu cao n hất chỉ có 1.  tách luồng tính toán công nợ của công ty Tour đảo với đôi tác, và của đối tác với khách hàng, trong đó không theo dõi công nợ của đối tác với khách hàng (mà chỉ hỗ trợ lập phiếu thu mà thôi)».
  - 25/12/2026: «ok theo khuyến nghị» (dòng Trạng thái); «cho phép» (gạch «Xây trên lỗ đang hở»).
- **Đặc tả:** `docs/superpowers/specs/2026-12-24-tach-hai-luong-de-xuat/B-so-chi-ghi-luong-a.md` (ADR này chép mục 1 đến 9 của bản đó). Trang ghép của cả lượt: `docs/superpowers/specs/2026-12-24-tach-hai-luong-de-xuat/TRANG-GHEP.md`; chỗ nào bản đề xuất nói khác trang ghép thì trang ghép thắng. Các phần **không chép vào đây, vẫn nằm ở bản đề xuất**: mục 10 «Cho người thi công» (tệp và dòng mã, năm bước của migration, bất biến, sổ vàng, bài kiểm), mục 11 «Giao diện với đề xuất A và C», mục 12 «Điều chưa kiểm, điều chưa chắc», mục 13 «Vòng kiểm». Bản giao cho phiên trên máy của chủ: `docs/superpowers/plans/2026-12-24-tach-hai-luong-ban-giao.md`.
- **Loại:** việc lớn (tiền, dữ liệu). Có **một migration, chung một tệp với ADR-0284**; mọi bước là thêm, hoặc đổi chỉ cho đơn mang dấu luật mới; không sửa dòng dữ liệu nào có sẵn. Không ô quyền nào đổi, không module mới.
- **Cửa:** hai chiều với đơn chưa xác nhận (Quản trị hệ thống dừng mốc bắt đầu, không cần phát hành lại); **một chiều với đơn đã mang dấu luật mới** (mục «Hệ quả», phần cửa và cách lùi).
- **Xây trên lỗ đang hở: HC-5.19 và HC-4.2** — có lời cho phép của chủ ngày 25/12/2026. Phiên điều phối hỏi: «Phần tách sổ và phiếu thu phải đổi cấu trúc dữ liệu. Dự án còn hai việc an toàn chưa xong: chưa diễn tập khôi phục dữ liệu đầy đủ, và việc sửa sổ chưa buộc có người thứ hai duyệt. […] Bạn cho phép viết mã phần tách sổ và phiếu thu dù hai việc an toàn đó còn mở chứ?». Chủ trả lời nguyên văn: **«cho phép»**. Chủ không gõ mã hai mục (câu hỏi tả hai mục bằng lời thường); người chép ghi đúng như vậy và hiểu là cho phép xây ADR-0283, ADR-0284 trên hai mục HC-5.19, HC-4.2 của sổ hạn. Lý do người chép ghi theo nội dung ADR: migration chỉ thêm (một cột dấu trên `orders`, một bảng mốc, hai mã loại dòng, trigger), không sửa dòng dữ liệu cũ (HC-5.19); hai loại dòng sổ mới do lệnh chốt của máy sinh, sửa số sau chốt vẫn đi đường yêu cầu điều chỉnh có người thứ hai duyệt, riêng nút «Công ty trả» là lệnh một người ghi với trần là số Công ty đang nợ theo sổ (HC-4.2). Hạn của hai mục không đổi. Khoá cho phép ở `docs/quyen-hoan.json` **chưa ghi ở lần chép này**: phiên thi công ghi khi số ADR đã chốt, theo khuôn các lần trước.
  - **Tiền đề cứng ngoài hai mục trên:** lỗ L1 (người của tổ chức đối tác tự ghi «Tôi thu» đang được tính là tiền đã về Tour Đảo; mức cao) vá trước, rồi ADR-0282, rồi ADR này. Đ2 đóng đường ghi của L1 cho đơn mang dấu luật mới; đơn cũ vẫn cần bản vá.
- **Quan hệ với ADR cũ** (chỉ áp cho đơn mang dấu luật mới; đơn dấu 0 giữ nguyên):
  - **Thay** ADR-0079 điều 3 (dẫn ADR-0026 điều 4: «mọi đồng khách trả, ai cầm thì người đó có dòng tiền đang giữ hộ nợ Tour Đảo […] kể cả […] đại lý tự thu cọc»): phía đối tác không có dòng (Đ2); nhân viên, quầy giữ.
  - **Thay** ADR-0079 điều 2 (C1 = A), điều 6 («`HOA_HONG`… Tour Đảo nợ người hưởng»): cặp dòng của Đ5, gần phương án B từng trình; `GIA_VON` giữ.
  - **Thay lời chủ 1/10** (U3, nguồn của ADR-0079, 0080): vế «bù trừ hoa hồng với tiền đại lý đang giữ» hết; vế «đơn 'Đã giao' thì sổ ghi ngay ai nợ ai» **giữ**.
  - **Sửa** ADR-0025 điều 3, 7 (điều 3 (d): «**Đã thu = phải thu**»), ADR-0088 đ1 đến đ5, đ9 (lệnh «Thay lần thu»), ADR-0116 (hoàn sau Đã giao qua phân định): Đ6, Đ8; sau chốt: từ chối (Đ9).
  - **Thay** ADR-0182 Đ2 mục 9 (chủ chọn b1, 12/11: «Khách đã trả bạn **X ₫**»; «**Không thêm loại dòng sổ mới.**»): bỏ dòng khai, thêm hai loại dòng; gần phương án (b2) đã loại, chủ đổi bằng lời 24/12.
  - **Sửa** ADR-0246 Đ3 gạch 2, 4, 5 và Đ4 («một lần bấm này công nhận luôn rằng khách đã trả đối tác»): bỏ; ai ghi thay, biên lai, tách người: giữ.
  - **Sửa** ADR-0132, 0159, 0197, 0274, 0275 (lời khai, ô cọc, ô trả trước thành khoản thu, dòng giữ hộ): không vào sổ (ADR-0284 định nơi lưu); ADR-0132 giữ cho tiền tại quầy.
  - **Bỏ** ADR-0279 Đ1 mục 4 đến 8 («máy chủ tự thêm một khoản thu X»).
  - **Sửa** ADR-0280 Đ1 mục 3, 9 và Đ3 mục 5 («kể cả «cọc trả sau còn ở tay đại lý»»; hai nhóm đơn): Đ6, Đ12; bài soát R-BIL-13 đổi (mục 10 của bản đề xuất).
  - **Thay lời chủ 12/11** («Chặn tới khi nộp»: cọc trả sau ở tay đối tác thì chưa chốt): thôi áp (Đ6, câu 1).
  - **Sửa** ADR-0089 đ6, đ11, đ12 và lời chủ 2/10 («**Đơn của đối tác mà đại lý cầm cọc** […] **mặc định trừ vào kỳ đối soát** đại lý»): không đòi (chủ chọn 24/12); chuyển cọc: Đ2 lệnh (3).
  - **Sửa** ADR-0281 Đ2 mục 2, 6 và Đ3 mục 4 («**Không dựng nút «công ty trả»** ở lần này»): Đ10, Đ11; Đ1 và phần còn lại của Đ3 của ADR-0281 giữ.
  - **Siết** ADR-0251 Q1 mục 4 (đổi khách «sang bên đặt không phải đối tác bị từ chối»; mã đang hẹp, chỉ chặn đơn có phí): đơn dấu 1 chặn cả khi không có phí (Đ1).
  - **Sửa** ADR-0178, 0225 (công tắc kênh thu; chỉ thu hộ tiền mặt; đọc từ mã: tài khoản Đối tác khai được «Công ty thu» tiền mặt khi công tắc Bật): đơn dấu 1 từ chối (Đ2).
  - **ADR-0183 (proposed)**, cả văn bản (ô cọc, «Thu hộ đối tác»): ADR này không dựa vào; ADR-0284 Đ10 đề nghị rút.
  - **Mức đã đọc.** Người soạn ghi đã đọc trọn phần quyết định của mười một ADR được giao; riêng ADR-0025, 0026, 0116, 0132, 0159, 0197, 0274 «chỉ biết qua phần dẫn lại; phải đọc trọn trước khi chép thành ADR», và ADR-0178, 0218, 0225 chưa đọc trọn. Người chép (25/12/2026) đã tìm lại các câu trích trên trong tệp ADR gốc và đối chiếu số điều theo cấu trúc tệp, **chưa đọc trọn** các ADR đó; phiên thi công đọc trọn trước khi viết mã phần chạm từng ADR.

## Bối cảnh

Hôm nay, ở đơn của đối tác, sổ của Công ty ghi cả tiền khách lẻ trả cho đối tác: thành khoản thu, thành dòng «đối tác đang giữ», và hoa hồng thành một dòng lúc chốt. Đối tác muốn bấm «Đã chuyển tiền» thì phải khai «Khách đã trả bạn … ₫». Với đơn mẫu (bán lẻ 1.050.000 ₫, giá đại lý 997.500 ₫, khách trả trước cho đối tác 500.000 ₫), sổ của đơn hôm nay ghi lần lượt 0; đang giữ 500.000; 1.050.000; 52.500; 0.

Mục tiêu chủ nêu 24/12: tách hai luồng, không theo dõi nợ giữa đối tác và khách. ADR-0279, 0280, 0281 đã đưa các màn về một số (số đối tác nợ Tour Đảo) nhưng giữ mô hình sổ. ADR-0282 đưa cửa mở vé và hạn mức về cùng số đó. ADR này đổi cách ghi sổ cho đơn xác nhận từ một mốc bắt đầu; ADR-0284 định nơi lưu và cách dùng hai con số của khách.

## Quyết định

Số Đ giữ đúng như bản đề xuất. «Đơn dấu 1» = đơn mang dấu luật mới (Đ1); Đ2 đến Đ13 chỉ nói về đơn này. «Dòng nghĩa vụ», «dòng thu hộ» = hai loại dòng sổ mới. Câu nào bản đề xuất để ở mục «Câu hỏi cho chủ» thì ở đây đã ghi phương án chủ duyệt theo khuyến nghị. Tên cột, tên bảng mốc, mã loại dòng viết dưới đây là tên đề nghị của người soạn.

- **Đ1. Dấu theo đơn.** Cột mới `orders.agent_ledger_basis`; câu xác nhận ghi một lần, không đổi sau đó: 1 khi bên đặt là «đối tác trả phí» (dùng lại vị từ của dấu phí đưa đón) và ngày xác nhận (giờ Việt Nam) từ **mốc bắt đầu** trở đi; còn lại 0. Mốc bắt đầu là dữ liệu có ngày hiệu lực: một bảng chỉ-thêm của `billing` (tên đề nghị `bil_ledger_basis_start`, khuôn `prc_transfer_fee_start`); dòng mới nhất là hiện hành; chưa có dòng, hoặc dòng mới nhất để trống ngày, thì không đơn mới nào theo luật mới. Chỉ Quản trị hệ thống đặt, qua ô sẵn có `settings.ops`; ngày có giá trị thì không trước hôm đặt; muốn dừng thì thêm một dòng để trống ngày (như khuôn), đơn đã mang dấu 1 không đổi. Gốc lắp ráp tiêm mốc vào câu xác nhận. Đơn «Khách lẻ» và đơn xác nhận trước mốc giữ luật cũ. Mọi nơi đọc hỏi một hàm thuần; với nháp, hàm trả lời theo bên đặt hiện tại **và mốc** (hôm nay, giờ Việt Nam, từ mốc trở đi; máy chủ cấp mốc kèm dữ liệu đơn), nên chưa đặt mốc thì không nháp nào hiện theo luật mới. **Đổi bên đặt sau xác nhận:** đơn dấu 1 chỉ đổi được sang hồ sơ cũng là «đối tác trả phí», có phí đưa đón hay không; khác thì từ chối bằng câu rõ.
- **Đ2. Tiền khách trả phía đối tác không vào sổ:** không khoản thu, không dòng giữ hộ, không dấu chờ đối chiếu. «Phía đối tác» (một hàm, ba ADR dùng chung) có hai vế: khoản thu của đơn dấu 1 bị từ chối khi (1) người **thu** là bên đặt, hoặc (2) người **ghi** là tài khoản giữ quyền Đối tác, bất kể chọn người thu nào (kể cả «Công ty thu», «khách trả tại quầy»). Hệ quả: tiền khách trả tại quầy do văn phòng hoặc quầy ghi (hôm nay tài khoản Đối tác vốn không khai được); «Công ty thu» tiền mặt thì hôm nay khai được, nay thôi. Tài khoản vừa là nhân viên vừa giữ quyền Đối tác tính là phía đối tác theo vế (2).
  - **Số «khách đã trả, đã đặt cọc cho đối tác» khai trên đơn:** đơn **vẫn xác nhận bình thường**; lô xác nhận không sinh khoản thu, không sinh dòng sổ, không cổng nào của `billing` chạy vì số đó. Số ở lại trên đơn (nơi lưu, luật sửa: ADR-0284); không đường nào của `billing` đọc nó.
  - **Ba lệnh bị từ chối bằng câu rõ** khi người thu, người giữ là phía đối tác: (1) «Nhập khoản thu»; (2) «Sửa khoản thu đã ghi»; (3) «Chuyển tiền sang đơn mới». Lệnh (3) còn bị từ chối khi đơn nhận có số «khách đã trả đối tác» lớn hơn 0 (ADR-0284 thêm; gốc lắp ráp tiêm, `billing` không tự đọc cột). Câu từ chối dùng chữ ở Đ11 của ADR-0284.
  - **Ba đường ghi không còn:** (4) khoản khai kèm lệnh nộp tiền; (5) lô «công nhận lời khai» khi xác nhận khoản nộp; (6) khoản máy tự ghi ở bước chốt.
  - **(7) Lớp cơ sở dữ liệu:** không nhận khoản thu vai bên đặt, dòng giữ hộ của bên đặt, dòng hoa hồng, dòng giảm giá bên đặt chịu.
- **Đ3. Lệnh nộp tiền** («Đã chuyển tiền», văn phòng ghi thay) chỉ gồm số tiền, ngày chuyển, biên lai; trần vẫn là Công nợ còn lại trừ khoản đang chờ. Xác nhận: sổ có đúng một dòng nộp mang dấu «nộp theo công nợ đại lý». Từ chối: sổ không còn gì. Form «Đã chuyển tiền» do ADR này đổi; đơn dấu 0 giữ form cũ.
- **Đ4. Trước bước chốt**, sổ của bên đặt chỉ có dòng phí đưa đón (như hôm nay) và dòng nộp («Nộp trước»). Số nợ đọc từ hàm «Công nợ đại lý», công thức không đổi: Đã thu = tiền phía Tour Đảo đã nhận của khách + tiền đối tác đã nộp.
- **Đ5. Bước chốt ghi thẳng**, cùng lô với phiếu chốt: (a) dòng nghĩa vụ, bên đặt nợ Công ty, bằng tổng giá đại lý (cùng hàm của Phiếu công nợ); (b) dòng thu hộ, Công ty nợ bên đặt, bằng đúng phần «tiền phía Tour Đảo đã nhận của khách» mà hàm «Công nợ đại lý» tính sát trước lô (Đã thu trừ tiền đối tác đã nộp), nếu lớn hơn 0; (c) dòng giá vốn như cũ. Không dòng hoa hồng, giảm giá bên đặt chịu, khoản máy ghi. Vì dựng như vậy, sau lô số dư sổ của bên đặt luôn bằng Công nợ còn lại đọc sát trước lô. Chỉ dòng thu hộ được làm sổ đổi dấu (Công ty nợ lại đối tác).
  - **Đã chốt (câu 3):** tên trên màn của dòng nghĩa vụ là **«Đối tác phải trả theo giá đại lý»**; của dòng thu hộ là **«Tour Đảo đã thu hộ»**.
- **Đ6. Điều kiện bấm bước chốt.** Giữ: tới ngày đi, bản chụp hoa hồng đủ và ghi đúng bên đặt, không còn khoản chờ Kế toán xác nhận hay chưa rõ người thu, Công nợ còn lại ≤ 0.
  - **Siết một:** còn khoản thu nào của đơn chưa được tính vào «Đã thu» thì chưa chốt («Công ty thu» tiền mặt chờ Kế toán xác nhận; cọc chuyển từ đơn huỷ mà người giữ chưa nộp). Lý do: sau chốt số đọc từ sổ (Đ7), tiền nằm ngoài dòng thu hộ sẽ không được trừ cho đối tác.
  - **Siết hai (đã chốt: câu 4, phương án a):** số «còn phải thu hộ» R lớn hơn 0 thì chưa chốt, tới khi ghi đủ khoản thu hộ hoặc số nhờ thu hộ được hạ (có nhật ký). R là **một luật cho cả ba ADR**, do hàm thuần dùng chung của ADR-0284 tính (số nhỏ hơn giữa phần khách còn phải trả ở phần Tour Đảo và số nhờ thu hộ trừ tiền mặt phía Tour Đảo đã ghi thu, không âm), gốc lắp ráp tiêm vào lệnh chốt; ADR này không tự so hai số; hàm «Công nợ đại lý», cửa mở vé, hạn mức không đọc hai số của khách. Ai hạ được số nhờ thu hộ: bản đề xuất và trang ghép ghi «người lập đơn, người phụ trách, Quản trị, Quản trị hệ thống hạ được; Kế toán không hạ được (không giữ quyền sửa đơn)». Người chép ghi: ADR-0284 Đ4 mục 3 và Đ6 mục 5 là nơi định ai sửa, theo ô `order.modify` đang có (không ô quyền nào đổi); ở đó «người phụ trách» chỉ gồm Bán hàng đang là người phụ trách, hướng dẫn viên không sửa được số này. Hai chỗ viết lệch nhau ở chữ «người phụ trách»; đọc theo ADR-0284.
  - **Bỏ hai (đã chốt: câu 1, phương án a):** ở đơn luật mới bỏ cả hai điều kiện thuộc về tiền của khách, «cọc trả sau còn ở tay đối tác» (lời chủ 12/11; sổ không còn dữ liệu để xét) và «khách trả dư» (phải đọc giá bán lẻ). Bước chốt chỉ xét nợ với Tour Đảo. Cái giá: phía Tour Đảo lỡ thu quá giá bán lẻ thì phần dư thành «Tour Đảo nợ lại đối tác»; sau chốt không còn lệnh ghi hoàn tiền cho khách (Đ9).
- **Đ7. Sau bước chốt, số của đơn đọc từ sổ:** hàm «Công nợ đại lý» vẫn là cửa duy nhất, trả Công nợ còn lại = số dư sổ giữa bên đặt và Công ty (không tính dòng phân định). Phiếu sau chốt vẫn cộng đúng: Tổng công nợ (dòng nghĩa vụ ròng + phí) − Đã thu (thu hộ ròng + tiền đối tác đã nộp) + một dòng mới «đã trả lại đối tác» = Công nợ còn lại. Lý do: công thức hôm nay không đổi số khi Công ty trả lại đối tác (ví dụ 3.3).
  - **Đã chốt (câu 3):** dòng mới trên Phiếu sau chốt tên là **«Tour Đảo đã trả lại đối tác»**.
- **Đ8. «Hoàn thành»** bấm được khi không bên nào còn nợ Công ty ở đơn theo sổ; bỏ vế «đã thu bán lẻ bằng phải thu». Khoản Công ty còn nợ không chặn.
- **Đ9. Lệnh sau bước chốt (phương án nhỏ nhất).** Sửa mức hoa hồng, số đối tác phải trả, số đã thu hộ: yêu cầu điều chỉnh có người thứ hai duyệt, trên hai loại dòng mới; loại «Hoa hồng», «Giảm giá bên đặt chịu» bị từ chối. «Sửa khoản thu đã ghi», hoàn tiền cho khách, «Phân định trách nhiệm»: từ chối bằng câu rõ (trước bước chốt vẫn chạy như hôm nay); «Nhập khoản thu» sau bước chốt vẫn bị từ chối như hôm nay. Hệ quả: sau chốt không còn lệnh ghi hoàn tiền cho khách; điều chỉnh sổ không đổi khoản thu, nên biên nhận và số hướng dẫn viên cần thu (ADR-0284) sai mãi ở ca đó. Ghi nợ cho bên gây lỗi ở đơn đã chốt: **để sau**, vì luật phân định dựa trên «đã thu bán lẻ bằng phải thu».
- **Đ10. Trả lại phần Tour Đảo nợ đối tác.**
  - **Đã chốt (câu 2, phương án a):** nút «Công ty trả» cho phần sổ ghi Công ty nợ thật (sau bước chốt, hoặc ở đơn huỷ); trước bước chốt tiền nộp dư chỉ trả qua yêu cầu điều chỉnh hai người. Cái giá: bớt khách sau khi nộp thì đối tác chờ tới ngày đi.
  - Nút nằm ở trang chi tiết một bên của Sổ công nợ, theo từng đơn của nhóm «Công ty nợ bên này»; lệnh đã có, ô quyền không đổi, trần là số Công ty đang nợ theo sổ. «Nộp trước» không trả bằng nút (giữ ADR-0281), thêm lớp cơ sở dữ liệu. Bù sang đơn khác: **để sau** (quyết định đối soát riêng).
- **Đ11. Sổ công nợ, bảng kiểm khoá tháng.** Đơn dấu 1 không nằm ở nhóm «đang giữ»: số dương theo sổ (phí chưa nộp, nợ tăng sau chốt) vào nhóm riêng; số âm trước chốt là «Nộp trước», sau chốt hoặc ở đơn huỷ là «Công ty nợ». Cộng theo từng đơn, không bù với đơn luật cũ của cùng đối tác. Bảng kiểm khoá tháng tách «Nộp trước» khỏi «Số dư». Câu chặn xoá hồ sơ giữ nguyên.
  - **Đã chốt (câu 3):** nhóm số dương của đơn luật mới tên là **«Đối tác nợ theo sổ»**.
- **Đ12. Hai nhóm đơn còn theo luật bán lẻ.** Đơn dấu 0 giữ như hôm nay, không kẹt thêm. Đơn dấu 1 **luôn theo công nợ đại lý**: bước chốt, trang đơn và trần khoản nộp không hỏi điều kiện kênh thu nữa (hôm nay nhóm «dấu Tắt, người lập khác bên đặt» bị trả về luật bán lẻ, khoản nộp vướng trần cũ). Bản chụp ghi bên được hưởng khác bên đặt: thêm một lý do chặn riêng ở bước chốt, Kế toán xử lý; hôm nay không có lý do đó, đơn rơi về «Còn thiếu» theo giá bán lẻ.
  - **Đã chốt (câu 3):** câu chặn là **«Hoa hồng của đơn đang ghi cho bên khác bên đặt — Kế toán lấy lại hoa hồng theo bảng mức.»**
- **Đ13. Đơn huỷ.** Không đòi khoản khách đã đưa đối tác. Phần đối tác đã nộp thành «Công ty nợ», trả bằng nút. Tiền phía Tour Đảo đã thu của khách giữ luật đơn huỷ hiện có.
- **Đ14.** Một bản phát hành (cùng ADR-0284); đơn đang mở theo lối (a): đơn đã xác nhận giữ luật cũ tới khi xong (mục «Hệ quả», phần chuyển tiếp).

Năm chữ của câu 3 vào bảng tham chiếu (Hiến chương 5.27, ADR-0167).

### Phương án đã cân nhắc, không chọn

- Câu 1 (b), bỏ điều kiện cọc, giữ «khách trả dư»: Tour Đảo không cầm tiền thừa của khách qua bước chốt, nhưng bước chốt còn đọc giá bán lẻ.
- Câu 1, giữ điều kiện cọc: không làm được, sổ không còn ghi cọc ở tay đối tác.
- Câu 2 (b), như (a) và thêm trả ngay trước bước chốt phần nộp vượt số nợ hiện hành: trả sớm, nhưng trần này chỉ máy chủ canh.
- Câu 2 (c), chưa dựng nút, mọi lần trả lại cần hai người: không lệnh trả tiền nào một người ghi, nhưng chậm ở ca thu hộ dư, huỷ sau khi nộp.
- Câu 3, chữ khác: dòng nghĩa vụ «Tiền dịch vụ theo giá đại lý», «Mua theo giá đại lý» (gợi mua đi bán lại; nên hỏi Kế toán); dòng thu hộ «Tiền khách trả qua Tour Đảo», «Tour Đảo thu của khách»; nhóm số dương «Phải trả đã ghi sổ», hoặc để chung «đang giữ»; dòng trên Phiếu «Công ty đã trả lại», «Đã hoàn lại đối tác».
- Câu 4 (b), chỉ cảnh báo rồi cho chốt: không cửa nào của luồng A bị chặn bởi số của đối tác, nhưng bấm vội thì tiền mặt nằm ngoài sổ; sửa cần hai người và vẫn không có dòng «hướng dẫn viên đang giữ».
- Câu 4 (c), cho ghi khoản thu hộ sau bước chốt, máy tự thêm dòng sổ: không ai bị chặn, nhưng thêm một đường ghi sau chốt, việc lớn hơn.
- Tách phần sổ và phần chốt thành hai bản phát hành: bản đầu chưa đặt được lớp (7) của Đ2; mỗi lần chốt máy lại ghi «khách đã trả đối tác» bằng cả giá bán lẻ; sinh một dạng dữ liệu thứ ba phải đọc mãi.
- Dời mốc ghi nợ về lúc xác nhận đơn: chủ đã chọn giữ ở bước chốt («Cách Chốt», 24/12).

## Hệ quả

**Được.** Đối tác không phải khai số của khách mới trả được tiền. Sau bước chốt, Sổ công nợ và Phiếu công nợ là một số.

**Mất.** (a) Trước bước chốt, Sổ công nợ vẫn không ghi đối tác đang nợ; xem ở Phiếu công nợ và thẻ «Đối tác nợ». (b) Đơn luật mới đã chốt: sửa khoản thu, hoàn tiền cho khách, phân định trách nhiệm tạm bị từ chối, phải đi yêu cầu điều chỉnh hai người; khi đó biên nhận của khách và số hướng dẫn viên cần thu không sửa theo được. (c) Thôi chặn bước chốt vì «cọc còn ở tay đối tác» (lời chủ 12/11). (d) Đơn xác nhận trước ngày bắt đầu chạy luật cũ tới khi xong. (e) Ở đơn luật mới, tài khoản Đối tác không tự ghi được khoản thu nào, kể cả «Công ty thu» tiền mặt.

### Điều chủ chấp nhận khi duyệt

Chép đúng mục 1 của trang ghép, khối «Điều cần chủ chấp nhận rõ khi duyệt» (mỗi điều là một cái giá đã nằm trong phần quyết định), phần «Chung» và phần «Của B»; số điều giữ như trang ghép.

*Chung*

1. **Thay lời chủ cũ:** 12/11 «chặn bước chốt tới khi đối tác nộp cọc» (B); 2/10 «cọc đơn huỷ là tiền của Công ty, trừ vào đối soát» cho phía đối tác (C; chủ đã chọn 24/12); 11/11 đối tác không tự huỷ đơn trả sau còn cọc (C); 17/12 ô «khách đã trả» ẩn khi chọn «Trả lúc check-in» (C).
2. **Vài luật chỉ máy chủ canh**, cơ sở dữ liệu không tự chặn (lệch Hiến chương 5.1): hai cửa của A; số tiền của hai loại dòng sổ mới và trần khoản nộp của B; trần hai số của khách của C.
3. **Cửa một chiều:** đơn đã xác nhận theo luật mới không quay về luật cũ; sau khi có đơn luật mới đầu tiên, lùi bản là sửa tiến (cả A).
4. **Một bản lớn** cho B cùng C (lệch nguyên tắc «từng bước nhỏ»): tách đôi thì ở giữa bước chốt kiểu cũ vẫn ghi cả giá bán lẻ vào sổ.
5. **Xây khi việc an toàn còn mở:** HC-5.19 (diễn tập khôi phục dữ liệu), HC-4.2 (điều chỉnh sổ cần người thứ hai): cần một câu cho phép. Lỗi «Tôi thu» phải vá và phát hành trước; nếu chưa thì phải có mục trong sổ hạn (`docs/quyen-hoan.json`) với người chịu trách nhiệm và hạn do chủ định.
6. **Nên hỏi Kế toán bằng văn bản trước khi viết mã:** chứng từ, thuế khi sổ ghi «đối tác trả theo giá đại lý» thay cho «hưởng hoa hồng»; cách trả lại đối tác ngoài đời; ba ca vé bị siết của A; tiền mặt đang chờ Kế toán có tính là hướng dẫn viên đã thu không.

*Của B*

10. Thêm một điều kiện chặn bước chốt: còn khoản thu chưa được tính là Tour Đảo đã nhận thì chưa chốt.
11. Đơn luật mới không đổi được bên đặt sang hồ sơ chỉ là «Khách lẻ».
12. Đơn luật mới luôn xét theo nợ với Tour Đảo, kể cả nhóm «người lập khác bên đặt» mà quyết định 0280 để theo luật bán lẻ.
13. Đơn luật mới đã qua bước chốt: «Nhập khoản thu», sửa khoản thu, hoàn tiền cho khách, phân định trách nhiệm bị từ chối; sửa số chỉ còn đường yêu cầu điều chỉnh hai người; biên nhận của khách khi đó không sửa theo được.
14. Ngày bắt đầu luật mới do Quản trị hệ thống đặt, không đặt lùi về trước; thêm một bảng cài đặt nhỏ, chỉ-thêm.
15. Tài khoản Đối tác thôi khai được «Công ty thu» ở đơn luật mới (hôm nay khai được).

15a. Thêm một lý do chặn bước chốt: hoa hồng của đơn đang ghi cho bên khác bên đặt.

Người chép ghi: câu cho phép của điều 5 chủ đã trả lời «cho phép» ngày 25/12/2026 (gạch «Xây trên lỗ đang hở»). Vế sổ hạn cho lỗi «Tôi thu» của điều 5 còn chờ chủ định hạn và người chịu trách nhiệm.

### Cửa và cách lùi

- **Hai chiều với đơn chưa xác nhận:** Quản trị hệ thống thêm một dòng mốc để trống ngày (dừng), không cần phát hành lại; đơn xác nhận sau đó mang dấu 0, chạy luật cũ.
- **Một chiều với đơn đã mang dấu 1:** dấu không đổi được, sổ chỉ-thêm, đường đọc hai loại dòng mới phải giữ mãi.
- **Phát hành lại bản cũ khi đã có đơn dấu 1: không dùng được cho các đơn đó, chỉ sửa tiến.** Trigger của Đ2 vẫn nằm ở cơ sở dữ liệu sau khi lùi mã. Bản cũ bấm bước chốt sẽ chèn khoản máy ghi và dòng hoa hồng (`src/modules/billing/service.ts:794-797`, `:785`), cả lô bị huỷ; lệnh nộp tiền kèm «Khách đã trả bạn» cũng bị chặn. Đơn dấu 1 chỉ nộp tiền và chốt được bằng bản mới. Đơn đã chốt kiểu mới thì bản cũ đọc sai và không «Hoàn thành» được (suy từ đọc mã, chưa chạy).

### Chuyển tiếp và thứ tự phát hành

- **Thứ tự cứng (người điều phối quyết):** vá lỗ L1 trước (việc riêng, vì mã lệch ADR-0182 Đ1 mục 6) → ADR-0282 áp **một luật cho cả ba nhóm đơn**, kể cả đơn do người của tổ chức đối tác lập → ADR này cùng ADR-0284. Nếu ADR-0282 giữ cửa cũ cho nhóm đó thì đơn dấu 1 của họ khoá vé mãi: cửa cũ đòi sổ bán lẻ thu đủ (`src/modules/billing/dat-coc.ts:94-100`). ADR này và phần tối thiểu của ADR-0284 lên **cùng một bản**: thiếu ADR-0284 thì số «cần thu» của hướng dẫn viên ở đơn dấu 1 thành cả giá bán lẻ, dễ thu trùng.
- **Một bản cho cả phần sổ và phần chốt.** Cái giá: bản lớn hơn. Giảm rủi ro: thi công và kiểm theo hai lát; thử năm ví dụ ở cơ sở dữ liệu tạm, không thử trên bản thật (đơn xác nhận sau mốc là một chiều); phát hành khi chưa có mốc, rồi đặt mốc là ngày đầu tháng kế tiếp (mốc không đặt lùi được).
- **Đơn đang mở: lối (a)** của bản nghiên cứu mục 14, đơn đã xác nhận giữ luật cũ tới khi xong. Lý do: không sửa dòng dữ liệu nào. Cái giá: các đơn đó vẫn có dòng «Khách đã trả bạn».
- **Số liệu phải đọc từ bản chạy thật trước khi phát hành** (lệnh chỉ đọc, phiên trên máy của chủ): số đơn đã xác nhận chưa chốt, theo ngày đi trước và sau ngày phát hành, ngày đi xa nhất; trong đó số đơn có khoản thu hoặc dòng giữ hộ của bên đặt, có khoản nộp đang chờ, có tiền phía Tour Đảo thu hộ; số đơn thuộc hai nhóm của ADR-0280 Đ1 mục 9. Trình chủ số liệu thật; chủ quyết giữ lối (a) hay đổi sang lối (c) của cùng mục đó (đơn đang mở chưa có dòng sổ nào của phía đối tác thì chuyển sang luật mới).

## Đối chiếu

- **Theo Oracle** (`docs/Ref/Oracle-crm-triet-ly-va-checklist.md`): mỗi số tiền một hàm (Oracle 1): Đ4, Đ7 giữ một cửa đọc. Một lệnh, một lô (Oracle 2): hai dòng mới nằm trong lô chốt. Luật sát dữ liệu (Oracle 3): dấu của đơn, việc cấm dòng phía đối tác, chiều của dòng mới có trigger; nhưng **số tiền** của dòng nghĩa vụ và trần khoản nộp chỉ canh ở mã cộng kiểm định kỳ (dòng thu hộ có lưới ở phiếu chốt). Điều hay đổi là dữ liệu có ngày hiệu lực (Oracle 5): mốc bắt đầu.
- **Theo MWG** (`docs/Ref/MWG-5-tru-cot.md`): một sự thật (T1, T2); đối tác không còn phải khai số của khách (T3). Từng bước nhỏ, quy trình ngoài đời trước (T4): **lệch**, vì gộp phần sổ và phần chốt vào một bản; cần Kế toán xác nhận bằng văn bản cách trả lại đối tác trước khi thi công. Một bảng mốc nhỏ, không module mới.
- **Kernel 18** (`docs/kernel-18.md`): chạm dòng 9, 10, 13; dòng 6 qua ADR-0284. Tờ khai sửa dòng 10, 13 cùng lần lưu thi công.
- **Hiến chương** (`docs/ARCHITECTURE.md` Phần I): 1.1 (đối tác không giữ tiền của Tour Đảo, họ nợ Tour Đảo); 4.2; 4.3 (một sổ: giữ); 5.1 (lệch nêu trên, cùng loại đã duyệt ở ADR-0079 điều 6, ADR-0280 Đ3 mục 3); 5.4 (một cửa, hai quãng trước và sau chốt); 5.6; 5.17 (ca sổ vàng mới phải được xác nhận trước khi nhận mã); 5.23.
- **Chọn:** Cách Chốt, ghi thẳng, theo dấu từng đơn. Lỗi thật nó chặn: tiền khách bị ghi thành nợ của đối tác; đối tác phải khai «khách đã trả» mới nộp được. **Chỗ lệch chủ đã chấp nhận khi duyệt:** (1) Hiến chương 5.1 cho hai con số trên; (2) MWG T4; (3) thay lời chủ 12/11; (4) ba lệnh sửa sai sau chốt tạm đóng; (5) theo câu 4 (a), bước chốt nhận số «còn phải thu hộ», tính từ số của khách (điểm chạm thu hộ, không phải số nợ).

## Tiêu chí nghiệm thu (viết trước khi làm)

Chép mục 3 của bản đề xuất. **«Hàm thật»** = chạy hàm thuần của `src/modules/billing/rules.ts` ở `9418fd4d` (`soDuCap`, `nopTruocChoChot`, `tinhConLai`, `kiemQuyetToan`, `lyDoChuaHoanThanh`…), chưa chạy đường có cơ sở dữ liệu. **«Đi tay»** = cách ghi mới, chưa có mã.

**3.1 Đơn mẫu:** bán lẻ 1.050.000 ₫, mức 5 %, giá đại lý 997.500 ₫, khách trả trước cho đối tác 500.000 ₫.

| Lúc | Sổ ghi (bên đặt với Công ty) | Màn Sổ công nợ | Phiếu công nợ | Nguồn |
|---|---|---|---|---|
| 1. Xác nhận | không dòng | không có hàng | còn 997.500 | hàm thật |
| 2. Khách trả trước đối tác 500.000 | không dòng, không khoản thu | không có hàng | còn 997.500 | hàm thật |
| 3. Đối tác chuyển 997.500, Kế toán xác nhận | dòng nộp 997.500 | «Nộp trước 997.500 ₫» | còn 0 | hàm thật |
| 4. Bước chốt | thêm dòng nghĩa vụ 997.500; số dư 0 | không còn hàng | còn 0 | loại dòng đi tay, phép cộng hàm thật |
| 5. «Hoàn thành» | bấm được | | | hàm thật khi bỏ vế bán lẻ; để nguyên thì bị chặn (đã thu 0 ₫ khác phải thu 1.050.000 ₫) |

500.000 ₫ không ở cột nào.

**3.2 Ca có phí:** giá đại lý 900.000 ₫ + phí 50.000 ₫. Xác nhận: sổ +50.000 (phí), Phiếu còn 950.000. Nộp 950.000: sổ −900.000, «Nộp trước 900.000 ₫», Phiếu còn 0 (hàm thật). Chốt: thêm nghĩa vụ 900.000, sổ về 0 (đi tay).

**3.3 Hướng dẫn viên thu hộ (SV-PD-41):** đối tác nợ 950.000 ₫ (dịch vụ 1.000.000, hoa hồng 100.000, phí 50.000); hướng dẫn viên thu tiền mặt của khách 1.000.000 ₫.

| Lúc | Sổ của đối tác | Phiếu công nợ | Nguồn |
|---|---|---|---|
| Trước chốt | +50.000 (phí); hướng dẫn viên giữ 1.000.000 | Tour Đảo cần trả lại 50.000 | hàm thật |
| Bước chốt | + nghĩa vụ 900.000, + thu hộ 1.000.000 ⇒ **−50.000**, «Công ty nợ 50.000 ₫» | −50.000 | đi tay; khớp sổ vàng; thiếu dòng thu hộ ra +950.000 |
| «Công ty trả» 50.000 | 0 | Tổng 950.000 − Đã thu 1.000.000 + đã trả lại 50.000 = 0 (Đ7) | hàm thật: lệnh được nhận; công thức hôm nay vẫn ra −50.000 |
| «Hoàn thành» | chặn tới khi hướng dẫn viên nộp 1.000.000 | | hàm thật |

**3.4 Huỷ sau khi đối tác đã chuyển 997.500 ₫:** sổ −997.500; màn đổi từ «Nộp trước» sang «Công ty nợ 997.500 ₫»; đơn huỷ không có Phiếu; lệnh «Công ty trả» 997.500 được nhận (hàm thật). Tour Đảo không đòi 500.000 ₫ khách đưa đối tác.

**3.5 Bớt khách sau khi đã chuyển đủ** (đơn 3.1 có 2 khách, bớt còn 1; nợ mới 498.750 ₫): trước chốt sổ vẫn «Nộp trước 997.500 ₫», Phiếu ghi Tour Đảo cần trả lại 498.750; lệnh «Công ty trả» bị từ chối bằng câu của ADR-0281 (hàm thật), chỉ còn yêu cầu điều chỉnh. Bước chốt: thêm nghĩa vụ 498.750, sổ −498.750, «Công ty nợ 498.750 ₫», nút dùng được (dòng mới đi tay; trần hàm thật).

Kèm theo (mục 10 của bản đề xuất): mỗi trigger mới quan sát chặn thật một lần rồi ghi `docs/SO-HANG-RAO.md`; ca sổ vàng mới (năm ví dụ trên và các ca viết lại) chờ chủ hoặc Kế toán xác nhận từng đồng, ca cũ gắn nhãn luật cũ, giữ đáp án; một ca hồi quy cho đơn dấu 0; chốt bị chặn khi R > 0.

## Không làm

- Hai cửa lập riêng, module riêng cho luồng B; nơi lưu số khách trả đối tác, biên nhận, số hướng dẫn viên cần thu (ADR-0284).
- Cửa mở vé và hạn mức trả sau (ADR-0282).
- Đơn «Khách lẻ» do nhân viên lập (phần 2b): mang dấu 0, giữ nguyên.
- Dời mốc ghi nợ về lúc xác nhận; bù nợ giữa các đơn; một lần chuyển tiền cho nhiều đơn; chính sách phí huỷ; chuyển đơn đang mở sang luật mới; sửa dòng sổ cũ; bảng giá đại lý riêng; trần giảm giá cho khách.
- Ghi nợ cho bên gây lỗi ở đơn đã chốt (Đ9); bù phần Tour Đảo nợ sang đơn khác (Đ10).

## Trang ghép (CLAUDE.md §9)

Lượt duyệt 25/12/2026 gồm ba quyết định chạm tiền, dữ liệu (ADR-0282, 0283, 0284), đúng trần 3. Trang ghép chung: `docs/superpowers/specs/2026-12-24-tach-hai-luong-de-xuat/TRANG-GHEP.md`. Phần của ADR này:

- **Bảng chứa loại gì** (trang ghép mục 2):

| Bảng | Hôm nay | Sau ADR này |
|---|---|---|
| `orders` | có dấu phí đưa đón | thêm cột dấu luật sổ `agent_ledger_basis` (ghi một lần lúc xác nhận); cột «nhờ Tour Đảo thu hộ» thuộc ADR-0284 |
| Khoản thu (`bil_payment_receipt`) | mọi khoản khách trả, kể cả khách trả đối tác | đơn luật mới: chỉ còn khoản phía Tour Đảo và quầy nhà cung cấp thu |
| Dòng sổ (`bil_debt_line`) | tám loại; đối tác «đang giữ» tiền khách; hoa hồng lúc chốt | đơn luật mới: không dòng giữ hộ của bên đặt, không dòng hoa hồng; thêm hai loại ghi ở phiếu chốt (đối tác phải trả theo giá đại lý; Tour Đảo đã thu hộ) |
| Khoản nộp của đối tác | kèm lời khai «Khách đã trả bạn» | đơn luật mới: chỉ số tiền, ngày, biên lai |
| Bảng mốc bắt đầu (mới, tên đề nghị `bil_ledger_basis_start`) | chưa có | một bảng cài đặt chỉ-thêm: ngày bắt đầu luật mới |
| Bảng khác | | không đổi; không module mới |

- **Bản đồ quyền.** Không ô nào đổi giá trị, không ô mới. Đổi là nghĩa của các cửa sau (trang ghép mục 3, các dòng của bản B):

| Cửa hoặc chỗ trên màn | Ai | Hôm nay xét gì | Sau khi ghép |
|---|---|---|---|
| Nút «Đã chuyển tiền» | bên đặt; văn phòng ghi thay | buộc khai «Khách đã trả bạn» | không còn dòng khai |
| «Nhập khoản thu» | tài khoản giữ quyền Đối tác | ghi «Tôi thu», «Công ty thu» | đơn luật mới: máy chủ từ chối mọi khoản do tài khoản Đối tác ghi (lối vào trên màn do ADR-0284 bỏ) |
| Bước «Đối tác đã trả đủ» | hướng dẫn viên phụ trách, Kế toán, Quản trị | đối tác hết nợ; thêm cọc, khách trả dư | đối tác hết nợ; mọi khoản thu đã được tính; không còn tiền phải thu hộ chưa ghi (câu 4); hoa hồng ghi đúng bên đặt |
| «Hoàn thành» | như hôm nay | thu đủ giá bán lẻ và hết nợ gộp | không bên nào còn nợ Công ty |
| Sau bước chốt: sửa khoản thu, hoàn tiền cho khách, phân định trách nhiệm | như hôm nay | chạy theo luật bán lẻ | đơn luật mới: từ chối; còn yêu cầu điều chỉnh hai người |
| Nút «Công ty trả» | người giữ quyền ghi sổ | chưa có nút | có nút, trần là số Công ty đang nợ theo sổ |
| Đổi bên đặt sau xác nhận | như hôm nay | đổi được sang hồ sơ «Khách lẻ» | đơn luật mới: chỉ đổi sang đối tác khác |
| Huỷ đơn | như hôm nay | cọc ở tay đối tác là tiền của Công ty | đơn luật mới: số khách đã trả không phải tiền của Công ty; phần đối tác đã nộp thành «Công ty nợ» |
| Chuyển cọc từ đơn huỷ | Kế toán duyệt | chuyển được | vào đơn luật mới: từ chối khi người giữ là phía đối tác hoặc đơn nhận đã có số khách trả |
| Bảng kiểm khoá sổ tháng, màn Sổ công nợ | Kế toán | một cột «Số dư» | tách «Nộp trước»; đơn luật mới có nhóm riêng, không cộng lẫn đơn luật cũ |
| Đặt ngày bắt đầu luật mới | Quản trị hệ thống | chưa có | lệnh mới, ô quyền sẵn có (đề nghị `settings.ops`; phiên thi công kiểm lại ô này đang canh gì) |
| Thẻ «Đối tác nợ» (phần 1), mục «Công nợ với Tour Đảo» (phần 1b) | Kế toán; đối tác | đọc hàm «Công nợ đại lý» | không đổi; sau chốt hàm đọc từ sổ, cùng số |

- **Điều trang ghép định, dính ADR này** (trang ghép mục 4, thắng khi lệch): định nghĩa «khoản thu phía đối tác» hai vế, cả hai bị từ chối ngay lúc ghi ở đơn luật mới (điểm 1); ba con số, ba tên, không gộp, trong đó «Đã thu» của luồng A và dòng thu hộ lúc chốt chỉ gồm tiền đã về hoặc đã xác nhận, do ADR này định (điểm 2); số nợ không đọc số của khách, riêng lệnh chốt nhận con số «còn phải thu hộ» do gốc lắp ráp tiêm (điểm 3); form «Đã chuyển tiền» do ADR này đổi, máy chủ từ chối «Nhập khoản thu» do ADR này (điểm 4); một tệp đổi cơ sở dữ liệu chung với ADR-0284, mỗi trigger liệt kê cột của `orders` chỉ dựng lại một lần (điểm 5); số khai trên đơn lúc xác nhận không sinh khoản thu (điểm 6); chuyển cọc vào đơn luật mới (điểm 7); đường lùi (điểm 8); mốc bắt đầu là dữ liệu có ngày hiệu lực, không «thử một đơn trên bản thật» (điểm 9).
- **Chỗ chỉ lộ ra khi ghép** (trang ghép mục 5): G1 (đơn của tổ chức đối tác và cửa vé), G3 (chốt trước khi ghi khoản thu hộ: câu 4), G4 (sau chốt không còn lệnh ghi hoàn tiền cho khách: điều 13), G5 (cọc chuyển từ đơn huỷ có thể bị tính hai lần), G7 (đổi bên đặt sang «Khách lẻ»), G8 (một đối tác có cả đơn luật cũ và đơn luật mới: cộng theo từng đơn).
