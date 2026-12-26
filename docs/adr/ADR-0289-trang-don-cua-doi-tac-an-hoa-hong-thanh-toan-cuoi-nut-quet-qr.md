# ADR-0289 — Trang đơn của Đối tác: ẩn khối «Hoa hồng của bạn», «Thanh toán» xuống dưới cùng, nút «Quét QR thanh toán» ngay dưới dòng công nợ

- **Trạng thái:** **accepted 2026-12-26** — chủ dự án gõ trong khung trò chuyện của phiên trên máy của chủ (phiên nhập các PR của kho nhóm Tdbooking), sau khi đọc bản đề xuất «giữ hay bỏ» hai thay đổi hiển thị, nguyên văn: **«a- theo đề xuất, b- ẩn hoa hồng (vì đã có quyết định mới về việc tách luồng của công ty với đối tác, và giữa đối tác với khách lẻ. Thứ tự nên là để Thanh toán ở dưới cùng (giúp tôi chọn chỗ này cho phù hợp) . Phần tôi cần quyết : 1- khuyến nghị, 2- Chuyển thanh toán xuống dứoi cùng, 3- Đổi nút thành " Quét QR thanh toán" và đặt nút này ngay cạnh nội dung công nợ (trên mobile đã hiện đúng, bản desktop hiện sai chỗ) , 4- khuyến nghị»**. Văn bản này AI soạn SAU câu trả lời; các mục đánh dấu (người soạn) là cách áp do AI chọn, chủ chưa đọc riêng.
- **Loại:** việc lớn (hiển thị tiền cho Đối tác; đổi tên một nút đã chốt). **Cửa:** hai chiều; chỉ giao diện, không migration, không ô quyền, không đổi API, không đổi cách tính số nào.
- **Số:** 0289 (26/12/2026: số lớn nhất ở mọi nhánh trên máy là 0288).
- **Quan hệ với quyết định cũ:**
  - **Sửa** đặc tả `2026-11-20-sua-giao-dien-bon-y-cua-chu.md` mục H3 (nút phiếu công nợ nằm cuối khối «Hoa hồng của bạn») và tên nút chủ chốt ngày đó («Thanh toán đơn này cho công ty Tour Đảo», cũng là chữ trong tên ADR-0271): với tài khoản Đối tác, tên mới là «Quét QR thanh toán», chỗ mới là ngay dưới dòng công nợ.
  - **Sửa** phần hiển thị của sổ đại lý đợt 1 (khối «Hoa hồng của bạn» ở trang đơn của Đối tác): khối không còn dựng cho tài khoản Đối tác.
  - **Dựa vào** ADR-0280 Đ1 mục 6 (dòng chính của đơn đối tác là số đối tác còn nợ Tour Đảo), ADR-0283, ADR-0284 (sổ chỉ ghi luồng Tour Đảo ↔ đối tác; không theo dõi tiền đối tác ↔ khách), ADR-0271 Đ2 (nút luôn có trên màn của đối tác), ADR-0142 mục (e) (Đối tác thấy tên Bán hàng phụ trách).
  - **Không đổi** ADR-0234 Đ1 (7): nút giữ cấp phụ, một màn một nút nền đặc.

## Bối cảnh

Kho nhóm Tdbooking gửi các PR sửa trang đơn của Đối tác (PR 5, 10, 11, 12). Khi nhập vào bản chính 3.120, hai điểm cần chủ quyết: (A) bỏ dòng tên ở đầu thẻ «Dịch vụ» cho vai bên ngoài; (B) thứ tự khối của Đối tác. Bản kiểm kê (26/12) cho thấy: tên dịch vụ lặp ở dòng tiền chứ dòng đầu thẻ là tiêu đề của mục và là nơi duy nhất hiện đơn vị, mã dịch vụ; khối «Hoa hồng của bạn» và thẻ «Thanh toán» lặp số của nhau («Tổng thành tiền» = «Tạm tính», «Tổng giá đại lý» = «Bạn còn phải trả Tour Đảo» khi chưa nộp).

## Quyết định

**Đ1 — Đầu thẻ «Dịch vụ» giữ nguyên cho mọi vai** («a- theo đề xuất», «1- khuyến nghị»). Không nhập phần bỏ đầu thẻ của PR 5.

**Đ2 — Tài khoản Đối tác không còn khối «Hoa hồng của bạn» ở trang đơn** («b- ẩn hoa hồng»). Lý do của chủ: hai luồng tiền đã tách; trang đơn của đối tác nói số đối tác trả Tour Đảo. Văn phòng vẫn thấy «Phần đối tác» như cũ. (người soạn) Áp cho mọi đơn mà tài khoản Đối tác mở, cả đơn theo cách ghi sổ cũ; chỉ ẩn ở giao diện, máy chủ không đổi. Hệ quả: trên trang đơn Đối tác không còn thấy hoa hồng từng dịch vụ, «Tổng giá đại lý», dòng «Phí đưa đón đối tác trả Công ty» và câu «Đang chờ Công ty cài mức»; giá đại lý từng dịch vụ vẫn có ở «Phiếu công nợ với Tour Đảo». Khối tính thử hoa hồng ở màn Tạo đơn (ADR-0243) không thuộc quyết định này.

**Đ3 — Với tài khoản Đối tác, thẻ «Thanh toán» nằm dưới cùng** («2- Chuyển thanh toán xuống dưới cùng», «giúp tôi chọn chỗ này cho phù hợp»). (người soạn) Chỗ chọn: cuối cột chính, ngay trên «Lịch sử», cùng một thứ tự ở điện thoại và máy tính: «Vé điện tử», «Người phụ trách» (cột phụ; điện thoại: lên trước), rồi «Dịch vụ», «Khách hàng», «Đưa đón», «Hành khách», «Thanh toán», «Lịch sử». Đọc như một tờ kê: nội dung đơn trước, số phải trả và nút trả tiền sau cùng. Vai khác giữ bố cục đã duyệt 05/12 (CT-5, CT-6).

**Đ4 — Nút mở «Phiếu công nợ với Tour Đảo» của tài khoản Đối tác tên là «Quét QR thanh toán» và đứng ngay dưới dòng công nợ** («Bạn còn phải trả Tour Đảo» / «Tour Đảo nợ lại đối tác») của thẻ «Thanh toán», ở mọi khổ màn. Đơn không có dòng công nợ thì nút ở cuối thẻ; nút không bao giờ mất (ADR-0271 Đ2). Nút cùng việc ở danh sách Đơn hàng của Đối tác cũng mang tên mới; hai câu nhắc sau «Gửi đơn» trỏ tới tên mới. (người soạn) Với văn phòng (Kế toán, Quản trị, Quản trị hệ thống, Bán hàng làm thay) nút GIỮ tên «Thanh toán đơn này cho công ty Tour Đảo»: thẻ «Thanh toán» của văn phòng đã có nút «QR thanh toán» (mã QR theo giá bán cho khách), đặt thêm «Quét QR thanh toán» cạnh nó là hai tên gần nhau cho hai việc khác nhau (Hiến chương 5.27). **Chờ chủ quyết:** tên nút cho văn phòng.

**Đ5 — Dọn trùng số tiền trên trang đơn là việc riêng sau đợt nhập này** («4- khuyến nghị»): rút chữ dòng tiền còn loại khách lúc hiển thị, bỏ các hàng tổng lặp khi đơn một dịch vụ. Chạm hiển thị tiền nên cần đặc tả và ảnh do chủ duyệt.

## Bổ sung cùng ngày 26/12/2026 (sau lượt kiểm độc lập và lượt đánh giá giao diện)

Hai lượt kiểm nêu hai hệ quả của Đ2 và Đ4 mà bản đầu chưa nói với chủ. AI trình hai câu, mỗi câu ba cách kèm khuyến nghị; chủ dự án gõ nguyên văn: **«chọn theo khuyến nghị»**, rồi xác nhận lại **«1- cách 1, 2- 1»**.

**Đ6 — Đơn CHƯA xác nhận của tài khoản Đối tác: thẻ «Thanh toán» hiện số dự kiến trả Công ty** (câu 1, cách khuyến nghị «thêm một dòng dự kiến phải trả Tour Đảo kèm phí vào thẻ Thanh toán»). Lý do: Phiếu công nợ chỉ có sau khi đơn được xác nhận, nên câu «giá đại lý vẫn có ở Phiếu» của Đ2 không đúng với đơn nháp và đơn đang chờ; đơn mà đối tác chịu phí đưa đón thì dòng phí vốn nằm trong khối đã bỏ. (người soạn) Không đặt tên mới: dùng đúng các tên đã chốt của khối cũ và màn tính thử — «Tổng giá đại lý», và khi đối tác chịu phí thì thêm «Phí đưa đón», «Bạn trả Công ty» — cùng route, cùng số (`GET /api/orders/:id/thuong-mai`, máy chủ tính), kèm câu «Dự kiến — tính theo bảng mức hôm nay, chưa lưu» và «Đang chờ Công ty cài mức cho một số dịch vụ» như trước. Không hiện hoa hồng. Cả thẻ chỉ một dòng nhấn mạnh, là số đối tác trả Công ty («Bạn trả Công ty», hoặc «Tổng giá đại lý» khi không có phí); «Còn lại» của khách về chữ thường — áp nguyên tắc «dòng chính là số đối tác nợ» của ADR-0280 Đ1 mục 6 cho đơn chưa xác nhận. Đơn đã xác nhận không có khung này (đã có dòng công nợ).

**Đ7 — Đối tác không còn nợ thì nút mang tên «Xem phiếu công nợ»** (câu 2, cách khuyến nghị nêu đúng tên này). Áp khi số nợ máy chủ gửi nhỏ hơn hoặc bằng 0 (đã trả đủ, hoặc Tour Đảo đang nợ lại đối tác): phiếu khi đó không có mã QR nên tên «Quét QR thanh toán» nói sai việc. Nút vẫn luôn có (ADR-0271 Đ2), ở trang đơn và ở danh sách Đơn hàng. Chưa đọc được số nợ thì giữ tên «Quét QR thanh toán».

**Quan hệ bổ sung:** **sửa** ADR-0243 Đ2 ở vế «khối ở trang đơn» (tài khoản Đối tác, kể cả người quản lý tổ chức, không còn khối «Hoa hồng của bạn» ở trang đơn; màn tính thử nay cho thấy nhiều hơn trang đơn: có hoa hồng) và bảng «Khối hoa hồng đối tác thấy» của ADR-0251 (dòng «Phí đưa đón» và «Bạn trả Công ty» của Đối tác nay ở thẻ «Thanh toán» của đơn chưa xác nhận).

**Tiêu chí nghiệm thu thêm:** (6) Đối tác mở đơn nháp hoặc đang chờ của mình: thẻ «Thanh toán» có «Tổng giá đại lý» kèm câu «Dự kiến…»; đơn đối tác chịu phí có thêm «Phí đưa đón» và «Bạn trả Công ty», cùng số với màn tính thử. (7) Đối tác mở đơn đã trả đủ: nút tên «Xem phiếu công nợ», ở trang đơn và ở danh sách.

**Việc còn mở sau quyết định này:** năm kịch bản Chrome phía Đối tác đã lỗi thời (ghi ở `docs/KICH-BAN-CHROME.md`); tên nút cho văn phòng; ở máy tính cột phụ của Đối tác khá trống (ghi nhận từ lượt đánh giá giao diện).

## Đối chiếu

- **Oracle:** một sự thật một nơi sinh, màn hình chỉ là cửa (Oracle 1): số đối tác nợ Tour Đảo do một hàm ở máy chủ tính; quyết định này chỉ đổi chỗ đặt và tên trên màn, không thêm nơi tính. Quyền do máy chủ quyết (Oracle 4): ẩn khối ở giao diện không phải chặn quyền, API hoa hồng không đổi.
- **MWG:** màn cho người ngoài công ty chỉ hiện điều họ cần để hành động, từng bước nhỏ (T4): đối tác thấy vé, nội dung đơn, số phải trả và nút trả.
- **Chọn:** đúng hướng tách hai luồng tiền đã duyệt (ADR-0283, 0284) và vừa quy mô: chỉ sửa giao diện, không thêm thành phần. Chạm Kernel 18: không dòng nào (không đổi dữ liệu, quyền, lệnh).

## Được và mất

- **Được:** trang đơn của Đối tác hết hai khối lặp số của nhau; nút trả tiền đứng cạnh con số nó trả ở cả hai khổ.
- **Mất:** Đối tác không còn xem hoa hồng từng dịch vụ ngay trên trang đơn. Trên điện thoại số phải trả không còn ở màn đầu (lệch tiêu chí chấm giao diện S3, S9; chủ đã nghe và quyết). Một việc hai tên theo người xem cho tới khi chủ quyết tên của văn phòng.

## Tiêu chí nghiệm thu

1. Tài khoản Đối tác mở đơn đã xác nhận của mình: không có khối «Hoa hồng của bạn»; thẻ «Thanh toán» đứng ngay trên «Lịch sử»; nút «Quét QR thanh toán» ngay dưới dòng «Bạn còn phải trả Tour Đảo»; bấm thì mở «Phiếu công nợ với Tour Đảo» — ở 390 và 1280.
2. Kế toán, Bán hàng mở cùng đơn: bố cục như trước, còn «Phần đối tác», nút tên «Thanh toán đơn này cho công ty Tour Đảo».
3. Danh sách Đơn hàng của Đối tác: nút dưới từng đơn đã xác nhận tên «Quét QR thanh toán».
4. Thẻ «Dịch vụ» của mọi vai còn dòng tên, đơn vị, mã ở đầu thẻ.
5. `npm test` xanh; bài `src/trang-don-doi-tac-bo-tri.test.ts` và `src/man-don-an-theo-vai.test.ts` ghim các điều trên.
