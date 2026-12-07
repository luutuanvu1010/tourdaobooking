# Xoá nhiều đơn đợt 2 — kịch bản Chrome (07/12/2026)

Hồ sơ có ngày. Kịch bản `kich-ban/xoa-nhieu-dot-2-smoke.mjs` chép từ `docs/evidence/2026-12-06-xoa-nhieu-don/kich-ban/xoa-nhieu-smoke.mjs` (hồ sơ 3.70, giữ nguyên) và đổi theo đặc tả `docs/superpowers/specs/2026-12-06-xoa-nhieu-don-dot-2.md` (bản 3.73). Cách chạy ở đầu tệp. Ảnh chỉ nằm trên máy (ADR-0215 Đ3).

Kịch bản phủ:
- «Chọn tất cả» tick mọi đơn đang hiện, nút đổi «Bỏ chọn tất cả», bấm lại thì bỏ hết;
- hộp «Xoá 6 đơn?» có câu báo đơn còn vé / còn khách sẽ bị huỷ trước;
- sáu đơn mỗi khổ ⇒ «Đã xoá 5 đơn (2 đơn máy huỷ trước). Bỏ qua 1 đơn.»: hai đơn sạch, đơn đã thu tiền (khoản thu còn trong sổ), đơn còn vé và đơn còn khách trên chuyến chưa chạy (máy huỷ: vé trả, khách rời chuyến) bị xoá; đơn vừa có tiền vừa còn vé bị bỏ qua với câu «huỷ tay trước để Kế toán lo phần tiền», vẫn đã xác nhận và giữ vé;
- tài khoản Quản trị không thấy nút «Chọn nhiều đơn» ở cả hai khổ.

Lần chạy 07/12/2026, nhánh `worktree-xoa-dot-2` (mã của 3.73), D1 tạm, có `AXE_JS`: **7/7 bước đạt** (1a–1c khổ 390, 2a–2c khổ 1280, bước 3).

Quan sát chặn thật (P16), cùng ngày: tạm thay lệnh huỷ ở `web/xoa-nhieu.ts` bằng «không huỷ» thì bước 1b, 1c, 2b, 2c đỏ (3 ✓, 4 ✗, thoát 1); hoàn nguyên bằng `git checkout -- web/xoa-nhieu.ts`, dựng lại giao diện.

Sau khi người chấm giao diện (07/12) báo ba điểm Nhỏ — S8 nút «Chọn tất cả» dính ô lý do, S9 câu tóm tắt kém nổi, S10 câu báo huỷ trước dài và dễ hiểu nhầm — đã sửa (nút bọc trong đoạn văn để có khoảng cách, cỡ `--fs-step-7`, câu ngắn lại; không thêm luật bố cục riêng vì trần ADR-0222 Đ7a) và chạy lại: 7/7 đạt.

Ghi chú khung thử: lập đơn qua API sau lượt trình duyệt đầu đứt kết nối (ECONNRESET) hai lần liên tiếp, nên kịch bản dựng cả hai bộ đơn trước khi mở trang. Chưa tìm nguyên nhân.

Không phủ: «Đã huỷ, chưa xoá» (cần chuyến đang chạy), «chưa rõ» (mất mạng), hết phiên giữa lượt, lượt 50 đơn; luật thuần ở `src/shared/xoa-nhieu.test.ts`, máy chủ ở `src/thung-rac-don.test.ts`.
