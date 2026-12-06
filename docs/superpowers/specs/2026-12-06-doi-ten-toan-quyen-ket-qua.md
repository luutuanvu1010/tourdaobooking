# Đổi tên «Toàn quyền» thành «Quản trị hệ thống»: báo cáo kết quả

> Theo `MAU-BAO-CAO-KET-QUA.md`, ngày 2026-12-06. Đặc tả: `2026-12-06-doi-ten-toan-quyen.md` (chủ duyệt 2026-12-06). Nhánh `claude/doi-ten-toan-quyen-78edf3`, gốc bản 3.70 (`d8eed87a7`), đã nhập bản chính `d3b506407`; mục nhật ký thay đổi số 3.71.

## 1. Kết quả
Quyền cao nhất của Nền tảng nay hiện là «Quản trị hệ thống» ở mọi màn hình, câu báo lỗi, Hướng dẫn, Trợ lý, bảng tham chiếu từ ngữ và trang «Phiên bản» (kể cả các bản cũ). Ai làm được gì giữ nguyên: mã nội bộ và bảng quyền không đổi một ô. Người không giữ quyền cao nhất vẫn thấy tài khoản của chủ ghi trọn chữ «Quản trị». Đưa lại chữ «Toàn quyền» (T hoa, hoặc hoa cả cụm) vào chữ giao diện thì bộ kiểm đỏ; chữ thường theo nghĩa thông thường không bị chặn.

Vì tên mới cũng bắt đầu bằng «Quản trị», tài khoản giữ cả hai quyền hiện «Quản trị, Quản trị hệ thống», và nhiều câu đọc thành «Quản trị hoặc Quản trị hệ thống …». Đó là hệ quả của tên đã chọn, không phải lỗi.

**Một chỗ lệch đặc tả, chủ cần biết.** Đặc tả chốt «không sửa cơ sở dữ liệu», nhưng bài kiểm có sẵn `src/roles-schema.test.ts` (ADR-0018 điều 2, «có test chặn lệch») đòi tên quyền lưu trong cơ sở dữ liệu trùng chữ trên giao diện; đặc tả sót bài này (phiên viết đặc tả đã xác nhận). Câu hỏi A/B đã gửi chủ, chủ chưa trả lời. Phiên giao việc áp luật «câu hỏi bị hết giờ» của chủ (câu đụng dữ liệu ⇒ phương án khuyến nghị dạng «chỉ chuẩn bị, chưa chạy»), căn cứ câu mục tiêu chủ vừa đặt, nguyên văn: «hoàn thành phiên , những việc nào chưa làm thì làm nốt». Vì vậy nhánh có thêm **migration 0200**, chỉ đổi một ô tên của quyền này trong bảng danh mục quyền (khuôn 0022, 0024). Đây là AI tự áp luật, **chưa phải lời duyệt của chủ**; chủ duyệt thật lúc chạy `npm run trien-khai` (máy hỏi lại ở bước áp migration, có điểm khôi phục). Hoàn tác: trước khi nhập vào bản chính thì bỏ lần lưu `86d8d3a7d` rồi làm theo phương án B (cho riêng quyền này được lệch trong bài kiểm, có ghi lý do); sau khi đã áp lên bản thật thì thêm một migration mới đặt lại tên cũ.

## 2. Xem tận mắt
Ảnh chụp Chrome thật, khổ 390 và 1280, chỉ nằm trên máy (ADR-0215 Đ3), ở `docs/evidence/2026-12-06-doi-ten-toan-quyen/anh/`: `1-chu-sua-tai-khoan-*.png` (chủ mở màn sửa tài khoản của mình: «Quản trị, Quản trị hệ thống») và `2-quan-tri-thay-chu-*.png` (Quản trị nhìn tài khoản chủ: «Quản trị (chưa gán vai trò)», không có nút thao tác). Kịch bản: `docs/evidence/2026-12-06-doi-ten-toan-quyen/kich-ban/doi-ten-smoke.mjs`.

## 3. Máy đã kiểm
| Ví dụ «xong khi» | Cách kiểm | Kết quả |
|---|---|---|
| Chủ mở màn sửa tài khoản của mình: nhãn «Quản trị hệ thống», không còn chữ cũ | bài `src/shared/permissions.test.ts`, `src/modules/accounts/quan-tri-ky-thuat.test.ts` (danh sách tài khoản thật); Chrome `doi-ten-smoke.mjs` bước 1 (390, 1280) | đạt |
| Câu từ chối đổi theo: «Chỉ Quản trị hệ thống được xoá nhiều đơn một lượt.» | bài so nguyên câu ở `src/thung-rac-don.test.ts` (thử phá: đặt lại chữ cũ ⇒ đỏ); các bài so nguyên văn câu máy chủ ở 45 tệp bài kiểm và 7 kịch bản e2e đổi theo | đạt |
| Hướng dẫn, Trợ lý, bảng tham chiếu, trang «Phiên bản» dùng tên mới | bộ quét chuỗi; soát tay trang «Phiên bản»; ba tệp máy sinh sinh lại bằng lệnh dự án (người kiểm chạy lại lệnh sinh: không lệch); 18 tệp bài Trợ lý 246/246, bài sát biên C4e xanh | đạt |
| Người không giữ quyền cao nhất thấy trọn chữ «Quản trị» (vai ẩn) | hai bài mới so TRỌN nhãn (người kiểm thử phá: đỏ đúng); Chrome `doi-ten-smoke.mjs` bước 2; các bài «không lộ vai ẩn» nay dò cả tên mới | đạt |
| Bảng quyền không đổi một ô | bài ghim bảng quyền xanh, không phải sửa; chỉ một dòng nhãn ở `src/shared/permissions.ts` đổi | đạt |
| Đưa lại «Toàn quyền» thì `npm test` đỏ; chữ thường không bị chặn | bài mới ở `src/bang-tu-giao-dien.test.ts`; quan sát chặn thật 19:25 06/12 (ghi ở `docs/SO-HANG-RAO.md`) | đạt |

Lần chạy cuối, trên bản đã nhập bản chính và có migration 0200 (`86d8d3a7d`): `npm run typecheck` 0 lỗi; `npm test` 11.487 bài, 11.483 đạt, 0 đỏ, 4 để sau, thoát 0. E2E: lượt 1 (7 kịch bản sửa câu mong đợi) 7/7 đạt; lượt 2 trên `2905bb6a6` (18 kịch bản có dùng tên quyền hoặc mã quyền: admin-race, admin, chinh-sach-phien, dispatch, maintenance, parties, phien, roles, thanh-duoi-ghim, thongbao, tro-ly, xem-nhu-vai, cho-chay-thieu-giay, company, dieu-chinh-khan-cap, hai-lop-email, quyen-tien, thung-rac) 18/18 đạt, kèm bước kiểm bất biến cuối, thoát 0. Kịch bản Chrome: đổi tên 4/4; Quản lý tài khoản (nhãn quyền, vai) đạt; Hướng dẫn bản chép đợt E 8/8.

Người kiểm độc lập: lượt 1 «chưa đạt» vì hai chuỗi còn chữ cũ nằm ngoài vùng máy quét (câu 403 khoá bản dùng thử, đuôi nhật ký khi duyệt phiếu đăng ký) — đã sửa, có bài kiểm đỏ trước, xanh sau; chấp nhận cả sáu quyết định (1)–(6) ở mục cuối. Lượt 2 (phần sửa, lần nhập bản chính, migration 0200, trên `2905bb6a6`): **đạt về kỹ thuật** cho toàn bộ việc — migration 0200 đúng một câu, số không trùng nhánh hay bản làm việc nào, không bài nào khác ghim tên cũ, bài 0024 không bị nới; kèm điều kiện: 0200 trái điều «không sửa cơ sở dữ liệu» của đặc tả nên **chủ duyệt hoặc bác riêng trước khi nhập** (mục 1).

## 4. Chưa kiểm, còn nợ
- Chưa thử trên iPhone thật.
- Kịch bản Chrome «Dữ liệu đã xoá» (`docs/evidence/2026-12-01-thung-rac/kich-ban/thung-rac-smoke.mjs`) đỏ bước 1–6 («không thấy nút Xoá» ở khổ 390), đỏ y hệt trên bản 3.70 chưa đổi tên: hỏng từ trước, cần sửa riêng.
- Dữ liệu đã lưu không đổi theo đặc tả: nhật ký đã ghi, tin đã gửi, lời dặn và ngữ cảnh Trợ lý chủ đã lưu (nếu có nhắc «Toàn quyền», Trợ lý có thể còn đọc chữ cũ). Câu báo trong trigger migration 0147 giữ nguyên (máy chủ dịch sang câu riêng).
- Còn chữ cũ ở chỗ người dùng không thấy: hai bảng nội bộ `src/shared/bang-su-kien-van-chuyen.ts`, `src/shared/lan-gui-no.ts`; mô tả luật ở `scripts/audit-checks.mjs` (đi vào thư soát tiền buổi sáng gửi chủ khi có vi phạm); tài liệu, ADR, đặc tả cũ.
- Máy quét chữ không xem tệp nằm thẳng trong `src/`; mở rộng sẽ bắt thêm hai chữ cũ của lần đổi tên trước ở `src/index.ts` («vai», «Loại đối tác») — đề xuất việc riêng.
- Nhỏ: máy chặn không bắt kiểu viết lẫn hoa như «TOÀN Quyền»; Hướng dẫn Kế toán bỏ câu nhắc lại «Bạn không duyệt được yêu cầu của chính mình.» (ý còn ở hai chỗ khác).
- Nhánh khác đang làm dở mà thêm chữ «Toàn quyền» vào giao diện sẽ đỏ khi nhập sau bản này: đổi theo tên mới.

## 5. Phát hành
- **Cần triển khai; CÓ migration 0200** (một ô tên của quyền cao nhất, xem mục 1). Số 3.71 là số kế tiếp hôm nay; nhánh nào nhập trước giữ 3.71.
- **Chủ quyết trước khi nhập:** duyệt 0200 thì giữ nguyên nhánh; bác thì bỏ lần lưu `86d8d3a7d` và làm phương án B (cho riêng quyền cao nhất được lệch trong `src/roles-schema.test.ts`, ghi lý do). Lệnh `wrangler d1 migrations apply` áp mọi migration chưa áp, nên nhánh đã nhập thì 0200 đi cùng lượt áp của `npm run trien-khai`.
- Lệnh nhập vào bản chính và lệnh triển khai do phiên điều phối đưa theo thứ tự nhập. Lúc chạy `npm run trien-khai`, máy hỏi lại trước khi áp migration 0200: đó là lúc chủ duyệt.

---
Quyết định AI tự đưa ra (chủ bác được): (1) hai bảng nội bộ giữ chữ cũ; (2) mục nhật ký bản 1.x «Quyền "Super Admin" đổi tên thành "Toàn quyền"» viết thành «đổi sang tên tiếng Việt», đúng sự thật mà không hiện tên cũ; (3) 16 mục nhật ký cũ vượt 160 ký tự sau đổi tên được rút vài chữ, không nới trần; (4) mẫu dò «không lộ vai ẩn» giữ chữ cũ, thêm chữ mới; (5) trần trang Đơn hàng giữ nguyên (124.973 → 125.011 byte, trần 125.420); (6) ba nhóm Hướng dẫn Bán hàng, Kế toán, Quản trị rút chữ thừa để «Phần chung + một nhóm» vẫn đọc trong 30 phút, không nới trần; (7) migration 0200 theo luật hết giờ (mục 1).
Số đo gói: mọi trang tăng đúng 19 byte × số lần tên xuất hiện, trừ trang «Phiên bản» (thêm mục 3.71), trang Hướng dẫn (đã rút chữ) và hai trang lệch 2 byte do bộ nén đặt lại tên biến (tắt đặt lại tên biến thì khớp đúng).
