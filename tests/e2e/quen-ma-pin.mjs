// E2E «Quên mã PIN» qua email đăng nhập (ADR-0263) trên wrangler dev thật. Bài cùng ý chạy không mạng, có bộ gửi thư giả (đường gửi THÀNH CÔNG, các trần, bảo trì):
// src/modules/accounts/quen-ma-pin-route.test.ts, src/modules/auth/quen-ma-pin.test.ts.
// - wrangler dev của e2e KHÔNG có người gửi: thư đi trong waitUntil nên lệnh gửi mã vẫn trả 200 (lỗi gửi chỉ vào log); dòng mã vẫn được ghi TRƯỚC.
// - e2e không đọc được hộp thư: lấy mã theo khuôn `gieoMaEmail` — dòng mã do lệnh gửi mã THẬT tạo (email_hash băm có khoá đúng như máy chủ), kịch bản chỉ UPDATE code_hash thành
//   SHA-256("<staffId>:<id>:<mã biết trước>").
// - Turnstile: server e2e bật khoá thử luôn đạt (run.mjs) — gửi token thử. Tài khoản Bán hàng DÙNG MỘT LẦN (SĐT ngẫu nhiên), email ngẫu nhiên; không đụng tài khoản dùng chung.
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { khoaBam } from "../../src/modules/dang-ky/phien.ts";
import { insertStaffSql } from "../../scripts/staff-lib.mjs";
import { TURNSTILE_TEST, call, freshIp, login, randomPhone, sql, sqlRows } from "./lib.mjs";

const bam = (s) => createHash("sha256").update(s).digest("hex");
const hau = randomBytes(4).toString("hex");
const EMAIL = `e2e.qp.${hau}@example.com`;
const PIN_MOI = "246813";

const phone = randomPhone();
const pinCu = String(200000 + Math.floor(Math.random() * 700000));
await sql((await insertStaffSql({ name: "Quên Mã PIN Thử", phone, pin: pinCu, permissions: ["SALES"] })).replace(/\n/g, " "));
const [{ id }] = await sqlRows(`SELECT id FROM staff WHERE phone = '${phone}'`);
await sql(`UPDATE staff SET login_email = '${EMAIL}' WHERE id = '${id}'`);
let r = await login(phone, pinCu);
assert.equal(r.status, 200, JSON.stringify(r.body));
const cookieCu = r.cookie;

const gui = (email) => call(null, "POST", "/api/auth/quen-pin/gui-ma", { email, turnstileToken: TURNSTILE_TEST.dummyToken }, freshIp());
const dat = (ma, pinMoi = PIN_MOI) => call(null, "POST", "/api/auth/quen-pin/dat-pin", { email: EMAIL, ma, pinMoi, pinNhapLai: pinMoi }, freshIp());

// ---- 1. Email của tài khoản và email lạ: cùng mã trạng thái, cùng thân; chỉ tài khoản có dòng mã
const a = await gui(EMAIL.toUpperCase());
const b = await gui(`e2e.qp.la.${hau}@example.com`);
assert.equal(a.status, 200, JSON.stringify(a.body));
assert.equal(b.status, a.status);
assert.deepEqual(b.body, a.body);
const mo = await sqlRows(`SELECT id FROM aut_pin_reset_code WHERE staff_id = '${id}' AND used_at IS NULL AND revoked_at IS NULL`);
assert.equal(mo.length, 1, "lệnh gửi mã phải để lại đúng một mã đang mở cho tài khoản");
console.log("✓ 1. gửi mã: email của tài khoản và email lạ cùng 200, cùng thân; tài khoản có một mã đang mở");

// ---- 2. Mã sai ⇒ 401 invalid_code; mã đúng ⇒ 200, không cookie
const code = String(100000 + Math.floor(Math.random() * 900000));
await sql(`UPDATE aut_pin_reset_code SET code_hash = '${bam(`${id}:${mo[0].id}:${code}`)}' WHERE id = '${mo[0].id}'`);
r = await dat(code === "000000" ? "000001" : "000000");
assert.equal(r.status, 401, JSON.stringify(r.body));
assert.equal(r.body.error.code, "invalid_code");
r = await dat(code);
assert.equal(r.status, 200, JSON.stringify(r.body));
assert.deepEqual(r.body, { ok: true });
assert.equal(r.cookie ?? null, null, "đặt PIN không cấp phiên");
console.log("✓ 2. đặt PIN: mã sai 401 invalid_code; mã đúng 200, không cookie");

// ---- 3. Phiên cũ hết; PIN cũ 401; PIN mới đăng nhập được bằng email và số; nhật ký một dòng không email, không mã
assert.equal((await call(cookieCu, "GET", "/api/auth/me")).status, 401, "phiên cũ hết");
assert.equal((await login(phone, pinCu)).status, 401);
r = await login(EMAIL, PIN_MOI);
assert.equal(r.status, 200, JSON.stringify(r.body));
assert.equal((await login(phone, PIN_MOI)).status, 200);
const nk = await sqlRows(`SELECT action, detail FROM audit_log WHERE staff_id = '${id}' AND action = 'pin_reset_by_email'`);
assert.deepEqual(nk, [{ action: "pin_reset_by_email", detail: null }]);
const tatCa = JSON.stringify(await sqlRows(`SELECT * FROM audit_log WHERE staff_id = '${id}'`));
assert.ok(!tatCa.includes("example.com") && !tatCa.includes(code), "nhật ký không chứa email hay mã");
assert.equal((await dat(code)).status, 401, "mã đã dùng");
console.log("✓ 3. phiên cũ hết, PIN cũ 401, PIN mới đăng nhập được (email, số); nhật ký pin_reset_by_email không chi tiết; mã không dùng lại được");

// ---- 4. Đ3: trang đăng ký, email là email đăng nhập ⇒ nhập đúng mã đăng ký trả 409 email_has_account, không phiếu, không cookie; mã đã tiêu
// Mã đăng ký gieo bằng SQL (khuôn gieoMa của dang-ky.mjs; khoá = E2E_SESSION_SECRET do run.mjs truyền).
const SECRET = process.env.E2E_SESSION_SECRET;
assert.ok(SECRET, "thiếu E2E_SESSION_SECRET — chạy qua `npm run test:e2e -- quen-ma-pin`");
const emailKey = await khoaBam(SECRET, "email", EMAIL);
const dkId = randomUUID();
const dkMa = "731846";
const tao = new Date(Date.now() + 1000).toISOString();
await sql(`INSERT INTO dk_email_code (id, email_key, code_hash, expires_at, attempts, created_at, updated_at) VALUES ('${dkId}', '${emailKey}', '${await khoaBam(SECRET, "ma", `${dkId}:${emailKey}:${dkMa}`)}', '${new Date(Date.now() + 600_000).toISOString()}', 0, '${tao}', '${tao}')`);
const ipDk = freshIp();
r = await call(null, "POST", "/api/dang-ky/xac-nhan", { email: EMAIL, ma: dkMa }, ipDk);
assert.equal(r.status, 409, JSON.stringify(r.body));
assert.equal(r.body.error.code, "email_has_account");
assert.equal(r.body.error.message, "Email này đã có tài khoản Tour Đảo.");
assert.equal(r.cookie ?? null, null, "không cấp cookie đăng ký");
assert.equal((await sqlRows(`SELECT count(*) AS n FROM dk_identity WHERE subject = '${EMAIL}'`))[0].n, 0, "không mở phiếu");
assert.equal((await call(null, "POST", "/api/dang-ky/xac-nhan", { email: EMAIL, ma: dkMa }, ipDk)).status, 401, "mã đăng ký đã tiêu");
console.log("✓ 4. Đ3: email đăng nhập nhập đúng mã đăng ký ⇒ 409 email_has_account, không phiếu, không cookie; mã không dùng lại được");
