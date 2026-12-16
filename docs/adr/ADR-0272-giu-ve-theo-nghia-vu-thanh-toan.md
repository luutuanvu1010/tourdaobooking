# ADR-0272 — Máy chỉ giữ vé cho đơn khi nghĩa vụ thanh toán đã đạt; tiền bên đặt đang cầm không tính là đã thu ở mọi đơn

- **Trạng thái:** **proposed** 2026-12-16 — AI soạn, không tự duyệt (Hiến pháp N3). Chủ dự án chọn hướng trong khung trò chuyện của phiên soạn, nguyên văn: *«1a, 2a, 3a, viết đặc tả và quyết định mới»*. Lời chọn hướng chưa phải lời duyệt ADR này.
- **Đặc tả:** `docs/superpowers/specs/2026-12-16-giu-ve-theo-nghia-vu-thanh-toan.md` (chờ duyệt cùng lượt).
- **Loại:** việc lớn (tiền: đổi lúc máy giữ vé và cách tính «đã thu» cho vé). Không migration, không ô quyền mới, không bảng mới. Người kiểm độc lập sau khi thi công. **Cửa:** hai chiều, gỡ mã là về như cũ.
- **Số quyết định chạm tiền, dữ liệu trong lượt duyệt:** 3 (Đ1, Đ2, Đ3).
- **Sửa:** ADR-0153 Đ1 mục 3 (giữ vé ngay sau lô xác nhận, không điều kiện tiền); ADR-0170 Đ2 (phần «tiền chưa về công ty» chỉ áp cho đơn do tài khoản giữ quyền Đối tác lập: nay áp cho mọi đơn, riêng tiền bên đặt và quầy nhà cung cấp cầm); ADR-0175 Đ2 mục 3 (câu «Lúc xác nhận chỉ là cấp vé»).
- **Giữ:** ADR-0168 và ADR-0172 (Trả sau mở vé trước tiền, ân hạn); ADR-0171 và ADR-0175 Đ2 (cổng mở vé theo từng vé); ADR-0182 Đ2 mục 12 (đơn có phiếu mở vé theo giá đại lý); ADR-0174 (chỉ dịch vụ «Có vé» mới giữ vé); ADR-0224 (đối tác có Trả sau không chọn Thanh toán ngay); ADR-0230, ADR-0237 («Trả lúc check-in»).
- **Kernel 18:** dòng 9 (Luồng, giữ, duyệt). Không đổi sổ tiền (dòng 13), chỉ đổi cách đọc sổ cho vé. Thi công làm tờ khai sai thì sửa cùng lần lưu.

## Bối cảnh (đọc mã, dò trên bản thử, đọc bản chạy thật 16/12/2026)
- Máy giữ vé cho đơn ở năm đường: sau xác nhận (ba route xác nhận), cấp bù khi lô vé vào kho, cấp thay khi huỷ vé hoặc huỷ lô, nút «Cấp vé», giữ thêm khi sửa tăng số khách. Cả năm đi qua hai hàm do gốc lắp ráp tiêm (`capVeSauXacNhan` và hàm cân bằng vé theo số khách ở `src/index.ts`). Không đường nào xét tiền.
- Đơn do tài khoản Đối tác lập tự xác nhận ngay khi gửi, nên đơn Thanh toán ngay chưa trả đồng nào giữ vé ngay. Dò 12 ca trên bản thử: mọi đơn Thanh toán ngay chưa thu đều giữ đủ vé.
- Ảnh và mã vé **không lộ**: ở đơn Thanh toán ngay chưa thu đang giữ 2 vé, người lập, Quản trị, Toàn quyền, Kế toán đều bị từ chối (403) ở xem ảnh, gửi vé, tạo đường dẫn cho khách; phản hồi danh sách không chứa mã vé; không vé nào mang dấu «đã lộ».
- Chỗ lệch: `tienDonVe` chỉ trừ tiền chưa về công ty khi người lập giữ quyền Đối tác. Đơn nhân viên lập giùm đối tác, ghi «bên đặt nhận» đủ tiền, mở được vé (200); cùng tình trạng tiền mà đối tác tự lập thì khoá.
- Chủ ý đang có, ADR này không đổi: nhân viên Tour Đảo ghi «Tôi thu» là tính đã thu; đơn Trả sau trong hạn mức mở vé trước tiền; đối tác đang có hạn mức không chọn được Thanh toán ngay.
- Bản chạy thật: nhật ký chưa có dòng giữ vé, xem ảnh vé hay giao vé nào; có 45 dòng «Báo thiếu vé». Chưa có vé nào đã giữ hay đã mở phải chuyển tiếp.

## Quyết định

**Đ1 — Máy chỉ giữ vé khi vé đó mở được theo tiền.**
1. Máy chỉ giữ vé cho một dịch vụ của đơn khi vé của dịch vụ đó qua được cổng mở vé hiện hành (`veMoDuoc`: nguồn vé, trạng thái đơn, diện đối tác, cổng tiền `moVeDuoc`), xét như vé chưa mở. **Một luật cho cả giữ và mở**, không viết luật tiền thứ hai. Theo loại đơn: Thanh toán ngay giữ khi tiền về công ty đủ; Trả sau (theo hạn mức, theo dịch vụ) giữ ngay lúc xác nhận như hôm nay; Trả sau đã hết ân hạn còn nợ thì không giữ thêm vé.
2. Áp cho **mọi** đường giữ vé nêu ở Bối cảnh. Cổng đặt một chỗ, tại gốc lắp ráp, nơi cả hai hàm giữ vé đi qua. Phần trả vé thừa khi giảm số khách không đổi. Không đọc được tiền của đơn thì không giữ.
3. **Tự giữ khi tiền đủ.** Sau lô ghi của mọi lệnh làm đổi tiền của một đơn (lệnh ghi của `billing` gắn với đơn: ghi khoản thu, khoản nộp theo phiếu, Kế toán xác nhận, đối tác nộp tiền về công ty, sửa khoản thu; và lệnh sửa đơn làm đổi tổng phải thu), máy gọi lại đúng hàm giữ vé như sau xác nhận: lô riêng, lỗi bị nuốt, chạy lại không giữ thừa. Lần nộp tiền cho nhiều đơn thì gọi cho từng đơn. Danh sách route chốt ở kế hoạch thi công; một bài quét canh route ghi tiền quên gọi. Nút «Cấp vé» là lưới an toàn khi lần gọi tự động lỗi.
4. Đơn chưa qua cổng thì **không tính là thiếu vé**: không ghi nhật ký «Báo thiếu vé», không vào danh sách đơn chờ cấp bù, khối vé không hiện nhãn «Thiếu vé» và nút «Cấp vé», chỉ hiện số (ví dụ «0/2 vé») kèm câu «Máy giữ vé cho đơn khi đơn thu đủ tiền.». Gọi thẳng `POST /api/ve/cap` cho đơn chưa qua cổng thì bị từ chối bằng câu khoá vé đang có. Cờ do máy chủ tính, trang chỉ theo cờ.
5. Tiền tụt lại sau khi đã giữ (Kế toán sửa hoặc đảo khoản thu, đơn tăng tiền): **không tự nhả**. Vé đã giữ ở lại; xem và gửi vẫn theo cổng tiền. Huỷ đơn, rút xác nhận, giảm số khách trả vé về kho như hôm nay.
6. Tiền đủ mà kho hết vé: đơn «Thiếu vé», báo thiếu và cấp bù như hôm nay.

**Đ2 — Ở mọi đơn, tiền bên đặt hoặc quầy nhà cung cấp đang cầm không tính là đã thu để giữ và mở vé.**
1. Đơn do nhân viên lập: khoản thu mà người đang cầm tiền là bên đặt hoặc quầy nhà cung cấp, kể cả lời khai «bên kia nhận» chưa được xác nhận, không tính vào «đã thu» của vé cho tới khi tiền được nộp về công ty. Cách tính dùng lại hàm đang chạy cho đơn đối tác (`soChuaVeCongTy`), không viết công thức thứ hai.
2. Tiền nhân viên Tour Đảo đang cầm («Tôi thu») và khoản «Công ty thu» do nhân viên ghi: tính như hôm nay.
3. Đơn do tài khoản Đối tác lập: không đổi.
4. Người xem nhận đúng câu đang có («Đang chờ đối tác nộp tiền về công ty nên chưa xem hoặc gửi được vé.»). «Đã thu» hiển thị ở các màn tiền không đổi; chỉ số dùng cho vé đổi.

**Đ3 — Đơn «Trả lúc check-in» giữ vé từ lúc xác nhận.**
1. Đơn đang mang dấu «Trả lúc check-in» được giữ vé ở mọi đường giữ vé mà không xét tiền, vì nghĩa vụ trả chưa tới hạn. Xem, gửi, tạo đường dẫn cho khách vẫn theo cổng tiền như hôm nay: thu đủ mới mở.
2. `orders` công bố dấu hiện hành của đơn cho gốc lắp ráp qua một hàm hẹp, không tự kiểm quyền, chỉ gọi từ hàm tiêm. Module vé không đọc bảng của `orders`.
3. Đơn bỏ dấu sau khi đã giữ vé: như Đ1 mục 5, không tự nhả.

## Đối chiếu
- **Theo Oracle:** mỗi số tiền một hàm, đổi trạng thái qua một lệnh có kiểm luật ở máy chủ (C2, C4, C5). ⇒ một cổng tiền cho cả giữ và mở; một hàm tính «tiền chưa về công ty» cho mọi đơn; cổng đặt ở hàm giữ vé, không ở nút.
- **Theo MWG:** màn hình chỉ là cửa, máy chặn tại nguồn (C1, C5); đi từng bước nhỏ, đúng quy mô (C11, C14). ⇒ trang chỉ theo cờ máy chủ; không thêm bảng, không tác vụ định kỳ nhả vé.
- **Kernel 18:** dòng 9. Tờ khai không phải sửa nếu thi công không thêm bảng.
- **Chọn:** dùng lại cổng mở vé và hàm tiền đang có. **Lệch C5 đã biết:** cổng giữ vé chỉ ở máy chủ, chưa có lớp cơ sở dữ liệu (như cổng mở vé hôm nay), vì «đã thu» là số tính từ sổ; dựa vào bài kiểm và bài quét ở dưới.

## Phương án bị loại
- **Giữ vé như cũ, chỉ đổi chữ «Cấp vé»:** chủ loại (chọn 1a).
- **Thu đủ mới giữ vé cho đơn «Trả lúc check-in»:** chủ loại (chọn 3a); khách phải chờ ở cổng nếu kho hết vé.
- **Giữ chỗ có thời hạn rồi tự nhả:** thêm tác vụ định kỳ và trạng thái mới; để sau nếu kho hay hết vé.
- **Tự nhả vé khi tiền tụt lại:** một khoản thu ghi nhầm làm khách đã trả tiền mất vé.
- **Không cho xác nhận đơn Thanh toán ngay chưa trả:** đổi vòng đời đơn, rộng hơn điều chủ yêu cầu.

## Bài kiểm (đỏ trước, xanh sau)
Đơn mẫu 2 người lớn × 500.000 đ = 1.000.000 đ, kho 3 vé.
1. Đối tác chưa có hạn mức lập đơn Thanh toán ngay, gửi ⇒ đơn xác nhận, giữ 0 vé, kho còn 3, không dòng «Báo thiếu vé»; `POST /api/ve/cap` bị từ chối; phản hồi khối vé không có cờ thiếu.
2. Tiền về công ty đủ 1.000.000 đ (Kế toán xác nhận) ⇒ giữ 2 vé, không ai bấm; xem ảnh được.
3. Thu 600.000 đ ⇒ 0 vé; thu nốt 400.000 đ ⇒ 2 vé.
4. Nhân viên lập giùm đối tác, ghi «bên đặt nhận» 1.000.000 đ ⇒ giữ 0 vé, xem ảnh 403 (hôm nay 200); đối tác nộp đủ ⇒ giữ 2, xem được. Nhân viên ghi «Tôi thu» 1.000.000 đ ⇒ giữ 2, xem được.
5. Đơn Trả sau trong hạn mức, chưa thu ⇒ giữ 2 vé lúc xác nhận, xem được.
6. Đơn «Trả lúc check-in», chưa thu ⇒ giữ 2 vé lúc xác nhận, xem ảnh 403; thu đủ ⇒ xem được.
7. Lô vé vào kho khi đơn A đủ tiền còn thiếu vé và đơn B chưa đủ tiền ⇒ chỉ A được cấp bù. Huỷ vé đang giữ của đơn đủ tiền ⇒ được cấp thay như hôm nay.
8. Sửa tăng số khách ở đơn chưa qua cổng ⇒ không giữ thêm; ở đơn đã qua cổng ⇒ giữ thêm như hôm nay.
9. Đã giữ 2 vé, Kế toán sửa khoản thu làm thiếu tiền ⇒ vẫn giữ 2 vé, xem ảnh 403.
10. Không đọc được tiền của đơn ⇒ không giữ vé.
11. Bài quét: route ghi tiền của đơn không gọi hàm giữ vé ⇒ đỏ. Thêm dòng vào `docs/SO-HANG-RAO.md` sau khi quan sát chặn thật.

## Hệ quả chủ cần biết
- Đơn Thanh toán ngay đã trả đủ có thể gặp lúc kho hết vé, vì không còn được giữ chỗ từ lúc xác nhận. Khi đó đơn báo «Thiếu vé» và văn phòng nhập thêm vé.
- Đơn chưa trả không còn hiện «Thiếu vé», nên văn phòng không còn nhìn thấy trước nhu cầu vé của các đơn chưa trả.
- Nhân viên lập giùm đối tác ghi «bên đặt nhận» sẽ không còn mở được vé; phải chờ đối tác nộp tiền về công ty.
- Nhân viên Tour Đảo ghi «Tôi thu» hoặc «Công ty thu» vẫn giữ và mở vé như hôm nay.
- Cần triển khai sau khi nhập bản chính; không có bước áp thay đổi dữ liệu.

## Hoàn tác
Gỡ cổng ở hai hàm giữ vé và phần Đ2, phát hành lại. Vé đã giữ, đã mở giữ nguyên; không dữ liệu nào phải sửa.

## Trang ghép (`CLAUDE.md` §9)
(1) Không bảng nào nhận loại dữ liệu mới; `vdt_allocation` vẫn chỉ chứa vé đang giữ cho dòng dịch vụ. (2) Không dòng nào của bản đồ quyền đổi; ô `ve.cap.send` giữ nguyên nghĩa. (3) Cổng: gốc lắp ráp (hai hàm giữ vé) canh việc giữ; `tienDonVe` của `billing` canh số «đã thu» cho vé; `GET /api/ve/don/:orderId` gửi cờ; `web/ve-don.ts` ẩn nhãn «Thiếu vé» và nút «Cấp vé» theo cờ — đây là chỗ giao diện đổi nghĩa. Đ1 dựa vào cổng tiền của Đ2: làm Đ1 mà chưa có Đ2 thì ca «bên đặt nhận» vẫn giữ được vé. Thứ tự: Đ2 → Đ1 và Đ3 → giao diện → người kiểm độc lập.

## Câu duyệt mẫu
«Duyệt ADR-0272 (Đ1, Đ2, Đ3).»
