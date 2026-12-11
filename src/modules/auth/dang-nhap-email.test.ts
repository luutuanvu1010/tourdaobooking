// Đăng nhập bằng email (ADR-0257 Đ6.2; kế hoạch 2026-12-10 Task 5) qua route thật `POST /api/auth/login` trên khung thử THẬT (tests/audit/harness.mjs, SQLite thật).
// Một ô định danh (trường `phone` của thân giữ tên cũ): có «@» ⇒ tra `staff.login_email` (chữ thường hoá trước), không ⇒ số như hôm nay. Mọi ca sai — email lạ, PIN sai, tài khoản
// ngưng, email chỉ là email liên hệ (chưa phải email đăng nhập), email sai dạng — trả CÙNG một thân 401 với ca sai số. Bộ chống dò PIN (ADR-0259 Đ3 — THAY đoạn ghim cũ của ADR-0257
// Đ6.2 «khoá theo email không đụng khoá theo số»): đăng nhập bằng email tra tài khoản trước, mỗi lượt trừ vào CẢ khoá `email:<băm có khoá>` LẪN khoá theo số của đúng tài khoản đó
// (email lạ ⇒ một khoá đệm theo địa chỉ thay khoá theo số, cùng số khoá); khoá theo email lưu băm, không lưu địa chỉ; đăng nhập đúng gỡ cả hai. Mọi giá trị là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { SECRET, world, seedStaff } from "../../../tests/audit/harness.mjs";
import { khoaBamAuth } from "./khoa-bam.ts";
import { hashPin } from "../staff/password.ts";
import { PHONE_LIMIT } from "./throttle.ts";

const DT = "88888888-8888-4888-8888-888888888801"; // đối tác, có email đăng nhập
const DT2 = "88888888-8888-4888-8888-888888888802"; // đối tác, KHÔNG email đăng nhập (chỉ email liên hệ)
const SUP = "77777777-7777-4777-8777-777777777777"; // Toàn quyền, có email đăng nhập (đi qua cổng bảo trì)
const SO = "0900000021";
const SO2 = "0900000022";
const SO_SUP = "0900000007";
const EMAIL = "doi.tac@example.com";
const EMAIL2 = "lien.he@example.com";
const EMAIL_SUP = "chu.he.thong@example.com";
const PIN = "135790";
const SAI = "246802";

let ipSo = 0;
/** Mỗi lời gọi một địa chỉ mạng khác (khoá theo địa chỉ mạng không che bài đếm theo email). */
const ip = (): string => `198.51.100.${(ipSo++ % 250) + 1}`;
const dangNhap = (w: any, dinhDanh: unknown, pin: unknown = PIN, diaChi = ip()) =>
  w.call("POST", "/api/auth/login", { body: { phone: dinhDanh, pin }, headers: { "cf-connecting-ip": diaChi } });

async function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: DT, phone: SO, name: "Đối Tác Một", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: DT2, phone: SO2, name: "Đối Tác Hai", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: SUP, phone: SO_SUP, name: "Chủ", perms: ["SUPER_ADMIN"] });
  const bam = await hashPin(PIN);
  w.sqlite.prepare("UPDATE staff SET pin_hash = ?").run(bam);
  w.sqlite.prepare("UPDATE staff SET login_email = ? WHERE id = ?").run(EMAIL, DT);
  w.sqlite.prepare("UPDATE staff SET login_email = ? WHERE id = ?").run(EMAIL_SUP, SUP);
  // DT2 có EMAIL2 là email LIÊN HỆ ở hồ sơ (ADR-0001: email liên hệ khác email đăng nhập) — gõ địa chỉ này không đăng nhập được.
  const at = new Date().toISOString();
  w.sqlite.prepare(`INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, valid_to_date, created_at, updated_at)
    VALUES ('lh-dt2', ?, 'EMAIL', ?, ?, 1, '2026-01-01', NULL, ?, ?)`).run(`pty-${DT2}`, EMAIL2, EMAIL2, at, at);
  return w;
}
const phien = (w: any, id: string): number => Number(w.q("SELECT count(*) AS n FROM aut_session WHERE staff_id = ? AND ended_at IS NULL", id)[0].n);
const dem = (w: any, key: string): number => Number(w.q("SELECT count(*) AS n FROM login_attempt WHERE key = ?", key)[0].n);

test("email đăng nhập + PIN ⇒ 200, cấp phiên; gõ hoa / khoảng trắng đầu cuối vẫn khớp; số + PIN vẫn như cũ", async () => {
  const w = await setup();
  const r = await dangNhap(w, `  ${EMAIL.toUpperCase()} `);
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.staff.id, DT);
  assert.match(r.headers.get("set-cookie") ?? "", /td_session=/);
  assert.equal(phien(w, DT), 1);
  const so = await dangNhap(w, SO);
  assert.equal(so.status, 200, so.text);
  assert.equal(so.json.staff.id, DT);
});

test("mọi ca sai trả CÙNG một thân 401 với ca sai số: email lạ, PIN sai, tài khoản ngưng, email chỉ là email liên hệ, email sai dạng", async () => {
  const w = await setup();
  const goc = await dangNhap(w, "0912999888"); // số không có tài khoản
  assert.equal(goc.status, 401, goc.text);
  const saiPinSo = await dangNhap(w, SO, SAI);
  assert.deepEqual([saiPinSo.status, saiPinSo.json], [goc.status, goc.json], "PIN sai qua số");
  const ca: [string, () => Promise<any>][] = [
    ["email lạ", () => dangNhap(w, "khong.co@example.com")],
    ["PIN sai qua email", () => dangNhap(w, EMAIL, SAI)],
    ["email chỉ là email liên hệ (chưa phải email đăng nhập)", () => dangNhap(w, EMAIL2)],
    ["email sai dạng (không có gì trước «@»)", () => dangNhap(w, "@example.com")],
    ["email có khoảng trắng bên trong", () => dangNhap(w, "doi tac@example.com")],
  ];
  for (const [ten, goi] of ca) {
    const r = await goi();
    assert.deepEqual([r.status, r.json], [goc.status, goc.json], ten);
  }
  w.sqlite.prepare("UPDATE staff SET active = 0 WHERE id = ?").run(DT);
  const ngung = await dangNhap(w, EMAIL);
  assert.deepEqual([ngung.status, ngung.json], [goc.status, goc.json], "tài khoản ngưng, PIN đúng, qua email");
  assert.equal(phien(w, DT) + phien(w, DT2), 0, "không cấp phiên nào");
});

/** Khoá chống dò theo email (ADR-0259 Đ3): băm có khoá (mục đích "thr-email"), không địa chỉ thô. */
const khoaEmail = async (email: string): Promise<string> => `email:${await khoaBamAuth(SECRET, "thr-email", email)}`;
const khoaDem = async (email: string): Promise<string> => `email-dem:${await khoaBamAuth(SECRET, "thr-email", email)}`;

test("ADR-0259 Đ3 (thay đoạn ghim cũ): sai bằng email đủ trần ⇒ khoá CẢ đăng nhập bằng số; mọi cách viết hoa đếm chung MỘT khoá băm; khoá tự hết theo cửa sổ; đăng nhập đúng gỡ cả hai", async () => {
  const w = await setup();
  const viet = [EMAIL, EMAIL.toUpperCase(), ` ${EMAIL} `, "Doi.Tac@Example.com", "DOI.tac@example.COM"];
  for (let i = 0; i < PHONE_LIMIT; i++) assert.equal((await dangNhap(w, viet[i % viet.length], SAI)).status, 401, `lần sai ${i + 1}`);
  const ke = await khoaEmail(EMAIL);
  assert.equal(dem(w, ke), PHONE_LIMIT, "một khoá băm cho mọi cách viết");
  assert.equal(dem(w, `phone:${SO}`), PHONE_LIMIT, "mỗi lượt trừ cả vào khoá theo số của đúng tài khoản");
  assert.equal(w.q("SELECT count(*) AS n FROM login_attempt WHERE key LIKE 'email%' AND key <> ?", ke)[0].n, 0, "không khoá đệm khi email có tài khoản");
  assert.equal(w.q("SELECT count(*) AS n FROM login_attempt WHERE key LIKE ?", `%${EMAIL}%`)[0].n, 0, "không lưu địa chỉ thô");
  assert.equal((await dangNhap(w, EMAIL)).status, 429);
  assert.equal((await dangNhap(w, SO)).status, 429, "khoá luôn đăng nhập bằng số");
  assert.equal(phien(w, DT), 0);
  // Khoá tự hết theo cửa sổ của bộ đếm (không ai mở tay): lùi mốc các lần thử ra ngoài cửa sổ 15 phút.
  w.sqlite.prepare("UPDATE login_attempt SET at = at - ? WHERE key IN (?, ?)").run(16 * 60 * 1000, ke, `phone:${SO}`);
  assert.equal((await dangNhap(w, EMAIL)).status, 200);
  assert.deepEqual([dem(w, ke), dem(w, `phone:${SO}`)], [0, 0], "đăng nhập đúng bằng email gỡ cả hai khoá");
});

test("ADR-0259 Đ3: sai bằng số rồi đúng bằng số ⇒ gỡ cả khoá theo email của tài khoản; trộn số và email vẫn chỉ 5 lượt mỗi tài khoản", async () => {
  const w = await setup();
  const ke = await khoaEmail(EMAIL);
  for (let i = 0; i < 2; i++) assert.equal((await dangNhap(w, EMAIL, SAI)).status, 401);
  for (let i = 0; i < 2; i++) assert.equal((await dangNhap(w, SO, SAI)).status, 401);
  assert.equal(dem(w, `phone:${SO}`), 4);
  assert.equal((await dangNhap(w, SO)).status, 200);
  assert.deepEqual([dem(w, ke), dem(w, `phone:${SO}`)], [0, 0], "đăng nhập đúng bằng số gỡ cả khoá theo email");
  for (let i = 0; i < 3; i++) assert.equal((await dangNhap(w, SO, SAI)).status, 401);
  for (let i = 0; i < 2; i++) assert.equal((await dangNhap(w, EMAIL, SAI)).status, 401);
  assert.equal((await dangNhap(w, EMAIL)).status, 429, "3 sai bằng số + 2 sai bằng email = đủ trần 5");
});

test("ADR-0259 Đ3: email lạ đặt CÙNG số khoá (khoá đệm theo địa chỉ thay khoá theo số), không địa chỉ thô; khoá đệm của email này không chặn email lạ khác", async () => {
  const w = await setup();
  const ip1 = "203.0.113.77";
  const truoc = w.q("SELECT count(*) AS n FROM login_attempt")[0].n;
  assert.equal((await dangNhap(w, EMAIL, SAI, ip1)).status, 401);
  const coTk = w.q("SELECT count(*) AS n FROM login_attempt")[0].n - truoc;
  const la = "khong.co@example.com";
  assert.equal((await dangNhap(w, la, SAI, "203.0.113.78")).status, 401);
  const soKhoaLa = w.q("SELECT count(*) AS n FROM login_attempt")[0].n - truoc - coTk;
  assert.equal(soKhoaLa, coTk, "email lạ và email có tài khoản đặt cùng số khoá");
  assert.equal(dem(w, await khoaDem(la)), 1);
  assert.equal(dem(w, await khoaEmail(la)), 1);
  assert.equal(w.q("SELECT count(*) AS n FROM login_attempt WHERE key LIKE '%@%'")[0].n, 0, "không khoá nào chứa địa chỉ thô");
  for (let i = 0; i < PHONE_LIMIT; i++) await dangNhap(w, la, SAI);
  assert.equal((await dangNhap(w, la, SAI)).status, 429);
  assert.equal((await dangNhap(w, "khac.nua@example.com", SAI)).status, 401, "khoá đệm theo địa chỉ, không chung toàn hệ thống");
});

test("ADR-0259 Đ3: «Mở khoá» của Quản trị gỡ cả khoá theo số, theo email và lớp hai của tài khoản", async () => {
  const w = await setup();
  for (let i = 0; i < PHONE_LIMIT; i++) await dangNhap(w, EMAIL, SAI);
  w.sqlite.prepare("INSERT INTO login_attempt (id, key, at) VALUES ('mfa-1', ?, ?)").run(`mfa:${DT}`, Date.now());
  assert.equal((await dangNhap(w, SO)).status, 429);
  const r = await w.call("POST", `/api/staff/${DT}/unlock`, { as: SUP, body: {} });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual([dem(w, await khoaEmail(EMAIL)), dem(w, `phone:${SO}`), dem(w, `mfa:${DT}`)], [0, 0, 0]);
  assert.equal((await dangNhap(w, EMAIL)).status, 200);
});

test("email sai dạng không ghi khoá email nào (chỉ khoá theo địa chỉ mạng)", async () => {
  const w = await setup();
  assert.equal((await dangNhap(w, "@sai", PIN, "203.0.113.9")).status, 401);
  assert.equal((await dangNhap(w, `${"a".repeat(200)}@example.com`, PIN, "203.0.113.9")).status, 401);
  assert.equal(w.q("SELECT count(*) AS n FROM login_attempt WHERE key LIKE 'email:%'")[0].n, 0);
  assert.equal(dem(w, "ip:203.0.113.9"), 2);
});

test("bảo trì: tra tài khoản theo email như theo số — đối tác 503 cùng thân với email lạ, không tiêu lượt thử; Toàn quyền đăng nhập bằng email được", async () => {
  const w = await setup();
  w.sqlite.exec(`UPDATE mnt_setting SET enabled = 1, ends_at = '${new Date(Date.now() + 3600_000).toISOString()}' WHERE id = 'default'`);
  const dt = await dangNhap(w, EMAIL);
  assert.equal(dt.status, 503, dt.text);
  assert.equal(dt.json.error.code, "maintenance");
  const la = await dangNhap(w, "khong.co@example.com");
  const so = await dangNhap(w, SO);
  assert.deepEqual([la.status, la.json], [dt.status, dt.json], "email lạ cùng thân");
  assert.deepEqual([so.status, so.json], [dt.status, dt.json], "đối tác qua số cùng thân");
  assert.equal(w.q("SELECT count(*) AS n FROM login_attempt")[0].n, 0, "cổng bảo trì đứng TRƯỚC bộ chống dò PIN");
  const sup = await dangNhap(w, EMAIL_SUP.toUpperCase());
  assert.equal(sup.status, 200, sup.text);
  assert.equal(sup.json.staff.id, SUP);
});

test("400: thiếu định danh hoặc PIN sai dạng ⇒ câu «Cần số điện thoại hoặc email và mã PIN 6 số.»", async () => {
  const w = await setup();
  for (const [dd, pin] of [["", PIN], [EMAIL, "12345"], [EMAIL, null]] as const) {
    const r = await dangNhap(w, dd, pin);
    assert.equal(r.status, 400, r.text);
    assert.deepEqual(r.json.error, { code: "invalid_input", message: "Cần số điện thoại hoặc email và mã PIN 6 số." });
  }
});

test("hồ sơ /api/auth/me mang email đăng nhập CHỈ khi tài khoản có (trang Tôi hiện «Đăng nhập bằng»); tài khoản khác không có trường này", async () => {
  const w = await setup();
  const me = await w.call("GET", "/api/auth/me", { as: DT });
  assert.equal(me.status, 200, me.text);
  assert.equal(me.json.staff.loginEmail, EMAIL);
  const me2 = await w.call("GET", "/api/auth/me", { as: DT2 });
  assert.equal(me2.status, 200, me2.text);
  assert.equal("loginEmail" in me2.json.staff, false);
  // Danh sách Quản lý tài khoản (toAccount) không mang email đăng nhập (ngoài phạm vi ADR-0257 Đ6.3).
  const ds = await w.call("GET", "/api/staff", { as: SUP });
  assert.equal(ds.status, 200, ds.text);
  assert.equal(ds.text.includes(EMAIL), false);
});

test("ADR-0259 Đ3: đăng nhập đúng bằng PIN KHÔNG gỡ khoá lớp hai `mfa:` (biết PIN không xoá được bộ đếm dò mã bước hai)", async () => {
  const w = await setup();
  w.sqlite.prepare("INSERT INTO login_attempt (id, key, at) VALUES ('mfa-giu', ?, ?)").run(`mfa:${DT}`, Date.now());
  assert.equal((await dangNhap(w, EMAIL)).status, 200);
  assert.equal((await dangNhap(w, SO)).status, 200);
  assert.equal(dem(w, `mfa:${DT}`), 1);
});
