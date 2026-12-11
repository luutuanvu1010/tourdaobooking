# ADR-0262 — Quản trị hệ thống tự sửa «Nội dung trang giới thiệu»

- **Trạng thái:** **accepted** 2026-12-10. Chủ dự án gõ trong khung trò chuyện của phiên thi công, nguyên văn đúng câu duyệt mẫu ở Bước 0 của kế hoạch `docs/superpowers/plans/2026-12-10-trang-gioi-thieu-nang-cap-mot-phien.md`: *«Duyệt hướng 2 theo ba khuyến nghị; cho nới rào ghi cài đặt đăng ký thêm một đường lưu; cho phép xây trên HC-5.19.»* AI soạn, không tự duyệt (Hiến pháp N3); AI chỉ ghi lại. Lời cho phép xây trên HC-5.19 nằm ở `docs/quyen-hoan.json`, khoá `xay_tren_cho_phep_adr_0262`.
- **Căn cứ:** đặc tả `docs/superpowers/specs/2026-12-10-tu-sua-chu-trang-gioi-thieu.md` (chủ 10/12: «ok giữ nguyên, làm hướng 2 cho tôi»). Mục 5 của đặc tả có ba câu; câu duyệt chọn khuyến nghị (a) cho cả ba. Mục 6 (điều AI tự quyết) áp nguyên văn.
- **Loại:** việc lớn: bảng mới (dữ liệu, migration), quyền, nới một hàng rào có tên. **Cửa:** hai chiều. Gỡ khối và route là trang về chữ trong mã; bảng chỉ-thêm để lại không hại.
- **Xây trên lỗ đang hở: HC-5.19** (sao lưu và khôi phục thử). Lý do xin xây: migration chỉ thêm một bảng chỉ-thêm và một dòng gieo, không sửa dòng nào đã có, không chạm tiền; bảng không có dữ liệu cá nhân; phần cơ sở dữ liệu đã diễn tập khôi phục đạt 3/12.
- **Kernel 18:** dòng 4 (quyền), 8 (ranh giới giao dịch: một lô ghi), 10 (chính sách có hiệu lực theo thời gian), 12 (nhật ký).

## Quyết định

**Đ1 — Ai sửa (câu 1 = a).** Chỉ Quản trị hệ thống, bằng ô quyền `registration.policy.write` đang mở công tắc «Nhận đăng ký mới» trên cùng màn. Không thêm ô quyền. Hàng rào `DK_CHINH_SACH` ở `src/route-write-guard.test.ts` (danh sách có tên các route được hỏi ô này) **nới đúng một đường lưu**: `POST /api/dang-ky/noi-dung-gioi-thieu`. Không thêm route đọc: bản đang chạy đi kèm `GET /api/dang-ky/chinh-sach` (đã được canh).

**Đ2 — Luật chữ (câu 2 = a).** Mười bốn ô nằm ngoài luật từ ngữ (bảng chữ đã loại, ADR-0130); người sửa tự chịu. Máy chủ chỉ kiểm: đúng mười bốn khoá; độ dài theo ký tự sau chuẩn hoá NFC (trần: số 9, nhãn 50, hai phần tiêu đề cộng lại 70, mô tả 240, mỗi điểm nổi 45); ô bắt buộc không trống; không xuống dòng, không ký tự điều khiển; không số điện thoại, không email (câu báo chỉ sang Danh bạ). Mức chiết khấu là số nguyên 1–100. Luật thuần một nơi: `src/shared/noi-dung-gioi-thieu.ts`, giao diện dùng cùng hàm.

**Đ3 — Tên khối (câu 3).** «Nội dung trang giới thiệu», trên màn «Phiếu đăng ký đối tác».

**Đ4 — Lưu (đặc tả §6, áp nguyên).** Bảng riêng `dk_intro_content` của module `dang-ky` (migration 0232), chỉ thêm dòng, mỗi ô một cột có kiểu, CHECK độ dài lấy theo cùng hằng `TRAN` (bài kiểm so hai bên). Dòng gieo = chữ đang chạy trước ADR này, không gắn người. Lưu = một lô: chèn dòng mới với khoá «có người vừa sửa» riêng (không chung khoá của `dk_policy`), rồi nhật ký `registration_intro_set` có điều kiện `changes() > 0`. Không đổi gì thì không thêm bản. Nhật ký chỉ ghi tên các ô đã đổi, không chép chữ.

**Đ5 — Trang công khai.** Mười bốn ô đi kèm `GET /api/dang-ky/cau-hinh`, đọc riêng: lỗi thì ghi log, trả `null`, trang bỏ phần giới thiệu và về bước nhập email thường. Mức chiết khấu ghép vào ba chỗ (tiêu đề, ô số thứ ba, thẻ chiết khấu) từ một ô. Phần còn lại của trang ở lại trong mã.

## Đối chiếu

- **Oracle:** điều hay đổi là cấu hình, đổi không cần phát hành. Oracle cho trường tự do; Hiến chương 5.2 cấm, Hiến chương thắng: mỗi ô có kiểu, có trần, máy chủ kiểm.
- **MWG:** một sự thật một nơi (mức chiết khấu một ô; mười bốn ô rời khỏi tệp nội dung trong mã), làm vừa quy mô (chỉ phần hay đổi, không xem trước, không khôi phục bản cũ, không hẹn giờ).
- **Chọn:** bảng chỉ-thêm theo khuôn `dk_policy`, quyền dùng lại ô có sẵn, một đường lưu mới có tên.

## Hệ quả

- Sổ hàng rào ghi rõ mười bốn ô ngoài luật từ ngữ.
- Không làm nặng món nợ «che dãy số trong chữ tự do» (PH-TDS-01): số điện thoại, email bị chặn lúc lưu; nhật ký không chép chữ.
- Muốn đổi chữ khác của trang (tên thẻ, dải đối tác lớn) vẫn nhắn AI sửa mã.
