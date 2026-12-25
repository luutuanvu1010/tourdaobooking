# Sổ điều phối: sổ chỉ ghi luồng A, luồng B chỉ lập phiếu thu (ADR-0283, ADR-0284)

> Hồ sơ có ngày, mở 25/12/2026 ở phiên trên máy của chủ. Kế hoạch: `2026-12-25-so-chi-luong-a-va-phieu-thu-ke-hoach.md` cùng thư mục. Nhánh: `claude/so-luong-a`, tách từ `claude/a-cua-ve-han-muc` (bản 3.119, lúc mở CHƯA phát hành).

## Điểm dừng

| # | Điều | Trạng thái 25/12/2026 |
|---|---|---|
| D1 | Xây khi HC-5.19, HC-4.2 còn mở | ĐÃ CÓ lời chủ «cho phép»; đã ghi bốn khoá ở `docs/quyen-hoan.json` |
| D2 | Ca sổ vàng mới được chủ hoặc Kế toán xác nhận từng đồng | XONG 26/12/2026: chủ gõ «duyệt 12 ví dụ» trên bảng gom 12 dòng của 34 ca (hai dòng 11, 12 nêu rõ do điều phối chọn) |
| D3 | Ý kiến Kế toán bằng văn bản | CHỦ DỰ ÁN trả lời thẳng 25/12/2026 (mục «Ba câu trả lời» dưới); L5, L6 hết bị chặn. Câu 3 đã làm rõ, không còn chặn L4 |
| D4 | Câu trên Phiếu khi người của tổ chức đang cầm tiền | CHỜ; giữ hiện trạng, không chặn bản 3.120 |

## L0 — sổ sách đầu việc

- Ba dấu hiệu xuất phát: có `scripts/bang-don-dinh-l1.mjs`; cửa vé theo Công nợ còn lại (ADR-0282, nhánh gốc); có câu vàng `CAU_QUET_DOI_TAC_CHUA_TRA_DU`.
- ADR-0283, ADR-0284 đã ở `docs/adr/`, mục lục có dòng.
- Migration lớn nhất ở mọi nhánh trên máy: `0241`. Số mới đặt lúc gộp.
- Kế hoạch đã được kiểm lại trên `f2e7486d3` (25/12/2026): dùng được nếu sửa; các chỗ sửa ở cuối tệp kế hoạch.

## Lời chủ mới, sau ngày viết kế hoạch

- ADR-0285: đối tác tự chọn hình thức; vượt hạn mức thì đề xuất trả ngay. QR của phiếu khớp số chọn («trả phần vượt hay trả hết thì cũng đều hiện mã QR cho khớp số tiền»).
- ADR-0286: nộp một phần không ghi «Khách đã trả đối tác» (chủ «1»); không thêm ô hỏi tiền khách ở form ghi khoản nộp (chủ «2»), ai biết thì nhập ở «Nhập khoản thu».
- «hệ thống phải phản ánh trung thực và kịp thời những gì diễn ra».
- ADR-0287 accepted: «duyệt quyết định 0287, gồm cả ba điểm trên». Vé mở ngay khi nhân viên ghi thu tiền mặt, sổ chờ Kế toán xác nhận; chỉ đơn dấu 1.

## Ba câu trả lời của chủ dự án (25/12/2026, khung trò chuyện của phiên trên máy của chủ, nguyên văn)

1. «Khi chốt đơn, sổ sẽ ghi "Đối tác trả Tour đảo theo chính sách giá đại lý", không ghi tiền khách trả đối tác và không ghi hoa hồng.» Khớp ADR-0283 Đ5.
2. «Khi tour đảo trả lại tiền cho đối tác, kế toán ghi phiếu (Theo đúng chuẩn mực và quy định của thông tư 99)». Người chép hiểu: chứng từ do Kế toán lập theo chế độ kế toán; Nền tảng ghi lần «Công ty trả». Chưa hỏi có cần ghi số phiếu trên Nền tảng không (việc của L6).
3. «HDV đã thu tiền mặt của khách nhưng kế toán chưa xác nhận thì không tính là đã thu (HDV phải báo với kế toán và được xác nhận thì mới được ghi nhận)». Khớp «Đã thu» của luồng A (ADR-0283 Đ6). LỆCH với ADR-0284 Đ6 mục 1: M (chỉ để tính số hướng dẫn viên còn phải thu) gồm cả tiền mặt đang chờ Kế toán, để không thu khách lần hai. ĐÃ HỎI LẠI cùng ngày: khi hướng dẫn viên đã báo thu mà Kế toán chưa xác nhận, màn của hướng dẫn viên ghi gì. Chủ trả lời nguyên văn: «ghi «Đã báo thu, chờ Kế toán xác nhận»». Kết luận: sổ và «Đã thu» KHÔNG tính tiền đó; màn hướng dẫn viên không nhắc thu lần nữa, hiện đúng câu trên (kèm số tiền). M của ADR-0284 giữ nguyên cách tính (gồm tiền mặt chờ Kế toán), chỉ dùng cho số cần thu; chữ «Đã thu hộ đủ …» chỉ hiện khi Kế toán đã xác nhận.

Không có câu nào của ba câu nói riêng về thuế; chủ là người trả lời, không phải Kế toán.

## L1 — nền (25/12/2026; người thi công ghi, CHƯA có người kiểm độc lập)

- Bài hồi quy đơn dấu 0 viết đầu tiên, xanh trên `e761a773b` trước khi đổi mã: `src/so-luong-a-dau-0.test.ts`, mẫu `tests/audit/so-luong-a-dau-0.mau.json`, 9 ca. Mẫu còn xanh khi đồng hồ máy chủ lệch +1, +37, +100 ngày.
- Tên đã chốt trong mã: cột X = `orders.collect_on_behalf_amount`; dấu = `orders.agent_ledger_basis`; bảng mốc `bil_ledger_basis_start`; lệnh `GET`, `POST /api/moc-so-luong-a`; nhật ký `ledger_basis_start_set`; cờ của đơn `OrderDetailDto.soLuongA` (`null` = nháp chưa xét mốc).
- Đỏ trước: chưa có tệp migration thì 24 ca của hai tệp bài migration đỏ, cùng tệp bài hàm thuần. Phá trigger: xem sáu dòng ngày 25/12/2026 ở `docs/SO-HANG-RAO.md`; năm phép ban đầu lọt, đã thêm hai bài.
- Chưa chạy: `npm test` trọn bộ, e2e, kịch bản Chrome (điều phối chạy).

## L2 — đóng đường ghi tiền khách phía đối tác; tiền mặt chờ Kế toán (25/12/2026; người thi công ghi, CHƯA có người kiểm độc lập)

Trước L2, ba nợ người kiểm L1 tìm ra: (a) đổi khách của đơn dấu 1 báo 409 khi đối tác đã thôi vai mà bên đặt không đổi: đã sửa; (b) mẫu hồi quy chứa mã điểm đến gieo: che 64 chỗ (`csdlDon.destination_code` 24, `diemDen.ma` 40), không chỗ nào khác đổi, mẫu đã che vẫn xanh 9/9 trên `e761a773b`; (c) thêm bài cờ `soLuongA` của lưu nháp và bài gộp hồ sơ.

### Rà mọi nơi đọc dấu chờ (DECLARED chưa CONFIRMED) theo vai người thu, trước khi thêm vai STAFF

| Nơi | Đọc thế nào | Xử lý ở L2 |
|---|---|---|
| `VAI_DOI_CHIEU`, `khoanMoiDoiChieu`, `khoanChoXacNhan` (`billing/rules.ts`) | lọc theo vai | thêm STAFF; đơn cũ không có dấu nào trên khoản nhân viên |
| `canDoiChieu`, `sinhDongLanThu` | vị từ ghi dấu, sinh dòng | cùng hỏi `laTienMatNhanVienCho`, tham số `soLuongA` bắt buộc |
| view `v_bil_coc_don` | ba danh sách vai | dựng lại, thêm STAFF: tiền chờ của đơn huỷ là «đang đối chiếu», chưa là tiền đang giữ |
| trigger `bil_payment_receipt_coc_reversal` | danh sách vai | dựng lại, thêm STAFF: đảo khoản chờ không làm tụt «đã trả» |
| trigger `bil_receipt_recon_declared` | vai và hình thức được gắn dấu | dựng lại: thêm STAFF + tiền mặt + đơn dấu 1 |
| trigger `bil_receipt_recon_confirmed`, `_confirmed_txn` | không xét vai; mã ngân hàng chỉ của Công ty | giữ |
| trigger `bil_posting_delivered_reconciling` | mọi dấu, không xét vai | giữ: tự chặn bước chốt |
| trigger `bil_held_no_single_reversal`, `bil_debt_line_held_once` | dòng giữ hộ | giữ: khoản chờ không có dòng; xác nhận xong như khoản thường |
| `KHOAN_CHO_XAC_NHAN` (Sổ công nợ, Trang chủ, chặn Xoá hồ sơ) | mọi vai có dấu | tự có khoản mới; thêm tên nhân viên và loại `nhan_vien` |
| `CHO_TAT_CA` (khoản nộp chờ, cờ «Công ty thu đang chờ») | mọi vai có dấu | loại STAFF, vì khoản đó không phải «Công ty thu» |
| `lanThuKemKhoanNop`, `loiKhaiKemCho` | khoản kèm khoản nộp | đơn dấu 1 không hỏi |
| `congNoNhieuDon` | trừ khoản chờ khỏi «Đã thu» | tự đúng khi thêm vai; thêm số `nhanVienCho` |
| `thuHoTienMat`, `soTienCoc`, `tienBenDatCam` | bỏ hoặc tách khoản chờ | tự đúng |
| `xacNhanBenKia` | chỉ bên đặt, quầy | nhận STAFF khi còn dấu; mã nhật ký riêng |
| `dao_lan_thu` (`ghiDieuChinh`) | lính gác đua cho bên đặt, quầy | thêm STAFF |
| `chuanBiLoThay` | cấm sửa khoản chờ | tự đúng (409 `ck_cho_xac_nhan`) |
| `lyDoChuaGiaoDuoc`, `cumDoiChieu` | câu chặn theo vai | thêm cụm riêng, không gọi là chuyển khoản |
| `tienCuaDon` (khối Kế toán) | tách danh sách theo vai | thêm `choNhanVien` |
| `soTienBienNhan`, `daTraTheoThuCho` | mọi khoản còn hiệu lực | giữ: ADR-0287 mục 8 |
| `scripts/audit-checks.mjs` R-BIL-D6b, DC3 | chỉ chuyển khoản, chỉ khoản khai cọc | giữ |

### Bằng chứng

- Đỏ trước: ba tệp bài mới (nay ở gốc `src/`: `so-luong-a-phia-doi-tac`, `so-luong-a-khoan-nop-dau-1`, `so-luong-a-tien-mat-cho-xac-nhan`) 22 đỏ khi chưa có mã; năm bài xanh sẵn là bài ghim hành vi phải giữ. Bài soát dữ liệu: 2 trong 3 đỏ với `audit-checks.mjs` trước L2.
- Phá có chủ ý 37 phép (15 ở migration, 22 ở mã): 32 đỏ ngay, 5 lọt; đã thêm bài, chạy lại 5 phép đều đỏ. Hoàn nguyên hết. Dòng sổ hàng rào: năm dòng ngày 25/12/2026.
- `src/so-luong-a-dau-0.test.ts` xanh 9/9, không chụp lại mẫu.
- 683 tệp bài liên quan: 7.408 bài, 1 đỏ (ruling 11), đã sửa và chạy lại riêng nhóm Thùng rác: xanh. `npm run typecheck` 0 lỗi, `npm run build:web` được.
- E2E trên D1 cục bộ, 16 bộ, xanh hết: khoan-nop, khoan-nop-thay, cong-no-dai-ly, tra-luc-checkin, ve-dien-tu, coc-don-huy, so-dai-ly-dot-2, dat-coc, dieu-chinh-duyet, gop-ho-so, booker, xac-nhan-don, gui-don, orders, tra-sau, phan-dinh. Các bộ này chạy đơn dấu 0; bộ e2e đầu tiên cho đơn dấu 1 có ở L3.
- Chưa chạy: `npm test` trọn bộ, kịch bản Chrome (điều phối chạy).

### Kết quả kiểm L2 (người kiểm độc lập, 25/12/2026): ĐẠT CÓ ĐIỀU KIỆN; các chỗ đã sửa trước khi vào L3

| Phát hiện | Xử lý |
|---|---|
| `src/chia-se-ban-sao.test.ts` đỏ: ba tệp bài ở `src/modules/billing/` nhập khẩu `tests/audit/` | dời ra gốc `src/` với tên `so-luong-a-*`; không khai ở `bai-kiem-goc-di.json` vì khung chúng dùng ở lại |
| `src/huong-dan-may-canh.test.ts` đỏ ở bài «Kho vé điện tử» | đã đọc lại cả bài: câu «khoản còn chờ Kế toán xác nhận chưa đủ để mở» sai với tiền mặt nhân viên thu ở đơn dấu 1; thêm một câu ngoại lệ rồi mới ghi dấu vân |
| «Công ty thu» tiền mặt do người không phải Kế toán khai còn được nhận | 409 `chi_toi_thu_hoac_tai_quay`, câu tạm |
| Kế toán ghi được người thu là thành viên của tổ chức đặt đơn | nhập và sửa khoản thu dùng `nguoiGiuCoQuyenDoiTac`, 409 câu ADR-0284 Đ11 |
| Bốn chỗ chưa ai canh | thêm bài: `GIAM_GIA_BEN_DAT` ở trigger; dấu dự kiến ở «Gửi xác nhận»; giảm giá bên đặt ở điều chỉnh; Kế toán huỷ khoản chờ khi vé đã gửi, đã dùng |

Hành vi đang có, được chủ chốt giữ cùng ngày (lời ở cuối tệp kế hoạch; bài ghim lại): Kế toán huỷ khoản tiền mặt báo sai sau khi vé đã gửi khách thì không vé nào bị thu; vé đã dùng giữ nguyên, vé chưa dùng quét ra vàng `CHUA_THU_DU`, người quét vẫn cho đi được.

## L3 — hai số của khách trên đơn (25/12/2026; người thi công ghi, CHƯA có người kiểm độc lập)

Chỉ phần máy chủ, luật thuần, DTO; màn là L4. K = `orders.declared_deposit` (DTO `declaredDeposit`), X = `orders.collect_on_behalf_amount` (DTO `nhoThuHo`). Không thêm migration, không thêm trigger.

- Tên đã chốt trong mã: luật thuần `src/shared/tien-khach.ts`; cổng X `src/modules/orders/thu-ho.ts`; lệnh sửa `PUT /api/orders/:id/tien-khach`; số điền sẵn `POST /api/orders/tinh-thu-ho` (chỉ đọc); nhật ký `customer_paid_changed`, nhãn «Sửa tiền khách đã trả» (chữ nút ở ADR-0284 Đ11).
- Theo lời điều phối: X điền sẵn = phần Tour Đảo trừ K, không âm; X > 0 ở đơn không phải «Trả lúc check-in» thì máy chủ TỪ CHỐI (409), không lặng lẽ đổi số, form L4 gửi 0 khi ô ẩn; kênh thu Tắt thì X phải bằng 0.

### Bằng chứng

- Đỏ trước: gỡ phần `src/modules/orders/` của L3 thì 19 trên 20 bài của `src/so-luong-a-tien-khach.test.ts` đỏ (bài còn lại là bài quét `billing`, xanh sẵn). Bài hàm thuần viết cùng lúc với hàm, không quan sát riêng lượt đỏ; các phép phá bên dưới thay cho nó.
- Phá có chủ ý 26 phép ở mã L3: 24 đỏ ngay, 2 lọt, đã thêm bài, chạy lại đều đỏ; thêm một phép cho bài quét `billing`. Hoàn nguyên hết. Ba phép cho các chỗ sửa sau kiểm L2, ba phép cho bài mới ở e: đều đỏ.
- `src/so-luong-a-dau-0.test.ts` xanh 9/9, KHÔNG chụp lại mẫu; khoá DTO mới `nhoThuHo` khai ở `KHOA_DTO_MOI` và phải bằng 0.
- E2E mới `tests/e2e/tien-khach-tren-don.mjs`, bộ đầu tiên chạy đơn dấu 1 trên D1 cục bộ tạm; đặt mốc rồi dừng mốc trong lượt chạy.
- E2E 25 bộ trên D1 cục bộ, xanh hết: orders, nhap-rieng-tu, thung-rac, trip, xac-nhan-don, ban-hang-phu-trach, gui-don, dat-coc, booker, cong-no-dai-ly, tinh-thu-hoa-hong, phi-don-ben-dat, sua-so-khach, coc-don-huy, so-dai-ly-dot-2, dieu-chinh-duyet, phan-dinh, tra-sau, tra-luc-checkin, tien-khach-tren-don, khoan-nop, khoan-nop-thay, so-tien, ve-dien-tu, gop-ho-so.
- Nhóm bài liên quan (orders, billing, receipt, dispatch, ve-dien-tu, shared, các bài sổ sách ở gốc `src/`): xanh, trừ MỘT bài chập chờn có từ trước: `src/modules/orders/khong-can-gio-don.test.ts` «Tắt (gieo) ⇒ như hôm nay…», chạy riêng trên bản `fcd076871` cũng đỏ 3 trên 10 lượt. Đoán: hai lần bấm công tắc rơi vào cùng một mili giây. CHƯA sửa, ngoài phạm vi L3.
- Chưa chạy: `npm test` trọn bộ, kịch bản Chrome (điều phối chạy).

### Người thi công tự chọn ở L3 (người kiểm soi lại)

1. Thân lập đơn không có khoá X thì X = 0; máy chủ KHÔNG tự điền thay người lập. Số điền sẵn đi qua route đọc, người lập thấy rồi mới gửi: tự điền là tạo ra lời nhờ thu hộ mà không ai nói.
2. Lúc lưu nháp và lúc xác nhận xét trần của X trên số SẼ lưu (cả khi chỉ K đổi), như trần của K hôm nay. Luật «chỉ ô được đổi, chỉ cấm nâng» áp cho lệnh sửa ở đơn đã xác nhận.
3. Nháp theo luật cũ mà X > 0: từ chối lúc lưu; ở cửa xác nhận, lô sẽ ghi dấu 0 mà X > 0 cũng từ chối (mốc vừa dừng, bên đặt vừa thôi vai), vì số sẽ nằm chết trên đơn luật cũ.
4. Đổi cả K và X trong một lần: trần của X theo K MỚI.
5. Công tắc ô đặt cọc Tắt: tài khoản Đối tác không ghi được K lớn hơn 0 ở lệnh sửa, kể cả khi hạ; đưa về 0 thì được (đúng câu «gửi > 0 thì 409» của ADR-0236 Đ1). Văn phòng không bị công tắc chặn. X không theo công tắc này.
6. Người thu là quầy nhà cung cấp không bị xét «tài khoản giữ quyền Đối tác» ở khoản thu: «Khách trả tại quầy» là lựa chọn riêng của ADR-0284 Đ7.
7. Lịch sử đơn của người nội bộ hiện dòng «Sửa tiền khách đã trả» (ví dụ 2 của ADR-0284 đòi). Của Đối tác thì ẨN, theo mặc định «loại dòng mới ẩn tới khi chủ xếp loại»: xem Q6.
8. Lệnh sửa khoá thêm theo lần sửa số khách gần nhất, vì bảng điều chỉnh không đẩy mốc của đơn.

## L4a — máy chủ và luật thuần: biên nhận, số cần thu, hai câu quét vé (25/12/2026; người thi công ghi, CHƯA có người kiểm độc lập)

Trước L4a, năm việc sau lượt kiểm L3, mỗi việc một lần lưu: (a) ba bài cho bốn chỗ chưa ai canh; (b) hai dòng cũ của sổ hàng rào ghi rõ đã nới ở đơn dấu 1; (c) ba câu báo đúng người; (d) bài «Kho vé điện tử» và dòng cùng chữ ở bảng tham chiếu; (e) tái hiện «Đổi khách»: xem Q7.

### Cho người làm màn (L4b)

Máy chủ:

| Đường | Trả gì | Dùng ở đâu |
|---|---|---|
| `GET /api/orders/:id/tien-khach` (`TienKhachResponse`) | `{ tienKhach: { canThu, nhomKhach } \| null }` | thẻ «Thanh toán» của trang đơn |
| `POST /api/orders/can-thu` `{ orderIds }` (`CanThuNhieuDonResponse`) | `{ canThu: { [id]: CanThuKhachDto & { daChot, daXong } } }` | «Việc của tôi», gọi cạnh `balances` (`banLe`) |
| `PUT /api/orders/:id/tien-khach` (L3) | `OrderResponse` | form «Sửa tiền khách đã trả» |
| `GET /api/orders/:id/payments` | thêm `daThuChoKeToan?: number` (chỉ đơn dấu 1); `coTheGhiThu` false với tài khoản Đối tác | «đã thu» = `daThu` − `daThuChoKeToan` |
| `GET /api/orders/:id` | `nhoThuHo: null` với hướng dẫn viên | đừng hiện số này với họ |

- `tienKhach` null: đơn luật cũ hoặc nháp, giữ màn như hôm nay (nháp đọc `declaredDeposit`, `nhoThuHo` của đơn).
- `nhomKhach` null: người xem chỉ được một dòng tiền (`dongCanThu`), không «Tổng tiền», «Còn lại», danh sách theo giá bán.
- `nhomKhach`: `tongCong`, `khachDaTraDoiTac` (K), `khachDaTraTourDao` (T), `choKeToan` (phần của T còn chờ), `coQuay`, `conPhaiTra`, `nhoThuHo` (X), `vuot`, `daHuy`, `suaDuoc: { khachDaTraDoiTac, nhoThuHo }`.
- Đơn dấu 1 KHÔNG có khoá trong `balances` khi gửi `banLe`: thẻ «Việc của tôi» phải lấy từ `can-thu`; `daChot`, `daXong` thay `daGiao`, `hoanThanh`.
- Màn chưa làm L4b thì đơn dấu 1 ở «Việc của tôi» hiện «—» và câu nhắc cũ. Chưa đặt mốc nên chưa ai gặp.

Hàm thuần (`src/shared/`):

| Tệp | Hàm |
|---|---|
| `can-thu-khach.ts` | `dongCanThu(canThu, vnd)` → các dòng `{ loai, chu }`; `cauVuotTong(vuot, vnd)`; `CAU_DOI_TAC_TU_THU_XEP` (đơn huỷ, dưới dòng K) |
| `tien-khach.ts` (L3) | `NHAN_KHACH_DA_TRA_DOI_TAC`, `NHAN_NHO_THU_HO`, `NUT_SUA_TIEN_KHACH` |
| `so-tien-ghi-thu.ts` | đơn dấu 1: `soTienDienSan(canThu, null)`, `cauCanThuGhiThu(canThu, vnd)`, `cauLechCanThu(so, canThu, vnd)` |
| `ben-kia-hien-thi.ts` | `luaChonNguoiThu(benKia, kenhThu, laDoiTac, chiTienMat, soLuongA)`; `cauThayFormGhiThu(soLuongA)` |
| `nut-khoan-thu.ts` | `hienNutSuaKhoanThu(l, { choXacNhan, choNhanVien, donDaHuy })`; `dongDangGiuHien(dangGiu, { soLuongA, benDatId })` |
| `tra-luc-checkin.ts` | `cauNhacCheckin(conLai, vnd, soLuongA)` |

Giá trị ở các ví dụ của ADR-0284 (đều có trong `src/so-luong-a-bien-nhan-va-can-thu.test.ts`; «giấy» là các dòng tiền của biên nhận):

| Ví dụ | `canThu` | `nhomKhach` (phần chính) | Giấy |
|---|---|---|---|
| 1: K 500.000 | `khong_nho` | tổng 1.050.000, K 500.000, T 0, còn 550.000 | Tổng 1.050.000 · Đã trả cho nơi bán 500.000 · Phải thu 550.000 |
| 2: K 1.050.000 | `khong_nho` | còn 0 | Đã trả cho nơi bán 1.050.000 · Phải thu 0 |
| 3: X 550.000, chưa thu | `can_thu`, 550.000 | K 500.000, X 550.000, còn 550.000 | thêm «Trả tiền mặt cho hướng dẫn viên lúc check-in: 550.000 ₫» |
| 3: đã báo thu 550.000 | `cho_xac_nhan`, `choXacNhan` 550.000 | T 550.000, `choKeToan` 550.000, còn 0 | Đã trả cho Tour Đảo 550.000 · Phải thu 0 |
| 3: Kế toán xác nhận | `da_thu_du`, `daThuHo` 550.000 | `choKeToan` 0 | như trên |
| ADR-0287 dòng 3: báo thu 300.000 | `can_thu` 250.000, `choXacNhan` 300.000 | T 300.000, chờ 300.000 | Phải thu 250.000 |
| 3: thu quá 800.000 | `cho_xac_nhan` 800.000 | `vuot` 250.000 | Đã trả cho Tour Đảo 800.000 · Phải thu 0 |
| 3: bớt khách, X hạ còn 300.000 | `da_thu_du`, `daThuHo` 300.000 | tổng 525.000, `vuot` 275.000 | 500.000 · 300.000 · Phải thu 0 |
| 4: huỷ, chưa thu | null | K 500.000, còn 0, `daHuy` | Tổng cộng 1.050.000 · Đã trả cho nơi bán 500.000 |
| 4: huỷ, đã thu 300.000 | null | T 300.000 | thêm Đã trả cho Tour Đảo 300.000 và câu chính sách |
| 5: có phần quầy | `can_thu` 500.000 | tổng 2.000.000, `coQuay`, còn 1.500.000 | Phải thu 1.500.000; Phần 1 còn 500.000 |

Đơn huỷ dấu 1 chưa có khoản thu nào: `payments.coc` vẫn có (mọi số 0). ADR-0284 Đ8 mục 1 không cho nhãn cọc ở ca này, nên màn đừng vẽ khối cọc khi `coc.daTra` và `coc.dangDoiChieu` đều 0.

### Người thi công tự chọn ở L4a (người kiểm soi lại)

1. M trừ tiền mặt phía Tour Đảo đã TRẢ LẠI khách: phần đó không còn ai cầm. Khoản thu cho nhà cung cấp còn bán trên đơn không vào M, cùng luật chia phần.
2. Có nhờ thu hộ, khách không còn phải trả phần Tour Đảo, mà chưa thu đủ số được nhờ (người lập nâng K, hoặc bớt khách): không gọi là «Đã thu hộ đủ», dùng câu tạm.
3. Báo thu mới được một phần: màn hướng dẫn viên có hai dòng (còn cần thu, và khoản chờ), theo ADR-0287 ví dụ 3.
4. Thông báo huỷ: khoản đang chờ Kế toán gộp vào dòng «Đã trả cho Tour Đảo», bỏ dòng «Đang đối chiếu» (ADR-0287 mục 8 và ví dụ 4: hướng dẫn viên đã thu 300.000 thì giấy ghi 300.000).
5. Câu «Số tiền đã trả cho nơi bán do nơi bán ghi nhận.» chỉ in khi giấy có số đó.
6. `ReceiptDto.tienKhach` có thêm một cờ `coQuay` ngoài K và R: chỉ để chọn nhãn «… và tại quầy» ở đơn huỷ, nơi không còn phần chia. Không phải số tiền.
7. Kế toán cũng không có lựa chọn «Công ty thu» trên MÀN của đơn dấu 1 (bảng Đ7); máy chủ vẫn nhận (Q2).
8. Đơn kênh thu Tắt mang dấu 1: không lựa chọn người thu nào, thay form bằng câu ADR-0284 Đ11; câu cũ «Đối tác lập đơn tự ghi khoản thu» không còn đúng. Bản chất vẫn chờ Q3.
9. Hai câu vàng mới chỉ ở đơn dấu 1; đơn đối tác luật cũ giữ câu chung, vì màn của hướng dẫn viên ở đơn cũ chưa có số cần thu.
10. `can-thu` trả cho đúng những người đọc được số tiền của đơn qua `balances`; đối tác nhận số cần thu vì họ là bên nhờ thu.
11. Không đọc được mốc khi mở giấy của NHÁP: coi như chưa xét, giấy như cũ (khuôn `kemMocNhap`). Đơn đã xác nhận không đọc mốc.
12. Bài quét Thùng rác: khai `can-thu` ở `KHONG_VOI_TOI` vì khung chỉ có đơn luật cũ; ca thật với đơn dấu 1 đã xoá nằm ở bài của L4a.

### Bằng chứng

- Đỏ trước, nói đúng thứ tự đã làm: ba bài của (c) đỏ trước khi sửa mã. Bài qua ứng dụng của L4a viết khi mã phần biên nhận và hai đường đọc đã có, phần còn lại chưa: lượt đầu đỏ 9 trên 22 (tách khoản chờ, che số thô, bỏ số bán lẻ, lối vào của đối tác chưa có mã; một lỗi thật ở câu đọc nhiều khoản thu thiếu cột «thu cho ai», làm tiền tại quầy bị tính cho phần Tour Đảo; số còn lại là bài viết sai). Bài hàm thuần viết cùng lúc với hàm, không quan sát riêng lượt đỏ; các phép phá thay cho nó.
- Phá có chủ ý: 5 phép cho việc (a), 3 phép cho màn quét, 34 phép cho phần còn lại; số lọt và cách xử lý ghi ở ba dòng mới của sổ hàng rào. Hoàn nguyên hết. Một vế thừa (ép mẫu đối tác theo dấu sổ) lộ ra nhờ phép phá không đỏ và đã BỎ: dấu phí 1 vốn đã giữ mẫu.
- `src/so-luong-a-dau-0.test.ts` xanh 9/9, KHÔNG chụp lại mẫu, không thêm khoá nào vào danh sách miễn.
- Nhóm bài liên quan (billing, orders, receipt, ve-dien-tu, dispatch, shared, mọi bài ở gốc `src/` trừ bốn bài máy canh lệnh): 9.766 bài, 3 đỏ ở lượt đó (dấu vân hai bài Hướng dẫn, cờ người quản lý bên đặt ở `can-thu`, bảng điền của bài số lạ). Đã sửa và chạy lại riêng 1.018 bài gồm ba bài đó, các bài sổ sách và mọi bài `so-luong-a-*`: xanh hết. Không chạy lại trọn nhóm lớn sau khi sửa.
- E2E trên D1 cục bộ, 21/21 kịch bản xanh: tien-khach-tren-don (thêm biên nhận, số của khách, số cần thu), orders, so-tien, ve-dien-tu, cong-no-dai-ly, tra-luc-checkin, dat-coc, coc-don-huy, khoan-nop, khoan-nop-thay, booker, gui-don, xac-nhan-don, so-dai-ly-dot-2, phi-don-ben-dat, trip, gop-ho-so, phan-dinh, và các bộ lượt chạy tự thêm.
- Chưa chạy: `npm test` trọn bộ, kịch bản Chrome, xem ảnh biên nhận vẽ thật (điều phối, L4b).

## L4b — các màn, và các chỗ sửa sau lượt kiểm L4a (25/12/2026; người thi công ghi, CHƯA có người kiểm độc lập)

### Sửa trước khi làm màn (người kiểm L4a tìm ra)

- (a) Số cần thu trừ mọi khoản Công ty, nhân viên đã trả lại khách, bất kể hình thức; quầy trả lại khách thì không trừ. (b) Thông báo huỷ: câu không hoàn lại chỉ in khi khách có trả cho chính Tour Đảo (`ReceiptDto.tienKhach.coTraTourDao`, một cờ, không phải số tiền). (c) Đơn huỷ chưa thu gì: `CocDonDto.chuaCoTien`, không nhãn «giữ lại», không hạn hoàn, màn chỉ còn lý do huỷ. (d) Dòng ghi sai về Thực tập đã sửa.

### Đã làm

1. Form lập đơn: ô X điền sẵn từ `POST /api/orders/tinh-thu-ho`, bỏ «Trả lúc check-in» thì về 0 và báo một dòng, chọn lại thì điền lại, sửa tay thì giữ. Ô K không ẩn ở đơn sẽ theo luật mới.
2. Trang đơn: nhóm «Tiền của khách» tách khỏi dòng chính; nút «Sửa tiền khách đã trả»; cảnh báo vượt; hộp «Nhập khoản thu» điền sẵn số cần thu và báo lệch trước khi ghi; hướng dẫn viên một dòng cần thu, không giá bán; Kế toán xác nhận hoặc huỷ khoản chờ; phiếu công nợ ghi khoản chờ.
3. «Việc của tôi»: một dòng cần thu. Danh sách Đơn hàng, Trang chủ: cột «Còn thu» vốn đã là số đối tác nợ, không đổi. Màn quét vé: in nguyên câu máy chủ gửi (L4a), không sửa mã màn.
4. Đổi đối tác: máy chủ hỏi hai số (409 `can_xac_nhan_tien_khach`), màn hiện hai số cũ và hai ô.
5. Lịch sử: đối tác thấy dòng «Sửa tiền khách đã trả», hướng dẫn viên không; máy chủ lọc. Q6, Q7 đóng.
6. Đặt ngày bắt đầu: khối đứng đầu trang «Cài đặt lập đơn» (không thêm trang, nên không đổi `PAGES`, thanh bên), chỉ Quản trị hệ thống.

### Người thi công tự chọn ở L4b (người kiểm soi lại)

1. Công ty hoàn tiền cho khách ở đơn có cả tiền quầy: máy coi là hoàn phần Tour Đảo, vì sổ không ghi hoàn cho khoản nào và giấy cũng chia như vậy. Chỉ khi người trả là quầy mới không trừ.
2. Hỏi hai số khi đổi đối tác chỉ áp đơn ĐÃ mang dấu 1. Nháp không hỏi: hai số nằm trên form và được xét lại lúc xác nhận.
3. Người đổi được đối tác mà không sửa được đơn (Bán hàng phụ trách, không lập đơn): giữ hai số thì được, đổi số thì 403.
4. Xác nhận giữ nguyên hai số thì không thêm dòng nhật ký nào ngoài dòng đổi khách.
5. DTO đơn trả `declaredDeposit` = 0 cho hướng dẫn viên ở đơn dấu 1 (như mọi đơn rời nháp trước ADR-0284), theo ý lời chủ về lịch sử.
6. Trang đơn của hướng dẫn viên ở đơn dấu 1 ẩn cả danh sách khoản thu, dòng «Đối tác nợ Tour Đảo», khối «Phần đối tác» và dòng giá của dịch vụ (ADR-0284 Đ6 mục 2 «chỉ hiện một dòng tiền»). Đây là ẩn trên màn: máy chủ vẫn gửi giá trong DTO đơn, khoản thu, phần thương mại như trước.
7. Công tắc «Ô khách đặt cọc cho đối tác» Tắt: tài khoản Đối tác không có ô K ở form sửa (`suaDuoc`), kể cả để hạ về 0; văn phòng sửa thay được.
8. Nhãn T ở trang đơn dùng chữ trên giấy («Đã trả cho Tour Đảo», «… và tại quầy»), vì ADR không đặt nhãn riêng cho trang đơn.

### Chờ quyết (chưa làm)

- **Q8.** Giá bán, tổng tiền, hoa hồng, số đối tác nợ vẫn nằm trong phản hồi máy chủ gửi cho hướng dẫn viên ở đơn dấu 1 (chi tiết đơn, `payments`, phần thương mại); màn đã ẩn. ADR chỉ nói «không hiện». Muốn máy chủ cũng không gửi thì là đổi quyền đọc, cần lời chủ.
- **Q9.** Khối «Ô khách đặt cọc cho đối tác» ở trang cài đặt còn nói số khai «thành khoản thu»: đúng cho đơn cũ, sai cho đơn mới. Chữ do chủ chốt nên chưa sửa; L8 làm cùng bài Hướng dẫn.

### Bằng chứng

- Đỏ trước xanh sau: (a), (b), (c), lịch sử đơn, công tắc ô đặt cọc quan sát đỏ trước khi sửa mã. Đổi đối tác: bài viết trước nhưng mã xong mới chạy lượt đầu, nên thay bằng bảy phép phá, đỏ cả bảy. Màn: không có lượt đỏ trước, dựa vào kịch bản Chrome.
- `src/so-luong-a-dau-0.test.ts` xanh, không chụp lại mẫu. Nhóm bài liên quan và sổ sách: 6.239 bài, 1 đỏ (bài canh chữ của `web/order.ts`), đã sửa và chạy lại riêng tệp đó: xanh.
- E2E trên D1 cục bộ 21/21 xanh, `tien-khach-tren-don` thêm bước đổi đối tác.
- Chrome: `hai-luong-tien-smoke.mjs` 26/26 ở 390 và 1280, có axe. Kịch bản cũ: 14 bộ đạt trọn; 9 bộ đỏ đúng các bước vốn đỏ trên mã trước L4b. Chi tiết: `docs/evidence/2026-12-25-adr-0284/bao-cao.md`.
- Chưa chạy: `npm test` trọn bộ, người chấm giao diện, iPhone thật, màn quét vé trên trình duyệt.

### Bảng chữ tạm chờ chủ chọn (63 chữ, `src/shared/so-luong-a-chu-tam.ts`)

Câu báo lỗi hiếm gặp gộp một dòng. Cột «Câu khác» trống nghĩa là người thi công không thấy cách nói nào hơn hẳn.

| # | Chỗ hiện | Câu tạm | Câu khác |
|---|---|---|---|
| 1 | Trang đơn, tên nhóm tiền | Tiền của khách | Khách trả tiền · Phần của khách |
| 2 | Trang đơn, trên form «Sửa tiền khách đã trả» | Số khách đã trả đối tác in trên giấy gửi khách, không vào sổ công nợ. | Hai số này chỉ để in giấy và báo hướng dẫn viên. |
| 3 | Trang đơn, sửa xong | Đã sửa tiền khách đã trả. | Đã lưu. |
| 4 | Trang đơn, «Việc của tôi», mất mạng | Chưa tải được tiền của khách. Tải lại đơn rồi thử lại. | |
| 5 | Hướng dẫn viên, khách trả đủ bằng đường khác | Khách không còn phải trả thêm ở đơn này | Không cần thu của khách nữa |
| 6 | Form đơn, dưới ô nhờ thu hộ | Tiền mặt hướng dẫn viên sẽ thu của khách khi check-in. Đã điền sẵn số khách còn thiếu, bạn sửa được. Ghi 0 nếu không nhờ thu. | Để nguyên thì hướng dẫn viên thu đúng số khách còn phải trả. |
| 7 | Form đơn, bỏ «Trả lúc check-in» | Bạn đã bỏ «Trả lúc check-in» nên Tour Đảo không thu hộ nữa (số về 0 ₫). | Đã bỏ số nhờ thu hộ vì khách không trả lúc check-in. |
| 8 | Form đơn của đối tác, dưới ô đặt cọc | Số tiền bạn đã nhận của khách, in trên giấy gửi khách. Số này không vào sổ và không làm giảm số bạn nợ Tour Đảo. | Ghi để in giấy cho khách; bạn vẫn trả Tour Đảo đủ giá đại lý. |
| 9 | Đổi đối tác, câu hỏi | Đơn đang có hai số tiền của đối tác cũ. Xem lại cho đúng với đối tác mới rồi bấm «Lưu khách». | Kiểm lại hai số này cho đối tác mới rồi bấm lưu. |
| 10 | Đổi đối tác, người không sửa được số | Bạn giữ hai số này được. Cần sửa thì nhờ người lập đơn, «Người phụ trách» hoặc Quản trị. | |
| 11 | Đổi sang người không phải đối tác | Đơn này ghi nợ cho đối tác nên chỉ đổi được sang một đối tác khác. | Đơn này chỉ đổi được sang đối tác khác. |
| 12 | Cài đặt lập đơn, tên khối | Ngày bắt đầu cách ghi sổ mới | Ngày bắt đầu tách tiền khách và tiền đối tác |
| 13 | Khối đó, giải thích | Từ ngày này, sổ công nợ chỉ ghi số đối tác phải trả Tour Đảo. Tiền khách đưa cho đối tác không ghi sổ, chỉ in trên giấy gửi khách. | |
| 14 | Khối đó, cảnh báo vàng | Không lùi ngày được: chỉ chọn được hôm nay hoặc ngày sau. Đơn đã xác nhận theo cách mới thì không quay về cách cũ. | |
| 15 | Khối đó, trạng thái (6 chữ) | Chưa đặt ngày · Mọi đơn vẫn ghi sổ theo cách cũ. / Đã đặt ngày · Áp dụng từ … Tới ngày đó, đơn vẫn ghi sổ theo cách cũ. / Đang áp dụng · Áp dụng từ … | |
| 16 | Khối đó, ô và hai nút | Ngày bắt đầu · Đặt ngày bắt đầu · Dừng cách ghi sổ mới | Bật từ ngày này · Ngừng áp dụng |
| 17 | Hộp hỏi lại (4 câu), báo xong (2 câu) | Bắt đầu cách ghi sổ mới từ …? Từ ngày này, mọi đơn của đối tác khi xác nhận ghi sổ theo cách mới và không quay về cách cũ được. Không lùi ngày được. / Dừng cách ghi sổ mới? Đơn xác nhận sau lúc này ghi sổ theo cách cũ. Đơn đã xác nhận theo cách mới giữ nguyên cách mới. / Đã đặt ngày bắt đầu … / Đã dừng cách ghi sổ mới. | |
| 18 | Khối đó, câu lỗi (5) | Chọn ngày bắt đầu. / Ngày bắt đầu không hợp lệ. / Ngày bắt đầu không được trước hôm nay. / Ngày bắt đầu vừa được người khác đổi — tải lại rồi thử lại. / Chỉ Quản trị hệ thống được xem và đặt ngày bắt đầu này. | |
| 19 | Nhật ký (4) | Đặt ngày bắt đầu sổ chỉ ghi đối tác với Tour Đảo · áp dụng từ … · dừng, đơn xác nhận sau đó theo cách cũ · Xác nhận nhân viên đã thu tiền mặt | Đặt ngày bắt đầu cách ghi sổ mới |
| 20 | Kế toán, nút xác nhận tiền mặt | Xác nhận nhân viên đã thu tiền | Xác nhận đã thu hộ · Đúng, đã thu |
| 21 | Kế toán, hỏi lại và báo xong (2) | Xác nhận … đã thu của khách … tiền mặt? Nợ của đối tác giảm đúng số này, và … giữ số tiền đó tới khi nộp về Công ty. / Đã xác nhận nhân viên thu … tiền mặt. | |
| 22 | Kế toán, nhãn khoản chờ (2) | Tiền mặt … đã thu · tiền mặt nhân viên đã thu | |
| 23 | Ghi thu sai lựa chọn | Đơn này chỉ ghi được «Tôi thu» bằng tiền mặt, hoặc «Khách trả tại quầy». | |
| 24 | Nhập số quá trần (2) | Số «Đối tác đã thu của khách» lớn hơn số khách còn phải trả. Nhập tối đa … / Số nhờ thu hộ lớn hơn phần khách còn phải trả cho Tour Đảo. Nhập tối đa … | Quá số khách còn phải trả. Tối đa … |
| 25 | Nhờ thu hộ không áp (4) | Chỉ đơn «Trả lúc check-in» mới nhờ Tour Đảo thu hộ được. / Đơn này khách trả tiền cho đối tác nên không nhờ Tour Đảo thu hộ được. / Đơn này không nhờ Tour Đảo thu hộ được. (ba câu kèm: Đưa số nhờ thu hộ về 0 rồi lưu lại.) / Số nhờ thu hộ phải là số nguyên, không âm (đồng). | |
| 26 | Người duyệt đơn gặp số sai (2) | Số nhờ thu hộ lớn hơn phần khách còn phải trả cho Tour Đảo. Hãy trả đơn để người lập sửa số đó, rồi xác nhận lại. / Đơn này không nhờ Tour Đảo thu hộ được. Hãy trả đơn để người lập đưa số nhờ thu hộ về 0, rồi xác nhận lại. | |
| 27 | Không sửa được hai số (7) | Đơn này không sửa được số tiền khách đã trả. / Đơn còn nháp: sửa hai số này ở form đơn. / Đơn đã hoàn thành, không sửa được số tiền khách đã trả. / Đơn đã tới bước «Đối tác đã trả đủ», không sửa được số nhờ thu hộ. / Chỉ người lập đơn, Bán hàng đang là «Người phụ trách» của đơn, Quản trị hoặc Quản trị hệ thống mới sửa được số tiền khách đã trả. Nếu bạn là «Bán hàng phụ trách», hãy nhờ một trong những người đó. / Nhập số tiền cần sửa. / Chưa đọc được số tiền của đơn. Tải lại rồi thử lại. | |
| 28 | Giấy báo huỷ gửi khách (2) | Theo chính sách của Tour Đảo, khoản đã trả cho Tour Đảo không được hoàn lại khi khách huỷ. / Tour Đảo sẽ liên hệ quý khách về khoản đã trả cho Tour Đảo. | |
| 29 | Lúc xác nhận đơn, máy chủ trục trặc | Chưa đọc được cài đặt sổ công nợ — thử lại sau ít phút. | |
| 30 | Bước chốt (câu tạm tới khi L5 xong) | Đơn theo cách ghi sổ mới chưa bấm «Xác nhận đối tác đã trả đủ» được. | Không cần chọn, L5 xoá |

## Lượt sửa L4 (25/12/2026, sau người kiểm tiền và người chấm giao diện; người thi công ghi, CHƯA có người kiểm độc lập)

### Đã sửa

1. Ô nhờ thu hộ của form: số đã lưu, kể cả 0, được giữ; Lưu chờ cả lần hỏi đang bay; ô và câu báo đứng ngay dưới hình thức thanh toán ở cả hai loại form, tự vào tầm nhìn khi vừa bấm. Luật ở `src/shared/thu-ho-form.ts`.
2. Bài «Đổi bên đặt» trong Thùng rác gọi chính `changeBooker`, chạy đúng câu nó gửi.
3. Form «Sửa tiền khách đã trả»: lỗi dưới đúng ô, giữ số đang gõ. Công tắc ô đặt cọc Tắt: máy chủ và form cùng cho hạ, cấm nâng.
4. Hướng dẫn viên: hết phải thu thì nói rõ; thấy số đã báo thu, số đã được xác nhận; danh sách Đơn hàng chỉ hiện số cần thu (điểm 2, 3).
5. Phiếu công nợ có khoản chờ: số cần chuyển là số đậm duy nhất, ngay trên mã QR.
6. Quét vé: câu «thu xong thì quét lại» theo số còn cần thu.
7. Hoàn khoản không phải tiền mặt không trừ vào tiền mặt đã thu hộ.
8. Đặt lại ngày bắt đầu xa hơn: hộp hỏi nói rõ hệ quả.
9. Nháp «Trả lúc check-in» chưa ai xem số nhờ thu hộ: không xác nhận được theo luật mới (điểm 1). Cột `orders.collect_on_behalf_reviewed`, trigger `orders_collect_on_behalf_unreviewed`, nối vào migration 0242.
10. Khách trả dư: một câu (điểm 5). Câu 403 của lệnh sửa hai số nói đúng người (điểm 6), không đổi quyền.

### Phải gỡ ở L9 — ĐÃ GỠ 26/12/2026

- Câu «Chưa dùng được lúc này…» ở khối và hộp hỏi đặt ngày bắt đầu (`CHU_TAM.manDatMoc.chuaDungDuoc`, `#moc-so-chua-dung-duoc`), khi L5 đã làm xong bước chốt.

### Người thi công tự chọn (người kiểm soi lại)

1. Tiền trả lại khách trừ vào khoản không phải tiền mặt trước, hình thức hoàn nào cũng vậy. Hoàn đúng khoản tiền mặt trong khi đơn còn khoản khác thì máy vẫn trừ khoản khác, nên hướng dẫn viên không được báo thu lại: sổ không ghi hoàn cho khoản nào.
2. Số nhờ thu hộ lớn hơn 0 thì coi như đã xem. Số 0 đã xem nhưng sau đó đổi dịch vụ thì vẫn giữ, không hỏi lại.
3. Lưu bằng bản giao diện không gửi số nhờ thu hộ thì giữ dấu «đã xem» đang có; gửi số 0 mà không kèm dấu thì về «chưa ai xem».
4. Đơn chỉ có quầy nhà cung cấp bán, hoặc khách đã trả đủ đối tác, vẫn phải có người xem số nhờ thu hộ (là 0) một lần. Theo đúng chữ lời chủ, không tự đặt ngoại lệ.
5. Công tắc ô đặt cọc Tắt: hạ về số nào cũng được, không chỉ về 0 (ADR-0284 Đ4 mục 5 «hạ thì luôn được»). Nháp thì đối tác không có ô để hạ; hạ được sau khi xác nhận.
6. Câu khách trả dư giữ phần đầu là chữ ADR-0284 Đ7, nối thêm vế ai phải hoàn.
7. Quét vé mà không đọc được số cần thu: câu chung của ADR-0282, không đoán.
8. Đơn huỷ luật mới trong danh sách của hướng dẫn viên: không hiện số tiền nào.
9. Ở form, cờ «đã xem» do trình duyệt gửi; máy chủ không tự biết người lập có đọc hay không.

### Chữ tạm thêm, sửa

Sửa: dòng 6, 7, 9, 13 của bảng chữ tạm và câu 403 ở dòng 27, theo người chấm và điểm 6. Thêm, cùng tệp `src/shared/so-luong-a-chu-tam.ts`: `khongThuThem`, `daThuDaXacNhan`, `chiGhiKhiDuaThem`, `duKhongHoan`, `duHoanHet`, `duHoanMotPhan`, `suaTienKhachChuaDoi`, `soCanChuyen`, `chuyenDungSoNay`, `khongCanChuyen`, `hauQuaDatXaHon`, `chuaDungDuoc`, `thuHoChuaXem`, `thuHoChuaXemNho`, `thuHoChuaXemNguoiXet`.

### Bằng chứng

- Đỏ trước xanh sau: ô nhờ thu hộ (bốn bài đỏ trên luật cũ, gồm số 0 bị điền đè và lần hỏi đang bay). Các việc khác: bài viết cùng lúc với mã, thay lượt đỏ bằng phép phá.
- Phá có chủ ý, đỏ cả rồi hoàn nguyên: xem bốn dòng mới và hai dòng sửa của `docs/SO-HANG-RAO.md`; thêm: khoá Thùng rác chỉ canh một cột; bỏ cổng «đơn đã chốt» ở lệnh đổi đối tác; bỏ điều kiện dấu của `cocLuatMoi`; tính sai phần Tour Đảo phải hoàn (lần đầu KHÔNG đỏ, đã thêm bài).
- `src/so-luong-a-dau-0.test.ts` xanh, không chụp lại mẫu; chỉ khai thêm cột mới vào danh sách cột, giá trị phải bằng 0.
- Bài: 382 tệp Thùng rác, migration, orders, billing, receipt, vé: 4.116 đạt, 1 đỏ (`khong-can-gio-don`, đỏ chập chờn khi hai lần bật tắt rơi vào cùng một mili giây, chạy lại hai trên ba lần xanh; không do lượt này). 314 tệp sổ sách và `src/shared`: xanh sau khi đọc lại ba bài Hướng dẫn Kho vé, Quét vé, Đối chiếu vé (không câu nào sai) và ghi lại dấu vân.
- E2E trên D1 cục bộ: tien-khach-tren-don (thêm ca chưa ai xem số nhờ thu hộ), khoan-nop, tra-luc-checkin xanh.
- Chrome: `hai-luong-tien-smoke.mjs` 32/32 ở 390 và 1280, có axe; có phép kiểm «thấy ngay, không cuộn». Đơn luật cũ: `don-doi-tac-theo-no-smoke` 11, `tra-truoc-smoke` 8, `dat-coc-smoke` 18, `tra-ngay-smoke` 10 bước, đạt trọn. Hai lỗi tìm ra nhờ kịch bản và xem ảnh, đã sửa: ô nhờ thu hộ ở form đối tác máy tính nằm dưới thanh nút; số cần thu đè lên cột Trạng thái ở danh sách Đơn hàng máy tính.
- Chưa chạy: `npm test` trọn bộ, iPhone thật, người chấm giao diện.

## L5 — bước chốt ghi thẳng, «Hoàn thành», Phiếu sau chốt (25/12/2026; nhánh `claude/so-luong-a-l5` tách từ `ab70da75a`; người thi công ghi, CHƯA có người kiểm độc lập)

### Đã làm

1. Lưới đơn dấu 0 mở rộng TRƯỚC khi đổi mã: sáu ca, mẫu riêng `tests/audit/so-luong-a-dau-0-l5.mau.json`, chụp một lần trên `ab70da75a`; chín ca cũ không chụp lại. Xanh khi đồng hồ lệch +1, +7, +10, +37, +100 ngày.
2. Bước chốt đơn dấu 1: một dòng nghĩa vụ, một dòng thu hộ (nếu > 0), giá vốn như cũ. Ba số của lô (`ChotLuatMoi`) tính cùng lượt với Công nợ còn lại. Số còn phải thu hộ do gốc lắp ráp tiêm (`ctx.soCanThuKhach`), đọc trước phiếu.
3. Điều kiện chốt của Đ6, Đ12; «Hoàn thành» bỏ vế bán lẻ; Phiếu sau chốt đọc sổ, thêm «Tour Đảo đã trả lại đối tác».
4. Lời chủ «cho Kế toán xác nhận cả hai khoản»: bỏ trần lúc xác nhận ở đơn dấu 1; màn nói số vượt, lệnh gửi lại đúng số đó (`vuotDaXem`).
5. Câu tạm chặn bước chốt của L2 đã gỡ. Câu «Chưa dùng được lúc này…» ở khối đặt ngày để L9 gỡ.
6. Migration 0242 thêm khối L5 ở cuối (mục 12–15): ba trigger dựng lại, bốn trigger và một chỉ mục mới.
7. Bài soát: R-BIL-2 chỉ so giá vốn, R-BIL-13 bỏ vế (2) và cộng dòng nghĩa vụ vào nợ gốc, R-BIL-18, R-BIL-20 canh thêm hai loại dòng mới.
8. Sổ vàng `golden/so-luong-a.json`: 13 ca (năm ví dụ ADR-0283, sáu dòng ADR-0287, ca chặn vì thu hộ, ca cùng trả). Tất cả chờ xác nhận (D2).

### Người thi công tự chọn ở L5 (người kiểm soi lại)

1. **Bên đặt cũng là nhà cung cấp của chính đơn:** giá vốn Công ty nợ họ KHÔNG trừ vào Phiếu công nợ, trước và sau chốt như nhau. Đ5 đòi số không nhảy ở bước chốt, Đ7 định nghĩa số sau chốt là số dư sổ «không tính dòng phân định»: hai câu chỉ mâu thuẫn ở ca này. Chọn theo Đ5, vì đây là món nợ thuộc quan hệ khác. Sổ công nợ vẫn cộng mọi dòng như hôm nay.
2. **Sổ lệch Phiếu trước chốt** (một yêu cầu điều chỉnh loại «Hoàn khách» ghi cho bên đặt): thêm một lý do giữ riêng, Kế toán điều chỉnh ngược lại rồi chốt. ADR không nói ca này; cho chốt thì số nợ nhảy.
3. **Thứ tự lý do:** «còn phải thu hộ» đứng cuối; «khoản chưa vào Đã thu» đứng trước «đối tác còn nợ», vì khoản đó làm số nợ đang hiện lớn hơn thật.
4. **Không đọc được số còn phải thu hộ thì chưa chốt**, không coi là 0.
5. **«Đã trả lại đối tác»** chỉ gồm lần Công ty trả ghi trực tiếp. Yêu cầu điều chỉnh loại quyết toán làm giảm «Đã thu», để hiểu là huỷ một phần khoản đối tác nộp.
6. **Kế toán xác nhận khoản nộp khi tiền mặt còn chờ:** nay được (L2 chặn). Bài của L2 đổi theo lời chủ. Phần tiền người của tổ chức đặt đơn đang cầm thì vẫn chặn như bản vá «Tôi thu».
7. **Số vượt sai hoặc thiếu ở lệnh xác nhận khoản nộp ⇒ 409**, không ghi gì. Riêng xác nhận tiền mặt nhân viên thu sau khi đối tác đã nộp đủ: chỉ màn nói số vượt, máy chủ không đòi gửi lại.
8. **Người xem không mở được phiếu của đơn** (tài khoản giữ quyền Đối tác, đơn đã đổi sang đối tác khác): không hiện lý do nào về tiền, nút không sáng; trước đó hiện số còn thiếu theo giá bán lẻ.
9. **Hai loại dòng mới không huỷ riêng được** bằng «Huỷ dòng sổ», cả ở máy chủ lẫn cơ sở dữ liệu (lưới không miễn dòng đảo).
10. Đơn Trả sau dấu 1 vẫn trả 503 khi máy không đọc được số cọc: giữ nguyên cổng cũ, chỉ xảy ra khi đọc lỗi.

### Bằng chứng

- Bài qua ứng dụng `src/so-luong-a-chot.test.ts` chạy trên bản chép mã trước L5: đỏ cả 22 bài. Nói đúng thứ tự: bài viết trước, mã viết xong rồi mới chạy lượt đỏ trên bản chép. Bài trigger viết sau migration, nên thay lượt đỏ bằng phép phá.
- Phá có chủ ý 46 phép: 27 ở mã, 14 ở migration, 5 ở bài soát. 43 đỏ ngay, 3 lọt (không đọc được số thu hộ thì qua; màn Hoàn thành còn so bán lẻ; tài khoản lai không mở được phiếu mà nút sáng), đã thêm bài, nay đỏ. Hoàn nguyên hết. Năm dòng mới ở sổ hàng rào, ba dòng cũ ghi chỗ đã nới.
- `src/so-luong-a-dau-0.test.ts` xanh 15/15, không chụp lại.
- E2E trên D1 cục bộ, 23/23 mục xanh (20 bộ và ba bước kiểm nhật ký máy chủ), chạy TRƯỚC khi ghép lượt sửa L4: khoan-nop, khoan-nop-thay, cong-no-dai-ly, tien-khach-tren-don (thêm bước 2c đi hết đường cùng trả, chốt, Công ty trả, Hoàn thành), tra-luc-checkin, ve-dien-tu, so-dai-ly, so-dai-ly-dot-2, dieu-chinh-duyet, phan-dinh, khoa-thang, coc-don-huy, dat-coc, tra-sau, phi-don-ben-dat, tinh-thu-hoa-hong, so-tien, orders, gop-ho-so, xac-nhan-don.
- Nhóm bài liên quan và sổ sách, 549 tệp, trước khi ghép: hai bài đỏ thật lúc đó đều không do L5 (dấu vân bài Hướng dẫn, lượt sửa L4 đã ghi lại; bài quét ở gạch dưới), 24 bài đỏ vì tệp mẫu dùng chung ở thư mục tạm bị một lượt chạy khác dọn. Sau khi ghép 99ce5b91b chạy lại nhóm có các bài đó cùng bài của L5, đơn dấu 0, migration, Thùng rác, sổ vàng, sổ sách: 1.917 trên 1.920 xanh, 2 bài «để sau» có sẵn, 1 đỏ.
- **Bài còn đỏ, có từ `e4c037d25` (L4), L5 không sửa:** `src/ten-nut-ra-soat-noi-day.test.ts` «câu 5» tìm chữ `dangCho: o.dangCho,` trong `web/orders.ts`, mà L4 đã đổi sang chép cả đơn (`...o`). Cờ vẫn tới thẻ; bài quét cần đổi theo.
- E2E chạy lại sau khi ghép, 9/9 mục xanh: khoan-nop, khoan-nop-thay, cong-no-dai-ly, tien-khach-tren-don, tra-luc-checkin, ve-dien-tu.
- Chrome sau khi ghép, 390 và 1280: `chot-cach-moi-smoke` 6/6 (mới, có axe), `hai-luong-tien-smoke` 32/32, `don-doi-tac-theo-no-smoke` 11/11, `khoan-nop-smoke` 10/10 (cả hai bản). Lượt đầu của kịch bản mới đỏ một bước vì đọc cơ sở dữ liệu lúc máy chủ đang ghi; đã đọc trước. Đã xem ảnh khổ 390 của ba màn: xác nhận tiền mặt vượt, xác nhận khoản nộp vượt, Phiếu sau chốt.
- Chưa chạy: `npm test` trọn bộ, người chấm giao diện, iPhone thật.

### Nợ và lưu ý

- Chữ tạm thêm bốn câu và một nhãn «Ai xử lý» («Hướng dẫn viên hoặc Người lập đơn»), khối «Lát L5» cuối `CHU_TAM`.
- L6: `ghiThayLanThu`, `ghiTheoPhanDinh` ở đơn dấu 1 đã chốt chưa bị từ chối bằng câu rõ; điều chỉnh chưa nhận hai loại dòng mới; nhóm số dương của đơn dấu 1 ở Sổ công nợ còn chung «đang giữ» (ca phí 50.000 của sổ vàng ghi đúng hiện trạng đó, L6 đổi).
- L7: cơ sở dữ liệu không thấy được phiếu chốt THIẾU dòng nghĩa vụ hoặc thu hộ, và không biết số giá đại lý đúng từng đồng: LA-1, LA-3 canh.
- Đã ghép `claude/so-luong-a` ở 99ce5b91b; lượt sau có thể vướng ở cuối `CHU_TAM`, cuối tệp 0242, `web/order.ts` (ba chỗ), `web/khoan-nop-ui.ts`, `tests/audit/cua-ve-han-muc-khung.mjs`.

### Lượt sửa L5 (25/12/2026, sau người kiểm độc lập; người thi công ghi, CHƯA kiểm lại)

1. **CHẶN — bên đặt cũng là nhà cung cấp:** Công ty trả giá vốn không còn làm Phiếu đòi đối tác lần hai. `soSauChot` đi từng dòng theo thứ tự ghi: tiền trả bù số âm của Phiếu trước, phần vượt là giá vốn. Lệch chữ Đ7 ghi ở SYSTEM-DESIGN §16.
2. **NẶNG — khoản thu chen giữa khi thu hộ đọc được là 0:** cột mới `bil_posting.collected_snapshot` và trigger `bil_posting_basis_collected`, trong khối L5 của 0242. Phép thử chèn thẳng phiếu chốt cho đơn dấu 1 nay phải kèm số này.
3. **Câu số vượt:** Tour Đảo đang nợ lại sẵn thì nói «nợ thêm» và tổng (`cauVuotCongNo`; hai chữ tạm mới `nopVuotThem`, `nopVuotTaiLai`).
4. **Hai Kế toán cùng lúc:** mốc tiền của đơn so trong lô ở cả hai lệnh xác nhận. Thay ruling 7 ở trên: xác nhận tiền mặt nhân viên thu vượt nợ nay cũng đòi `vuotDaXem`. Khung bài `xacNhanTienMat` gửi kèm như màn.
5. Phá có chủ ý thêm 15 phép: 12 đỏ ngay, 3 lọt, đã thêm bài, nay đỏ.
6. Kiểm lại: nhóm L5, đơn dấu 0, migration, sổ vàng, bài soát, Thùng rác, billing, receipt, shared, sổ sách: 5.996 bài, 0 đỏ. E2E 7 bộ xanh (khoan-nop, khoan-nop-thay, tien-khach-tren-don, cong-no-dai-ly, so-dai-ly-dot-2, tra-luc-checkin, ve-dien-tu). Chrome: `chot-cach-moi-smoke` 6/6, `hai-luong-tien-smoke` 32/32, `don-doi-tac-theo-no-smoke` 11/11, `khoan-nop-smoke` 10/10.

## Ruling và nợ

Người thi công tự chọn ở L1 (không văn bản nào cấm, đảo được trước khi gộp; người kiểm soi lại):

1. Trigger gác dấu đòi dấu sổ 1 đi cùng dấu phí 1. Kế hoạch chỉ định bài soát ở L7; hai dấu ghi cùng câu, cùng vị từ nên siết luôn ở cơ sở dữ liệu. Thêm trigger cấm đơn mới mang sẵn dấu.
2. X có trigger khoá riêng (`orders_collect_on_behalf_locked`), không gộp vào trigger của K, để hai lỗi có hai mã.
3. «Mốc không trước ngày ghi» là CHECK của bảng, không phải trigger.
4. Lệnh đặt mốc ở `/api/moc-so-luong-a`, không dưới `/api/ledger`: bài quét Thùng rác ghim số route đọc dưới đó; route này không đọc đơn nên không sửa số ghim.
5. Không đọc được mốc lúc xác nhận thì 503 cho mọi đơn, kể cả «Khách lẻ». Gốc lắp ráp không tiêm thì coi như chưa có mốc (khuôn `kenhThuHienTai`).
6. Điều chỉnh công nợ CHƯA nhận `MUA_GIA_DAI_LY`, `THU_HO`: nhận bây giờ là cho ghi hai loại này vào đơn luật cũ. L6 mở cho đơn dấu 1 đã chốt.
7. Đổi bên đặt đơn dấu 1 có phí đưa đón giữ câu báo cũ của phí; đơn dấu 1 không phí dùng câu tạm.

Nợ:

- Chữ tạm chờ chủ chọn, gom ở `src/shared/so-luong-a-chu-tam.ts`: nhãn nhật ký đặt mốc, hai chi tiết nhật ký (áp dụng từ, dừng), câu 403, câu ngày sai, câu ngày lùi, câu vừa đổi, câu 503 chưa đọc được mốc, câu từ chối đổi bên đặt. Tổng 9.
- L2: ba cửa xác nhận đã đọc `mocSo` ngay trước `cocChoXacNhan`; dùng lại giá trị đó cho dấu dự kiến, không đọc lần hai. Còn thiếu vế gác «vai bên đặt đổi chen giữa» của «Chỗ dễ sai» mục 1.
- Hai tên loại dòng mới chưa vào bảng tham chiếu (L8): chưa màn nào hiện.

Người thi công tự chọn ở L2 (văn bản không nói thẳng, theo khuôn sẵn có; người kiểm soi lại):

1. Người giữ tiền ở lệnh chuyển là «phía đối tác» khi là bên đặt của đơn nhận, bên đặt của đơn cũ, hoặc hồ sơ có tài khoản đang giữ quyền Đối tác (ADR-0284 Đ8 mục 5: chỉ Công ty hoặc nhân viên thì được).
2. «Công ty thu» tiền mặt mà người khai chính là bên đặt: từ chối, vì dòng giữ hộ sẽ đứng tên bên đặt (Đ2 lớp 7).
3. Kế toán xác nhận khoản nộp khi còn tiền mặt chờ: kiểm lại đúng trần của lệnh ghi (Công nợ còn lại trừ phần chờ), như bản vá «Tôi thu» đã làm với tiền người phía đối tác cầm.
4. Cửa vé của đơn dấu 1 luôn theo công nợ, kể cả khi bên đặt thôi vai đối tác sau xác nhận (Đ12 «luôn theo công nợ đại lý»); để cửa cũ thì vé khoá mãi.
5. Đơn Trả sau hết ân hạn: cửa vé cũng cộng tiền mặt chờ (ADR-0287 mục 3 không loại trừ hình thức).
6. Yêu cầu điều chỉnh ở đơn dấu 1: từ chối dòng giữ hộ của bên đặt, hoa hồng, giảm giá bên đặt chịu ngay lúc tạo, cùng luật với trigger. Hai loại dòng mới vẫn chờ L6.
7. Bước chốt của đơn dấu 1 trả 409 bằng câu tạm (L5 xoá câu).
8. Đơn dấu 1 chỉ sửa tên khách thì hai dấu «đơn đối tác», «chỉ thu tiền mặt» giữ 1.
9. Không đọc được mốc lúc LƯU nháp: coi như luật cũ, cổng chặn khai lại vẫn chạy (chặt hơn). Lúc xác nhận vẫn 503.
10. Có mốc thì mọi lô xác nhận mang câu chốt, kể cả đơn «Khách lẻ»: thua thì cả lô lui.

11. Bài quét Thùng rác xếp nhầm `GET /api/ledger/coc/doi-chieu` là «đọc hồ sơ» vì chữ vai `'STAFF'` trong view cọc trùng tên bảng `staff`: khai ở `KHONG_DOC_HO_SO` kèm lý do (đường khai bài đó dành sẵn), không sửa bộ quét.

Chờ quyết (chưa làm, giữ như hôm nay):

- **Q1. Đơn dấu 1 có Tổng công nợ ≤ 0** (hoa hồng bằng cả giá bán): ADR-0282 Đ2 câu cuối giữ cửa vé theo sổ bán lẻ, mà sổ đơn dấu 1 không ghi tiền khách trả đối tác, nên vé chỉ mở khi nhân viên Tour Đảo ghi thu đủ giá bán. ADR-0287 không nói ca này.
- **Q2. «Công ty thu» tiền mặt do nhân viên khai** ở đơn dấu 1: ĐÃ ĐÓNG sau lượt kiểm L2: máy chủ từ chối, theo ADR-0284 Đ7 (văn phòng chỉ còn «Tôi thu» tiền mặt và «Khách trả tại quầy»). Kế toán vẫn chọn «Công ty thu» được.
- **Q3. Đơn kênh thu Tắt mang dấu 1:** luật ADR-0178 chỉ nhận người thu là người lập, mà người lập là phía đối tác, nên không ai ghi được khoản thu nào, kể cả hướng dẫn viên. Chưa văn bản nào nói có phải ý chủ không.
- **Q4. «Tôi thu» không phải tiền mặt** ở đơn dấu 1: máy chủ TỪ CHỐI, 409 `don_doi_tac_chi_tien_mat` (đơn đối tác chỉ thu hộ tiền mặt; ngoại lệ «khoản của chính người lập là đối tác» không tới được vì tài khoản Đối tác bị chặn trước). Bản ghi đầu nói «ghi nhận ngay» là sai, sửa sau lượt kiểm L2. Không còn chờ quyết.
- **Q5. Gộp hồ sơ bên đặt của đơn dấu 1 vào hồ sơ không phải đối tác:** lệnh gộp không xét «chỉ đổi sang đối tác trả phí» của ADR-0283 Đ1. Chưa sửa.

- **Q6 (ĐÓNG ở L4b, lời chủ 25/12/2026). Đối tác có thấy dòng «Sửa tiền khách đã trả» trong lịch sử đơn của mình không:** ví dụ 2 của ADR-0284 nói lịch sử đơn ghi dòng này nhưng không nói ai đọc; danh sách dòng Đối tác thấy là bản chủ duyệt. Đang ẩn với Đối tác, hiện với người nội bộ.

- **Q6, bổ sung ở L4a:** hướng dẫn viên phụ trách đơn đọc được dòng lịch sử lúc lập, lưu nháp («Nhờ Tour Đảo thu hộ lúc check-in: 0 ₫ → …») và dòng «Sửa tiền khách đã trả», tức vẫn thấy số nhờ thu hộ thô ở đó. Mọi đường khác đã che. Chủ đã trả lời Q6 cùng ngày (cuối tệp kế hoạch: «đối tác thấy, hướng dẫn viên không thấy»), việc giao L4b kèm phần máy chủ của lịch sử. Người làm L4b lưu ý: ẩn riêng dòng «Sửa tiền khách đã trả» là CHƯA đủ, vì dòng lúc lập và lúc lưu nháp cũng mang số nhờ thu hộ.
- **Q7 (ĐÓNG ở L4b, lời chủ 25/12/2026). «Đổi khách» của đơn dấu 1 sang đối tác khác giữ nguyên K và X của đối tác cũ.** Đã tái hiện 25/12/2026: đơn K 500.000, X 550.000, đổi từ đối tác cá nhân sang tổ chức ⇒ 200, dấu giữ 1, hai số không đổi, nhật ký chỉ ghi đổi hồ sơ. K khi đó là tiền khách trả đối tác CŨ, nhưng giấy và số cần thu tính cho đối tác mới. ADR-0283 Đ1 chỉ nói đổi được sang ai; ADR-0284 không nói hai số. Chưa sửa.

Nợ của L3:

- Chữ tạm thêm mười hai, tổng 29, ở `src/shared/so-luong-a-chu-tam.ts`: hai câu vượt trần, ba câu X không áp, câu X sai số, sáu câu của lệnh sửa.
- Khoản thu mới ghi chen giữa lúc đọc và lúc ghi của lệnh sửa không khoá được (`orders` không đọc bảng tiền): kết quả là «hai số đã trả vượt tổng», trạng thái ADR cho phép và cảnh báo ở L4.
- L4 (phần màn, L4b): ô X, số điền sẵn, form gửi 0 khi ô ẩn; ô K không còn ẩn khi chọn «Trả lúc check-in» (`web/order-form.ts` đang ép K = 0); nút «Sửa tiền khách đã trả»; R, biên nhận, cảnh báo vượt; hộp «Nhập khoản thu» bỏ «Công ty thu» với người không phải Kế toán.
- L7: bài quét «số nợ, cửa vé, hạn mức, Hoàn thành không đọc K, X» mới phủ `billing`, chưa phủ gốc lắp ráp.

Nợ của L4a:

- Chữ tạm thêm sáu, tổng 35: câu 403 của lệnh sửa hai số; hai câu của người duyệt; «Khách không còn phải trả thêm ở đơn này»; hai câu trên thông báo huỷ. Nhãn dòng R trên giấy «Trả tiền mặt cho hướng dẫn viên lúc check-in» lấy chữ trong ví dụ 3 của ADR, viết hoa đầu câu.
- L8: hai câu quét vé mới, các nhãn mới của giấy và của hướng dẫn viên chưa vào bảng tham chiếu; bài Hướng dẫn của hướng dẫn viên chưa sửa.
- L5: chốt chặn R > 0 lấy từ `tienKhachNhieuDon` (`receipt/tien-khach.ts`), gốc lắp ráp tiêm. Dòng nghĩa vụ của bên đặt sau chốt không được rơi vào «đang giữ» (`dongDangGiuHien` chỉ là lớp màn).
- Câu ghi ở đây trước lượt kiểm («Thực tập mở danh sách đơn vẫn nhận «còn thu» theo giá bán») là SAI: người kiểm độc lập chạy thật, Thực tập nhận đúng số đối tác còn nợ ở đơn dấu 1 do mình lập. Không còn nợ.

Nợ của L2:

- **Đơn cũ, chỉ báo:** vế phí đưa đón (ADR-0251 Q1.4) trong câu của `changeBooker` có cùng lỗi với việc (a): đơn dấu 0 có phí, đối tác đã thôi vai, chỉ sửa tên khách ⇒ 409 `stale`. Đã tái hiện, KHÔNG sửa.
- Chữ tạm thêm tám (cả câu từ chối «Công ty thu»), tổng 17, ở `src/shared/so-luong-a-chu-tam.ts`: nhãn nhật ký xác nhận tiền mặt; nút, câu hỏi lại, câu báo xong của Kế toán; nhãn khoản trong hàng chờ; cụm trong câu giữ bước chốt; câu tạm của bước chốt (L5 bỏ). Nút đã có dòng «chờ chọn» ở bảng tham chiếu.
- L4: màn hướng dẫn viên ghi «Đã báo thu, chờ Kế toán xác nhận»; hộp «Nhập khoản thu» còn hiện lựa chọn mà máy chủ từ chối; phiếu công nợ hiện dòng chờ (`nop.nhanVienCho` đã có trong DTO). Khoản tiền mặt chờ ở Trang chủ chưa có nút, xác nhận ở trang đơn.
- L5: `tienCuaDon` còn tính phần máy sẽ ghi cho đơn dấu 1; hộp hỏi lại của bước chốt chưa đổi.
- L6: chuyển tiền vào đơn đã có số «khách đã trả đối tác» > 0 chưa bị chặn (số do gốc lắp ráp tiêm); `ghiHoanKhach` chưa đổi.
- L7: chưa có bài soát dữ liệu cho dòng phía đối tác ở đơn dấu 1 (LA-2) và cho khoản nhân viên thiếu dấu chờ.
- Người không có hồ sơ khai số đặt cọc ở nháp luật mới vẫn bị 409 «chưa gắn hồ sơ», dù số đó không còn thành khoản thu.

## L7 — bất biến dữ liệu, sổ vàng, bài quét; chuẩn bị L9 (25/12/2026; người thi công ghi, CHƯA có người kiểm độc lập)

Làm trên `ab70da75a`, chưa có mã của L5, L6.

### Khi ghép L5, L6

1. Đổi `L5` thành `true` ở khoá `da_ghep` của `golden/so-luong-a-vi-du.json`. Quên thì bài «cờ chờ ghép còn đúng» đỏ. Cờ này bật cùng lúc: tám chuỗi của sổ vàng ví dụ, phần sau bước chốt của bài quét, năm chuỗi của e2e `so-luong-a-vi-du`.
2. L5 cũng có sổ vàng riêng `golden/so-luong-a.json`, trùng nội dung mười một ca với `golden/so-luong-a-vi-du.json` (ví dụ 3.1–3.5, sáu dòng ADR-0287). Chủ chỉ nên xác nhận một bản: điều phối chọn.
3. `scripts/audit-checks.mjs`: L5 dời hằng `LA_DON_LUAT_MOI` lên trên đúng chỗ L7 chèn khối mảnh SQL; giữ cả hai phần. `R-BIL-18` của L5 và vế (c) của `R-BIL-LA2` cùng canh chỗ nằm của hai loại dòng mới; LA2 thêm vế «không ở đơn luật cũ».
4. Khung Thùng rác: đơn X13 chưa qua bước chốt; màn sổ của đơn dấu 1 đã chốt chưa được quét.

### Người thi công tự chọn (người kiểm soi lại)

1. Mã LA-* mang đầu `R-BIL-` để soát tiền hằng ngày chạy cùng; hai mã về dấu là `R-ORD-LA1`, `R-ORD-LA2`.
2. LA-4w báo khi đối tác đã nộp tiền và Công nợ còn lại âm, kể cả khi phần âm do tiền mặt thu hộ cộng vào. Đơn huỷ không báo (Sổ công nợ đã nêu «Công ty nợ»).
3. LA-5w: tiền mặt chờ Kế toán quá 3 ngày. ADR-0287 không đặt hạn, khuôn có sẵn cũng không; đây là ngưỡng của câu nhắc, không chặn gì, đổi ở hằng `NGAY_CHO_TIEN_MAT`.
4. `R-ORD-LA2` không kết luận với đơn xác nhận trong vòng một phút sau lúc đặt hay dừng mốc (máy chủ đọc mốc trước khi ghi giờ xác nhận).
5. Thêm LA-6 (nợ của L2): tiền mặt nhân viên thu mà thiếu dấu chờ.
6. C-1…C-5 bản luật mới: không văn bản nào ghi đáp án nên không tính, chỉ nêu tên trong tệp vàng.

### Bằng chứng

- Đỏ rồi xanh, phép phá: năm dòng của lát này ở `docs/SO-HANG-RAO.md`. Mã thoát của `audit-invariants --db local` trên D1 tạm: sạch 0, một đơn phá có chủ ý 1 (thử thật với `R-ORD-LA1`; các mã khác thử qua cùng câu SQL và hàm đếm trong bài).
- E2E `so-luong-a-vi-du` xanh trên D1 cục bộ: 47 bước, năm chuỗi chờ ghép.
- Lệnh L9: `node scripts/bang-don-dang-mo-adr-0283.mjs --db remote --ngay YYYY-MM-DD` (chủ tự chạy); mới chạy `--db local` trên D1 rỗng, trước và sau 0242.
- Chưa chạy: `npm test` trọn bộ, `test:e2e` trọn bộ, bản ghép với L5 (hàng rào chặn lệnh ghép thử).
- Nhóm bài liên quan: 241 tệp, 2.601 bài, 2 đỏ ở lượt đó. Một đỏ do lát này (kịch bản e2e nhập khẩu tệp không đi theo bản sao chia sẻ): đã sửa, chạy lại riêng thì xanh. Một đỏ có sẵn từ `ab70da75a` (dấu vân bài Hướng dẫn «Kho vé điện tử»; lát này không đổi mã sản phẩm), lượt sửa L4 `99ce5b91b` đã cập nhật tệp dấu vân, chưa chạy lại trên bản ghép.

## L8 — chữ, bài Hướng dẫn, tài liệu (25/12/2026; người thi công ghi, CHƯA có người kiểm độc lập; tách ở `ab70da75a`)

Đã làm: bảng chốt chữ `2026-12-25-so-luong-a-bang-chu.md` (chưa áp vào mã); mục «cách ghi sổ mới» ở năm bài Hướng dẫn; bảng tham chiếu; SYSTEM-DESIGN §16; CHANGE-GUIDE z46; kernel-18 dòng 6, 9, 10, 12, 13; nhật ký thay đổi 3.120 (số tạm); bản nháp runbook ở HANDOFF-N1.

Tự chọn (người kiểm soi lại):

1. Một tên cho số khách đã trả đối tác ở văn phòng và đối tác: «Đối tác đã thu của khách». Riêng nhãn ô ở màn Tạo đơn giữ «Khách đặt cọc cho đối tác» / «Khách thanh toán trước», vì ADR-0284 Đ4 mục 1 đã duyệt ghi «hai tên đang có»; nối tên bằng câu dưới ô. Đổi nhãn cần lời chủ.
2. Trần 30 phút không nới: cắt ví dụ, câu trùng, và ba chỗ đã sai với mã (hướng dẫn viên «chưa có nút trả đơn»; đối tác «không nhập được giảm giá»; ví dụ đối tác tự ghi giờ đón). Bài Kế toán bỏ mục «Câu hỏi thường gặp» (chỉ còn một câu).
3. Số đo của trợ lý Hỗ trợ cho câu «lập đơn mới ra sao» đo lại 54 → 55 vì chữ Hướng dẫn đổi, theo cách bài đó dặn; luật và trần không đổi. Ghép xong thì đo lại một lần.
4. Tên chủ chưa chọn riêng («Cách ghi sổ mới», «Tiền của khách») để `cho-chon` ở bảng tham chiếu.

Viết theo ADR, phải đối lại sau khi ghép:

- L5: điều kiện của bước chốt và câu «Còn số cần thu thì chưa bấm được» (bài Kế toán, hướng dẫn viên; hàng «Xác nhận đối tác đã trả đủ» của bảng tham chiếu); năm chữ của ADR-0283; dòng §16 về xác nhận cả hai khoản nộp; bốn chữ của L5 ở mục 10 bảng chữ.
- L6: nút «Công ty trả», nhóm «Công ty nợ bên này», «Đối tác nợ theo sổ», «Nộp trước» (bài Kế toán, bảng tham chiếu, một dòng nhật ký thay đổi); câu «sau bước đó không sửa khoản thu, không hoàn tiền khách». Bài Kế toán để tên nút «Công ty trả» chữ đậm vì mã chưa có nút; có rồi thì đổi sang dạng tên nút để máy canh.
- D4 (câu trên Phiếu khi người của tổ chức đang cầm tiền): chủ chưa chọn chữ, chưa thêm gì.
- Dấu vân bài «Kho vé điện tử» đỏ sẵn từ `ab70da75a`; bản L4 đang sửa. L8 không đụng.

## L6 — sau bước chốt, «Công ty trả», Sổ công nợ, khoá tháng, đơn huỷ, chuyển cọc, gộp hồ sơ (25/12/2026; người thi công ghi, CHƯA có người kiểm độc lập; tách ở `ab70da75a`, chưa ghép L5)

### Đã làm

1. Sổ công nợ, chi tiết một bên, bảng kiểm khoá tháng: đơn dấu 1 phân loại từng đơn, không bù đơn dấu 0; nhóm «Đối tác nợ theo sổ». Q5 (gộp hồ sơ) đóng.
2. Nút «Công ty trả», số chứng từ của Kế toán đi vào ô ghi chú sẵn có của lệnh (không thêm cột).
3. Ba lệnh sau chốt 409; điều chỉnh nhận hai loại dòng mới; ba trigger mới ở cuối tệp 0242, không dựng lại trigger nào.
4. Khoản hoàn thuộc phần nào: KHÔNG thêm cột. `bil_payment_receipt.collected_for_party_id` có sẵn, khoản hoàn cũ luôn mang Công ty.
5. Chuyển cọc vào đơn có K > 0 bị từ chối ở cả duyệt chuyển và lệnh chuyển.

### Người thi công tự chọn ở L6 (người kiểm soi lại)

1. Trước bước chốt, MỌI số Công ty nợ đối tác ở đơn dấu 1 là nộp trước, kể cả phần không mang dấu nộp (phần do yêu cầu điều chỉnh sinh ra). ADR-0281 cho trả phần đó; ADR-0283 Đ10, Đ11 thì không. Đơn dấu 0 giữ ADR-0281.
2. Đơn dấu 1 đổi sang đối tác khác sau khi đối tác cũ đã nộp: khoản nộp đó vẫn tính cho đối tác cũ («Nộp trước», sau chốt là «Công ty nợ»), cùng cách nhìn của ADR-0281 Đ1.
3. Nút «Công ty trả» chỉ ở đơn dấu 1: màn của đơn dấu 0 giữ nguyên.
4. Bảng kiểm khoá tháng xét «đã chốt», «đã huỷ» tại ngày cuối tháng. «Nộp trước» của đơn dấu 0 vẫn nằm trong «Số dư» như trước.
5. Điều chỉnh hai loại mới không được làm số đã ghi của loại đó thành âm. Chỉ máy chủ canh, xét lại lúc duyệt; hai lần duyệt cùng một mili giây thì chưa có lưới ở cơ sở dữ liệu.
6. Đơn có tiền khách trả tại quầy mà lệnh hoàn không nói phần nào: từ chối, không đoán. Quầy tự trả lại khách: máy tự ghi thuộc quầy đó.
7. (THAY ngày 26/12/2026, xem «Sửa sau lượt kiểm bản ghép».) Khoản hoàn thuộc phần quầy đổi số cần thu, số đã thu hộ, phần chia trên giấy, VÀ làm số đối tác nợ Tour Đảo tăng đúng số hoàn.
8. Số khách đã trả đối tác ghi chen giữa lúc đọc và lúc chuyển cọc thì không khoá được (billing không đọc cột đó).
9. Đơn dấu 1 không gửi được «Đề nghị hoàn, bồi thường» ở mọi lúc (cơ sở dữ liệu cũng chặn), không riêng sau chốt: trước chốt lệnh đó vốn đã bị từ chối.

### Bằng chứng

- Bài viết trước mã nhưng KHÔNG chạy lượt đỏ trước (thiếu tệp thì đỏ cả tệp, không nói lên gì); thay bằng 47 phép phá: 43 đỏ ngay, 4 lọt, đã thêm ca, chạy lại đều đỏ. Hoàn nguyên hết.
- `src/so-luong-a-dau-0.test.ts` xanh, không chụp lại mẫu. Nhóm liên quan và sổ sách: 7.388 bài, 3 đỏ. Hai đã sửa và chạy lại riêng (khai chỗ đọc số dư mới; bài đếm đơn khi gộp). Một có từ gốc `ab70da75a`: dấu vân bài «Kho vé điện tử», lát này không chạm tệp neo; nhánh `claude/so-luong-a` đã sửa ở `99ce5b91b`.
- E2E: 10 trên 11 kịch bản xanh. `tien-khach-tren-don` đỏ vì kịch bản gốc chưa biết trường `daXacNhan` có từ `e4c037d25`; nhánh `claude/so-luong-a` đã sửa kịch bản. Chưa có kịch bản e2e riêng cho L6 (cần bước chốt thật).
- Chrome: `so-cong-no-so-moi-smoke.mjs` 12/12, `so-cong-no-nop-truoc-smoke.mjs` (đơn cũ) 8/8, có axe.
- Chưa chạy: `npm test` trọn bộ, `hai-luong-tien-smoke.mjs`, người chấm giao diện, iPhone thật.

### Chờ ghép L5

- Bài có `chotTay` (`src/so-luong-a-sau-chot.test.ts` cả tệp; `src/so-luong-a-so-cong-no.test.ts` năm bài) và kịch bản Chrome dựng tay bước chốt. Ghép xong: thay thân `chotTay` ở `tests/audit/so-luong-a-chot-tay.mjs` bằng lệnh thật, chạy lại.
- Phiếu sau chốt «950.000 − 1.000.000 + 50.000 = 0» (B 3.3) là việc của L5 (Đ7).
- `bil_receipt_basis_delivered` từ chối MỌI khoản thu khi đơn đã có giờ chốt: lô chốt của L5 không được chèn khoản thu sau câu đặt giờ chốt.
- `bil_refund_within_held` (L5 dựng lại) không phụ thuộc gì ở L6.

### Nợ, chỉ báo

- Chữ tạm thêm 25 mục ở `so-luong-a-chu-tam.ts` (khối «Lát L6»). Khái niệm «Đối tác nợ theo sổ» và hai tên loại dòng chưa vào bảng khái niệm: L8.
- «Sổ của tôi» (`GET /api/ledger/mine`) và trang «Của tôi» của đối tác: số tổng còn bù giữa các đơn như trước, kế hoạch không giao; chưa sửa.
- L7: chưa có bài soát dữ liệu cho ba trigger mới.

## Lượt ghép L5, L7, L8, L6 (25–26/12/2026; người ghép ghi, CHƯA có người kiểm độc lập)

### Phải gỡ ở L9 — ĐÃ GỠ 26/12/2026

- `KHOA_DAT_MOC` ở `web/moc-so-cai-dat.ts` về `false` (hoặc xoá), xoá câu `chuaDungDuoc` ở `src/shared/so-luong-a-chu.ts` và hàng của nó ở bảng chữ. Máy chủ không khoá, không phải đổi. Bước `0c` của `hai-luong-tien-smoke.mjs` sẽ đỏ ở «nút khoá»: trả lại các bước bấm nút (bản cũ ở lần lưu `5f9adae8b`).

### Đã làm

1. Bốn bài đỏ sau khi ghép: ca vi phạm khẳng định cơ sở dữ liệu chặn, rồi gỡ đúng chỉ mục hoặc trigger. Bài «dữ liệu sạch» tách lỗi với câu nhắc; `R-BIL-LA4w` chỉ được nhắc ở ca bớt khách và ca cùng trả.
2. Ô nhờ thu hộ phải thấy thật; nút đặt ngày khoá; danh sách Đơn hàng còn hai dòng; Phiếu công nợ nói khoản chờ một lần.
3. Ghép L8, L6; `bamChot` thay phiếu dựng tay; `da_ghep.L6` bật; nhóm số dương ở sổ vàng `so-luong-a.json` đổi khoá sang `no_theo_so` (số không đổi).
4. Lô chốt của L5 không chèn khoản thu sau câu đặt giờ chốt ở đơn luật mới: lệnh kèm khoản thu bị 409 trước khi ghi, máy không ghi khoản nào. Các bài chốt chạy với trigger `bil_receipt_basis_delivered` đang bật.
5. `R-BIL-LA7`, `LA8`, `LA9`; X14 ở khung quét Thùng rác.
6. Bảng chữ đã áp; tệp chữ đổi tên thành `so-luong-a-chu.ts`.

### Người ghép tự chọn (người kiểm soi lại)

1. Số máy điền ĐỔI sau khi đã thấy (thêm dịch vụ) thì phải thấy lại mới lưu được, kể cả ở đơn mới: thêm một lần bấm ở ca đó, đổi lại không ai lưu số chưa thấy.
2. Câu quá trần giữ tên số ở đầu câu («Số nhờ thu hộ tối đa …») thay cho «Số này»: cùng câu hiện ở dải báo của form đơn, nơi có nhiều ô tiền.
3. Form văn phòng cũng hỏi máy chủ đơn theo cách nào khi chưa chọn «Trả lúc check-in», để câu dưới ô «Khách thanh toán trước» đúng.
4. Bài «đổi đối tác sau khi đã nộp» của L6: bước chốt thật từ chối tới khi đối tác mới nộp đủ, nên bài thêm bước nộp đó. ADR không đổi; đáp án của đối tác cũ (997.500) giữ nguyên.
5. Ba nút và hai khái niệm chuyển `cho-chon` sang `da-chot`, nguồn là lời chủ «từ giờ hãy chọn luôn phương án khuyến nghị mà không cần hỏi».

### Ghép lượt sửa L5 (`f68b56684`) và chỗ gặp nhau với L6

- Bên đặt cũng là nhà cung cấp: trần nút «Công ty trả» và nhóm «Công ty nợ» đọc số dư sổ, gồm cả giá vốn; Phiếu không gồm. Trả từng phần, trả hết, trả một lần cả hai món: Phiếu không nhảy, sổ về 0. Hai bài ở `src/so-luong-a-so-cong-no.test.ts`, ca sổ vàng `SV-LA-38` (chờ xác nhận).
- Hoàn tiền trước bước chốt, thuộc phần quầy hay phần Tour Đảo: số thu hộ chụp trên phiếu chốt, dòng thu hộ, «Đã thu» của Phiếu đều là số ròng sau khoản hoàn. Hai bài ở `src/so-luong-a-hoan-phan-quay.test.ts`, chạy kèm mọi kiểm `LA-*`.

### Bằng chứng của lượt ghép (26/12/2026, sau khi ghép `f68b56684`)

- Nhóm bài liên quan, 708 tệp: 7.713 bài, 2 đỏ ở lượt đó (đơn X14 chưa gửi số vượt đã thấy theo luật mới của L5), đã sửa, chạy lại hai tệp quét Thùng rác thì xanh; 2 bài «để sau» có sẵn. `src/so-luong-a-dau-0.test.ts` xanh, không chụp lại mẫu.
- E2E 8/8 mục xanh: tien-khach-tren-don, so-luong-a-vi-du, khoan-nop, khoan-nop-thay, tra-luc-checkin; lượt trước đó thêm cong-no-dai-ly, dieu-chinh-duyet cũng xanh.
- Chrome 390 và 1280, có axe: `hai-luong-tien-smoke` 32/32, `chot-cach-moi-smoke` 6/6, `so-cong-no-so-moi-smoke` 12/12.
- Phép phá: bảy ở `LA-7`…`LA-9`, ba ở ô nhờ thu hộ, hai ở nhãn «Đơn đã xoá» của đơn đã chốt; một phép ban đầu lọt ở khung quét Thùng rác (chi tiết đối tác không nằm trong lượt quét), đã thêm bài riêng.
- Chưa chạy: `npm test` trọn bộ, `test:e2e` trọn bộ, người chấm giao diện, iPhone thật.

## Sửa sau lượt kiểm bản ghép (26/12/2026; người thi công L6 ghi trên `9a1a22619`, CHƯA kiểm lại)

1. **NẶNG, đã sửa.** Công ty hoàn cho khách tiền thuộc phần quầy, số hoàn lớn hơn tiền phía Tour Đảo đã thu: khoản hoàn mất dấu ở Phiếu và đơn dấu 1 không chốt được mãi (`receipt_uncounted`). Gốc: vế gốc của `tinhConLai` bị chặn ở 0 trước khi cộng tiền quầy. Điều phối quyết theo khuyến nghị: tiền Công ty bỏ ra làm nợ của ĐỐI TÁC tăng đúng số đó; quầy có lỗi thì xử lý riêng bằng điều chỉnh. Hướng dẫn viên vẫn không thu bù. Đơn dấu 1 nay không chặn vế gốc ở 0; đơn dấu 0 giữ công thức cũ từng đồng.
   - Cùng gốc, tìm ra khi sửa: khoản khách trả còn CHỜ Kế toán mà Công ty đã hoàn thì khoản hoàn cũng mất dấu trong lúc chờ, đối tác nộp thiếu mà vé vẫn mở. Nay hết. Hệ quả: trong lúc chờ, dòng «Đã thu» của Phiếu có thể là số âm; Kế toán xác nhận xong thì hết âm.
   - Đơn dấu 0 ở đúng ca này (sửa theo kết quả kiểm 26/12/2026): số nợ CHƯA tăng ngay lúc hoàn (đứng yên 995.000); sau khi đối tác nộp đủ thì Phiếu hiện còn 200.000 và bước chốt đòi nốt. Khoản hoàn hiện muộn, không mất. Giữ nguyên theo luật «đơn dấu 0 không đổi», có bài ghim; chỉ báo.
2. **NHẸ, đã sửa.** Đơn dấu 1 đã chốt: câu 409 của sửa số khách, huỷ, đổi đối tác, ghi khoản thu, huỷ khoản thu, đổi hướng dẫn viên trỏ sang yêu cầu điều chỉnh (`sauChotDuongSua`). Đơn dấu 0 giữ câu cũ.
3. **NHẸ, đã sửa.** Chú thích ở `soCongNoBen`: đơn ở Thùng rác chỉ bị ẩn nút trên màn, lệnh vẫn nhận (luật cũ).
4. **Ca hiếm, không sửa.** Phí đưa đón do đối tác cũ trả qua Sổ công nợ (quyết toán «nộp», dòng không mang dấu nộp theo công nợ), rồi đơn đổi sang đối tác khác: số đó hiện ở «Công ty nợ» của đối tác cũ, không ở «Nộp trước». Lý do: `laPhiaDoiTacSoMoi` nhận ra đối tác cũ bằng dòng nộp mang dấu.

Bằng chứng: bài `src/so-luong-a-hoan-quay-va-no-doi-tac.test.ts` đỏ 6 trên 7 trước khi sửa mã, xanh sau; ca sổ vàng SV-LA-39 (chờ xác nhận); mười phép phá, một lọt (số thu hộ tiền mặt âm), đã thêm ca, nay đỏ; hoàn nguyên.

Lượt chạy sau khi sửa: 8.159 bài của các nhóm được giao, 3 đỏ. Một do lượt sửa này (`dispatch` gọi hàm trả hai số của khách): nay hỏi hàm hẹp `laDonLuatSoMoi`, 451 bài liên quan chạy lại xanh. Hai có từ `9a1a22619` (bộ kiểu, chỗ đọc `order_item`): `claude/so-luong-a` đã sửa ở `9d61bade8`, chưa ghép vào đây. E2E `so-luong-a-vi-du`, `tien-khach-tren-don` (và bộ tự thêm) 5/5; Chrome `so-cong-no-so-moi` 12/12, `hai-luong-tien` 32/32. E2E và Chrome chạy TRƯỚC khi đổi sang hàm hẹp. Chưa chạy trọn `npm test`.

## Lượt sửa giao diện cuối (26/12/2026, sau người chấm trên `9a1a22619`; người sửa ghi, CHƯA có người kiểm độc lập)

- **Ruling: còn khoản nộp của đối tác chờ Kế toán thì chưa chốt** (điều phối quyết; đơn dấu 1, màn và máy chủ). ADR-0283 Đ6 viết «không còn khoản chờ Kế toán xác nhận»; đơn dấu 0 xưa nay chỉ xét khoản thu, không xét khoản nộp, nên đây là siết ở đơn dấu 1. Không kẹt: xác nhận hay từ chối đều gỡ được, kể cả khoản nộp của đối tác cũ sau khi đổi đối tác (từ chối). Người ghi khoản nộp không tự quyết được, cần Kế toán khác hoặc Quản trị hệ thống, như trước. Không bài nào của L5 ghim hành vi cũ. Khoản nộp ghi đúng khe giữa lúc đọc và lúc chốt vẫn lọt; khi đó Kế toán xác nhận hoặc từ chối sau chốt vẫn được.
- Số «Tour Đảo nợ lại đối tác» giữ nguyên để khớp Phiếu và sổ, kèm câu nói đã gồm khoản hoàn khách và số còn lại sau khi hoàn. Còn tiền chờ Kế toán, hoặc đơn đã chốt, thì không nói câu này.
- Đơn cũ: trang đơn, Phiếu, Sổ công nợ của đối tác chỉ có đơn cũ giữ đúng bố cục và chữ bản 3.119. Riêng vùng chạm của liên kết «Khoá sổ tháng ›» nới ra ngoài chữ, không đổi bố cục.
- Dòng phụ «Ở» trống ở bài «Lập đơn mới», «Lập đơn cho khách»: có từ bản 3.119, không do L8, chưa sửa.
- Bằng chứng: nhóm bài liên quan 722 tệp, 7.940 bài, 0 đỏ, 2 «để sau» có sẵn; bốn phép phá đều đỏ; E2E so-luong-a-vi-du, tien-khach-tren-don, khoan-nop xanh; Chrome 390 và 1280: chot-cach-moi 10 bước, so-cong-no-so-moi 12, hai-luong-tien 32, tra-ngay 10. So chữ 118 màn khi chưa đặt ngày với bản 3.119 (`b26502470`): chỉ thêm khối đặt ngày. Chưa chạy: `npm test`, `test:e2e` trọn bộ, người chấm giao diện, iPhone thật.
