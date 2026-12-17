# ADR-0275 — «Khách thanh toán trước» của văn phòng là tiền đối tác của đơn đang giữ, không phải tiền nhân viên giữ

- **Trạng thái:** **proposed** 2026-12-17 — AI soạn, không tự duyệt (Hiến pháp N3). Chủ dự án đã gõ trực tiếp trong khung trò chuyện của phiên thi công, nguyên văn: *«dường như có gì chưa đúng, phần khách hàng đã trả trước, chính là trả cho vai đối tác (tức người lập đơn) , hoặc nếu là công ty lập đơn giùm thì phần trả trước đó vẫn là trả cho đối tác, không phải trả cho công ty Tour đảo»*; sau khi người soạn nêu lại bằng ví dụ con số (phiếu công nợ và mã QR phải là 997.500 đ, 500.000 đ ghi là đối tác đang giữ): *«đúng ý tôi, sửa đi»*. Đó là lời chốt nguyên tắc; lời duyệt ADR này (kèm hai hệ quả ở mục «Cần chủ quyết») chờ chủ gõ riêng.
- **Loại:** việc lớn (tiền). Không migration, không đổi bản đồ quyền, không thêm cột hay công tắc. Người kiểm độc lập sau thi công. **Cửa:** hai chiều — gỡ mã là về ADR-0274; khoản đã ghi theo luật nào thì giữ nguyên dạng đó trên sổ (không viết lại khoản cũ).
- **Số quyết định chạm tiền trong lượt duyệt:** 1 (Đ1).
- **Sửa:** ADR-0274 Đ2 (người thu là người lập, vai nhân viên) và phần tương ứng của Đ3 («sổ, công nợ, mở vé coi nó như người lập tự bấm Nhập khoản thu → tiền mặt, tôi thu»).
- **Giữ:** ADR-0274 Đ1 (ô, người dùng, số khai trên nháp, khoá, giới hạn tổng), phần còn lại của Đ3 (đúng một khoản, cùng lô xác nhận, ghi chú «Khách thanh toán trước», không mang dấu khoản khai của đối tác); ADR-0135 Đ7; ADR-0159, ADR-0197, ADR-0236 (nhánh tài khoản Đối tác nguyên vẹn); ADR-0132 (lời khai «khách trả cho đại lý» chờ Kế toán); ADR-0272 Đ2 (tiền bên đặt đang cầm không mở vé); ADR-0182 (Công nợ đại lý).
- **Kernel 18:** dòng tiền và dòng dấu vết; tờ khai không đổi.
- **Xây trên lỗ đang hở:** không.

## Bối cảnh
ADR-0274 (chạy thật cùng bản 3.107, 17/12) hiểu câu chốt «Tôi thu tiền mặt» của chủ là nhân viên lập đơn thu tiền thay công ty. Chủ bấm thử trên bản chạy thật: đơn 1.050.000 đ, giá đại lý 997.500 đ, gõ 500.000 đ. Phiếu công nợ với Tour Đảo ghi «Đã thu 500.000 đ», mã QR chỉ còn 497.500 đ, và trang đơn ghi người lập «còn 500.000 đ chưa nộp về công ty». Chủ nói rõ ý đúng: khách trả trước là trả cho đối tác của đơn, kể cả khi công ty lập đơn giùm; công ty không thu khoản đó.

## Quyết định
1. **Đ1 — Người giữ tiền là bên đặt của đơn.** Khi người lập HIỆN không giữ quyền Đối tác và đơn có bên đặt được hưởng (theo bản chụp của chính lô xác nhận), khoản thu sinh từ số «Khách thanh toán trước» ghi: tiền mặt, **người thu là bên đặt** (vai `BOOKER`), người ghi là người lập, dù ai bấm xác nhận. Đây đúng là khoản «khách trả cho đại lý» mà nhân viên vẫn ghi được ở «Nhập khoản thu» (ADR-0132), nên đi trọn luật sẵn có của loại khoản đó, không viết luật tiền mới:
   - không sinh dòng giữ hộ nào trên nhân viên; khoản mang dấu chờ Kế toán bấm «Bên kia đã nhận»;
   - «Công nợ còn lại» của đối tác với công ty và mã QR của phiếu **không giảm** vì khoản này (ADR-0182: chỉ tính tiền công ty đã nhận);
   - phía khách vẫn thấy đã trả số đó, «Còn lại» của đơn giảm tương ứng;
   - vé chưa mở nhờ khoản này; mở khi đối tác đã nộp về công ty đủ phần mình nợ (ADR-0272 Đ2).
   Trường hợp người lập chính là bên đặt của đơn (cùng một hồ sơ): không phải lời khai về người khác, nên sinh ngay dòng giữ hộ trên hồ sơ đó với tư cách bên đặt; công nợ cũng không giảm.
   Đơn không có bên đặt được hưởng (không thể có qua route từ ADR-0250, chỉ còn ở dữ liệu cũ): giữ cách ghi của ADR-0274 (người lập thu).

## Đối chiếu
- **Oracle 1 / Hiến chương 5.4 (một sự thật, mỗi số tiền một hàm):** cùng một việc ngoài đời («khách đưa tiền cho đối tác») trước đây có hai cách ghi tuỳ gõ ở đâu; nay ô ở màn Tạo đơn và lựa chọn «khách trả cho đại lý» ở «Nhập khoản thu» cho ra cùng một loại khoản, đọc bởi cùng các hàm công nợ, vé.
- **Oracle 2, 3 / Hiến chương 1.2, 5.1:** vẫn một lệnh, một lô với câu xác nhận; lời khai của người không cầm tiền phải chờ Kế toán xác nhận, không dựa vào lòng tin.
- **MWG T1, đúng quy mô:** không thêm bảng, cột, công tắc, ô quyền; chỉ đổi người thu của khoản. Lỗi thật nó chặn: công ty tưởng đã thu tiền mà thực ra tiền ở tay đối tác, đối tác được trừ nợ sai, nhân viên bị ghi nợ tiền mình không cầm.

## Phương án bị bác
- **Ghi như khoản khai của tài khoản Đối tác (mang dấu «Khách đặt cọc trước», coi như đối tác tự khai):** sinh ngay dòng giữ hộ trên đối tác theo lời của nhân viên, bỏ qua bước Kế toán xác nhận mà ADR-0132 đòi với lời khai về người khác; khoản còn hiện tên «Khách đặt cọc cho đối tác» dù đối tác không khai.
- **Giữ ADR-0274, chỉ sửa phiếu công nợ cho không trừ:** sổ vẫn ghi nhân viên giữ tiền mình không cầm; hai nơi đọc cùng một khoản ra hai nghĩa.

## Hệ quả
- Bài kiểm ghim chỗ ADR-0274 gặp ADR-0272 đổi chiều: khoản mang vai bên đặt, vé khoá tới khi đối tác nộp.
- **Đổi hành vi hẹp của ADR-0274 đi tiếp:** tài khoản đã thôi quyền Đối tác mà còn nháp có số khai — khi xác nhận nay ghi bên đặt của đơn giữ tiền (trước là người lập giữ). Hai bài kiểm b3, b5 của `dat-coc-route.test.ts` sửa theo; b5 tách thêm ca «Đã giao chờ Kế toán».
- Câu gợi ý dưới ô, giải nghĩa trong bảng từ, một câu của hướng dẫn Bán hàng đổi theo; tên ô giữ «Khách thanh toán trước».
- Khoản đã ghi theo ADR-0274 trên bản chạy thật (ít nhất khoản 500.000 đ của đơn thử TD-20261217-0003) không tự đổi: chủ hoặc Kế toán bấm «Huỷ khoản thu» rồi ghi lại nếu cần.
- Bất biến `R-BIL-DC2` không đổi (bằng chứng vẫn là dòng nhật ký «Khách thanh toán trước …»).

## Cần chủ quyết
1. **Vé và bước Kế toán.** Theo luật sẵn có, khoản này chờ Kế toán bấm «Bên kia đã nhận»; khi còn chờ thì chưa bấm được «Xác nhận khách đã trả đủ» (máy chủ trả câu «Còn khoản khách trả cho … đang chờ Kế toán xác nhận»), và vé của đơn chỉ mở khi đối tác nộp tiền về công ty (hoặc dùng «Duyệt trả sau»). Tức là mỗi đơn có số «Khách thanh toán trước» thêm một lần bấm của Kế toán. Người soạn khuyến nghị giữ đúng như vậy; muốn khoản này không cần Kế toán xác nhận thì là một quyết định nới ADR-0132, cần ADR riêng.
2. **Hai ca sổ vàng `SV-DC-01`, `SV-DC-03`** (Đối tác khai cọc mà không phải bên đặt được hưởng, tự xác nhận): đường gốc đã bị ADR-0185 chặn, đường dựng thay thế (thôi quyền Đối tác rồi tự xác nhận) nay đi nhánh văn phòng nên không còn ra đáp án cũ. Bài kiểm khẳng định hành vi mới rồi dừng, tệp sổ vàng không sửa. Khuyến nghị: bỏ hai ca này ở lần sửa sổ vàng kế tiếp.

## Điều chưa chắc
- Đơn khách lẻ do văn phòng lập (khách của đơn chính là bên đặt): số gõ vào ô được ghi là tiền chính khách đó đang giữ, công ty chưa nhận gì, nên «Công nợ còn lại» vẫn đủ. Đúng chữ lời chủ («không phải trả cho công ty»), nhưng với khách lẻ ô này gần như không có nghĩa; chưa có ca thật để xét riêng.
- Đơn Trả sau do văn phòng lập cho đối tác: ô vẫn hiện, khoản sinh ra theo Đ1. Chưa có ca thật.
