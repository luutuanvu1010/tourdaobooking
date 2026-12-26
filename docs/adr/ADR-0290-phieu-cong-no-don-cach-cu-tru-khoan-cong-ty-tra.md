# ADR-0290 — Phiếu công nợ của đơn cách cũ trừ khoản «Công ty trả» để khớp sổ

- **Trạng thái:** **accepted 2026-12-26**, trong đúng phạm vi mục 1 và 2 của phần Quyết định. Câu hỏi đã trình chủ dự án, nguyên văn: «Bạn đồng ý cho tôi sửa cách tính này trên Phiếu của đơn cũ, trong bản 3.121 chứ?», kèm lời giải thích: Phiếu trừ khoản Công ty đã trả để khớp sổ; chỉ có thể đổi số ở đơn đã có khoản «Công ty trả». Chủ dự án trả lời, nguyên văn: **«ok»**. Văn bản này AI soạn SAU câu trả lời; các ý ghi (người soạn) và mục «Câu còn mở» chưa được hỏi riêng.
- **Loại:** việc lớn (tiền). **Cửa:** hai chiều; không migration, không ô quyền mới, không loại dòng sổ mới, không sửa dòng dữ liệu nào.
- **Số:** 0290 (26/12/2026: 0288 và 0289 đã có ở hai nhánh chưa gộp trên máy).
- **Quan hệ với quyết định cũ:** **bổ sung** ADR-0182 Đ1 mục 7, 9 và ADR-0280 Đ3 mục 2 (công thức «Đã thu» của đơn cách cũ chưa nói tới lần Công ty trả lại đối tác). **Không đụng** ADR-0283 Đ7 (đơn theo cách ghi sổ mới đã đọc từ sổ), ADR-0281 (tiền nộp trước không trả bằng «Công ty trả» được).

## Bối cảnh

Đơn cách cũ, hướng dẫn viên thu của khách 1.050.000 ₫, đối tác chỉ phải trả 997.500 ₫. Sau bước «Đối tác đã trả đủ», sổ và Phiếu cùng ghi Tour Đảo nợ lại đối tác 52.500 ₫. Kế toán ghi «Công ty trả» 52.500 ₫: sổ về 0 ₫, nhưng Phiếu, cột «Còn thu» và thẻ «Đối tác nợ» vẫn ghi còn phải trả lại 52.500 ₫. Người đọc Phiếu có thể trả lần thứ hai (sổ chặn lần trả đó, nhưng số trên màn vẫn sai).

Nguyên nhân: công thức đọc khoản nộp ròng (nộp trừ trả) và không cho phần đó xuống dưới 0. Trả trong phạm vi số đối tác từng nộp thì đúng; trả vượt số đó thì phần vượt bị mất.

## Quyết định

1. Ở đơn của đối tác theo **cách cũ**, Công nợ còn lại trên Phiếu **trừ khoản «Công ty trả»** cho đối tác, để khớp sổ. Phần đã được công thức tính rồi thì không tính lần nữa.
2. Đơn **không có** khoản «Công ty trả»: mọi số trên Phiếu giữ nguyên. Đơn theo cách ghi sổ mới giữ nguyên.
3. (người soạn) Phiếu và thẻ «Đối tác nợ» hiện dòng «Tour Đảo đã trả lại đối tác» như đơn theo cách ghi sổ mới; «Đã thu» là số trước khi trừ tiền trả. Tổng công nợ − Đã thu + dòng đó = Công nợ còn lại.
4. (người soạn) Đối tác cũng là nhà cung cấp của đơn: tiền trả bù số Tour Đảo nợ lại trên Phiếu trước, phần còn lại là trả giá vốn, không vào Phiếu. Cùng cách với đơn theo cách ghi sổ mới (SYSTEM-DESIGN §16, dòng ADR-0283 Đ7). Không tách thì trả giá vốn xong Phiếu đòi đối tác đúng số đó.
5. (người soạn) Tính ở một chỗ, hàm «Công nợ đại lý»; mọi màn đọc hàm đó.

## Ví dụ «xong khi»

| # | Ca (đơn cách cũ, đã qua bước «Đối tác đã trả đủ») | Phiếu sau khi sửa |
|---|---|---|
| 1 | Hướng dẫn viên thu 1.050.000 ₫, Công ty trả 52.500 ₫ | Tổng 997.500; Đã thu 1.050.000; đã trả lại 52.500; còn lại 0 (trước: −52.500) |
| 2 | Như ca 1, trả 20.000 ₫ rồi 30.000 ₫, sau đó huỷ lần 20.000 ₫ | còn lại −32.500, −2.500, −22.500 |
| 3 | Đối tác từng nộp 200.000 ₫, hướng dẫn viên thu 1.050.000 ₫, Công ty trả 100.000 ₫ | còn lại −152.500 (trước cũng vậy), chỉ thêm dòng đã trả lại 100.000 |
| 4 | Đối tác kiêm nhà cung cấp, Phiếu đã 0, Công ty trả giá vốn 840.000 ₫ | còn lại 0 |

## Đối chiếu

- **Theo Oracle:** chứng từ và sổ cái phải ra một số; tiền trả lại khách hàng là một bút toán riêng, hiện riêng trên bản đối soát, không trừ lẫn vào tiền đã thu.
- **Theo MWG:** một số tiền một hàm; màn nào cũng đọc cùng nguồn nên không ai trả lần hai vì màn cũ còn báo nợ.
- **Hiến chương:** 1.4, 5.4 (một định nghĩa số nợ). **Kernel 18:** dòng 13; tờ khai không phải sửa.
- **Chọn:** sửa ngay trong công thức của đơn cách cũ. Loại cách «sau bước chốt đọc thẳng từ sổ như đơn mới» vì có thể đổi số của đơn chưa từng có «Công ty trả», vượt lời chủ đồng ý.

## Hệ quả

- Đổi ở mọi nơi đọc số nợ của các đơn đó: Phiếu, trang đơn, cột «Còn thu», thẻ «Đối tác nợ». Cửa mở vé, hạn mức trả sau, trần khoản nộp, mã QR chỉ xét số nợ dương nên không đổi lúc trả xong; chỉ khác khi SAU lần trả nợ lại tăng (ví dụ giảm hoa hồng có duyệt): trước đây thiếu đúng số đã trả, nay đủ.
- Bước «Hoàn thành» và Sổ công nợ đọc sổ, không đổi.
- Trước khi phát hành, chủ xem các đơn bị đổi số bằng lệnh chỉ đọc `node scripts/bang-don-cong-ty-tra.mjs --db remote`.
- Bài kiểm: `src/cong-ty-tra-don-cach-cu.test.ts`, có phép thử ngẫu nhiên lấy sổ làm trọng tài.

## Câu còn mở (chưa hỏi chủ, chưa làm)

- Tiền trả lại đối tác ghi bằng **yêu cầu điều chỉnh** có người thứ hai duyệt (loại dòng quyết toán), không qua nút hay lệnh «Công ty trả»: Phiếu của đơn cách cũ vẫn tính như trước. Có cần áp cùng cách không?
