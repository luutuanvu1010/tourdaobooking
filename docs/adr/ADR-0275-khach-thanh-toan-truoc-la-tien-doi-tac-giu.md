# ADR-0275 — «Khách thanh toán trước» của văn phòng là tiền đối tác của đơn đang giữ, không phải tiền nhân viên giữ

- **Trạng thái:** **accepted** 2026-12-17 — chủ dự án gõ trực tiếp trong khung trò chuyện của phiên thi công. Lời chốt nguyên tắc (Đ1), nguyên văn: *«dường như có gì chưa đúng, phần khách hàng đã trả trước, chính là trả cho vai đối tác (tức người lập đơn) , hoặc nếu là công ty lập đơn giùm thì phần trả trước đó vẫn là trả cho đối tác, không phải trả cho công ty Tour đảo»*; sau khi người soạn nêu lại bằng ví dụ con số: *«đúng ý tôi, sửa đi»*. Lời quyết hai hệ quả người soạn trình (bước Kế toán; vé), nguyên văn: *«1- theo tôi thì không cần xác nhận Bên kia đã nhận, vì số báo Khách thanh toán trước chỉ ảnh hưởng đến biên lai gửi cho khách lẻ, không ảnh hưởng đến công nợ của đối tác (vai đối tác) với công ty. 2- Đồng ý»* (câu 1 thành Đ2; câu 2 giữ luật vé). Trước đó: proposed cùng ngày, AI soạn, không tự duyệt (Hiến pháp N3).
- **Loại:** việc lớn (tiền). Không migration, không đổi bản đồ quyền, không thêm cột hay công tắc. Người kiểm độc lập sau thi công. **Cửa:** hai chiều — gỡ mã là về ADR-0274; khoản đã ghi theo luật nào thì giữ nguyên dạng đó trên sổ (không viết lại khoản cũ).
- **Số quyết định chạm tiền trong lượt duyệt:** 2 (Đ1, Đ2).
- **Sửa:** ADR-0274 Đ2 (người thu là người lập, vai nhân viên) và phần tương ứng của Đ3 («sổ, công nợ, mở vé coi nó như người lập tự bấm Nhập khoản thu → tiền mặt, tôi thu»). **Nới có phạm vi:** ADR-0132 điều 1, 3 (khoản khách trả bên đặt do người khác khai phải chờ Kế toán «Bên kia đã nhận») — chỉ riêng khoản sinh từ số «Khách thanh toán trước» trong lô xác nhận; lựa chọn «khách trả cho đại lý» ở «Nhập khoản thu» giữ nguyên bước chờ.
- **Giữ:** ADR-0274 Đ1 (ô, người dùng, số khai trên nháp, khoá, giới hạn tổng), phần còn lại của Đ3 (đúng một khoản, cùng lô xác nhận, ghi chú «Khách thanh toán trước», không mang dấu khoản khai của đối tác); ADR-0135 Đ7; ADR-0159, ADR-0197, ADR-0236 (nhánh tài khoản Đối tác nguyên vẹn); ADR-0272 Đ2 (tiền bên đặt đang cầm không mở vé); ADR-0182 (Công nợ đại lý).
- **Kernel 18:** dòng tiền và dòng dấu vết; tờ khai không đổi.
- **Xây trên lỗ đang hở:** không.

## Bối cảnh
ADR-0274 (chạy thật cùng bản 3.107, 17/12) hiểu câu chốt «Tôi thu tiền mặt» của chủ là nhân viên lập đơn thu tiền thay công ty. Chủ bấm thử trên bản chạy thật: đơn 1.050.000 đ, giá đại lý 997.500 đ, gõ 500.000 đ. Phiếu công nợ với Tour Đảo ghi «Đã thu 500.000 đ», mã QR chỉ còn 497.500 đ, và trang đơn ghi người lập «còn 500.000 đ chưa nộp về công ty». Chủ nói rõ ý đúng: khách trả trước là trả cho đối tác của đơn, kể cả khi công ty lập đơn giùm; công ty không thu khoản đó.

## Quyết định
1. **Đ1 — Người giữ tiền là bên đặt của đơn.** Khi người lập HIỆN không giữ quyền Đối tác và đơn có bên đặt được hưởng (theo bản chụp của chính lô xác nhận), khoản thu sinh từ số «Khách thanh toán trước» ghi: tiền mặt, **người thu là bên đặt** (vai `BOOKER`); cột người ghi của khoản vẫn là người lập, dù ai bấm xác nhận. Hệ quả theo các luật sẵn có, không viết luật tiền mới:
   - không sinh dòng nào trên nhân viên;
   - «Công nợ còn lại» của đối tác với công ty và mã QR của phiếu **không giảm** vì khoản này (ADR-0182: chỉ tính tiền công ty đã nhận);
   - phía khách vẫn thấy đã trả số đó, «Còn lại» của đơn giảm tương ứng;
   - vé chưa mở nhờ khoản này; mở khi đối tác đã nộp về công ty đủ phần mình nợ, hoặc dùng «Duyệt trả sau» (ADR-0272 Đ2). [chủ: câu 2 «Đồng ý»]
   Đơn không có bên đặt được hưởng (không thể có qua route từ ADR-0250, chỉ còn ở dữ liệu cũ): giữ cách ghi của ADR-0274 (người lập thu).
2. **Đ2 — Không chờ Kế toán «Bên kia đã nhận».** Khoản của Đ1 KHÔNG là lời khai chờ xác nhận: không ghi dấu chờ, dòng giữ hộ sinh ngay trên bên đặt trong cùng lô (đúng trạng thái của khoản «khách trả cho đại lý» sau khi Kế toán đã bấm «Bên kia đã nhận»). Vì vậy khoản này không chặn «Xác nhận khách đã trả đủ». [chủ: câu 1]

## Đối chiếu
- **Oracle 1 / Hiến chương 5.4 (một sự thật, mỗi số tiền một hàm):** cùng một việc ngoài đời («khách đưa tiền cho đối tác») cho ra cùng một loại khoản dù gõ ở màn Tạo đơn hay ở «Nhập khoản thu», đọc bởi cùng các hàm công nợ, vé.
- **Oracle 2, 3 / Hiến chương 1.2, 5.1:** vẫn một lệnh, một lô với câu xác nhận, có dấu vết người lập và người bấm. Theo Oracle và ADR-0132, lời khai về tiền người khác cầm nên có người thứ hai xác nhận; Đ2 bỏ bước đó cho riêng khoản này theo lời chủ, vì nó không làm đổi số công ty phải thu của đối tác (công nợ theo giá đại lý, vé chỉ mở theo tiền đã về công ty), chỉ đổi số «khách đã trả» trên biên nhận của khách.
- **MWG T1, đúng quy mô:** không thêm bảng, cột, công tắc, ô quyền; chỉ đổi người thu của khoản. Lỗi thật nó chặn: công ty tưởng đã thu tiền mà thực ra tiền ở tay đối tác, đối tác được trừ nợ sai, nhân viên bị ghi nợ tiền mình không cầm. Bỏ bước Kế toán bớt một lần bấm cho mỗi đơn ở quy mô ~30 nhân viên.

## Phương án bị bác
- **Giữ bước chờ Kế toán như mọi khoản «khách trả cho đại lý»** (người soạn khuyến nghị): chủ bác — thêm một lần bấm cho mỗi đơn mà không bảo vệ số tiền nào của công ty.
- **Ghi mang dấu «Khách đặt cọc trước» của tài khoản Đối tác:** khoản sẽ hiện tên «Khách đặt cọc cho đối tác» dù đối tác không khai, và kéo theo các luật riêng của khoản khai (chặn chuyển cọc, bất biến `R-BIL-DC*`).
- **Giữ ADR-0274, chỉ sửa phiếu công nợ cho không trừ:** sổ vẫn ghi nhân viên giữ tiền mình không cầm; hai nơi đọc cùng một khoản ra hai nghĩa.

## Hệ quả
- **Rủi ro chủ đã nhận ở Đ2:** nhân viên gõ sai số thì biên nhận của khách ghi «đã trả» sai và sổ ghi đối tác đang giữ số đó mà không ai xác nhận. Công nợ đối tác với công ty và việc mở vé không bị ảnh hưởng. Sửa bằng «Sửa khoản thu đã ghi» / «Huỷ khoản thu» như mọi khoản thu.
- Bài kiểm ghim chỗ ADR-0274 gặp ADR-0272 đổi chiều: khoản mang vai bên đặt, vé khoá tới khi đối tác nộp.
- **Đổi hành vi hẹp của ADR-0274 đi tiếp:** tài khoản đã thôi quyền Đối tác mà còn nháp có số khai — khi xác nhận nay ghi bên đặt của đơn giữ tiền (trước là người lập giữ). Hai bài kiểm b3, b5 của `dat-coc-route.test.ts` sửa theo; b5 tách thêm ca b5b.
- Câu gợi ý dưới ô, giải nghĩa trong bảng từ, một câu của hướng dẫn Bán hàng đổi theo; tên ô giữ «Khách thanh toán trước».
- Khoản đã ghi theo ADR-0274 trên bản chạy thật (ít nhất khoản 500.000 đ của đơn thử TD-20261217-0003) không tự đổi: chủ hoặc Kế toán bấm «Huỷ khoản thu» rồi ghi lại nếu cần.
- Bất biến `R-BIL-DC2` không đổi (bằng chứng vẫn là dòng nhật ký «Khách thanh toán trước …»).

## Còn chờ chủ
- **Hai ca sổ vàng `SV-DC-01`, `SV-DC-03`** (Đối tác khai cọc mà không phải bên đặt được hưởng, tự xác nhận): đường gốc đã bị ADR-0185 chặn, đường dựng thay thế (thôi quyền Đối tác rồi tự xác nhận) nay đi nhánh văn phòng nên không còn ra đáp án cũ. Bài kiểm khẳng định hành vi mới rồi dừng, tệp sổ vàng không sửa. Khuyến nghị: bỏ hai ca này ở lần sửa sổ vàng kế tiếp. Không chặn việc phát hành.

## Điều chưa chắc
- Đơn khách lẻ do văn phòng lập (khách của đơn chính là bên đặt): số gõ vào ô được ghi là tiền chính khách đó đang giữ, công ty chưa nhận gì, nên «Công nợ còn lại» vẫn đủ và vé chưa mở. Đúng chữ lời chủ («không phải trả cho công ty»), nhưng với khách lẻ ô này gần như không có nghĩa; chưa có ca thật để xét riêng.
- Đơn Trả sau do văn phòng lập cho đối tác: ô vẫn hiện, khoản sinh ra theo Đ1, Đ2. Chưa có ca thật.
- Người lập chính là bên đặt của đơn (cùng một hồ sơ, như ca chủ bấm thử): dòng giữ hộ nằm trên hồ sơ đó với tư cách bên đặt; công nợ không giảm. Người kiểm độc lập 17/12 chỉ đọc mã ca này, chưa có bài kiểm riêng.
