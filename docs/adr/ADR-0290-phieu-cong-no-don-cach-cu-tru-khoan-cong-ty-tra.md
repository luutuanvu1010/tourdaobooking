# ADR-0290 — Phiếu công nợ của đơn cách cũ trừ tiền Tour Đảo đã trả lại để khớp sổ

- **Trạng thái:** **accepted 2026-12-26**, trong đúng phạm vi mục 1, 2, 3, 4, 6 của phần Quyết định. Ba câu hỏi đã trình chủ dự án và câu trả lời, nguyên văn:
  - «Bạn đồng ý cho tôi sửa cách tính này trên Phiếu của đơn cũ, trong bản 3.121 chứ?», kèm lời giải thích: Phiếu trừ khoản Công ty đã trả để khớp sổ; chỉ có thể đổi số ở đơn đã có khoản «Công ty trả». Trả lời: **«ok»**.
  - «Bạn đồng ý cho tôi sửa cả trường hợp trả tiền bằng yêu cầu điều chỉnh «Quyết toán (nộp / trả)» trên Phiếu của đơn cũ, trong bản 3.122 chứ?» Trả lời: **«sửa luôn»**.
  - «Bạn duyệt cả hai điểm 1 và 2 cho bản 3.123 chứ?», kèm hai điểm: (1) «Đơn đã từng được trả lại tiền thì Phiếu luôn theo số trên sổ, kể cả khi có điều chỉnh khác. Số phải trả, mã QR và việc mở vé của các đơn này có thể đổi theo»; (2) «Đối tác vừa mua vừa là nhà cung cấp: tiền Công ty trả được trừ vào khoản còn nợ họ trên Phiếu trước, phần dư tính là trả tiền dịch vụ họ cung cấp. Còn một ca hiếm Phiếu vẫn lệch sổ, nên với nhóm này Kế toán vẫn cần đối chiếu Sổ công nợ». Trả lời: **«duyệt cả hai điểm, chạy trọn bộ kiểm luôn»**. Điểm 1 là mục 4, điểm 2 là mục 6 dưới đây.

  Văn bản này AI soạn; mục 5, 7 (người soạn) chỉ là cách hiện và chỗ đặt mã; mục «Câu còn mở» chủ chưa quyết.
- **Loại:** việc lớn (tiền). **Cửa:** hai chiều; không migration, không ô quyền mới, không loại dòng sổ mới, không sửa dòng dữ liệu nào.
- **Số:** 0290 (26/12/2026: 0288, 0289 đã vào bản chính). Phát hành ở bản 3.123: số 3.121, 3.122 nhắc trong hai câu hỏi đã dùng cho việc khác («Xoá hẳn» đơn, trang đơn của Đối tác).
- **Quan hệ với quyết định cũ:** **bổ sung** ADR-0182 Đ1 mục 7, 9 và ADR-0280 Đ3 mục 2 (công thức «Đã thu» của đơn cách cũ chưa nói tới lần Công ty trả lại đối tác). **Không đụng** ADR-0283 Đ7 (đơn theo cách ghi sổ mới đã đọc từ sổ), ADR-0281 (tiền nộp trước không trả bằng «Công ty trả» được).

## Bối cảnh

Đơn cách cũ, hướng dẫn viên thu của khách 1.050.000 ₫, đối tác chỉ phải trả 997.500 ₫. Sau bước «Đối tác đã trả đủ», sổ và Phiếu cùng ghi Tour Đảo nợ lại đối tác 52.500 ₫. Kế toán ghi «Công ty trả» 52.500 ₫: sổ về 0 ₫, nhưng Phiếu, cột «Còn thu» và thẻ «Đối tác nợ» vẫn ghi còn phải trả lại 52.500 ₫. Sổ chặn lần trả thứ hai, nhưng số trên màn vẫn sai.

Nguyên nhân: công thức chỉ thấy tiền đối tác đang giữ (tối đa bằng các khoản thu gắn với họ) và phần họ nộp vượt. Tour Đảo trả lại họ thì sổ đổi mà không có khoản thu nào, nên phần vượt ngoài hai thứ đó bị mất.

## Quyết định

1. Ở đơn của đối tác theo **cách cũ**, Công nợ còn lại trên Phiếu **trừ khoản «Công ty trả»** cho đối tác, để khớp sổ. Phần đã được công thức tính rồi thì không tính lần nữa.
2. Tiền trả lại ghi bằng **yêu cầu điều chỉnh loại «Quyết toán (nộp / trả)»** có người thứ hai duyệt cũng được trừ như mục 1.
3. Đơn **chưa có lần trả lại nào** (theo mục 1, 2): mọi số trên Phiếu giữ nguyên. Đơn theo cách ghi sổ mới giữ nguyên.
4. Đơn đã có lần trả lại (kể cả lần trả đó về sau bị đảo) thì Phiếu theo sổ cả ở các điều chỉnh khác của đối tác, trước hay sau lần trả («Tiền chưa nộp về công ty», «Hoàn khách», «Giảm giá do bên đặt chịu», hoa hồng). Không theo thì trả hết số sổ đang nợ xong, Phiếu lại đòi thêm hoặc còn báo nợ.
5. (người soạn) Phiếu và thẻ «Đối tác nợ» hiện dòng «Tour Đảo đã trả lại đối tác» như đơn theo cách ghi sổ mới; «Đã thu» là số trước khi trừ tiền trả. Tổng công nợ − Đã thu + dòng đó = Công nợ còn lại.
6. Đối tác cũng là nhà cung cấp của đơn: tiền trả bù số Tour Đảo nợ lại trên Phiếu trước, phần còn lại là trả giá vốn, không vào Phiếu. Cùng cách với đơn theo cách ghi sổ mới (SYSTEM-DESIGN §16, dòng ADR-0283 Đ7). Không tách thì trả giá vốn xong Phiếu đòi đối tác đúng số đó.
7. (người soạn) Tính ở một chỗ, hàm «Công nợ đại lý»; mọi màn đọc hàm đó.

## Ví dụ «xong khi»

| # | Ca (đơn cách cũ, đã qua bước «Đối tác đã trả đủ») | Phiếu sau khi sửa |
|---|---|---|
| 1 | Hướng dẫn viên thu 1.050.000 ₫, Công ty trả 52.500 ₫ | Tổng 997.500; Đã thu 1.050.000; đã trả lại 52.500; còn lại 0 (trước: −52.500) |
| 2 | Như ca 1, trả 20.000 ₫ rồi 30.000 ₫, sau đó huỷ lần 20.000 ₫ | còn lại −32.500, −2.500, −22.500 |
| 3 | Đối tác từng nộp 200.000 ₫, hướng dẫn viên thu 1.050.000 ₫, Công ty trả 100.000 ₫ | còn lại −152.500 (trước cũng vậy), chỉ thêm dòng đã trả lại 100.000 |
| 4 | Đối tác kiêm nhà cung cấp, Phiếu đã 0, Công ty trả giá vốn 840.000 ₫ | còn lại 0 |
| 5 | Như ca 1, nhưng trả 52.500 ₫ bằng yêu cầu điều chỉnh Quyết toán | còn lại 0 (trước: −52.500) |
| 6 | Công ty thu 997.500 ₫; điều chỉnh «Tiền chưa nộp về công ty», Công ty nợ thêm 100.000 ₫; Công ty trả 100.000 ₫ | còn lại 0, không mã QR |
| 7 | Như ca 1, sau lần trả điều chỉnh «Tiền chưa nộp về công ty», đối tác nợ thêm 50.000 ₫ | còn lại 50.000 |

## Đối chiếu

- **Theo Oracle:** chứng từ và sổ cái phải ra một số; tiền trả lại khách hàng là một bút toán riêng, hiện riêng trên bản đối soát, không trừ lẫn vào tiền đã thu.
- **Theo MWG:** một số tiền một hàm; màn nào cũng đọc cùng nguồn nên không ai trả lần hai vì màn cũ còn báo nợ.
- **Hiến chương:** 1.4, 5.4 (một định nghĩa số nợ). **Kernel 18:** dòng 13; tờ khai không phải sửa.
- **Chọn:** cộng đúng phần số dư sổ mà công thức không thấy, chỉ ở đơn đã có lần trả lại. Loại cách «sau bước chốt mọi đơn đọc thẳng từ sổ» vì đổi số của đơn chưa từng được trả lại, vượt lời chủ đồng ý. Loại cách suy phần mất từ khoản nộp ròng: đã thử ở nhánh, sai khi đơn có điều chỉnh «Tiền chưa nộp về công ty» (ca 6, 7).

## Hệ quả

- Đổi ở mọi nơi đọc số nợ của các đơn đó: Phiếu, trang đơn, cột «Còn thu», thẻ «Đối tác nợ».
- Cửa mở vé, hạn mức trả sau, trần khoản nộp, mã QR chỉ xét số nợ dương. Vừa trả xong thì không đổi. Khi về sau nợ tăng lại (giảm hoa hồng, điều chỉnh «Tiền chưa nộp về công ty»…) thì các nơi này theo số đúng: trước đây ghi thiếu, nay đủ như sổ.
- Số «Tour Đảo đã thu hộ tiền mặt» bị chặn trên bởi «Đã thu». «Đã thu» của các đơn này nay là số trước khi trừ tiền trả, nên số thu hộ hiện ra có thể lớn hơn trước, tối đa bằng tiền mặt đã thu thật.
- Bước «Hoàn thành» và Sổ công nợ đọc sổ, không đổi.
- Trước khi phát hành, chủ xem các đơn bị đổi số, kèm số theo sổ, bằng lệnh chỉ đọc `node scripts/bang-don-cong-ty-tra.mjs --db remote`.
- Bài kiểm: `src/cong-ty-tra-don-cach-cu.test.ts`, có phép thử ngẫu nhiên lấy sổ làm trọng tài.

## Câu còn mở (chưa hỏi chủ, chưa làm)

- Đơn cách cũ **chưa có lần trả lại nào** mà có điều chỉnh «Tiền chưa nộp về công ty», «Hoàn khách» hoặc «Giảm giá do bên đặt chịu» sau bước «Đối tác đã trả đủ»: Phiếu vẫn không theo sổ, như bản đang chạy. Ví dụ: ca 1 trước khi trả, điều chỉnh đối tác nợ thêm 30.000 ₫ thì sổ ghi −22.500 ₫, Phiếu vẫn ghi −52.500 ₫. Có sửa luôn không? (26/12/2026 đã nêu với chủ, đề nghị để bản sau.)
- Người kiểm độc lập lượt ba (26/12/2026, commit `456aa1eec`) nêu thêm, để bản sau: (a) đối tác kiêm nhà cung cấp, trả từng phần xen điều chỉnh «Tiền chưa nộp về công ty»: sổ ròng 0 mà Phiếu ghi đối tác nợ 77.500 ₫, hệ quả của mục 6; (b) gỡ khoản nộp ghi nhầm bằng điều chỉnh Quyết toán thì Phiếu hiện là «đã trả lại» dù Công nợ còn lại vẫn đúng; (c) nộp trước, được trả lại rồi điều chỉnh đối tác đang giữ tiền thì «Đã thu» có thể âm.
