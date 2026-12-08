# Bằng chứng: từng vé của đơn và xoá nhiều đơn tự bỏ lượt quét (bản 3.77)

Đặc tả: `docs/superpowers/specs/2026-12-08-xem-tung-ve-cua-don.md` (chủ 08/12 «Cho tự bỏ lượt quét», «Giữ, làm đi»).

Kịch bản: `kich-ban/xem-tung-ve-smoke.mjs` — Chrome thật, D1 tạm, khổ 390 và 1280, 4 bước mỗi khổ (a: danh sách từng vé của Quản trị hệ thống; b: bỏ lượt quét bằng tay; c: Kế toán thấy mà không có nút; d: xoá nhiều đơn tự bỏ lượt quét). Ảnh `.png` chỉ nằm trên máy (`.gitignore`, ADR-0215 Đ3).

Chạy từ gốc kho, sau `npm run build:web`:

```bash
AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-08-xem-tung-ve/kich-ban/xem-tung-ve-smoke.mjs
```

Kết quả 2026-12-08: 8/8 bước đạt. Quan sát chặn thật (P16): sửa cố ý `web/ve-tung-ve.ts` cho nút «Bỏ lượt quét» hiện bất kể `boLuotDuoc` ⇒ bước 1c và 2c đỏ; hoàn nguyên ⇒ xanh.

Bản 3.79 (thi công dưới số 3.78; đặc tả mục 8, chủ «Xóa lẻ tự bỏ lượt…»): thêm bước e (nút «Xoá» ở trang đơn tự bỏ lượt, huỷ, xoá trong một lần bấm) và f (đơn có khoản thu: máy không huỷ, lượt quét giữ nguyên). Kết quả 2026-12-08: 12/12 đạt. Quan sát chặn thật: sửa cố ý `web/order.ts` cho `tuHuy` luôn sai ⇒ 1e, 1f đỏ; hoàn nguyên ⇒ xanh.

Không phủ: đơn đã huỷ còn giữ vé (nút «Huỷ vé» từng dòng — dữ liệu thật hiện không có đơn nào như vậy, R-VDT-10 sạch); lượt 50 đơn; mất mạng giữa lúc bỏ lượt quét (luật thuần có bài ở `src/shared/xoa-nhieu.test.ts`); iPhone thật.
