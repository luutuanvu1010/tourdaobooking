# Kịch bản Chrome cũ chạm nút «Xoá» (ADR-0247) — 08/12/2026

Hồ sơ có ngày. Bản gốc và các bản chép trước giữ nguyên; chỗ nào cần sửa thì chép sang thư mục này (cùng tên tệp) và ghi căn cứ ở đây.

Mã chạy thử: nhánh `claude/nut-xoa-xe-giay-to-dia-diem`, lần lưu `7e211db3d`. Chạy từ gốc kho sau `npm run build:web`, mỗi lượt một `TMPDIR` riêng:

```
TMPDIR=$(mktemp -d) AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-08-nut-xoa-van-hanh/kich-ban/giay-to-nguoi-smoke.mjs
```

## `giay-to-nguoi-smoke.mjs` — bản chép 08/12

Bản gốc `…/2026-09-28-van-chuyen-1a/kich-ban/giay-to-nguoi-smoke.mjs` chạy trên nhánh này: **6 ✓ / 1 ✗**. Đỏ duy nhất là bước 2 (Toàn quyền, 1040), phép so
`assert.deepEqual(rows[0].buttons, ["Sửa sai", "Gia hạn"])` (dòng 94 của bản gốc): trang trả thêm `'Xoá'`. Nguyên nhân: nhánh thêm nút «Xoá»
(`data-action="xoa-giay-to"`, `nutXoaGiayTo` ở `web/parties.ts`) vào mỗi dòng giấy tờ hiện hành khi hàm quyền `quyenXoaGiayToNguoi` cho phép (ô «Quyền xoá» + ô ghi giấy tờ + cấp bậc);
tài khoản Toàn quyền của kịch bản có «Quyền xoá». Hành vi có chủ ý (ADR-0247); kịch bản ghim danh sách nút cũ.

| Bước | Bản gốc đòi | Nay (căn cứ) |
|---|---|---|
| 2, dòng giấy không số | nút `["Sửa sai", "Gia hạn"]` | `["Sửa sai", "Gia hạn", "Xoá"]` — «Xoá» đứng sau «Gia hạn», trước «Lịch sử» (`nutDong` ở `veGiayTo`, ADR-0247) |
| 2, dòng có số | `["Xem đủ số", "Sửa sai", "Gia hạn"]` | `["Xem đủ số", "Sửa sai", "Gia hạn", "Xoá"]`, cùng căn cứ |

Giữ nguyên, không nới: bước 1 (Quản trị KHÔNG có «Quyền xoá» ⇒ nút vẫn đúng `["Sửa sai", "Gia hạn"]` — chính là phép kiểm «không thấy nút»), bước 5 (hồ sơ cấp trên chỉ xem ⇒ không nút ghi nào), bước 4, 6, 7, mọi phép axe và mọi phép
so số che / nhật ký. Không bỏ bước nào. Thư viện `vc-lib.mjs` không chép: bản chép nạp bản gốc bằng `import()` động sau `dat-out.mjs` (đặt `OUT` về thư mục này, ảnh `.png` bị `.gitignore` chặn).

Kết quả bản chép trên mã `7e211db3d`: **7/7 ✓** (AXE_JS đặt), dòng cuối «GIAY TO NGUOI SMOKE OK (7 bước)».

## `xe-smoke.mjs` — không chép

Bản hiện hành là bản đợt B `…/2026-11-24-khung-goc-dot-b/kich-ban/xe-smoke.mjs` (bản đợt 0 `2026-10-29-…` ghi «Thay bằng» bản đó). Trên nhánh này **9 ✓ / 4 ✗** (2, 3, 8b, 9);
trên bản chính `e650d7d32` (dựng ở thư mục tạm, `npm ci`, `build:web`) **cùng 9 ✓ / 4 ✗, cùng bốn bước, cùng thông báo lỗi** ⇒ cả bốn là đỏ có sẵn, không do nhánh.

| Bước | Phép kiểm đỏ | Nhắm vào | Loại |
|---|---|---|---|
| 2 | `document.querySelector('.account-layout').children` ra `null` (`web/account.ts` không còn dựng lớp `.account-layout`) | `web/account.ts` — nhánh không chạm | (a) có sẵn |
| 3 | `eyebrow: false` thay vì `true` (kịch bản tìm lớp `.vc-eyebrow`; `web/account.ts` nay dựng tiêu đề nhóm là `h2#vc-eyebrow`, không còn lớp đó) | `web/account.ts` — nhánh không chạm | (a) có sẵn |
| 8b | `r.json.vehicle.status` lỗi vì lệnh API sau khi mở trang bằng trình duyệt nhận 401 | đăng nhập một nơi (ADR-0075): `env.as(ADMIN…)` đá phiên API của Quản trị; mã kịch bản, không phải trang (bước 8b ở 390 không có nút «Xoá» mới) | (a) có sẵn; README đợt B ghi từ 24/11 |
| 9 | `themXe` nhận 401 «Chưa đăng nhập…» | như 8b | (a) có sẵn; README đợt B ghi từ 24/11 |

Không sửa kịch bản này ở lượt này. Không có phép kiểm nào của `xe-smoke` đỏ vì nút «Xoá»: các bước chạm `web/xe-sua.ts` (8a, 8b, 9) hoặc `/xe` chạy tới phép so riêng của chúng, nút «Xoá» ở thanh nút cuối trang chỉ ở khổ rộng và 8a vẫn xanh.
Bước 8b và 9 chưa chạy tới phần giao diện nên điều này với 9 chỉ dựa trên lập luận theo diff (`web/xe-sua.ts` chỉ thêm nút «Xoá» vào thanh nút khổ rộng), không phải quan sát.
