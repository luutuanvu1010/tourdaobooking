// Migration 0214 (ADR-0253 Đ1, Đ2): danh sách Điểm đến `loc_destination` — trên SQLite thật (node:sqlite), dựng từ mọi migration.
// Bài KHÔNG chứa mã điểm đến gieo (bài quét `src/diem-den-ma-gieo.test.ts`): điểm đến mặc định tìm bằng cờ `is_default = 1`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { KHAU_HIEU, THUONG_HIEU } from "./shared/order-confirmation.ts";

const DIR = join(import.meta.dirname, "..", "migrations");
const T = "2026-12-09T01:00:00.000Z";

function dung(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const f of readdirSync(DIR).filter((n) => n.endsWith(".sql")).sort()) db.exec(readFileSync(join(DIR, f), "utf8"));
  return db;
}
const macDinh = (db: DatabaseSync): string => (db.prepare("SELECT code FROM loc_destination WHERE is_default = 1").get() as { code: string }).code;
const them = (db: DatabaseSync, code: string, name: string, active = 0) =>
  db.prepare("INSERT INTO loc_destination (code, name, sort_order, active, is_default, brand_line, tagline, created_at, updated_at) VALUES (?, ?, 1, ?, 0, '', '', ?, ?)").run(code, name, active, T, T);

test("gieo: đúng một điểm đến mặc định, đang bật, mã đúng khuôn DD_ + 8 chữ hoa, hai dòng chữ đúng THUONG_HIEU / KHAU_HIEU", () => {
  const db = dung();
  const rows = db.prepare("SELECT code, name, active, is_default, brand_line, tagline FROM v_loc_destination").all() as Record<string, unknown>[];
  assert.equal(rows.length, 1);
  const r = rows[0]!;
  assert.match(String(r.code), /^DD_[A-Z]{8}$/);
  assert.equal(r.active, 1);
  assert.equal(r.is_default, 1);
  assert.equal(r.brand_line, THUONG_HIEU);
  assert.equal(r.tagline, KHAU_HIEU);
  assert.match(String(r.name), /^Khánh Ho/);
});

test("chỉ mục: điểm đến mặc định thứ hai ⇒ lỗi", () => {
  const db = dung();
  assert.throws(
    () => db.prepare("INSERT INTO loc_destination (code, name, sort_order, active, is_default, brand_line, tagline, created_at, updated_at) VALUES ('DD_PPPPPPPP', 'Phú Quốc', 2, 1, 1, '', '', ?, ?)").run(T, T),
    /UNIQUE constraint failed/,
  );
});

test("trigger: tắt điểm đến mặc định ⇒ lỗi; cờ mặc định không chuyển, không bỏ được", () => {
  const db = dung();
  const md = macDinh(db);
  assert.throws(() => db.prepare("UPDATE loc_destination SET active = 0 WHERE code = ?").run(md), /loc_destination_mac_dinh_luon_bat/);
  assert.throws(() => db.prepare("UPDATE loc_destination SET is_default = 0 WHERE code = ?").run(md), /loc_destination_co_mac_dinh_khong_doi/);
  them(db, "DD_PPPPPPPP", "Phú Quốc", 1);
  assert.throws(() => db.prepare("UPDATE loc_destination SET is_default = 1 WHERE code = 'DD_PPPPPPPP'").run(), /loc_destination_co_mac_dinh_khong_doi|UNIQUE/);
  // điểm đến không mặc định thì tắt được
  db.prepare("UPDATE loc_destination SET active = 0 WHERE code = 'DD_PPPPPPPP'").run();
  assert.equal((db.prepare("SELECT active FROM loc_destination WHERE code = 'DD_PPPPPPPP'").get() as { active: number }).active, 0);
});

test("trigger: không xoá điểm đến (kể cả điểm đến không mặc định)", () => {
  const db = dung();
  them(db, "DD_PPPPPPPP", "Phú Quốc");
  assert.throws(() => db.prepare("DELETE FROM loc_destination WHERE code = 'DD_PPPPPPPP'").run(), /loc_destination_no_delete/);
  assert.throws(() => db.prepare("DELETE FROM loc_destination WHERE is_default = 1").run(), /loc_destination_no_delete/);
});

test("tên đang bật không trùng: hai điểm đến đang bật cùng tên ⇒ lỗi; một tắt một bật cùng tên ⇒ được", () => {
  const db = dung();
  them(db, "DD_PPPPPPPP", "Phú Quốc", 1);
  assert.throws(() => them(db, "DD_QQQQQQQQ", "Phú Quốc", 1), /UNIQUE constraint failed/);
  them(db, "DD_QQQQQQQQ", "Phú Quốc", 0);
  assert.throws(() => db.prepare("UPDATE loc_destination SET active = 1 WHERE code = 'DD_QQQQQQQQ'").run(), /UNIQUE constraint failed/);
});

test("mã sai khuôn ⇒ CHECK chặn", () => {
  const db = dung();
  assert.throws(() => them(db, "PQ", "Phú Quốc"), /CHECK constraint failed/);
  assert.throws(() => them(db, "DD_abcdefgh", "Phú Quốc"), /CHECK constraint failed/);
});
