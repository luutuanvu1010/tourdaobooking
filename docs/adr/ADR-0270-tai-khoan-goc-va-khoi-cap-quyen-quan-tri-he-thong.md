# ADR-0270 — Tài khoản gốc không ai gỡ được quyền, và lệnh cấp quyền Quản trị hệ thống

- **Trạng thái:** **proposed** 2026-12-14 — AI soạn theo lời chủ dự án gõ trong khung trò chuyện của phiên thi công. Lời giao, nguyên văn: *«Thêm vào bảng điều khiển của Quản trị hệ thống việc cấp quyền ngang mức Quản trị hệ thống cho tài khoản khác, tuy nhiên có 1 hạn chế là không ai có quyền tước bỏ quyền quản trị hệ thống của 0989929373»*. Lời trả lời ba điều AI tự quyết trong đặc tả, nguyên văn: *«1- ok . 2- ngoại trừ tôi ( 0989929373), 3- có nút đổi tài khoản gốc, đồng thời loại trừ tôi»*. Sau khi AI tự đối chiếu với cấu trúc quyền và triết lý Oracle và nêu ba chỗ lệch, chủ gõ: *«sửa cả ba, đồng thời tóm tắt dễ hiểu giúp tôi nhé»* (bản này đã sửa cả ba). Cách AI hiểu điều 2 và 3 ghi ở Đ3; chờ chủ gõ «Duyệt ADR-0270» hoặc sửa.
- **Đặc tả:** `docs/superpowers/specs/2026-12-14-cap-quyen-quan-tri-he-thong-va-tai-khoan-goc.md`.
- **Loại:** việc lớn (quyền: luật cứng mới; dữ liệu: một bảng chỉ-thêm cùng trigger). **Cửa:** hai chiều (chỉ thêm; bỏ thì gỡ trigger bằng một migration mới, bảng để nguyên).
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt:** 1.
- **Dựa trên:** ADR-0014 điều 8 (ô `admin.manage.superadmin`); ADR-0018 LC-4 (chỉ Quản trị hệ thống cấp mức Quản trị trở lên) và điều 3 (vai trò sinh quyền mặc định, chỉnh riêng có lý do); ADR-0042 (vai ẩn); ADR-0038 (thao tác im lặng); ADR-0238 Phần 2 (xoá tài khoản); ADR-0240 (khuôn bảng chính sách chỉ-thêm có mốc hiệu lực).
- **Sửa ADR cũ — một điều:** **ADR-0014 điều 2** nói Quản trị hệ thống làm được MỌI thao tác, không ngoại lệ. Quyết định này tạo ngoại lệ đầu tiên, và chỉ một: với TÀI KHOẢN GỐC, không Quản trị hệ thống nào (trừ chính nó, và chỉ bằng lệnh chuyển ở Đ3) gỡ được quyền Quản trị hệ thống, ngưng hay xoá. Bảng quyền `MATRIX` không đổi ô nào (cột Quản trị hệ thống vẫn `any` ở mọi thao tác): ngoại lệ là luật trên ĐỐI TƯỢNG (tài khoản gốc), cùng loại với «còn ít nhất một Quản trị hệ thống đang hoạt động», không phải ô quyền. Ngoài ra thêm một hành động vào danh sách thao tác im lặng của ADR-0038 (`root_account_changed`): chỉ siết việc xem.
- **Kernel 18:** chạm dòng 4 (Quyền và phạm vi dữ liệu), dòng 7 (Lệnh và kiểm luật) và dòng 12 (Nhật ký thao tác); tờ khai không đổi nghĩa.

## Bối cảnh (đọc mã ngày 14/12/2026)

Quản trị hệ thống đã cấp và gỡ được quyền Quản trị hệ thống của tài khoản khác, nhưng chỉ bằng cách mở từng tài khoản ở màn Quản lý tài khoản rồi gán vai trò IT hoặc tích ở «Chỉnh riêng cho người này». Luật giữ duy nhất là «còn ít nhất một Quản trị hệ thống đang hoạt động» và «không tự đổi quyền của mình». Vì vậy hai Quản trị hệ thống gỡ được quyền của nhau, kể cả của chủ dự án.

## Quyết định

**Đ1 — Tài khoản gốc.** Nền tảng có đúng một tài khoản gốc tại mỗi thời điểm, ghi theo MÃ TÀI KHOẢN (đổi số điện thoại đăng nhập vẫn được giữ) ở bảng CHỈ-THÊM `stf_tai_khoan_goc`: mỗi lần chuyển gốc là một dòng mới có mốc hiệu lực và người chuyển; dòng cũ không sửa, không xoá; gốc hiện tại là dòng mốc lớn nhất (view `v_stf_tai_khoan_goc`). Lịch sử «ai từng là gốc» nằm ngay trong bảng. Migration gieo tài khoản đang đăng nhập bằng số 0989929373, với điều kiện nó đang hoạt động và đang giữ Quản trị hệ thống. Không ai, kể cả Quản trị hệ thống khác, làm được ba việc với tài khoản gốc: gỡ quyền Quản trị hệ thống (qua đổi quyền hay đổi vai trò), ngưng, xoá. Luật nằm ở hai lớp: máy chủ kiểm trước bằng hàm thuần và trả 409 `tai_khoan_goc` với một câu duy nhất; cơ sở dữ liệu có trigger `goc_*` chặn mọi đường ghi của Nền tảng. Máy chưa có dòng gốc (máy thử) thì không ai là gốc.

**Đ2 — Một lệnh «cấp / gỡ quyền Quản trị hệ thống»** (`POST /api/staff/:id/quan-tri-he-thong`, chỉ Quản trị hệ thống gọi được). Màn hình chỉ phát lệnh; máy chủ tự đọc trạng thái của tài khoản rồi gọi đúng hàm xử lý của cửa đổi vai trò hoặc cửa đổi quyền đang có, nên mọi luật cũ, phiên đăng nhập, lớp hai và nhật ký chạy nguyên, không chép lại, không có đường ghi thứ hai. Tài khoản đã gán vai trò nhận một dòng «Cộng thêm» kèm lý do (ADR-0018 điều 3); tài khoản kiểu cũ nhận thêm mã quyền. Chỉ cấp cho tài khoản nội bộ đang hoạt động. Người có quyền nhờ vai trò IT thì lệnh gỡ trả 409 chỉ sang màn sửa tài khoản (đổi vai trò là việc của màn đó). Người được cấp ngang mức thật: cấp tiếp và gỡ quyền của người khác được, trừ tài khoản gốc. Không thêm mã quyền, không đổi ô nào của bảng quyền. Giao diện: khối «Quản trị hệ thống» ở màn Quản lý tài khoản (nhóm Thiết lập), chỉ Quản trị hệ thống thấy: danh sách người giữ quyền, dòng gốc mang nhãn «Tài khoản gốc», nút «Cấp quyền», nút «Gỡ quyền» ở từng dòng trừ dòng gốc và dòng của chính mình.

**Đ3 — Chuyển tài khoản gốc (cách AI hiểu lời chủ «ngoại trừ tôi» và «có nút đổi tài khoản gốc, đồng thời loại trừ tôi»).** Chỉ CHÍNH tài khoản gốc thấy và bấm được nút «Chuyển tài khoản gốc» (`POST /api/staff/tai-khoan-goc`): chọn một Quản trị hệ thống khác đang hoạt động làm gốc thay mình. Đây là cách duy nhất để tài khoản gốc thôi được giữ: sau khi chuyển, tài khoản cũ vẫn là Quản trị hệ thống nhưng gỡ được như mọi người, tài khoản mới được giữ. Tài khoản gốc không tự gỡ quyền hay tự ngưng trực tiếp (luật «không tự đổi quyền của mình» có sẵn áp cho mọi người). Cơ sở dữ liệu kiểm lại: người chuyển phải là gốc hiện tại; người nhận phải khác gốc, đang hoạt động, đang giữ quyền, không ở dữ liệu đã xoá. Nhật ký ghi «Chuyển tài khoản gốc» (người làm, người nhận, lúc nào; không chi tiết) trong cùng lô, là thao tác im lặng (chỉ Quản trị hệ thống đọc).

## Đối chiếu

- **Oracle.** Nguyên tắc 2 (mọi kênh chỉ phát lệnh; đơn vị là lần đổi trạng thái hợp lệ) ⇒ cấp, gỡ, chuyển gốc đều là lệnh có nghĩa ở máy chủ; màn hình không tự ghép thân đổi quyền, trợ lý AI hay kênh khác về sau gọi cùng lệnh. Nguyên tắc 3 (luật phải luôn đúng đặt sát dữ liệu) ⇒ trigger, không chỉ kiểm ở máy chủ. Nguyên tắc 4 (ai × thao tác × phạm vi dữ liệu) ⇒ «ai gọi được» do ô quyền có sẵn quyết; «trên tài khoản nào» là luật trên đối tượng. Nguyên tắc 5 (điều hay đổi là dữ liệu có ngày hiệu lực) ⇒ bảng gốc chỉ-thêm có mốc, không ghi đè.
- **MWG.** Quyền do máy chủ quyết, người đứng đầu luôn giữ chìa khoá (T5); một sự thật một nơi (T1) ⇒ «ai là gốc» ghi ở một bảng, mã chỉ đọc.
- **Chỗ chọn khác Oracle, có chủ ý.** Oracle ưu tiên cấp quyền qua vai trò; ở đây người được cấp nhận quyền bằng dòng chỉnh riêng có lý do. Luật của ta cho phép (ADR-0018 điều 3) và số người giữ quyền này rất ít; khi số người tăng thì nên lập một vai trò riêng mang quyền này.
- **Hợp quy mô Tour Đảo:** một tài khoản gốc, một nút chuyển; không dựng «hai người cùng duyệt» hay thời gian chờ.

## Hệ quả

- Một tài khoản không ai gỡ được là tập trung quyền vào một người: đây là lựa chọn của chủ dự án. Tài khoản gốc mất mã PIN thì vẫn theo đường «Quên mã PIN» chung; ADR này không thêm đường cứu riêng. Mất hẳn đường đăng nhập thì chỉ sửa được bằng một migration mới.
- Nếu tài khoản gốc chuyển nhầm, chỉ người giữ tài khoản gốc mới chuyển lại được.
- Bất biến dữ liệu mới `R-STF-GOC-1`; dòng mới ở `docs/SO-HANG-RAO.md`.
- **Phải kiểm sau khi áp migration trên bản chạy thật.** Câu gieo im lặng: nếu lúc áp, tài khoản mang số của chủ dự án đang ngưng, không giữ Quản trị hệ thống hoặc đã xoá, bảng gốc sẽ RỖNG, không ai được giữ, và không ai tự phong gốc được qua Nền tảng (lệnh chuyển chỉ nhận người đang là gốc). `R-STF-GOC-1` không báo bảng rỗng. Vì vậy sau khi triển khai, chủ mở Quản lý tài khoản xem dòng của mình có nhãn «Tài khoản gốc»; không có thì phải gieo bằng một migration mới.
- Trigger chặn mọi đường ghi của Nền tảng. SQL chạy tay trên cơ sở dữ liệu (đổi mã của dòng quyền, `INSERT OR REPLACE`, gỡ trigger) không phải đối tượng của luật này.

## Không làm

Không cấp cho tài khoản bên ngoài. Không đổi cách cấp ở màn sửa tài khoản. Không lập vai trò mới. Không bảo vệ mã PIN, số điện thoại hay việc khoá đăng nhập do nhập sai.
