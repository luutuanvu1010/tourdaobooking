# Số đo gói giao diện từng trang — đổi tên «Toàn quyền» thành «Quản trị hệ thống»

> Do máy đo ngày 2026-12-06 (kịch bản tạm của người thi công, cùng tuỳ chọn esbuild với `src/goi-trang-nhe.test.ts`: minify, es2022, cùng `define`). «Trước» = bản 3.70 (`d8eed87a7`); «Sau» = nhánh `claude/doi-ten-toan-quyen-78edf3`. Đơn vị: byte, chưa nén.
> Mỗi lần tên xuất hiện tăng 19 byte: esbuild thoát chữ có dấu thành `\xNN` / `\uNNNN`, «Toàn quyền» chiếm 18 byte, «Quản trị hệ thống» 37 byte. Cột «Lệch» = tăng thật − 19 × số lần.
> Trần duy nhất là trang Đơn hàng (`TRAN_ORDERS` = 125.420 byte): sau khi đổi vẫn dưới trần, KHÔNG nới.

| Trang | Trước | Sau | Tăng | Số lần tên | Lệch | Giải thích phần lệch |
|---|---:|---:|---:|---:|---:|---|
| `web/login.ts` | 98793 | 98812 | +19 | 1 | +0 |  |
| `web/giu-cho-dai.ts` | 1550 | 1550 | +0 | 0 | +0 |  |
| `web/huong-dan.ts` | 340177 | 340569 | +392 | 35 | -273 | rút chữ thừa ở ba nhóm Hướng dẫn (giữ trần 30 phút đọc) |
| `web/orders.ts` | 124973 | 125011 | +38 | 2 | +0 |  |
| `web/order-form.ts` | 267119 | 267195 | +76 | 4 | +0 |  |
| `web/order.ts` | 453268 | 453458 | +190 | 10 | +0 |  |
| `web/audit.ts` | 139396 | 139434 | +38 | 2 | +0 |  |
| `web/staff.ts` | 163956 | 164184 | +228 | 12 | +0 |  |
| `web/account.ts` | 219050 | 219145 | +95 | 5 | +0 |  |
| `web/catalog.ts` | 195493 | 195626 | +133 | 7 | +0 |  |
| `web/parties.ts` | 183747 | 183880 | +133 | 7 | +0 |  |
| `web/locations.ts` | 108630 | 108668 | +38 | 2 | +0 |  |
| `web/phi-don.ts` | 119970 | 120008 | +38 | 2 | +0 |  |
| `web/feedback.ts` | 150722 | 150779 | +57 | 3 | +0 |  |
| `web/home.ts` | 137355 | 137393 | +38 | 2 | +0 |  |
| `web/help.ts` | 339208 | 341151 | +1943 | 95 | +138 | trang «Phiên bản» mang nhật ký thay đổi: thêm mục 3.71, rút gọn 16 mục cũ |
| `web/gui-thong-bao.ts` | 104139 | 104179 | +40 | 2 | +2 | bộ nén đặt lại tên biến theo tần suất chữ (tắt đặt tên biến thì khớp đúng 19 × số lần) |
| `web/tai-xe.ts` | 99317 | 99355 | +38 | 2 | +0 |  |
| `web/xe.ts` | 101347 | 101385 | +38 | 2 | +0 |  |
| `web/xe-sua.ts` | 106572 | 106610 | +38 | 2 | +0 |  |
| `web/xe-chi-tiet.ts` | 116505 | 116543 | +38 | 2 | +0 |  |
| `web/giay-to-sap-het-han.ts` | 102983 | 103021 | +38 | 2 | +0 |  |
| `web/loai-giay-to-xe.ts` | 104631 | 104669 | +38 | 2 | +0 |  |
| `web/loai-giay-to-nguoi.ts` | 104732 | 104770 | +38 | 2 | +0 |  |
| `web/chinh-sach-dieu-phoi.ts` | 126824 | 126919 | +95 | 5 | +0 |  |
| `web/ly-do-dieu-phoi.ts` | 106868 | 106925 | +57 | 3 | +0 |  |
| `web/dieu-kien-xuat-ben.ts` | 110478 | 110535 | +57 | 3 | +0 |  |
| `web/chuyen-sua.ts` | 115057 | 115095 | +38 | 2 | +0 |  |
| `web/chuyen.ts` | 202250 | 202326 | +76 | 4 | +0 |  |
| `web/dieu-phoi.ts` | 153338 | 153395 | +57 | 3 | +0 |  |
| `web/cuoc.ts` | 102238 | 102276 | +38 | 2 | +0 |  |
| `web/cuoc-chuyen.ts` | 167290 | 167328 | +38 | 2 | +0 |  |
| `web/tro-ly-cai-dat.ts` | 122498 | 122555 | +57 | 3 | +0 |  |
| `web/sessions.ts` | 110203 | 110281 | +78 | 4 | +2 | bộ nén đặt lại tên biến theo tần suất chữ (tắt đặt tên biến thì khớp đúng 19 × số lần) |
| `web/giao-dien.ts` | 132294 | 132332 | +38 | 2 | +0 |  |
| `web/bang-gia-xe.ts` | 117272 | 117310 | +38 | 2 | +0 |  |
| `web/bang-ke-xe.ts` | 105396 | 105434 | +38 | 2 | +0 |  |
| `web/lich-xe-ban.ts` | 111206 | 111244 | +38 | 2 | +0 |  |
| `web/xe-dang-chay.ts` | 100238 | 100276 | +38 | 2 | +0 |  |
| `web/de-nghi.ts` | 107518 | 107556 | +38 | 2 | +0 |  |
| `web/ban.ts` | 103795 | 103833 | +38 | 2 | +0 |  |
| `web/khoa-thang.ts` | 106446 | 106503 | +57 | 3 | +0 |  |
| `web/so-cong-no.ts` | 111143 | 111200 | +57 | 3 | +0 |  |
| `web/chup-bu.ts` | 103338 | 103395 | +57 | 3 | +0 |  |
| `web/ve-kho.ts` | 318714 | 318790 | +76 | 4 | +0 |  |
| `web/quet-ve.ts` | 240221 | 240259 | +38 | 2 | +0 |  |
| `web/ve-doi-chieu.ts` | 101866 | 101923 | +57 | 3 | +0 |  |
| `web/ve-cai-dat.ts` | 101659 | 101716 | +57 | 3 | +0 |  |
| `web/hoa-hong-gioi-han.ts` | 100621 | 100678 | +57 | 3 | +0 |  |
| `web/dang-ky.ts` | 67950 | 67950 | +0 | 0 | +0 |  |
| `web/to-chuc.ts` | 113677 | 113715 | +38 | 2 | +0 |  |
| `web/phieu-dang-ky.ts` | 123828 | 123885 | +57 | 3 | +0 |  |
| `web/cho-xac-nhan.ts` | 102488 | 102526 | +38 | 2 | +0 |  |
| `web/dieu-chinh-cong-no.ts` | 107879 | 107936 | +57 | 3 | +0 |  |
| `web/phan-dinh.ts` | 119255 | 119331 | +76 | 4 | +0 |  |
| `web/hoa-hong.ts` | 210977 | 211148 | +171 | 9 | +0 |  |
| `web/cap-dai-ly.ts` | 130228 | 130323 | +95 | 5 | +0 |  |
| `web/han-muc-tra-sau.ts` | 101266 | 101323 | +57 | 3 | +0 |  |
| `web/luat-ban.ts` | 115967 | 116024 | +57 | 3 | +0 |  |
| `web/dac-diem-dich-vu.ts` | 119745 | 119783 | +38 | 2 | +0 |  |
| `web/nguoi-ban.ts` | 113275 | 113313 | +38 | 2 | +0 |  |
| `web/thiet-lap.ts` | 101370 | 101408 | +38 | 2 | +0 |  |
| `web/cai-dat-lap-don.ts` | 112057 | 112133 | +76 | 4 | +0 |  |
| `web/thung-rac.ts` | 118272 | 118424 | +152 | 8 | +0 |  |
| `web/khong-co-trang.ts` | 100144 | 100182 | +38 | 2 | +0 |  |
| `web/ngoai-mang.ts` | 99811 | 99849 | +38 | 2 | +0 |  |

Tổng 66 trang: 9120593 → 9126732 byte (+6139).
