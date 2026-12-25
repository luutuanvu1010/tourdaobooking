// CHỮ TẠM của ADR-0283 / ADR-0284 (kế hoạch 2026-12-25, luật 3): câu người dùng đọc được mà hai ADR CHƯA định. Gom ở MỘT tệp để điều phối trình chủ chọn một lần; chủ chọn xong thì
// chuyển sang chỗ ở chính thức, vào bảng tham chiếu, và xoá tệp này. Ở lát L9 tệp này phải không còn. Đừng thêm chữ đã có trong ADR vào đây.
// Chưa ai thấy các câu này trên bản chạy thật khi chưa đặt mốc bắt đầu, trừ người tự gọi lệnh đặt mốc.
/** Nhãn nhật ký của lệnh đặt mốc (hằng riêng: `audit-actions.ts` đi vào nhiều gói trang, chỉ mang theo đúng một câu). */
export const NHAN_TAM_NHAT_KY_DAT_MOC = "Đặt ngày bắt đầu sổ chỉ ghi đối tác với Tour Đảo";
export const CHU_TAM = {
  /** Chi tiết nhật ký: đặt ngày / dừng. */
  apDungTu: (ngay: string) => `áp dụng từ ${ngay}`,
  dung: "dừng, đơn xác nhận sau đó theo cách cũ",
  /** 403 của lệnh đọc và đặt mốc. */
  chiQuanTriHeThong: "Chỉ Quản trị hệ thống được xem và đặt ngày bắt đầu này.",
  /** 400: thân sai, ngày sai. */
  ngaySai: "Ngày bắt đầu không hợp lệ.",
  /** 400: ngày trước hôm nay. */
  ngayLui: "Ngày bắt đầu không được trước hôm nay.",
  /** 409: người khác vừa đổi. */
  vuaDoi: "Ngày bắt đầu vừa được người khác đổi — tải lại rồi thử lại.",
  /** 503 khi xác nhận đơn mà không đọc được mốc (không đoán luật của đơn). */
  chuaDocDuocMoc: "Chưa đọc được cài đặt sổ công nợ — thử lại sau ít phút.",
  /** 409: đơn theo luật sổ mới đổi bên đặt sang hồ sơ không phải đối tác trả phí. */
  doiBenDatCanDoiTac: "Đơn này ghi nợ cho đối tác nên chỉ đổi được sang một đối tác khác.",
} as const;
