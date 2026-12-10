# Đề xuất sửa Hiến chương 5.29 và bảng thi hành (đi kèm ADR-0257)

> AI soạn 2026-12-10, **chưa áp** vào `docs/ARCHITECTURE.md`. Áp trong lần lưu đầu của phiên thi công, sau khi chủ dự án duyệt ADR-0257 (Hiến pháp Điều 9; dòng Trạng thái ở đầu `docs/ARCHITECTURE.md` thêm một vế ghi ngày và lời duyệt). «Đang có» chép nguyên chữ bản chính máy `295180d12`; trước khi áp, so lại từng đoạn «Đang có» với tệp lúc đó.

## 1. Điều 5.29 — thêm một ngoại lệ có tên, không bỏ câu nào

**Đang có** (câu thứ hai và các câu sau giữ nguyên, chỉ trích đoạn chịu ảnh hưởng):

> Người chưa được một người có trách nhiệm của công ty tạo hoặc duyệt thì **không có phiên của Nền tảng**. […] Mọi điều họ khai là **đề xuất nằm trong phiếu** […]: không sinh hồ sơ, không sinh tài khoản, không lên Danh bạ, nhãn hay chứng từ, cho tới khi **lệnh duyệt** chạy […]. Trước lệnh duyệt, một người **xem được Danh bạ** phải kết luận «gắn vào hồ sơ có sẵn» hay «hồ sơ mới» (2.1). **Người xác minh và người duyệt là hai người khác nhau**; […]. Tài khoản sinh từ lệnh duyệt **tắt cho tới khi chính người đó tự đặt bí mật đăng nhập**; không ai trong công ty đặt hộ. […] Nguồn: ADR-0206, ADR-0207, ADR-0208.

**Đề xuất** — thêm một đoạn ngay trước câu «Cửa công khai nào thêm sau cũng theo điều này.», và thêm «, ADR-0257» vào câu Nguồn:

> **Ngoại lệ có tên: mở ngay, hậu kiểm sau** (ADR-0257). Khi công tắc «Mở tài khoản ngay» của chính sách đăng ký đang bật (chỉ Toàn quyền đổi), một phiếu cá nhân gửi lần đầu, không có phần tổ chức, có số điện thoại và email **không trùng** số hay email đăng nhập của tài khoản nào và không trùng liên hệ của hồ sơ nào (kể cả hồ sơ đã gộp, đã xoá), thì một **tác nhân tự động có định danh riêng** (5.11) chạy **đúng lệnh duyệt** ngay trong lời gọi gửi phiếu, với kết luận Danh bạ «hồ sơ mới»; máy không bao giờ gắn vào hồ sơ có sẵn. Bí mật đăng nhập là mã PIN **chính người đăng ký đặt trên phiếu**, nên tài khoản bật ngay. Tài khoản đó **chưa được trả sau kiểu nào** (kể cả «Trả lúc check-in») cho tới khi **một** người giữ quyền xác minh phiếu đăng ký hậu kiểm «Đạt»; cổng này nằm ở máy chủ lẫn cơ sở dữ liệu. Câu «người xác minh và người duyệt là hai người khác nhau» không áp cho ca này. Phiếu không đủ điều kiện đi đúng đường của điều này như trên, và trả cùng một câu, cùng mã trạng thái như mọi phiếu thường.

Lý do giữ cách «thêm ngoại lệ» thay cho viết lại cả điều: mọi phiếu không đủ điều kiện (trùng, có phần tổ chức, công tắc tắt) vẫn đi đường cũ, và các rào máy đang canh 5.29 vẫn đúng cho đường đó.

## 2. Bảng thi hành, dòng 5.29 — thêm vào hai cột, không xoá chữ nào

- **Cột «Cưỡng chế bằng»**, thêm cuối: «Ngoại lệ mở ngay (ADR-0257): vế tác nhân của trigger câu chốt `dk_decision_guard` (công tắc bật, không phần tổ chức, kết luận «hồ sơ mới», lần gửi đầu), và chỗ nới có tên duy nhất ở vế «cùng người» (chỉ khi người xác minh và người quyết cùng là tác nhân); trigger bảng kết luận hậu kiểm; bài «mọi ca không mở trả cùng thân» (so `deepEqual`); cổng trả sau đọc dấu «chờ hậu kiểm» ở hàm quyết trả sau, cổng «Trả lúc check-in», route đổi bên đặt, và trigger ở câu xác nhận đơn; bất biến kiểm dữ liệu (số giữ chỗ `R-DK-9`); tên bài và ngày thấy chặn ghi ở `docs/SO-HANG-RAO.md` lúc thi công.»
- **Cột «Chưa cưỡng chế / dựa vào kỷ luật»**, thêm cuối: «Ngoại lệ mở ngay: điều kiện "không trùng liên hệ hồ sơ" là kiểm ở máy chủ, không nằm trong câu chốt (trigger của `dang-ky` không đọc bảng của `parties`); số điện thoại chưa được xác nhận bằng tin nhắn nên người hậu kiểm phải gọi số (kỷ luật); một người giữ quyền xác minh tự đăng ký đối tác giả rồi tự «Đạt» không bị máy bắt (lớp bù: nhật ký).»
- **Cột ADR**, thêm «ADR-0257».

## 3. Bảng thi hành, dòng 5.11 — thêm vào cột «Cưỡng chế bằng»

Thêm cuối: «Ngoại lệ có tên của ADR-0186 Đ1 (ADR-0257): tác nhân `TU_MO_TAI_KHOAN` là tác nhân duy nhất chạy trong một lời gọi công khai (route gửi phiếu đăng ký); bài tác nhân siết xuống mức hàm: một tệp dựng, một chỗ gọi.» Con số «ba tác nhân», «ba việc định giờ» trong ô này đã cũ (hôm nay có năm tác nhân); sửa cho khớp mã trong cùng lần áp, không đổi nghĩa.
