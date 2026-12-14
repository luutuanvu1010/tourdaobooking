// «Quên mã PIN» qua email đăng nhập (ADR-0263 Đ1, Đ2; đặc tả 2026-12-10). Hai bước công khai, không cấp phiên — tệp này là phần của auth: trần, mã, thư.
//   guiMaQuenPin  — đặt chỗ hai trần (theo địa chỉ, theo địa chỉ mạng) CHO MỌI CA → tra tài khoản → ca hợp lệ: MỘT lô [huỷ mã đang mở → chèn mã mới] có trần toàn Nền tảng
//                   → hẹn gửi thư trong `exec.waitUntil`. Mọi ca khác (email lạ, ngưng, chưa kích hoạt, Thùng rác, Toàn quyền, vượt trần toàn Nền tảng): CÙNG «ok», không thư.
//   kiemMaQuenPin — đặt chỗ trần theo địa chỉ mạng → tra tài khoản (vẫn đủ điều kiện Đ1) → mã đang mở → MỘT câu tiêu có điều kiện (đúng mã, đúng băm địa chỉ, còn hạn,
//                   chưa đủ 5 lần). Đúng ⇒ trả tài khoản; người gọi (route của accounts) chạy MỘT lô {đặt PIN, kết thúc mọi phiên, thu hồi máy được tin, gỡ khoá, nhật ký}.
// Tài khoản tra qua hàm `tim` do auth/index.ts truyền (đọc `staff` qua hàm công bố — tệp này chạy được bằng `node --test` nên không import thư mục module).
// KHÔNG BAO GIỜ đưa mã, địa chỉ, địa chỉ mạng hay câu lỗi của nhà cung cấp thư vào nhật ký, log, kết quả trả về.
// Mọi khoá trần là khoá RIÊNG (`quen-pin-nhan:`, `quen-pin-ip:`), không chung `phone:` / `email:` / `mfa:` / `email-dn*` / `dk:` (ADR-0263 Đ2.3).
import { cauHinhThu, guiThu } from "../../shared/gui-thu.ts";
import { dbNgoaiVe } from "../../shared/lan-gui-boc.ts";
import { reserveAttempts } from "./throttle.ts";
import { khoaBamAuth } from "./khoa-bam.ts";
import { EMAIL_CODE_TTL_MS, emailCodeHash, newEmailCode } from "./mfa-email.ts";
import { pinResetCodeBumpStatement, pinResetCodeInsertStatement, pinResetCodeOpen, pinResetCodeRevokeOpenStatement, pinResetCodeTryStatement } from "./quen-ma-pin-repo.ts";

/** Trần (ADR-0263 Đ2.3). Hai trần đầu cửa sổ 15 phút (bộ đếm login_attempt); trần toàn Nền tảng cửa sổ một giờ, đếm dòng của aut_pin_reset_code. 5 lần sai mỗi mã: CHECK của bảng. */
export const QUEN_PIN_NHAN_LIMIT = 3; // thư mỗi địa chỉ mỗi 15 phút
export const QUEN_PIN_IP_LIMIT = 10; // lần (gửi mã + đặt PIN) mỗi địa chỉ mạng mỗi 15 phút
export const QUEN_PIN_GLOBAL_LIMIT = 60; // thư toàn Nền tảng mỗi giờ
const GIO_MS = 60 * 60_000;

/** `bam` = khoaBamAuth(SESSION_SECRET, "quen-pin", email) — khoá không chứa địa chỉ thô. */
export const quenPinNhanKey = (bam: string): string => `quen-pin-nhan:${bam}`;
/** `bam` = khoaBamAuth(SESSION_SECRET, "quen-pin-ip", địa chỉ mạng). */
export const quenPinIpKey = (bam: string): string => `quen-pin-ip:${bam}`;

/** Tài khoản theo email đăng nhập, đúng những gì Đ1 cần. */
export type TaiKhoanTheoEmail = { id: string; phone: string; active: boolean; permissions: readonly string[]; trongThungRac: boolean };
export type TimTaiKhoan = (email: string) => Promise<TaiKhoanTheoEmail | null>;

/** Đ1 (luật thuần): đang hoạt động (tài khoản chưa kích hoạt có active = 0), không ở Thùng rác, không giữ Toàn quyền (câu 2-a). Có email đăng nhập: `tim` chỉ tra theo cột đó. */
export const duDieuKienQuenPin = (t: TaiKhoanTheoEmail | null): t is TaiKhoanTheoEmail =>
  t !== null && t.active && !t.trongThungRac && !t.permissions.includes("SUPER_ADMIN");

/**
 * Thư mã (tiếng Việt có dấu). Chữ CHỜ CHỦ CHỌN (bảng tham chiếu: «Thư mã đặt lại mã PIN», cho-chon). Mẫu RIÊNG. KHÔNG liên kết, `http`, tên miền; mã không ở chủ đề.
 */
export function thuMaQuenPin(code: string): { subject: string; text: string; html: string } {
  const DONG_1 = "Mã đặt lại mã PIN Nền tảng Tour Đảo của bạn là:";
  const DONG_2 = "Mã dùng được trong 10 phút. Nếu bạn không yêu cầu đặt lại mã PIN, hãy bỏ qua thư và không đưa mã cho ai.";
  return {
    subject: "Đặt lại mã PIN Nền tảng Tour Đảo",
    text: `${DONG_1} ${code}\n\n${DONG_2}\n`,
    html: `<p>${escHtml(DONG_1)} <strong>${escHtml(code)}</strong></p><p>${escHtml(DONG_2)}</p>`,
  };
}
const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => ESC[c]!);

/** Thư BÁO sau khi mã PIN đã được đặt lại (rà soát 14/12/2026, mục 7). Chữ CHỜ CHỦ CHỌN. Không mã, không PIN, không liên kết. */
export function thuBaoDaDatLaiPin(): { subject: string; text: string; html: string } {
  const DONG_1 = "Mã PIN đăng nhập Nền tảng Tour Đảo của bạn vừa được đặt lại bằng mã gửi tới email này.";
  const DONG_2 = "Nếu không phải bạn làm, hãy liên hệ Tour Đảo ngay để được khoá tài khoản.";
  return { subject: "Mã PIN Nền tảng Tour Đảo vừa được đặt lại", text: `${DONG_1}\n\n${DONG_2}\n`, html: `<p>${escHtml(DONG_1)}</p><p>${escHtml(DONG_2)}</p>` };
}
/** Hẹn gửi thư báo trong `exec.waitUntil` (không chặn phản hồi). `email` = email đăng nhập vừa dùng để nhận mã. Gửi hỏng: chỉ log lý do cố định — PIN đã đổi xong, không hoàn tác. */
export function baoDaDatLaiPin(env: Env, exec: ExecutionContext, email: string): void {
  exec.waitUntil((async () => {
    const gui = await guiThu(cauHinhThu(env as Parameters<typeof cauHinhThu>[0]), { to: email, ...thuBaoDaDatLaiPin() });
    if (!gui.ok) console.error(JSON.stringify({ level: "error", event: "quen_pin_notice_mail_failed", message: gui.lyDo }));
  })().catch((e: unknown) => console.error(JSON.stringify({ level: "error", event: "quen_pin_notice_mail_failed", message: e instanceof Error ? e.name : "unknown" }))));
}

export type KetQuaGuiMaQuenPin = { kq: "ok" } | { kq: "qua-tran"; retryAfterSeconds: number };

/**
 * Bước 1. `email` ĐÃ chuẩn hoá (chuanHoaEmailMoi — việc của route); `ip` = cf-connecting-ip. Hai trần đặt chỗ TRƯỚC khi tra tài khoản, cho mọi ca, nên mọi ca làm cùng số bước
 * đếm; vượt hai trần này không phụ thuộc tài khoản nào nên được nói «thử lại sau». Trần toàn Nền tảng chỉ đếm mã thật nên vượt nó trả CÙNG «ok» (không lộ email nào có tài khoản).
 * Thư gửi trong `exec.waitUntil` (thời gian gửi không lộ ra qua thời gian trả lời; khuôn xinMa của dang-ky). Gửi hỏng: dòng mã còn (tự hết hạn), log chỉ lý do cố định.
 * - NGOÀI VÉ (ADR-0094, T17 — mục có tên trong src/shared/lan-gui-no.ts): bộ đếm và dòng mã ghi thẳng D1 gốc. Route công khai, không có lô ghi mang vé.
 */
export async function guiMaQuenPin(env: Env, exec: ExecutionContext, tim: TimTaiKhoan, email: string, ip: string, nowMs: number = Date.now()): Promise<KetQuaGuiMaQuenPin> {
  const db = dbNgoaiVe(env.DB);
  const [emailHash, ipHash] = await Promise.all([khoaBamAuth(env.SESSION_SECRET, "quen-pin", email), khoaBamAuth(env.SESSION_SECRET, "quen-pin-ip", ip)]);
  const dat = await reserveAttempts(db, [{ key: quenPinNhanKey(emailHash), max: QUEN_PIN_NHAN_LIMIT }, { key: quenPinIpKey(ipHash), max: QUEN_PIN_IP_LIMIT }], nowMs);
  if (!dat.allowed) return { kq: "qua-tran", retryAfterSeconds: dat.retryAfterSeconds };
  const tk = await tim(email);
  if (!duDieuKienQuenPin(tk)) return { kq: "ok" };
  const id = crypto.randomUUID();
  const code = newEmailCode();
  const at = new Date(nowMs).toISOString();
  const since = new Date(nowMs - GIO_MS).toISOString();
  const [, chen] = await db.batch([
    pinResetCodeRevokeOpenStatement(db, { staffId: tk.id, at, since, tran: QUEN_PIN_GLOBAL_LIMIT }),
    pinResetCodeInsertStatement(db, {
      id, staffId: tk.id, emailHash, codeHash: await emailCodeHash(tk.id, id, code), at, expiresAt: new Date(nowMs + EMAIL_CODE_TTL_MS).toISOString(), since, tran: QUEN_PIN_GLOBAL_LIMIT,
    }),
  ]);
  if ((chen?.meta.changes ?? 0) !== 1) {
    console.warn(JSON.stringify({ level: "warn", event: "quen_pin_global_limit" }));
    return { kq: "ok" };
  }
  exec.waitUntil((async () => {
    const gui = await guiThu(cauHinhThu(env as Parameters<typeof cauHinhThu>[0]), { to: email, ...thuMaQuenPin(code) });
    if (!gui.ok) console.error(JSON.stringify({ level: "error", event: "quen_pin_mail_failed", message: gui.lyDo }));
  })().catch((e: unknown) => console.error(JSON.stringify({ level: "error", event: "quen_pin_mail_failed", message: e instanceof Error ? e.name : "unknown" }))));
  return { kq: "ok" };
}

export type KetQuaKiemMaQuenPin = { kq: "ok"; taiKhoan: { id: string; phone: string } } | { kq: "sai" } | { kq: "khoa"; retryAfterSeconds: number };

/**
 * Bước 2 (route gọi SAU khi đã kiểm PIN mới — PIN mới sai không đốt mã). Mọi ca không đạt — email lạ, tài khoản hết đủ điều kiện Đ1, không mã, mã hết hạn, đủ 5 lần, sai mã, sai
 * địa chỉ — CÙNG `sai` (không phân biệt «hết hạn» để không lộ email nào đã xin mã). Sai mã thật thì đếm một lần sai cho mã đó.
 * - NGOÀI VÉ (ADR-0094, T17): đặt chỗ lượt thử, tiêu / đếm sai mã ghi TRƯỚC lô chính của route và phải ghi cả khi lô chính hỏng (chống dùng lại mã).
 */
export async function kiemMaQuenPin(env: Env, tim: TimTaiKhoan, email: string, ma: unknown, ip: string, nowMs: number = Date.now()): Promise<KetQuaKiemMaQuenPin> {
  const db = dbNgoaiVe(env.DB);
  const dat = await reserveAttempts(db, [{ key: quenPinIpKey(await khoaBamAuth(env.SESSION_SECRET, "quen-pin-ip", ip)), max: QUEN_PIN_IP_LIMIT }], nowMs);
  if (!dat.allowed) return { kq: "khoa", retryAfterSeconds: dat.retryAfterSeconds };
  const tk = await tim(email);
  if (!duDieuKienQuenPin(tk)) return { kq: "sai" };
  const at = new Date(nowMs).toISOString();
  const dong = await pinResetCodeOpen(db, tk.id);
  if (!dong || dong.expires_at <= at || dong.attempts >= 5) return { kq: "sai" };
  const code = typeof ma === "string" ? ma.trim() : "";
  if (/^\d{6}$/.test(code)) {
    const r = await pinResetCodeTryStatement(db, {
      id: dong.id, staffId: tk.id, codeHash: await emailCodeHash(tk.id, dong.id, code), at, emailHash: await khoaBamAuth(env.SESSION_SECRET, "quen-pin", email),
    }).run();
    if (r.meta.changes === 1) return { kq: "ok", taiKhoan: { id: tk.id, phone: tk.phone } };
  }
  await pinResetCodeBumpStatement(db, dong.id, at).run();
  return { kq: "sai" };
}
