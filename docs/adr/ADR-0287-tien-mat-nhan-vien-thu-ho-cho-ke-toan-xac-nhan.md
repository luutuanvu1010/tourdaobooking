# ADR-0287 — Tiền mặt nhân viên thu hộ: vé mở ngay, sổ chờ Kế toán xác nhận

- **Trạng thái:** **accepted 2026-12-25** — chủ dự án gõ trong khung trò chuyện của phiên trên máy của chủ, nguyên văn: **«duyệt quyết định 0287, gồm cả ba điểm trên»**. Ba điểm là ba mục đánh dấu (người soạn) ở phần Quyết định (mục 1, 4, 6), đã nêu ngay trước câu hỏi. Trước đó: proposed cùng ngày, AI soạn theo ba câu trả lời của chủ. Lời chủ, nguyên văn, cùng ngày:
  - «HDV đã thu tiền mặt của khách nhưng kế toán chưa xác nhận thì không tính là đã thu (HDV phải báo với kế toán và được xác nhận thì mới được ghi nhận)».
  - Về màn của hướng dẫn viên khi đã báo thu mà Kế toán chưa xác nhận: «ghi «Đã báo thu, chờ Kế toán xác nhận»».
  - Về vé ở lúc đó: «mở vé ngay, sổ chờ Kế toán xác nhận». Câu hỏi có nêu rủi ro: hướng dẫn viên báo sai thì vé đã mở rồi.
- **Loại:** việc lớn (tiền, vé). **Cửa:** hai chiều tới khi có đơn luật mới đầu tiên. Không ô quyền mới.
- **Số:** 0287 (25/12/2026: số lớn nhất ở mọi nhánh trên máy là 0286).
- **Phạm vi:** chỉ đơn mang dấu luật mới của ADR-0283. Đơn cũ, kể cả ở bản 3.119, giữ cách của ADR-0282 (hướng dẫn viên ghi thu thì nợ giảm ngay và vé mở).
- **Quan hệ với quyết định cũ:**
  - **Sửa** ADR-0283 Đ4 và Đ5 (b): tiền mặt nhân viên thu chỉ vào «Đã thu» khi Kế toán đã xác nhận.
  - **Sửa** ADR-0282 Đ2, chỉ với đơn luật mới: cửa mở vé cộng thêm tiền mặt nhân viên đã báo thu, chờ xác nhận.
  - **Giữ** ADR-0284 Đ6 mục 1 (số cần thu trừ cả tiền mặt đang chờ, để không thu khách hai lần); đổi chữ của trạng thái đó.
  - **Dùng lại** dấu «khai, chờ xác nhận» của ADR-0120 và ADR-0132, không dựng cơ chế mới.
- **Xây trên lỗ đang hở:** HC-5.19, HC-4.2, trong phạm vi lời «cho phép» của ADR-0283.

## Bối cảnh

Hôm nay hướng dẫn viên ghi «Tôi thu» thì sổ coi là Tour Đảo đã nhận: nợ của đối tác giảm ngay. Chủ muốn tiền chỉ được ghi nhận khi Kế toán xác nhận, nhưng khách ở bến vẫn lên tàu được.

## Quyết định

1. **Khoản thu tiền mặt do nhân viên Tour Đảo ghi** («Tôi thu») ở đơn luật mới vào trạng thái chờ Kế toán xác nhận. (người soạn) Áp cho mọi nhân viên không phải Kế toán, không riêng hướng dẫn viên: cùng một việc, cùng một luật. Kế toán tự ghi thì không cần chờ.
2. **Khi đang chờ:** không vào «Đã thu», nợ của đối tác và hạn mức trả sau không đổi. Màn ghi «Đã báo thu, chờ Kế toán xác nhận» kèm số tiền, không nhắc thu lần nữa.
3. **Vé:** mở khi nợ của đối tác trừ đi tiền mặt đang chờ xác nhận ≤ 0. Chỉ cửa mở vé cộng số này.
4. (người soạn) **Số đối tác còn được nộp và số trên QR** trừ phần đang chờ, để đối tác không nộp trùng khoản khách đã trả.
5. **Kế toán xác nhận:** nợ giảm, sổ ghi nhân viên đang giữ số tiền đó tới khi nộp về Công ty, như hôm nay.
6. (người soạn) **Kế toán không xác nhận (báo sai):** huỷ khoản kèm lý do; nợ giữ nguyên; vé chưa dùng thì khoá lại, vé đã dùng thì giữ nguyên và khoản nợ vẫn phải thu của đối tác.
7. **Bước chốt đơn** bị chặn khi còn khoản chờ (ADR-0283 Đ6, không đổi).
8. **Biên nhận gửi khách** ghi khách đã trả số đó ngay khi thu (ADR-0284, không đổi): khách đã đưa tiền thật.

## Ví dụ «xong khi»

Đơn «Trả lúc check-in»: khách phải trả 1.050.000 ₫, đối tác phải trả Tour Đảo 997.500 ₫, đã nộp 447.500 ₫, còn nợ 550.000 ₫, vé khoá.

| # | Lúc | Nợ của đối tác | Vé | Màn hướng dẫn viên |
|---|---|---|---|---|
| 1 | Hướng dẫn viên ghi thu 550.000 ₫ | 550.000 ₫, có dòng chờ xác nhận 550.000 ₫ | mở | «Đã báo thu, chờ Kế toán xác nhận» 550.000 ₫ |
| 2 | Kế toán xác nhận | 0 ₫ | mở | «Đã thu hộ đủ 550.000 ₫» |
| 3 | Hướng dẫn viên chỉ ghi 300.000 ₫ | 550.000 ₫, chờ 300.000 ₫ | khoá | còn cần thu 250.000 ₫ |
| 4 | Ở dòng 1, Kế toán huỷ vì báo sai | 550.000 ₫ | chưa dùng thì khoá lại | cần thu 550.000 ₫ |
| 5 | Ở dòng 1, mở phiếu công nợ | 550.000 ₫ | mở | số còn được nộp 0 ₫, không QR |
| 6 | Đơn cũ (không mang dấu) | giảm ngay như ADR-0282 | mở | như hôm nay |

## Đối chiếu

- **Theo Oracle:** phiếu thu có trạng thái chưa xác nhận tách khỏi đã xác nhận; chỉ phần đã xác nhận mới vào số dư.
- **Theo MWG:** người giữ tiền khác người xác nhận; khách không phải chờ vì việc nội bộ.
- **Hiến chương:** 1.2, 5.1, 5.4 (một định nghĩa khoản chờ cho mọi nơi đọc).
- **Kernel 18:** dòng 7, 10; không đổi tờ khai.

## Phương án đã loại

- **Chờ Kế toán mới mở vé:** lúc check-in phải luôn có Kế toán trực; chủ không chọn.
- **Trừ nợ ngay như ADR-0282:** trái lời chủ hôm nay.

## Hệ quả

- Kế toán có thêm việc xác nhận từng khoản nhân viên thu tiền mặt.
- Vé có thể mở trên một khoản báo sai; phần thiếu vẫn nằm ở nợ của đối tác.
- Trong thời gian chờ, hạn mức trả sau của đối tác chưa trống lại.
- Trang ghép với ADR-0283, 0284: không bảng mới; dấu chờ dùng bảng có sẵn; lát L4 (màn), L5 (bước chốt), L2 (cửa vé, trần nộp) nhận thêm việc này.
