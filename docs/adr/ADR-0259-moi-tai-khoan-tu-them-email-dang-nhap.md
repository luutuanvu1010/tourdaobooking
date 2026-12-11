# ADR-0259 — Mọi tài khoản tự thêm email đăng nhập bằng mã gửi qua email

- **Trạng thái:** **accepted** 2026-12-10. Chủ dự án gõ trong khung trò chuyện của phiên lập kế hoạch («Thiết kế lại trang đăng ký Tour đảo»), nguyên văn đúng câu duyệt mẫu: *«Duyệt ADR-0259, câu 1 chọn a; cho nới ba rào theo mục Hệ quả; cho phép xây trên HC-5.19.»*
  - Trước câu duyệt, chủ đọc các ý chính trên một phiếu, mỗi ý một dòng. Chủ chọn «Đồng ý» cho các ý 1–9, 11 và 13, chọn «a» ở câu 1, và nhận tự xem chính sách riêng tư (ý 14).
  - Ý 12, cách hiểu Hiến chương 5.23 ở Đ5, chủ không chọn trên phiếu. AI báo chủ rằng gõ câu duyệt là đồng ý luôn cách hiểu này; sau đó chủ gõ câu duyệt.
  - AI soạn, không tự duyệt (Hiến pháp N3); AI chỉ ghi lại dòng này. Lời cho phép xây trên HC-5.19 nằm ở `docs/quyen-hoan.json`, khoá `xay_tren_cho_phep_adr_0259`.
- **Căn cứ:** sau khi 3.89 lên bản chạy thật, chủ báo «chưa đăng nhập bằng Email được». AI tìm ra nguyên nhân: theo ADR-0257 Đ6.1, chỉ lô máy tự mở tài khoản mới ghi email đăng nhập, mà công tắc «Mở tài khoản ngay» đang tắt, nên chưa tài khoản nào có email đăng nhập. AI đưa ba hướng A, B, C; chủ trả lời nguyên văn «a». Hướng A: ai cũng tự thêm được email đăng nhập ở trang «Tôi», bằng mã 6 số gửi tới email đó.
- **Đã soát:** bản đầu ở lần lưu `4b220a6c8` đã qua hai người soát độc lập chỉ đọc. Một người đọc như người thi công, một người phản biện an ninh. Kết quả: không có lỗ mức Cao, có ba điểm Trung và mấy điểm sai về mã. Bản này đã sửa hết các điểm đó, nhưng **chưa ai soát lại bản sửa**.
- **Thay một phần ADR-0257:**
  - Đ6.1: bỏ hai câu «Chỉ lô mở của tác nhân ghi…» và «Bản này không có route sửa hay xoá; tài khoản khác không có».
  - Đ6.2: thay câu về bộ chống dò PIN và câu «bảng mở khoá của Quản trị bản này vẫn chỉ theo số».
  - Đ6.3: bỏ chữ «(chỉ đọc)».
  - Lựa chọn 3-a không còn giới hạn ai có email đăng nhập. Lô tự mở vẫn chép email đã chứng minh của phiếu như cũ.
  - Bài `src/modules/auth/dang-nhap-email.test.ts`, đoạn ghim hành vi cũ «khoá theo email không đụng khoá theo số», phải đổi theo Đ3.
  - **Giữ nguyên:** ADR-0074 (Đ7 nói về *yếu tố* lớp hai, không nói về định danh) và ADR-0001 (định danh đăng nhập khác thông tin liên hệ).
- **Loại:** việc lớn. Việc chạm dữ liệu định danh (đường ghi mới vào `staff.login_email`, một bảng mã mới), đăng nhập, nhật ký và xoá dữ liệu. **Cửa:** hai chiều. Gỡ khối ở trang «Tôi» và các route là hết đường thêm mới; email đã ghi vẫn đăng nhập được.
- **Xây trên lỗ đang hở: HC-5.19** (sao lưu và khôi phục thử; `docs/quyen-hoan.json`). Lý do xin xây:
  - Migration chỉ thêm một bảng mã chỉ chứa băm. Có thể thêm một view công bố cho câu gác. Không sửa dòng nào đã có.
  - Đường ghi mới chỉ đổi một cột của chính tài khoản đang đăng nhập.
  - Đường gỡ (Đ6) đặt cột về rỗng ngay trong lô xoá vốn đã có.
- **Kernel 18:** dòng 1 (định danh), 4 (quyền: các route tự phục vụ), 8 (ghi ngoài vé), 12 (nhật ký), 14 và 16 (thư email). Tờ khai `docs/kernel-18.md` sửa cùng lần thi công.

## Bối cảnh

Bản 3.89 thêm cột `staff.login_email` (migration 0228): chữ thường, 3–200 ký tự, không trùng nhau khi có giá trị, kể cả tài khoản ngưng hoặc ở Thùng rác. `POST /api/auth/login` tra theo cột này khi ô định danh có «@». Trong mã chỉ có một câu ghi cột này: câu tạo tài khoản ở `staff/repository.ts`, và chỉ `dang-ky/mo-ngay.ts` truyền email vào. Hệ quả là nhân viên và đối tác cũ không có email đăng nhập, trong khi màn Đăng nhập vẫn ghi «Số điện thoại hoặc email» cho mọi người. Ngoài ra, chưa câu nào gỡ cột này khi xoá dữ liệu.

## Quyết định

**Đ1 — Ai, ở đâu.** Mọi tài khoản đang hoạt động, thuộc mọi vai (kể cả Quản trị, Toàn quyền, Kế toán, Tài xế đối tác), tự thêm hoặc đổi email đăng nhập của **chính mình** ở trang «Tôi». Không ai thêm hộ người khác. Email đăng nhập chỉ là tên để nhận ra tài khoản, giống số điện thoại: đăng nhập vẫn cần PIN, và lớp hai vẫn áp như hôm nay. Tài khoản dùng thử không vào được các route này, vì `/api/account/*` đã chặn tài khoản dùng thử.

**Đ2 — Hai bước, chứng minh trước rồi mới gửi.**
1. **Gửi mã.** Người dùng gõ email và **mã PIN hiện tại**.
   - Máy kiểm PIN trước qua bộ chống dò PIN. PIN sai thì không gửi thư.
   - Email phải đúng dạng `a@b.c`, không quá 200 ký tự, không có dấu cách hay dấu phẩy. Kiểm bằng khuôn chặt của lớp hai, rồi chuẩn hoá bằng `chuanHoaEmailDangNhap`.
   - Email trùng chính email đang dùng thì báo ngay, không gửi thư.
   - Máy sinh mã 6 số (`newEmailCode`) và lưu vào một bảng mới của `auth`: **băm của mã** cộng **băm có khoá bí mật của địa chỉ**, gắn với tài khoản. Mỗi tài khoản chỉ có một mã đang mở; gửi mã mới thì mã cũ hết dùng. Sau đó gửi thư tới chính email đó. Thư dùng mẫu riêng, không dùng mẫu «Mã xác minh đăng nhập» của lớp hai.
   - Trùng với email của tài khoản khác thì bước này **không** báo gì, để không ai dò được email nào đã có tài khoản.
2. **Xác nhận.** Người dùng nhập mã 6 số. Thân lệnh gửi lại địa chỉ email. Máy chỉ nhận khi: mã đúng, còn hạn, và **băm của địa chỉ trong thân khớp băm đã lưu**. Như vậy mã gửi tới hộp thư A không dùng để gắn được địa chỉ B. Đạt thì:
   - Mã bị tiêu đúng một lần. Cột `staff.login_email` được đặt qua một hàm công bố của module `staff` (chỉ module này ghi bảng `staff`). Một dòng nhật ký được ghi.
   - **Không có lúc nào cột đã đổi mà mã chưa hợp lệ.** Người thi công chọn một trong hai cách: (a) câu ghi cột có điều kiện đọc một view công bố của `auth`, ba câu cùng một lô; hoặc (b) tiêu mã trước bằng một lệnh ghi ngoài vé như `kiemMaBatEmail`, rồi ghi cột cùng nhật ký trong một lô.
   - Email đã là email đăng nhập của tài khoản khác thì chỉ mục chống trùng làm lô hỏng, và máy trả 409 «Email này đang dùng để đăng nhập một tài khoản khác.» Lúc này người dùng đã chứng minh mình giữ hộp thư, nên câu báo không lộ gì cho người lạ.
   - Đặt xong thì xoá luôn khoá chống dò PIN theo địa chỉ mới, nếu khoá đó đã bị nạp từ trước.
3. **Trần.** Đều dùng khoá riêng của việc này, không chung với khoá `mfa-mail:` hay `mfa:` của lớp hai, để việc này không khoá được bước đăng nhập của chính người đó.
   - Mã sống 10 phút; mỗi mã nhập sai tối đa 5 lần.
   - Mỗi tài khoản nhập sai tối đa 5 lần mỗi 15 phút, tính chung mọi mã.
   - Mỗi tài khoản nhận tối đa 3 thư mỗi 15 phút.
   - Mỗi địa chỉ nhận (khoá bằng băm có bí mật) nhận tối đa 3 thư mỗi 15 phút.
   - Toàn hệ thống gửi tối đa 60 thư mỗi giờ cho việc này.
4. Bảng mã mới có mục đích riêng, **không** dùng mục đích `enroll` của `aut_mfa_email_code`. Bảng có trigger của luật Thùng rác tài khoản (`xoa_tk_<bảng>`) như mọi bảng trỏ `staff`.

**Đ3 — Không gấp đôi lượt dò PIN.**
- Khi đăng nhập bằng email, máy tra tài khoản trước rồi mới đặt chỗ lượt thử. Lượt thử trừ vào cả khoá theo email lẫn khoá theo số đăng nhập của đúng tài khoản đó. Nếu email lạ, máy vẫn đặt cùng số khoá (một khoá đệm thay cho khoá theo số), để thời gian trả lời không lộ email nào có tài khoản. Nhờ vậy mỗi tài khoản vẫn chỉ có 5 lượt mỗi 15 phút như trước 3.89.
- Khoá theo email lưu **băm có khoá bí mật** của địa chỉ, không lưu địa chỉ thô. Hôm nay bảng lượt thử còn lưu thô.
- Đăng nhập đúng bằng số hay email đều gỡ cả hai khoá.
- Một hàm dùng chung «gỡ khoá đăng nhập của tài khoản» gỡ khoá theo số, khoá theo email và khoá lớp hai. Hàm này dùng cho «Mở khoá» của Quản trị, đặt lại PIN, đặt PIN bằng Face ID và đổi PIN.
- **Rủi ro chấp nhận, cùng loại với phần lộ ADR-0257 đã chấp nhận:** kẻ biết số của một người có thể làm khoá người đó 15 phút (hôm nay đã vậy). Sau khi khoá, hắn thử một email; nếu nhận 429 thì đoán được email đó thuộc số kia.

**Đ4 — Đổi.** Có email rồi thì đổi bằng đúng hai bước trên. Khi đổi, máy gửi thư báo «email đăng nhập vừa đổi» tới **email cũ**. Thư gửi sau lô, không có liên kết, không có địa chỉ mới, và gửi hỏng cũng không làm hỏng lệnh. Đổi email không đăng xuất máy khác, giống tiền lệ đổi số đăng nhập. Người dùng tự gỡ email thì không có trong bản này, vì thư «Cần bổ sung» của hậu kiểm (ADR-0257) gửi tới email đăng nhập.

**Đ5 — Nhật ký.** Thêm một hành động nhật ký mới, nhóm `staff` như `pin_changed`, với chi tiết cố định «thêm» hoặc «đổi». Nhật ký **không** chứa email cũ, email mới hay mã (Hiến chương 5.12, 5.20). Hành động xếp tầng «không chạm tài khoản», nên không phải dựng lại view nhật ký. Hiến chương 5.23 («giá trị tự khai phải có người khác xác minh») không áp, vì hai lẽ: email đăng nhập là thuộc tính an ninh của tài khoản như PIN và email lớp hai (ADR-0074 Đ4), và mã gửi qua email đã chứng minh người dùng giữ hộp thư. Chủ duyệt ADR này là duyệt luôn cách hiểu điều 5.23 đó.

**Đ6 — Gỡ khi xoá (câu 1 cho chủ chọn).**
- **(a) — khuyến nghị:** hai lô xoá đặt `staff.login_email` về rỗng, ngay trong lô của chúng, và câu báo «phần giữ lại» của phiếu xoá được sửa cho đúng.
  - Lô thứ nhất là phiếu xoá dữ liệu cá nhân (ADR-0126) đã thực hiện.
  - Lô thứ hai là lệnh xoá tài khoản (đưa vào Thùng rác).
  - Tài khoản chỉ tạm ngưng thì giữ email. Khôi phục tài khoản từ Thùng rác thì không có lại email; người dùng thêm lại.
  - Được: dữ liệu cá nhân thật sự bị gỡ, và email được dùng lại cho người khác hoặc cho chính người đó khi quay lại.
- **(b):** giữ email mãi, chỉ sửa câu báo của phiếu xoá thành «email đăng nhập được giữ để không ai khác dùng lại». Việc nhỏ hơn, nhưng người đã nghỉ việc mà quay lại làm đối tác sẽ bị từ chối mãi, vì không ai gỡ được email cũ.

**Đ7 — Màn hình.**
- Trang «Tôi» có khối «Email đăng nhập», chép khuôn `khoiBatEmail` trong `web/account.ts`. Khối hiện email đang dùng, hoặc câu «Chưa có». Bước một có ô email, ô PIN và nút «Gửi mã»; bước hai có ô mã 6 số và nút «Xác nhận». Dòng «Đăng nhập bằng» cập nhật ngay từ phản hồi của lệnh xác nhận; `/api/auth/me` không thêm câu đọc nào.
- Màn Đăng nhập: chữ gợi ý ở `public/login.html` đổi từ «09xx xxx xxx» sang một chữ nói cả số lẫn email.
- Mọi tên mới vào `docs/BANG-THAM-CHIEU.md` ở trạng thái chờ chọn: tên khối, tên nút, câu báo, tiêu đề và nội dung hai thư.

## Xong khi
1. Một nhân viên cũ chưa có email đăng nhập vào «Tôi», gõ email và PIN, nhận mã, rồi nhập mã. Người đó đăng xuất, đăng nhập lại bằng email và PIN, và vào được (qua lớp hai như cũ nếu có). Đăng nhập bằng số vẫn được.
2. PIN sai ở bước gửi mã thì máy không gửi thư, và lượt sai tính vào bộ chống dò PIN.
3. Mã gửi tới địa chỉ A mà xác nhận kèm địa chỉ B thì bị từ chối, và cột không đổi.
4. Mã sai 5 lần thì mã đó hết dùng. Mã quá 10 phút thì bị từ chối. Gửi mã mới thì mã cũ hết dùng. Vượt trần thư theo tài khoản, theo địa chỉ hay toàn hệ thống thì bị chặn. Không lần chặn nào làm khoá đăng nhập hay lớp hai.
5. Email đã là email đăng nhập của tài khoản khác: bước gửi trả như thường, bước xác nhận trả 409, cột của cả hai tài khoản không đổi.
6. Mã của việc này đưa vào route xác nhận email lớp hai thì bị từ chối, và ngược lại.
7. Đăng nhập sai bằng email 5 lần thì khoá luôn đăng nhập bằng số của tài khoản đó trong 15 phút. «Mở khoá» gỡ cả hai. Đăng nhập đúng gỡ cả hai.
8. Đổi email thì thư báo đi tới email cũ (bài node có bộ gửi giả kiểm được người nhận). Nhật ký có dòng «đổi», không chứa địa chỉ. Không bảng nào chứa mã thô hay địa chỉ thô của khoá chống dò.
9. Theo câu 1 (a): phiếu xoá dữ liệu cá nhân và lệnh xoá tài khoản làm cột về rỗng; email đó thêm lại được ở tài khoản khác.
10. `npm test`, typecheck (0 lỗi), e2e (thêm, đổi, trùng, đăng nhập bằng email; mã gieo bằng SQL theo khuôn `gieoMaEmail` vì e2e không gửi thư), cùng đo khung, đều xanh. Người kiểm độc lập chỉ đọc làm phép sửa cố ý cho mỗi rào mới, mỗi phép làm đúng một bài đỏ. Người chấm giao diện chấm trang «Tôi» và màn Đăng nhập ở khổ 390 và 1280.

## Lý do
- Chủ chọn hướng A: người dùng tự làm, ai cũng dùng được, văn phòng không thêm việc.
- Đòi PIN ngay ở bước gửi mã thì người cầm một phiên mở sẵn không dùng được việc này để gửi thư rác hay đổi định danh.
- Gắn mã với băm của địa chỉ thì không ai gắn được email của người khác vào tài khoản mình.
- Báo trùng ở bước xác nhận chứ không ở bước gửi, nên người không giữ hộp thư không dò được email nào đã có tài khoản.

## Phương án bị loại
- **B, văn phòng gõ hộ:** email không được chứng minh. Chủ không chọn.
- **C, giữ nguyên, chỉ sửa chữ màn đăng nhập:** tài khoản cũ vẫn không dùng được email. Chủ không chọn.
- **Chép email liên hệ hoặc email lớp hai thành email đăng nhập:** email liên hệ không duy nhất. ADR-0257 và ADR-0074 cũng tách ba loại email này ra.
- **Dùng lại mục đích `enroll` của lớp hai:** mở đường vượt qua bước đòi mã hiện có của lớp hai.

## Hệ quả
- **Nới ba rào (chủ duyệt cùng ADR này):**
  - (1) `docs/quyen-hoan.json` mục `cua_ghi`: thêm hai route tự phục vụ dưới `/api/account/` vào danh sách ngoại lệ, giống hai route email của lớp hai, để `src/route-write-guard.test.ts` nhận.
  - (2) `src/goi-trang-nhe.test.ts`: nâng trần gói trang Đơn hàng thêm **tối đa 120 byte**, theo đúng số đo. Hai route mới phải khai vào `BI_MAT` (thân mang PIN, mã, email); đây là siết, nhưng tệp `lan-gui-bi-mat.ts` nằm trong gói Đơn hàng, mà gói này đã dùng hết trần.
  - (3) `src/shared/lan-gui-no.ts` danh sách `NGOAI_VE`: thêm tên các hàm ghi ngoài vé của việc này, gồm ghi dòng mã, đếm thư và đếm lần sai. Tiền lệ: `guiMaBatEmail`, `kiemMaBatEmail`.
  - Thiếu một trong ba lời duyệt này thì không thi công.
- **Migration mới:** số lấy lúc thi công, hôm nay số kế tiếp là 0229. Migration thêm bảng mã (có thể kèm một view công bố), và cập nhật `docs/data-dictionary.json` rồi chạy `npm run dict`.
- **Sửa theo** các chỗ đang ghi câu «chỉ tài khoản tự mở có email»: `docs/data-dictionary.json`, `src/shared/bang-tham-chieu-khai-niem.ts`, chú thích ở `staff/index.ts`, `staff/repository.ts`, `web/account.ts`. Thêm dòng vào `docs/SO-HANG-RAO.md` cho các rào mới, có ngày quan sát chặn thật.
- **Đăng ký:** càng nhiều tài khoản có email đăng nhập thì càng nhiều phiếu đăng ký trùng email rơi về đường văn phòng (ADR-0257 Đ1.2 e). Đây là đúng luật.
- **Chưa kiểm, thuộc pháp lý của chủ:** chính sách riêng tư đang đăng trên bản chạy thật có nêu mục đích «email đăng nhập» cho mọi tài khoản hay chưa. Nếu chưa, chủ cập nhật chính sách mới (Toàn quyền đăng, ADR-0200) trước hoặc cùng lúc phát hành.

## Đối chiếu
- **Oracle:** định danh đăng nhập thuộc tài khoản; mỗi người một định danh, không trùng; đổi qua bước người dùng tự chứng minh; có dấu vết; dữ liệu cá nhân được gỡ khi xoá.
- **MWG:** việc của người dùng thì người dùng tự làm. Bản đủ dùng gồm thêm và đổi, không thêm vai, không thêm màn cho văn phòng.
- **Đúng quy mô:** khoảng 30 nhân viên và 1.000 đối tác. Trần nào cũng chặn một lỗi thật: trần theo địa chỉ và trần toàn hệ thống chặn rải thư rác, PIN ở bước gửi chặn kẻ cầm phiên, băm địa chỉ chặn gắn nhầm email.
