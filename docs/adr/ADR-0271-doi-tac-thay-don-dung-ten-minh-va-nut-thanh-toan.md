# ADR-0271 — Đối tác xem được mọi đơn đứng tên mình, và nút «Thanh toán đơn này cho công ty Tour Đảo» luôn có trên màn hình của đối tác

- **Trạng thái:** **accepted** 2026-12-15 — chủ dự án gõ trực tiếp trong khung trò chuyện của phiên soạn, nguyên văn: *«Duyệt ADR-0271 (Đ1, Đ2).»*. Trước đó: proposed cùng ngày, AI soạn, không tự duyệt (Hiến pháp N3).
- **Đặc tả đã duyệt:** `docs/superpowers/specs/2026-12-15-nut-thanh-toan-tren-man-doi-tac.md` — chủ 15/12, nguyên văn: «duyệt, nhân viên đại lý cũng thấy». Lời duyệt đặc tả không phải lời duyệt ADR này. Bản đầu (`0e83ffe26`) qua một lượt soát dữ kiện độc lập chỉ đọc: không điểm Cao, «đạt có điều kiện»; bản này đã sửa các điểm Trung, người kiểm chưa đọc lại.
- **Loại:** việc lớn (quyền: thêm người được xem đơn, xem tiền). Không đổi cách tính tiền, không migration. Người kiểm độc lập sau khi thi công. **Cửa:** hai chiều, gỡ mã là về như cũ.
- **Số quyết định chạm quyền trong lượt duyệt:** 2 (Đ1, Đ2).
- **Sửa, mở rộng:** ADR-0014 (Đối tác chỉ xem đơn mình lập); ADR-0182 Đ2 mục 2 (ai xem phiếu); ADR-0213 Đ5 (thành viên không thấy công nợ tổ chức: nới cho đúng đơn mình lập).
- **Giữ:** ADR-0135 (nháp riêng tư); ADR-0182 Đ2 mục 4 (mỗi đơn một khoản nộp chờ, ảnh biên lai bắt buộc); ADR-0213 (người quản lý và thành viên tổ chức không tự ghi khoản nộp); ADR-0246 (văn phòng ghi thay); ADR-0170 (vé thuộc người lập).
- **Kernel 18:** dòng quyền. Thi công làm tờ khai sai thì sửa cùng lần lưu.

## Bối cảnh (đọc mã 15/12/2026)
- Ô `order.view` của Đối tác là «của mình», và «của mình» tính theo **người lập**. Đơn nhân viên lập giùm vì vậy không vào danh sách, không mở được; nút và phiếu cũng không có.
- Máy chủ **đã nhận** lệnh «Đã chuyển tiền» của đối tác là bên đặt, kể cả đơn do người khác lập (`coPhieuNopTien` không xét người lập; ADR-0246 ghi nhận). Chỉ thiếu đường nhìn thấy đơn.
- Người quản lý có hiệu lực của tổ chức đã có đường xem đơn theo bên đặt: cờ `quanLyBenDat` và tập tổ chức ở câu danh sách. Nhưng trang đơn gọi `xemDuocPhieuCongNo` không truyền cờ này nên giấu nút, trong khi máy chủ cho xem phiếu. Đây là lỗi.

## Quyết định

**Đ1 — «Đơn của mình» với Đối tác = đơn mình lập, hoặc đơn đứng tên chính mình.**
1. Thêm cờ ngữ cảnh `laBenDat`: tài khoản Đối tác đang gọi có hồ sơ **chính là** bên đặt hiện tại của đơn, và đơn đã xác nhận hoặc đã huỷ. Đơn nháp, kể cả nháp đang chờ xác nhận, không mở bằng cờ này.
2. Cờ chỉ có tác dụng ở cột Đối tác và chỉ ở **bốn ô xem**: xem đơn, xem tiền, xem lịch sử đơn (bản rút gọn cho Đối tác), xem liên hệ khách. Đây là **một danh sách riêng**, không dùng danh sách bảy ô của người quản lý tổ chức (`O_NHAN_QUAN_LY_BEN_DAT`), vì danh sách đó có ô gửi đơn. Khoản nộp và ảnh biên lai khoản nộp thì đối tác bên đặt đã xem được theo luật hôm nay. Ảnh biên lai **khoản thu** do nhân viên ghi: không mở. Không ô ghi nào: không sửa, không huỷ, không sửa hành khách, không gửi đơn, không nhận vé qua cờ này.
3. Danh sách đơn của Đối tác cộng thêm đơn có bên đặt là chính mình, gồm cả đơn cũ. Đối tác khác vẫn không thấy, không dò được.
4. Khối «Hoa hồng của bạn» ở đơn lập giùm giữ luật cũ (chỉ người lập thấy). Con số thì không giấu: phiếu có giá đại lý từng dịch vụ, nên đối tác biết hoa hồng của mình trên đơn lập giùm.
5. Ở đơn do người khác lập, máy chủ **không gửi** cho đối tác: tên và mã tài khoản nhân viên lập đơn (cả ở danh sách lẫn chi tiết), và ghi chú thanh toán (chữ nội bộ, hôm nay cũng không in trên ảnh gửi khách). Ghi chú khách hàng (đã in trên ảnh gửi khách) và ghi chú chuyến của từng dịch vụ (ví dụ «8h») vẫn hiện.
6. Mọi đường đọc mà trang đơn dùng (tiền đã thu, biên nhận, mã QR, hành khách, số còn lại ở danh sách) nhận cùng một cờ, để trang không vỡ từng khối. Biên nhận đối tác mở ở đơn lập giùm dùng mẫu của đối tác, không dùng mẫu nội bộ.

**Đ2 — Ai thấy nút và phiếu công nợ ở phía đối tác.** Đơn đã xác nhận, là đơn đối tác, và người xem là một trong:

| Người | Đơn nào | Tự ghi «Đã chuyển tiền» |
|---|---|---|
| Đối tác là bên đặt | Mọi đơn đứng tên mình, ai lập cũng được | Được (như hôm nay) |
| Người quản lý có hiệu lực của tổ chức là bên đặt | Mọi đơn đứng tên tổ chức | Không, văn phòng ghi thay |
| Thành viên **đang** gắn với tổ chức là bên đặt | Chỉ đơn **chính mình lập** thay mặt tổ chức | Không, văn phòng ghi thay |

- Thành viên đã rời tổ chức không còn nút, vẫn mở được đơn mình lập như hôm nay. Tính tại mỗi lần mở.
- Máy chủ tính một cờ «xem được phiếu» và gửi kèm **cả chi tiết đơn lẫn từng hàng danh sách** (danh sách tra tổ chức của người xem một lần cho cả trang); trang chỉ theo cờ đó, không tự tính lại. Như vậy lỗi giấu nút của người quản lý hết tận gốc.
- Cùng một hàm quyết ba chỗ: cờ trên, route phiếu (kể cả danh sách khoản nộp trong phiếu), route ảnh biên lai **khoản nộp**. Hôm nay route ảnh từ chối người quản lý ở đơn do chính họ lập thay mặt tổ chức; sửa cùng lượt. Liên kết tổ chức do gốc lắp ráp tiêm, `receipt` và `billing` không đọc bảng của `parties`.
- Nút có ở **danh sách đơn** (màn đầu tiên đối tác vào) và ở trang đơn, cùng một tên đã chốt. Bấm ở danh sách thì mở trang đơn và bật sẵn phiếu.
- Đơn đã trả đủ: nút vẫn còn, phiếu ghi còn lại 0 đồng, không QR. Đơn nháp: giữ câu «Phiếu công nợ có sau khi đơn được xác nhận». Đơn huỷ: không nút.

## Đối chiếu
- **Oracle:** khách hàng xem mọi đơn và công nợ của tài khoản mình, không phụ thuộc người nhập; quyền = ai × thao tác × phạm vi dữ liệu. ⇒ Đ1.
- **MWG:** một người một hồ sơ, mọi kênh thấy cùng một đơn; máy chủ quyết, màn hình chỉ là cửa. ⇒ một cờ từ máy chủ ở Đ2.
- **Chọn:** dùng lại khuôn cờ của ADR-0213, không thêm ô quyền, không thêm bảng.

## Phương án bị loại
- **Chỉ sửa trang cho hiện nút:** đơn lập giùm vẫn không mở được, bấm vào bị từ chối.
- **Đổi người lập của đơn lập giùm thành đối tác:** sai sự thật ai làm, mất dấu vết (Hiến chương 1.2).
- **Dùng luôn cờ người quản lý tổ chức cho bên đặt:** cờ đó mở cả ô gửi đơn và nháp đang chờ, rộng hơn cần.
- **Nhân viên đại lý không thấy nút:** AI khuyến nghị, chủ chọn khác.

## Bài kiểm (đỏ trước, xanh sau)
1. Bán hàng lập giùm A đơn 740.000 đ, hoa hồng 96.000 đ, xác nhận ⇒ A thấy đơn trong danh sách, mở được; phiếu còn lại 644.000 đ; A ghi khoản nộp được.
2. Cùng đơn: A sửa, huỷ, sửa hành khách, xem vé ⇒ bị từ chối như hôm nay. Đối tác C ⇒ không thấy ở danh sách, không mở được đơn và phiếu. Nháp và nháp chờ xác nhận của nhân viên ⇒ A không thấy.
3. Người quản lý tổ chức ⇒ có nút, phiếu mở được, ghi khoản nộp bị từ chối.
4. Thành viên: đơn mình lập ⇒ có nút; đơn thành viên khác ⇒ 404; rời tổ chức ⇒ mất nút, gọi thẳng route phiếu bị từ chối.
5. Đã có khoản nộp chờ do văn phòng ghi thay ⇒ A ghi thêm bị từ chối, và ngược lại.
6. Đổi bên đặt của đơn từ A sang C ⇒ A thôi thấy, C thấy.
7. Bài quét: danh sách bốn ô nhận cờ ghim đúng; route đọc đơn quên truyền cờ ⇒ đỏ.
8. Đơn lập giùm: phản hồi gửi A (chi tiết, danh sách, biên nhận, lịch sử) không có giá vốn, tên hay mã nhân viên lập đơn, ghi chú thanh toán.
9. Người quản lý tự lập đơn thay mặt tổ chức, văn phòng ghi thay khoản nộp ⇒ người quản lý xem được khoản nộp và ảnh biên lai của khoản đó.

## Hệ quả chủ cần biết
- Sau khi phát hành, đối tác thấy ngay **cả đơn cũ** nhân viên đã lập giùm, gồm tên, số điện thoại khách và số tiền của đơn.
- Nhân viên đại lý biết giá đại lý trên đơn mình lập, suy ra được hoa hồng của đại lý.
- Đơn do nhân viên lập giùm nay có hai nơi ghi được tiền đã chuyển: đối tác tự ghi và văn phòng ghi thay. Không trùng được cùng lúc vì mỗi đơn chỉ một khoản chờ; Kế toán vẫn đối chiếu sao kê từng khoản.
- Trang Đơn hàng đang sát trần dung lượng. Vượt thì trình chủ số đo, không tự nới.
- Cần triển khai sau khi nhập bản chính; không có bước áp thay đổi dữ liệu.

## Hoàn tác
Gỡ cờ và nút, phát hành lại. Khoản nộp đã ghi ở lại trên sổ như mọi khoản nộp.

## Trang ghép (`CLAUDE.md` §9)
Đ1 mở đường xem đơn, Đ2 mở phiếu trên đơn đã xem được; làm Đ2 trước thì chỉ sửa được lỗi của người quản lý và phần thành viên. Không bảng nào nhận loại dữ liệu mới. Thứ tự: hàm thuần và bài quét → máy chủ → danh sách và trang đơn → người kiểm độc lập.

## Câu duyệt mẫu
«Duyệt ADR-0271 (Đ1, Đ2).»
