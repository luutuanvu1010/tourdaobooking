# ADR-0272 — Máy chỉ giữ vé cho đơn khi nghĩa vụ thanh toán đã đạt; ở đơn nhân viên lập, tiền bên đặt đang cầm không tính là đã thu cho vé

- **Trạng thái:** **proposed** 2026-12-16 — AI soạn, không tự duyệt (Hiến pháp N3). Chủ dự án chọn hướng trong khung trò chuyện của phiên soạn, nguyên văn: *«1a, 2a, 3a, viết đặc tả và quyết định mới»*. Lời chọn hướng chưa phải lời duyệt ADR này. Bản đầu (`12b599498`) qua một lượt soát độc lập chỉ đọc: «không đạt ở dạng hiện tại», hai điểm Cao; bản này đã sửa theo lượt soát (xem cuối mục Bối cảnh), người kiểm chưa đọc lại.
- **Đặc tả:** `docs/superpowers/specs/2026-12-16-giu-ve-theo-nghia-vu-thanh-toan.md` (chờ duyệt cùng lượt).
- **Loại:** việc lớn (tiền: đổi lúc máy giữ vé và cách tính «đã thu» cho vé). Không migration, không ô quyền mới, không bảng mới. Có **một thay đổi hợp đồng giữa các phần** (Đ3 mục 2). Người kiểm độc lập sau khi thi công. **Cửa:** hai chiều, gỡ mã là về như cũ.
- **Số quyết định chạm tiền, dữ liệu trong lượt duyệt:** 3 (Đ1, Đ2, Đ3).
- **Sửa:** ADR-0153 Đ1 mục 3 (giữ vé ngay sau lô xác nhận, không điều kiện tiền); ADR-0170 Đ2 mục 2 (đơn nhân viên lập giữ nguyên cách tính cũ: nay trừ thêm tiền bên đặt đang cầm); ADR-0175 Đ2 mục 3 (câu «Lúc xác nhận chỉ là cấp vé»).
- **Giữ:** ADR-0168 và ADR-0172 (Trả sau mở vé trước tiền, ân hạn); ADR-0171 và ADR-0175 Đ2 (cổng mở vé theo từng vé, kể cả dòng «đơn không phải đơn đối tác: vé Tour Đảo mở ngay»); ADR-0182 Đ2 mục 12 (đơn có phiếu mở vé theo giá đại lý); ADR-0174 (chỉ dịch vụ «Có vé» mới giữ vé); ADR-0224 (đối tác có Trả sau không chọn Thanh toán ngay); ADR-0230, ADR-0237 («Trả lúc check-in»).
- **Kernel 18:** dòng 9 (Luồng, giữ, duyệt). Không đổi sổ tiền (dòng 13), chỉ đổi cách đọc sổ cho vé. Thi công làm tờ khai sai thì sửa cùng lần lưu.

## Bối cảnh (đọc mã, dò trên bản thử, đọc bản chạy thật 16/12/2026)
- Máy giữ vé cho đơn ở năm đường: sau xác nhận (ba route xác nhận), cấp bù khi lô vé vào kho, cấp thay khi huỷ vé hoặc huỷ lô, nút «Cấp vé», cân bằng vé khi sửa số khách hoặc dời ngày đi. Cả năm đi qua hai hàm do gốc lắp ráp tiêm (`capVeSauXacNhan` và hàm cân bằng vé ở `src/index.ts`); không có đường giữ vé nào khác. Không đường nào xét tiền.
- Đơn do tài khoản Đối tác lập tự xác nhận ngay khi gửi, nên đơn Thanh toán ngay chưa trả đồng nào giữ vé ngay. Dò 12 ca trên bản thử: mọi đơn Thanh toán ngay chưa thu đều giữ đủ vé.
- Ảnh và mã vé **không lộ**: ở đơn Thanh toán ngay chưa thu đang giữ 2 vé, người lập, Quản trị, Toàn quyền, Kế toán đều bị từ chối (403) ở xem ảnh, gửi vé, tạo đường dẫn cho khách; phản hồi danh sách không chứa mã vé; không vé nào mang dấu «đã lộ». Mọi đường xem, gửi, đường dẫn khách đều qua cổng `veMoDuoc`.
- Chỗ lệch: `tienDonVe` chỉ trừ tiền chưa về công ty khi người lập giữ quyền Đối tác. Đơn nhân viên lập giùm đối tác, ghi «bên đặt nhận» đủ tiền, mở được vé (200); cùng tình trạng tiền mà đối tác tự lập thì khoá.
- Đơn lập mới qua Nền tảng đều mang dấu «đơn đối tác» (từ ADR-0250, kể cả đơn nhân viên lập cho khách mới), nên vé Tour Đảo của các đơn này cũng theo cổng tiền. Dò thêm 16/12: đơn nhân viên lập cho khách mới, vé Tour Đảo, Thanh toán ngay và «Trả lúc check-in», chưa thu ⇒ giữ 2 vé, xem ảnh 403. Chỉ đơn **không** mang dấu «đơn đối tác» (đơn kiểu cũ) mới mở vé Tour Đảo từ lúc xác nhận theo ADR-0175 Đ2.
- Chủ ý đang có, ADR này không đổi: nhân viên Tour Đảo ghi «Tôi thu» hoặc «Công ty thu» là tính đã thu; đơn Trả sau trong hạn mức mở vé trước tiền; đối tác đang có hạn mức không chọn được Thanh toán ngay.
- Bản chạy thật: nhật ký chưa có dòng giữ vé, xem ảnh vé hay giao vé nào; có 45 dòng «Báo thiếu vé». Chưa có vé nào đã giữ hay đã mở phải chuyển tiếp.
- **Đã sửa theo lượt soát độc lập:** Đ2 viết lại theo người cầm tiền (bản đầu nói «dùng nguyên hàm của đơn đối tác», làm vậy sẽ khoá cả «Tôi thu» và chuyển khoản chờ Kế toán của nhân viên); thu hẹp Đ2 về tiền bên đặt (bỏ quầy nhà cung cấp); nêu rõ ca đơn kiểu cũ có vé Tour Đảo, đơn 0 đồng, dời ngày đi, và thay đổi hợp đồng giữa các phần.

## Quyết định

**Đ1 — Máy chỉ giữ vé khi vé đó mở được theo tiền.**
1. Máy chỉ giữ vé cho một dịch vụ của đơn khi vé của dịch vụ đó qua được cổng mở vé hiện hành (`veMoDuoc`: nguồn vé, trạng thái đơn, dấu «đơn đối tác», cổng tiền `moVeDuoc`), xét như vé chưa mở. **Một luật cho cả giữ và mở**, không viết luật tiền thứ hai. Theo loại đơn: Thanh toán ngay giữ khi tiền về công ty đủ; Trả sau (theo hạn mức, theo dịch vụ) giữ ngay lúc xác nhận như hôm nay; Trả sau đã hết ân hạn còn nợ thì không giữ thêm vé.
2. Áp cho **mọi** đường giữ vé nêu ở Bối cảnh. Luật là một hàm thuần ở `src/shared/`; cổng đặt tại gốc lắp ráp, nơi cả hai hàm giữ vé đi qua. Không đọc được tiền của đơn thì không giữ. Phần **trả** vé của hàm cân bằng không đổi: giảm số khách trả vé thừa, dời ngày đi trả vé lệch ngày như hôm nay; vé cho số khách thêm hoặc cho ngày mới chỉ giữ khi đơn qua cổng.
3. **Tự giữ khi tiền đủ.** Sau lô ghi của mọi lệnh làm đổi tiền của một đơn (lệnh ghi của `billing` gắn với đơn: ghi khoản thu, khoản nộp theo phiếu, Kế toán xác nhận, đối tác nộp tiền về công ty, sửa khoản thu; và lệnh sửa đơn làm đổi tổng phải thu), máy gọi lại đúng hàm giữ vé như sau xác nhận: lô riêng, lỗi bị nuốt, chạy lại không giữ thừa. `billing` gọi qua hàm tiêm đã có sẵn (`capVeSauXacNhan`), không thêm cạnh phụ thuộc. Lần nộp tiền cho nhiều đơn thì gọi cho từng đơn. `billing` có hơn 30 route ghi, nhiều route khoá theo mã khoản thu chứ không theo mã đơn: danh sách route chốt ở kế hoạch thi công, và một bài quét canh route ghi tiền quên gọi. Nút «Cấp vé» là lưới an toàn khi lần gọi tự động lỗi.
4. Đơn chưa qua cổng thì **không tính là thiếu vé**: không ghi nhật ký «Báo thiếu vé», không vào danh sách đơn chờ cấp bù, khối vé không hiện nhãn «Thiếu vé» và nút «Cấp vé», chỉ hiện số (ví dụ «0/2 vé») kèm câu «Máy giữ vé cho đơn khi đơn thu đủ tiền.». Gọi thẳng `POST /api/ve/cap` cho đơn chưa qua cổng thì bị từ chối bằng câu khoá vé đang có. Cờ do máy chủ tính, trang chỉ theo cờ. Vòng cấp bù khi lô vào kho phải đọc tiền của từng đơn ứng viên; giữ trần số đơn xét mỗi lần như hôm nay, kế hoạch thi công đo số lượt đọc.
5. Tiền tụt lại sau khi đã giữ (Kế toán sửa hoặc đảo khoản thu, đơn tăng tiền): **không tự nhả** vé đang giữ; xem và gửi vẫn theo cổng tiền. Huỷ đơn, rút xác nhận trả vé về kho như hôm nay. Riêng dời ngày đi lúc đơn đang thiếu tiền: vé ngày cũ được trả như hôm nay, vé ngày mới chờ tới khi đơn qua cổng.
6. Tiền đủ mà kho hết vé: đơn «Thiếu vé», báo thiếu và cấp bù như hôm nay.

**Đ2 — Ở đơn do nhân viên lập, tiền bên đặt đang cầm không tính là đã thu để giữ và mở vé.**
1. Với đơn mà người lập **không** giữ quyền Đối tác: khoản thu còn hiệu lực mà người đang cầm tiền là **bên đặt** (lời khai «bên đặt nhận» chưa được xác nhận: cả khoản; đã xác nhận «Bên kia đã nhận»: phần bên đặt chưa nộp về công ty) không tính vào «đã thu» của vé.
2. **Không trừ**, giữ đúng như hôm nay: tiền nhân viên Tour Đảo đang cầm («Tôi thu»); khoản «Công ty thu», kể cả chuyển khoản do nhân viên ghi đang chờ Kế toán xác nhận; khoản quầy nhà cung cấp thu.
3. Thi công: một nhánh trong `tienDonVe` dùng lại các hàm tiền đang có (`khoanChoXacNhan`, `soDuCap`) với người cầm tiền là bên đặt của đơn; **không** gọi nguyên `soChuaVeCongTy` với người lập là nhân viên (hàm đó trừ cả tiền người lập cầm và khoản chờ Kế toán). Đơn do tài khoản Đối tác lập: không đổi một chữ. Luật áp cho mọi bên đặt, kể cả khách lẻ: hôm nay Bán hàng ghi được «bên đặt nhận» ở đơn khách lẻ (dò 16/12: máy nhận) và khoản đó mở vé dù tiền còn ở tay khách; sau ADR này khoản đó không tính.
4. Người xem nhận đúng câu đang có («Đang chờ đối tác nộp tiền về công ty nên chưa xem hoặc gửi được vé.»). `tienDonVe` chỉ phục vụ kho vé, nên «đã thu» hiển thị ở các màn tiền không đổi.

**Đ3 — Đơn «Trả lúc check-in» giữ vé từ lúc xác nhận.**
1. Đơn mang dấu «Trả lúc check-in» được giữ vé ở mọi đường giữ vé mà không xét tiền, vì nghĩa vụ trả chưa tới hạn. Xem, gửi, tạo đường dẫn cho khách vẫn theo cổng mở vé như hôm nay: thu đủ mới mở.
2. **Đổi hợp đồng giữa các phần (xin duyệt cùng ADR này):** thêm một hàm tiêm vào `src/shared/router.ts` đọc dấu «Trả lúc check-in» của một đơn, do gốc lắp ráp nối tới hàm công bố của `orders` (đã có câu đọc dấu). Gốc lắp ráp và hai route của kho vé (`POST /api/ve/cap`, `GET /api/ve/don/:orderId`) dùng hàm này. Module vé không đọc bảng của `orders`; không thêm cạnh phụ thuộc.
3. Dấu bị cơ sở dữ liệu khoá sau khi đơn rời nháp (ADR-0230 Đ2 mục 1), nên không có ca bỏ dấu sau khi đã giữ vé.

## Đối chiếu
- **Theo Oracle:** mỗi số tiền một hàm, đổi trạng thái qua một lệnh có kiểm luật ở máy chủ (C2, C4, C5). ⇒ một cổng tiền cho cả giữ và mở; cổng đặt ở hàm giữ vé, không ở nút.
- **Theo MWG:** màn hình chỉ là cửa, máy chặn tại nguồn (C1, C5); đi từng bước nhỏ, đúng quy mô (C11, C14). ⇒ trang chỉ theo cờ máy chủ; không thêm bảng, không tác vụ định kỳ nhả vé.
- **Kernel 18:** dòng 9. Tờ khai không phải sửa nếu thi công không thêm bảng.
- **Chọn:** dùng lại cổng mở vé và các hàm tiền đang có. **Lệch C5 đã biết:** cổng giữ vé chỉ ở máy chủ, chưa có lớp cơ sở dữ liệu (như cổng mở vé hôm nay), vì «đã thu» là số tính từ sổ; dựa vào bài kiểm và bài quét ở dưới.

## Phương án bị loại
- **Giữ vé như cũ, chỉ đổi chữ «Cấp vé»:** chủ loại (chọn 1a).
- **Thu đủ mới giữ vé cho đơn «Trả lúc check-in»:** chủ loại (chọn 3a); khách phải chờ ở cổng nếu kho hết vé.
- **Trừ luôn tiền quầy nhà cung cấp, tiền nhân viên cầm, chuyển khoản chờ Kế toán ở đơn nhân viên lập:** siết luồng thường ngày của văn phòng, rộng hơn điều chủ chọn ở 2a.
- **Giữ chỗ có thời hạn rồi tự nhả:** thêm tác vụ định kỳ và trạng thái mới; để sau nếu kho hay hết vé.
- **Tự nhả vé khi tiền tụt lại:** một khoản thu ghi nhầm làm khách đã trả tiền mất vé.
- **Không cho xác nhận đơn Thanh toán ngay chưa trả:** đổi vòng đời đơn, rộng hơn điều chủ yêu cầu.

## Bài kiểm (đỏ trước, xanh sau)
Đơn mẫu 2 người lớn × 500.000 đ = 1.000.000 đ, kho 3 vé.
1. Đối tác chưa có hạn mức lập đơn Thanh toán ngay, gửi ⇒ đơn xác nhận, giữ 0 vé, kho còn 3, không dòng «Báo thiếu vé»; `POST /api/ve/cap` bị từ chối; phản hồi khối vé không có cờ thiếu.
2. Tiền về công ty đủ 1.000.000 đ (Kế toán xác nhận) ⇒ giữ 2 vé, không ai bấm; xem ảnh được.
3. Thu 600.000 đ ⇒ 0 vé; thu nốt 400.000 đ ⇒ 2 vé.
4. Nhân viên lập giùm đối tác, ghi «bên đặt nhận» 1.000.000 đ ⇒ giữ 0 vé, xem ảnh 403 (hôm nay 200); Kế toán xác nhận «Bên kia đã nhận» ⇒ vẫn 0; đối tác nộp đủ ⇒ giữ 2, xem được.
5. Đơn nhân viên lập: ghi «Tôi thu» 1.000.000 đ ⇒ giữ 2, xem được; ghi «Công ty thu» chuyển khoản chờ Kế toán ⇒ giữ 2, xem được; ghi quầy nhà cung cấp thu ⇒ giữ 2, xem được (cả ba như hôm nay).
6. Đơn Trả sau trong hạn mức, chưa thu ⇒ giữ 2 vé lúc xác nhận, xem được.
7. Đơn «Trả lúc check-in», chưa thu, vé hãng ngoài và vé Tour Đảo ⇒ giữ 2 vé lúc xác nhận, xem ảnh 403; thu đủ ⇒ xem được.
8. Lô vé vào kho khi đơn A đủ tiền còn thiếu vé và đơn B chưa đủ tiền ⇒ chỉ A được cấp bù. Huỷ vé đang giữ của đơn đủ tiền ⇒ được cấp thay như hôm nay.
9. Sửa tăng số khách ở đơn chưa qua cổng ⇒ không giữ thêm; ở đơn đã qua cổng ⇒ giữ thêm như hôm nay. Dời ngày đi ở đơn đang thiếu tiền ⇒ trả vé ngày cũ, chưa giữ vé ngày mới.
10. Đã giữ 2 vé, Kế toán sửa khoản thu làm thiếu tiền ⇒ vẫn giữ 2 vé, xem ảnh 403.
11. Không đọc được tiền của đơn ⇒ không giữ vé. Đơn 0 đồng ⇒ không giữ vé.
12. Bài quét: route ghi tiền của đơn không gọi hàm giữ vé ⇒ đỏ. Thêm dòng vào `docs/SO-HANG-RAO.md` sau khi quan sát chặn thật.

## Hệ quả chủ cần biết
- Đơn Thanh toán ngay đã trả đủ có thể gặp lúc kho hết vé, vì không còn được giữ chỗ từ lúc xác nhận. Khi đó đơn báo «Thiếu vé» và văn phòng nhập thêm vé.
- Đơn chưa trả không còn hiện «Thiếu vé», nên văn phòng không còn nhìn thấy trước nhu cầu vé của các đơn chưa trả; số «đã giữ» ở Kho vé thấp hơn nhu cầu thật.
- Ở đơn nhân viên lập (cho đối tác hay cho khách lẻ), ghi «bên đặt nhận» sẽ không còn mở được vé; phải chờ tiền được nộp về công ty. Hôm nay chỉ cần ghi lời khai này là mở được vé.
- Nhân viên Tour Đảo ghi «Tôi thu», «Công ty thu» (kể cả chuyển khoản chưa được Kế toán xác nhận) hoặc quầy nhà cung cấp thu vẫn giữ và mở vé như hôm nay. Muốn siết các ca này thì cần quyết định riêng.
- Đơn tổng tiền 0 đồng: hôm nay giữ được vé nhưng không bao giờ mở được (cổng mở đòi phải thu lớn hơn 0); sau ADR này cũng không giữ. ADR này không sửa luật mở vé của đơn 0 đồng.
- Đơn kiểu cũ không mang dấu «đơn đối tác» có vé Tour Đảo vẫn giữ và mở vé từ lúc xác nhận theo ADR-0175 Đ2. Đơn lập mới không rơi vào ca này.
- Cần triển khai sau khi nhập bản chính; không có bước áp thay đổi dữ liệu.

## Hoàn tác
Gỡ cổng ở hai hàm giữ vé, nhánh mới của `tienDonVe` và hàm tiêm mới, phát hành lại. Vé đã giữ, đã mở giữ nguyên; không dữ liệu nào phải sửa.

## Trang ghép (`CLAUDE.md` §9)
(1) Không bảng nào nhận loại dữ liệu mới; `vdt_allocation` vẫn chỉ chứa vé đang giữ cho dòng dịch vụ. (2) Không dòng nào của bản đồ quyền đổi; ô `ve.cap.send` giữ nguyên nghĩa. (3) Cổng: gốc lắp ráp (hai hàm giữ vé) canh việc giữ; `tienDonVe` của `billing` canh số «đã thu» cho vé; `POST /api/ve/cap` từ chối đơn chưa qua cổng; `GET /api/ve/don/:orderId` gửi cờ; `web/ve-don.ts` ẩn nhãn «Thiếu vé» và nút «Cấp vé» theo cờ — đây là chỗ giao diện đổi nghĩa. Đ1 dựa vào cổng tiền của Đ2: làm Đ1 mà chưa có Đ2 thì ca «bên đặt nhận» vẫn giữ được vé. Thứ tự: Đ2 → hàm tiêm của Đ3 → Đ1 và Đ3 → giao diện → người kiểm độc lập.

## Câu duyệt mẫu
«Duyệt ADR-0272 (Đ1, Đ2, Đ3).»
