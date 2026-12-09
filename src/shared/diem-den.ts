// Luật hiện và ẩn ô «Điểm đến» (ADR-0253 Đ1.6): MỘT tệp thuần dùng chung máy chủ và giao diện. Không I/O.
import type { DiemDenDto } from "./contracts.ts";

/** Màn quản lý, danh sách đơn, điều phối, «Chờ nhận»: hiện ô và bộ lọc khi CÓ từ hai điểm đến (kể cả điểm đến đang tắt). */
export function hienBoLocDiemDen(ds: readonly DiemDenDto[]): boolean {
  return ds.length >= 2;
}

/** Form đặt đơn: hiện ô chọn khi có từ hai điểm đến ĐANG BẬT; `chon` chỉ gồm điểm đến đang bật (giữ thứ tự); `macDinh` = mã mang cờ mặc định ("" khi chưa nạp). */
export function diemDenChonDuoc(ds: readonly DiemDenDto[]): { hien: boolean; chon: DiemDenDto[]; macDinh: string } {
  const chon = ds.filter((d) => d.dangBat);
  return { hien: chon.length >= 2, chon, macDinh: ds.find((d) => d.macDinh)?.ma ?? "" };
}

/** Khuôn mã điểm đến do máy cấp (Hiến chương 5.26; tiền tố `DD`). Chỉ kiểm DẠNG — mã có thật hay không do máy chủ tra danh sách. */
export const MA_DIEM_DEN_RE = /^DD_[A-Z]{8}$/;
/** Tham số «mọi điểm đến» của `GET /api/catalog/for-order` (ADR-0253 Đ2.5). */
export const TAT_CA_DIEM_DEN = "tat-ca";
/** Câu báo (ADR-0253 Đ2.5 và mục 7 của bản thiết kế; câu «không có trong danh sách» dùng lại câu của Task 2). */
export const CAU_DIEM_DEN_KHONG_CO = "Điểm đến không có trong danh sách điểm đến.";
export const CAU_DIEM_DEN_CHUA_NHAN_DON = "Điểm đến này chưa nhận đơn.";
export const CAU_DICH_VU_KHAC_DIEM_DEN = "Dịch vụ này thuộc điểm đến khác. Mỗi đơn chỉ đi một điểm đến; hãy lập đơn riêng.";
export const CAU_CHUYEN_KHAC_DIEM_DEN = "Chuyến này thuộc điểm đến khác.";
export const CAU_BO_DICH_VU_TRUOC = "Bỏ các dịch vụ đã chọn rồi mới đổi điểm đến.";

// ---- Luật thuần của các màn (Task 5). Màn chỉ ẨN/HIỆN và điền thân lệnh; máy chủ vẫn quyết mọi luật. -----------------------------------------------------

/** Giá trị bộ lọc dùng chung (danh sách đơn, điều phối, «Chờ nhận», «Đơn của tôi», danh mục): bộ lọc ẩn ⇒ ""; hiện ⇒ mã đã nhớ nếu có trong danh sách, không thì "" (mọi điểm đến). */
export function diemDenLoc(ds: readonly DiemDenDto[], nho: string | null): string {
  return hienBoLocDiemDen(ds) && ds.some((d) => d.ma === nho) ? nho! : "";
}

/**
 * Ô «Điểm đến» của form đặt đơn. Đơn MỚI: giá trị đầu là lựa chọn đã nhớ khi ô hiện và mã đó đang bật, không thì mặc định. SỬA nháp (`cuaDon`): giá trị là điểm đến của
 * đơn; điểm đến đó đã tắt thì vẫn đứng trong ô (giữ thứ tự danh sách) để ô không đổi ngầm sang nơi khác.
 */
export function oDiemDenForm(ds: readonly DiemDenDto[], v: { nho: string | null; cuaDon: string | null }): { hien: boolean; chon: DiemDenDto[]; giaTri: string; macDinh: string } {
  const c = diemDenChonDuoc(ds);
  const chon = v.cuaDon ? ds.filter((d) => d.dangBat || d.ma === v.cuaDon) : c.chon;
  const giaTri = v.cuaDon ?? (c.hien && c.chon.some((d) => d.ma === v.nho) ? v.nho! : c.macDinh);
  return { hien: c.hien, chon, giaTri, macDinh: c.macDinh };
}

/** Tham số điểm đến của `GET /api/catalog/for-order`: mặc định hoặc rỗng ⇒ "" (lời gọi y như trước khi có điểm đến). */
export const thamSoDiemDen = (giaTri: string, macDinh: string): string => (giaTri && giaTri !== macDinh ? `?diemDen=${giaTri}` : "");

/** Người lập đổi ô «Điểm đến» của form: còn dịch vụ ⇒ giữ giá trị cũ và báo; trống ⇒ đổi và nạp lại danh mục. */
export function doiDiemDenForm(v: { hienTai: string; moi: string; soDichVu: number }): { giaTri: string; napLai: boolean; bao: string | null } {
  if (v.moi === v.hienTai) return { giaTri: v.hienTai, napLai: false, bao: null };
  return v.soDichVu > 0 ? { giaTri: v.hienTai, napLai: false, bao: CAU_BO_DICH_VU_TRUOC } : { giaTri: v.moi, napLai: true, bao: null };
}

/** Tạo chuyến (bảng điều phối, màn sửa chuyến): một điểm đến ⇒ không gửi khoá; ≥ 2 ⇒ gửi điểm đến đang lọc; đang lọc «Mọi điểm đến» ⇒ bắt chọn một điểm đến trước. */
export function diemDenTaoChuyen(ds: readonly DiemDenDto[], dangLoc: string): { gui: string | null; phaiChon: boolean } {
  if (!hienBoLocDiemDen(ds)) return { gui: null, phaiChon: false };
  return dangLoc ? { gui: dangLoc, phaiChon: false } : { gui: null, phaiChon: true };
}
