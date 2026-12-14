// ADR-0263 Đ1–Đ4 (đặc tả 2026-12-10 «Quên mã PIN», ví dụ 1–5): hai route CÔNG KHAI `POST /api/auth/quen-pin/gui-ma` (email + Turnstile) và `/dat-pin` (email + mã + PIN mới hai lần)
// — chạy CẢ ứng dụng trên SQLite thật (tests/audit/harness.mjs), bộ gửi thư GIẢ ở env.EMAIL, Turnstile hỏi `fetch` toàn cục đã thay bằng bản giả (khuôn xin-ma-route.test.ts).
// Cũng là bài phụ trách cột N4 `aut_pin_reset_code.code_hash` của bộ dò «nhật ký không chứa dữ liệu hạng N3/N4» (tests/audit/nhat-ky-hang.mjs): route GHI nhật ký.
import { after, test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../../../tests/audit/harness.mjs";
import { doNhatKyHang } from "../../../tests/audit/nhat-ky-hang.mjs";
import { hashPin } from "../staff/password.ts";

const GUI = "/api/auth/quen-pin/gui-ma";
const DAT = "/api/auth/quen-pin/dat-pin";
const TOT = "token-tot";
const goc = globalThis.fetch;
globalThis.fetch = (async (url: any, init: any) => {
  if (!String(url).includes("challenges.cloudflare.com")) return goc(url, init);
  const ok = new URLSearchParams(String(init?.body)).get("response") === TOT;
  return new Response(JSON.stringify({ success: ok, "error-codes": ok ? [] : ["invalid-input-response"] }), { status: 200 });
}) as typeof fetch;
after(() => { globalThis.fetch = goc; });

const A = "0e263000-0000-4000-8000-000000000001"; // Đối tác, có email đăng nhập
const NGUNG = "0e263000-0000-4000-8000-000000000002";
const RAC = "0e263000-0000-4000-8000-000000000003";
const TOAN = "0e263000-0000-4000-8000-000000000004";
const CHUA = "0e263000-0000-4000-8000-000000000005"; // chưa kích hoạt (phiếu đã duyệt, tài khoản active = 0)
const PIN = "135790";
const PIN_MOI = "246813";
const EMAIL = "An.Nguyen@Gmail.com"; // gõ chữ hoa — máy chuẩn hoá
const EMAIL_CHUAN = "an.nguyen@gmail.com";
const SO_A = "0902630001";
const TU = "no-reply@tourdao.vn";

type Thu = { to: string; from: string; subject: string; text?: string; html?: string };

async function setup() {
  const w = world();
  w.env.TURNSTILE_SECRET_KEY = "khoa-bi-mat-thu";
  w.env.TURNSTILE_SITE_KEY = "khoa-site-thu";
  w.env.FEEDBACK_MAIL_FROM = TU;
  const thu: Thu[] = [];
  w.env.EMAIL = { send: async (m: Thu) => void thu.push(m) };
  seedStaff(w.sqlite, { id: A, phone: SO_A, name: "An", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: NGUNG, phone: "0902630002", name: "Ngưng", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: RAC, phone: "0902630003", name: "Rác", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: TOAN, phone: "0902630004", name: "Toàn", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: CHUA, phone: "0902630005", name: "Chưa", perms: ["PARTNER"] });
  w.sqlite.prepare("UPDATE staff SET pin_hash = ?").run(await hashPin(PIN));
  for (const [id, e] of [[A, EMAIL_CHUAN], [NGUNG, "ngung@gmail.com"], [RAC, "rac@gmail.com"], [TOAN, "toan@gmail.com"], [CHUA, "chua@gmail.com"]]) {
    w.sqlite.prepare("UPDATE staff SET login_email = ? WHERE id = ?").run(e, id);
  }
  w.sqlite.prepare("UPDATE staff SET active = 0 WHERE id IN (?, ?)").run(NGUNG, CHUA);
  const t = "2026-12-01T00:00:00.000Z";
  w.sqlite.prepare("INSERT INTO stf_staff_trash (id, staff_id, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES ('t1', ?, ?, ?, ?, ?, ?, ?)").run(RAC, t, TOAN, t, TOAN, t, TOAN);
  return { w, thu };
}
type W = Awaited<ReturnType<typeof setup>>["w"];
let ipn = 0;
const ip = () => ({ "cf-connecting-ip": `198.51.100.${(++ipn % 250) + 1}` });
const gui = (w: W, email: unknown, token: unknown = TOT) => w.call("POST", GUI, { body: { email, turnstileToken: token }, headers: ip() });
const dat = (w: W, body: Record<string, unknown>) => w.call("POST", DAT, { body: { email: EMAIL, pinMoi: PIN_MOI, pinNhapLai: PIN_MOI, ...body }, headers: ip() });
const maTrongThu = (t: Thu): string => /(\d{6})/.exec(t.text ?? "")![1]!;
const dangNhap = (w: W, dinhDanh: string, pin: string) => w.call("POST", "/api/auth/login", { body: { phone: dinhDanh, pin, turnstileToken: TOT }, headers: ip() });
const dongMa = (w: W) => w.q("SELECT staff_id, used_at, attempts FROM aut_pin_reset_code ORDER BY created_at, rowid").map((r: any) => ({ ...r }));
const soPhien = (w: W): number => w.q("SELECT count(*) AS n FROM aut_session")[0].n;

async function layMa(w: W, thu: Thu[]): Promise<string> {
  const g = await gui(w, EMAIL);
  assert.equal(g.status, 200, g.text);
  await w.choNen();
  return maTrongThu(thu.at(-1)!);
}

test("ví dụ 1: gửi mã → câu chung → thư tới email đăng nhập → đặt PIN mới; KHÔNG cấp phiên; đăng nhập lại bằng email hoặc số cùng PIN mới, PIN cũ hết dùng", async () => {
  const { w, thu } = await setup();
  const g = await gui(w, EMAIL);
  assert.equal(g.status, 200, g.text);
  assert.deepEqual(g.json, { ok: true });
  await w.choNen();
  assert.equal(thu.length, 1);
  assert.equal(thu[0]!.to, EMAIL_CHUAN);
  const truoc = soPhien(w);
  const d = await dat(w, { ma: maTrongThu(thu[0]!) });
  assert.equal(d.status, 200, d.text);
  assert.deepEqual(d.json, { ok: true });
  assert.equal(d.headers.get("set-cookie"), null, "không cookie nào — không phiên, không cookie chờ");
  assert.equal(soPhien(w), truoc, "không dòng phiên nào được tạo");
  // Rà soát 14/12/2026 (mục 7): thư BÁO «mã PIN vừa được đặt lại» tới email đăng nhập — chủ tài khoản biết ngay nếu không phải mình làm. Thư không mang mã, PIN, liên kết.
  await w.choNen();
  assert.equal(thu.length, 2, "thư mã + thư báo");
  assert.equal(thu[1]!.to, EMAIL_CHUAN);
  assert.match(thu[1]!.subject, /Mã PIN .* vừa được đặt lại/);
  assert.equal(/\d{6}|http|www\./.test(`${thu[1]!.subject} ${thu[1]!.text} ${thu[1]!.html}`), false, "thư báo không mang mã, PIN hay liên kết");
  assert.equal((await dangNhap(w, EMAIL_CHUAN, PIN)).status, 401, "PIN cũ hết dùng");
  const e = await dangNhap(w, EMAIL_CHUAN, PIN_MOI);
  assert.equal(e.status, 200, e.text);
  assert.equal(e.json.staff.id, A);
  assert.equal((await dangNhap(w, SO_A, PIN_MOI)).status, 200);
});

test("ví dụ 2 + Đ1: email lạ, ngưng, chưa kích hoạt, Thùng rác, Toàn quyền — CÙNG mã trạng thái và thân như ca hợp lệ; không thư, không dòng mã", async () => {
  const { w, thu } = await setup();
  const mau = await gui(w, EMAIL);
  await w.choNen();
  assert.equal(thu.length, 1);
  for (const e of ["la@gmail.com", "ngung@gmail.com", "chua@gmail.com", "rac@gmail.com", "toan@gmail.com"]) {
    const r = await gui(w, e);
    assert.equal(r.status, mau.status, e);
    assert.equal(r.text, mau.text, e);
    assert.equal(r.headers.get("content-type"), mau.headers.get("content-type"), e);
  }
  await w.choNen();
  assert.equal(thu.length, 1, "không thư nào đi cho năm ca lạ");
  assert.deepEqual(dongMa(w).map((d: any) => d.staff_id), [A]);
});

test("ví dụ 2: Toàn quyền, ngưng — đặt PIN bằng mã bất kỳ: CÙNG câu «mã không đúng» như email lạ; PIN không đổi", async () => {
  const { w } = await setup();
  const la = await dat(w, { email: "la@gmail.com", ma: "123987" });
  assert.equal(la.status, 401);
  for (const e of ["toan@gmail.com", "ngung@gmail.com", "rac@gmail.com"]) {
    const r = await dat(w, { email: e, ma: "123987" });
    assert.equal(r.status, la.status, e);
    assert.equal(r.text, la.text, e);
  }
  assert.equal((await dangNhap(w, "0902630004", PIN)).status !== 401, true, "PIN của Toàn quyền không đổi");
});

test("ví dụ 3: đặt PIN xong — mọi phiên của tài khoản kết thúc; khoá «sai PIN quá nhiều» gỡ; máy được tin thu hồi; Face ID GIỮ; nhật ký một dòng không email, không mã", async () => {
  const { w, thu } = await setup();
  // Phiên mở trước khi đặt lại — giữ đúng cookie đó (gọi `as` thì khung thử cấp phiên MỚI khi phiên cũ đã hết).
  const cookie = { cookie: `td_session=${await w.token(A)}` };
  assert.equal((await w.call("GET", "/api/auth/me", { headers: cookie })).status, 200, "có phiên đang mở trước khi đặt lại");
  await new Promise((r) => setTimeout(r, 5)); // mốc đổi PIN SAU mốc cấp phiên (lưới credentials_changed_at so theo mili-giây)
  const t = new Date(Date.now() - 60_000).toISOString();
  for (let i = 0; i < 5; i++) w.sqlite.prepare("INSERT INTO login_attempt (id, key, at) VALUES (?, ?, ?)").run(`la${i}`, `phone:${SO_A}`, Date.now() - 60_000);
  w.sqlite.prepare("INSERT INTO aut_trusted_device (id, staff_id, token_hash, label, created_at, created_by, updated_at, updated_by, last_used_at, expires_at) VALUES ('td1', ?, 'h1', 'Máy cũ', ?, ?, ?, ?, ?, '2099-01-01T00:00:00.000Z')")
    .run(A, t, A, t, A, t);
  w.sqlite.prepare("INSERT INTO aut_passkey (id, staff_id, credential_id, public_key, algorithm, user_handle, label, valid_from_at, created_at, updated_at) VALUES ('pk1', ?, 'cred-cred-cred-cred', 'pk', -7, 'handle-handle-handle', 'iPhone', ?, ?, ?)")
    .run(A, t, t, t);
  const ma = await layMa(w, thu);
  const d = await dat(w, { ma });
  assert.equal(d.status, 200, d.text);
  assert.equal((await w.call("GET", "/api/auth/me", { headers: cookie })).status, 401, "phiên cũ hết");
  assert.equal(w.q("SELECT count(*) AS n FROM aut_session WHERE staff_id = ? AND ended_at IS NULL", A)[0].n, 0, "mọi dòng phiên đã kết thúc");
  assert.equal(w.q("SELECT count(*) AS n FROM login_attempt WHERE key = ?", `phone:${SO_A}`)[0].n, 0, "khoá theo số đã gỡ");
  assert.notEqual(w.q("SELECT revoked_at FROM aut_trusted_device WHERE id = 'td1'")[0].revoked_at, null, "máy được tin bị thu hồi");
  assert.equal(w.q("SELECT valid_to_at FROM aut_passkey WHERE id = 'pk1'")[0].valid_to_at, null, "Face ID giữ nguyên (ADR-0016 Đ6)");
  const nk = w.q("SELECT staff_id, action, target_type, target_id, detail FROM audit_log WHERE action = 'pin_reset_by_email'").map((r: any) => ({ ...r }));
  assert.deepEqual(nk, [{ staff_id: A, action: "pin_reset_by_email", target_type: "staff", target_id: A, detail: null }]);
  const tatCa = JSON.stringify(w.q("SELECT * FROM audit_log"));
  assert.ok(!tatCa.includes(EMAIL_CHUAN) && !tatCa.includes(ma), "nhật ký không chứa email hay mã");
  const ds = doNhatKyHang(w.sqlite, ["aut_pin_reset_code.code_hash"]);
  assert.deepEqual(ds.rong, []);
  assert.deepEqual(ds.lo, []);
});

test("ví dụ 4: mã dùng một lần; mã sai đếm lần; PIN mới yếu / hai lần không khớp / sai dạng ⇒ 400 và mã KHÔNG bị đốt", async () => {
  const { w, thu } = await setup();
  const ma = await layMa(w, thu);
  const yeu = await dat(w, { ma, pinMoi: "123456", pinNhapLai: "123456" });
  assert.equal(yeu.status, 400, yeu.text);
  const lech = await dat(w, { ma, pinNhapLai: "246814" });
  assert.equal(lech.status, 400, lech.text);
  const saiDang = await dat(w, { ma, pinMoi: "12345", pinNhapLai: "12345" });
  assert.equal(saiDang.status, 400);
  assert.deepEqual(dongMa(w).map((d: any) => [d.used_at, d.attempts]), [[null, 0]], "ba lần 400 không đụng mã");
  const sai = await dat(w, { ma: ma === "000000" ? "000001" : "000000" });
  assert.equal(sai.status, 401);
  assert.equal(sai.json.error.code, "invalid_code");
  assert.equal(dongMa(w)[0].attempts, 1);
  assert.equal((await dat(w, { ma })).status, 200);
  const lai = await dat(w, { ma });
  assert.equal(lai.status, 401, "mã đã dùng");
});

test("ví dụ 4: Turnstile — thiếu khoá ⇒ 503 «tạm ngừng» (không thư); token sai ⇒ 403; email sai dạng ⇒ 400", async () => {
  const { w, thu } = await setup();
  const sai = await gui(w, EMAIL, "token-xau");
  assert.equal(sai.status, 403, sai.text);
  assert.equal((await gui(w, "khong-phai-email")).status, 400);
  assert.equal((await gui(w, "0902630001")).status, 400, "số điện thoại không phải email");
  delete w.env.TURNSTILE_SECRET_KEY;
  const tat = await gui(w, EMAIL);
  assert.equal(tat.status, 503, tat.text);
  await w.choNen();
  assert.equal(thu.length, 0);
});

test("ví dụ 4: trần 3 thư / 15 phút / địa chỉ ⇒ 429 «thử lại sau» (như nhau cho email lạ)", async () => {
  const { w, thu } = await setup();
  for (let i = 0; i < 3; i++) assert.equal((await gui(w, EMAIL)).status, 200);
  const r = await gui(w, EMAIL);
  assert.equal(r.status, 429, r.text);
  for (let i = 0; i < 3; i++) await gui(w, "la@gmail.com");
  assert.equal((await gui(w, "la@gmail.com")).status, 429);
  await w.choNen();
  assert.equal(thu.length, 3);
});

test("ví dụ 5: đang bảo trì ⇒ cả hai lệnh 503 `maintenance`, không thư, không dòng mã, PIN không đổi", async () => {
  const { w, thu } = await setup();
  const ma = await layMa(w, thu);
  w.sqlite.exec("UPDATE mnt_setting SET enabled = 1, ends_at = NULL WHERE id = 'default'");
  const a = await gui(w, EMAIL);
  assert.equal(a.status, 503);
  assert.equal(a.json.error.code, "maintenance");
  const b = await dat(w, { ma });
  assert.equal(b.status, 503);
  assert.equal(b.json.error.code, "maintenance");
  await w.choNen();
  assert.equal(thu.length, 1);
  assert.equal(dongMa(w).length, 1);
  assert.equal(dongMa(w)[0].used_at, null);
});

// Người kiểm độc lập 11/12 (Nhẹ 1): bài T16 bỏ qua route công khai nên mục BI_MAT của dat-pin không ai canh thiếu. Bài này canh: thân dat-pin mang PIN mới
// và mã email ⇒ phải có ở BI_MAT (khai báo) VÀ ở KHONG_VE (máy khách không sinh vé, không lưu gì).
test("ADR-0263 rào nới (1): dat-pin có trong BI_MAT và KHONG_VE; gui-ma có trong KHONG_VE", async () => {
  const { BI_MAT, KHONG_VE } = await import("../../shared/lan-gui-bi-mat.ts");
  const co = (ds: readonly { method: string; path: string }[], p: string) => ds.some((m) => m.method === "POST" && m.path === p);
  assert.ok(co(BI_MAT, DAT), "thiếu POST /api/auth/quen-pin/dat-pin ở BI_MAT");
  assert.ok(co(KHONG_VE, DAT), "thiếu POST /api/auth/quen-pin/dat-pin ở KHONG_VE");
  assert.ok(co(KHONG_VE, GUI), "thiếu POST /api/auth/quen-pin/gui-ma ở KHONG_VE");
});
