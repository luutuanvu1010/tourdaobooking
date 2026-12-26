// Ngày khởi hành của đơn MỚI ở form lập đơn (ADR-0293 Đ2, chủ 26/12/2026): đã chọn ngày thì không được ở quá khứ; CHƯA chọn ngày vẫn lưu nháp được như trước. Thuần, không I/O.
// `today` do nơi gọi cấp (`vnToday(new Date())`, giờ VN). Chỉ là tiện dụng ở form: cổng thật là bước xác nhận (máy chủ và CSDL từ chối đơn không ngày hoặc ngày đã qua).
import { isISODate } from "./vn-date.ts";

export const CAU_NGAY_KHOI_HANH_QUA_KHU = "Ngày khởi hành không được ở quá khứ — chọn hôm nay hoặc ngày sau.";

/** Câu lỗi (null = hợp lệ hoặc chưa chọn ngày) cho ngày khởi hành của một đơn mới. */
export function loiNgayKhoiHanhDonMoi(ngay: string | null | undefined, today: string): string | null {
  const n = (ngay ?? "").trim();
  return isISODate(n) && n < today ? CAU_NGAY_KHOI_HANH_QUA_KHU : null;
}
