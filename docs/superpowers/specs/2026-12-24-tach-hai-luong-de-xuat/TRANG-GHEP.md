# Trang ghép: ba đề xuất quyết định A, B, C của việc tách hai luồng tiền

- **Ngày:** 2026-12-24. **Trạng thái:** bản 1, do phiên điều phối viết từ ba bản đề xuất sau lượt kiểm độc lập thứ nhất. **Chờ chủ duyệt.** AI soạn, không tự duyệt.
- **Vì sao có trang này:** một lượt duyệt gồm ba quyết định chạm tiền, dữ liệu (`CLAUDE.md` §9; `docs/adr/README.md`). Ba bản đúng riêng lẻ vẫn có thể hở khi ghép; trang này trả lời ba câu của luật trang ghép và ghi các chỗ chỉ lộ ra khi ghép.
- **Ba bản:** `A-cua-mo-ve-va-han-muc.md`, `B-so-chi-ghi-luong-a.md`, `C-luong-b-chi-lap-phieu-thu.md` (cùng thư mục). Chỗ nào ba bản nói khác trang này thì **trang này thắng** (mục 4).
- **Nguồn:** lời chủ 24/12/2026 (chép ở đầu bản nghiên cứu `../2026-12-24-nghien-cuu-tach-hai-luong-thanh-toan.md`): tách phần tính công nợ Tour Đảo với đối tác khỏi phần đối tác với khách; Nền tảng không theo dõi nợ của khách với đối tác, chỉ hỗ trợ lập phiếu thu.
- **Chưa phải ADR.** Khi chủ duyệt, phiên trên máy của chủ chép từng bản vào `docs/adr/` (đặt số sau khi liệt kê mọi nhánh chưa gộp), bằng công cụ sửa tệp.

## 1. Một trang cho chủ

**Sau khi cả ba chạy, một đơn của đối tác đi thế này** (đơn mẫu: giá bán 1.050.000 ₫, đối tác trả Tour Đảo 997.500 ₫; khách đã đưa đối tác 500.000 ₫):

| Lúc | Sổ của Công ty | Phiếu công nợ | Biên nhận của khách | Vé |
|---|---|---|---|---|
| Xác nhận đơn | không ghi gì | còn 997.500 ₫ | đã trả nơi bán 500.000 ₫ · phải thu 550.000 ₫ | chưa mở |
| Đối tác chuyển 997.500 ₫, Kế toán xác nhận | «Nộp trước 997.500 ₫» | còn 0 ₫ | không đổi | mở |
| Đối tác ghi khách đã trả đủ | không đổi | không đổi | phải thu 0 ₫ | không đổi |
| Bước «Đối tác đã trả đủ» | ghi đối tác phải trả 997.500 ₫, trừ khoản nộp trước, về 0 | còn 0 ₫ | không đổi | — |
| «Hoàn thành» | bấm được | | | |

Khoản 500.000 ₫ và 1.050.000 ₫ của khách không vào sổ ở dòng nào. Hoa hồng 52.500 ₫ không còn là một dòng trên sổ.

**Thứ tự phát hành (cứng):**
1. **Vá lỗi «Tôi thu»** (việc riêng, không cần quyết định mới vì mã đang lệch quyết định 0182): người của tổ chức đối tác tự ghi «Tôi thu» không còn được tính là tổ chức đã trả.
2. **A:** cửa mở vé và hạn mức chỉ xét số đối tác nợ. Đi một mình được, không đổi dữ liệu.
3. **B cùng C, một bản, một tệp đổi cơ sở dữ liệu chung.** Phát hành với công tắc đang tắt; chủ thử một đơn rồi mới bật. Đơn xác nhận trước ngày bật chạy luật cũ tới khi xong.

**Tám câu cần chủ trả lời** (đủ lựa chọn ở mục 6 của từng bản):

| # | Câu | Khuyến nghị |
|---|---|---|
| A1 | Đơn văn phòng lập hộ đối tác mở vé theo luật nào | Một luật «đối tác hết nợ thì mở» |
| A2 | Chữ câu khoá vé, câu vượt hạn mức | Giữ hai câu khoá vé đang có; câu hạn mức nêu «đối tác trả Công ty … ₫» |
| B1 | Bỏ hai điều kiện chặn bước chốt thuộc tiền của khách («cọc còn ở tay đối tác», «khách trả dư») | Bỏ cả hai ở đơn luật mới |
| B2 | Trả lại phần Tour Đảo nợ đối tác bằng cách nào | Nút «Công ty trả» sau bước chốt hoặc ở đơn huỷ; trước chốt vẫn cần hai người |
| B3 | Năm chữ mới trên Sổ công nợ và Phiếu | Cột khuyến nghị của bản B |
| C1 | Tờ giấy gửi khách gọi là gì | Giữ «Biên nhận» (chữ «phiếu thu» hiểu là tờ đang có) |
| C2 | Biên nhận đứng tên ai | Giữ thương hiệu Tour Đảo, thêm câu «Số tiền đã trả cho nơi bán do nơi bán ghi nhận.» |
| C3 | Ai sửa hai số của khách, tới lúc nào | Người lập đơn và văn phòng; «khách đã trả» tới «Hoàn thành», «nhờ thu hộ» tới bước chốt |

**Điều cần chủ chấp nhận rõ khi duyệt** (mỗi điều là một cái giá, không phải câu hỏi mở):
1. **Thay lời chủ cũ:** 12/11 «chặn bước chốt tới khi đối tác nộp cọc» (B); 2/10 «cọc đơn huỷ là tiền của Công ty, trừ vào đối soát» cho phía đối tác (C; chủ đã chọn 24/12); 11/11 đối tác không tự huỷ đơn trả sau còn cọc (C).
2. **Số trên biên nhận do đối tác tự ghi**, không ai kiểm (lệch Hiến chương 5.23; chủ đã chọn hướng này 24/12).
3. **Vài luật chỉ máy chủ canh**, cơ sở dữ liệu không tự chặn (lệch Hiến chương 5.1): hai cửa của A; số tiền của hai loại dòng sổ mới và trần khoản nộp của B; trần hai số của khách của C.
4. **Một bản lớn** cho B cùng C (lệch nguyên tắc «từng bước nhỏ»): tách đôi thì ở giữa bước chốt kiểu cũ vẫn ghi cả giá bán lẻ vào sổ.
5. **Cửa một chiều:** đơn đã xác nhận theo luật mới không quay về luật cũ được; sau khi bật, lùi bản là sửa tiến.
6. **Đơn luật mới đã qua bước chốt:** sửa khoản thu, hoàn tiền cho khách, phân định trách nhiệm tạm bị từ chối; sửa số chỉ còn đường yêu cầu điều chỉnh hai người; biên nhận của khách khi đó không sửa theo được.
7. **Tài khoản Đối tác có thêm một lệnh ghi số tiền sau khi đơn xác nhận** (số khách đã trả, số nhờ thu hộ), dưới quyền sửa đơn đang có; số đó in lên giấy gửi khách.
8. **Nới ba hàng rào quanh ô cọc** đã ghi ở sổ hàng rào, cho riêng đơn luật mới.
9. **Xây khi hai việc an toàn còn mở** (HC-5.19 diễn tập khôi phục dữ liệu; HC-4.2 điều chỉnh sổ cần người thứ hai): cần một câu cho phép như các lần trước.
10. **Nên hỏi Kế toán bằng văn bản trước khi viết mã:** chứng từ và thuế khi sổ ghi «đối tác trả theo giá đại lý» thay cho «hưởng hoa hồng»; cách trả lại đối tác ngoài đời; hai ca vé bị siết của A.

## 2. Câu 1 của luật trang ghép: mỗi bảng nay chứa gì

| Bảng | Hôm nay | Sau A, B, C | Bản |
|---|---|---|---|
| `orders` | có dấu phí đưa đón; cột số khai của khách khoá khi rời nháp | thêm cột dấu luật sổ `agent_ledger_basis` (ghi một lần lúc xác nhận) và một cột «nhờ Tour Đảo thu hộ»; cột số khai của đơn luật mới sửa được sau xác nhận | B, C |
| Khoản thu (`bil_payment_receipt`) | mọi khoản khách trả, kể cả khách trả đối tác | đơn luật mới: chỉ còn khoản phía Tour Đảo và quầy nhà cung cấp thu | B |
| Dòng sổ (`bil_debt_line`) | tám loại; đối tác «đang giữ» tiền khách; hoa hồng lúc chốt | đơn luật mới: không dòng giữ hộ của bên đặt, không dòng hoa hồng; thêm hai loại ghi ở phiếu chốt (đối tác phải trả theo giá đại lý; Tour Đảo đã thu hộ) | B |
| Khoản nộp của đối tác | kèm lời khai «Khách đã trả bạn» | đơn luật mới: chỉ số tiền, ngày, biên lai | B |
| Bảng khác | | không đổi; không bảng mới, không module mới | |

A không đổi bảng nào. Đơn xác nhận trước ngày bật và đơn «Khách lẻ» giữ nguyên cả bốn dòng trên.

## 3. Câu 2 và 3: ô quyền nào, cổng nào, chỗ màn nào đổi nghĩa

Không bản nào đổi một ô của bảng quyền. Đổi là **nghĩa** của các cửa sau:

| Cửa hoặc chỗ trên màn | Ai | Hôm nay xét gì | Sau khi ghép | Bản |
|---|---|---|---|---|
| Mở vé (đơn đối tác, thanh toán ngay) | mọi người xem vé | khách trả đủ theo sổ **và** đối tác hết nợ | chỉ đối tác hết nợ; áp cả đơn văn phòng lập hộ và đơn của tổ chức | A |
| Hạn mức trả sau | người lưu, xác nhận, sửa tăng đơn | giá bán lẻ + phí | số đối tác trả Công ty | A |
| Nút «Đã chuyển tiền» | bên đặt; văn phòng ghi thay | buộc khai «Khách đã trả bạn» | không còn dòng khai | B |
| Hộp «Nhập khoản thu» | tài khoản Đối tác | ghi «Tôi thu» tiền của khách | đơn luật mới: không có; máy chủ từ chối | B, C |
| Nút sửa hai số của khách | người lập đơn; văn phòng theo quyền sửa đơn | chưa có (số khai khoá khi rời nháp) | sửa được sau xác nhận | C |
| Bước «Đối tác đã trả đủ» | hướng dẫn viên phụ trách, Kế toán, Quản trị | đối tác hết nợ; thêm cọc, khách trả dư | đối tác hết nợ; mọi khoản thu đã được tính | B |
| «Hoàn thành» | như hôm nay | thu đủ giá bán lẻ và hết nợ gộp | không bên nào còn nợ Công ty | B |
| Nút «Công ty trả» | người giữ quyền ghi sổ | chưa có nút | có nút, trần là số Công ty đang nợ theo sổ | B |
| «Bên kia đã nhận» | Kế toán | xác nhận cả tiền khách trả đối tác | chỉ còn tiền tại quầy nhà cung cấp | C |
| Dòng tiền ở «Việc của tôi» | hướng dẫn viên | tổng, đã trả, còn lại theo giá bán | một dòng «Cần thu của khách … ₫ tiền mặt» | C |
| Thẻ «Đối tác nợ» (phần 1), mục «Công nợ với Tour Đảo» (phần 1b) | Kế toán; đối tác | đọc hàm «Công nợ đại lý» | không đổi; sau chốt hàm đọc từ sổ, cùng số | B |

## 4. Điều trang ghép định (thắng ba bản khi lệch)

1. **«Phía đối tác»** = người thu là bên đặt của đơn, **hoặc** tài khoản giữ quyền Đối tác tự ghi mình thu (định nghĩa của B; C theo). Bản vá lỗi «Tôi thu» dùng cùng nghĩa cho khoản đã ghi từ trước.
2. **Ba con số, ba tên, không gộp:** (a) «Đã thu» của luồng A và dòng thu hộ lúc chốt: chỉ tiền đã về hoặc đã xác nhận, do B định; (b) số «đã trả» trên biên nhận: nguồn biên nhận đang dùng, gồm cả khoản chờ Kế toán và tiền tại quầy; (c) tiền mặt phía Tour Đảo đã thu, dùng để tính số hướng dẫn viên cần thu.
3. **Không quyết định nào của luồng A đọc hai số của khách.** Phần tính công nợ (`billing`) không đọc hai cột đó; số hướng dẫn viên cần thu do một hàm thuần dùng chung tính, ghép ở phần biên nhận. Có bài quét canh.
4. **Form «Đã chuyển tiền» do B đổi.** Lối vào «Nhập khoản thu» trên màn của đối tác do C bỏ; máy chủ từ chối do B.
5. **Một tệp đổi cơ sở dữ liệu chung** cho B và C: hai cột mới của `orders`, hai mã loại dòng, và mỗi trigger liệt kê cột của `orders` chỉ dựng lại một lần.
6. **Số khai trên đơn lúc xác nhận** (đơn luật mới): đơn vẫn xác nhận bình thường, không sinh khoản thu, số ở lại trên đơn.
7. **Chuyển cọc từ đơn huỷ vào đơn luật mới** bị từ chối khi người giữ là phía đối tác, hoặc khi đơn nhận đã có số «khách đã trả» lớn hơn 0.
8. **Đường lùi:** A lùi được tới khi B có đơn luật mới đầu tiên; sau đó cả ba chỉ sửa tiến.

## 5. Chỗ chỉ lộ ra khi ghép

| # | Chỗ | Xử lý |
|---|---|---|
| G1 | Đơn của tổ chức đối tác: nếu A giữ cửa vé cũ cho nhóm này thì đơn luật mới của B khoá vé mãi (cửa cũ đòi sổ bán lẻ thu đủ) | Vá lỗi «Tôi thu» trước; A một luật cho cả ba nhóm đơn |
| G2 | Đơn «Trả lúc check-in»: hướng dẫn viên thu hộ 550.000 ₫ lúc check-in, nhưng vé chỉ mở khi đối tác hết nợ, nên đối tác phải chuyển nốt 447.500 ₫ **trước** giờ check-in | Đúng hành vi hôm nay với đơn đối tác tự lập; A không đổi. «Thu hộ đủ là mở vé» cần quyết định riêng nếu chủ muốn |
| G3 | Sau bước chốt không còn lệnh ghi hoàn tiền cho khách, nên biên nhận và số của hướng dẫn viên không sửa theo được | Điều 6 ở mục 1; nếu gặp thường thì làm lượt riêng |
| G4 | Cọc chuyển từ đơn huỷ có thể bị tính hai lần (một lần trong số khách đã trả, một lần trong tiền Tour Đảo đã thu) | Điều 7 ở mục 4 |
| G5 | Đơn có phần nhà cung cấp bán tại quầy: số nhờ thu hộ và số hướng dẫn viên cần thu chỉ tính phần Tour Đảo | C bản 2, ví dụ 5 |
| G6 | Đổi bên đặt của đơn luật mới sang hồ sơ chỉ «Khách lẻ» làm dấu sai nghĩa | B: từ chối lệnh đổi đó |
| G7 | Một đối tác có cả đơn luật cũ và đơn luật mới: màn cộng theo đối tác không được cộng lẫn hai nghĩa | B Đ11: cộng theo từng đơn; thẻ «Đối tác nợ» đọc Phiếu nên không lẫn |
| G8 | Đơn luật mới có số «khách đã trả» lớn hơn 0 vẫn bị luật xoá coi là «đơn có tiền» | C giữ nguyên luật xoá (không nới quyết định 0238) |

## 6. Trạng thái kiểm

- Lượt kiểm một (ba người kiểm độc lập, 24/12): A «đủ để trình nếu sửa», B «đủ nếu sửa sáu điểm», C «đủ nếu sửa hai điểm chặn và các điểm nặng». Ba bản đã sửa; mục 13 của từng bản ghi từng điểm.
- **Ba bản sau sửa và trang này chưa được soát lại.**
- Chưa ai nhìn màn chạy thật; chưa có số liệu của bản chạy thật (số đơn đang mở, số đơn của tổ chức đối tác đã dính lỗi «Tôi thu», số đơn có phần quầy nhà cung cấp). Trước mỗi bản phát hành, phiên trên máy của chủ chạy lệnh chỉ đọc và trình chủ danh sách đơn bị ảnh hưởng.
- Chưa có dòng mã nào cho A, B, C.

## 7. Đối chiếu (cho cả lượt)

- **Theo Oracle:** bên có công nợ với Công ty là đối tác; khách đi tour là liên hệ của đối tác, không phải bên nợ. Nghĩa vụ ghi khi giao dịch hoàn tất, tiền nhận trước đứng riêng cho tới khi áp vào. Mỗi số tiền một hàm. Ba bản theo. Chỗ Oracle đòi mà chưa đạt: luật sát dữ liệu cho mọi con số (điều 3 ở mục 1), chứng từ chỉ mang số đã xác minh (điều 2).
- **Theo MWG:** một sự thật (Phiếu, cửa vé, hạn mức, sổ sau chốt cùng một số); kiểm soát bằng thiết kế (đối tác không phải khai số của khách; không lời khai nào của đối tác còn làm giảm nợ); không sao chép quy mô (không bảng, module, ô quyền mới). Chỗ lệch: bước nhỏ (điều 4), và quy trình ngoài đời chưa có văn bản (điều 10).
- **Kernel 18:** chạm dòng 6 (chứng từ), 9 (luồng, giữ, duyệt), 10 (bản chụp: dấu theo đơn), 12 (nhật ký sửa hai số), 13 (hình chiếu tiền: hai loại dòng). Tờ khai sửa cùng lần lưu thi công.
- **Hiến chương:** 1.1, 4.2, 4.3 (một sổ: giữ, với điều kiện ở mục 4 điểm 3), 4.4, 5.4, 5.6, 5.17 (ca sổ vàng mới phải được chủ hoặc Kế toán xác nhận từng đồng), 5.27 (tên do chủ chọn); lệch 5.1 và 5.23 như đã nêu.
- **Chọn:** làm đủ ba bản theo thứ tự ở mục 1. Lỗi thật chặn được: tiền của khách bị ghi thành nợ của đối tác; đối tác phải khai tiền của khách mới trả được tiền; sổ ghi đối tác «đang giữ» hoa hồng sau khi đã trả đủ; hướng dẫn viên thu trùng; đơn huỷ treo «cọc còn giữ»; và một đường tự xoá nợ đã lộ ra khi soạn (lỗi «Tôi thu»).
