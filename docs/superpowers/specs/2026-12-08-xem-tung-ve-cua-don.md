# Đặc tả ngắn: xem từng vé của đơn và gỡ vé ngay ở trang đơn (chờ chủ duyệt)

Ngày 2026-12-08. Lời chủ: «khi xóa đơn hiện thông báo "Còn 2 vé đã cấp chưa đóng" thì làm sao để ngay trong bảng điều khiển có thể biết được vé đó đã sử dụng ngày nào và hủy nhanh được».

## 1. Việc gì, cho ai, vì sao
Hôm nay câu «Còn N vé đã cấp chưa đóng» không nói vé nào, ở trạng thái gì. Muốn gỡ, người dùng phải tự đoán ngày dùng, vào «Đối chiếu vé» bỏ lượt quét theo ngày, rồi vào «Kho vé» gõ số sê-ri để «Huỷ vé». Việc này thêm vào khối «Vé điện tử» ở trang chi tiết đơn một danh sách TỪNG VÉ: số sê-ri, dịch vụ, nhóm khách, trạng thái (chưa gửi khách / đã gửi khách / đã dùng lúc giờ, ngày, ai quét), và nút gỡ đúng cho từng trạng thái. Câu báo khi xoá đơn có thêm lối «Xem vé của đơn» mở thẳng tới danh sách đó.

Mã hiện có (đã đọc): vé đã dùng chặn cả Huỷ đơn lẫn Huỷ vé (ADR-0175 Đ3); chỉ Quản trị, Quản trị hệ thống bỏ được lượt quét sau 5 phút (ADR-0175 Đ3 mục 7); Huỷ vé trên đơn đang xác nhận làm máy cấp vé thay (ADR-0217). Việc này **không đổi luật nào trong ba điều đó**, chỉ gọi lại đúng các lệnh đang có.

## 2. Xong khi
- Quản trị hệ thống xoá đơn D có 2 vé, một vé quét lúc 09:12 05/12 bởi «Lan». Câu báo ghi «Còn 2 vé đã cấp chưa đóng.» kèm lối «Xem vé của đơn». Bấm lối thì mở trang đơn D, cuộn tới «Vé điện tử», thấy 2 dòng: «Số …1234 · Đã dùng 09:12 05/12/2026 · Lan» và «Số …5678 · Đã gửi khách».
- Dòng vé đã dùng có nút «Bỏ lượt quét» (hộp lý do, như ở Đối chiếu vé). Bỏ xong, dòng đổi thành «Đã gửi khách».
- Đơn đang xác nhận: không có nút Huỷ vé từng dòng (huỷ thì máy cấp vé thay). Khối ghi một câu: «Muốn gỡ hết vé: huỷ đơn; vé chưa gửi về kho, vé đã gửi bị huỷ.» Đơn đã huỷ mà còn giữ vé: mỗi dòng có «Huỷ vé» (gõ bốn chữ cuối nếu vé đã gửi khách, như ở Kho vé).
- Sau khi gỡ, xoá lại đơn D (một hoặc nhiều) thì qua.
- Quyền: danh sách từng vé chỉ hiện cho người đang thấy Kho vé (Quản trị, Quản trị hệ thống, Kế toán, Quản lý bán hàng, Bán hàng). Nút «Bỏ lượt quét» chỉ hiện cho Quản trị, Quản trị hệ thống. Đối tác, Tài xế, Thực tập không thấy danh sách. Máy chủ kiểm lại từng lệnh như hôm nay.

## 3. Không làm lần này
Lệnh xoá nhiều đơn không tự huỷ từng vé (chỉ huỷ đơn như hôm nay); tự bỏ lượt quét theo mục 5. Xoá lẻ ở trang đơn không tự làm gì thêm, chỉ có lối «Xem vé của đơn». Không đổi điều kiện xoá đơn. Không thêm quyền mới, không đổi cơ sở dữ liệu. Không đụng đơn có tiền (Huỷ đơn vẫn theo luật cũ).

## 4. Loại việc
- [x] Việc lớn (đọc vé theo quyền, gọi lệnh ghi vé) ⇒ có người kiểm độc lập và người chấm giao diện.
- Cần ADR không: không. Chỉ thêm một đường ĐỌC (vé của một đơn kèm lượt quét) và nối lại các nút đã có.

## 5. Câu hỏi cho chủ
1. **Vé đã dùng: máy có tự bỏ lượt quét khi xoá đơn không?** Khuyến nghị: **không**, mỗi vé bỏ bằng tay, có lý do. Lý do: «đã dùng» nghĩa là khách đã đi thật. Tự bỏ hàng loạt sẽ xoá dấu vết đó và làm sai số đối chiếu khách thực tế.

**Chủ trả lời 08/12: «Cho tự bỏ lượt quét»** (AI đã nói lý do khuyên không, một lần). Sau đó chủ hỏi: «cho tự bỏ lượt quét rồi vé đó đi đâu, làm sao để vẫn kiểm soát được nó». Mã hiện có trả lời như sau. Lượt quét không bị xoá: dòng quét giữ nguyên, chỉ ghi thêm «đã bỏ», ai bỏ, lúc nào, lý do; nhật ký có dòng «Bỏ lượt quét»; màn theo dõi người quét đếm riêng số lượt đã bỏ của từng người. Sau đó máy huỷ đơn: vé đã gửi khách thành «Đã huỷ», không về kho (ADR-0168 Đ3); vé chưa gửi về kho. Khách cầm vé đã huỷ đi quét thì máy báo vé đã huỷ, không cho dùng. Sổ vé Tour Đảo: ô «đã dùng» giảm, ô «đã huỷ» tăng. Khôi phục đơn không làm sống lại lượt quét hay vé. Lý do bỏ lượt do máy ghi là câu cố định «Xoá nhiều đơn: máy bỏ lượt quét để huỷ đơn trước khi xoá»; người bấm ghi ở cột người bỏ, để biết lượt nào bị bỏ vì xoá đơn và ai bấm. Bảng kết quả có nhóm riêng «Đã bỏ lượt quét» kèm số lượt; nếu đã bỏ lượt mà đơn vẫn chưa xoá được thì đơn đó hiện ở nhóm riêng, không im lặng.
Chỉ Quản trị hệ thống bấm xoá nhiều đơn; máy chỉ bỏ lượt quét khi lệnh huỷ bị từ chối đúng vì «đơn có vé đã dùng».

## 6. Điều AI tự quyết (chủ bác được)
- Hiện đủ số sê-ri, như Kho vé đang hiện cho cùng các vai. Không hiện tên khách hay số điện thoại.
- Câu «Muốn gỡ hết vé: huỷ đơn…» do AI đặt, trạng thái «cho-chon» ở bảng tham chiếu. Chữ «Xem vé của đơn» cũng vậy.

## 7. Ghi chú thi công (08/12, lệch so với bản trên)
- Không có lối bấm «Xem vé của đơn». Thay vào đó: xoá lẻ ở trang đơn bị chặn vì còn vé thì câu báo nối «Đóng hộp này, xem «Từng vé của đơn» ở khối Vé điện tử.» (danh sách nằm ngay trên trang đó); bảng kết quả xoá nhiều vốn đã mở được đơn chưa xoá. Lý do: ít mã hơn, không thêm nút mới cần đặt tên.
- Số sê-ri thật có dạng «VE_» + 8 chữ cái (không phải «…1234» như ví dụ mục 2).
- Hộp «Xoá N đơn?» thêm câu «Vé khách đã dùng thì máy bỏ lượt quét trước (lượt vẫn lưu, ghi «đã bỏ»).» để người bấm biết trước. Trang Đơn hàng nặng thêm khoảng 1,3 KB, vượt trần gói: chủ duyệt 08/12 «Duyệt nới» (trần 128.934).
- Chọn quá 50 dịch vụ (người kiểm độc lập 3.76 báo lệch nhỏ): dòng nhắc nói «Mỗi lần chuyển hoặc xoá tối đa 50 dịch vụ» thay vì đổi chữ nút xoá.

## 8. Bổ sung sau khi dùng thử 3.77 (08/12, bản 3.79 — thi công dưới số 3.78, đổi số khi gộp sau bản «tính thử hoa hồng»)
Chủ dùng thử 3.77: «rất khó dùng, vì phải đi tìm thủ công xem vé đó ở ngày nào rồi mới có thể Bỏ lượt quét, tôi cần cách đơn giản nhất, trực quan nhất để bỏ lượt quét». AI đưa ba cách (1. xoá lẻ cũng tự bỏ lượt quét rồi huỷ đơn trước khi xoá; 2. nút ngay trong hộp báo; 3. ô tìm ở Đối chiếu vé). Chủ chọn: **«Xóa lẻ tự bỏ lượt và Có luôn nút ở vị trí thích hợp nếu xóa nhiều»**. Mục này thay câu «Xoá lẻ ở trang đơn không tự làm gì thêm» ở mục 3.

Xong khi:
- Quản trị hệ thống bấm «Xoá» ở đơn đã xác nhận, chưa có tiền, có vé khách đã dùng. Hộp hỏi báo trước máy sẽ huỷ đơn và bỏ lượt quét. Bấm «Xoá» một lần: máy bỏ lượt quét, huỷ đơn, xoá; trang về «Đơn hàng».
- Đơn có tiền: máy KHÔNG huỷ (máy chủ từ chối lệnh huỷ kiểu xoá đơn có tiền, như xoá nhiều); hộp hiện câu từ chối, đơn y nguyên.
- Người không có ô xoá nhiều (`data.trash.bulk`, hiện chỉ Quản trị hệ thống): giữ như 3.77 — câu báo chỉ tới «Từng vé của đơn».
- Xoá nhiều (vốn đã tự bỏ lượt từ 3.77): đơn chưa xoá được ở bảng kết quả có lối mở trang đơn; ở đó nút «Xoá» làm trọn chuỗi trên bằng một lần bấm, và «Từng vé của đơn» có nút «Bỏ lượt quét» từng vé.

Điều AI tự quyết (chủ bác được): lệnh huỷ của xoá lẻ dùng lại cờ của xoá nhiều, vì cờ đó là chỗ duy nhất máy chủ chặn huỷ đơn có tiền — không thêm đường máy chủ mới; lý do bỏ lượt ghi câu riêng «Xoá đơn: máy bỏ lượt quét để huỷ đơn trước khi xoá»; ghi chú huỷ mặc định «Xoá đơn». «Nút ở vị trí thích hợp nếu xoá nhiều» = nút «Xoá» một-lần-bấm ở trang đơn mà bảng kết quả đã trỏ tới; không thêm nút trong bảng kết quả, vì trang Đơn hàng đang ở trần dung lượng (thêm cả lối cuộn thẳng tới danh sách vé cũng vượt 8 byte — đã thử, bỏ). Bỏ lượt dở giữa chừng (bỏ được lượt 1, lỗi ở lượt 2) để lại đơn chưa huỷ với lượt đã bỏ — giống xoá nhiều, hộp báo đúng chuyện đã xảy ra.
