# Đặc tả ngắn — Khối cấp quyền Quản trị hệ thống và tài khoản gốc không ai gỡ được

> Ngày 2026-12-14. Trạng thái: **chờ chủ duyệt**. Lời chủ giao (nguyên văn): «Thêm vào bảng điều khiển của Quản trị hệ thống việc cấp quyền ngang mức Quản trị hệ thống cho tài khoản khác, tuy nhiên có 1 hạn chế là không ai có quyền tước bỏ quyền quản trị hệ thống của 0989929373». Khi duyệt, quyết định chép thành ADR-0270 (số kế tiếp sau khi soát mọi nhánh).

## 1. Việc gì, cho ai, vì sao
Hôm nay Quản trị hệ thống đã cấp và gỡ được quyền Quản trị hệ thống cho tài khoản khác, nhưng phải vào màn Nhân viên, mở từng tài khoản rồi gán vai trò IT hoặc tích ở «Chỉnh riêng cho người này» (ô `admin.manage.superadmin`, ADR-0014 điều 2/8, ADR-0018 LC-4). Việc này thêm một khối riêng, dễ thấy, ở Thiết lập › Hệ thống (nơi chủ gọi là «bảng điều khiển của Quản trị hệ thống», như ADR-0228): xem ai đang giữ quyền, cấp cho người khác, gỡ. Đồng thời thêm luật cứng: tài khoản đang đăng nhập bằng số 0989929373 là **tài khoản gốc**, không ai gỡ được quyền Quản trị hệ thống của nó.

## 2. Xong khi (ví dụ nhìn thấy được)
- Quản trị hệ thống mở Thiết lập › Hệ thống › «Quản trị hệ thống», thấy danh sách người đang giữ quyền; dòng của tài khoản gốc ghi «Tài khoản gốc» và không có nút «Gỡ quyền».
- Bấm «Cấp quyền», chọn một tài khoản nội bộ đang hoạt động, xác nhận ⇒ người đó hiện trong danh sách, đăng nhập lại là làm được mọi việc của Quản trị hệ thống, kể cả cấp cho người khác.
- Bấm «Gỡ quyền» ở dòng một người khác (không phải gốc, không phải chính mình) ⇒ người đó rời danh sách. Nhật ký thao tác ghi ai cấp, ai gỡ, lúc nào.
- Một Quản trị hệ thống khác vào màn Nhân viên, thử gỡ quyền, đổi vai trò làm mất quyền, ngưng hoặc xoá tài khoản gốc ⇒ máy chủ từ chối với câu «Đây là tài khoản gốc của Nền tảng. Không ai gỡ được quyền Quản trị hệ thống, ngưng hay xoá tài khoản này.» Sửa thẳng cơ sở dữ liệu bằng lệnh ghi thường cũng bị trigger chặn.
- Quyền: chỉ Quản trị hệ thống thấy khối và gọi được lệnh; Quản trị, Nhân sự và mọi vai khác nhận 403, không thấy khối (ADR-0042: vai ẩn).

## 3. Không làm lần này
- Không đổi cách cấp quyền ở màn Nhân viên (vẫn dùng được); không thêm mã quyền, không đổi ô nào của bảng quyền.
- Không cấp cho tài khoản bên ngoài (Đối tác, Tài xế đối tác): luật «không lai nội bộ và bên ngoài» đang có giữ nguyên.
- Không có nút đổi tài khoản gốc trên giao diện. Muốn đổi thì chủ ra quyết định mới và chạy một lần ghi dữ liệu riêng.
- Không bảo vệ mã PIN hay việc khoá đăng nhập do nhập sai (đó là chuyện khác, tài khoản gốc vẫn theo luật chung).

## 4. Loại việc
- [x] Việc lớn (quyền, dữ liệu) ⇒ có người kiểm độc lập, chỉ đọc. Cần ADR ngắn (ADR-0270): luật cứng mới về quyền. Cửa hai chiều: chỉ thêm một bảng một dòng và trigger; bỏ thì xoá dòng.
- **Kernel 18:** chạm dòng 4 (Quyền và phạm vi dữ liệu) và dòng 12 (Nhật ký thao tác). Không đổi nghĩa tờ khai.
- **Đối chiếu.** Oracle: luật phải luôn đúng đặt sát dữ liệu, chặn tại nguồn, không dựa lòng tin (nguyên tắc 3) ⇒ trigger, không chỉ kiểm ở máy chủ; mọi đổi quyền là một lệnh có dấu vết (nguyên tắc 2) ⇒ khối mới gọi lại đúng lệnh đổi quyền đang có, không viết đường ghi thứ hai. MWG: quyền do máy chủ quyết, người đứng đầu luôn giữ chìa khoá (T5); một sự thật một nơi (T1) ⇒ «ai là tài khoản gốc» ghi ở một bảng, mã chỉ đọc. Hợp quy mô Tour Đảo: một tài khoản gốc, không dựng cơ chế «hai người cùng duyệt».

## 5. Câu hỏi cho chủ
Không có câu nào. Chủ chỉ cần duyệt hoặc bác các điều ở mục 6.

## 6. Điều AI tự quyết (chủ bác được)
1. **Gốc tính theo tài khoản, không theo số.** Migration tìm tài khoản đang dùng số 0989929373 và ghi mã tài khoản đó vào bảng «tài khoản gốc». Sau này đổi số điện thoại đăng nhập thì tài khoản vẫn được bảo vệ. Vì sao: nếu canh theo số, ai đó đổi số của tài khoản là hết bảo vệ.
2. **«Không ai» gồm cả chính chủ tài khoản gốc**, và phủ cả ngưng lẫn xoá tài khoản, vì ngưng hay xoá cũng làm mất quyền.
3. **Cấp bằng cách cộng tay mã quyền** (như tích ở «Chỉnh riêng»), không tự gán vai trò IT; tài khoản chưa có vai trò thì đi đường đổi quyền kiểu cũ. Luật «phải còn ít nhất một Quản trị hệ thống» và «không tự gỡ quyền của mình» giữ nguyên.
4. **Chữ mới** (chưa có trong bảng tham chiếu, sẽ thêm): khái niệm «Tài khoản gốc»; nút «Cấp quyền», «Gỡ quyền»; tên khối «Quản trị hệ thống».
5. **Trên máy thử chưa có số này** thì bảng «tài khoản gốc» để trống, không chặn ai; bài kiểm tự gieo một tài khoản gốc để thử.
6. **Thêm một dòng ở `docs/SO-HANG-RAO.md`** cho trigger sau khi quan sát nó chặn thật, và một bất biến ở bộ kiểm dữ liệu: tài khoản gốc luôn đang hoạt động và đang giữ quyền.

## 7. Việc chủ phải làm sau khi thi công
Nhập bản sửa vào bản chính rồi triển khai (có một migration mới chạy trên dữ liệu thật). Sau đó mở Thiết lập › Hệ thống xem tài khoản của mình có nhãn «Tài khoản gốc».
