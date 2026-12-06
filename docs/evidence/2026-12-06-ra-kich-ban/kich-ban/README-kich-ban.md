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
