# Nhật ký thi công ADR-0242 — Nền tảng là nguồn duy nhất của danh mục dịch vụ

- Kế hoạch: `docs/superpowers/plans/2026-12-07-adr-0242-ke-hoach.md`. ADR: `docs/adr/ADR-0242-nen-tang-la-nguon-duy-nhat-cua-danh-muc-dich-vu.md` (accepted 7/12).
- Worktree `.claude/worktrees/them-sua-xoa-dv`, nhánh `claude/them-sua-xoa-dich-vu`. Sổ này là hồ sơ có ngày: ghi lệch kế hoạch và quyết định lúc thi công, không sửa lại cho khớp về sau.

## Quyết định của điều phối (7/12/2026)

- **Migration 0201 không ghi dòng nhật ký** dù ADR-0242 Đ1.3 đòi «nhật ký một dòng cho cả lần chuyển»: bài acting-role (e) / ADR-0180 Đ2 cấm migration mới ghi thẳng `audit_log`. Điều phối chọn **không nới hàng rào**, trình chủ ở báo cáo cuối. Giá Sheet cũ bị thay vì thế không còn dấu vết trong nhật ký (dữ liệu production hiện là demo — chủ 5/12). **Hoàn tác** (nếu chủ chọn ghi nhật ký): thêm `0201` vào `MIGRATION_DA_AP` và khôi phục câu `INSERT` từ lần lưu `67129f0dd`. Lần lưu gỡ: `2b24d5c52`. Nhãn `catalog_source_migrated` («Chuyển danh mục sang Nền tảng») vẫn khai ở `src/shared/audit-actions.ts`, chờ chủ chọn.

## Đợt 1 — máy chủ (lần lưu `7769a6fb4` … `64ae14ddb`): lệch kế hoạch

1. **T2 — lính gác lô ghi:** hai câu chỉ-thêm (`ctl_service_transfer_price`, `ctl_service_detail`) tự gác theo `catalog_item.updated_at` = mốc ghi của CHÍNH lô, không dùng lính gác đọc `audit_log` (`wonGuard`), vì danh sách nợ `DOC_AUDIT_LOG_WONGUARD` chỉ chủ nới được. Lô thua khoá lạc quan không để lại dòng (đã quan sát bài đỏ khi bỏ lính gác).
2. **T2 — dọn phần ghi đè còn sót:** `PUT /api/catalog/:code` so giá «trước» bằng giá HIỆU LỰC (`applyOverride`) và dọn `prices_json` / `base_json` còn sót trong cùng lô — vì migration 0201 không chạm được `catalog_override` của dịch vụ đang ở Thùng rác (trigger 0199). Cũng chèn dòng chi tiết mới khi dịch vụ còn tên hiển thị cũ (gỡ để tên chính có hiệu lực), ngoài trường hợp mô tả đổi mà kế hoạch nêu.
3. **T2 — trùng mã:** `POST /api/catalog` va `UNIQUE` (mã ngẫu nhiên trùng, hiếm) ⇒ 409 `conflict` «Chưa thêm được dịch vụ. Hãy thử lại.» (câu không có trong kế hoạch; đã khai chờ chủ chọn ở bảng tham chiếu).
4. **T3:** ba route ghi đè cũ giữ cổng «dịch vụ đã xoá» (mã ở Thùng rác vẫn 410 `da_xoa` trước 410 `trang_cu`) để không nới hàng rào Thùng rác.
5. **T4:** nhật ký «Ngừng bán dịch vụ» (`catalog_hidden`) chỉ ghi khi câu ngừng bán thật sự đổi dòng (dịch vụ đang bán).
6. **T5:** dịch vụ ở Thùng rác lúc áp 0201: chỉ `catalog_item` đổi (trigger 0199 chặn ghi `catalog_override` và chèn chi tiết) — giá, tên hiệu lực không đổi; phần ghi đè còn sót do lệnh Sửa dọn (mục 2). Bỏ dòng nhật ký: xem «Quyết định của điều phối».
7. **T6:** `tests/e2e/catalog.mjs` viết lại không còn đọc Google Sheet thật (không cần mạng); `tests/e2e/thung-rac-cau-hinh.mjs` thêm dịch vụ bằng lệnh thật, xoá thẳng khi đang bán; lần lưu `64ae14ddb` sửa chữ báo bước 4 theo dịch vụ do kịch bản thêm.

## Đợt 2 — giao diện, bản dùng thử, tài liệu: lệch kế hoạch

1. **Máy chủ cộng thêm (ngoài đợt 2):** `CatalogAdminItemDto` có trường `phiDon { moiKhach, xeRieng }` (đọc `v_ctl_service_transfer_price` ở `GET /api/catalog/admin` và phản hồi của mọi route quản trị một dịch vụ). Lý do: `PUT /api/catalog/:code` coi thân thiếu `phiDon` là `null`, nên form không điền sẵn được giá gốc phí đưa đón thì lần Lưu nào cũng xoá mất giá đang có. Thay đổi cộng thêm, không phá hợp đồng.
2. **T7 — «Sửa» gộp cả «Ghi đè giá»:** phần «Nhóm dịch vụ» (Đổi nhóm, lịch sử nhóm) trước nằm trong bảng «Ghi đè giá» nay chuyển vào bảng «Sửa dịch vụ» cùng khối ảnh và tóm tắt giá mùa vụ. Bảng «Chi tiết dịch vụ» cũ và lời gọi `GET …/chi-tiet` (câu «Tên trên Sheet đã đổi») bỏ; dòng phụ «Tên trên Sheet» bỏ.
3. **T7 — đơn vị tính:** ô chọn gồm «theo người» (`perPax`) và «theo nhóm 2–20 khách/lượt» (`per2Pax`…`per20Pax`); đơn vị đang có mà ngoài danh sách được giữ làm một lựa chọn (kèm «(chưa tính được)» nếu `parseUnit` không nhận) để mở form không tự đổi đơn vị.
4. **T7 — huy hiệu thanh bên** (`GET /api/catalog/dem-xung-dot`): **chưa gỡ** — nay luôn 0 nên không hiện gì; gỡ cùng lần gỡ mã đồng bộ (đụng `web/shell.ts` ở gói mọi trang và bài `dem-xung-dot.test.ts`).
5. **T7 — luật dòng:** `src/shared/catalog-dong.ts` bỏ ba trạng thái `roi-sheet`, `lech-sheet`, `ghi-de` và `giaSheetKhiGhiDe`; ô lọc bỏ ba mục tương ứng.
6. **T8 — màn hẹp:** ngoài «Xoá» (đã đổi ở đợt 1), gỡ luôn nút «Đồng bộ ngay từ Google Sheet» và hàm `dongBoTuSheet` (route nay 410); tham số `thongBaoEl` của `veManHep` bỏ.
7. **T9 — bảng tham chiếu:** hàng «Sửa chi tiết» → «Sửa dịch vụ», «Ghi đè giá» → «Thêm dịch vụ» (cả hai `cho-chon`); bỏ hàng «Đồng bộ ngay từ Google Sheet», «Lưu chi tiết», «Giữ ghi đè», «Bỏ ghi đè giá». Khái niệm «Ghi đè giá» giữ (nhật ký cũ còn tên), nghĩa ghi «đã bỏ từ ADR-0242». Khái niệm mới «Chữ của bảng «Thêm dịch vụ» / «Sửa dịch vụ»» (`cho-chon`) gom nhãn ô, câu báo, câu 409 / 410, ba nhãn nhật ký.
8. **Ngoài kế hoạch — chữ Hướng dẫn và trợ lý:** sửa mục «Dịch vụ & giá» của Hướng dẫn Quản trị (bỏ ghi đè, đồng bộ; thêm Thêm / Sửa), «Tình huống hay gặp» (bỏ hai mục Sheet), Bán hàng (bỏ câu hỏi «chưa cập nhật giá từ Google Sheet»), Quản lý bán hàng. Bài «Lấy bảng giá mới từ Google Sheet» của Quản lý bán hàng **giữ tên bài** (nhật ký thay đổi 2.78 trỏ tới, bài kiểm `changelog.test.ts` canh) nhưng nội dung nói danh mục không còn lấy từ Sheet. Câu hộp «Khôi phục dịch vụ» đổi «mang giá đang có trên Google Sheet (giá ghi đè…)» → «giữ nguyên tên và giá như lúc xoá». Mô tả ô `catalog.sync` của trợ lý ghi «đã thôi dùng». Số đo C4 của `tro-ly-van-nghia.test.ts` về 11 / 9 / 51 (câu «Đổi mã tour…» bỏ cùng mục Sheet).
9. **T10:** sáu dịch vụ mẫu chèn thẳng bằng SQL khi gieo (mã cố định `DV_MAU…`, không qua route — route cấp mã ngẫu nhiên); bài `ban-dung-thu.test.ts` thêm một ca.
10. **T12 — kịch bản Chrome cũ lỗi thời:** `danh-muc-nhom-smoke.mjs` (bản lô 2) và `thung-rac-cau-hinh-smoke.mjs` (bản lô 2) gieo dữ liệu bằng `PATCH /api/catalog/:code` (nay 410) và bấm «Ghi đè giá» — sẽ đỏ ngay bước dựng dữ liệu. Không sửa (hồ sơ có ngày); kịch bản mới `docs/evidence/2026-12-07-them-sua-xoa-dv/kich-ban/dich-vu-gia-smoke.mjs` phủ thêm, sửa, ngừng bán / mở bán lại, xoá dịch vụ đang bán, xoá bị chặn vì còn vướng. Chép lại hai kịch bản cũ theo nghĩa mới: để lần sau.

## Còn treo, trình chủ

- Duyệt bỏ dòng nhật ký của migration 0201 (quyết định của điều phối ở trên).
- Chọn tên cho các chữ `cho-chon` mới (bảng tham chiếu: «Thêm dịch vụ», «Sửa dịch vụ», khái niệm «Chữ của bảng «Thêm dịch vụ» / «Sửa dịch vụ»»).
