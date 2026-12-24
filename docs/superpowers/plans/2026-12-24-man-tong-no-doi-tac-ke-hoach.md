# Kế hoạch thi công: thẻ «Đối tác nợ» trong màn Sổ công nợ (phần 1 của việc tách hai luồng tiền)

> Hồ sơ có ngày (24/12/2026), bản 1. Đặc tả: `docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md` (**chủ duyệt 24/12/2026, bấm «Duyệt đặc tả»**). Nền: `docs/superpowers/specs/2026-12-24-nghien-cuu-tach-hai-luong-thanh-toan.md`. Người lập kế hoạch không thi công, không nghiệm thu (P15, N8). Kế hoạch soạn ở một phiên đám mây từ việc đọc mã ở `9418fd4d`; chưa qua vòng kiểm độc lập; **người thi công phải kiểm lại mọi tệp:dòng trước khi dựa vào**.

## Điểm xuất phát

- Bản chính lúc soạn: `9418fd4d` (sau bản 3.117). Trước khi làm, xem bản chính có đổi gì ở `web/so-cong-no.ts`, `src/modules/billing/service.ts`, `src/modules/billing/cong-no-dai-ly.ts` kể từ đó không.
- Không migration. Không đổi `src/shared/permissions.ts`. Không ADR mới (đặc tả mục 5).
- Đặc tả, kế hoạch này và bản nghiên cứu được soạn ở phiên đám mây, **chưa lên GitHub**. Việc V0 là chép chúng vào kho.
- Thi công trong bản làm việc riêng (`.claude/worktrees/<tên>`), trên máy của chủ.

## Luật của lần thi công

1. **Chỉ thêm một chỗ nhìn.** Không ghi dòng sổ, không đổi công thức «Công nợ đại lý», không đổi một số nào của thẻ hôm nay (có bài canh ở V3).
2. **Chữ mới chỉ gồm chữ trong đặc tả đã duyệt:** tên hai thẻ «Đối tác nợ», «Tiền đang giữ»; hai câu dẫn; bốn tên ô tổng; các nút lọc (Tất cả, Quá hạn, Trả sau, Thanh toán ngay, Cần trả lại, Có khoản chờ, Khách lẻ); «trong đó … ₫ chờ Kế toán xác nhận»; «trong đó trả sau … ₫»; «Không đối tác nào đang nợ Tour Đảo.»; nút «Mở Phiếu»; chiều ngược «Tour Đảo cần trả lại đối tác». Cần chữ nào khác thì dừng và hỏi chủ. Tệp nguồn bảng tham chiếu sửa bằng công cụ sửa tệp, cùng lần lưu với chữ.
3. **Số chỉ tính ở máy chủ**, từ `congNoNhieuDon`. Trình duyệt không cộng, không trừ, kể cả ô tổng.
4. Mỗi việc đỏ trước, xanh sau. Bộ dài (`npm test`, e2e, kịch bản Chrome) chạy một lần ở V7.
5. Người thi công không tự nghiệm thu: sau V6 gọi `nguoi-kiem-doc-lap` và `nguoi-danh-gia-giao-dien`.
6. Không đẩy, không nhập: chủ tự chạy lệnh.

## Bảng việc

| # | Việc | Xong khi |
|---|---|---|
| V0 | Chép đặc tả, kế hoạch này và bản nghiên cứu vào đúng đường dẫn; lưu một lần chỉ có tài liệu | Ba tệp có trong kho; `node --test src/chi-duong-tinh.test.ts` xanh |
| V1 | Câu đọc «đơn được tính»: đã xác nhận, chưa huỷ, chưa «Hoàn thành», có bên đặt; kèm ngày đi gần nhất, hình thức thanh toán, cờ Thùng rác, và bên đặt có chỉ mang loại «Khách lẻ» không. Đọc bảng của `orders` qua view công bố (thêm view thì khai ở `orders`, không đọc thẳng) | Bài repo: đơn nháp, chờ xác nhận, đã huỷ, đã «Hoàn thành» không ra; đơn trong Thùng rác ra kèm cờ; đơn đã qua bước chốt mà chưa «Hoàn thành» có ra |
| V2 | Hàm thuần gom theo đối tác (cạnh `src/modules/billing/rules.ts`, có bài luật cạnh tệp). Vào: từng đơn với `phieu.tong`, `phieu.daThu`, `phieu.conLai`, hạn trả và trạng thái quá hạn, khoản nộp đang chờ, cờ ở V1. Ra: hàng đối tác (tổng nợ = cộng các đơn dương; cần trả lại = cộng các đơn âm, đứng riêng; «trong đó trả sau»; «trong đó chờ xác nhận»; có đơn quá hạn; ngày đi gần nhất), bốn ô tổng, thứ tự mặc định, nhóm «Khách lẻ» tách riêng với tổng riêng | Bài luật đúng từng đồng cho ví dụ 1, 3, 4, 5, 6, 7 của đặc tả; khách lẻ không vào bốn ô tổng của đối tác; đơn `phieu: null` bị bỏ, không đoán |
| V3 | Route mới cho thẻ (cổng `office`, hỏi `can(staff, "ledger.view")` như `GET /api/ledger`; chặn tài khoản giữ quyền Đối tác như khối khoản nộp chờ). Kiểu trả về ở `src/shared/contracts.ts` | Bài route trên D1 tạm: Kế toán và Quản trị hệ thống nhận 200; Bán hàng, Quản trị, Đối tác, tài khoản lai nhận 403. Ví dụ 2 (đơn chưa có dòng sổ vẫn ra) và ví dụ 8 (số một đơn bằng Phiếu và bằng cột «Còn thu»; «trong đó trả sau» bằng `tong` của `noCacBenDat`). `GET /api/ledger` trả đúng như trước trên cùng dữ liệu |
| V4 | Đo tốc độ với 500 đơn được tính. Nếu chậm vì `congNoNhieuDon` đọc khoản khai theo từng đơn (`src/modules/billing/cong-no-dai-ly.ts:75`) thì đổi đường đọc thành theo lô, không đổi công thức; mọi bài của `src/cong-no-dai-ly.test.ts` giữ xanh | Bài đo cho con số ≤ 2 giây; ghi con số vào sổ điều phối |
| V5 | Màn: hai thẻ trong `web/so-cong-no.ts` (khuôn thẻ phụ như `web/hoa-hong.ts`), thẻ hôm nay mở trước. Thẻ mới tải riêng; có đang tải, trống, lỗi kèm thử lại; ô tổng, tìm, lọc, danh sách, chi tiết đối tác; khổ hẹp mỗi đơn một thẻ con; nút «Mở Phiếu». Chữ ở `src/shared/so-cong-no-hien-thi.ts` | Kịch bản Chrome mới ở khổ 390 và 1280 cho ví dụ 1, 3, 6, 7; thẻ mới lỗi thì thẻ hôm nay vẫn dùng được và ngược lại; không cuộn ngang ở 390 |
| V6 | Chữ và tài liệu: thêm dòng bảng tham chiếu cho các tên mới; sửa Phiếu công nợ (`web/order.ts`, dòng «Tour Đảo nợ đại lý») thành «Tour Đảo cần trả lại đối tác»; mục mới trong Hướng dẫn Kế toán về hai thẻ; mục nhật ký thay đổi; `docs/SYSTEM-DESIGN.md` nếu thêm route | Bài canh chữ nút và bảng tham chiếu xanh; bài Hướng dẫn trong trần độ dài |
| V7 | Kiểm cuối: `npm run typecheck`, `npm test`, e2e (nếu máy có mạng), kịch bản Chrome; người kiểm độc lập chỉ đọc và người đánh giá giao diện; báo cáo theo `docs/superpowers/specs/MAU-BAO-CAO-KET-QUA.md` | Không còn phát hiện mức chặn hay nặng. Thấy chặn thật (P16): gỡ phép kiểm quyền ở route mới ⇒ bài quyền của V3 đỏ ⇒ hoàn nguyên |

## Chỗ dễ sai

- `KetQuaCongNo.no` đã kẹp về 0 và đơn huỷ bằng 0; thẻ phải dùng `phieu.conLai` (giữ dấu) mới ra được «Tour Đảo cần trả lại đối tác».
- Đơn thanh toán ngay không có «quá hạn»: chỉ xếp theo ngày đi. Trạng thái quá hạn của đơn trả sau lấy đúng hàm đang dùng ở `src/modules/billing/tra-sau.ts` (`noCacBenDat`), không viết lại.
- «Khoản chờ» ở đặc tả là khoản đối tác đã bấm «Đã chuyển tiền» (bảng khoản nộp, trạng thái chờ). Khoản «Công ty thu» chờ đối chiếu là chuyện khác; nếu thấy cần hiện thì hỏi chủ, không tự thêm chữ.
- «Khách lẻ»: bên đặt chỉ mang loại đối tác «Khách lẻ». Bên đặt mang thêm một loại đối tác khác thì tính là đối tác. Dùng lại vị từ đang có của `orders` cho dấu phí đưa đón, không viết vị từ thứ hai.
- Đơn của thành viên tổ chức gom theo bên đặt của đơn (tổ chức), không theo người lập.
- Tên đối tác đi qua view nhãn hồ sơ; hồ sơ đã xoá hiện theo luật đang có của Sổ công nợ.
- Trần cỡ gói trang (`src/goi-trang-nhe.test.ts`): vượt thì hỏi chủ trước khi nới.
- Bài «số lạ thương mại» và bài quét route đọc tiền có thể đòi khai route mới vào danh sách; khai đúng chỗ, không nới danh sách miễn.

## Vòng kiểm kế hoạch

- Chưa có. Kế hoạch dựa trên: mã người soạn đã đọc (`congNoNhieuDon`, `soCongNo`, `noCacBenDat`, ô quyền `ledger.view`, lỗi tải của màn), và bản thẩm định bán hàng, trải nghiệm ngày 24/12 (các tệp:dòng của màn). Nên cho một người kiểm độc lập đọc kế hoạch trước V1.

## Việc để sau (không làm ở lần này)

- Phần 1b: màn để đối tác tự xem tổng mình còn phải trả (chạm quyền, đặc tả riêng).
- Các «thắng nhanh» của bản thẩm định: sửa Hướng dẫn Đối tác; câu nhắc ở form «Nhập khoản thu»; gom tên; đưa «Bạn trả Công ty» ra thanh đáy màn đặt.
- Các phần 2a, 2b, 3, 4, 5 của lộ trình trong bản nghiên cứu.
