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
