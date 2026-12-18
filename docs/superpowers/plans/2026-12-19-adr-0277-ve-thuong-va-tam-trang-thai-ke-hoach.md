# Kế hoạch thi công ADR-0277 — vé thông thường không cần duyệt; huy hiệu tám trạng thái

> Lập 19/12/2026 sau lời duyệt của chủ. **Chuẩn duy nhất** là hai văn bản chủ đã duyệt: `docs/adr/ADR-0277-ve-thuong-khong-can-duyet-va-tam-trang-thai-don.md` và `docs/superpowers/specs/2026-12-18-tam-trang-thai-don-ve-thuong-khong-can-duyet.md`. Tệp này chỉ xếp thứ tự và nói cách làm; nó **không** thêm hành vi nào. Chỗ nào tệp này lệch hai văn bản trên thì hai văn bản trên thắng và người thi công báo lại.

## Luật của lần thi công này

1. **Không có «điều AI tự áp».** Bài học 18/12 (lời chủ: «không đụng những gì không được đề cập»): gặp một lựa chọn về hành vi, chữ người dùng thấy, quyền hay tiền mà ADR-0277 không nói thì DỪNG việc đó, ghi vào sổ điều phối và báo phiên điều phối; không tự chọn.
2. Không migration, không thêm bảng, không thêm ô quyền, không đổi `src/shared/permissions.ts`, không đổi luật tiền nào, không đổi luật báo đẩy.
3. Không thêm màu, cỡ chữ, bóng hay token giao diện. Huy hiệu mới dùng lại lớp màu đang có của nhóm nó thuộc về (mục Việc 5).
4. Chữ mới trên màn chỉ gồm bốn tên «Chờ thanh toán», «Xác nhận và chờ thanh toán», «Đã thanh toán», «Đã hoàn tiền», chữ «Mặc định: không cần kiểm» trở lại, và mục nhật ký thay đổi. Cần chữ nào khác thì dừng và báo.
5. Không nới trần, danh sách cho phép hay bài canh nào. Vượt trần dung lượng gói trang hoặc trần chữ thì dừng và báo con số.
6. Không sửa `docs/adr/`, `CLAUDE.md`, `.claude/`, `playbook/`, `.dev.vars`; không push, không gộp, không triển khai.
7. Không chạy `node --test` thiếu tên tệp. `npm test` đầy đủ và trọn bộ e2e do phiên điều phối chạy một lần ở cuối bằng `npm run kiem-truoc-nhap`. Mỗi lần chạy bài dùng `TMPDIR=$(mktemp -d)`. Chỉ dừng tiến trình do chính mình khởi chạy.
8. Mỗi việc đỏ trước, xanh sau; lưu từng việc một lần lưu, thông điệp tiếng Việt nói việc và vì sao.

## Việc 1 — Đ1: thu hồi Đ1 và Đ2 của ADR-0276, giữ Đ3

Mã của ADR-0276 nằm ở các lần lưu `a0442b16a..b70fd3fd0`. Phần của Đ3 (thẻ «Đơn chưa có người phụ trách» hiện đơn ngay) là lần lưu `8a07feeee` và các bài của nó.

- Với từng tệp ngoài `docs/` đã đổi trong khoảng đó (`git diff --name-only a0442b16a..b70fd3fd0 -- . ':!docs'`): đưa về đúng nội dung ở `a0442b16a`, **trừ** (a) các đoạn thuộc Đ3: `vaoTheCanhBao` không còn vế 15 phút, chỗ gọi ở route `GET /api/orders/chua-co-ban-hang`, và các bài kiểm của Đ3; (b) mục nhật ký thay đổi 3.109 (đã phát hành, là lịch sử, giữ nguyên).
- Khung thử và bài kiểm dựng cho mặc định «cần» (khai «không cần» ở chỗ gieo dữ liệu, `w.xacNhanDon` khai miễn, cố định mốc dòng gieo công tắc, tham số `tuNhanKhiKhongMoi`, `chiMacDinh`) trở về như `a0442b16a`, trừ khi một bài của Đ3 còn cần.
- Tệp bài mới của ADR-0276 (`src/modules/orders/nguoi-phu-trach-duyet-don.test.ts`, `tests/e2e/nguoi-phu-trach-duyet-don.mjs`): viết lại thành bài của ADR-0277 Đ1 — đỏ trước trên mã 3.109, xanh sau khi gỡ. Phải có: Đối tác gửi đơn dịch vụ không dòng cờ ⇒ được xác nhận ngay và có ngay ở thẻ (tiêu chí 1); dịch vụ gạt bật ⇒ chờ; Thực tập tự xác nhận đơn vé thông thường (tiêu chí 8); nhân viên xác nhận thẳng không mời ai ⇒ ô người phụ trách trống (tiêu chí 5, Đ1 điểm 4); dòng «không cần» ghi từ trước vẫn có hiệu lực, vé chưa có dòng hiện Tắt và chữ «Mặc định: không cần kiểm» (tiêu chí 9).
- Bài ghi lại hành vi đang có về tin báo (tiêu chí 2): Đối tác gửi đơn vé thông thường, đơn chưa có Hướng dẫn viên ⇒ Bán hàng có tin «Có đơn mới <mã>, chưa có Hướng dẫn viên» ở ngăn «Của tôi». Nếu kết quả khác thì KHÔNG sửa luật báo: ghi sự thật kèm tệp:dòng và báo.

## Việc 2 — Đ2: hàm thuần đặt tên và bảng tham chiếu

- Một hàm thuần mới ở `src/shared/` (có bài cạnh tệp), nhận: giá trị cột trạng thái, cờ đang chờ, mốc «Hoàn thành», đơn có phải Trả sau không, cờ «đủ tiền», cờ «đã hoàn tiền»; trả khoá và tên của một trong tám dòng ở bảng Đ2. Thứ tự xét: đơn huỷ (đã hoàn tiền ⇒ «Đã hoàn tiền», còn lại «Đã huỷ») → đơn chưa xác nhận (đang chờ ⇒ «Chờ xác nhận», còn lại «Chưa xác nhận») → đơn đã xác nhận (có mốc «Hoàn thành» ⇒ «Hoàn thành»; đủ tiền ⇒ «Đã thanh toán»; Trả sau ⇒ «Xác nhận và chờ thanh toán»; còn lại «Chờ thanh toán»). Mốc «Khách đã trả đủ» không phải đầu vào (Đ2 điểm 3).
- Hàm cũ `trangThaiHienThi`, `STATUS_LABEL`, `NHAN_DANG_CHO_XAC_NHAN` ở `src/shared/order-status-label.ts` giữ nguyên cho biên nhận, ba nút lọc, câu báo lỗi, phiếu hỗ trợ, sổ công nợ, dải «Đơn của tôi» (Đ2 điểm 4, 6). Bốn tên đang có trong hàm mới lấy từ chính các hằng đó, không gõ lại chuỗi.
- Bài kiểm duyệt hết các tổ hợp đầu vào: mỗi tổ hợp ra đúng một tên (tiêu chí 10).
- Bảng tham chiếu (`src/shared/bang-tham-chieu*.ts`): thêm bốn tên mới kèm nghĩa đúng chữ của bảng Đ2 và Đ2 điểm 2; ghi «Chưa xác nhận», «Đã xác nhận», «Đã huỷ» còn là tên nhóm ở ba nút lọc; ghi «Khách đã trả đủ» là tên bước, không còn là tên ở huy hiệu. Căn cứ «đã chốt» trỏ ADR-0277. Sinh lại `docs/BANG-THAM-CHIEU.md` (tiêu chí 13).

## Việc 3 — Đ2: số liệu tiền cho danh sách

- Ở vùng tiền (`src/modules/billing/`), đưa ra qua cửa `index.ts` một phép đọc cho NHIỀU đơn trả về, với mỗi đơn: cờ «đã thu đủ» đúng như `tienDonVe` trả cho đơn đó; số nợ của đơn Trả sau đúng số khối Thanh toán đang hiện; và với đơn huỷ: đã có khoản hoàn trả cho khách chưa, còn khoản hoàn nào chờ chi không (đúng các số khối tiền của đơn huỷ đang hiện).
- Chỉ đọc. Không viết lại luật: dùng lại hàm thuần đang có của `tienDonVe` cho phần quyết định; chỉ gom việc đọc dữ liệu thành lô.
- Bài kiểm so phép đọc hàng loạt với phép tính từng đơn trên cả ba nhánh (đơn Đối tác tự lập; đơn nhân viên lập có bên đặt cầm tiền; đơn nhân viên lập khác), gồm cả khoản nộp đang chờ Kế toán, đơn Trả sau còn nợ và hết nợ, đơn huỷ có hoàn và chưa hoàn (tiêu chí 11).

## Việc 4 — Đ2: máy chủ gửi tên kèm đơn

- Gốc lắp ráp (`src/index.ts`) trao phép đọc của Việc 3 cho route danh sách đơn, route danh sách đơn đang chờ và route chi tiết đơn của vùng đơn, theo đúng cách đang trao `tienDonVe` cho route vé. Vùng đơn không đọc bảng `bil_*`; bài canh kiến trúc phải xanh mà không thêm ngoại lệ.
- Mỗi đơn trong câu trả lời mang thêm khoá và tên trạng thái do hàm của Việc 2 tính. Khai kiểu ở `src/shared/contracts.ts`.
- Bài qua route thật cho tiêu chí 1, 3, 4, 5, 6, 7, 8 và bài «tên ở danh sách trùng tên ở chi tiết» cho cùng một đơn (tiêu chí 11).
- Đo tiêu chí 14: trên cùng dữ liệu thử có 50 đơn, đo thời gian máy chủ trả danh sách trước Việc 4 và sau Việc 4 (mỗi bên ít nhất 5 lượt, lấy trung vị). Ghi hai con số vào sổ điều phối. Tăng quá 20 % thì DỪNG và báo.

## Việc 5 — Đ2: huy hiệu ở ba màn

- Danh sách Đơn hàng (thẻ đơn), trang danh sách đơn đang chờ, đầu trang chi tiết đơn: hiện tên máy chủ gửi. Màn không tự tính.
- Lớp màu: dùng lại lớp đang có. «Chờ thanh toán», «Xác nhận và chờ thanh toán», «Đã thanh toán» dùng lớp của «Đã xác nhận»; «Hoàn thành» dùng lớp của «Hoàn thành»; «Đã hoàn tiền» dùng lớp của «Đã huỷ»; hai tên của đơn chưa xác nhận giữ lớp đang có. Không thêm quy tắc CSS mới về màu.
- Ba nút lọc, dải «Đơn của tôi», phiếu hỗ trợ, sổ công nợ, biên nhận: không đổi một chữ (tiêu chí 12, có bài canh).
- Gói trang Đơn hàng: `npm run build:web` rồi chạy bài canh dung lượng. Vượt trần thì DỪNG và báo số byte vượt (tiêu chí 14).
- Chạy lại kịch bản bấm thử trên trình duyệt của danh sách Đơn hàng và trang đơn theo `docs/KICH-BAN-CHROME.md`, kèm `AXE_JS`; ba kịch bản đã chép ngày 18/12 cho ADR-0276 (viết cho mặc định «cần») chép thành bản 19/12 đúng với Đ1 và chạy lại (tiêu chí 15). Bước đỏ có sẵn, không do việc này, thì ghi lại, không sửa.

## Việc 6 — Tài liệu và nhật ký thay đổi

- `docs/SYSTEM-DESIGN.md`: §6 và các dòng API nói đúng Đ1 (bỏ phần Đ1, Đ2 của ADR-0276, giữ Đ3) và Đ2; thêm một dòng ở §16 «lệch có chủ ý» cho hai mức tên, trỏ ADR-0277. `docs/CHANGE-GUIDE.md`, `docs/data-dictionary.json` và bản sinh: đưa các câu của ADR-0276 Đ1, Đ2 về đúng sự thật mới. Bài hướng dẫn đã sửa ở 3.109 (bước 4 bài Phí đưa đón, mô tả nút «Xác nhận đơn», «Gửi đơn»): đưa về đúng sự thật mới, ghi lại dấu bằng `npm run huong-dan:xem-lai` sau khi đọc lại.
- Mục nhật ký thay đổi cho bản kế tiếp (số tạm 3.110), lời thường, chỉ nói điều mã thật sự làm: vé thông thường của Đối tác lại được xác nhận ngay; vé gạt bật «Cần kiểm vé» mới phải chờ; huy hiệu của đơn có bốn tên mới về tiền; thẻ «Đơn chưa có người phụ trách» vẫn hiện đơn ngay.
- Sổ điều phối `docs/superpowers/plans/2026-12-19-adr-0277-thi-cong-nhat-ky.md`: từng việc, bài đỏ trước xanh sau, hai con số đo, điều đã dừng, điều thấy nhưng không sửa.

## Việc 7 — Kiểm trước khi báo

`npm run typecheck` 0 lỗi; mọi tệp bài chỉ định tên liên quan tới tệp đã chạm; các kịch bản e2e đã chạm chạy riêng từng cái; cây sạch. Báo cáo cuối nêu rõ điều chưa làm, chưa kiểm.

## Sau thi công (phiên điều phối)

Người kiểm độc lập đối chiếu toàn bộ thay đổi với đúng ADR-0277 và đặc tả, xếp vào «có nêu», «không nêu nhưng bắt buộc», «làm thêm», và soát riêng phần chạm tiền (Việc 3). Gỡ phần «làm thêm». Chạy `npm run kiem-truoc-nhap` một lần trên bản cuối. Báo chủ và đưa lệnh nhập.
