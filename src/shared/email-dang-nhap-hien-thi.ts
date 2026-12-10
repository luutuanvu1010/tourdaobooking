// Khối «Email đăng nhập» ở trang Tôi (ADR-0259 Đ2.1, Đ7): luật thuần phía giao diện. Máy chủ kiểm lại đúng khuôn này (route gửi mã); đây chỉ để báo sớm tại chỗ.
// Tệp riêng (không gộp vào `dinh-danh-dang-nhap.ts`): chỉ `web/account.ts` nhập, không vào gói trang Đơn hàng (trần `src/goi-trang-nhe.test.ts`).
import { chuanHoaEmailDangNhap } from "./dinh-danh-dang-nhap.ts";

/** Khuôn chặt `a@b.c` của lớp hai (cùng mẫu `EMAIL_RE` ở `src/modules/auth/mfa-email.ts`). */
const KHUON_CHAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Chữ ở ô email ⇒ email đăng nhập đã chuẩn hoá, hoặc null nếu sai dạng: NFC, bỏ khoảng trắng đầu cuối, khuôn chặt `a@b.c`, không dấu phẩy (gõ hai địa chỉ),
 * không quá 200 ký tự (đếm sau NFC), rồi `chuanHoaEmailDangNhap` (chữ thường; cùng luật cột `staff.login_email`).
 */
export function emailDangNhapTuO(raw: string): string | null {
  const e = raw.normalize("NFC").trim();
  if (!KHUON_CHAT.test(e) || e.includes(",") || e.length > 200) return null;
  return chuanHoaEmailDangNhap(e);
}

/** Chữ khi tài khoản chưa có email đăng nhập (chờ chủ chọn — bảng tham chiếu «Email đăng nhập»). */
export const CHUA_CO_EMAIL_DANG_NHAP = "Chưa có";

/** Dòng email đang dùng ở khối «Email đăng nhập»: địa chỉ đầy đủ (chỉ chính chủ xem trang Tôi của mình) hoặc «Chưa có». */
export const dongEmailDangNhap = (loginEmail: string | null | undefined): string => loginEmail || CHUA_CO_EMAIL_DANG_NHAP;
