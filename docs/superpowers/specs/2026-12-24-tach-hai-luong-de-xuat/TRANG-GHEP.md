# Trang ghép: ba đề xuất quyết định A, B, C của việc tách hai luồng tiền

- **Ngày:** 2026-12-24. **Trạng thái:** bản 3, do phiên điều phối sửa sau lượt soát lần ba (mục 6). **Chủ đã duyệt 25/12/2026** (dòng «Lời duyệt» ngay dưới). AI soạn, không tự duyệt.
- **Lời duyệt của chủ (25/12/2026, khung trò chuyện của phiên điều phối).** Chủ gõ «tóm tắt phiên, quá dài tôi không hiểu; đơn giản tách 2 luồng A/B thôi mà». Phiên điều phối tóm tắt lại bằng lời thường (sau khi tách: sổ của Công ty chỉ ghi đối tác phải trả Tour Đảo bao nhiêu và đã trả bao nhiêu; tiền khách trả đối tác không vào sổ, đối tác tự ghi một con số để in phiếu thu; hoa hồng không còn là một dòng trên sổ; vé mở khi đối tác trả đủ cho Tour Đảo. Ba cái giá: đơn đã chạy theo cách mới không quay về cách cũ; số «khách đã trả» trên phiếu thu do đối tác tự ghi; sau khi chốt đơn muốn sửa khoản thu phải có hai người duyệt), nói rõ «Trả lời «Duyệt theo khuyến nghị». Khi đó tôi lấy phương án khuyến nghị cho mọi câu hỏi nhỏ còn lại, không hỏi thêm», và hỏi «Bạn duyệt tách A/B theo khuyến nghị chứ?». Chủ trả lời nguyên văn: **«ok theo khuyến nghị»**.
  - Người chép hiểu là: duyệt ba đề xuất A, B, C; mọi câu hỏi lấy phương án khuyến nghị (A1 phương án a; B1 a; B2 a; B4 a; C1 giữ «Biên nhận»; C2 phương án 1; C3 phương án 2; chữ ở A câu 2, B câu 3, C Đ11 lấy cột khuyến nghị); phần 1 giữ bản của phiên «Thi công thẻ «Đối tác nợ» trong Sổ công nợ»; đơn trong Thùng rác **KHÔNG tính** (đính chính 25/12/2026: người chép từng hiểu là «có tính», chủ đã nói khác). Lời chủ 25/12/2026 (phiên trên máy của chủ, nguyên văn): «tôi đã quyết «Không tính» đơn trong Thùng rác (25/12, ở phiên thi công thẻ «Đối tác nợ»). Thẻ và mục của đối tác (phần 1b) đều không tính đơn đã xoá; không thêm ngoại lệ vào bài canh Thùng rác. Hai nhánh tham khảo claude/doi-tac-no và claude/doi-tac-xem-tong còn tính, đừng theo chúng ở điểm này.»
  - Điều chủ CHƯA nói rõ, phiên thi công phải xin một câu trước khi làm phần tương ứng: (i) câu cho phép xây trên HC-5.19 và HC-4.2 (nằm ở điều 5 mục 1 của trang ghép, không được nhắc lại trong bản tóm tắt); (ii) câu giải thích trên Phiếu khi người của tổ chức đang cầm tiền (hai phương án đã trình, chưa có khuyến nghị); (iii) hạn và người chịu trách nhiệm của mục sổ hạn cho lỗi «Tôi thu» nếu bản vá chưa phát hành ngay. Lời duyệt dựa trên bản tóm tắt ngắn; danh sách đầy đủ các điều cần chấp nhận nằm ở mục 1 của trang ghép, đã gửi chủ dưới dạng tệp từ trước.
  - **Cập nhật 25/12/2026, điều (i) đã có lời chủ.** Phiên điều phối hỏi: «Phần tách sổ và phiếu thu phải đổi cấu trúc dữ liệu. Dự án còn hai việc an toàn chưa xong: chưa diễn tập khôi phục dữ liệu đầy đủ, và việc sửa sổ chưa buộc có người thứ hai duyệt. […] Bạn cho phép viết mã phần tách sổ và phiếu thu dù hai việc an toàn đó còn mở chứ?». Chủ trả lời nguyên văn: **«cho phép»**. Người chép hiểu là: cho phép xây quyết định B và C trên hai mục đang mở HC-5.19 và HC-4.2 của sổ hạn (chủ không gõ mã hai mục; câu hỏi tả hai mục bằng lời thường). Lý do người chép ghi theo nội dung hai đề xuất: migration chỉ thêm (hai cột, hai mã loại dòng, một bảng mốc, trigger), không sửa dòng dữ liệu cũ; hai loại dòng sổ mới do lệnh chốt của máy sinh; sửa số sau chốt vẫn đi đường yêu cầu điều chỉnh có người thứ hai duyệt; riêng nút «Công ty trả» là lệnh một người ghi, trần là số Công ty đang nợ theo sổ. Hạn của hai mục không đổi. Khi thi công, ghi khoá `xay_tren_cho_phep_adr_<số>` vào `docs/quyen-hoan.json` theo khuôn các lần trước. Còn chờ: điều (ii) và (iii).
- **Vì sao có trang này:** một lượt duyệt gồm ba quyết định chạm tiền, dữ liệu (`CLAUDE.md` §9; `docs/adr/README.md`). Ba bản đúng riêng lẻ vẫn có thể hở khi ghép; trang này trả lời ba câu của luật trang ghép và ghi các chỗ chỉ lộ ra khi ghép.
- **Ba bản:** `A-cua-mo-ve-va-han-muc.md` (bản 4), `B-so-chi-ghi-luong-a.md` (sau ba lần sửa), `C-luong-b-chi-lap-phieu-thu.md` (bản 4), cùng thư mục. Ba bản đã được chép thành ADR-0282, 0283, 0284 (số tạm) trong `docs/adr/`; chỗ ADR nói khác đề xuất thì ADR thắng. Chỗ nào ba bản nói khác trang này thì **trang này thắng** (mục 4).
- **Nguồn:** lời chủ 24/12/2026 (chép ở đầu bản nghiên cứu `../2026-12-24-nghien-cuu-tach-hai-luong-thanh-toan.md`): tách phần tính công nợ Tour Đảo với đối tác khỏi phần đối tác với khách; Nền tảng không theo dõi nợ của khách với đối tác, chỉ hỗ trợ lập phiếu thu.
- **Chưa phải ADR.** Khi chủ duyệt, phiên trên máy của chủ chép từng bản vào `docs/adr/` (đặt số sau khi liệt kê mọi nhánh chưa gộp), bằng công cụ sửa tệp.

## 1. Một trang cho chủ

**Sau khi cả ba chạy, một đơn của đối tác đi thế này** (đơn mẫu: giá bán 1.050.000 ₫, đối tác trả Tour Đảo 997.500 ₫; khách đã đưa đối tác 500.000 ₫):

| Lúc | Sổ của Công ty | Phiếu công nợ | Biên nhận của khách | Vé |
|---|---|---|---|---|
| Xác nhận đơn | không ghi gì | còn 997.500 ₫ | đã trả cho nơi bán 500.000 ₫ · phải thu 550.000 ₫ | chưa mở |
| Đối tác chuyển 997.500 ₫, Kế toán xác nhận | «Nộp trước 997.500 ₫» | còn 0 ₫ | không đổi | mở |
| Người lập đơn ghi khách đã trả đủ | không đổi | không đổi | phải thu 0 ₫ | không đổi |
| Bước «Đối tác đã trả đủ» | ghi đối tác phải trả 997.500 ₫, trừ khoản nộp trước, về 0 | còn 0 ₫ | không đổi | — |
| «Hoàn thành» | bấm được | | | |

Khoản 500.000 ₫ và 1.050.000 ₫ của khách không vào sổ ở dòng nào. Hoa hồng 52.500 ₫ không còn là một dòng trên sổ.

**Thứ tự phát hành (cứng):**
1. **Vá lỗi «Tôi thu»** (việc riêng; mã đang lệch quyết định 0182 nên không cần quyết định mới; người kiểm độc lập chấm mức cao): người của tổ chức đối tác tự ghi «Tôi thu» không còn được tính là tổ chức đã trả.
2. **A:** cửa mở vé và hạn mức chỉ xét số đối tác nợ. Đi một mình được, không đổi dữ liệu.
3. **B cùng C, một bản, một tệp đổi cơ sở dữ liệu chung.** Thử trước ở môi trường thử. Trên bản thật, luật mới chỉ chạy từ **ngày bắt đầu do Quản trị hệ thống đặt**; đơn xác nhận trước ngày đó chạy luật cũ tới khi xong.

**Bảy câu cần chủ trả lời, và một gói chữ** (đủ lựa chọn ở mục 6 của từng bản):

| # | Câu | Khuyến nghị |
|---|---|---|
| A1 | Đơn văn phòng lập hộ đối tác mở vé theo luật nào | Một luật «đối tác hết nợ thì mở» |
| B1 | Bỏ hai điều kiện chặn bước chốt thuộc tiền của khách («cọc còn ở tay đối tác», «khách trả dư») | Bỏ cả hai ở đơn luật mới |
| B2 | Trả lại phần Tour Đảo nợ đối tác bằng cách nào | Nút «Công ty trả» sau bước chốt hoặc ở đơn huỷ; trước chốt vẫn cần hai người |
| B4 | Hướng dẫn viên bấm bước chốt trước khi ghi tiền mặt đã thu hộ thì sao | Chặn bước chốt khi còn tiền phải thu hộ chưa ghi; gỡ bằng cách ghi khoản thu, hoặc người lập đơn, Bán hàng lập hoặc phụ trách đơn, Quản trị, Quản trị hệ thống hạ số nhờ thu hộ (Kế toán và hướng dẫn viên không hạ được) |
| C1 | Tờ giấy gửi khách gọi là gì | Giữ «Biên nhận» (chữ «phiếu thu» hiểu là tờ đang có) |
| C2 | Biên nhận đứng tên ai | Giữ thương hiệu Tour Đảo; thêm câu «Số tiền đã trả cho nơi bán do nơi bán ghi nhận.»; **bỏ** câu «Khi khách huỷ, tiền cọc không được hoàn lại…» trên biên nhận và trên thông báo huỷ của đơn đối tác (cho phần khách đã trả đối tác) |
| C3 | Ai sửa hai số của khách, tới lúc nào | Người lập đơn, và phía văn phòng theo quyền sửa đơn đang có (không gồm Kế toán); «khách đã trả» tới «Hoàn thành», «nhờ thu hộ» tới bước chốt |
| Chữ | A câu 2 (câu khoá vé, câu vượt hạn mức, câu vàng ở màn quét vé: bản A dùng một câu chung, câu tách hai ca để tới bản B cùng C); B câu 3 (năm chữ trên Sổ công nợ và Phiếu); C Đ11 (bảy chữ) | Không chọn khác thì dùng cột khuyến nghị của từng bản |

**Điều cần chủ chấp nhận rõ khi duyệt** (mỗi điều là một cái giá đã nằm trong phần quyết định):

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

*Của B*
10. Thêm một điều kiện chặn bước chốt: còn khoản thu chưa được tính là Tour Đảo đã nhận thì chưa chốt.
11. Đơn luật mới không đổi được bên đặt sang hồ sơ chỉ là «Khách lẻ».
12. Đơn luật mới luôn xét theo nợ với Tour Đảo, kể cả nhóm «người lập khác bên đặt» mà quyết định 0280 để theo luật bán lẻ.
13. Đơn luật mới đã qua bước chốt: «Nhập khoản thu», sửa khoản thu, hoàn tiền cho khách, phân định trách nhiệm bị từ chối; sửa số chỉ còn đường yêu cầu điều chỉnh hai người; biên nhận của khách khi đó không sửa theo được.
14. Ngày bắt đầu luật mới do Quản trị hệ thống đặt, không đặt lùi về trước; thêm một bảng cài đặt nhỏ, chỉ-thêm.
15. Tài khoản Đối tác thôi khai được «Công ty thu» ở đơn luật mới (hôm nay khai được).
15a. Thêm một lý do chặn bước chốt: hoa hồng của đơn đang ghi cho bên khác bên đặt.

*Của C*
16. Số trên biên nhận do đối tác tự ghi, không ai kiểm (lệch Hiến chương 5.23; chủ đã chọn hướng này 24/12).
17. Tài khoản Đối tác có thêm một lệnh ghi số tiền sau khi đơn xác nhận, dưới quyền sửa đơn đang có; số đó in lên giấy gửi khách.
18. Rút đề xuất cũ về «Thu hộ đối tác» (quyết định 0183, chưa duyệt), kèm công tắc «đại lý được sửa tay Thu hộ» và luật mã QR.
19. Tiền mặt nhân viên đã ghi thu mà Kế toán chưa xác nhận vẫn tính là hướng dẫn viên đã thu, để không thu của khách lần nữa.
20. Đơn có số «khách đã trả» (kể cả đơn huỷ) vẫn là «đơn có tiền», chỉ Quản trị hệ thống xoá được.
21. Nới ba hàng rào quanh ô cọc đã ghi ở sổ hàng rào, cho riêng đơn luật mới.
22. Tài khoản vừa là nhân viên vừa giữ quyền Đối tác không ghi được khoản thu nào ở đơn luật mới.
23. Thu hộ chỉ có ở đơn «Trả lúc check-in»; đơn thường hiện «Đối tác không nhờ thu hộ». Hướng dẫn viên thu vượt số được nhờ thì vẫn ghi được, khi đó Tour Đảo nợ lại đối tác.

## 2. Câu 1 của luật trang ghép: mỗi bảng nay chứa gì

| Bảng | Hôm nay | Sau A, B, C | Bản |
|---|---|---|---|
| `orders` | có dấu phí đưa đón; cột số khai của khách khoá khi rời nháp | thêm cột dấu luật sổ `agent_ledger_basis` (ghi một lần lúc xác nhận) và một cột «nhờ Tour Đảo thu hộ»; cột số khai của đơn luật mới sửa được sau xác nhận | B, C |
| Khoản thu (`bil_payment_receipt`) | mọi khoản khách trả, kể cả khách trả đối tác | đơn luật mới: chỉ còn khoản phía Tour Đảo và quầy nhà cung cấp thu | B |
| Dòng sổ (`bil_debt_line`) | tám loại; đối tác «đang giữ» tiền khách; hoa hồng lúc chốt | đơn luật mới: không dòng giữ hộ của bên đặt, không dòng hoa hồng; thêm hai loại ghi ở phiếu chốt (đối tác phải trả theo giá đại lý; Tour Đảo đã thu hộ) | B |
| Khoản nộp của đối tác | kèm lời khai «Khách đã trả bạn» | đơn luật mới: chỉ số tiền, ngày, biên lai | B |
| Bảng mốc bắt đầu (mới, tên đề nghị `bil_ledger_basis_start`) | chưa có | một bảng cài đặt chỉ-thêm: ngày bắt đầu luật mới | B |
| Bảng khác | | không đổi; không module mới | |

A không đổi bảng nào. Đơn xác nhận trước ngày bắt đầu và đơn «Khách lẻ» giữ nguyên.

## 3. Câu 2 và 3: ô quyền nào, cổng nào, chỗ màn nào đổi nghĩa

Không bản nào đổi một ô của bảng quyền. Đổi là **nghĩa** của các cửa sau:

| Cửa hoặc chỗ trên màn | Ai | Hôm nay xét gì | Sau khi ghép | Bản |
|---|---|---|---|---|
| Mở vé (đơn đối tác, thanh toán ngay, kể cả «Trả lúc check-in») | mọi người xem vé | đơn đối tác tự lập: khách trả đủ theo sổ **và** đối tác hết nợ; đơn văn phòng lập hộ: khách trả đủ theo sổ, không xét nợ | chỉ đối tác hết nợ; áp cả đơn văn phòng lập hộ và đơn của tổ chức | A |
| Câu vàng ở màn quét vé | người quét vé | «Đơn chưa thu đủ, báo văn phòng trước khi thu khách» | đơn đối tác: câu mới, tách đơn thường và đơn «Trả lúc check-in» | A |
| Hạn mức trả sau | người lưu, xác nhận, sửa tăng đơn | giá bán lẻ + phí | số đối tác trả Công ty; sửa tăng đo theo phần tăng của số nợ | A |
| Nút «Đã chuyển tiền» | bên đặt; văn phòng ghi thay | buộc khai «Khách đã trả bạn» | không còn dòng khai | B |
| «Nhập khoản thu» | tài khoản giữ quyền Đối tác | ghi «Tôi thu», «Công ty thu» | đơn luật mới: không có lối vào; máy chủ từ chối mọi khoản do tài khoản Đối tác ghi | B, C |
| Nút sửa hai số của khách | người lập đơn; phía văn phòng theo quyền sửa đơn (không gồm Kế toán) | chưa có (số khai khoá khi rời nháp) | sửa được sau xác nhận | C |
| Bước «Đối tác đã trả đủ» | hướng dẫn viên phụ trách, Kế toán, Quản trị | đối tác hết nợ; thêm cọc, khách trả dư | đối tác hết nợ; mọi khoản thu đã được tính; không còn tiền phải thu hộ chưa ghi (câu B4); hoa hồng ghi đúng bên đặt | B |
| «Hoàn thành» | như hôm nay | thu đủ giá bán lẻ và hết nợ gộp | không bên nào còn nợ Công ty | B |
| Sau bước chốt: sửa khoản thu, hoàn tiền cho khách, phân định trách nhiệm | như hôm nay | chạy theo luật bán lẻ | đơn luật mới: từ chối; còn yêu cầu điều chỉnh hai người | B |
| Nút «Công ty trả» | người giữ quyền ghi sổ | chưa có nút | có nút, trần là số Công ty đang nợ theo sổ | B |
| Đổi bên đặt sau xác nhận | như hôm nay | đổi được sang hồ sơ «Khách lẻ» | đơn luật mới: chỉ đổi sang đối tác khác | B |
| Huỷ đơn | như hôm nay | cọc ở tay đối tác là tiền của Công ty | đơn luật mới: số khách đã trả không phải tiền của Công ty; phần đối tác đã nộp thành «Công ty nợ» | B, C |
| Chuyển cọc từ đơn huỷ | Kế toán duyệt | chuyển được | vào đơn luật mới: từ chối khi người giữ là phía đối tác hoặc đơn nhận đã có số khách trả | B, C |
| «Bên kia đã nhận» | Kế toán | xác nhận cả tiền khách trả đối tác | chỉ còn tiền tại quầy nhà cung cấp | C |
| Dòng tiền ở «Việc của tôi» | hướng dẫn viên | tổng, đã trả, còn lại theo giá bán | một dòng «Cần thu của khách … ₫ tiền mặt» | C |
| Bảng kiểm khoá sổ tháng, màn Sổ công nợ | Kế toán | một cột «Số dư» | tách «Nộp trước»; đơn luật mới có nhóm riêng, không cộng lẫn đơn luật cũ | B |
| Đặt ngày bắt đầu luật mới | Quản trị hệ thống | chưa có | lệnh mới, ô quyền sẵn có (đề nghị `settings.ops`; phiên thi công kiểm lại ô này đang canh gì) | B |
| Thẻ «Đối tác nợ» (phần 1), mục «Công nợ với Tour Đảo» (phần 1b) | Kế toán; đối tác | đọc hàm «Công nợ đại lý» | không đổi; sau chốt hàm đọc từ sổ, cùng số | B |

## 4. Điều trang ghép định (thắng ba bản khi lệch)

1. **«Khoản thu phía đối tác»** = khoản mà người **thu** là bên đặt của đơn, **hoặc** người **ghi** là tài khoản giữ quyền Đối tác, bất kể chọn người thu nào. Ở đơn luật mới cả hai bị từ chối ngay lúc ghi. Bản vá lỗi «Tôi thu» (cho khoản đã ghi từ trước, ở đơn luật cũ) xét theo người **cầm** tiền là người phía đối tác, không theo người ghi khoản (quyết định 0170 cấm dựa vào người ghi).
2. **Ba con số, ba tên, không gộp:** (a) «Đã thu» của luồng A và dòng thu hộ lúc chốt: chỉ tiền đã về hoặc đã xác nhận, do B định; (b) số «đã trả» trên biên nhận: nguồn biên nhận đang dùng, gồm cả khoản chờ Kế toán và tiền tại quầy; (c) tiền mặt phía Tour Đảo đã ghi thu, dùng để tính số hướng dẫn viên cần thu.
3. **Số nợ không đọc số của khách.** Hàm «Công nợ đại lý», cửa mở vé, hạn mức, «Hoàn thành» không đọc số «khách đã trả» lẫn số «nhờ thu hộ». Số hướng dẫn viên cần thu do một hàm thuần dùng chung tính, ghép ở phần biên nhận. Riêng lệnh chốt nhận con số «còn phải thu hộ» do gốc lắp ráp tiêm (một công thức của bản C: phần nhỏ hơn giữa số khách còn phải trả ở phần Tour Đảo và số nhờ thu hộ trừ tiền mặt đã ghi thu), chặn khi số đó lớn hơn 0, theo câu B4. Người lập đơn nâng số «khách đã trả» hoặc hạ số «nhờ thu hộ» là gỡ được chốt chặn; đó là lời của phía đối tác về việc Tour Đảo còn phải thu bao nhiêu, không phải số nợ. Có bài quét canh.
4. **Form «Đã chuyển tiền» do B đổi.** Lối vào «Nhập khoản thu» trên màn của đối tác do C bỏ; máy chủ từ chối do B.
5. **Một tệp đổi cơ sở dữ liệu chung** cho B và C: hai cột mới của `orders`, hai mã loại dòng, bảng mốc bắt đầu, và mỗi trigger liệt kê cột của `orders` chỉ dựng lại một lần.
6. **Số khai trên đơn lúc xác nhận** (đơn luật mới): đơn vẫn xác nhận bình thường, không sinh khoản thu, số ở lại trên đơn.
7. **Chuyển cọc từ đơn huỷ vào đơn luật mới** bị từ chối khi người giữ là phía đối tác, hoặc khi đơn nhận đã có số «khách đã trả» lớn hơn 0.
8. **Đường lùi:** A lùi được tới khi B có đơn luật mới đầu tiên; sau đó cả ba chỉ sửa tiến.
9. **Mốc bắt đầu là dữ liệu có ngày hiệu lực**, không phải hằng trong mã; không «thử một đơn trên bản thật».

## 5. Chỗ chỉ lộ ra khi ghép

| # | Chỗ | Xử lý |
|---|---|---|
| G1 | Đơn của tổ chức đối tác: nếu A giữ cửa vé cũ cho nhóm này thì đơn luật mới của B khoá vé mãi | Vá lỗi «Tôi thu» trước; A một luật cho cả ba nhóm đơn |
| G2 | Đơn «Trả lúc check-in», đối tác nhờ thu hộ 550.000 ₫: trước khi hướng dẫn viên ghi khoản thu thì chưa đồng nào được trừ cho đối tác. Đối tác chuyển trước 447.500 ₫ thì vé mở **đúng lúc** hướng dẫn viên ghi xong 550.000 ₫, không sớm hơn. Muốn có vé trước giờ check-in thì phải chuyển đủ 997.500 ₫; sau khi thu hộ Tour Đảo nợ lại 550.000 ₫, trả được sau bước chốt | Đây là hành vi hôm nay (người soạn bản A đã chạy thật), A không đổi. «Thu hộ đủ là mở vé» cần quyết định riêng nếu chủ muốn |
| G3 | Chốt trước khi ghi khoản thu hộ: sau bước chốt máy từ chối mọi khoản thu, tiền mặt hướng dẫn viên cầm nằm ngoài sổ | Câu B4; khuyến nghị chặn bước chốt |
| G4 | Sau bước chốt không còn lệnh ghi hoàn tiền cho khách, nên biên nhận và số của hướng dẫn viên không sửa theo được | Điều 13 ở mục 1; nếu gặp thường thì làm lượt riêng |
| G5 | Cọc chuyển từ đơn huỷ có thể bị tính hai lần | Điều 7 ở mục 4 |
| G6 | Đơn có phần nhà cung cấp bán tại quầy: số nhờ thu hộ và số hướng dẫn viên cần thu chỉ tính phần Tour Đảo | C bản 3, ví dụ 5 (đã chạy hàm thật) |
| G7 | Đổi bên đặt của đơn luật mới sang hồ sơ chỉ «Khách lẻ» làm dấu sai nghĩa | B: từ chối lệnh đổi đó |
| G8 | Một đối tác có cả đơn luật cũ và đơn luật mới: màn cộng theo đối tác không được cộng lẫn hai nghĩa | B Đ11: cộng theo từng đơn; thẻ «Đối tác nợ» đọc Phiếu nên không lẫn |
| G9 | Màn quét vé: sau A, cờ vàng nghĩa là «đối tác còn nợ», câu cũ bảo đừng thu khách trong khi thu hộ mới làm hết nợ | A Đ9: câu mới; số cần thu hiện trên màn quét chờ C |
| G10 | Đơn luật mới có số «khách đã trả» lớn hơn 0 vẫn bị luật xoá coi là «đơn có tiền» | C giữ nguyên luật xoá (điều 20) |

## 6. Trạng thái kiểm

- **Lượt kiểm một** (ba người kiểm độc lập, 24/12): A «đủ để trình nếu sửa», B «đủ nếu sửa sáu điểm», C «đủ nếu sửa hai điểm chặn và các điểm nặng». Ba bản đã sửa.
- **Lượt soát lại** (một người kiểm độc lập khác, 24/12, trên ba bản đã sửa và bản 1 của trang này): «chưa đủ để trình»: hai điểm chặn (G2 viết sai trình tự tiền; G3), ba điểm nặng (định nghĩa «phía đối tác» lệch; công tắc bật luật mới không làm được như viết; màn quét vé), và mười hai quyết định chưa đưa ra cho chủ. Ba bản đã sửa lần hai; trang này viết lại thành bản 2. Mục 13 của từng bản ghi từng điểm.
- **Lượt soát lần ba** (một người kiểm độc lập khác, 24/12, chỉ xét các điểm vừa sửa): «đủ để trình chủ nếu sửa»: luật chặn bước chốt theo thu hộ còn tả hai kiểu ở B và C; trang này gán sai luật cho bản vá «Tôi thu»; nháp chưa xét mốc bắt đầu; câu vàng màn quét phương án tách hai ca chưa dùng được khi A đi trước C; sáu điều chưa ra danh sách «cần chấp nhận»; một dòng sai ở mục 3. Đã sửa cả bốn tệp. **Các chỗ sửa sau lượt ba chưa được soát lại.**
- Chưa ai nhìn màn chạy thật; chưa có số liệu của bản chạy thật (số đơn đang mở, số đơn của tổ chức đối tác đã dính lỗi «Tôi thu», số đơn có phần quầy nhà cung cấp, số đối tác ở dải giữa hai cách đo hạn mức). Trước mỗi bản phát hành, phiên trên máy của chủ chạy lệnh chỉ đọc và trình chủ danh sách đơn bị ảnh hưởng.
- Chưa có dòng mã nào cho A, B, C.

## 7. Đối chiếu (cho cả lượt)

- **Theo Oracle:** bên có công nợ với Công ty là đối tác; khách đi tour là liên hệ của đối tác, không phải bên nợ. Nghĩa vụ ghi khi giao dịch hoàn tất, tiền nhận trước đứng riêng cho tới khi áp vào. Mỗi số tiền một hàm. Điều hay đổi là dữ liệu có ngày hiệu lực (mốc bắt đầu). Ba bản theo. Chỗ Oracle đòi mà chưa đạt: luật sát dữ liệu cho mọi con số (điều 2 ở mục 1), chứng từ chỉ mang số đã xác minh (điều 16).
- **Theo MWG:** một sự thật (Phiếu, cửa vé, hạn mức, sổ sau chốt cùng một số); kiểm soát bằng thiết kế (đối tác không phải khai số của khách; không lời khai nào của đối tác còn làm giảm nợ; tiền mặt thu hộ phải vào sổ trước khi chốt); không sao chép quy mô (không module, ô quyền mới). Chỗ lệch: bước nhỏ (điều 4), và quy trình ngoài đời chưa có văn bản (điều 6).
- **Kernel 18:** chạm dòng 6 (chứng từ), 9 (luồng, giữ, duyệt), 10 (bản chụp: dấu theo đơn), 12 (nhật ký sửa hai số), 13 (hình chiếu tiền: hai loại dòng). Tờ khai sửa cùng lần lưu thi công.
- **Hiến chương:** 1.1, 4.2, 4.3 (một sổ: giữ, với điều kiện ở mục 4 điểm 3), 4.4, 5.2 (cấu hình là dữ liệu có kiểu), 5.4, 5.6, 5.17 (ca sổ vàng mới phải được chủ hoặc Kế toán xác nhận từng đồng), 5.27 (tên do chủ chọn); lệch 5.1 và 5.23 như đã nêu.
- **Chọn:** làm đủ ba bản theo thứ tự ở mục 1. Lỗi thật chặn được: tiền của khách bị ghi thành nợ của đối tác; đối tác phải khai tiền của khách mới trả được tiền; sổ ghi đối tác «đang giữ» hoa hồng sau khi đã trả đủ; hướng dẫn viên thu trùng; đơn huỷ treo «cọc còn giữ»; và một đường tự xoá nợ đã lộ ra khi soạn (lỗi «Tôi thu»).
