// E2E «mọi tài khoản tự thêm email đăng nhập» (ADR-0259; sửa gom trước Task 9) trên wrangler dev thật. Bài cùng ý chạy không mạng, có bộ gửi thư giả (đường gửi THÀNH CÔNG,
// thư báo tới email cũ, các trần): src/modules/accounts/email-dang-nhap-route.test.ts, src/modules/auth/email-dang-nhap.test.ts.
// - wrangler dev của e2e KHÔNG có người gửi ⇒ bước gửi mã luôn 502 «Chưa gửi được email…» (như hai-lop-email.mjs); dòng mã vẫn được ghi TRƯỚC và trần thư vẫn tính.
// - e2e không đọc được hộp thư: lấy mã theo khuôn `gieoMaEmail` — dòng mã do lệnh gửi mã THẬT tạo (email_hash băm có khoá đúng như máy chủ, không cần bí mật), kịch bản chỉ
//   UPDATE code_hash thành SHA-256("<staffId>:<id>:<mã biết trước>") (emailCodeHash của src/modules/auth/mfa-email.ts).
// - Bốn tài khoản Bán hàng DÙNG MỘT LẦN (SĐT ngẫu nhiên), email ngẫu nhiên mỗi lần chạy (trần 3 thư / 15 phút theo tài khoản và theo địa chỉ); không đụng tài khoản dùng chung.
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { insertStaffSql } from "../../scripts/staff-lib.mjs";
import { call, freshIp, login, randomPhone, sql, sqlRows } from "./lib.mjs";

const LOI_502 = { code: "mail_failed", message: "Chưa gửi được email, thử lại hoặc dùng cách khác." };
const bam = (s) => createHash("sha256").update(s).digest("hex");
const hau = randomBytes(4).toString("hex");
const EMAIL_1 = `e2e.dn1.${hau}@example.com`;
const EMAIL_2 = `e2e.dn2.${hau}@example.com`;
const EMAIL_X = `e2e.dnx.${hau}@example.com`;

async function taoTaiKhoan(name) {
  const acc = { name, phone: randomPhone(), pin: String(200000 + Math.floor(Math.random() * 700000)) };
  await sql((await insertStaffSql({ ...acc, permissions: ["SALES"] })).replace(/\n/g, " "));
  const [{ id }] = await sqlRows(`SELECT id FROM staff WHERE phone = '${acc.phone}'`);
  const r = await login(acc.phone, acc.pin);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return { ...acc, id, cookie: r.cookie };
}
const cot = async (acc) => (await sqlRows(`SELECT login_email FROM staff WHERE id = '${acc.id}'`))[0].login_email;
const dongMa = (acc) => sqlRows(`SELECT id, used_at, revoked_at FROM aut_login_email_code WHERE staff_id = '${acc.id}' ORDER BY created_at, rowid`);
const guiMa = (acc, email, pin = acc.pin) => call(acc.cookie, "POST", "/api/account/email-dang-nhap/gui-ma", { email, pin }, freshIp());
const xacNhan = (acc, email, code) => call(acc.cookie, "POST", "/api/account/email-dang-nhap/xac-nhan", { email, code }, freshIp());

/** Gửi mã thật (502 vì không có người gửi, dòng mã vẫn ghi) rồi đặt mã biết trước vào đúng dòng đang mở. Trả mã. */
async function guiVaGieoMa(acc, email) {
  const r = await guiMa(acc, email);
  assert.equal(r.status, 502, JSON.stringify(r.body));
  assert.deepEqual(r.body.error, LOI_502);
  const mo = await sqlRows(`SELECT id FROM aut_login_email_code WHERE staff_id = '${acc.id}' AND used_at IS NULL AND revoked_at IS NULL`);
  assert.equal(mo.length, 1, "lệnh gửi mã phải để lại đúng một mã đang mở");
  const code = String(100000 + Math.floor(Math.random() * 900000));
  await sql(`UPDATE aut_login_email_code SET code_hash = '${bam(`${acc.id}:${mo[0].id}:${code}`)}' WHERE id = '${mo[0].id}'`);
  return code;
}

// ---- 1. Thêm: A chưa có email → gửi mã + xác nhận → cột = email, nhật ký «thêm» không địa chỉ
const A = await taoTaiKhoan("Email Đăng Nhập Thử A");
assert.equal(await cot(A), null);
let r = await xacNhan(A, EMAIL_1, await guiVaGieoMa(A, EMAIL_1));
assert.equal(r.status, 200, JSON.stringify(r.body));
assert.deepEqual(r.body, { loginEmail: EMAIL_1 });
assert.equal(await cot(A), EMAIL_1);
assert.deepEqual(await sqlRows(`SELECT detail FROM audit_log WHERE staff_id = '${A.id}' AND action = 'login_email_set'`), [{ detail: "thêm" }]);
console.log("✓ 1. thêm email đăng nhập: gửi mã (502, dòng mã có) → xác nhận → cột = email, nhật ký «thêm»");

// ---- 2. Đăng xuất, đăng nhập lại bằng email + PIN; bằng số vẫn được
r = await call(A.cookie, "POST", "/api/auth/logout", {}, freshIp());
assert.equal(r.status, 200);
assert.equal((await call(A.cookie, "GET", "/api/auth/me")).status, 401, "đăng xuất xong cookie cũ hết dùng");
r = await login(EMAIL_1.toUpperCase(), A.pin);
assert.equal(r.status, 200, JSON.stringify(r.body));
let me = await call(r.cookie, "GET", "/api/auth/me");
assert.equal(me.status, 200);
assert.equal(me.body.staff.id, A.id);
assert.equal(me.body.staff.loginEmail, EMAIL_1);
r = await login(A.phone, A.pin);
assert.equal(r.status, 200, JSON.stringify(r.body));
A.cookie = r.cookie; // luật một máy: phiên mới nhất
me = await call(A.cookie, "GET", "/api/auth/me");
assert.equal(me.body.staff.id, A.id);
console.log("✓ 2. đăng xuất → đăng nhập bằng email (chữ hoa vẫn nhận) + PIN được; bằng số vẫn được");

// ---- 3. Đổi sang email thứ hai → cột đổi, nhật ký «đổi»; đăng nhập bằng email mới được, email cũ thì không
r = await xacNhan(A, EMAIL_2, await guiVaGieoMa(A, EMAIL_2));
assert.equal(r.status, 200, JSON.stringify(r.body));
assert.deepEqual(r.body, { loginEmail: EMAIL_2 });
assert.equal(await cot(A), EMAIL_2);
assert.deepEqual((await sqlRows(`SELECT detail FROM audit_log WHERE staff_id = '${A.id}' AND action = 'login_email_set' ORDER BY rowid`)).map((x) => x.detail), ["thêm", "đổi"]);
const nhatKyA = JSON.stringify(await sqlRows(`SELECT * FROM audit_log WHERE staff_id = '${A.id}'`));
assert.ok(!nhatKyA.includes("example.com"), "nhật ký không được chứa địa chỉ email");
r = await login(EMAIL_1, A.pin);
assert.equal(r.status, 401, `email cũ không còn đăng nhập được: ${JSON.stringify(r.body)}`);
r = await login(EMAIL_2, A.pin);
assert.equal(r.status, 200, JSON.stringify(r.body));
A.cookie = r.cookie;
console.log("✓ 3. đổi email: cột = email mới, nhật ký «thêm», «đổi» không địa chỉ; email mới đăng nhập được, email cũ 401");

// ---- 4. Email đã là email đăng nhập của tài khoản khác: gửi trả như thường (502 ở máy e2e), xác nhận 409, hai cột không đổi
const B = await taoTaiKhoan("Email Đăng Nhập Thử B");
r = await xacNhan(B, EMAIL_X, await guiVaGieoMa(B, EMAIL_X));
assert.equal(r.status, 200, JSON.stringify(r.body));
const C = await taoTaiKhoan("Email Đăng Nhập Thử C");
r = await xacNhan(C, EMAIL_X, await guiVaGieoMa(C, EMAIL_X)); // guiVaGieoMa: bước gửi trả đúng như với email chưa ai dùng
assert.equal(r.status, 409, JSON.stringify(r.body));
assert.equal(r.body.error.code, "login_email_taken");
assert.ok(!JSON.stringify(r.body).includes(B.phone));
assert.equal(await cot(B), EMAIL_X);
assert.equal(await cot(C), null);
assert.equal((await sqlRows(`SELECT COUNT(*) AS n FROM audit_log WHERE staff_id = '${C.id}' AND action = 'login_email_set'`))[0].n, 0);
console.log("✓ 4. email của tài khoản khác: gửi mã như thường, xác nhận 409 login_email_taken; cột của cả hai không đổi");

// ---- 5. PIN sai ở bước gửi mã: 401 invalid_pin, không dòng mã nào
const D = await taoTaiKhoan("Email Đăng Nhập Thử D");
const pinSai = String((Number(D.pin) + 1) % 1000000).padStart(6, "0");
r = await guiMa(D, `e2e.dnd.${hau}@example.com`, pinSai);
assert.equal(r.status, 401, JSON.stringify(r.body));
assert.equal(r.body.error.code, "invalid_pin");
assert.deepEqual(await dongMa(D), []);
assert.equal(await cot(D), null);
console.log("✓ 5. PIN sai ở bước gửi mã: 401 invalid_pin, không ghi dòng mã nào");
