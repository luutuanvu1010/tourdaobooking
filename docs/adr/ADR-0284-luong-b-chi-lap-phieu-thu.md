# ADR-0284 — Luồng B: Nền tảng không theo dõi nợ của khách với đối tác, chỉ hỗ trợ lập phiếu thu

- **Trạng thái:** **accepted 2026-12-25** — chủ dự án trả lời trong khung trò chuyện của phiên điều phối, nguyên văn: **«ok theo khuyến nghị»**, cho câu «Bạn duyệt tách A/B theo khuyến nghị chứ?». Ngay trước đó chủ gõ «tóm tắt phiên, quá dài tôi không hiểu; đơn giản tách 2 luồng A/B thôi mà»; phiên điều phối tóm tắt lại bằng lời thường (sau khi tách: sổ của Công ty chỉ ghi đối tác phải trả Tour Đảo bao nhiêu và đã trả bao nhiêu; tiền khách trả đối tác không vào sổ, đối tác tự ghi một con số để in phiếu thu; hoa hồng không còn là một dòng trên sổ; vé mở khi đối tác trả đủ cho Tour Đảo. Ba cái giá: đơn đã chạy theo cách mới không quay về cách cũ; số «khách đã trả» trên phiếu thu do đối tác tự ghi; sau khi chốt đơn muốn sửa khoản thu phải có hai người duyệt), và nói rõ «Trả lời «Duyệt theo khuyến nghị». Khi đó tôi lấy phương án khuyến nghị cho mọi câu hỏi nhỏ còn lại, không hỏi thêm». Người chép hiểu là: duyệt ba đề xuất A, B, C, mọi câu hỏi lấy phương án khuyến nghị; với bản này là câu 1 phương án (1) (giữ «Biên nhận»), câu 2 phương án (1), câu 3 phương án (2), và các chữ ở Đ11 theo cột khuyến nghị. AI ghi lại dòng này (chép từ dòng «Lời duyệt của chủ» ở đầu trang ghép; AI soạn, không tự duyệt).
  - **Điều chủ chưa nói rõ, có liên quan tới ADR này** (phiên thi công xin một câu trước khi làm phần tương ứng): (ii) câu giải thích trên Phiếu khi người của tổ chức đang cầm tiền (thuộc bản vá lỗi «Tôi thu»; hai phương án đã trình, chưa có khuyến nghị); (iii) hạn và người chịu trách nhiệm của mục sổ hạn cho lỗi «Tôi thu» nếu bản vá chưa phát hành ngay. Bản vá đó đi trước ADR-0282, ADR-0282 đi trước bản phát hành chung của ADR-0283 và ADR này. Điều (i), câu cho phép xây trên HC-5.19 và HC-4.2, đã có lời chủ: xem gạch «Xây trên lỗ đang hở».
  - Lời duyệt dựa trên bản tóm tắt ngắn. Danh sách đầy đủ các điều cần chấp nhận nằm ở mục 1 của trang ghép, đã gửi chủ dưới dạng tệp từ trước; phần của ADR này được chép ở mục «Hệ quả» dưới đây.
- **Ngày:** 2026-12-25 (ngày chủ duyệt; bản đề xuất soạn 2026-12-24, bản 4).
- **Số:** 0284 là **số tạm**. Bản chính và mọi nhánh có trong kho của phiên chép (`main`, `origin/main`, năm nhánh `claude/…`, liệt kê 25/12/2026) đang tới 0281. Phiên trên máy của chủ đổi số nếu trùng khi gộp: đổi tên tệp, dòng mục lục, và mọi chỗ ba ADR 0282, 0283, 0284 trỏ nhau.
- **Lệnh hoặc lời của chủ (nguyên văn, chép ở đầu `docs/superpowers/specs/2026-12-24-nghien-cuu-tach-hai-luong-thanh-toan.md`):**
  - 24/12/2026: «Bây giờ hệ thống cần tách bạch 2 luồng thanh toán và theo dõi khác nhau , luồng A giữa công ty tour đảo với đối tác, luồng B là giữa đối tác với khách lẻ. Hiện tại đang dùng chính mức hoa hồng của đại lý làm cầu nối giữa 2 luồng A và B này, điều đó gây nên những bất tiện nhất định trong việc theo dõi công nợ và hiển thị . Hãy nghiên cứu việc tách bạch 2 luồng A và B với 2 Booking engine riêng biệt và không cấn trừ khoản thu trước của đối tác vào công nợ».
  - 24/12/2026, chủ bấm nút trả lời «Theo khuyến nghị» cho ba câu của bản nghiên cứu; người chép bản nghiên cứu hiểu là: tiền khách lẻ trả đối tác ra khỏi sổ của Công ty; sổ ghi «đối tác nợ» ở bước chốt như cũ; đơn huỷ mà khách đã đưa cọc cho đối tác thì lúc này không đòi khoản cọc đó.
  - Tối 24/12/2026: «thực hiện tiếp các công việc khác ở những phien song song cho tới khi hoàn thành, mục tiêu cao n hất chỉ có 1.  tách luồng tính toán công nợ của công ty Tour đảo với đôi tác, và của đối tác với khách hàng, trong đó không theo dõi công nợ của đối tác với khách hàng (mà chỉ hỗ trợ lập phiếu thu mà thôi)».
  - 25/12/2026: «ok theo khuyến nghị» (dòng Trạng thái); «cho phép» (gạch «Xây trên lỗ đang hở»).
- **Đặc tả:** `docs/superpowers/specs/2026-12-24-tach-hai-luong-de-xuat/C-luong-b-chi-lap-phieu-thu.md` (bản 4; ADR này chép mục 1 đến 9 của bản đó). Trang ghép của cả lượt: `docs/superpowers/specs/2026-12-24-tach-hai-luong-de-xuat/TRANG-GHEP.md`; chỗ nào bản đề xuất nói khác trang ghép thì trang ghép thắng. Các phần **không chép vào đây, vẫn nằm ở bản đề xuất**: mục 10 «Cho người thi công» (tệp và dòng mã ở `orders`, `billing`, `receipt`, màn, migration, bài kiểm, kịch bản Chrome, bài Hướng dẫn), mục 11 «Giao diện với đề xuất A và B», mục 12 «Điều chưa kiểm, điều chưa chắc», mục 13 «Vòng kiểm». Bản giao cho phiên trên máy của chủ: `docs/superpowers/plans/2026-12-24-tach-hai-luong-ban-giao.md`.
- **Loại:** việc lớn (tiền, dữ liệu). Phần đổi cơ sở dữ liệu nằm **chung một tệp migration với ADR-0283**: thêm một cột của `orders`, dựng lại các trigger khoá ô khai. Không thêm bảng, module, ô quyền.
- **Cửa:** hai chiều chỉ tới khi có đơn luật mới đầu tiên; sau đó chỉ sửa tiến (mục «Hệ quả», phần cửa và cách lùi).
- **Xây trên lỗ đang hở: HC-5.19 và HC-4.2** — có lời cho phép của chủ ngày 25/12/2026. Phiên điều phối hỏi: «Phần tách sổ và phiếu thu phải đổi cấu trúc dữ liệu. Dự án còn hai việc an toàn chưa xong: chưa diễn tập khôi phục dữ liệu đầy đủ, và việc sửa sổ chưa buộc có người thứ hai duyệt. […] Bạn cho phép viết mã phần tách sổ và phiếu thu dù hai việc an toàn đó còn mở chứ?». Chủ trả lời nguyên văn: **«cho phép»**. Chủ không gõ mã hai mục (câu hỏi tả hai mục bằng lời thường); người chép ghi đúng như vậy và hiểu là cho phép xây ADR-0283, ADR-0284 trên hai mục HC-5.19, HC-4.2 của sổ hạn. Lý do người chép ghi theo nội dung ADR: migration chỉ thêm (một cột «nhờ thu hộ» trên `orders`, dựng lại trigger), không sửa dòng dữ liệu cũ (HC-5.19); bản đề xuất ghi «HC-4.2 không chạm»: hai số của khách không vào sổ, ADR này không thêm đường điều chỉnh sổ nào; HC-4.2 ghi ở đây vì ADR này phát hành cùng bản, cùng tệp đổi cơ sở dữ liệu với ADR-0283, và lời cho phép của chủ phủ cả hai ADR. Hạn của hai mục không đổi. Khoá cho phép ở `docs/quyen-hoan.json` **chưa ghi ở lần chép này**: phiên thi công ghi khi số ADR đã chốt, theo khuôn các lần trước.
- **Quan hệ với ADR cũ** (chỉ áp cho đơn luật mới; người soạn ghi đã đọc trọn phần quyết định của các ADR dưới đây; người chép đã tìm lại các câu trích trong tệp ADR gốc ngày 25/12/2026):
  - **Sửa** ADR-0132 điều 1, 3 («khách đã trả cho **bên đặt (đại lý) của đơn**» kèm dấu `DECLARED`; Đối tác tự ghi thì dòng giữ hộ sinh ngay): hết khoản người thu là bên đặt; phần quầy nhà cung cấp giữ.
  - **Sửa** ADR-0159 Đ1 mục 2, 3, 4, 6 và Đ2 mục 1 («Khoá khi đơn chờ duyệt và sau xác nhận»; «cùng một lô sinh một khoản thu trả trước»; lời khai không vượt tổng; «Sau xác nhận đọc từ sổ»; chặn khai lại): sửa được (Đ4); không sinh khoản thu; trần theo Đ4 mục 5; đọc cột; không chặn.
  - **Sửa** ADR-0197 Đ2, Đ4 (luật cọc của ADR-0159 áp cho đơn Trả sau, «thành khoản thu tiền mặt của người lập khi xác nhận»; Đối tác không tự huỷ đơn Trả sau còn cọc): không sinh. Đ4 hết bắt được đơn luật mới: **đảo lựa chọn (c1) của chủ 11/11**.
  - **Sửa** ADR-0274 Đ1, Đ3 («Khoá khi đơn rời nháp»; «Ô ẩn khi đơn chọn «Trả lúc check-in»»; sinh khoản thu lúc xác nhận): sửa được; ô không ẩn (**ngược điều chủ duyệt 17/12**); không sinh.
  - **Sửa** ADR-0275 Đ1, Đ2 (người thu là bên đặt; «dòng giữ hộ sinh ngay trên bên đặt»): không khoản thu, không dòng giữ hộ; khớp lời chủ 17/12 «chỉ ảnh hưởng đến biên lai gửi cho khách lẻ».
  - **Sửa** ADR-0225 Đ2 mục 3 («Không đổi: khách trả thẳng đối tác (đối tác «Tôi thu», văn phòng chọn «Khách trả cho đại lý»)»): hai đường đó hết; luật «chỉ thu hộ tiền mặt» giữ.
  - **Sửa** ADR-0089 đ2, đ7, đ9, đ11, đ12 và **lời chủ 2/10** (đ11 «cọc là tiền **của công ty**, nên người giữ phải nộp»; đ12 «**mặc định trừ vào kỳ đối soát** đại lý»; chốt chuyển cọc của đ7, trong mã là `DON_NHAN_CO_LOI_KHAI`, `src/modules/billing/coc.ts:31`): phía đối tác, số khách đã trả không phải cọc của Công ty (lời chủ 24/12). Nhân viên cầm tiền mặt: đ11 giữ. Chốt của đ7 thành «đơn nhận có số khách đã trả đối tác lớn hơn 0».
  - **Sửa** ADR-0120 Điều 2 và đặc tả biên nhận đơn đối tác 6/11 (Q1, Q7) (Kế toán duyệt chuyển tiền sang đơn khác; «Phải thu» là `conLai` của `billing`; đơn huỷ giữ nội dung thông báo huỷ): chuyển cọc theo Đ8 mục 5; biên nhận theo Đ5, Đ8 mục 3.
  - **Rút** ADR-0183 (đang proposed), toàn văn (Đ10).
  - **Giữ nguyên:** ADR-0178 Đ1 (đơn dấu Tắt: số nhờ thu hộ bằng 0); ADR-0237 (đơn «Trả lúc check-in» có thêm ô nhờ thu hộ); ADR-0236 Đ1 (công tắc ô đặt cọc, áp cả cho form sửa); ADR-0238 Đ4; ADR-0182 Đ2 mục 1 (chữ nút; giữ vì chủ duyệt phương án (1) của câu 1).

## Bối cảnh

Hôm nay ở đơn của đối tác, số khách đã trả đối tác (ô «Khách thanh toán trước», «Khách đặt cọc cho đối tác») thành khoản thu và dòng «đối tác đang giữ» trong sổ của Công ty; cột lưu số khai khoá khi đơn rời nháp, máy chủ trả 0 sau xác nhận; Kế toán bấm «Bên kia đã nhận» cho tiền khách trả đối tác; đơn huỷ thì khoản đó vào danh sách cọc của Công ty. Hướng dẫn viên thấy «Tổng tiền», «Còn lại» theo giá bán, chưa có chỗ ghi số đối tác nhờ thu hộ.

Lời chủ tối 24/12: không theo dõi công nợ của đối tác với khách, chỉ hỗ trợ lập phiếu thu. ADR-0283 đưa tiền của khách phía đối tác ra khỏi sổ. ADR này định hai con số của khách ở lại đâu, ai sửa, và biên nhận, màn của hướng dẫn viên, đơn huỷ dùng chúng thế nào.

## Quyết định

Số Đ giữ đúng như bản đề xuất. Câu nào bản đề xuất để ở mục «Câu hỏi cho chủ» hoặc ghi «chữ chờ chọn» thì ở đây đã ghi phương án chủ duyệt theo khuyến nghị.

Viết tắt: **K** = số khách đã trả phía đối tác (phía đối tác tự ghi); **X** = số «nhờ Tour Đảo thu hộ»; **T** = số «khách đã trả phía Tour Đảo» in trên giấy; **M** = tiền mặt phía Tour Đảo đã thu ở phần Tour Đảo; **R** = số hướng dẫn viên cần thu (Đ6); **đơn luật mới** = đơn mang dấu của ADR-0283.

**Đ1. Phạm vi.** Áp cho đơn luật mới và nháp của đơn đối tác sẽ theo luật mới (mốc bắt đầu do ADR-0283 định); đơn luật cũ giữ nguyên. «Phía đối tác» theo đúng chữ của ADR-0283: khoản thu của đơn luật mới bị từ chối khi (1) người **thu** là bên đặt, hoặc (2) người **ghi** là tài khoản giữ quyền Đối tác, bất kể chọn người thu nào (kể cả «Công ty thu», «Khách trả tại quầy»).

**Đ2. Không theo dõi.** Ở đơn luật mới, tiền khách trả phía đối tác không có khoản thu, dòng sổ, dấu chờ đối chiếu, lời nhắc hay danh sách từng lần trả. Lời khai «khách trả cho đại lý» chờ Kế toán (ADR-0132) hết đường vào; nút «Bên kia đã nhận» chỉ còn cho khoản trả tại quầy nhà cung cấp.

**Đ3. Các con số của khách trên đơn.**
1. Giá bán (giá công bố theo danh mục) và giảm giá cho khách (chỉ sửa lúc nháp): như hôm nay.
2. K: **một ô**, tổng khách đã trả phía đối tác tới lúc ghi. Lưu ở cột đang có `orders.declared_deposit`; không thành khoản thu lúc xác nhận.
3. X: **một ô**, một cột mới của `orders` (số nguyên ≥ 0, mặc định 0).
4. Vì sao: cột K hôm nay khoá khi rời nháp, máy chủ trả 0 sau xác nhận; X chưa có chỗ. Danh sách từng lần trả là theo dõi nợ của khách.

**Đ4. Ghi ở đâu, ai ghi, tới lúc nào.**
1. Màn Tạo đơn: ô K như hôm nay (hai tên đang có; công tắc «Ô khách đặt cọc cho đối tác» vẫn áp), nhưng không ẩn khi chọn «Trả lúc check-in». Ô X chỉ hiện khi chọn «Trả lúc check-in», số điền sẵn do máy chủ tính. Đơn đang chờ xác nhận thì K, X cùng khoá.
2. Trang đơn đã xác nhận: một nút trong thẻ «Thanh toán» mở form hai ô K, X.
3. **Người sửa (đã chốt: câu 3, phương án 2),** theo ô `order.modify` đang có, không đổi ô quyền: Đối tác, Thực tập **chỉ với đơn chính mình lập**; Bán hàng với đơn mình lập hoặc đang là người phụ trách; Quản trị, Quản trị hệ thống với mọi đơn; **không gồm Kế toán**. **Phải nhờ người lập hoặc văn phòng:** bên đặt của đơn văn phòng lập hộ, người quản lý và thành viên khác của tổ chức, «Bán hàng phụ trách», Kế toán, hướng dẫn viên. Cái giá: nới hai khoá ở cơ sở dữ liệu; tài khoản Đối tác có thêm một lệnh ghi số tiền.
4. **Hạn sửa (đã chốt: câu 3, phương án 2):** K tới khi đơn «Hoàn thành» hoặc bị huỷ; X tới bước «Đối tác đã trả đủ».
5. Luật số, **chỉ canh ở máy chủ** (một hàm thuần; lúc lưu, lúc xác nhận, mỗi lần sửa). Trần: K ≤ phải thu hiện hành − T; X ≤ phần Tour Đảo − K (vế phải âm thì coi là 0); X > 0 chỉ ở đơn «Trả lúc check-in». Lệnh sửa **chỉ kiểm ô được đổi trong lần đó**, và chỉ cấm **nâng** vượt trần; hạ thì luôn được. Ô không đổi giữ nguyên dù đang vượt (ví dụ sau khi bớt khách): không ai bị buộc hạ số khách đã trả thật; giấy in «Phải thu 0 ₫», trang đơn cảnh báo (Đ7). Phải thu hiện hành là số tính của `orders` (sau xác nhận, sửa số khách nằm ở bảng điều chỉnh, không ở cột `total`), nên cơ sở dữ liệu chỉ canh K, X ≥ 0 và khoá theo trạng thái.
6. Mỗi lần sửa là một lệnh, một lô, có khoá lạc quan và nhật ký trước → sau.

**Đ5. Biên nhận gửi khách của đơn luật mới (mẫu HD-02-DT).**
- **Đã chốt (câu 1, phương án 1):** tờ giấy gửi khách của đơn đối tác vẫn gọi là **«Biên nhận»**; chữ «phiếu thu» chủ nói 24/12 hiểu là tờ đang có. Không đổi nút, mẫu.
- **Đã chốt (câu 2, phương án 1):** biên nhận giữ thương hiệu và đường dây nóng Tour Đảo; thêm câu chân trang **«Số tiền đã trả cho nơi bán do nơi bán ghi nhận.»**; **bỏ** câu «Khi khách huỷ, tiền cọc không được hoàn lại…» khỏi biên nhận đơn đối tác, vì cọc nay là việc giữa đối tác và khách. Cái giá: giấy mang tên Tour Đảo vẫn có số Tour Đảo không kiểm; khách không còn đọc thấy luật cọc trên giấy.
1. Ba con số, không gộp. **T** giữ nguồn biên nhận đang dùng (`soTienBienNhan`): mọi khoản thu còn hiệu lực, gồm tiền tại quầy và khoản đang chờ Kế toán; với đơn luật mới nó tự hết khoản phía đối tác. «Đã thu» của luồng A thuộc ADR-0283, chỉ gồm khoản đã về hoặc đã xác nhận; T lớn hơn số đó khi còn khoản chờ Kế toán. **M** chỉ dùng cho hướng dẫn viên.
2. Phải thu = max(0, «còn lại» của `billing` − K).
3. Thứ tự dòng: «Tổng giá công bố» (hoặc «Tạm tính»); «Giảm giá»; dòng K khi K ≠ 0; dòng T khi T ≠ 0; «Phải thu» (dòng nhấn mạnh duy nhất); khi R > 0 thêm dòng phụ về phần trả tiền mặt lúc check-in.
4. Đơn có phần nhà cung cấp bán: K đi vào hàm chia phần đang có (`chiaPhanBienNhan`) như một khoản không ghi «thu cho ai»: tính vào phần Tour Đảo trước, dư mới sang phần sau, đúng luật hôm nay cho khoản đối tác thu. Các dòng «Phần 1, Phần 2» nhờ vậy cộng khớp «Phải thu».
5. K + T lớn hơn tổng: giấy in đủ hai dòng đã trả và «Phải thu 0 ₫», không in dòng trả dư (như hôm nay); cảnh báo ở trang đơn (Đ7).
6. Chân trang có câu nói số K do nơi bán ghi nhận (câu đã chốt ở trên). Không in giá đại lý, hoa hồng, công nợ; danh sách trắng chỉ thêm K, R. Mẫu nội bộ, đơn luật cũ không đổi.

**Đ6. Hướng dẫn viên.**
1. Số cần thu R = min(phần Tour Đảo còn phải trả, max(0, X − M)). Phần Tour Đảo còn phải trả lấy từ hàm chia phần ở Đ5; đơn chỉ có Tour Đảo bán thì bằng «Phải thu». M gồm cả tiền mặt đang chờ Kế toán (đã có người cầm thì không thu lần nữa), không gồm tiền tại quầy.
2. «Việc của tôi» và trang đơn chỉ hiện một dòng tiền: «Cần thu của khách: R ₫ tiền mặt»; X = 0 thì «Đối tác không nhờ thu hộ ở đơn này»; thu đủ thì «Đã thu hộ đủ X ₫». Không hiện «Tổng tiền», «Còn lại» theo giá bán.
3. Hộp «Nhập khoản thu» của phía Tour Đảo điền sẵn R; thu khác R vẫn ghi được (tiền thật), hộp báo số lệch trước khi ghi. Tiền thu được tính cho đối tác ở luồng A; vượt số đối tác nợ thì Tour Đảo nợ lại đối tác.
4. R do một hàm thuần ở `src/shared/` tính; `receipt` (đã phụ thuộc `orders`, `billing`) và gốc lắp ráp ghép số; `billing` chỉ cấp số đã thu, **không đọc K, X**.
5. Hướng dẫn viên không sửa X. Khách nói «đã trả đối tác rồi»: không thu, gọi người lập đơn hoặc văn phòng (Bán hàng đã lập đơn hoặc đang là người phụ trách, Quản trị, Quản trị hệ thống) hạ X; Kế toán không sửa được.
6. Số nợ (hàm «Công nợ đại lý»), cửa mở vé, hạn mức, «Hoàn thành» không đọc K lẫn X (có bài quét). Riêng lệnh chốt nhận R do gốc lắp ráp tiêm và **chặn khi R > 0**, đúng công thức R ở gạch 1 của Đ6; đây là một luật chung của cả ba ADR (ADR-0283 Đ6, câu 4 phương án (a) đã chốt). Lý do: sau bước chốt máy chủ từ chối mọi khoản thu, chốt sớm thì tiền mặt nằm ngoài sổ. R tính từ K và X, nên người lập đơn nâng K hoặc hạ X là gỡ được chốt chặn: đó là lời của phía đối tác về việc Tour Đảo còn phải thu bao nhiêu, không phải số nợ.

**Đ7. Các màn đang trộn hai luồng (đơn luật mới).**

| Chỗ | Tài khoản Đối tác | Văn phòng |
|---|---|---|
| Thẻ «Thanh toán» | Nhóm khách (Tổng cộng, K, T, còn phải trả, X) tách khỏi dòng chính «Bạn còn phải trả Tour Đảo» | Như bên trái; dòng chính «Đối tác nợ Tour Đảo» |
| Danh sách khoản thu | Chỉ còn khoản phía Tour Đảo, quầy nhà cung cấp thu | Như bên trái |
| Hộp «Nhập khoản thu» | Không có: tài khoản Đối tác không ghi khoản thu nào ở đơn luật mới; người lập có nút sửa K, X | Chỉ «Tôi thu» tiền mặt, «Khách trả tại quầy …»; điền sẵn R |
| Dòng «… đang giữ … tiền khách của đơn này, gồm cả hoa hồng» | — | Hết dòng của bên đặt |

Ô «Còn thiếu», cột «Còn thu» giữ số nợ luồng A (đã vậy từ ADR-0279, 0280); «Việc của tôi» theo Đ6. **Cảnh báo:** khi K + T lớn hơn phải thu hiện hành, trang đơn hiện **«Hai số đã trả cộng lại vượt tổng … ₫»**. Máy chủ chỉ cấm **nâng** số đang vượt, không buộc hạ.

**Đ8. Đơn huỷ (đơn luật mới).**
1. K không phải tiền của Công ty: không dòng sổ, không vào «Đơn huỷ giữ cọc», không nhãn «Đã huỷ — cọc còn giữ» hay «Cọc giữ lại – khách huỷ», không duyệt hoàn, không chuyển sang đơn khác, không trừ đối soát. Riêng luật xoá giữ nguyên: đơn có K > 0 vẫn là «đơn có tiền» (không nới ADR-0238 Đ4).
2. Trang đơn huỷ giữ dòng K kèm câu **«Khoản này do đối tác và khách tự thu xếp.»**
3. Thông báo huỷ gửi khách: dòng K mang nhãn như trên biên nhận; dòng số khoản thu (hôm nay «Khách hàng đã trả trước») mang nhãn của dòng T, để không trùng tên. Câu «Theo chính sách của Tour Đảo, tiền cọc không được hoàn lại khi khách huỷ.» chỉ in khi dòng T khác 0 và nói rõ là khoản đã trả Tour Đảo.
4. Tiền phía Tour Đảo đã thu trước khi huỷ theo ADR-0089 nguyên vẹn.
5. Chuyển cọc vào đơn luật mới: người giữ thuộc phía đối tác thì bị từ chối (ADR-0283). Người giữ là Công ty hoặc nhân viên thì được, **trừ khi đơn nhận có K > 0**: từ chối như chốt đang có («dễ tính hai lần…»), vì chốt cũ `DON_NHAN_CO_LOI_KHAI` chỉ nhận ra khoản khai trong sổ.
6. Chặn khai lại (ADR-0159 Đ2 mục 1) và chặn Đối tác tự huỷ đơn Trả sau còn cọc (ADR-0197 Đ4) hết bắt được đơn luật mới.

**Đ9. Trần giảm giá cho khách giữ nguyên** (không quá tổng hoa hồng của đơn). Bỏ trần là cho đối tác tự đặt giá bán, một quyết định kinh doanh riêng.

**Đ10. Rút ADR-0183 (đang proposed).** Ô cọc đã thuộc ADR-0197; mã QR hết nghĩa từ ADR-0225; «Thu hộ đối tác» và dòng biên nhận viết lại ở Đ3 đến Đ6. Không mang sang công tắc «Đại lý được sửa tay Thu hộ», luật QR, việc đổi tên ô giảm giá. Người chép ghi: dòng trạng thái của tệp ADR-0183 và dòng mục lục của nó chưa đổi ở lần chép này.

**Đ11. Chữ (đã chốt theo cột khuyến nghị);** chữ mới vào bảng tham chiếu (Hiến chương 5.27, ADR-0167). Ba câu ghi «chữ chờ chọn» ở Đ7, Đ8 dùng đúng chữ đã viết ở đó.

| Chỗ | Chữ đã chốt |
|---|---|
| Ô X | «Nhờ Tour Đảo thu hộ lúc check-in» |
| Dòng K ở trang đơn | «Đối tác đã thu của khách» |
| Nút sửa K, X | «Sửa tiền khách đã trả» |
| Dòng K trên giấy gửi khách | «Đã trả cho nơi bán» |
| Dòng T trên giấy gửi khách | «Đã trả cho Tour Đảo»; đơn có phần nhà cung cấp: «Đã trả cho Tour Đảo và tại quầy» |
| Dòng của hướng dẫn viên | «Cần thu của khách» |
| Câu từ chối khi ghi tiền khách phía đối tác | «Đơn này không ghi tiền khách trả cho đối tác vào sổ. Hãy sửa số trên đơn.» |

### Phương án đã cân nhắc, không chọn

- Câu 1 (2), đổi tên tờ giấy thành «Phiếu thu»: đúng chữ chủ nói, nhưng dễ bị hiểu là giấy xác nhận đã nhận tiền, mà tờ này mang tên Tour Đảo, bên không nhận khoản đó.
- Câu 1 (3), «Phiếu thu» là tờ riêng cho từng lần khách trả: phải lưu từng lần trả, ngược mục tiêu 24/12.
- Câu 2 (2), như (1) và in thêm «Nơi bán: tên đối tác»: tên đối tác lần đầu lên giấy gửi khách; thêm sau được.
- Câu 2 (3), bỏ thương hiệu Tour Đảo, giấy đứng tên đối tác: khách không còn thấy Tour Đảo; phải thiết kế lại phần đầu.
- Câu 3 (1), hai số chỉ sửa lúc nháp như hôm nay: khách trả thêm sau xác nhận thì biên nhận sai, hướng dẫn viên có thể thu trùng.
- Câu 3 (3), cho thêm bên đặt và người quản lý tổ chức sửa: phải đổi bảng quyền.
- Đ11, chữ khác: ô X «Thu hộ đối tác», «Tour Đảo thu của khách»; dòng K ở trang đơn «Khách đã trả cho nơi bán» (không dùng «Khách đã trả đối tác»: đang mang nghĩa khác ở đơn luật cũ, `src/shared/cong-no-dai-ly.ts:59-63`); nút «Tiền của khách»; dòng K trên giấy «Đã đặt cọc cho nơi bán»; dòng T «Đã trả khi nhận dịch vụ»; dòng của hướng dẫn viên «Thu hộ đối tác».
- Danh sách từng lần khách trả đối tác: là theo dõi nợ của khách (Đ3 mục 4).

## Hệ quả

**Được.** Sổ của Công ty chỉ còn tiền của Công ty; người lập đơn sửa được số khách đã trả sau xác nhận; hướng dẫn viên không thu trùng.

**Mất.** Số trên biên nhận do đối tác tự ghi, không ai kiểm; đơn huỷ thì bỏ quyền đòi cọc theo luật 2/10 (chủ đã chọn 24/12).

### Điều chủ chấp nhận khi duyệt

Chép đúng mục 1 của trang ghép, khối «Điều cần chủ chấp nhận rõ khi duyệt» (mỗi điều là một cái giá đã nằm trong phần quyết định), phần «Chung» và phần «Của C»; số điều giữ như trang ghép.

*Chung*

1. **Thay lời chủ cũ:** 12/11 «chặn bước chốt tới khi đối tác nộp cọc» (B); 2/10 «cọc đơn huỷ là tiền của Công ty, trừ vào đối soát» cho phía đối tác (C; chủ đã chọn 24/12); 11/11 đối tác không tự huỷ đơn trả sau còn cọc (C); 17/12 ô «khách đã trả» ẩn khi chọn «Trả lúc check-in» (C).
2. **Vài luật chỉ máy chủ canh**, cơ sở dữ liệu không tự chặn (lệch Hiến chương 5.1): hai cửa của A; số tiền của hai loại dòng sổ mới và trần khoản nộp của B; trần hai số của khách của C.
3. **Cửa một chiều:** đơn đã xác nhận theo luật mới không quay về luật cũ; sau khi có đơn luật mới đầu tiên, lùi bản là sửa tiến (cả A).
4. **Một bản lớn** cho B cùng C (lệch nguyên tắc «từng bước nhỏ»): tách đôi thì ở giữa bước chốt kiểu cũ vẫn ghi cả giá bán lẻ vào sổ.
5. **Xây khi việc an toàn còn mở:** HC-5.19 (diễn tập khôi phục dữ liệu), HC-4.2 (điều chỉnh sổ cần người thứ hai): cần một câu cho phép. Lỗi «Tôi thu» phải vá và phát hành trước; nếu chưa thì phải có mục trong sổ hạn (`docs/quyen-hoan.json`) với người chịu trách nhiệm và hạn do chủ định.
6. **Nên hỏi Kế toán bằng văn bản trước khi viết mã:** chứng từ, thuế khi sổ ghi «đối tác trả theo giá đại lý» thay cho «hưởng hoa hồng»; cách trả lại đối tác ngoài đời; ba ca vé bị siết của A; tiền mặt đang chờ Kế toán có tính là hướng dẫn viên đã thu không.

*Của C*

16. Số trên biên nhận do đối tác tự ghi, không ai kiểm (lệch Hiến chương 5.23; chủ đã chọn hướng này 24/12).
17. Tài khoản Đối tác có thêm một lệnh ghi số tiền sau khi đơn xác nhận, dưới quyền sửa đơn đang có; số đó in lên giấy gửi khách.
18. Rút đề xuất cũ về «Thu hộ đối tác» (quyết định 0183, chưa duyệt), kèm công tắc «đại lý được sửa tay Thu hộ» và luật mã QR.
19. Tiền mặt nhân viên đã ghi thu mà Kế toán chưa xác nhận vẫn tính là hướng dẫn viên đã thu, để không thu của khách lần nữa.
20. Đơn có số «khách đã trả» (kể cả đơn huỷ) vẫn là «đơn có tiền», chỉ Quản trị hệ thống xoá được.
21. Nới ba hàng rào quanh ô cọc đã ghi ở sổ hàng rào, cho riêng đơn luật mới.
22. Tài khoản vừa là nhân viên vừa giữ quyền Đối tác không ghi được khoản thu nào ở đơn luật mới.
23. Thu hộ chỉ có ở đơn «Trả lúc check-in»; đơn thường hiện «Đối tác không nhờ thu hộ». Hướng dẫn viên thu vượt số được nhờ thì vẫn ghi được, khi đó Tour Đảo nợ lại đối tác.

Người chép ghi: câu cho phép của điều 5 chủ đã trả lời «cho phép» ngày 25/12/2026 (gạch «Xây trên lỗ đang hở»). Vế sổ hạn cho lỗi «Tôi thu» của điều 5 còn chờ chủ định hạn và người chịu trách nhiệm.

### Cửa và cách lùi

Hai chiều chỉ tới khi có đơn luật mới đầu tiên; sau đó chỉ sửa tiến (khớp trang ghép và ADR-0283). Lý do: đơn đã xác nhận theo luật mới không có khoản thu phía đối tác trong sổ, và không ghi bù được vì K là số tự khai; các đơn đó giữ luật mới tới khi xong. Cột X và trigger mới ở lại vô hại.

### Chuyển tiếp và thứ tự phát hành

- **Cùng bản với ADR-0283** (điều kiện cứng): thiếu Đ5, Đ6 thì hướng dẫn viên thấy «Còn lại» bằng cả giá bán và thu trùng. ADR-0282 đi trước.
- Đơn luật cũ đang mở: giữ màn và luật cũ tới khi «Hoàn thành» hoặc huỷ.
- Nháp có số khai, xác nhận sau mốc bắt đầu luật mới (do ADR-0283 định): thành đơn luật mới; số khai ở lại cột làm K, không sinh khoản thu.
- Trước khi phát hành: sửa xong các bài Hướng dẫn; trình chủ danh sách đơn đối tác đang mở, đọc từ bản chạy thật.

## Đối chiếu

- **Theo Oracle** (`docs/Ref/Oracle-crm-triet-ly-va-checklist.md`): bên có công nợ với Công ty là đối tác, khách đi tour là liên hệ của đối tác (mục II), nên không mở tài khoản phải thu cho khách: ADR này theo. Theo nguyên lý 1, 2, 4: K một cột, «Phải thu» một hàm; sửa qua một lệnh có dấu vết; quyền theo phạm vi đơn. Lệch nguyên lý 3 và việc chứng từ chỉ mang số đã xác minh (nêu dưới).
- **Theo MWG** (`docs/Ref/MWG-5-tru-cot.md`): T1, T2: biên nhận, màn của hướng dẫn viên, trang đơn đọc cùng một hàm. T3: máy đưa số cần thu, máy chặn chốt khi chưa ghi tiền thu hộ. T4: bước nhỏ; nên thống nhất bằng văn bản với Kế toán và vài đối tác cách dùng ô thu hộ trước khi viết mã.
- **Kernel 18** (`docs/kernel-18.md`): dòng 6 (biên nhận), 9 (bỏ bước Kế toán xác nhận tiền phía đối tác), 12 (nhật ký sửa K, X); dòng 10, 13 thuộc ADR-0283. Sửa tờ khai dòng 6, 9 khi thi công.
- **Hiến chương** (`docs/ARCHITECTURE.md` Phần I): 1.1; 4.3 (một sổ: giữ; số nợ, cửa mở vé, hạn mức, «Hoàn thành» không đọc K, X; lệnh chốt chỉ nhận R làm chốt chặn); 4.4; 5.3 (ghép ở `receipt`, không vòng phụ thuộc); 5.4; 5.12; 5.27.
- **Chỗ lệch chủ đã chấp nhận khi duyệt:**
  - **5.23** (giá trị tự khai «không lên chứng từ … cho tới khi một người khác người khai xác minh»): biên nhận in K. Chủ đã chọn hướng này 24/12; ADR-0275 Đ2 là tiền lệ. Bù lại: câu ghi chú trên giấy.
  - **5.1** (bất biến hai lớp): trần của K, X chỉ canh ở máy chủ, vì phải thu hiện hành sau xác nhận là số tính, trigger không đọc đúng được.
  - **Nới hàng rào đã ghi sổ** (`docs/SO-HANG-RAO.md`): dòng 918 (hai vế: «không vượt tổng» về máy chủ, «khoá sau xác nhận» nới); dòng 919 (`chanKhaiCocLai` không áp; `DON_NHAN_CO_LOI_KHAI` thay bằng chốt «đơn nhận có K > 0»); khoá «đơn đã xong» cho riêng cột K. Dòng 920 (số khai không mở vé): mục đích giữ, cơ chế đổi sang cửa của ADR-0282 và bài quét ở Đ6.
  - **HC-5.19:** đã có lời cho phép của chủ 25/12/2026 (gạch «Xây trên lỗ đang hở»).
- **Chọn:** hai ô trên đơn, không thêm bảng, module, ô quyền. Lỗi thật nó chặn: thu trùng lúc check-in; biên nhận sai vì không sửa được số đã trả; đơn huỷ treo «cọc còn giữ».

## Tiêu chí nghiệm thu (viết trước khi làm)

Chép mục 3 của bản đề xuất. Người soạn **đã chạy hàm thật** bằng `node --test` ở mã `9418fd4d` (tệp thử ở thư mục nháp): `buildConfirmation` mẫu HD-02-DT hôm nay; `chiaPhanBienNhan` với K đưa vào như khoản không ghi «thu cho ai» (ví dụ 5); `tinhConLai` cho hai trình tự vé của ví dụ 3; `cauNhacCheckin`, `soTienDienSan`. Các số «sau khi tách» khác là **đi tay**, chưa có mã.

Đơn mẫu: giá bán 1.050.000 ₫, không giảm giá, giá đại lý 997.500 ₫.

1. **Khách đã trả đối tác 500.000 ₫** (K = 500.000). Biên nhận: Tổng giá công bố 1.050.000 ₫ · Đã trả cho nơi bán 500.000 ₫ · **Phải thu 550.000 ₫**, chân trang có câu ghi chú. Ba số như hôm nay; khác là Sổ công nợ và trang đơn không còn dòng «đang giữ 500.000 ₫».
2. **Người lập sửa thành đã trả đủ** (đơn đã xác nhận, K = 1.050.000). Biên nhận: Đã trả cho nơi bán 1.050.000 ₫ · **Phải thu 0 ₫**. Lịch sử đơn ghi «Đối tác đã thu của khách: 500.000 ₫ → 1.050.000 ₫». Dòng «Bạn còn phải trả Tour Đảo 997.500 ₫» không đổi; vé không mở nhờ số này.
3. **Nhờ thu hộ 550.000 ₫ tiền mặt lúc check-in** (đơn «Trả lúc check-in», K = 500.000, X = 550.000).
   - Hướng dẫn viên thấy «Cần thu của khách: 550.000 ₫ tiền mặt»; không thấy «Tổng tiền», «Còn lại».
   - Biên nhận trước khi thu: Đã trả cho nơi bán 500.000 ₫ · Phải thu 550.000 ₫ · dòng phụ «trả tiền mặt cho hướng dẫn viên lúc check-in: 550.000 ₫».
   - «Nhập khoản thu» điền sẵn 550.000, «Tôi thu», tiền mặt. Ghi xong, thẻ ghi «Đã thu hộ đủ 550.000 ₫». Biên nhận: Đã trả cho nơi bán 500.000 ₫ · Đã trả cho Tour Đảo 550.000 ₫ · **Phải thu 0 ₫**.
   - Nếu đối tác chưa chuyển gì: đối tác thấy «Tour Đảo đã thu hộ tiền mặt 550.000 ₫», «Bạn còn phải trả Tour Đảo 447.500 ₫».
   - **Vé** mở khi nợ với Tour Đảo về 0 (hôm nay cũng vậy; ADR-0282 chỉ bỏ vế «sổ ghi khách trả đủ giá bán»). Đã chạy `tinhConLai`: (i) đối tác chuyển trước 447.500 ₫ thì Phiếu còn 550.000 ₫, vé vẫn khoá, và mở **đúng lúc** hướng dẫn viên ghi xong khoản thu hộ 550.000 ₫, không sớm hơn; (ii) muốn có vé trước giờ check-in thì đối tác phải chuyển đủ 997.500 ₫; khi hướng dẫn viên thu hộ 550.000 ₫, Tour Đảo nợ lại đối tác 550.000 ₫, theo ADR-0283 chỉ trả lại được sau bước chốt. Ở (ii), bước chốt bị chặn vì «còn phải thu hộ 550.000 ₫» tới khi khoản thu được ghi hoặc X được hạ.
   - **Thu quá:** gõ 800.000 thì hộp báo «nhiều hơn số cần thu 250.000 ₫»; vẫn ghi thì giấy in Đã trả cho Tour Đảo 800.000 ₫ · Phải thu 0 ₫, trang đơn hiện «Hai số đã trả cộng lại vượt tổng 250.000 ₫». Đã thu 550.000 rồi mà nâng K lên 1.050.000: máy từ chối.
   - **Bớt khách sau khi đã thu một phần:** đã thu 300.000, rồi bớt còn một khách (tổng 525.000). K = 500.000 giữ nguyên dù vượt; hạ X từ 550.000 xuống 300.000 là lưu được, không phải hạ K. Giấy in Đã trả cho nơi bán 500.000 ₫ · Đã trả cho Tour Đảo 300.000 ₫ · Phải thu 0 ₫; trang đơn cảnh báo vượt 275.000 ₫; R = 0, chốt không bị chặn.
4. **Đơn huỷ sau khi khách đã đưa cọc 500.000 ₫** (K = 500.000, Tour Đảo chưa thu gì).
   - Thông báo huỷ gửi khách: Tổng cộng 1.050.000 ₫ · Đã trả cho nơi bán 500.000 ₫ · câu ghi chú; không có câu «tiền cọc không được hoàn lại». Nếu hướng dẫn viên đã thu 300.000 ₫: thêm dòng Đã trả cho Tour Đảo 300.000 ₫ và câu chính sách cho khoản đó.
   - Trang đơn: «Đối tác đã thu của khách 500.000 ₫», «Khoản này do đối tác và khách tự thu xếp.» Không có «Cọc giữ lại – khách huỷ», nút duyệt hoàn, nút chuyển cọc. Sổ công nợ và danh sách «Đơn huỷ giữ cọc» không có đơn này.
5. **Đơn có phần nhà cung cấp:** 2.000.000 ₫ = phần Tour Đảo 1.000.000 + vé tắm bùn 1.000.000 trả tại quầy; K = 500.000 (đã chạy hàm chia phần thật).
   - X tối đa 500.000; gõ 1.500.000 bị từ chối.
   - Biên nhận: Tổng 2.000.000 ₫ · Đã trả cho nơi bán 500.000 ₫ · **Phải thu 1.500.000 ₫**. Phần 1 · Tour Đảo 1.000.000, Đã trả 500.000, Còn lại 500.000. Phần 2 · tắm bùn 1.000.000, Trả tại quầy 1.000.000.
   - X = 500.000, khách đã trả quầy 1.000.000: hướng dẫn viên vẫn thấy «Cần thu của khách: 500.000 ₫». Thu xong: Đã trả cho Tour Đảo và tại quầy 1.500.000 ₫ · Phải thu 0 ₫.

Kèm theo (mục 10 của bản đề xuất): bài kiểm đỏ trước, xanh sau theo năm ví dụ trên từng đồng (cả hai trình tự vé); trần K, X chỉ kiểm ô được đổi; ai sửa được, ai 403; bài quét của Đ6 mục 6; đơn luật cũ ra đúng số cũ; hàng rào mới ghi vào `docs/SO-HANG-RAO.md`.

## Không làm

- Phiếu bán riêng, hai cửa lập riêng, module hay bảng `bil_` cho luồng B; danh sách từng lần khách trả.
- Sửa giảm giá sau xác nhận, đối tác tự đặt giá bán: để sau, vì tổng đơn khoá sau xác nhận.
- Thu hộ ở đơn không chọn «Trả lúc check-in», bằng chuyển khoản, hay cho phần nhà cung cấp: để sau, vì sinh «Tour Đảo nợ lại đối tác» khi chưa có nút trả lại.
- Đổi chữ «hoa hồng» trên màn của đối tác; đơn «Khách lẻ»; phí huỷ theo chính sách riêng; «thu đủ số nhờ thu là mở vé»; sổ, bước chốt, cửa mở vé, hạn mức (ADR-0282, ADR-0283).

## Trang ghép (CLAUDE.md §9)

Lượt duyệt 25/12/2026 gồm ba quyết định chạm tiền, dữ liệu (ADR-0282, 0283, 0284), đúng trần 3. Trang ghép chung: `docs/superpowers/specs/2026-12-24-tach-hai-luong-de-xuat/TRANG-GHEP.md`. Phần của ADR này:

- **Bảng chứa loại gì** (trang ghép mục 2). `orders`: hôm nay cột số khai của khách khoá khi rời nháp; sau ADR này thêm một cột «nhờ Tour Đảo thu hộ», và cột số khai của đơn luật mới sửa được sau xác nhận (cột dấu luật sổ thuộc ADR-0283). Không bảng mới, không module mới.
- **Bản đồ quyền.** Không ô nào đổi giá trị, không ô mới. Đổi là nghĩa của các cửa sau (trang ghép mục 3, các dòng của bản C):

| Cửa hoặc chỗ trên màn | Ai | Hôm nay xét gì | Sau khi ghép |
|---|---|---|---|
| «Nhập khoản thu» | tài khoản giữ quyền Đối tác | ghi «Tôi thu», «Công ty thu» | đơn luật mới: không có lối vào (máy chủ từ chối do ADR-0283) |
| Nút sửa hai số của khách | người lập đơn; phía văn phòng theo quyền sửa đơn (không gồm Kế toán) | chưa có (số khai khoá khi rời nháp) | sửa được sau xác nhận |
| Huỷ đơn | như hôm nay | cọc ở tay đối tác là tiền của Công ty | đơn luật mới: số khách đã trả không phải tiền của Công ty |
| Chuyển cọc từ đơn huỷ | Kế toán duyệt | chuyển được | vào đơn luật mới: từ chối khi người giữ là phía đối tác hoặc đơn nhận đã có số khách trả |
| «Bên kia đã nhận» | Kế toán | xác nhận cả tiền khách trả đối tác | chỉ còn tiền tại quầy nhà cung cấp |
| Dòng tiền ở «Việc của tôi» | hướng dẫn viên | tổng, đã trả, còn lại theo giá bán | một dòng «Cần thu của khách … ₫ tiền mặt» |

- **Điều trang ghép định, dính ADR này** (trang ghép mục 4, thắng khi lệch): định nghĩa «khoản thu phía đối tác» hai vế (điểm 1); ba con số, ba tên, không gộp: số «đã trả» trên biên nhận gồm cả khoản chờ Kế toán và tiền tại quầy, tiền mặt phía Tour Đảo đã ghi thu dùng để tính số hướng dẫn viên cần thu (điểm 2); số nợ không đọc số của khách, số cần thu do một hàm thuần dùng chung tính, lệnh chốt nhận con số «còn phải thu hộ» do gốc lắp ráp tiêm (điểm 3); lối vào «Nhập khoản thu» trên màn của đối tác do ADR này bỏ (điểm 4); một tệp đổi cơ sở dữ liệu chung với ADR-0283 (điểm 5); số khai lúc xác nhận không sinh khoản thu, ở lại trên đơn (điểm 6); chuyển cọc vào đơn luật mới bị từ chối khi đơn nhận đã có số «khách đã trả» lớn hơn 0 (điểm 7).
- **Chỗ chỉ lộ ra khi ghép** (trang ghép mục 5): G2 (đơn «Trả lúc check-in»: trình tự tiền và vé, ví dụ 3), G3 (chốt trước khi ghi khoản thu hộ), G4 (sau chốt biên nhận và số của hướng dẫn viên không sửa theo được), G5 (cọc chuyển từ đơn huỷ), G6 (đơn có phần quầy nhà cung cấp: ví dụ 5), G9 (số cần thu trên màn quét vé chờ ADR này), G10 (luật xoá giữ nguyên: điều 20).
