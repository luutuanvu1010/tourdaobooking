// Kiểm hai migration của ADR-0254 (cài đặt theo điểm đến, phần ba bản 2): `*_khung_gio_don_theo_diem_den.sql` (orders, Đ1.1) và
// `*_ngay_thu_phi_don_theo_diem_den.sql` (pricing, Đ2.1). Chèn THẲNG bằng SQL (không qua mã ứng dụng): chứng minh chặn nằm ở CSDL. Tệp tìm theo ĐUÔI tên
// (số migration là số tạm, đổi lúc gộp chỉ phải đổi tên tệp). Bài KHÔNG chứa mã điểm đến gieo (src/diem-den-ma-gieo.test.ts): mặc định tìm bằng cờ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const DIR = new URL("../migrations/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const KHUNG = files.filter((f) => f.endsWith("_khung_gio_don_theo_diem_den.sql"));
const PHI = files.filter((f) => f.endsWith("_ngay_thu_phi_don_theo_diem_den.sql"));
const sqlOf = (f: string) => readFileSync(new URL(f, DIR), "utf8");
const T = "2026-12-09T02:00:00.000Z";

function build(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const f of files) db.exec(sqlOf(f));
  return db;
}
const macDinh = (db: DatabaseSync): string => (db.prepare("SELECT code FROM loc_destination WHERE is_default = 1").get() as { code: string }).code;
let n = 0;
const khung = (db: DatabaseSync, ma: string | null, dungChung: number) =>
  db.prepare(
    `INSERT INTO ord_pickup_slot_policy (id, slots_json, note, valid_from_at, created_at, created_by, updated_at, updated_by, destination_code, use_common)
     VALUES (?, '[{"tu":"06:00","den":"06:30"}]', 'Lưu ý.', ?, ?, NULL, ?, NULL, ?, ?)`,
  ).run(`k${++n}`, `2026-12-09T03:00:00.${String(n).padStart(3, "0")}Z`, T, T, ma, dungChung);
const ngay = (db: DatabaseSync, ma: string | null, dungChung: number) =>
  db.prepare(
    `INSERT INTO prc_transfer_fee_start (id, start_date, valid_from_at, created_at, created_by, updated_at, updated_by, destination_code, use_common)
     VALUES (?, '2027-01-01', ?, ?, NULL, ?, NULL, ?, ?)`,
  ).run(`s${++n}`, `2026-12-09T04:00:00.${String(n).padStart(3, "0")}Z`, T, T, ma, dungChung);

test("đúng MỘT tệp mỗi loại, sau 0229 (bản chính tới 0228, nhánh email giữ 0229); chỉ thêm — không dựng lại bảng, không xoá trigger, không đụng bảng orders", () => {
  assert.equal(KHUNG.length, 1, JSON.stringify(KHUNG));
  assert.equal(PHI.length, 1, JSON.stringify(PHI));
  for (const f of [...KHUNG, ...PHI]) {
    assert.ok(f > "0229", f);
    const s = sqlOf(f);
    assert.doesNotMatch(s, /DROP\s+(TABLE|TRIGGER|INDEX|VIEW)|_new\b|RENAME/i, f);
    assert.doesNotMatch(s, /\bON\s+orders\b|ALTER\s+TABLE\s+orders\b/i, f);
  }
  // Đ2.3: bảng của pricing không có trigger đọc view của locations.
  assert.doesNotMatch(sqlOf(PHI[0]!), /v_loc_/);
});

test("khung giờ đón: dòng đang có (gieo 0115) giữ mã rỗng, use_common = 0 — vẫn là dòng chung", () => {
  const db = build();
  const r = db.prepare("SELECT destination_code, use_common FROM ord_pickup_slot_policy").all() as { destination_code: string | null; use_common: number }[];
  assert.equal(r.length, 1);
  assert.equal(r[0]!.destination_code, null);
  assert.equal(r[0]!.use_common, 0);
});

test("khung giờ đón: mã có thật (kể cả điểm đến tắt) thì chèn được; mã lạ ⇒ trigger chặn; dòng chung mang use_common = 1 ⇒ chặn; use_common ngoài 0/1 ⇒ chặn", () => {
  const db = build();
  const md = macDinh(db);
  db.prepare("INSERT INTO loc_destination (code, name, sort_order, active, is_default, brand_line, tagline, created_at, updated_at) VALUES ('DD_PPPPPPPP', 'Phú Quốc', 1, 0, 0, '', '', ?, ?)").run(T, T);
  assert.doesNotThrow(() => khung(db, md, 0));
  assert.doesNotThrow(() => khung(db, "DD_PPPPPPPP", 1));
  assert.doesNotThrow(() => khung(db, null, 0));
  assert.throws(() => khung(db, "DD_ZZZZZZZZ", 0), /ord_pickup_slot_policy_destination_co_that/);
  assert.throws(() => khung(db, null, 1), /ord_pickup_slot_policy_chung_khong_dung_chung/);
  assert.throws(() => khung(db, "", 1), /ord_pickup_slot_policy_chung_khong_dung_chung/);
  assert.throws(() => khung(db, md, 2), /CHECK/);
  // vẫn chỉ thêm
  assert.throws(() => db.exec("UPDATE ord_pickup_slot_policy SET use_common = 1"), /ord_policy_append_only/);
  assert.throws(() => db.exec("DELETE FROM ord_pickup_slot_policy"), /ord_policy_append_only/);
});

test("ngày thu phí: hai cột mới; dòng chung mang use_common = 1 ⇒ CHECK chặn; mã KHÔNG kiểm ở CSDL (Đ2.3 — máy chủ kiểm); vẫn chỉ thêm", () => {
  const db = build();
  const cot = (db.prepare("PRAGMA table_info(prc_transfer_fee_start)").all() as { name: string }[]).map((c) => c.name);
  assert.ok(cot.includes("destination_code") && cot.includes("use_common"), cot.join(","));
  assert.doesNotThrow(() => ngay(db, null, 0));
  assert.doesNotThrow(() => ngay(db, macDinh(db), 1));
  assert.doesNotThrow(() => ngay(db, "DD_ZZZZZZZZ", 0), "mã lạ không bị CSDL chặn — dựa vào máy chủ (lệch có tên ở ADR-0254 Đ2.3)");
  assert.throws(() => ngay(db, null, 1), /CHECK/);
  assert.throws(() => ngay(db, "", 1), /CHECK/);
  assert.throws(() => ngay(db, macDinh(db), 2), /CHECK/);
  assert.throws(() => db.exec("UPDATE prc_transfer_fee_start SET use_common = 0"), /prc_append_only/);
});
