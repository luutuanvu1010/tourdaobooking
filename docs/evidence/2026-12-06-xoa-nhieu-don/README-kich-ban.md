# Xoá nhiều đơn — kịch bản Chrome (06/12/2026)

Hồ sơ có ngày. Kịch bản `kich-ban/xoa-nhieu-smoke.mjs` thay phần trang Đơn hàng của `v1-nguoi-phu-trach.mjs` (lỗi thời từ ADR-0142); cách chạy ở đầu tệp, dòng của nó ở `docs/KICH-BAN-CHROME.md` («Xoá nhiều đơn»). Ảnh chỉ nằm trên máy (ADR-0215 Đ3).

Lần chạy đầu, nhánh `claude/xoa-nhieu-don-no-3b` (mã của bản 3.70 cộng phần sửa M2, M3), D1 tạm, có `AXE_JS`: **7/7 bước đạt** — 1a–1c ở khổ 390, 2a–2c ở khổ 1280 (năm đơn thử ⇒ «Đã xoá 2 đơn. Bỏ qua 3 đơn.», ba lý do đúng kèm mã đơn và tên khách, hai đơn sạch rời danh sách, ba đơn bị bỏ qua còn nguyên, không lỗi console, axe không vi phạm critical/serious), bước 3: tài khoản Quản trị không thấy nút «Chọn nhiều đơn» ở cả hai khổ.

Quan sát chặn thật (P16), cùng ngày:
- Tạm bỏ danh sách «Bỏ qua» ở `web/xoa-nhieu.ts` thì bước 1b và 2b đỏ: 5 ✓, 2 ✗, thoát 1.
- Chép lại bản gốc thì không còn khác biệt; dựng lại giao diện.

Sau khi sửa S1 (bảng kết quả bỏ trạng thái lúc chọn), kịch bản có thêm điều kiện «không có Đã xác nhận» ở bước 1b, 2b. Chạy lại được 7/7.

`kich-ban/thung-rac-smoke.mjs` là bản chép của `docs/evidence/2026-12-01-thung-rac/kich-ban/thung-rac-smoke.mjs`:
- Bản gốc đỏ ở bước 1–6 từ bản 3.68, vì lô 2 (CT-2) dời nút «Xoá» của trang đơn vào bảng «⋯».
- Bản chép mở «⋯» trước khi bấm, và soát thêm bảng «⋯» ở bước 4 và 7.
- Lần chạy ngày 06/12 trên cùng nhánh đạt **8/8 bước**.

Không phủ: nhánh «chưa rõ» (mất mạng giữa lượt) và hết phiên đăng nhập giữa lượt — khó dựng trên trình duyệt thật; luật thuần ở `src/shared/xoa-nhieu.test.ts`, phần trang ở `src/xoa-nhieu-web.test.ts`.
