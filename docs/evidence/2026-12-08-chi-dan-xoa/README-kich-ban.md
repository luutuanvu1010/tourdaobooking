# Bằng chứng: nút «Xoá» ở chế độ xem như vai trò và chỉ dẫn khi xoá bị vướng (bản 3.80)

Đặc tả: `docs/superpowers/specs/2026-12-08-nut-xoa-va-chi-dan-khi-vuong.md` (chủ 08/12 «Duyệt cả ba»). Phần xem như theo ADR-0244 (proposed).

Kịch bản: `kich-ban/chi-dan-xoa-smoke.mjs` — Chrome thật, D1 tạm, khổ 390 và 1280, 3 bước mỗi khổ (a: Quản trị hệ thống xoá tài khoản Bán hàng còn đơn dở ⇒ mục chỉ dẫn có nút «Mở Đơn hàng», bấm sang Đơn hàng; b: Quản trị thật mở đơn có tiền ⇒ «⋯» có «Xoá», hộp chặn sớm hiện mục «chỉ Quản trị hệ thống xoá được» kèm cảnh báo chạm tiền, không nút; c: «Xem như vai trò Quản trị» thấy «Xoá» khi công tắc bật, mất khi tắt). Ảnh `.png` chỉ nằm trên máy (`.gitignore`, ADR-0215 Đ3).

Chạy từ gốc kho, sau `npm run build:web`:

```bash
AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-08-chi-dan-xoa/kich-ban/chi-dan-xoa-smoke.mjs
```

Thêm bước 3d (390): Quản trị hệ thống xoá dịch vụ TTB06 còn đơn chưa xong ⇒ mục chỉ dẫn có nút «Mở Đơn hàng»; dịch vụ vẫn đang bán (thay bước 5 lỗi thời của `dich-vu-gia-smoke.mjs`).

Kết quả 2026-12-08: 7/7 bước đạt. Bốn kịch bản Xoá cũ chạy lại: xem ghi chú dòng «Chỉ dẫn khi xoá bị vướng» ở `docs/KICH-BAN-CHROME.md` (một bước lỗi thời do 3.80, còn lại đỏ có từ trước). Quan sát chặn thật (P16) làm ở bài máy, không ở kịch bản này: gỡ dây công tắc ở nạp phiên và lệnh bật xem như ⇒ 2 bài `src/modules/auth/xem-nhu-vai-*.test.ts` đỏ; hoàn nguyên ⇒ xanh. Bỏ một mã khỏi bảng đích ⇒ `src/shared/chi-dan-vuong-xoa.test.ts` đỏ.

Ghi chú lúc chạy: tài khoản dựng sẵn của khung thử là «kiểu cũ» (chưa gán vai trò) nên KHÔNG nhận «Quyền xoá» qua công tắc (ADR-0240 Đ5) — kịch bản cấp thẳng. Chế độ xem như gắn theo phiên, nên lệnh bật / thoát gọi từ chính trang.

Không phủ: đơn còn khách trên chuyến (nút «Mở Điều phối xe» có `?ngay=`; luật thuần có bài ở `src/shared/chi-dan-vuong-xoa.test.ts`); vướng của dịch vụ, vai trò, cấp, mức (cùng hàm, khác màn); iPhone thật.
