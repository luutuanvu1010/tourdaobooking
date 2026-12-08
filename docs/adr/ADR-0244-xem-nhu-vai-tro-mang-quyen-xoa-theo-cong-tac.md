# ADR-0244 — «Xem như vai trò» mang «Quyền xoá» theo công tắc của vai đó

- **Trạng thái:** **accepted** 2026-12-08 — chủ dự án, nguyên văn: *«Duyệt, nhưng điều chỉnh lại thông báo lúc xóa…»* (gõ ở khung trò chuyện, trả lời câu hỏi «Duyệt ADR-0244 để nhập bản 3.80?»; vế sau là việc riêng về câu hộp Xoá, làm cùng bản 3.80). Lịch sử: **proposed** 2026-12-08 — AI soạn, không tự duyệt (Hiến pháp N3). Chủ dự án đã trả lời câu hỏi dẫn tới quyết định này, nguyên văn: *«Duyệt cả ba»* (trả lời ba câu của đặc tả `docs/superpowers/specs/2026-12-08-nut-xoa-va-chi-dan-khi-vuong.md`, câu 1: «Chế độ «Xem như vai trò» có mang «Quyền xoá» theo công tắc của vai đó không? Khuyến nghị: có»). Theo tiền lệ ADR-0238 (trả lời câu hỏi khác với duyệt ADR), ADR này cần câu duyệt riêng ở cuối tệp trước khi nhập vào bản chính.
- **Loại:** việc lớn (quyền hiệu lực của phiên). **Cửa:** hai chiều (không migration, không dữ liệu nào đổi).
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt:** 1.
- **Xây trên lỗ đang hở:** không.
- **Sửa ADR cũ:**
  - [ADR-0180](ADR-0180-toan-quyen-xem-nhu-vai-khac.md) Đ1 mục 2, vế «bộ quyền hiệu lực của phiên = **đúng bộ quyền của mã quyền được chọn**» → thêm: «, cộng «Quyền xoá» (`DATA_TRASH`) khi vai được chọn là Quản trị, Kế toán hoặc Quản lý bán hàng **và** công tắc «Quyền xoá theo vai trò» của vai đó đang bật (ADR-0240 Đ1)». Phần còn lại của Đ1 giữ nguyên (không còn `SUPER_ADMIN`, tính ở một chỗ, tự hết sau 60 phút).
  - [ADR-0240](ADR-0240-quyen-xoa-theo-vai-tro-va-ten-du-lieu-da-xoa.md) mục «Hệ quả chủ cần biết», dòng «Xem như vai trò khác» không hiện nút «Xoá» dù công tắc bật; chỉ là hiển thị thiếu, không hở quyền» → bỏ; thay bằng ADR này.

## Bối cảnh (đọc mã và bản chạy thật ngày 8/12/2026)

Chủ dự án ba lần (4/12 hai lần, 8/12) báo «vai Quản trị không thấy nút Xoá đơn». Cả ba lần đều đang ở chế độ «Xem như vai trò Quản trị». Công tắc «Quyền xoá» của Quản trị đang bật và mọi tài khoản Quản trị thật đã có quyền (xem trước công tắc trên bản chạy thật: «không đổi», 0 người có thêm). Hàm `quyenHieuLuc` (`src/shared/xem-nhu-vai.ts`) trả đúng `[mã vai]`, vì «Quyền xoá» không phải vai mà là mã cấp kèm (ADR-0238 Đ2), nên chế độ xem như cho kết quả khác nhân viên thật.

## Quyết định

**Đ1.** Khi đóng vai Quản trị (`ADMIN`), Kế toán (`ACCOUNTING`) hoặc Quản lý bán hàng (`SALES_MANAGER`, kèm `SALES` như cũ), bộ quyền hiệu lực thêm `DATA_TRASH` nếu công tắc của vai đó đang bật. Không xét «Cộng thêm» / «Bớt đi» riêng của tài khoản Quản trị hệ thống: đó là quyền của người cụ thể, không phải của vai.

**Đ2.** Vẫn tính ở **một chỗ** (`quyenHieuLuc`, nhận thêm một cờ «công tắc của vai đang bật»); mọi nơi dựng quyền hiệu lực (nạp phiên mỗi request; hai đường trả `/me` khi bật, thoát chế độ xem như) dùng cùng hàm. Công tắc chỉ đọc khi phiên đang đóng vai — phiên thường không thêm lượt đọc. Đọc lỗi ⇒ không thêm `DATA_TRASH` (từ chối kín).

**Đ3.** Ô `data.restore` và `data.trash.bulk` không đổi: đang đóng vai Quản trị thì vẫn không khôi phục, không xoá nhiều, và đơn có tiền vẫn bị chặn như với Quản trị thật (`luatDonCoTienApCho`).

## Đối chiếu

- **Oracle** (giả lập trách nhiệm): xem như một trách nhiệm phải mang đủ các quyền gắn với trách nhiệm đó, kể cả quyền do quản trị viên cấu hình cho trách nhiệm; quyền gán riêng từng người thì không. Đ1 làm đúng như vậy.
- **MWG** (kiểm bằng mắt người dùng thật): chế độ xem như là công cụ kiểm «nhân viên thấy gì»; nó cho kết quả sai thì người quản lý quyết sai.
- **Chọn:** thêm đúng một mã theo đúng công tắc đã có; máy chủ vẫn hỏi `can()`; không quyền nào rộng hơn quyền thật của Quản trị hệ thống đang đóng vai.

## Hệ quả chủ cần biết

- Đang «Xem như vai trò Quản trị», Quản trị hệ thống bấm «Xoá» thì **xoá thật** (vào «Dữ liệu đã xoá», khôi phục được), như mọi thao tác ghi khác ở chế độ xem như hôm nay.
- Tắt công tắc của một vai thì lần tải trang sau, chế độ xem như vai đó mất nút Xoá ngay.
- **Bản dùng thử** (ADR-0223 Đ3.1): tài khoản dùng thử chọn vai bằng CÙNG cột phiên, nên chọn Quản trị, Kế toán hoặc Quản lý bán hàng khi công tắc vai đó bật cũng mang «Quyền xoá». Chỉ có trên bản dùng thử (dữ liệu thử, không phải bản chạy thật); tài khoản dùng thử không phải Quản trị hệ thống, nên câu «không rộng hơn quyền thật của Quản trị hệ thống» ở Đối chiếu chỉ nói về chế độ xem như của bản chạy thật. Người kiểm độc lập 3.80, Nhỏ 3.

## Câu duyệt mẫu

«Duyệt ADR-0244.»
