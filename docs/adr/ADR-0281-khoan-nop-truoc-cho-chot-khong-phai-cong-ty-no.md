# ADR-0281 — Đơn của đối tác: tiền đối tác nộp trước khi chốt bước không phải tiền Tour Đảo nợ; Sổ công nợ gọi đúng tên và lệnh «công ty trả» không trả lại khoản đó

- **Trạng thái:** **accepted 2026-12-22** (bản 3, sau hai vòng kiểm độc lập) — chủ dự án trả lời ở phiên lập kế hoạch, nguyên văn: «Duyệt 0281», cho câu «Bạn duyệt quyết định 0281 (bản 3) theo các khuyến nghị, hay cần sửa?» (lựa chọn còn lại lúc đó là «Để 0281 lượt sau»). Lời trình ngay trước đó ghi duyệt là đồng ý: ba điều Đ1 đến Đ3; bảng sáu chỗ của Sổ công nợ; tên «Đối tác nộp trước» (viết ngắn «Nộp trước»); hai câu chữ còn lại theo cột khuyến nghị; và cho phép làm trên hai mục an toàn đang mở như lần duyệt ADR-0280. Chủ không gõ nguyên câu «cho phép xây trên HC-5.19 và HC-4.2»; người chép ghi đúng như vậy. Bổ sung cho ADR-0280 (accepted 22/12), thi công và phát hành cùng lần với ADR-0280.
- **Ngày:** 2026-12-22.
- **Nguồn:**
  - Chủ dự án, 22/12/2026, ở phiên lập kế hoạch, nguyên văn: «quyết định bổ sung chặn chiều «trả» là gì? giải thích ngắn và nêu sự cần thiết, đồng thời lập kế hoạch để thi công 1 lần luôn»; rồi «chạy Subagent để review lại 0281».
  - Người kiểm độc lập của lần thi công ADR-0280 (phát hiện «Vừa 1», sổ điều phối `docs/superpowers/plans/2026-12-22-adr-0280-thi-cong-nhat-ky.md` trên nhánh `claude/modest-napier-2b7a3e`): gọi thẳng lệnh ở đơn của tiêu chí 4, sau khi nộp 250.000 ₫, lệnh «công ty trả» 250.000 ₫ được nhận và Công nợ còn lại quay về 250.000 ₫.
  - Nguyên tắc chủ nêu 22/12: «Sự thật của hệ thống được hiển thị trung thực, đầy đủ, kịp thời».
- **Loại:** việc lớn (tiền). **Cửa:** hai chiều. **Không có migration**, không sửa dòng dữ liệu nào.
- **Quan hệ với ADR cũ:**
  - **Làm rõ** ADR-0280 Đ3 mục 4 (ở đó chỉ ghi «sổ có thể ghi Tour Đảo đang nợ lại đối tác», chưa nói số đó gọi tên gì và có trả được hay không).
  - **Siết** ADR-0026 điều 5 và ADR-0092 Đ2 cho chiều «trả» ở đúng một trường hợp (Đ2 dưới đây). Chiều «nộp» không đổi.
  - **Không đổi** ADR-0115 (yêu cầu điều chỉnh có người thứ hai duyệt), ADR-0280 Đ1 đến Đ4, bảng quyền.
- **Xây trên lỗ đang hở: HC-5.19 và HC-4.2** — cần lời cho phép kèm câu duyệt, như ADR-0280. Lý do người soạn ghi: không migration, không sửa dòng dữ liệu nào (HC-5.19); quyết định này chỉ siết một lệnh ghi sổ, không thêm đường «điều chỉnh sổ» nào (HC-4.2).

## Bối cảnh

Sổ công nợ chỉ ghi nghĩa vụ của đối tác (phần giá đại lý) vào lúc bấm bước «Đối tác đã trả đủ», mà bước này chỉ bấm được từ ngày đi. Theo ADR-0280 Đ3, đối tác được nộp trước lúc đó. Trong khoảng giữa hai thời điểm, nếu sổ không ghi đối tác đang giữ đủ tiền khách của đơn, thì sổ thấy tiền vào mà chưa thấy nghĩa vụ, nên ghi ngược: công ty nợ đối tác đúng phần nộp vượt.

Ví dụ: đối tác nợ 250.000 ₫ theo giá đại lý, không giữ đồng nào của khách theo sổ, nộp đủ ngày 22/12 cho tour ngày 5/1. Suốt hai tuần đó màn Sổ công nợ ghi «Công ty nợ 250.000 ₫» ở **sáu chỗ**: ô tổng «Công ty đang nợ»; nút lọc «Công ty nợ»; hàng của đối tác ở danh sách; câu đầu trang chi tiết; nhóm «Công ty nợ bên này»; dòng cộng «Công ty nợ» cuối trang chi tiết. Hai rủi ro:

1. **Màn hình nói sai (rủi ro thật hôm nay).** Kế toán đọc «Công ty nợ» có thể chuyển khoản trả lại đối tác ở ngoài Nền tảng. Hôm nay chỉ có một dòng dặn «đừng trả lại» trong nhật ký thay đổi.
2. **Máy chủ nhận lệnh trả lại (rủi ro để dành).** Lệnh «công ty trả» (`POST /api/ledger/settlements`, chiều `tra`) nhận đúng số đó, và sau lệnh đối tác lại nợ. **Hôm nay chưa màn nào có nút gọi lệnh này** (màn chỉ gọi chiều «nộp»), nên Kế toán chưa bấm nhầm được; lỗ này mở ra khi có người dựng nút, hoặc khi lệnh được gọi thẳng.

Chưa biết ca này thường gặp tới đâu: nó tuỳ vào việc đối tác có ghi tiền khách trả cho mình lên Nền tảng hay không. Ở bản chạy thật hôm nay (3.115) chưa có dòng sổ nào mang dấu, vì cột dấu đến cùng lần phát hành này; luật mới không chạm dòng sổ cũ nào.

## Quyết định

### Đ1 — Một số, một định nghĩa: «khoản nộp trước chờ chốt»

Với mỗi cặp (đơn, đối tác), **khoản nộp trước chờ chốt** = số nhỏ hơn giữa (a) tổng các dòng nộp mang dấu «nộp theo công nợ đại lý» của đối tác ở đơn và (b) số công ty đang nợ đối tác ở đơn theo sổ (cộng mọi loại dòng giữa đối tác và công ty ở đơn, đúng tập dòng mà lệnh «trả» đang cộng). Số này chỉ tính khi đơn **chưa huỷ** và **chưa qua bước «Đối tác đã trả đủ»**; ngoài khoảng đó bằng 0. Đơn trong Thùng rác không có luật riêng. Đ2 và Đ3 đọc chung định nghĩa này; nơi nào phải tính lại bằng câu truy vấn thì có bài đối chiếu với hàm gốc trên cùng dữ liệu.

### Đ2 — Lệnh «công ty trả» không trả lại khoản nộp trước

1. Lệnh ghi «công ty trả» trực tiếp lấy trần ở từng đơn là: số công ty đang nợ theo sổ **trừ** khoản nộp trước chờ chốt. Vượt trần ở một đơn ⇒ từ chối cả phiếu, không ghi dòng nào, kèm câu chặn (xem «Chữ chờ chủ chọn»).
2. Luật này canh **ở lệnh (mã máy chủ)**, không thêm trigger. Lý do: đây là luật về đường ghi (cùng một dòng sổ, đi lệnh một người thì cấm, đi yêu cầu điều chỉnh có người thứ hai duyệt thì được), không phải bất biến của dữ liệu; và lệnh chưa có nút. Ai dựng nút «công ty trả» về sau thì phải xét lại lớp cơ sở dữ liệu trong quyết định của việc đó (`BL-DL-NUT-CONG-TY-TRA`).
3. **Giữ nguyên** đường huỷ một khoản nộp ghi nhầm: yêu cầu điều chỉnh loại «Nộp / trả» chiều ngược, có người thứ hai duyệt (ADR-0115).
4. **Giữ nguyên** sau khi đơn huỷ (công ty nợ thật số đã nộp, trả được: tiêu chí 11 của ADR-0280) và sau khi qua bước (phần công ty còn nợ lúc đó là nợ thật, trả như cũ).
5. Đơn không có dòng mang dấu (đơn không phải của đối tác, hai nhóm của ADR-0280 Đ1 mục 9, tiền hướng dẫn viên giữ) không đổi gì.
6. **Không dựng nút «công ty trả»** ở lần này.

### Đ3 — Sổ công nợ gọi đúng tên khoản này

1. **Cách cộng.** Khoản nộp trước tính theo **từng đơn** (Đ1) rồi cộng lên cho từng đối tác. Số dư còn lại của đối tác (số dư theo sổ sau khi bỏ khoản nộp trước ra) vẫn bù giữa các đơn như hôm nay. Ví dụ hai đơn: đối tác giữ 100.000 ₫ tiền khách ở đơn B và nộp trước 250.000 ₫ ở đơn A. Hôm nay hàng của họ ghi «Công ty nợ 150.000 ₫». Sau quyết định này ghi «Đang giữ 100.000 ₫ · Nộp trước 250.000 ₫»; ô «Các bên đang giữ» cộng 100.000 ₫, ô mới cộng 250.000 ₫, ô «Công ty đang nợ» không cộng gì.
2. **Sáu chỗ của màn Sổ công nợ** đổi như sau:

| Chỗ | Hôm nay (ví dụ 250.000 ₫, một đơn) | Sau quyết định |
|---|---|---|
| Ô tổng | «Công ty đang nợ 250.000 ₫» | «Công ty đang nợ» không cộng khoản này; thêm ô «Đối tác nộp trước 250.000 ₫» (chỉ hiện khi khác 0) |
| Nút lọc | đối tác nằm ở «Công ty nợ» | thêm nút lọc «Nộp trước»; đối tác nằm ở đó, không nằm ở «Công ty nợ» |
| Hàng ở danh sách | «Công ty nợ 250.000 ₫» | «Nộp trước 250.000 ₫» (nếu còn số dư khác thì ghi số dư đó trước, như ví dụ hai đơn) |
| Câu đầu trang chi tiết | «Công ty nợ 250.000 ₫» | như hàng ở danh sách |
| Nhóm ở trang chi tiết | đơn nằm ở «Công ty nợ bên này» | đơn nằm ở nhóm mới «Đối tác nộp trước»; phần công ty nợ thật của cùng đơn (nếu có) vẫn ở «Công ty nợ bên này» |
| Dòng cộng cuối trang chi tiết | «Công ty nợ 250.000 ₫» | thêm dòng «Nộp trước 250.000 ₫»; «Công ty nợ» không cộng khoản này |

3. Ai đang xem được Sổ công nợ thì thấy; không ai thấy thêm số mới (khoản này hôm nay đã nằm trong số «Công ty nợ» họ đang thấy).
4. **Nơi khác đọc cùng số dư:** câu báo khi không xoá được hồ sơ vì còn số dư thêm chữ «nộp trước» vào danh sách khoản (phép kiểm tự nó giữ nguyên: còn khoản nộp trước vẫn là còn số dư). Bảng kiểm khoá tháng chỉ in số có dấu, giữ nguyên. Câu đọc sổ của chính mình (`GET /api/ledger/mine`) chưa có màn nào vẽ, giữ nguyên. Phiếu công nợ và trang đơn đọc Công nợ còn lại, không đọc số dư này, không đổi.
5. Khi đơn qua bước hoặc bị huỷ, khoản này tự hết khỏi ô và nhóm mới (Đ1).

## Chữ chờ chủ chọn (Hiến chương 5.27, ADR-0167)

| Chỗ | Khuyến nghị | Phương án khác |
|---|---|---|
| Tên khoản, dùng cho ô tổng và nhóm; dạng ngắn dùng cho nút lọc, hàng danh sách, câu đầu trang, dòng cộng (Đ3) | «Đối tác nộp trước»; dạng ngắn «Nộp trước» | «Đã nộp, chờ xác nhận trả đủ» (ngắn: «Đã nộp trước»); «Tiền đối tác trả trước» (ngắn: «Trả trước») |
| Câu chặn (Đ2); {số tiền} là khoản nộp trước chờ chốt của đơn | «Đơn {mã}: {số tiền} là tiền đối tác nộp trước, chưa phải tiền công ty nợ. Muốn trả lại trước khi đơn qua bước «Đối tác đã trả đủ» thì tạo yêu cầu điều chỉnh.» | chủ sửa chữ |
| Câu báo không xoá được hồ sơ (Đ3 mục 4) | thêm «nộp trước» vào danh sách: «…còn tiền «đang giữ», «công ty nợ», «nộp trước» hoặc «phân định» khác 0…» | chủ sửa chữ |

## Trang ghép (CLAUDE.md §9)

Đang có hai câu duyệt treo: quyết định này (một quyết định chạm tiền) và đặc tả gom nhóm «Đối tác» (chạm quyền, chưa thành ADR). Tổng chưa vượt trần 3.

- **Bảng chứa loại gì.** Bảng dòng sổ `bil_debt_line` không nhận loại dòng mới, không thêm cột. Dấu «nộp theo công nợ đại lý» (ADR-0280, migration 0241) nay có thêm hai nơi đọc: trần của lệnh «trả» và phép cộng của Sổ công nợ.
- **Dòng bản đồ quyền nào chạm.** Không ô nào đổi. Lệnh «công ty trả» vẫn hỏi `ledger.write` và vẫn cấm tài khoản giữ quyền Đối tác; Sổ công nợ vẫn hỏi `ledger.view`. Quyết định gom nhóm «Đối tác» (nếu sau này duyệt) không đổi hai ô này.
- **Cổng nào canh cửa nào.** (1) Lệnh «công ty trả»: ô quyền như cũ, rồi trần mới ở mã. (2) Duyệt yêu cầu điều chỉnh: cổng của ADR-0115, không đổi. (3) Màn Sổ công nợ: ô, nút lọc và nhóm mới vẽ đúng trường máy chủ gửi, không tự tính; không nút ghi nào thêm, không nút nào đổi điều kiện ẩn hiện.

## Phương án đã loại

- **Chỉ ghi lưu ý cho Kế toán** (như hiện có, và là khuyến nghị của phiên thi công ADR-0280 sau khi tự đính chính): phát hành được sớm hơn, nhưng chính bản phát hành đó làm xuất hiện dòng «Công ty nợ» sai tên.
- **Chỉ chặn lệnh, không sửa màn:** lệnh chưa có nút nên chặn riêng nó gần như không giảm rủi ro thật.
- **Chỉ sửa màn (Đ1, Đ3), chưa chặn lệnh:** được, nếu chủ muốn nhỏ nhất; cái giá là lỗ ở máy chủ còn mở tới khi dựng nút. Đ2 chỉ thêm vài dòng ở một lệnh, dùng chung hàm của Đ1, nên người soạn giữ.
- **Thêm trigger cho Đ2:** vòng kiểm một đề nghị, vòng kiểm hai đề nghị cho chủ phương án nhỏ hơn. Người soạn bỏ: trigger phải nhìn loại phiếu để biết dòng đi đường nào, cần thêm một migration và một nơi thứ ba tính cùng một số, trong khi lệnh chưa có nút.
- **Cấm hẳn mọi lệnh «trả» ở đơn có dòng mang dấu:** chặn nhầm phần công ty nợ thật ở cùng đơn.
- **Trừ phần đã huỷ bằng điều chỉnh ra khỏi tổng dòng mang dấu:** có ca làm khoản nộp trước lại trả được; định nghĩa «số nhỏ hơn» ở Đ1 chỉ sai về phía an toàn (vòng kiểm hai đã thử sáu ca, không tìm ra ca lọt).
- **Ghi nghĩa vụ của đối tác vào sổ ngay lúc xác nhận đơn:** chữa tận gốc (sổ không bao giờ ghi ngược), nhưng là đổi mô hình sổ. Để thành lượt riêng nếu chủ muốn.

## Hệ quả chủ cần biết

- Ô «Công ty đang nợ» sẽ nhỏ đi so với bản thi công ADR-0280 ở những đối tác đã nộp trước; phần chênh nằm ở ô mới. Ô «Các bên đang giữ» có thể lớn lên ở đối tác vừa giữ tiền ở đơn này vừa nộp trước ở đơn khác (ví dụ hai đơn ở Đ3).
- Trước khi đơn qua bước, tiền đối tác đã nộp theo đường này chỉ được ghi «công ty trả lại» bằng yêu cầu điều chỉnh có người thứ hai duyệt. Điều đó áp cả cho bốn ca hiếm mà luật giữ lại quá tay: đối tác nộp dư thật (hoa hồng đổi sau khi nộp); khoản nộp đã huỷ bằng điều chỉnh rồi công ty lại nợ thật một khoản khác ở cùng đơn; đơn chưa qua bước nằm trong Thùng rác (bước chốt không bấm được trên đơn đã xoá, phải khôi phục trước); đơn đổi bên đặt sau khi bên cũ đã nộp.
- Đơn đổi bên đặt, hoặc chuyển sang một trong hai nhóm còn đi luật bán lẻ, sau khi đã có khoản nộp mang dấu: bước chốt không ghi nghĩa vụ cho bên đã nộp, nên sau bước khoản đó thành công ty nợ thật và trả được. Người soạn coi đó là đúng (bên đã nộp không còn nợ gì ở đơn); chủ thấy khác thì nói.
- Dòng lưu ý «Đừng trả lại» trong nhật ký thay đổi 3.116 phải viết lại cho khớp.
- Phần sửa màn Sổ công nợ (Đ3) là phần nhiều việc nhất.

## Đối chiếu

- **Theo Oracle:** mỗi số tiền một định nghĩa, màn hình chỉ là cửa (Oracle 1): Đ1, Đ3. Đổi trạng thái qua một lệnh có kiểm luật, có dấu vết (Oracle 2): Đ2 đặt luật ở chính lệnh. Luật luôn đúng nằm sát dữ liệu (Oracle 3): bất biến «sổ không đổi dấu» giữ nguyên ở trigger cũ; luật mới là luật về đường ghi nên không thành trigger. Oracle sẽ ghi khoản này là «tiền ứng trước chưa áp vào hoá đơn», một loại riêng; Đ3 làm đúng ý đó ở mức hiển thị, chưa đổi mô hình sổ.
- **Theo MWG:** một nguồn sự thật (T1): màn không còn nói khác sổ. Kiểm soát tại nguồn (T3): chặn ở máy chủ, không dựa vào lời dặn. Từng bước nhỏ (T4): chưa đổi mô hình sổ, chưa dựng nút, chưa thêm migration.
- **Kernel 18:** chạm dòng 9 (luồng, giữ, duyệt) và 13 (hình chiếu tiền), như ADR-0280; tờ khai không phải sửa.
- **Chọn:** gọi đúng tên một khoản tiền, siết đúng một lệnh, dùng chung một định nghĩa. Lỗi thật nó chặn: Kế toán trả lại nhầm tiền đối tác đã nộp, ở ngoài Nền tảng (Đ3) và qua lệnh của Nền tảng (Đ2).

## Tiêu chí nghiệm thu (viết trước khi làm)

1. Đơn của tiêu chí 4 ở ADR-0280 (nợ 250.000 ₫, không giữ tiền khách, nộp 250.000 ₫ mang dấu, chưa qua bước): «công ty trả» 1 ₫ và 250.000 ₫ đều bị từ chối 409 với **mã lỗi riêng** và câu chặn ghi 250.000 ₫; không dòng sổ mới; Công nợ còn lại vẫn 0 ₫.
2. Cùng đơn, bấm bước «Đối tác đã trả đủ»: số dư ở đơn về 0 như ADR-0280, khoản nộp trước chờ chốt bằng 0.
3. Huỷ đơn sau khi nộp: «công ty trả» 250.000 ₫ được nhận, 250.001 ₫ bị từ chối (giữ tiêu chí 11 của ADR-0280).
4. Cùng đơn có thêm 100.000 ₫ công ty nợ thật (sổ ghi công ty nợ 350.000 ₫): khoản nộp trước 250.000 ₫; trả 100.000 ₫ được nhận, 100.001 ₫ bị từ chối. Bắt buộc có ở bài luật thuần; ở bài route thì dựng bằng yêu cầu điều chỉnh loại hoàn khách có người thứ hai duyệt, không dựng được bằng lệnh thật thì ghi rõ trong báo cáo, không tự mở đường khác.
5. Đối tác đang giữ 100.000 ₫ tiền khách theo sổ ở chính đơn đó, nợ 250.000 ₫, nộp 250.000 ₫ mang dấu (sổ ghi công ty nợ 150.000 ₫): khoản nộp trước chờ chốt là 150.000 ₫; trả 1 ₫ bị từ chối.
6. Yêu cầu điều chỉnh «Nộp / trả» chiều ngược 250.000 ₫, người thứ hai duyệt: được nhận, nợ trở lại 250.000 ₫, bước lại bị chặn (như bản thi công ADR-0280).
7. Phiếu «trả» hai đơn mà một đơn vượt trần: cả phiếu không ghi. Đơn không có dòng mang dấu: lệnh «trả» cho kết quả giống hệt bản thi công ADR-0280.
8. Đổi bên đặt của đơn sau khi bên cũ đã nộp 250.000 ₫ mang dấu, đơn chưa qua bước: «công ty trả» cho bên cũ 1 ₫ bị từ chối. Không dựng được bằng lệnh thật thì kiểm ở bài luật thuần và ghi rõ.
9. Sổ công nợ, ba ca: (i) ca của tiêu chí 1; (ii) ca của tiêu chí 4; (iii) ví dụ hai đơn ở Đ3 mục 1. Ở cả ba, sáu chỗ của Đ3 mục 2 ghi đúng như bảng (ca i: «Nộp trước 250.000 ₫», không còn «Công ty nợ»; ca ii: «Công ty nợ 100.000 ₫ · Nộp trước 250.000 ₫»; ca iii: «Đang giữ 100.000 ₫ · Nộp trước 250.000 ₫»), cờ «lệch» của trang chi tiết bằng 0, và bài so đôi của phép đếm «còn số dư» vẫn xanh. Sau khi đơn của ca i qua bước: ô, nút lọc và nhóm mới không còn đối tác đó.
10. Bài đối chiếu: trên cùng một bộ dữ liệu gồm các ca của tiêu chí 1, 3, 4, 5 và ví dụ hai đơn, tổng khoản nộp trước của từng đối tác do câu truy vấn của ô tổng tính ra bằng đúng số do hàm của Đ1 tính ra.
11. Thấy chặn thật (P16): gỡ phép kiểm ở lệnh «trả» ⇒ bài của tiêu chí 1 đỏ (lệnh được nhận); hoàn nguyên ⇒ xanh. Ghi ngày vào `docs/SO-HANG-RAO.md`.

## Vòng kiểm và điều chưa kiểm

- **Kiểm độc lập chỉ đọc, vòng một (bản 1): «đạt có điều kiện».** Điểm lớn nhất: bản 1 viết như thể Kế toán có nút «công ty trả», thực tế chưa màn nào có. Đã sửa ở bản 2.
- **Kiểm độc lập chỉ đọc, vòng hai (bản 2): «đạt có điều kiện», không điểm chặn, bốn điểm nặng đều ở Đ3.** Đã sửa ở bản 3: (1) màn Sổ công nợ có sáu chỗ ghi «Công ty nợ», không phải bốn (người soạn đã mở lại tệp và xác nhận); (2) bản 2 cấm chữ cũ mà không nói chữ mới ở hàng danh sách, nút lọc, câu đầu trang, dòng cộng (nay là bảng ở Đ3 mục 2 và bảng chữ); (3) cách cộng khi một đối tác có nhiều đơn chưa được quyết (nay là Đ3 mục 1, có ví dụ hai đơn); (4) «sổ của chính đối tác» không có màn nào, và còn sót câu báo không xoá được hồ sơ (nay là Đ3 mục 4). Các điểm vừa: thêm phương án «chỉ sửa màn» và bỏ trigger (Đ2 mục 2, «Phương án đã loại»); câu chặn không còn hứa «số này tự cân» và định nghĩa rõ số tiền; nêu ca đổi bên đặt, chuyển nhóm (ở «Hệ quả», tiêu chí 8); đường dựng tiêu chí 4; bỏ câu đoán «đa số, luồng chính»; nói rõ ba ca và cách đo ở tiêu chí 9, 10; đơn trong Thùng rác (người kiểm đọc mã: bước chốt trả 410 trên đơn đã xoá). Người kiểm tính tay lại tiêu chí 4, 5 và thấy đúng; thử sáu ca tìm chỗ lệnh «trả» lọt, không thấy. **Bản 3 không được soát lại lần ba.**
- Chưa chạy thử dòng nào; chưa có mã. Cả hai vòng kiểm đều chỉ đọc mã, không chạy bộ kiểm.
- Chưa ai dựng thử ca của tiêu chí 4 và tiêu chí 8 bằng lệnh thật.
- Số «8 / 10 việc» của lần thi công ADR-0280 là lời báo của phiên đó.
- Kế hoạch thi công: `docs/superpowers/plans/2026-12-22-adr-0281-khoan-nop-truoc-ke-hoach.md`.
