# Báo cáo kết quả: thẻ «Đối tác nợ» trong màn Sổ công nợ (phần 1 của việc tách hai luồng tiền)

> Theo `docs/superpowers/specs/MAU-BAO-CAO-KET-QUA.md`. Đặc tả: `docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md` (chủ duyệt 24/12/2026). Kế hoạch: `docs/superpowers/plans/2026-12-24-man-tong-no-doi-tac-ke-hoach.md`. Sổ điều phối (ruling, con số đo, phát hiện của người kiểm): `docs/superpowers/plans/2026-12-24-man-tong-no-doi-tac-thi-cong-nhat-ky.md`. Người thi công viết báo cáo này và không tự nghiệm thu: chữ «đạt» ở mục 3 lấy từ bài kiểm, kịch bản trình duyệt và hai người kiểm độc lập. Ngày 24/12/2026, nhánh `the-doi-tac-no`, gốc `9418fd4d`.

## 1. Kết quả

Màn Sổ công nợ nay có hai thẻ. Thẻ «Tiền đang giữ» là màn cũ, mở trước, không đổi số nào. Thẻ mới «Đối tác nợ» cho Kế toán thấy mỗi đối tác còn phải trả Tour Đảo bao nhiêu, cộng từ Phiếu công nợ của từng đơn, kể cả đối tác chưa có dòng nào trong sổ; có bốn ô tổng, ô tìm, nút lọc, và ghi rõ khoản đối tác đã chuyển đang chờ Kế toán xác nhận. Chỉ thêm hiển thị: không đổi luật tiền, không ghi gì vào sổ, không đổi ai được xem gì, không migration.

Chưa xong ba điểm: V0 còn thiếu tệp bản nghiên cứu (chủ đang giữ); V6 còn thiếu mục mới trong Hướng dẫn Kế toán (bài đã chạm trần độ dài, chờ chủ quyết); một chỗ làm KHÁC đặc tả đang chờ chủ quyết, là đơn trong Thùng rác không vào thẻ (mục 6, câu 1).

## 2. Xem tận mắt

Ảnh chụp màn thật trên bản thử của máy phiên, dữ liệu giả đúng số các ví dụ của đặc tả, đã gửi kèm trong phiên làm việc; ảnh không vào kho (ADR-0215 Đ3):

- `02-the-no-390.png`, `02-the-no-1280.png`: thẻ «Đối tác nợ», danh sách (ví dụ 1, 4, 6, 7).
- `03-chi-tiet-a-390.png`, `03-chi-tiet-a-1280.png`: chi tiết đối tác A, từng đơn đúng ba số của Phiếu (ví dụ 1, 6).
- `04-chi-tiet-b-1280.png`: đơn mà Tour Đảo cần trả lại (ví dụ 3, 4).

Chụp lại: `npm run build:web` rồi chạy `docs/evidence/2026-12-24-the-doi-tac-no/kich-ban/the-doi-tac-no-smoke.mjs` (lệnh ở đầu tệp). Chưa có đường dẫn bản thử để bấm trên iPhone.

## 3. Máy đã kiểm

| Ví dụ «xong khi» | Cách kiểm | Kết quả |
|---|---|---|
| Ví dụ 1, cộng theo đối tác | bài luật (`doi-tac-no-luat.test.ts`), bài chữ (`so-cong-no-hien-thi.test.ts`), bài route, kịch bản Chrome hai khổ | đạt |
| Ví dụ 2, đơn chưa có dòng sổ | bài route, kịch bản Chrome | đạt |
| Ví dụ 3, hai thẻ ngược chiều | bài luật; kịch bản Chrome (thẻ mới «Tour Đảo cần trả lại đối tác 50.000 ₫», thẻ cũ «Đang giữ 50.000 ₫») | đạt |
| Ví dụ 4, không tự trừ giữa các đơn | bài luật, bài chữ, kịch bản Chrome | đạt |
| Ví dụ 5, bốn ô tổng | bài luật; kịch bản Chrome (bộ số khác) | đạt |
| Ví dụ 6, khoản chờ | bài luật, bài route, kịch bản Chrome (lọc «Có khoản chờ» ra A); bài «không bị cắt ở 200» | đạt |
| Ví dụ 7, thứ tự | bài luật, kịch bản Chrome | đạt |
| Ví dụ 8, khớp các nơi khác | bài route (bằng Phiếu, bằng cột «Còn thu», «trong đó trả sau» bằng «Đang nợ» ở Hạn mức trả sau); kịch bản Chrome mở Phiếu | đạt, trừ hai ngoại lệ ở mục 4 |
| Đơn nào được tính | bài câu đọc (`doi-tac-no-repo.test.ts`), bài luật, bài route (thiếu mức, tổ chức) | đạt, trừ đơn trong Thùng rác: làm khác đặc tả (mục 6, câu 1) |
| Trạng thái (rỗng, lỗi kèm thử lại, «Xem thêm») | kịch bản Chrome (lỗi, thử lại, hai thẻ tải riêng); máy đo giao diện (rỗng) | đạt phần lỗi và rỗng; «Xem thêm» khi hơn 50 đối tác CHƯA có kịch bản |
| Điện thoại khổ 390 | kịch bản Chrome (không cuộn ngang), người đánh giá giao diện | đạt; tên dài chưa thử |
| Tốc độ | bài đo: 550 đơn hiện trên 750 đơn phải tính mất 68 mili giây ở máy chủ thử, 24 câu truy vấn, số câu không lớn theo số đơn | đạt trên máy thử; chưa đo trên bản chạy thật |
| Quyền | bài route: Kế toán, Quản trị hệ thống 200; Bán hàng, Quản trị, Đối tác, hai loại tài khoản lai, hướng dẫn viên, thực tập 403 không kèm số; đã thấy chặn thật (gỡ phép kiểm thì đỏ) | đạt |
| Không đổi thẻ hôm nay | bài route (`GET /api/ledger` y như trước, không thêm dòng sổ hay nhật ký); kịch bản Chrome cũ của thẻ (ADR-0281) 8/8; người đánh giá so ảnh trước và sau | đạt |

Lệnh đã chạy trên bản cuối:

| Lệnh | Kết quả |
|---|---|
| `npm run typecheck` | 0 lỗi |
| `npm test` (đủ bộ, một lần, trên `9512536`) | bộ chính 12.645 bài: 12.640 đạt, 4 bỏ qua có sẵn, **1 đỏ**; bài đo giờ của hook 1/1 đạt. Bài đỏ là hằng đếm route `SO_ROUTE` ở `src/xem-nhu-vai-khong-lo-toan-quyen.test.ts` (686, nay 687 vì thêm một route). Đã sửa một dòng đó và chạy lại riêng tệp: 24/24 đạt. **Chưa chạy lại cả bộ sau lần sửa một dòng này** |
| Kịch bản Chrome mới `the-doi-tac-no-smoke.mjs` | 20/20 bước, khổ 390 và 1280, có axe |
| Kịch bản Chrome cũ `so-cong-no-nop-truoc-smoke.mjs` | 8/8 bước |
| `npm run test:e2e` | **không chạy được** trên máy phiên (mục 4) |

**Người kiểm độc lập (chỉ đọc):** «đạt có điều kiện» — số tiền và quyền đúng; trước khi gộp cần chủ quyết chuyện đơn trong Thùng rác; lỗi «khoản chờ bị cắt ở 200» họ nêu đã được sửa và có bài khoá. Họ kiểm trên `6ce9abe`; các chỗ sửa sau đó (`9512536` và lần lưu báo cáo này) chưa qua vòng kiểm độc lập thứ hai.

**Người đánh giá giao diện (chỉ đọc):** thẻ mới không có phát hiện mức nặng. Một phát hiện nặng ở thẻ «Tiền đang giữ» là lỗi có sẵn từ trước, không sửa ở việc này: liên kết «Khoá sổ tháng ›» trên điện thoại chỉ cao 18, khó bấm. Các điểm nhỏ đã sửa sau lượt chấm chưa được chấm lại.

## 4. Chưa kiểm

- Bộ thử đầu-cuối (`npm run test:e2e`): không chạy được trên máy phiên đám mây (bước đăng nhập cần mạng ngoài, máy chủ thử trả 503 «chưa kết nối được dịch vụ xác minh»; riêng kịch bản không đăng nhập `pwa` chạy được). Chưa có kịch bản đầu-cuối riêng cho route mới.
- iPhone thật; dữ liệu thật; tốc độ trên bản chạy thật (số đơn đang mở và số khoản chờ thật chưa biết).
- Tên đối tác dài, hơn 50 đối tác («Xem thêm»), khối rộng từ 1040 (bảng thêm cột «Ngày đi», «Hạn trả»), nhóm «Khách lẻ» có dữ liệu trên màn: chưa có ảnh.
- Hai ngoại lệ của ví dụ 8: đơn đã «Hoàn thành» còn nợ và đơn trả sau đã xoá còn nợ vẫn được tính ở màn Hạn mức trả sau nhưng không có ở thẻ mới, nên hai số có thể lệch ở dữ liệu như vậy.
- Số đo thời gian của năm tệp kiểm mới (`scripts/thoi-gian-test.json`) là số của máy phiên, chưa phải số của GitHub.
- Lượt kiểm trên GitHub cho nhánh này: chưa có, vì mã chưa lên GitHub.

## 5. Phát hành

- Cần triển khai lên bản chạy thật (đổi giao diện và thêm một route đọc). Không migration. Mục nhật ký thay đổi 3.118 đã có, số và ngày là tạm.
- **Mã đang nằm trên máy phiên đám mây, chưa lên GitHub** (AI không được đẩy; máy Mac không gắn được vào phiên). Cần lấy mã ra trước khi máy phiên bị thu hồi; cách lấy do chủ chọn.
- Nên có lời chủ cho câu 1 ở mục 6 trước khi gộp.

## 6. Cần chủ quyết

1. **Đơn trong Thùng rác.** Đặc tả ghi «vẫn tính»; mã đang KHÔNG tính, vì ADR-0165 Đ2 và ADR-0238 Đ4 quy định số tính từ đơn thì ẩn theo đơn, và bài quét của kho giữ luật đó. Hệ quả của cách đang làm: đơn thanh toán ngay chưa thu đồng nào mà bị xoá thì khoản nợ không còn hiện ở thẻ nào. Chọn (a) giữ như đang làm; hoặc (b) vẫn tính như đặc tả, khi đó cần lời duyệt riêng để thêm ngoại lệ vào bài quét.
2. **Hướng dẫn Kế toán** đã chạm trần 30 phút đọc: (a) cắt chữ cũ để chèn mục về hai thẻ; (b) chưa thêm; (c) nới trần.
3. **Đơn trả sau đã qua hạn mà còn ân hạn:** đang nằm ở «Trả sau trong hạn» (như màn Hạn mức trả sau); hay chuyển sang «Quá hạn».
4. **Đơn «Trả lúc check-in»:** đang nằm ở «Thanh toán ngay chưa trả».
5. **«Ngày đi gần nhất»:** đang là ngày đi sớm nhất, kể cả ngày đã qua và đơn chỉ cần trả lại.
6. **Tệp bản nghiên cứu** để hoàn tất V0.
