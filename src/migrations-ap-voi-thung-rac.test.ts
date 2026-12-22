// Bài canh (10/12/2026, lần áp 0224 lên production vấp `da_xoa`): MỌI migration từ 0224 trở đi phải áp được lên D1 có đơn ở Thùng rác ở mọi trạng thái, và sau khi áp
// ba khoá (0196 orders_trash_frozen_update, orders_trash_frozen_booker; 0187 orders_delivered_lock) còn nguyên và vẫn chặn. Bài học lặp lần ba (0143, 0187, 0224):
// trigger `BEFORE UPDATE ON orders` không danh sách cột bắn cả câu điền một cột mới — migration điền dữ liệu lên `orders` phải gỡ khoá trước, dựng lại sau (khuôn 0225 mục 2).
// Áp TỪNG câu bằng bộ tách câu thật của wrangler để lời báo chỉ đúng câu vấp. Gieo bằng các cột có từ trước 0224 (cột mới cho phép trống / có mặc định).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { gieoLyDoHuy } from "../tests/audit/huy-don.mjs";

const DIR = new URL("../migrations/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const TU = "0224"; // migration đầu tiên bài canh (các tệp trước đã áp production)
const AT = "2026-12-09T03:00:00.000Z";
type V = string | number | null;
const run = (db: DatabaseSync, sql: string, ...a: V[]) => db.prepare(sql).run(...a);
const { unstable_splitSqlQuery: tach } = (await import("wrangler")) as unknown as { unstable_splitSqlQuery: (sql: string) => string[] };

function don(db: DatabaseSync, id: string, o: { status?: "confirmed" | "cancelled"; booker?: string; phi?: boolean; giao?: boolean } = {}) {
  const phi = o.phi ?? true;
  const tong = phi ? 1_050_000 : 1_000_000;
  run(db, `INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, deposit_amount, deposit_method, remaining_amount, declared_deposit,
      booker_party_id, created_at, updated_at, confirmed_at) VALUES (?, ?, 's1', 'draft', 'Khách Giả', '0900000009', ?, ?, 0, NULL, ?, 0, ?, ?, ?, NULL)`,
    id, `TD-${id}`, tong, tong, tong, o.booker ?? null, AT, AT);
  run(db, "INSERT INTO order_service (id, order_id, name, unit, pax_adult, depart_date) VALUES (?, ?, 'Tour Giả', 'perPax', 2, '2026-12-20')", `${id}-sv`, id);
  run(db, "INSERT INTO order_item (id, order_id, service_id, description, quantity, unit_price, line_total, sort_order) VALUES (?, ?, ?, 'Người lớn', 2, 500000, 1000000, 0)", `${id}-it`, id, `${id}-sv`);
  if (phi) {
    run(db, "INSERT INTO ord_transfer_leg (id, order_id, order_service_id, direction, pickup_date, pickup_place, created_at, updated_at) VALUES (?, ?, ?, 'OUT', '2026-12-20', 'Khách sạn A', ?, ?)", `${id}-leg`, id, `${id}-sv`, AT, AT);
    run(db, `INSERT INTO order_item (id, order_id, description, quantity, unit_price, line_total, sort_order, line_kind, transfer_leg_id, fee_rule_id, fee_kind, fee_zone_code)
      VALUES (?, ?, 'Phí đưa đón', 2, 25000, 50000, 1, 'TRANSFER_FEE', ?, 'r1', 'PER_PAX', 'CR')`, `${id}-fee`, id, `${id}-leg`);
  }
  if (o.status) run(db, "UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ? WHERE id = ?", AT, AT, id);
  if (o.status === "cancelled") { gieoLyDoHuy(db, id); run(db, "UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ?", AT, id); }
  if (o.giao) run(db, "UPDATE orders SET delivered_at = ?, delivered_by = 's1', updated_at = ? WHERE id = ?", AT, AT, id);
}
const xoa = (db: DatabaseSync, id: string) => run(db, `INSERT INTO ord_order_trash (id, order_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
  VALUES (?, ?, ?, 's1', 'thử', ?, 's1', ?, 's1')`, `tr-${id}`, id, AT, AT, AT);
/** Đơn ở Thùng rác ở mọi trạng thái + một đơn đã khôi phục (không còn khoá). Trả các đơn còn ở Thùng rác. */
function gieoThungRac(db: DatabaseSync): string[] {
  run(db, "INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('dt', 'ORGANIZATION', 'Đại Lý Giả', 1, ?, ?)", AT, AT);
  run(db, "INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('dt-r', 'dt', 'TRAVEL_AGENCY', '2026-01-01', ?, ?)", AT, AT);
  don(db, "nhap-phi-dt", { booker: "dt" });
  don(db, "nhap-khong-phi", { phi: false });
  don(db, "xac-nhan", { status: "confirmed", booker: "dt" });
  don(db, "huy", { status: "cancelled" });
  don(db, "da-giao", { status: "confirmed", booker: "dt", giao: true });
  const trong = ["nhap-phi-dt", "nhap-khong-phi", "xac-nhan", "huy", "da-giao"];
  for (const id of trong) xoa(db, id);
  don(db, "da-khoi-phuc", { status: "confirmed", booker: "dt" });
  xoa(db, "da-khoi-phuc");
  run(db, "UPDATE ord_order_trash SET restored_at = ?, restored_by = 's1', restore_reason = 'thử', updated_at = ? WHERE order_id = 'da-khoi-phuc'", AT, AT);
  return trong;
}

const canh = files.filter((f) => f >= TU);
test("bài canh có tệp để canh (từ 0224)", () => assert.ok(canh.length >= 1));
for (const f of canh) {
  test(`migration ${f}: áp được lên D1 có đơn ở Thùng rác ở mọi trạng thái; sau áp đơn đã xoá vẫn bị khoá`, () => {
    const db = new DatabaseSync(":memory:");
    db.exec("PRAGMA foreign_keys = OFF");
    for (const g of files.filter((g) => g < f)) db.exec(readFileSync(new URL(g, DIR), "utf8"));
    const trong = gieoThungRac(db);
    const cau = tach(readFileSync(new URL(f, DIR), "utf8"));
    cau.forEach((c, i) => {
      try { db.exec(c); } catch (e) {
        assert.fail(`${f} vấp ở câu thứ ${i + 1} «${c.replace(/\s+/g, " ").slice(0, 100)}…»: ${(e as Error).message} — gỡ khoá Thùng rác / «Đối tác đã trả đủ» trước câu điền, dựng lại sau (khuôn 0225 mục 2)`);
      }
    });
    const khoa = db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND name IN ('orders_trash_frozen_update', 'orders_trash_frozen_booker', 'orders_delivered_lock') ORDER BY name").all().map((r) => (r as { name: string }).name);
    assert.deepEqual(khoa, ["orders_delivered_lock", "orders_trash_frozen_booker", "orders_trash_frozen_update"], "ba khoá phải còn sau khi áp");
    for (const id of trong) assert.throws(() => run(db, "UPDATE orders SET customer_note = 'sửa thử', updated_at = ? WHERE id = ?", AT, id), /da_xoa/, `đơn ${id} ở Thùng rác phải còn bị khoá`);
    run(db, "UPDATE orders SET customer_note = 'sửa thử', updated_at = ? WHERE id = 'da-khoi-phuc'", AT); // đơn đã khôi phục: sửa được (khoá không chặn nhầm)
  });
}
