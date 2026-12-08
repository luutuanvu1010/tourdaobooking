# Tính thử hoa hồng trên màn Tạo đơn — kịch bản Chrome (08/12/2026)

Hồ sơ có ngày. Kịch bản `kich-ban/tinh-thu-hoa-hong-smoke.mjs`: dựng môi trường theo khuôn `docs/evidence/2026-12-07-xoa-nhieu-dich-vu/kich-ban/xoa-nhieu-dich-vu-smoke.mjs`, thao tác màn Tạo đơn của Đối tác theo `docs/evidence/2026-09-26-mo-danh-muc-doi-tac/kich-ban/doi-tac-lap-don-smoke.mjs`; quyết định `docs/adr/ADR-0243-doi-tac-thay-hoa-hong-truoc-khi-gui-don.md`, phán quyết R6, R13 của sổ `docs/superpowers/plans/2026-12-07-mot-loai-khach-thi-cong-nhat-ky.md`. Cách chạy ở đầu tệp. Ảnh chỉ nằm trên máy (ADR-0215 Đ3).

Kịch bản phủ, ở mỗi khổ 390 và 1280 (tài khoản Đối tác mở sau cùng vì các trang dùng chung kho cookie):
- Bán hàng chọn dịch vụ có lượt đón: không có khối, không lần gọi tính thử nào; hàng cũ «Phí đưa đón | Tính khi lưu» đang hiện (đối chứng cho R6);
- thành viên lập thay tổ chức, form điền dở: không khối, không câu «Chưa tính được…», không lần gọi tính thử (R13);
- Đối tác chọn 2 người lớn × 500.000 (mức 10%): khối «Hoa hồng của bạn (dự kiến)» hiện Thành tiền 1.000.000 ₫, Hoa hồng 100.000 ₫, Bạn trả Công ty 900.000 ₫ và câu dự kiến; axe không vi phạm nặng;
- Gửi đơn: trang đơn, khối «Hoa hồng của bạn» có Tổng thành tiền / Tổng hoa hồng / Tổng giá đại lý cùng ba số; đơn trên D1 đúng tạm tính và bên đặt;
- lượt đón, phí đang áp (giá gốc 25.000 mỗi khách): khối có «Phí đưa đón 50.000 ₫», «Bạn trả Công ty 950.000 ₫»; mọi hàng `[data-phi-don]` đang ẩn (R6);
- dịch vụ thiếu giá gốc đưa đón, có lượt đón: hai dòng «Chưa tính được, sẽ tính khi gửi.»; nhãn «Bạn trả Công ty» một dòng (đếm dòng hiển thị thật) ở 390, 1280, 1060, 820 (R13).

Lần chạy 08/12/2026, nhánh `claude/dazzling-villani-8d2b36`, D1 tạm, có `AXE_JS`: **12/12 bước đạt**.

Quan sát chặn thật (P16), cùng ngày: bỏ vế `khoiCoDongPhi(…)` ở `datHangPhiCu` của `web/order-form.ts` (hàng phí cũ không ẩn nữa) rồi dựng lại giao diện ⇒ bước D3-390 đỏ (5 ✓, 1 ✗, thoát 1); hoàn nguyên tệp, dựng lại giao diện.

Không phủ: sửa nháp (khối không gắn — R11), mất mạng, hết phiên giữa lúc gõ; luật hiển thị ở `src/shared/tinh-thu-hien-thi.test.ts`, phần nối trình duyệt ở `src/tinh-thu-hoa-hong-web.test.ts`, máy chủ ở `src/modules/orders/tinh-thu-route.test.ts` và e2e `tests/e2e/tinh-thu-hoa-hong.mjs`.
