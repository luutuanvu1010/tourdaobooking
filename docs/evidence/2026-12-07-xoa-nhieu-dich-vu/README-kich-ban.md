# Xoá nhiều dịch vụ — kịch bản Chrome (07/12/2026)

Hồ sơ có ngày. Kịch bản `kich-ban/xoa-nhieu-dich-vu-smoke.mjs` theo khuôn `docs/evidence/2026-12-07-them-sua-xoa-dv/kich-ban/dich-vu-gia-smoke.mjs` và đặc tả `docs/superpowers/specs/2026-12-07-xoa-nhieu-dich-vu.md` (chủ duyệt 07/12 «Duyệt cả hai»). Cách chạy ở đầu tệp. Ảnh chỉ nằm trên máy (ADR-0215 Đ3).

Kịch bản phủ:
- Quản trị có «Quyền xoá» (không phải Quản trị hệ thống) tick dịch vụ: có «Chuyển 1 dịch vụ», không có «Xoá 1 dịch vụ» (1280 và 390);
- Quản trị hệ thống, 1280: hai dịch vụ sạch + TTB06 (còn đơn nháp) ⇒ hộp «Xoá 3 dịch vụ?» mang câu hộp xoá mới (không còn «không thể đảo ngược») ⇒ «Đã xoá 2 dịch vụ. Bỏ qua 1 dịch vụ.», mục «Bỏ qua» nêu TTB06 kèm câu còn vướng, ba lệnh xoá lẻ đều mang cờ `nhieuDichVu`; TTB06 vẫn đang bán;
- Quản trị hệ thống, 390: hai dịch vụ sạch ⇒ «Đã xoá 2 dịch vụ. Bỏ qua 0 dịch vụ.», không tràn ngang.

Lần chạy 07/12/2026, nhánh `worktree-xoa-dot-2`, D1 tạm, có `AXE_JS`: **3/3 bước đạt**.

Quan sát chặn thật (P16), cùng ngày: đặt `duocXoaNhieu = true` ở `web/catalog.ts` (nút hiện cho mọi người) ⇒ bước 1 đỏ (1 ✗, 2 ✓, thoát 1); hoàn nguyên bằng `git checkout -- web/catalog.ts`, dựng lại giao diện.

Không phủ: «chưa rõ» (mất mạng), hết phiên giữa lượt, lượt quá 50 dịch vụ (nút bị khoá theo cùng trần với «Chuyển N dịch vụ»); luật thuần ở `src/shared/xoa-nhieu.test.ts`, máy chủ ở `src/thung-rac-dich-vu.test.ts`.
