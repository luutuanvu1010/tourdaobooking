# Rà kịch bản Chrome 06/12/2026 — bản chép chạy được trên bản chính

Hồ sơ có ngày. Lượt rà tìm kịch bản Chrome mà bảng `docs/KICH-BAN-CHROME.md` đang trỏ tới nhưng đã hỏng trên bản chính, rồi chữa bằng BẢN CHÉP ở thư mục này (bản gốc
và các bản chép trước là hồ sơ có ngày, không sửa). Mỗi bản chép giữ TÊN tệp cũ; mỗi chỗ đổi có dòng «[06/12]» ngay trong tệp, kèm quyết định làm căn cứ.

Mã chạy thử: bản chính `d3b506407` cộng nhánh tài liệu `claude/peaceful-lamport-b3cf5a` (bản chép Chính sách điều phối 06/12, chỉ tài liệu) — không sửa `web/`, `src/`.

## Cách chạy

Từ gốc kho, sau `npm ci` (nếu `node_modules` cũ) và `npm run build:web`. Mỗi lượt tự dựng máy thử riêng (D1 tạm + `wrangler dev` + Chrome ẩn), không cần mạng ngoài.
Ảnh ra ngoài kho (ADR-0215 Đ3): đặt `OUT`, hoặc để mặc định `/tmp/ra-kich-ban-0612*`. Chạy song song thì mỗi lượt một `TMPDIR` riêng.

```
TMPDIR=$(mktemp -d) OUT=/tmp/<thư-mục-ảnh> AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-06-ra-kich-ban/kich-ban/<tên>.mjs
```

## Loại giấy tờ — `danh-muc-giay-to-smoke.mjs` (việc 3)

Chép từ bản D3 `docs/evidence/2026-11-26-khung-goc-dot-d3/kich-ban/danh-muc-giay-to-smoke.mjs`. Bản D3 chạy lại 06/12: **6 ✓ / 5 ✗** (a, b, c, d, j — y như README đợt D3
ghi ngày 26/11): chỉ ở danh sách mục trang Tôi / thanh bên; mọi phần thân trang đạt. Danh sách mong đợi mới đã đối chiếu với bảng mục thật `src/shared/muc-giao-dien.ts`
(`trangToi`, `thanhBen`, `khoiThietLap`, `thanhTab`) cho bộ quyền ADMIN và SALES; kịch bản không tự tính từ bảng đó lúc chạy.

| Bước | Bản D3 đòi | Nay (căn cứ) |
|---|---|---|
| a | khối đầu trang Tôi của Quản trị: Danh bạ / Địa điểm / Loại giấy tờ cá nhân | thêm «Đơn chờ xác nhận» (ADR-0136 Đ6, lần lưu f375cc76d) và «Quét vé» (ADR-0175 Đ3, lần lưu 2042fe05f), sau «Danh bạ» |
| a, c | tab «Tôi» sáng ở hai trang giấy tờ (390) | tab «Thiết lập» sáng, tab «Tôi» không — đợt 0 khung chung (đặc tả 2026-10-28, chủ duyệt 28/10: K2 thanh tab theo bộ quyền, K2b trang mục lục Thiết lập; `TRANG.thietLap.cungSang`, `sangTabToi`) |
| b | «Loại giấy tờ cá nhân» ngay sau «Địa điểm» trong Thiết lập phẳng | Thiết lập nhiều tầng (đặc tả 2026-11-26-menu-thiet-lap-nhieu-tang, chủ duyệt «Duyệt cả ba», «Duyệt ảnh» 26/11): năm nhóm con của Quản trị; «Loại giấy tờ cá nhân» ở «Tài khoản & an toàn» sau «Quản lý tài khoản»; mở nhóm con trước khi bấm; nhóm con chứa trang tự mở, nhóm khác đóng (đặc tả §6) |
| c | nhóm VẬN CHUYỂN trang Tôi của Quản trị 10 dòng | thêm «Chính sách điều phối» trước «Lý do điều phối» (ADR-0128 Q1: Quản trị vào chế độ hẹp đặt hạn chốt) |
| d | thanh bên VẬN CHUYỂN: Điều phối xe, Xe đang chạy, Đề nghị chuyển khách, … | «Đề nghị chuyển khách» liền sau «Điều phối xe» trong nút gập «Điều phối» (đặc tả đợt 0, K3, chủ duyệt 28/10); «Loại giấy tờ xe» ở nhóm con «Danh mục vận chuyển»; nút Thiết lập tìm theo `aria-controls="nhom-thiet-lap"` (nút gập «Điều phối» đứng trước nó) |
| j | Thiết lập của Bán hàng chỉ «Hoa hồng đối tác» | «Đặc điểm dịch vụ» (ADR-0152), «Luật bán» (ADR-0146), «Hoa hồng đối tác», «Vé điện tử» (ADR-0153, ADR-0175 Đ1.4) — 4 mục nên phẳng; vẫn không mục danh mục giấy tờ. Phần cuối (mở thẳng hai trang → câu từ chối, không gọi API danh mục) nay chạy tới |

Vẫn so ĐÚNG cả danh sách ở mọi bước (không đổi sang «có chứa»). Kết quả bản chép 06/12: **11/11 ✓** (AXE_JS đặt).

## Điều phối xe — `dieu-phoi-smoke.mjs` (việc 2)

Hai bản chạy lại 06/12 (máy thử riêng, AXE_JS đặt): bản 29/9 `docs/evidence/2026-09-29-adr-0049/kich-ban/` **4 ✓ / 7 ✗**; bản đợt B
`docs/evidence/2026-11-24-khung-goc-dot-b/kich-ban/` **5 ✓ / 6 ✗** (1, 3, 4, 6, 7, 8). Không bản nào chạy trọn, nên bảng trỏ sang bản chép 06/12 của bản đợt B
(thư viện `dp-lib.mjs` bản đợt B dùng nguyên).

| Bước | Bản đợt B đỏ vì | Bản chép 06/12 (căn cứ) |
|---|---|---|
| 1 | lớp khối chuyến thiếu lớp mức tải `is-tai-*` (phép so hoãn) | thêm lớp mức tải theo `mucTai` (gói A+C Vận chuyển mục C3, lên production bản 1.88): T1, T3, T2 «thoáng», T5 «trống» |
| 3 | hộp «Xếp vào chuyến» không «đúng thứ tự giờ» | chuyến hợp lên đầu, rồi chuyến chỉ lệch giờ, rồi chuyến đầy; trong hạng theo giờ (C32, `luaChonChuyenXep`; lệch giờ chỉ nhắc — ADR-0096 Đ3.5); thêm: chuyến hợp duy nhất T5 đứng đầu |
| 4 | đọc cột «Chưa xếp» ngay sau dải «Đã xếp …» — trang hiện dải TRƯỚC khi tải lại lịch (`xong()` của `web/dieu-phoi.ts`), đọc trúng cột cũ (đạt 24/11, đỏ 06/12 khi máy bận) | chờ cột vẽ lại (tối đa 10 giây) rồi so đúng câu cũ |
| 7, 8 | danh sách mục thanh bên VẬN CHUYỂN của Quản trị / Kế toán theo menu cũ | menu theo việc (đặc tả 2026-10-14, chủ duyệt 14/10: «Xe & giấy tờ», «Giá & chi phí») và nút gập «Điều phối» (đặc tả đợt 0, chủ duyệt 28/10) |
| 1, 6, 8 | axe `label-content-name-mismatch` (serious) ở `.dp-leg`, `.dp-khoi` | **KHÔNG sửa phép so** — lỗi trợ năng thật của trang: tên đọc (`aria-label`) của thẻ chặng và khối chuyến không chứa chữ đang hiện. Ghi `BL-KB-TEN-DOC-DIEU-PHOI` ở `docs/BACKLOG.md` |

Khung hoãn (`hoan` / `nemHoan`) nay nêu MỌI phép so đã hoãn; bước 1 hoãn cả axe (không bỏ) để ảnh và các phép so sau vẫn chạy. Kết quả bản chép 06/12:
**8 ✓ / 3 ✗** — ba bước đỏ (1, 6, 8) chỉ ở axe nói trên, mọi phép so khác của ba bước đó đạt.

## Bộ tự trả lời hộp hỏi theo đợt G1 và các kịch bản nạp nó (việc 1)

**Nguyên nhân chung.** Đợt G1 gỡ lớp cũ (01/12, lần lưu 6c56d4eee) đổi nút đồng ý của hộp hỏi chung `hoiXacNhan` (`web/bang-truot.ts`) từ `.btn-danger` sang
`.nut[data-tong="nguy-hiem"]`. Bộ tự trả lời 13/11 (`docs/evidence/2026-11-13-buoc-1-khung-chung/kich-ban/hop-hoi-tu-dong.mjs`) chỉ tìm `.btn-danger` nên không trả lời;
kịch bản nào bấm qua hộp hỏi đều kẹt «hết giờ chờ». `web/` nay không còn lớp `.btn-danger`.

**`hop-hoi-tu-dong.mjs` (bản chép 06/12).** Cùng tên xuất `HOP_HOI_TU_DONG` (bản chép kịch bản chỉ đổi dòng import). Nhận cả hai thế hệ nút: nút đồng ý =
`[data-tong="nguy-hiem"]` hoặc `.btn-danger` trong `.sheet-foot-xac-nhan`, nút giữ = nút còn lại. Cách hỏi giữ y bản 13/11 (`window.__traLoiHopHoi`, không thì
`window.confirm`). Thêm cờ `window.__hopHoiTuDongTat` để bước muốn TỰ đọc nguyên văn hộp rồi tự bấm tạm tắt việc tự trả lời (bản 13/11 không có lối này nên bước K, T của
`hoa-hong-smoke` đỏ từ 25/11). Cờ cài đặt đổi tên (`__hopHoiTuDongG1`) nên trang lỡ được tiêm cả bản 13/11 vẫn cài được.

**`kiem-hop-hoi-tu-dong.mjs`** — bài kiểm riêng trên hộp hỏi THẬT (nút «Đặt lại PIN» của thẻ «Sales Một», Quản trị, 390): K1 «giữ nguyên» qua `__traLoiHopHoi` (hỏi đúng
câu một lần, bấm nút giữ, không gửi lệnh, không gọi `confirm`), K2 «đồng ý» qua `confirm` (bấm nút `data-tong=nguy-hiem`, gửi đúng một lệnh, hiện khối PIN mới), K3 cờ tạm
tắt (hộp đứng yên, kịch bản tự bấm được). Trên bản chính: **3/3 ✓**.

**Quan sát chặn thật (Hiến pháp P16), 06/12, sửa tạm `web/bang-truot.ts` trong bản làm việc rồi hoàn nguyên ngay, dựng lại `build:web` mỗi lần:**
- Phá A — nút đồng ý của `hoiXacNhan` mang `data-tong="nguy-hiem-pha"`: `kiem-hop-hoi-tu-dong` ĐỎ K1, K2 («hết giờ chờ: bộ tự trả lời đã hỏi»), K3 đạt; bản chép
  `t2b-danh-ba-smoke` ĐỎ phần B («hết giờ chờ: hồ sơ mới hiện dòng 'Công ty chủ'»).
- Phá B — nút giữ không đóng hộp (`giu.addEventListener("click", () => {})`): ĐỎ K1 («hết giờ chờ: hộp hỏi đóng sau khi bấm giữ») và K3; K2 đạt.
- Hoàn nguyên (`git checkout -- web/bang-truot.ts`, dựng lại): **3/3 ✓**, `web/` sạch.

| Kịch bản (bản bảng đang trỏ) | Chạy lại 06/12 | Nguyên nhân đỏ | Bản chép 06/12 |
|---|---|---|---|
| `t2b-danh-ba-smoke.mjs` (bản D1) | dừng ở phần B (A, A2 ✓) | G1: hộp hỏi gán «Công ty chủ» | chỉ đổi import — **3/3 ✓** |
| `hai-lop.mjs` (bản D1) | 7 ✓ / 2 ✗ | bước 5 G1 («Quên mọi máy»); bước 1 dải nhắc không còn `#mfa-strip` từ đợt 0 (đỏ cả lần chạy D1 27/11) | dải `#strips .dai[data-loai="bao-mat"]`, câu bỏ đuôi «— Bật ngay» (luật khung 30/10), nút «Bật ngay» riêng; phép so «dải biến mất sau khi bật» đọc lại dải mới (bản D1 luôn đúng) — **9/9 ✓** |
| `bang-dieu-khien-tro-ly-smoke.mjs` (bản D3) | 11 ✓ / 1 ✗ | bước l G1 («Khôi phục mặc định» không hỏi) | chỉ đổi import — **12/12 ✓** |
| `gio-don-smoke.mjs` (bản 01/12) | 3 ✓ / 2 ✗ | bước 3 chờ `.btn-danger` trực tiếp, bước 5 G1 | bộ chọn nút + import — **5/5 ✓** |
| `hoa-hong-smoke.mjs` (bản đợt C) | 49 ✓ / 10 ✗ | 1d, T: «Đã giao» → «Khách đã trả đủ» (chủ chọn 07/11, bảng tham chiếu); 12, 14 (14b đổ theo): hàng nút Danh bạ nay `.thanh-nut` (đợt D1); với bộ mới, K và T cần cờ tạm tắt | **59/59 ✓** (390 + 1040) |
| `va3-smoke.mjs` (26/9) | 0 ✓ / 2 ✗ | Quản lý tài khoản theo khuôn Danh sách đợt D1: `table.bang`, thẻ `.dong`, bảng chỉ hiện khi khối từ 800 | bước 1 mở ở 1280 (tiền lệ `hai-lop` D1 bước 6), đổi hai bộ chọn — **2/2 ✓** |
| `moc-chua-co-smoke.mjs` (29/9) | lần 1 chết ở dựng (ECONNRESET, ba lượt song song); chạy riêng 1 ✓ / 5 ✗ | máy chủ VẪN chặn 503 đúng; kịch bản cũ: giờ đón nhập / sửa ở «Đưa đón» (ADR-0047 Phần B) nên đơn lưu ra không có lượt đón; G1; cookie API bị đá (ADR-0075); trang Chính sách D3 + năm ô bắt buộc mới | **6/6 ✓** |
| `ho-tro-smoke.mjs` (bản G4) | **23/23 ✓** | — | không chép |
| `bang-nhap-smoke.mjs`, `gioi-han-smoke.mjs` (bản đợt C) | **25/25 ✓**, **10/10 ✓** | — | không chép |

## Kịch bản tự bấm nút hộp hỏi kiểu cũ (không qua bộ tự trả lời)

Cùng nguyên nhân G1 nhưng kịch bản tự chờ / bấm `.btn-danger` ngay trong mã. Chỉ xét kịch bản bảng đang trỏ. Bản chép đổi bộ chọn nút đồng ý sang
`[data-tong="nguy-hiem"]` (thường trong `.sheet-foot-xac-nhan`), cộng các chỗ cũ khác gặp trên đường — mỗi chỗ có dòng «[06/12]» và căn cứ.

| Kịch bản (bản bảng đang trỏ) | Chạy lại 06/12 | Đổi trong bản chép | Bản chép 06/12 |
|---|---|---|---|
| `xac-nhan-smoke.mjs` (26/10) | 6 ✓ / 3 ✗ (3, 3b, 7) | nút hộp hỏi G1; nút ảnh gửi khách đổi tên — văn phòng «Xem ảnh gửi khách» (bảng tham chiếu đợt 2, chủ chọn 05/11), Đối tác «Tạo biên nhận cho khách» (ADR-0182 Đ2) — phép so «người xét duyệt không thấy biên nhận» ở 2c của bản cũ tìm tên cũ nên luôn đúng; dải số Điều phối viết thường từ đợt B (ô «Chưa xác nhận») | **9/9 ✓** |
| `to-chuc-b1-smoke.mjs` (bản đợt E) | 5 ✓ / 4 ✗ | ba bộ chọn nút hộp hỏi G1 | **9/9 ✓** |
| `to-chuc-b2-smoke.mjs` (bản đợt E) | 13 ✓ / 9 ✗ | nút hộp hỏi G1 («Còn vé», «Đổi chế độ thành viên»); bước 1280-7c lập đơn Trả sau (ADR-0224 — đỏ từ 21/11, README đợt E) | **22/22 ✓** (cần mạng: khoá thử Turnstile) |
| `luat-ban-smoke.mjs` (30/10) | 8 ✓ / 4 ✗ (4, 6 cả hai khổ) | nút «Kết thúc ngay» của hộp | **12/12 ✓** |
| `phi-don-smoke.mjs` (bản D2) | 8 ✓ rồi dừng ở hộp «Tắt phí đưa đón?» | nút hộp hỏi G1 | **10/10 ✓** |
| `ve-qr-smoke.mjs` (bản D2) | 16 ✓ / 7 ✗ (8, 9, 9b cả hai khổ; 1040.10 đổ theo: kho dư 1 vé) | nút «Huỷ lô», «Mở ảnh» của hộp | **23/23 ✓** |
| `phi-don-don-smoke.mjs` (bảng trỏ bản 2026-11-phi-don) | bản gốc chết ở dựng (400, khoá cũ `phiDon`); bản đợt C dừng ở bước 1 | chép từ bản đợt C: Tóm tắt biểu mẫu là `section[aria-labelledby=tom-tat-title]` (khung gốc đợt A); dòng phí / «Tạm tính» dựng bằng `cap()` (khung gốc Chi tiết đơn) — đọc nhãn bằng nút chữ đầu; nút «Xác nhận đơn» (G2) và hộp hỏi (G1); bước dựng bật «Hiện riêng phí đưa đón trên biên nhận» để bước 4 vẫn kiểm khối phí riêng (ADR-0218 Đ3 gộp phí vào giá dịch vụ khi công tắc tắt; nhánh gộp có bài thuần `src/modules/receipt/gop-phi-don.test.ts`); bước 5 đổi chiều: câu nhắc «Đổi cấp cũng đổi phí đưa đón của các đơn chưa xác nhận.» nay HIỆN (ADR-0218 Đ1 bật lại) | **7/7 ✓** — mọi phép so số tiền giữ nguyên |

## Không xét lần này

- Kịch bản nạp bộ tự trả lời 13/11 hoặc tự bấm `.btn-danger` mà bảng KHÔNG trỏ tới (bản đã có bản chép thay, hoặc không có dòng nào nhắc): không chạy, không chép.
- Sổ hàng rào `docs/SO-HANG-RAO.md` còn vài dòng ghi đường dẫn bản cũ làm cơ chế (vd `2026-09-28-van-chuyen-1a/kich-ban/danh-muc-giay-to-smoke.mjs`,
  `2026-10-26-hoa-hong-thiet-ke-lai/kich-ban/hoa-hong-smoke.mjs`, `2026-10-30-luat-ban-dac-diem/kich-ban/luat-ban-smoke.mjs`): chưa trỏ sang bản chép vì bản chép chưa
  có lần quan sát chặn thật riêng (trừ bộ tự trả lời ở trên).
- Lỗi trợ năng của màn Điều phối xe (`BL-KB-TEN-DOC-DIEU-PHOI`): ghi sổ, không sửa mã Nền tảng ở lượt này.
