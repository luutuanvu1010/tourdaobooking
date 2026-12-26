// Kiểm migration *_xoa_han_don.sql (ADR-0288; Hiến pháp v6.0.0 N5, Hiến chương v4.0.0 5.5): luật nằm ở CSDL, thử bằng SQL thẳng.
//   1. mỗi trigger dựng lại = bản cũ NGUYÊN VĂN + vế «trừ khi có vé xoá»; không trigger nào mất; nhật ký không nhường;
//   2. vé xoá: chỉ cấp cho đơn đang ở «Dữ liệu đã xoá», không rút được khi chưa xong; dấu xoá hẳn và sổ xoá chỉ ghi khi có vé; sổ xoá không sửa, không xoá;
//   3. bảng mới trỏ tới đơn mà không khai cách xoá ⇒ đỏ;
//   4. mã giao dịch: phần đã mất theo đơn xoá hẳn vẫn chiếm chỗ ở cả hai bảng gắn mã.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const DIR = new URL("../migrations/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const FILE = files.find((f) => f.endsWith("_xoa_han_don.sql"))!;
const mo = (ds: string[]) => { const db = new DatabaseSync(":memory:"); db.exec("PRAGMA foreign_keys = OFF"); for (const f of ds) db.exec(readFileSync(new URL(f, DIR), "utf8")); return db; };
const cu = mo(files.filter((f) => f < FILE));
const moi = mo(files.filter((f) => f <= FILE));
const trig = (db: DatabaseSync) => new Map((db.prepare("SELECT name, tbl_name, sql FROM sqlite_master WHERE type = 'trigger'").all() as { name: string; tbl_name: string; sql: string }[]).map((t) => [t.name, t]));
const gon = (s: string) => s.replace(/\s+/g, " ").trim();

test("1. không trigger nào mất; trigger đổi = bản cũ nguyên văn + đúng vế vé xoá; nhật ký, sổ xoá không nhường", () => {
  const a = trig(cu), b = trig(moi);
  assert.deepEqual([...a.keys()].filter((k) => !b.has(k)), []);
  const doi = [...a.keys()].filter((k) => a.get(k)!.sql !== b.get(k)!.sql);
  assert.ok(doi.length >= 60, `chống bài rỗng: ${doi.length}`);
  for (const k of doi) {
    let s = gon(b.get(k)!.sql);
    // Vế thêm: «WHEN NOT EXISTS (… ve …) [AND ( <điều kiện cũ> )] BEGIN». Bỏ đúng vế đó.
    const i = s.indexOf("WHEN NOT EXISTS (SELECT 1 FROM ");
    assert.ok(i > 0, `${k}: không thấy vế vé xoá`);
    let d = 0, j = s.indexOf("(", i);
    const dau = j;
    do { d += s[j] === "(" ? 1 : s[j] === ")" ? -1 : 0; j++; } while (d > 0);
    assert.match(s.slice(dau, j), /\bv_ord_purge_(ticket|leg) ve\b/, k);
    const con = s.slice(j).trimStart();
    if (con.startsWith("AND (")) {
      const cuoi = con.lastIndexOf(") BEGIN SELECT");
      s = `${s.slice(0, i)}WHEN ${con.slice(5, cuoi).trim()} ${con.slice(cuoi + 2)}`;
    } else s = `${s.slice(0, i)}${con}`;
    s = gon(s).replaceAll(" AND NEW.purged_at IS OLD.purged_at", "").replace("UPDATE OF id, purged_at, order_code", "UPDATE OF id, order_code");
    assert.equal(s, gon(a.get(k)!.sql), k);
  }
  for (const k of ["audit_log_no_delete", "audit_log_no_update"]) assert.ok(b.has(k) && !/purge/.test(b.get(k)!.sql), k);
  assert.ok(!doi.some((k) => b.get(k)!.tbl_name === "audit_log"));
});

const AT = "2026-12-26T03:00:00.000Z";
function mau(): DatabaseSync {
  const db = mo(files);
  db.exec("PRAGMA ignore_check_constraints = OFF");
  for (const id of ["a", "b"]) db.prepare("INSERT INTO orders (id, order_code, staff_id, customer_name, customer_phone, created_at, updated_at) VALUES (?, ?, 's1', 'Khách Giả', '0900000009', ?, ?)").run(id, `TD-${id}`, AT, AT);
  db.prepare("INSERT INTO ord_order_trash (id, order_id, deleted_at, deleted_by, reason, created_at, updated_at) VALUES ('t', 'a', ?, 's1', 'Thử', ?, ?)").run(AT, AT, AT);
  return db;
}
const capVe = (db: DatabaseSync, id: string) => db.prepare("INSERT INTO ord_purge_ticket (order_id, created_at, updated_at) VALUES (?, ?, ?)").run(id, AT, AT);
const SO = "INSERT INTO ord_purge_log (id, order_id, purged_at, purged_by, reason, trashed_at, trashed_by, had_money, document_confirmed, closed_periods, row_counts, created_at, updated_at) VALUES ('l', 'a', 'x', 's1', 'Thử', 'x', 's1', ?, ?, '[]', '{}', 'x', 'x')";

test("2. vé xoá, dấu xoá hẳn, sổ xoá: từng cửa chặn thật", () => {
  const db = mau();
  assert.throws(() => capVe(db, "b"), /xoa_han_khong_o_da_xoa/, "đơn chưa «Xoá»");
  assert.throws(() => db.exec("UPDATE orders SET purged_at = 'x' WHERE id = 'a'"), /da_xoa|xoa_han_ve/, "không có vé");
  assert.throws(() => db.prepare(SO).run(0, 0), /xoa_han_ve/, "sổ xoá ngoài lô");
  capVe(db, "a");
  assert.throws(() => db.exec("DELETE FROM ord_purge_ticket"), /xoa_han_ve/, "rút vé khi chưa xong");
  assert.throws(() => db.prepare(SO).run(1, 0), /CHECK/, "đơn có tiền phải có lời xác nhận chứng từ");
  db.prepare(SO).run(1, 1);
  assert.throws(() => db.exec("DELETE FROM ord_purge_ticket"), /xoa_han_ve/, "đã ghi sổ mà chưa ghi rỗng đơn");
  db.exec("UPDATE orders SET purged_at = 'x', customer_name = '' WHERE id = 'a'");
  db.exec("DELETE FROM ord_purge_ticket");
  for (const s of ["UPDATE ord_purge_log SET reason = 'khác'", "DELETE FROM ord_purge_log"]) assert.throws(() => db.exec(s), /purge_log_append_only/);
  assert.throws(() => db.exec("UPDATE orders SET customer_name = 'x' WHERE id = 'a'"), /da_xoa/);
  assert.throws(() => db.exec("UPDATE ord_order_trash SET restored_at = 'x', restored_by = 's1', restore_reason = 'Thử lại' WHERE order_id = 'a'"), /xoa_han_khong_khoi_phuc/);
  assert.throws(() => capVe(db, "a"), /xoa_han_khong_o_da_xoa/, "xoá hẳn lần hai");
});

test("3. mọi bảng trỏ tới đơn (khoá ngoại bắc cầu, hoặc cột mang mã đơn / mã dòng con) đã khai cách xử lý khi xoá hẳn", () => {
  const db = mo(files);
  const bang = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]).map((r) => r.name);
  const xoa = new Set(readdirSync(new URL("./modules/", import.meta.url)).flatMap((m) => {
    try { return [...readFileSync(new URL(`./modules/${m}/xoa-han-repo.ts`, import.meta.url), "utf8").matchAll(/"xoa_han_(\w+)", sqlXoa\(/g)].map((x) => x[1]!); } catch { return []; }
  }));
  assert.ok(xoa.size >= 40, `chống bài rỗng: ${xoa.size}`);
  const GIU: Record<string, string> = {
    orders: "dòng gốc: ghi rỗng, giữ mã (N5 điều kiện (4))",
    audit_log: "nhật ký không bao giờ xoá (lời chủ 26/12)",
    ord_purge_ticket: "vé của chính lệnh, tự rút cuối lô",
    ord_purge_log: "sổ xoá",
    fbk_ticket: "bỏ liên kết và mã đơn, giữ phiếu (ADR-0288 Đ3 mục 6)",
    vc_trip_event: "nhật ký của chuyến: bỏ con trỏ tới suất, giữ dòng",
  };
  const tro = new Set<string>(["orders"]);
  for (let doi = true; doi; ) {
    doi = false;
    for (const b of bang) if (!tro.has(b) && (db.prepare(`PRAGMA foreign_key_list("${b}")`).all() as { table: string }[]).some((f) => tro.has(f.table) && f.table !== "vc_trip")) { tro.add(b); doi = true; }
  }
  for (const b of bang) if ((db.prepare(`PRAGMA table_info("${b}")`).all() as { name: string }[]).some((c) => /^(target_)?order_id$|^order_service_id$|^leg_id$|^transfer_leg_id$|^allocation_id$|^receipt_id$|^remittance_id$/.test(c.name))) tro.add(b);
  const thieu = [...tro].filter((b) => !xoa.has(b) && !(b in GIU)).sort();
  assert.deepEqual(thieu, [], "bảng mới trỏ tới đơn: thêm vào danh sách BANG của xoa-han-repo.ts ở module chủ, hoặc vào GIU kèm lý do (ADR-0288 Đ3)");
});

test("4. mã giao dịch: phần đã mất vẫn chiếm chỗ — cùng mã khác số thực chuyển, hoặc cộng lại vượt số thực chuyển thì chặn", () => {
  const db = mo(files);
  for (const n of ["bil_receipt_bank_txn_receipt", "bil_payment_receipt_company_only", "bil_receipt_bank_txn_duplicate"]) db.exec(`DROP TRIGGER IF EXISTS ${n}`); // đo RIÊNG hai trigger mới
  for (const t of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'bil_payment_receipt'").all() as { name: string }[]) db.exec(`DROP TRIGGER "${t.name}"`);
  const cot = (db.prepare("PRAGMA table_info(bil_payment_receipt)").all() as { name: string; notnull: number }[]).filter((c) => c.notnull === 1 || c.name === "id").map((c) => c.name);
  const thu = (id: string, tien: number) => {
    const gt: Record<string, string | number> = { id, amount: tien, kind_code: "CUSTOMER_PAYMENT", occurred_date: "2026-12-26" };
    db.exec("PRAGMA ignore_check_constraints = ON");
    db.prepare(`INSERT INTO bil_payment_receipt (${cot.join(", ")}) VALUES (${cot.map(() => "?").join(", ")})`).run(...cot.map((c) => gt[c] ?? "x"));
    db.exec("PRAGMA ignore_check_constraints = OFF");
  };
  const gan = (id: string, thucChuyen: number) => db.prepare("INSERT INTO bil_receipt_bank_txn (id, receipt_id, txn_code, transferred_amount, created_at, updated_at) VALUES (?, ?, 'FT01', ?, 'x', 'x')").run(`m-${id}`, id, thucChuyen);
  db.exec("INSERT INTO bil_purged_bank_txn (id, txn_code, transferred_amount, purged_amount, created_at, updated_at) VALUES ('d', 'FT01', 5000000, 2000000, 'x', 'x')");
  thu("y", 3_000_000); thu("z", 1);
  assert.throws(() => gan("y", 6_000_000), /bank_txn_amount_mismatch/);
  gan("y", 5_000_000);
  assert.throws(() => gan("z", 5_000_000), /bank_txn_over/);
  assert.throws(() => db.exec("DELETE FROM bil_purged_bank_txn"), /bil_append_only/);
});
