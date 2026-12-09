# ADR-0255 — Quản trị hệ thống chọn ô bắt buộc của phiếu đăng ký

- **Trạng thái:** **accepted** 2026-12-09 — chủ dự án gõ trong khung trò chuyện, nguyên văn: *«Duyệt ADR-0255»*.
- **Loại:** việc lớn (dữ liệu: thêm cột cho `dk_policy`, thêm dòng `dk_role_slot`; luật máy chủ nhận phiếu). **Cửa:** hai chiều (chỉ thêm cột, có giá trị mặc định giữ đúng hành vi hôm nay; quay lại bản cũ thì mã cũ bỏ qua cột mới).
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt:** 1.
- **Dựa trên:** ADR-0206 Đ9 (khối «Nhận đăng ký mới» của Quản trị hệ thống), ADR-0210 Đ1 (mục bắt buộc, dấu «Đã xác minh»), ADR-0212 Đ4 (phần tổ chức), ADR-0233 (ô tệp theo vai). Không sửa chữ nào của các ADR đó.
- **Số 0255:** ADR-0248 … 0254 đã có trên các nhánh của đợt «đăng ký dùng ngay» đã dừng; tránh trùng.

## Bối cảnh

Bản 3.83 đã gắn dấu «*» cho ô bắt buộc, nhưng danh sách ô bắt buộc do máy cố định: họ tên, vai, ngày sinh, số điện thoại, số căn cước, cùng phần tổ chức. Chủ dự án 9/12, nguyên văn: *«tôi muốn chủ động hơn trong việc thiết lập trường nào là bắt buộc, ở trong bảng điều khiển của Super Admin»*. Sau đó chủ duyệt ba khuyến nghị của AI, có sửa: *«duyệt phần lớn khuyến nghị, tuy nhiên, ô bắt buộc chỉ là Họ tên, số điện thoại, và tên tổ chức.»*

Mã hôm nay (đọc ở bản 3.83):
- Phiếu đòi bắt buộc theo ba nguồn, đều chỉ gieo bằng migration và không có màn sửa: `dk_policy.phieu_required_items` (ROLE, CALLED), danh sách mục xác minh của hồ sơ ở `parties` (HO_TEN, NGAY_SINH, CCCD — cũng là điều kiện của dấu «Đã xác minh»), và `dk_role_slot` (ảnh GPKD bắt buộc).
- Bước xác minh đòi kết luận «Đạt» cho mọi mục của cả hai danh sách, kể cả khi phiếu không có dữ liệu của mục đó.
- Lô duyệt chịu được phiếu thiếu ngày sinh, căn cước, địa chỉ; thiếu số điện thoại thì không mở được tài khoản (số điện thoại là tên đăng nhập).
- Bảng `dk_submission_org` khoá NOT NULL cho số GPKD và lúc xác nhận «được tổ chức cho phép đăng ký thay».

## Quyết định

**Đ1 — Ba ô luôn bắt buộc** (chủ chọn): Họ tên, Số điện thoại, Tên tổ chức (khi khai phần tổ chức). Màn không cho tắt.

**Đ2 — Ngoài phiếu, ba điều vẫn giữ như hôm nay** (không phải ô thông tin):
- Email ở bước đầu: là cách người đăng ký nhận mã và quay lại phiếu.
- Ô «Tôi đã đọc và đồng ý chính sách riêng tư»: là sự đồng ý theo luật bảo vệ dữ liệu cá nhân, phiếu không có thì không được thu thông tin.
- Hai điều của phần tổ chức mà bảng dữ liệu đã khoá: Số giấy chứng nhận đăng ký kinh doanh và ô «Tôi được tổ chức cho phép đăng ký thay». Mở hai điều này phải dựng lại bảng, không đáng ở quy mô hôm nay; ghi ở BACKLOG nếu chủ cần.

**Đ3 — Mọi ô còn lại do Quản trị hệ thống chọn «Bắt buộc» hay «Không bắt buộc»**, ở khối «Nhận đăng ký mới» của trang Phiếu đăng ký đối tác, ngay dưới danh sách vai:
- Phần cá nhân: Vai người dùng, Giới tính, Ngày sinh, Địa chỉ, Số căn cước, Ngày cấp, Nơi cấp, Ngày hết hạn, Ảnh mặt trước căn cước, Ảnh mặt sau căn cước.
- Phần tổ chức: Tên pháp lý, Mã số thuế, Địa chỉ tổ chức, Email nhận hoá đơn, Số điện thoại tổ chức, Ngày cấp và Nơi cấp giấy chứng nhận, Ảnh giấy chứng nhận đăng ký kinh doanh.
- Không chọn ô nào cho «Giấy phép thêm», «Tệp khác», «Mã vào tổ chức», «Người giới thiệu»: luôn không bắt buộc.
- Bấm «Lưu» là một lần đổi chính sách (thêm một dòng `dk_policy`, như bật/tắt đăng ký hôm nay), có nhật ký «Đổi chính sách đăng ký». Phiếu đang điền nhận luật mới ngay lần gửi kế tiếp; phiếu đã gửi không bị xét lại.
- Mặc định lúc lên bản: đúng như hôm nay (vai, ngày sinh, số căn cước, ảnh GPKD bắt buộc; còn lại không), nên chưa ai bấm thì không gì đổi.

**Đ4 — Máy chủ kiểm theo đúng danh sách này** (một hàm thuần dùng chung với trang, như dấu «*» của 3.83). Phiếu thiếu ô bắt buộc thì không gửi được, câu báo nêu tên ô.

**Đ5 — Bước xác minh và dấu «Đã xác minh»** (khuyến nghị 3 chủ đã duyệt):
- Mục xác minh mà phiếu để trống dữ liệu (ví dụ không khai ngày sinh vì ô đó không bắt buộc) thì không đòi kết luận ở phiếu — người xác minh không thể kết luận «Đạt» cho điều không có.
- Danh sách mục của dấu «Đã xác minh» ở hồ sơ không đổi: hồ sơ duyệt từ phiếu thiếu ngày sinh hay căn cước sẽ hiện «Chưa xác minh» cho tới khi nhân viên bổ sung ở Danh bạ và xác minh.
- Vai để trống: người duyệt chọn vai lúc duyệt (màn duyệt đã có ô chọn vai).

## Đối chiếu (ADR-0160)

- **Oracle:** điều hay đổi là dữ liệu có kiểu và ngày hiệu lực, không sửa lõi (Oracle 5) — danh sách ô là một cột của dòng chính sách có `valid_from_at`; mỗi lần đổi là một lệnh có kiểm quyền và nhật ký (Oracle 2). Luật đúng ở máy chủ, trang chỉ hiện (Oracle 3).
- **MWG:** một sự thật (T1) — trang và máy chủ đọc cùng danh sách; đúng quy mô — không dựng màn cấu hình biểu mẫu tổng quát, chỉ một danh sách tích chọn.
- **Chọn:** cột mới trên `dk_policy` (danh sách mã ô, kiểm bằng mã như cột cũ `phieu_required_items`), ảnh căn cước và ảnh GPKD ghi vào `dk_role_slot` (dòng «mọi vai») vì luật ô tệp đã sống ở đó.

## Kernel 18

Chạm dòng «Cấu hình là dữ liệu» và «Quyền máy chủ quyết» của tờ khai (`docs/kernel-18.md`); không đổi khai báo.

## Hệ quả

- Migration mới (số 0218 trở lên — 0205…0217 đã giữ cho các nhánh chưa gộp, theo phiên điều phối 9/12; kiểm lại mọi nhánh trước khi đặt): thêm cột, sửa câu chép dòng chính sách để mang cột mới.
- Thứ tự nhập do phiên điều phối xếp (sau Điểm đến 1, Phí đưa đón, Mọi đơn có đối tác); không đưa lệnh nhập chồng.
- Người kiểm độc lập đọc lại trước khi giao lệnh nhập (việc lớn).
- Rủi ro: Quản trị hệ thống tắt hết ô, phiếu về chỉ còn họ tên và số điện thoại — đúng ý chủ; người xác minh gọi điện bổ sung.
