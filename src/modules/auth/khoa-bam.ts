// Khoá băm có khoá của module auth (ADR-0259; phán quyết R3 của phiên điều phối 2026-12-10). Khuôn `khoaBam` của đăng ký (src/modules/dang-ky/phien.ts), chép vào auth vì auth
// không được import dang-ky (ALLOWED_EDGES). Dùng lại `env.SESSION_SECRET` (không bí mật mới), khoá dẫn xuất RIÊNG ("td-auth-bam-v1", khác "td-dang-ky-bam-v1") và mục đích RIÊNG:
//   "email-dn"  — địa chỉ gắn với mã email đăng nhập (aut_login_email_code.email_hash, khoá trần `email-dn-nhan:<băm>`);
//   "thr-email" — khoá chống dò PIN theo email (Task 5 của kế hoạch ADR-0259);
//   "quen-pin"  — email đăng nhập gắn với mã «Quên mã PIN» (aut_pin_reset_code.email_hash, khoá trần `quen-pin-nhan:<băm>`; ADR-0263);
//   "quen-pin-ip" — địa chỉ mạng ở khoá trần `quen-pin-ip:<băm>` của «Quên mã PIN» (không lưu địa chỉ mạng thô).
// Email dễ đoán nên băm trần (SHA-256) dò ngược được; băm có khoá thì không. Trả hex. KHÔNG dùng mục đích "email" / "ma" của đăng ký, KHÔNG dùng cho khoá `mfa:` / `mfa-mail:`.
const enc = new TextEncoder();

async function hmacBytes(keyBytes: Uint8Array, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

export type MucDichBamAuth = "email-dn" | "thr-email" | "quen-pin" | "quen-pin-ip";

export async function khoaBamAuth(secret: string, mucDich: MucDichBamAuth, giaTri: string): Promise<string> {
  const khoa = await hmacBytes(enc.encode(secret), "td-auth-bam-v1");
  return Array.from(await hmacBytes(khoa, `${mucDich}:${giaTri}`), (b) => b.toString(16).padStart(2, "0")).join("");
}
