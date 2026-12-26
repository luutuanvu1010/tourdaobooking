// XẾP NHÓM MỌI ROUTE GHI theo cổng HỒ SƠ / TÀI KHOẢN đã xoá (ADR-0238 Phần 2, Task 4 Bước 2; ADR-0238 Đ1; ADR-0164 Đ4 «từ chối … mọi lệnh sửa nó»; Hiến chương 5.1 — lớp
// máy chủ đi đôi trigger 0198). Kế hoạch docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-2-ho-so-tai-khoan.md; ruling 1, 3, 5 của sổ điều phối
// docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-2-thi-cong-nhat-ky.md. Khuôn tests/audit/thung-rac-route-ghi-ds.mjs của Phần 1. Dùng ở src/thung-rac-ho-so-ghi.test.ts.
//
// MỖI route POST / PUT / PATCH / DELETE đã đăng ký thuộc ĐÚNG MỘT nhóm:
//   «qua cổng»      — thân handler GỌI `chanGhiHoSoDaXoa(…)` / `chanGhiTaiKhoanDaXoa(…)` (hai hàm của router do gốc lắp ráp tiêm — CHƯA CÓ, Task 5 Bước 4 tạo, ruling 3) và DÙNG
//                     kết quả. Máy nhận ra từ mã (bộ bắt viTriCongDaDung của tests/audit/gom-route.mjs), KHÔNG liệt kê ở đây. Lúc lập (04/12/2026): 0 route.
//   «không chạm»    — KHONG_CHAM_HO_SO: route không nhận hồ sơ / tài khoản nào làm đích hay làm giá trị trỏ tới, từ đường dẫn lẫn thân gửi lên (người gọi không tính:
//                     tài khoản đã xoá không đăng nhập được). Mỗi mục một lý do.
//   «miễn»          — MIEN_GHI_HO_SO: route nhận hồ sơ / tài khoản nhưng được chạy tiếp trên bản ghi đã xoá, hoặc từ chối bằng đường khác đã quyết (đăng nhập, kích hoạt — không
//                     410). Mỗi mục một lý do có căn cứ. CHỈ CO LẠI (TRAN_MIEN_HO_SO).
//   «chưa gắn cổng» — CHUA_GAN_CONG_HO_SO, nhóm TẠM (ruling 3, khuôn CHUA_LOC_HO_SO của bài quét đọc): route cần cổng mà cổng chưa có. Mỗi mục: task nhận («Task 5 Bước 4» cho
//                     route của parties, staff, accounts, dang-ky, auth; «Task 6 Bước 1» cho module khác), cổng nào (hồ sơ / tài khoản / cả hai), ghi chú vì sao. CHỈ CO LẠI
//                     (TRAN_CHUA_GAN_CONG_HO_SO); RỖNG ở cuối Task 6. Gắn cổng xong thì gỡ mục (route vừa gọi cổng vừa có tên ⇒ đỏ «hai nhóm»).
//                     «[mơ hồ]» ở đầu ghi chú: người lập danh sách chưa chắc route cần cổng hay đáng miễn — task nhận quyết; chuyển sang miễn là nâng TRAN_MIEN_HO_SO, phải trình
//                     người điều phối (như mọi lần thêm mục miễn).
// Route chưa xếp, xếp hai nhóm, hay mục không còn route ⇒ đỏ. Đường dẫn mang mã hồ sơ / tài khoản (MANG_MA_HO_SO) KHÔNG được ở «không chạm». Nơi trigger 0198 đã chặn mà
// máy chủ chưa có cổng vẫn là «chưa gắn cổng» (cổng cho câu trả lời 410 sạch thay vì 500), trừ khi có lý do miễn.
//
// GIỚI HẠN (người sau cần biết):
//   - Xếp «không chạm» dựa vào người xếp ĐỌC thân handler và hàm nó gọi; máy chỉ chặn đường dẫn mang mã. Thân mới nhận mã hồ sơ / tài khoản trên một route đã «không chạm»
//     thì bài không thấy — người sửa route phải xếp lại (khuôn KHONG_CHAM_DON của Phần 1).
//   - Bốn route ghi của Task 3 `POST /api/parties/:id/xoa`, `/khoi-phuc`, `POST /api/staff/:id/xoa`, `/khoi-phuc` (đường dẫn mang mã ⇒ không «không chạm»): chính lệnh
//     Xoá / Khôi phục là «miễn» (khuôn XOA / KHOI_PHUC của Phần 1); TRAN_MIEN_HO_SO nâng đúng bốn theo ruling 10a của người điều phối.

// ---- Lý do «không chạm» --------------------------------------------------------------------------------------------------------------------------------------
const TU_PHUC_VU = "việc trên CHÍNH tài khoản / hồ sơ của người đang đăng nhập (PIN, Face ID, lớp hai, thông báo, phiếu tự khai, ngày bận, hỏi trợ lý) — tài khoản đã xoá không đăng nhập được (`staff.active = 0`, phiên đóng cùng lô Xoá); hồ sơ của người gọi (`staff.partyId`) là hồ sơ GẮN tài khoản, mà theo luật «hồ sơ gắn tài khoản chỉ xoá qua lệnh xoá tài khoản» (kế hoạch «Quyết định»: một lệnh, một lô, hai dòng Thùng rác; quyenXoaHoSo trả 409 ho_so_gan_tai_khoan) nó không vào Thùng rác riêng khi tài khoản còn đăng nhập được";
const CONG_TAC_VAI = "công tắc «Quyền xoá» theo vai (ADR-0240) — không nhận tài khoản nào làm đích; câu chọn tài khoản chung của lô tính quyền bỏ qua tài khoản ở Thùng rác (lần lưu 52739852b, Task 3 Bước 0)";
const PHIEN = "thu hồi MỘT phiên theo mã phiên, không nhận mã tài khoản — phiên của tài khoản đã xoá đóng cùng lô Xoá nên route trả 409 «Máy này đã đăng xuất» trước câu ghi";
const THU_THACH_FACE_ID = "xin thử thách Face ID khi CHƯA đăng nhập (allowCredentials rỗng, không định danh) — không nhận tài khoản nào";
const TAO_HO_SO = "tạo hồ sơ MỚI — chưa có hồ sơ nào để ở Thùng rác; thân không nhận mã hồ sơ / tài khoản nào";
const PHIEU_DANG_KY_CUA_TOI = "phiếu đăng ký của CHÍNH người đăng ký (cookie đăng ký), chưa có tài khoản — thân không nhận mã hồ sơ / tài khoản (người giới thiệu là chữ tự khai); lời mời tổ chức chỉ xét lúc «Gửi»";
// ADR-0264 Đ2 (2026-12-10): Xoá / Khôi phục PHIẾU đăng ký — không nhận mã hồ sơ / tài khoản nào từ đường dẫn hay thân; tài khoản (nếu có) lấy từ chính phiếu và đi qua ĐÚNG lô Xoá / Khôi phục tài
// khoản (cổng riêng của lô đó: tài khoản đã ở Thùng rác ⇒ 409 da_xoa); khôi phục chặn 409 khi hồ sơ phiếu trỏ tới đã xoá. Không nâng TRAN_MIEN_HO_SO.
const PHIEU_DANG_KY_THUNG_RAC = "Xoá / Khôi phục phiếu đăng ký (ADR-0264 Đ2): không nhận mã hồ sơ / tài khoản; tài khoản của phiếu đi qua đúng lô Xoá / Khôi phục tài khoản (409 da_xoa); hồ sơ phiếu trỏ tới đã xoá ⇒ 409";
const PHIEU_DANG_KY = "phiếu đăng ký ở bước xác minh / duyệt: lệnh chỉ đổi trạng thái phiếu hay xem số của phiếu, không nhận mã hồ sơ / tài khoản, không ghi cột trỏ hồ sơ («Trả về xác minh» đặt NULL — đi qua xoa_hs_sua_dk_registration)";
const CAI_DAT = "cài đặt, danh mục, chính sách, mức chung theo vai / cấp / dịch vụ, tuyến, cỡ xe, lý do, trợ lý của Nền tảng — không nhận hồ sơ / tài khoản nào làm đích hay giá trị";
const DONG_THOA_THUAN = "đóng một dòng thoả thuận theo mã dòng (mức hoa hồng, điều khoản cung ứng, cấp riêng) — thân không nhận hồ sơ; dòng còn hiệu lực hoặc sắp áp chặn lệnh Xoá hồ sơ nó trỏ tới (kế hoạch «Quyết định»), nên dòng còn đóng được không trỏ hồ sơ đã xoá";
const DON_KHO = "chạy lại hàng chờ dọn kho tệp / phiếu xoá, ẩn danh phiên cũ theo hạn giữ — theo hàng chờ, mốc ngày, không nhận hồ sơ / tài khoản; tệp và phiên của bản ghi đã xoá vẫn phải dọn đúng hạn";
const CHI_DOC = "route POST chỉ ĐỌC (thân là bộ lọc / câu hỏi, hay đọc lý do phiên đã kết thúc) — không ghi dòng nào";
const PHIEU_HO_TRO = "lệnh trên PHIẾU / NHÓM hỗ trợ (gửi phiếu của mình, nhận việc cho chính mình, chuyển NHÓM, gửi tin, gỡ tệp, tạo / sửa nhóm) — thân không nhận tài khoản nào; phiếu của người gửi đã xoá xử lý tiếp như dòng lịch sử (lời chủ P2-1)";
const THONG_BAO = "tin thủ công gửi theo VAI (nhóm nhận = mã vai, src/shared/thong-bao.ts) hoặc thu hồi tin — không nhận tài khoản nào; máy của người đã xoá tắt tin đẩy cùng lô Xoá";
const TREN_DON = "lệnh trên ĐƠN, chặng, vé, ảnh bàn giao (lớp đơn đã xoá: luật CONG_DON_DA_XOA của Phần 1) — mã hồ sơ / tài khoản lô ghi dùng lấy từ chính đơn, người gọi hoặc bảng mức, không từ thân / đường dẫn; đơn chưa xoá mà hồ sơ là BÊN của đơn (bên đặt, bên thay mặt, ba cột ord_service_terms) và việc dở của người lập / người phụ trách / Bán hàng phụ trách / người được mời Bán hàng chặn lệnh Xoá (kế hoạch «Quyết định», ruling 12); riêng Chụp bù chép điều khoản theo ngày xác nhận — đơn chờ chụp bù trong thời hạn điều khoản của tập chặn lệnh Xoá (ruling 14)";
const XOA_DON = "chính lệnh Xoá ĐƠN (ADR-0238 Đ3) — không nhận hồ sơ / tài khoản; xoá đơn chỉ bớt «đơn gắn với hồ sơ», không thêm dòng trỏ hồ sơ";
const CHUYEN = "lệnh trên CHUYẾN cả xe, suất khách, đề nghị chuyển khách (tiến độ, thứ tự, đổi chuyến, huỷ, cứu hộ…) — không nhận hồ sơ / tài khoản mới; chuyến PLANNED / RUNNING có người đó lái, đi kèm hoặc là chủ xe chặn lệnh Xoá (kế hoạch «Quyết định»); lệnh của tài xế là của chính người gọi";
const XE = "giấy tờ, ngày bận của XE theo mã xe — không nhận hồ sơ; «còn đứng tên xe đang dùng» chặn lệnh Xoá hồ sơ chủ xe (kế hoạch «Quyết định»)";
const VE = "kho vé, sổ vé, lượt quét theo MÃ VÉ / LÔ VÉ (nhập, xác nhận, bỏ lô, huỷ vé, quét) — không nhận hồ sơ / tài khoản nào";
const KHOA_KY = "khoá kỳ sổ theo tháng (ADR-0165 Đ2) — không nhận hồ sơ / tài khoản nào";

// ---- Lý do «miễn» --------------------------------------------------------------------------------------------------------------------------------------------
const DANG_NHAP = "đăng nhập / lớp hai / Face ID CÔNG KHAI: tài khoản tìm theo SĐT, phiếu tạm hay khoá rồi qua getActiveStaff (`staff.active = 1`) — tài khoản đã xoá bị từ chối như tài khoản NGƯNG, câu trả lời giống hệt; kế hoạch «Quyết định»: không 410, không ai dò được (bài ở Task 3 Bước 1)";
const KICH_HOAT = "đặt PIN kích hoạt từ phiếu đăng ký (route công khai, cổng là cookie đăng ký + mã email) — kế hoạch «Quyết định»: tài khoản đã xoá nhận câu chung KHONG_CHO_KICH_HOAT, không 410 (Trọng tâm soát 1). Route kiểm Thùng rác TRƯỚC khi tiêu mã email ⇒ câu trơn KHONG_CHO_KICH_HOAT, mã còn nguyên (đợt sửa cuối Task 7b mục 11); trigger xoa_tk_khong_mo_lai chặn SET_PIN_ACTIVATE (tài khoản không bật lại được) và loiLoKichHoat (dang-ky/kich-hoat-route.ts) dịch «da_xoa:» của lệnh Xoá chen giữa sang cùng câu kèm lời dặn xin mã mới — bài src/thung-rac-ho-so.test.ts «Trọng tâm soát 1»";
const PHIEU_XOA_DLCN = "phiếu xoá dữ liệu cá nhân (Hiến chương 5.24): phiếu của hồ sơ đang ở Thùng rác vẫn quyết, thực hiện trọn lô — kế hoạch Trọng tâm soát 4, Task 5 Bước 3 «phiếu xoá không lọc»; miễn (a) của trigger 0198";
const XOA_ANH_HET_GIU = "xoá HẲN ảnh giấy tờ hết lý do giữ (ADR-0126 đ6) theo danh sách MÃ TỆP (thân `ids`) — không nhận mã hồ sơ / tài khoản; dọn theo hạn giữ, không theo việc của hồ sơ: ảnh của hồ sơ đã xoá vẫn phải dọn đúng hạn; CSDL cho qua theo miễn (c) của trigger 0198";
const CHI_DOC_CO_MA = "route POST chỉ ĐỌC (xem trước gộp — ROUTE_CHI_DOC của Phần 1), không ghi dòng nào; đường dẫn mang mã hồ sơ nên bài quét ĐƯỜNG ĐỌC (tests/audit/thung-rac-ho-so-khung.mjs) canh 410 và dấu lộ";
// ADR-0238 Phần 2 Task 3 (ruling 10a; khuôn XOA / KHOI_PHUC của tests/audit/thung-rac-route-ghi-ds.mjs): chính hai lệnh của Thùng rác.
const XOA = "chính lệnh Xoá hồ sơ / tài khoản (ADR-0164 Đ4, ADR-0238 Đ3) — cổng riêng: bản ghi đã ở Thùng rác ⇒ 409 da_xoa (không 410), còn vướng ⇒ 409 nêu từng điều";
const KHOI_PHUC = "chính lệnh Khôi phục hồ sơ / tài khoản (ADR-0164 Đ4, Đ5; ADR-0238 Đ6) — chỉ chạy được trên bản ghi đang ở Thùng rác, chỉ Toàn quyền";
// Ruling 17 (Task 5 vòng 2): route CÔNG KHAI của người đăng ký — không có lời hỏi quyền nào trong thân (cổng là cookie đăng ký) nên luật thứ tự (2) không bao giờ đạt, và 410 ở đây cho bất kỳ ai
// dò được mã nào thuộc tổ chức đã xoá.
const MA_VAO_CONG_KHAI = "gửi phiếu đăng ký kèm «mã vào tổ chức» — route CÔNG KHAI, không lời hỏi quyền (cổng là cookie đăng ký); mã của tổ chức đã xoá trả GIỐNG HỆT mã không có («mã sai», 400 — không ai dò được mã nào thuộc tổ chức đã xoá) vì câu tra lời mời theo mã (LM_THEO_BAM) lọc tổ chức ở Thùng rác ngay ở nguồn; không 410 (ruling 17; bài src/modules/dang-ky/phieu-route.test.ts «ruling 17»)";
// Ruling 19 (Task 5 vòng 3): cùng nguyên tắc ruling 17 — route công khai không bao giờ trả 410 (dò).
const RUT_CONG_KHAI = "người đăng ký RÚT phiếu của chính mình — route CÔNG KHAI (cổng là cookie đăng ký, không lời hỏi quyền): không trả 410 (dò). Ruling 16 chặn lệnh Xoá tổ chức khi lời mời của nó đang GIỮ CHỖ cho phiếu chưa xong, nên route này không bao giờ gặp tổ chức đã xoá; bỏ giữ chỗ chỉ gỡ một tham chiếu (ruling 19)";
const SO_TIEN = "lệnh sổ tiền NHẬN mã hồ sơ từ thân (người trả / người giữ tiền của cọc, bên của quyết toán, điều chỉnh, hoàn, bên chịu phân định, người thu của Thay lần thu / lô Thay trong phân định) — ADR-0165 Đ3 «mọi lệnh sổ tiền vẫn chạy»; sổ bil_* miễn ở trigger 0198; hồ sơ còn số dư thì không xoá được, phân định MỚI lên hồ sơ đã xoá bị bil_attribution_ruling_check từ chối (cột active)";
// Đợt sửa cuối Task 7b mục 13 (soát Task 4 Bước 2, nhỏ 5): lệnh sổ tiền KHÔNG nhận mã hồ sơ / tài khoản (đọc thân từng hàm xử lý: chỉ số tiền, ngày, lý do, mã giao dịch, mã đơn nhận) rời
// nhóm miễn sang «không chạm»; TRAN_MIEN_HO_SO hạ đúng số mục rời.
const SO_TIEN_THEO_DONG = "lệnh sổ tiền trên MỘT dòng / phiếu / đơn có sẵn (xác nhận khoản thu, đề nghị phân định, duyệt / từ chối / rút yêu cầu điều chỉnh, duyệt / huỷ duyệt cọc, ghi / xác nhận hoàn cọc ngoài, khoản nộp của chính đại lý gọi, xác nhận / từ chối / gỡ biên lai khoản nộp, gỡ biên lai khoản thu, dấu nhập phần mềm kế toán, soát dòng tiền tự ghi, phản hồi phân định của chính mình) — thân chỉ có số tiền, ngày, lý do, mã giao dịch, mã đơn nhận; mã hồ sơ / tài khoản lô ghi dùng lấy từ chính dòng sổ, đơn hoặc người gọi, không từ thân / đường dẫn. ADR-0165 Đ3: lệnh sổ tiền vẫn chạy trên dòng của bản ghi đã xoá; hồ sơ còn số dư thì không xoá được";
// Ruling 35, 37 (danh sách lệnh ghi dòng tiền MỚI trỏ bên lấy gián tiếp) đã khép bằng ruling 38, 39 (chủ chọn T2-A): các lệnh đó nay «qua cổng» (DA_GAN_CONG_HO_SO), lý do miễn
// tạm của chúng đã bỏ.
// Ruling 25 (Task 6 phần 2) từng có lý do miễn riêng CHI_PHI_CHUYEN cho lệnh sổ chi phí chuyến xe thuê. Ruling 32 chuyển hai lệnh đặt giá, vòng sửa 1 (soát m1) chuyển nốt điều chỉnh và
// đảo dòng sang «qua cổng» (cổng chỉ trên chuyến chưa chạy xong) — lý do đó không còn route nào dùng nên đã bỏ.

/**
 * Đường dẫn mang mã hồ sơ / tài khoản (khuôn MANG_MA_DON của Phần 1): không được ở «không chạm». `:pid` mỗi chỗ một nghĩa nên chỉ tính ở hai nhóm mà phiếu GẮN một hồ sơ: phiếu tự khai đang
 * xác minh (`/api/parties/xac-minh/:pid`) và phiếu xoá dữ liệu cá nhân (`/api/parties/phieu-xoa/:pid`) — đợt sửa cuối Task 7b mục 13 (soát Task 4 Bước 2, nhỏ 7). Phiếu «của tôi»
 * (`/api/parties/cua-toi/…/:pid`) là của chính người gọi, không tính (không đỏ giả).
 */
export const MANG_MA_HO_SO = /^\/api\/(?:parties|staff|to-chuc|pricing\/ho-so)\/:id\b|^\/api\/parties\/(?:xac-minh|phieu-xoa)\/:pid\b|:partyId\b|:staffId\b/;

/** Module mà mục «chưa gắn cổng» nhận ở «Task 5 Bước 4» (ruling 3); module khác nhận ở «Task 6 Bước 1». Route `/api/staff/*` khai ở module `accounts`. */
export const MODULE_TASK_5 = ["parties", "staff", "accounts", "dang-ky", "auth"];
export const TASK_CONG = ["Task 5 Bước 4", "Task 6 Bước 1"];
export const LOAI_CONG = ["hồ sơ", "tài khoản", "cả hai"];

/**
 * Trần số mục miễn — chỉ được GIẢM; số mục PHẢI BẰNG trần (gỡ mục thì hạ trần cùng lần lưu). Thêm mục miễn = nới hàng rào, phải nâng trần ở đây VÀ số lúc lập ở bài,
 * trình người điều phối; Task 3 Bước 1 đã biết trước: +4.
 */
export const TRAN_MIEN_HO_SO = 20; // ADR-0263 (chủ dự án gõ trong phiên thi công 11/12/2026: «cho nâng»): + 2 POST /api/auth/quen-pin/gui-ma, …/dat-pin (route công khai, không phiên, không nhận mã hồ sơ từ người gọi). Trước đó 18 — ruling 39 (T2-A): − 5 (phan-dinh/:id/ghi, …/huy, coc/chuyen, receipt-replacements, van-chuyen/chuyen/:id/huy sang «qua cổng»). Trước đó 23 — ruling 38 (T2-A): − 8 lệnh sổ tiền sang «qua cổng» (adjustments, approve, hai lệnh xác nhận khoản thu, xác nhận khoản nộp, settlements, refunds, coc/chi). Trước đó 31 — ruling 37(a): + 1 POST /api/van-chuyen/chuyen/:id/huy rời «không chạm» (dòng đảo chi phí mang nhà xe lấy gián tiếp). PUT /api/van-chuyen/chuyen/:id KHÔNG vào đây: route đó «qua cổng» (DA_GAN_CONG_HO_SO), một route chỉ ở một nhóm, bỏ cổng là nới. Trước đó 30 — ruling 35: bốn lệnh tạo dòng tiền mới trỏ bên lấy gián tiếp (sửa lại chỗ thu quá tay, không phải nới; vẫn dưới 45 trước đó). Trước đó 26: đợt sửa cuối Task 7b mục 13: − 19 (anh-can-xoa/xoa và mười tám lệnh sổ tiền không nhận mã hồ sơ / tài khoản sang «không chạm» — SO_TIEN_THEO_DONG). Trước đó 45 = 39 lúc lập + 4 (ruling 10a, Task 3): POST /api/parties/:id/xoa, …/khoi-phuc, POST /api/staff/:id/xoa, …/khoi-phuc; + 1 (ruling 17, Task 5 vòng 2): POST /api/dang-ky/phieu/gui; + 1 (ruling 19, Task 5 vòng 3): POST /api/dang-ky/phieu/rut; + 4 (ruling 25, Task 6 phần 2): POST /api/van-chuyen/chuyen/:id/chi-phi/dieu-chinh, …/dao, …/chup-lai, …/gia-thoa-thuan; − 2 (ruling 32): …/chup-lai, …/gia-thoa-thuan sang «qua cổng»; − 2 (vòng sửa 1 Task 6 phần 2, soát m1): …/dieu-chinh, …/dao sang «qua cổng» trên chuyến chưa chạy xong
/** Trần nhóm tạm «chưa gắn cổng» — chỉ được GIẢM; số mục PHẢI BẰNG trần (gắn cổng, gỡ mục thì hạ trần cùng lần lưu); rỗng (0) ở cuối Task 6. */
export const TRAN_CHUA_GAN_CONG_HO_SO = 0; // 77 lúc lập; Task 5 Bước 4: −8 route /api/staff* (accounts), −28 route của parties (hồ sơ, giấy tờ, tổ chức, phiếu tự khai), −3 dang-ky; vòng 2: −2 (ruling 16), −1 (ruling 17); vòng 3: −1 (ruling 19); Task 6: −8 pricing, −3 billing, −3 dispatch, −4 feedback, −7 van-chuyen, −5 orders; Task 6 phần 2: −4 (ruling 25: bốn lệnh chi phí chuyến sang miễn) ⇒ RỖNG
/**
 * Sàn «cần cổng»: số route «qua cổng» CỘNG số mục «chưa gắn cổng» không được dưới số này. Gỡ một mục «chưa gắn cổng» mà không gắn cổng (chuyển sang «không chạm») làm tổng tụt ⇒
 * đỏ; muốn hạ sàn thì phải nói vì sao xếp lúc lập là sai (người rà thấy). Bài học Phần 1: danh sách tạm co lại bằng cách đổi tên nhóm, không bằng việc thật.
 */
// 77 lúc lập; ruling 17 (Task 5 vòng 2): POST /api/dang-ky/phieu/gui xếp «chưa gắn cổng» lúc lập là sai — route công khai, 410 ở đó cho dò mã; đúng là miễn (lọc ở nguồn) ⇒ −1.
// Ruling 19 (Task 5 vòng 3): POST /api/dang-ky/phieu/rut cũng xếp sai lúc lập — route công khai không trả 410 (dò); ruling 16 làm route không gặp tổ chức đã xoá ⇒ miễn, −1.
// Ruling 25 (Task 6 phần 2): bốn lệnh chi phí chuyến xe thuê (chi-phi/dieu-chinh, /dao, /chup-lai, /gia-thoa-thuan) xếp «chưa gắn cổng» lúc lập là sai — đó là lệnh SỔ TIỀN của
// chuyến (ADR-0165 Đ3 «mọi lệnh sổ tiền vẫn chạy»), thân không nhận mã hồ sơ; đúng là miễn ⇒ −4.
// Ruling 32: hai trong bốn lệnh đó (lấy lại giá bảng, giá thoả thuận) qua cổng làm LƯỚI ⇒ +2 (siết lại sàn theo số route cần cổng).
// Vòng sửa 1 Task 6 phần 2 (soát m1; ruling 25 «miễn chỉ cho chuyến ĐÃ CHẠY»): hai lệnh còn lại (điều chỉnh, đảo dòng) qua cổng trên chuyến chưa chạy xong ⇒ +2 (siết).
export const SAN_CAN_CONG_HO_SO = 75;

/** Tên hàm cổng của từng loại cổng (loại trong LOAI_CONG). Một nguồn cho bài «route → cổng bắt buộc». */
export const HAM_CUA_LOAI_CONG = { "hồ sơ": ["chanGhiHoSoDaXoa"], "tài khoản": ["chanGhiTaiKhoanDaXoa"], "cả hai": ["chanGhiHoSoDaXoa", "chanGhiTaiKhoanDaXoa"] };

/**
 * BẢNG SỐNG «route → cổng bắt buộc» (Task 5 Bước 4; soát Task 4 Bước 2, nhỏ 6): MỌI route «qua cổng» có tên ở đây cùng loại cổng nó PHẢI gọi (hồ sơ / tài khoản / cả hai). Nguồn là
 * trường `cong` của mục CHUA_GAN_CONG_HO_SO lúc route rời nhóm tạm (chép nguyên loại; đổi loại = nói vì sao ở chú thích dòng). Bài src/thung-rac-ho-so-ghi.test.ts ép: route qua cổng
 * mà không có tên ⇒ đỏ; có tên mà không qua cổng ⇒ đỏ; tập hàm cổng thân route DÙNG KẾT QUẢ phải BẰNG đúng tập của loại (thiếu một cổng của «cả hai», hay gọi cổng tài khoản cho
 * route «hồ sơ» ⇒ đỏ — loại sai thì sửa bảng có chủ đích). Bảng chỉ lớn lên tới cuối Task 6 (CHUA_GAN_CONG_HO_SO rỗng).
 * @type {Record<string, "hồ sơ" | "tài khoản" | "cả hai">}
 */
export const DA_GAN_CONG_HO_SO = {
  // Task 5 Bước 4 — accounts (route /api/staff*): cổng sau mayManage / chamTaiKhoanTienDuoc / chanTatHaiLop, trước trạng thái.
  "PATCH /api/staff/:id": "tài khoản",
  "POST /api/staff": "hồ sơ", // chỉ với người xem Danh bạ (party.view) — người không xem giữ «Không tìm thấy hồ sơ đã chọn.»
  "POST /api/staff/:id/mfa-reset": "tài khoản",
  "POST /api/staff/:id/passkeys/remove-all": "tài khoản",
  "POST /api/staff/:id/reset-pin": "tài khoản",
  "POST /api/staff/:id/unlock": "tài khoản",
  "PUT /api/staff/:id/permissions": "tài khoản",
  "POST /api/staff/:id/quan-tri-he-thong": "tài khoản",
  "POST /api/staff/tai-khoan-goc": "tài khoản", // ADR-0270: tài khoản NHẬN vai tài khoản gốc (mã ở thân) — đã xoá thì 410
  "PUT /api/staff/:id/roles": "tài khoản", // hồ sơ gắn tài khoản chỉ vào Thùng rác cùng tài khoản (kế hoạch «Một lệnh cho tài khoản và hồ sơ của nó»)
  // Task 5 Bước 4 — parties: cổng sau cổng quyền ghi / cấp bậc (partyAccount.manageable), trước «đã gộp» và trạng thái.
  "POST /api/parties/:id/contacts": "hồ sơ",
  "POST /api/parties/:id/contacts/:cid/end": "hồ sơ",
  "POST /api/parties/:id/documents": "hồ sơ",
  "POST /api/parties/:id/documents/:did/correct": "hồ sơ",
  // ADR-0247 (gói NỀN): giấy tờ của hồ sơ đã xoá không xoá / khôi phục riêng — cổng sau ô quyền và cấp bậc (Xoá) / sau ô data.restore (Khôi phục), trước dòng giấy tờ; trigger
  // xoa_gtn_trash_ho_so_da_xoa, xoa_gtt_trash_ho_so_da_xoa (0203) là lớp CSDL.
  "POST /api/parties/:id/documents/:did/khoi-phuc": "hồ sơ",
  "POST /api/parties/:id/documents/:did/xoa": "hồ sơ",
  "POST /api/parties/:id/documents/:did/renew": "hồ sơ",
  "POST /api/parties/:id/documents/:did/reveal": "hồ sơ",
  "POST /api/parties/:id/documents/:did/tep": "hồ sơ", // trước lô D1 và kho ⇒ không câu «quyết xoá» TAI_LEN_LOI nào cho hồ sơ đã xoá (soát Task 1, nhỏ 4)
  "POST /api/parties/:id/merge": "hồ sơ", // hai đầu; bên thứ ba đã xoá ⇒ 409 merge_party_trashed (câu rõ — Task 1 việc a)
  "POST /api/parties/:id/relationships": "hồ sơ", // hai lời gọi: đầu ở đường dẫn, đầu kia (sau khi đọc thân)
  "POST /api/parties/:id/relationships/:rid/end": "hồ sơ", // cả hai đầu của dòng quan hệ
  "POST /api/parties/:id/roles": "hồ sơ",
  "POST /api/parties/:id/roles/:rid/end": "hồ sơ",
  "POST /api/parties/:id/to-chuc/go-nguoi-quan-ly": "hồ sơ",
  "POST /api/parties/:id/to-chuc/go-thanh-vien": "hồ sơ",
  "POST /api/parties/:id/to-chuc/gui-lai-thu": "hồ sơ",
  "POST /api/parties/:id/to-chuc/nguoi-quan-ly": "hồ sơ", // kèm đóng yêu cầu đổi người quản lý (soát Task 1, nhỏ 5)
  "POST /api/parties/xac-minh/:pid/chap-nhan": "hồ sơ", // cổng truyền vào congQuyet: sau cổng xem phiếu, trước trạng thái
  "POST /api/parties/xac-minh/:pid/tu-choi": "hồ sơ",
  "POST /api/parties/xac-minh/:pid/xem-so": "hồ sơ",
  "POST /api/to-chuc/:id/go-thanh-vien": "hồ sơ",
  "POST /api/to-chuc/:id/loi-moi": "hồ sơ",
  "POST /api/to-chuc/:id/loi-moi/:mid/huy": "hồ sơ", // CSDL không chặn lm_huy (Task 1 việc b)
  "POST /api/to-chuc/:id/roi": "hồ sơ",
  "POST /api/to-chuc/:id/yeu-cau-chuyen": "hồ sơ",
  "POST /api/to-chuc/loi-moi/nhan": "hồ sơ", // cổng truyền vào nhanLoiMoi: chạy ngay sau khi mã / lời mời được nhận ra
  "PUT /api/parties/:id": "hồ sơ",
  "PUT /api/parties/:id/tai-khoan-nhan-tien": "hồ sơ",
  "PUT /api/to-chuc/:id/che-do": "hồ sơ",
  // Task 5 Bước 4 — dang-ky: cổng truyền vào hàm xử lý, chạy ngay sau khi đọc được phiếu (và thân).
  "POST /api/dang-ky/phieu/:id/dat": "hồ sơ", // hồ sơ có sẵn, người giới thiệu, tổ chức có sẵn (thân) + kết luận đã ghi
  "POST /api/dang-ky/phieu/:id/duyet": "hồ sơ", // hồ sơ khớp, người giới thiệu, tổ chức có sẵn + tổ chức của lời mời đang giữ
  "POST /api/dang-ky/phieu/:id/gui-lai-loi-moi": "tài khoản", // [mơ hồ] lúc lập — Task 5 quyết CỔNG: không mở lại hạn đặt PIN cho tài khoản đã xoá (không kẹt việc gì)
  "POST /api/dang-ky/phieu/:id/tu-choi": "hồ sơ", // [mơ hồ] lúc lập — ruling 16: cổng là LƯỚI (lời mời đang giữ chỗ, phiếu chờ trỏ hồ sơ chặn lệnh Xoá)
  "POST /api/dang-ky/phieu/:id/tu-choi-duyet": "hồ sơ", // như trên
  // ADR-0257 Đ4.2 (Task 6): ba kết luận hậu kiểm — cổng ở thân route ngay sau khi đọc phiếu (hồ sơ và tài khoản do lô mở sinh ra): «Đạt» gỡ dấu của hồ sơ (trigger
  // xoa_hs_pty_post_review_mark là lưới), «Ngưng tài khoản» sửa tài khoản (xoa_tk_sua là lưới), «Cần bổ sung» gửi thư tới tài khoản.
  "POST /api/dang-ky/hau-kiem/:id/bo-sung": "cả hai",
  "POST /api/dang-ky/hau-kiem/:id/dat": "cả hai",
  "POST /api/dang-ky/hau-kiem/:id/ngung": "cả hai",
  // Task 6 Bước 1 — pricing: cổng sau ô quyền, lúc biết mã hồ sơ (thân / đường dẫn / dòng cũ), trước kiểm phần còn lại của thân và lô ghi.
  "POST /api/pricing/chuong-trinh-phi-don": "hồ sơ", // mọi đối tác trong phạm vi, sau kiểm «hồ sơ có thật»
  "POST /api/pricing/cung-ung": "hồ sơ", // người bán (= nhà cung cấp khi khác công ty chủ)
  "POST /api/pricing/ho-so/:id/muc-rieng": "hồ sơ",
  "POST /api/pricing/hoa-hong": "hồ sơ", // đối tác đích (mức theo VAI: mã rỗng, cổng bỏ qua)
  // Bốn mục «[mơ hồ]» lúc lập: quyết CỔNG làm LƯỚI (khuôn ruling 16) — dòng còn hiệu lực / sắp áp chặn lệnh Xoá hồ sơ nó trỏ (P2-2), «Đổi» chỉ nhận dòng chưa ngừng, «Sửa» không
  // nhận dòng đã hết hạn; dòng của hồ sơ đã xoá chỉ có trên dữ liệu cũ (bài chạy thật chèn Thùng rác bằng tay).
  "POST /api/pricing/hoa-hong/:id/doi": "hồ sơ",
  "POST /api/pricing/hoa-hong/:id/sua": "hồ sơ",
  "POST /api/pricing/muc-rieng/:id/doi": "hồ sơ",
  "POST /api/pricing/muc-rieng/:id/sua": "hồ sơ",
  // Task 6 Bước 1 — billing.
  "POST /api/tra-sau/han-muc": "hồ sơ",
  "POST /api/tra-sau/han-muc/:partyId/ngung": "hồ sơ", // lưới: hạn mức mở chặn lệnh Xoá; CSDL không chặn đóng hạn mức
  // «[mơ hồ]» lúc lập — quyết CỔNG (sổ việc hoãn Task 1 việc c): người thu do Kế toán / Toàn quyền chọn ở Thùng rác ⇒ 410 thay «Không tìm thấy người thu tiền»; người khác chỉ ghi
  // chính mình (mã rỗng, câu cũ). Lần thu là lệnh sổ tiền nhưng người thu MỚI là hồ sơ đã xoá là dòng mới trỏ bản ghi đã xoá (ADR-0164 Đ4), không phải sổ cũ chạy tiếp.
  "POST /api/orders/:id/payments": "hồ sơ",
  // Task 6 Bước 1 — dispatch: cổng sau ô quyền / phán quyết giao, trước trạng thái đơn và kiểm người nhận (kiểm người nhận báo «đã ngưng hoạt động» với mọi tài khoản ngưng).
  "PUT /api/orders/:id/handler": "tài khoản", // chỉ ghế không giữ quyền Đối tác (chọn từ danh sách người nhận nội bộ)
  "PUT /api/orders/:id/ban-hang": "tài khoản",
  "POST /api/dispatch/han-muc-tu-choi/dat-lai": "hồ sơ", // «[mơ hồ]» lúc lập — quyết CỔNG: chỉ Toàn quyền, 410 thay «không tìm thấy»
  // Task 6 Bước 1 — feedback. Hai mục «[mơ hồ]» (thêm / gỡ thành viên nhóm) quyết CỔNG: kế hoạch P2-2 «Để nguyên … tư cách thành viên nhóm hỗ trợ» ⇒ gỡ cũng là sửa bản ghi đã xoá.
  "PUT /api/feedback/admin/teams/:id/members/:staffId": "tài khoản",
  "DELETE /api/feedback/admin/teams/:id/members/:staffId": "tài khoản",
  "PATCH /api/feedback/:id": "tài khoản", // sổ việc hoãn Task 1 việc b: CSDL không chặn đổi người xử lý (chỉ chặn chèn phiếu) — cổng là lớp duy nhất
  "PATCH /api/feedback/:id/xu-ly": "tài khoản", // như trên; sau ô «giao việc cho người khác» của Trưởng nhóm
  // Task 6 Bước 1 — van-chuyen (ruling 1: bảng vc_* không có trigger hồ sơ đã xoá ⇒ cổng máy chủ là lớp DUY NHẤT; sổ việc hoãn «cổng máy chủ cho bảng vc_*»).
  "POST /api/van-chuyen/xe": "hồ sơ",
  "PUT /api/van-chuyen/xe/:id": "hồ sơ", // chủ hiện tại (xe đã ngừng của nhà xe đã xoá) và chủ mới
  "POST /api/van-chuyen/bang-gia": "hồ sơ",
  "POST /api/van-chuyen/bang-gia/:id/ket-thuc": "hồ sơ", // «[mơ hồ]» lúc lập — quyết CỔNG: dòng giá của nhà xe đã xoá để nguyên (khôi phục y nguyên), như tư cách nhóm hỗ trợ
  "POST /api/van-chuyen/chuyen": "hồ sơ",
  // Cổng trên tài xế MỚI gửi lên và (ruling 39, T2-A) trên nhà xe của mọi dòng chi phí mà lô sửa chuyến sẽ đảo (kể cả nhà xe CŨ).
  "PUT /api/van-chuyen/chuyen/:id": "hồ sơ",
  "POST /api/van-chuyen/chuyen/:id/phan-bo": "hồ sơ",
  // Task 6 Bước 1 — orders: cổng sau ô quyền và luật bên đặt theo ghế (Đối tác chỉ tới hồ sơ được phép), trước resolveBooker / kiểm người nhận và lô.
  "POST /api/orders": "cả hai", // bên đặt; người phụ trách chọn sẵn + Bán hàng được mời
  "PUT /api/orders/:id": "cả hai", // bên đặt gửi lên; Bán hàng được mời (lưu nháp không chọn người phụ trách — ghi chú lúc lập nhầm)
  "PUT /api/orders/:id/booker": "hồ sơ",
  "POST /api/orders/:id/thuong-mai/:serviceId": "hồ sơ",
  // «[mơ hồ]» lúc lập — ruling 10c: cổng trên mọi BÊN của đơn (COT_BEN_DON — đúng bộ cột của «đơn gắn với hồ sơ»); 410 của cổng đổi thành 409 «khôi phục hồ sơ trước», 503 giữ.
  "POST /api/orders/:id/khoi-phuc": "hồ sơ",
  // Ruling 32 (Task 6 phần 2): hai lệnh đặt giá chỉ chạy trên chuyến CHƯA XUẤT BẾN (chuyến đó chặn lệnh Xoá nhà xe / tài xế) — cổng là LƯỚI trên nhà xe và tài xế của chuyến PLANNED.
  "POST /api/van-chuyen/chuyen/:id/chi-phi/chup-lai": "hồ sơ",
  "POST /api/van-chuyen/chuyen/:id/chi-phi/gia-thoa-thuan": "hồ sơ",
  // Vòng sửa 1 Task 6 phần 2 (soát m1; ruling 25 «miễn chặn chỉ cho chuyến ĐÃ CHẠY»): điều chỉnh, đảo dòng gọi cổng trên nhà xe / tài xế của chuyến CHƯA chạy xong (lên kế hoạch, đang chạy —
  // lưới; đã huỷ — chặn thật); chuyến đã chạy xong (laChuyenDaChay) đi tiếp không cổng — lệnh sổ tiền vẫn chạy (ADR-0165 Đ3). Rời nhóm miễn (lý do CHI_PHI_CHUYEN cũ đã bỏ).
  // Giới hạn đã báo người điều phối: chuyến đã đổi sang xe công ty — nhà xe chịu chi phí là nhà xe CŨ, cổng theo chuyến không chạm nhà xe đó.
  "POST /api/van-chuyen/chuyen/:id/chi-phi/dieu-chinh": "hồ sơ",
  "POST /api/van-chuyen/chuyen/:id/chi-phi/dao": "hồ sơ",
  // Ruling 38 (T2-A — chủ chọn 2026-12-05): lệnh ghi dòng tiền MỚI mà bên trả / bên nhận (lấy đúng như hàm ghi — src/modules/billing/ben-dong-moi.ts) ở Thùng rác ⇒ 410; sau cổng quyền.
  "POST /api/ledger/adjustments": "hồ sơ",
  "POST /api/ledger/adjustment-requests/:requestId/approve": "hồ sơ",
  "POST /api/ledger/counterparty-receipts/:receiptId/confirm": "hồ sơ",
  "POST /api/ledger/company-receipts/:receiptId/confirm": "hồ sơ",
  "POST /api/orders/:id/khoan-nop/:nopId/xac-nhan": "hồ sơ",
  "POST /api/ledger/settlements": "hồ sơ",
  "POST /api/ledger/refunds": "hồ sơ",
  "POST /api/orders/:id/coc/chi": "hồ sơ",
  // Ruling 39 (T2-A, chặn nốt trước lệnh nhập).
  "POST /api/ledger/phan-dinh/:id/ghi": "hồ sơ", // bên chịu, bên chịu cũ khi đổi, người trả, người thu tiền lô Thay
  "POST /api/ledger/phan-dinh/:id/huy": "hồ sơ", // bên chịu hiện tại, người thu tiền mới
  "POST /api/orders/:id/coc/chuyen": "hồ sơ", // người cầm tiền
  "POST /api/ledger/receipt-replacements": "hồ sơ", // người thu tiền + «thu cho» của khoản cũ bị đảo; khoản mới
  "POST /api/van-chuyen/chuyen/:id/huy": "hồ sơ", // nhà xe của mọi dòng chi phí bị đảo
};

export const MIEN_GHI_HO_SO = {
  "POST /api/auth/login": DANG_NHAP,
  "POST /api/auth/quen-pin/dat-pin": DANG_NHAP, // ADR-0263: đặt PIN qua mã email — người chưa đăng nhập; tài khoản ở Thùng rác bị loại trong auth (cùng câu «mã không đúng»)
  "POST /api/auth/quen-pin/gui-ma": DANG_NHAP, // ADR-0263: gửi mã — tài khoản ở Thùng rác không nhận mã (cùng câu như email lạ)
  "POST /api/auth/mfa/email": DANG_NHAP,
  "POST /api/auth/mfa/enroll/confirm": DANG_NHAP,
  "POST /api/auth/mfa/enroll/start": DANG_NHAP,
  "POST /api/auth/mfa/verify": DANG_NHAP,
  "POST /api/auth/passkey/login": DANG_NHAP,
  "POST /api/dang-ky/phieu/dat-pin": KICH_HOAT,
  "POST /api/parties/phieu-xoa/:pid/thuc-hien": PHIEU_XOA_DLCN,
  "POST /api/parties/phieu-xoa/:pid/tu-choi": PHIEU_XOA_DLCN,
  "POST /api/parties/:id/merge/preview": CHI_DOC_CO_MA,
  // Ruling 38, 39 (T2-A): mười ba lệnh ghi dòng tiền mới sang «qua cổng» (DA_GAN_CONG_HO_SO). Hai lệnh phân định dưới đây CHỈ ghi bên chịu MỚI — đã xét `active` + trigger
  // bil_attribution_ruling_check (từ chối bên đã xoá); bên chịu cũ không nhận dòng nào.
  "POST /api/ledger/phan-dinh/:id/doi-ben-chiu": SO_TIEN,
  "POST /api/ledger/phan-dinh/:id/quyet": SO_TIEN,
  "POST /api/parties/:id/xoa": XOA,
  "POST /api/parties/:id/khoi-phuc": KHOI_PHUC,
  "POST /api/staff/:id/xoa": XOA,
  "POST /api/staff/:id/khoi-phuc": KHOI_PHUC,
  "POST /api/dang-ky/phieu/gui": MA_VAO_CONG_KHAI, // ruling 17 (Task 5 vòng 2): +1 trần miễn
  "POST /api/dang-ky/phieu/rut": RUT_CONG_KHAI, // ruling 19 (Task 5 vòng 3): +1 trần miễn
  // Ruling 25 (Task 6 phần 2): +4 trần miễn — rời «chưa gắn cổng». Ruling 32: −2 (lấy lại giá bảng, giá thoả thuận sang «qua cổng»). Vòng sửa 1 (soát m1): −2 (điều chỉnh, đảo dòng
  // sang «qua cổng» trên chuyến chưa chạy xong — DA_GAN_CONG_HO_SO).
};

/** @type {Record<string, { task: string; cong: string; ghiChu: string }>} */
export const CHUA_GAN_CONG_HO_SO = {
  // ---- Task 5 Bước 4: parties, staff, accounts, dang-ky, auth ----
  // Task 5 vòng 2: «Từ chối» ở hai bước gắn cổng làm LƯỚI (ruling 16); «Gửi» sang miễn (ruling 17). Vòng 3: «Rút» sang miễn (ruling 19). Task 5 không còn mục nào ở đây.
  // ---- Task 6 Bước 1: module khác ----
  // Task 6 phần 2 (ruling 25): bốn lệnh chi phí chuyến sang miễn (CHI_PHI_CHUYEN). Nhóm tạm RỖNG.
};

export const KHONG_CHAM_HO_SO = {
  "DELETE /api/account/passkeys/:id": TU_PHUC_VU,
  "DELETE /api/auth/xem-nhu-vai": TU_PHUC_VU,
  "POST /api/account/change-pin": TU_PHUC_VU,
  "POST /api/account/dung-thu-vai": TU_PHUC_VU,
  "POST /api/account/mfa/email/confirm": TU_PHUC_VU,
  "POST /api/account/mfa/email/start": TU_PHUC_VU,
  "POST /api/account/email-dang-nhap/gui-ma": TU_PHUC_VU, // ADR-0259
  "POST /api/account/email-dang-nhap/xac-nhan": TU_PHUC_VU, // ADR-0259
  "POST /api/account/mfa/recovery/regenerate": TU_PHUC_VU,
  "POST /api/account/mfa/remove": TU_PHUC_VU,
  "POST /api/account/mfa/totp/confirm": TU_PHUC_VU,
  "POST /api/account/mfa/totp/start": TU_PHUC_VU,
  "POST /api/account/mfa/trusted/:id/forget": TU_PHUC_VU,
  "POST /api/account/mfa/trusted/forget-all": TU_PHUC_VU,
  "POST /api/account/passkeys": TU_PHUC_VU,
  "POST /api/account/passkeys/options": TU_PHUC_VU,
  "POST /api/account/passkeys/remove-all": TU_PHUC_VU,
  "POST /api/account/pin-by-passkey": TU_PHUC_VU,
  "POST /api/account/pin-by-passkey/options": TU_PHUC_VU,
  "POST /api/account/thong-bao/:id/da-hieu": TU_PHUC_VU,
  "POST /api/account/thong-bao/da-doc": TU_PHUC_VU,
  "POST /api/account/thong-bao/may": TU_PHUC_VU,
  "POST /api/account/thong-bao/may/huy": TU_PHUC_VU,
  "POST /api/auth/logout": TU_PHUC_VU,
  "POST /api/auth/xem-nhu-vai": TU_PHUC_VU,
  "POST /api/parties/cua-toi/dong-y": TU_PHUC_VU,
  "POST /api/parties/cua-toi/phieu": TU_PHUC_VU,
  "POST /api/parties/cua-toi/phieu-xoa": TU_PHUC_VU,
  "POST /api/parties/cua-toi/phieu-xoa/:pid/rut": TU_PHUC_VU,
  "POST /api/parties/cua-toi/phieu/:pid/rut": TU_PHUC_VU,
  "POST /api/tro-ly/hoi": TU_PHUC_VU,
  "POST /api/van-chuyen/ban": TU_PHUC_VU,
  "POST /api/van-chuyen/ban/:id/rut": TU_PHUC_VU,
  "PUT /api/account/thanh-duoi": TU_PHUC_VU,
  "PUT /api/staff/quyen-xoa-theo-vai": CONG_TAC_VAI,
  "POST /api/sessions/:id/revoke": PHIEN,
  "POST /api/auth/passkey/options": THU_THACH_FACE_ID,
  "POST /api/parties": TAO_HO_SO,
  "POST /api/dang-ky/ma": PHIEU_DANG_KY_CUA_TOI,
  "POST /api/dang-ky/phieu/tep": PHIEU_DANG_KY_CUA_TOI,
  "POST /api/dang-ky/xac-nhan": PHIEU_DANG_KY_CUA_TOI,
  "POST /api/dang-ky/phien/thoat": PHIEU_DANG_KY_CUA_TOI, // đăng xuất khỏi phiếu đăng ký: chỉ xoá cookie, không đọc, không ghi
  "PUT /api/dang-ky/phieu": PHIEU_DANG_KY_CUA_TOI,
  "POST /api/dang-ky/phieu/:id/bo-sung": PHIEU_DANG_KY,
  "POST /api/dang-ky/phieu/:id/gui-lai-thu": PHIEU_DANG_KY,
  "POST /api/dang-ky/phieu/:id/sua-thay": PHIEU_DANG_KY, // ADR-0264 Đ1: chỉ thêm bản khai mới của phiếu Chờ xác minh — không nhận mã hồ sơ / tài khoản (kết luận Danh bạ ghi ở «Đạt»)
  "POST /api/dang-ky/phieu/:id/xoa": PHIEU_DANG_KY_THUNG_RAC,
  "POST /api/dang-ky/phieu/:id/khoi-phuc": PHIEU_DANG_KY_THUNG_RAC,
  "POST /api/dang-ky/phieu/:id/ket-luan": PHIEU_DANG_KY,
  "POST /api/dang-ky/phieu/:id/tra-ve-xac-minh": PHIEU_DANG_KY,
  "POST /api/dang-ky/phieu/:id/xem-so": PHIEU_DANG_KY,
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
  "POST /api/catalog/:code/xoa": CAI_DAT, // ADR-0238 Phần 3 Task 2: Xoá / Khôi phục dịch vụ — không ghi dòng nào trỏ hồ sơ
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
  "POST /api/dang-ky/chinh-sach": CAI_DAT,
  "POST /api/dang-ky/noi-dung-gioi-thieu": CAI_DAT, // ADR-0262: chữ trang giới thiệu, không hồ sơ / tài khoản nào
  "POST /api/dispatch/han-muc-tu-choi/chinh-sach": CAI_DAT,
  "POST /api/kenh-thu-doi-tac": CAI_DAT,
  "POST /api/moc-so-luong-a": CAI_DAT,
  "POST /api/location-zones": CAI_DAT,
  "POST /api/diem-den": CAI_DAT, // ADR-0253 Đ1
  "POST /api/locations": CAI_DAT,
  "POST /api/parties/chinh-sach-rieng-tu": CAI_DAT,
  "POST /api/parties/document-types": CAI_DAT,
  "POST /api/parties/license-classes": CAI_DAT,
  "POST /api/pricing/cap-mac-dinh": CAI_DAT,
  "POST /api/pricing/chuong-trinh-phi-don/:id/ket-thuc": CAI_DAT,
  "POST /api/pricing/giam-phi-don": CAI_DAT,
  "POST /api/pricing/giam-phi-don/:id/ket-thuc": CAI_DAT,
  "POST /api/pricing/gioi-han-nhap": CAI_DAT,
  "POST /api/pricing/hoa-hong/:id/khoi-phuc": CAI_DAT,
  "POST /api/pricing/hoa-hong/:id/xoa": CAI_DAT, // ADR-0238 Phần 3 Task 3: Xoá / Khôi phục mức — không ghi dòng nào trỏ hồ sơ (dòng mức giữ nguyên)
  "POST /api/pricing/loai-doi-tac": CAI_DAT,
  "POST /api/pricing/loai-doi-tac/:code/bat": CAI_DAT,
  "POST /api/pricing/loai-doi-tac/:code/khoi-phuc": CAI_DAT,
  "POST /api/pricing/loai-doi-tac/:code/tat": CAI_DAT,
  "POST /api/pricing/loai-doi-tac/:code/xoa": CAI_DAT, // ADR-0238 Phần 3 Task 3: Xoá / Khôi phục vai trò — không ghi dòng nào trỏ hồ sơ
  "POST /api/pricing/luat-ban": CAI_DAT,
  "POST /api/pricing/luat-ban/:id/ket-thuc": CAI_DAT,
  "POST /api/pricing/muc-ta": CAI_DAT,
  "POST /api/pricing/muc-ta/:code/bat": CAI_DAT,
  "POST /api/pricing/muc-ta/:code/dong": CAI_DAT,
  "POST /api/pricing/muc-ta/:code/khoi-phuc": CAI_DAT,
  "POST /api/pricing/muc-ta/:code/tat": CAI_DAT,
  "POST /api/pricing/muc-ta/:code/xoa": CAI_DAT, // ADR-0238 Phần 3 Task 3: Xoá / Khôi phục cấp — không ghi dòng nào trỏ hồ sơ
  "POST /api/pricing/muc-ta/gan": CAI_DAT,
  "POST /api/pricing/muc-ta/gan/:id/doi": CAI_DAT,
  "POST /api/pricing/muc-ta/gan/:id/ket-thuc": CAI_DAT,
  "POST /api/pricing/muc-ta/gan/:id/sua": CAI_DAT,
  "POST /api/pricing/phi-don": CAI_DAT,
  "POST /api/pricing/phi-don/:id/ket-thuc": CAI_DAT,
  "POST /api/pricing/phi-don/bat-dau-ap": CAI_DAT,
  "POST /api/tra-luc-checkin/dich-vu": CAI_DAT,
  "POST /api/tra-luc-checkin/dich-vu/go": CAI_DAT,
  "POST /api/tra-sau/dich-vu": CAI_DAT,
  "POST /api/tra-sau/dich-vu/go": CAI_DAT,
  "POST /api/tra-sau/muc-toi-da": CAI_DAT,
  "POST /api/tra-sau/chinh-sach-duyet": CAI_DAT, // ADR-0273 Đ2: cài đặt chung, không nhận hồ sơ / tài khoản nào
  "POST /api/tro-ly/cai-dat": CAI_DAT,
  "POST /api/tro-ly/loi-dan": CAI_DAT,
  "POST /api/tro-ly/ngu-canh": CAI_DAT,
  "POST /api/tro-ly/thu": CAI_DAT,
  "POST /api/tro-ly/thu-khoa": CAI_DAT,
  "POST /api/tro-ly/vai": CAI_DAT,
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
  "PUT /api/catalog/:code/anh": CAI_DAT,
  "PUT /api/catalog/:code/chi-tiet": CAI_DAT,
  "PUT /api/catalog/:code/dac-diem/:attr": CAI_DAT,
  "PUT /api/catalog/:code/ngung-ban": CAI_DAT,
  "PUT /api/catalog/:code/transfer-rule": CAI_DAT,
  "PUT /api/catalog/group-assignments": CAI_DAT,
  "PUT /api/catalog/groups/:code/dac-diem/:attr": CAI_DAT,
  "PUT /api/giao-dien": CAI_DAT,
  "PUT /api/location-zones/:code": CAI_DAT,
  "PUT /api/diem-den/:ma": CAI_DAT, // ADR-0253 Đ1
  "PUT /api/locations/:id": CAI_DAT,
  // ADR-0247 (gói NỀN): Xoá / Khôi phục địa điểm theo mã địa điểm — thân chỉ có lý do, không nhận hồ sơ / tài khoản nào; vai của hồ sơ gắn địa điểm CHẶN lệnh Xoá, không bị sửa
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
  "PUT /api/parties/document-types/:code": CAI_DAT,
  "PUT /api/parties/license-classes/:code": CAI_DAT,
  "PUT /api/sessions/policy": CAI_DAT,
  "PUT /api/tra-sau/goi-y/:cap": CAI_DAT,
  "PUT /api/tro-ly/bo-nao": CAI_DAT,
  "PUT /api/tro-ly/ngu-canh/:id": CAI_DAT,
  "PUT /api/van-chuyen/co-xe/:code": CAI_DAT,
  "PUT /api/van-chuyen/loai-giay-to-xe/:code": CAI_DAT,
  "PUT /api/van-chuyen/ly-do/:code": CAI_DAT,
  "PUT /api/van-chuyen/tuyen/:code": CAI_DAT,
  "PUT /api/ve/cai-dat": CAI_DAT,
  "POST /api/pricing/cung-ung/:id/dong": DONG_THOA_THUAN,
  "POST /api/pricing/hoa-hong/:id/dong": DONG_THOA_THUAN,
  "POST /api/pricing/muc-rieng/:id/ket-thuc": DONG_THOA_THUAN,
  "POST /api/anh-ban-giao/cho-xoa/chay-lai": DON_KHO,
  "POST /api/feedback/tep-cho-xoa/chay-lai": DON_KHO,
  "POST /api/ledger/bien-lai-cho-xoa/chay-lai": DON_KHO,
  "POST /api/parties/phieu-xoa/chay-lai": DON_KHO,
  "POST /api/parties/tep-cho-xoa/chay-lai": DON_KHO,
  "POST /api/sessions/an-danh-cu": DON_KHO,
  "POST /api/auth/session-ended": CHI_DOC,
  "POST /api/ledger/balances": CHI_DOC,
  "POST /api/xoa-han": "ADR-0291: xoá hẳn bản ghi đang ở Thùng rác — chỉ bớt dòng và ghi rỗng, không trỏ thêm hồ sơ nào; mã trong thân, bản ghi khác bị bỏ qua",
  "POST /api/xoa-han/xem-truoc": CHI_DOC, // ADR-0291
  "POST /api/orders/xoa-han/xem-truoc": CHI_DOC, // ADR-0288: chỉ đọc
  "POST /api/orders/can-thu": CHI_DOC, // ADR-0284 Đ6: số cần thu theo mã đơn, không ghi dòng nào
  "POST /api/orders/tinh-thu-ho": CHI_DOC, // ADR-0284 Đ4: không ghi dòng nào; bên đặt trong thân chỉ để biết đơn theo luật sổ nào
  "POST /api/orders/tinh-thu": CHI_DOC, // ADR-0243 Đ1: không ghi dòng nào; tư cách trong thân chỉ chọn trong danh sách tư cách hiện có (liên kết đang mở chặn Xoá tổ chức)
  "PATCH /api/feedback/admin/teams/:id": PHIEU_HO_TRO,
  "POST /api/feedback": PHIEU_HO_TRO,
  "POST /api/feedback/:id/claim": PHIEU_HO_TRO,
  "POST /api/feedback/:id/messages": PHIEU_HO_TRO,
  "POST /api/feedback/:id/tep/:tid/go": PHIEU_HO_TRO,
  "POST /api/feedback/:id/transfer": PHIEU_HO_TRO,
  "POST /api/feedback/admin/teams": PHIEU_HO_TRO,
  "POST /api/thong-bao": THONG_BAO,
  "POST /api/thong-bao/:id/thu-hoi": THONG_BAO,
  "POST /api/anh-ban-giao/anh/:anhId/an": TREN_DON,
  "POST /api/anh-ban-giao/anh/:anhId/xoa": TREN_DON,
  "POST /api/anh-ban-giao/don/:orderId": TREN_DON,
  "POST /api/orders/:id/ban-hang/nhan": TREN_DON,
  "POST /api/orders/:id/ban-hang/tu-choi": TREN_DON,
  "POST /api/orders/:id/cancel-reason": TREN_DON,
  "POST /api/orders/:id/chup-bu": TREN_DON,
  "POST /api/orders/:id/completed": TREN_DON,
  "POST /api/orders/:id/delivered": TREN_DON,
  "POST /api/orders/:id/gui-don": TREN_DON,
  "POST /api/orders/:id/gui-quan-ly": TREN_DON,
  "POST /api/orders/:id/gui-xac-nhan": TREN_DON,
  "POST /api/orders/:id/handler-cancel": TREN_DON,
  "POST /api/orders/:id/handler-money-edit": TREN_DON,
  "POST /api/orders/:id/handler-refuse": TREN_DON,
  "POST /api/orders/:id/legs": TREN_DON,
  "POST /api/orders/:id/legs/:legId/close": TREN_DON,
  "POST /api/orders/:id/legs/:legId/replace": TREN_DON,
  "POST /api/orders/:id/legs/:legId/short-notice": TREN_DON,
  "POST /api/orders/:id/money-edit": TREN_DON,
  "POST /api/orders/:id/passengers": TREN_DON,
  "POST /api/orders/:id/quyet-dinh": TREN_DON,
  "POST /api/orders/:id/rut-gui-quan-ly": TREN_DON,
  "POST /api/orders/:id/rut-xac-nhan": TREN_DON,
  "POST /api/orders/:id/status": TREN_DON,
  "POST /api/orders/:id/tra-lai": TREN_DON,
  "POST /api/tra-sau/don/:id/an-han": TREN_DON,
  "POST /api/tra-sau/don/:id/duyet": TREN_DON, // ADR-0273: lệnh trên đơn — bên đặt lấy từ chính đơn, không từ thân / đường dẫn; hồ sơ đã xoá không còn đơn sống (điều kiện Xoá)
  "POST /api/van-chuyen/chang/:legId/bo-danh-dau-goi-bao": TREN_DON,
  "POST /api/van-chuyen/chang/:legId/da-goi-bao": TREN_DON,
  "POST /api/ve/cap": TREN_DON,
  "POST /api/ve/duong-dan": TREN_DON,
  "POST /api/ve/duong-dan/:id/thu-hoi": TREN_DON,
  "POST /api/ve/giao": TREN_DON,
  "PUT /api/orders/:id/legs/:legId": TREN_DON,
  "PUT /api/orders/:id/tien-khach": TREN_DON,
  "PUT /api/orders/:id/trip": TREN_DON,
  "POST /api/orders/:id/xoa": XOA_DON,
  "POST /api/orders/xoa-han": XOA_DON, // ADR-0288: xoá hẳn đơn đang ở Thùng rác — chỉ bớt dòng, không trỏ thêm hồ sơ / cấu hình
  "POST /api/van-chuyen/chuyen/:id/cap-nhat-diem": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/cap-nhat-khach": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/cho-chay-thieu-giay": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/cuu-ho": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/diem/:sid/da-toi": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/doi": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/ket-thuc": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/ket-thuc-gian-doan": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/phan-bo/:aid/bao-huy": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/phan-bo/:aid/dieu-chinh": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/phan-bo/:aid/don": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/phan-bo/:aid/khach-huy": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/phan-bo/:aid/tra": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/phan-bo/:aid/vang": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/rut": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/them-diem": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/thu-hoi-xuat-ben": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/thu-tu": CHUYEN,
  "POST /api/van-chuyen/chuyen/:id/xuat-ben": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/de-nghi": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/diem/:sid/da-toi": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/hanh-khach": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/ket-thuc": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/ket-thuc-gian-doan": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/phan-bo/:aid/don": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/phan-bo/:aid/khach-huy": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/phan-bo/:aid/tra": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/phan-bo/:aid/vang": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/thu-tu": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/tu-choi": CHUYEN,
  "POST /api/van-chuyen/cuoc-cua-toi/:id/xuat-ben": CHUYEN,
  "POST /api/van-chuyen/de-nghi/:rid/bac": CHUYEN,
  "POST /api/van-chuyen/de-nghi/:rid/duyet": CHUYEN,
  "POST /api/van-chuyen/de-nghi/:rid/khong-nhan": CHUYEN,
  "POST /api/van-chuyen/de-nghi/:rid/nhan": CHUYEN,
  "POST /api/van-chuyen/de-nghi/:rid/rut": CHUYEN,
  "POST /api/van-chuyen/xe/:id/ban": XE,
  "POST /api/van-chuyen/xe/:id/ban/:bid/rut": XE,
  "POST /api/van-chuyen/xe/:id/giay-to": XE,
  "POST /api/van-chuyen/xe/:id/giay-to/:did/gia-han": XE,
  "POST /api/van-chuyen/xe/:id/giay-to/:did/sua-sai": XE,
  // ADR-0247 (gói NỀN): Xoá / Khôi phục xe, giấy tờ xe theo mã xe / mã dòng — thân chỉ có lý do, không nhận hồ sơ; không đổi chủ xe (xe của nhà xe đã xoá: gói Vận chuyển quyết có
  // gắn thêm cổng hồ sơ theo chủ xe như PUT /api/van-chuyen/xe/:id hay không — gắn thì chuyển dòng sang DA_GAN_CONG_HO_SO)
  "POST /api/van-chuyen/xe/:id/giay-to/:did/khoi-phuc": XE,
  "POST /api/van-chuyen/xe/:id/giay-to/:did/xoa": XE,
  "POST /api/van-chuyen/xe/:id/khoi-phuc": XE,
  "POST /api/van-chuyen/xe/:id/xoa": XE,
  "POST /api/ve/huy-ve": VE,
  "POST /api/ve/lo": VE,
  "POST /api/ve/lo-da-huy/:veId/mo": VE,
  "POST /api/ve/lo/:id/bo": VE,
  "POST /api/ve/lo/:id/sua-ma-tour": VE,
  "POST /api/ve/lo/:id/ve": VE,
  "POST /api/ve/lo/:id/xac-nhan": VE,
  "POST /api/ve/quet": VE,
  "POST /api/ve/quet/:id/bo": VE,
  "POST /api/ledger/ky/:period/khoa": KHOA_KY,
  // Đợt sửa cuối Task 7b mục 13 (soát Task 4 Bước 2, nhỏ 5): rời nhóm miễn — không nhận mã hồ sơ / tài khoản (TRAN_MIEN_HO_SO 45 → 26).
  "POST /api/parties/anh-can-xoa/xoa": XOA_ANH_HET_GIU,
  "POST /api/ledger/adjustment-requests/:requestId/reject": SO_TIEN_THEO_DONG,
  "POST /api/ledger/adjustment-requests/:requestId/withdraw": SO_TIEN_THEO_DONG,
  "POST /api/ledger/phan-dinh": SO_TIEN_THEO_DONG, // đề nghị phân định: thân chỉ mã đơn, số tiền, lý do — bên chịu chọn ở bước «quyết» (miễn)
  "POST /api/ledger/phan-dinh-cua-toi/:id/phan-hoi": SO_TIEN_THEO_DONG,
  "POST /api/ledger/tu-ghi/:auditId/da-soat": SO_TIEN_THEO_DONG,
  "POST /api/orders/:id/coc/duyet": SO_TIEN_THEO_DONG,
  "POST /api/orders/:id/coc/duyet/:duyetId/huy": SO_TIEN_THEO_DONG,
  "POST /api/orders/:id/coc/hoan-ngoai": SO_TIEN_THEO_DONG,
  "POST /api/orders/:id/coc/hoan-ngoai/:ghiId/xac-nhan": SO_TIEN_THEO_DONG,
  "POST /api/orders/:id/khoan-nop": SO_TIEN_THEO_DONG,
  "POST /api/orders/:id/khoan-nop-thay": SO_TIEN_THEO_DONG, // ADR-0246 Đ3: theo tiền lệ …/khoan-nop — người nộp lấy từ bên đặt của ĐƠN, không từ thân / đường dẫn
  "POST /api/orders/:id/khoan-nop/:nopId/bien-lai/go": SO_TIEN_THEO_DONG,
  "POST /api/orders/:id/khoan-nop/:nopId/tu-choi": SO_TIEN_THEO_DONG,
  "POST /api/orders/:id/nhap-ke-toan": SO_TIEN_THEO_DONG,
  "POST /api/orders/:id/payments/:receiptId/bien-lai/go": SO_TIEN_THEO_DONG,
};
