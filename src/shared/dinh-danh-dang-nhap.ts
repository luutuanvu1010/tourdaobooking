// Ô định danh của màn Đăng nhập (ADR-0257 Đ6.2): MỘT ô nhận số điện thoại HOẶC email đăng nhập. Có «@» ⇒ email (tra `staff.login_email`), không ⇒ số như trước.
// Thuần, dùng chung máy chủ (staff, auth) ↔ giao diện (web/login.ts). Không tra gì, không nói định danh nào có tài khoản.
import { normalizePhone } from "./phone.ts";

export type DinhDanhDangNhap = { kieu: "SO"; so: string } | { kieu: "EMAIL"; email: string };

/**
 * Email đăng nhập đã chuẩn hoá (bỏ khoảng trắng đầu/cuối, chữ thường) nếu đúng dạng cột `staff.login_email` (migration 0228: 3–200 ký tự, «@» không đứng đầu) và không có khoảng
 * trắng bên trong; sai dạng ⇒ null. Chữ thường hoá trước khi tra VÀ trước khi đếm lần thử: mỗi cách viết hoa của cùng một địa chỉ không được thêm lượt dò PIN.
 */
export function chuanHoaEmailDangNhap(raw: string): string | null {
  const e = raw.trim().toLowerCase();
  if (e.length < 3 || e.length > 200 || e.indexOf("@") < 1 || /\s/.test(e)) return null;
  return e;
}

/** Đọc chữ người dùng gõ: có «@» ⇒ email đăng nhập, không ⇒ số điện thoại (chuẩn hoá như hôm nay). Sai dạng ⇒ null (máy chủ vẫn chạy PIN giả, trả cùng thân 401). */
export function docDinhDanh(raw: string): DinhDanhDangNhap | null {
  if (raw.includes("@")) {
    const email = chuanHoaEmailDangNhap(raw);
    return email === null ? null : { kieu: "EMAIL", email };
  }
  const so = normalizePhone(raw);
  return so === null ? null : { kieu: "SO", so };
}

/** Màn Đăng nhập: nút «Đăng nhập» bấm được khi ô định danh có vẻ đủ — số có từ 10 chữ số, hoặc email đúng dạng. Máy chủ kiểm lại. */
export const dinhDanhCoVeDu = (raw: string): boolean => (raw.includes("@") ? chuanHoaEmailDangNhap(raw) !== null : raw.replace(/\D/g, "").length >= 10);

/**
 * Lọc chữ đang gõ ở ô định danh của màn Đăng nhập: chỉ chữ số và dấu cách ⇒ như ô số cũ (tối đa 13 ký tự); có chữ cái, «@» hay ký tự khác ⇒ coi là email đang gõ (hoặc số
 * dạng +84), giữ nguyên, tối đa 200 ký tự. Không ép bàn phím số. Máy chủ chuẩn hoá lại.
 */
export const locODinhDanh = (v: string): string => (/^[\d\s]*$/.test(v) ? v.slice(0, 13) : v.slice(0, 200));

/** Dòng chỉ đọc ở trang Tôi (ADR-0257 Đ6.3) cho tài khoản có email đăng nhập: «Đăng nhập bằng: số … hoặc email …» (chữ chờ chủ chọn — bảng tham chiếu). */
export const cauDangNhapBang = (so: string, email: string): string => `Đăng nhập bằng: số ${so} hoặc email ${email}`;

/**
 * Khoá sessionStorage để màn Đăng nhập điền sẵn ô định danh sau màn «Tài khoản đã mở» của trang đăng ký (ADR-0257 Đ7). Trang đăng ký ghi email người đó vừa dùng; màn Đăng nhập
 * đọc MỘT lần rồi xoá. Không qua địa chỉ trang (không để email vào lịch sử, nhật ký máy chủ).
 */
export const KHOA_DIEN_SAN_DANG_NHAP = "td_dien_san_dang_nhap";
/**
 * Khoá sessionStorage để trang «Quên mã PIN» (ADR-0263 Đ3, Đ5) điền sẵn email: màn Đăng nhập (ô định danh có «@») và bước báo trùng của trang đăng ký ghi; trang Quên mã PIN đọc MỘT lần
 * rồi xoá. Không qua địa chỉ trang (khuôn KHOA_DIEN_SAN_DANG_NHAP).
 */
export const KHOA_DIEN_SAN_QUEN_PIN = "td_dien_san_quen_pin";
