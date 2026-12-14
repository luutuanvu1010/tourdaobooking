// Kiểm migration *_tai_khoan_goc.sql (ADR-0270): TÀI KHOẢN GỐC ở lớp CSDL. Dựng schema THẬT từ mọi migrations/*.sql (bản mẫu của khung thử), ghi bằng ĐÚNG câu của
// repository staff (qua D1 giả) hoặc thẳng SQL: chứng minh chặn nằm ở CSDL, không dựa vào máy chủ. Mỗi ca CHẶN có ca sinh đôi ĐƯỢC (tài khoản không phải gốc, hoặc sau khi
// chuyển gốc). Tên, số ở đây là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import type { DatabaseSync } from "node:sqlite";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { fakeD1, openDb } from "../tests/audit/harness.mjs";
import { closePermissionStatement, docTaiKhoanGoc, doiTaiKhoanGocStatement, insertPermissionStatement, updateStaffStatement } from "./modules/staff/repository.ts";
import { cauChenThungRacTaiKhoan } from "./modules/staff/thung-rac-repo.ts";

type Db = DatabaseSync;
// biome-ignore lint/suspicious/noExplicitAny: D1 giả của khung thử
type D1 = any;
const T = "2026-12-14T03:00:00.000Z";
const SAU = "2026-12-14T04:00:00.000Z";
const GOC = /goc: /;

let n = 0;
const run = (db: Db, sql: string, ...a: (string | number | null)[]) => db.prepare(sql).run(...a);
const mot = (db: Db, sql: string, ...a: (string | number | null)[]) => db.prepare(sql).get(...a) as Record<string, unknown> | undefined;

async function taiKhoan(db: Db, D: D1, quyen: ("SUPER_ADMIN" | "ADMIN" | "SALES")[], active = 1): Promise<string> {
  const id = `s-${++n}`;
  run(db, "INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES (?, '', ?, 'x', 'sales', ?, ?, NULL)", id, `09${String(n).padStart(8, "0")}`, active, T);
  for (const q of quyen) await insertPermissionStatement(D, id, q, null, T, false).run();
  return id;
}
/** Thế giới thử: một tài khoản gốc (Toàn quyền), một Toàn quyền khác, một Quản trị. Dòng gốc chèn thẳng (máy chủ không có đường chèn). */
async function theGioi(): Promise<{ db: Db; D: D1; goc: string; khac: string; quanTri: string }> {
  const db = openDb();
  const D = fakeD1(db);
  const goc = await taiKhoan(db, D, ["ADMIN", "SUPER_ADMIN"]);
  const khac = await taiKhoan(db, D, ["ADMIN", "SUPER_ADMIN"]);
  const quanTri = await taiKhoan(db, D, ["ADMIN"]);
  run(db, "INSERT INTO stf_tai_khoan_goc (id, staff_id, created_at, created_by, updated_at, updated_by) VALUES ('goc', ?, ?, NULL, ?, NULL)", goc, T, T);
  return { db, D, goc, khac, quanTri };
}
const conToanQuyen = (db: Db, id: string): boolean =>
  mot(db, "SELECT 1 AS co FROM stf_permission WHERE staff_id = ? AND permission_type_code = 'SUPER_ADMIN' AND valid_to_at IS NULL", id) !== undefined;

test("có đúng một tệp migration tài khoản gốc; máy thử chưa có số của chủ dự án thì bảng rỗng (không ai là gốc)", async () => {
  assert.equal(readdirSync(new URL("../migrations/", import.meta.url)).filter((f) => f.endsWith("_tai_khoan_goc.sql")).length, 1);
  const db = openDb();
  assert.equal(await docTaiKhoanGoc(fakeD1(db)), null);
  assert.equal(mot(db, "SELECT count(*) AS n FROM stf_tai_khoan_goc")!.n, 0);
});

test("dòng gieo: tài khoản đang dùng số của chủ dự án, đang hoạt động, giữ Quản trị hệ thống ⇒ thành tài khoản gốc; thiếu quyền thì không gieo", async () => {
  const sql = "INSERT INTO stf_tai_khoan_goc (id, staff_id, created_at, created_by, updated_at, updated_by) SELECT 'goc', s.id, ?, NULL, ?, NULL FROM staff s WHERE s.phone = '0989929373' AND s.active = 1"
    + " AND EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = s.id AND p.permission_type_code = 'SUPER_ADMIN' AND p.valid_to_at IS NULL) AND s.id NOT IN (SELECT x.staff_id FROM v_stf_staff_trash x)";
  // Câu ở trên phải là câu của tệp migration (chỉ khác mốc giờ): đổi tệp mà quên bài này thì đỏ.
  const { readFileSync } = await import("node:fs");
  const tep = readdirSync(new URL("../migrations/", import.meta.url)).find((f) => f.endsWith("_tai_khoan_goc.sql"))!;
  const gon = (s: string) => s.replace(/strftime\('%Y-%m-%dT%H:%M:%fZ', 'now'\)/g, "?").replace(/\s+/g, " ");
  assert.ok(gon(readFileSync(new URL(`../migrations/${tep}`, import.meta.url), "utf8")).includes(gon(sql)), "câu gieo trong bài phải khớp câu gieo của migration");

  const db = openDb();
  const D = fakeD1(db);
  run(db, "INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES ('chu', '', '0989929373', 'x', 'sales', 1, ?, NULL)", T);
  run(db, sql, T, T);
  assert.equal(await docTaiKhoanGoc(D), null, "chưa giữ Quản trị hệ thống ⇒ không gieo");
  await insertPermissionStatement(D, "chu", "SUPER_ADMIN", null, T, false).run();
  run(db, sql, T, T);
  assert.equal(await docTaiKhoanGoc(D), "chu");
});

test("gỡ quyền Quản trị hệ thống: tài khoản gốc bị CSDL chặn, Quản trị hệ thống khác thì gỡ được", async () => {
  const { db, D, goc, khac } = await theGioi();
  await assert.rejects(closePermissionStatement(D, goc, "SUPER_ADMIN", khac, SAU, false).run(), GOC);
  assert.throws(() => run(db, "DELETE FROM stf_permission WHERE staff_id = ? AND permission_type_code = 'SUPER_ADMIN'", goc), GOC);
  assert.ok(conToanQuyen(db, goc), "tài khoản gốc vẫn giữ quyền");
  // Quyền khác của tài khoản gốc vẫn gỡ được (luật chỉ giữ Quản trị hệ thống).
  await closePermissionStatement(D, goc, "ADMIN", khac, SAU, false).run();
  // Sinh đôi: người không phải gốc.
  await closePermissionStatement(D, khac, "SUPER_ADMIN", goc, SAU, false).run();
  assert.equal(conToanQuyen(db, khac), false);
});

test("ngưng và xoá: tài khoản gốc bị CSDL chặn, tài khoản khác thì được", async () => {
  const { db, D, goc, khac, quanTri } = await theGioi();
  await assert.rejects(updateStaffStatement(D, goc, { active: false }, false).run(), GOC);
  await assert.rejects(cauChenThungRacTaiKhoan(D, { staffId: goc, at: SAU, by: khac, lyDo: null }).run(), GOC);
  assert.equal(mot(db, "SELECT active FROM staff WHERE id = ?", goc)!.active, 1);
  await updateStaffStatement(D, quanTri, { active: false }, false).run();
  await cauChenThungRacTaiKhoan(D, { staffId: quanTri, at: SAU, by: khac, lyDo: null }).run();
  assert.equal(mot(db, "SELECT active FROM staff WHERE id = ?", quanTri)!.active, 0);
});

test("chuyển gốc: chỉ chính tài khoản gốc, chỉ sang Quản trị hệ thống đang hoạt động; sau khi chuyển thì gốc cũ hết được bảo vệ, gốc mới được bảo vệ", async () => {
  const { db, D, goc, khac, quanTri } = await theGioi();
  // Người đổi không phải gốc: câu của repository không khớp dòng nào; ghi thẳng SQL thì trigger chặn.
  assert.equal((await doiTaiKhoanGocStatement(D, khac, khac, SAU).run()).meta.changes, 0);
  assert.throws(() => run(db, "UPDATE stf_tai_khoan_goc SET staff_id = ?, updated_by = ?, updated_at = ?", khac, khac, SAU), GOC);
  // Người nhận không giữ Quản trị hệ thống, hoặc đang ngưng.
  await assert.rejects(doiTaiKhoanGocStatement(D, quanTri, goc, SAU).run(), GOC);
  const ngung = await taiKhoan(db, D, ["ADMIN", "SUPER_ADMIN"], 0);
  await assert.rejects(doiTaiKhoanGocStatement(D, ngung, goc, SAU).run(), GOC);
  // Người nhận đang ở dữ liệu đã xoá (giữ quyền, active = 1 do chèn dòng dấu thẳng): trigger đổi gốc chặn; gỡ dòng dấu (khôi phục) thì cùng câu đó qua — ở cuối bài.
  const daXoa = await taiKhoan(db, D, ["ADMIN", "SUPER_ADMIN"]);
  await cauChenThungRacTaiKhoan(D, { staffId: daXoa, at: SAU, by: goc, lyDo: null }).run();
  await assert.rejects(doiTaiKhoanGocStatement(D, daXoa, goc, SAU).run(), GOC, "người nhận ở dữ liệu đã xoá");
  assert.throws(() => run(db, "DELETE FROM stf_tai_khoan_goc"), GOC);
  assert.throws(() => run(db, "INSERT INTO stf_tai_khoan_goc (id, staff_id, created_at, updated_at) VALUES ('hai', ?, ?, ?)", khac, T, T), /CHECK constraint failed/);
  assert.equal(await docTaiKhoanGoc(D), goc);
  // Chuyển đúng.
  assert.equal((await doiTaiKhoanGocStatement(D, khac, goc, SAU).run()).meta.changes, 1);
  assert.equal(await docTaiKhoanGoc(D), khac);
  await assert.rejects(closePermissionStatement(D, khac, "SUPER_ADMIN", goc, SAU, false).run(), GOC, "gốc mới được bảo vệ");
  await closePermissionStatement(D, goc, "SUPER_ADMIN", khac, SAU, false).run();
  assert.equal(conToanQuyen(db, goc), false, "gốc cũ nay gỡ được");
});

test("dòng gốc không chèn được cho tài khoản đang ở dữ liệu đã xoá (khuôn 0198); tài khoản còn sống thì chèn được", async () => {
  const db = openDb();
  const D = fakeD1(db);
  const a = await taiKhoan(db, D, ["ADMIN", "SUPER_ADMIN"]);
  const b = await taiKhoan(db, D, ["ADMIN", "SUPER_ADMIN"]);
  await cauChenThungRacTaiKhoan(D, { staffId: a, at: SAU, by: b, lyDo: null }).run();
  const chen = (id: string) => run(db, "INSERT INTO stf_tai_khoan_goc (id, staff_id, created_at, updated_at) VALUES ('goc', ?, ?, ?)", id, T, T);
  assert.throws(() => chen(a), /da_xoa:/);
  chen(b);
  assert.equal(await docTaiKhoanGoc(D), b);
});
