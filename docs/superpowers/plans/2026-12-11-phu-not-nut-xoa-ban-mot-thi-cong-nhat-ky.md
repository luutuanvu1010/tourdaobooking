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
