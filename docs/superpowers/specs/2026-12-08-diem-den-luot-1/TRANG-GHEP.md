# Trang ghép — lượt duyệt ADR-0253 (trục «Điểm đến», phần ba bản 1)

- **Ngày:** 2026-12-09. Bắt buộc vì lượt duyệt có hai quyết định chạm dữ liệu (Đ1, Đ2) và bốn bảng dùng chung nhận thêm một loại dữ liệu mới (`CLAUDE.md` §9; nội dung theo `docs/adr/README.md`). Đọc mã ở bản chính `aaafad79`.

## 1. Mỗi bảng nay chứa thêm gì

| Bảng | Module chủ | Thêm gì | Ai ghi | Khoá ở cơ sở dữ liệu |
|---|---|---|---|---|
| `loc_destination` (mới) | `locations` | Điểm đến: mã `DD_…`, tên, thứ tự, đang bật, mặc định, hai dòng chữ (bản 2 mới đọc) | Chỉ Quản trị hệ thống (`settings.ops`) | đúng một mặc định; mặc định không tắt, cờ không chuyển; không xoá; tên đang bật không trùng |
| `ctl_group` | `catalog` | `destination_code` (bắt buộc), `is_vehicle_rental` (0/1) | Quản trị, Quản trị hệ thống (`admin.manage`, như hôm nay) | mã phải có trong `v_loc_destination`; tên đang bật không trùng TRONG một điểm đến |
| `loc_location` | `locations` | `destination_code` (bắt buộc) | `admin.manage` như hôm nay | mã phải có trong `v_loc_destination` |
| `orders` | `orders` | `destination_code` (bắt buộc, bản chụp lúc lập) | người lập, sửa đơn như hôm nay | mã phải có; khoá sau nháp; nằm trong hai trigger khoá đơn đã giao, đơn ở Thùng rác |
| `vc_trip` | `van-chuyen` | `destination_code` (bắt buộc, đặt lúc tạo) | người tạo chuyến như hôm nay | không sửa được (dựng lại `vc_trip_identity`); mã kiểm ở máy chủ (trigger vận chuyển không đọc view ngoài) |
| `loc_zone` | `locations` | không đổi | — | — |

Không bảng nào chứa thêm loại thực thể mới (không người, không tổ chức, không tiền). Điểm đến không phải hồ sơ tổ chức, không phải đơn vị kinh doanh (ADR-0253 Đ3).

## 2. Bản đồ quyền chạm các bảng này

| Ô quyền | Hôm nay canh | Nay canh thêm | Ai giữ |
|---|---|---|---|
| `settings.ops` | mọi cài đặt chỉ Quản trị hệ thống làm: chế độ bảo trì, thời hạn nhận, giờ làm việc, các cột chính sách điều phối, ngưỡng giấy tờ xe, cài đặt vé điện tử, trợ lý, giao diện và hiển thị trường, các công tắc lập đơn và tự kiểm vé, người phụ trách, hạn mức từ chối, «xem như vai trò» (danh sách đủ: tìm `"settings.ops"` trong `src/`) | thêm, sửa, bật, tắt điểm đến | chỉ Quản trị hệ thống |
| `admin.manage` | sửa nhóm dịch vụ, sửa địa điểm | chọn điểm đến của nhóm, của địa điểm; bật dấu «nhóm thuê xe» | Quản trị, Quản trị hệ thống |
| quyền lập, sửa đơn đang có | thân lệnh đơn | trường `diemDen` của thân | không đổi |
| quyền tạo, xếp chuyến đang có | lệnh điều phối | trường `diemDen` lúc tạo chuyến; luật khớp khi xếp | không đổi |

Không thêm ô quyền. Không có phạm vi quyền theo điểm đến (lời chủ 2-a, ADR-0010): ai xem được đơn thì xem được mọi điểm đến.

## 3. Cổng nào canh cửa nào

| Cửa | Cổng | Ô | Ghi chú |
|---|---|---|---|
| `GET /api/diem-den` | nhân viên (`staff`) | — | mọi điểm đến, chỉ mã, tên, đang bật, mặc định |
| `GET /api/diem-den/quan`, `POST /api/diem-den`, `PUT /api/diem-den/:ma` | `admin` | `settings.ops` | nhật ký trước → sau, khoá lạc quan |
| `POST/PATCH /api/catalog/groups*`, `POST/PUT /api/locations*` | `admin` | `admin.manage` (không đổi) | nhận thêm điểm đến, dấu thuê xe |
| `GET /api/catalog/for-order` | như hôm nay | như hôm nay | nhận tham số `diemDen` (vắng ⇒ mặc định; `tat-ca`) |
| lập, sửa, tính thử đơn | như hôm nay | như hôm nay | luật «một đơn một điểm đến»; điểm đến tắt ⇒ không lập mới |
| xếp, thêm khi đang chạy, đổi chuyến | như hôm nay | như hôm nay | luật «chuyến một điểm đến» ở cả ba lệnh |
| route sổ đại lý ghi nhà cung cấp mua lại | như hôm nay | như hôm nay | X3 đọc dấu «nhóm thuê xe» thay mã `TXE` |

## 4. Chỗ giao diện ẩn, hiện theo luật mới

MỘT hàm thuần dùng chung quyết (không theo quyền, theo số điểm đến):

- **Hiện khi CÓ từ hai điểm đến (kể cả đang tắt):** ô «Điểm đến» ở form nhóm, form địa điểm; bộ lọc ở danh mục, danh sách đơn, bảng điều phối, «Chờ nhận», «Đơn của tôi»; nhãn điểm đến ở trang đơn và dòng danh sách.
- **Hiện khi có từ hai điểm đến ĐANG BẬT:** ô chọn ở form đặt đơn (chỉ liệt kê điểm đến đang bật).
- **Màn «Điểm đến»:** lối vào chỉ hiện với người giữ `settings.ops`.
- Ô đánh dấu «nhóm thuê xe» trên form nhóm: hiện với người sửa được nhóm, không phụ thuộc số điểm đến.

## 5. Ghép lại có lỗ nào không

- Một người có `admin.manage` mà không có `settings.ops` (Quản trị) gán được nhóm vào một điểm đến đang tắt, nhưng không bật được nó; đơn chỉ lập được khi Quản trị hệ thống bật. Chấp nhận: đúng quy trình «chuẩn bị xong rồi mới bật» ở mục 3 bản thiết kế.
- Quản trị bỏ dấu «nhóm thuê xe» của `TXE` thì luật X3 thôi áp cho nhóm đó. Đây là quyền họ đã có theo nghĩa (hôm nay họ chuyển được dịch vụ ra khỏi nhóm `TXE` với cùng kết quả); đổi dấu có nhật ký trước → sau. Nêu để chủ biết; không đề xuất khoá thêm.
- Lớp quyền không đổi, nên không có lỗ «ba ADR đúng riêng mà ghép thành lỗ» kiểu F-01.
