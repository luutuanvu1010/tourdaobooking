// XẾP NHÓM MỌI ROUTE GHI theo cổng CẤU HÌNH đã xoá — dịch vụ, vai trò (loại đối tác), cấp độ đại lý, mức hoa hồng (ADR-0238 Phần 3, Task 4 Bước 2; ADR-0238 Đ1; ADR-0164 Đ4;
// Hiến chương 5.1 — lớp máy chủ đi đôi trigger 0199). Ruling 1, 4 của sổ điều phối docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-3-thi-cong-nhat-ky.md. Khuôn
// tests/audit/thung-rac-ho-so-ghi-ds.mjs của Phần 2. Dùng ở src/thung-rac-cau-hinh-ghi.test.ts.
//
// MỖI route POST / PUT / PATCH / DELETE đã đăng ký thuộc ĐÚNG MỘT nhóm:
//   «qua cổng»      — thân handler GỌI `chanGhiCauHinhDaXoa("<loại>", …)` và DÙNG kết quả (bộ bắt viTriCongDaDung của tests/audit/gom-route.mjs). Bảng sống DA_GAN_CONG_CAU_HINH kê TẬP
//                     loại mỗi route phải gọi — tập chữ loại (đối số đầu, phải là chuỗi viết sẵn) của thân PHẢI BẰNG tập ở bảng.
//   «không chạm»    — KHONG_CHAM_CAU_HINH: route KHÔNG THỂ ghi dòng mới trỏ cấu hình đã xoá, kể cả khi mã lấy GIÁN TIẾP (dịch vụ từ đơn / form / lô, cấp từ hồ sơ, mức chọn theo ngày —
//                     ruling 4, khuôn ruling 35 Phần 2): không nhận mã trong thân là CHƯA đủ. Mỗi mục một lý do.
//   «miễn»          — MIEN_GHI_CAU_HINH: route nhận / chọn cấu hình nhưng được chạy tiếp, hoặc từ chối bằng đường khác đã quyết (đường tính tiền của đơn đã có — miễn có tên ruling 4;
//                     route công khai / lập đơn coi mã đã xoá như mã không có — ruling 2; chính lệnh Xoá / Khôi phục). CHỈ CO LẠI (TRAN_MIEN_CAU_HINH).
//   «chưa gắn cổng» — CHUA_GAN_CONG_CAU_HINH, nhóm TẠM: rỗng (trần 0) — route sót cổng thì GẮN CỔNG (bài đỏ trước), không xếp miễn cho tiện.
// Route chưa xếp, xếp hai nhóm, hay mục không còn route ⇒ đỏ. Đường dẫn mang mã cấu hình (MANG_MA_CAU_HINH) KHÔNG được ở «không chạm».
//
// GIỚI HẠN: xếp «không chạm» / «miễn» dựa vào người xếp ĐỌC thân handler và hàm nó gọi; máy chỉ chặn đường dẫn mang mã. Lời gọi cổng trong hàm thân route gọi tới không được thấy —
// trừ khi thân route truyền cổng vào bằng hàm mũi tên (dang-ky: `(...ma) => ctx.chanGhiCauHinhDaXoa("loai_doi_tac", ...ma)` — bộ bắt nhận lời gọi đó).

// ---- Lý do «không chạm» ----------------------------------------------------------------------------------------------------------------------------------------
const TAI_KHOAN = "tài khoản, đăng nhập, phiên, Face ID, lớp hai, thông báo của chính người gọi hoặc của một tài khoản — không nhận, không chọn dịch vụ / vai trò / cấp / mức";
const VAI_TAI_KHOAN = "vai TÀI KHOẢN thuộc tập cố định nhóm nội bộ (RoleCode) — mã vai trò do Kế toán thêm (LD_…) không thuộc tập nên lệnh trả 400; hồ sơ gắn tài khoản không nhận vai đối tác qua route này";
const NOI_BO = "phiếu hỗ trợ, giao diện, địa điểm, bảo trì, tin thông báo, trợ lý — không nhận, không chọn cấu hình bán hàng (dịch vụ, vai trò, cấp, mức)";
const DIEU_PHOI = "điều phối chuyến, xe, tài xế, người phụ trách, Bán hàng phụ trách, ảnh bàn giao — không nhận, không chọn cấu hình bán hàng; dsp_assignment.role_type_code luôn NULL (khảo sát câu ghi đầu 0199, Task 3)";
const SO_TIEN = "sổ tiền theo dòng / phiếu / đơn có sẵn — số tiền lấy từ bản chụp của đơn và dòng sổ (ADR-0165 Đ3), không nhận, không chọn cấu hình bán hàng";
const TRA_SAU_CHUNG = "hạn mức Trả sau, mức tối đa, kênh thu, khoá kỳ — theo hồ sơ / kỳ, không nhận, không chọn cấu hình bán hàng (số gợi ý theo cấp chỉ được ĐỌC để điền sẵn — ADR-0172 Đ2)";
const HO_SO = "hồ sơ, liên hệ, giấy tờ, quan hệ, tổ chức, phiếu tự khai / xoá dữ liệu cá nhân — không nhận mã vai trò / cấp; lô gộp chỉ chép vai đang mở (conMo) mà vai trò đã xoá không còn dòng mở (ruling 10)";
const HAU_KIEM = "kết luận hậu kiểm tài khoản do máy mở (ADR-0257 Đ4.2): chỉ mã phiếu và mã lý do của danh sách đóng (không phải cấu hình có Thùng rác) — không nhận mã vai trò, cấp, dịch vụ hay cấu hình nào";
const DANG_KY_VAN_PHONG = "bước xác minh / duyệt phiếu không nhận mã vai trò (kết luận, đạt, xem số, bổ sung, từ chối, trả về, gửi lại) — vai xin của phiếu đang chờ chặn Xoá vai trò (ld_phieu_dang_ky); bước duyệt chọn vai thì qua cổng";
const DANG_KY_CUA_TOI = "phiếu của CHÍNH người đăng ký (cookie đăng ký): xin mã, xác nhận email, tệp, rút, đặt PIN — không nhận mã vai trò (vai lưu ở PUT /api/dang-ky/phieu, kiểm bằng loaiMoHienTai)";
const DON_KHONG_TINH = "lệnh trên ĐƠN không chọn cấu hình (trạng thái, hành khách, gửi / rút, lý do huỷ, giao xong, đóng chặng) — mã dịch vụ / mức của dòng đơn là bản chụp, không tra lại danh mục / bảng mức";
const VE = "kho vé, sổ vé theo mã vé / lô / đơn (giao, cấp, huỷ, quét, đường dẫn, bỏ lô, cài đặt) — đơn còn cần vé (chưa giao xong) chặn Xoá dịch vụ (dv_don_chua_xong) nên không cấp vé cho dịch vụ đã xoá; vé thuộc sổ vé (ADR-0164 Đ2)";
const TAO_MOI = "tạo cấu hình MỚI (vai trò, cấp, nhóm, đặc điểm) hoặc đổi cài đặt chung — không trỏ bản ghi đã xoá; tên trùng bản ghi đã xoá ⇒ 409 câu có sẵn (Trọng tâm 5)";
const DONG_DONG = "đóng / kết thúc / gỡ một dòng theo mã dòng (rút ngắn, không thêm dòng mới); dòng con còn hiệu lực hoặc sắp áp chặn lệnh Xoá cấu hình nó trỏ tới (điều kiện Xoá) nên dòng còn đóng được không trỏ cấu hình đã xoá (Task 2 quyết định 11, Task 3 quyết định 17)";
// ADR-0247 (gói NỀN, 2026-12-08). Tám lệnh Xoá / Khôi phục của năm loại mới xếp «không chạm» — KHÔNG xếp «miễn» như lệnh Xoá của bốn loại cấu hình: trần miễn chỉ co lại (bài ghim ≤ 25),
// và với BỐN loại cấu hình bán hàng thì các lệnh này đúng là không chạm. Hệ quả phải biết: MANG_MA_CAU_HINH CHƯA phủ đường dẫn mang mã xe / giấy tờ / địa điểm, nên bài này CHƯA ép các route
// cũ nhận xe, giấy tờ, địa điểm phải qua cổng — danh sách route cần gắn `chanGhiCauHinhDaXoa("<loại mới>", …)` nằm ở mục «Tên đã chốt» của kế hoạch 2026-12-08; gói nào gắn cổng thì chuyển
// dòng của route đó từ KHONG_CHAM_CAU_HINH sang DA_GAN_CONG_CAU_HINH (loại mới đã có ở LOAI_CONG_CAU_HINH).
const XOA_VAN_HANH = "chính lệnh Xoá / Khôi phục xe, giấy tờ xe, giấy tờ của hồ sơ, địa điểm (ADR-0247): theo mã của chính bản ghi, thân chỉ có lý do — không nhận, không chọn dịch vụ / vai trò / cấp / mức; lô chỉ ghi bước «về nghỉ» của bản ghi đó, bảng dấu của loại đó và nhật ký (bản ghi đã xoá ⇒ 409 da_xoa hoặc đóng dòng dấu), không thêm dòng nào trỏ một bản ghi đã xoá khác (giấy tờ của xe / hồ sơ đã xoá bị trigger 0203 và cổng chặn)";
// ADR-0267 bản một (2026-12-12). Mười lệnh Xoá / Khôi phục của năm loại mới xếp «không chạm» theo đúng khuôn XOA_VAN_HANH (trần «miễn» chỉ co lại).
const XOA_BAN_MOT = "chính lệnh Xoá / Khôi phục chuyến xe, điểm đến, khu vực địa điểm, nhóm dịch vụ, đặc điểm dịch vụ (ADR-0267 bản một): theo mã của chính bản ghi, thân chỉ có lý do — không nhận, không chọn bản ghi nào khác; lô chỉ ghi bước «về nghỉ» của bản ghi đó (chuyến xe: không sửa gì), bảng dấu và nhật ký; bản ghi đã ở dữ liệu đã xoá ⇒ 409 da_xoa của chính lệnh";
const CHI_DOC_TINH_THU = "route POST chỉ ĐỌC (ADR-0243 Đ1: tính thử hoa hồng) — không ghi dòng nào (bài tĩnh «hàng rào: thân route tính thử…» và ca (g) đếm dòng mọi bảng ở src/modules/orders/tinh-thu-route.test.ts) nên không thể ghi dòng trỏ cấu hình đã xoá; mã dịch vụ ở thân bị chặn HAI lớp như lệnh lập đơn: validationContext (danhMucConSong) bỏ dịch vụ đã xoá khỏi danh mục, và validateService từ chối dịch vụ đang ẩn bằng đúng câu của mã không có (dịch vụ đã xoá luôn đã ngừng bán) — bỏ một lớp thì lớp kia vẫn chặn, bài chạy thật không bắt được việc bỏ một lớp";

// ---- Lý do «miễn» ------------------------------------------------------------------------------------------------------------------------------------------------
const XOA_CH = "chính lệnh Xoá cấu hình (ADR-0164 Đ4, ADR-0238 Đ3) — cổng riêng: bản ghi đã ở Thùng rác ⇒ 409 da_xoa (không 410), còn vướng ⇒ 409 nêu từng điều";
const KHOI_PHUC_CH = "chính lệnh Khôi phục cấu hình (ADR-0164 Đ4, Đ5; ADR-0238 Đ6) — chỉ chạy được trên bản ghi đang ở Thùng rác, chỉ Toàn quyền";
const DONG_BO = "đồng bộ Google Sheet (P3-1: Sheet vẫn quyết giá của dịch vụ đã xoá; tiêu chí 9) — cập nhật catalog_item của dịch vụ đã xoá là đúng; câu chèn giá gốc phí đưa đón cùng lô miễn ở 0199";
const TINH_TIEN_DON = "đường tính tiền / bản chụp của ĐƠN ĐÃ CÓ (ruling 4: miễn có tên) — xác nhận, đổi bên đặt, chụp bù, ghi mức tay, sửa tiền / chặng / chuyến chọn mức, cấp, phí theo hôm nay hay ngày xác nhận; mức đã xoá luôn hết hạn / đã huỷ, cấp đã xoá không còn gắn (điều kiện Xoá), đơn chờ chụp bù chặn Xoá mức (ruling 6, 18)";
const DON_NHAN_MA = "lập / sửa đơn NHẬN mã dịch vụ: validationContext dùng danhMucConSong — dịch vụ đã xoá trả đúng câu «đã ngừng bán hoặc không còn trong danh mục» như mã không có (ruling 2: Đối tác không dò được; Task 2 quyết định 11); nháp cũ giữ bản chụp — bài chạy thật so từng byte";
const DANG_KY_CONG_KHAI = "route CÔNG KHAI của người đăng ký nhận mã vai: chỉ nhận vai đang mở VÀ đang bật (loaiMoHienTai) — vai trò đã xoá (luôn đã tắt, đã gỡ khỏi danh sách mở) đi đúng đường của mã không có, không 410 (ruling 2; khuôn ruling 17 Phần 2)";
const KICH_HOAT_LO = "kích hoạt lô vé cũ (Task 1 quyết định 6): không thêm dòng trỏ dịch vụ — vé đã nằm trong lô; sổ vé (ADR-0164 Đ2)";

/**
 * ADR-0247 (người điều phối, 2026-12-08): đường dẫn mang mã xe, giấy tờ, địa điểm. Route ghi có đường dẫn khớp KHÔNG được ở «không chạm», trừ đúng tám lệnh
 * Xoá / Khôi phục ở LENH_XOA_VAN_HANH. Luật này đứng RIÊNG, không đụng MANG_MA_CAU_HINH và trần «miễn» (chỉ siết thêm, không nới gì). GIỚI HẠN: route nhận mã xe / địa điểm
 * trong THÂN (tạo, sửa chuyến; thêm điểm; vai gắn địa điểm; chặng của đơn) máy không thấy — dựa vào người soát và trigger của migration 0203.
 */
export const MANG_MA_VAN_HANH = /^\/api\/van-chuyen\/xe\/:id\b|^\/api\/locations\/:id\b|^\/api\/parties\/:id\/documents\/:did\b/;
/** Đúng tám lệnh Xoá / Khôi phục của năm loại mới — CHỈ CO LẠI. */
export const LENH_XOA_VAN_HANH = [
  "POST /api/locations/:id/khoi-phuc",
  "POST /api/locations/:id/xoa",
  "POST /api/parties/:id/documents/:did/khoi-phuc",
  "POST /api/parties/:id/documents/:did/xoa",
  "POST /api/van-chuyen/xe/:id/giay-to/:did/khoi-phuc",
  "POST /api/van-chuyen/xe/:id/giay-to/:did/xoa",
  "POST /api/van-chuyen/xe/:id/khoi-phuc",
  "POST /api/van-chuyen/xe/:id/xoa",
];

/**
 * ADR-0267 bản một (kế hoạch 2026-12-11 Task 1; khuôn MANG_MA_VAN_HANH — luật RIÊNG, chỉ siết): đường dẫn mang mã chuyến xe, điểm đến, khu vực địa điểm, nhóm dịch vụ, đặc điểm dịch
 * vụ (và giá trị của đặc điểm — cổng theo đặc điểm cha). Route ghi có đường dẫn khớp KHÔNG được ở «không chạm», trừ đúng mười lệnh Xoá / Khôi phục ở LENH_XOA_BAN_MOT. GIỚI HẠN: route
 * nhận mã trong THÂN (tạo chuyến với điểm đến; gán dịch vụ vào nhóm; mức hoa hồng, luật bán theo nhóm / đặc điểm; đề nghị chuyển khách theo mã đề nghị) máy không thấy — dựa vào người
 * soát và trigger của migration 0237.
 */
export const MANG_MA_BAN_MOT = /^\/api\/van-chuyen\/(?:chuyen|cuoc-cua-toi)\/:id(?:\/|$)|^\/api\/diem-den\/:ma(?:\/|$)|^\/api\/location-zones\/:code(?:\/|$)|^\/api\/catalog\/groups\/:code(?:\/|$)|^\/api\/catalog\/dac-diem\/(?:gia-tri\/)?:code(?:\/|$)/;
/** Đúng mười lệnh Xoá / Khôi phục của năm loại ADR-0267 bản một — CHỈ CO LẠI. */
export const LENH_XOA_BAN_MOT = [
  "POST /api/catalog/dac-diem/:code/khoi-phuc",
  "POST /api/catalog/dac-diem/:code/xoa",
  "POST /api/catalog/groups/:code/khoi-phuc",
  "POST /api/catalog/groups/:code/xoa",
  "POST /api/diem-den/:ma/khoi-phuc",
  "POST /api/diem-den/:ma/xoa",
  "POST /api/location-zones/:code/khoi-phuc",
  "POST /api/location-zones/:code/xoa",
  "POST /api/van-chuyen/chuyen/:id/khoi-phuc",
  "POST /api/van-chuyen/chuyen/:id/xoa",
];

/** Đường dẫn mang mã cấu hình (khuôn MANG_MA_HO_SO): không được ở «không chạm». */
export const MANG_MA_CAU_HINH = /^\/api\/catalog\/:code(?:\/|$)|^\/api\/pricing\/(?:loai-doi-tac|muc-ta)\/:code\b|^\/api\/pricing\/hoa-hong\/:id\b|^\/api\/tra-sau\/goi-y\/:cap\b/;
// ADR-0247 (gói NỀN): năm loại mới dùng CHUNG cổng `ctx.chanGhiCauHinhDaXoa` — khai ở đây để route gắn cổng theo loại mới không bị bài báo «loại lạ».
export const LOAI_CONG_CAU_HINH = ["dich_vu", "loai_doi_tac", "cap", "muc", "xe", "giay_to_xe", "giay_to_nguoi", "giay_to_to_chuc", "dia_diem", "chuyen_xe", "diem_den", "khu_vuc", "nhom_dich_vu", "dac_diem"];
/** Trần nhóm miễn — chỉ được GIẢM; số mục PHẢI BẰNG trần. Thêm mục miễn = nới hàng rào, trình người điều phối. */
export const TRAN_MIEN_CAU_HINH = 25; // 25 lúc lập (Task 4, 2026-12-05)
/** Trần nhóm tạm «chưa gắn cổng» — 0 lúc lập và luôn 0. */
export const TRAN_CHUA_GAN_CONG_CAU_HINH = 0;
/** Sàn «cần cổng»: route qua cổng + chưa gắn cổng không dưới số này (47 route Task 2, 3 + POST /api/ve/lo/:id/ve của Task 4). Hạ sàn phải nói vì sao xếp lúc lập là sai. */
export const SAN_CAN_CONG_CAU_HINH = 48;

/**
 * BẢNG SỐNG «route → tập loại cổng bắt buộc»: MỌI route «qua cổng» có tên ở đây cùng TẬP loại (đối số đầu viết sẵn của mọi lời gọi chanGhiCauHinhDaXoa trong thân). Bài ép: route qua cổng mà
 * không có tên ⇒ đỏ; có tên mà không qua cổng ⇒ đỏ; tập loại khác bảng ⇒ đỏ; đối số đầu không phải chuỗi viết sẵn ⇒ đỏ.
 * @type {Record<string, string[]>}
 */
export const DA_GAN_CONG_CAU_HINH = {
  "DELETE /api/catalog/:code/override": ["dich_vu"],
  "PATCH /api/catalog/:code": ["dich_vu"],
  "PATCH /api/pricing/loai-doi-tac/:code": ["loai_doi_tac"],
  "PATCH /api/pricing/muc-ta/:code": ["cap"],
  "POST /api/cai-dat/xac-nhan-don": ["dich_vu"],
  "POST /api/catalog/:code/ack": ["dich_vu"],
  "POST /api/catalog/co-ve": ["dich_vu","nhom_dich_vu"],
  "POST /api/catalog/gia-mua-vu": ["dich_vu","nhom_dich_vu"],
  "POST /api/catalog/gia-mua-vu/:id/duyet": ["dich_vu"],
  "POST /api/catalog/chinh-sach-gia": ["dich_vu","nhom_dich_vu"], // ADR-0266: mã dịch vụ trong các dòng giá ⇒ 410 trước lô (trigger xoa_dv_ctl_price_policy_line là lưới)
  "POST /api/catalog/chinh-sach-gia/:id/duyet": ["dich_vu"], // duyệt làm giá bắt đầu áp — dịch vụ của dòng giá ở Thùng rác ⇒ 410
  "POST /api/catalog/ngung-ban-ngay": ["dich_vu","nhom_dich_vu"],
  "POST /api/catalog/nguon-ve": ["dich_vu","nhom_dich_vu"],
  "POST /api/catalog/so-ho-tro": ["dich_vu"],
  "POST /api/dang-ky/chinh-sach": ["loai_doi_tac"],
  "POST /api/dang-ky/phieu/:id/duyet": ["loai_doi_tac"],
  "POST /api/parties/:id/documents/:did/correct": ["giay_to_nguoi"], // ADR-0247 (gói Hồ sơ): bốn cửa ghi giấy tờ của người
  "POST /api/parties/:id/documents/:did/renew": ["giay_to_nguoi"],
  "POST /api/parties/:id/documents/:did/reveal": ["giay_to_nguoi"],
  "POST /api/parties/:id/documents/:did/tep": ["giay_to_nguoi"],
  "POST /api/parties/:id/roles": ["dia_diem","loai_doi_tac"],
  "POST /api/pricing/cap-mac-dinh": ["cap","loai_doi_tac"],
  "POST /api/pricing/chuong-trinh-phi-don": ["dich_vu"],
  "POST /api/pricing/cung-ung": ["dich_vu"],
  "POST /api/pricing/giam-phi-don": ["cap"],
  "POST /api/pricing/ho-so/:id/muc-rieng": ["cap"],
  "POST /api/pricing/hoa-hong": ["dich_vu","loai_doi_tac"],
  "POST /api/pricing/hoa-hong/:id/doi": ["cap","dich_vu","loai_doi_tac","muc"],
  "POST /api/pricing/hoa-hong/:id/dong": ["muc"],
  "POST /api/pricing/hoa-hong/:id/sua": ["cap","dich_vu","loai_doi_tac","muc"],
  "POST /api/pricing/loai-doi-tac/:code/bat": ["loai_doi_tac"],
  "POST /api/pricing/loai-doi-tac/:code/tat": ["loai_doi_tac"],
  "POST /api/pricing/luat-ban": ["dich_vu","loai_doi_tac"],
  "POST /api/pricing/muc-rieng/:id/doi": ["cap"],
  "POST /api/pricing/muc-rieng/:id/sua": ["cap"],
  "POST /api/pricing/muc-ta/:code/bat": ["cap"],
  "POST /api/pricing/muc-ta/:code/dong": ["cap","dich_vu"],
  "POST /api/pricing/muc-ta/:code/tat": ["cap"],
  "POST /api/pricing/muc-ta/gan": ["cap","loai_doi_tac"],
  "POST /api/pricing/muc-ta/gan/:id/doi": ["cap","loai_doi_tac"],
  "POST /api/pricing/muc-ta/gan/:id/sua": ["cap","loai_doi_tac"],
  "POST /api/pricing/phi-don": ["cap","dich_vu","nhom_dich_vu"], // + nhóm (ADR-0267 bản một): điều kiện SERVICE_GROUP trỏ nhóm đã xoá ⇒ 410
  "POST /api/tra-luc-checkin/dich-vu": ["dich_vu"],
  "POST /api/tra-sau/dich-vu": ["dich_vu"],
  "POST /api/ve/lo": ["dich_vu"],
  "POST /api/ve/lo/:id/sua-ma-tour": ["dich_vu"],
  "POST /api/ve/lo/:id/ve": ["dich_vu"], // Task 4 (việc hoãn soát Task 2, nhỏ 1): mã dịch vụ lấy GIÁN TIẾP từ lô; vdt_ticket không trigger — cổng là lớp duy nhất
  "PUT /api/catalog/:code": ["dich_vu"], // ADR-0242 Đ2.6: Sửa dịch vụ
  "PUT /api/van-chuyen/xe/:id": ["xe"], // ADR-0247 (gói Vận chuyển)
  "POST /api/van-chuyen/xe/:id/ban": ["xe"], // ADR-0247 (gói Vận chuyển)
  "POST /api/van-chuyen/xe/:id/ban/:bid/rut": ["xe"], // ADR-0247 (gói Vận chuyển)
  "POST /api/van-chuyen/xe/:id/giay-to": ["xe"], // ADR-0247 (gói Vận chuyển)
  "POST /api/van-chuyen/xe/:id/giay-to/:did/gia-han": ["giay_to_xe","xe"], // ADR-0247 (gói Vận chuyển)
  "POST /api/van-chuyen/xe/:id/giay-to/:did/sua-sai": ["giay_to_xe","xe"], // ADR-0247 (gói Vận chuyển)
  "POST /api/van-chuyen/chuyen": ["xe"], // ADR-0247 (gói Vận chuyển)
  "PUT /api/van-chuyen/chuyen/:id": ["chuyen_xe","xe"], // ADR-0247 (gói Vận chuyển); ADR-0267 bản một: chuyến đã xoá ⇒ 410
  "POST /api/van-chuyen/chuyen/:id/phan-bo": ["chuyen_xe","dia_diem"], // ADR-0247 (gói Vận chuyển); ADR-0267 bản một
  "POST /api/van-chuyen/chuyen/:id/them-diem": ["chuyen_xe","dia_diem"], // ADR-0247 (gói Vận chuyển); ADR-0267 bản một
  "POST /api/van-chuyen/chuyen/:id/cap-nhat-diem": ["chuyen_xe","dia_diem"], // ADR-0247 (gói Vận chuyển); ADR-0267 bản một
  "POST /api/van-chuyen/chuyen/:id/cuu-ho": ["chuyen_xe","dia_diem"], // ADR-0247 (gói Vận chuyển); ADR-0267 bản một: chuyến trên đường dẫn và xe nhận trong thân
  "POST /api/van-chuyen/cuoc-cua-toi/:id/de-nghi": ["chuyen_xe","dia_diem"], // ADR-0247 (gói Vận chuyển); ADR-0267 bản một: chuyến trên đường dẫn và xe nhận trong thân
  // ADR-0267 bản một (gói Vận chuyển): mọi lệnh ghi trên MỘT chuyến — chuyến ở dữ liệu đã xoá ⇒ 410 (trigger 0237 là lưới thứ hai).
  "POST /api/van-chuyen/chuyen/:id/cap-nhat-khach": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/chi-phi/chup-lai": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/chi-phi/dao": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/chi-phi/dieu-chinh": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/chi-phi/gia-thoa-thuan": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/cho-chay-thieu-giay": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/diem/:sid/da-toi": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/doi": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/huy": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/ket-thuc": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/ket-thuc-gian-doan": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/phan-bo/:aid/bao-huy": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/phan-bo/:aid/dieu-chinh": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/phan-bo/:aid/don": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/phan-bo/:aid/khach-huy": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/phan-bo/:aid/tra": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/phan-bo/:aid/vang": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/rut": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/thu-hoi-xuat-ben": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/thu-tu": ["chuyen_xe"],
  "POST /api/van-chuyen/chuyen/:id/xuat-ben": ["chuyen_xe"],
  "POST /api/van-chuyen/cuoc-cua-toi/:id/diem/:sid/da-toi": ["chuyen_xe"],
  "POST /api/van-chuyen/cuoc-cua-toi/:id/hanh-khach": ["chuyen_xe"],
  "POST /api/van-chuyen/cuoc-cua-toi/:id/ket-thuc": ["chuyen_xe"],
  "POST /api/van-chuyen/cuoc-cua-toi/:id/ket-thuc-gian-doan": ["chuyen_xe"],
  "POST /api/van-chuyen/cuoc-cua-toi/:id/phan-bo/:aid/don": ["chuyen_xe"],
  "POST /api/van-chuyen/cuoc-cua-toi/:id/phan-bo/:aid/khach-huy": ["chuyen_xe"],
  "POST /api/van-chuyen/cuoc-cua-toi/:id/phan-bo/:aid/tra": ["chuyen_xe"],
  "POST /api/van-chuyen/cuoc-cua-toi/:id/phan-bo/:aid/vang": ["chuyen_xe"],
  "POST /api/van-chuyen/cuoc-cua-toi/:id/thu-tu": ["chuyen_xe"],
  "POST /api/van-chuyen/cuoc-cua-toi/:id/tu-choi": ["chuyen_xe"],
  "POST /api/van-chuyen/cuoc-cua-toi/:id/xuat-ben": ["chuyen_xe"],
  "POST /api/van-chuyen/mau-chang/:code": ["dia_diem"], // ADR-0247 (gói Vận chuyển)
  "POST /api/cai-dat/khung-gio-don": ["diem_den"], // ADR-0267 bản một (V-1): khung giờ đón riêng cho điểm đến đã xoá ⇒ 410 (bảng chính sách không có trigger đọc dấu)
  "PUT /api/diem-den/:ma": ["diem_den"], // ADR-0267 bản một: Sửa điểm đến đã xoá ⇒ 410
  "PUT /api/location-zones/:code": ["khu_vuc"], // ADR-0267 bản một: Sửa khu vực đã xoá ⇒ 410
  "PUT /api/locations/:id": ["dia_diem"], // ADR-0247 (gói Địa điểm): Sửa địa điểm đã xoá ⇒ 410
  "PUT /api/catalog/:code/anh": ["dich_vu"],
  "PUT /api/catalog/:code/chi-tiet": ["dich_vu"],
  "PUT /api/catalog/:code/dac-diem/:attr": ["dac_diem","dich_vu"],
  "PUT /api/catalog/:code/ngung-ban": ["dich_vu"],
  "PUT /api/catalog/:code/transfer-rule": ["dich_vu"],
  "PUT /api/catalog/group-assignments": ["dich_vu","nhom_dich_vu"],
  "PATCH /api/catalog/groups/:code": ["nhom_dich_vu"], // ADR-0267 bản một (gói catalog): sửa nhóm đã xoá ⇒ 410
  "PUT /api/catalog/groups/:code/dac-diem/:attr": ["dac_diem","nhom_dich_vu"], // ADR-0267 bản một (gói catalog)
  "PATCH /api/catalog/dac-diem/:code": ["dac_diem"], // ADR-0267 bản một (gói catalog): sửa đặc điểm đã xoá ⇒ 410
  "PATCH /api/catalog/dac-diem/gia-tri/:code": ["dac_diem"], // ADR-0267 bản một (gói catalog): cổng theo đặc điểm CHA của giá trị
  "POST /api/catalog/dac-diem/:code/gia-tri": ["dac_diem"], // ADR-0267 bản một (gói catalog): thêm giá trị vào đặc điểm đã xoá ⇒ 410
  "PUT /api/tra-sau/goi-y/:cap": ["cap"],
};

export const MIEN_GHI_CAU_HINH = {
  "POST /api/catalog/:code/khoi-phuc": KHOI_PHUC_CH,
  "POST /api/catalog/:code/xoa": XOA_CH,
  "POST /api/catalog/sync": DONG_BO,
  "POST /api/dang-ky/phieu/gui": DANG_KY_CONG_KHAI,
  "POST /api/orders": DON_NHAN_MA,
  "POST /api/orders/:id/chup-bu": TINH_TIEN_DON,
  "POST /api/orders/:id/gui-xac-nhan": TINH_TIEN_DON,
  "POST /api/orders/:id/handler-money-edit": TINH_TIEN_DON,
  "POST /api/orders/:id/legs": TINH_TIEN_DON,
  "POST /api/orders/:id/legs/:legId/replace": TINH_TIEN_DON,
  "POST /api/orders/:id/money-edit": TINH_TIEN_DON,
  "POST /api/orders/:id/quyet-dinh": TINH_TIEN_DON,
  "POST /api/orders/:id/thuong-mai/:serviceId": TINH_TIEN_DON,
  "POST /api/pricing/hoa-hong/:id/khoi-phuc": KHOI_PHUC_CH,
  "POST /api/pricing/hoa-hong/:id/xoa": XOA_CH,
  "POST /api/pricing/loai-doi-tac/:code/khoi-phuc": KHOI_PHUC_CH,
  "POST /api/pricing/loai-doi-tac/:code/xoa": XOA_CH,
  "POST /api/pricing/muc-ta/:code/khoi-phuc": KHOI_PHUC_CH,
  "POST /api/pricing/muc-ta/:code/xoa": XOA_CH,
  "POST /api/ve/lo/:id/xac-nhan": KICH_HOAT_LO,
  "PUT /api/dang-ky/phieu": DANG_KY_CONG_KHAI,
  "PUT /api/orders/:id": DON_NHAN_MA,
  "PUT /api/orders/:id/booker": TINH_TIEN_DON,
  "PUT /api/orders/:id/legs/:legId": TINH_TIEN_DON,
  "PUT /api/orders/:id/trip": TINH_TIEN_DON,
};

/** @type {Record<string, { task: string; ghiChu: string }>} */
export const CHUA_GAN_CONG_CAU_HINH = {};

export const KHONG_CHAM_CAU_HINH = {
  "POST /api/dang-ky/noi-dung-gioi-thieu": NOI_BO, // ADR-0262: chữ quảng cáo của trang /dang-ky (bảng dk_intro_content) — không nhận, không chọn mã cấu hình bán hàng nào
  "POST /api/catalog/dac-diem/:code/khoi-phuc": XOA_BAN_MOT,
  "POST /api/catalog/dac-diem/:code/xoa": XOA_BAN_MOT,
  "POST /api/catalog/groups/:code/khoi-phuc": XOA_BAN_MOT,
  "POST /api/catalog/groups/:code/xoa": XOA_BAN_MOT,
  "POST /api/diem-den/:ma/khoi-phuc": XOA_BAN_MOT,
  "POST /api/diem-den/:ma/xoa": XOA_BAN_MOT,
  "POST /api/location-zones/:code/khoi-phuc": XOA_BAN_MOT,
  "POST /api/location-zones/:code/xoa": XOA_BAN_MOT,
  "POST /api/van-chuyen/chuyen/:id/khoi-phuc": XOA_BAN_MOT,
  "POST /api/van-chuyen/chuyen/:id/xoa": XOA_BAN_MOT,
  "POST /api/locations/:id/khoi-phuc": XOA_VAN_HANH,
  "POST /api/locations/:id/xoa": XOA_VAN_HANH,
  "POST /api/parties/:id/documents/:did/khoi-phuc": XOA_VAN_HANH,
  "POST /api/parties/:id/documents/:did/xoa": XOA_VAN_HANH,
  "POST /api/van-chuyen/xe/:id/giay-to/:did/khoi-phuc": XOA_VAN_HANH,
  "POST /api/van-chuyen/xe/:id/giay-to/:did/xoa": XOA_VAN_HANH,
  "POST /api/van-chuyen/xe/:id/khoi-phuc": XOA_VAN_HANH,
  "POST /api/van-chuyen/xe/:id/xoa": XOA_VAN_HANH,
  "POST /api/catalog": TAO_MOI, // ADR-0242 Đ2.1: Thêm dịch vụ — mã mới do máy cấp, không trỏ dịch vụ nào có sẵn
  "POST /api/dang-ky/ma": DANG_KY_CUA_TOI,
  "POST /api/dang-ky/phieu/dat-pin": DANG_KY_CUA_TOI,
  "POST /api/dang-ky/phieu/rut": DANG_KY_CUA_TOI,
  "POST /api/dang-ky/phieu/tep": DANG_KY_CUA_TOI,
  "POST /api/dang-ky/xac-nhan": DANG_KY_CUA_TOI,
  "POST /api/dang-ky/phien/thoat": DANG_KY_CUA_TOI, // đăng xuất khỏi phiếu đăng ký: chỉ xoá cookie
  "POST /api/dang-ky/hau-kiem/:id/bo-sung": HAU_KIEM, // ADR-0257 Đ4.2
  "POST /api/dang-ky/hau-kiem/:id/dat": HAU_KIEM,
  "POST /api/dang-ky/hau-kiem/:id/ngung": HAU_KIEM,
  "POST /api/dang-ky/phieu/:id/bo-sung": DANG_KY_VAN_PHONG,
  "POST /api/dang-ky/phieu/:id/dat": DANG_KY_VAN_PHONG,
  "POST /api/dang-ky/phieu/:id/gui-lai-loi-moi": DANG_KY_VAN_PHONG,
  "POST /api/dang-ky/phieu/:id/gui-lai-thu": DANG_KY_VAN_PHONG,
  "POST /api/dang-ky/phieu/:id/ket-luan": DANG_KY_VAN_PHONG,
  "POST /api/dang-ky/phieu/:id/tra-ve-xac-minh": DANG_KY_VAN_PHONG,
  "POST /api/dang-ky/phieu/:id/tu-choi": DANG_KY_VAN_PHONG,
  "POST /api/dang-ky/phieu/:id/sua-thay": DANG_KY_VAN_PHONG, // ADR-0264 Đ1: sửa thay bản khai — không nhận mã vai trò / cấu hình bán hàng (vai không sửa thay được)
  "POST /api/dang-ky/phieu/:id/xoa": DANG_KY_VAN_PHONG, // ADR-0264 Đ2: Xoá phiếu ở hàng chờ — không nhận mã vai trò / cấu hình bán hàng
  "POST /api/dang-ky/phieu/:id/khoi-phuc": DANG_KY_VAN_PHONG, // ADR-0264 Đ2: Khôi phục phiếu — không nhận mã vai trò / cấu hình bán hàng
  "POST /api/dang-ky/phieu/:id/tu-choi-duyet": DANG_KY_VAN_PHONG,
  "POST /api/dang-ky/phieu/:id/xem-so": DANG_KY_VAN_PHONG,
  "POST /api/anh-ban-giao/anh/:anhId/an": DIEU_PHOI,
  "POST /api/anh-ban-giao/anh/:anhId/xoa": DIEU_PHOI,
  "POST /api/anh-ban-giao/cho-xoa/chay-lai": DIEU_PHOI,
  "POST /api/anh-ban-giao/don/:orderId": DIEU_PHOI,
  "POST /api/cai-dat/ban-hang-phu-trach": DIEU_PHOI,
  "POST /api/dispatch/han-muc-tu-choi/chinh-sach": DIEU_PHOI,
  "POST /api/dispatch/han-muc-tu-choi/dat-lai": DIEU_PHOI,
  "POST /api/orders/:id/ban-hang/nhan": DIEU_PHOI,
  "POST /api/orders/:id/ban-hang/tu-choi": DIEU_PHOI,
  "POST /api/orders/:id/handler-cancel": DIEU_PHOI,
  "POST /api/orders/:id/handler-refuse": DIEU_PHOI,
  "POST /api/van-chuyen/ban": DIEU_PHOI,
  "POST /api/van-chuyen/ban/:id/rut": DIEU_PHOI,
  "POST /api/van-chuyen/bang-gia": DIEU_PHOI,
  "POST /api/van-chuyen/chang/:legId/bo-danh-dau-goi-bao": DIEU_PHOI,
  "POST /api/van-chuyen/chang/:legId/da-goi-bao": DIEU_PHOI,
  "POST /api/van-chuyen/chinh-sach-dieu-phoi": DIEU_PHOI,
  "POST /api/van-chuyen/co-xe": DIEU_PHOI,
  "POST /api/van-chuyen/de-nghi/:rid/bac": DIEU_PHOI,
  "POST /api/van-chuyen/de-nghi/:rid/duyet": DIEU_PHOI,
  "POST /api/van-chuyen/de-nghi/:rid/khong-nhan": DIEU_PHOI,
  "POST /api/van-chuyen/de-nghi/:rid/nhan": DIEU_PHOI,
  "POST /api/van-chuyen/de-nghi/:rid/rut": DIEU_PHOI,
  "POST /api/van-chuyen/dieu-kien": DIEU_PHOI,
  "POST /api/van-chuyen/hang-bang": DIEU_PHOI,
  "POST /api/van-chuyen/loai-giay-to-xe": DIEU_PHOI,
  "POST /api/van-chuyen/ly-do": DIEU_PHOI,
  "POST /api/van-chuyen/moc-ra-lenh": DIEU_PHOI,
  "POST /api/van-chuyen/nguong-het-han": DIEU_PHOI,
  "POST /api/van-chuyen/tuyen": DIEU_PHOI,
  "POST /api/van-chuyen/xe": DIEU_PHOI,
  "PUT /api/orders/:id/ban-hang": DIEU_PHOI,
  "PUT /api/orders/:id/handler": DIEU_PHOI,
  "PUT /api/van-chuyen/co-xe/:code": DIEU_PHOI,
  "PUT /api/van-chuyen/loai-giay-to-xe/:code": DIEU_PHOI,
  "PUT /api/van-chuyen/ly-do/:code": DIEU_PHOI,
  "PUT /api/van-chuyen/tuyen/:code": DIEU_PHOI,
  "POST /api/orders/:id/cancel-reason": DON_KHONG_TINH,
  "POST /api/orders/:id/gui-don": DON_KHONG_TINH,
  "POST /api/orders/:id/gui-quan-ly": DON_KHONG_TINH,
  "POST /api/orders/:id/khoi-phuc": DON_KHONG_TINH,
  "POST /api/orders/:id/legs/:legId/close": DON_KHONG_TINH,
  "POST /api/orders/:id/legs/:legId/short-notice": DON_KHONG_TINH,
  "POST /api/orders/:id/passengers": DON_KHONG_TINH,
  "PUT /api/orders/:id/tien-khach": DON_KHONG_TINH, // ADR-0284 Đ4: chỉ ghi hai cột số của khách trên đơn; trần đọc bản chụp đã có, không chọn mức hay cấu hình nào
  "POST /api/orders/:id/rut-gui-quan-ly": DON_KHONG_TINH,
  "POST /api/orders/:id/rut-xac-nhan": DON_KHONG_TINH,
  "POST /api/orders/:id/status": DON_KHONG_TINH,
  "POST /api/orders/:id/tra-lai": DON_KHONG_TINH,
  "POST /api/orders/:id/xoa": DON_KHONG_TINH,
  "POST /api/orders/xoa-han": DON_KHONG_TINH, // ADR-0288: xoá hẳn đơn đang ở Thùng rác — chỉ bớt dòng, không trỏ thêm hồ sơ / cấu hình
  "POST /api/tra-sau/don/:id/an-han": DON_KHONG_TINH,
  "POST /api/tra-sau/don/:id/duyet": DON_KHONG_TINH, // ADR-0273: đổi hình thức thanh toán của MỘT đơn đã xác nhận — không chọn, không tra cấu hình bán hàng nào
  "POST /api/catalog/gia-mua-vu/:id/ket-thuc": DONG_DONG,
  "POST /api/catalog/chinh-sach-gia/:id/ket-thuc": DONG_DONG, // ADR-0266
  "POST /api/catalog/ngung-ban-ngay/:id/ket-thuc": DONG_DONG,
  "POST /api/feedback/:id/tep/:tid/go": DONG_DONG,
  "POST /api/orders/:id/khoan-nop/:nopId/bien-lai/go": DONG_DONG,
  "POST /api/orders/:id/payments/:receiptId/bien-lai/go": DONG_DONG,
  "POST /api/parties/:id/contacts/:cid/end": DONG_DONG,
  "POST /api/parties/:id/relationships/:rid/end": DONG_DONG,
  "POST /api/parties/:id/roles/:rid/end": DONG_DONG,
  "POST /api/pricing/chuong-trinh-phi-don/:id/ket-thuc": DONG_DONG,
  "POST /api/pricing/cung-ung/:id/dong": DONG_DONG,
  "POST /api/pricing/giam-phi-don/:id/ket-thuc": DONG_DONG,
  "POST /api/pricing/luat-ban/:id/ket-thuc": DONG_DONG,
  "POST /api/pricing/muc-rieng/:id/ket-thuc": DONG_DONG,
  "POST /api/pricing/muc-ta/gan/:id/ket-thuc": DONG_DONG,
  "POST /api/pricing/phi-don/:id/ket-thuc": DONG_DONG,
  "POST /api/tra-luc-checkin/dich-vu/go": DONG_DONG,
  "POST /api/tra-sau/dich-vu/go": DONG_DONG,
  "POST /api/van-chuyen/bang-gia/:id/ket-thuc": DONG_DONG,
  "POST /api/van-chuyen/dieu-kien/:id/dong": DONG_DONG,
  "POST /api/parties": HO_SO,
  "POST /api/parties/:id/contacts": HO_SO,
  "POST /api/parties/:id/documents": HO_SO,
  "POST /api/parties/:id/khoi-phuc": HO_SO,
  "POST /api/parties/:id/merge": HO_SO,
  "POST /api/parties/:id/merge/preview": HO_SO,
  "POST /api/parties/:id/relationships": HO_SO,
  "POST /api/parties/:id/to-chuc/go-nguoi-quan-ly": HO_SO,
  "POST /api/parties/:id/to-chuc/go-thanh-vien": HO_SO,
  "POST /api/parties/:id/to-chuc/gui-lai-thu": HO_SO,
  "POST /api/parties/:id/to-chuc/nguoi-quan-ly": HO_SO,
  "POST /api/parties/:id/xoa": HO_SO,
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
  "POST /api/parties/phieu-xoa/chay-lai": HO_SO,
  "POST /api/parties/tep-cho-xoa/chay-lai": HO_SO,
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
  "PUT /api/parties/:id/tai-khoan-nhan-tien": HO_SO,
  "PUT /api/parties/document-types/:code": HO_SO,
  "PUT /api/parties/license-classes/:code": HO_SO,
  "PUT /api/to-chuc/:id/che-do": HO_SO,
  "DELETE /api/feedback/admin/teams/:id/members/:staffId": NOI_BO,
  "PATCH /api/feedback/:id": NOI_BO,
  "PATCH /api/feedback/:id/xu-ly": NOI_BO,
  "PATCH /api/feedback/admin/teams/:id": NOI_BO,
  "POST /api/account/thong-bao/:id/da-hieu": NOI_BO,
  "POST /api/account/thong-bao/da-doc": NOI_BO,
  "POST /api/account/thong-bao/may": NOI_BO,
  "POST /api/account/thong-bao/may/huy": NOI_BO,
  "POST /api/cai-dat/giao-dien": NOI_BO,
  "POST /api/cai-dat/giao-dien/khoi-phuc": NOI_BO,
  "POST /api/feedback": NOI_BO,
  "POST /api/feedback/:id/claim": NOI_BO,
  "POST /api/feedback/:id/messages": NOI_BO,
  "POST /api/feedback/:id/transfer": NOI_BO,
  "POST /api/feedback/admin/teams": NOI_BO,
  "POST /api/feedback/tep-cho-xoa/chay-lai": NOI_BO,
  "POST /api/location-zones": NOI_BO,
  "POST /api/diem-den": NOI_BO, // ADR-0253 Đ1: điểm đến — không nhận, không chọn cấu hình bán hàng
  "POST /api/locations": NOI_BO,
  "POST /api/thong-bao": NOI_BO,
  "POST /api/thong-bao/:id/thu-hoi": NOI_BO,
  "POST /api/tro-ly/cai-dat": NOI_BO,
  "POST /api/tro-ly/hoi": NOI_BO,
  "POST /api/tro-ly/loi-dan": NOI_BO,
  "POST /api/tro-ly/ngu-canh": NOI_BO,
  "POST /api/tro-ly/thu": NOI_BO,
  "POST /api/tro-ly/thu-khoa": NOI_BO,
  "POST /api/tro-ly/vai": NOI_BO,
  "PUT /api/feedback/admin/teams/:id/members/:staffId": NOI_BO,
  "PUT /api/giao-dien": NOI_BO,
  "PUT /api/maintenance": NOI_BO,
  "PUT /api/maintenance/content": NOI_BO,
  "PUT /api/tro-ly/bo-nao": NOI_BO,
  "PUT /api/tro-ly/ngu-canh/:id": NOI_BO,
  "POST /api/ledger/adjustment-requests/:requestId/approve": SO_TIEN,
  "POST /api/ledger/adjustment-requests/:requestId/reject": SO_TIEN,
  "POST /api/ledger/adjustment-requests/:requestId/withdraw": SO_TIEN,
  "POST /api/ledger/adjustments": SO_TIEN,
  "POST /api/ledger/balances": SO_TIEN,
  "POST /api/xoa-han": "ADR-0291: xoá hẳn bản ghi đang ở Thùng rác — chỉ bớt dòng và ghi rỗng, không trỏ thêm bản ghi nào; mã trong thân, bản ghi khác bị bỏ qua",
  "POST /api/xoa-han/xem-truoc": "ADR-0291: xem trước «Xoá hẳn» — chỉ đọc, không ghi dòng nào",
  "POST /api/orders/xoa-han/xem-truoc": DON_KHONG_TINH, // ADR-0288: chỉ đọc
  "POST /api/orders/can-thu": SO_TIEN, // ADR-0284 Đ6: chỉ đọc, số cần thu theo mã đơn
  "POST /api/ledger/bien-lai-cho-xoa/chay-lai": SO_TIEN,
  "POST /api/ledger/company-receipts/:receiptId/confirm": SO_TIEN,
  "POST /api/ledger/counterparty-receipts/:receiptId/confirm": SO_TIEN,
  "POST /api/ledger/phan-dinh": SO_TIEN,
  "POST /api/ledger/phan-dinh-cua-toi/:id/phan-hoi": SO_TIEN,
  "POST /api/ledger/phan-dinh/:id/doi-ben-chiu": SO_TIEN,
  "POST /api/ledger/phan-dinh/:id/ghi": SO_TIEN,
  "POST /api/ledger/phan-dinh/:id/huy": SO_TIEN,
  "POST /api/ledger/phan-dinh/:id/quyet": SO_TIEN,
  "POST /api/ledger/receipt-replacements": SO_TIEN,
  "POST /api/ledger/refunds": SO_TIEN,
  "POST /api/ledger/settlements": SO_TIEN,
  "POST /api/ledger/tu-ghi/:auditId/da-soat": SO_TIEN,
  "POST /api/orders/:id/coc/chi": SO_TIEN,
  "POST /api/orders/:id/coc/chuyen": SO_TIEN,
  "POST /api/orders/:id/coc/duyet": SO_TIEN,
  "POST /api/orders/:id/coc/duyet/:duyetId/huy": SO_TIEN,
  "POST /api/orders/:id/coc/hoan-ngoai": SO_TIEN,
  "POST /api/orders/:id/coc/hoan-ngoai/:ghiId/xac-nhan": SO_TIEN,
  "POST /api/orders/:id/completed": SO_TIEN,
  "POST /api/orders/:id/delivered": SO_TIEN,
  "POST /api/orders/:id/khoan-nop": SO_TIEN,
  "POST /api/orders/:id/khoan-nop-thay": SO_TIEN, // ADR-0246 Đ3: cùng hàm ghiKhoanNop với …/khoan-nop
  "POST /api/orders/:id/khoan-nop/:nopId/tu-choi": SO_TIEN,
  "POST /api/orders/:id/khoan-nop/:nopId/xac-nhan": SO_TIEN,
  "POST /api/orders/:id/nhap-ke-toan": SO_TIEN,
  "POST /api/orders/:id/payments": SO_TIEN,
  "DELETE /api/account/passkeys/:id": TAI_KHOAN,
  "DELETE /api/auth/xem-nhu-vai": TAI_KHOAN,
  "PATCH /api/staff/:id": TAI_KHOAN,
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
  "POST /api/auth/quen-pin/dat-pin": TAI_KHOAN, // ADR-0263
  "POST /api/auth/quen-pin/gui-ma": TAI_KHOAN, // ADR-0263
  "POST /api/auth/logout": TAI_KHOAN,
  "POST /api/auth/mfa/email": TAI_KHOAN,
  "POST /api/auth/mfa/enroll/confirm": TAI_KHOAN,
  "POST /api/auth/mfa/enroll/start": TAI_KHOAN,
  "POST /api/auth/mfa/verify": TAI_KHOAN,
  "POST /api/auth/passkey/login": TAI_KHOAN,
  "POST /api/auth/passkey/options": TAI_KHOAN,
  "POST /api/auth/session-ended": TAI_KHOAN,
  "POST /api/auth/xem-nhu-vai": TAI_KHOAN,
  "POST /api/sessions/:id/revoke": TAI_KHOAN,
  "POST /api/sessions/an-danh-cu": TAI_KHOAN,
  "POST /api/staff": TAI_KHOAN,
  "POST /api/staff/:id/khoi-phuc": TAI_KHOAN,
  "POST /api/staff/:id/mfa-reset": TAI_KHOAN,
  "POST /api/staff/:id/passkeys/remove-all": TAI_KHOAN,
  "POST /api/staff/:id/reset-pin": TAI_KHOAN,
  "POST /api/staff/:id/unlock": TAI_KHOAN,
  "POST /api/staff/:id/xoa": TAI_KHOAN,
  "PUT /api/account/thanh-duoi": TAI_KHOAN,
  "PUT /api/sessions/policy": TAI_KHOAN,
  "PUT /api/staff/:id/permissions": TAI_KHOAN,
  "POST /api/staff/:id/quan-tri-he-thong": TAI_KHOAN,
  "POST /api/staff/tai-khoan-goc": TAI_KHOAN,
  "PUT /api/staff/quyen-xoa-theo-vai": TAI_KHOAN,
  "POST /api/cai-dat/an-thong-tin-khach": TAO_MOI,
  "POST /api/cai-dat/bat-buoc-gio-don": TAO_MOI,
  "POST /api/cai-dat/chan-chua-gio-sat-ngay": TAO_MOI,
  "POST /api/cai-dat/hanh-khach-doi-tac": TAO_MOI,
  "POST /api/cai-dat/khong-can-gio-don": TAO_MOI,
  "POST /api/cai-dat/mien-du-ten-doi-tac": TAO_MOI,
  "POST /api/cai-dat/nhap-tay": TAO_MOI,
  "POST /api/cai-dat/noi-don-doi-tac": TAO_MOI,
  "POST /api/cai-dat/o-dat-coc-doi-tac": TAO_MOI,
  "POST /api/cai-dat/phi-don-bien-nhan": TAO_MOI,
  "POST /api/catalog/dac-diem": TAO_MOI,
  "POST /api/catalog/gia-mua-vu/tran": TAO_MOI,
  "POST /api/catalog/groups": TAO_MOI,
  "POST /api/pricing/gioi-han-nhap": TAO_MOI,
  "POST /api/pricing/loai-doi-tac": TAO_MOI,
  "POST /api/pricing/muc-ta": TAO_MOI,
  "POST /api/pricing/phi-don/bat-dau-ap": TAO_MOI,
  "POST /api/kenh-thu-doi-tac": TRA_SAU_CHUNG,
  "POST /api/moc-so-luong-a": TAO_MOI,
  "POST /api/ledger/ky/:period/khoa": TRA_SAU_CHUNG,
  "POST /api/tra-sau/han-muc": TRA_SAU_CHUNG,
  "POST /api/tra-sau/han-muc/:partyId/ngung": TRA_SAU_CHUNG,
  "POST /api/tra-sau/muc-toi-da": TRA_SAU_CHUNG,
  "POST /api/tra-sau/chinh-sach-duyet": TRA_SAU_CHUNG, // ADR-0273 Đ2: cài đặt duyệt trả sau chung (công tắc, hai mức trần, số giờ) — không nhận cấu hình bán hàng nào
  "PUT /api/staff/:id/roles": VAI_TAI_KHOAN,
  "POST /api/orders/tinh-thu-ho": CHI_DOC_TINH_THU, // ADR-0284 Đ4: cùng loại; ca đếm dòng ở src/so-luong-a-tien-khach.test.ts
  "POST /api/orders/tinh-thu": CHI_DOC_TINH_THU,
  "POST /api/ve/cap": VE,
  "POST /api/ve/duong-dan": VE,
  "POST /api/ve/duong-dan/:id/thu-hoi": VE,
  "POST /api/ve/giao": VE,
  "POST /api/ve/huy-ve": VE,
  "POST /api/ve/lo-da-huy/:veId/mo": VE,
  "POST /api/ve/lo/:id/bo": VE,
  "POST /api/ve/quet": VE,
  "POST /api/ve/quet/:id/bo": VE,
  "PUT /api/ve/cai-dat": VE,
};
