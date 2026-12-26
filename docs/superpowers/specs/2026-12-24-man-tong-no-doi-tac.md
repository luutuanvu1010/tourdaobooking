# Màn tổng số mỗi đối tác đang nợ Tour Đảo (phần 1 của việc tách hai luồng tiền)

- **Ngày:** 2026-12-24. **Trạng thái:** đặc tả ngắn, bản 2, **chủ đã duyệt 24/12/2026**: chủ dự án bấm nút trả lời «Duyệt đặc tả» cho câu «Đặc tả phần 1 bản 2: bạn duyệt theo khuyến nghị ở ba câu hỏi, hay cần sửa?» (lựa chọn kia là «Sửa đặc tả»). Người chép hiểu là: câu 1 chọn **a** (khách lẻ tách riêng); câu 2 chọn các tên ở cột khuyến nghị (thẻ mới «Đối tác nợ», thẻ hôm nay «Tiền đang giữ», chiều ngược «Tour Đảo cần trả lại đối tác», hai câu dẫn và bốn tên ô tổng như mục 2); câu 3 chọn **a** (Quản trị chưa xem). Chủ nói khác thì sửa dòng này. AI soạn, không tự duyệt. Chưa có dòng mã nào. Kế hoạch thi công: `docs/superpowers/plans/2026-12-24-man-tong-no-doi-tac-ke-hoach.md`.
- **Nguồn:** bản nghiên cứu `docs/superpowers/specs/2026-12-24-nghien-cuu-tach-hai-luong-thanh-toan.md` (mục 3 điều bất tiện số 5; mục 9 phần 1); chủ dự án chọn «Theo khuyến nghị» ngày 24/12/2026.
- **Thẩm định (24/12, theo yêu cầu của chủ):** một phiên phụ đóng vai kiến trúc sư hệ thống bán hàng kiêm chuyên gia trải nghiệm người dùng, chỉ đọc, kết luận về bản 1: **«nên duyệt có điều kiện»**, năm điều kiện (một chặn, bốn cao). Bản 2 này sửa theo cả năm; mục 9 ghi từng điều. Ý kiến thẩm định không thay lời duyệt của chủ.
- **Mã được đọc:** bản chính `9418fd4d`. Chưa nhìn màn chạy thật.

## 1. Việc gì, cho ai, vì sao

Hôm nay Kế toán không có nơi nào xem một đối tác đang nợ Tour Đảo tổng cộng bao nhiêu. Màn Sổ công nợ ghi «đang giữ» theo tiền khách đã trả, và không hiện đối tác chưa có dòng sổ nào. Việc này thêm vào màn Sổ công nợ **một thẻ riêng**, cạnh nội dung hôm nay: mỗi đối tác một hàng, số lấy đúng từ Phiếu công nợ của từng đơn. Chỉ thêm hiển thị; không đổi luật tiền nào, không ghi thêm gì vào sổ.

Theo hướng chủ đã chọn (ghi nợ khi chốt), sổ không lúc nào ghi đối tác đang nợ, nên thẻ này sẽ là nơi Kế toán theo dõi nợ của đối tác hằng ngày.

## 2. Màn trông thế nào

- Màn Sổ công nợ có **hai thẻ**. Thẻ hôm nay giữ nguyên mọi thứ và vẫn mở trước. Thẻ mới đứng cạnh.
- Mỗi thẻ có một câu dẫn nói số lấy từ đâu. Thẻ mới: «Theo Phiếu công nợ: đối tác còn phải trả Tour Đảo.» Thẻ hôm nay: «Theo sổ: ai đang cầm tiền của Công ty.» Ô tổng của hai thẻ không bao giờ nằm chung một dải.
- Thẻ mới, từ trên xuống: ô tổng; ô tìm theo tên; nút lọc; danh sách đối tác; bấm một đối tác thì thấy từng đơn.
- **Ô tổng tách bốn số:** «Quá hạn» (số duy nhất được nhấn mạnh), «Trả sau trong hạn», «Thanh toán ngay chưa trả», và riêng một ô «Tour Đảo cần trả lại đối tác».
- **Nút lọc:** Tất cả, Quá hạn, Trả sau, Thanh toán ngay, Cần trả lại, Có khoản chờ.
- **Thứ tự mặc định:** đối tác có đơn quá hạn đứng trước; rồi tới ngày đi gần nhất; rồi tới số nợ lớn.
- **Mỗi đơn** hiện: mã đơn, ngày đi, ba số của Phiếu (Tổng công nợ, Đã thu, Công nợ còn lại), hạn trả nếu là đơn trả sau, và nút «Mở Phiếu». Trên điện thoại mỗi đơn là một thẻ con, «Công nợ còn lại» là số chính.
- **Khoản đối tác đã bấm «Đã chuyển tiền» mà Kế toán chưa xác nhận** được ghi ngay trên hàng và trên đơn: «trong đó … ₫ chờ Kế toán xác nhận», để không ai gọi đòi người đã chuyển.
- Thẻ mới tải riêng. Thẻ mới lỗi thì thẻ hôm nay vẫn dùng được, và ngược lại.

## 3. Xong khi (ví dụ nhìn thấy được)

- **Ví dụ 1, cộng theo đối tác.** Đối tác A có hai đơn đã xác nhận. Đơn 1 (thanh toán ngay): phải trả 997.500 ₫, chưa trả gì. Đơn 2 (trả sau, còn trong hạn): phải trả 950.000 ₫ (giá đại lý 900.000 ₫ + phí đưa đón 50.000 ₫), đã chuyển 500.000 ₫ và Kế toán đã xác nhận. Hàng của A: «2 đơn · 1.447.500 ₫ · trong đó trả sau 450.000 ₫». Bấm vào thấy:

  | Đơn | Tổng công nợ | Đã thu | Công nợ còn lại |
  |---|---|---|---|
  | Đơn 1 | 997.500 ₫ | 0 ₫ | 997.500 ₫ |
  | Đơn 2 | 950.000 ₫ | 500.000 ₫ | 450.000 ₫ |

- **Ví dụ 2, đơn chưa có dòng sổ.** Đơn 1 vừa được xác nhận, chưa ai trả gì. Thẻ hôm nay không có A; thẻ mới có A với 997.500 ₫.
- **Ví dụ 3, hai thẻ ngược chiều.** Đối tác B có một đơn phải trả 950.000 ₫ (trong đó 50.000 ₫ phí đưa đón); hướng dẫn viên đã thu của khách 1.000.000 ₫. Thẻ mới ghi B «Tour Đảo cần trả lại đối tác 50.000 ₫». Thẻ hôm nay vẫn ghi B «Đang giữ 50.000 ₫» như trước. Hai số trái chiều nhau nhưng nằm ở hai thẻ, mỗi thẻ có câu dẫn riêng.
- **Ví dụ 4, không tự trừ giữa các đơn.** B còn một đơn khác đang nợ 300.000 ₫. Hàng của B ghi cả hai: «Đối tác nợ Tour Đảo 300.000 ₫ · Tour Đảo cần trả lại đối tác 50.000 ₫».
- **Ví dụ 5, ô tổng.** Với A và B ở trên: «Quá hạn 0 ₫», «Trả sau trong hạn 450.000 ₫», «Thanh toán ngay chưa trả 1.297.500 ₫» (997.500 + 300.000, coi đơn 300.000 của B là thanh toán ngay), «Tour Đảo cần trả lại đối tác 50.000 ₫».
- **Ví dụ 6, khoản chờ.** A bấm «Đã chuyển tiền» 997.500 ₫ cho đơn 1, Kế toán chưa xác nhận. Đơn 1 vẫn ghi còn 997.500 ₫, kèm «trong đó 997.500 ₫ chờ Kế toán xác nhận». Lọc «Có khoản chờ» ra A.
- **Ví dụ 7, thứ tự.** X có đơn trả sau quá hạn 300.000 ₫; Y có đơn thanh toán ngay 997.500 ₫ đi ngày mai; Z có đơn trả sau trong hạn 5.000.000 ₫ đi tuần sau. Thứ tự: X, Y, Z.
- **Ví dụ 8, khớp các nơi khác.** Số của một đơn ở thẻ mới bằng số trên Phiếu công nợ và ở cột «Còn thu» của danh sách Đơn hàng. Với đối tác trả sau, dòng «trong đó trả sau» bằng số «Đang nợ» của đối tác đó ở màn Hạn mức trả sau.
- **Đơn nào được tính:** đơn đã xác nhận, chưa huỷ, chưa «Hoàn thành», có Phiếu công nợ và Công nợ còn lại khác 0. Đơn đã qua bước «Đối tác đã trả đủ» mà còn số khác 0 vẫn tính. Đơn trong Thùng rác vẫn tính, hiện chữ «Đơn đã xoá» thay mã đơn. Đơn không có Phiếu thì không hiện. Đơn thiếu mức hoa hồng hiện kèm ghi chú «chưa có mức hoa hồng, tính theo giá bán lẻ». Đơn do người của một tổ chức đối tác lập được gom về tổ chức đứng tên đơn.
- **Trạng thái:** không ai nợ thì ghi «Không đối tác nào đang nợ Tour Đảo.»; lỗi tải có nút thử lại của riêng thẻ; hơn 50 đối tác thì có «Xem thêm».
- **Điện thoại (khổ 390):** không cuộn ngang, không cắt số, tên dài tự xuống dòng.
- **Tốc độ:** với 500 đơn được tính, thẻ hiện xong trong 2 giây ở bài đo trên máy phát triển. (Con số do người soạn đề nghị; chủ hoặc người thi công sửa được trước khi làm.)
- **Quyền:** ai đang mở được màn Sổ công nợ (Kế toán, Quản trị hệ thống) thì thấy thẻ mới. Bán hàng, Quản trị, Đối tác và tài khoản vừa là nhân viên vừa giữ quyền Đối tác bị từ chối ở máy chủ.
- **Không đổi:** mọi số của thẻ hôm nay giữ nguyên từng đồng.

## 4. Không làm lần này

- Không đổi cách ghi sổ, cửa mở vé, hạn mức trả sau, bước chốt (các phần sau của lộ trình).
- Không làm màn để đối tác tự xem tổng nợ của mình (đề nghị làm ngay sau, thành phần 1b, có đặc tả riêng vì chạm quyền).
- Không làm nút trả lại phần Tour Đảo nợ đối tác; không bù giữa các đơn.
- Không sửa bảng khoá sổ tháng. Không làm chép lời nhắc hay xuất danh sách.
- Không đặt luật «quá hạn» cho đơn thanh toán ngay; loại đơn này chỉ xếp theo ngày đi.

## 5. Loại việc

- [ ] Việc nhỏ.
- [x] Việc lớn (hiển thị tiền) ⇒ thi công xong phải có người kiểm độc lập, chỉ đọc, và người đánh giá giao diện ở khổ 390 và 1280.
- Cần ADR không: không. Đây là thêm một chỗ đọc hàm «Công nợ đại lý» sẵn có; gỡ đi là về như cũ; không đổi ô quyền nào.

## 6. Câu hỏi cho chủ

1. **Đơn của «Khách lẻ» (người mua trực tiếp) xử lý thế nào?**
   - a (khuyến nghị, theo thẩm định; khác bản 1): tách riêng. Khách lẻ nằm sau một nút lọc «Khách lẻ» có số đếm và tổng riêng, không cộng vào các ô tổng của đối tác. Lý do: ô tổng phải đúng tên của nó; khách lẻ nhiều sẽ lấn danh sách đối tác thật; mức của cấp gán cho «Khách lẻ» còn chưa rõ.
   - b: gộp chung với đối tác, có nhãn «Khách lẻ».
2. **Chữ trên màn** (các tên dưới đây chưa có dòng riêng trong bảng tên, cần bạn chọn):
   - Tên thẻ mới: «Đối tác nợ» (khuyến nghị) / «Phải thu đối tác» / «Công nợ đối tác».
   - Tên thẻ hôm nay: «Tiền đang giữ» (khuyến nghị) / «Theo sổ».
   - Tên chiều ngược, dùng chung cho thẻ mới, trang đơn và Phiếu: «Tour Đảo cần trả lại đối tác» (khuyến nghị; đang dùng ở trang đơn và trong quyết định 0280) / «Tour Đảo nợ đại lý» (Phiếu đang ghi).
   - Hai câu dẫn và bốn tên ô tổng như mục 2.
3. **Quản trị (không phải Quản trị hệ thống) có được xem thẻ này không?**
   - a (khuyến nghị): không ở phần 1, để bản này không đổi người xem.
   - b: có. Điều bạn nên biết: Quản trị hôm nay đã mở được từng Phiếu và đã thấy «Đang nợ» của đối tác trả sau ở màn Hạn mức trả sau; thẻ mới không lộ số nào họ chưa xem được, chỉ cộng lại. Nếu cho xem, nên đặt một bản của thẻ ở màn Hạn mức trả sau để dùng đúng ô quyền đang có.

## 7. Điều AI tự quyết (chủ bác được)

- Thẻ hôm nay vẫn mở trước; thẻ mới đứng cạnh. Khi làm xong các phần sau của lộ trình sẽ xét đổi thẻ mở trước.
- Tổng của một đối tác là tổng các đơn đang nợ; đơn mà Tour Đảo cần trả lại đứng riêng, không trừ vào nợ của đơn khác (đúng cách màn Hạn mức trả sau đang cộng).
- Mỗi đơn hiện đúng ba số của Phiếu công nợ; không thêm cách tính nào. Số tính ở máy chủ; trình duyệt chỉ vẽ.
- Đơn trong Thùng rác vẫn tính, theo luật đang áp cho nợ trả sau.
- Đơn đã «Hoàn thành» không tính; phần Tour Đảo còn nợ lại ở đơn đó vẫn xem được ở thẻ hôm nay.
- Chữ «nợ» giữ cho Kế toán (đã dùng ở cột «Còn thu» và trang đơn); đơn chưa tới hạn chỉ ghi hạn trả, không gắn dấu đỏ.
- Kèm một mục mới trong bài Hướng dẫn của Kế toán về hai thẻ này.

## 8. Đối chiếu

- **Theo Oracle và MWG:** một sự thật, màn hình chỉ là cửa nhìn. Thẻ mới đọc đúng hàm «Công nợ đại lý» mà Phiếu công nợ, cột «Còn thu», bước chốt và cửa mở vé đang đọc; không sinh con số thứ hai. Hai cửa nhìn khác nguồn mang hai tên và hai chỗ đứng riêng. Quyền do máy chủ quyết, không thêm ô.
- **Kernel 18:** chạm dòng 13 (hình chiếu tiền) và 15 (báo cáo); tờ khai không phải sửa.
- **Chọn:** thêm một chỗ nhìn, chưa đổi luật. Lỗi thật nó chặn: Kế toán không biết tổng một đối tác đang nợ, không thấy đối tác chưa có dòng sổ, và có thể gọi đòi người đã chuyển tiền. Chỗ chưa gọn: màn có hai thẻ nói về tiền của cùng một đối tác theo hai nguồn cho tới khi làm xong phần 3 và 4.

## 9. Thẩm định bản 1 và cách bản 2 đáp

| Điều kiện của thẩm định | Bản 2 |
|---|---|
| Chặn: hai nhóm số có thể ghi ngược chiều cho cùng đối tác trên cùng màn | Thẻ riêng, câu dẫn riêng, ô tổng không chung dải; ví dụ 3 |
| Cao: hàng không cho biết đối tác đã chuyển tiền, đang chờ | Dòng «trong đó … chờ Kế toán xác nhận», nút lọc; ví dụ 6 |
| Cao: thiếu sắp xếp, lọc, tìm, trạng thái | Mục 2 và mục 3 (ví dụ 7, trạng thái) |
| Cao: tải chung thì thẻ hỏng kéo cả màn hỏng; phạm vi lớn dần | Tải riêng; ngưỡng 500 đơn, 2 giây; đơn «Hoàn thành» không tính |
| Cao: một ô tổng gộp ba loại nợ | Bốn ô tổng; ví dụ 5 |
| Vừa: phạm vi còn hở (Thùng rác, không có Phiếu, thiếu mức, thành viên tổ chức, tài khoản lai) | Gạch «Đơn nào được tính» và «Quyền» ở mục 3 |
| Vừa: hai số «nợ» ở hai màn với đối tác trả sau | Dòng «trong đó trả sau»; ví dụ 8 |
| Vừa: tên chưa có trong bảng tên; hai tên cho chiều ngược | Câu hỏi 2. Bản 1 viết sai rằng các tên «đã có trong bảng tên»: người soạn đã tra lại, cả năm tên không có dòng riêng |
| Vừa: khổ 390 | Thẻ con cho từng đơn; gạch «Điện thoại» |
| Thấp: mở Phiếu thẳng; bài Hướng dẫn Kế toán | Nút «Mở Phiếu»; mục 7 |

Người soạn đã tự mở mã kiểm ba điểm của bản thẩm định trước khi sửa: Phiếu ghi «Tour Đảo nợ đại lý» ở `web/order.ts:1538`; năm tên không có dòng riêng trong `src/shared/bang-tham-chieu*.ts`; lỗi ở lần tải chính thay cả danh sách (`web/so-cong-no.ts:296-305`). Các điểm còn lại lấy theo bản thẩm định, chưa mở lại. **Bản 2 chưa được thẩm định lại.**

## 10. Cho phiên thi công

- Phiên đám mây không đưa được mã ra khỏi máy phiên; **thi công phải làm ở phiên trên máy của chủ**, trong bản làm việc riêng.
- Nguồn số: `congNoNhieuDon` (`src/modules/billing/cong-no-dai-ly.ts`), lấy `phieu.tong`, `phieu.daThu`, `phieu.conLai`; đơn không phải đơn đại lý trả `phieu: null`. Hàm đang đọc khoản khai trong vòng lặp từng đơn (`:75`): phải đo với 500 đơn trước khi nhận. Khoản chờ: `tranNop` (`src/shared/cong-no-dai-ly.ts:45`) và dữ liệu của khối khoản nộp chờ. Hạn trả và trạng thái quá hạn: như `noCacBenDat` (`src/modules/billing/tra-sau.ts:47-65`).
- Danh sách đơn cần tính đọc bảng của `orders` qua view công bố, không đọc thẳng.
- Màn: `web/so-cong-no.ts` (`:83-110` khuôn khối tải riêng và chặn tài khoản giữ quyền Đối tác; `:112-128` ô tổng, nút lọc; `:169-191` tìm, xếp, «Xem thêm»; `:244-253` trang con ở khổ hẹp); `public/so-cong-no.html`; chữ ở `src/shared/so-cong-no-hien-thi.ts`. Khuôn thẻ phụ có sẵn ở `web/hoa-hong.ts`. Khuôn bảng và thẻ theo khổ: `web/han-muc-tra-sau.ts:57-89`. Mở Phiếu thẳng: `web/order.ts:152-158`.
- Route mới cho thẻ, cổng `office`, hỏi `can(staff, "ledger.view")` như `GET /api/ledger`; kiểu trả về ở `src/shared/contracts.ts`.
- Tên mới chủ chọn phải vào `src/shared/bang-tham-chieu*.ts` trong cùng lần lưu; nếu chủ chọn một tên cho chiều ngược thì sửa Phiếu (`web/order.ts:1538`) cho khớp.
- Bài kiểm viết đỏ trước: tám ví dụ và các gạch ở mục 3; ca không đổi số của thẻ hôm nay; ca quyền. Chạy bài «số lạ thương mại», kịch bản Chrome của màn Sổ công nợ, và máy đo giao diện ở khổ 390 và 1280.
- Điều chưa kiểm khi soạn: số đơn đang mở trên bản chạy thật; đơn «Khách lẻ» trên dữ liệu thật có đủ bản chụp mức để có Phiếu hay không.

## 11. Ghi chú sau lượt kiểm kế hoạch (24/12/2026; người soạn ghi thêm sau khi chủ duyệt, không đổi ba lựa chọn của chủ)

- **Ví dụ 3** (hai thẻ ngược chiều) chỉ đúng ở quãng trước bước «Đối tác đã trả đủ». Qua bước đó sổ ghi cùng chiều với thẻ mới. Người kiểm độc lập đã chạy thử bằng hàm thật.
- **Ví dụ 8:** số «trong đó trả sau» bằng số «Đang nợ» ở màn Hạn mức trả sau khi đối tác không có đơn đã «Hoàn thành» còn nợ; màn Hạn mức trả sau tính cả đơn đó, thẻ mới thì không (mục 3, gạch «Đơn nào được tính»).
- **Đơn trong Thùng rác:** mục 3 viết «hiện chữ «Đơn đã xoá» thay mã đơn». Quyết định 0165 và 0238 đã định cho nhân viên nội bộ thấy «<mã> · Đơn đã xoá» ở sổ công nợ. Quyết định đã duyệt thắng đặc tả (CLAUDE.md §2), nên thẻ của Kế toán hiện mã kèm chữ «Đơn đã xoá», và dòng đó không có nút «Mở Phiếu» (Phiếu của đơn đã xoá không mở được).
- Chi tiết cho người thi công: mục «Sửa sau lượt kiểm kế hoạch» của kế hoạch.

## 12. Sửa đổi 25/12/2026: đơn trong Thùng rác KHÔNG tính

- Lời chủ 25/12/2026 (phiên trên máy của chủ, nguyên văn): «tôi đã quyết «Không tính» đơn trong Thùng rác (25/12, ở phiên thi công thẻ «Đối tác nợ»). Thẻ và mục của đối tác (phần 1b) đều không tính đơn đã xoá; không thêm ngoại lệ vào bài canh Thùng rác. Hai nhánh tham khảo claude/doi-tac-no và claude/doi-tac-xem-tong còn tính, đừng theo chúng ở điểm này.»
- Thay các câu «Đơn trong Thùng rác vẫn tính» ở mục 3 và các gạch liên quan (kể cả gạch «Đơn trong Thùng rác» ở mục 11). Thẻ không cộng, không hiện dòng nào cho đơn đã xoá; khôi phục đơn thì đơn trở lại thẻ.

## 13. Sửa đổi 26/12/2026: đơn đã «Hoàn thành» còn nợ thì được tính

- Lời chủ 26/12/2026: được hỏi «Bạn đồng ý tính cả đơn «Hoàn thành» còn nợ vào mục của đối tác và thẻ «Đối tác nợ» của Kế toán chứ?», chủ trả lời «đồng ý» (phiên điều phối trên máy của chủ).
- Thay chữ «chưa «Hoàn thành»» ở mục 3, gạch «Đơn nào được tính»: đơn đã «Hoàn thành» mà Công nợ còn lại vẫn dương thì được tính, cả Thanh toán ngay lẫn Trả sau, đơn cách cũ lẫn đơn theo cách ghi sổ mới. Đơn «Hoàn thành» đã hết nợ không hiện. Đơn «Hoàn thành» mà Tour Đảo cần trả lại đối tác: chủ chưa được hỏi, giữ như trước (không tính). Đơn đã huỷ, trong Thùng rác, đã xoá hẳn vẫn không tính.
