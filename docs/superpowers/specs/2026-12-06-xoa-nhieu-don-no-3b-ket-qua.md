# Nợ của xoá nhiều đơn và lỗi cấp vé thay: báo cáo kết quả

> Theo `MAU-BAO-CAO-KET-QUA.md`, ngày 2026-12-06. Không có đặc tả riêng: đây là các mục «Chưa kiểm, còn nợ» của báo cáo `2026-12-06-xoa-nhieu-don-ket-qua.md` (mục 4), làm theo mục tiêu chủ đặt ngày 06/12, nguyên văn «hoàn thành phiên , những việc nào chưa làm thì làm nốt». Phiên điều phối đã ghi các mục này vào đặc tả đợt 2 (nhánh `claude/xoa-nhieu-don-dot-2`, mục 3b, chưa duyệt), nên đợt 2 bỏ phần đã làm ở đây. Nhánh `claude/xoa-nhieu-don-no-3b`, gốc `main` d3b506407 (bản 3.70); mục nhật ký 3.72.

## 1. Kết quả
- **Huỷ vé lẻ** và **huỷ lô vé đã cấp** chỉ cấp vé thay cho đơn đang xác nhận và không ở Dữ liệu đã xoá (ADR-0153: kho vé chỉ đọc dòng dịch vụ đã xác nhận). Trước đây, đơn đã huỷ hay đã rút xác nhận mà còn vé giữ thừa sẽ bị giữ thêm vé mới. Vé giữ thừa xảy ra khi lô huỷ nuốt lỗi soạn câu trả vé. Hậu quả là rò kho vé, không đụng tiền.
- **Xoá nhiều đơn, M2:** xoá lại một đơn từng báo «chưa rõ» nay được tính là đã xoá, và trang không tự tải lại.
- **Xoá nhiều đơn, M3:** khi hết phiên đăng nhập giữa lượt, máy dừng và giữ bảng kết quả, ghi rõ đơn chưa thử. Bấm «Đóng» thì mới về màn đăng nhập.
- **Thứ tự lý do bỏ qua được ghim:** đơn vừa đã thu tiền vừa còn vé báo «đã có tiền», không báo «còn vé».
- **Trang Đơn hàng có kịch bản Chrome chức năng** cho xoá nhiều đơn. Kịch bản cũ `v1-nguoi-phu-trach.mjs` được ghi là lỗi thời ở `docs/KICH-BAN-CHROME.md`.

## 2. Xem tận mắt
- Ảnh khổ 390 và 1280 của kịch bản `docs/evidence/2026-12-06-xoa-nhieu-don/kich-ban/xoa-nhieu-smoke.mjs` chỉ nằm trên máy (ADR-0215 Đ3).
- Màn kết quả của bản 3.70 đã được người chấm giao diện chụp và chấm ở cả hai khổ. Không có phát hiện mức Nặng. Ba điểm Nhỏ (S1, S9, S10) đã chuyển sang đợt 2.

## 3. Máy đã kiểm
| Việc | Cách kiểm | Kết quả |
|---|---|---|
| Đơn đã huỷ còn vé giữ thừa: huỷ vé đó không cấp vé thay, ba vé khác vẫn nằm trong kho | `src/modules/ve-dien-tu/so-seri-route.test.ts`, bài mới (đỏ trước: `veThay` = 'DA_CAP') | đạt |
| Huỷ lô đã cấp: đơn đã xác nhận vẫn được cấp vé thay, đơn đã huỷ thì không | cùng tệp, bài mới (đỏ trước: đơn đã huỷ được cấp 1 vé) | đạt |
| M2: đơn mà lượt trước đã xoá được tính là đã xoá; mỗi lượt gửi thân lệnh riêng | `src/shared/xoa-nhieu.test.ts` (đỏ trước) | đạt |
| M3: hết phiên giữa lượt thì dừng và giữ kết quả; `api()` mặc định vẫn về đăng nhập; chỉ `web/xoa-nhieu.ts` dùng cờ giữ trang | `src/shared/xoa-nhieu.test.ts`, `src/xoa-nhieu-web.test.ts` (đỏ trước) | đạt |
| Đơn vừa có tiền vừa còn vé báo «đã có tiền» | `src/thung-rac-don.test.ts`; đã quan sát chặn thật: bỏ dòng thì đỏ (kết quả thực `don_con_ve_mo`), chép lại bản gốc thì xanh | đạt |
| Xoá nhiều trên trình duyệt thật ở 390 và 1280; Quản trị không thấy nút | kịch bản Chrome, 7/7 bước; đã quan sát chặn thật (P16): tạm bỏ danh sách «Bỏ qua» ở `web/xoa-nhieu.ts` thì bước 1b, 2b đỏ (5 ✓, 2 ✗, thoát 1); chép lại bản gốc thì không còn khác biệt | đạt |

Lần chạy cuối:
- `npm run typecheck` 0 lỗi.
- `npm test` (TMPDIR riêng) trên `53897fb6d`: 11.492 bài, 11.488 đạt, 0 đỏ, 4 để sau, thoát 0. Bài đo giờ của hook chạy riêng: 1/1. Lần chạy trước đó trên `091e4e6d6` đỏ đúng một bài, là máy canh hướng dẫn; đã xử lý như dòng cuối dưới đây.
- E2E `thung-rac`, `ve-dien-tu`, `ve-tour-dao` thoát 0, trên `091e4e6d6`; lần lưu sau đó chỉ đổi dấu vân Hướng dẫn.
- Gói trang Đơn hàng tăng từ 124.973 lên 125.195 byte, dưới trần 125.420, không phải nới.
- Máy canh hướng dẫn đỏ vì hai bài neo vào tệp kho vé. Đã đọc lại «Kho vé điện tử» và «Đối chiếu vé Tour Đảo»: chữ vẫn đúng nên không đổi, chỉ ghi dấu vân.

Người kiểm độc lập kết luận **đạt**, không có phát hiện mức Nặng hay Vừa. Hai điểm Nhỏ, không cần sửa:
- Giữa lúc đọc trạng thái đơn và lúc cấp vé còn một khe hẹp. Khe này có từ trước, và `/api/ve/cap` cũng cùng kiểu.
- Số «Đã xoá» không phân biệt đơn vừa do người khác xoá giữa lượt. Kết quả vẫn đúng, vì đơn đã nằm ở Dữ liệu đã xoá.

## 4. Chưa kiểm, còn nợ
- Chưa thử trên iPhone thật.
- Luật kiểm dữ liệu «phân bổ mở của đơn đã huỷ hay đơn nháp» (mức cảnh báo) chưa thêm; phiên điều phối đã ghi việc này ở đặc tả đợt 2.
- Ba điểm Nhỏ của màn kết quả (S1, S9, S10) để sang đợt 2.
- Kịch bản Chrome «Dữ liệu đã xoá» (`docs/evidence/2026-12-01-thung-rac/kich-ban/thung-rac-smoke.mjs`) đỏ ở bước 1–6, khổ 390, đỏ y hệt trên bản 3.70 (phiên đổi tên phát hiện). Lỗi có từ trước và chưa sửa; nên gộp vào đợt 2, vì đợt đó đụng đúng luồng xoá.

## 5. Phát hành
- **Cần triển khai** (mã máy chủ của kho vé, lệnh xoá đơn phía trang); không có migration.
- Số 3.72 giả định bản đổi tên (3.71) nhập trước. Nếu nhánh này nhập trước bản đổi tên thì đổi số về 3.71.
- Lệnh nhập vào bản chính và lệnh triển khai do phiên điều phối đưa.

---
Quyết định AI tự đưa ra (chủ bác được):
1. Làm các mục này ngay thay vì chờ đợt 2, theo mục tiêu chủ đặt. Điều này lệch lời dặn «đừng sửa các tệp đó» của phiên điều phối; tôi đã báo phiên đó.
2. M2 dùng mã lượt trong thân lệnh. Tôi không dùng `datKhiDaGhi`, vì bài `src/quet-ve-may-web.test.ts` chỉ cho Quét vé dùng hàm đó, và tôi không nới bài ấy.
3. M3 dùng cờ `giuTrangKhiHetPhien`, chỉ cho xoá nhiều. Bài mới khoá danh sách nơi dùng, tức là một hàng rào mới chỉ siết thêm.
4. Đơn trả mã `da_xoa` được tính là «Đã xoá».
5. Không đổi chữ Hướng dẫn, chỉ ghi dấu vân đọc lại.
6. Số bản 3.72.

## Bổ sung tối 06/12 (sau phần trên)
Vẫn theo mục tiêu chủ đặt, nhánh có thêm ba lần lưu. Mục 4 ở trên ghi hiện trạng lúc viết; các dòng dưới đây là phần làm thêm sau đó.
- **c66b342fb, kiểm dữ liệu R-VDT-10** (mức cảnh báo): báo đơn đã huỷ hoặc đơn nháp còn giữ vé. Bài đỏ trước (chưa có kiểm), xanh sau. Lần lưu này đổi `scripts/audit-checks.mjs`, nên lúc nhập, `day-len` sẽ hỏi lý do đổi quy trình kiểm.
- **52eaf7847, S1:** bảng kết quả chỉ ghi «mã · tên khách», bỏ trạng thái lúc chọn; không thêm chữ mới. Gói trang Đơn hàng nay 125.213 byte, trần 125.420.
- **b814d25b2, kịch bản Chrome «Dữ liệu đã xoá»:** bản chép ở `docs/evidence/2026-12-06-xoa-nhieu-don/kich-ban/thung-rac-smoke.mjs` mở bảng «⋯» trước khi bấm «Xoá», vì bản gốc đỏ bước 1–6 từ bản 3.68. Bản chép chạy đạt 8/8.

Kiểm:
- `npm test` trên b814d25b2: 11.494 bài, 11.490 đạt, 0 đỏ, 4 để sau, thoát 0.
- Kịch bản xoá nhiều đơn đạt 7/7, đã thêm điều kiện của S1.
- Người kiểm độc lập kết luận **đạt**. Điểm Nhỏ: hàm `viecMenu` trả rỗng khi trang chưa có nút «⋯»; ở bước 4 và 7, trang đã vẽ xong trước khi gọi hàm nên không ảnh hưởng kết quả.

Còn chờ chủ, đã ghi trong đặc tả đợt 2:
- **S9:** thứ bậc chữ giữa câu tóm tắt và tiêu đề nhóm. Đây là việc thị giác, cần chủ duyệt bằng ảnh thật.
- **S10:** câu hướng đi tiếp cho lý do «còn khách trên chuyến». Đây là chữ mới, nên chủ chọn theo ADR-0167.
