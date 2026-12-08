# ADR-0246 — Văn phòng làm thay đối tác chưa có tài khoản: xem «Phiếu công nợ với Tour Đảo», ghi «đối tác đã chuyển tiền», Kế toán xác nhận một lần

- **Trạng thái:** **proposed** 2026-12-08 — AI soạn, không tự duyệt (Hiến pháp N3). Chưa có lời duyệt thì không viết mã của bản này. Nguồn: lời chủ 7/12 «cách 1, viết thiết kế đi» (một bộ luật đối tác cho mọi đơn, bù chỗ còn thiếu cho đối tác chưa có tài khoản) và bản thiết kế chủ duyệt 7/12 («1-a, 2-a, duyệt, lập kế hoạch đi»): `docs/superpowers/specs/2026-12-07-mot-loai-khach-doi-tac-design.md`, mục 2 điểm 5, mục 5 quyết định 2, mục 6 điểm 8 đến 10, lát E ở mục 12.
- **Loại:** việc lớn (quyền: thêm người xem phiếu và người ghi khoản nộp; tiền: thêm một đường ghi khoản nộp và một lô xác nhận ghép; dữ liệu: một migration chỉ thêm một trigger). **Cửa:** hai chiều với mã; khoản đã ghi và đã xác nhận thì ở lại trên sổ như mọi khoản nộp.
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt:** 1. Trang ghép ngắn ở cuối tệp.
- **Xây trên lỗ đang hở: HC-5.19** (có một migration mới, chỉ thêm một trigger siết; không thêm bảng, không thêm cột, không sửa dòng dữ liệu nào). Cần câu cho phép của chủ, ghi khoá `xay_tren_cho_phep_adr_0246` vào `docs/quyen-hoan.json`.
- **Mở rộng ADR cũ:** ADR-0182 Đ2 mục 2 (ai xem phiếu), mục 4 (ai ghi khoản nộp), mục 11 (phạm vi «đơn có phiếu») và Đ3 (thêm một ô quyền). **Giữ:** ADR-0182 Đ1, Đ2 mục 9 (cách ghi sổ), mục 12 (cổng mở vé), mục 13 (chống ghi trùng); ADR-0132 (lời khai «khách trả cho bên đặt» chờ Kế toán); ADR-0196 (ảnh biên lai); ADR-0213 (người quản lý của tổ chức chỉ xem, không nộp thay); ADR-0225 Đ2 (Công ty chỉ thu hộ tiền mặt); ADR-0090 (ô xác nhận tiền chỉ Kế toán và Quản trị hệ thống).

## Bối cảnh (đọc mã ngày 8/12/2026, bản chính `3f0349fcd`)

- Khoản nộp của đối tác (ADR-0182 phần B) hôm nay chỉ ghi được bởi **tài khoản Đối tác mà hồ sơ của chính nó là bên đặt của đơn** (hàm `coPhieuNopTien`, `src/shared/cong-no-dai-ly.ts`; ô `dai-ly.nop.ghi`). Vì vậy hai loại đơn không ai ghi được khoản nộp: đơn có bên đặt là cá nhân chưa có tài khoản, và mọi đơn đứng tên một tổ chức (tài khoản luôn gắn với hồ sơ cá nhân; người quản lý của tổ chức chỉ xem phiếu, không nộp thay, theo ADR-0213).
- «Phiếu công nợ với Tour Đảo» hôm nay mở được cho Kế toán, Quản trị, Quản trị hệ thống, tài khoản Đối tác là bên đặt, và người quản lý có hiệu lực của tổ chức là bên đặt (`xemDuocPhieuCongNo`). Bán hàng không mở được, kể cả đơn mình lập. Bán hàng vốn đã thấy hoa hồng của mọi đơn (ô `order.terms.view`), nên phiếu không cho họ biết thêm số tiền nào mới.
- Với các đơn trên, hôm nay chỉ có đường vòng của Kế toán: ghi khoản thu «bên đặt thu» rồi ghi quyết toán «nộp» bằng tay. Nhân viên lập đơn không có cách nào báo «đối tác đã chuyển khoản» kèm biên lai.
- Bảng khoản nộp (`bil_agent_remittance`, migration 0159) đã tách **người nộp** (`agent_party_id`) khỏi **người ghi** (`created_by`), chỉ cho một khoản chờ mỗi đơn, và có ràng buộc người quyết khác người ghi. Chưa có luật nào ở cơ sở dữ liệu buộc người nộp phải là bên đặt của đơn; hôm nay điều đó chỉ đúng nhờ `coPhieuNopTien`.
- Bản 3 của phần «một loại khách là đối tác» sẽ làm mọi đơn mới có một đối tác đứng tên, phần lớn chưa có tài khoản. Bản 2 phải có trước, kẻo các đơn đó không có lối chuyển khoản nào ngoài đường vòng của Kế toán.

## Quyết định

**Đ1 — Phạm vi.** Luật này áp cho đơn đã xác nhận, có phiếu công nợ, mà **không tài khoản đang hoạt động nào giữ quyền Đối tác có hồ sơ là chính bên đặt**. Gồm: bên đặt cá nhân chưa có tài khoản, bên đặt cá nhân có tài khoản đã ngưng, và mọi bên đặt là tổ chức. Bên đặt cá nhân đang có tài khoản Đối tác hoạt động thì giữ nguyên ADR-0182: họ tự xem phiếu, tự bấm «Đã chuyển tiền», và văn phòng **không** ghi thay được, để một lần chuyển tiền chỉ có một nơi ghi. «Đang hoạt động» nghĩa là tài khoản chưa bị ngưng, kể cả tài khoản đã được duyệt mà người đăng ký chưa đặt PIN; với trường hợp hiếm đó, Kế toán dùng đường sẵn có.

**Đ2 — Ai làm thay.** Thêm một ô quyền `dai-ly.nop.ghi-thay`, tên hiển thị «Ghi đối tác đã chuyển tiền»:

| Quyền | Phạm vi |
|---|---|
| Bán hàng (kể cả người giữ thêm Quản lý bán hàng) | Đơn mình lập, hoặc đơn mình đang được giao: là người phụ trách của đơn, hoặc là Bán hàng phụ trách (ADR-0142) |
| Kế toán | Mọi đơn |
| Quản trị hệ thống | Mọi đơn |
| Quản trị, Hướng dẫn viên, Thực tập, Đối tác, Tài xế, Tài xế đối tác, Nhân sự, Quản lý bán hàng (riêng cột này), Quyền xoá | Không |

- Ô này vào danh sách ô mà Bán hàng phụ trách được cộng (`QUYEN_DUOC_GIAO_BAN_HANG`).
- **Tài khoản giữ quyền Đối tác, kể cả tài khoản lai, không bao giờ làm thay.**
- Ai có ô này với đơn nào thì xem được phiếu công nợ (kèm mã QR «DL») và danh sách khoản nộp của đơn đó (số tiền, trạng thái). Không thêm ô xem riêng. Người ghi thay chưa xem lại được ảnh biên lai mình đã gửi (ghi nợ, không mở quyền xem ảnh ở bản này).
- Quản trị vẫn xem phiếu như hôm nay nhưng không ghi thay: giữ khuôn «quyền tiền không trao cho Quản trị» của ADR-0090.

**Đ3 — Ghi thay.** Route riêng `POST /api/orders/:id/khoan-nop-thay` (cổng văn phòng); route của đối tác `…/khoan-nop` không đổi một chữ. Khuôn khoản nộp theo đúng ADR-0182 Đ2 mục 4, 5:

- Người nộp ghi là **bên đặt của đơn**, người ghi là nhân viên bấm nút.
- Số «Khách đã trả đối tác» do **máy chủ tính** bằng phải thu còn lại của khách (đơn đã «Khách đã trả đủ» thì bằng 0); người dùng không sửa được, số trình duyệt gửi lên lệch thì lệnh bị từ chối và phải tải lại phiếu.
- Số đối tác đã chuyển không vượt trần nộp hiện có; ngày chuyển không sau hôm nay; **ảnh biên lai bắt buộc**, theo luật ảnh hiện có (loại tệp, cỡ, trần 20 ảnh mỗi giờ mỗi tài khoản).
- Khoản «Khách đã trả đối tác» do nhân viên không phải Kế toán ghi là **lời khai về bên kia** (ADR-0132 điều 1): có dấu chờ, chưa sinh dòng giữ hộ cho ai. Kế toán hoặc Quản trị hệ thống ghi thay thì khoản đó thành dòng giữ hộ ngay (ADR-0132 điều 3), như hôm nay.
- Khoản nộp vào trạng thái «Chờ Kế toán xác nhận». Nhật ký ghi một hành động riêng, nhãn dùng đúng chữ nút; không ghi số điện thoại, email, mã số thuế, không ghi khoá kho ảnh.

**Đ4 — Xác nhận một lần.** Kế toán hoặc Quản trị hệ thống, **khác người ghi**, bấm «Xác nhận đã nhận» một lần, kèm mã giao dịch ngân hàng và số thực chuyển như hôm nay. Máy ghi trong **một lô**, theo thứ tự: dấu «đã nhận» của lời khai ghi kèm chính khoản nộp đó, dòng giữ hộ bên đặt nợ Công ty đúng số lời khai, rồi dòng quyết toán của khoản nộp. Mọi câu của lô chỉ có hiệu lực khi khoản nộp còn chờ, nên hai Kế toán bấm cùng lúc thì chỉ một lệnh thành.

- Kế toán ghi thay thì cần một Kế toán khác xác nhận.
- **Từ chối:** bắt buộc lý do, không dòng sổ nào. Lời khai «Khách đã trả đối tác» vẫn giữ như một lời khai thường và chờ nút «Bên kia đã nhận» sẵn có.
- Lô xác nhận chỉ nhận lời khai ghi kèm chính khoản nộp đó. Lời khai khác của đơn (ai đó khai từ trước) vẫn chờ nút «Bên kia đã nhận»; thiếu số dư thì lệnh xác nhận trả câu «vượt số đang giữ» đang có và khoản vẫn chờ.
- Bên đặt của đơn bị đổi sau khi ghi thay: lệnh xác nhận bị từ chối bằng câu «Bên đặt của đơn đã đổi — từ chối khoản nộp này kèm lý do.», khoản vẫn chờ.

**Đ5 — Lớp cơ sở dữ liệu.** Thêm trigger `bil_agent_remittance_payer_is_booker`: người nộp của **mọi** khoản nộp phải là bên đặt của đơn lúc ghi (đọc qua view công bố `v_ord_order_booker`). Đường của đối tác vốn đã thoả luật này, nên trigger chỉ siết.

**Đ6 — Không đổi.** Cổng mở vé (ADR-0182 Đ2 mục 12 và nhánh của đơn văn phòng lập); Công ty «thu hộ tiền mặt» và «dư chờ hoàn»; chống ghi trùng của ADR-0182 Đ2 mục 13, nay phủ cả đường ghi thay: đơn còn khoản nộp chờ thì không ghi thêm khoản nộp, và Kế toán không ghi được quyết toán «nộp» bằng tay cho bên đặt đó. Bảng khoản nộp không đổi cấu trúc. Hàm `coPhieuNopTien` không nới: làm thay dùng một hàm thuần riêng (`lamThayBenDat`) cho cả máy chủ lẫn giao diện.

## Chữ trên màn

Theo mục 7 của bản thiết kế (chủ không chọn khác nên dùng phương án đứng đầu): nút **«Ghi đối tác đã chuyển tiền»**; dòng **«Khách đã trả đối tác X ₫»** (theo khuôn «Khách đã trả bạn» đang có). Nhãn nhật ký dùng lại đúng chữ nút. Chữ còn lại là chữ đang có: «Chờ Kế toán xác nhận», «Xác nhận đã nhận», «Khoản nộp», «bên đặt». Ảnh gửi đối tác là ảnh mã QR sẵn có của phiếu (nút «Lưu ảnh»: mã QR kèm số tiền và nội dung chuyển khoản bắt đầu «DL»); bản này không vẽ ảnh cả tờ phiếu.

## Đối chiếu

- **Theo Oracle:** mỗi lần đổi trạng thái là một lệnh có kiểm quyền, ghi một lô, cùng lô có dấu vết ai làm, lúc nào (Oracle 2); người khai và người duyệt là hai người (tách nhiệm vụ); quyền là ai × thao tác × phạm vi dữ liệu do máy chủ quyết (Oracle 4): «đơn mình lập hoặc được giao». Luật phải luôn đúng nằm cả ở cơ sở dữ liệu (Oracle 3): người nộp phải là bên đặt.
- **Theo MWG:** một sự thật (T1): khoản ghi thay nằm đúng bảng khoản nộp và đúng sổ đang có, không mở sổ thứ hai; chặn tại nguồn (T3): trigger; từng bước nhỏ (T4): bản này không đổi cổng vé, không đổi thu tiền mặt.
- **Kernel 18:** chạm dòng 4 (Quyền: một ô mới, thêm người xem phiếu) và dòng 13 (Sổ: không thêm loại dòng, chỉ thêm một lô ghép từ hai lô đang có). Tờ khai `docs/kernel-18.md` sửa trong cùng lần lưu thi công nếu dòng 4 đang kể ai xem phiếu, ai ghi khoản nộp.
- **Chọn:** dùng lại sổ và bảng khoản nộp, thêm đúng một ô quyền, một route, một trigger. Không lệch tiêu chí nào; không dùng trường mở rộng tự do (Hiến chương 5.2). Hợp quy mô Tour Đảo: không thành phần mới, không bảng mới.

## Phương án bị loại

- **Nới `coPhieuNopTien` cho nhân viên văn phòng:** hàm này còn là điều kiện của cổng mở vé và của route xem ảnh biên lai; nới nó là đổi cổng vé, trái lát E3.
- **Để Bán hàng ghi thẳng quyết toán «nộp»:** bỏ mất người duyệt thứ hai và ảnh biên lai.
- **Văn phòng ghi thay cả khi bên đặt đang có tài khoản:** một lần chuyển tiền có hai nơi ghi.
- **Thêm cột hay bảng nối giữa khoản nộp và lời khai ghi kèm:** không cần; hai dòng sinh trong cùng một lô, cùng đơn, cùng người ghi, cùng mốc thời gian, người thu là bên đặt. Bài kiểm ghim mốc chung này.

## Hệ quả

- **Một migration** (số kế tiếp lúc làm; ngày 8/12 là 0202): chỉ thêm trigger ở Đ5. Không đổi dòng dữ liệu nào.
- Thêm: một ô quyền; một route ghi; một hành động nhật ký; hai trường trong dữ liệu trả về của phiếu (người xem có ghi thay được không; số «Khách đã trả đối tác» sẽ được xác nhận cùng khoản nộp); một cờ ở chi tiết đơn để trang đơn hiện lối mở phiếu.
- **Trần cỡ gói trang Đơn hàng** (`src/goi-trang-nhe.test.ts`): gói này nhúng bảng quyền, nên ô quyền mới làm nó lớn thêm. Đo ngày 8/12: gói 128.830 byte, trần 128.934, còn dư 104 byte; ô mới ước chừng 70 đến 110 byte. Nếu vượt, xin nới trần **đúng bằng số đo, không quá 600 byte**; vượt 600 thì dừng và hỏi lại. Trang Chi tiết đơn không có trần byte.
- Sau khi bị từ chối, lời khai «Khách đã trả đối tác» vẫn nằm trên đơn. Lần ghi thay kế tiếp vì thế có số «Khách đã trả đối tác» bằng 0, và Kế toán phải bấm «Bên kia đã nhận» cho lời khai cũ trước khi xác nhận khoản nộp mới.
- Một nhân viên ghi thay nhiều đơn trong một giờ có thể chạm trần 20 ảnh mỗi giờ mỗi tài khoản (ghi nợ, chưa đổi trần).
- Bài kiểm, đỏ trước rồi xanh sau: luật thuần «ai làm thay»; trigger chặn người nộp khác bên đặt (quan sát chặn thật rồi ghi `docs/SO-HANG-RAO.md`); ghi thay 900.000 trên đơn 1.000.000 mức 10 % ra khoản chờ có người nộp là bên đặt; Bán hàng khác, Hướng dẫn viên, Thực tập, Quản trị, tài khoản lai: 403; bên đặt có tài khoản hoạt động: 403, ngưng tài khoản thì ghi được; Kế toán xác nhận một lần ra dòng giữ hộ 1.000.000, quyết toán 900.000, công nợ còn lại 0; hai Kế toán một xác nhận một từ chối cùng lúc không bao giờ để sót dấu «đã nhận» hay dòng giữ hộ khi khoản bị từ chối; e2e qua HTTP thật và kịch bản Chrome ở khổ 390 và 1280.
- Việc lớn (quyền, tiền, dữ liệu) nên có người kiểm độc lập, chỉ đọc, sau thi công.

## Hoàn tác

Phát hành lại bản trước. Trigger mới chỉ siết và đúng với cả mã cũ nên để nguyên. Khoản ghi thay đang chờ lúc hoàn tác thì Kế toán từ chối kèm lý do (màn Kế toán của bản trước vẫn xử lý được khoản nộp chờ). Khoản đã xác nhận ở lại trên sổ, đúng như một khoản nộp thường.

## Trang ghép ngắn (CLAUDE.md §9)

1. **Bảng chạm và loại thực thể:** `bil_agent_remittance` nay chứa thêm khoản nộp do **nhân viên văn phòng ghi thay** (người ghi không phải tài khoản của người nộp); người nộp vẫn luôn là bên đặt của đơn, nay có trigger ép. `bil_payment_receipt` và `bil_receipt_recon` nhận lời khai «bên đặt thu» ghi kèm khoản nộp, đúng loại dòng ADR-0132 đang có. `bil_posting`, `bil_debt_line`: không loại dòng mới. `audit_log`: một hành động mới.
2. **Bản đồ quyền:** thêm ô `dai-ly.nop.ghi-thay` (bảng ở Đ2). Không đổi ô nào đang có: `dai-ly.nop.ghi` vẫn chỉ tài khoản Đối tác là bên đặt; `dai-ly.nop.xac-nhan` vẫn chỉ Kế toán và Quản trị hệ thống; `dai-ly.nop.xem` (kèm ảnh biên lai) không mở thêm cho ai.
3. **Cổng canh cửa:** route ghi thay ở cổng văn phòng, trong thân hỏi ô mới với phạm vi đơn (người lập, người phụ trách, Bán hàng phụ trách), rồi hàm `lamThayBenDat` (không giữ quyền Đối tác; bên đặt không có tài khoản Đối tác hoạt động). Route phiếu `GET /api/orders/:id/cong-no-dai-ly`: người xem là «xem được như hôm nay» hoặc «làm thay được đơn này». **Chỗ ẩn / hiện đổi nghĩa:** lối mở phiếu ở trang Chi tiết đơn nay hiện thêm cho người làm thay được; trên phiếu, người đó thấy form với nút «Ghi đối tác đã chuyển tiền» và danh sách khoản nộp; ở màn Kế toán, khoản ghi thay đang chờ hiện thêm dòng «Khách đã trả đối tác X ₫» ngay trên nút «Xác nhận đã nhận». Máy chủ vẫn là nơi quyết ở mọi chỗ.

## Câu duyệt mẫu

«Duyệt ADR-0246; cho phép xây trên HC-5.19, có ghi lý do; nới trần gói trang Đơn hàng đúng số đo, tối đa 600 byte.»

Lý do gợi ý cho HC-5.19: migration chỉ thêm một trigger siết, không thêm bảng, không đổi dòng dữ liệu nào; phần cơ sở dữ liệu đã diễn tập khôi phục đạt ngày 3/12/2026.
