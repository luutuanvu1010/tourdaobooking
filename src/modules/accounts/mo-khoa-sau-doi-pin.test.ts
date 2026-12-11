// ADR-0259 Đ3 (người kiểm độc lập, LOW–MEDIUM): đổi PIN / đặt lại PIN / đặt PIN bằng Face ID đều gọi hàm dùng chung `unlockLoginStatements` — gỡ khoá theo số (`phone:`),
// theo email đăng nhập (`email:` + `email-dem:`, dạng băm) và lớp hai (`mfa:<id>`). Bỏ lời gọi ở một chỗ thì bài tương ứng phải đỏ.
// Đổi PIN và đặt lại PIN: chạy CẢ ứng dụng trên SQLite thật (tests/audit/harness.mjs). Face ID cần chữ ký WebAuthn thật nên bài ở đó là bài tĩnh trên thân route.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { SECRET, world, seedStaff } from "../../../tests/audit/harness.mjs";
import { maskSource } from "../../../scripts/source-mask-lib.mjs";
import { khoaBamAuth } from "../auth/khoa-bam.ts";
import { hashPin } from "../staff/password.ts";

const DT = "0e592000-0000-4000-8000-000000000001"; // Đối tác có email đăng nhập
const SUP = "0e592000-0000-4000-8000-000000000002"; // Toàn quyền
const SO = "0905920001";
const SO_SUP = "0905920002";
const EMAIL = "doi.tac@example.com";
const PIN = "135790";
const PIN_MOI = "246813";

async function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: DT, phone: SO, name: "Đối Tác", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: SUP, phone: SO_SUP, name: "Chủ", perms: ["SUPER_ADMIN"] });
  w.sqlite.prepare("UPDATE staff SET pin_hash = ?").run(await hashPin(PIN));
  w.sqlite.prepare("UPDATE staff SET login_email = ? WHERE id = ?").run(EMAIL, DT);
  return w;
}
type W = Awaited<ReturnType<typeof setup>>;
const dem = (w: W, key: string): number => Number(w.q("SELECT count(*) AS n FROM login_attempt WHERE key = ?", key)[0].n);
const gieoKhoa = async (w: W): Promise<string[]> => {
  const bam = await khoaBamAuth(SECRET, "thr-email", EMAIL);
  const keys = [`phone:${SO}`, `email:${bam}`, `email-dem:${bam}`, `mfa:${DT}`];
  let i = 0;
  for (const k of keys) w.sqlite.prepare("INSERT INTO login_attempt (id, key, at) VALUES (?, ?, ?)").run(`khoa-${++i}`, k, Date.now());
  return keys;
};

test("đổi PIN (change-pin) gỡ khoá theo số, theo email đăng nhập và lớp hai", async () => {
  const w = await setup();
  const keys = await gieoKhoa(w);
  const r = await w.call("POST", "/api/account/change-pin", { as: DT, body: { currentPin: PIN, newPin: PIN_MOI }, headers: { "cf-connecting-ip": "203.0.113.7" } });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(keys.map((k) => dem(w, k)), [0, 0, 0, 0]);
});

test("Quản trị đặt lại PIN (reset-pin) gỡ khoá theo số, theo email đăng nhập và lớp hai", async () => {
  const w = await setup();
  const keys = await gieoKhoa(w);
  const r = await w.call("POST", `/api/staff/${DT}/reset-pin`, { as: SUP, body: {} });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(keys.map((k) => dem(w, k)), [0, 0, 0, 0]);
});

test("đặt PIN bằng Face ID (pin-by-passkey): thân route có đúng một lời gọi unlockLoginStatements trong một db.batch, đứng sau câu đặt PIN", () => {
  const src = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
  const i = src.indexOf('route("POST", "/api/account/pin-by-passkey"');
  assert.ok(i >= 0, "không thấy route pin-by-passkey");
  const j = src.indexOf("\n    route(", i + 10);
  const than = maskSource(src.slice(i, j < 0 ? undefined : j));
  assert.equal([...than.matchAll(/unlockLoginStatements\(/g)].length, 1, "đúng một lời gọi");
  assert.match(than, /env\.DB\.batch\(\s*await unlockLoginStatements\(env, staff\)\s*\)/);
  assert.ok(than.indexOf("setPinStatement(") < than.indexOf("unlockLoginStatements("), "gỡ khoá sau khi đặt PIN");
});
