# ADR-0272 — Ở đơn nhân viên lập, tiền bên đặt đang cầm không tính là đã thu khi mở vé

- **Trạng thái:** **accepted** 2026-12-17 (Đ2) — chủ dự án gõ trực tiếp trong khung trò chuyện của phiên soạn, nguyên văn: *«Duyệt ADR-0273 (Đ1, Đ2). Duyệt ADR-0272 (Đ2).»*. Trước đó: proposed 2026-12-16, thu gọn 2026-12-17, AI soạn, không tự duyệt (Hiến pháp N3). Bản 16/12 có ba điều (Đ1 giữ vé theo tiền, Đ2, Đ3 ngoại lệ «Trả lúc check-in»), soạn theo lời chủ *«1a, 2a, 3a, viết đặc tả và quyết định mới»*. Ngày 17/12 chủ giao yêu cầu «Duyệt trả sau» (ADR-0273) và chọn hướng *«Theo khuyến nghị cả ba»*, trong đó có: máy vẫn giữ vé ngay lúc xác nhận như hôm nay. Vì vậy **Đ1 và Đ3 đã rút**, ADR này chỉ còn **Đ2** (giữ tên «Đ2» cho khớp các lần trao đổi trước). Hai bản cũ còn trong lịch sử Git (`12b599498`, `539ff4f3d`). Tên tệp giữ nguyên để đường dẫn cũ không gãy.
- **Đặc tả:** `docs/superpowers/specs/2026-12-16-giu-ve-theo-nghia-vu-thanh-toan.md` (đã thu gọn 17/12, duyệt cùng lượt 17/12).
- **Loại:** việc lớn (tiền: đổi cách tính «đã thu» cho vé). Không migration, không ô quyền mới, không bảng mới, không đổi hợp đồng giữa các phần. Người kiểm độc lập sau khi thi công. **Cửa:** hai chiều, gỡ mã là về như cũ.
- **Số quyết định chạm tiền, dữ liệu:** 1 (Đ2). Cùng lượt duyệt còn ADR-0273 (Đ1, Đ2), tổng 3; trang ghép nằm ở ADR-0273.
- **Sửa:** ADR-0170 Đ2 mục 2 (đơn nhân viên lập giữ nguyên cách tính cũ: nay trừ thêm tiền bên đặt đang cầm).
- **Giữ:** ADR-0153 (máy giữ vé ngay sau xác nhận, không xét tiền); ADR-0168 và ADR-0172 (Trả sau mở vé trước tiền, ân hạn); ADR-0171 và ADR-0175 Đ2 (cổng mở vé theo từng vé); ADR-0182 Đ2 mục 12 (đơn có phiếu mở vé theo giá đại lý); ADR-0230, ADR-0237 («Trả lúc check-in»).
- **Kernel 18:** dòng 9 (cổng mở vé). Không đổi sổ tiền (dòng 13), chỉ đổi cách đọc sổ cho vé.

## Bối cảnh (đọc mã, dò trên bản thử 16/12/2026)
- Mọi đường xem ảnh vé, gửi vé, tạo đường dẫn cho khách đều qua cổng `veMoDuoc`; cổng lấy số «đã thu» từ `tienDonVe` (`src/modules/billing/dat-coc.ts`), hàm chỉ phục vụ kho vé.
- Chỗ lệch: `tienDonVe` chỉ trừ tiền chưa về công ty khi người lập đơn giữ quyền Đối tác. Dò 16/12: đơn nhân viên lập giùm đối tác, ghi «bên đặt nhận» đủ tiền ⇒ xem ảnh vé 200; cùng tình trạng tiền mà đối tác tự lập thì 403.
- Bán hàng ghi được khoản «bên đặt nhận» ở cả đơn khách lẻ (dò 16/12: máy nhận). Khoản đó đi cùng nhánh mã nên cũng tính là đã thu cho vé, dù tiền còn ở tay khách; ca mở vé này suy từ mã, chưa dò riêng.
- Ngoài chỗ lệch trên, ảnh và mã vé không lộ: ở đơn Thanh toán ngay chưa thu đang giữ 2 vé, người lập, Quản trị, Toàn quyền, Kế toán đều bị từ chối (403) ở xem ảnh, gửi vé, tạo đường dẫn cho khách.
- Chủ ý đang có, ADR này không đổi: nhân viên Tour Đảo ghi «Tôi thu» hoặc «Công ty thu» là tính đã thu; đơn Trả sau trong hạn mở vé trước tiền.
- **Lượt soát độc lập bản 16/12:** «không đạt ở dạng hiện tại», hai điểm Cao. Điểm thuộc Đ2 (bản đầu nói «dùng nguyên hàm của đơn đối tác», làm vậy sẽ khoá cả «Tôi thu» và chuyển khoản chờ Kế toán của nhân viên) đã sửa: Đ2 viết theo người cầm tiền và chỉ trừ tiền bên đặt. Điểm còn lại thuộc Đ1, nay đã rút. Bản thu gọn (`2f69426e3`) qua một lượt soát độc lập chỉ đọc ngày 17/12: đạt, tự nhất quán sau khi rút Đ1 và Đ3, câu thi công ở Đ2 mục 3 khả thi với mã thật.

## Quyết định

**Đ2 — Ở đơn do nhân viên lập, tiền bên đặt đang cầm không tính là đã thu để mở vé.**
1. Với đơn mà người lập **không** giữ quyền Đối tác: khoản thu còn hiệu lực mà người đang cầm tiền là **bên đặt** (lời khai «bên đặt nhận» chưa được xác nhận: cả khoản; đã xác nhận «Bên kia đã nhận»: phần bên đặt chưa nộp về công ty) không tính vào «đã thu» của vé.
2. **Không trừ**, giữ đúng như hôm nay: tiền nhân viên Tour Đảo đang cầm («Tôi thu»); khoản «Công ty thu», kể cả chuyển khoản do nhân viên ghi đang chờ Kế toán xác nhận; khoản quầy nhà cung cấp thu.
3. Thi công: một nhánh trong `tienDonVe` dùng lại các hàm tiền đang có (`khoanChoXacNhan`, `soDuCap`) với người cầm tiền là bên đặt của đơn; **không** gọi nguyên `soChuaVeCongTy` với người lập là nhân viên (hàm đó trừ cả tiền người lập cầm và khoản chờ Kế toán). Đơn do tài khoản Đối tác lập: không đổi một chữ. Luật áp cho mọi bên đặt, kể cả khách lẻ.
4. Người xem nhận đúng câu đang có («Đang chờ đối tác nộp tiền về công ty nên chưa xem hoặc gửi được vé.»). `tienDonVe` chỉ phục vụ kho vé, nên «đã thu» hiển thị ở các màn tiền không đổi. Việc **giữ** vé không đổi: máy vẫn giữ vé ngay sau xác nhận.

**Đ1, Đ3 — đã rút 17/12.** Đ1 (máy chỉ giữ vé khi đơn đủ tiền) trái với hướng chủ chọn cho ADR-0273: người duyệt trả sau cần thấy đơn đã giữ đủ vé rồi mới cho nợ. Đ3 (đơn «Trả lúc check-in» giữ vé từ lúc xác nhận) chỉ là ngoại lệ của Đ1 nên rút theo.

## Đối chiếu
- **Theo Oracle:** mỗi số tiền một hàm; tiền chưa qua tay công ty hay người của công ty thì chưa là tiền đã thu (C2, C4). ⇒ sửa ngay trong `tienDonVe`, hàm duy nhất ra số «đã thu» cho vé.
- **Theo MWG:** máy chặn tại nguồn, không dựa vào lời khai (C5); đi từng bước nhỏ (C11, C14). ⇒ chỉ đổi một nhánh, không thêm bảng, không thêm màn.
- **Kernel 18:** dòng 9. Tờ khai không phải sửa.
- **Chọn:** chỉ trừ tiền bên đặt đang cầm. **Lệch C5 đã biết:** cổng mở vé chỉ ở máy chủ, không có lớp cơ sở dữ liệu, vì «đã thu» là số tính từ sổ.

## Phương án bị loại
- **Giữ nguyên như hôm nay:** chủ loại (chọn 2a ngày 16/12).
- **Trừ luôn tiền quầy nhà cung cấp, tiền nhân viên cầm, chuyển khoản chờ Kế toán ở đơn nhân viên lập:** siết luồng thường ngày của văn phòng, rộng hơn điều chủ chọn.

## Bài kiểm (đỏ trước, xanh sau)
Đơn mẫu 2 người lớn × 500.000 đ = 1.000.000 đ, kho 3 vé, đơn đã xác nhận và giữ 2 vé.
1. Nhân viên lập giùm đối tác, ghi «bên đặt nhận» 1.000.000 đ ⇒ vẫn giữ 2 vé, xem ảnh 403 (hôm nay 200). Kế toán xác nhận «Bên kia đã nhận» ⇒ vẫn 403. Đối tác nộp đủ về công ty và Kế toán xác nhận ⇒ xem được.
2. Nhân viên lập đơn cho khách lẻ, ghi «bên đặt nhận» 1.000.000 đ ⇒ xem ảnh 403.
3. Đơn nhân viên lập: ghi «Tôi thu» 1.000.000 đ ⇒ xem được; ghi «Công ty thu» chuyển khoản chờ Kế toán ⇒ xem được; ghi quầy nhà cung cấp thu ⇒ xem được (cả ba như hôm nay).
4. Đơn do tài khoản Đối tác lập: mọi bài kiểm đang có vẫn xanh, không sửa bài nào.
5. Số «đã thu», «còn lại» ở trang đơn, Sổ công nợ, phiếu công nợ không đổi trong cả bốn ca trên.

## Hệ quả chủ cần biết
- Ở đơn nhân viên lập (cho đối tác hay cho khách lẻ), ghi «bên đặt nhận» sẽ không còn mở được vé. Muốn mở vé khi tiền chưa về công ty thì dùng lệnh «Duyệt trả sau» của ADR-0273 (riêng khách lẻ thì không có đường đó), hoặc chờ tiền được nộp về.
- Nhân viên Tour Đảo ghi «Tôi thu», «Công ty thu» (kể cả chuyển khoản chưa được Kế toán xác nhận) hoặc quầy nhà cung cấp thu vẫn mở vé như hôm nay. Muốn siết các ca này thì cần quyết định riêng.
- Máy vẫn giữ vé cho đơn chưa trả như hôm nay; nhãn «Thiếu vé» và nút «Cấp vé» không đổi.
- Cần triển khai sau khi nhập bản chính; không có bước áp thay đổi dữ liệu. Nên vào cùng bản phát hành với ADR-0273 (lý do ở trang ghép của ADR-0273).

## Hoàn tác
Gỡ nhánh mới của `tienDonVe`, phát hành lại. Không dữ liệu nào phải sửa.

## Trang ghép (`CLAUDE.md` §9)
Xem trang ghép của ADR-0273 (lượt duyệt gồm ADR-0272 Đ2 và ADR-0273 Đ1, Đ2). Riêng ADR này: không bảng, không ô quyền nào đổi; cổng đổi duy nhất là số «đã thu» mà `tienDonVe` trả cho kho vé.

## Câu duyệt mẫu
«Duyệt ADR-0272 (Đ2).»
