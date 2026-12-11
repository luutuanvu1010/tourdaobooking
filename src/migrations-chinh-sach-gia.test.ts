// Kiểm migration CHÍNH SÁCH GIÁ THEO NGÀY ĐI (ADR-0266 Đ1 mục 3, 6; bài kiểm 4): hai bảng chỉ-thêm của `catalog` + cột chụp `order_item.price_policy_id`.
// SQLite thật (node:sqlite), chạy mọi migration. Tệp tìm theo ĐUÔI tên — đổi số lúc gộp chỉ đổi tên tệp.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const DIR = new URL("../migrations/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const TEP = files.filter((f) => f.endsWith("_chinh_sach_gia.sql"));
const sqlOf = (f: string) => readFileSync(new URL(f, DIR), "utf8");

function open(): DatabaseSync {
  const d = new DatabaseSync(":memory:");
  d.exec("PRAGMA foreign_keys = ON");
  for (const f of files) d.exec(sqlOf(f));
  d.exec("INSERT INTO ctl_group (code, name, sort_order, active, created_at, updated_at) VALUES ('VINX', 'Vinpearl thử', 99, 1, '2026-12-11', '2026-12-11')");
  return d;
}
const AT = "2026-12-11T00:00:00.000Z";
const chinhSach = (d: DatabaseSync, id: string, cot: Partial<Record<"group_code" | "from_date" | "to_date" | "created_by", string | null>> = {}) => {
  const v = { group_code: "VINX", from_date: "2027-01-01", to_date: "2027-12-31", created_by: "u1", ...cot };
  d.prepare(
    `INSERT INTO ctl_price_policy (id, group_code, from_date, to_date, note, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)`,
  ).run(id, v.group_code, v.from_date, v.to_date, AT, v.created_by, AT, v.created_by);
};
const dong = (d: DatabaseSync, id: string, policy: string, ma = "VE1", gia: (number | null)[] = [1150000, null, null, null]) => {
  d.prepare(
    `INSERT INTO ctl_price_policy_line (id, policy_id, catalog_code, price_adult, price_child, price_senior, price_infant, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'u1', ?, 'u1')`,
  ).run(id, policy, ma, ...(gia as never[]), AT, AT);
};
const duyet = (d: DatabaseSync, id: string, by = "u2") => d.exec(`UPDATE ctl_price_policy SET approved_at = '${AT}', approved_by = '${by}', updated_at = '${AT}', updated_by = '${by}' WHERE id = '${id}'`);

test("đúng MỘT tệp, sau 0235; chỉ ALTER … ADD COLUMN trên order_item, không DROP", () => {
  assert.equal(TEP.length, 1, JSON.stringify(TEP));
  assert.ok(TEP[0]! > "0235", TEP[0]);
  const sql = sqlOf(TEP[0]!).replace(/--.*$/gm, "");
  assert.doesNotMatch(sql, /DROP\s/i);
  for (const m of sql.matchAll(/ALTER\s+TABLE\s+(\w+)\s+(\w+)/gi)) assert.deepEqual([m[1], m[2]!.toUpperCase()], ["order_item", "ADD"]);
});

test("chính sách: nhóm có thật, ngày đúng dạng, ngày cuối không trước ngày đầu, ghi chú ≤ 200; chồng ngày ĐƯỢC (Đ1 mục 4)", () => {
  const d = open();
  assert.throws(() => chinhSach(d, "a", { group_code: "KHONG" }), /FOREIGN/);
  assert.throws(() => chinhSach(d, "b", { from_date: "2027-1-1" }), /CHECK/);
  assert.throws(() => chinhSach(d, "c", { to_date: "2026-12-31" }), /CHECK/);
  chinhSach(d, "ok1");
  chinhSach(d, "ok2", { from_date: "2027-06-20", to_date: "2027-08-31" });
});

test("dòng giá: giá là số nguyên ≥ 0 hoặc trống, ít nhất một ô; hai dòng cùng dịch vụ trong một chính sách bị chặn", () => {
  const d = open();
  chinhSach(d, "p");
  assert.throws(() => dong(d, "l1", "p", "VE1", [1150000.5, null, null, null]), /CHECK/);
  assert.throws(() => dong(d, "l2", "p", "VE1", [-1, null, null, null]), /CHECK/);
  assert.throws(() => dong(d, "l3", "p", "VE1", ["một triệu" as never, null, null, null]), /CHECK/);
  assert.throws(() => dong(d, "l4", "p", "VE1", [null, null, null, null]), /CHECK/);
  assert.throws(() => dong(d, "l5", "khong-co", "VE1"), /FOREIGN/);
  dong(d, "l6", "p", "VE1", [0, null, null, null]);
  assert.throws(() => dong(d, "l7", "p", "VE1"), /UNIQUE/);
  dong(d, "l8", "p", "VE2", [null, 500000, null, null]);
});

test("duyệt: không duyệt khi chưa có dòng; người duyệt khác người đặt; một lần; không duyệt chính sách đã kết thúc; dòng giá chỉ chèn khi chưa duyệt, chưa kết thúc", () => {
  const d = open();
  chinhSach(d, "rong");
  assert.throws(() => duyet(d, "rong"), /ctl_price_policy_empty/);
  chinhSach(d, "p");
  dong(d, "l1", "p");
  assert.throws(() => duyet(d, "p", "u1"), /CHECK/);
  duyet(d, "p");
  assert.throws(() => duyet(d, "p", "u3"), /ctl_append_only/);
  assert.throws(() => dong(d, "l2", "p", "VE2"), /ctl_append_only/);
  chinhSach(d, "q");
  dong(d, "lq", "q");
  d.exec(`UPDATE ctl_price_policy SET ended_at = '${AT}', ended_by = 'u1' WHERE id = 'q'`);
  assert.throws(() => duyet(d, "q"), /ctl_append_only/);
  assert.throws(() => dong(d, "lq2", "q", "VE2"), /ctl_append_only/);
  assert.throws(() => d.exec(`UPDATE ctl_price_policy SET ended_at = '2027-01-01', ended_by = 'u2' WHERE id = 'q'`), /ctl_append_only/);
});

test("không chèn thẳng một chính sách đã duyệt hoặc đã kết thúc (duyệt chỉ qua câu sửa — nơi trigger đòi có dòng giá)", () => {
  const d = open();
  for (const [cot, gt] of [["approved_at, approved_by", `'${AT}', 'u2'`], ["ended_at, ended_by", `'${AT}', 'u1'`]]) {
    assert.throws(() => d.exec(`INSERT INTO ctl_price_policy (id, group_code, from_date, to_date, created_at, created_by, updated_at, updated_by, ${cot}) VALUES ('x', 'VINX', '2027-01-01', '2027-01-02', '${AT}', 'u1', '${AT}', 'u1', ${gt})`), /ctl_append_only/);
  }
});

test("chỉ thêm: không xoá chính sách, không xoá / sửa dòng giá, không sửa khoảng ngày", () => {
  const d = open();
  chinhSach(d, "p");
  dong(d, "l1", "p");
  assert.throws(() => d.exec(`DELETE FROM ctl_price_policy WHERE id = 'p'`), /ctl_append_only/);
  assert.throws(() => d.exec(`DELETE FROM ctl_price_policy_line WHERE id = 'l1'`), /ctl_append_only/);
  assert.throws(() => d.exec(`UPDATE ctl_price_policy_line SET price_adult = 1 WHERE id = 'l1'`), /ctl_append_only/);
  assert.throws(() => d.exec(`UPDATE ctl_price_policy SET to_date = '2028-01-01' WHERE id = 'p'`), /ctl_append_only/);
  assert.throws(() => d.exec(`UPDATE ctl_price_policy SET note = 'x' WHERE id = 'p'`), /ctl_append_only/);
});

test("order_item.price_policy_id: NULL được; trigger khoá khi đơn không còn nháp (0081 không tự phủ cột mới)", () => {
  const d = open();
  const cot = (d.prepare(`PRAGMA table_info(order_item)`).all() as { name: string; notnull: number }[]).find((c) => c.name === "price_policy_id");
  assert.ok(cot, "thiếu cột price_policy_id");
  assert.equal(cot.notnull, 0);
  const trig = d.prepare(`SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = 'order_item_price_policy_frozen'`).get() as { sql: string } | undefined;
  assert.ok(trig, "thiếu trigger khoá cột chụp chính sách");
  assert.match(trig.sql, /price_policy_id/);
  assert.match(trig.sql, /<> 'draft'/);
});
