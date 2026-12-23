# Kế hoạch thi công ADR-0281 — làm chung một lần phát hành với ADR-0280

> Hồ sơ có ngày (22/12/2026), bản 3 sau hai vòng kiểm độc lập. Quyết định: `docs/adr/ADR-0281-khoan-nop-truoc-cho-chot-khong-phai-cong-ty-no.md` (**chủ duyệt 22/12/2026, nguyên văn «Duyệt 0281»**). Kế hoạch gốc của lần phát hành: `docs/superpowers/plans/2026-12-22-adr-0280-don-doi-tac-theo-no-ke-hoach.md`. Người lập kế hoạch không thi công, không nghiệm thu (P15, N8).

## Điểm xuất phát

- Làm tiếp trên chính nhánh thi công ADR-0280: `claude/modest-napier-2b7a3e` (lúc lập kế hoạch đỉnh là `e9130edd1`; phiên đó báo đã lưu thêm `d3f678faf`, chỉ sửa tài liệu), xong 8 / 10 việc theo lời báo của phiên đó; việc 6 dừng ở câu hỏi 5 (chữ ở trang đơn của Kế toán), việc 9 chờ chủ chạy lệnh chỉ đọc. Chưa nhập bản chính.
- Migration lớn nhất mọi nhánh: `0241_nop_theo_cong_no_dai_ly.sql` (chưa lên bản chính, chưa áp ở bản chạy thật). ADR-0281 **không thêm migration**.
- Hôm nay **chưa màn nào có nút «công ty trả»**: màn chỉ gọi `POST /api/ledger/settlements` với chiều «nộp» (`web/order.ts`). Lần này không dựng nút đó.
- BƯỚC 0: gộp nhánh tài liệu `claude/doi-ten-doi-tac-da-tra-du` vào nhánh thi công để có quyết định và kế hoạch này. Kiểm dòng Trạng thái của ADR-0281 ghi **accepted** và sổ hạn có khoá `xay_tren_cho_phep_adr_0281` ở HC-5.19, HC-4.2; thiếu một trong hai thì dừng.

## Luật của lần thi công (thêm vào chín luật của kế hoạch gốc)

1. Phần mới chỉ làm điều ADR-0281 nêu; các việc còn dở của kế hoạch gốc (việc 6, 9, 10) làm theo đúng kế hoạch gốc. Không có mục «điều AI tự áp».
2. **Không migration, không trigger mới.** Không sửa tệp `0241`. Không đổi `permissions.ts`.
3. Chữ mới trên màn hình chỉ gồm: tên khoản và dạng ngắn chủ chọn ở ADR-0281 (dùng ở sáu chỗ của Đ3 mục 2 và nút lọc mới), câu chặn, chữ thêm vào câu báo không xoá được hồ sơ, và chữ chủ chọn cho câu hỏi 5. Cần chữ nào khác thì dừng và hỏi. Tệp nguồn của bảng từ ngữ sửa bằng công cụ sửa tệp, **không** bằng lệnh sửa hàng loạt.
4. Không đổi: chiều «nộp» của lệnh ghi trực tiếp, lệnh ghi và xác nhận khoản nộp, cổng duyệt yêu cầu điều chỉnh, công thức «Công nợ đại lý», bước chốt, phép kiểm «còn số dư thì không xoá được hồ sơ», câu đọc `GET /api/ledger/mine`, bảng kiểm khoá tháng. Không dựng nút hay biểu mẫu «công ty trả». Không thêm câu vào Hướng dẫn.
5. Mỗi việc đỏ trước, xanh sau. Bộ dài (`npm test`, e2e, kịch bản Chrome) chạy **một lần** ở việc B6.
6. **Chỉ nhập sau việc B6.** Không nhập nửa chừng, kể cả phần ADR-0280 đã xong.

## Bảng việc

> **Tiến độ 23/12/2026 sáng (người thi công ghi): xong 6 / 6; bản 3.116 đã chạy thật.** B1 đến B5 xong từ 22/12. B6: hai lượt soát chỉ đọc đã xong (người kiểm độc lập «đạt» ở lượt cuối; không có phần «làm thêm»), báo cáo kết quả bản mới đã viết; chủ đã chạy lệnh chỉ đọc, lệnh nhập và lệnh triển khai sáng 23/12. Một chỗ lệch so với cột «Xong khi» của B6, làm theo lời chủ: `kiem-truoc-nhap` ở máy không chạy trọn (chủ: «chỉ chạy bộ kiểm 10 phút thôi»); thử đầu-cuối và đo khung do lượt «Kiểm đủ bộ» của GitHub kiểm lúc nhập, xanh. Chi tiết: sổ điều phối `2026-12-22-adr-0280-thi-cong-nhat-ky.md`, mục «ADR-0281».

| # | Việc | Xong khi | Trạng thái |
|---|---|---|---|
| B1 | Hàm thuần «khoản nộp trước chờ chốt» (Đ1) ở `src/modules/billing/rules.ts`, bài luật cạnh tệp. Tầng đọc mang thêm dấu của dòng (`LINE_COLS`, `LineDbRow` trong `repository.ts`, câu đọc dòng của một bên) và trạng thái đơn qua `v_ord_order_state` | Bảng ca đỏ rồi xanh: các ca của tiêu chí 1, 3, 4, 5, 8, ca đã qua bước, ca đơn trong Thùng rác (tính như đơn thường); không có dòng mang dấu ⇒ 0 | **xong 22/12** (`655c10adf`) |
| B2 | Lệnh «công ty trả» (`ghiQuyetToan`, chiều `tra`) lấy trần theo Đ2; mã lỗi riêng và câu chặn mới | Bài route cho tiêu chí 1 đến 7 (tiêu chí 4, 8 theo lối ghi ở ADR), có con số, khẳng định đúng mã lỗi riêng; chiều «nộp» không bài nào đổi | **xong 22/12** (`5a33a0703`) |
| B3 | Sổ công nợ, phía máy chủ (Đ3 mục 1): danh sách tổng (ô mới, số dư còn lại của từng bên, cờ lọc), chi tiết một bên (nhóm mới, dòng cộng mới, phép cộng của cờ «lệch»); thêm trường ở `contracts.ts` và sửa chú thích công thức ở đó | Bài route cho ba ca của tiêu chí 9 (đúng số ở từng trường, cờ «lệch» bằng 0); bài đối chiếu của tiêu chí 10; bài so đôi của phép đếm «còn số dư» (`phan-dinh-vong-2.test.ts`, «việc 8») xanh | **xong 22/12** (`c857f5b23`) |
| B4 | Sổ công nợ, phía màn (Đ3 mục 2, 4): `web/so-cong-no.ts` và `src/shared/so-cong-no-hien-thi.ts` vẽ sáu chỗ và nút lọc mới theo trường máy chủ gửi; câu báo không xoá được hồ sơ (`src/shared/thung-rac-ho-so.ts`) thêm chữ | Kịch bản Chrome mới hai khổ 390 và 1280 cho ba ca của tiêu chí 9; `nguoi-danh-gia-giao-dien` chấm, không còn phát hiện mức Nặng | **xong 22/12** (`64f37bffd`, `5d55930ee`); chủ chọn «Số dư còn lại» cho câu hỏi 6; trợ lý chấm lại: không còn phát hiện Nặng |
| B5 | Chữ và tài liệu: thêm khái niệm vào bảng từ ngữ; viết lại dòng «Đừng trả lại» của nhật ký thay đổi 3.116; `SYSTEM-DESIGN.md`, `CHANGE-GUIDE.md`, `SO-HANG-RAO.md` (ô ngày để trống tới B6), sổ điều phối. Cùng việc này: áp chữ chủ chọn cho câu hỏi 5 (việc 6 của kế hoạch gốc) | Bài canh bảng từ ngữ xanh; mọi chỗ còn nhắc «đừng trả lại» đã khớp ADR-0281 | **xong 22/12** |
| B6 | Kiểm cuối chung cho cả hai quyết định: việc 9 và việc 10 của kế hoạch gốc; tiêu chí 11 (thấy chặn thật); `nguoi-kiem-doc-lap` soát phần ADR-0281 **và** phần bổ sung của ADR-0280 chưa được soát lại; một trợ lý chỉ đọc đối chiếu toàn bộ thay đổi với hai quyết định, xếp «có nêu / bắt buộc / làm thêm», gỡ phần «làm thêm» | `npm run typecheck` 0 lỗi; `npm test`, `npm run test:e2e` xanh; `npm run kiem-truoc-nhap` xanh trên đúng mã sẽ nhập; báo cáo kết quả bản mới; chủ nhận bảng đơn đổi số trước, rồi mới nhận lệnh nhập kèm câu «có cần triển khai, có một migration (0241)» | **phần của người thi công xong 22/12**: soát độc lập «đạt», đối chiếu không có phần làm thêm, kiểm kiểu 0 lỗi và `npm test` 12.602 đạt, 0 đỏ trên `00343f1fe`. `kiem-truoc-nhap` KHÔNG chạy trọn: chủ bảo «chỉ chạy bộ kiểm 10 phút thôi» (thử đầu-cuối và đo khung để GitHub kiểm lúc nhập). **Việc của chủ xong 23/12**: lệnh chỉ đọc (0 đơn bị đổi số nợ), lệnh nhập (GitHub «Kiểm đủ bộ» xanh), triển khai bản 3.116 kèm migration 0241 |

Thứ tự: B1 → B2 và B3 (cùng cần B1) → B4 (cần B3) → B5 → B6.

## Chỗ dễ sai

- **Định nghĩa Đ1 không trừ phần đã huỷ bằng điều chỉnh, và tính theo bên đã nộp chứ không theo bên đặt hiện tại.** Cả hai cố ý: sai thì chỉ sai về phía giữ lại. Đừng «sửa cho đúng hơn».
- **Luật Đ2 chỉ nằm ở `ghiQuyetToan`.** Dòng «trả» của phiếu điều chỉnh đã duyệt đi đường khác (`dieu-chinh.ts`) và phải vẫn qua (tiêu chí 6). Người kiểm độc lập đọc mã và báo không còn đường nào khác chèn dòng quyết toán chiều «trả».
- **Sau khi đơn huỷ phải trả được** (tiêu chí 3). Trạng thái huỷ (`cancelled`) và mốc qua bước (`delivered_at`) đọc từ `v_ord_order_state`, không đọc thẳng bảng `orders`.
- **Hai nơi cộng khác nhau ở Sổ công nợ.** Ô tổng hôm nay cộng trên số dư của từng bên **đã bù giữa các đơn** (`tongDangGiu`, `tongCongTyNo` trong `service.ts`), còn các nhóm ở chi tiết cộng theo **từng đơn** (`nhomDonCuaBen` trong `rules.ts`). Quy tắc mới đã ghi ở Đ3 mục 1: khoản nộp trước tính theo từng đơn rồi cộng lên; phần số dư còn lại vẫn bù giữa các đơn. Ví dụ hai đơn là bài bắt buộc. Nếu khi làm thấy quy tắc này làm một ô cũ đổi nghĩa ngoài điều ADR đã nêu thì dừng và hỏi.
- **Cờ «lệch».** Phép cộng các nhóm của trang chi tiết phải gồm nhóm mới (hôm nay: đang giữ − công ty nợ + phân định), không thì mọi đối tác có khoản nộp trước đều bị báo lệch.
- **Hai nơi cùng tính một số** (hàm ở `rules.ts` và câu truy vấn của ô tổng): chỉ tin khi bài đối chiếu của tiêu chí 10 xanh. Tính được ô tổng bằng chính hàm thì càng tốt.
- **Sáu chỗ, không phải bốn.** Dễ sót nhất là dòng cộng «Công ty nợ» cuối trang chi tiết và nhãn nút lọc (nhãn nằm ở `so-cong-no-hien-thi.ts`).
- **Lệnh chỉ đọc của việc 9** không đếm được đơn «đang trong khoảng chờ» ở bản chạy thật, vì cột dấu chưa có ở đó. Không thêm cột này vào lệnh; chỉ ghi rõ trong báo cáo.

## Vòng kiểm kế hoạch

- Vòng một (bản 1), «đạt có điều kiện»: bỏ ý «biểu mẫu công ty trả»; thêm tầng đọc; thêm cờ «lệch», bài so đôi, bài đối chiếu.
- Vòng hai (bản 2), «đạt có điều kiện»: câu «hai cách tính khớp nhau» sai khi một bên có nhiều đơn (nay theo quy tắc của Đ3 mục 1); sáu chỗ thay vì bốn; bỏ trigger và migration `0242` theo ADR bản 3; bỏ việc thêm câu vào Hướng dẫn; đưa bài so đôi vào cột «Xong khi»; tách phần Sổ công nợ thành B3 (máy chủ) và B4 (màn). Bản 3 không được soát lại lần ba.

## Việc để sau (không làm ở lần này)

- Ghi nghĩa vụ của đối tác vào sổ ngay lúc xác nhận đơn (`BL-DL-SO-GHI-NGHIA-VU-LUC-XAC-NHAN`).
- Nút «công ty trả» trên màn, lớp cơ sở dữ liệu cho luật Đ2, và lệnh «Huỷ khoản nộp» riêng (`BL-DL-NUT-CONG-TY-TRA`).
- Vá lỗ của bộ chặn tệp luật với lệnh sửa hàng loạt không nêu tên tệp (`BL-RAO-SUA-HANG-LOAT-TEP-LUAT`).
