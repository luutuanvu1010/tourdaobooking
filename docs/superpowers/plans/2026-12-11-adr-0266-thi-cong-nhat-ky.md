# Nhật ký thi công ADR-0266 — Chính sách giá theo ngày đi cho nhóm dịch vụ (11/12/2026)

Hồ sơ có ngày. Căn cứ: `docs/adr/ADR-0266-chinh-sach-gia-theo-ngay-di.md` (accepted 11/12), đặc tả `docs/superpowers/specs/2026-12-11-chinh-sach-gia-theo-ngay-di.md`. Vai phiên: THI CÔNG (không tự nghiệm thu — N8).

## Đã làm (theo «Trang ghép»: A + C rồi B)
- **A (dữ liệu):** migration `0236_chinh_sach_gia.sql` (số kiểm 11/12 trên mọi nhánh `refs/heads`, `origin/*` và mọi worktree: lớn nhất 0235). Hai bảng chỉ-thêm + trigger theo Đ1 mục 3; trigger Thùng rác `xoa_dv_ctl_price_policy_line` (khuôn 0199); cột `order_item.price_policy_id` + trigger khoá. `COT_TIEN_CHECK`, `docs/data-dictionary.json`, `SYSTEM-DESIGN.md` §5.
- **C (quyền, lệnh, màn):** hai ô `catalog.price_policy.write` / `.approve` (hàng `keToanQuanLy()`), `dungManHepDichVu` thêm ô write; route `GET/POST /api/catalog/chinh-sach-gia`, `POST …/:id/duyet`, `…/:id/ket-thuc` (`catalog/chinh-sach-gia-route.ts`, repo nửa nghiêm `chinh-sach-gia-repo.ts`); ba mã nhật ký; màn `web/chinh-sach-gia.ts` ở «⋯» của dòng nhóm (màn đủ và màn hẹp).
- **B (luật tính giá):** hàm thuần `src/shared/chinh-sach-gia.ts` (`chonChinhSach`, `giaMotLoaiKhach`, `giaTheoNgayDi`, `cungChinhSach`, `doanGia`) + sổ vàng `chinh-sach-gia.so-vang.json` (20 ca giá, 7 ca đổi ngày; **chờ Kế toán**). `giaDaCongMuaVu` gọi `giaTheoNgayDi`; `giaMuaVuChoDon` nạp chính sách mở + chính sách đã chụp; `maChinhSachDaChup` ở `validationContext`; nhánh `kept`, `ITEM_SELECT`, `ITEM_COLS`; `congCungMua` xét thêm chính sách (409 `price_policy_date_changed`); `giaTheoNgay` của form cắt đoạn theo cả chính sách và mùa vụ; `CAU_VUONG_XOA.dv_chinh_sach_gia`.

## Điều AI tự quyết (chủ bác được)
1. **Bản chụp khi ô trống:** `price_policy_id` = chính sách THẮNG của dịch vụ (chọn theo dòng — Đ2 mục 1) kể cả khi ô của loại khách đó trống và giá rơi về giá hiện tại; cổng đổi ngày so cùng mã đó. Sổ vàng ca P13.
2. **Người đặt tự duyệt ⇒ 403** `price_policy_self_approve` (theo bài kiểm 3 của ADR), khác khuôn giá mùa vụ (409 `seasonal_self_approve`).
3. **Mã lỗi đổi ngày riêng** `price_policy_date_changed` (không dùng lại `seasonal_date_changed`) để nhật ký / giao diện phân biệt; câu báo cùng khuôn.
4. **Chữ trạng thái** «Đang áp dụng / Sắp áp dụng» thay tên tạm «Đang áp / Sắp áp» của ADR — bảng từ (ADR-0130, `src/bang-tu-giao-dien.test.ts`) đã loại «Đang áp» trơn.
5. **Ngoại lệ có tên ở bảng từ:** ba nhãn nhật ký «Đặt / Duyệt / Kết thúc chính sách giá» ở `audit-actions.ts` thêm vào `CHO_PHEP_THEO_TEP` (luật «chính sách» = «cấp» chỉ cho hoa hồng; chú thích của luật cho phép thêm mục có chủ đích). **Đây là nới một hàng rào chữ — chủ xem lại khi chọn tên.**
6. GET danh sách bỏ dòng giá của dịch vụ ở Thùng rác (khuôn GET giá mùa vụ); ba bộ quét Thùng rác xếp route GET vào «không với tới / không đọc đơn, hồ sơ» (thiếu tham số `?nhom` ⇒ 404 mọi ghế) — có ca chạy thật riêng ở `chinh-sach-gia-route.test.ts`.

## Chưa làm / nợ
- **Dòng «Theo chính sách giá <từ–đến>» ở chi tiết dòng đơn phía văn phòng** (ADR «Chỗ hiện cho người»): CHƯA làm. Lý do: thêm mã vào gói trang Đơn hàng đang ở trần dung lượng (`src/goi-trang-nhe.test.ts`), nới trần cần lời của chủ. Máy chủ đã chụp `price_policy_id`; phần hiển thị là việc riêng.
- Sổ vàng: chủ dự án xác nhận 11/12, nguyên văn «xác nhận sổ vàng» (Hiến chương 5.17), sau lượt soát độc lập của AI; thêm ca P21–P27. Kế toán chưa soát riêng.
- Chữ giao diện mới khai `cho-chon` ở bảng tham chiếu — chủ chọn khi xem ảnh thật.
- Người kiểm độc lập ADR chưa đọc lại bản sửa ADR (ghi ở đầu ADR) — không thuộc phiên này.
