# Đề xuất quyết định C: Luồng B — Nền tảng không theo dõi nợ của khách với đối tác, chỉ hỗ trợ lập phiếu thu

- Trạng thái: đề xuất, chờ chủ duyệt. AI soạn, không tự duyệt. Chưa có số ADR (phiên trên máy của chủ đặt số khi chép vào docs/adr/). Mã được đọc: 9418fd4d.
- Nguồn: lời chủ 24/12/2026, chép ở đầu `docs/superpowers/specs/2026-12-24-nghien-cuu-tach-hai-luong-thanh-toan.md`. Việc lớn (tiền, dữ liệu). Bản 2, sửa sau vòng kiểm (mục 13).
- **xây trên lỗ đang hở: HC-5.19** (có migration mới trên bảng `orders`). HC-4.2 không chạm.
- Viết tắt: **K** = số khách đã trả phía đối tác (phía đối tác tự ghi); **X** = số «nhờ Tour Đảo thu hộ»; **T** = số «khách đã trả phía Tour Đảo» in trên giấy; **M** = tiền mặt phía Tour Đảo đã thu ở phần Tour Đảo; **đơn luật mới** = đơn mang dấu của đề xuất B.

## 1. Tóm tắt cho chủ

1. **Đổi gì.** Với đơn của đối tác, Nền tảng thôi ghi sổ và thôi nhắc tiền khách trả cho đối tác. Phía đối tác chỉ còn tự ghi hai ô trên đơn: «khách đã trả» và «nhờ Tour Đảo thu hộ lúc check-in».
2. Biên nhận gửi khách vẫn in «đã trả», «còn phải trả», lấy từ hai ô đó và tiền Tour Đảo đã thật thu.
3. Hướng dẫn viên thấy một dòng «Cần thu của khách … ₫», thay cho số còn lại theo giá bán.
4. Đối tác không còn nút «Nhập khoản thu»; Kế toán không còn bấm «Bên kia đã nhận» cho tiền khách trả đối tác.
5. Đơn huỷ: tiền khách đã đưa đối tác không vào danh sách cọc của Công ty, không ai đòi.
6. **Vì sao.** Lời bạn tối 24/12: không theo dõi công nợ của đối tác với khách, chỉ hỗ trợ lập phiếu thu.
7. **Được.** Sổ của Công ty chỉ còn tiền của Công ty; người lập đơn sửa được số khách đã trả sau xác nhận; hướng dẫn viên không thu trùng.
8. **Mất.** Số trên biên nhận do đối tác tự ghi, không ai kiểm; đơn huỷ thì bỏ quyền đòi cọc theo luật 2/10 (bạn đã chọn 24/12).
9. **Cần bạn quyết** ba câu ở mục 6: tên tờ giấy; biên nhận đứng tên ai; ai sửa hai số và tới lúc nào.
10. **Cần bạn chấp nhận rõ khi duyệt:**
    - giấy gửi khách mang số tự khai;
    - tài khoản Đối tác có thêm một lệnh ghi số tiền sau khi đơn xác nhận, số đó in lên giấy gửi khách, dùng quyền sửa đơn đang có;
    - luật «hai số không vượt phần khách còn phải trả» chỉ máy chủ canh;
    - nới ba hàng rào quanh ô cọc; xây khi diễn tập khôi phục dữ liệu còn mở.
11. Phải phát hành cùng bản với đề xuất B.

## 2. Quyết định

**Đ1. Phạm vi.** Áp cho đơn luật mới và nháp của đơn đối tác lập từ ngày áp; đơn luật cũ giữ nguyên. Tiền «phía đối tác» = khoản mà người thu là bên đặt của đơn, hoặc do tài khoản giữ quyền Đối tác tự ghi mình thu (cùng hàm với đề xuất B, Đ2).

**Đ2. Không theo dõi.** Ở đơn luật mới, tiền khách trả phía đối tác không có khoản thu, dòng sổ, dấu chờ đối chiếu, lời nhắc hay danh sách từng lần trả. Lời khai «khách trả cho đại lý» chờ Kế toán (ADR-0132) hết đường vào; nút «Bên kia đã nhận» chỉ còn cho khoản trả tại quầy nhà cung cấp.

**Đ3. Các con số của khách trên đơn.**
1. Giá bán (giá công bố theo danh mục) và giảm giá cho khách (chỉ sửa lúc nháp): như hôm nay.
2. K: **một ô**, tổng khách đã trả phía đối tác tới lúc ghi. Lưu ở cột đang có `orders.declared_deposit`; không thành khoản thu lúc xác nhận.
3. X: **một ô**, một cột mới của `orders` (số nguyên ≥ 0, mặc định 0).
4. Vì sao: cột K hôm nay khoá khi rời nháp, máy chủ trả 0 sau xác nhận; X chưa có chỗ. Danh sách từng lần trả là theo dõi nợ của khách.

**Đ4. Ghi ở đâu, ai ghi, tới lúc nào.**
1. Màn Tạo đơn: ô K như hôm nay (hai tên đang có; công tắc «Ô khách đặt cọc cho đối tác» vẫn áp), nhưng không ẩn khi chọn «Trả lúc check-in». Ô X chỉ hiện khi chọn «Trả lúc check-in», số điền sẵn do máy chủ tính. Đơn đang chờ xác nhận thì K, X cùng khoá.
2. Trang đơn đã xác nhận: một nút trong thẻ «Thanh toán» mở form hai ô K, X.
3. Người sửa, theo ô `order.modify` đang có (không đổi ô quyền): Đối tác, Thực tập **chỉ với đơn chính mình lập**; Bán hàng với đơn mình lập hoặc đang là người phụ trách; Quản trị, Quản trị hệ thống với mọi đơn. **Phải nhờ người lập hoặc văn phòng:** bên đặt của đơn văn phòng lập hộ, người quản lý và thành viên khác của tổ chức, «Bán hàng phụ trách», Kế toán, hướng dẫn viên.
4. Hạn sửa (khuyến nghị ở mục 6, câu 3): K tới khi đơn «Hoàn thành» hoặc bị huỷ; X tới bước «Đối tác đã trả đủ».
5. Luật số, **chỉ canh ở máy chủ** (một hàm thuần; lúc lưu, lúc xác nhận, mỗi lần sửa): 0 ≤ K ≤ phải thu hiện hành − T; 0 ≤ X ≤ phần Tour Đảo − K (vế phải âm thì coi là 0); X > 0 chỉ ở đơn «Trả lúc check-in». Phải thu hiện hành là số tính của `orders` (sau xác nhận, sửa số khách nằm ở bảng điều chỉnh, không ở cột `total`), nên cơ sở dữ liệu chỉ canh K, X ≥ 0 và khoá theo trạng thái. Sửa số khách về sau làm vượt thì không chặn: công thức kẹp về 0, trang đơn cảnh báo.
6. Mỗi lần sửa là một lệnh, một lô, có khoá lạc quan và nhật ký trước → sau.

**Đ5. Biên nhận gửi khách của đơn luật mới (mẫu HD-02-DT).**
1. Ba con số, không gộp. **T** giữ nguồn biên nhận đang dùng (`soTienBienNhan`): mọi khoản thu còn hiệu lực, gồm tiền tại quầy và khoản đang chờ Kế toán; với đơn luật mới nó tự hết khoản phía đối tác. «Đã thu» của luồng A thuộc đề xuất B, chỉ gồm khoản đã về hoặc đã xác nhận; T lớn hơn số đó khi còn khoản chờ Kế toán (khách đã trả thật, chưa tính là đối tác đã trả). **M** chỉ dùng cho hướng dẫn viên.
2. Phải thu = max(0, «còn lại» của `billing` − K).
3. Thứ tự dòng: «Tổng giá công bố» (hoặc «Tạm tính»); «Giảm giá»; dòng K khi K ≠ 0; dòng T khi T ≠ 0; «Phải thu» (dòng nhấn mạnh duy nhất); khi R > 0 thêm dòng phụ về phần trả tiền mặt lúc check-in.
4. Đơn có phần nhà cung cấp bán: K đi vào hàm chia phần đang có (`chiaPhanBienNhan`) như một khoản không ghi «thu cho ai»: tính vào phần Tour Đảo trước, dư mới sang phần sau, đúng luật hôm nay cho khoản đối tác thu. Các dòng «Phần 1, Phần 2» nhờ vậy cộng khớp «Phải thu».
5. K + T lớn hơn tổng: giấy in đủ hai dòng đã trả và «Phải thu 0 ₫», không in dòng trả dư (như hôm nay); cảnh báo ở trang đơn (Đ7).
6. Chân trang có câu nói số K do nơi bán ghi nhận (mục 6, câu 2). Không in giá đại lý, hoa hồng, công nợ; danh sách trắng chỉ thêm K, R. Mẫu nội bộ, đơn luật cũ không đổi.

**Đ6. Hướng dẫn viên.**
1. Số cần thu R = min(phần Tour Đảo còn phải trả, max(0, X − M)). Phần Tour Đảo còn phải trả lấy từ hàm chia phần ở Đ5; đơn chỉ có Tour Đảo bán thì bằng «Phải thu». M gồm cả tiền mặt đang chờ Kế toán (đã có người cầm thì không thu lần nữa), không gồm tiền tại quầy.
2. «Việc của tôi» và trang đơn chỉ hiện một dòng tiền: «Cần thu của khách: R ₫ tiền mặt»; X = 0 thì «Đối tác không nhờ thu hộ ở đơn này»; thu đủ thì «Đã thu hộ đủ X ₫». Không hiện «Tổng tiền», «Còn lại» theo giá bán.
3. Hộp «Nhập khoản thu» của phía Tour Đảo điền sẵn R; thu khác R vẫn ghi được (tiền thật), hộp báo số lệch trước khi ghi.
4. R do một hàm thuần ở `src/shared/` tính; `receipt` (đã phụ thuộc `orders`, `billing`) và gốc lắp ráp ghép số; `billing` chỉ cấp số đã thu, **không đọc K, X**. Bài quét canh: hàm «Công nợ đại lý», cửa mở vé, bước chốt không đọc K, X.

**Đ7. Các màn đang trộn hai luồng (đơn luật mới).**

| Chỗ | Tài khoản Đối tác | Văn phòng |
|---|---|---|
| Thẻ «Thanh toán» | Nhóm khách (Tổng cộng, K, T, còn phải trả, X) tách khỏi dòng chính «Bạn còn phải trả Tour Đảo» | Như bên trái; dòng chính «Đối tác nợ Tour Đảo» |
| Danh sách khoản thu | Chỉ còn khoản phía Tour Đảo, quầy nhà cung cấp thu | Như bên trái |
| Hộp «Nhập khoản thu» | Không có; người lập có nút sửa K, X | Chỉ «Tôi thu» tiền mặt, «Khách trả tại quầy …»; điền sẵn R |
| Dòng «… đang giữ … tiền khách của đơn này, gồm cả hoa hồng» | — | Hết dòng của bên đặt |

Ô «Còn thiếu», cột «Còn thu» giữ số nợ luồng A (đã vậy từ ADR-0279, 0280); «Việc của tôi» theo Đ6. **Cảnh báo:** khi K + T lớn hơn phải thu hiện hành, trang đơn hiện «Hai số đã trả cộng lại vượt tổng … ₫» cho người xem được tiền của đơn; máy chủ không cho nâng K.

**Đ8. Đơn huỷ (đơn luật mới).**
1. K không phải tiền của Công ty: không dòng sổ, không vào «Đơn huỷ giữ cọc», không nhãn «Đã huỷ — cọc còn giữ» hay «Cọc giữ lại – khách huỷ», không duyệt hoàn, không chuyển sang đơn khác, không trừ đối soát. Riêng luật xoá đơn giữ nguyên: đơn có K > 0 vẫn là «đơn có tiền» (không nới ADR-0238 Đ4).
2. Trang đơn huỷ giữ dòng K kèm câu «Khoản này do đối tác và khách tự thu xếp.» (chữ chờ chọn).
3. Thông báo huỷ gửi khách: dòng K mang nhãn như trên biên nhận; dòng số khoản thu (hôm nay «Khách hàng đã trả trước») mang nhãn của dòng T, để không trùng tên. Câu «Theo chính sách của Tour Đảo, tiền cọc không được hoàn lại khi khách huỷ.» chỉ in khi dòng T khác 0 và nói rõ là khoản đã trả Tour Đảo (chữ chờ chọn).
4. Tiền phía Tour Đảo đã thu trước khi huỷ theo ADR-0089 nguyên vẹn.
5. Chuyển cọc vào đơn luật mới: người giữ thuộc phía đối tác thì bị từ chối (đề xuất B). Người giữ là Công ty hoặc nhân viên thì được, **trừ khi đơn nhận có K > 0**: từ chối, câu báo như chốt đang có («dễ tính hai lần…»), vì chốt cũ `DON_NHAN_CO_LOI_KHAI` chỉ nhận ra khoản khai trong sổ.
6. Chặn khai lại (ADR-0159 Đ2 mục 1) và chặn Đối tác tự huỷ đơn Trả sau còn cọc (ADR-0197 Đ4) hết bắt được đơn luật mới.

**Đ9. Trần giảm giá cho khách giữ nguyên** (không quá tổng hoa hồng của đơn). Bỏ trần là cho đối tác tự đặt giá bán, một quyết định kinh doanh riêng.

**Đ10. ADR-0183 (đang proposed): đề nghị rút.** Ô cọc đã thuộc ADR-0197; mã QR hết nghĩa từ ADR-0225; «Thu hộ đối tác» và dòng biên nhận viết lại ở Đ3–Đ6. Không mang sang công tắc «Đại lý được sửa tay Thu hộ», luật QR, việc đổi tên ô giảm giá.

**Đ11. Chữ chờ chủ chọn** (không sửa thì dùng cột khuyến nghị; trước đó bảng tham chiếu ghi `cho-chon`):

| Chỗ | Khuyến nghị | Phương án khác |
|---|---|---|
| Ô X | «Nhờ Tour Đảo thu hộ lúc check-in» | «Thu hộ đối tác» · «Tour Đảo thu của khách» |
| Dòng K ở trang đơn | «Đối tác đã thu của khách» | «Khách đã trả cho nơi bán» |
| Nút sửa K, X | «Sửa tiền khách đã trả» | «Tiền của khách» |
| Dòng K trên giấy gửi khách | «Đã trả cho nơi bán» | «Đã đặt cọc cho nơi bán» |
| Dòng T trên giấy gửi khách | «Đã trả cho Tour Đảo»; đơn có phần nhà cung cấp: «Đã trả cho Tour Đảo và tại quầy» | «Đã trả khi nhận dịch vụ» |
| Dòng của hướng dẫn viên | «Cần thu của khách» | «Thu hộ đối tác» |
| Câu từ chối khi ghi tiền khách phía đối tác | «Đơn này không ghi tiền khách trả cho đối tác vào sổ. Hãy sửa số trên đơn.» | — |

Không dùng «Khách đã trả đối tác» cho K: ở đơn luật cũ chữ này đang mang nghĩa khác (`src/shared/cong-no-dai-ly.ts:59-63`).

## 3. Ví dụ «xong khi»

Đơn mẫu: giá bán 1.050.000 ₫, không giảm giá, giá đại lý 997.500 ₫.

1. **Khách đã trả đối tác 500.000 ₫** (K = 500.000). Biên nhận: Tổng giá công bố 1.050.000 ₫ · Đã trả cho nơi bán 500.000 ₫ · **Phải thu 550.000 ₫**, chân trang có câu ghi chú. Ba số như hôm nay; khác là Sổ công nợ và trang đơn không còn dòng «đang giữ 500.000 ₫».
2. **Người lập sửa thành đã trả đủ** (đơn đã xác nhận, K = 1.050.000). Biên nhận: Đã trả cho nơi bán 1.050.000 ₫ · **Phải thu 0 ₫**. Lịch sử đơn ghi «Đối tác đã thu của khách: 500.000 ₫ → 1.050.000 ₫». Dòng «Bạn còn phải trả Tour Đảo 997.500 ₫» không đổi; vé không mở nhờ số này.
3. **Nhờ thu hộ 550.000 ₫ tiền mặt lúc check-in** (đơn «Trả lúc check-in», K = 500.000, X = 550.000).
   - Hướng dẫn viên thấy «Cần thu của khách: 550.000 ₫ tiền mặt»; không thấy «Tổng tiền», «Còn lại».
   - Biên nhận trước khi thu: Đã trả cho nơi bán 500.000 ₫ · Phải thu 550.000 ₫ · dòng phụ «trả tiền mặt cho hướng dẫn viên lúc check-in: 550.000 ₫».
   - «Nhập khoản thu» điền sẵn 550.000, «Tôi thu», tiền mặt. Ghi xong, thẻ ghi «Đã thu hộ đủ 550.000 ₫». Biên nhận: Đã trả cho nơi bán 500.000 ₫ · Đã trả cho Tour Đảo 550.000 ₫ · **Phải thu 0 ₫**.
   - Đối tác thấy «Tour Đảo đã thu hộ tiền mặt 550.000 ₫» và «Bạn còn phải trả Tour Đảo 447.500 ₫» (997.500 − 550.000). Theo đề xuất A, vé chỉ mở khi số này về 0: đối tác phải nộp 447.500 ₫ trước giờ check-in.
   - **Thu quá:** gõ 800.000 thì hộp báo «nhiều hơn số cần thu 250.000 ₫»; vẫn ghi thì giấy in Đã trả cho Tour Đảo 800.000 ₫ · Phải thu 0 ₫, trang đơn hiện «Hai số đã trả cộng lại vượt tổng 250.000 ₫». Đã thu 550.000 rồi mà nâng K lên 1.050.000: máy từ chối, K tối đa 500.000.
4. **Đơn huỷ sau khi khách đã đưa cọc 500.000 ₫** (K = 500.000, Tour Đảo chưa thu gì).
   - Thông báo huỷ gửi khách: Tổng cộng 1.050.000 ₫ · Đã trả cho nơi bán 500.000 ₫ · câu ghi chú; không có câu «tiền cọc không được hoàn lại». Nếu hướng dẫn viên đã thu 300.000 ₫: thêm dòng Đã trả cho Tour Đảo 300.000 ₫ và câu chính sách cho khoản đó.
   - Trang đơn: «Đối tác đã thu của khách 500.000 ₫», «Khoản này do đối tác và khách tự thu xếp.» Không có «Cọc giữ lại – khách huỷ», nút duyệt hoàn, nút chuyển cọc. Sổ công nợ và danh sách «Đơn huỷ giữ cọc» không có đơn này; đối tác lập đơn mới, ghi K bình thường.
5. **Đơn có phần nhà cung cấp:** 2.000.000 ₫ = phần Tour Đảo 1.000.000 + vé tắm bùn 1.000.000 trả tại quầy; K = 500.000 (đã chạy hàm chia phần thật).
   - X tối đa 500.000; gõ 1.500.000 bị từ chối.
   - Biên nhận: Tổng 2.000.000 ₫ · Đã trả cho nơi bán 500.000 ₫ · **Phải thu 1.500.000 ₫**. Phần 1 · Tour Đảo 1.000.000, Đã trả 500.000, Còn lại 500.000. Phần 2 · tắm bùn 1.000.000, Trả tại quầy 1.000.000.
   - X = 500.000, khách đã trả quầy 1.000.000: hướng dẫn viên vẫn thấy «Cần thu của khách: 500.000 ₫». Thu xong: Đã trả cho Tour Đảo và tại quầy 1.500.000 ₫ · Phải thu 0 ₫.

## 4. Thay, sửa điều nào của quyết định cũ và lời chủ cũ

Chỉ áp cho đơn luật mới. Người soạn đã đọc trọn phần quyết định của các ADR dưới đây.

| Nguồn, điều | Nguyên văn ngắn | Thay bằng |
|---|---|---|
| ADR-0132 điều 1, 3 | «khách đã trả cho bên đặt (đại lý) của đơn» kèm dấu `DECLARED`; Đối tác tự ghi thì dòng giữ hộ sinh ngay | Hết khoản người thu là bên đặt; phần quầy giữ |
| ADR-0159 Đ1 mục 2, 3, 4, 6; Đ2 mục 1 | «Khoá khi đơn chờ duyệt và sau xác nhận»; «cùng một lô sinh một khoản thu trả trước»; lời khai không vượt tổng; «Sau xác nhận đọc từ sổ»; chặn khai lại | Sửa được (Đ4); không sinh khoản thu; trần theo Đ4 mục 5; đọc cột; không chặn |
| ADR-0197 Đ2, Đ4 | «thành khoản thu tiền mặt của người lập khi xác nhận»; Đối tác không tự huỷ đơn Trả sau còn cọc | Không sinh. Đ4 hết bắt được: đảo lựa chọn (c1) của chủ 11/11 |
| ADR-0274 Đ1, Đ3 | «Khoá khi đơn rời nháp»; «Ô ẩn khi đơn chọn «Trả lúc check-in»»; sinh khoản thu lúc xác nhận | Sửa được; ô không ẩn; không sinh |
| ADR-0275 Đ1, Đ2 | người thu là bên đặt; «dòng giữ hộ sinh ngay trên bên đặt» | Không khoản thu, không dòng giữ hộ; khớp lời chủ 17/12 «chỉ ảnh hưởng đến biên lai gửi cho khách lẻ» |
| ADR-0225 Đ2 mục 3 | «Không đổi: khách trả thẳng đối tác (đối tác «Tôi thu», văn phòng chọn «Khách trả cho đại lý»)» | Hai đường đó hết; luật «chỉ thu hộ tiền mặt» giữ |
| ADR-0089 đ2, đ7, đ9, đ11, đ12; lời chủ 2/10 | đ11 «cọc là tiền của công ty, nên người giữ phải nộp»; đ12 «mặc định trừ vào kỳ đối soát đại lý»; chốt đ7 «đơn nhận đã có khoản khai» | Phía đối tác: K không phải cọc của Công ty (lời chủ 24/12). Nhân viên cầm tiền mặt: đ11 giữ. Chốt đ7 thành «đơn nhận có K > 0» |
| ADR-0120 Điều 2 | Kế toán duyệt chuyển tiền sang đơn khác | Không áp cho K; chuyển vào đơn luật mới theo Đ8 mục 5 |
| Đặc tả biên nhận đơn đối tác 6/11, Q1, Q7 | «Phải thu» là `conLai` của billing; đơn huỷ giữ nội dung thông báo huỷ | Theo Đ5, Đ8 mục 3 |
| ADR-0183 (proposed) | toàn văn | Rút (Đ10) |

Giữ nguyên: ADR-0178 Đ1 (đơn dấu Tắt: X = 0); ADR-0237 (đơn «Trả lúc check-in» có thêm ô X); ADR-0236 Đ1 (công tắc ô đặt cọc, áp cả cho form sửa); ADR-0238 Đ4; ADR-0182 Đ2 mục 1 (chữ nút «Tạo biên nhận cho khách»), trừ khi chủ chọn (2) ở câu 1.

## 5. Không làm ở quyết định này

- Phiếu bán riêng, hai cửa lập riêng, module hay bảng `bil_` cho luồng B; danh sách từng lần khách trả.
- Sửa giảm giá sau xác nhận, đối tác tự đặt giá bán: để sau, vì tổng đơn khoá sau xác nhận.
- Thu hộ ở đơn không chọn «Trả lúc check-in», bằng chuyển khoản, hay cho phần nhà cung cấp: để sau, vì sinh «Tour Đảo nợ lại đối tác» khi chưa có nút trả lại.
- Đổi chữ «hoa hồng» trên màn của đối tác; đơn «Khách lẻ»; phí huỷ theo chính sách riêng; sổ, bước chốt, cửa mở vé, hạn mức (đề xuất A, B).

## 6. Câu hỏi cho chủ

**Câu 1. Tờ giấy gửi khách của đơn đối tác gọi là gì?**
- (1) Giữ «Biên nhận»; chữ «phiếu thu» bạn nói 24/12 hiểu là tờ đang có. Được: không đổi nút, mẫu. Mất: chữ bạn vừa dùng không có trên màn.
- (2) Đổi thành «Phiếu thu». Được: đúng chữ bạn nói. Mất: «phiếu thu» dễ bị hiểu là giấy xác nhận đã nhận tiền, mà tờ này mang tên Tour Đảo, bên không nhận khoản đó.
- (3) «Phiếu thu» là tờ riêng cho từng lần khách trả. Được: khách có giấy từng lần. Mất: phải lưu từng lần trả, ngược mục tiêu 24/12.
- Khuyến nghị: (1).

**Câu 2. Biên nhận của đơn đối tác đứng tên ai, khi số «đã trả cho nơi bán» do đối tác tự ghi?**
- (1) Giữ thương hiệu và đường dây nóng Tour Đảo; thêm câu chân trang «Số tiền đã trả cho nơi bán do nơi bán ghi nhận.»; bỏ câu «Khi khách huỷ, tiền cọc không được hoàn lại…» trên mẫu này. Được: ít đổi nhất. Mất: giấy mang tên Tour Đảo vẫn có số Tour Đảo không kiểm.
- (2) Như (1), in thêm «Nơi bán: tên đối tác». Được: khách biết đã trả tiền cho ai. Mất: tên đối tác lần đầu lên giấy gửi khách.
- (3) Bỏ thương hiệu Tour Đảo, giấy đứng tên đối tác. Được: rõ trách nhiệm nhất. Mất: khách không còn thấy Tour Đảo; phải thiết kế lại phần đầu.
- Khuyến nghị: (1) ở bản này; (2) thêm sau được.

**Câu 3. Ai sửa hai số, và tới lúc nào?**
- (1) Chỉ lúc nháp như hôm nay. Được: tài khoản Đối tác không có thêm lệnh ghi nào; không nới khoá nào. Mất: khách trả thêm sau xác nhận thì biên nhận sai, hướng dẫn viên có thể thu trùng.
- (2) Người lập đơn và văn phòng (theo quyền sửa đơn đang có) sửa sau xác nhận: «khách đã trả» tới khi đơn «Hoàn thành» hoặc bị huỷ, «nhờ thu hộ» tới bước «Đối tác đã trả đủ». Bên đặt của đơn văn phòng lập hộ, người quản lý và thành viên khác của tổ chức phải nhờ người lập hoặc văn phòng. Được: không đổi bảng quyền. Mất: nới hai khoá ở cơ sở dữ liệu; tài khoản Đối tác có thêm một lệnh ghi số tiền.
- (3) Như (2), cho thêm bên đặt và người quản lý tổ chức sửa. Được: đối tác tự lo trọn. Mất: phải đổi bảng quyền.
- Khuyến nghị: (2).

## 7. Đối chiếu

- **Theo Oracle** (`docs/Ref/Oracle-crm-triet-ly-va-checklist.md`): bên có công nợ với Công ty là đối tác, khách đi tour là liên hệ của đối tác (mục II), nên không mở tài khoản phải thu cho khách: C theo. Theo nguyên lý 1, 2, 4: K một cột, «Phải thu» một hàm; sửa qua một lệnh có dấu vết; quyền theo phạm vi đơn. Lệch nguyên lý 3 và việc chứng từ chỉ mang số đã xác minh, nêu dưới.
- **Theo MWG** (`docs/Ref/MWG-5-tru-cot.md`): T1, T2: biên nhận, màn của hướng dẫn viên, trang đơn đọc cùng một hàm. T3: máy đưa số cần thu. T4: bước nhỏ; nên thống nhất bằng văn bản với Kế toán và vài đối tác cách dùng ô thu hộ trước khi viết mã.
- **Kernel 18** (`docs/kernel-18.md`): dòng 6 (biên nhận), 9 (bỏ bước Kế toán xác nhận tiền phía đối tác), 12 (nhật ký sửa K, X); dòng 10, 13 thuộc đề xuất B. Sửa tờ khai dòng 6, 9 khi thi công.
- **Hiến chương** (`docs/ARCHITECTURE.md` Phần I): 1.1; 4.3 (một sổ: giữ; luồng A không đọc K, X); 4.4; 5.3 (ghép ở `receipt`, không vòng phụ thuộc); 5.4; 5.12; 5.27.
- **Chỗ lệch cần chủ chấp nhận rõ:**
  - **5.23** (giá trị tự khai «không lên chứng từ … cho tới khi một người khác người khai xác minh»): biên nhận in K. Chủ đã chọn hướng này 24/12; ADR-0275 Đ2 là tiền lệ. Bù lại: câu ghi chú trên giấy; K không vào số nào của Công ty.
  - **5.1** (bất biến hai lớp): trần của K, X chỉ canh ở máy chủ, vì phải thu hiện hành sau xác nhận là số tính, trigger không đọc đúng được.
  - **Nới hàng rào đã ghi sổ** (`docs/SO-HANG-RAO.md`): dòng 918 (hai vế: «không vượt tổng» về máy chủ, «khoá sau xác nhận» nới); dòng 919 (`chanKhaiCocLai` không áp; `DON_NHAN_CO_LOI_KHAI` thay bằng chốt «đơn nhận có K > 0»); khoá «đơn đã xong» cho riêng cột K. Dòng 920 (số khai không mở vé): mục đích giữ, cơ chế đổi sang cửa của đề xuất A và bài quét ở Đ6.
  - **HC-5.19:** cần một câu cho phép như các lần trước.
- **Chọn:** hai ô trên đơn, không thêm bảng, module, ô quyền. Lỗi thật nó chặn: thu trùng lúc check-in; biên nhận sai vì không sửa được số đã trả; đơn huỷ treo «cọc còn giữ»; Kế toán xác nhận tiền mình không thấy.

## 8. Cửa một chiều hay hai chiều; cách lùi

Hai chiều về mã và màn; cột X và trigger mới ở lại vô hại. Một chiều mềm về dữ liệu: đơn đã xác nhận theo luật mới không có khoản thu phía đối tác trong sổ, và không ghi bù được vì K là số tự khai. Cách lùi: đơn mang dấu giữ luật mới tới khi xong; đơn xác nhận sau ngày lùi về luật cũ.

## 9. Chuyển tiếp và thứ tự phát hành

- **Cùng bản với đề xuất B** (điều kiện cứng): thiếu Đ5, Đ6 thì hướng dẫn viên thấy «Còn lại» bằng cả giá bán và thu trùng. A đi trước.
- Đơn luật cũ đang mở: giữ màn và luật cũ tới khi «Hoàn thành» hoặc huỷ.
- Nháp có số khai, xác nhận sau ngày áp: thành đơn luật mới; số khai ở lại cột làm K, không sinh khoản thu.
- Trước khi phát hành: sửa xong các bài Hướng dẫn; trình chủ danh sách đơn đối tác đang mở, đọc từ bản chạy thật.

## 10. Cho người thi công

- **`orders`:** `src/modules/orders/repository.ts:233` (trả K = 0 khi rời nháp) → trả K sống, thêm X. `src/modules/orders/index.ts:293`, `:1791`, `:2061` → thêm cổng X. Lệnh mới sửa K, X: cổng `orders`, hỏi `can(staff, "order.modify", …)`; trần so với phải thu hiện hành (`computeEffectiveMoney`, `repository.ts:1561`), T qua `ctx.daThuCuaDon` đã có (`src/index.ts:840`), phần Tour Đảo qua `src/shared/chia-phan-nguoi-ban.ts:40`. `src/modules/orders/xac-nhan-chung.ts:375` → không sinh khoản thu (điểm giao với B).
- **`billing`:** `src/modules/billing/dat-coc.ts:28-36`, `:108-147` không áp cho đơn luật mới; `src/modules/billing/coc.ts:31`, `:208`, `:320` theo Đ8 mục 5 (số K do gốc lắp ráp tiêm); công bố thêm số M. Không đọc K, X.
- **Ghép số:** hàm thuần mới ở `src/shared/` (Phải thu, R, cảnh báo vượt); `receipt` ghép cho biên nhận, trang đơn, «Việc của tôi» (thay dấu `banLe` ở `src/modules/billing/index.ts:705-759`). Luật thuần phải sửa: `src/shared/ben-kia-hien-thi.ts:26-37`, `so-tien-ghi-thu.ts:6-14`, `tra-luc-checkin.ts:72`, `nut-khoan-thu.ts:47`, `so-cong-no-hien-thi.ts:7-11`.
- **Biên nhận:** `src/modules/receipt/rules.ts:49-115` (đưa K vào `chiaPhanBienNhan`), `:132-184`; `src/modules/receipt/index.ts:48-54`; `src/shared/contracts.ts:3323`; `src/shared/order-confirmation.ts:262-270`, `:339-354` (nhãn `:341`), `:367-377`, `:386-402`.
- **Màn:** `web/order-form.ts:701-712`, `:871`, `:1486-1494`, `:1566-1573`; `public/order-form.html:58`. `web/order.ts:691-713`, `:722-743`, `:755-762`, `:859`, `:1159-1166`, `:1279-1298`, `:1763-1768`. `web/viec-cua-toi.ts:584-593`, `:607` (hôm nay: «Tổng tiền», «Còn lại» theo giá bán).
- **Migration** (một tệp mới; số đặt sau khi quét mọi nhánh, đang thấy lớn nhất 0241): thêm cột X; dựng lại `orders_declared_deposit_locked` (0136:16-18; X khoá cùng điều kiện «đang chờ xác nhận»), bỏ vế đơn luật mới khỏi `orders_declared_deposit_within_total`; dựng lại `orders_delivered_lock` (bài `src/migrations-orders-da-giao.test.ts`) và `orders_trash_frozen_update` (0196:134, bài ở `src/migrations-thung-rac-don.test.ts:272`). Sửa `docs/data-dictionary.json`, chạy `npm run dict`.
- **Giữ nguyên:** luật xoá ở `src/modules/orders/thung-rac-route.ts:44`, `:95`, `thung-rac-repo.ts:124`; ô quyền `src/shared/permissions.ts:117`, `:161` (`order.modify` không nằm trong hai danh sách cờ ở `:515-522`, nên «của mình» là người lập, `:568`).
- **Bất biến:** `scripts/audit-checks.mjs:1097` (R-BIL-DC2) miễn đơn luật mới.
- **Bài kiểm (đỏ trước, xanh sau):** năm ví dụ mục 3 từng đồng; trần K, X kể cả sau khi thêm, bớt khách; ai sửa được, ai 403; chuyển cọc vào đơn có K > 0 bị từ chối; bài quét của Đ6; danh sách trắng `src/modules/receipt/bien-nhan.test.ts`; đơn luật cũ ra đúng số cũ. Hàng rào mới ghi vào `docs/SO-HANG-RAO.md`.
- **Kịch bản Chrome:** `docs/KICH-BAN-CHROME.md` dòng 7, 10, 11, 16; thêm kịch bản «Việc của tôi»; rồi người chấm giao diện. **Bảng tham chiếu** (công thức z34): khai chữ của Đ11; sửa các dòng về số khai, «Phải thu (biên nhận HD-02-DT)», «Trả lúc check-in».
- **Bài Hướng dẫn:** `src/shared/huong-dan-doi-tac.ts:63`, `:105-108`, `:126` (bỏ «số này thành khoản thu…», «Tự ghi "Tôi thu"…»; sửa tên nút cũ «Xem ảnh gửi khách»; thêm ô thu hộ, cách sửa số, ai phải nhờ văn phòng). `src/shared/huong-dan-hdv.ts:58`, `:65`, `:113-120`, `:182`. Hướng dẫn Bán hàng, Kế toán: chưa mở.

## 11. Giao diện với đề xuất A và B (giả định của người soạn)

Đã đọc lướt bản A, B đang soạn tối 24/12 (có thể còn đổi).
- **B** đặt dấu theo đơn lúc xác nhận, công bố hàm «đơn này theo luật mới?» (C hỏi hàm đó, kể cả cho nháp), và đóng ở máy chủ mọi đường ghi tiền khách phía đối tác. C bỏ lối vào trên màn, đề nghị câu từ chối ở Đ11.
- **B** định số «Đã thu» của luồng A và dòng thu hộ lúc chốt. C không dùng số đó trên giấy: giấy dùng T, hướng dẫn viên dùng M. Số 447.500 ₫ ở ví dụ 3 là số của B, đúng hành vi hôm nay (tiền mặt hướng dẫn viên «Tôi thu» tính ngay).
- **A** không đọc K, X và giữ «hết nợ mới mở vé», cả với đơn «Trả lúc check-in».
- **Chỗ chưa khớp, cần phiên điều phối giao rõ:** (1) số khai của đơn luật mới lúc xác nhận phải là «không sinh khoản thu, đơn vẫn xác nhận, số ở lại cột», không phải «từ chối xác nhận»; (2) B giả định C sửa form «Đã chuyển tiền» (bỏ dòng «Khách đã trả bạn … ₫»), C chưa nhận; (3) bước chốt còn bị chặn bởi «khách trả dư», «cọc trả sau ở tay đối tác» hay không là việc của B.

## 12. Điều chưa kiểm, điều chưa chắc

- Đã chạy hàm thật bằng `node --test` (tệp thử ở thư mục nháp): `buildConfirmation` mẫu HD-02-DT hôm nay; `chiaPhanBienNhan` với K đưa vào như khoản không ghi «thu cho ai» (ví dụ 5); `cauNhacCheckin`, `soTienDienSan`. Các số «sau khi tách» khác là đi tay, chưa có mã.
- Chưa nhìn màn chạy thật; chưa có số liệu thật (số đơn có số khai, có «Trả lúc check-in», có phần nhà cung cấp).
- Chưa chắc: M gồm cả tiền mặt đang chờ Kế toán là lựa chọn của người soạn, cần Kế toán xác nhận; nháp chưa có bản chụp người bán nên phần Tour Đảo lúc lưu là số dự kiến, lúc xác nhận kiểm lại.
- Chưa chắc: tài khoản lai Bán hàng + Đối tác thuộc phía nào; công tắc ô đặt cọc Tắt thì đối tác không ghi được K; khách báo đã trả đối tác mà X còn dương thì hướng dẫn viên phải gọi người lập hoặc văn phòng.
- Chưa đi tay: đơn có «Giảm sau khi giao»; đơn huỷ có tiền tại quầy. Chưa mở: `web/confirmation-image.ts`, `web/confirmation-dialog.ts`, `web/phan-doi-tac.ts`, `web/so-cong-no.ts`, `web/home.ts`. Bản A, B mới đọc lướt.

## 13. Vòng kiểm

Người kiểm độc lập (chỉ đọc, 24/12): «đủ trình chủ nếu sửa hai điểm chặn và các điểm nặng». Người soạn tự mở mã kiểm lại mười hai điểm, đều đúng; riêng điểm 6 dẫn một tệp không có trong bản làm việc (`src/modules/orders/ban-hang-phu-trach.ts`), ý vẫn đúng theo `src/index.ts:593`, `src/shared/cong-no-dai-ly.ts:66`. Bản 2 sửa:

1. (chặn) Trần K, X: bỏ trigger so với `orders.total`; máy chủ so với phải thu hiện hành; ghi lệch 5.1 (Đ4 mục 5, mục 7).
2. (chặn) Đơn có phần nhà cung cấp: K vào hàm chia phần đang có; X, R chỉ tính phần Tour Đảo; ví dụ 5.
3. Tách ba con số T, «Đã thu» của luồng A, M (Đ5 mục 1, mục 11).
4. K + T vượt tổng: giấy in gì, cảnh báo ở đâu, không cho nâng K (Đ5 mục 5, Đ7).
5. Chuyển cọc vào đơn có K > 0: từ chối (Đ8 mục 5).
6. Viết lại ai sửa được, ai phải nhờ (Đ4 mục 3); thêm điều cần chủ chấp nhận ở mục 1; gộp vào câu 3.
7. Mục 10 thêm `orders_trash_frozen_update`, khoá X khi chờ xác nhận. Luật xoá giữ nguyên, K > 0 vẫn là «đơn có tiền», vì nới là bỏ một hàng rào (Đ8 mục 1).
8. Mục 7 nêu đủ dòng 918, 919, 920 của sổ hàng rào.
9. `billing` không đọc K, X; hàm thuần ở `src/shared/`, ghép ở `receipt`; bài quét (Đ6 mục 4).
10. «Phía đối tác» thành hai vế «hoặc», khớp đề xuất B (Đ1).
11. Thông báo huỷ có cả K và T: hai nhãn khác nhau (Đ8 mục 3).
12. Bỏ chữ «Khách đã trả đối tác» cho K (Đ11).

Bản 2 chưa được kiểm lại.
