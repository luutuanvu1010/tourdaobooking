# Rà 6 — Vé điện tử, Hồ sơ và Đối tác, Tài khoản và Quyền (chỉ đọc, 22/12/2026)

Người rà: trợ lý chỉ đọc. Nhánh `claude/doi-ten-doi-tac-da-tra-du`, đỉnh `0b667e5e8`. Không sửa tệp nào trong kho, không chạy `npm test` / wrangler / lệnh mạng, không đọc `.env` / `.dev.vars`.
Một lệnh `node` duy nhất đã chạy: nạp tệp thuần `src/shared/permissions.ts` để đếm ô của bảng quyền (không ghi gì).

Nguyên tắc đối chiếu (lời chủ): «Sự thật của hệ thống được hiển thị trung thực, đầy đủ, kịp thời; mỗi vai là một góc nhìn với sự thật đó, không làm đổi bản chất và phù hợp với chính vai đó».

Quy ước mức chắc: **Chắc** = đọc đủ cả hai phía (giao diện và máy chủ) trong mã; **Khá chắc** = đọc mã một phía đủ, phía kia suy từ hàm dùng chung; **Chưa chắc** = suy đoán, chưa lần hết đường.
Thứ tự cột của `row(...)` (src/shared/permissions.ts:54-59): SALES, ACCOUNTING, ADMIN, FIELD, PARTNER, SUPER_ADMIN, INTERN, DRIVER, DRIVER_PARTNER, HR, SALES_MANAGER (mặc định none), DATA_TRASH (mặc định none).

---

## 0. Tóm tắt các điểm lệch (xếp theo mức đáng để chủ nhìn)

| # | Loại | Điểm lệch | Dẫn chứng | Quyết định đứng sau | Mức chắc |
|---|---|---|---|---|---|
| L1 | G | Nút «Cấp vé» ở khối Vé điện tử của trang đơn hiện cho MỌI người đọc được khối khi đơn thiếu vé, không hỏi quyền gửi vé. Kế toán (không có ô `ve.cap.send`) và Bán hàng xem đơn không phải của mình bấm thì máy chủ trả 403 «Bạn không có quyền xem hoặc gửi vé của đơn này.» | web/ve-don.ts:68 (nút không gác), :73 (câu «Nhập thêm vé vào kho rồi bấm Cấp vé»); máy chủ src/modules/ve-dien-tu/index.ts:917-925 (`chanNeuKhongCoO` không cho văn phòng, rồi `can(ve.cap.send)`), :164, :173; ô src/shared/permissions.ts:334; chú thích web/order.ts:1709 nói «nút chỉ hiện khi có» nhưng chỉ đúng cho nút ảnh / Zalo | Không thấy ADR cho riêng nút này. ADR-0153 Đ3, ADR-0170 Đ1 chỉ nói ai có ô | Chắc |
| L2 | A, B | Cùng chữ «đã giữ cho đơn» và «đã giao / đã gửi khách» nhưng ba màn đếm theo ba định nghĩa. Kho vé: «đã giữ cho đơn» = mọi vé trạng thái ALLOCATED (gồm cả vé đã gửi, đã dùng); «đã giao» = vé có dòng giao (chỉ sinh khi bấm «Gửi Zalo» hoặc «Tải vé»). Từng vé: «Đã giữ cho đơn» = giữ mà CHƯA lộ; «Đã gửi khách» = đã lộ (xem ảnh, giao, hoặc tạo đường dẫn). Đối chiếu: «Đã cấp, chưa mở» / «Đã mở, chưa dùng» / «Đã dùng». Vé chỉ gửi bằng đường dẫn khách: «Đã gửi khách» ở từng vé nhưng không vào «đã giao» của kho | Kho: src/modules/ve-dien-tu/repository.ts:290-299, web/ve-kho.ts:154. Từng vé: src/modules/ve-dien-tu/rules.ts:50, :62-68. Đối chiếu: repository.ts:599-612, web/ve-doi-chieu.ts:78-79. Dòng giao chỉ chèn ở index.ts:907 | ADR-0153, ADR-0175 §2.7, ADR-0217 (mỗi màn một quyết định riêng; chưa thấy quyết định ghép tên) | Khá chắc |
| L3 | B | Một việc bốn tên: «giữ vé» (máy tự giữ lúc xác nhận) = nút «Cấp vé» (trang đơn) = «Đã cấp» (Đối chiếu) = «đã giữ cho đơn» (Kho). Một việc bốn tên khác: «mở vé» (nút «Mở N vé để gửi khách») = «đã lộ» (mã) = «Đã gửi khách» (từng vé) = «Đã mở» (Đối chiếu), trong khi «đã giao» (Kho) lại hẹp hơn | web/ve-don.ts:68, :80; rules.ts:50; web/ve-doi-chieu.ts:78; web/ve-kho.ts:154 | Chữ «Mở N vé để gửi khách» do chủ chọn (ADR-0166 câu 3; src/shared/bang-tu-giao-dien.ts:89) | Chắc |
| L4 | D | Hướng dẫn Nhân sự bảo tick được vai trò «Kế toán», nhưng vai này chỉ Quản trị hệ thống (và Quản trị) gán: giao diện giấu ô với Nhân sự, máy chủ từ chối | src/shared/huong-dan-nhan-su.ts:26 (liệt kê [[Kế toán]] trong nhóm Nội bộ), :32 (danh sách «không thấy» thiếu Kế toán, Quản lý bán hàng); src/shared/roles.ts:37 (`superAdminOnly: true`), :47 (`chiQuanTriGan`); web/role-picker.ts:23, :78 (ô bị giấu) | ADR-0090 đ1(ii), ADR-0169 Đ3 | Chắc |
| L5 | D, E | Bảng tham chiếu định nghĩa «Nhân sự» là «tạo, xem và sửa tài khoản nhân viên. Không đơn, không tiền, không Danh bạ, không danh mục», nhưng máy chủ còn cho Nhân sự: xét «Hàng chờ xác minh» phiếu tự khai kể cả XEM ĐỦ SỐ giấy tờ của phiếu đang chờ, xem hàng chờ và DUYỆT mở tài khoản từ phiếu đăng ký đối tác, và nhận «Quyền xoá» khi công tắc bật | src/shared/bang-tham-chieu-khai-niem.ts:150-152; src/shared/permissions.ts:389, :392, :401, :404; src/shared/roles.ts:93 (`GOC_CUA_QUYEN_XOA` có HR) | ADR-0125 đ1, ADR-0219 Đ2, ADR-0264 Đ3 (máy chủ đúng quyết định; chữ định nghĩa chưa theo) | Chắc |
| L6 | D | Hướng dẫn Đối tác và bảng tham chiếu nói đối tác «chỉ thấy đơn do chính mình lập», nhưng từ ADR-0271 đối tác thấy mọi đơn ĐỨNG TÊN MÌNH (kể cả đơn văn phòng lập hộ) ở bốn ô xem | src/shared/huong-dan-doi-tac.ts:10; src/shared/bang-tham-chieu-khai-niem.ts:106; src/shared/permissions.ts:515 (`O_NHAN_BEN_DAT`), :568-569 | ADR-0271 Đ1 (15/12/2026) | Khá chắc (grep «đứng tên» trong tệp hướng dẫn: không có) |
| L7 | E | Đối tác là bên đặt của đơn do văn phòng lập: thấy đơn, tiền, liên hệ, lịch sử (ADR-0271) nhưng KHÔNG thấy gì về vé của đơn đó (khối Vé điện tử ẩn lặng lẽ vì route trả 404) | src/modules/ve-dien-tu/index.ts:787-794 (không truyền cờ `laBenDat`); web/ve-don.ts:45 (404/403 ⇒ ẩn); src/shared/huong-dan-doi-tac.ts:130 | Có chủ ý: ADR-0170 Đ1 «vé thuộc người lập»; ADR-0271 dòng 8 giữ ADR-0170, tiêu chí dòng 53 «xem vé ⇒ bị từ chối như hôm nay» | Chắc |
| L8 | A, B | Cùng một tài khoản: màn Quản lý tài khoản gọi theo VAI NGHỀ («Lễ tân khách sạn», «Giám đốc»), còn chính người đó nhìn trang Tôi, thanh bên, Trang chủ thì thấy tên QUYỀN («Đối tác», «Quản trị»). Hồ sơ phiên không mang vai nghề nên người dùng không có chỗ nào đọc được vai nghề của mình | web/staff.ts:55 (`accessLabel`); web/account.ts:39; web/shell.ts:335; web/home.ts:727; src/shared/contracts.ts:23-48 (`StaffProfile` không có `roles`) | ADR-0018 (vai sinh quyền), ADR-0005 | Chắc |
| L9 | A | Danh sách Quản lý tài khoản, cột «Vai trò / quyền», chỉ in tên vai nghề. Tài khoản có «Chỉnh riêng» (cộng hoặc bớt quyền) trông y như tài khoản không chỉnh; quyền máy chủ thật sự áp chỉ thấy khi mở «Sửa» (dòng «Quyền sẽ có») | web/staff.ts:55, :315; public/staff.html (đầu cột «Vai trò / quyền»); web/role-picker.ts:56 | Không thấy ADR nói về cột này | Chắc |
| L10 | B | Chữ «vai trò» đang chỉ ba thứ khác nhau: (1) vai nghề của tài khoản (Giám đốc, Công ty lữ hành…) ở Quản lý tài khoản; (2) mã quyền (Bán hàng, Kế toán, Đối tác…) ở «Xem như vai trò khác», «Quyền xoá theo vai trò», «Bạn muốn dùng thử với vai trò nào?»; (3) nhóm hưởng hoa hồng («Vai người dùng», gọi gọn «vai trò») ở Hoa hồng đối tác, Danh bạ, Dữ liệu đã xoá. Cùng dữ liệu đó ở Danh bạ lại tên «Công việc» | (1) web/role-picker.ts:71-80; (2) src/shared/xem-nhu-vai-hien-thi.ts:7-17, web/quyen-xoa-vai-tro.ts:57, web/dung-thu-vai.ts:40; (3) bang-tham-chieu-khai-niem.ts:826-838, web/parties.ts:927, web/thung-rac.ts:203, :379; «Công việc»: public/parties.html (ô lọc, cột), web/parties.ts:361, :460 | Bảng tham chiếu đã ghi nhận hai nghĩa (dòng 828); `MA_VAI` (permissions.ts:24-28) coi mã quyền là «vai»; ADR-0130, ADR-0238 Đ2 | Chắc |
| L11 | B | Người giữ quyền cao nhất có ba tên đang cùng hiện: «Quản trị hệ thống» (257 chỗ trong chuỗi), «người phụ trách hệ thống» (62 chỗ), vai «IT». Người giữ quyền Quản trị có hai tên: «Quản trị» và «quản trị viên» (61 chỗ). Ngay trong một tệp có cả hai lối | src/shared/roles.ts:83, :107 («Quản trị hệ thống») so với :132, :185, :188 («người phụ trách hệ thống»); web/sessions.ts:97 («người phụ trách hệ thống (IT, Quản trị hệ thống)»); web/staff.ts:57 («người quản trị khác»); web/parties.ts:464 («quản trị viên») | ADR-0042 («vai ẩn», câu không nêu tên) và lời chủ 5/12/2026 đổi «Toàn quyền» thành «Quản trị hệ thống» (bang-tu-giao-dien.ts:103); hai quyết định đang cùng sống | Chắc |
| L12 | A | Người xem không giữ Quản trị hệ thống thấy tài khoản Quản trị hệ thống như một «Quản trị» thường (máy chủ đổi mã trước khi trả), nên thấy một «Quản trị» mà mình không có nút nào | src/shared/permissions.ts:558-562; src/modules/accounts/index.ts:749, :757; web/staff.ts:160 | Có chủ ý: ADR-0042, ADR-0044 | Chắc |
| L13 | D | Câu từ chối gán vai nói «Chỉ người phụ trách hệ thống mới gán hoặc gỡ vai trò Giám đốc, Điều hành chung, Kế toán, IT, Hành chính nhân sự», nhưng từ ADR-0176 Quản trị cũng gán được các vai đó (trừ IT). Câu chỉ tới Nhân sự gọi thẳng API | src/shared/roles.ts:188, :184, :326-329, :336 | ADR-0176 | Khá chắc (ít người gặp) |
| L14 | B | Danh bạ gọi cùng một đối tượng lúc «đại lý» lúc «đối tác»: khối «Hoa hồng hiện hành» viết «không áp cho đại lý này», «Đại lý này có N mức riêng»; màn Hoa hồng và bảng tham chiếu viết «Gán cho đối tác», «cấp riêng cho MỘT đối tác». Tên khái niệm lại là «Cấp độ đại lý» | web/parties.ts:928, :932, :937; bang-tham-chieu-khai-niem.ts:953-966; web/parties.ts:192 («Tổ chức (đại lý, công ty)») | Chưa thấy quyết định chọn một trong hai chữ. Đếm chuỗi giao diện: «đối tác» 369, «đại lý» 141, «bên đặt» 39, «khách lẻ» 11 | Chắc |
| L15 | E | Đối tác là cá nhân không có chỗ nào đọc được «Cấp độ đại lý» của chính mình; chỉ người quản lý tổ chức đọc được cấp của tổ chức («Chỉ để xem. Cấp do Tour Đảo đặt.»). Hoa hồng thì ai cũng thấy theo từng đơn | src/modules/pricing/index.ts:1172-1178; web/to-chuc.ts:177, :190-191; web/ho-so-cua-toi.ts:59-75 (không có cấp, không có vai) | ADR-0213 (mốc B1 Task 14) chỉ mở cho người quản lý | Khá chắc |
| L16 | F | Màn Kho vé, Đối chiếu vé, Quản lý tài khoản, Danh bạ không tự làm mới: số chỉ đổi khi mở lại trang hoặc sau thao tác của chính người xem. Các trang có nối bảng tin chỉ gồm đơn, Trang chủ, điều phối | lệnh grep bên dưới; web/ve-kho.ts:251 | Không có ADR | Chắc về việc không có mã tự làm mới |
| L17 | A | Kho vé của Kế toán chỉ gồm vé Tour Đảo, của Bán hàng gồm cả hai nguồn; màn không ghi «đang lọc theo nguồn» | src/modules/ve-dien-tu/index.ts:98-101, :284-286; web/ve-kho.ts:153-154 | Có chủ ý: ADR-0175 Đ1.4 | Chắc |
| L18 | C | Câu khoá vé cho đối tác khi tiền khách chưa đủ dùng giọng công ty: «Đơn chưa thu đủ tiền nên chưa xem hoặc gửi được vé.» (các ca khác đã có câu riêng cho đối tác) | src/shared/ve-cau-khoa.ts:15, :28-33 | ADR-0170 Đ2 mục 5; chưa đối chiếu với ADR-0279 (đơn đại lý theo nợ) | Chưa chắc (thuộc mảng tiền) |

Không thấy lệch ở: dấu «Đã xác minh» (máy chủ tính, giao diện chỉ vẽ: web/dau-xac-minh.ts:1-3, src/modules/parties/index.ts:1059); huy hiệu «Ngưng» / «Chưa kích hoạt» / «Bị khoá đăng nhập» (cờ máy chủ: accounts/index.ts:757-758); nút «Đặt lại PIN», «Tắt bảo mật hai lớp» (cờ máy chủ theo dòng); nút «Mở khoá», «Gỡ Face ID», «Ngưng» (cùng hàm `canManageAccount` hai phía: web/staff.ts:160, accounts/index.ts:175, :1136, :1158); mục menu so với route (có bài máy `src/muc-hien-mo-duoc-{1,2,3}.test.ts` ép trên mọi tập quyền: src/shared/muc-giao-dien.ts:4-7).

---

## 1. Mảng VÉ điện tử

### 1.1 Bảng sự thật

| Sự thật | Màn (tệp:dòng) | Nhãn nguyên văn | Nguồn dữ liệu | Vai thấy / không thấy | Ai quyết |
|---|---|---|---|---|---|
| Số vé trong kho theo dịch vụ, loại khách, nguồn | web/ve-kho.ts:153-154 | «Còn trống N · sắp hết hạn (7 ngày) N · đã giữ cho đơn N · đã giao N» | `GET /api/ve/kho` (index.ts:283-306; SQL repository.ts:290-299) | Thấy: Bán hàng, Quản trị, Quản trị hệ thống (cả hai nguồn); Kế toán, Quản lý bán hàng (vé Tour Đảo; Quản lý bán hàng kèm Bán hàng nên đủ cả hai). Không: HDV, Đối tác, Thực tập, tài xế, Nhân sự | Máy chủ (cổng office + ô `ve.kho.manage` / `ve.phat-hanh`, lọc nguồn index.ts:98-101) |
| Trạng thái lô | web/ve-kho.ts:316 | «đang dở» / «đã vào kho» (+ «Vé hãng ngoài» / «Vé Tour Đảo») | `GET /api/ve/lo` (index.ts:335) | Như trên | Máy chủ |
| Lô đã huỷ và ảnh của nó | web/ve-kho.ts:188-235 | «Xem ảnh», «Mở ảnh», «đã mở, vé bị khoá» | `GET /api/ve/lo-da-huy` (index.ts:367-371) | Lô hãng ngoài: người có `ve.kho.manage`; lô Tour Đảo: `ve.phat-hanh` | Máy chủ |
| Vé của một đơn: cần / đang giữ / thiếu | web/ve-don.ts:66 | «Người lớn: x/y vé», huy hiệu «Thiếu N vé» | `GET /api/ve/don/:id` (index.ts:787-822) | Văn phòng xem được đơn (gồm Kế toán: chỉ số lượng); Đối tác và Bán hàng có ô gửi vé trên đơn. HDV, Thực tập: 403. Đối tác là bên đặt nhưng không lập đơn: 404 (xem L7) | Máy chủ (trình duyệt chỉ cộng `tongThieu`) |
| Vé đã quét của đơn | web/ve-don.ts:67 | «Đã dùng x/y» | cùng route (index.ts:800, :809) | Như dòng trên | Máy chủ |
| Từng vé của đơn | web/ve-tung-ve.ts:49, :70, :77 | «Từng vé của đơn», «Đã dùng lúc … · người quét: …», «Bỏ lượt quét» | `GET /api/ve/don/:id/tung-ve` (index.ts:827-852) | Chỉ người thấy Kho vé và xem được đơn. Nút bỏ lượt: Quản trị, Quản trị hệ thống (`boLuotDuoc`, index.ts:842) | Máy chủ trả cờ |
| Ảnh vé | web/ve-don.ts:80-86 | «Mở N vé để gửi khách», «Gửi Zalo», «Tải vé N» | `GET /api/ve/anh/:id` (index.ts:855-885) | Bán hàng (đơn mình lập hoặc phụ trách), Quản trị, Quản trị hệ thống, Đối tác (đơn mình lập); còn qua cổng tiền. Kế toán: không | Máy chủ (ô `ve.cap.send` + `veMoDuoc`); mỗi lần xem ghi nhật ký trước |
| Đường dẫn gửi khách | web/ve-don.ts:114-139 | «Tạo đường dẫn cho khách», «Đường dẫn khách · hết hạn … · mở N lần», «Thu hồi» | `POST /api/ve/duong-dan` (index.ts:933-960); trang khách `/ve/:token` (index.ts:1131) | Như ảnh vé. Khách: ai có đường dẫn | Máy chủ; token chỉ hiện một lần |
| Lý do vé chưa mở | web/ve-don.ts:76 | bốn câu của `cauKhoaVe` | src/shared/ve-cau-khoa.ts:28-33, cờ máy chủ index.ts:821 | Theo vai: câu riêng cho đối tác và cho văn phòng | Máy chủ tính cờ, một hàm chọn câu |
| Kết quả quét | web/quet-ve.ts:17; web/quet-ve-may.ts:144 | «Hợp lệ» / «Cần xác nhận» / «Không dùng được» | `POST /api/ve/quet` (index.ts:1034) | Tính đã dùng: HDV, Bán hàng, Quản lý bán hàng, Kế toán, Quản trị, Quản trị hệ thống; chỉ xem: thêm Tài xế công ty. Không: Tài xế đối tác, Thực tập, Nhân sự, Đối tác (permissions.ts:329-331) | Máy chủ; mã đơn chỉ hiện khi người quét xem được đơn |
| Đối chiếu khách theo đơn và khách đã quét | web/ve-doi-chieu.ts:69-79 | «Khách theo đơn», «Đã dùng», «Chênh lệch»; sổ «Đã tạo / Trong kho / Đã cấp, chưa mở / Đã mở, chưa dùng / Đã dùng / Đã huỷ» | `GET /api/ve/doi-chieu` (index.ts:985-1004) | Kế toán, Quản lý bán hàng, Quản trị, Quản trị hệ thống (permissions.ts:333) | Máy chủ |
| Trần số vé mỗi lô | web/ve-cai-dat.ts:31-33 | «Số vé tối đa mỗi lô» | `GET/PUT /api/ve/cai-dat` (index.ts:308-314) | Chỉ Quản trị hệ thống | Máy chủ |

### 1.2 Điểm lệch của mảng vé
Xem L1, L2, L3, L7, L16, L17, L18 ở mục 0. Ghi thêm:
- Cảnh báo «vé không quay về kho» đã nói trước khi bấm (web/ve-don.ts:31, :81, :139) và máy chủ đóng dấu lộ trong cùng lô với nhật ký (index.ts:871-874). Khớp.
- Nhập lô xong máy tự cấp bù cho đơn đang thiếu (index.ts:572-614, biến `capBu` ở :586, :605), nên «Thiếu N vé» ở đơn và «Còn trống» ở kho không cùng dương lâu; câu nhắc ở web/ve-don.ts:73 là đường tay dự phòng. Chưa chắc về thứ tự ưu tiên giữa các đơn thiếu.
- Thông báo trang không có quyền khớp bảng quyền: web/ve-kho.ts:92, web/ve-doi-chieu.ts:49, web/ve-cai-dat.ts:22, web/quet-ve.ts:36.

---

## 2. Mảng HỒ SƠ và ĐỐI TÁC

### 2.1 Bảng sự thật

| Sự thật | Màn (tệp:dòng) | Nhãn nguyên văn | Nguồn dữ liệu | Vai thấy / không thấy | Ai quyết |
|---|---|---|---|---|---|
| Một người một hồ sơ, hồ sơ khác tài khoản | public/parties.html (đoạn mở đầu); web/parties.ts:333 | «Danh bạ chung: khách hàng, đại lý, hướng dẫn viên, lái cano, tài xế, nhân sự…»; «Người này có tài khoản: muốn thôi dùng thì bấm Ngưng ở màn Quản lý tài khoản.» | `GET /api/parties`, `/api/parties/:id` (parties/index.ts:1883, :2443) | Thấy: Bán hàng, Kế toán, Quản trị, Quản trị hệ thống (`party.view`, permissions.ts:294). Không: HDV, Đối tác, Thực tập, tài xế, Nhân sự | Máy chủ |
| Điện thoại chính, email, tên pháp lý, mã số thuế của hồ sơ | web/parties.ts:160, :174, :205, :330 | «Điện thoại chính», «Mã số thuế», «Email nhận hoá đơn» | DTO hồ sơ (parties/index.ts:1047-1065) | Mọi người có `party.view` thấy đủ, kể cả hồ sơ của nhân viên nội bộ | Máy chủ |
| Ngày sinh, địa chỉ | web/ho-so-cua-toi.ts:70-71; Danh bạ | «Ngày sinh», «Địa chỉ» | parties/index.ts:1062-1065 (`anTruongRiengTu`) | Chỉ chính chủ, Quản trị (theo cấp bậc), Quản trị hệ thống; Bán hàng, Kế toán không | Máy chủ (ADR-0122 đ5) |
| Giấy tờ của người (số che) | web/parties.ts:414, :719, :776 | «Giấy tờ», «Xem đủ số», «Che lại», «Tự che sau … giây · lần xem này đã ghi nhật ký» | `GET /api/parties/:id/documents` (index.ts:2008-2021) | Danh sách số che: Quản trị, Quản trị hệ thống. Xem đủ số: chỉ Quản trị hệ thống (permissions.ts:361). Ảnh: chỉ Quản trị hệ thống (:366). Ngoại lệ: phiếu đang chờ xác minh, Quản trị và Nhân sự xem đủ số (:392) | Máy chủ; ghi nhật ký trước khi trả số |
| «Công việc tại đâu» (vai hồ sơ theo nơi) | web/parties.ts:352, :361-363, :460-464; public/parties.html | «Công việc tại đâu», «Công việc (đang hiệu lực hôm nay)», «Công việc hôm nay», «— Chọn công việc —», hậu tố « (đối tác)», «Đổi ở màn Quản lý tài khoản», «Chỉ quản trị viên thêm hoặc kết thúc công việc.» | `pty_party_role`; `GET /api/parties/meta` (index.ts:1227-1235) | Xem: người có `party.view`. Thêm / kết thúc: Quản trị, Quản trị hệ thống (route cổng admin, index.ts:2616, :2704) | Máy chủ |
| Nhóm hưởng hoa hồng (trước gọi «loại đối tác») | web/hoa-hong*.ts; bang-tham-chieu-khai-niem.ts:835-838 | «Vai người dùng», «vai trò», «Có sẵn» | `prc_beneficiary_role` + `pty_role_type` (`GET /api/pricing/loai-doi-tac`, pricing/index.ts:893) | Bán hàng, Kế toán, Quản trị, Quản trị hệ thống xem; Kế toán, Quản trị, Quản trị hệ thống ghi; tài khoản giữ quyền Đối tác bị chặn | Máy chủ |
| Cấp độ đại lý hiện hành của một hồ sơ | web/staff.ts (cột), web/cot-cap-dai-ly.ts:53; web/cap-dai-ly.ts; web/parties.ts:924-938; web/to-chuc.ts:190 | «Cấp độ đại lý», «Hoa hồng hiện hành», «Cấp riêng: …», «(theo vai trò)», «Chưa áp dụng cấp độ đại lý»; phía đối tác: «Chưa có cấp», «Chỉ để xem. Cấp do Tour Đảo đặt.» | `GET /api/pricing/cap-hien-hanh` (pricing/index.ts:1166), `…/cap-dai-ly` (:1160), `…/cap-cua-to-chuc/:id` (:1172) | Văn phòng: người có ô xem hoa hồng và không giữ quyền Đối tác. Đối tác: chỉ người quản lý tổ chức, chỉ cấp của tổ chức mình. Nhân sự: không | Máy chủ |
| Hoa hồng của đối tác trên từng đơn | trang đơn, màn Tạo đơn | «Hoa hồng của bạn», «Hoa hồng của bạn (dự kiến)» | DTO đơn (mảng tiền, ngoài phạm vi rà này) | Đối tác: đơn của mình | Máy chủ |
| Trạng thái xác minh của hồ sơ | web/dau-xac-minh.ts:27-32; web/staff.ts:302, :381; web/parties.ts:159; web/ho-so-cua-toi.ts:68 | «Đã xác minh», «Chưa xác minh», «Cần xác minh lại» | `dauXacMinhTheoHoSo` (parties/index.ts:1059), `dauXacMinhTaiKhoan` (accounts/index.ts:745) | Người có `party.view`; người có `account.view`; chính chủ | Máy chủ; giao diện không tự tính |
| Hàng chờ xác minh phiếu tự khai | web/xac-minh-hang-cho.ts; web/staff.ts:765 | «Hàng chờ xác minh» | `GET /api/parties/xac-minh*` (index.ts:1490-1631) | Quản trị, Nhân sự, Quản trị hệ thống | Máy chủ (còn hỏi cấp bậc, tách người gửi và người xét) |
| Phiếu đăng ký đối tác | web/phieu-dang-ky.ts:13; web/dang-ky-hang-cho.ts:68-75 | «Phiếu đăng ký đối tác» | `GET /api/dang-ky/hang-cho` (dang-ky/xac-minh-route.ts:81-94) | Xem hàng chờ: Quản trị, Nhân sự, Quản lý bán hàng, Quản trị hệ thống. Xác minh: Quản lý bán hàng, Quản trị hệ thống (không Quản trị). Duyệt mở tài khoản: Quản trị, Nhân sự, Quản trị hệ thống | Máy chủ lọc theo năng lực; giao diện hỏi cùng ô |
| Hồ sơ của chính mình | web/ho-so-cua-toi.ts:37, :59-75 | «Hồ sơ của tôi», «Thông tin đang có», «Khai thông tin để xác minh», «Yêu cầu xoá dữ liệu» | `GET /api/parties/cua-toi` (index.ts:1292) | Mọi tài khoản, kể cả Đối tác và Tài xế đối tác (permissions.ts:370) | Máy chủ; hồ sơ lấy từ phiên |
| Tổ chức, người quản lý, thành viên | web/to-chuc-cua-toi.ts:44-48; web/to-chuc.ts:184; web/to-chuc-van-phong.ts:22, :54 | «Hồ sơ tổ chức», «Người quản lý tổ chức», «Thành viên», «chưa có hiệu lực: tài khoản chưa dùng được» | `/api/to-chuc/*` (index.ts:2776-2852) | Đối tác: tổ chức của mình. Văn phòng giao / gỡ: Quản lý bán hàng, Quản trị, Quản trị hệ thống (permissions.ts:222) | Máy chủ |
| Địa điểm | web/locations.ts | «Địa điểm» | `GET /api/locations` | Đọc: mọi tài khoản (form cần); trang quản lý: Quản trị, Quản trị hệ thống (muc-giao-dien.ts:88-89) | Trang tự chặn bằng cùng hàm với bảng mục |

### 2.2 Điểm lệch của mảng hồ sơ
Xem L5, L6, L10, L14, L15 ở mục 0. Ghi thêm:
- «Xác minh» đang là tên của bốn việc khác người làm: (a) dấu «Đã xác minh» của hồ sơ (ADR-0210); (b) «Hàng chờ xác minh» phiếu tự khai do Quản trị, Nhân sự xét (permissions.ts:389); (c) xác minh phiếu đăng ký đối tác do Quản lý bán hàng, Quản trị hệ thống làm (:402); (d) «hậu kiểm» tài khoản mở ngay (ADR-0257; bang-tham-chieu-khai-niem.ts:2011). Bảng tham chiếu có phân biệt (a) với kết luận từng mục (dòng 571-574). Khá chắc.
- Bán hàng và Kế toán thấy số điện thoại, email của mọi hồ sơ, gồm hồ sơ nhân viên nội bộ; chỉ ngày sinh và địa chỉ bị che (parties/index.ts:1062-1065). Có quyết định: ADR-0122 đ5, ADR-0007. Chắc.
- Nhân sự tạo tài khoản mà trùng hồ sơ thì chỉ nhận cờ, không nhận tên («Số hoặc tên này đã có trong Danh bạ…», web/staff.ts:620). Có quyết định: ADR-0071 điều 3b. Khớp.

---

## 3. Mảng TÀI KHOẢN và QUYỀN

### 3.1 Bảng sự thật

| Sự thật | Màn (tệp:dòng) | Nhãn nguyên văn | Nguồn dữ liệu | Vai thấy / không thấy | Ai quyết |
|---|---|---|---|---|---|
| Danh sách tài khoản | public/staff.html; web/staff.ts:285-330 | «Quản lý tài khoản», «Danh sách tài khoản», cột «Họ tên · Số điện thoại · Vai trò / quyền · Cấp độ đại lý · Tạo lúc · Đăng nhập gần nhất» | `GET /api/staff` (accounts/index.ts:738-765) | Quản trị, Nhân sự, Quản trị hệ thống (`account.view`, cổng accounts permissions.ts:602). Cột cấp: Nhân sự không thấy (web/staff.ts:748) | Máy chủ; lọc và tìm làm ở trình duyệt trên danh sách đã nạp |
| Tài khoản giữ vai nghề nào | web/staff.ts:55; web/role-picker.ts:71-80 | tên vai (đọc tên hiện hành từ máy chủ), «Người làm cho tổ chức», «… (chưa gán vai trò)»; nhóm «Nội bộ», «Bên ngoài» | `accountRoleCodes` + `tenVai` (accounts/index.ts:744, :761) | Như trên | Máy chủ |
| Tài khoản có những quyền nào | web/role-picker.ts:56-66; web/staff.ts:466 | «Quyền sẽ có: …», «Sẽ thêm: …», «Sẽ mất: …» | `effectivePermissions` (src/shared/roles.ts:222-230), cùng hàm hai phía | Chỉ thấy khi mở «Sửa»; danh sách không in (xem L9) | Xem trước ở trình duyệt, máy chủ tính lại khi lưu |
| Quyền của chính mình | web/account.ts:39; web/shell.ts:335; web/home.ts:727 | tên các quyền nối bằng dấu phẩy hoặc « · »; «chưa có quyền» | `GET /api/auth/me` | Mọi tài khoản; không có vai nghề (xem L8) | Máy chủ |
| Trạng thái tài khoản | web/staff.ts:242, :251; src/shared/loc-tai-khoan.ts:57-63 | «Ngưng», «Chưa kích hoạt», «Bị khoá đăng nhập», «Đang dùng», «Hai lớp: …» | cờ theo dòng (accounts/index.ts:757-758) | Người có `account.view` | Máy chủ |
| Ai tạo tài khoản | web/staff.ts:753, :800 | «Thêm tài khoản», «Tạo tài khoản» | `POST /api/staff` (accounts/index.ts:767-769) | Nhân sự, Quản trị hệ thống. Quản trị KHÔNG (permissions.ts:312) | Máy chủ; nút hỏi cùng ô |
| Ai sửa, ngưng | web/staff.ts:325, :350-360 | «Sửa», «Ngưng», «Kích hoạt lại» | `PATCH /api/staff/:id` (accounts/index.ts:864-871) | Quản trị, Nhân sự: chỉ tài khoản không giữ Quản trị / Quản trị hệ thống / Nhân sự (roles.ts:125-129). Quản trị hệ thống: mọi tài khoản | Cùng hàm `canManageAccount` hai phía |
| Ai đặt lại PIN, mở khoá, gỡ Face ID, tắt hai lớp | web/staff.ts:327-349 | «Đặt lại PIN», «Mở khoá», «Gỡ Face ID (N)», «Tắt bảo mật hai lớp» | accounts/index.ts:1099-1175 | Quản trị (cấp dưới, không phải tài khoản giữ tiền), Quản trị hệ thống. Nhân sự không | Cờ máy chủ theo dòng cho PIN và hai lớp; hai nút còn lại cùng hàm |
| Ai gán vai nào | web/role-picker.ts:23-26, :78 | ô vai bị giấu khi không gán được | `roleAssignmentProblem` (roles.ts:297-361) | Nhân sự: không gán Giám đốc, Điều hành chung, Kế toán, IT, Hành chính nhân sự, Quản lý bán hàng. Quản trị: mọi vai trừ IT. Quản trị hệ thống: tất cả | Cùng tệp luật hai phía |
| Quyền xoá | web/quyen-xoa-vai-tro.ts; web/staff.ts:61-62 | «Quyền xoá theo vai trò», «Người giữ Quyền xoá», «theo vai trò» / «cấp riêng» | accounts/index.ts:750-751, :762 | Khối chỉ Quản trị hệ thống thấy; công tắc ai có `account.view` cũng đọc được | Máy chủ |
| Người giữ Quản trị hệ thống, tài khoản gốc | web/quan-tri-he-thong-khoi.ts:142-163 | «Quản trị hệ thống», «Người giữ quyền», «Tài khoản gốc», «Cấp quyền», «Gỡ quyền» | accounts/index.ts:763 (`taiKhoanGoc` chỉ trả cho Quản trị hệ thống), :641, :670 | Chỉ Quản trị hệ thống | Máy chủ |
| Xem như vai trò khác | web/menu-tai-khoan.ts; src/shared/xem-nhu-vai-hien-thi.ts:7-17 | «Xem như vai trò khác», «Vai trò muốn xem» | `POST/DELETE /api/auth/xem-nhu-vai` (accounts/index.ts:1207-1242); tính ở auth/index.ts:128-138 | Chỉ Quản trị hệ thống thật; chọn theo MÃ QUYỀN (10 mã), không theo vai nghề; tự hết sau 60 phút không thao tác | Máy chủ; ghi nhật ký |
| Máy đang đăng nhập | public/sessions.html; web/sessions.ts:97 | «Máy đang đăng nhập» | `GET /api/sessions` (accounts/index.ts:1459) | Chỉ Quản trị hệ thống; lịch sử của chính mình thì ai cũng có | Máy chủ |
| Nhật ký | public/audit.html | tiêu đề trang «Nhật ký», đầu trang «Nhật ký hệ thống» | `GET /api/audit` | Chỉ Quản trị hệ thống (permissions.ts:315) | Máy chủ |
| Dữ liệu đã xoá | public/thung-rac.html; web/thung-rac.ts:413 | «Dữ liệu đã xoá» (trong mã và ADR gọi «Thùng rác») | các route `…/thung-rac` | Chỉ Quản trị hệ thống (`data.restore`, permissions.ts:478) | Máy chủ + trang tự chặn |
| Menu, Trang chủ theo vai | src/shared/muc-giao-dien.ts:69-178, :246-297, :305-319; src/shared/start-page.ts:56-64 | «Trang chủ», «Đơn hàng», «Danh bạ», «Quét vé», «Cuốc của tôi», «Thiết lập», «Của tôi» / «Tôi»… | hàm `hien` hỏi `can()` | Trang đầu: văn phòng «/»; Đối tác, Thực tập, HDV «/orders»; tài xế «/cuoc» hoặc «/tai-xe»; Nhân sự «/staff» | Trình duyệt vẽ theo cùng bảng quyền; máy chủ kiểm lại; có bài máy ép |

### 3.2 Quản trị khác Quản trị hệ thống ở đâu
Đếm từ bảng quyền (159 ô): có 55 ô Quản trị hệ thống có mà Quản trị không. Nhóm chính: ghi tiền (hoàn khách, ghi sổ, khoá sổ tháng, hoàn thành đơn, đánh dấu nhập kế toán); tạo tài khoản; gán / gỡ Quản trị hệ thống; Nhật ký; Máy đang đăng nhập; cài đặt vận hành; gửi thông báo; hồ sơ công ty chủ; xem đủ số và ảnh giấy tờ; xác minh phiếu đăng ký; Quyền xoá và Dữ liệu đã xoá; xem ảnh biên lai chuyển khoản. Bảng tham chiếu nói cùng ý (bang-tham-chieu-khai-niem.ts:87-90, :114-117). Khớp.

### 3.3 Nhân sự thấy và làm được gì
Từ bảng quyền, cột HR có đúng 15 ô khác none: `account.create`, `account.view`, `account.edit`, `party.verify`, `party.verify.attachment`, `registration.queue.view`, `registration.approve`, cùng các ô chung (góp ý của mình, hỏi trợ lý, giấy tờ của mình, hồ sơ của mình, nút thanh dưới).
- Thấy ở Quản lý tài khoản: họ tên, số điện thoại đăng nhập, vai trò, trạng thái, hai lớp, số Face ID, giờ tạo, đăng nhập gần nhất, dấu xác minh của MỌI tài khoản kể cả đối tác (accounts/index.ts:738-765). Không thấy cột «Cấp độ đại lý», không thấy email đăng nhập (contracts.ts:44-45).
- Thấy ngoài tài khoản: «Hàng chờ xác minh» (trường khai của phiếu đang chờ, xem đủ số giấy tờ của phiếu đó); trang «Phiếu đăng ký đối tác» (chỉ phiếu chờ duyệt, chỉ bước duyệt).
- Không thấy: Danh bạ, đơn, tiền, danh mục, vé, nhật ký.
- Không làm được: đặt lại PIN, mở khoá, gỡ Face ID, tắt hai lớp; sửa tài khoản Quản trị / Nhân sự khác.
Lệch với chữ định nghĩa: L5. Lệch với Hướng dẫn: L4.

### 3.4 Kịp thời
- Quyền đọc lại từ cơ sở dữ liệu ở MỖI yêu cầu (src/shared/router.ts:1002 gọi `currentStaff`; src/modules/auth/index.ts:124-125; câu đọc quyền src/modules/staff/repository.ts:41), nên đổi vai, đổi quyền có hiệu lực ở lời gọi kế tiếp của người đó. Sau khi đổi, máy chủ đóng kết nối bảng tin của người bị đổi (accounts/index.ts:1001, :1095). Chắc.
- Trang đang mở sẵn vẫn giữ menu và nút cũ cho tới khi tải lại; bấm thì máy chủ từ chối. Chưa chắc (chưa lần hết web/shell.ts).
- Khung tạm lúc mở trang vẽ theo bốn cờ nhớ trên máy (web/khung-nho.ts:24-33); vừa bị bớt quyền thì có thể thấy mục cũ một nhịp trước khi `/api/auth/me` về. Chưa chắc.
- «Xem như vai trò khác» hết hạn tính ở mỗi lần đọc phiên (auth/index.ts:133-134). Chắc.

---

## 4. Câu hỏi (H): gom mọi vai bên ngoài thành một nhóm «Đối tác» — chỉ liệt kê sự thật

### 4.1 (i) Vai nghề nhóm EXTERNAL và quyền mặc định

| Mã vai | Tên hiện | Quyền mặc định | Dòng |
|---|---|---|---|
| TRAVEL_AGENCY | Công ty lữ hành | PARTNER («Đối tác») | src/shared/roles.ts:48 |
| GUIDE_FREELANCE | Hướng dẫn viên độc lập | PARTNER | :49 |
| HOTEL_RECEPTION | Lễ tân khách sạn | PARTNER | :50 |
| TAXI_DRIVER | Tài xế taxi (giới thiệu khách) | PARTNER | :51 |
| COLLABORATOR | Cộng tác viên | PARTNER | :52 |
| DRIVER_EXTERNAL | Tài xế đối tác | DRIVER_PARTNER («Tài xế đối tác») | :55 |

Ngoài sáu vai có mã: các nhóm hưởng hoa hồng do Kế toán thêm (mã `LD_…`, nhóm OTHER, cờ loại đối tác) và «Khách lẻ» `LD_MUA_MOI` (roles.ts:67-69). Chúng không thuộc `ROLE_CODES`, không sinh quyền, nhưng tài khoản mà hồ sơ mang chúng chỉ được giữ quyền bên ngoài (trigger migrations/0095_loai_doi_tac_la_du_lieu.sql:48-50).
Tên vai là dữ liệu đổi được: năm vai PARTNER đổi tên ở màn Hoa hồng đối tác, màn tài khoản đọc tên hiện hành (roles.ts:407-408; accounts/index.ts:761).
Hằng «quyền bên ngoài» đã gom sẵn hai mã: `EXTERNAL_PERMISSIONS = ["PARTNER", "DRIVER_PARTNER"]` (permissions.ts:39).

### 4.2 (ii) Giao diện đang gọi nhóm bên ngoài là gì

| Nơi | Tên đang dùng | Dòng |
|---|---|---|
| Khối «Vai trò và quyền» (thêm, sửa tài khoản) | tiêu đề nhóm «Nội bộ» và «Bên ngoài» | src/shared/roles.ts:70; web/role-picker.ts:71, :90 |
| Câu máy chủ khi gán vai | «vai trò bên ngoài», «Tài khoản bên ngoài», «quyền bên ngoài (Đối tác hoặc Tài xế đối tác)», «đối tác đặt đơn hoặc tài xế đối tác» | roles.ts:314, :318, :321, :383, :388 |
| Bộ lọc Quản lý tài khoản | không có nút theo nhóm; mỗi vai nghề một nút («Công ty lữ hành (n)»…), cùng «Tất cả», «Chưa gán vai trò» | src/shared/loc-tai-khoan.ts:26-36 |
| Cột «Vai trò / quyền» | tên vai nghề; không có chữ «Bên ngoài» hay «Đối tác» | web/staff.ts:55 |
| Lối sang màn cấp | «Đặt cấp độ đại lý cho mọi đối tác, gồm cả hồ sơ chưa có tài khoản» | public/staff.html (đoạn `lien-ket-cap-dai-ly`) |
| Danh bạ | không có nhóm bên ngoài; lọc theo «Công việc»; hậu tố « (đối tác)» cho nhóm do Kế toán thêm; mô tả trang liệt kê «khách hàng, đại lý, hướng dẫn viên, lái cano, tài xế, nhân sự…» | public/parties.html; web/parties.ts:363 |
| Hoa hồng đối tác | «Vai người dùng» (chữ «Loại đối tác» đã bị cấm); năm vai «Có sẵn» | bang-tham-chieu-khai-niem.ts:835-838; bang-tu-giao-dien.ts:65, :78 |
| Trang Tôi, thanh bên, Trang chủ của người bên ngoài | «Đối tác» (năm vai) hoặc «Tài xế đối tác» | permissions.ts:13, :17; web/account.ts:39 |
| Xem như vai trò khác; Gửi thông báo theo nhóm | hai mục riêng «Đối tác», «Tài xế đối tác»; «Toàn công ty» = «Nhân viên nội bộ, không gồm Đối tác» | xem-nhu-vai-hien-thi.ts:16-17; web/gui-thong-bao.ts:32, :181; bang-tham-chieu-viec.ts:4999 |
| Chính sách đăng nhập | «Quyền Đối tác gồm cả lữ hành, HDV độc lập, lễ tân, taxi, cộng tác viên — không chọn riêng được từng loại.» | src/shared/chinh-sach-dang-nhap.ts:15-17 |
| Hướng dẫn | nhóm «Đối tác» (quyền PARTNER); nhóm «Tài xế» gộp tài xế công ty và tài xế đối tác; Hướng dẫn Nhân sự viết «Nhóm **Bên ngoài**: … [[Tài xế đối tác]]» và «nhân viên, đối tác, tài xế đối tác» | huong-dan-doi-tac.ts:7-10; huong-dan-tai-xe.ts:7-8; huong-dan-nhan-su.ts:7-9, :26 |
| Trang đăng ký công khai, hàng chờ | «Đăng ký làm đối tác», «Phiếu đăng ký đối tác» | src/shared/dang-ky-giao-dien.ts:11, :79; public/dang-ky.html:15 |
| Bảng tham chiếu khái niệm | «Đối tác» = quyền PARTNER, ghi rõ «Không phải hồ sơ đối tác trong Danh bạ»; «Tài xế đối tác» = quyền riêng; «Quyền bên ngoài» = «Hai quyền của người ngoài công ty: Đối tác và Tài xế đối tác» (trạng thái «trong mã»); «Nhà xe đối tác» = hồ sơ không tài khoản | bang-tham-chieu-khai-niem.ts:105-108, :141-144, :1585, :1415-1418 |

Tức là hôm nay chữ «Đối tác» đứng một mình mang ba nghĩa: tên quyền PARTNER (năm vai); cách gọi chung người mua qua kênh đại lý ở Hoa hồng, Danh bạ, đăng ký; và một nửa của tên «Tài xế đối tác», «Nhà xe đối tác». Chữ «Bên ngoài» chỉ hiện ở khối gán vai, các câu lỗi gán vai và Hướng dẫn Nhân sự.

### 4.3 (iii) Những chỗ mã phân biệt Tài xế đối tác với Đối tác

| Chỗ | Sự thật | Dòng | Quyết định |
|---|---|---|---|
| Hai mã quyền riêng | PARTNER và DRIVER_PARTNER là hai cột của bảng quyền. PARTNER có 25 ô, DRIVER_PARTNER 12 ô; 19 ô PARTNER có mà DRIVER_PARTNER không (đơn, tiền, khoản nộp, gửi vé, lập đơn…); 6 ô ngược lại (`trip.view`, `trip.progress`, `trip.transfer`, `trip.refuse`, `unavailability.self`, `party.document.view`) | permissions.ts:5, :354, :427, :441, :450, :456, :460 | ADR-0048 D2, ADR-0053 D7.1, D8, D9 |
| «Có quyền Đối tác» | `holdsPartner` chỉ xét mã PARTNER; được gọi ở 405 dòng trong 72 tệp (giá danh mục, bên đặt, hoa hồng, khoản nộp, chặn tài khoản lai…). Tài xế đối tác không đi qua nhánh nào trong đó | permissions.ts:649 | chủ 26/9/2026 «Có quyền Đối tác là áp» |
| Cổng route | cổng đơn có PARTNER, không có DRIVER_PARTNER; Tài xế đối tác chỉ qua cổng «staff» | permissions.ts:612 | ADR-0014, ADR-0048 |
| Luật đứng một mình | tài khoản giữ DRIVER_PARTNER không giữ quyền nào khác; vai «Tài xế đối tác» không đi cùng vai bên ngoài khác | roles.ts:197-198, :317-319, :372-374; trigger migrations/0037_tai_xe_doi_tac.sql:12-22; kiểm dữ liệu scripts/audit-checks.mjs:334-344 | ADR-0048 B2.2 |
| Ô tick ở giao diện | khoá chéo ô vai và ô cộng tay; màn quyền kiểu cũ không vẽ hai ô quyền bên ngoài | web/role-picker.ts:41-51, :58; web/staff.ts:451 | ADR-0048 B2.2, ADR-0185 Đ2 |
| Vai gắn cho hồ sơ chưa có tài khoản | chỉ năm vai PARTNER; `DRIVER_EXTERNAL` bị loại | roles.ts:62-65; parties/index.ts:558 | ADR-0155 Đ1.1 |
| Trang đăng ký | Tài xế đối tác chưa mở được cho tự đăng ký («biểu mẫu chưa có ô bằng lái…»); không đi kèm phần tổ chức; danh sách vai người duyệt chọn chỉ gồm vai sinh PARTNER và nhóm do Kế toán thêm | src/shared/dang-ky-vai.ts:7, :52-54; dang-ky/phieu-route.ts:325; dang-ky/vai.ts:55-59 (hàm `vaiDuyetDuoc`) | ADR-0212 Đ2, Đ3, Đ8 |
| Hoa hồng | danh sách vai được hưởng gieo đúng năm vai PARTNER, sau thêm `LD_MUA_MOI`; không có `DRIVER_EXTERNAL`. Đường thêm ở màn Hoa hồng chỉ tạo nhóm mới mã `LD_…`. Trigger cơ sở dữ liệu thì cho «vai bên ngoài hoặc loại đối tác», tức KHÔNG tự chặn `DRIVER_EXTERNAL` nếu có ai chèn thẳng | migrations/0090_so_dai_ly_dot_1.sql:27-29; migrations/0225_don_co_doi_tac.sql:93-94; migrations/0095…sql:42-45; pricing/index.ts:897-908 | chủ 3/11/2026: chỉ «Tài xế taxi (giới thiệu khách)» hưởng, Tài xế đối tác không |
| Người quản lý, thành viên tổ chức | liên kết đang mở không được trỏ tới tài khoản giữ quyền Tài xế đối tác | scripts/audit-checks.mjs:407-410 | ADR-0213 Đ2.6 |
| Trang đầu, menu | Đối tác về «/orders»; Tài xế đối tác về «/cuoc», dùng thanh tab của tài xế, có «Báo bận của tôi» | start-page.ts:38, :56-64, :70; muc-giao-dien.ts:158-163 | ADR-0048, ADR-0053 D9 |
| Nút thanh dưới | Đối tác tự chọn được; Tài xế đối tác không («chỉ hai trang») | permissions.ts:379-382 | ADR-0187 Đ2.3, chủ 8/11 |
| Quét vé; thêm tên khách trên chuyến | cả hai đều không quét; Tài xế đối tác không thêm tên khách (tài xế công ty được) | permissions.ts:329-331, :445 | ADR-0175, chủ 5/10 |
| Giấy tờ của tôi | Tài xế đối tác xem (số che); Đối tác không có ô này nhưng thấy giấy tờ qua «Hồ sơ của tôi» | permissions.ts:354, :370 | ADR-0048 D2, ADR-0124 |
| Thông báo | cả hai nằm ngoài «Toàn công ty»; riêng Tài xế đối tác bị ẩn mã đơn ở một loại tin | thong-bao.ts:204, :428 | ADR-0034 điều 6, ADR-0048 |
| Hai lớp, số máy đăng nhập | cả hai được coi là «bên ngoài» (không bắt buộc hai lớp; cảnh báo khi cho nhiều máy) | auth/mfa-rules.ts:9, :38, :44; chinh-sach-dang-nhap.ts:15 | ADR-0074, ADR-0085 điều 10 |
| Xem như vai trò khác | hai lựa chọn riêng | xem-nhu-vai.ts:13 | ADR-0180 |
| Hướng dẫn | Đối tác một nhóm; Tài xế đối tác đọc chung nhóm «Tài xế» với tài xế công ty | huong-dan-doi-tac.ts:8; huong-dan-tai-xe.ts:8 | — |
| Hồ sơ | «Tài xế đối tác» (người, có tài khoản) khác «Nhà xe đối tác» (vai hồ sơ CARRIER, không tài khoản, không sinh quyền); quan hệ «Tài xế của» nối hai bên | parties/index.ts:488; bang-tham-chieu-khai-niem.ts:1415-1418, :1454 | ADR-0048 D1 |

Sự thật kèm theo: «Tài xế taxi (giới thiệu khách)» là người GIỚI THIỆU khách (giữ quyền Đối tác, hưởng hoa hồng); «Tài xế đối tác» là người LÁI chuyến thuê (không đơn, không tiền, không hoa hồng). Hai vai cùng nhóm EXTERNAL, cùng có chữ «tài xế», nhưng khác bản chất trong mã ở mọi dòng của bảng trên.

---

## 5. Bảng «Mỗi sự thật — nguồn duy nhất — các tên đang dùng — vai nào thấy»

### 5.1 Vé

| Sự thật | Nguồn duy nhất | Các tên đang dùng | Vai thấy |
|---|---|---|---|
| Vé còn bán được trong kho | `vdt_ticket.status = 'AVAILABLE'`, đã lưu, chưa hết hạn (repository.ts:294) | «Còn trống» (Kho); «Trong kho» (từng vé, Đối chiếu) | Bán hàng, Kế toán (vé Tour Đảo), Quản lý bán hàng, Quản trị, Quản trị hệ thống |
| Vé đang giữ cho một đơn | `vdt_allocation` chưa trả (`released_at IS NULL`) | «đã giữ cho đơn»; «Đã giữ cho đơn»; «x/y vé»; «Đã cấp, chưa mở»; nút «Cấp vé» | Kho: như trên. Trang đơn: văn phòng xem được đơn; Đối tác đơn mình lập |
| Vé thiếu của đơn | tính lúc đọc: số khách hiệu lực trừ vé giữ (index.ts:806-807) | «Thiếu N vé», «Còn thiếu N vé» | như trang đơn |
| Vé đã lộ cho khách | `vdt_allocation.revealed_at` | «Mở … vé», «Đã mở» (Đối chiếu), «Đã gửi khách» (từng vé), «vé đã lộ» (mã) | người có ô gửi vé; Kho và Đối chiếu theo quyền từng màn |
| Lần giao qua Zalo / tải | `vdt_delivery` (index.ts:907) | «đã giao» (Kho) | người thấy Kho |
| Vé đã quét | `vdt_scan` kết quả `DA_TINH` chưa bỏ | «Đã dùng», «Đã dùng x/y», «tính đã dùng» | trang đơn; Đối chiếu; người quét |
| Trạng thái lô | `vdt_batch.status` | «đang dở», «đã vào kho», «Huỷ lô», lô đã huỷ | người thấy Kho |
| Nguồn vé | `vdt_batch.source` | «Vé hãng ngoài», «Vé Tour Đảo», «Vé do ai phát» | người thấy Kho; Quản trị ở Dịch vụ & giá |
| Đường dẫn khách | `vdt_link` (chỉ lưu băm) | «Đường dẫn khách», «Tạo đường dẫn cho khách», «Thu hồi» | người có ô gửi vé trên đơn |

### 5.2 Hồ sơ và đối tác

| Sự thật | Nguồn duy nhất | Các tên đang dùng | Vai thấy |
|---|---|---|---|
| Một người hoặc một tổ chức | `pty_party` | «Hồ sơ», «Danh bạ», «Cá nhân» / «Tổ chức», «Tổ chức (đại lý, công ty)», «Hồ sơ của tôi», «Hồ sơ tổ chức» | Bán hàng, Kế toán, Quản trị, Quản trị hệ thống; chính chủ |
| Vai của hồ sơ | `pty_party_role` + `pty_role_type` | «Công việc», «Công việc tại đâu» (Danh bạ); «Vai trò» (tài khoản); «Vai người dùng», «vai trò» (Hoa hồng); « (đối tác)»; chữ đã loại «Loại đối tác» | Danh bạ: người có `party.view`; tài khoản: Quản trị, Nhân sự, Quản trị hệ thống |
| Người mua qua kênh đại lý | hồ sơ mang vai được hưởng (`prc_beneficiary_role`) | «đối tác», «đại lý», «bên đặt», «Khách lẻ» (nhóm `LD_MUA_MOI`), «người đặt» | theo màn |
| Bộ mức hoa hồng của hồ sơ | `prc_role_tier`, `prc_party_tier` | «Cấp độ đại lý», «Cấp riêng», «cấp» (phía đối tác), «Hoa hồng hiện hành»; chữ đã loại «Mức TA», «Cấp đại lý», «Chính sách hoa hồng» | văn phòng có ô xem hoa hồng; người quản lý tổ chức (cấp của tổ chức) |
| Trạng thái xác minh hồ sơ | hàm `dauXacMinhTheoHoSo` (parties) | «Đã xác minh», «Chưa xác minh», «Cần xác minh lại» | người có `party.view` hoặc `account.view`; chính chủ |
| Số giấy tờ của người | bảng giấy tờ của parties (số che mặc định) | «Giấy tờ», «Xem đủ số», «Che lại», «Đã thay» | số che: Quản trị, Quản trị hệ thống, chính chủ; đủ số: Quản trị hệ thống; phiếu đang chờ: thêm Quản trị, Nhân sự |
| Liên hệ | `pty_contact` | «Liên hệ», «Điện thoại chính», «Liên hệ chính», «Email nhận hoá đơn» | người có `party.view`; địa chỉ và ngày sinh hẹp hơn |
| Người quản lý, thành viên tổ chức | quan hệ `MANAGER_OF`, thành viên (parties) | «Người quản lý tổ chức», «Thành viên», «Người làm cho tổ chức» (ở Quản lý tài khoản) | đối tác trong tổ chức; Quản lý bán hàng, Quản trị, Quản trị hệ thống |
| Phiếu đăng ký | `dk_registration` | «Phiếu đăng ký đối tác», «Đăng ký làm đối tác», «hậu kiểm», «Cần bổ sung» | Quản lý bán hàng, Quản trị, Nhân sự, Quản trị hệ thống; người đăng ký |

### 5.3 Tài khoản và quyền

| Sự thật | Nguồn duy nhất | Các tên đang dùng | Vai thấy |
|---|---|---|---|
| Chỗ đăng nhập của một người | `staff` (trỏ một hồ sơ) | «Tài khoản», «Quản lý tài khoản», tab «Tài khoản»; tên cũ «Nhân viên»; «nhân viên nội bộ» | Quản trị, Nhân sự, Quản trị hệ thống |
| Vai nghề của tài khoản | `pty_party_role` nhóm INTERNAL / EXTERNAL; luật ở src/shared/roles.ts | «Vai trò», «Vai trò và quyền», «Vai trò / quyền», nhóm «Nội bộ» / «Bên ngoài», «chưa gán vai trò» | như trên; chính chủ KHÔNG thấy |
| Quyền hiệu lực | `stf_permission` (đang mở); `can()` ở src/shared/permissions.ts | «Quyền», «Quyền sẽ có», «Quyền cũ», «Chỉnh riêng cho người này», «Cộng thêm» / «Bớt đi»; ở chỗ khác cũng gọi «vai trò» (Xem như…, Quyền xoá theo vai trò) | chính chủ (tên quyền); người quản lý tài khoản (khi mở Sửa) |
| Quyền cao nhất | mã SUPER_ADMIN | «Quản trị hệ thống», «người phụ trách hệ thống», vai «IT»; chữ đã loại «Toàn quyền»; với người khác hiện như «Quản trị» | chính người giữ; Quản trị hệ thống khác |
| Quyền quản trị kinh doanh | mã ADMIN | «Quản trị», «quản trị viên», «người quản trị khác»; vai «Giám đốc», «Điều hành chung» | mọi người có `account.view` |
| Quyền nhân sự | mã HR | «Nhân sự» (quyền), «Hành chính nhân sự» (vai, tên nhóm Hướng dẫn) | như trên |
| Quyền bên ngoài | mã PARTNER, DRIVER_PARTNER; hằng `EXTERNAL_PERMISSIONS` | «Đối tác», «Tài xế đối tác», «quyền bên ngoài», «Tài khoản bên ngoài» | như trên; chính chủ |
| Quyền xoá | mã DATA_TRASH + bảng công tắc `stf_role_grant_policy` | «Quyền xoá», «Quyền xoá theo vai trò», «theo vai trò» / «cấp riêng» | khối: Quản trị hệ thống; công tắc: người có `account.view` |
| Máy đang đăng nhập | `aut_session` | «Máy đang đăng nhập», «Đăng xuất máy này»; chữ đã loại «phiên» | Quản trị hệ thống; chính chủ (của mình) |
| Dữ liệu đã xoá | các bảng thùng rác theo module | «Dữ liệu đã xoá», «Xoá», «Khôi phục»; trong mã và ADR «Thùng rác» | Quản trị hệ thống |
| Nhật ký | `audit_log` | «Nhật ký», «Nhật ký hệ thống»; «Lịch sử» (trên đơn, bản rút gọn) | Quản trị hệ thống; lịch sử đơn theo quyền xem đơn |
| Đang đóng vai | cột `acting_role` của phiên | «Xem như vai trò khác», «Vai trò muốn xem», «Bạn muốn dùng thử với vai trò nào?» | Quản trị hệ thống thật; tài khoản dùng thử trên bản dùng thử |

---

## 6. Lệnh tìm đã dùng (để người sau chạy lại)

- Nhóm Nội bộ / Bên ngoài: `grep -rnE "ROLE_GROUP_LABEL|[Bb]ên ngoài|[Nn]ội bộ" web public src/shared --include='*.ts' --include='*.html'` (bỏ tệp test, `public/js/`, dòng chú thích) → 70 dòng.
- Chữ đã loại: `grep -rnE "[Ll]oại đối tác"` và `"Toàn quyền"` trong `web public src/modules src/shared` (bỏ test, changelog, bảng tham chiếu, trợ lý, chú thích) → không còn trong chuỗi hiển thị; có luật máy ở src/shared/bang-tu-giao-dien.ts:78-79, :103.
- Tên người giữ quyền cao: đếm `người phụ trách hệ thống` = 62, `Quản trị hệ thống` = 257, `[Qq]uản trị viên` = 61, `người quản trị` = 1 (cùng phạm vi trên).
- Tên bên mua trong chuỗi của `web` và `src/shared` (bỏ hướng dẫn, changelog, bảng tham chiếu): «đối tác» 369, «đại lý» 141, «bên đặt» 39, «khách lẻ» 11, «người đặt» 4, «người mua» 2, «người dùng bên ngoài» 0.
- Phân biệt Tài xế đối tác: `grep -rnE "DRIVER_PARTNER|DRIVER_EXTERNAL" src web scripts migrations` (bỏ test) và `grep -rn "holdsPartner"` → 405 dòng / 72 tệp; `grep -rnE "isExternalPermission|EXTERNAL_PERMISSIONS|laNoiBo|isInternal\("` → 59 dòng.
- Cờ bên đặt ở route vé: `grep -n "laBenDat\|quanLyBenDat" src/modules/ve-dien-tu/*.ts` → không có.
- Tự làm mới: `grep -n "setInterval\|visibilitychange\|lamMoi" web/ve-kho.ts web/ve-don.ts web/ve-doi-chieu.ts web/quet-ve.ts` và `grep -ln "lam-moi-logic\|./bangtin" web/*.ts` → không có kho vé, đối chiếu, tài khoản, Danh bạ.
- Trang không khai lối vào: so `public/*.html` với src/shared/muc-giao-dien.ts và start-page.ts → chỉ còn 404, dang-ky, danh-muc-giay-to (trang chuyển hướng), index, login, ngoai-mang, quen-ma-pin, to-chuc (vào từ trang Tôi).
- Đếm ô bảng quyền: nạp `src/shared/permissions.ts` bằng `node --experimental-strip-types` rồi lọc `MATRIX` theo cột.

## 7. Điều chưa rà hoặc chưa chắc

- Chưa đọc hết web/dang-ky.ts (biểu mẫu công khai 725 dòng), web/dang-ky-hang-cho.ts (600 dòng), web/locations.ts, web/giay-to-ui.ts, web/sessions.ts, web/audit.ts, web/thung-rac.ts: chỉ soát cổng quyền và chữ chính.
- Chưa mở Nền tảng thật để nhìn; mọi kết luận từ đọc mã.
- L18 và mọi điều về tiền (cổng tiền của vé, «Hoa hồng của bạn», «Giá đại lý») thuộc mảng tiền, chỉ ghi nơi chạm.
- Chưa kiểm khi trang đơn nhận tin bảng tin thì khối Vé điện tử có vẽ lại không.
- Bảng `src/shared/bang-su-kien-van-chuyen.ts` còn chữ «Toàn quyền» trong chuỗi (dòng 34, 287, 323): chưa chắc có hiện cho người dùng hay chỉ là bảng tài liệu.
- Chú thích ở src/shared/muc-giao-dien.ts:146 ghi «Đơn chờ xác nhận» mở cho cả Kế toán, HDV; ô thật (permissions.ts:130) chỉ Bán hàng, Quản trị, Quản trị hệ thống. Đây là chú thích trong mã, không phải chữ hiện; ngoài ba mảng được giao.
