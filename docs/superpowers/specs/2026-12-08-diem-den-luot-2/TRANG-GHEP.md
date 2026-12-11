# Trang ghép — ADR-0254 (cài đặt theo điểm đến)

> Trạng thái: **chờ duyệt**, cùng ADR-0254. Bắt buộc theo `CLAUDE.md` §9 vì lượt duyệt có 3 quyết định chạm dữ liệu, tiền (Đ1, Đ2, Đ3), và hai bảng chính sách dùng chung nhận thêm một chiều dữ liệu (điểm đến). Không gộp thêm việc nào vào lượt này. Tên bảng, view của bản 1 phần ba là tên giữ chỗ cho tới khi ADR bản 1 chốt.

## (1) Những bảng này chứa loại thực thể nào

| Bảng | Hôm nay chứa | Sau ADR-0254 chứa | Đổi gì | Điều phải canh |
|---|---|---|---|---|
| `ord_pickup_slot_policy` (`orders`, 0115, chỉ thêm) | một loại dòng: bộ khung giờ đón chung cho cả Nền tảng | **ba** loại dòng: chung (mã rỗng); riêng của một điểm đến; «dùng giá trị chung» của một điểm đến (`use_common = 1`, hai ô bắt buộc chép từ dòng chung) | migration 0216: thêm `destination_code`, `use_common`; trigger mã phải có trong `v_loc_destination`; dòng chung không mang cờ | máy mới không đọc ô của dòng «dùng chung»; bản cũ (khi hoàn tác) đọc dòng mới nhất cả bảng |
| `prc_transfer_fee_start` (`pricing`, 0165, chỉ thêm) | một loại dòng: ngày bắt đầu thu phí chung | **ba** loại dòng như trên; ô ngày của dòng «dùng chung» chép ngày chung | migration 0217: thêm hai cột; trigger dòng chung không mang cờ; **không** trigger kiểm mã (pricing không đọc `locations`) | kiểm mã chỉ ở máy chủ, qua hàm do gốc lắp ráp tiêm (khuôn `vungDon`) |
| `loc_destination` / `v_loc_destination` (`locations`, bản 1) | (bản 1 dựng) điểm đến kèm dòng thương hiệu, khẩu hiệu | không đổi bảng; view cần có hai cột chữ | ADR-0253 (đề xuất) đã ghi view mang `brand_line`, `tagline`; bản 2 không phải dựng lại view | `orders` đọc view qua cạnh đã có |
| `audit_log` | `pickup_slot_policy_changed`, `prc_transfer_fee_start_set` | cùng hai mã, chi tiết thêm tên điểm đến | không mã mới | không ghi chữ người gõ |

## (2) Dòng bản đồ quyền chạm các bảng / cửa trên

**Không ô nào trong `MATRIX` bị đổi.**

| Ô | Giá trị hôm nay | Cửa | Ghép |
|---|---|---|---|
| `settings.ops` | chỉ Quản trị hệ thống | ghi khung giờ đón (chung và riêng) | cùng một ô cho mọi phạm vi; không có quyền theo điểm đến |
| `order.create`, `order.confirm.review` | như hôm nay | đọc khung giờ đón | đọc theo điểm đến của đơn; không thêm điều kiện |
| `admin.manage` | Quản trị, Quản trị hệ thống | đặt ngày thu phí (chung và riêng); màn bảng phí; «Thử tra» | cùng một ô cho mọi phạm vi |
| `order.create` | như hôm nay | `GET /api/orders/phi-don-ap` | chỉ thêm tham số điểm đến |

## (3) Cổng nào canh cửa nào

- `POST /api/cai-dat/khung-gio-don` (cổng `admin`, thân hỏi `settings.ops`): kiểm mã điểm đến bằng view; mã lạ 400. Trigger ở bảng là lưới thứ hai.
- `POST /api/pricing/phi-don/bat-dau-ap` (cổng `admin`, thân hỏi `admin.manage`): kiểm mã bằng hàm tiêm; **không có lưới cơ sở dữ liệu** cho mã (dựa vào máy chủ, ghi ở ADR Đ2 mục 3). Khoá đọc-rồi-ghi theo phạm vi.
- `POST /api/orders/:id/quyet-dinh` (cổng đổi giờ đón): khung theo điểm đến của đơn, đọc từ đơn ở máy chủ, không tin trình duyệt.
- Mọi chỗ gọi `tinhPhiNhap` (lập, lưu, gửi, xác nhận, đổi bên đặt, tính thử): điểm đến lấy từ đơn hoặc thân đã kiểm, không lấy tham số trình duyệt riêng.
- **Chỗ giao diện ẩn/hiện:** khối đặt khung giờ đón là phần màn MỚI ở màn «Điểm đến» (hôm nay chưa có màn nào gọi lệnh ghi khung giờ đón); ô chọn điểm đến ở khối đó và ở màn «Phí đưa đón» chỉ hiện khi có từ hai điểm đến; nút «Đặt riêng…», «Quay về giá trị chung» chỉ hiện khi người xem giữ ô quyền của màn đó (như nút lưu hôm nay). Form đặt đơn hiện, ẩn khối phí đưa đón theo `phi-don-ap` của điểm đến của đơn — **chỉ hiển thị**, máy chủ vẫn quyết lúc lưu và xác nhận. Ảnh gửi khách mẫu đối tác đọc chữ từ `ReceiptDto` do máy chủ dựng; ảnh khách lẻ, nội bộ không đổi.

## (4) Ghép ba quyết định với nhau

- Đ1 và Đ2 dùng cùng một luật tra và cùng một cách quay về chung, mỗi module một hàm; không hàm dùng chung xuyên module.
- Đ2 không đổi cách tính tiền (ADR-0218), chỉ đổi «từ ngày nào thu»; phí của đơn đã xác nhận không tính lại.
- Đ3 không chạm tiền, nhưng ảnh là giấy gửi khách thật: điểm đến chưa điền chữ thì máy chủ điền chữ của điểm đến mặc định.
- Hoàn tác chung cho Đ1 và Đ2, đúng thứ tự: TRÊN BẢN MỚI lưu lại giá trị chung ở hai chỗ, kiểm, rồi mới phát hành lại bản trước (ADR mục «Hoàn tác»).
