# ADR-0281 — Đơn của đối tác: tiền đối tác nộp trước khi chốt bước không phải tiền Tour Đảo nợ; lệnh «công ty trả» không trả lại khoản đó

- **Trạng thái:** **proposed 2026-12-22** — chờ chủ dự án duyệt. Bổ sung cho ADR-0280 (accepted 22/12), dự kiến thi công và phát hành cùng lần với ADR-0280.
- **Ngày:** 2026-12-22.
- **Nguồn:**
  - Chủ dự án, 22/12/2026, ở phiên lập kế hoạch, nguyên văn: «quyết định bổ sung chặn chiều «trả» là gì? giải thích ngắn và nêu sự cần thiết, đồng thời lập kế hoạch để thi công 1 lần luôn».
  - Người kiểm độc lập của lần thi công ADR-0280 (phát hiện «Vừa 1», sổ điều phối `docs/superpowers/plans/2026-12-22-adr-0280-thi-cong-nhat-ky.md` trên nhánh `claude/modest-napier-2b7a3e`): thử thật ở đơn của tiêu chí 4, sau khi nộp 250.000 ₫, lệnh «công ty trả» 250.000 ₫ được nhận và Công nợ còn lại quay về 250.000 ₫.
  - Nguyên tắc chủ nêu 22/12: «Sự thật của hệ thống được hiển thị trung thực, đầy đủ, kịp thời».
- **Loại:** việc lớn (tiền, dữ liệu). **Cửa:** hai chiều. Có **một migration** (thêm một trigger; không thêm cột, không sửa dòng dữ liệu nào).
- **Quan hệ với ADR cũ:**
  - **Làm rõ** ADR-0280 Đ3 mục 4 (ở đó chỉ ghi «sổ có thể ghi Tour Đảo đang nợ lại đối tác», chưa nói số đó có trả được hay không).
  - **Siết** ADR-0026 điều 5 và ADR-0092 Đ2 cho chiều «trả» ở đúng một trường hợp (Đ2 dưới đây). Chiều «nộp» không đổi.
  - **Không đổi** ADR-0115 (yêu cầu điều chỉnh có người thứ hai duyệt), ADR-0280 Đ1 đến Đ4, bảng quyền.
- **Xây trên lỗ đang hở: HC-5.19 và HC-4.2** — cần lời cho phép kèm câu duyệt, như ADR-0280. Lý do người soạn ghi: migration chỉ thêm một trigger, không sửa dòng dữ liệu nào (HC-5.19); quyết định này chỉ siết một lệnh ghi sổ, không thêm đường «điều chỉnh sổ» nào (HC-4.2).

## Bối cảnh

Sổ công nợ chỉ ghi nghĩa vụ của đối tác (phần giá đại lý) vào lúc bấm bước «Đối tác đã trả đủ», mà bước này chỉ bấm được từ ngày đi. Theo ADR-0280 Đ3, đối tác được nộp trước lúc đó. Trong khoảng giữa hai thời điểm, sổ thấy tiền vào mà chưa thấy nghĩa vụ, nên ghi ngược: «Công ty đang nợ» đối tác đúng số vừa nộp.

Ví dụ: đối tác nợ 250.000 ₫ theo giá đại lý, nộp đủ ngày 22/12 cho tour ngày 5/1. Suốt hai tuần đó màn Sổ công nợ ghi «Công ty đang nợ 250.000 ₫». Kế toán bấm «công ty trả» 250.000 ₫ thì máy nhận: công ty chi tiền thật, và đối tác lại nợ 250.000 ₫. Hôm nay không có gì chặn; chỉ có một dòng lưu ý trong nhật ký thay đổi.

Từ khi Nền tảng không theo dõi tiền khách lẻ trả cho đối tác, đa số khoản đối tác nộp sẽ đi đường của ADR-0280 Đ3. Vì vậy đây là luồng chính, không phải ca hiếm. Ở bản chạy thật hôm nay (3.115) chưa có dòng sổ nào mang dấu, vì cột dấu đến cùng lần phát hành này; luật mới không chạm dòng sổ cũ nào.

## Quyết định

### Đ1 — Một số, một hàm: «khoản nộp trước chờ chốt»

Với mỗi cặp (đơn, đối tác), **khoản nộp trước chờ chốt** = số nhỏ hơn giữa (a) tổng các dòng nộp mang dấu «nộp theo công nợ đại lý» của đối tác ở đơn và (b) số công ty đang nợ đối tác ở đơn theo sổ. Số này chỉ tính khi đơn **chưa huỷ** và **chưa qua bước «Đối tác đã trả đủ»**; ngoài khoảng đó bằng 0. Một hàm duy nhất tính số này; Đ2 và Đ3 đọc chung.

### Đ2 — Lệnh «công ty trả» không trả lại khoản nộp trước

1. Lệnh ghi «công ty trả» trực tiếp (màn Sổ công nợ, một người bấm) lấy trần ở từng đơn là: số công ty đang nợ theo sổ **trừ** khoản nộp trước chờ chốt. Vượt trần ⇒ từ chối, không ghi dòng nào, kèm câu chặn (xem «Chữ chờ chủ chọn»).
2. Lớp cơ sở dữ liệu: một trigger mới canh đúng luật này cho dòng «trả» của phiếu ghi trực tiếp (Hiến chương 5.1). Trigger chỉ đọc bảng `bil_` và view công bố `v_ord_order_state`.
3. **Giữ nguyên** đường huỷ một khoản nộp ghi nhầm: yêu cầu điều chỉnh loại «Nộp / trả» chiều ngược, có người thứ hai duyệt (ADR-0115). Dòng của phiếu điều chỉnh đã duyệt không bị luật này chặn.
4. **Giữ nguyên** sau khi đơn huỷ (công ty nợ thật số đã nộp, trả được: tiêu chí 11 của ADR-0280) và sau khi qua bước (sổ đã cân; phần Tour Đảo nhận dư thì trả như cũ).
5. Đơn không có dòng mang dấu (đơn không phải của đối tác, hai nhóm của ADR-0280 Đ1 mục 9, tiền hướng dẫn viên giữ) không đổi gì.

### Đ3 — Sổ công nợ gọi đúng tên khoản này

1. Khoản nộp trước chờ chốt **không cộng** vào ô tổng «Công ty đang nợ» và nhóm «Công ty nợ bên này».
2. Nó hiện thành một nhóm riêng ở chi tiết của đối tác và một ô tổng riêng (tên do chủ chọn), ai đang xem được Sổ công nợ thì thấy; không ai thấy thêm số mới.
3. Biểu mẫu «công ty trả» chỉ mời trả phần công ty nợ thật, đúng trường máy chủ gửi.
4. Khi đơn qua bước hoặc bị huỷ, nhóm này tự hết (Đ1).

## Chữ chờ chủ chọn (Hiến chương 5.27, ADR-0167)

| Chỗ | Khuyến nghị | Phương án khác |
|---|---|---|
| Tên nhóm và ô tổng ở Sổ công nợ (Đ3) | «Đối tác nộp trước» | «Đã nộp, chờ xác nhận trả đủ»; «Tiền đối tác trả trước» |
| Câu chặn (Đ2) | «Đơn {mã}: {số tiền} là tiền đối tác nộp trước, không phải tiền công ty nợ. Số này tự cân khi bấm «Xác nhận đối tác đã trả đủ». Muốn huỷ khoản nộp thì tạo yêu cầu điều chỉnh.» | chủ sửa chữ |

## Trang ghép (CLAUDE.md §9)

Đang có hai câu duyệt treo: quyết định này (một quyết định chạm tiền, dữ liệu) và đặc tả gom nhóm «Đối tác» (chạm quyền, chưa thành ADR). Tổng chưa vượt trần 3.

- **Bảng chứa loại gì.** Bảng dòng sổ `bil_debt_line` không nhận loại dòng mới, không thêm cột. Dấu «nộp theo công nợ đại lý» (ADR-0280, migration 0241) nay có thêm một nơi đọc: trần của lệnh «trả» và phép cộng của Sổ công nợ.
- **Dòng bản đồ quyền nào chạm.** Không ô nào đổi. Lệnh «công ty trả» vẫn hỏi `ledger.write` và vẫn cấm tài khoản giữ quyền Đối tác; Sổ công nợ vẫn hỏi `ledger.view`. Quyết định gom nhóm «Đối tác» (nếu sau này duyệt) không đổi hai ô này.
- **Cổng nào canh cửa nào.** (1) Lệnh «công ty trả»: ô quyền như cũ, rồi trần mới ở mã, rồi trigger mới. (2) Duyệt yêu cầu điều chỉnh: cổng của ADR-0115, không đổi. (3) Màn Sổ công nợ: nhóm mới và biểu mẫu «công ty trả» vẽ đúng trường máy chủ gửi, không tự tính.

## Phương án đã loại

- **Chỉ ghi lưu ý cho Kế toán** (như hiện có): dựa vào trí nhớ của người bấm, trong khi một lần bấm nhầm là công ty mất tiền thật.
- **Cấm hẳn mọi lệnh «trả» ở đơn có dòng mang dấu:** chặn nhầm phần công ty nợ thật ở cùng đơn.
- **Ghi nghĩa vụ của đối tác vào sổ ngay lúc xác nhận đơn:** chữa tận gốc (sổ không bao giờ ghi ngược), nhưng là đổi mô hình sổ, phải dời mọi bài soát và dữ liệu đang mở. Để thành lượt riêng nếu chủ muốn.

## Hệ quả chủ cần biết

- Kế toán không còn trả lại được tiền đối tác nộp trước bằng một lần bấm. Muốn huỷ khoản nộp ghi nhầm trước ngày đi thì phải có người thứ hai duyệt.
- Ô «Công ty đang nợ» sẽ nhỏ đi so với bản 3.115 ở những đối tác đã nộp trước; phần chênh nằm ở ô mới.
- Lần phát hành chung với ADR-0280 sẽ có hai migration (0241 và một tệp mới).
- Dòng lưu ý «Đừng trả lại» trong nhật ký thay đổi 3.116 phải viết lại cho khớp.

## Đối chiếu

- **Theo Oracle:** mỗi số tiền một hàm, màn hình chỉ là cửa (Oracle 1): Đ1. Luật luôn đúng nằm cả ở cơ sở dữ liệu (Oracle 3): Đ2 mục 2, khác ADR-0280 Đ3 ở chỗ lần này trigger tính được. Lệnh có kiểm luật, có dấu vết (Oracle 2): lệnh «trả» và nhật ký của nó không đổi. Oracle sẽ ghi khoản này là «tiền ứng trước chưa áp vào hoá đơn», một loại riêng; Đ3 làm đúng ý đó ở mức hiển thị, chưa đổi mô hình sổ.
- **Theo MWG:** một nguồn sự thật (T1), kiểm soát tại nguồn (T3): chặn ở máy chủ và cơ sở dữ liệu, không dựa vào lời dặn. Từng bước nhỏ (T4): chưa đổi mô hình sổ.
- **Kernel 18:** chạm dòng sổ tiền và dấu vết; không chạm quyền, danh tính. Tờ khai không cần sửa.
- **Chọn:** siết đúng một lệnh, thêm đúng một nhóm hiển thị, dùng chung một hàm. Hợp quy mô một Kế toán: lỗi thật nó chặn là công ty chi nhầm tiền.

## Tiêu chí nghiệm thu (viết trước khi làm)

1. Đơn của tiêu chí 4 ở ADR-0280 (nợ 250.000 ₫, nộp 250.000 ₫ mang dấu, chưa qua bước): «công ty trả» 1 ₫ và 250.000 ₫ đều bị từ chối 409 kèm câu chặn; không dòng sổ mới; Công nợ còn lại vẫn 0 ₫.
2. Cùng đơn, bấm bước «Đối tác đã trả đủ»: số dư ở đơn về 0 như ADR-0280 (không đổi).
3. Huỷ đơn sau khi nộp: «công ty trả» 250.000 ₫ được nhận, 250.001 ₫ bị từ chối (giữ tiêu chí 11 của ADR-0280).
4. Cùng đơn có thêm 100.000 ₫ công ty nợ thật (sổ ghi công ty nợ 350.000 ₫): trả 100.000 ₫ được nhận, 100.001 ₫ bị từ chối.
5. Yêu cầu điều chỉnh «Nộp / trả» chiều ngược 250.000 ₫, người thứ hai duyệt: được nhận, nợ trở lại 250.000 ₫, bước lại bị chặn (như bản thi công ADR-0280).
6. Đơn không có dòng mang dấu: lệnh «trả» cho kết quả giống hệt bản thi công ADR-0280 trước khi thêm luật này.
7. Lớp cơ sở dữ liệu: chèn thẳng một dòng «trả» của phiếu ghi trực tiếp vượt trần trong khoảng chờ ⇒ trigger từ chối; dòng của phiếu điều chỉnh đã duyệt ⇒ qua.
8. Sổ công nợ ở ca 1: ô «Công ty đang nợ» không cộng 250.000 ₫; đối tác có nhóm mới 250.000 ₫. Ở ca 4: «Công ty nợ bên này» 100.000 ₫, nhóm mới 250.000 ₫. Sau khi qua bước: nhóm mới hết.
9. Thấy chặn thật (P16): gỡ phép kiểm ở mã ⇒ bài của tiêu chí 1 đỏ; gỡ trigger ⇒ bài của tiêu chí 7 đỏ; hoàn nguyên ⇒ xanh. Ghi ngày vào `docs/SO-HANG-RAO.md`.

## Điều chưa kiểm

- Sau khi phát hành sẽ có bao nhiêu đơn rơi vào khoảng chờ thì chưa ước được; hôm nay con số đó là 0 vì cột dấu chưa có ở bản chạy thật.
- Kế hoạch thi công: `docs/superpowers/plans/2026-12-22-adr-0281-khoan-nop-truoc-ke-hoach.md`.
- Người soạn đã đọc mã của lệnh «trả», trigger 0241 và phép cộng của Sổ công nợ trên nhánh thi công, nhưng chưa chạy thử dòng nào. Loại phiếu của yêu cầu điều chỉnh (để trigger phân biệt) người soạn chưa tự mở xem.
- Ca 4 dựng bằng đường có sẵn nào thì người thi công chọn; nếu không dựng được bằng lệnh thật thì dừng và hỏi.
