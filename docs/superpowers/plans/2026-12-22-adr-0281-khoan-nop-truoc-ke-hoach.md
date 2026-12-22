# Kế hoạch thi công ADR-0281 — làm chung một lần phát hành với ADR-0280

> Hồ sơ có ngày (22/12/2026). Quyết định: `docs/adr/ADR-0281-khoan-nop-truoc-cho-chot-khong-phai-cong-ty-no.md` (**đang đề xuất; chưa được thi công trước khi chủ duyệt**). Kế hoạch gốc của lần phát hành: `docs/superpowers/plans/2026-12-22-adr-0280-don-doi-tac-theo-no-ke-hoach.md`. Người lập kế hoạch không thi công, không nghiệm thu (P15, N8).

## Điểm xuất phát

- Làm tiếp trên chính nhánh thi công ADR-0280: `claude/modest-napier-2b7a3e`, đỉnh `e9130edd1`, xong 8 / 10 việc; việc 6 dừng ở câu hỏi 5 (chữ ở trang đơn của Kế toán), việc 9 chờ chủ chạy lệnh chỉ đọc. Chưa nhập bản chính.
- Migration lớn nhất mọi nhánh: `0241_nop_theo_cong_no_dai_ly.sql` (chưa lên bản chính, chưa áp ở bản chạy thật). Vì cột dấu chưa tồn tại ở bản chạy thật, hôm nay chưa có dòng sổ nào ở đó rơi vào luật mới.
- BƯỚC 0: gộp nhánh tài liệu `claude/doi-ten-doi-tac-da-tra-du` vào nhánh thi công để có quyết định và kế hoạch này. Kiểm dòng Trạng thái của ADR-0281 ghi **accepted** và sổ hạn có khoá `xay_tren_cho_phep_adr_0281` ở HC-5.19, HC-4.2; thiếu một trong hai thì dừng.

## Luật của lần thi công (thêm vào chín luật của kế hoạch gốc)

1. Chỉ làm điều ADR-0281 nêu. Không có mục «điều AI tự áp».
2. Đúng **một** migration mới, số tạm `0242`, chỉ thêm một trigger. Không sửa tệp `0241`. Không đổi `permissions.ts`.
3. Chữ mới trên màn hình chỉ gồm hai chỗ chủ đã chọn ở ADR-0281 và chữ chủ chọn cho câu hỏi 5. Tệp nguồn của bảng từ ngữ sửa bằng công cụ sửa tệp, **không** bằng lệnh sửa hàng loạt.
4. Không đổi: chiều «nộp» của lệnh ghi trực tiếp, lệnh ghi và xác nhận khoản nộp, cổng duyệt yêu cầu điều chỉnh, công thức «Công nợ đại lý», bước chốt.
5. Mỗi việc đỏ trước, xanh sau. Bộ dài (`npm test`, e2e, kịch bản Chrome) chạy **một lần** ở việc B6.
6. **Chỉ nhập sau việc B6.** Không nhập nửa chừng, kể cả phần ADR-0280 đã xong.

## Bảng việc

| # | Việc | Xong khi | Trạng thái |
|---|---|---|---|
| B1 | Hàm thuần «khoản nộp trước chờ chốt» (Đ1) ở `src/modules/billing/rules.ts`, bài luật cạnh tệp | Bảng ca đỏ rồi xanh: đơn chưa qua bước, đã qua bước, đã huỷ; tổng dòng mang dấu lớn hơn và nhỏ hơn số công ty nợ; không có dòng mang dấu ⇒ 0 | chưa làm |
| B2 | Lệnh «công ty trả» (`ghiQuyetToan`, chiều `tra`) lấy trần theo Đ2: đọc dấu trên dòng và trạng thái đơn qua view `v_ord_order_state`; mã lỗi và câu chặn mới | Bài route cho tiêu chí 1 đến 6 của ADR-0281, có con số; chiều «nộp» không bài nào đổi | chưa làm |
| B3 | Migration `0242`: trigger canh Đ2 mục 2; lỗi trigger do đua đổi thành 409 «tải lại» ở mã | Bài lớp cơ sở dữ liệu cho tiêu chí 7; bài canh migration và từ điển dữ liệu xanh | chưa làm |
| B4 | Sổ công nợ (Đ3): máy chủ tách nhóm mới ở danh sách tổng và chi tiết một bên, thêm trường ở `contracts.ts`; `web/so-cong-no.ts` vẽ nhóm, ô tổng và biểu mẫu «công ty trả» theo trường máy chủ gửi | Bài route cho tiêu chí 8; kịch bản Chrome mới hai khổ 390 và 1280; `nguoi-danh-gia-giao-dien` chấm, không còn phát hiện mức Nặng | chưa làm |
| B5 | Chữ và tài liệu: thêm khái niệm vào bảng từ ngữ; viết lại dòng «Đừng trả lại» của nhật ký thay đổi 3.116; `SYSTEM-DESIGN.md`, `CHANGE-GUIDE.md`, `SO-HANG-RAO.md` (ô ngày để trống tới B6), sổ điều phối; áp chữ chủ chọn cho câu hỏi 5 (việc 6 của kế hoạch gốc) | `npm run dict` và bài canh bảng từ ngữ xanh; Hướng dẫn Kế toán sát trần 30 phút: không thêm được câu thì ghi vào báo cáo, không tự rút gọn đoạn cũ | chưa làm |
| B6 | Kiểm cuối chung cho cả hai quyết định: việc 9 và việc 10 của kế hoạch gốc; tiêu chí 9 (thấy chặn thật); `nguoi-kiem-doc-lap` soát phần ADR-0281 **và** phần bổ sung của ADR-0280 chưa được soát lại; một trợ lý chỉ đọc đối chiếu toàn bộ thay đổi với hai quyết định, xếp «có nêu / bắt buộc / làm thêm», gỡ phần «làm thêm» | `npm run typecheck` 0 lỗi; `npm test`, `npm run test:e2e` xanh; `npm run kiem-truoc-nhap` xanh trên đúng mã sẽ nhập; báo cáo kết quả bản mới; lệnh nhập đưa chủ kèm câu «có cần triển khai, có hai migration» | chưa làm |

## Chỗ dễ sai

- **Trigger phải cho dòng của phiếu điều chỉnh đã duyệt đi qua.** Đó là đường huỷ khoản nộp ghi nhầm (tiêu chí 5). Dòng đó cùng loại «quyết toán», cùng chiều với dòng «trả» trực tiếp; khác ở loại phiếu trong `bil_posting`. Người lập kế hoạch **chưa tự mở xem** mã loại phiếu của yêu cầu điều chỉnh: kiểm trước khi viết trigger, và kiểm dòng được chèn sau phiếu trong cùng lô.
- **Sau khi đơn huỷ phải trả được** (tiêu chí 3). Trạng thái huỷ và mốc qua bước đọc từ `v_ord_order_state`, không đọc thẳng bảng `orders` (ranh giới module).
- **Hai nơi cộng khác nhau ở Sổ công nợ.** Ô tổng «Công ty đang nợ» hôm nay cộng trên số dư của từng bên **đã bù giữa các đơn** (`tongCongTyNo` trong `service.ts`), còn nhóm «Công ty nợ bên này» cộng theo **từng đơn** (`nhomDonCuaBen` trong `rules.ts`). Tách nhóm mới phải cho cùng một số ở cả hai nơi, và cờ «lệch» của chi tiết một bên vẫn phải có nghĩa. Nếu hai cách cộng không khớp được mà không đổi nghĩa ô cũ thì dừng và hỏi, không tự chọn.
- **Cùng tập dòng với trigger cũ.** Số «công ty đang nợ theo sổ» ở mã (`soDuCap`) và ở trigger phải cộng đúng cùng các dòng như trigger «sổ không đổi dấu» đang cộng.
- **Lệnh chỉ đọc của việc 9** không đếm được đơn «đang trong khoảng chờ» ở bản chạy thật, vì cột dấu chưa có ở đó. Không thêm cột này vào lệnh; chỉ ghi rõ trong báo cáo.

## Việc để sau (không làm ở lần này)

- Ghi nghĩa vụ của đối tác vào sổ ngay lúc xác nhận đơn (chữa tận gốc việc sổ ghi ngược): lượt riêng, cần quyết định riêng.
- Lệnh «Huỷ khoản nộp» riêng (câu hỏi 3 của lần thi công ADR-0280).
- Vá lỗ của bộ chặn tệp luật với lệnh sửa hàng loạt không nêu tên tệp.
