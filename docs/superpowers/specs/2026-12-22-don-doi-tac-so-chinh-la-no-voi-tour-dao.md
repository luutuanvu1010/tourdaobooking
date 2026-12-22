# Đặc tả ngắn: đơn của đối tác — số chính là số đối tác còn nợ Tour Đảo

> Trạng thái: **chủ dự án đã duyệt 22/12/2026** (nguyên văn, trả lời câu «Bạn duyệt đặc tả lượt một (tiền của đơn đối tác) chứ?»: «Duyệt lượt một»). Bước tiếp: ADR bổ sung do chủ duyệt, rồi mới thi công. Lượt duyệt thứ nhất. Người soạn: phiên lập kế hoạch, 22/12/2026. Đã qua một lượt soát dữ kiện độc lập cùng ngày (kết quả lần đầu «chưa đạt», bản này đã sửa theo). Nguồn: hồ sơ rà `2026-12-22-ra-soat-mot-su-that-theo-vai/README.md` (mã A…, C… bên dưới là mã trong bảng đó); ADR-0279; BACKLOG mục 89, 90.

## 1. Việc gì, cho ai, vì sao

Lời chủ dự án 22/12/2026: «hệ thống chỉ theo dõi công nợ giữa đại lý và công ty Tour đảo, không theo dõi công nợ giữa khách lẻ và đại lý»; «Phần phải trả ở màn đối tác, chính là khoản Còn phải thu ở màn kế toán».

Hôm nay một đơn của đối tác chạy hai bộ số: bộ bán lẻ (khách trả đối tác) và bộ nợ (đối tác trả Tour Đảo). Bản 3.115 mới đổi sang bộ nợ ở ba chỗ (bước chốt, cột «Còn thu» ở Đơn hàng và ở Trang chủ). Bộ bán lẻ vẫn là số chính ở trang đơn, ô tổng Trang chủ, cửa hạn mức trả sau và tên bước «Khách đã trả đủ»; cửa mở vé thì đòi cả hai bộ cùng đủ.

Việc này đặt **một luật chung** rồi sửa theo: với đơn của đối tác, số chính ở mọi màn và mọi cửa là **số đối tác còn nợ Tour Đảo**, lấy từ một hàm duy nhất (hàm «Công nợ đại lý» đang có). Số bán lẻ chỉ còn hai việc: giá bán cho khách và biên lai đối tác đưa khách.

## 2. Xong khi (ví dụ nhìn thấy được)

Đơn mẫu: 2 người lớn × 450.000 ₫ = 900.000 ₫ giá bán lẻ; hoa hồng 90.000 ₫; đối tác phải trả Tour Đảo 810.000 ₫.

1. **Trang đơn (A1).** Mọi vai được thấy tiền mở đơn ra đều thấy dòng chính «Đối tác nợ Tour Đảo 810.000 ₫», bằng đúng cột «Còn thu» ở danh sách và phiếu công nợ. Đối tác đọc cùng số đó ở ngôi của mình. Số 900.000 ₫ chỉ nằm ở khối giá bán cho khách. Dùng nhãn đã có, không đặt tên mới.
2. **Chặn theo nợ (C2, C3).** Đối tác mới nộp 500.000 ₫: bước chốt bị chặn với câu đang có «Đối tác còn nợ Tour Đảo 310.000 ₫ — chờ đối tác thanh toán.», dòng người xử lý ghi cả Đối tác lẫn Kế toán (C4). Nộp đủ 810.000 ₫ và Kế toán xác nhận: bấm được. Hôm nay bản 3.115 cho qua khi sổ bán lẻ ghi đủ dù đối tác chưa nộp.
3. **Khách trả tại quầy nhà cung cấp** (chủ 22/12: «2 đúng»). Khách trả 300.000 ₫ tại quầy: số đối tác nợ giảm đúng 300.000 ₫, còn 510.000 ₫. Hôm nay hàm công nợ không tính tiền quầy nên đơn loại này kẹt.
4. **Đối tác nợ mà không cầm tiền của đơn** (chủ 22/12: «3 đúng»). Kế toán ghi nhận nộp thẳng 810.000 ₫. Hôm nay lệnh này bị từ chối ở hai lớp, máy chủ và khoá «nộp không vượt số đang nợ theo sổ» ở cơ sở dữ liệu (migration 0080).
5. **Tên bước (C1).** Trạng thái «Khách đã trả đủ» thành «Đối tác đã trả đủ», nút thành «Xác nhận đối tác đã trả đủ» (tên do chủ nêu 22/12). Giải nghĩa trong bảng tham chiếu viết lại theo nghĩa mới: tiền đối tác nợ Tour Đảo đã về đủ.
6. **Ô tổng «Còn thiếu tiền» ở Trang chủ (A2).** Kế toán, Bán hàng, Quản trị cùng một cách tính: đơn đối tác cộng theo số nợ. Hôm nay Bán hàng và Quản trị cộng 900.000 ₫, còn tài khoản chỉ giữ quyền Kế toán thì bỏ hẳn đơn đối tác.

Quyền: không dòng quyền nào đổi. Ai bấm được bước chốt giữ như hôm nay: Hướng dẫn viên đang phụ trách đơn, Kế toán, Quản trị, Quản trị hệ thống.

## 3. Không làm lần này

- **Hai cửa còn tính theo giá bán lẻ để lượt sau:** cửa hạn mức trả sau (A5: đơn mẫu đang chiếm 900.000 ₫ hạn mức thay vì 810.000 ₫; ADR-0168, ADR-0224) và cửa mở vé (A6: hôm nay đòi cả sổ bán lẻ đủ lẫn công nợ ≤ 0; ADR-0182 Đ2 mục 12, ADR-0272 ghi «Giữ»). Lý do: lượt này đã đủ ba điều chạm tiền, và hai cửa này đảo điều chủ từng quyết giữ nên cần trình riêng.
- Không gom bảy tên của số nợ và tám tên của số bán lẻ về mỗi thứ một tên (việc riêng về từ ngữ, tên do chủ chọn).
- Không sửa Sổ công nợ của Kế toán và «tiền đang giữ chưa nộp về công ty» (A8, A9).
- Không sửa «Doanh thu của tôi» (A11), các chỗ lệch về đơn, xe, vé, hồ sơ (nhóm F, G, H) và việc tự làm mới màn (nhóm E).
- Không đổi cách đối tác lập biên lai cho khách.

## 4. Loại việc

- [x] Việc lớn (tiền, dữ liệu) ⇒ có người kiểm độc lập.
- **Cần ADR: có**, là quyết định bổ sung của ADR-0279, gồm ba điều chạm tiền và một điều về chữ:
  - Đ1 luật chung «số chính là số nợ», các màn ở ví dụ 1 và 6, và luật chặn ở ví dụ 2 (làm rõ chữ «thay» ở ADR-0279 Đ1 mục 2);
  - Đ2 sửa công thức «Công nợ đại lý» của ADR-0182 Đ1: trừ tiền khách trả tại quầy nhà cung cấp (ví dụ 3);
  - Đ3 nới trần khoản nộp (ví dụ 4): **cần một migration mới** thay khoá của migration 0080; chạm các điều về khoản nộp của ADR-0182 và ADR-0092 Đ2;
  - Đ4 đổi tên bước (sửa dòng chủ chọn 7/11/2026 trong bảng tham chiếu).
- ADR còn phải nói rõ: khoản máy tự ghi «khách đã trả đối tác» của ADR-0279 Đ1 mục 4, 5 giữ hay bỏ; việc nhắc hạn đơn trả sau (ADR-0177, ADR-0181) đổi theo ra sao.
- Kernel 18: dòng 10 (Chính sách và bản chụp), dòng 13 (Hình chiếu tiền). Có xây trên mục sổ hạn HC-5.19 như ADR-0279.
- **Đối chiếu.** Theo Oracle: mỗi số tiền một hàm, màn hình chỉ là cửa; luật phải đúng nằm ở máy chủ và cơ sở dữ liệu. Vậy chặn ở lệnh, không ở nút, và mọi màn gọi cùng một hàm công nợ. Theo MWG: một sự thật, nhiều góc nhìn; không dựng sổ thứ hai. Chọn: giữ một hàm «Công nợ đại lý», sửa công thức tại đó, các màn và các cửa chỉ đọc. Điểm lệch: Đ2 đổi một công thức tiền đã duyệt, nên đơn đang mở sẽ đổi số; ADR phải kèm danh sách đơn đổi số trước khi phát hành.

## 5. Câu hỏi cho chủ

Không có. Ba điều tiền đều đi theo lời bạn đã nói (22/12, và «2 đúng, 3 đúng»); tên bước là tên bạn nêu.

## 6. Điều AI tự quyết (chủ bác được)

- Một tên bước cho mọi đơn. Nếu còn đơn không có đối tác đứng tên thì vẫn dùng tên mới; tôi chưa kiểm còn đơn loại đó hay không.
- Với đơn của đối tác, trang đơn bỏ dòng «Còn lại» theo giá bán lẻ, vì Nền tảng không theo dõi khách nợ đối tác bao nhiêu.
- Đơn đang ở trạng thái «Khách đã trả đủ» lúc phát hành chỉ đổi tên hiển thị, không xét lại.
- Con số ở ví dụ 3 theo cách tôi hiểu lời chủ; công thức chính xác do ADR chốt và có bài kiểm bằng số.
- Hai cửa ở mục 3 (hạn mức, mở vé) trình ở lượt thứ ba, sau lượt quyền.

## 7. Chưa kiểm

Chưa nhìn màn chạy thật ở vai nào. Chưa ai bấm thử 9 đơn kẹt trên bản 3.115. Ví dụ 3 và 4 dựa trên kết quả thử của phiên thi công đêm 21/12 (tệp vá cất ngoài kho) và trên việc đọc mã; chưa ai chạy lại.

## Trang ghép (hai đặc tả trình cùng ngày)

Hai đặc tả: tệp này (tiền) và `2026-12-22-gom-nhom-doi-tac-mot-loai-tai-khoan.md` (quyền). Tổng cộng bốn điều chạm tiền, dữ liệu hoặc quyền, vượt trần ba điều một lượt duyệt, nên trình thành **hai lượt**: lượt một là tệp này (ba điều), lượt hai là tệp quyền (một điều, kèm một câu hỏi). Hai cửa hạn mức và mở vé là lượt ba.

- **Bảng chứa loại gì.** Tệp tiền không thêm bảng, không thêm loại dòng sổ; đổi công thức đọc sổ và **thay một khoá ở cơ sở dữ liệu** (khoá trần khoản nộp, migration 0080) bằng migration mới. Tệp quyền đổi loại quyền của tài khoản bên ngoài (hai loại còn một) và bỏ một khoá khác (khoá «đứng một mình», migration 0037).
- **Dòng bảng quyền nào chạm.** Tệp tiền: không dòng nào. Tệp quyền: cột «Đối tác» nhận thêm 6 dòng về chuyến; cột «Tài xế đối tác» bị bỏ.
- **Cổng nào canh cửa nào.** Tệp tiền: lệnh chốt bước và lệnh ghi khoản nộp cùng hỏi hàm «Công nợ đại lý»; nút chỉ hiện theo đúng kết quả đó. Tệp quyền: cửa vào màn đơn mở cho mọi tài khoản «Đối tác»; phạm vi «đơn mình lập», «chuyến mình lái» vẫn do máy chủ quyết; các mục riêng của tài xế hiện theo nghề.
- **Hai tệp đụng nhau ở đâu.** Ở đơn do tài xế đối tác lập: hai cửa xác nhận đơn (ADR-0185 Đ1, ADR-0250 Đ3) quyết định đơn đó có đi tiếp được không, rồi luật tiền của tệp này quyết định số nợ. Câu hỏi ở mục 5 của tệp quyền chốt điểm này. Vì vậy làm tiền trước, quyền sau.
