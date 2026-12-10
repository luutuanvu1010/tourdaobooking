// Chuẩn hoá SĐT Việt Nam về dạng 0xxxxxxxxx. Trả null nếu không hợp lệ. Logic thuần: nằm ở shared/ vì cả `staff` (đăng nhập) và
// `parties` (liên hệ) dùng, mà `parties` ở đáy đồ thị nên không được import `staff` (ADR-0002).
export function normalizePhone(input: string): string | null {
  let p = input.replace(/[\s.\-()]/g, "");
  if (p.startsWith("+84")) p = "0" + p.slice(3);
  else if (p.startsWith("84") && p.length === 11) p = "0" + p.slice(2);
  return /^0\d{9}$/.test(p) ? p : null;
}

/** ADR-0250 Đ5: câu báo số của HỒ SƠ sai (lập đơn, Danh bạ, tra hồ sơ theo số). */
export const CAU_SO_HO_SO_SAI = "Số điện thoại không hợp lệ (số Việt Nam 10 số, hoặc số nước ngoài dạng +mã nước).";

/**
 * ADR-0250 Đ5 (chủ chọn A, 7/12): số của HỒ SƠ — số Việt Nam ⇒ "0xxxxxxxxx" (như `normalizePhone`); số nước ngoài ⇒ "+<mã nước><số>": tiền tố "+" hoặc "00", mã nước khác 84 và không
 * bắt đầu bằng 0, tổng 8–15 chữ số; mã 84 phải là số Việt Nam hợp lệ. Còn lại null. Số ĐĂNG NHẬP của tài khoản vẫn dùng `normalizePhone` (chỉ số Việt Nam).
 */
export function chuanHoaSoHoSo(input: string): string | null {
  let p = input.replace(/[\s.\-()]/g, "");
  if (p.startsWith("00")) p = "+" + p.slice(2);
  if (!p.startsWith("+")) return normalizePhone(p);
  const so = p.slice(1);
  if (!/^\d+$/.test(so)) return null;
  if (so.startsWith("84")) return normalizePhone(p);
  return /^[1-9]\d{7,14}$/.test(so) ? "+" + so : null;
}
