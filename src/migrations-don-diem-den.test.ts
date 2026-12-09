// Migration 0220 (soạn là 0215) (ADR-0253 Đ2.4): đơn CHỤP điểm đến — trên SQLite thật (node:sqlite), dựng từ mọi migration. Chèn / sửa THẲNG bằng SQL: khoá nằm ở CSDL.
// Bài KHÔNG chứa mã điểm đến gieo (bài quét `src/diem-den-ma-gieo.test.ts`): điểm đến mặc định tìm bằng cờ `is_default = 1`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { gieoLyDoHuy } from "../tests/audit/huy-don.mjs";

const DIR = join(import.meta.dirname, "..", "migrations");
const T = "2026-12-09T01:00:00.000Z";
const PQ = "DD_PPPPPPPP";

function dung(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const f of readdirSync(DIR).filter((n) => n.endsWith(".sql")).sort()) db.exec(readFileSync(join(DIR, f), "utf8"));
  db.exec(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('pty-s1', 'PERSON', 'Nhân Viên', 1, '${T}', '${T}')`);
  db.exec(`INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES ('pty-s1', 'Nhân Viên', '${T}', '${T}')`);
  db.exec(`INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES ('s1', '', '0900000001', 'x', 'sales', 1, '${T}', 'pty-s1')`);
  db.prepare("INSERT INTO loc_destination (code, name, sort_order, active, is_default, brand_line, tagline, created_at, updated_at) VALUES (?, 'Phú Quốc', 1, 0, 0, '', '', ?, ?)").run(PQ, T, T);
  return db;
}
const macDinh = (db: DatabaseSync): string => (db.prepare("SELECT code FROM loc_destination WHERE is_default = 1").get() as { code: string }).code;
function donNhap(db: DatabaseSync, id: string, diemDen?: string) {
  const cot = diemDen === undefined ? "" : ", destination_code";
  const giaTri = diemDen === undefined ? "" : ", ?";
  db.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, created_at, updated_at${cot})
    VALUES (?, ?, 's1', 'draft', 'Khách Giả', '0900000009', 0, 0, 0, ?, ?${giaTri})`).run(id, `TD-${id}`, T, T, ...(diemDen === undefined ? [] : [diemDen]));
}
const diemDenCua = (db: DatabaseSync, id: string): string => (db.prepare("SELECT destination_code FROM v_ord_order_destination WHERE id = ?").get(id) as { destination_code: string }).destination_code;

test("đơn chèn không nêu cột ⇒ mang điểm đến mặc định; view v_ord_order_destination trả đúng hai cột", () => {
  const db = dung();
  donNhap(db, "o1");
  assert.equal(diemDenCua(db, "o1"), macDinh(db));
  const cot = (db.prepare("PRAGMA table_info(v_ord_order_destination)").all() as { name: string }[]).map((c) => c.name);
  assert.deepEqual(cot, ["id", "destination_code"]);
});

test("mã điểm đến không có trong danh sách ⇒ trigger chặn (chèn và sửa); điểm đến đang TẮT vẫn gán được ở CSDL", () => {
  const db = dung();
  assert.throws(() => donNhap(db, "o1", "DD_ZZZZZZZZ"), /orders_destination_co_that/);
  donNhap(db, "o2", PQ);
  assert.equal(diemDenCua(db, "o2"), PQ);
  assert.throws(() => db.prepare("UPDATE orders SET destination_code = 'DD_ZZZZZZZZ' WHERE id = 'o2'").run(), /orders_destination_co_that/);
});

test("Đ2.4: đơn nháp đổi điểm đến được; rời nháp thì trigger khoá (destination_locked); ghi lại cùng giá trị không bị chặn", () => {
  const db = dung();
  donNhap(db, "o1");
  db.prepare("UPDATE orders SET destination_code = ? WHERE id = 'o1'").run(PQ);
  assert.equal(diemDenCua(db, "o1"), PQ);
  gieoLyDoHuy(db, "o1");
  db.prepare("UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = 'o1'").run(T);
  assert.throws(() => db.prepare("UPDATE orders SET destination_code = ? WHERE id = 'o1'").run(macDinh(db)), /destination_locked/);
  db.prepare("UPDATE orders SET destination_code = ? WHERE id = 'o1'").run(PQ); // cùng giá trị: không đổi gì
  assert.equal(diemDenCua(db, "o1"), PQ);
});

test("vc_trip: cột điểm đến mặc định cho mọi chuyến; trigger vc_trip_identity không cho sửa điểm đến (câu lc04_identity)", () => {
  const db = dung();
  const cot = (db.prepare("PRAGMA table_info(vc_trip)").all() as { name: string; notnull: number; dflt_value: string | null }[]).find((c) => c.name === "destination_code");
  assert.ok(cot, "vc_trip có cột destination_code");
  assert.equal(cot.notnull, 1);
  assert.equal(cot.dflt_value, `'${macDinh(db)}'`);
  const sql = (db.prepare("SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = 'vc_trip_identity'").get() as { sql: string }).sql;
  assert.match(sql, /NEW\.destination_code IS NOT OLD\.destination_code/);
  assert.match(sql, /lc04_identity/);
  assert.doesNotMatch(sql, /v_loc_destination/, "trigger vc_* không đọc view của locations");
});
