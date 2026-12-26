// Nhãn của số nợ đối tác với Tour Đảo (giữ dấu, từ Phiếu công nợ) — MỘT nguồn chữ cho cột «Còn thu», trang đơn, Phiếu công nợ và thẻ «Đối tác nợ» của Sổ công nợ.
// Tệp chỉ có chữ, KHÔNG có luật quyền: giao diện (web/) nhập thẳng tệp này; luật «Kế toán thuần» ở no-doi-tac-ke-toan.ts (máy chủ) xuất lại hàm này cho nơi gọi cũ.
// Import kèm đuôi .ts (chạy trực tiếp bằng `node --test`).

/** Nhãn của số nợ (giữ dấu, từ phiếu công nợ): âm ⇒ Tour Đảo nợ đối tác, hiện số dương với nhãn đảo chiều. */
export function nhanNoDoiTac(no: number): { nhan: string; soTien: number } {
  return no < 0 ? { nhan: "Tour Đảo cần trả lại đối tác", soTien: -no } : { nhan: "Đối tác nợ Tour Đảo", soTien: no };
}
/** Nhãn khi CHÍNH đối tác đọc số họ còn nợ (ADR-0280 Đ1 mục 6): dòng chính trang đơn và mục «Công nợ với Tour Đảo». */
export const NHAN_BAN_CON_PHAI_TRA = "Bạn còn phải trả Tour Đảo";
