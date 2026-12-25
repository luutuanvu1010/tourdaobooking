# Kế hoạch thi công: sổ chỉ ghi luồng A và luồng B chỉ lập phiếu thu (quyết định B cùng C)

> Hồ sơ có ngày (25/12/2026), bản 1. Chuẩn: thư mục `docs/superpowers/specs/2026-12-24-tach-hai-luong-de-xuat/` gồm `TRANG-GHEP.md` (thắng khi lệch), `B-so-chi-ghi-luong-a.md`, `C-luong-b-chi-lap-phieu-thu.md`, `A-cua-mo-ve-va-han-muc.md`; lời duyệt của chủ 25/12/2026 «ok theo khuyến nghị» (mọi câu hỏi lấy phương án khuyến nghị, liệt kê ở đầu trang ghép). Người lập kế hoạch không thi công, không nghiệm thu.
> Viết tắt: `B/`, `O/`, `R/` = `src/modules/` billing, orders, receipt; `S/` = `src/shared/`; `M/` = `migrations/`; `W/` = `web/`. «Đơn dấu 1» = đơn mang dấu luật mới, «dấu 0» = mọi đơn còn lại; K, X, T, M như đầu bản C, R = số «còn phải thu hộ» (C Đ6 mục 1). Số dòng đo trên mã `9418fd4d` (đã tự mở từng chỗ); sau bản vá «Tôi thu» và A sẽ lệch, tìm theo TÊN hàm ghi kèm.

## Điểm xuất phát

- Thứ tự phát hành cứng: vá lỗi «Tôi thu» → A → B cùng C. Nhánh thi công tạo từ `main` SAU khi hai việc trước đã gộp. Trước dòng mã đầu tiên kiểm ba dấu hiệu, thiếu một thì dừng, báo điều phối: (1) có `scripts/bang-don-dinh-l1.mjs`; (2) `tienDonVe` (`B/dat-coc.ts:44`) mở vé đơn đối tác chỉ theo Công nợ còn lại, cả ba nhóm người lập; (3) `S/ket-qua-quet.ts` có câu vàng chung của A Đ9.
- Đã có, dùng lại, không viết bản thứ hai: hàm «Công nợ đại lý» `congNoNhieuDon` (`B/cong-no-dai-ly.ts:49`); vị từ «đối tác trả phí» `VE_BEN_DAT_HUONG` (`O/chang-hanh-khach-repo.ts:523`) và khuôn hàm thuần `S/phi-ben-dat.ts`; `kiemQuyetToan`, `nopTruocChoChot` (`B/rules.ts:339-372`); lệnh «trả» `ghiQuyetToan` (`B/service.ts:1016`, chưa có nút nào gọi); khuôn mốc chỉ-thêm `prc_transfer_fee_start` (`M/0165`, `src/modules/pricing/phi-don-route.ts:185-207`).
- Ở gốc: migration lớn nhất `0241`; `B/` không có câu SQL nào đọc `declared_deposit`. Phiên khác đang chép ADR vào thư mục làm việc (chưa lưu lúc lập kế hoạch): ADR-0282 = A, ADR-0283 = B, ADR-0284 = C, kèm mục lục và dòng «rút» của ADR-0183.

## Điểm dừng phải có lời chủ

| # | Điều | Trạng thái | Chặn gì |
|---|---|---|---|
| D1 | Xây khi HC-5.19, HC-4.2 còn mở | **ĐÃ CÓ**: chủ trả lời «cho phép» 25/12/2026 (nguyên văn ở đầu trang ghép, gạch «Cập nhật 25/12/2026») | Không còn chặn lát migration. Việc của L0: ghi khoá `xay_tren_cho_phep_adr_<số>` vào `docs/quyen-hoan.json` theo khuôn `xay_tren_cho_phep_adr_0281` (ADR của B và của C, ở cả hai mục HC, đúng dòng «Xây trên lỗ đang hở» của hai ADR), chép nguyên văn câu hỏi và câu trả lời; đầu tệp migration nhắc tên khoá |
| D2 | Ca sổ vàng mới được chủ hoặc Kế toán xác nhận từng đồng (Hiến chương 5.17) | CHỜ | Không chặn viết mã. Chặn báo «đạt» L5, L6, L7 và chặn gộp nhánh: lúc gộp, số ca «chờ xác nhận» bằng 0 |
| D3 | Ý kiến Kế toán bằng văn bản: chứng từ, thuế khi sổ ghi «đối tác trả theo giá đại lý»; cách trả lại đối tác ngoài đời; tiền mặt chờ Kế toán có tính là hướng dẫn viên đã thu không | CHỜ | Chặn bắt đầu L5, L6 và chặn phát hành. L4 làm được, cách tính M nằm ở MỘT hàm để đổi được. Kế toán nói khác quyết định thì quay lại chủ |
| D4 | Câu giải thích trên Phiếu khi người của tổ chức đang cầm tiền (hai phương án đã trình, chủ chưa chọn chữ) | CHỜ | Chặn riêng phần chữ đó ở L2 (chỗ gắn: `R/rules.ts:244`, `B/khoan-nop.ts:52`, hằng cạnh `S/cong-no-dai-ly.ts:76`) và dòng bảng tham chiếu ở L8. Chưa có lời: không tự đặt câu, giữ hiện trạng |

## Luật của lần thi công

1. **Nhánh dấu 0 không đổi một số, một chữ, một trạng thái.** Bài hồi quy `src/so-luong-a-dau-0.test.ts` viết ở L1 (chụp số của đơn dấu 0 qua xác nhận, ghi thu, nộp, chốt, «Hoàn thành», huỷ, biên nhận), chạy lại cuối MỖI lát; ca sổ vàng cũ giữ đáp án.
2. Mỗi lát: bài đỏ trước, mã, xanh, `npm run typecheck` 0 lỗi, một lần lưu, rồi người kiểm độc lập chỉ đọc; người thi công không tự báo «đạt».
3. Chữ chỉ lấy cột khuyến nghị của B câu 3, C Đ11, A câu 2 (a). Chữ chưa có (danh sách ở L0): hằng tạm gom ở MỘT tệp, điều phối trình chủ một lần; ở L9 số hằng tạm bằng 0.
4. Migration: MỘT tệp, chỉ thêm, không câu `UPDATE` dữ liệu; số đặt lúc gộp, sau khi liệt kê mọi nhánh chưa gộp. Tệp được nối thêm ở L1, L2, L5, L6, mỗi lúc một lát; mỗi tên trigger đúng một câu `CREATE`. Từ điển dữ liệu sửa cùng lần lưu (`npm run dict`).
5. Mỗi trigger mới hoặc dựng lại: quan sát chặn thật một lần (sửa cố ý → đỏ → hoàn nguyên), có dòng `docs/SO-HANG-RAO.md` kèm ngày. Ba hàng rào bị nới (dòng 918, 919 và khoá «đơn đã xong» cho cột K) sửa dòng sổ cùng lần lưu.
6. Ranh giới: `billing` không đọc K, X, chỉ nhận số do gốc lắp ráp tiêm; `orders` không import `billing`; dấu chỉ hỏi qua một hàm thuần; `billing` đọc dấu qua view công bố.
7. Đáp án của bài kiểm lấy đúng mục 3 của B và C, không tự tính số mới.
8. Không `git push`, không gộp `main`, không `wrangler`, không đụng D1 remote. Tệp luật chỉ sửa bằng công cụ sửa tệp; không sửa ADR đã duyệt, `playbook/`.
9. Chỗ ba bản không nói hoặc mâu thuẫn mà chạm tiền, dữ liệu, quyền: dừng phần đó, hỏi điều phối. Không nở phạm vi.
10. Ruling, nợ, bằng chứng đỏ rồi xanh ghi ở sổ điều phối: tệp cùng thư mục, cùng tên, đuôi `-thi-cong-nhat-ky.md`.

## Bảng lát

**L0. Sổ sách đầu việc (không mã).**
- Việc: kiểm hai ADR `accepted` của B, C đã vào kho cùng mục lục `docs/adr/README.md` và dòng «rút» của ADR-0183 (thiếu thì chép bằng công cụ sửa tệp, số đặt sau khi liệt kê mọi nhánh). Ghi khoá D1. Mở sổ điều phối. Soạn để điều phối trình chủ MỘT lần: bảng ca sổ vàng (D2); câu hỏi Kế toán (D3); bảng chữ còn thiếu, mỗi chỗ 2–3 phương án: hai câu chặn bước chốt mới (R > 0; còn khoản thu chưa tính vào «Đã thu»); câu từ chối đổi bên đặt, ba lệnh sau chốt, vượt trần K, X; nhãn nhật ký sửa hai số; tên màn, nút, nhãn nhật ký của lệnh đặt mốc.
- Xong khi: ba dấu hiệu ở «Điểm xuất phát» đều có; mục lục có dòng của B và C; `docs/quyen-hoan.json` thêm 4 khoá; sổ điều phối có 4 điểm dừng kèm trạng thái.

**L1. Nền: dấu theo đơn, mốc bắt đầu, phần `orders` của tệp migration** (B Đ1; trang ghép mục 4 điểm 5, 9). Phụ thuộc: L0.
- Việc: (a) hàm thuần `S/so-luong-a.ts` (khuôn `S/phi-ben-dat.ts`): đơn đã rời nháp đọc dấu; nháp là luật mới ⟺ bên đặt là «đối tác trả phí» VÀ có mốc VÀ hôm nay (giờ Việt Nam) từ mốc trở đi. (b) Tệp migration: cột `orders.agent_ledger_basis` (trống ở đơn cũ) và cột X (≥ 0, mặc định 0, theo C Đ3); trigger gác dấu (khuôn `M/0224:40`); dựng lại đúng một lần `orders_delivered_lock` (chép `M/0225:37`, thêm hai cột ở cả hai nhánh và nhánh được phép THỨ BA: đơn dấu 1 đã chốt, chưa «Hoàn thành», chỉ đổi K và giờ sửa), `orders_trash_frozen_update` (`M/0225:73`), `orders_declared_deposit_locked` (`M/0136:16`: đơn dấu 1 đã xác nhận, chưa huỷ, chưa «Hoàn thành» thì đổi được K; X khoá khi chờ xác nhận, đã huỷ, đã chốt); bảng `bil_ledger_basis_start` (cấm sửa, cấm xoá; ngày cho phép trống, có ngày thì không trước ngày ghi); hai mã `bil_debt_kind` `MUA_GIA_DAI_LY`, `THU_HO`; view `v_ord_so_luong_a` (khuôn `v_ord_phi_ben_dat`). `orders_trash_frozen_booker` (`M/0225:82`) không cần dựng lại (không liệt kê cột). (c) `ORDER_CONFIRM` (`O/chang-hanh-khach-repo.ts:537-543`, nơi gọi `O/repository.ts:1355`) ghi dấu; mốc do gốc lắp ráp tiêm (khuôn `kenhThuHienTai`, `src/index.ts:901`), đọc MỘT lần mỗi lệnh. (d) Đổi bên đặt: đơn dấu 1 chỉ sang «đối tác trả phí» (`O/index.ts:2573-2576`, vế SQL `O/repository.ts:1916-1917`). (e) Cờ trên DTO cạnh `phiBenDatTra` (`O/repository.ts:230`). (f) Lệnh đặt và đọc mốc ở `billing`: cổng `admin`, `can(staff, "settings.ops")` (`S/permissions.ts:341`), khoá chống ghi đè, nhật ký cùng lô.
- Bài viết trước: `S/so-luong-a.test.ts`; `src/migrations-so-luong-a.test.ts` (khuôn `src/migrations-phi-ben-dat.test.ts`); ca NT-R6c trong `src/migrations-orders-da-giao.test.ts` (khuôn NT-R6b, `:185-238`); bài route đặt mốc; bài hồi quy dấu 0; bài quét «dấu chỉ hỏi qua hàm thuần».
- Xong khi: chưa có mốc thì 0 đơn, 0 nháp theo luật mới; mốc = hôm nay thì đơn đối tác xác nhận ra dấu 1, đơn «Khách lẻ» ra 0, mọi đơn dấu 1 mang dấu phí 1; đặt mốc lùi 1 ngày bị từ chối; không phải Quản trị hệ thống: 403; NT-R6, NT-R6b, NT-R6c và `cotLotThungRac` (`src/migrations-thung-rac-don.test.ts:272`) lọt 0 cột; đổi bên đặt đơn dấu 1 sang «Khách lẻ»: 409.

**L2. Đóng đường ghi tiền khách phía đối tác; lệnh nộp bỏ khai kèm** (B Đ2, Đ3, Đ12; trang ghép mục 4 điểm 1, 4, 6). Phụ thuộc: L1.
- Việc: (a) MỘT hàm «phía đối tác» hai vế, gọi ở `docLanThu` (`B/service.ts:242`; vế 2 phủ cả nhánh «Công ty thu» `:260-265`), `ghiThayLanThu`, `chuanBiLoThay` (`B/thay-lan-thu.ts:56`, `:87`), `ghiChuyen` (`B/coc.ts:302`); từ chối bằng câu C Đ11. (b) `cocChoXacNhan` (`O/xac-nhan-chung.ts:375`; bốn cửa `O/index.ts:2722`, `O/xac-nhan-route.ts:277`, `:334`, `:650`): lô xác nhận của đơn sẽ mang dấu 1 không sinh khoản thu, số ở lại cột; `chanKhaiCocLai` (`B/dat-coc.ts:28-36`) không áp. (c) `soNopCuaDon`, `ghiKhoanNop`, `xacNhanKhoanNop` (`B/khoan-nop.ts:69`, `:134`, `:225`): đơn dấu 1 không khai kèm (`:145-189`), không lô «công nhận lời khai» (`:241-277`), không hỏi `theoCongNoDaiLy` (`:259-263`), dòng nộp luôn mang dấu. (d) `KhoanNopRequest` (`S/contracts.ts:3496`); form `W/khoan-nop-ui.ts:96-113`, `:151`; `R/index.ts:120`; `B/index.ts:526`; đơn dấu 0 giữ form cũ. (e) Nối migration: lớp (7) của B Đ2.
- Bài viết trước: `src/so-luong-a-phia-doi-tac.test.ts` (ba lệnh × hai vế = 6 ca bị từ chối, 0 dòng ghi; đơn dấu 0 vẫn được); `src/so-luong-a-khoan-nop-dau-1.test.ts`; ca mới ở `src/dat-coc-noi-goi.test.ts`.
- Xong khi (B 3.1 bước 1–3, 3.2; trang ghép mục 1): đơn mẫu 1.050.000 ₫, giá đại lý 997.500 ₫, số khai 500.000 ₫ xác nhận được, sổ 0 dòng, 0 khoản thu, Phiếu còn 997.500; nộp 997.500 không khai kèm rồi Kế toán xác nhận: đúng 1 dòng nộp mang dấu, «Nộp trước 997.500 ₫», Phiếu còn 0, vé mở. Ca có phí: sổ +50.000, nộp 950.000, sổ −900.000, Phiếu còn 0. Đơn «dấu Tắt, người lập khác bên đặt» mang dấu 1 nộp được.

**L3. Hai số của khách trên đơn** (C Đ3, Đ4). Phụ thuộc: L1.
- Việc: `O/repository.ts:233` trả K sống cho đơn dấu 1, thêm X; cổng lưu `congLoiKhaiKhiLuu` (`O/index.ts:293`, gọi ở `:1791`, `:2061`) thêm X; hàm thuần trần ở `S/` (chỉ kiểm ô được đổi, chỉ cấm nâng; X > 0 chỉ ở đơn «Trả lúc check-in»); lệnh sửa mới: cổng `orders`, `can(staff, "order.modify", …)` (`S/permissions.ts:117`), khoá lạc quan, nhật ký trước → sau cùng lô; phải thu hiện hành `computeEffectiveMoney` (`O/repository.ts:1561`), T qua `ctx.daThuCuaDon` (`src/index.ts:840`), phần Tour Đảo qua `chiaPhanNguoiBan` (`S/chia-phan-nguoi-ban.ts:40`). SQL mới chỉ ở tệp nửa nghiêm của `orders`.
- Bài viết trước: bài hàm trần; bài route: 5 nhóm sửa được, 5 nhóm 403 đúng như C Đ4 mục 3.
- Xong khi (C ví dụ 2, 3, 5): K 500.000 → 1.050.000 ở đơn đã xác nhận được nhận, lịch sử ghi «Đối tác đã thu của khách: 500.000 ₫ → 1.050.000 ₫»; đã thu 550.000 rồi nâng K lên 1.050.000: từ chối; sau bớt khách (tổng 525.000, đã thu 300.000, K 500.000) hạ X 550.000 → 300.000 lưu được, K không bị buộc hạ; ví dụ 5: X tối đa 500.000, gõ 1.500.000 bị từ chối; K sửa được tới «Hoàn thành», X tới bước chốt; đơn dấu 0: lệnh bị từ chối.

**L4. Biên nhận, hướng dẫn viên, các màn đang trộn hai luồng, màn quét** (C Đ5–Đ7, Đ8 mục 2–3; A câu 2 (a)). Phụ thuộc: L1, L3. Kiểm hai nửa.
- 4a, máy chủ và luật thuần: hàm thuần ở `S/` cho Phải thu, R, số cảnh báo vượt; `billing` công bố M cạnh `soTienBienNhan` (`B/index.ts:1375`, giữ nguyên nguồn T); K vào `chiaPhanBienNhan` (`R/rules.ts:49`) như khoản không ghi «thu cho ai»; `dungBienNhan` (`R/rules.ts:132`), `R/index.ts:48-54`, `ReceiptDto` (`S/contracts.ts:3323`; danh sách trắng chỉ thêm K, R); `summaryDoiTac` (`S/order-confirmation.ts:262-270`), thông báo huỷ (`:339-354`), `DIEU_KHOAN_HUY`, `cauHuy` (`:386-402`); route ghép số ở `receipt` cho trang đơn và «Việc của tôi», thay dấu `banLe` (`B/index.ts:705-759`); luật thuần phải sửa: `S/ben-kia-hien-thi.ts:26-37`, `S/so-tien-ghi-thu.ts:6-14`, `S/tra-luc-checkin.ts:72`, `S/nut-khoan-thu.ts:47`, `S/so-cong-no-hien-thi.ts:7-11`; hai câu vàng theo dấu «Trả lúc check-in» (`S/ket-qua-quet.ts:39`, nối ở `src/modules/ve-dien-tu/index.ts:1081`).
- 4b, màn: `W/order.ts:691-713`, `:722-743`, `:755-762`, `:859`, `:1159-1166`, `:1279-1298` (theo bảng C Đ7; nút «Sửa tiền khách đã trả»); `W/order-form.ts:701-712`, `:871`, `:1486-1494`, `:1566-1573`, `public/order-form.html:58`; `W/viec-cua-toi.ts:584-593`, `:607`.
- Bài viết trước: bài hàm thuần với 5 ví dụ của C; `R/bien-nhan.test.ts` (ca mới, danh sách trắng); `S/ket-qua-quet.test.ts`; bài cạnh năm tệp luật thuần.
- Xong khi (C ví dụ 1, 3, 4, 5): 1.050.000 · Đã trả cho nơi bán 500.000 · Phải thu 550.000, có câu chân trang, không câu về cọc; «Cần thu của khách: 550.000 ₫ tiền mặt», ghi thu xong «Đã thu hộ đủ 550.000 ₫», giấy 500.000 · 550.000 · Phải thu 0; gõ 800.000: báo nhiều hơn 250.000, cảnh báo vượt 250.000; ca bớt khách: vượt 275.000, R = 0; thông báo huỷ không có câu cọc, đã thu 300.000 thì có dòng T và câu chính sách; ví dụ 5: Phải thu 1.500.000, Phần 1 còn 500.000, R = 500.000. Biên nhận đơn dấu 0 trùng từng dòng với trước.

**L5. Bước chốt ghi thẳng, «Hoàn thành», Phiếu sau chốt** (B Đ5–Đ8, Đ12; câu B4). Phụ thuộc: L2, L4a; D3.
- Việc: `lyDoChuaGiaoDuoc` (`B/rules.ts:1062-1129`) nhánh đơn dấu 1: giữ các điều kiện của B Đ6; thêm «bản chụp ghi bên hưởng khác bên đặt», «còn khoản thu chưa tính vào Đã thu», R > 0 (R do gốc lắp ráp tiêm); bỏ `deposit_held` (`:1124`), `overpaid` (`:1127`); không hỏi `theoCongNoDaiLy` (`:1151-1157`). `daGiao` (`B/service.ts:698-802`): bỏ nhánh máy ghi (`:794-797`), thay `sinhPhieuDaGiao` (`:785`; `B/rules.ts:860`) bằng dòng nghĩa vụ (tổng giá đại lý, cùng hàm của Phiếu), dòng thu hộ (Đã thu trừ tiền đối tác đã nộp, đọc sát trước lô, nếu > 0), dòng giá vốn như cũ. `tienCuaDon` (`B/service.ts:553`) và hộp hỏi lại (`W/order.ts:1256-1265`) bỏ câu máy ghi. Sau chốt hàm «Công nợ đại lý» (`B/cong-no-dai-ly.ts:83-119`) đọc số dư sổ; Phiếu thêm dòng «Tour Đảo đã trả lại đối tác». `hoanThanh` (`B/service.ts:836-873`), `lyDoChuaHoanThanh` (`B/rules.ts:1179-1208`) bỏ vế so bán lẻ. Nối migration: dựng lại `bil_posting_delivered_paid` (`M/0045:234`; miễn vế so tiền, giữ vế người thu chưa rõ), `bil_posting_completed_due` (`M/0135:236`), `bil_refund_within_held` (`M/0224:118`); lưới cho dòng của phiếu chốt (khuôn `M/0112:47-65`): đúng chiều, mỗi loại tối đa một dòng, dòng nghĩa vụ không vượt `gross_snapshot`, dòng thu hộ bằng tổng khoản thu ròng.
- Bài viết trước: ca luật cạnh `B/rules.ts`; `B/chot-dau-1.test.ts`; `golden/so-luong-a.json` (ca chờ xác nhận); lời gọi mới khai ở `src/doc-dong-so-phi.test.ts`.
- Xong khi (B 3.1–3.3): 3.1 chốt thêm đúng 1 dòng nghĩa vụ 997.500, số dư 0, 0 dòng hoa hồng, 0 khoản máy ghi, «Hoàn thành» bấm được; 3.2 nghĩa vụ 900.000, sổ về 0; 3.3 nghĩa vụ 900.000 cùng thu hộ 1.000.000, sổ −50.000, «Hoàn thành» chặn tới khi hướng dẫn viên nộp 1.000.000; chốt bị chặn khi còn phải thu hộ 550.000 (C ví dụ 3); ca bớt khách của B mục 10 không bị chặn vì thu hộ; ở mọi ca, số dư sổ sau lô lệch Công nợ còn lại đọc trước lô 0 đồng.

**L6. Sau chốt, nút «Công ty trả», Sổ công nợ, khoá tháng, đơn huỷ, chuyển cọc** (B Đ9–Đ11, Đ13; C Đ8). Phụ thuộc: L5; D3.
- Việc: đơn dấu 1 đã chốt: `ghiThayLanThu`, `ghiHoanKhach` (`B/service.ts:1099-1105`), `ghiTheoPhanDinh` (`B/phan-dinh.ts:259`) bị từ chối; điều chỉnh nhận hai loại dòng mới, từ chối «Hoa hồng», «Giảm giá bên đặt chịu» (`B/dieu-chinh.ts:23-27`; dòng ngược chiều `:166` vẫn nhận). Lệnh «trả» (`B/service.ts:1016-1077`): trần là số Công ty nợ theo sổ (trigger `M/0241` giữ nguyên), «Nộp trước» không trả; nối migration: đơn dấu 1 chưa huỷ, chưa chốt không nhận dòng «trả» cho bên đặt ở phiếu quyết toán (đọc `v_ord_order_state`, `M/0196:112`). Nút «Công ty trả» theo từng đơn ở nhóm «Công ty nợ bên này» (`W/so-cong-no.ts:229`). `congVaoTach`, `nhomDonCuaBen` (`B/rules.ts:969-1029`), `soCongNo`, `soCongNoBen`, `soDuTheoBenTaiNgay` (`B/service.ts:1298-1409`), `balancesAt` (`B/repository.ts:143-154`, SQL cộng mọi đơn của một bên), `W/khoa-thang.ts:134-140`: nhóm «Đối tác nợ theo sổ», tách «Nộp trước» khỏi «Số dư», đơn dấu 1 không bù đơn dấu 0 (G8). Đơn huỷ và chuyển cọc: `B/coc.ts:31`, `:208`, `:320` (số K do gốc lắp ráp tiêm).
- Bài viết trước: `B/sau-chot-dau-1.test.ts`; ca mới ở các bài `coc-don-huy`, `so-cong-no-ben`, `khoa-thang`, `dieu-chinh-duyet-route` của `B/`.
- Xong khi (B 3.3–3.5; C ví dụ 4): «Công ty trả» 50.000 đưa sổ về 0, Phiếu: 950.000 − 1.000.000 + 50.000 = 0; huỷ sau khi nộp 997.500: «Công ty nợ 997.500 ₫», trả 997.500 được nhận, không đòi 500.000; ca bớt khách: trước chốt lệnh trả bị từ chối bằng câu của ADR-0281, sau chốt nghĩa vụ 498.750, «Công ty nợ 498.750 ₫», nút dùng được; ba lệnh sau chốt đều 409; đơn huỷ có K 500.000 không vào «Đơn huỷ giữ cọc»; chuyển cọc vào đơn có K > 0 bị từ chối.

**L7. Bất biến, sổ vàng, bài quét.** Phụ thuộc: L2–L6.
- Việc: `scripts/audit-checks.mjs`: R-BIL-1 (`:554`), R-BIL-16 (`:716`), R-BIL-DC2 (`:1097`) bỏ đơn dấu 1; R-BIL-13 (`:271-300`, `:943`) thêm dòng nghĩa vụ; R-BIL-2 (`:676`), R-ORD-DC1 (`:785`) không đổi; thêm LA-1, LA-2, LA-3, LA-4w và «dấu sổ 1 thì dấu phí 1». Sổ vàng: 5 ví dụ B, 5 ví dụ C, bản mới của SV-PD-40, 42, 43 và C-1…C-5. Bài quét: hàm «Công nợ đại lý», cửa mở vé, hạn mức, «Hoàn thành» không đọc K, X; lệnh chốt chỉ nhận R do gốc lắp ráp tiêm. E2E mới cho 10 ví dụ.
- Xong khi: mỗi bất biến mới có 1 ca vi phạm cố ý ra thoát 1 và dữ liệu sạch ra thoát 0; bài hồi quy dấu 0 lệch 0; 100 % ca đã xác nhận xanh.

**L8. Chữ, bài Hướng dẫn, tài liệu.** Phụ thuộc: chữ của L2–L6 đã chốt.
- Việc: bảng tham chiếu (công thức z34): 5 chữ của B, 7 chữ của C, hai câu màn quét; dòng cũ `S/bang-tham-chieu-khai-niem.ts:1475`, `:1482` ghi rõ chỉ còn ở đơn luật cũ. Màn đặt mốc cho Quản trị hệ thống (khuôn các tệp `W/*-cai-dat.ts`; thiếu màn thì không ai đặt được mốc). Bài Hướng dẫn: `S/huong-dan-doi-tac.ts:63`, `:105-108`, `:126`; `S/huong-dan-hdv.ts:58`, `:65`, `:113-120`, `:182`; `S/huong-dan-ke-toan.ts`, `S/huong-dan-ban-hang.ts` (trần 30 phút đọc ở `S/huong-dan.test.ts:78`: thêm chữ thì bớt chữ). `docs/kernel-18.md` dòng 6, 9, 10, 12, 13; `docs/SYSTEM-DESIGN.md`; `docs/CHANGE-GUIDE.md`; một mục mới ở `S/changelog.ts`; `docs/HANDOFF-N1.md`: phát hành khi chưa có mốc, rồi đặt mốc là ngày đầu tháng kế tiếp.
- Xong khi: `node --test src/bang-tham-chieu.test.ts src/shared/huong-dan.test.ts src/huong-dan-may-canh.test.ts src/shared/changelog.test.ts` xanh; 0 hằng chữ tạm.

**L9. Kiểm cuối.** Phụ thuộc: mọi lát; D2, D3, D4.
- Việc: `npm run typecheck`; `npm test`; `npm run test:e2e` (cần mạng); kịch bản Chrome ở 390 và 1280: dòng 7, 10, 11, 16, 36, 95 của `docs/KICH-BAN-CHROME.md`, thêm Sổ công nợ, khoá tháng, form «Đã chuyển tiền», màn quét; người kiểm độc lập chỉ đọc (đối 10 ví dụ từng đồng, thử lại 1 lần chặn mỗi trigger); người đánh giá giao diện; lệnh chỉ đọc mới (khuôn `scripts/bang-don-doi-so-adr-0280.mjs`) liệt kê đơn đang mở theo các nhóm của B mục 9. AI chỉ chạy `--db local`; `--db remote` thì đưa nguyên lệnh để chủ tự chạy.
- Xong khi: 3 lệnh thoát 0; 0 phát hiện mức cao còn mở; 0 ca sổ vàng chờ; danh sách đơn đang mở đã trình chủ; báo cáo 4 mục, kèm nguyên lệnh cho chủ.

## Thứ tự và chỗ làm song song được

L0 → L1 → (L2 ∥ L3) → L4a → L4b → L5 → L6 → (L7 ∥ L8, khác tệp) → L9.
- **L2 ∥ L3:** L2 ở `B/` và `W/khoan-nop-ui.ts`, L3 ở `O/` và tệp mới của `S/`. Tệp chung: `S/contracts.ts`, `S/audit-actions.ts`, `S/router.ts`, `src/index.ts`; mỗi lát thêm khối riêng, điều phối gộp L2 trước.
- **Hàm thuần của 4a** (tệp mới ở `S/`) làm song song với L2, L3 được; phần còn lại của 4a cần cột và DTO của L3.
- Phải tuần tự: 4b rồi L5 (cùng `W/order.ts`); L5 rồi L6 (cùng `B/service.ts`, `B/rules.ts`); tệp migration mỗi lúc một lát nối.

## Chỗ dễ sai

1. Dấu quyết trước lô và dấu câu xác nhận ghi phải là một: `cocChoXacNhan` bỏ khoản thu theo dấu dự kiến, `ORDER_CONFIRM` (`O/chang-hanh-khach-repo.ts:537`) tự tính lại. Vai đổi chen giữa thì đơn dấu 0 có số khai mà không khoản thu. Cần vế gác trong câu xác nhận; `db.batch` không lui khi câu đó đổi 0 dòng (`O/xac-nhan-route.ts:652`).
2. Bỏ vế so ở mã là chưa đủ: `bil_posting_delivered_paid` (`M/0045:234`) và `bil_posting_completed_due` (`M/0135:236`) vẫn so tổng khoản thu với phải thu bán lẻ; sót một trigger thì bước chốt hoặc «Hoàn thành» của đơn dấu 1 hỏng cả lô.
3. `orders_delivered_lock` khoá MỌI cột sau bước chốt (`M/0225:37`), mà K phải sửa được tới «Hoàn thành»: nhánh thứ ba phải hẹp như NT-R6b; X thì khoá.
4. `O/repository.ts:233` trả K = 0 khi rời nháp và `W/order.ts:694` dựa vào số 0 đó; `W/order-form.ts:871` ép K = 0 khi chọn «Trả lúc check-in». Chỉ đổi cho đơn và nháp theo luật mới.
5. Dòng thu hộ đọc sát trước lô, sau mọi lần đọc khác (bài quét thứ tự `src/don-doi-tac-theo-no-0280.test.ts`; `B/khoan-nop.ts:249`). Khoản chờ Kế toán làm «Đã thu» lệch tổng khoản thu ròng, nên điều kiện «còn khoản thu chưa tính» phải chặn trước.
6. Vế 2 của «phía đối tác» (người ghi giữ quyền Đối tác, kể cả tài khoản lai; `B/service.ts:259-265`) chỉ máy chủ canh; trigger chỉ thấy vai người thu.
7. `coKhoanLoiKhai` (`B/coc.ts:208`, `:320`) chỉ nhận ra khoản khai TRONG SỔ; đơn dấu 1 không có, nên chốt chuyển cọc hỏi K qua số tiêm, không để `billing` đọc cột.
8. Luật xoá giữ nguyên (`O/thung-rac-route.ts:44`, `:95`; `O/thung-rac-repo.ts:124`): đơn có K > 0 vẫn là «đơn có tiền».
9. Thêm tệp bài kiểm, kịch bản e2e hay giá trị CSS mà quên khai thì `src/kiem-phan.test.ts` (bảng chia phần lượt kiểm) và `src/bo-v2-khop-ma.test.ts` (bộ thiết kế soi `public/app.css`) đỏ; nhánh thẻ «Đối tác nợ» đã dính.

## Việc để sau (không làm ở lần này)

Hai cửa lập riêng, module riêng cho luồng B, đơn «Khách lẻ» do nhân viên lập. Bù nợ giữa các đơn; trả «Nộp trước» trước bước chốt. Hoàn tiền cho khách và ghi nợ bên gây lỗi ở đơn đã chốt (G4). Thu hộ ngoài đơn «Trả lúc check-in», bằng chuyển khoản, cho phần nhà cung cấp; «thu hộ đủ là mở vé» (G2). Tên đối tác trên biên nhận. Số cần thu ngay trên màn quét. Chuyển đơn đang mở sang luật mới.

## Điều người lập kế hoạch chưa kiểm

- Chưa chạy `npm test`, e2e, `wrangler`; chỉ chạy một tệp bài thuần để chắc khung chạy được. Chưa thấy mã của bản vá «Tôi thu» và của A.
- Chưa thử viết trigger mới trên SQLite: lưới «dòng thu hộ bằng tổng khoản thu ròng» và nhánh thứ ba của `orders_delivered_lock` mới suy từ khuôn `M/0045`, `M/0146`.
- Chưa mở: `B/thay-lan-thu.ts`, `B/phan-dinh.ts` ngoài dòng đã dẫn; `W/so-cong-no.ts` ngoài chỗ dựng nhóm; năm tệp `web/` mà C mục 12 ghi chưa mở, `W/order-card.ts`; hai bài Hướng dẫn Kế toán, Bán hàng; các ADR bị thay.
- Tên tệp mới, tên cột X, tên lệnh, mã bất biến là đề nghị. Chưa ước lượng công; chưa có số liệu của bản chạy thật.
- Bốn chỗ ba bản còn hở (đã báo điều phối): C mục 10 bảo bỏ vế đơn luật mới ở `orders_declared_deposit_within_total` mà trigger chỉ xét nháp (`M/0136:8`; kế hoạch giữ nguyên); cột X «cho phép trống» (B mục 10) hay «mặc định 0» (C Đ3; kế hoạch theo C); số cần thu trên màn quét (A Đ9 chờ C, C không nói); màn nào chứa lệnh đặt mốc.

## Sửa sau lượt kiểm kế hoạch (25/12/2026, kiểm trên `f2e7486d3`) — mục này THẮNG các mục trên khi lệch

Kết luận của người kiểm: dùng được nếu sửa. `B/`, `O/`, `S/`, `W/` như đầu tệp.

**Gốc và luật chung**
- Gốc thi công: `claude/a-cua-ve-han-muc` (ADR-0282, 0285, 0286), KHÔNG phải `main`. Bản 3.119 phát hành trước; mỗi lần nhánh đó đổi thì ghép vào đây. Mọi số dòng ở trên là của mã cũ: tìm theo TÊN hàm.
- Đơn dấu 1 nửa vời ở cuối L1–L4 (sau L2 không chốt được; trước L4 hướng dẫn viên thấy hai số). Vì vậy KHÔNG đặt mốc trên cơ sở dữ liệu giữ lại nào, kể cả môi trường thử, trước L9. Tệp migration còn nối thêm tới L6, mà wrangler theo dõi theo tên tệp: chỉ dùng cơ sở dữ liệu tạm cho tới khi đóng tệp.
- Trigger dựng lại xét dấu bằng `IS 1` / `IS NOT 1`: đơn cũ mang NULL, viết `<> 1` là thôi chặn mọi đơn cũ.
- Bài kiểm dùng khung `tests/audit/` đặt ở gốc `src/` với tên `so-luong-a-*.test.ts` (máy canh `src/chia-se-ban-sao.test.ts`: tệp ở `src/modules/` đi theo bản sao chia sẻ, khung thì ở lại); áp cả cho các bài mà bảng lát ghi ở `B/`, `R/`.
- e2e chạy ở mọi lát chạm API hoặc migration, không dồn về L7. Bài soát dữ liệu đổi CÙNG lát với mã làm đổi nó.

**L1**
- Cột X (và mọi cột tiền mới) có `CHECK (typeof(...) = 'integer' AND ... >= 0)` và khai ở `scripts/cot-tien.mjs` (`COT_TIEN_CHECK`), vì tên không giống tiền thì bài `src/tien-la-so-nguyen.test.ts` không bắt.
- Hai mã loại dòng `MUA_GIA_DAI_LY`, `THU_HO` thêm đủ ở `DebtKind` và `LOAI_DONG_NGOAI_GIU_HO` (`B/rules.ts`), `B/repository.ts`, `S/contracts.ts`, `B/dieu-chinh.ts`. Thiếu ở `LOAI_DONG_NGOAI_GIU_HO` thì nghĩa vụ và thu hộ bị tính là tiền khách đang giữ.
- Khoá K, X: ca kiểm theo TỪNG trạng thái, gồm đơn dấu 0 hoặc NULL đã rời nháp thì X không đổi được.
- Màn đặt mốc chuyển từ L8 sang L4b (trang, `PAGES`, `build:web`) và có trong kịch bản Chrome của L9; L1 chỉ có lệnh máy chủ.
- Bài hồi quy dấu 0 chụp thêm: nộp một phần và nộp đủ (ADR-0286), sửa số khách vượt hạn mức (ADR-0285), QR theo số chọn.

**L2**
- Đưa dấu vào CHÍNH `theoCongNoDaiLy` (một chỗ), để trang đơn, ô tổng Trang chủ, bước chốt và khoản nộp cùng đổi (ADR-0283 Đ12).
- `soNopCuaDon` của đơn dấu 1 đặt `khachDaTra = 0`, `theoCongNo = true`: máy chủ, phiếu và form sẵn có tự đúng, không viết form thứ hai.
- `congLoiKhaiKhiLuu` cũng bỏ `chanKhaiCocLai` khi nháp theo luật mới (ADR-0284 Đ8 mục 6), không chỉ ở lô xác nhận.
- R-BIL-1, R-BIL-16 và phần của DC2 chạm đường nộp đổi ở lát này.
- Ca có phí dùng đơn mẫu: giá đại lý 900.000 + phí 50.000.

**L3, L4**
- Thêm ba điều của ADR-0284: X điền sẵn do máy chủ tính (Đ4 mục 1); công tắc ô đặt cọc (ADR-0236 Đ1) áp cả lệnh sửa K; nháp đổi khỏi «Trả lúc check-in» thì X về 0 hay bị chặn — CHƯA văn bản nào quyết, hỏi chủ trước khi làm phần đó.
- Ví dụ 5 của C nêu rõ X = 500.000 thì mới ra R = 500.000.
- Đối tác còn hạn mức nay chọn được «Trả lúc check-in» (ADR-0285 Đ1 mục 4): thêm ca.

**L5, L6, L7**
- R-BIL-2 với đơn dấu 1 chỉ so `GIA_VON` (CHẶN: để nguyên thì mọi đơn dấu 1 có hoa hồng đã chốt báo lỗi).
- R-BIL-13 vế (2) loại đơn dấu 1 (CHẶN: ca bớt khách ra −498.750 là «Công ty nợ» hợp lệ); nộp vượt do LA-4w cảnh báo.
- «Chốt bị chặn khi còn phải thu hộ 550.000» kiểm ở trình tự đối tác đã chuyển đủ 997.500; chưa chuyển thì lý do «đối tác còn nợ» chặn trước.

**Trình chủ hoặc Kế toán (không chặn L1):** cách tính X điền sẵn (đề nghị: phần Tour Đảo trừ K, không âm); câu ở D4 và chữ còn thiếu; D2; D3. Trang ghép điều 6 khuyên hỏi Kế toán trước khi viết mã: đã gửi chủ ba câu để chuyển Kế toán ngày 25/12/2026; L1–L4 không dựa vào câu trả lời, L5 trở đi thì có.

**ADR-0287 (accepted 25/12/2026) — tiền mặt nhân viên thu hộ, vé mở ngay, sổ chờ Kế toán xác nhận.** Chỉ đơn dấu 1. Chia vào các lát:
- L2: khoản «Tôi thu» tiền mặt của nhân viên không phải Kế toán mang dấu DECLARED (mở rộng `canDoiChieu`, `VAI_DOI_CHIEU`, `khoanMoiDoiChieu`; không dòng sổ tới khi xác nhận); «Đã thu» và Công nợ còn lại không đổi khi chờ; `tranNop` và QR trừ phần chờ; `tienDonVe` của đơn dấu 1 so Công nợ còn lại trừ phần tiền mặt nhân viên đang chờ; Kế toán xác nhận thì sinh dòng giữ hộ của nhân viên như hôm nay; huỷ khoản báo sai kèm lý do, vé chưa dùng khoá lại. Trước khi viết: kiểm view `v_bil_coc_don` và các trigger đảo, đối chiếu đang theo vai người thu.
- L4: M vẫn gồm phần chờ; màn ghi «Đã báo thu, chờ Kế toán xác nhận» kèm số tiền; «Đã thu hộ đủ …» chỉ khi đã xác nhận.
- L5: bước chốt chặn khi còn khoản chờ (Đ6 sẵn có), dòng thu hộ chỉ gồm phần đã xác nhận.
- L7: ca sổ vàng theo bảng sáu dòng của ADR-0287; ca 2, 3, 17, 20, 21 của ADR-0282 giữ nguyên cho đơn dấu 0.

**Lời chủ 25/12/2026 sau lượt kiểm L2 — khách và đối tác cùng trả một đơn.** Câu hỏi: đối tác đã chuyển khoản đủ (đang chờ), hướng dẫn viên cũng thu đủ tiền mặt và Kế toán xác nhận khoản tiền mặt trước; máy đang chặn xác nhận khoản chuyển khoản. Chủ trả lời nguyên văn: «cho Kế toán xác nhận cả hai khoản, nhưng thường thì không xảy ra trường hợp đó.»
- Việc của L5: ở đơn dấu 1, Kế toán xác nhận được khoản nộp ĐÃ GHI dù số vượt Công nợ còn lại; phần vượt thành «Công ty nợ lại đối tác» (trước chốt là «Nộp trước» theo ADR-0281). Màn xác nhận nói rõ số vượt trước khi bấm. Ca hiếm: làm gọn, không thêm màn riêng.
- Trần lúc GHI khoản nộp và số trên QR giữ nguyên (ADR-0287 mục 4). Đơn dấu 0 giữ nguyên.

**Lời chủ 25/12/2026 — làm rõ ADR-0287 mục 6 (Kế toán huỷ khoản báo sai khi vé đã gửi khách).** Chủ chọn «1» trong hai phương án: (1) giữ cảnh báo vàng, người quét gọi văn phòng rồi quyết; (2) chặn hẳn, báo đỏ. Vậy «vé chưa dùng thì khoá lại» chỉ áp cho vé CHƯA gửi; vé đã gửi quét ra `CHUA_THU_DU` như ADR-0171 Đ2, không đổi mã. L8 ghi dòng này ở SYSTEM-DESIGN §16 vì chữ của ADR rộng hơn.

**Lời chủ 25/12/2026 — ai thấy dòng lịch sử «Sửa tiền khách đã trả» (câu Q6 và phát hiện V3 của lượt kiểm L3).** Nguyên văn: «đối tác thấy, hướng dẫn viên không thấy». Phương án lúc hỏi ghi thêm: văn phòng và người lập đơn vẫn thấy. Việc của L4b (kèm phần máy chủ của lịch sử đơn): thêm dòng vào danh sách Đối tác được thấy (ADR-0131), ẩn với hướng dẫn viên kể cả người phụ trách đơn, sửa chú thích «chủ duyệt» ở `src/shared/lich-su-noi-bo.ts` cho đúng lời này.

**Lời chủ 25/12/2026 — số «nhờ thu hộ» (X) khi đang soạn đơn.** Chủ chọn «1»: bỏ chọn «Trả lúc check-in» thì màn tự đưa X về 0 và báo một dòng cho người lập; chọn lại thì máy điền sẵn lại. Câu hỏi có nêu số điền sẵn = phần khách còn phải trả cho dịch vụ của Tour Đảo (ví dụ 550.000 ₫) và mời nói nếu muốn khác; chủ không nêu khác. Máy chủ vẫn từ chối khi X > 0 mà đơn không phải check-in.

**Lời chủ 25/12/2026 — Q7, đổi khách của đơn dấu 1 sang đối tác khác.** Chủ chọn «1»: hỏi ngay lúc đổi. Màn đổi đối tác hiện hai số cũ (khách đã trả đối tác, nhờ thu hộ), người bấm phải xác nhận giữ hay sửa lại; máy không đoán. Việc của L4b, gồm phần máy chủ: bên đặt THẬT SỰ đổi mà K hoặc X lớn hơn 0, lệnh không kèm hai số người bấm đã xác nhận ⇒ từ chối, không ghi gì; kèm thì hai số đi qua đúng luật trần của lệnh sửa và ghi nhật ký trước → sau cùng lô. Chỉ sửa tên, số điện thoại khách thì không hỏi. Đơn dấu 0 không đổi.

**Lời chủ 25/12/2026 — «1, từ giờ hãy chọn luôn phương án khuyến nghị mà không cần hỏi».** «1» trả lời câu nháp soạn dở. Vế sau: điều phối chọn phương án khuyến nghị cho các câu còn treo, ghi lại ở đây, báo chủ sau. Vế đó KHÔNG gồm đẩy, nhập, phát hành, đặt mốc trên bản chạy thật (lời chủ đầu việc: chưa bảo thì không làm).

1. **Nháp «Trả lúc check-in» soạn trước ngày bắt đầu** (chủ chọn trực tiếp): không xác nhận được tới khi người lập đã xem số nhờ thu hộ. Mở nháp thì máy điền sẵn phần khách còn phải trả, người lập xem rồi lưu. Phân biệt được «chưa ai xem» với «đã xem và để 0».

Điều phối chọn theo khuyến nghị:
2. Danh sách Đơn hàng, đơn dấu 1: hướng dẫn viên không thấy «Đối tác nợ Tour Đảo» và tổng tiền, chỉ thấy số cần thu. Ẩn trên màn; quyền đọc ở máy chủ giữ nguyên (Q8, ADR-0017).
3. Hướng dẫn viên thấy số mình đã báo thu và đã được xác nhận ở đơn.
4. Công ty trả lại khách tiền thuộc phần vé quầy: hướng dẫn viên KHÔNG thu bù. Kế toán ghi được khoản hoàn thuộc phần nào. Làm ở L6; tệp migration còn mở tới lát đó.
5. Khách trả dư: màn nói gộp một câu, phần Tour Đảo phải hoàn bao nhiêu, phần còn lại do đối tác và khách tự thu xếp.
6. «Bán hàng phụ trách» (ADR-0142, không lập đơn, không phải người phụ trách): KHÔNG sửa hai số, đúng ADR-0284 Đ4 mục 3. Khuyến nghị «cho sửa» của người kiểm trái văn bản đã duyệt nên không theo; sửa câu báo cho đúng người được sửa.
