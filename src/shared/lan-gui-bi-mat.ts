// LỚP CHỐNG GHI TRÙNG (ADR-0094 đ5; đặc tả §3.2 mục 6) — danh sách route dùng ở MÁY KHÁCH (`web/api.ts` qua src/shared/lan-gui-ve.ts). Một nguồn, dùng
// chung máy chủ (bài kiểm) và giao diện.
//  - `BI_MAT`: route có THÂN chứa bí mật ít khả năng (PIN, số giấy tờ của người) — vé chỉ giữ trong BỘ NHỚ của trang, không bao giờ ghi localStorage (mã băm
//    SHA-256 của thân dò ngược được khi giá trị gốc chỉ có ít khả năng). Bài src/shared/lan-gui-ve.test.ts (T16) QUÉT mã route: route ghi có đăng
//    nhập mà thân handler kiểm PIN (isValidPin / validateNewPin / validateFreshPin / verifyPinThrottled) hoặc đường dẫn có `/documents` mà thiếu ở đây ⇒
//    đỏ. Bí mật kiểu KHÁC (không qua các hàm đó) vẫn DỰA VÀO KỶ LUẬT.
//  - `KHONG_VE`: route ghi CÔNG KHAI (đăng nhập…) — máy chủ không áp lớp vé ở đó (không có tài khoản làm phạm vi) ⇒ máy khách không sinh vé, không lưu gì
//    (thân đăng nhập có PIN). Phải bằng đúng tập route ghi `public` (bài kiểm đối chiếu với src/lan-gui-phu-route.test.ts).

export interface MauRoute {
  readonly method: "POST" | "PUT" | "PATCH" | "DELETE";
  readonly path: string;
}

// Mọi route bí mật hôm nay đều là POST — liệt kê ĐƯỜNG DẪN rồi dựng mẫu như KHONG_VE dưới đây (gói trang nào cũng nhúng danh sách này; lát H-2 kho tệp thêm route
// thứ 14 làm gói Đơn hàng vượt trần của src/goi-trang-nhe.test.ts — viết gọn thay vì nới trần). Route bí mật bằng phương thức khác thì đổi lại dạng đầy đủ.
export const BI_MAT: readonly MauRoute[] = [
  // Vòng sửa 1 Task 15: viết chung tiền tố (CÙNG tập đường dẫn như trước — chỉ gọn gói trang) để thêm route nhận lời mời mà gói Đơn hàng không vượt trần.
  // /api/account/…: PIN (change-pin, passkeys/options — bật Face ID điều 2a, pin-by-passkey); ADR-0074: mã 6 số / mã dự phòng (mfa/totp/confirm, mfa/recovery/regenerate, mfa/remove);
  // Phần C Task 3: email đầy đủ + mã (mfa/email/start, mfa/email/confirm). ADR-0259: email đăng nhập + PIN / mã (email-dang-nhap/gui-ma, xac-nhan).
  ...["change-pin", "passkeys/options", "pin-by-passkey", "mfa/totp/confirm", "mfa/recovery/regenerate", "mfa/remove", "mfa/email/start", "mfa/email/confirm", "email-dang-nhap/gui-ma", "email-dang-nhap/xac-nhan"].map((d) => `/api/account/${d}`),
  "/api/staff/:id/reset-pin",
  "/api/ve/quet", // ADR-0175 Đ3: thân có mã vé
  // Giấy tờ của người (bài T16 bắt): thêm, gia hạn, sửa, xem đủ số; ADR-0123 (lát H-2): `/tep` = ảnh giấy tờ (base64).
  ...["", "/:did/renew", "/:did/correct", "/:did/reveal", "/:did/tep"].map((d) => `/api/parties/:id/documents${d}`),
  "/api/parties/cua-toi/phieu", // ADR-0124 (lát H-3): phiếu tự khai có số giấy tờ / ngày sinh / địa chỉ — T16 bắt qua kiemPhieuTuKhai
  "/api/parties/xac-minh/:pid/xem-so", // ADR-0125 (lát H-4): THÂN RỖNG, số đủ nằm ở PHẢN HỒI (không phải thân gửi đi) — giữ dòng vì kế hoạch đòi; không bài nào canh dòng này (dựa vào kỷ luật, vòng sửa 1 m-1)
  "/api/to-chuc/loi-moi/nhan", // ADR-0213 Đ7.4 (Task 15 vòng sửa 1, I2): thân có mã vào tổ chức 8 ký tự (ít khả năng, băm SHA-256 của thân dò ngược được)
  "/api/dang-ky/phieu/gui", // ADR-0257 Đ7: thân mang mã PIN khi công tắc «Mở tài khoản ngay» bật. Route công khai nên cũng ở KHONG_VE (không vé) — dòng này là khai báo, máy khách không lưu gì
  "/api/auth/quen-pin/dat-pin", // ADR-0263 rào nới (1): thân mang mã PIN mới và mã email. Route công khai nên cũng ở KHONG_VE — dòng này là khai báo, máy khách không lưu gì
].map((path): MauRoute => ({ method: "POST", path }));

// Mọi route ghi công khai hôm nay đều là POST — liệt kê ĐƯỜNG DẪN rồi dựng mẫu (gói trang nào cũng nhúng danh sách này: viết gọn để gói Đơn hàng không vượt
// trần dung lượng của src/goi-trang-nhe.test.ts — Phần C thêm route thứ 9). Route công khai bằng phương thức khác thì đổi lại dạng đầy đủ.
// Viết chung tiền tố `/api/auth/`, `/api/dang-ky/` (đăng xuất khỏi phiếu đăng ký 10/12/2026: route thứ 17 làm gói Đơn hàng vượt trần 14 byte; gọn tiền tố thay vì nới trần).
export const KHONG_VE: readonly MauRoute[] = [
  ...[
    "login",
    "passkey/options",
    "passkey/login",
    "logout",
    "session-ended",
    "mfa/verify", // bước hai đăng nhập (ADR-0074): thân có mã TOTP / mã email / mã dự phòng — không vé, không lưu gì
    "mfa/enroll/start", // bật lại lớp hai ở bước đăng nhập (ADR-0074 đ5, Task 6): công khai, cookie chờ "enroll"
    "mfa/enroll/confirm", // như trên; thân có mã TOTP — không vé, không lưu gì
    "mfa/email", // gửi mã email ở bước hai (ADR-0074 đ4, Phần C): công khai, cookie chờ "verify" — không vé, không lưu gì
    "quen-pin/gui-ma", // ADR-0263: «Quên mã PIN» — người chưa đăng nhập; thân có email, mã, PIN mới — không vé, không lưu gì
    "quen-pin/dat-pin",
  ].map((d) => `/api/auth/${d}`),
  // ADR-0206 Đ6, ADR-0208 Đ2: người đăng ký chưa có tài khoản — công khai, cookie đăng ký; thân có email, mã, ảnh giấy tờ, số giấy tờ (gửi) — không vé, không lưu gì.
  ...["ma", "xac-nhan", "phieu", "phieu/tep", "phieu/gui", "phieu/rut", "phieu/dat-pin", "phien/thoat"].map((d) => `/api/dang-ky/${d}`),
].map((path): MauRoute => ({ method: path.endsWith("/phieu") ? "PUT" : "POST", path })); // «…/phieu» là lưu nháp (PUT, cùng đường với GET); còn lại POST

/** Đường dẫn thật (có thể kèm `?query`) có khớp MẪU route không — `:x` khớp đúng một đoạn không rỗng. */
export function khopMau(mau: string, duongDan: string): boolean {
  const p = mau.split("/");
  const s = duongDan.split("?")[0]!.split("/");
  return p.length === s.length && p.every((d, i) => (d.startsWith(":") ? s[i]!.length > 0 : d === s[i]));
}
const thuoc = (ds: readonly MauRoute[], method: string, duongDan: string): boolean => ds.some((m) => m.method === method && khopMau(m.path, duongDan));
export const laRouteBiMat = (method: string, duongDan: string): boolean => thuoc(BI_MAT, method, duongDan);
export const laRouteKhongVe = (method: string, duongDan: string): boolean => thuoc(KHONG_VE, method, duongDan);
