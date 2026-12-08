# Xoá lần hai toàn bộ đơn hàng thử (ADR-0245)

Chỉ chủ dự án chạy. Việc này xoá hẳn mọi đơn, sổ tiền, chuyến xe, vé đã cấp, mức hoa hồng và cấp độ đại lý trên bản chạy thật; đường quay lại duy nhất là điểm khôi phục ở bước 7 và bản sao lưu ở bước 5. Phần bị xoá và phần giữ lại: `docs/adr/ADR-0245-xoa-lan-hai-toan-bo-don-thu-ke-ca-don-co-tien.md` Đ1, Đ2.

**Đứng ở đâu.** Mọi lệnh dưới đây chạy trong Terminal, ở **một** thư mục: thư mục AI ghi kèm khi đưa lệnh (thư mục có tệp xoá đã đặt trần). Mở Terminal, gõ `cd` tới đúng thư mục đó rồi mới chạy.

**Ba điều giữ suốt buổi.**

- Không đặt `CI=1` trước lệnh ở bước 8, vì khi đó wrangler tự trả lời «yes» thay bạn.
- Từ bước 3 tới hết bước 10, tài khoản Quản trị hệ thống đừng lập đơn, ghi sổ, thêm mức hoa hồng hay cấp. Chế độ bảo trì không chặn tài khoản này.
- Kết quả của bước 1 (danh sách đơn) và tệp ở bước 4 (khoá tệp ảnh) có dữ liệu kín: đừng dán cho AI, đừng để trong thư mục dự án. Các khối «DÁN CHO AI» thì chỉ có số đếm, dán được.

Tạo sẵn một thư mục ngoài dự án để cất tệp của buổi này:

```bash
mkdir -p ~/tourdao-xoa-lan-hai
```

## Bước 1. Rà đơn thật

Lệnh này chỉ đọc. Nó liệt kê mọi đơn theo bên đặt và người lập, không in số điện thoại.

```bash
node scripts/xoa-don-thu-lan-hai/doc.mjs ra-don --db remote
```

Đọc danh sách và tự trả lời: có đơn nào của khách thật, hay khoản tiền nào thật không? Chú ý các dòng có chữ `[tài khoản đối tác]` và các đơn có ngày đi sắp tới. **Có dù chỉ một đơn thật thì dừng ở đây**, không làm các bước sau (ADR-0245 Đ0), và báo AI.

## Bước 2. Bật chế độ bảo trì

Đăng nhập bằng tài khoản Quản trị hệ thống, vào màn Tài khoản, bấm «Bật chế độ bảo trì» và chọn **120 phút**. Tới giờ dự kiến máy tự tắt, nên nếu gần hết giờ mà chưa xong bước 10 thì bật lại.

## Bước 3. Đếm

Lệnh này chỉ đọc. Nó đếm sáu con số của chốt chặn, số dòng mọi bảng và ghi lại vào một tệp để so sau khi xoá.

```bash
node scripts/xoa-don-thu-lan-hai/doc.mjs dem --db remote --ghi ~/tourdao-xoa-lan-hai/dem-truoc.json
```

Dán khối «DÁN CHO AI» cho AI. AI đặt đúng sáu số đó làm trần, sinh lại tệp xoá, chạy bài kiểm, rồi báo bạn thư mục để đứng cho các bước sau. Trước khi sinh, AI kiểm bản chính có migration mới hơn lúc soạn không.

## Bước 4. Xuất danh sách khoá tệp ảnh

Lệnh này chỉ đọc. Sau khi xoá dòng, Nền tảng không còn biết các tệp ảnh bàn giao và ảnh biên lai nằm ở đâu, nên phải ghi lại trước.

```bash
node scripts/xoa-don-thu-lan-hai/doc.mjs khoa-anh --db remote --ghi ~/tourdao-xoa-lan-hai/khoa-anh.txt
```

## Bước 5. Sao lưu ngay trước khi chạy

Thay `<thư mục cất>` bằng thư mục bạn vẫn dùng để cất bản sao lưu (xem `docs/KHOI-PHUC-DU-LIEU.md`). Giữ tệp vừa tạo, đừng xoá.

```bash
node scripts/sao-luu.mjs --dich "<thư mục cất>"
```

## Bước 6. Chạy thử tệp xoá trên bản sao lưu

Lệnh này không chạm bản chạy thật. Nó giải mã bản sao lưu vừa tạo vào một thư mục tạm trên máy, áp tệp xoá lên đó, đếm và soát lại, rồi tự xoá thư mục tạm.

```bash
node scripts/xoa-don-thu-lan-hai/chay-thu.mjs --sao-luu "<thư mục cất>/<tên tệp tourdao-….tar.gz.enc vừa tạo>"
```

Dán khối «DÁN CHO AI» cho AI. Chỉ đi tiếp khi dòng cuối là `KẾT LUẬN: ĐẠT`. Lệnh này soát ở mức chặt nhất, nên nếu dữ liệu vốn có sẵn một vi phạm từ trước thì nó báo `CHƯA ĐẠT` dù việc xoá không gây ra; khi đó xem dòng `viPhamMoiDoXoa` và để AI đọc rồi mới quyết.

## Bước 7. Lấy điểm khôi phục

Ghi lại mã (bookmark) lệnh này in ra, cùng giờ lúc chạy.

```bash
npx wrangler d1 time-travel info tourdao-sales-db
```

## Bước 8. Chạy thật

Wrangler hỏi trước khi chạy. Kiểm kỹ danh sách chỉ có **một** tệp tên `0001_xoa_don_thu_lan_hai_adr_0245.sql` rồi mới trả lời đồng ý.

```bash
npx wrangler d1 migrations apply tourdao-sales-db --remote --config scripts/xoa-don-thu-lan-hai/wrangler.jsonc
```

**Nếu lỗi có chữ `CHOT_CHAN_ADR_0245`:** chốt chặn đã dừng trước câu xoá đầu tiên, vì có dữ liệu mới sau lần đếm ở bước 3. Chưa có gì bị xoá. **Không khôi phục**, vì khôi phục sẽ làm mất chính dữ liệu mới đó. Chữ sau `CHOT_CHAN_ADR_0245` cho biết loại nào tăng; làm lại từ bước 1 để xem dữ liệu mới là gì.

**Nếu lỗi khác:** không chạy lại. Đưa cả cơ sở dữ liệu về điểm ở bước 7 rồi báo AI:

```bash
npx wrangler d1 time-travel restore tourdao-sales-db --bookmark=<mã ở bước 7>
```

## Bước 9. Đếm lại và soát dữ liệu

Lệnh đầu so với lần đếm ở bước 3; dòng cuối phải là `KẾT LUẬN: KHỚP`. Lệnh sau soát các bất biến dữ liệu; dòng cuối phải là «Mọi bất biến đạt» (cảnh báo có từ trước không tính).

```bash
node scripts/xoa-don-thu-lan-hai/doc.mjs dem --db remote --so ~/tourdao-xoa-lan-hai/dem-truoc.json
```

```bash
node scripts/audit-invariants.mjs --db remote
```

Dán khối «DÁN CHO AI» và dòng cuối của lệnh soát cho AI.

## Bước 10. Kiểm màn hình trên bản chạy thật

Vẫn bằng tài khoản Quản trị hệ thống: màn Đơn hàng, Sổ công nợ, Điều phối xe và khối «Đơn hàng» của trang «Dữ liệu đã xoá» phải trống. ADR-0245 mục «Xong khi» 4 còn yêu cầu lập một đơn cho khách lẻ và một đơn cho đối tác (khi chưa có cấp nào), xác nhận, ghi một lần thu, và thấy hoa hồng bằng 0. Hai đơn kiểm đó là đơn thử mới: kiểm xong thì huỷ rồi bấm «Xoá» để đưa vào «Dữ liệu đã xoá».

Thấy điều gì lạ thì chưa tắt bảo trì, báo AI trước.

## Bước 11. Nhập lại cấp và mức hoa hồng, rồi tắt bảo trì

Sau khi xoá không còn cấp độ đại lý và mức hoa hồng nào: đối tác không có hoa hồng, đối tác tự đăng ký không được gán cấp, không còn giảm phí đưa đón theo cấp và số gợi ý Trả sau theo cấp. Nhập lại ở màn Cấp độ đại lý **trước khi** tắt bảo trì, rồi đặt lại «Cấp cho đối tác tự đăng ký». Xong thì bấm «Tắt chế độ bảo trì» ở màn Tài khoản.

## Tệp ảnh trong kho

Tệp ảnh bàn giao và ảnh biên lai của đơn thử vẫn nằm trong kho tệp sau khi chạy; danh sách ở `~/tourdao-xoa-lan-hai/khoa-anh.txt`. **Chỉ dọn tệp ảnh trong kho sau khi đã kiểm xong và chắc không cần khôi phục nữa**, vì kho tệp chưa có sao lưu: khôi phục cơ sở dữ liệu sau khi đã dọn tệp thì dòng ảnh trở lại nhưng ảnh đã mất. Khi muốn dọn, nhờ AI soạn lệnh theo danh sách đó.

Riêng ảnh của các vé bị huỷ thì máy tự xoá khỏi kho sau 3 ngày, không cần dọn tay. Vì vậy sau 3 ngày, khôi phục cơ sở dữ liệu về điểm ở bước 7 sẽ đưa các vé đó trở lại nhưng không còn ảnh.

## Điều chưa kiểm được

Việc D1 trên bản chạy thật tự hoàn tác cả tệp khi hỏng giữa chừng chưa kiểm được (trên máy thử thì có hoàn tác). Vì vậy mới có quy tắc ở bước 8: lỗi khác chốt chặn thì khôi phục, không chạy lại.

## Dành cho AI

- Sinh tệp với trần thật (đứng ở gốc kho): `node --experimental-sqlite --no-warnings scripts/xoa-don-thu-lan-hai/sinh-tep-xoa.mjs don=N phieu_thu=N chuyen=N ve_da_cap=N muc_hoa_hong=N cap=N`, rồi `node --test src/xoa-don-thu-lan-hai.test.ts`, rồi lưu. Tệp đang lưu mang trần 0 («chốt đóng») tới lúc đó.
- Bằng chứng chạy thử 8/12 và các điều tìm thấy: `docs/evidence/2026-12-08-xoa-don-thu-lan-hai/BAO-CAO.md`.
- Thử trên dữ liệu mẫu: `CI=1 E2E_GIU_D1=1 npm run test:e2e` giữ lại các thư mục `tourdao-e2e-*` trong thư mục tạm; `node scripts/xoa-don-thu-lan-hai/chay-thu.mjs --d1 <thư mục> --tran-theo-ban-thu` chạy trọn vòng, `--tran-thap` cho thấy chốt chặn dừng.
- AI không chạy lệnh nào có `--remote` (`CLAUDE.md` §8). Thư mục này nằm ngoài `migrations/` nên không lọt vào bộ kiểm hay lần triển khai nào; quyết định hết hiệu lực khi tệp chạy xong (ADR-0245 Đ4).
