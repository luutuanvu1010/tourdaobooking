# Màn tổng số mỗi đối tác đang nợ Tour Đảo (phần 1 của việc tách hai luồng tiền)

- **Ngày:** 2026-12-24. **Trạng thái:** đặc tả ngắn, **chờ chủ duyệt**. AI soạn, không tự duyệt. Chưa có dòng mã nào.
- **Nguồn:** bản nghiên cứu `docs/superpowers/specs/2026-12-24-nghien-cuu-tach-hai-luong-thanh-toan.md` (mục 3 điều bất tiện số 5; mục 9 phần 1); chủ dự án chọn «Theo khuyến nghị» ngày 24/12/2026.
- **Mã được đọc:** bản chính `9418fd4d`. Chưa nhìn màn chạy thật.

## 1. Việc gì, cho ai, vì sao

Hôm nay Kế toán không có nơi nào xem một đối tác đang nợ Tour Đảo tổng cộng bao nhiêu. Màn Sổ công nợ ghi «đang giữ» theo tiền khách đã trả, và không hiện đối tác chưa có dòng sổ nào (ví dụ đơn vừa xác nhận, chưa ai trả gì). Việc này thêm vào màn Sổ công nợ một khối «Đối tác nợ Tour Đảo»: mỗi đối tác một hàng, số lấy đúng từ Phiếu công nợ của từng đơn. Chỉ thêm hiển thị; không đổi luật tiền nào, không ghi thêm gì vào sổ.

## 2. Xong khi (ví dụ nhìn thấy được)

- **Ví dụ 1.** Đối tác A có hai đơn đã xác nhận. Đơn 1: phải trả 997.500 ₫, chưa trả gì. Đơn 2: phải trả 950.000 ₫ (giá đại lý 900.000 ₫ + phí đưa đón 50.000 ₫), đã chuyển 500.000 ₫ và Kế toán đã xác nhận. Kế toán mở Sổ công nợ, khối «Đối tác nợ Tour Đảo» có hàng: «A · 2 đơn · 1.447.500 ₫». Bấm vào hàng thấy từng đơn với ba số của Phiếu công nợ:

  | Đơn | Tổng công nợ | Đã thu | Công nợ còn lại |
  |---|---|---|---|
  | Đơn 1 | 997.500 ₫ | 0 ₫ | 997.500 ₫ |
  | Đơn 2 | 950.000 ₫ | 500.000 ₫ | 450.000 ₫ |

- **Ví dụ 2.** Đơn 1 của A vừa được xác nhận, chưa ai trả gì. Hôm nay Sổ công nợ không hiện A. Sau việc này A có trong khối, với 997.500 ₫.
- **Ví dụ 3.** Đối tác B có một đơn mà hướng dẫn viên đã thu của khách 1.000.000 ₫ trong khi B chỉ phải trả 950.000 ₫. Hàng của B ghi «Tour Đảo cần trả lại đối tác 50.000 ₫». Nếu B còn một đơn khác đang nợ 300.000 ₫ thì hàng ghi cả hai số, **không tự trừ cho nhau**: «Đối tác nợ Tour Đảo 300.000 ₫ · Tour Đảo cần trả lại đối tác 50.000 ₫».
- **Ví dụ 4.** Ô tổng đầu khối ghi «Đối tác nợ Tour Đảo» bằng tổng số nợ của mọi hàng (ví dụ 1 và 3: 1.447.500 + 300.000 = 1.747.500 ₫).
- **Ví dụ 5.** Số của một đơn ở khối này bằng đúng số trên Phiếu công nợ của đơn đó và số ở cột «Còn thu» của danh sách Đơn hàng. Bấm vào mã đơn thì mở trang đơn.
- **Đơn trả sau** hiện thêm hạn trả và dấu quá hạn, lấy đúng số liệu mà màn Hạn mức trả sau đang dùng.
- **Không tính:** đơn nháp, đơn chờ xác nhận, đơn đã huỷ, đơn có Công nợ còn lại bằng 0.
- **Quyền:** ai đang mở được màn Sổ công nợ (Kế toán, Quản trị hệ thống) thì thấy khối này. Người khác không thấy. Tài khoản Đối tác không thấy.
- **Không đổi:** các ô «Các bên đang giữ», «Công ty đang nợ», «Đối tác nộp trước» và mọi số cũ của Sổ công nợ giữ nguyên từng đồng.

## 3. Không làm lần này

- Không đổi cách ghi sổ, cửa mở vé, hạn mức trả sau, bước chốt (các phần 2 đến 4 của lộ trình).
- Không làm màn để đối tác tự xem tổng nợ của mình.
- Không làm nút trả lại phần Tour Đảo nợ đối tác; không bù giữa các đơn.
- Không sửa bảng khoá sổ tháng.

## 4. Loại việc

- [ ] Việc nhỏ.
- [x] Việc lớn (hiển thị tiền) ⇒ thi công xong phải có người kiểm độc lập, chỉ đọc.
- Cần ADR không: không. Đây chỉ là thêm một chỗ đọc hàm «Công nợ đại lý» sẵn có; gỡ đi là về như cũ; không đổi ô quyền nào.

## 5. Câu hỏi cho chủ

1. **Đơn của «Khách lẻ» (người mua trực tiếp) có hiện trong khối này không?** Theo luật hiện nay các đơn này cũng được tính như đơn của đối tác, nên mỗi khách lẻ chưa trả đủ sẽ là một hàng.
   - a (khuyến nghị): hiện chung, có nhãn «Khách lẻ» và một nút lọc để ẩn. Lý do: Kế toán thấy đủ ai còn nợ, mà vẫn tách được đối tác thật.
   - b: không hiện khách lẻ; khối chỉ có đối tác thật.
2. **Quản trị (không phải Quản trị hệ thống) có được xem khối này không?** Hôm nay Quản trị xem được Phiếu công nợ từng đơn nhưng không mở được màn Sổ công nợ.
   - a (khuyến nghị): không, giữ đúng người đang mở được Sổ công nợ. Lý do: không đổi ô quyền nào.
   - b: có; khi đó phải mở cho Quản trị một lối vào riêng, là việc đổi quyền, cần quyết định riêng.

## 6. Điều AI tự quyết (chủ bác được)

- Đặt khối trong màn Sổ công nợ, không dựng màn riêng.
- Tổng của một đối tác là tổng các đơn đang nợ; đơn mà Tour Đảo cần trả lại đứng riêng, không trừ vào nợ của đơn khác (đúng cách màn Hạn mức trả sau đang cộng: một đơn âm không bù đơn khác).
- Mỗi đơn hiện đúng ba số của Phiếu công nợ; không thêm cách tính nào.
- Dùng các tên đã có trong bảng tên: «Đối tác nợ Tour Đảo», «Tour Đảo cần trả lại đối tác», «Tổng công nợ», «Đã thu», «Công nợ còn lại». Không đặt tên mới.
- Số tính ở máy chủ; trình duyệt chỉ vẽ.
- Khối tải cùng lúc với màn, không tự làm mới (như màn Sổ công nợ hôm nay).

## 7. Đối chiếu

- **Theo Oracle và MWG:** một sự thật, màn hình chỉ là cửa nhìn. Khối đọc đúng hàm «Công nợ đại lý» mà Phiếu công nợ, cột «Còn thu», bước chốt và cửa mở vé đang đọc; không sinh con số thứ hai. Quyền do máy chủ quyết, không thêm ô.
- **Kernel 18:** chạm dòng 13 (hình chiếu tiền) và 15 (báo cáo); tờ khai không phải sửa.
- **Chọn:** thêm một chỗ nhìn, chưa đổi luật. Lỗi thật nó chặn: Kế toán không biết tổng một đối tác đang nợ, và không thấy đối tác chưa có dòng sổ. Chỗ chưa gọn: màn Sổ công nợ sẽ có hai nhóm số cạnh nhau («đang giữ» theo sổ và «nợ» theo Phiếu) cho tới khi làm xong phần 3 và 4.

## 8. Cho phiên thi công

- Phiên đám mây không đưa được mã ra khỏi máy phiên; **thi công phải làm ở phiên trên máy của chủ**, trong bản làm việc riêng.
- Nguồn số: `congNoNhieuDon` (`src/modules/billing/cong-no-dai-ly.ts`), lấy `phieu.tong`, `phieu.daThu`, `phieu.conLai`. Danh sách đơn cần tính: đơn đã xác nhận, chưa huỷ, có bên đặt; đọc bảng của `orders` qua view công bố, không đọc thẳng. Hạn trả: như `noCacBenDat` (`src/modules/billing/tra-sau.ts`).
- Chỗ ghép: `soCongNo` (`src/modules/billing/service.ts`), kiểu trả về ở `src/shared/contracts.ts`, màn `web/so-cong-no.ts`, chữ ở `src/shared/so-cong-no-hien-thi.ts`. Cổng quyền giữ `ledger.view` phạm vi `any`.
- Bài kiểm viết đỏ trước: năm ví dụ ở mục 2 (ví dụ 5 so ba nơi trên cùng dữ liệu); ca không đổi số cũ; ca quyền (Bán hàng, Quản trị, Đối tác bị từ chối). Chạy lại bài «số lạ thương mại» và kịch bản Chrome của màn Sổ công nợ ở khổ 390 và 1280.
- Điều chưa kiểm khi soạn: số đơn đang mở trên bản chạy thật (ảnh hưởng tốc độ tải); đơn «Khách lẻ» trên dữ liệu thật có đủ bản chụp mức để có Phiếu hay không.
