# Trang ghép — ADR-0257 (ba quyết định A, B, C trong một lượt duyệt)

> Bắt buộc theo `CLAUDE.md` §9 (lượt duyệt có từ hai quyết định) và mẫu ở `docs/adr/README.md`: (1) bảng nào nay chứa loại thực thể nào; (2) dòng bản đồ quyền nào chạm bảng đó, áp cho ai; (3) cổng nào canh cửa nào, kể cả chỗ giao diện ẩn hay hiện. AI soạn 2026-12-10. Tên bảng, cột, hàm mới là **tên giữ chỗ**, chốt lúc thi công.

## 1. Bảng và loại thực thể

| Bảng (module chủ) | Hôm nay chứa | Sau ADR-0257 |
|---|---|---|
| `staff` (`staff`) | tài khoản do văn phòng tạo, hoặc do lệnh duyệt phiếu tạo ở trạng thái tắt | thêm: tài khoản do **tác nhân** mở, **bật ngay**, PIN do người đăng ký đặt; cột mới **email đăng nhập** (duy nhất khi có giá trị), chỉ tài khoản loại này có (quyết định C) |
| `dk_decision` (`dang-ky`) | quyết định duyệt, kích hoạt của người | thêm: quyết định duyệt và kích hoạt do tác nhân ghi (người xác minh và người quyết cùng là tác nhân — chỗ nới có tên ở vế «cùng người» của trigger) |
| bảng kết luận hậu kiểm (`dang-ky`, mới, tên giữ chỗ `dk_post_review`) | — | kết luận của người: «Đạt», «Cần bổ sung» (nhiều lần), «Ngưng tài khoản»; chỉ cho phiếu có quyết định duyệt của tác nhân; chỉ thêm dòng |
| `dk_policy` (`dang-ky`) | công tắc «Nhận đăng ký mới», các con số chống lạm dụng, ô bắt buộc (ADR-0255) | thêm: công tắc «Mở tài khoản ngay» (gieo tắt) |
| bảng dấu «chờ hậu kiểm» (`parties`, mới) | — | một dòng cho mỗi hồ sơ do tác nhân sinh, gỡ khi «Đạt»; chỉ thêm dòng |
| `pty_party` và các bảng hồ sơ (`parties`) | hồ sơ do người tạo hoặc do lệnh duyệt của người | thêm: hồ sơ cá nhân do lệnh duyệt của tác nhân sinh (luôn «hồ sơ mới», mang «Chưa xác minh» theo ADR-0210 vì không có dòng xác minh) |
| `orders` (`orders`) | đơn | không thêm loại; trigger câu xác nhận thêm một vế chặn trả sau và «Trả lúc check-in» khi bên đặt chờ hậu kiểm |
| `audit_log` (`audit`) | dòng của người hoặc của năm tác nhân | thêm: `staff_created` mang `agent_code = TU_MO_TAI_KHOAN`; dòng kết luận hậu kiểm của người |

## 2. Dòng bản đồ quyền

| Ô | Ai giữ | Chạm gì |
|---|---|---|
| `registration.auto_open` (mới) | tác nhân `TU_MO_TAI_KHOAN`; với người chỉ Toàn quyền có trên bảng (ADR-0014 điều 2), không route nào cho người gọi | lô mở tài khoản của tác nhân |
| `registration.verify` + `party.view` | Quản lý bán hàng, Toàn quyền (ADR-0219, không đổi người giữ) | thêm việc: ba kết luận hậu kiểm; «Ngưng tài khoản» chỉ cho tài khoản **còn chờ hậu kiểm** (ngoài phạm vi đó vẫn là việc của `account.edit`) |
| `registration.queue.view` | Quản trị, Nhân sự, Quản lý bán hàng, Toàn quyền (không đổi) | thấy thêm danh sách «Chờ hậu kiểm»; chỉ người giữ `registration.verify` thấy nút |
| `registration.policy.write` | Toàn quyền (không đổi) | thêm công tắc «Mở tài khoản ngay» |
| Ô của đơn và trả sau (`order.*`, `credit.*`) | không đổi | thêm điều kiện theo **bên đặt**, không theo người bấm: bên đặt chờ hậu kiểm thì không trả sau, không «Trả lúc check-in», kể cả khi văn phòng lập đơn thay |

Không ô quyền nào của người được thêm. Tác nhân không giữ ô tiền hay `admin.manage` (ADR-0186 Đ2, bài kiểm sẵn có).

## 3. Cổng nào canh cửa nào

| Cửa | Cổng máy chủ | Cơ sở dữ liệu | Giao diện |
|---|---|---|---|
| Gửi phiếu (`POST /api/dang-ky/phieu/gui`, công khai) | cookie đăng ký; Turnstile ở bước xin mã; bảo trì; điều kiện mở; PIN hợp lệ và trong 30 phút từ lúc nhập mã | câu chốt `dk_decision_guard` thêm vế tác nhân | ô PIN và câu «Bạn sẽ đăng nhập bằng…» chỉ hiện khi công tắc bật và phiếu không có phần tổ chức (cấu hình công khai trả trạng thái công tắc, không trả gì khác) |
| Đăng nhập (`POST /api/auth/login`, công khai) | nhận số **hoặc** email; cùng thân 401 cho mọi ca sai; bộ đếm chống dò thêm khoá theo email; bảo trì tra theo email | chỉ mục duy nhất email đăng nhập | ô «Số điện thoại hoặc email» |
| Cấp phiên | không thêm cửa: bài «bốn cửa cấp phiên» giữ bốn | — | sau khi gửi phiếu vẫn qua màn Đăng nhập |
| Trả sau (lưu, xác nhận, sửa tăng) | hàm quyết trả sau nhận dữ kiện «chờ hậu kiểm» **bắt buộc**, từ chối trước mọi nhánh | trigger câu xác nhận đơn | lựa chọn trả sau ẩn với bên đặt chờ hậu kiểm, kèm câu báo |
| «Trả lúc check-in» (lập, lưu nháp, mọi cửa xác nhận) | cùng dữ kiện, theo bên đặt | cùng trigger trên | lựa chọn ẩn |
| Đổi bên đặt (`PUT /api/orders/:id/booker`) | đơn trả sau hoặc «Trả lúc check-in» đổi sang bên đặt chờ hậu kiểm ⇒ 409 | cùng trigger, gắn cả cột bên đặt (trigger «Trả lúc check-in» hôm nay chỉ gắn cột trạng thái) | — |
| Gộp hồ sơ (ADR-0068) | một trong hai hồ sơ chờ hậu kiểm ⇒ 409, hậu kiểm trước | — | — |
| Hậu kiểm (route mới, cổng `office`) | `registration.verify` + `party.view`; «Đạt» đòi đánh dấu «Đã gọi số điện thoại» | trigger của bảng kết luận: chỉ phiếu có quyết định duyệt của tác nhân, chưa có «Đạt» hay «Ngưng tài khoản» | danh sách «Chờ hậu kiểm»; nút chỉ hiện cho người giữ ô |

## 4. Chỗ ghép dễ hở (đã xét)

- Bên đặt là hồ sơ, không phải tài khoản: dấu nằm ở **hồ sơ**, nên đơn văn phòng lập thay cũng bị chặn.
- `billing`, `orders` đọc dấu qua view công bố của `parties` (cạnh `billing → parties`, `orders → parties` đã có): **không thêm cạnh module**.
- Dấu «chờ hậu kiểm» khác dấu xác minh của ADR-0210; ADR-0210 Đ5 («không luật nào đọc dấu xác minh») giữ nguyên.
- Hồ sơ đối tác bổ sung ở «Hồ sơ của tôi» do Quản trị, Nhân sự, Toàn quyền kiểm (ADR-0125, không đổi). Danh sách «Chờ hậu kiểm» hiện «có phiếu tự khai đang chờ» để người hậu kiểm biết; người hậu kiểm đọc hồ sơ hiện hành rồi quyết.
- Phiên «Thiết kế lại trang đăng ký» (đặc tả `2026-12-10-tu-sua-chu-trang-gioi-thieu.md`, nhánh `claude/tour-dao-signup-redesign-bccac2`) cũng thêm bảng chỉ-thêm vào module `dang-ky` và sửa `web/dang-ky.ts` (phần giới thiệu). Hai việc không chung bảng; cấp số migration theo thứ tự nhập bản chính.
