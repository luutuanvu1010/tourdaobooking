// ADR-0263 Đ1, Đ2 (đặc tả 2026-12-10 «Quên mã PIN», ví dụ 2 và 4): phát mã và kiểm mã của việc «Quên mã PIN» — hai hàm của auth (`guiMaQuenPin`, `kiemMaQuenPin`).
// Chạy trên SQLite thật dựng từ migrations (tests/audit/harness.mjs), bộ gửi thư GIẢ gắn vào env.EMAIL, `exec.waitUntil` giả gom lời hứa gửi thư (thư đi NGOÀI thời gian trả lời).
// Route (lô đặt PIN, nhật ký, không cấp phiên) kiểm ở src/modules/accounts/quen-ma-pin-route.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { SECRET, world, seedStaff } from "../../../tests/audit/harness.mjs";
import { hashPin } from "../staff/password.ts";
import { sha256Hex } from "./mfa-crypto.ts";
import { khoaBamAuth } from "./khoa-bam.ts";
import { guiMaEmailDangNhap, kiemMaEmailDangNhap, thuMaEmailDangNhap } from "./email-dang-nhap.ts";
import * as esbuild from "esbuild";
import { QUEN_PIN_GLOBAL_LIMIT, QUEN_PIN_IP_LIMIT, QUEN_PIN_NHAN_LIMIT, duDieuKienQuenPin, quenPinIpKey, quenPinNhanKey, thuMaQuenPin } from "./quen-ma-pin.ts";

// Hai hàm công bố của auth/index.ts (tra tài khoản THẬT qua staff + Thùng rác) — gói bằng esbuild vì index.ts import thư mục module (khuôn accounts/chua-kich-hoat.test.ts).
type AuthIndex = typeof import("./index.ts");
const goi = await esbuild.build({ entryPoints: [new URL("./index.ts", import.meta.url).pathname], bundle: true, format: "esm", platform: "neutral", target: "es2022", write: false });
const { guiMaQuenPin, kiemMaQuenPin } = (await import(`data:text/javascript;base64,${Buffer.from(goi.outputFiles[0]!.text).toString("base64")}`)) as AuthIndex;

const A = "11111111-1111-4111-8111-111111111111"; // hợp lệ
const NGUNG = "22222222-2222-4222-8222-222222222222";
const RAC = "33333333-3333-4333-8333-333333333333"; // ở Thùng rác (cột email giả lập còn giữ — lưới thứ hai)
const TOAN = "44444444-4444-4444-8444-444444444444"; // Toàn quyền (câu 2-a: không dùng đường này)
const B = "55555555-5555-4555-8555-555555555555"; // hợp lệ, email khác
const KHONG_EMAIL = "66666666-6666-4666-8666-666666666666";
const PIN = "135790";
const EMAIL = "an.nguyen@gmail.com";
const EMAIL_B = "binh.tran@gmail.com";
const E_NGUNG = "ngung@gmail.com";
const E_RAC = "rac@gmail.com";
const E_TOAN = "toan@gmail.com";
const E_LA = "la@gmail.com";
const TU = "no-reply@tourdao.vn";
const PHUT = 60_000;

type Thu = { to: string; from: string; subject: string; text?: string; html?: string };

async function setup() {
  const w = world();
  const thu: Thu[] = [];
  const truocKhiGui: number[] = [];
  const cho: Promise<unknown>[] = [];
  w.env.EMAIL = {
    send: async (m: Thu) => {
      truocKhiGui.push(w.q("SELECT count(*) AS n FROM aut_pin_reset_code")[0].n);
      await new Promise((r) => setTimeout(r, 0)); // thư «đi» ở lượt sau của vòng sự kiện — hàm phải trả lời trước đó
      thu.push(m);
    },
  };
  w.env.FEEDBACK_MAIL_FROM = TU;
  const exec = { waitUntil: (p: Promise<unknown>) => void cho.push(p), passThroughOnException: () => {} } as unknown as ExecutionContext;
  seedStaff(w.sqlite, { id: A, phone: "0900000001", name: "An", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: NGUNG, phone: "0900000002", name: "Ngưng", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: RAC, phone: "0900000003", name: "Rác", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: TOAN, phone: "0900000004", name: "Toàn", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: B, phone: "0900000005", name: "Bình", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: KHONG_EMAIL, phone: "0900000006", name: "Không", perms: ["SALES"] });
  w.sqlite.prepare("UPDATE staff SET pin_hash = ?").run(await hashPin(PIN));
  for (const [id, e] of [[A, EMAIL], [NGUNG, E_NGUNG], [RAC, E_RAC], [TOAN, E_TOAN], [B, EMAIL_B]]) w.sqlite.prepare("UPDATE staff SET login_email = ? WHERE id = ?").run(e, id);
  w.sqlite.prepare("UPDATE staff SET active = 0 WHERE id = ?").run(NGUNG);
  w.sqlite.prepare("INSERT INTO stf_staff_trash (id, staff_id, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES ('t1', ?, ?, ?, ?, ?, ?, ?)")
    .run(RAC, "2026-12-01T00:00:00.000Z", TOAN, "2026-12-01T00:00:00.000Z", TOAN, "2026-12-01T00:00:00.000Z", TOAN);
  const xong = async () => void (await Promise.all(cho.splice(0)));
  return { w, thu, truocKhiGui, exec, xong };
}
const maTrongThu = (t: Thu): string => /(\d{6})/.exec(t.text ?? "")![1]!;
const dongMa = (w: any, id = A) =>
  w.q("SELECT id, email_hash, code_hash, attempts, used_at, revoked_at, expires_at, created_by FROM aut_pin_reset_code WHERE staff_id = ? ORDER BY created_at, rowid", id);
const demKhoa = (w: any, key: string): number => w.q("SELECT count(*) AS n FROM login_attempt WHERE key = ?", key)[0].n;
const khoaKhac = (w: any): string[] => w.q("SELECT key FROM login_attempt WHERE key NOT LIKE 'quen-pin%'").map((r: any) => r.key);
const saiMa = (dung: string): string => String((Number(dung) + 1) % 1_000_000).padStart(6, "0");
let ipn = 0;
const ip = () => `198.51.100.${(++ipn % 250) + 1}`;

test("gửi mã (ca hợp lệ): ok; thư đi trong waitUntil, mẫu RIÊNG, mã không ở chủ đề, không liên kết; dòng mã ghi TRƯỚC khi gửi, chỉ băm có khoá mục đích riêng", async () => {
  const { w, thu, truocKhiGui, exec, xong } = await setup();
  const now = Date.now();
  const diaChiMang = ip();
  assert.deepEqual(await guiMaQuenPin(w.env, exec, EMAIL, diaChiMang, now), { kq: "ok" });
  assert.equal(thu.length, 0, "thư chưa đi trong lúc trả lời — gửi trong waitUntil");
  await xong();
  assert.equal(thu.length, 1);
  const code = maTrongThu(thu[0]!);
  assert.deepEqual(thu[0], { to: EMAIL, from: TU, ...thuMaQuenPin(code) });
  assert.notEqual(thu[0]!.subject, thuMaEmailDangNhap(code).subject, "mẫu riêng, không dùng thư email đăng nhập");
  assert.ok(!thu[0]!.subject.includes(code));
  assert.doesNotMatch(JSON.stringify({ s: thu[0]!.subject, t: thu[0]!.text, h: thu[0]!.html }), /http|:\/\/|href|www\.|\.vn|\.com/i);
  assert.deepEqual(truocKhiGui, [1], "dòng mã có trong CSDL trước lúc gửi (Hiến chương 5.16)");
  const [d] = dongMa(w);
  assert.equal(d.code_hash, await sha256Hex(`${A}:${d.id}:${code}`));
  assert.equal(d.email_hash, await khoaBamAuth(SECRET, "quen-pin", EMAIL), "băm CÓ KHOÁ, mục đích quen-pin");
  assert.notEqual(d.email_hash, await khoaBamAuth(SECRET, "email-dn", EMAIL), "không chung mục đích với email đăng nhập");
  assert.equal(d.created_by, A);
  assert.equal(Date.parse(d.expires_at) - now, 10 * PHUT, "sống 10 phút");
  assert.equal(demKhoa(w, quenPinNhanKey(await khoaBamAuth(SECRET, "quen-pin", EMAIL))), 1);
  assert.equal(demKhoa(w, quenPinIpKey(await khoaBamAuth(SECRET, "quen-pin-ip", diaChiMang))), 1);
  assert.deepEqual(khoaKhac(w), [], "khoá riêng: không đụng phone:, email:, mfa:, email-dn");
});

test("Đ1: email lạ, tài khoản ngưng, ở Thùng rác, Toàn quyền — CÙNG kết quả như ca hợp lệ, không thư, không dòng mã, CÙNG số lượt đếm", async () => {
  for (const e of [E_LA, E_NGUNG, E_RAC, E_TOAN]) {
    const { w, thu, exec, xong } = await setup();
    const diaChiMang = ip();
    assert.deepEqual(await guiMaQuenPin(w.env, exec, e, diaChiMang), { kq: "ok" }, e);
    await xong();
    assert.equal(thu.length, 0, `${e}: không thư nào đi`);
    assert.equal(w.q("SELECT count(*) AS n FROM aut_pin_reset_code")[0].n, 0, `${e}: không dòng mã`);
    assert.equal(demKhoa(w, quenPinNhanKey(await khoaBamAuth(SECRET, "quen-pin", e))), 1, `${e}: vẫn đếm theo địa chỉ`);
    assert.equal(demKhoa(w, quenPinIpKey(await khoaBamAuth(SECRET, "quen-pin-ip", diaChiMang))), 1, `${e}: vẫn đếm theo địa chỉ mạng`);
  }
});

test("Đ1: tài khoản không có email đăng nhập — email liên hệ hay số không tra được; tài khoản Thùng rác chỉ bị lọc ở máy (trigger là lưới cuối, không ném)", async () => {
  const { w, thu, exec, xong } = await setup();
  assert.deepEqual(await guiMaQuenPin(w.env, exec, "0900000006", ip()), { kq: "ok" }, "số điện thoại không phải email");
  assert.deepEqual(await guiMaQuenPin(w.env, exec, E_RAC, ip()), { kq: "ok" });
  await xong();
  assert.equal(thu.length, 0);
});

test("mã mới làm mã cũ hết dùng; mỗi tài khoản một mã mở", async () => {
  const { w, thu, exec, xong } = await setup();
  const now = Date.now();
  await guiMaQuenPin(w.env, exec, EMAIL, ip(), now);
  await guiMaQuenPin(w.env, exec, EMAIL, ip(), now + 1000);
  await xong();
  assert.equal(thu.length, 2);
  const [cu, moi] = dongMa(w);
  assert.notEqual(cu.revoked_at, null);
  assert.equal(moi.revoked_at, null);
  assert.deepEqual(await kiemMaQuenPin(w.env, EMAIL, maTrongThu(thu[0]!), ip(), now + 2000), { kq: "sai" }, "mã cũ không dùng được");
  const ok = await kiemMaQuenPin(w.env, EMAIL, maTrongThu(thu[1]!), ip(), now + 3000);
  assert.equal(ok.kq, "ok");
});

test("trần theo địa chỉ: 3 thư / 15 phút; lần thứ 4 qua-tran (không thư); khác địa chỉ không vướng", async () => {
  const { w, thu, exec, xong } = await setup();
  const now = Date.now();
  for (let i = 0; i < QUEN_PIN_NHAN_LIMIT; i++) assert.deepEqual(await guiMaQuenPin(w.env, exec, EMAIL, ip(), now + i), { kq: "ok" });
  const r = await guiMaQuenPin(w.env, exec, EMAIL, ip(), now + 10);
  assert.equal(r.kq, "qua-tran");
  assert.equal(QUEN_PIN_NHAN_LIMIT, 3);
  assert.deepEqual(await guiMaQuenPin(w.env, exec, EMAIL_B, ip(), now + 11), { kq: "ok" });
  await xong();
  assert.equal(thu.length, 4);
  // Email lạ cũng bị trần như vậy (không lộ khác biệt).
  for (let i = 0; i < 3; i++) await guiMaQuenPin(w.env, exec, E_LA, ip(), now + 20 + i);
  assert.equal((await guiMaQuenPin(w.env, exec, E_LA, ip(), now + 30)).kq, "qua-tran");
  // Hết cửa sổ 15 phút thì gửi lại được.
  assert.deepEqual(await guiMaQuenPin(w.env, exec, EMAIL, ip(), now + 15 * PHUT + 100), { kq: "ok" });
});

test("trần theo địa chỉ mạng: 10 lần / 15 phút, CHUNG gửi mã và đặt PIN", async () => {
  const { w, exec } = await setup();
  const now = Date.now();
  const mot = "203.0.113.7";
  const emails = ["a1@gmail.com", "a2@gmail.com", "a3@gmail.com", "a4@gmail.com", "a5@gmail.com", "a6@gmail.com"];
  for (let i = 0; i < 6; i++) assert.deepEqual(await guiMaQuenPin(w.env, exec, emails[i]!, mot, now + i), { kq: "ok" });
  for (let i = 0; i < 4; i++) assert.deepEqual(await kiemMaQuenPin(w.env, EMAIL, "000000", mot, now + 10 + i), { kq: "sai" });
  assert.equal(QUEN_PIN_IP_LIMIT, 10);
  assert.equal((await guiMaQuenPin(w.env, exec, "a7@gmail.com", mot, now + 20)).kq, "qua-tran");
  assert.equal((await kiemMaQuenPin(w.env, EMAIL, "000000", mot, now + 21)).kq, "khoa");
});

test("trần toàn Nền tảng: 60 dòng mã / giờ; vượt thì trả CÙNG «ok» (không thư) — trần này phụ thuộc trạng thái nên không được lộ ra", async () => {
  const { w, thu, exec, xong } = await setup();
  const now = Date.now();
  const t = new Date(now - 30 * PHUT).toISOString();
  const chen = w.sqlite.prepare(
    "INSERT INTO aut_pin_reset_code (id, staff_id, email_hash, code_hash, created_at, created_by, updated_at, updated_by, expires_at, attempts, used_at, revoked_at) VALUES (?, ?, 'x', 'x', ?, NULL, ?, NULL, ?, 0, ?, NULL)",
  );
  for (let i = 0; i < QUEN_PIN_GLOBAL_LIMIT; i++) chen.run(`g${i}`, B, t, t, t, t);
  assert.equal(QUEN_PIN_GLOBAL_LIMIT, 60);
  assert.deepEqual(await guiMaQuenPin(w.env, exec, EMAIL, ip(), now), { kq: "ok" });
  await xong();
  assert.equal(thu.length, 0);
  assert.equal(dongMa(w).length, 0);
});

test("kiểm mã đúng: ok kèm tài khoản; mã bị tiêu; dùng lại → sai", async () => {
  const { w, thu, exec, xong } = await setup();
  const now = Date.now();
  await guiMaQuenPin(w.env, exec, EMAIL, ip(), now);
  await xong();
  const code = maTrongThu(thu[0]!);
  assert.deepEqual(await kiemMaQuenPin(w.env, EMAIL, saiMa(code), ip(), now + 1000), { kq: "sai" });
  assert.equal(dongMa(w)[0].attempts, 1);
  assert.deepEqual(await kiemMaQuenPin(w.env, EMAIL, ` ${code} `, ip(), now + 2000), { kq: "ok", taiKhoan: { id: A, phone: "0900000001" } });
  assert.notEqual(dongMa(w)[0].used_at, null);
  assert.deepEqual(await kiemMaQuenPin(w.env, EMAIL, code, ip(), now + 3000), { kq: "sai" });
});

test("mã gửi tới A, nhập kèm email B: sai, mã của A không bị tiêu", async () => {
  const { w, thu, exec, xong } = await setup();
  const now = Date.now();
  await guiMaQuenPin(w.env, exec, EMAIL, ip(), now);
  await xong();
  assert.deepEqual(await kiemMaQuenPin(w.env, EMAIL_B, maTrongThu(thu[0]!), ip(), now + 1), { kq: "sai" });
  assert.equal(dongMa(w)[0].used_at, null);
});

test("5 lần sai thì mã hết dùng; hết 10 phút thì hết dùng", async () => {
  const { w, thu, exec, xong } = await setup();
  const now = Date.now();
  await guiMaQuenPin(w.env, exec, EMAIL, ip(), now);
  await xong();
  const code = maTrongThu(thu[0]!);
  for (let i = 0; i < 5; i++) assert.deepEqual(await kiemMaQuenPin(w.env, EMAIL, saiMa(code), ip(), now + i), { kq: "sai" });
  assert.equal(dongMa(w)[0].attempts, 5);
  assert.deepEqual(await kiemMaQuenPin(w.env, EMAIL, code, ip(), now + 10), { kq: "sai" }, "mã đúng sau 5 lần sai vẫn bị từ chối");
  await guiMaQuenPin(w.env, exec, EMAIL, ip(), now + 20);
  await xong();
  assert.deepEqual(await kiemMaQuenPin(w.env, EMAIL, maTrongThu(thu[1]!), ip(), now + 20 + 10 * PHUT + 1), { kq: "sai" }, "quá 10 phút");
});

test("Đ1 lúc đặt PIN: tài khoản bị ngưng hay thành Toàn quyền SAU khi nhận mã → sai, mã không bị tiêu", async () => {
  const { w, thu, exec, xong } = await setup();
  const now = Date.now();
  await guiMaQuenPin(w.env, exec, EMAIL, ip(), now);
  await xong();
  const code = maTrongThu(thu[0]!);
  w.sqlite.prepare("UPDATE staff SET active = 0 WHERE id = ?").run(A);
  assert.deepEqual(await kiemMaQuenPin(w.env, EMAIL, code, ip(), now + 1), { kq: "sai" });
  w.sqlite.prepare("UPDATE staff SET active = 1 WHERE id = ?").run(A);
  w.sqlite.exec(`INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at) VALUES ('${A}-SA', '${A}', 'SUPER_ADMIN', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')`);
  assert.deepEqual(await kiemMaQuenPin(w.env, EMAIL, code, ip(), now + 2), { kq: "sai" });
  assert.equal(dongMa(w)[0].used_at, null);
});

test("mục đích riêng: mã email đăng nhập (ADR-0259) không đặt được PIN, mã «Quên mã PIN» không gắn được email đăng nhập", async () => {
  const { w, thu, exec, xong } = await setup();
  const now = Date.now();
  // Mã email đăng nhập của A gửi tới chính email đăng nhập của A.
  assert.deepEqual(await guiMaEmailDangNhap(w.env, A, EMAIL, now), { kq: "da-gui" });
  const maDn = maTrongThu(thu[0]!);
  assert.deepEqual(await kiemMaQuenPin(w.env, EMAIL, maDn, ip(), now + 1), { kq: "sai" });
  await guiMaQuenPin(w.env, exec, EMAIL, ip(), now + 2);
  await xong();
  const maQp = maTrongThu(thu[1]!);
  assert.notEqual(maQp, maDn);
  w.sqlite.prepare("UPDATE aut_login_email_code SET revoked_at = ? WHERE staff_id = ?").run(new Date(now).toISOString(), A);
  assert.deepEqual(await kiemMaEmailDangNhap(w.env, A, maQp, EMAIL, now + 3), { kq: "het-han" });
  assert.equal(dongMa(w)[0].used_at, null);
});

test("duDieuKienQuenPin (luật thuần Đ1): chỉ tài khoản đang hoạt động, không ở Thùng rác, không giữ Toàn quyền", () => {
  const t = { id: "x", phone: "0900000001", active: true, permissions: ["PARTNER"], trongThungRac: false };
  assert.equal(duDieuKienQuenPin(t), true);
  assert.equal(duDieuKienQuenPin(null), false);
  assert.equal(duDieuKienQuenPin({ ...t, active: false }), false);
  assert.equal(duDieuKienQuenPin({ ...t, trongThungRac: true }), false);
  assert.equal(duDieuKienQuenPin({ ...t, permissions: ["ADMIN", "SUPER_ADMIN"] }), false);
  assert.equal(duDieuKienQuenPin({ ...t, permissions: ["ADMIN"] }), true, "Quản trị (không Toàn quyền) dùng được");
});
