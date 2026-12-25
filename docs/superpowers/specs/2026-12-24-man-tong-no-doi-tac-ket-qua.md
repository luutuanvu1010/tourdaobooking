# Báo cáo kết quả: thẻ «Đối tác nợ» trong màn Sổ công nợ (phần 1 của việc tách hai luồng tiền)

> Theo `docs/superpowers/specs/MAU-BAO-CAO-KET-QUA.md`. Đặc tả: `docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md` (chủ duyệt 24/12/2026). Kế hoạch: `docs/superpowers/plans/2026-12-24-man-tong-no-doi-tac-ke-hoach.md`. Sổ điều phối (ruling, con số đo, phát hiện của người kiểm, nguyên văn lời chủ): `docs/superpowers/plans/2026-12-24-man-tong-no-doi-tac-thi-cong-nhat-ky.md`. Người thi công viết báo cáo này và không tự nghiệm thu: chữ «đạt» ở mục 3 lấy từ bài kiểm, kịch bản trình duyệt và người kiểm độc lập. **Bản 2, ngày 25/12/2026** (bản 1 viết ngày 24/12, khi thẻ chưa tính đơn đã xoá). Nhánh `the-doi-tac-no`, gốc `9418fd4d`.

## 1. Kết quả

Màn Sổ công nợ nay có hai thẻ. Thẻ «Tiền đang giữ» là màn cũ, mở trước, không đổi số nào. Thẻ mới «Đối tác nợ» cho Kế toán thấy mỗi đối tác còn phải trả Tour Đảo bao nhiêu, cộng từ Phiếu công nợ của từng đơn, kể cả đối tác chưa có dòng nào trong sổ; có bốn ô tổng, ô tìm, nút lọc, và ghi rõ khoản đối tác đã chuyển đang chờ Kế toán xác nhận. Chỉ thêm hiển thị: không đổi luật tiền, không ghi gì vào sổ, không đổi ai được xem gì, không migration.

Ngày 25/12 sửa thêm hai việc:

- **Theo lượt kiểm kế hoạch** của phiên lập kế hoạch (mười điểm, tới sau qua tin giữa hai phiên): cách nhận «Khách lẻ», «ngày đi gần nhất», và đầu ra nội bộ theo từng đơn kèm người lập để phần 1b dùng.
- **Đơn trong Thùng rác nay VẪN tính, đúng đặc tả** (bản 1 làm ngược lại). Việc này thêm một tên ngoại lệ vào bài canh Thùng rác, tức nới một hàng rào, và lệch hai quyết định 0165, 0238. **Chủ chưa duyệt riêng việc này**: nó nằm ở một lần lưu riêng, chờ chủ gật khi gộp (mục 6, câu 1).

Chưa xong hai điểm: V0 còn thiếu tệp bản nghiên cứu (chủ đang giữ); V6 còn thiếu mục mới trong Hướng dẫn Kế toán (bài đã chạm trần độ dài, chờ chủ quyết).

## 2. Xem tận mắt

Ảnh chụp màn thật trên bản thử của máy phiên, dữ liệu giả đúng số các ví dụ của đặc tả, đã gửi kèm trong phiên làm việc; ảnh không vào kho (ADR-0215 Đ3):

- `02-the-no-390.png`, `02-the-no-1280.png`: thẻ «Đối tác nợ», danh sách (ví dụ 1, 4, 6, 7).
- `03-chi-tiet-a-390.png`, `03-chi-tiet-a-1280.png`: chi tiết đối tác A, từng đơn đúng ba số của Phiếu (ví dụ 1, 6).
- `04-chi-tiet-b-1280.png`: đơn mà Tour Đảo cần trả lại (ví dụ 3, 4).
- `tron-A-390.png`, `tron-A-1280.png` (25/12): một đối tác có cả đơn còn sống lẫn đơn đang ở Thùng rác; dòng của đơn đã xoá ghi «mã · Đơn đã xoá», không có nút «Mở Phiếu».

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
| Đơn nào được tính | bài câu đọc (`doi-tac-no-repo.test.ts`), bài luật, bài route (thiếu mức; thành viên tổ chức đi đường thật; đơn trong Thùng rác; bên đặt cũng đã bị xoá) | đạt |
| Đơn trong Thùng rác vẫn tính, ghi «Đơn đã xoá» | bài route so từng số trước và sau lệnh Xoá, kèm khoản chờ, và chiều khôi phục; bài quét Thùng rác (số sau lệnh Xoá bằng số ngay trước, mọi ghế); kịch bản Chrome (hai bước mới mỗi khổ) | đạt. Ô mã ghi «mã · Đơn đã xoá» (Kế toán là nhân viên nội bộ, theo quyết định 0165), khác chữ «thay mã đơn» của đặc tả |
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
| `npm test` (đủ bộ, trên `b396e63`, tức bản cuối trước khi điền dòng này) | bộ chính 12.651 bài: **12.647 đạt, 0 đỏ**, 4 bài có sẵn mang dấu «việc để sau»; bài đo giờ của hook 1/1 đạt; cả hai bước thoát 0. Sau lượt chạy này chỉ sửa đúng tệp báo cáo này |
| Bốn tệp quét Thùng rác (`src/thung-rac-quet-duong-doc-*.test.ts`, `src/thung-rac-quet-ho-so-*.test.ts`) | 52/52 đạt |
| Kịch bản Chrome `the-doi-tac-no-smoke.mjs` | 24/24 bước, khổ 390 và 1280, có axe |
| Kịch bản «đơn sống đứng cạnh đơn đã xoá» của người đánh giá (ngoài kho), khổ 360, 390, 1024, 1280 | không tràn ngang; mép cột số của hai loại dòng trùng nhau ở cả bốn khổ |
| Kịch bản Chrome cũ `so-cong-no-nop-truoc-smoke.mjs` | 8/8 bước ngày 24/12; ngày 25/12 không chạy lại vì không đụng tệp của thẻ đó |
| `npm run test:e2e` | **không chạy được** trên máy phiên (mục 4) |

**Người kiểm độc lập (chỉ đọc).** Lượt 24/12 trên `6ce9abe`: «đạt có điều kiện». Lượt 25/12, phủ mọi lần lưu sau lượt đầu: «đạt có điều kiện» — số tiền, quyền và việc không lọt mã người lập đều đúng (họ tự dựng ca qua route thật, khớp tính tay; sửa cố ý 14 chỗ thì 12 chỗ làm bài đỏ); điều kiện là báo cáo phải viết lại và chủ phải được hỏi rõ về chỗ nới hàng rào. Mọi phát hiện và cách xử lý: sổ điều phối, mục «Kiểm lại ngày 25/12». Lượt ba (25/12, soát lại phần sửa, trên `59bc429`): «đạt có điều kiện» — mã và bài kiểm đã sửa đúng, không thấy lỗi mới làm sai số; các điều kiện còn lại là chữ (đếm sai số bài, câu nhật ký thay đổi, nói rõ hơn ca khoản nợ biến mất) và đã sửa. Họ không chạy `npm test` trọn bộ và không nhìn màn.

**Người đánh giá giao diện (chỉ đọc).** Lượt 24/12: thẻ mới không có phát hiện mức nặng. Lượt 25/12, chỉ chấm dòng của đơn đã xoá: không có phát hiện nặng do lần sửa này; hai điểm vừa và nhẹ (lệch cột số ở khổ 1024, nhãn gãy dòng ở 1280) đã sửa và đo lại. Hai lỗi có sẵn chưa sửa: liên kết mã đơn ở dòng thẻ trên điện thoại chỉ cao 20, khó bấm (ô mã đơn dùng chung của nhiều màn); liên kết «Khoá sổ tháng ›» ở thẻ «Tiền đang giữ» chỉ cao 18. Phần sửa sau lượt chấm chưa được chấm lại bằng mắt người đánh giá, chỉ đo bằng kịch bản.

## 4. Chưa kiểm

- Bộ thử đầu-cuối (`npm run test:e2e`): không chạy được trên máy phiên đám mây (bước đăng nhập cần mạng ngoài, máy chủ thử trả 503 «chưa kết nối được dịch vụ xác minh»; riêng kịch bản không đăng nhập `pwa` chạy được). Chưa có kịch bản đầu-cuối riêng cho route mới.
- iPhone thật; dữ liệu thật; tốc độ trên bản chạy thật (số đơn đang mở và số khoản chờ thật chưa biết).
- Tên đối tác dài, hơn 50 đối tác («Xem thêm»), khối rộng từ 1040 (bảng thêm cột «Ngày đi», «Hạn trả»), nhóm «Khách lẻ» có dữ liệu trên màn: chưa có ảnh.
- Một ngoại lệ của ví dụ 8: đơn đã «Hoàn thành» mà còn nợ trả sau vẫn được tính ở màn Hạn mức trả sau nhưng không có ở thẻ mới (đặc tả: đơn «Hoàn thành» không tính), nên hai số lệch ở dữ liệu như vậy. Chưa có bài dựng riêng ca này.
- Số đo thời gian của bốn tệp kiểm mới (`scripts/thoi-gian-test.json`) là số của máy phiên, chưa phải số của GitHub.
- Lượt kiểm trên GitHub cho nhánh này: chưa có, vì mã chưa lên GitHub.
- Mười điểm của lượt kiểm kế hoạch tới qua tin giữa hai phiên; tôi chưa đọc được nguyên tệp kế hoạch đã sửa, chỉ đọc mục «Sửa sau lượt kiểm kế hoạch» do phiên kia chép sang.

## 5. Phát hành

- Cần triển khai lên bản chạy thật (đổi giao diện và thêm một route đọc). Không migration. Mục nhật ký thay đổi 3.118 đã có, số và ngày là tạm.
- **Mã nằm trên máy phiên đám mây, chưa lên GitHub** (AI không được đẩy; máy Mac không gắn được vào phiên). Ngày 25/12 gửi chủ một tệp gói của nhánh `the-doi-tac-no` qua ứng dụng, để phiên trên máy Mac nhận.
- Lần lưu «đơn trong Thùng rác vẫn tính (đúng đặc tả; CHƯA được chủ duyệt riêng)» cần lời chủ trước khi gộp. Không đồng ý thì hoàn lại đúng lần lưu đó (thẻ trở về cách không tính đơn đã xoá), rồi sửa mấy dòng tương ứng ở báo cáo này và sổ điều phối. Đã thử trên một bản chép ngoài kho: mã và bài kiểm hoàn sạch, chỉ sổ điều phối vướng một chỗ phải sửa tay; kiểm kiểu 0 lỗi; các bài của thẻ, bốn tệp quét Thùng rác và bốn tệp canh liên quan 184/184 đạt. Chưa chạy trọn bộ trên bản đó.
- Phần 1b («đối tác tự xem») dựng trên hàm `donNoDoiTac` của bản này.

## 6. Cần chủ quyết

1. **Đơn trong Thùng rác (cần gật riêng khi gộp).** Bản này làm đúng đặc tả bạn đã duyệt: đơn đã xoá mà đối tác còn nợ vẫn nằm ở thẻ, ghi «Đơn đã xoá». Bạn đã trả lời «ok theo khuyến nghị» ở phiên điều phối, nhưng câu đó không nhắc riêng việc này, nên chưa coi là đã duyệt. Điều bạn cần biết trước khi gật:
   - Bài canh Thùng rác nhận thêm một ngoại lệ có tên cho đúng thẻ này, và hai quyết định 0165, 0238 cần thêm một dòng bổ sung.
   - Khoản của đơn đã xoá chỉ thu được sau khi Quản trị hệ thống «Khôi phục» đơn: Kế toán thấy khoản nợ nhưng không tự ghi thu được, đối tác không còn thấy đơn đó.
   - Đơn thử, đơn lập nhầm đã cho vào Thùng rác mà còn số trên Phiếu thì vẫn hiện ở thẻ.
   - **Còn một ca khoản nợ vẫn biến mất:** đơn đã xoá mà chính đối tác đó cũng đã bị xoá thì KHÔNG hiện, vì hồ sơ đã xoá ẩn ở mọi danh sách. Với nợ trả sau thì không sao (còn nợ là không xoá được hồ sơ), nhưng với đơn thanh toán ngay chưa thu đồng nào thì không lệnh nào chặn, và theo quyết định 0238 người được cấp «Quyền xoá» cũng xoá được cả hai (chưa thử bằng vai đó). Muốn bịt hẳn thì cần bạn chọn một trong hai luật mới: vẫn hiện hàng của đối tác đã xoá, hoặc không cho xoá đối tác khi đơn đã xoá của họ còn số.
   - Ô mã ghi cả mã lẫn chữ «Đơn đã xoá»; đặc tả ghi chỉ chữ.
2. **Hướng dẫn Kế toán** đã chạm trần 30 phút đọc: (a) cắt chữ cũ để chèn mục về hai thẻ; (b) chưa thêm; (c) nới trần.
3. **Tệp bản nghiên cứu** để hoàn tất V0.

Đã đóng so với bản 1: «ngày đi gần nhất» và đơn đang ân hạn làm theo mục «Sửa sau lượt kiểm kế hoạch» (điểm 1, 5). Để bạn biết, không cần quyết: đơn «Trả lúc check-in» nằm ở ô «Thanh toán ngay chưa trả», theo hình thức thanh toán của đơn; đối tác mà mọi đơn còn nợ đều đã đi thì đứng trên đối tác sắp đi.
