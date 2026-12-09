# ADR-0257 — Đăng ký xong dùng ngay, Tour Đảo hậu kiểm sau

- **Trạng thái:** **proposed** — AI soạn 2026-12-10 ở phiên lập kế hoạch, không tự duyệt (Hiến pháp N3). Chờ chủ dự án gõ câu duyệt mẫu ở cuối trang.
- **Đặc tả đã duyệt:** `docs/superpowers/specs/2026-12-10-dang-ky-dung-ngay-hau-kiem.md` — chủ 10/12, nguyên văn «1-a, 2-a, 3-a, duyệt đặc tả». Lời duyệt đặc tả không phải lời duyệt ADR này.
- **Lượt duyệt:** ba quyết định chạm quyền, dữ liệu (đúng trần 3 của `CLAUDE.md` §9): **A** = Đ1–Đ4 (mở ngay, hậu kiểm một người); **B** = Đ5 (cổng tiền); **C** = Đ6 (email đăng nhập). Trang ghép: `docs/superpowers/specs/2026-12-10-dang-ky-dung-ngay-hau-kiem/TRANG-GHEP.md`. Chữ đề xuất sửa Hiến chương: `…/DE-XUAT-HIEN-CHUONG.md` (cùng thư mục) — là hình thức Hiến chương của A, B, không phải quyết định thứ tư.
- **Loại:** việc lớn — đăng nhập, dữ liệu (cột mới ở `staff`, `dk_policy`; bảng dấu mới ở `parties`; dựng lại hai trigger), quyền (một tác nhân, một ô), tiền (cổng trả sau), luật (Hiến chương 5.29, bảng thi hành 5.11, 5.29). **Cửa:** hai chiều về hành vi (tắt công tắc là về đường cũ); một chiều với tài khoản đã mở, email đăng nhập đã ghi và nhật ký.
- **Xây trên lỗ đang hở: HC-5.19** (sao lưu, khôi phục thử; `docs/quyen-hoan.json`). Lý do xin xây: migration chỉ thêm cột có mặc định, thêm một bảng chỉ-thêm và dựng lại trigger thêm vế (chỉ siết); không xoá dòng, không đổi số tiền nào đã có; công tắc gieo tắt nên bản phát hành không đổi hành vi cho tới khi chủ bật; phần cơ sở dữ liệu đã diễn tập khôi phục đạt 2026-12-03.
- **Thay một phần** (chỉ cho ca «mở ngay» ở Đ1): ADR-0206 Đ1 (hai luật xuyên suốt) và Đ8 dòng «Dò xem số điện thoại, email nào đã có tài khoản»; ADR-0207 Đ1 (hai bước, hai người) và Đ7 (tài khoản tắt, xin mã mới trước khi đặt PIN); ADR-0186 Đ1 (câu «chỉ mã định giờ được dùng tác nhân» — thêm một ngoại lệ có tên). **Mở rộng:** ADR-0206 Đ3, Đ9 (chính sách thêm một công tắc); ADR-0219 Đ1 (người xác minh làm thêm hậu kiểm); ADR-0168, ADR-0230, ADR-0237 (trả sau và «Trả lúc check-in» thêm một điều kiện theo bên đặt). **Giữ nguyên:** ADR-0001 (số, email đăng nhập khác liên hệ), ADR-0016 (Face ID), ADR-0074 (lớp hai), ADR-0125 (người kiểm «Hồ sơ của tôi»), ADR-0209 (cấp mặc định), ADR-0210 (dấu xác minh, Đ5 «không luật nào đọc»), ADR-0255, ADR-0256 (ô bắt buộc).
- **ADR-0248, ADR-0249** (accepted 9/12 trên các nhánh đã dừng, chưa bao giờ vào bản chính): **không áp**. ADR này dùng lại khuôn của ADR-0249 (tác nhân, câu chốt, bài tác nhân) và ADR-0248 Đ3 (cổng tiền), viết trên chữ hiện hành của bản chính.
- **Kernel 18:** dòng 1 (định danh: email đăng nhập, tác nhân mở tài khoản), 2 (hồ sơ sinh không qua người), 4 (quyền: bên đặt chờ hậu kiểm hẹp hơn, ô của tác nhân), 9 (luồng: duyệt trước thành hậu kiểm), 10 (công tắc trong chính sách đăng ký), 12 (nhật ký tác nhân đứng tên). Tờ khai `docs/kernel-18.md` sửa cùng lần lưu thi công.

## Bối cảnh

Hôm nay (bản chính máy `295180d12`, bản chạy thật 3.87) người đăng ký nhập email, mã 6 số, điền phiếu (ô bắt buộc do Toàn quyền chọn, ADR-0255), rồi chờ hai người khác nhau: Quản lý bán hàng hoặc Toàn quyền xác minh, Quản trị, Nhân sự hoặc Toàn quyền duyệt (ADR-0219). Lô duyệt sinh tài khoản tắt; người đăng ký xin một mã email mới rồi tự đặt mã PIN; sau đó đăng nhập bằng **số điện thoại và PIN 6 số** — `POST /api/auth/login` không nhận gì khác, `staff.phone` là số đăng nhập duy nhất, còn email trong Danh bạ không duy nhất (ADR-0001 mục 8).

Chủ dự án 10/12 muốn đặt mã PIN ngay trên phiếu, đăng nhập bằng số hoặc email, và «phê duyệt là bước hậu kiểm». Chủ chọn: 1-a (dùng ngay nhưng chưa trả sau kiểu nào tới khi một người hậu kiểm «Đạt»), 2-a (số, email trùng Danh bạ hoặc trùng tài khoản thì chờ văn phòng như hôm nay), 3-a (email đăng nhập cùng bản, chỉ cho tài khoản tự đăng ký). Việc này đi ngược Hiến chương 5.29; chủ đã được báo một lần trong đặc tả.

## Quyết định

**Đ1 — Khi nào máy mở tài khoản (A).**
1. Ngay sau khi lô «gửi phiếu» thành công, trong cùng lời gọi `POST /api/dang-ky/phieu/gui`, **một hàm duy nhất** của `dang-ky` (tên giữ chỗ `moNgaySauKhiGui`, ở tệp riêng duy nhất được dựng tác nhân) chạy dưới tác nhân mới `TU_MO_TAI_KHOAN`, giữ **đúng một ô** `registration.auto_open`. Hàm hỏi `can(tác nhân, "registration.auto_open")` trước khi đọc gì để ghi. Gửi phiếu và mở là **hai lô liền nhau**: lô mở hỏng thì phiếu đứng ở `CHỜ XÁC MINH` như mọi phiếu.
2. **Điều kiện, đọc hết rồi mới quyết, thiếu một là không mở:** (a) công tắc «Mở tài khoản ngay» của dòng chính sách hiệu lực đang bật; (b) phiếu cá nhân, **không** phần tổ chức, **không** mã mời vào tổ chức; (c) lần gửi đầu (phiếu chưa qua tay văn phòng); (d) thân lệnh có mã PIN hợp lệ (`validateFreshPin`) và lệnh đến **trong 30 phút** kể từ lúc người đăng ký nhập mã email mở phiên đang dùng (mốc nằm trong cookie ký); (e) số điện thoại đã chuẩn hoá chưa là số đăng nhập, email đã chứng minh chưa là email đăng nhập của tài khoản nào (kể cả tài khoản ngưng, ở Thùng rác); (f) không hồ sơ nào — kể cả đã gộp, ở Thùng rác — có liên hệ trùng số hoặc email, đọc qua một hàm công bố của `parties` chỉ trả đúng/sai (tên giữ chỗ `coHoSoMangLienHe`).
3. **Không mở thì mọi ca giống nhau:** cùng mã trạng thái, cùng thân với phiếu thường hôm nay («Văn phòng sẽ xem phiếu và báo bạn qua email»), chạy đủ chuỗi tra theo một thứ tự cố định; **mã PIN bị bỏ, không ghi vào bảng nào**. Phiếu đi đúng đường xác minh, duyệt, kích hoạt của ADR-0207, ADR-0219. Riêng (d) quá 30 phút: máy chủ trả mã riêng `can_ma_moi`, trang xin mã email mới rồi gửi lại (lỗi của chính phiên người đó, không lộ gì về người khác).
4. Đang bảo trì thì route gửi phiếu đã bị chặn (ADR-0206 Đ8), nên không có lô mở. Đây là khác biệt có tên với ADR-0186 Đ7 (bảo trì không chặn tác nhân định giờ).

**Đ2 — Lô mở (A).** Dùng lại lô duyệt của ADR-0207 Đ5 với người làm là tác nhân, khác ba chỗ:
1. **Câu chốt** `dk_decision_guard` (dựng lại từ bản mới nhất lúc thi công, chỉ thêm vế): người quyết là tác nhân thì `RAISE` khi công tắc của dòng chính sách hiệu lực không bật, khi bản khai có phần tổ chức hoặc mã mời, khi kết luận Danh bạ khác «hồ sơ mới», khi phiên bản bản khai khác 1. Vế ngược: người xác minh là tác nhân mà người quyết không phải tác nhân thì `RAISE`. Điều (e), (f) là kiểm ở máy chủ (trigger `dang-ky` không đọc bảng của `parties`, `staff`); chỉ mục duy nhất của số và email đăng nhập là lưới cuối cho hai lời gọi song song.
2. **Tài khoản bật ngay** (`active = 1`) với PIN người đăng ký vừa đặt, băm như mọi PIN, và email đăng nhập (Đ6) trong cùng câu của `staff`. Không bước kích hoạt, không thư «đã duyệt»; phiếu sang `ĐÃ DUYỆT` có luôn mốc kích hoạt trong cùng lô.
3. **Không ghi dòng xác minh** (`pty_verification`): chưa ai kiểm, nên hồ sơ mang «Chưa xác minh» theo ADR-0210. Giá trị đã khai vẫn ghi lên hồ sơ như lô hôm nay; cấp mặc định ADR-0209 áp lúc mở; đặt dấu «chờ hậu kiểm» (Đ5.1) trong cùng lô.
Nhật ký `staff_created` mang `agent_code = 'TU_MO_TAI_KHOAN'`, `staff_id` rỗng (ADR-0186 Đ4). Cột người làm của các câu `parties`, `staff`, `pricing` trong lô: kiểm từng cột lúc thi công, cột có khoá ngoại tới tài khoản thì ghi rỗng; không dựng tài khoản giả cho tác nhân.

**Đ3 — Ngoại lệ có tên của ADR-0186 Đ1 (A).** `TU_MO_TAI_KHOAN` là tác nhân đầu tiên chạy trong một lời gọi công khai; ngoại lệ chỉ cho đúng tác nhân này, đúng hàm ở Đ1.1, đúng một chỗ gọi (route gửi phiếu). Bài tác nhân (`src/tac-nhan-tu-dong.test.ts`) siết xuống mức hàm: thêm đúng một tệp dựng; hàm chỉ được nhập ở tệp route gửi phiếu; chuỗi mã tác nhân chỉ ở bản đồ quyền, tệp của hàm, tệp nhãn nhật ký và bài kiểm.

**Đ4 — Hậu kiểm một người (A).**
1. Danh sách «Chờ hậu kiểm» ở trang hàng chờ phiếu đăng ký (ô `registration.queue.view`): tài khoản do tác nhân mở mà chưa có kết luận «Đạt» hay «Ngưng tài khoản», kèm lúc mở, vai, có phiếu tự khai đang chờ hay không, lối sang hồ sơ; tên hồ sơ chỉ hiện khi người xem giữ `party.view`.
2. Ba kết luận, route mới cổng `office`, hỏi `registration.verify` **và** `party.view` (Quản lý bán hàng, Toàn quyền — ADR-0219): **«Đạt»** (bắt buộc đánh dấu «Đã gọi số điện thoại»; gỡ dấu chờ hậu kiểm); **«Cần bổ sung»** (chọn mục còn thiếu từ danh sách đóng lý do của ADR-0207 Đ3; gửi một thư mới chỉ mang lời báo, không tên, không số, không liên kết — khuôn ADR-0206 Đ13; đối tác thấy thẻ trên trang chủ trỏ tới «Hồ sơ của tôi»; dấu giữ nguyên); **«Ngưng tài khoản»** (dùng câu ngưng sẵn có của `staff` trong cùng lô; chỉ cho tài khoản **còn chờ hậu kiểm** — ngoài phạm vi đó ngưng vẫn là việc của `account.edit`).
3. Mỗi kết luận là một lô có câu chốt cùng khuôn Đ2.1 (chèn dòng kết luận vào `dk_decision`; trigger `RAISE` nếu tài khoản không do tác nhân mở hoặc đã có «Đạt»/«Ngưng»), một dòng nhật ký do người kết luận đứng tên, không số điện thoại, email.
4. **Một người thay hai người** (nới luật tách nhiệm vụ của Hiến chương 5.28, 5.29 cho đúng ca này): tác nhân mở, một người hậu kiểm. Phần đối tác bổ sung ở «Hồ sơ của tôi» vẫn do Quản trị, Nhân sự, Toàn quyền kiểm (ADR-0125 không đổi); người hậu kiểm đọc hồ sơ hiện hành rồi quyết.

**Đ5 — Cổng tiền (B).**
1. **Dấu «chờ hậu kiểm» nằm ở hồ sơ**, module `parties` là chủ bảng (bảng chỉ-thêm mới, tên giữ chỗ; một dòng đặt khi mở, một dòng gỡ khi «Đạt»), chỉ `dang-ky` gọi câu ghi qua hàm công bố của `parties`, trong lô mở và lô «Đạt». `billing`, `orders` đọc qua **view công bố của `parties`** (cạnh `billing → parties`, `orders → parties` đã có — **không thêm cạnh module**). Không đọc dấu xác minh (ADR-0210 Đ5 giữ nguyên). Đối tác cũ, hồ sơ văn phòng tạo, hồ sơ sinh từ lệnh duyệt của người: không bao giờ chờ hậu kiểm.
2. **Hàm quyết trả sau duy nhất** `quyetTraSau` (`src/shared/tra-sau.ts`) nhận dữ kiện `choHauKiem` là **tham số bắt buộc** (không mặc định); đúng thì từ chối với mã `cho_hau_kiem` **trước mọi nhánh** (theo dịch vụ lẫn theo hạn mức, kể cả khi đã có hạn mức). Cổng lưu, cổng xác nhận, cổng sửa tăng đều đi qua hàm này.
3. **«Trả lúc check-in»** (đường riêng, ADR-0237): bên đặt chờ hậu kiểm thì không chọn được, ở lập đơn, lưu nháp và mọi cửa xác nhận (`kiemCongXacNhan`), theo **bên đặt** nên kể cả đơn văn phòng lập thay. **Đổi bên đặt** một đơn trả sau hoặc «Trả lúc check-in» sang hồ sơ chờ hậu kiểm ⇒ 409.
4. **Lưới cuối ở cơ sở dữ liệu** (Hiến chương 5.1): trigger ở câu ghi đơn của `orders` `RAISE` khi đơn đã xác nhận (hoặc vừa xác nhận) là trả sau hoặc mang «Trả lúc check-in» mà bên đặt nằm trong view chờ hậu kiểm của `parties`. Dựng lại trigger từ bản mới nhất, chỉ thêm vế.
5. **Bất biến** (số giữ chỗ `R-DK-9`, mức lỗi, `scripts/audit-checks.mjs`): không đơn nào thành trả sau hoặc mang «Trả lúc check-in» vào lúc bên đặt đang chờ hậu kiểm (so mốc đơn thành trả sau, không so lúc lập).
6. Câu báo cho đối tác: «Trả sau mở sau khi Tour Đảo kiểm tài khoản của bạn.» (chữ mới, chờ chọn).

**Đ6 — Email đăng nhập (C).**
1. `staff` thêm cột email đăng nhập (chữ thường đã chuẩn hoá, **duy nhất khi có giá trị**, kể cả tài khoản ngưng, ở Thùng rác). Chỉ lô mở của tác nhân ghi, chép từ danh tính email đã chứng minh của phiếu (`dk_identity`). Bản này không có route sửa hay xoá; tài khoản khác không có. Email đăng nhập khác email liên hệ và khác email của lớp hai (ADR-0001, ADR-0074).
2. `POST /api/auth/login` nhận **một ô định danh**: có «@» thì tra theo email đăng nhập, không thì theo số như hôm nay. Mọi ca sai (định danh lạ, PIN sai, tài khoản ngưng) trả **cùng một thân**. Bộ chống dò PIN thêm không gian khoá theo email (cùng trần với khoá theo số); khoá theo địa chỉ mạng giữ nguyên. Turnstile, cổng bảo trì (tra tài khoản theo email như theo số), cổng lớp hai giữ nguyên thứ tự. Không thêm cửa cấp phiên: bài «bốn cửa cấp phiên» giữ bốn.
3. Màn Đăng nhập: ô «Số điện thoại hoặc email». Trang «Tôi» hiện «Đăng nhập bằng: số … hoặc email …» (chỉ đọc). Face ID, Đổi PIN, văn phòng đặt lại PIN: không đổi.

**Đ7 — Công tắc và phần trang đăng ký.** `dk_policy` thêm cột công tắc «Mở tài khoản ngay» (gieo **tắt**); màn Chính sách đăng ký (ô `registration.policy.write`, chỉ Toàn quyền) bật, tắt, ghi dòng chính sách mới có nhật ký như công tắc «Nhận đăng ký mới». Cấu hình công khai của trang đăng ký trả **chỉ** trạng thái công tắc, để trang hiện ô PIN và câu «Bạn sẽ đăng nhập bằng số điện thoại … hoặc email … cùng mã PIN này.» khi công tắc bật và phiếu không có phần tổ chức. Route gửi phiếu nay mang PIN trong thân nên khai vào danh sách đường có bí mật (`src/shared/lan-gui-bi-mat.ts`). Không đặt trần số tài khoản mỗi ngày (đặc tả mục 6.4): thấy rác thì tắt công tắc.

## Giới hạn phải nói thẳng

- **Dò được số, email đã quen:** người có một hộp thư gõ số hay email của người khác, thấy «tài khoản đã mở» hay «văn phòng sẽ xem», suy ra số hay email đó đã có trong Danh bạ chưa. Chủ chấp nhận ở câu A ngày 8/12 và câu 2-a ngày 10/12; bật công tắc là chấp nhận, tắt là hết. Thời gian trả lời giữa ca mở và ca không mở **khác nhau** (ca mở chạy thêm một lô); chưa đo, nằm trong phần lộ này.
- **Chiếm số của người khác:** số chưa có trong Danh bạ thì kẻ chiếm thành chủ số đăng nhập; người thật đăng ký sau rơi vào ca chờ văn phòng. Lớp bù: hậu kiểm bắt buộc gọi số; tài khoản chiếm số không trả sau được.
- **Người giữ quyền xác minh tự đăng ký đối tác giả** rồi tự «Đạt»: máy không bắt (người mở là tác nhân). Lớp bù: nhật ký.
- **Ai có một hộp thư cũng xem được giá đối tác và hoa hồng** khi công tắc bật (chủ chấp nhận ở câu 1-a).
- **Một người, hai số:** máy sinh hồ sơ trùng; văn phòng gộp (ADR-0068).

## Phương án bị loại

- **Vào thẳng Nền tảng sau khi gửi phiếu:** thêm cửa cấp phiên thứ năm; «lập tức đăng nhập được» đạt được mà vẫn qua màn Đăng nhập (đặc tả mục 6.3).
- **Trả sau ngay, hậu kiểm chỉ để ngưng** (câu 1-b), **mở cả ca trùng** (câu 2-b), **email làm bản sau** (câu 3-b): chủ không chọn.
- **Email đăng nhập là liên hệ trong Danh bạ:** liên hệ không duy nhất (ADR-0001 mục 8), một email có thể nằm ở nhiều hồ sơ.
- **Tác nhân chạy theo giờ (Cron)** để khỏi cần ngoại lệ ADR-0186 Đ1: mất «lập tức».
- **Giữ PIN trong phiếu cho ca chờ văn phòng:** đặt một bí mật đăng nhập vào bảng `dk_*` trước khi có tài khoản; không cần, vì ca đó đặt PIN sau khi duyệt như hôm nay.
- **Dấu chờ hậu kiểm ở `dang-ky`, tiêm vào `billing`/`orders`** (khuôn ADR-0248): trigger của `orders` không đọc được, mất lưới cơ sở dữ liệu của Hiến chương 5.1.
- **Chạy lại các nhánh ADR-0248, 0249:** đè phiếu ô bắt buộc 3.84 đang chạy.
- **Mật khẩu chữ thay PIN:** đổi mô hình chống dò và Face ID; chủ nói «mật khẩu» theo nghĩa thường.

## Bài kiểm (đỏ trước, xanh sau)

1. Phiếu không trùng, công tắc bật: một lời gọi gửi phiếu ⇒ tài khoản bật, đăng nhập được bằng số **và** bằng email với PIN vừa đặt; nhật ký mang mã tác nhân; hồ sơ có dấu chờ hậu kiểm.
2. Mọi ca không mở — công tắc tắt, số là số đăng nhập, email là email đăng nhập, số hay email trùng liên hệ (hồ sơ thường, đã gộp, ở Thùng rác), phần tổ chức, mã mời, lần gửi thứ hai — trả thân `deepEqual` với phiếu thường; không dòng `staff` mới; không bảng `dk_*` nào chứa PIN.
3. Câu chốt: chèn quyết định của tác nhân khi công tắc tắt, có phần tổ chức, kết luận khác «hồ sơ mới», phiên bản khác 1 ⇒ cả lô hỏng.
4. `quyetTraSau` không nhận lời gọi thiếu `choHauKiem` (kiểu); `choHauKiem = true` ⇒ `cho_hau_kiem` ở mọi nhánh; «Trả lúc check-in» bị chặn ở lập, lưu nháp, xác nhận, đổi bên đặt, kể cả người lập là văn phòng; trigger đơn `RAISE` khi bỏ qua máy chủ.
5. Đăng nhập bằng email: sai email, sai PIN, tài khoản ngưng cùng thân với ca sai số; bộ đếm khoá theo email; bảo trì chặn theo email; bài bốn cửa vẫn xanh.
6. Hậu kiểm: người thiếu ô ⇒ 403; «Đạt» thiếu «Đã gọi» ⇒ 409; sau «Đạt» trả sau mở; «Ngưng tài khoản» với tài khoản không chờ hậu kiểm ⇒ 409; kết luận lần hai ⇒ câu chốt.
7. Tác nhân: đúng một ô, không ô tiền; gọi hàm mở từ route khác ⇒ bài tác nhân đỏ.
8. Route gửi phiếu nằm trong danh sách đường có bí mật; nhật ký không chứa PIN, số, email.
Mỗi rào mới phải quan sát đỏ một lần (sửa cố ý → đỏ → hoàn nguyên) rồi mới ghi `docs/SO-HANG-RAO.md` (Hiến pháp P16).

## Đối chiếu

- **Theo Oracle:** định danh sinh sớm được, quyền theo vai và phạm vi do người có trách nhiệm mở (Oracle 4): tài khoản dùng ngay nhưng quyền tiền chờ người «Đạt». Tác nhân có định danh riêng, đi qua đúng lệnh duyệt như người, không quyết tiền (Oracle 6, C9). Luật sát dữ liệu (Oracle 3, C5): câu chốt và trigger đơn. Một người một hồ sơ (Oracle 1, C3): máy chỉ sinh «hồ sơ mới» khi không trùng, ca trùng về tay người.
- **Theo MWG:** một nơi sinh (T2, C2): tài khoản đối tác vẫn chỉ sinh từ lô duyệt, người hay máy bấm; kiểm soát bằng thiết kế (T3): cổng tiền ở máy chủ và cơ sở dữ liệu, không chỉ ẩn nút.
- **Kernel 18:** dòng 1, 2, 4, 9, 10, 12 (đầu trang).
- **Chọn:** chạy tác nhân trong lời gọi gửi phiếu, dấu chờ hậu kiểm ở hồ sơ. Đúng quy mô (C14): một công tắc, không trần, một bảng chỉ-thêm, không cạnh module mới, không dịch vụ ngoài. **Lệch có tên:** ADR-0186 Đ1 (Đ3), ADR-0206 Đ8 (phần lộ ở «Giới hạn»), ADR-0207 Đ1, Đ7 (Đ2, Đ4), Hiến chương 5.28, 5.29 (đề xuất sửa kèm theo).

## Hệ quả

- **Được:** người có số và email mới đăng ký, đặt PIN, đăng nhập bằng số hoặc email và gửi đơn thanh toán ngay mà không chờ ai; văn phòng chỉ còn phiếu trùng, phiếu công ty và danh sách hậu kiểm.
- **Mất:** phần lộ và các giới hạn ở trên; thêm một luật tiền theo bên đặt.
- **Việc của chủ trước khi bật công tắc:** đặt cấp mong muốn (ví dụ cấp 6) ở ô «Cấp cho đối tác tự đăng ký» (ADR-0209); nếu Nền tảng đã lên App Store hay CH Play thì xét lối xin xoá tài khoản trong ứng dụng (ADR-0200 Đ4, còn proposed). AI chưa kiểm Nền tảng đã lên kho chưa.
- **Chưa kiểm:** dữ liệu thật có email trùng giữa các hồ sơ không (ảnh hưởng số phiếu rơi vào ca chờ văn phòng, không ảnh hưởng luật).

## Hoàn tác

Tắt công tắc là đủ: từ lời gọi kế tiếp mọi phiếu đi đường cũ, và câu chốt chặn cả lời gọi đang chạy. Tài khoản đã mở, email đăng nhập, dấu chờ hậu kiểm giữ nguyên (văn phòng ngưng từng tài khoản nếu cần; cổng tiền vẫn chặn). Phát hành lại bản trước: cột, bảng mới để nguyên (mã cũ không đọc); tài khoản đã mở vẫn đăng nhập được bằng số; vế mới của trigger chỉ siết, để nguyên không hại — nhưng bản cũ không còn cổng máy chủ cho dấu chờ hậu kiểm, nên trước khi lùi phải tắt công tắc và «Đạt» hoặc «Ngưng» hết danh sách.

## Tên giữ chỗ (kiểm kê lúc thi công)

`TU_MO_TAI_KHOAN`, `registration.auto_open`, `moNgaySauKhiGui`, `coHoSoMangLienHe`, `can_ma_moi`, `cho_hau_kiem`, `choHauKiem`, `R-DK-9`, cột công tắc của `dk_policy`, cột email đăng nhập của `staff`, bảng dấu chờ hậu kiểm của `parties` và view của nó, route hậu kiểm. Số migration lấy lúc thi công (số lớn nhất trong `migrations/` của mọi nhánh chưa gộp + 1, `CLAUDE.md` §10). Đổi tên lúc thi công thì sửa kế hoạch, không sửa ADR này sau khi duyệt.

## Câu duyệt mẫu

> Duyệt ADR-0257 (ba quyết định A, B, C); sửa Hiến chương 5.29 và dòng 5.11, 5.29 của bảng thi hành theo đề xuất; cho phép xây trên HC-5.19, có ghi lý do.
