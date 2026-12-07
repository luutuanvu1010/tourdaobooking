# ADR-0242 — Nền tảng là nguồn duy nhất của danh mục dịch vụ: thêm, sửa, xoá ngay trên màn «Dịch vụ và Giá»

- **Trạng thái:** **proposed** 2026-12-07. Chủ dự án yêu cầu (chat 7/12, nguyên văn): *«hãy áp dụng việc thêm, xóa, sửa dịch vụ đi, hiện tại chưa thể xóa dịch vụ từ bảng điều khiển, cũng không thể sửa»*. Đặc tả hỏi hướng: `docs/superpowers/specs/2026-12-07-them-sua-xoa-dich-vu.md`. Câu 1, chủ bấm **«A: Nền tảng duy nhất»**. Câu 2 (xoá gặp gì) và câu 3 (gộp giá ghi đè) chủ không trả lời ⇒ AI áp **khuyến nghị** của đặc tả, ghi ở Đ2, Đ3; chủ bác thì sửa. Lời chọn A là đồng ý hướng soạn, chưa phải duyệt văn bản này (Hiến pháp N3).
- **Loại:** việc lớn (dữ liệu, quyền, tiền: giá danh mục). **Cửa:** hai chiều trong bản này (mã đồng bộ còn nguyên, chỉ thôi gọi; dữ liệu Sheet còn trên Sheet); thành một chiều khi gỡ mã đồng bộ ở lần phát hành sau.
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt: 3** (Đ1–Đ3). Trang ghép ở cuối tệp.
- **Xây trên lỗi an toàn chưa sửa:** không (sổ `docs/quyen-hoan.json` không có mục mở chạm danh mục).
- **Thay một phần:** ADR-0201 Đ1 mục 1 và mục 4 (Sheet là nguồn; hai tên). ADR-0218 Đ1.3 (giá gốc phí đưa đón đọc từ Sheet) — giá gốc nay sửa trên Nền tảng, phần còn lại của ADR-0218 giữ. ADR-0186 (tác nhân `DONG_BO_DANH_MUC`): thôi dùng. ADR-0238 Phần 3 điều kiện «phải Ngừng bán trước khi Xoá»: thay bằng Đ3. **Giữ:** ADR-0201 Đ2 (không sửa mã), Đ3 (ảnh); ADR-0238 Thùng rác, điều kiện «còn vướng», quyền Xoá/Khôi phục; ADR-0058 nhóm; ADR-0146 công tắc Bán.

## Bối cảnh
Danh mục chép từ Google Sheet mỗi 15 phút (`src/modules/catalog/service.ts` `syncCatalog`). Trên Nền tảng chỉ sửa được lớp phủ: tên hiển thị, mô tả, ảnh (ADR-0201), giá ghi đè và ẩn (`catalog_override`). Thêm dịch vụ chỉ thêm ở Sheet; một dịch vụ tạo trên Nền tảng sẽ bị lần đồng bộ sau đánh dấu «Không còn trong Sheet» và ẩn khỏi lập đơn. Nút Xoá (bản 3.69) chỉ hiện sau khi đã Ngừng bán, nằm trong «⋯». Dữ liệu production hiện là demo (chủ 5/12).

## Đ1 — Nền tảng là nguồn duy nhất; thôi đồng bộ Sheet
1. Mã, tên, đơn vị, bốn giá, ba ghi chú và hai giá gốc phí đưa đón của mọi dịch vụ chỉ sinh và sửa trên Nền tảng. Dữ liệu đang có trong D1 là điểm xuất phát; Sheet không còn được đọc.
2. Bản này: Cron thôi gọi đồng bộ danh mục; nút «Đồng bộ ngay từ Google Sheet» và route `POST /api/catalog/sync` gỡ khỏi màn và trả 410; khối «lần đồng bộ gần nhất» gỡ khỏi màn. Mã đồng bộ (`sheet.ts`, `syncCatalog`, `planSync`) còn trong kho tới lần phát hành sau rồi gỡ (expand–contract hai lần phát hành).
3. Migration dữ liệu một lần (số kế tiếp, hiện là 0201): dịch vụ đang «Không còn trong Sheet» (`in_sheet = 0`) chuyển thành «Đã ngừng bán» (ghi `catalog_override.hidden = 1`, rồi `in_sheet = 1`). Từ đó `in_sheet` luôn bằng 1 và «đang bán hay không» chỉ do công tắc Ngừng bán quyết. Nhật ký một dòng cho cả lần chuyển.

## Đ2 — Thêm và sửa dịch vụ bằng một form; gộp giá ghi đè và tên hiển thị vào giá, tên chính
1. **Thêm:** nút «+ Thêm dịch vụ» trên màn đủ. Mã do máy cấp theo Hiến chương 5.26: `DV_` + 8 chữ hoa ngẫu nhiên (tiền tố `DV` khai ở bảng tiền tố). Mã cũ từ Sheet giữ nguyên (HC 2.1a).
2. **Sửa:** nút «Sửa» thay «Sửa chi tiết». Một form: tên, đơn vị (chọn trong các đơn vị Nền tảng đang tính được), giá người lớn (bắt buộc, số nguyên đồng ≥ 0), giá trẻ em / người già / em bé (để trống = không bán cho loại khách đó), ba ghi chú, giá gốc phí đưa đón mỗi khách và xe riêng, mô tả, ảnh. Không sửa mã.
3. **Gộp lớp phủ (migration cùng số với Đ1.3):** giá ghi đè đang có thành giá chính rồi bỏ phần giá của `catalog_override` (giữ cột `hidden`); tên hiển thị đang có thành tên chính, dòng `ctl_service_detail` đóng và mở dòng mới không tên hiển thị. Bỏ các nút «Ghi đè giá», «Bỏ ghi đè giá», «Giữ ghi đè».
4. Đơn đã lập không đổi: dòng đơn chụp tên và giá lúc lập.
5. Mỗi lần thêm/sửa: một lô ghi gồm dòng dịch vụ + dòng nhật ký (`catalog_item_created` / `catalog_item_updated`) ghi người, lúc, các trường trước → sau. Khoá lạc quan theo `updated_at`: hai người sửa cùng lúc thì người sau nhận 409 «Dịch vụ vừa được người khác sửa».

## Đ3 — Xoá một bước
1. Nút «Xoá» hiện thẳng trên dòng dịch vụ (cả màn đủ lẫn màn hẹp) cho người có Quyền xoá theo đúng `quyenXoaDichVu` hôm nay; không còn đòi Ngừng bán trước.
2. Lô ghi: câu gác «còn vướng» → ghi Ngừng bán (`catalog_override.hidden = 1`) → chèn dòng Thùng rác → nhật ký. Trigger `xoa_dv_trash_chua_tat` giữ nguyên (câu Ngừng bán chạy trước câu chèn trong cùng lô).
3. Giữ mọi điều kiện «còn vướng» của ADR-0238 (đơn chưa xong, mức hoa hồng, điều khoản, luật bán, phí đưa đón, giá mùa vụ…); câu báo nói rõ điều gì và bao nhiêu.
4. Khôi phục như cũ: Quản trị hệ thống, bắt buộc lý do, dịch vụ trở lại ở trạng thái «Đã ngừng bán».

## Quyền
Thêm và Sửa: ô có sẵn `admin.manage` (Quản trị, Quản trị hệ thống — cùng người sửa giá ghi đè và chi tiết hôm nay), tài khoản giữ quyền Đối tác bị từ chối. Không thêm mã thao tác. Xoá/Khôi phục giữ nguyên ADR-0238/0240.

## Đối chiếu (Oracle / MWG)
- **Oracle:** danh mục sản phẩm là dữ liệu gốc một chủ, sửa qua một lệnh có kiểm quyền và dấu vết; xoá là ngừng hiệu lực. ⇒ Đ1, Đ2.5, Đ3.
- **MWG:** sản phẩm sinh ở hệ lõi tự xây; bảng tính là công cụ giai đoạn đầu. ⇒ Đ1.
- **Chọn:** một nguồn (HC 1.4, Oracle 1), bớt một thành phần (vòng đồng bộ), giữ Thùng rác có sẵn. Kernel 18: K11 (danh mục tham chiếu, nay nhập tay có kiểm), K14 (bỏ hợp đồng tích hợp Google Sheet cho danh mục) — sửa tờ khai cùng lần lưu thi công.

## Hệ quả
- Một migration (Đ1.3 + Đ2.3); `docs/data-dictionary.json` + `npm run dict` nếu đổi nghĩa cột.
- Bài kiểm: thêm → có trong lập đơn; sửa giá → đơn mới giá mới, đơn cũ giữ giá; Cron không chạm danh mục; Xoá dịch vụ đang bán → vào Thùng rác và ngừng bán; còn đơn chưa xong → 409; Bán hàng / Đối tác → 403.
- Chủ: thôi sửa danh mục trên Google Sheet sau khi bản này lên.

## Trang ghép (CLAUDE.md §9)
1. **Bảng chạm và loại thực thể:** `catalog_item` (dịch vụ — nay nhận dòng do người tạo, không chỉ từ Sheet; cùng một loại thực thể), `catalog_override` (chỉ còn cờ Ngừng bán), `ctl_service_detail` (mô tả, ảnh), `ctl_service_transfer_price` (giá gốc phí đưa đón — nay người ghi thay vì Sheet), `ctl_service_trash` (không đổi). Không bảng nào nhận loại thực thể mới; không dữ liệu người.
2. **Bản đồ quyền chạm bảng:** ghi `catalog_item`, `ctl_service_detail`, `ctl_service_transfer_price` — `admin.manage` (trước: tác nhân đồng bộ ghi `catalog_item`/`ctl_service_transfer_price`, `admin.manage` ghi chi tiết); ghi `catalog_override.hidden` — `catalog.hidden.write` (không đổi) và lô Xoá của người có `data.trash`; đọc — không đổi (cổng `office`, danh mục lập đơn cho Đối tác/Thực tập qua `for-order`).
3. **Cổng canh cửa:** route mới `POST /api/catalog`, `PUT /api/catalog/:code` cổng `admin` (như các route ghi danh mục hôm nay) + `can(staff, "admin.manage")` + chặn `holdsPartner`; route ghi đè giá `PATCH /api/catalog/:code`, `POST …/ack`, `DELETE …/override` gỡ (trả 410) vì lớp giá ghi đè không còn; giao diện ẩn «+ Thêm dịch vụ», «Sửa» khi `can` sai. Nút «Xoá» đổi nghĩa ẩn/hiện: trước «đã ngừng bán VÀ quyenXoaDichVu», nay chỉ «quyenXoaDichVu» — máy chủ vẫn kiểm lại đủ (quyền, còn vướng). Nút «Đồng bộ ngay» gỡ; route trả 410 cho mọi người.
