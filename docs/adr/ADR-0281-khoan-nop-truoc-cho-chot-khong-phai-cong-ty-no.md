# ADR-0281 — Đơn của đối tác: tiền đối tác nộp trước khi chốt bước không phải tiền Tour Đảo nợ; Sổ công nợ gọi đúng tên và lệnh «công ty trả» không trả lại khoản đó

- **Trạng thái:** **proposed 2026-12-22 (bản 2, sau một vòng kiểm độc lập)** — chờ chủ dự án duyệt. Bổ sung cho ADR-0280 (accepted 22/12), dự kiến thi công và phát hành cùng lần với ADR-0280.
- **Ngày:** 2026-12-22.
- **Nguồn:**
  - Chủ dự án, 22/12/2026, ở phiên lập kế hoạch, nguyên văn: «quyết định bổ sung chặn chiều «trả» là gì? giải thích ngắn và nêu sự cần thiết, đồng thời lập kế hoạch để thi công 1 lần luôn».
  - Người kiểm độc lập của lần thi công ADR-0280 (phát hiện «Vừa 1», sổ điều phối `docs/superpowers/plans/2026-12-22-adr-0280-thi-cong-nhat-ky.md` trên nhánh `claude/modest-napier-2b7a3e`): gọi thẳng lệnh ở đơn của tiêu chí 4, sau khi nộp 250.000 ₫, lệnh «công ty trả» 250.000 ₫ được nhận và Công nợ còn lại quay về 250.000 ₫.
  - Nguyên tắc chủ nêu 22/12: «Sự thật của hệ thống được hiển thị trung thực, đầy đủ, kịp thời».
- **Loại:** việc lớn (tiền, dữ liệu). **Cửa:** hai chiều. Có **một migration** (thêm một trigger; không thêm cột, không sửa dòng dữ liệu nào).
- **Quan hệ với ADR cũ:**
  - **Làm rõ** ADR-0280 Đ3 mục 4 (ở đó chỉ ghi «sổ có thể ghi Tour Đảo đang nợ lại đối tác», chưa nói số đó gọi tên gì và có trả được hay không).
  - **Siết** ADR-0026 điều 5 và ADR-0092 Đ2 cho chiều «trả» ở đúng một trường hợp (Đ2 dưới đây). Chiều «nộp» không đổi.
  - **Không đổi** ADR-0115 (yêu cầu điều chỉnh có người thứ hai duyệt), ADR-0280 Đ1 đến Đ4, bảng quyền.
- **Xây trên lỗ đang hở: HC-5.19 và HC-4.2** — cần lời cho phép kèm câu duyệt, như ADR-0280. Lý do người soạn ghi: migration chỉ thêm một trigger, không sửa dòng dữ liệu nào (HC-5.19); quyết định này chỉ siết một lệnh ghi sổ, không thêm đường «điều chỉnh sổ» nào (HC-4.2).

## Bối cảnh

Sổ công nợ chỉ ghi nghĩa vụ của đối tác (phần giá đại lý) vào lúc bấm bước «Đối tác đã trả đủ», mà bước này chỉ bấm được từ ngày đi. Theo ADR-0280 Đ3, đối tác được nộp trước lúc đó. Trong khoảng giữa hai thời điểm, sổ thấy tiền vào mà chưa thấy nghĩa vụ, nên ghi ngược: công ty nợ đối tác đúng số vừa nộp.

Ví dụ: đối tác nợ 250.000 ₫ theo giá đại lý, nộp đủ ngày 22/12 cho tour ngày 5/1. Suốt hai tuần đó màn Sổ công nợ ghi «Công ty nợ 250.000 ₫» ở bốn chỗ: ô tổng «Công ty đang nợ», hàng của đối tác ở danh sách, câu đầu trang chi tiết, và nhóm «Công ty nợ bên này». Hai rủi ro thật:

1. **Màn hình nói sai.** Kế toán đọc «Công ty nợ» có thể chuyển khoản trả lại đối tác ở ngoài Nền tảng. Hôm nay chỉ có một dòng dặn «đừng trả lại» trong nhật ký thay đổi.
2. **Máy chủ nhận lệnh trả lại.** Lệnh «công ty trả» (`POST /api/ledger/settlements`, chiều `tra`) nhận đúng số đó, và sau lệnh đối tác lại nợ. **Hôm nay chưa màn nào có nút gọi lệnh này** (màn chỉ gọi chiều «nộp»), nên Kế toán chưa bấm nhầm được; lỗ này mở ra ngay khi có người dựng nút, hoặc khi lệnh được gọi thẳng.

Từ khi Nền tảng không theo dõi tiền khách lẻ trả cho đối tác, đa số khoản đối tác nộp sẽ đi đường của ADR-0280 Đ3, nên đây là luồng chính, không phải ca hiếm. Ở bản chạy thật hôm nay (3.115) chưa có dòng sổ nào mang dấu, vì cột dấu đến cùng lần phát hành này; luật mới không chạm dòng sổ cũ nào.

## Quyết định

### Đ1 — Một số, một định nghĩa: «khoản nộp trước chờ chốt»

Với mỗi cặp (đơn, đối tác), **khoản nộp trước chờ chốt** = số nhỏ hơn giữa (a) tổng các dòng nộp mang dấu «nộp theo công nợ đại lý» của đối tác ở đơn và (b) số công ty đang nợ đối tác ở đơn theo sổ. Số này chỉ tính khi đơn **chưa huỷ** và **chưa qua bước «Đối tác đã trả đủ»**; ngoài khoảng đó bằng 0. Đ2 và Đ3 đọc chung định nghĩa này; nơi nào phải tính lại bằng câu truy vấn hay trigger thì có bài đối chiếu với hàm gốc trên cùng dữ liệu.

### Đ2 — Lệnh «công ty trả» không trả lại khoản nộp trước

1. Lệnh ghi «công ty trả» trực tiếp lấy trần ở từng đơn là: số công ty đang nợ theo sổ **trừ** khoản nộp trước chờ chốt. Vượt trần ở một đơn ⇒ từ chối cả phiếu, không ghi dòng nào, kèm câu chặn (xem «Chữ chờ chủ chọn»).
2. Lớp cơ sở dữ liệu: một trigger mới canh đúng luật này cho dòng «trả» của phiếu ghi trực tiếp (Hiến chương 5.1: luật về tiền phải có cả hai lớp; khác ADR-0280 Đ3 mục 3 ở chỗ lần này trigger tính được). Trigger chỉ đọc bảng `bil_` và hai view công bố `v_ord_order_state`, `v_pty_owner_company`.
3. **Giữ nguyên** đường huỷ một khoản nộp ghi nhầm: yêu cầu điều chỉnh loại «Nộp / trả» chiều ngược, có người thứ hai duyệt (ADR-0115). Dòng của phiếu điều chỉnh đã duyệt không bị luật này chặn.
4. **Giữ nguyên** sau khi đơn huỷ (công ty nợ thật số đã nộp, trả được: tiêu chí 11 của ADR-0280) và sau khi qua bước (sổ đã cân; phần công ty còn nợ lúc đó là nợ thật, trả như cũ).
5. Đơn không có dòng mang dấu (đơn không phải của đối tác, hai nhóm của ADR-0280 Đ1 mục 9, tiền hướng dẫn viên giữ) không đổi gì.
6. **Không dựng nút «công ty trả»** ở lần này.

### Đ3 — Sổ công nợ gọi đúng tên khoản này

1. Khoản nộp trước chờ chốt **không còn được gọi là «Công ty nợ»** ở cả bốn chỗ của màn Sổ công nợ: ô tổng «Công ty đang nợ», hàng của đối tác ở danh sách (kể cả bộ lọc «Công ty nợ»), câu đầu trang chi tiết, nhóm «Công ty nợ bên này».
2. Nó hiện bằng tên riêng (do chủ chọn): một ô tổng, và một nhóm ở trang chi tiết của đối tác. Ai đang xem được Sổ công nợ thì thấy; không ai thấy thêm số mới.
3. Mọi màn khác đọc cùng số dư này (trước hết là sổ của chính đối tác, nếu nó đang ghi «Công ty nợ») đổi theo cùng luật. Người thi công lập bảng «nơi đọc → bài chứng minh» như ADR-0280 Đ2 mục 3.
4. Khi đơn qua bước hoặc bị huỷ, khoản này tự hết (Đ1).
5. Phép kiểm «còn số dư thì không xoá được hồ sơ» giữ nguyên: đối tác còn khoản nộp trước vẫn là còn số dư.

## Chữ chờ chủ chọn (Hiến chương 5.27, ADR-0167)

| Chỗ | Khuyến nghị | Phương án khác |
|---|---|---|
| Tên ô tổng và nhóm mới ở Sổ công nợ (Đ3) | «Đối tác nộp trước» | «Đã nộp, chờ xác nhận trả đủ»; «Tiền đối tác trả trước» |
| Câu chặn (Đ2) | «Đơn {mã}: {số tiền} là tiền đối tác nộp trước, không phải tiền công ty nợ. Số này tự cân khi bấm «Xác nhận đối tác đã trả đủ». Muốn huỷ khoản nộp thì tạo yêu cầu điều chỉnh.» | chủ sửa chữ |

## Trang ghép (CLAUDE.md §9)

Đang có hai câu duyệt treo: quyết định này (một quyết định chạm tiền, dữ liệu) và đặc tả gom nhóm «Đối tác» (chạm quyền, chưa thành ADR). Tổng chưa vượt trần 3.

- **Bảng chứa loại gì.** Bảng dòng sổ `bil_debt_line` không nhận loại dòng mới, không thêm cột. Dấu «nộp theo công nợ đại lý» (ADR-0280, migration 0241) nay có thêm hai nơi đọc: trần của lệnh «trả» và phép cộng của Sổ công nợ.
- **Dòng bản đồ quyền nào chạm.** Không ô nào đổi. Lệnh «công ty trả» vẫn hỏi `ledger.write` và vẫn cấm tài khoản giữ quyền Đối tác; Sổ công nợ vẫn hỏi `ledger.view`. Quyết định gom nhóm «Đối tác» (nếu sau này duyệt) không đổi hai ô này.
- **Cổng nào canh cửa nào.** (1) Lệnh «công ty trả»: ô quyền như cũ, rồi trần mới ở mã, rồi trigger mới. (2) Duyệt yêu cầu điều chỉnh: cổng của ADR-0115, không đổi. (3) Màn Sổ công nợ: ô và nhóm mới vẽ đúng trường máy chủ gửi, không tự tính; không nút nào thêm, không nút nào đổi điều kiện ẩn hiện.

## Phương án đã loại

- **Chỉ ghi lưu ý cho Kế toán** (như hiện có): màn hình vẫn nói sai tên, và lỗ ở máy chủ vẫn mở.
- **Chỉ chặn lệnh, không sửa màn:** lệnh chưa có nút nên chặn riêng nó gần như không giảm rủi ro thật (rủi ro 1).
- **Cấm hẳn mọi lệnh «trả» ở đơn có dòng mang dấu:** chặn nhầm phần công ty nợ thật ở cùng đơn.
- **Trừ phần đã huỷ bằng điều chỉnh ra khỏi tổng dòng mang dấu:** có ca làm khoản nộp trước lại trả được; định nghĩa «số nhỏ hơn» ở Đ1 luôn sai về phía an toàn.
- **Ghi nghĩa vụ của đối tác vào sổ ngay lúc xác nhận đơn:** chữa tận gốc (sổ không bao giờ ghi ngược), nhưng là đổi mô hình sổ, phải dời mọi bài soát và dữ liệu đang mở. Để thành lượt riêng nếu chủ muốn.

## Hệ quả chủ cần biết

- Ô «Công ty đang nợ» sẽ nhỏ đi so với bản thi công ADR-0280 ở những đối tác đã nộp trước; phần chênh nằm ở ô mới.
- Trước ngày đi, tiền đối tác đã nộp theo đường này chỉ ra khỏi công ty được bằng yêu cầu điều chỉnh có người thứ hai duyệt. Điều đó áp cả cho ba ca hiếm mà luật giữ lại quá tay: đối tác nộp dư thật (hoa hồng đổi sau khi nộp); khoản nộp đã huỷ bằng điều chỉnh rồi công ty lại nợ thật một khoản khác ở cùng đơn; đơn chưa qua bước bị đưa vào Thùng rác.
- Lần phát hành chung với ADR-0280 sẽ có hai migration (0241 và một tệp mới).
- Dòng lưu ý «Đừng trả lại» trong nhật ký thay đổi 3.116 phải viết lại cho khớp.
- Phần sửa màn Sổ công nợ (Đ3) là phần nhiều việc nhất của quyết định này.

## Đối chiếu

- **Theo Oracle:** mỗi số tiền một định nghĩa, màn hình chỉ là cửa (Oracle 1): Đ1, Đ3. Luật luôn đúng nằm cả ở cơ sở dữ liệu (Oracle 3): Đ2 mục 2. Lệnh có kiểm luật, có dấu vết (Oracle 2): lệnh «trả» và nhật ký của nó không đổi. Oracle sẽ ghi khoản này là «tiền ứng trước chưa áp vào hoá đơn», một loại riêng; Đ3 làm đúng ý đó ở mức hiển thị, chưa đổi mô hình sổ.
- **Theo MWG:** một nguồn sự thật (T1), kiểm soát tại nguồn (T3): chặn ở máy chủ và cơ sở dữ liệu, không dựa vào lời dặn. Từng bước nhỏ (T4): chưa đổi mô hình sổ, chưa dựng nút mới.
- **Kernel 18:** chạm dòng sổ tiền và dấu vết; không chạm quyền, danh tính. Tờ khai không cần sửa.
- **Chọn:** gọi đúng tên một khoản tiền, siết đúng một lệnh, dùng chung một định nghĩa. Lỗi thật nó chặn: Kế toán trả lại nhầm tiền đối tác đã nộp, ở ngoài Nền tảng hôm nay và ở trong Nền tảng khi có nút.

## Tiêu chí nghiệm thu (viết trước khi làm)

1. Đơn của tiêu chí 4 ở ADR-0280 (nợ 250.000 ₫, nộp 250.000 ₫ mang dấu, chưa qua bước): «công ty trả» 1 ₫ và 250.000 ₫ đều bị từ chối 409 với **mã lỗi riêng** và câu chặn; không dòng sổ mới; Công nợ còn lại vẫn 0 ₫.
2. Cùng đơn, bấm bước «Đối tác đã trả đủ»: số dư ở đơn về 0 như ADR-0280. Sau bước, phần công ty còn nợ (nếu có) trả được như bản thi công ADR-0280.
3. Huỷ đơn sau khi nộp: «công ty trả» 250.000 ₫ được nhận, 250.001 ₫ bị từ chối (giữ tiêu chí 11 của ADR-0280).
4. Cùng đơn có thêm 100.000 ₫ công ty nợ thật (sổ ghi công ty nợ 350.000 ₫): trả 100.000 ₫ được nhận, 100.001 ₫ bị từ chối.
5. Đối tác đang giữ 100.000 ₫ tiền khách theo sổ, nợ 250.000 ₫, nộp 250.000 ₫ mang dấu (sổ ghi công ty nợ 150.000 ₫): khoản nộp trước chờ chốt là 150.000 ₫; trả 1 ₫ bị từ chối.
6. Yêu cầu điều chỉnh «Nộp / trả» chiều ngược 250.000 ₫, người thứ hai duyệt: được nhận, nợ trở lại 250.000 ₫, bước lại bị chặn (như bản thi công ADR-0280).
7. Phiếu «trả» nhiều đơn mà một đơn vượt trần: cả phiếu không ghi. Đơn không có dòng mang dấu: lệnh «trả» cho kết quả giống hệt bản thi công ADR-0280.
8. Lớp cơ sở dữ liệu: chèn thẳng một dòng «trả» của phiếu ghi trực tiếp vượt trần trong khoảng chờ ⇒ trigger từ chối; dòng của phiếu điều chỉnh đã duyệt ⇒ qua.
9. Sổ công nợ ở ca 1: cả bốn chỗ của Đ3 mục 1 không còn ghi «Công ty nợ 250.000 ₫»; ô và nhóm mới ghi 250.000 ₫. Ở ca 4: «Công ty nợ» 100.000 ₫, ô và nhóm mới 250.000 ₫. Sau khi qua bước: ô và nhóm mới hết. Cờ «lệch» của trang chi tiết bằng 0 ở cả ba ca.
10. Bài đối chiếu: trên cùng một bộ dữ liệu gồm các ca 1, 3, 4, 5, số của hàm, của trigger và của câu truy vấn tổng hợp trùng nhau.
11. Thấy chặn thật (P16): gỡ phép kiểm ở mã ⇒ bài của tiêu chí 1 đỏ; gỡ trigger ⇒ bài của tiêu chí 8 đỏ; hoàn nguyên ⇒ xanh. Ghi ngày vào `docs/SO-HANG-RAO.md`.

## Vòng kiểm và điều chưa kiểm

- **Kiểm độc lập chỉ đọc 22/12, bản 1: «đạt có điều kiện».** Người kiểm tính tay định nghĩa Đ1 qua năm ca và xác nhận đúng; xác nhận trigger phân biệt được phiếu điều chỉnh với phiếu «trả» trực tiếp bằng loại phiếu; xác nhận view trạng thái đơn đủ cột. Các điểm đã sửa ở bản 2: (1) bản 1 viết như thể Kế toán có nút «công ty trả» để bấm nhầm, thực tế chưa màn nào có nút (nay là «Bối cảnh» và Đ2 mục 6; người soạn đã tự tìm lại trong mã và xác nhận); (2) Đ3 bản 1 chỉ nêu ô tổng và nhóm chi tiết, bỏ sót hàng danh sách, bộ lọc và câu đầu trang (nay là Đ3 mục 1, 3); (3) ba ca luật giữ lại quá tay chưa được nêu (nay ở «Hệ quả»); (4) thiếu tiêu chí cho ca vừa giữ hộ vừa nộp, phiếu nhiều đơn, và bài đối chiếu ba nơi tính (nay là tiêu chí 5, 7, 10); (5) trigger còn đọc view công ty chủ. **Bản 2 không được soát lại lần hai.**
- Chưa chạy thử dòng nào; chưa có mã. Tiêu chí 4 dựng bằng yêu cầu điều chỉnh tăng nợ có người thứ hai duyệt là đường người kiểm đề xuất, chưa ai chạy.
- Chưa mở xem sổ của chính đối tác hiện gì với khoản nộp trước (Đ3 mục 3).
- Chưa kiểm bước chốt có bấm được trên đơn trong Thùng rác hay không.
- Sau khi phát hành sẽ có bao nhiêu đơn rơi vào khoảng chờ thì chưa ước được.
- Kế hoạch thi công: `docs/superpowers/plans/2026-12-22-adr-0281-khoan-nop-truoc-ke-hoach.md`.
