// HỢP ĐỒNG API giữa Worker và giao diện (web/). Chỉ chứa kiểu — không có mã chạy.
// Server khai kiểu trả về theo file này (và `satisfies` ở chỗ trả JSON); web/api.ts re-export. Đổi một bên mà quên bên kia → typecheck báo.
import type { AuditAction, AuditTargetType } from "./audit-actions.ts";
import type { CatalogService, PaxCode, PaxCounts, Prices } from "./order-lines.ts";
import type { FeedbackKind, FeedbackStatus } from "./feedback-catalog.ts";
import type { Priority, TeamRole } from "./ve-ho-tro.ts";
import type { LyDoSuaSai } from "./giay-to.ts";
import type { HinhThucThanhToan } from "./tra-sau.ts";
import type { NhomLyDo } from "./dieu-phoi-kieu.ts";
import type { PermissionCode } from "./permissions.ts";
import type { RoleCode } from "./roles.ts";
import type { BanChup } from "./hoa-hong-dong.ts";
import type { CanThuKhachDto } from "./can-thu-khach.ts";
export type { CanThuKhachDto };
import type { DauXacMinh } from "./dau-xac-minh.ts";
import type { MaintenanceContent } from "./maintenance.ts";
import type { KhungGio, LuaChonDon } from "./khung-gio-don.ts";
import type { QuyTacDuaDon } from "./dua-don-dich-vu.ts";
import type { CaiDatHanMuc } from "./han-muc-tu-choi.ts";
import type { MaLyDoTuChoi } from "./ly-do-tu-choi.ts";

export type { AuditAction, AuditTargetType, FeedbackKind, FeedbackStatus, CatalogService, LyDoSuaSai, PaxCode, PaxCounts, PermissionCode, Prices, RoleCode };

// ---- Nhân viên / phiên -------------------------------------------------------
export interface StaffProfile {
  id: string;
  /** Tên hiển thị lấy từ hồ sơ (pty_party.display_name), không phải cột staff.full_name (cột chết). */
  fullName: string;
  phone: string;
  /** Hồ sơ của tài khoản; null chỉ trong khoảng giữa hai lần triển khai N1 (đặc tả N1 §9). */
  partyId: string | null;
  /** Quyền trong app (ADR-0005), đọc từ stf_permission — KHÔNG phải vai trò hồ sơ (HDV, tài xế…). */
  permissions: PermissionCode[];
  /**
   * ADR-0180 Đ1: mã quyền Toàn quyền đang "xem như" ở phiên này. Chỉ có khi đang đóng vai; lúc đó `permissions` = `[actingRole]` (bộ hiệu lực, do
   * `currentStaff` tính ở MỘT chỗ) và `realPermissions` = quyền thật của tài khoản (cổng bảo trì, route thoát đóng vai xét bộ này).
   */
  actingRole?: PermissionCode;
  realPermissions?: PermissionCode[];
  /**
   * ADR-0187 Đ2.3: khoá các trang người dùng đã chọn cho thanh dưới điện thoại (tối đa 4, thứ tự chọn; «Tôi» luôn có nên không nằm đây). Chỉ có trong hồ sơ của
   * PHIÊN khi đã chọn và KHÔNG đang đóng vai (`currentStaff` bỏ). Khung dùng qua `ghimHieuLuc` — không đọc thẳng.
   */
  thanhDuoi?: string[];
  /**
   * ADR-0257 Đ6.3, ADR-0259: email đăng nhập (chữ thường) — tài khoản do máy mở, hoặc tài khoản đã tự thêm ở trang Tôi; chỉ trong hồ sơ của PHIÊN (`getActiveStaff`); trang Tôi hiện «Đăng nhập bằng: số … hoặc email …».
   * Vắng ⇒ tài khoản chỉ đăng nhập bằng số. Danh sách Quản lý tài khoản không mang trường này.
   */
  loginEmail?: string;
}

/** Hồ sơ đầy đủ cho màn hình quản trị. */
export interface StaffAccount extends StaffProfile {
  active: boolean;
  createdAt: string;
  /** Lần đăng nhập thành công gần nhất (ISO UTC); null = chưa từng đăng nhập (kể từ khi có cột này). Đăng nhập PIN (`POST /api/auth/login`) và đăng nhập Face ID (`POST /api/auth/passkey/login`) đều ghi — đổi PIN/làm mới phiên thì không (ADR-0016). */
  lastLoginAt: string | null;
}

export interface StaffAccountDto extends StaffAccount {
  /** Đang bị khoá đăng nhập do nhập sai PIN quá nhiều lần. */
  locked: boolean;
  /** Số passkey (Face ID) còn hiệu lực. */
  passkeyCount: number;
  /** Vai với Tour Đảo đang mở (ADR-0018). Rỗng = tài khoản chưa chuyển sang cách mới (đang dùng quyền cũ). */
  roles: RoleCode[];
  /** ADR-0213 (Task 14): chỉ ở danh sách Quản lý tài khoản. Không vai riêng nhưng đang là người quản lý hoặc thành viên của một tổ chức ⇒ KHÔNG phải «chưa gán vai trò». */
  lamChoToChuc?: boolean;
}

/** Thân yêu cầu PUT /api/staff/:id/permissions: TOÀN BỘ tập quyền mong muốn (không rỗng). */
export interface StaffPermissionsRequest { permissions: PermissionCode[] }
/** Thân PUT /api/staff/:id/roles: TOÀN BỘ tập vai mong muốn (không rỗng) + chỉnh tay (lý do bắt buộc khi có). */
export interface StaffRolesRequest { roles: RoleCode[]; adds?: PermissionCode[]; removes?: PermissionCode[]; reason?: string }
/** Vai + chỉnh tay đang có; `reason` = lý do của lần chỉnh tay gần nhất (giao diện điền sẵn), null khi không chỉnh tay. */
export interface StaffRolesResponse { roles: RoleCode[]; adds: PermissionCode[]; removes: PermissionCode[]; reason: string | null }

/** `maintenance` chỉ có ở `GET /api/auth/me` (không có ở phản hồi đăng nhập): chế độ bảo trì đang BẬT thì chỉ Toàn quyền mới tới được đây (ADR-0071), để giao diện hiện dải "Đang ở chế độ bảo trì". */
/**
 * `benDatCuaToi` chỉ có ở `GET /api/auth/me` (sổ đại lý đợt 1, Task 11; Ruling 21): khác null khi và chỉ khi máy chủ SẼ ép bên đặt của đơn mới về chính hồ sơ của tài khoản này — tài khoản giữ quyền
 * Đối tác, có hồ sơ, và hồ sơ đang mang ít nhất một vai trong danh sách được hưởng hoa hồng (cùng điều kiện `benDatChoTaiKhoan`). Giao diện chỉ ĐỌC trường này để hiện dòng "Bên đặt: <tên>"; chỉ id + tên, không liên hệ.
 */
/** `PUT /api/account/thanh-duoi` (ADR-0187 Đ2.3): danh sách trang đã lưu (rỗng = về mặc định). Lỗi: 400 invalid_body / too_many, 403 forbidden / acting_role. */
export interface ThanhDuoiRequest { trang: string[] }
export interface ThanhDuoiResponse { trang: string[] }
export interface MeResponse { staff: StaffProfile; maintenance?: MaintenanceStatusDto; benDatCuaToi?: { partyId: string; ten: string } | null;
  /** ADR-0180: vai đang đóng của phiên này (chỉ có khi Toàn quyền đang xem như vai khác); cùng giá trị `staff.actingRole`. */
  actingRole?: PermissionCode }
/**
 * `POST /api/auth/login` khi PIN đúng nhưng CHƯA cấp phiên (ADR-0074 điều 2–3): kèm cookie chờ `td_mfa_pending` (5 phút, chỉ mở `/api/auth/mfa/*`).
 * - `next: "mfa"`: nhập mã ở bước hai (`POST /api/auth/mfa/verify`); `factors` = các cách đang có (luôn kèm "RECOVERY" — mã dự phòng); `emailMask` = email đã che
 *   (`t***@gmail.com`) khi có yếu tố email (Phần C), không bao giờ là email đầy đủ.
 * - `next: "mfa_enroll"`: cửa sổ 24 giờ sau khi Quản trị/Toàn quyền tắt lớp hai — chỉ được bật lại (Task 6).
 * Các phản hồi khác của route: `200 MeResponse` + `td_session`; `403 mfa_setup_required` (nội bộ chưa bật, hết ân hạn).
 */
export type LoginMfaStepResponse =
  | { next: "mfa"; factors: ("TOTP" | "EMAIL" | "RECOVERY")[]; emailMask: string | null }
  | { next: "mfa_enroll" };
/**
 * `POST /api/auth/mfa/verify` — thân `{ method: "TOTP" | "EMAIL" | "RECOVERY", code, trustDevice }`. Đúng mã → `td_session` (+ `td_trusted` nếu chọn tin máy 30
 * ngày). `recoveryLeft`: chỉ khi vừa dùng mã dự phòng — số mã còn lại.
 */
export interface MfaVerifyResponse { staff: StaffProfile; recoveryLeft?: number }
/**
 * `POST /api/auth/mfa/email` (Phần C — ADR-0074 điều 4): gửi mã 6 số tới email của yếu tố EMAIL (cookie chờ purpose "verify"); gửi mã mới huỷ mã cũ. Chỉ trả
 * địa chỉ dạng che. Lỗi: `409 no_email_factor`, `429 too_many_attempts` (3 thư / 15 phút), `502 mail_failed` ("Chưa gửi được email, thử lại hoặc dùng cách khác.").
 */
export interface MfaEmailSendResponse { sent: true; emailMask: string | null }
/**
 * `POST /api/auth/mfa/enroll/confirm` (kế hoạch Task 6) — bật xong lớp hai ở bước đăng nhập (cửa sổ 24 giờ sau khi Quản trị/Toàn quyền tắt): `td_session` (phiên
 * PIN_MFA) + 10 mã dự phòng hiện MỘT lần. `POST /api/auth/mfa/enroll/start` trả `MfaTotpStartResponse` như bật trong phiên.
 */
export interface MfaEnrollConfirmResponse { staff: StaffProfile; recoveryCodes: string[] }
/** Máy được tin của chính mình (không bao giờ kèm token / băm). `thisDevice` = phiên đang dùng được cấp qua máy này (sổ phiên `trusted_device_id`). */
export interface TrustedDeviceDto { id: string; label: string; createdAt: string; lastUsedAt: string; thisDevice: boolean }
/**
 * `GET /api/account/mfa` — khối "Bảo mật đăng nhập" của chính mình (ADR-0074 điều 5). `required`/`graceUntil` = CÙNG luật dải nhắc (`mfaBanner`): nội bộ chưa
 * bật thì bắt buộc, `graceUntil` chỉ có khi còn ân hạn. `allowed` = yếu tố được phép bật (máy chủ tính — Quản trị/Toàn quyền/Kế toán chỉ TOTP). KHÔNG chứa
 * khoá, mã, mã dự phòng, email đầy đủ.
 */
export interface AccountMfaResponse {
  required: boolean;
  graceUntil: string | null;
  /** `emailMask`: địa chỉ của yếu tố EMAIL dạng che (`t***@gmail.com`, Phần C); TOTP → null. */
  factors: { kind: "TOTP" | "EMAIL"; createdAt: string; emailMask: string | null }[];
  allowed: ("TOTP" | "EMAIL")[];
  recoveryLeft: number;
  trustedDevices: TrustedDeviceDto[];
}
/** `POST /api/account/mfa/totp/start` — khoá base32 + `otpauth://` trả MỘT lần (chưa lưu); `setupToken` mang khoá đã mã hoá, ký HMAC, sống 10 phút. */
export interface MfaTotpStartResponse { setupToken: string; secret: string; otpauth: string }
/** `POST /api/account/mfa/totp/confirm` — `recoveryCodes` (10 mã `xxxx-xxxx`) chỉ có khi đây là yếu tố ĐẦU TIÊN; hiện một lần duy nhất. */
export interface MfaTotpConfirmResponse { recoveryCodes?: string[] }
/**
 * `POST /api/account/mfa/email/start` (Phần C Task 3) — thân `{ email, currentCode? }` (`currentCode`: mã ứng dụng xác thực hoặc một mã dự phòng, bắt buộc khi đã
 * có yếu tố). Gửi mã 6 số tới địa chỉ MỚI, CHƯA lưu yếu tố; chỉ trả địa chỉ dạng che. Lỗi: `409 email_not_allowed` (Quản trị/Toàn quyền/Kế toán), `400`,
 * `401 invalid_code`, `429 too_many_attempts`, `502 mail_failed`. `POST /api/account/mfa/email/confirm` — thân `{ email, code }` → `MfaTotpConfirmResponse`
 * (mã dự phòng khi là yếu tố đầu tiên).
 */
export type MfaEmailStartResponse = MfaEmailSendResponse;
/**
 * ADR-0259 — email đăng nhập tự phục vụ ở trang «Tôi». `POST /api/account/email-dang-nhap/gui-ma` — thân `{ email, pin }`: kiểm PIN (bộ chống dò PIN) rồi gửi mã 6 số
 * tới địa chỉ; trả CÙNG một phản hồi kể cả khi địa chỉ đã thuộc tài khoản khác. Lỗi: `400 invalid_input`, `400 same_email` (đã là email đăng nhập của mình),
 * `401 invalid_pin`, `429 too_many_attempts` (kèm Retry-After), `502 mail_failed`. Mọi lỗi theo dạng lỗi chung `{ error, message }`.
 */
export interface EmailDangNhapGuiMaResponse { sent: true }
/**
 * `POST /api/account/email-dang-nhap/xac-nhan` — thân `{ email, code }`. Lỗi: `400 invalid_input`, `401 invalid_code` (sai, hết hạn, mã đã hết dùng),
 * `429 too_many_attempts`, `409 login_email_taken` («Email này đang dùng để đăng nhập một tài khoản khác. Hãy nhập email khác.»). Thành công trả email đăng nhập MỚI (chỉ cho chính chủ).
 */
export interface EmailDangNhapXacNhanResponse { loginEmail: string }
/** `POST /api/account/mfa/recovery/regenerate` — bộ 10 mã mới (bộ cũ hết hiệu lực); hiện một lần duy nhất. */
export interface MfaRecoveryCodesResponse { recoveryCodes: string[] }
/**
 * `GET /api/auth/config` (công khai): khoá site để trang đăng nhập dựng widget Turnstile; null = máy chủ không bật Turnstile (đừng dựng widget, đăng nhập không cần token).
 * `maintenance`: trang đăng nhập hiện banner + đếm ngược khi đang bảo trì. KHÔNG lộ ai được phép.
 */
export interface AuthConfigResponse {
  turnstileSiteKey: string | null;
  maintenance: MaintenanceStatusDto;
  /** Máy chủ bật đăng nhập bằng Face ID — PASSKEY_RP_ID/PASSKEY_ORIGIN hợp lệ. */
  passkey: boolean;
  /** Số phiên bản đang chạy (= APP_VERSION, từ nhật ký thay đổi). Công khai; scripts/kiem-phien-ban.mjs so với bản ở máy trước/sau deploy. */
  version: string;
  /** Tên gọi của hồ sơ công ty chủ (ADR-0024 6.2) — chân trang đăng nhập. null = chưa có / đọc lỗi → trang giữ chữ tĩnh. */
  companyName: string | null;
  /** Mã số thuế của hồ sơ công ty chủ (6.2). null như trên. */
  companyTaxCode: string | null;
  /** SĐT hỗ trợ (10 số) do Toàn quyền lưu ở nội dung màn bảo trì (ADR-0202) — dòng «Hỗ trợ kỹ thuật» dưới nút Đăng nhập; LUÔN có, kể cả khi bảo trì tắt (số công khai). */
  supportPhone: string;
}

// ---- Đăng nhập bằng Face ID (passkey, ADR-0016; đặc tả 2026-09-23-passkey-design.md) ----
export interface PasskeyDto { id: string; label: string; createdAt: string; lastUsedAt: string | null }
export interface PasskeyListResponse { passkeys: PasskeyDto[] }
export interface PasskeyResponse { passkey: PasskeyDto }

// ---- Sổ phiên đăng nhập (ADR-0075 điều 7, 9) ----
export type SessionMethod = "PIN" | "PIN_MFA" | "PIN_TRUSTED" | "PASSKEY";
/**
 * Một dòng sổ phiên. KHÔNG có User-Agent thô (chỉ `deviceLabel`); `ip` chỉ tới chính chủ tài khoản và IT/Toàn quyền (từ điển dữ liệu `aut_session`).
 * `live`/`statusLabel` tính ở máy chủ theo dòng → hạn → lưới `credentials_changed_at` (sessionStatus). `thisDevice` = phiên của chính request này.
 */
export interface SessionDto {
  id: string;
  deviceLabel: string;
  ip: string | null;
  method: SessionMethod;
  methodLabel: string;
  createdAt: string;
  lastSeenAt: string;
  live: boolean;
  statusLabel: string;
  endedAt: string | null;
  thisDevice: boolean;
}
/**
 * Dòng sổ phiên ở màn IT/Toàn quyền (GET /api/sessions): kèm tài khoản. `datLaiPinDuoc` = người xem đặt lại được PIN của chủ phiên (máy chủ tính bằng
 * cùng luật route POST /api/staff/:id/reset-pin: hai ô, không phải chính mình, cấp bậc) — giao diện chỉ hiện nút gộp khi true.
 */
export interface StaffSessionDto extends SessionDto { staffId: string; staffName: string; datLaiPinDuoc: boolean }
/** GET /api/account/sessions — 30 phiên gần nhất của chính mình. */
export interface SessionListResponse { sessions: SessionDto[] }
/** GET /api/sessions — tối đa 200 phiên mới nhất (lọc theo tài khoản / đang hiệu lực). */
export interface StaffSessionListResponse { sessions: StaffSessionDto[] }
/** Chính sách đăng nhập (ADR-0085): một dòng mỗi quyền đặt được (9 mã, thứ tự QUYEN_DAT_DUOC). `banId` = id dòng hiện hành (null = chưa từng đặt = Một máy). */
export interface SessionPolicyRowDto { permissionCode: PermissionCode; label: string; multi: boolean; banId: string | null }
export interface SessionPolicyResponse { rows: SessionPolicyRowDto[] }
/** Xem trước: số phiên sẽ kết thúc và số người bị ảnh hưởng nếu tập "Nhiều máy" thành đúng tập đã chọn. */
export interface SessionPolicyPreviewResponse { soPhien: number; soNguoi: number }
/** Một quyền đổi khi lưu: `banDangXem` = `banId` lúc tải (kiểm phiên bản — khác dòng hiện hành thì 409). */
export interface SessionPolicyChange { permissionCode: PermissionCode; multi: boolean; banDangXem: string | null }
export interface SessionPolicySaveRequest { thayDoi: SessionPolicyChange[] }
export interface SessionPolicySaveResponse { rows: SessionPolicyRowDto[]; soPhien: number; soNguoi: number }
export interface PasskeyDescriptorJson { type: "public-key"; id: string }
/** Cho navigator.credentials.get — mọi trường nhị phân là base64url. */
export interface PasskeyRequestOptionsResponse {
  publicKey: { challenge: string; rpId: string; timeout: number; userVerification: "required"; allowCredentials: PasskeyDescriptorJson[] };
}
/** Cho navigator.credentials.create — mọi trường nhị phân là base64url. */
export interface PasskeyCreationOptionsResponse {
  publicKey: {
    challenge: string;
    rp: { id: string; name: string };
    user: { id: string; name: string; displayName: string };
    pubKeyCredParams: { type: "public-key"; alg: number }[];
    timeout: number;
    attestation: "none";
    authenticatorSelection: { residentKey: "required"; requireResidentKey: true; userVerification: "required" };
    excludeCredentials: PasskeyDescriptorJson[];
  };
}
/** Dạng JSON của PublicKeyCredential gửi lên máy chủ (base64url). */
export interface PasskeyCredentialJson {
  id: string;
  rawId: string;
  type: "public-key";
  response: { clientDataJSON: string; attestationObject?: string; authenticatorData?: string; signature?: string; userHandle?: string | null };
}

// ---- Chế độ bảo trì (src/shared/maintenance.ts; module `maintenance`) ----
export interface MaintenanceStatusDto {
  on: boolean;
  /** Giờ dự kiến hoàn tất (ISO UTC); null khi tắt hoặc bật mà chưa có giờ. */
  endsAt: string | null;
  /** Nội dung màn bảo trì (bản mẫu 2c) — chỉ có khi đang bật. */
  content?: MaintenanceContent;
}
/** `GET`/`PUT /api/maintenance`, `PUT /api/maintenance/content` (chỉ Toàn quyền — ô settings.ops, ADR-0071 điều 3c): `canToggle` luôn true khi qua chốt; `content` luôn có. */
export interface MaintenanceResponse extends MaintenanceStatusDto { canToggle: boolean; content: MaintenanceContent }

// ---- Giao diện công ty (ADR-0087; module `giao-dien`) ----
/** `GET /api/giao-dien` (chỉ Toàn quyền) và thân phản hồi `PUT`: `tokens` = chỉ các núm đã đổi khỏi mặc định, kèm khoá `chu-de` nếu đã chọn chủ đề (ADR-0241); `version` = khoá lạc quan (ETag của CSS nay theo băm nội dung, không theo version — ADR-0241 Đ(e)). */
export interface GiaoDienDto { tokens: Record<string, string>; version: number }
/** Thân `PUT /api/giao-dien`: `version` = bản đang xem; lệch → 409 `stale`. */
export interface GiaoDienPutBody { tokens: Record<string, string>; version: number }
/** Thân lỗi 400 của `PUT /api/giao-dien`: `loi` liệt kê từng ô sai (`khoa` null = lỗi chung, vd cặp màu khó đọc không gắn một ô). */
export interface GiaoDienLoiBody { error: { code: "invalid_input"; message: string; loi: { khoa: string | null; message: string }[] } }

// ---- Chính sách giao diện theo màn × trường × quyền (ADR-0194 đợt 1; module `giao-dien`) ----
/** Một trường khác mặc định, đã giải cho CHÍNH người gọi (hợp của mọi quyền của họ). `GET /api/cai-dat/giao-dien` (mọi tài khoản đăng nhập, `no-store`); bảng rỗng ⇒ `truong: []`. */
export interface ChinhSachGiaoDienDto {
  /**
   * `dieuKien` (ADR-0195 Đ2) có mặt ⇒ mục này là kết quả CHO DỊCH VỤ thoả điều kiện đó (mã: `DICH_VU_KHONG_DON` | `DICH_VU_CO_DON`); vắng ⇒ kết quả không điều kiện. Giao diện tra điều kiện dịch vụ đang thoả trước,
   * không có mục điều kiện thì rơi về mục không điều kiện (`traCuuChinhSach` ở `src/shared/ui-truong.ts`).
   */
  truong: { man: string; truong: string; an: boolean; batBuoc: boolean; dieuKien?: string }[];
}
/** Một dòng chính sách đang hiệu lực của một ô (màn × trường × quyền × điều kiện); `cheDo` = HIEN | AN | BAT_BUOC | TUY_CHON; `dieuKien` null = luôn áp (ADR-0195). */
export interface DongChinhSachDto { man: string; truong: string; quyen: string; cheDo: string; dieuKien: string | null }
/** Một mục danh mục (`src/shared/ui-truong.ts`) kèm cờ cho phép — màn chỉnh chỉ cho chọn đúng những gì cờ cho. */
export interface MucTruongUiDto {
  man: string; truong: string; loai: "nhap" | "xem"; anDuoc: boolean; boBatBuocDuoc: boolean;
  /** Mã các điều kiện mục này nhận (ADR-0195); rỗng = chỉ dòng không điều kiện. */
  dieuKien: string[];
  /** Tên khoá phẳng gửi lên máy chủ của trường cấp dịch vụ (`services[].note`…); null với trường cấp đơn / cột xem. */
  khoaGui: string | null;
}
/** `GET /api/cai-dat/giao-dien/tat-ca` (chỉ Toàn quyền): danh mục, các dòng khác mặc định đang hiệu lực, mã quyền hợp lệ. */
export interface ChinhSachGiaoDienTatCaDto { danhMuc: MucTruongUiDto[]; dong: DongChinhSachDto[]; quyen: string[] }
/** Thân `POST /api/cai-dat/giao-dien` (chỉ Toàn quyền): một lô dòng cho MỘT màn; cả lô hợp lệ mới ghi. Trả `ChinhSachGiaoDienTatCaDto`. */
export interface ChinhSachGiaoDienRequest { man: string; thayDoi: { truong: string; quyen: string; cheDo: string; dieuKien?: string | null }[] }
/** Thân `POST /api/cai-dat/giao-dien/khoi-phuc` (chỉ Toàn quyền): đặt lại MẶC ĐỊNH mọi ô của một màn. */
export interface ChinhSachGiaoDienKhoiPhucRequest { man: string }

// ---- Công tắc "Dịch vụ nhập tay" (ADR-0061 điều 6; module `orders`) ----
/**
 * `GET`/`POST /api/cai-dat/nhap-tay`: `batNhapTay` = công tắc đang BẬT; `duocDung` = CHÍNH người gọi có được nhập tay không (`duocNhapTay` của máy chủ —
 * form lập đơn hiện nút "+ Dịch vụ nhập tay" theo trường này); `doiDuoc` = người gọi bật/tắt được không (ô `settings.ops` — màn cài đặt của Toàn quyền).
 */
export interface NhapTayResponse { batNhapTay: boolean; duocDung: boolean; doiDuoc: boolean }
/** Thân `POST /api/cai-dat/nhap-tay` (chỉ Toàn quyền). */
export interface NhapTayRequest { batNhapTay: boolean }

// ---- Công tắc «Ẩn thông tin khách khi đối tác đặt vé» (ADR-0154 Đ2; module `orders`) ----
/**
 * `GET`/`POST /api/cai-dat/an-thong-tin-khach`: `bat` = công tắc đang BẬT (toàn hệ thống); `apChoToi` = công tắc đang áp cho CHÍNH người gọi = `bat` VÀ tài khoản giữ quyền Đối tác thuần
 * (`apCongTacAnKhach`, C2 — tài khoản lai không bị áp); form Tạo đơn ẩn khối Khách hàng, Hành khách đúng khi `apChoToi`, không tự suy từ mã quyền. `doiDuoc` = người gọi bật / tắt được (ô `settings.ops`).
 */
export interface AnThongTinKhachResponse { bat: boolean; apChoToi: boolean; doiDuoc: boolean }
/** Thân `POST /api/cai-dat/an-thong-tin-khach` (chỉ Toàn quyền). */
export interface AnThongTinKhachRequest { bat: boolean }

/**
 * `GET`/`POST /api/cai-dat/bat-buoc-gio-don` (ADR-0193 mục 1): `bat` = công tắc «Bắt buộc giờ đón cho đơn đối tác» đang BẬT (mặc định — hành vi ADR-0154 Đ1.2, Đ1.3); `doiDuoc` = người gọi
 * bật / tắt được (ô `settings.ops`, chỉ Toàn quyền). Công tắc chỉ đổi cờ «cần chốt giờ» của yêu cầu xác nhận chụp SAU lúc đổi; đơn Đối tác chưa giờ vẫn qua văn phòng xét.
 */
export interface BatBuocGioDonResponse { bat: boolean; doiDuoc: boolean }
/** Công tắc «Hiện riêng phí đưa đón trên biên nhận khách lẻ» (ADR-0218 Đ3.4): false = gộp phí vào giá (mặc định). */
export interface PhiDonBienNhanResponse { hienRieng: boolean; doiDuoc: boolean }
export interface PhiDonBienNhanRequest { hienRieng: boolean }
export interface DichVuChuaCoPhiResponse { dichVu: { code: string; name: string }[] }
/** Thân `POST /api/cai-dat/bat-buoc-gio-don` (chỉ Toàn quyền). */
export interface BatBuocGioDonRequest { bat: boolean }

/**
 * `GET`/`POST /api/cai-dat/chan-chua-gio-sat-ngay` (ADR-0227 Đ1): `bat` = công tắc «Chặn đơn chưa có giờ đón khi sát ngày đón» đang BẬT (mặc định — hành vi ADR-0193 câu (ii));
 * `doiDuoc` = người gọi bật / tắt được (ô `settings.ops`, chỉ Toàn quyền). Tắt thì lượt chưa giờ đã vào hạn chốt không còn chặn xác nhận (409 `chua_gio_sat_ngay`).
 */
export interface ChanChuaGioSatNgayResponse { bat: boolean; doiDuoc: boolean }
/** Thân `POST /api/cai-dat/chan-chua-gio-sat-ngay` (chỉ Toàn quyền). */
export interface ChanChuaGioSatNgayRequest { bat: boolean }

/**
 * `GET`/`POST /api/cai-dat/noi-don-doi-tac` (ADR-0221 Đ1): `bat` = công tắc «Đối tác không nhập nơi đón» đang BẬT (mặc định TẮT); `apChoToi` = công tắc đang áp cho CHÍNH người gọi
 * = `bat` VÀ người gọi giữ quyền Đối tác (`holdsPartner`, kể cả tài khoản lai — chủ chọn câu 2) — form Tạo đơn ẩn các ô của lượt đúng khi `apChoToi`, không tự suy từ mã quyền;
 * `doiDuoc` = người gọi bật / tắt được (ô `settings.ops`, chỉ Toàn quyền).
 */
export interface NoiDonDoiTacResponse { bat: boolean; apChoToi: boolean; doiDuoc: boolean }
/** Thân `POST /api/cai-dat/noi-don-doi-tac` (chỉ Toàn quyền). */
export interface NoiDonDoiTacRequest { bat: boolean }
/**
 * `GET`/`POST /api/cai-dat/o-dat-coc-doi-tac` (ADR-0236 Đ1, Đ2): `hien` = công tắc «Ô khách đặt cọc cho đối tác» đang BẬT (mặc định BẬT — lệnh chủ 26/11); `apChoToi` = `hien` VÀ người gọi
 * giữ quyền Đối tác (kể cả tài khoản lai) — form Tạo đơn hiện ô cọc đúng khi `apChoToi`; `doiDuoc` = người gọi bật / tắt được (ô `settings.ops`: chỉ Toàn quyền).
 */
export interface ODatCocDoiTacResponse { hien: boolean; apChoToi: boolean; doiDuoc: boolean }
/** Thân `POST /api/cai-dat/o-dat-coc-doi-tac` (Quản trị, Toàn quyền). */
export interface ODatCocDoiTacRequest { hien: boolean }

/**
 * `GET`/`POST /api/cai-dat/hanh-khach-doi-tac` (ADR-0228 Đ1): `bat` = công tắc «Đối tác không nhập danh sách hành khách» đang BẬT; `apChoToi` = `bat` VÀ người gọi là Đối tác thuần
 * (`apCongTacAnKhach`, cùng luật C2 với công tắc tên, SĐT) — form Tạo đơn ẩn khối Hành khách đúng khi `apChoToi`; `doiDuoc` = ô `settings.ops` (chỉ Toàn quyền).
 */
export interface HanhKhachDoiTacResponse { bat: boolean; apChoToi: boolean; doiDuoc: boolean }
/**
 * `GET`/`POST /api/cai-dat/khong-can-gio-don` (ADR-0228 Đ3): `bat` = công tắc «Đơn đối tác không cần giờ đón» đang BẬT (gieo TẮT); `doiDuoc` = ô `settings.ops`. Bật thì lúc Gửi đơn,
 * lượt đầu có Đón chưa giờ không còn đưa đơn sang văn phòng xét (trừ lượt đã vào hạn chốt).
 */
export interface KhongCanGioDonResponse { bat: boolean; doiDuoc: boolean }
/**
 * `GET`/`POST /api/cai-dat/mien-du-ten-doi-tac` (ADR-0228 Đ2): `bat` = công tắc «Đơn đối tác không cần đủ tên khách» đang BẬT (gieo BẬT — chủ 22/11); `doiDuoc` = ô `settings.ops`.
 * Bật thì đơn do tài khoản Đối tác thuần lập lúc đó mang dấu miễn danh sách (`manifestExempt`, chụp lúc lập).
 */
export interface MienDuTenDoiTacResponse { bat: boolean; doiDuoc: boolean }

// ---- Khung giờ đón (ADR-0134 Đ5, Đ6; module `orders`) ----
/** `GET`/`POST /api/cai-dat/khung-gio-don`: bộ khung đang hiệu lực + câu lưu ý; `doiDuoc` = người gọi đổi được (ô `settings.ops` — chỉ Toàn quyền). */
/** ADR-0254 Đ1.6: `rieng` = điểm đến được hỏi đang theo dòng RIÊNG của nó (false = theo giá trị chung / mặc định; luôn false với `?diemDen=chung`). */
export interface KhungGioDonResponse { khung: KhungGio[]; luuY: string; doiDuoc: boolean; rieng: boolean }
/** Thân `POST /api/cai-dat/khung-gio-don` (chỉ Toàn quyền): 1–12 khung sắp tăng không chồng, câu lưu ý 1–200 ký tự. */
/** ADR-0254 Đ1.6: `diemDen` = mã điểm đến (vắng / null / rỗng = chung cho mọi điểm đến); `dungChung: true` = điểm đến quay về giá trị chung (không cần khung, câu). */
export interface KhungGioDonRequest { khung?: KhungGio[]; luuY?: string; diemDen?: string | null; dungChung?: boolean }
/** Thân `PUT /api/maintenance`. `endsAt` bắt buộc khi `on = true`. */
export interface MaintenanceRequest { on: boolean; endsAt?: string }
/** Thân `error` của phản hồi 503 `maintenance` (mọi `/api/*` cần đăng nhập với người bị chặn, và `POST /api/auth/login`): `endsAt` để giao diện dựng đồng hồ đếm ngược mà không cần gọi thêm. */
export interface MaintenanceErrorBody { code: "maintenance"; message: string; endsAt: string | null; content: MaintenanceContent }
/** `PUT /api/maintenance/content`: đủ 12 ô của `MaintenanceContent` (máy chủ kiểm lại từng ô). */
export type MaintenanceContentRequest = MaintenanceContent;
/**
 * Một dòng của GET /api/staff: `datLaiPinDuoc` = nút "Đặt lại PIN" hiện ở dòng này cho người đang xem — máy chủ tính bằng CÙNG hàm với cổng route reset-pin
 * (`datLaiPinDuoc` của src/shared/roles.ts: cấp dưới, không phải chính mình, tài khoản có quyền tiền chỉ Toàn quyền — ADR-0090 đ2). Giao diện không tự tính.
 */
/**
 * Một dòng của GET /api/staff. `datLaiPinDuoc`, `canResetMfa`: cờ MÁY CHỦ tính theo dòng (giao diện không suy từ mã quyền). `canResetMfa` = route
 * POST /api/staff/:id/mfa-reset sẽ nhận (ADR-0074 đ5, ADR-0090 đ1 iv). `mfa` (kế hoạch Task 6): `enabled` = có ít nhất một yếu tố sống; `graceUntil` = hạn ân
 * hạn đang lưu (có thể đã qua) khi tài khoản nội bộ chưa bật, null khi đã bật hoặc tài khoản bên ngoài.
 */
export interface StaffListRowDto extends StaffAccountDto { /** ADR-0240: nguồn «Quyền xoá» của người giữ mã: `vai_tro` (nhờ vai trò đang bật) hoặc `cap_rieng` (có dòng «Cộng thêm», hoặc cấp tay kiểu cũ); null = không giữ mã. */ quyenXoaNguon: "vai_tro" | "cap_rieng" | null; datLaiPinDuoc: boolean; canResetMfa: boolean; /** ADR-0207 Đ7: tài khoản sinh từ phiếu đăng ký đã duyệt, chưa tự đặt PIN (giao diện gọi «Chưa kích hoạt», không phải «Ngưng»). */ chuaKichHoat: boolean; mfa: { enabled: boolean; graceUntil: string | null }; /** ADR-0210: dấu xác minh của hồ sơ gắn tài khoản (máy chủ tính; null = chưa có hồ sơ). */ dauXacMinh: DauXacMinh | null }
/** `tenVai`: tên HIỆN HÀNH (CSDL) của mọi mã vai tài khoản — giao diện dùng thay ROLES[c].name (Task 3b kế hoạch 2026-10-31). */
export interface StaffListResponse { staff: StaffListRowDto[]; tenVai: Record<string, string>; /** ADR-0240, ADR-0264 Đ3: bốn công tắc «Quyền xoá» theo vai trò (ai giữ account.view cũng đọc được; đổi chỉ Toàn quyền). */ quyenXoaTheoVai: QuyenXoaTheoVaiDong[]; /** ADR-0270: mã tài khoản gốc (không ai gỡ được quyền Quản trị hệ thống, ngưng hay xoá). CHỈ Toàn quyền nhận; người khác và máy chưa có dòng gốc: null. */ taiKhoanGoc: string | null }
/** `POST /api/staff/tai-khoan-goc` (ADR-0270 Đ3; chỉ CHÍNH tài khoản gốc): chuyển vai «tài khoản gốc» sang một Quản trị hệ thống khác đang hoạt động. Lỗi: 403 `forbidden` (không phải gốc), 409 `tai_khoan_goc` (người nhận không hợp lệ). */
export interface DoiTaiKhoanGocRequest { staffId: string }
/** `POST /api/staff/:id/quan-tri-he-thong` (ADR-0270 Đ2; chỉ Quản trị hệ thống): `giu: true` cấp quyền Quản trị hệ thống cho tài khoản, `false` gỡ. Trả `StaffResponse`. Lỗi: mọi lỗi của cửa đổi vai trò / đổi quyền (403, 409 `account_rule`, 409 `tai_khoan_goc`), thêm 409 `quyen_nho_vai_tro` khi quyền đến từ vai trò IT. */
export interface QuanTriHeThongRequest { giu: boolean }
export interface DoiTaiKhoanGocResponse { taiKhoanGoc: string }
/**
 * Một công tắc «Quyền xoá» theo vai trò (ADR-0240). `soNguoiNhoVaiTro` = số tài khoản đang giữ «Quyền xoá» NHỜ vai trò này (quyền gốc ấy + mã) — tính trên quyền hiệu lực.
 * `nguoiDoi` / `luc` = người và lúc đổi gần nhất: CHỈ Toàn quyền nhận `nguoiDoi` (người đổi là Toàn quyền — vai ẩn với người khác, ADR-0042); chưa từng đổi thì cả hai null.
 */
export interface QuyenXoaTheoVaiDong { goc: "ADMIN" | "ACCOUNTING" | "SALES_MANAGER" | "HR"; bat: boolean; soNguoiNhoVaiTro: number; nguoiDoi: string | null; luc: string | null }
/** Con số xem trước và lưu: số người CÓ THÊM, MẤT «Quyền xoá»; số người BỊ ĐĂNG XUẤT vì đang dùng mã email; số tài khoản KIỂU CŨ (chưa gán vai) giữ quyền gốc ấy mà không áp được; số người đang NGƯNG trong số đổi. */
export interface QuyenXoaTheoVaiSo { coThem: number; matDi: number; dangXuat: number; kieuCu: number; ngung: number }
/** `GET /api/staff/quyen-xoa-theo-vai/xem-truoc?vaiTro=ADMIN|ACCOUNTING|SALES_MANAGER|HR&bat=0|1` (chỉ Toàn quyền; không ghi gì). `khongDoi` = công tắc đã ở trạng thái đó. */
export interface QuyenXoaTheoVaiXemTruoc extends QuyenXoaTheoVaiSo { vaiTro: QuyenXoaTheoVaiDong["goc"]; bat: boolean; khongDoi: boolean }
/** `PUT /api/staff/quyen-xoa-theo-vai` (chỉ Toàn quyền): đúng các con số đã xem; lệch ⇒ 409 `xem_truoc_da_doi`; chính sách / vai / quyền đổi chen giữa ⇒ 409 `chinh_sach_da_doi`. */
export interface QuyenXoaTheoVaiRequest { vaiTro: QuyenXoaTheoVaiDong["goc"]; bat: boolean; xemTruoc: QuyenXoaTheoVaiSo }
export interface QuyenXoaTheoVaiResponse extends QuyenXoaTheoVaiSo { rows: QuyenXoaTheoVaiDong[]; /** false khi công tắc đã ở trạng thái đó: không ghi gì, không nhật ký. */ daDoi: boolean }
export interface StaffResponse { staff: StaffAccountDto }
export interface StaffWithPinResponse { staff: StaffAccountDto; pin: string }
/** `POST /api/staff` (ADR-0191): tài khoản xem mọi khách do Nhân sự tạo thì `pin: null` + `choQuanTriCapPin: true` (Quản trị cấp PIN bằng «Đặt lại PIN»). Đường đặt lại PIN vẫn `StaffWithPinResponse`. */
export interface TaoTaiKhoanResponse { staff: StaffAccountDto; pin: string | null; choQuanTriCapPin: boolean }

// ---- Đơn hàng ----------------------------------------------------------------
export type OrderStatus = "draft" | "confirmed" | "cancelled";

export interface OrderItemDto {
  id: string;
  /** Mã dịch vụ nguồn khi dòng sinh từ danh mục; null = nhập tay. */
  catalogCode: string | null;
  /** Loại khách của dòng (dịch vụ tính theo nhóm: "adult" = số khách); null = nhập tay. */
  paxCode: PaxCode | null;
  description: string;
  detail: string | null;
  quantity: number;
  unitPrice: number;
  /** Giá danh mục hiệu lực lúc lập dòng; null = nhập tay. Lệch giá = `unitPrice ≠ catalogPrice` (hàm `priceDeviation` ở order-lines). */
  catalogPrice: number | null;
  lineTotal: number;
}

/** So với danh mục hiện tại — chỉ tính cho đơn nháp, dịch vụ từ danh mục. */
export type CatalogStatus = "ok" | "price_changed" | "unavailable";
export type MissingReason = "no_date" | "past_date" | "too_far" | "no_guests";
export interface TripGapDto { serviceId: string; name: string; reasons: MissingReason[] }
export interface CatalogChangeDto { serviceIndex: number; catalogCode: string; pax: PaxCode; seen: number; current: number }

/** Thông tin chuyến của một dịch vụ (ngày YYYY-MM-DD, giờ HH:MM theo giờ Việt Nam). */
export interface TripInfoDto {
  departDate: string | null;
  departTime: string | null;
  pickupTime: string | null;
  pickupPlace: string | null;
  /** null = cùng ngày khởi hành. */
  checkinDate: string | null;
  checkinTime: string | null;
  checkinPlace: string | null;
  note: string | null;
}

/**
 * Một dịch vụ trong chi tiết đơn. Từ ADR-0047 (phát hành 1): `pickupTime`/`pickupPlace` (kế thừa từ `TripInfoDto`) là DẪN XUẤT của chặng chiều đi đầu
 * (`chieuDiDau`, src/shared/chang-dua-don.ts — nơi = tên điểm danh mục hoặc chữ), không còn đọc từ cột cũ; `legs` = mọi chặng CÒN HIỆU LỰC.
 */
export interface OrderServiceDto extends TripInfoDto {
  id: string;
  kind: "catalog" | "manual";
  catalogCode: string | null;
  name: string;
  /** Chuỗi đơn vị của Sheet lúc lập đơn; "manual" = nhập tay. */
  unit: string;
  pax: PaxCounts;
  items: OrderItemDto[];
  catalogStatus: CatalogStatus | null;
  /** Chặng đưa đón còn hiệu lực (ADR-0047 A1), xếp theo ngày, giờ đón, chiều. Rỗng = không có hẹn đón. */
  legs: LegDto[];
  /** Lựa chọn đón (ADR-0134 Đ1): "Đón" / "Không đón"; null = chưa chọn hoặc đơn lập trước ADR. Nhãn ở `NHAN_LUA_CHON_DON` — không hiện mã. */
  pickupChoice: LuaChonDon | null;
}

export interface OrderDto {
  id: string;
  orderCode: string;
  staffId: string;
  staffName: string;
  /** Hồ sơ người đặt (N2 lát 1, ADR-0011); null = chưa gắn (đơn cũ hoặc bỏ qua). */
  bookerPartyId: string | null;
  /** Nhãn hồ sơ người đặt (view `v_pty_party_label`); null khi chưa gắn. */
  bookerName: string | null;
  /**
   * ADR-0250 Đ6 + phán quyết B3-R12: CHỈ có khi người xem không có quyền xem hồ sơ và không giữ quyền Đối tác (Thực tập) — khi đó `bookerPartyId`, `bookerName` là null và cờ này nói đơn
   * đã có bên đặt chưa. Biểu mẫu thấy cờ thì không gửi khoá bên đặt (máy chủ giữ bên đặt đang lưu).
   */
  coBenDat?: boolean;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  customerNote: string | null;
  subtotal: number;
  discount: number;
  /**
   * Tổng khách phải trả HIỆN HÀNH (sau điều chỉnh) = max(0, tạm tính − giảm giá) — không bao giờ âm (ADR-0109). Ba cột cọc cũ KHÔNG còn trong DTO (ADR-0026 đ9):
   * "đã thu / còn lại" lấy qua route của billing.
   */
  total: number;
  /**
   * Giảm giá hiệu lực = min(giảm giá, tạm tính hiện hành) — ADR-0109 QĐ2; máy chủ tính bằng `effectiveMoney` (không bề mặt nào tự tính). Bằng `discount` trừ khi bớt
   * khách làm tạm tính nhỏ hơn giảm giá. Trang đơn nội bộ vẫn hiện `discount` (giảm giá đã lưu) kèm cảnh báo; biên nhận gửi khách in số này.
   */
  giamGiaHieuLuc: number;
  /**
   * ADR-0251 Q1: phí đưa đón của đơn do BÊN ĐẶT (đối tác được hưởng) trả Công ty — phí KHÔNG nằm trong `subtotal`, `total`, phải thu của khách và giấy gửi khách. Máy chủ tính
   * (`phiThuocBenDat`, src/shared/phi-ben-dat.ts): đơn đã rời nháp theo dấu chụp lúc xác nhận; nháp theo bên đặt hiện là đối tác. `false` = luật cũ (phí trong tổng của khách).
   */
  phiBenDatTra: boolean;
  paymentNote: string | null;
  /**
   * Lời khai «Khách đặt cọc trước» của người lập (ADR-0159): không phải khoản thu. Đơn đã rời nháp theo luật sổ cũ luôn là 0 — tiền đã thu đọc từ sổ, không đọc cột. Đơn theo luật sổ
   * mới (`soLuongA`): số «Đối tác đã thu của khách» đang sống, sửa được sau xác nhận (ADR-0284 Đ3, Đ4), không vào sổ.
   */
  declaredDeposit: number;
  /** Số đối tác «Nhờ Tour Đảo thu hộ lúc check-in» (ADR-0284 Đ3 mục 3); đơn luật sổ cũ luôn 0. `null` = người xem không được nhận số thô (chỉ xem đơn được giao, vd hướng dẫn viên): họ đọc số cần thu ở `GET …/tien-khach`. */
  nhoThuHo: number | null;
  /** CHỈ ở nháp mà lần lưu gần nhất người lập đã thấy ô số nhờ thu hộ: số 0 khi đó là lời của người lập. Vắng = chưa ai xem, form điền sẵn (lời chủ 25/12/2026). */
  daXemThuHo?: true;
  /** ADR-0274: số khai trên là «Khách đặt cọc cho đối tác» (người lập giữ quyền Đối tác — true) hay «Khách thanh toán trước» (false). Chỉ chọn TÊN hiển thị (`nhanSoKhaiCho`). */
  declaredDepositCuaDoiTac: boolean;
  /** Hình thức thanh toán (ADR-0168): `PREPAID` (mặc định) hoặc `CREDIT` (Trả sau). Nhãn hiện cho người dùng: `NHAN_HINH_THUC` (src/shared/tra-sau.ts). */
  paymentTerm: HinhThucThanhToan;
  /** Hạn trả của đơn Trả sau đã xác nhận (mốc ISO UTC, hiện theo giờ Việt Nam — ADR-0172 Đ3); `null` ở đơn Trả trước hoặc đơn chưa xác nhận. */
  hanTra: string | null;
  /** Hết ân hạn (mốc ISO UTC); `null` như `hanTra`. */
  hetAnHan: string | null;
  createdAt: string;
  updatedAt: string;
  confirmedAt: string | null;
  /** Mốc "Đã giao – đã thu đủ" (ADR-0024 đ3) — có ⇒ đơn bị khoá. Nhãn hiển thị suy ra (`nhanTrangThaiDon`, src/shared/trang-thai-don.ts). */
  deliveredAt: string | null;
  /** Mốc "Hoàn thành" (Kế toán). */
  completedAt: string | null;
  /**
   * Phí đưa đón của đơn (Đợt C, ADR-0147, ADR-0203). null = phí chưa áp (chưa bật / trước ngày bắt đầu áp) và đơn không có dòng phí nào. `dong` đọc từ dòng phí ĐÃ LƯU
   * trên đơn (đã cộng vào `subtotal`), không từ chặng đang mở. `thieu` chỉ có ở đơn nháp: chặng chưa tính được phí (tính lúc đọc). `duKien` = đơn còn nháp (chữ «dự kiến»).
   */
  phiDuaDon: PhiDuaDonCuaDonDto | null;
  /** ADR-0253 Đ2.4: điểm đến CHỤP lúc lập (mã + tên hiện hành qua `v_loc_destination`). Màn chỉ hiện nhãn khi có từ hai điểm đến (`hienBoLocDiemDen`). */
  diemDen: { ma: string; ten: string };
}

/**
 * Lý do một lượt đón còn mở máy chưa tính được phí (ADR-0218 Đ1.2): `O_TRONG` = ô giá gốc cần dùng trên Sheet đang trống (hoặc dịch vụ nhập tay, không có giá gốc); `HAI_CAP` = bên đặt là đối tác hai vai
 * trò hai cấp mà chưa có cấp riêng. Không bao giờ lấy 0 đồng. «Thử tra» của pricing có kiểu riêng (`ThuTraPhiDonResponse`).
 */
export type LyDoThieuPhiDonDto = "O_TRONG" | "HAI_CAP";
/** Một dòng phí đưa đón đã lưu trên đơn (một chặng tối đa một dòng). */
export interface PhiDuaDonDto {
  id: string;
  legId: string;
  serviceId: string;
  direction: "OUT" | "RETURN";
  /** Khu vực của dòng bảng phí Đợt C; null với dòng do văn phòng chọn (ADR-0214 — không dùng khu vực). */
  zoneCode: string | null;
  zoneName: string | null;
  /** Kiểu chọn của dòng do văn phòng chọn (ADR-0214): «trong danh sách» hoặc «số khác»; null = dòng bảng phí cũ của Đợt C. */
  loaiChon: "DANH_SACH" | "SO_KHAC" | null;
  /** Nguồn tính của máy (ADR-0218): `DOI_TAY` văn phòng đổi số, `CHUONG_TRINH` chương trình miễn phí, `GIA_GOC` giá gốc trừ mức giảm cấp; null = dòng cũ (ADR-0147 / ADR-0214). */
  nguon: "DOI_TAY" | "CHUONG_TRINH" | "GIA_GOC" | null;
  /** Tên chương trình đã áp (nguồn CHUONG_TRINH). */
  tenChuongTrinh: string | null;
  /** Lý do đổi số (nguồn DOI_TAY) — chữ văn phòng gõ: chỉ người có ô xem đặt gấp (văn phòng) thấy, `datGapTheoVai` bỏ với người khác. KHÔNG có người đổi (chỉ nhật ký). */
  lyDoDoi: string | null;
  // KHÔNG có mã cấp đại lý (kiểm độc lập Đợt C, Nhỏ 2): DTO này tới mọi người có quyền xem tiền (cả Đối tác, hướng dẫn viên); cấp của đại lý chỉ nằm ở cột chụp `order_item.fee_tier_code`.
  kind: "PER_PAX" | "PER_TRIP";
  /** Số người chiều về đã chụp lúc tính (`order_item.fee_return_pax`); null = theo số khách của dịch vụ. Máy chủ dùng để tính lại phí khi «Sửa số khách» (không đọc số người chiều về hiện tại). */
  returnPax: number | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  description: string;
}
export interface PhiDuaDonCuaDonDto {
  dong: PhiDuaDonDto[];
  /** Chặng mở chưa chọn phí (đơn nháp): chiều + tên dịch vụ để nói «Chọn phí đưa đón cho lượt đón chiều … của dịch vụ …» (`cauThieuPhiDon`). */
  thieu: { legId: string; serviceId: string; serviceName: string; direction: "OUT" | "RETURN"; lyDo: LyDoThieuPhiDonDto }[];
  duKien: boolean;
}

export interface OrderDetailDto extends OrderDto {
  services: OrderServiceDto[];
  /**
   * ADR-0283 Đ1: đơn theo luật sổ MỚI (sổ của Công ty không ghi tiền khách trả đối tác). Máy chủ tính bằng `src/shared/so-luong-a.ts`: đơn đã rời nháp theo dấu chụp lúc xác nhận; nháp theo
   * bên đặt hiện tại và mốc bắt đầu. `null` = nháp mà phản hồi này chưa xét mốc (hoặc chưa đọc được mốc) — đừng coi là `false`. Danh sách đơn không mang cờ này.
   */
  soLuongA: boolean | null;
  /** Bên đặt đang mang một vai được hưởng hoa hồng (sổ đại lý đợt 1) — máy chủ tính từ vai ĐANG MỞ của hồ sơ bên đặt; false khi đơn không có bên đặt. Chỉ cờ: không tỷ lệ, không tiền. */
  bookerLaDoiTac: boolean;
  /** ADR-0251 sửa đổi 2026-12-09: bên đặt mang loại «Khách lẻ» và đơn để phí đưa đón TRONG tổng (người mua trực tiếp với Công ty) — biên nhận dùng mẫu nội bộ như trước bản 3.
   * Chỉ cờ, máy chủ tính. */
  benDatKhachLe: boolean;
  /**
   * Dấu «miễn danh sách khách» (ADR-0154 Đ3.1): đơn do tài khoản Đối tác thuần lập lúc công tắc «Ẩn thông tin khách» BẬT — chụp MỘT lần lúc lập, đổi công tắc sau đó không đổi dấu. Chặng của đơn có dấu không bị giữ
   * «thiếu tên» lúc cho xe chạy; trang đơn đổi câu «cần đủ tên» (Task 3.4). Chỉ cờ, không dữ liệu khách.
   */
  manifestExempt: boolean;
  /**
   * ADR-0230 Đ2: đơn mang hình thức «Trả lúc check-in» (dòng hiệu lực bật của `ord_checkin_payment`; `paymentTerm` vẫn là `PREPAID`). Nhãn: `NHAN_TRA_LUC_CHECKIN`
   * (src/shared/tra-luc-checkin.ts). Khối ghi thu chỉ còn tiền mặt, không QR (máy chủ chặn ở cổng người thu + trigger 0187).
   */
  traLucCheckin: boolean;
  /** ADR-0295 C2: người xem chỉ được biết số cần thu (hướng dẫn viên, đơn theo luật sổ mới đã rời nháp). Có cờ ⇒ MỌI trường tiền của phản hồi là 0 và `items` rỗng vì đã bị cắt, KHÔNG phải số thật — đừng hiện. */
  chiCanThu?: true;
}

/** Thông tin chuyến rút gọn cho thẻ trong danh sách đơn — lấy từ dịch vụ ĐẦU TIÊN theo sort_order của đơn (không gộp nhiều dịch vụ). */
export interface OrderSummaryTripDto {
  departDate: string | null;
  pickupTime: string | null;
  pickupPlace: string | null;
}

export type OrderSummaryDto = Pick<
  OrderDto,
  "id" | "orderCode" | "status" | "customerName" | "customerPhone" | "customerNote" | "staffName" | "createdAt" | "deliveredAt" | "completedAt" | "diemDen"
> & {
  /** Tổng (giá bán cho khách, số hiện hành) — cùng `OrderDto.total`. VẮNG khi người xem là Kế toán thuần và đơn là đơn đối tác (ADR-0226): số nợ đối tác lấy ở `POST /api/ledger/balances`; và ở đơn mang `chiCanThu` (ADR-0295 C2). */
  total?: number;
  /** Tên các dịch vụ theo đúng thứ tự trong đơn (sort_order) — client tự quyết hiện đầu + "+N dịch vụ" hay liệt kê hết (§7 mục 3). */
  serviceNames: string[];
  /** Tổng số khách theo loại, CỘNG DỒN mọi dịch vụ của đơn. */
  pax: PaxCounts;
  /** Của dịch vụ ĐẦU TIÊN (sort_order nhỏ nhất); mọi trường null nếu đơn chưa có dịch vụ nào. */
  trip: OrderSummaryTripDto;
  /**
   * ADR-0060 A-12: nhãn "Đã nhập phần mềm kế toán" trên thẻ. CHỈ có (true) khi dấu hiện tại là đã nhập VÀ người xem qua ô `accounting.entry.view` với đơn
   * đó; mọi trường hợp khác VẮNG khoá (không gửi false — người không được xem không suy ra được gì).
   */
  nhapKeToan?: true;
  /**
   * ADR-0166 câu 5: đơn NHÁP đã gửi đi kiểm vé và chưa ai quyết (có dòng `ord_confirm_request` còn mở) → thẻ ghi «Chờ xác nhận»; đơn nháp chưa gửi ghi «Chưa xác nhận».
   * CHỈ có (true) khi đúng; mọi trường hợp khác VẮNG khoá (không gửi false). Hết sau Rút lại và sau mọi quyết định (Còn vé, Hết vé, Huỷ).
   */
  dangCho?: true;
  /** ADR-0271 Đ2: CHỈ gửi cho tài khoản Đối tác, đơn đã xác nhận mà họ mở được phiếu công nợ ⇒ hàng có nút phiếu công nợ. Vắng = không. */
  xemPhieu?: true;
  /** ADR-0284 Đ6 mục 2: màn chỉ hiện số cần thu của đơn này (hướng dẫn viên, đơn theo luật sổ mới đã rời nháp — `chiThaySoCanThu`), không tổng, không số đối tác nợ. Vắng = như thường. */
  chiCanThu?: true;
};

/** Thông tin chuyến client gửi lên: "" = chưa có. */
export interface TripInput {
  departDate: string;
  departTime: string;
  pickupTime: string;
  pickupPlace: string;
  checkinDate: string;
  checkinTime: string;
  checkinPlace: string;
  note: string;
}

/**
 * Một dịch vụ trong đơn. `catalog`: chỉ gửi mã + số khách + đơn giá thực tế; dòng tiền do MÁY CHỦ sinh (không nhận số lượng từ client).
 * `id` = dịch vụ đã lưu của chính đơn này (giữ bản chụp nếu mã và số khách không đổi).
 */
export type ServiceInput = {
  id?: string;
  pax: PaxCounts;
  /**
   * Chặng đưa đón của dịch vụ (ADR-0047 A1). CÓ khoá (kể cả `[]`) = danh sách mới, thay hẳn chặng đang lưu (đơn nháp). VẮNG = giữ chặng đang lưu, trộn
   * `pickupTime`/`pickupPlace` cũ vào chặng chiều đi đầu (tương thích phát hành 1 — R2b; máy chưa tải bản mới).
   */
  legs?: LegInput[];
  /**
   * Lựa chọn đón (ADR-0134 Đ1, Đ7): "DON" / "KHONG_DON"; null = chưa chọn (lưu nháp được, xác nhận bị chặn 409 `pickup_choice_required`). Khoá phải có ở
   * MỌI dịch vụ hoặc không dịch vụ nào (máy chưa tải bản mới — máy chủ giữ giá trị đang lưu của dịch vụ, dịch vụ mới NULL; không lỗi); trộn → 400.
   */
  pickupChoice?: LuaChonDon | null;
} & Omit<TripInput, "pickupTime" | "pickupPlace"> &
  /** Hai khoá CŨ (tương thích phát hành 1): form mới KHÔNG gửi (ADR-0047 Phần B); vắng = không đụng chặng. */
  Partial<Pick<TripInput, "pickupTime" | "pickupPlace">> &
  (
    | {
        kind: "catalog";
        catalogCode: string;
        /** Đơn giá thực tế từng loại có khách (mặc định giao diện = giá danh mục); vắng = giá danh mục. */
        unitPrices: Partial<Record<PaxCode, number>>;
        /** Giá danh mục mà form đang hiển thị; lệch giá hiện tại → 409 `catalog_changed`. */
        catalogPriceSeen: Partial<Record<PaxCode, number>>;
      }
    | { kind: "manual"; name: string; items: { description: string; detail: string; quantity: number; unitPrice: number }[] }
  );

/** Dữ liệu client gửi lên khi tạo/sửa đơn: chỉ các trường nhập, KHÔNG có số dẫn xuất — server tự tính (§2.3). */
export interface OrderInput {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerNote: string;
  services: ServiceInput[];
  discount: number;
  paymentNote: string;
  /** ADR-0159: lời khai «Khách đặt cọc trước», chỉ tài khoản giữ quyền Đối tác gửi; vắng = giữ số đang lưu. */
  declaredDeposit?: number;
  /** ADR-0284 Đ3: «Nhờ Tour Đảo thu hộ lúc check-in»; vắng = giữ số đang lưu (đơn mới: 0). Lớn hơn 0 mà đơn không phải «Trả lúc check-in» ⇒ 409, máy chủ không tự đổi số. */
  nhoThuHo?: number;
  /** Ô số nhờ thu hộ đang hiện trên form lúc lưu. */
  daXemThuHo?: true;
  /** ADR-0168: hình thức thanh toán; vắng = giữ hình thức đang lưu (đơn mới: Trả trước). Trả sau chỉ nhận được khi bên đặt có hạn mức còn hiệu lực. */
  paymentTerm?: HinhThucThanhToan;
  /** ADR-0230 Đ2: hình thức «Trả lúc check-in» (chỉ đi với `paymentTerm` PREPAID); vắng = giữ lựa chọn đang lưu (đơn mới: không chọn). Form luôn gửi. */
  traLucCheckin?: boolean;
  /** ADR-0213 Đ3.1: tư cách lập đơn (mã hồ sơ cá nhân hoặc tổ chức trong `GET /api/to-chuc/cua-toi`); chỉ khi lập đơn mới, người giữ quyền Đối tác; vắng = tư cách mặc định. */
  tuCach?: string;
  /** ADR-0253 Đ2.5: mã điểm đến của đơn. Lập đơn vắng ⇒ điểm đến mặc định; sửa nháp vắng ⇒ giữ điểm đến đang lưu. Form chỉ gửi khi ô «Điểm đến» hiện. */
  diemDen?: string;
  /** Gắn hồ sơ có sẵn (id `pty_party`, chỉ cá nhân đang hoạt động); null/vắng = không gắn. Không gửi kèm `newBooker`. */
  bookerPartyId?: string | null;
  /** Tạo hồ sơ cá nhân mới + vai CUSTOMER cùng lúc lưu đơn (ADR-0011 điều 1). Không gửi kèm `bookerPartyId`. */
  newBooker?: { fullName: string; phone: string } | null;
  /**
   * Danh sách hành khách của đơn NHÁP (ADR-0047 A2, Ruling R1). CÓ khoá (kể cả `[]`) = danh sách mới, thay hẳn danh sách đang lưu; VẮNG = giữ danh sách
   * đang lưu (máy chưa tải bản mới không xoá mất tên khách). Có khoá thì máy chủ hỏi thêm ô `order.passenger.write`.
   */
  passengers?: PassengerInput[];
  /** Bắt buộc khi sửa (PUT): `updatedAt` của đơn mà form đã đọc — lệch → 409 `stale`. */
  expectedUpdatedAt?: string;
  /**
   * CHỈ khi lập (POST /api/orders; PUT bỏ qua): người phụ trách người lập chọn ngay trong form (mã tài khoản — ADR-0030 S20-4). Vắng/`null` = không chọn
   * (đơn "Chờ nhận"). Người gọi không có `dispatch.assign` trên đơn của mình → 403; người được chọn không đủ điều kiện → 400 `invalid_assignee`, không tạo đơn.
   */
  handlerStaffId?: string | null;
}

// ---- Chặng đưa đón + hành khách (ADR-0047) ---------------------------------------------------------------------------------------------------

/** Chiều của chặng đưa đón (tập đóng, ADR-0047 A1): chiều đi / chiều về. Không lộ mã ra người dùng — nhãn ở `CHIEU_LABEL` (src/shared/chang-dua-don.ts). */
export type LegDirection = "OUT" | "RETURN";

/**
 * Một chặng client gửi lên (thân `POST/PUT /api/orders` trong `services[].legs`, hoặc `POST /api/orders/:id/legs`). `""` = chưa có. Nơi đón: ĐÚNG MỘT trong
 * `pickupLocationId` (điểm danh mục đang dùng) / `pickupPlace` (chữ tự do); nơi trả: TỐI ĐA MỘT. `id` = chặng đã lưu của chính dịch vụ này (lưu nháp giữ id).
 */
export interface LegInput {
  id?: string;
  direction: LegDirection;
  pickupDate: string;
  pickupTime: string;
  pickupLocationId: string | null;
  pickupPlace: string;
  dropoffLocationId: string | null;
  dropoffPlace: string;
  /**
   * Số hiệu chuyến bay (ADR-0055 VK2-C): máy chủ bỏ khoảng trắng + chữ HOA, khuôn `^[A-Z0-9]{2}[0-9]{1,4}[A-Z]?$`; `""` = xoá. VẮNG khoá = GIỮ giá trị đang lưu
   * (lưu nháp, sửa chặng). Ghi theo ô của route chứa chặng (nháp `order.modify`, sau xác nhận `order.trip.edit`); không xét mốc 6 giờ.
   */
  flightCode?: string;
  /**
   * Số người RIÊNG của chặng VỀ (ADR-0054 D10.3): số nguyên ≥ 1, ≤ số khách hiệu lực của dịch vụ (L-R1); `null` = theo số khách dịch vụ. Chỉ chặng `RETURN`.
   * Chỉ văn phòng ghi (`order.trip.edit`) — lưu nháp gửi giá trị KHÁC bản đang lưu mà không có ô → 403; VẮNG khoá = giữ. Không xét mốc 6 giờ.
   */
  paxOverride?: number | null;
  /**
   * Cam kết "xe riêng" với khách (ADR-0056 VK3-A): đúng kiểu `boolean`. VẮNG khoá = GIỮ giá trị đang lưu; chặng mới vắng = false. Ghi theo ô của route chứa
   * chặng (nháp `order.modify`, sau xác nhận `order.trip.edit`); không xét mốc 6 giờ.
   */
  exclusiveVehicle?: boolean;
  /** Cam kết "xe tối thiểu N chỗ" KHÔNG kể tài xế (ADR-0056 VK3-A): số nguyên 1..100; `null` hoặc "" = bỏ. VẮNG khoá = GIỮ giá trị đang lưu. */
  minVehicleSeats?: number | null;
  /**
   * Giờ CUỐI khung đón (ADR-0134 Đ3; HH:MM, sau `pickupTime`): gửi khi người lập chọn một khung (`pickupTime` = giờ đầu khung); vắng / "" = "Giờ khác". Chỉ
   * lập đơn, lưu nháp, thêm / thay chặng nhận khoá này; route sửa chặng KHÔNG nhận — đổi giờ đón ở đó thì máy chủ tự xoá cuối khung, giữ giờ thì giữ.
   */
  pickupSlotEnd?: string;
  /**
   * Số đổi phí đưa đón của văn phòng cho lượt đón này (ADR-0218 Đ1.5): `donGia` = mỗi khách (đi chung) hoặc cả chuyến (xe riêng), số nguyên 0–5.000.000 (0 được nhận); `lyDo` bắt buộc ≤ 300 ký tự
   * (`src/shared/phi-don-gia-goc.ts`, máy chủ kiểm lại bằng `kiemDoiPhi`). Chỉ lập đơn / lưu nháp nhận khoá này. VẮNG khoá = GIỮ số đổi đã lưu của chặng cùng id; `null` = bỏ đổi (máy tính lại);
   * có = đặt số đổi. Tài khoản Đối tác gửi khoá này (kể cả `null`) ⇒ 400 `transfer_fee_not_allowed`. Khoá cũ `phiDon` (ADR-0214) ⇒ 400 `client_outdated`. Trước ngày bắt đầu áp: kiểm nhưng không sinh dòng phí.
   */
  doiPhi?: { donGia: number; lyDo: string } | null;
}
/** `PUT /api/orders/:id/legs/:legId` — sửa trường vận hành của chặng (không đổi chiều, không đổi dịch vụ; cuối khung theo luật ở `LegInput.pickupSlotEnd`; không nhận mức phí). */
export type LegEditInput = Omit<LegInput, "id" | "direction" | "pickupSlotEnd" | "doiPhi">;

/** Một chặng CÒN HIỆU LỰC trả về trong chi tiết đơn. `pickupLabel`/`dropoffLabel` = tên điểm danh mục hoặc chữ tự do (null = nơi trả chưa chốt). */
export interface LegDto {
  id: string;
  direction: LegDirection;
  pickupDate: string | null;
  pickupTime: string | null;
  pickupLocationId: string | null;
  pickupPlace: string | null;
  pickupLabel: string;
  dropoffLocationId: string | null;
  dropoffPlace: string | null;
  dropoffLabel: string | null;
  updatedAt: string;
  /** Số hiệu chuyến bay (ADR-0055 VK2-C C3 — ai xem được chặng thì thấy); null = chưa có. */
  flightCode: string | null;
  /** Số người riêng của chặng VỀ (ADR-0054 D10.3); null = theo số khách dịch vụ. */
  paxOverride: number | null;
  /** Cam kết xe riêng (ADR-0056 VK3-A) — ai xem được chặng thì thấy (không lọc theo vai). */
  exclusiveVehicle: boolean;
  /** Cam kết xe tối thiểu N chỗ, không kể tài xế (ADR-0056 VK3-A); null = không cam kết. */
  minVehicleSeats: number | null;
  /** Giờ cuối khung đón (ADR-0134 Đ3); null = "Giờ khác" hoặc chưa chọn khung. Hiện "07:30–08:00" khi có. */
  pickupSlotEnd: string | null;
  /**
   * Dấu ĐẶT GẤP của chặng (ADR-0049 D2; chủ H4 / N-14, 29/9): `null` = chặng không đặt gấp. Văn phòng (ô `order.leg.short_notice.view`) nhận ĐỦ
   * (`DatGapDayDuDto`); Đối tác, HDV, Thực tập CHỈ nhận cờ `{ daDuyet: true }` — khoá lý do, người, lúc, ghi chú VẮNG MẶT.
   */
  datGap: DatGapDto | null;
}
/** Cờ đặt gấp (mã không có ô xem đủ) — giao diện hiện "Điều chỉnh khẩn cấp (văn phòng)", không tên (ADR-0107 mục 8). */
export interface DatGapCoDto { daDuyet: true }
/** Dấu đặt gấp ĐỦ (văn phòng): mã + nhãn lý do, TÊN HIỂN THỊ người duyệt (không SĐT; null = tài khoản không còn hồ sơ), lúc duyệt (ISO UTC), ghi chú đã che số. */
export interface DatGapDayDuDto { daDuyet: true; lyDo: string; lyDoNhan: string; nguoiDuyet: string | null; luc: string; ghiChu: string | null }
export type DatGapDto = DatGapCoDto | DatGapDayDuDto;

/** Hành khách client gửi lên (thân `POST/PUT /api/orders` khoá `passengers`, hoặc `them`/`sua` của `POST /api/orders/:id/passengers`). */
export interface PassengerInput {
  /** Lưu nháp: `rowId` của dòng đã lưu (giữ id). Sau xác nhận (`sua`): dùng `personKey`. */
  id?: string;
  fullName: string;
  birthYear: number;
  paxCode: PaxCode | null;
}
/** Một người trong danh sách hiện hành (dòng chưa huỷ, không có dòng thay thế chưa huỷ). */
export interface PassengerDto {
  personKey: string;
  rowId: string;
  fullName: string;
  birthYear: number;
  paxCode: PaxCode | null;
  updatedAt: string;
}
/** `GET/POST /api/orders/:id/passengers`. `vuotSoKhach` = số người có tên > số khách hiệu lực của dịch vụ đông nhất (R9) — chỉ là cờ. */
export interface PassengerListResponse {
  passengers: PassengerDto[];
  soNguoiCoTen: number;
  soKhachDoan: number;
  vuotSoKhach: boolean;
  orderUpdatedAt: string;
  /** Chỉ phản hồi của lệnh GHI (`POST`) — ADR-0104 Đ2. */
  dongBoChuyen?: DongBoChuyenDto;
}
/**
 * ADR-0104 Đ2 — phần "chuyến" của phản hồi lệnh đơn có nối máy đồng bộ chuyến (huỷ đơn, bỏ / thay chặng, sửa chặng, sửa khách, sửa số khách — cả đường HDV).
 * KHÔNG mang dữ liệu chuyến nào (Đ2.13 — không mã chuyến, biển số, tài xế). `nhac` = câu cố định khi đơn có khách chờ đón trên xe ĐANG CHẠY (văn phòng bấm
 * Báo huỷ); `capNhatTay` = máy không nối được phần chuyến (vượt trần câu, hoặc chuyến vừa đổi giữa lúc đọc và lúc ghi) — người xếp xe bấm "Cập nhật khách theo đơn".
 */
export interface DongBoChuyenDto { nhac: string | null; capNhatTay: boolean }
/** `POST /api/orders/:id/passengers` (đơn đã xác nhận): thêm dòng mới, sửa = dòng mới trỏ dòng hiện hành, huỷ = mọi dòng của người đó. */
export interface PassengerChangeInput {
  expectedUpdatedAt: string;
  them: PassengerInput[];
  sua: (PassengerInput & { personKey: string })[];
  huy: string[];
}

/** `PUT /api/orders/:id/trip` — sửa trường vận hành (đơn nháp hoặc đã xác nhận). */
export interface TripUpdateInput {
  expectedUpdatedAt: string;
  /** Hai khoá cũ `pickupTime`/`pickupPlace` VẮNG (ADR-0047 Phần B — giờ / nơi đón sửa qua route chặng); có mặt thì máy chủ trộn vào chiều đi đầu (R2c). */
  services: ({ id: string } & Omit<TripInput, "pickupTime" | "pickupPlace"> & Partial<Pick<TripInput, "pickupTime" | "pickupPlace">>)[];
}

/** `PUT /api/orders/:id/booker` — đổi khách (hồ sơ người đặt + tên/SĐT chụp trên đơn) của đơn nháp hoặc đã xác nhận (ADR-0011 điều 2). */
export interface BookerChangeInput {
  customerName: string;
  customerPhone: string;
  bookerPartyId?: string | null;
  newBooker?: { fullName: string; phone: string } | null;
  expectedUpdatedAt: string;
}

/** Thân lỗi có thêm dữ liệu: 409 `incomplete_trip` (xác nhận thiếu chuyến) và 409 `catalog_changed` (giá danh mục vừa đổi). */
export interface IncompleteTripBody { error: { code: "incomplete_trip"; message: string; missing: TripGapDto[] } }
export interface CatalogChangedBody { error: { code: "catalog_changed"; message: string; changes: CatalogChangeDto[] } }

export interface OrderListResponse { orders: OrderSummaryDto[]; hasMore: boolean }
/**
 * ADR-0067: một người đã từng lập đơn — cho ô "Người lập" của bộ lọc danh sách đơn (chỉ người xem mọi đơn). DANH SÁCH TRẮNG: mã tài khoản, tên hiển thị
 * (như "Người lập: …" trên thẻ đơn), ngày dân sự giờ Việt Nam của đơn gần nhất (chỉ để phân biệt tên trùng). KHÔNG BAO GIỜ: SĐT, email, trạng thái
 * nghỉ, vai, mã quyền, số đơn, tiền.
 */
export interface NguoiLapDto { id: string; ten: string; ganNhat: string }
export interface NguoiLapResponse { nguoiLap: NguoiLapDto[] }
/** Cảnh báo mốc tối thiểu khi LƯU NHÁP (ADR-0049 I27 — không chặn lưu): chặng có giờ, chưa đặt gấp, dưới mốc. `legKey` = id chặng. */
export interface CanhBaoMocDto { legKey: string; phutConLai: number }
/**
 * `canhBaoMoc`, `mocToiThieuPhut` (ADR-0049 I27, I31) có ở phản hồi LẬP / SỬA NHÁP (`POST/PUT /api/orders`) — màn hình hiện cảnh báo sau lần lưu; vắng ở các
 * route khác. `mocToiThieuPhut` null = nháp không chặng (không hỏi mốc). `dongBoChuyen` (ADR-0104 Đ2) chỉ có ở phản hồi lệnh đơn nối máy đồng bộ chuyến (huỷ đơn,
 * bỏ / thay / sửa chặng).
 */
export interface OrderResponse {
  order: OrderDetailDto; canhBaoMoc?: CanhBaoMocDto[]; mocToiThieuPhut?: number | null; dongBoChuyen?: DongBoChuyenDto;
  /** ADR-0098 Đ3 / ADR-0250 Đ2: máy chủ dùng lại hồ sơ có sẵn trùng số («Khách này đã có hồ sơ, hệ thống dùng lại.»). */
  bookerReused?: true;
  /** ADR-0250 Đ2: người không xem được hồ sơ — nháp lưu không bên đặt, câu chung («Chưa gắn được đối tác cho số này. Văn phòng sẽ gắn.»). */
  benDatChuaGan?: string;
}
/** `mocToiThieuPhut` (ADR-0049 I31): mốc tối thiểu đang hiệu lực (phút) để biểu mẫu cảnh báo trước khi xác nhận; null = chưa có chính sách. */
/**
 * ADR-0063 D1 — một dịch vụ TỪ DANH MỤC của bảng "Sửa số khách dịch vụ" (văn phòng): loại khách sửa được tính từ BẢN CHỤP GỐC (`editablePaxCodesOf` — loại đã về 0
 * vẫn còn). Dịch vụ nhập tay không có dòng (đường này không sửa dịch vụ nhập tay).
 */
export interface SuaSoKhachDichVuDto { serviceId: string; loaiKhach: PaxCode[] }
/**
 * Một dòng của khối "Lịch sử số khách" (ADR-0114 D2; dựng bằng `dungLichSuSoKhach` của src/shared/lich-su-so-khach.ts). HÌNH DÁNG ĐÃ CHỌN — ba dòng cho SV-SK-07: `khoi_tao`
 * (số khách + tạm tính LÚC XÁC NHẬN) → `dieu_chinh` (mỗi lần sửa TRỪ lần cuối; `lanSua` = số thứ tự lần sửa) → `hien_hanh` (kết quả lần sửa CUỐI, mang `lanSua` của lần đó; đơn chưa
 * sửa lần nào thì `hien_hanh` trùng số `khoi_tao` và `lanSua` null). Mỗi dòng là TRẠNG THÁI sau bước đó. `tenDichVu` là tên danh mục, dịch vụ nhập tay luôn là nhãn "dịch vụ nhập tay"
 * (không chữ gõ tay). `tamTinh` tính lại bằng một nguồn (`effectiveSubtotal`), không đọc cột `subtotal_after` đã lưu.
 */
export interface DongLichSuSoKhachDto {
  buoc: "khoi_tao" | "dieu_chinh" | "hien_hanh";
  lanSua: number | null;
  soKhach: { tenDichVu: string; pax: PaxCounts }[];
  /** null = người xem không được nhận giá bán (hướng dẫn viên, đơn theo luật sổ mới — ADR-0295 C2). */
  tamTinh: number | null;
}
/**
 * `suaSoKhach`: có khi người xem sửa được số khách đơn này NGAY LÚC NÀY (`duocSuaSoKhachVanPhong`), còn lại null.
 * `canhBaoKhuyenMai` (ADR-0114 D1): câu nhắc màu đỏ khi đơn có giảm giá mà số khách trả tiền hiện hành < số lúc xác nhận (`canhBaoKhuyenMai` của
 * src/shared/so-khach-van-phong.ts; tính từ trạng thái hiện hành, không lưu cờ), null khi không. Luôn có mặt (null hoặc câu), không bao giờ vắng.
 * `lichSuSoKhach` (ADR-0114 D2): lịch sử số khách đủ dòng — CHỈ khi người xem qua `order.history.view` với đơn này (cùng điều kiện khối `history`), còn lại null. Luôn có mặt.
 */
export interface OrderDetailResponse {
  /** ADR-0246 Đ1, Đ2: người xem làm thay bên đặt được ở đơn này (xem phiếu công nợ, ghi thay khoản nộp). Vắng = không. */
  lamThayBenDat?: true;
  /** ADR-0271 Đ2: người xem mở được «Phiếu công nợ với Tour Đảo» của đơn này (cùng luật với route phiếu) ⇒ trang hiện nút phiếu công nợ (đơn nháp: câu nhắc). Vắng = không. */
  xemPhieu?: true;
  /**
   * ADR-0295 Đ-D1: nút mở phiếu của người xem GIỮ tên «Phiếu công nợ» (không đổi theo trạng thái nợ), hộp mở ra giữ tên «Phiếu công nợ với Tour Đảo». Máy chủ gửi kèm `xemPhieu` cho tài khoản chỉ
   * giữ quyền Kế toán («Kế toán thuần», ADR-0226) — màn không tự hỏi vai. Vắng = tên theo trạng thái nợ («Quét QR thanh toán» / «Xem phiếu công nợ»). Chỉ là TÊN, không quyết ai mở được phiếu.
   */
  phieuGiuTen?: true;
  /** ADR-0294 Đ1: không dịch vụ nào của đơn có đưa đón và đơn không còn chặng nào ⇒ trang ẩn khối «Đưa đón». Máy chủ tính (`khongCoDuaDon`); vắng = vẫn hiện. */
  khongDuaDon?: true;
  order: OrderDetailDto; history: AuditEntryDto[]; canModify: boolean; mocToiThieuPhut: number | null; suaSoKhach: SuaSoKhachDichVuDto[] | null;
  canhBaoKhuyenMai: string | null; lichSuSoKhach: DongLichSuSoKhachDto[] | null;
  /**
   * Sổ đại lý đợt 2, Task 7 (ADR-0079 điều 8 gạch 3): đơn đã xác nhận CÓ người hưởng mà giảm giá hiệu lực lớn hơn tổng hoa hồng theo bản chụp hiện hành (thường do bớt khách) ⇒ số tiền
   * vượt (VNĐ, > 0) — không chặn, màn đơn hiện «Giảm giá đang lớn hơn hoa hồng X ₫ — đại lý chịu phần này». null khi không vượt, khách lẻ, còn dòng thiếu mức, hoặc người xem không được
   * xem phần thương mại của đơn (luật `cheDoThuongMai`, kể cả tài khoản lai Đối tác).
   */
  canhBaoGiamGia: { vuot: number } | null;
  /**
   * ADR-0136 (Task 3.5): trạng thái bước xác nhận của đơn NHÁP theo người xem — máy chủ quyết, giao diện chỉ ẩn/hiện. null = đơn không phải nháp, hoặc người xem không liên quan
   * (không phải người lập, không xét duyệt được). Vắng khoá = máy chủ cũ.
   */
  xacNhan?: XacNhanTrenDonDto | null;
  /** Task 17: nháp thành viên tổ chức (ADR-0213 Đ8) — null / vắng = không phải. */
  thanhVien?: ThanhVienTrenDonDto | null;
  /** ADR-0142: người xem là Bán hàng phụ trách ĐANG MỞ của đơn (không phải người phụ trách HDV). Giao diện dùng cho nút sửa chuyến / hành khách / đổi người; máy chủ vẫn kiểm lại ở từng route. */
  laBanHangPhuTrach: boolean;
  /** ADR-0142: Bán hàng người lập đã MỜI trên đơn NHÁP (chỉ người lập thấy, chỉ khi còn là Bán hàng mời được); null = chưa mời. Vắng khoá = máy chủ cũ / không phải nháp của người xem. */
  banHangMoi?: { staffId: string; name: string } | null;
  /** ADR-0170 Đ3: đơn có vé đã mở (hoặc không đọc được). CHỈ có khi người xem giữ quyền Đối tác (kể cả lai); giao diện ẩn nút Huỷ theo cờ này, máy chủ vẫn chặn. */
  coVeDaMo?: boolean;
  /**
   * ADR-0172 Đ3 mục 3, ADR-0173 Đ1 mục 3: Trả sau của đơn đã xác nhận — số còn nợ, trạng thái hạn tại lúc đọc, và người xem có bấm «Ân hạn» được không (cờ máy chủ).
   * Chỉ có ở đơn Trả sau đã xác nhận (người xem đã qua `money.view`); null = không đọc được số nợ.
   */
  traSau?: {
    no: number; trangThai: TrangThaiHanTraSau; coQuyenAnHan: boolean;
    /**
     * ADR-0273 Đ1 mục 8, 12: đơn Trả sau theo duyệt — ai duyệt, lúc nào, lý do, có phải tự duyệt (người duyệt chính là người lập đơn). CHỈ gửi cho người xem KHÔNG giữ quyền
     * Đối tác; tài khoản Đối tác chỉ thấy đơn là «Trả sau» kèm hạn trả. Vắng = đơn Trả sau lập theo đường thường.
     */
    theoDuyet?: { nguoiDuyet: string; luc: string; lyDo: string; tuDuyet: boolean };
  } | null;
  /**
   * ADR-0273 Đ1 mục 12: người xem bấm được «Duyệt trả sau» ở đơn này (cờ máy chủ: đủ quyền với đơn, đơn đã xác nhận, đang Thanh toán ngay, không «Trả lúc check-in», là đơn đối tác,
   * chưa «Đối tác đã trả đủ», và công tắc duyệt đang bật). Vắng = không có nút. Vé, hai mức trần, đơn quá hạn… máy chủ xét lúc bấm và trả câu nói rõ đang vướng điều gì.
   */
  duyetTraSau?: true;
  /**
   * ADR-0238 Đ1, Đ6: đơn đang ở Thùng rác. CHỈ có (= true) khi Toàn quyền (ô `data.restore`) mở thẳng đường dẫn đơn đã xoá — người khác nhận 410 «Dữ liệu này đã bị xoá»,
   * không nội dung. Vắng khoá = đơn còn sống (hoặc máy chủ cũ). Giao diện hiện dải «Đơn này đang ở Thùng rác» + nút «Khôi phục» theo cờ này.
   */
  daXoa?: true;
}
/** ADR-0238 Đ6: một dòng của trang «Thùng rác» (`GET /api/orders/thung-rac`, chỉ Toàn quyền) — tên hiển thị đủ (Toàn quyền xem đủ), ai xoá (tên hiển thị), lúc nào (ISO UTC), lý do. */
export interface DonTrongThungRacDto {
  id: string;
  maDon: string;
  tenHienThi: string;
  nguoiXoa: string;
  xoaLuc: string;
  lyDo: string;
}
export interface ThungRacDonResponse {
  don: DonTrongThungRacDto[];
}
/** ADR-0288 Đ2: xem trước «Xoá hẳn» — `daThu` là tiền còn hiệu lực đã thu trừ đã hoàn (VNĐ); `dinhTien` là đơn khác có tiền chuyển qua lại, phải xoá hẳn cùng lượt. */
export interface DonXemTruocXoaHanDto {
  id: string;
  maDon: string;
  coTien: boolean;
  daThu: number;
  soHoaDon: string[];
  thangDaKhoa: string[];
  dinhTien: { id: string; maDon: string }[];
}
export interface XemTruocXoaHanResponse {
  don: DonXemTruocXoaHanDto[];
}
export interface KetQuaXoaHanResponse {
  daXoa: { id: string; maDon: string }[];
  boQua: { id: string; maDon: string; lyDo: string }[];
}
/** ADR-0291: xem trước «Xoá hẳn» mục cùng loại — `vuong` là câu nói còn dữ liệu nào đang dùng mục đó (null = xoá được). Mục không còn ở «Dữ liệu đã xoá» thì vắng. */
export interface XemTruocXoaHanLoaiResponse {
  /** `matTenNhatKy`: người này có tài khoản, nhật ký cũ sẽ hiện nhãn chung — hộp xác nhận phải nêu. */
  muc: { ma: string; coTien: boolean; vuong: string | null; matTenNhatKy: boolean }[];
}
export interface KetQuaXoaHanLoaiResponse {
  daXoa: string[];
  boQua: { ma: string; lyDo: string }[];
}
/**
 * ADR-0238 Phần 2 (Task 3), Đ6: trang «Thùng rác» — khối Hồ sơ (`GET /api/parties/thung-rac`) và khối Tài khoản (`GET /api/staff/thung-rac`), chỉ Toàn quyền. Tên hiển thị đủ, ai xoá, lúc nào,
 * lý do — `lyDo` null khi người xoá để trống (giao diện hiện `CHU_KHONG_NEU_LY_DO`). Không số điện thoại, email, giấy tờ. Hồ sơ của tài khoản đã xoá chỉ ở khối Tài khoản.
 */
export interface HoSoTrongThungRacDto {
  id: string;
  tenHienThi: string;
  /** `PERSON` | `ORGANIZATION`. */
  loai: string;
  nguoiXoa: string;
  xoaLuc: string;
  lyDo: string | null;
}
export interface ThungRacHoSoResponse {
  hoSo: HoSoTrongThungRacDto[];
}
/** ADR-0238 Phần 3 (Task 2): một dịch vụ ở trang «Thùng rác» (`GET /api/catalog/thung-rac`, chỉ Toàn quyền). `ten` = tên hiển thị (tên Sheet nếu chưa đặt); `lyDo` null ⇒ «Không nêu lý do». */
export interface DichVuTrongThungRacDto {
  ma: string;
  ten: string;
  nguoiXoa: string;
  xoaLuc: string;
  lyDo: string | null;
}
export interface ThungRacDichVuResponse {
  dichVu: DichVuTrongThungRacDto[];
  /** ADR-0267 bản một: hai khối «Nhóm dịch vụ», «Đặc điểm dịch vụ» đi chung lời gọi của catalog. `ma` để gọi `POST /api/catalog/groups/:code/khoi-phuc`, `POST /api/catalog/dac-diem/:code/khoi-phuc`. */
  nhom: MaTenTrongThungRacDto[];
  dacDiem: MaTenTrongThungRacDto[];
}
/** ADR-0238 Phần 3 (Task 3): một vai trò (loại đối tác) đang ở Thùng rác — trang «Thùng rác», chỉ Toàn quyền. Tên của vai trò; `lyDo` NULL ⇒ «Không nêu lý do». */
export interface LoaiDoiTacTrongThungRacDto {
  ma: string;
  ten: string;
  nguoiXoa: string;
  xoaLuc: string;
  lyDo: string | null;
}
/** ADR-0238 Phần 3 (Task 3): một cấp độ đại lý đang ở Thùng rác — cùng dạng với vai trò. */
export type CapTrongThungRacDto = LoaiDoiTacTrongThungRacDto;
/** ADR-0238 Phần 3 (Task 3): một mức hoa hồng đang ở Thùng rác — câu mô tả «đối tượng · phạm vi · mức» (khuôn nhật ký `moTaMuc`), thời hạn, đã huỷ hay chưa. */
export interface MucTrongThungRacDto {
  id: string;
  moTa: string;
  tuNgay: string;
  denNgay: string | null;
  daHuy: boolean;
  nguoiXoa: string;
  xoaLuc: string;
  lyDo: string | null;
}
/** `GET /api/pricing/thung-rac` — khối của bảng hoa hồng ở trang «Thùng rác». */
export interface ThungRacHoaHongResponse {
  loaiDoiTac: LoaiDoiTacTrongThungRacDto[];
  cap: CapTrongThungRacDto[];
  muc: MucTrongThungRacDto[];
}
/**
 * ADR-0247 (gói NỀN, 2026-12-08): bốn khối mới của trang «Dữ liệu đã xoá» — chỉ người giữ ô `data.restore`. Mỗi dòng: đủ để nhận ra bản ghi và gọi đường Khôi phục, kèm ai xoá, lúc nào,
 * lý do (`lyDo` null ⇒ «Không nêu lý do»). KHÔNG số điện thoại, email; giấy tờ của hồ sơ KHÔNG số giấy tờ, KHÔNG nơi cấp (hạng N3 — Hiến chương 5.20).
 */
export interface XeTrongThungRacDto {
  id: string;
  bienSo: string;
  ten: string;
  nguoiXoa: string;
  xoaLuc: string;
  lyDo: string | null;
}
export interface GiayToXeTrongThungRacDto {
  id: string;
  /** Xe của giấy tờ: mã để gọi `POST /api/van-chuyen/xe/:id/giay-to/:did/khoi-phuc`, biển số để hiện. */
  xeId: string;
  bienSo: string;
  tenLoai: string;
  hetHan: string | null;
  nguoiXoa: string;
  xoaLuc: string;
  lyDo: string | null;
}
/** `GET /api/van-chuyen/thung-rac` — MỘT lời gọi cho hai khối «Xe», «Giấy tờ xe». */
export interface ThungRacVanChuyenResponse {
  xe: XeTrongThungRacDto[];
  giayToXe: GiayToXeTrongThungRacDto[];
  /** ADR-0267 bản một: khối «Chuyến xe». */
  chuyen: ChuyenXeTrongThungRacDto[];
}
export interface GiayToHoSoTrongThungRacDto {
  id: string;
  /** Hồ sơ của giấy tờ: mã để gọi `POST /api/parties/:id/documents/:did/khoi-phuc`, tên để hiện. */
  hoSoId: string;
  tenHoSo: string;
  /** `PERSON` | `ORGANIZATION` — giấy tờ của người và của tổ chức chung một khối. */
  loaiHoSo: string;
  tenLoai: string;
  hetHan: string | null;
  nguoiXoa: string;
  xoaLuc: string;
  lyDo: string | null;
}
/** `GET /api/parties/documents/thung-rac` — khối «Giấy tờ của hồ sơ». */
export interface ThungRacGiayToHoSoResponse {
  giayTo: GiayToHoSoTrongThungRacDto[];
}
export interface DiaDiemTrongThungRacDto {
  id: string;
  ma: string;
  ten: string;
  nguoiXoa: string;
  xoaLuc: string;
  lyDo: string | null;
}
/** `GET /api/locations/thung-rac` — khối «Địa điểm». */
export interface ThungRacDiaDiemResponse {
  diaDiem: DiaDiemTrongThungRacDto[];
  /** ADR-0267 bản một: hai khối «Điểm đến», «Khu vực» đi chung lời gọi của locations. `id` = mã (`code`) để gọi `POST /api/diem-den/:ma/khoi-phuc`, `POST /api/location-zones/:code/khoi-phuc`. */
  diemDen: MaTenTrongThungRacDto[];
  khuVuc: MaTenTrongThungRacDto[];
}
/** Dòng của một bản ghi tra cứu (mã + tên) ở trang «Dữ liệu đã xoá» — điểm đến, khu vực, nhóm dịch vụ, đặc điểm dịch vụ (ADR-0267 bản một). `ma` chỉ để gọi lệnh, giao diện không in. */
export interface MaTenTrongThungRacDto {
  ma: string;
  ten: string;
  nguoiXoa: string;
  xoaLuc: string;
  lyDo: string | null;
}
/** Chuyến xe ở trang «Dữ liệu đã xoá» (ADR-0267 bản một): mã chuyến người đọc được, ngày chạy, biển số, trạng thái lúc xoá (`CANCELLED` | `ENDED` | `ENDED_INTERRUPTED`). */
export interface ChuyenXeTrongThungRacDto {
  id: string;
  ma: string;
  ngayChay: string;
  bienSo: string;
  trangThai: string;
  nguoiXoa: string;
  xoaLuc: string;
  lyDo: string | null;
}
export interface TaiKhoanTrongThungRacDto {
  id: string;
  tenHienThi: string;
  /** Hồ sơ của tài khoản (lối mở ở Danh bạ — Toàn quyền mở thẳng, dải «đã xoá»); null = tài khoản chưa có hồ sơ. Đợt sửa cuối Task 7b mục 17 (ADR-0238 Đ6 «mở được bản ghi đầy đủ»). */
  hoSoId: string | null;
  nguoiXoa: string;
  xoaLuc: string;
  lyDo: string | null;
}
export interface ThungRacTaiKhoanResponse {
  taiKhoan: TaiKhoanTrongThungRacDto[];
}
/** ADR-0264 Đ2: một phiếu đăng ký ở Thùng rác (mục «Phiếu đăng ký», chỉ Quản trị hệ thống). Không tên, không liên hệ của người đăng ký — mã phiếu, trạng thái, vai, mốc. */
export interface PhieuTrongThungRacDto {
  id: string;
  trangThai: string;
  tenLoai: string;
  guiLuc: string | null;
  coTaiKhoan: boolean;
  nguoiXoa: string;
  xoaLuc: string;
  lyDo: string | null;
}
export interface ThungRacPhieuResponse {
  phieu: PhieuTrongThungRacDto[];
}
/** ADR-0238 Đ3, Đ6: thân của `POST /api/orders/:id/xoa` và `POST /api/orders/:id/khoi-phuc` (không số điện thoại, email, mã vé). Khôi phục bắt buộc lý do 3–300 ký tự (`kiemLyDoXoa`); Xoá thì không bắt buộc (`kiemLyDoTuyChon`, chủ 2026-12-03). */
export interface LenhThungRacInput {
  lyDo?: string;
}
/**
 * `yeuCau` = yêu cầu xác nhận ĐANG MỞ của đơn (null = chưa gửi / đã rút). `canXacNhan` = đơn thuộc diện phải qua bước xác nhận (chỉ tính cho người lập; người khác false).
 * `quyetDinhDuoc` = người xem bấm Còn vé / Hết vé / Huỷ được lúc này (đã tính cả công tắc «tự xác nhận»); false khi không có yêu cầu mở.
 */
/**
 * Task 17 (ADR-0213 Đ8, giao diện B2): nháp tư cách tổ chức của THÀNH VIÊN — chỉ người lập và người quản lý đang thay nháp nhận khối này. `dangCho` = đang chờ người quản lý xác nhận;
 * `cheDo` = chế độ thành viên hiện hành của tổ chức; `quanLyThay` = người xem là người quản lý có hiệu lực (không phải người lập). Chỉ để ẩn / hiện nút.
 */
export interface ThanhVienTrenDonDto {
  dangCho: boolean; cheDo: "CHI_SOAN" | "SOAN_VA_GUI"; quanLyThay: boolean; /** người quản lý đã gửi lên, yêu cầu xác nhận đang chờ văn phòng */ choVanPhong: boolean;
  /** Task 18 (1c): người xem là người quản lý đã mở yêu cầu xác nhận đang chờ và route «Rút lại» (`rut-xac-nhan`) sẽ nhận — cùng cổng `quyenGhiNhap` của route. Chỉ để hiện nút. */
  rutDuoc: boolean;
  /** Kiểm toàn mốc B2 (I-B): nhãn tiếng Việt lý do lần trả lại GẦN NHẤT (null = không có). CHỈ có khi người xem là người lập; người quản lý / người khác không nhận khoá này. */
  lyDoTraLai?: string | null;
}
/** ADR-0213 Đ8 (Task 18 phần 1a): một dòng «Nháp chờ» trên màn tổ chức của người quản lý — `GET /api/to-chuc/:id/nhap-thanh-vien`. Không tên / số điện thoại khách. */
export interface NhapThanhVienDto { id: string; maDon: string; /** tên người lập (thành viên lúc lập) */ nguoiLap: string; ngayDi: string | null; /** đang chờ người quản lý xác nhận */ choQuanLy: boolean; /** đã gửi lên, chờ kiểm vé */ choVanPhong: boolean }
export interface NhapThanhVienResponse { nhap: NhapThanhVienDto[] }
export interface XacNhanTrenDonDto { yeuCau: YeuCauXacNhanDto | null; canXacNhan: boolean; quyetDinhDuoc: boolean }
/**
 * `POST /api/orders/:id/money-edit` (ADR-0063 D1): đơn HIỆN HÀNH sau lần sửa; `daGhi` false = số khách y nguyên, không ghi gì; `canhBaoTongAm` (tên khoá GIỮ, nghĩa
 * đổi theo ADR-0109) = câu cảnh báo khi giảm giá > tạm tính hiện hành (không chặn — `canhBaoGiamGiaVuot` của src/shared/so-khach-van-phong.ts), null khi không.
 * `canhBaoKhuyenMai` (ADR-0114 D1) = câu nhắc khi đơn có giảm giá mà số khách đã giảm so với lúc xác nhận (không chặn, không đổi số tiền; độc lập với `canhBaoTongAm` — hai câu có
 * thể cùng có), null khi không. Đường hướng dẫn viên (`HandlerMoneyEditResponse`) không trả khoá này. `dongBoChuyen` chỉ có khi đã ghi (`daGhi`) — ADR-0104 Đ2.
 */
export interface MoneyEditResponse { order: OrderDetailDto; daGhi: boolean; canhBaoTongAm: string | null; canhBaoKhuyenMai: string | null; dongBoChuyen?: DongBoChuyenDto }
/** 409 xác nhận đơn khi còn chặng dưới mốc chưa đặt gấp (ADR-0049 D2). */
/** `GET /api/orders/moc-toi-thieu` (ruling R-P15): mốc tối thiểu + cảnh báo sát mốc (phút) của chính sách HIỆN HÀNH — chỉ để biểu mẫu đơn chưa lưu hiển thị. */
export interface MocToiThieuResponse { mocToiThieuPhut: number; canhBaoPhut: number }
/** `GET /api/orders/phi-don-ap` (ADR-0214, Task 6): phí đưa đón có đang áp HÔM NAY (giờ Việt Nam) không — máy chủ so «ngày bắt đầu áp» của pricing; biểu mẫu đơn chỉ hiện ô chọn phí khi `dangAp`. */
export interface PhiDonApResponse { dangAp: boolean }
export interface ShortNoticeRequiredBody { error: { code: "short_notice_required"; message: string; legs: { legId: string; phutConLai: number }[] } }
/** 409 Còn vé khi yêu cầu mang cờ «cần chốt giờ» (ADR-0154 Đ1.2, Đ1.3) mà lượt đầu của một dịch vụ còn thiếu giờ đón: `legs` = các lượt đầu còn thiếu. Không ghi gì. */
export interface PickupTimeRequiredBody { error: { code: "pickup_time_required"; message: string; legs: { legId: string }[] } }
/** 409 `chua_gio_sat_ngay` (ADR-0193 câu (ii)): còn lượt đón CHƯA giờ mà ngày đón đã vào hạn chốt — điền giờ rồi xác nhận lại. `legs` = các lượt chạm luật. */
export interface ChuaGioSatNgayBody { error: { code: "chua_gio_sat_ngay"; message: string; legs: { legId: string }[] } }

/** Một dịch vụ trong PHẦN HẸP của hàng chờ nhận (ADR-0030 S23-2) — ĐÚNG bốn khoá này. `pickupPlace` (và `name`) đã che mọi dãy từ 8 chữ số. */
export interface PoolServiceDto {
  name: string;
  pax: PaxCounts;
  pickupPlace: string | null;
  pickupTime: string | null;
}
/**
 * Một đơn trong hàng chờ nhận `GET /api/orders/pool` (ADR-0030 S23-1, S23-2) — PHẦN HẸP, ĐÚNG bốn khoá: không tên/SĐT/email khách, không tiền, không
 * ghi chú, không lịch sử, không người lập. `departDate` = ngày đi (ngày khởi hành lớn nhất; null nếu chưa có ngày). Dựng ở `orders/pool.ts` (danh sách
 * trường được phép); thêm khoá = sửa cả bài khoá `src/modules/orders/pool.test.ts`.
 */
export interface PoolOrderDto {
  orderId: string;
  orderCode: string;
  departDate: string | null;
  services: PoolServiceDto[];
  /** ADR-0030 điều 3: lần thay đổi người phụ trách gần nhất là Từ chối → chip «được trả lại». Chỉ cờ — không tên, không lý do. */
  traLai: boolean;
}
/** Đơn chờ nhận: chưa có người phụ trách đang mở, chưa huỷ, chưa qua ngày đi — xếp ngày đi gần nhất trước, chưa có ngày xuống cuối. */
export interface PoolResponse { orders: PoolOrderDto[] }

/**
 * `GET /api/orders/dashboard` (Trang chủ mới, `access: "office"`) — tổng quan cho nhân viên văn phòng.
 * `today`: đơn confirmed mà dịch vụ SỚM NHẤT có ngày đón (bỏ qua dịch vụ không có ngày) rơi đúng hôm nay.
 * `draftCount`: số đơn nháp CỦA NGƯỜI XEM (ADR-0135 Đ3: nháp là vùng riêng của người lập).
 * `unassignedCount`: đơn ĐÃ XÁC NHẬN (không tính nháp, đơn huỷ) chưa có người phụ trách — ADR-0020 điều 7 (M1 = A), ADR-0030 S20-13, ADR-0135 Đ3.
 * `revenueWeek`: doanh thu (tổng `total` hiện hành) của CHÍNH người xem trong tuần `from`..`to` (thứ Hai–Chủ nhật, giờ Việt Nam, hai đầu bao gồm).
 * `revenueWeek.daily`: ĐÚNG 7 phần tử (thứ Hai→Chủ nhật, cùng số hiện hành), ngày không có đơn vẫn có phần tử `total: 0` — dữ liệu cho
 * biểu đồ cột "Doanh thu của tôi" (Đợt D Task 2).
 */
/** `GET /api/orders/dem-nhap` — số đơn nháp của CHÍNH người gọi (huy hiệu "Đơn hàng" ở thanh bên); cùng số `DashboardResponse.draftCount`, không kéo cả Bảng điều khiển. */
export interface DraftCountResponse { draftCount: number }
export interface DashboardResponse {
  today: OrderSummaryDto[];
  /** Chuyến đón ngày mai / ngày kia — cùng luật và cùng người xem như `today` (góp ý YC-0007). */
  tomorrow: OrderSummaryDto[];
  dayAfter: OrderSummaryDto[];
  draftCount: number;
  unassignedCount: number;
  revenueWeek: { total: number; count: number; from: string; to: string; daily: { date: string; total: number }[] };
}

// ---- Nhật ký -----------------------------------------------------------------
export interface AuditEntryDto {
  action: AuditAction;
  staffId: string | null;
  staffName: string;
  at: string;
  detail: string | null;
}

export interface AuditRecordDto extends AuditEntryDto {
  id: string;
  targetType: AuditTargetType | null;
  targetId: string | null;
  /** Nhãn dễ đọc của đối tượng: mã đơn, tên nhân viên hoặc mã dịch vụ. */
  targetLabel: string | null;
  /** Có giá trị khi đối tượng là đơn — để giao diện tạo liên kết. */
  orderId: string | null;
}

export interface AuditListResponse { entries: AuditRecordDto[]; hasMore: boolean }

// ---- Danh mục dịch vụ --------------------------------------------------------
/** Dịch vụ như nhân viên bán hàng thấy (giá đã áp ghi đè của Admin). */
export interface CatalogServiceDto extends CatalogService {
  supported: boolean;
  /** ADR-0058 Đ5: nhóm hiện hành; `null` = chưa phân loại HOẶC nhóm đang tắt. */
  groupCode: string | null;
  /**
   * ADR-0118 Đ1: nhóm hiện hành của dịch vụ có đưa đón không — `false` thì form KHÔNG dựng khối đưa đón và máy chủ từ chối ghi / xác nhận chặng (`transfer_disabled`). Chưa phân loại, nhóm
   * đang tắt dùng → `true`. Cùng giá trị cho mọi vai (cờ là dữ liệu, không theo vai).
   */
  transferEnabled: boolean;
  /**
   * ADR-0229 Đ7: giá ĐÃ CỘNG MÙA VỤ theo đoạn ngày đi (chỉ ở `GET /api/catalog/for-order`; vắng / rỗng = mọi ngày dùng `prices`). Form chọn đoạn chứa ngày đi của dịch vụ
   * để hiện giá và gửi `catalogPriceSeen`. `mucTang` chỉ gửi cho người dùng văn phòng (Đ9: Đối tác chỉ thấy giá cuối).
   */
  giaTheoNgay?: { tu: string; den: string; prices: Prices; mucTang?: { phanTram: number; soTien: number } }[];
  /**
   * ADR-0220: khoảng «Ngừng bán theo ngày» còn hiệu lực của dịch vụ (theo mã hoặc theo nhóm hiện hành), "YYYY-MM-DD" gồm hai đầu — chỉ ở `GET /api/catalog/for-order`, vắng khi không có.
   * Form lập đơn ẩn dịch vụ khỏi ô chọn khi ngày đi trúng khoảng; máy chủ vẫn chặn ở cổng ghi đơn.
   */
  ngungBanNgay?: { tu: string; den: string }[];
}

/** ADR-0058 Đ5: nhóm cho form đơn — chỉ nhóm đang dùng có ≥ 1 dịch vụ đang hiện, xếp theo thứ tự. */
export interface CatalogGroupDto { code: string; name: string }
/** ADR-0058 Đ4: nhóm như Quản trị thấy (kể cả nhóm tắt); `soDichVu` = số dịch vụ hiện hành; `updatedAt` dùng làm `expectedUpdatedAt` khi sửa. */
export interface CatalogAdminGroupDto extends CatalogGroupDto { sortOrder: number; active: boolean; /** ADR-0118 Đ1: cờ «Có đưa đón» của nhóm (mặc định bật). */ transferEnabled: boolean; soDichVu: number; updatedAt: string;
  /** ADR-0253 Đ2.1: mã điểm đến của nhóm. */ diemDen: string; /** ADR-0253 Đ2.7: dấu «nhóm thuê xe» (luật X3). */ laNhomThueXe: boolean }

export interface CatalogConflictDto { code: PaxCode; base: number | null; current: number | null; override: number }

export interface CatalogAdminItemDto {
  code: string;
  name: string;
  unit: string;
  supported: boolean;
  inSheet: boolean;
  notes: CatalogService["notes"];
  sheetPrices: Prices;
  prices: Prices;
  hidden: boolean;
  overridden: PaxCode[];
  conflicts: CatalogConflictDto[];
  overrideUpdatedAt: string | null;
  updatedAt: string;
  /** ADR-0058 Đ5: nhóm hiện hành thật (kể cả nhóm đang tắt); `null` = chưa phân loại. */
  groupCode: string | null;
  /** ADR-0149 Đ1: ô «Được đón không» của dịch vụ — GROUP (theo nhóm) / ALWAYS / NEVER; thắng cờ đưa đón của nhóm. */
  transferRule: QuyTacDuaDon;
  /** ADR-0201 Đ1: tên hiển thị do Nền tảng giữ (thắng `name` — tên Sheet — ở danh mục lập đơn); `null` = dùng tên Sheet. */
  tenHienThi: string | null;
  /** ADR-0201 Đ1: mô tả dịch vụ (chữ thuần); `null` = chưa có. */
  moTa: string | null;
  /** ADR-0201 Đ3: đường xem ảnh đại diện; `null` = chưa có ảnh. */
  anh: string | null;
  /** ADR-0242 Đ2.2: giá gốc phí đưa đón hiện hành (mỗi khách, xe riêng; `null` = chưa có giá) — form «Sửa dịch vụ» điền sẵn để lần lưu không xoá mất. */
  phiDon: { moiKhach: number | null; xeRieng: number | null };
  /** ADR-0253 Đ2.3: điểm đến của dịch vụ, đọc từ view `v_ctl_service_destination` (nhóm hiện hành; chưa xếp nhóm ⇒ mặc định) — giao diện không tự nối. */
  diemDen: string;
}
/** `GET|PUT /api/catalog/:code/chi-tiet` (ADR-0201 Đ1). PUT nhận `{ tenHienThi: string | null, moTa: string | null }`, trả cùng hình. */
export interface CatalogChiTietResponse { ma: string; tenSheet: string; tenHienThi: string | null; moTa: string | null; cauTenSheetDoi: string | null; /** ADR-0201 Đ3: đường xem ảnh đại diện (có dấu phiên bản); `null` = chưa có ảnh. Tải/gỡ: `PUT /api/catalog/:code/anh` `{ noiDung: base64 | null }`. */ anh: string | null }
/** `PUT /api/catalog/:code/transfer-rule` — `expectedTransferRule` = lựa chọn người dùng đang thấy (khoá lạc quan); trả `CatalogItemResponse`. */
export interface CatalogTransferRuleRequest { transferRule: QuyTacDuaDon; expectedTransferRule: QuyTacDuaDon }

export interface CatalogSyncStateDto {
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  lastErrorCode: string | null;
  lastError: string | null;
  itemCount: number | null;
  /** `code` + `giuLai`: dòng sai của dịch vụ đang bán — Nền tảng giữ bản đã lưu (TT1). `daBao` chỉ để máy chống gửi tin lặp. */
  problems: { row: number; message: string; code?: string; giuLai?: boolean; daBao?: boolean }[];
}

export interface CatalogPublicResponse { items: CatalogServiceDto[]; sync: { lastSuccessAt: string | null; error: string | null }; groups: CatalogGroupDto[] }
/** `GET /api/catalog/dem-xung-dot` — số dịch vụ có xung đột giá với Sheet (huy hiệu "Dịch vụ & giá" ở thanh bên); không kéo cả danh mục. */
export interface CatalogConflictCountResponse { conflictCount: number }
export interface CatalogAdminResponse { items: CatalogAdminItemDto[]; sync: CatalogSyncStateDto; groups: CatalogAdminGroupDto[] }
/** `GET /api/catalog/groups` — `chuaPhanLoai` = số dịch vụ của danh mục (kể cả ẩn / đã rời Sheet) không có nhóm hiện hành. */
export interface CatalogGroupsResponse { groups: CatalogAdminGroupDto[]; chuaPhanLoai: number }
/** `POST /api/catalog/groups` (201), `PATCH /api/catalog/groups/:code`. */
export interface CatalogGroupResponse { group: CatalogAdminGroupDto }
/** `PUT /api/catalog/group-assignments` — `doi` số dịch vụ đổi nhóm thật, `boQua` số mã đã ở đúng nhóm (không ghi). */
export interface CatalogGroupAssignResponse { doi: number; boQua: number }
/** `GET /api/catalog/:code/group-history` — mới nhất trước; `createdBy` là id tài khoản (`null` = Hệ thống gieo); `nhom` là tên (`null` = Chưa phân loại). */
export interface CatalogGroupHistoryResponse { items: { luc: string; createdBy: string | null; nhom: string | null }[] }
export interface CatalogItemResponse { item: CatalogAdminItemDto }
/** `GET /api/catalog/quan-ly-ban` (ADR-0169 Đ5): màn hẹp của Quản lý bán hàng. Không có giá, không có dữ liệu nhà cung cấp. `dangBan` = false là đã ngừng bán. */
export interface CatalogQuanLyBanResponse { dichVu: { code: string; ten: string; dangBan: boolean; groupCode: string | null }[]; nhom: { code: string; ten: string }[] }
/** `PUT /api/catalog/:code/ngung-ban` (ADR-0169 Đ5). */
export interface CatalogNgungBanInput { ngungBan: boolean }
/** ADR-0174: ô «Có vé». `nguon`: dòng riêng của dịch vụ, theo nhóm, hay chưa ai khai. */
export interface CatalogCoVeResponse { dichVu: { code: string; coVe: boolean; nguon: "SERVICE" | "GROUP" | "CHUA_KHAI" }[]; nhom: { code: string; coVe: boolean }[] }
export interface CatalogCoVeInput { pham: "SERVICE" | "GROUP"; ma: string; coVe: boolean }
/** ADR-0175 Đ1.2: ô «Vé do ai phát», chỉ trên từng dịch vụ. GET trả mọi dịch vụ của danh mục kèm giá trị hiện hành (chưa đặt là `HANG_NGOAI`). */
/** ADR-0175 Đ1.2, ADR-0230 Đ3: `dichVu[].nguon` = giá trị đã gộp (dòng riêng, không thì nhóm hiện tại, không thì vé hãng ngoài); `theo` = lấy từ đâu; `nhom` = các nhóm đã đặt. */
export interface CatalogNguonVeResponse { dichVu: { ma: string; nguon: "HANG_NGOAI" | "TOUR_DAO"; theo: "SERVICE" | "GROUP" | "CHUA_KHAI" }[]; nhom: { ma: string; nguon: "HANG_NGOAI" | "TOUR_DAO" }[] }
/** Gửi `ma` (một dịch vụ) HOẶC `nhom` (một nhóm đang hoạt động), không cả hai. */
export type CatalogNguonVeInput = { ma: string; nguon: "HANG_NGOAI" | "TOUR_DAO" } | { nhom: string; nguon: "HANG_NGOAI" | "TOUR_DAO" };
/** ADR-0231: ô «Hotline trên vé». Chỉ dịch vụ đã đặt số; `so` dạng chuẩn chỉ chữ số. Gửi `so` null hoặc chuỗi rỗng = dùng hotline công ty. */
export interface CatalogSoHoTroResponse { dichVu: { ma: string; so: string }[] }
export interface CatalogSoHoTroInput { ma: string; so: string | null }
export interface CatalogNgungBanResponse { code: string; ngungBan: boolean }
/** ADR-0220: một khoảng «Ngừng bán theo ngày» còn chặn. `ma` = mã dịch vụ hoặc mã nhóm theo `phamVi`; `ten` = tên dịch vụ / tên nhóm để hiện. Ngày "YYYY-MM-DD", gồm cả hai đầu. */
export interface CatalogNgungBanNgayDto { id: string; phamVi: "SERVICE" | "GROUP"; ma: string; ten: string; tuNgay: string; denNgay: string; ghiChu: string | null; taoLuc: string }
export interface CatalogNgungBanNgayInput { phamVi: "SERVICE" | "GROUP"; ma: string; tuNgay: string; denNgay: string; ghiChu?: string | null }
export interface CatalogNgungBanNgayListResponse { khoang: CatalogNgungBanNgayDto[] }
/** `soDonDaXacNhan`: số đơn đã xác nhận có ngày khởi hành trong khoảng (chỉ con số); `null` = không đếm được. */
export interface CatalogNgungBanNgayResponse { khoang: CatalogNgungBanNgayDto; soDonDaXacNhan: number | null }
/** ADR-0229: một quy tắc «Giá mùa vụ». `cuaToi` = người đang xem đặt quy tắc này (không được tự duyệt — giao diện ẩn nút Duyệt, máy chủ chặn). Ngày "YYYY-MM-DD", gồm hai đầu. */
export interface CatalogGiaMuaVuDto {
  id: string; phamVi: "SERVICE" | "GROUP"; ma: string; ten: string; tuNgay: string; denNgay: string; phanTram: number; soTien: number; ghiChu: string | null;
  taoLuc: string; daDuyet: boolean; duyetLuc: string | null; cuaToi: boolean;
}
export interface CatalogGiaMuaVuInput { phamVi: "SERVICE" | "GROUP"; ma: string; tuNgay: string; denNgay: string; phanTram: number; soTien: number; ghiChu?: string | null }
/** Quy tắc chưa kết thúc và chưa qua ngày cuối (chờ duyệt và đang áp) + trần % hiện hành. */
export interface CatalogGiaMuaVuListResponse { quyTac: CatalogGiaMuaVuDto[]; tranPhanTram: number }
export interface CatalogGiaMuaVuResponse { quyTac: CatalogGiaMuaVuDto }
export interface CatalogGiaMuaVuTranResponse { tranPhanTram: number }
/** ADR-0266: một dòng giá của chính sách — giá của MỘT dịch vụ theo loại khách; `null` = ô trống (dùng giá hiện tại). */
export interface CatalogChinhSachGiaDongDto { ma: string; ten: string; gia: Prices }
/** ADR-0266: một «Chính sách giá» của một nhóm cho khoảng ngày đi (gồm hai đầu). `cuaToi` = người đang xem đặt (không tự duyệt được — giao diện ẩn nút, máy chủ chặn). */
export interface CatalogChinhSachGiaDto {
  id: string; nhom: string; tenNhom: string; tuNgay: string; denNgay: string; ghiChu: string | null; taoLuc: string; daDuyet: boolean; duyetLuc: string | null; cuaToi: boolean;
  dong: CatalogChinhSachGiaDongDto[];
}
export interface CatalogChinhSachGiaInput { nhom: string; tuNgay: string; denNgay: string; ghiChu?: string | null; dong: { ma: string; gia: Partial<Prices> }[] }
/** Chính sách chưa kết thúc, chưa qua ngày cuối của nhóm + dịch vụ đang thuộc nhóm với giá hiện tại (form làm sẵn — Đ1 mục 2; ô `null` = loại khách không bán). */
export interface CatalogChinhSachGiaListResponse { chinhSach: CatalogChinhSachGiaDto[]; dichVu: { ma: string; ten: string; gia: Prices }[] }
export interface CatalogChinhSachGiaResponse { chinhSach: CatalogChinhSachGiaDto }
export interface CatalogSyncResponse {
  ok: true;
  added: number;
  changed: number;
  hidden: number;
  unchanged: number;
  itemCount: number;
  problems: { row: number; message: string; code?: string; giuLai?: boolean }[];
  /** Số dịch vụ đang bán mà dòng Sheet sai nên được giữ theo bản đã lưu (không ẩn). */
  giuLai?: number;
  warnings: { row: number; message: string }[];
}

// ---- Thông tin công ty (module company) --------------------------------------
/** Hồ sơ công ty hiển thị công khai (màn đăng nhập, xác nhận đơn). Cố ý KHÔNG có số Zalo, đường dẫn logo, người sửa. */
export interface CompanyDto {
  /** Tên pháp lý đúng như trong hồ sơ ("CÔNG TY TNHH TOUR ĐẢO"). */
  name: string;
  taxCode: string;
  address: string;
  hotline: string;
  /** Có thể chưa khai → null. */
  email: string | null;
}

export interface CompanyResponse { company: CompanyDto }

// ---- Người phụ trách đơn (module dispatch; ADR-0006, ADR-0009) ---------------
/** Người phụ trách đang mở của một đơn: người nhận trách nhiệm chăm sóc khách (gọi xác nhận, đón); sửa được đơn như người lập. Chỉ tên, KHÔNG có SĐT. */
export interface HandlerDto {
  partyId: string;
  /** Tài khoản của người đó; null nếu hồ sơ chưa/không còn tài khoản. */
  staffId: string | null;
  name: string;
}

/** `GET /api/dispatch/handlers?orderIds=a,b,c` (tối đa 100 id): mọi id gửi lên đều có mặt; `null` = đơn chưa có người phụ trách (hoặc không có đơn đó). */
export interface HandlersResponse {
  handlers: Record<string, HandlerDto | null>;
  /** ADR-0030 điều 3 (chỉ thêm — bản giao diện cũ bỏ qua): id các đơn CHƯA có người mà lần thay đổi phụ trách gần nhất là Từ chối → «Chờ nhận · được trả lại».
   * Chỉ id — không tên người trả, không lý do (ADR-0131). */
  traLai: string[];
}

/**
 * Nhân sự có thể được giao phụ trách (`checkAssignee` của dispatch): đang hoạt động, có hồ sơ, không mang quyền Đối tác, và có quyền Bán hàng, Quản trị
 * (kể cả Toàn quyền) hoặc Hướng dẫn viên (cấp hẹp — ADR-0014 điều 6, ADR-0030). Chỉ tên, KHÔNG có SĐT.
 */
export interface AssigneeDto {
  staffId: string;
  partyId: string;
  name: string;
  /**
   * Nhãn nhóm HIỂN THỊ để bảng chọn gom người ("Hướng dẫn viên" / "Bán hàng" / "Quản trị" — Task 1.8 phần b ADR-0030), máy chủ tính bằng
   * `assigneeRoleLabel` (`src/shared/assignee-pick.ts`): một nhãn cho mỗi người, ưu tiên Hướng dẫn viên > Quản trị > Bán hàng. KHÔNG phải luật quyền.
   */
  roleLabel: string;
}
export interface AssigneesResponse { assignees: AssigneeDto[] }

/** `PUT /api/orders/:id/handler` — đặt/đổi người phụ trách (hoặc tự nhận khi đơn chưa có người: `staffId` = chính mình). */
export interface SetHandlerInput { staffId: string }
export interface SetHandlerResponse { handler: HandlerDto }
/** Đường HDV huỷ đơn / sửa số khách: `dongBoChuyen` = phần "chuyến" (ADR-0104 Đ2) — chỉ câu cố định + cờ, không dữ liệu chuyến (HDV không có trip.view). */
export interface HandlerCancelResponse { ok: true; dongBoChuyen?: DongBoChuyenDto }
/** `POST /api/orders/:id/handler-refuse` (ADR-0030 điều 1): chỉ cờ — không dữ liệu đơn (người vừa trả không còn xem được đơn). */
export interface HandlerRefuseResponse { ok: true }

// ---- Hạn mức «Từ chối» (ADR-0032). Không SĐT, không tên khách, không mã đơn. ----
/** Một hướng dẫn viên trên bảng số lần (điều 8). `biGioiHan` false = tài khoản lai có quyền văn phòng — «không áp hạn mức». */
export interface HanMucTuChoiNguoiDto {
  partyId: string;
  ten: string;
  biGioiHan: boolean;
  tuChoiTuan: number;
  huyTuan: number;
  chuoi: number;
  tuChoiCuoi: { luc: string; lyDo: MaLyDoTuChoi } | null;
}
export interface HanMucTuChoiResponse {
  caiDat: (CaiDatHanMuc & { tuLuc: string }) | null;
  /** Người xem đổi được cài đặt / đặt lại (ô `settings.ops`). */
  doiDuoc: boolean;
  nguoi: HanMucTuChoiNguoiDto[];
}
export interface HanMucCaiDatResponse { caiDat: CaiDatHanMuc & { tuLuc: string } }
export interface HanMucDatLaiResponse { soNguoi: number }
/** «Còn N lần» trong hộp Từ chối (điều 9); null = không hiện dòng. */
export interface ConLaiTuChoiResponse { conLai: { lienTiep: number; tuan: number } | null }
/** Bảng chọn người (điều 10): lần Từ chối mới nhất của CHÍNH đơn này, theo hồ sơ. */
export interface TuChoiTruocResponse { tuChoi: Record<string, { luc: string; lyDo: MaLyDoTuChoi }> }
export interface HandlerMoneyEditResponse { ok: true; dongBoChuyen?: DongBoChuyenDto }

/**
 * Màn "việc của tôi" (`GET /api/dispatch/mine`, module dispatch — ADR-0014 điều 6/11, ADR-0030 S23-8). Viết ĐỘC LẬP, KHÔNG `Pick`/`Omit` từ
 * `OrderDto`/`OrderServiceDto`/`OrderItemDto` — mỗi trường ở đây là một quyết định có chủ ý, một lần đổi kiểu dữ liệu đơn sau này không được tự lọt
 * thêm trường nào (giá từng dòng, giảm giá, ghi chú thanh toán… vẫn KHÔNG có). Từ Task 1.8 (chủ dự án quyết 2026-09-27: HDV cần biết còn thu bao
 * nhiêu) có ĐÚNG ba trường tiền cấp đơn — `total`, `depositAmount`, `remainingAmount` — số HIỆN HÀNH sau điều chỉnh (ADR-0017 điều 5), dựa trên ô
 * `money.view` phạm vi `assigned` đã cấp cho HDV (ADR-0017, thu hẹp ở ADR-0030 S23-5); route hỏi ô đó (ADR-0019 điều 2). Không có bảng giá, không
 * có tiền từng dịch vụ.
 */
export interface MyAssignmentServiceDto extends TripInfoDto {
  id: string;
  name: string;
  /** null = nhập tay — CHỈ ĐỌC ở màn này (route handler-money-edit chỉ nhận dịch vụ từ danh mục). */
  catalogCode: string | null;
  pax: PaxCounts;
  /** Loại khách sửa được cho dịch vụ này (rỗng nếu nhập tay hoặc thiếu giá đã chụp) — KHÔNG lộ giá, chỉ nói được sửa loại nào. */
  editablePaxCodes: PaxCode[];
}
export interface MyAssignmentDto {
  orderId: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  /** Từ bản 1.6: đơn NHÁP cũng có trong danh sách (không chỉ đã xác nhận) — giao diện dùng `status` để ẩn nút huỷ/sửa số khách (`myJobActions`). */
  status: OrderStatus;
  /** Tổng tiền của đơn (VNĐ), số hiện hành sau điều chỉnh số khách — cùng số với `OrderDto.total` của chi tiết đơn. "Đã thu / còn thu" lấy qua
   *  `POST /api/ledger/balances` (billing — ADR-0026 đ9), không nằm ở đây. VẮNG ở đơn theo luật sổ mới khi người gọi chỉ xem đơn được giao (ADR-0295 C2): đọc số cần thu. */
  total?: number;
  /** ADR-0230 Đ2: đơn «Trả lúc check-in» — HDV nhắc thu tiền mặt (số «còn thu» lấy từ sổ tiền, như các thẻ khác). Chỉ cờ, không thêm tiền. */
  traLucCheckin: boolean;
  services: MyAssignmentServiceDto[];
}
export interface MyAssignmentsResponse { assignments: MyAssignmentDto[] }

// ---- Địa điểm (module locations) ---------------------------------------------
export interface LocationTypeDto {
  code: string;
  name: string;
}

export interface LocationDto {
  id: string;
  code: string;
  name: string;
  locationTypeCode: string;
  locationTypeName: string;
  address: string | null;
  sortOrder: number;
  active: boolean;
  /**
   * ADR-0118 Đ4: thứ tự «Chọn nhanh» 1–99 (`null` = không chọn nhanh). Điểm ĐANG DÙNG có số này hiện thành nút dưới ô Nơi trả (chiều đi) / Nơi đón (chiều về) ở form Tạo đơn;
   * điểm ngưng dùng vẫn mang số nhưng giao diện lọc theo `active`. Gửi lên `PUT /api/locations/:id`: số 1–99 hoặc `null` (bỏ); KHOÁ VẮNG = giữ giá trị đang lưu.
   */
  quickPickOrder: number | null;
  /** ADR-0147 Đ1: khu vực đón (`null` = chưa xếp). Gửi lên `PUT /api/locations/:id`: mã khu vực, `null` (bỏ xếp) hoặc VẮNG (giữ nguyên). */
  zoneCode: string | null;
  /** ADR-0253 Đ2.1: mã điểm đến của địa điểm. Gửi lên `POST`/`PUT /api/locations*`: mã điểm đến, hoặc VẮNG (thêm ⇒ mặc định; sửa ⇒ giữ nguyên). */
  diemDen: string;
  /** Mốc cập nhật cuối — gửi lại làm `expectedUpdatedAt` khi sửa (khoá lạc quan). */
  updatedAt: string;
}

/** Khu vực đón (ADR-0147 Đ1). `soDiaDiem` = số địa điểm đang xếp vào khu vực (kể cả địa điểm ngưng dùng). */
export interface VungDonDto { code: string; name: string; sortOrder: number; active: boolean; soDiaDiem: number; updatedAt: string }
export interface VungDonResponse { zone: VungDonDto }
export interface LocationListResponse { locations: LocationDto[]; types: LocationTypeDto[]; zones: VungDonDto[] }
export interface LocationResponse { location: LocationDto }

// ---- Điểm đến (module locations, ADR-0253 Đ1) ----------------------------------
/** Một điểm đến cho mọi tài khoản nhân viên (`GET /api/diem-den`): chỉ mã, tên, đang bật, mặc định. */
export interface DiemDenDto { ma: string; ten: string; dangBat: boolean; macDinh: boolean }
/** Một điểm đến cho màn quản (`GET /api/diem-den/quan`, ô settings.ops). */
export interface DiemDenQuanDto extends DiemDenDto { thuTu: number; dongThuongHieu: string; khauHieu: string; updatedAt: string }
export interface DiemDenListResponse { diemDen: DiemDenDto[] }
export interface DiemDenQuanListResponse { diemDen: DiemDenQuanDto[] }
export interface DiemDenQuanResponse { diemDen: DiemDenQuanDto }

// ---- Hồ sơ (module parties) --------------------------------------------------
export type PartyKind = "PERSON" | "ORGANIZATION";

export interface ContactPointDto {
  id: string;
  /** ADR-0122 đ6: thêm ADDRESS (địa chỉ cá nhân) — chỉ trả cho người giữ party.personal.view hoặc chính chủ (src/modules/parties/rieng-tu.ts). */
  kind: "PHONE" | "EMAIL" | "ADDRESS";
  value: string;
  label: string | null;
  isPrimary: boolean;
  /** Ngày dân sự giờ Việt Nam (YYYY-MM-DD). `validTo` null = còn hiệu lực. */
  validFrom: string;
  validTo: string | null;
}

export interface PartyRoleDto {
  id: string;
  roleTypeCode: string;
  roleName: string;
  locationId: string | null;
  locationName: string | null;
  validFrom: string;
  validTo: string | null;
}

/** Màn tổ chức (ADR-0213 Đ2, Đ6; mốc B1 Task 10): người quản lý, thành viên, yêu cầu chuyển đang mở, thư báo người quản lý cũ. Chỉ mã hồ sơ và tên — không số điện thoại, không email. */
export interface ToChucNguoiDto { partyId: string; ten: string; tuNgay: string }
export interface ToChucDto {
  partyId: string;
  ten: string;
  /** `coHieuLuc` = người quản lý có hiệu lực (Đ2.8): tài khoản đang bật, còn quyền Đối tác, hồ sơ chưa gộp, tổ chức còn vai. */
  nguoiQuanLy: (ToChucNguoiDto & { coHieuLuc: boolean }) | null;
  thanhVien: ToChucNguoiDto[];
  yeuCauChuyen: { id: string; nguoiDeXuat: { partyId: string; ten: string }; luc: string }[];
  /** Thư báo người quản lý cũ của lần chuyển gần nhất (CHO = chưa gửi được, gửi lại được). */
  thu: { trangThai: "CHO" | "DA_GUI" | "KHONG_EMAIL"; ngay: string } | null;
  /** ADR-0213 Đ7 (mốc B2, Task 15): lời mời còn dùng được (mở còn hạn, hoặc đang giữ cho một phiếu đăng ký). KHÔNG số điện thoại, KHÔNG mã — mã chỉ hiện một lần lúc tạo. */
  loiMoi?: { id: string; trangThai: "MO" | "GIU_CHO_PHIEU"; hetHan: string; taoLuc: string }[];
  /** ADR-0213 Đ8.2 (mốc B2, Task 16): chế độ thành viên hiện hành — «Chỉ soạn» hoặc «Soạn và gửi người quản lý xác nhận» (mặc định). */
  cheDo?: "CHI_SOAN" | "SOAN_VA_GUI";
}
export interface ToChucResponse { toChuc: ToChucDto }
/** ADR-0213 Đ7.1: trả lời của lệnh tạo lời mời — luôn 201, luôn cùng câu dù số được mời có tài khoản hay chưa. `ma` dạng XXXX-XXXX, chỉ trả MỘT lần. */
export interface TaoLoiMoiResponse { loiMoi: { id: string; ma: string; hetHan: string }; message: string }
/** ADR-0213 Đ7.4: lời mời gửi tới số đăng nhập của CHÍNH người gọi (`GET /api/to-chuc/loi-moi-cua-toi`). Không số điện thoại. */
export interface LoiMoiCuaToiResponse { loiMoi: { id: string; toChuc: { partyId: string; ten: string }; hetHan: string }[] }
/** ADR-0213 Đ3.1 (Task 11): các tư cách của người gọi cho ô «Tư cách» ở màn Tạo đơn — `GET /api/to-chuc/cua-toi`. Chỉ mã hồ sơ, tên, cờ tổ chức. */
/** `loai` (Task 17): loại liên kết của tư cách — giao diện ẩn «Gửi đơn» khi tư cách là THÀNH VIÊN (ADR-0213 Đ8.1). */
export interface TuCachCuaToiResponse { tuCach: { partyId: string; ten: string; laToChuc: boolean; loai?: "CA_NHAN" | "MANAGER" | "MEMBER" }[] }

export interface PartyRelationshipDto {
  id: string;
  typeCode: string;
  typeName: string;
  fromPartyId: string;
  fromPartyName: string;
  toPartyId: string;
  toPartyName: string;
  validFrom: string;
  validTo: string | null;
}

export interface PartyListItemDto {
  id: string;
  kind: PartyKind;
  displayName: string;
  active: boolean;
  primaryPhone: string | null;
  /** Mã vai trò đang hiệu lực hôm nay (giờ VN). */
  roleCodes: string[];
  /** ADR-0210: dấu xác minh do MÁY CHỦ tính (giao diện không tự tính). null = khách lẻ, không hiện dấu. Vắng mặt ở các phản hồi không phải danh sách / chi tiết Danh bạ (tra cứu, trùng). Chỉ để biết, không chặn việc gì. */
  dauXacMinh?: DauXacMinh | null;
}

export interface PartyDto extends PartyListItemDto {
  familyName: string | null;
  middleName: string | null;
  givenName: string | null;
  /** ADR-0084 Đ1: giới tính của hồ sơ người — 'NAM' | 'NU' | null (chưa ghi; tổ chức luôn null). */
  gender: "NAM" | "NU" | null;
  /** ADR-0122 đ1, đ5: ngày sinh 'YYYY-MM-DD' | null. Khoá VẮNG MẶT khi người xem không giữ party.personal.view và không phải chính chủ (không phải null). */
  birthDate?: string | null;
  legalName: string | null;
  taxCode: string | null;
  address: string | null;
  invoiceEmail: string | null;
  contacts: ContactPointDto[];
  roles: PartyRoleDto[];
  relationships: PartyRelationshipDto[];
  createdAt: string;
  /** Mốc cập nhật cuối — gửi lại làm `expectedUpdatedAt` khi sửa (khoá lạc quan). */
  updatedAt: string;
  /** ADR-0013 điều 6: hồ sơ gắn một tài khoản (kể cả tài khoản đang ngưng). Không kèm id/quyền của tài khoản. */
  accountLinked: boolean;
  /** ADR-0013 điều 6: NGƯỜI ĐANG XEM sửa được tên/liên hệ của hồ sơ này (máy chủ tính). Chỉ để ẩn/hiện nút; máy chủ vẫn chặn. */
  editable: boolean;
  /** ADR-0190: NGƯỜI ĐANG XEM đổi được ô «Đang dùng» (ngừng dùng / dùng lại) của hồ sơ này — máy chủ tính bằng ô party.deactivate; false với hồ sơ gắn tài khoản,
   *  hồ sơ công ty chủ, hồ sơ đã gộp. Chỉ để khoá ô; máy chủ vẫn chặn. */
  activeEditable: boolean;
  /** ADR-0068: hồ sơ này đã gộp vào hồ sơ nào (null = chưa gộp). Hồ sơ đã gộp chỉ đọc (`editable` = false). */
  mergedInto: PartyMergeRef | null;
  /** ADR-0068: các hồ sơ đã gộp VÀO hồ sơ này. */
  mergedFrom: PartyMergeRef[];
}

export interface PartyListResponse { parties: PartyListItemDto[]; hasMore: boolean }
export interface PartyLookupResponse { matches: PartyListItemDto[] }
export interface PartyResponse {
  party: PartyDto;
  /**
   * ADR-0238 Đ1, Đ6 (Phần 2 — đợt sửa cuối Task 7b mục 16; khuôn `daXoa` của DTO đơn Phần 1): hồ sơ (cả tập — hồ sơ phụ của hồ sơ đã xoá) đang ở Thùng rác. CHỈ có (= true) ở
   * `GET /api/parties/:id` khi Toàn quyền (ô `data.restore`) mở thẳng — người khác nhận 410 «Dữ liệu này đã bị xoá». Vắng khoá = hồ sơ còn sống (hoặc máy chủ cũ). Giao diện hiện dải
   * «Hồ sơ này đã bị xoá.» + «Khôi phục» và ẩn việc sửa theo cờ này.
   */
  daXoa?: true;
}
export interface PartyMetaResponse {
  /** MỌI loại vai (cả vai đã ngưng — để hiện đúng tên); `group` OTHER là vai gán được ở trang Danh bạ (/parties), INTERNAL/EXTERNAL chỉ gán ở màn Quản lý tài khoản (/staff) (ADR-0018). */
  /** `partnerLabel` (ADR-0117): loại đối tác được hưởng hoa hồng (nhóm OTHER) — hồ sơ nội bộ không gắn được (máy chủ chặn 409 role_partner_label_conflict). */
  roleTypes: { code: string; name: string; group: "INTERNAL" | "EXTERNAL" | "OTHER"; active: boolean; partnerLabel: boolean }[];
  relationshipTypes: { code: string; name: string }[];
}

// ---- Gộp hồ sơ cá nhân (ADR-0068) — liên hệ chỉ hiện cho người giữ admin.manage (vốn thấy liên hệ ở Danh bạ); KHÔNG BAO GIỜ số giấy tờ. ----
export interface PartyMergeRef { id: string; displayName: string; mergedAt: string }
export type MergeItemKind = "LIEN_HE" | "CONG_VIEC" | "QUAN_HE" | "GIAY_TO";
export interface MergeItemDto { loai: MergeItemKind; nhan: string; ghiChu: string | null }
export interface MergePreviewResponse {
  source: { id: string; displayName: string };
  target: { id: string; displayName: string };
  /** Lý do chặn (rỗng = gộp được). `message` tiếng Việt để hiện thẳng. */
  chan: { code: string; message: string }[];
  chuyen: MergeItemDto[];
  giu: MergeItemDto[];
  bo: MergeItemDto[];
  /** Số đơn đổi người đặt sang hồ sơ chính (nháp + đã xác nhận chưa giao) — không đếm đơn ở Thùng rác (ADR-0238 Đ1), dù gộp vẫn đổi bên đặt của chúng. */
  donDoi: number;
  /** Số đơn giữ ở hồ sơ phụ (đã giao + đã huỷ) — không đếm đơn ở Thùng rác. */
  donGiu: number;
  /** Số dòng công nợ còn hiệu lực giữ ở hồ sơ phụ (sổ "theo người" của hồ sơ chính không thấy) — gồm dòng của đơn đã xoá: số của sổ không bị lọc (ADR-0165 Đ2). */
  dongNoGiu: number;
}
export type LyDoKhopDto = "PHONE" | "NAME" | "LOGIN_PHONE";
export interface PartyDuplicatePairDto { a: PartyListItemDto; b: PartyListItemDto; lyDo: LyDoKhopDto[]; aCoTaiKhoan: boolean; bCoTaiKhoan: boolean }
export interface PartyDuplicatesResponse { pairs: PartyDuplicatePairDto[]; conNua: boolean }
/** Hồ sơ cá nhân khớp khi Thêm tài khoản (ADR-0068 Đ9) — không SĐT của hồ sơ. */
/** `vaiTaiKhoan`: mã các vai tài khoản (ROLE_CODES) hồ sơ đang mở — để form Thêm tài khoản chọn sẵn (Ruling R26) mà không phải đọc hồ sơ qua Danh bạ (Hành chính
 * nhân sự không xem Danh bạ, ADR-0071). Cùng thông tin với `vai` (tên), chỉ ở dạng mã. */
export interface PartyMatchDto { id: string; displayName: string; lyDo: ("PHONE" | "NAME")[]; vai: string[]; vaiTaiKhoan: RoleCode[]; coTaiKhoan: boolean }
/** ADR-0071 điều 3b: `coHoSoKhacTrongDanhBa` = có hồ sơ trùng mà người gọi không được thấy (không xem Danh bạ — Hành chính nhân sự): khách, hồ sơ không vai tài
 * khoản. Không kèm id, tên, vai. Người xem được Danh bạ thấy mọi hồ sơ trùng trong `khop` nên cờ luôn false. */
export interface PartyMatchResponse { khop: PartyMatchDto[]; coHoSoKhacTrongDanhBa: boolean }

// ---- Giấy tờ của người (ADR-0040 D2; module parties) — số LUÔN che ở mọi DTO dưới đây; số đầy đủ CHỈ có ở PersonDocumentRevealResponse. ----
export interface PersonDocumentDto {
  id: string;
  typeCode: string;
  typeName: string;
  classCode: string | null;
  className: string | null;
  /** "••••6789" (4 ký tự cuối của số đã chuẩn hoá; số ngắn hơn 8 ký tự → "••••"); null = giấy không có số. */
  maskedNumber: string | null;
  issuedDate: string | null;
  issuedPlace: string | null;
  /** null = không hạn. */
  expiryDate: string | null;
  /** Số ngày còn lại tới ngày hết hạn (giờ VN); null = không hạn; âm = đã quá hạn. */
  daysLeft: number | null;
  /** Dòng này GIA HẠN dòng nào (giao diện gom "Lịch sử (N)" theo chuỗi này). */
  previousId: string | null;
  /** Chưa huỷ và không có dòng gia hạn còn hiệu lực — chỉ dòng hiện hành gia hạn / sửa sai được. */
  current: boolean;
  voided: boolean;
  /** ADR-0126: dòng đã ẩn danh theo yêu cầu xoá — `maskedNumber` luôn null, không "xem đủ số", không sửa / gia hạn. */
  daXoa: boolean;
  /** Khoá lạc quan của sửa sai (`expectedUpdatedAt`). */
  updatedAt: string;
}
/** `warnDays` = mốc "sắp hết hạn" đang hiệu lực (ADR-0040 D1) — nhãn hạn ở giao diện so với số này, không hằng 30. */
export interface PersonDocumentListResponse { documents: PersonDocumentDto[]; warnDays: number }
/** Chỉ ở POST /api/parties/:id/documents/:did/reveal ("Xem đủ số", ô party.document.reveal; mỗi lần một dòng nhật ký KHÔNG kèm số). */
export interface PersonDocumentRevealResponse { number: string }
// ---- Kho tệp hồ sơ (ADR-0123; lát H-2 Gói 2) — KHÔNG tên tệp gốc, KHÔNG khoá kho, KHÔNG băm (N3). Thân tệp chỉ ở GET …/tep/:tid. ----
export type LoaiTepHoSo = "jpg" | "png" | "heic" | "pdf";
export interface HoSoTepDto { id: string; loai: LoaiTepHoSo; kichThuoc: number; taiLuc: string }
export interface HoSoTepListResponse { tep: HoSoTepDto[] }
export interface HoSoTepCreatedResponse { tep: HoSoTepDto }
/** Hàng "chờ xoá" (Hiến chương 5.16): CHO_XOA = đã quyết xoá, kho chưa xoá xong; TAI_DO_DANG = tải lên chưa xác nhận đã lưu quá 10 phút. */
export interface HoSoTepChoXoaDto { id: string; trangThai: "CHO_XOA" | "TAI_DO_DANG"; lyDo: string | null; luc: string }
/** `conNua` = hàng chờ dài hơn một lượt (50 dòng cũ nhất được trả) — chạy lại xong thì xem lại. */
export interface HoSoTepChoXoaResponse { tep: HoSoTepChoXoaDto[]; conNua: boolean }
export interface HoSoTepChayLaiResponse { daXoa: number; conLai: number }
export interface DocumentTypeDto { code: string; name: string; hasExpiry: boolean; sortOrder: number; active: boolean; updatedAt: string }
export interface LicenseClassDto { code: string; name: string; sortOrder: number; active: boolean; updatedAt: string }
export interface PersonDocumentMetaResponse { types: DocumentTypeDto[]; classes: LicenseClassDto[] }
/** Thân POST /api/parties/:id/documents. */
export interface PersonDocumentAddRequest {
  typeCode: string;
  number?: string | null;
  classCode?: string | null;
  issuedDate?: string | null;
  issuedPlace?: string | null;
  expiryDate?: string | null;
}
/** Thân POST …/documents/:did/renew — KHÔNG gửi `number` (hoặc null) thì máy chủ chép số của dòng trước; không gửi `classCode` thì chép hạng. */
export type PersonDocumentRenewRequest = Omit<PersonDocumentAddRequest, "typeCode">;
/** Thân POST …/documents/:did/correct (người) và …/giay-to/:did/sua-sai (xe) — `reason` thuộc LY_DO_SUA_SAI; `value` của đúng trường; NHAP_NHAM_DONG không gửi `value`. */
export interface DocumentCorrectRequest { reason: LyDoSuaSai; value?: string | null; expectedUpdatedAt: string }
// ---- Hồ sơ của tôi + chính sách riêng tư (ADR-0124, ADR-0126 đ1; lát H-3 Gói 2) — DANH SÁCH CHO PHÉP, giống nhau cho mọi quyền (tiền lệ vá D-1). Số giấy tờ LUÔN che. ----
export type LoaiPhieuTuKhai = "NGAY_SINH" | "DIA_CHI" | "GIAY_TO";
export type TrangThaiPhieuTuKhai = "CHO_XAC_MINH" | "DA_CHAP_NHAN" | "TU_CHOI" | "RUT";
export interface GiayToCuaToiDto { loai: string; soChe: string | null; hetHan: string | null }
/** Giá trị HIỆN HÀNH (đã có trong hồ sơ). Hồ sơ tổ chức: ngaySinh null, diaChi [], giayTo []. */
/** `daXoa` (ADR-0126, Review Focus 1): hồ sơ đã ẩn danh hoá theo yêu cầu xoá — ngày sinh null, liên hệ / giấy tờ rỗng; giao diện hiện "Đã xoá", không bao giờ hiện dấu ẩn danh như dữ liệu. */
export interface HoSoCuaToiDto { loai: "PERSON" | "ORGANIZATION"; hoTen: string; ngaySinh: string | null; diaChi: string[]; dienThoai: string[]; email: string[]; giayTo: GiayToCuaToiDto[]; daXoa: boolean; dauXacMinh: DauXacMinh | null }
/** `hanXuLyXoaNgay` / `hanGiuPhienNgay`: số ngày do chính sách quy định (ADR-0126 đ2, đ8); null = chưa có số (không hạn). */
export interface ChinhSachRiengTuDto { id: string; phienBan: number; mucDich: string; noiDung: string; hieuLucTu: string; hanXuLyXoaNgay: number | null; hanGiuPhienNgay: number | null; /** ADR-0232 Đ10: số năm giữ Ảnh bàn giao; null = bản này chưa có mục ảnh. */ soNamGiuAnh: number | null }
export interface PhieuTuKhaiGiayToDto { loai: string; soChe: string | null; ngayCap: string | null; noiCap: string | null; hetHan: string | null }
/** Giá trị ĐỀ XUẤT của chính người xem (5.23) — chưa dùng ở đâu cho tới khi được xác minh. */
export interface PhieuTuKhaiDto { id: string; loai: LoaiPhieuTuKhai; trangThai: TrangThaiPhieuTuKhai; guiLuc: string; xuLyLuc: string | null; ngaySinh: string | null; diaChi: string | null; giayTo: PhieuTuKhaiGiayToDto | null; daXoa: boolean }
export type TrangThaiPhieuXoa = "CHO_XU_LY" | "DA_THUC_HIEN" | "TU_CHOI" | "RUT";
/** Phiếu yêu cầu xoá dữ liệu của chính mình (ADR-0126 đ2). `han` null = "Chưa có thời hạn trong chính sách". `phanGiuLai`: mã (giao diện gắn nhãn bằng PHAN_GIU_LAI); rỗng khi chưa thực hiện. */
export interface PhieuXoaCuaToiDto { id: string; trangThai: TrangThaiPhieuXoa; guiLuc: string; han: string | null; xuLyLuc: string | null; lyDoTuChoi: string | null; phanGiuLai: string[] }
/** `GET /api/parties/cua-toi`. `hoSo` null = tài khoản chưa gắn hồ sơ. `coTheGui` false thì `lyDoKhongGui` là câu tiếng Việt. `phieu`: 50 phiếu mới nhất. */
export interface HoSoCuaToiResponse {
  hoSo: HoSoCuaToiDto | null;
  chinhSach: ChinhSachRiengTuDto | null;
  dongY: boolean;
  /** Vòng sửa 1 (ruling I-2): mọi phiên bản chính sách mà quyết định mới nhất của hồ sơ là đồng ý (mới trước) — để rút đồng ý được cả bản cũ. */
  dongYPhienBan: { id: string; phienBan: number }[];
  coTheGui: boolean;
  lyDoKhongGui: string | null;
  phieu: PhieuTuKhaiDto[];
  /** ADR-0126 đ2: yêu cầu xoá dữ liệu của chính mình (20 phiếu mới nhất). `coTheGuiXoa` false thì `lyDoKhongGuiXoa` là câu tiếng Việt. Gửi xoá KHÔNG đòi đồng ý chính sách. */
  phieuXoa: PhieuXoaCuaToiDto[];
  coTheGuiXoa: boolean;
  lyDoKhongGuiXoa: string | null;
  loaiGiayTo: { ma: string; ten: string; coHan: boolean }[];
  hangGplx: { ma: string; ten: string }[];
}
/** `POST /api/parties/chinh-sach-rieng-tu` (chỉ Toàn quyền) — thân `{ mucDich, noiDung, hanXuLyXoaNgay?, hanGiuPhienNgay? }` (hai số ngày: số nguyên ≥ 1 hoặc bỏ trống). */
export interface ChinhSachDangResponse { phienBan: number }
/**
 * `POST /api/parties/cua-toi/dong-y` — thân `{ chinhSachId, quyetDinh: "DONG_Y" | "RUT" }`. Đồng ý: chỉ phiên bản hiện hành. Rút: mọi phiên bản đang đồng ý
 * (`dongYPhienBan` của GET — ruling I-2), rút luôn phiếu đang chờ khai theo phiên bản đó (ruling Q2). `dongY` = quyết định vừa ghi là đồng ý.
 */
export interface DongYResponse { dongY: boolean }
/** `POST /api/parties/cua-toi/phieu` — thân `{ chinhSachId, loai, ngaySinh? | diaChi? | giayTo?: { typeCode, number?, classCode?, issuedDate?, issuedPlace?, expiryDate? } }`. */
export interface PhieuTuKhaiTaoResponse { phieuId: string }
/** `POST /api/parties/cua-toi/phieu/:pid/rut`. */
export interface PhieuTuKhaiRutResponse { phieuId: string; trangThai: "RUT" }
/** `POST /api/parties/cua-toi/phieu-xoa` (thân `{ xacNhan: true }`) → 201; `POST …/phieu-xoa/:id/rut` → 200. */
export interface PhieuXoaTaoResponse { id: string }
export interface PhieuXoaRutResponse { id: string; trangThai: "RUT" }

// ---- Xử lý yêu cầu xoá (ADR-0126 đ2, đ3; lát H-5 Gói 2) — route /api/parties/phieu-xoa*, cổng admin, ô party.erasure.process. KHÔNG giá trị cá nhân: xem trước chỉ SỐ ĐẾM. ----
/** Một dòng hàng chờ (`GET /api/parties/phieu-xoa`; quá hạn trước, cũ trước; ngoài cấp bậc bị lọc; tối đa 50). `xuLyDuoc` false thì `lyDoKhong` là câu tiếng Việt. */
export interface PhieuXoaChoDto { id: string; tenHoSo: string; guiLuc: string; han: string | null; trangThaiHan: "chua_co_han" | "con_han" | "qua_han"; xuLyDuoc: boolean; lyDoKhong: string | null }
/** Một dòng đã xử lý (50 mới nhất). `chuaChepNgoai`: đã thực hiện nhưng bản ngoài D1 chưa chép (chạy lại ở `POST …/phieu-xoa/chay-lai`). */
export interface PhieuXoaDaXuLyDto { id: string; ketQua: "DA_THUC_HIEN" | "TU_CHOI" | "RUT"; nguoiXuLy: string | null; luc: string; lyDo: string | null; chuaChepNgoai: boolean }
export interface PhieuXoaChoResponse { phieu: PhieuXoaChoDto[]; daXuLy: PhieuXoaDaXuLyDto[] }
/** `GET /api/parties/phieu-xoa/:pid` (no-store). `phanGiuLai`: mã (giao diện gắn nhãn bằng PHAN_GIU_LAI). `hoSoGopVao`: số hồ sơ phụ đã gộp vào hồ sơ này, cũng bị phủ. */
export interface PhieuXoaXemTruocDto {
  id: string; tenHoSo: string; guiLuc: string; han: string | null; trangThaiHan: string;
  seXoa: { giayTo: number; phieuTuKhai: number; lienHe: number; ngaySinh: boolean; tep: number; phienDangNhap: boolean };
  giuTen: boolean; phanGiuLai: string[]; xuLyDuoc: boolean; lyDoKhong: string | null; hoSoGopVao: number;
}
/** `POST …/phieu-xoa/:pid/thuc-hien` (thân `{ xacNhan: true }`). `conChoXoaKho`: tệp đã quyết xoá nhưng kho chưa xoá; `chuaChepNgoai`: bản ngoài D1 chưa chép. */
export interface PhieuXoaThucHienResponse { ok: true; conChoXoaKho: number; chuaChepNgoai: boolean }
/** `POST …/phieu-xoa/:pid/tu-choi` (thân `{ lyDo: <mã danh sách đóng> }`). */
export interface PhieuXoaTuChoiResponse { ok: true }
/** `POST …/phieu-xoa/chay-lai`. */
export interface PhieuXoaChayLaiResponse { daChep: number; daXoaKho: number; conLoi: number }

// ---- Ảnh hết lý do giữ + ẩn danh phiên cũ (ADR-0126 đ6, đ8; lát H-5 Gói 2, việc 6) — cổng admin, ô party.erasure.process / auth.session.policy. KHÔNG khoá kho, KHÔNG IP / User-Agent. ----
/** Mã lý do hết giữ ảnh (nhãn tiếng Việt: `nhanLyDoXoaAnh`); khớp `LyDoXoaAnh` của parties. */
export type LyDoXoaAnhMa = "HET_HAN" | "DA_GIA_HAN" | "DA_HUY" | "DA_AN_DANH" | "HET_QUAN_HE" | "PHIEU_DA_XU_LY" | "KHONG_NOI";
/** `GET /api/parties/anh-can-xoa` — một tệp ảnh đã hết lý do giữ. `loaiGiayTo`: tên loại giấy tờ đang nối (null = không nối đâu); `taiLuc`: lúc tải lên (ISO). */
export interface AnhCanXoaDto { id: string; tenHoSo: string; loaiGiayTo: string | null; lyDo: LyDoXoaAnhMa; taiLuc: string }
export interface AnhCanXoaResponse { anh: AnhCanXoaDto[] }
/** `POST /api/parties/anh-can-xoa/xoa` (thân `{ ids: string[] }`, 1–50 mã). `boQua`: không trong phạm vi, đã có lại lý do giữ hoặc đã quyết xoá; `conChoXoaKho`: đã quyết xoá mà kho chưa xoá xong. */
export interface AnhCanXoaXoaResponse { daQuyet: number; boQua: number; conChoXoaKho: number }
/** `GET /api/sessions/an-danh-cu` — `hanNgay` null = chính sách chưa có thời hạn giữ phiên (không ẩn danh được); `soPhien` = số phiên đã kết thúc quá hạn còn IP / thông tin máy. */
export interface PhienCuAnDanhResponse { hanNgay: number | null; soPhien: number }
/** `POST /api/sessions/an-danh-cu` (409 `chua_co_thoi_han` khi chính sách chưa có số ngày). */
export interface PhienCuAnDanhKetQua { daAnDanh: number }

// ---- Xác minh phiếu tự khai (ADR-0125; lát H-4 Gói 2) — route /api/parties/xac-minh*, cổng accounts, ô party.verify. KHÔNG SĐT, email, vai; số giấy tờ luôn che. ----
/** Một dòng hàng chờ (`GET /api/parties/xac-minh?trang=cho`; tối đa 50, xác minh được trước, cũ trước). `loai`: NGAY_SINH | DIA_CHI | GIAY_TO. `lyDoKhong`: câu tiếng Việt khi `xacMinhDuoc` false. */
export interface PhieuChoXacMinhDto { id: string; loai: string; tenHoSo: string; guiLuc: string; chuyenToanQuyen: boolean; xacMinhDuoc: boolean; lyDoKhong: string | null }
/** Một dòng đã xử lý (`?trang=da-xu-ly`; 50 mới nhất). `lyDo` là chữ trong danh sách đóng; `coChamTaiKhoan`: người xử lý từng chạm tài khoản của chủ phiếu (Toàn quyền chốt cuối). */
export interface PhieuDaXuLyDto { id: string; loai: string; ketLuan: "DA_CHAP_NHAN" | "TU_CHOI"; lyDo: string | null; nguoiXuLy: string; luc: string; coChamTaiKhoan: boolean }
/** `GET /api/parties/xac-minh/:pid` (phiếu đang chờ). `giayTo.soChe` là số che — số đủ chỉ qua `POST …/xem-so`. `coAnh` luôn false cho tới lát nối ảnh (ruling R4). */
export interface PhieuXacMinhChiTietDto {
  id: string; loai: string; tenHoSo: string; guiLuc: string; daGop: boolean;
  ngaySinh: string | null; diaChi: string | null;
  giayTo: { tenLoai: string; soChe: string | null; hang: string | null; ngayCap: string | null; noiCap: string | null; hetHan: string | null; coDongHienHanhCungLoai: boolean; trungHoSoKhac: boolean } | null;
  xacMinhDuoc: boolean; lyDoKhong: string | null; coAnh: boolean;
}
/** `POST /api/parties/xac-minh/:pid/xem-so` (ô party.verify.attachment) — số đủ của phiếu đang chờ; nhật ký ghi TRƯỚC. */
export interface PhieuXemSoResponse { so: string }

// ---- Vận chuyển (ADR-0040 D1; module van-chuyen) ----
export type VehicleStatus = "active" | "maintenance" | "retired";
export interface VehicleDto {
  id: string;
  plateNumber: string;
  chassisNumber: string | null;
  name: string;
  modelYear: number | null;
  /** Số người được chở KHÔNG kể tài xế (giấy cũ ghi 16 chỗ thì là 15). */
  passengerCapacity: number;
  status: VehicleStatus;
  validFrom: string;
  /** Ngày ngừng dùng; null = chưa ngừng. */
  validTo: string | null;
  /** Giấy tờ xe hiện hành gần hạn nhất theo ngưỡng đang hiệu lực: "expired" đã hết, "soon" sắp hết, "none" không có (xe đã ngừng: luôn "none"). */
  alert: "none" | "soon" | "expired";
  /** Tên loại giấy gần hạn nhất và số ngày còn lại (âm = đã quá) — null khi `alert` = "none". */
  alertTypeName: string | null;
  alertDaysLeft: number | null;
  /** Số giấy hiện hành đã hết + sắp hết hạn (bản vẽ màn 01: "… · 2 giấy sắp hết hạn"). */
  alertCount: number;
  updatedAt: string;
  /** ADR-0048 D1: chủ xe — hồ sơ công ty chủ hoặc hồ sơ nhà xe đối tác. */
  ownerPartyId: string;
  /** Tên hiển thị của chủ xe (không liên hệ, không MST). */
  ownerName: string;
  /** Chủ xe là công ty chủ HIỆN TẠI (false = nhà xe, hoặc công ty chủ cũ sau khi đổi công ty chủ). */
  ownerIsCompany: boolean;
}
export interface VehicleDocumentDto {
  id: string;
  typeCode: string;
  typeName: string;
  /** Giấy tờ XE: số đầy đủ (không phải dữ liệu cá nhân — giả định G4); nhật ký vẫn không ghi số. */
  number: string | null;
  issuedDate: string | null;
  expiryDate: string | null;
  daysLeft: number | null;
  previousId: string | null;
  current: boolean;
  voided: boolean;
  updatedAt: string;
}
export interface VehicleListResponse { vehicles: VehicleDto[] }
export interface VehicleResponse { vehicle: VehicleDto; documents: VehicleDocumentDto[] }
/** Thân POST /api/van-chuyen/xe (thêm) — số khung bắt buộc ở máy chủ (Ruling R9). `status` mặc định "active" (xe mới không "retired"). */
export interface VehicleCreateRequest {
  plateNumber: string;
  chassisNumber: string;
  name: string;
  modelYear?: number | null;
  passengerCapacity: number;
  status?: "active" | "maintenance";
  validFrom?: string;
  /** ADR-0048 D1: chủ xe — vắng = công ty chủ; khác thì phải là hồ sơ nhà xe đang hợp tác (409 vehicle_owner_not_carrier). */
  ownerPartyId?: string;
}
/** GET /api/van-chuyen/meta — danh mục loại giấy tờ xe (cả loại đã ngưng, để hiện đúng tên dòng cũ) + ngưỡng "sắp hết hạn" đang hiệu lực (số ngày). */
export interface VanChuyenMetaResponse { documentTypes: DocumentTypeDto[]; warnDays: number }
/** Một dòng "giấy tờ sắp hết hạn" (xe hoặc tài xế) — KHÔNG có số giấy tờ (ADR-0040 D1, D2). */
export interface ExpiringItemDto {
  kind: "vehicle" | "person";
  /** id xe hoặc id hồ sơ người (bấm dòng mở chi tiết xe / hồ sơ ở Danh bạ). */
  targetId: string;
  /** Xe: "biển số · tên xe"; người: tên hiển thị. */
  label: string;
  typeName: string;
  className: string | null;
  expiryDate: string;
  daysLeft: number;
  level: "soon" | "expired";
  /** ADR-0048 D1: tên nhà xe (xe của nhà xe; tài xế đối tác: tên các nhà xe nối ", "); null = của công ty chủ hiện tại / tài xế công ty. Chỉ tên. */
  ownerLabel: string | null;
}
/** GET /api/van-chuyen/cho-chay-thieu/dem (ADR-0184) — số chuyến hôm nay (giờ Việt Nam) chưa kết thúc mà nhãn «Xe thiếu giấy tờ — đã cho chạy» đang hiện; chỉ ô trip.override. */
export interface ChoChayThieuDemResponse { count: number }
/** GET /api/van-chuyen/sap-het-han — `count` = số dòng (đã hết + sắp hết) cho huy hiệu trên menu (R15 điểm 2). */
export interface ExpiringListResponse { warnDays: number; count: number; items: ExpiringItemDto[] }
/** ADR-0048 D1: một nhà xe đang hợp tác — tên, loại hồ sơ, số xe CHƯA NGỪNG, số tài xế "thuộc". Không liên hệ, không MST. */
export interface CarrierDto { partyId: string; name: string; kind: "PERSON" | "ORGANIZATION"; vehicleCount: number; driverCount: number }
/** GET /api/van-chuyen/nha-xe — công ty chủ (null nếu chưa có) + nhà xe đang hợp tác, xếp theo tên. */
export interface CarrierListResponse { ownerCompany: { partyId: string; name: string } | null; carriers: CarrierDto[] }
/** Thân PUT /api/van-chuyen/xe/:id — đủ trường + khoá lạc quan. "Ngừng dùng" = status "retired"; "Dùng lại xe" = status "active"/"maintenance" (R15). */
export interface VehicleUpdateRequest {
  plateNumber: string;
  chassisNumber: string;
  name: string;
  modelYear: number | null;
  passengerCapacity: number;
  status: VehicleStatus;
  expectedUpdatedAt: string;
  /** ADR-0048 D1, Q1 = (a): sửa chủ xe khi nhập nhầm — vắng = giữ chủ; khác chủ hiện tại thì phải là công ty chủ / nhà xe đang hợp tác (409 vehicle_owner_not_carrier). */
  ownerPartyId?: string;
}

// ---- Góp ý / Báo lỗi (module feedback) ----
export interface FeedbackContextDto {
  path?: string;
  orderCode?: string;
  device?: string;
  standalone?: boolean;
  appVersion?: string;
}

export interface FeedbackCreateInput {
  kind: FeedbackKind;
  title: string;
  body: string;
  /** UUID sinh một lần khi mở form; gửi lại cùng mã thì trả yêu cầu cũ (chống trùng khi mạng yếu). */
  clientRequestId: string;
  context?: FeedbackContextDto;
  /** Nhóm nhận (ADR-0119); vắng = nhóm Kỹ thuật (bản web cũ vẫn gửi được). Tài khoản bên ngoài chỉ gửi được Kỹ thuật. */
  teamId?: string;
  /** Đơn liên quan (ADR-0127): chỉ đơn do chính người gửi lập; máy chủ chụp mã đơn lúc gửi. Người gửi KHÔNG đặt được mức ưu tiên (trường `priority` gửi kèm bị bỏ qua). */
  orderId?: string;
  /** Tệp kèm tin mô tả ban đầu (ADR-0144). */
  tep?: FeedbackTepGuiDto[];
}

/** Thân PATCH /api/feedback/:id/xu-ly (và tuyến cũ PATCH /api/feedback/:id): mọi trường tuỳ chọn, phải có ít nhất một thay đổi. */
export interface FeedbackPatchRequest {
  status?: FeedbackStatus;
  /** null = gỡ người xử lý. Chỉ Trưởng nhóm / Toàn quyền. */
  assigneeId?: string | null;
  /** Chỉ khi chuyển sang Đã xong. */
  resolvedIn?: string | null;
  /** Mức ưu tiên (ADR-0127): chỉ người xử lý được phiếu (quyenPhieu.xuLy). */
  priority?: Priority;
}

export interface FeedbackTicketDto {
  id: string;
  /** Mã người đọc, vd YC-0007. */
  code: string;
  kind: FeedbackKind;
  kindName: string;
  status: FeedbackStatus;
  statusName: string;
  title: string;
  context: FeedbackContextDto;
  submitterId: string;
  submitterName: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  /** Người xử lý còn hoạt động (ADR-0119 điều 8). false ⇒ giao diện coi như «chưa ai nhận» (chưa giao, hoặc người giữ đã bị khoá). */
  assigneeActive: boolean;
  resolvedIn: string | null;
  lastActivityAt: string;
  lastPublicReplyAt: string | null;
  createdAt: string;
  /** Có gì mới người xem chưa đọc (chấm đỏ). */
  unread: boolean;
  /** true = email báo nhóm nhận chưa gửi được. Chỉ người xử lý được phiếu (thành viên nhóm giữ phiếu, Toàn quyền) thấy dòng này ở hàng đợi. */
  mailPending: boolean;
  /** Nhóm hỗ trợ đang giữ phiếu (ADR-0119). */
  teamId: string;
  teamName: string;
  /** Nhóm nhạy cảm: tiêu đề/nội dung không ra nhật ký và email chung. */
  teamSensitive: boolean;
  /** Mức ưu tiên (ADR-0127); người gửi chỉ xem. */
  priority: Priority;
  /** Đơn liên quan gắn lúc gửi (ADR-0127): cùng có hoặc cùng null. `orderCode` là mã chụp lúc gửi, không đọc lại từ đơn. */
  orderId: string | null;
  orderCode: string | null;
}

export interface FeedbackMessageDto {
  id: string;
  authorId: string;
  authorName: string | null;
  body: string;
  internal: boolean;
  createdAt: string;
  mine: boolean;
  /** Tệp kèm tin (ADR-0144), theo thứ tự gửi; rỗng khi không kèm. Ai đọc được tin thì thấy tệp của tin. */
  tep: FeedbackTepDto[];
}
// ---- Tệp kèm tin vé hỗ trợ (ADR-0144) — KHÔNG tên tệp gốc, KHÔNG khoá kho, KHÔNG băm (N3). Thân tệp chỉ ở GET /api/feedback/:id/tep/:tid. ----
/**
 * DA_LUU = mở được; DANG_TAI = vừa gửi, kho chưa xong (vài giây); CHUA_TAI_DUOC = quá 10 phút vẫn chưa lưu; DA_GO = Toàn quyền đã gỡ (tin hiện «Tệp đã được gỡ»).
 * Tệp tải hỏng (đã quyết xoá lúc gửi) không có mặt. Loại cùng danh sách với tệp hồ sơ (ADR-0123).
 */
export interface FeedbackTepDto { id: string; loai: LoaiTepHoSo; kichThuoc: number; trangThai: "DA_LUU" | "DANG_TAI" | "CHUA_TAI_DUOC" | "DA_GO" }
/** Một tệp trong thân gửi vé / trả lời: base64 chuẩn của nội dung, không tiền tố `data:`. Tối đa 5 tệp, tổng ≤ 10 MB mỗi tin — máy chủ kiểm lại. */
export interface FeedbackTepGuiDto { noiDung: string }
/** Thân POST /api/feedback/:id/messages. */
export interface FeedbackReplyInput { body: string; internal?: boolean; tep?: FeedbackTepGuiDto[] }
/** Phản hồi 201 của gửi vé / trả lời: chi tiết như GET kèm số tệp chưa lưu được (kho lỗi — tin vẫn đã lưu). Phát lại cùng clientRequestId (200) không có `tepLoi`. */
export interface FeedbackGuiResponse extends FeedbackDetailResponse { tepLoi: number }
/** GET /api/feedback/tep-cho-xoa (chỉ Toàn quyền): cùng hình dạng hàng chờ xoá của tệp hồ sơ — chỉ mã tệp, trạng thái, mã lý do, mốc; không khoá kho. */
export type FeedbackTepChoXoaResponse = HoSoTepChoXoaResponse;
/** POST /api/feedback/tep-cho-xoa/chay-lai. */
export type FeedbackTepChayLaiResponse = HoSoTepChayLaiResponse;

export interface FeedbackStatRow {
  /** Tuần theo strftime('%Y-%W') của created_at. */
  week: string;
  kind: FeedbackKind;
  status: FeedbackStatus;
  count: number;
}

export interface FeedbackListResponse {
  tickets: FeedbackTicketDto[];
}
export interface FeedbackQueueResponse extends FeedbackListResponse {
  stats: FeedbackStatRow[];
  /** Chỉ có ở hàng đợi một nhóm (`GET /api/feedback/queue`): số yêu cầu cho ba nút lọc, theo `status` + `q`, bỏ qua `loc`. */
  dem?: { chuaAiNhan: number; cuaToi: number; tatCa: number };
}
/** Sự kiện nhận việc / giao / chuyển nhóm của một yêu cầu — CHỈ người xử lý thấy (người gửi nhận mảng rỗng). `tu`/`den` là TÊN (người hoặc nhóm), không phải id; không kèm lý do chuyển nhóm. */
export interface FeedbackEventDto { id: string; loai: "CLAIMED" | "ASSIGNED" | "TEAM_CHANGED"; at: string; nguoi: string; tu: string | null; den: string | null }
export interface FeedbackDetailResponse {
  ticket: FeedbackTicketDto;
  messages: FeedbackMessageDto[];
  /** Sự kiện theo thứ tự thời gian; rỗng với người không xử lý được phiếu. */
  suKien: FeedbackEventDto[];
  /** Giữ cho giao diện cũ: luôn bằng `perms.xuLy`. */
  canTriage: boolean;
  /** Quyền của NGƯỜI XEM trên phiếu này (ADR-0119, tính bằng `quyenPhieu` ở máy chủ). Giao diện chỉ ẩn/hiện; máy chủ luôn kiểm lại. */
  perms: { xuLy: boolean; giaoViec: boolean; chuyenNhom: boolean };
}
export interface FeedbackBadgeResponse {
  /** Số yêu cầu CỦA TÔI có phản hồi mới. */
  mine: number;
  /** Số yêu cầu chờ admin (0 với người không phải admin). */
  queue: number;
}
// Nhóm hỗ trợ (ADR-0119).
export interface FeedbackTeamDto { id: string; code: string; name: string; description: string; sensitive: boolean }
export interface FeedbackMyTeamDto { teamId: string; role: "LEAD" | "MEMBER" }
/** GET /api/feedback/teams: nhóm người gọi được gửi tới (bên ngoài chỉ thấy Kỹ thuật), tư cách thành viên của chính người gọi, có phải Toàn quyền. */
export interface FeedbackTeamsResponse { teams: FeedbackTeamDto[]; mine: FeedbackMyTeamDto[]; isSuper: boolean }
/** Quản lý nhóm (chỉ Toàn quyền — ô `feedback.team.manage`): mọi nhóm kể cả đã ngưng, kèm thành viên ĐANG hiệu lực (tên qua view nhãn; null khi không đọc được). */
export interface FeedbackAdminTeamDto extends FeedbackTeamDto { active: boolean; members: { staffId: string; name: string | null; role: "LEAD" | "MEMBER" }[] }
/** GET /api/feedback/admin/teams. POST/PATCH trả `{ team: FeedbackAdminTeamDto }`. */
export interface FeedbackAdminTeamsResponse { teams: FeedbackAdminTeamDto[] }
// Vé hỗ trợ đợt 2a (ADR-0127).
/** GET /api/feedback/:id/messages?since=…: tin mới (người gửi không bao giờ nhận ghi chú nội bộ) + phần đầu phiếu gọn để phát hiện đóng / đổi người / đổi mức / chuyển nhóm. Không ghi mốc đã xem. */
export interface FeedbackMessagesSinceResponse {
  messages: FeedbackMessageDto[];
  /** Sự kiện sau mốc `since` (cùng trần với tin); rỗng với người không xử lý được phiếu. */
  suKien: FeedbackEventDto[];
  /** assigneeActive: như FeedbackTicketDto — false khi chưa ai giữ hoặc người giữ không hợp lệ (đã khoá, bị gỡ khỏi nhóm): giao diện coi như chưa ai nhận. */
  ticket: { status: FeedbackStatus; assigneeId: string | null; assigneeName: string | null; assigneeActive: boolean; priority: Priority; teamId: string };
}
/** GET /api/feedback/teams/:id/members: thành viên ĐANG hiệu lực, còn hoạt động, để Trưởng nhóm giao việc (không có người gửi phiếu, tài khoản bị khoá, tài khoản bên ngoài). */
export interface FeedbackMembersResponse { members: { staffId: string; name: string; role: TeamRole }[] }
/** GET /api/feedback/my-orders: tối đa 30 đơn gần nhất do người gọi lập — CHỈ id, mã đơn, trạng thái (không tiền, không khách, không SĐT). */
export interface FeedbackMyOrdersResponse { orders: { id: string; orderCode: string; status: OrderStatus }[] }

// ---- Thông báo hệ thống (ADR-0034) --------------------------------------------
// "chuyen": tin chuyến xe (ADR-0052 D6, kể cả MQ-07 "giờ hẹn chặng đổi khi đã xếp"); "tai_khoan": ngưng tài khoản giữ tiền — chỉ Toàn quyền nhận (ADR-0090 đ3);
// "doi_sau_xac_nhan": đơn đã xác nhận đổi giờ / nơi đón / số khách / chặng (ADR-0062);
// "moi_ban_hang" / "ban_hang_nhan" / "ban_hang_tu_choi" / "doi_ban_hang" / "hoan_thanh": Bán hàng phụ trách đơn (ADR-0142 Đ7)
// "dieu_chinh": yêu cầu điều chỉnh công nợ — có yêu cầu mới / đã duyệt / bị từ chối / được rút / số dư của bạn đổi (ADR-0115)
// "phieu_dang_ky": có phiếu đăng ký đối tác mới gửi — Quản lý bán hàng, Quản trị hệ thống nhận (ADR-0292).
export type LoaiTin = "thu_cong" | "lap" | "cho_nhan" | "nhan" | "giao" | "xac_nhan" | "huy" | "chuyen" | "tai_khoan" | "doi_sau_xac_nhan" | "dieu_chinh" | "cho_xac_nhan" | "duyet_hoan" | "moi_ban_hang" | "ban_hang_nhan" | "ban_hang_tu_choi" | "doi_ban_hang" | "hoan_thanh" | "phieu_dang_ky";
export interface TinDto {
  id: string;
  loai: LoaiTin;
  /** Câu đã dựng ở máy chủ (tin về đơn) hoặc tiêu đề (tin thủ công). Không chứa tên người làm nếu người xem không được xem lịch sử đơn. */
  cau: string;
  maDon: string | null;
  noiDung: string | null; // chỉ tin thủ công
  nguoiGui: string | null; // chỉ tin thủ công
  /** Nhãn tiếng Việt "Gửi cho" (K3): "Toàn công ty" cho `noi-bo`, tên (các) nhóm quyền cho tin gửi theo nhóm; chỉ tin thủ công, `null` cho tin về đơn. */
  nhomNhan: string | null;
  quanTrong: boolean;
  daHieuLuc: string | null; // tin quan trọng: lúc người xem bấm Đã hiểu
  lienKet: string | null; // tin về đơn
  luc: string; // ISO UTC
  cuaToi: boolean;
  chuaDoc: boolean;
  mo: boolean; // tin chờ nhận đã có người nhận (X2)
}
// quanTrongChuaHieu: tin quan trọng CHƯA "Đã hiểu" của ngăn "Của tôi", tính trên tập ĐÃ LỌC QUYỀN TRƯỚC KHI CẮT TRẦN TOI_DA_TIN — không bị
// ghim mất khi hộp có > 100 tin mới hơn (X4 đứng trên trần; sửa vòng kiểm Task 5→6, một nguồn luật ở locHopThongBao).
export interface HopThongBaoResponse { tin: TinDto[]; soChuaDoc: number; quanTrongChuaHieu: TinDto[] }
export interface TomTatThongBaoResponse { soChuaDoc: number; quanTrongChuaHieu: { id: string; tieuDe: string; nguoiGui: string; luc: string }[] }
export type NguoiNhanTin = "noi-bo" | PermissionCode[];
export interface GuiThongBaoRequest { tieuDe: string; noiDung: string; nguoiNhan: NguoiNhanTin; quanTrong: boolean; clientRequestId: string }
export interface TinDaGuiDto { id: string; tieuDe: string; nguoiNhan: NguoiNhanTin; quanTrong: boolean; luc: string; thuHoiLuc: string | null; soNguoiNhan: number; soDaHieu: number }
export interface DaGuiResponse { tin: TinDaGuiDto[] }
export interface NguoiDaHieuResponse { daHieu: { ten: string; quyen: string; luc: string }[]; chuaHieu: { ten: string; quyen: string }[] }

// ---- Thông báo màn hình khoá / Web Push (ADR-0036) -----------------------------
// `mayNay`: chỉ đúng khi tham số truy vấn `endpoint` khớp MỘT dòng đang bật CỦA CHÍNH staff gọi route (I-2, vòng rà 2026-09-28)
// — không hỏi thì luôn `false`; không lộ máy của người khác (tự lọc theo `staff.id` ở máy chủ, không nhận staff id từ ngoài).
export interface MayThongBaoResponse { khoa: string | null; soMay: number; mayNay: boolean }
// `imLang` (ADR-0039): đang giờ yên lặng (22:00–06:00 VN) VÀ tin không quan trọng — service worker hiện `silent: true` (không rung/kêu).
export interface MoiNhatResponse { tin: { cau: string; lienKet: string | null } | null; imLang: boolean }

// ---- Chính sách điều phối xe (ADR-0049 D2, lát 1.1; module van-chuyen) -------------------------------------------------------------------------------------
// Dòng có ngày hiệu lực, CHỈ THÊM: máy chủ đặt `validFrom` = lúc lưu (thân yêu cầu KHÔNG gửi ngày hiệu lực — I28). `current` = dòng đang hiệu lực.
export interface DispatchPolicyDto {
  id: string;
  /** Mốc tối thiểu (phút) — một con số cho cả lúc đặt và lúc xếp; luôn > 0 (không tắt được — chủ trả lời lần 9). */
  minLeadMinutes: number;
  warnLeadMinutes: number;
  restMinutes: number;
  requireManifest: boolean;
  /** Luôn false: khoá ở CSDL tới khi có ADR hợp đồng (ĐP7). */
  requireContract: boolean;
  /** ADR-0050 VK1-A: kẹp lùi tối đa (phút) khi văn phòng bấm thay khai giờ xảy ra (1…1440; gieo 180). */
  proxyBackdateMaxMinutes: number;
  /** ADR-0055 VK2-B (0071): giờ lái tối đa một ngày (phút, 60…1440; gieo 480) — vượt chỉ cảnh báo. */
  dutyDayMaxMinutes: number;
  /** ADR-0055 VK2-B (0071): chuyến dài hơn (phút, 30…720; gieo 240) → nhắc nghỉ — chỉ cảnh báo. */
  tripNoBreakMaxMinutes: number;
  /** ADR-0096 Đ2 (0084): cửa sổ xuất bến (phút, 60…2880; mặc định nằm trong bảng chính sách) — chỉ xuất bến từ giờ khởi hành dự kiến − cửa sổ. */
  departureWindowMinutes: number;
  /** ADR-0053 D8.1 (0092): hạn Từ chối (phút trước giờ chạy, 60…2880; gieo 720). */
  refuseLeadMinutes: number;
  /** Lời chủ 6.3 (0092): SĐT văn phòng (0xxxxxxxxx) cho nút "Gọi văn phòng" của tài xế; null = chưa nhập. Chỉ Toàn quyền đọc DTO này. */
  officePhone: string | null;
  /** ADR-0052 D4.1 + ADR-0111 Đ3 (c) (0093): phút chờ tài xế xe nhận trả lời đề nghị chuyển khách (1…120; gieo 10). */
  acceptWaitMinutes: number;
  /** ADR-0052 D4.1 + ADR-0111 Đ3 (c) (0093): tự đồng ý chuyển khách khi đạt mọi điều kiện (gieo bật); tắt thì mọi đề nghị chờ Quản trị. */
  autoConfirmTransfer: boolean;
  validFrom: string;
  current: boolean;
  /** R-P23: "ai lưu" — TÊN hiển thị người lưu bản này (hàm tiêm nhãn R-P20; không SĐT, không id); null = bản gieo / khung thử không tiêm nhãn. */
  nguoiLuu: string | null;
}
/** GET/POST /api/van-chuyen/chinh-sach-dieu-phoi — bản đang hiệu lực + lịch sử mọi bản (mới trước). */
export interface DispatchPolicyResponse { current: DispatchPolicyDto | null; history: DispatchPolicyDto[] }
/** ADR-0128 Q1: mốc ra lệnh hiện hành — hai con số Quản trị đặt được (route `/api/van-chuyen/moc-ra-lenh`). */
export interface MocRaLenhResponse { minLeadMinutes: number; warnLeadMinutes: number }
export interface DispatchPolicyCreateRequest {
  minLeadMinutes: number;
  warnLeadMinutes: number;
  restMinutes: number;
  requireManifest: boolean;
  /** BẮT BUỘC (kế hoạch I43): thiếu → 400, không chép ngầm từ dòng cũ. */
  proxyBackdateMaxMinutes: number;
  /** BẮT BUỘC (I43, ADR-0055 VK2-B): thiếu → 400 "tải lại trang". */
  dutyDayMaxMinutes: number;
  /** BẮT BUỘC (I43, ADR-0055 VK2-B). */
  tripNoBreakMaxMinutes: number;
  /** BẮT BUỘC (I43, ADR-0096 Đ2.3): phút, 60…2880 — màn nhập giờ (1–48). */
  departureWindowMinutes: number;
  /** BẮT BUỘC (I43, ADR-0053 D8.1): phút, 60…2880 — màn nhập giờ (1–48). */
  refuseLeadMinutes: number;
  /** BẮT BUỘC có khoá (I43; lời chủ 6.3): chuỗi SĐT hoặc null / "" = không có. */
  officePhone: string | null;
  /** BẮT BUỘC (I43, ADR-0111 Đ3 (c)): phút, 1…120. */
  acceptWaitMinutes: number;
  /** BẮT BUỘC (I43, ADR-0111 Đ3 (c)). */
  autoConfirmTransfer: boolean;
  requireContract?: false;
}
export interface DepartureRuleDto {
  id: string;
  /** Áp cho xe từ số người này trở lên. */
  minCapacity: number;
  subject: "VEHICLE" | "DRIVER";
  documentTypeCode: string;
  /** Tên loại giấy tờ XE (danh mục của van-chuyen); giấy tờ của NGƯỜI chỉ có mã (danh mục của parties — màn hình tra tên ở /api/parties/documents/meta). */
  documentTypeName: string | null;
  validFrom: string;
  validTo: string | null;
  active: boolean;
}
/** GET/POST /api/van-chuyen/dieu-kien, POST …/dieu-kien/:id/dong — mọi điều kiện, đang áp trước. */
export interface DepartureRuleListResponse { rules: DepartureRuleDto[] }
export interface DepartureRuleCreateRequest { minCapacity: number; subject: "VEHICLE" | "DRIVER"; documentTypeCode: string }
export interface LicenseCapacityDto {
  id: string;
  classCode: string;
  /** null = không giới hạn. */
  maxPassengers: number | null;
  validFrom: string;
  current: boolean;
}
/** GET/POST /api/van-chuyen/hang-bang — `current`: một dòng đang hiệu lực mỗi hạng; `history`: mọi dòng. */
export interface LicenseCapacityResponse { current: LicenseCapacityDto[]; history: LicenseCapacityDto[] }
export interface LicenseCapacityCreateRequest { classCode: string; maxPassengers: number | null }
export interface TripReasonDto {
  code: string;
  group: NhomLyDo;
  groupLabel: string;
  label: string;
  active: boolean;
  sortOrder: number;
  updatedAt: string;
  /** R-P22: mã lý do HỆ THỐNG (máy tự dùng) — không ngưng được; màn ẩn nút "Ngưng". */
  heThong: boolean;
}
/** GET/POST /api/van-chuyen/ly-do, PUT …/ly-do/:code (Quản trị) — danh mục lý do theo nhóm. */
export interface TripReasonListResponse { reasons: TripReasonDto[] }
export interface TripReasonCreateRequest { code: string; group: NhomLyDo; label: string; sortOrder?: number }
export interface TripReasonUpdateRequest { label: string; sortOrder: number; active: boolean; expectedUpdatedAt: string }

// ---- Chuyến xe, lịch chung (ADR-0049 D1–D3 lát 1.5 / 1.6; ADR-0050; kế hoạch mục 1.7, 1.8; module van-chuyen) ------------------------------------------------
// Tên khoá tiếng Việt (mục 1.8). KHÔNG BAO GIỜ có: tiền, ghi chú đơn, người lập, người phụ trách, số giấy tờ, nơi cấp, khoá so sánh nơi (`L:…` / `T:…` —
// ADR-0050 VK1-B), SĐT (trừ `lienHe` của DTO tài xế trong ngày chạy — A15). Giờ hiển thị luôn là giờ VN.
/** Ngày + giờ VN ("YYYY-MM-DD", "HH:MM"). */
export interface GioVnDto { ngay: string; gio: string }
/** Một lý do giữ / chặn (src/shared/ly-do-giu.ts — chỗ sống duy nhất); `aiXuLyNhan` = nhãn "Văn phòng" / "Quản trị" / "Toàn quyền" / "Quản trị, Toàn quyền" (`nhanAiXuLy`). */
export interface LyDoGiuDto { ma: string; loiNhan: string; aiXuLy: "VAN_PHONG" | "QUAN_TRI" | "QUAN_TRI_TOAN_QUYEN" | "TOAN_QUYEN"; aiXuLyNhan: string }
/**
 * Một mốc tiến độ (ADR-0050 VK1-A — bảng "Nơi dùng giờ nào"): giờ XẢY RA + giờ GHI NHẬN; `vanPhongKhai` = văn phòng bấm thay khai giờ; `nguoiBam` = TÊN
 * HIỂN THỊ người bấm, CHỈ có khi `vanPhongKhai` (R-P11: chuỗi tên, không SĐT, không id).
 */
export interface MocTienDoDto { gioXayRa: GioVnDto; gioGhiNhan: GioVnDto; vanPhongKhai: boolean; nguoiBam?: string }
/** Khoá theo mốc tối thiểu lúc xếp (R-P13 — khoá dính R-P6/R-P7): `dangKhoa` tính bằng hàm thuần ở máy chủ; `tuLuc` = lúc bắt đầu khoá (giờ VN). */
export interface KhoaMocDto { dangKhoa: boolean; tuLuc: GioVnDto; tuLucMs: number }
export interface LyDoDangDungDto { code: string; nhom: NhomLyDo; nhan: string }
/** Xe để chọn (văn phòng không có ô vehicle.manage nên không gọi /xe — mục 1.8). */
export interface XeChonDto { id: string; bienSo: string; soCho: number; trangThai: "active" | "maintenance"; chuXe: string; chuLaCongTy: boolean }
// ---- Khung bận của xe (ADR-0055 VK2-A; migration 0071; kế hoạch Đợt 3 Task 6) ----------------------------------------------------------------------------
/** Một khung bận của xe. `batDau`/`ketThuc` = ISO UTC (màn đổi giờ VN bằng hàm có sẵn); `lyDoMa` chỉ để chọn — màn hiện `lyDo` (nhãn). */
export interface KhungBanXeDto {
  id: string; xeId: string; batDau: string; ketThuc: string; batDauMs: number; ketThucMs: number; lyDoMa: string; lyDo: string; daRut: boolean; daQua: boolean; version: number;
}
/** `GET|POST /api/van-chuyen/xe/:id/ban`: `dangCo` = chưa rút và chưa qua (giờ bắt đầu tăng); `lichSu` = phần còn lại (mới trước); `lyDo` = danh mục `BAN_XE` đang dùng. */
export interface KhungBanXeListResponse { dangCo: KhungBanXeDto[]; lichSu: KhungBanXeDto[]; lyDo: { code: string; label: string }[] }
/** 409 lớp route khi ghi khung chồng chuyến chưa huỷ, chưa kết thúc (Q-L2-1 = a) — chỉ mã chuyến + giờ, không tên khách. */
export interface KhungBanChongChuyenLoi { error: { code: "khung_ban_chong_chuyen"; message: string; chuyen: { ma: string; gio: string }[] } }
// ---- Báo bận của tài xế (ADR-0053 D9; kế hoạch A4 T8; G-A4-19, G-A4-28) -------------------------------------------------------------------------------
/** Một khung bận của CHÍNH tài xế (`GET|POST /api/van-chuyen/ban*`). `lyDo` = nhãn lý do (người xem là chủ khung). */
export interface KhungBanCuaToiDto { id: string; batDau: string; ketThuc: string; batDauMs: number; ketThucMs: number; lyDoMa: string; lyDo: string; version: number }
/** `khung` = khung chưa rút, chưa qua của chính mình (giờ bắt đầu tăng); `lyDo` = danh mục BAN_TAI_XE đang dùng. Thân ghi / rút KHÔNG có `requestId` (G-A4-28). */
export interface KhungBanCuaToiResponse { khung: KhungBanCuaToiDto[]; lyDo: { code: string; label: string }[] }
/** 409 lớp route khi khung chồng chuyến người gọi đang được xếp — CHỈ chuyến của chính người gọi: id, mã chuyến, giờ (không tên khách, không mã đơn). */
export interface KhungBanChongChuyenTaiXeLoi { error: { code: "khung_ban_chong_chuyen_tai_xe"; message: string; chuyen: { id: string; ma: string; gio: string }[] } }
/** Dải "Tài xế bận" của văn phòng (`GET /api/van-chuyen/ban-tai-xe` — trip.dispatch): KHÔNG lý do (lời chủ 6.2). `taiXeId` = hồ sơ tài xế. */
export interface KhungBanTaiXeDto { id: string; taiXeId: string; tenTaiXe: string; nhaXe: string[]; batDauMs: number; ketThucMs: number; nhan: string }
/** `tu`..`den` (hai đầu bao gồm, ngày VN): mặc định hôm nay → +6 ngày. */
export interface BanTaiXeResponse { tu: string; den: string; khung: KhungBanTaiXeDto[] }
/** Chuyến đã xếp trên lưới tuần Lịch xe bận — DANH SÁCH TRẮNG: không mã đơn, không tên khách, không tài xế (câu 3.1, chủ 2/10). Trạng thái thô chỉ để màn chọn nhãn. */
export interface ChuyenXeBanDto { id: string; ma: string; xeId: string; batDauMs: number; ketThucMs: number; trangThai: "PLANNED" | "RUNNING" | "ENDED" | "ENDED_INTERRUPTED" }
/** Dải bận trên lịch chung ngày D (`LichChungResponse.khungBanXe`; trip.view — ADR-0055 A4): DANH SÁCH TRẮNG — không người ghi, không tài xế. Giờ ISO UTC. */
export interface KhungBanLichDto { id: string; xeId: string; bienSo: string; batDau: string; ketThuc: string; lyDo: string }
/** `GET /api/van-chuyen/ban-xe?tu=` — trang tuần "Lịch xe bận" (ô vehicle.manage — câu 3.4). `tu` = thứ Hai, `den` = Chủ nhật (hai đầu bao gồm, như vnWeekRange). */
export interface LichXeBanResponse { tu: string; den: string; xe: XeChonDto[]; khung: KhungBanXeDto[]; chuyen: ChuyenXeBanDto[]; lyDo: { code: string; label: string }[] }
/** Tài xế để chọn (hàm công bố `taiXeChoDieuPhoi` của parties — không số, không nơi cấp). */
export interface TaiXeChonDto { partyId: string; ten: string; loai: "CONG_TY" | "NHA_XE"; nhaXe: string[] }
export interface CanhBaoLichDto { loai: string; nhan: string; legId: string | null; tripId: string | null; maDon: string | null }
export interface ChuyenTomTatDto {
  id: string;
  ma: string;
  /** ADR-0253 Đ2.4: mã điểm đến của chuyến (đặt lúc tạo, không sửa). Màn tra tên qua `GET /api/diem-den`; chỉ hiện khi có từ hai điểm đến. */
  diemDen: string;
  trangThai: "PLANNED" | "RUNNING" | "ENDED" | "ENDED_INTERRUPTED" | "CANCELLED";
  trangThaiNhan: string;
  version: number;
  ngayChay: string;
  batDau: GioVnDto;
  ketThuc: GioVnDto;
  batDauMs: number;
  ketThucMs: number;
  xe: { id: string; bienSo: string; soCho: number; chuXe: string; chuLaCongTy: boolean };
  taiXe: { partyId: string; ten: string; loai: "CONG_TY" | "NHA_XE" } | null;
  /** Suất đang chiếm chỗ (chờ đón + đã lên), kể cả người đi kèm. */
  tai: number;
  /** Lý do GIỮ (chuyến chưa chạy, dự phóng "xuất bến đúng giờ"); rỗng = đủ điều kiện. */
  lyDoGiu: LyDoGiuDto[];
  khoaMoc: KhoaMocDto;
  xuatBen: MocTienDoDto | null;
  ketThucThat: MocTienDoDto | null;
  diem: { id: string; thuTu: number; loai: "PICKUP" | "DROPOFF"; tenNoi: string; trangThai: string; daToi: MocTienDoDto | null }[];
  /**
   * ADR-0104 Đ1 mục 5: nhãn "Điều chỉnh khẩn cấp" — chuyến có sự kiện (mọi loại, kể cả dời khách vào / ra — GA-35) mang luật vượt `MOC_TOI_THIEU`; tính lúc
   * đọc. Vượt khoảng nghỉ / cam kết mà không vượt mốc → false (nhãn "Phá lệ" ở nhật ký) — kể cả bốn ca Bán hàng làm dưới mốc (lệch đã biết Đ1.5). CHỈ DTO
   * văn phòng (lịch chung, chi tiết chuyến); không vào DTO tài xế.
   */
  khanCap: boolean;
  /**
   * ADR-0104 Đ2.7 (kế hoạch T2.16): chuyến ĐANG CHẠY còn suất khách CHỜ ĐÓN (mở, chưa "văn phòng báo huỷ") thuộc đơn ĐÃ HUỶ — máy đồng bộ không ghi lên xe
   * đang chạy nên màn "Xe đang chạy" nhắc văn phòng bấm Báo huỷ. Tính lúc đọc, cùng nguồn trạng thái đơn với lý do giữ DON_DA_HUY (`v_ord_order_flag` qua
   * `legFlags`). Chuyến không chạy → false. Chỉ cờ — không mã đơn, không tên.
   */
  coKhachDonHuy: boolean;
  /**
   * ADR-0184: nhãn vàng «Xe thiếu <loại> — đã cho chạy» — chuyến CHƯA chạy: các loại xe hiện tại còn thiếu thật VÀ đang có dòng cho phép áp; chuyến đã chạy /
   * kết thúc: các loại có dòng con `waiver_id` trong bản chụp ĐẠT mới nhất. Chỉ tên loại giấy — không số giấy, không ghi chú, không lý do. Chỉ DTO văn phòng.
   */
  choChayThieu: { ten: string }[];
}
export interface ChangLichDto {
  legId: string;
  orderId: string;
  maDon: string;
  /** ADR-0253 Đ2.5: mã điểm đến chụp trên đơn của chặng — bộ lọc điều phối (`BoLoc.diemDen`), chọn chặng cùng điểm đến với chuyến. */
  diemDen: string;
  tenDichVu: string;
  chieu: "OUT" | "RETURN";
  ngayDon: string;
  gioDon: string | null;
  noiDon: string;
  noiTra: string | null;
  soNguoi: number;
  /** Số người đã có tên = min(số người, số hành khách hiện hành của đơn) — I12. */
  soNguoiCoTen: number;
  /** Số hiệu chuyến bay của chặng (ADR-0055 C3 — không chỉ ra người); null = chưa có. Bảng điều phối hiện "✈︎ VN1553". */
  soHieuChuyenBay: string | null;
  /** Cam kết xe riêng của chặng (ADR-0056 VK3-A) — chỉ cờ, không bao giờ kèm khoá phá lệ. */
  xeRieng: boolean;
  /** Cam kết xe tối thiểu N chỗ (không kể tài xế); null = không cam kết. */
  choToiThieu: number | null;
  datGap: boolean;
  trangThai: string;
  trangThaiNhan: string;
  nhan: string[];
  soDaXep: number;
  soDaDon: number;
  soDaTra: number;
  soVang: number;
  soKhachHuy: number;
  chuyen: { id: string; ma: string }[];
}
/** GET /api/van-chuyen/lich?ngay= — lịch chung ngày D (hình chiếu lúc đọc). `mocToiThieuPhut` / `canhBaoPhut`: R-P12 (null = chưa có chính sách). */
export interface LichChungResponse {
  ngay: string;
  mocToiThieuPhut: number | null;
  canhBaoPhut: number | null;
  chang: ChangLichDto[];
  chuyen: ChuyenTomTatDto[];
  /** Số chặng của đơn NHÁP (chỉ đếm — I11). */
  soNhap: number;
  /** Chặng nháp dưới mốc chờ duyệt đặt gấp — CHỈ người có ô `order.leg.short_notice` (khác: mảng rỗng). */
  nhapChoDatGap: { legId: string; orderId: string; maDon: string; ngayDon: string; gioDon: string | null }[];
  canhBao: CanhBaoLichDto[];
  lyDo: LyDoDangDungDto[];
  xe: XeChonDto[];
  taiXe: TaiXeChonDto[];
  /** ADR-0055 VK2-A A4: khung bận CÒN HIỆU LỰC của xe giao ngày D theo giờ VN [00:00 D, 00:00 D+1) — chỉ subject VEHICLE. */
  khungBanXe: KhungBanLichDto[];
}
export interface DiemChuyenDto {
  id: string;
  thuTu: number;
  loai: "PICKUP" | "DROPOFF";
  /** Tên điểm danh mục hoặc chữ tự do ĐÃ CHE dãy số. */
  tenNoi: string;
  diemDanhMucId: string | null;
  /** Giờ hẹn sớm nhất của các chặng đón tại điểm (điểm trả: null). */
  gioHen: GioVnDto | null;
  /** Giờ xe tới GHI ĐÈ (null = theo giờ hẹn). */
  gioXeToi: GioVnDto | null;
  trangThai: "PENDING" | "ARRIVED" | "DONE" | "SKIPPED" | "MOVED";
  soNguoi: number;
  /** R-P16: nơi hiện hành của chặng khác điểm này (khoá so sánh nơi lệch — KHÔNG trả khoá, chỉ cờ). */
  lechDon: boolean;
  daToi: MocTienDoDto | null;
  /** ADR-0052 D5.1 (Đợt 5): điểm văn phòng thêm khi xe đang chạy (`added_while_running`). */
  themKhiChay: boolean;
}
export interface SuatChuyenDto {
  id: string;
  loai: "PASSENGER" | "CREW";
  maDon: string | null;
  legId: string | null;
  chieu: "OUT" | "RETURN" | null;
  diemLen: string | null;
  diemXuong: string | null;
  trangThai: "WAITING" | "BOARDED" | "NO_SHOW" | "CANCELLED_AT_STOP" | "DROPPED";
  /** Số hiệu chuyến bay của CHẶNG của suất (ADR-0055 VK2-C C3; gắn vào suất, không vào điểm dừng — ruling T1); null = chưa có / suất người đi kèm. */
  soHieuChuyenBay: string | null;
  /**
   * C33 (đánh giá ERP 7/10): giờ hẹn ĐÓN hiện hành của CHẶNG của suất (ngày + giờ VN; null = chặng chưa chốt giờ / suất người đi kèm). Nhiều đoàn cùng nơi khác giờ
   * gộp thành MỘT điểm (ADR-0049 dòng 76) — `DiemChuyenDto.gioHen` chỉ giữ giờ sớm nhất, màn hiện giờ từng đoàn dưới điểm bằng khoá này. Chỉ DTO văn phòng
   * (chi tiết chuyến); DTO tài xế là danh sách trắng riêng, chưa mang khoá này.
   */
  gioHen: GioVnDto | null;
  /** Có tên khách chưa (khoá người đã gắn). */
  coTen: boolean;
  /** Họ tên + năm sinh — CHỈ ở chi tiết chuyến của văn phòng (R-P1; `trip.view = any` ⇒ `contact.view = any`) và DTO tài xế trong ngày chạy (A15). */
  hoTen?: string;
  namSinh?: number;
  /** Suất người đi kèm (`CREW`): tên hướng dẫn viên (lời chủ 2026-10-01) — chỉ tên, mọi lúc; suất khách không có khoá này. */
  tenNguoiDiKem?: string;
  daDon: MocTienDoDto | null;
  daTra: MocTienDoDto | null;
  /** ADR-0052 D5.2 (Đợt 5): văn phòng đã báo khách huỷ (suất VẪN chiếm chỗ tới khi tài xế bấm "Khách đã huỷ"). KHÔNG người bấm. null = chưa báo. */
  vanPhongBaoHuy: VanPhongBaoHuyDto | null;
  /**
   * «Đơn đã xoá» (ADR-0238 Đ1, ADR-0164 Đ3): suất khách của đơn đang ở Thùng rác trên chuyến đã kết thúc — giữ số khách, chữ này thay họ tên và mã đơn (không `hoTen`,
   * `namSinh`; `maDon` null) với mọi người xem.
   */
  nhanDon?: string;
}
/** Báo huỷ của văn phòng trên một suất (Đợt 5 D5.2): giờ báo + nhãn lý do (nhóm BAO_HUY_DIEM) — không người bấm. */
export interface VanPhongBaoHuyDto { luc: GioVnDto; lyDoNhan: string }
export interface NhatKyChuyenDto {
  id: string;
  loai: string;
  nhan: string;
  gioXayRa: GioVnDto;
  gioGhiNhan: GioVnDto;
  vanPhongKhai: boolean;
  /** Tên hiển thị người bấm (hàm tiêm `nhanNhanVien` — R-P20; không SĐT, không id); null = máy / không rõ. */
  nguoiBam: string | null;
  may: boolean;
  soNguoi: number | null;
  phaLe: { luat: string; lyDoNhan: string } | null;
  /** Sự kiện ghi ở CHUYẾN KHÁC mà chuyến này là chuyến liên quan (dời / chuyển khách đi — ADR-0111 Đ5; luật "đã có tiến độ sau xuất bến"). */
  chuyenKhac: boolean;
  /** ADR-0184: với sự kiện `DOCS_WAIVED` — tên các loại giấy tờ xe đã cho chạy thiếu (chỉ tên loại); các sự kiện khác vắng. */
  loaiGiayTo?: string[];
}
export interface BanChupDto {
  ketQua: "DAT" | "KHONG_DAT";
  luc: GioVnDto;
  bienSo: string;
  soCho: number;
  nghiDaDung: number;
  /** Dòng con: loại, mã loại giấy tờ, hạng, hạn — KHÔNG số giấy tờ. */
  muc: { loai: string; loaiGiayTo: string | null; hang: string | null; hetHan: string | null }[];
  soNguoiChot: number;
}
/** ADR-0184 (P12): một lô cho phép chạy thiếu giấy tờ ở chi tiết chuyến của văn phòng. Ghi chú hiện qua `maskLongDigits` (dãy từ 8 chữ số bị che lúc hiện; dữ liệu đã ghi không đổi). */
export interface ChoChayThieuLoDto { ten: string[]; lyDo: string | null; ghiChu: string | null }
/** GET /api/van-chuyen/chuyen/:id (và phản hồi mọi lệnh ghi của văn phòng). */
export interface ChuyenChiTietResponse {
  /** ADR-0267 bản một: chỉ có (true) khi người giữ ô `data.restore` mở thẳng một chuyến đang ở dữ liệu đã xoá (người khác nhận 410) — màn hiện dải «đã bị xoá», không nút ghi. */
  daXoa?: true;
  /** `tuyen` (Đợt 4 G3 — trường đọc thêm cho form sửa chuyến): mã + TÊN tuyến đang gắn (kể cả tuyến đã ngưng dùng), null = chưa chọn. Không có tiền. */
  chuyen: ChuyenTomTatDto & { nghiPhaLe: boolean; lyDoHuy: string | null; lyDoKetThuc: string | null; tuyen: { ma: string; ten: string } | null };
  diem: DiemChuyenDto[];
  suat: SuatChuyenDto[];
  canhBao: CanhBaoLichDto[];
  nhatKy: NhatKyChuyenDto[];
  banChup: BanChupDto | null;
  lyDo: LyDoDangDungDto[];
  xe: XeChonDto[];
  taiXe: TaiXeChonDto[];
  mocToiThieuPhut: number | null;
  canhBaoPhut: number | null;
  /** R-P14 (A15): giờ sớm nhất văn phòng khai được cho từng lệnh bấm thay. */
  gioSomNhatKhai: GioSomNhatKhaiDto;
  /**
   * ADR-0154 Đ3: lời nhắc KHÔNG chặn của cổng xuất bến — mỗi MÃ ĐƠN một dòng (gộp các chặng của cùng đơn, xếp theo mã): đơn mang dấu miễn danh sách khách đang thiếu tên nên
   * không bị giữ vì «Đủ tên khách». Chỉ ở chi tiết chuyến của văn phòng (KHÔNG có ở DTO tài xế); chỉ mã đơn, không tên khách. Rỗng khi không có đơn như vậy hoặc chuyến không còn «lên kế hoạch».
   */
  nhacDieuKien: { ma: "KHONG_CAN_DANH_SACH"; maDon: string }[];
  /** ADR-0051 (A-GB): mỗi chặng có suất trên chuyến mà còn mục "Giờ hẹn đổi — gọi báo khách" hoặc đang mang dấu "đã gọi báo". */
  goiBao: GoiBaoChangDto[];
  /**
   * ADR-0053 D8 (kế hoạch A4 T7, G-A4-14): các lần tài xế Từ chối chuyến này (mới trước). `lyDo` CHỈ khi người gọi có `trip.dispatch` (Kế toán thấy tên + giờ,
   * không lý do). Không SĐT, không id hồ sơ.
   */
  tuChoi: TuChoiChuyenDto[];
  /**
   * ADR-0184: loại giấy tờ XE đang thiếu của chuyến CHƯA chạy (cùng định nghĩa `giayToXeConThieu` với cổng xuất bến); chuyến khác trạng thái: rỗng. Cho hộp «Cho chạy
   * dù thiếu giấy tờ». `chiToanQuyen` = Kiểm định / Bảo hiểm (chỉ Toàn quyền cho chạy được). `expiryDate` null = xe chưa có giấy. KHÔNG số giấy tờ.
   */
  giayToThieu: { documentTypeCode: string; ten: string; expiryDate: string | null; chiToanQuyen: boolean }[];
  /**
   * ADR-0184 (P12, chủ 2026-11-08 «Có, làm luôn lần này»): LÝ DO + GHI CHÚ của các lô cho phép đang tạo nhãn vàng — mỗi lô (một lần bấm «Cho chạy dù thiếu giấy tờ») một mục:
   * tên các loại giấy, nhãn lý do (null = Toàn quyền bỏ trống), ghi chú (null = không ghi). Chuyến chưa chạy: dòng đang áp; đã chạy / kết thúc: dòng đã dùng. Tách khỏi
   * `chuyen.choChayThieu` vì chỗ đó dùng chung với DTO tài xế và lịch chung — những nơi đó KHÔNG có trường này (lý do, ghi chú chỉ ở chi tiết chuyến của văn phòng; không vào tin, nhật ký, Bảng tin).
   */
  choChayThieuChiTiet: ChoChayThieuLoDto[];
  /**
   * CHỈ ở phản hồi lệnh xếp (`POST …/chuyen/:id/phan-bo`) khi có: cảnh báo sớm CHUA_CO_NOI_TRA / THIEU_TEN của chặng vừa xếp (cùng luật cổng xuất bến —
   * `lyDoNoiTra` / `lyDoThieuTen` ở src/shared/dieu-phoi-kiem.ts). Chỉ nhắc — lệnh đã chạy. Mã đơn + số tên thiếu, không tên khách.
   */
  canhBaoXep?: LyDoGiuDto[];
  /**
   * ADR-0055 VK2-B B3: nhắc giờ lái của CHÍNH chuyến vừa tạo / sửa (chỉ nhắc — lệnh đã chạy). Chỉ có ở phản hồi lệnh lần đầu; gửi lại cùng `requestId` thì không.
   * Khuôn `canhBaoXep`; dạng `CanhBaoLichDto` (`loai` GIO_LAI_VUOT / CHUYEN_DAI_CAN_NGHI, `nhan` tiếng Việt).
   */
  canhBaoLenh?: CanhBaoLichDto[];
}

// ---- Nhắc "gọi báo khách" khi giờ hẹn đổi (ADR-0051 GB1, GB2 — Task A-GB) --------------------------------------------------------------------------------
// KHÔNG BAO GIỜ: tên khách, năm sinh, SĐT, người lập, người phụ trách, khoá so sánh nơi. Giờ = giờ VN; `gio` null = "chưa chốt giờ".
export interface GioHenDto { ngay: string; gio: string | null }
/** Mục "Giờ hẹn đổi — gọi báo khách": cũ (mốc "đã biết") → mới (giờ hiện hành trên đơn); `phienBan` gửi lại khi bấm; `baoDuoc` = máy chủ tính bằng can(trip.call_ack…). */
export interface GioHenDoiDto { cu: GioHenDto; moi: GioHenDto; phienBan: number; maChuyen: string[]; baoDuoc: boolean }
/** Dấu "đã gọi báo khách (tên, HH:MM)": `nguoiBam` = nhãn tên (không SĐT, không id); `boDuoc` = được bấm "Bỏ đánh dấu". */
export interface DaGoiBaoDto { cu: GioHenDto; moi: GioHenDto; luc: string; nguoiBam: string | null; phienBan: number; boDuoc: boolean }
export interface GoiBaoChangDto { legId: string; maDon: string | null; gioHenDoi: GioHenDoiDto | null; daGoiBao: DaGoiBaoDto | null }
/** Một mục của danh sách nhắc (`GET /api/van-chuyen/nhac-goi-khach`). */
export interface MucNhacGoiDto { legId: string; orderCode: string; chieu: "OUT" | "RETURN"; noiDon: string; ngayChuyen: string; gioHenDoi: GioHenDoiDto }
export interface NhacGoiKhachResponse { tu: string; den: string; muc: MucNhacGoiDto[] }
/** `POST /api/van-chuyen/chang/:legId/da-goi-bao` — `gioMoi` = giờ "mới" màn đã hiện (`gio` null = chưa chốt giờ). Không nhận chữ nào khác. */
export interface DaGoiBaoRequest { requestId: string; phienBan: number; gioMoi: GioHenDto }
/** `POST /api/van-chuyen/chang/:legId/bo-danh-dau-goi-bao`. */
export interface BoDanhDauGoiBaoRequest { requestId: string; phienBan: number }
/**
 * Cờ vượt luật đi kèm lệnh (I2): `phaLe` (mốc), `nghiPhaLe` (khoảng nghỉ), `camKetPhaLe` (cam kết). ADR-0104 Đ1: mốc → ô `trip.urgent_adjust` (Điều chỉnh khẩn
 * cấp); khoảng nghỉ, cam kết → `trip.urgent_adjust` khi chuyến dưới mốc, `trip.override` (Phá lệ) khi ngoài mốc. `lyDo` = mã lý do nhóm PHA_LE đang dùng.
 */
export interface PhaLeRequest { lyDo: string }
/** POST /api/van-chuyen/chuyen — tạo chuyến. */
export interface TaoChuyenRequest {
  requestId: string;
  xeId: string;
  taiXePartyId: string;
  batDau: GioVnDto;
  ketThuc: GioVnDto;
  /** Phá lệ khoảng nghỉ (luật KHOANG_NGHI). */
  nghiPhaLe?: PhaLeRequest;
  /** ADR-0057 C2: mã tuyến (null / vắng = chưa chọn). Đợt 4 G3 — khai kiểu cho giao diện; máy chủ đã nhận từ Task 9. */
  tuyen?: string | null;
}
/** PUT /api/van-chuyen/chuyen/:id — sửa kế hoạch (khoá `version`). Vắng = giữ. */
export interface SuaChuyenRequest {
  version: number;
  requestId: string;
  xeId?: string;
  taiXePartyId?: string;
  batDau?: GioVnDto;
  ketThuc?: GioVnDto;
  /** Thứ tự + giờ xe tới của điểm (chưa tới); `gioXeToi` null = theo giờ hẹn. */
  diem?: { id: string; thuTu: number; gioXeToi: GioVnDto | null }[];
  phaLe?: PhaLeRequest;
  nghiPhaLe?: PhaLeRequest;
  /** ADR-0057 C2: vắng = giữ tuyến; null = bỏ tuyến; mã = đổi tuyến (đổi tuyến trên chuyến xe thuê làm máy chủ đảo + chụp lại giá). Đợt 4 G3 — khai kiểu. */
  tuyen?: string | null;
  /** ADR-0056 VK3-A: phá lệ cam kết xe riêng / số chỗ (Quản trị / Toàn quyền; luật CAM_KET). Gửi khi không vi phạm → bỏ qua. */
  camKetPhaLe?: PhaLeRequest;
}
/** GET /api/van-chuyen/huong-dan-vien — người gắn được làm "người đi kèm" (lời chủ 2026-10-01: chỉ tài khoản Hướng dẫn viên đang hoạt động). Hồ sơ + tên, KHÔNG SĐT. */
export interface HuongDanVienListResponse { nguoi: { partyId: string; ten: string }[] }

/** POST /api/van-chuyen/chuyen/:id/phan-bo — xếp khách theo chặng (tách đoàn: `soSuat` < số người) và / hoặc người đi kèm. */
export interface XepRequest {
  version: number;
  requestId: string;
  chang?: { legId: string; soSuat: number; personKeys?: string[] }[];
  nguoiDiKem?: string[];
  phaLe?: PhaLeRequest;
  /** ADR-0056 VK3-A: phá lệ cam kết xe riêng / số chỗ (cũng dùng cho thêm điểm khi xe đang chạy). */
  camKetPhaLe?: PhaLeRequest;
}
/**
 * ADR-0184: «Cho chạy dù thiếu giấy tờ» — `loaiGiayTo` = mã loại giấy xe đang thiếu (mỗi loại một dòng cho phép); `lyDo` = mã nhóm CHO_CHAY_THIEU_GIAY (Quản trị bắt
 * buộc, Toàn quyền được null); `ghiChu` = chữ tự do ≤ 200 ký tự (chỉ ở dòng cho phép, KHÔNG vào nhật ký; chọn «Khác» thì ≥ 10 ký tự). Phản hồi: `ChuyenChiTietResponse`.
 * Lỗi: 403 chỉ Toàn quyền (Kiểm định / Bảo hiểm); 400 thiếu / sai lý do, ghi chú; 409 chuyến không còn chưa chạy, xe không còn thiếu loại đó, đã cho chạy.
 */
export interface ChoChayThieuGiayRequest { version: number; requestId: string; loaiGiayTo: string[]; lyDo: string | null; ghiChu: string | null }
export interface RutRequest { version: number; requestId: string; suatIds: string[]; phaLe?: PhaLeRequest }
export interface DoiRequest { version: number; requestId: string; denChuyenId: string; denVersion: number; suatIds: string[]; phaLe?: PhaLeRequest; camKetPhaLe?: PhaLeRequest }
export interface HuyChuyenRequest { version: number; requestId: string; lyDo: string; phaLe?: PhaLeRequest }
export interface CapNhatDiemRequest { version: number; requestId: string }
/** Phản hồi "cập nhật điểm theo đơn" (I42): số suất đã đổi điểm (0 = không suất nào lệch — không ghi gì). */
/** `boQua` (Đợt 5 D5.3a — chỉ khi xe đang chạy): số suất lệch nơi KHÔNG đổi được vì khách đã lên xe / có kết quả hoặc điểm đón đã tới. */
export interface CapNhatDiemResponse extends ChuyenChiTietResponse { daCapNhat: number; boQua?: number }
/**
 * GET /api/van-chuyen/chuyen/:id/cuu-ho — cứu hộ đơn giản (ADR-0052 D5c; Đợt 5 Task 15), chỉ chuyến ENDED_INTERRUPTED. KHÔNG tên khách, SĐT, mã đơn.
 * `changChoXep`: chặng có suất đóng `TRIP_INTERRUPTED` trên chuyến hỏng mà còn người chưa xếp; `xeNhan`: chuyến cùng ngày PLANNED / RUNNING, tài xế công ty
 * (lời chủ 5.2b) — `version` để màn gửi lệnh xếp / thêm điểm có sẵn.
 */
export interface CuuHoResponse {
  chuyenHong: { id: string; ma: string; ngay: string; soKhachCanChuyen: number };
  changChoXep: { legId: string; soNguoi: number; noiDon: string; gioHen: string | null; datGap: boolean }[];
  xeNhan: { tripId: string; maChuyen: string; trangThai: "PLANNED" | "RUNNING"; tenTaiXe: string; choTrong: number; diemSapToi: string | null; version: number }[];
}
/**
 * Xe nhận được đề nghị chuyển khách (ADR-0052 D4; ADR-0111 Đ4; kế hoạch A5 NT-A5-2) — `GET /api/van-chuyen/cuoc-cua-toi/:id/xe-nhan?phamVi=STOP|ONBOARD`
 * (tài xế đang lái chuyến nguồn). Đúng năm khoá: không khách, không biển số, không SĐT, không mã đơn. Chuyến cùng ngày chạy, có tài xế mở khác người gửi;
 * `STOP`: PLANNED / RUNNING; `ONBOARD` (cứu hộ): chỉ RUNNING (Đ4). Trước khi A4 gộp: chỉ tài xế công ty (G-A5-20).
 */
export interface XeNhanDto { tripId: string; maChuyen: string; tenTaiXe: string; choTrong: number; diemSapToi: string | null }
export interface XeNhanResponse { phamVi: "STOP" | "ONBOARD"; xe: XeNhanDto[] }
/**
 * Đề nghị chuyển khách (ADR-0111; LC-18 — không tên, năm sinh, SĐT khách; chữ nơi gặp đã che CHỈ ở DTO này, không vào nhật ký / tin; khoá nơi không bao giờ).
 * `trangThai` tính LÚC ĐỌC (MQ-08 — `HET_GIO` = còn Chờ trong CSDL nhưng đã quá hạn; lần bấm tiếp theo mới ghi Hết hạn). `kiem` = dòng kiểm của lần bấm gần
 * nhất (chỉ DTO văn phòng); `hop` = hộp duyệt khi Leo thang (`CHI_BAC` khi có điều kiện lõi không đạt ở BẤT KỲ lần kiểm nào).
 */
export interface DeNghiDto {
  id: string;
  tuChuyenId: string;
  tuMaChuyen: string;
  denChuyenId: string;
  denMaChuyen: string;
  phamVi: "STOP" | "ONBOARD";
  soKhach: number;
  /** STOP: điểm đón của xe nhờ (id + tên nơi); ONBOARD: null. */
  diemId: string | null;
  tenDiem: string | null;
  /** ONBOARD: nơi gặp (tên địa điểm danh mục hoặc chữ đã che); STOP: null. */
  noiGap: string | null;
  trangThai: "PENDING" | "WITHDRAWN" | "DECLINED" | "EXPIRED" | "VOID" | "CONFIRMED" | "ESCALATED" | "REJECTED" | "HET_GIO";
  nhanTrangThai: string;
  guiLuc: string;
  hanLuc: string;
  quyetLuc: string | null;
  /** Nhãn lý do Không nhận / Bác / Duyệt (danh mục); null = không có. */
  lyDo: string | null;
  kiem?: { ma: string; nhan: string; tang: "LOI" | "CAU_HINH"; ketQua: "DAT" | "KHONG_DAT" | "CANH_BAO"; giaTri: number | null; gioiHan: number | null }[];
  hop?: "CHI_BAC" | "DUYET_HOAC_BAC";
}
/** Kết quả một lệnh đề nghị (HTTP 200): đã gửi / đã rút / không nhận / đã chuyển / leo thang / hết hạn (nhận hoặc không nhận muộn) / đã bác. */
export type KetQuaDeNghi = "DA_GUI" | "DA_RUT" | "KHONG_NHAN" | "DA_CHUYEN" | "LEO_THANG" | "HET_HAN" | "DA_BAC";
export interface DeNghiLenhResponse { ketQua: KetQuaDeNghi; deNghi: DeNghiDto }
/** `GET /api/van-chuyen/de-nghi-cua-toi`: đề nghị của chuyến tài xế đang lái (hôm nay / đang chạy) — gửi đi (xe nhờ) và gửi tới (xe nhận). */
export interface DeNghiCuaToiResponse {
  guiDi: DeNghiDto[];
  guiToi: DeNghiDto[];
  /** Lý do Không nhận đang dùng (nhóm TU_CHOI_NHAN) — màn tài xế chọn từ đây (gói A5 T13). */
  lyDo: LyDoDangDungDto[];
}
/** `GET /api/van-chuyen/de-nghi?ngay=` (văn phòng, trip.view): đề nghị của các chuyến chạy ngày `ngay` — kèm dòng kiểm lần bấm gần nhất + hộp duyệt (Leo thang). */
export interface DeNghiNgayResponse {
  ngay: string;
  deNghi: DeNghiDto[];
  /** Lý do đang dùng cho hộp Duyệt (nhóm PHA_LE) và Bác (nhóm TU_CHOI_NHAN) — gói A5 T14 (route danh mục lý do chỉ cho Quản trị). */
  lyDo: LyDoDangDungDto[];
}
/** Thân Không nhận / Duyệt / Bác: mã lệnh + MÃ lý do (Không nhận, Bác: nhóm TU_CHOI_NHAN; Duyệt: nhóm PHA_LE). Nhận: chỉ mã lệnh. */
export interface LyDoDeNghiRequest { requestId: string; lyDo: string }
/** `POST …/cuoc-cua-toi/:id/de-nghi`, `POST …/chuyen/:id/cuu-ho` (văn phòng gửi thay — chỉ ONBOARD). */
export interface GuiDeNghiRequest {
  requestId: string;
  denChuyenId: string;
  phamVi: "STOP" | "ONBOARD";
  diemId?: string;
  noiGap?: { diaDiemId?: string | null; chu?: string | null };
}
/**
 * `POST /api/van-chuyen/chuyen/:id/cap-nhat-khach` (R-P29, chủ lần 16 — khuôn route 40; ADR-0104 Đ2.11): thân như `CapNhatDiemRequest`. `daCapNhat` = số suất
 * khách ĐÃ ĐÓNG theo đơn (khách đổi: PASSENGER_CHANGED rồi mở lại tới số người của chặng; đơn huỷ / chặng bỏ / đơn không xác nhận / thừa suất chưa tên:
 * REMOVED) — bằng cột `count` của sự kiện (lệnh lặp đọc lại số này). 0 = không có gì cần đổi (không ghi). Phản hồi KHÔNG tên (GA-55).
 */
export interface CapNhatKhachResponse extends ChuyenChiTietResponse { daCapNhat: number }
/**
 * 409 của lệnh chuyến: `lyDo` = mọi lý do (luật thuần). `can_pha_le` / `chua_du_nghi` / `can_pha_le_cam_ket` kèm `canQuyen` = người gọi đủ ô cho MỌI luật đang
 * thiếu theo lớp (đưa hộp xác nhận) và `lop` (ADR-0104 Đ1 — chỉ THÊM, không đổi khoá cũ): `KHAN_CAP` = "Điều chỉnh khẩn cấp" (chuyến dưới mốc — Bán hàng, Quản
 * trị, Toàn quyền), `QUAN_TRI` = "Phá lệ" (khoảng nghỉ / cam kết khi chuyến ngoài mốc — Quản trị, Toàn quyền).
 * A15: `gio_xay_ra_ngoai_khoang` kèm `maGio` (mã kiemGioXayRa), `somNhat` (giờ sớm nhất khai được — R-P14; null = không phút nào) và `mocChan` (mốc gây chặn:
 * mã chuyến trước + giờ, hoặc nhãn sự kiện + giờ — không tên người); `con_khach_chua_xong` kèm `goiY` "KET_THUC_GIAN_DOAN" + số suất / điểm còn dở.
 */
export interface LenhChuyenLoiBody {
  error: {
    code: string;
    message: string;
    lyDo?: LyDoGiuDto[];
    canQuyen?: boolean;
    lop?: "KHAN_CAP" | "QUAN_TRI";
    maGio?: string[];
    somNhat?: GioVnDto | null;
    mocChan?: MocChanDto | null;
    goiY?: "KET_THUC_GIAN_DOAN";
    conSuat?: number;
    conDiem?: number;
  };
}
/** Mốc gây chặn giờ khai (R-P14): `loai` KEP (giới hạn khai lùi) / SU_KIEN (một mốc đã ghi của chuyến) / CHUYEN_TRUOC (chuyến trước của xe / tài xế) / MO_SUAT. */
export interface MocChanDto { loai: "KEP" | "SU_KIEN" | "CHUYEN_TRUOC" | "MO_SUAT"; nhan: string; maChuyen: string | null; gio: GioVnDto }
/**
 * R-P14 — `GET /api/van-chuyen/chuyen/:id` → `gioSomNhatKhai`: giờ SỚM NHẤT văn phòng khai được cho từng lệnh bấm thay có khai giờ (phút chẵn, giờ VN; tính
 * bằng CHÍNH `kiemGioXayRa` với kẹp lùi của chính sách hiện hành). `null` = lệnh không áp (sai trạng thái) hoặc không phút nào hợp lệ (để "lúc bấm").
 * `lenXe` dùng cho đã đón / vắng / khách huỷ (cùng chặn dưới); `tra` cho đã trả.
 */
export interface GioSomNhatKhaiDto {
  xuatBen: GioVnDto | null;
  ketThuc: GioVnDto | null;
  diem: { id: string; daToi: GioVnDto | null }[];
  suat: { id: string; lenXe: GioVnDto | null; tra: GioVnDto | null }[];
}

// ---- Lệnh TIẾN ĐỘ (ADR-0049 D3; kế hoạch mục 1.7 route 19–29 tài xế, 31–39 văn phòng bấm thay — R-P1; Task A15) ------------------------------------------
/**
 * Thân lệnh tiến độ (xuất bến, đã tới, đã đón, vắng, khách huỷ, đã trả, kết thúc). `xayRaLuc` (chuỗi ISO CÓ múi giờ) CHỈ route văn phòng 31–38 nhận — văn
 * phòng khai giờ xảy ra khi khác lúc bấm (ADR-0050 VK1-A, I34); route tài xế 21–29 và route 39 gửi khoá này → 400 `xay_ra_khong_nhan`.
 */
export interface TienDoRequest { requestId: string; xayRaLuc?: string }
export interface KetThucGianDoanRequest extends TienDoRequest { lyDo: string }
/** Đổi thứ tự điểm CHƯA TỚI khi xe đang chạy (route 29 / 39) — không khai giờ. */
export interface DoiThuTuRequest { requestId: string; diem: { id: string; thuTu: number }[] }

/**
 * DTO TÀI XẾ (kế hoạch mục 1.8; ruling R-P11, R-P17) — dựng MỚI từng khoá (src/modules/van-chuyen/tai-xe-dto.ts). KHÔNG BAO GIỜ: tiền, dịch vụ khác, ghi chú
 * đơn, người lập, người phụ trách, số giấy tờ, hạn GPLX, khoá so sánh nơi. `hoTen`, `namSinh`, `lienHe` CHỈ trong ngày chạy (hôm nay là ngày chạy, hoặc chuyến
 * đang chạy đã xuất bến từ ngày chạy trở đi — ADR-0053 D7.2, Q-L3-B; xuất bến tối hôm trước không mở sớm) — ngoài ngày chạy các khoá đó VẮNG MẶT (không phải chuỗi rỗng). `lienHe` chỉ ở `GET /cuoc-cua-toi/:id` (phản hồi lệnh tiến độ không kèm —
 * màn tải lại chi tiết).
 */
export interface DieuKienConThieuDto { ma: string; loiNhan: string; aiXuLy: "VAN_PHONG" | "QUAN_TRI" | "QUAN_TRI_TOAN_QUYEN" | "TOAN_QUYEN" }
/** Route 19 — một chuyến của "Cuốc của tôi" (R-P17): không tên, không SĐT. */
export interface CuocCuaToiItemDto {
  id: string;
  ma: string;
  gioXuatBen: GioVnDto;
  trangThai: "PLANNED" | "RUNNING" | "ENDED" | "ENDED_INTERRUPTED" | "CANCELLED";
  trangThaiNhan: string;
  bienSo: string;
  soKhach: number;
  soDiemDon: number;
  soDiemTra: number;
  dieuKienConThieu: DieuKienConThieuDto[];
  /** ADR-0184: loại giấy tờ xe đã được cho chạy dù thiếu (chỉ tên loại — không số giấy, không người cho phép); rỗng = không có nhãn vàng. */
  choChayThieu: { ten: string }[];
}
export interface CuocCuaToiResponse { tu: string; den: string; chuyen: CuocCuaToiItemDto[] }
/**
 * ADR-0059 — `GET /api/van-chuyen/xe-cua-don/:orderId`: xe chở từng chặng ĐANG MỞ của một đơn, DANH SÁCH TRẮNG (Hiến chương 4.4). Mỗi chặng một mục (kể cả
 * chặng chưa xếp — `xe` rỗng); mỗi xe = một chuyến chưa huỷ có suất khách ĐANG MỞ của chặng. KHÔNG BAO GIỜ: SĐT tài xế, tên / năm sinh khách, khoá so sánh
 * nơi, mã / id chuyến, tiền, giấy tờ. `trangThai` là mã — giao diện đổi sang chữ bằng `NHAN_TRANG_THAI_CHUYEN` (src/shared/dieu-phoi-kieu.ts).
 */
export interface XeCuaDonXeDto {
  bienSo: string;
  /** Tên hiển thị hồ sơ tài xế đang mở dòng lái; null = chuyến chưa có tài xế. */
  tenTaiXe: string | null;
  /** Số suất hành khách ĐANG MỞ của chặng trên chuyến này. */
  soKhach: number;
  trangThai: "PLANNED" | "RUNNING" | "ENDED" | "ENDED_INTERRUPTED" | "CANCELLED";
}
export interface XeCuaDonChangDto { legId: string; xe: XeCuaDonXeDto[] }
export interface XeCuaDonResponse { chang: XeCuaDonChangDto[] }
/** Route 20 (và phản hồi lệnh tiến độ của tài xế) — chi tiết một chuyến mình đang lái. */
export interface CuocChiTietResponse {
  /** ADR-0184: như `CuocCuaToiItemDto.choChayThieu`. */
  choChayThieu: { ten: string }[];
  chuyen: {
    id: string;
    ma: string;
    bienSo: string;
    soCho: number;
    gioBatDau: GioVnDto;
    gioKetThuc: GioVnDto;
    trangThai: "PLANNED" | "RUNNING" | "ENDED" | "ENDED_INTERRUPTED" | "CANCELLED";
    trangThaiNhan: string;
    xuatBen: MocTienDoDto | null;
    ketThucThat: MocTienDoDto | null;
  };
  diem: {
    id: string;
    thuTu: number;
    loai: "PICKUP" | "DROPOFF";
    tenNoi: string;
    gioHen: GioVnDto | null;
    gioXeToi: GioVnDto | null;
    trangThai: "PENDING" | "ARRIVED" | "DONE" | "SKIPPED" | "MOVED";
    soNguoi: number;
    daToi: MocTienDoDto | null;
    /** Đợt 5 D5.1: điểm văn phòng thêm khi xe đang chạy. */
    themKhiChay: boolean;
    /** ADR-0105: chuỗi đích "Chỉ đường" — CHỈ GET /cuoc-cua-toi/:id TRONG ngày chạy (khuôn `hoTen`); ngoài khung và ở phản hồi lệnh: VẮNG MẶT. */
    diaChiChiDuong?: string;
  }[];
  suat: {
    id: string;
    /** `CREW` = người đi kèm (hướng dẫn viên) — không phải khách, không gắn điểm dừng; vẫn phải "Đã lên xe" → "Đã xuống" mới kết thúc thường được. */
    loai: "PASSENGER" | "CREW";
    /** Kế hoạch A4 G-A4-7 (ADR-0053 D7.2): người có vế hạn Từ chối NGOÀI khung xem khách → khoá VẮNG MẶT; tài xế công ty có mọi lúc. */
    maDon?: string | null;
    diemLen: string | null;
    diemXuong: string | null;
    trangThai: "WAITING" | "BOARDED" | "NO_SHOW" | "CANCELLED_AT_STOP" | "DROPPED";
    daDon: MocTienDoDto | null;
    daTra: MocTienDoDto | null;
    /** Đợt 5 D5.2: văn phòng báo khách huỷ — giờ + lý do, KHÔNG người bấm (mọi lúc, như trạng thái suất). */
    vanPhongBaoHuy: VanPhongBaoHuyDto | null;
    /** Số hiệu chuyến bay của chặng — CÓ MỌI LÚC như giờ, nơi hẹn (ADR-0055 C3, G-C1: không kèm tên không chỉ ra một người). */
    soHieuChuyenBay: string | null;
    hoTen?: string;
    namSinh?: number;
    /** Suất người đi kèm (`CREW`): tên hướng dẫn viên (lời chủ 2026-10-01) — chỉ tên, mọi lúc; suất khách không có khoá này. */
    tenNguoiDiKem?: string;
    /** ADR-0139: SĐT liên hệ chính trên hồ sơ người đi kèm — CHỈ tài xế công ty, trong ngày chạy, GET chi tiết; hồ sơ không có SĐT ⇒ vắng. */
    sdtNguoiDiKem?: string;
    /** ADR-0139: tên dịch vụ của chặng của suất KHÁCH — cùng điều kiện với `sdtNguoiDiKem`; không giá, không dịch vụ khác của đơn. */
    tenDichVu?: string;
    /** ADR-0232 Đ4: mã đơn + mã lượt đón để gửi Ảnh bàn giao — cùng điều kiện với `tenDichVu` (tài xế công ty, trong ngày chạy, GET chi tiết). */
    anhBanGiao?: { donId: string; changId: string };
    /** «Đơn đã xoá» (ADR-0238 Đ1, ADR-0164 Đ3 — màn của Tài xế cô lập): suất của đơn đang ở Thùng rác; khi có thì KHÔNG `maDon`, `hoTen`, `namSinh`, `tenDichVu`, `anhBanGiao`. */
    nhanDon?: string;
  }[];
  lienHe?: { maDon: string; tenLienHe: string; sdtLienHe: string }[];
  dieuKienConThieu: DieuKienConThieuDto[];
  /** Lý do kết thúc gián đoạn đang dùng (I5). */
  lyDo: { code: string; nhan: string }[];
  /** Tên giữ vì PWA cũ (G-A4-6) — nghĩa: TRONG KHUNG XEM KHÁCH của người gọi (ADR-0053 D7.2). */
  trongNgayChay: boolean;
  /** ADR-0053 D8.6: nút "Từ chối chuyến" hiện chỉ theo cờ này (máy chủ tính: đang lái, có vế hạn, chuyến chưa chạy, chưa quá hạn). Tài xế công ty: luôn false. */
  tuChoiDuoc: boolean;
  /** ADR-0113 Đ3: chỉ có khi chuyến còn hạn Từ chối nhưng đang có khách được chuyển từ xe khác sang (lúc đó `tuChoiDuoc` = false); không tên, không số khách. */
  chanTuChoi?: "KHACH_CHUYEN_VAO";
  /** ADR-0053 D8.6: hạn Từ chối của chính người gọi — chỉ người có vế hạn. */
  hanTuChoi?: GioVnDto;
  /** Đợt 6 mục 1, 9: "Thấy danh sách khách từ …" — chỉ khi đang ngoài khung và mốc ở tương lai. */
  thayKhachTu?: GioVnDto;
  /** Đợt 6 mục 2: lý do Từ chối đang dùng — chỉ khi `tuChoiDuoc`. */
  lyDoTuChoi?: { code: string; nhan: string }[];
  /** Lời chủ 6.3: SĐT văn phòng (nút "Gọi văn phòng") — chỉ khi chính sách đã có số. */
  sdtVanPhong?: string;
}
/** `POST /api/van-chuyen/cuoc-cua-toi/:id/tu-choi` (ADR-0053 D8.6): chỉ cờ — không dữ liệu chuyến (dòng lái đã đóng, tài xế không còn xem chuyến). */
export interface TuChoiResponse { daTuChoi: true }
/** Một lần tài xế Từ chối chuyến — chi tiết chuyến văn phòng (G-A4-14). */
export interface TuChoiChuyenDto { tenTaiXe: string; luc: GioVnDto; lyDo?: string }

// ---- Mẫu đưa đón theo dịch vụ (ADR-0054 D10.1–D10.2; ADR nháp nơi trả mặc định docs/superpowers/specs/2026-10-01-de-xuat-adr-noi-tra-mac-dinh.md) ------------
/** Một BẢN mẫu (màn Danh mục, cổng admin): chế độ, giờ gợi ý chiều về, nơi trả mặc định (tên + còn dùng), lúc hiệu lực (ISO UTC). */
export interface MauChangBanDto {
  mode: "NONE" | "ONE_WAY" | "ROUND_TRIP";
  returnTimeHint: string | null;
  noiTraMacDinh: { id: string; ten: string; dangDung: boolean } | null;
  tuLuc: string;
  /** Id TÀI KHOẢN người ghi bản (null = gieo) — màn ghép tên qua `GET /api/staff` (cột "Người đổi", M7); không SĐT. */
  createdBy: string | null;
}
/** `GET/POST /api/van-chuyen/mau-chang/:code` — lịch sử (mới trước) + bản hiện hành (null = chưa cài = không đưa đón). */
export interface MauChangLichSuResponse {
  code: string;
  hienHanh: MauChangBanDto | null;
  lichSu: MauChangBanDto[];
}
/**
 * `GET /api/van-chuyen/mau-chang` (cổng orders + `order.create`) — mẫu HIỆN HÀNH theo mã dịch vụ, ĐÚNG ba khoá mỗi mã (danh sách trắng): chế độ, giờ gợi ý, nơi trả
 * mặc định `{ id, ten }` hoặc null (chưa cài / điểm đã ngưng). Mã vắng = không đưa đón. Form đưa vào `changMacDinh` (src/shared/chang-mac-dinh.ts).
 */
export interface MauChangFormResponse {
  mauChang: Record<string, { mode: "NONE" | "ONE_WAY" | "ROUND_TRIP"; returnTimeHint: string | null; noiTraMacDinh: { id: string; ten: string } | null }>;
}

// ---- Sổ tiền lượt 1 (module billing — ADR-0024, ADR-0025, ADR-0026) -----------------------------------------------------------------------------
// Số "đã thu / còn lại / dư" LUÔN do máy chủ tính (billing/rules.ts `conLai` — một hàm); trình duyệt chỉ vẽ. Không SĐT, không tên khách ở sổ.

/** Lý do đơn đang bị giữ (chưa "Đã giao" / chưa "Hoàn thành" được) + ai phải xử lý (Hiến chương 5.7). */
export interface LyDoGiuDonDto {
  ma: string;
  cau: string;
  aiXuLy: string;
}

/** Một khoản thu trên màn đơn (nội bộ). Nhãn đã là tiếng Việt; mã thô không lộ ra. */
export interface LanThuDto {
  id: string;
  /** true = trả lại khách (hoàn). */
  traLai: boolean;
  soTien: number;
  hinhThuc: string;
  /** "Công ty", tên người thu, hoặc "Chưa rõ". */
  nguoiThu: string;
  /** Hồ sơ người thu — CHỈ cho người xem là Kế toán / Toàn quyền (null với người khác): để "Sửa khoản thu đã ghi" mặc định đúng người thu cũ (kiểm độc lập vòng 3). */
  nguoiThuPartyId: string | null;
  nguoiThuChuaRo: boolean;
  giaiDoan: string;
  ngayPhatSinh: string;
  daDao: boolean;
  laDongDao: boolean;
  /** Người ghi + ghi chú của khoản thu: với người giữ quyền Đối tác (D-1) KHOÁ VẮNG ở khoản thu do người khác ghi (chỉ giữ ở khoản thu chính họ ghi). */
  nguoiGhi?: string | null;
  ghiChu?: string | null;
  ghiLuc: string;
  /** ADR-0092 Đ6: mã giao dịch ngân hàng đã chuẩn hoá + số tiền thực chuyển — CHỈ có khoá này khi người xem giữ `ledger.write` (Kế toán, Toàn quyền). */
  maGiaoDich?: string;
  soThucChuyen?: number;
  /**
   * ADR-0196 Đ10: trạng thái ảnh biên lai — CHỈ có khoá này khi khoản có dòng ảnh VÀ người xem giữ ô `payment.proof.view` cho đơn (Kế toán, Toàn quyền, Đối tác lập đơn).
   * `CO` mở được; `CHUA_TAI_XONG` «ảnh chưa tải xong»; `DA_GO` «Biên lai đã được gỡ»; `CHUA_CO` «Chưa có biên lai». Không bao giờ mang khoá kho.
   */
  bienLai?: "CO" | "CHUA_TAI_XONG" | "DA_GO" | "CHUA_CO";
  /** ADR-0246 Đ4: lời khai ghi KÈM một khoản nộp đang chờ — chỉ gửi cho người ghi sổ; giao diện ẩn nút «Bên kia đã nhận» (được công nhận cùng lần «Xác nhận đã nhận» của khoản nộp). Vắng = không. */
  kemKhoanNopCho?: true;
}

/** `GET /api/ledger/bien-lai-cho-xoa` (ADR-0196 Đ2, chỉ Toàn quyền): ảnh biên lai tải dở dang quá hạn / chờ xoá khỏi kho — chỉ mã, không khoá kho. */
export interface BienLaiChoXoaResponse {
  /** `nhanDon` («Đơn đã xoá») khi đơn của ảnh đang ở Thùng rác — ADR-0165 Đ3, hàng chờ của sổ giữ dòng (billing/don-da-xoa.ts). */
  anh: { id: string; orderId: string; trangThai: "TAI_DO_DANG" | "CHO_XOA"; lyDo: string | null; luc: string; nhanDon?: string }[];
  conNua: boolean;
}
/** `POST /api/ledger/bien-lai-cho-xoa/chay-lai` — số đối tượng đã xoá khỏi kho / còn lỗi. */
export interface BienLaiChayLaiResponse { daXoa: number; conLai: number }

/** `GET /api/orders/:id/payments` — tiền của MỘT đơn + lý do đang giữ + nút nào được hiện (máy chủ vẫn kiểm lại khi bấm). */
export interface OrderPaymentsResponse {
  /** ADR-0116: giảm trừ đã phân định (0 khi không có); `phaiThu` đã trừ số này. */
  giamTru: number;
  phaiThu: number;
  daThu: number;
  /** CHỈ có ở đơn theo luật sổ mới (ADR-0287): phần của `daThu` còn chờ Kế toán xác nhận, chưa được gọi là «đã thu». «Đã thu» thật = `daThu` − số này. */
  daThuChoKeToan?: number;
  conLai: number;
  du: number;
  chuaRo: number;
  lanThu: LanThuDto[];
  deliveredAt: string | null;
  completedAt: string | null;
  /** null = đủ điều kiện "Đã giao" (hoặc đã ở bước Đã giao — xem deliveredAt). */
  lyDoChuaGiao: LyDoGiuDonDto | null;
  lyDoChuaHoanThanh: LyDoGiuDonDto | null;
  /** Số tiền của công ty người đang xem còn giữ vì đơn này (hộp xác nhận "Bạn đang giữ X ₫ của công ty"). */
  banDangGiu: number;
  coTheGhiThu: boolean;
  /** Người xem ĐƯỢC bấm (ô quyền) — nút hiện; `coTheGiao` = được bấm VÀ đủ điều kiện ngay lúc này (nút bật). */
  quyenGiao: boolean;
  coTheGiao: boolean;
  /**
   * ADR-0279 Đ1 mục 4, 7: số X máy sẽ tự ghi «khách đã trả đối tác» khi bấm «Xác nhận đối tác đã trả đủ» ở đơn đại lý (0 = không ghi gì). Chỉ khác 0 khi `coTheGiao`.
   * Hộp hỏi lại hiện số này; lệnh `POST …/delivered` gửi lại đúng nó ở `khachDaTraDoiTac` (máy chủ tính lại, lệch ⇒ 409).
   */
  mayGhiKhachDaTra: number;
  /**
   * ADR-0280 Đ1 mục 6 (chủ duyệt 22/12/2026): DÒNG CHÍNH của trang đơn ở đơn đi luật công nợ — số đối tác còn nợ Tour Đảo (`no`, giữ dấu; âm = Tour Đảo cần trả lại đối tác),
   * cùng số, cùng dấu với cột «Còn thu» (`POST /api/ledger/balances`) và phiếu công nợ. `nhan` do máy chủ chọn (`nhanNoTrangDon`): đối tác đọc «Bạn còn phải trả Tour Đảo».
   * VẮNG khi người xem không thuộc nhóm được nhận số nợ ở danh sách (ADR-0279 Đ3 mục 2), đơn chưa xác nhận / đã huỷ, hoặc đơn thuộc hai nhóm của ADR-0280 Đ1 mục 9 — khi đó trang
   * đơn giữ như bản 3.115. Có trường này thì phần giá bán cho khách KHÔNG in dòng «Còn lại». Giao diện vẽ đúng trường này, không tự tính.
   */
  /** `coQr` (ADR-0295 Đ-D1): phiếu công nợ của đơn đang có mã QR (còn số phải chuyển và công ty đã cài tài khoản nhận tiền) ⇒ nút mở phiếu tên «Quét QR thanh toán»; không thì «Xem phiếu công nợ». */
  noDoiTac?: { no: number; nhan: string; coQr: boolean };
  quyenHoanThanh: boolean;
  coTheHoanThanh: boolean;
  /** Người xem được chọn người thu khác mình / Công ty, và chọn ngày phát sinh khác hôm nay (Kế toán, Toàn quyền). */
  laKeToan: boolean;
  /** ADR-0196 Đ1: người xem giữ quyền Đối tác và không giữ quyền Kế toán ⇒ form «Nhập khoản thu» chọn «Công ty» + «Chuyển khoản» phải kèm ảnh biên lai (máy chủ kiểm lại). */
  bienLaiKhiCongTyCk: boolean;
  /**
   * Thao tác Kế toán đặt TẠM trên trang đơn (điều phối 30/9 — hai màn sổ riêng chờ chủ vẽ lại): CHỈ có khi `laKeToan`, còn lại `null`.
   * `dangGiu` = ai đang giữ tiền của công ty VÌ ĐƠN NÀY (số dư dương của sổ, theo đơn); `choXacNhan` = id khoản thu "Công ty thu" chưa được xác nhận (nút
   * «Công ty đã nhận»); `choBenKia` = id khoản thu khách trả cho bên đặt / tại quầy nhà cung cấp chờ «Bên kia đã nhận» (ADR-0132).
   * `choNhanVien` (ADR-0287) = id khoản tiền mặt nhân viên đã thu chờ Kế toán xác nhận — chỉ ở đơn theo luật sổ mới, vắng khi không có.
   */
  /** `hoanPhanQuay` (lời chủ 25/12/2026; chỉ đơn theo luật sổ mới có tiền khách trả cho quầy, không tài khoản Đối tác): các quầy và số khách đã trả, để Kế toán chọn khoản hoàn thuộc phần nào. */
  keToan: { dangGiu: { partyId: string; ten: string; soTien: number; choXacNhan: number }[]; choXacNhan: string[]; choBenKia: string[]; choNhanVien?: string[]; hoanPhanQuay?: { partyId: string; ten: string; daTra: number }[] } | null;
  /** ADR-0089: tiền cọc của ĐƠN HUỶ (null với đơn không huỷ). */
  coc: CocDonDto | null;
  /**
   * Sổ đại lý đợt 2, Task 12 (ADR-0132; đặc tả P4): hai lựa chọn người thu tiền mới của form «Nhập khoản thu» — đại lý được hưởng của đơn và quầy nhà cung cấp của các
   * dòng làm đại lý, tính bằng CÙNG `benDatHuong` / `nhaCungCapCuaDon` của lệnh ghi. null khi: người xem giữ quyền Đối tác (kể cả tài khoản lai — không tên nhà cung cấp),
   * người xem không ghi khoản thu được, đơn không còn ghi khoản thu được (nháp, chưa chụp, đã giao, huỷ), hoặc đơn không có bên nào.
   */
  benKia: BenKiaLuaChonDto | null;
  /**
   * ADR-0178 Đ1 mục 2 (Task A5): đơn mang dấu «Khách của đối tác trả cho Công ty» = Tắt. null = đơn không mang dấu Tắt (dấu Bật hoặc đơn văn phòng lập) — giữ như cũ.
   * Không gác theo quyền ghi (khác `benKia`): người chỉ xem tiền cũng phải biết đơn không có QR công ty. `nguoiLapTen` = tên hồ sơ của tài khoản đã lập đơn (null khi chưa
   * gắn hồ sơ); `nguoiLapLaBenDatHuong` = hồ sơ đó đúng là bên đặt được hưởng của đơn (CÙNG `benDatHuong` của lựa chọn «Khách trả cho đại lý ‹tên›», ADR-0132).
   * `nguoiLapPartyId` = id hồ sơ đó (null khi chưa gắn) — giá trị duy nhất của ô người thu «Sửa khoản thu đã ghi» / «Ghi bù khoản thu» của Kế toán ở đơn này.
   */
  kenhThu: { congTyThu: boolean; nguoiLapTen: string | null; nguoiLapLaBenDatHuong: boolean; nguoiLapPartyId: string | null } | null;
  /**
   * ADR-0225 Đ2 (đề xuất; migration 0184): đơn mang dấu «đơn đối tác chỉ thu hộ tiền mặt» — không QR công ty, không «Công ty (vào tài khoản công ty)», phía Tour Đảo chỉ ghi tiền mặt.
   * ADR-0230 Đ2: cũng true với đơn «Trả lúc check-in» (cùng hành vi giao diện; máy chủ xét hai luật riêng).
   */
  chiTienMat: boolean;
}

/** Bên đặt (đại lý được hưởng — chỉ tên; máy chủ tự lấy hồ sơ khi nhận `"ben_dat"`) và các quầy nhà cung cấp (id + tên, cho `{ nhaCungCapPartyId }` và «thu cho»). */
export interface BenKiaLuaChonDto {
  benDat: { ten: string } | null;
  nhaCungCap: { partyId: string; ten: string }[];
}

/** Một khoản duyệt hoàn cọc (đ4a, đ6) trên trang đơn huỷ. */
export interface KhoanDuyetDto {
  id: string;
  loai: "hoan" | "chuyen";
  soTien: number;
  /** Phần còn chi / chuyển được (số duyệt − huỷ duyệt − đã chi). */
  conLai: number;
  daHuy: number;
  /** Lý do duyệt (chữ tự do nội bộ) và người duyệt: KHOÁ VẮNG với người giữ quyền Đối tác (D-1). */
  lyDo?: string;
  ngayDuyet: string;
  nguoiDuyet?: string | null;
  /** Mã đơn nhận (chuyển). */
  donNhan: string | null;
}
/** Dòng "đã hoàn ngoài hệ thống" (đ16) — trạng thái: chờ xác nhận / đã xác nhận / bị từ chối. */
export interface HoanNgoaiDto {
  id: string;
  soTien: number;
  /** Lý do + người ghi: KHOÁ VẮNG với người giữ quyền Đối tác (D-1). */
  lyDo?: string | null;
  trangThai: "cho_xac_nhan" | "da_xac_nhan" | "tu_choi";
  nguoiGhi?: string | null;
  ngay: string;
}
/**
 * Tiền cọc của đơn huỷ (ADR-0089 đ2, đ9b). Số đều do máy chủ tính (`soTienCoc`). Tên người giữ tiền (`nguoiGiu`) CHỈ cho `ledger.view` phạm vi any, còn lại
 * null. Cờ nút theo ĐÚNG ô của route ghi (`can()` ở máy chủ); máy chủ vẫn kiểm lại.
 */
export interface CocDonDto {
  nhom: "KHACH_HUY" | "CONG_TY_HUY" | "LAP_LAI" | "CHUA_KET_LUAN";
  nhomNhan: string;
  lyDoNhan: string;
  ngayHuy: string;
  /** Hạn hoàn cọc (YYYY-MM-DD) — chỉ CHẶN duyệt mới của nhóm khách huỷ. */
  han: string;
  quaHan: boolean;
  /** Đơn huỷ trước khi có lệnh hoàn cọc (đ16, X-3). */
  legacy: boolean;
  nhan: string;
  nhanPhu: string | null;
  /** Đơn theo luật sổ mới mà Tour Đảo chưa thu gì (ADR-0284 Đ8 mục 1): không có tiền nào để giữ hay hoàn — màn chỉ hiện lý do huỷ, không hiện các dòng tiền. Vắng = có tiền, hoặc đơn luật cũ. */
  chuaCoTien?: true;
  daTra: number;
  dangDoiChieu: number;
  /** Đã trả lại khách TRƯỚC khi huỷ (trả dư) — chủ 28/10, ca SV-DH-13 «ghi đủ các dòng»: không có dòng này thì đã trả − còn giữ không khớp. */
  hoanTruocHuy: number;
  daDuyet: number;
  daChi: number;
  daChuyen: number;
  hoanNgoai: number;
  conGiu: number;
  choChi: number;
  khoanDuyet: KhoanDuyetDto[];
  hoanNgoaiDong: HoanNgoaiDto[];
  nguoiGiu: { partyId: string; ten: string; soTien: number }[] | null;
  coThePhanLoai: boolean;
  /** Nút duyệt HOÀN cho khách / huỷ duyệt khoản hoàn (ô `deposit.refund.approve`). */
  coTheDuyet: boolean;
  /** Nút duyệt CHUYỂN sang đơn mới / huỷ duyệt khoản chuyển (ô `deposit.transfer.approve`, ADR-0120 Điều 2). */
  coTheDuyetChuyen: boolean;
  coTheChi: boolean;
  coTheChuyen: boolean;
  coTheGhiHoanNgoai: boolean;
  coTheXacNhanHoanNgoai: boolean;
}

/** `GET /api/ledger/coc` — danh sách cho Kế toán (đ9c, đ11; màn sổ chờ bản vẽ). Không tên / SĐT khách. */
export interface CocListResponse {
  /** Khoản duyệt còn phần chưa chi ("Cần chi hoàn"). */
  canChi: { duyetId: string; orderId: string; maDon: string; loai: "hoan" | "chuyen"; conLai: number; ngayDuyet: string; qua7Ngay: boolean; donNhan: string | null; nhanDon?: string }[];
  /** Đơn huỷ còn giữ tiền ("Đơn huỷ giữ cọc"). */
  donHuyGiuCoc: { orderId: string; maDon: string; nhom: string; nhomNhan: string; conGiu: number; han: string; sapHetHan: boolean; legacy: boolean; nhanDon?: string }[];
  /** Đơn huỷ còn người giữ tiền mặt của công ty (đ11). */
  conNguoiGiu: { orderId: string; maDon: string; nguoi: string; soTien: number; nhanDon?: string }[];
  /**
   * Khoản chờ Kế toán đối chiếu (ADR-0120 Điều 1.3; ADR-0132): `qua3Ngay` = khai quá 3 ngày ⇒ nhắc. `ngayKhai` ngày dân sự giờ VN. `loai` = nút xác nhận nó
   * («Công ty đã nhận» cho "cong_ty"; «Bên kia đã nhận» cho "ben_dat" / "nha_cung_cap"); `benKia` = tên bên đặt / nhà cung cấp, null với Công ty thu.
   */
  doiChieu: { receiptId: string; orderId: string; maDon: string; soTien: number; ngayKhai: string; qua3Ngay: boolean; loai: "cong_ty" | "ben_dat" | "nha_cung_cap" | "nhan_vien"; benKia: string | null; nhanDon?: string }[];
}
/** `GET /api/ledger/coc/doi-chieu` — đơn huỷ CŨ còn giữ tiền để đối chiếu "đã hoàn ngoài hệ thống" (đ16). */
export interface CocDoiChieuResponse {
  don: { orderId: string; maDon: string; ngayHuy: string; daTra: number; conGiu: number; coDongHieuLuc: boolean; nhanDon?: string }[];
}
/** `GET /api/ledger/coc/dem` — ô đếm Trang chủ Kế toán (NT-V6). */
export interface CocDemResponse {
  canChi: number;
  duyetQua7Ngay: number;
  sapHetHan: number;
  conNguoiGiu: number;
  /** Số khoản "Công ty thu" đang đối chiếu quá 3 ngày (ADR-0120). */
  doiChieuQua3Ngay: number;
}

/** Thân ghi một khoản thu (`POST /api/orders/:id/payments`, và `lanThu` tuỳ chọn của `POST /api/orders/:id/delivered`). */
export interface LanThuInput {
  soTien: number;
  hinhThuc: "CASH" | "BANK_TRANSFER" | "OTHER";
  /**
   * "toi" = chính người ghi; "cong_ty" = Công ty thu (chuyển khoản vào tài khoản công ty…); { partyId } = người khác — CHỈ Kế toán / Toàn quyền.
   * Sổ đại lý đợt 2 (ADR-0132): "ben_dat" = khách trả cho đại lý đặt đơn; { nhaCungCapPartyId } = khách trả tại quầy nhà cung cấp của một dịch vụ trên đơn —
   * người không phải Kế toán chọn thì là LỜI KHAI chờ Kế toán «Bên kia đã nhận» (không ai nợ tới lúc đó); không đi kèm «Đã giao» (400).
   */
  nguoiThu: "toi" | "cong_ty" | "ben_dat" | { partyId: string } | { nhaCungCapPartyId: string };
  /** «Thu cho» nhà cung cấp của một dịch vụ trên đơn (ADR-0078 điều 9); vắng = Tour Đảo. Trần: phần còn chưa thu cho nhà cung cấp đó. */
  thuChoNhaCungCapPartyId?: string;
  ngayPhatSinh?: string;
  ghiChu?: string;
  /** ADR-0092 Đ6 (C1): BẮT BUỘC khi hình thức chuyển khoản + Công ty thu + người ghi là Kế toán / Toàn quyền; người khác gửi ⇒ 400. */
  maGiaoDich?: string;
  soThucChuyen?: number;
  /** ADR-0196 Đ2: ĐÚNG một ảnh biên lai (base64 chuẩn, không tiền tố `data:`) — bắt buộc khi `bienLaiKhiCongTyCk` và chọn Công ty + Chuyển khoản; khoản khác gửi ⇒ 400. */
  bienLai?: { noiDung: string };
}

/**
 * `POST /api/ledger/balances` — tiền từng đơn (chỉ đơn người gọi được xem tiền; đơn khác bị bỏ khỏi kết quả). Thân: `{ orderIds, banLe? }`.
 * `banLe: true` (ADR-0279 Đ3 mục 5 — chỉ màn «Việc của tôi» gửi): xin số bán lẻ của đơn đại lý; Kế toán thuần gửi cũng không được số bán lẻ. Đơn theo luật sổ mới (ADR-0284 Đ6 mục 2): vắng
 * khoá khi gửi `banLe` — màn đó đọc `POST /api/orders/can-thu`.
 */
export interface LedgerBalancesResponse {
  /** Đơn đại lý KHÔNG có ở đây khi người gọi nhận số nợ thay số bán lẻ (ADR-0226: Kế toán thuần; ADR-0279 Đ3: mọi vai xem được tiền và hoa hồng của đơn, Đối tác ở đơn mở được phiếu) — xem `noDoiTac`. */
  balances: Record<string, { phaiThu: number; daThu: number; conLai: number; du: number; chuaRo: number; daGiao: boolean; hoanThanh: boolean }>;
  /**
   * ADR-0226 (Việc 6) + ADR-0279 Đ3: đơn đại lý ĐÃ XÁC NHẬN của người gọi được nhận số nợ: `no` = công nợ còn lại của phiếu công nợ (giữ dấu; âm = Tour Đảo cần trả lại đối tác),
   * `thuHoTienMat` = «Tour Đảo đã thu hộ tiền mặt». Đơn đại lý chưa xác nhận / đã huỷ: không có khoá (chưa có giá đại lý chụp). Không có số bán lẻ nào. Vắng khi người gọi đi đường cũ.
   */
  noDoiTac?: Record<string, NoDoiTacDto>;
}
/** `nhan` / `nhanThuHo`: nhãn do máy chủ chọn (`nhanNoDoiTac`, theo dấu của `no`) — giao diện in nguyên, số hiện là |`no`|. */
export interface NoDoiTacDto { tinh: "co"; no: number; thuHoTienMat: number; nhan: string; nhanThuHo: string }

/** `GET /api/ledger/unpaid-summary` — ô "Còn thiếu tiền" của Trang chủ (đơn đã xác nhận chưa Đã giao còn phải thu). */
export interface UnpaidSummaryResponse {
  count: number;
  total: number;
  /** Ngày đi sớm nhất trong các đơn còn thiếu tiền (null nếu không đơn nào). */
  earliestDate: string | null;
  /** ADR-0295 C5: số chỉ gồm đơn người gọi lập (Bán hàng thường). Vắng = toàn công ty. */
  cuaToi?: true;
}

/** Một dòng "Sổ của tôi" (`GET /api/ledger/mine`): mã đơn, ngày, loại, số tiền (dương = mình giữ thêm), số dư sau dòng — KHÔNG tên/SĐT khách. */
export interface SoCuaToiDongDto {
  /** null = dòng không gắn đơn, HOẶC dòng của đơn đã xoá mà người xem giữ quyền Đối tác (ADR-0165 Đ3 — không nhận mã đơn). */
  maDon: string | null;
  ngay: string;
  loai: string;
  soTien: number;
  soDu: number;
  /** Chỉ có khi đơn của dòng đang ở Thùng rác (ADR-0238 Đ1, ADR-0165 Đ3): chữ «Đơn đã xoá» thay tên đơn; dòng và số giữ nguyên. */
  nhanDon?: string;
}
export interface SoCuaToiResponse {
  /** Tiền đang giữ, KHÔNG gồm khoản phân định (ADR-0116). `dong[].soDu` là số dư sổ, gồm cả khoản. */
  dangGiu: number;
  /** Khoản phải nộp do phân định còn lại. */
  khoanPhanDinh: number;
  dong: SoCuaToiDongDto[];
}

// ---- Phân định trách nhiệm (ADR-0116) ----
export interface PhieuPhanDinhDto {
  id: string; orderId: string; maDon: string;
  trangThai: "cho_phan_dinh" | "cho_ghi" | "da_ghi" | "da_dao";
  soTienDeNghi: number; lyDoDeNghi: string; nguoiDeNghi: string; luc: string;
  /** Đơn đã giao quá 60 ngày mà chưa xử lý xong: chỉ nhắc (ADR-0116 đ6). */
  quaHanNhac: boolean;
  phanDinh: { id: string; truongHop: string; benChiu: string; soTien: number; coTienRa: boolean; lyDo: string; nguoiPhanDinh: string; luc: string } | null;
  /** `daNop` > 0 ⇒ bên chịu đã nộp vào khoản: không đổi / huỷ được trên Nền tảng (BACKLOG BL-PD-TRA-LAI). */
  ghi: { id: string; conHieuLuc: number; truongHopHienTai: string; nguoiGhi: string; luc: string; daNop: number } | null;
  /** T11 quá 7 ngày chưa rõ ai chịu: hiện đỏ, không tự gán (QT4). */
  t11QuaHan: boolean;
  /** ADR-0155 Đ1.5: bên chịu hiện tại là hồ sơ chưa có tài khoản (không nhận tin, không phản hồi được trên Nền tảng) — văn phòng báo trực tiếp. Công ty chịu hoặc chưa phân định ⇒ false. */
  benChiuKhongTaiKhoan: boolean;
  dangDoiBenChiu: { id: string; truongHop: string; benChiu: string; lyDo: string; nguoiPhanDinh: string } | null;
  phanHoi: { noiDung: string; nguoi: string; luc: string }[];
  /** «Đơn đã xoá» khi đơn đang ở Thùng rác (ADR-0165 Đ3: phân định giữ nguyên, lệnh sổ vẫn chạy). */
  nhanDon?: string;
  coThePhanDinh: boolean; coTheGhi: boolean; coTheGhiDoi: boolean; coTheDoiBenChiu: boolean; coTheHuy: boolean;
}
export interface DanhSachPhanDinhResponse { phieu: PhieuPhanDinhDto[]; choPhanDinh: number; choGhi: number }
/** Khoản của chính hồ sơ người xem (bên chịu). */
export interface KhoanTrachNhiemDto { id: string; maDon: string; soTien: number; truongHop: string; lyDo: string; luc: string; hanPhanHoi: string; phanHoi: { noiDung: string; luc: string }[]; /** «Đơn đã xoá» (ADR-0165 Đ3). */ nhanDon?: string }
export interface KhoanCuaToiResponse { khoan: KhoanTrachNhiemDto[] }

/** `GET /api/ledger` (Kế toán, Toàn quyền): số dư từng bên với công ty, khoản "Công ty thu" chờ xác nhận, khoản thu chưa rõ người thu. */
/**
 * ADR-0283 Đ11 (lát L6): các số để hiện của một bên có đơn theo luật sổ mới — chỉ có mặt khi bên đó có «Đối tác nợ theo sổ» hoặc «Công ty nợ» ở đơn luật mới. Cộng theo TỪNG ĐƠN, không bù
 * đơn luật cũ: `dangGiu`, `congTyNo` đã gồm phần của các đơn khác; `noTheoSo` chỉ của đơn luật mới. Đơn luật cũ không có khối này, màn vẽ như trước.
 */
export interface SoMoiCuaBenDto { dangGiu: number; congTyNo: number; noTheoSo: number }
export interface SoCongNoResponse {
  /**
   * `dangGiu` = số dư CÒN LẠI của bên sau khi bỏ khoản nộp trước chờ chốt ra (dương = đang giữ tiền của công ty, âm = công ty nợ thật), vẫn bù giữa các đơn.
   * `nopTruoc` (ADR-0281 Đ3, chỉ có khi > 0) = «Đối tác nộp trước»: tiền đối tác đã nộp cho đơn chưa qua bước «Đối tác đã trả đủ», tính theo TỪNG ĐƠN rồi cộng lên — không phải
   * tiền công ty nợ. Số dư theo sổ của bên = `dangGiu` − `nopTruoc` (+ `khoanPhanDinh`).
   */
  /** `dangGiu` KHÔNG gồm đơn luật sổ mới của phía đối tác (số của đơn đó ở `nopTruoc`, `soMoi`). */
  soDu: { partyId: string; ten: string; dangGiu: number; khoanPhanDinh?: number; nopTruoc?: number; soMoi?: SoMoiCuaBenDto }[];
  /** Tổng các số dư còn lại DƯƠNG (các bên đang giữ tiền của công ty) và tổng độ lớn các số dư còn lại ÂM (công ty đang nợ thật) — tính ở máy chủ cho các ô tổng của màn «Sổ công nợ». */
  tongDangGiu: number;
  tongCongTyNo: number;
  /** Tổng `nopTruoc` của mọi bên (ADR-0281 Đ3): ô «Đối tác nộp trước», không nằm trong `tongCongTyNo`. */
  tongNopTruoc: number;
  /** ADR-0283 Đ11: tổng «Đối tác nợ theo sổ» của mọi bên (đơn luật sổ mới), không nằm trong `tongDangGiu`. */
  tongNoTheoSo: number;
  /** Tổng khoản phải nộp do phân định (ADR-0116): không nằm trong `tongDangGiu`. */
  tongPhanDinh: number;
  /** Khoản chờ xác nhận — `loai` / `benKia` như `CocListResponse.doiChieu` (ADR-0132). */
  /** `nhanDon` («Đơn đã xoá») ở hai danh sách dưới: đơn của dòng đang ở Thùng rác — dòng, số giữ nguyên (ADR-0165 Đ2–Đ3). */
  choXacNhan: { receiptId: string; orderId: string; maDon: string | null; soTien: number; ngay: string; nguoiKhai: string; loai: "cong_ty" | "ben_dat" | "nha_cung_cap" | "nhan_vien"; benKia: string | null; nhanDon?: string }[];
  chuaRo: { receiptId: string; orderId: string; maDon: string | null; soTien: number; ngay: string; nhanDon?: string }[];
}

/** ADR-0187 Đ3 mức (a): một dòng tiền do CHÍNH người lập đơn ghi (dấu «tự ghi đơn mình lập» ở nhật ký) — chờ hoặc đã có người thứ hai soát. Không số tiền, không SĐT. */
export interface TuGhiDongDto {
  /** id dòng nhật ký mang dấu — khoá của lệnh «Đã soát». */
  auditId: string;
  orderId: string | null;
  maDon: string | null;
  /** Tài khoản đã ghi (giao diện ẩn nút «Đã soát» khi là chính người xem; máy chủ vẫn kiểm). */
  nguoiGhiId: string | null;
  nguoiGhi: string;
  /** Nhãn tiếng Việt của hành động (ví dụ «Hoàn thành», «Xác nhận công ty đã nhận»). */
  hanhDong: string;
  luc: string;
  nguoiSoat: string | null;
  soatLuc: string | null;
  /** «Đơn đã xoá» khi đơn đang ở Thùng rác (ADR-0165 Đ3: dòng tự ghi vẫn chờ soát). */
  nhanDon?: string;
}
/** `GET /api/ledger/tu-ghi` (ledger.view, không Đối tác): dòng chưa soát (hết) + dòng đã soát 30 ngày gần nhất. */
export interface TuGhiListResponse { dong: TuGhiDongDto[]; soChuaSoat: number }
/** `GET /api/ledger/tu-ghi/dem` — số dòng chưa soát cho thẻ Trang chủ. */
export interface TuGhiDemResponse { chuaSoat: number }

/** Một đơn trong chi tiết một bên của màn «Sổ công nợ» — `soTien` luôn DƯƠNG, dấu nói bằng nhóm chứa nó; đơn cộng ra 0 không có mặt. */
export interface SoCongNoDonDto {
  /** null = dòng sổ không gắn đơn. */
  orderId: string | null;
  maDon: string | null;
  /** Nhãn tiếng Việt (`trangThaiHienThi`; đơn huỷ còn tiền bên này giữ: «Đã huỷ — cọc còn giữ»; đơn đang ở Thùng rác: «Đơn đã xoá» — ADR-0165 Đ3). */
  trangThai: string;
  /** Ngày phát sinh của dòng sổ gần nhất trên đơn (YYYY-MM-DD) — KHÔNG phải ngày đi (billing không đọc được ngày đi qua view công bố). */
  ngayGanNhat: string;
  soTien: number;
  /** Đơn đã huỷ (trang tô màu dòng theo cờ này, không dò chữ nhãn). */
  daHuy: boolean;
  /** ADR-0283 Đ10: số tối đa «Công ty trả» được ở đơn này (số Công ty đang nợ theo sổ). Chỉ có ở nhóm «Công ty nợ bên này» của đơn luật sổ mới, đơn không ở Thùng rác. Vắng ⇒ không có nút. */
  traDuoc?: number;
}
/**
 * `GET /api/ledger/ben/:partyId` (Kế toán, Toàn quyền — màn «Sổ công nợ» bản vẽ 2a): chi tiết một bên. MỌI số tính ở máy chủ. `soDu` đọc từ view số dư (cùng nguồn
 * `SoCongNoResponse.soDu`); các nhóm cộng từ từng dòng sổ (nguồn thứ hai) ⇒ `lech = soDu − congCacDon` khác 0 là dấu hiệu sổ có lỗi (màn hiện «Lệch …»).
 * `soDu` ở đây là số dư THEO SỔ (chưa bỏ khoản nộp trước); `conLai` = `soDu` + `nopTruoc.tong` là số dư còn lại cho câu đầu trang (trang không tự cộng).
 */
export interface SoCongNoBenResponse {
  partyId: string;
  ten: string;
  soDu: number;
  /** ADR-0281 Đ3 mục 2: số dư còn lại sau khi bỏ khoản nộp trước chờ chốt ra — câu đầu trang ghi số này trước, rồi «Nộp trước …». */
  conLai: number;
  /**
   * Chủ chọn 22/12/2026 «Số dư còn lại» (câu hỏi 6): hai dòng tổng cuối trang chi tiết («Cộng các đơn», «= Số dư») hiện theo SỐ DƯ CÒN LẠI, dòng «Nộp trước» đứng riêng sau cùng.
   * `congConLai` = đang giữ − công ty nợ + khoản phân định (không trừ nhóm nộp trước) = `congCacDon` + `nopTruoc.tong`; so với `conLai` cho ra đúng `lech`.
   */
  congConLai: number;
  dangGiu: { don: SoCongNoDonDto[]; tong: number };
  /** Khoản phải nộp do phân định theo đơn; `congCacDon` = đang giữ − công ty nợ + khoản này − nộp trước. */
  khoanPhanDinh: { don: SoCongNoDonDto[]; tong: number };
  /** Phần công ty nợ THẬT của từng đơn (đã bỏ khoản nộp trước chờ chốt của đơn đó ra). */
  congTyNo: { don: SoCongNoDonDto[]; tong: number };
  /** ADR-0281 Đ3 — nhóm «Đối tác nộp trước»: khoản nộp trước chờ chốt theo từng đơn (đơn chưa huỷ, chưa qua bước «Đối tác đã trả đủ»); không phải tiền công ty nợ. */
  nopTruoc: { don: SoCongNoDonDto[]; tong: number };
  /** ADR-0283 Đ11 — nhóm «Đối tác nợ theo sổ»: số dương của đơn luật sổ mới (phí chưa nộp, nợ tăng sau bước chốt). `congCacDon` cộng nhóm này. */
  noTheoSo: { don: SoCongNoDonDto[]; tong: number };
  /** Như `SoCongNoResponse.soDu[].soMoi` — câu đầu trang. */
  soMoi?: SoMoiCuaBenDto;
  congCacDon: number;
  lech: number;
}

/** Mốc bắt đầu luật sổ mới (ADR-0283 Đ1): `GET` / `POST /api/moc-so-luong-a`. `ngay` null = chưa đặt hoặc đã dừng; `tuLuc` = mốc ghi của dòng hiện hành, gửi lại làm `tuLucDaDoc`. */
export interface MocSoLuongADto { ngay: string | null; tuLuc: string | null }

/**
 * Một đơn của thẻ «Đối tác nợ» (màn Sổ công nợ — đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md). Ba số `tong`, `daThu`, `conLai` là ĐÚNG ba số của Phiếu
 * công nợ (hàm «Công nợ đại lý» của billing — không cách tính thứ hai); `conLai` giữ dấu: âm = Tour Đảo cần trả lại đối tác. Đơn đã «Hoàn thành» chỉ có mặt khi còn nợ (chủ 26/12/2026). Đơn đang ở Thùng rác KHÔNG có trong thẻ (số tính
 * từ đơn đi theo đơn — ADR-0165 Đ2, ADR-0238 Đ4). `hanTra` (ISO UTC) chỉ đơn Trả sau đã có hạn; `quaHan` = đã HẾT ÂN HẠN còn nợ (cùng hàm `quaHan` của màn Hạn mức trả sau —
 * đơn Thanh toán ngay không bao giờ «quá hạn»). `choXacNhan` = phần «Công nợ còn lại» đang chờ Kế toán xác nhận: khoản nộp của đối tác, khoản «Công ty thu» chờ đối chiếu và tiền mặt nhân viên thu hộ (ADR-0287), không vượt số còn lại.
 * `nguoiDoiTacGiu` = tiền khách người của đối tác đang giữ, chưa nộp về Công ty; chỉ có khi khác 0, KHÔNG kèm tên hay mã người giữ.
 * `daTraLai` = «Tour Đảo đã trả lại đối tác», chỉ có khi khác 0 (đơn theo cách ghi sổ mới sau bước chốt, ADR-0283 Đ7; đơn cách cũ đã có «Công ty trả», ADR-0290): Công nợ còn lại = Tổng − Đã thu + số này.
 * `thieuMuc`: có dòng dịch vụ chưa có mức hoa hồng, dòng đó tính theo giá bán lẻ.
 */
export interface DoiTacNoDonDto {
  orderId: string; maDon: string; ngayDi: string | null;
  tong: number; daThu: number; conLai: number; daTraLai?: number;
  traSau: boolean; hanTra: string | null; quaHan: boolean; choXacNhan: number; nguoiDoiTacGiu?: number; thieuMuc: boolean;
}
/**
 * Một bên đặt của thẻ «Đối tác nợ»: `no` = cộng «Công nợ còn lại» các đơn DƯƠNG; `canTraLai` = cộng phần các đơn ÂM, đứng riêng — không tự trừ giữa các đơn (đặc tả ví dụ 4).
 * `traSau` + `thanhToanNgay` = `no`; `quaHan` nằm trong `traSau`. `ngayDiGanNhat` = ngày đi sớm nhất trong các đơn còn nợ chưa đi của hàng (mọi đơn còn nợ đều đã đi: ngày đi muộn nhất; không có: null). Mọi số do máy chủ cộng; trang chỉ định dạng, lọc, đếm.
 */
export interface DoiTacNoHangDto {
  partyId: string; ten: string; soDon: number;
  no: number; canTraLai: number; traSau: number; thanhToanNgay: number; quaHan: number; choXacNhan: number; nguoiDoiTacGiu: number;
  ngayDiGanNhat: string | null; don: DoiTacNoDonDto[];
}
/**
 * GET /api/ledger/doi-tac-no — ô `ledger.view` không ngữ cảnh (Kế toán, Quản trị hệ thống); tài khoản giữ quyền Đối tác (kể cả lai) 403. `doiTac` đã xếp theo thứ tự mặc định
 * (có đơn quá hạn trước, rồi ngày đi gần nhất, rồi số nợ lớn). Bốn ô `tong` CHỈ cộng `doiTac`; bên đặt chỉ mang loại «Khách lẻ» nằm riêng ở `khachLe` với tổng riêng.
 */
export interface DoiTacNoResponse {
  tong: DoiTacNoTongDto;
  doiTac: DoiTacNoHangDto[];
  khachLe: { no: number; tong: DoiTacNoTongDto; hang: DoiTacNoHangDto[] };
}
/** Bốn ô tổng của thẻ «Đối tác nợ». `cho` = phần của từng ô nợ đang chờ Kế toán xác nhận (nằm TRONG số của ô, không cộng thêm). */
export interface DoiTacNoTongDto {
  quaHan: number; traSauTrongHan: number; thanhToanNgay: number; canTraLai: number;
  cho: { quaHan: number; traSauTrongHan: number; thanhToanNgay: number };
}

/**
 * Một đơn của mục «Công nợ với Tour Đảo» ở trang «Của tôi» của đối tác (đặc tả docs/superpowers/specs/2026-12-24-doi-tac-xem-tong-phai-tra.md). `conLai` = Công nợ còn lại của Phiếu, GIỮ
 * DẤU, luôn khác 0: dương = bạn còn phải trả Tour Đảo, âm = Tour Đảo cần trả lại bạn. `hanTra` (ISO UTC) chỉ đơn Trả sau đã có hạn; `quaHan`, `choXacNhan`: cùng nghĩa với `DoiTacNoDonDto`.
 * `nguoiDoiTacGiu`: chỉ gửi cho NGƯỜI QUẢN LÝ của tổ chức, chỉ khi khác 0, không kèm tên; thành viên không bao giờ nhận (có thể là tiền người khác giữ).
 */
export interface CongNoCuaToiDonDto {
  orderId: string; maDon: string; ngayDi: string | null; traSau: boolean; hanTra: string | null; quaHan: boolean; conLai: number; choXacNhan: number; nguoiDoiTacGiu?: number;
  /** Đơn Trả sau đã qua hạn trả, còn trong ân hạn (chưa tính là `quaHan`): `hetLuc` = mốc hết ân hạn, ISO UTC. Chỉ có khi đang ân hạn. */
  anHan?: { hetLuc: string | null };
}
/**
 * Một nhóm của mục, MỘT tổng riêng, không cộng chung với nhóm khác; mọi số máy chủ cộng bằng hàm gom của thẻ «Đối tác nợ», trình duyệt chỉ vẽ. "CUA_TOI" = đơn đứng tên chính hồ sơ của
 * phiên; "TO_CHUC" = đơn đứng tên một tổ chức người xem ĐANG gắn (`tenToChuc`), `chiDonToiLap` = người xem là thành viên nên chỉ gồm đơn họ lập. `phaiTra` = cộng các đơn DƯƠNG (`quaHan`,
 * `choXacNhan` nằm trong số này); `canTraLai` = cộng độ lớn các đơn ÂM, đứng riêng, KHÔNG trừ vào `phaiTra`. `don` đã xếp: quá hạn trước, rồi ngày đi sớm trước, rồi số lớn trước.
 */
export interface CongNoCuaToiNhomDto {
  loai: "CUA_TOI" | "TO_CHUC"; tenToChuc: string | null; chiDonToiLap: boolean;
  phaiTra: number; quaHan: number; choXacNhan: number; canTraLai: number; don: CongNoCuaToiDonDto[];
}
/**
 * `GET /api/cong-no/cua-toi` — cổng `orders`; chỉ tài khoản «đối tác thuần» (`apCongTacAnKhach`) giữ ô `credit.own.view`, người khác 403. Hồ sơ lấy từ PHIÊN, route không đọc tham số nào.
 * Phạm vi = đúng những đơn người xem mở được Phiếu công nợ. Không bao giờ có hạn mức (ADR-0198 Đ1). Đơn trong Thùng rác không có mặt (chủ 25/12/2026 «Không tính»).
 */
export interface CongNoCuaToiResponse { nhom: CongNoCuaToiNhomDto[] }

/**
 * Điều chỉnh công nợ CẦN NGƯỜI THỨ HAI DUYỆT (ADR-0115 đợt 1; migration 0094). `POST /api/ledger/adjustments` lệnh `dieu_chinh` không đổi số dư ngay: trả 201
 * `TaoYeuCauDieuChinhResponse` (yêu cầu CHỜ DUYỆT). Trạng thái tính LÚC ĐỌC: `het_han` = quá 7 ngày kể từ lúc tạo mà chưa có quyết định (không bao giờ tự duyệt).
 * `huong` = hướng đánh giá lúc tạo (tăng nợ tính vào trần cộng dồn; giảm nợ không đổi dấu). Không SĐT / email / MST; tên hai bên là tên hồ sơ.
 */
export type TrangThaiYeuCauDieuChinh = "cho_duyet" | "da_duyet" | "tu_choi" | "da_rut" | "het_han";
export interface YeuCauDieuChinhDto {
  id: string;
  orderId: string;
  maDon: string | null;
  benNo: string;
  benDuocNo: string;
  soTien: number;
  /** Sổ đại lý đợt 2 (Task 6): thêm ba loại dòng thương mại — điều chỉnh cho đơn đã «Đã giao» (bổ sung giá vốn, ví dụ D-3). */
  loaiDong: "HELD" | "SETTLEMENT" | "REFUND" | "HOA_HONG" | "GIAM_GIA_BEN_DAT" | "GIA_VON" | "MUA_GIA_DAI_LY" | "THU_HO";
  loaiDongNhan: string;
  ngayPhatSinh: string;
  lyDo: string;
  huong: "tang" | "giam";
  taoLuc: string;
  /** Mốc hết hạn (ISO) = lúc tạo + 7 ngày. */
  hetHanLuc: string;
  nguoiTao: string;
  trangThai: TrangThaiYeuCauDieuChinh;
  quyetLuc: string | null;
  nguoiQuyet: string | null;
  /** Lý do người duyệt từ chối (bắt buộc khi từ chối); null với các trạng thái khác. */
  lyDoQuyet: string | null;
  laCuaToi: boolean;
  coTheDuyet: boolean;
  coTheTuChoi: boolean;
  coTheRut: boolean;
  /** «Đơn đã xoá» khi đơn đang ở Thùng rác (ADR-0165 Đ3: yêu cầu giữ nguyên, duyệt / từ chối vẫn chạy). */
  nhanDon?: string;
}
/** `GET /api/ledger/adjustment-requests`: `xemDayDu` = người xem thấy cả yêu cầu đã quyết (Kế toán, Toàn quyền — ô `ledger.view`); Quản trị chỉ thấy yêu cầu CHỜ DUYỆT. */
export interface YeuCauDieuChinhListResponse {
  yeuCau: YeuCauDieuChinhDto[];
  /** Số yêu cầu chờ duyệt mà CHÍNH người xem duyệt được (còn hạn, không phải của mình) — nguồn thật của huy hiệu đếm. */
  choDuyetChoToi: number;
  xemDayDu: boolean;
  coTheTao: boolean;
}
export interface TaoYeuCauDieuChinhResponse {
  ok: true;
  choDuyet: true;
  yeuCauId: string;
}

/**
 * `GET /api/ledger/ky` và thân `201` của `POST /api/ledger/ky/:period/khoa` (khoá sổ tháng — ADR-0080 D1; Kế toán, Toàn quyền). `keTiep` = tháng khoá được kế tiếp (null = hết
 * tháng đã qua để khoá); `bangKiem` = bảng kiểm của tháng đó trước khi bấm khoá (null khi `keTiep` null): khoản thu chờ đối chiếu (`choXacNhanCongTy` — tên cũ; từ sổ đại lý đợt 2 gồm cả khoản khách trả bên kia BOOKER / SUPPLIER chờ «Bên kia đã nhận», nhãn giao diện «Khoản thu chờ đối chiếu»), khoản thu chưa rõ người thu
 * (chỉ mã đơn, số tiền, ngày — không SĐT, không mã giao dịch) và số dư mỗi bên với công ty tính đến cuối tháng. `coTheKhoa` = người xem có ô khoá VÀ còn tháng để khoá.
 */
export interface KySoResponse {
  daKhoa: string[];
  keTiep: string | null;
  coTheKhoa: boolean;
  bangKiem: {
    thang: string;
    /** `nhanDon` («Đơn đã xoá»): đơn của dòng đang ở Thùng rác — bảng kiểm không đổi số (ADR-0165 Đ2). */
    choXacNhanCongTy: { orderCode: string | null; amount: number; ngay: string; nhanDon?: string }[];
    chuaRoNguoiThu: { orderCode: string | null; amount: number; ngay: string; nhanDon?: string }[];
    /** ADR-0283 Đ11: `soDu` không gồm đơn luật sổ mới của phía đối tác; phần đó tách ba số (chỉ có khi khác 0). Đơn luật cũ: chỉ `soDu` như trước. */
    soDuCuoiThang: { ten: string; soDu: number; khoanPhanDinh?: number; nopTruoc?: number; noTheoSo?: number; congTyNo?: number }[];
  } | null;
}

// ---- Biên nhận (module receipt — ADR-0024 đ1, ADR-0026 đ11) -------------------------------------------------------------------------------------
// DANH SÁCH TRẮNG: máy chủ dựng TỪNG trường dưới đây từ dữ liệu của orders / billing / company — KHÔNG trải đối tượng nguồn. KHÔNG BAO GIỜ có: a%, giá vốn,
// giá danh mục, chiết khấu, hoa hồng, công nợ, tên người thu, hình thức thu, ghi chú nội bộ, mã danh mục, id. Thêm trường = sửa bài
// src/modules/receipt/bien-nhan.test.ts (danh sách khoá + số lạ 480.017).
export interface ReceiptLineDto {
  description: string;
  detail: string | null;
  quantity: number;
  /** Đơn giá BÁN LẺ trên đơn (máy chủ tính). */
  unitPrice: number;
  lineTotal: number;
  /**
   * Dòng TRỌN GÓI của biên nhận khách lẻ khi phí đưa đón gộp vào giá (ADR-0218 Đ3.3): `soKhach` = số khách tính tiền; dòng KHÔNG in đơn giá (`unitPrice` = 0 không có nghĩa), `lineTotal` = tiền dịch vụ + phí.
   * Chỉ có ở biên nhận mẫu nội bộ khi công tắc «Hiện riêng phí đưa đón trên biên nhận khách lẻ» tắt.
   */
  tronGoi?: { soKhach: number };
}
/** Mẫu in biên nhận do MÁY CHỦ quyết (HD-02-DT): «noi_bo» hay «doi_tac» (đơn của Đối tác — bên đặt là đối tác hoặc người lập là Đối tác thuần). */
export type MauBienNhan = "noi_bo" | "doi_tac";
/** Một dòng phí đưa đón trên biên nhận (Đợt C) — xem `ReceiptDto.phiDuaDon`. */
export interface ReceiptPhiDto {
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}
export interface ReceiptServiceDto {
  name: string;
  /** Đơn vị (để in số khách "2 người lớn" hay "N khách"); "manual" = nhập tay. */
  unit: string;
  pax: PaxCounts;
  departDate: string | null;
  departTime: string | null;
  pickupTime: string | null;
  pickupPlace: string | null;
  checkinDate: string | null;
  checkinTime: string | null;
  checkinPlace: string | null;
  /** Máy chủ so đơn giá với giá danh mục rồi chỉ gửi CỜ này (đúng = có dòng khác giá công bố hoặc không có giá danh mục); không mang số giá danh mục. */
  giaKhacCongBo: boolean;
  items: ReceiptLineDto[];
}
export interface ReceiptDto {
  /** Mẫu in do máy chủ quyết (`mauBienNhan`); giao diện chỉ đọc, không tự suy. */
  mau: MauBienNhan;
  company: CompanyDto;
  orderCode: string;
  /** Khoá (chọn màu huy hiệu) + nhãn tiếng Việt (`trangThaiHienThi`). */
  status: { khoa: "draft" | "confirmed" | "cancelled" | "delivered" | "completed"; nhan: string };
  createdAt: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  customerNote: string | null;
  services: ReceiptServiceDto[];
  /**
   * ADR-0254 Đ3: «Dòng thương hiệu», «Khẩu hiệu» của điểm đến CỦA ĐƠN (orders đọc qua `v_loc_destination`; ô trống ⇒ của điểm đến mặc định). Chỉ đầu ảnh mẫu đối tác
   * (HD-02-DT) in hai câu này; mẫu nội bộ / khách lẻ không đọc. Chuỗi rỗng = cả điểm đến mặc định cũng để trống (bộ dựng không in dòng trống).
   */
  thuongHieu: string;
  khauHieu: string;
  /**
   * Phí đưa đón (Đợt C, Task 5; ADR-0147 Đ3, ADR-0203 ĐB3; sổ vàng SV-PD-01): mỗi dòng phí ĐÃ LƯU trên đơn một dòng (đơn đã sửa số khách: số lượng / thành tiền hiện hành) — kể cả chặng đã
   * đóng sau xác nhận. Danh sách trắng: mô tả («Phí đưa đón — chiều đi/về, <khu vực>»), số lượng, đơn giá, thành tiền; không mã mức, cấp, vùng. Dòng 0 đồng in chữ «Miễn phí».
   * Rỗng = đơn không phí (hoặc máy chủ cũ). `subtotal` đã gồm các dòng này.
   */
  phiDuaDon?: ReceiptPhiDto[];
  /** Dòng phí còn là số «dự kiến» (đơn NHÁP — phí chưa chụp, tính lại lúc xác nhận; chủ 15/11 câu 3). Chữ «dự kiến» trên ảnh do Task 6 đặt; máy chủ chỉ báo cờ. Vắng = máy chủ cũ. */
  phiDuKien?: boolean;
  /**
   * ADR-0218 Đ3.3: biên nhận khách lẻ gộp phí vào giá thì dịch vụ do NHÀ CUNG CẤP KHÁC bán không được cộng phí đưa đón (tiền của Tour Đảo) — mỗi dịch vụ ấy một dòng «<Tên dịch vụ> — đưa đón» ở phần Tour Đảo.
   * Chỉ có khi đang gộp và có dịch vụ như vậy; `phiDuaDon` khi đó rỗng. Danh sách trắng: mô tả + thành tiền.
   */
  dongDuaDonTourDao?: { description: string; lineTotal: number }[];
  subtotal: number;
  /** Giảm giá IN TRÊN BIÊN NHẬN = giảm giá hiệu lực (`OrderDto.giamGiaHieuLuc`, ADR-0109 QĐ4); bằng giảm giá đã lưu trừ khi tạm tính hiện hành nhỏ hơn. subtotal − discount = total. */
  discount: number;
  total: number;
  /** ADR-0116: số giảm sau khi giao (chỉ có khi > 0); `total` − `giamTru` − `daTra` = `conLai`. */
  giamTru?: number;
  /** Đã trả trước (billing `conLai` — một hàm). */
  daTra: number;
  /** Còn lại (≥ 0). Đơn có `tienKhach`: «Phải thu» = còn lại trừ số khách đã trả nơi bán. */
  conLai: number;
  /**
   * ADR-0284 Đ5: CHỈ có ở biên nhận đơn của đối tác theo luật sổ mới (vắng = giấy như trước). Danh sách trắng thêm đúng hai con số: `daTraNoiBan` = số khách đã trả phía đối tác, do nơi bán tự
   * ghi; `canThuCheckin` = số hướng dẫn viên cần thu lúc check-in (0 = không in dòng). `coQuay` chỉ chọn nhãn của dòng `daTra` («… và tại quầy»); `coTraTourDao` = khách có trả cho chính Tour Đảo,
   * không chỉ tại quầy (thông báo huỷ chỉ nói «không hoàn lại» về khoản đó). Không giá đại lý, hoa hồng, số đối tác nợ.
   */
  tienKhach?: { daTraNoiBan: number; canThuCheckin: number; coQuay: boolean; coTraTourDao: boolean };
  /**
   * ADR-0089 đ9a: tiền của ĐƠN HUỶ cho "thông báo huỷ" (null với đơn không huỷ) — danh sách trắng, chỉ số + nhóm + hạn. `daTra` = khách đã trả (đã xác nhận),
   * `dangDoiChieu` = khoản khai chuyển khoản chưa xác nhận, `hoanTruocHuy` = đã trả lại khách trước khi huỷ (chủ 28/10), `daDuyet` / `daChi` / `daChuyen` theo khoản
   * duyệt, `han` = hạn hoàn cọc (chỉ nhóm khách huỷ hứa ngày).
   */
  huy: { nhom: "KHACH_HUY" | "CONG_TY_HUY" | "LAP_LAI" | "CHUA_KET_LUAN"; daTra: number; dangDoiChieu: number; hoanTruocHuy: number; daDuyet: number; daChi: number; daChuyen: number; daDuyetChuyen: number; han: string } | null;
  /**
   * Sổ đại lý đợt 2 (ADR-0078 điều 10; đặc tả P5): các phần của biên nhận, MỖI NGƯỜI BÁN một phần — phần Tour Đảo đứng đầu, rồi nhà cung cấp theo thứ tự dịch vụ.
   * Đơn chỉ một người bán ⇒ một phần; đơn huỷ ⇒ mảng rỗng (biên nhận huỷ đọc `huy`). Danh sách trắng KHÔNG đổi: không a%, giá vốn, hoa hồng, tên người thu, hình thức.
   * Luật chia (`chiaPhanBienNhan`, module receipt): xem `ReceiptPhanDto`. Σ `tong` = `total`; Σ `daTra` = `daTra`; Σ `conLai` = `conLai`.
   */
  phan: ReceiptPhanDto[];
}
/**
 * Một phần của biên nhận (sổ đại lý đợt 2, Task 8). `nguoiBan` = tên người bán (Tour Đảo: tên pháp lý công ty chủ); `vaiTourDao` = vai của Tour Đảo trong phần này
 * («nguoi_ban» khi Tour Đảo bán; «doi_tac_dat_ve» khi nhà cung cấp bán, Tour Đảo là đối tác đặt vé); `dichVu` = tên các dịch vụ của phần; `tong` = số khách phải trả
 * cho phần này SAU giảm giá; `giamGia` = phần giảm giá đã trừ vào phần này (giảm giá trừ vào phần Tour Đảo trước — Ruling R-81 sổ thi công); `daTra` = đã trả cho
 * phần này theo «thu cho ai» của khoản thu (không chọn ⇒ phần Tour Đảo); `conLai` ≥ 0; `traTaiQuay` = còn lại trả tại quầy người bán (phần nhà cung cấp).
 */
export interface ReceiptPhanDto {
  nguoiBan: string;
  vaiTourDao: "nguoi_ban" | "doi_tac_dat_ve";
  dichVu: string[];
  tong: number;
  giamGia: number;
  /** ADR-0116: phần giảm sau khi giao trừ vào phần này (chỉ có khi > 0); `tong` đã trừ. */
  giamTru?: number;
  daTra: number;
  conLai: number;
  traTaiQuay: boolean;
}
export interface ReceiptResponse { receipt: ReceiptDto }

/** Một ngân hàng trong danh sách chọn (ADR-0108 đ2). */
export interface NganHangDto {
  ma: string;
  ten: string;
}
/** Tài khoản nhận tiền đang mở của công ty chủ — CHỈ người giữ ô `company.legal.write` đọc được (route có kiểm). */
export interface TaiKhoanNhanTienDto {
  id: string;
  maNganHang: string;
  nganHang: string;
  soTaiKhoan: string;
  chuTaiKhoan: string;
  tuLuc: string;
}
/** `GET|PUT /api/parties/:id/tai-khoan-nhan-tien`. */
export interface TaiKhoanNhanTienResponse {
  hienTai: TaiKhoanNhanTienDto | null;
  nganHang: NganHangDto[];
}
/** Thân `PUT /api/parties/:id/tai-khoan-nhan-tien`. `truocDo` = id dòng đang mở mà người sửa đã thấy (null = chưa có). */
export interface TaiKhoanNhanTienInput {
  maNganHang: string;
  soTaiKhoan: string;
  chuTaiKhoan: string;
  truocDo: string | null;
}

/**
 * `GET /api/orders/:id/qr-thanh-toan` (ADR-0108 đ3; đặc tả QR §4.2, §7). DANH SÁCH TRẮNG: chuỗi VietQR + đúng các dòng in dưới mã. KHÔNG hoa hồng, giá vốn,
 * nợ nội bộ, tên người thu (Hiến chương 4.4). Thêm trường = sửa bài khoá khoá ở src/modules/receipt/qr-thanh-toan.test.ts.
 */
export interface QrThanhToanDto {
  payload: string;
  soTien: number;
  conLai: number;
  maDon: string;
  noiDung: string;
  congTy: string;
  nganHang: string;
  soTaiKhoan: string;
  chuTaiKhoan: string;
}
export interface QrThanhToanResponse {
  qr: QrThanhToanDto;
}
/**
 * ADR-0182 Đ2 mục 2: `GET /api/orders/:id/cong-no-dai-ly` — phiếu công nợ với Tour Đảo của MỘT đơn đại lý đã xác nhận. Mọi số do phần nghiệp vụ «Công nợ đại lý» của máy chủ tính;
 * route không nhận số nào từ trình duyệt. `dong` chỉ giá đại lý từng dịch vụ (không hoa hồng, không tỷ lệ); `thieuMuc` = dòng thiếu mức, tính theo giá bán lẻ (Đ1 mục 3).
 * `conLai` âm = Tour Đảo nợ đại lý. `qr` chỉ khi `conLai` > 0 và công ty đã cài tài khoản nhận tiền (khi đó `ghiChuQr` nói lý do vắng QR). `hanTra` (ISO UTC) chỉ đơn Trả sau.
 */
export interface PhieuCongNoDto {
  maDon: string;
  /** `mienPhi` (Đợt C, ADR-0203 ĐB3): dòng phí đưa đón mức 0 đồng — giao diện ghi «Miễn phí» thay số; dòng dịch vụ luôn false. Dòng phí: mỗi chặng một dòng, tên như biên nhận. */
  dong: { ten: string; giaDaiLy: number; thieuMuc: boolean; mienPhi: boolean }[];
  tong: number;
  daThu: number;
  /** Tour Đảo đã trả lại đối tác, chỉ có khi khác 0 — đơn theo luật sổ mới đã qua bước «Đối tác đã trả đủ» (ADR-0283 Đ7), đơn cách cũ đã có «Công ty trả» (ADR-0290). Khi đó `conLai` = `tong` − `daThu` + số này. */
  daTraLai?: number;
  conLai: number;
  hanTra: string | null;
  qr: QrThanhToanDto | null;
  ghiChuQr: string | null;
  /** ADR-0182 phần B: phần khoản nộp của phiếu. Vắng khi máy chủ cũ. */
  nop?: PhieuNopDto;
}
/**
 * ADR-0182 phần B (Đ2 mục 4–11). `tran` = số còn được nộp = số trên QR (Công nợ còn lại − khoản nộp chờ − khoản «Công ty thu» chờ). `ghiDuoc`: người xem bấm được «Đã chuyển tiền»
 * (vị từ «đơn có phiếu» + ô `dai-ly.nop.ghi`, không có khoản chờ, trần > 0). `khachDaTra`: X của dòng «Khách đã trả bạn X ₫» — chỉ khi `ghiDuoc`, trình duyệt gửi lại nguyên số này.
 * `xacNhanDuoc`: người xem giữ ô `dai-ly.nop.xac-nhan`. `khoan`: chỉ khi người xem giữ ô `dai-ly.nop.xem` (rỗng nếu không).
 */
export interface PhieuNopDto {
  nopCho: number;
  congTyCho: number;
  /** ADR-0287: tiền mặt nhân viên Tour Đảo đã thu, chờ Kế toán xác nhận — chưa vào Đã thu, đã trừ khỏi `tran`. Vắng khi bằng 0 (mọi đơn luật cũ). */
  nhanVienCho?: number;
  tran: number;
  ghiDuoc: boolean;
  /** ADR-0246 Đ2, Đ3: người xem ghi thay được (`lamThayBenDat`, không có khoản chờ, trần > 0) — form dùng nút «Ghi đối tác đã chuyển tiền» và gửi tới `…/khoan-nop-thay`. `khachDaTra` có giá trị khi `ghiDuoc || ghiThay`. */
  ghiThay: boolean;
  khachDaTra: number | null;
  /** ADR-0286: đơn đi luật công nợ — nộp một phần thì form gửi 0 thay `khachDaTra` (`khaiKhachDaTra`). */
  theoCongNo: boolean;
  xacNhanDuoc: boolean;
  khoan: KhoanNopDto[];
}
/** Một khoản nộp của đại lý. `bienLai`: trạng thái ảnh (khuôn ADR-0196 Đ10). `laNguoiGhi`: người xem chính là người ghi (giao diện ẩn nút xác nhận — máy chủ vẫn chặn). */
export interface KhoanNopDto {
  id: string;
  soTien: number;
  ngayChuyen: string;
  trangThai: "PENDING" | "CONFIRMED" | "REJECTED";
  lyDoTuChoi: string | null;
  ghiLuc: string;
  quyetLuc: string | null;
  bienLai: "CO" | "CHUA_TAI_XONG" | "DA_GO" | "CHUA_CO";
  laNguoiGhi: boolean;
  /** ADR-0246 Đ4: số «Khách đã trả đối tác» còn là lời khai, ghi KÈM khoản nộp này và sẽ được xác nhận cùng nó; null = không có (khoản đã quyết, khoản kèm đã giữ hộ ngay, hoặc không ghi kèm). */
  khachDaTraKem: number | null;
  /** Chỉ đúng với người giữ ô xác nhận và khoản còn chờ: ảnh biên lai trùng ảnh của một khoản nộp / khoản thu khác. Cảnh báo, không chặn. Băm ảnh không bao giờ ra ngoài. */
  bienLaiTrung?: boolean;
  /** Đơn theo luật sổ mới (lời chủ 25/12/2026): phần khoản nộp còn chờ này vượt Công nợ còn lại lúc đọc. Chỉ có khi > 0 và người xem giữ ô xác nhận; màn nói rõ rồi gửi lại ở `vuotDaXem`. */
  vuotCongNo?: number;
  /** Đi cùng `vuotCongNo`: Công nợ còn lại lúc đọc (âm = Tour Đảo đang nợ lại sẵn) — để màn nói đúng câu (`cauVuotCongNo`). */
  congNoLucDoc?: number;
}
/** Thân `POST /api/orders/:id/khoan-nop/:nopId/xac-nhan` (kiểm toán 14/11): `vuotDaXem` = số vượt người bấm đã thấy (đơn theo luật sổ mới; khác số lúc ghi ⇒ 409 `nop_vuot_chua_xem`); mã giao dịch + số thực chuyển theo sao kê BẮT BUỘC; `boQuaTrung` khi gửi lại sau cảnh báo cùng mã khác đơn. */
export interface XacNhanKhoanNopRequest { maGiaoDich: string; soThucChuyen: number; boQuaTrung?: { ma: string; lyDo: string }[]; vuotDaXem?: number }
/** Thân `POST /api/orders/:id/khoan-nop` (ADR-0182 Đ2 mục 4). `khachDaTra` = số X máy chủ đã gửi ở phiếu (đơn theo luật sổ mới: luôn 0, gửi số khác bị từ chối — ADR-0283 Đ3); `bienLai` BẮT BUỘC (base64, khuôn ADR-0196). */
export interface KhoanNopRequest { soTien: number; ngayChuyen: string; khachDaTra: number; bienLai: { noiDung: string } }
/** `GET /api/ledger/khoan-nop-cho` (Kế toán, Quản trị, Toàn quyền): khoản nộp đang chờ; `coCongTyCho` = đơn còn khoản «Công ty thu» chờ đối chiếu (Đ2 mục 4 — hiện cạnh nhau). */
export interface KhoanNopChoResponse {
  /** `nhanDon` («Đơn đã xoá»): đơn đang ở Thùng rác — khoản nộp giữ nguyên, Kế toán vẫn xác nhận / từ chối được (ADR-0165 Đ3). */
  /** `khachDaTraKem` (ADR-0246 Đ4): như `KhoanNopDto.khachDaTraKem`. */
  ds: { id: string; orderId: string; maDon: string; daiLy: string; soTien: number; ngayChuyen: string; ghiLuc: string; coCongTyCho: boolean; khachDaTraKem: number | null; nhanDon?: string }[];
}
export interface PhieuCongNoResponse {
  phieu: PhieuCongNoDto;
}
/** `GET /api/orders/:id/qr-thanh-toan` của đơn mang dấu «Khách của đối tác trả cho Công ty» = Tắt (ADR-0178 Đ1 mục 2): không có QR vào tài khoản công ty. Đơn khác giữ `QrThanhToanResponse`. */
export interface QrKhongCoResponse {
  coQr: false;
}

// ---- Trợ lý Hỗ trợ (ADR-0066, module tro-ly) ----
/** Thân `POST /api/tro-ly/hoi`. Máy chủ che SĐT / email / số giấy tờ và cắt 500 ký tự trước khi gửi đi. `cuocTroChuyen` (ADR-0073 Đ4): mã ngẫu nhiên khung sinh —
 *  máy chủ tự lấy ≤ 3 lượt trước của CHÍNH người hỏi cùng mã; trình duyệt KHÔNG gửi nội dung lượt trước. Sai dạng ⇒ 400; thiếu / null ⇒ không nhớ. */
export interface TroLyHoiRequest { cauHoi: string; cuocTroChuyen?: string | null }
/** Phản hồi 200 của `POST /api/tro-ly/hoi`: câu trả lời (chữ thường) + tên các mục hướng dẫn đã dùng. Lỗi: 503 `tro_ly_chua_bat`, 429 `tro_ly_het_tran_ngay` /
 *  `tro_ly_het_tran_thang`, 502 `tro_ly_loi` — `error.message` là câu tiếng Việt hiện thẳng cho người dùng. */
export interface TroLyHoiResponse { traLoi: string; nguon: string[] }
/**
 * `GET`/`POST /api/tro-ly/cai-dat` (chỉ Toàn quyền — ô settings.ops; ADR-0069 điều 1, 2, 3, 6). `coKhoa`: máy chủ đã có khoá OpenAI chưa; `khoaCuoi`: TỐI ĐA
 * 4 ký tự cuối của khoá (null khi chưa có hoặc khoá ngắn) — không bao giờ trả đủ khoá. `vai`: công tắc hiện hành của 9 mã quyền. `theoVai`: tháng này, đọc
 * từ lịch sử hỏi đáp (một câu của tài khoản nhiều quyền tính cho mỗi quyền của nó). `soLuotThuThang`: số lượt Thử key / ô thử tháng này (ADR-0073 T6) —
 * không nằm trong soCauThang, soCauHomNay; chiPhiThangUsd GỒM chúng.
 */
export interface TroLyCaiDatResponse {
  bat: boolean; tranThangUsd: number; tranNgay: number; coKhoa: boolean; khoaCuoi: string | null; thang: string; chiPhiThangUsd: number; soCauThang: number;
  soCauHomNay: number; soLuotThuThang: number; vai: Record<PermissionCode, boolean>; theoVai: { vai: PermissionCode; soCau: number; chiPhiUsd: number }[];
}
export interface TroLyCaiDatRequest { bat: boolean; tranThangUsd: number; tranNgay: number }

/** ADR-0060: một dòng dấu "đã nhập phần mềm kế toán" (bảng chỉ-thêm). `nguoiBam` = tên hiển thị (không SĐT). */
export interface NhapKeToanDongDto { id: string; daNhap: boolean; soHoaDon: string | null; lyDo: string | null; luc: string; nguoiBam: string | null }
/**
 * `GET /api/orders/:id/nhap-ke-toan` (ADR-0060 điều 4). `hienTai` null = chưa từng đánh dấu. `truocDo` (A-7): các dòng TRƯỚC dòng hiện tại, mới nhất trước —
 * CHỈ có cho người giữ ô `accounting.entry.mark`, còn lại null. `coTheGhi` = có ô ghi; `donDaXacNhan` = đánh dấu được lúc này (đơn đã xác nhận).
 */
export interface NhapKeToanResponse { hienTai: NhapKeToanDongDto | null; truocDo: NhapKeToanDongDto[] | null; coTheGhi: boolean; donDaXacNhan: boolean }
/** Thân `POST /api/orders/:id/nhap-ke-toan`: `truocDo` = id dòng hiện tại người dùng đang thấy (null = chưa có dòng) — khoá lạc quan. */
export interface NhapKeToanInput { daNhap: boolean; soHoaDon?: string | null; lyDo?: string | null; truocDo: string | null }
/** `GET /api/tro-ly/khung` (mọi tài khoản đăng nhập): có được dùng trợ lý không (ADR-0069 điều 3 — giao diện ẩn nút) + câu chào, câu hỏi mẫu (điều 4). */
/** ADR-0084 Đ5: `goi` / `xung` = cách gọi / cách xưng ĐÃ TÍNH ở máy chủ của người đăng nhập (vd "anh Vũ" / "em"; chưa ghi giới tính ⇒ "bạn" / "mình") —
 * khung thay `{ten}` trong câu chào bằng `goi`. KHÔNG trả giới tính thô. */
export interface TroLyKhungResponse { duocDung: boolean; cauChao: string; cauHoiMau: string[]; goi: string; xung: string }
/** `POST /api/tro-ly/vai` (Toàn quyền): đủ 9 mã quyền. Trả lại `TroLyCaiDatResponse`. */
export interface TroLyVaiRequest { vai: Record<PermissionCode, boolean> }
/** Lời dặn (ADR-0069 điều 4). `POST /api/tro-ly/loi-dan` nhận đúng dạng này; "quay lại bản cũ" = gửi lại nội dung của bản cũ. */
export interface TroLyLoiDan { cauChao: string; giong: string; loiDanThem: string; cauHoiMau: string[] }
export interface TroLyLoiDanResponse { hienHanh: TroLyLoiDan; cacBan: (TroLyLoiDan & { id: string; luc: string; nguoi: string | null })[] }
/** Đoạn ngữ cảnh bổ sung. `POST /api/tro-ly/ngu-canh` thêm đoạn; `PUT /api/tro-ly/ngu-canh/:id` sửa / bật / tắt (= bản mới). */
export interface TroLyNguCanhRequest { tieuDe: string; noiDung: string; bat: boolean }
export interface TroLyNguCanhResponse { doan: { doanId: string; tieuDe: string; noiDung: string; bat: boolean; luc: string }[] }
/** `GET /api/tro-ly/lich-su?tu=&den=&nguoi=&vai=&q=&trang=` (Toàn quyền). Câu hỏi là bản ĐÃ CHE. `vai` là nhãn tiếng Việt. */
export interface TroLyLichSuResponse {
  dong: { id: string; nguoi: string; vai: string[]; cauHoi: string; traLoi: string; nguon: string[]; chiPhiUsd: number; ketQua: string; luc: string }[];
  coThem: boolean;
  nguoi: { staffId: string; ten: string }[];
}
/** `POST /api/tro-ly/thu-khoa` (Toàn quyền): kết quả lời thường. */
export interface TroLyThuKhoaResponse { ma: "duoc" | "sai_khoa" | "het_tien" | "gioi_han" | "mau_tu_choi" | "loi_mang" | "loi_khac" | "chua_dat"; cau: string }
/** ADR-0073: một mẫu của danh sách đóng. `gia` = micro-USD cho 1 triệu token; `mucSuyNghi` có nhãn tiếng Việt; `uocMotCauUsd` = ước tính thô một câu với số token ra của bộ não hiện hành. */
export interface TroLyMauDto { ma: string; ten: string; gia: { vao: number; vaoDem: number; ra: number }; mucSuyNghi: { ma: string; nhan: string }[]; ngayTraGia: string; uocMotCauUsd: number }
/** Bộ não (ADR-0073 Đ1, Đ2) — thân `PUT /api/tro-ly/bo-nao` và `boNao` của `POST /api/tro-ly/thu`. */
export interface TroLyBoNao { mau: string; mucSuyNghi: string; doDai: string; tokenRaToiDa: number; loiNhac: string }
/** `GET`/`PUT /api/tro-ly/bo-nao` (Toàn quyền). `macDinh` = chưa có bản nào hoặc lời nhắc đang đúng bản mặc định. */
export interface TroLyBoNaoResponse {
  hienHanh: TroLyBoNao; macDinh: boolean; loiNhacMacDinh: string; danhSachMau: TroLyMauDto[]; doDai: { ma: string; nhan: string }[]; ghiChuUocTinh: string;
}
/** `GET /api/tro-ly/bo-nao/lich-su` (Toàn quyền): 30 bản mới nhất; `phanDoi` = phần đổi so với bản trước (lời thường, không nội dung). */
export interface TroLyBoNaoLichSuResponse { cacBan: (TroLyBoNao & { id: string; luc: string; nguoi: string | null; phanDoi: string })[] }
/** `POST /api/tro-ly/thu` (Toàn quyền — ADR-0073 Đ5): cấu hình CHƯA lưu + câu hỏi + MỘT vai giả định. Chạy đúng đường ống thật; tính vào trần TIỀN tháng,
 *  không tính trần lượt ngày; không ghi lịch sử hỏi đáp; chạy được khi trợ lý đang tắt. Mẫu từ chối cấu hình (OpenAI 400) ⇒ 502 mã `mau_tu_choi`, câu lời thường. */
export interface TroLyThuRequest { boNao: TroLyBoNao; cauHoi: string; vai: PermissionCode }
/** ADR-0082 Đ6 (H1): một đoạn đã gửi kèm câu hỏi thử — cờ khớp nghĩa / khớp từ khoá (đường lùi: chỉ khớp từ khoá). */
export interface TroLyDoanDaChon { ten: string; theoNghia: boolean; theoTuKhoa: boolean }
/** `chiPhiMicroUsd` / `chiPhiUsd` = tiền MẪU trả lời; `chiPhiVanNghiaMicroUsd` = tiền embedding của lượt thử (R4); dòng tl_luot_hoi = tổng hai phần. */
export interface TroLyThuResponse {
  traLoi: string; nguon: string[]; tokenVao: number; tokenRa: number; chiPhiMicroUsd: number; chiPhiUsd: number; chiPhiVanNghiaMicroUsd: number; mau: string;
  doanDaChon: TroLyDoanDaChon[];
}

// ---- Tiền xe thuê (ADR-0057 T1 — kế hoạch Đợt 4 Task 4; sửa theo đánh giá bản vẽ 2/10) -------------------------------------------------------------------
/** Một dòng giá thuê theo chuyến của nhà xe. `trangThai` do máy chủ gắn theo ngày xem (`ngay`): đang áp / sắp áp / đã kết thúc. */
export interface BangGiaDto {
  id: string;
  nhaXePartyId: string;
  tuyen: { ma: string; ten: string } | null;
  coXe: { ma: string; nhan: string } | null;
  soTien: number;
  tuNgay: string;
  denNgay: string | null;
  ghiChu: string | null;
  thayDongId: string | null;
  trangThai: "DANG_AP" | "SAP_AP" | "DA_KET_THUC";
}
/** Tuyến — chỉ TÊN (không giá): đọc được bởi người xếp xe (`trip.dispatch`) và người xem bảng giá. */
export interface TuyenDto { ma: string; ten: string; dangDung: boolean; thuTu: number }
/** Cỡ xe — khoảng số khách KHÔNG kể tài xế. `soDongGiaDangAp`: số dòng giá chưa kết thúc theo cỡ này (null với người không xem được bảng giá). */
export interface CoXeDto { ma: string; nhan: string; tuSoKhach: number; denSoKhach: number; dangDung: boolean; soDongGiaDangAp: number | null }
/** Nhà xe cho màn bảng giá: đang hợp tác, hoặc đã thôi mà còn dòng giá chưa kết thúc (để Kết thúc được — ADR-0057 B4). */
export interface NhaXeBangGiaDto { partyId: string; ten: string; dangHopTac: boolean }
export interface BangGiaResponse { ngay: string; nhaXePartyId: string | null; dong: BangGiaDto[]; tuyen: TuyenDto[]; coXe: CoXeDto[]; nhaXe: NhaXeBangGiaDto[] }
export interface BangGiaDongResponse { dong: BangGiaDto }
export interface TuyenListResponse { tuyen: TuyenDto[] }
export interface CoXeListResponse { coXe: CoXeDto[] }

// ---- Chi phí chuyến xe thuê + bảng kê (ADR-0057 T2 C9 — kế hoạch Đợt 4 Task 10; sửa theo đánh giá bản vẽ 2/10). CHỈ route hỏi transport.cost.* trả các kiểu này.
/** Một dòng chi phí. `daoDuoc` = máy chủ áp luật đảo (màn không tự suy); `tuDong` = dòng chụp / đảo do lệnh chuyến (màn ghi "Hệ thống"). */
export interface DongChiPhiDto {
  id: string;
  loai: "SNAPSHOT" | "AGREED" | "ADJUSTMENT" | "REVERSAL";
  soTien: number;
  lyDo: { ma: string; nhan: string } | null;
  ghiChu: string | null;
  ngay: string;
  daDao: boolean;
  daoDoDoiChuyen: boolean;
  daoDuoc: boolean;
  tuDong: boolean;
  nguoi: string | null;
  luc: string;
}
export interface ChiPhiChuyenDto {
  tripId: string;
  ma: string;
  trangThai: "PLANNED" | "RUNNING" | "ENDED" | "ENDED_INTERRUPTED" | "CANCELLED";
  thue: boolean;
  nhaXe: { partyId: string; ten: string } | null;
  tuyen: { ma: string; ten: string } | null;
  nguonGia: "BANG" | "THOA_THUAN" | null;
  /** Tổng do máy chủ tính (`tongChiPhiChuyen`) — màn KHÔNG cộng. */
  tong: number;
  /** Số dòng chi phí đã đọc — gửi lại ở mọi lệnh ghi (khoá chống ghi chồng — TC-8). */
  phienBanChiPhi: number;
  coTheNhapThoaThuan: boolean;
  /** Có giá bảng để lấy (điều kiện đặt giá VÀ `giaBangCoThe !== null` — Task 13). */
  coTheChupLai: boolean;
  /** Task 13 (ADR-0095 Q9): số tiền dòng giá SẼ chụp nếu bấm "Lấy lại giá bảng" lúc đọc; null ngoài ca chụp lại được. CHỈ trong phản hồi chi phí (transport.cost.view). */
  giaBangCoThe: number | null;
  dong: DongChiPhiDto[];
  /** Lý do chọn được khi điều chỉnh / đảo (nhóm chi phí xe, đang dùng, không gồm mã hệ thống và "Giá thoả thuận trước"). */
  lyDoChon: { ma: string; nhan: string }[];
}
export interface ChiPhiChuyenResponse { chiPhi: ChiPhiChuyenDto }
export type NhomBangKeDto = "DA_PHAT_SINH" | "CHUA_CHAY" | "DANG_CHAY" | "DA_HUY" | "THIEU_GIA";
export interface BangKeDongDto {
  tripId: string;
  ma: string;
  ngayChay: string;
  bienSo: string;
  tuyen: { ma: string; ten: string } | null;
  trangThai: "PLANNED" | "RUNNING" | "ENDED" | "ENDED_INTERRUPTED" | "CANCELLED";
  nhomTrangThai: NhomBangKeDto;
  nguonGia: "BANG" | "THOA_THUAN" | null;
  /** Do máy chủ tính (`tongChiPhiChuyen`, `tongDieuChinh`). */
  tong: number;
  tongDieuChinh: number;
  soDieuChinh: number;
  soDieuChinhBiDao: number;
}
export interface BangKeNhomDto { nhaXe: { partyId: string; ten: string }; soChuyen: number; tongNhom: number; dong: BangKeDongDto[] }
export interface BangKeResponse {
  tu: string;
  den: string;
  nhaXePartyId: string | null;
  trangThai: NhomBangKeDto | null;
  /** Do máy chủ tính (`tongBangKe`) — "Chuyến chưa có giá chưa được tính". */
  tongCong: number;
  soChuyen: number;
  soNhaXe: number;
  soThieuGia: number;
  nhom: BangKeNhomDto[];
}

// ===== Sổ đại lý đợt 1 (ADR-0077, ADR-0078 B1; module pricing) =====
/** Đối tượng của một dòng mức: một LOẠI đối tác (vai) hoặc MỘT đối tác cụ thể. `ten` là tên lời thường (tên vai / tên hồ sơ) — không SĐT. */
/** Đối tượng của một dòng mức: một loại đối tác, một đối tác, hoặc một MỨC TA (ADR-0117 lần 2 — `code` mã máy sinh, `ten` tên Kế toán đặt). */
export type DoiTuongMucDto = { loai: "VAI"; code: string; ten: string } | { loai: "DOI_TAC"; partyId: string; ten: string } | { loai: "MUC"; code: string; ten: string };
export interface CommissionRuleDto {
  id: string; doiTuong: DoiTuongMucDto; phamVi: "SERVICE" | "GROUP" | "ALL"; catalogCode: string | null; groupCode: string | null;
  kieu: "RATE" | "PER_PAX"; tyLeBp: number | null; moiKhach: number | null;
  /** ADR-0133: ba số tiền «mỗi khách» theo loại (người lớn = moiKhach); null = dòng không khai theo loại. Chỉ văn phòng thấy (cùng tỷ lệ, không vào DTO Đối tác). */
  theoLoai: { nguoiLon: number; treEm: number; nguoiCaoTuoi: number } | null;
  tuNgay: string; denNgay: string | null; ghiChu: string | null; conHieuLuc: boolean;
  /** ADR-0148: dòng đã huỷ (chưa đơn nào chụp, đã thay hẳn bằng dòng sửa) — không bao giờ áp, `conHieuLuc` luôn false; `thayCho` = mã dòng mà dòng này thay; `lyDoSua` = lý do của lần sửa đó. */
  daHuy: boolean; thayCho: string | null; lyDoSua: string | null;
}
/** «Đổi mức» một bước: dòng cũ (đã có ngày ngừng) và dòng mới. */
export interface DoiMucResponse { cu: CommissionRuleDto; moi: CommissionRuleDto }
export interface CommissionRuleListResponse { homNay: string; dong: CommissionRuleDto[]; vai: { code: string; ten: string }[] }
export interface SupplyTermDto {
  id: string; phamVi: "SERVICE" | "GROUP" | "ALL"; catalogCode: string | null; groupCode: string | null; nguoiBan: { partyId: string; ten: string; laCongTy: boolean };
  tyLeMuaBp: number | null; tuNgay: string; denNgay: string | null; ghiChu: string | null; conHieuLuc: boolean;
  /**
   * Việc 15 (2026-11-23), máy chủ quyết: `NGUNG` — ngừng thường; `KHONG_NGUNG` — đã có ngày kết thúc, hoặc dòng «Mọi dịch vụ» của công ty chủ hiện tại (máy chủ trả 409);
   * `NGUNG_VA_THAY` — dòng «Mọi dịch vụ» của công ty chủ CŨ: ngừng thì cùng lô mở dòng «Mọi dịch vụ» mới cho công ty chủ hiện tại từ ngày hôm sau.
   */
  cachNgung: "NGUNG" | "KHONG_NGUNG" | "NGUNG_VA_THAY";
}
export interface SupplyTermListResponse { homNay: string; dong: SupplyTermDto[]; nhaCungCap: { partyId: string; ten: string }[]; congTyChu: { partyId: string; ten: string } | null }
/** Kết quả "thử tra": đối tác + dịch vụ + ngày ⇒ mức nào thắng, ở bậc nào. `lyDo` là câu tiếng Việt (không mã thô). */
export interface ThuTraResponse {
  ngay: string;
  nguoiHuong: { loai: "NONE" | "HUONG" | "KHONG_HUONG"; vai: string[] };
  /** Có khi tra theo loại đối tác (`?loai=`): khi đó `nguoiHuong.vai` = [mã loại] và `bac` chỉ 4–9. */
  theoLoai?: { code: string; ten: string };
  ketQua: { trangThai: "NONE" } | { trangThai: "SET"; bac: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12; muc: CommissionRuleDto } | { trangThai: "MISSING"; lyDo: string };
}
/**
 * Loại đối tác được hưởng hoa hồng (ADR-0117 lần 1). `coSan` = vai bên ngoài có từ đầu (không tắt / bật ở màn này); `dangBat` = CẢ HAI cờ (loại vai đang dùng VÀ dòng danh sách được hưởng
 * đang bật) cùng bật — lệch một cờ ⇒ false. Mã định danh 5.26 (đặc tả 2026-10-31 §3): thêm ghi chú, dấu vết (`taoBoi` / `suaBoi` = TÊN nhân viên, null = chưa có dấu vết —
 * loại tạo trước 31/10/2026), `updatedAt` = khoá lạc quan gửi lại ở `PATCH` (null = dòng chưa từng sửa), `soHoSo` = số hồ sơ đang mang loại (chỉ đếm, không danh sách).
 */
export interface LoaiDoiTacDto {
  code: string; ten: string; coSan: boolean; dangBat: boolean; ghiChu: string | null; taoLuc: string | null; taoBoi: string | null; suaLuc: string | null; suaBoi: string | null;
  updatedAt: string | null; soHoSo: number;
}
export interface LoaiDoiTacListResponse { loai: LoaiDoiTacDto[] }
export interface LoaiDoiTacResponse { loai: LoaiDoiTacDto }
/**
 * Luật bán theo loại đối tác (ADR-0146 Đ1, Đ5; ADR-0152 Đ2): «loại `loai` KHÔNG được đặt [dịch vụ | nhóm | dịch vụ mang giá trị đặc điểm (kèm nhóm tuỳ chọn)]» từ `tuNgay` đến
 * `denNgay` (ngày dân sự VN, gồm cả hai đầu; `null` = chưa hẹn). Chỉ Bán hàng, Quản trị, Toàn quyền (ô `sales.block.write`, không giữ quyền Đối tác) đọc được. Mã chỉ để gửi lại
 * máy chủ; giao diện hiện TÊN. `khongPhu` = luật theo đặc điểm trỏ giá trị hoặc đặc điểm đang tắt ⇒ «Không phủ dịch vụ nào» (ADR-0152, trang ghép 3b).
 */
export type TrangThaiLuatBan = "DANG_AP_DUNG" | "SAP_AP_DUNG" | "DA_KET_THUC";
export interface LuatBanDto {
  id: string;
  loai: string;
  tenLoai: string;
  phamVi: "SERVICE" | "GROUP" | "ATTRIBUTE";
  catalogCode: string | null;
  tenDichVu: string | null;
  groupCode: string | null;
  tenNhom: string | null;
  attributeCode: string | null;
  valueCode: string | null;
  tenDacDiem: string | null;
  tenGiaTri: string | null;
  tuNgay: string;
  denNgay: string | null;
  ghiChu: string | null;
  trangThai: TrangThaiLuatBan;
  khongPhu: boolean;
}
export interface LuatBanListResponse { homNay: string; luat: LuatBanDto[] }
export interface LuatBanResponse { luat: LuatBanDto }
/**
 * Đặc điểm dịch vụ (ADR-0152 Đ1, Đ3, Đ5): đặc điểm, giá trị (mã máy sinh — chỉ để gửi lại máy chủ; giao diện hiện TÊN), giá trị HIỆU LỰC của từng dịch vụ (nguồn: riêng của dịch vụ
 * hay chung của nhóm — view v_ctl_service_attribute), giá trị chung của từng nhóm, danh sách «chưa khai» và «mới, đang theo nhóm». `capNhatLuc` = khoá lạc quan khi sửa.
 */
export interface DacDiemGiaTriDto { code: string; ten: string; thuTu: number; dangDung: boolean; capNhatLuc: string }
export interface DacDiemDto { code: string; ten: string; thuTu: number; dangDung: boolean; capNhatLuc: string; giaTri: DacDiemGiaTriDto[]; chuaKhai: string[] }
export interface DacDiemDichVuDto { code: string; ten: string; dangBan: boolean; groupCode: string | null; giaTri: Record<string, { valueCode: string; nguon: "SERVICE" | "GROUP" }> }
export interface DacDiemNhomDto { code: string; ten: string; dangDung: boolean; giaTri: Record<string, string> }
export interface CatalogDacDiemResponse { homNay: string; dacDiem: DacDiemDto[]; dichVu: DacDiemDichVuDto[]; nhom: DacDiemNhomDto[]; moiTheoNhom: { catalogCode: string; attributeCode: string }[] }
export interface CatalogDacDiemDemResponse { soChuaKhai: number }
export interface CatalogDacDiemMotResponse { dacDiem: DacDiemDto }
export interface CatalogDacDiemGanResponse { giaTri: string | null }
/**
 * Mức TA dùng chung (ADR-0117 lần 2): bộ hoa hồng có tên; loại đối tác gắn vào mức theo ngày (mỗi loại tối đa một mức tại một ngày). `dangBat` = false ⇒ không gắn mới,
 * không thêm dòng mới; dòng và gắn đang có VẪN áp (giả định kế hoạch, N-23). Chỉ văn phòng có `partner.commission.view` và KHÔNG giữ quyền Đối tác đọc được.
 */
export interface GanLoaiMucDto {
  id: string; loai: { code: string; ten: string }; muc: { code: string; ten: string }; tuNgay: string; denNgay: string | null; conHieuLuc: boolean;
  /** ADR-0148: như CommissionRuleDto. */
  daHuy: boolean; thayCho: string | null; lyDoSua: string | null;
}
/** Cấp đại lý (mức TA). Mã định danh 5.26: ghi chú, dấu vết tạo / sửa (TÊN nhân viên, null khi không còn tên) và khoá lạc quan `updatedAt` (luôn có — cột NOT NULL); `soLoai` / `soDoiTac` = số gắn loại↔cấp / gắn riêng đang hoặc sắp hiệu lực. */
export interface MucTaDto {
  code: string; ten: string; dangBat: boolean; dong: CommissionRuleDto[]; gan: GanLoaiMucDto[];
  ghiChu: string | null; taoLuc: string; taoBoi: string | null; suaLuc: string; suaBoi: string | null; updatedAt: string; soLoai: number; soDoiTac: number;
}
/** Mức TA gắn RIÊNG cho một hồ sơ (ADR-0138), đang hoặc sắp hiệu lực. Chỉ mã, tên hồ sơ, tên mức, ngày — không SĐT/email. */
export interface GanRiengDto { id: string; partyId: string; ten: string; muc: string; tenMuc: string; tuNgay: string; denNgay: string | null }
export interface MucTaListResponse {
  homNay: string; muc: MucTaDto[]; loai: { code: string; ten: string }[]; ganRieng: GanRiengDto[];
  /** ADR-0250 Đ1: loại «Khách lẻ» (người mua mới) chưa gán cấp hôm nay, hoặc cấp của nó chưa có mức «mọi dịch vụ» đang hiệu lực — màn Cấp độ đại lý hiện câu nhắc (cùng điều kiện R-PRC-MM1). */
  nhacNguoiMuaMoi: boolean;
}
export interface MucTaResponse { muc: MucTaDto }
/**
 * Giới hạn nhập mức hoa hồng (ADR-0161 Đ3): `GET`/`POST /api/pricing/gioi-han-nhap`. `tranTyLeBp` = trần phần trăm khi nhập (phần vạn, 5000 = 50%); `buocTien` = bước số tiền (đồng);
 * `tuLuc` = mốc hiệu lực của dòng này — hộp gửi lại khi đổi để máy chủ phát hiện người khác vừa đổi (409 `stale`). Chỉ áp cho số MỚI nhập, không áp lại dòng mức đã có.
 */
export interface GioiHanNhapResponse { tranTyLeBp: number; buocTien: number; tuLuc: string }
/**
 * Bảng phí đưa đón (ADR-0147 Đ2, ADR-0203 ĐB1; kế hoạch Phí đưa đón, Đợt B Task 7): `GET /api/pricing/phi-don`, `POST /api/pricing/phi-don`, `…/:id/ket-thuc`, `…/bat-dau-ap`, `…/thu-tra`.
 * `kieu`: PER_PAX = theo khách, PER_TRIP = theo chuyến (chỉ xe riêng) — giao diện đổi sang chữ thường người dùng, không lộ mã. `tien` là số nguyên đồng; 0 = «Miễn phí» đặt rõ
 * (thiếu mức KHÔNG BAO GIỜ là 0 đồng). `updatedAt` = khoá lạc quan: gửi lại làm `expectedUpdatedAt` khi kết thúc mức.
 */
export interface MucPhiDonDto { id: string; kieu: "PER_PAX" | "PER_TRIP"; tien: number; tuNgay: string; denNgay: string | null; ghiChu: string | null;
  dieuKien: { vung: string; cap: string | null; dichVu: string | null; nhom: string | null; chieu: "OUT" | "RETURN" | null; xeRieng: boolean }; updatedAt: string }
/** Cảnh báo KHÔNG CHẶN: cấp `cap` đang trả `tienCap` đ, CAO HƠN mức không có cấp `tienKhongCap` đ ở cùng chặng (vùng, chiều, xe riêng, dịch vụ hoặc nhóm). */
export interface CanhBaoPhiDonDto { cap: string; vung: string; chieu: "OUT" | "RETURN"; xeRieng: boolean; dichVu: string | null; nhom: string | null; tienCap: number; tienKhongCap: number }
/** `vungThieuMucChung`: vùng đón đang bật chưa có mức chung còn hiệu lực hôm nay (hoặc vào ngày bắt đầu áp, nếu ở tương lai) — màn hiện băng báo, không chặn. */
export interface PhiDonResponse { muc: MucPhiDonDto[]; vungThieuMucChung: { code: string; name: string }[]; batDauAp: { ngay: string | null; tuLuc: string | null; rieng: boolean }; canhBao: CanhBaoPhiDonDto[];
  vung: { code: string; name: string }[]; cap: { code: string; name: string }[]; nhom: { code: string; name: string }[]; dichVu: { code: string; name: string; nhom: string | null }[] }
/** Thân `POST /api/pricing/phi-don`: `thayCho` (tuỳ chọn) = đổi mức — đóng dòng `id` ngày liền trước `validFrom` rồi thêm dòng mới trong một lần ghi; dòng mới phải cùng kiểu tính và cùng bộ điều kiện. `expectedUpdatedAt` = `updatedAt` đã đọc của dòng cũ. */
export interface PhiDonThayCho { id: string; expectedUpdatedAt: string }
export interface PhiDonThemBody { kind: "PER_PAX" | "PER_TRIP"; amount: number; validFrom: string; validTo: string | null; note: string | null; dieuKien: { khoa: string; giaTri: string }[]; thayCho?: PhiDonThayCho }
export interface PhiDonGhiResponse { muc: MucPhiDonDto; canhBao: CanhBaoPhiDonDto[] }
/** `POST …/bat-dau-ap`: dòng ngày bắt đầu áp mới nhất sau khi ghi (`ngay` null = đang tắt). `tuLuc` gửi lại làm `tuLucDaDoc` ở lần đổi sau. */
/** ADR-0254 Đ2: `ngay` = ngày của PHẠM VI vừa ghi (dòng «dùng giá trị chung» ⇒ ngày chung đã chép); `rieng` = điểm đến đang theo dòng riêng (phạm vi chung luôn false). */
export interface PhiDonBatDauApResponse { batDauAp: { ngay: string | null; tuLuc: string; rieng: boolean } }
/** Mức giảm phí đưa đón theo cấp (ADR-0218 Đ1.4): số tiền trừ mỗi khách đi chung, áp chung mọi dịch vụ. */
export interface GiamPhiDonDto { id: string; tierCode: string; tierName: string; amount: number; validFromDate: string; validToDate: string | null; updatedAt: string }
export interface GiamPhiDonResponse { dong: GiamPhiDonDto[]; cap: { code: string; name: string }[]; doiDuoc: boolean }
export interface GiamPhiDonRequest { tierCode: string; amount: number; validFromDate: string; thayCho?: { id: string; expectedUpdatedAt: string } }
export interface GiamPhiDonGhiResponse { dong: GiamPhiDonDto }
export interface ThuTraPhiDonResponse {
  ketQua: { trangThai: "CO_MUC"; mucId: string; kieu: "PER_PAX" | "PER_TRIP"; donGia: number; soLuong: number; tien: number } | { trangThai: "THIEU_MUC"; lyDo: "KHONG_CO_MUC" | "XUNG_DOT" };
  thua: { mucId: string; tien: number; viSao: string }[];
  /** true khi phí đưa đón chưa áp vào ngày hỏi (chưa đặt ngày bắt đầu áp, đã tắt, hoặc ngày hỏi sớm hơn ngày bắt đầu). Số tiền và mức chọn vẫn trả như cũ. */
  chuaApNgayNay: boolean;
}
/** Gắn loại↔mức: 201 kèm `dongRieng` = dòng riêng theo loại (bậc 4–6) còn hiệu lực trong khoảng gắn, của loại này VÀ của mọi loại mà hồ sơ mang loại này đang mang — các dòng đó thắng TA (cảnh báo, không chặn — N-17). */
export interface GanLoaiMucResponse { gan: GanLoaiMucDto; dongRieng: CommissionRuleDto[] }
/** Góp ý YC-0020: «Hoa hồng hiện hành» của một hồ sơ (chỉ đọc). `muc` = mức TA loại đó đang gắn (null = chưa gắn). Chỉ mã, tên, số đếm — không tỷ lệ, không số liệu hồ sơ. */
export interface HoaHongHoSoResponse {
  homNay: string;
  laNguoiHuong: boolean;
  vai: { loai: { code: string; ten: string }; muc: { code: string; ten: string; dangBat: boolean } | null; tuNgay: string | null }[];
  xungDot: boolean;
  dongRiengLoai: number;
  dongRiengDoiTac: number;
  /** ADR-0138: mức TA gắn RIÊNG cho hồ sơ, đang hiệu lực hôm nay (null = không) — có thì mức theo loại bị bỏ qua cho hồ sơ này. `id` cho nút «Kết thúc». */
  mucRieng: { id: string; muc: { code: string; ten: string; dangBat: boolean }; tuNgay: string; denNgay: string | null } | null;
  /** N5 (ADR-0148 Đ1): MỌI lần gắn riêng của hồ sơ — đang áp, sắp áp, đã ngừng, đã huỷ — mới → cũ. Chỉ để HIỂN THỊ (nút «Sửa» lần sắp áp, lịch sử); không phải câu tra. */
  ganRieng: GanRiengLichSuDto[];
}
/**
 * Một lần gắn riêng trong lịch sử của hồ sơ (N5). Cùng dạng `mucRieng` + cờ trạng thái. Chỉ mã, tên chính sách, ngày, cờ — không SĐT/email/MST, và KHÔNG lý do sửa / mã dòng
 * thay (khác GanLoaiMucDto): khối này Bán hàng cũng đọc được (`partner.commission.view`), lý do sửa là chữ tự do gắn với MỘT đại lý, giao diện không hiện (người kiểm N5, 29/10).
 */
export interface GanRiengLichSuDto {
  id: string; muc: { code: string; ten: string; dangBat: boolean }; tuNgay: string; denNgay: string | null; conHieuLuc: boolean; daHuy: boolean;
}
/**
 * ADR-0155 Đ2.5: cấp đại lý đang áp dụng hôm nay của MỘT hồ sơ đang mang vai trò được hưởng — cho cột «Cấp độ đại lý» ở Quản lý tài khoản (`GET /api/pricing/cap-hien-hanh`, chỉ đọc).
 * Nguồn của cấp: RIENG = cấp riêng của hồ sơ; THEO_VAI = cấp của vai trò; XUNG_DOT = hai vai trò khác cấp (hôm nay chưa có cấp nào quyết); CHUA_CO = chưa có cấp nào.
 * `rieng` = cấp riêng đang áp dụng; `sapApTu` = ngày sớm nhất một cấp riêng khác sắp áp dụng (null = không có); `doiDuoc` = ô có mở bảng đổi cấp được không (false khi cấp riêng đã
 * hẹn ngày ngừng hoặc đã có cấp riêng sắp áp dụng — đặt thêm sẽ chồng ngày). `coMucRieng` = có mức hoa hồng riêng đè lên cấp. Không tên hồ sơ, không SĐT, không tỷ lệ.
 */
export type NguonCap = "RIENG" | "THEO_VAI" | "XUNG_DOT" | "CHUA_CO";
export interface CapHienHanhDto {
  partyId: string;
  nguon: NguonCap;
  cap: { code: string; ten: string } | null;
  coMucRieng: boolean;
  rieng: { id: string; tuNgay: string; denNgay: string | null } | null;
  sapApTu: string | null;
  doiDuoc: boolean;
}
export interface CapHienHanhResponse { homNay: string; hoSo: CapHienHanhDto[] }
/** `GET /api/pricing/cap-cua-to-chuc/:id` (mốc B1 Task 14): cấp của một tổ chức cho người quản lý của nó; `cap` null = tổ chức chưa mang loại được hưởng. */
export interface CapCuaToChucResponse { homNay: string; cap: CapHienHanhDto | null }
/**
 * «Cấp cho đối tác tự đăng ký» (ADR-0209; `GET|POST /api/pricing/cap-mac-dinh`): mỗi loại trong danh sách được hưởng một dòng. `hienHanh` = dòng chính sách đang hiệu lực (null = chưa từng đặt);
 * `hienHanh.muc` null = «Theo cấp của vai trò». `hienHanh.id` là khoá lạc quan gửi lại ở lệnh đặt (`dangHieuLuc`). `cap` = các cấp đang bật để chọn.
 */
export interface CapMacDinhResponse {
  loai: { code: string; ten: string; dangBat: boolean; hienHanh: { id: string; muc: { code: string; ten: string; dangBat: boolean } | null; tuLuc: string } | null }[];
  cap: { code: string; ten: string }[];
}
/**
 * Một dòng của màn «Cấp độ đại lý» (`GET /api/pricing/cap-dai-ly`, đặc tả 2026-11-04-man-cap-dai-ly): hồ sơ đang mở mang vai trò được hưởng, có hay chưa có tài khoản. `vaiTro` chỉ gồm vai trò được hưởng đang bật.
 * `coTaiKhoan` tính cả tài khoản đã ngưng. Danh sách trắng: không SĐT, email, mã số thuế, địa chỉ. `cap` là nguyên `CapHienHanhDto` của cột ở Quản lý tài khoản.
 */
export interface CapDaiLyDongDto {
  partyId: string;
  ten: string;
  loaiHoSo: "PERSON" | "ORGANIZATION";
  vaiTro: { code: string; ten: string }[];
  coTaiKhoan: boolean;
  cap: CapHienHanhDto;
}
/** `soCapDangBat` = số cấp đang bật; 0 ⇒ màn nói rõ và trỏ sang trang Hoa hồng đối tác để tạo tên cấp. */
export interface CapDaiLyResponse { homNay: string; soCapDangBat: number; hoSo: CapDaiLyDongDto[] }
/**
 * ADR-0148 Đ1: xem trước «Sửa» một dòng có ngày (mức, gắn loại, gắn đối tác — `GET …/:id/sua`). HUY_THAY = chưa đơn nào dùng dòng này: sửa sẽ huỷ dòng cũ và thay hẳn. TU_NGAY = đã có
 * đơn dùng: phần sửa áp từ `tuNgaySomNhat`, bắt đầu không sau `denNgayToiDa` (ngày kết thúc của dòng cũ; null = không thời hạn); đơn cũ giữ mức cũ.
 */
export type SuaXemTruocResponse = { homNay: string } & ({ duong: "HUY_THAY" } | { duong: "TU_NGAY"; tuNgaySomNhat: string; denNgayToiDa: string | null });
/** ADR-0148 Đ1: kết quả «Sửa» một dòng mức (dòng cũ đã huỷ hoặc đã đóng, dòng mới mang `thayCho`). */
export interface SuaMucResponse { duong: "HUY_THAY" | "TU_NGAY"; cu: CommissionRuleDto; moi: CommissionRuleDto }
/** ADR-0148 Đ1: kết quả «Sửa» một gắn loại ↔ chính sách; `dongRieng` như GanLoaiMucResponse (dòng riêng của loại thắng chính sách — cảnh báo). */
export interface SuaGanLoaiResponse { duong: "HUY_THAY" | "TU_NGAY"; cu: GanLoaiMucDto; moi: GanLoaiMucDto; dongRieng: CommissionRuleDto[] }
export interface NguoiHuongTimResponse {
  ketQua: { partyId: string; ten: string; loai: "PERSON" | "ORGANIZATION" }[];
  /** ADR-0250 lát B: hồ sơ cá nhân trùng số chưa là đối tác mà lưu đơn sẽ gắn «Khách lẻ» — chỉ khi người gọi có party.view và đang tìm theo số; còn lại rỗng. Chỉ mã và tên. */
  sapThanhDoiTac: { partyId: string; ten: string }[];
}

// ===== Phần thương mại của đơn (sổ đại lý đợt 1 — ADR-0077 điều 10–11; đặc tả §6). HAI DTO danh sách trắng: văn phòng thấy mức, hoa hồng, giá đại lý, cờ thiếu mức;
// Đối tác (`holdsPartner`, kể cả tài khoản lai) CHỈ thấy số tiền hoa hồng của mình — không tỷ lệ, không đ/khách, không giá vốn, không mã nguồn (C9 = A).
export interface ThuongMaiDongVanPhong {
  serviceId: string; ten: string; thanhTien: number; soKhachTinh: number;
  /** ADR-0229 Đ10: cơ sở của hoa hồng theo tỷ lệ (thành tiền trừ phần tăng giá mùa vụ). CHỈ ở DTO văn phòng — DTO Đối tác không có (suy ra được phần tăng, trái Đ9). */
  coSoHoaHong: number;
  /** "12%" / "50.000đ/khách"; null khi thiếu mức hoặc không người hưởng. */
  muc: string | null; hoaHong: number | null; giaDaiLy: number | null; ghiTay: boolean;
  /** Câu tiếng Việt khi thiếu mức; null khi đủ. Giao diện nối thêm đuôi: «cần cài mức (cấp) thì mới tính được hoa hồng; đơn bị giữ ở bước Đối tác đã trả đủ» (đơn nháp / chưa chụp), hoặc «cài mức mới không gỡ được đơn đã xác nhận; Kế toán ghi mức tay cho dòng này» (đơn đã chụp). */
  thieu: string | null;
  nguoiBan: { ten: string; laCongTy: boolean } | null;
  /** Chỉ khi người gọi có `supply.terms.view` VÀ người bán là nhà cung cấp. */
  nhaCungCap?: { tyLeMua: string; giaVon: number };
}
/**
 * ADR-0251 Q1.2: phần phí đưa đón của khối đối tác. `phiDon` = Σ phí đưa đón HIỆN HÀNH của đơn (0 = không dòng phí); `traCongTy` = tổng giá đại lý + `phiDon` (hàm `soTraCongTy`,
 * src/shared/phi-ben-dat.ts — cùng số «Phiếu công nợ với Tour Đảo»); null khi còn dòng thiếu mức hoặc phí của đơn nháp chưa tính được (không cộng nửa vời). Giao diện chỉ
 * vẽ hai dòng «Phí đưa đón» và «Bạn trả Công ty» / «Đối tác trả Công ty» khi đơn là đơn phí bên đặt trả (`OrderDto.phiBenDatTra`) và có dòng phí; đơn luật cũ giữ khối như cũ.
 */
export interface PhanPhiThuongMai { phiDon: number; traCongTy: number | null }
export interface ThuongMaiVanPhongDto extends PhanPhiThuongMai {
  duKien: boolean; chuaChup: boolean; nguoiHuong: { ten: string } | null;
  dong: ThuongMaiDongVanPhong[]; tong: { thanhTien: number; hoaHong: number | null; giaDaiLy: number | null };
}
/** Phần dòng + tổng của khối Đối tác — dùng chung cho tính thử trước khi gửi (`TinhThuHoaHongResponse`, có số phí riêng) và khối «Hoa hồng của bạn» của trang đơn. */
export interface ThuongMaiDoiTacDongTong {
  duKien: boolean; choCongTyCaiMuc: boolean;
  dong: { serviceId: string; ten: string; thanhTien: number; hoaHong: number | null; giaDaiLy: number | null }[];
  tong: { thanhTien: number; hoaHong: number | null; giaDaiLy: number | null };
}
export interface ThuongMaiDoiTacDto extends ThuongMaiDoiTacDongTong, PhanPhiThuongMai {}
export type ThuongMaiResponse = { vanPhong: ThuongMaiVanPhongDto } | { doiTac: ThuongMaiDoiTacDto };
/** `PUT /api/orders/:id/tien-khach` — «Sửa tiền khách đã trả» ở đơn đã xác nhận theo luật sổ mới (ADR-0284 Đ4); vắng khoá = giữ số đang lưu. Trả `OrderResponse`. */
export interface SuaTienKhachInput { expectedUpdatedAt: string; declaredDeposit?: number; nhoThuHo?: number }
/**
 * `GET /api/orders/:id/tien-khach` (ADR-0284 Đ6, Đ7; lát L4a) — số của KHÁCH ở trang đơn. `tienKhach` null = đơn luật sổ cũ, hoặc nháp: trang giữ các dòng như trước.
 * `canThu`: điều hướng dẫn viên được biết (null = đơn huỷ); `canThu.canThu` cũng là số điền sẵn của hộp «Nhập khoản thu». `nhomKhach` null với người chỉ xem đơn được giao (hướng dẫn viên): họ
 * không nhận số nhờ thu hộ thô, tổng tiền hay còn lại theo giá bán.
 */
export interface TienKhachResponse {
  tienKhach: {
    canThu: CanThuKhachDto | null;
    nhomKhach: {
      /** Phải thu hiện hành của khách (giá bán). */
      tongCong: number;
      /** K — dòng «Đối tác đã thu của khách». */
      khachDaTraDoiTac: number;
      /** T — khách đã trả phía Tour Đảo và tại quầy, gồm khoản đang chờ (như biên nhận). `choKeToan` = phần trong đó còn chờ Kế toán xác nhận: đừng gọi phần này là «đã thu». */
      khachDaTraTourDao: number; choKeToan: number;
      coQuay: boolean;
      /** Khách còn phải trả = «Phải thu» của biên nhận; đơn huỷ: 0. */
      conPhaiTra: number;
      /** X — «Nhờ Tour Đảo thu hộ lúc check-in». */
      nhoThuHo: number;
      /** Hai số đã trả cộng lại vượt tổng bao nhiêu (0 = không cảnh báo; câu: `cauVuotTong`). */
      vuot: number;
      /** Phần của `vuot` mà Tour Đảo phải hoàn cho khách. */
      hoanDu: number;
      daHuy: boolean;
      /** Người xem sửa được ô nào ở «Sửa tiền khách đã trả» (`PUT` cùng đường dẫn); máy chủ kiểm lại. */
      suaDuoc: { khachDaTraDoiTac: boolean; nhoThuHo: boolean };
    } | null;
  } | null;
}
/** `POST /api/orders/can-thu` (chỉ đọc, «Việc của tôi»): thân `{ orderIds }` tối đa 100 mã. Chỉ có khoá của đơn ĐÃ XÁC NHẬN theo luật sổ mới mà người gọi xem được tiền; đơn khác dùng `balances` như trước. */
/** `daChot` / `daXong`: đơn đã qua bước «Đối tác đã trả đủ» / «Hoàn thành» (thẻ «Việc của tôi» ghi đơn đã khoá). */
export interface CanThuNhieuDonResponse { canThu: Record<string, CanThuKhachDto & { daChot: boolean; daXong: boolean }> }
/** `POST /api/orders/tinh-thu-ho` (chỉ đọc) — số điền sẵn của ô «Nhờ Tour Đảo thu hộ lúc check-in» cho đơn chưa lưu; thân như lệnh lập đơn, không đòi khách. */
export interface TinhThuHoResponse {
  /** Đơn sẽ theo luật sổ mới nếu xác nhận hôm nay ⇒ form có ô này; false ⇒ không có ô, gửi 0. */
  soLuongA: boolean;
  /** Phần khách phải trả cho Tour Đảo trừ số khách đã trả đối tác, không âm; cũng là số lớn nhất nhận được. 0 khi đơn không phải «Trả lúc check-in» hoặc kênh thu Tắt. */
  dienSan: number;
}
/**
 * ADR-0243 Đ1, Đ3: `POST /api/orders/tinh-thu` — tính thử hoa hồng của đơn CHƯA gửi (thân như thân lập đơn, không đòi khách), chỉ tài khoản giữ quyền Đối tác, chỉ đọc. Mọi số là dự kiến theo
 * bảng mức hôm nay; chưa biết thì null, không bao giờ 0.
 */
export interface TinhThuHoaHongResponse {
  doiTac: ThuongMaiDoiTacDongTong;   // duKien luôn true
  phiDon: number | null;             // null = hôm nay đơn không có dòng phí, hoặc phí chưa tính được
  phiChuaTinhDuoc: boolean;          // true = có lượt đón thiếu giá gốc
  traCongTy: number | null;          // tổng giá đại lý + phí; null khi còn thiếu mức hoặc phí chưa tính được
}
/**
 * Sổ đại lý đợt 2, Task 6 (ADR-0079 điều 7 b2, C4 = A): `GET /api/orders/cho-chup-bu` — đơn ĐÃ XÁC NHẬN, chưa «Đã giao», CHƯA có bản chụp nào (xác nhận trước khi có bảng
 * mức), chờ Kế toán bấm «Chụp bù» (ô `order.terms.override`; tài khoản giữ quyền Đối tác không gọi được). `ngayXacNhan` = ngày giờ Việt Nam của lúc xác nhận (trống ⇒ lúc tạo
 * đơn) — chính là ngày «Chụp bù» lấy mức. `benDat` = tên hồ sơ bên đặt (null = khách lẻ không ghi bên đặt). `lyDo`: `nhap_tay` = đơn có dòng dịch vụ nhập tay («Chụp bù» chụp cả
 * đơn, dòng nhập tay ra thiếu mức rồi Kế toán ghi mức tay — Ruling R-P13); `co_nguoi_huong` = bên đặt mang vai được hưởng / vai bên ngoài / loại đối tác; `khach_le` = còn lại
 * (đơn khách lẻ mà migration chụp bù tự động không chụp — Ruling sổ thi công Task 6).
 * Không tên / SĐT khách, không số tiền.
 */
export interface ChoChupBuDto {
  orderId: string;
  maDon: string;
  ngayXacNhan: string;
  benDat: string | null;
  lyDo: "co_nguoi_huong" | "nhap_tay" | "khach_le";
}
export interface ChoChupBuResponse { don: ChoChupBuDto[] }
/** `POST /api/orders/:id/chup-bu` — bản chụp vừa ghi (mức của ngày xác nhận), mỗi dòng dịch vụ một bản. Chỉ người giữ `order.terms.override` (luôn có `supply.terms.view`). */
export interface ChupBuResponse { chup: BanChup[] }

// ---- Bước xác nhận đơn (ADR-0136, Task 3.3) -----------------------------------------------------------------------------------------------------------
/**
 * Vì sao đơn phải qua bước xác nhận: có dịch vụ «cần xác nhận» (Đ1) và/hoặc còn chặng đón dưới mốc 6 giờ chưa đặt gấp, và/hoặc (ADR-0154 Đ1.2) đơn của tài khoản Đối tác có lượt đầu của
 * một dịch vụ chọn Đón mà chưa có giờ (`CHOT_GIO` — văn phòng phải ghi giờ ở Còn vé; máy chủ chụp một lần vào yêu cầu, KHÔNG suy từ `tinhCanXacNhan`), và/hoặc (Đợt C, Task 4) Gửi đơn
 * của Đối tác còn chặng chưa tính được phí đưa đón (`PHI_DON` — Quản trị đặt mức trước khi Còn vé; chụp vào yêu cầu như `CHOT_GIO`). Giao diện đổi sang chữ thường, không hiện mã.
 */
export type LyDoCanXacNhan = "DICH_VU" | "DAT_GAP" | "CHOT_GIO" | "PHI_DON";
/** Một yêu cầu xác nhận (đang mở). `quaHan` chỉ để CẢNH BÁO (Đ9) — không tự huỷ. */
export interface YeuCauXacNhanDto {
  id: string;
  guiLuc: string;
  hanLuc: string;
  quaHan: boolean;
  vi: LyDoCanXacNhan[];
}
export interface GuiXacNhanResponse {
  yeuCau: YeuCauXacNhanDto;
}
/** `POST /api/orders/:id/gui-don` (ADR-0136 Đ13): nhánh A (201) mở yêu cầu xác nhận; nhánh B (200) đã xác nhận, không có yêu cầu. `thongBao` lấy từ `CAU_BAO_GUI_DON`. */
export type GuiDonResponse =
  | { nhanh: "A"; thongBao: string; yeuCau: YeuCauXacNhanDto }
  | { nhanh: "B"; thongBao: string };
/** Một dòng của danh sách chờ — KHÔNG tên khách, SĐT, email (Đ6). */
export interface DonChoXacNhanDto {
  yeuCauId: string;
  orderId: string;
  orderCode: string;
  dichVu: string[];
  ngayDi: string | null;
  soKhach: number;
  /** Giờ đón sớm nhất của chặng mở, "HH:MM" (kèm cuối khung "HH:MM–HH:MM" nếu có); null = không đón / chưa có giờ. */
  gioDon: string | null;
  tong: number;
  /** Lúc người lập gửi xác nhận (ISO UTC, cột `submitted_at`) — để Trang chủ tính «đã chờ quá 2 giờ»; hạn đổi theo giờ trong ngày nên không suy ngược từ `hanLuc` (Trang chủ Phương án A, 31/10). */
  guiLuc: string;
  hanLuc: string;
  quaHan: boolean;
  /** Đơn vào bước chỉ vì chặng dưới mốc: người xét duyệt không giữ ô Đặt gấp cần nhờ Quản trị (nhãn «Cần Quản trị đặt gấp»). */
  canDatGap: boolean;
  vi: LyDoCanXacNhan[];
}
export interface DonChoXacNhanResponse {
  don: DonChoXacNhanDto[];
}
/** `POST /api/orders/:id/quyet-dinh` — kết quả vé: Còn vé / Hết vé / Huỷ (mã, không hiện ra người dùng). */
export interface QuyetDinhXacNhanInput {
  ketQua: "CON_VE" | "HET_VE" | "HUY";
  yeuCauId: string;
  updatedAt: string;
  ngayDi?: string;
  /** `datGap` (ADR-0154 Đ1.4): lý do đặt gấp CỦA TỪNG LƯỢT khi giờ nhập dưới hạn chốt — kiểm ô `order.leg.short_notice`, dựng dấu qua MỘT chỗ canh `xetDatGapSua`. */
  gioDon?: { legId: string; pickupTime: string; pickupSlotEnd?: string; datGap?: { lyDo: string; ghiChu?: string | null } }[];
  /**
   * Số đổi phí đưa đón của người xét cho các lượt đón MỞ của đơn (ADR-0218 Đ1.5): chỉ nhánh Còn vé đọc; nhận cả lượt đã có số (máy luôn tính ra số). Lượt không phải lượt mở của đơn hoặc nhắc hai lần ⇒ 400;
   * số sai hoặc thiếu lý do ⇒ 400 cùng câu của `kiemDoiPhi`. Tài khoản giữ quyền Đối tác gửi khoá này ⇒ 400 `transfer_fee_not_allowed`; khoá cũ `phiDon` ⇒ 400 `client_outdated`.
   */
  /** Mỗi phần tử: đổi số `{ legId, donGia, lyDo }` HOẶC bỏ số đã đổi trước đó `{ legId, bo: true }` (máy tính lại theo giá gốc / chương trình). */
  doiPhi?: ({ legId: string; donGia: number; lyDo: string } | { legId: string; bo: true })[];
  /**
   * Nơi đón người xét ghi cho các lượt đón MỞ đang CHƯA có nơi đón thật (mang chữ tạm — ADR-0221 Đ3): chỉ nhánh Còn vé đọc; KHÔNG bắt buộc (ADR-0258 Đ2 — lượt không ghi giữ chữ tạm,
   * vai nội bộ điền sau bằng «Sửa đưa đón»). Mỗi phần tử ĐÚNG MỘT trong hai: `pickupLocationId` (điểm danh mục đang dùng) hoặc `pickupPlace` (chữ 1–200 ký tự; chữ tạm bị từ chối). Lượt
   * đã có nơi đón thật, lượt không phải lượt mở của đơn, nhắc hai lần ⇒ 400.
   */
  noiDon?: { legId: string; pickupLocationId?: string; pickupPlace?: string }[];
  lyDo?: string;
  ghiChu?: string;
}
export interface QuyetDinhXacNhanResponse {
  ketQua: "CON_VE" | "HET_VE" | "HUY";
  trangThai: OrderStatus;
}
/** `GET|POST /api/cai-dat/xac-nhan-don`. Một dòng cờ: phạm vi dịch vụ hoặc nhóm. */
export interface DongCoXacNhanDto {
  pham: "SERVICE" | "GROUP";
  ma: string;
  canXacNhan: boolean;
}
export interface CaiDatXacNhanResponse {
  dongCo: DongCoXacNhanDto[];
  tuXacNhanNoiBo: boolean;
}
export type CaiDatXacNhanInput = { pham: "SERVICE" | "GROUP"; ma: string; canXacNhan: boolean } | { tuXacNhanNoiBo: boolean };

// ---- Trả sau theo hạn mức (ADR-0168, ADR-0172, ADR-0173; billing) ----
/** Trạng thái hạn của một đơn Trả sau còn nợ (ADR-0172 Đ3 mục 3): trong hạn, trong ân hạn (chỉ báo), quá hạn (hết ân hạn — chặn). Nhãn: `NHAN_TRANG_THAI_HAN`. */
export type TrangThaiHanTraSau = "trong_han" | "an_han" | "qua_han";
/** Một hồ sơ trên danh sách đang nợ. `coHanMuc` false = hồ sơ còn đơn Trả sau đang nợ nhưng Trả sau đã ngừng. Số tiền VNĐ, tính ở máy chủ. Giờ: số giờ. */
export interface HanMucTraSauDto {
  partyId: string;
  ten: string;
  coHanMuc: boolean;
  hanMuc: number | null;
  gioTra: number | null;
  gioAnHan: number | null;
  tuNgay: string | null;
  /** Nợ của các đơn Trả sau THEO HẠN MỨC — số duy nhất trừ vào hạn mức (ADR-0230 Đ1 mục 4). */
  dangNo: number;
  /** Nợ của các đơn Trả sau theo dịch vụ — không trừ vào hạn mức. */
  dangNoDichVu: number;
  conDuocDung: number | null;
  soDonNo: number;
  /** Đơn đang trong ân hạn (chỉ báo). */
  soDonAnHan: number;
  /** Đơn đã hết ân hạn còn nợ (đang chặn). */
  soDonQuaHan: number;
}
export interface HanMucTraSauListResponse {
  danhSach: HanMucTraSauDto[];
  /** Quản trị, Toàn quyền đặt được (ở màn Cấp độ đại lý); Kế toán chỉ xem. */
  coQuyenSua: boolean;
  /** Mức tối đa Quản trị được cấp hiện hành; null = chưa đặt (Quản trị chưa bật được Trả sau). */
  mucToiDa: number | null;
  /** Người xem đặt được mức tối đa (chỉ Toàn quyền) — cũng là người không bị mức tối đa giới hạn. */
  coQuyenDatMucToiDa: boolean;
}
/**
 * POST /api/tra-sau/don/:id/duyet (ADR-0273 Đ1): đơn vừa thành Trả sau — hai mốc hạn (ISO UTC) và công nợ lúc duyệt. ADR-0278 Đ2 mục 2: duyệt lúc còn chờ vé thì hai mốc là null
 * (hạn tính khi đơn giữ đủ vé — giao diện hiện `CHU_HAN_CHO_VE`).
 */
export interface DuyetTraSauResponse { ok: true; hanTra: string | null; hetAnHan: string | null; no: number }
/** GET / POST /api/tra-sau/chinh-sach-duyet (ADR-0273 Đ2): dòng chính sách đang áp dụng (null = chưa đặt lần nào) và người xem có đặt được không (chỉ Toàn quyền). */
export interface ChinhSachDuyetTraSauResponse {
  chinhSach: { bat: boolean; tranDon: number; tranDoiTac: number; gioTra: number; gioAnHan: number; hieuLucTu: string } | null;
  coQuyenDat: boolean;
}
export interface DonNoTraSauDto {
  orderId: string;
  maDon: string;
  /** Hạn trả, mốc ISO UTC (hiện theo giờ Việt Nam). */
  hanTra: string | null;
  /** Hết ân hạn, mốc ISO UTC. */
  hetAnHan: string | null;
  no: number;
  trangThai: TrangThaiHanTraSau;
  /** Loại Trả sau của đơn (ADR-0230 Đ1 mục 3; ADR-0273: «theo duyệt»). */
  coSo: "LIMIT" | "SERVICE" | "APPROVAL";
}
export interface DonNoTraSauResponse {
  partyId: string;
  ten: string;
  don: DonNoTraSauDto[];
}
/** Bật / đổi Trả sau cho một đại lý (ADR-0172 Đ1, Đ3). `gioTra` ≥ 1, `gioAnHan` ≥ 0, tối đa 8760 giờ mỗi số. */
export interface DatHanMucTraSauInput {
  partyId: string;
  hanMuc: number;
  gioTra: number;
  gioAnHan: number;
  lyDo?: string;
}
/** Số gợi ý theo cấp (ADR-0172 Đ2): chỉ điền sẵn bảng bật, không cho ai Trả sau. */
export interface GoiYTraSauDto { cap: string; hanMuc: number; gioTra: number; gioAnHan: number }
export interface GoiYTraSauResponse { goiY: GoiYTraSauDto[]; coQuyenSua: boolean }
/** Trả sau của MỘT hồ sơ (ô ở màn Cấp độ đại lý): hạn mức đang bật (null = chưa bật), số gợi ý của cấp hiện hành để điền sẵn. */
export interface TraSauHoSoResponse {
  partyId: string;
  hanMuc: number | null;
  gioTra: number | null;
  gioAnHan: number | null;
  /** Nợ của các đơn Trả sau THEO HẠN MỨC — số duy nhất trừ vào hạn mức (ADR-0230 Đ1 mục 4). */
  dangNo: number;
  /** Nợ của các đơn Trả sau theo dịch vụ — không trừ vào hạn mức. */
  dangNoDichVu: number;
  conDuocDung: number | null;
  coQuyenSua: boolean;
}
/** Đường đọc hẹp cho người lập đơn: chỉ số còn được dùng của đúng bên đặt, không kèm danh sách đơn. */
export interface ConDuocDungTraSauResponse {
  coHanMuc: boolean;
  conDuocDung: number;
  coDonQuaHan: boolean;
  /**
   * ADR-0230 Đ2 mục 3: công tắc «Khách của đối tác trả cho Công ty» HIỆN HÀNH — chỉ trả cho người giữ quyền Đối tác (form xét lựa chọn «Trả lúc check-in»); văn phòng: null.
   */
  congTyThu: boolean | null;
  /**
   * ADR-0230 Đ1 mục 5: đơn đang soạn (mã dịch vụ gửi kèm) đủ điều kiện «Trả sau theo dịch vụ» cho bên đặt này ⇒ số giờ trả; không đủ / không gửi dịch vụ ⇒ null.
   * Chỉ số giờ — không bao giờ kèm danh sách dấu.
   */
  traSauDichVu: { gioTra: number } | null;
  /**
   * ADR-0257 Đ5.2, Đ5.3: bên đặt đang chờ Tour Đảo hậu kiểm (hồ sơ do máy mở tài khoản) ⇒ form ẩn Trả sau và «Trả lúc check-in», hiện câu Đ5.7. Chỉ đúng / sai của chính bên đặt
   * đang hỏi — cổng thật vẫn ở máy chủ (`quyetTraSau`, `checkinTheoBenDat`).
   */
  choHauKiem: boolean;
}
/** «Trả sau của tôi» (ADR-0173 Đ3 mục 3): hồ sơ của phiên; `toChuc` (ADR-0213 Đ5, Task 12) = cùng các số cho từng tổ chức người gọi là người quản lý có hiệu lực (thành viên: rỗng). */
export interface TraSauCuaToiResponse {
  coHanMuc: boolean;
  hanMuc: number | null;
  gioTra: number | null;
  gioAnHan: number | null;
  /** Nợ của các đơn Trả sau THEO HẠN MỨC — số duy nhất trừ vào hạn mức (ADR-0230 Đ1 mục 4). */
  dangNo: number;
  /** Nợ của các đơn Trả sau theo dịch vụ — không trừ vào hạn mức. */
  dangNoDichVu: number;
  conDuocDung: number | null;
  don: DonNoTraSauDto[];
  toChuc: TraSauToChucDto[];
}
/** Trả sau của MỘT tổ chức người gọi quản lý (ADR-0213 Đ5): hạn mức, đang nợ, còn được dùng, từng đơn nợ — như phần hồ sơ của phiên. Tên tổ chức đọc ở `GET /api/to-chuc/cua-toi`. */
export interface TraSauToChucDto {
  partyId: string;
  coHanMuc: boolean;
  hanMuc: number | null;
  gioTra: number | null;
  gioAnHan: number | null;
  /** Nợ của các đơn Trả sau THEO HẠN MỨC — số duy nhất trừ vào hạn mức (ADR-0230 Đ1 mục 4). */
  dangNo: number;
  /** Nợ của các đơn Trả sau theo dịch vụ — không trừ vào hạn mức. */
  dangNoDichVu: number;
  conDuocDung: number | null;
  don: DonNoTraSauDto[];
}
/** Lùi hạn trả một đơn (ADR-0173 Đ1 mục 3): `hanMoi` mốc ISO; `lyDo` bắt buộc. */
export interface NoiHanTraSauInput { hanMoi: string; lyDo: string }
// ---- Bán hàng phụ trách đơn (ADR-0142) ------------------------------------------------------------------------------------------------------------------
/** `GET /api/dispatch/ban-hang-moi`: người mời được làm Bán hàng phụ trách — CHỈ mã tài khoản + tên (không SĐT, không email). */
export interface BanHangMoiResponse { banHang: { staffId: string; name: string }[] }
/**
 * `GET /api/dispatch/ban-hang?orderIds=…` — một phần tử cho MỖI đơn người gọi xem được. Đối tác / Thực tập chỉ nhận TÊN Bán hàng phụ trách (không `staffId`, `loiMoi` luôn null).
 * `loiMoi.conPhut` = phút giờ hành chính còn lại của ưu tiên (đã hết ưu tiên hoặc người được mời mất quyền ⇒ `loiMoi` = null).
 */
export interface BanHangDonDto {
  banHang: { staffId?: string | null; name: string } | null;
  loiMoi: { staffId: string | null; name: string; conPhut: number } | null;
  laBanHangPhuTrach: boolean;
}
export type BanHangCuaDonResponse = Record<string, BanHangDonDto>;
/** Trả lời của `POST /api/orders/:id/ban-hang/nhan`, `…/tu-choi`, `PUT …/ban-hang`. */
export interface BanHangGhiResponse { ok: true; banHang: { staffId: string | null; name: string } | null }
/** `PUT /api/orders/:id/ban-hang`: `staffId` null = bỏ trống ô. */
export interface DoiBanHangBody { staffId: string | null }
/** Thẻ «Đơn chưa có Bán hàng phụ trách» của Trang chủ (ADR-0142 Đ6). Không tên khách, không SĐT. */
export interface TheDonDto {
  orderId: string;
  orderCode: string;
  /** Lúc đơn được ghi nhận (xác nhận, hoặc lúc gửi yêu cầu xác nhận). */
  ghiNhanLuc: string;
  /** Đơn còn chờ xác nhận (nháp có yêu cầu mở). */
  choXacNhan: boolean;
  ngayDi: string | null;
  dichVu: string[];
  /** Người xem là người lập đơn này (thẻ hiện chữ «đang chờ văn phòng nhận»). */
  laCuaToi: boolean;
}
/** `GET /api/orders/chua-co-ban-hang`. `soDonChoXacNhanAn` = đơn chờ xác nhận mà người xem (Kế toán) chỉ được biết SỐ LƯỢNG. */
export interface ChuaCoBanHangResponse { don: TheDonDto[]; soDonChoXacNhanAn: number }
/** `GET`/`POST /api/cai-dat/ban-hang-phu-trach`: dòng chính sách hiện hành. `doiDuoc` = người gọi giữ `settings.ops`. */
export interface BanHangChinhSachResponse { phutUuTien: number; tuPhut: number; denPhut: number; mocPhatHanh: string | null; doiDuoc: boolean }
/** `GET`/`POST /api/kenh-thu-doi-tac` (ADR-0178 Đ1 mục 1): công tắc «Khách của đối tác trả cho Công ty». `congTyThu` = Bật; `tuLuc` = lúc dòng hiện hành có hiệu lực (null = chưa ai đổi, mặc định Bật). `lichSu` mới nhất trước. */
export interface KenhThuDoiTacDto { congTyThu: boolean; tuLuc: string | null; lichSu: { congTyThu: boolean; tuLuc: string; nguoiDoi: string }[] }

/**
 * `GET /api/tra-sau/dich-vu` (ADR-0178 Đ2 mục 1, ADR-0230 Đ1 mục 1): các dấu «Trả sau theo dịch vụ» đang mở. `ten` = tên nhóm / dịch vụ (rỗng nếu đích đã rời danh mục);
 * `tuLuc` = lúc dòng mở có hiệu lực; `canhBao` = câu báo khi đơn có đích này sẽ không đủ điều kiện (vé hãng ngoài, không «Có vé», nhóm có vé hãng ngoài), null = không.
 */
export interface DauTraSauDichVuDto { targetKind: "GROUP" | "SERVICE"; targetCode: string; ten: string; gioTra: number; gioAnHan: number; tuLuc: string; canhBao: string | null }
export interface DauTraSauDichVuResponse { dau: DauTraSauDichVuDto[] }
/** Danh mục cho dấu «Trả sau theo dịch vụ» — gốc lắp ráp tiêm từ `catalog` (billing không import catalog). «Có vé», «Vé do ai phát» là giá trị ĐÃ GỘP. */
/** `GET /api/tra-luc-checkin/dich-vu` (ADR-0237): dấu «Trả lúc check-in» đang mở. `allowed` = cho / không cho; `tuLuc` = lúc đặt. Bản `…/cho-form` chỉ mang ba khoá đầu. */
export interface DauCheckinDichVuDto { targetKind: "GROUP" | "SERVICE"; targetCode: string; allowed: boolean; tuLuc?: string }
export interface DauCheckinDichVuResponse { dau: DauCheckinDichVuDto[] }

export interface DanhMucTraSauDichVu {
  dichVu: ReadonlyMap<string, { ten: string; nhom: string | null; coVe: boolean; nguonVe: "HANG_NGOAI" | "TOUR_DAO" }>;
  nhom: ReadonlyMap<string, { ten: string; dangBat: boolean }>;
}

/**
 * Phiếu đăng ký của CHÍNH người đăng ký (`GET`, `PUT /api/dang-ky/phieu`, `POST …/gui`, `…/rut`; ADR-0206 Đ6). KHÔNG mang số giấy tờ đủ, nơi cấp, số điện thoại, email, khoá kho:
 * bản khai trước chỉ có số che; điện thoại chỉ «đã khai hay chưa»; tệp chỉ «đã gửi / chưa tải xong» theo ô.
 */
export interface PhieuDangKyDto {
  maPhieu: string;
  trangThai: "DANG_DIEN" | "CHO_XAC_MINH" | "CAN_BO_SUNG" | "CHO_DUYET" | "DA_DUYET" | "TU_CHOI" | "DA_RUT" | "HET_HAN";
  nhanTrangThai: string;
  /** Đúng khi phiếu không sửa, gửi được nữa (chỉ ĐANG ĐIỀN và CẦN BỔ SUNG sửa được). */
  chiXem: boolean;
  loai: { ma: string; ten: string } | null;
  /** Số bản khai đã gửi (0 khi chưa gửi lần nào). */
  phienBan: number;
  guiLuc: string | null;
  hanLuc: string | null;
  lyDo: { ma: string; cau: string } | null;
  tep: { o: string; trangThai: "DA_GUI" | "CHUA_TAI_XONG" }[];
  banKhaiTruoc: {
    hoTen: string;
    gioiTinh: string | null;
    ngaySinh: string | null;
    diaChi: string | null;
    daKhaiDienThoai: boolean;
    giayTo: { loai: string; soChe: string | null; hang: string | null; ngayCap: string | null; hetHan: string | null } | null;
  } | null;
  /** Vai của tổ chức đã chọn ở lưu nháp (ADR-0212 Đ4; `dk_registration.org_role_code`); null = chưa chọn. Khoá sau lần gửi đầu như `loai`. */
  loaiToChuc: { ma: string; ten: string } | null;
  /**
   * Phần tổ chức của bản khai MỚI NHẤT (chỉ phiếu CẦN BỔ SUNG, như `banKhaiTruoc`); null = không có / đã ẩn danh. KHÔNG BAO GIỜ mang mã số thuế, số GPKD, số giấy phép, nơi cấp,
   * số điện thoại đầy đủ (N3 / N2, ADR-0212 Đ7): chỉ số che từ khoá chuẩn hoá và cờ «đã khai điện thoại».
   */
  toChuc: {
    tenToChuc: string;
    tenPhapLy: string | null;
    maSoThueChe: string | null;
    diaChi: string | null;
    emailHoaDon: string | null;
    daKhaiDienThoai: boolean;
    gpkd: { soChe: string | null; ngayCap: string | null };
    giayPhepThem: { loai: string; soChe: string | null; ngayCap: string | null; hetHan: string | null } | null;
  } | null;
}
/**
 * Thân trả về của `POST /api/dang-ky/phieu/gui` KHI máy vừa mở tài khoản ngay (ADR-0257 Đ1, Task 3). Mọi ca khác trả `PhieuDangKyDto` như hôm nay (nhận ra bằng `taiKhoanDaMo`).
 * Định danh đăng nhập CHỈ ở dạng che (trang tự điền sẵn từ chữ người dùng vừa gõ); không PIN, không mã tài khoản. Phiên đăng ký kết thúc cùng phản hồi (cookie Max-Age=0).
 */
export interface TaiKhoanDaMoDto {
  taiKhoanDaMo: true;
  maPhieu: string;
  trangThai: "DA_DUYET";
  nhanTrangThai: string;
  dangNhap: { soDienThoai: string; email: string };
}

/** Chương trình miễn phí đưa đón (ADR-0218 Đ2): một dòng của danh sách ở màn phí đưa đón. */
export interface ChuongTrinhPhiDonDto {
  id: string; ten: string; phamVi: "ALL" | "SERVICES" | "PARTNERS"; tuNgay: string; denNgay: string; gomXeRieng: boolean;
  dichVu: { code: string; name: string }[]; doiTac: { id: string; name: string }[]; taoLuc: string; ketThucLuc: string | null;
}
export interface ChuongTrinhPhiDonResponse { chuongTrinh: ChuongTrinhPhiDonDto[] }
export interface ChuongTrinhPhiDonRequest { name: string; scope: "ALL" | "SERVICES" | "PARTNERS"; tripFrom: string; tripTo: string; includePrivate: boolean; services?: string[]; parties?: string[] }
export interface ChuongTrinhPhiDonGhiResponse { chuongTrinh: ChuongTrinhPhiDonDto }
