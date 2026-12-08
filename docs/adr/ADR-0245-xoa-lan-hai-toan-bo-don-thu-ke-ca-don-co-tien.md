# ADR-0245 — Xoá lần hai toàn bộ đơn hàng thử, kể cả đơn đã có tiền

- **Trạng thái:** **proposed** 2026-12-08 — chủ dự án yêu cầu trong khung trò chuyện, nguyên văn: *«ra 1 quyết định mới xóa toàn bộ đơn hàng, kể cả lien quan đến tiền để đưa dữ liệu đơn hàng về 0»*. Chưa duyệt. Chưa có tệp xoá, chưa chạy lệnh nào.
- **Loại:** việc lớn (dữ liệu, tiền). **Cửa một chiều.** Đường quay lại là điểm khôi phục Time Travel của D1 và bản sao lưu lấy ngay trước khi chạy (Đ3).
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt này: 1.**
- **Xây trên lỗ đang hở: HC-5.19** (sao lưu và khôi phục thử, `docs/quyen-hoan.json`). Phần cơ sở dữ liệu đã diễn tập khôi phục đạt ngày 3/12; còn hở: thời hạn giữ thật của Time Travel chưa đọc được, sáu kho tệp chưa sao lưu. Lý do đề nghị cho phép: việc này chỉ xoá dữ liệu thử, không thêm bảng, route hay quyền; Đ3 bắt buộc lấy bản sao lưu ngay trước khi chạy và chạy thử tệp xoá trên chính bản sao lưu đó. Khoá `xay_tren_cho_phep_adr_0245` ghi vào sổ hạn sau khi chủ duyệt. `HC-4.2` (bút toán điều chỉnh chưa có người duyệt riêng): không chạm.
- **Quan hệ với quyết định khác:**
  - [ADR-0158](ADR-0158-xoa-mot-lan-du-lieu-thu-truoc-khi-dung-that.md) (xoá lần một, 2/11) là hồ sơ đã đóng và tự ghi «không phải tiền lệ», nên lần này cần quyết định riêng. Cách làm ở Đ3 lấy lại cách của ADR-0158.
  - ADR-0238, ADR-0240, ADR-0244 (nút «Xoá» đưa bản ghi vào «Dữ liệu đã xoá») giữ nguyên.
  - ADR-0239 (xoá vĩnh viễn trong Nền tảng, đang chờ sửa Hiến pháp) giữ nguyên, kể cả lời chủ chọn 1/12 «không xoá vĩnh viễn bản ghi có tiền». Quyết định này không mở nút, route hay quyền nào và không đổi lời chọn đó.
- **Quan hệ với luật:** Hiến pháp N5 cấm phá bất biến dữ liệu; mục 5.8 xếp «N5 áp trên dữ liệu đã phát hành» vào hạng không ai bẻ được, kể cả chủ dự án. Hiến chương 5.5 và `CLAUDE.md` §7 cấm xoá cứng. Quyết định này **không sửa, không nới** điều nào trong đó; các trigger chặn xoá giữ nguyên hiệu lực. Nó chỉ đứng được trên tiền đề ở Đ0.

## Bối cảnh

Sau lần xoá 2/11, đơn thử tiếp tục được lập trong lúc xây và thử các bản 2.6x tới 3.80 (vé, phí đưa đón, Trả sau, xoá nhiều đơn…). Nút «Xoá» của Nền tảng chỉ đưa đơn vào «Dữ liệu đã xoá», dòng vẫn còn trong cơ sở dữ liệu; đơn có tiền, còn vé hoặc còn khách trên chuyến còn bị các điều kiện chặn. Chủ muốn số đơn về 0. Số đơn, phiếu thu, chuyến, vé đã cấp hiện có: **chưa đếm** (AI không được đọc D1 production; chủ đếm bằng lệnh AI đưa ở bước thi công).

## Đ0 — Tiền đề, chủ xác nhận trong câu duyệt

**Mọi đơn đang có trên bản chạy thật là đơn thử: chưa có đơn nào của khách thật, chưa có khoản tiền nào thật.** Chủ đã nói ý này ngày 5/12 (lời nói trong phiên thi công ADR-0238 Phần 2, chưa có trong kho). AI không tự kiểm được tiền đề này.

- Tiền đề đúng: đây là dọn dữ liệu thử trước ngày dùng thật, cùng loại với ADR-0158.
- Tiền đề sai, dù chỉ một đơn thật: quyết định này **không áp được**. Đơn thật là dữ liệu đã phát hành; xoá nó là điều Hiến pháp cấm tuyệt đối, một ADR không mở được. Đề xuất sửa Hiến pháp đang chờ (phê chuẩn sớm nhất 9/12) cũng không cho xoá bản ghi có tiền (điều kiện 5 của phần Ranh giới).

## Đ1 — Phần bị xoá

Xoá toàn bộ dòng của các nhóm sau, không lọc theo trạng thái hay theo tiền:

1. **Đơn và phần gắn đơn**, ở mọi trạng thái: nháp, chờ xác nhận, đã xác nhận, đã giao, hoàn thành, đã huỷ, và đơn đang nằm trong «Dữ liệu đã xoá». Gồm dòng dịch vụ, dòng tiền, điều chỉnh tiền, hành khách, lượt đưa đón, yêu cầu xác nhận, lý do huỷ, điều khoản đã chụp, hình thức «Trả lúc check-in», nháp chờ người quản lý, dòng «đã xoá» của đơn, phân công, sổ Nhận / Từ chối, lời mời và người phụ trách bán hàng.
2. **Sổ tiền gắn đơn:** phiếu thu, phiếu sổ và dòng công nợ, bút toán, duyệt cọc, hoàn tiền, đối chiếu ngân hàng, khoản nộp của đại lý, chuỗi phân định trách nhiệm, yêu cầu điều chỉnh, dòng ảnh biên lai, sổ tin nhắc Trả sau. Xoá cả dòng không gắn đơn của chính các bảng sổ này, vì sổ không còn nghĩa khi mất một phần (như ADR-0158). Riêng sổ soát «tự ghi» chỉ xoá dòng đi theo nhật ký bị xoá.
3. **Chuyến xe** và mọi bảng con. Không giữ được: chuyến trỏ tới khách và lượt đưa đón của đơn bằng mã, đơn mất thì chuyến trỏ vào chỗ trống.
4. **Vé đã cấp:** phân bổ, lần giao, đường dẫn khách, lượt quét. Vé đang cấp cho đơn chuyển sang huỷ, **không về kho**; vé đã mở ảnh được ghi dấu mở trước khi xoá phân bổ nên không nhập lại được (như ADR-0158 Đ1 mục 4).
5. **Ảnh bàn giao** gắn đơn và yêu cầu xoá ảnh.
6. **Nhật ký:** chỉ các dòng có mã đơn và các dòng đi đôi với sự kiện chuyến (`R-VC-6`). Nhật ký khác giữ nguyên.

Vé hỗ trợ (Góp ý / Báo lỗi) giữ lại, chỉ bỏ liên kết và mã đơn.

## Đ2 — Phần giữ lại

Tài khoản, quyền, vai trò; hồ sơ khách, đối tác, đại lý, nhà cung cấp, **kể cả hồ sơ khách do đơn thử tạo ra**; phiếu đăng ký đối tác; danh mục dịch vụ và giá; **mức hoa hồng, cấp độ đại lý và gán cấp** (khác ADR-0158: lần này chủ chỉ nói «đơn hàng»); chương trình phí đưa đón; cài đặt Trả sau và hạn mức; xe, tài xế, tuyến, giá thuê xe; địa điểm; lô vé và vé chưa cấp; «Dữ liệu đã xoá» của hồ sơ, tài khoản, dịch vụ, cấu hình; nhật ký không gắn đơn; **tháng đã khoá sổ** (vẫn không ghi được vào tháng đã khoá); mọi cài đặt và công tắc.

## Đ3 — Cách làm

Giữ cách của ADR-0158:

- Tệp xoá **nằm ngoài `migrations/`**, có cấu hình riêng, không lọt vào bộ kiểm hay lần triển khai nào. Chỉ chủ chạy, theo hướng dẫn từng bước. AI không chạy lệnh nào lên production (`CLAUDE.md` §8).
- Tệp do máy sinh từ lược đồ thật lúc sinh, không viết tay danh sách bảng. Trigger chặn xoá của đúng các bảng ở Đ1 được gỡ rồi đặt lại nguyên văn trong cùng tệp; một bài kiểm so toàn bộ trigger, bảng, view trước và sau, phải giống hệt.
- **Chốt chặn:** tệp dừng trước mọi câu xoá nếu số đơn, phiếu thu, chuyến hay vé đã cấp lớn hơn số chủ đã đếm.
- Chủ lấy điểm khôi phục trước khi chạy và chạy `audit-invariants --db remote` sau khi chạy.

Thêm ba điều so với lần một:

1. **Bật chế độ bảo trì trước khi đếm**, giữ tới khi kiểm xong, để không ai lập đơn giữa lúc đếm và lúc chạy.
2. **Sao lưu ngay trước khi chạy** bằng lệnh sao lưu đã dùng ở buổi diễn tập 3/12, giữ tệp. Tệp xoá phải **chạy thử trên bản dựng lại từ chính bản sao lưu đó** và qua `audit-invariants` ở mức chặt, rồi mới chạy thật.
3. **Ảnh ở kho tệp** (ảnh bàn giao, ảnh biên lai): tệp SQL chỉ xoá được dòng, không xoá được tệp ảnh. Trước khi xoá dòng, bước chuẩn bị xuất danh sách khoá tệp để chủ dọn kho sau. Việc «không ai mở được ảnh khi dòng đã mất» là **chưa kiểm**; người kiểm độc lập soát ở bước thi công.

Thi công là việc lớn: tệp sinh, bài kiểm và hướng dẫn phải qua người kiểm độc lập trước khi đưa lệnh cho chủ.

## Đ4 — Dùng một lần

Quyết định này hết hiệu lực khi tệp xoá chạy xong, hoặc khi có đơn thật đầu tiên, tuỳ điều nào tới trước. Nó không phải tiền lệ. Sau ngày Nền tảng có đơn thật, lối này đóng: chỉ còn nút «Xoá» (vào «Dữ liệu đã xoá») và, nếu Hiến pháp được sửa, lệnh xoá vĩnh viễn của ADR-0239.

## Xong khi

1. Đếm sau khi chạy: đơn, phiếu thu, dòng công nợ, chuyến, vé đã cấp đều **0**. Số tài khoản, hồ sơ, dịch vụ, mức hoa hồng, cấp độ đại lý, vé chưa cấp **bằng đúng** số đếm trước khi chạy.
2. Số trigger, bảng, view trước và sau giống hệt.
3. `audit-invariants --db remote` đạt mọi bất biến (cảnh báo có từ trước không tính).
4. Trên bản chạy thật: màn Đơn hàng, Sổ công nợ, Điều phối xe và khối đơn của «Dữ liệu đã xoá» trống; lập một đơn mới, xác nhận, ghi một lần thu chạy bình thường.
5. Chốt chặn đã được quan sát chặn thật một lần trên bản thử: đặt trần thấp hơn số thật thì tệp dừng trước câu xoá đầu tiên (P16).

## Đối chiếu

- **Theo Oracle:** sổ là chỉ-thêm, sai thì đảo, không xoá; mọi đổi trạng thái đi qua lệnh có dấu vết. Dọn dữ liệu thử trước ngày chạy thật không phải nghiệp vụ, nên không đi qua lệnh của ứng dụng mà đi bằng một kịch bản quản trị một lần, có hồ sơ, có đếm trước và sau.
- **Theo MWG:** một sự thật. Doanh thu, công nợ, hoa hồng lẫn đơn thử thì mọi báo cáo về sau sai từ gốc; dọn một lần trước khi dùng thật rẻ hơn lọc mãi về sau. Làm từng bước nhỏ, có kiểm.
- **Kernel 18:** chạm dòng 5 (đối tượng có vòng đời), 12 (nhật ký), 13 (sổ tiền) ở mức dữ liệu; không đổi cấu trúc, tờ khai không phải sửa.
- **Chọn:** kịch bản một lần ngoài Nền tảng, chủ tự chạy, không thêm nút hay quyền. Lệch Hiến chương 5.5 (không xoá cứng) về mặt chữ; đứng được chỉ nhờ tiền đề Đ0. Hợp quy mô: một người cùng AI, dữ liệu còn là thử.

## Hệ quả chủ cần biết

- **Không lấy lại được từng phần.** Khôi phục đưa **cả** cơ sở dữ liệu về lúc trước khi xoá, mất mọi thứ nhập sau đó.
- Doanh thu, công nợ, hoa hồng, «Sổ của tôi» của mọi người về 0. Số liệu đã xuất ra ngoài trước đó (tệp, phần mềm kế toán) không còn khớp với Nền tảng.
- Vé đang cấp cho đơn thử bị huỷ, không về kho. Nếu trong đó có vé thật mua của nhà cung cấp, vé chưa mở ảnh nhập lại được sau khi huỷ lô; vé đã mở ảnh thì mất.
- Mã đơn đánh số lại theo ngày từ 0001. Đơn mới lập cùng ngày xoá có thể trùng mã với đơn thử đã in hay đã gửi. Đường dẫn vé, biên nhận, tin nhắn đã gửi cho đơn thử sẽ trỏ vào chỗ trống.
- Hồ sơ khách do đơn thử tạo ra vẫn còn; muốn dọn thì dùng nút «Xoá» của màn Hồ sơ.
- Đây là lần thứ hai dùng lối này. Mỗi lần thêm làm nó giống một đường xoá thường xuyên mà Hiến pháp cấm (N6: ngoại lệ «chỉ lần này» thành tiền lệ); Đ4 đóng lối này lại.
- Việc D1 trên production hoàn tác cả tệp khi hỏng giữa chừng **chưa kiểm được** (như ADR-0158): lỗi giữa chừng thì dùng điểm khôi phục, không chạy lại.

## Ba điều AI đề xuất, chủ đổi được trước khi duyệt

1. **Mức hoa hồng và cấp độ đại lý: giữ.** Đổi thành «xoá cả hoa hồng và cấp như lần trước» nếu chủ muốn nhập lại từ đầu.
2. **Vé đang cấp cho đơn thử: huỷ, không về kho** (an toàn: ảnh vé có thể đã tới tay người khác). Đổi thành «vé chưa mở ảnh trả về kho» nếu kho đang có vé thật.
3. **Nhật ký gắn đơn: xoá cùng đơn.** Đổi thành «giữ nhật ký gắn đơn» nếu chủ muốn còn dấu vết thao tác trên đơn thử; khi đó nhật ký trỏ tới đơn không còn.

## Phụ lục — bảng thuộc Đ1 (đo 2026-12-08 trên lược đồ tới migration 0201; tệp sinh máy dò lại lúc sinh)

Theo khoá ngoại từ gốc `orders`, `vc_trip`, `vc_leg_appt_ack`, `vdt_allocation`, `vdt_guest_link`: 51 bảng.

- Đơn: `orders`, `order_service`, `order_item`, `order_money_adjustment`, `ord_passenger`, `ord_transfer_leg`, `ord_confirm_request`, `ord_cancel_reason`, `ord_service_terms`, `ord_service_terms_pax`, `ord_checkin_payment`, `ord_member_submit`, `ord_order_trash`.
- Phân công: `dsp_assignment`, `dsp_release_event`, `dsp_sales_invite`, `dsp_sales_owner`.
- Sổ tiền: `bil_payment_receipt`, `bil_posting`, `bil_debt_line`, `bil_accounting_entry`, `bil_adjustment_request`, `bil_deposit_approval`, `bil_outside_refund`, `bil_receipt_recon`, `bil_receipt_bank_txn`, `bil_receipt_proof`, `bil_agent_remittance`, `bil_remittance_bank_txn`, `bil_remittance_proof`, `bil_attribution`, `bil_soat_tu_ghi` (một phần).
- Chuyến xe: `vc_trip`, `vc_trip_stop`, `vc_trip_allocation`, `vc_trip_manifest`, `vc_trip_driver`, `vc_trip_event`, `vc_trip_cost_line`, `vc_trip_departure_check`, `vc_trip_departure_check_item`, `vc_trip_departure_waiver`, `vc_transfer_request`, `vc_transfer_check`, `vc_refuse_deadline`, `vc_leg_appt_ack`.
- Vé: `vdt_allocation`, `vdt_delivery`, `vdt_guest_link`, `vdt_scan`.
- Nhật ký: `audit_log` (một phần).

Gắn đơn bằng mã, không có khoá ngoại, phải thêm tay vào tệp sinh: `bil_credit_reminder`, `abg_photo`, `abg_erasure_request`; `fbk_ticket` chỉ bỏ liên kết.

## Câu duyệt mẫu

«Duyệt ADR-0245. Tôi xác nhận mọi đơn đang có trên bản chạy thật là đơn thử, chưa có đơn thật và tiền thật. Cho phép xây trên HC-5.19, có ghi lý do.»

Muốn đổi điều nào trong ba điều đề xuất thì thêm vào sau, ví dụ: «…; điều 1 đổi thành xoá cả hoa hồng và cấp».
