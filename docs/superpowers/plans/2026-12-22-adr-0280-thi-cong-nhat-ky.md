# Sổ điều phối thi công ADR-0280 — đơn của đối tác theo số nợ với Tour Đảo

> Phiên thi công (không lập kế hoạch lại, không tự nghiệm thu — P15, N8). Chuẩn: `docs/adr/ADR-0280-don-doi-tac-so-chinh-la-no-voi-tour-dao.md`; bảng việc và trạng thái sống: `docs/superpowers/plans/2026-12-22-adr-0280-don-doi-tac-theo-no-ke-hoach.md`. Sổ này ghi theo thứ tự làm: điều đã quan sát, bài cũ đổi có chủ đích (tên bài, lý do), câu hỏi cho chủ kèm khuyến nghị. Không ghi số điện thoại, email, mã số thuế.

## Bước 0 — điểm xuất phát (22/12/2026)

- Nhánh làm việc `claude/modest-napier-2b7a3e`, tách từ bản chính `48615e3f7`. `git fetch` xong: `origin/main` vẫn là `48615e3f7` (không đi trước), nên không phải gộp bản chính.
- Gộp nhánh tài liệu `claude/doi-ten-doi-tac-da-tra-du` (đỉnh `e29c9b2ef`) vào nhánh làm việc: tiến thẳng, không vướng tệp nào. Từ đó nhánh có ADR-0280 đã duyệt, kế hoạch mười việc, dòng mục lục và khoá cho phép ở `docs/quyen-hoan.json`.
- Số migration lớn nhất trên nhánh: `0240_duyet_tra_sau_cho_ve.sql` (như lúc lập kế hoạch).
- Gói cài đặt của thư mục làm việc đã cũ (wrangler lệch tệp khoá, thiếu `axe-core`): đã chạy `npm ci`.
- Không thấy nhánh nào khác chứa `e29c9b2ef` ngoài nhánh tài liệu và nhánh này (không có phiên khác đang thi công cùng việc).

## Việc 1 — công thức «Đã thu» thêm loại (d) và (e)

**Đã làm.** Hai hàm thuần mới ở `src/modules/billing/rules.ts`, một chỗ nối ở `src/modules/billing/cong-no-dai-ly.ts`:

- `tienQuayDaXacNhan` — loại (d), Đ2 mục 1. Hàm dùng chung `soChuaVeCongTy` **không đổi** (cửa mở vé của đơn do Đối tác lập vẫn đọc nó, ADR-0170 Đ2). Loại (d) tính bằng hiệu của chính hàm đó khi có và khi bỏ các khoản quầy không còn chờ xác nhận, trên đúng tập dòng tiền mà «còn giữ» đang dùng. Vì vậy (d) chỉ là phần quầy **còn giữ theo sổ**; phần quầy đã nộp về Công ty đã nằm ở vế gốc, không cộng trùng.
- `nopVuotGiu` — loại (e), Đ3 mục 2: `max(0, đã nộp − đang giữ) − phiDaNop`. Cùng ba số đầu vào với `phiDaNop`, nên một đồng nộp chỉ rơi vào đúng một chỗ (tiền đang giữ, phí, hoặc (e)); bài luật thuần kiểm đẳng thức «đang giữ đã nộp + phí + (e) = đúng số đã nộp».
- `tinhConLai` nhận thêm hai số hạng (`quayDaXacNhan`, `nopVuot`); vế gốc vẫn kẹp không âm, «Còn lại» giữ dấu. Gọi kiểu cũ (không có hai số hạng) vẫn ra số cũ.

**Điều quan sát được (chạy thật, không chỉ tính tay).**

- Tiêu chí 3: quầy còn chờ xác nhận ⇒ nợ 540.000 ₫; Kế toán xác nhận ⇒ Công nợ còn lại −60.000 ₫ ở phiếu và cột «Còn thu» (nhãn «Tour Đảo cần trả lại đối tác»); sau bước, sổ ghi Tour Đảo nợ lại đối tác 60.000 ₫, quầy còn nợ Tour Đảo 120.000 ₫ ở sổ của nhà cung cấp.
- Tiêu chí 5 (vế công thức): nợ 200.000 ₫ ⇒ nộp 200.000 ₫ ⇒ nợ 0 ₫, «Đã thu» 900.000 ₫, sau bước số dư 0. Vế «nộp 200.001 ₫ ⇒ 409» thuộc việc 3 (đường khoản nộp).
- Tiêu chí 4 (vế công thức, luật thuần): nợ 250.000 ₫, không giữ gì, nộp 250.000 ₫ ⇒ nợ 0 ₫. Qua ứng dụng thật phải chờ việc 3 (hôm nay trigger 0080 còn chặn khoản nộp đó).
- Ca phí đưa đón (ca 40, 42 của sổ vàng phí đón): số giữ nguyên.
- Đã tạm bỏ số hạng (d) ở nơi nối để xem bài có răng: hai bài tiêu chí 3, 5 đỏ; hoàn nguyên thì xanh.

**Bảng «nơi đọc hàm «Công nợ đại lý» → bài chứng minh nơi đó ra số mới» (Đ2 mục 3).** Mọi nơi dưới đây đi về một hàm `congNoNhieuDon` (`cong-no-dai-ly.ts`); không nơi nào có công thức riêng.

| # | Nơi đọc | Đường đi trong mã | Bài chứng minh |
|---|---|---|---|
| 1 | Phiếu công nợ (màn và bản in) | `GET /api/orders/:id/cong-no-dai-ly` → `soNopCuaDon` → `phieuCongNoCuaDon` | `src/don-doi-tac-theo-no-0280.test.ts` tiêu chí 3, 5; `src/cong-no-dai-ly.test.ts` «mọi nơi đọc số nợ» |
| 2 | Cột «Còn thu» (Đơn hàng, Trang chủ) | `POST /api/ledger/balances` → `congNoNhieuDon` | `src/don-doi-tac-theo-no-0280.test.ts` tiêu chí 3 (số và nhãn) |
| 3 | Bước chốt | `POST /api/orders/:id/delivered` → `phieuDaiLyCuaDon` → `theoCongNoDaiLy` → `lyDoChuaGiaoDuoc` | cùng tệp, tiêu chí 3, 5 (bấm được khi nợ ≤ 0); phần chặn là việc 2 |
| 4 | Hạn mức trả sau đang dùng (danh sách) | `GET /api/tra-sau/han-muc` → `noCacBenDat` → `noTheoDon` | `src/cong-no-dai-ly.test.ts` «mọi nơi đọc số nợ»; `src/tra-sau-no-doi-tac.test.ts` «Task 1 bổ sung» |
| 5 | Hạn mức của một hồ sơ; danh sách đơn nợ của bên đặt | `GET /api/tra-sau/han-muc/:partyId`, `…/:partyId/don` → `noCuaBenDat` | `src/cong-no-dai-ly.test.ts` «mọi nơi đọc số nợ» |
| 6 | «Trả sau của tôi» | `GET /api/tra-sau/cua-toi` → `noCuaBenDat` | như trên |
| 7 | Lệnh «Duyệt trả sau» | `POST /api/tra-sau/don/:id/duyet` → `kiemDuyetTraSau` → `congNoNhieuDon` | `src/duyet-tra-sau.test.ts` «ADR-0280 Đ2 mục 3» |
| 8 | Cổng huỷ, cổng sửa tăng (đơn Trả sau) và ô nợ trên trang đơn | `traSauCuaDon` (gốc lắp ráp tiêm vào `orders`) → `noVaCocTheoDon` | `src/cong-no-dai-ly.test.ts` «mọi nơi đọc số nợ» (đọc số `traSau.no` của trang đơn — cùng hàm tiêm mà hai cổng đọc; không dựng riêng ca huỷ) |
| 9 | Vế «công nợ ≤ 0» của cửa mở vé | `tienDonVe` (`dat-coc.ts`): nhánh đơn Đối tác lập `moVeTheoGiaDaiLy`; nhánh đơn nhân viên lập | `src/cong-no-dai-ly.test.ts` «cửa mở vé» (đối tác lập); `src/don-doi-tac-theo-no-0280.test.ts` tiêu chí 5 (nhân viên lập) |
| 10 | Trần khoản nộp và số trên mã QR nộp tiền | `soNopCuaDon` → `tranNop` | `src/cong-no-dai-ly.test.ts` «mọi nơi đọc số nợ» (số QR); trần của lệnh ghi và xác nhận khoản nộp: việc 3 |
| 11 | Nhắc hạn đơn trả sau | `nhacHanTraSau` (`tra-sau-nhac.ts`) → `noTheoDon` | `src/cong-no-dai-ly.test.ts` «mọi nơi đọc số nợ» (đơn hết nợ nhờ tiền quầy không bị nhắc) |
| 12 | Chặn xoá / gộp hồ sơ còn nợ trả sau | `conNoTraSau` (gốc lắp ráp) → `noCuaBenDat`; `tienCuaTapDeXoa` | như trên (điều vướng `tra_sau_con_no` của `vuongXoaHoSo`) |

**Bài cũ đổi có chủ đích ở việc 1.**

| Bài | Đổi gì | Vì sao |
|---|---|---|
| `src/tra-sau-no-doi-tac.test.ts` «Task 1 bổ sung: bên khác bên đặt (quầy nhà cung cấp) cầm tiền…» | Trước: Kế toán đã ghi «Bên kia đã nhận» mà đơn Trả sau vẫn còn nợ đủ, tới khi quầy nộp về công ty. Nay: còn chờ xác nhận thì nợ đứng yên; đã xác nhận thì nợ về 0; quầy nộp về công ty không đổi số nữa. | Đ2 mục 1, 3 (chủ 22/12, câu 2 «đúng»). |
| `src/doc-dong-so-phi.test.ts` (bảng `DA_XEP`, dòng `modules/billing/rules.ts`) | Khai thêm hai lời gọi `soChuaVeCongTy` của `tienQuayDaXacNhan`, xếp nhóm «bỏ phí», kèm lý do. | Bài canh đòi mọi chỗ đọc số dư sổ mới phải được xếp nhóm; không nới gì. |

Nhóm bài sổ công nợ bên (`src/modules/billing/so-cong-no-ben.test.ts`) và các ca sổ vàng có tiền quầy (`src/so-vang.test.ts`, `src/so-vang-so-dai-ly.test.ts`, kể cả SV-HT-05) **không đổi số** ở việc 1: chúng khẳng định số trên sổ và số bán lẻ, không khẳng định Công nợ còn lại. Chúng được xét lại ở việc 2 (bước chốt).

**Điều cần biết, không phải câu hỏi chặn.**

- Loại (d) coi một khoản quầy là «đã được Kế toán xác nhận» khi nó **không còn chờ** đối chiếu: Kế toán bấm «Bên kia đã nhận», hoặc Kế toán ghi thẳng khoản quầy (giữ hộ sinh ngay, không có dấu chờ). Đường thứ ba về lý thuyết: chính tài khoản có hồ sơ là nhà cung cấp tự ghi khoản quầy của mình (không phải lời khai nên cũng không có dấu chờ). Hôm nay hồ sơ nhà cung cấp là tổ chức không có tài khoản, và tài khoản Đối tác bị từ chối khi chọn «khách trả tại quầy», nên tôi không dựng được ca này bằng đường thật; nếu sau này có tài khoản như vậy thì khoản đó sẽ được tính vào «Đã thu» mà chưa qua tay Kế toán. Ghi lại để người kiểm xét.
- Loại (e) tính trên **mọi** dòng nộp ròng của bên đặt ở đơn (đúng chữ Đ3 mục 2 và khuôn `phiDaNop`), không riêng dòng mang dấu mới của việc 3.

## Việc 2 — bước chốt chặn theo nợ

**Đã làm.**

- `lyDoChuaGiaoDuoc` (`src/modules/billing/rules.ts`): đơn đi luật công nợ chỉ xét Công nợ còn lại. Bỏ vế «và bán lẻ còn thiếu» của bản 3.115 cùng chú thích «CHỜ CHỦ QUYẾT». Câu chặn giữ nguyên chữ đã duyệt; dòng «Ai xử lý» của đúng lý do này nay là «Đối tác, Kế toán» (Đ1 mục 5). Các lý do khác giữ thứ tự và chữ.
- `daGiao` (`src/modules/billing/service.ts`): vẫn hỏi `theoCongNoDaiLy` cả khi lệnh có kèm khoản thu của người bấm (bản 3.115 thì không hỏi, nên lệnh có kèm rơi xuống luật bán lẻ). Đơn đi luật công nợ mà lệnh kèm khoản thu ⇒ 409, trả về trước mọi câu ghi (Đ1 mục 4).
- Trang đơn (`tienCuaDon`) dùng cùng hàm luật nên `lyDoChuaGiao` và `coTheGiao` đổi theo, không sửa riêng.

**Soát mọi màn và kịch bản gọi lệnh chốt kèm khoản thu (Đ1 mục 4 ghi «người soạn chưa soát hết»).**

- Giao diện: chỉ `web/order.ts` (`nutChot`) gọi `POST /api/orders/:id/delivered`, thân là `{ khachDaTraDoiTac }`, không bao giờ kèm `lanThu`. Không màn nào khác gọi đường này (`grep -rn "/delivered" web/`: không dòng nào ngoài lời gọi dựng bằng biến `loai` trong `nutChot`).
- Kịch bản e2e có gửi `lanThu` kèm lệnh chốt: `chong-ghi-trung`, `khoan-nop`, `so-dai-ly`, `so-tien`, `sua-so-khach` (năm chỗ). Kết quả chạy lại ghi ở cuối mục này.
- Kịch bản gieo dữ liệu ở `docs/evidence/` (sáu tệp có gọi lệnh chốt) là hồ sơ có ngày, không chạy trong bộ kiểm: không sửa.

**Điều quan sát được.** Tiêu chí 1: 409, câu «Đối tác còn nợ Tour Đảo 700.000 ₫ — chờ đối tác thanh toán.», «Ai xử lý: Đối tác, Kế toán», số khoản thu, dòng sổ, phiếu và dòng nhật ký của đơn không đổi sau ba lần bấm (Toàn quyền, Kế toán, Quản trị). Tiêu chí 2: nộp nốt 700.000 ₫ ⇒ bấm được, số dư của đối tác ở đơn 0. Tiêu chí 6: kèm khoản thu ⇒ 409 không ghi gì, cả khi còn nợ lẫn khi hết nợ; bấm không kèm thì qua. Các ca giữ nguyên của tiêu chí 10 thuộc việc này: cọc trả sau còn ở tay đại lý vẫn chặn (sau khi hết nợ); đơn trả sau quá hạn chưa qua bước vẫn được nhắc; đơn không phải đơn đại lý vẫn thu kèm được và đi luật bán lẻ.

**Câu hỏi 1 cho chủ (chữ; không chặn việc nào).** ADR-0280 Đ1 mục 4 định hành vi (409, không ghi gì) nhưng không định câu báo. Màn trang đơn không gửi kiểu lệnh này, nên người dùng chỉ gặp câu này khi dùng một màn cũ chưa tải lại hoặc gọi thẳng máy chủ. Tôi **tạm dùng hai câu đã có sẵn**, không đặt chữ mới:

- đối tác còn nợ ⇒ đúng câu chặn đã duyệt («Đối tác còn nợ Tour Đảo … — chờ đối tác thanh toán.»);
- đối tác đã hết nợ ⇒ câu «Số tiền đã thu vừa thay đổi — tải lại màn hình rồi thử lại.» (câu sẵn có của chính lệnh này khi số trình duyệt gửi lệch số máy chủ).

Khuyến nghị: giữ như vậy. Phương án khác nếu chủ muốn một câu riêng: «Đơn của đối tác không ghi khoản thu kèm bước này. Ghi khoản thu ở mục Thanh toán trước rồi bấm lại.» (chữ mới, cần chủ duyệt).

**Hai nhóm đơn của Đ1 mục 9 (còn đi luật bán lẻ).** Hai nhóm này là đúng các trường hợp `theoCongNoDaiLy` trả «không»; khi đó mã đi cùng một nhánh với đơn không phải đơn đại lý. Bằng chứng: bài luật thuần «theoCongNoDaiLy…» và «theoCongNoDaiLy + công tắc ADR-0178…» (`src/modules/billing/don-dai-ly-theo-no.test.ts`, không đổi) cho cả hai nhóm; bài qua ứng dụng thật cho nhánh luật bán lẻ dùng đơn khách lẻ kiểu cũ («tiêu chí 5» và «tiêu chí 10 (giữ nguyên)» của `src/don-dai-ly-theo-no-route.test.ts`). Tôi **không** dựng riêng một đơn thật thuộc từng nhóm (cần tổ chức có thành viên lập đơn, hoặc bản chụp có bên hưởng khác bên đặt); ghi để người kiểm xét có cần thêm không.

**Bài cũ đổi có chủ đích ở việc 2.** Nhóm A lấy từ tệp vá của lần thử 22/12 (đã trỏ chú thích về ADR-0280 Đ1 mục 3); nhóm B là bài phát hiện thêm khi chạy.

| Bài (tệp → tên ngắn) | Đổi gì, vì sao |
|---|---|
| A · `src/cong-no-dai-ly.test.ts` → «Đ1: nợ = giá đại lý…» | Trước: qua bước khi còn nợ rồi nộp sau. Nay: chặn 409, nộp đủ rồi qua; vẫn khoá «qua bước số nợ không đổi» bằng phiếu. |
| A · `src/da-giao-thuong-mai.test.ts` → «C-1 trọn (ADR-0079)» | Ví dụ C-1 đổi theo ADR-0280 «Quan hệ với ADR cũ»: chặn đúng 2.750.000 ₫, nộp rồi qua; số dư đại lý sau bước 0 (cũ 2.750.000 ₫). |
| A · `src/don-dai-ly-theo-no-route.test.ts` → bài «CHỜ CHỦ QUYẾT» | Thành «ADR-0280 Đ1 mục 3»: bán lẻ đủ mà còn nợ ⇒ chặn; nộp đủ ⇒ qua. |
| A · `src/modules/billing/don-dai-ly-theo-no.test.ts` → bài «CHỜ CHỦ QUYẾT»; «tiêu chí 2» | Như trên ở lớp luật thuần; «Ai xử lý» từ «Kế toán» thành «Đối tác, Kế toán». |
| A · `src/modules/billing/ben-kia.test.ts` → «ADR-0132 tiêu chí 1–2» | Sau «Bên kia đã nhận» đại lý còn nợ 270.000 ₫ ⇒ chặn; nộp rồi qua. |
| A · `src/modules/billing/dat-coc-route.test.ts` → «(b5)», «(b5b)», «I-4 Tự quyết: hoa hồng…» | Khai đủ bán lẻ nhưng còn nợ 540.000 ₫ ⇒ chặn bằng câu công nợ; nộp rồi qua. Bài I-4 đảo thứ tự (nộp trước, qua bước sau), sổ cuối bài như cũ. |
| A · `src/modules/billing/so-du-bang-tong-dong-no.test.ts` → ba bài bất biến sổ | Thêm bước chặn rồi nộp trước khi qua bước; số dư sau bước giảm đúng số đã nộp; bất biến sổ kiểm thêm một lượt sau khoản nộp. |
| A · `src/phi-don-doc-tien.test.ts` → «Khách đã trả đủ đơn có người hưởng + giảm giá + phí» | Công ty thu đủ bán lẻ nhưng đại lý còn nợ 160.000 ₫ (có phí đưa đón) ⇒ chặn; nộp rồi qua. |
| A · `src/so-vang-dat-coc.test.ts` → ca sổ vàng có `sau: da_giao` (SV-DC-02) | Ca SV-DC-02 đổi theo ADR-0280: chặn đúng đáp án `no_tour_dao`, nộp rồi qua; số dư sau bước = đáp án − số đã nộp. Tệp sổ vàng không sửa. |
| A · `src/tra-sau-duong-ghi.test.ts` → «ADR-0197 Chưa kiểm — hoa hồng…» | Thứ tự lý do giữ: công nợ trước, cọc sau. Còn nợ 100.000 ₫ ⇒ câu công nợ; hết nợ còn cọc ⇒ câu cọc; nộp đủ cọc ⇒ qua. |
| B · `src/don-dai-ly-theo-no-route.test.ts` → «tiêu chí 5» (đoạn cuối) | Trước: lệnh kèm khoản thu đi luật bán lẻ («Còn thiếu 200.000 ₫…»). Nay 409 với câu tạm (ADR-0280 Đ1 mục 4 bỏ câu cuối của ADR-0279 Đ1 mục 4). |
| B · `src/da-giao-thuong-mai.test.ts` → «lần thu kèm Đã giao (HDV thu nốt tại cảng)» | Đơn đại lý: kèm ⇒ 409; thu trước rồi bấm thì phiếu vẫn mang `gross_snapshot` và dòng hoa hồng. Thu kèm còn nguyên ở đơn khách lẻ kiểu cũ (thêm vế này để giữ chủ đề R-P8). |
| B · `src/da-giao-thuong-mai.test.ts` → «cố ý hỏng MỘT dòng trong lô» | Khoản nằm trong lô từ «HDV thu kèm 1.000.000» thành khoản máy ghi 500.000 (ADR-0279 Đ1 mục 4); chủ đề «lô hỏng thì khoản cùng lô không lưu» giữ nguyên. |
| B · `src/da-giao-thuong-mai.test.ts` → «Review Focus 4» | Xem «Bài ghim tới việc 3» dưới đây. |
| B · `src/khoan-nop-dai-ly.test.ts` → «ADR-0246 (h)» | «Đơn đã qua bước mà còn nợ» nay dựng bằng: chặn 800.000 ₫ ⇒ nộp ⇒ qua bước ⇒ Kế toán huỷ dòng nộp. Phần khẳng định của ADR-0246 giữ. |
| B · `src/modules/billing/ben-kia-lua-chon.test.ts` → «Task 12: đơn đã giao ⇒ benKia null» | HDV ghi khoản thu trước rồi bấm, thay cho thu kèm. |
| B · `src/modules/billing/ben-kia.test.ts` → «P10 C-1», «P10 Công ty đã nhận sau Đã giao» | Với số cũ đại lý còn nợ 2.750.000 ₫ nên không qua bước; nộp để qua thì dòng giữ hộ đã tất toán, không còn là ca P10. Đổi số (đại lý giữ / khai 250.000 ₫, HDV thu 4.500.000 ₫) để giữ đúng chủ đề «hàng rào giữ hộ không bị dòng thương mại chặn nhầm». |
| B · `src/modules/billing/ben-kia.test.ts` → «P10 SV-HT-03» | Thêm chặn đúng 140.000 ₫ rồi nộp trước khi qua bước; số của nhà cung cấp không đổi. |
| B · `src/so-la-doi-tac.test.ts` → hàm dựng `donDaGiaoT9` (bài «Task 9 (1)», «Task 9 (6)») | Chặn đúng 140.000 ₫ ⇒ nộp ⇒ qua bước ⇒ huỷ dòng nộp, để giữ nguyên trạng thái sổ mà hai bài soi (đơn đã giao, đại lý còn 140.000 ₫). |
| B · `src/tra-sau-don-da-xong.test.ts` → hàm dựng `donDaXongConNo` (ba bài ADR-0181) | Bỏ cách dựng bằng lệnh kèm khoản thu của tệp vá; dựng bằng huỷ dòng nộp sau bước, số nợ trở lại đúng 500.000 ₫ của bài gốc. |
| B · `src/kiem-dinh-ky-so-dai-ly.test.ts` → «dữ liệu do CHÍNH mã ghi…» | Xem «Bài ghim tới việc 3». |
| B · `src/so-vang-so-dai-ly.test.ts` → «SV-SK-04 bản đại lý (mã thật)» | Xem «Bài ghim tới việc 3». Bỏ cách của tệp vá (một bài ghim + một bài bỏ ngỏ `todo`). |

Hai hàm khung thử mới ở `tests/audit/chan-roi-nop.mjs`: `chanRoiNop` (bấm thử ⇒ 409 đúng số nợ ⇒ Kế toán ghi nhận nộp) và `huyNopSauBuoc` (Kế toán huỷ dòng nộp của đơn đã qua bước — đường còn lại tới «đã qua bước mà còn nợ»).

**Bài ghim tới việc 3 (đúng luật 8 của kế hoạch: lần lưu việc 2 chưa dùng được).** Ba bài có đơn «đối tác còn nợ nhưng không giữ đồng nào»: `src/da-giao-thuong-mai.test.ts` «Review Focus 4» (nợ 50.000 ₫), `src/kiem-dinh-ky-so-dai-ly.test.ts` «dữ liệu do CHÍNH mã ghi…» (đơn bớt khách, nợ 50.000 ₫), `src/so-vang-so-dai-ly.test.ts` «SV-SK-04 bản đại lý» (nợ 250.000 ₫). Ở lần lưu việc 2 chúng khẳng định đúng điều đang xảy ra: bước bị chặn và lệnh ghi nhận nộp bị từ chối (`ketToiViec3`), rồi dừng. Việc 3 thay phần ghim bằng khoản nộp theo công nợ và cho phần khẳng định gốc chạy lại; hàm `ketToiViec3` bị xoá ở việc 3.

**Kịch bản e2e có lệnh chốt (chạy riêng chín kịch bản trên cơ sở dữ liệu tạm ở máy, 22/12).** Lượt đầu: `khoan-nop`, `so-tien`, `phi-don-ben-dat`, `phan-dinh` xanh không phải sửa; năm kịch bản đỏ đúng loại đổi có chủ đích và đã sửa, chạy lại xanh:

| Kịch bản | Đổi gì |
|---|---|
| `tests/e2e/chong-ghi-trung.mjs` (KT04), `tests/e2e/sua-so-khach.mjs` (CA 4), `tests/e2e/so-dai-ly.mjs` (cấp riêng cho hồ sơ chưa tài khoản) | HDV ghi khoản thu trước rồi bấm chốt, thay cho thu kèm bước (Đ1 mục 4). Ba đơn này đứng tên «Khách lẻ» hoặc hồ sơ đối tác không tài khoản và **đều đi luật công nợ** — đúng điều ADR nêu ở «Hệ quả». |
| `tests/e2e/so-dai-ly-dot-2.mjs` đoạn 1 (C-1) | Kèm khoản thu ⇒ 409; HDV thu trước; còn nợ 2.750.000 ₫ ⇒ 409; đại lý nộp ⇒ qua bước; sổ sau bước có thêm dòng nộp, đại lý hết nợ; «Hoàn thành» chờ HDV nộp. Ghi quyết toán trực tiếp quá số đang giữ vẫn 409. |
| `tests/e2e/so-dai-ly-dot-2.mjs` đoạn 2 (SV-HT-03), đoạn 4 (chụp bù) | Đoạn 2: sau «Bên kia đã nhận» lễ tân còn nợ 100.000 ₫ ⇒ 409; nộp rồi qua. Đoạn 4: sau chụp bù, kèm khoản thu ⇒ 409; thu trước rồi bấm. |
| `tests/e2e/tra-sau.mjs` đoạn 5 | Đối tác ghi đủ mà còn nợ 179.000 ₫ ⇒ 409; nộp ⇒ qua bước ⇒ Kế toán huỷ dòng nộp ⇒ đơn đã xong còn nợ 179.000 ₫, các bước «Ân hạn» của ADR-0181 chạy tiếp như cũ. |

## Việc 3 — trần khoản nộp là Công nợ còn lại; migration 0241

**Đã làm.**

- **Migration `0241_nop_theo_cong_no_dai_ly.sql`** (số đã kiểm: không nhánh chưa nhập nào có migration từ 0241 trở lên): thêm cột `bil_debt_line.agent_debt_basis` (0 / 1, mặc định 0); trigger mới `bil_debt_line_agent_debt_basis` chỉ cho dấu trên dòng nộp gốc gắn đơn, chiều nộp, mà bên nộp là bên đặt hiện tại của đơn (đọc view công bố `v_ord_order_booker` của migration 0159, khuôn 0204 — không đọc thẳng bảng `orders`, không phải thêm view); trigger `bil_debt_line_settlement_no_flip` được thay bằng bản thêm đúng một điều kiện «dòng không mang dấu», mọi chữ khác giữ nguyên 0080. Không sửa dòng dữ liệu nào, không sửa tệp migration cũ.
- **Mã** (`src/modules/billing/khoan-nop.ts`, `repository.ts`, `index.ts`): lệnh Kế toán xác nhận khoản nộp hỏi `theoCongNoDaiLy` (cùng vị từ với bước chốt). Đơn đi luật công nợ ⇒ trần chỉ là Công nợ còn lại, dòng nộp ghi bằng câu riêng mang dấu. Đơn thuộc hai nhóm của Đ1 mục 9 ⇒ giữ thêm trần cũ, dòng không mang dấu. Công nợ còn lại nay đọc **sau mọi lần đọc khác, sát trước lô** (bài quét thứ tự trong mã). Lệnh ghi khoản nộp (đối tác «Đã chuyển tiền» và văn phòng ghi thay) vốn đã lấy trần theo Công nợ còn lại (`tranNop`), không đổi. Đường ghi quyết toán trực tiếp (`ghiQuyetToan`) không đổi.
- `docs/data-dictionary.json` thêm cột dấu; đã chạy `npm run dict`.

**Điều quan sát được (chạy thật).**

- Tiêu chí 4: nợ 250.000 ₫, không giữ đồng nào ⇒ ghi nộp 250.001 ₫: 409; 250.000 ₫: nhận, Kế toán xác nhận được, Công nợ còn lại 0 ₫; bấm được bước; số dư của đối tác ở đơn trên mọi loại dòng = 0. Tiêu chí 5: nộp 200.001 ₫: 409; 200.000 ₫ ⇒ nợ 0 ₫, «Đã thu» 900.000 ₫.
- Tiêu chí 7: bốn ca vẫn bị chặn; thêm ba ca lớp cơ sở dữ liệu (dấu trên dòng chiều «trả», trên dòng không phải dòng nộp, giá trị dấu khác 0 / 1). Có răng: đúng dòng nộp của bên đặt mang dấu thì trigger nhận dù vượt số đang nợ theo sổ.
- Trần đọc lại lúc xác nhận: khoản chờ 250.000 ₫ mà nợ đã tụt còn 150.000 ₫ ⇒ 409 `nop_vuot_cong_no`, không dòng nào, khoản vẫn chờ.
- **Sổ công nợ ở ca số dư tạm đổi dấu (đã mở xem, như bảng việc đòi).** Giữa lúc nộp và lúc qua bước, màn Sổ công nợ hiện đối tác với số âm 250.000 ₫ và cộng vào ô «Công ty đang nợ»; trang đơn không báo ai «đang giữ chưa nộp»; phiếu công nợ 0 ₫; bước chốt mở. Đây đúng là điều ADR-0280 Đ3 mục 4 đã nêu («sổ có thể ghi Tour Đảo đang nợ lại đối tác»), nên tôi **không coi là số sai và không dừng**. Qua bước thì số về 0.

**Câu hỏi 2 cho chủ (không chặn việc nào).** Trong khoảng giữa lúc đối tác nộp và lúc bấm bước chốt, Sổ công nợ ghi «Công ty đang nợ» đối tác đúng số vừa nộp. Kế toán nhìn màn đó có thể bấm «công ty trả» (lệnh trả nhận tới đúng số đó), và khi ấy nợ của đối tác quay lại. Khuyến nghị: lượt này không đổi màn Sổ công nợ; thêm một câu vào Hướng dẫn Kế toán (việc 8) rằng số đó tự về 0 khi bấm bước chốt, không cần trả lại. Phương án khác: lượt sau cho Sổ công nợ ghi chú riêng các đơn đang ở trạng thái này.

**Tiêu chí 11 — hành vi mã đang có (ADR ghi «mới xét trên giấy»).**

- (a) «Huỷ dòng sổ» riêng trên dòng của một khoản nộp đã xác nhận vẫn bị từ chối như hôm nay (câu chỉ sang «điều chỉnh có người thứ hai duyệt»). **Trước bước:** yêu cầu điều chỉnh loại «Nộp / trả» chiều ngược được duyệt, nợ trở lại, bước lại bị chặn. **Sau bước:** sổ của đối tác ở đơn đã về 0 nên yêu cầu loại «Nộp / trả» bị từ chối (luật không đổi dấu của ADR-0092 Đ2 giữ nguyên); yêu cầu điều chỉnh **tăng nợ** (loại dòng giữ hộ) thì được duyệt, và đơn hiện đúng số đối tác còn nợ ở phiếu, cột «Còn thu» và sổ; đơn trả sau trong trạng thái đó được nhắc hạn như ADR-0181; nộp lại được. Tôi không dựng thêm đường nào.
- (b) Huỷ đơn sau khi đã nộp theo Đ3: lệnh huỷ nhận, sổ ghi Tour Đảo nợ lại đối tác đúng số đã nộp, lệnh «công ty trả» nhận đúng số đó và từ chối số lớn hơn.

**Câu hỏi 3 cho chủ (không chặn việc nào).** Sau bước chốt, muốn huỷ một khoản nộp đã xác nhận thì Kế toán phải tạo yêu cầu điều chỉnh **tăng nợ** (không chọn được loại «Nộp / trả», vì sổ đã cân). Kết quả về số là đúng, nhưng cách làm không hiển nhiên. Khuyến nghị: chấp nhận như hiện có ở lượt này và nói rõ trong Hướng dẫn Kế toán; nếu chủ muốn một lệnh «Huỷ khoản nộp» riêng thì đó là việc mới, cần quyết định riêng.

**Bài cũ đổi có chủ đích ở việc 3.**

| Bài | Đổi gì, vì sao |
|---|---|
| `src/khoan-nop-dai-ly.test.ts` → «ADR-0246 Đ4 (f)» | Trước: khoản nộp 800.000 ₫ bị từ chối `settlement_exceeds_held` vì sổ mới ghi bên đặt giữ 600.000 ₫. Nay trần là Công nợ còn lại (800.000 ₫) ⇒ xác nhận được, dòng nộp mang dấu. Điều ADR-0246 Đ4 (f) cần giữ vẫn khẳng định: lời khai khác của đơn không vào lô. Số dư cuối bài không đổi. |
| `src/da-giao-thuong-mai.test.ts` «Review Focus 4»; `src/so-vang-so-dai-ly.test.ts` «SV-SK-04 bản đại lý» | Mở lại sau khi ghim ở việc 2: nộp theo Đ3 rồi qua bước; phần khẳng định dòng thương mại chạy lại. Số dư của đại lý sau bước là 0 (đáp án cũ 50.000 ₫ / 250.000 ₫ là số còn nợ sau bước; nay phải nộp trước). |
| `src/kiem-dinh-ky-so-dai-ly.test.ts` «dữ liệu do CHÍNH mã ghi…» | Vẫn dừng đơn «bớt khách» ở trước bước: nộp theo Đ3 rồi qua bước sẽ làm bài soát R-BIL-13 bản cũ báo lỗi (đúng điều ADR Đ3 mục 5 nêu). Mở lại ở việc 4, cùng lúc sửa R-BIL-13. |
| `scripts/chia-se/luat-loc.mjs` (danh sách `KIEM_CHUNG_DI`) | Thêm tên hai tệp khung thử mới `tests/audit/chan-roi-nop.mjs`, `tests/audit/nop-theo-cong-no.mjs`. Bài canh `src/chia-se-ban-sao.test.ts` đòi: bài kiểm được đi theo bản sao chia sẻ chỉ nhập khẩu tệp cũng được đi. **Chủ cần biết:** đây là danh sách tệp đi theo bản sao chia sẻ (ADR-0269); hai tệp chỉ chứa hàm dựng dữ liệu thử, không có luật hay quyết định. Bài canh này đã đỏ ngay từ lần lưu việc 2 (tệp `chan-roi-nop.mjs`) mà nhóm bài tôi chạy lúc đó không gồm nó; sửa ở lần lưu này. |

Tệp khung thử mới `tests/audit/nop-theo-cong-no.mjs`: `ghiNopThay`, `xacNhanNop`, `nopTheoCongNo` (văn phòng ghi thay, Kế toán khác người ghi xác nhận, đòi dòng nộp mang dấu). Hàm tạm `ketToiViec3` đã xoá.

**Kiểm ở lần lưu việc 3.** Kiểm kiểu 0 lỗi; 232 tệp bài liên quan (vùng tiền, migration, kiến trúc, soát sổ, từ điển dữ liệu, bản sao chia sẻ): 3.001 bài, 0 đỏ. E2e riêng năm kịch bản `khoan-nop`, `so-dai-ly-dot-2`, `tra-sau`, `so-tien`, `so-dai-ly` trên cơ sở dữ liệu tạm đã áp migration 0241: xanh.

## Việc 4 — bài soát sổ R-BIL-13, R-BIL-13w

**Đã làm** (`scripts/audit-checks.mjs`). Hai bài dùng chung một câu tính số theo từng cặp (bên, đơn) và một điều kiện vi phạm, gồm hai vế:

1. **Luật cũ, giữ nguyên**, tính trên dòng không mang dấu: số dư do giữ hộ, nộp / trả, phân định và phí đưa đón âm thì là lỗi. Dòng nộp mang dấu và dòng đảo của nó không vào vế này (nếu vào thì mọi khoản nộp theo Đ3 đều bị báo — đúng điều ADR Đ3 mục 5 nêu).
2. **Vế mới cho dòng mang dấu**: cặp có dòng nộp mang dấu còn hiệu lực, ở đơn **đã qua bước chốt**: cộng cả dòng mang dấu và dòng hoa hồng, giảm giá bên đặt chịu của chính phiếu bước chốt; âm thì tổng nộp đã vượt số nợ. Sau bước chốt, «giữ hộ + giảm giá bên đặt chịu − hoa hồng + phí» chính là số bên đặt phải nộp (khoản máy tự ghi ở bước chốt làm sổ bán lẻ đủ), nên phép so này đúng từng đồng mà không phải viết lại công thức công nợ bằng SQL. Dòng thương mại của phiếu điều chỉnh sau bước không tính (công ty nợ thêm hoa hồng là số âm hợp lệ).

**Giới hạn cần biết (không phải câu hỏi chặn).** Trước bước chốt, sổ chưa có dòng thương mại nên bài soát **chưa xét được** dòng mang dấu vượt số nợ; khi đó trần chỉ canh ở mã (đúng chỗ lệch có chủ ý của ADR Đ3 mục 3). Dòng vượt sẽ lộ ra ở bài soát ngay khi đơn qua bước. Đơn có dòng mang dấu rồi bị huỷ thì không bao giờ qua bước: bài soát không xét, số Tour Đảo nợ lại đối tác hiện ở Sổ công nợ. Tôi không viết lại công thức «Công nợ còn lại» trong bài soát (nó cần bản chụp hoa hồng, tính ở máy chủ) để giữ «mỗi số tiền một hàm».

**Điều quan sát được.** Trên dữ liệu của tiêu chí 4 (do mã ghi): R-BIL-13 bản cũ báo 1 lỗi ngay sau khoản nộp (bài đỏ trước khi sửa); bản mới 0 lỗi cả trước lẫn sau bước chốt; chèn thẳng một dòng mang dấu 1 ₫ vượt số nợ ⇒ 1 lỗi. Tiêu chí 5 (vừa giữ hộ vừa nộp theo công nợ): 0 lỗi. Luật cũ còn răng: gỡ trigger rồi chèn dòng nộp **không** mang dấu vượt số giữ ⇒ 1 lỗi, kể cả ở đơn có dòng mang dấu. Bài kiểm định kỳ «dữ liệu do CHÍNH mã ghi» (`src/kiem-dinh-ky-so-dai-ly.test.ts`) được mở lại trọn: đơn bớt khách nộp theo Đ3 rồi qua bước, mọi bài soát sổ tiền sạch.

**Chạy bằng chính lệnh `scripts/audit-invariants.mjs`.** Bài kiểm chạy đúng câu SQL và đúng hàm đếm của lệnh đó trên cơ sở dữ liệu thử (cùng một nguồn — `src/audit-invariants.test.ts` canh, kể cả độ dài lệnh ghép). Lượt chạy bằng lệnh thật trên cơ sở dữ liệu D1 ở máy là bước cuối của trọn bộ e2e (việc 10); kịch bản `khoan-nop` của e2e nay sinh dòng nộp mang dấu nên lượt đó có dữ liệu để soát.

## Việc 5 — máy chủ gửi số nợ cho trang đơn và ô tổng Trang chủ

**Đã làm.**

- **Trang đơn** (`GET /api/orders/:id/payments`, `src/modules/billing/index.ts`): thêm trường `noDoiTac { no, nhan }` — dòng chính là số đối tác còn nợ Tour Đảo. Ai được nhận: đúng luật của cột «Còn thu» ở danh sách (ADR-0279 Đ3 mục 2, cùng hàm `duongSoDonDaiLy`): Kế toán thuần; nhân viên không giữ quyền Đối tác có ô xem hoa hồng trong phạm vi đơn; tài khoản chỉ giữ quyền Đối tác ở đơn mở được phiếu công nợ. Tài khoản lai mã nội bộ + Đối tác: không. Chỉ đơn đã xác nhận (kể cả đã qua bước chốt) và chỉ đơn đi luật công nợ (cùng vị từ `theoCongNoDaiLy` với bước chốt). Số bán lẻ (`phaiThu`, `daThu`, `conLai`) vẫn gửi như cũ; giao diện (việc 6) không in dòng «Còn lại» của phần giá bán khi có dòng chính. Nhãn do máy chủ chọn (`nhanNoTrangDon`): «Đối tác nợ Tour Đảo», đối tác đọc thì «Bạn còn phải trả Tour Đảo» (chữ đã duyệt), số âm giữ «Tour Đảo cần trả lại đối tác».
- **Ô tổng «Còn thiếu tiền»** (`GET /api/ledger/unpaid-summary`): đơn đi luật công nợ góp theo số nợ (âm tính 0) cho cả nhóm có ô này; Kế toán thuần không còn bị bỏ các đơn đó. Đơn không phải đơn đại lý và đơn thuộc hai nhóm của Đ1 mục 9 giữ đúng cách của bản 3.115 (số bán lẻ; Kế toán thuần vẫn không cộng số bán lẻ của đơn đối tác). Quyền của ô không đổi (hai ô `order.view`, `money.view` không kèm ngữ cảnh).
- **Để tính nhiều đơn một lượt mà không viết luật thứ hai:** `congNoNhieuDon` nhận tuỳ chọn `kemLuatCongNo` và trả kèm kết quả của chính vị từ `theoCongNoDaiLy` cho từng đơn. Bản chụp hoa hồng lấy từ lượt đọc sẵn có của `giaDaiLyNhieuDon` (orders trả thêm `banChup`); kênh thu đọc theo lô bằng một câu mới (`kenhThuNhieuDon`). Số câu truy vấn của ô tổng không phụ thuộc số đơn.

**Điều quan sát được.** Tiêu chí 8: Kế toán, Quản trị, Toàn quyền, Bán hàng nhận dòng chính 700.000 ₫, bằng cột «Còn thu» và phiếu; đối tác chủ đơn nhận cùng số với nhãn «Bạn còn phải trả Tour Đảo»; đối tác khác không mở được đơn (403 / 404, thân không có số); Thực tập, Hướng dẫn viên ngoài phạm vi đơn và tài khoản lai: trang đơn và danh sách cùng trả «không có số nợ»; Hướng dẫn viên đang phụ trách thấy cùng số ở cả hai nơi. Tiêu chí 9: đơn của tiêu chí 1 góp 700.000 ₫ cho Kế toán thuần, Quản trị, Bán hàng, Toàn quyền; đơn nợ âm góp 0 ₫; đơn chưa thu góp đúng giá đại lý; đơn không phải đơn đại lý góp số bán lẻ; Hướng dẫn viên, Thực tập, Đối tác: 403. Bài `src/so-la-thuong-mai-toan-nen-tang.test.ts` xanh, không sửa danh sách miễn nào.

**Bài cũ đổi có chủ đích ở việc 5.**

| Bài | Đổi gì, vì sao |
|---|---|
| `src/no-doi-tac-ke-toan.test.ts` → «Kế toán thuần: ô Còn thiếu tiền … không cộng số bán lẻ của đơn đối tác; Toàn quyền vẫn cộng như cũ» | Trước: Kế toán thuần chỉ thấy đơn khách lẻ (600.000 ₫), Toàn quyền cộng số bán lẻ của đơn đối tác (tổng 5.300.000 ₫). Nay cả hai cùng nhận 4.800.000 ₫ = số nợ 4.200.000 ₫ của đơn đối tác + 600.000 ₫ bán lẻ của đơn khách lẻ (ADR-0280 Đ1 mục 7). |

**Kiểm ở lần lưu việc 5.** Kiểm kiểu 0 lỗi; 308 tệp bài liên quan, 4.199 bài, 0 đỏ sau khi sửa bài trên.

## Việc 6 — giao diện trang đơn, hộp chặn, ô tổng Trang chủ

**Đã làm (mã).** `web/order.ts`, khối «Thanh toán»: khi máy chủ gửi `noDoiTac`, dòng nhấn mạnh duy nhất của khối là dòng số nợ, vẽ đúng nhãn và số máy chủ gửi (số âm hiện số dương với nhãn «Tour Đảo cần trả lại đối tác», như cột «Còn thu»). Các dòng phía trên (tạm tính, giảm giá, tổng cộng, tiền khách đã trả) là phần giá bán cho khách và **không còn dòng «Còn lại»**; «Khách trả dư» vẫn báo nhưng không in to. Với tài khoản Đối tác, nút «Nhập khoản thu» đứng ngay dưới dòng tiền khách đã trả, phía trên dòng chính. Khi máy chủ không gửi `noDoiTac` (đơn không phải đơn đại lý, hai nhóm Đ1 mục 9, người xem không thuộc nhóm nhận số nợ) khối giữ nguyên như bản 3.115. Trình duyệt không tính số nào.

**Không phải sửa mã:** hộp «Đang giữ đơn … Ai xử lý: …» in thẳng chữ máy chủ gửi nên đã ra «Đối tác, Kế toán» từ việc 2; ô «Còn thiếu» của Trang chủ in thẳng `total`, `count` của máy chủ nên đã theo số nợ từ việc 5.

**Kịch bản trình duyệt mới:** `docs/evidence/2026-12-22-adr-0280/kich-ban/don-doi-tac-theo-no-smoke.mjs` (6 bước × hai khổ 390 và 1280; dòng mới trong `docs/KICH-BAN-CHROME.md`). Kịch bản kiểm cả tên bước mới của việc 7 nên **chạy sau việc 7**; kết quả chạy và kết quả của trợ lý chấm giao diện ghi ở mục «Việc 7» và «Việc 10».

## Việc 7 — đổi tên bước thành «Đối tác đã trả đủ»

**Đã làm.**

- Thay tên bước «Khách đã trả đủ» → «Đối tác đã trả đủ» và tên nút «Xác nhận khách đã trả đủ» → «Xác nhận đối tác đã trả đủ» ở mọi chữ người dùng thấy: nhãn trạng thái, nút và hộp hỏi lại, câu báo của máy chủ (kể cả các câu máy chủ dùng thay cho câu thô của trigger cũ — ví dụ lỗi `order_delivered` của trigger 0044 đi ra ngoài bằng câu cố định của máy chủ, không bằng chữ trong migration), nhãn nhật ký, dữ liệu của trợ lý, Hướng dẫn. 103 tệp ở `src/`, `web/`, `scripts/`, `public/`, `tests/` (kể cả bài kiểm và kịch bản e2e khẳng định các chữ đó).
- **Giữ nguyên:** mã trạng thái, đường gọi máy chủ, cột dữ liệu; mọi tệp migration (tám tệp có chữ cũ); các mục cũ của nhật ký thay đổi (`src/shared/changelog.ts`); kịch bản bằng chứng cũ ở `docs/evidence/`.
- **Cụm viết thường theo nghĩa đen không đổi** (không phải tên bước): «vé mở khi khách đã trả đủ trên sổ» ở cửa mở vé (vế bán lẻ, không thuộc lượt này), «Trả lúc check-in — khách đã trả đủ», và hai dòng dữ liệu trợ lý nói về vé.
- **Bảng tham chiếu** (`src/shared/bang-tham-chieu-khai-niem.ts`, `bang-tham-chieu-viec.ts`; đã sinh lại `docs/BANG-THAM-CHIEU.md` bằng `npm run tham-chieu`): dòng «Đối tác đã trả đủ» và dòng «Hoàn thành» mang đúng hai câu giải nghĩa ở cột «Khuyến nghị» đã duyệt; tên cũ «Khách đã trả đủ» vào danh sách «chủ đã loại» của dòng đó; dòng của nút ghi lại việc nút thật sự làm theo ADR-0280.
- **Bài canh:** `src/shared/bang-tu-giao-dien.ts` thêm một dòng chữ đã loại (tên bước viết hoa chữ đầu và tên nút cũ). Đã quan sát chặn thật: đặt lại «Xác nhận khách đã trả đủ» vào nút ở `web/order.ts` ⇒ ba bài đỏ (`bang-tu-giao-dien`: chữ đã loại; `bang-tham-chieu`: điều 1–4 và điều 2) ⇒ hoàn nguyên ⇒ xanh.

**Lệnh đếm (tiêu chí 12).** Tên cũ còn lại trong mã chạy, không tính migration, nhật ký thay đổi cũ, bài kiểm, và hai chỗ cố ý ghi tên cũ (dòng chữ đã loại, danh sách «chủ đã loại»):

```
grep -rnE "[Xx]ác nhận khách đã trả đủ|Khách đã trả đủ|KHÁCH ĐÃ TRẢ ĐỦ" src web scripts public | grep -v "\.test\.ts:" | grep -v "^src/shared/changelog.ts:" | grep -v "^src/shared/bang-tu-giao-dien.ts:\|chuDaLoai\|nguonTen\|chuChon" | wc -l
```

Kết quả: **0**.

**Sự cố về hàng rào — chủ cần biết (CLAUDE.md §8: thấy lệnh cấm chạy được thì báo, không coi là được phép).** Lệnh thay thế hàng loạt của tôi (một đoạn mã liệt kê tệp bằng `git ls-files` rồi thay chữ) đã sửa cả hai tệp nguồn của bảng tham chiếu, là tệp thuộc diện «chỉ sửa bằng công cụ sửa tệp để chủ được hỏi». Bộ chặn `guard-luat` không bắt được vì lệnh không nêu tên hai tệp đó. Tôi chỉ nhận ra khi lệnh kế tiếp (có nêu tên tệp) bị chặn. Việc đã làm: thử hoàn nguyên bằng `git restore` thì bị chặn (đúng thiết kế), nên tôi giữ phần thay tên cơ học đã lỡ nằm trong hai tệp (40 và 4 chỗ, đúng nội dung của Đ4) và làm mọi chỗ sửa nội dung còn lại bằng công cụ sửa tệp. Không có nội dung nào ngoài ADR-0280 Đ4 và bảng «Chữ chờ chủ chọn». **Đề nghị chủ xem phần khác biệt của hai tệp này khi duyệt lệnh nhập**, và cân nhắc việc vá bộ chặn (để sau, ngoài phạm vi lượt này).

**Kịch bản trình duyệt cũ.** `docs/evidence/2026-12-21-don-dai-ly-theo-no/kich-ban/don-dai-ly-theo-no-smoke.mjs` (ADR-0279) còn khẳng định tên nút cũ và «Ai xử lý: Kế toán»: ba bước trang đơn của nó được thay bằng kịch bản ADR-0280; ghi ở `docs/KICH-BAN-CHROME.md`, không sửa và không chạy lại kịch bản cũ.

## Việc 8 — tài liệu, Hướng dẫn theo vai, nhật ký thay đổi

**Đã làm.** `docs/SYSTEM-DESIGN.md` (một mục mới «Đơn của đối tác: số chính là số nợ với Tour Đảo», thay các câu «tạm giữ như trước» của mục ADR-0279); `docs/CHANGE-GUIDE.md` (bẫy 107, mười ý); `docs/SO-HANG-RAO.md` (ba dòng: bước chốt chặn theo nợ, dấu trên dòng nộp và trigger 0241, bài soát R-BIL-13 bản mới — cột ngày quan sát điền ở việc 10); nhật ký thay đổi bản 3.116 (số tạm, năm dòng lời thường); Hướng dẫn theo vai.

**Câu Hướng dẫn mới, nguyên văn** (tên dùng đều có trong bảng tham chiếu):

- Hướng dẫn viên, mục «Thu tiền và bấm Xác nhận đối tác đã trả đủ»: «**Xong tour:** bấm [[Xác nhận đối tác đã trả đủ]] rồi đồng ý. Nút chỉ bấm được khi đơn đã xác nhận, từ ngày đi trở đi, và đối tác đã trả đủ số phải trả Tour Đảo của đơn. Tiền bạn thu hộ công ty được tính là Tour Đảo đã nhận; tiền khách trả thẳng cho đối tác thì không. Đối tác còn nợ thì nút mờ, dòng **Đang giữ đơn** ghi "Đối tác còn nợ Tour Đảo … — chờ đối tác thanh toán." và ai xử lý là Đối tác, Kế toán: bạn không cần làm gì thêm ở bước này, Kế toán sẽ bấm khi đối tác trả đủ. Tiền của mọi người khác về đủ công ty là bước **Hoàn thành** của Kế toán, làm sau.»
- Hướng dẫn viên, mục «Tình huống hay gặp»: «**Không bấm được Xác nhận đối tác đã trả đủ:** đọc dòng **Đang giữ đơn** trên trang đơn. Dòng ghi "Đối tác còn nợ Tour Đảo …" thì chờ đối tác thanh toán và Kế toán xác nhận, bạn không ghi thêm khoản thu để mở nút được. Đơn không phải của đối tác còn thiếu tiền thì ghi thêm khoản thu; khách trả dư hay khoản thu chưa rõ người thu tiền thì chờ Kế toán.»
- Kế toán, mục «Hoàn thành đơn» (thêm một câu ở đầu): «[[Xác nhận đối tác đã trả đủ]] chỉ bấm được khi đối tác hết nợ.»
- Đối tác, mục «Xem lại đơn của mình» (thêm một câu ở cuối): «Trang đơn ghi **Bạn còn phải trả Tour Đảo**: số bạn còn nợ ở đơn đó.»

**Câu hỏi 4 cho chủ (không chặn việc nào) — Hướng dẫn Kế toán và Đối tác đã sát trần 30 phút đọc.** Bài canh `src/shared/huong-dan.test.ts` (A4) cho mỗi nhóm cùng phần chung tối đa 30 phút đọc. Sau khi tên bước dài thêm một chữ, nhóm Kế toán và nhóm Đối tác mỗi nhóm chỉ còn chỗ cho 16 chữ. Tôi không nới trần và không cắt nội dung khác, nên mỗi nhóm chỉ thêm được **một câu**; phần tôi muốn viết cho Kế toán mà không vừa: cách đọc dòng chính của trang đơn, tiền quầy được trừ sau «Bên kia đã nhận», đường ghi nhận đối tác nộp khi họ không giữ tiền khách, và câu về Sổ công nợ ở câu hỏi 2. Khuyến nghị: chủ chọn một trong hai — (a) cho rút gọn vài đoạn cũ của Hướng dẫn Kế toán để có chỗ (tôi đề xuất đoạn nào, chủ duyệt), hoặc (b) giữ như hiện nay và để phần giải thích ở nhật ký thay đổi.

**Điều quan sát thêm khi xem ảnh màn (chủ nên biết).** Ở trang đơn của Kế toán, đơn mà đối tác đang giữ tiền khách hiện **hai số cạnh nhau**: dòng chính «Đối tác nợ Tour Đảo 1.000.000 ₫» và, trong khối «Kế toán», «… còn 1.270.000 ₫ chưa nộp về công ty» kèm nút «Đã nộp về công ty». Số thứ hai là tiền khách đối tác đang giữ theo sổ (chưa trừ hoa hồng, vì hoa hồng chỉ vào sổ lúc qua bước), và nút đó đi đường ghi quyết toán trực tiếp, vẫn nhận tới 1.270.000 ₫ theo trần cũ mà ADR-0280 Đ3 mục 1 giữ nguyên. Nếu Kế toán ghi đủ 1.270.000 ₫ thì Công nợ còn lại thành âm 270.000 ₫ (Tour Đảo cần trả lại đối tác). Hành vi này đúng chữ ADR và có từ trước; tôi không đổi. Ghi lại vì hai số khác nhau trên cùng một khối dễ gây nhầm — nên đưa vào lượt sau (cùng mục `BL-DL-CUA-HAN-MUC-VA-MO-VE`).

**Sửa bổ sung cho việc 5 trong lần lưu này.** Bài canh `src/orders-cong-bo.test.ts` (không nằm trong nhóm bài tôi chạy ở việc 5) bắt được: hàm trợ giúp mới của trang đơn gọi `phanThuongMaiCuaDon` ở ngoài thân route. Đã dời lời gọi vào thân route, sau bước hỏi quyền; hành vi không đổi, các bài tiêu chí 8 vẫn xanh.

## Việc 9 — lệnh chỉ đọc cho chủ: bảng đơn đổi số trên bản chạy thật (tiêu chí 14)

**Lệnh chủ tự chạy** (đứng ở thư mục gốc kho, trên nhánh có mã ADR-0280; phiên thi công KHÔNG chạy trên bản chạy thật):

```bash
node scripts/bang-don-doi-so-adr-0280.mjs --db remote
```

**Lệnh làm gì.** Đọc các đơn đang mở (đã xác nhận, chưa «Hoàn thành») rồi tính cho từng đơn số đối tác còn nợ Tour Đảo theo công thức cũ (bản 3.115) và công thức mới, bằng CHÍNH hàm «Công nợ đại lý» của máy chủ (`congNoNhieuDon`, đóng gói bằng esbuild như khung thử) — không có công thức thứ hai. Số cũ = số mới + tiền quầy nhà cung cấp đã xác nhận + phần nộp vượt tiền đang giữ (hai số hạng ADR-0280 thêm vào «Đã thu»); hàm trả hai số hạng này qua tuỳ chọn nội bộ `kemThanhPhan` (chỉ lệnh này dùng, không ra màn nào). Lệnh in:

1. số đơn đang mở, chia bốn nhóm: đi luật công nợ; hai nhóm của Đ1 mục 9 (bản chụp hoa hồng không ghi đúng một bên hưởng trùng bên đặt; đơn mang dấu Tắt mà người lập không phải bên đặt — đơn rơi vào cả hai được đếm ở nhóm dấu Tắt); không phải đơn của đối tác;
2. số đơn đứng tên loại đối tác «Khách lẻ» (mã `LD_MUA_MOI`) và chúng thuộc nhóm nào;
3. bảng đơn bị đổi số: mã đơn, đã qua bước chốt chưa, số cũ, số mới, phần do tiền quầy, phần do nộp vượt, và «cửa mở vé (vế công nợ) có thể mở sớm hơn» khi đơn chưa qua bước, số cũ còn dương mà số mới không còn dương.

**Vì sao là lệnh chỉ đọc.** Lệnh chỉ nói chuyện với cơ sở dữ liệu qua `wrangler d1 execute … --command`, mỗi lần một câu. Bộ nối trong tệp từ chối mọi khuôn câu không mở đầu bằng SELECT / WITH hoặc có dấu chấm phẩy nối câu thứ hai; `run`, `batch`, `exec` ném lỗi. Tham số được điền thành chữ SQL có bọc nháy (dấu nháy đơn nhân đôi). Lệnh không gọi `booking.tourdao.vn`. Kết quả chỉ có mã đơn và số tiền: không tên khách, không số điện thoại, không email.

**Chạy được trên bản 3.115 (trước khi áp migration 0241).** Đường đọc của hàm công nợ không nhắc cột mới `agent_debt_basis` (chỉ câu CHÈN dòng nộp và hai trigger dùng nó — kiểm bằng `grep agent_debt_basis src/modules`). Trên bản chạy thật hiện nay số hạng «nộp vượt tiền đang giữ» có thể khác 0 chỉ ở đơn mà Kế toán đã từng ghi khoản nộp lớn hơn số giữ — bản 3.115 chặn việc đó, nên cột này dự kiến toàn 0; khác 0 là điều đáng nhìn.

**Đã kiểm (không chạm bản chạy thật).**
- `src/don-doi-tac-theo-no-0280.test.ts`, hai bài «tiêu chí 14»: lệnh chạy trên cơ sở dữ liệu thử qua CHÍNH bộ nối chỉ đọc (mọi câu của hàm công nợ được điền tham số rồi chạy như một câu `--command`): đơn tiền quầy 540.000 → −60.000, đơn nộp theo công nợ 250.000 → 0, đơn thường không vào bảng, đơn đã «Hoàn thành» ra khỏi bảng; số mới bằng đúng số phiếu công nợ trên màn; đếm đúng nhóm dấu Tắt và «Khách lẻ»; bảng in không có tên khách, số điện thoại. Bài thứ hai: năm kiểu câu ghi, `run`, `batch` đều bị từ chối trước khi tới nơi chạy.
- Chạy thật lệnh với `--db local` (cơ sở dữ liệu thử của máy này, đủ 0241, không có đơn): wrangler trả kết quả, lệnh in bảng 0 đơn, thoát 0. Không tham số: in cách dùng, thoát 1. Lỗi khi chạy: thoát 2 kèm câu «Không chạy được (không phải "không có đơn nào")».
- **Chưa kiểm:** lời gọi `--remote` thật (chỉ chủ chạy). Mỗi lô 100 đơn tốn khoảng mười lần gọi wrangler, mỗi lần vài giây.

**Thứ tự giao cho chủ.** Bảng này phải tới tay chủ TRƯỚC lệnh nhập. Báo cáo cuối ghi lệnh chỉ đọc là bước 1; lệnh nhập là bước 2 và chỉ chạy sau khi chủ đã xem bảng và quyết phát hành.

## Việc 10 — kiểm cuối và nghiệm thu độc lập (22/12/2026)

**Quan sát chặn thật (tiêu chí 13).** Sửa hỏng cố ý, chạy bài, hoàn nguyên bằng `git checkout -- <tệp>`, chạy lại:

| Sửa hỏng | Bài đỏ | Hoàn nguyên |
|---|---|---|
| `lyDoChuaGiaoDuoc`: thêm lại vế bán lẻ (`congNoDaiLy > 0 && so.conLai > 0`) | «ADR-0280 tiêu chí 1, 2» (`src/don-dai-ly-theo-no-route.test.ts`) | xanh |
| migration 0241: vô hiệu điều kiện của trigger `bil_debt_line_agent_debt_basis` | «tiêu chí 7» («dấu trên dòng nộp của người không phải bên đặt» không còn bị chặn) | xanh |
| migration 0241: bỏ vế `agent_debt_basis = 0` của trigger «sổ không đổi dấu» | «tiêu chí 4», «tiêu chí 7», bài R-BIL-13 trên dữ liệu tiêu chí 4 | xanh (6 bài) |
| `VI_PHAM_GIU_HO`: tắt vế dòng mang dấu | «R-BIL-13 bản mới trên dữ liệu của tiêu chí 4» | xanh |
| `VI_PHAM_GIU_HO`: tắt vế luật cũ (`so_thuong < 0`) | «R-BIL-13 (VP-01)» của `src/audit-coc-don-huy.test.ts` (bài mới KHÔNG bắt vế này; bài cũ bắt) | xanh |

Ngày quan sát đã ghi vào ba dòng của `docs/SO-HANG-RAO.md`. Người kiểm độc lập tự làm lại ba phép đầu trên bản chép riêng và ra cùng kết quả.

**Lượt kiểm đủ bộ thứ nhất** (lần lưu `03e817910`): `npm run typecheck` 0 lỗi; `npm test` 12.584 đạt, **2 đỏ**, 4 việc để sau có từ trước; bài đo giờ của hook chạy riêng: đạt. Hai bài đỏ là bài canh chung bắt đúng hai chỗ chưa khai, đã khai ở `f7bae1951`:

- `src/tien-la-so-nguyen.test.ts`: cột mới `bil_debt_line.agent_debt_basis` có tên giống cột tiền. Khai ở `KHONG_PHAI_TIEN` (`scripts/cot-tien.mjs`) như các cờ 0/1 khác; cột có `CHECK` chỉ nhận 0 hoặc 1.
- `tests/audit/thung-rac-ho-so-khung.mjs` (bài quét hồ sơ phần 2): `GET /api/ledger/unpaid-summary` nay nhắc hồ sơ trong câu đọc (đơn của đối tác góp theo số nợ). Khai ở `KHONG_DOC_HO_SO` như `POST /api/ledger/balances`: thân chỉ có số đơn, tổng tiền, ngày đi sớm nhất. Bộ canh vẫn tự kiểm route này không bao giờ lộ dấu hồ sơ đã xoá.

Hai danh sách trên, cùng `KIEM_CHUNG_DI` ở việc 2, là ba danh sách của bài canh có thêm mục trong lượt này. Không trần nào đổi. Người kiểm độc lập đã đọc từng mục và kết luận cả ba là «khai đúng sự thật, không nới».

**Thử đầu-cuối trọn bộ** (`npm run test:e2e`, lần lưu `f7bae1951`): 116/116 kịch bản xanh, kiểm bất biến dữ liệu (`audit-invariants`) đạt, 1.016 giây.

**Kịch bản trình duyệt** `don-doi-tac-theo-no-smoke.mjs` (chạy lại sau khi sửa chỗ chọn phần tử ở bước 6): 11/11 bước đạt ở hai khổ 390 và 1280, không vi phạm khả năng tiếp cận mức nặng.

**Người kiểm độc lập** (`nguoi-kiem-doc-lap`, chỉ đọc, lần lưu `f7bae1951`): **«đạt có điều kiện»**, không phát hiện mức Nặng. Tự chạy lại bài của cả 14 tiêu chí (xanh), 48 tệp bài canh, toàn bộ bài của `billing`, `orders`, `shared`, và `npm run typecheck`. Kết luận về điều cấm: bảng quyền, thư mục quyết định, các tệp luật của phiên và bản chép Hiến pháp không có trong phần thay đổi; chỉ thêm migration 0241; hai tệp nguồn bảng tham chiếu đổi đúng theo Đ4, không hơn; các bài cũ bị sửa đều là hệ quả trực tiếp của ADR-0280, không chỗ nào sửa để che lỗi; lệnh chỉ đọc của việc 9 không có đường ghi, không in dữ liệu cá nhân, số «cũ» đúng công thức 3.115, chạy được khi chưa có 0241.

Phát hiện và cách xử lý:

| Mức | Phát hiện | Xử lý |
|---|---|---|
| Vừa 1 | Giữa lúc Kế toán xác nhận khoản nộp theo công nợ và lúc chốt bước, Sổ công nợ ghi «Công ty đang nợ» đối tác đúng số vừa nộp. Người kiểm thử thật: ở đơn của tiêu chí 4, sau khi nộp 250.000 ₫, lệnh «công ty trả» 250.000 ₫ được nhận (201) và Công nợ còn lại quay về 250.000 ₫. Nếu Kế toán trả thật thì công ty chi tiền mà đối tác lại nợ. Không có hàng rào, và Hướng dẫn Kế toán không có câu nào. | **Chờ chủ quyết (câu hỏi 2, nay là câu quan trọng nhất).** ADR-0280 Đ3 mục 4 đã nêu số dư tạm đổi dấu nhưng không nói có chặn chiều «trả» hay không: đó là lựa chọn hành vi, tôi không tự thêm. Việc làm được trong phạm vi: thêm một dòng lưu ý cho Kế toán vào nhật ký thay đổi 3.116 (`7447169e3`). Hướng dẫn Kế toán vẫn chưa có câu nào vì sát trần (câu hỏi 4). **Sửa lời khai ở câu hỏi 2 (mục «Việc 3»):** ở đó tôi khuyến nghị thêm một câu vào Hướng dẫn Kế toán ở việc 8; câu đó KHÔNG được thêm. |
| Vừa 2 | Tiêu chí 10, vế «hai nhóm của Đ1 mục 9», chỉ có bài luật thuần; ô tổng Trang chủ dựng phần thương mại bằng một đường riêng. | **Đã bổ sung** (`7447169e3`): hai bài trên đơn thật trong `src/don-doi-tac-theo-no-0280.test.ts` — đơn mang dấu Tắt mà người lập không phải bên đặt; đơn có bản chụp ghi hai bên được hưởng — kiểm trang đơn (Kế toán, Bán hàng, Đối tác), ô tổng (Kế toán, Bán hàng, Quản trị), bước chốt và cột «Còn thu». Cùng bài dò đã chạy trên bản chép mã 3.115 (`e29c9b2ef`, thư mục tạm ngoài kho): bốn dòng kết quả của hai nhóm **giống hệt** mã mới. Điều nên biết: đơn có hai bên được hưởng bị giữ ở bước chốt bằng câu «Thiếu mức hoa hồng / nhà cung cấp …» (ai xử lý: Kế toán) cả khi công ty đã thu đủ — đó là luật có từ trước, không do lượt này. |
| Nhẹ | Chú thích của `kenhThuCuaDon` bị chú thích hàm mới chen vào giữa. | Đã dời (`7447169e3`). |
| Nhẹ | Hướng dẫn viên: câu «Tiền bạn thu hộ công ty được tính là Tour Đảo đã nhận; tiền khách trả thẳng cho đối tác thì không» chỉ đúng với đơn đi luật công nợ. | Giữ nguyên, ghi cho chủ biết: hai nhóm của Đ1 mục 9 là ngoại lệ hiếm, giải thích thêm cho Hướng dẫn viên sẽ khó đọc hơn; chủ muốn đổi chữ thì nói. |
| Nhẹ | Khối «Kế toán» của trang đơn hiện số «chưa nộp về công ty» cạnh dòng chính (chênh đúng bằng hoa hồng). | Đúng chữ ADR Đ3 mục 1 (khối giữ nguyên); đã nêu ở mục «Việc 8»; trợ lý chấm giao diện được hỏi riêng điểm này. |
| Nhẹ | Cửa sổ đua rất hẹp: giữa lúc đọc Công nợ còn lại và lúc ghi lô, một thay đổi khác làm nợ giảm có thể khiến khoản nộp vượt trần. | ADR Đ3 mục 3 đã chấp nhận (trần chỉ canh ở mã); R-BIL-13 bản mới bắt sau khi đơn qua bước. Không sửa. |
| Nhẹ | Trigger `credit_approval_state` của migration 0239 còn chữ «Khách đã trả đủ» trong câu báo thô. | Không sửa được (migration đã áp; cấm sửa). Câu này không ra người dùng: lỗi 500 đã được máy chủ che. Ghi làm việc để sau nếu chủ muốn một migration dọn chữ. |
| Chưa có bài | Thực tập là người lập đơn nhận số nợ ở đơn của mình (bảng «ai thấy gì» của ADR). | **Đã thêm bài** (`7447169e3`): Thực tập người lập nhận 900.000 ₫ bằng số phiếu; Thực tập ngoài phạm vi 403; ô tổng 403. |

**Điều người kiểm độc lập chưa kiểm (tôi đã chạy):** thử đầu-cuối, kịch bản trình duyệt, `npm test` đủ bộ. **Điều không ai kiểm được trong lượt này:** lệnh chỉ đọc với `--db remote` và dữ liệu bản chạy thật (chỉ chủ chạy); hành vi trên D1 thật (mọi bài chạy trên SQLite tạm và `wrangler dev` ở máy này); tốc độ ô tổng Trang chủ khi có nhiều đơn đang mở (nay gọi hàm công nợ cho mọi đơn đang mở — chỉ đọc mã, chưa đo); iPhone thật.

**Trợ lý chấm giao diện** (`nguoi-danh-gia-giao-dien`, chỉ đọc, lần lưu `7447169e3`): tự chạy lại kịch bản (11/11 đạt), xem 6 trong 15 ảnh, chưa chạy máy đo T1–T15. Kết luận: **còn một phát hiện mức Nặng**, ba phát hiện mức Nhẹ.

| Mức | Phát hiện | Xử lý |
|---|---|---|
| Nặng | Trang đơn của Kế toán, đơn mà đối tác đang giữ tiền khách (ảnh `01-don-no-ke-toan-390.png`, `-1280.png`): dòng chính «Đối tác nợ Tour Đảo 1.000.000 ₫», ngay dưới trong khối «Kế toán» là «… còn 1.270.000 ₫ chưa nộp về công ty» kèm nút «Đã nộp về công ty». Hai số cùng nói về một đối tác, chênh đúng hoa hồng 270.000 ₫; số thứ hai có nút bên cạnh nên dễ bị coi là số phải thu. | **Câu hỏi 5 cho chủ (nên trả lời trước khi phát hành).** ADR-0280 không nói tới khối «Kế toán», và «chưa nộp về công ty» là chữ chủ đã chọn 18/10/2026, nên đổi hay ẩn dòng này là lựa chọn về chữ và hành vi: tôi dừng, không tự sửa. Đọc mã (`web/order.ts`, hàm `khoiKeToan`): nút «Đã nộp về công ty» ghi quyết toán trực tiếp ĐÚNG số đang giữ 1.270.000 ₫ (đường cũ, trần cũ là số đang giữ — ADR-0280 Đ3 mục 1 giữ nguyên đường này), máy chủ nhận; sau đó dòng chính thành «Tour Đảo cần trả lại đối tác 270.000 ₫». Sổ chỉ đúng nếu đối tác thật sự chuyển cả 1.270.000 ₫; nếu đối tác chỉ chuyển 1.000.000 ₫ (số nợ) mà Kế toán bấm nút này thì sổ ghi thừa 270.000 ₫. Nút và số này có từ trước bản 3.116 (bản 3.115 cũng vậy); cái mới là hai số nay đứng cạnh nhau trên cùng trang. Đường đúng cho ca «đối tác chuyển đúng số nợ» là khoản nộp (đối tác bấm «Đã chuyển tiền» hoặc văn phòng ghi thay, rồi Kế toán xác nhận). Ba phương án: (a) giữ nguyên lượt này; (b) **khuyến nghị** — ở đơn đi luật công nợ, dòng của bên đặt trong khối «Kế toán» ghi rõ đó là tiền khách đối tác đang giữ, gồm cả hoa hồng (chủ chọn chữ, ví dụ «… đang giữ 1.270.000 ₫ tiền khách, gồm hoa hồng 270.000 ₫»); (c) ở đơn đi luật công nợ, bỏ dòng của bên đặt khỏi khối «Kế toán», chỉ còn dòng chính và nút ghi nhận nộp. |
| Nhẹ | Hộp «Đang giữ đơn … Ai xử lý: Đối tác, Kế toán.» chữ nhỏ và nhạt; ở tài khoản Đối tác câu này nói «Đối tác còn nợ Tour Đảo» (ngôi thứ ba) trong khi dòng chính nói «Bạn còn phải trả». | Không sửa: khung hộp có từ trước; câu là chữ đã duyệt ở ADR-0279 và máy chủ gửi một câu cho mọi người xem. Ghi cho chủ biết. |
| Nhẹ | Trang chủ khổ 390, danh sách «Đơn đi»: nhãn «Tour Đảo cần trả lại đối tác» dài làm hàng chật; đơn đã đủ vẫn hiện «Đối tác nợ Tour Đảo 0 ₫»; số viết rút gọn ở danh sách, viết đủ ở ô «Còn thiếu». | Có từ ADR-0279 (cột «Còn thu»), lượt này không đổi danh sách. Ghi làm việc để sau. |
| Nhẹ | Hộp hỏi lại của bước chốt: câu «Máy sẽ ghi khách đã trả đối tác 270.000 ₫» khó hiểu với người vừa bấm «Xác nhận đối tác đã trả đủ». | Câu của ADR-0279, lượt này không đổi. Ghi cho chủ biết. |

**Lượt kiểm đủ bộ thứ hai, lượt chót** (sau mọi phần sửa ở trên; mã của lần lưu `7447169e3` cùng các tệp tài liệu của việc 10): `npm run typecheck` 0 lỗi; `npm test` 12.589 đạt, **0 đỏ**, 4 việc để sau có từ trước; bài đo giờ của hook chạy riêng: đạt; mã thoát 0. Thử đầu-cuối không chạy lại: sau lượt 116/116 chỉ có thêm bài kiểm, một dòng nhật ký thay đổi, dời một chú thích và tài liệu — không đổi hành vi máy chủ.

**Trước khi đưa lệnh nhập** (22/12): đã lấy tin mới từ kho chung, bản chính vẫn ở `48615e3f7` và là tổ tiên của nhánh; số migration 0241 và số phiên bản 3.116 còn trống ở mọi nhánh.

**Bộ chặn tệp luật chặn nhầm một lần (22/12, việc 10).** Lệnh ghi mục này vào sổ bằng dòng lệnh bị hook từ chối vì nội dung có nhắc tên thư mục quyết định; không tệp luật nào bị đụng. Tôi ghi lại bằng công cụ sửa tệp. Không coi đây là lỗi của hàng rào (chặn thừa, không chặn thiếu).

**Đính chính sau lượt đọc lại độc lập (22/12, chủ nhắn «giải thích thêm bằng Subagent»).** Một trợ lý chỉ đọc đọc lại quyết định, báo cáo kết quả và mã; người thi công đối chiếu lại bốn điểm bằng lệnh tìm và đọc mã (không chạy bài nào thêm).
- Câu hỏi 2 ở trên viết «Kế toán nhìn màn đó có thể bấm «công ty trả»» là **nói quá**: `grep "ledger/settlements" web` chỉ ra một chỗ, `web/order.ts` hàm `khoiKeToan`, và chỗ đó gửi chiều nộp. Màn Sổ công nợ (`web/so-cong-no.ts`) chỉ xem. Đường «trả lại» có trên màn hình là `web/dieu-chinh-cong-no.ts`, loại «Quyết toán (nộp / trả)», qua `/api/ledger/adjustments`, có người thứ hai duyệt. Máy chủ vẫn nhận lệnh trả gọi thẳng (đúng như người kiểm độc lập đã thử). Hệ quả: câu hỏi 2 không còn chặn phát hành; khuyến nghị đổi từ (b) sang (c) trước, (b) lượt sau.
- Câu hỏi 5 rộng hơn: `service.ts` tính `dangGiu` từ số dư sổ chưa có dòng hoa hồng (dòng này ghi lúc chốt bước), nên sau khi đối tác nộp đúng số nợ, khối «Kế toán» vẫn còn dòng «… còn <hoa hồng> chưa nộp về công ty» kèm nút. Đọc từ mã, chưa chạy thử, chưa có ảnh.
- Lệnh chỉ đọc (`scripts/bang-don-doi-so-adr-0280.mjs`) chỉ liệt kê đơn có số nợ cũ khác số nợ mới. Đơn bị chặn mới ở bước chốt (bán lẻ đủ, đối tác còn nợ) mà số nợ không đổi thì không vào bảng. Thêm một dòng đếm nhóm này là việc ngoài tiêu chí 14: chờ chủ nói có cần không.
- Ví dụ số đúng của kịch bản trình duyệt: giá bán 2.700.000 ₫, hoa hồng 270.000 ₫, giá đại lý 2.430.000 ₫, khách đã trả đối tác đủ, đối tác đã nộp 1.430.000 ₫ ⇒ còn nợ 1.000.000 ₫ và đang cầm 1.270.000 ₫.

## Câu hỏi 5 — chủ trả lời 22/12/2026: «Ghi rõ tiền đang giữ» (việc 6 đóng)

- **Lời chủ** (ở phiên thi công, bấm nút trả lời của câu «Hai số đứng cạnh nhau ở trang đơn của Kế toán: bạn chọn xử lý thế nào?»): «Ghi rõ tiền đang giữ». Câu mẫu đã trình trong cùng lượt: «… đang giữ 1.270.000 ₫ tiền khách của đơn này, gồm cả hoa hồng».
- **Đã làm:** ở đơn đi luật công nợ CHƯA chốt bước, dòng của bên đặt trong khối «Kế toán» của trang đơn ghi «<tên> đang giữ <số> tiền khách của đơn này, gồm cả hoa hồng» (`cauTienDangGiu`, `src/shared/nut-khoan-thu.ts`; gọi ở `khoiKeToan`, `web/order.ts`). Mọi dòng khác (nhân viên, hướng dẫn viên, đơn không đi luật công nợ, đơn đã chốt bước) giữ câu chủ duyệt 18/10. Chỉ đổi chữ: nút «Đã nộp về công ty», số nút ghi và máy chủ không đổi.
- **Kiểm:** bài «ADR-0280 câu hỏi 5» đỏ trước, xanh sau; kịch bản trình duyệt của ADR-0280 11/11 ở hai khổ, bước 1 kiểm thêm câu mới. Trợ lý chấm giao diện xem lại hai ảnh `01-don-no-ke-toan-390/1280`: phát hiện Nặng cũ «đã hết», không có Nặng mới; một điểm Nhỏ (khổ 390 câu xuống ba dòng, chữ «hồng» đứng lẻ cạnh nút) và một điều cần chủ biết (nút vẫn đứng sau số tiền đang giữ, đúng như chủ chọn giữ nút).
- **Lỗi gặp và cách sửa:** lượt `npm test` sau khi sửa đỏ 1 bài — bài canh «giao diện hỏi bảng quyền» thấy trang đơn nhập một tệp `src/shared` có hàm hỏi thẳng mã quyền Kế toán. Không thêm mục miễn: dời hàm chữ sang tệp chữ của thẻ Thanh toán. Lần lưu `80fab4425`, `3dd62123c`.
- **Bảng việc gốc:** việc 6 xong ⇒ xong 9 / 10 (việc 9 chờ chủ chạy lệnh chỉ đọc).

## ADR-0281 — làm chung lần phát hành (việc B1 đến B6, 22/12/2026)

**Nguồn việc.** Tin của phiên lập kế hoạch gửi sang phiên thi công: chủ duyệt quyết định bổ sung 0281, nguyên văn «Duyệt 0281», chọn làm chung lần phát hành. Người thi công đã tự mở tệp quyết định sau khi gộp nhánh tài liệu (lần lưu gộp `d8da32332`): dòng Trạng thái ghi accepted 22/12/2026; sổ hạn có khoá `xay_tren_cho_phep_adr_0281` ở cả HC-5.19 và HC-4.2. Kế hoạch: `2026-12-22-adr-0281-khoan-nop-truoc-ke-hoach.md`.

**Xây trên lỗ đang hở: HC-5.19, HC-4.2** (chủ cho phép kèm lời duyệt, như ADR-0280). Không migration, không trigger, không sửa tệp 0241, không đổi ô quyền nào.

| Việc | Đã làm | Bằng chứng | Lần lưu |
|---|---|---|---|
| B1 | Hàm thuần `nopTruocChoChot` (Đ1); tầng đọc dòng sổ mang cột dấu (`LINE_COLS`, `LineDbRow`, `toLineRow`) | Bảng ca ở `rules.test.ts` (tiêu chí 1, 3, 4, 5, 8, đã qua bước, không dòng mang dấu) đỏ rồi xanh | `655c10adf` |
| B2 | `ghiQuyetToan` chiều «trả»: trần = số công ty đang nợ − khoản nộp trước; mã `tra_khoan_nop_truoc`; câu chặn chữ chủ duyệt | Năm bài route «ADR-0281 tiêu chí 1 đến 8» đỏ rồi xanh; chiều «nộp» không bài nào đổi | `5a33a0703` |
| B3 | Sổ công nợ phía máy chủ: hàng có `nopTruoc`, `dangGiu` là số dư còn lại; `tongNopTruoc`; chi tiết có nhóm `nopTruoc`, `conLai`; cờ «lệch» gồm nhóm mới | Bài «tiêu chí 9 (máy chủ)» ba ca và ca số dư sổ bằng 0; bài đối chiếu «tiêu chí 10»; bài so đôi «còn số dư» xanh | `c857f5b23`, `64f37bffd` |
| B4 | Màn Sổ công nợ sáu chỗ; câu báo không xoá được hồ sơ thêm «nộp trước» | Bài chữ đỏ rồi xanh; kịch bản trình duyệt mới 8/8 ở hai khổ; trợ lý chấm: sáu chỗ khớp bảng, **còn một phát hiện Nặng ngoài điều quyết định nêu** (dưới đây) | `64f37bffd` |
| B5 | Khái niệm «Đối tác nộp trước» ở bảng từ ngữ; dòng nhật ký 3.116 viết lại; tài liệu thiết kế, sổ tay sửa đổi, sổ hàng rào, bảng kịch bản trình duyệt; áp chữ câu hỏi 5 | Bài canh bảng từ ngữ, nhật ký thay đổi, Hướng dẫn và 1.297 bài canh tài liệu xanh | lần lưu của mục này |

**Chi tiết cần người sau biết.**
- **Tiêu chí 4** dựng được bằng lệnh thật: yêu cầu điều chỉnh loại hoàn khách (bên nợ là công ty, bên được nợ là đối tác) 100.000 ₫, người thứ hai duyệt ⇒ sổ ghi công ty nợ 350.000 ₫.
- **Tiêu chí 5** dựng được bằng lệnh thật: 2 khách × 2.500.000, giảm 400.000, bớt còn 1 khách; Công ty thu 2.000.000, Kế toán ghi khách trả đối tác 100.000 ⇒ nợ 250.000, đang giữ 100.000; nộp 250.000 mang dấu ⇒ sổ ghi công ty nợ 150.000.
- **Tiêu chí 8 KHÔNG dựng được bằng lệnh thật.** Ở loại đơn duy nhất mà sổ ghi công ty nợ sau khi nộp (giảm giá lớn hơn hoa hồng sau khi bớt khách), lệnh «Đổi khách» trả 409 `discount_exceeds_commission`. Bài route đổi bên đặt thẳng trên dữ liệu thử rồi gọi lệnh «trả» thật; luật thuần của ca này có ở `rules.test.ts`.
- **Khoản này hiếm trong luồng thường.** Lệnh ghi khoản nộp tự ghi kèm «Khách đã trả bạn X ₫» (phần bán lẻ chưa thu), nên sổ chỉ ghi ngược khi bán lẻ đã thu đủ mà đối tác vẫn còn nợ, tức đơn có giảm giá lớn hơn hoa hồng (thường do bớt khách sau khi lập).
- **Bài cũ đổi có chủ ý:** bài «Đ3 mục 4» của ADR-0280 trước khẳng định hàng Sổ công nợ là −250.000 và ô «Công ty đang nợ» 250.000; nay khẳng định số dư còn lại 0, nộp trước 250.000, ô «Công ty đang nợ» 0.
- **Thứ tự hàng ở danh sách** vẫn xếp theo độ lớn số dư còn lại; bên chỉ có khoản nộp trước (số dư còn lại 0) đứng cuối. Quyết định không nói tới thứ tự nên không đổi.
- **Lệnh chỉ đọc của việc 9** không đếm được đơn đang trong khoảng chờ ở bản chạy thật (cột dấu chưa có ở đó); không thêm cột vào lệnh, đúng kế hoạch.

**Thấy chặn thật (tiêu chí 11, 22/12/2026):** bỏ `nopTruoc` khỏi lời gọi `kiemQuyetToan` trong `ghiQuyetToan` ⇒ bài «ADR-0281 tiêu chí 1, 2» đỏ (lệnh trả 1 ₫ được nhận, 201 thay vì 409); hoàn nguyên bằng `git checkout` ⇒ xanh. Đã ghi dòng vào sổ hàng rào.

**Trợ lý chấm giao diện, màn Sổ công nợ (lần lưu `64f37bffd`; xem trọn bảy ảnh, không chạy máy đo):** sáu chỗ của Đ3 mục 2 khớp bảng ở cả hai khổ; không lộ chữ Anh, mã thô, chữ đã loại.

| Mức | Phát hiện | Xử lý |
|---|---|---|
| Nặng | Cuối trang chi tiết, hai dòng «Cộng các đơn» và «= Số dư» vẫn mang số ÂM theo sổ (ca i: −250.000 ₫ ✓ Khớp, ngay dưới «Công ty nợ 0 ₫»; ca ii: −350.000 ₫; ca iii: −150.000 ₫). Người đọc quen «số âm là công ty nợ» có thể vẫn hiểu là tiền phải trả lại. | **Câu hỏi 6 cho chủ (dừng phần này).** Bảng sáu chỗ của quyết định chỉ nói thêm dòng «Nộp trước» và «Công ty nợ» không cộng khoản này; không nói hai dòng tổng cuối trang hiện số nào. Kế hoạch dặn: thấy một ô cũ đổi nghĩa ngoài điều quyết định nêu thì dừng và hỏi. Ba phương án: (a) giữ nguyên — hai dòng đó là số theo sổ, cộng đủ ba dòng trên thì khớp; (b) **khuyến nghị** — hai dòng tổng hiện SỐ DƯ CÒN LẠI (đã bỏ khoản nộp trước ra), dòng «Nộp trước» đứng riêng sau cùng; không cần chữ mới, cờ «lệch» vẫn do máy chủ so với sổ; (c) giữ số theo sổ nhưng đổi nhãn cho rõ (cần chủ chọn chữ). |
| Nhỏ | Khổ 390: hàng hai vế «… · Nộp trước …» dài, ký hiệu «₫» có chỗ rớt xuống dòng một mình. | Không sửa lượt này (cách ngắt dòng của số tiền có từ trước); ghi cho chủ biết. |
| Nhỏ | Câu giới thiệu đầu trang Sổ công nợ chưa nhắc «nộp trước»; nhóm mới không có dòng giải thích. | Cần chữ mới ngoài các chữ chủ đã duyệt ⇒ không tự thêm; ghi cho chủ biết. |
| Nhỏ | Khổ 1280: hàng một vế xếp một dòng, hàng hai vế xếp hai dòng. | Bố cục hàng có từ trước; không đổi. |

### Việc B6 — hai lượt soát chỉ đọc trước lượt kiểm dài cuối (22/12/2026)

**Cổng kiểm tự động lúc dừng lượt** báo đỏ hai bài của `src/doc-dong-so-phi.test.ts` trên lần lưu `652fca9ca`: (1) bài đếm chỗ gọi `soDuCap` trong luật — `nopTruocChoChot` thêm một lời gọi (4 thành 5); (2) bài dò dạng lời gọi `kiemQuyetToan` ở lệnh nộp / trả — người thi công đã đặt một biến trung gian nên chuỗi không còn khớp. Sửa ở `6411df243`: khai thêm lời gọi kèm lý do (mọi dòng giữa bên và công ty, kể cả phí — đúng tập dòng trần lệnh «trả» đang cộng), và trả lời gọi về dạng cũ; biểu thức dò của bài canh KHÔNG đổi, không nhóm nào bị nới. Người thi công đã không chạy bài này ở B1, B2 vì nó nằm ngoài thư mục của phần sổ tiền — lỗi của người thi công, lộ ra nhờ cổng.

**Lượt `npm test` giữa chừng** (mã của `6411df243`): 12.601 đạt, 0 đỏ, 4 việc để sau có từ trước; bài đo giờ của hook: đạt.

**Người kiểm độc lập** (`nguoi-kiem-doc-lap`, chỉ đọc, soát lần lưu `652fca9ca` trong bản sao riêng): kết luận **«không đạt» ở đúng lần lưu đó**, vì bộ `npm test` đỏ hai bài nêu trên (cùng hai bài cổng đã báo; đã sửa ở `6411df243` trước khi báo cáo về), và ghi rõ «chỉ sửa hai bài canh đó thì kết luận thành đạt có điều kiện». Logic của ADR-0281 và phần bổ sung của ADR-0280: đúng. Phần sửa `6411df243` và các lần lưu sau đó CHƯA được người kiểm độc lập soát lại.

| Mức | Phát hiện | Xử lý |
|---|---|---|
| Nặng 1 | Hai bài canh `doc-dong-so-phi` đỏ vì B1, B2; người thi công không báo | Đã sửa ở `6411df243` (khai, không nới); lượt `npm test` sau đó sạch |
| Vừa 2 | Bài «(9) Xem đủ số…» của `src/modules/dang-ky/xac-minh-route.test.ts` đỏ trong lượt chạy cả bộ của người kiểm, xanh khi chạy riêng (31/31); tệp không đổi ở lần thi công này | Chập chờn khi máy tải (lúc đó có ba việc chạy song song). Lượt `npm test` của người thi công: xanh. Theo dõi ở lượt kiểm cuối |
| Nhẹ 3 | Chưa có bài cho khoản phân định và phí đưa đón cùng đơn với khoản nộp trước (người kiểm tự tính và chạy thử: đúng, khớp) | Đã thêm bài ở `rules.test.ts`: nộp trước 180.000 ₫, cộng các nhóm bằng số dư sổ, lệnh trả 1 ₫ bị chặn |
| Nhẹ 4 | Câu «… đang giữ … gồm cả hoa hồng» chỉ hiện cho người xem nhận được số nợ của đơn; người trong khối «Kế toán» mà không nhận số đó vẫn thấy câu cũ | Đúng thiết kế (điều kiện dựa trên trường máy chủ gửi); ghi cho chủ biết |
| Nhẹ 5 | Câu đọc mới quét dòng sổ theo cột dấu, không có chỉ mục | Quy mô hiện tại ổn; không thêm migration (quyết định cấm) |
| Nhẹ 6 | Số điện thoại trong kịch bản trình duyệt mới thuộc dải giả đã dùng ở các kịch bản cũ | Không phải số thật; giữ |

Người kiểm tự làm lại phép thử «thấy chặn thật»: bỏ `nopTruoc` ở lệnh «trả» ⇒ 5 bài đỏ; bỏ `− w` ở phép cộng các nhóm ⇒ 3 bài của tiêu chí 9, 10 đỏ; hoàn nguyên, xanh. Mười một tiêu chí: 10 có bài, tiêu chí 9 «một phần» (phần vẽ trên màn chỉ có kịch bản trình duyệt, người kiểm không chạy). Người kiểm xác nhận: không đường nào khác chèn được dòng «trả» một người; không ca nào trần bị nới (tự thử chín ca); lệnh chỉ đọc không phát câu nào nhắc cột dấu; điều cấm không bị chạm. Không kiểm: e2e, kịch bản trình duyệt, màn thật, tranh chấp ghi đồng thời, `kiem-truoc-nhap`.

**Trợ lý đối chiếu thay đổi với hai quyết định** (chỉ đọc, `e29c9b2ef..652fca9ca`; kiểm bằng máy 141 tệp của lần đổi tên, 75 tệp chỉ đổi tên, phần dư bằng 0): **không thấy thay đổi nào thuộc loại «làm thêm»**. Năm chỗ vùng xám, không chỗ nào phải gỡ: câu báo 409 khi lệnh chốt kèm khoản thu (đã là câu hỏi 1); nút «Nhập khoản thu» của đối tác đổi chỗ đứng vì dòng «Còn lại» đã bỏ; câu Hướng dẫn Kế toán «chỉ bấm được khi đối tác hết nợ» nói rộng hơn mã (dính câu hỏi 4 về trần độ dài); ba câu giải nghĩa ở bảng từ ngữ do người thi công viết lại theo quyết định; một câu báo ở Thùng rác viết lại theo tên bước mới. Bốn chỗ thiếu so với quyết định, đều là tài liệu: mục việc để sau chưa ghi trạng thái hai mã (đã bổ sung, `7d7fae533`); bảng từ ngữ thiếu nhãn «Bạn còn phải trả Tour Đảo» (đã bổ sung, cùng lần lưu); báo cáo kết quả chưa có phần ADR-0281 (làm ở cuối B6); trigger của migration 0239 còn chữ cũ (không sửa được tệp đã có; người dùng không thấy).

**Còn lại của B6:** câu trả lời của chủ cho câu hỏi 6; rồi MỘT lượt kiểm dài cuối trên đúng mã sẽ nhập (`typecheck`, `npm test`, e2e đủ bộ, hai kịch bản trình duyệt, `kiem-truoc-nhap`); báo cáo kết quả bản mới; bảng đơn đổi số cho chủ trước lệnh nhập.

### Câu hỏi 6 — chủ trả lời 22/12/2026: «Số dư còn lại» (việc B4 đóng)

- **Lời chủ** (bấm nút trả lời của câu «Hai dòng tổng cuối trang chi tiết Sổ công nợ nên hiện số nào?»): «Số dư còn lại».
- **Đã làm** (`5d55930ee`): máy chủ gửi thêm `congConLai` (= đang giữ − công ty nợ + khoản phân định); màn vẽ «Cộng các đơn» = `congConLai`, «= Số dư» = `conLai`, dòng «Nộp trước» đứng riêng sau cùng. Không chữ mới; màn không tự cộng. Khi sổ lệch thật, dòng «Số dư sổ … — lệch …» và cảnh báo đỏ vẫn hiện (`conLai − congConLai` luôn bằng `lech`).
- **Kiểm:** bài route của tiêu chí 9 đỏ trước, xanh sau; kịch bản trình duyệt 8/8 ở hai khổ, khẳng định nguyên khối cộng của ba ca. Trợ lý chấm giao diện (xem trọn sáu ảnh): phát hiện Nặng cũ «đã hết», không có Nặng mới; hai điểm Nhỏ về bố cục (khổ 390, ca công ty nợ thật: chữ «Khớp» rớt xuống dòng hai vì số âm dài; ô «= Số dư» không thẳng cột phải với các số khác — cái sau có từ trước).
- **Người kiểm độc lập, lượt ba** (chỉ đọc, bốn lần lưu `6411df243..5d55930ee`): **«đạt»**; kết luận gộp cho phần ADR-0281 ở `5d55930ee`: «đạt». Không phát hiện Nặng hay Vừa. Xác nhận: việc khai ở bài canh đúng sự thật, không nới; hành vi `ghiQuyetToan` như ở lượt soát trước; hai đẳng thức của `congConLai` luôn đúng; màn chỉ vẽ trường máy chủ gửi; điều cấm không bị chạm. Tự chạy: kiểm kiểu 0 lỗi, 110 bài ở bảy tệp đạt. Không chạy `npm test` đủ bộ, e2e, kịch bản trình duyệt.
- **Kịch bản trình duyệt của trang đơn** chạy lại trên mã cuối: 11/11.
- **Bản chính** vẫn ở `48615e3f7` và là tổ tiên của nhánh (đã lấy tin mới 22/12 tối); số migration 0241 và số phiên bản 3.116 còn trống.
- **Bảng việc ADR-0281:** xong 5 / 6. Còn của B6: lượt kiểm dài cuối `npm run kiem-truoc-nhap` trên lần lưu chứa mục này (kết quả ở báo cáo máy gắn mã lần lưu và ở lời báo cho chủ, không ghi thêm vào kho để mã không đổi sau khi kiểm); chủ chạy lệnh chỉ đọc; chủ chạy lệnh nhập và triển khai.
- **Báo cáo kết quả bản mới:** `docs/superpowers/specs/2026-12-22-adr-0280-0281-ket-qua.md`.

### Lượt kiểm cuối — rút gọn theo lời chủ (22/12/2026, tối)

- Người thi công khởi chạy `npm run kiem-truoc-nhap` trên lần lưu `00343f1fe` và báo chủ thời gian khoảng 45 phút. **Chủ trả lời, nguyên văn: «chỉ chạy bộ kiểm 10 phút thôi».** Người thi công dừng lượt đó bằng đúng mã việc nền của mình và gỡ khoá chạy do chính lượt đó để lại (tiến trình giữ khoá đã dừng).
- Lúc dừng, hai bước đầu của lượt đó ĐÃ XONG trên đúng mã `00343f1fe`: **kiểm kiểu 0 lỗi; `npm test` 12.602 đạt, 0 đỏ, 4 việc để sau có từ trước; bài đo giờ của hook đạt.** Bước thử đầu-cuối mới chạy tới kịch bản thứ 59 trong 116, chưa kịch bản nào đỏ; bước đo khung chưa chạy. Vì lượt bị dừng nên KHÔNG có báo cáo máy gắn mã lần lưu (`--doc` sẽ không thấy).
- Như vậy trên mã sẽ nhập: bộ kiểm đầy đủ sạch; thử đầu-cuối đủ bộ gần nhất (116/116) là trên `f7bae1951`, trước các việc B1 đến B4 của ADR-0281 và phần chữ của câu hỏi 5, 6; đo khung màn hình chưa chạy ở máy lần nào cho nhánh này. Hai phần đó để máy GitHub kiểm lúc chủ chạy lệnh nhập; đỏ thì mất một lượt nhập. Đây là chỗ lệch so với cột «Xong khi» của việc B6 (đòi `kiem-truoc-nhap` xanh), làm theo lời chủ.
- Lần lưu chứa mục này chỉ thêm chữ vào sổ và bảng việc (tệp tài liệu), không đổi mã đã kiểm.


## Phát hành 3.116 — chủ tự chạy (23/12/2026, sáng)

- **Tin từ phiên lập kế hoạch (sáng 23/12, chỉ để biết):** bản này vướng 13 tệp với bản «Rà tên nút» (`claude/loving-rosalind-f331e2`, cũng ghi số 3.116); thứ tự đề nghị là bản này nhập trước. Người thi công kiểm lại bằng lệnh chỉ đọc: đúng 13 tệp; không sửa gì.
- **Việc 9 đóng.** Chủ chạy `node scripts/bang-don-doi-so-adr-0280.mjs --db remote` ở thư mục làm việc này, TRƯỚC lệnh nhập. Kết quả máy in: 66 đơn đang mở (đã xác nhận, chưa Hoàn thành); 65 đi luật công nợ; nhóm còn đi luật bán lẻ vì bản chụp hoa hồng: 0; nhóm còn đi luật bán lẻ vì mang dấu Tắt mà người lập không phải bên đặt: 1; đơn khách lẻ kiểu cũ: 0; đơn đứng tên «Khách lẻ»: 0; **đơn bị đổi số nợ khi phát hành: 0**. Bảng không đếm đơn mới bị giữ ở bước chốt mà số nợ không đổi, cũng không đếm đơn có khoản nộp trước (đã nói với chủ trước khi chủ nhập).
- **Lệnh nhập.** Chủ chạy `npm run day-len -- claude/modest-napier-2b7a3e`. Lệnh dừng hỏi lý do vì `scripts/cot-tien.mjs` đổi một dòng (khai cột `bil_debt_line.agent_debt_basis` là dấu 0/1, không phải tiền). Lý do chủ gõ: «Khai cột dấu 0/1 mới của migration 0241 (ADR-0280) là không phải tiền; không nới luật cho cột tiền nào». Lượt «Kiểm đủ bộ» trên GitHub XANH lúc 2026-12-22T23:53:35Z; đây là lượt thử đầu-cuối và đo khung đầu tiên chạy trọn trên mã cuối.
- **Triển khai.** Chủ chạy `npm run trien-khai`: áp migration `0241_nop_theo_cong_no_dai_ly.sql`, deploy, kiểm bất biến dữ liệu trên bản chạy thật ĐẠT (6 cảnh báo có từ trước), cổng phiên bản sau deploy ĐẠT. Khối máy in đã chép nguyên văn vào `docs/HANDOFF-N1.md` mục «TRẠNG THÁI TRIỂN KHAI».
- **Người thi công xác nhận chỉ đọc sau triển khai:** `GET /api/auth/config` trả `version: 3.116`, bảo trì tắt; `origin/main` = `3b26f1b17`. Người thi công không chạy lệnh nào ghi lên bản chạy thật.
- **Bảng việc:** ADR-0280 xong 10 / 10; ADR-0281 xong 6 / 6.
- **Còn treo:** bảy điểm ở `docs/HANDOFF-N1.md`, đoạn «Còn treo sau lần này (ADR-0280, ADR-0281)». Lần lưu chứa mục này chỉ đổi tài liệu, cần một lượt nhập nữa, không cần triển khai.
