# ADR-0274 — Ô «Khách thanh toán trước» cho văn phòng ở màn Tạo đơn: số khai khi nháp, thành khoản thu tiền mặt lúc xác nhận

- **Trạng thái:** **accepted** 2026-12-17 — chủ dự án gõ trực tiếp trong khung trò chuyện của phiên thi công, nguyên văn: *«1- Duyệt ADR-0274, 2- đồng ý theo khuyến nghị, 3- không hiểu»* (câu 2: Thực tập cũng có ô; câu 3: chủ chưa hiểu điều chưa chắc thứ nhất bên dưới, người soạn giải thích lại, Đ2 giữ nguyên). Trước đó: proposed cùng ngày, AI soạn, không tự duyệt (Hiến pháp N3).
- **Đặc tả:** `docs/superpowers/specs/2026-12-15-o-thanh-toan-truoc-cho-van-phong.md`. Chủ 17/12 trả lời ba câu của đặc tả, nguyên văn: *«1- Tiền vào sổ lúc xác nhận đơn, 2- Tôi thu tiền mặt, (vì công ty không thu giùm đối tác nữa nên không thể có ô chuyển vào tài khoản công ty) , 2- Khách thanh toán trước»*. Lời trả lời đặc tả không phải lời duyệt ADR này.
- **Loại:** việc lớn (tiền). Không migration, không đổi bản đồ quyền. Người kiểm độc lập sau thi công. **Cửa:** hai chiều — gỡ mã là về như cũ; số đã khai trên nháp vẫn thành khoản thu khi xác nhận.
- **Số quyết định chạm tiền trong lượt duyệt:** 3 (Đ1, Đ2, Đ3).
- **Sửa một phần:** ADR-0135 Đ8 (màn Tạo đơn không có ô trả trước) — trả lại MỘT ô số tiền; ba ô cũ («Hình thức», «Người thu tiền») và bước ghi thu sau khi lưu KHÔNG trở lại. ADR-0159 Đ1 mục 1 (người không giữ quyền Đối tác gửi số khai > 0 ⇒ 403) — nay lưu được như số «Khách thanh toán trước».
- **Giữ:** ADR-0135 Đ7 (nháp không ghi thu; QR chỉ cho đơn đã xác nhận); ADR-0159, ADR-0197, ADR-0236 (ô, dấu và công tắc của Đối tác nguyên vẹn); ADR-0089 đ7 (chặn khai lại khi cọc đơn huỷ để lập lại còn giữ) áp cho cả văn phòng.
- **Kernel 18:** dòng tiền và dòng dấu vết; tờ khai không đổi.
- **Xây trên lỗ đang hở:** không.

## Bối cảnh
ADR-0135 Đ8 (19/10) bỏ ô «Thanh toán trước» vì ô cũ ghi khoản thu ngay khi lưu nháp, trái luật «nháp không ghi thu» (Đ7): đơn nháp bị huỷ vì hết vé sẽ còn giữ tiền khách. Từ đó văn phòng phải lưu, xác nhận, rồi mới «Nhập khoản thu». ADR-0135 từng bác phương án «giữ ô, ghi sau xác nhận» vì sợ người lập tưởng đã ghi. Ngày 3/11, ADR-0159 làm đúng phương án đó cho Đối tác (số khai, chữ «chờ xác nhận», sinh khoản thu trong lô xác nhận) và chạy thật đến nay. Chủ 15/12 yêu cầu thêm lại ô cho văn phòng.

## Quyết định
1. **Đ1 — Ô và người dùng.** Màn Tạo đơn của tài khoản KHÔNG giữ quyền Đối tác luôn có ô «Khách thanh toán trước (₫)» (không theo công tắc ADR-0236). Số gõ vào lưu ở cột sẵn có `orders.declared_deposit` như một **số khai**: nháp không có dòng sổ nào. Gửi 0 là xoá số. Không vượt tổng đơn (máy chủ 409, trigger sẵn có). Khoá khi đơn rời nháp hoặc đang chờ xác nhận (trigger sẵn có). Ô ẩn khi đơn chọn «Trả lúc check-in». Tài khoản giữ quyền Đối tác (kể cả tài khoản lai) giữ nguyên ô «Khách đặt cọc cho đối tác». [chủ: câu 1, câu 3]
2. **Đ2 — Chỉ tiền mặt, người lập thu.** Không có lựa chọn hình thức hay người thu. Khoản sinh ra luôn là tiền mặt, người thu và người ghi là **người lập** (vai `STAFF`), dù ai bấm xác nhận. Khách chuyển khoản thì dùng «Nhập khoản thu» sau khi xác nhận. [chủ: câu 2]
3. **Đ3 — Lúc xác nhận.** Mọi đường xác nhận (cùng một hàm `cocChoXacNhan`) sinh ĐÚNG MỘT khoản thu trong **cùng lô** với câu xác nhận: thua khoá hay rơi lô thì không có khoản nào. Người lập HIỆN không giữ quyền Đối tác ⇒ khoản thu **thường**, ghi chú «Khách thanh toán trước», KHÔNG mang dấu khoản khai của đối tác: sổ, công nợ, mở vé coi nó y như người lập tự bấm «Nhập khoản thu → tiền mặt, tôi thu» ngay sau khi xác nhận. Nhật ký `payment_recorded` ghi «Khách thanh toán trước <số> · <mã đơn>» và người bấm. [người soạn]

## Đối chiếu
- **Oracle / Hiến chương 1.2, 5.12:** tiền chỉ vào sổ qua một lệnh, cùng lô với dấu vết ⇒ số khai rồi sinh khoản thu lúc xác nhận là đúng; ghi thu lên nháp (phương án 1-b của đặc tả) thì trái, chủ đã không chọn.
- **MWG T1 / Hiến chương 5.4:** mỗi số tiền một hàm ⇒ dùng lại `cauLanThu` và cổng `cocChoXacNhan`, không viết đường ghi thu thứ hai; trình duyệt chỉ xem trước «Khách còn phải trả».
- **Đúng quy mô:** không thêm cột, bảng, công tắc hay ô quyền; lỗi thật nó chặn là «quên nhập khoản thu sau khi xác nhận».

## Phương án bị bác
- **Ghi thu ngay khi lưu nháp:** đảo Đ7, mở lại cảnh nháp bị huỷ còn giữ tiền.
- **Thêm lựa chọn «Chuyển khoản vào tài khoản Công ty»:** chủ bác (câu 2); cũng cần thêm cột.
- **Dùng chung dấu khoản khai của đối tác:** vé của đơn văn phòng sẽ bị khoá tới khi nhân viên nộp tiền, và khoản thu hiện tên «Khách đặt cọc cho đối tác» — sai nghĩa với văn phòng.

## Hệ quả
- Bất biến `R-BIL-DC2` nhận thêm bằng chứng thứ hai: dòng nhật ký «Khách thanh toán trước …» của đơn (khoản thu thường thì Kế toán sửa được, nên không ghim theo ghi chú khoản đang sống).
- Chi tiết đơn thêm cờ `declaredDepositCuaDoiTac` để trang đơn gọi đúng tên số khai; chỉ chọn tên, không phải điều kiện cho phép.
- **Đổi hành vi hẹp:** tài khoản đã thôi quyền Đối tác mà còn nháp có số khai — khi xác nhận nay sinh khoản thu thường (trước là khoản mang dấu). Quyết theo quyền HIỆN HÀNH của người lập, cùng cách các luật khác của đơn đối tác.
- Lệnh chuyển cọc của Kế toán vào một đơn văn phòng đã có khoản «Khách thanh toán trước» KHÔNG bị chặn như đơn có khoản khai của đối tác; Kế toán tự xét (dựa vào kỷ luật).
- Tên mới «Khách thanh toán trước» vào bảng từ (nguồn `src/shared/bang-tham-chieu-khai-niem.ts`).

## Điều chưa chắc
- Lý do chủ nêu ở câu 2 nói về đối tác («công ty không thu giùm đối tác nữa»); người soạn hiểu kết luận là «chỉ tiền mặt, người lập thu» cho ô của văn phòng. Nếu chủ muốn văn phòng ghi được cả chuyển khoản ngay lúc lập đơn thì cần ADR sửa Đ2.
- Tài khoản Thực tập lập được đơn nên cũng có ô (người kiểm độc lập 17/12, ghi nhận G1): khoản thu khi xác nhận ghi tên hồ sơ của Thực tập. Đúng chữ Đ1 «tài khoản không giữ quyền Đối tác»; chủ muốn loại Thực tập thì nói.
- Người kiểm độc lập 17/12: không có phát hiện chặn; các chỗ chữ còn gọi nhầm tên của đối tác đã sửa cùng lượt. Chưa chạy bộ thử API (`test:e2e`) vì bản sửa riêng không có tệp bí mật thử.
- Đơn Trả sau do văn phòng lập cho đối tác: ô vẫn hiện, khoản thu sinh ra như «Nhập khoản thu» thường. Chưa có ca thật để xét riêng.
