// Kiểm migration 0210 (ADR-0251 Q1, Q2; kế hoạch bản 4 Task 2): dấu `orders.transfer_fee_on_booker`, trigger gác dấu, trigger khớp tạm tính lúc xác nhận theo dấu,
// viết lại tổng của đơn NHÁP có bên đặt là đối tác được hưởng, loại dòng / loại phiếu `PHI_DUA_DON`, phiếu phí phải gắn đơn, trần hoàn tiền không đếm dòng phí, view cho billing.
// Chèn/sửa THẲNG bằng SQL: chứng minh luật nằm ở CSDL. Khoá ngoại TẮT (không dựng đủ hồ sơ người). Tên, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { gieoLyDoHuy } from "../tests/audit/huy-don.mjs";

const DIR = new URL("../migrations/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const FILE = "0210_phi_don_ben_dat_tra.sql";
const AT = "2026-12-09T03:00:00.000Z";
type V = string | number | null;
type Row = Record<string, unknown>;
const run = (db: DatabaseSync, sql: string, ...a: V[]) => db.prepare(sql).run(...a);
const one = (db: DatabaseSync, sql: string, ...a: V[]): Row => ({ ...(db.prepare(sql).get(...a) as Row) });
const ap = (db: DatabaseSync, list: string[]) => { for (const f of list) db.exec(readFileSync(new URL(f, DIR), "utf8")); };
function moTruoc(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = OFF");
  ap(db, files.filter((f) => f < FILE));
  // Đối tác được hưởng (đại lý lữ hành — vai trong v_prc_beneficiary_role) và một khách thường.
  run(db, "INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('dt', 'ORGANIZATION', 'Đại Lý Giả', 1, ?, ?)", AT, AT);
  run(db, "INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('dt-r', 'dt', 'TRAVEL_AGENCY', '2026-01-01', ?, ?)", AT, AT);
  run(db, "INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('kh', 'PERSON', 'Khách Giả', 1, ?, ?)", AT, AT);
  return db;
}
const apMigration = (db: DatabaseSync) => ap(db, files.filter((f) => f >= FILE));
const moSau = () => { const db = moTruoc(); apMigration(db); return db; };

/** Đơn dịch vụ 1.000.000 (một dòng) + một dòng phí 50.000 (nếu `phi`); tạm tính = tổng = còn lại = `tong` (mặc định gồm phí, như mã hôm nay lưu). */
function don(db: DatabaseSync, id: string, o: { status?: string; booker?: string | null; phi?: boolean; tong?: number; khai?: number; coc?: number; giao?: boolean } = {}) {
  const phi = o.phi ?? true;
  const tong = o.tong ?? (phi ? 1_050_000 : 1_000_000);
  const coc = o.coc ?? 0;
  run(db, `INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, deposit_amount, deposit_method, remaining_amount, declared_deposit,
      booker_party_id, created_at, updated_at, confirmed_at) VALUES (?, ?, 's1', 'draft', 'Khách Giả', '0900000009', ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    id, `TD-${id}`, tong, tong, coc, coc > 0 ? "cash" : null, tong - coc, o.khai ?? 0, o.booker ?? null, AT, AT);
  run(db, "INSERT INTO order_service (id, order_id, name, unit, pax_adult, depart_date) VALUES (?, ?, 'Tour Giả', 'perPax', 2, '2026-12-20')", `${id}-sv`, id);
  run(db, "INSERT INTO order_item (id, order_id, service_id, description, quantity, unit_price, line_total, sort_order) VALUES (?, ?, ?, 'Người lớn', 2, 500000, 1000000, 0)", `${id}-it`, id, `${id}-sv`);
  if (phi) {
    run(db, "INSERT INTO ord_transfer_leg (id, order_id, order_service_id, direction, pickup_date, pickup_place, created_at, updated_at) VALUES (?, ?, ?, 'OUT', '2026-12-20', 'Khách sạn A', ?, ?)", `${id}-leg`, id, `${id}-sv`, AT, AT);
    run(db, `INSERT INTO order_item (id, order_id, description, quantity, unit_price, line_total, sort_order, line_kind, transfer_leg_id, fee_rule_id, fee_kind, fee_zone_code)
      VALUES (?, ?, 'Phí đưa đón', 2, 25000, 50000, 1, 'TRANSFER_FEE', ?, 'r1', 'PER_PAX', 'CR')`, `${id}-fee`, id, `${id}-leg`);
  }
  if (o.status && o.status !== "draft") run(db, "UPDATE orders SET status = ?, confirmed_at = ?, updated_at = ? WHERE id = ?", o.status === "cancelled" ? "confirmed" : o.status, AT, AT, id);
  if (o.status === "cancelled") { gieoLyDoHuy(db, id); run(db, "UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ?", AT, id); }
  if (o.giao) run(db, "UPDATE orders SET delivered_at = ?, delivered_by = 's1', updated_at = ? WHERE id = ?", AT, AT, id);
}
const tien = (db: DatabaseSync, id: string) => one(db, "SELECT subtotal, total, remaining_amount, transfer_fee_on_booker AS dau FROM orders WHERE id = ?", id);

test("migration 0210 có mặt, đúng tên, là số lớn nhất", () => {
  assert.ok(files.includes(FILE), `thiếu migrations/${FILE}`);
  assert.equal(files.filter((f) => f.startsWith("0210_")).length, 1);
});

test("điền dấu: mọi đơn đã rời nháp (xác nhận, huỷ, đã giao) = 0, tiền không đổi; nháp để trống", () => {
  const db = moTruoc();
  don(db, "xn", { status: "confirmed", booker: "dt", tong: 1_050_000 });
  don(db, "huy", { status: "cancelled", booker: "dt" });
  don(db, "giao", { status: "confirmed", booker: "dt", giao: true });
  don(db, "nhap-le", {});
  apMigration(db);
  for (const id of ["xn", "huy", "giao"]) assert.deepEqual(tien(db, id), { subtotal: 1_050_000, total: 1_050_000, remaining_amount: 1_050_000, dau: 0 }, id);
  assert.deepEqual(tien(db, "nhap-le"), { subtotal: 1_050_000, total: 1_050_000, remaining_amount: 1_050_000, dau: null }, "nháp không đối tác: tổng gồm phí như hôm nay");
});

test("viết lại tổng CHỈ của nháp có dòng phí VÀ bên đặt hiện là đối tác được hưởng (ADR-0251 Q1.3); nháp không phí, nháp khách thường giữ nguyên", () => {
  const db = moTruoc();
  don(db, "nhap-dt", { booker: "dt" });
  don(db, "nhap-dt-khong-phi", { booker: "dt", phi: false });
  don(db, "nhap-kh", { booker: "kh" });
  don(db, "nhap-dt-coc", { booker: "dt", coc: 200_000 });
  apMigration(db);
  assert.deepEqual(tien(db, "nhap-dt"), { subtotal: 1_000_000, total: 1_000_000, remaining_amount: 1_000_000, dau: null });
  assert.deepEqual(tien(db, "nhap-dt-khong-phi"), { subtotal: 1_000_000, total: 1_000_000, remaining_amount: 1_000_000, dau: null });
  assert.deepEqual(tien(db, "nhap-kh"), { subtotal: 1_050_000, total: 1_050_000, remaining_amount: 1_050_000, dau: null });
  assert.deepEqual(tien(db, "nhap-dt-coc"), { subtotal: 1_000_000, total: 1_000_000, remaining_amount: 800_000, dau: null }, "cọc cũ ≤ tổng mới: còn lại = tổng − cọc");
});

test("nháp đối tác có lời khai đặt cọc hoặc cọc cũ VƯỢT tổng mới: KHÔNG viết lại (migration không tự sửa lời khai / cọc — B4-R3), không làm hỏng lần áp", () => {
  const db = moTruoc();
  don(db, "khai", { booker: "dt", khai: 1_050_000 });
  don(db, "coc", { booker: "dt", coc: 1_020_000 });
  apMigration(db);
  assert.deepEqual(tien(db, "khai"), { subtotal: 1_050_000, total: 1_050_000, remaining_amount: 1_050_000, dau: null });
  assert.deepEqual(tien(db, "coc"), { subtotal: 1_050_000, total: 1_050_000, remaining_amount: 30_000, dau: null });
});

test("dấu: CHECK chỉ 0 / 1 / NULL", () => {
  const db = moSau();
  don(db, "o", {});
  assert.throws(() => run(db, "UPDATE orders SET status = 'confirmed', transfer_fee_on_booker = 2, subtotal = 1000000, total = 1000000, remaining_amount = 1000000 WHERE id = 'o'"), /CHECK|transfer_fee_on_booker_locked/i);
});

test("trigger gác dấu: NULL → giá trị chỉ trong câu nháp → xác nhận; không đổi giá trị đã có; không về NULL", () => {
  const db = moSau();
  don(db, "n", { booker: "dt" });
  assert.throws(() => run(db, "UPDATE orders SET transfer_fee_on_booker = 1 WHERE id = 'n'"), /transfer_fee_on_booker_locked:/, "nháp không đổi trạng thái");
  assert.throws(() => run(db, "UPDATE orders SET transfer_fee_on_booker = 0 WHERE id = 'n'"), /transfer_fee_on_booker_locked:/);
  run(db, "UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ?, transfer_fee_on_booker = 1, subtotal = 1000000, total = 1000000, remaining_amount = 1000000 WHERE id = 'n'", AT, AT);
  assert.equal(tien(db, "n").dau, 1);
  assert.throws(() => run(db, "UPDATE orders SET transfer_fee_on_booker = 0 WHERE id = 'n'"), /transfer_fee_on_booker_locked:/, "1 → 0");
  assert.throws(() => run(db, "UPDATE orders SET transfer_fee_on_booker = NULL WHERE id = 'n'"), /transfer_fee_on_booker_locked:/, "1 → NULL");
  run(db, "UPDATE orders SET transfer_fee_on_booker = 1, customer_note = 'sửa' WHERE id = 'n'"); // cùng giá trị: qua
  don(db, "c", { status: "confirmed" });
  assert.throws(() => run(db, "UPDATE orders SET transfer_fee_on_booker = 1 WHERE id = 'c'"), /transfer_fee_on_booker_locked:/, "đơn đã xác nhận còn NULL không được gắn về sau");
});

test("trigger khớp tạm tính lúc xác nhận hiểu dấu: dấu 1 ⇒ Σ dòng dịch vụ; dấu 0 (và NULL) ⇒ Σ mọi dòng", () => {
  const db = moSau();
  const xn = (id: string, dau: V, tong: number) =>
    run(db, "UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ?, transfer_fee_on_booker = ?, subtotal = ?, total = ?, remaining_amount = ? WHERE id = ?", AT, AT, dau, tong, tong, tong, id);
  don(db, "a", { booker: "dt" });
  assert.throws(() => xn("a", 1, 1_050_000), /order_subtotal_mismatch:/, "dấu 1 mà tạm tính còn gồm phí");
  xn("a", 1, 1_000_000);
  don(db, "b", {});
  assert.throws(() => xn("b", 0, 1_000_000), /order_subtotal_mismatch:/, "dấu 0 mà tạm tính bỏ phí");
  xn("b", 0, 1_050_000);
  don(db, "c", {});
  assert.throws(() => xn("c", null, 1_000_000), /order_subtotal_mismatch:/, "dấu để trống: như luật cũ");
  xn("c", null, 1_050_000);
});

test("sổ: loại dòng và loại phiếu PHI_DUA_DON «Phí đưa đón»; phiếu phải gắn đơn; view v_ord_phi_ben_dat chỉ khoá + dấu", () => {
  const db = moSau();
  assert.deepEqual(one(db, "SELECT name, active FROM bil_debt_kind WHERE code = 'PHI_DUA_DON'"), { name: "Phí đưa đón", active: 1 });
  assert.deepEqual(one(db, "SELECT name, active FROM bil_posting_kind WHERE code = 'PHI_DUA_DON'"), { name: "Phí đưa đón", active: 1 });
  assert.throws(() => run(db, "INSERT INTO bil_posting (id, kind_code, order_id, reason, occurred_date, created_at, updated_at) VALUES ('p0', 'PHI_DUA_DON', NULL, 'xac_nhan', '2026-12-09', ?, ?)", AT, AT), /bil_order_required:/);
  // Loại cũ vẫn bị gác như trước (dựng lại trigger không làm rơi loại nào).
  for (const k of ["DELIVERED", "COMPLETED", "RECEIPT", "REFUND", "COMPANY_RECEIVED", "COUNTERPARTY_CONFIRMED"]) {
    assert.throws(() => run(db, "INSERT INTO bil_posting (id, kind_code, order_id, occurred_date, due_snapshot, created_at, updated_at) VALUES (?, ?, NULL, '2026-12-09', ?, ?, ?)", `p-${k}`, k, k === "DELIVERED" ? 0 : null, AT, AT), /bil_order_required:/, k);
  }
  don(db, "v", { booker: "dt" });
  const cot = (db.prepare("PRAGMA table_info(v_ord_phi_ben_dat)").all() as { name: string }[]).map((c) => c.name);
  assert.deepEqual(cot, ["id", "transfer_fee_on_booker"]);
});

test("trần hoàn tiền cho khách của người đang giữ KHÔNG đếm dòng PHI_DUA_DON (ADR-0251 Q3.2): nợ phí không thành «tiền đang giữ»; trước migration thì lọt", () => {
  const thu = (db: DatabaseSync, ct: string) => {
    don(db, "o", { status: "confirmed", booker: "dt" });
    // Khách trả Công ty 100.000 (để trần «đã thu» của 0045 không chen vào), đối tác chỉ NỢ phí 50.000 trên sổ.
    run(db, `INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code,
        occurred_date, reverses_id, note, created_at, created_by, updated_at, updated_by) VALUES ('t1', 'o', 'CUSTOMER_PAYMENT', 100000, ?, 'COMPANY', 'CASH', ?, 'PREPAID', '2026-12-09', NULL, NULL, ?, 'kt', ?, 'kt')`, ct, ct, AT, AT);
    run(db, "INSERT INTO bil_posting (id, kind_code, order_id, reason, occurred_date, created_at, updated_at) VALUES ('pp', 'PHI_DUA_DON', 'o', 'xac_nhan', '2026-12-09', ?, ?)", AT, AT);
    run(db, `INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, created_at, updated_at)
      VALUES ('lp', 'pp', 'dt', ?, 50000, 'PHI_DUA_DON', 'o', ?, ?)`, ct, AT, AT);
    return () => run(db, `INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code,
        occurred_date, reverses_id, note, created_at, created_by, updated_at, updated_by) VALUES ('h1', 'o', 'CUSTOMER_REFUND', 1, 'dt', 'BOOKER', 'CASH', ?, 'PREPAID', '2026-12-09', NULL, NULL, ?, 'kt', ?, 'kt')`, ct, AT, AT);
  };
  const ctCua = (db: DatabaseSync) => String(one(db, "SELECT party_id FROM v_pty_owner_company").party_id);
  const truoc = moTruoc();
  thu(truoc, ctCua(truoc))(); // lỗ cũ: nợ phí 50.000 bị đếm là tiền đang giữ
  const sau = moSau();
  assert.throws(thu(sau, ctCua(sau)), /refund_exceeds_held:/);
});

test("view v_aud_phi_don_cmd (Task 4, gác phiếu PHI_DUA_DON): đúng 3 cột, đúng SÁU hành động của bốn lệnh làm phí đổi, chỉ dòng có đơn; không nới v_aud_order_event / v_aud_order_cmd", () => {
  const db = moSau();
  const cot = (db.prepare("SELECT name FROM pragma_table_info('v_aud_phi_don_cmd')").all() as { name: string }[]).map((r) => r.name);
  assert.deepEqual(cot, ["id", "order_id", "action"]);
  const HANH_DONG = ["booker_changed", "cancelled", "confirmed", "order_cancelled_by_field", "order_money_adjusted", "order_money_adjusted_by_field"];
  let i = 0;
  for (const a of [...HANH_DONG, "updated", "trip_updated", "booker_changed_khac"]) {
    run(db, "INSERT INTO audit_log (id, staff_id, action, target_type, target_id, order_id, created_at) VALUES (?, 's1', ?, 'order', 'o1', 'o1', ?)", `a${i++}`, a, AT);
  }
  run(db, "INSERT INTO audit_log (id, staff_id, action, target_type, target_id, order_id, created_at) VALUES ('khong-don', 's1', 'confirmed', 'system', 'x', NULL, ?)", AT);
  const thay = (db.prepare("SELECT action FROM v_aud_phi_don_cmd ORDER BY action").all() as { action: string }[]).map((r) => r.action);
  assert.deepEqual(thay, HANH_DONG);
  const sql = (ten: string) => String(one(db, "SELECT sql FROM sqlite_master WHERE type = 'view' AND name = ?", ten).sql);
  assert.doesNotMatch(sql("v_aud_order_event"), /booker_changed/);
  assert.doesNotMatch(sql("v_aud_order_cmd"), /booker_changed|confirmed/);
});
