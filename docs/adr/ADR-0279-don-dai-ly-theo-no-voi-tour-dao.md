# ADR-0279 — Đơn đại lý theo số đại lý phải trả Tour Đảo: «Khách đã trả đủ» theo công nợ, Kế toán bấm được, cột «Còn thu» theo nợ

- **Trạng thái:** **accepted 2026-12-21** — chủ dự án bấm nút trả lời ở khung bước tiếp theo, nguyên văn: «Duyệt, mọi vai», trả lời câu «Bạn duyệt ADR-0279 với cột «Còn thu» mở cho mọi vai chứ?» (lựa chọn kia là «Duyệt, bản hẹp»). Lời trình ngay trước đó nêu rõ duyệt là đồng ý năm điều: Đ1; Đ2; Đ3 theo «mọi vai» (Đ3 mục 3, nới quyền xem cho Bán hàng, Hướng dẫn viên, Thực tập) hoặc «bản hẹp»; hai câu chữ theo cột «Khuyến nghị»; cho phép xây trên HC-5.19. Chủ không gõ nguyên câu duyệt mẫu; người chép ghi đúng như trên. Bản được duyệt là bản 2 (AI soạn 2026-12-21, sau một vòng kiểm độc lập chỉ đọc cùng ngày). Đặc tả đã duyệt: `docs/superpowers/specs/2026-12-21-khach-da-tra-du-don-dai-ly-theo-gia-dai-ly.md` (chủ 21/12/2026, nguyên văn: «Duyệt, 1a 2a 3a»).
- **Ngày:** 2026-12-21.
- **Nguồn (chủ dự án, 21/12/2026, nguyên văn):** «khách đã trả đủ, ở đây chúng ta chỉ quan tâm đến số tiền Đối tác phải thanh toán (tùy theo cấp độ đại lý) cho công ty Tour đảo thôi, còn phần biên lai và số tiền khách lẻ phải trả cho đối tác thì không phải là vấn đề quan tâm ( nền tảng hỗ trợ đối tác lập biên lai để cấp cho khách thôi)»; «Kế toán cũng bấm được Xác nhận khách đã trả đủ, 6 - làm luôn việc hiển thị cột Còn thu ở tất cả các vai đều là phần công nợ còn lại của đại lý với công ty Tour đảo (hiện tại mới chỉ ở vai kế toán là hiển thị đúng)».
- **Loại:** việc lớn (tiền, quyền). **Cửa:** hai chiều về hành vi (không migration, không cột mới; gỡ luật là về hành vi cũ). Khoản thu máy đã ghi theo Đ1 thì ở lại sổ; đó là số đúng thực tế theo lời chủ «khách đã trả đủ».
- **Quan hệ với ADR cũ:**
  - **Bổ sung** ADR-0182 Đ2 mục 9: giữ nguyên cách ghi sổ (b1); thêm một đường nữa ghi dòng «khách đã trả đại lý», ở bước «Khách đã trả đủ». Đ1 (công thức công nợ) không đổi.
  - **Sửa một phần** ADR-0025 đ2 (ai bấm): ô `order.handover` của Kế toán từ `none` thành `any`. Chú thích ở bảng quyền ghi đây là lựa chọn A của chủ ngày 30/9 («Bán hàng, Kế toán không»).
  - **Ngoại lệ có tên** của ADR-0132 điều 1, 3: dòng do máy tự ghi theo Đ1 không phải «lời khai bên kia», không chờ Kế toán bấm «Bên kia đã nhận».
  - **Ngoại lệ có tên** của ADR-0178 Đ1 mục 2 (đơn mang dấu Tắt chỉ nhận người thu là người lập đơn): dòng do máy tự ghi theo Đ1 được miễn (Đ1 mục 6).
  - **Mở rộng** ADR-0226 Đ1 (ai thấy số nợ) từ Kế toán thuần sang các tài khoản nêu ở Đ3; Đ3–Đ7 của ADR-0226 giữ cho Kế toán thuần. **Nới** ADR-0182 Đ3 (ai xem số công nợ của đơn): xem Đ3 mục 3.
  - **Giữ:** ADR-0079 (dòng thương mại lúc «Đã giao»), ADR-0120 (khoản đang đối chiếu chặn bước), luật cọc trả sau còn ở tay đại lý (chủ chốt 12/11, ADR-0173 Đ3.1 áp cho ô cọc của ADR-0197). Câu của đơn trả sau còn nợ (ADR-0168 Đ3 mục 2) đổi số đọc theo Đ1 mục 9.
- **Xây trên lỗ đang hở: HC-5.19** (chủ đã chấp nhận rủi ro 22/11/2026; cần lời cho phép kèm câu duyệt). Lý do người soạn ghi: không migration, không sửa dữ liệu có sẵn. Không chạm HC-4.2 (không phải bút toán điều chỉnh).

## Bối cảnh
Bước «Khách đã trả đủ» so khoản thu với giá bán lẻ (hệ quả của cách (b1), ADR-0182 Đ2 mục 9, lỗi C1). Văn phòng lại ghi số đại lý chuyển về, tức giá đại lý. Ngày 21/12, người soạn đọc trên bản chạy thật (chỉ đọc): 9 trên 9 đơn đang mở có Công nợ còn lại ≤ 0 mà vẫn bị chặn ở «Còn thiếu …» / «Đơn trả sau còn nợ … chờ đối tác thanh toán», số báo đúng bằng phần hoa hồng. Kế toán không bấm được bước này. Cột «Còn thu» hiện số nợ đại lý với Kế toán thuần, hiện số bán lẻ với mọi tài khoản khác.

## Quyết định

### Đ1 — Đơn đại lý qua «Khách đã trả đủ» theo Công nợ còn lại
1. **Đơn nào:** đơn đại lý theo ADR-0182 Đ1 mục 1, đã xác nhận, Trả trước lẫn Trả sau (chủ chọn 1a). Đơn khác giữ luật cũ.
2. **Điều kiện tiền:** thay «phải thu bán lẻ còn lại > 0 thì chặn» bằng «**Công nợ còn lại > 0 thì chặn**». Công nợ đọc từ đúng hàm «Công nợ đại lý» (ADR-0182 Đ1 mục 9), không viết công thức thứ hai. Công nợ âm (Tour Đảo nợ lại đại lý) **không chặn** (chủ chọn 2a).
3. **Mọi điều kiện khác giữ nguyên**, theo đúng thứ tự hôm nay: chưa tới ngày đi, thiếu hoa hồng / nhà cung cấp, khoản đang chờ đối chiếu, tiền chưa rõ người thu, cọc trả sau còn ở tay đại lý, khách trả dư.
4. **Máy tự ghi phần chênh, bằng một đường ghi MỚI.** Khi bấm, nếu phải thu bán lẻ còn lại là X > 0, máy chủ tự thêm **một khoản thu X** (người thu là bên đặt, hình thức «Khác») vào cùng **một lô** với bước «Khách đã trả đủ»; một câu hỏng thì không ghi gì. Hôm nay mã **cấm** đúng việc này: khoản «khách trả đại lý» ghi kèm bước «Khách đã trả đủ» bị từ chối với câu «Ghi khoản khách trả cho đại lý / tại quầy trước, chờ Kế toán xác nhận rồi mới bấm…». ADR này mở một nhánh riêng **chỉ cho khoản do máy ghi**; khoản người dùng tự nhập kèm vẫn bị cấm như cũ. Lệnh có kèm khoản thu của người bấm thì đi luật cũ (so với giá bán lẻ), máy không ghi X. Đơn không có bên đặt được hưởng thì giữ luật cũ.
5. **Ngoại lệ ADR-0132.** Khoản ở mục 4 sinh dòng giữ hộ ngay trên bên đặt, dù người bấm là ai, không mang dấu chờ. Lý do: ADR-0132 chặn việc nhân viên khai khống để đặt nợ lên đối tác; ở đây cùng lô có dòng hoa hồng, nên số dư của đại lý ở đơn sau bước bằng đúng Công nợ còn lại lúc ghi. Máy chỉ ghi khi mã đọc thấy Công nợ còn lại ≤ 0.
6. **Ngoại lệ ADR-0178 Đ1 mục 2.** Khoản ở mục 4 được miễn cổng «đơn mang dấu Tắt chỉ nhận người thu là người lập đơn». Lý do: công tắc ấy để Công ty không nhận tiền khách của đơn đối tác; khoản máy ghi là tiền khách trả **đại lý**, đúng ý công tắc. Không miễn thì đơn văn phòng lập giùm đại lý sẽ kẹt khi công tắc Tắt.
7. **Số do máy chủ tính.** Trình duyệt gửi lại số X đã hiện trong hộp hỏi; lệch thì trả 409 «tải lại», không nhận số người dùng tự gõ (khuôn của khoản nộp).
8. **Lớp cơ sở dữ liệu không đổi, và không canh điều kiện mới.** Trigger «đã giao phải thu đủ» vẫn canh đã thu = phải thu bán lẻ (đúng, vì máy đã ghi X); trigger đối chiếu không chặn vì khoản máy ghi không mang dấu chờ. Điều kiện «Công nợ còn lại ≤ 0» **chỉ canh ở mã**, ngay trước lô. Khe còn lại: khoản nộp bị huỷ đúng giữa lúc đọc và lúc ghi thì bước vẫn qua, sổ khi đó hiện đúng số đại lý còn nợ. Người soạn đề nghị chấp nhận khe này, vì khoản nộp đã xác nhận chỉ huỷ được qua yêu cầu điều chỉnh có người thứ hai duyệt (ADR-0182 Đ2 mục 10).
9. **Câu báo:** đơn đại lý bị chặn vì tiền thì câu nói số **Công nợ còn lại**, không nói số bán lẻ (chữ ở bảng dưới).

### Đ2 — Kế toán bấm được «Xác nhận khách đã trả đủ»
1. Ô `order.handover`: Kế toán `none` → `any`, cho mọi đơn (ô quyền không chia theo loại đơn). Các ô khác giữ: Hướng dẫn viên `assigned`, Quản trị, Quản trị hệ thống `any`; Bán hàng, Thực tập, Đối tác `none`.
2. Kế toán một mình bấm được cả «Khách đã trả đủ» lẫn «Hoàn thành». Nhật ký ghi từng lần bấm. Khoản máy ghi theo Đ1 mang tên người bấm và nhận dấu «tự ghi đơn mình lập» như mọi khoản thu khác. **Không** thêm bước soát riêng, không đưa ô này vào nhóm «ghi tiền» của ADR-0187 Đ3 (người soạn tự quyết, chủ bác được).
3. Giao diện không tự suy quyền: nút hiện theo cờ máy chủ gửi (`quyenGiao`), nên chỉ đổi bảng quyền.

### Đ3 — Cột «Còn thu» của đơn đại lý hiện Công nợ còn lại
1. **Màn:** dòng đơn ở danh sách **Đơn hàng** và ở **Trang chủ**. Số, dấu và nhãn như Kế toán đang thấy (ADR-0226 Đ4, Đ5): «Đối tác nợ Tour Đảo», «Tour Đảo cần trả lại đối tác», phần xổ «Tour Đảo đã thu hộ tiền mặt».
2. **Ai:** (a) tài khoản nhân viên có cả ô xem tiền (`money.view`) lẫn ô xem hoa hồng (`order.terms.view`) trong phạm vi đơn đó; (b) tài khoản Đối tác, đúng những đơn họ mở được Phiếu công nợ hôm nay (`xemDuocPhieuCongNo`, ADR-0271 Đ2). Ai không thuộc (a), (b) nhận phản hồi như cũ. Tài khoản lai mã nội bộ + Đối tác đi đường cũ (ADR-0226 Đ1).
3. **Có người thấy thêm số mới — chủ cần biết khi duyệt.** Công nợ còn lại = giá đại lý − số Tour Đảo đã nhận. Vế sau (khoản đại lý đã nộp, Kế toán đã xác nhận) hôm nay chỉ Kế toán, Quản trị, Quản trị hệ thống xem được (ô `credit.limit.view`), cộng Bán hàng ở đơn mình lập hoặc phụ trách khi làm thay đối tác (ADR-0246 Đ2). Theo (a), **Bán hàng (mọi đơn), Hướng dẫn viên (đơn đang phụ trách), Thực tập (đơn của mình)** sẽ thấy «đại lý còn nợ Tour Đảo bao nhiêu ở đơn này». Đây là nới quyền xem, làm theo lời chủ «ở tất cả các vai». Ô `order.terms.view` từ nay bao cả số này ở danh sách; không thêm ô mới. Đối tác không thấy thêm gì ngoài đơn đã mở được phiếu.
4. **Đơn chưa xác nhận, đã huỷ:** không có số nợ, cột để trống (ADR-0226 Đ6).
5. **Màn «Việc của tôi»** giữ số khách còn phải trả và câu nhắc thu lúc check-in (chủ chọn 3a); màn này xin riêng số bán lẻ. Kế toán thuần ở màn này giữ như hôm nay (máy chủ không gửi số bán lẻ của đơn đại lý, ADR-0226 Đ3).
6. **Không đổi lần này:** cột «Tổng», khối tiền ở trang chi tiết đơn, ô tổng «Còn thiếu tiền» ở Trang chủ (xem «Hệ quả»).

## Chữ chờ chủ chọn (Hiến chương 5.27, ADR-0167)
| Chỗ | Khuyến nghị | Phương án khác |
|---|---|---|
| Câu chặn khi đại lý chưa trả đủ (Đ1 mục 9) | «Đối tác còn nợ Tour Đảo 700.000 ₫ — chờ đối tác thanh toán.» | «Đối tác chưa trả đủ cho Tour Đảo, còn 700.000 ₫.» |
| Câu thêm trong hộp hỏi lại khi X > 0 (Đ1 mục 4) | «Máy sẽ ghi khách đã trả đối tác 300.000 ₫.» | «Phần 300.000 ₫ còn lại được ghi là khách đã trả đối tác.» |

## Trang ghép (CLAUDE.md §9) — ba quyết định chạm tiền / quyền, đúng trần 3
- **Dữ liệu chạm tới:** không bảng, không cột, không migration. Đ1 thêm dòng vào bảng khoản thu và dòng giữ hộ của `billing`, trong lô «Đã giao», bằng **một nhánh ghi mới** (hai chỗ mã chạm sổ: nhánh người thu bên đặt ở bước này, và bỏ dấu chờ cho khoản máy ghi).
- **Hợp đồng đổi:** `POST /api/orders/:id/delivered` nhận thêm số X trình duyệt đã thấy; `GET /api/orders/:id/payments` trả thêm số X; `POST /api/ledger/balances` nhận thêm dấu «xin số bán lẻ» (chỉ «Việc của tôi» gửi; Kế toán thuần gửi cũng không được số bán lẻ) và trả số nợ cho thêm người xem.
- **Bản đồ quyền:** đổi giá trị đúng **một ô** (`order.handover`, cột Kế toán). Không thêm ô. **Đổi nghĩa một ô:** `order.terms.view` nay bao cả Công nợ còn lại của đơn ở danh sách (Đ3 mục 3).
- **Loại tài khoản × điều đổi:**

| Tài khoản | Bấm «Khách đã trả đủ» | «Còn thu» ở Đơn hàng, Trang chủ (đơn đại lý) | «Việc của tôi» |
|---|---|---|---|
| Kế toán thuần | **được (mới)** | số nợ (như cũ) | như cũ (không có số bán lẻ) |
| Quản trị, Quản trị hệ thống | được (như cũ) | **số nợ (mới)**; số này họ đã xem được ở phiếu | bán lẻ (như cũ) |
| Bán hàng, Quản lý bán hàng | không (như cũ) | **số nợ (mới, nới quyền xem)** ở mọi đơn | bán lẻ (như cũ) |
| Thực tập | không (như cũ) | **số nợ (mới, nới quyền xem)** ở đơn của mình | bán lẻ (như cũ) |
| Hướng dẫn viên | được với đơn đang phụ trách (như cũ) | **số nợ (mới, nới quyền xem)** ở đơn đang phụ trách | bán lẻ (như cũ) |
| Đối tác | không (như cũ) | **số nợ (mới)** ở đơn mở được phiếu | không đổi |
| Tài khoản lai mã nội bộ + Đối tác | theo ô quyền | như cũ | như cũ |

- **Cổng canh cửa nào:** (1) `POST /api/orders/:id/delivered`: hỏi `order.handover` trước, rồi luật Đ1; (2) `GET /api/orders/:id/payments`: cờ `quyenGiao`, `coTheGiao`, lý do chặn và số X do máy chủ tính; (3) `POST /api/ledger/balances`: lọc `order.view`, `money.view` như cũ rồi mới chọn số gửi theo Đ3; (4) giao diện: nút ở trang đơn theo cờ máy chủ, hộp hỏi lại thêm một câu; dòng đơn ở Đơn hàng, Trang chủ vẽ đúng trường máy chủ gửi; «Việc của tôi» xin số bán lẻ.

## Phương án đã loại
- **Đổi cách ghi sổ sang (b2)** (sổ ghi thẳng theo công nợ, không cần dòng «khách đã trả đại lý»): chủ đã loại 12/11; phải đổi cổng vé, cổng huỷ, ân hạn, nhắc nợ và dòng hoa hồng.
- **Dạy người ghi nhập đủ giá bán lẻ:** đúng luật hôm nay nhưng 9/9 đơn cho thấy không ai làm theo; và chủ nói số khách trả đại lý không phải điều cần theo dõi.
- **Khoản máy ghi vẫn chờ Kế toán «Bên kia đã nhận»:** người không phải Kế toán bấm thì đơn lại kẹt thêm một bước, trong khi khoản nộp của đại lý đã được Kế toán xác nhận rồi.
- **Đ3 chỉ cho vai đã mở được phiếu công nợ** (Kế toán, Quản trị, Quản trị hệ thống, người làm thay, đại lý chủ đơn): không nới quyền xem, nhưng Bán hàng, Hướng dẫn viên, Thực tập vẫn thấy số bán lẻ, trái lời chủ «ở tất cả các vai». Chủ muốn hẹp lại thì chọn phương án này khi duyệt.

## Hệ quả chủ cần biết
- Kế toán không còn cần người thứ hai để đưa đơn tới «Hoàn thành».
- Bán hàng, Hướng dẫn viên, Thực tập biết đại lý còn nợ Tour Đảo bao nhiêu ở đơn họ xem được (Đ3 mục 3).
- Ô tổng «Còn thiếu tiền» ở Trang chủ của các vai không phải Kế toán vẫn cộng theo giá bán lẻ, nên có thể không khớp các dòng đơn bên dưới. Ghi `docs/BACKLOG.md` mục 89 để chủ quyết sau.
- Sổ sẽ có khoản thu do máy ghi, người ghi trên nhật ký là người bấm bước. Nếu thực tế khách chưa trả đại lý thì số này sai với thực tế giữa khách và đại lý, nhưng không sai với Tour Đảo.
- Gói trang Đơn hàng, Trang chủ có thể lớn thêm vài chục byte; vượt trần thì hỏi chủ trước khi nới.

## Đối chiếu
- **Theo Oracle:** mỗi số tiền một hàm (Oracle 1); đổi trạng thái qua một lệnh có kiểm luật, một lô ghi, có nhật ký (Oracle 2); luật luôn đúng nên nằm cả ở cơ sở dữ liệu (Oracle 3): Đ1 mục 8 lệch điểm này, điều kiện mới chỉ ở mã; quyền do máy chủ quyết theo một bản đồ (Oracle 4). Oracle muốn tách người ghi và người chốt: Đ2 lệch điểm này.
- **Theo MWG:** không thêm loại dòng sổ, không dựng lại (b2); đúng quy mô một Kế toán.
- **Kernel 18:** chạm dòng 4 (quyền), 9 (luồng, giữ, duyệt), 13 (hình chiếu tiền); tờ khai không phải sửa.
- **Chọn:** sửa điều kiện của bước và số máy chủ gửi, giữ nguyên mô hình sổ. Ba chỗ lệch có chủ ý: Đ1 mục 8 (luật ở mã), Đ2 (một người hai bước), Đ3 mục 3 (nới quyền xem) — đều nêu ở «Hệ quả» để chủ quyết.

## Tiêu chí nghiệm thu (viết trước khi làm; bài kiểm cạnh luật, e2e trên API thật)
1. Đơn 2.000.000 ₫, hoa hồng 300.000 ₫, đại lý đã giữ hộ rồi nộp đủ 1.700.000 ₫ (Kế toán đã xác nhận) ⇒ không còn lý do chặn; bấm ⇒ đã thu 2.000.000 ₫, đúng một khoản thu mới 300.000 ₫ người thu là bên đặt, không dấu chờ; số dư của đại lý ở đơn = 0; nhật ký có cả hai dòng.
2. Cũng đơn đó, nhưng khoản thu mới ghi 1.000.000 ₫ (đại lý giữ hộ rồi nộp đủ 1.000.000 ₫, Kế toán đã xác nhận) ⇒ Công nợ còn lại 700.000 ₫ ⇒ 409, câu chứa 700.000 ₫; không ghi dòng nào.
3. Đơn có giảm giá: thành tiền 1.300.000 ₫, giảm 50.000 ₫, hoa hồng 605.000 ₫, giá đại lý 695.000 ₫ đã nộp ⇒ máy ghi 555.000 ₫; số dư của đại lý ở đơn = 0.
4. Công nợ còn lại −10.000 ₫ ⇒ bấm được; sau bước, sổ ghi Tour Đảo nợ đại lý 10.000 ₫.
5. Đơn không phải đơn đại lý ⇒ mọi kết quả như hôm nay. Người dùng tự gửi khoản «khách trả đại lý» kèm bước ⇒ vẫn bị từ chối như hôm nay.
6. Quyền: Kế toán bấm được; Bán hàng, Thực tập, Đối tác nhận 403; bài ghim từng ô quyền đổi đúng một ô.
7. Người bấm là Quản trị hoặc Hướng dẫn viên đang phụ trách ⇒ khoản máy ghi vẫn sinh giữ hộ ngay (Đ1 mục 5).
8. Trình duyệt gửi số X cũ ⇒ 409 «tải lại», không ghi gì.
9. Đơn văn phòng lập giùm đại lý, mang dấu Tắt của ADR-0178 ⇒ vẫn bấm được (Đ1 mục 6).
10. `balances`: Bán hàng xem đơn ở mục 2 nhận số nợ 700.000 ₫ và không nhận số bán lẻ của đơn đó; «Việc của tôi» vẫn nhận 1.000.000 ₫; Đối tác chủ đơn nhận số nợ đơn mình, Đối tác khác không nhận gì; bài «số lạ thương mại» xanh mà không nới danh sách miễn.
11. Quan sát chặn thật (P16): bỏ cố ý điều kiện «Công nợ còn lại ≤ 0» ở Đ1 mục 5 ⇒ bài 2 đỏ ⇒ hoàn nguyên.

## Vòng kiểm và điều chưa kiểm
- **Kiểm độc lập chỉ đọc 21/12** (đọc mã tại lần lưu `ac04ace29`, không chạy bộ kiểm): tính tay các ca 1–4 ra đúng; không trigger nào chặn lô; bảng quyền trích đúng. Bản 1 có hai câu sai sự thật, đã sửa ở bản này: «không ai thấy thêm số mới» (nay là Đ3 mục 3) và «dùng đường ghi sẵn có» (nay là Đ1 mục 4). Bổ sung theo vòng kiểm: Đ1 mục 6, mục 8; Đ2 mục 2; dòng hợp đồng ở trang ghép.
- **Chưa kiểm:** chưa chạy mã cho ca cọc trả sau còn ở tay đại lý và ca có phí đưa đón trong công nợ; hai ca này phải có bài kiểm riêng lúc thi công. Tiêu chí 4 mới tính tay, chưa quan sát.
