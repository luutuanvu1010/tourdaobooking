# Kế hoạch: «Xoá hẳn» mọi loại trong «Dữ liệu đã xoá» (ADR-0291)

Một lần phát hành, thi công theo ba nhóm trên một nhánh. Nền: khung ADR-0288 (`src/shared/xoa-han-sql.ts`, `src/shared/xoa-han.ts`, `migrations/0243`, `web/xoa-han-don.ts`).
Không phát hành khi chủ chưa xác nhận Đ4 A và hai điều kèm (ADR-0291, dòng Trạng thái).

## Ruling của người soạn

1. **Phần đơn không đổi.** `ord_purge_ticket`, `ord_purge_log`, hai route của đơn giữ nguyên. Loại khác dùng vé và sổ mới, chung cho 15 loại: khoá (loại, mã).
2. **Dòng gốc ở lại** đúng bảng của nó, có `purged_at`; cột bắt buộc nhận giá trị giữ chỗ không mang thông tin; cột có ràng buộc duy nhất (biển số, khoá tên cấp…) nhận giá trị sinh từ mã. Dòng «đã xoá» của nó vẫn mở, nên mọi đường đọc đang lọc «đã xoá» lọc luôn; không dòng nào khôi phục được sau khi xoá hẳn.
3. **Còn dùng thì từ chối, xét ở hai lớp:** máy chủ đếm và nêu câu tiếng Việt; cơ sở dữ liệu từ chối cấp vé khi còn dòng ngoài trỏ tới. Cột trỏ bằng mã mà không có khoá ngoại (mã dịch vụ ở dòng đơn…) cũng phải xét.
4. **Phân loại mọi cột trỏ tới một loại** thành đúng một trong ba: thuộc riêng (xoá theo), chặn (từ chối), giữ (chỉ là dấu vết ai làm, hoặc sổ xoá, nhật ký). Danh sách khai trong mã; bài kiểm lấy cột từ lược đồ thật, cột chưa phân loại thì đỏ.
5. **Người thao tác:** hồ sơ có dòng ở `staff` (kể cả tài khoản đã xoá) bị từ chối; hồ sơ công ty chủ, vai trò có sẵn, điểm đến mặc định bị từ chối.
6. **Một lô một bản ghi**, trần 5 mỗi lệnh. Bản ghi cùng loại trỏ lẫn nhau (giấy tờ gia hạn, mức thay thế, hồ sơ đã gộp) đi chung lô nếu cùng được chọn, không thì từ chối và nêu tên.
7. **Quyền:** ô mới `data.purge` cho Toàn quyền và Quản trị. Quản trị đọc được các khối, không có «Khôi phục», không thấy khối tài khoản.
8. **Tiền riêng:** hồ sơ có khoản nộp, chuyến có tiền thuê: phải xác nhận chứng từ; phần mã giao dịch đã mất vào `bil_purged_bank_txn`.
9. **Kiểm dữ liệu:** thêm luật «không còn vé», «đã xoá hẳn thì có đúng một dòng sổ và không còn dòng riêng»; soát mọi luật cũ để dòng rỗng không sinh cảnh báo giả.

## Thứ tự

1. Bản đồ cột trỏ tới 15 loại, phân loại, bài kiểm đỏ khi thiếu.
2. Migration (số tạm: số lớn nhất ở mọi nhánh cộng một, soát lại lúc gộp): vé, sổ, `purged_at`, trigger nhường vé.
3. Nhóm 1 (dịch vụ, nhóm, đặc điểm, mức hoa hồng, cấp, vai trò) → nhóm 2 (hồ sơ, giấy tờ, phiếu đăng ký) → nhóm 3 (xe, giấy tờ xe, địa điểm, khu vực, điểm đến, chuyến). Mỗi nhóm: bài đỏ trước, xanh sau.
4. Route chung, tiêm ở gốc lắp ráp, quyền, nhật ký, kiểm dữ liệu.
5. Màn hình: ô chọn và «Xoá hẳn» ở mọi khối; hộp xác nhận dùng chung.
6. Mở rộng lệnh thử trên bản sao dữ liệu thật cho mọi loại.
7. Bảng kê dữ liệu chưa có nút «Xoá» (ADR-0291 Đ2).
8. Tài liệu, `kiem-truoc-nhap`, người kiểm độc lập, người chấm giao diện, runbook.

## Nhật ký thi công

- **Lời chủ 26/12/2026** (đáp câu hỏi về cách A và hai rủi ro), nguyên văn: «không, xoá ở đây tức là giống như đơn hàng : xoá khỏi giao diện đồng thời có bước xoá hẳn khỏi thùng rác, áp dụng với cả 15 loại dữ liệu». Ghi đúng: chủ không nhận cách A, muốn đủ hai bước cho 15 loại. Ruling 5 giữ trong mã (luật gốc còn cấm), ở một dòng của `scripts/xoa-han/khai.mjs`.
- **Lời chủ 26/12/2026 về luật gốc**, nguyên văn: «sửa luật gốc để đảm bảo thực thi kế hoạch được». Câu chữ sửa luật còn chờ chủ duyệt; phần hồ sơ người có tài khoản xây sau một hằng số, mặc định đóng.
- **Lời chủ 26/12/2026**, nguyên văn: «duyệt và bỏ mốc chờ, cần lên ngay» (trả lời câu hỏi duyệt câu chữ sửa Hiến chương 4.5, 5.5 và không chờ 7 ngày). Mở phần hồ sơ người có tài khoản. Phát hành sau khi chủ nhập và gắn tag luật gốc v5.0.0. Chủ chưa trả lời riêng hai rủi ro (bản sao luật trong dự án; ảnh không lấy lại được).
- **Hai tệp migration 0244, 0245, không gộp:** một tệp là 119 KB, vượt mức khoảng 100 KB mà D1 nhận (`src/d1-tam.test.ts`).
- **Số bản 3.123:** 3.122 đã thuộc đợt nhập kho nhóm (ADR-0289) trên bản chính.
- **Lệch ruling 3:** lớp cơ sở dữ liệu của «còn dùng thì từ chối» là câu gác chạy trong chính lô (`gacChan`) và khoá ngoại, không phải trigger cấp vé: vé đặt ở module nhật ký, module này không được đọc bảng của module khác.
- **Lệch ruling 6:** mục cùng loại trỏ lẫn nhau không đi chung lô; máy chủ xoá lần lượt và thử lại mục còn vướng cho tới khi không xoá thêm được.
- **Ảnh dịch vụ ở lại kho:** ADR-0201 Đ3 mục 2 cấm catalog xoá đối tượng kho; dòng dữ liệu trỏ tới ảnh vẫn mất.
- **Đủ hai bước cho cả 15 loại:** đã soát nút «Xoá» ở giao diện (`web/*.ts` gọi `…/xoa`): dịch vụ, nhóm, đặc điểm, mức hoa hồng, cấp, vai, hồ sơ, giấy tờ hồ sơ, phiếu đăng ký, xe, giấy tờ xe, địa điểm, khu vực, điểm đến, chuyến xe. Không loại nào thiếu. Bước hai: ô chọn và «Xoá hẳn» ở mọi khối.
- **Phá thử 26/12:** bỏ vế vé của trigger, quên khai một cột, bỏ câu gác trong lô, bỏ hai giới hạn của hồ sơ người: đều đỏ, đã hoàn nguyên.
- **Giới hạn (a) «mọi vai đã đóng»:** «Xoá» tài khoản không đóng dòng vai và quyền (để khôi phục được); lô xoá hẳn xoá sạch chúng. Tài khoản phải đã ngưng, đã «Xoá», không còn phiên.
- **Chặn chặt hơn đơn:** người từng lập một đơn còn đó, từng thu tiền, từng phụ trách đơn thì chưa xoá hẳn được.
- **Không xoá được cho tới khi gỡ chỗ vướng:** hồ sơ có hồ sơ khác đã gộp vào (hồ sơ đã gộp không có bước «Xoá» riêng); nhóm dịch vụ mà dịch vụ còn đó đang hoặc từng thuộc về.
- **Bảng kê loại chưa có nút «Xoá»:** `docs/superpowers/specs/2026-12-26-bang-ke-du-lieu-chua-co-nut-xoa.md`.
- **Lời chủ 26/12/2026** về hai rủi ro (bản sao luật trong dự án còn cũ; ảnh đã xoá hẳn không lấy lại được, HC-5.19), nguyên văn: «chấp nhận». Về HC-4.2 (một người tự xoá hẳn đối tác, chuyến xe có tiền, không cần người thứ hai duyệt), nguyên văn: «có». Đã ghi khoá cho phép ở cả hai mục của `docs/quyen-hoan.json`.
- **Luật gốc v5.0.0** đã nhập `main` và gắn tag (4dfa586).
- **Kiểm trước nhập** trên ff19e9cab: ĐẠT (typecheck, 13.309 bài, e2e 120/120, đo khung). Sau đó chỉ đổi tài liệu và `docs/quyen-hoan.json`.
- **Sau người kiểm độc lập (26/12):** sửa hai lỗi nặng: phiếu xoá dữ liệu cá nhân kẹt vì chạm giấy tờ đã xoá hẳn; xoá giấy tờ kéo theo mọi ảnh chưa nối của hồ sơ. Đã rà mọi câu `UPDATE` trên 16 bảng gốc, `orders`, `staff`, `pty_person`, `pty_organization`: chỉ ba câu ẩn danh của parties chạy hàng loạt, cả ba nay bỏ dòng đã xoá hẳn; các câu còn lại sửa đúng một bản ghi theo mã.
- **Giới hạn (a) đúng chữ luật:** thay cách hiểu cũ ở trên («lô xoá hẳn xoá sạch vai»). Còn vai hay quyền mở thì từ chối; hôm nay chưa có lệnh đóng hết vai, nên **chưa xoá hẳn được hồ sơ người có tài khoản** (ADR-0291 «Làm rõ khi thi công» mục 3).
- **Số câu D1 ca xấu nhất:** 5 người có tài khoản, người sau chỉ xoá được khi người trước đã xoá, xếp ngược: 655 câu một lời gọi (trần 1.000), có bài canh.
- **Nợ sau vòng sửa này:** (1) lệnh đóng mọi vai và quyền của người đã ngưng (thiếu thì chưa xoá hẳn được người có tài khoản); (2) «Đã chọn 50 trên n» chưa có bài tự động, chỉ sửa chữ; (3) chưa chạy `npm test` cả bộ và kiểm trước nhập trên bản này (chủ giới hạn thời gian; GitHub kiểm đủ bộ lúc `day-len`).
- **Bản phát hành 3.124 từ chối người còn vai hay quyền mở**, tức thực tế chưa xoá hẳn được người có tài khoản (tài khoản buộc còn ít nhất một quyền). Đang hỏi chủ: A tự đóng vai, quyền trong lô (bản sau); B giữ từ chối. Chưa trả lời.
- **Kiểm:** bỏ lượt `kiem-truoc-nhap` trên máy cho mã cuối theo lời chủ («tôi chỉ cho phép thêm 5 phút nữa»); GitHub kiểm đủ bộ lúc `day-len`. Trên máy: typecheck, bài liên quan, e2e `xoa-han-loai` + `thung-rac` 5/5. Người kiểm độc lập lượt hai (5 phút) xem tới f4e986837; f46d1ed02 trở đi chưa qua kiểm độc lập.
- **Số bản đổi thành 3.124:** 3.123 (thẻ «Đối tác nợ») của phiên khác lên bản chạy thật 20:38 26/12, trước nhánh này; đã gộp `origin/main` c16d37657.
- **Lượt thử trên bản sao dữ liệu thật** (chủ chạy tối 26/12, bản sao 20:17): ĐẠT; dịch vụ 169/169, vai trò 9/9, phiếu đăng ký 9/9, địa điểm 9/9, điểm đến 3/3, hồ sơ 0/4 (có tài khoản, đúng giới hạn); không bảng nào lệch.
