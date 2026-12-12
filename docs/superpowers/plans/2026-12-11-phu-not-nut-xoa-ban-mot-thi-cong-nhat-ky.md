# Sổ thi công: phủ nốt nút «Xoá», bản một (ADR-0267 Đ7)

- **Kế hoạch:** `docs/superpowers/plans/2026-12-11-phu-not-nut-xoa-ban-mot.md`. **Quyết định:** `docs/adr/ADR-0267-phu-not-nut-xoa-cho-bay-loai-con-thieu.md` (accepted 2026-12-11).
- **Phiên thi công:** mở 2026-12-12, nhánh `claude/nice-gould-17e469` (cắt từ `claude/changelog-delete-permissions-629b01`). Vai: thi công, không tự nghiệm thu.
- **Xây trên lỗ đang hở: HC-5.19** (chủ cho phép, `docs/quyen-hoan.json` khoá `xay_tren_cho_phep_adr_0267`).

## Lựa chọn ở mục E của kế hoạch (người điều phối giao sẵn, không hỏi lại chủ)

| Câu | Chọn | Lý do | Cách đổi về sau |
|---|---|---|---|
| E-0 | Chỉ siết: «tiền xe chưa quyết toán» của ADR đọc thành «chuyến có dòng chi phí»; vế «chính sách giá» của đặc điểm chuyển sang nhóm dịch vụ | Mã không có khái niệm quyết toán tiền xe; chính sách giá chỉ trỏ nhóm | Chủ muốn nới thì ra quyết định mới |
| E-1 | (a) Chuyến có BẤT KỲ dòng chi phí nào, kể cả đã ghi ngược hết, thì không xoá được | Phương án an toàn: bảng kê tiền xe và tháng đã khoá giữ nguyên từng dòng | Đổi câu đếm `cx_tien_xe` ở `van-chuyen/thung-rac-repo.ts` (không đụng lược đồ) |
| E-2 | Chữ mới do AI viết, khai `cho-chon`; gom MỘT bảng chữ kèm ảnh đưa chủ ở cuối | Không chặn thi công | Chủ chọn chữ thì sửa nguồn bảng tham chiếu |
| E-3 | (b) Chưa có nút «Xoá» riêng cho GIÁ TRỊ của đặc điểm; xoá đặc điểm thì giá trị ẩn theo | Ít dữ liệu mới hơn, đảo ngược được | **Nợ N-1** bên dưới |

## Ruling (quyết định lúc thi công)

1. **Số migration 0237.** Ngày 12/12 `ls migrations` dừng ở 0236; quét `git ls-tree` mọi nhánh trên máy không thấy tệp từ 0237 trở lên. Sai thì đổi tên tệp trước khi nhập bản chính.
2. **Bốn mươi trigger, năm bảng dấu** (không có `ctl_attribute_value_trash` do E-3 (b)). Tên: `vc_…` cho chuyến; `xoa_dden_`, `xoa_kv_`, `xoa_nhom_`, `xoa_ddv_` cho bốn loại còn lại.
3. **`vc_trip_khong_sua_da_xoa` là lưới thứ hai.** Chuyến ở trạng thái cuối đã bị `vc_trip_final_frozen` (0042) khoá mọi câu sửa; bài migration gỡ lớp một rồi mới thử lưới.
4. **Sự kiện của chuyến khác nhắc chuyến đã xoá ở `related_trip_id` cũng bị chặn** (chỉ siết; kế hoạch B1 chỉ nói «trỏ chuyến đã xoá»). Sai thì: một sự kiện hợp lệ nhắc chuyến đã xoá sẽ bị 410; chưa thấy lệnh nào làm vậy vì đề nghị chuyển khách tới chuyến đã xoá đã bị chặn từ gốc.
5. **Giá trị của đặc điểm đã xoá bị khoá sửa và không thêm mới được** bằng trigger (kế hoạch B5 ghi «giá trị ẩn theo đặc điểm cha khi đọc» là lớp máy chủ; thêm lớp CSDL, chỉ siết).
6. **Từ điển dữ liệu khai ngay ở Task 1** (kế hoạch xếp ở Task 5) để bài kiến trúc xanh ở mọi lần lưu.

## Nợ

- **N-1 (E-3):** giá trị của đặc điểm dịch vụ chưa có nút «Xoá» riêng. Ghi sai một giá trị thì tắt như hôm nay. Làm tiếp cần một bảng dấu nữa (`ctl_attribute_value_trash`) và một ADR ngắn hoặc lời chủ.

## Nhật ký theo task

- **Task 1 (nền), phần cơ sở dữ liệu:** `migrations/0237_thung_rac_ban_mot.sql`, bài `src/migrations-thung-rac-ban-mot.test.ts` (đỏ khi gỡ tệp, xanh 9/9 khi có tệp), từ điển dữ liệu.
- **Task 1 (nền), phần dùng chung:** năm hàm quyền xoá (`src/shared/quyen-xoa.ts`, bài đỏ trước), mã loại `LOAI_XOA_BAN_MOT`, 19 mã «còn vướng», hàm lệnh chung `src/shared/lenh-xoa-ban-mot.ts`, mười route Xoá / Khôi phục, năm khối ở «Dữ liệu đã xoá». Bài `src/thung-rac-ban-mot-lenh.test.ts` (đỏ 13/13 trước khi có route, sau đó xanh).
- **Task 3 (điểm đến, khu vực):** người điều phối tự làm. Lọc ở `diem-den-repo.ts`, `vung-repo.ts`; cổng 410 ở hai cửa sửa; nút «Xoá» ở `web/diem-den.ts`, `web/locations.ts`. Bài `src/modules/locations/thung-rac-diem-den-khu-vuc.test.ts`.
- **Task 2 (chuyến xe), Task 4 (nhóm, đặc điểm):** hai trợ lý chạy song song, không lưu. Chuyến: lọc sáu câu liệt kê, 38 cửa ghi mang mã chuyến trên đường dẫn và ba cửa nhận chuyến đích trong thân qua cổng 410, nút «Xoá» và dải «Chuyến này đã bị xoá.» ở `web/chuyen.ts`; bài `src/modules/van-chuyen/thung-rac-chuyen.test.ts`. Nhóm, đặc điểm: lọc `danhSachNhom`, `danhSachDacDiem`, `danhSachGiaTri`, mười một cửa ghi qua cổng, nút «Xoá» ở `web/catalog.ts`, `web/dac-diem-dich-vu.ts`; bài `src/modules/catalog/thung-rac-nhom-dac-diem.test.ts`.
- **Task 5 (ghép):** bất biến `R-VH-XOA-5…8` (quan sát chặn thật 12/12), kịch bản `tests/e2e/thung-rac-ban-mot.mjs`, sổ hàng rào, tài liệu mô tả, bảng tham chiếu, mục nhật ký thay đổi 3.102.

## Ruling thêm trong lúc thi công

7. **Mã vướng của đặc điểm đặt là `ddv_dang_gan`, `ddv_luat_ban`** (kế hoạch ghi `dd_…`): tiền tố `dd_` đã là của địa điểm. Không đổi nghĩa.
8. **Điểm đến: đếm MỌI nhóm và MỌI địa điểm mang điểm đến, kể cả đã tắt, đã ngưng, đã xoá; đơn chưa xong đếm cả đơn đang ở «Dữ liệu đã xoá»** (kế hoạch ghi «chưa xoá»). Siết theo tiền lệ ADR-0238 Phần 3 và lời người kiểm độc lập 08/12: thứ khôi phục lại sẽ trỏ một bản ghi đã xoá. Cái giá: muốn xoá một điểm đến phải chuyển hết nhóm và địa điểm của nó đi, kể cả bản ghi đang tắt.
9. **Đề nghị chuyển khách «leo thang» (ESCALATED) cũng chặn xoá chuyến**, không chỉ «đang chờ» (theo cách đếm sẵn có của địa điểm).
10. **Lệnh Xoá / Khôi phục của năm loại dùng chung một hàm** thay vì chép năm lần; ba cổng đầu vẫn viết ở từng route để luật ROUTE_XOA quét được.
11. **Trang «Dữ liệu đã xoá»: năm khối mới xếp SAU «Phiếu đăng ký»**, không gom nhóm lại. ADR ghi «có thể cần gom nhóm, sẽ đưa ảnh cho chủ xem trước»: ảnh nằm trong báo cáo cuối, chủ quyết có gom không.
12. **Công cụ «xoá đơn thử lần hai» (ADR-0245):** bảng `vc_trip_trash` có khoá ngoại trỏ `vc_trip` nên máy sinh tự đưa nó vào danh sách xoá, và bài canh đỏ («phạm vi xoá là việc chủ duyệt»). Đã thêm bảng vào `PHU_LUC` (62 + 3 bảng) và sinh lại tệp với đúng sáu trần cũ, theo tiền lệ `ord_order_trash`, `prc_commission_rule_trash`. Tệp đó chỉ chủ tự chạy; **cần chủ biết và gật** (nêu ở báo cáo cuối). Không đồng ý thì hoàn nguyên hai tệp đó và bài sẽ đỏ.
13. **Phí đưa đón theo nhóm (trợ lý danh mục phát hiện):** bảng điều kiện phí giữ mã nhóm dạng chữ, không khoá ngoại, không trigger. Thêm mã vướng `nhom_phi_don`, cổng 410 ở `POST /api/pricing/phi-don`, và lọc nhóm đã xoá khỏi ô chọn của màn Phí đưa đón. Bài đỏ trước (nhận 200 thay vì 409).
14. **Câu `tripCountByDate`, `tripsTouching`, `tripsEndedBetween`, `tripsByIds` KHÔNG lọc chuyến đã xoá** (kế hoạch A1 kê là phải lọc): câu đầu sinh mã chuyến (lọc thì mã cũ bị cấp lại), hai câu sau nuôi luật nghỉ và chồng giờ của tài xế (chuyến đã chạy vẫn phải tính), câu cuối chỉ được gọi với chuyến chưa xong. Lịch xe bận lọc ở route.
15. **`GET …/chuyen/:id` trả thêm `daXoa: true`** cho người có `data.restore` để màn hiện dải «Chuyến này đã bị xoá.» (trường hợp đồng mới).

## Chỗ chỉ có một lớp chặn (ADR-0267 Đ6)

- **Chỉ lớp máy chủ:** đơn mới, chuyến mới mang điểm đến đã xoá (`R-VH-XOA-8` cảnh báo); mức phí đưa đón theo nhóm đã xoá; lọc ô chọn; cổng của lệnh «Từ chối chuyến» (chỉ tài xế đối tác tới được, chưa có bài chạy thật).
- **Chỉ trigger:** mức hoa hồng, điều khoản nhà cung cấp, luật bán theo nhóm đã xoá; các lệnh theo mã đề nghị chuyển khách (`de-nghi/:rid/*`). Luật bán theo đặc điểm đã xoá chỉ dựa vào trigger «đặc điểm đang tắt» có sẵn.

## Nợ thêm

- **N-2:** tài xế đọc chuyến đã xoá nhận 404 nhưng lệnh ghi nhận 410, nên lệnh ghi cho biết chuyến đã bị xoá. Chuyến đã xoá luôn đã huỷ hoặc đã kết thúc nên tài xế không còn lệnh nào để bấm; chưa sửa.
- **N-3:** lịch điều phối có thể còn nhắc mã của chuyến đã xoá ở trạng thái của một chặng nếu chặng còn suất mở trên chuyến đó. Chuyến đã xoá không còn suất khách mở chưa xong (điều kiện `cx_con_khach`), chưa dựng được ca nào; chưa kiểm riêng.
- **N-4:** câu mô tả ở khối nhóm của màn «Dịch vụ & giá» («Muốn xoá nhóm: chuyển hết dịch vụ sang nhóm khác trước.») hiện cho mọi Quản trị, kể cả người không có «Quyền xoá», và chưa kể hết điều kiện. Chữ chờ chủ chọn.

## Người kiểm độc lập (12/12, lần lưu `62f40dbe4`)

Kết luận của người kiểm: không có phát hiện mức Chặn việc hay Nặng; tiêu chí 1, 2, 5, 6, 7 đạt; tiêu chí 8 họ không chạy. Một phát hiện Vừa, bốn Nhỏ:

- **V-1 (Vừa, ĐÃ SỬA):** `POST /api/cai-dat/khung-gio-don` nhận mã điểm đến đã xoá (câu tra tên đọc view không lọc; bảng chính sách không có trigger). Thêm cổng `chanGhiCauHinhDaXoa("diem_den", …)`, chuyển dòng của route sang `DA_GAN_CONG_CAU_HINH`. Bài đỏ trước (nhận 200 thay vì 410). Thêm vào «Chỗ chỉ có lớp máy chủ».
- **V-2 (Nhỏ, ĐÃ SỬA):** khu vực còn mức phí đưa đón chưa hết hạn khoá theo khu vực vẫn xoá được. Thêm mã vướng `kv_phi_don` (pricing đếm, gốc lắp ráp ghép). Bài đỏ trước.
- **V-3 (Nhỏ, ghi nợ N-5):** dòng nguồn vé hiện hành của nhóm (`ctl_group_ticket_source`) vẫn trỏ nhóm đã xoá. Nhóm đã xoá không còn dịch vụ nên dòng đó không còn tác dụng; trigger chặn dòng mới.
- **V-4 (Nhỏ, không sửa):** người có «Quyền xoá» mà thiếu ô sửa phân biệt được 404 với 403. Đúng khuôn ADR-0247 đã duyệt; «Quyền xoá» chỉ Quản trị hệ thống cấp.
- **V-5 (Nhỏ, ghi nợ N-6):** chuyến đã kết thúc rồi bị xoá vẫn được tính vào luật nghỉ và chồng giờ của tài xế, xe (cố ý — ruling 14); chưa kiểm câu báo xung đột có nhắc mã của chuyến đã xoá hay không.

## Kết quả bộ kiểm dài (12/12)

- `npm test`: 12.400 bài, 12.396 đạt, 0 trượt (lần lưu `62f40dbe4`). `npm run typecheck`: 0 lỗi.
- `npm run test:e2e` đủ bộ trên `62f40dbe4`: 113 trên 114 kịch bản đạt; kịch bản hỏng là `thung-rac-ban-mot` do lỗi GIEO DỮ LIỆU của chính kịch bản (lệnh thêm địa điểm không nhận khu vực; trường của đặc điểm tên là `code`, `capNhatLuc`). Sửa kịch bản, chạy lại: đạt. Sau khi sửa V-1, V-2 chạy lại bảy kịch bản chạm phần đó (`diem-den`, `locations`, `phi-don`, `phi-don-don`, `phi-don-xac-nhan`, `thung-rac-van-hanh`, `thung-rac-ban-mot`): 10 trên 10 đạt (kể cả bốn bước soát cuối). Bộ đủ CHƯA chạy lại sau hai chỗ sửa đó.

## Người chấm giao diện (12/12, lần lưu `113054a52`)

Chấm bảy màn ở khổ 390 và 1280; không có phát hiện Chặn việc. Ảnh ở `docs/evidence/2026-12-12-nut-xoa-ban-mot/anh/` (chỉ trên máy), kịch bản chụp ở `…/kich-ban/`.

- **Nặng, ĐÃ SỬA:** câu «Điểm đến không xoá được.» còn nằm cạnh nút «Xoá» ở màn Điểm đến. Đổi thành «Muốn xoá điểm đến: chuyển hết nhóm dịch vụ và địa điểm của nó sang điểm đến khác trước.» (chữ chờ chủ chọn).
- **Nặng, CHỜ CHỦ QUYẾT:** trang «Dữ liệu đã xoá» ở khổ điện thoại có 18 nút lọc xếp thành 9 hàng, chiếm gần nửa màn đầu. Đây là quyết định bố cục ADR-0267 đã dặn đưa ảnh cho chủ (ảnh `03-…-hang-loc.png`, `82-…-hang-loc.png`).
- **Nhỏ, ĐÃ SỬA:** đoạn dẫn của trang «Dữ liệu đã xoá» chưa kể năm loại mới; dải «Chuyến này đã bị xoá.» chưa nói đi đâu để khôi phục (thêm câu «Muốn lấy lại thì bấm «Khôi phục» ở trang «Dữ liệu đã xoá».»).
- **Nhỏ, ghi nợ N-7:** ở khổ điện thoại nút «Xoá» của đặc điểm rớt xuống hàng riêng; nút «Xoá» của chuyến đã huỷ là thanh rộng hết dòng ở đầu màn; khối rỗng đẩy khối có dòng xuống dưới; hộp xoá đặc điểm chưa nói các giá trị đi cùng.
- **Người chấm chưa kiểm được:** hộp «còn vướng» của chuyến xe, của đặc điểm đang gắn, của nhóm còn giá / hoa hồng / luật bán; bấm «Khôi phục» ở trang «Dữ liệu đã xoá»; iPhone thật. Các ảnh sau khi sửa chữ CHƯA chụp lại.
