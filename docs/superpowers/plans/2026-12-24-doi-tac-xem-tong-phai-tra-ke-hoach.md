# Kế hoạch thi công: mục «Công nợ với Tour Đảo» ở trang «Của tôi» của đối tác (phần 1b)

> Hồ sơ có ngày (24/12/2026), bản 1. Đặc tả: `docs/superpowers/specs/2026-12-24-doi-tac-xem-tong-phai-tra.md` (**chủ duyệt 24/12/2026, bấm «Duyệt phần 1b»**). Làm **sau** phần 1: `docs/superpowers/plans/2026-12-24-man-tong-no-doi-tac-ke-hoach.md`. Người lập kế hoạch không thi công, không nghiệm thu (P15, N8). Kế hoạch soạn ở một phiên đám mây từ việc đọc mã ở `9418fd4d`; chưa qua vòng kiểm độc lập; **người thi công phải kiểm lại mọi tệp:dòng trước khi dựa vào**.

## Điểm xuất phát

- Phần 1 đã xong ít nhất tới việc V2 của kế hoạch phần 1 (câu đọc «đơn được tính» và hàm thuần gom theo đối tác). Chưa có thì dừng, không viết bản thứ hai của hai thứ đó.
- Không migration. Không đổi `src/shared/permissions.ts`. Không ADR mới (đặc tả mục 5).
- Đặc tả và kế hoạch này soạn ở phiên đám mây, chưa lên GitHub; việc W0 là chép vào kho.
- Thi công trong bản làm việc riêng, trên máy của chủ.

## Luật của lần thi công

1. **Không ai thấy số mới.** Phạm vi đơn của một người là đúng tập đơn mà `xemDuocPhieuCongNo` (kèm `xemPhieuToChuc`) trả «được» cho người đó. Có bài so đôi canh điều này (W2).
2. **Hồ sơ lấy từ phiên.** Route không nhận mã hồ sơ, mã tổ chức hay mã đơn từ trình duyệt.
3. **Chữ mới chỉ gồm chữ chủ đã duyệt:** tên mục «Công nợ với Tour Đảo»; «Bạn còn phải trả Tour Đảo … ₫»; «trong đó quá hạn … ₫»; «trong đó … ₫ chờ Kế toán xác nhận»; «đang chờ Kế toán xác nhận … ₫»; «Tour Đảo cần trả lại bạn … ₫»; «Bạn không còn khoản nào phải trả Tour Đảo.»; «chỉ gồm đơn bạn lập»; «Đơn đã xoá». Cần chữ khác thì dừng và hỏi chủ. Thêm dòng bảng tham chiếu cùng lần lưu, bằng công cụ sửa tệp.
4. **Không hiện hạn mức hay hạn mức còn lại** ở bất kỳ chữ nào trả về cho đối tác (ADR-0198 Đ1); bài của ADR-0198 giữ xanh.
5. Số chỉ tính ở máy chủ, bằng hàm gom của phần 1; trình duyệt không cộng.
6. Không đổi Phiếu công nợ, nút «Đã chuyển tiền», ai được bấm nút đó.
7. Mỗi việc đỏ trước, xanh sau; bộ dài chạy một lần ở W6. Người thi công không tự nghiệm thu. Không đẩy, không nhập: chủ tự chạy lệnh.

## Bảng việc

| # | Việc | Xong khi |
|---|---|---|
| W0 | Chép đặc tả và kế hoạch này vào đúng đường dẫn; lưu một lần chỉ có tài liệu | Hai tệp có trong kho; `node --test src/chi-duong-tinh.test.ts` xanh |
| W1 | Hàm thuần «tư cách của người xem»: từ hồ sơ của phiên, các tổ chức mình quản lý, các tổ chức mình là thành viên ⇒ danh sách nhóm (chính mình; từng tổ chức quản lý; từng tổ chức thành viên với cờ «chỉ đơn mình lập»). Lọc đầu ra của hàm gom phần 1 theo từng nhóm | Bài luật cho ví dụ 1, 4, 5 của đặc tả: đối tác cá nhân; người quản lý thấy cả ba đơn của tổ chức (5.000.000 ₫); thành viên chỉ thấy hai đơn mình lập (3.200.000 ₫) |
| W2 | Route mới (cổng `orders`; hỏi `can(staff, "credit.own.view", { ownerId: staff.id })`; chỉ tài khoản Đối tác theo `laTaiKhoanDoiTac`). Hồ sơ từ `staff.partyId`; tổ chức quản lý qua `toChucToiQuanLy()`; thành viên và đơn mình lập qua đúng hàm `xemPhieuToChuc` của `orders`. Kiểu trả về theo danh sách trắng ở `src/shared/contracts.ts` | Bài route trên D1 tạm: sáu ví dụ ở mục 3 của đặc tả đúng từng đồng; nhân viên, tài khoản lai nhận 403; gửi kèm mã hồ sơ của người khác thì bị bỏ qua, vẫn chỉ ra số của phiên. **Bài so đôi:** với mỗi tài khoản thử, mọi đơn trong mục đều mở được `GET /api/orders/:id/cong-no-dai-ly`, và không đơn nào mở được Phiếu mà số khác 0 lại thiếu trong mục |
| W3 | Màn: mục mới ở `public/account.html`, đứng ngay dưới phần tài khoản; vẽ ở một tệp cạnh `web/tra-sau-cua-toi.ts`, khởi chạy từ `web/account.ts`; chữ thuần ở `src/shared/`. Có đang tải, trống (mục vẫn hiện), lỗi kèm thử lại (không ẩn). Bấm đơn mở thẳng Phiếu bằng lối mở Phiếu đang có ở `web/order.ts` | Kịch bản Chrome ở khổ 390 và 1280 cho ví dụ 1, 2, 3, 4, 5; lỗi tải thì thấy câu lỗi và nút thử lại |
| W4 | Mục «Trả sau của tôi»: giữ hai câu của `dongTraSauCuaToi`, bỏ danh sách đơn ở `web/tra-sau-cua-toi.ts` (chủ chọn 1a). Soạn dòng trỏ đề nghị cho ADR-0173 Đ3 mục 3 và ADR-0198 Đ1 mục 5, sửa bằng công cụ sửa tệp để chủ được hỏi; không sửa thân hai ADR | Bài của ADR-0198 (chữ cho đối tác không chứa số hạn mức) xanh; kịch bản Chrome: đơn trả sau chỉ còn hiện ở mục mới |
| W5 | Tài liệu: bảng tham chiếu; mục mới trong Hướng dẫn Đối tác (cách xem tổng, cách trả tiền cho Tour Đảo); mục nhật ký thay đổi; `docs/SYSTEM-DESIGN.md` nếu thêm route | Bài canh chữ và bài Hướng dẫn (trần độ dài) xanh |
| W6 | Kiểm cuối: `npm run typecheck`, `npm test`, e2e nếu máy có mạng, kịch bản Chrome; người kiểm độc lập chỉ đọc và người đánh giá giao diện; báo cáo theo `docs/superpowers/specs/MAU-BAO-CAO-KET-QUA.md` | Không còn phát hiện mức chặn hay nặng. Thấy chặn thật (P16): bỏ phép lọc theo tư cách ở W1 ⇒ bài so đôi của W2 đỏ ⇒ hoàn nguyên; ghi ngày vào `docs/SO-HANG-RAO.md` |

## Chỗ dễ sai

- Người quản lý **có hiệu lực** và thành viên **đang** gắn với tổ chức: tính tại mỗi lần gọi (ADR-0271 Đ2). Thành viên đã rời tổ chức không còn nhóm của tổ chức đó.
- Một người vừa có đơn đứng tên mình, vừa quản lý một tổ chức, vừa là thành viên tổ chức khác: ba nhóm riêng, không cộng thành một tổng chung.
- Đối tác không nhận mã đơn đã xoá (ADR-0165 Đ3; `boDongDonDaXoa` ở route «Trả sau của tôi»): đơn trong Thùng rác vẫn tính vào tổng nhưng dòng không có mã, không có liên kết mở đơn. Đối chiếu lại ADR-0165 trước khi làm; lệch thì dừng hỏi.
- Lỗi tải: mục «Trả sau của tôi» hôm nay lặng lẽ ẩn khi lỗi; mục mới thì không được ẩn.
- Trang «Của tôi» có nhiều mục chỉ hiện theo điều kiện; mục mới đứng ngay dưới phần tài khoản, trước «Việc của tôi» và «Hồ sơ của tôi». Kiểm thứ tự thật trên khổ 390.
- `receipt` và `billing` không đọc bảng của `parties`; liên kết tổ chức đi qua ngữ cảnh do gốc lắp ráp tiêm (như route Phiếu đang làm).
- Trần cỡ gói trang «Của tôi»: vượt thì hỏi chủ trước khi nới.

## Vòng kiểm kế hoạch

- Chưa có. Kế hoạch dựa trên mã người soạn đã đọc: `web/tra-sau-cua-toi.ts`, route `GET /api/tra-sau/cua-toi`, `xemDuocPhieuCongNo`, `xemPhieuToChuc`, `dongTraSauCuaToi`, ô `credit.own.view`, ADR-0271 Đ2, ADR-0198 Đ1. Nên cho một người kiểm độc lập đọc đặc tả và kế hoạch trước W1.

## Việc để sau (không làm ở lần này)

- «Sổ theo tháng» cho đối tác của ADR-0081.
- Một lần chuyển tiền trả nhiều đơn.
- Đưa tổng lên danh sách Đơn hàng của đối tác.
