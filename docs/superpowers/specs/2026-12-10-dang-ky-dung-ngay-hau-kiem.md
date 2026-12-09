# Đăng ký xong dùng ngay, Tour Đảo hậu kiểm sau

- **Ngày:** 2026-12-10. **Trạng thái:** **chủ dự án đã duyệt** ngày 10/12/2026, gõ trong khung trò chuyện của phiên lập kế hoạch, nguyên văn «1-a, 2-a, 3-a, duyệt đặc tả» (cả ba câu ở mục 5 chọn phương án khuyến nghị; mục 6 chủ không bác). Bản này đóng băng từ đây; điều đổi về sau ghi ở ADR. Lời duyệt đặc tả không phải lời duyệt ADR: ADR soạn tiếp, chủ duyệt riêng. Phiên lập kế hoạch (Hiến pháp P15): chưa có mã, chưa có migration.
- **Loại:** việc lớn (đăng nhập, dữ liệu tài khoản, tiền, luật) ⇒ một ADR do chủ duyệt, người kiểm độc lập sau thi công.
- **Xây trên lỗ đang hở:** HC-5.19 (sao lưu, khôi phục thử). ADR sẽ cần một câu cho phép của chủ như các lượt trước.
- **Lời chủ dự án ngày 10/12/2026, nguyên văn:** «mở phiên phụ để tối ưu trải nghiệm người dùng sau khi tài khoản của đối tác được phê duyệt. Tức là ở bước đăng ký, cho phép người dùng Thiết lập mật khẩu luôn, và cho họ biết rằng số điện thoại và/hoặc Email chính là tài khoản (đăng nhập bằng cái nào cũng được). Sau khi được xác minh email thì lập tức đăng nhập được , phê duyệt là bước hậu kiểm, tức là sau đó cty tour đảo sẽ xem xét lại thông tin mà đối tác cung cấp để phê duyệt tài khoản này đã đầy đủ tư cách đối tác hay còn thiếu»

## 1. Việc gì, cho ai, vì sao

Hôm nay người ngoài đăng ký làm đối tác phải chờ hai người của văn phòng (một người xác minh, một người duyệt), rồi xin mã email lần nữa để đặt mã PIN, rồi mới đăng nhập được, và chỉ bằng số điện thoại. Sau việc này, người đăng ký nhập email, nhận mã, điền các ô bắt buộc và đặt mã PIN ngay trên phiếu; gửi xong là tài khoản mở và đăng nhập được bằng số điện thoại hoặc email. Văn phòng xem lại sau (hậu kiểm) để quyết tài khoản đã đủ tư cách đối tác hay còn thiếu.

**Việc này đi ngược luật cửa đăng ký bạn duyệt ngày 15/11 (Hiến chương 5.29).** Luật đó nói người lạ không có phiên đăng nhập, và không sinh hồ sơ hay tài khoản, cho tới khi một người của công ty đối chiếu Danh bạ và hai người khác nhau xác minh rồi duyệt. Muốn làm thì phải sửa điều đó bằng một ADR bạn duyệt. Ngày 9/12 bạn đã duyệt một bản nới gần giống (ADR-0249, máy tự mở tài khoản cho số mới), rồi dừng cả loạt trong buổi chiều. Bản đó dựa trên phiếu ngắn chưa từng vào bản chính, nên tôi không chạy lại ba nhánh cũ (sẽ đè phiếu 3.84 đang chạy) mà viết ADR mới sửa đúng chữ 5.29 hiện hành.

## 2. Xong khi (ví dụ nhìn thấy được)

1. Người mới mở `/dang-ky` trên điện thoại: email → mã 6 số → điền các ô có dấu * (danh sách do Quản trị hệ thống chọn, như 3.84) → gõ mã PIN 6 số hai lần. Phiếu ghi: «Bạn sẽ đăng nhập bằng số điện thoại 09… hoặc email a…@… cùng mã PIN này.» Bấm «Gửi phiếu» → màn «Tài khoản đã mở» có nút «Đăng nhập».
2. Ở màn Đăng nhập, gõ email (hoặc số điện thoại) cùng mã PIN vừa đặt → vào trang chủ đối tác, thấy dịch vụ và hoa hồng theo cấp ở ô «Cấp cho đối tác tự đăng ký».
3. **Tiền (nếu câu 1 chọn a):** tài khoản chưa hậu kiểm lập đơn 1.500.000 đ. Chọn «Thanh toán ngay» → gửi được. Chọn trả sau, kể cả «Trả lúc check-in» → không cho, câu báo «Trả sau mở sau khi Tour Đảo kiểm tài khoản của bạn.» Văn phòng bấm «Đạt» xong, đơn sau đó trả sau theo đúng luật hôm nay (hạn mức, Trả sau theo dịch vụ).
4. **Văn phòng:** Quản lý bán hàng hoặc Quản trị hệ thống mở hàng chờ «Chờ hậu kiểm», xem điều đối tác đã khai, gọi số điện thoại, rồi bấm «Đạt» (đủ tư cách đối tác), «Cần bổ sung» (đối tác nhận thư, vẫn dùng như cũ, bổ sung ở «Hồ sơ của tôi») hoặc «Ngưng tài khoản». Kế toán, Bán hàng, Đối tác không thấy hàng chờ này.
5. Số điện thoại hay email đã có trong Danh bạ, hoặc đã là tài khoản (nếu câu 2 chọn a): màn người đăng ký chỉ nói «Văn phòng sẽ xem phiếu và báo bạn qua email»; phiếu đi đường duyệt như hôm nay.
6. Quản trị hệ thống tắt công tắc «Mở tài khoản ngay» ở màn Chính sách đăng ký → phiếu mới quay về đường duyệt như hôm nay. Lúc phát hành công tắc tắt; bạn bật khi muốn bắt đầu.

## 3. Không làm lần này

Gửi mã qua tin nhắn SMS hay Zalo để xác nhận số điện thoại. «Quên mã PIN» qua email (vẫn là Face ID hoặc văn phòng đặt lại). Đăng nhập bằng email cho tài khoản do văn phòng tạo. Phiếu đăng ký cho công ty (có phần tổ chức): vẫn đi đường duyệt như hôm nay. Đổi danh sách ô bắt buộc (giữ nguyên 3.84, ADR-0255). Phần giới thiệu đầu trang (phiên khác lo). Đổi gì cho đối tác cũ và tài khoản văn phòng tạo. Chạy lại ba nhánh đăng ký đã dừng ngày 9/12.

## 4. Loại việc

Việc lớn. Một ADR mới sửa Hiến chương 5.29 và các điều bị thay của ADR-0206, ADR-0207, ADR-0219, kèm trang ghép; người kiểm độc lập sau thi công. Gom thành ba quyết định chạm quyền, dữ liệu để vừa trần ba của một lượt duyệt: **(A)** máy mở tài khoản trước khi duyệt, đặt mã PIN trên phiếu, một người hậu kiểm thay hai người; **(B)** cổng chặn trả sau cho tài khoản chưa hậu kiểm (nếu câu 1 chọn a); **(C)** email thành một cách đăng nhập (nếu câu 3 chọn a).

## 5. Câu hỏi cho chủ (ba câu, khuyến nghị đứng đầu)

**Câu 1. Tài khoản chưa hậu kiểm được làm gì?** Câu này quyết cổng tiền và mức sửa luật.
- **a (khuyến nghị):** lập và gửi đơn, thấy hoa hồng, thanh toán ngay; chưa trả sau kiểu nào, kể cả «Trả lúc check-in», cho tới khi một người hậu kiểm «Đạt». Được: đúng ý bạn mà công ty không gánh nợ của người chưa ai biết là ai. Mất: thêm một luật tiền; một người hậu kiểm thay cho hai người như luật hôm nay (nới luật tách nhiệm vụ, Hiến chương 5.28, 5.29); ai có một hộp thư cũng xem được giá đối tác và hoa hồng. Giống lựa chọn 1-a và B-a của bạn ngày 8/12.
- **b:** dùng như mọi đối tác ngay, kể cả trả sau theo dịch vụ và «Trả lúc check-in»; hậu kiểm chỉ để ngưng tài khoản sai. Được: đơn giản nhất. Mất: người lạ đặt tour trả sau rồi bỏ thì công ty chịu nợ.
- **c:** giữ luật 15/11 (duyệt trước), chỉ gộp bước đặt mã PIN vào phiếu và thêm đăng nhập bằng email. Được: không sửa luật. Mất: vẫn chờ hai người, không đạt ý «đăng nhập lập tức».

**Câu 2. Số điện thoại hay email đã có trong Danh bạ (khách cũ, đối tác cũ), hoặc đã là tài khoản?** Vì nếu chọn b thì máy sinh ra hồ sơ trùng và phải có người gộp sau.
- **a (khuyến nghị):** những phiếu đó chờ văn phòng ghép vào đúng hồ sơ cũ rồi mới mở, như bạn chốt ngày 8/12 (2-a). Mất: người cố ý gõ thử suy ra được một số hay email đã quen với công ty chưa (phần lộ bạn đã chấp nhận ở câu A ngày 8/12).
- **b:** vẫn mở ngay bằng hồ sơ mới, văn phòng gộp khi hậu kiểm. Được: ai cũng dùng ngay, không dò được. Mất: một người có hai hồ sơ cho tới khi gộp (trái Hiến chương 2.1); số đã là số đăng nhập của tài khoản khác thì không dùng làm số đăng nhập được.

**Câu 3. Đăng nhập bằng email làm cùng bản này hay bản sau?** Vì nếu chọn a thì bản phát hành sửa luôn phần đăng nhập của mọi người, không chỉ trang đăng ký.
- **a (khuyến nghị):** cùng bản, chỉ cho tài khoản tự đăng ký (email đã nhận mã). Được: đúng lời bạn, làm một lần cho xong. Mất: thêm một cách đăng nhập (mỗi email chỉ một tài khoản, chống dò mã PIN theo cả email), bản dài hơn.
- **b:** bản này chỉ số điện thoại và mã PIN; email làm bản sau cho mọi tài khoản có email đã xác minh. Được: bản đầu ra nhanh hơn. Mất: trang chỉ ghi số điện thoại là tài khoản.

## 6. Điều AI tự quyết (bạn bác được)

1. «Mật khẩu» trong lời bạn là **mã PIN 6 số** (tên trong bảng từ, mục «Tài khoản»); Face ID và bộ chống dò mã đều xây trên nó. Không đổi sang mật khẩu chữ.
2. Đặt mã PIN ngay trên phiếu, trong cùng lần nhập mã email; quá 30 phút kể từ lúc nhập mã thì xin mã mới như hôm nay (30 là số đề xuất, chưa đo). Ô mã PIN và câu «Bạn sẽ đăng nhập bằng…» chỉ hiện khi công tắc bật và phiếu không có phần công ty. Phiếu nào không mở ngay (trùng Danh bạ, công tắc vừa tắt) thì máy không giữ mã PIN đã gõ: người đó đặt lại sau khi được duyệt, như hôm nay. Nhờ vậy không có bí mật đăng nhập nào nằm trong phiếu trước khi có tài khoản.
3. Gửi phiếu xong vẫn qua màn Đăng nhập một lần (điền sẵn email hoặc số), không vào thẳng. «Lập tức đăng nhập được» hiểu là được đăng nhập ngay; vào thẳng sẽ thêm cửa cấp phiên thứ năm, trong khi bài kiểm hôm nay canh đúng bốn cửa.
4. Có công tắc «Mở tài khoản ngay» ở màn Chính sách đăng ký, chỉ Quản trị hệ thống đổi, tắt lúc phát hành. Không đặt trần số tài khoản mỗi ngày: thấy tài khoản rác thì tắt công tắc, và tài khoản rác không trả sau được nếu câu 1 chọn a. Câu 1 chọn b thì tôi thêm trần.
5. Người hậu kiểm là người đang xác minh phiếu hôm nay: Quản lý bán hàng, Quản trị hệ thống (ADR-0219). Hậu kiểm phải gọi số điện thoại, vì chưa có tin nhắn xác nhận nên một người có thể lấy số của người khác làm số đăng nhập. Phần đối tác bổ sung ở «Hồ sơ của tôi» hôm nay do Quản trị, Nhân sự, Quản trị hệ thống kiểm (ADR-0125), không phải Quản lý bán hàng; ADR phải nối chỗ này để người bấm «Cần bổ sung» thấy được phần bổ sung và bấm «Đạt» sau đó.
6. Cấp hoa hồng dùng ô sẵn có «Cấp cho đối tác tự đăng ký» (ADR-0209), áp lúc mở tài khoản. Muốn mọi tài khoản mới ở cấp 6 thì bạn đặt cấp 6 ở ô đó.
7. Luật «chưa trả sau» chỉ áp cho tài khoản mở theo đường này mà chưa «Đạt». Đối tác cũ và tài khoản văn phòng tạo không đổi gì.
8. Việc mở tài khoản do một tác nhân tự động có tên riêng làm, đứng tên trong nhật ký, dùng lại lô duyệt sẵn có, không bao giờ gắn vào hồ sơ có sẵn.
9. Chữ mới («Mở tài khoản ngay», «Chờ hậu kiểm», câu chặn trả sau, câu trên phiếu) là đề xuất, ghi vào bảng từ ở trạng thái chờ chọn.

## 7. Đối chiếu

- **Theo Oracle:** định danh sinh sớm được, nhưng quyền theo vai và phạm vi do người có trách nhiệm mở (Oracle 4); tác vụ tự động có định danh riêng, đi qua cổng như người (Oracle 6, C9); một người một hồ sơ (Oracle 1, C3) nên câu 2 khuyến nghị a.
- **Theo MWG:** luật sát dữ liệu (T3, C5): chặn trả sau ở máy chủ và cơ sở dữ liệu, không chỉ ẩn nút; một nơi sinh (T2, C2): tài khoản đối tác vẫn chỉ sinh từ lô duyệt sẵn có, máy dùng lại lô đó, không mở đường thứ hai.
- **Kernel 18:** chạm dòng 1 (định danh: email đăng nhập, tác nhân mở tài khoản), 2 (hồ sơ sinh không qua người), 4 (quyền: tài khoản chưa hậu kiểm hẹp hơn, ô của tác nhân), 9 (luồng: duyệt trước thành hậu kiểm), 10 (công tắc trong chính sách đăng ký), 12 (nhật ký tác nhân đứng tên). Tờ khai `docs/kernel-18.md` sửa cùng lần lưu thi công.
- **Chọn:** hướng a của cả ba câu. Đúng triết lý vì quyền tiền vẫn do người mở và luật nằm ở nơi ghi; hợp quy mô (C14) vì chỉ một công tắc, không trần, một bản phát hành, một ADR.

## 8. Ghi chú cho người lập kế hoạch thi công

- **Hiện trạng** (đọc 10/12 trên bản chính máy `295180d12`): `POST /api/auth/login` chỉ nhận số điện thoại và PIN 6 số; `staff.phone` duy nhất, tài khoản chưa có cột email đăng nhập; `pty_contact_point` tra không duy nhất (ADR-0001 mục 8); email đã chứng minh của phiếu nằm ở `dk_identity`, chỉ duy nhất khi phiếu còn mở; trạng thái phiếu ở `src/modules/dang-ky/rules.ts`; trả sau theo hạn mức và theo dịch vụ đi qua một hàm `quyetTraSau` (`src/shared/tra-sau.ts`), còn «Trả lúc check-in» là đường riêng (ADR-0237). Cổng chặn của quyết định (B) phải phủ cả hai đường, ở cổng lưu đơn, cổng xác nhận và route đổi bên đặt, kể cả khi văn phòng lập đơn thay cho đối tác chưa hậu kiểm (soát độc lập kế hoạch 8/12 đã chỉ ra hai cổng sau); bài «bốn cửa cấp phiên» ở `src/modules/auth/cap-phien-bon-cua.test.ts`.
- **Chưa kiểm:** dữ liệu thật có email trùng giữa các hồ sơ không; đăng nhập Google của ADR-0016 có còn trong mã không (phần đăng nhập không thấy, chưa tìm hết).
- **Khuôn có sẵn:** ADR-0249 và kế hoạch `docs/superpowers/plans/2026-12-08-dang-ky-dung-ngay-ban-2-may-tu-mo.md` (tác nhân, câu chốt ở cơ sở dữ liệu, bài kiểm tác nhân chạy trong lời gọi công khai) dùng làm khuôn. ADR-0249 không còn là lời duyệt hiệu lực: chữ sửa 5.29 của nó so với ADR-0248 chưa nhập.
- **Chỗ giao nhau:** phiên «Thiết kế lại trang đăng ký» sửa phần giới thiệu ở cùng `web/dang-ky.ts` (và `src/shared/trang-gioi-thieu-noi-dung.ts`); việc này sửa các bước phiếu ở nửa dưới tệp. Thi công sau khi bản của phiên kia vào bản chính, hoặc gộp bản chính ngay trước khi sửa.
