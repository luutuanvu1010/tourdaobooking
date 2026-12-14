# ADR-0270 — Tài khoản gốc không ai gỡ được quyền, và khối cấp quyền Quản trị hệ thống

- **Trạng thái:** **proposed** 2026-12-14 — AI soạn theo lời chủ dự án gõ trong khung trò chuyện của phiên thi công. Lời giao, nguyên văn: *«Thêm vào bảng điều khiển của Quản trị hệ thống việc cấp quyền ngang mức Quản trị hệ thống cho tài khoản khác, tuy nhiên có 1 hạn chế là không ai có quyền tước bỏ quyền quản trị hệ thống của 0989929373»*. Lời trả lời ba điều AI tự quyết trong đặc tả, nguyên văn: *«1- ok . 2- ngoại trừ tôi ( 0989929373), 3- có nút đổi tài khoản gốc, đồng thời loại trừ tôi»*. Cách AI hiểu điều 2 và 3 ghi ở Đ3; chờ chủ gõ «Duyệt ADR-0270» hoặc sửa.
- **Đặc tả:** `docs/superpowers/specs/2026-12-14-cap-quyen-quan-tri-he-thong-va-tai-khoan-goc.md`.
- **Loại:** việc lớn (quyền: luật cứng mới; dữ liệu: một bảng một dòng cùng trigger). **Cửa:** hai chiều (chỉ thêm; bỏ thì gỡ trigger và dòng gốc bằng một migration mới).
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt:** 1.
- **Dựa trên:** ADR-0014 điều 2, 8 (mã quyền `SUPER_ADMIN`, ô `admin.manage.superadmin`); ADR-0018 LC-4 (chỉ Quản trị hệ thống cấp mức Quản trị trở lên); ADR-0042 (vai ẩn); ADR-0038 (thao tác im lặng); ADR-0238 Phần 2 (xoá tài khoản).
- **Sửa ADR cũ:** không đổi chữ nào. Thêm một hành động vào danh sách thao tác im lặng của ADR-0038 (`root_account_changed`): chỉ siết việc xem.
- **Kernel 18:** chạm dòng 4 (Quyền và phạm vi dữ liệu) và dòng 12 (Nhật ký thao tác); tờ khai không đổi nghĩa.

## Bối cảnh (đọc mã ngày 14/12/2026)

Quản trị hệ thống đã cấp và gỡ được quyền Quản trị hệ thống của tài khoản khác, nhưng chỉ bằng cách mở từng tài khoản ở màn Quản lý tài khoản rồi gán vai trò IT hoặc tích ở «Chỉnh riêng cho người này». Luật giữ duy nhất là «còn ít nhất một Quản trị hệ thống đang hoạt động» và «không tự đổi quyền của mình». Vì vậy hai Quản trị hệ thống gỡ được quyền của nhau, kể cả của chủ dự án.

## Quyết định

**Đ1 — Tài khoản gốc.** Nền tảng có đúng một tài khoản gốc, ghi ở bảng một dòng `stf_tai_khoan_goc` theo MÃ TÀI KHOẢN (đổi số điện thoại đăng nhập vẫn được giữ). Migration gieo tài khoản đang đăng nhập bằng số 0989929373, với điều kiện nó đang hoạt động và đang giữ Quản trị hệ thống. Không ai, kể cả Quản trị hệ thống khác, làm được ba việc với tài khoản gốc: gỡ quyền Quản trị hệ thống (qua đổi quyền hay đổi vai trò), ngưng, xoá. Luật nằm ở hai lớp: máy chủ kiểm trước bằng hàm thuần và trả 409 `tai_khoan_goc` với một câu duy nhất; cơ sở dữ liệu có trigger `goc_*` chặn mọi đường ghi. Máy chưa có dòng gốc (máy thử) thì không ai là gốc.

**Đ2 — Khối «Quản trị hệ thống»** ở màn Quản lý tài khoản (nhóm Thiết lập), chỉ Quản trị hệ thống thấy: danh sách người đang giữ quyền, dòng gốc mang nhãn «Tài khoản gốc»; nút «Cấp quyền» chọn một tài khoản nội bộ đang hoạt động; nút «Gỡ quyền» ở từng dòng, trừ dòng gốc và dòng của chính mình. Khối KHÔNG có đường ghi riêng: cấp và gỡ đi qua đúng hai cửa đổi vai trò và đổi quyền đang có, nên mọi luật cũ và nhật ký cũ giữ nguyên. Người được cấp ngang mức thật: cấp tiếp và gỡ quyền của người khác được, trừ tài khoản gốc. Không thêm mã quyền, không đổi ô nào của bảng quyền.

**Đ3 — Chuyển tài khoản gốc (cách AI hiểu lời chủ «ngoại trừ tôi» và «có nút đổi tài khoản gốc, đồng thời loại trừ tôi»).** Chỉ CHÍNH tài khoản gốc thấy và bấm được nút «Chuyển tài khoản gốc»: chọn một Quản trị hệ thống khác đang hoạt động làm gốc thay mình. Đây là cách duy nhất để tài khoản gốc thôi được giữ: sau khi chuyển, tài khoản cũ vẫn là Quản trị hệ thống nhưng gỡ được như mọi người, tài khoản mới được giữ. Tài khoản gốc không tự gỡ quyền hay tự ngưng trực tiếp (luật «không tự đổi quyền của mình» có sẵn áp cho mọi người). Cơ sở dữ liệu kiểm lại: người đổi phải là gốc cũ; người nhận phải đang hoạt động, đang giữ quyền, không ở dữ liệu đã xoá. Nhật ký ghi «Chuyển tài khoản gốc» (người làm, người nhận, lúc nào; không chi tiết), là thao tác im lặng (chỉ Quản trị hệ thống đọc).

## Đối chiếu

- **Oracle:** luật phải luôn đúng đặt sát dữ liệu, chặn tại nguồn (nguyên tắc 3) ⇒ trigger, không chỉ kiểm ở máy chủ. Mọi đổi quyền là một lệnh có dấu vết (nguyên tắc 2) ⇒ khối gọi lại lệnh đang có; lệnh chuyển gốc là một lô gồm câu đổi và dòng nhật ký.
- **MWG:** quyền do máy chủ quyết, người đứng đầu luôn giữ chìa khoá (T5); một sự thật một nơi (T1) ⇒ «ai là gốc» ghi ở một bảng, mã chỉ đọc.
- **Hợp quy mô Tour Đảo:** một tài khoản gốc, một nút chuyển; không dựng «hai người cùng duyệt» hay thời gian chờ.

## Hệ quả

- Tài khoản gốc mất mã PIN thì vẫn theo đường «Quên mã PIN» chung; ADR này không thêm đường cứu riêng.
- Nếu tài khoản gốc chuyển nhầm, chỉ tài khoản gốc mới chuyển lại được.
- Bất biến dữ liệu mới `R-STF-GOC-1`; dòng mới ở `docs/SO-HANG-RAO.md`.
- **Phải kiểm sau khi áp migration trên bản chạy thật.** Câu gieo im lặng: nếu lúc áp, tài khoản mang số của chủ dự án đang ngưng, không giữ Quản trị hệ thống hoặc đã xoá, bảng gốc sẽ RỖNG, không ai được giữ, và không ai tự phong gốc được qua Nền tảng (lệnh chuyển chỉ nhận người đang là gốc). `R-STF-GOC-1` không báo bảng rỗng. Vì vậy sau khi triển khai, chủ mở Quản lý tài khoản xem dòng của mình có nhãn «Tài khoản gốc»; không có thì phải gieo bằng một migration mới.
- Trigger chặn mọi đường ghi của Nền tảng. SQL chạy tay trên cơ sở dữ liệu (đổi mã của dòng quyền, `INSERT OR REPLACE`, gỡ trigger) không phải đối tượng của luật này.

## Không làm

Không cấp cho tài khoản bên ngoài. Không đổi cách cấp ở màn sửa tài khoản. Không bảo vệ mã PIN, số điện thoại hay việc khoá đăng nhập do nhập sai.
