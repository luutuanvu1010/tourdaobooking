# Bảng việc: trục «Điểm đến» (phần ba)

- **Ngày lập:** 2026-12-08. **Bản thiết kế:** `docs/superpowers/specs/2026-12-08-diem-den-design.md` (chủ duyệt 8/12/2026: «duyệt, lập kế hoạch đi»).
- **Trạng thái:** xong 6 / 15 việc ở nhánh (9/12/2026: bản 1 việc 1.1 – 1.6; chưa kiểm độc lập, chưa vào bản chính). Phần ba xếp sau các bản của phần một và phần hai. Tài liệu sống: người thi công sửa dòng này và cột «Trạng thái» ở mục 6 sau mỗi việc.
- **Hai kế hoạch:** `2026-12-08-diem-den-ban-1-truc-diem-den.md`, `2026-12-08-diem-den-ban-2-cai-dat-theo-diem-den.md` (cùng thư mục). Cả hai viết tới mức giao diện mã và tiêu chí, vì trước khi phần ba bắt đầu thì form đặt đơn, module `orders` và danh mục còn bị các bản của phần một và phần hai sửa. **Task 1 bước 0 của mỗi bản là kiểm kê lại mã rồi mới chốt từng bước.**
- **Hai nửa:** mục 1 đến 3 cho chủ dự án (lời thường). Mục 4 trở đi cho người thi công.

---

## 1. Hai bản phát hành, theo thứ tự

| Bản | Bạn nhận được gì | Bạn cần làm gì |
|---|---|---|
| 1 | Danh sách Điểm đến (lúc đầu chỉ Khánh Hoà). Mọi nhóm dịch vụ, địa điểm, đơn, chuyến xe đang có được ghi là Khánh Hoà. Thêm được điểm đến mới, nhóm và dịch vụ của nó; mỗi đơn và mỗi chuyến xe thuộc một điểm đến; các màn có bộ lọc «Điểm đến» từ khi có điểm đến thứ hai. Khi chỉ có Khánh Hoà, màn hình không đổi | Duyệt một văn bản gồm hai quyết định, một câu thêm vào Hiến chương, lời cho phép phần danh mục đọc danh sách điểm đến, kèm câu cho phép. Xem ảnh thật rồi chạy lệnh nhập và lệnh triển khai |
| 2 | Khung giờ đón và ngày bắt đầu thu phí đưa đón đặt riêng được cho từng điểm đến. Ảnh gửi khách mang dòng thương hiệu và khẩu hiệu của điểm đến của đơn | Duyệt một văn bản gồm ba quyết định (một trong đó chạm tiền, ở ngày bắt đầu thu phí), kèm trang ghép. Xem ảnh, chạy hai lệnh |

Sau bản 2, mở một điểm đến mới chỉ còn là nhập dữ liệu theo bảng ở mục 3 của bản thiết kế.

Thứ tự chung của cả ba phần (đề xuất ngày 8/12, chủ đã xem và không đổi): phần một bản 2 → phần hai bản 1 → phần hai bản 2 → phần một bản 3 → phần một bản 4 → phần hai bản 3 → **phần ba bản 1 → phần ba bản 2**.

## 2. Sáu điều tôi thấy thêm khi lập kế hoạch

1. **Phần ba chạm đúng những chỗ mà phần một bản 3 sửa nặng nhất** (màn đặt đơn, luật lưu đơn). Vì vậy kế hoạch phần ba chỉ viết tới mức khung và phải kiểm kê lại khi tới lượt; viết chi tiết bây giờ thì lúc làm đã cũ.
2. **Bản 1 đổi luật riêng của nhóm «Thuê xe» ở ba nơi cùng lúc** (cơ sở dữ liệu, máy chủ, bộ soát dữ liệu). Ba nơi này phải đổi trong cùng một bản phát hành, nếu không sẽ có lúc chúng lệch nhau.
3. **Thêm ô và bộ lọc vào màn đặt đơn và danh sách đơn có thể làm gói trang vượt trần cỡ.** Văn bản quyết định của bản 1 xin sẵn mức nới nhỏ; vượt mức đó thì dừng và hỏi lại.
4. **Quyền quản điểm đến dùng lại quyền «cài đặt vận hành» đang có** (chỉ Quản trị hệ thống giữ), không thêm quyền mới. Thêm quyền mới làm trang Đơn hàng nặng thêm; kết quả với bạn như nhau. Văn bản quyết định của bản 1 nêu rõ để bạn duyệt.
5. **Hôm nay chưa có màn nào để đặt khung giờ đón** (chỉ đổi được bằng đường kỹ thuật). Bản 2 thêm khối đặt khung giờ đón vào màn «Điểm đến», cho cả giá trị chung lẫn riêng.
6. **Chỉ cần xin một lời cho phép đọc chéo** (phần danh mục đọc danh sách điểm đến), không phải hai như bản thiết kế ghi: phần điều phối xe vốn đã được đọc phần địa điểm.

## 3. Điều chưa biết

- Chưa đo thời gian. Bản 1 lớn (đụng danh mục, địa điểm, đơn, điều phối xe); bản 2 vừa.
- Chưa biết bản chạy thật có nhóm, dịch vụ nào thực ra nằm ngoài Khánh Hoà (ví dụ tuyến Đà Lạt). Có thì sau bản 1 chuyển bằng tay sang điểm đến đúng.
- Chưa quét hết xem ngoài nhóm «Thuê xe» còn luật nào nhận ra một nhóm bằng mã viết sẵn trong mã nguồn; việc quét nằm ở đầu bản 1.

---

## 4. Ràng buộc chung (mọi task của cả hai kế hoạch đều phải thoả)

- **Thứ tự và nhánh:** bản 1 → bản 2, sau khi mọi bản của phần một và phần hai đã vào bản chính. Mỗi bản thi công trong một worktree riêng cắt từ bản chính. Phiên lập kế hoạch không thi công (mỗi phiên một vai).
- **Cổng:** Task 0 của mỗi bản là văn bản quyết định (ADR) do chủ duyệt, kèm trang ghép khi có từ hai quyết định, kèm câu cho phép «xây trên lỗ đang hở HC-5.19» ghi vào `docs/quyen-hoan.json`. Chưa duyệt thì không viết mã. Tệp luật chỉ sửa bằng công cụ sửa tệp, gom mỗi tệp một lần ghi. Nới cạnh ở `ALLOWED_EDGES` chỉ sau khi ADR có lời duyệt.
- **Trước khi bắt đầu mỗi bản, kiểm phiên song song và số kế tiếp:** `git worktree list`; nhánh chưa nhập; phiên đang mở không lọc theo nhóm; `ls migrations | tail -3`, `ls docs/adr | tail -3` ở mọi nhánh. Thấy phiên khác chạm `src/modules/catalog`, `src/modules/locations`, `src/modules/orders`, `src/modules/van-chuyen`, `web/order-form.ts` thì dừng, báo chủ.
- **Kiểm kê lại:** hai kế hoạch dựa trên mã ở bản chính `c325b057` (8/12). Trước Task 1, mở lại mọi hàm, route, bảng nêu ở «Giao diện mã»; khác thì sửa kế hoạch trước, ghi sổ điều phối.
- **Mã của điểm đến không viết cứng ở đâu** trong `src/`, `web/`, `scripts/`, `tests/` (kể cả bài kiểm: bài kiểm tìm điểm đến mặc định bằng cờ). Có bài quét canh.
- **Một nguồn cho «dịch vụ thuộc điểm đến nào»:** view công bố của `catalog`. Không nơi nào tự nối nhóm với điểm đến.
- **Điểm đến của đơn và của chuyến là bản chụp;** không tính lại từ nhóm lúc đọc.
- **Khi chỉ có một điểm đến: không đổi gì.** Mọi bài kiểm, sổ vàng, kịch bản e2e hiện có phải xanh mà không sửa ĐÁP ÁN (bài so nguyên hình một kiểu thì được thêm trường mới). Ca hai điểm đến là bài mới.
- **Bài kiểm:** mỗi task đỏ trước, xanh sau. Giữa chừng chỉ chạy `node --test <tệp liên quan>` và `npm run typecheck`. `npm test` và `npm run test:e2e` mỗi bộ MỘT lần ở task áp chót của bản, với `TMPDIR=$(mktemp -d)`. Không nối lệnh lưu sau ống `| grep`.
- **Route mới phải khai ở mọi danh sách rào:** bảng «Hàng rào phải khai» trong `docs/superpowers/plans/2026-12-08-dang-ky-dung-ngay-ban-1-phieu-ngan-mot-nguoi.md` (đọc lại các bài đó lúc làm, vì số đếm đã đổi).
- **Giao việc, luật mã, hàng rào mới, tài liệu sửa cùng lần lưu, cấm AI tự chạy:** như mục 4 của `docs/superpowers/plans/2026-12-08-dang-ky-dung-ngay-danh-sach-viec.md`. Riêng phần ba: `docs/kernel-18.md` dòng 3, 10, 11; chữ ở mục 7 của bản thiết kế (phương án đầu), khai bảng tham chiếu «đã chốt», nguồn «chủ duyệt bản thiết kế 8/12/2026»; riêng tên «Điểm đến» là lời chủ chọn («1-a»).
- **Sổ điều phối:** `docs/superpowers/plans/2026-12-08-diem-den-thi-cong-nhat-ky.md`, lập khi bắt đầu bản 1.

## 5. Tên dùng chung giữa các bản (đặt ở bản nào, bản nào dùng lại)

| Tên | Đặt ở | Dùng lại ở |
|---|---|---|
| Bảng `loc_destination`, view `v_loc_destination`, route `/api/diem-den*` (quản bằng ô đang có `settings.ops`), tiền tố mã `DD`, hàm thuần `hienBoLocDiemDen`, `diemDenChonDuoc`, hàm `diemDenMacDinh`, `diemDenDangBat` | Bản 1, Task 1 | Bản 1 Task 2–5; Bản 2 |
| Cột `ctl_group.destination_code`, `ctl_group.is_vehicle_rental`, `loc_location.destination_code`; view `v_ctl_service_destination` | Bản 1, Task 2 | Bản 1 Task 3–5 |
| Cột `orders.destination_code`; view `v_ord_order_destination`; trường `diemDen` của thân lệnh lưu đơn và của DTO đơn; tham số `diemDen` (mã hoặc `tat-ca`) của `GET /api/catalog/for-order` | Bản 1, Task 3 | Bản 1 Task 4–5; Bản 2 mọi task |
| Cột `vc_trip.destination_code`; bộ lọc `diemDen` của điều phối và «Chờ nhận» | Bản 1, Task 4 | Bản 1 Task 5 |
| Cột `destination_code`, `use_common` của `ord_pickup_slot_policy`, `prc_transfer_fee_start`; luật tra «riêng rồi chung»; `slotPolicy(…, diemDen)`, `ngayBatDauApPhiDon(db, diemDen)` | Bản 2, Task 1–2 | Bản 2 Task 4 |
| Cột `loc_destination.brand_line`, `loc_destination.tagline` (gieo ở bản 1, dùng ở bản 2) | Bản 1, Task 1 | Bản 2 Task 3 |

## 6. Bảng việc

Trạng thái: «chưa» · «đang» · «xong» (kèm mã lần lưu) · «chờ chủ».

### Bản 1 — `2026-12-08-diem-den-ban-1-truc-diem-den.md`

| Task | Việc | Xong khi | Trạng thái |
|---|---|---|---|
| 1.0 | ADR lượt 1 (hai quyết định), câu Hiến chương 2.4, một cạnh đọc `catalog → locations`, trang ghép, câu cho phép, mức nới trần gói | Chủ duyệt | chưa |
| 1.1 | Danh sách Điểm đến: bảng, quyền, route, view, luật hiện và ẩn | Đúng một điểm đến mặc định; tắt mặc định bị chặn ở cơ sở dữ liệu; người khác Quản trị hệ thống gọi route quản ra 403 | xong `66f460857` (9/12, chưa kiểm độc lập; nhật ký `2026-12-08-diem-den-thi-cong-nhat-ky.md`) |
| 1.2 | Nhóm dịch vụ và địa điểm thuộc điểm đến; dấu «nhóm thuê xe» thay mã viết cứng | Mọi nhóm, địa điểm mang điểm đến mặc định; nhóm thuê xe mã khác `TXE` vẫn bị luật riêng chặn ở cả ba nơi | xong (9/12, lần lưu kế tiếp sau `66f460857`; chưa kiểm độc lập) |
| 1.3 | Một đơn một điểm đến | Đơn Phú Quốc mang dịch vụ Khánh Hoà ra 400; danh sách dịch vụ theo điểm đến; đổi điểm đến của nhóm không đổi đơn cũ; sửa đơn giữ điểm đến đang lưu | xong ở nhánh (9/12), chưa kiểm độc lập |
| 1.4 | Chuyến xe một điểm đến; bộ lọc điều phối và «Chờ nhận» | Tạo được chuyến cho điểm đến thứ hai; xếp, thêm, đổi chặng khác điểm đến bị từ chối; lọc đúng | xong ở nhánh (9/12), chưa kiểm độc lập |
| 1.5 | Giao diện: màn Điểm đến, form nhóm và địa điểm, màn đặt đơn, bộ lọc dùng chung | Một điểm đến: không ô, không bộ lọc; hai điểm đến: hiện đúng theo luật «có» và «đang bật»; gói không vượt mức đã duyệt | xong ở nhánh (9/12), chưa kiểm độc lập, chưa chạy Chrome (Task 6) |
| 1.6 | e2e, kịch bản Chrome, tài liệu, bảng tham chiếu, nhật ký thay đổi | `npm test`, e2e xanh một lần | xong ở nhánh (9/12, lần lưu cuối ghi ở sổ điều phối): `npm test` 11.784/11.788 đạt, 0 đỏ (4 bài «để sau»); e2e 108/108 kèm kiểm dữ liệu; Chrome `diem-den-smoke` 6/6 sau khi sửa một lỗi form đặt đơn; chưa kiểm độc lập; câu, nhãn mới chưa vào bảng tham chiếu (chờ chủ chọn) |
| 1.7 | Kiểm độc lập, đánh giá giao diện, lệnh cho chủ | Không còn lỗi Cao, Trung; chủ đã có ảnh và lệnh | chưa |

### Bản 2 — `2026-12-08-diem-den-ban-2-cai-dat-theo-diem-den.md`

| Task | Việc | Xong khi | Trạng thái |
|---|---|---|---|
| 2.0 | ADR lượt 2 (ba quyết định), trang ghép, câu cho phép | Chủ duyệt | chưa |
| 2.1 | Khung giờ đón theo điểm đến | Đơn Phú Quốc theo khung riêng ở form lẫn cổng lưu, xác nhận; Khánh Hoà theo khung chung; quay về chung được | chưa |
| 2.2 | Ngày bắt đầu thu phí đưa đón theo điểm đến | Hai đơn cùng ngày ở hai điểm đến: một có phí, một không; sổ vàng không sửa đáp án | chưa |
| 2.3 | Ảnh gửi khách đọc dòng thương hiệu, khẩu hiệu của điểm đến | Ảnh Khánh Hoà y như trước; ảnh Phú Quốc mang chữ của Phú Quốc; hai hằng viết cứng đã gỡ | chưa |
| 2.4 | Giao diện: khối khung giờ đón và ô chữ ở màn Điểm đến; ô chọn điểm đến ở màn Phí đưa đón | Bài giao diện xanh | chưa |
| 2.5 | e2e, kịch bản Chrome, tài liệu, nhật ký thay đổi | `npm test`, e2e xanh một lần | chưa |
| 2.6 | Kiểm độc lập, đánh giá giao diện, lệnh cho chủ | Như 1.7 | chưa |

## 7. Phiên khác đang mở (kiểm ngày 8/12/2026, 16 giờ)

- Đang chờ chủ: phiên «Thi công phần một, bản 2» (nhánh `claude/sharp-bun-b6902c`, ADR-0246 chờ duyệt).
- Phần hai chưa có phiên thi công. Phần ba không bắt đầu trước khi các bản đứng trước trong thứ tự đã vào bản chính.
