# ADR-0285 — Đối tác còn hạn mức được tự chọn trả ngay; sửa số khách vượt hạn mức thì đề xuất trả ngay

- **Trạng thái:** **accepted 2026-12-25** — chủ dự án gõ trong khung trò chuyện của phiên trên máy của chủ, nguyên văn: **«duyệt»**, cho câu «Bạn duyệt quyết định 0285, gồm cả câu báo và tên hai nút ở trên, chứ?». Bản tóm tắt ngay trước câu hỏi nêu Đ1, Đ2, chữ theo cột khuyến nghị (câu báo, «Trả phần vượt», «Trả hết»), và hai điều phải chấp nhận: văn phòng bấm sửa lần hai; «Trả hết» gồm hai lần nộp. Trước đó: proposed cùng ngày, AI soạn, không tự duyệt.
- **Lời của chủ dự án** (25/12/2026, khung trò chuyện của phiên trên máy của chủ, khi duyệt từng ca sổ vàng của ADR-0282):
  - Ca 16 (đối tác còn đủ hạn mức mà chọn «Thanh toán ngay» thì bị từ chối): chủ bấm «Sai»; hỏi đúng ra phải thế nào, chủ chọn «Cho tự chọn».
  - Ca 18 (sửa số khách làm nợ vượt hạn mức thì bị từ chối): chủ bấm «Sai», rồi gõ «trường hợp này cần đề xuất cho khách qua hình thức trả ngay (thay vì trả sau)»; hỏi trả ngay phần nào, chủ gõ «Cho tuỳ chọn trả phần vượt hoặc trả hết».
  - Hỏi làm ca 16 trước, ca 18 để bản sau; chủ gõ «làm luôn cả 16 và 18».
- **Loại:** việc lớn (tiền: hình thức thanh toán, cổng hạn mức). **Cửa:** hai chiều; không migration, không ô quyền mới, không loại dòng sổ mới. Phát hành lại bản trước là về luật cũ.
- **Số:** 0285 (25/12/2026: số lớn nhất ở mọi nhánh trên máy là 0284).
- **Quan hệ với quyết định cũ:**
  - **Thay** ADR-0224 Đ1 mục 2, Đ2 mục 1 và dòng «Dùng được» của bảng Đ3 (đối tác dùng được Trả sau chỉ còn «Trả sau»). Trở lại ADR-0198 Đ2 mục 4 (đối tác đổi được sang «Thanh toán ngay»).
  - **Bổ sung** ADR-0282 Đ4: cách đo phần tăng giữ nguyên; thêm lối đi tiếp khi vượt.
  - **Giữ** ADR-0198 (đối tác không thấy số hạn mức; đơn mới chọn sẵn «Trả sau»), ADR-0246 (văn phòng ghi thay khoản nộp), ADR-0273 (đơn trả sau theo duyệt).
- **Xây trên lỗ đang hở:** không chạm HC-4.2, HC-5.19 (không đổi dữ liệu, không đổi cách sửa sổ).

## Đ1 — Đối tác còn hạn mức được tự chọn

1. Tài khoản Đối tác lập đơn hoặc lưu nháp, Trả sau đang dùng được: máy chủ nhận cả «Thanh toán ngay» lẫn «Trả sau». Lỗi `tra_sau_bat_buoc_doi_tac` và câu của nó bỏ đi.
2. Đơn mới vẫn **chọn sẵn «Trả sau»** (ADR-0198 Đ2). Đối tác bấm đổi được.
3. Nháp cũ đang «Thanh toán ngay» mở lại thì giữ nguyên, máy không tự chuyển sang «Trả sau» nữa.
4. **Hệ quả kèm theo:** «Trả lúc check-in» đi theo điều kiện «còn nhận Thanh toán ngay», nên đối tác có hạn mức cũng chọn được cách này khi công tắc và dịch vụ cho phép.
5. Còn đơn quá hạn, hết hạn mức, chờ hậu kiểm: không đổi. Văn phòng lập đơn: không đổi.

## Đ2 — Sửa số khách vượt hạn mức: đề xuất trả ngay

Áp cho đơn Trả sau theo hạn mức, đã xác nhận, văn phòng bấm «Sửa số khách», phần tăng của Phải thu lớn hơn hạn mức còn dùng được.

1. Lần sửa **chưa được ghi**. Máy báo số vượt và đưa hai lựa chọn:
   - **Trả phần vượt:** phần tăng trừ hạn mức còn dùng được.
   - **Trả hết:** toàn bộ số đơn đang còn phải thu.
2. Bấm một lựa chọn thì mở form «Ghi đối tác đã chuyển tiền» đang có (ADR-0246), điền sẵn số tiền. Biên lai, Kế toán xác nhận: như hôm nay.
3. Kế toán xác nhận xong thì nợ giảm, hạn mức trống lại, văn phòng bấm «Sửa số khách» lại và lưu được. Máy **không tự ghi** lần sửa đang chờ: lưu một lần sửa treo cần bảng mới và luật cho lúc đơn đổi giữa chừng.
4. **Trả hết** gồm hai lần nộp: số đang nợ trước khi sửa, rồi phần tăng sau khi sửa. Lý do: trần khoản nộp là đúng số còn phải thu lúc nộp (ADR-0280); phần tăng chỉ thành nợ sau khi sửa.
5. Đơn không còn đủ nợ để nộp phần vượt (nợ nằm ở đơn khác của đối tác), hoặc đang có khoản nộp chờ Kế toán: không hiện nút, chỉ nói lý do.
6. Người không có quyền ghi thay khoản nộp và hướng dẫn viên: chỉ thấy câu từ chối như hôm nay.
7. Hình thức của đơn vẫn là «Trả sau» (trigger khoá hình thức sau khi rời nháp giữ nguyên).
8. Đơn trả sau **theo duyệt** (ADR-0273) vượt hai mức trần: không đổi ở quyết định này.

## Ví dụ «xong khi»

| # | Ca | Kết quả |
|---|---|---|
| 16 | Hạn mức 1.000.000 ₫, chưa nợ; đối tác lập đơn phải thu 997.500 ₫, chọn «Thanh toán ngay» | Lưu được, đơn «Thanh toán ngay»; không tính vào hạn mức. Chọn «Trả sau»: cũng lưu được |
| 18a | Nợ 1.000.000 ₫, hạn mức 1.050.000 ₫; sửa số khách làm Phải thu tăng 100.000 ₫ | Chưa ghi; vượt 50.000 ₫; hai lựa chọn: 50.000 ₫, 1.000.000 ₫ |
| 18b | Chọn «Trả phần vượt», nộp 50.000 ₫, Kế toán xác nhận, sửa lại | Sửa được; còn phải thu 1.050.000 ₫, bằng đúng hạn mức |
| 18c | Chọn «Trả hết», nộp 1.000.000 ₫, Kế toán xác nhận, sửa lại, nộp tiếp 100.000 ₫ | Sửa được; phải thu 100.000 ₫, rồi về 0 |
| 18d | Khoản nộp 50.000 ₫ còn chờ Kế toán mà sửa lại | Chưa ghi; không hiện nút, câu nói đang có khoản chờ |

## Chữ (chủ chọn khi duyệt; khuyến nghị đứng trước)

| Chỗ | Khuyến nghị | Khác |
|---|---|---|
| Câu báo | «Phải thu tăng 100.000 ₫, vượt hạn mức 50.000 ₫. Đối tác trả ngay thì sửa được.» | — |
| Hai nút | «Trả phần vượt 50.000 ₫», «Trả hết 1.000.000 ₫» | «Trả ngay phần vượt», «Trả ngay toàn bộ» |
| Đang có khoản chờ | «Đơn có khoản nộp đang chờ Kế toán xác nhận. Xác nhận xong rồi sửa số khách.» | — |

## Đối chiếu

- **Theo Oracle:** vượt hạn mức thì giữ lệnh lại (credit hold) và chỉ đi tiếp khi có tiền hoặc có người duyệt; không ghi trước rồi đòi sau. Đ2 làm đúng vậy.
- **Theo MWG:** bán hàng không để khách đứng lại vì hệ thống từ chối; đưa ngay lối trả tiền. Tiền vào một cửa, một lần xác nhận.
- **Hiến chương:** 1.2 (lệnh qua cổng, có dấu vết), 5.1 (hạn mức chặn ở máy chủ), 5.4 (một công thức: số vượt lấy từ chính cổng), 5.17 (ca 16 và 18 của sổ vàng đổi đáp án theo lời chủ), 5.27 (chữ).
- **Kernel 18:** dòng 7 (lệnh và kiểm luật), 10 (chính sách); không đổi tờ khai.
- **Chọn:** dùng lại khoản nộp đang có, không lưu lần sửa treo. Hợp quy mô ít người; đổi lại văn phòng phải bấm sửa lần hai.

## Trang ghép (Đ1 với Đ2, và với ADR-0282)

1. **Bảng chạm:** không bảng nào thêm hay đổi. `orders.payment_term` giữ nghĩa cũ.
2. **Quyền:** không đổi ô. Nút của Đ2 theo quyền ghi thay khoản nộp đang có.
3. **Cổng:** Đ1 gỡ một điều kiện ở cổng lưu đơn, nên số đo của ADR-0282 ở cổng này chỉ còn dùng cho đơn «Trả sau». Đ2 không nới cổng sửa tăng: vẫn từ chối, chỉ thêm số vượt vào câu trả lời.
4. **Khi ghép với ADR-0283, 0284:** đơn đối tác chọn «Thanh toán ngay» nhiều hơn thì vé mở theo «đối tác hết nợ» (ADR-0282 Đ2); không cần luật thêm.

## Phương án đã loại

- **Chuyển cả đơn sang «Thanh toán ngay»:** phải mở khoá hình thức thanh toán sau xác nhận, đổi cách tính nợ và hạn trả đã chụp; rủi ro lớn hơn lợi ích.
- **Lưu lần sửa treo, tự ghi khi Kế toán xác nhận:** cần bảng mới và luật khi đơn, chuyến xe, giá đổi trong lúc chờ. Để sau nếu văn phòng thấy bấm hai lần là phiền.
- **Cho sửa rồi cảnh báo:** nợ vượt hạn mức mà chưa có tiền; trái lời chủ.

## Hệ quả chủ cần biết

- Đối tác có hạn mức sẽ có đơn «Thanh toán ngay»: vé của đơn đó chỉ mở khi đối tác trả đủ.
- Khách phải chờ Kế toán xác nhận khoản nộp thì số khách mới đổi được.
