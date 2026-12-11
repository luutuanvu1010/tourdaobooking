# Tự sửa chữ và con số trang giới thiệu đối tác (đặc tả ngắn, 2026-12-10)

> Mẫu `MAU-DAC-TA-NGAN.md`. Tiếp nối `2026-12-09-trang-gioi-thieu-doi-tac.md`; mục 3 của đặc tả đó ghi việc này là «không làm lần này». Lời chủ ngày 10/12, nguyên văn: «ok giữ nguyên, làm hướng 2 cho tôi». «Giữ nguyên» nghĩa là không tách trang giới thiệu ra Worker riêng. «Hướng 2» là phương án AI vừa nêu: con số và câu chữ hay đổi (150 tỷ, 300 đối tác, 10%) thành dữ liệu người có quyền tự sửa trong Nền tảng, không phải chờ phát hành. Bản này đã sửa theo ba người soát độc lập (đọc như người thi công, kiểm từng sự thật, phản biện).

## 1. Việc gì, cho ai, vì sao
Hôm nay, muốn đổi một con số trên trang `/dang-ky` (ví dụ chiết khấu từ 10% lên 12%) thì phải nhờ AI sửa mã rồi chờ một lần phát hành. Việc này cho người có quyền sửa ngay trong Nền tảng phần hay đổi nhất của trang giới thiệu: tiêu đề, đoạn mô tả và ba điểm nổi ở đầu trang, mức chiết khấu, bốn ô con số. Lưu xong, người xem tải lại trang là thấy chữ mới.

## 2. Xong khi
- Quản trị hệ thống mở trang «Phiếu đăng ký đối tác» và thấy khối mới (tên chờ câu 3), điền sẵn đúng chữ đang chạy. Người đó đổi ô «Mức chiết khấu tối đa» từ 10 thành 12 rồi bấm «Lưu». Người lạ tải lại `/dang-ky` thấy «12%» ở cả ba chỗ (phần tô màu của tiêu đề, ô số thứ ba, mô tả thẻ chiết khấu). Không cần phát hành.
- Bấm «Lưu» khi có ô sai thì máy báo ngay dưới đúng ô đó, không lưu, chữ đang gõ còn nguyên. Ô sai gồm: ô số dài quá trần (ví dụ «Hơn 1.000 đối tác»), ô bắt buộc bị bỏ trống, ô có số điện thoại hoặc email (câu báo chỉ sang Danh bạ để sửa hotline). Để trống điểm nổi thứ ba thì trang chỉ còn hai điểm.
- Bấm «Lưu» mà không đổi gì thì không thêm bản mới. Hai người cùng mở khối, người thứ hai bấm «Lưu» sau: máy báo «có người vừa sửa», chữ người đó đang gõ còn nguyên.
- Mỗi lần lưu thêm một bản mới, bản cũ giữ nguyên trong cơ sở dữ liệu. Nhật ký ghi ai, lúc nào, những ô nào đã đổi. Chữ trước và sau xem lại được từ hai bản lưu.
- Vai không được sửa (theo câu 1) không thấy khối, gọi thẳng đường lưu thì bị từ chối.
- Ngay sau lần triển khai mang việc này, trang `/dang-ky` nhìn y hệt hôm nay. Có bài kiểm so bản đầu tiên với chữ đang chạy hôm nay. Nếu phần nội dung đọc lỗi thì trang vẫn cho đăng ký như cũ, chỉ ẩn phần giới thiệu. Công tắc «Nhận đăng ký mới» tắt thì trang vẫn như hôm nay.
- Chữ rộng nhất được phép (ví dụ «1.000+ tỷ», mức 100%) không làm tràn ở khổ 360, 390, 850 và 1280: máy đo khung không báo lỗi, trang không cuộn ngang.
- `npm test`, typecheck và e2e đều xanh, có người kiểm độc lập soát.

## 3. Không làm lần này
Ảnh và biểu tượng. Các mục còn lại của trang, kể cả tên thẻ «Chiết khấu cao nhất thị trường» và dải «Đối tác toàn quốc của Vinpearl, Sun Group» (vẫn trong mã; muốn đổi thì nhắn AI một lần). Xem trước khi lưu. Nút khôi phục bản cũ. Hẹn giờ cho chữ có hiệu lực. Bản tiếng Anh. Hotline và tên công ty, vì hai thứ này đã sửa được ở Danh bạ. Cho Google tìm thấy trang.

## 4. Loại việc
- [x] Việc lớn, vì có bảng mới (dữ liệu, migration), phải quyết ai được sửa (quyền) và có nới hàng rào (câu 1, câu 2). Bắt buộc có người kiểm độc lập.
- Cần ADR: có. AI soạn một ADR ngắn sau khi chủ trả lời ba câu dưới (tiền lệ: ADR-0255 về cách lưu, ADR-0202 về chuyện chỉ Toàn quyền sửa chữ hiện trên cửa công khai). Chủ duyệt ADR rồi mới thi công.

## 5. Câu hỏi cho chủ
1. **Ai được sửa?**
   - (a) Khuyến nghị: chỉ Quản trị hệ thống, dùng lại quyền đang mở công tắc «Nhận đăng ký mới» trên cùng màn. Làm vậy không thêm ô quyền nào. Đổi lại, phải cho thêm đúng một đường lưu vào danh sách có tên của hàng rào canh việc ghi cài đặt đăng ký. Người đang giữ công tắc cũng là người giữ chữ của cùng trang.
   - (b) Thêm cả Quản trị: thêm một ô quyền mới, để nhân viên văn phòng giữ vai Quản trị cũng tự sửa được. Gói mã của mọi trang to thêm, có thể chạm trần.
2. **Bảng chữ đã loại (ADR-0130) có áp cho chữ quảng cáo không?** Bảng này viết cho tên nút và tên màn bên trong Nền tảng. Áp vào câu quảng cáo thì nó chặn nhầm, ví dụ «đảo Hòn Tằm», «người bán vé», và gợi ý chữ thay sai nghĩa.
   - (a) Khuyến nghị: không áp. Máy chỉ kiểm độ dài, ô trống, số điện thoại và email. Sổ hàng rào ghi rõ mười bốn ô này nằm ngoài luật từ ngữ, do người sửa tự chịu.
   - (b) Áp, kèm danh sách cụm được miễn có tên. Cách này chặn đủ, nhưng mỗi lần chặn nhầm lại phải nhờ AI thêm cụm miễn.
3. **Tên khối trên màn:** «Nội dung trang giới thiệu» (khuyến nghị, vì nói đúng thứ được sửa), «Chữ trang đăng ký», hoặc «Trang giới thiệu».

## 6. Điều AI tự quyết (chủ bác được)
- **Mười bốn ô, mỗi ô một cột có kiểu** (Hiến chương 5.2: không dùng khối JSON tự do). Gồm phần trước tiêu đề (bắt buộc), phần sau tiêu đề (được trống), mô tả đầu trang (bắt buộc), ba điểm nổi (được trống), «Mức chiết khấu tối đa», số của ô 1, 2, 4, và nhãn của cả bốn ô. Mức chiết khấu là số nguyên từ 1 đến 100. Máy tự ghép nó vào ba chỗ: «đến 12%» ở tiêu đề, «Đến 12%» ở ô số thứ ba, và câu mô tả thẻ chiết khấu. Như vậy con số không bao giờ lệch giữa ba chỗ. Muốn tự sửa cả câu quanh con số thì chủ bác điểm này.
- **Trần độ dài** đếm theo ký tự sau khi chuẩn hoá chữ (NFC). Trần ban đầu: số 9, nhãn 50, phần trước và sau tiêu đề cộng lại 70, mô tả 240, mỗi điểm 45. Người thi công đo lại bằng chữ rộng nhất và được nâng trần, nhưng không hạ thấp hơn chữ đang chạy (nhãn ô thứ ba hôm nay đã 45 ký tự). Trần ghi ở một hằng trong mã dùng chung, ràng buộc của cơ sở dữ liệu lấy theo hằng đó, có bài kiểm so hai bên. Không xuống dòng, không ký tự điều khiển. Máy tự chèn dấu cách giữa phần trước và phần tô màu.
- **Bảng riêng của module đăng ký, chép đúng khuôn chính sách đăng ký** (Hiến chương 5.3, 5.5, 5.12). Bảng chỉ thêm dòng, có ngày hiệu lực, trigger chặn sửa và xoá. Có khoá «có người vừa sửa» riêng và ghi nhật ký cùng một lô. Dòng gieo do migration ghi, không gắn người, như dòng gieo của chính sách đăng ký. Không nhét vào bảng chính sách đăng ký: khoá chống ghi đè dùng chung sẽ khiến lưu chữ và bật tắt công tắc chặn nhau.
- **Không thêm lời gọi máy chủ, nhưng không kéo sập trang.** Nội dung đi kèm lời gọi cài đặt đăng ký mà trang đã gọi lúc mở (`GET /api/dang-ky/cau-hinh`, công khai, không đọc cookie đăng ký, Hiến chương 5.29). Nội dung được đọc riêng: lỗi thì trả rỗng và ghi log, trang về bước nhập email thường.
- **Nhật ký không chép chữ tự do.** Nhật ký chỉ ghi tên các ô đã đổi và mã bản, vì chữ do người gõ có thể chứa số điện thoại (Hiến chương 5.12, 5.20). Máy chặn số điện thoại và email ngay lúc lưu. Nhờ đó việc này không làm nặng thêm món nợ «che dãy số trong chữ tự do» (PH-TDS-01, tờ khai Kernel 18 dòng 12). Món nợ này không có trong sổ lỗ an ninh `docs/quyen-hoan.json`.
- **Một nguồn.** Mười bốn ô rời khỏi tệp nội dung trong mã. Migration gieo bản đầu bằng đúng chữ đang chạy. Phần còn lại của trang vẫn ở trong mã. Tên khối và nhãn từng ô vào bảng tham chiếu ở trạng thái chờ chọn. Nút «Lưu» được ghi một dòng việc riêng.
- **Đối chiếu.** Oracle chọn cấu hình thay cho sửa mã: điều hay đổi là dữ liệu và đổi không cần phát hành. Nhưng Hiến chương 5.2 cấm trường tự do, nên mỗi ô có kiểu, có trần, do máy chủ kiểm. MWG đòi mỗi sự thật một nơi và làm vừa quy mô: mức chiết khấu là một ô duy nhất, và bản đầu chỉ gồm phần hay đổi. Theo tờ khai Kernel 18, việc này chạm dòng 4 (quyền), dòng 8 (ranh giới giao dịch), dòng 10 (chính sách có hiệu lực) và dòng 12 (nhật ký).
