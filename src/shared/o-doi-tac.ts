// ADR-0250 lát B (kế hoạch bản 3, Task 7): ô «Đối tác» một ô của màn Tạo đơn (văn phòng) và bảng «Đổi khách» — chữ (mục 7 bản thiết kế, phương án đứng đầu) và luật tự điền
// hai ô khách. Thuần; giao diện ở web/o-doi-tac.ts chỉ dựng DOM. Import kèm đuôi .ts (chạy trực tiếp bằng `node --test`).

/** ADR-0250 Đ3: lưu đơn thiếu đối tác (máy chủ 400) — cũng là câu nhắc dưới ô khi sửa nháp cũ chưa có đối tác. Một nguồn: máy chủ dùng lại hằng này. */
export const CAU_CHON_DOI_TAC = "Chọn đối tác cho đơn.";
export const NHAN_O_DOI_TAC = "Đối tác *";
export const NHAN_THEM_DOI_TAC = "＋ Thêm đối tác mới";
export const NHAN_DIEN_LAI = "Điền lại theo đối tác";
export const CHU_SAP_THANH_DOI_TAC = "sẽ thành đối tác khi lưu";
/** ADR-0250 «Chữ trên màn» câu 1: phản hồi lưu `bookerReused`. */
export const CAU_DUNG_LAI_HO_SO = "Khách này đã có hồ sơ, hệ thống dùng lại.";
/** ADR-0250 «Chữ trên màn» câu 2: 409 `ben_dat_trung_so` kèm danh sách. */
export const CAU_TRUNG_SO = "Có nhiều hồ sơ trùng số này. Chọn một hồ sơ.";
/** Người không xem được hồ sơ (Thực tập) mở đơn đã có bên đặt — máy chủ chỉ trả cờ `coBenDat` (ADR-0250 Đ6, B3-R12). */
export const CHU_DA_CO_DOI_TAC = "Đã có đối tác";

/** Một ô khách: giá trị hiện tại và giá trị đó có do máy tự điền không (ô trống coi như chưa sửa tay). */
export interface OKhach { giaTri: string; tuDien: boolean }
type DoiTacDien = { ten: string; so: string | null };

/** Ô nhận giá trị mới khi đang trống hoặc đang mang giá trị tự điền lần trước; ô đã sửa tay thì giữ. */
const nhan = (o: OKhach): boolean => o.tuDien || o.giaTri.trim() === "";

/**
 * Chọn (hoặc thêm) đối tác xong: «Tên khách đi tour» và «Số điện thoại khách» nhận tên và số chính của đối tác khi ô trống hoặc đang mang giá trị tự điền; ô đã sửa tay giữ nguyên
 * và `hienDienLai` bật (lối «Điền lại theo đối tác»). `so` null = đối tác chưa có số chính (hoặc người xem không được biết số): ô số giữ nguyên.
 */
export function tuDienKhach(truoc: { ten: OKhach; so: OKhach }, doiTac: DoiTacDien): { ten: OKhach; so: OKhach; hienDienLai: boolean } {
  const ten = nhan(truoc.ten) ? { giaTri: doiTac.ten, tuDien: true } : truoc.ten;
  const so = doiTac.so !== null && nhan(truoc.so) ? { giaTri: doiTac.so, tuDien: true } : truoc.so;
  const giuTen = !nhan(truoc.ten) && truoc.ten.giaTri !== doiTac.ten;
  const giuSo = doiTac.so !== null && !nhan(truoc.so) && truoc.so.giaTri !== doiTac.so;
  return { ten, so, hienDienLai: giuTen || giuSo };
}

/** «Điền lại theo đối tác»: ghi đè cả hai ô (kể cả ô đã sửa tay); đối tác không có số ⇒ ô số giữ nguyên. */
export function dienLaiKhach(truoc: { ten: OKhach; so: OKhach }, doiTac: DoiTacDien): { ten: OKhach; so: OKhach } {
  return { ten: { giaTri: doiTac.ten, tuDien: true }, so: doiTac.so !== null ? { giaTri: doiTac.so, tuDien: true } : truoc.so };
}
