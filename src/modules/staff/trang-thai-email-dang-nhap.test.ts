// ADR-0263 Đ3: hàm công bố của staff cho dang-ky — email (chữ thường) là email đăng nhập của tài khoản nào, và tài khoản đó đang hoạt động hay đang ngưng / ở Thùng rác.
// Chỉ trả trạng thái, KHÔNG trả mã tài khoản. Chạy trên SQLite dựng từ migrations.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { trangThaiEmailDangNhapRow } from "./repository.ts";

const DIR = new URL("../../../migrations/", import.meta.url);
const T = "2026-12-10T00:00:00.000Z";
function d1(db: DatabaseSync): D1Database {
  return { prepare: (sql: string) => ({ bind: (...a: unknown[]) => ({ first: async () => (db.prepare(sql).get(...(a as never[])) ?? null) }) }) } as unknown as D1Database;
}
function dung() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync(DIR).filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(new URL(f, DIR), "utf8"));
  const tk = (id: string, so: string, email: string | null, active: number) =>
    db.prepare("INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, login_email) VALUES (?, '', ?, 'x', 'sales', ?, ?, ?)").run(id, so, active, T, email);
  tk("a", "0900000001", "an@vidu.com", 1);
  tk("n", "0900000002", "ngung@vidu.com", 0);
  tk("r", "0900000003", "rac@vidu.com", 1);
  tk("k", "0900000004", null, 1);
  db.prepare("INSERT INTO stf_staff_trash (id, staff_id, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES ('t1', 'r', ?, 'a', ?, 'a', ?, 'a')").run(T, T, T);
  return db;
}

test("ba trạng thái: đang hoạt động, đang ngưng (active = 0 hoặc ở Thùng rác), không phải email đăng nhập", async () => {
  const db = d1(dung());
  assert.equal(await trangThaiEmailDangNhapRow(db, "an@vidu.com"), "hoat-dong");
  assert.equal(await trangThaiEmailDangNhapRow(db, "ngung@vidu.com"), "ngung");
  assert.equal(await trangThaiEmailDangNhapRow(db, "rac@vidu.com"), "ngung");
  assert.equal(await trangThaiEmailDangNhapRow(db, "la@vidu.com"), null);
});

test("đã khôi phục khỏi Thùng rác và đang bật ⇒ đang hoạt động", async () => {
  const sq = dung();
  sq.prepare("UPDATE stf_staff_trash SET restored_at = ?, restored_by = 'a', restore_reason = 'Khôi phục thử', updated_at = ? WHERE id = 't1'").run(T, T);
  assert.equal(await trangThaiEmailDangNhapRow(d1(sq), "rac@vidu.com"), "hoat-dong");
});
