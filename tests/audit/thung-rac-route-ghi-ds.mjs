// XẾP NHÓM MỌI ROUTE GHI theo cổng đơn đã xoá (ADR-0238 Đ1; ADR-0164 Đ4 «từ chối … mọi lệnh sửa nó»; Hiến chương 5.1 — lớp máy chủ đi đôi trigger 0196). Đợt sửa cuối 02/12/2026
// (I-1 của người kiểm độc lập). Dùng ở luật CONG_DON_DA_XOA của src/route-write-guard.test.ts (bài tĩnh) và src/thung-rac-route-ghi.test.ts (bài chạy thật).
//
// MỖI route POST / PUT / PATCH / DELETE đã đăng ký thuộc ĐÚNG MỘT nhóm:
//   «qua cổng»     — thân handler GỌI `chanGhiDonDaXoa(…)` (một hàm của router, gốc lắp ráp tiêm) và dùng kết quả. Máy nhận ra từ mã, KHÔNG liệt kê ở đây.
//   «không chạm đơn» — KHONG_CHAM_DON: route không ghi vào một đơn cụ thể (cài đặt, tài khoản, hồ sơ, chuyến cả xe…) — mỗi mục một lý do.
//   «miễn»         — MIEN_CONG_DON_DA_XOA: route ghi vào đơn (hoặc dòng của đơn) nhưng được phép chạy tiếp trên đơn đã xoá — mỗi mục một tên lý do. CHỈ CO LẠI (TRAN_MIEN).
// Route chưa xếp nhóm, xếp hai nhóm, hay mục không còn route ⇒ đỏ. Đường dẫn mang mã đơn / mã dòng con (`/api/orders/:id`, `:orderId`, `:legId`, `/api/tra-sau/don/:id`) KHÔNG
// được ở «không chạm đơn».
// Lý do của nhóm miễn VÉ, ẢNH, cùng lý do «không chạm đơn» của CHUYẾN, khớp lý do KHÔNG đặt trigger UPDATE ở tiêu đề migration 0196 mục (2) và KHONG_CHAN_SUA_DON_DA_XOA của
// src/migrations-thung-rac-don.test.ts.

// ---- Lý do «không chạm đơn» ----------------------------------------------------------------------------------------------------------------------------------
const CAI_DAT = "cài đặt, danh mục, bảng giá, mức hoa hồng, xe, tuyến, trợ lý của Nền tảng — không ghi vào đơn nào (mức đã chụp vào đơn đã xoá vẫn khoá sửa ở luật «đã chụp», chủ C7b)";
const TAI_KHOAN = "tài khoản, đăng nhập, phiếu đăng ký, việc của chính tài khoản — không ghi vào đơn nào";
const HO_SO = "hồ sơ khách / đại lý / tổ chức, giấy tờ, quan hệ, phiếu xoá dữ liệu cá nhân — không ghi vào đơn nào (gộp hồ sơ, lệnh duy nhất sửa đơn, ở nhóm miễn)";
const PHIEU_HO_TRO = "phiếu hỗ trợ / góp ý thuộc người gửi, không thuộc đơn: đơn liên quan chỉ chọn được trong đơn CÒN SỐNG của chính mình (getDonCuaToi lọc is_trashed), trigger fbk_ticket_khong_ghi_don_da_xoa là lưới thứ hai";
const THONG_BAO = "hộp thông báo của chính người nhận / tin thủ công của Toàn quyền — không ghi vào đơn nào (tin gắn đơn đã xoá đã ẩn ở đường đọc, Task 5)";
const TRA_SAU_HO_SO = "hạn mức, mức tối đa, gợi ý, dấu Trả sau theo HỒ SƠ đối tác hoặc theo dịch vụ — không ghi vào đơn nào (nợ Trả sau vẫn tính đơn đã xoá, chủ C2)";
const KHOA_KY = "khoá kỳ sổ theo tháng — không theo đơn nào (bảng kiểm khoá tháng giữ nguyên, ADR-0165 Đ2)";
const CHUYEN = "lệnh trên CHUYẾN cả xe (tạo, sửa, xuất bến, tới điểm, kết thúc, thứ tự, đề nghị chuyển khách, cập nhật theo đơn…), không theo một đơn: đơn đã xoá không còn khách trên chuyến chưa kết thúc (ADR-0164 Đ2 + câu gác của lô Xoá), suất mới của đơn đã xoá bị trigger vc_*_khong_ghi_don_da_xoa chặn; chuyến đã kết thúc giữ số khách (ADR-0164 Đ3)";
const CHI_PHI_CHUYEN = "chi phí của CHUYẾN đã chạy (điều chỉnh, đảo, chụp lại, giá thoả thuận) — dòng chi phí thuộc chuyến, không thuộc đơn; ADR-0164 Đ3: chuyến đã kết thúc giữ chi phí";
const DON_KHO = "chạy lại hàng chờ dọn kho tệp / phiếu xoá — theo hàng chờ, không theo một đơn (ảnh, biên lai của đơn đã xoá vẫn phải dọn — Task 5, 6)";
const KHO_VE = "kho vé: nhập lô, xác nhận lô, bỏ lô, sửa mã tour của lô, mở lại vé của lô đã huỷ — lệnh trên LÔ VÉ, không theo đơn (ADR-0164 Đ2: vé riêng lẻ không thuộc quyết định xoá đơn)";
const QUET_VE = "quét theo MÃ VÉ: vé của đơn đã xoá đã trả / huỷ trước lệnh Xoá (ADR-0164 Đ2) nên lượt quét bị từ chối theo trạng thái vé; lượt quét mới gắn đơn đã xoá bị trigger vdt_scan_khong_ghi_don_da_xoa chặn";
/** Nhóm này KHÔNG chỉ là lý do: mọi route mang nó được bài quét đường đọc (thung-rac-quet-khung.mjs) gọi như route GET — khai route mới ở đây thì phải khai cả tham số, thân gửi lên. */
const CHI_DOC = "route POST chỉ ĐỌC (thân là bộ lọc / câu hỏi), không ghi dòng nào";
const TAO_DON = "tạo đơn MỚI — chưa có đơn nào để ở Thùng rác";

// ---- Lý do «miễn» -------------------------------------------------------------------------------------------------------------------------------------------
const XOA = "chính lệnh Xoá (ADR-0164 Đ4, ADR-0238 Đ3) — cổng riêng: đơn đã ở Thùng rác ⇒ 409 da_xoa";
const KHOI_PHUC = "chính lệnh Khôi phục (ADR-0164 Đ4, ADR-0238 Đ6) — chỉ chạy được trên đơn đã ở Thùng rác";
const SO_TIEN = "lệnh sổ tiền trên đơn (nộp, cọc, hoàn ngoài, gỡ biên lai, dấu đã nhập phần mềm kế toán) — ADR-0165 Đ3 «mọi lệnh sổ tiền vẫn chạy … trừ ghi khoản thu mới của khách» (khoản thu mới chặn ở trigger 0196); chủ C8-1: trên trang đơn đã xoá do Toàn quyền làm";
const SO_CONG_NO = "lệnh trên Sổ công nợ (quyết toán, hoàn, điều chỉnh, xác nhận đã nhận, phân định, Thay lần thu, soát tự ghi) — ADR-0165 Đ3; ADR-0238 Đ1 chỉ Sổ công nợ thấy mã đơn đã xoá";
const GOP_HO_SO = "gộp hồ sơ (ADR-0068): đổi bên đặt của MỌI đơn của hồ sơ phụ, kể cả đơn đã xoá — miễn theo cột ở trigger orders_trash_frozen_* (0196), bài «chỉ câu gộp hồ sơ…»";
const ANH = "ảnh bàn giao: gỡ hẳn theo hạn giữ (ADR-0232 Đ7, Đ8), chỉ Toàn quyền — ảnh của đơn đã xoá vẫn phải dọn (hàng chờ giữ dòng, Task 6); cùng lý do abg_photo không có trigger UPDATE. Lệnh ẨN ảnh thì qua cổng: ẩn là một chiều nên phải Khôi phục đơn trước (chủ 2026-12-02 «theo khuyến nghị»)";
const SO_VE = "sổ vé: huỷ vé theo số sê-ri, bỏ lượt quét — lệnh trên VÉ / LƯỢT QUÉT, không trên đơn (ADR-0164 Đ2; chủ C7a giữ lượt quét của đơn đã xoá); cùng lý do vdt_* không có trigger UPDATE";

/** Trần số mục miễn — chỉ được GIẢM (thêm mục miễn = nới hàng rào, phải nâng trần ở đây và trình người điều phối). */
export const TRAN_MIEN = 35; // 35: + POST /api/orders/xoa-han (ADR-0288, chủ duyệt 2026-12-26)

export const MIEN_CONG_DON_DA_XOA = {
  "POST /api/anh-ban-giao/anh/:anhId/xoa": ANH,
  "POST /api/parties/:id/merge": GOP_HO_SO,
  "POST /api/orders/:id/khoi-phuc": KHOI_PHUC,
  "POST /api/ledger/adjustment-requests/:requestId/approve": SO_CONG_NO,
  "POST /api/ledger/adjustment-requests/:requestId/reject": SO_CONG_NO,
  "POST /api/ledger/adjustment-requests/:requestId/withdraw": SO_CONG_NO,
  "POST /api/ledger/adjustments": SO_CONG_NO,
  "POST /api/ledger/company-receipts/:receiptId/confirm": SO_CONG_NO,
  "POST /api/ledger/counterparty-receipts/:receiptId/confirm": SO_CONG_NO,
  "POST /api/ledger/phan-dinh": SO_CONG_NO,
  "POST /api/ledger/phan-dinh-cua-toi/:id/phan-hoi": SO_CONG_NO,
  "POST /api/ledger/phan-dinh/:id/doi-ben-chiu": SO_CONG_NO,
  "POST /api/ledger/phan-dinh/:id/ghi": SO_CONG_NO,
  "POST /api/ledger/phan-dinh/:id/huy": SO_CONG_NO,
  "POST /api/ledger/phan-dinh/:id/quyet": SO_CONG_NO,
  "POST /api/ledger/receipt-replacements": SO_CONG_NO,
  "POST /api/ledger/refunds": SO_CONG_NO,
  "POST /api/ledger/settlements": SO_CONG_NO,
  "POST /api/ledger/tu-ghi/:auditId/da-soat": SO_CONG_NO,
  "POST /api/orders/:id/coc/chi": SO_TIEN,
  "POST /api/orders/:id/coc/chuyen": SO_TIEN,
  "POST /api/orders/:id/coc/duyet": SO_TIEN,
  "POST /api/orders/:id/coc/duyet/:duyetId/huy": SO_TIEN,
  "POST /api/orders/:id/coc/hoan-ngoai": SO_TIEN,
  "POST /api/orders/:id/coc/hoan-ngoai/:ghiId/xac-nhan": SO_TIEN,
  "POST /api/orders/:id/khoan-nop": SO_TIEN,
  "POST /api/orders/:id/khoan-nop/:nopId/bien-lai/go": SO_TIEN,
  "POST /api/orders/:id/khoan-nop/:nopId/tu-choi": SO_TIEN,
  "POST /api/orders/:id/khoan-nop/:nopId/xac-nhan": SO_TIEN,
  "POST /api/orders/:id/nhap-ke-toan": SO_TIEN,
  "POST /api/orders/:id/payments/:receiptId/bien-lai/go": SO_TIEN,
  "POST /api/ve/huy-ve": SO_VE,
  "POST /api/ve/quet/:id/bo": SO_VE,
  "POST /api/orders/:id/xoa": XOA,
  "POST /api/orders/xoa-han": "chính lệnh Xoá hẳn (ADR-0288) — CHỈ chạy được trên đơn đang ở Thùng rác; đơn khác trả ở danh sách bỏ qua, không ghi gì",
};

export const KHONG_CHAM_DON = {
  "DELETE /api/catalog/:code/override": CAI_DAT,
  "PATCH /api/catalog/:code": CAI_DAT,
  "POST /api/catalog": CAI_DAT, // ADR-0242 Đ2: Thêm dịch vụ
  "PUT /api/catalog/:code": CAI_DAT, // ADR-0242 Đ2: Sửa dịch vụ
  "PATCH /api/catalog/dac-diem/:code": CAI_DAT,
  "PATCH /api/catalog/dac-diem/gia-tri/:code": CAI_DAT,
  "PATCH /api/catalog/groups/:code": CAI_DAT,
  "PATCH /api/pricing/loai-doi-tac/:code": CAI_DAT,
  "PATCH /api/pricing/muc-ta/:code": CAI_DAT,
  "POST /api/cai-dat/an-thong-tin-khach": CAI_DAT,
  "POST /api/cai-dat/ban-hang-phu-trach": CAI_DAT,
  "POST /api/cai-dat/bat-buoc-gio-don": CAI_DAT,
  "POST /api/cai-dat/chan-chua-gio-sat-ngay": CAI_DAT,
  "POST /api/cai-dat/giao-dien": CAI_DAT,
  "POST /api/cai-dat/giao-dien/khoi-phuc": CAI_DAT,
  "POST /api/cai-dat/hanh-khach-doi-tac": CAI_DAT,
  "POST /api/cai-dat/khong-can-gio-don": CAI_DAT,
  "POST /api/cai-dat/khung-gio-don": CAI_DAT,
  "POST /api/cai-dat/mien-du-ten-doi-tac": CAI_DAT,
  "POST /api/cai-dat/nhap-tay": CAI_DAT,
  "POST /api/cai-dat/noi-don-doi-tac": CAI_DAT,
  "POST /api/cai-dat/o-dat-coc-doi-tac": CAI_DAT,
  "POST /api/cai-dat/phi-don-bien-nhan": CAI_DAT,
  "POST /api/cai-dat/xac-nhan-don": CAI_DAT,
  "POST /api/catalog/:code/ack": CAI_DAT,
  "POST /api/catalog/:code/xoa": CAI_DAT, // ADR-0238 Phần 3 Task 2: lô Xoá dịch vụ chỉ ghi ctl_service_trash + nhật ký — đơn chưa xong có mã (kể cả đơn ở Thùng rác) chặn lệnh Xoá
  "POST /api/catalog/:code/khoi-phuc": CAI_DAT,
  "POST /api/catalog/co-ve": CAI_DAT,
  "POST /api/catalog/dac-diem": CAI_DAT,
  "POST /api/catalog/dac-diem/:code/gia-tri": CAI_DAT,
  "POST /api/catalog/gia-mua-vu": CAI_DAT,
  "POST /api/catalog/gia-mua-vu/:id/duyet": CAI_DAT,
  "POST /api/catalog/gia-mua-vu/:id/ket-thuc": CAI_DAT,
  "POST /api/catalog/gia-mua-vu/tran": CAI_DAT,
  "POST /api/catalog/chinh-sach-gia": CAI_DAT, // ADR-0266
  "POST /api/catalog/chinh-sach-gia/:id/duyet": CAI_DAT,
  "POST /api/catalog/chinh-sach-gia/:id/ket-thuc": CAI_DAT,
  "POST /api/catalog/groups": CAI_DAT,
  "POST /api/catalog/ngung-ban-ngay": CAI_DAT,
  "POST /api/catalog/ngung-ban-ngay/:id/ket-thuc": CAI_DAT,
  "POST /api/catalog/nguon-ve": CAI_DAT,
  "POST /api/catalog/so-ho-tro": CAI_DAT,
  "POST /api/catalog/sync": CAI_DAT,
  "POST /api/dispatch/han-muc-tu-choi/chinh-sach": CAI_DAT,
  "POST /api/dispatch/han-muc-tu-choi/dat-lai": CAI_DAT,
  "POST /api/kenh-thu-doi-tac": CAI_DAT,
  "POST /api/moc-so-luong-a": CAI_DAT,
  "POST /api/tra-sau/chinh-sach-duyet": CAI_DAT, // ADR-0273 Đ2: thêm một dòng cài đặt duyệt trả sau (công tắc, hai mức trần, số giờ) — không nhận mã đơn, không ghi dòng nào của đơn
  "POST /api/location-zones": CAI_DAT,
  "POST /api/diem-den": CAI_DAT, // ADR-0253 Đ1: thêm điểm đến (danh mục nơi bán) — không ghi vào đơn nào
  "POST /api/locations": CAI_DAT,
  "POST /api/pricing/cap-mac-dinh": CAI_DAT,
  "POST /api/pricing/chuong-trinh-phi-don": CAI_DAT,
  "POST /api/pricing/chuong-trinh-phi-don/:id/ket-thuc": CAI_DAT,
  "POST /api/pricing/cung-ung": CAI_DAT,
  "POST /api/pricing/cung-ung/:id/dong": CAI_DAT,
  "POST /api/pricing/giam-phi-don": CAI_DAT,
  "POST /api/pricing/giam-phi-don/:id/ket-thuc": CAI_DAT,
  "POST /api/pricing/gioi-han-nhap": CAI_DAT,
  "POST /api/pricing/ho-so/:id/muc-rieng": CAI_DAT,
  "POST /api/pricing/hoa-hong": CAI_DAT,
  "POST /api/pricing/hoa-hong/:id/doi": CAI_DAT,
  "POST /api/pricing/hoa-hong/:id/dong": CAI_DAT,
  "POST /api/pricing/hoa-hong/:id/khoi-phuc": CAI_DAT,
  "POST /api/pricing/hoa-hong/:id/sua": CAI_DAT,
  "POST /api/pricing/hoa-hong/:id/xoa": CAI_DAT, // ADR-0238 Phần 3 Task 3: lô Xoá / Khôi phục mức chỉ ghi prc_commission_rule_trash + nhật ký — không chạm đơn (đơn chờ chụp bù chặn lệnh Xoá)
  "POST /api/pricing/loai-doi-tac": CAI_DAT,
  "POST /api/pricing/loai-doi-tac/:code/bat": CAI_DAT,
  "POST /api/pricing/loai-doi-tac/:code/khoi-phuc": CAI_DAT,
  "POST /api/pricing/loai-doi-tac/:code/tat": CAI_DAT,
  "POST /api/pricing/loai-doi-tac/:code/xoa": CAI_DAT, // ADR-0238 Phần 3 Task 3: lô Xoá / Khôi phục vai trò chỉ ghi pty_role_type_trash + nhật ký — không chạm đơn
  "POST /api/pricing/luat-ban": CAI_DAT,
  "POST /api/pricing/luat-ban/:id/ket-thuc": CAI_DAT,
  "POST /api/pricing/muc-rieng/:id/doi": CAI_DAT,
  "POST /api/pricing/muc-rieng/:id/ket-thuc": CAI_DAT,
  "POST /api/pricing/muc-rieng/:id/sua": CAI_DAT,
  "POST /api/pricing/muc-ta": CAI_DAT,
  "POST /api/pricing/muc-ta/:code/bat": CAI_DAT,
  "POST /api/pricing/muc-ta/:code/dong": CAI_DAT,
  "POST /api/pricing/muc-ta/:code/khoi-phuc": CAI_DAT,
  "POST /api/pricing/muc-ta/:code/tat": CAI_DAT,
  "POST /api/pricing/muc-ta/:code/xoa": CAI_DAT, // ADR-0238 Phần 3 Task 3: lô Xoá / Khôi phục cấp chỉ ghi prc_rate_tier_trash + nhật ký — không chạm đơn
  "POST /api/pricing/muc-ta/gan": CAI_DAT,
  "POST /api/pricing/muc-ta/gan/:id/doi": CAI_DAT,
  "POST /api/pricing/muc-ta/gan/:id/ket-thuc": CAI_DAT,
  "POST /api/pricing/muc-ta/gan/:id/sua": CAI_DAT,
  "POST /api/pricing/phi-don": CAI_DAT,
  "POST /api/pricing/phi-don/:id/ket-thuc": CAI_DAT,
  "POST /api/pricing/phi-don/bat-dau-ap": CAI_DAT,
  "POST /api/tra-luc-checkin/dich-vu": CAI_DAT,
  "POST /api/tra-luc-checkin/dich-vu/go": CAI_DAT,
  "POST /api/tro-ly/cai-dat": CAI_DAT,
  "POST /api/tro-ly/hoi": CAI_DAT, // CÓ ghi (lượt hỏi, câu hỏi đã che) nên không phải «chỉ đọc»; chỉ đọc bảng tl_* và tên gọi của người hỏi, không đọc đơn (2026-12-03)
  "POST /api/tro-ly/loi-dan": CAI_DAT,
  "POST /api/tro-ly/ngu-canh": CAI_DAT,
  "POST /api/tro-ly/thu": CAI_DAT,
  "POST /api/tro-ly/thu-khoa": CAI_DAT,
  "POST /api/tro-ly/vai": CAI_DAT,
  "POST /api/van-chuyen/ban": CAI_DAT,
  "POST /api/van-chuyen/ban/:id/rut": CAI_DAT,
  "POST /api/van-chuyen/bang-gia": CAI_DAT,
  "POST /api/van-chuyen/bang-gia/:id/ket-thuc": CAI_DAT,
  "POST /api/van-chuyen/chinh-sach-dieu-phoi": CAI_DAT,
  "POST /api/van-chuyen/co-xe": CAI_DAT,
  "POST /api/van-chuyen/dieu-kien": CAI_DAT,
  "POST /api/van-chuyen/dieu-kien/:id/dong": CAI_DAT,
  "POST /api/van-chuyen/hang-bang": CAI_DAT,
  "POST /api/van-chuyen/loai-giay-to-xe": CAI_DAT,
  "POST /api/van-chuyen/ly-do": CAI_DAT,
  "POST /api/van-chuyen/mau-chang/:code": CAI_DAT,
  "POST /api/van-chuyen/moc-ra-lenh": CAI_DAT,
  "POST /api/van-chuyen/nguong-het-han": CAI_DAT,
  "POST /api/van-chuyen/tuyen": CAI_DAT,
  "POST /api/van-chuyen/xe": CAI_DAT,
  "POST /api/van-chuyen/xe/:id/ban": CAI_DAT,
  "POST /api/van-chuyen/xe/:id/ban/:bid/rut": CAI_DAT,
  "POST /api/van-chuyen/xe/:id/giay-to": CAI_DAT,
  "POST /api/van-chuyen/xe/:id/giay-to/:did/gia-han": CAI_DAT,
  "POST /api/van-chuyen/xe/:id/giay-to/:did/sua-sai": CAI_DAT,
  // ADR-0247 (gói NỀN): Xoá / Khôi phục xe, giấy tờ xe — lô chỉ ghi vc_vehicle / vc_vehicle_document (bước «về nghỉ»), bảng dấu vc_*_trash và nhật ký; không bảng ord_* nào
  "POST /api/van-chuyen/xe/:id/giay-to/:did/khoi-phuc": CAI_DAT,
  "POST /api/van-chuyen/xe/:id/giay-to/:did/xoa": CAI_DAT,
  "POST /api/van-chuyen/xe/:id/khoi-phuc": CAI_DAT,
  "POST /api/van-chuyen/xe/:id/xoa": CAI_DAT,
  "PUT /api/catalog/:code/anh": CAI_DAT,
  "PUT /api/catalog/:code/chi-tiet": CAI_DAT,
  "PUT /api/catalog/:code/dac-diem/:attr": CAI_DAT,
  "PUT /api/catalog/:code/ngung-ban": CAI_DAT,
  "PUT /api/catalog/:code/transfer-rule": CAI_DAT,
  "PUT /api/catalog/group-assignments": CAI_DAT,
  "PUT /api/catalog/groups/:code/dac-diem/:attr": CAI_DAT,
  "PUT /api/giao-dien": CAI_DAT,
  "PUT /api/location-zones/:code": CAI_DAT,
  "PUT /api/diem-den/:ma": CAI_DAT, // ADR-0253 Đ1: sửa, bật, tắt điểm đến
  "PUT /api/locations/:id": CAI_DAT,
  // ADR-0247 (gói NỀN): Xoá / Khôi phục địa điểm — lô chỉ ghi loc_location (bước «Ngưng dùng»), loc_location_trash và nhật ký; chặng của đơn chưa xong trỏ địa điểm CHẶN lệnh Xoá, không bị sửa
  "POST /api/locations/:id/khoi-phuc": CAI_DAT,
  "POST /api/locations/:id/xoa": CAI_DAT,
  // ADR-0267 bản một: Xoá / Khôi phục chuyến xe, điểm đến, khu vực địa điểm, nhóm dịch vụ, đặc điểm dịch vụ theo mã của CHÍNH bản ghi — thân chỉ có lý do. Lô chỉ ghi bước «về nghỉ» của bản
  // ghi đó (chuyến xe: không sửa gì), bảng dấu và nhật ký; không ghi vào đơn, hồ sơ hay tài khoản nào. Suất khách còn mở, đơn chưa xong mang điểm đến CHẶN lệnh Xoá, không bị sửa.
  "POST /api/van-chuyen/chuyen/:id/khoi-phuc": CAI_DAT,
  "POST /api/van-chuyen/chuyen/:id/xoa": CAI_DAT,
  "POST /api/diem-den/:ma/khoi-phuc": CAI_DAT,
  "POST /api/diem-den/:ma/xoa": CAI_DAT,
  "POST /api/location-zones/:code/khoi-phuc": CAI_DAT,
  "POST /api/location-zones/:code/xoa": CAI_DAT,
  "POST /api/catalog/groups/:code/khoi-phuc": CAI_DAT,
  "POST /api/catalog/groups/:code/xoa": CAI_DAT,
  "POST /api/catalog/dac-diem/:code/khoi-phuc": CAI_DAT,
  "POST /api/catalog/dac-diem/:code/xoa": CAI_DAT,
  "PUT /api/maintenance": CAI_DAT,
  "PUT /api/maintenance/content": CAI_DAT,
  "PUT /api/tro-ly/bo-nao": CAI_DAT,
  "PUT /api/tro-ly/ngu-canh/:id": CAI_DAT,
  "PUT /api/van-chuyen/co-xe/:code": CAI_DAT,
  "PUT /api/van-chuyen/loai-giay-to-xe/:code": CAI_DAT,
  "PUT /api/van-chuyen/ly-do/:code": CAI_DAT,
  "PUT /api/van-chuyen/tuyen/:code": CAI_DAT,
  "PUT /api/van-chuyen/xe/:id": CAI_DAT,
  "PUT /api/ve/cai-dat": CAI_DAT,
  "POST /api/ledger/balances": CHI_DOC,
  "POST /api/orders/can-thu": CHI_DOC, // ADR-0284 Đ6: số cần thu của khách theo mã đơn — đơn đã xoá bị bỏ (`locDonConSong`)
  "POST /api/orders/tinh-thu-ho": CHI_DOC, // ADR-0284 Đ4: số điền sẵn của ô «nhờ thu hộ» cho đơn chưa lưu — không nhận mã đơn
  "POST /api/orders/tinh-thu": CHI_DOC, // ADR-0243 Đ1: tính thử hoa hồng của đơn chưa gửi — thân là đơn chưa lưu, không nhận mã đơn; hàng rào «chỉ đọc» ở src/modules/orders/tinh-thu-route.test.ts
  "POST /api/parties/:id/merge/preview": CHI_DOC,
  "POST /api/van-chuyen/chuyen/:id/chi-phi/chup-lai": CHI_PHI_CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/chi-phi/dao": CHI_PHI_CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/chi-phi/dieu-chinh": CHI_PHI_CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/chi-phi/gia-thoa-thuan": CHI_PHI_CHUYEN,
  "POST /api/van-chuyen/chuyen": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/cap-nhat-diem": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/cap-nhat-khach": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/cho-chay-thieu-giay": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/cuu-ho": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/diem/:sid/da-toi": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/doi": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/huy": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/ket-thuc": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/ket-thuc-gian-doan": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/rut": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/thu-hoi-xuat-ben": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/thu-tu": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/xuat-ben": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/de-nghi": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/diem/:sid/da-toi": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/ket-thuc": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/ket-thuc-gian-doan": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/thu-tu": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/tu-choi": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/xuat-ben": CHUYEN,
  "POST /api/van-chuyen/de-nghi/:rid/bac": CHUYEN,
  "POST /api/van-chuyen/de-nghi/:rid/duyet": CHUYEN,
  "POST /api/van-chuyen/de-nghi/:rid/khong-nhan": CHUYEN,
  "POST /api/van-chuyen/de-nghi/:rid/nhan": CHUYEN,
  "POST /api/van-chuyen/de-nghi/:rid/rut": CHUYEN,
  "PUT /api/van-chuyen/chuyen/:id": CHUYEN,
  "POST /api/anh-ban-giao/cho-xoa/chay-lai": DON_KHO,
  "POST /api/feedback/tep-cho-xoa/chay-lai": DON_KHO,
  "POST /api/ledger/bien-lai-cho-xoa/chay-lai": DON_KHO,
  "POST /api/parties/phieu-xoa/chay-lai": DON_KHO,
  "POST /api/parties/tep-cho-xoa/chay-lai": DON_KHO,
  "POST /api/parties": HO_SO,
  "POST /api/parties/:id/contacts": HO_SO,
  "POST /api/parties/:id/contacts/:cid/end": HO_SO,
  "POST /api/parties/:id/documents": HO_SO,
  "POST /api/parties/:id/documents/:did/correct": HO_SO,
  // ADR-0247 (gói NỀN): Xoá / Khôi phục giấy tờ của hồ sơ — lô chỉ ghi pty_*_document (huỷ dòng), bảng dấu pty_*_document_trash và nhật ký; không bảng ord_* nào
  "POST /api/parties/:id/documents/:did/khoi-phuc": HO_SO,
  "POST /api/parties/:id/documents/:did/xoa": HO_SO,
  "POST /api/parties/:id/documents/:did/renew": HO_SO,
  "POST /api/parties/:id/documents/:did/reveal": HO_SO,
  "POST /api/parties/:id/documents/:did/tep": HO_SO,
  "POST /api/parties/:id/relationships": HO_SO,
  "POST /api/parties/:id/relationships/:rid/end": HO_SO,
  "POST /api/parties/:id/roles": HO_SO,
  "POST /api/parties/:id/roles/:rid/end": HO_SO,
  "POST /api/parties/:id/to-chuc/go-nguoi-quan-ly": HO_SO,
  "POST /api/parties/:id/to-chuc/go-thanh-vien": HO_SO,
  "POST /api/parties/:id/to-chuc/gui-lai-thu": HO_SO,
  "POST /api/parties/:id/to-chuc/nguoi-quan-ly": HO_SO,
  "POST /api/parties/anh-can-xoa/xoa": HO_SO,
  "POST /api/parties/chinh-sach-rieng-tu": HO_SO,
  "POST /api/parties/cua-toi/dong-y": HO_SO,
  "POST /api/parties/cua-toi/phieu": HO_SO,
  "POST /api/parties/cua-toi/phieu-xoa": HO_SO,
  "POST /api/parties/cua-toi/phieu-xoa/:pid/rut": HO_SO,
  "POST /api/parties/cua-toi/phieu/:pid/rut": HO_SO,
  "POST /api/parties/document-types": HO_SO,
  "POST /api/parties/license-classes": HO_SO,
  "POST /api/parties/phieu-xoa/:pid/thuc-hien": HO_SO,
  "POST /api/parties/phieu-xoa/:pid/tu-choi": HO_SO,
  "POST /api/parties/xac-minh/:pid/chap-nhan": HO_SO,
  "POST /api/parties/xac-minh/:pid/tu-choi": HO_SO,
  "POST /api/parties/xac-minh/:pid/xem-so": HO_SO,
  "POST /api/to-chuc/:id/go-thanh-vien": HO_SO,
  "POST /api/to-chuc/:id/loi-moi": HO_SO,
  "POST /api/to-chuc/:id/loi-moi/:mid/huy": HO_SO,
  "POST /api/to-chuc/:id/roi": HO_SO,
  "POST /api/to-chuc/:id/yeu-cau-chuyen": HO_SO,
  "POST /api/to-chuc/loi-moi/nhan": HO_SO,
  "PUT /api/parties/:id": HO_SO,
  "POST /api/parties/:id/xoa": HO_SO, // ADR-0238 Phần 2 Task 3: lô Xoá hồ sơ chỉ ghi pty_party_trash + nhật ký — «đơn gắn với hồ sơ» chặn lệnh Xoá, không bị sửa
  "POST /api/parties/:id/khoi-phuc": HO_SO,
  "PUT /api/parties/:id/tai-khoan-nhan-tien": HO_SO,
  "PUT /api/parties/document-types/:code": HO_SO,
  "PUT /api/parties/license-classes/:code": HO_SO,
  "PUT /api/to-chuc/:id/che-do": HO_SO,
  "POST /api/ledger/ky/:period/khoa": KHOA_KY,
  "POST /api/ve/lo": KHO_VE,
  "POST /api/ve/lo-da-huy/:veId/mo": KHO_VE,
  "POST /api/ve/lo/:id/bo": KHO_VE,
  "POST /api/ve/lo/:id/sua-ma-tour": KHO_VE,
  "POST /api/ve/lo/:id/ve": KHO_VE,
  "POST /api/ve/lo/:id/xac-nhan": KHO_VE,
  "DELETE /api/feedback/admin/teams/:id/members/:staffId": PHIEU_HO_TRO,
  "PATCH /api/feedback/:id": PHIEU_HO_TRO,
  "PATCH /api/feedback/:id/xu-ly": PHIEU_HO_TRO,
  "PATCH /api/feedback/admin/teams/:id": PHIEU_HO_TRO,
  "POST /api/feedback": PHIEU_HO_TRO,
  "POST /api/feedback/:id/claim": PHIEU_HO_TRO,
  "POST /api/feedback/:id/messages": PHIEU_HO_TRO,
  "POST /api/feedback/:id/tep/:tid/go": PHIEU_HO_TRO,
  "POST /api/feedback/:id/transfer": PHIEU_HO_TRO,
  "POST /api/feedback/admin/teams": PHIEU_HO_TRO,
  "PUT /api/feedback/admin/teams/:id/members/:staffId": PHIEU_HO_TRO,
  "POST /api/ve/quet": QUET_VE,
  "DELETE /api/account/passkeys/:id": TAI_KHOAN,
  "DELETE /api/auth/xem-nhu-vai": TAI_KHOAN,
  "PATCH /api/staff/:id": TAI_KHOAN,
  "POST /api/staff/:id/xoa": TAI_KHOAN, // ADR-0238 Phần 2 Task 3: lô Xoá tài khoản ghi stf_staff_trash, pty_party_trash, staff, aut_*, ntf_push_sub, nhật ký — không bảng ord_*
  "POST /api/staff/:id/khoi-phuc": TAI_KHOAN,
  "POST /api/account/change-pin": TAI_KHOAN,
  "POST /api/account/dung-thu-vai": TAI_KHOAN,
  "POST /api/account/mfa/email/confirm": TAI_KHOAN,
  "POST /api/account/mfa/email/start": TAI_KHOAN,
  "POST /api/account/email-dang-nhap/gui-ma": TAI_KHOAN, // ADR-0259
  "POST /api/account/email-dang-nhap/xac-nhan": TAI_KHOAN, // ADR-0259
  "POST /api/account/mfa/recovery/regenerate": TAI_KHOAN,
  "POST /api/account/mfa/remove": TAI_KHOAN,
  "POST /api/account/mfa/totp/confirm": TAI_KHOAN,
  "POST /api/account/mfa/totp/start": TAI_KHOAN,
  "POST /api/account/mfa/trusted/:id/forget": TAI_KHOAN,
  "POST /api/account/mfa/trusted/forget-all": TAI_KHOAN,
  "POST /api/account/passkeys": TAI_KHOAN,
  "POST /api/account/passkeys/options": TAI_KHOAN,
  "POST /api/account/passkeys/remove-all": TAI_KHOAN,
  "POST /api/account/pin-by-passkey": TAI_KHOAN,
  "POST /api/account/pin-by-passkey/options": TAI_KHOAN,
  "POST /api/auth/login": TAI_KHOAN,
  "POST /api/auth/logout": TAI_KHOAN,
  "POST /api/auth/mfa/email": TAI_KHOAN,
  "POST /api/auth/mfa/enroll/confirm": TAI_KHOAN,
  "POST /api/auth/mfa/enroll/start": TAI_KHOAN,
  "POST /api/auth/mfa/verify": TAI_KHOAN,
  "POST /api/auth/passkey/login": TAI_KHOAN,
  "POST /api/auth/passkey/options": TAI_KHOAN,
  "POST /api/auth/quen-pin/dat-pin": TAI_KHOAN, // ADR-0263: đặt PIN qua mã email — tài khoản, khoá đăng nhập, nhật ký; không đơn
  "POST /api/auth/quen-pin/gui-ma": TAI_KHOAN, // ADR-0263
  "POST /api/auth/session-ended": TAI_KHOAN,
  "POST /api/auth/xem-nhu-vai": TAI_KHOAN,
  "POST /api/dang-ky/chinh-sach": TAI_KHOAN,
  "POST /api/dang-ky/noi-dung-gioi-thieu": TAI_KHOAN, // ADR-0262: chỉ thêm dòng dk_intro_content (chữ trang giới thiệu), không chạm đơn
  "POST /api/dang-ky/hau-kiem/:id/bo-sung": TAI_KHOAN, // ADR-0257 Đ4.2: kết luận hậu kiểm tài khoản do máy mở — phiếu, hồ sơ, tài khoản; không đơn
  "POST /api/dang-ky/hau-kiem/:id/dat": TAI_KHOAN,
  "POST /api/dang-ky/hau-kiem/:id/ngung": TAI_KHOAN,
  "POST /api/dang-ky/ma": TAI_KHOAN,
  "POST /api/dang-ky/phieu/:id/bo-sung": TAI_KHOAN,
  "POST /api/dang-ky/phieu/:id/dat": TAI_KHOAN,
  "POST /api/dang-ky/phieu/:id/duyet": TAI_KHOAN,
  "POST /api/dang-ky/phieu/:id/gui-lai-loi-moi": TAI_KHOAN,
  "POST /api/dang-ky/phieu/:id/gui-lai-thu": TAI_KHOAN,
  "POST /api/dang-ky/phieu/:id/ket-luan": TAI_KHOAN,
  "POST /api/dang-ky/phieu/:id/tra-ve-xac-minh": TAI_KHOAN,
  "POST /api/dang-ky/phieu/:id/tu-choi": TAI_KHOAN,
  "POST /api/dang-ky/phieu/:id/tu-choi-duyet": TAI_KHOAN,
  "POST /api/dang-ky/phieu/:id/xem-so": TAI_KHOAN,
  "POST /api/dang-ky/phieu/dat-pin": TAI_KHOAN,
  "POST /api/dang-ky/phieu/gui": TAI_KHOAN,
  "POST /api/dang-ky/phieu/rut": TAI_KHOAN,
  "POST /api/dang-ky/phieu/tep": TAI_KHOAN,
  "POST /api/dang-ky/xac-nhan": TAI_KHOAN,
  "POST /api/dang-ky/phien/thoat": TAI_KHOAN, // đăng xuất khỏi phiếu đăng ký: chỉ xoá cookie
  "POST /api/dang-ky/phieu/:id/sua-thay": TAI_KHOAN, // ADR-0264 Đ1: sửa thay bản khai — dk_event, dk_submission(_org), dk_registration, nhật ký; không bảng ord_*
  "POST /api/dang-ky/phieu/:id/xoa": TAI_KHOAN, // ADR-0264 Đ2: Xoá phiếu — dk_registration_trash, dk_identity, dk_event, lời mời giữ chỗ, (phiếu có tài khoản) lô Xoá tài khoản; không bảng ord_*
  "POST /api/dang-ky/phieu/:id/khoi-phuc": TAI_KHOAN, // ADR-0264 Đ2: Khôi phục phiếu — như trên; không bảng ord_*
  "POST /api/sessions/:id/revoke": TAI_KHOAN,
  "POST /api/sessions/an-danh-cu": TAI_KHOAN,
  "POST /api/staff": TAI_KHOAN,
  "POST /api/staff/:id/mfa-reset": TAI_KHOAN,
  "POST /api/staff/:id/passkeys/remove-all": TAI_KHOAN,
  "POST /api/staff/:id/reset-pin": TAI_KHOAN,
  "POST /api/staff/:id/unlock": TAI_KHOAN,
  "PUT /api/account/thanh-duoi": TAI_KHOAN,
  "PUT /api/dang-ky/phieu": TAI_KHOAN,
  "PUT /api/sessions/policy": TAI_KHOAN,
  "POST /api/staff/:id/quan-tri-he-thong": TAI_KHOAN, // ADR-0270: cấp / gỡ quyền Quản trị hệ thống — quyền tài khoản, không chạm đơn
  "POST /api/staff/tai-khoan-goc": TAI_KHOAN, // ADR-0270: chuyển tài khoản gốc — dòng gốc của tài khoản, không chạm đơn
  "PUT /api/staff/quyen-xoa-theo-vai": TAI_KHOAN, // ADR-0240: công tắc «Quyền xoá» theo vai trò — chính sách và quyền tài khoản, không chạm đơn
  "PUT /api/staff/:id/permissions": TAI_KHOAN,
  "PUT /api/staff/:id/roles": TAI_KHOAN,
  "POST /api/orders": TAO_DON,
  "POST /api/xoa-han/xem-truoc": CHI_DOC, // ADR-0291
  "POST /api/xoa-han": HO_SO, // ADR-0291: xoá hẳn hồ sơ / cấu hình — còn đơn nào dùng thì từ chối, không sửa dòng nào của đơn
  "POST /api/orders/xoa-han/xem-truoc": CHI_DOC, // ADR-0288 Đ2
  "POST /api/account/thong-bao/:id/da-hieu": THONG_BAO,
  "POST /api/account/thong-bao/da-doc": THONG_BAO,
  "POST /api/account/thong-bao/may": THONG_BAO,
  "POST /api/account/thong-bao/may/huy": THONG_BAO,
  "POST /api/thong-bao": THONG_BAO,
  "POST /api/thong-bao/:id/thu-hoi": THONG_BAO,
  "POST /api/tra-sau/dich-vu": TRA_SAU_HO_SO,
  "POST /api/tra-sau/dich-vu/go": TRA_SAU_HO_SO,
  "POST /api/tra-sau/han-muc": TRA_SAU_HO_SO,
  "POST /api/tra-sau/han-muc/:partyId/ngung": TRA_SAU_HO_SO,
  "POST /api/tra-sau/muc-toi-da": TRA_SAU_HO_SO,
  "PUT /api/tra-sau/goi-y/:cap": TRA_SAU_HO_SO,
};

/** Mọi route POST chỉ đọc — bài quét đường đọc lấy thẳng từ đây (không chép tay), xem CHI_DOC. */
export const ROUTE_CHI_DOC = Object.keys(KHONG_CHAM_DON).filter((k) => KHONG_CHAM_DON[k] === CHI_DOC);

// ---- THÂN TRẢ VỀ CỦA ROUTE GHI KHÔNG QUA CỔNG (2026-12-03, điểm nhỏ của người kiểm độc lập ADR-0238 Phần 1) ------------------------------------------------------------
// Bài quét đường đọc gọi GET và ROUTE_CHI_DOC; route GHI cũng có thể trả dữ liệu của đơn. Route «qua cổng» trả 410 trước mọi dữ liệu nên không cần khai. Route của hai danh sách trên mà
// thân trả về mang mã đơn phải có tên ở ĐÚNG MỘT trong hai bảng dưới, kèm lý do. MÁY BẮT: khung thử tests/audit/harness.mjs (`call`) ném lỗi «H8» khi một route như thế trả mã đơn dạng
// thật (TD-YYYYMMDD-NNNN) mà không có trong lời gọi — mọi bài dùng khung thử là bài canh (khuôn H7). Danh sách lập bằng ĐO: chạy 4.778 bài dùng khung thử ngày 2026-12-03, ghi mọi route
// ghi có thân chứa mã / id đơn. GIỚI HẠN: chỉ bắt route có bài kiểm đi tới nhánh trả mã; không bắt con số đếm, tên khách, id đơn (uuid); bài dùng mã đơn giả khác dạng thì không thấy.
const THAN_CHUYEN = "thân = chiTietChuyen / cuocChiTiet, cùng hàm dựng với GET /api/van-chuyen/chuyen/:id và cuoc-cua-toi/:id (đã quét): suatChuyenDto thay mã và tên bằng «Đơn đã xoá»; đơn đã xoá không có suất trên chuyến chưa kết thúc (ADR-0164 Đ2, trigger 0196)";
const THAN_NO_TRA_SAU = "câu chặn «còn đơn trả sau» lấy mã từ ctx.gopHoSo.conNoTraSau — gốc lắp ráp đã thay mã đơn đã xoá bằng «Đơn đã xoá» (A4 của đợt sửa cuối 02/12)";
const THAN_SO = "sổ tiền / Sổ công nợ: ADR-0165 Đ3, ADR-0238 Đ1 cho người nội bộ thấy mã đơn đã xoá ở đây; chỉ Kế toán, Toàn quyền tới được (ledger.write, dai-ly.nop.xac-nhan)";
export const TRA_MA_DON = {
  "POST /api/orders/xoa-han": "ADR-0288 Đ2: kết quả liệt kê mã đơn vừa xoá hẳn / bị bỏ qua — chỉ Quản trị, Toàn quyền (order.purge) là người đã thấy đơn ở trang «Dữ liệu đã xoá»",
  "POST /api/parties/:id/roles/:rid/end": "câu chặn gỡ vai cuối nêu mã đơn nháp đang chờ xác nhận — donChuaXacNhanCua bỏ đơn ở Thùng rác (chủ 2026-12-03, bài C3 (a) với Thùng rác của vai-khong-tai-khoan-route.test.ts); mã đơn Trả sau còn nợ qua maHoacNhanDaXoa thành «Đơn đã xoá»",
  "PATCH /api/staff/:id": THAN_NO_TRA_SAU,
  "PUT /api/staff/:id/roles": THAN_NO_TRA_SAU,
  "POST /api/parties/phieu-xoa/:pid/thuc-hien": THAN_NO_TRA_SAU,
  "POST /api/feedback": "thân là phiếu vừa gửi: đơn gắn chỉ chọn được trong đơn CÒN SỐNG (is_trashed = 0); gửi lại cùng mã lần gửi thì câu đọc phiếu tự bỏ mã đơn đã xoá (COLS của src/modules/feedback/repository.ts)",
  "POST /api/ledger/ky/:period/khoa": "bảng kiểm khoá tháng — như GET /api/ledger/ky (ngoại lệ có chủ ý của bài quét): sổ giữ dòng, «Đơn đã xoá» thay tên (ADR-0165 Đ2)",
  "POST /api/ledger/settlements": THAN_SO,
  "POST /api/orders/:id/khoan-nop/:nopId/xac-nhan": THAN_SO,
  "POST /api/orders/:id/coc/chuyen": THAN_SO,
  "POST /api/orders": "thân là chính đơn vừa tạo — chưa có đơn nào để ở Thùng rác",
  "POST /api/parties/:id/merge": "câu lỗi của lô gộp nêu mã qua donCuaNguoiDat / conNoTraSau — mã đơn đã xoá đã thành «Đơn đã xoá» (A4; bài src/thung-rac-route-ghi.test.ts)",
  "POST /api/ve/quet": "vé của đơn đã xoá trả 410, không mã đơn, trước mọi dữ liệu — bài riêng src/thung-rac-ve.test.ts (mục 2)",
  "PUT /api/van-chuyen/chuyen/:id": THAN_CHUYEN,
  "POST /api/van-chuyen/chuyen": THAN_CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/cap-nhat-diem": THAN_CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/cap-nhat-khach": THAN_CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/cho-chay-thieu-giay": THAN_CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/diem/:sid/da-toi": THAN_CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/doi": THAN_CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/huy": THAN_CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/ket-thuc": THAN_CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/ket-thuc-gian-doan": THAN_CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/rut": THAN_CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/thu-hoi-xuat-ben": THAN_CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/thu-tu": THAN_CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/xuat-ben": THAN_CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/diem/:sid/da-toi": THAN_CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/ket-thuc": THAN_CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/ket-thuc-gian-doan": THAN_CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/thu-tu": THAN_CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/xuat-ben": THAN_CHUYEN,
};
/**
 * CÒN LỘ — lúc lập 2026-12-03 có hai dòng (gỡ vai cuối của hồ sơ, ngừng bán theo ngày); chủ quyết cùng ngày, sửa ở bản 3.64 nên nay RỖNG. CHỈ CO LẠI: TRAN_CON_LO không được tăng.
 */
export const TRAN_CON_LO = 0;
export const TRA_DON_CON_LO = {};
