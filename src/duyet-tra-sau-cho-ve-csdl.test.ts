// Kiểm migration «duyệt trả sau lúc còn chờ vé» (ADR-0278 Đ2 mục 10, chủ duyệt 2026-12-19) trên SQLite thật: chèn / sửa THẲNG bằng SQL để chứng minh lưới nằm ở cơ sở dữ liệu
// (bài kiểm 12 của ADR). Tên, SĐT ở đây là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const DIR = new URL("../migrations/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const FILE = files.find((f) => f.endsWith("_duyet_tra_sau_cho_ve.sql"));
const XN = "2026-12-19T02:00:00.000Z"; // lúc «Còn vé, xác nhận đơn» = lúc đơn được xác nhận
const AT = "2026-12-19T03:00:00.000Z"; // lúc duyệt
const HAN = "2026-12-21T08:00:00.000Z"; // vé về đủ 20/12 08:00Z + 24 giờ
type Arg = string | number | null;
const run = (db: DatabaseSync, sql: string, ...a: Arg[]) => db.prepare(sql).run(...a);
const get = (db: DatabaseSync, sql: string, ...a: Arg[]) => db.prepare(sql).get(...a) as Record<string, unknown> | undefined;
const fails = (db: DatabaseSync, sql: string, re: RegExp, ...a: Arg[]) => assert.throws(() => run(db, sql, ...a), re, sql);

function open(): DatabaseSync {
  assert.ok(FILE, "chưa có tệp migration …_duyet_tra_sau_cho_ve.sql");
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
function don(db: DatabaseSync, id: string) {
  run(db, `INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, created_at, updated_at, booker_party_id, confirmed_at, payment_term)
    VALUES (?, ?, 's1', 'confirmed', 'Khách Giả', '0900000009', 1000000, 1000000, 1000000, ?, ?, 'dl-1', ?, 'PREPAID')`, id, `TD-${id}`, XN, XN, XN);
}
/** Yêu cầu xác nhận đã khép. `luc` = lúc quyết định; `ticket` = kết quả vé. */
function yeuCau(db: DatabaseSync, orderId: string, luc: string, ticket: "CON_VE" | "HET_VE" = "CON_VE") {
  run(db, `INSERT INTO ord_confirm_request (id, order_id, submitted_at, submitted_by, deadline_at, decided_at, decided_by, outcome, ticket, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, 's1', ?, ?, 's1', 'XAC_NHAN', ?, ?, 's1', ?, 's1')`, `yc-${orderId}-${luc}`, orderId, XN, luc, luc, ticket, XN, luc);
}
const DUYET = (cho: 0 | 1) => `INSERT INTO ord_credit_approval (order_id, reason, debt_amount, order_ceiling, party_ceiling, term_hours, grace_hours, self_approved, awaiting_tickets, created_at, created_by, updated_at, updated_by)
  VALUES (?, 'đối tác quen, chờ vé Vinpearl', 900000, 10000000, 10000000, 24, 0, 0, ${cho}, ?, 's1', ?, 's1')`;
const SANG_TRA_SAU_TRONG = "UPDATE orders SET payment_term = 'CREDIT', credit_due_at = NULL, credit_grace_until = NULL, credit_due_date = NULL WHERE id = ?";
const CHUP = "UPDATE orders SET credit_due_at = ?, credit_grace_until = ?, credit_due_date = ? WHERE id = ?";

test("cột cờ: dòng duyệt cũ mặc định 0; cờ chỉ nhận 0 hoặc 1", () => {
  const db = open();
  don(db, "d0");
  run(db, `INSERT INTO ord_credit_approval (order_id, reason, debt_amount, order_ceiling, party_ceiling, term_hours, grace_hours, self_approved, created_at, created_by, updated_at, updated_by)
    VALUES ('d0', 'cũ', 900000, 10000000, 10000000, 24, 0, 0, ?, 's1', ?, 's1')`, AT, AT);
  assert.equal(get(db, "SELECT awaiting_tickets FROM ord_credit_approval WHERE order_id = 'd0'")?.awaiting_tickets, 0);
  don(db, "d2");
  yeuCau(db, "d2", XN);
  fails(db, DUYET(1).replace(", 1, ?, 's1'", ", 2, ?, 's1'"), /CHECK/, "d2", AT, AT);
});

test("dòng duyệt mang cờ chỉ chèn được khi đơn có «Còn vé» khép đúng lúc đơn được xác nhận", () => {
  const db = open();
  don(db, "khong");
  fails(db, DUYET(1), /credit_approval_waiting/, "khong", AT, AT);
  don(db, "het");
  yeuCau(db, "het", XN, "HET_VE");
  fails(db, DUYET(1), /credit_approval_waiting/, "het", AT, AT);
  don(db, "cu"); // «Còn vé» của một lần xác nhận cũ (đơn đã rút xác nhận rồi xác nhận lại lúc khác)
  yeuCau(db, "cu", "2026-12-18T02:00:00.000Z");
  fails(db, DUYET(1), /credit_approval_waiting/, "cu", AT, AT);
  don(db, "dung");
  yeuCau(db, "dung", XN);
  run(db, DUYET(1), "dung", AT, AT);
  // Dòng không mang cờ: không đòi «Còn vé» (đường của ADR-0273 giữ nguyên).
  don(db, "thuong");
  run(db, DUYET(0), "thuong", AT, AT);
});

test("đổi sang Trả sau để trống hạn chỉ qua khi dòng duyệt mang cờ; không cờ thì vẫn đòi đủ hai mốc", () => {
  const db = open();
  don(db, "thuong");
  run(db, DUYET(0), "thuong", AT, AT);
  fails(db, SANG_TRA_SAU_TRONG, /payment_term_locked/, "thuong");
  don(db, "cho");
  yeuCau(db, "cho", XN);
  run(db, DUYET(1), "cho", AT, AT);
  run(db, SANG_TRA_SAU_TRONG, "cho");
  assert.deepEqual({ ...get(db, "SELECT payment_term, credit_due_at, credit_grace_until, credit_due_date, credit_basis FROM orders WHERE id = 'cho'") },
    { payment_term: "CREDIT", credit_due_at: null, credit_grace_until: null, credit_due_date: null, credit_basis: null });
  // Đơn mang cờ vẫn chụp được hạn ngay trong câu đổi (vé vừa về đủ giữa lúc đọc và lúc ghi): không bắt buộc để trống.
  don(db, "cho2");
  yeuCau(db, "cho2", XN);
  run(db, DUYET(1), "cho2", AT, AT);
  run(db, "UPDATE orders SET payment_term = 'CREDIT', credit_due_at = ?, credit_grace_until = ?, credit_due_date = '2026-12-21' WHERE id = 'cho2'", HAN, HAN);
  // Chỉ một trong hai mốc ⇒ bị huỷ (lưới nào bắn trước cũng được: cả hai đều chặn).
  don(db, "le");
  yeuCau(db, "le", XN);
  run(db, DUYET(1), "le", AT, AT);
  fails(db, "UPDATE orders SET payment_term = 'CREDIT', credit_due_at = ?, credit_grace_until = NULL WHERE id = 'le'", /payment_term_locked|credit_due_on_tickets/, HAN);
});

test("câu chụp hạn: không sớm hơn lúc duyệt + số giờ trả, ân hạn đúng số giờ đã chụp, đơn đang đã xác nhận", () => {
  const db = open();
  don(db, "d");
  yeuCau(db, "d", XN);
  run(db, DUYET(1), "d", AT, AT);
  run(db, SANG_TRA_SAU_TRONG, "d");
  fails(db, CHUP, /credit_due_on_tickets/, "2026-12-20T02:59:59.999Z", "2026-12-20T02:59:59.999Z", "2026-12-20", "d"); // sớm hơn lúc duyệt + 24 giờ
  fails(db, CHUP, /credit_due_on_tickets/, HAN, "2026-12-21T09:00:00.000Z", "2026-12-21", "d"); // ân hạn 1 giờ, dòng duyệt chụp 0
  fails(db, CHUP, /credit_due_on_tickets/, HAN, null, "2026-12-21", "d"); // thiếu một mốc
  run(db, CHUP, "2026-12-20T03:00:00.000Z", "2026-12-20T03:00:00.000Z", "2026-12-20", "d"); // đúng biên: lúc duyệt + 24 giờ
  // Đã có hạn: luật «chỉ lùi về sau» của 0143 tiếp quản (chụp lại sớm hơn bị huỷ).
  fails(db, CHUP, /credit_due_forward_only|forward/, "2026-12-20T02:00:00.000Z", "2026-12-20T02:00:00.000Z", "2026-12-20", "d");
});
