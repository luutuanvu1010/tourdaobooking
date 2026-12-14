// Luật thuần của quản lý tài khoản nhân viên, không I/O.
import { isExternalPermission, type PermissionCode } from "../../shared/permissions.ts";
import { isValidPin } from "./phone.ts";

import { ROLES, canManageAccount, type RoleCode } from "../../shared/roles.ts";

/**
 * Cấp bậc quản lý tài khoản (ADR-0014 điều 8 + ADR-0071 điều 1c) — luật ở `src/shared/roles.ts` (MỘT nguồn cho máy chủ và giao diện). Dùng cho:
 * mở/đình chỉ/sửa/khôi phục tài khoản, đặt lại mã/mở khoá, đổi tập quyền (`accounts/index.ts`).
 */
export { canManageAccount };

/** PIN quá dễ đoán: cả 6 số giống nhau hoặc chạy liên tiếp tăng/giảm, kể cả cuộn vòng (000000, 123456, 654321, 890123…). */
export function isWeakPin(pin: string): boolean {
  return /^(\d)\1{5}$/.test(pin) || "01234567890123456789".includes(pin) || "98765432109876543210".includes(pin);
}

/** PIN mới khi KHÔNG có PIN cũ để so (đặt PIN bằng Face ID, ADR-0016 điều 2b): vẫn chặn PIN sai dạng và PIN dễ đoán. */
export function validateFreshPin(pin: unknown): string | null {
  if (!isValidPin(pin)) return "PIN mới phải gồm đúng 6 chữ số.";
  if (isWeakPin(pin)) return "PIN mới quá dễ đoán (ví dụ 123456, 111111). Hãy chọn PIN khác.";
  return null;
}

/** Sinh PIN 6 chữ số ngẫu nhiên có kiểm soát (rejection sampling, không thiên lệch), bỏ PIN yếu. `random` để test được. */
export function generatePin(random: (max: number) => number = randomBelow): string {
  for (;;) {
    const pin = String(random(1_000_000)).padStart(6, "0");
    if (!isWeakPin(pin)) return pin;
  }
}

function randomBelow(max: number): number {
  const limit = 0x1_0000_0000 - (0x1_0000_0000 % max);
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0]! < limit) return buf[0]! % max;
  }
}

/** Câu 409 khi lần đổi làm hết Toàn quyền đang hoạt động (khuôn nguyên văn câu «quản trị viên cuối»); route `accounts` dùng lại đúng chữ này cho câu bảo vệ trong lô ghi. */
export const CAU_TOAN_QUYEN_CUOI = "Hệ thống phải còn ít nhất một Quản trị hệ thống đang hoạt động.";

/** ADR-0270: câu 409 khi một lần đổi làm tài khoản gốc mất quyền Quản trị hệ thống, bị ngưng hoặc bị xoá. Một nguồn cho mọi cửa ghi (accounts) và giao diện. */
export const CAU_TAI_KHOAN_GOC = "Đây là tài khoản gốc của Nền tảng. Không ai gỡ được quyền Quản trị hệ thống, ngưng hay xoá tài khoản này.";

const sameSet = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x) => b.includes(x));

/**
 * Kiểm tra một thay đổi tài khoản do `actorId` thực hiện. Trả thông báo lỗi, hoặc null nếu hợp lệ.
 * - Không tự ngưng hoặc tự đổi quyền của chính mình (tránh tự khoá).
 * - Không để hệ thống hết quản trị viên hoạt động (không còn ai vào bảng Admin để sửa) — quản trị viên = tài khoản đang hoạt động có quyền ADMIN.
 * - Không để hệ thống hết Toàn quyền đang hoạt động: `otherActiveSuperAdminCount` = số Toàn quyền hoạt động KHÁC `target` (cùng định nghĩa với lệnh Xoá tài khoản —
 *   `demToanQuyenConLai` của repository). Bỏ qua tham số = không kiểm (chỉ các bài cũ); mọi route ghi đều truyền.
 * - ADR-0270: `target` là tài khoản gốc (`laTaiKhoanGoc`) thì không lần đổi nào được làm nó mất SUPER_ADMIN hay bị ngưng — kể cả do chính nó làm. Xét TRƯỚC luật «tự đổi
 *   quyền của mình» để tài khoản gốc nhận đúng câu về tài khoản gốc. Bỏ qua tham số = không phải gốc (các bài cũ); mọi route ghi đều truyền. Trigger `goc_*` là lưới cuối.
 */
export function checkAccountChange(
  actorId: string,
  target: { id: string; permissions: readonly PermissionCode[]; active: boolean },
  next: { permissions?: readonly PermissionCode[]; active?: boolean },
  activeAdminCount: number,
  otherActiveSuperAdminCount: number = Number.POSITIVE_INFINITY,
  laTaiKhoanGoc = false,
): string | null {
  const nextPermissions = next.permissions ?? target.permissions;
  const nextActive = next.active ?? target.active;
  const permissionsChanged = next.permissions !== undefined && !sameSet(next.permissions, target.permissions);
  const losesAdmin = target.permissions.includes("ADMIN") && target.active && (!nextPermissions.includes("ADMIN") || !nextActive);
  const losesSuperAdmin = target.permissions.includes("SUPER_ADMIN") && target.active && (!nextPermissions.includes("SUPER_ADMIN") || !nextActive);
  if (laTaiKhoanGoc && (!nextPermissions.includes("SUPER_ADMIN") || !nextActive)) return CAU_TAI_KHOAN_GOC;
  if (target.id === actorId && (nextActive === false || permissionsChanged)) {
    return "Không thể tự ngưng hoặc tự đổi quyền của chính mình. Hãy nhờ một quản trị viên khác.";
  }
  if (losesAdmin && activeAdminCount <= 1) return "Hệ thống phải còn ít nhất một quản trị viên đang hoạt động.";
  if (losesSuperAdmin && otherActiveSuperAdminCount <= 0) return CAU_TOAN_QUYEN_CUOI;
  return null;
}

/**
 * ADR-0013 điều 2 + ADR-0014 điều 8: hồ sơ gắn tài khoản `target` (null = không gắn) — người gọi có quản được tài khoản đó không.
 * Cùng luật với `mayManage` ở màn Nhân viên: chính mình, hoặc `canManageAccount`. Chỉ là KẾT LUẬN cấp bậc; ô `party.staff.write`
 * vẫn phải được route hỏi bằng `can()` (SALES tự mình → manageable nhưng ô = none).
 */
export function partyAccountVerdict(
  actor: { id: string; permissions: readonly PermissionCode[] },
  target: { id: string; permissions: readonly PermissionCode[] } | null,
): { linked: false } | { linked: true; manageable: boolean } {
  if (!target) return { linked: false };
  return { linked: true, manageable: actor.id === target.id || canManageAccount(actor.permissions, target.permissions) };
}

/**
 * ADR-0117 lần 1, điều 4 — vế 3 của luật «hồ sơ nội bộ»: tài khoản mang ít nhất một quyền KHÔNG thuộc nhóm bên ngoài (đọc hằng EXTERNAL_PERMISSIONS qua
 * isExternalPermission — không tập thứ hai). Tài khoản Đối tác / Tài xế đối tác thuần → false (đối tác thuần vẫn mang được loại đối tác).
 */
export const coQuyenNoiBo = (perms: readonly PermissionCode[]): boolean => perms.some((p) => !isExternalPermission(p));

/** ADR-0074 điều 1: số ngày ân hạn để tài khoản nội bộ tự bật bảo mật hai lớp. */
export const MFA_GRACE_DAYS = 14;
/**
 * Hạn ân hạn ghi CÙNG lô tạo tài khoản (ADR-0074 điều 1, kế hoạch Phần B Task 6 dòng "Tạo tài khoản nội bộ"): nội bộ → lúc tạo + 14 ngày (ISO UTC);
 * chỉ có quyền bên ngoài → null (không bắt buộc lớp hai). Cùng luật «nội bộ» với `coQuyenNoiBo` và migration 0101.
 */
export const mfaGraceOnCreate = (perms: readonly PermissionCode[], nowMs: number): string | null =>
  coQuyenNoiBo(perms) ? new Date(nowMs + MFA_GRACE_DAYS * 86_400_000).toISOString() : null;
/**
 * ADR-0074 điều 1 (bổ sung chủ xác nhận 2026-10-01; kế hoạch Task 6; vòng sửa 1 — điều phối quyết): đổi quyền / vai làm tài khoản TỪ không nội bộ THÀNH nội
 * bộ mà chưa có yếu tố sống:
 * - hạn ân hạn đang NULL (chưa từng có) → `anHan` = lúc đổi + 14 ngày (câu ghi chỉ đặt khi cột còn NULL);
 * - hạn đã qua (≤ lúc đổi) → KHÔNG gia hạn tự động (người đó đi đường Quản trị tắt lớp hai → cửa sổ 24 giờ), và `ketThucPhien` = true: mọi phiên cấp trong giai
 *   đoạn "bên ngoài" (không bị hỏi lớp hai) phải kết thúc trong CÙNG lô — không thì tài khoản nội bộ hết hạn vẫn dùng phiên cũ, lách cổng lớp hai;
 * - hạn còn → không làm gì.
 * Lô có câu chốt gỡ ADMIN không bao giờ cần (TRƯỚC đã nội bộ) — route chỉ nối vào lô không chốt.
 */
export function mfaKhiThanhNoiBo(
  before: readonly PermissionCode[], after: readonly PermissionCode[], coYeuTo: boolean, graceUntil: string | null, nowMs: number,
): { anHan: string | null; ketThucPhien: boolean } {
  return mfaSauDoiQuyen(before, after, coYeuTo, false, graceUntil, nowMs);
}
/**
 * Luật chung của lô đổi quyền / vai (ADR-0074 điều 1, 7; Phần C Task 3). `coYeuToSauLo` = còn yếu tố sống SAU lô (đã trừ yếu tố email mà chính lô kết thúc);
 * `vuaMatEmail` = lô kết thúc yếu tố email vì quyền sau có Quản trị / Toàn quyền / Kế toán. Áp ba nhánh ân hạn khi sau lô là nội bộ, không còn yếu tố, VÀ
 * (trước không nội bộ HOẶC lô vừa lấy mất yếu tố email):
 * - hạn NULL → `anHan` = lúc đổi + 14 ngày (câu ghi chỉ đặt khi cột còn NULL);
 * - hạn đã qua (≤ lúc đổi) → KHÔNG gia hạn (đường Quản trị tắt lớp hai → cửa sổ 24 giờ) và `ketThucPhien` = true (phiên không còn được yếu tố nào đỡ);
 * - hạn còn → không làm gì.
 */
export function mfaSauDoiQuyen(
  before: readonly PermissionCode[], after: readonly PermissionCode[], coYeuToSauLo: boolean, vuaMatEmail: boolean, graceUntil: string | null, nowMs: number,
): { anHan: string | null; ketThucPhien: boolean } {
  if (coYeuToSauLo || !coQuyenNoiBo(after) || (coQuyenNoiBo(before) && !vuaMatEmail)) return { anHan: null, ketThucPhien: false };
  if (graceUntil === null) return { anHan: new Date(nowMs + MFA_GRACE_DAYS * 86_400_000).toISOString(), ketThucPhien: false };
  return { anHan: null, ketThucPhien: graceUntil <= new Date(nowMs).toISOString() };
}
/**
 * Kích hoạt lại tài khoản nội bộ chưa có yếu tố → lúc kích hoạt + 14 ngày, CHỈ khi hạn đang NULL (kế hoạch Task 6, nhóm (b): tài khoản đang ngưng lúc migration
 * 0101 chạy không có ân hạn; Nhân sự kích hoạt được nhưng không làm hỗ trợ đăng nhập — ADR-0071 điều 1e). Hạn đã qua thì không gia hạn (vòng sửa 1): đi đường
 * Quản trị tắt lớp hai. Câu ghi tự giữ điều kiện "hạn NULL".
 */
export const mfaGraceOnReactivate = (perms: readonly PermissionCode[], coYeuTo: boolean, nowMs: number): string | null =>
  coYeuTo ? null : mfaGraceOnCreate(perms, nowMs);
/** ADR-0074 điều 5 / đặc tả §4.5: cửa sổ bật lại ngay ở bước đăng nhập sau khi Quản trị/Toàn quyền tắt lớp hai. */
export const MFA_ENROLL_WINDOW_MS = 24 * 3_600_000;

/** Câu chặn chiều 2 — KHÔNG nêu tên loại hay nhãn (Nhân sự không giữ party.view nhận đúng câu này — ADR-0117 điều 4). */
export const KHONG_NHAN_VAI_NOI_BO = "Hồ sơ này không nhận thêm vai trò nội bộ vào lúc này.";

/**
 * ADR-0117 điều 4, chiều 2: hồ sơ đang mang loại đối tác được hưởng (`nhanDoiTac`) không nhận vai nhóm INTERNAL hay quyền nội bộ. Máy chủ gọi TRƯỚC mọi
 * lô ghi (PUT /api/staff/:id/roles chạy hai lô ở nhánh gỡ ADMIN — trigger chỉ là lưới cuối). null = được.
 */
export function moNoiBoChoHoSoCoNhanProblem(v: { nhanDoiTac: boolean; vaiTiep: readonly RoleCode[]; quyenTiep: readonly PermissionCode[] }): string | null {
  if (!v.nhanDoiTac) return null;
  return v.vaiTiep.some((c) => ROLES[c].group === "INTERNAL") || coQuyenNoiBo(v.quyenTiep) ? KHONG_NHAN_VAI_NOI_BO : null;
}
