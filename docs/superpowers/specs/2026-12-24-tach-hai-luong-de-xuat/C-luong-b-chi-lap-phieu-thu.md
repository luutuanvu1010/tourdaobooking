# Đề xuất quyết định C: Luồng B — Nền tảng không theo dõi nợ của khách với đối tác, chỉ hỗ trợ lập phiếu thu

- Trạng thái: đề xuất, chờ chủ duyệt. AI soạn, không tự duyệt. Chưa có số ADR (phiên trên máy của chủ đặt số khi chép vào docs/adr/). Mã được đọc: 9418fd4d.
- Nguồn: lời chủ 24/12/2026, chép ở đầu `docs/superpowers/specs/2026-12-24-nghien-cuu-tach-hai-luong-thanh-toan.md`. Việc lớn (tiền, dữ liệu).
- **xây trên lỗ đang hở: HC-5.19** (có migration mới trên bảng `orders`). HC-4.2 không chạm.
- Viết tắt: **K** = số «khách đã trả đối tác»; **X** = số «nhờ Tour Đảo thu hộ»; **T** = tiền phía Tour Đảo đã thu của khách trên đơn; **đơn luật mới** = đơn mang dấu theo đơn của đề xuất B.

## 1. Tóm tắt cho chủ

1. **Đổi gì.** Với đơn của đối tác, Nền tảng thôi ghi sổ và thôi nhắc tiền khách trả cho đối tác. Phía đối tác chỉ còn tự ghi hai ô trên đơn: «khách đã trả» và «nhờ Tour Đảo thu hộ lúc check-in».
2. Biên nhận gửi khách vẫn in «đã trả», «còn phải trả», lấy từ hai ô đó và tiền Tour Đảo đã thật thu.
3. Hướng dẫn viên thấy một dòng «Cần thu của khách … ₫», thay cho số còn lại theo giá bán (sẽ sai sau khi tách).
4. Đối tác không còn nút «Nhập khoản thu»; Kế toán không còn bấm «Bên kia đã nhận» cho tiền khách trả đối tác.
5. Đơn huỷ: tiền khách đã đưa đối tác không vào danh sách cọc của Công ty, không ai đòi, không duyệt hoàn.
6. **Vì sao.** Lời bạn tối 24/12: không theo dõi công nợ của đối tác với khách, chỉ hỗ trợ lập phiếu thu.
7. **Được.** Sổ của Công ty chỉ còn tiền của Công ty; đối tác sửa được số khách đã trả sau khi đơn xác nhận; hướng dẫn viên không thu trùng.
8. **Mất.** Số trên biên nhận do đối tác tự ghi, không ai kiểm; đơn huỷ thì bỏ quyền đòi cọc theo luật 2/10 (bạn đã chọn 24/12).
9. **Cần bạn quyết** ba câu ở mục 6: tên tờ giấy; biên nhận đứng tên ai; hai số sửa được tới lúc nào.
10. **Cần bạn chấp nhận rõ khi duyệt:** giấy gửi khách mang số tự khai; nới khoá ô «khách đã trả»; xây khi việc diễn tập khôi phục dữ liệu còn mở. Phải phát hành cùng bản với đề xuất B.

## 2. Quyết định

**Đ1. Phạm vi.** Áp cho đơn luật mới và nháp của đơn đối tác lập từ ngày áp; đơn luật cũ giữ nguyên mọi màn, mọi luật. «Phía đối tác» = bên đặt của đơn, và người lập là tài khoản Đối tác thuộc tổ chức bên đặt.

**Đ2. Không theo dõi.** Ở đơn luật mới, tiền khách trả phía đối tác không có khoản thu, dòng sổ, dấu chờ đối chiếu, lời nhắc hay danh sách từng lần trả. Lời khai «khách trả cho đại lý» chờ Kế toán (ADR-0132) hết đường vào; nút «Bên kia đã nhận» chỉ còn cho khoản trả tại quầy nhà cung cấp.

**Đ3. Các con số của khách trên đơn.**
1. Giá bán (giá công bố theo danh mục) và giảm giá cho khách (chỉ sửa lúc nháp): như hôm nay.
2. K: **một ô**, là tổng khách đã trả đối tác tới lúc ghi. Lưu ở cột đang có `orders.declared_deposit`; không thành khoản thu lúc xác nhận.
3. X: **một ô**, một cột mới của `orders` (số nguyên ≥ 0, mặc định 0).
4. Vì sao: cột K hôm nay khoá khi rời nháp và máy chủ trả 0 sau xác nhận; X chưa có chỗ. Danh sách từng lần trả thì thành theo dõi nợ của khách.

**Đ4. Ghi ở đâu, ai ghi, tới lúc nào.**
1. Màn Tạo đơn: ô K như hôm nay (hai tên đang có; công tắc «Ô khách đặt cọc cho đối tác» vẫn áp), nhưng không ẩn khi chọn «Trả lúc check-in». Ô X chỉ hiện khi chọn «Trả lúc check-in», điền sẵn Tổng cộng − K.
2. Trang đơn đã xác nhận: một nút trong thẻ «Thanh toán» mở form hai ô K, X.
3. Người sửa: ai giữ ô `order.modify` trong phạm vi đơn (Đối tác, Thực tập với đơn của mình; Bán hàng lập hoặc phụ trách; Quản trị; Quản trị hệ thống). Kế toán, hướng dẫn viên không sửa. Không đổi ô quyền nào.
4. Hạn sửa (khuyến nghị ở mục 6, câu 3): K tới khi đơn «Hoàn thành» hoặc bị huỷ; X tới bước «Đối tác đã trả đủ».
5. Luật số, kiểm ở máy chủ và cơ sở dữ liệu: K ≥ 0; X ≥ 0; K + X ≤ Tổng cộng; X > 0 chỉ ở đơn «Trả lúc check-in». Vi phạm thì 409.
6. Mỗi lần sửa là một lệnh, một lô, có khoá lạc quan và nhật ký trước → sau.

**Đ5. Biên nhận gửi khách của đơn luật mới (mẫu HD-02-DT).**
1. Một hàm thuần duy nhất: Phải thu = max(0, Tổng cộng − K − T); phần thu lúc check-in R = min(Phải thu, max(0, X − T)). T là số của `billing`, cùng hàm với «Tour Đảo đã thu hộ» của luồng A.
2. Thứ tự dòng: «Tổng giá công bố» (hoặc «Tạm tính»); «Giảm giá»; dòng K khi K ≠ 0; dòng T khi T ≠ 0; «Phải thu» (dòng nhấn mạnh duy nhất); khi R > 0 thêm dòng phụ về phần trả tiền mặt lúc check-in.
3. Nhãn dòng K không đổi theo bước chốt. Chân trang có câu nói số K do nơi bán ghi nhận (mục 6, câu 2).
4. Không in giá đại lý, hoa hồng, công nợ. Danh sách trắng chỉ thêm ba số K, T, R. Mẫu nội bộ, đơn luật cũ không đổi.

**Đ6. Hướng dẫn viên.**
1. Ở «Việc của tôi» và trang đơn, đơn luật mới chỉ hiện một dòng tiền: «Cần thu của khách: R ₫ tiền mặt»; X = 0 thì «Đối tác không nhờ thu hộ ở đơn này»; thu đủ rồi thì «Đã thu hộ đủ X ₫». Không hiện «Tổng tiền», «Còn lại» theo giá bán.
2. Hộp «Nhập khoản thu» của phía Tour Đảo điền sẵn R; thu khác R vẫn ghi được (tiền thật), hộp báo số lệch.
3. R do `billing` tính ở một nơi: X đọc qua view công bố của `orders`, T đọc từ sổ.

**Đ7. Các màn đang trộn hai luồng (đơn luật mới).**

| Chỗ | Tài khoản Đối tác | Văn phòng |
|---|---|---|
| Thẻ «Thanh toán» | Nhóm khách (Tổng cộng, K, T, còn phải trả, X) tách khỏi dòng chính «Bạn còn phải trả Tour Đảo» | Như bên trái; dòng chính «Đối tác nợ Tour Đảo» |
| Danh sách khoản thu | Chỉ còn khoản phía Tour Đảo, quầy nhà cung cấp thu | Như bên trái |
| Hộp «Nhập khoản thu» | Không có; thay bằng nút sửa K, X | Chỉ «Tôi thu» tiền mặt, «Khách trả tại quầy …»; điền sẵn R |
| Dòng «… đang giữ … tiền khách của đơn này, gồm cả hoa hồng» | — | Hết dòng của bên đặt; dòng nhân viên cầm tiền mặt giữ |

Ô «Còn thiếu» và cột «Còn thu» giữ số nợ luồng A (đã vậy từ ADR-0279, 0280). «Việc của tôi» theo Đ6, thôi xin số bán lẻ.

**Đ8. Đơn huỷ (đơn luật mới).**
1. K không phải tiền của Công ty: không dòng sổ, không vào «Đơn huỷ giữ cọc», không nhãn «Đã huỷ — cọc còn giữ» hay «Cọc giữ lại – khách huỷ», không duyệt hoàn, không chuyển sang đơn khác, không trừ đối soát.
2. Trang đơn huỷ giữ dòng K kèm câu «Khoản này do đối tác và khách tự thu xếp.» (chữ chờ chọn).
3. Thông báo huỷ gửi khách in K kèm câu ghi chú của Đ5, không in câu «Theo chính sách của Tour Đảo, tiền cọc không được hoàn lại khi khách huỷ.» cho phần K.
4. Tiền phía Tour Đảo đã thu trước khi huỷ (T) theo ADR-0089 nguyên vẹn.
5. Chuyển cọc từ đơn huỷ luật cũ sang đơn luật mới bị từ chối (câu báo rõ) khi người giữ thuộc phía đối tác của đơn nhận; cọc đó xử lý tại đơn cũ.
6. Chặn khai lại (ADR-0159 Đ2 mục 1) và chặn Đối tác tự huỷ đơn Trả sau còn cọc (ADR-0197 Đ4) hết bắt được đơn luật mới.

**Đ9. Trần giảm giá cho khách giữ nguyên** (không quá tổng hoa hồng của đơn, tức phần chênh giữa giá công bố và giá đại lý). Bỏ trần là cho đối tác tự đặt giá bán, một quyết định kinh doanh riêng.

**Đ10. ADR-0183 (đang proposed): đề nghị rút.** Ô cọc đã thuộc ADR-0197; mã QR hết nghĩa từ ADR-0225; «Thu hộ đối tác» và dòng biên nhận viết lại ở Đ3–Đ6. Không mang sang: công tắc «Đại lý được sửa tay Thu hộ», luật QR, việc đổi tên ô giảm giá (Đ1 của ADR đó).

**Đ11. Chữ chờ chủ chọn** (không sửa thì dùng cột khuyến nghị; trước đó bảng tham chiếu ghi `cho-chon`):

| Chỗ | Khuyến nghị | Phương án khác |
|---|---|---|
| Ô X | «Nhờ Tour Đảo thu hộ lúc check-in» | «Thu hộ đối tác» · «Tour Đảo thu của khách» |
| Dòng K ở trang đơn | «Khách đã trả đối tác» | giữ hai tên của màn Tạo đơn |
| Nút sửa K, X | «Sửa tiền khách đã trả» | «Tiền của khách» |
| Dòng T trên biên nhận | «Đã trả cho Tour Đảo» | «Tour Đảo đã thu» |
| Dòng của hướng dẫn viên | «Cần thu của khách» | «Thu hộ đối tác» |
| Câu từ chối khi ghi tiền khách phía đối tác vào sổ | «Đơn này không ghi tiền khách trả đối tác vào sổ. Hãy sửa số «Khách đã trả đối tác» trên đơn.» | — |

## 3. Ví dụ «xong khi»

Đơn mẫu: giá bán 1.050.000 ₫, không giảm giá, giá đại lý 997.500 ₫.

1. **Khách đã trả đối tác 500.000 ₫** (K = 500.000). Biên nhận: Tổng giá công bố 1.050.000 ₫ · Khách đã trả trước 500.000 ₫ · **Phải thu 550.000 ₫**, chân trang có câu ghi chú. Ba số như hôm nay (hôm nay lấy từ khoản thu của `billing`); khác là Sổ công nợ và trang đơn không còn dòng «đang giữ 500.000 ₫».
2. **Đối tác sửa thành đã trả đủ** (đơn đã xác nhận, K = 1.050.000; nếu đang có X = 550.000 thì phải hạ X trước, vì K + X không được vượt 1.050.000). Biên nhận: Khách đã trả trước 1.050.000 ₫ · **Phải thu 0 ₫**. Lịch sử đơn ghi «Khách đã trả đối tác: 500.000 ₫ → 1.050.000 ₫». Dòng «Bạn còn phải trả Tour Đảo 997.500 ₫» không đổi; vé không mở nhờ số này.
3. **Nhờ thu hộ 550.000 ₫ tiền mặt lúc check-in** (đơn «Trả lúc check-in», K = 500.000, X = 550.000).
   - Hướng dẫn viên thấy «Cần thu của khách: 550.000 ₫ tiền mặt»; không thấy «Tổng tiền», «Còn lại».
   - Biên nhận trước khi thu: Khách đã trả trước 500.000 ₫ · Phải thu 550.000 ₫ · dòng phụ «trả tiền mặt cho hướng dẫn viên lúc check-in: 550.000 ₫».
   - Hướng dẫn viên bấm «Nhập khoản thu»: ô điền sẵn 550.000, «Tôi thu», tiền mặt. Ghi xong, thẻ ghi «Đã thu hộ đủ 550.000 ₫». Biên nhận: Khách đã trả trước 500.000 ₫ · Đã trả cho Tour Đảo 550.000 ₫ · **Phải thu 0 ₫**.
   - Đối tác thấy «Tour Đảo đã thu hộ tiền mặt 550.000 ₫» và «Bạn còn phải trả Tour Đảo 447.500 ₫» (997.500 − 550.000). Theo đề xuất A, vé chỉ mở khi số này về 0, nên đối tác phải nộp 447.500 ₫ trước giờ check-in.
4. **Đơn huỷ sau khi khách đã đưa cọc 500.000 ₫** (K = 500.000, Tour Đảo chưa thu gì).
   - Thông báo huỷ gửi khách: Tổng cộng 1.050.000 ₫ · Khách đã trả trước 500.000 ₫ · câu ghi chú. Không có câu «tiền cọc không được hoàn lại».
   - Trang đơn: «Khách đã trả đối tác 500.000 ₫», «Khoản này do đối tác và khách tự thu xếp.» Không có «Cọc giữ lại – khách huỷ», nút duyệt hoàn, nút chuyển cọc.
   - Sổ công nợ không có dòng «Đã huỷ — cọc còn giữ» vì đơn này; danh sách «Đơn huỷ giữ cọc» không có đơn này; đối tác lập đơn mới và ghi K bình thường.

## 4. Thay, sửa điều nào của quyết định cũ và lời chủ cũ

Chỉ áp cho đơn luật mới. Người soạn đã đọc trọn phần quyết định của các ADR dưới đây.

| Nguồn, điều | Nguyên văn ngắn | Thay bằng |
|---|---|---|
| ADR-0132 điều 1, 3 | «khách đã trả cho bên đặt (đại lý) của đơn» kèm dấu `DECLARED`; Đối tác tự ghi thì dòng giữ hộ sinh ngay | Hết khoản người thu là bên đặt. Phần quầy nhà cung cấp giữ |
| ADR-0159 Đ1 mục 2, 3, 6; Đ2 mục 1 | «Khoá khi đơn chờ duyệt và sau xác nhận»; «cùng một lô sinh một khoản thu trả trước»; «Sau xác nhận đọc từ sổ»; chặn khai lại | Sửa được theo Đ4; không sinh khoản thu; đọc cột; không chặn khai lại |
| ADR-0197 Đ2, Đ4 | «thành khoản thu tiền mặt của người lập khi xác nhận»; Đối tác không tự huỷ đơn Trả sau còn cọc | Không sinh. Đ4 hết bắt được: đảo lựa chọn (c1) của chủ 11/11 |
| ADR-0274 Đ1, Đ3 | «Khoá khi đơn rời nháp»; «Ô ẩn khi đơn chọn «Trả lúc check-in»»; sinh khoản thu lúc xác nhận | Sửa được; ô không ẩn; không sinh |
| ADR-0275 Đ1, Đ2 | người thu là bên đặt; «dòng giữ hộ sinh ngay trên bên đặt» | Không khoản thu, không dòng giữ hộ. Khớp lời chủ 17/12: số này «chỉ ảnh hưởng đến biên lai gửi cho khách lẻ» |
| ADR-0225 Đ2 mục 3 | «Không đổi: khách trả thẳng đối tác (đối tác «Tôi thu», văn phòng chọn «Khách trả cho đại lý»)» | Hai đường đó hết. Luật «chỉ thu hộ tiền mặt» giữ |
| ADR-0089 đ2, đ9, đ11, đ12; lời chủ 2/10 | đ11 «cọc là tiền của công ty, nên người giữ phải nộp»; đ12 «mặc định trừ vào kỳ đối soát đại lý» | Phía đối tác: K không phải cọc của Công ty (lời chủ 24/12, câu 3). Nhân viên cầm tiền mặt: đ11 giữ |
| ADR-0120 Điều 2 | Kế toán duyệt chuyển tiền sang đơn khác | Không áp cho K; chuyển vào đơn luật mới từ phía đối tác bị từ chối |
| Đặc tả biên nhận đơn đối tác 6/11, Q1, Q7 | «Phải thu» là `conLai` của billing; đơn huỷ giữ nội dung thông báo huỷ | Theo Đ5 và Đ8 mục 3 |
| ADR-0183 (proposed) | toàn văn | Rút (Đ10) |

Giữ nguyên: ADR-0178 Đ1 (đơn dấu Tắt: Công ty không thu, nên X = 0); ADR-0237 (đơn chọn «Trả lúc check-in» có thêm ô X); ADR-0236 Đ1 (công tắc ô đặt cọc, áp cả cho form sửa ở trang đơn); ADR-0182 Đ2 mục 1 (chữ nút «Tạo biên nhận cho khách»), trừ khi chủ chọn (2) ở câu 1.

## 5. Không làm ở quyết định này

- Phiếu bán riêng, hai cửa lập riêng, module hay bảng `bil_` cho luồng B; danh sách từng lần khách trả.
- Sửa giảm giá sau xác nhận, đối tác tự đặt giá bán: để sau, vì tổng đơn khoá sau xác nhận và là gốc của nhiều số khác.
- Thu hộ ở đơn không chọn «Trả lúc check-in», thu hộ bằng chuyển khoản: để sau, vì sinh «Tour Đảo nợ lại đối tác» khi chưa có nút trả lại.
- Đổi chữ «hoa hồng» trên màn của đối tác; đơn «Khách lẻ»; phí huỷ theo chính sách riêng; sổ, bước chốt, cửa mở vé, hạn mức (đề xuất A, B).

## 6. Câu hỏi cho chủ

**Câu 1. Tờ giấy gửi khách của đơn đối tác gọi là gì?**
- (1) Giữ «Biên nhận»; chữ «phiếu thu» bạn nói 24/12 hiểu là tờ đang có. Được: không đổi nút, mẫu, bài hướng dẫn. Mất: chữ bạn vừa dùng không có trên màn.
- (2) Đổi thành «Phiếu thu», nút «Tạo phiếu thu cho khách». Được: đúng chữ bạn nói. Mất: «phiếu thu» dễ bị hiểu là giấy xác nhận đã nhận tiền, mà tờ này mang tên Tour Đảo, bên không nhận khoản đó; thay chữ bạn chọn 12/11.
- (3) «Phiếu thu» là tờ riêng cho từng lần khách trả. Được: khách có giấy từng lần. Mất: phải lưu từng lần trả, tức theo dõi tiền khách với đối tác, ngược mục tiêu 24/12.
- Khuyến nghị: (1).

**Câu 2. Biên nhận của đơn đối tác đứng tên ai, khi số «khách đã trả» do đối tác tự ghi?**
- (1) Giữ thương hiệu và đường dây nóng Tour Đảo; thêm câu chân trang «Số tiền khách đã trả trước do nơi bán ghi nhận.»; bỏ câu «Khi khách huỷ, tiền cọc không được hoàn lại…» trên mẫu này. Được: ít đổi nhất. Mất: giấy mang tên Tour Đảo vẫn có số Tour Đảo không kiểm.
- (2) Như (1), in thêm «Nơi bán: tên đối tác». Được: khách biết đã trả tiền cho ai. Mất: tên đối tác lần đầu lên giấy gửi khách.
- (3) Bỏ thương hiệu Tour Đảo, giấy đứng tên đối tác. Được: rõ trách nhiệm nhất. Mất: khách không còn thấy Tour Đảo; phải thiết kế lại phần đầu.
- Khuyến nghị: (1) ở bản này; (2) thêm sau được mà không đổi dữ liệu.

**Câu 3. Phía đối tác sửa hai số tới lúc nào?**
- (1) Chỉ lúc nháp như hôm nay. Được: không đổi khoá nào. Mất: khách trả thêm sau xác nhận thì biên nhận sai, hướng dẫn viên có thể thu trùng.
- (2) Cả hai số tới bước «Đối tác đã trả đủ». Được: một mốc khoá. Mất: Tour Đảo chốt xong thì đối tác không cập nhật được biên nhận.
- (3) «Khách đã trả» tới khi đơn «Hoàn thành» hoặc bị huỷ; «nhờ thu hộ» tới bước «Đối tác đã trả đủ». Được: biên nhận sửa được tới khi đơn đóng hẳn. Mất: phải nới hai khoá ở cơ sở dữ liệu.
- Khuyến nghị: (3).

## 7. Đối chiếu

- **Theo Oracle** (`docs/Ref/Oracle-crm-triet-ly-va-checklist.md`): bên có công nợ với Công ty là đối tác, khách đi tour là liên hệ của đối tác (mục II), nên không mở tài khoản phải thu cho khách: C theo. Nguyên lý 1: K một cột, «Phải thu» một hàm. 2: sửa K, X qua một lệnh, một lô, có dấu vết. 3: K + X ≤ Tổng cộng ở cả hai lớp. 4: quyền theo phạm vi đơn. Oracle đòi chứng từ chỉ mang số đã xác minh: C lệch (5.23 dưới đây).
- **Theo MWG** (`docs/Ref/MWG-5-tru-cot.md`): T1, T2: biên nhận, màn của hướng dẫn viên, trang đơn đọc cùng một hàm. T3: máy đưa số cần thu, hướng dẫn viên không phải gọi hỏi. T4: bước nhỏ; nên thống nhất bằng văn bản với Kế toán và vài đối tác cách dùng ô thu hộ trước khi viết mã. Không thêm bảng, module, ô quyền.
- **Kernel 18** (`docs/kernel-18.md`): dòng 6 (biên nhận thêm ba số), 9 (bỏ bước Kế toán xác nhận tiền phía đối tác), 12 (nhật ký sửa K, X); dòng 10, 13 thuộc đề xuất B. Sửa tờ khai dòng 6, 9 khi thi công.
- **Hiến chương** (`docs/ARCHITECTURE.md` Phần I): 1.1; 4.3 (một sổ: giữ; luồng A không đọc K; X chỉ là lời dặn hướng dẫn viên); 4.4; 5.1; 5.4; 5.12; 5.27.
- **Chỗ lệch cần chủ chấp nhận rõ:**
  - **5.23** (giá trị tự khai «không lên chứng từ … cho tới khi một người khác người khai xác minh»): biên nhận in K là số tự khai. Chủ đã chọn hướng này 24/12; ADR-0275 Đ2 là tiền lệ. Bù lại: câu ghi chú trên giấy; K không vào số nào của Công ty.
  - **Nới hai hàng rào đã ghi sổ** (`docs/SO-HANG-RAO.md`): «Đặt cọc: … cột khoá khi chờ và sau xác nhận» và khoá «đơn đã xong», cho riêng cột K của đơn luật mới.
  - **HC-5.19:** cần một câu cho phép như các lần trước.
- **Chọn:** hai ô trên đơn. Lỗi thật nó chặn: thu trùng lúc check-in; biên nhận sai vì không sửa được số đã trả; đơn huỷ treo «cọc còn giữ»; Kế toán xác nhận tiền mình không thấy.

## 8. Cửa một chiều hay hai chiều; cách lùi

Hai chiều về mã và màn; cột X và trigger mới ở lại vô hại. Một chiều mềm về dữ liệu: đơn đã xác nhận theo luật mới không có khoản thu phía đối tác trong sổ, và không ghi bù được vì K là số tự khai. Cách lùi: đơn mang dấu giữ luật mới tới khi xong; đơn xác nhận sau ngày lùi về luật cũ.

## 9. Chuyển tiếp và thứ tự phát hành

- **Cùng bản với đề xuất B** (điều kiện cứng): B bỏ ghi sổ mà Đ5, Đ6 chưa có thì hướng dẫn viên thấy «Còn lại» bằng cả giá bán và thu trùng. A đi trước.
- Đơn luật cũ đang mở: giữ màn và luật cũ tới khi «Hoàn thành» hoặc huỷ.
- Nháp có số khai, xác nhận sau ngày áp: thành đơn luật mới; số khai ở lại cột làm K, không sinh khoản thu.
- Trước khi phát hành: sửa xong các bài Hướng dẫn; trình chủ danh sách đơn đối tác đang mở (đọc từ bản chạy thật, ở phiên trên máy của chủ).

## 10. Cho người thi công

- **Máy chủ, `orders`:** `src/modules/orders/repository.ts:233` (trả K = 0 khi rời nháp) → đơn luật mới trả K sống, thêm X. `src/modules/orders/index.ts:293`, `:1791`, `:2061` (cổng số khai lúc lưu) → thêm cổng X. Lệnh mới sửa K, X sau xác nhận: cổng `orders`, hỏi `can(staff, "order.modify", …)`, luật thuần ở `src/shared/`. `src/modules/orders/xac-nhan-chung.ts:375` (`cocChoXacNhan`) → đơn luật mới không sinh khoản thu (điểm giao với B).
- **Máy chủ, `billing`:** `src/modules/billing/dat-coc.ts:28-36` (`chanKhaiCocLai`) và `:108-147` (`cauDatCocKhiXacNhan`) không áp cho đơn luật mới; `src/modules/billing/coc.ts:31`, `:302` (`ghiChuyen`) từ chối theo Đ8 mục 5; `src/modules/billing/index.ts:705-759` (`/api/ledger/balances`, dấu `banLe`) trả R; `:1375-1378` (`soTienBienNhan`) là nguồn của T.
- **Luật thuần:** `src/shared/ben-kia-hien-thi.ts:26-37`, `so-tien-ghi-thu.ts:6-14`, `tra-luc-checkin.ts:72`, `nut-khoan-thu.ts:47`, `so-cong-no-hien-thi.ts:7-11` (cùng thư mục).
- **Biên nhận:** `src/modules/receipt/rules.ts:132-184`, `src/modules/receipt/index.ts:48-54`, `src/shared/contracts.ts:3323`; `src/shared/order-confirmation.ts:262-270`, `:339-354`, `:386-402`.
- **Màn:** `web/order-form.ts:701-712`, `:871` (ép K = 0 khi «Trả lúc check-in»), `:1486-1494`, `:1566-1573`; `public/order-form.html:58`. `web/order.ts:691-713`, `:722-743`, `:755-762`, `:859`, `:1159-1166`, `:1279-1298`, `:1763-1768`. `web/viec-cua-toi.ts:584-593`, `:607` (hôm nay: «Tổng tiền», «Khách hàng đã trả trước», «Còn lại» theo giá bán, dòng «Trả lúc check-in — cần thu … ₫»).
- **Migration** (một tệp mới; số đặt sau khi quét mọi nhánh, đang thấy lớn nhất 0241; A, B có thể cũng cần số): thêm cột X; dựng lại `orders_declared_deposit_locked`, `orders_declared_deposit_within_total` (0136) theo dấu đơn và `orders_delivered_lock` (phải liệt kê mọi cột, bài `src/migrations-orders-da-giao.test.ts`); trigger K + X ≤ Tổng cộng; view công bố cho `billing` đọc X. Sửa `docs/data-dictionary.json`, chạy `npm run dict`.
- **Quyền:** `src/shared/permissions.ts:117` (`order.modify`), `:161` (`payment.receive`): không đổi.
- **Bất biến:** `scripts/audit-checks.mjs:1097` (R-BIL-DC2) miễn đơn luật mới; bất biến «đơn luật mới không có khoản khách trả phía đối tác» do B thêm.
- **Bài kiểm (đỏ trước, xanh sau):** bốn ví dụ mục 3 từng đồng; K + X vượt Tổng cộng bị từ chối ở cả hai lớp; Kế toán, hướng dẫn viên sửa K thì 403; danh sách trắng `src/modules/receipt/bien-nhan.test.ts`; đơn luật cũ ra đúng số cũ. Hàng rào mới ghi `docs/SO-HANG-RAO.md`, có ngày thấy chặn thật.
- **Kịch bản Chrome:** các kịch bản ở `docs/KICH-BAN-CHROME.md` dòng 7, 10, 11, 16 (lập đơn, ô cọc, ô trả trước, ảnh gửi khách và mẫu HD-02-DT); thêm kịch bản «Việc của tôi»; rồi người chấm giao diện.
- **Bảng tham chiếu** (`src/shared/bang-tham-chieu*.ts`, công thức z34): khai chữ của Đ11; sửa dòng «Khách đặt cọc cho đối tác», «Khách thanh toán trước», «Phải thu (biên nhận HD-02-DT)», «Trả lúc check-in».
- **Bài Hướng dẫn:** `src/shared/huong-dan-doi-tac.ts:63`, `:105-108`, `:126` (bỏ «số này thành khoản thu; bạn giữ tiền, nộp công ty sau» và «Tự ghi "Tôi thu"…»; sửa tên nút cũ «Xem ảnh gửi khách»; thêm ô thu hộ và cách sửa số khách đã trả). `src/shared/huong-dan-hdv.ts:58`, `:65`, `:113-120`, `:182` (ba ô tiền thành dòng «Cần thu của khách»; bỏ «Khách trả cho đại lý …»). Hướng dẫn Bán hàng, Kế toán: chưa mở.

## 11. Giao diện với đề xuất A và B (giả định của người soạn)

Đã đọc lướt bản A, B đang soạn tối 24/12 (có thể còn đổi).
- **B** đặt dấu theo đơn lúc xác nhận (`orders.agent_ledger_basis`) và công bố một hàm «đơn này theo luật mới?»; C chỉ hỏi hàm đó, kể cả cho nháp.
- **B** đóng ở máy chủ mọi đường ghi tiền khách phía đối tác (cổng người thu `kiemNguoiThuKenh`, chuyển cọc); C bỏ lối vào trên màn và đề nghị câu từ chối ở Đ11.
- **B** giữ luật «tiền mặt phía Tour Đảo thu của khách tính là đối tác đã trả Tour Đảo» và công bố một hàm cho T; số 447.500 ₫ ở mục 3 dựa vào đây.
- **A** không đọc K, X và giữ «hết nợ mới mở vé», cả với đơn «Trả lúc check-in». Vì vậy ở ví dụ 3 vé chỉ mở khi đối tác đã nộp nốt 447.500 ₫; «thu đủ số nhờ thu là mở vé» cần quyết định riêng.
- **Chỗ chưa khớp, cần phiên điều phối giao rõ:** (1) số khai của đơn luật mới lúc xác nhận phải là «không sinh khoản thu, đơn vẫn xác nhận, số ở lại cột», không phải «từ chối xác nhận»; (2) B giả định C sửa form «Đã chuyển tiền» (bỏ dòng «Khách đã trả bạn … ₫»), C chưa nhận vì coi là phần của lệnh nộp tiền; (3) bước chốt còn bị chặn bởi «khách trả dư», «cọc trả sau ở tay đối tác» hay không là việc của B.

## 12. Điều chưa kiểm, điều chưa chắc

- Đã chạy hàm thật bằng `node --test` (tệp thử ở thư mục nháp) cho phần «hôm nay»: `buildConfirmation` mẫu HD-02-DT (ví dụ 1, 2, thông báo huỷ), `cauNhacCheckin`, `soTienDienSan`, `cauTienDangGiu`, `nhanDonTrongSo`. Số «sau khi tách» ở mục 3 là đi tay, chưa có mã.
- Chưa nhìn màn chạy thật; chưa có số liệu thật (bao nhiêu đơn có số khai, có «Trả lúc check-in», có khoản «Tôi thu» của đối tác).
- Chưa đi tay: đơn có phần nhà cung cấp khác bán (tiền tại quầy); đơn có «Giảm sau khi giao»; bớt khách làm Tổng cộng xuống dưới K + X (đề nghị không chặn, «Phải thu» kẹp 0, nhắc sửa số).
- Chưa mở: `web/confirmation-image.ts`, `web/confirmation-dialog.ts`, `web/phan-doi-tac.ts`, `web/so-cong-no.ts`, `web/home.ts`, migration 0196 (có trigger liệt kê cột `orders` không).
- Chưa chắc: tài khoản lai Bán hàng + Đối tác thuộc phía nào; thành viên tổ chức (ADR-0213) có sửa được K của đơn người khác không; công tắc ô đặt cọc Tắt thì đối tác không ghi được K; khách báo «đã trả đối tác rồi» mà X còn dương thì hướng dẫn viên phải gọi đối tác hoặc văn phòng sửa X.
- Bản A, B mới đọc lướt, chưa đối chiếu từng điều. Chưa có người kiểm độc lập đọc bản này.
