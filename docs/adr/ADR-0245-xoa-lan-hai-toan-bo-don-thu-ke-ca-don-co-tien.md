# ADR-0245 — Xoá lần hai toàn bộ đơn hàng thử, kể cả đơn đã có tiền

- **Trạng thái:** **accepted** 2026-12-08 — chủ dự án gõ trong khung trò chuyện, nguyên văn: *«Duyệt ADR-0245. Tôi xác nhận mọi đơn đang có trên bản chạy thật là đơn thử, chưa có đơn thật và tiền thật. Cho phép xây trên HC-5.19, có ghi lý do. Cho phép xóa mọi thứ, kể cả mức hoa hồng, đại lý.....»*. Lời yêu cầu ban đầu cùng ngày, nguyên văn: *«ra 1 quyết định mới xóa toàn bộ đơn hàng, kể cả lien quan đến tiền để đưa dữ liệu đơn hàng về 0»*. Bản trình duyệt đã qua một vòng kiểm độc lập chỉ đọc trên lần lưu `d16f5b9f7` (đạt có điều kiện) và sửa theo bảy điểm vòng đó nêu. Chưa có tệp xoá, chưa chạy lệnh nào.
- **Cách hiểu câu cuối của lời duyệt** (người chép ghi; chủ chưa nói rõ hơn): «kể cả mức hoa hồng, đại lý» là đổi điều 1 ở mục «Ba điều đã chốt» thành **xoá cả mức hoa hồng, cấp độ đại lý và gán cấp**, đúng phạm vi ADR-0158 Đ1 mục 5; phần này ghi ở Đ1 mục 7. Chữ «mọi thứ» và dấu «.....» **không được hiểu rộng hơn**: hồ sơ đại lý, đối tác, khách, tài khoản, dịch vụ và giá, kho vé chưa cấp vẫn thuộc phần giữ lại ở Đ2. Chủ muốn xoá rộng hơn thì cần một quyết định mới.
- **Loại:** việc lớn (dữ liệu, tiền). **Cửa một chiều.** Đường quay lại là điểm khôi phục Time Travel của D1 và bản sao lưu lấy ngay trước khi chạy (Đ3).
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt này: 1.**
- **Xây trên lỗ đang hở: HC-5.19** (sao lưu và khôi phục thử, `docs/quyen-hoan.json`). Phần cơ sở dữ liệu đã diễn tập khôi phục đạt ngày 3/12; còn hở: thời hạn giữ thật của Time Travel chưa đọc được, sáu kho tệp chưa sao lưu. Lý do cho phép: việc này chỉ xoá dữ liệu thử, không thêm bảng, route hay quyền; Đ3 bắt buộc lấy bản sao lưu ngay trước khi chạy và chạy thử tệp xoá trên chính bản sao lưu đó. Chủ cho phép 8/12; khoá `xay_tren_cho_phep_adr_0245` đã ghi ở sổ hạn. `HC-4.2` (bút toán điều chỉnh chưa có người duyệt riêng): không chạm.
- **Quan hệ với quyết định khác:**
  - [ADR-0158](ADR-0158-xoa-mot-lan-du-lieu-thu-truoc-khi-dung-that.md) (xoá lần một, 2/11) là hồ sơ đã đóng và tự ghi «không phải tiền lệ», nên lần này cần quyết định riêng. Cách làm ở Đ3 lấy lại cách của ADR-0158.
  - ADR-0238, ADR-0240, ADR-0244 (nút «Xoá» đưa bản ghi vào «Dữ liệu đã xoá») giữ nguyên.
  - ADR-0239 (lệnh xoá vĩnh viễn trong Nền tảng, đang chờ sửa Hiến pháp) giữ nguyên. Lời chủ chọn 1/12 «không xoá vĩnh viễn bản ghi có tiền» áp cho lệnh đó, trên dữ liệu thật, và vẫn nguyên. Quyết định này là đường khác: một lần, ngoài Nền tảng, chỉ cho dữ liệu thử; nó xoá cả đơn có tiền theo lời chủ 8/12. Nó không mở nút, route hay quyền nào.
- **Quan hệ với luật:** quyết định này chạm **hai** điều cấm mà Hiến pháp mục 5.8 xếp vào hạng không ai bẻ được, kể cả chủ dự án.
  - **N5** (cấm phá bất biến dữ liệu, «áp trên dữ liệu đã phát hành»), cùng Hiến chương 5.5 và `CLAUDE.md` §7 (không xoá cứng).
  - **N6** (cấm bỏ qua một cổng kiểm soát để đi nhanh): tệp xoá tạm gỡ các trigger chặn xoá của đúng các bảng ở Đ1 trong lúc chạy, rồi đặt lại nguyên văn ở cuối tệp.

  Quyết định này không sửa, không nới chữ nào của các điều đó. Nó chỉ đứng được theo một cách đọc: các điều cấm và trigger ấy sinh ra để giữ dữ liệu thật, còn đây là dọn dữ liệu thử trước ngày dùng thật (tiền đề Đ0), làm một lần, có hồ sơ, và sau khi chạy mọi trigger trở lại nguyên văn, có bài kiểm so. ADR-0158 đã được duyệt theo cùng cách đọc. **Cách đọc này là của người soạn; Hiến pháp không có câu nào nói thẳng.** Chủ duyệt tức là chủ nhận cách đọc đó.

## Bối cảnh

Sau lần xoá 2/11, đơn thử tiếp tục được lập trong lúc xây và thử các bản 2.6x tới 3.80 (vé, phí đưa đón, Trả sau, xoá nhiều đơn…). Nút «Xoá» của Nền tảng chỉ đưa đơn vào «Dữ liệu đã xoá», dòng vẫn còn trong cơ sở dữ liệu; đơn có tiền, còn vé hoặc còn khách trên chuyến còn bị các điều kiện chặn. Chủ muốn số đơn về 0. Số đơn, phiếu thu, chuyến, vé đã cấp hiện có: **chưa đếm** (AI không được đọc D1 production; chủ đếm bằng lệnh AI đưa ở bước thi công).

## Đ0 — Tiền đề, chủ đã xác nhận trong câu duyệt

**Mọi đơn đang có trên bản chạy thật là đơn thử: chưa có đơn nào của khách thật, chưa có khoản tiền nào thật.** Chủ xác nhận điều này trong câu duyệt 8/12 (dòng Trạng thái). AI không tự kiểm được tiền đề này, và chốt chặn ở Đ3 cũng không kiểm được: nó chỉ bắt số đếm tăng, không phân biệt đơn thật với đơn thử. Vì đối tác bên ngoài đã đăng ký và lập đơn được, Đ3 điều 1 đưa chủ một danh sách để tự rà lại trước khi chạy.

- Tiền đề đúng: đây là dọn dữ liệu thử trước ngày dùng thật, cùng loại với ADR-0158.
- Tiền đề sai, dù chỉ một đơn thật: quyết định này **không áp được**. Đơn thật là dữ liệu đã phát hành; xoá nó là điều Hiến pháp cấm tuyệt đối, một ADR không mở được. Đề xuất sửa Hiến pháp đang chờ (chủ duyệt tạm 2/12, chưa phê chuẩn; dự án còn ghim Hiến pháp v2.3.0) cũng không mở đường cho việc này: điều kiện (5) của phần Ranh giới không cho xoá sổ, bút toán, chứng từ kế toán khi chưa hết hạn lưu giữ.

## Đ1 — Phần bị xoá

Xoá toàn bộ dòng của các nhóm sau, không lọc theo trạng thái hay theo tiền:

1. **Đơn và phần gắn đơn**, ở mọi trạng thái: nháp, chờ xác nhận, đã xác nhận, đã giao, hoàn thành, đã huỷ, và đơn đang nằm trong «Dữ liệu đã xoá». Gồm dòng dịch vụ, dòng tiền, điều chỉnh tiền, hành khách, lượt đưa đón, yêu cầu xác nhận, lý do huỷ, điều khoản đã chụp, hình thức «Trả lúc check-in», nháp chờ người quản lý, dòng «đã xoá» của đơn, phân công, sổ Nhận / Từ chối, lời mời và người phụ trách bán hàng.
2. **Sổ tiền gắn đơn:** phiếu thu, phiếu sổ và dòng công nợ, bút toán, duyệt cọc, hoàn tiền, đối chiếu ngân hàng, khoản nộp của đại lý, chuỗi phân định trách nhiệm, yêu cầu điều chỉnh, dòng ảnh biên lai, sổ tin nhắc Trả sau. Xoá cả dòng không gắn đơn của chính các bảng sổ này, vì sổ không còn nghĩa khi mất một phần (như ADR-0158). Phần không gắn đơn đó là **công nợ của chuyến xe**, tức tiền thuê xe phải trả đối tác. Riêng sổ soát «tự ghi» chỉ xoá dòng đi theo nhật ký bị xoá.
3. **Chuyến xe** và mọi bảng con, gồm cả **chi phí chuyến**. Không giữ được: chuyến trỏ tới khách và lượt đưa đón của đơn bằng mã, đơn mất thì chuyến trỏ vào chỗ trống.
4. **Vé đã cấp:** phân bổ, lần giao, đường dẫn khách, lượt quét. Vé đang cấp cho đơn (kể cả vé đã mở, đã quét) chuyển sang huỷ, **không về kho**; vé đã mở ảnh được ghi dấu mở trước khi xoá phân bổ nên không nhập lại được (như ADR-0158 Đ1 mục 4).
5. **Ảnh bàn giao** gắn đơn và sổ yêu cầu xoá ảnh, kể cả các dòng ghi việc đã làm theo yêu cầu của người có ảnh.
6. **Nhật ký:** chỉ các dòng có mã đơn và các dòng đi đôi với sự kiện chuyến (`R-VC-6`). Nhật ký khác giữ nguyên, kể cả dòng về mức hoa hồng và cấp đã xoá.
7. **Hoa hồng và cấp (chủ thêm khi duyệt 8/12):** mọi mức hoa hồng, cấp độ đại lý, gán cấp theo loại hồ sơ và theo từng hồ sơ, kể cả mức và cấp đang nằm trong «Dữ liệu đã xoá». Ba cấu hình trỏ tới cấp bị xoá theo: «Cấp cho đối tác tự đăng ký», mức giảm phí đưa đón theo cấp, số gợi ý Trả sau theo cấp.

Vé hỗ trợ (Góp ý / Báo lỗi) giữ lại, chỉ bỏ liên kết và mã đơn.

## Đ2 — Phần giữ lại

Tài khoản, quyền, vai trò; hồ sơ khách, đối tác, đại lý, nhà cung cấp, **kể cả hồ sơ khách do đơn thử tạo ra**; phiếu đăng ký đối tác; danh mục dịch vụ và giá; chương trình phí đưa đón (trừ mức giảm theo cấp); cài đặt Trả sau và hạn mức của từng đối tác (trừ số gợi ý theo cấp); điều khoản nhà cung cấp; xe, tài xế, tuyến, giá thuê xe; địa điểm; lô vé và vé chưa cấp; «Dữ liệu đã xoá» của hồ sơ, tài khoản, dịch vụ; nhật ký không gắn đơn; **tháng đã khoá sổ** (vẫn không ghi được vào tháng đã khoá); mọi cài đặt và công tắc.

## Đ3 — Cách làm

Giữ cách của ADR-0158:

- Tệp xoá **nằm ngoài `migrations/`**, có cấu hình riêng, không lọt vào bộ kiểm hay lần triển khai nào. Chỉ chủ chạy, theo hướng dẫn từng bước. AI không chạy lệnh nào lên production (`CLAUDE.md` §8).
- Tệp do máy sinh từ lược đồ thật lúc sinh, không viết tay danh sách bảng. Trigger chặn xoá của đúng các bảng ở Đ1 được gỡ rồi đặt lại nguyên văn trong cùng tệp; một bài kiểm so toàn bộ trigger, bảng, view trước và sau, phải giống hệt.
- **Chốt chặn:** tệp dừng trước mọi câu xoá nếu số đơn, phiếu thu, chuyến, vé đã cấp, mức hoa hồng hay cấp lớn hơn số chủ đã đếm.
- Chủ lấy điểm khôi phục trước khi chạy và chạy `audit-invariants --db remote` sau khi chạy.

Thêm bốn điều so với lần một:

1. **Rà đơn thật trước khi đếm.** Bước chuẩn bị đưa chủ một lệnh chỉ đọc, liệt kê đơn theo bên đặt và người lập (không in số điện thoại), để chủ tự rà còn đơn nào là thật không.
2. **Bật chế độ bảo trì trước khi đếm**, giữ tới khi kiểm xong. Bảo trì chặn mọi tài khoản **trừ Quản trị hệ thống**; việc định kỳ của máy và đường mở vé công khai vẫn chạy. Lớp bảo vệ thật là chốt chặn theo số đếm. Tài khoản Quản trị hệ thống đừng lập đơn, ghi sổ, thêm mức hoa hồng hay cấp từ lúc đếm tới lúc chạy.
3. **Sao lưu ngay trước khi chạy** bằng `scripts/sao-luu.mjs`, giữ tệp. Tệp xoá phải chạy thử trên một bản dựng lại từ chính bản sao lưu đó và qua `audit-invariants --strict`, rồi mới chạy thật. Kịch bản diễn tập hiện có xoá bản dựng ngay sau khi soát, nên **đây là việc mới của bước thi công, chưa có lệnh sẵn**.
4. **Ảnh ở kho tệp** (ảnh bàn giao, ảnh biên lai). Tệp SQL chỉ xoá được dòng. Người kiểm độc lập đã đọc mã (8/12): khi dòng mất, Nền tảng không còn đường nào mở tệp ảnh, nhưng tệp vẫn nằm trong kho và không cơ chế dọn nào còn thấy nó, vì việc dọn hai loại ảnh này dựa vào chính các dòng đó. Bước chuẩn bị xuất danh sách khoá tệp trước khi xoá dòng. **Chủ chỉ dọn tệp trong kho sau khi đã kiểm xong và chắc không cần khôi phục nữa**, vì kho tệp chưa có sao lưu: khôi phục cơ sở dữ liệu sau khi đã dọn tệp thì dòng ảnh trở lại nhưng ảnh đã mất.

Thi công là việc lớn: tệp sinh, bài kiểm và hướng dẫn phải qua người kiểm độc lập trước khi đưa lệnh cho chủ.

## Đ4 — Dùng một lần

Quyết định này hết hiệu lực khi tệp xoá chạy xong, hoặc khi có đơn thật đầu tiên, tuỳ điều nào tới trước. Nó không phải tiền lệ. Sau ngày Nền tảng có đơn thật, lối này đóng: chỉ còn nút «Xoá» (vào «Dữ liệu đã xoá») và, nếu Hiến pháp được sửa, lệnh xoá vĩnh viễn của ADR-0239.

## Xong khi

1. Đếm sau khi chạy: đơn, phiếu thu, dòng công nợ, chuyến, vé đã cấp, mức hoa hồng, cấp độ đại lý đều **0**. Số tài khoản, hồ sơ, dịch vụ, vé chưa cấp **bằng đúng** số đếm trước khi chạy.
2. Số trigger, bảng, view trước và sau giống hệt.
3. `audit-invariants --db remote` đạt mọi bất biến (cảnh báo có từ trước không tính).
4. Trên bản chạy thật: màn Đơn hàng, Sổ công nợ, Điều phối xe và khối đơn của «Dữ liệu đã xoá» trống; lập một đơn cho khách lẻ và một đơn cho đối tác khi chưa có cấp nào, xác nhận, ghi một lần thu, đều chạy bình thường (hoa hồng 0).
5. Chốt chặn đã được quan sát chặn thật một lần trên bản thử: đặt trần thấp hơn số thật thì tệp dừng trước câu xoá đầu tiên (P16).
6. Trước khi chạy thật, một bài kiểm dựng lược đồ đầy đủ tới migration mới nhất, gieo đơn có tiền, chuyến có chi phí, vé đang cấp đã mở và chưa mở ảnh, ảnh bàn giao, mức hoa hồng và cấp có gán, rồi chạy tệp xoá và đạt mục 1, 2. Lần 2/11 có 0 vé đã cấp và bài kiểm cũ chỉ dựng lược đồ tới migration 0134, nên **đường vé chưa từng chạy trên dòng thật**.

## Đối chiếu

- **Theo Oracle:** sổ là chỉ-thêm, sai thì đảo, không xoá; mọi đổi trạng thái đi qua lệnh có dấu vết. Dọn dữ liệu thử trước ngày chạy thật không phải nghiệp vụ, nên không đi qua lệnh của ứng dụng mà đi bằng một kịch bản quản trị một lần, có hồ sơ, có đếm trước và sau.
- **Theo MWG:** một sự thật. Doanh thu, công nợ, hoa hồng lẫn đơn thử thì mọi báo cáo về sau sai từ gốc; dọn một lần trước khi dùng thật rẻ hơn lọc mãi về sau. Làm từng bước nhỏ, có kiểm.
- **Kernel 18:** chạm dòng 5 (đối tượng có vòng đời), 10 (chính sách có hiệu lực: mức hoa hồng, cấp), 12 (nhật ký), 13 (sổ tiền) ở mức dữ liệu; không đổi cấu trúc, tờ khai không phải sửa.
- **Chọn:** kịch bản một lần ngoài Nền tảng, chủ tự chạy, không thêm nút hay quyền. Lệch chữ của Hiến chương 5.5 (không xoá cứng) và chạm N5, N6; đứng được chỉ nhờ tiền đề Đ0 và cách đọc ghi ở dòng «Quan hệ với luật». Hợp quy mô: một người cùng AI, dữ liệu còn là thử.

## Hệ quả chủ cần biết

- **Không lấy lại được từng phần.** Khôi phục đưa **cả** cơ sở dữ liệu về lúc trước khi xoá, mất mọi thứ nhập sau đó.
- Doanh thu, công nợ, hoa hồng, «Sổ của tôi» của mọi người về 0, **kể cả tiền thuê xe còn phải trả đối tác và chi phí các chuyến**. Số liệu đã xuất ra ngoài trước đó (tệp, phần mềm kế toán) không còn khớp với Nền tảng.
- **Không còn cấp độ đại lý và mức hoa hồng nào.** Tới khi nhập lại: đối tác không có hoa hồng, ô Cấp độ đại lý không chọn được gì, đối tác tự đăng ký không được gán cấp, không còn giảm phí đưa đón theo cấp và số gợi ý Trả sau theo cấp. Nên nhập lại ngay sau khi chạy, trước khi đối tác lập đơn.
- Vé đang cấp cho đơn thử bị huỷ, không về kho. Nếu trong đó có vé thật mua của nhà cung cấp, vé chưa mở ảnh nhập lại được sau khi huỷ lô; vé đã mở ảnh thì mất.
- Mã đơn đánh số lại theo ngày từ 0001. Đơn mới lập cùng ngày xoá có thể trùng mã với đơn thử đã lập trong ngày đó. Đường dẫn vé, biên nhận, tin nhắn đã gửi cho đơn thử sẽ trỏ vào chỗ trống.
- Hồ sơ khách do đơn thử tạo ra vẫn còn; muốn dọn thì dùng nút «Xoá» của màn Hồ sơ.
- Tệp ảnh bàn giao và ảnh biên lai của đơn thử còn nằm trong kho tệp tới khi chủ dọn tay theo danh sách (Đ3 điều 4).
- Đây là lần thứ hai dùng lối này. Mỗi lần thêm làm nó giống một đường xoá thường xuyên mà Hiến pháp cấm (N6: ngoại lệ «chỉ lần này» thành tiền lệ); Đ4 đóng lối này lại.
- Việc D1 trên production hoàn tác cả tệp khi hỏng giữa chừng **chưa kiểm được** (như ADR-0158): lỗi giữa chừng thì dùng điểm khôi phục, không chạy lại.

## Ba điều đã chốt khi duyệt

1. **Mức hoa hồng và cấp độ đại lý: xoá** (chủ chọn khi duyệt, khác đề xuất «giữ» của bản trình duyệt). Xem Đ1 mục 7.
2. **Vé đang cấp cho đơn thử: huỷ, không về kho** (theo đề xuất; chủ không đổi).
3. **Nhật ký gắn đơn: xoá cùng đơn** (theo đề xuất; chủ không đổi).

## Phụ lục — bảng thuộc Đ1 (đo 2026-12-08 trên lược đồ tới migration 0201; tệp sinh máy dò lại lúc sinh)

Theo khoá ngoại từ gốc `orders`, `vc_trip`, `vc_leg_appt_ack`, `vdt_allocation`, `vdt_guest_link`: 51 bảng (người kiểm độc lập đã đối chiếu từng tên).

- Đơn: `orders`, `order_service`, `order_item`, `order_money_adjustment`, `ord_passenger`, `ord_transfer_leg`, `ord_confirm_request`, `ord_cancel_reason`, `ord_service_terms`, `ord_service_terms_pax`, `ord_checkin_payment`, `ord_member_submit`, `ord_order_trash`.
- Phân công: `dsp_assignment`, `dsp_release_event`, `dsp_sales_invite`, `dsp_sales_owner`.
- Sổ tiền: `bil_payment_receipt`, `bil_posting`, `bil_debt_line`, `bil_accounting_entry`, `bil_adjustment_request`, `bil_deposit_approval`, `bil_outside_refund`, `bil_receipt_recon`, `bil_receipt_bank_txn`, `bil_receipt_proof`, `bil_agent_remittance`, `bil_remittance_bank_txn`, `bil_remittance_proof`, `bil_attribution`, `bil_soat_tu_ghi` (một phần).
- Chuyến xe: `vc_trip`, `vc_trip_stop`, `vc_trip_allocation`, `vc_trip_manifest`, `vc_trip_driver`, `vc_trip_event`, `vc_trip_cost_line`, `vc_trip_departure_check`, `vc_trip_departure_check_item`, `vc_trip_departure_waiver`, `vc_transfer_request`, `vc_transfer_check`, `vc_refuse_deadline`, `vc_leg_appt_ack`.
- Vé: `vdt_allocation`, `vdt_delivery`, `vdt_guest_link`, `vdt_scan`.
- Nhật ký: `audit_log` (một phần).

Thêm gốc `prc_commission_rule`, `prc_rate_tier`, `prc_role_tier`, `prc_party_tier` cho Đ1 mục 7: thêm 10 bảng, tổng 61. Phần này đo cùng cách nhưng thêm sau vòng kiểm độc lập, **chưa ai soát lại**; bước thi công soát.

- Hoa hồng và cấp: `prc_commission_rule`, `prc_commission_rule_pax`, `prc_commission_rule_trash`, `prc_rate_tier`, `prc_rate_tier_trash`, `prc_role_tier`, `prc_party_tier`.
- Cấu hình trỏ tới cấp: `prc_signup_tier_policy`, `prc_transfer_fee_tier_discount`, `bil_credit_tier_default`.

Gắn đơn bằng mã, không có khoá ngoại, nên máy không tự lần ra; phải thêm tay vào tệp sinh **cả bảng lẫn trigger chặn xoá của chúng**: `bil_credit_reminder`, `abg_photo`, `abg_erasure_request`. `fbk_ticket` chỉ bỏ liên kết.

Ghi cho bước thi công:

- Câu chuyển vé sang huỷ không kèm lý do huỷ, cần xem màn vé hiện gì với vé huỷ không lý do (chưa kiểm).
- `prc_signup_tier_policy` có dòng không trỏ tới cấp nào («Theo cấp của vai trò»). Xoá cả bảng thì cần xem Nền tảng xử sự thế nào khi bảng trống (chưa kiểm).
