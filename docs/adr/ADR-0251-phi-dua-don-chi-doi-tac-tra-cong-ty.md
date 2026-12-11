# ADR-0251 — Phí đưa đón chỉ đối tác trả Công ty: ra khỏi tổng tiền của khách và giấy gửi khách, thành một dòng nợ riêng trên sổ

- **Trạng thái:** **accepted** 2026-12-09 — chủ dự án gõ trong khung trò chuyện của phiên thi công bản 4, nguyên văn «ok», trả lời câu «Bạn duyệt nguyên câu trên, hay muốn sửa điểm nào trước?» đặt ngay dưới câu duyệt mẫu ở cuối tệp; AI hiểu là nhận nguyên câu duyệt mẫu (ba quyết định, năm ca sổ vàng, hai câu cho phép); chủ nói khác thì đưa về proposed. Khoá `xay_tren_cho_phep_adr_0251` ở mục HC-5.19 và HC-4.2 của `docs/quyen-hoan.json`. Trước lời duyệt: AI soạn, không tự duyệt (Hiến pháp N3). Đã qua một lượt soát dữ kiện độc lập, chỉ đọc, trên lần lưu `8d1ef03f4` (kết luận «đủ sau khi sửa»: hai Cao — trần hoàn tiền, sửa số khách sau xác nhận —, bốn Trung, năm Thấp; bản này đã sửa đủ). Nguồn: lời chủ 7/12/2026 ý 6 («Phí vận chuyển … được cộng vào giá của đại lý trả cho công ty Tour đảo, không thể hiện trên hóa đơn bán lẻ của đối tác với khách hàng») và câu 2 chọn A («2-a»: chỉ đối tác trả phí cho Công ty; giấy gửi khách chỉ có giá bán lẻ, tổng không gồm phí); bản thiết kế chủ duyệt 7/12 `docs/superpowers/specs/2026-12-07-mot-loai-khach-doi-tac-design.md`, lát C ở mục 12; kế hoạch `docs/superpowers/plans/2026-12-07-mot-loai-khach-ban-4-phi-dua-don.md`.
- **Loại:** việc lớn (tiền: đổi nghĩa tổng tiền của đơn mới, thêm một loại dòng sổ, đổi công thức công nợ; dữ liệu: một migration thêm cột, dựng lại bốn trigger, thêm một trigger gác, viết lại tổng của đơn nháp). **Cửa:** hai chiều với mã; **một chiều với mọi đơn xác nhận theo luật mới** (xem Hoàn tác).
- **Số quyết định chạm tiền/dữ liệu trong lượt duyệt:** 3 (Q1, Q2, Q3). Kèm: xác nhận năm ca sổ vàng (bảng ở cuối), hai câu cho phép. Trang ghép ngắn ở cuối tệp.
- **Xây trên lỗ đang hở: HC-5.19** (migration thêm cột, dựng lại trigger tiền, viết lại tổng của đơn nháp) **và HC-4.2** (thêm một loại dòng sổ; KHÔNG thêm đường điều chỉnh tay nào, mọi dòng mới do lệnh của máy sinh ra). Cần câu cho phép của chủ, ghi hai khoá `xay_tren_cho_phep_adr_0251` vào `docs/quyen-hoan.json`.
- **Sửa ADR cũ (chỉ cho đơn mang luật mới):** ADR-0079 (`gross` của phiếu «Khách đã trả đủ» chỉ còn tiền dịch vụ; trần giảm giá giữ); ADR-0109 (phải thu vẫn một hàm, đối số phí bằng 0); ADR-0147 Đ3 và ADR-0203 ĐB3 (phí không in trên giấy gửi khách, không nằm trong tổng của khách; vẫn cộng vào công nợ, vẫn không tính hoa hồng); ADR-0168 Đ2 (cổng hạn mức Trả sau đo cộng phí tường minh); ADR-0182 Đ1 (công thức «Đã thu»). ADR-0218 Đ3 **không áp** cho đơn dấu 1 (Đ3 vốn chỉ áp biên nhận mẫu nội bộ; đơn dấu 1 in mẫu đối tác và không còn dòng phí nào để gộp; công tắc «Hiện riêng phí đưa đón trên biên nhận khách lẻ» chỉ còn tác dụng với đơn cũ).
- **Giữ:** giảm giá không trừ vào phí; hoa hồng không tính trên phí; mức giảm phí theo cấp; chương trình miễn phí; «Đổi phí» của văn phòng; phí vẫn là dòng `order_item` loại `TRANSFER_FEE`, chụp lúc xác nhận (ADR-0203, ADR-0218 Đ1–Đ2). Tổng «Công nợ đại lý» và «Phiếu công nợ với Tour Đảo» không đổi một số nào.

## Bối cảnh (đọc mã ngày 9/12/2026, bản chính `aaafad79b`, bản 3.82)

- Hôm nay phí đưa đón nằm **trong** tổng tiền của khách: `congPhiVaoDon` (`src/modules/orders/service.ts`) cộng phí vào tạm tính và tổng của đơn nháp; `chuanBiPhiDonXacNhan` tính lại lúc xác nhận với tạm tính = tiền dịch vụ + phí; trigger `orders_confirm_subtotal_matches` (`migrations/0081_*.sql`) ép lúc xác nhận tạm tính bằng tổng MỌI dòng của đơn, gồm dòng phí. Biên nhận và ảnh xác nhận gửi khách in phí (mẫu đối tác in dòng riêng; mẫu nội bộ gộp vào giá theo ADR-0218 Đ3).
- «Công nợ đại lý» đã gồm phí: Tổng = Σ giá đại lý + Σ phí (`ghepGiaDaiLy`). Nhưng «Đã thu» chỉ đếm tiền **của khách** đã về Công ty (`tinhConLai`, `src/modules/billing/cong-no-dai-ly.ts`), và sổ chưa có loại dòng nào cho phí (`DebtKind`, `src/modules/billing/rules.ts`).
- Hệ quả khi phí ra khỏi tổng của khách mà không làm gì thêm: với đối tác hoa hồng 0 (ca 3 dưới đây), đối tác phải nộp 1.050.000 trong khi khách chỉ trả 1.000.000. Sổ chỉ ghi đối tác đang giữ 1.000.000 nên khoản nộp 1.050.000 bị chặn (`settlement_exceeds_held`, hàm `kiemQuyetToan`); mà nộp 1.000.000 thì công nợ không bao giờ về 0. Vì vậy việc này không chỉ là đổi cách in.
- **Bản 3 (mọi đơn có đối tác đứng tên) chưa vào bản chính** và đang thi công song song (nhánh `claude/mot-loai-khach-ban-3-9ab134`, chưa có lần lưu). Kế hoạch gốc giả định bản 3 có trước. Hôm nay vẫn xác nhận được đơn không có bên đặt, hoặc bên đặt là hồ sơ không được hưởng hoa hồng: nếu những đơn đó cũng bỏ phí khỏi tổng thì không ai nợ khoản phí. Q1 dưới đây chặn lỗ này.

## Quyết định

**Q1 — Luật theo từng đơn: phí ra khỏi tổng tiền của khách khi đơn có đối tác đứng tên.**
1. Đơn mang một dấu mới `orders.transfer_fee_on_booker`, ghi **một lần** ở câu xác nhận, không đổi được sau đó: **1** khi bên đặt lúc xác nhận là hồ sơ được hưởng hoa hồng (cùng định nghĩa «bên đặt là đối tác» của bản 3; khi bản 3 vào thì dùng chung một hàm SQL), **0** trong mọi trường hợp khác (không bên đặt, bên đặt là Công ty chủ, bên đặt không được hưởng). Migration điền **0** cho mọi đơn đã rời nháp: đơn cũ giữ nguyên mọi số. Đơn nháp để trống (chưa quyết).
2. Đơn mang dấu 1: phí **không** nằm trong tạm tính, tổng cộng, phải thu của khách, số trên QR giá bán lẻ, phép so thiếu đủ của «Khách đã trả đủ», `gross` của phiếu đó, biên nhận, ảnh xác nhận gửi khách. Phí **vẫn** nằm trong Tổng «Công nợ đại lý», «Phiếu công nợ với Tour Đảo», khối «Phần đối tác» (văn phòng) và «Hoa hồng của bạn» (đối tác): hai khối này thêm dòng «Phí đưa đón» và dòng tổng «Bạn trả Công ty» / «Đối tác trả Công ty» (= tổng giá đại lý + phí). Trang đơn: dòng phí rời khỏi khối tiền của khách, chuyển vào khối đối tác.
3. Đơn nháp: tổng lưu không gồm phí khi bên đặt hiện là đối tác; không có đối tác thì tổng gồm phí như hôm nay. Lúc xác nhận, tổng được tính lại theo đúng dấu sẽ ghi; trigger khớp tạm tính được dựng lại để hiểu dấu (dấu 1: tạm tính = tổng dòng dịch vụ; dấu 0: tổng mọi dòng như hôm nay). Migration viết lại tổng của đơn nháp đang có bên đặt là đối tác.
4. Đơn đã xác nhận mang dấu 1: «Đổi khách» sang bên đặt không phải đối tác bị từ chối (nếu không, phí lại không có ai nợ).
5. **Sửa số khách sau xác nhận** (đơn dấu 1): tạm tính hiệu lực và cột `order_money_adjustment.subtotal_before/after` là tổng dòng dịch vụ, không cộng phí (hôm nay `money-adjustment.ts` cộng phí ở `effectiveSubtotal`, DTO và hai cột này); hai bất biến chuỗi điều chỉnh R-ORD-6a, 6b so theo dấu. Đơn dấu 0 giữ nguyên.
6. **Trả sau không đo thấp đi:** cổng hạn mức Trả sau và số nợ Trả sau của đơn dấu 1 cộng phí tường minh (số đo vẫn là tiền dịch vụ sau giảm + phí, như hôm nay).
7. Đơn dấu 0 (mọi đơn cũ; đơn mới không có đối tác cho tới khi bản 3 vào; đơn do tài khoản Đối tác lập mà bên đặt không được hưởng — dù công nợ coi là đơn đại lý, phí vẫn trong tổng của khách nên không lệch tiền): chạy y luật hôm nay, kể cả công tắc «Hiện riêng phí đưa đón trên biên nhận khách lẻ». Màn cài đặt công tắc thêm câu «Chỉ áp cho đơn xác nhận trước khi phí đưa đón chuyển sang phía đối tác.»

**Q2 — Sổ: loại dòng mới `PHI_DUA_DON` («Phí đưa đón»), bên đặt nợ Công ty.**
1. Với đơn dấu 1, có đúng bốn lệnh làm phí đổi, mỗi lệnh ghi dòng phí **trong cùng lô** với chính nó: **xác nhận** (bên đặt → Công ty, đúng số phí); **sửa số khách** (tăng ⇒ thêm dòng bên đặt → Công ty phần tăng; giảm ⇒ dòng Công ty → bên đặt phần giảm); **huỷ** (dòng bù đưa về 0); **đổi bên đặt** (bù hết cho bên cũ, ghi đủ cho bên mới). Dòng chỉ-thêm, số dương; phí về 0 thì chỉ ghi dòng bù. Một phiếu `PHI_DUA_DON` cho mỗi lần đổi, phải gắn đơn.
2. Câu ghi do `billing` công bố; gốc lắp ráp tiêm vào lô của `orders` (theo khuôn đặt cọc lúc xác nhận); `orders` không import `billing`. Bốn hàm soạn lô của `orders` nhận câu này là tham số **bắt buộc**, nên quên một nơi gọi là lỗi kiểu, không lọt.
3. Đơn dấu 0, đơn không có phí, phí chưa tới ngày bắt đầu áp: không sinh phiếu nào. Tháng đã khoá sổ thì lệnh xác nhận đơn có phí bị từ chối đúng như mọi lệnh ghi sổ vào tháng khoá; đơn không phí không bị ảnh hưởng.
4. Bất biến (kiểm dữ liệu, mức lỗi): tổng ròng dòng `PHI_DUA_DON` của bên đặt ở một đơn dấu 1 bằng phí hiện hành của đơn (đơn huỷ: 0).
5. **Không có đường tay:** loại `PHI_DUA_DON` bị loại khỏi danh sách loại dòng mà lệnh «Điều chỉnh sổ» nhận (`LOAI_DONG_NHAN` / `laLoaiDong`, `src/modules/billing/dieu-chinh.ts`), đúng cách `ATTRIBUTION` đang bị loại; bài kiểm: gửi điều chỉnh với loại này bị từ chối.

**Q3 — Công thức «Đã thu» của Công nợ đại lý.**
1. «Đã thu» = tiền khách đã về Công ty (như hôm nay) **+ phần bên đặt đã nộp cho dòng phí**. Một khoản nộp trừ vào tiền khách mà bên đặt đang giữ trước, phần dư mới trừ vào phí, không vượt tổng dòng phí trên sổ: `phiDaNop = min(phí trên sổ, max(0, đã nộp − giữ hộ gốc))`, trong đó **giữ hộ gốc** = tổng dòng `HELD` chưa đảo của bên đặt ở đơn (số khách đã trả bên đặt, TRƯỚC khi trừ khoản nộp), **đã nộp** = tổng dòng `SETTLEMENT` chiều nộp ròng. Thử số: ca 40 (giữ 1.000.000, nộp 950.000) ⇒ phần phí 0, Đã thu = 1.000.000 − 50.000 còn giữ = 950.000, còn lại 0; ca 42 (giữ 1.000.000, nộp 1.050.000) ⇒ phần phí 50.000, Đã thu = 1.000.000 + 50.000 = 1.050.000, còn lại 0.
2. Dòng phí **không** tính là «tiền khách bên đặt đang giữ hộ» (như ba loại dòng thương mại hôm nay). Các nơi tính số đang giữ hộ phải bỏ loại này, nêu đích danh: số còn giữ của công nợ và cổng mở vé (`soChuaVeCongTy` qua `congNoNhieuDon`, `tienDonVe` ở `dat-coc.ts`); «cọc còn giữ» (`soKhaiChuaNop`, hôm nay cố ý tính MỌI loại dòng: bỏ riêng `PHI_DUA_DON`, giữ nguyên phần hoa hồng); **trần hoàn tiền cho khách** của người đang giữ (`kiemHoanNguoiGiu` ở máy chủ và trigger `bil_refund_within_held` ở cơ sở dữ liệu, hôm nay tính mọi dòng trừ `ATTRIBUTION`: nếu không bỏ, nợ phí 50.000 sẽ thành 50.000 «tiền giữ» để hoàn khách vượt số thật). Nơi kiểm trần **khoản nộp** (`kiemQuyetToan`, trigger `bil_debt_line_settlement_no_flip`) thì tính cả nó, vì đó là số bên đặt thật sự nợ Công ty. Người thi công lập bài quét xếp mọi nơi đọc số dư sổ vào một trong ba nhóm (tính phí / bỏ phí / không liên quan).
3. Đơn dấu 0: công thức không đổi.

## Ví dụ bằng số (đơn dịch vụ 1.000.000, phí đưa đón 50.000, không giảm giá)

| Chỗ | Hôm nay | Sau bản này (đơn mới có đối tác) |
|---|---|---|
| Tổng của đơn, phải thu của khách, QR giá bán lẻ | 1.050.000 | **1.000.000** |
| Biên nhận, ảnh xác nhận gửi khách | 1.050.000, có phí (dòng riêng hoặc gộp vào giá) | **1.000.000**, không chữ «Phí đưa đón» |
| Phiếu công nợ với Tour Đảo (hoa hồng 100.000) | 950.000 | 950.000 (không đổi) |
| Khối hoa hồng đối tác thấy | Giá đại lý 900.000 | 900.000 + dòng «Phí đưa đón 50.000» + «Bạn trả Công ty 950.000» |
| Phiếu công nợ (hoa hồng 0, người mua mới) | 1.050.000; khách trả 1.050.000 nên nộp được | 1.050.000; khách chỉ trả 1.000.000, đối tác bù 50.000 phí; nộp được nhờ dòng phí trên sổ (thiếu dòng này thì bị chặn), xác nhận xong về 0 |
| Đơn đã xác nhận trước ngày phát hành | — | Không đổi một số nào |

## Năm ca sổ vàng chờ chủ xác nhận (Hiến chương 5.17)

| Ca | Đơn | Ai trả gì | Phải ra |
|---|---|---|---|
| SV-PD-40 | Dịch vụ 1.000.000, hoa hồng 100.000, phí 50.000 | Khách trả đối tác 1.000.000; đối tác nộp 950.000 | Tổng đơn 1.000.000; phải thu khách 1.000.000; công nợ 950.000 rồi về 0; sau «Khách đã trả đủ» sổ giữa đối tác và Công ty về 0 |
| SV-PD-41 | Như ca 40 | Khách trả tiền mặt cho hướng dẫn viên 1.000.000 | Công nợ còn lại −50.000 (Tour Đảo nợ đối tác 50.000); sau «Khách đã trả đủ» sổ cũng −50.000 |
| SV-PD-42 | Dịch vụ 1.000.000, hoa hồng 0, phí 50.000 | Khách trả đối tác 1.000.000; đối tác nộp 1.050.000 | Phiếu công nợ 1.050.000; khoản nộp được nhận; Kế toán xác nhận xong công nợ 0, sổ 0 |
| SV-PD-43 | Dịch vụ 1.000.000, hoa hồng 100.000, không đưa đón | Như ca 40, nộp 900.000 | Mọi số như hôm nay |
| SV-PD-25m | Như SV-PD-25 (đại lý cấp 3, Trả sau, 1.200.000, hoa hồng 120.000, phí 160.000) | — | Tổng đơn **1.200.000** (cũ 1.360.000); công nợ đại lý 1.240.000 (không đổi) |

Ba ca cũ SV-PD-25, 26, 29 giữ nguyên đáp án, gắn nhãn «luật cũ». **Kế hoạch định thêm bản luật mới của ca 26 và 29; ADR này chưa đưa** vì hai ca đó là dịch vụ do nhà cung cấp khác bán (Hòn Tằm, khách trả tại quầy) và ca 29 có giảm giá 100.000 mà đối tác hoa hồng 0 thì không được giảm (trần giảm giá = hoa hồng): đáp án của kế hoạch tự mâu thuẫn. Người thi công tính hai ca này từ mã thật ở Task 1 và trình chủ xác nhận riêng **trước khi** viết mã công nợ; chưa xác nhận thì hai ca nằm ngoài sổ vàng.

## Điều bạn cần biết (không phải quyết định mới)

- **«Hoàn thành» bị giữ khi đối tác còn nợ phí của đơn:** trigger sẵn có `bil_posting_completed_settled` không cho «Hoàn thành» khi sổ của đơn chưa về 0; nay sổ có thêm dòng phí nên đơn chưa nộp phí thì chưa hoàn thành được.
- **Nháp cũ đang mở:** migration trừ phí khỏi tổng đang lưu của nháp có đối tác; trong lúc áp migration và triển khai phải **bật chế độ bảo trì** (mã cũ lưu nháp sẽ ghi lại tổng gồm phí).
- **Ngày bắt đầu áp phí trên bản chạy thật:** chưa kiểm (là dữ liệu). Chưa đặt thì bản này chưa đổi số nào của đơn thật.
- **Song song với bản 3 và phần hai bản 1:** bản 3 sẽ thêm cột chụp `orders.booker_partner_snapshot` và cũng dựng lại trigger `orders_delivered_lock`, sửa `changeBooker` và câu xác nhận. Bản nào nhập sau phải gộp: danh sách cột của trigger gồm cả hai cột; định nghĩa «bên đặt là đối tác» về một hàm. Hai dấu cùng chụp một sự thật lúc xác nhận; với đơn dấu 1 không có đường nào đổi sang bên đặt không phải đối tác (Q1.4), nên dấu chụp của bản 3 cũng luôn là 1 cho các đơn này; khi cả hai đã vào, bản nhập sau thêm bất biến «dấu phí 1 ⇒ dấu đối tác 1». Phần hai bản 1 tới hôm nay chưa sửa `billing`.

## Đối chiếu

- **Theo Oracle:** khoản bên mua nợ là sổ phải thu, tách khỏi giấy bán lẻ; mỗi khoản nợ một dòng truy được về lệnh sinh ra nó (Oracle 2), nên phí là loại dòng riêng, không cộng ngầm; mỗi số tiền một hàm (Oracle 1: phải thu vẫn `effectiveMoney`); luật luôn đúng nằm cả ở cơ sở dữ liệu (Oracle 3: trigger khớp tạm tính theo dấu, trigger gác dấu); trạng thái quyết định tiền được chụp lúc chốt (dấu theo đơn).
- **Theo MWG:** giấy gửi khách và sổ với đối tác đọc cùng một nguồn (T1); chặn tại nguồn (T3); từng bước nhỏ (T4): đơn cũ không đổi, không chuyển hàng loạt.
- **Kernel 18:** chạm dòng 6 (Chứng từ: biên nhận, phiếu công nợ), 10 (Chính sách và bản chụp: dấu chụp theo đơn), 13 (Sổ: loại dòng mới, công thức công nợ). Tờ khai sửa trong lần lưu thi công.
- **Chọn:** đổi nghĩa cột tổng cho đơn mới thay vì để cột một nghĩa, màn hình một nghĩa (mọi nơi đọc tổng tự đúng). Không lệch tiêu chí nào; không trường mở rộng tự do (Hiến chương 5.2).

## Phương án bị loại

- **Chỉ đổi lúc in (giữ tổng gồm phí, ẩn phí trên giấy):** giấy và số phải thu lệch nhau; QR, «Khách đã trả đủ» và dư chờ hoàn sai với khách trả đúng 1.000.000.
- **Không thêm dòng sổ, chỉ sửa công thức:** ca 3 vẫn bị `settlement_exceeds_held` chặn.
- **Mốc ngày thay vì dấu theo đơn:** đơn nháp lập trước, xác nhận sau thì không rõ luật; dấu chụp lúc xác nhận thì rõ.
- **Áp luật mới cho mọi đơn kể cả không có đối tác:** phí của đơn đó không ai nợ (xem Bối cảnh).

## Hệ quả

- Migration số 0210 (giữ thêm 0211 nếu phải tách; quyết lúc thi công). Trigger chạm: dựng lại `orders_confirm_subtotal_matches` (hiểu dấu), `orders_delivered_lock` (chép đúng bản mới nhất `0187` rồi cộng cột mới), `bil_posting_order_required` (thêm loại phiếu), `bil_refund_within_held` (bỏ `PHI_DUA_DON`); thêm trigger gác dấu (chỉ ghi một lần ở câu xác nhận). Kiểm dữ liệu: sửa R-ORD-15, R-ORD-6a/6b, R-BIL-13; thêm bất biến dòng phí khớp phí hiện hành, đơn xác nhận sau mốc phải có dấu.
- Bài kiểm đỏ trước, xanh sau theo kế hoạch Task 1–8; e2e bốn ca từ lập đơn tới «Khách đã trả đủ»; một đơn dấu 0 in biên nhận như cũ; kịch bản Chrome 390 và 1280; người kiểm độc lập và người đánh giá giao diện.

## Hoàn tác

Phát hành lại bản trước **không** trả được tổng của các đơn đã xác nhận theo luật mới (cột tổng của chúng đã không gồm phí, trigger tiền khoá sau xác nhận): bản cũ sẽ hiểu sai phải thu của các đơn đó (thiếu đúng số phí) và không đọc dòng `PHI_DUA_DON`. Đây là **cửa một chiều với các đơn đó**. Muốn quay về sau khi đã có đơn dấu 1 thì phải ra một bản sửa tiến, không quay lùi.

## Trang ghép ngắn (CLAUDE.md §9)

1. **Bảng chạm và loại thực thể:** `bil_debt_line` và `bil_posting` nhận thêm loại `PHI_DUA_DON` (khoản bên đặt nợ Công ty về phí đưa đón, không phải tiền khách giữ hộ, không phải dòng thương mại); bảng tra `bil_debt_kind`, `bil_posting_kind` thêm một dòng; trigger «phiếu phải có đơn» thêm loại này. `orders` thêm cột dấu; `order_item` không đổi cấu trúc. View mới `v_ord_phi_ben_dat` cho `billing` đọc dấu.
2. **Bản đồ quyền:** không thêm, không đổi ô nào. Người xem dòng phí là người đang xem được phiếu công nợ và khối hoa hồng (ADR-0182, ADR-0246, bản 1).
3. **Cổng canh cửa:** ghi dòng phí chỉ qua bốn lệnh có sẵn (cổng và quyền của chúng không đổi); không route ghi mới, không đường tay. Trần khoản nộp tính cả dòng phí. **Chỗ ẩn / hiện đổi nghĩa:** trang đơn bỏ khối phí khỏi thẻ tiền của khách với đơn dấu 1 và hiện nó trong khối đối tác; biên nhận và ảnh gửi khách không có phí; màn cài đặt công tắc biên nhận ghi rõ chỉ áp đơn cũ. Máy chủ quyết mọi số.

## Câu duyệt mẫu

«Duyệt ADR-0251 (ba quyết định Q1, Q2, Q3); xác nhận năm ca sổ vàng SV-PD-40, 41, 42, 43, 25m; cho phép xây trên HC-5.19 và HC-4.2, có ghi lý do.»

Lý do gợi ý: HC-5.19: migration thêm một cột cho phép trống, dựng lại bốn trigger và thêm một trigger gác (liệt kê ở Hệ quả), chỉ viết lại tổng của đơn nháp (đơn đã xác nhận không đổi số nào); phần cơ sở dữ liệu đã diễn tập khôi phục đạt ngày 3/12/2026. HC-4.2: chỉ thêm một loại dòng do lệnh của máy sinh trong cùng lô, không thêm đường điều chỉnh tay, nên không mở thêm chỗ cho bút toán thiếu người duyệt.

## Sửa đổi 2026-12-09 — người mua lần đầu («Khách lẻ») trả phí trong tổng

- **Trạng thái:** **accepted** 2026-12-09 tối. Chủ dự án gõ «Duyệt» trong khung trò chuyện của phiên thi công bản 3, trả lời câu «Bạn duyệt đoạn sửa ADR-0251 theo câu mẫu chứ?», đặt ngay dưới câu duyệt mẫu cuối mục này. Trước đó chủ đã chọn hướng ở phiên điều phối, nguyên văn: «chọn cách 1, tuy nhiên trên thực tế thì cho phép việc ẩn phí đưa đón (đồng thời loại khỏi tổng số tiền) trên hóa đơn của đối tác gửi cho khách lẻ)». AI hiểu «cho phép ẩn» là đơn của đối tác thật LUÔN ẩn phí như bản 3.88, không phải một công tắc cho từng đối tác chọn. Đã trình cách hiểu này cho chủ cùng câu duyệt mẫu; chủ nói khác thì đưa mục này về proposed. Không có migration mới; không mở lỗ mới ngoài HC-5.19 đã có câu cho phép.
- **Bối cảnh:** gộp với ADR-0250 (bản 3) làm mọi đơn mới có bên đặt là đối tác được hưởng, kể cả người mua lần đầu, vì người này mang loại đối tác «Khách lẻ» (`LD_MUA_MOI`). Theo Q1.1 gốc, đơn của họ mang dấu 1: phí ra khỏi tổng, biên nhận và QR, rồi thành khoản «Phí đưa đón» mà chính hồ sơ người mua nợ Công ty. Không có giấy, hạn thu hay lời nhắc nào tới người đó, nên khoản này chỉ thu được khi Kế toán tự ghi (người kiểm độc lập của lần gộp, mức Trung).
- **Quyết định (sửa Q1.1, Q1.3, Q1.4):** dấu `transfer_fee_on_booker` = 1 khi bên đặt lúc xác nhận là đối tác được hưởng (định nghĩa ADR-0250 Đ4) **và mang ít nhất một vai được hưởng khác «Khách lẻ»**. Bên đặt chỉ mang «Khách lẻ» thì dấu 0: phí nằm trong tổng, phải thu, biên nhận và QR của khách, như trước 3.88. Nháp áp cùng vị từ (Q1.3). Đơn dấu 1 có phí không đổi được sang bên đặt chỉ mang «Khách lẻ» (Q1.4). Đơn có đối tác thật đứng tên giữ nguyên toàn bộ ADR này: hoá đơn, biên nhận, ảnh gửi khách ẩn phí và loại phí khỏi tổng, còn đối tác trả phí cho Công ty. Dòng «Phiếu công nợ (hoa hồng 0, người mua mới)» ở bảng ví dụ bằng số không còn áp cho người mua chỉ mang «Khách lẻ».
- **Đối chiếu:** theo Oracle, khoản phải thu ghi cho bên thật sự chịu trả, kèm chứng từ gửi tới bên đó; với người mua lẻ, chứng từ là biên nhận của chính đơn, nên phí phải nằm trên đó. Theo MWG, một sự thật «ai trả phí» và máy chủ quyết: vị từ «đối tác trả phí» là một hàm có tên riêng, dựng trên định nghĩa «là đối tác» của ADR-0250 Đ4 rồi thêm một vế, không chép lại định nghĩa đó. Đúng quy mô: không thêm giấy nhắc nợ hay hạn thu cho khách lẻ.
- **Câu duyệt mẫu:** «Duyệt sửa ADR-0251: bên đặt chỉ mang vai Khách lẻ thì phí đưa đón nằm trong tổng, trên biên nhận và QR của khách (dấu 0); đơn của đối tác thật vẫn ẩn phí đưa đón và loại khỏi tổng trên hoá đơn gửi khách, đối tác trả phí cho Công ty.»

### Bổ sung 2026-12-10 — khách lẻ không chịu «chỉ thu hộ tiền mặt» (sửa ADR-0225 Đ2)

- **Trạng thái:** **accepted** 2026-12-10. Chủ dự án gõ «Duyệt» trong khung trò chuyện của phiên thi công bản 3, trả lời câu «Bạn duyệt cho khách mua lần đầu có QR như trước, hay để bản sau?», đặt dưới câu duyệt mẫu cuối mục này. Không có migration mới.
- **Bối cảnh:** dấu `partner_cash_only` (ADR-0225 Đ2) chụp theo vị từ «là đối tác» của ADR-0250 Đ4, nên đơn của người mua chỉ mang «Khách lẻ» cũng thành «chỉ thu hộ tiền mặt»: không QR công ty, chuyển khoản bị chặn 409. Mục trên lại nói khách lẻ có QR, hai điều mâu thuẫn.
- **Quyết định:** vế «bên đặt» của dấu `partner_cash_only` (ở câu xác nhận và ở «Đổi khách») dùng cùng vị từ «đối tác trả phí» như dấu `transfer_fee_on_booker`. Bên đặt chỉ mang «Khách lẻ» ⇒ không áp «chỉ thu hộ tiền mặt», khách có QR chuyển khoản về Công ty với số tiền gồm phí. Vế «đơn do tài khoản Đối tác lập» (`company_collects_snapshot`) giữ nguyên; đơn của đối tác thật giữ nguyên ADR-0225 Đ2.
- **Câu duyệt mẫu:** «Duyệt: đơn có bên đặt chỉ mang vai Khách lẻ không áp «chỉ thu hộ tiền mặt» (ADR-0225), khách có mã QR chuyển khoản về Công ty như trước.»
