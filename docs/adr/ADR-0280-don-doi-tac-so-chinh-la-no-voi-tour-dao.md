# ADR-0280 — Đơn của đối tác: số chính là số đối tác còn nợ Tour Đảo; bước chốt chặn theo nợ; đổi tên bước thành «Đối tác đã trả đủ»

- **Trạng thái:** **accepted 2026-12-22** — chủ dự án bấm nút trả lời ở khung bước tiếp theo của phiên lập kế hoạch, nguyên văn: «Duyệt 0280», trả lời câu «Bạn duyệt quyết định 0280 theo các khuyến nghị, hay cần sửa?». Lời trình ngay trước đó ghi duyệt là đồng ý: bốn điều Đ1 đến Đ4; bốn chỗ chữ theo cột «Khuyến nghị» của bảng «Chữ chờ chủ chọn»; và cho phép làm trên hai mục an toàn đang để mở (HC-5.19, HC-4.2). Chủ không gõ nguyên câu «cho phép xây trên HC-5.19 và HC-4.2»; người chép ghi đúng như vậy. Khoá cho phép đã thêm vào hai mục đó ở `docs/quyen-hoan.json`, dòng mục lục đã thêm ở `docs/adr/README.md`, cùng lần lưu với dòng này (các câu «chờ chủ duyệt», «khi chủ duyệt» ở dưới là chữ của bản trình, giữ nguyên). Bản 3 (phiên lập kế hoạch soạn, sửa sau hai vòng kiểm độc lập chỉ đọc cùng ngày; xem mục cuối). Đặc tả đã duyệt: `docs/superpowers/specs/2026-12-22-don-doi-tac-so-chinh-la-no-voi-tour-dao.md` (chủ 22/12/2026, nguyên văn: «Duyệt lượt một»). Kế hoạch thi công: `docs/superpowers/plans/2026-12-22-adr-0280-don-doi-tac-theo-no-ke-hoach.md`.
- **Ngày:** 2026-12-22.
- **Nguồn (chủ dự án, nguyên văn):**
  - 22/12/2026, ở phiên thi công ADR-0279: «hệ thống chỉ theo dõi công nợ giữa đại lý và công ty Tour đảo, không theo dõi công nợ giữa khách lẻ và đại lý»; rồi «1 nhập ngay, 2 đúng, 3 đúng» (câu 2: khách trả tại quầy nhà cung cấp thì coi như đối tác không nợ phần tiền đó; câu 3: đối tác nợ mà không cầm tiền của đơn thì Kế toán ghi nhận đối tác nộp thẳng số còn nợ). Chép ở sổ điều phối `docs/superpowers/plans/2026-12-21-adr-0279-thi-cong-nhat-ky.md` mục 7, 8.
  - 22/12/2026, ở phiên lập kế hoạch: «Sự thật của hệ thống được hiển thị trung thực, đầy đủ, kịp thời; mỗi vai tượng trưng cho 1 góc nhìn với sự thật đó […] Phần phải trả ở màn đối tác, chính là khoản Còn phải thu ở màn kế toán»; «tôi nghĩ nên đổi câu "Xác nhận khách đã trả đủ" -> xác nhận đối tác đã trả đủ thì hợp lý hơn».
- **Loại:** việc lớn (tiền, dữ liệu). **Cửa:** hai chiều về hành vi. Có **một migration** (thay một trigger, thêm một cột dấu trên dòng sổ; không sửa dữ liệu có sẵn). Khoản nộp đã ghi theo Đ3 thì ở lại sổ.
- **Quan hệ với ADR cũ:**
  - **Làm rõ và siết** ADR-0279 Đ1 mục 2: chữ «thay» nay hiểu đúng chữ (chỉ xét Công nợ còn lại). **Bỏ** câu cuối của ADR-0279 Đ1 mục 4 («lệnh có kèm khoản thu của người bấm thì đi luật cũ») với đơn đi luật công nợ. Phần còn lại của ADR-0279 giữ, kể cả khoản máy tự ghi «khách đã trả đối tác».
  - **Sửa** ADR-0182 Đ1 mục 6 (thế nào là «Đã thu»): thêm hai loại ở Đ2 và Đ3. Mọi nơi đọc hàm «Công nợ đại lý» đổi số theo: mục 7, 8 của điều đó, và **vế công nợ** của cửa mở vé (ADR-0182 Đ2 mục 12).
  - **Ngoại lệ có tên** của ADR-0092 Đ2 (nộp không vượt số đang nợ theo sổ): khoản nộp của bên đặt ở đơn của đối tác lấy trần là Công nợ còn lại (Đ3).
  - **Đổi ví dụ** C-1 của ADR-0079 và ca sổ vàng SV-DC-02 (đơn qua bước khi đại lý còn giữ tiền khách): nay phải nộp trước rồi mới qua bước. Luật ghi dòng thương mại của ADR-0079 giữ.
  - **Giữ, phạm vi hẹp lại:** ADR-0177, ADR-0181 (đơn đã qua bước mà còn nợ). Từ nay chỉ còn xảy ra khi nợ tăng sau bước (sửa mức hoa hồng) hoặc khoản nộp bị huỷ sau bước. Nhắc hạn đơn trả sau chưa qua bước không đổi.
  - **Sửa** dòng «Khách đã trả đủ» và «Hoàn thành» của bảng tham chiếu (chủ chọn 7/11/2026).
  - **Không đổi lượt này:** cửa hạn mức trả sau xét đơn mới theo tổng bán lẻ (ADR-0168, ADR-0224) và **vế bán lẻ** của cửa mở vé (ADR-0182 Đ2 mục 12, ADR-0272); trình ở lượt sau.
- **Xây trên lỗ đang hở: HC-5.19 và HC-4.2** — cần lời cho phép kèm câu duyệt; khi chủ duyệt, người chép thêm khoá cho phép của ADR-0280 vào hai mục đó ở `docs/quyen-hoan.json`. Lý do người soạn ghi: migration chỉ thay trigger và thêm một cột dấu, không sửa dòng dữ liệu nào (HC-5.19); Đ3 không thêm đường «điều chỉnh sổ» nào, khoản nộp vẫn phải qua Kế toán xác nhận (HC-4.2).

## Bối cảnh

Bản 3.115 (ADR-0279) là bản «gỡ kẹt»: đơn của đối tác qua bước «Khách đã trả đủ» khi Công nợ còn lại ≤ 0, nhưng vẫn qua khi sổ bán lẻ đã ghi đủ dù đối tác chưa nộp. Trong mã, điều kiện chặn hôm nay là «còn nợ **và** bán lẻ còn thiếu» (`lyDoChuaGiaoDuoc`, có chú thích «CHỜ CHỦ QUYẾT»).

Phiên thi công đã thử bỏ vế bán lẻ và thấy ba loại đơn kẹt hẳn: khách trả tại quầy nhà cung cấp; giảm giá lớn hơn hoa hồng sau khi bớt khách; đối tác giữ ít hơn số bị tính nợ. Chủ đã trả lời hai câu cho ba loại đó («2 đúng, 3 đúng»).

Hai lượt rà ngày 22/12 (`docs/superpowers/specs/2026-12-22-ra-soat-mot-su-that-theo-vai/`) cho thấy bộ số bán lẻ vẫn là số chính ở trang đơn và ô tổng Trang chủ; tên bước nói điều Nền tảng không theo dõi.

## Quyết định

### Đ1 — Luật chung: với đơn của đối tác, số chính là Công nợ còn lại

1. **Đơn nào:** đơn đi luật công nợ ở bước chốt theo ADR-0279 (hàm `theoCongNoDaiLy`): đơn đại lý, đã xác nhận, bản chụp hoa hồng ghi đúng một bên được hưởng và bên đó là bên đặt. Trả trước lẫn Trả sau. Đơn đứng tên loại đối tác «Khách lẻ» cũng thuộc nhóm này khi bản chụp như vậy. Đơn khác: xem mục 9.
2. **Một hàm nguồn.** Mọi màn và mọi cửa nói về tiền của đơn này đọc từ hàm «Công nợ đại lý» (ADR-0182 Đ1 mục 9). Không viết công thức thứ hai.
3. **Bước chốt chặn theo nợ.** Công nợ còn lại > 0 thì chặn, bất kể sổ bán lẻ đã ghi đủ hay chưa. Công nợ ≤ 0 thì không chặn vì tiền. Các điều kiện khác của bước giữ nguyên thứ tự (ADR-0279 Đ1 mục 3), kể cả «cọc trả sau còn ở tay đại lý». Khoản máy tự ghi phần chênh bán lẻ (ADR-0279 Đ1 mục 4 đến 8) giữ nguyên.
4. **Đóng lối đi theo bán lẻ.** Lệnh chốt bước có kèm khoản thu của người bấm, ở đơn thuộc mục 1, bị từ chối (409), không ghi gì. Màn trang đơn hôm nay không gửi kiểu lệnh này; người soạn chưa soát hết mọi màn.
5. **Câu chặn và người xử lý.** Câu giữ nguyên chữ đã duyệt ở ADR-0279: «Đối tác còn nợ Tour Đảo … — chờ đối tác thanh toán.». Dòng «Ai xử lý» ghi cả Đối tác lẫn Kế toán (hôm nay chỉ ghi Kế toán).
6. **Trang đơn.** Ai đang được thấy số nợ ở danh sách theo ADR-0279 Đ3 mục 2 thì ở trang đơn cũng thấy **dòng chính là số nợ**, cùng số, cùng dấu với cột «Còn thu» và phiếu công nợ, trong đúng phạm vi đơn họ xem được. Giá bán lẻ nằm ở phần giá bán cho khách; phần này không in dòng «Còn lại». Không ai thấy thêm số mới so với ADR-0279.
7. **Ô tổng «Còn thiếu tiền» ở Trang chủ.** Ô này chỉ có ở tài khoản xem được mọi đơn và mọi tiền (Bán hàng, Quản lý bán hàng, Kế toán, Quản trị, Quản trị hệ thống); cả nhóm này đã thấy số nợ của từng đơn theo ADR-0279. Từ nay mỗi đơn thuộc mục 1 góp vào tổng theo **số nợ** (số âm tính là 0), cho cả nhóm, cùng một cách. Tài khoản chỉ giữ quyền Kế toán **không còn** bị bỏ đơn của đối tác khỏi tổng. Hướng dẫn viên, Thực tập, Đối tác không có ô này, như hôm nay. Đóng mục `BL-DL-O-CON-THIEU-TIEN`.
8. **Màn «Việc của tôi»** giữ như ADR-0279 Đ3 mục 5 (số khách còn phải trả, câu nhắc thu lúc check-in).
9. **Hai nhóm đơn còn đi luật bán lẻ cũ** (đúng các trường hợp hàm `theoCongNoDaiLy` trả «không»; lượt này không đổi):
   - đơn đại lý mà bản chụp hoa hồng **không** ghi đúng một bên được hưởng trùng với bên đặt: chưa chụp hoặc còn ở trạng thái dự kiến, có nhiều bên được hưởng, hoặc bên được hưởng khác bên đặt;
   - đơn mang dấu Tắt của ADR-0178 mà người lập không phải bên đặt (một khoá ở cơ sở dữ liệu chặn khoản máy ghi; sổ điều phối ADR-0279, câu 2).

   Ở hai nhóm này bước chốt, trang đơn và ô tổng giữ như bản 3.115. Chưa đếm trên bản chạy thật có bao nhiêu đơn thuộc hai nhóm; tiêu chí 14 đòi đếm trước khi phát hành.

### Đ2 — Tiền khách trả tại quầy nhà cung cấp được trừ khỏi nợ của đối tác

1. «Đã thu» của hàm «Công nợ đại lý» (ADR-0182 Đ1 mục 6) thêm loại (d): **tiền khách trả tại quầy nhà cung cấp, đã được Kế toán xác nhận** («Bên kia đã nhận», ADR-0132). Khoản còn chờ xác nhận thì chưa tính, như mọi khoản đang chờ đối chiếu.
2. Hệ quả tính được: quầy thu nhiều hơn giá đại lý thì Công nợ còn lại âm, màn hiện «Tour Đảo cần trả lại đối tác …». Ở ca quầy thu đủ giá bán lẻ, số đó bằng hoa hồng của đối tác trừ đi phần giảm giá đối tác đã nhường cho khách.
3. **Mọi nơi đọc hàm này đổi số theo:** phiếu công nợ, cột «Còn thu», bước chốt, hạn mức trả sau đang dùng, lệnh «Duyệt trả sau», cổng huỷ, vế «công nợ ≤ 0» của cửa mở vé (đơn có tiền quầy có thể mở vé sớm hơn hôm nay), và mọi nơi khác gọi hàm này (trần khoản nộp và số trên mã QR nộp tiền, «Trả sau của tôi», nhắc hạn, chặn xoá hồ sơ còn nợ). Việc quầy nợ lại Tour Đảo vẫn nằm ở sổ của nhà cung cấp, không đổi.
4. Khoản đối tác tự khai «Tôi thu» vẫn **không** tính (tiền còn ở tay đối tác).

### Đ3 — Kế toán ghi nhận đối tác nộp tới đúng Công nợ còn lại

1. **Trần mới, chỉ cho một trường hợp:** khoản nộp của **bên đặt** ở đơn thuộc Đ1 mục 1, đi đường «khoản nộp» (ADR-0182 phần B): đối tác bấm «Đã chuyển tiền» rồi Kế toán xác nhận, hoặc văn phòng ghi thay (ADR-0246). Trần = Công nợ còn lại (theo Đ2), không còn là «số đối tác đang giữ theo sổ». Đường **ghi quyết toán trực tiếp** ở Sổ công nợ và mọi khoản nộp, trả khác (nhân viên, nhà cung cấp, đơn khác) **giữ trần cũ** của ADR-0092 Đ2.
2. **Khoản nộp vượt số đang giữ phải làm nợ giảm.** Hôm nay «Đã thu» chỉ tăng khi khoản nộp trừ vào tiền khách đối tác đang giữ; nộp khi không giữ gì thì nợ đứng yên. «Đã thu» thêm loại (e): **phần khoản nộp của bên đặt vượt số tiền khách họ đang giữ**, theo đúng khuôn đang dùng cho phí đưa đón (ADR-0251 Q3.1, hàm `phiDaNop`): trừ vào tiền đang giữ trước, rồi phí, phần dư mới tính vào (e). Tổng «Đã thu» không được tính một đồng hai lần.
3. **Lớp cơ sở dữ liệu:** một migration mới thay trigger «sổ không đổi dấu» của migration 0080 bằng bản có thêm một trường hợp được phép: dòng nộp mang **dấu «nộp theo công nợ đại lý»** (cột mới trên bảng dòng sổ, mặc định không). Dấu chỉ đặt được trên dòng nộp mà bên nộp là bên đặt của đơn. Trigger không tự tính được Công nợ còn lại (số này đọc từ bản chụp hoa hồng ở máy chủ), nên **trần của trường hợp mới chỉ canh ở mã**, ngay trước lô. Đây là chỗ lệch có chủ ý, cùng loại với ADR-0279 Đ1 mục 8.
4. **Sổ sau khi nộp:** giữa lúc nộp và lúc qua bước, sổ có thể ghi Tour Đảo đang nợ lại đối tác. Qua bước, dòng thương mại (hoa hồng, giảm giá của bên đặt) được ghi và số dư tính trên **mọi loại dòng** về 0 (tính tay hai lượt, chưa chạy). Phiếu công nợ không lệch trong khoảng đó vì nó đọc hàm «Công nợ đại lý».
5. **Bài soát sổ định kỳ R-BIL-13** (số dư do giữ hộ và nộp không âm) hôm nay sẽ báo lỗi với dòng nộp theo Đ3, vì nó không cộng dòng thương mại. Phải sửa bài này cùng lần phát hành: dòng mang dấu được xét riêng, với trần là số nợ. Từ điển dữ liệu thêm cột dấu.

### Đ4 — Đổi tên bước

1. Trạng thái «Khách đã trả đủ» thành **«Đối tác đã trả đủ»**; nút «Xác nhận khách đã trả đủ» thành **«Xác nhận đối tác đã trả đủ»** (tên chủ nêu 22/12). Áp cho **mọi đơn**, kể cả đơn cũ và hai nhóm ở Đ1 mục 9: một bước chỉ có một tên. Từ ADR-0250 mọi đơn mới đều có một đối tác đứng tên (người mua lẻ là loại đối tác «Khách lẻ»).
2. Đổi chữ người dùng thấy và bảng tham chiếu. Mã trạng thái, đường gọi máy chủ, dữ liệu không đổi. Đơn đang ở trạng thái này lúc phát hành chỉ đổi tên hiển thị.
3. **Quy mô:** người kiểm đếm khoảng 244 chỗ có chữ cũ trong khoảng 55 tệp mã (nút, câu báo lỗi, nhật ký, Hướng dẫn). Tám migration đã áp và các mục nhật ký thay đổi cũ có chữ cũ thì **giữ nguyên** (hồ sơ đóng băng); câu lỗi từ các trigger cũ phải được máy chủ dịch sang chữ mới trước khi tới người dùng.
4. Tên cũ vào danh sách «chủ đã loại» của bảng tham chiếu; bài canh chữ nút bắt chữ cũ còn sót.

## Chữ chờ chủ chọn (Hiến chương 5.27, ADR-0167)

| Chỗ | Khuyến nghị | Phương án khác |
|---|---|---|
| Giải nghĩa «Đối tác đã trả đủ» | «Bước chốt thứ nhất: bấm được khi đối tác đã trả đủ số phải trả Tour Đảo của đơn. Đơn bị khoá và các khoản được ghi vào sổ.» | «Đối tác không còn nợ Tour Đảo ở đơn này; đơn bị khoá.» |
| Giải nghĩa «Hoàn thành» | «Bước chốt cuối: Kế toán bấm khi mọi khoản người khác còn nợ công ty của đơn đã về đủ, kể cả tiền nhân viên và nhà cung cấp đang giữ.» | giữ câu hôm nay, chỉ bỏ vế so sánh với tên cũ |
| Dòng chính ở trang đơn, đối tác đọc | «Bạn còn phải trả Tour Đảo» | giữ «Đối tác nợ Tour Đảo» cho mọi người đọc |
| Dòng «Ai xử lý» khi bị chặn vì nợ | «Đối tác, Kế toán» | «Kế toán» (như hôm nay) |

## Trang ghép (CLAUDE.md §9) — ba quyết định chạm tiền, dữ liệu; đúng trần 3

- **Bảng chứa loại gì.** Không bảng mới. Bảng dòng sổ của `billing` thêm một cột dấu «nộp theo công nợ đại lý», chỉ dòng nộp của bên đặt mang được. Không thêm loại dòng. Một trigger của migration 0080 được thay bằng migration mới; migration cũ không sửa.
- **Hợp đồng đổi.** Lệnh chốt bước: thêm một trường hợp 409 (Đ1 mục 4), bớt một trường hợp qua (Đ1 mục 3). Lệnh ghi và xác nhận khoản nộp: trần đổi cho một trường hợp (Đ3). Câu đọc tiền của trang đơn và ô tổng Trang chủ trả số nợ (Đ1 mục 6, 7). Hàm «Công nợ đại lý» đổi công thức (Đ2 mục 1, Đ3 mục 2), kéo theo mọi nơi đọc nó (Đ2 mục 3).
- **Bản đồ quyền.** Không ô nào đổi giá trị, không ô mới.
- **Loại tài khoản × điều đổi** (đơn thuộc Đ1 mục 1):

| Tài khoản | Bước chốt | Trang đơn | Ô tổng Trang chủ |
|---|---|---|---|
| Kế toán thuần | bấm được khi nợ ≤ 0 | dòng chính là số nợ (**mới**) | **cộng số nợ (mới)**; hôm nay bỏ đơn của đối tác |
| Quản trị, Quản trị hệ thống | như trên | như trên | **cộng số nợ (mới)**; hôm nay cộng bán lẻ |
| Bán hàng, Quản lý bán hàng | không bấm (như cũ) | dòng chính là số nợ (**mới**) | **cộng số nợ (mới)**; hôm nay cộng bán lẻ |
| Thực tập | không bấm | số nợ ở đơn của mình (**mới**) | không có ô này |
| Hướng dẫn viên | đơn đang phụ trách; **hết bấm được khi đối tác còn nợ** | số nợ ở đơn đang phụ trách (**mới**) | không có ô này |
| Đối tác | không bấm | số nợ ở đơn mở được phiếu (**mới**) | không có ô này |
| Tài khoản lai mã nội bộ + Đối tác | theo ô quyền | như cũ | như cũ |

- **Cổng canh cửa nào.** (1) Lệnh chốt bước: hỏi `order.handover`, rồi luật Đ1 đọc hàm «Công nợ đại lý». (2) Lệnh ghi, xác nhận khoản nộp: ô quyền như cũ, trần theo Đ3 ở mã, trigger mới ở cơ sở dữ liệu; lệnh ghi quyết toán trực tiếp giữ trần cũ. (3) Câu đọc tiền của trang đơn: lọc `order.view`, `money.view`, `order.terms.view` theo phạm vi đơn như ADR-0279 rồi mới chọn số gửi; ô tổng: chỉ người xem được mọi đơn, mọi tiền. (4) Giao diện: nút, câu chặn, dòng chính vẽ đúng trường máy chủ gửi, không tự tính.

## Phương án đã loại

- **Giữ luật tạm 3.115** (qua bước khi bán lẻ đủ): trái lời chủ «chỉ theo dõi công nợ giữa đại lý và công ty».
- **Đổi cách ghi sổ sang (b2)** (bỏ hẳn sổ bán lẻ ở đơn của đối tác): chủ đã loại 12/11; phải dựng lại cửa vé, cửa huỷ, nhắc nợ.
- **Ghi dòng thương mại sớm, ngay lúc xác nhận**, để sổ có nợ cho đối tác nộp vào mà không cần nới trigger: đổi ADR-0079 và mọi luật huỷ, sửa đơn sau xác nhận; lớn hơn nhiều so với một dấu trên dòng nộp.
- **Bỏ hẳn khoá «sổ không đổi dấu»** cho mọi khoản nộp: mở lại lỗi mà ADR-0092 đã đóng.
- **Hai tên bước** (đơn đi luật công nợ, đơn đi luật bán lẻ): một bước hai tên, trái Hiến chương 5.27.

## Hệ quả chủ cần biết

- **Hướng dẫn viên không còn bấm được bước chốt ngay cuối tour khi đối tác chưa nộp đủ.** Trên thực tế bước này chuyển về tay người thấy tiền về, tức Kế toán. Đơn nằm ở «Đã xác nhận» lâu hơn.
- «Đối tác đã trả đủ» và «Hoàn thành» nay gần nghĩa nhau với đơn không ai khác giữ tiền. Chúng vẫn khác ở đơn có nhân viên hoặc nhà cung cấp đang giữ tiền.
- **Đơn của người mua lẻ** (loại đối tác «Khách lẻ») phần lớn cũng đi luật công nợ: màn sẽ hiện «Đối tác nợ Tour Đảo …» cho cả đơn của khách lẻ. Người soạn chưa xem bản chụp hoa hồng của đơn loại này trên dữ liệu thật.
- Ở hai nhóm đơn của Đ1 mục 9, nút mang tên «Xác nhận đối tác đã trả đủ» nhưng máy vẫn xét theo sổ bán lẻ. Tên chưa khớp luật ở đúng hai nhóm đó cho tới khi có lượt xử riêng.
- Đơn có tiền quầy sẽ **đổi số** ngay khi phát hành: phiếu công nợ, cột «Còn thu», hạn mức đang dùng giảm; vé có thể mở sớm hơn. Người thi công phải trình danh sách đơn đang mở bị đổi số trước khi phát hành.
- Khoảng 34 bài kiểm cũ đổi có chủ đích (số của lần thử 22/12), trong đó có ví dụ C-1 và ca sổ vàng SV-DC-02.
- Trần của khoản nộp theo Đ3 chỉ canh ở mã. Ai chèn thẳng vào cơ sở dữ liệu một dòng mang dấu thì không bị trigger chặn về số tiền; bài soát R-BIL-13 bản mới bắt sau.
- Cửa hạn mức trả sau (xét đơn mới) và vế bán lẻ của cửa mở vé vẫn theo giá bán lẻ cho tới lượt sau.

## Đối chiếu

- **Theo Oracle:** mỗi số tiền một hàm, màn hình chỉ là cửa (Oracle 1): Đ1, Đ2 đi đúng. Đổi trạng thái qua một lệnh có kiểm luật (Oracle 2): Đ1 mục 3, 4. Luật luôn đúng nằm cả ở cơ sở dữ liệu (Oracle 3): Đ3 mục 3 lệch, trần mới chỉ ở mã. Quyền do máy chủ quyết (Oracle 4): không ô nào đổi.
- **Theo MWG:** một sự thật, nhiều góc nhìn; không dựng sổ thứ hai, không thêm loại dòng; một dấu và một trigger là đúng quy mô.
- **Kernel 18:** chạm dòng 9 (luồng, giữ, duyệt), 10 (chính sách và bản chụp), 13 (hình chiếu tiền); tờ khai không phải sửa.
- **Chọn:** giữ mô hình sổ, sửa công thức tại một hàm, nới đúng một trường hợp của khoá nộp. Ba chỗ lệch có chủ ý: Đ3 mục 3 (trần ở mã), Đ1 mục 9 (hai nhóm đơn còn đi luật cũ), Đ4 mục 1 (tên mới ở cả hai nhóm đó); đều đã nêu ở «Hệ quả».

## Tiêu chí nghiệm thu (viết trước khi làm; bài kiểm cạnh luật, e2e trên API thật)

1. Đơn 2.000.000 ₫, hoa hồng 300.000 ₫; sổ bán lẻ đã ghi đủ 2.000.000 ₫ (đối tác giữ), đối tác mới nộp 1.000.000 ₫ đã được xác nhận ⇒ bấm bước: 409, câu chứa 700.000 ₫, «Ai xử lý» có cả Đối tác; không ghi dòng nào. (Bản 3.115: qua.)
2. Cũng đơn đó, nộp nốt 700.000 ₫ và được xác nhận ⇒ bấm được; số dư của đối tác ở đơn = 0.
3. Đơn 600.000 ₫, hoa hồng 60.000 ₫; khách trả đủ 600.000 ₫ tại quầy nhà cung cấp, Kế toán đã xác nhận ⇒ Công nợ còn lại −60.000 ₫; phiếu ghi «Tour Đảo cần trả lại đối tác 60.000 ₫»; bấm được bước. Khoản quầy còn chờ xác nhận ⇒ nợ vẫn 540.000 ₫.
4. Đơn có giảm giá lớn hơn hoa hồng sau khi bớt khách, đối tác nợ 250.000 ₫ và không giữ đồng nào ⇒ ghi nhận nộp 250.000 ₫: nhận, **Công nợ còn lại về 0 ₫**; nộp 250.001 ₫: 409; sau đó bấm được bước; số dư của đối tác ở đơn tính trên mọi loại dòng = 0; bài soát R-BIL-13 bản mới đạt.
5. Đơn 1.000.000 ₫, hoa hồng 100.000 ₫ (nợ 900.000 ₫); khách trả đối tác 300.000 ₫ và trả 700.000 ₫ tại quầy (đã xác nhận) ⇒ Công nợ còn lại 200.000 ₫; đối tác nộp 200.000 ₫ ⇒ nợ 0 ₫, bấm được bước; nộp 200.001 ₫ ⇒ 409; «Đã thu» = 900.000 ₫, không đồng nào tính hai lần. (Ca mẫu do người soạn đặt, tính tay.)
6. Lệnh chốt bước kèm khoản thu, ở đơn thuộc Đ1 mục 1 ⇒ 409, không ghi gì.
7. Khoản nộp của nhân viên vượt số đang giữ ⇒ vẫn 409 như hôm nay; ghi quyết toán trực tiếp cho bên đặt vượt số đang giữ ⇒ vẫn 409; chèn thẳng một dòng nộp vượt **không mang dấu** ⇒ trigger chặn; dấu đặt trên dòng nộp của người không phải bên đặt ⇒ trigger chặn.
8. Trang đơn của đơn ở tiêu chí 1: Kế toán, Quản trị, Bán hàng nhận dòng chính 700.000 ₫, bằng cột «Còn thu» và phiếu; đối tác chủ đơn nhận cùng số; đối tác khác không mở được đơn. Bài «số lạ thương mại» xanh mà không nới danh sách miễn.
9. Ô tổng Trang chủ: đơn ở tiêu chí 1 góp 700.000 ₫ vào tổng của Kế toán thuần, Quản trị và Bán hàng; đơn ở tiêu chí 3 góp 0 ₫; Hướng dẫn viên, Thực tập, Đối tác vẫn bị từ chối ở câu đọc ô này.
10. Các ca giữ nguyên kết quả: cọc trả sau còn ở tay đại lý vẫn chặn bước; đơn có phí đưa đón (nộp gồm cả phí) vẫn đúng số như bài hiện có; đơn trả sau quá hạn chưa qua bước vẫn được nhắc; hai nhóm của Đ1 mục 9 và đơn không phải đơn đại lý cho kết quả như bản 3.115.
11. Sau bước: khoản nộp theo Đ3 bị huỷ (qua yêu cầu điều chỉnh có người thứ hai duyệt) ⇒ đơn hiện đúng số đối tác còn nợ và được nhắc theo ADR-0181. Huỷ đơn sau khi đã nộp theo Đ3 ⇒ sổ ghi Tour Đảo nợ lại đối tác đúng số đã nộp, có đường trả.
12. Không còn chữ «Khách đã trả đủ» ở trạng thái, nút, câu báo tới người dùng; bài canh bảng tham chiếu xanh.
13. Quan sát chặn thật (P16): thêm lại vế bán lẻ vào điều kiện chặn ⇒ tiêu chí 1 đỏ ⇒ hoàn nguyên; bỏ điều kiện dấu trong trigger mới ⇒ tiêu chí 7 đỏ ⇒ hoàn nguyên.
14. Trước khi phát hành, đã trình chủ (chỉ đọc bản chạy thật): danh sách đơn đang mở bị đổi số nợ kèm số cũ và số mới; số đơn thuộc hai nhóm của Đ1 mục 9; số đơn đứng tên «Khách lẻ» và chúng thuộc nhóm nào.

## Vòng kiểm và điều chưa kiểm

- **Kiểm độc lập chỉ đọc 22/12, bản 1: «chưa đạt».** Năm điểm đã sửa: (1) Đ3 bản 1 chỉ nới trần mà không làm nợ giảm khi đối tác không giữ tiền, nên ca đó không thể đạt (nay là Đ3 mục 2); (2) bài soát R-BIL-13 sẽ báo lỗi với dòng nộp mới (nay là Đ3 mục 5); (3) bản 1 nói chỉ còn một ngoại lệ, thực tế hàm có hai nhóm (nay là Đ1 mục 9); (4) bảng ô tổng Trang chủ ghi sai ai có ô này (nay là Đ1 mục 7 và bảng); (5) bản 1 nói cửa mở vé không đổi, trong khi vế công nợ của nó đọc chính hàm bị sửa (nay là Đ2 mục 3).
- **Kiểm độc lập lần hai, bản 2: «đạt có điều kiện».** Người kiểm tính tay loại (e) với công thức hiện có cho tiêu chí 1, 2, 4 và ca có tiền quầy: ra đúng số, không cộng trùng; câu «số dư về 0» ở ca tiêu chí 4 đúng. Người kiểm chạy thử hàm quyền và xác nhận ô tổng chỉ có ở nhóm xem mọi đơn (ý kiến trái lại ở lần một là sai). Sáu điểm về chữ đã sửa ở bản 3: danh sách nơi đọc hàm (Đ2 mục 3), mô tả nhóm ngoại lệ thứ nhất (Đ1 mục 9), đơn «Khách lẻ» (Đ1 mục 1, «Hệ quả», tiêu chí 14), đường ghi quyết toán trực tiếp giữ trần cũ (Đ3 mục 1, tiêu chí 7), câu về hoa hồng khi có giảm giá (Đ2 mục 2), số cụ thể cho tiêu chí 5. **Bản 3 không được soát lại lần ba.**
- Số liệu ba loại đơn kẹt, 34 bài đỏ và các ca mẫu lấy từ sổ điều phối ADR-0279 mục 7; phiên lập kế hoạch không chạy lại. Tệp vá của lần thử nằm ngoài kho.
- Người soạn đã tự mở mã đọc: điều kiện chặn hiện tại, hàm `theoCongNoDaiLy`, công thức `tinhConLai` và `phiDaNop`, trần khoản nộp, trigger của migration 0080, câu đọc ô tổng, bài soát R-BIL-13, mục HC-4.2 và HC-5.19 của sổ hạn.
- **Chưa kiểm:** chưa nhìn màn chạy thật; chưa ai bấm thử 9 đơn kẹt trên bản 3.115; chưa biết trên bản chạy thật có bao nhiêu đơn có tiền quầy hay thuộc Đ1 mục 9. Tiêu chí 3, 4, 5 mới tính tay; tiêu chí 11 mới xét trên giấy. Chưa đối chiếu Sổ công nợ và «tiền đang giữ chưa nộp» với số dư tạm đổi dấu. Con số 244 chỗ / 55 tệp là của người kiểm, người soạn chưa đếm lại.
