// «Ngừng bán theo ngày» (ADR-0220) phía form lập đơn: ẩn dịch vụ khỏi ô chọn khi NGÀY ĐI đã chọn nằm trong khoảng ngừng bán. Thuần, không I/O. Chỉ là cách HIỂN THỊ —
// cổng thật là máy chủ (409 `sales_paused_date` ở mọi cửa ghi đơn), nên trang mở sẵn từ trước khi khoảng được đặt vẫn bị chặn khi ghi.

export interface CoKhoangNgungBan { code: string; ngungBanNgay?: readonly { tu: string; den: string }[] }

/** Ngày "YYYY-MM-DD" (so chuỗi, gồm hai đầu) nằm trong một khoảng ngừng bán của dịch vụ. Chưa có ngày ⇒ false (chưa biết ngày nào mà ẩn). */
export function dangNgungBanNgay(dv: CoKhoangNgungBan, ngay: string | null | undefined): boolean {
  if (!ngay || !dv.ngungBanNgay) return false;
  return dv.ngungBanNgay.some((k) => ngay >= k.tu && ngay <= k.den);
}

/** Bỏ dịch vụ đang ngừng bán đúng ngày đi; giữ thứ tự phần còn lại. */
export function locDichVuConBan<T extends CoKhoangNgungBan>(ds: readonly T[], ngay: string | null | undefined): T[] {
  return ds.filter((d) => !dangNgungBanNgay(d, ngay));
}
