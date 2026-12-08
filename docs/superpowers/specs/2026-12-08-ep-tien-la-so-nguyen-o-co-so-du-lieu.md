# Ép «tiền là số nguyên» ngay trong cơ sở dữ liệu — 2026-12-08

> Đặc tả ngắn. Chủ dự án 08/12: «Ép tiền là số nguyên: làm theo khuyến nghị». Khuyến nghị nằm ở việc 4 mục 6 và điều 2 mục 7 của `2026-12-08-ra-soat-nen-mong-theo-anthropic-kernel-18-mwg.md`; số đo ở mục II.4 của hồ sơ đó. Người làm: phiên AI trên nhánh `claude/project-audit-ai-standards-e6d98d`, vai thi công, không tự nghiệm thu (Hiến pháp P15, N8).

## 1. Việc gì, cho ai, vì sao

Luật «tiền là số nguyên đồng» (`CLAUDE.md` §7) có 51 cột tiền phải theo. Trước việc này cơ sở dữ liệu chỉ ép kiểu số ở 5 cột; các cột còn lại, gồm cả sổ công nợ, dựa hoàn toàn vào việc mã máy chủ nhớ kiểm. Một câu SQL chạy tay, một kịch bản nhập dữ liệu, hay một đoạn mã viết sau quên kiểm đều ghi được số lẻ hoặc chữ vào sổ công nợ. Hiến chương 5.1 đòi luật phải luôn đúng nằm ở cả máy chủ lẫn cơ sở dữ liệu. Việc này thêm lớp chặn ở cơ sở dữ liệu cho mọi cột tiền, trước ngày nhập dữ liệu thật. Người dùng không thấy gì khác.

## 2. Xong khi (bảy ví dụ nhìn thấy được)

- Ví dụ 1, sổ công nợ: chạy tay câu chèn một lần thu 100,5 đồng vào `bil_payment_receipt.amount` thì bị chặn, lỗi bắt đầu bằng `money_not_integer: bil_payment_receipt.amount`. Cũng câu đó với 500.000 thì qua.
- Ví dụ 2, chữ: sửa `orders.total` thành `'12abc'` thì bị chặn.
- Ví dụ 3, không chặn nhầm: máy chủ ghi 450.000 đồng (D1 gửi số dưới dạng số thực `450000.0`) thì lưu thành số nguyên 450000. Mọi bài kiểm và thử đầu-cuối đi qua mã máy chủ vẫn xanh mà không phải sửa mã máy chủ. Bài nào tự ghi chữ hay số lẻ vào cột tiền bằng SQL tay (rồi chờ một câu lỗi khác), hoặc tự dựng cơ sở dữ liệu theo thứ tự riêng, thì sửa cho khớp và ghi rõ ở thông điệp lần lưu.
- Ví dụ 4, đủ danh sách: với TỪNG cột trong 48 cột rào bằng trigger, chèn 100,5, chèn chữ và sửa thành 100,5 đều bị chặn; số nguyên thì qua.
- Ví dụ 5, dữ liệu có sẵn: bộ kiểm dữ liệu định kỳ có câu `R-TIEN-1`. Cơ sở dữ liệu có một dòng tiền số lẻ có từ trước thì báo 1 vi phạm; dữ liệu sạch thì 0.
- Ví dụ 6, về sau: một migration thêm cột `tip_amount INTEGER` không có rào thì `npm test` đỏ, nêu tên cột và cách sửa.
- Ví dụ 7, không làm kẹt dữ liệu cũ: một dòng đang mang giá trị hỏng có từ trước (ví dụ tổng tiền 7,5) vẫn sửa được các cột khác, và sửa được chính cột đó về số nguyên; đổi nó sang một giá trị hỏng khác thì bị chặn.

## 3. Không làm lần này

- Không sửa, không làm tròn dữ liệu đang có. Nếu `R-TIEN-1` báo vi phạm trên bản chạy thật thì đó là quyết định về tiền, chủ dự án quyết sau.
- Không ép các cột tỷ lệ (phần vạn, phần trăm) và ba cột chi phí trợ lý tính bằng phần triệu đô la: đó không phải tiền đồng.
- Không dựng lại bảng, không đổi mã máy chủ, không đổi chữ nào trên giao diện.
- Bảng thi hành ở Phần I của Hiến chương (hàng 5.1) chưa ghi rào này. AI không tự sửa Phần I (Hiến pháp N9); ai sửa Phần I lần tới thì thêm một vế.

## 4. Loại việc

- [ ] Việc nhỏ (chữ, CSS, tài liệu, thêm bài kiểm).
- [x] Việc lớn (dữ liệu, tiền) ⇒ có người kiểm độc lập.
- Cần ADR không: không. Đây là thi hành luật đã duyệt chứ không chọn luật mới, và gỡ được bằng một migration bỏ trigger.

## 5. Câu hỏi cho chủ

Không có. Chủ dự án đã trả lời «làm theo khuyến nghị».

## 6. Điều AI tự quyết (chủ bác được)

- **Phạm vi:** 48 cột tiền đồng ở 27 bảng được rào bằng trigger, trong đó 15 cột thuộc sổ công nợ. Ba cột còn lại đã có `CHECK typeof` từ lúc tạo. Hai cột giá thuê xe và chi phí chuyến vốn có rào `= round()` cũng vào nhóm trigger, vì rào cũ còn nhận số thực vượt cỡ số nguyên 64 bit (ví dụ `1e30`). Đúng chữ khuyến nghị «các cột tiền».
- **Cách chặn:** mỗi bảng hai trigger, một cái chạy trước khi chèn và một cái chạy trước khi sửa cột tiền. SQLite không thêm được `CHECK` vào bảng đã có nếu không dựng lại bảng; dựng lại 27 bảng, trong đó có sổ chỉ-thêm, thì rủi ro lớn hơn nhiều so với lợi ích.
- **Trigger sửa chỉ xét cột có giá trị đổi** (bổ sung sau vòng kiểm độc lập): nếu xét mọi cột tiền của dòng thì một giá trị hỏng có sẵn ở cột này sẽ chặn oan lệnh sửa hợp lệ ở cột khác.
- **Một danh sách cột tiền:** `scripts/cot-tien.mjs`. Câu kiểm dữ liệu và bài kiểm cùng đọc từ đó.
- **Mức của `R-TIEN-1`:** đỏ khi có vi phạm.
- **Phát hành không lên số phiên bản:** nhân viên không thấy gì khác, nên đi đường «Phát hành, không lên số» của `docs/QUY-TRINH-PHAT-HANH.md`.
- **Cách hoàn tác:** một migration mới `DROP TRIGGER` 54 trigger, và bỏ mục `R-TIEN-1`.

## Đối chiếu

- **Theo Oracle** (nguyên lý 3, luật nằm sát dữ liệu): bất biến phải đúng dù ghi bằng đường nào, nên chặn tại cơ sở dữ liệu chứ không dựa vào việc mọi đường ghi đều nhớ kiểm. Rào ép mọi lần ghi mới; dữ liệu có từ trước do `R-TIEN-1` soi.
- **Theo MWG** (trụ 3, kiểm soát bằng thiết kế; trụ 1, một sự thật): rào là máy, và danh sách cột tiền chỉ có một bản.
- **Kernel 18:** chạm dòng 13 (hình chiếu tiền) và dòng 10 (bản chụp giá). Tờ khai không sai đi, không phải sửa.
- **Chọn:** trigger kiểm kiểu số. Đúng nguyên lý mà không dựng lại bảng, hợp quy mô một người cùng AI.
