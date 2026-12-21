# Sổ điều phối thi công ADR-0279 — đơn đại lý theo số đại lý phải trả Tour Đảo

> Phiên THI CÔNG (P15), không tự nghiệm thu (N8). Chuẩn: `docs/adr/ADR-0279-don-dai-ly-theo-no-voi-tour-dao.md` (chủ duyệt 21/12/2026 «Duyệt, mọi vai») và đặc tả `docs/superpowers/specs/2026-12-21-khach-da-tra-du-don-dai-ly-theo-gia-dai-ly.md`. Kế hoạch: `2026-12-21-adr-0279-don-dai-ly-theo-no-ke-hoach.md` (bảng 7 việc, trạng thái sống ở đó). Nhánh `claude/agitated-goldwasser-212409`, cắt từ bản chính `70d76fa89`, đã gộp nhánh tài liệu `claude/dac-ta-don-doi-tac-chi-gia-dai-ly` (`8547638d2`). Hồ sơ có ngày: viết xong là đóng băng.

## 1. Câu hỏi cho chủ (gom một lần; phần phụ thuộc đã DỪNG, phần còn lại đã làm)

### Câu 1 (lớn, chạm luồng tiền) — «thay» hay «thêm» điều kiện?
ADR Đ1 mục 2 viết: **thay** «phải thu bán lẻ còn lại > 0 thì chặn» bằng «Công nợ còn lại > 0 thì chặn». Cả 11 tiêu chí nghiệm thu chỉ thử chiều **gỡ kẹt** (đại lý trả đủ thì qua; chưa trả đủ và bán lẻ cũng còn thiếu thì chặn). Không tiêu chí nào nói tới ca: **khoản thu bán lẻ đã ghi đủ (đại lý đang giữ tiền khách) mà đại lý chưa nộp đủ cho Tour Đảo**.
- Làm đúng chữ «thay» thì ca đó **bị chặn**. Hôm nay nó qua: hướng dẫn viên bấm «Khách đã trả đủ» cuối tour, đại lý nộp sau, Kế toán bấm «Hoàn thành» khi tiền về.
- Thử thật: 35 bài kiểm cũ đỏ, trong đó có ví dụ C-1 của ADR-0079 (ADR-0279 ghi «Giữ»), sổ vàng SV-DC-02 và SV-SK-04, các bài nhắc hạn của ADR-0181 (đơn đã «Khách đã trả đủ» mà còn nợ). Luồng nhắc hạn của ADR-0181 gần như không còn đất dùng.
- Hai văn bản đã duyệt mâu thuẫn nhau ở ca này (ADR-0279 Đ1 mục 2 so với sổ vàng và ADR-0079 «Giữ»), nên người thi công **không tự hoà giải** (CLAUDE.md §2).

| Phương án | Được | Mất |
|---|---|---|
| **(a) Chỉ gỡ kẹt — đã làm tạm** | Đủ 11 tiêu chí; không luồng nào đang chạy bị chặn thêm; không sửa sổ vàng | Lệch chữ «thay» của Đ1 mục 2; đơn vẫn có thể ở bước «Khách đã trả đủ» khi đại lý còn nợ (như hôm nay) |
| (b) Chặn luôn theo đúng chữ | Đúng câu của chủ «chỉ quan tâm số đối tác phải thanh toán cho Tour Đảo» | Hướng dẫn viên không bấm được cuối tour khi đại lý chưa nộp; phải sửa 35 bài, sổ vàng, và xét lại ADR-0181 |

**Khuyến nghị: (a) cho bản này.** Muốn (b) thì nên có một quyết định riêng nêu đủ hệ quả. Đổi sang (b) trong mã là bỏ đúng một vế (`input.so.conLai > 0`) ở `lyDoChuaGiaoDuoc`; hai bài mang chữ «CHỜ CHỦ QUYẾT» đổi theo.

### Câu 2 — đơn mang dấu Tắt (công tắc ADR-0178) do người KHÁC bên đặt lập
Đ1 mục 6 miễn cổng máy chủ cho khoản máy ghi, và tiêu chí 9 đòi «đơn văn phòng lập giùm đại lý, mang dấu Tắt ⇒ vẫn bấm được». Thực tế:
- Đơn văn phòng lập **không bao giờ mang dấu** (dấu chỉ đặt khi tài khoản Đối tác lập đơn), nên đơn văn phòng lập giùm lúc công tắc Tắt **bấm được** (có bài).
- Đơn đại lý tự lập lúc công tắc Tắt (mang dấu Tắt, người lập chính là bên đặt) **bấm được** (có bài).
- Đơn mang dấu Tắt mà người lập **không phải** bên đặt (thành viên của tổ chức đối tác lập đơn đứng tên tổ chức; đơn bị đổi bên đặt sau khi lập): trigger `bil_receipt_partner_channel` (0144) **chặn** khoản máy ghi, và ADR cấm đổi lớp cơ sở dữ liệu (Đ1 mục 8, «không migration»). Đã quan sát bằng bài `src/modules/billing/kenh-thu-cong.test.ts`.

**Đã làm tạm:** loại đơn thứ ba giữ luật cũ (so giá bán lẻ, câu «Còn thiếu …»), không lỗi máy chủ, không ghi gì. **Khuyến nghị: chấp nhận.** Chưa kiểm công tắc trên bản chạy thật đang Bật hay Tắt (ghi nhớ 7/11 nói đang Bật). Muốn loại đơn này cũng qua thì cần một migration nới trigger cho khoản máy ghi, tức một quyết định mới.

### Câu 3 — chữ trong Hướng dẫn (chưa viết câu nào mới)
- Hướng dẫn Kế toán: đã **gỡ** dòng «Bấm Xác nhận khách đã trả đủ: không…» vì nay sai. Chưa thêm câu nói Kế toán bấm được. Đề nghị thêm vào mục «Hoàn thành đơn»: (a) «Bạn cũng bấm được [[Xác nhận khách đã trả đủ]] ở bước trước đó.» **(khuyến nghị)**; (b) «Bước Khách đã trả đủ: bạn, hướng dẫn viên của đơn hoặc Quản trị bấm.»; (c) không thêm.
- Hướng dẫn hướng dẫn viên có câu «Nút chỉ bấm được khi … số đã thu bằng đúng số phải thu». Với đơn đại lý câu này không còn đủ. Đề nghị thêm một câu sau nó: (a) «Đơn của đối tác: bấm được khi đối tác đã trả đủ cho Tour Đảo; phần còn lại máy tự ghi.» **(khuyến nghị)**; (b) giữ nguyên, chờ đợt soát Hướng dẫn.

### Điều người thi công tự áp (bề mặt, đảo ngược được — chủ bác được)
1. «Ai xử lý» của câu «Đối tác còn nợ Tour Đảo … — chờ đối tác thanh toán.» là **Kế toán** (cùng khuôn câu «Đơn trả sau còn nợ …»).
2. Tên trường: `mayGhiKhachDaTra` (máy chủ gửi X), `khachDaTraDoiTac` (trình duyệt gửi lại X), `banLe` (dấu xin số bán lẻ).
3. Câu 409 khi X lệch dùng lại câu sẵn có «Số tiền đã thu vừa thay đổi — tải lại màn hình rồi thử lại.»
4. Tài khoản Đối tác: đơn của mình **chưa mở được phiếu** (nháp, chờ xác nhận, đã huỷ) giữ số như cũ; nhân viên thì đơn đại lý chưa xác nhận / đã huỷ để trống cột (Đ3 mục 4).
5. Tài khoản giữ quyền Đối tác xem trang đơn chỉ nhận câu có số nợ ở đơn mở được phiếu công nợ.
6. Khoản máy ghi không có ghi chú riêng; nhật ký ghi «lúc xác nhận khách đã trả đủ» như mọi khoản thu ghi ở bước này.
7. Ngày ở mục nhật ký thay đổi 3.115 là 22/12/2026 (số và ngày tạm).

## 2. Việc đã làm, theo lần lưu
| Việc | Lần lưu | Nội dung chính |
|---|---|---|
| 0 | (gộp tiến thẳng `8547638d2`) | Gộp nhánh tài liệu vào nhánh thi công |
| 1 | `b4d1c1274` | `lyDoChuaGiaoDuoc` nhận `congNoDaiLy`; câu `cauDoiTacConNo` |
| 2 | `74cb2d7d1` | Lô `daGiao`: khoản máy ghi cùng lô; `theoCongNoDaiLy`, `phanMayGhi`, `sinhDongMayGhi`; `mayGhiKhachDaTra` / `khachDaTraDoiTac`; e2e trong `khoan-nop.mjs` |
| 3 | `735063656` | Ô `order.handover` Kế toán `none` → `any`; bài ghim; kho trợ lý; bảng tham chiếu; gỡ dòng sai ở Hướng dẫn Kế toán |
| 4 | `14c47b58b` | `POST /api/ledger/balances`: `duongSoDonDaiLy`, `noDoiTac` cho mọi vai, dấu `banLe` |
| 5 | `706828957` | Hộp hỏi lại ở trang đơn; «Việc của tôi» gửi `banLe`; kịch bản Chrome mới |
| 6 | lần lưu chứa tệp này | SYSTEM-DESIGN, CHANGE-GUIDE mục 106, nhật ký thay đổi 3.115, sổ này |
| 7 | xem mục 5 | Kiểm cuối, người chấm giao diện, người kiểm độc lập |

## 3. Bài cũ đổi CÓ CHỦ ĐÍCH (mỗi bài có chú thích tại chỗ)
- `src/tra-sau-xac-nhan.test.ts`: câu của đơn Trả sau còn nợ nay là câu công nợ (Đ1 mục 9).
- `src/modules/billing/lo-ghi.test.ts` (NT-Q2), `src/modules/billing/ma-giao-dich-route.test.ts`: «Kế toán → 403» thành «Kế toán bấm được» (Đ2).
- `src/shared/permissions.test.ts`: bài ghim từng ô, đúng một ô.
- `src/no-doi-tac-ke-toan.test.ts`: Quản trị, Quản trị hệ thống nay nhận số nợ ở danh sách (Đ3).
- `src/ben-dat-xem-don-route.test.ts`, `src/quan-ly-ben-dat-route.test.ts`: bên đặt, người quản lý bên đặt nhận số nợ thay số bán lẻ (Đ3 mục 2 (b)).
- `src/modules/orders/nhap-rieng-tu.test.ts`: nháp đơn đại lý không còn số ở danh sách kể cả với người lập (Đ3 mục 4); luật riêng tư của nháp giữ nguyên ở cả hai đường.
- `tests/e2e/dispatch.mjs`, `tests/e2e/orders.mjs`: đọc số bán lẻ của billing qua dấu `banLe`.
Không nới trần, danh sách cho phép hay danh sách miễn nào. Bài «số lạ thương mại» (`src/so-la-thuong-mai-toan-nen-tang.test.ts`) xanh, không sửa.

## 4. Bằng chứng theo tiêu chí
| Tiêu chí | Bài |
|---|---|
| 1 | `src/don-dai-ly-theo-no-route.test.ts` (hai bài), khối ADR-0279 của `tests/e2e/khoan-nop.mjs`, Chrome bước 1–2 |
| 2 | route + luật thuần + e2e + Chrome bước 3 |
| 3 | route (1.300.000 / giảm 50.000 / hoa hồng 605.000 ⇒ máy ghi 555.000, số dư 0) |
| 4 | route + e2e (công nợ −10.000 ⇒ sổ ghi Tour Đảo nợ đại lý 10.000) |
| 5 | route + e2e (đơn khách lẻ kiểu cũ giữ luật cũ; khoản người dùng gửi kèm ⇒ 400) |
| 6 | route (Kế toán bấm rồi «Hoàn thành»; Bán hàng, Thực tập, Đối tác 403), bài ghim ô quyền |
| 7 | route (Quản trị, hướng dẫn viên đang phụ trách) + e2e (Quản trị) |
| 8 | route + e2e (X cũ, thiếu X, X sai kiểu ⇒ 409 `stale`) |
| 9 | route (hai ca đạt) + `kenh-thu-cong.test.ts` (ca không đạt được — câu 2) |
| 10 | `src/no-doi-tac-ke-toan.test.ts`; Chrome bước 4–7 |
| 11 | Quan sát chặn thật 21/12/2026: bỏ dòng điều kiện công nợ ở `lyDoChuaGiaoDuoc` ⇒ 4 bài đỏ (hai bài tiêu chí 2, bài đọc sát trước lô, bài thứ tự lý do) ⇒ hoàn nguyên ⇒ 25/25 xanh |
| Ca cọc trả sau còn ở tay đại lý; ca phí đưa đón | hai bài riêng trong `src/don-dai-ly-theo-no-route.test.ts` |

Không thêm hàng rào máy mới nên không thêm dòng vào `docs/SO-HANG-RAO.md`. Điều kiện «công nợ ≤ 0» vẫn là luật chỉ canh ở mã (ADR Đ1 mục 8), dựa vào bài kiểm.

## 5. Kiểm cuối (việc 7) — ghi sau khi chạy
Xem báo cáo cuối của phiên và lần lưu sau tệp này; tệp này không sửa lại sau khi đóng.

## 6. Chưa kiểm
- Chưa bấm thử trên iPhone thật; chưa thử với dữ liệu thật trên bản chạy thật (9 đơn đang kẹt ngày 21/12).
- Chưa kiểm trạng thái công tắc ADR-0178 trên bản chạy thật.
- Kịch bản Chrome cũ của `web/order.ts`, `web/viec-cua-toi.ts`, `web/home.ts` chạy ở việc 7.
