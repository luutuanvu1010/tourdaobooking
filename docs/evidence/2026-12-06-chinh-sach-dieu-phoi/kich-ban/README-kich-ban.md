# Kịch bản bấm thử trang Chính sách điều phối, bản chép 06/12/2026

`chinh-sach-dieu-phoi-smoke.mjs` chép từ bản D3 `docs/evidence/2026-11-26-khung-goc-dot-d3/kich-ban/chinh-sach-dieu-phoi-smoke.mjs` (chính nó chép từ `docs/evidence/2026-09-29-adr-0049/kich-ban/`). Hai bản trước là hồ sơ có ngày, không sửa. Giữ TÊN tệp vì bảng `docs/KICH-BAN-CHROME.md` trỏ theo tên; bảng nay trỏ sang thư mục này (dòng «Chính sách điều phối, Lý do điều phối, Điều kiện xuất bến» và dòng «Điều phối xe»).

Chạy từ gốc kho sau `npm run build:web` (tự dựng máy thử riêng, không cần mạng ngoài; ảnh ra `OUT`, mặc định `/tmp/chinh-sach-dieu-phoi-0612`, không vào kho — ADR-0215 Đ3):

```
AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-06-chinh-sach-dieu-phoi/kich-ban/chinh-sach-dieu-phoi-smoke.mjs
```

## Vì sao chép (đối chứng trên bản chính d3b506407, 06/12)

- Bản 29/9: dừng ngay ở dòng chờ đầu tiên `#cs-form .dp-cs-nums` (khuôn Thiết lập D3 đã bỏ lớp này), báo «OK (0 bước)» rồi thoát 1.
- Bản D3: 8 đạt, 6 đỏ (1, 5, 8, 10, 11, 12). Mọi kiểm phần thân trang đều qua; chỗ đỏ là ba nguyên nhân dưới.

## Bảng đổi (dòng đổi trong kịch bản đánh dấu `[06/12]`)

| Bước | Nguyên nhân đỏ | Đổi |
|---|---|---|
| 1, 8, 12 | Thanh bên không còn `.sidebar-sub` (menu theo việc 15/10); Chính sách và Lý do chuyển vào Thiết lập › «Danh mục vận chuyển» (đặc tả `docs/superpowers/specs/2026-11-26-menu-thiet-lap-nhieu-tang.md`, chủ duyệt 26/11) | Nhóm VẬN CHUYỂN đọc bằng `vcSub` của dp-lib đợt B (24/11); nhóm con, mục đang sáng và cả thanh bên đọc bằng `MENU` (textContent, vì nhóm gập đóng là `[hidden]`). Bước 1, 8: nhóm con đúng bốn mục, đúng thứ tự. Bước 12: «không có Chính sách, Lý do» quét CẢ thanh bên |
| 5 | Đợt G1 (01/12, 6c56d4eee) đổi nút đỏ của hộp hỏi `.btn-danger` → `.nut[data-tong="nguy-hiem"]`; bộ tự trả lời 13/11 không thấy nút, kẹt ở «báo đã đóng» | Chỉnh bộ chọn y như tiền lệ `docs/evidence/2026-12-05-kho-chu-de/kich-ban/a2-smoke-order.mjs` |
| 5 | (bản D3 đã hạ khẳng định «trang con vẫn sáng mục Chính sách» thành dòng ghi nhận) | KHÔI PHỤC thành khẳng định |
| 8, 11 | ĐỔI Ý KIỂM: ADR-0128 Q1 (chủ duyệt 17/10) cho Quản trị thấy mục «Chính sách điều phối» (vào chế độ hẹp) | Bước 8: nhóm con của Quản trị có cả bốn mục, mục sáng là Lý do. Bước 11: ba dòng cuối VẬN CHUYỂN ở trang Tôi y như Toàn quyền (bước 7) |
| 10 | ĐỔI Ý KIỂM: Quản trị mở /chinh-sach-dieu-phoi nay vào chế độ hẹp (`veMocRieng`), không còn câu từ chối | Kiểm đúng hai ô hạn chốt (giá trị 300 / 120 của bản đang dùng), một nút «Lưu hạn chốt», không công tắc, không liên kết điều kiện, không lịch sử bản, thanh lưu đáy `hidden`; máy chủ trả 403 khi Quản trị đọc VÀ ghi chính sách đầy đủ, route hẹp trả đúng hai số. Câu từ chối cũ vẫn kiểm ở bước 12 (Bán hàng) |

## Kết quả 06/12/2026 (mã Nền tảng của bản chính d3b506407, không đổi mã; `AXE_JS` đặt)

- **Thử cố ý làm hỏng** (sửa tạm bốn chỗ: đảo thứ tự hai mục Lý do / Chính sách ở thanh bên, bỏ `cungSang` của trang Chính sách, cho Bán hàng thấy mục Lý do, để thanh lưu đáy hiện ở chế độ hẹp): đỏ đúng 5 bước đoán trước — 1, 8 (thứ tự nhóm con), 5 (mục sáng = null), 10 (thanh lưu đáy), 12 (thanh bên Bán hàng có «Lý do điều phối»); 9 bước còn lại đạt. Đã hoàn nguyên, `git status` sạch, build lại.
- Trước lượt thử hỏng, đọc CSS lộ một kiểm rỗng của chính bản chép (lượt chạy đầu 14/14 vẫn đạt với nó): «thanh lưu đáy không hiện» ở 1040 luôn đạt vì CSS giấu `.vc-bottom-bar` từ khổ 641; đã đổi sang đọc thuộc tính `hidden`, và lượt thử hỏng ở trên đỏ đúng chỗ này.
- **Nghiệm thu trên mã sạch: `CHINH SACH DIEU PHOI SMOKE OK (14 bước)`**, thoát 0, 11 ảnh (chỉ trên máy).
