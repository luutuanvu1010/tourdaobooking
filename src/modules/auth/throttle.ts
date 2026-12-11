// Chống dò PIN. PIN 6 số chỉ có 1 triệu tổ hợp nên phải giới hạn số lần thử.
// Mỗi lần thử là một dòng `login_attempt` (key = "phone:0xxxxxxxxx" hoặc "ip:<địa chỉ>") đếm trong cửa sổ trượt.
// Đặt chỗ TRƯỚC khi kiểm PIN (chèn rồi đếm lại): dù bắn song song hàng trăm request, tối đa `max` lần được phép kiểm PIN.
import { khoaBamAuth } from "./khoa-bam.ts";
import { attemptCount, attemptPruneDkStatement, attemptPruneMoiStatement, attemptDeleteIdStatement, attemptDeleteKeyStatement, attemptInsertStatement, attemptPruneStatement, lockedPhoneKeys } from "./repository.ts";

export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const PHONE_LIMIT = 5;
export const IP_LIMIT = 30;

export type Reservation = { allowed: true; ids: Record<string, string> } | { allowed: false; retryAfterSeconds: number };

const cutoff = (now: number, windowMs: number = LOGIN_WINDOW_MS) => now - windowMs;

const countIn = (db: D1Database, key: string, now: number, windowMs: number) => attemptCount(db, key, cutoff(now, windowMs));

const retryAfter = (oldest: number | null, now: number, windowMs: number) => Math.max(1, Math.ceil(((oldest ?? now) + windowMs - now) / 1000));

/**
 * `windowMs` mặc định = 15 phút của đăng nhập. Đăng ký đối tác (khoá `dk:`) truyền cửa sổ của dòng chính sách (`ask_window_minutes`, ADR-0206 Đ8); lượt gọi có khoá `dk:` dọn dòng `dk:` cũ hơn cửa sổ đó (câu dọn của đăng nhập bỏ qua khoá `dk:`). Mọi khoá của MỘT lượt gọi dùng chung một cửa sổ.
 */
export async function reserveAttempts(db: D1Database, keys: { key: string; max: number }[], now = Date.now(), windowMs: number = LOGIN_WINDOW_MS): Promise<Reservation> {
  // Đã đủ số lần thì chặn ngay và KHÔNG ghi thêm, để kẻ tấn công không kéo dài mãi việc khoá nạn nhân.
  for (const k of keys) {
    const { n, oldest } = await countIn(db, k.key, now, windowMs);
    if (n >= k.max) return { allowed: false, retryAfterSeconds: retryAfter(oldest, now, windowMs) };
  }
  const ids: Record<string, string> = {};
  const inserts = keys.map((k) => {
    ids[k.key] = crypto.randomUUID();
    return attemptInsertStatement(db, ids[k.key]!, k.key, now);
  });
  // Khoá lượt gõ sai mã vào tổ chức (`moi:`, `dk:moi:` — ADR-0213 Đ7.3) dọn bằng câu riêng theo cửa sổ của lượt gọi; câu dọn `dk:` chỉ chạy khi lượt gọi có khoá `dk:` KHÁC `dk:moi:`.
  const laMoi = (k: string) => k.startsWith("moi:") || k.startsWith("dk:moi:");
  await db.batch([
    attemptPruneStatement(db, cutoff(now)),
    ...(keys.some((k) => k.key.startsWith("dk:") && !laMoi(k.key)) ? [attemptPruneDkStatement(db, cutoff(now, windowMs))] : []),
    ...(keys.some((k) => laMoi(k.key)) ? [attemptPruneMoiStatement(db, cutoff(now, windowMs))] : []),
    ...inserts,
  ]);
  // Kiểm lại sau khi chèn: nếu nhiều request đến cùng lúc thì chỉ `max` request đầu còn thấy count <= max.
  for (const k of keys) {
    const { n, oldest } = await countIn(db, k.key, now, windowMs);
    if (n > k.max) {
      await db.batch(Object.values(ids).map((id) => attemptDeleteIdStatement(db, id)));
      return { allowed: false, retryAfterSeconds: retryAfter(oldest, now, windowMs) };
    }
  }
  return { allowed: true, ids };
}

/** Đăng nhập/đổi PIN thành công: xoá các lần thử của SĐT đó và lần thử vừa đặt chỗ của IP (chỉ lần THẤT BẠI mới tính). */
export async function clearAttempts(db: D1Database, phoneKey: string | null, ids: Record<string, string>): Promise<void> {
  const stmts = Object.values(ids).map((id) => attemptDeleteIdStatement(db, id));
  if (phoneKey) stmts.push(attemptDeleteKeyStatement(db, phoneKey));
  if (stmts.length) await db.batch(stmts);
}

export const phoneKey = (phone: string) => `phone:${phone}`;
/**
 * ADR-0257 Đ6.2, sửa bởi ADR-0259 Đ3: khoá đếm lần thử PIN theo email đăng nhập lưu BĂM CÓ KHOÁ của địa chỉ (`khoaBamAuth(secret, "thr-email", email)`), không địa chỉ thô;
 * cùng trần `PHONE_LIMIT`. `emailDemKey`: khoá ĐỆM theo cùng băm, đặt thay khoá theo số khi email không có tài khoản (cùng số khoá, không lộ email nào có tài khoản; theo địa chỉ
 * nên không khoá chung toàn hệ thống). Cả hai tự hết theo cửa sổ (câu dọn chung).
 */
export const emailKey = (bam: string) => `email:${bam}`;
export const emailDemKey = (bam: string) => `email-dem:${bam}`;
export const bamEmailThr = (secret: string, email: string): Promise<string> => khoaBamAuth(secret, "thr-email", email);
export const ipKey = (ip: string) => `ip:${ip}`;

/**
 * R4 (ADR-0259 Đ2.2): câu (CHƯA chạy) gỡ khoá chống dò PIN theo MỘT email đăng nhập — route xác nhận email gộp vào CHÍNH lô đặt cột (lô hỏng ⇒ khoá còn nguyên). `email` đã chuẩn hoá.
 * Hàm duy nhất biết khoá theo email trông thế nào; đổi dạng khoá (Task 5, Đ3) chỉ đổi ruột hàm này.
 */
export async function goKhoaTheoEmailStatements(db: D1Database, secret: string, email: string): Promise<D1PreparedStatement[]> {
  const bam = await bamEmailThr(secret, email);
  return [attemptDeleteKeyStatement(db, emailKey(bam)), attemptDeleteKeyStatement(db, emailDemKey(bam))];
}

/** Các SĐT đang bị khoá (đủ số lần thử trong cửa sổ) — cho bảng Admin. */
export async function lockedPhones(db: D1Database, now = Date.now()): Promise<Set<string>> {
  return new Set((await lockedPhoneKeys(db, cutoff(now), PHONE_LIMIT)).map((k) => k.slice("phone:".length)));
}

