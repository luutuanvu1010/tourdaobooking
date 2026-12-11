// ADR-0263 Đ3 (đặc tả 2026-12-10 «Quên mã PIN», ví dụ 6, 7): sau khi NHẬP ĐÚNG mã đăng ký, máy xét theo thứ tự (a) email có phiếu mở → vào lại phiếu; (b) phiếu đã duyệt
// chưa kích hoạt → như hôm nay; (c) email là email ĐĂNG NHẬP của tài khoản đang hoạt động → 409 «Email này đã có tài khoản Tour Đảo.», không mở phiếu, không cookie;
// (d) của tài khoản ngưng hoặc ở Thùng rác → 409 «… đang ngưng …», không mở phiếu; (e) còn lại → như hôm nay. Email chỉ trùng LIÊN HỆ / lớp hai thì không báo.
// Mã đăng ký bị tiêu ở (c), (d): không dùng lại được (phải xin mã mới). Khung thử thật (tests/audit/harness.mjs), thư giả, Turnstile giả.
import { after, test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff, world } from "../../../tests/audit/harness.mjs";

const IP = "203.0.113.19";
const TOT = "token-tot";
const goc = globalThis.fetch;
globalThis.fetch = (async (url: any, init: any) => {
  if (!String(url).includes("challenges.cloudflare.com")) return goc(url, init);
  const ok = new URLSearchParams(String(init?.body)).get("response") === TOT;
  return new Response(JSON.stringify({ success: ok, "error-codes": ok ? [] : ["invalid-input-response"] }), { status: 200 });
}) as typeof fetch;
after(() => { globalThis.fetch = goc; });

type Thu = { to: string; text?: string };
function setup(mo = true) {
  const w = world();
  w.env.TURNSTILE_SECRET_KEY = "khoa-bi-mat-thu";
  w.env.TURNSTILE_SITE_KEY = "khoa-site-thu";
  w.env.FEEDBACK_MAIL_FROM = "no-reply@booking.tourdao.vn";
  const thu: Thu[] = [];
  w.env.EMAIL = { send: async (m: Thu) => { thu.push(m); } };
  datMo(w, mo);
  return { w, thu };
}
/** Bảng chính sách chỉ-thêm: đổi công tắc = chèn dòng mới chép dòng hiện hành. */
function datMo(w: any, mo: boolean): void {
  const cu = w.sqlite.prepare("SELECT * FROM dk_policy ORDER BY valid_from_at DESC LIMIT 1").get() as Record<string, unknown>;
  const moi = { ...cu, registration_open: mo ? 1 : 0, id: `thu-${Math.random().toString(36).slice(2)}`, valid_from_at: new Date(Date.parse(String(cu.valid_from_at)) + 1).toISOString() };
  w.sqlite.prepare(`INSERT INTO dk_policy (${Object.keys(moi).join(",")}) VALUES (${Object.keys(moi).map(() => "?").join(",")})`).run(...Object.values(moi));
}
async function layMa(w: any, thu: Thu[], email: string): Promise<string> {
  const r = await w.call("POST", "/api/dang-ky/ma", { body: { email, turnstileToken: TOT }, headers: { "cf-connecting-ip": IP } });
  assert.equal(r.status, 200, r.text);
  await w.choNen();
  return /\b(\d{6})\b/.exec(thu.at(-1)!.text ?? "")![1]!;
}
const xacNhan = (w: any, email: string, ma: string) => w.call("POST", "/api/dang-ky/xac-nhan", { body: { email, ma }, headers: { "cf-connecting-ip": IP } });
const soPhieu = (w: any): number => (w.q("SELECT count(*) AS n FROM dk_registration")[0] as any).n;
function taiKhoan(w: any, id: string, phone: string, email: string, o: { ngung?: boolean; rac?: boolean } = {}) {
  seedStaff(w.sqlite, { id, phone, name: "Người " + id, perms: ["PARTNER"] });
  w.sqlite.prepare("UPDATE staff SET login_email = ?, active = ? WHERE id = ?").run(email, o.ngung ? 0 : 1, id);
  if (o.rac) {
    const t = new Date().toISOString();
    seedStaff(w.sqlite, { id: "tq-" + id, phone: "09" + phone.slice(2, 9) + "9", name: "Toàn Quyền", perms: ["SUPER_ADMIN"] });
    w.sqlite.prepare("INSERT INTO stf_staff_trash (id, staff_id, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run("rac-" + id, id, t, "tq-" + id, t, "tq-" + id, t, "tq-" + id);
  }
}

test("ví dụ 6 — (c) email đăng nhập của tài khoản đang hoạt động: 409 «đã có tài khoản», không phiếu, không cookie; mã đã tiêu (nhập lại ⇒ 401)", async () => {
  const { w, thu } = setup();
  taiKhoan(w, "tk-an", "0912000001", "an@vidu.com");
  const ma = await layMa(w, thu, "An@Vidu.com ");
  const r = await xacNhan(w, "an@vidu.com", ma);
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "email_has_account");
  assert.equal(r.json.error.message, "Email này đã có tài khoản Tour Đảo.");
  assert.equal(r.headers.get("set-cookie"), null);
  assert.equal(soPhieu(w), 0);
  assert.equal((await xacNhan(w, "an@vidu.com", ma)).status, 401, "mã đăng ký không dùng lại được");
});

test("(c) thắng công tắc đóng: công tắc TẮT vẫn báo «đã có tài khoản», không «tạm ngừng»", async () => {
  const { w, thu } = setup();
  taiKhoan(w, "tk-an", "0912000001", "an@vidu.com");
  // công tắc tắt: xin mã cho email chưa có phiếu không gửi thư (ADR-0206 Đ9) ⇒ xin mã lúc mở, tắt trước khi nhập
  const ma = await layMa(w, thu, "an@vidu.com");
  datMo(w, false);
  const r = await xacNhan(w, "an@vidu.com", ma);
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "email_has_account");
});

test("(d) tài khoản ngưng, hoặc ở Thùng rác: 409 «đang ngưng», không phiếu, không cookie", async () => {
  for (const o of [{ ngung: true }, { rac: true }]) {
    const { w, thu } = setup();
    taiKhoan(w, "tk-b", "0912000002", "b@vidu.com", o);
    const r = await xacNhan(w, "b@vidu.com", await layMa(w, thu, "b@vidu.com"));
    assert.equal(r.status, 409, `${JSON.stringify(o)}: ${r.text}`);
    assert.equal(r.json.error.code, "email_account_suspended");
    assert.equal(r.json.error.message, "Email này gắn với một tài khoản đang ngưng. Hãy liên hệ Tour Đảo.");
    assert.equal(r.headers.get("set-cookie"), null);
    assert.equal(soPhieu(w), 0);
  }
});

test("(a) email có phiếu đang mở thắng (c): vào lại phiếu, 200, có cookie", async () => {
  const { w, thu } = setup();
  const dau = await xacNhan(w, "c@vidu.com", await layMa(w, thu, "c@vidu.com"));
  assert.equal(dau.status, 200, dau.text);
  taiKhoan(w, "tk-c", "0912000003", "c@vidu.com");
  const r = await xacNhan(w, "c@vidu.com", await layMa(w, thu, "c@vidu.com"));
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.trangThai, "DANG_DIEN");
  assert.equal(soPhieu(w), 1);
});

test("(e) email chỉ trùng email lớp hai (không phải email đăng nhập): như hôm nay, mở phiếu", async () => {
  const { w, thu } = setup();
  seedStaff(w.sqlite, { id: "tk-d", phone: "0912000004", name: "Người D", perms: ["SALES"] });
  const at = new Date().toISOString();
  w.sqlite.prepare("INSERT INTO aut_mfa_factor (id, staff_id, kind, secret_enc, email, last_totp_step, valid_from_at, valid_to_at, created_at, created_by, updated_at, updated_by) VALUES ('yt-d', 'tk-d', 'EMAIL', NULL, 'd@vidu.com', 0, ?, NULL, ?, 'tk-d', ?, 'tk-d')").run(at, at, at);
  const r = await xacNhan(w, "d@vidu.com", await layMa(w, thu, "d@vidu.com"));
  assert.equal(r.status, 200, r.text);
  assert.equal(soPhieu(w), 1);
});
