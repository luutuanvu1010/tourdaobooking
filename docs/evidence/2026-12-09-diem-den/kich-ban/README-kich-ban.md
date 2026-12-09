# Kịch bản Chrome trục «Điểm đến» (ADR-0253, phần ba bản 1 Task 6) — 09/12/2026

Hồ sơ có ngày. Nhánh `claude/diem-den-ban-1-999e07`. Chạy từ gốc worktree sau `npm ci` và `npm run build:web`, mỗi lượt một `TMPDIR` riêng, `AXE_JS` CÓ đặt (kiểm màu axe chạy thật):

```
TMPDIR=$(mktemp -d) AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-09-diem-den/kich-ban/diem-den-smoke.mjs
```

## `diem-den-smoke.mjs` (mới)

Hai trạng thái trên một D1 tạm: (A) một điểm đến (D1 mới) — form đặt đơn không ô, danh sách đơn / Điều phối / Danh mục không bộ lọc, màn «Điểm đến» một dòng «Mặc định» không nút «Tắt»; (B) sau khi gieo điểm đến thứ hai bằng route thật (thêm, bật, một nhóm) — ô ở form đặt đơn (hai lựa chọn), bộ lọc «Mọi điểm đến» ở danh sách đơn, Điều phối, Danh mục; màn «Điểm đến» hai dòng. Khổ 1280 + 390, axe mỗi khổ. Ảnh ở `../anh/` (chỉ trên máy, `.gitignore` chặn).

- Lượt đầu (mã `24b5ebf09`): **đỏ B2** — form đặt đơn không dựng ô «Điểm đến» khi có hai điểm đến. Nguyên nhân: `veODiemDen` gắn ô sau chỗ giữ `#buoc-slot`, nhưng thanh bước đã THAY chỗ giữ đó lúc nạp trang ⇒ `byId` ném lỗi. Sửa ở lần lưu kế tiếp (gắn sau `thanhBuoc.root`), có bài canh văn bản trong `src/diem-den-giao-dien.test.ts`.
- Sau sửa: **6/6 ✓** («DIEM DEN (ADR-0253) OK (6 bước)»).
- Thêm trạng thái (C) hai điểm đến mà một TẮT (lúc chuẩn bị điểm đến mới — tách hai luật: bộ lọc theo «có», ô form đặt đơn theo «đang bật»): form đặt đơn không ô; danh sách đơn, Điều phối, Danh mục vẫn có bộ lọc. Lượt cuối: **8/8 ✓** («DIEM DEN (ADR-0253) OK (8 bước)»), mã không đổi giữa hai lượt.

## Kịch bản cũ của các màn Task 5 đã đổi (một điểm đến — D1 mới)

| Kịch bản | Kết quả | Đỏ là gì |
|---|---|---|
| `2026-12-01-go-lop-cu-g2/…/a2-smoke-form.mjs` | OK | |
| `2026-12-05-kho-chu-de/…/a2-smoke-order.mjs` | OK | |
| `2026-12-07-xoa-nhieu-don-dot-2/…/xoa-nhieu-dot-2-smoke.mjs` | OK (7) | |
| `2026-12-08-nut-xoa-van-hanh/…/nut-xoa-van-hanh-smoke.mjs` | OK (7) | |
| `2026-12-08-tinh-thu-hoa-hong/…/tinh-thu-hoa-hong-smoke.mjs` | OK (13) | |
| `2026-12-06-ra-kich-ban/…/phi-don-smoke.mjs` | OK | |
| `2026-12-06-ra-kich-ban/…/dieu-phoi-smoke.mjs` | 8 ✓ / 3 ✗ (1, 6, 8) | có sẵn: axe `label-content-name-mismatch` của thẻ chặng / khối chuyến (đã ghi ở dòng Điều phối của `docs/KICH-BAN-CHROME.md`); bước 1 thêm chữ «Toàn quyền» → «Quản trị hệ thống» (đổi tên 3.71, sau ngày chép kịch bản) |
| `2026-11-24-khung-goc-dot-b/…/chuyen-smoke.mjs` | 13 ✓ / 3 ✗ (5, 9b, 9e) | có sẵn: chữ «Toàn quyền» → «Quản trị hệ thống» (5, 9b); axe `label-content-name-mismatch` (9e) |
| `2026-11-24-khung-goc-dot-b/…/chuyen-sua-smoke.mjs` | 12 ✓ / 1 ✗ (8) | có sẵn: khối «Xe trong ngày» hiện ở 390 — kịch bản tự ghi «đỏ SẴN, chờ xác nhận» |
| `2026-12-05-kho-chu-de/…/danh-muc-nhom-smoke.mjs` | dừng bước 1 | có sẵn: nút `#pull` («Đồng bộ ngay») đã gỡ ở ADR-0242; bản chính `origin/main` cũng không còn `#pull` |
| `2026-12-07-them-sua-xoa-dv/…/dich-vu-gia-smoke.mjs` | 4 ✓ / 1 ✗ (5) | có sẵn: câu đầu hộp «Xoá» bị vướng đổi thành `CAU_DAU_CHI_DAN` (`web/chi-dan-xoa.ts`, đã ở bản chính) |
| `2026-09-30-nhom-dich-vu/…/chip-nhom-smoke.mjs` | dừng sau bước dữ liệu | có sẵn: bộ chọn `.form-actions` của form đặt đơn không còn trên bản chính (đợt G2) |
| `2026-09-27-tu-choi-huy-hdv/…/hdv-viec-cua-toi-smoke.mjs` | dừng ở bước dựng dữ liệu | ghi lần thu qua API nhận 409 thay vì 201 — trước mọi trang, không chạm điểm đến. CHƯA chạy lại trên bản chính để chứng minh có sẵn |

Không chạy (chưa kiểm): `chon-hdv-lap-don-smoke`, `dat-gap-smoke`, `doi-tac-lap-don-smoke`, `ban-hang-phu-trach-smoke` (~5 phút), `to-chuc-b1/b2-smoke`, `xac-nhan-smoke`, `dat-coc-smoke`, `rut-doi-smoke`, `cap-nhat-khach-smoke`, `goi-bao-smoke`, `cuoc-smoke`, `dot-a-smoke`, `quyen-thieu-quan-tri-smoke`, các kịch bản Danh mục đợt D2. Chúng chạm cùng tệp nhưng ở trạng thái một điểm đến mã Task 5 không dựng gì thêm (bài `src/diem-den-giao-dien.test.ts`).
