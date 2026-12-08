# Đăng ký xong dùng được ngay, giấy tờ nộp sau (phần hai)

- **Ngày:** 2026-12-08. **Trạng thái:** chủ dự án đã duyệt ngày 8/12/2026, nguyên văn «A-a, B-a, duyệt, lập kế hoạch đi» (câu A chọn a, câu B chọn a; chữ ở mục 7 chủ không chọn khác nên dùng phương án đứng đầu). Đã qua một lượt đọc độc lập như người thi công ngày 8/12: sáu điểm; bốn điểm là lỗi của bản nháp, đã sửa trước khi duyệt; hai điểm thành câu A, câu B ở mục 5. Bảng việc thi công: `docs/superpowers/plans/2026-12-08-dang-ky-dung-ngay-danh-sach-viec.md`. Bản này đóng băng từ đây; điều gì đổi về sau thì ghi ở ADR của từng bản phát hành, không sửa lại ở đây.
- **Nhánh:** `claude/simplify-registration-flow-0a004a`. **Loại:** việc lớn (dữ liệu, quyền, tiền, luật) nên cần ADR do chủ duyệt và người kiểm độc lập sau thi công.
- **Phạm vi:** phần hai trong ba phần của yêu cầu ngày 7/12/2026 (ý 1 và 2). Phần một: `2026-12-07-mot-loai-khach-doi-tac-design.md` (bản 1 đã lên bản 3.78, chạy ở 3.79). Phần ba (Region) viết sau.
- **Xây trên lỗ đang hở:** `HC-5.19` (diễn tập khôi phục chưa đủ phần tệp; mức HIGH, hạn 2027-06-30, chủ đã gia hạn có lý do). Mỗi lượt duyệt ADR của phần này cần một câu cho phép của chủ.
- **Hai nửa:** mục 1 đến 7 là trang cho chủ dự án (lời thường). Mục 8 trở đi là phần cho người thi công (có tên tệp, tên hàm).

---

## 1. Bạn muốn gì và đã chốt gì

Lời chủ dự án ngày 7/12/2026, nguyên văn:

- Ý 1: «làm đơn giản hóa quá trình đăng ký - bổ sung thông tin hồ sơ đối với cá nhân và tổ chức. mục đích là rà lại toàn bộ trải nghiệm của người dùng từ đăng ký đến xác thực và hoàn tất đối với tài khoản cá nhân và doanh nghiệp, hiện tại khá phức tạp»
- Ý 2: «Tài khoản sau khi đăng ký xong thì lập tức trở thành đối tác cấp 6 (có thể thay đổi trong bảng điều khiển của Quản trị hệ thống)»

Ba điều chủ đã chốt ngày 8/12/2026:

1. **Câu 1 = a** (trả lời «1-a»): tài khoản vừa đăng ký lập và gửi đơn ngay, thấy hoa hồng như mọi đối tác cấp 6, nhưng chưa được trả sau kiểu nào cho tới khi một người (Quản lý bán hàng hoặc Quản trị hệ thống) kiểm xong giấy tờ. Chủ đã được báo hai cái giá: thêm một luật tiền mới; kiểm giấy tờ còn một người thay vì hai.
2. **Câu 2 = a** (trả lời «2-a»): chưa mua dịch vụ gửi mã qua tin nhắn. Số điện thoại mới thì mở tài khoản ngay; số đã có trong Danh bạ thì một người ở văn phòng ghép vào đúng hồ sơ cũ rồi mới mở. Vẫn cần email để nhận mã.
3. **Cách 1** (trả lời «cách 1, viết thiết kế đi»): giữ phiếu đăng ký làm cửa vào duy nhất, máy tự duyệt phiếu không trùng ai; giấy tờ cá nhân và phần công ty nộp sau, cũng qua phiếu, do Quản lý bán hàng hoặc Quản trị hệ thống kiểm.

AI đã nêu ngày 8/12 và chủ không bác (chưa phải lời duyệt rõ): cấp 6 đặt bằng ô sẵn có «Cấp cho đối tác tự đăng ký»; doanh nghiệp được văn phòng kiểm một lần rồi mới có người quản lý; bỏ lần xin mã thứ hai, giữ chữ đã gõ.

## 2. Làm xong thì Nền tảng chạy thế nào

1. **Phiếu đăng ký ngắn.** Người đăng ký nhập email, nhập mã, rồi chỉ khai họ tên, số điện thoại, loại đối tác (hoặc mã mời vào tổ chức) và đồng ý chính sách. Không ngày sinh, không căn cước, không ảnh.
2. **Số mới thì dùng ngay.** Số điện thoại và email chưa có trong Danh bạ thì máy mở tài khoản ngay ở cấp đặt sẵn (cấp 6 khi bạn chọn). Người đăng ký đặt mã PIN ở màn kế tiếp rồi đăng nhập, lập và gửi đơn, thấy hoa hồng, thanh toán ngay.
3. **Số đã quen thì văn phòng ghép.** Số hoặc email đã có trong Danh bạ thì phiếu chờ một người (Quản lý bán hàng hoặc Quản trị hệ thống) ghép vào đúng hồ sơ cũ rồi mở. Màn của người đăng ký không nói lý do, chỉ nói «văn phòng sẽ xem và báo qua email». Nhưng vì số mới thì mở ngay, người cố ý gõ thử vẫn suy ra được một số hay email đã quen với Công ty chưa (câu A ở mục 5).
4. **Giấy tờ nộp sau, trong Nền tảng.** Tài khoản mới có thẻ «Hoàn tất hồ sơ»: khai ngày sinh, địa chỉ, căn cước kèm ảnh hai mặt. Một người kiểm đạt thì tài khoản có dấu «Đã xác minh» và được trả sau như mọi đối tác.
5. **Doanh nghiệp.** Người đã có tài khoản khai phần công ty (tên, mã số thuế, ảnh giấy phép kinh doanh) trong «Tổ chức của tôi». Người chỉ làm cho công ty thì chọn «Đăng ký cho công ty» ngay từ đầu. Cả hai do một người ở văn phòng kiểm một lần; công ty mới thì người khai thành người quản lý.

## 3. Hôm nay và sau khi làm

Ca thường: người có số điện thoại và email chưa từng có trong Danh bạ.

| | Hôm nay | Sau khi làm |
|---|---|---|
| Số màn người đăng ký đi qua tới lúc đăng nhập | khoảng 10 | khoảng 6 |
| Số thư | 4 | 2 (mã, «tài khoản đã mở») |
| Người của Công ty phải chạm trước đơn đầu tiên | 2 người khác nhau và 1 cuộc gọi | không ai |
| Ô phải gõ trước khi có tài khoản | khoảng 12 ô và 2 ảnh | khoảng 7 ô, không ảnh |
| Lúc nào được trả sau | sau khi duyệt (nếu có hạn mức, hoặc dịch vụ trả sau) | sau khi một người kiểm giấy tờ đạt |
| Điền chậm quá 30 phút | có thể phải gõ lại từ đầu | chữ đã gõ còn nguyên khi nhập lại mã |

Số «hôm nay» đếm từ mã ngày 8/12, chưa đo trên điện thoại thật.

## 4. Điều đổi trong việc hằng ngày của văn phòng

1. Hàng chờ phiếu đăng ký chỉ còn ba loại việc: phiếu trùng Danh bạ, phiếu công ty, phiếu «Hoàn tất hồ sơ». Một người làm trọn từng phiếu: Quản lý bán hàng hoặc Quản trị hệ thống. Quản trị và Nhân sự thôi duyệt mở tài khoản.
2. Gắn vào hồ sơ cũ thì người kiểm vẫn phải gọi số điện thoại ghi trên hồ sơ cũ trước khi mở, vì gắn nhầm là trao lịch sử đơn và công nợ của người khác.
3. Có danh sách «Tài khoản máy vừa mở» 30 ngày gần nhất để văn phòng soát; thấy tài khoản rác thì ngưng như hôm nay.
4. Màn Chính sách đăng ký có công tắc «Tự mở tài khoản» (chỉ Quản trị hệ thống bật, tắt) và trần số tài khoản máy tự mở mỗi ngày. Tắt công tắc hoặc vượt trần thì mọi phiếu chờ văn phòng. Lúc phát hành công tắc ở trạng thái tắt.
5. **Việc bạn làm trước khi bật công tắc:** đặt cấp 6 cho từng loại đối tác ở ô «Cấp cho đối tác tự đăng ký» (màn Hoa hồng đối tác); không đặt thì tài khoản mới hưởng cấp của vai trò như hôm nay. Nếu Nền tảng đã lên App Store hay CH Play thì hai kho đòi lối xin xoá tài khoản ngay trong ứng dụng; lối này bạn để riêng ngày 13/11 và vẫn chưa làm, nên nên duyệt nó trước khi bật công tắc. Tôi chưa kiểm Nền tảng đã lên kho chưa.

## 5. Điều cần bạn quyết

**Ba câu đã có trả lời (chủ dự án, 8/12/2026): câu 1 chọn a, câu 2 chọn a, cách 1.** Phần thiết kế bên dưới viết theo đúng các lựa chọn đó.

**Hai câu nảy ra từ lượt đọc độc lập, đã có trả lời (chủ dự án, 8/12/2026): câu A chọn a, câu B chọn a.** Thiết kế bên dưới viết theo đúng hai phương án đó; phương án còn lại giữ ở đây làm hồ sơ.

- **Câu A. Máy tự mở thì người ngoài dò được một số điện thoại hay email đã quen với Công ty chưa.** Số mới thì mở ngay, số quen thì chờ văn phòng, nên người cố ý gõ thử số của người khác sẽ biết số đó đã có trong Danh bạ hay chưa. Mỗi lần thử tốn một hộp thư và để lại dấu cho văn phòng thấy (một tài khoản rác hoặc một phiếu chờ). Luật ngày 15/11 đang cấm lộ việc một số đã có tài khoản hay chưa.
  - a (khuyến nghị): chấp nhận. Bản 2 làm như thiết kế, công tắc tắt lúc phát hành; bạn bật công tắc là chấp nhận phần lộ này, tắt lại là hết.
  - b: không chấp nhận. Chỉ cho máy tự mở khi đã mua dịch vụ tin nhắn (lúc đó người có số quen cũng tự nhận lại hồ sơ cũ ngay, không còn khác biệt để dò). Bản 2 hoãn tới lúc đó; bản 1 và bản 3 vẫn làm.
- **Câu B. «Trả lúc check-in» có tính là trả sau không?** Đơn đối tác chọn được hình thức này khi không trả sau được: khách trả tiền mặt lúc check-in, khách không trả thì đối tác nợ Công ty. Nếu không chặn, tài khoản chưa kiểm giấy tờ sẽ dồn sang đúng hình thức này.
  - a (khuyến nghị): tính là trả sau. Tài khoản chưa kiểm giấy tờ chỉ thanh toán trước được.
  - b: không tính. Được: đối tác mới có thêm lựa chọn. Mất: khách không trả thì một người Công ty chưa biết là ai đứng nợ.

**Năm quyết định sẽ soạn thành văn bản (ADR) để bạn duyệt**, chia ba lượt theo ba bản phát hành, mỗi lượt không quá ba quyết định chạm quyền và dữ liệu, kèm trang ghép. Ngày 8/12 tôi ước hai lượt; tách ba bản để phần tự động đi sau phần người làm.

- **Lượt 1, bản 1 (phiếu ngắn, một người, giấy tờ sau):**
  1. Sửa một câu của luật ngày 15/11 (Hiến chương 5.29): một người vừa kiểm vừa mở tài khoản, thay cho hai người.
  2. Phiếu đăng ký không còn đòi giấy tờ, nên tài khoản mở ra mang dấu «Chưa xác minh»; giấy tờ đi phiếu «Hoàn tất hồ sơ» của tài khoản đã có, do Quản lý bán hàng hoặc Quản trị hệ thống kiểm. Quyết định này thay các điều của luật 15/11 đang bắt phiếu đăng ký đòi ngày sinh, căn cước và cuộc gọi.
  3. Hồ sơ mới sinh từ phiếu không giấy tờ thì chưa được trả sau kiểu nào (gồm «Trả lúc check-in» nếu câu B chọn a) cho tới khi giấy tờ được kiểm đạt.
- **Lượt 2, bản 2 (máy tự mở):**
  4. Sửa câu còn lại của luật 15/11: máy được mở tài khoản cho phiếu không trùng ai, theo công tắc và trần do Quản trị hệ thống đặt. Máy chạy ngay lúc người đăng ký bấm gửi; luật ngày 8/11 hiện chỉ cho máy chạy theo giờ định sẵn, nên cần một ngoại lệ có tên. Người đăng ký đặt mã PIN ngay trong phiên vừa nhập mã, không xin mã lần hai. Quyết định này gồm cả phần lộ ở câu A.
- **Lượt 3, bản 3 (phần công ty):**
  5. Phần công ty khai sau trong «Tổ chức của tôi»; «Đăng ký cho công ty» cho người chỉ làm cho công ty; cả hai qua một người.

Mỗi lượt cần thêm một câu cho phép xây trên lỗ đang hở HC-5.19, như các lần trước.

## 6. Điều AI tự quyết (bạn bác được)

1. Phiếu ngắn bỏ ngày sinh, giới tính, địa chỉ, giấy tờ, ảnh, người giới thiệu và «Tệp khác». Người giới thiệu (nếu cần) văn phòng ghi ở Danh bạ.
2. «Trùng» nghĩa là: số điện thoại đã là số đăng nhập của một tài khoản, hoặc số hay email đã nằm ở một hồ sơ trong Danh bạ (cá nhân hay tổ chức). Máy không khớp theo tên.
3. Luật «chưa được trả sau» chỉ áp cho hồ sơ sinh mới từ phiếu không giấy tờ. Tài khoản gắn vào hồ sơ cũ, đối tác cũ và đối tác văn phòng tạo giữ nguyên như hôm nay. Giấy tờ hết hạn về sau không tự khoá lại trả sau.
4. Phiếu «Hoàn tất hồ sơ» đòi ảnh căn cước hai mặt và giữ mục «Đã gọi số điện thoại», vì số của tài khoản mới chưa từng được xác nhận.
5. Trong bản 1, «Hoàn tất hồ sơ» chỉ mở cho tài khoản đang chờ giấy tờ. Đối tác cũ vẫn tự khai ở «Hồ sơ của tôi» như hôm nay.
6. Giữ bước đăng nhập sau khi đặt mã PIN, không cho vào thẳng Nền tảng, để không thêm cửa cấp phiên thứ năm (bốn cửa đang có bài kiểm canh).
7. Đặt mã PIN ngay sau khi máy mở chỉ được trong vòng 30 phút kể từ lúc nhập mã email; quá thì xin mã mới như hôm nay. Con số 30 là đề xuất, chưa có số đo.
8. Trần đề xuất 30 tài khoản máy tự mở mỗi ngày, chưa có số đo; bạn đổi được ở màn Chính sách đăng ký.
9. Người chỉ làm cho công ty vẫn có lối «Đăng ký cho công ty» ngay từ đầu, đi qua văn phòng. Điều này khác lời tôi nêu ngày 8/12 («ai cũng đăng ký như một cá nhân trước»), vì người không làm đối tác riêng không có vai cá nhân để mở tài khoản trước.
10. Người có mã mời vào tổ chức vẫn nhập mã trên phiếu ngắn; từ bản 2 máy mở luôn nếu mã hợp lệ và số khớp với số được mời.
11. Thứ tự phát hành: bản 1 (người làm, gọn lại) rồi bản 2 (máy tự mở) rồi bản 3 (phần công ty).
12. Có cho người mua tự đăng ký dưới loại «Khách lẻ» (loại sẽ có từ bản 3 của phần một) hay không là cài đặt của bạn ở màn Chính sách đăng ký sau khi bản đó lên; thiết kế này không đổi gì cho loại đó.
13. Người đã mở một tài khoản thì không kiểm giấy tờ của chính tài khoản đó. Đây là luật tách nhiệm vụ đã có cho việc kiểm hồ sơ tự khai, giữ nguyên cho phiếu «Hoàn tất hồ sơ», để một người không tự mở trả sau cho một đối tác do chính mình tạo. Hệ quả trong bản 1: nếu công ty chỉ có một Quản lý bán hàng, giấy tờ của tài khoản người đó mở sẽ do Quản trị hệ thống kiểm. Từ bản 2, tài khoản do máy mở thì ai trong hai vai kiểm cũng được. Giới hạn còn lại: với tài khoản do máy mở, luật này không bắt được việc một người giữ vai kiểm giấy tờ tự đăng ký một đối tác giả qua trang công khai rồi tự kiểm giấy tờ của nó; đối tác đó khi ấy được «Trả sau theo dịch vụ» mà không cần người thứ hai. Lớp bù là nhật ký và ảnh căn cước bắt buộc.
14. «Đã gọi số điện thoại» chỉ bắt buộc khi ghép vào hồ sơ cũ (lúc mở) và ở phiếu «Hoàn tất hồ sơ» (lúc mở trả sau). Phiếu mở tài khoản cho hồ sơ mới không cần gọi, giống như khi máy mở.

## 7. Chữ chờ bạn chọn

Mỗi dòng: phương án khuyến nghị đứng đầu. Bạn không chọn thì dùng phương án đầu.

| Chỗ dùng | Phương án |
|---|---|
| Tên phiếu nộp giấy tờ sau (thẻ ở trang chủ, nút ở trang Tôi) | «Hoàn tất hồ sơ» · «Nộp giấy tờ» · «Bổ sung giấy tờ» (dễ lẫn với trạng thái «Cần bổ sung» đang có) |
| Câu khi chọn trả sau mà tài khoản chưa kiểm giấy tờ | «Tài khoản của bạn chưa được kiểm giấy tờ nên chưa trả sau được. Hãy chọn thanh toán ngay, hoặc vào Hoàn tất hồ sơ.» · «Trả sau mở sau khi Tour Đảo kiểm giấy tờ của bạn.» |
| Câu cho người đăng ký khi phiếu cần văn phòng xem | «Văn phòng sẽ xem phiếu và báo bạn qua email.» · «Phiếu đã gửi. Tour Đảo sẽ liên hệ bạn.» |
| Màn ngay sau khi máy mở tài khoản | «Tài khoản đã mở. Đặt mã PIN để đăng nhập.» · «Xong! Đặt mã PIN cho tài khoản của bạn.» |
| Tên công tắc | «Tự mở tài khoản» · «Máy tự duyệt phiếu không trùng» |
| Tên danh sách soát | «Tài khoản máy vừa mở» · «Mở tự động trong 30 ngày» |
| Lệnh một người ở màn văn phòng | «Mở tài khoản» · «Duyệt và mở tài khoản» |
| Lệnh kiểm phiếu hoàn tất | «Kiểm đạt» · «Xác minh đạt» |
| Lối đăng ký của người chỉ làm cho công ty | «Đăng ký cho công ty» · «Tôi chỉ làm cho công ty» |
| Tên tác nhân tự động (hiện ở Nhật ký) | «Máy tự mở tài khoản» · «Tự duyệt đăng ký» |

---

# Phần cho người thi công

## 8. Mục tiêu, không làm, điều phải tránh

**Mục tiêu.** (1) Người có số và email chưa có trong Danh bạ mở tài khoản và gửi đơn đầu tiên không cần người của Công ty. (2) Phiếu trùng và phiếu công ty: một người làm trọn. (3) Giấy tờ nộp sau, trong Nền tảng. (4) Hồ sơ sinh mới từ phiếu không giấy tờ chưa được trả sau cho tới khi giấy tờ đạt. (5) Cấp mặc định áp lúc mở bằng cơ chế ADR-0209 nguyên.

**Không làm.** Gửi mã qua SMS, Zalo (chủ chọn 2-a). Đăng nhập Google, Apple. Vào thẳng Nền tảng sau khi đặt PIN. Đổi «Hồ sơ của tôi» (phiếu tự khai, ADR-0125) của nhân viên và đối tác cũ. Tự khoá lại trả sau khi giấy tờ hết hạn. Báo tin cho văn phòng khi có phiếu mới (ghi BACKLOG nếu chủ muốn). Mở loại «Khách lẻ» cho đăng ký. Đổi ADR-0210 Đ5 (dấu vẫn chỉ để biết, không luật nào đọc dấu). Đổi dữ liệu `pty_verification_requirement` (làm thế là đổi dấu của mọi hồ sơ).

**Điều phải tránh (làm đúng mã mà vẫn hỏng).**
- Chặn trả sau của đối tác cũ, hay của tài khoản gắn vào hồ sơ cũ.
- Máy gắn tài khoản vào hồ sơ có sẵn (trao lịch sử đơn và công nợ cho người lạ).
- Các lý do không mở (số đã có tài khoản, số hay email trùng hồ sơ, vượt trần, công tắc tắt, bảo trì) trả câu khác nhau hay thời gian khác rõ nhau. Riêng việc ca không trùng thì mở ngay là phần lộ chủ chấp nhận ở câu A; nó không được rộng hơn thế.
- Hai đường cùng tạo tài khoản đối tác.
- Máy mở tài khoản khi công tắc tắt, khi vượt trần, hay khi phiếu có phần tổ chức.
- Tác nhân giữ hơn một ô quyền.

## 9. Hiện trạng (đã đọc ngày 8/12/2026, bản chính `c325b057`)

- **Trang đăng ký** `web/dang-ky.ts`: email → mã 6 số (Turnstile ở bước xin mã) → phiếu một trang → gửi → trang trạng thái. Máy chủ chỉ lưu nháp vai (`phieu-route.ts`, chú thích đầu tệp); mọi chữ khác chỉ đi trong thân lệnh «gửi»; trang không giữ dữ liệu ở bộ nhớ trình duyệt; 401 của phiếu đưa về bước email (`goiDk` → `buocEmail`) và mất chữ đã gõ. Ánh xạ trường ↔ cột: `src/shared/dang-ky-truong.ts` (hợp đồng, ADR-0212 Đ8, Đ9). Mục phải có lúc gửi: `KIEM_MUC` trong `src/modules/dang-ky/rules.ts` (ROLE, CALLED, HO_TEN, NGAY_SINH, CCCD).
- **Xác minh** `xac-minh-route.ts` (cổng `office`; ô `registration.verify` + `party.view` = Quản lý bán hàng, Quản trị hệ thống — ADR-0219): kết luận từng mục (`mucPhaiDat` = mục của chính sách phiếu ∪ mục bắt buộc của ADR-0210), «Đã gọi», kết luận Danh bạ (`match_kind` NEW / EXISTING), «Xác minh đạt» ⇒ `CHO_DUYET`.
- **Duyệt** `duyet-route.ts` `duyetPhieu` (cổng `accounts`; ô `registration.approve` = Quản trị, Nhân sự, Quản trị hệ thống): kiểm trước lô (số đăng nhập đã có tài khoản qua `findStaffByPhone`; `kiemHoSoDich`; `canCuocThuocHoSoKhac`; người giới thiệu; tổ chức; lời mời) → `ctx.loDuyetDangKy` (đầu vào `LoDuyetDangKyVao`, `src/shared/dang-ky-duyet.ts`) ghép lô theo ADR-0207 Đ5: câu chốt `dk_decision`, hồ sơ, vai, tài khoản `active = 0`, giá trị, dòng xác minh (`mucDat`), đồng ý chính sách, tệp, quan hệ, cấp mặc định (câu 8, ADR-0209), nhật ký `staff_created`; thêm câu xếp thư «đã duyệt».
- **Câu chốt** `dk_decision_guard` (bản `migrations/0174_dang_ky_to_chuc.sql`): `DUYET` đòi `CHO_DUYET`, đúng phiên bản, `match_kind` có, `org_match_kind` có khi có phần tổ chức, `verified_by` có và đúng phiên bản, `decided_by ≠ verified_by` trừ `super_admin_flag = 1`. Bảng `dk_decision` (0170): `kind CHECK (kind IN ('DUYET', 'KICH_HOAT'))`, `decided_by TEXT NOT NULL`, chỉ mục duy nhất `(registration_id, kind)`.
- **Kích hoạt** `kich-hoat-route.ts` `datPinKichHoat`: cookie đăng ký + mã email MỚI + PIN → lô (câu chốt `KICH_HOAT` → đặt PIN, bật → mốc → ẩn danh danh tính → nhật ký `registration_activated` do chính tài khoản đứng tên). Không cấp `td_session`.
- **Chính sách** `dk_policy` (0170, chỉ thêm dòng, có `valid_from_at`): công tắc, loại mở, hạn phiên (30 phút / 12 giờ), hạn nháp, hạn kích hoạt (14 ngày), ân hạn, trần, mục chỉ phiếu cần. Màn của Quản trị hệ thống chỉ đổi công tắc và loại mở (`chinh-sach-route.ts`); con số khác đổi bằng migration.
- **Tác nhân tự động:** `MA_TAC_NHAN` trong `src/shared/permissions.ts`, mỗi tác nhân đúng một ô (bài `src/tac-nhan-tu-dong.test.ts`); tiền lệ `DON_PHIEU_DANG_KY` (ô `registration.agent.purge`, gọi từ Cron qua `tacNhan(…)` trong `dang-ky/index.ts`).
- **Trả sau:** một hàm `quyetTraSau` (`src/shared/tra-sau.ts`), gọi từ `src/modules/billing/tra-sau.ts` cho cổng lưu, xác nhận, sửa tăng. Theo dịch vụ (`SERVICE`): đối tác được hưởng là đủ, không xét hạn mức, chỉ chặn khi có đơn quá hạn. Theo hạn mức (`LIMIT`): cần hạn mức do Quản trị hoặc Quản trị hệ thống cấp.
- **Dấu xác minh** (ADR-0210): hàm thuần `src/shared/dau-xac-minh.ts`; không luật nào đọc dấu (bài `src/dau-xac-minh-chi-de-biet.test.ts`).
- **Bản chạy thật** (GET công khai `/api/dang-ky/cau-hinh`, 8/12): đăng ký đang mở; năm loại (Công ty lữ hành chỉ tổ chức; Hướng dẫn viên, Lễ tân khách sạn, Tài xế taxi, Cộng tác viên cá nhân); chính sách riêng tư phiên bản 2, phần tổ chức mở; mục bắt buộc ROLE, CALLED, HO_TEN, NGAY_SINH, CCCD; ảnh căn cước tuỳ chọn, ảnh GPKD bắt buộc.

## 10. Ràng buộc: luật và quyết định bị đụng

| Văn bản | Đụng gì | Cách xử lý |
|---|---|---|
| Hiến chương 5.29 (chủ duyệt 15/11) | «Người chưa được một người có trách nhiệm … tạo hoặc duyệt thì không có phiên»; «Người xác minh và người duyệt là hai người khác nhau» | Đề xuất sửa hai câu ở lát F: câu hai người ở lượt 1, câu máy duyệt ở lượt 2. Phần còn lại giữ nguyên (phiếu trước, hồ sơ sau; tự đặt PIN; dọn phiếu). |
| ADR-0206 (15/11) | Đ11 nội dung phiếu đòi giấy tờ; Đ4 vòng đời có `CHỜ DUYỆT`; Đ8 hàng «dò xem số, email nào đã có tài khoản» | ADR lượt 1 thay Đ11 (phiếu ngắn), phiếu mới không qua `CHỜ DUYỆT`; ADR lượt 2 nói rõ phần lộ còn lại của Đ8 (câu A) |
| ADR-0207 (15/11) | Đ1 hai bước hai người; Đ2 mục 3 («đã gọi» bắt buộc) và mục 6 («đạt» là đạt mọi mục bắt buộc); Đ4 bước duyệt; vế «khác người» của Đ5; Đ7 mã mới trước khi đặt PIN | ADR lượt 1 thay Đ1, Đ4, vế khác người, và Đ2 mục 3, 6 cho phiếu ngắn (lát A.3); ADR lượt 2 thay một phần Đ7 |
| ADR-0219 (18/11) | Bảng ai làm bước nào | ADR lượt 1: mọi việc của phiếu thuộc `registration.verify`; `registration.approve` thôi dùng |
| ADR-0209 (15/11) | Cấp áp lúc duyệt theo vai người duyệt chọn | Giữ nguyên. Máy không đổi vai nên cấp theo vai trên phiếu |
| ADR-0210 (15/11) | Đ1 đoạn hai (người xác minh kết luận đạt mọi mục bắt buộc, lô duyệt ghi đạt cả họ tên); Đ6 (phiếu đăng ký luôn đòi ít nhất các mục ở Đ1); Đ5 dấu chỉ để biết | ADR lượt 1 thay Đ1 đoạn hai và Đ6 cho phiếu ngắn: các mục đó chuyển sang phiếu hoàn tất, nên hồ sơ mở từ phiếu ngắn mang «Chưa xác minh». Đ5 giữ nguyên: cổng trả sau đọc dữ kiện «chờ giấy tờ» của `dang-ky`, không đọc dấu |
| ADR-0212, ADR-0213 (16/11) | Phần tổ chức trên phiếu; người quản lý; lời mời | Lượt 3: phần tổ chức đi phiếu hoàn tất; «Đăng ký cho công ty» giữ phần tổ chức trên phiếu đầu; lời mời giữ |
| ADR-0125 | Phiếu tự khai do Quản trị, Nhân sự kiểm; đ5 lính gác tách nhiệm vụ (người đã tạo, đã chạm quyền truy cập tài khoản không xác minh giấy tờ của nó) | Không đổi người kiểm phiếu tự khai; chỉ thay lối tự khai bằng lối «Hoàn tất hồ sơ» khi tài khoản đang chờ giấy tờ. Lính gác đ5 áp nguyên cho «Kiểm đạt» của phiếu hoàn tất (lát B.5) |
| ADR-0168, 0178 (trả sau); ADR-0230 («Trả lúc check-in») | Ai được trả sau; đối tác chọn «Trả lúc check-in» khi không trả sau được, khách không trả thì đối tác nợ | Thêm một điều kiện chặn đứng đầu `quyetTraSau`; nếu câu B chọn a, thêm cùng điều kiện ở cổng «Trả lúc check-in» của `orders` (lát C.5) |
| Hiến chương 5.11 | Tác nhân có định danh riêng, quyền riêng, đi qua lệnh có kiểm quyền | Tác nhân mới đúng một ô, lệnh hỏi `can(tác nhân, ô)` như tác nhân dọn phiếu |
| ADR-0186 (8/11) | Đ1: chỉ việc định giờ được dựng tác nhân (bài N7 của `src/tac-nhan-tu-dong.test.ts`) | ADR lượt 2 thêm một ngoại lệ có tên cho tác nhân tự mở trong route gửi phiếu, và siết bài N7 xuống mức hàm: hôm nay N7 chỉ so danh sách tệp, mà `dang-ky/index.ts` vừa dựng tác nhân dọn phiếu vừa khai route gửi phiếu, nên một lời dựng tác nhân sai chỗ trong tệp đó sẽ không làm bài nào đỏ |
| Hiến chương 5.28 | Tách nhiệm vụ trên từng đối tượng | Một người làm trọn một phiếu là lời chủ 8/12. Lớp bù: nhật ký; lính gác ADR-0125 đ5 (người mở tài khoản không kiểm giấy tờ của nó); trả sau theo hạn mức còn cần người giữ ô cấp hạn mức. Trả sau theo dịch vụ thì không cần người thứ hai (mục 16) |
| Hiến chương 2.1 | Một người một hồ sơ | Máy chỉ sinh hồ sơ khi không hồ sơ nào trùng số hay email; khớp theo tên không xét (giới hạn ở mục 16) |

## 11. Ba cách đã xét

- **Cách 1 (chủ chọn 8/12): phiếu là cửa vào duy nhất, máy duyệt ca không trùng.** Dùng lại lớp chặn đăng ký hàng loạt, câu chốt, lô duyệt, dọn phiếu, chép đồng ý chính sách, cấp mặc định đã chạy thật. Mọi tài khoản đối tác sinh từ một lệnh duyệt, dù người bấm là văn phòng hay máy.
- **Cách 2: mở tài khoản thẳng, phiếu chỉ còn cho ca trùng; giấy tờ qua «Hồ sơ của tôi».** Loại vì hai đường cùng tạo tài khoản đối tác, và «Hồ sơ của tôi» do Quản trị, Nhân sự kiểm, khác người chủ chọn.
- **Cách 3: bỏ hẳn phiếu, mọi thứ thành hồ sơ tự khai.** Loại vì đụng hầu hết hàng rào dựng từ 15/11 và phải chuyển các phiếu đang mở; rủi ro lớn so với lợi ích ở quy mô hiện tại.

## 12. Thiết kế

### Lát A. Phiếu ngắn và một người (bản 1)

1. **Mục khai của phiếu cá nhân:** họ tên (các ô đang có), số điện thoại, vai cá nhân HOẶC mã mời vào tổ chức, đồng ý chính sách riêng tư phiên bản hiện hành. Bỏ khỏi trang và khỏi luật gửi: ngày sinh, giới tính, địa chỉ, giấy tờ (loại, số, ngày, nơi, hạn), ảnh, người giới thiệu, «Tệp khác». Cột của bản khai giữ nguyên, để trống. Sửa ở `src/shared/dang-ky-truong.ts` (hợp đồng biểu mẫu), `web/dang-ky.ts`, đầu vào `mucChuaDapUng` của `phieu-route.ts`. Mục phải có lúc gửi phiếu ngắn: ROLE, HO_TEN, số điện thoại hợp lệ; NGAY_SINH và CCCD chuyển sang phiếu hoàn tất (lát B). Phần tổ chức của phiếu giữ như hôm nay tới bản 3.
2. **Giữ chữ đã gõ:** khi phiên hết và người đăng ký nhập lại mã, trang điền lại các ô từ bộ nhớ của chính trang đang mở. Không ghi bộ nhớ trình duyệt, không gửi máy chủ.
3. **Lệnh một người «Mở tài khoản»** (cổng `office`, ô `registration.verify` + `party.view`): một lô gồm câu «xác minh đạt» đang có rồi lô duyệt đang có. Điều kiện:
   - phiếu ở `CHỜ XÁC MINH`, đúng phiên bản;
   - đã có kết luận Danh bạ;
   - mọi mục phải đạt của phiếu đã có kết luận đạt. Với phiếu ngắn, mục phải đạt là ROLE, cộng CALLED khi kết luận là «gắn vào hồ sơ có sẵn»; NGAY_SINH, CCCD không còn là mục phải đạt của phiếu ngắn. Lô ghi `mucDat` rỗng, nên hồ sơ mới mang «Chưa xác minh».

   Đây là chỗ thay ADR-0207 Đ2 mục 3, 6 và ADR-0210 Đ1 đoạn hai, Đ6 (mục 10). Hôm nay `mucPhaiDat` (`xac-minh-route.ts`) và kiểm lúc gửi (`phieu-route.ts`) đều ghép danh sách của ADR-0210; phiếu ngắn rẽ khỏi danh sách đó theo loại phiếu, không sửa dữ liệu `pty_verification_requirement`.
4. **Câu chốt:** tạo lại `dk_decision_guard` bỏ vế `dk_decision_same_person`; vế «đã xác minh đạt đúng phiên bản» đứng nguyên vì lệnh một người ghi cả hai trong cùng lô. Cờ `super_admin_flag` thôi dùng cho quyết định mới, cột giữ cho lịch sử.
5. **Từ chối, trả về, gửi lại lời mời đặt PIN:** cùng ô `registration.verify`. `registration.approve` rời bảng quyền; route duyệt cũ ở cổng `accounts` gỡ.
6. **Phiếu đang mở lúc phát hành:** đi tiếp theo luật mới. Phiếu đang ở `CHỜ DUYỆT` hiện ở hàng chờ của người kiểm, bấm «Mở tài khoản» được. Bản khai cũ có giấy tờ thì người kiểm vẫn kết luận các mục đó và lô ghi dòng xác minh như hôm nay (không thành «chờ giấy tờ», lát C).

### Lát B. Hoàn tất hồ sơ: giấy tờ sau, trong Nền tảng (bản 1)

1. **Loại phiếu mới** (mã giữ chỗ `HOAN_TAT`; mở bằng cách tạo lại trigger `dk_registration_kind_ins`, như cách mở loại tổ chức). Phiếu gắn với một tài khoản đã có từ lúc tạo; mỗi tài khoản tối đa một phiếu hoàn tất đang mở. Cách gắn (cột mới, hay loại danh tính «tài khoản» theo chỗ ADR-0206 Đ3 đã chừa) do người thi công chọn.
2. **Ai mở được (bản 1):** tài khoản giữ quyền Đối tác mà hồ sơ đang «chờ giấy tờ» (lát C). Thẻ ở trang chủ, nút ở trang Tôi; ở «Hồ sơ của tôi», các mục ngày sinh, địa chỉ, giấy tờ dẫn sang phiếu này thay cho lối tự khai, cho tới khi hết «chờ giấy tờ».
3. **Mục khai:** ngày sinh, giới tính (tuỳ chọn), địa chỉ, căn cước (số, ngày cấp, nơi cấp, hạn), ảnh căn cước hai mặt **bắt buộc** (theo bảng ô tệp của ADR-0233), đồng ý chính sách phiên bản hiện hành lúc gửi.
4. **Route** dưới phiên Nền tảng (cổng `staff`, thân hỏi ô mới, tên giữ chỗ `registration.self_complete`, Đối tác `own`): xem, lưu nháp, gửi, rút, tải ảnh. Chúng đi qua lớp chống ghi trùng như mọi route có đăng nhập, và **không** đọc cookie đăng ký (không vào tập route đóng của ADR-0206 Đ6).
5. **Người kiểm:** cùng hàng chờ, cùng màn kết luận từng mục. Mục phải đạt = mục bắt buộc của ADR-0210 cho cá nhân (họ tên, ngày sinh, căn cước) + CALLED (người kiểm gọi số đăng nhập). Không có bước Danh bạ (hồ sơ đã biết); số căn cước thuộc hồ sơ khác thì 409 trước lô như hôm nay (`canCuocThuocHoSoKhac`). Lính gác tách nhiệm vụ của ADR-0125 đ5 áp nguyên: người đã tạo tài khoản (người bấm «Mở tài khoản») hay đã chạm quyền truy cập của nó theo ba tầng của lính gác thì không kiểm phiếu hoàn tất của tài khoản đó; tài khoản do tác nhân mở (bản 2) không loại ai.
6. **Lệnh «Kiểm đạt»** (một người, ô `registration.verify`): một lô = câu chốt + các câu của `parties` cho hồ sơ có sẵn (giá trị, giấy tờ, dòng xác minh, tệp — các câu 4, 5, 7 của lô duyệt hôm nay) + đồng ý chính sách nếu khác phiên bản đã có + phiếu sang `ĐÃ DUYỆT` + nhật ký + thư báo. Không câu nào của `staff`.
7. **Vòng đời:** `ĐANG ĐIỀN → CHỜ XÁC MINH → (CẦN BỔ SUNG) → ĐÃ DUYỆT | TỪ CHỐI | ĐÃ RÚT | HẾT HẠN`. Ẩn danh và dọn tệp theo ADR-0208, tác nhân dọn phiếu áp cho loại mới.

### Lát C. Cổng trả sau (bản 1)

1. **Dữ kiện «hồ sơ chờ giấy tờ»** (chủ: `dang-ky`): hồ sơ là kết quả của một phiếu mở tài khoản quyết sau ngày phát hành, kết luận Danh bạ «hồ sơ mới», lô mở không ghi kết luận đạt cho mục căn cước; **và** chưa có phiếu hoàn tất nào của tài khoản đó ở `ĐÃ DUYỆT`. Công bố bằng view `v_dk_*` hoặc một hàm tra do gốc lắp ráp tiêm (khuôn `ctx.isAssigned`), vì `billing` không import `dang-ky`.
2. **`quyetTraSau` nhận thêm một dữ kiện của bên đặt** (tên giữ chỗ `choGiayTo`). Đúng thì trả `{ ok: false, ma: "cho_giay_to", cau }` **trước** mọi nhánh, cả `SERVICE` lẫn `LIMIT`. Câu ở mục 7. Giao diện hiện lý do theo đúng cách đang hiện lý do «không có hạn mức».
3. **Phạm vi:** bên đặt là tổ chức thì xét tổ chức (tổ chức sinh từ lát E đã được kiểm giấy tờ). Tài khoản gắn hồ sơ có sẵn, đối tác cũ, hồ sơ văn phòng tạo: không bao giờ «chờ giấy tờ».
4. **Bất biến mới** ở `scripts/audit-checks.mjs` (mã giữ chỗ `R-DK-6`, mức lỗi): không đơn trả sau nào lập sau ngày phát hành có bên đặt đang «chờ giấy tờ» lúc lập.
5. **«Trả lúc check-in»** (nếu câu B chọn a, đang là khuyến nghị): hình thức này là đơn thanh toán ngay, không đi qua `quyetTraSau`, và đối tác chọn được nó đúng khi không trả sau được (ADR-0230). Bên đặt «chờ giấy tờ» thì không chọn được: thêm cùng điều kiện vào luật dùng chung `traLucCheckinDuocChon` và cổng máy chủ `traLucCheckinHopLe` (`src/shared/tra-luc-checkin.ts`), để giao diện ẩn và máy chủ chặn bằng một luật. `R-DK-6` phủ cả hình thức này.

### Lát D. Máy tự mở tài khoản (bản 2)

1. **Tác nhân mới** (mã giữ chỗ `TU_MO_TAI_KHOAN`) trong `MA_TAC_NHAN`, đúng một ô mới (tên giữ chỗ `registration.auto_open`). Lệnh chạy ngay sau khi lô «gửi phiếu» của người đăng ký thành công, trong cùng lời gọi; hỏng giữa chừng thì phiếu nằm ở `CHỜ XÁC MINH` chờ văn phòng, không bao giờ nửa vời. Đây là lần đầu một lời gọi công khai kích một tác nhân ghi tài khoản: ngoại lệ có tên của ADR-0186 Đ1, chủ duyệt ở lượt 2. Siết bài N7 (`src/tac-nhan-tu-dong.test.ts`) để chỉ đúng một hàm của `dang-ky` được dựng tác nhân này và chỉ route gửi phiếu được gọi hàm đó; sửa cố ý để thấy bài đỏ một lần. Chạy bằng Cron (15 phút một lần) thì không cần ngoại lệ, nhưng mất việc đặt PIN liền mà chủ đã chọn ở cách 1.
2. **Điều kiện máy mở (đủ cả):** công tắc «Tự mở tài khoản» đang bật (cột mới của `dk_policy`); chưa vượt trần trong ngày theo giờ Việt Nam (cột mới); phiếu cá nhân, không phần tổ chức; vai cá nhân đang mở, hoặc mã mời hợp lệ khớp số (ADR-0213 Đ7.5); số chuẩn hoá chưa là số đăng nhập của tài khoản nào; không hồ sơ nào chưa gộp (cá nhân hay tổ chức, kể cả hồ sơ ở Thùng rác) có liên hệ mở trùng số hoặc trùng email; không đang bảo trì. Đọc Danh bạ qua một hàm công bố mới của `parties` trả đúng/sai, không trả hồ sơ.
3. **Lô:** máy ghi kết luận Danh bạ «hồ sơ mới» và kết luận đạt cho mục ROLE dưới tên tác nhân → câu chốt → lô duyệt đang có (hồ sơ mới, `mucDat` rỗng, không giấy tờ, cấp theo vai trên phiếu) → nhật ký `staff_created` do tác nhân đứng tên → thư «tài khoản đã mở» kèm hạn đặt PIN. Câu chốt kiểm lại công tắc, trần, «không phần tổ chức», «hồ sơ mới» và người quyết là tác nhân. Chỉ mục duy nhất của số đăng nhập là lưới cuối cho ca số vừa có tài khoản. `dk_decision.kind` có `CHECK` liệt kê nên không thêm loại bằng `ALTER`: rẽ nhánh theo người quyết hoặc theo loại phiếu, người thi công chọn.
4. **Đặt PIN liền:** `datPinKichHoat` nhận thêm ca «phiếu vừa được tác nhân mở trong chính phiên này và mã email của phiên nhập chưa quá 30 phút» thì không đòi mã mới. Mốc nhập mã nằm trong cookie đã ký. Mọi điều kiện khác của ADR-0207 Đ7 giữ.
5. **Không lộ lý do:** mọi điều kiện trượt (số đã có tài khoản, trùng hồ sơ, vượt trần, công tắc tắt, bảo trì, hỏng giữa chừng) trả cùng một câu («Văn phòng sẽ xem phiếu và báo bạn qua email.»), cùng mã trạng thái, cùng khoảng thời gian. Việc ca không trùng mở ngay vẫn cho người cố ý dò biết một số hay email đã quen chưa: đó là phần lộ chủ chấp nhận ở câu A. Câu A chọn b thì bản 2 hoãn tới khi có tin nhắn.
6. **Danh sách «Tài khoản máy vừa mở»** ở hàng chờ (ô `registration.queue.view`): mã phiếu, tên hiển thị, vai, lúc mở, đã đặt PIN chưa, lối sang tài khoản để ngưng. 30 ngày gần nhất.
7. **Màn Chính sách đăng ký:** thêm công tắc và trần, ghi dòng chính sách mới như công tắc «Nhận đăng ký mới» (ô `registration.policy.write`, chỉ Quản trị hệ thống). Phát hành với công tắc tắt.

### Lát E. Phần công ty sau (bản 3)

1. **Tài khoản đối tác đã có:** «Tổ chức của tôi» → «Thêm công ty» → phiếu hoàn tất có phần tổ chức (trường của `dk_submission_org`, ADR-0212 Đ4; ảnh GPKD bắt buộc; vai tổ chức; tích «Tôi được tổ chức cho phép đăng ký thay»). Mở cho mọi tài khoản giữ quyền Đối tác.
2. **Một người kiểm:** kết luận mục tổ chức, kết luận Danh bạ cho tổ chức (mã số thuế, rồi GPKD, rồi tên), «Kiểm đạt» ⇒ lô: hồ sơ tổ chức mới và `MANAGER_OF` cho người khai; hoặc gắn tổ chức có sẵn, không người quản lý (văn phòng giao sau, ADR-0213 Đ6). Dùng lại câu của ADR-0212 Đ6.
3. **«Đăng ký cho công ty»** (người không làm đối tác riêng): phiếu đầu có phần tổ chức và vai cá nhân rỗng (ADR-0212 Đ4, ADR-0213 Đ9), luôn đi văn phòng; một người kiểm và mở tài khoản, tổ chức, `MANAGER_OF` trong một lô.
4. Cấp của tổ chức mới theo ô «Cấp cho đối tác tự đăng ký» của vai tổ chức (ADR-0209). Công tắc «đăng ký cho cả tổ chức» trên phiếu cá nhân bỏ khỏi trang đăng ký.

### Lát F. Đề xuất sửa Hiến chương 5.29 (chữ nháp)

Câu đang có, giữ nguyên ngoài hai chỗ dưới đây.

- **Lượt 1.** Thay câu «**Người xác minh và người duyệt là hai người khác nhau**; Toàn quyền làm được cả hai và khi đó có ghi dấu (5.8, 5.28).» bằng: «**Một người có trách nhiệm, xem được Danh bạ, vừa kết luận vừa duyệt** (chủ dự án quyết ngày 8/12/2026, thay luật hai người ngày 15/11). Tài khoản mở từ phiếu không có giấy tờ chưa được trả sau cho tới khi giấy tờ được kiểm đạt.»
- **Lượt 2.** Câu đầu thành: «Người chưa được một người có trách nhiệm của công ty tạo hoặc duyệt, **hoặc chưa được tác nhân tự động có định danh riêng (5.11) duyệt theo công tắc và trần do Quản trị hệ thống đặt**, thì không có phiên của Nền tảng.» Câu về Danh bạ thêm: «Tác nhân chỉ được kết luận «hồ sơ mới», chỉ khi không hồ sơ nào trùng số điện thoại hay email, và chỉ cho phiếu không mang giấy tờ, không mang phần tổ chức; mọi phiếu khác chờ người.»
- Dòng 5.29 của bảng thi hành cập nhật danh sách bài kiểm theo lát A, D.

## 13. Đối chiếu

- **Theo Oracle:** định danh trước vai trò (Oracle 1): máy chỉ sinh hồ sơ khi không có ứng viên trùng, vai gắn sau trên cùng hồ sơ. Đổi trạng thái là một lệnh có kiểm luật (Oracle 2): máy mở bằng đúng lệnh duyệt của người, cùng lô, cùng câu chốt. Bất biến sát dữ liệu (Oracle 3): công tắc, trần, «chỉ hồ sơ mới» nằm trong câu chốt của cơ sở dữ liệu. Ai × thao tác × phạm vi (Oracle 4): một ô cho người kiểm, đối tác chỉ phiếu của mình. Tác nhân là người làm, không phải nguồn sự thật (Oracle 6): tác nhân có định danh, một ô, nhật ký, không quyết tiền; trả sau vẫn chờ người kiểm giấy tờ.
- **Theo MWG:** một sự thật (T2): một cửa sinh tài khoản đối tác, một dữ kiện «chờ giấy tờ», một hàm trả sau. Kiểm soát bằng thiết kế (T3): công tắc, trần, câu chốt, cổng trả sau ở một hàm. Chuẩn hoá trước, tự động hoá sau (T4): bản 1 gọn việc của người, bản 2 mới cho máy làm, sau công tắc. Chủ sở hữu rõ (T5): `dang-ky` giữ phiếu và dữ kiện chờ giấy tờ, `billing` giữ luật trả sau, `parties` giữ hồ sơ, `pricing` giữ cấp.
- **Kernel 18:** dòng 1 (định danh: thêm đường mở tài khoản do tác nhân, đặt PIN liền trong phiên), dòng 2 (bên, vai: máy sinh hồ sơ), dòng 4 (quyền: bỏ `registration.approve`, thêm ô của tác nhân và ô tự hoàn tất), dòng 9 (luồng, duyệt: một bước thay hai), dòng 10 (chính sách có hiệu lực: cột mới của `dk_policy`), dòng 12 (nhật ký: tác nhân đứng tên). Tờ khai `docs/kernel-18.md` sửa cùng lần lưu của từng bản.
- **Chọn:** cách 1. Không thêm dịch vụ ngoài (C12: tin nhắn mua khi cần). Hai người từng chặn lỗi «một người tự tạo đối tác giả rồi tự duyệt»; nay ai cũng tự mở được tài khoản thanh toán ngay, nên chỗ cần chặn dời sang việc mở trả sau, và chủ đã chọn một người kiểm giấy tờ (C14); lính gác sẵn có giữ người mở tài khoản khác người kiểm giấy tờ của nó. Lệch có tên: Hiến chương 5.28 (tách nhiệm vụ) theo lời chủ 8/12; ADR-0186 Đ1 (tác nhân chỉ chạy theo giờ) và ADR-0206 Đ8 (chống dò) ở lượt 2, kèm phần lộ ở câu A.

## 14. Thứ tự thi công và cách kiểm

**Thứ tự.** Mỗi bản: ADR (kèm diff Hiến chương ở lượt 1, 2) chủ duyệt → thi công → người kiểm độc lập → chủ nhập bản chính, triển khai. Bản 2 chỉ bắt đầu khi bản 1 đã chạy thật. Với phần một: hai phần chạm khác chỗ phần lớn; chỗ chung là `billing` (phần một bản 4 sửa sổ nợ phí đưa đón, phần hai bản 1 sửa `quyetTraSau`), thi công tuần tự.

**Tiêu chí nghiệm thu (viết trước, mỗi dòng thành bài kiểm đỏ trước xanh sau).**

- Bản 1:
  - Phiếu ngắn gửi được khi thiếu ngày sinh, căn cước, ảnh; thiếu họ tên hay vai thì không.
  - Quản lý bán hàng mở được tài khoản một mình; Quản trị, Nhân sự gọi route mở: 403.
  - Câu chốt không còn chặn người mở trùng người kết luận.
  - Gắn hồ sơ có sẵn mà chưa kết luận «Đã gọi»: không mở được.
  - Hồ sơ mới từ phiếu ngắn mang «Chưa xác minh». `quyetTraSau` trả `cho_giay_to` cho cả `SERVICE` lẫn `LIMIT`, kể cả khi đã có hạn mức.
  - Đối tác cũ có hạn mức, tài khoản gắn hồ sơ có sẵn: trả sau y như trước; mọi ca sổ vàng hiện có xanh nguyên, không sửa đáp án.
  - Phiếu hoàn tất: tài khoản chờ giấy tờ mở được; tài khoản khác bị từ chối.
  - Người đã bấm «Mở tài khoản» kiểm phiếu hoàn tất của chính tài khoản đó: bị từ chối (lính gác ADR-0125 đ5), đi đường lệnh thật.
  - Câu B chọn a: bên đặt chờ giấy tờ không thấy lựa chọn «Trả lúc check-in», và gọi thẳng máy chủ thì bị chặn.
  - «Kiểm đạt» ghi dòng xác minh, giấy tờ, tệp vào hồ sơ có sẵn và không sinh hồ sơ hay tài khoản; trả sau mở ngay sau đó.
  - Số căn cước thuộc hồ sơ khác: 409 trước lô.
  - Nhật ký, lịch sử phiếu không chứa số điện thoại, email, số giấy tờ.
  - e2e: phiếu ngắn → mở → đặt PIN → đăng nhập → đơn thanh toán ngay → hoàn tất → kiểm đạt → đơn trả sau theo dịch vụ.
- Bản 2:
  - Công tắc tắt, vượt trần, phiếu có phần tổ chức: máy không mở.
  - Số đã là số đăng nhập, số hay email trùng hồ sơ, vượt trần, công tắc tắt: máy không mở, và mọi ca trả cùng một câu, cùng mã trạng thái.
  - Tác nhân đúng một ô; bài N7 đỏ khi một hàm hay route khác dựng tác nhân này.
  - Câu chốt từ chối khi điều kiện sai, kiểm bằng đường câu ghi thật.
  - Đặt PIN liền trong 30 phút; quá thì đòi mã.
  - Hai lời gọi gửi song song cùng số: đúng một tài khoản.
  - Bài «bốn cửa cấp phiên» giữ bốn.
  - `staff_created` mang tác nhân.
- Bản 3:
  - Thêm công ty mới: tổ chức mới và người khai là người quản lý.
  - Gắn tổ chức có sẵn: không người quản lý.
  - «Đăng ký cho công ty» luôn đi văn phòng.
  - GPKD hay mã số thuế trùng: 409.

**Hàng rào bị đổi** (Hiến pháp 9.4; mỗi rào đổi xong phải quan sát chặn thật một lần và cập nhật dòng ở `docs/SO-HANG-RAO.md`):
- ảnh chụp bảng quyền `src/shared/permissions.test.ts`;
- ảnh chụp cổng `src/route-access.test.ts`;
- tập route cookie đăng ký `src/dang-ky-route-dong.test.ts`;
- `src/tac-nhan-tu-dong.test.ts` (bài N7 siết xuống mức hàm ở bản 2);
- luật (4b) của `src/route-write-guard.test.ts`;
- `R-DK-*` ở `scripts/audit-checks.mjs`: đọc lại R-DK-1, R-DK-4, R-DK-5 cho loại phiếu mới, thêm R-DK-6;
- các bài ở dòng 5.29 của bảng thi hành Hiến chương.

**Bài học từ bản 1 của phần một:** route mới phải khai ở các danh sách rào Thùng rác (`tests/audit/thung-rac-*.mjs`) và các bài đếm route (`src/lan-gui-phu-route.test.ts`, `src/xem-nhu-vai-khong-lo-toan-quyen.test.ts`). Đọc các bài đó trước khi viết route.

**Kịch bản Chrome:** `dang-ky-smoke.mjs`, `dang-ky-to-chuc-smoke.mjs` đổi theo phiếu ngắn và một người; thêm kịch bản cho phiếu hoàn tất (390 và 1280).

## 15. Để lại cho người thi công

Tên mã, tên cột, tên route, tên ô quyền đều là tên giữ chỗ. Người thi công chọn:
- cách gắn phiếu hoàn tất với tài khoản;
- cách rẽ nhánh câu chốt cho tác nhân và cho phiếu hoàn tất, vì `CHECK` của `dk_decision.kind` không sửa được bằng `ALTER`, và `dk_decision_guard` hôm nay đòi `CHO_DUYET` cùng `match_kind` (phiếu hoàn tất không có cả hai);
- gửi phiếu và máy mở là một lô hay hai lô liền nhau;
- cách tách màn hàng chờ;
- trang mới theo công thức c của `docs/CHANGE-GUIDE.md` (khai `PAGES`, `build:web`, điều hướng, trần gói).

Số migration và số ADR đặt lúc thi công, sau khi liệt kê mọi nhánh. Ngày 8/12, số lớn nhất ở mọi nhánh là migration 0201 và ADR-0244.

## 16. Chưa chắc, chưa kiểm

- Cấp 6 trên bản chạy thật là cấp nào, và ô «Cấp cho đối tác tự đăng ký» đang đặt gì: chưa kiểm (lần xem gần nhất 4/11 có TA1 đến TA6).
- Số phiếu đang mở và số đối tác cũ đang trả sau: chưa đếm (thiết kế không đổi gì với họ).
- Trần 30 tài khoản mỗi ngày và cửa sổ 30 phút đặt PIN liền: đề xuất, chưa có số đo.
- Trả sau theo dịch vụ chỉ cần bên đặt được hưởng và dịch vụ có dấu, không cần hạn mức hay người thứ hai. Từ bản 2, một người giữ ô kiểm giấy tờ có thể tự gửi phiếu cho một đối tác giả (máy mở) rồi tự kiểm giấy tờ của nó, là mở được trả sau theo dịch vụ; lính gác ADR-0125 đ5 không bắt ca này vì người tạo tài khoản là tác nhân. Ở bản 1 lính gác bắt được, vì người mở là người. Hai người thông đồng thì luôn làm được. Lớp bù: nhật ký, ảnh căn cước bắt buộc.
- Phần lộ của câu A: ai có hộp thư dò được một số hay email đã có trong Danh bạ chưa, mỗi lần tốn một hộp thư, bị Turnstile và trần làm chậm, và để lại dấu ở hàng chờ hay danh sách «máy vừa mở».
- Người khai số khác nhưng cùng người thật: máy sinh hồ sơ trùng; văn phòng gộp (ADR-0068). Bất biến cảnh báo trùng số của phần một bản 3 bắt một phần.
- Người chiếm số của người khác (số chưa có trong Danh bạ): người thật đăng ký sau sẽ rơi vào ca trùng; văn phòng ngưng tài khoản giả và xử lý số. Chưa có quy trình viết sẵn.
- Khi phần một bản 3 lên, mọi người mua qua văn phòng đều có hồ sơ mang số, nên họ tự đăng ký sẽ rơi vào ca trùng và chờ văn phòng ghép. Đúng lựa chọn 2-a của chủ.
- Ứng dụng trên kho (ADR-0200): đã kiểm ngày 8/12, lối xin xoá tài khoản ngay trong ứng dụng (ADR-0200 Đ4) vẫn chờ duyệt (chủ để riêng ngày 13/11, chờ HC-5.19); mã chỉ có phiếu xin xoá dữ liệu cá nhân, phiếu đó không ngưng tài khoản. Chỗ thiếu này có từ khi mở đăng ký 16/11, không do phần hai sinh ra. Nếu Nền tảng đã lên kho ứng dụng thì nên duyệt Đ4 trước khi bật công tắc tự mở. Chưa kiểm Nền tảng đã lên kho chưa.
- Chưa có thông báo cho văn phòng khi có phiếu chờ; phiếu hoàn tất có thể nằm lâu nếu không ai mở hàng chờ.
