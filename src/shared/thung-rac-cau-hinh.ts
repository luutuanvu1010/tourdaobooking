// THÙNG RÁC CỦA CẤU HÌNH (ADR-0238 Phần 3; kế hoạch docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-3-cau-hinh.md): phần chung THUẦN của lệnh Xoá / Khôi phục cấu hình và của cổng ghi
// `ctx.chanGhiCauHinhDaXoa` (ruling 1). Task 2 dựng phần DỊCH VỤ; Task 3 thêm loại đối tác, cấp, mức vào `LoaiCauHinhXoa` (mỗi loại thêm một khoá ở mọi bảng `Record` dưới — typecheck
// ép đủ; gốc lắp ráp `src/index.ts` rẽ nhánh theo loại, loại chưa dựng ⇒ ném ⇒ 503, từ chối kín).
// Mã chặn «còn vướng» (`DAU_VUONG_XOA`, `CAU_VUONG_XOA`) ở src/shared/thung-rac-ho-so.ts (tiền tố dv_ cho dịch vụ) — dùng lại `loaiVuongXoa`, `vuongTuDem`, `thanVuongXoa`, `vuongSauGac`.
// KHÔNG thêm gì vào src/shared/thung-rac.ts: tệp đó nằm trong gói trang Đơn hàng (trần dư 0 byte). Import kèm đuôi .ts. Test cạnh tệp: thung-rac-cau-hinh.test.ts.

/** Loại cấu hình xoá được: dịch vụ (Task 2); vai trò — loại đối tác của bảng hoa hồng, cấp độ đại lý, mức hoa hồng (Task 3). */
export type LoaiCauHinhXoa = "dich_vu" | "loai_doi_tac" | "cap" | "muc";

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
export const CAU_MUC_CON_AP = "Mức này còn hiệu lực hoặc sắp áp. Hãy «Ngừng» mức (ngày cuối là hôm qua hoặc trước đó) rồi mới xoá.";
export const CAU_MUC_KHONG_O_THUNG_RAC = "Mức hoa hồng này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.";
