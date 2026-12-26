# ADR-0295 — Gọn giao diện theo vai: hướng dẫn viên không nhận giá bán, đối tác không thấy hoa hồng, nút «Quét QR thanh toán», «Biên lai khách lẻ»

- **Trạng thái:** **accepted 2026-12-27 trong phạm vi các mục có lời chủ** (chủ gõ: «duyệt đề xuất, đồng thời đổi nút…», «xác nhận sáu điểm, đổi chữ trên mẫu giấy thật luôn», và «duyệt» cho năm ca sổ vàng đổi nhãn); các mục **(người soạn)**, danh sách «Chữ chờ chủ duyệt» và dòng «Người bán» CHƯA được duyệt, chủ bác được từng điểm. Người kiểm độc lập lượt hai (`4ac1fd3c4`): đạt có điều kiện. Bản đầu của dòng này ghi «proposed» — soạn theo lời chủ dự án gõ trong khung trò chuyện ngày 26/12/2026 và 27/12/2026 (nguyên văn ở mục «Lời chủ dự án»). Các mục có lời chủ thì thi công theo lời đó; phần đánh dấu **(người soạn)** là AI tự chọn, chờ chủ xem. Văn bản này chờ chủ duyệt.
- **Loại:** hiển thị; hợp đồng API bớt trường với một vai (hướng dẫn viên), thêm ba cờ tuỳ chọn (`chiCanThu`, `cuaToi`, `phieuGiuTen`). **Cửa:** hai chiều; không migration, không đổi `permissions.ts`, không đổi công thức tiền.
- **Số:** 0295 (27/12/2026: số lớn nhất ở `origin/main` và mọi nhánh trên máy là 0294).
- **Quan hệ với quyết định cũ:**
  - **Thay** ADR-0294 Đ3 (nút của văn phòng tên «Phiếu công nợ») cho Bán hàng, Quản lý bán hàng, Quản trị, Quản trị hệ thống; **giữ** ADR-0294 Đ3 cho tài khoản chỉ giữ quyền Kế toán (Đ-D1).
  - **Siết thêm** ADR-0284 Đ6 mục 2 (màn của hướng dẫn viên chỉ hiện số cần thu): nay máy chủ cũng thôi gửi (Đ-C2).
  - **Sửa tên** của ADR-0243 Đ3 (khối «Hoa hồng của bạn (dự kiến)») và bỏ hai dòng của khối (Đ-E1). **Sửa tên nút** của ADR-0182 Đ2 mục 1 («Tạo biên nhận cho khách») và tên «Xem ảnh gửi khách» (Đ-F1); mẫu ảnh của ADR-0182, ADR-0254 Đ3, ADR-0284 Đ5 giữ nguyên.
  - **Sửa chữ** của ADR-0284 Đ11 trên giấy gửi khách của đơn theo cách ghi sổ mới («Tổng giá công bố», «Đã trả cho nơi bán», câu chân giấy) theo lời chủ 27/12/2026 (Đ-F4); phần còn lại của ADR-0284 giữ nguyên.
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

**Đ-A — Trang đơn.** Đơn đã đóng ẩn việc chờ hết nghĩa. Ẩn dòng 0 ₫ và dòng trống; KHÔNG ẩn tổng, đã thu, còn lại, công nợ. Đơn nháp: một cảnh báo, một nút «Sửa». Câu khoá rút gọn. «Lịch sử» đóng sẵn. «⋯» cùng hàng nút ở khổ 390. Người không được xem tiền thì bỏ dòng thay vì «Chưa tải được»; lỗi tải thật vẫn báo. **Ghi rõ về dòng tiền khách đã trả:** khi đơn CHƯA chốt (chưa bấm «Đối tác đã trả đủ» / chưa «Đã giao») mà số là 0 thì dòng «Khách hàng đã trả trước 0 ₫» BỊ ẨN — đây là một dòng «đã thu» bị ẩn, ngoại lệ có chủ ý của câu «KHÔNG ẩn đã thu» ở trên; từ lúc chốt, dòng mang tên «Đã thu» và luôn hiện, kể cả 0 ₫ (`hienDaTra` ở `web/order.ts`).

**Đ-B — Màn khác.** Màn Tổ chức không nói «không còn nợ». Thẻ đơn của Đối tác dùng nhãn ngôi thứ hai. Trang Hoa hồng ẩn cảnh báo và ô khoá với người không ghi được (trừ phần ADR-0209 Đ2 buộc). Giấy tờ của tài xế kể một lần. «Dữ liệu đã xoá» chỉ hiện loại có dữ liệu. Thực tập: màn Tạo đơn không còn ô «Giảm giá» luôn khoá và câu «Tài khoản Thực tập không được giảm giá.» (làm ở lượt sửa 27/12 sau kiểm độc lập; trước đó ADR ghi mà màn chưa làm); máy chủ chặn như cũ; đơn cũ đã lưu giảm giá lớn hơn 0 thì ô còn hiện để đưa về 0; tài khoản kiêm Đối tác + Thực tập giữ ô khoá của Đối tác. Hướng dẫn viên: gộp hai câu cùng ý.

### Nhóm C — bớt thông tin theo vai (chủ: «duyệt đề xuất»)

**Đ-C1 — Hướng dẫn viên không thấy «Phần đối tác» và số đối tác nợ** ở trang đơn, thẻ đơn, cột «Còn thu»; vẫn thấy số cần thu của khách. Thực tập không thấy khối «Phần đối tác» (chỉ ẩn trên màn). (người soạn) Điều kiện dựng khối: người xem có ô `order.terms.view` cho MỌI đơn. Ở đơn cách ghi cũ, câu «Đang giữ đơn» hiện cho hướng dẫn viên bỏ con số nợ, giữ lời. **Phạm vi thật sau lượt sửa 27/12 (người kiểm độc lập bắt ba chỗ còn lộ):** (1) trang đơn — dòng «Hạn trả … · còn nợ …» của đơn Trả sau không dựng cho người chỉ xem đơn được giao, ở mọi đơn; (2) thẻ đơn và cột «Còn thu» của danh sách Đơn hàng — màn của họ xin số bán lẻ (`banLe`) nên không nhận, không vẽ «Đối tác nợ Tour Đảo»; đơn cách cũ hiện «Còn thu» = số khách còn phải trả, đơn cách mới hiện số cần thu; (3) «ẩn trên màn» ở đơn cách cũ KHÔNG có nghĩa máy chủ thôi gửi: đơn cách cũ, khi không xin `banLe`, máy chủ vẫn gửi số đối tác nợ như bản 3.128 (Đ-C2 chỉ cắt ở đơn cách mới).

**Đ-C2 — Đơn theo cách ghi sổ mới, đã rời nháp: máy chủ thôi gửi giá bán và số đối tác nợ cho người chỉ xem đơn được giao** (hướng dẫn viên). Một vị từ `chiThaySoCanThu`, một chỗ cắt (`src/shared/an-gia-hdv.ts`). Áp ở: `GET /api/orders` (bỏ `total`), `GET /api/orders/:id` (số tiền về 0, dòng tiền dịch vụ rỗng, kèm cờ `chiCanThu`; lịch sử bỏ mẩu chữ có số tiền; lịch sử số khách bỏ tạm tính; không cảnh báo giảm giá, khuyến mãi; đơn Trả sau không kèm khối `traSau` — số nợ và trạng thái hạn — sửa 27/12 sau kiểm độc lập), `GET /api/orders/:id/payments` (giữ cờ, nút, người thu, tiền mặt chính họ đang giữ; bỏ số theo giá bán, khoản thu của người khác, số đối tác nợ), `GET /api/dispatch/mine` (bỏ `total`), `POST /api/ledger/balances` (không số nào của đơn đó), biên nhận (403), mã QR giá bán (không có mã), `GET …/thuong-mai` (404), câu từ chối của các lệnh ghi (bỏ con số, giữ mã lỗi và lời), câu «chưa thu đủ» của vé. KHÔNG đổi: số cần thu (`…/tien-khach`, `POST /api/orders/can-thu`), ghi thu, tiền mặt chờ. Tài khoản kiêm vai xem được mọi đơn: theo vai đó. Đơn cách cũ, đơn khách lẻ, nháp: dữ liệu gửi giữ nguyên. Bài quét: `src/hdv-khong-nhan-gia.test.ts` — ba ca (Trả lúc check-in, Trả sau, có phí đưa đón), mọi route GET và các lệnh ghi hướng dẫn viên gọi được.

**Đ-C4 — Đối tác.** Câu «Đang giữ đơn… Ai xử lý» chỉ hiện khi chính họ phải xử lý. (người soạn) «Chính họ» = lý do ghi «Đối tác», hoặc ghi «Người lập đơn» mà họ là người lập. Trang Tôi: dòng «Đang nợ» của «Trả sau của tôi», khi đứng cạnh mục «Công nợ với Tour Đảo», ghi rõ là phần trả sau đã nằm trong tổng phải trả. (người soạn) Câu: «Đang nợ trả sau … — đã nằm trong số «Bạn còn phải trả Tour Đảo» ở mục «Công nợ với Tour Đảo».»

**Đ-C5 — Trang chủ của Bán hàng: «Còn thiếu tiền» chỉ tính đơn mình lập hoặc đang phụ trách** (Bán hàng phụ trách — ADR-0142, hoặc người phụ trách — ADR-0030; sửa 27/12 sau kiểm độc lập: bản đầu chỉ tính đơn mình lập nên mất số của đơn đang phụ trách). Quản lý bán hàng, Kế toán, Quản trị, Quản trị hệ thống giữ số toàn công ty. Máy chủ lọc và gửi cờ `cuaToi`; màn đổi nhãn phạm vi thành «Của tôi». (người soạn) Tài khoản lai Bán hàng + Đối tác (dữ liệu cũ) giữ số gộp: lọc về đơn mình lập sẽ tách riêng số nợ của một đại lý khác.

**Đ-C6 — Tài xế không nhận câu nội bộ về giá thuê xe.** Máy chủ gửi «Chưa đủ điều kiện cho xe chạy» (chữ đã có ở màn Điều phối), ai xử lý: văn phòng. Văn phòng bấm thay vẫn thấy câu đủ.

**Đ-C7 — Khối «Phần mềm kế toán: Chưa nhập»** chỉ hiện với người đánh dấu được khi đơn chưa đánh dấu; đã đánh dấu thì ai xem được vẫn thấy (ADR-0060).

**Đ-C8 — Đơn nháp:** nút ảnh gửi khách là nút viền; nút chính của màn là «Xác nhận đơn» / «Gửi đơn».

### Nhóm D — nút và form QR (chủ 26/12, 27/12)

**Đ-D1 — Tên nút mở phiếu.** Đơn còn nợ (phiếu có mã QR): «Quét QR thanh toán». Hết nợ hoặc Tour Đảo nợ lại: «Xem phiếu công nợ». Áp cho tài khoản Đối tác, Bán hàng làm thay, Quản lý bán hàng, Quản trị, Quản trị hệ thống. **Tài khoản chỉ giữ quyền Kế toán giữ tên «Phiếu công nợ»** như bản 3.127: chủ nói màn Kế toán không cần «Quét QR thanh toán», nhưng Kế toán xác nhận, từ chối khoản nộp ở TRONG phiếu nên lối mở phải còn; bỏ hẳn nút khỏi màn Kế toán đi cùng đợt bố cục sau. **Ai giữ tên cũ do máy chủ nói:** cờ `phieuGiuTen` gửi kèm cờ `xemPhieu` của đơn cho tài khoản chỉ giữ quyền Kế toán; trang đơn đọc cờ, KHÔNG hỏi vai (bản đầu của đợt này cho trang hỏi «Kế toán thuần» và thêm một mục cho phép vào `src/giao-dien-hoi-bang-quyen.test.ts` — là nới hàng rào, đã gỡ ở lượt sửa 27/12). Nút QR giá bán cho khách ở đơn của đối tác tên «QR khách trả» (chủ đã được báo tên này, không phản đối) để hai nút không lẫn; đơn khách lẻ giữ «QR thanh toán».

**Đ-D2 — Form khi có mã QR.** Tên hộp «Quét QR thanh toán». «Số cần chuyển» một lần, chữ lớn; mã QR; ngân hàng và số tài khoản, chủ tài khoản, nội dung; hạn trả nếu có. Bảng dịch vụ, Tổng công nợ, Đã thu, đã trả lại nằm trong mục gập «Xem chi tiết công nợ», đóng sẵn. Luôn thấy ngay, không vào mục gập: khoản đang chờ Kế toán (kèm giờ gửi), câu «chuyển đúng số này» (ADR-0287), ghi chú QR, lý do không có QR, phần xác nhận / từ chối của Kế toán, ô số tiền khi văn phòng ghi thay. «Lưu ảnh» vẫn là nút chính; ảnh lưu ra giữ đủ dòng để chuyển khoản. Số lớn luôn là số của mã đang hiện. Không có mã (hết nợ): tên hộp «Phiếu công nợ với Tour Đảo», chi tiết mở sẵn. (người soạn) Với Kế toán thuần tên hộp giữ «Phiếu công nợ với Tour Đảo» cho khớp tên nút; bố cục như mọi người.

### Nhóm E — tài khoản Đối tác không thấy hoa hồng ngoài trang chi tiết đơn (chủ 26/12)

**Đ-E1.** Màn Tạo / Sửa đơn: khối tính thử đổi tên «Bạn trả Công ty (dự kiến)», chỉ còn số họ trả Tour Đảo (cùng số máy chủ tính); có phí đưa đón thì thêm «Tổng giá đại lý» và «Phí đưa đón». Câu dưới ô «Giảm giá» và câu từ chối khi vượt trần gửi cho Đối tác không nói hoa hồng; con số trần, mã lỗi, mã trạng thái không đổi; vai văn phòng giữ câu cũ. Trang đơn: câu cảnh báo «Giảm giá đang lớn hơn hoa hồng X — đại lý chịu phần này.» với tài khoản Đối tác thay bằng câu trần đã có («Giảm tối đa … cho đơn này.» / «Đơn này chưa giảm giá được.»; trần = giảm giá hiệu lực trừ phần vượt) — sửa 27/12 sau kiểm độc lập. Hướng dẫn của Đối tác: bài «Xem hoa hồng của bạn» thành «Xem số bạn trả Tour Đảo». (người soạn) Toàn bộ chữ mới ở mục này — liệt kê ở «Chữ chờ chủ duyệt». **Máy chủ:** các trường hoa hồng còn gửi cho Đối tác được LIỆT KÊ ở sổ thi công, CHƯA cắt.

**Đ-E5.** Danh sách Đơn hàng của Đối tác: số trên thẻ là số còn phải trả Tour Đảo (đã có từ ADR-0280); bỏ dòng «Tổng» (giá bán) ở MỌI đơn của tài khoản Đối tác, kể cả đơn nháp, đơn chờ, đơn huỷ (bản đầu chỉ bỏ ở thẻ có nút phiếu; làm đủ ở lượt sửa 27/12, không nới trần cỡ gói trang Đơn hàng: bù bằng cách gộp hai nhãn đang nằm hai lần trong gói).

### Nhóm F — «Biên lai khách lẻ» (chủ 27/12)

**Đ-F1.** Nút «Xem ảnh gửi khách» đổi tên «Biên lai khách lẻ» ở mọi vai, mọi màn, Hướng dẫn, bảng tham chiếu. «Tạo biên nhận cho khách» của tài khoản Đối tác là cùng một nút, cùng một hộp nên dùng chung tên này. Hộp mở ra có nút «Đóng» ở chân cho mọi vai, làm đúng như ✕ / Esc. Chữ «biên lai» của ảnh chuyển khoản («Xem biên lai», ảnh biên lai khoản nộp) không đổi. Chữ trên ảnh gửi khách không đổi. (người soạn, theo kết quả kiểm độc lập 27/12: một thứ một tên) Tên hộp cũng đổi từ «Ảnh gửi khách» thành «Biên lai khách lẻ», Hướng dẫn ba vai gọi hộp bằng tên mới; chủ chỉ nêu tên nút nên tên hộp chờ chủ xem. Chữ in trên ảnh / trên giấy không đổi.

**Đ-F2 — «Ảnh chuyển khoản».** Chủ duyệt 27/12/2026 (câu hỏi của người điều phối có vế «đổi «Xem biên lai» thành «Ảnh chuyển khoản»», chủ trả lời «ok duyệt khung và mockup 3 banr»): nút / liên kết mở ảnh chuyển khoản của khoản thu, khoản nộp đổi tên từ «Xem biên lai» thành «Ảnh chuyển khoản», để không lẫn với «Biên lai khách lẻ». Chỉ đổi TÊN NÚT mở ảnh (một hằng `NHAN_XEM_BIEN_LAI`) và câu máy chủ nhắc bấm nút đó; các câu, nhãn khác có chữ «biên lai» («Chưa có biên lai», «Biên lai đã được gỡ», ô chọn ảnh biên lai…) chưa đổi.

**Đ-F3 — Hướng dẫn viên không mở «Biên lai khách lẻ».** Chủ quyết 27/12/2026 (người điều phối phiên chuyển; một trong sáu điểm chủ trả lời «xác nhận sáu điểm»): «Hướng dẫn viên không mở «Biên lai khách lẻ», vì trên đó có giá bán». Người chỉ xem đơn được giao không có nút ở mọi đơn, mọi màn. Đơn theo cách ghi sổ mới: máy chủ từ chối route biên nhận bằng câu từ chối đang có (403, như Đ-C2). Đơn cách cũ: chỉ ẩn nút, dữ liệu máy chủ gửi giữ như bản 3.128. Tài khoản kiêm vai xem được mọi đơn: theo vai đó.

**Đ-F4 — Sửa ADR-0284 Đ11 ở chữ trên giấy gửi khách của đơn theo cách ghi sổ mới.** Chủ dự án 27/12/2026, trả lời câu hỏi «…có đổi chữ trên mẫu giấy gửi khách thật thành «Người bán», «Tạm tính», «Đối tác đã thu» như bạn vừa sửa trên mockup không?», nguyên văn: «xác nhận sáu điểm, đổi chữ trên mẫu giấy thật luôn» (người điều phối phiên chuyển). Ba chữ của ADR-0284 Đ11 được sửa như sau; mọi điều khác của ADR-0284 giữ nguyên:
- «Tổng giá công bố» → **«Tạm tính»** (mã vốn đã ghi «Tạm tính» khi giá khác giá công bố: nay một tên). ĐÃ LÀM.
- «Đã trả cho nơi bán» → **«Đối tác đã thu»**, ở biên nhận lẫn thông báo huỷ. ĐÃ LÀM.
- (người soạn, chờ chủ xem) câu chân giấy «Số tiền đã trả cho nơi bán do nơi bán ghi nhận.» → «Số tiền đối tác đã thu do đối tác ghi nhận.». ĐÃ LÀM.
- Dòng **«Người bán: <tên đối tác bên đặt>»**: CHƯA LÀM, dừng chờ chủ quyết, vì hai lẽ. (1) Lộ tên cho người hôm nay không thấy: tài khoản Thực tập (không có ô xem hồ sơ, không giữ quyền Đối tác) mở được biên nhận của đơn mình lập nhưng theo ADR-0250 Đ6 không nhận tên bên đặt ở trang đơn, lịch sử, phản hồi lưu đơn — thêm tên vào giấy là mở tên đó cho họ. (2) Trùng tên: «Người bán» đang nằm ở cột «chữ đã loại» của khái niệm «Nhà cung cấp» trong bảng tham chiếu, và trong mã «người bán» là bên bán TỪNG DỊCH VỤ (Tour Đảo hoặc nhà cung cấp; ADR-0078) — giấy có hai người bán trở lên đã in «Phần 1 · <người bán>». Dùng «Người bán» cho đối tác bên đặt là một tên hai nghĩa (Hiến chương 5.27). Phương án để chủ chọn: (a) in dòng đó nhưng không gửi tên cho người không được xem bên đặt (giấy do Thực tập mở thiếu dòng); (b) in cho mọi người mở được giấy, chấp nhận Thực tập thấy tên bên đặt của đơn mình lập (sửa ADR-0250 Đ6); (c) dùng tên khác «Người bán», ví dụ «Đối tác», kèm (a) hoặc (b); (d) không in.
- KHÔNG đổi: «Phải thu», «Trả tiền mặt cho hướng dẫn viên lúc check-in», «Đã trả cho Tour Đảo», mọi con số. Đơn cách cũ và đơn khách lẻ: giấy không đổi (đơn đối tác cách cũ giữ «Tổng giá công bố»).
- Sổ vàng `golden/so-luong-a-vi-du.json`: năm ca SV-VD-B1…B5 (đều đã được chủ xác nhận 26/12) có chép nhãn dòng của giấy ⇒ đổi đúng hai nhãn trên trong khoá `giay` (10 dòng), không đổi con số, thứ tự dòng hay trạng thái xác nhận; ghi lời chủ ở khoá `_sua_chu_giay_2026_12_27` của tệp. Chờ chủ xem lại vì đây là ca đã xác nhận.

### Sửa bề mặt theo người chấm giao diện (27/12/2026; không đổi quyết định nào ở trên)

- **CHƯA LÀM, để bản sau — tên nút mở phiếu theo việc phiếu có mã QR (bổ sung Đ-D1).** Hiện tên chọn theo số nợ; đơn còn nợ mà khoản nộp đang chờ đã đủ thì phiếu không có mã nhưng nút vẫn tên «Quét QR thanh toán». Đã thử gửi cờ `noDoiTac.coQr` ở `GET /api/orders/:id/payments` rồi hoàn nguyên: thêm trường làm đổi dữ liệu gửi của đơn cách cũ (15 bài «đơn dấu 0 không đổi» đỏ). Cần chủ quyết cách đưa cờ.
- **CHƯA LÀM, để bản sau:** vùng chạm của liên kết gọi số điện thoại khách; «⋯» đứng một mình ở khổ hẹp canh phải (hai luật CSS mới vượt trần số luật bố cục riêng, trần chỉ được hạ); câu «Đánh dấu được khi đơn đã xác nhận.» ở đơn đã huỷ.
- **Đơn đã huỷ (bổ sung Đ-A, Đ-C8):** không còn câu quyền «… mới được sửa, xác nhận hoặc huỷ đơn này»; nút «Biên lai khách lẻ» là nút viền; «Chưa xếp xe» không hiện ở đơn huỷ và đơn Hoàn thành.
- **Thẻ đơn của tài khoản Đối tác (bổ sung Đ-E5):** dòng phụ 0 ₫ («Đã trả 0 ₫», «Tour Đảo đã thu hộ tiền mặt 0 ₫») không hiện.
- **Câu trên mã QR (sửa chữ của ADR-0287, chờ chủ xem):** «Chuyển đúng số này (cũng là số trên mã QR), không chuyển theo «Công nợ còn lại».» bỏ vế sau, vì dòng «Công nợ còn lại» nay nằm trong mục gập đóng sẵn (Đ-D2).
- Dấu + / − của nút gập («Lịch sử»…) không còn bị trình đọc màn hình đọc thành tên nút.

## Chữ chờ chủ duyệt (người soạn đặt, chưa có trong bảng tham chiếu trước đợt này)

«QR khách trả» (đã báo chủ) · «Xem chi tiết công nợ» · «Bạn trả Công ty (dự kiến)» · «Tổng giá đại lý» · «Giảm tối đa X ₫ cho đơn này.» · «Đơn này chưa giảm giá được.» · «Đơn này không giảm giá được.» · «Giảm giá được tới một mức tối đa của đơn; Nền tảng báo số cụ thể nếu vượt khi lưu.» · «Tài khoản đối tác không giảm giá được trên đơn này. Muốn giảm cho khách, nhờ văn phòng.» (câu cũ bỏ vế giữa) · «Đang nợ trả sau … — đã nằm trong số … ở mục …» · bài Hướng dẫn «Xem số bạn trả Tour Đảo», nhóm «Tiền với Tour Đảo» · «chưa có giá đại lý, tính theo giá bán lẻ» · tên hộp «Biên lai khách lẻ» (chủ mới nêu tên nút) · câu «Giảm tối đa X ₫ cho đơn này.» / «Đơn này chưa giảm giá được.» nay dùng thêm ở cảnh báo giảm giá vượt của trang đơn với tài khoản Đối tác (cùng câu, không đặt chữ mới) · câu chân giấy «Số tiền đối tác đã thu do đối tác ghi nhận.» (Đ-F4; chủ đã chọn «Tạm tính», «Đối tác đã thu», câu chân là người soạn đổi cho khớp) · «Chuyển đúng số này (cũng là số trên mã QR).» (câu của ADR-0287 bỏ vế «không chuyển theo «Công nợ còn lại»», theo người chấm giao diện 27/12).

## Hai điều còn chờ chủ quyết (ghi 27/12/2026, sau kiểm độc lập)

**(a) Câu của Đối tác nay khác sổ vàng `golden/`.** AI không tự sửa sổ vàng (chỉ chủ / Kế toán). Sổ vàng vẫn ghi MỘT câu cho mọi người nhập; bài kiểm hiện coi câu đó là câu của vai văn phòng và suy câu của Đối tác từ cùng số trần (`cauTranDoiTac`). Chủ / Kế toán quyết có thêm câu của Đối tác vào sổ vàng hay không.

| Ca | Câu trong sổ vàng (nay chỉ còn đúng với văn phòng) | Câu tài khoản Đối tác nhận từ 3.129 |
|---|---|---|
| C-5 (`golden/so-cong-no-luot-2.json`; mô tả ghi «ai nhập cũng vậy») | «Giảm tối đa 790.000 ₫ (bằng hoa hồng của đơn)» | «Giảm tối đa 790.000 ₫ cho đơn này.» |
| SV-TG-01 (`golden/tran-giam-gia-dong-vuot.json`) | «Giảm tối đa 200.000 ₫ (bằng hoa hồng của đơn).» | «Giảm tối đa 200.000 ₫ cho đơn này.» |
| SV-TG-02 | «Chưa giảm giá được: mức hoa hồng của dịch vụ trong đơn đang vượt giá bán — nhờ Kế toán xem lại.» | «Đơn này chưa giảm giá được.» |
| SV-TG-03 | «Giảm tối đa 300.000 ₫ (không tính dịch vụ có mức hoa hồng vượt giá bán — nhờ Kế toán xem lại).» | «Giảm tối đa 300.000 ₫ cho đơn này.» |

**(b) Chữ «hoa hồng» còn tới tài khoản Đối tác ở ngoài phạm vi đợt này** (lời chủ 26/12: «ở giao diện của vai đối tác, không hiện phần hoa hồng»). CHƯA làm, chờ chủ quyết làm tới đâu:
- Trang Hướng dẫn `/help`: mục «Có gì mới» in toàn bộ nhật ký thay đổi, không lọc theo vai, nhiều dòng cũ có chữ hoa hồng.
- Trợ lý: kho câu trả lời không lọc theo vai; bài «Vai trò Đối tác làm được gì» có chữ hoa hồng.
- Trang đăng ký công khai `/dang-ky` (trang giới thiệu cho đối tác tương lai): nói về hoa hồng — là lời chào mời, cần chủ quyết giữ hay đổi.
- Trường máy chủ còn gửi cho tài khoản Đối tác (màn không hiện nhưng đọc được qua mạng): `POST /api/orders/tinh-thu` và `GET /api/orders/:id/thuong-mai` (`doiTac.dong[].hoaHong`, `doiTac.tong.hoaHong`, kèm `thanhTien` và `giaDaiLy` mà hiệu chính là hoa hồng); `GET /api/orders/:id` (`canhBaoGiamGia.vuot`); `GET /api/orders/:id/payments` (một câu lý do giữ đơn có chữ hoa hồng). Con số trần «Giảm tối đa X ₫» bằng đúng tổng hoa hồng tính vào trần. Cắt các trường này cần máy chủ trả sẵn số trần cho form Sửa đơn — việc riêng, chạm hợp đồng API.
- Hiếm gặp: câu 409 khi bên đặt không hưởng (`src/modules/orders/service.ts`), hai câu chỉ tài khoản kiêm vai nhận (`price-guards.ts`, `billing/service.ts`). Danh sách dòng: sổ thi công mục «Rà hoa hồng còn tới tài khoản Đối tác».

## Không làm ở quyết định này

Đổi thứ tự hay bố cục khối của trang chi tiết đơn; bỏ giá bán, tiền khách khỏi trang chi tiết đơn của Đối tác; chuyển chỗ sửa «khách đã trả» vào biên nhận; trang Tôi của Quản trị; Lối tắt; Cấp độ đại lý; bỏ nút phiếu khỏi màn Kế toán; cắt trường hoa hồng máy chủ gửi cho Đối tác; đổi quyền, công thức tiền, migration.

## Đối chiếu

- **Oracle:** quyền là ai × thao tác × phạm vi dữ liệu, máy chủ quyết (Oracle 4; HC K4, 5.8) — Đ-C2 đưa việc «hướng dẫn viên chỉ biết số cần thu» từ màn về máy chủ, một vị từ, một chỗ cắt (Oracle 1). Màn hình chỉ là cửa: tên nút theo trạng thái nợ do máy chủ tính (ADR-0289 Đ7).
- **MWG:** mỗi vai chỉ thấy thứ dùng được cho việc của mình (T5); từng bước nhỏ (T4) — bố cục để đợt sau, khi chủ đã xem bản vẽ.
- **Chọn:** ẩn ở màn cho mọi mục; riêng số tiền của hướng dẫn viên thì chặn tại máy chủ vì đó là dữ liệu tiền của bên khác. Hoa hồng với Đối tác đợt này chỉ ẩn ở màn và liệt kê trường máy chủ còn gửi, vì form Sửa đơn còn dùng số đó để tính câu trần — cắt cần máy chủ trả sẵn số trần, là việc riêng. Đúng quy mô: không thêm bảng, không thêm quyền. Kernel 18: không đổi dòng nào.

## Được và mất

- **Được:** mỗi vai bớt chữ và số không phải của mình; hướng dẫn viên không còn đọc được giá bán và nợ đối tác qua mạng ở đơn cách ghi sổ mới; hai mã QR của đơn đối tác có hai tên khác nhau.
- **Mất:** Đối tác được hưởng mà đơn có dịch vụ vượt giá chỉ còn nhận «Đơn này chưa giảm giá được.», không còn gợi ý nhờ Kế toán xem mức. Tài khoản kiêm Bán hàng + Đối tác nhận câu của Đối tác. Kế toán thuần và các vai văn phòng khác thấy hai tên nút khác nhau cho cùng một phiếu. Hợp đồng API thêm một cờ tuỳ chọn `phieuGiuTen` (tên nút, không phải quyền). Bán hàng thường không còn thấy tổng «Còn thiếu tiền» của cả công ty. «Con số trần giảm giá» vẫn hiện với Đối tác và bằng tổng hoa hồng tính vào trần.

## Tiêu chí nghiệm thu

1. Hướng dẫn viên đang phụ trách một đơn cách ghi sổ mới đã xác nhận: không route đọc nào trả giá bán, giá đại lý, số đối tác nợ; vẫn đọc được số cần thu, vẫn ghi thu được (`src/hdv-khong-nhan-gia.test.ts`).
2. Bán hàng thường gọi `GET /api/ledger/unpaid-summary` chỉ nhận đơn mình lập hoặc đang phụ trách, kèm `cuaToi`; Kế toán, Quản trị nhận số gộp (`src/don-dai-ly-theo-no-route.test.ts`).
3. Đối tác giảm giá vượt trần: 400, cùng mã lỗi, cùng số trần, câu không có chữ «hoa hồng»; Bán hàng nhận câu cũ.
4. Trang đơn: Đối tác, Bán hàng, Quản trị thấy «Quét QR thanh toán» khi còn nợ, «Xem phiếu công nợ» khi hết nợ; Kế toán thuần thấy «Phiếu công nợ» (theo cờ `phieuGiuTen` của máy chủ; `src/ben-dat-xem-don-route.test.ts`).
5. Form có mã QR: một dòng «Số cần chuyển», mục «Xem chi tiết công nợ» đóng sẵn; khoản chờ Kế toán và câu «chuyển đúng số này» nằm ngoài mục gập.
6. Mọi vai, trừ Hướng dẫn viên (lời chủ 27/12/2026), thấy nút «Biên lai khách lẻ»; hộp có nút «Đóng» ở chân.
7. `src/gon-giao-dien-theo-vai.test.ts` xanh; kịch bản Chrome `docs/evidence/2026-12-26-gon-giao-dien/kich-ban/` chạy trên màn thật.
