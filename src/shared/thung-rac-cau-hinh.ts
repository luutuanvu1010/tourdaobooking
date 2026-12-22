// THÙNG RÁC CỦA CẤU HÌNH (ADR-0238 Phần 3; kế hoạch docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-3-cau-hinh.md): phần chung THUẦN của lệnh Xoá / Khôi phục cấu hình và của cổng ghi
// `ctx.chanGhiCauHinhDaXoa` (ruling 1). Task 2 dựng phần DỊCH VỤ; Task 3 thêm loại đối tác, cấp, mức vào `LoaiCauHinhXoa` (mỗi loại thêm một khoá ở mọi bảng `Record` dưới — typecheck
// ép đủ; gốc lắp ráp `src/index.ts` rẽ nhánh theo loại, loại chưa dựng ⇒ ném ⇒ 503, từ chối kín).
// Mã chặn «còn vướng» (`DAU_VUONG_XOA`, `CAU_VUONG_XOA`) ở src/shared/thung-rac-ho-so.ts (tiền tố dv_ cho dịch vụ) — dùng lại `loaiVuongXoa`, `vuongTuDem`, `thanVuongXoa`, `vuongSauGac`.
// KHÔNG thêm gì vào src/shared/thung-rac.ts: tệp đó nằm trong gói trang Đơn hàng (trần dư 0 byte). Import kèm đuôi .ts. Test cạnh tệp: thung-rac-cau-hinh.test.ts.

/**
 * Loại cấu hình xoá được: dịch vụ (Task 2); vai trò — loại đối tác của bảng hoa hồng, cấp độ đại lý, mức hoa hồng (Task 3). ADR-0247 (2026-12-08) thêm năm loại bản ghi vận hành dùng
 * CHUNG cổng `ctx.*CauHinh*`: xe, giấy tờ xe (van-chuyen), giấy tờ của hồ sơ là người / là tổ chức (parties — hai bảng dấu riêng), địa điểm (locations).
 */
export type LoaiCauHinhXoa =
  | "dich_vu" | "loai_doi_tac" | "cap" | "muc" | "xe" | "giay_to_xe" | "giay_to_nguoi" | "giay_to_to_chuc" | "dia_diem"
  | "chuyen_xe" | "diem_den" | "khu_vuc" | "nhom_dich_vu" | "dac_diem";
/** Năm loại của ADR-0247, đúng thứ tự khối ở trang «Dữ liệu đã xoá» (giấy tờ người và tổ chức chung một khối). */
export const LOAI_XOA_VAN_HANH = ["xe", "giay_to_xe", "giay_to_nguoi", "giay_to_to_chuc", "dia_diem"] as const satisfies readonly LoaiCauHinhXoa[];
/**
 * Năm loại của ADR-0267 bản một (2026-12-12), đúng thứ tự khối ở trang «Dữ liệu đã xoá»: chuyến xe (van-chuyen — mã = mã chuyến), điểm đến và khu vực địa điểm (locations — mã = `code`),
 * nhóm dịch vụ và đặc điểm dịch vụ (catalog — mã = `code`). Giá trị của đặc điểm chưa có loại riêng (kế hoạch E-3 phương án (b)): ẩn theo đặc điểm cha.
 */
export const LOAI_XOA_BAN_MOT = ["chuyen_xe", "diem_den", "khu_vuc", "nhom_dich_vu", "dac_diem"] as const satisfies readonly LoaiCauHinhXoa[];

/**
 * Câu 503 của cổng ghi `ctx.chanGhiCauHinhDaXoa` khi không đọc được Thùng rác (hàm tiêm thiếu / đọc lỗi / loại chưa dựng) — từ chối kín, không đoán «còn sống» (khuôn `CAU_CHUA_KIEM_HO_SO`).
 * CHỜ CHỦ CHỌN — khai bảng tham chiếu «Câu báo của lệnh Xoá và Khôi phục dịch vụ».
 */
export const CAU_CHUA_KIEM_CAU_HINH: Readonly<Record<LoaiCauHinhXoa, string>> = {
  dich_vu: "Chưa kiểm được dịch vụ này. Thử lại sau ít phút.",
  // ADR-0238 Phần 3, Task 3 — CHỜ CHỦ CHỌN, khai bảng tham chiếu «Câu báo của lệnh Xoá và Khôi phục vai trò, cấp độ đại lý, mức hoa hồng».
  loai_doi_tac: "Chưa kiểm được vai trò này. Thử lại sau ít phút.",
  cap: "Chưa kiểm được cấp độ đại lý này. Thử lại sau ít phút.",
  muc: "Chưa kiểm được mức hoa hồng này. Thử lại sau ít phút.",
  // ADR-0247 — CHỜ CHỦ CHỌN (AI viết 2026-12-08), gói GHÉP khai bảng tham chiếu.
  xe: "Chưa kiểm được xe này. Thử lại sau ít phút.",
  giay_to_xe: "Chưa kiểm được giấy tờ xe này. Thử lại sau ít phút.",
  giay_to_nguoi: "Chưa kiểm được giấy tờ này. Thử lại sau ít phút.",
  giay_to_to_chuc: "Chưa kiểm được giấy tờ này. Thử lại sau ít phút.",
  dia_diem: "Chưa kiểm được địa điểm này. Thử lại sau ít phút.",
  // ADR-0267 bản một — CHỜ CHỦ CHỌN (AI viết 2026-12-12), khai bảng tham chiếu.
  chuyen_xe: "Chưa kiểm được chuyến xe này. Thử lại sau ít phút.",
  diem_den: "Chưa kiểm được điểm đến này. Thử lại sau ít phút.",
  khu_vuc: "Chưa kiểm được khu vực này. Thử lại sau ít phút.",
  nhom_dich_vu: "Chưa kiểm được nhóm dịch vụ này. Thử lại sau ít phút.",
  dac_diem: "Chưa kiểm được đặc điểm dịch vụ này. Thử lại sau ít phút.",
};

/**
 * Lời báo của trigger «đã tắt mới vào được Thùng rác» (ruling 11; migration 0199 mục (3), `xoa_dv_trash_chua_tat`): KHÁC «da_xoa: » — lệnh Xoá dịch sang 409 «chưa ngừng bán», không giả
 * «đã xoá». Chỉ vấp khi đua (route kiểm trước bằng cùng định nghĩa `daNgungBan`).
 */
export const laLoiChuaTat = (e: unknown): boolean => /\bchua_tat:/.test(e instanceof Error ? e.message : String(e));

/**
 * «Đã ngừng bán» của dịch vụ — điều kiện bắt buộc để xoá (kế hoạch «Đã tắt là điều kiện bắt buộc»): CÓ dòng ghi đè với `hidden = 1`. Không dùng «không hiện» (`visible`): dịch vụ chỉ rời Sheet
 * mà chưa ngừng bán vẫn 409 — khôi phục xong dòng quay lại Sheet là bán ngay. CÙNG định nghĩa với trigger `xoa_dv_trash_chua_tat` (bài src/thung-rac-dich-vu.test.ts canh hai chiều).
 */
export const daNgungBan = (dv: { override: { hidden: boolean } | null }): boolean => dv.override?.hidden === true;

/** Mã máy và câu 409 khi dịch vụ chưa ngừng bán. CHỜ CHỦ CHỌN — khai bảng tham chiếu. */
export const MA_CHUA_NGUNG_BAN = "chua_ngung_ban";
export const CAU_DICH_VU_CHUA_NGUNG_BAN = "Dịch vụ này đang bán. Hãy «Ngừng bán» trước rồi mới xoá.";
/**
 * Ruling 15 (Task 3): nhóm dịch vụ còn dịch vụ đã xoá vẫn không tắt được (dịch vụ khôi phục sẽ về nhóm đã tắt) — phần đuôi của câu 409 «Nhóm còn N dịch vụ…». CHỜ CHỦ CHỌN, khai bảng tham chiếu
 * «Câu khi tắt nhóm còn dịch vụ đã xoá».
 */
export const cauTrongDoDichVuDaXoa = (m: number): string => `Trong đó ${m} dịch vụ đã xoá — hãy nhờ Quản trị hệ thống khôi phục, chuyển sang nhóm khác rồi xoá lại.`;
/** Lệnh Khôi phục dịch vụ không có dòng mở (đã khôi phục / chưa từng xoá). CHỜ CHỦ CHỌN. */
export const CAU_DICH_VU_KHONG_O_THUNG_RAC = "Dịch vụ này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.";

// ---- Vai trò (loại đối tác) — ADR-0238 Phần 3, Task 3. CHỜ CHỦ CHỌN (AI viết 2026-12-05), khai bảng tham chiếu «Câu báo của lệnh Xoá và Khôi phục vai trò, cấp độ đại lý, mức hoa hồng». ----
/** Mã máy chung của 409 «chưa tắt» cho vai trò, cấp, mức (mỗi loại câu riêng). */
export const MA_CHUA_TAT = "chua_tat";
/**
 * «Đã tắt» của vai trò — điều kiện bắt buộc để xoá (kế hoạch «Đã tắt là điều kiện bắt buộc»): CẢ HAI cờ cùng tắt — `pty_role_type.active` của parties (trigger `xoa_ld_trash_chua_tat`
 * xét ở CSDL) VÀ `prc_beneficiary_role.active` của pricing (chỉ ở máy chủ: câu đọc trước lô + câu gác trong lô mang dấu `DAU_LOAI_CON_HUONG` — parties không có cạnh tới pricing, ruling 11).
 */
export const loaiDaTat = (l: { dangBat: boolean; huongBat: boolean }): boolean => !l.dangBat && !l.huongBat;
export const CAU_LOAI_CHUA_TAT = "Vai trò này đang bật. Hãy «Tắt» vai trò trước rồi mới xoá.";
/** Năm vai bên ngoài có sẵn (không cờ loại đối tác) không tắt được nên không xoá được (kế hoạch «Năm loại đối tác có sẵn»). */
export const MA_LOAI_CO_SAN = "loai_co_san";
export const CAU_LOAI_CO_SAN = "Đây là vai trò có sẵn của Nền tảng nên không tắt và không xoá được.";
export const CAU_LOAI_KHONG_O_THUNG_RAC = "Vai trò này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.";
/** Dấu câu gác «dòng được hưởng vẫn tắt» trong lô Xoá vai trò (pricing dựng): ai đó bật lại giữa lúc đọc và lúc ghi ⇒ cả lô lui, route trả 409 «chưa tắt». */
export const DAU_LOAI_CON_HUONG = "xoa_cau_hinh_loai_con_duoc_huong";
export const laLoiLoaiConHuong = (e: unknown): boolean => (e instanceof Error ? e.message : String(e)).includes(DAU_LOAI_CON_HUONG);

// ---- Cấp độ đại lý — ADR-0238 Phần 3, Task 3. CHỜ CHỦ CHỌN (AI viết 2026-12-05), cùng khái niệm bảng tham chiếu với vai trò. ----
/** «Đã khoá» của cấp — điều kiện bắt buộc để xoá: `prc_rate_tier.active = 0` (nút «Khoá cấp»); trigger `xoa_cap_trash_chua_tat` (ruling 11) xét cùng định nghĩa ở CSDL. */
export const capDaKhoa = (c: { active: number }): boolean => c.active === 0;
export const CAU_CAP_CHUA_KHOA = "Cấp độ đại lý này đang mở. Hãy «Khoá cấp» trước rồi mới xoá.";
export const CAU_CAP_KHONG_O_THUNG_RAC = "Cấp độ đại lý này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.";

// ---- Mức hoa hồng — ADR-0238 Phần 3, Task 3. CHỜ CHỦ CHỌN (AI viết 2026-12-05). «Đã ngừng hoặc đã huỷ» là hàm `mucDaNgungHoacHuy` của pricing (cùng `hieuLuc` / `conApHoacSap`). ----
export const CAU_MUC_CON_AP = "Mức này còn hiệu lực hoặc sắp áp. Hãy bấm «Ngừng áp dụng mức này» (ngày cuối là hôm qua hoặc trước đó) rồi mới xoá.";
export const CAU_MUC_KHONG_O_THUNG_RAC = "Mức hoa hồng này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.";

// ---- Xe, giấy tờ, địa điểm — ADR-0247 (kế hoạch docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md, mục «Tên đã chốt»). CHỜ CHỦ CHỌN (AI viết 2026-12-08); gói GHÉP khai
// bảng tham chiếu. Xoá MỘT bước (Đ3): lô Xoá tự đưa bản ghi về trạng thái nghỉ rồi mới chèn dấu, nên các câu «chưa …» dưới đây chỉ hiện khi trigger `*_chua_tat` của migration 0203 vấp
// do đua (mã máy chung `MA_CHUA_TAT`). ----
export const CAU_XE_CHUA_NGUNG_DUNG = "Xe này vừa được dùng lại nên chưa xoá được. Tải lại rồi thử xoá lần nữa.";
export const CAU_DIA_DIEM_CHUA_NGUNG_DUNG = "Địa điểm này vừa được dùng lại nên chưa xoá được. Tải lại rồi thử xoá lần nữa.";
export const CAU_GIAY_TO_CHUA_HUY = "Giấy tờ này vừa thay đổi nên chưa xoá được. Tải lại rồi thử xoá lần nữa.";
/**
 * Giấy tờ (xe, người, tổ chức) chỉ vào dữ liệu đã xoá khi dòng ĐÃ HUỶ (migration 0203 mục (2)): dòng hiện hành thì lô Xoá tự huỷ; dòng chưa huỷ mà đã có dòng gia hạn thì không tự huỷ
 * được (trigger `*_superseded` có sẵn) ⇒ 409 mã này, người dùng xoá dòng gia hạn trước. Xoá theo thứ tự mới → cũ thì dòng nào cũng xoá được.
 */
export const MA_GIAY_TO_DA_GIA_HAN = "giay_to_da_gia_han";
export const CAU_GIAY_TO_DA_GIA_HAN = "Giấy tờ này đã có dòng gia hạn. Hãy xoá dòng gia hạn trước rồi mới xoá dòng này.";
/** ADR-0247 Đ4: dòng giấy tờ của người đã ẩn danh hoá theo yêu cầu xoá dữ liệu cá nhân không vào dữ liệu đã xoá (nó đã rỗng, thuộc luồng khác). */
export const MA_GIAY_TO_DA_AN_DANH = "giay_to_da_an_danh";
export const CAU_GIAY_TO_DA_AN_DANH = "Giấy tờ này đã được xoá dữ liệu theo yêu cầu của chính chủ nên không xoá thêm được.";
/** Lời báo của trigger `xoa_gtn_trash_da_an_danh` (migration 0203): KHÁC «da_xoa: » và «chua_tat: » — route Xoá dịch sang 409 `MA_GIAY_TO_DA_AN_DANH` (chỉ vấp khi đua; route kiểm trước). */
export const laLoiGiayToDaAnDanh = (e: unknown): boolean => /\bda_an_danh:/.test(e instanceof Error ? e.message : String(e));
/** Lệnh Khôi phục không có dòng mở (đã khôi phục / chưa từng xoá). */
export const CAU_XE_KHONG_O_THUNG_RAC = "Xe này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.";
export const CAU_GIAY_TO_KHONG_O_THUNG_RAC = "Giấy tờ này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.";
export const CAU_DIA_DIEM_KHONG_O_THUNG_RAC = "Địa điểm này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.";

// ---- Chuyến xe, điểm đến, khu vực địa điểm, nhóm dịch vụ, đặc điểm dịch vụ — ADR-0267 bản một (kế hoạch docs/superpowers/plans/2026-12-11-phu-not-nut-xoa-ban-mot.md, mục «Tên đã chốt»).
// CHỜ CHỦ CHỌN (AI viết 2026-12-12), khai bảng tham chiếu. Chuyến xe: máy chủ KHÔNG tự huỷ (ADR-0267 Đ3) nên câu «chưa huỷ» là câu người dùng gặp thật (mã máy chung `MA_CHUA_TAT`).
// Bốn loại còn lại xoá MỘT bước: lô Xoá tự tắt rồi mới chèn dấu, các câu «vừa được bật lại» chỉ hiện khi trigger `*_chua_tat` của migration 0237 vấp do đua. ----
export const CAU_CHUYEN_CHUA_HUY = "Chuyến này chưa huỷ và chưa kết thúc. Hãy huỷ chuyến ở màn «Điều phối xe» trước rồi mới xoá.";
/** «Đã nghỉ» của chuyến xe — CÙNG định nghĩa với trigger `vc_trip_trash_chua_tat` (bài src/audit-invariants.test.ts so từng chữ với câu soát dữ liệu). */
export const TRANG_THAI_CHUYEN_DA_NGHI = ["CANCELLED", "ENDED", "ENDED_INTERRUPTED"] as const;
export const chuyenDaNghi = (c: { status: string }): boolean => (TRANG_THAI_CHUYEN_DA_NGHI as readonly string[]).includes(c.status);
export const CAU_DIEM_DEN_CHUA_TAT = "Điểm đến này vừa được bật lại nên chưa xoá được. Tải lại rồi thử xoá lần nữa.";
export const CAU_KHU_VUC_CHUA_NGUNG = "Khu vực này vừa được dùng lại nên chưa xoá được. Tải lại rồi thử xoá lần nữa.";
export const CAU_NHOM_CHUA_TAT = "Nhóm dịch vụ này vừa được bật lại nên chưa xoá được. Tải lại rồi thử xoá lần nữa.";
export const CAU_DAC_DIEM_CHUA_TAT = "Đặc điểm này vừa được bật lại nên chưa xoá được. Tải lại rồi thử xoá lần nữa.";
/** Lệnh Khôi phục không có dòng mở (đã khôi phục / chưa từng xoá). */
export const CAU_CHUYEN_KHONG_O_THUNG_RAC = "Chuyến xe này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.";
export const CAU_DIEM_DEN_KHONG_O_THUNG_RAC = "Điểm đến này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.";
export const CAU_KHU_VUC_KHONG_O_THUNG_RAC = "Khu vực này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.";
export const CAU_NHOM_KHONG_O_THUNG_RAC = "Nhóm dịch vụ này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.";
export const CAU_DAC_DIEM_KHONG_O_THUNG_RAC = "Đặc điểm này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.";
/** Khung route chưa dựng thân (Task 1 của kế hoạch 2026-12-11): 503 từ chối kín. Task dựng xong thân thì bỏ khỏi tệp route của mình; Task 5 xoá hằng khi không còn ai dùng. */
export const MA_CHUA_DUNG_XOA = "chua_dung";
export const CAU_CHUA_DUNG_XOA = "Chức năng xoá loại dữ liệu này chưa sẵn sàng. Thử lại sau.";
