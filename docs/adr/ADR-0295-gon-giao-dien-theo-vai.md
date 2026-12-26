# ADR-0295 — Gọn giao diện theo vai: hướng dẫn viên không nhận giá bán, đối tác không thấy hoa hồng, nút «Quét QR thanh toán», «Biên lai khách lẻ»

- **Trạng thái:** **proposed 2026-12-27** — soạn theo lời chủ dự án gõ trong khung trò chuyện ngày 26/12/2026 và 27/12/2026 (nguyên văn ở mục «Lời chủ dự án»). Các mục có lời chủ thì thi công theo lời đó; phần đánh dấu **(người soạn)** là AI tự chọn, chờ chủ xem. Văn bản này chờ chủ duyệt.
- **Loại:** hiển thị; hợp đồng API bớt trường với một vai (hướng dẫn viên), thêm hai cờ tuỳ chọn (`chiCanThu`, `cuaToi`). **Cửa:** hai chiều; không migration, không đổi `permissions.ts`, không đổi công thức tiền.
- **Số:** 0295 (27/12/2026: số lớn nhất ở `origin/main` và mọi nhánh trên máy là 0294).
- **Quan hệ với quyết định cũ:**
  - **Thay** ADR-0294 Đ3 (nút của văn phòng tên «Phiếu công nợ») cho Bán hàng, Quản lý bán hàng, Quản trị, Quản trị hệ thống; **giữ** ADR-0294 Đ3 cho tài khoản chỉ giữ quyền Kế toán (Đ-D1).
  - **Siết thêm** ADR-0284 Đ6 mục 2 (màn của hướng dẫn viên chỉ hiện số cần thu): nay máy chủ cũng thôi gửi (Đ-C2).
  - **Sửa tên** của ADR-0243 Đ3 (khối «Hoa hồng của bạn (dự kiến)») và bỏ hai dòng của khối (Đ-E1). **Sửa tên nút** của ADR-0182 Đ2 mục 1 («Tạo biên nhận cho khách») và tên «Xem ảnh gửi khách» (Đ-F1); mẫu ảnh của ADR-0182, ADR-0254 Đ3, ADR-0284 Đ5 giữ nguyên.
  - **Dùng lại, không đổi:** ADR-0289 Đ7 (còn nợ thì phiếu có mã QR, hết nợ thì không) làm luật chọn tên nút cho mọi vai; ADR-0287 (khoản chờ Kế toán, câu «chuyển đúng số này»); ADR-0279, ADR-0280 (số nợ đối tác trên thẻ đơn); ADR-0077, ADR-0078 (phần thương mại của đơn, ai xem); ADR-0060 (đánh dấu «Phần mềm kế toán»); ADR-0234 (một màn một nút nền đặc); ADR-0226 (định nghĩa «Kế toán thuần»); ADR-0079 (trần giảm giá: con số và mã lỗi không đổi, chỉ đổi câu gửi cho Đối tác).

## Lời chủ dự án (nguyên văn)

26/12/2026:
- «rà lại giao diện (bề mặt) của trang chi tiết Đơn, xem trường nào không cần thiết thì loại bỏ, bố cục đã hợp lý chưa, nhìn đã ổn chưa, qua đó rà soát lại màn hình của tất cả các vai để tránh việc hiển thị dư thừa thông tin theo vai đó»
- «duyệt đề xuất, đồng thời đổi nút Phiếu Công Nợ thành Nút "Quét QR thanh toán" , form QR thanh toán cũng chỉ hiển thị thông tin cần thiết và tối thiểu, đang bị dư. Trong giao diện Đơn hàng chi tiết của đối tác, cũng hiển thị gọn hơn, chỉ hiện thông tin cần thiết nhất»
- «Tóm lại , ở giao diện của vai đối tác, không hiện phần hoa hồng, chỉ hiện phần liên quan trực tiếp giữa đối tác và công ty Tour Đảo, đối với phần hiển thị giữa đối tác và khách lẻ thì hiển thị trên hoá đơn gửi khách lẻ»

27/12/2026:
- «(1) Đổi "Xem ảnh gửi khách" thành "Biên lai khách lẻ" , có luôn nút Đóng biên lai sau khi mở»
- Chủ nói màn của Kế toán không cần «Quét QR thanh toán» (người điều phối phiên thuật lại, không phải nguyên văn).
- «ok duyệt khung và mockup 3 banr» — trả lời câu hỏi của người điều phối có vế «đổi «Xem biên lai» thành «Ảnh chuyển khoản»» (Đ-F2).

## Quyết định

### Nhóm A, B — dọn bề mặt (chủ: «duyệt đề xuất»)

**Đ-A — Trang đơn.** Đơn đã đóng ẩn việc chờ hết nghĩa. Ẩn dòng 0 ₫ và dòng trống; KHÔNG ẩn tổng, đã thu, còn lại, công nợ. Đơn nháp: một cảnh báo, một nút «Sửa». Câu khoá rút gọn. «Lịch sử» đóng sẵn. «⋯» cùng hàng nút ở khổ 390. Người không được xem tiền thì bỏ dòng thay vì «Chưa tải được»; lỗi tải thật vẫn báo.

**Đ-B — Màn khác.** Màn Tổ chức không nói «không còn nợ». Thẻ đơn của Đối tác dùng nhãn ngôi thứ hai. Trang Hoa hồng ẩn cảnh báo và ô khoá với người không ghi được (trừ phần ADR-0209 Đ2 buộc). Giấy tờ của tài xế kể một lần. «Dữ liệu đã xoá» chỉ hiện loại có dữ liệu. Thực tập bỏ ô «Giảm giá» khoá. Hướng dẫn viên: gộp hai câu cùng ý.

### Nhóm C — bớt thông tin theo vai (chủ: «duyệt đề xuất»)

**Đ-C1 — Hướng dẫn viên không thấy «Phần đối tác» và số đối tác nợ** ở trang đơn, thẻ đơn, cột «Còn thu»; vẫn thấy số cần thu của khách. Thực tập không thấy khối «Phần đối tác» (chỉ ẩn trên màn). (người soạn) Điều kiện dựng khối: người xem có ô `order.terms.view` cho MỌI đơn. Ở đơn cách ghi cũ, câu «Đang giữ đơn» hiện cho hướng dẫn viên bỏ con số nợ, giữ lời.

**Đ-C2 — Đơn theo cách ghi sổ mới, đã rời nháp: máy chủ thôi gửi giá bán và số đối tác nợ cho người chỉ xem đơn được giao** (hướng dẫn viên). Một vị từ `chiThaySoCanThu`, một chỗ cắt (`src/shared/an-gia-hdv.ts`). Áp ở: `GET /api/orders` (bỏ `total`), `GET /api/orders/:id` (số tiền về 0, dòng tiền dịch vụ rỗng, kèm cờ `chiCanThu`; lịch sử bỏ mẩu chữ có số tiền; lịch sử số khách bỏ tạm tính; không cảnh báo giảm giá, khuyến mãi), `GET /api/orders/:id/payments` (giữ cờ, nút, người thu, tiền mặt chính họ đang giữ; bỏ số theo giá bán, khoản thu của người khác, số đối tác nợ), `GET /api/dispatch/mine` (bỏ `total`), `POST /api/ledger/balances` (không số nào của đơn đó), biên nhận (403), mã QR giá bán (không có mã), `GET …/thuong-mai` (404), câu từ chối của các lệnh ghi (bỏ con số, giữ mã lỗi và lời), câu «chưa thu đủ» của vé. KHÔNG đổi: số cần thu (`…/tien-khach`, `POST /api/orders/can-thu`), ghi thu, tiền mặt chờ. Tài khoản kiêm vai xem được mọi đơn: theo vai đó. Đơn cách cũ, đơn khách lẻ, nháp: dữ liệu gửi giữ nguyên. Bài quét: `src/hdv-khong-nhan-gia.test.ts`.

**Đ-C4 — Đối tác.** Câu «Đang giữ đơn… Ai xử lý» chỉ hiện khi chính họ phải xử lý. (người soạn) «Chính họ» = lý do ghi «Đối tác», hoặc ghi «Người lập đơn» mà họ là người lập. Trang Tôi: dòng «Đang nợ» của «Trả sau của tôi», khi đứng cạnh mục «Công nợ với Tour Đảo», ghi rõ là phần trả sau đã nằm trong tổng phải trả. (người soạn) Câu: «Đang nợ trả sau … — đã nằm trong số «Bạn còn phải trả Tour Đảo» ở mục «Công nợ với Tour Đảo».»

**Đ-C5 — Trang chủ của Bán hàng: «Còn thiếu tiền» chỉ tính đơn mình lập.** Quản lý bán hàng, Kế toán, Quản trị, Quản trị hệ thống giữ số toàn công ty. Máy chủ lọc và gửi cờ `cuaToi`; màn đổi nhãn phạm vi thành «Của tôi». (người soạn) Tài khoản lai Bán hàng + Đối tác (dữ liệu cũ) giữ số gộp: lọc về đơn mình lập sẽ tách riêng số nợ của một đại lý khác.

**Đ-C6 — Tài xế không nhận câu nội bộ về giá thuê xe.** Máy chủ gửi «Chưa đủ điều kiện cho xe chạy» (chữ đã có ở màn Điều phối), ai xử lý: văn phòng. Văn phòng bấm thay vẫn thấy câu đủ.

**Đ-C7 — Khối «Phần mềm kế toán: Chưa nhập»** chỉ hiện với người đánh dấu được khi đơn chưa đánh dấu; đã đánh dấu thì ai xem được vẫn thấy (ADR-0060).

**Đ-C8 — Đơn nháp:** nút ảnh gửi khách là nút viền; nút chính của màn là «Xác nhận đơn» / «Gửi đơn».

### Nhóm D — nút và form QR (chủ 26/12, 27/12)

**Đ-D1 — Tên nút mở phiếu.** Đơn còn nợ (phiếu có mã QR): «Quét QR thanh toán». Hết nợ hoặc Tour Đảo nợ lại: «Xem phiếu công nợ». Áp cho tài khoản Đối tác, Bán hàng làm thay, Quản lý bán hàng, Quản trị, Quản trị hệ thống. **Tài khoản chỉ giữ quyền Kế toán giữ tên «Phiếu công nợ»** như bản 3.127: chủ nói màn Kế toán không cần «Quét QR thanh toán», nhưng Kế toán xác nhận, từ chối khoản nộp ở TRONG phiếu nên lối mở phải còn; bỏ hẳn nút khỏi màn Kế toán đi cùng đợt bố cục sau. Nút QR giá bán cho khách ở đơn của đối tác tên «QR khách trả» (chủ đã được báo tên này, không phản đối) để hai nút không lẫn; đơn khách lẻ giữ «QR thanh toán».

**Đ-D2 — Form khi có mã QR.** Tên hộp «Quét QR thanh toán». «Số cần chuyển» một lần, chữ lớn; mã QR; ngân hàng và số tài khoản, chủ tài khoản, nội dung; hạn trả nếu có. Bảng dịch vụ, Tổng công nợ, Đã thu, đã trả lại nằm trong mục gập «Xem chi tiết công nợ», đóng sẵn. Luôn thấy ngay, không vào mục gập: khoản đang chờ Kế toán (kèm giờ gửi), câu «chuyển đúng số này» (ADR-0287), ghi chú QR, lý do không có QR, phần xác nhận / từ chối của Kế toán, ô số tiền khi văn phòng ghi thay. «Lưu ảnh» vẫn là nút chính; ảnh lưu ra giữ đủ dòng để chuyển khoản. Số lớn luôn là số của mã đang hiện. Không có mã (hết nợ): tên hộp «Phiếu công nợ với Tour Đảo», chi tiết mở sẵn. (người soạn) Với Kế toán thuần tên hộp giữ «Phiếu công nợ với Tour Đảo» cho khớp tên nút; bố cục như mọi người.

### Nhóm E — tài khoản Đối tác không thấy hoa hồng ngoài trang chi tiết đơn (chủ 26/12)

**Đ-E1.** Màn Tạo / Sửa đơn: khối tính thử đổi tên «Bạn trả Công ty (dự kiến)», chỉ còn số họ trả Tour Đảo (cùng số máy chủ tính); có phí đưa đón thì thêm «Tổng giá đại lý» và «Phí đưa đón». Câu dưới ô «Giảm giá» và câu từ chối khi vượt trần gửi cho Đối tác không nói hoa hồng; con số trần, mã lỗi, mã trạng thái không đổi; vai văn phòng giữ câu cũ. Hướng dẫn của Đối tác: bài «Xem hoa hồng của bạn» thành «Xem số bạn trả Tour Đảo». (người soạn) Toàn bộ chữ mới ở mục này — liệt kê ở «Chữ chờ chủ duyệt». **Máy chủ:** các trường hoa hồng còn gửi cho Đối tác được LIỆT KÊ ở sổ thi công, CHƯA cắt.

**Đ-E5.** Danh sách Đơn hàng của Đối tác: số trên thẻ là số còn phải trả Tour Đảo (đã có từ ADR-0280); bỏ dòng «Tổng» (giá bán).

### Nhóm F — «Biên lai khách lẻ» (chủ 27/12)

**Đ-F1.** Nút «Xem ảnh gửi khách» đổi tên «Biên lai khách lẻ» ở mọi vai, mọi màn, Hướng dẫn, bảng tham chiếu. «Tạo biên nhận cho khách» của tài khoản Đối tác là cùng một nút, cùng một hộp nên dùng chung tên này. Hộp mở ra có nút «Đóng» ở chân cho mọi vai, làm đúng như ✕ / Esc. Chữ «biên lai» của ảnh chuyển khoản («Xem biên lai», ảnh biên lai khoản nộp) không đổi. Chữ trên ảnh gửi khách không đổi. (người soạn) Tên hộp «Ảnh gửi khách» chưa đổi vì chủ chỉ nêu tên nút — hỏi chủ.

**Đ-F2 — «Ảnh chuyển khoản».** Chủ duyệt 27/12/2026 (câu hỏi của người điều phối có vế «đổi «Xem biên lai» thành «Ảnh chuyển khoản»», chủ trả lời «ok duyệt khung và mockup 3 banr»): nút / liên kết mở ảnh chuyển khoản của khoản thu, khoản nộp đổi tên từ «Xem biên lai» thành «Ảnh chuyển khoản», để không lẫn với «Biên lai khách lẻ». Chỉ đổi TÊN NÚT mở ảnh (một hằng `NHAN_XEM_BIEN_LAI`) và câu máy chủ nhắc bấm nút đó; các câu, nhãn khác có chữ «biên lai» («Chưa có biên lai», «Biên lai đã được gỡ», ô chọn ảnh biên lai…) chưa đổi.

## Chữ chờ chủ duyệt (người soạn đặt, chưa có trong bảng tham chiếu trước đợt này)

«QR khách trả» (đã báo chủ) · «Xem chi tiết công nợ» · «Bạn trả Công ty (dự kiến)» · «Tổng giá đại lý» · «Giảm tối đa X ₫ cho đơn này.» · «Đơn này chưa giảm giá được.» · «Đơn này không giảm giá được.» · «Giảm giá được tới một mức tối đa của đơn; Nền tảng báo số cụ thể nếu vượt khi lưu.» · «Tài khoản đối tác không giảm giá được trên đơn này. Muốn giảm cho khách, nhờ văn phòng.» (câu cũ bỏ vế giữa) · «Đang nợ trả sau … — đã nằm trong số … ở mục …» · bài Hướng dẫn «Xem số bạn trả Tour Đảo», nhóm «Tiền với Tour Đảo» · «chưa có giá đại lý, tính theo giá bán lẻ».

## Không làm ở quyết định này

Đổi thứ tự hay bố cục khối của trang chi tiết đơn; bỏ giá bán, tiền khách khỏi trang chi tiết đơn của Đối tác; chuyển chỗ sửa «khách đã trả» vào biên nhận; trang Tôi của Quản trị; Lối tắt; Cấp độ đại lý; bỏ nút phiếu khỏi màn Kế toán; cắt trường hoa hồng máy chủ gửi cho Đối tác; đổi quyền, công thức tiền, migration.

## Đối chiếu

- **Oracle:** quyền là ai × thao tác × phạm vi dữ liệu, máy chủ quyết (Oracle 4; HC K4, 5.8) — Đ-C2 đưa việc «hướng dẫn viên chỉ biết số cần thu» từ màn về máy chủ, một vị từ, một chỗ cắt (Oracle 1). Màn hình chỉ là cửa: tên nút theo trạng thái nợ do máy chủ tính (ADR-0289 Đ7).
- **MWG:** mỗi vai chỉ thấy thứ dùng được cho việc của mình (T5); từng bước nhỏ (T4) — bố cục để đợt sau, khi chủ đã xem bản vẽ.
- **Chọn:** ẩn ở màn cho mọi mục; riêng số tiền của hướng dẫn viên thì chặn tại máy chủ vì đó là dữ liệu tiền của bên khác. Hoa hồng với Đối tác đợt này chỉ ẩn ở màn và liệt kê trường máy chủ còn gửi, vì form Sửa đơn còn dùng số đó để tính câu trần — cắt cần máy chủ trả sẵn số trần, là việc riêng. Đúng quy mô: không thêm bảng, không thêm quyền. Kernel 18: không đổi dòng nào.

## Được và mất

- **Được:** mỗi vai bớt chữ và số không phải của mình; hướng dẫn viên không còn đọc được giá bán và nợ đối tác qua mạng ở đơn cách ghi sổ mới; hai mã QR của đơn đối tác có hai tên khác nhau.
- **Mất:** Đối tác được hưởng mà đơn có dịch vụ vượt giá chỉ còn nhận «Đơn này chưa giảm giá được.», không còn gợi ý nhờ Kế toán xem mức. Tài khoản kiêm Bán hàng + Đối tác nhận câu của Đối tác. Kế toán thuần và các vai văn phòng khác thấy hai tên nút khác nhau cho cùng một phiếu. Một mục được thêm vào danh sách cho phép của bài `src/giao-dien-hoi-bang-quyen.test.ts` (trang đơn hỏi «Kế toán thuần» để chọn tên nút). «Con số trần giảm giá» vẫn hiện với Đối tác và bằng tổng hoa hồng tính vào trần.

## Tiêu chí nghiệm thu

1. Hướng dẫn viên đang phụ trách một đơn cách ghi sổ mới đã xác nhận: không route đọc nào trả giá bán, giá đại lý, số đối tác nợ; vẫn đọc được số cần thu, vẫn ghi thu được (`src/hdv-khong-nhan-gia.test.ts`).
2. Bán hàng thường gọi `GET /api/ledger/unpaid-summary` chỉ nhận đơn mình lập, kèm `cuaToi`; Kế toán, Quản trị nhận số gộp (`src/don-dai-ly-theo-no-route.test.ts`).
3. Đối tác giảm giá vượt trần: 400, cùng mã lỗi, cùng số trần, câu không có chữ «hoa hồng»; Bán hàng nhận câu cũ.
4. Trang đơn: Đối tác, Bán hàng, Quản trị thấy «Quét QR thanh toán» khi còn nợ, «Xem phiếu công nợ» khi hết nợ; Kế toán thuần thấy «Phiếu công nợ».
5. Form có mã QR: một dòng «Số cần chuyển», mục «Xem chi tiết công nợ» đóng sẵn; khoản chờ Kế toán và câu «chuyển đúng số này» nằm ngoài mục gập.
6. Mọi vai thấy nút «Biên lai khách lẻ»; hộp có nút «Đóng» ở chân.
7. `src/gon-giao-dien-theo-vai.test.ts` xanh; kịch bản Chrome `docs/evidence/2026-12-26-gon-giao-dien/kich-ban/` chạy trên màn thật.
