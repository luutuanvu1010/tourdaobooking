# Đổi tên quyền «Toàn quyền» thành «Quản trị hệ thống»

> Đặc tả ngắn, **chủ duyệt 2026-12-06** («Duyệt đặc tả đổi tên»). Chủ chọn tên ngày 2026-12-05, nguyên văn: «Đồng ý cả 3 nhưng thêm lưu ý, Đổi chữ Toàn quyền thành Quản trị hệ thống để tế nhị hơn». Thi công ở một phiên mới, từ bản chính.

## 1. Việc gì, cho ai, vì sao
Quyền cao nhất của Nền tảng (mã nội bộ `SUPER_ADMIN`) đang hiện cho người dùng là «Toàn quyền». Chủ muốn một tên tế nhị hơn. Việc này chỉ đổi **chữ người dùng nhìn thấy**; ai làm được gì vẫn giữ nguyên.

## 2. Xong khi
- Người giữ quyền cao nhất mở màn sửa tài khoản của mình: nhãn quyền ghi «Quản trị hệ thống», không còn «Toàn quyền».
- Câu báo từ chối có nhắc quyền này đổi theo, ví dụ «Chỉ Toàn quyền được xoá nhiều đơn một lượt.» thành «Chỉ Quản trị hệ thống được xoá nhiều đơn một lượt.».
- Hướng dẫn, Trợ lý, bảng tham chiếu và trang «Phiên bản» dùng tên mới.
- Người không giữ quyền cao nhất vẫn thấy tài khoản của chủ là đúng chữ «Quản trị» (vai ẩn, ADR-0042). Bài kiểm so **trọn nhãn**, không dò chữ «Quản trị» nằm trong chuỗi, vì tên mới cũng bắt đầu bằng «Quản trị».
- Bảng quyền không đổi một ô: bài ghim bảng quyền vẫn xanh mà không phải sửa.
- Đưa lại chữ «Toàn quyền» (chữ T viết hoa, hoặc viết hoa cả cụm) vào chữ giao diện thì `npm test` đỏ. Chữ thường theo nghĩa thông thường («toàn quyền quyết định») không bị chặn.

## 3. Không làm lần này
Không đổi mã `SUPER_ADMIN`, không đổi quyền nào, không đổi tên «Quản trị». Không sửa cơ sở dữ liệu: cột tên loại quyền trong cơ sở dữ liệu vẫn ghi chữ cũ, vì không màn, view hay kịch bản nào đọc cột đó (đã tra `src/`, `web/`, `scripts/`, view trong `migrations/`), nên không cần migration. Không sửa nhật ký đã ghi, ADR, đặc tả cũ, CLAUDE.md, `docs/SYSTEM-DESIGN.md`, chú thích trong mã, tên bài kiểm.

## 4. Loại việc và điều chủ duyệt cùng trang này
- [x] **Việc lớn** (sửa nhãn ở `src/shared/permissions.ts`, phải triển khai) ⇒ có người kiểm độc lập. Không migration.
- Cỡ việc: khoảng 700–800 dòng chữ hiện ra, ở khoảng 250 tệp (`web/`, `public/`, `src/shared/`, `src/modules/`), cộng câu mong đợi trong bài kiểm và e2e.
- **Nới trần dung lượng trang.** Tên mới dài hơn khoảng 17 byte mỗi lần xuất hiện trong mã đã nén, mà trang «Đơn hàng» đang đúng bằng trần. **Duyệt trang này là duyệt luôn việc nới trần các trang, mỗi trang đúng bằng số byte tăng do đổi tên**; số đo từng trang ghi ở báo cáo kết quả.
- Cần ADR: không (xem mục 6).
- Kernel 18: không đổi hành vi; dòng 4 (quyền) chỉ đổi nhãn, bản đồ quyền giữ nguyên; tờ khai không phải sửa.

## 5. Câu hỏi cho chủ
Không còn. Duyệt cả trang là đủ để làm.

## 6. Điều AI tự quyết (chủ bác được)
- **Không viết ADR mới.** ADR-0167 Đ3 cho đổi tên khi chủ đã chọn, và tên sống ở bảng tham chiếu. «Nhà cung cấp» và «Trả lúc check-in» đã đổi tên theo cùng cách. Câu «Toàn quyền» ở ADR-0018 điều 4 là lịch sử, không sửa. Chủ muốn có ADR thì tôi viết một trang.
- **Trang «Phiên bản» đổi cả các bản cũ sang tên mới**, vì trang đó hiện cho mọi nhân viên và mục đích của việc là tế nhị. Bộ quét chữ chừa tệp nhật ký thay đổi, nên người thi công đổi bằng tay và người kiểm soát lại.
- **Máy chặn:** thêm «Toàn quyền» vào danh sách chữ đã loại (`TU_DA_LOAI`, phân biệt hoa thường). Mục khái niệm ở bảng tham chiếu đổi tên, ghi «Toàn quyền» vào ô chữ đã loại, và ghi nguyên văn lời chủ ở đầu trang này cùng ngày 2026-12-05.
- Ba tệp máy sinh (`src/shared/tro-ly-cau-truc.ts`, `src/shared/so-do-trang.ts`, `docs/BANG-THAM-CHIEU.md`) sinh lại bằng lệnh của dự án, không sửa tay. Riêng `src/shared/bang-tham-chieu-viec.ts` sửa bằng công cụ sửa tệp, vì hàng rào chặn sửa tệp này bằng dòng lệnh.
- **Trình tự:** làm khi ít nhánh đang mở (hiện khoảng 39 bản làm việc riêng), sau khi nhánh xoá nhiều đơn và nhánh Phần 3 đã nhập. Chỉ đổi chữ hiện ra, để ít đụng các nhánh khác.
- Câu báo trong trigger cơ sở dữ liệu (migration 0147) giữ nguyên: máy chủ đã dịch mã lỗi sang câu riêng (`src/modules/van-chuyen/rules.ts`), câu thô không hiện ra.

## Đối chiếu
Oracle: mã vai cố định, nhãn hiển thị đổi được mà không đụng luật quyền. MWG: một nguồn tên, chặn tại nguồn. Chọn: đổi nhãn ở một nơi (nhãn quyền và bảng tham chiếu), máy chặn chữ cũ; không thêm bảng hay cấu hình mới, đúng quy mô Tour Đảo.

## Bổ sung sau duyệt
- **2026-12-06, tối: bản này có migration 0200.** Mục 3 («Không sửa cơ sở dữ liệu… nên không cần migration») và mục 4 («Không migration») sót bài `src/roles-schema.test.ts` (ADR-0018 điều 2): tên quyền lưu trong cơ sở dữ liệu phải trùng nhãn trong mã. Chủ chọn phương án A, nguyên văn: «Chọn A, duyệt migration 0200» (gõ ở phiên xoá nhiều đơn) và «Duyệt cả hai, chọn A» (gõ ở phiên điều phối; câu thứ nhất trong «cả hai» là «Duyệt migration 0200 đổi nhãn «Quản trị hệ thống» trong cơ sở dữ liệu (chọn A); cho phép xây trên HC-5.19, có ghi lý do»). Vì vậy bản 3.71 có thêm migration 0200, chỉ đổi một ô là tên của quyền cao nhất trong bảng danh mục quyền; phần còn lại của mục 3 giữ nguyên. Xây trên lỗ đang hở: HC-5.19 (khoá `xay_tren_cho_phep_migration_0200` ở `docs/quyen-hoan.json`). Chi tiết và cách hoàn tác: báo cáo kết quả `2026-12-06-doi-ten-toan-quyen-ket-qua.md` mục 1.
