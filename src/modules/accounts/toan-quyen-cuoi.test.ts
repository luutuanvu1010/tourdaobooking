// Chặn ngưng / gỡ quyền tài khoản Toàn quyền CUỐI CÙNG đang hoạt động (lỗ có từ trước Phần 2 ADR-0238; sổ điều phối ruling 42) — ROUTE THẬT trên SQLite dựng từ migrations
// (khung tests/audit/harness.mjs). Ba đường làm một Toàn quyền thôi là Toàn quyền hoạt động: PATCH /api/staff/:id (ngưng), PUT …/permissions (gỡ SUPER_ADMIN, đường cũ),
// PUT …/roles (đổi vai / chỉnh tay làm mất SUPER_ADMIN). Mỗi đường có câu bảo vệ TRONG lô ghi (cùng một biểu thức «Toàn quyền còn lại» với lệnh Xoá tài khoản), nên hai Toàn quyền
// làm mất nhau cùng lúc không thể cùng thắng. Bài đua dùng `w.chenTruocLo`: chạy một thay đổi NGAY TRƯỚC lô ghi, sau mọi câu đọc của route (đúng thứ D1 thấy khi hai lô bị tuần tự hoá).
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../../../tests/audit/harness.mjs";

const A = "0d250000-0000-4000-8000-00000000000a"; // Toàn quyền A (kiểu cũ, chưa gán vai)
const B = "0d250000-0000-4000-8000-00000000000b"; // Toàn quyền B (kiểu cũ, chưa gán vai)
const C = "0d250000-0000-4000-8000-00000000000c"; // Toàn quyền thứ ba (kiểu cũ)
const I1 = "0d250000-0000-4000-8000-0000000000a1"; // vai IT = Quản trị + Toàn quyền
const I2 = "0d250000-0000-4000-8000-0000000000a2"; // vai IT thứ hai
const BH = "0d250000-0000-4000-8000-0000000000b1"; // nhân viên bán hàng (không giữ SUPER_ADMIN)
const BK = "0d250000-0000-4000-8000-0000000000b2"; // nhân viên bán hàng kiểu cũ (chưa gán vai)
const CAU ="Hệ thống phải còn ít nhất một Quản trị hệ thống đang hoạt động.";

type W = ReturnType<typeof setup>;
function setup(them: ("C")[] = []) {
  const w = world();
  w.env.MFA_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  w.env.FEEDBACK_MAIL_FROM = "no-reply@tourdao.vn";
  w.env.EMAIL = { send: async () => {} };
  seedStaff(w.sqlite, { id: A, phone: "0907250001", name: "Toàn Quyền A", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: B, phone: "0907250002", name: "Toàn Quyền B", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: BH, phone: "0907250003", name: "Bán Hàng", perms: ["SALES"], vai: "SALES_STAFF" });
  if (them.includes("C")) seedStaff(w.sqlite, { id: C, phone: "0907250004", name: "Toàn Quyền C", perms: ["SUPER_ADMIN"] });
  return w;
}
function setupVai() {
  const w = world();
  w.env.MFA_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  w.env.FEEDBACK_MAIL_FROM = "no-reply@tourdao.vn";
  w.env.EMAIL = { send: async () => {} };
  seedStaff(w.sqlite, { id: I1, phone: "0907250011", name: "Kỹ Thuật Một", perms: ["ADMIN", "SUPER_ADMIN"], vai: "IT" });
  seedStaff(w.sqlite, { id: I2, phone: "0907250012", name: "Kỹ Thuật Hai", perms: ["ADMIN", "SUPER_ADMIN"], vai: "IT" });
  return w;
}
const quyenMo = (w: W, id: string): string[] =>
  w.q("SELECT permission_type_code AS c FROM stf_permission WHERE staff_id = ? AND valid_to_at IS NULL ORDER BY permission_type_code", id).map((x: any) => x.c);
const hoatDong = (w: W, id: string): number => Number((w.q("SELECT active AS a FROM staff WHERE id = ?", id)[0] as { a: number }).a);
const nhatKy = (w: W, ...hanhDong: string[]): number =>
  Number((w.q(`SELECT count(*) AS n FROM audit_log WHERE action IN (${hanhDong.map(() => "?").join(",")})`, ...hanhDong)[0] as { n: number }).n);
const toanQuyenHoatDong = (w: W): number =>
  Number((w.q("SELECT count(*) AS n FROM staff s WHERE s.active = 1 AND EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = s.id AND p.permission_type_code = 'SUPER_ADMIN' AND p.valid_to_at IS NULL)")[0] as { n: number }).n);
const vaiMo = (w: W, id: string): string[] =>
  w.q("SELECT role_type_code AS c FROM pty_party_role WHERE party_id = ? AND valid_to_date IS NULL ORDER BY role_type_code", `pty-${id}`).map((x: any) => x.c);
/** Bên kia (một Toàn quyền khác) vừa ngưng chính người đang thao tác — đúng giữa lúc đọc và lúc ghi. */
const ngungNguoi = (w: W, id: string) => () => { w.sqlite.prepare("UPDATE staff SET active = 0 WHERE id = ?").run(id); };
const laLoGhi = (re: RegExp) => (stmts: { sql: string }[]) => stmts.some((s) => re.test(s.sql));

test("ngưng: A và B là hai Toàn quyền, B ngưng A cùng lúc A ngưng B ⇒ lô thứ hai thua 409, B vẫn hoạt động, còn đúng một Toàn quyền, không nhật ký ngưng thừa", async () => {
  const w = setup();
  w.chenTruocLo(laLoGhi(/UPDATE staff SET phone = COALESCE/), ngungNguoi(w, A)); // B ngưng A thắng trước (ghi thẳng)
  const r = await w.call("PATCH", `/api/staff/${B}`, { as: A, body: { active: false } });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "account_rule");
  assert.equal(r.json.error.message, CAU);
  assert.equal(hoatDong(w, B), 1, "bên thua không ngưng được");
  assert.equal(toanQuyenHoatDong(w), 1, "vẫn còn một Toàn quyền hoạt động");
  assert.equal(nhatKy(w, "staff_suspended", "passkey_removed", "session_revoked"), 0, "bên thua không để lại nhật ký, không gỡ khoá, không đóng phiên");
});

test("ngưng: còn Toàn quyền thứ ba ⇒ cả hai lô thắng, không chặn nhầm", async () => {
  const w = setup(["C"]);
  w.chenTruocLo(laLoGhi(/UPDATE staff SET phone = COALESCE/), ngungNguoi(w, A));
  const r = await w.call("PATCH", `/api/staff/${B}`, { as: A, body: { active: false } });
  assert.equal(r.status, 200, r.text);
  assert.equal(hoatDong(w, B), 0);
  assert.equal(nhatKy(w, "staff_suspended"), 1);
  assert.equal(toanQuyenHoatDong(w), 1, "còn C");
});

test("ngưng: tài khoản không giữ SUPER_ADMIN không bị ảnh hưởng, kể cả khi mọi Toàn quyền khác đã ngưng", async () => {
  const w = setup();
  w.chenTruocLo(laLoGhi(/UPDATE staff SET phone = COALESCE/), ngungNguoi(w, B));
  const r = await w.call("PATCH", `/api/staff/${BH}`, { as: A, body: { active: false } });
  assert.equal(r.status, 200, r.text);
  assert.equal(hoatDong(w, BH), 0);
  assert.equal(nhatKy(w, "staff_suspended"), 1);
});

test("ngưng: ngưng bình thường một Toàn quyền khi còn người khác ⇒ 200 (không chặn nhầm ở đường thường)", async () => {
  const w = setup();
  const r = await w.call("PATCH", `/api/staff/${B}`, { as: A, body: { active: false } });
  assert.equal(r.status, 200, r.text);
  assert.equal(hoatDong(w, B), 0);
  assert.equal(toanQuyenHoatDong(w), 1);
});

test("đường cũ PUT …/permissions: A gỡ SUPER_ADMIN của B cùng lúc B đã ngưng A ⇒ 409, B giữ SUPER_ADMIN, không nhật ký permission_changed", async () => {
  const w = setup();
  w.chenTruocLo(laLoGhi(/UPDATE stf_permission SET valid_to_at/), ngungNguoi(w, A));
  const r = await w.call("PUT", `/api/staff/${B}/permissions`, { as: A, body: { permissions: ["SALES"] } });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "account_rule");
  assert.equal(r.json.error.message, CAU);
  assert.deepEqual(quyenMo(w, B), ["SUPER_ADMIN"], "quyền của B không đổi");
  assert.equal(nhatKy(w, "permission_changed"), 0);
});

test("đường cũ PUT …/permissions: còn Toàn quyền thứ ba ⇒ gỡ SUPER_ADMIN thắng; gỡ quyền khác của Toàn quyền cuối (giữ SUPER_ADMIN) không bị chặn", async () => {
  const w = setup(["C"]);
  w.chenTruocLo(laLoGhi(/UPDATE stf_permission SET valid_to_at/), ngungNguoi(w, A));
  const r = await w.call("PUT", `/api/staff/${B}/permissions`, { as: A, body: { permissions: ["SALES"] } });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(quyenMo(w, B), ["SALES"]);
  const w2 = setup();
  w2.sqlite.prepare("UPDATE staff SET active = 0 WHERE id = ?").run(B); // chỉ còn A là Toàn quyền hoạt động; A đổi quyền của BH (không SUPER_ADMIN)
  seedStaff(w2.sqlite, { id: BK, phone: "0907250005", name: "Bán Hàng Cũ", perms: ["SALES"] }); // chưa gán vai ⇒ đi được đường cũ
  const r2 = await w2.call("PUT", `/api/staff/${BK}/permissions`, { as: A, body: { permissions: ["SALES", "ACCOUNTING"] } });
  assert.equal(r2.status, 200, r2.text);
  assert.deepEqual(quyenMo(w2, BK), ["ACCOUNTING", "SALES"]);
});

test("đổi vai: A đổi vai của I2 (bỏ IT ⇒ mất SUPER_ADMIN) cùng lúc I2 đã ngưng A ⇒ 409, vai và quyền của I2 không đổi, không nhật ký account_roles_changed", async () => {
  const w = setupVai();
  const truoc = quyenMo(w, I2);
  w.chenTruocLo(laLoGhi(/INSERT INTO pty_party_role|UPDATE pty_party_role/), ngungNguoi(w, I1));
  const r = await w.call("PUT", `/api/staff/${I2}/roles`, { as: I1, body: { roles: ["DIRECTOR"], adds: [], removes: [] } });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "account_rule");
  assert.equal(r.json.error.message, CAU);
  assert.deepEqual(quyenMo(w, I2), truoc);
  assert.deepEqual(vaiMo(w, I2), ["IT"]);
  assert.equal(nhatKy(w, "account_roles_changed"), 0);
});

test("đổi vai: chỉnh tay «bớt» SUPER_ADMIN của Toàn quyền cuối cũng bị chặn; còn Toàn quyền khác thì đi được; vai không đổi Toàn quyền thì không bị chặn", async () => {
  const w = setupVai();
  w.chenTruocLo(laLoGhi(/INSERT INTO stf_permission_adjustment|UPDATE stf_permission SET valid_to_at/), ngungNguoi(w, I1));
  const r = await w.call("PUT", `/api/staff/${I2}/roles`, { as: I1, body: { roles: ["IT"], adds: [], removes: ["SUPER_ADMIN"], reason: "thử" } });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.message, CAU);
  assert.deepEqual(quyenMo(w, I2), ["ADMIN", "SUPER_ADMIN"]);
  // Bình thường (I1 còn hoạt động): bỏ vai IT của I2 đi được, vì I1 còn là Toàn quyền.
  const w2 = setupVai();
  const ok = await w2.call("PUT", `/api/staff/${I2}/roles`, { as: I1, body: { roles: ["DIRECTOR"], adds: [], removes: [] } });
  assert.equal(ok.status, 200, ok.text);
  assert.deepEqual(quyenMo(w2, I2), ["ADMIN"]);
  // Tài khoản không giữ SUPER_ADMIN: đổi vai không vướng câu chốt dù mọi Toàn quyền khác đã ngưng.
  const w3 = setup();
  w3.chenTruocLo(laLoGhi(/INSERT INTO pty_party_role|UPDATE pty_party_role/), ngungNguoi(w3, B));
  const bh = await w3.call("PUT", `/api/staff/${BH}/roles`, { as: A, body: { roles: ["SALES_STAFF", "SALES_MANAGER"], adds: [], removes: [] } });
  assert.notEqual(bh.status, 409, bh.text);
});

test("còn đúng một Toàn quyền hoạt động mà quyền cuối bị đua ở cả ba đường (ngưng, đường cũ, đổi vai): Toàn quyền hoạt động không bao giờ về 0", async () => {
  for (const kich of [
    (w: W) => { w.chenTruocLo(laLoGhi(/UPDATE staff SET phone = COALESCE/), ngungNguoi(w, A)); return w.call("PATCH", `/api/staff/${B}`, { as: A, body: { active: false } }); },
    (w: W) => { w.chenTruocLo(laLoGhi(/UPDATE stf_permission SET valid_to_at/), ngungNguoi(w, A)); return w.call("PUT", `/api/staff/${B}/permissions`, { as: A, body: { permissions: ["SALES"] } }); },
  ]) {
    const w = setup();
    await kich(w);
    assert.equal(toanQuyenHoatDong(w), 1);
  }
  const w = setupVai();
  w.chenTruocLo(laLoGhi(/INSERT INTO pty_party_role|UPDATE pty_party_role/), ngungNguoi(w, I1));
  await w.call("PUT", `/api/staff/${I2}/roles`, { as: I1, body: { roles: ["DIRECTOR"], adds: [], removes: [] } });
  assert.equal(toanQuyenHoatDong(w), 1);
});

test("đường cũ: chỉ gỡ Toàn quyền (không gỡ ADMIN) ⇒ route chạy ĐÚNG MỘT lô ghi (R-WRITE-GUARD: route không có trong GHI_NHIEU_LAN); gỡ cả ADMIN thì giữ hai lô như bản chính", async () => {
  const dem = (w: W, vaoDay: { n: number }) => w.chenTruocLo((stmts: { sql: string }[]) => { if (stmts.some((s) => /INSERT INTO audit_log/.test(s.sql))) vaoDay.n++; return false; }, () => {});
  const w = setup(["C"]);
  const loGhi = { n: 0 };
  dem(w, loGhi);
  const r = await w.call("PUT", `/api/staff/${B}/permissions`, { as: A, body: { permissions: ["SALES"] } });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(quyenMo(w, B), ["SALES"]);
  assert.equal(loGhi.n, 1, "một lô ghi (có nhật ký permission_changed)");
  assert.equal(nhatKy(w, "permission_changed"), 1);
  // Gỡ ADMIN + SUPER_ADMIN cùng lúc: câu chốt Toàn quyền đứng ĐẦU lô một, câu đóng ADMIN lùi một chỗ nhưng vẫn là câu chốt của nhật ký (changes() > 0) — thắng thì đủ nhật ký.
  const w2 = setupVai();
  seedStaff(w2.sqlite, { id: C, phone: "0907250004", name: "Toàn Quyền C", perms: ["ADMIN", "SUPER_ADMIN"] });
  const ok = await w2.call("PUT", `/api/staff/${C}/permissions`, { as: I1, body: { permissions: ["SALES"] } });
  assert.equal(ok.status, 200, ok.text);
  assert.deepEqual(quyenMo(w2, C), ["SALES"]);
  assert.equal(nhatKy(w2, "permission_changed"), 1);
  // Cùng ca nhưng chỉ còn một Toàn quyền (bên kia vừa ngưng người thao tác): thua, không nhật ký, quyền nguyên.
  const w3 = setupVai();
  seedStaff(w3.sqlite, { id: C, phone: "0907250004", name: "Toàn Quyền C", perms: ["ADMIN", "SUPER_ADMIN"] });
  w3.chenTruocLo(laLoGhi(/UPDATE stf_permission SET valid_to_at/), () => { w3.sqlite.prepare("UPDATE staff SET active = 0 WHERE id IN (?, ?)").run(I1, I2); });
  const thua = await w3.call("PUT", `/api/staff/${C}/permissions`, { as: I1, body: { permissions: ["SALES"] } });
  assert.equal(thua.status, 409, thua.text);
  assert.equal(thua.json.error.message, CAU);
  assert.deepEqual(quyenMo(w3, C), ["ADMIN", "SUPER_ADMIN"]);
  assert.equal(nhatKy(w3, "permission_changed"), 0);
});

test("Toàn quyền đang ở Thùng rác không tính là «còn lại»: ngưng và gỡ quyền vẫn bị chặn khi người kia chỉ còn là Toàn quyền đã xoá", async () => {
  const trongThungRac = (w: W, id: string) => w.sqlite.prepare(
    "INSERT INTO stf_staff_trash (id, staff_id, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(`tr-${id}`, id, NOW_THUNG, A, NOW_THUNG, A, NOW_THUNG, A);
  const NOW_THUNG = "2026-12-05T00:00:00.000Z";
  // Ngưng: A thao tác, C (Toàn quyền, hoạt động, nhưng ở Thùng rác) không tính; B bị ngưng chen A ⇒ hết người thật ⇒ thua.
  const w = setup(["C"]);
  trongThungRac(w, C);
  w.chenTruocLo(laLoGhi(/UPDATE staff SET phone = COALESCE/), ngungNguoi(w, A));
  const r = await w.call("PATCH", `/api/staff/${B}`, { as: A, body: { active: false } });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.message, CAU);
  assert.equal(hoatDong(w, B), 1);
  // Gỡ quyền đường cũ: cùng ca.
  const w2 = setup(["C"]);
  trongThungRac(w2, C);
  w2.chenTruocLo(laLoGhi(/UPDATE stf_permission SET valid_to_at/), ngungNguoi(w2, A));
  const r2 = await w2.call("PUT", `/api/staff/${B}/permissions`, { as: A, body: { permissions: ["SALES"] } });
  assert.equal(r2.status, 409, r2.text);
  assert.deepEqual(quyenMo(w2, B), ["SUPER_ADMIN"]);
});
