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
