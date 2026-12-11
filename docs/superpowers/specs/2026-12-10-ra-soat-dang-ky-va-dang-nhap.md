# Rà soát đăng ký, đăng nhập: báo trùng, quên mã PIN, Google, Apple, Zalo — đặc tả tổng

> Trạng thái: **chủ đã trả lời** 2026-12-10, gõ trong khung trò chuyện, nguyên văn: «1-a, 2-a, 3-a, duyệt đặc tả bản 1». Tức: câu 1 (a) số trùng thì gửi thư tới email đăng nhập của tài khoản cũ, không báo trên màn; câu 2 (a) Toàn quyền không lấy lại PIN qua email; câu 3 (a) bản 1, 2 trước, Google, Apple, Zalo theo điều kiện ở mục 5. Soạn 2026-12-10, phiên lập kế hoạch (P15); chưa viết mã. Hồ sơ có ngày: viết xong là đóng băng. Đặc tả bản 1: `2026-12-10-quen-ma-pin-va-bao-trung-email.md`.
> Lời chủ, nguyên văn 10/12: «rà soát lại toàn bộ quá trình đăng ký tài khoản đối với cá nhân và doanh nghiệp … chưa có tính năng báo trùng tài khoản đã đăng ký (email và hoặc số điện thoại) … cần báo trùng và thiết kế luôn chức năng quên mật khẩu (báo về email …) … làm sẵn cổng đăng ký và đăng nhập với tài khoản Google và tài khoản Apple, đăng nhập với Zalo và hoặc lấy mật khẩu đăng nhập với Zalo».

## 1. Bản đồ luồng hôm nay (bản chạy thật 3.91)

**Đăng ký (`/dang-ky`, cá nhân và tổ chức dùng chung một trang).**
1. Gõ email, qua bước xác minh người thật, bấm «Gửi mã». Máy luôn trả cùng một câu, không tra tài khoản nào (ADR-0206 Đ8).
2. Nhập mã 6 số. Đúng thì có «phiên đăng ký» riêng (không phải phiên của Nền tảng) và một phiếu đang điền; email đã có phiếu mở thì vào lại phiếu đó.
3. Điền phiếu: loại đối tác, họ tên, số điện thoại, ngày sinh, địa chỉ, giấy tờ và hai ảnh căn cước, người giới thiệu; tuỳ chọn **phần tổ chức** (tên, mã số thuế, số giấy đăng ký kinh doanh và ảnh, địa chỉ, email hoá đơn, uỷ quyền) hoặc mã mời vào tổ chức có sẵn (ADR-0212, 0213). Ô bắt buộc do Quản trị hệ thống chọn (ADR-0255, 0256). Đồng ý chính sách riêng tư.
4. Gửi phiếu. Có hai đường:
   - **Đường văn phòng (đang chạy):** phiếu chờ xác minh (Quản lý bán hàng hoặc Toàn quyền) rồi chờ duyệt (Quản trị, Nhân sự hoặc Toàn quyền), hai người khác nhau. Duyệt xong có thư báo; người đăng ký quay lại `/dang-ky`, xin mã mới rồi tự đặt mã PIN (tài khoản «chưa kích hoạt» tới lúc đó).
   - **Đường mở ngay (ADR-0257, công tắc đang TẮT):** phiếu cá nhân, lần đầu, không phần tổ chức, số và email chưa có ở tài khoản nào và hồ sơ nào ⇒ mở tài khoản ngay với mã PIN đặt trên phiếu, chưa trả sau được tới khi hậu kiểm «Đạt».
5. Phiếu tổ chức luôn đi đường văn phòng; trùng mã số thuế, số giấy đăng ký kinh doanh do người xác minh xử lý khi đối chiếu Danh bạ (ADR-0212 Đ5).

**Đăng nhập.** Số điện thoại hoặc email đăng nhập (ADR-0257, 0259) + mã PIN 6 số; Face ID nếu đã bật (ADR-0016); lớp hai nếu tài khoản có. Quên PIN: văn phòng «Gỡ phiên + đặt lại PIN», hoặc tự đặt bằng Face ID ở trang Tôi. **Chưa có** lối «Quên mã PIN?» trên màn Đăng nhập. Google: ADR-0016 duyệt hướng từ 23/9 (chỉ liên kết khi đang đăng nhập), **chưa có dòng mã nào**. Apple, Zalo: chưa có quyết định.

**Chỗ người dùng hay vấp.**
- **Trùng mà không biết:** người đã có tài khoản (hoặc từng đăng ký) điền hết phiếu, ảnh căn cước, rồi chỉ thấy «Đã gửi phiếu»; văn phòng mới phát hiện trùng. Đây là lỗi chủ nêu.
- **Quên PIN** phải gọi văn phòng, trừ người đã bật Face ID trên đúng máy đó.
- **Hai lần xin mã** ở đường văn phòng: một lần lúc đăng ký, một lần lúc đặt PIN sau khi duyệt.
- Người dùng nghĩ «mật khẩu», Nền tảng gọi «mã PIN»: lối mới phải nói «Quên mã PIN?».

## 2. Cảnh báo một lần (Hiến chương 5.29; ADR-0206 Đ8)
Hôm nay máy **cố ý không báo trùng** để người lạ không dò được số, email nào đã là khách, đối tác của Tour Đảo. Báo trùng là mở một phần cửa đó. **Email thì an toàn**: báo sau khi người đó đã nhập đúng mã gửi tới hộp thư, tức họ đã chứng minh là chủ hộp thư, không lộ gì thêm. **Số điện thoại thì khác**: Nền tảng không gửi được mã SMS hay Zalo, nên không ai chứng minh được mình giữ số. Báo «số này đã có tài khoản» trên màn hình nghĩa là ai có một hộp thư bất kỳ cũng dò được số nào có trong Danh bạ (bị trần chặn bớt, không chặn hẳn). Chủ đã chấp nhận phần lộ tương tự khi bật «Mở tài khoản ngay» (câu A 8/12, câu 2-a 10/12); câu 1 dưới đây hỏi có mở rộng thêm không.

## 3. Chia bản và thứ tự (bản nhỏ nhất, chủ dùng được sớm nhất, trước)

| Bản | Người dùng được gì | Chủ phải làm ngoài Nền tảng | Luật cần |
|---|---|---|---|
| **1** | «Quên mã PIN?» qua email đăng nhập; `/dang-ky` báo ngay khi email đã có tài khoản | không | ADR mới (0263); không sửa Hiến chương |
| **2** | Báo trùng **số điện thoại** theo cách chủ chọn ở câu 1; phần tổ chức: báo trùng mã số thuế sớm ở phiếu theo cùng cách | không | ADR mới; **sửa Hiến chương 5.29** (câu «cùng một câu, cùng mã trạng thái») nếu chọn báo trên màn |
| **3** | Đăng nhập bằng Google (liên kết ở trang Tôi, đã có hướng ADR-0016), rồi «Tiếp tục với Google» ở bước đầu `/dang-ky` thay cho mã email | tạo ứng dụng ở Google Cloud, đặt bí mật | ADR mới thay một câu ADR-0016 Đ3; nấc 0 thử iPhone thật |
| **4** | Apple, cùng khuôn bản 3 | tài khoản Apple Developer có phí | ADR mới; ngoại lệ hẹp cho luật «lệnh ghi cùng site» nếu xin tên, email |
| **5** | Zalo: đăng nhập bằng Zalo đã liên kết; lấy lại PIN bằng Zalo theo mục 4 | ứng dụng Zalo; có thể cần Zalo OA | ADR mới |

Bản 1 và 2 độc lập với bên thứ ba nên đi trước. Bản 3–5 đều cần một **bảng liên kết danh tính ngoài** (ADR-0016 Đ5 đã dự kiến) và **thêm cách đăng nhập vào sổ phiên** (cột `method` của `aut_session` là tập đóng: dựng lại bảng, sửa bài «bốn cửa cấp phiên»); làm một lần ở bản 3, bản 4–5 dùng lại.

## 4. Google, Apple, Zalo: điều kiện đã tra

Tra trang chính thức ngày 10/12/2026 (trợ lý chỉ đọc); điều chưa thấy trong nguồn ghi «chưa xác nhận». Không dùng lại các điều «khá chắc» của bản 15/11 khi chưa tra lại.

**Google (bản 3).** Miễn phí (không thấy phí trong nguồn). Chủ tạo ứng dụng loại «Web application» ở Google Cloud, khai đúng đường quay về `https://booking.tourdao.vn/…`, chuyển ứng dụng sang «In production», khai trang chủ trên tên miền đã xác minh và đường dẫn chính sách riêng tư; muốn hiện tên, logo Tour Đảo trên màn xin quyền thì qua bước xác minh thương hiệu. Bí mật (`client_secret`) đặt bằng `wrangler secret put` (chủ tự chạy). Nhận diện người dùng bằng mã `sub`, không bằng email. Google **cấm** đăng nhập trong khung web nhúng của ứng dụng (vỏ iPhone ADR-0200 thuộc loại này); **ứng dụng cài từ màn hình chính iPhone (PWA) thì chưa xác nhận**, kể cả chuyện trang Google mở ra rồi có quay về đúng ứng dụng, đúng cookie không ⇒ nấc 0 thử iPhone thật trước khi viết mã. Nguồn: developers.google.com/identity/protocols/oauth2/web-server, …/policies; support.google.com/cloud/answer/15549049, 13464321.

**Apple (bản 4).** Phí **99 USD mỗi năm** (developer.apple.com/programs/enroll). Chủ tạo App ID, Services ID, khai tên miền và đường quay về; tạo khoá `.p8`; máy ký «bí mật khách» từ khoá đó, sống tối đa 6 tháng (phải thay định kỳ, ghi vào sổ hạn). Hai nguồn Apple **lệch nhau** về việc có phải có sẵn một ứng dụng trên App Store hay không (tài liệu nói có, trang trợ giúp chỉ đòi App ID) ⇒ chưa xác nhận, thử khi chủ có tài khoản. Xin tên hoặc email thì Apple **gửi kết quả bằng lệnh POST từ trang của Apple**: trái luật «lệnh ghi phải cùng site» và cookie thường không đi kèm ⇒ hoặc không xin gì (tên, email người dùng tự khai trên phiếu như hôm nay), hoặc một ngoại lệ hẹp có tên cho đúng một đường. Email có thể là địa chỉ ẩn của Apple; muốn gửi thư tới đó phải khai tên miền gửi thư với Apple. Không thử được trên máy local (Apple không nhận localhost). Luật 4.8 của kho Apple chỉ áp cho ứng dụng trên kho, không áp cho trang web.

**Zalo (bản 5).** Zalo **không phải OIDC**: đổi mã lấy access token, rồi hỏi thông tin; chỉ trả **mã người dùng riêng theo ứng dụng, tên, ảnh**. Tài liệu **không có email, không có số điện thoại** ⇒ Zalo không chứng minh được email cho phiếu, cũng không khớp được với số đăng nhập; chỉ dùng được làm «chìa khoá đã liên kết» (liên kết khi đang đăng nhập, như Google ở ADR-0016). Chủ tạo ứng dụng ở developers.zalo.me (cần OA doanh nghiệp hay không: chưa xác nhận). **Lấy lại PIN qua Zalo** có hai đường: (1) đăng nhập bằng Zalo đã liên kết rồi đặt PIN mới, khuôn «đặt PIN bằng Face ID» — không tốn phí; (2) gửi mã qua tin nhắn mẫu của Zalo (ZNS, nay là «ZBS Template Message»): cần Zalo OA, tài khoản Zalo Cloud nạp tiền trước, mẫu tin được duyệt, **đơn giá chưa xác nhận** ⇒ khuyến nghị đường (1). Nguồn: developers.zalo.me/docs/social-api/tham-khao/user-access-token-v4, …/tai-lieu/thong-tin-ten-anh-dai-dien, …/zalo-notification-service/bat-dau/gioi-thieu-zalo-notification-service-api.

**Chung cho cả ba.** Luồng chuyển trang bắt đầu bằng liên kết GET thì **không cần nới CSP** ở `public/_headers` (máy chủ đổi mã trực tiếp, không qua trình duyệt); chỉ nới `img-src` nếu hiện ảnh đại diện. Chính sách riêng tư phải thêm mục «đăng nhập bằng Google, Apple, Zalo» trước khi mở (Toàn quyền đăng phiên bản mới, ADR-0200). Xoá tài khoản thì gỡ liên kết; với Apple thì báo thu hồi phía Apple.

## 5. Câu hỏi cho chủ (ba câu, mỗi câu một khuyến nghị)

**Câu 1 — Báo trùng số điện thoại thế nào?** (email đã chốt cách an toàn ở bản 1)
- **(a) Khuyến nghị:** không báo trên màn; khi phiếu có số trùng một tài khoản, máy gửi thư «Số này đã có tài khoản Tour Đảo; hãy đăng nhập hoặc lấy lại mã PIN» tới **email đăng nhập của tài khoản đó**, còn phiếu đi đường văn phòng như hôm nay. Không lộ gì cho người lạ. Mất: tài khoản chưa có email đăng nhập thì không ai nhận thư, văn phòng vẫn xử lý.
- (b) Báo ngay trên màn (chỉ cho người đã nhập mã email, có trần), kèm nút «Quên mã PIN?». Được: người thật biết ngay. Mất: ai có hộp thư là dò được số nào có trong Danh bạ; phải sửa Hiến chương 5.29.
- (c) Giữ như hôm nay.

**Câu 2 — Tài khoản Toàn quyền có được lấy lại mã PIN qua email không?**
- **(a) Khuyến nghị: không.** Toàn quyền dùng Face ID hoặc đường khẩn cấp có sẵn (ADR-0016 Đ7). Lý do: ai chiếm được hộp thư của Toàn quyền là chiếm cả Nền tảng; lớp hai qua cùng email không cản được.
- (b) Có, như mọi tài khoản.

**Câu 3 — Thứ tự và tiền cho bên thứ ba?**
- **(a) Khuyến nghị:** làm bản 1, 2 ngay; bản 3 (Google, miễn phí) sau khi chủ tạo ứng dụng Google Cloud; bản 4 (Apple) chỉ khi chủ đã đóng phí Apple Developer (đằng nào cũng cần cho việc lên App Store, ADR-0200); bản 5 (Zalo) chỉ phần đăng nhập, lấy lại PIN qua Zalo để sau.
- (b) Làm Google và Apple cùng lúc ở bản 3.

### Trang ghép của lượt duyệt này (CLAUDE.md §9; khuôn `docs/adr/README.md`)
Lượt này có đúng **ba** quyết định chạm định danh, dữ liệu: câu 1, câu 2, duyệt đặc tả bản 1 (trần là ba). Câu 3 chỉ là thứ tự.
- **Bảng chứa gì:** bản 1 thêm một bảng mã của `auth`, chỉ chứa mã «quên mã PIN» (băm mã, băm có khoá của địa chỉ, tài khoản, hạn, lần sai); không thêm loại dữ liệu mới vào bảng dùng chung nào. Câu 1 (a) thêm một loại thư; (b) không thêm bảng.
- **Quyền:** không thêm hàng nào ở `permissions.ts`. Hai route mới là công khai, canh bằng Turnstile, khoá chống dò riêng, cổng bảo trì của người chưa có tài khoản; không cấp phiên.
- **Giao diện ẩn hiện:** lối «Quên mã PIN?» luôn hiện ở màn Đăng nhập (như lối «Đăng ký làm đối tác»); không ẩn hiện theo quyền.
- **Quyết định ghép vào nhau:** câu 2 đổi ai được bản 1 phục vụ. Câu 1 (b) buộc sửa Hiến chương 5.29 và nới phần lộ ADR-0257 Đ1.2 (e) từ «chỉ khi công tắc bật» thành «luôn luôn». Câu 1 (a) cần email đăng nhập, nên càng nhiều người tự thêm email (ADR-0259) thì càng ít ca rơi về văn phòng.
- **Điểm yếu chấp nhận khi duyệt bản 1:** tài khoản có lớp hai gửi mã qua cùng email đăng nhập thì người chiếm được hộp thư qua cả hai bước (`BL-LOP-HAI-CUNG-HOP-THU`).

## 6. Điều AI tự quyết (chủ bác được)
- `docs/kernel-18.md` dòng 1 và 14 đang ghi «Google» như đã có, nhưng chưa có dòng mã nào cho Google: sửa tờ khai chậm nhất ở lần lưu thi công bản 3 (sửa sớm hơn nếu bản 1 chạm dòng 1).
- Không ghép tài khoản theo email của Google, Apple, Zalo; không tự tạo tài khoản từ nút đăng nhập (ADR-0016 Đ3 giữ nguyên). «Đăng ký bằng Google» chỉ thay **bước chứng minh email** của phiếu; phiếu vẫn đi đường văn phòng hoặc đường mở ngay.
- Một người, nhiều cách đăng nhập: mọi cách mới là «chìa khoá khác» của cùng một tài khoản (ADR-0016 Đ1); gỡ chìa khoá thì đăng xuất mọi máy (Đ6).
- Số ADR: 0260–0262 đã có phiên giữ; bản này dùng từ 0263, lấy lại lúc viết. Chưa viết tệp nào ở `docs/adr/` trước khi chủ trả lời.
- Chỗ giao với phiên «Nâng cấp trang giới thiệu»: `web/dang-ky.ts`, `src/modules/dang-ky/xin-ma-route.ts`; bản 1 thi công sau khi phiên đó nhập vào bản chính.

## Đối chiếu
- **Oracle:** một người một hồ sơ, nhiều định danh đăng nhập gắn vào một tài khoản; định danh ngoài là bảng liên kết (nhà cấp, mã người dùng), không ghép theo email; không lộ tài khoản nào tồn tại; mọi đổi định danh có dấu vết.
- **MWG:** người dùng tự làm việc của mình (lấy lại PIN, biết mình đã có tài khoản); từng bước nhỏ, phần không phụ thuộc bên ngoài làm trước.
- **Đúng quy mô:** không dùng dịch vụ danh tính trả phí theo người (ADR-0016 đã loại); tự viết luồng OAuth bằng Web Crypto như passkey.
- **Kernel 18:** dòng 1 (định danh), 4 (quyền, route công khai), 12 (nhật ký), 14 (hợp đồng tích hợp: Google, Apple, Zalo), 16 (thư). Tờ khai sửa cùng lần lưu thi công từng bản.
