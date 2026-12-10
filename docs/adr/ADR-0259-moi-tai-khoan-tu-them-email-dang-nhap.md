# ADR-0259 — Mọi tài khoản tự thêm email đăng nhập bằng mã gửi qua email

- **Trạng thái:** **proposed** 2026-12-10. AI soạn và không tự duyệt (Hiến pháp N3). Chủ duyệt thì gõ đúng câu: *«Duyệt ADR-0259; cho nới hai rào theo mục Hệ quả; cho phép xây trên HC-5.19.»*
- **Căn cứ:** sau khi 3.89 lên bản chạy thật, chủ báo «chưa đăng nhập bằng Email được». AI tìm ra nguyên nhân: theo ADR-0257 Đ6.1 chỉ lô máy tự mở tài khoản mới ghi email đăng nhập, mà công tắc «Mở tài khoản ngay» đang tắt, nên chưa tài khoản nào có. AI đưa ba hướng A, B, C. Chủ trả lời nguyên văn «a», tức là: ai cũng tự thêm được email đăng nhập ở trang «Tôi», gõ email, nhận mã 6 số, nhập đúng mã thì email đó thành email đăng nhập.
- **Thay một phần ADR-0257:**
  - Đ6.1: bỏ hai câu «Chỉ lô mở của tác nhân ghi…» và «Bản này không có route sửa hay xoá; tài khoản khác không có».
  - Đ6.2: thay câu «bảng mở khoá của Quản trị bản này vẫn chỉ theo số».
  - Đ6.3: bỏ chữ «(chỉ đọc)».
  - Lựa chọn 3-a «chỉ cho tài khoản tự đăng ký» không còn giới hạn ai có email đăng nhập.
  - **Giữ nguyên:** phần còn lại của ADR-0257, kể cả việc lô tự mở chép email đã chứng minh của phiếu; ADR-0074 (lớp hai; Đ7 nói về yếu tố, không nói về định danh); ADR-0001 (định danh đăng nhập khác liên hệ).
- **Loại:** việc lớn, vì chạm dữ liệu định danh (đường ghi mới vào `staff.login_email`, một bảng mã mới), đăng nhập và nhật ký. **Cửa:** hai chiều. Gỡ khối ở trang «Tôi» và hai route là hết đường thêm mới; email đã ghi vẫn dùng đăng nhập được như email của tài khoản tự mở.
- **Xây trên lỗ đang hở: HC-5.19** (sao lưu và khôi phục thử; `docs/quyen-hoan.json`). Lý do xin xây: migration chỉ thêm một bảng chỉ chứa băm của mã, không sửa dòng nào đã có; đường ghi mới đổi đúng một cột của chính tài khoản đang đăng nhập.
- **Kernel 18:** dòng 1 (định danh), dòng 4 (quyền: hai route tự phục vụ), dòng 12 (nhật ký), dòng 14 (tích hợp: thư email). Tờ khai `docs/kernel-18.md` sửa cùng lần thi công.

## Bối cảnh

Bản 3.89 thêm cột `staff.login_email` (migration 0228; chữ thường, 3–200 ký tự, duy nhất khi có giá trị, kể cả tài khoản ngưng). `POST /api/auth/login` tra theo cột này khi ô định danh có «@». Câu ghi cột duy nhất trong mã là câu tạo tài khoản ở `staff/repository.ts`, và chỉ `dang-ky/mo-ngay.ts` truyền email vào. Vì vậy nhân viên và đối tác cũ không có email đăng nhập. Màn Đăng nhập lại ghi «Số điện thoại hoặc email» cho mọi người, nên dễ hiểu lầm.

Không có bài kiểm máy nào ghim câu «chỉ lô tự mở ghi». Câu này chỉ nằm ở chú thích, sổ dữ liệu, bảng tham chiếu và chính ADR-0257, nên việc này không nới rào máy nào về điều đó.

## Quyết định

**Đ1 — Ai, ở đâu.** Mọi tài khoản đang hoạt động, mọi vai (kể cả Quản trị, Toàn quyền, Kế toán, Tài xế đối tác), tự thêm hoặc đổi email đăng nhập của **chính mình** ở trang «Tôi». Không ai thêm hộ người khác. Email đăng nhập chỉ là định danh, giống số điện thoại: đăng nhập vẫn cần PIN, và lớp hai vẫn áp như hôm nay. Vì vậy ADR-0074 Đ7 («email không đủ tin cho quyền nhạy cảm», nói về **yếu tố** lớp hai) không chặn việc này.

**Đ2 — Hai bước.**
1. **Gửi mã.** Người dùng gõ email. Máy chuẩn hoá bằng đúng hàm của ô đăng nhập (`chuanHoaEmailDangNhap`, cùng luật với cột), sinh mã 6 số (`newEmailCode`), lưu **băm** vào một bảng mới của `auth`, rồi gửi thư tới chính email đó. Mã sống 10 phút; nhập sai tối đa 5 lần; tối đa 3 thư mỗi 15 phút cho mỗi tài khoản. Khoá trần riêng, không dùng chung khoá `mfa-mail:`/`mfa:` của lớp hai, để việc này không khoá được bước đăng nhập của chính người đó. Trùng email với tài khoản khác thì bước này **không** báo, để không ai dò được email nào đã có tài khoản.
2. **Xác nhận.** Người dùng nhập mã và **mã PIN hiện tại**. Mã đúng, PIN đúng thì một lô ghi: đánh dấu mã đã dùng, đặt `staff.login_email` qua một hàm công bố của module `staff` (chỉ module này ghi bảng `staff`), và ghi một dòng nhật ký. Email đã là email đăng nhập của tài khoản khác thì chỉ mục duy nhất làm lô hỏng, máy trả 409 «Email này đang dùng để đăng nhập một tài khoản khác.» Lúc này người dùng đã chứng minh mình giữ hộp thư nên câu báo không lộ gì cho người lạ. Trùng chính email đang có thì không ghi gì.
3. Bảng mã mới có mục đích riêng, **không** dùng mục đích `enroll` của `aut_mfa_email_code`. Mã của việc này mà đưa vào được bước bật email lớp hai thì sẽ vượt qua bước đòi mã hiện có của lớp hai.

**Đ3 — Không gấp đôi lượt dò PIN.** Đăng nhập bằng email trừ lượt vào cả khoá theo email lẫn khoá theo số đăng nhập của đúng tài khoản đó, nếu tra ra tài khoản. Mỗi tài khoản vì vậy vẫn chỉ có 5 lượt mỗi 15 phút, như trước 3.89. Email lạ chỉ trừ vào khoá theo email. Nút «Mở khoá» của Quản trị mở theo số thì gỡ luôn khoá theo email của tài khoản đó. Đây là thay câu Đ6.2 của ADR-0257.

**Đ4 — Đổi, không gỡ.** Có email rồi thì đổi bằng đúng hai bước trên. Bản này không có nút gỡ, vì thư «Cần bổ sung» của hậu kiểm (ADR-0257) gửi tới email đăng nhập. Đổi email thì thư báo «email đăng nhập vừa đổi» đi tới **email cũ**: gửi sau lô, không có liên kết, không có địa chỉ mới. Không đăng xuất máy khác, giống tiền lệ đổi số đăng nhập. Email cũ không giữ lại ở đâu, cũng giống đổi số.

**Đ5 — Nhật ký và dữ liệu cá nhân.** Một hành động nhật ký mới với chi tiết cố định «thêm» hoặc «đổi», **không** có email cũ, email mới hay mã (Hiến chương 5.12, 5.20). Hành động này xếp tầng «không chạm tài khoản» như `pin_changed`, nên không phải dựng lại view. Lý do Hiến chương 5.23 («giá trị tự khai phải có người khác xác minh») không áp: email đăng nhập là thuộc tính an ninh của tài khoản như PIN và email lớp hai (ADR-0074 Đ4), và mã gửi qua email đã chứng minh người dùng giữ hộp thư. Đây là cách hiểu điều 5.23, chủ duyệt ADR này là duyệt luôn cách hiểu đó.

**Đ6 — Màn hình.**
- Trang «Tôi» có khối «Email đăng nhập»: hiện email đang dùng, hoặc câu «Chưa có». Có nút thêm hoặc đổi, ô email, «Gửi mã», ô mã 6 số và ô PIN, «Xác nhận». Khối chép khuôn `khoiBatEmail` của lớp hai. Dòng «Đăng nhập bằng» cập nhật ngay sau khi xác nhận.
- Màn Đăng nhập: chữ gợi ý của ô đổi từ «09xx xxx xxx» sang một chữ nói cả số lẫn email.
- Mọi tên mới vào `docs/BANG-THAM-CHIEU.md` ở trạng thái chờ chọn: tên khối, tên nút, câu báo, tiêu đề và nội dung hai thư.

## Xong khi
1. Một nhân viên cũ (chưa có email đăng nhập) vào «Tôi», thêm email, nhận mã, nhập mã và PIN. Sau đó đăng xuất, đăng nhập lại bằng email và PIN, được vào (qua lớp hai như cũ nếu có). Đăng nhập bằng số vẫn được.
2. Mã sai 5 lần thì mã đó hết dùng. Mã quá 10 phút thì bị từ chối. Gửi thư lần thứ 4 trong 15 phút thì bị chặn. Không lần chặn nào làm khoá bước đăng nhập hay bước lớp hai.
3. Email đã là email đăng nhập của tài khoản khác: bước gửi mã vẫn trả như thường; bước xác nhận trả 409, và cột của cả hai tài khoản không đổi.
4. Mã của việc này đưa vào route xác nhận email lớp hai thì bị từ chối, và ngược lại.
5. PIN sai ở bước xác nhận thì không ghi gì, và lượt sai tính vào bộ chống dò PIN.
6. Đăng nhập sai bằng email 5 lần thì khoá luôn cả đăng nhập bằng số của tài khoản đó trong 15 phút. Quản trị «Mở khoá» theo số thì cả hai mở.
7. Đổi email thì thư báo đi tới email cũ. Nhật ký có dòng «đổi» không chứa địa chỉ nào. Không bảng nào chứa mã thô.
8. `npm test`, typecheck (0 lỗi), e2e có kịch bản thêm, đổi, trùng và đăng nhập bằng email, cùng đo khung, đều xanh. Người kiểm độc lập chỉ đọc làm các phép sửa cố ý cho rào mới, mỗi phép làm đúng một bài đỏ. Người chấm giao diện chấm trang «Tôi» và màn Đăng nhập ở khổ 390 và 1280.

## Lý do
- Chủ chọn hướng A: tự phục vụ, ai cũng dùng được, không thêm việc cho văn phòng.
- Có mã gửi qua email thì không ai gắn được email của người khác vào tài khoản mình. Đòi PIN ở bước xác nhận thì người cầm được một phiên mở sẵn không đổi được định danh.
- Báo trùng ở bước xác nhận thay vì bước gửi mã, nên người không giữ hộp thư không dò được email nào đã có tài khoản (cùng tinh thần ADR-0257 Đ6.2).

## Phương án bị loại
- **B, văn phòng gõ hộ:** email không được chứng minh, gõ nhầm là gắn email của người khác. Chủ không chọn.
- **C, giữ nguyên, chỉ sửa chữ màn đăng nhập:** tài khoản cũ vẫn không dùng được email. Chủ không chọn.
- **Chép email liên hệ hoặc email lớp hai thành email đăng nhập:** email liên hệ không duy nhất, và ADR-0257 Đ6.1, ADR-0074 Đ4 tách ba thứ email này.
- **Dùng lại mục đích `enroll` của lớp hai:** mở đường vượt bước đòi mã hiện có (Đ2.3).

## Hệ quả
- **Nới hai rào (chủ duyệt cùng ADR này):**
  - (1) `docs/quyen-hoan.json` mục `cua_ghi`: thêm hai route tự phục vụ dưới `/api/account/` vào danh sách ngoại lệ, giống hai route email của lớp hai, để `src/route-write-guard.test.ts` nhận.
  - (2) `src/goi-trang-nhe.test.ts`: nâng trần gói trang Đơn hàng thêm **tối đa 120 byte**, vì `lan-gui-bi-mat.ts` (danh sách `BI_MAT`, được nhúng vào gói này) thêm route xác nhận. Thân route xác nhận mang mã và PIN, nên phải khai vào `BI_MAT`; đây là siết. Gói hôm nay đã dùng hết trần.
  - Thiếu một trong hai lời duyệt này thì không thi công.
- **Migration mới** (số lấy lúc thi công; hôm nay số kế tiếp là 0229) thêm bảng mã của việc này, cập nhật `docs/data-dictionary.json` rồi chạy `npm run dict`.
- **Sửa theo** các chỗ đang ghi câu «chỉ tài khoản tự mở có email»: `docs/data-dictionary.json`, `src/shared/bang-tham-chieu-khai-niem.ts`, chú thích ở `staff/index.ts`, `staff/repository.ts`, `web/account.ts`. Thêm dòng vào `docs/SO-HANG-RAO.md` cho các rào mới, có ngày quan sát chặn thật.
- **Đăng ký:** càng nhiều tài khoản có email đăng nhập thì càng nhiều phiếu đăng ký trùng email rơi về đường văn phòng (ADR-0257 Đ1.2 e). Đây là đúng luật.
- **Chưa kiểm:** chính sách riêng tư đang đăng (dữ liệu trên bản chạy thật) có nêu mục đích «email đăng nhập» cho mọi tài khoản hay không.

## Đối chiếu
- **Oracle:** định danh đăng nhập thuộc tài khoản người dùng, mỗi người một định danh, không trùng. Định danh đổi qua bước người dùng tự chứng minh, có dấu vết. Việc này làm đúng như vậy: cột duy nhất, mã gửi qua email, nhật ký.
- **MWG:** việc của người dùng thì người dùng tự làm. Một bản nhỏ đủ dùng: thêm, đổi, không gỡ; không thêm vai, không thêm màn cho văn phòng.
- **Đúng quy mô:** khoảng 30 nhân viên và 1.000 đối tác. Không thêm hạn mức theo ngày hay hàng chờ duyệt. Trần theo tài khoản và PIN ở bước xác nhận đã chặn được lỗi thật là dò email và cầm phiên của người khác.
