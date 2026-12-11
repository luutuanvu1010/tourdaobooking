// ADR-0259 Đ2, Đ3 (kế hoạch Task 2): phát mã và kiểm mã của việc «mọi tài khoản tự thêm email đăng nhập» — hai hàm của auth (`guiMaEmailDangNhap`, `kiemMaEmailDangNhap`).
// Chạy trên SQLite thật dựng từ migrations (tests/audit/harness.mjs), bộ gửi thư GIẢ gắn vào env.EMAIL (khuôn src/modules/auth/hai-lop-email.test.ts). Route thuộc Task 4;
// bài này gọi thẳng hàm, riêng ca «không qua route xác nhận email lớp hai và ngược lại» đi qua route thật của lớp hai.
// Cũng là bài phụ trách cột N4 `aut_login_email_code.code_hash` của bộ dò «nhật ký không chứa dữ liệu hạng N3/N4» (tests/audit/nhat-ky-hang.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { SECRET, world, seedStaff } from "../../../tests/audit/harness.mjs";
import { doNhatKyHang } from "../../../tests/audit/nhat-ky-hang.mjs";
import { hashPin } from "../staff/password.ts";
import { sha256Hex } from "./mfa-crypto.ts";
import { khoaBamAuth } from "./khoa-bam.ts";
import { emailBody } from "./mfa-email.ts";
import {
  EMAIL_DN_GLOBAL_LIMIT, EMAIL_DN_MAIL_LIMIT, EMAIL_DN_NHAN_LIMIT, EMAIL_DN_SAI_LIMIT, emailDnMailKey, emailDnNhanKey, emailDnSaiKey, guiMaEmailDangNhap, kiemMaEmailDangNhap,
  thuMaEmailDangNhap,
} from "./email-dang-nhap.ts";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";
const D = "44444444-4444-4444-8444-444444444444";
const PIN = "135790";
const EMAIL = "an.nguyen@gmail.com";
const EMAIL_B = "binh.tran@gmail.com";
const TU = "no-reply@tourdao.vn";
const PHUT = 60_000;

type Thu = { to: string; from: string; subject: string; text?: string; html?: string };

async function setup(o: { mailer?: "ok" | "nem" } = {}) {
  const w = world();
  const thu: Thu[] = [];
  const truocKhiGui: number[] = [];
  w.env.EMAIL = {
    send: async (m: Thu) => {
      truocKhiGui.push(w.q("SELECT count(*) AS n FROM aut_login_email_code")[0].n);
      if (o.mailer === "nem") throw new Error(`E_PROVIDER_DETAIL gửi tới ${m.to} hỏng`);
      thu.push(m);
    },
  };
  w.env.FEEDBACK_MAIL_FROM = TU;
  seedStaff(w.sqlite, { id: A, phone: "0900000001", name: "An", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: B, phone: "0900000002", name: "Bình", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: C, phone: "0900000003", name: "Chi", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: D, phone: "0900000004", name: "Dũng", perms: ["SALES"] });
  w.sqlite.prepare("UPDATE staff SET pin_hash = ?").run(await hashPin(PIN));
  return { w, thu, truocKhiGui };
}
const maTrongThu = (t: Thu): string => /(\d{6})/.exec(t.text ?? "")![1]!;
const dongMa = (w: any, id = A) =>
  w.q("SELECT id, email_hash, code_hash, attempts, used_at, revoked_at, expires_at, created_by, created_at FROM aut_login_email_code WHERE staff_id = ? ORDER BY created_at, rowid", id);
const demKhoa = (w: any, key: string): number => w.q("SELECT count(*) AS n FROM login_attempt WHERE key = ?", key)[0].n;
const khoaLop2VaSo = (w: any): string[] => w.q("SELECT key FROM login_attempt WHERE key LIKE 'mfa%' OR key LIKE 'phone:%' OR key LIKE 'email:%'").map((r: any) => r.key);
const saiMa = (dung: string): string => String((Number(dung) + 1) % 1_000_000).padStart(6, "0");
let ipn = 0;
const ip = () => `198.51.100.${(++ipn % 250) + 1}`;

async function batLog<T>(f: () => Promise<T>): Promise<{ kq: T; log: string }> {
  const goc = { log: console.log, warn: console.warn, error: console.error };
  let log = "";
  const ghi = (...a: unknown[]) => void (log += a.map(String).join(" ") + "\n");
  console.log = ghi; console.warn = ghi; console.error = ghi;
  try {
    return { kq: await f(), log };
  } finally {
    Object.assign(console, goc);
  }
}

test("gửi mã: da-gui; thư tới đúng địa chỉ, mẫu RIÊNG (không phải thư lớp hai), mã không ở chủ đề, không liên kết; dòng mã ghi TRƯỚC khi gửi, chỉ băm có khoá", async () => {
  const { w, thu, truocKhiGui } = await setup();
  const now = Date.now();
  assert.deepEqual(await guiMaEmailDangNhap(w.env, A, EMAIL, now), { kq: "da-gui" });
  assert.equal(thu.length, 1);
  assert.equal(thu[0]!.to, EMAIL);
  assert.equal(thu[0]!.from, TU);
  const code = maTrongThu(thu[0]!);
  assert.notEqual(thu[0]!.subject, emailBody(code).subject, "không dùng mẫu «Mã xác minh đăng nhập» của lớp hai");
  assert.notEqual(thu[0]!.text, emailBody(code).text);
  assert.deepEqual(thu[0], { to: EMAIL, from: TU, ...thuMaEmailDangNhap(code) });
  assert.ok(!thu[0]!.subject.includes(code), "mã không nằm ở chủ đề (hiện trên màn hình khoá)");
  assert.doesNotMatch(JSON.stringify({ s: thu[0]!.subject, t: thu[0]!.text, h: thu[0]!.html }), /http|:\/\/|href|www\.|\.vn|\.com/i, "thân và chủ đề không liên kết, không tên miền");
  assert.deepEqual(truocKhiGui, [1], "dòng mã phải có trong CSDL trước lúc gửi (Hiến chương 5.16)");
  const [d] = dongMa(w);
  assert.equal(d.code_hash, await sha256Hex(`${A}:${d.id}:${code}`));
  assert.equal(d.email_hash, await khoaBamAuth(SECRET, "email-dn", EMAIL), "băm CÓ KHOÁ, mục đích email-dn");
  assert.notEqual(d.email_hash, await sha256Hex(EMAIL), "không phải băm trần");
  assert.equal(d.created_by, A);
  assert.equal(Date.parse(d.expires_at) - now, 10 * PHUT, "sống 10 phút");
  assert.equal(demKhoa(w, emailDnMailKey(A)), 1);
  assert.equal(demKhoa(w, emailDnNhanKey(d.email_hash)), 1);
  assert.deepEqual(khoaLop2VaSo(w), []);
});

test("kiểm mã đúng: ok, mã bị tiêu, bộ đếm sai email-dn:<id> được xoá; dùng lại → het-han", async () => {
  const { w, thu } = await setup();
  const now = Date.now();
  await guiMaEmailDangNhap(w.env, A, EMAIL, now);
  const code = maTrongThu(thu[0]!);
  assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, saiMa(code), EMAIL, now + 1000), { kq: "sai" });
  assert.equal(demKhoa(w, emailDnSaiKey(A)), 1);
  assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, ` ${code} `, EMAIL, now + 2000), { kq: "ok" });
  assert.notEqual(dongMa(w)[0].used_at, null);
  assert.equal(demKhoa(w, emailDnSaiKey(A)), 0, "đúng thì xoá bộ đếm sai");
  assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, code, EMAIL, now + 3000), { kq: "het-han" });
  // Mã của A không dùng được cho tài khoản khác.
  await guiMaEmailDangNhap(w.env, A, EMAIL, now + 4000);
  assert.deepEqual(await kiemMaEmailDangNhap(w.env, B, maTrongThu(thu[1]!), EMAIL, now + 5000), { kq: "het-han" });
});

test("mã gửi tới A mà xác nhận kèm B: sai, mã không bị tiêu, đếm một lần sai; xác nhận kèm A vẫn được", async () => {
  const { w, thu } = await setup();
  const now = Date.now();
  await guiMaEmailDangNhap(w.env, A, EMAIL, now);
  const code = maTrongThu(thu[0]!);
  assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, code, EMAIL_B, now + 1000), { kq: "sai" });
  const [d] = dongMa(w);
  assert.equal(d.used_at, null);
  assert.equal(d.attempts, 1);
  assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, code, EMAIL, now + 2000), { kq: "ok" });
});

test("sai 5 lần thì mã hết dùng (trần theo mã — tách khỏi trần theo tài khoản bằng cách xoá bộ đếm email-dn:<id>)", async () => {
  const { w, thu } = await setup();
  const now = Date.now();
  await guiMaEmailDangNhap(w.env, A, EMAIL, now);
  const code = maTrongThu(thu[0]!);
  for (let i = 0; i < 5; i++) assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, saiMa(code), EMAIL, now + i), { kq: "sai" });
  assert.equal(dongMa(w)[0].attempts, 5);
  w.sqlite.prepare("DELETE FROM login_attempt WHERE key = ?").run(emailDnSaiKey(A));
  assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, code, EMAIL, now + 10), { kq: "het-han" }, "mã đúng sau 5 lần sai vẫn bị từ chối");
  assert.equal(dongMa(w)[0].used_at, null);
});

test("trần theo tài khoản: 5 lần sai mỗi 15 phút tính CHUNG mọi mã; lần thứ 6 bị khoá kể cả mã đúng; không khoá mfa: hay phone:", async () => {
  const { w, thu } = await setup();
  const now = Date.now();
  await guiMaEmailDangNhap(w.env, A, EMAIL, now);
  for (let i = 0; i < 3; i++) assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, saiMa(maTrongThu(thu[0]!)), EMAIL, now + i), { kq: "sai" });
  await guiMaEmailDangNhap(w.env, A, EMAIL, now + 100);
  const code2 = maTrongThu(thu[1]!);
  for (let i = 0; i < 2; i++) assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, saiMa(code2), EMAIL, now + 200 + i), { kq: "sai" });
  assert.equal(dongMa(w)[1].attempts, 2, "mã thứ hai mới sai 2 lần — chặn dưới đây là trần theo tài khoản, không phải theo mã");
  const k = await kiemMaEmailDangNhap(w.env, A, code2, EMAIL, now + 300);
  assert.equal(k.kq, "khoa");
  assert.ok(k.kq === "khoa" && k.retryAfterSeconds > 0 && k.retryAfterSeconds <= 15 * 60);
  assert.equal(dongMa(w)[1].used_at, null);
  assert.deepEqual(khoaLop2VaSo(w), [], "không khoá lớp hai hay đăng nhập");
  // Hết cửa sổ 15 phút thì nhập lại được (mã đã hết hạn nên het-han, không còn khoa).
  assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, code2, EMAIL, now + 16 * PHUT), { kq: "het-han" });
});

test("quá 10 phút thì bị từ chối (het-han), mã không bị tiêu", async () => {
  const { w, thu } = await setup();
  const now = Date.now();
  await guiMaEmailDangNhap(w.env, A, EMAIL, now);
  const code = maTrongThu(thu[0]!);
  assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, code, EMAIL, now + 10 * PHUT), { kq: "het-han" });
  assert.equal(dongMa(w)[0].used_at, null);
  // Mã còn 1 mili giây vẫn nhận (ranh giới đúng 10 phút).
  await guiMaEmailDangNhap(w.env, A, EMAIL, now + 11 * PHUT);
  assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, maTrongThu(thu[1]!), EMAIL, now + 21 * PHUT - 1), { kq: "ok" });
});

test("gửi mã mới thì mã cũ hết dùng: dòng cũ có revoked_at, mã cũ bị từ chối, mã mới dùng được", async () => {
  const { w, thu } = await setup();
  const now = Date.now();
  await guiMaEmailDangNhap(w.env, A, EMAIL, now);
  await guiMaEmailDangNhap(w.env, A, EMAIL, now + 1000);
  const [cu, moi] = dongMa(w);
  assert.notEqual(cu.revoked_at, null);
  assert.equal(moi.revoked_at, null);
  assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, maTrongThu(thu[0]!), EMAIL, now + 2000), { kq: "sai" });
  assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, maTrongThu(thu[1]!), EMAIL, now + 3000), { kq: "ok" });
});

test("trần thư theo tài khoản (3 / 15 phút): thư thứ tư bị chặn, không dòng mã, không thư; không khoá mfa: / phone:, đăng nhập bằng số vẫn được", async () => {
  const { w, thu } = await setup();
  const now = Date.now();
  for (let i = 0; i < EMAIL_DN_MAIL_LIMIT; i++) assert.deepEqual(await guiMaEmailDangNhap(w.env, A, `dc${i}@gmail.com`, now + i), { kq: "da-gui" });
  const r = await guiMaEmailDangNhap(w.env, A, "dc9@gmail.com", now + 10);
  assert.equal(r.kq, "qua-tran");
  assert.ok(r.kq === "qua-tran" && r.tran === "tai-khoan" && r.retryAfterSeconds > 0);
  assert.equal(thu.length, 3);
  assert.equal(dongMa(w).length, 3);
  assert.equal(demKhoa(w, emailDnNhanKey(await khoaBamAuth(SECRET, "email-dn", "dc9@gmail.com"))), 0, "lần bị chặn không tính vào trần của địa chỉ");
  assert.deepEqual(khoaLop2VaSo(w), []);
  const login = await w.call("POST", "/api/auth/login", { body: { phone: "0900000001", pin: PIN }, headers: { "cf-connecting-ip": ip() } });
  assert.equal(login.status, 200, login.text);
});

test("trần thư theo địa chỉ nhận (3 / 15 phút, khoá bằng băm có khoá): tài khoản thứ tư gửi cùng địa chỉ bị chặn; lượt đã đặt của trần tài khoản được trả lại", async () => {
  const { w, thu } = await setup();
  const now = Date.now();
  for (const [i, s] of [A, B, C].entries()) assert.deepEqual(await guiMaEmailDangNhap(w.env, s, EMAIL, now + i), { kq: "da-gui" });
  const r = await guiMaEmailDangNhap(w.env, D, EMAIL, now + 10);
  assert.equal(r.kq, "qua-tran");
  assert.ok(r.kq === "qua-tran" && r.tran === "dia-chi" && r.retryAfterSeconds > 0);
  assert.equal(thu.length, 3);
  assert.equal(dongMa(w, D).length, 0);
  assert.equal(demKhoa(w, emailDnMailKey(D)), 0, "không thư nào đi ⇒ không tính vào trần của tài khoản");
  const nhan = w.q("SELECT key FROM login_attempt WHERE key LIKE 'email-dn-nhan:%'").map((x: any) => x.key);
  assert.ok(nhan.length === 3 && nhan.every((k: string) => !k.includes("@") && !k.includes("gmail")), "khoá trần địa chỉ không chứa địa chỉ thô");
  assert.equal(EMAIL_DN_NHAN_LIMIT, 3);
  assert.deepEqual(khoaLop2VaSo(w), []);
});

test("trần toàn hệ thống (60 thư / giờ, đếm dòng mã một giờ qua): vượt thì chặn, mã đang mở cũ KHÔNG bị huỷ, không thư; dòng cũ hơn một giờ không tính", async () => {
  const { w, thu } = await setup();
  const now = Date.now();
  assert.equal(EMAIL_DN_GLOBAL_LIMIT, 60);
  assert.deepEqual(await guiMaEmailDangNhap(w.env, A, EMAIL, now - 2 * PHUT), { kq: "da-gui" }); // mã đang mở của A
  const gieo = w.sqlite.prepare(
    "INSERT INTO aut_login_email_code (id, staff_id, email_hash, code_hash, created_at, created_by, updated_at, updated_by, expires_at, attempts, used_at, revoked_at) " +
      "VALUES (?, ?, 'eh', 'ch', ?, ?, ?, ?, ?, 0, NULL, ?)",
  );
  const luc = (ms: number) => new Date(ms).toISOString();
  // 59 dòng nữa trong giờ qua (đã huỷ — vẫn là thư đã gửi) ⇒ đủ 60.
  for (let i = 0; i < 59; i++) gieo.run(`g-${i}`, B, luc(now - 30 * PHUT), B, luc(now - 30 * PHUT), B, luc(now - 20 * PHUT), luc(now - 30 * PHUT));
  const r = await guiMaEmailDangNhap(w.env, A, EMAIL, now);
  assert.equal(r.kq, "qua-tran");
  assert.ok(r.kq === "qua-tran" && r.tran === "toan-he-thong");
  // Dòng cũ nhất trong giờ là dòng gieo 30 phút trước ⇒ một chỗ trống sau ~30 phút.
  assert.ok(r.kq === "qua-tran" && r.retryAfterSeconds > 29 * 60 && r.retryAfterSeconds <= 30 * 60, String(r.kq === "qua-tran" && r.retryAfterSeconds));
  assert.equal(thu.length, 1);
  const cuaA = dongMa(w);
  assert.equal(cuaA.length, 1);
  assert.equal(cuaA[0].revoked_at, null, "vượt trần không huỷ mã đang mở");
  assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, maTrongThu(thu[0]!), EMAIL, now + 1000), { kq: "ok" }, "mã cũ vẫn dùng được");
  assert.equal(demKhoa(w, emailDnMailKey(A)), 1, "lượt của lần bị chặn được trả lại (chỉ còn lần gửi trước)");
  assert.deepEqual(khoaLop2VaSo(w), []);
  // Một giờ sau: các dòng gieo ra khỏi cửa sổ ⇒ gửi được.
  assert.deepEqual(await guiMaEmailDangNhap(w.env, C, EMAIL_B, now + 61 * PHUT), { kq: "da-gui" });
});

test("gửi hỏng: loi-thu; dòng mã vẫn ghi (tự hết hạn), lượt gửi vẫn tính; log chỉ có lý do cố định — không địa chỉ, không mã, không câu lỗi nhà cung cấp", async () => {
  const { w } = await setup({ mailer: "nem" });
  const { kq, log } = await batLog(() => guiMaEmailDangNhap(w.env, A, EMAIL, Date.now()));
  assert.deepEqual(kq, { kq: "loi-thu" });
  assert.equal(dongMa(w).length, 1);
  assert.equal(demKhoa(w, emailDnMailKey(A)), 1);
  assert.match(log, /email_dn_mail_failed/);
  assert.doesNotMatch(log, /an\.nguyen|gmail|E_PROVIDER_DETAIL|\d{6}/);
});

test("mã của việc này không qua /api/account/mfa/email/confirm, và mã bật email lớp hai không qua kiemMaEmailDangNhap (mỗi bên vẫn dùng được mã của mình)", async () => {
  const { w, thu } = await setup();
  // (1) Mã email đăng nhập đưa vào route xác nhận lớp hai → 401, không yếu tố nào được bật, mã email đăng nhập không bị tiêu.
  await guiMaEmailDangNhap(w.env, A, EMAIL, Date.now());
  const maDn = maTrongThu(thu[0]!);
  const c1 = await w.call("POST", "/api/account/mfa/email/confirm", { as: A, body: { email: EMAIL, code: maDn } });
  assert.equal(c1.status, 401, c1.text);
  assert.equal(w.q("SELECT count(*) AS n FROM aut_mfa_factor WHERE staff_id = ?", A)[0].n, 0);
  assert.equal(dongMa(w)[0].used_at, null);
  // (2) Mã bật lớp hai (route /start thật) đưa vào kiemMaEmailDangNhap → không ok; mã bật vẫn dùng được ở route của nó.
  const s = await w.call("POST", "/api/account/mfa/email/start", { as: A, body: { email: EMAIL } });
  assert.equal(s.status, 200, s.text);
  const maBat = maTrongThu(thu[1]!);
  assert.notEqual(maBat, maDn);
  assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, maBat, EMAIL, Date.now()), { kq: "sai" });
  assert.equal(w.q("SELECT used_at FROM aut_mfa_email_code WHERE staff_id = ?", A)[0].used_at, null, "mã bật không bị tiêu");
  const c2 = await w.call("POST", "/api/account/mfa/email/confirm", { as: A, body: { email: EMAIL, code: maBat } });
  assert.equal(c2.status, 200, c2.text);
  assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, maDn, EMAIL, Date.now()), { kq: "ok" }, "mã email đăng nhập vẫn dùng được sau tất cả");
});

test("không bảng nào chứa mã thô hay địa chỉ thô của việc này; nhật ký không chứa giá trị hạng N3/N4 (aut_login_email_code.code_hash)", async () => {
  const { w, thu } = await setup();
  const DIA_CHI = "zq.khong-lo@example.org";
  const now = Date.now();
  await guiMaEmailDangNhap(w.env, B, DIA_CHI, now);
  await kiemMaEmailDangNhap(w.env, B, saiMa(maTrongThu(thu[0]!)), DIA_CHI, now + 1);
  await guiMaEmailDangNhap(w.env, B, DIA_CHI, now + 2);
  const code = maTrongThu(thu[1]!);
  assert.deepEqual(await kiemMaEmailDangNhap(w.env, B, code, DIA_CHI, now + 3), { kq: "ok" });
  const bang = w.q("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").map((r: any) => r.name as string);
  const lo: string[] = [];
  for (const t of bang) {
    // Chỉ xét ô kiểu chữ (ô số như giá tiền có thể trùng 6 chữ số ngẫu nhiên); mã thô phải đứng riêng, không là một đoạn của chuỗi số / băm hex dài hơn.
    const chu = w.q(`SELECT * FROM "${t}"`).flatMap((r: any) => Object.values(r).filter((v): v is string => typeof v === "string"));
    if (chu.some((v: string) => v.includes(DIA_CHI) || v.includes("khong-lo"))) lo.push(`${t}: địa chỉ thô`);
    for (const m of [maTrongThu(thu[0]!), code]) if (chu.some((v: string) => new RegExp(`(^|[^0-9a-f])${m}([^0-9a-f]|$)`).test(v))) lo.push(`${t}: mã thô ${m}`);
  }
  assert.deepEqual(lo, []);
  const ds = doNhatKyHang(w.sqlite, ["aut_login_email_code.code_hash"]);
  assert.deepEqual(ds.rong, [], "bài rỗng: cột N4 phụ trách chưa có dữ liệu thật");
  assert.deepEqual(ds.lo, [], "nhật ký chứa giá trị hạng N3/N4");
  assert.equal(EMAIL_DN_SAI_LIMIT, 5);
});
