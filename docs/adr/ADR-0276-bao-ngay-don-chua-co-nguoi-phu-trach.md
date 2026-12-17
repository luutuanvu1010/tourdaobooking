# ADR-0276 — Đơn đã xác nhận mà chưa có người phụ trách: báo ngay cho nhóm nhận phụ trách và vào thẻ Trang chủ ngay

- **Trạng thái:** **proposed** 2026-12-18 — chờ chủ dự án duyệt. Chưa thi công. Đã qua một vòng kiểm độc lập chỉ đọc (18/12): tám dữ kiện ở phần Bối cảnh đúng với mã; ba chỗ chưa rõ đã sửa ngay trong bản này (điều kiện lời mời của Đ1, dữ kiện «người được mời không còn hợp lệ», chữ của tin).
- **Loại:** hiển thị và người nhận tin. Không migration, không đổi bảng quyền, không chạm tiền, không thêm công tắc. Có người kiểm độc lập sau thi công vì đổi «ai thấy tin gì». **Cửa:** hai chiều — gỡ mã là về đúng hành vi của ADR-0142 và ADR-0045.
- **Nguồn:** đặc tả ngắn `docs/superpowers/specs/2026-12-18-bao-don-chua-co-nguoi-phu-trach.md` (lời chủ 18/12 chép nguyên văn ở đó). Khi hai văn bản lệch nhau, ADR này thắng.
- **Sửa:**
  - **ADR-0142 Đ6**, điều kiện thứ sáu («đã qua 15 phút giờ hành chính»): chỉ còn áp cho đơn có lời mời còn trong thời gian ưu tiên.
  - **ADR-0142 Đ7**, dòng «đơn vào Chờ Bán hàng nhận → Bảng tin, không báo đẩy»: thêm một tin trong hộp thông báo, có báo đẩy lúc xác nhận, theo Đ1 dưới đây.
  - **ADR-0045**: với người thuộc nhóm nhận phụ trách, dòng xác nhận của đơn đang Chờ Bán hàng nhận đọc thành tin «Chờ Bán hàng nhận» thay cho tin «chưa có Hướng dẫn viên».
- **Giữ:** mọi phần còn lại của ADR-0142 (ô riêng, lời mời, 15 phút ưu tiên, ai nhận được, ai thấy thẻ); ADR-0136 (xác nhận là bước kiểm vé; nhánh A, nhánh B của Gửi đơn); ADR-0153 (giữ vé ngay sau xác nhận); ADR-0272 Đ2, ADR-0273 (cửa tiền nằm ở mở vé và «Duyệt trả sau»); ADR-0034 đ4 (ngăn «Của tôi»); ADR-0062 Đ3 (mỗi người tối đa một tin cho một việc); ADR-0131 đ3 (tên người làm); ADR-0036 (báo đẩy chỉ tới máy người dùng tự bật).
- **Kernel 18:** dòng 16 (Thông báo) và dòng 9 (Luồng, giữ, duyệt). Tờ khai không đổi.
- **Xây trên lỗ đang hở:** không. `docs/quyen-hoan.json` (18/12) không có mục nào ở vùng thông báo hay ô người phụ trách.

## Bối cảnh

Chủ dự án 18/12 nêu: đơn do đối tác phải thanh toán ngay tự lập đang tự xác nhận, «không ai biết đơn đó tồn tại để còn hỗ trợ, thu tiền», và yêu cầu một chốt mặc định báo cho Bán hàng, Quản lý bán hàng, Quản trị.

Đối chiếu mã và bản chạy thật (18/12, chỉ đọc) cho thấy chốt này đã có khung từ ADR-0142 nhưng yếu ở ba chỗ:

1. Nhóm Bán hàng có nhận tin ở ngăn «Của tôi», nhưng câu là «Có đơn mới TD-…, chưa có Hướng dẫn viên» (luật ADR-0045, viết trước khi có ô Bán hàng). Câu không nói đơn cần một Bán hàng nhận lo.
2. Thẻ Trang chủ «Đơn chưa có người phụ trách» chỉ nhận đơn sau 15 phút giờ hành chính (07:00–17:00), kể cả khi không mời ai. Ba đơn đối tác gửi 18:41–18:50 ngày 17/12 tới 06:11 ngày 18/12 vẫn chưa vào thẻ.
3. Sự kiện «Chờ Bán hàng nhận» chỉ là tin nổi trên Bảng tin: không lưu, không báo đẩy.

Năm đơn thử trên bản chạy thật đều chưa có người phụ trách và không có lời mời nào.

## Đối chiếu

- **Oracle:** đơn đặt xong không bị chặn ghi nhận; việc cần người xử lý đi thành danh sách việc và thông báo tới đúng vai, còn việc giao hàng bị «giữ» bằng một cửa có lý do. Ở đây cửa giữ về tiền đã có (chưa đủ tiền hoặc chưa duyệt trả sau thì không mở vé); cái thiếu là danh sách việc và tin tới đúng vai.
- **MWG:** mỗi đơn có một người chịu trách nhiệm, thấy ngay việc của mình; không thêm tầng duyệt làm chậm kênh đối tác tự phục vụ khi rủi ro đã có cửa khác chặn.
- **Hiến chương:** 5.10 (thông báo được phép thất lạc, không bao giờ là nguồn sự thật) nên chốt thật phải là thẻ theo trạng thái, tin chỉ là lời gọi; 5.8 (bước của luồng gắn với vai trên đối tượng) nên người nhận là đúng nhóm giữ ô nhận phụ trách; 5.27 (mỗi tên một nghĩa) nên câu tin dùng lại đúng chữ «Chờ Bán hàng nhận» đang có trên trang đơn và tin nổi.
- **Chọn:** giữ đơn tự xác nhận; làm cho tin đúng việc, đúng người và thẻ hiện ngay. Không chặn xác nhận. Hợp quy mô khoảng 30 nhân viên: không thêm bảng, không thêm thủ tục.

## Quyết định

1. **Đ1 — Tin «Chờ Bán hàng nhận» trong hộp thông báo.**
   - **Khi nào:** đơn đã xác nhận, chưa huỷ, lúc đọc chưa có người phụ trách ở ô Bán hàng và không có lời mời còn trong thời gian ưu tiên. Đây là cùng một điều kiện với thẻ ở Đ2. Có người nhận phụ trách, đơn huỷ, hoặc đang trong thời gian ưu tiên của người được mời thì dòng xác nhận đọc như hôm nay.
   - **Ai nhận:** tài khoản giữ ô nhận phụ trách (`dispatch.sales.claim`: Bán hàng, Quản trị, Quản trị hệ thống; Quản lý bán hàng nhận vì luôn kèm quyền Bán hàng), không giữ quyền Đối tác, trừ người vừa làm. Kế toán, tài khoản chỉ có quyền Hướng dẫn viên, Đối tác: như hôm nay.
   - **Ở đâu:** ngăn «Của tôi» của hộp thông báo (có số đỏ), mở thẳng trang đơn.
   - **Báo đẩy:** có, lúc đơn được xác nhận mà không ai đang được ưu tiên (đơn không mời ai), theo luật chung của tin «Của tôi». Lúc hết ưu tiên hoặc người được mời từ chối thì không có cú báo đẩy mới: hộp thông báo tự hiện tin ở lần đọc kế tiếp, thẻ ở Đ2 giữ đơn.
   - **Câu:** «Đơn <mã đơn> đang Chờ Bán hàng nhận» — đúng câu của tin nổi hôm nay. Không tên người làm cho bất kỳ ai, không số tiền, không tên khách.
   - **Không trùng:** mỗi người, mỗi đơn một tin cho dòng xác nhận (ADR-0062 Đ3). Với nhóm trên, tin này thay tin «chưa có Hướng dẫn viên» chừng nào đơn còn Chờ Bán hàng nhận.
   - **Dữ kiện:** hộp thông báo chỉ xét hạn ưu tiên của lời mời (dữ kiện đã có sẵn). Trường hợp người được mời mất quyền sau khi lời mời đã mở thì chỉ thẻ ở Đ2 xét được ngay; hộp thông báo theo kịp khi hết hạn ưu tiên.
2. **Đ2 — Thẻ «Đơn chưa có người phụ trách» nhận đơn ngay khi không có ai đang được ưu tiên.**
   - Đơn có lời mời còn trong thời gian ưu tiên và người được mời còn hợp lệ: chưa vào thẻ, như hôm nay.
   - Mọi trường hợp còn lại (không mời ai, người được mời không còn hợp lệ, đã từ chối, đã hết ưu tiên): vào thẻ ngay lúc ghi nhận, mọi giờ trong ngày.
   - Năm điều kiện kia của ADR-0142 Đ6 và phần «ai thấy» giữ nguyên.

## Phương án bị bác

- **Chặn xác nhận cho tới khi văn phòng bấm** (đơn đối tác Thanh toán ngay luôn đi nhánh A): đơn gửi sau 17 giờ chờ tới sáng mới giữ vé; mọi đơn thêm một lần bấm; «Duyệt trả sau» phải chờ theo. Rủi ro tiền đã có cửa mở vé chặn. Để ngỏ cho chủ chọn ở đặc tả mục 5.
- **Câu «chưa có người phụ trách»:** chữ này đang dùng cho ô Hướng dẫn viên ở bộ lọc danh sách đơn và khối Hướng dẫn viên của trang đơn; thêm một nghĩa nữa là trái Hiến chương 5.27.
- **Thêm tin thứ hai bên cạnh tin «chưa có Hướng dẫn viên»:** hai tin cho một lần xác nhận, trái ADR-0062 Đ3.
- **Đưa chữ «chưa thanh toán» vào câu tin ngay lần này:** hộp thông báo phải đọc thêm dữ liệu tiền qua module khác; người nhận phụ trách mở đơn là thấy số còn lại. Để sau.
- **Bảng việc riêng cho «đơn mới của đối tác»:** thẻ Trang chủ đã là danh sách theo trạng thái; thêm bảng là thêm một nơi phải giữ cho khớp.

## Tiêu chí nghiệm thu

- Đối tác gửi đơn không cần kiểm vé, không mời ai, lúc 18:50 ⇒ Bán hàng, Quản lý bán hàng, Quản trị, Quản trị hệ thống thấy đúng một tin «Đơn <mã> đang Chờ Bán hàng nhận» ở «Của tôi», số đỏ tăng 1; Kế toán thấy tin xác nhận thường ở «Tất cả»; tài khoản chỉ Hướng dẫn viên thấy «chưa có Hướng dẫn viên»; Đối tác khác không thấy gì.
- Cùng đơn đó ⇒ `GET /api/orders/chua-co-ban-hang` trả đơn ngay sau khi gửi, không chờ 07:15 hôm sau.
- Một Bán hàng bấm «Nhận phụ trách» ⇒ đơn rời thẻ; ở tài khoản Bán hàng khác dòng xác nhận đọc lại như hôm nay («chưa có Hướng dẫn viên» nếu đơn chưa có Hướng dẫn viên, không thì tin xác nhận thường).
- Đơn có lời mời còn trong 15 phút ưu tiên ⇒ không vào thẻ, không có tin «Chờ Bán hàng nhận»; chỉ người được mời có tin lời mời. Hết ưu tiên hoặc người được mời từ chối ⇒ vào thẻ ngay và tin hiện ở lần đọc kế tiếp.
- Bài kiểm đỏ trước, xanh sau cho luật thuần của tin và của thẻ; một kịch bản e2e cho ca đầu.

## Hệ quả

- Sửa `src/shared/thong-bao.ts` (loại tin mới cho dòng xác nhận), `src/shared/ban-hang-phu-trach.ts` (`vaoTheCanhBao` nhận thêm dữ kiện lời mời), route thẻ ở `orders`, bảng chữ và biểu tượng tin ở `web/`. Cập nhật `docs/SYSTEM-DESIGN.md`, `docs/BANG-THAM-CHIEU.md` cùng lần lưu (bảng từ hôm nay chưa có mục «Chờ Bán hàng nhận» và tên thẻ «Đơn chưa có người phụ trách»).
- Báo đẩy vẫn chỉ tới máy người dùng tự bật thông báo; ADR này không đổi điều đó.
- **Nợ từ ngữ có sẵn, không sửa ở đây:** «chưa có người phụ trách» đang mang hai nghĩa trên màn hình (ô Bán hàng ở thẻ Trang chủ, ô Hướng dẫn viên ở bộ lọc danh sách đơn). Trình chủ chọn tên khi làm bảng từ.
- Chưa làm, ghi `docs/BACKLOG.md` khi chủ muốn: chữ «chưa thanh toán» trong tin, danh sách «đơn Thanh toán ngay chưa thu đủ», nhắc lại khi quá lâu chưa ai nhận.
