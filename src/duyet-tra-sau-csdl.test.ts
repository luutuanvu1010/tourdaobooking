// Kiểm migration 0239 (ADR-0273, chủ duyệt 2026-12-17) trên SQLite thật: chèn / sửa THẲNG bằng SQL để chứng minh lưới nằm ở cơ sở dữ liệu (bài kiểm 13 và phần ràng buộc
// của bài kiểm 14 trong ADR). Tên, SĐT ở đây là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const DIR = new URL("../migrations/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const FILE = files.find((f) => f.endsWith("_duyet_tra_sau_tung_don.sql"));
const AT = "2026-12-17T03:00:00.000Z";
const HAN = "2026-12-20T03:00:00.000Z";
const AN_HAN = "2026-12-21T03:00:00.000Z";
type Arg = string | number | null;
const run = (db: DatabaseSync, sql: string, ...a: Arg[]) => db.prepare(sql).run(...a);
const get = (db: DatabaseSync, sql: string, ...a: Arg[]) => db.prepare(sql).get(...a) as Record<string, unknown> | undefined;
const fails = (db: DatabaseSync, sql: string, re: RegExp, ...a: Arg[]) => assert.throws(() => run(db, sql, ...a), re, sql);

function open(): DatabaseSync {
  assert.ok(FILE, "chưa có tệp migration …_duyet_tra_sau_tung_don.sql");
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const f of files.filter((x) => x <= FILE)) db.exec(readFileSync(new URL(f, DIR), "utf8"));
  run(db, "INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('pty-s1', 'PERSON', 'Nhân Viên', 1, ?, ?)", AT, AT);
  run(db, "INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES ('pty-s1', 'Nhân Viên', ?, ?)", AT, AT);
  run(db, "INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES ('s1', '', '0900000001', 'x', 'sales', 1, ?, 'pty-s1')", AT);
  run(db, "INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('dl-1', 'ORGANIZATION', 'Đại lý A', 1, ?, ?)", AT, AT);
  run(db, "INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES ('dl-1', ?, ?)", AT, AT);
  run(db, "INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('vai-1', 'dl-1', 'TRAVEL_AGENCY', '2026-01-01', ?, ?)", AT, AT);
  return db;
}
/** Chèn THẲNG đơn ở trạng thái cần thử (bài này thử lưới của 0239, không thử lô xác nhận / huỷ — các trigger chuyển trạng thái đòi dòng tiền, lý do huỷ… không liên quan). */
function don(db: DatabaseSync, id: string, trangThai: "draft" | "confirmed" | "cancelled" = "confirmed", them: { hinhThuc?: "PREPAID" | "CREDIT"; daGiao?: boolean } = {}) {
  run(db, `INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, created_at, updated_at, booker_party_id, confirmed_at, payment_term)
    VALUES (?, ?, 's1', ?, 'Khách Giả', '0900000009', 1000000, 1000000, 1000000, ?, ?, 'dl-1', ?, ?)`,
    id, `TD-${id}`, trangThai, AT, AT, trangThai === "draft" ? null : AT, them.hinhThuc ?? "PREPAID");
  if (them.daGiao) run(db, "UPDATE orders SET delivered_at = ?, delivered_by = 's1' WHERE id = ?", AT, id); // đơn mới không được mang sẵn mốc «Đối tác đã trả đủ» ⇒ đặt bằng câu sửa
}
const DUYET = `INSERT INTO ord_credit_approval (order_id, reason, debt_amount, order_ceiling, party_ceiling, term_hours, grace_hours, self_approved, created_at, created_by, updated_at, updated_by)
  VALUES (?, 'đối tác quen, hẹn chuyển khoản thứ Hai', 900000, 5000000, 10000000, 72, 24, 0, ?, 's1', ?, 's1')`;
const SANG_TRA_SAU = "UPDATE orders SET payment_term = 'CREDIT', credit_due_at = ?, credit_grace_until = ?, credit_due_date = '2026-12-20' WHERE id = ?";

test("0239: đổi thẳng Thanh toán ngay → Trả sau khi chưa có dòng duyệt bị huỷ; có dòng duyệt thì qua, view công bố dấu «theo duyệt»", () => {
  const db = open();
  don(db, "d1");
  fails(db, SANG_TRA_SAU, /payment_term_locked/, HAN, AN_HAN, "d1");
  run(db, DUYET, "d1", AT, AT);
  // Có dòng duyệt mà câu đổi không chụp hai mốc hạn ⇒ vẫn chặn (đơn Trả sau đã xác nhận phải có hạn trả).
  fails(db, "UPDATE orders SET payment_term = 'CREDIT' WHERE id = ?", /payment_term_locked/, "d1");
  run(db, SANG_TRA_SAU, HAN, AN_HAN, "d1");
  assert.deepEqual({ ...get(db, "SELECT payment_term, credit_due_at, credit_grace_until, credit_basis FROM orders WHERE id = 'd1'") },
    { payment_term: "CREDIT", credit_due_at: HAN, credit_grace_until: AN_HAN, credit_basis: null });
  assert.deepEqual({ ...get(db, "SELECT id, status, credit_due_at, credit_grace_until, credit_basis, credit_approved FROM v_ord_don_tra_sau WHERE id = 'd1'") },
    { id: "d1", status: "confirmed", credit_due_at: HAN, credit_grace_until: AN_HAN, credit_basis: null, credit_approved: 1 });
});

test("0239: Trả sau → Thanh toán ngay vẫn bị huỷ, kể cả đơn đã duyệt; đơn nháp đổi hình thức tự do như cũ", () => {
  const db = open();
  don(db, "d1");
  run(db, DUYET, "d1", AT, AT);
  run(db, SANG_TRA_SAU, HAN, AN_HAN, "d1");
  fails(db, "UPDATE orders SET payment_term = 'PREPAID' WHERE id = 'd1'", /payment_term_locked/);
  don(db, "d2", "draft");
  run(db, "UPDATE orders SET payment_term = 'CREDIT' WHERE id = 'd2'");
  run(db, "UPDATE orders SET payment_term = 'PREPAID' WHERE id = 'd2'");
  // Đơn Trả sau lập theo đường cũ (không có dòng duyệt): view trả dấu 0.
  run(db, "UPDATE orders SET payment_term = 'CREDIT' WHERE id = 'd2'");
  assert.equal(get(db, "SELECT credit_approved FROM v_ord_don_tra_sau WHERE id = 'd2'")?.credit_approved, 0);
});

test("0239: dòng duyệt không sửa, không xoá; mỗi đơn tối đa một dòng", () => {
  const db = open();
  don(db, "d1");
  run(db, DUYET, "d1", AT, AT);
  fails(db, "UPDATE ord_credit_approval SET reason = 'sửa' WHERE order_id = 'd1'", /credit_approval_append_only/);
  fails(db, "DELETE FROM ord_credit_approval WHERE order_id = 'd1'", /credit_approval_append_only/);
  fails(db, DUYET, /UNIQUE|PRIMARY|credit_approval_state/, "d1", AT, AT);
  run(db, SANG_TRA_SAU, HAN, AN_HAN, "d1");
  fails(db, DUYET, /UNIQUE|PRIMARY|credit_approval_state/, "d1", AT, AT);
});

test("0239: dòng duyệt chỉ chèn được khi đơn đã xác nhận, đang Thanh toán ngay, chưa «Đối tác đã trả đủ»", () => {
  const db = open();
  don(db, "nhap", "draft");
  fails(db, DUYET, /credit_approval_state/, "nhap", AT, AT);
  don(db, "huy", "cancelled");
  fails(db, DUYET, /credit_approval_state/, "huy", AT, AT);
  don(db, "ts", "confirmed", { hinhThuc: "CREDIT" });
  fails(db, DUYET, /credit_approval_state/, "ts", AT, AT);
  don(db, "giao", "confirmed", { daGiao: true });
  fails(db, DUYET, /credit_approval_state/, "giao", AT, AT);
  fails(db, DUYET, /credit_approval_state|FOREIGN KEY/, "khong-co", AT, AT);
  // Ràng buộc của chính dòng: lý do rỗng, nợ không dương, giờ ngoài khoảng; người duyệt không được trống.
  don(db, "ok");
  fails(db, `INSERT INTO ord_credit_approval (order_id, reason, debt_amount, order_ceiling, party_ceiling, term_hours, grace_hours, self_approved, created_at, created_by, updated_at, updated_by)
    VALUES ('ok', 'lý do', 900000, 5000000, 10000000, 72, 24, 0, ?, NULL, ?, NULL)`, /credit_approval_actor/, AT, AT);
  const dong = (cot: string, giaTri: string) => `INSERT INTO ord_credit_approval (order_id, reason, debt_amount, order_ceiling, party_ceiling, term_hours, grace_hours, self_approved, created_at, created_by, updated_at, updated_by)
    VALUES ('ok', ${cot === "reason" ? giaTri : "'lý do'"}, ${cot === "debt_amount" ? giaTri : "900000"}, 5000000, 10000000, ${cot === "term_hours" ? giaTri : "72"}, ${cot === "grace_hours" ? giaTri : "24"}, ${cot === "self_approved" ? giaTri : "0"}, '${AT}', 's1', '${AT}', 's1')`;
  for (const [cot, giaTri] of [["reason", "'   '"], ["debt_amount", "0"], ["debt_amount", "900000.5"], ["term_hours", "0"], ["term_hours", "8761"], ["grace_hours", "-1"], ["self_approved", "2"]] as const) {
    fails(db, dong(cot, giaTri), /CHECK/);
  }
});

test("0239: bảng chính sách duyệt chỉ thêm; trần là số nguyên dương không quá 10 tỷ, trần mỗi đơn không lớn hơn trần mỗi đối tác, giờ trong khoảng", () => {
  const db = open();
  const them = (id: string, bat: number, tranDon: number | string, tranBen: number | string, gioTra: number, gioAnHan: number, moc = AT) =>
    `INSERT INTO bil_credit_approval_policy (id, enabled, order_ceiling, party_ceiling, term_hours, grace_hours, effective_at, created_at, created_by, updated_at, updated_by)
     VALUES ('${id}', ${bat}, ${tranDon}, ${tranBen}, ${gioTra}, ${gioAnHan}, '${moc}', '${AT}', 's1', '${AT}', 's1')`;
  run(db, them("p1", 1, 5000000, 10000000, 72, 24));
  run(db, them("p2", 0, 5000000, 5000000, 1, 0, "2026-12-18T03:00:00.000Z")); // dòng «tắt»; trần đơn bằng trần đối tác được
  fails(db, them("x1", 1, 10000001, 10000000, 72, 24, "2026-12-19T03:00:00.000Z"), /CHECK/);
  fails(db, them("x2", 1, 0, 10000000, 72, 24, "2026-12-19T03:00:00.000Z"), /CHECK/);
  fails(db, them("x3", 1, 5000000, 10000000001, 72, 24, "2026-12-19T03:00:00.000Z"), /CHECK/);
  fails(db, them("x4", 1, "5000000.5", 10000000, 72, 24, "2026-12-19T03:00:00.000Z"), /CHECK/);
  fails(db, them("x5", 1, 5000000, 10000000, 0, 24, "2026-12-19T03:00:00.000Z"), /CHECK/);
  fails(db, them("x6", 1, 5000000, 10000000, 72, 8761, "2026-12-19T03:00:00.000Z"), /CHECK/);
  fails(db, them("x7", 2, 5000000, 10000000, 72, 24, "2026-12-19T03:00:00.000Z"), /CHECK/);
  fails(db, them("x8", 1, 5000000, 10000000, 72, 24), /UNIQUE/); // hai dòng cùng mốc hiệu lực
  fails(db, "UPDATE bil_credit_approval_policy SET enabled = 0 WHERE id = 'p1'", /bil_append_only/);
  fails(db, "DELETE FROM bil_credit_approval_policy WHERE id = 'p1'", /bil_append_only/);
  assert.equal(get(db, "SELECT COUNT(*) AS n FROM bil_credit_approval_policy")?.n, 2);
});
