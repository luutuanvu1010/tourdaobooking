// LỚP CHỐNG GHI TRÙNG (ADR-0094 đ3, H5; Hiến chương 1.2 "một lô ghi nguyên khối") — NỢ CÓ TÊN.
// (1) `NGOAI_VE`: nơi được dùng `dbNgoaiVe` (src/shared/lan-gui-boc.ts) — câu ghi phụ TRƯỚC lô chính, đi thẳng D1 gốc, không mang vé. Bài
//     src/lan-gui-no.test.ts ép: mọi lời gọi `dbNgoaiVe(` trong src/ nằm trong hàm có tên ở đây; mục thừa ⇒ đỏ.
// (2) `GHI_NHIEU_LAN`: route ghi > 1 lần mỗi lệnh (đo ở giai đoạn 1 bằng log `lan_gui_ghi_nhieu_lan`). Vé đi ở lô đầu; lô sau hỏng thì người dùng nhận
//     "đã ghi" mà phần sau chưa ghi. Chấp nhận ở giai đoạn 1, trả trước bản siết. e2e đối chiếu log với danh sách này (L12).

export interface MucNgoaiVe {
  /** `<tệp>#<hàm>` gọi `dbNgoaiVe`. */
  readonly noi: string;
  readonly lyDo: string;
}
export const NGOAI_VE: readonly MucNgoaiVe[] = [
  {
    noi: "src/modules/orders/repository.ts#demThanCu",
    lyDo:
      "Dòng nhật ký đếm máy còn gửi thân kiểu cũ (ADR-0047 §6), ghi TRƯỚC lô lập đơn / lưu nháp / sửa chuyến và tự nuốt lỗi. Mang vé thì lô chính hỏng sau đó vẫn để lại vé ⇒ gửi lại bị báo nhầm 'đã ghi' (T17). Chọn 'ngoài vé' thay vì nối vào lô chính: câu đếm phải ghi cả khi lệnh bị từ chối 400 (đếm máy cũ), nên không thuộc lô chính.",
  },
  {
    noi: "src/modules/auth/index.ts#verifyPinThrottled",
    lyDo:
      "Sổ đếm lần thử PIN (bảng login_attempt — đặt chỗ, xoá khi đúng) dùng chung cho đăng nhập, Đổi PIN, Bật Face ID; ghi TRƯỚC lô chính và phải ghi cả khi lệnh bị từ chối. Mang vé thì lô Đổi PIN hỏng vẫn để lại vé ⇒ gửi lại bị báo nhầm 'đã ghi' mà PIN chưa đổi (bài lan-gui-hanh-vi ca k).",
  },
  {
    noi: "src/modules/auth/index.ts#kiemMaHienCoNoi",
    lyDo:
      "Lõi của kiemMaHienCo — kiểm mã của yếu tố hiện có khi tự đổi khoá / gỡ yếu tố / tạo lại mã dự phòng / đổi email (ADR-0074 điều 5): đặt chỗ lượt thử (login_attempt, khoá mfa:<id>), tiêu bước TOTP hoặc một mã dự phòng (bước 1 đổi email: mã dự phòng chỉ kiểm, tiêu sau ở guiMaBatEmail), xoá bộ đếm — ghi TRƯỚC lô chính và phải ghi cả khi lệnh bị từ chối hay lô chính hỏng (đếm lần sai, chống dùng lại mã). Cùng lý do với verifyPinThrottled.",
  },
  {
    noi: "src/modules/auth/index.ts#guiMaBatEmail",
    lyDo:
      "Bước 1 tự bật yếu tố email (ADR-0074 điều 4, Phần C Task 3): bộ đếm gửi thư (login_attempt, khoá mfa-mail:<id>) và dòng mã bật (aut_mfa_email_code) ghi TRƯỚC khi gửi thư (Hiến chương 5.16). Gửi hỏng trả 502 và máy khách GIỮ vé: nếu dòng mã mang vé thì bấm gửi lại cùng thân bị báo 'đã ghi' mà không thư nào đi. Vòng sửa 2: mã dự phòng (nếu dùng) chỉ bị tiêu SAU khi thư đã đi, cũng ngoài vé — mang vé thì 502 rồi gửi lại cùng thân sẽ bị báo 'đã ghi'. Tiêu thua → huỷ mã bật vừa phát. Lệnh không có lô ghi nào khác.",
  },
  // ADR-0259 mục Hệ quả, rào nới (3) — chủ dự án duyệt nguyên văn «cho nới ba rào theo mục Hệ quả» (câu duyệt ADR-0259, 10/12/2026). Đúng hai hàm, tiền lệ guiMaBatEmail / kiemMaBatEmail.
  {
    noi: "src/modules/auth/email-dang-nhap.ts#guiMaEmailDangNhap",
    lyDo:
      "Bước gửi mã email đăng nhập (ADR-0259 Đ2.1, Đ2.3): bộ đếm thư theo tài khoản và theo địa chỉ nhận (login_attempt, khoá email-dn-mail:<id>, email-dn-nhan:<băm>) và lô [huỷ mã đang mở → chèn mã mới] của aut_login_email_code ghi TRƯỚC khi gửi thư (Hiến chương 5.16). Gửi hỏng thì máy khách GIỮ vé: nếu dòng mã mang vé, bấm gửi lại cùng thân bị báo 'đã ghi' mà không thư nào đi. Lệnh gửi mã không có lô ghi mang vé.",
  },
  {
    noi: "src/modules/auth/email-dang-nhap.ts#kiemMaEmailDangNhap",
    lyDo:
      "Bước xác nhận email đăng nhập (ADR-0259 Đ2.2 cách (b)): đặt chỗ lượt thử (login_attempt, khoá email-dn:<id>), tiêu hoặc đếm sai mã của aut_login_email_code, xoá bộ đếm — ghi TRƯỚC lô chính (ghi staff.login_email + nhật ký) và phải ghi cả khi lệnh bị từ chối hay lô chính hỏng (409 trùng email): đếm lần sai, chống dùng lại mã. Cùng lý do với kiemMaBatEmail.",
  },
  // ADR-0263 mục Hệ quả, rào nới (3) — chủ dự án duyệt nguyên văn «cho nới ba rào theo mục Hệ quả» (câu duyệt ADR-0263, 10/12/2026). Đúng hai hàm, khuôn guiMaEmailDangNhap / kiemMaEmailDangNhap.
  {
    noi: "src/modules/auth/quen-ma-pin.ts#guiMaQuenPin",
    lyDo:
      "Bước gửi mã «Quên mã PIN» (ADR-0263 Đ2.1, Đ2.3): bộ đếm theo địa chỉ và theo địa chỉ mạng (login_attempt, khoá quen-pin-nhan:<băm>, quen-pin-ip:<băm>) đặt chỗ cho MỌI ca và lô [huỷ mã đang mở → chèn mã mới] của aut_pin_reset_code ghi TRƯỚC khi hẹn gửi thư (Hiến chương 5.16). Route công khai, không có lô ghi mang vé; đếm phải ghi cả khi email không có tài khoản (cùng số bước).",
  },
  {
    noi: "src/modules/auth/quen-ma-pin.ts#kiemMaQuenPin",
    lyDo:
      "Bước đặt PIN «Quên mã PIN» (ADR-0263 Đ2.2): đặt chỗ lượt thử theo địa chỉ mạng (login_attempt, khoá quen-pin-ip:<băm>), tiêu hoặc đếm sai mã của aut_pin_reset_code — ghi TRƯỚC lô chính của route (đặt PIN, kết thúc phiên, thu hồi máy tin, gỡ khoá, nhật ký) và phải ghi cả khi lô chính hỏng: đếm lần sai, chống dùng lại mã.",
  },
  {
    noi: "src/modules/auth/index.ts#kiemMaBatEmail",
    lyDo:
      "Bước 2 tự bật yếu tố email: đặt chỗ lượt thử (login_attempt, khoá mfa:<id>), tiêu hoặc đếm sai mã bật, xoá bộ đếm — ghi TRƯỚC lô chính (chèn yếu tố + nhật ký) và phải ghi cả khi lệnh bị từ chối hay lô chính hỏng (đếm lần sai, chống dùng lại mã). Cùng lý do với kiemMaHienCo.",
  },
  {
    noi: "src/modules/auth/passkey.ts#limitChallenge",
    lyDo:
      "Sổ đếm thách thức Face ID theo IP (login_attempt, khoá webauthn:<ip>) ghi TRƯỚC lô chính của Bật Face ID / Đặt PIN bằng Face ID và phải ghi cả khi bị từ chối — cùng lý do với verifyPinThrottled. Không mang vé thì bước 'xin thách thức' (chỉ ghi sổ đếm) cũng không bị phát lại thành 'đã ghi'.",
  },
  {
    noi: "src/modules/auth/passkey.ts#checkPasskeyAssertion",
    lyDo:
      "Tiêu thách thức + cập nhật bộ đếm chữ ký Face ID (markPasskeyUsed) ghi TRƯỚC lô chính của Đặt PIN bằng Face ID và phải ghi dù lô chính hỏng (chống dùng lại chữ ký). Mang vé thì lô chính hỏng mà gửi lại bị báo nhầm 'đã ghi'.",
  },
];

export interface MucGhiNhieuLan {
  /** Mẫu route `METHOD /api/...` đúng như khai. */
  readonly duong: string;
  readonly lyDo: string;
}
// Đo 2026-10-02 bằng e2e đủ bộ (log `lan_gui_ghi_nhieu_lan`, run.mjs). Không route tiền / đơn nào (lập đơn, khoản thu, Đã giao, hoàn, nộp, điều chỉnh) trong
// danh sách — ngoại lệ có tên DUY NHẤT: `POST /api/orders/:id/payments` KHI KÈM ẢNH BIÊN LAI (ADR-0196 Đ2): toàn bộ phần tiền đi ở lô đầu (mang vé), lần ghi
// thứ hai chỉ đánh dấu ảnh đã lưu, không chạm tiền. Trả nợ trước bản siết: gộp về một lô, hoặc chuyển phần phụ sang "ngoài vé" có tên.
export const GHI_NHIEU_LAN: readonly MucGhiNhieuLan[] = [
  { duong: "POST /api/staff/:id/reset-pin", lyDo: "Lô đặt lại PIN (+ gỡ Face ID, kết thúc phiên) rồi mở khoá 'sai PIN quá nhiều' (unlockLoginStatements của auth — khoá theo số, theo email đăng nhập, lớp hai; ADR-0259 Đ3) ở lần ghi thứ hai. Lần hai hỏng ⇒ gửi lại nhận 'đã ghi' dù chưa mở khoá — Quản trị bấm Mở khoá được." },
  { duong: "POST /api/account/pin-by-passkey", lyDo: "Lô đặt PIN bằng Face ID rồi unlockLoginStatements ở lần ghi thứ hai (cùng khuôn reset-pin)." },
  { duong: "POST /api/tro-ly/hoi", lyDo: "Bộ nhớ đệm tìm theo nghĩa / trạng thái trần rồi dòng lượt hỏi. Không chạm dữ liệu nghiệp vụ; gửi lặp chỉ thấy 'đã ghi' và tải lại (lượt hỏi đã lưu trong lịch sử)." },
  { duong: "POST /api/feedback", lyDo: "Lô tạo yêu cầu, rồi dấu 'đã gửi email báo' (setNotified) trong waitUntil SAU lô chính. Vé đi ở lô chính — đúng; lần ghi thứ hai chỉ là dấu email. Còn cơ chế clientRequestId cũ (ADR-0094 đ10). Tin kèm tệp (ADR-0144 đ2): dòng tệp + nhật ký đi CÙNG lô chính; sau lô mỗi tệp đặt kho R2 rồi đánh dấu đã lưu (một lần ghi mỗi tệp), đặt hỏng thì thêm lô quyết xoá + đánh dấu đã-xoá-khỏi-kho. Kho nằm giữa nên không gộp được một lô. Phần tệp sau lô (datTepCuaTin) KHÔNG ném nên lỗi KHO không thành 5xx ⇒ vé ghi kết quả 201 có địa chỉ, không vướng BL-TEP-PHAT-LAI-500 (các lần đọc D1 sau lô có từ trước chưa được bọc — nợ BL-VE-TEP-DOC-SAU-LO); tệp hỏng còn 'tải dở dang' / 'chờ xoá' và POST /api/feedback/tep-cho-xoa/chay-lai dọn." },
  { duong: "POST /api/feedback/:id/messages", lyDo: "Lô thêm trả lời, rồi dấu 'đã gửi email báo' trong waitUntil SAU lô chính (cùng khuôn POST /api/feedback). Tin kèm tệp: như POST /api/feedback (ADR-0144 đ2) — đặt kho + đánh dấu từng tệp sau lô, không ném, lỗi kho không thành 5xx." },
  { duong: "POST /api/feedback/:id/tep/:tid/go", lyDo: "ADR-0144 đ6, Hiến chương 5.16: lô quyết xoá GO_TEP + nhật ký (mang vé) → xoá đối tượng kho R2 rồi đánh dấu đã-xoá-khỏi-kho ở lần ghi thứ hai; kho nằm giữa nên không gộp được một lô. Lần hai hỏng thì tệp còn ở hàng 'chờ xoá' (GET /api/feedback/tep-cho-xoa), chạy lại ở POST /api/feedback/tep-cho-xoa/chay-lai; route vẫn trả 200 (không ném)." },
  { duong: "POST /api/orders/:id/payments", lyDo: "CHỈ khi khoản thu kèm ảnh biên lai (ADR-0196 Đ2; khuôn POST /api/feedback kèm tệp): lô D1 (khoản thu, dấu DECLARED, dòng ảnh chưa lưu, nhật ký — mang vé) → đặt kho R2 → đánh dấu ảnh đã lưu ở lần ghi thứ hai; kho nằm giữa nên không gộp được một lô. Lần hai hỏng thì khoản thu đã ghi đủ (vé đúng), ảnh ở «tải dở dang» (Kế toán thấy «ảnh chưa tải xong», R-BIL-BL1 đếm), không ném, không 5xx. Khoản thu không kèm ảnh vẫn MỘT lô." },
  { duong: "POST /api/orders/:id/payments/:receiptId/bien-lai/go", lyDo: "ADR-0196 Đ7, Hiến chương 5.16 (khuôn POST /api/feedback/:id/tep/:tid/go): lô quyết xoá GO_TEP + nhật ký (mang vé) → xoá đối tượng kho R2 rồi đánh dấu đã-xoá-khỏi-kho ở lần ghi thứ hai; kho nằm giữa nên không gộp được một lô. Lần hai hỏng thì ảnh còn ở hàng 'chờ xoá' (GET /api/ledger/bien-lai-cho-xoa), chạy lại ở POST /api/ledger/bien-lai-cho-xoa/chay-lai. Không chạm tiền." },
  { duong: "POST /api/anh-ban-giao/don/:orderId", lyDo: "ADR-0232 Đ5 (khuôn ghi khoản thu kèm ảnh biên lai): lô dòng ảnh + nhật ký → đặt hai đối tượng R2 → đánh dấu đã lưu ở lần ghi thứ hai. Lần hai hỏng ⇒ dòng ở «tải dở dang», hàng chờ của Toàn quyền dọn; gửi lại cùng vé phát lại kết quả, không thêm ảnh thứ hai." },
  { duong: "POST /api/anh-ban-giao/anh/:anhId/xoa", lyDo: "ADR-0232 Đ7, Hiến chương 5.16 (khuôn POST /api/orders/:id/payments/:receiptId/bien-lai/go): lô quyết gỡ + nhật ký → xoá hai đối tượng R2 → đánh dấu đã xoá kho. Lần sau hỏng ⇒ dòng ở «chờ xoá», chạy lại ở …/cho-xoa/chay-lai." },
  { duong: "POST /api/anh-ban-giao/cho-xoa/chay-lai", lyDo: "ADR-0232 (khuôn POST /api/ledger/bien-lai-cho-xoa/chay-lai): lô quyết gỡ ảnh tải dở dang → xoá từng cặp đối tượng → đánh dấu; tự lặp lại an toàn." },
  { duong: "POST /api/ledger/bien-lai-cho-xoa/chay-lai", lyDo: "ADR-0196 Đ2 (khuôn POST /api/feedback/tep-cho-xoa/chay-lai): lô quyết xoá ảnh tải dở dang → xoá từng đối tượng kho rồi đánh dấu đã-xoá-khỏi-kho (mỗi ảnh một lần ghi, kho nằm giữa) → dòng nhật ký tổng. Tự nó lặp lại an toàn: chạy lại chỉ xử lý dòng còn trong hàng chờ. Không chạm tiền." },
  { duong: "POST /api/orders/:id/khoan-nop", lyDo: "ADR-0182 phần B Đ2 mục 5 (khuôn POST /api/orders/:id/payments kèm ảnh, ADR-0196): lô D1 (khoản nộp chờ, khoản «Khách đã trả bạn» kèm, dòng ảnh chưa lưu, nhật ký — mang vé) → đặt kho R2 → đánh dấu đã lưu ở lần ghi thứ hai; đặt kho hỏng thì khoản vẫn ghi, ảnh «chưa tải xong», hàng chờ dọn kho thấy và chạy lại được." },
  { duong: "POST /api/orders/:id/khoan-nop-thay", lyDo: "ADR-0246 Đ3 (khuôn POST /api/orders/:id/khoan-nop — cùng hàm ghiKhoanNop): lô D1 (khoản nộp chờ với người nộp = bên đặt, khoản «Khách đã trả đối tác» kèm, dòng ảnh chưa lưu, nhật ký — mang vé) → đặt kho R2 → đánh dấu đã lưu ở lần ghi thứ hai; đặt kho hỏng thì khoản vẫn ghi, ảnh «chưa tải xong», hàng chờ dọn kho thấy và chạy lại được." },
  { duong: "POST /api/orders/:id/khoan-nop/:nopId/bien-lai/go", lyDo: "ADR-0182 phần B Đ2 mục 5 (khuôn POST /api/orders/:id/payments/:receiptId/bien-lai/go): lô quyết xoá GO_TEP + nhật ký (mang vé) → xoá đối tượng kho R2 rồi đánh dấu đã-xoá-khỏi-kho ở lần ghi thứ hai; kho nằm giữa hai lần ghi D1." },
  { duong: "POST /api/feedback/tep-cho-xoa/chay-lai", lyDo: "ADR-0144 đ5, Hiến chương 5.16 (khuôn POST /api/parties/tep-cho-xoa/chay-lai): lô quyết xoá tệp tải dở dang → xoá từng đối tượng kho rồi đánh dấu đã-xoá-khỏi-kho (mỗi tệp một lần ghi, kho nằm giữa) → dòng nhật ký tổng. Tự nó lặp lại an toàn: chạy lại chỉ xử lý dòng còn trong hàng chờ." },
  { duong: "POST /api/parties/:id/documents/:did/tep", lyDo: "ADR-0123, ruling Q2/Q6 kế hoạch H-2 kho tệp: lô D1 (dòng tệp + dòng nối + nhật ký, mang vé) → đặt kho R2 → đánh dấu đã lưu ở lần ghi thứ hai; đặt kho nằm giữa nên không gộp được một lô. Lần hai hỏng (hoặc không đổi được dòng) ⇒ route trả 500, dòng thành 'tải dở dang' / 'chờ xoá' và POST /api/parties/tep-cho-xoa/chay-lai dọn; kho hỏng ⇒ thêm lô quyết xoá rồi đánh dấu đã-xoá-khỏi-kho. HẠN CHẾ ĐÃ BIẾT (vòng sửa nhóm C, I-1): vé đã ghi ở lô đầu, nên sau 500 mà bấm lại CÙNG vé thì nhận phát lại 200 { da_ghi_truoc_do: true, ket_qua: null } — ảnh KHÔNG được lưu, câu báo 'đã ghi' là sai; không mất dữ liệu đã lưu (vé BI_MAT chỉ sống trong bộ nhớ trang, lần bấm sau tạo vé mới). Nợ BL-TEP-PHAT-LAI-500 (docs/BACKLOG.md) — phải giải trước lát giao diện tải ảnh." },
  { duong: "POST /api/parties/tep-cho-xoa/chay-lai", lyDo: "ADR-0123 đ6, Hiến chương 5.16: lô quyết xoá tệp tải dở dang → xoá từng đối tượng kho rồi đánh dấu đã-xoá-khỏi-kho (mỗi tệp một lần ghi, kho nằm giữa) → dòng nhật ký tổng. Tự nó lặp lại an toàn: chạy lại chỉ xử lý dòng còn trong hàng chờ." },
  { duong: "POST /api/parties/phieu-xoa/:pid/thuc-hien", lyDo: "ADR-0126 đ3, đ7; Hiến chương 5.16: lô ẩn danh hoá (mang vé) → xoá từng đối tượng kho R2 rồi đánh dấu đã-xoá-khỏi-kho → chép bản ngoài D1 rồi đánh dấu; kho nằm giữa nên không gộp được một lô. Lần sau hỏng thì phiếu vẫn 'Đã thực hiện', tệp còn 'chờ xoá' và bản ngoài còn cờ — chạy lại ở POST /api/parties/phieu-xoa/chay-lai." },
  { duong: "POST /api/parties/phieu-xoa/chay-lai", lyDo: "ADR-0126 đ7: chép bản ngoài D1 còn thiếu (mỗi phiếu một lần ghi sau khi đặt kho) và xoá kho tệp lý do PHIEU_XOA / HET_LY_DO_GIU còn chờ (mỗi tệp một lần ghi), rồi dòng nhật ký tổng; tự lặp lại an toàn (xoá kho đã mất không lỗi; bản ngoài ghi đè cùng nội dung)." },
  { duong: "POST /api/parties/anh-can-xoa/xoa", lyDo: "ADR-0126 đ6; Hiến chương 5.16: lô quyết xoá các tệp hết lý do giữ (mỗi tệp một cặp câu + nhật ký, mang vé) → xoá từng đối tượng kho R2 rồi đánh dấu đã-xoá-khỏi-kho (mỗi tệp một lần ghi, kho nằm giữa) nên không gộp được một lô. Lần sau hỏng thì tệp còn ở hàng 'chờ xoá' (lý do HET_LY_DO_GIU), chạy lại ở POST /api/parties/phieu-xoa/chay-lai; gửi lặp cùng vé phát lại kết quả, gửi mới thì tệp đã quyết bị bỏ qua." },
  { duong: "POST /api/ve/lo/:id/xac-nhan", lyDo: "ADR-0175 Đ1.5a: lô đưa lô vào kho (trạng thái + nhật ký) nguyên khối và thắng trước; sau đó cấp bù cho từng đơn đã xác nhận còn thiếu, mỗi đơn một lần ghi riêng qua đường cấp sau xác nhận (capVeSauXacNhan, cố ý NUỐT lỗi). Lần sau hỏng ⇒ lô đã vào kho, đơn vẫn báo thiếu vé và nút «Cấp vé» cấp lại an toàn, không cấp thừa. Sau lần giữ vé, đơn «Trả sau theo duyệt» duyệt lúc chờ vé mà đã đủ vé được chụp hạn trả ở một lần ghi nữa (ADR-0278 Đ2 mục 3, cố ý NUỐT lỗi); hỏng ⇒ lượt Cron «tinh-han-khi-du-ve» chụp bù trong 15 phút." },
  { duong: "POST /api/ve/huy-ve", lyDo: "ADR-0217 Đ3: lô huỷ vé (trả suất, huỷ vé, nhật ký) nguyên khối và thắng trước; sau đó cấp vé thay cho đơn bị trả suất bằng đường cấp sẵn có ở lần ghi thứ hai và cố ý NUỐT lỗi — thiếu vé vẫn suy ra lúc đọc, vé thay chưa cấp thì đơn thành «thiếu vé» và báo như hôm nay." },
  { duong: "POST /api/ve/lo/:id/bo", lyDo: "ADR-0217 Đ3 mục 5: với lô đã cấp, lô huỷ (lô VOID, trả suất, huỷ vé, nhật ký) nguyên khối và thắng trước; sau đó cấp vé thay cho từng đơn bị trả suất, mỗi đơn một lần ghi riêng, cố ý NUỐT lỗi. Lô chưa từng cấp vẫn một lần ghi." },
  { duong: "POST /api/ve/cap", lyDo: "ADR-0175 Đ1.5a: lô giữ vé chạy trước; dòng nhật ký «Báo thiếu vé» (khi giữ xong mà còn thiếu) ghi ở lần thứ hai và cố ý NUỐT lỗi — thiếu vé vẫn suy ra lúc đọc, chỉ mất tin trong hộp thư." },
  { duong: "POST /api/ve/lo/:id/ve", lyDo: "ADR-0153, Hiến chương 5.16: lô D1 chèn các dòng vé trước, rồi đặt từng ảnh vào kho R2 và đánh dấu đã lưu (một lần ghi mỗi vé, kho nằm giữa nên không gộp được một lô); vé lưu hỏng được rút khỏi kho và báo lại. Gửi lại cùng ảnh bị chặn bởi băm nội dung và mã vé (ADR-0156 Đ2), không nhân đôi; lô chưa xác nhận nên chưa vào kho bán." },
  { duong: "POST /api/orders/:id/status", lyDo: "ADR-0153: sau lô xác nhận, kho vé cấp vé ở lần ghi thứ hai (capVeSauXacNhan) và cố ý NUỐT lỗi để vé hỏng không chặn xác nhận đơn. Lần hai hỏng ⇒ đơn đã xác nhận mà thiếu vé; trang đơn hiện «Thiếu N vé» và nút «Cấp vé» (POST /api/ve/cap, lặp lại an toàn không cấp thừa). Vé trả về kho khi huỷ đi CÙNG lô huỷ, không nằm trong nợ này. Sau lần giữ vé, đơn «Trả sau theo duyệt» duyệt lúc chờ vé mà đã đủ vé được chụp hạn trả ở một lần ghi nữa (ADR-0278 Đ2 mục 3, cố ý NUỐT lỗi); hỏng ⇒ lượt Cron «tinh-han-khi-du-ve» chụp bù trong 15 phút." },
  { duong: "POST /api/orders/:id/gui-don", lyDo: "ADR-0153: cùng khuôn `/status` — nhánh xác nhận thẳng cấp vé ở lần ghi thứ hai (capVeSauXacNhan), cố ý NUỐT lỗi. Lần hai hỏng ⇒ đơn đã xác nhận mà thiếu vé; trang đơn hiện «Thiếu N vé» và nút «Cấp vé». Sau lần giữ vé, đơn «Trả sau theo duyệt» duyệt lúc chờ vé mà đã đủ vé được chụp hạn trả ở một lần ghi nữa (ADR-0278 Đ2 mục 3, cố ý NUỐT lỗi); hỏng ⇒ lượt Cron «tinh-han-khi-du-ve» chụp bù trong 15 phút." },
  { duong: "POST /api/orders/:id/quyet-dinh", lyDo: "ADR-0153: cùng khuôn `/status` — quyết định xác nhận cấp vé ở lần ghi thứ hai (capVeSauXacNhan), cố ý NUỐT lỗi; xử lý thiếu vé như trên. Sau lần giữ vé, đơn «Trả sau theo duyệt» duyệt lúc chờ vé mà đã đủ vé được chụp hạn trả ở một lần ghi nữa (ADR-0278 Đ2 mục 3, cố ý NUỐT lỗi); hỏng ⇒ lượt Cron «tinh-han-khi-du-ve» chụp bù trong 15 phút." },
  { duong: "POST /api/orders/:id/money-edit", lyDo: "ADR-0153: lô sửa đơn và tiền vẫn nguyên khối; chỉ phần cân vé theo số khách mới ở lần ghi thứ hai (canBangVeSauSuaKhach), cố ý NUỐT lỗi. Lần hai hỏng ⇒ tiền và số khách đã đúng, số vé giữ lệch; trang đơn báo thiếu vé và nút «Cấp vé» cân lại. Sau lần giữ vé, đơn «Trả sau theo duyệt» duyệt lúc chờ vé mà đã đủ vé được chụp hạn trả ở một lần ghi nữa (ADR-0278 Đ2 mục 3, cố ý NUỐT lỗi); hỏng ⇒ lượt Cron «tinh-han-khi-du-ve» chụp bù trong 15 phút." },
  { duong: "POST /api/orders/:id/handler-money-edit", lyDo: "ADR-0153: cùng khuôn `POST /api/orders/:id/money-edit` — chỉ phần cân vé ở lần ghi thứ hai (canBangVeSauSuaKhach), cố ý NUỐT lỗi. Sau lần giữ vé, đơn «Trả sau theo duyệt» duyệt lúc chờ vé mà đã đủ vé được chụp hạn trả ở một lần ghi nữa (ADR-0278 Đ2 mục 3, cố ý NUỐT lỗi); hỏng ⇒ lượt Cron «tinh-han-khi-du-ve» chụp bù trong 15 phút." },
  { duong: "PUT /api/orders/:id/trip", lyDo: "Kiểm toán 14/11 (V1), cùng khuôn `POST /api/orders/:id/money-edit`: lô sửa chuyến vẫn nguyên khối; khi đơn đã xác nhận đổi ngày đi, phần cân vé theo ngày mới ở lần ghi thứ hai (canBangVeSauSuaKhach), cố ý NUỐT lỗi. Lần hai hỏng ⇒ ngày đi đã đổi, vé giữ còn lệch ngày; trang đơn báo thiếu vé sau khi bấm «Cấp vé» cân lại. Sau lần giữ vé, đơn «Trả sau theo duyệt» duyệt lúc chờ vé mà đã đủ vé được chụp hạn trả ở một lần ghi nữa (ADR-0278 Đ2 mục 3, cố ý NUỐT lỗi); hỏng ⇒ lượt Cron «tinh-han-khi-du-ve» chụp bù trong 15 phút." },
];
