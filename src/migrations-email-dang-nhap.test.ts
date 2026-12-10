// Kiểm migration *_email_dang_nhap_moi_tai_khoan.sql (ADR-0259 Đ2.1, Đ2.4; kế hoạch Task 1): bảng mã của việc «mọi tài khoản tự thêm email đăng nhập». Tệp tìm theo ĐUÔI tên.
// Bảng chỉ giữ BĂM của mã và băm CÓ KHOÁ của địa chỉ (không lưu địa chỉ, không lưu mã thô); mỗi tài khoản tối đa một mã đang mở; tài khoản ở Thùng rác không nhận dòng mới.
// Chèn / sửa THẲNG bằng SQL — chứng minh chặn nằm ở CSDL.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const DIR = new URL("../migrations/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const MATCHES = files.filter((f) => f.endsWith("_email_dang_nhap_moi_tai_khoan.sql"));
const T0 = "2026-12-10T00:00:00.000Z";
const HAN = "2026-12-10T00:10:00.000Z";

function build(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const f of files) db.exec(readFileSync(new URL(f, DIR), "utf8"));
  db.exec(`INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at) VALUES ('s1', '', '0900000001', 'x', 'sales', 1, '${T0}')`);
  db.exec(`INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at) VALUES ('s2', '', '0900000002', 'x', 'sales', 1, '${T0}')`);
  return db;
}
const ma = (db: DatabaseSync, id: string, staff: string, o: { attempts?: number; used?: string | null; revoked?: string | null } = {}) =>
  db.prepare(
    "INSERT INTO aut_login_email_code (id, staff_id, email_hash, code_hash, created_at, created_by, updated_at, updated_by, expires_at, attempts, used_at, revoked_at) " +
      "VALUES (?, ?, 'eh', 'ch', ?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(id, staff, T0, staff, T0, staff, HAN, o.attempts ?? 0, o.used ?? null, o.revoked ?? null);

test("(a) đúng một tệp *_email_dang_nhap_moi_tai_khoan.sql, số 0229 (phán quyết R2), không phải migration siết B5; chỉ THÊM", () => {
  assert.deepEqual(MATCHES, ["0229_email_dang_nhap_moi_tai_khoan.sql"]);
  const sql = readFileSync(new URL(MATCHES[0]!, DIR), "utf8").replace(/--.*$/gm, "");
  assert.doesNotMatch(sql, /\b(DROP|ALTER|DELETE|UPDATE)\b/i, "migration chỉ thêm bảng, chỉ mục, trigger");
  assert.doesNotMatch(sql, /CREATE\s+VIEW/i, "cách (b) của ADR Đ2.2 (phán quyết R1): không thêm view v_aut_*");
});

test("(b) cột: không có cột địa chỉ / mã thô, không cột mục đích; có cột kiểm toán (ADR-0003)", () => {
  const db = build();
  const cols = (db.prepare("PRAGMA table_info(aut_login_email_code)").all() as { name: string }[]).map((c) => c.name);
  assert.deepEqual(cols, ["id", "staff_id", "email_hash", "code_hash", "created_at", "created_by", "updated_at", "updated_by", "expires_at", "attempts", "used_at", "revoked_at"]);
});

test("(c) CHECK: số lần nhập 0–5; staff_id phải có thật", () => {
  const db = build();
  ma(db, "a", "s1");
  assert.throws(() => ma(db, "d", "s2", { attempts: 6 }), /CHECK/);
  assert.throws(() => ma(db, "e", "s2", { attempts: -1 }), /CHECK/);
  assert.throws(() => ma(db, "f", "khong-co"), /FOREIGN KEY/);
  assert.throws(() => db.prepare("UPDATE aut_login_email_code SET attempts = 6 WHERE id = 'a'").run(), /CHECK/);
});

test("(d) mỗi tài khoản tối đa MỘT mã đang mở; mã đã dùng / đã huỷ không tính; người khác không vướng; không chung chỉ mục với aut_mfa_email_code", () => {
  const db = build();
  ma(db, "a", "s1");
  assert.throws(() => ma(db, "b", "s1"), /UNIQUE/);
  ma(db, "d", "s2");
  db.prepare("UPDATE aut_login_email_code SET revoked_at = ? WHERE id = 'a'").run(T0);
  ma(db, "e", "s1");
  db.prepare("UPDATE aut_login_email_code SET used_at = ? WHERE id = 'e'").run(T0);
  ma(db, "f", "s1");
  ma(db, "g", "s1", { used: T0 });
  ma(db, "h", "s1", { revoked: T0 });
  // Mã lớp hai đang mở của cùng người không làm vướng bảng này (mục đích riêng — ADR-0259 Đ2.4).
  db.prepare(
    "INSERT INTO aut_mfa_email_code (id, staff_id, purpose, email_hash, code_hash, created_at, created_by, updated_at, updated_by, expires_at, attempts, used_at, revoked_at) " +
      "VALUES ('m1', 's2', 'enroll', 'eh', 'ch', ?, 's2', ?, 's2', ?, 0, NULL, NULL)",
  ).run(T0, T0, HAN);
});

test("(e) luật Thùng rác tài khoản (xoa_tk_aut_login_email_code): tài khoản đang ở Thùng rác không nhận mã mới; khôi phục thì nhận lại", () => {
  const db = build();
  db.prepare("INSERT INTO stf_staff_trash (id, staff_id, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES ('t1', 's1', ?, 's2', ?, 's2', ?, 's2')").run(T0, T0, T0);
  assert.throws(() => ma(db, "a", "s1"), /da_xoa: /);
  ma(db, "b", "s2");
  db.prepare("UPDATE stf_staff_trash SET restored_at = ?, restored_by = 's2', restore_reason = 'Khôi phục thử', updated_at = ? WHERE id = 't1'").run(T0, T0);
  ma(db, "c", "s1");
});

test("(f) chỉ mục theo created_at cho trần toàn hệ thống (đếm dòng một giờ qua)", () => {
  const db = build();
  const plan = db.prepare("EXPLAIN QUERY PLAN SELECT count(*) AS n FROM aut_login_email_code WHERE created_at > ?1").all(T0).map((r) => String((r as { detail: string }).detail)).join(" | ");
  assert.match(plan, /USING (COVERING )?INDEX aut_login_email_code_created/, plan);
});
