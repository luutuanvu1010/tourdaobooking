# Kế hoạch thi công ADR-0279 — đơn đại lý theo số đại lý phải trả Tour Đảo

> Lập 21/12/2026 sau lời duyệt của chủ («Duyệt, mọi vai»). **Chuẩn duy nhất** là hai văn bản chủ đã duyệt: `docs/adr/ADR-0279-don-dai-ly-theo-no-voi-tour-dao.md` và `docs/superpowers/specs/2026-12-21-khach-da-tra-du-don-dai-ly-theo-gia-dai-ly.md` (đọc cả dòng đính chính ở đầu đặc tả; chỗ nào hai văn bản lệch nhau thì ADR thắng). Phiên lập kế hoạch không thi công (P15); phiên thi công không tự nghiệm thu (N8). Trạng thái sống nằm ở bảng việc dưới đây: làm xong việc nào thì sửa cột «Trạng thái» trong cùng lần lưu.

## Luật của lần thi công này
1. **Không có «điều AI tự áp».** Gặp lựa chọn về hành vi, chữ người dùng thấy, quyền hay tiền mà ADR-0279 không nói thì DỪNG việc đó, ghi câu hỏi kèm khuyến nghị, làm tiếp việc không phụ thuộc (lời chủ 18/12: «không đụng những gì không được đề cập»).
2. Không migration, không bảng, không cột, không loại dòng sổ mới, không ô quyền mới. `src/shared/permissions.ts` chỉ đổi **một giá trị**: `order.handover`, cột Kế toán, `none` → `any`.
3. Chữ mới trên màn chỉ gồm hai câu ở bảng «Chữ chờ chủ chọn» của ADR (cột «Khuyến nghị») và mục nhật ký thay đổi. Cần chữ khác thì dừng, đưa 2–3 phương án cho chủ. Bảng tham chiếu sửa cùng lần lưu với chữ.
4. Không nới trần, danh sách cho phép, danh sách miễn hay bài canh nào (kể cả bài «số lạ thương mại» và trần gói trang). Vượt trần thì dừng và báo con số.
5. Không sửa `docs/adr/`, `CLAUDE.md`, `.claude/`, `playbook/`, `.dev.vars`; không push, không gộp, không triển khai, không ghi lên bản chạy thật.
6. Mỗi việc đỏ trước, xanh sau; mỗi việc một lần lưu, thông điệp tiếng Việt nói việc và vì sao. Bài chạy theo tên tệp; `npm test`, e2e và kịch bản trình duyệt đầy đủ chạy **một lần** ở việc 7.
7. Số phiên bản ở nhật ký thay đổi là số tạm (bản chính lúc lập kế hoạch là 3.114); nhập sau bản khác thì đổi số.

## Bảng việc (7 việc)
| # | Việc | Xong khi | Trạng thái |
|---|---|---|---|
| 1 | **Đ1, luật thuần.** `lyDoChuaGiaoDuoc` (`src/modules/billing/rules.ts`) nhận Công nợ còn lại của đơn đại lý: > 0 thì chặn bằng câu khuyến nghị; ≤ 0 thì không chặn vì tiền; các lý do khác giữ đúng thứ tự cũ. | Bài cạnh tệp phủ tiêu chí 1 (không chặn), 2 (chặn, 700.000 ₫), 4 (âm vẫn qua), 5 (đơn thường như cũ), cả đơn Trả sau. | xong 21/12 (bài `src/modules/billing/don-dai-ly-theo-no.test.ts`) |
| 2 | **Đ1, lô ghi.** `daGiao` và `docLanThu` (`src/modules/billing/service.ts`): nhánh riêng cho khoản do máy ghi (người thu bên đặt, «Khác», giữ hộ ngay, không dấu chờ, miễn cổng `kiemNguoiThuKenh`), cùng lô; khoản người dùng tự gửi kèm vẫn bị từ chối; số X từ trình duyệt lệch thì 409. `GET …/payments` trả X; route `POST …/delivered` nhận X. | Bài route và e2e phủ tiêu chí 1, 3, 4, 5, 7, 8, 9; thêm hai bài riêng cho ca cọc trả sau còn ở tay đại lý và ca có phí đưa đón trong công nợ; số dư đại lý ở đơn sau bước bằng Công nợ còn lại lúc ghi. | xong 21/12, còn HAI điểm chờ chủ quyết (sổ điều phối, câu hỏi 1 và 2): tạm không chặn đơn «bán lẻ đã ghi đủ mà đại lý còn nợ»; đơn dấu Tắt do người khác bên đặt lập giữ luật cũ vì trigger 0144 |
| 3 | **Đ2, quyền.** Đổi một ô; sửa bài ghim từng ô, các bài «tập con quyền», hướng dẫn theo vai, kho trợ lý, bảng tham chiếu (ai bấm «Xác nhận khách đã trả đủ»). | Tiêu chí 6; `npm run tham-chieu` và `node scripts/sinh-so-do-trang.mjs` không còn lệch. | xong 21/12 (Hướng dẫn Kế toán chỉ GỠ dòng «không bấm được»; câu mới cho Hướng dẫn chờ chủ chọn — sổ điều phối, câu hỏi 3) |
| 4 | **Đ3, máy chủ.** `POST /api/ledger/balances` (`src/modules/billing/index.ts`): gửi số nợ cho người theo Đ3 mục 2 (a), (b); nhận dấu «xin số bán lẻ»; Kế toán thuần và tài khoản lai giữ đường cũ. | Tiêu chí 10; bài `src/no-doi-tac-ke-toan.test.ts` và `src/so-la-thuong-mai-toan-nen-tang.test.ts` xanh mà không nới gì. | xong 21/12 (dấu xin số bán lẻ tên `banLe`; đơn của Đối tác chưa mở được phiếu giữ số như cũ) |
| 5 | **Giao diện.** Trang đơn (`web/order.ts`): hộp hỏi lại thêm câu khuyến nghị khi X > 0, gửi X. Danh sách Đơn hàng, Trang chủ vẽ số nợ như Kế toán đang thấy; «Việc của tôi» gửi dấu xin số bán lẻ. | Kịch bản trình duyệt tương ứng (`docs/KICH-BAN-CHROME.md`) chạy lại; trợ lý `nguoi-danh-gia-giao-dien` chấm các màn đã đổi, không còn phát hiện mức Nặng. | mã xong 21/12; kịch bản mới `don-dai-ly-theo-no-smoke.mjs` 14/14 bước; người chấm giao diện và các kịch bản cũ chạy ở việc 7 |
| 6 | **Tài liệu và nhật ký.** `docs/SYSTEM-DESIGN.md` (mục luồng «Khách đã trả đủ», bảng quyền, sổ), `docs/CHANGE-GUIDE.md` nếu có bẫy mới, mục nhật ký thay đổi (lời thường: ba điều người dùng thấy), sổ điều phối `docs/superpowers/plans/2026-12-21-adr-0279-thi-cong-nhat-ky.md`. | Bài canh tài liệu và chữ xanh. | xong 21/12 (mục nhật ký 3.115 số tạm; CHANGE-GUIDE mục 106; sổ điều phối có ba câu hỏi cho chủ) |
| 7 | **Kiểm cuối và nghiệm thu độc lập.** `npm run typecheck`, `npm test`, trọn bộ e2e một lần; quan sát chặn thật theo tiêu chí 11 (sửa cố ý → đỏ → hoàn nguyên), ghi `docs/SO-HANG-RAO.md` nếu thêm hàng rào; giao `nguoi-kiem-doc-lap` (kèm mã lần lưu) đọc mã, chạy lại lệnh. | Báo cáo người kiểm độc lập «đạt» hoặc mọi phát hiện đã xử lý; báo cáo cuối theo `docs/superpowers/specs/MAU-BAO-CAO-KET-QUA.md`; đưa chủ nguyên lệnh nhập, nói rõ có cần triển khai (có, không migration). | chưa làm |

## Thứ tự và chỗ dễ sai
- Thứ tự 1 → 2 → 3 → 4 → 5 → 6 → 7. Việc 3 và 4 không phụ thuộc việc 2 nhưng cùng chạm `billing`, nên làm nối tiếp trong một phiên, không chia hai người viết.
- Việc 2 là chỗ khó: hôm nay `docLanThu` trả câu «Ghi khoản khách trả cho đại lý / tại quầy trước…» khi khoản bên đặt đi kèm bước này, và `daGiao` chỉ nhận một khoản thu kèm. Nhánh mới chỉ mở cho khoản **máy** ghi; đừng nới đường người dùng gửi.
- Điều kiện «Công nợ còn lại ≤ 0» chỉ canh ở mã (ADR Đ1 mục 8): đọc công nợ sát ngay trước lô, sau các lần đọc khác.
- Việc 4: Công nợ còn lại là tiền thương mại. Tài khoản giữ quyền Đối tác chỉ nhận số của đơn mình mở được phiếu; đừng suy từ ô `any` của mã nội bộ cho tài khoản lai.
- Thêm một nhãn hay một trường ở gói trang Đơn hàng dễ vượt trần byte (từng còn dư 3 byte ngày 21/12): đo sớm ở việc 5.

## Việc để sau (không làm trong kế hoạch này)
Ô tổng «Còn thiếu tiền» ở Trang chủ của các vai không phải Kế toán (`docs/BACKLOG.md` mục 89, `BL-DL-O-CON-THIEU-TIEN`).
