# Bảng việc: một loại khách là đối tác (phần một, bốn bản phát hành)

- **Ngày lập:** 2026-12-07. **Bản thiết kế:** `docs/superpowers/specs/2026-12-07-mot-loai-khach-doi-tac-design.md` (chủ duyệt 7/12/2026: «1-a, 2-a, duyệt, lập kế hoạch đi»).
- **Trạng thái (sửa đêm 8/12):** xong 13 / 34 việc. Bản 1 đã vào bản chính và đã lên bản chạy thật trong bản 3.79 ngày 8/12/2026 (không có lần triển khai riêng 3.78). Bản 2 thi công xong đêm 8/12 trên nhánh `claude/sharp-bun-b6902c` (đỉnh mã `32f756ee3`; ADR-0246 chủ duyệt tối 8/12; bộ kiểm đủ bộ và e2e đủ bộ xanh; kiểm độc lập đạt): **chờ chủ chạy `npm run day-len` rồi `npm run trien-khai`** (có migration 0204). Bản 3 chỉ bắt đầu sau khi bản 1 và bản 2 của phần hai đã vào bản chính (mục 4).
- **Hai nửa:** mục 1 đến 3 là trang cho chủ dự án (lời thường). Mục 4 trở đi cho người thi công.
- Bảng này là nơi duy nhất ghi «còn bao nhiêu việc». Thêm việc vào bảng phải hỏi chủ; phát hiện không chặn phát hành thì ghi vào mục Nợ của sổ điều phối.

---

## 1. Bốn bản phát hành, theo thứ tự

| Bản | Bạn nhận được gì | Bạn cần làm gì |
|---|---|---|
| 1 | Đối tác thấy thành tiền, hoa hồng, phí đưa đón và số trả Công ty ngay trên màn đặt đơn, trước khi gửi. Người quản lý của một tổ chức cũng thấy, với đơn chính họ lập thay tổ chức | Duyệt một văn bản quyết định. Xem ảnh thật rồi chạy lệnh nhập và lệnh triển khai |
| 2 | Đối tác chưa có tài khoản vẫn chuyển khoản được: nhân viên Bán hàng gửi cho họ ảnh mã QR của phiếu công nợ, rồi ghi thay là đối tác đã chuyển tiền; Kế toán xác nhận một lần | Duyệt một văn bản quyết định, kèm một câu cho phép và việc nới trần cỡ gói. Xem ảnh, chạy hai lệnh |
| 3 | Mọi đơn mới có một đối tác đứng tên. Màn Tạo đơn của văn phòng chỉ còn một ô «Đối tác», chọn xong thì tên và số tự hiện. Người mua lần đầu được thêm thành đối tác loại «Khách lẻ» ngay lúc lập đơn. Hồ sơ nhận số nước ngoài | Duyệt một văn bản quyết định kèm một câu cho phép. Duyệt ảnh màn Tạo đơn mới. Sau khi triển khai: Kế toán gán cấp và đặt mức cho loại «Khách lẻ», rồi mới tắt bảo trì |
| 4 | Phí đưa đón không còn trên biên nhận, ảnh xác nhận và tổng tiền của khách; phí nằm trong số đối tác trả Công ty và có dòng riêng trên sổ | Xác nhận bảy ví dụ bằng số (sổ vàng). Duyệt một văn bản quyết định kèm hai câu cho phép. Xem ảnh, chạy hai lệnh |

Mỗi bản làm xong, phát hành xong mới sang bản sau. Mỗi lượt duyệt chỉ có một quyết định chạm quyền, dữ liệu hay tiền.

## 2. Bốn điều tôi thấy thêm khi lập kế hoạch

1. **Bản 1, phạm vi của người quản lý.** Hôm nay người quản lý của tổ chức chưa thấy phần hoa hồng của đơn nào đứng tên tổ chức, kể cả đơn chính họ lập. Quyết định ngày 16/11 của bạn về người quản lý không nhắc tới phần hoa hồng; chỗ chưa mở này là lựa chọn của AI trong kế hoạch thi công ngày 16/11, văn bản bạn duyệt không ghi điều đó. Kế hoạch mở cho đơn chính họ lập thay tổ chức, còn đơn do thành viên lập thì giữ như hôm nay. Muốn mở cả đơn do thành viên lập thì bạn nói lúc duyệt văn bản quyết định 0243. (Sửa tối 7/12: bản đầu ghi nhầm rằng đây là «quyết định ngày 17/11 của bạn».) **Đã quyết sáng 8/12:** bạn duyệt văn bản 0243 bằng lời «duyệt và thi công», không chọn mở thêm, nên đơn do thành viên lập giữ như hôm nay.
2. **Bản 2, ai được ghi thay.** Kế hoạch đề nghị: Bán hàng với đơn mình lập hoặc được giao, Kế toán và Quản trị hệ thống với mọi đơn. Hướng dẫn viên, Thực tập và Quản trị không ghi thay. Ảnh gửi đối tác là ảnh mã QR đang có của phiếu (có số tiền và nội dung chuyển khoản); ảnh cả tờ phiếu chưa làm.
3. **Bản 3 là bản nặng nhất**, vì bộ kiểm tự động hiện có khoảng 66 kịch bản và 50 bài đang lập đơn «khách lẻ» rồi xác nhận; tất cả phải chuyển sang đơn có đối tác. Từ bản 3, mã QR giá bán lẻ, chuyển khoản thẳng cho Công ty và giảm giá tự do chỉ còn ở đơn cũ, đúng như năm điều ở mục 4 của bản thiết kế. Loại «Khách lẻ» sẽ không tắt và không xoá được, vì tắt nó thì mọi đơn của người mua mới bị giữ.
4. **Bản 4 là cửa một chiều với các đơn xác nhận sau ngày phát hành.** Nếu phải quay về bản cũ, các đơn đó vẫn giữ tổng không gồm phí. Thêm một hệ quả: đơn chưa bấm được «Hoàn thành» khi đối tác còn nợ phí của đơn đó.

## 3. Điều chưa biết

- Chưa đo thời gian từng bản. Bản 1 và 2 nhỏ; bản 3 và 4 lớn. Số đo ghi vào sổ điều phối sau bản 1 và dùng để ước lượng các bản sau.
- Chưa biết bản chạy thật đã đặt ngày bắt đầu thu phí đưa đón chưa, và «cấp 6» đang mang mức nào. Việc này không chặn bản 1, 2; phải rõ trước bản 3.
- Phần đăng ký (ý 1, 2) và phần Region (ý 4) chưa có bản thiết kế.

---

## 4. Ràng buộc chung (mọi task của cả bốn kế hoạch đều phải thoả)

- **Thứ tự và nhánh:** bản 1 → 2 → 3 → 4. Mỗi bản thi công trong một worktree riêng cắt từ bản chính SAU khi bản trước đã vào bản chính. Phiên lập kế hoạch này không thi công (mỗi phiên một vai).
- **Thứ tự chung với phần hai và phần ba (ghi 8/12/2026, theo đề nghị của phiên lập kế hoạch; phiên đó cho biết đã nêu với chủ dự án ngày 8/12 và chủ không đổi):** phần một bản 2 → phần hai bản 1 → phần hai bản 2 → phần một bản 3 → phần một bản 4 → phần hai bản 3 → phần ba bản 1 → phần ba bản 2. Tức là **sau bản 2, bản 3 của phần một chỉ bắt đầu khi bản 1 và bản 2 của phần hai («đăng ký dùng ngay») đã vào bản chính**. Lý do: phần hai bản 1 và phần một bản 4 cùng chạm `billing`; phần ba (trục «Điểm đến») chạm đúng form đặt đơn mà bản 3 sửa. Bảng việc phần hai: `docs/superpowers/plans/2026-12-08-dang-ky-dung-ngay-danh-sach-viec.md`; phần ba: `docs/superpowers/plans/2026-12-08-diem-den-danh-sach-viec.md` (hai tệp này lúc ghi còn ở nhánh `claude/simplify-registration-flow-0a004a`, chưa vào bản chính). Phiên thi công bản 3 kiểm lại hai bảng việc đó trước khi cắt worktree.
- **Cổng:** Task 0 của mỗi bản là văn bản quyết định (ADR) do chủ duyệt; chưa duyệt thì không viết mã của bản đó. Bản 2, 3, 4 cần thêm câu cho phép «xây trên lỗ đang hở» ghi vào `docs/quyen-hoan.json`. Bản 4 cần chủ xác nhận sổ vàng trước Task 1.
- **Trước khi bắt đầu mỗi bản, kiểm phiên song song:** `git worktree list`; `git for-each-ref --sort=-committerdate refs/heads | head -15`; liệt kê phiên đang mở không lọc theo nhóm; `ls migrations | tail -3` và `ls docs/adr | tail -3` trên bản chính lẫn mọi nhánh chưa nhập. Thấy phiên khác chạm cùng tệp thì dừng, báo chủ.
- **Số migration và số ADR đặt lúc làm** (ngày 7/12: migration kế tiếp 0202, ADR kế tiếp 0243). Không sửa migration đã có trên bản chính.
- **Kiểm kê lại:** bốn kế hoạch dựa trên mã ở lần lưu `2a6a029c5`. Trước Task 1 của mỗi bản, mở lại đúng các hàm nêu ở mục «Giao diện mã» của kế hoạch; chữ ký khác thì sửa kế hoạch trước, ghi vào sổ điều phối.
- **Bài kiểm:** mỗi task đỏ trước, xanh sau. Giữa chừng chỉ chạy `node --test <tệp liên quan>` và `npm run typecheck`. `npm test` và `npm run test:e2e` chạy mỗi bộ MỘT lần ở task áp chót của bản (riêng bản 3 hai lần, như kế hoạch ghi), với `TMPDIR=$(mktemp -d)`; không chạy khi phiên khác đang chạy bộ kiểm. Bài «không lộ số» và bài «hành khách» đỏ vì mã ngẫu nhiên thì chạy riêng lại một lần. Không nối lệnh lưu sau ống `| grep`.
- **Giao việc:** trợ lý thi công dùng mô hình tầm trung trở lên; đề giao ghi sẵn tệp và tên hàm, dặn đọc cả khối. Mỗi bản MỘT vòng người kiểm độc lập ở task cuối, chạy song song với người đánh giá giao diện; người kiểm chỉ làm đúng các phép sửa cố ý mà kế hoạch liệt kê. Lỗi Thấp không mở vòng sửa riêng.
- **Luật mã:** chữ giao diện, câu báo, tài liệu, thông điệp lưu đều tiếng Việt có dấu; gọi hệ thống là «Nền tảng»; chữ nút và nhãn tra `docs/BANG-THAM-CHIEU.md`, chưa có thì dùng đúng mục 7 của bản thiết kế, không tự đặt. Tiền là số nguyên đồng, chỉ máy chủ tính. Module chỉ import nhau qua `index.ts`; chỉ module chủ ghi bảng của mình; câu SQL mới của `orders` đặt ở `chang-hanh-khach-repo.ts`; module nghiêm dùng `defineSql`. Giao diện dựng bằng `h()`, không `innerHTML`, giá trị CSS qua token, ô gõ 16px, dùng thành phần của khung gốc. Nhật ký không ghi số điện thoại, email, mã số thuế.
- **Hàng rào mới** (bài quét, trigger, tham số bắt buộc) phải được quan sát chặn thật một lần rồi mới ghi vào `docs/SO-HANG-RAO.md` kèm ngày.
- **Tài liệu sửa cùng lần lưu:** `docs/SYSTEM-DESIGN.md`, `docs/CHANGE-GUIDE.md`, `docs/data-dictionary.json` (rồi `npm run dict`), `docs/kernel-18.md` khi tờ khai sai, mục nhật ký thay đổi, runbook ở `docs/HANDOFF-N1.md`. Không ghi số dòng mã vào tài liệu sống.
- **Cấm AI tự chạy:** `git push`, nhập vào bản chính, `wrangler deploy`, áp migration lên bản chạy thật, mọi lệnh ghi hay `d1 execute` trên cơ sở dữ liệu thật. Cuối mỗi bản đưa chủ MỘT khối lệnh `npm run day-len`, nói rõ có cần triển khai không.
- **Sổ điều phối:** `docs/superpowers/plans/2026-12-07-mot-loai-khach-thi-cong-nhat-ky.md`, lập khi bắt đầu bản 1; ghi phán quyết, nợ, số đo thời gian, bảng phân loại bài kiểm của bản 3.

## 5. Tên dùng chung giữa các bản (đặt ở bản nào, bản nào dùng lại)

| Tên | Đặt ở | Dùng lại ở |
|---|---|---|
| `cheDoThuongMai(…, quanLyCuaBen)`, `quanLyCuaCacBen` | Bản 1, Task 1 | Bản 1 Task 2 |
| `POST /api/orders/tinh-thu`, `TinhThuHoaHongResponse { doiTac, phiDon, phiChuaTinhDuoc, traCongTy }`, `chupThuTheoThan`, `kiemDichVuCuaThan` | Bản 1, Task 2 | Bản 4 (màn đặt đơn không đổi: số trả Công ty vốn đã gồm phí) |
| `NHAN_TRA_CONG_TY` = «Bạn trả Công ty», `CAU_CHUA_TINH_DUOC` | Bản 1, Task 3 | Bản 4, Task 6 |
| Ô quyền `dai-ly.nop.ghi-thay`, `lamThayBenDat`, `benDatCoTaiKhoanDoiTac`, trigger `bil_agent_remittance_payer_is_booker` | Bản 2, Task 1 | Bản 2 Task 2–4 |
| `POST /api/orders/:id/khoan-nop-thay`, `PhieuNopDto.ghiThay`, `KhoanNopDto.khachDaTraKem`, `lanThuKemKhoanNop` | Bản 2, Task 2–3 | Bản 4 Task 5 (ca 3 nộp theo đường ghi thay) |
| `LOAI_NGUOI_MUA_MOI` = `LD_MUA_MOI`, `benDatLaDoiTacSql`, `donDoiTacSql`, cột `orders.booker_partner_snapshot` | Bản 3, Task 1 | Bản 3 Task 2–8; Bản 4 đọc `laDonDaiLy` theo dấu |
| `xetBenDat`, `ganLoaiMuaMoiStatement`, `resolveBooker` (ba kiểu kết quả), `chuanHoaSoHoSo` | Bản 3, Task 3–4 | Bản 3 Task 6–7 |
| `orderInput` mặc định mới, `gieoCapNguoiMuaMoi`, `donKhachLeCu` | Bản 3, Task 5 | Bản 4 Task 8 (đơn luật cũ trong e2e) |
| Cột `orders.transfer_fee_on_booker`, `phiThuocBenDat`, `phiTrongPhaiThu`, loại dòng `PHI_DUA_DON` | Bản 4, Task 2 | Bản 4 Task 3–7 |
| `cauPhiDonTrenSo`, `phiTrenSo`, `LOAI_DONG_NGOAI_GIU_HO`, `tinhConLai(…, phiDaNop)` | Bản 4, Task 4–5 | Bản 4 Task 6–8 |

## 6. Bảng việc

Trạng thái: «chưa» · «đang» · «xong» (kèm mã lần lưu) · «chờ chủ».

### Bản 1 — `2026-12-07-mot-loai-khach-ban-1-tinh-thu-hoa-hong.md`

| Task | Việc | Xong khi | Trạng thái |
|---|---|---|---|
| 1.0 | ADR của bản 1 | Chủ duyệt | xong (chủ duyệt 8/12: «duyệt và thi công»; ADR-0243 accepted, văn bản ở lần lưu `4be960054`) |
| 1.1 | Luật «ai thấy» trong `cheDoThuongMai` | Người quản lý mở đơn mình lập thay tổ chức ra 200; thành viên và đơn do thành viên lập ra 404 | xong (`611cd6f83`; soát theo task đạt) |
| 1.2 | Route tính thử chỉ đọc | 2 người lớn × 500.000, mức 10 % ⇒ 1.000.000, 100.000, 900.000; thêm phí ⇒ 50.000, 950.000; đếm dòng các bảng không đổi | xong (`386cb841b`; soát theo task đạt) |
| 1.3 | Khối «Hoa hồng của bạn (dự kiến)» trên màn đặt đơn | Bài hiển thị xanh; gói không vượt trần | xong (`bc4a7c6ff`, vòng sửa 1 `60ac06305`; soát lại đạt) |
| 1.4 | e2e, kịch bản Chrome, tài liệu, nhật ký thay đổi | `npm test`, e2e xanh một lần | xong (`d1cb41235`, vòng sửa `48e75d161`; `npm test` đủ xanh trên `f1a2c6aff`, e2e đủ 105/105 trên `d1cb41235`) |
| 1.5 | Kiểm độc lập, đánh giá giao diện, lệnh cho chủ | Không còn lỗi Cao, Trung; chủ đã có ảnh và lệnh | xong 8/12 (người kiểm độc lập: sẵn sàng; mục Nặng giao diện đã sửa ở `5c16650d9`; bản 1 là 3.78 sau khi gộp bản chính ở `f1a2c6aff`; ảnh và lệnh đã gửi chủ) |

### Bản 2 — `2026-12-07-mot-loai-khach-ban-2-van-phong-lam-thay.md`

| Task | Việc | Xong khi | Trạng thái |
|---|---|---|---|
| 2.0 | ADR của bản 2, câu cho phép HC-5.19, nới trần gói | Chủ duyệt | xong 8/12: chủ gõ ở phiên lập kế hoạch 21:38 «ok duyệt, thi công» và 21:45 nguyên câu duyệt mẫu (phiên thi công tự kiểm bản ghi gốc); ADR-0246 accepted, khoá `xay_tren_cho_phep_adr_0246` đã ghi |
| 2.1 | Ô quyền, luật «ai làm thay», trigger người nộp là bên đặt | Bài luật thuần và bài migration xanh; trigger đã quan sát chặn thật | xong `c92daacf7` (migration 0204; chờ kiểm độc lập ở 2.6) |
| 2.2 | Xem phiếu và ghi thay | Bán hàng lập đơn ghi thay 900.000 ra 201, người nộp là bên đặt; Bán hàng khác 403 | xong `847f37772` (bài dùng đơn mẫu của khung thử, giá đại lý 800.000; chờ kiểm độc lập ở 2.6) |
| 2.3 | Kế toán xác nhận một lần cho cả hai | Một lô: lời khai thành dòng giữ hộ 1.000.000, quyết toán 900.000, công nợ còn lại 0 | xong `82db898e8` (chờ kiểm độc lập ở 2.6) |
| 2.4 | Giao diện trang đơn, phiếu, màn Kế toán | Nút «Ghi đối tác đã chuyển tiền», dòng «Khách đã trả đối tác» hiện đúng | xong `05b68fc3f` (trần gói không phải nới; chờ ảnh thật và kiểm độc lập ở 2.6) |
| 2.5 | e2e, kịch bản Chrome, tài liệu, nhật ký thay đổi | `npm test`, e2e xanh một lần | xong `b6975e29f`; `npm test` đủ bộ xanh 11.639 bài và e2e đủ bộ xanh (hai kịch bản ngoài phạm vi đỏ do tải máy và mạng, chạy lại riêng xanh) trên `32f756ee3` |
| 2.6 | Kiểm độc lập, đánh giá giao diện, lệnh cho chủ | Như 1.5 | xong: kiểm độc lập hai lượt ĐẠT (Cao 0, Trung 0), bốn phép sửa cố ý đều đỏ; đánh giá giao diện 3 Trung (một đã sửa ở `32f756ee3`, một chờ chủ chọn chữ, một có sẵn từ ADR-0182); ảnh thật và lệnh nhập đã đưa chủ 8/12 |

### Bản 3 — `2026-12-07-mot-loai-khach-ban-3-moi-don-co-doi-tac.md`

| Task | Việc | Xong khi | Trạng thái |
|---|---|---|---|
| 3.0 | ADR của bản 3, câu cho phép HC-5.19 | Chủ duyệt | xong 9/12 (chủ «Duyệt ADR-0250»; ADR-0250 accepted, khoá `xay_tren_cho_phep_adr_0250`; nhánh `claude/mot-loai-khach-ban-3-9ab134`) |
| 3.1 | Migration: dấu chụp, loại người mua mới; một định nghĩa «là đối tác» | Đơn cũ có dấu đúng; gắn loại mới sau đó không làm đổi dấu | chưa |
| 3.2 | Bốn nơi đọc chuyển sang dấu chụp | Đơn «khách lẻ» cũ của hồ sơ nay là đối tác vẫn biên nhận nội bộ, không phiếu công nợ | chưa |
| 3.3 | «Bảo đảm là đối tác» trong lô lưu đơn, tra trùng theo số | «Chị Lan, 0905 000 111» ra một hồ sơ loại mới; gõ lại số thì dùng lại | chưa |
| 3.4 | Hồ sơ nhận số nước ngoài | «John, +61 412 345 678» lưu được, gõ lại thì dùng lại | chưa |
| 3.5 | Chuyển bộ thử sang «mọi đơn có đối tác» | Bảng phân loại ba nhóm đã ghi; nhóm sửa kỳ vọng không quá 25 tệp | chưa |
| 3.6 | Luật «phải có đối tác» ở lưu, ba cửa xác nhận, «Đổi khách» | Nháp không bên đặt: ba cửa 409; chạy thẳng câu xác nhận không đổi dòng nào | chưa |
| 3.7 | Giao diện một ô «Đối tác» | Bốn điều «Xong khi» của lát B | chưa |
| 3.8 | Canh mức; loại «Khách lẻ» không tắt, không xoá | Ba luật kiểm dữ liệu mới xanh; tắt loại ra 409 | chưa |
| 3.9 | e2e, kịch bản Chrome, tài liệu, nhật ký thay đổi | `npm test`, e2e xanh | chưa |
| 3.10 | Kiểm độc lập, đánh giá giao diện, ảnh chủ duyệt, lệnh cho chủ | Chủ duyệt ảnh; không còn lỗi Cao, Trung | chưa |

### Bản 4 — `2026-12-07-mot-loai-khach-ban-4-phi-dua-don.md`

| Task | Việc | Xong khi | Trạng thái |
|---|---|---|---|
| 4.0 | ADR của bản 4, trang ghép, hai câu cho phép | Chủ duyệt, đã xác nhận bảy ca sổ vàng | chưa |
| 4.1 | Sổ vàng: bảy ca luật mới | Ca cũ xanh, ca mới đỏ đúng chỗ | chưa |
| 4.2 | Migration: dấu phí theo đơn, trigger khớp tạm tính, loại dòng sổ | Nháp có phí: tổng 1.050.000 thành 1.000.000 sau migration | chưa |
| 4.3 | Tiền của đơn không gồm phí với đơn luật mới | Đơn 1.000.000 + phí 50.000: tổng 1.000.000 qua cả ba cửa xác nhận | chưa |
| 4.4 | Dòng phí trên sổ ở bốn lệnh làm phí đổi | Sửa 2 → 3 → 1 khách rồi huỷ: tổng ròng dòng phí 75.000, 25.000, 0 | chưa |
| 4.5 | Công thức Công nợ đại lý | Bốn ca SV-PD-40…43 ra đúng từng số | chưa |
| 4.6 | Giấy gửi khách và các màn | Biên nhận tổng 1.000.000, không dòng phí; khối hoa hồng có 50.000 và 950.000 | chưa |
| 4.7 | Kiểm dữ liệu | Năm thay đổi luật kiểm xanh | chưa |
| 4.8 | e2e, kịch bản Chrome, tài liệu, nhật ký thay đổi | `npm test`, e2e xanh một lần | chưa |
| 4.9 | Kiểm độc lập, đánh giá giao diện, lệnh cho chủ | Như 1.5; chủ đã chạy kiểm dữ liệu chỉ đọc sau triển khai | chưa |

## 7. Phiên khác đang mở (kiểm ngày 7/12/2026, 20 giờ)

Không phiên nào làm trùng việc này. Phiên «Thêm, sửa, xoá dịch vụ từ bảng điều khiển» (nhánh `claude/them-sua-xoa-dich-vu`, đã dùng migration 0201 và ADR-0242) không chạm tệp nào của bốn kế hoạch. Bản chính đi trước nhánh này 21 lần lưu, không đổi tệp nào trong các tệp nêu ở bốn kế hoạch.
