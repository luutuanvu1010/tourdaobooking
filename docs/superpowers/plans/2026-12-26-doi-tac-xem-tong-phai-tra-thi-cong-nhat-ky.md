# Sổ điều phối thi công: mục «Công nợ với Tour Đảo» của đối tác (phần 1b)

> Đặc tả `docs/superpowers/specs/2026-12-24-doi-tac-xem-tong-phai-tra.md` (chủ duyệt 24/12/2026, sửa đổi 25/12), kế hoạch `docs/superpowers/plans/2026-12-24-doi-tac-xem-tong-phai-tra-ke-hoach.md`. Nhánh `claude/cong-no-voi-tour-dao` từ `c16d37657` (bản 3.123 đang chạy). Bản 3.125 (số tạm). Người thi công ghi, CHƯA có người kiểm độc lập (N8).

## Trạng thái

| # | Trạng thái | Bằng chứng |
|---|---|---|
| W0 | Đã có sẵn trong kho | Đặc tả, kế hoạch ở `main` |
| W1 | Xong | `src/modules/billing/cong-no-cua-toi-luat.test.ts` |
| W2 | Xong: `GET /api/cong-no/cua-toi` | `src/modules/billing/cong-no-cua-toi-route.test.ts` (sáu ví dụ, quyền, hồ sơ từ phiên, Thùng rác, bài so đôi không ngoại lệ, «xem như vai»); `src/cong-no-cua-toi-so-moi.test.ts`; `mucKhopThe` chạy trong mọi bài dùng `theKhopPhieu` |
| W3 | Xong | `src/shared/cong-no-cua-toi-hien-thi.test.ts`, `src/cong-no-cua-toi-noi-day.test.ts`, kịch bản Chrome |
| W4 | Xong, một lần lưu riêng | Mục «Sửa đổi 2026-12-24» ở ADR-0173, ADR-0198 |
| W5 | Xong | Nhật ký thay đổi, Hướng dẫn Đối tác, bảng tham chiếu, SYSTEM-DESIGN, sổ hàng rào, runbook 3.125 |
| W6 | Phần tự kiểm: xem «Kết quả kiểm». Người kiểm độc lập và người đánh giá giao diện: CHƯA | |

## Khác kế hoạch vì mã đã đổi từ `9418fd4d`

- Nhánh thử `claude/doi-tac-xem-tong` chỉ dùng làm tham khảo (nó còn tính đơn trong Thùng rác). Hàm của thẻ nay là `donNoDoiTac` và `gomDoiTacNo`; `donNoDoiTac` thêm tham số tuỳ chọn «chỉ các bên đặt này» để mỗi lần một đối tác mở trang không phải tính đơn của mọi đối tác. Thẻ của Kế toán gọi như cũ.
- «Chờ Kế toán xác nhận» nay gồm ba loại như thẻ: khoản nộp chờ, «Công ty thu» chờ đối chiếu, tiền mặt nhân viên thu (ADR-0287).

## Ruling (người thi công chọn, thuộc bề mặt, chủ bác được)

- **R1.** Tiền khách mà người của tổ chức đang giữ: người quản lý thấy câu đã có của thẻ «Người của đối tác đang giữ … ₫ tiền khách, chưa nộp về Công ty», không tên. Thành viên không nhận con số (chặn ở máy chủ), kể cả khi chính họ đang giữ, vì máy chủ không nói ai giữ. Số này suy ra được từ Phiếu mà người quản lý đã mở được, nên không phải số mới.
- **R2.** Đơn Tour Đảo cần trả lại vẫn có dòng trong danh sách, ghi «Tour Đảo cần trả lại bạn». Nhóm không còn nợ mà còn phần này thì phần này là dòng chính, thay vì «còn phải trả 0 ₫».
- **R3.** Cả dòng của đơn là liên kết, kèm tên lối theo ADR-0289: còn nợ «Quét QR thanh toán», không còn nợ «Xem phiếu công nợ». Theo số nợ, như danh sách Đơn hàng: đơn đã chuyển đủ mà chờ Kế toán vẫn tên «Quét QR thanh toán» dù Phiếu lúc đó không còn mã.
- **R4.** Nhóm tổ chức dùng cùng dòng «Bạn còn phải trả Tour Đảo», vì đặc tả không có chữ riêng.
- **R5.** Quá 30 đơn thì có «Xem thêm … đơn» (chữ và ngưỡng của Sổ công nợ).
- **R6.** Đơn trả sau chưa có hạn ghi «Hạn trả: tính khi đủ vé» (chữ ADR-0278). Lùi từ trang đơn về thì mục đọc lại số.
- **R7.** Bài Hướng dẫn Đối tác đã sát trần 30 phút đọc: phần mới viết hai câu trong mục «Xem lại đơn của mình» thay vì một mục riêng như đặc tả mục 7, và cắt mười chữ thừa ở hai câu cũ. Không nới trần.
- **R8.** Bố cục dùng lớp có sẵn của khung (`.muc-con`, `.ds-dong`); luật riêng chỉ là cỡ chữ, màu chữ. Bản đầu có luật bố cục riêng, bị trần ADR-0222 Đ7a chặn.
- **R9.** «Trả sau của tôi» chỉ bỏ danh sách đơn với người có mục mới. Nhân viên kiêm Đối tác không có mục mới nên giữ danh sách như bản 3.124; một vị từ `coMucCongNo` quyết cả hai (điều phối yêu cầu 26/12).

## Phá có chủ ý (26/12/2026, đã hoàn nguyên)

Bỏ lọc theo tư cách: 6 bài đỏ. Thay luật đối tác thuần bằng `laTaiKhoanDoiTac`: 1. Tính đơn trong Thùng rác: 2. Gửi số người đang giữ tiền cho thành viên: 3. Bỏ tiền mặt nhân viên chờ: 1. Trừ hai chiều cho nhau: 4. Lỗi tải thì ẩn mục: 1.

## Chờ chủ

1. (Đã đóng 26/12: chủ «đồng ý».) Đơn đã «Hoàn thành» còn nợ được tính ở thẻ và ở mục; luật nằm ở câu chọn đơn (`donXongCanTinh`) và một dòng lọc ở `donNoDoiTac`.
   - Nợ kiểu này sinh ra sau bước «Hoàn thành», bằng yêu cầu điều chỉnh có người thứ hai duyệt (đã thử qua lệnh thật: huỷ khoản nộp đã xác nhận, huỷ khoản thu sau bước chốt đều bị từ chối).
   - Tốc độ, 3.000 đơn «Hoàn thành» hết nợ, SQLite trong bộ nhớ: cách ghi sổ mới 14 ms (bỏ trước khi tính); cách cũ khoảng 450 ms. Số câu truy vấn không tăng. D1 thật chưa đo. Đơn không mang dấu cách mới vẫn được tính lại mỗi lần Kế toán mở thẻ: xem lại khi tới vài nghìn đơn.
   - Phá có chủ ý: bỏ vế giá vốn, bỏ vế đơn cách cũ, đảo dấu số dư, tính cả số âm đều làm bài đỏ; đã hoàn nguyên.
   - **Còn chờ chủ:** đơn «Hoàn thành» mà Tour Đảo cần trả lại đối tác vẫn không hiện ở thẻ hay ở mục.
2. (Đã đóng 26/12.) Đơn đang ân hạn: mục mới ghi lại «Quá hạn, đang trong ân hạn tới …», cùng câu với danh sách cũ (`cauDangAnHan`); đơn «chờ vé» giữ «Hạn trả: tính khi đủ vé».

## Để bản sau (người đánh giá giao diện đề nghị 26/12, cần chữ mới do chủ chọn)

Tên cho nhóm của chính mình khi đứng cạnh nhóm tổ chức; câu ở Phiếu của tổ chức nói ai chuyển tiền; chữ «Đang nợ» ở «Trả sau của tôi».

## Kết quả kiểm

Trên `47ed04f44` (thêm: ân hạn, nhân viên kiêm Đối tác, đơn «Hoàn thành» còn nợ, ba chỗ bố cục): typecheck 0; `npm test` 13.444 bài, 13.440 đạt, 0 đỏ; Chrome của mục 37 bước, của thẻ 38 bước, đều đạt; e2e 13/14, `so-luong-a-vi-du` đỏ vì không gọi được dịch vụ xác minh Turnstile (mạng); chạy lại riêng thì đạt. Sau đó chỉ thêm một dòng độ đậm cho tên tổ chức, chạy lại các bài về kiểu và kịch bản Chrome của mục (kết quả trong báo cáo). Trong một lượt `npm test` trước đó, bài quét Thùng rác đỏ một lần ở `GET /api/thong-bao/moi-nhat`, hai lần chạy lại đều xanh; route đó nhánh không đụng.


Trên `35b8e23fb` (đã gộp bản chính 3.124; người thi công chạy, CHƯA có người kiểm độc lập):

- Đạt: typecheck; `npm test` 13.439 bài, 13.435 đạt, 0 đỏ, 4 «để sau» có sẵn; e2e 15/15; kịch bản Chrome của mục 28 bước, của thẻ «Đối tác nợ» 38 bước.
- `dot-c-smoke.mjs` thoát 1: bốn bước đầu (hai bước trang Tôi) đạt; đỏ ở trang «Cài đặt lập đơn» vì kịch bản chưa kể thẻ `moc-so-cai-dat`, trang này nhánh không đụng.
- **CHƯA chạy xong:** đo khung (`do-khung-ci.mjs`), gồm cả màn mới `account-doi-tac` và phần gieo đơn đối tác của nó. Chưa chạy lần nào tới cuối, trước hay sau khi gộp.
- Chưa thử: iPhone thật, dữ liệu thật.
- Hồ sơ, tổ chức, tài khoản đã xoá hẳn (ADR-0291): có bài qua lệnh thật ở `src/cong-no-cua-toi-so-moi.test.ts`.
