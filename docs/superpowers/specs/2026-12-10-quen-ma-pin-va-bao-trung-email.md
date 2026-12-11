# Bản 1 — «Quên mã PIN» qua email đăng nhập, và báo trùng email ngay sau khi nhập mã đăng ký

> Đặc tả ngắn (khuôn `MAU-DAC-TA-NGAN.md`). Trạng thái: **chủ duyệt** 2026-12-10, nguyên văn «1-a, 2-a, 3-a, duyệt đặc tả bản 1» (câu 2 = a: Toàn quyền không dùng đường này). Lời duyệt đặc tả chưa phải lời duyệt ADR-0263; chưa thi công trước khi ADR được duyệt. Soạn 2026-12-10, phiên lập kế hoạch (P15), chưa viết mã. Đặc tả tổng: `2026-12-10-ra-soat-dang-ky-va-dang-nhap.md` (bản đồ luồng, chia bản). Trong Nền tảng «mật khẩu» là **mã PIN 6 số**; chữ trên màn dùng «mã PIN», không dùng «mật khẩu».

## 1. Việc gì, cho ai, vì sao
Hôm nay ai quên mã PIN phải gọi văn phòng đặt lại (hoặc tự đặt bằng Face ID nếu đã bật). Bản này cho **mọi tài khoản đã có email đăng nhập** (cột có từ 3.89, ai cũng tự thêm được từ 3.91) tự lấy lại mã PIN: bấm «Quên mã PIN?» ở màn Đăng nhập, nhận mã 6 số qua email, đặt mã PIN mới. Cùng bản, người đăng ký ở `/dang-ky` dùng một email **đã là email đăng nhập** sẽ được báo ngay sau khi nhập đúng mã email (lúc đó họ đã chứng minh giữ hộp thư), thay vì điền hết phiếu rồi rơi vào hàng chờ văn phòng mà không biết vì sao.

## 2. Xong khi (ví dụ nhìn thấy được)
1. Đối tác có email đăng nhập `an@vidu.com`, quên PIN: màn Đăng nhập › «Quên mã PIN?» › gõ email, qua bước xác minh người thật › bấm «Gửi mã» › thấy «Nếu email này dùng để đăng nhập một tài khoản, mã đã được gửi.» › nhập mã 6 số, mã PIN mới hai lần › «Đã đặt mã PIN mới. Hãy đăng nhập.» › đăng nhập bằng email hoặc số cùng PIN mới, qua lớp hai như cũ nếu tài khoản có lớp hai. **Không có phiên nào được cấp ở bước đặt PIN**: bài «bốn cửa cấp phiên» vẫn bốn.
2. Gõ email lạ, email của tài khoản ngưng, ở Thùng rác, chưa kích hoạt, hoặc tài khoản Toàn quyền (theo câu 2): cùng câu, cùng mã trạng thái như ví dụ 1, không thư nào đi. Thời gian trả lời không lộ (máy làm cùng số bước đếm như ca có tài khoản).
3. Đặt PIN mới xong: mọi máy khác của tài khoản bị đăng xuất; khoá «sai PIN quá nhiều» (theo số, theo email, lớp hai) được gỡ; máy được tin ở lớp hai bị thu hồi — đúng như «Đổi PIN». Face ID (passkey) **giữ nguyên** như khi tự đổi PIN (ADR-0016 Đ6). Nhật ký một dòng mới «Đặt lại mã PIN qua email», không chứa email hay mã.
4. Mã sai 5 lần thì hết dùng; mã sống 10 phút; gửi mã mới thì mã cũ hết dùng. Mã của việc này không dùng được ở thêm email đăng nhập, lớp hai, đăng ký, và ngược lại (mỗi việc một mục đích riêng). Trần: 3 thư / 15 phút / địa chỉ, 10 lần / 15 phút / địa chỉ mạng, 60 thư / giờ toàn Nền tảng — khoá riêng, không chung khoá đăng nhập. Thiếu khoá Turnstile thì trả 503 «tạm ngừng», như đăng ký.
5. Trang «Quên mã PIN» có câu: chưa có email đăng nhập thì «liên hệ Tour Đảo để được đặt lại»; đã bật Face ID trên máy này thì có thể «Đặt PIN mới bằng Face ID» ở trang Tôi (ADR-0016 Đ2b). Đang bảo trì: lệnh gửi mã và đặt PIN bị chặn như mọi lệnh ghi của người chưa có tài khoản.
6. `/dang-ky`: người gõ `an@vidu.com` (đã là email đăng nhập của tài khoản đang hoạt động), nhập đúng mã › **không** mở phiếu mới › thấy «Email này đã có tài khoản Tour Đảo.» với hai nút «Đăng nhập» và «Quên mã PIN?» (sang trang Quên mã PIN; email điền sẵn qua `sessionStorage` như `veDaMo` của ADR-0257, **không** qua địa chỉ trang, để email không lọt vào nhật ký máy chủ, lịch sử trình duyệt; phải xin mã mới — mã đăng ký không dùng để đặt PIN). Câu báo kèm dòng «Muốn đăng ký thêm công ty của bạn, hãy liên hệ Tour Đảo.»
7. Thứ tự xét ở bước nhập mã đăng ký: (a) email đang có phiếu mở → vào lại phiếu như hôm nay; (b) phiếu đã duyệt, tài khoản chưa kích hoạt → bước đặt PIN như hôm nay; (c) email là email đăng nhập của tài khoản đang hoạt động → ví dụ 6; (d) của tài khoản ngưng hoặc ở Thùng rác → «Email này gắn với một tài khoản đang ngưng. Hãy liên hệ Tour Đảo.», không mở phiếu; (e) còn lại → mở phiếu như hôm nay. Email chỉ trùng **liên hệ** trong Danh bạ (không phải email đăng nhập) thì không báo gì, đi như hôm nay.
8. `npm test`, typecheck 0 lỗi, e2e (gieo mã bằng SQL như `gieoMaEmail`), đo khung xanh; người kiểm độc lập làm phép sửa cố ý cho mỗi rào mới (mã khác mục đích, cùng câu cho ca lạ, không cấp phiên, Toàn quyền bị loại); người chấm giao diện chấm màn Đăng nhập, Quên mã PIN, bước nhập mã của `/dang-ky` ở khổ 390 và 1280.

## 3. Không làm lần này
Báo trùng **số điện thoại** (bản 2, cần sửa Hiến chương 5.29); phần tổ chức trùng mã số thuế (bản 2); lấy lại PIN bằng số điện thoại, SMS, Zalo; Google, Apple; bắt mọi tài khoản phải có email; văn phòng đặt hộ email; tự gỡ email đăng nhập.

## 4. Loại việc
- [x] **Việc lớn** (định danh, bí mật, bảng mã mới, route công khai mới) ⇒ người kiểm độc lập chỉ đọc, e2e.
- **Cần ADR (số 0263, lấy lại lúc viết):** thay ADR-0206 Đ8 dòng «Không route nào … trả lời đã có tài khoản» cho đúng ca «đã chứng minh hộp thư»; thêm đường đặt PIN thứ ba (bên cạnh văn phòng đặt lại và Face ID). Hai route công khai mới phải có mục `congKhai` (`lan-gui-mien.ts`) và `BI_MAT` (`lan-gui-bi-mat.ts`); ADR-0259 đã phải nâng trần gói Đơn hàng vì đúng tệp này — **dự trù xin nâng trần** (con số đo lúc thi công). Không sửa Hiến chương: 5.29 chỉ nói về phiếu đã gửi; bản này không đổi câu trả lời khi gửi phiếu. Câu cuối 5.29 («cửa công khai nào thêm sau cũng theo điều này») vẫn đúng với «Quên mã PIN»: cửa này không cấp phiên, không sinh hồ sơ hay tài khoản, chỉ đổi bí mật của một tài khoản đang hoạt động sau khi chủ hộp thư chứng minh.
- **Chạm tệp của phiên «Nâng cấp trang giới thiệu»:** `src/modules/dang-ky/xin-ma-route.ts` (bước nhập mã), `web/dang-ky.ts` (bước nhập mã). Thi công sau khi phiên đó đã nhập vào bản chính.
- **Kernel 18:** dòng 1 (định danh: đường đặt PIN mới), 4 (route công khai mới), 12 (nhật ký mới), 16 (thư mới).

## 5. Câu hỏi cho chủ (trong đặc tả tổng)
Chỉ câu 2 áp cho bản này: Toàn quyền có được lấy lại PIN qua email không. Câu 1 (số điện thoại) thuộc bản 2.

## 6. Điều AI tự quyết (chủ bác được)
- Không cấp phiên sau khi đặt PIN: người dùng đăng nhập lại, nên lớp hai và cổng bảo trì áp nguyên vẹn.
- Giữ Face ID khi đặt lại qua email, như tự đổi PIN; khác văn phòng đặt lại (gỡ hết) vì người làm là chính chủ hộp thư.
- Không gửi thư «PIN vừa đổi»: thư mã vừa tới chính hộp thư đó.
- Một điểm yếu phải nói: tài khoản có lớp hai **gửi mã qua cùng email** thì người chiếm được hộp thư qua cả hai bước. Hôm nay máy không chặn lớp hai email trùng email đăng nhập. Bản này không đổi điều đó; đã ghi `BL-LOP-HAI-CUNG-HOP-THU` (`docs/BACKLOG.md` mục 87) để chủ quyết sau. Duyệt bản 1 là chấp nhận điểm yếu này.
- Người đã có tài khoản muốn đăng ký thêm công ty: ca (c) chặn họ mở phiếu mới vì hôm nay phiếu đó cũng không thành được (số đăng nhập đã thuộc tài khoản cũ); câu báo chỉ họ liên hệ Tour Đảo. Đường tự làm ghi `BL-CO-TK-DANG-KY-TO-CHUC`.
- Tên mới («Quên mã PIN?», tên trang, câu báo, chủ đề thư) vào `docs/BANG-THAM-CHIEU.md` ở trạng thái «chờ chọn».

## Đối chiếu
- **Oracle:** lấy lại bí mật đăng nhập qua kênh đã chứng minh trước đó (email đăng nhập), không lộ tài khoản nào tồn tại, có dấu vết; bí mật đổi thì phiên cũ hết.
- **MWG:** việc của người dùng thì người dùng tự làm, văn phòng bớt việc; bản nhỏ nhất dùng được ngay cho người đã có email.
- **Đúng quy mô:** dùng lại khuôn mã email của ADR-0259 (bảng mã, băm, trần), không thêm dịch vụ ngoài, không thêm vai.
