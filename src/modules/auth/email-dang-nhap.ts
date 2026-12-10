// Mã email cho việc «mọi tài khoản tự thêm email đăng nhập» (ADR-0259 Đ2, Đ3 trần; kế hoạch Task 2). Hai hàm công bố qua index.ts cho route của accounts (Task 4):
//   guiMaEmailDangNhap — ba trần thư → [huỷ mã đang mở → chèn mã mới (băm)] → gửi thư mẫu riêng;
//   kiemMaEmailDangNhap — trần lần sai theo tài khoản → so mã + băm địa chỉ + hạn → TIÊU mã (cách (b) của ADR Đ2.2, phán quyết R1: người gọi chạy SAU đó MỘT lô
//                         {ghi staff.login_email của module staff, dòng nhật ký}).
// Email người gọi truyền vào ĐÃ chuẩn hoá (khuôn chặt + chuanHoaEmailDangNhap — việc của route); hai hàm tự tính băm có khoá (mục đích "email-dn", phán quyết R3).
// KHÔNG BAO GIỜ đưa mã, địa chỉ hay câu lỗi của nhà cung cấp thư vào nhật ký, log máy, kết quả trả về. auth không ghi nhật ký (audit_log) — route ghi.
// Mọi khoá trần là khoá RIÊNG của việc này (`email-dn-mail:`, `email-dn-nhan:`, `email-dn:`), không chung `mfa-mail:` / `mfa:` / `phone:` (ADR-0259 Đ2.3): việc này không
// khoá được bước đăng nhập hay lớp hai của chính người đó.
import { cauHinhThu, guiThu } from "../../shared/gui-thu.ts";
import { dbNgoaiVe } from "../../shared/lan-gui-boc.ts";
import { clearAttempts, reserveAttempts } from "./throttle.ts";
import { khoaBamAuth } from "./khoa-bam.ts";
import { EMAIL_CODE_TTL_MS, emailCodeHash, newEmailCode, normalizeEmail } from "./mfa-email.ts";
import { chuanHoaEmailDangNhap } from "../../shared/dinh-danh-dang-nhap.ts";
import {
  loginEmailCodeBumpStatement, loginEmailCodeInsertStatement, loginEmailCodeOldestSince, loginEmailCodeOpen, loginEmailCodeRevokeOpenStatement, loginEmailCodeTryStatement,
} from "./email-dang-nhap-repo.ts";

/** Trần (ADR-0259 Đ2.3). Ba trần đầu cửa sổ 15 phút (bộ đếm login_attempt, câu dọn chung 15 phút); trần toàn hệ thống cửa sổ một giờ, đếm dòng của aut_login_email_code. */
export const EMAIL_DN_MAIL_LIMIT = 3; // thư mỗi tài khoản mỗi 15 phút
export const EMAIL_DN_NHAN_LIMIT = 3; // thư mỗi địa chỉ nhận mỗi 15 phút
export const EMAIL_DN_GLOBAL_LIMIT = 60; // thư toàn hệ thống mỗi giờ
export const EMAIL_DN_SAI_LIMIT = 5; // lần nhập sai mỗi tài khoản mỗi 15 phút, chung mọi mã (mỗi mã thêm trần 5 lần — CHECK của bảng)
const GIO_MS = 60 * 60_000;

export const emailDnMailKey = (staffId: string): string => `email-dn-mail:${staffId}`;
/** `bam` = khoaBamAuth(SESSION_SECRET, "email-dn", địa chỉ) — khoá không chứa địa chỉ thô. */
export const emailDnNhanKey = (bam: string): string => `email-dn-nhan:${bam}`;
export const emailDnSaiKey = (staffId: string): string => `email-dn:${staffId}`;

/**
 * Thư mã (tiếng Việt có dấu). Chữ CHỜ CHỦ CHỌN (bảng tham chiếu: «Thư mã xác nhận email đăng nhập», trạng thái cho-chon). Mẫu RIÊNG, không dùng `emailBody` («Mã xác minh đăng
 * nhập») của lớp hai. KHÔNG liên kết, `http`, tên miền (ứng dụng thư tự biến tên miền thành liên kết); mã không ở chủ đề (chủ đề hiện trên màn hình khoá điện thoại).
 */
export function thuMaEmailDangNhap(code: string): { subject: string; text: string; html: string } {
  const DONG_1 = "Mã xác nhận email đăng nhập Nền tảng Tour Đảo của bạn là:";
  const DONG_2 = "Mã dùng được trong 10 phút. Nếu bạn không yêu cầu thêm email này vào tài khoản, hãy bỏ qua thư và không đưa mã cho ai.";
  return {
    subject: "Xác nhận email đăng nhập Nền tảng Tour Đảo",
    text: `${DONG_1} ${code}\n\n${DONG_2}\n`,
    html: `<p>${escHtml(DONG_1)} <strong>${escHtml(code)}</strong></p><p>${escHtml(DONG_2)}</p>`,
  };
}
const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => ESC[c]!);

export type KetQuaGuiMaEmailDangNhap =
  | { kq: "da-gui" }
  | { kq: "qua-tran"; tran: "tai-khoan" | "dia-chi" | "toan-he-thong"; retryAfterSeconds: number }
  | { kq: "loi-thu" };

/**
 * Bước 1 (route gửi mã của Task 4 gọi SAU khi đã kiểm PIN, dạng email, «trùng email đang dùng»). Thứ tự: trần thư theo tài khoản → trần theo địa chỉ nhận (băm có khoá) → MỘT lô
 * [huỷ mã đang mở → chèn mã mới], cả hai câu cùng đòi trần toàn hệ thống (đếm dòng mã một giờ qua; vượt thì lô không đổi gì) → gửi thư (Hiến chương 5.16: ghi trước, gửi sau).
 * Trần sau chặn thì trả lại lượt đã đặt của trần trước (không thư nào đi). Gửi hỏng: dòng mã còn (tự hết hạn sau 10 phút), lượt gửi vẫn tính (khuôn guiMaBatEmail).
 * Không bao giờ nói địa chỉ đã thuộc tài khoản khác (ADR-0259 Đ2.1) — hàm không tra.
 * - NGOÀI VÉ (ADR-0094, T17 — mục có tên trong src/shared/lan-gui-no.ts): bộ đếm thư và dòng mã ghi thẳng D1 gốc. Gửi hỏng thì máy khách giữ vé; nếu dòng mã mang vé, bấm gửi
 *   lại cùng thân bị báo «đã ghi» mà không thư nào đi. Lệnh gửi mã không có lô ghi mang vé.
 */
export async function guiMaEmailDangNhap(env: Env, staffId: string, email: string, nowMs: number = Date.now()): Promise<KetQuaGuiMaEmailDangNhap> {
  const db = dbNgoaiVe(env.DB);
  const emailHash = await khoaBamAuth(env.SESSION_SECRET, "email-dn", email);
  const theoTk = await reserveAttempts(db, [{ key: emailDnMailKey(staffId), max: EMAIL_DN_MAIL_LIMIT }], nowMs);
  if (!theoTk.allowed) return { kq: "qua-tran", tran: "tai-khoan", retryAfterSeconds: theoTk.retryAfterSeconds };
  const theoDiaChi = await reserveAttempts(db, [{ key: emailDnNhanKey(emailHash), max: EMAIL_DN_NHAN_LIMIT }], nowMs);
  if (!theoDiaChi.allowed) {
    await clearAttempts(db, null, theoTk.ids);
    return { kq: "qua-tran", tran: "dia-chi", retryAfterSeconds: theoDiaChi.retryAfterSeconds };
  }
  const id = crypto.randomUUID();
  const code = newEmailCode();
  const at = new Date(nowMs).toISOString();
  const since = new Date(nowMs - GIO_MS).toISOString();
  const [, chen] = await db.batch([
    loginEmailCodeRevokeOpenStatement(db, { staffId, at, since, tran: EMAIL_DN_GLOBAL_LIMIT }),
    loginEmailCodeInsertStatement(db, {
      id, staffId, emailHash, codeHash: await emailCodeHash(staffId, id, code), at, expiresAt: new Date(nowMs + EMAIL_CODE_TTL_MS).toISOString(), since, tran: EMAIL_DN_GLOBAL_LIMIT,
    }),
  ]);
  if ((chen?.meta.changes ?? 0) !== 1) {
    await clearAttempts(db, null, { ...theoTk.ids, ...theoDiaChi.ids });
    const oldest = await loginEmailCodeOldestSince(db, since);
    const retryAfterSeconds = Math.max(1, Math.ceil(((oldest ? Date.parse(oldest) : nowMs) + GIO_MS - nowMs) / 1000));
    return { kq: "qua-tran", tran: "toan-he-thong", retryAfterSeconds };
  }
  const gui = await guiThu(cauHinhThu(env as { EMAIL?: unknown; FEEDBACK_MAIL_FROM?: unknown }), { to: email, ...thuMaEmailDangNhap(code) });
  if (!gui.ok) {
    console.error(JSON.stringify({ level: "error", event: "email_dn_mail_failed", message: gui.lyDo }));
    return { kq: "loi-thu" };
  }
  return { kq: "da-gui" };
}

export type KetQuaKiemMaEmailDangNhap = { kq: "ok" } | { kq: "sai" } | { kq: "het-han" } | { kq: "khoa"; retryAfterSeconds: number };

/**
 * Bước 2 (route xác nhận của Task 4). Đặt chỗ lượt thử `email-dn:<id>` (5 lần / 15 phút, chung mọi mã) → mã đang mở của tài khoản: không có, hết hạn, hay đủ 5 lần ⇒ `het-han`
 * → MỘT câu tiêu có điều kiện (đúng mã, ĐÚNG băm địa chỉ trong thân — mã gửi tới A không gắn được B, còn hạn, chưa đủ 5 lần; đòi changes = 1). Đúng ⇒ `ok`, mã đã bị tiêu,
 * bộ đếm sai được xoá; người gọi chạy MỘT lô {datEmailDangNhapStatements, nhật ký}. Sai (kể cả sai địa chỉ) ⇒ `sai`, đếm một lần sai cho mã đó.
 * Lô của người gọi hỏng (409 trùng email) thì mã đã tiêu: người dùng xin mã mới — giá đã chấp nhận ở phán quyết R1.
 * - NGOÀI VÉ (ADR-0094, T17): đặt chỗ lượt thử, tiêu / đếm sai mã và xoá bộ đếm ghi TRƯỚC lô chính, và phải ghi cả khi lệnh bị từ chối hay lô chính hỏng (đếm lần sai, chống
 *   dùng lại mã) — như kiemMaBatEmail.
 */
export async function kiemMaEmailDangNhap(env: Env, staffId: string, ma: unknown, email: string, nowMs: number = Date.now()): Promise<KetQuaKiemMaEmailDangNhap> {
  const db = dbNgoaiVe(env.DB);
  const dat = await reserveAttempts(db, [{ key: emailDnSaiKey(staffId), max: EMAIL_DN_SAI_LIMIT }], nowMs);
  if (!dat.allowed) return { kq: "khoa", retryAfterSeconds: dat.retryAfterSeconds };
  const at = new Date(nowMs).toISOString();
  const dong = await loginEmailCodeOpen(db, staffId);
  if (!dong || dong.expires_at <= at || dong.attempts >= 5) return { kq: "het-han" };
  const code = typeof ma === "string" ? ma.trim() : "";
  if (/^\d{6}$/.test(code)) {
    const r = await loginEmailCodeTryStatement(db, {
      id: dong.id, staffId, codeHash: await emailCodeHash(staffId, dong.id, code), at, emailHash: await khoaBamAuth(env.SESSION_SECRET, "email-dn", email),
    }).run();
    if (r.meta.changes === 1) {
      await clearAttempts(db, emailDnSaiKey(staffId), dat.ids);
      return { kq: "ok" };
    }
  }
  await loginEmailCodeBumpStatement(db, dong.id, at).run();
  return { kq: "sai" };
}

/**
 * Chuẩn hoá email người dùng gõ ở hai route `/api/account/email-dang-nhap/*` (ADR-0259 Đ2.1; ràng buộc chung): khuôn chặt `a@b.c` của lớp hai (`normalizeEmail`), không dấu phẩy,
 * NFC, rồi `chuanHoaEmailDangNhap` (chữ thường, 3–200 ký tự, không khoảng trắng — đúng CHECK của cột). Sai ⇒ null. Một hàm cho cả hai bước: bước xác nhận băm ĐÚNG chuỗi bước gửi đã băm.
 */
export function chuanHoaEmailMoi(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.includes(",")) return null;
  const chat = normalizeEmail(raw.normalize("NFC"));
  return chat === null ? null : chuanHoaEmailDangNhap(chat);
}

/**
 * Thư báo «email đăng nhập vừa đổi» gửi tới email CŨ (ADR-0259 Đ4). Chữ CHỜ CHỦ CHỌN (bảng tham chiếu). Không địa chỉ mới, không liên kết, không tên miền (khuôn thuBaoNguoiQuanLyCu).
 */
export function thuBaoDoiEmailDangNhap(): { subject: string; text: string; html: string } {
  const dong = [
    "Email đăng nhập tài khoản của bạn trên Nền tảng Tour Đảo vừa được đổi sang một địa chỉ khác. Địa chỉ này không còn dùng để đăng nhập.",
    "Nếu không phải bạn đổi, hãy đổi mã PIN ngay và liên hệ Tour Đảo.",
  ];
  return { subject: "Email đăng nhập Nền tảng Tour Đảo vừa đổi", text: `${dong.join("\n\n")}\n`, html: dong.map((d) => `<p>${escHtml(d)}</p>`).join("") };
}

/** Gửi thư báo tới email cũ SAU lô, trong `exec.waitUntil` (trả lời không chờ). KHÔNG BAO GIỜ ném; gửi hỏng không làm hỏng lệnh; log chỉ lý do cố định, không địa chỉ. */
export function guiThuBaoDoiEmailDangNhap(env: Env, exec: ExecutionContext, emailCu: string): void {
  exec.waitUntil((async () => {
    const kq = await guiThu(cauHinhThu(env as Parameters<typeof cauHinhThu>[0]), { to: emailCu, ...thuBaoDoiEmailDangNhap() });
    if (!kq.ok) console.error(JSON.stringify({ level: "error", event: "email_dn_notice_failed", message: kq.lyDo }));
  })().catch((e) => console.error(JSON.stringify({ level: "error", event: "email_dn_notice_failed", message: e instanceof Error ? e.name : "unknown" }))));
}
