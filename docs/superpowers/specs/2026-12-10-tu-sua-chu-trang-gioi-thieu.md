# Tự sửa chữ và con số trang giới thiệu đối tác (đặc tả ngắn, 2026-12-10)

> Mẫu `MAU-DAC-TA-NGAN.md`. Tiếp nối `2026-12-09-trang-gioi-thieu-doi-tac.md`; mục 3 của đặc tả đó ghi việc này là «không làm lần này». Lời chủ ngày 10/12, nguyên văn: «ok giữ nguyên, làm hướng 2 cho tôi». «Giữ nguyên» nghĩa là không tách trang giới thiệu ra Worker riêng. «Hướng 2» là phương án AI vừa nêu: con số và câu chữ hay đổi (150 tỷ, 300 đối tác, 10%) thành dữ liệu người có quyền tự sửa trong Nền tảng, không phải chờ phát hành.

## 1. Việc gì, cho ai, vì sao
Hôm nay, muốn đổi một con số trên trang `/dang-ky` (ví dụ chiết khấu từ 10% lên 12%) thì phải nhờ AI sửa mã rồi chờ một lần phát hành. Việc này cho người có quyền sửa ngay trong Nền tảng phần chữ hay đổi nhất của trang giới thiệu: tiêu đề, đoạn mô tả và ba điểm nổi ở đầu trang, bốn ô con số, và mô tả thẻ «Chiết khấu cao nhất thị trường». Lưu xong, người xem tải lại trang là thấy chữ mới.

## 2. Xong khi
- Quản trị hệ thống mở trang «Phiếu đăng ký đối tác» và thấy khối mới (tên chờ câu 2), điền sẵn đúng chữ đang chạy. Người đó sửa «10%» thành «12%» ở cả ba chỗ: ô số thứ ba, phần tô màu của tiêu đề, mô tả thẻ chiết khấu. Bấm «Lưu» thì máy báo đã lưu. Người lạ tải lại `/dang-ky` thấy 12% ở cả ba chỗ, không cần phát hành.
- Gõ ô số dài quá trần (ví dụ «Hơn 1.000 đối tác») thì máy báo lỗi ngay ở ô đó và không lưu. Bỏ trống ô bắt buộc cũng báo lỗi. Để trống điểm nổi thứ ba thì trang chỉ còn hai điểm. Gõ một từ đã loại trong bảng từ (ví dụ «người bán», nay gọi «Nhà cung cấp») thì máy báo lỗi kèm từ thay.
- Hai người cùng mở khối, người thứ hai bấm «Lưu» sau: máy báo «có người vừa sửa, tải lại», không ghi đè lặng lẽ.
- Nhật ký ghi ai sửa, lúc nào, ô nào, chữ trước và sau. Mỗi lần lưu thêm một bản mới, bản cũ vẫn giữ nguyên trong cơ sở dữ liệu.
- Vai không được sửa (theo câu 1) không thấy khối. Gọi thẳng đường lưu thì bị từ chối.
- Ngay sau lần triển khai mang việc này, trang `/dang-ky` nhìn y hệt hôm nay, vì bản đầu tiên chép đúng chữ cũ. Công tắc «Nhận đăng ký mới» tắt thì trang vẫn về như trước khi có phần giới thiệu, đúng như hôm nay.
- Chữ dài nhất được phép ở mỗi ô không làm vỡ khung ở khổ 360, 390, 850 và 1280: kịch bản Chrome chạy với đúng chữ dài nhất đó.
- `npm test`, typecheck và e2e đều xanh, có người kiểm độc lập soát.

## 3. Không làm lần này
Ảnh và biểu tượng. Các mục còn lại của trang (quyền lợi khác, Nền tảng, Dành cho ai, ba bước, hỏi đáp, lời mời cuối, chân trang) vẫn nằm trong mã. Xem trước khi lưu. Nút khôi phục bản cũ (bản cũ vẫn còn trong cơ sở dữ liệu). Hẹn giờ cho chữ có hiệu lực. Bản tiếng Anh. Hotline và tên công ty, vì hai thứ này đã sửa được ở Danh bạ. Cho Google tìm thấy trang.

## 4. Loại việc
- [x] Việc lớn, vì có bảng mới (dữ liệu, migration) và phải quyết ai được sửa (quyền). Bắt buộc có người kiểm độc lập.
- Cần ADR: có. Đó là một ADR ngắn ghi bảng mới và quyền sửa, AI soạn sau khi chủ trả lời hai câu dưới (tiền lệ: ADR-0202, ADR-0255). Chủ duyệt ADR rồi mới thi công.

## 5. Câu hỏi cho chủ
1. **Ai được sửa?**
   - (a) Khuyến nghị: chỉ Quản trị hệ thống, dùng lại đúng quyền đang mở công tắc «Nhận đăng ký mới» trên cùng màn. Làm vậy không phải thêm quyền mới. Ngoài ra câu quảng cáo chạm Luật Quảng cáo, nên để người đứng tên công ty giữ.
   - (b) Thêm cả Quản trị: phải thêm một ô quyền mới, để nhân viên văn phòng giữ vai Quản trị cũng tự sửa được.
2. **Tên khối trên màn:** «Nội dung trang giới thiệu» (khuyến nghị, vì nói đúng thứ được sửa), «Chữ trang đăng ký», hoặc «Trang giới thiệu».

## 6. Điều AI tự quyết (chủ bác được)
- **Mười sáu ô, mỗi ô một cột có kiểu và có trần độ dài** (Hiến chương 5.2: không dùng khối JSON tự do). Gồm tiêu đề ba phần (trước, phần tô màu, sau), mô tả đầu trang, ba điểm nổi, bốn cặp số và nhãn, mô tả thẻ chiết khấu. Ba điểm nổi được để trống, các ô khác bắt buộc. Trần ban đầu: số 9 ký tự, nhãn 45, tiêu đề cả ba phần cộng lại 70, mô tả 240, mỗi điểm 45, mô tả thẻ 200. Người thi công đo lại trên trình duyệt rồi chốt trần, và ghi trần ở cả máy chủ lẫn ràng buộc của cơ sở dữ liệu.
- **Bảng riêng của module đăng ký, chép đúng khuôn công tắc «Nhận đăng ký mới»** (Hiến chương 5.3, 5.5, 5.12). Bảng chỉ thêm dòng, mỗi dòng có ngày hiệu lực, trigger chặn sửa và xoá. Có khoá «có người vừa sửa» theo bản mới nhất, và ghi nhật ký cùng một lô. Không nhét vào bảng chính sách đăng ký đang có, vì hai thứ đổi theo nhịp khác nhau, và nhét chung thì phải có trang ghép (CLAUDE.md §9).
- **Không thêm lời gọi máy chủ.** Nội dung đi kèm lời gọi cài đặt đăng ký mà trang đã gọi lúc mở (`GET /api/dang-ky/cau-hinh`). Đường này công khai và không đọc cookie đăng ký (Hiến chương 5.29).
- **Một nguồn.** Mười sáu ô rời khỏi tệp nội dung trong mã. Migration gieo bản đầu bằng đúng chữ đang chạy. Phần còn lại của trang vẫn ở trong mã.
- **Giữ luật từ ngữ.** Lúc lưu, máy chủ chạy cùng bảng từ đã loại (`TU_DA_LOAI`, ADR-0130), vì khi chữ nằm trong cơ sở dữ liệu thì máy quét mã không còn thấy nó. Tên khối và nhãn từng ô vào bảng tham chiếu ở trạng thái chờ chọn. Nút dùng «Lưu» đang có.
- **Trách nhiệm nội dung.** Chữ do người có quyền nhập là nội dung của công ty; AI không soát câu quảng cáo người đó nhập.
- **Đối chiếu.** Oracle chọn cấu hình thay cho sửa mã: điều hay đổi là dữ liệu và đổi không cần phát hành. Nhưng Hiến chương 5.2 cấm trường tự do, nên mỗi ô có kiểu, có trần, do máy chủ kiểm. MWG đòi mỗi sự thật một nơi và làm vừa quy mô: mỗi chữ chỉ ở một nơi, và bản đầu là bản nhỏ nhất (chỉ phần hay đổi; ảnh và khung trang giữ trong mã). Theo tờ khai Kernel 18, việc này chạm dòng 4 (quyền), dòng 10 (chính sách có hiệu lực) và dòng 12 (nhật ký).
