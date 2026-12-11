# ADR-0263 — «Quên mã PIN» qua email đăng nhập, và báo trùng email sau khi người đăng ký đã chứng minh hộp thư

- **Trạng thái:** **accepted** 2026-12-10. Chủ dự án gõ trong khung trò chuyện của phiên lập kế hoạch, nguyên văn đúng câu duyệt mẫu: *«Duyệt ADR-0263; cho nới ba rào theo mục Hệ quả; cho phép xây trên HC-5.19, có ghi lý do.»* AI chỉ ghi lại dòng này. Lời cho phép xây trên HC-5.19 chép ở `docs/quyen-hoan.json`, khoá `xay_tren_cho_phep_adr_0263`. Chưa có người kiểm độc lập đọc văn bản trước câu duyệt. Lịch sử: **proposed** 2026-12-10, AI soạn ở phiên lập kế hoạch, không tự duyệt (Hiến pháp N3). Đặc tả đã được chủ duyệt cùng ngày, nguyên văn «1-a, 2-a, 3-a, duyệt đặc tả bản 1» (`docs/superpowers/specs/2026-12-10-quen-ma-pin-va-bao-trung-email.md`; đặc tả tổng và trang ghép: `docs/superpowers/specs/2026-12-10-ra-soat-dang-ky-va-dang-nhap.md`). Lời duyệt đặc tả chưa phải lời duyệt ADR này.
- **Số:** 0263. Kiểm 10/12 trên mọi nhánh cục bộ và nhánh xa: số lớn nhất đang có là 0261; 0262 có phiên giữ chỗ.
- **Loại:** việc lớn (định danh, bí mật đăng nhập, bảng mã mới, hai route công khai mới). **Cửa:** hai chiều. Gỡ hai route và lối trên màn Đăng nhập là về như cũ; bảng mã chỉ chứa băm, có thể bỏ không dùng.
- **Xây trên lỗ đang hở: HC-5.19** (sao lưu, khôi phục thử; `docs/quyen-hoan.json`). Lý do xin xây: migration chỉ thêm một bảng mã chỉ chứa băm (mã sống 10 phút, dòng hết hạn được xoá như `aut_login_email_code`); không đổi dòng nào đã có, không chạm tiền; phần cơ sở dữ liệu đã diễn tập khôi phục đạt 2026-12-03.
- **Thay một phần:** ADR-0206 Đ8, dòng «Dò xem số điện thoại, email nào đã có tài khoản» — thêm đúng một ca: **sau khi người đăng ký nhập đúng mã gửi tới email**, máy được nói email đó đã là email đăng nhập (Đ3). **Mở rộng:** ADR-0016 Đ2b (thêm đường đặt PIN thứ ba bên cạnh văn phòng đặt lại và Face ID); ADR-0259 (dùng email đăng nhập cho việc mới). **Giữ nguyên:** Hiến chương 5.29 (không đổi câu trả lời khi gửi phiếu; cửa mới không cấp phiên, không sinh hồ sơ hay tài khoản); ADR-0016 Đ7 (Toàn quyền giữ PIN và đường khẩn cấp); ADR-0074, ADR-0121 (lớp hai).
- **Kernel 18:** dòng 1 (định danh: đường đặt PIN mới), 4 (hai route công khai), 12 (nhật ký mới), 16 (thư mới). Tờ khai sửa cùng lần lưu thi công; cùng lúc sửa dòng 1 và 14 đang ghi «Google» như đã có (chưa có dòng mã nào).

## Bối cảnh
Quên PIN hôm nay chỉ có hai đường: văn phòng «Gỡ phiên + đặt lại PIN», hoặc tự đặt bằng Face ID nếu đã bật trên đúng máy. Từ 3.91 mọi tài khoản tự thêm được email đăng nhập (ADR-0259), nên đã có một kênh do chính người dùng chứng minh. Ở `/dang-ky`, người đã có tài khoản vẫn điền hết phiếu rồi rơi vào hàng chờ văn phòng mà không biết vì sao, vì ADR-0206 Đ8 cấm mọi lời «đã có tài khoản».

## Quyết định

**Đ1 — Ai dùng được.** Tài khoản đang hoạt động, đã kích hoạt, không ở Thùng rác, có `staff.login_email`, và **không giữ quyền Toàn quyền** (chủ chọn câu 2-a). Mọi ca khác — email lạ, tài khoản ngưng, ở Thùng rác, chưa kích hoạt, Toàn quyền — nhận **cùng câu, cùng mã trạng thái** như ca hợp lệ, không thư nào đi; máy làm cùng số bước đếm để thời gian trả lời không lộ.

**Đ2 — Hai bước, không cấp phiên.**
1. **Gửi mã** (công khai): email + Turnstile. Thiếu khoá Turnstile thì 503 «tạm ngừng», như route xin mã đăng ký. Ca hợp lệ: sinh mã 6 số, lưu băm của mã và băm có khoá của địa chỉ, gắn tài khoản, mục đích riêng; mỗi tài khoản một mã mở, mã mới làm mã cũ hết dùng; gửi thư mẫu riêng.
2. **Đặt PIN** (công khai): email + mã + PIN mới hai lần. Máy nhận khi mã đúng, còn hạn, băm địa chỉ khớp, tài khoản vẫn đủ điều kiện Đ1, PIN mới qua `validateFreshPin`. Một lô: tiêu mã, đổi PIN qua hàm công bố của `staff`, đẩy `credentials_changed_at`, gỡ khoá đăng nhập (`unlockLoginStatements`: số, email, lớp hai), thu hồi máy được tin ở lớp hai, một dòng nhật ký. **Không cấp phiên**: người dùng đăng nhập lại, nên lớp hai và cổng bảo trì áp nguyên vẹn; bài «bốn cửa cấp phiên» giữ bốn.
3. **Trần** (khoá riêng, không chung khoá đăng nhập, lớp hai, đăng ký, email đăng nhập): mã sống 10 phút, 5 lần sai mỗi mã; 3 thư / 15 phút / địa chỉ; 10 lần / 15 phút / địa chỉ mạng; 60 thư / giờ toàn Nền tảng. Mã của việc này không dùng được ở ba việc kia và ngược lại.
4. **Bảo trì:** đang bảo trì thì cả hai bước bị chặn bằng hàm `chanNguoiKhongTaiKhoan` như mọi lệnh ghi của người chưa có tài khoản.
5. **Face ID giữ nguyên** (như tự đổi PIN, ADR-0016 Đ6); không gửi thư «PIN vừa đổi» (thư mã vừa tới chính hộp thư đó).

**Đ3 — Báo trùng email ở bước nhập mã đăng ký.** Sau khi mã đăng ký đúng, xét theo thứ tự: (a) email có phiếu mở → vào lại phiếu; (b) phiếu đã duyệt, tài khoản chưa kích hoạt → bước đặt PIN như hôm nay; (c) email là email đăng nhập của tài khoản đang hoạt động → không mở phiếu, trả câu «Email này đã có tài khoản Tour Đảo.» kèm lối «Đăng nhập», «Quên mã PIN?» và câu «Muốn đăng ký thêm công ty của bạn, hãy liên hệ Tour Đảo.»; (d) của tài khoản ngưng hoặc ở Thùng rác → «Email này gắn với một tài khoản đang ngưng. Hãy liên hệ Tour Đảo.», không mở phiếu; (e) còn lại → như hôm nay. Email chỉ trùng liên hệ trong Danh bạ thì không báo. Email điền sẵn sang trang khác qua `sessionStorage`, không qua địa chỉ trang (khuôn `veDaMo`). `dang-ky` đọc email đăng nhập qua hàm công bố của `staff` chỉ trả trạng thái (không trả mã tài khoản).

**Đ4 — Nhật ký.** Hành động mới nhóm `staff`, nhãn «Đặt lại mã PIN qua email», tài khoản tự đứng tên; không chứa email, mã. Đ3 không ghi nhật ký (người đăng ký không phải tài khoản; ADR-0206 Đ12).

**Đ5 — Màn hình.** Màn Đăng nhập thêm lối «Quên mã PIN?» luôn hiện; trang mới khai ở `PAGES` và `build:web`, có câu cho người chưa có email («liên hệ Tour Đảo để được đặt lại») và người đã bật Face ID. Mọi chữ mới vào `docs/BANG-THAM-CHIEU.md` ở trạng thái «chờ chọn».

## Rủi ro chấp nhận
- Tài khoản nhận mã lớp hai qua **cùng** email đăng nhập: ai chiếm hộp thư đó qua cả hai bước (`BL-LOP-HAI-CUNG-HOP-THU`, `docs/BACKLOG.md` mục 86).
- Đ3 (c), (d) nói cho chủ hộp thư biết email của họ gắn tài khoản; không lộ cho người không giữ hộp thư.

## Phương án bị loại
- **Cho Toàn quyền dùng:** chủ không chọn (câu 2-b).
- **Đặt PIN ngay bằng mã đăng ký vừa nhập:** trộn mã của hai mục đích; người dùng xin thêm một mã là đủ.
- **Cấp phiên ngay sau khi đặt PIN:** thêm cửa cấp phiên, bỏ qua lớp hai.
- **Báo trùng ngay ở bước gửi mã đăng ký:** người không giữ hộp thư dò được email.

## Hệ quả
- **Nới rào (chủ duyệt cùng ADR này):** (1) hai route công khai mới có mục `congKhai` ở `src/shared/lan-gui-mien.ts` và mục `BI_MAT` ở `src/shared/lan-gui-bi-mat.ts`; (2) nâng trần gói trang Đơn hàng ở `src/goi-trang-nhe.test.ts` **đúng số đo, tối đa 120 byte** (tiền lệ ADR-0259); (3) tên các hàm ghi ngoài vé (ghi mã, đếm thư, đếm lần sai) vào `NGOAI_VE` của `src/shared/lan-gui-no.ts`. Thiếu một lời duyệt thì không thi công.
- **Rào thứ tư được nới (bổ sung lúc thi công, 2026-12-10):** (4) nâng `TRAN_MIEN_HO_SO` ở `tests/audit/thung-rac-ho-so-ghi-ds.mjs` từ 18 lên 20, đúng hai mục nhóm `DANG_NHAP` cho `POST /api/auth/quen-pin/gui-ma` và `POST /api/auth/quen-pin/dat-pin` (tài khoản ở Thùng rác bị từ chối như tài khoản ngưng, cùng câu, không 410 — cổng hồ sơ đã xoá trả 410 sẽ lộ tài khoản, trái Đ1). Lời duyệt chủ dự án tự gõ trong phiên lập kế hoạch ngày 10/12/2026, nguyên văn: *«Cho nâng TRAN_MIEN_HO_SO 18 → 20 cho hai route Quên mã PIN.»* Ngày 11/12/2026 chủ dự án gõ lại lời duyệt ngay trong phiên thi công, nguyên văn: *«tiếp tục và cho nâng»*.
- **Phát hành theo ADR-0260, ADR-0261** (chủ duyệt 10/12, nguyên văn «Duyệt ADR-0260 và ADR-0261»; còn ở nhánh `claude/push-process-change-notifications-010b06` lúc soạn): bản 1 có migration mới nên `npm run day-len` **không** mời `n` (nhập ngay); chủ chọn `c`, chờ GitHub kiểm xanh rồi mới đẩy và triển khai. Tệp ADR mới, sửa mục lục chỉ được liệt kê, không đòi lý do (ADR-0260 Đ2.4). AI không chạy bộ theo dõi nền `theo-doi-kiem` (hàng rào của nhánh đó chặn như `day-len`, `trien-khai`); chủ tự chạy khi cần.
- Migration mới: số lấy lúc thi công; cập nhật `docs/data-dictionary.json`, `npm run dict`; bảng có trigger Thùng rác tài khoản `xoa_tk_<bảng>`.
- Chạm tệp của phiên «Nâng cấp trang giới thiệu» (`web/dang-ky.ts`, `src/modules/dang-ky/xin-ma-route.ts`): thi công sau khi phiên đó nhập vào bản chính.
- Chính sách riêng tư: mục đích «email đăng nhập» đã phải có từ ADR-0259; việc này dùng thêm cho lấy lại PIN — chủ xem lại câu chữ trước khi phát hành.
- Kiểm: `npm test`, typecheck, e2e, đo khung; người kiểm độc lập làm phép sửa cố ý cho mỗi rào (cùng câu cho ca lạ và Toàn quyền, mã khác mục đích bị từ chối, không cấp phiên, Đ3 không mở phiếu ở ca c và d); người chấm giao diện ở khổ 390 và 1280.

## Đối chiếu
- **Oracle:** lấy lại bí mật qua kênh đã chứng minh trước, không lộ tài khoản tồn tại cho người chưa chứng minh, có dấu vết, bí mật đổi thì phiên cũ hết.
- **MWG:** người dùng tự làm việc của mình; bản nhỏ nhất dùng được ngay cho người đã có email.
- **Đúng quy mô:** dùng lại khuôn mã email của ADR-0259; mỗi trần chặn một lỗi thật (thư rác, dò mã, dò email); không dịch vụ ngoài.

## Câu duyệt mẫu
«Duyệt ADR-0263; cho nới ba rào theo mục Hệ quả; cho phép xây trên HC-5.19, có ghi lý do.»
