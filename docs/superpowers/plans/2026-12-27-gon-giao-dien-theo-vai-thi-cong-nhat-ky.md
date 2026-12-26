# Sổ thi công: dọn bề mặt giao diện theo vai (26–27/12/2026)

Nhánh `claude/gon-giao-dien-theo-vai`, worktree `.claude/worktrees/gon-giao-dien-theo-vai`, gốc `origin/main` = bản 3.127.
Người thi công thứ nhất dừng giữa chừng vì hết ngữ cảnh; người thứ hai nối tiếp từ 27/12/2026. **Chưa ai kiểm độc lập.**

## Lời chủ dự án 26/12/2026 (nguyên văn)
- «rà lại giao diện (bề mặt) của trang chi tiết Đơn, xem trường nào không cần thiết thì loại bỏ, bố cục đã hợp lý chưa, nhìn đã ổn chưa, qua đó rà soát lại màn hình của tất cả các vai để tránh việc hiển thị dư thừa thông tin theo vai đó»
- «duyệt đề xuất, đồng thời đổi nút Phiếu Công Nợ thành Nút "Quét QR thanh toán" , form QR thanh toán cũng chỉ hiển thị thông tin cần thiết và tối thiểu, đang bị dư. Trong giao diện Đơn hàng chi tiết của đối tác, cũng hiển thị gọn hơn, chỉ hiện thông tin cần thiết nhất»
- «Tóm lại , ở giao diện của vai đối tác, không hiện phần hoa hồng, chỉ hiện phần liên quan trực tiếp giữa đối tác và công ty Tour Đảo, đối với phần hiển thị giữa đối tác và khách lẻ thì hiển thị trên hoá đơn gửi khách lẻ»

## Lời chủ dự án 27/12/2026 (điều phối chuyển, nguyên văn)
- «(1) Đổi "Xem ảnh gửi khách" thành "Biên lai khách lẻ" , có luôn nút Đóng biên lai sau khi mở»
- Chủ nói màn của Kế toán không cần «Quét QR thanh toán» (điều phối thuật lại). Đợt này: Kế toán thuần GIỮ nút tên «Phiếu công nợ» như 3.127 vì xác nhận / từ chối khoản nộp nằm trong phiếu; bỏ hẳn nút đi cùng đợt bố cục sau.

## Phạm vi
- F1: «Xem ảnh gửi khách» → «Biên lai khách lẻ» (mọi vai, mọi màn, câu nhắc, Hướng dẫn, Trợ lý, bảng tham chiếu); hộp có nút «Đóng» ở chân cho mọi vai. «Tạo biên nhận cho khách»: cùng việc thì chung tên, khác việc thì giữ và báo. Không đổi chữ «biên lai» của ảnh chuyển khoản; liệt kê chỗ hai nghĩa đứng gần. Chữ trên ảnh gửi khách giữ nguyên.
- A (trang đơn) — đã commit `f17d02415`. Chỉ soát lại.
- B (màn khác) — đã commit `700dfd88b`. Chỉ soát lại.
- C1 HDV ẩn «Phần đối tác», số đối tác nợ; C2 máy chủ thôi gửi giá bán + số đối tác nợ cho HDV ở đơn cách ghi sổ mới; C4 đối tác ẩn «Đang giữ đơn… Ai xử lý» khi không phải họ, «Đang nợ» của Trả sau; C5 Trang chủ Bán hàng chỉ tính đơn mình; C6 tài xế không thấy câu giá thuê xe; C7 khối «Phần mềm kế toán: Chưa nhập»; C8 nút viền ở đơn nháp.
- D1 nút «Quét QR thanh toán» / «Xem phiếu công nợ», «QR khách trả»; D2 form QR gọn.
- E1 đối tác không thấy hoa hồng ngoài trang chi tiết đơn (máy chủ: chỉ LIỆT KÊ); E5 thẻ đơn của đối tác hiện số còn phải trả.
- KHÔNG làm: đổi bố cục khối trang đơn; bỏ giá bán/tiền khách khỏi trang đơn của Đối tác; chuyển chỗ sửa «khách đã trả»; trang Tôi của Quản trị; Lối tắt; Cấp độ đại lý; quyền, công thức tiền, migration.

## Trạng thái (cập nhật sau mỗi nhóm)
| Mục | Trạng thái | Commit | Ghi chú |
|---|---|---|---|
| A | đã commit; người thứ hai chỉ chạy bài kiểm, CHƯA đọc soát từng dòng | f17d02415 | |
| B | như trên | 700dfd88b | |
| C1, C2, C4–C8 | xong mã + bài kiểm | f872f06fc (WIP), 7eb662921 | C2 có bài quét `src/hdv-khong-nhan-gia.test.ts` |
| D1, D2 | xong; Kế toán thuần giữ «Phiếu công nợ» | 7eb662921 | |
| E1 | xong ở màn; máy chủ chỉ liệt kê (dưới) | 7eb662921 | |
| E5 | xong MỘT PHẦN: chỉ thẻ có nút phiếu (cờ `xemPhieu`) bỏ «Tổng»; nháp, đơn chờ, đơn huỷ của Đối tác còn «Tổng» | 7eb662921 | gói trang Đơn hàng đúng trần 129.921 byte; làm đủ cần chủ nới ~35 byte |
| F1, F2 | xong | 7eb662921 | tên hộp «Ảnh gửi khách» chưa đổi (hỏi chủ) |
| ADR-0295 + mục lục | xong, trạng thái proposed | 70fb8f71a | |
| Nhật ký thay đổi 3.129, SYSTEM-DESIGN (z3), KICH-BAN-CHROME, runbook | xong | 7eb662921, sau đó | số bản 3.129 vì 3.128 đã có trên main (ADR-0294) |
| Cherry-pick 76f2ba9eb | xong, một xung đột ở tiêu đề runbook 3.126, giải tay | dfed3609c | |
| typecheck | 0 lỗi | | |
| npm test | bộ chính xanh ở lần chạy cuối (13498 xanh, 0 đỏ). Bài đo giờ của hook (`claude-guard-thoi-gian`) ĐỎ ở lần cuối vì máy bận (tải 11–21; «lần nhanh nhất 3198 ms CPU»); hai lần chạy trọn trước đó (trước các commit tài liệu) bài này xanh; hook và bài không đổi ở nhánh này | | đã chạy lại riêng bài này lúc máy rảnh (tải 2,9): thoát 0. Chưa có MỘT lần `npm test` trọn nào xanh cả hai bước ở đúng đầu nhánh cuối |
| e2e trọn bộ | 120/120 xanh, thoát 0 (2843 giây), ở commit 7eb662921 + sửa hai kịch bản câu của Đối tác | | sau đó chỉ đổi `web/thung-rac.ts` (một dòng) và tài liệu, CHƯA chạy lại e2e |
| Kịch bản Chrome `gon-giao-dien-smoke.mjs` | TẤT CẢ ĐẠT, 73 ô (390 + 1280), thoát 0 | 470cfbf64 | ảnh: `docs/evidence/2026-12-26-gon-giao-dien/anh/sau` (trước: `anh/truoc`, của người thứ nhất, chụp trên bản nền) |
| Tám kịch bản Chrome phiếu công nợ, khoản nộp, biên lai | đều thoát 0 (trợ lý phụ chạy, sửa kịch bản) | commit «Tám kịch bản Chrome…» | bốn kịch bản lỗi thời từ ADR-0289 chưa sửa (`docs/KICH-BAN-CHROME.md`) |
| Sổ hàng rào (bài quét C2) | xong, quan sát đỏ 27/12/2026 | 470cfbf64 | |
| Đo khung toàn bộ (`do-khung-ci.mjs --song-song 8`, không chia mảnh) | lần 1: thoát 1, 79 ô đỏ ở «Dữ liệu đã xoá» (lỗi THẬT của nhóm B, đã sửa ở da54a3659). Lần 2: thoát 1, 5 ô ở `/help` «không đo được: CDP không trả lời sau 45 s» (máy chậm, không phải lệch khung); mọi màn khác 0 ô không đạt, «Dữ liệu đã xoá» đạt | da54a3659 | đo lại `/help` lúc máy rảnh |

## Lượt sửa theo kết quả kiểm độc lập (KHÔNG ĐẠT), 27/12/2026 — người thi công thứ ba
Nền: đầu nhánh `557b1c9ef`. Mỗi mục: bài kiểm đỏ trước, xanh sau (mục 7, 9, 10 là chữ và tài liệu).

| Mục | Trạng thái | Commit | Ghi chú |
|---|---|---|---|
| 11. Gộp `origin/main` (`7be34d60a`) | xong | b6c84af6a | một commit tài liệu, không xung đột |
| 1. CRITICAL: đơn Trả sau cách mới, hướng dẫn viên nhận `traSau.no` | xong | 97b74063b | máy chủ thôi gửi khối `traSau` khi `chiCanThu`; màn không dựng dòng «Hạn trả … · còn nợ …» cho người chỉ xem đơn được giao ở mọi đơn. Bài quét ba ca (check-in, Trả sau, có phí đưa đón) + 8 lệnh ghi; đỏ ở ca Trả sau trước khi sửa |
| 2. Danh sách Đơn hàng: hướng dẫn viên thấy «Đối tác nợ Tour Đảo» | xong | f4e12b527 | màn xin `banLe` cho người chỉ xem đơn được giao ⇒ không nhận `noDoiTac`; máy chủ ở đơn cách mới đã không gửi từ trước; đơn cách cũ không xin `banLe` giữ như 3.128 |
| 8. E5 đủ: Đối tác không «Tổng» ở mọi đơn | xong, KHÔNG nới trần | f4e12b527 | cờ `anTong` theo người xem; bù byte bằng gộp hai nhãn «Đơn tôi lập», «Người lập đã chọn» (đang nằm hai lần trong gói) thành hằng ở `src/shared/loc-don.ts`. Gói đo 129.887 byte, trần 129.921 giữ nguyên |
| 3. Đối tác còn thấy «hoa hồng» ở cảnh báo giảm giá trang đơn | xong | e66d2e555 | dùng lại `cauTranDoiTac`; trần = giảm giá hiệu lực − phần vượt |
| 4. Thực tập: bỏ ô «Giảm giá» khoá | xong | e66d2e555 | `oGiamGiaChiGiaDanhMuc().an`; đơn cũ có giảm giá > 0 thì ô còn; máy chủ không đổi |
| 5. «Còn thiếu»: đơn mình lập HOẶC đang phụ trách | xong | 14257f520 | «phụ trách» = Bán hàng phụ trách (ADR-0142) hoặc người phụ trách (ADR-0030) — người thi công chọn gộp cả hai, cả hai đều là đơn của chính họ |
| 6. Gỡ ngoại lệ `ACCOUNTING` ở `giao-dien-hoi-bang-quyen.test.ts` | xong | a997cbfe9 | cờ máy chủ `phieuGiuTen` kèm `xemPhieu`; bài kiểm trở về như trên main; đã thấy đỏ khi gỡ mục mà màn chưa sửa. «Danh sách trắng hợp đồng API»: không tìm thấy bài nào liệt kê khoá của `OrderDetailResponse`; cờ khai ở `src/shared/contracts.ts`, bài ở `src/ben-dat-xem-don-route.test.ts` |
| 7. Tên hộp «Biên lai khách lẻ» | xong | 85e7fa034, 902bbda24 | Hướng dẫn ba vai theo; Hướng dẫn Bán hàng bớt hai chữ «thông tin» để giữ trần 30 phút đọc (bài A4 đỏ vì thêm một chữ) |
| 9. Chữ cũ ở bảng tham chiếu, KICH-BAN-CHROME | xong | 85e7fa034 | sửa bằng công cụ sửa tệp; `npm run tham-chieu` sinh lại `docs/BANG-THAM-CHIEU.md`. Tên nhóm `nhom: "Ảnh gửi khách"` của bảng việc GIỮ (tên nhóm, không phải tên hộp) |
| 10. ADR-0295, nhật ký 3.129, SYSTEM-DESIGN, HANDOFF | xong | f58c6b1b7 | GET công khai `/api/auth/config` trả `3.128` (tự kiểm 27/12); ADR thêm mục «Hai điều còn chờ chủ quyết» |

Thêm theo lời chủ 27/12/2026 (điều phối chuyển giữa lượt; nguyên văn chủ: «xác nhận sáu điểm, đổi chữ trên mẫu giấy thật luôn»):

| Mục | Trạng thái | Commit | Ghi chú |
|---|---|---|---|
| 13. Hướng dẫn viên không có nút «Biên lai khách lẻ» ở mọi đơn | xong | f889c609f | trang đơn là chỗ duy nhất dựng nút; đơn cách mới máy chủ đã 403, bài quét khoá ở cả ba ca; đơn cách cũ chỉ ẩn nút |
| 12. Chữ trên giấy gửi khách của đơn cách ghi sổ mới | xong HAI chữ + câu chân; dòng «Người bán» DỪNG | (commit «Giấy gửi khách…») | «Tạm tính», «Đối tác đã thu», câu chân «Số tiền đối tác đã thu do đối tác ghi nhận.» (người soạn). Đơn đối tác cách cũ giữ «Tổng giá công bố». Sổ vàng `golden/so-luong-a-vi-du.json`: SV-VD-B1…B5 (đã xác nhận) đổi 10 nhãn dòng trong `giay`, không đổi số, không đổi trạng thái, có khoá ghi lời chủ. «Người bán» dừng vì (1) Thực tập mở được giấy của đơn mình lập mà hôm nay không được thấy tên bên đặt (ADR-0250 Đ6), (2) «Người bán» là chữ đã loại của «Nhà cung cấp» và trong mã là bên bán từng dịch vụ — bốn phương án ở ADR-0295 Đ-F4 |

Sửa bề mặt theo người chấm giao diện (lượt chấm trên `557b1c9ef`, điều phối chuyển 27/12; không mục chặn):

| Mục | Trạng thái | Commit | Ghi chú |
|---|---|---|---|
| Bài đỏ `can-thu-khach.test.ts` (ba lần hỏi vai ở trang đơn) | xong | 056ee8ce9 | một hàm `chiXemDonDuocGiao`, ba nơi gọi; bài siết từ hai chỗ hỏi vai xuống một |
| G3 (một phần): đơn huỷ không câu quyền sửa / huỷ, nút «Biên lai khách lẻ» viền, không «Chưa xếp xe» ở đơn huỷ và Hoàn thành · G5 câu trên mã QR · G7 tên đọc nút gập | xong | commit «Sửa bề mặt theo người chấm giao diện…» | G5 là chữ của ADR-0287, ghi «Chữ chờ chủ duyệt» |
| G6 thẻ Đối tác ẩn dòng phụ 0 ₫ | xong | commit «Thẻ đơn của Đối tác…» | gói trang Đơn hàng 129.912 / 129.921 byte |
| G1 vùng chạm số điện thoại · G2 «⋯» canh phải | ĐỂ BẢN SAU, đã hoàn nguyên | commit «Hoàn nguyên G1, G2, G4…» | hai luật CSS mới làm bài «số luật bố cục riêng không vượt trần» đỏ (1983 > 1981; trần chỉ được hạ) và G2 đụng dòng CSS bài CT-2 khoá. Làm lại bằng lớp của khung |
| G3 phần câu «Đánh dấu được khi đơn đã xác nhận» ở đơn huỷ | ĐỂ BẢN SAU, đã hoàn nguyên | như trên | bài CT-6 khoá nguyên lời gọi `khoiNhapKeToan(order.id, nhapKt, hangXacNhan)` |
| G4 tên nút theo việc phiếu có mã QR | ĐỂ BẢN SAU, đã hoàn nguyên (revert 3238af050) | như trên | thêm `noDoiTac.coQr` làm 15 bài «đơn dấu 0 không đổi» đỏ (dữ liệu gửi của đơn cách cũ phải y nguyên) và bài «nút phiếu công nợ: tên theo nợ». Cần chủ quyết cách đưa cờ mà không đổi dữ liệu đơn cách cũ |

Người chấm nêu, KHÔNG làm ở lượt này (ghi để chủ biết): màn Sửa đơn của Đối tác chưa có số trả Tour Đảo (chỉ có khi tạo mới); «Bạn trả Công ty» ở Tạo đơn khác tên «Bạn còn phải trả Tour Đảo»; số Đối tác phải trả chưa nổi nhất ở Tạo đơn; T6, T8, T9, M3 có từ trước.

Ruling, giả định của lượt này:
- Mục 2: không thêm điều kiện vai vào `dienTien` (gói trang Đơn hàng sát trần); một điểm chặn là lời gọi `banLe`. Bài: `src/hdv-khong-nhan-gia.test.ts` («giữ nguyên…»).
- Mục 3: con số trong câu của Đối tác vẫn bằng tổng hoa hồng tính vào trần (đã ghi ở ADR mục (b)).
- Thấy ngoài phạm vi, CHƯA xử lý: kịch bản của người kiểm (`/tmp/kiem-adr0295/p.mjs`) cho thấy hướng dẫn viên ghi khoản thu tiền mặt 99.999.999 ₫ ở đơn 1.040.000 ₫ vẫn nhận 201 — không thuộc ADR-0295, chưa dò nguyên nhân, báo điều phối.
- Trần gói trang Đơn hàng: còn dư 34 byte; KHÔNG hạ trần (không ai giao), báo điều phối.

## Nợ, việc để lại
- A, B: chưa đọc soát từng dòng; chỉ có bài kiểm và kịch bản Chrome.
- F2: kịch bản `gon-giao-dien-smoke.mjs` không có khoản thu kèm ảnh; «Ảnh chuyển khoản» được soi ở `khoan-nop-smoke.mjs`.
- Chuông thông báo: axe `label-content-name-mismatch: .bell` khi có số tin chưa đọc (có từ trước đợt này), kịch bản của đợt bỏ qua đúng dòng đó.
- Sổ vàng `golden/` (C-5, SV-TG-01..03) vẫn ghi một câu cho mọi người nhập; nay câu của Đối tác khác — có thêm cột câu Đối tác hay không là việc của chủ / Kế toán.
- Chú thích `web/order-form.ts` ~1900, ~1916 còn trích câu cũ.
- Chữ «biên lai» (nghĩa ảnh chuyển khoản) còn ở: «Ảnh biên lai chuyển khoản» (ô chọn tệp), «Chọn ảnh biên lai chuyển khoản trước khi lưu…», «Ảnh biên lai không được quá 10 MB.», «Biên lai đã được gỡ», «Chưa có biên lai», «…chuyển tiền và gửi biên lai ở mục Quét QR thanh toán.», «Ảnh biên lai này trùng…» — đứng cùng trang đơn với nút «Biên lai khách lẻ».
- Chưa có người kiểm độc lập; chưa có người chấm giao diện.

## Ruling, giả định, nợ
- 27/12: đọc lại việc dở. typecheck 0 lỗi; `src/hdv-khong-nhan-gia.test.ts` 6/6. Phần dở đã có: C1, C2 (máy chủ + bài quét), C4, C5, C6, C7, C8, D1, D2, E1 (khối tính thử, câu trần giảm giá, Hướng dẫn). Chưa thấy: E5, bài kiểm cho C4–C8/D/E1, tài liệu.
- ADR kế tiếp = 0295 (không nhánh nào khác có số ≥ 0295, kiểm 27/12).
- F1: «Tạo biên nhận cho khách» và «Xem ảnh gửi khách» là MỘT nút (`data-action="send-confirmation"`, `web/order.ts` ~2053), cùng hộp `web/confirmation-dialog.ts` ⇒ dùng chung tên «Biên lai khách lẻ». Nút «Đóng» chân hộp: `confirmation-dialog.ts:152` đang chỉ cho Đối tác.
- E5: thẻ đơn của Đối tác đã hiện số nợ (`noDoiTac`, ADR-0280) ở dòng chính; còn dòng «Tổng <giá bán>» trong phần xổ xuống (`web/order-card.ts:173`) ⇒ ẩn với tài khoản Đối tác.

### Rà hoa hồng còn tới tài khoản Đối tác (trợ lý chỉ đọc, 27/12; chưa kiểm lại từng dòng)
Giao diện còn lộ chữ:
1. `src/modules/orders/price-guards.ts:50` `PARTNER_DISCOUNT_MESSAGE` («…chính bạn được hưởng hoa hồng…») — đối tác giảm giá ở đơn mình không hưởng.
2. `/help` in toàn bộ `CHANGELOG` không lọc vai (`web/help.ts:34`); `changelog.ts:589` còn liên kết bài `doi-tac/xem-hoa-hong-cua-ban` (bài đã đổi tên ⇒ liên kết chết, `changelog.test.ts` có thể đỏ).
3. Trợ lý: kho không lọc theo vai (`src/shared/tro-ly.ts:208`); `tro-ly-cau-truc.ts:51` «Vai trò Đối tác làm được gì» có chữ hoa hồng ở phần «Không làm được»; nguồn `tro-ly-cau-truc-ten.ts`.
4. Trang công khai `/dang-ky` (`trang-gioi-thieu-noi-dung.ts:36,47,48,50,67`, `noi-dung-gioi-thieu.ts:130`) — cần chủ quyết.
5. Hiếm: `orders/service.ts:555,560` (409 bên đặt không hưởng); `price-guards.ts:223` và `billing/service.ts:233` chỉ tài khoản kiêm vai.
Máy chủ còn gửi (LIỆT KÊ, chưa cắt):
- `POST /api/orders/tinh-thu`: `doiTac.dong[].hoaHong`, `doiTac.tong.hoaHong` (`orders/tinh-thu.ts:52`).
- `GET /api/orders/:id/thuong-mai`: `doiTac.dong[].hoaHong`, `doiTac.tong.hoaHong` (`orders/thuong-mai.ts:176`); form Sửa đơn dùng để tính câu trần (`web/order-form.ts:1922`) ⇒ cắt thì máy chủ phải trả sẵn số trần.
- `GET /api/orders/:id`: `canhBaoGiamGia.vuot` (suy ngược được).
- `GET /api/orders/:id/payments`: `lyDoChuaGiao.cau` có chữ «hoa hồng» (`billing/rules.ts:1174`).
- Hai route đầu còn gửi `thanhTien` và `giaDaiLy` (hiệu = hoa hồng). `cauTranDoiTac` hiện «Giảm tối đa X ₫», X = tổng hoa hồng.
- 27/12 `npm test` trên việc dở: thoát 1, 34 bài đỏ (13450 xanh). Đều là bài khoá chữ / hành vi cũ mà việc dở đổi; commit WIP để giữ việc, sửa dần theo nhóm:
  - bảng khớp mã: điều 1, 3, 4 (nút đã khai đúng tên; nút ghi/nút chính có dòng; đường lệnh và mã nhật ký còn thật
  - docs/BANG-THAM-CHIEU.md khớp bản sinh (chạy `npm run tham-chieu`)
  - số nút lệch bảng động từ → cấp nút không vượt trần
  - CT-6: «Người phụ trách» và «Hướng dẫn viên» sang cột phụ ngay dưới «Thanh toán»; «Phần mềm kế toán» xuống cuối
  - ADR-0280 tiêu chí 9: ô tổng «Còn thiếu tiền» — đơn ở tiêu chí 1 góp 700.000 ₫ vào tổng của Kế toán thuần, Quản
  - giao diện ẩn/hiện hỏi bảng quyền can(), không hỏi thẳng mã quyền văn phòng/quản trị; mỗi mục cho phép còn khớp
  - trang đơn: ẩn dòng 0 ₫ và dòng trống; KHÔNG ẩn tổng, đã thu, còn lại, công nợ
  - tệp mã bài dựa vào đổi mà chưa xem lại bài ⇒ đỏ
  - Task 7 C-5 (ADR-0079): hoa hồng 790.000 — giảm 800.000 ⇒ 400 «Giảm tối đa 790.000 ₫ (bằng hoa hồng của đơn).»,
  - C-5 (ADR-0079): đơn đại lý hoa hồng 790.000 — Bán hàng, Quản trị, Đối tác giảm 800.000 ⇒ 400 «Giảm tối đa 790.
  - sổ vàng trần giảm giá LỚP 2: SV-TG-01 — Bán hàng và Đối tác: giảm 200000 nhận, +1 ₫ ⇒ 400 đúng câu của sổ vàng
  - sổ vàng trần giảm giá LỚP 2: SV-TG-02 — Bán hàng và Đối tác: giảm 0 nhận, +1 ₫ ⇒ 400 đúng câu của sổ vàng; lập
  - sổ vàng trần giảm giá LỚP 2: SV-TG-03 — Bán hàng và Đối tác: giảm 300000 nhận, +1 ₫ ⇒ 400 đúng câu của sổ vàng
  - hoa hồng đúng BẰNG thành tiền vẫn tính vào trần: vé 2 × 300.000 mức 300.000 mỗi khách (= thành tiền) + tour 30
  - tiêu chí 7: mức nhóm 500.000 đ/khách, vé 300.000 đ — Bán hàng và Đối tác giảm 1 đ đều bị từ chối bằng câu nói 
  - Gửi đơn (nhánh B) của Đối tác: nháp giảm 50.000 đ trong trần 60.000 đ, rồi mức nhóm 500.000 đ/khách vừa có hiệ
  - form lập / sửa đơn — ô giảm giá của tài khoản chỉ giá danh mục: Đối tác ĐƯỢC HƯỞNG (máy chủ ép bên đặt về mình
  - trang đơn và route danh sách Đơn hàng hỏi đúng hàm đó; trang đơn không tự ghép điều kiện ẩn
  - mục nhật ký có lối sang bài hướng dẫn: id và tên phải khớp bài thật (đổi tên bài mà quên ⇒ đỏ)
  - A2: mọi [[Tên nút]] trong hướng dẫn còn nguyên văn (nguyên chuỗi) trong mã giao diện (đổi tên nút mà quên hướn
  - khoiTinhThu: không phí ⇒ ba dòng
  - khoiTinhThu: có phí ⇒ bốn dòng
  - khoiTinhThu: phí chưa tính được ⇒ câu, không số 0
  - khoiTinhThu: thiếu mức ⇒ «Chờ Công ty cài mức» ở cả hai dòng
  - khoiTinhThu: phí đang áp mà ra 0 đồng (chương trình miễn phí) là số thật ⇒ hiện 0, không phải câu «chưa tính đ
  - khoiTinhThu: vừa thiếu mức vừa phí chưa tính được ⇒ «Bạn trả Công ty» nói thiếu mức (đứng trước), dòng phí nói
  - khoiTinhThu: dòng có giá trị là CÂU (chưa tính được, chờ cài mức) mang laCau — màn vẽ hàng thường để câu xuống
  - số lạ toàn Nền tảng: tài khoản giữ quyền Đối tác (thuần và MỌI tài khoản lai) hay không có ô xem tương ứng KHÔ
  - sổ vàng sổ đại lý — C-5: trần giảm giá = tổng hoa hồng tính bằng hoaHongDong; từng lần nhập giảm giá ra đúng k
  - H3: tài khoản Đối tác — «Nhập khoản thu» chèn ngay sau dòng «Còn lại»; đường trao nút phiếu công nợ cho khối h
  - khối tính thử: phần nối trình duyệt
  - tài khoản Đối tác không còn khối «Hoa hồng của bạn» ở trang đơn; văn phòng giữ «Phần đối tác»
  - nút phiếu công nợ của Đối tác: tên «Quét QR thanh toán», đứng ngay dưới dòng công nợ; đơn không có dòng đó thì
  - nút «Đóng» cho Đối tác ở hộp «Ảnh gửi khách» và ở «Phiếu công nợ với Tour Đảo»: nút phụ, chỉ đóng hộp
- 27/12 (người thứ hai) đã sửa trên việc dở:
  - GỠ phần lấn phạm vi: điều kiện `!moi` ẩn nút QR giá bán ở đơn cách ghi sổ mới (không ai giao); nút «Đóng» của phiếu công nợ trả về chỉ Đối tác như 3.127.
  - D1 theo lời chủ 27/12: Kế toán thuần (`keToanThuan`) giữ nút «Phiếu công nợ», tên hộp cũng giữ. Phải thêm MỘT mục vào `CHO_PHEP` của `src/giao-dien-hoi-bang-quyen.test.ts` (tệp `no-doi-tac-ke-toan.ts` nay được trang đơn import) — là nới một mục của hàng rào theo đúng thủ tục ghi trong bài; BÁO CHỦ.
  - C5: `thieuTienChiCuaToi` dời từ `src/shared/pham-vi-so.ts` sang `src/modules/billing/index.ts` (chỉ máy chủ hỏi mã quyền); tài khoản lai Bán hàng + Đối tác giữ số gộp (bài «số lạ» bắt được lộ số nợ đại lý khác khi lọc).
  - E1: `PARTNER_DISCOUNT_MESSAGE` bỏ vế nói hoa hồng. E5: `web/orders.ts` bỏ dòng «Tổng» với tài khoản Đối tác.
  - F1: nút «Biên lai khách lẻ» (một nút, mọi vai), «Đóng» ở chân hộp cho mọi vai; ba tệp Hướng dẫn, bảng tham chiếu (gộp hai dòng thành một).
  - Bài kiểm: thêm 10 bài C4–F1 vào `src/gon-giao-dien-theo-vai.test.ts` (quan sát đỏ bằng sửa cố ý cho C8, E5, F1; các bài khác viết sau mã của người trước); sửa các bài khoá cấu trúc cũ (CT-6, can-thu-khach «hỏi vai ở một chỗ» → hai chỗ, trang-don-doi-tac-bo-tri, ADR-0280 tiêu chí 9 tách Bán hàng thường). Trợ lý phụ đã sửa 6 tệp bài kiểm câu trần giảm giá (sổ vàng `golden/` không đụng; câu của Đối tác suy từ `cauTranDoiTac`).
  - CÒN: e2e `tests/e2e/so-dai-ly-dot-2.mjs` (dòng 134, 402), `tests/e2e/nhap-tay-va-gia-doi-tac.mjs` (75, 216–228) khoá câu cũ cho Đối tác; chú thích `web/order-form.ts` 1900, 1916.
  - Chữ MỚI do người soạn đặt, CHƯA có chủ duyệt: «Giảm tối đa X ₫ cho đơn này.», «Đơn này chưa giảm giá được.», «Đơn này không giảm giá được.», «Giảm giá được tới một mức tối đa của đơn; …», «Bạn trả Công ty (dự kiến)», «Tổng giá đại lý» (dòng khối tính thử), «QR khách trả», «Xem chi tiết» (mục gập phiếu), «Đang nợ trả sau … — đã nằm trong số …», bài Hướng dẫn «Xem số bạn trả Tour Đảo», nhóm «Tiền với Tour Đảo», «chưa có giá đại lý, tính theo giá bán lẻ».
(ghi dần)
