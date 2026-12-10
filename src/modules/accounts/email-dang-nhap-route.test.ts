// ADR-0259 Task 4: hai route tự phục vụ ở trang «Tôi» — `POST /api/account/email-dang-nhap/gui-ma` (email + PIN) và `/xac-nhan` (email + mã) — chạy CẢ ứng dụng trên SQLite thật
// (tests/audit/harness.mjs) với bộ gửi thư GIẢ ở env.EMAIL. Hợp đồng lỗi: src/shared/contracts.ts (EmailDangNhapGuiMaResponse, EmailDangNhapXacNhanResponse).
// Cũng là bài phụ trách cột N4 `aut_login_email_code.code_hash` của bộ dò «nhật ký không chứa dữ liệu hạng N3/N4» (tests/audit/nhat-ky-hang.mjs): route GHI nhật ký.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../../../tests/audit/harness.mjs";
import { doNhatKyHang } from "../../../tests/audit/nhat-ky-hang.mjs";
import { hashPin } from "../staff/password.ts";
import { PHONE_LIMIT } from "../auth/throttle.ts";

const A = "0e591000-0000-4000-8000-000000000001"; // Đối tác (không lớp hai bắt buộc — đăng nhập lại bằng PIN cấp phiên ngay)
const B = "0e591000-0000-4000-8000-000000000002"; // Đối tác khác
const BH = "0e591000-0000-4000-8000-000000000003"; // Bán hàng (được bật email lớp hai)
const SO: Record<string, string> = { [A]: "0905910001", [B]: "0905910002", [BH]: "0905910003" };
const PIN = "135790";
const SAI = "246802";
const EMAIL = "An.Nguyen@Gmail.com"; // gõ chữ hoa — máy lưu dạng chuẩn hoá
const EMAIL_CHUAN = "an.nguyen@gmail.com";
const EMAIL_2 = "an.moi@gmail.com";
const TU = "no-reply@tourdao.vn";

type Thu = { to: string; from: string; subject: string; text?: string; html?: string };

async function setup(o: { mailer?: "ok" | "nem" } = {}) {
  const w = world();
  w.env.MFA_ENCRYPTION_KEY = Buffer.alloc(32, 4).toString("base64");
  w.env.FEEDBACK_MAIL_FROM = TU;
  const thu: Thu[] = [];
  w.env.EMAIL = {
    send: async (m: Thu) => {
      if (o.mailer === "nem") throw new Error(`E_PROVIDER gửi tới ${m.to} hỏng`);
      thu.push(m);
    },
  };
  seedStaff(w.sqlite, { id: A, phone: SO[A], name: "An", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: B, phone: SO[B], name: "Bình", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: BH, phone: SO[BH], name: "Bán Hàng", perms: ["SALES"] });
  w.sqlite.prepare("UPDATE staff SET pin_hash = ?").run(await hashPin(PIN));
  return { w, thu };
}
type W = Awaited<ReturnType<typeof setup>>["w"];
const guiMa = (w: W, as: string, body: unknown) => w.call("POST", "/api/account/email-dang-nhap/gui-ma", { as, body });
const xacNhan = (w: W, as: string, body: unknown) => w.call("POST", "/api/account/email-dang-nhap/xac-nhan", { as, body });
const maTrongThu = (t: Thu): string => /(\d{6})/.exec(t.text ?? "")![1]!;
const cot = (w: W, id: string): string | null => (w.q("SELECT login_email AS e FROM staff WHERE id = ?", id)[0] as { e: string | null }).e;
const nhatKy = (w: W) => w.q("SELECT staff_id, action, detail, target_id FROM audit_log WHERE action = 'login_email_set' ORDER BY rowid").map((r: any) => ({ ...r }));
let ipn = 0;
const dangNhap = (w: W, dinhDanh: string, pin = PIN) =>
  w.call("POST", "/api/auth/login", { body: { phone: dinhDanh, pin }, headers: { "cf-connecting-ip": `198.51.100.${(++ipn % 250) + 1}` } });

/** Thêm trọn hai bước cho `as`; trả mã đã dùng. */
async function them(w: W, thu: Thu[], as: string, email: string): Promise<void> {
  const g = await guiMa(w, as, { email, pin: PIN });
  assert.equal(g.status, 200, g.text);
  const x = await xacNhan(w, as, { email, code: maTrongThu(thu.at(-1)!) });
  assert.equal(x.status, 200, x.text);
}

test("thêm: gửi mã (PIN đúng) → thư tới đúng địa chỉ → xác nhận ⇒ cột đặt, trả loginEmail; nhật ký «thêm» không địa chỉ; đăng nhập lại bằng email + PIN được, bằng số vẫn được", async () => {
  const { w, thu } = await setup();
  const g = await guiMa(w, A, { email: EMAIL, pin: PIN });
  assert.equal(g.status, 200, g.text);
  assert.deepEqual(g.json, { sent: true });
  assert.equal(thu.length, 1);
  assert.equal(thu[0]!.to, EMAIL_CHUAN);
  const x = await xacNhan(w, A, { email: EMAIL, code: maTrongThu(thu[0]!) });
  assert.equal(x.status, 200, x.text);
  assert.deepEqual(x.json, { loginEmail: EMAIL_CHUAN });
  assert.equal(cot(w, A), EMAIL_CHUAN);
  assert.deepEqual(nhatKy(w), [{ staff_id: A, action: "login_email_set", detail: "thêm", target_id: A }]);
  const qe = await dangNhap(w, EMAIL_CHUAN);
  assert.equal(qe.status, 200, qe.text);
  assert.equal(qe.json.staff.id, A);
  assert.equal((await dangNhap(w, SO[A]!)).status, 200);
});

test("PIN sai ở bước gửi: 401 invalid_pin, không thư nào đi, lượt sai tính vào bộ chống dò PIN theo số (đủ trần ⇒ 429)", async () => {
  const { w, thu } = await setup();
  for (let i = 0; i < PHONE_LIMIT; i++) {
    const r = await guiMa(w, A, { email: EMAIL, pin: SAI });
    assert.equal(r.status, 401, r.text);
    assert.equal(r.json.error.code, "invalid_pin");
  }
  assert.equal(thu.length, 0);
  assert.equal(w.q("SELECT count(*) AS n FROM aut_login_email_code")[0].n, 0);
  const khoa = await guiMa(w, A, { email: EMAIL, pin: PIN });
  assert.equal(khoa.status, 429, khoa.text);
  assert.equal(khoa.json.error.code, "too_many_attempts");
  assert.equal((await dangNhap(w, SO[A]!)).status, 429, "cùng bộ đếm với đăng nhập");
});

test("400: email sai dạng (dấu phẩy, khoảng trắng, quá 200 ký tự, thiếu chấm), PIN sai dạng; email trùng email đang dùng của chính mình ⇒ same_email, không thư", async () => {
  const { w, thu } = await setup();
  for (const email of ["a,b@gmail.com", "a b@gmail.com", `${"a".repeat(195)}@gmail.com`, "a@gmail", "", 7]) {
    const r = await guiMa(w, A, { email, pin: PIN });
    assert.equal(r.status, 400, `${String(email).slice(0, 20)}: ${r.text}`);
    assert.equal(r.json.error.code, "invalid_input");
  }
  assert.equal((await guiMa(w, A, { email: EMAIL, pin: "12" })).status, 400);
  await them(w, thu, A, EMAIL);
  const n = thu.length;
  const r = await guiMa(w, A, { email: ` ${EMAIL.toUpperCase()} `, pin: PIN });
  assert.equal(r.status, 400, r.text);
  assert.equal(r.json.error.code, "same_email");
  assert.equal(thu.length, n);
  assert.equal((await xacNhan(w, A, { email: EMAIL, code: "" })).status, 400);
  assert.equal((await xacNhan(w, A, { email: "sai", code: "123456" })).status, 400);
});

test("mã gửi tới A mà xác nhận kèm địa chỉ B ⇒ 401 invalid_code, cột không đổi", async () => {
  const { w, thu } = await setup();
  assert.equal((await guiMa(w, A, { email: EMAIL, pin: PIN })).status, 200);
  const r = await xacNhan(w, A, { email: EMAIL_2, code: maTrongThu(thu[0]!) });
  assert.equal(r.status, 401, r.text);
  assert.equal(r.json.error.code, "invalid_code");
  assert.equal(cot(w, A), null);
  assert.deepEqual(nhatKy(w), []);
});

test("email đã là email đăng nhập của tài khoản khác: bước gửi trả như thường; bước xác nhận 409 login_email_taken; cột của cả hai không đổi", async () => {
  const { w, thu } = await setup();
  await them(w, thu, B, EMAIL);
  const g = await guiMa(w, A, { email: EMAIL, pin: PIN });
  assert.equal(g.status, 200, g.text);
  assert.deepEqual(g.json, { sent: true }, "không lộ email đã có tài khoản");
  const x = await xacNhan(w, A, { email: EMAIL, code: maTrongThu(thu.at(-1)!) });
  assert.equal(x.status, 409, x.text);
  assert.deepEqual(x.json.error, { code: "login_email_taken", message: "Email này đang dùng để đăng nhập một tài khoản khác. Hãy nhập email khác." });
  assert.equal(cot(w, A), null);
  assert.equal(cot(w, B), EMAIL_CHUAN);
  assert.equal(nhatKy(w).length, 1, "chỉ dòng của B");
});

test("đổi: thư báo đi tới email CŨ (không địa chỉ mới, không liên kết); nhật ký «đổi» không địa chỉ; thư báo gửi hỏng không làm hỏng lệnh", async () => {
  const { w, thu } = await setup();
  await them(w, thu, A, EMAIL);
  await them(w, thu, A, EMAIL_2);
  await w.choNen();
  assert.equal(cot(w, A), EMAIL_2);
  const bao = thu.filter((t) => !/\d{6}/.test(t.text ?? ""));
  assert.equal(bao.length, 1);
  assert.equal(bao[0]!.to, EMAIL_CHUAN);
  for (const phan of [bao[0]!.subject, bao[0]!.text ?? "", bao[0]!.html ?? ""]) {
    assert.equal(phan.includes(EMAIL_2), false, "không địa chỉ mới");
    assert.doesNotMatch(phan, /https?:|www\.|\.vn|\.com/i, "không liên kết, không tên miền");
  }
  assert.deepEqual(nhatKy(w).map((r: any) => r.detail), ["thêm", "đổi"]);
  for (const r of w.q("SELECT detail FROM audit_log WHERE detail IS NOT NULL")) assert.equal(/@/.test(String((r as any).detail)), false, "nhật ký không chứa email");
  // Thư báo hỏng: lệnh vẫn 200, cột vẫn đổi.
  const { w: w2, thu: thu2 } = await setup();
  await them(w2, thu2, A, EMAIL);
  w2.env.EMAIL = { send: async (m: Thu) => { if (!/\d{6}/.test(m.text ?? "")) throw new Error(`hỏng ${m.to}`); thu2.push(m); } };
  await them(w2, thu2, A, EMAIL_2);
  await w2.choNen();
  assert.equal(cot(w2, A), EMAIL_2);
});

test("xác nhận xong gỡ khoá chống dò PIN theo địa chỉ mới đã bị nạp từ trước (R4)", async () => {
  const { w, thu } = await setup();
  for (let i = 0; i < PHONE_LIMIT; i++) assert.equal((await dangNhap(w, EMAIL_CHUAN, SAI)).status, 401);
  assert.equal((await dangNhap(w, EMAIL_CHUAN)).status, 429, "email lạ đã bị nạp đủ trần");
  await them(w, thu, A, EMAIL);
  const r = await dangNhap(w, EMAIL_CHUAN);
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.staff.id, A);
});

test("trần và lỗi gửi: vượt 3 thư mỗi 15 phút ⇒ 429 too_many_attempts có Retry-After; gửi hỏng ⇒ 502 mail_failed", async () => {
  const { w } = await setup();
  for (let i = 0; i < 3; i++) assert.equal((await guiMa(w, A, { email: `x${i}@gmail.com`, pin: PIN })).status, 200);
  const r = await guiMa(w, A, { email: "x9@gmail.com", pin: PIN });
  assert.equal(r.status, 429, r.text);
  assert.equal(r.json.error.code, "too_many_attempts");
  assert.ok(Number(r.headers.get("retry-after")) > 0);
  const { w: w2 } = await setup({ mailer: "nem" });
  const h = await guiMa(w2, A, { email: EMAIL, pin: PIN });
  assert.equal(h.status, 502, h.text);
  assert.equal(h.json.error.code, "mail_failed");
});

test("mã của việc này không qua route xác nhận email lớp hai, và mã bật email lớp hai không qua route xác nhận email đăng nhập", async () => {
  const { w, thu } = await setup();
  assert.equal((await guiMa(w, BH, { email: EMAIL, pin: PIN })).status, 200);
  const maDn = maTrongThu(thu.at(-1)!);
  const r1 = await w.call("POST", "/api/account/mfa/email/confirm", { as: BH, body: { email: EMAIL, code: maDn } });
  assert.equal(r1.status, 401, r1.text);
  assert.equal(w.q("SELECT count(*) AS n FROM aut_mfa_factor WHERE staff_id = ?", BH)[0].n, 0);
  const s = await w.call("POST", "/api/account/mfa/email/start", { as: BH, body: { email: EMAIL_2 } });
  assert.equal(s.status, 200, s.text);
  const maLop2 = maTrongThu(thu.at(-1)!);
  const r2 = await xacNhan(w, BH, { email: EMAIL_2, code: maLop2 });
  assert.equal(r2.status, 401, r2.text);
  assert.equal(cot(w, BH), null);
  // Cả hai mã vẫn dùng được ở đúng route của mình.
  assert.equal((await xacNhan(w, BH, { email: EMAIL, code: maDn })).status, 200);
  assert.equal((await w.call("POST", "/api/account/mfa/email/confirm", { as: BH, body: { email: EMAIL_2, code: maLop2 } })).status, 200);
});

test("không lộ: thân trả về, nhật ký, bảng chống dò không chứa mã thô; nhật ký không chứa giá trị N3/N4 (bài phụ trách aut_login_email_code.code_hash)", async () => {
  const { w, thu } = await setup();
  await them(w, thu, A, EMAIL);
  const ma = maTrongThu(thu[0]!);
  for (const r of w.q("SELECT key FROM login_attempt")) assert.equal(String((r as any).key).includes(EMAIL_CHUAN), false, "khoá chống dò không chứa địa chỉ thô");
  for (const r of w.q("SELECT detail FROM audit_log WHERE detail IS NOT NULL")) assert.equal(String((r as any).detail).includes(ma), false);
  const ds = doNhatKyHang(w.sqlite, ["aut_login_email_code.code_hash"]);
  assert.deepEqual(ds.rong, []);
  assert.deepEqual(ds.lo, []);
});
