# Đề xuất quyết định C: Luồng B — Nền tảng không theo dõi nợ của khách với đối tác, chỉ hỗ trợ lập phiếu thu

- Trạng thái: **chủ đã duyệt 25/12/2026, «ok theo khuyến nghị»** (nguyên văn và phạm vi: dòng «Lời duyệt» ở đầu `TRANG-GHEP.md`); trước đó là đề xuất. AI soạn, không tự duyệt. Chưa có số ADR (phiên trên máy của chủ đặt số khi chép vào docs/adr/). Mã được đọc: 9418fd4d.
- Nguồn: lời chủ 24/12/2026, chép ở đầu `docs/superpowers/specs/2026-12-24-nghien-cuu-tach-hai-luong-thanh-toan.md`. Việc lớn (tiền, dữ liệu). Bản 4, sửa sau ba lượt kiểm (mục 13).
- **xây trên lỗ đang hở: HC-5.19** (có migration mới trên bảng `orders`). HC-4.2 không chạm.
- Viết tắt: **K** = số khách đã trả phía đối tác (phía đối tác tự ghi); **X** = số «nhờ Tour Đảo thu hộ»; **T** = số «khách đã trả phía Tour Đảo» in trên giấy; **M** = tiền mặt phía Tour Đảo đã thu ở phần Tour Đảo; **đơn luật mới** = đơn mang dấu của đề xuất B.

## 1. Tóm tắt cho chủ

1. **Đổi gì.** Với đơn của đối tác, Nền tảng thôi ghi sổ và thôi nhắc tiền khách trả cho đối tác. Phía đối tác chỉ còn tự ghi hai ô trên đơn: «khách đã trả» và «nhờ Tour Đảo thu hộ lúc check-in».
2. Biên nhận gửi khách vẫn in «đã trả», «còn phải trả», lấy từ hai ô đó và tiền Tour Đảo đã thật thu. Hướng dẫn viên thấy một dòng «Cần thu của khách … ₫», thay cho số còn lại theo giá bán.
3. Tài khoản Đối tác không còn ghi khoản thu nào; Kế toán không còn bấm «Bên kia đã nhận» cho tiền khách trả đối tác. Đơn huỷ: tiền khách đã đưa đối tác không vào danh sách cọc của Công ty, không ai đòi.
4. **Vì sao.** Lời bạn tối 24/12: không theo dõi công nợ của đối tác với khách, chỉ hỗ trợ lập phiếu thu.
5. **Được, mất.** Được: sổ của Công ty chỉ còn tiền của Công ty; người lập đơn sửa được số khách đã trả sau xác nhận; hướng dẫn viên không thu trùng. Mất: số trên biên nhận do đối tác tự ghi, không ai kiểm; đơn huỷ thì bỏ quyền đòi cọc theo luật 2/10 (bạn đã chọn 24/12).
6. **Cần bạn quyết** ba câu ở mục 6: tên tờ giấy; biên nhận đứng tên ai; ai sửa hai số và tới lúc nào. Bảy chỗ chữ ở Đ11: không chọn khác thì dùng chữ khuyến nghị. Phải phát hành cùng bản với đề xuất B.
7. **Cần bạn chấp nhận rõ khi duyệt** (mỗi điều kèm lý do):
    - Giấy gửi khách mang số tự khai: Tour Đảo không kiểm được số này.
    - Tài khoản Đối tác có thêm một lệnh ghi số tiền sau khi đơn xác nhận, số đó in lên giấy gửi khách, dùng quyền sửa đơn đang có: thiếu nó thì biên nhận sai, dễ thu trùng.
    - Luật «hai số không vượt phần khách còn phải trả» chỉ máy chủ canh: tổng của đơn sau xác nhận là số tính, cơ sở dữ liệu không canh được.
    - Ô «khách đã trả» hiện cả khi chọn «Trả lúc check-in», ngược điều bạn duyệt 17/12: khách thường đưa cọc cho đối tác rồi trả nốt lúc check-in.
    - Thu hộ chỉ có ở đơn «Trả lúc check-in»; đơn khác hiện «Đối tác không nhờ thu hộ»: thu hộ ở đơn khác dễ sinh khoản Tour Đảo nợ lại đối tác khi chưa có nút trả lại.
    - Hướng dẫn viên thu nhiều hơn số nhờ thu hộ vẫn ghi được, phần vượt số đối tác nợ thì Tour Đảo nợ lại đối tác: tiền đã cầm thì phải vào sổ.
    - Rút đề xuất cũ về «Thu hộ đối tác» (7/11, chưa duyệt), kèm công tắc «đại lý được sửa tay Thu hộ» và luật mã QR: phần còn dùng đã viết lại ở đây.
    - Phương án khuyến nghị của câu 2 bỏ câu «Khi khách huỷ, tiền cọc không được hoàn lại…» khỏi biên nhận đơn đối tác; thông báo huỷ gửi khách cũng không in câu đó cho phần khách đã trả đối tác: cọc nay là việc giữa đối tác và khách.
    - Tiền mặt nhân viên đã ghi thu mà Kế toán chưa xác nhận vẫn tính là hướng dẫn viên đã thu: để không thu của khách lần nữa.
    - Đơn có số «khách đã trả» (kể cả đơn huỷ) vẫn là «đơn có tiền», chỉ Quản trị hệ thống xoá được: không nới hàng rào đang có.
    - Nới ba hàng rào quanh ô cọc; xây khi diễn tập khôi phục dữ liệu còn mở.

## 2. Quyết định

**Đ1. Phạm vi.** Áp cho đơn luật mới và nháp của đơn đối tác sẽ theo luật mới (mốc bắt đầu do đề xuất B định); đơn luật cũ giữ nguyên. «Phía đối tác» theo đúng chữ của đề xuất B: khoản thu của đơn luật mới bị từ chối khi (1) người **thu** là bên đặt, hoặc (2) người **ghi** là tài khoản giữ quyền Đối tác, bất kể chọn người thu nào (kể cả «Công ty thu», «Khách trả tại quầy»).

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
5. Luật số, **chỉ canh ở máy chủ** (một hàm thuần; lúc lưu, lúc xác nhận, mỗi lần sửa). Trần: K ≤ phải thu hiện hành − T; X ≤ phần Tour Đảo − K (vế phải âm thì coi là 0); X > 0 chỉ ở đơn «Trả lúc check-in». Lệnh sửa **chỉ kiểm ô được đổi trong lần đó**, và chỉ cấm **nâng** vượt trần; hạ thì luôn được. Ô không đổi giữ nguyên dù đang vượt (ví dụ sau khi bớt khách): không ai bị buộc hạ số khách đã trả thật; giấy in «Phải thu 0 ₫», trang đơn cảnh báo (Đ7). Phải thu hiện hành là số tính của `orders` (sau xác nhận, sửa số khách nằm ở bảng điều chỉnh, không ở cột `total`), nên cơ sở dữ liệu chỉ canh K, X ≥ 0 và khoá theo trạng thái.
6. Mỗi lần sửa là một lệnh, một lô, có khoá lạc quan và nhật ký trước → sau.

**Đ5. Biên nhận gửi khách của đơn luật mới (mẫu HD-02-DT).**
1. Ba con số, không gộp. **T** giữ nguồn biên nhận đang dùng (`soTienBienNhan`): mọi khoản thu còn hiệu lực, gồm tiền tại quầy và khoản đang chờ Kế toán; với đơn luật mới nó tự hết khoản phía đối tác. «Đã thu» của luồng A thuộc đề xuất B, chỉ gồm khoản đã về hoặc đã xác nhận; T lớn hơn số đó khi còn khoản chờ Kế toán. **M** chỉ dùng cho hướng dẫn viên.
2. Phải thu = max(0, «còn lại» của `billing` − K).
3. Thứ tự dòng: «Tổng giá công bố» (hoặc «Tạm tính»); «Giảm giá»; dòng K khi K ≠ 0; dòng T khi T ≠ 0; «Phải thu» (dòng nhấn mạnh duy nhất); khi R > 0 thêm dòng phụ về phần trả tiền mặt lúc check-in.
4. Đơn có phần nhà cung cấp bán: K đi vào hàm chia phần đang có (`chiaPhanBienNhan`) như một khoản không ghi «thu cho ai»: tính vào phần Tour Đảo trước, dư mới sang phần sau, đúng luật hôm nay cho khoản đối tác thu. Các dòng «Phần 1, Phần 2» nhờ vậy cộng khớp «Phải thu».
5. K + T lớn hơn tổng: giấy in đủ hai dòng đã trả và «Phải thu 0 ₫», không in dòng trả dư (như hôm nay); cảnh báo ở trang đơn (Đ7).
6. Chân trang có câu nói số K do nơi bán ghi nhận (mục 6, câu 2). Không in giá đại lý, hoa hồng, công nợ; danh sách trắng chỉ thêm K, R. Mẫu nội bộ, đơn luật cũ không đổi.

**Đ6. Hướng dẫn viên.**
1. Số cần thu R = min(phần Tour Đảo còn phải trả, max(0, X − M)). Phần Tour Đảo còn phải trả lấy từ hàm chia phần ở Đ5; đơn chỉ có Tour Đảo bán thì bằng «Phải thu». M gồm cả tiền mặt đang chờ Kế toán (đã có người cầm thì không thu lần nữa), không gồm tiền tại quầy.
2. «Việc của tôi» và trang đơn chỉ hiện một dòng tiền: «Cần thu của khách: R ₫ tiền mặt»; X = 0 thì «Đối tác không nhờ thu hộ ở đơn này»; thu đủ thì «Đã thu hộ đủ X ₫». Không hiện «Tổng tiền», «Còn lại» theo giá bán.
3. Hộp «Nhập khoản thu» của phía Tour Đảo điền sẵn R; thu khác R vẫn ghi được (tiền thật), hộp báo số lệch trước khi ghi. Tiền thu được tính cho đối tác ở luồng A; vượt số đối tác nợ thì Tour Đảo nợ lại đối tác.
4. R do một hàm thuần ở `src/shared/` tính; `receipt` (đã phụ thuộc `orders`, `billing`) và gốc lắp ráp ghép số; `billing` chỉ cấp số đã thu, **không đọc K, X**.
5. Hướng dẫn viên không sửa X. Khách nói «đã trả đối tác rồi»: không thu, gọi người lập đơn hoặc văn phòng (Bán hàng đã lập đơn hoặc đang là người phụ trách, Quản trị, Quản trị hệ thống) hạ X; Kế toán không sửa được.
6. Số nợ (hàm «Công nợ đại lý»), cửa mở vé, hạn mức, «Hoàn thành» không đọc K lẫn X (có bài quét). Riêng lệnh chốt nhận R do gốc lắp ráp tiêm và **chặn khi R > 0**, đúng công thức R ở gạch 1 của Đ6; đây là một luật chung của cả ba bản (bản B, câu 4). Lý do: sau bước chốt máy chủ từ chối mọi khoản thu, chốt sớm thì tiền mặt nằm ngoài sổ. R tính từ K và X, nên người lập đơn nâng K hoặc hạ X là gỡ được chốt chặn: đó là lời của phía đối tác về việc Tour Đảo còn phải thu bao nhiêu, không phải số nợ.

**Đ7. Các màn đang trộn hai luồng (đơn luật mới).**

| Chỗ | Tài khoản Đối tác | Văn phòng |
|---|---|---|
| Thẻ «Thanh toán» | Nhóm khách (Tổng cộng, K, T, còn phải trả, X) tách khỏi dòng chính «Bạn còn phải trả Tour Đảo» | Như bên trái; dòng chính «Đối tác nợ Tour Đảo» |
| Danh sách khoản thu | Chỉ còn khoản phía Tour Đảo, quầy nhà cung cấp thu | Như bên trái |
| Hộp «Nhập khoản thu» | Không có: tài khoản Đối tác không ghi khoản thu nào ở đơn luật mới; người lập có nút sửa K, X | Chỉ «Tôi thu» tiền mặt, «Khách trả tại quầy …»; điền sẵn R |
| Dòng «… đang giữ … tiền khách của đơn này, gồm cả hoa hồng» | — | Hết dòng của bên đặt |

Ô «Còn thiếu», cột «Còn thu» giữ số nợ luồng A (đã vậy từ ADR-0279, 0280); «Việc của tôi» theo Đ6. **Cảnh báo:** khi K + T lớn hơn phải thu hiện hành, trang đơn hiện «Hai số đã trả cộng lại vượt tổng … ₫» (chữ chờ chọn). Máy chủ chỉ cấm **nâng** số đang vượt, không buộc hạ.

**Đ8. Đơn huỷ (đơn luật mới).**
1. K không phải tiền của Công ty: không dòng sổ, không vào «Đơn huỷ giữ cọc», không nhãn «Đã huỷ — cọc còn giữ» hay «Cọc giữ lại – khách huỷ», không duyệt hoàn, không chuyển sang đơn khác, không trừ đối soát. Riêng luật xoá giữ nguyên: đơn có K > 0 vẫn là «đơn có tiền» (không nới ADR-0238 Đ4).
2. Trang đơn huỷ giữ dòng K kèm câu «Khoản này do đối tác và khách tự thu xếp.» (chữ chờ chọn).
3. Thông báo huỷ gửi khách: dòng K mang nhãn như trên biên nhận; dòng số khoản thu (hôm nay «Khách hàng đã trả trước») mang nhãn của dòng T, để không trùng tên. Câu «Theo chính sách của Tour Đảo, tiền cọc không được hoàn lại khi khách huỷ.» chỉ in khi dòng T khác 0 và nói rõ là khoản đã trả Tour Đảo (chữ chờ chọn).
4. Tiền phía Tour Đảo đã thu trước khi huỷ theo ADR-0089 nguyên vẹn.
5. Chuyển cọc vào đơn luật mới: người giữ thuộc phía đối tác thì bị từ chối (đề xuất B). Người giữ là Công ty hoặc nhân viên thì được, **trừ khi đơn nhận có K > 0**: từ chối như chốt đang có («dễ tính hai lần…»), vì chốt cũ `DON_NHAN_CO_LOI_KHAI` chỉ nhận ra khoản khai trong sổ.
6. Chặn khai lại (ADR-0159 Đ2 mục 1) và chặn Đối tác tự huỷ đơn Trả sau còn cọc (ADR-0197 Đ4) hết bắt được đơn luật mới.

**Đ9. Trần giảm giá cho khách giữ nguyên** (không quá tổng hoa hồng của đơn). Bỏ trần là cho đối tác tự đặt giá bán, một quyết định kinh doanh riêng.

**Đ10. ADR-0183 (đang proposed): đề nghị rút.** Ô cọc đã thuộc ADR-0197; mã QR hết nghĩa từ ADR-0225; «Thu hộ đối tác» và dòng biên nhận viết lại ở Đ3–Đ6. Không mang sang công tắc «Đại lý được sửa tay Thu hộ», luật QR, việc đổi tên ô giảm giá.

**Đ11. Bảy chỗ chữ chờ chủ chọn** (không chọn khác thì dùng cột khuyến nghị; ba câu ghi «chữ chờ chọn» ở Đ7, Đ8 cũng vậy):

| Chỗ | Khuyến nghị | Phương án khác |
|---|---|---|
| Ô X | «Nhờ Tour Đảo thu hộ lúc check-in» | «Thu hộ đối tác» · «Tour Đảo thu của khách» |
| Dòng K ở trang đơn | «Đối tác đã thu của khách» | «Khách đã trả cho nơi bán» (không dùng «Khách đã trả đối tác»: đang mang nghĩa khác ở đơn luật cũ, `src/shared/cong-no-dai-ly.ts:59-63`) |
| Nút sửa K, X | «Sửa tiền khách đã trả» | «Tiền của khách» |
| Dòng K trên giấy gửi khách | «Đã trả cho nơi bán» | «Đã đặt cọc cho nơi bán» |
| Dòng T trên giấy gửi khách | «Đã trả cho Tour Đảo»; đơn có phần nhà cung cấp: «Đã trả cho Tour Đảo và tại quầy» | «Đã trả khi nhận dịch vụ» |
| Dòng của hướng dẫn viên | «Cần thu của khách» | «Thu hộ đối tác» |
| Câu từ chối khi ghi tiền khách phía đối tác | «Đơn này không ghi tiền khách trả cho đối tác vào sổ. Hãy sửa số trên đơn.» | — |

## 3. Ví dụ «xong khi»

Đơn mẫu: giá bán 1.050.000 ₫, không giảm giá, giá đại lý 997.500 ₫.

1. **Khách đã trả đối tác 500.000 ₫** (K = 500.000). Biên nhận: Tổng giá công bố 1.050.000 ₫ · Đã trả cho nơi bán 500.000 ₫ · **Phải thu 550.000 ₫**, chân trang có câu ghi chú. Ba số như hôm nay; khác là Sổ công nợ và trang đơn không còn dòng «đang giữ 500.000 ₫».
2. **Người lập sửa thành đã trả đủ** (đơn đã xác nhận, K = 1.050.000). Biên nhận: Đã trả cho nơi bán 1.050.000 ₫ · **Phải thu 0 ₫**. Lịch sử đơn ghi «Đối tác đã thu của khách: 500.000 ₫ → 1.050.000 ₫». Dòng «Bạn còn phải trả Tour Đảo 997.500 ₫» không đổi; vé không mở nhờ số này.
3. **Nhờ thu hộ 550.000 ₫ tiền mặt lúc check-in** (đơn «Trả lúc check-in», K = 500.000, X = 550.000).
   - Hướng dẫn viên thấy «Cần thu của khách: 550.000 ₫ tiền mặt»; không thấy «Tổng tiền», «Còn lại».
   - Biên nhận trước khi thu: Đã trả cho nơi bán 500.000 ₫ · Phải thu 550.000 ₫ · dòng phụ «trả tiền mặt cho hướng dẫn viên lúc check-in: 550.000 ₫».
   - «Nhập khoản thu» điền sẵn 550.000, «Tôi thu», tiền mặt. Ghi xong, thẻ ghi «Đã thu hộ đủ 550.000 ₫». Biên nhận: Đã trả cho nơi bán 500.000 ₫ · Đã trả cho Tour Đảo 550.000 ₫ · **Phải thu 0 ₫**.
   - Nếu đối tác chưa chuyển gì: đối tác thấy «Tour Đảo đã thu hộ tiền mặt 550.000 ₫», «Bạn còn phải trả Tour Đảo 447.500 ₫».
   - **Vé** mở khi nợ với Tour Đảo về 0 (hôm nay cũng vậy; đề xuất A chỉ bỏ vế «sổ ghi khách trả đủ giá bán»). Đã chạy `tinhConLai`: (i) đối tác chuyển trước 447.500 ₫ thì Phiếu còn 550.000 ₫, vé vẫn khoá, và mở **đúng lúc** hướng dẫn viên ghi xong khoản thu hộ 550.000 ₫, không sớm hơn; (ii) muốn có vé trước giờ check-in thì đối tác phải chuyển đủ 997.500 ₫; khi hướng dẫn viên thu hộ 550.000 ₫, Tour Đảo nợ lại đối tác 550.000 ₫, theo đề xuất B chỉ trả lại được sau bước chốt. Ở (ii), bước chốt bị chặn vì «còn phải thu hộ 550.000 ₫» tới khi khoản thu được ghi hoặc X được hạ.
   - **Thu quá:** gõ 800.000 thì hộp báo «nhiều hơn số cần thu 250.000 ₫»; vẫn ghi thì giấy in Đã trả cho Tour Đảo 800.000 ₫ · Phải thu 0 ₫, trang đơn hiện «Hai số đã trả cộng lại vượt tổng 250.000 ₫». Đã thu 550.000 rồi mà nâng K lên 1.050.000: máy từ chối.
   - **Bớt khách sau khi đã thu một phần:** đã thu 300.000, rồi bớt còn một khách (tổng 525.000). K = 500.000 giữ nguyên dù vượt; hạ X từ 550.000 xuống 300.000 là lưu được, không phải hạ K. Giấy in Đã trả cho nơi bán 500.000 ₫ · Đã trả cho Tour Đảo 300.000 ₫ · Phải thu 0 ₫; trang đơn cảnh báo vượt 275.000 ₫; R = 0, chốt không bị chặn.
4. **Đơn huỷ sau khi khách đã đưa cọc 500.000 ₫** (K = 500.000, Tour Đảo chưa thu gì).
   - Thông báo huỷ gửi khách: Tổng cộng 1.050.000 ₫ · Đã trả cho nơi bán 500.000 ₫ · câu ghi chú; không có câu «tiền cọc không được hoàn lại». Nếu hướng dẫn viên đã thu 300.000 ₫: thêm dòng Đã trả cho Tour Đảo 300.000 ₫ và câu chính sách cho khoản đó.
   - Trang đơn: «Đối tác đã thu của khách 500.000 ₫», «Khoản này do đối tác và khách tự thu xếp.» Không có «Cọc giữ lại – khách huỷ», nút duyệt hoàn, nút chuyển cọc. Sổ công nợ và danh sách «Đơn huỷ giữ cọc» không có đơn này.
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
| ADR-0120 Điều 2; đặc tả biên nhận đơn đối tác 6/11 (Q1, Q7) | Kế toán duyệt chuyển tiền sang đơn khác; «Phải thu» là `conLai` của billing; đơn huỷ giữ nội dung thông báo huỷ | Chuyển cọc theo Đ8 mục 5; biên nhận theo Đ5, Đ8 mục 3 |
| ADR-0183 (proposed) | toàn văn | Rút (Đ10) |

Giữ nguyên: ADR-0178 Đ1 (đơn dấu Tắt: X = 0); ADR-0237 (đơn «Trả lúc check-in» có thêm ô X); ADR-0236 Đ1 (công tắc ô đặt cọc, áp cả cho form sửa); ADR-0238 Đ4; ADR-0182 Đ2 mục 1 (chữ nút), trừ khi chủ chọn (2) ở câu 1.

## 5. Không làm ở quyết định này

- Phiếu bán riêng, hai cửa lập riêng, module hay bảng `bil_` cho luồng B; danh sách từng lần khách trả.
- Sửa giảm giá sau xác nhận, đối tác tự đặt giá bán: để sau, vì tổng đơn khoá sau xác nhận.
- Thu hộ ở đơn không chọn «Trả lúc check-in», bằng chuyển khoản, hay cho phần nhà cung cấp: để sau, vì sinh «Tour Đảo nợ lại đối tác» khi chưa có nút trả lại.
- Đổi chữ «hoa hồng» trên màn của đối tác; đơn «Khách lẻ»; phí huỷ theo chính sách riêng; «thu đủ số nhờ thu là mở vé»; sổ, bước chốt, cửa mở vé, hạn mức (đề xuất A, B).

## 6. Câu hỏi cho chủ

**Câu 1. Tờ giấy gửi khách của đơn đối tác gọi là gì?**
- (1) Giữ «Biên nhận»; chữ «phiếu thu» bạn nói 24/12 hiểu là tờ đang có. Được: không đổi nút, mẫu. Mất: chữ bạn vừa dùng không có trên màn.
- (2) Đổi thành «Phiếu thu». Được: đúng chữ bạn nói. Mất: dễ bị hiểu là giấy xác nhận đã nhận tiền, mà tờ này mang tên Tour Đảo, bên không nhận khoản đó.
- (3) «Phiếu thu» là tờ riêng cho từng lần khách trả. Được: khách có giấy từng lần. Mất: phải lưu từng lần trả, ngược mục tiêu 24/12.
- Khuyến nghị: (1).

**Câu 2. Biên nhận của đơn đối tác đứng tên ai, khi số «đã trả cho nơi bán» do đối tác tự ghi?**
- (1) Giữ thương hiệu và đường dây nóng Tour Đảo; thêm câu chân trang «Số tiền đã trả cho nơi bán do nơi bán ghi nhận.»; **bỏ** câu «Khi khách huỷ, tiền cọc không được hoàn lại…» khỏi biên nhận đơn đối tác, vì cọc nay là việc giữa đối tác và khách. Được: ít đổi nhất. Mất: giấy mang tên Tour Đảo vẫn có số Tour Đảo không kiểm; khách không còn đọc thấy luật cọc trên giấy.
- (2) Như (1), kể cả việc bỏ câu về cọc, và in thêm «Nơi bán: tên đối tác». Được: khách biết đã trả tiền cho ai. Mất: tên đối tác lần đầu lên giấy gửi khách.
- (3) Bỏ thương hiệu Tour Đảo, giấy đứng tên đối tác. Được: rõ trách nhiệm nhất. Mất: khách không còn thấy Tour Đảo; phải thiết kế lại phần đầu.
- Khuyến nghị: (1) ở bản này; (2) thêm sau được.

**Câu 3. Ai sửa hai số, và tới lúc nào?**
- (1) Chỉ lúc nháp như hôm nay. Được: tài khoản Đối tác không có thêm lệnh ghi nào; không nới khoá nào. Mất: khách trả thêm sau xác nhận thì biên nhận sai, hướng dẫn viên có thể thu trùng.
- (2) Người lập đơn và văn phòng theo quyền sửa đơn đang có (Bán hàng với đơn mình lập hoặc đang là người phụ trách; Quản trị; Quản trị hệ thống; **không gồm Kế toán**) sửa sau xác nhận: «khách đã trả» tới khi đơn «Hoàn thành» hoặc bị huỷ, «nhờ thu hộ» tới bước «Đối tác đã trả đủ». Bên đặt của đơn văn phòng lập hộ, người quản lý và thành viên khác của tổ chức phải nhờ người lập hoặc văn phòng. Được: không đổi bảng quyền. Mất: nới hai khoá ở cơ sở dữ liệu; tài khoản Đối tác có thêm một lệnh ghi số tiền.
- (3) Như (2), cho thêm bên đặt và người quản lý tổ chức sửa. Được: đối tác tự lo trọn. Mất: phải đổi bảng quyền.
- Khuyến nghị: (2).

Bảy chỗ chữ ở Đ11: không chọn khác thì dùng cột khuyến nghị.

## 7. Đối chiếu

- **Theo Oracle** (`docs/Ref/Oracle-crm-triet-ly-va-checklist.md`): bên có công nợ với Công ty là đối tác, khách đi tour là liên hệ của đối tác (mục II), nên không mở tài khoản phải thu cho khách: C theo. Theo nguyên lý 1, 2, 4: K một cột, «Phải thu» một hàm; sửa qua một lệnh có dấu vết; quyền theo phạm vi đơn. Lệch nguyên lý 3 và việc chứng từ chỉ mang số đã xác minh (nêu dưới).
- **Theo MWG** (`docs/Ref/MWG-5-tru-cot.md`): T1, T2: biên nhận, màn của hướng dẫn viên, trang đơn đọc cùng một hàm. T3: máy đưa số cần thu, máy chặn chốt khi chưa ghi tiền thu hộ. T4: bước nhỏ; nên thống nhất bằng văn bản với Kế toán và vài đối tác cách dùng ô thu hộ trước khi viết mã.
- **Kernel 18** (`docs/kernel-18.md`): dòng 6 (biên nhận), 9 (bỏ bước Kế toán xác nhận tiền phía đối tác), 12 (nhật ký sửa K, X); dòng 10, 13 thuộc đề xuất B. Sửa tờ khai dòng 6, 9 khi thi công.
- **Hiến chương** (`docs/ARCHITECTURE.md` Phần I): 1.1; 4.3 (một sổ: giữ; số nợ, cửa mở vé, hạn mức, «Hoàn thành» không đọc K, X; lệnh chốt chỉ nhận R làm chốt chặn); 4.4; 5.3 (ghép ở `receipt`, không vòng phụ thuộc); 5.4; 5.12; 5.27.
- **Chỗ lệch cần chủ chấp nhận rõ:**
  - **5.23** (giá trị tự khai «không lên chứng từ … cho tới khi một người khác người khai xác minh»): biên nhận in K. Chủ đã chọn hướng này 24/12; ADR-0275 Đ2 là tiền lệ. Bù lại: câu ghi chú trên giấy.
  - **5.1** (bất biến hai lớp): trần của K, X chỉ canh ở máy chủ, vì phải thu hiện hành sau xác nhận là số tính, trigger không đọc đúng được.
  - **Nới hàng rào đã ghi sổ** (`docs/SO-HANG-RAO.md`): dòng 918 (hai vế: «không vượt tổng» về máy chủ, «khoá sau xác nhận» nới); dòng 919 (`chanKhaiCocLai` không áp; `DON_NHAN_CO_LOI_KHAI` thay bằng chốt «đơn nhận có K > 0»); khoá «đơn đã xong» cho riêng cột K. Dòng 920 (số khai không mở vé): mục đích giữ, cơ chế đổi sang cửa của đề xuất A và bài quét ở Đ6.
  - **HC-5.19:** cần một câu cho phép như các lần trước.
- **Chọn:** hai ô trên đơn, không thêm bảng, module, ô quyền. Lỗi thật nó chặn: thu trùng lúc check-in; biên nhận sai vì không sửa được số đã trả; đơn huỷ treo «cọc còn giữ».

## 8. Cửa một chiều hay hai chiều; cách lùi

Hai chiều chỉ tới khi có đơn luật mới đầu tiên; sau đó chỉ sửa tiến (khớp trang ghép và đề xuất B). Lý do: đơn đã xác nhận theo luật mới không có khoản thu phía đối tác trong sổ, và không ghi bù được vì K là số tự khai; các đơn đó giữ luật mới tới khi xong. Cột X và trigger mới ở lại vô hại.

## 9. Chuyển tiếp và thứ tự phát hành

- **Cùng bản với đề xuất B** (điều kiện cứng): thiếu Đ5, Đ6 thì hướng dẫn viên thấy «Còn lại» bằng cả giá bán và thu trùng. A đi trước.
- Đơn luật cũ đang mở: giữ màn và luật cũ tới khi «Hoàn thành» hoặc huỷ.
- Nháp có số khai, xác nhận sau mốc bắt đầu luật mới (do đề xuất B định): thành đơn luật mới; số khai ở lại cột làm K, không sinh khoản thu.
- Trước khi phát hành: sửa xong các bài Hướng dẫn; trình chủ danh sách đơn đối tác đang mở, đọc từ bản chạy thật.

## 10. Cho người thi công

- **`orders`:** `src/modules/orders/repository.ts:233` (trả K = 0 khi rời nháp) → trả K sống, thêm X. `src/modules/orders/index.ts:293`, `:1791`, `:2061` → thêm cổng X. Lệnh mới sửa K, X: cổng `orders`, hỏi `can(staff, "order.modify", …)`; trần so với phải thu hiện hành (`computeEffectiveMoney`, `repository.ts:1561`), T qua `ctx.daThuCuaDon` đã có (`src/index.ts:840`), phần Tour Đảo qua `src/shared/chia-phan-nguoi-ban.ts:40`. `src/modules/orders/xac-nhan-chung.ts:375` → không sinh khoản thu (điểm giao với B).
- **`billing`:** `src/modules/billing/dat-coc.ts:28-36`, `:108-147` không áp cho đơn luật mới; `src/modules/billing/coc.ts:31`, `:208`, `:320` theo Đ8 mục 5 (số K do gốc lắp ráp tiêm); công bố thêm số M. Không đọc K, X. Lệnh chốt nhận R («còn phải thu hộ») do gốc lắp ráp tiêm, chặn khi R > 0 (phần của B; sau chốt từ chối khoản thu ở `src/modules/billing/service.ts:628`).
- **Ghép số:** hàm thuần mới ở `src/shared/` (Phải thu, R, cảnh báo vượt); `receipt` ghép cho biên nhận, trang đơn, «Việc của tôi» (thay dấu `banLe` ở `src/modules/billing/index.ts:705-759`). Luật thuần phải sửa ở `src/shared/`: `ben-kia-hien-thi.ts:26-37`, `so-tien-ghi-thu.ts:6-14`, `tra-luc-checkin.ts:72`, `nut-khoan-thu.ts:47`, `so-cong-no-hien-thi.ts:7-11`.
- **Biên nhận:** `src/modules/receipt/rules.ts:49-115` (đưa K vào `chiaPhanBienNhan`), `:132-184`; `src/modules/receipt/index.ts:48-54`; `src/shared/contracts.ts:3323`; `src/shared/order-confirmation.ts:262-270`, `:339-354` (nhãn `:341`), `:367-377`, `:386-402`.
- **Màn:** `web/order-form.ts:701-712`, `:871`, `:1486-1494`, `:1566-1573`; `public/order-form.html:58`. `web/order.ts:691-713`, `:722-743`, `:755-762`, `:859`, `:1159-1166`, `:1279-1298`, `:1763-1768`. `web/viec-cua-toi.ts:584-593`, `:607`.
- **Migration** (chung một tệp với B theo trang ghép; số đặt sau khi quét mọi nhánh, đang thấy lớn nhất 0241): thêm cột X; dựng lại `orders_declared_deposit_locked` (0136:16-18; X khoá cùng điều kiện «đang chờ xác nhận»), bỏ vế đơn luật mới khỏi `orders_declared_deposit_within_total`; `orders_delivered_lock` và `orders_trash_frozen_update` (0196:134) phải liệt kê cột X (bài `src/migrations-orders-da-giao.test.ts`, `src/migrations-thung-rac-don.test.ts:272`). Sửa `docs/data-dictionary.json`, chạy `npm run dict`.
- **Giữ nguyên:** luật xoá (`src/modules/orders/thung-rac-route.ts:44`, `:95`, `thung-rac-repo.ts:124`); ô quyền `src/shared/permissions.ts:117`, `:161` (`order.modify` không có trong hai danh sách cờ ở `:515-522`, nên «của mình» là người lập, `:568`).
- **Bất biến:** `scripts/audit-checks.mjs:1097` (R-BIL-DC2) miễn đơn luật mới.
- **Bài kiểm (đỏ trước, xanh sau):** năm ví dụ mục 3 từng đồng (cả hai trình tự vé); trần K, X chỉ kiểm ô được đổi, kể cả sau khi thêm, bớt khách; chốt bị chặn khi R > 0; ai sửa được, ai 403; chuyển cọc vào đơn có K > 0 và khoản thu do tài khoản Đối tác ghi đều bị từ chối; bài quét của Đ6; danh sách trắng `src/modules/receipt/bien-nhan.test.ts`; đơn luật cũ ra đúng số cũ. Hàng rào mới ghi vào `docs/SO-HANG-RAO.md`.
- **Kịch bản Chrome:** `docs/KICH-BAN-CHROME.md` dòng 7, 10, 11, 16; thêm kịch bản «Việc của tôi»; rồi người chấm giao diện. **Bảng tham chiếu** (công thức z34): chữ của Đ11; sửa dòng về số khai, «Phải thu (biên nhận HD-02-DT)», «Trả lúc check-in».
- **Bài Hướng dẫn:** `src/shared/huong-dan-doi-tac.ts:63`, `:105-108`, `:126` (bỏ «số này thành khoản thu…», «Tự ghi "Tôi thu"…»; sửa tên nút cũ «Xem ảnh gửi khách»; thêm ô thu hộ, cách sửa số, ai phải nhờ văn phòng, vé mở lúc nào). `src/shared/huong-dan-hdv.ts:58`, `:65`, `:113-120`, `:182`. Hướng dẫn Bán hàng, Kế toán: chưa mở.

## 11. Giao diện với đề xuất A và B (giả định của người soạn)

Đã đọc bản A, B tối 24/12; chỗ lệch thì trang ghép (`TRANG-GHEP.md`) thắng.
- **B** đặt dấu theo đơn và mốc bắt đầu luật mới; công bố hàm «đơn này theo luật mới?» (C hỏi hàm đó, kể cả cho nháp); đóng ở máy chủ mọi khoản thu phía đối tác theo hai vế của Đ1. C bỏ lối vào trên màn, đề nghị câu từ chối ở Đ11.
- **B** định số «Đã thu» của luồng A và dòng thu hộ lúc chốt; giấy dùng T, hướng dẫn viên dùng M.
- **B** chặn bước chốt khi R > 0 (một luật chung của cả ba bản; câu 4 của bản B, nếu chủ chọn theo khuyến nghị); C định R và cấp qua gốc lắp ráp (Đ6 mục 1, 6).
- **A** không đọc K, X; giữ «hết nợ mới mở vé», cả với đơn «Trả lúc check-in»; chỉ bỏ vế «sổ ghi khách trả đủ giá bán».
- **Ba chỗ giáp ranh đã được phiên điều phối giao rõ** (trang ghép mục 4): (1) số khai của đơn luật mới lúc xác nhận: đơn vẫn xác nhận, không sinh khoản thu, số ở lại cột; (2) form «Đã chuyển tiền» do đề xuất B đổi; (3) hai điều kiện «khách trả dư», «cọc trả sau ở tay đối tác» của bước chốt do đề xuất B quyết (B đề nghị bỏ, câu 1 của bản B).

## 12. Điều chưa kiểm, điều chưa chắc

- Đã chạy hàm thật bằng `node --test` (tệp thử ở thư mục nháp): `buildConfirmation` mẫu HD-02-DT hôm nay; `chiaPhanBienNhan` với K đưa vào như khoản không ghi «thu cho ai» (ví dụ 5); `tinhConLai` cho hai trình tự của ví dụ 3; `cauNhacCheckin`, `soTienDienSan`. Các số «sau khi tách» khác là đi tay, chưa có mã.
- Chưa nhìn màn chạy thật; chưa có số liệu thật (số đơn có số khai, «Trả lúc check-in», phần nhà cung cấp).
- Chưa chắc: nháp chưa có bản chụp người bán nên phần Tour Đảo lúc lưu là số dự kiến, lúc xác nhận kiểm lại; cách tính M (gồm tiền mặt đang chờ Kế toán) cần Kế toán xác nhận.
- Chưa chắc: tài khoản lai Bán hàng + Đối tác (theo vế 2 của Đ1 thì không ghi được khoản thu nào ở đơn luật mới); công tắc ô đặt cọc Tắt thì đối tác không ghi được K; người lập không nghe máy lúc check-in thì chỉ văn phòng hạ được X.
- Chưa đi tay: đơn có «Giảm sau khi giao»; đơn huỷ có tiền tại quầy. Chưa mở: `web/confirmation-image.ts`, `web/confirmation-dialog.ts`, `web/phan-doi-tac.ts`, `web/so-cong-no.ts`, `web/home.ts`.

## 13. Vòng kiểm

**Lượt một** (người kiểm độc lập, chỉ đọc, 24/12): «đủ trình chủ nếu sửa hai điểm chặn và các điểm nặng». Mười hai điểm, người soạn mở mã kiểm lại đều đúng. Bản 2 đã sửa: trần K, X về máy chủ; đơn có phần nhà cung cấp (ví dụ 5); tách ba con số; K + T vượt tổng; chuyển cọc vào đơn có K > 0; ai sửa được; trigger thùng rác; sổ hàng rào; `billing` không đọc K, X; nhãn thông báo huỷ; chữ của K. Điểm «phía đối tác» bản 2 viết chưa khớp bản B.

**Lượt soát lại** (người kiểm độc lập khác, 24/12): cả lượt «chưa đủ để trình». Bảy điểm của bản C, mở mã kiểm lại đều đúng; đã chạy `tinhConLai`. Bản 3 đã sửa: trình tự tiền và vé ở ví dụ 3; số nhờ thu hộ là lời nhờ, lệnh chốt dùng làm chốt chặn; «phía đối tác» theo hai vế của bản B; đưa các quyết định bị giấu ra mục 1; câu 3 nêu rõ vai; mục 8 chỉ sửa tiến; bỏ chữ «từ ngày áp».

**Lượt soát lần ba** (24/12): «đủ để trình chủ nếu sửa». Bản 4 sửa:

1. Chốt chặn theo thu hộ là một luật ở cả ba bản: chặn khi R > 0, đúng R của Đ6 mục 1 (Đ6 mục 6, mục 11).
2. Trần K, X chỉ kiểm ô được đổi và chỉ cấm nâng; ô kia giữ nguyên dù đang vượt (Đ4 mục 5, Đ7; thêm ca bớt khách ở ví dụ 3).
3. Bỏ câu «K không cửa nào đọc»: số nợ, cửa mở vé, hạn mức, «Hoàn thành» không đọc K, X; lệnh chốt nhận R, nên nâng K hoặc hạ X gỡ được chốt chặn (Đ6 mục 6).
4. Mục 1 thêm ba điều cần chấp nhận: thu vượt số nhờ thu hộ; thu hộ chỉ ở đơn «Trả lúc check-in»; thông báo huỷ cũng bỏ câu về cọc.

Bản 4 chưa được kiểm lại.
