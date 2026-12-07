# ADR-0243 — Đối tác thấy hoa hồng trước khi gửi đơn; người quản lý của tổ chức thấy hoa hồng của đơn mình lập thay tổ chức

- **Trạng thái:** **accepted** 2026-12-08 — chủ dự án, nguyên văn: *«duyệt và thi công»* (gõ ở khung trò chuyện của phiên thi công lúc 04:47 ngày 8/12, trả lời lời trình «Văn bản quyết định 0243 vẫn đang chờ bạn duyệt»; lời trình có nêu rằng muốn chọn phương án khác cho Đ2 (d) thì trả lời «Duyệt, mở cả đơn thành viên lập»). Chủ không chọn phương án khác ⇒ Đ2 (d) áp đúng như văn bản: đơn do thành viên lập giữ như hôm nay. Lịch sử soạn: **proposed** 2026-12-07, AI soạn; đã qua một lượt soát dữ kiện độc lập, chỉ đọc (kết luận «đạt có điều kiện»; đã sửa đủ hai phát hiện mức Trung và một mức Thấp). Nguồn: lời chủ 7/12 (ý 5, nguyên văn): *«Cho hiện hoa hồng đại lý ở màn đặt đơn, trước khi đơn được khởi tạo thành công, đối với màn của đối tác nói chung.»* Bản thiết kế chủ đã duyệt 7/12 (*«1-a, 2-a, duyệt, lập kế hoạch đi»*): `docs/superpowers/specs/2026-12-07-mot-loai-khach-doi-tac-design.md`, lát D; ở câu 2 chủ chọn A (người quản lý của tổ chức thấy, thành viên không thấy). Kế hoạch: `docs/superpowers/plans/2026-12-07-mot-loai-khach-ban-1-tinh-thu-hoa-hong.md`.
- **Loại:** việc lớn (quyền: thêm người được thấy số tiền hoa hồng; tiền: chỉ hiển thị, không ghi). **Cửa:** hai chiều (không migration, không dữ liệu nào đổi).
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt:** 1. Trang ghép ngắn ở cuối tệp, phòng khi lượt duyệt này được trả lời gộp với một câu duyệt khác đang chờ.
- **Xây trên lỗ đang hở:** không (không migration, không chạm sổ).
- **Sửa ADR cũ:** ADR-0213 Đ5 và ADR-0077 điều 11, mỗi nơi đúng một vế (Đ4). **Giữ:** ADR-0077 câu C9 và ADR-0081 (đối tác chỉ thấy số tiền, không thấy tỷ lệ); ADR-0213 Đ2, Đ3, Đ8; ADR-0135; ADR-0182; ADR-0214 Đ2 (thân của Đối tác không mang phí).

## Bối cảnh (đọc mã ngày 7/12/2026)

- Tài khoản Đối tác hôm nay chỉ thấy hoa hồng SAU khi đơn đã lưu: khối «Hoa hồng của bạn» ở trang Chi tiết đơn (đơn nháp thì là bản dự kiến theo bảng mức hôm nay). Trên màn Tạo đơn, phần Tóm tắt chỉ có giá bán lẻ; phí đưa đón ghi «Tính khi lưu».
- Đơn lập thay một tổ chức (ADR-0213): người hưởng hoa hồng là tổ chức, khác hồ sơ của người lập. Luật «của mình» của phần hoa hồng (hàm `cheDoThuongMai`, `src/modules/orders/thuong-mai.ts`) vì thế trả 404 cho mọi tài khoản Đối tác, kể cả người quản lý. Công ty lữ hành đều thuộc diện này, nên nếu giữ nguyên thì ý 5 không tới được họ.
- ADR-0213 Đ5 kể người quản lý thấy đơn đã gửi, sổ công nợ, hạn mức Trả sau, cấp độ đại lý của tổ chức, và không nhắc khối hoa hồng. Chỗ chưa mở là lựa chọn của AI trong kế hoạch thi công ngày 16/11 (phán quyết R13 của `docs/superpowers/plans/2026-11-16-dang-ky-dot-2-ke-hoach.md`), không phải lời chủ: ô `order.terms.view` nằm ngoài bảy ô nhận cờ người quản lý (bài `src/quan-ly-ben-dat-truyen-co.test.ts`).
- Người quản lý có hiệu lực đã xem được «Phiếu công nợ với Tour Đảo» của mọi đơn đã xác nhận đứng tên tổ chức, kể cả đơn do thành viên lập (route `GET /api/orders/:id/cong-no-dai-ly`). Phiếu có giá đại lý từng dịch vụ. Vì vậy với đơn ĐÃ XÁC NHẬN, họ suy ra được hoa hồng bằng cách lấy thành tiền ở trang đơn trừ giá đại lý ở phiếu, làm tay từng dòng; dịch vụ còn thiếu mức thì phép trừ ra 0, vì phiếu tính dòng đó theo giá bán lẻ. Đơn chưa xác nhận thì không có phiếu để trừ. Điều họ chưa có là con số trước khi gửi, và con số hiện sẵn, đúng cả khi thiếu mức.

## Quyết định

**Đ1 — Tính thử trước khi gửi.** Thêm một route chỉ đọc `POST /api/orders/tinh-thu` (cổng `orders`). Người gọi phải lập được đơn (`order.create`) và giữ quyền Đối tác, kể cả tài khoản lai; người khác nhận 403. Thân giống thân lập đơn nhưng không đòi tên và số điện thoại khách. Máy chủ kiểm dịch vụ, giá danh mục và tư cách bằng đúng các hàm của lệnh lập đơn, rồi tính bằng đúng công thức của đơn nháp đã lưu và của lệnh xác nhận (`docBangChoChup`, `chupDon`, `dungThuongMai`, `tinhPhiNhap`); không viết công thức thứ hai. Route không ghi dòng nào và không ghi nhật ký. Trình duyệt chỉ vẽ số máy chủ trả về (Hiến chương 5.4).

**Đ2 — Ai thấy.** Một hàm thuần `cheDoThuongMai` quyết cho cả bản tính thử lẫn khối «Hoa hồng của bạn» ở trang Chi tiết đơn, nên màn tính thử không bao giờ cho thấy nhiều hơn trang đơn sau khi lưu.

- (a) Tài khoản Đối tác, với đơn đứng tên chính hồ sơ của mình: thấy, như hôm nay.
- (b) **Mới.** Người quản lý có hiệu lực của một tổ chức (ADR-0213 Đ2.8), với đơn **chính họ lập** thay tổ chức đó: thấy bản tính thử, và thấy khối «Hoa hồng của bạn» ở trang Chi tiết đơn. Cảnh báo «giảm giá vượt hoa hồng» trên trang đơn đi theo cùng luật.
- (c) Thành viên lập đơn thay tổ chức: không thấy cả hai. Máy chủ trả 404 và khối ẩn lặng lẽ, không hiện câu báo lỗi.
- (d) Đơn do **thành viên** lập: người quản lý **giữ như hôm nay**, tức không thấy khối hoa hồng của đơn đó; họ vẫn thấy đơn và phiếu công nợ theo ADR-0213 Đ5.
- Người quản lý thôi có hiệu lực (bị gỡ, tài khoản tắt, tổ chức thôi được hưởng) thì mất quyền xem ngay ở lần gọi sau, vì máy chủ tính lại ở mỗi lần gọi. Tài khoản Đối tác chưa có tư cách nào thì không có khối.

**Phương án khác cho (d), chủ chọn được khi duyệt: mở cả đơn do thành viên lập cho người quản lý.** Được: người quản lý thấy sẵn hoa hồng của mọi đơn của tổ chức, khỏi tự trừ từ phiếu công nợ. Mất: phải sửa thêm một luật nữa của `cheDoThuongMai` (luật «đơn không phải mình lập thì 404»), route đọc, và điều kiện trang Chi tiết đơn gọi phần hoa hồng. Cách đúng khuôn ADR-0213 Đ5 là thêm ô `order.terms.view` vào danh sách ô nhận cờ người quản lý (đang ghim đúng bảy ô); cũng có cách để route tự hỏi thêm cờ mà không đụng danh sách đó. Cách nào cũng thêm việc và thêm một lượt soát quyền. **Khuyến nghị: giữ (d) như trên.** Lý do: đây là bước nhỏ hơn và khớp sáu điều «Xong khi» của lát D đã duyệt; đã cho xem thì khó thu lại, còn mở thêm sau này chỉ cần một dòng quyết định mới.

**Đ3 — Thấy gì.** Chỉ số tiền (giữ ADR-0077 câu C9, ADR-0081): từng dịch vụ có tên, thành tiền, hoa hồng, giá đại lý; tổng; phí đưa đón dự kiến; và «Bạn trả Công ty» = tổng giá đại lý + phí đưa đón dự kiến, khớp với «Phiếu công nợ với Tour Đảo». Không tỷ lệ, không số tiền mỗi khách, không giá vốn. **Chưa biết thì không bao giờ hiện 0:** dịch vụ chưa có mức thì hiện «Chờ Công ty cài mức» và tổng không cộng nửa vời; phí chưa tính được thì hiện «Chưa tính được, sẽ tính khi gửi.»; đơn không có đưa đón, hoặc phí chưa tới ngày bắt đầu áp, thì không có dòng phí. Mọi số là dự kiến theo bảng mức hôm nay; số chốt khi đơn được xác nhận (ADR-0077 điều 8).

**Đ4 — Văn bản bị đổi.** ADR-0213 Đ5: danh sách điều người quản lý thấy thêm đúng một mục, là vế (b) của Đ2. ADR-0077 điều 11: «số tiền hoa hồng của mình» của tài khoản Đối tác nay gồm cả hoa hồng của tổ chức mà người đó đang là người quản lý có hiệu lực, chỉ với đơn chính họ lập; «đơn mình» vẫn là đơn mình lập. Danh sách bảy ô nhận cờ người quản lý không đổi. Không văn bản nào khác đổi.

## Chữ trên màn

Theo mục 7 và lát D (mục 12) của bản thiết kế; ở mục 7 chủ không chọn khác nên dùng phương án đứng đầu: «Hoa hồng của bạn (dự kiến)», «Bạn trả Công ty», «Dự kiến, tính theo bảng mức hôm nay; số chốt khi đơn được xác nhận.», «Chưa tính được, sẽ tính khi gửi.» Nhãn còn lại dùng chữ đang có ở khối «Hoa hồng của bạn»: «Thành tiền», «Hoa hồng», «Phí đưa đón», «Chờ Công ty cài mức».

## Đối chiếu

- **Theo Oracle:** mỗi số tiền một công thức, nên số tính thử, số của đơn nháp và số lúc xác nhận phải ra từ cùng một hàm. Quyền là ai × thao tác × phạm vi dữ liệu do máy chủ quyết: «người quản lý của bên đặt» là vai trên chính đối tượng, không phải vai của phiên (Hiến chương 5.8, 5.28).
- **Theo MWG:** một sự thật (T1), tức màn đặt đơn và trang đơn không được nói hai con số; đi từng bước nhỏ (T4), bản này chỉ đọc.
- **Kernel 18:** chạm dòng 4 (Quyền). Tờ khai `docs/kernel-18.md` sửa trong cùng lần lưu thi công nếu dòng 4 đang kể ai thấy hoa hồng.
- **Chọn:** thêm một cửa đọc, không thêm công thức; nới đúng một vế của một hàm thuần, không đụng bảng quyền. Không lệch tiêu chí nào. Hợp quy mô Tour Đảo: không thành phần mới, không bảng mới.

## Phương án bị loại

- **Trình duyệt tự tính hoa hồng từ bảng mức:** trái Hiến chương 5.4, và phải gửi tỷ lệ xuống trình duyệt (trái ADR-0077 câu C9).
- **Lưu nháp ngầm rồi đọc khối của đơn nháp:** mỗi lần gõ sinh một đơn và một dòng nhật ký.
- **Người quản lý lẫn thành viên đều thấy** (phương án B của câu 2), hoặc **giữ như hôm nay** (phương án C): chủ đã chọn A ngày 7/12.

## Hệ quả

- Không migration, không bảng, không cột, không hành động nhật ký mới. Thêm một route đọc, một trường của hàm thuần `cheDoThuongMai`, và một khối trên màn Tạo đơn của Đối tác (nằm trong Tóm tắt; tự tính lại sau khi đổi dịch vụ, số khách, đưa đón, có trễ ngắn; lỗi mạng thì hiện «Chưa tính được, sẽ tính khi gửi.» và không chặn gửi đơn).
- Route tính thử không giới hạn tốc độ ở máy chủ (sau đăng nhập, chỉ đọc, tốn ngang route đọc phần hoa hồng của đơn); trình duyệt gọi trễ và chỉ nhận phản hồi của lần gọi mới nhất.
- Bài kiểm, đỏ trước rồi xanh sau: luật thuần `cheDoThuongMai`; route đọc phần hoa hồng với người quản lý, thành viên, đơn do thành viên lập; route tính thử với 2 người lớn × 500.000 ở mức 10% ra 1.000.000, 100.000, 900.000, thêm một lượt đón 25.000 mỗi khách ra 50.000 và 950.000; đếm dòng các bảng trước và sau không đổi; số tính thử bằng số sau khi gửi. Hàng rào mới: bài tĩnh «thân route tính thử không có lệnh ghi», ghi vào `docs/SO-HANG-RAO.md` sau khi đã thấy nó chặn thật.
- Việc lớn (quyền, tiền) nên có người kiểm độc lập, chỉ đọc, sau thi công.

## Hoàn tác

Phát hành lại bản trước. Không dữ liệu nào đổi nên không có gì phải khôi phục.

## Trang ghép ngắn (CLAUDE.md §9)

1. **Bảng chạm và loại thực thể:** không bảng nào đổi, không bảng nào nhận loại dữ liệu mới. Route mới chỉ đọc những gì lệnh lập đơn đang đọc (danh mục, bảng mức hoa hồng, phí đưa đón, liên kết người quản lý và thành viên).
2. **Bản đồ quyền:** không thêm mã quyền, không thêm ô, không đổi ô nào. Route mới hỏi hai ô sẵn có, `order.create` và `order.terms.view` (với đơn của chính mình).
3. **Cổng canh cửa:** route mới ở cổng `orders`; trong thân hỏi lần lượt `order.create`, quyền Đối tác, tư cách (`benDangThayMat`, chỗ kiểm duy nhất của ADR-0213 Đ3.2), rồi `cheDoThuongMai`. Chỉ kết quả «doiTac» mới ra số; mọi kết quả khác là 404. Tài khoản không giữ quyền Đối tác: 403; tính thử cho văn phòng không làm lần này. **Chỗ ẩn / hiện đổi nghĩa:** khối «Hoa hồng của bạn» và cảnh báo «giảm giá vượt hoa hồng» ở trang Chi tiết đơn. Trước: người hưởng phải là hồ sơ của tài khoản. Nay: hoặc là tổ chức mà người gọi đang là người quản lý có hiệu lực. Khối mới trên màn Tạo đơn chỉ gắn cho tài khoản giữ quyền Đối tác; máy chủ vẫn là nơi quyết.
