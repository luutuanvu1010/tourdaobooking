# Báo cáo kết quả: thẻ «Đối tác nợ» trong màn Sổ công nợ (phần 1 của việc tách hai luồng tiền)

> Theo `docs/superpowers/specs/MAU-BAO-CAO-KET-QUA.md`. Đặc tả: `docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md` (chủ duyệt 24/12/2026). Kế hoạch: `docs/superpowers/plans/2026-12-24-man-tong-no-doi-tac-ke-hoach.md`. Sổ điều phối (ruling, con số đo, phát hiện của người kiểm, nguyên văn lời chủ): `docs/superpowers/plans/2026-12-24-man-tong-no-doi-tac-thi-cong-nhat-ky.md`. Người thi công viết báo cáo này và không tự nghiệm thu: chữ «đạt» ở mục 3 lấy từ bài kiểm, kịch bản trình duyệt và người kiểm độc lập. **Bản 3, ngày 25/12/2026** (bản 1: 24/12; bản 2: sáng 25/12, khi nhánh còn làm thử «tính đơn đã xoá»; bản 3: sau khi chủ quyết «Không tính»). Nhánh `the-doi-tac-no`, gốc `9418fd4d`.

> **26/12/2026:** báo cáo này tả nhánh cũ trên nền trước 3.118. Bản phát hành là **3.123**, đã đưa lên nền 3.122 và chỉnh cho cách ghi sổ mới; phần đổi, bằng chứng và câu còn chờ chủ: từ mục «Đưa lên nền 3.120» tới cuối sổ điều phối.

## 1. Kết quả

Màn Sổ công nợ nay có hai thẻ. Thẻ «Tiền đang giữ» là màn cũ, mở trước, không đổi số nào. Thẻ mới «Đối tác nợ» cho Kế toán thấy mỗi đối tác còn phải trả Tour Đảo bao nhiêu, cộng từ Phiếu công nợ của từng đơn, kể cả đối tác chưa có dòng nào trong sổ; có bốn ô tổng, ô tìm, nút lọc, và ghi rõ khoản đối tác đã chuyển đang chờ Kế toán xác nhận. Chỉ thêm hiển thị: không đổi luật tiền, không ghi gì vào sổ, không đổi ai được xem gì, không migration.

Ngày 25/12:

- **Sửa theo lượt kiểm kế hoạch** của phiên lập kế hoạch (mười điểm, tới sau qua tin giữa hai phiên): cách nhận «Khách lẻ», «ngày đi gần nhất», và đầu ra nội bộ theo từng đơn kèm người lập để phần 1b dùng.
- **Đơn trong Thùng rác KHÔNG tính: chủ đã quyết.** Tôi hỏi thẳng một câu, kèm mặt trái của cả hai lựa chọn; chủ trả lời «Không tính». Một lần lưu làm thử «có tính» đã được hoàn lại nguyên vẹn. Chỗ này khác gạch «Đơn trong Thùng rác vẫn tính» của đặc tả; đã ghi ở `docs/SYSTEM-DESIGN.md` §16 để chủ thêm một dòng lịch sử vào đặc tả.

Chưa xong hai điểm: V0 còn thiếu tệp bản nghiên cứu (chủ đang giữ); V6 còn thiếu mục mới trong Hướng dẫn Kế toán (bài đã chạm trần độ dài, chờ chủ quyết).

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
| Ví dụ 3, hai thẻ ngược chiều | bài luật; kịch bản Chrome (thẻ mới «Tour Đảo cần trả lại đối tác 50.000 ₫», thẻ cũ «Đang giữ 50.000 ₫»), ghim ở trước bước «Đối tác đã trả đủ» | đạt |
| Ví dụ 4, không tự trừ giữa các đơn | bài luật, bài chữ, kịch bản Chrome | đạt |
| Ví dụ 5, bốn ô tổng | bài luật; kịch bản Chrome (bộ số khác) | đạt |
| Ví dụ 6, khoản chờ | bài luật, bài route, kịch bản Chrome (lọc «Có khoản chờ» ra A); bài «không bị cắt ở 200» | đạt |
| Ví dụ 7, thứ tự | bài luật (kể cả bốn bài về «ngày đi gần nhất» và «hôm nay» theo giờ Việt Nam), kịch bản Chrome | đạt |
| Ví dụ 8, khớp các nơi khác | bài route (bằng Phiếu, bằng cột «Còn thu», «trong đó trả sau» bằng «Đang nợ» ở Hạn mức trả sau); kịch bản Chrome mở Phiếu | đạt, trừ một ngoại lệ ở mục 4 |
| Đơn nào được tính | bài câu đọc (`doi-tac-no-repo.test.ts`), bài luật, bài route (thiếu mức; thành viên tổ chức đi đường thật; đơn trong Thùng rác) | đạt, riêng đơn trong Thùng rác làm theo lời chủ, khác đặc tả (dòng dưới) |
| Đơn trong Thùng rác KHÔNG vào thẻ (chủ quyết 25/12; đặc tả ghi «vẫn tính») | bài route (xoá đơn thì đơn rời thẻ và thân không còn mã của nó; khôi phục thì về đúng số cũ), bài câu đọc, bài quét Thùng rác (route ở nhóm «tính từ đơn, phải lọc») | đạt theo lời chủ |
| Khách lẻ tách riêng | bài câu đọc (chín loại hồ sơ), bài luật, bài route | đạt |
| Trạng thái (rỗng, lỗi kèm thử lại, «Xem thêm») | kịch bản Chrome (lỗi, thử lại, hai thẻ tải riêng); máy đo giao diện (rỗng) | đạt phần lỗi và rỗng; «Xem thêm» khi hơn 50 đối tác CHƯA có kịch bản |
| Điện thoại khổ 390 | kịch bản Chrome (không cuộn ngang), người đánh giá giao diện (thêm khổ 360) | đạt; tên dài chưa thử |
| Tốc độ | bài đo: 550 đơn hiện trên 750 đơn phải tính mất khoảng 100 mili giây ở máy chủ thử, 23 câu truy vấn, số câu không lớn theo số đơn | đạt trên máy thử; chưa đo trên bản chạy thật |
| Quyền | bài route: Kế toán, Quản trị hệ thống 200; Bán hàng, Quản trị, Đối tác, hai loại tài khoản lai, hướng dẫn viên, thực tập 403 không kèm số; đã thấy chặn thật (gỡ phép kiểm thì đỏ) | đạt |
| Không đổi thẻ hôm nay | bài route (`GET /api/ledger` y như trước, không thêm dòng sổ hay nhật ký); kịch bản Chrome cũ của thẻ (ADR-0281) 8/8 ngày 24/12; người đánh giá so ảnh trước và sau | đạt |

Lệnh đã chạy:

| Lệnh | Kết quả |
|---|---|
| `npm run typecheck` | 0 lỗi |
| `npm test` (đủ bộ) | Lượt gần nhất chạy trên `b396e63`, là bản CÒN làm thử «tính đơn đã xoá»: bộ chính 12.651 bài, **12.647 đạt, 0 đỏ**, 4 bài có sẵn mang dấu «việc để sau»; bài đo giờ của hook 1/1 đạt. **Trên bản cuối (đã hoàn lại lần lưu thử) CHƯA chạy trọn bộ lúc đóng gói**: lượt chạy được khởi động ngay sau khi đóng gói, kết quả báo trong phiên; phiên trên máy Mac chạy lại trước khi gộp |
| Trên bản cuối: bốn tệp của thẻ, bốn tệp quét Thùng rác và mười một tệp canh liên quan | 39/39 và 258/258 đạt; kiểm kiểu 0 lỗi |
| Kịch bản Chrome `the-doi-tac-no-smoke.mjs` (trên bản cuối) | 20/20 bước, khổ 390 và 1280, có axe |
| Kịch bản Chrome cũ `so-cong-no-nop-truoc-smoke.mjs` | 8/8 bước ngày 24/12; ngày 25/12 không chạy lại vì không đụng tệp của thẻ đó |
| `npm run test:e2e` | **không chạy được** trên máy phiên (mục 4) |

**Người kiểm độc lập (chỉ đọc), ba lượt.** Lượt 24/12 trên `6ce9abe`: «đạt có điều kiện» (điều kiện là lời chủ về đơn trong Thùng rác; nay đã có). Hai lượt 25/12 soát bản còn làm thử «tính đơn đã xoá»: «đạt có điều kiện» — số tiền, quyền, «Khách lẻ», «ngày đi gần nhất» và việc không lọt mã người lập đều đúng (họ tự dựng ca qua route thật, khớp tính tay; sửa cố ý 14 chỗ thì 12 chỗ làm bài đỏ, hai chỗ lọt đã có bài khoá mới). Các phát hiện về đơn đã xoá không còn áp dụng sau lời chủ. **Bản cuối chưa qua một lượt kiểm độc lập riêng:** nó là bản đã được kiểm trừ đi đúng một lần lưu (hoàn lại bằng `git revert`), và các bài kiểm đã chạy lại như bảng trên. Chi tiết: sổ điều phối, mục «Kiểm lại ngày 25/12».

**Người đánh giá giao diện (chỉ đọc), hai lượt.** Lượt 24/12: thẻ mới không có phát hiện mức nặng. Lượt 25/12 chỉ chấm dòng của đơn đã xoá, nay không còn trên màn. Hai lỗi có sẵn chưa sửa: liên kết mã đơn ở dòng thẻ trên điện thoại chỉ cao 20, khó bấm (ô mã đơn kiểu này có ở nhiều màn); liên kết «Khoá sổ tháng ›» ở thẻ «Tiền đang giữ» chỉ cao 18.

## 4. Chưa kiểm

- Bộ thử đầu-cuối (`npm run test:e2e`): không chạy được trên máy phiên đám mây (bước đăng nhập cần mạng ngoài, máy chủ thử trả 503 «chưa kết nối được dịch vụ xác minh»; riêng kịch bản không đăng nhập `pwa` chạy được). Chưa có kịch bản đầu-cuối riêng cho route mới.
- iPhone thật; dữ liệu thật; tốc độ trên bản chạy thật (số đơn đang mở và số khoản chờ thật chưa biết).
- Tên đối tác dài, hơn 50 đối tác («Xem thêm»), khối rộng từ 1040 (bảng thêm cột «Ngày đi», «Hạn trả»), nhóm «Khách lẻ» có dữ liệu trên màn: chưa có ảnh.
- Hai ngoại lệ của ví dụ 8: đơn đã «Hoàn thành» còn nợ và đơn trả sau đã xoá còn nợ vẫn được tính ở màn Hạn mức trả sau nhưng không có ở thẻ mới, nên hai số lệch ở dữ liệu như vậy. Chưa có bài dựng riêng ca đơn «Hoàn thành».
- `npm test` trọn bộ trên bản cuối (xem bảng ở mục 3).
- Số đo thời gian của bốn tệp kiểm mới (`scripts/thoi-gian-test.json`) là số của máy phiên, chưa phải số của GitHub.
- Lượt kiểm trên GitHub cho nhánh này: chưa có, vì mã chưa lên GitHub.
- Mười điểm của lượt kiểm kế hoạch tới qua tin giữa hai phiên; tôi chưa đọc được nguyên tệp kế hoạch đã sửa, chỉ đọc mục «Sửa sau lượt kiểm kế hoạch» do phiên kia chép sang.

## 5. Phát hành

- Cần triển khai lên bản chạy thật (đổi giao diện và thêm một route đọc). Không migration. Mục nhật ký thay đổi 3.118 đã có, số và ngày là tạm.
- **Mã nằm trên máy phiên đám mây, chưa lên GitHub** (AI không được đẩy; máy Mac không gắn được vào phiên). Ngày 25/12 gửi chủ tệp gói của nhánh `the-doi-tac-no` qua ứng dụng, hai lần: lần đầu là bản còn làm thử «tính đơn đã xoá» (chủ đã nhận vào máy Mac), lần hai là bản cuối, nối tiếp lần đầu bằng một lần lưu hoàn lại nên nhận đè lên được.
- Phần 1b («đối tác tự xem») dựng trên hàm `donNoDoiTac` của bản này; hàm đó không trả đơn đã xoá, nên mục của đối tác cũng không tính đơn đã xoá, trừ khi chủ nói khác cho phần đó.

## 6. Cần chủ quyết

1. **Hướng dẫn Kế toán** đã chạm trần 30 phút đọc: (a) cắt chữ cũ để chèn mục về hai thẻ; (b) chưa thêm; (c) nới trần.
2. **Tệp bản nghiên cứu** để hoàn tất V0.

Đã đóng ngày 25/12: đơn trong Thùng rác («Không tính», lời chủ); «ngày đi gần nhất» và đơn đang ân hạn (làm theo mục «Sửa sau lượt kiểm kế hoạch», điểm 1, 5).

Việc giấy tờ, không cần quyết: thêm một dòng lịch sử vào đặc tả cho khớp lời «Không tính» (đặc tả còn ghi «Đơn trong Thùng rác vẫn tính»).

Để bạn biết: đơn «Trả lúc check-in» nằm ở ô «Thanh toán ngay chưa trả», theo hình thức thanh toán của đơn; đối tác mà mọi đơn còn nợ đều đã đi thì đứng trên đối tác sắp đi; đơn thanh toán ngay chưa thu đồng nào mà bị xoá thì khoản nợ không hiện ở thẻ nào cho tới khi khôi phục đơn.
