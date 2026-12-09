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
