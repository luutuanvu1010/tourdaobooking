// Kiểm migration *_thung_rac_don.sql (ADR-0238 Đ1; phần giữ nguyên của ADR-0164 Đ2–Đ4; ADR-0165 Đ3 — kế hoạch 2026-12-01 Phần 1, Task 2): THÙNG RÁC CỦA ĐƠN ở lớp CSDL.
// Bảng riêng `ord_order_trash` (không thêm cột vào `orders`), view `v_ord_order_trash`, cột `is_trashed` của `v_ord_order_flag`, trigger chặn ghi vào đơn đã xoá.
// Dựng schema THẬT từ MỌI migrations/*.sql bằng node:sqlite, chèn / sửa THẲNG bằng SQL: chứng minh chặn nằm ở CSDL. Mỗi ca CHẶN có ca «sinh đôi» ĐƯỢC (đơn còn sống,
// hoặc sau khi khôi phục) — để lỗi gieo dữ liệu (sức chứa, phạm vi, luật tiền…) không giả làm chặn. Lớp máy chủ (lệnh Xoá / Khôi phục, 410) ở Task 3.
// Tên khách ở đây là tên GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { registeredSql } from "./shared/sql-registry.ts";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts — hàm gieo DÙNG CHUNG mốc giờ hẹn (ADR-0051, 0043: suất khách đòi chặng có mốc)
import { gieoMocXep } from "../tests/audit/gieo-vc.mjs";
import * as esbuild from "esbuild";

const DIR = new URL("../migrations/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const MATCHES = files.filter((f) => f.endsWith("_thung_rac_don.sql"));

type Db = DatabaseSync;
function openDb(): Db {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const f of files) db.exec(readFileSync(new URL(f, DIR), "utf8"));
  return db;
}
const AT = "2026-11-30T03:00:00.000Z";
const AT2 = "2026-12-01T03:00:00.000Z";
const DAY = "2026-12-05";
const LOC = "a941dd7d-faab-4098-9ab9-1df7fa6dd551"; // "Bến tàu du lịch Nha Trang" (0010)
const POLICY = "d53b6dd9-60e2-4644-8e63-9ca7dcff35d0"; // dòng chính sách gieo của 0041
const H = 3_600_000;
const ms = (hhmm: string) => Date.parse(`${DAY}T${hhmm}:00.000+07:00`);
const iso = (m: number) => new Date(m).toISOString();
const DA_XOA = /da_xoa:/;

let n = 0;
const nid = (p: string) => `${p}-${++n}`;
const run = (db: Db, sql: string, ...a: (string | number | null)[]) => db.prepare(sql).run(...a);
const one = <T>(db: Db, sql: string, ...a: (string | number | null)[]) => db.prepare(sql).get(...a) as T;
const chan = (fn: () => unknown, msg: string) => assert.throws(fn, DA_XOA, msg);

/**
 * Bảng.cột trỏ đơn KHÔNG có trigger `<bảng>_khong_ghi_don_da_xoa` — mỗi mục một lý do. Luật: miễn khi và chỉ khi một lệnh ADR-0164 Đ4 / ADR-0165 Đ3 cho chạy tiếp
 * (nhật ký; chính lệnh Xoá / Khôi phục; nộp, quyết toán, hoàn khách, đảo, điều chỉnh, xác nhận công ty đã nhận, phân định, các lệnh cọc) THẬT SỰ chèn vào bảng đó.
 * Thêm mục = quyết định có chủ đích; mục không còn bảng.cột thật ⇒ đỏ («miễn thừa»).
 */
const MIEN_CHAN_DON_DA_XOA: Record<string, string> = {
  "audit_log.order_id": "nhật ký — mọi lệnh được phép trên đơn đã xoá (chính lệnh Xoá / Khôi phục, lệnh sổ tiền) vẫn ghi nhật ký vào đơn (ADR-0164 Đ4 «miễn cho nhật ký»)",
  "ord_purge_ticket.order_id": "vé của lệnh Xoá hẳn (ADR-0288 Đ6) — CHỈ cấp được cho đơn đang ở Thùng rác (trigger ord_purge_ticket_only_trashed)",
  "ord_purge_log.order_id": "sổ xoá của lệnh Xoá hẳn (ADR-0288 Đ4) — chỉ ghi được khi đơn đang có vé xoá (trigger ord_purge_log_needs_ticket)",
  "ord_order_trash.order_id": "chính lệnh Xoá / Khôi phục (ADR-0164 Đ4); dòng mở thứ hai cho cùng đơn bị chỉ mục duy nhất một phần chặn",
  "bil_adjustment_request.order_id": "lệnh điều chỉnh công nợ cần duyệt (ADR-0115) — ADR-0165 Đ3 «điều chỉnh» cho chạy tiếp",
  "bil_agent_remittance.order_id": "lệnh nộp (khoản nộp đại lý, ADR-0182 phần B) — ADR-0165 Đ3 «nộp» cho chạy tiếp",
  "bil_attribution.order_id": "lệnh phân định trách nhiệm (ADR-0116) — ADR-0165 Đ3 «phân định» cho chạy tiếp",
  "bil_debt_line.order_id": "dòng nợ của phiếu sổ (quyết toán, hoàn, đảo, phân định) — ADR-0165 Đ3; sổ không bị lọc, không bị chặn (HC 4.2)",
  "bil_posting.order_id":
    "phiếu sổ của quyết toán, xác nhận công ty đã nhận, bên kia đã nhận, hoàn, đảo, điều chỉnh, phân định — ADR-0165 Đ3; phiếu Đã giao / Hoàn thành vẫn bị chặn vì đi cùng lô với câu UPDATE orders (trigger orders_trash_frozen_update)",
  "bil_deposit_approval.order_id": "các lệnh cọc của chính đơn (duyệt hoàn, duyệt chuyển, huỷ duyệt — ADR-0089) — ADR-0165 Đ3 «cọc»; chiều ĐÍCH target_order_id thì bị chặn",
  "bil_outside_refund.order_id": "hoàn khách ngoài hệ thống: ghi, xác nhận, từ chối (ADR-0089) — ADR-0165 Đ3 «hoàn khách», «cọc»",
  // Phán quyết của người điều phối 2026-12-01 (Task 2, mục 2): hai bảng kiểm soát sổ trên tiền ĐÃ CÓ, không phải khoản thu mới của khách.
  "bil_accounting_entry.order_id":
    "đánh dấu / bỏ dấu đã nhập phần mềm kế toán cho tiền đã có của đơn (ADR-0060) — ADR-0165 Đ3 «mọi lệnh sổ tiền vẫn chạy … trừ ghi khoản thu mới của khách», Đ2 «bảng kiểm khoá tháng … không đổi»: chặn thì kẹt khoá tháng vì một đơn Toàn quyền đã xoá",
  "bil_soat_tu_ghi.order_id":
    "Kế toán soát dòng tiền tự ghi trên đơn mình lập (ADR-0187 Đ3) — kiểm soát sổ trên tiền đã có, không phải khoản thu mới; ADR-0165 Đ2 «khoản chờ xác nhận … giữ nguyên»",
};

/** Cột trỏ đơn: `order_id`, `target_order_id` và mọi cột `*_order_id` sau này. */
const LA_COT_TRO_DON = /(^|_)order_id$/;

// ---- gieo ---------------------------------------------------------------------------------------------------------------------------------------------
function hoSo(db: Db, kind: "PERSON" | "ORGANIZATION", ten: string): string {
  const id = nid("p");
  run(db, "INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)", id, kind, ten, AT, AT);
  if (kind === "PERSON") run(db, "INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, ?, ?, ?)", id, ten, AT, AT);
  return id;
}
const congTyChu = (db: Db) => one<{ party_id: string }>(db, "SELECT party_id FROM v_pty_owner_company").party_id;
function nhanVien(db: Db): { id: string; party: string } {
  const id = nid("s");
  const party = hoSo(db, "PERSON", "Nhân viên");
  run(db, "INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES (?, '', ?, 'x', 'sales', 1, ?, ?)", id, `09${String(n).padStart(8, "0")}`, AT, party);
  return { id, party };
}
/** Đơn NHÁP trơn (không dịch vụ). */
function donNhap(db: Db): string {
  const id = nid("o");
  run(db, "INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, created_at, updated_at) VALUES (?, ?, ?, 'draft', 'Khách Giả', '0900000009', ?, ?)",
    id, `TD-${id}`, nhanVien(db).id, AT, AT);
  return id;
}
/** Đơn ĐÃ XÁC NHẬN (chèn thẳng trạng thái — sổ tiền không cần dịch vụ; trigger xác nhận chỉ canh UPDATE). */
function donXacNhanTho(db: Db, staffId: string): string {
  const id = nid("o");
  run(db, `INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, created_at, updated_at, confirmed_at)
    VALUES (?, ?, ?, 'confirmed', 'Khách Giả', '0900000009', 1000000, 1000000, 1000000, ?, ?, ?)`, id, `TD-${id}`, staffId, AT, AT, AT);
  return id;
}
interface Don { id: string; svc: string; legs: string[]; khach: string[] }
/** Đơn đã xác nhận có dịch vụ, hai chặng MỞ và hai hành khách (khuôn src/migrations-chuyen-xe.test.ts). */
function donCoChang(db: Db): Don {
  const id = nid("o");
  run(db, "INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, created_at, updated_at) VALUES (?, ?, ?, 'draft', 'Khách Giả', '0900000009', ?, ?)",
    id, `TD-${id}`, nhanVien(db).id, AT, AT);
  const svc = nid("sv");
  run(db, "INSERT INTO order_service (id, order_id, sort_order, catalog_code, name, unit, pax_adult, depart_date) VALUES (?, ?, 0, 'ZH1', 'Tour', 'perPax', 2, ?)", svc, id, DAY);
  const legs: string[] = [];
  for (const huong of ["OUT", "RETURN"]) {
    const l = nid("leg");
    run(db, `INSERT INTO ord_transfer_leg (id, order_id, order_service_id, direction, pickup_date, pickup_time, pickup_location_id, pickup_place, dropoff_location_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, '07:00', NULL, 'Khách sạn A', ?, ?, ?)`, l, id, svc, huong, DAY, LOC, AT, AT);
    legs.push(l);
  }
  const khach: string[] = [];
  for (let i = 0; i < 2; i++) {
    const k = nid("pax");
    run(db, "INSERT INTO ord_passenger (id, order_id, full_name, birth_year, person_key, created_at, updated_at) VALUES (?, ?, 'Khách Giả', 1990, ?, ?, ?)", k, id, k, AT, AT);
    khach.push(k);
  }
  run(db, "UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ? WHERE id = ?", AT, AT, id);
  return { id, svc, legs, khach };
}

/** Đưa đơn vào Thùng rác (dòng mở). Trả id dòng. */
function thungRac(db: Db, orderId: string, id = nid("tr")): string {
  run(db, `INSERT INTO ord_order_trash (id, order_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, 'nguoi-xoa', 'Đơn thử nhập trùng', ?, 'nguoi-xoa', ?, 'nguoi-xoa')`, id, orderId, AT, AT, AT);
  return id;
}
/** Khôi phục dòng Thùng rác (đặt ba cột khôi phục từ NULL, một lần). */
const khoiPhuc = (db: Db, trashId: string) =>
  run(db, `UPDATE ord_order_trash SET restored_at = ?, restored_by = 'toan-quyen', restore_reason = 'Xoá nhầm, lấy lại', updated_at = ?, updated_by = 'toan-quyen'
    WHERE id = ? AND restored_at IS NULL`, AT2, AT2, trashId);

// ---- vận chuyển (khuôn src/migrations-chuyen-xe.test.ts) ---------------------------------------------------------------------------------------------
interface Chuyen { id: string; di: string; tra: string }
function chuyenChuan(db: Db): Chuyen {
  const chu = congTyChu(db);
  const xe = nid("xe");
  const bien = `79B${String(n).padStart(5, "0")}`;
  run(db, `INSERT INTO vc_vehicle (id, plate_number, plate_key, chassis_number, chassis_key, name, model_year, passenger_capacity, owner_party_id, status, valid_from_date,
     created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'Xe thử', 2020, 15, ?, 'active', '2026-09-01', ?, ?)`, xe, bien, bien, `KHUNG${n}`, `KHUNG${n}`, chu, AT, AT);
  const id = nid("tr");
  const tu = ms("07:00");
  run(db, `INSERT INTO vc_trip (id, code, vehicle_id, carrier_party_id, service_date, planned_start_ms, planned_end_ms, earliest_start_ms, rest_minutes_snapshot, rented, last_cmd_id,
     created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 30, 0, ?, ?, ?)`, id, `CX-${id}`, xe, chu, DAY, tu, tu + 2 * H, tu, randomUUID(), AT, AT);
  run(db, "INSERT INTO vc_trip_driver (id, trip_id, driver_party_id, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)", nid("dr"), id, hoSo(db, "PERSON", "Tài xế"), AT, AT, AT);
  const diem = (kind: string, seq: number, loc: string | null, text: string | null, key: string) => {
    const s = nid("st");
    run(db, "INSERT INTO vc_trip_stop (id, trip_id, seq, kind, location_id, place_text, place_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", s, id, seq, kind, loc, text, key, AT, AT);
    return s;
  };
  return { id, di: diem("PICKUP", 1, null, "Khách sạn A", `T:${"a".repeat(64)}`), tra: diem("DROPOFF", 2, LOC, null, `L:${LOC}`) };
}
/** Một suất khách (mốc XEP gieo TRƯỚC qua hàm dùng chung — gieo mốc cho chặng của đơn đã xoá phải làm trước khi xoá). */
function suat(db: Db, c: Chuyen, leg: string, key: string): string {
  const id = nid("al");
  gieoMocXep(db, leg, { ngay: DAY });
  run(db, `INSERT INTO vc_trip_allocation (id, trip_id, kind, leg_id, passenger_key, board_stop_id, alight_stop_id, status, valid_from_at, created_at, updated_at)
     VALUES (?, ?, 'PASSENGER', ?, ?, ?, ?, 'WAITING', ?, ?, ?)`, id, c.id, leg, key, c.di, c.tra, AT, AT, AT);
  return id;
}
/** Lô xuất bến đúng thứ tự (cổng → sự kiện DEPARTED → bản chụp ĐẠT → RUNNING). Trả id bản chụp. */
function xuatBen(db: Db, trip: string): string {
  const cmd = randomUUID();
  const luc = iso(ms("07:00"));
  db.exec("BEGIN");
  run(db, "UPDATE vc_trip SET version = version + 1, last_cmd_id = ?, updated_at = ? WHERE id = ?", cmd, AT, trip);
  run(db, `INSERT INTO vc_trip_event (id, trip_id, related_trip_id, kind, request_id, decided_mode, occurred_at, occurred_ms, occurred_source, policy_id, created_at, updated_at)
     VALUES (?, ?, NULL, 'DEPARTED', ?, 'NGUOI', ?, ?, 'MAY_CHU', NULL, ?, ?)`, cmd, trip, randomUUID(), luc, Date.parse(luc), luc, luc);
  const t = one<{ vehicle_id: string; carrier_party_id: string }>(db, "SELECT vehicle_id, carrier_party_id FROM vc_trip WHERE id = ?", trip);
  const lai = one<{ d: string }>(db, "SELECT driver_party_id d FROM vc_trip_driver WHERE trip_id = ? AND valid_to_at IS NULL", trip);
  const ck = nid("ck");
  run(db, `INSERT INTO vc_trip_departure_check (id, trip_id, cmd_id, policy_id, ket_qua, vehicle_id, plate_number, passenger_capacity, owner_party_id, driver_party_id,
     rest_minutes_used, checked_at, created_at, updated_at) VALUES (?, ?, ?, ?, 'DAT', ?, '79B-000.00', 15, ?, ?, 30, ?, ?, ?)`,
    ck, trip, cmd, POLICY, t.vehicle_id, t.carrier_party_id, lai.d, AT, AT, AT);
  run(db, "UPDATE vc_trip SET status = 'RUNNING', departed_at = ?, departed_ms = ?, updated_at = ? WHERE id = ? AND last_cmd_id = ?", luc, Date.parse(luc), luc, trip, cmd);
  db.exec("COMMIT");
  return ck;
}

// ---- tiền (khuôn src/migrations-billing.test.ts) ------------------------------------------------------------------------------------------------------
function khoanThu(db: Db, r: { order: string; amount: number; kind?: "CUSTOMER_PAYMENT" | "CUSTOMER_REFUND"; collector: string; reverses?: string }): string {
  const id = nid("r");
  const owner = congTyChu(db);
  const refund = r.kind === "CUSTOMER_REFUND";
  run(db, `INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code,
    occurred_date, reverses_id, note, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, 'CASH', ?, 'PREPAID', '2026-11-30', NULL, NULL, ?, 's-thu', ?, 's-thu')`,
    id, r.order, r.kind ?? "CUSTOMER_PAYMENT", r.amount, refund ? owner : r.collector, refund ? "COMPANY" : "STAFF", owner, AT, AT);
  return id;
}
/** Dòng ĐẢO đúng khuôn câu `receipt_reversal` (src/modules/billing/repository.ts): chép nguyên dòng gốc, đặt `reverses_id`. */
function dongDao(db: Db, gocId: string): string {
  const id = nid("rv");
  run(db, `INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code,
    occurred_date, reverses_id, note, created_at, created_by, updated_at, updated_by)
    SELECT ?, g.order_id, g.kind_code, g.amount, g.collector_party_id, g.collector_role_code, g.method_code, g.collected_for_party_id, g.stage_code, '2026-11-30', g.id,
      'Đảo dòng nhập sai', ?, 's-thu', ?, 's-thu' FROM bil_payment_receipt g WHERE g.id = ?`, id, AT, AT, gocId);
  return id;
}

// =========================================================================================================================================================
test("đúng MỘT tệp *_thung_rac_don.sql, số 0196; bảng, chỉ mục duy nhất một phần, view, trigger đúng tên", () => {
  assert.deepEqual(MATCHES, ["0196_thung_rac_don.sql"]);
  const db = openDb();
  const ten = (type: string) => (db.prepare("SELECT name FROM sqlite_master WHERE type = ? ORDER BY name").all(type) as { name: string }[]).map((r) => r.name);
  assert.ok(ten("table").includes("ord_order_trash"));
  assert.ok(ten("view").includes("v_ord_order_trash"));
  const ix = one<{ sql: string }>(db, "SELECT sql FROM sqlite_master WHERE type = 'index' AND tbl_name = 'ord_order_trash' AND sql LIKE '%UNIQUE%'");
  assert.match(ix.sql, /WHERE\s+restored_at\s+IS\s+NULL/i);
  for (const t of ["ord_order_trash_no_delete", "ord_order_trash_restore_once", "orders_trash_frozen_update", "orders_trash_frozen_booker", "vc_trip_allocation_khong_ghi_don_da_xoa",
    "vc_trip_manifest_khong_ghi_don_da_xoa", "vc_leg_appt_ack_khong_ghi_don_da_xoa", "fbk_ticket_khong_ghi_don_da_xoa"]) assert.ok(ten("trigger").includes(t), `thiếu trigger ${t}`);
  // Hàng rào ADR-0127: trigger của feedback chỉ đọc view v_ord_order_state (một trong ba view được phép), không đọc v_ord_order_trash.
  const fbk = one<{ sql: string }>(db, "SELECT sql FROM sqlite_master WHERE name = 'fbk_ticket_khong_ghi_don_da_xoa'").sql.replace(/'[^']*'/g, "''");
  assert.deepEqual([...new Set([...fbk.matchAll(/\bv_ord_\w+/g)].map((m) => m[0]))], ["v_ord_order_state"]);
  // Không lách: không trigger nào của 0196 chứa CASE (bẫy bộ đọc của D1).
  const sql = readFileSync(new URL("0196_thung_rac_don.sql", DIR), "utf8");
  assert.doesNotMatch(sql.replace(/--.*$/gm, ""), /\bCASE\b/i);
});

test("mọi bảng có cột trỏ đơn đều có trigger chặn ghi hoặc nằm trong danh sách miễn có lý do", () => {
  const db = openDb();
  const bang = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as { name: string }[]).map((r) => r.name);
  const cot: string[] = [];
  for (const b of bang) for (const c of db.prepare(`PRAGMA table_info(${b})`).all() as { name: string }[]) if (LA_COT_TRO_DON.test(c.name)) cot.push(`${b}.${c.name}`);
  assert.ok(cot.length >= 30, `chống bài rỗng: phải có ≥ 30 cột trỏ đơn, thấy ${cot.length}`);
  const trig = new Map((db.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'trigger'").all() as { name: string; sql: string }[]).map((t) => [t.name, t.sql]));
  const thieu: string[] = [];
  for (const k of cot) {
    if (k in MIEN_CHAN_DON_DA_XOA) continue;
    const [b, c] = k.split(".") as [string, string];
    const sql = trig.get(`${b}_khong_ghi_don_da_xoa`);
    if (!sql) {
      thieu.push(`${k}: thiếu trigger ${b}_khong_ghi_don_da_xoa`);
      continue;
    }
    const than = sql.replace(/'[^']*'/g, "''");
    if (!new RegExp(`BEFORE\\s+INSERT\\s+ON\\s+${b}\\b`, "i").test(sql)) thieu.push(`${k}: trigger phải là BEFORE INSERT ON ${b}`);
    if (!new RegExp(`\\bNEW\\.${c}\\b`).test(than)) thieu.push(`${k}: thân trigger không xét NEW.${c}`);
    // v_ord_order_trash, hoặc cột is_trashed của view công bố mà module đó ĐƯỢC đọc (feedback: v_ord_order_state — hàng rào ADR-0127).
    if (!/\bv_ord_order_trash\b/.test(than) && !/\bis_trashed\s*=\s*1\b/.test(than)) thieu.push(`${k}: thân trigger phải đọc v_ord_order_trash hoặc cột is_trashed`);
    if (!/RAISE\s*\(\s*ABORT\s*,\s*'da_xoa: /.test(sql)) thieu.push(`${k}: lời báo phải mở đầu bằng 'da_xoa: '`);
  }
  assert.deepEqual(thieu, [], "bảng có cột trỏ đơn phải có trigger <bảng>_khong_ghi_don_da_xoa (ADR-0164 Đ4) hoặc vào MIEN_CHAN_DON_DA_XOA kèm lý do");
  const thua = Object.keys(MIEN_CHAN_DON_DA_XOA).filter((k) => !cot.includes(k));
  assert.deepEqual(thua, [], "miễn thừa — mục miễn không còn bảng.cột thật");
  for (const [k, ly] of Object.entries(MIEN_CHAN_DON_DA_XOA)) assert.ok(ly.trim().length >= 30, `${k}: lý do miễn quá ngắn`);
});

test("đơn trong Thùng rác: chèn order_service, UPDATE orders → da_xoa; đơn còn sống → được; sau khi khôi phục → được lại", () => {
  const db = openDb();
  const song = donNhap(db);
  const xoa = donNhap(db);
  const tr = thungRac(db, xoa);
  const chenDv = (o: string) =>
    run(db, "INSERT INTO order_service (id, order_id, sort_order, name, unit, pax_adult, depart_date) VALUES (?, ?, 0, 'Tour', 'perPax', 1, ?)", nid("sv"), o, DAY);
  chenDv(song);
  chan(() => chenDv(xoa), "chèn order_service vào đơn đã xoá");
  assert.equal(run(db, "UPDATE orders SET payment_note = 'x' WHERE id = ?", song).changes, 1);
  chan(() => run(db, "UPDATE orders SET payment_note = 'x' WHERE id = ?", xoa), "UPDATE orders của đơn đã xoá");
  assert.equal(one<{ is_trashed: number }>(db, "SELECT is_trashed FROM v_ord_order_flag WHERE id = ?", xoa).is_trashed, 1);
  assert.deepEqual(db.prepare("SELECT order_id FROM v_ord_order_trash").all().map((r) => ({ ...(r as object) })), [{ order_id: xoa }]);
  assert.equal(khoiPhuc(db, tr).changes, 1);
  assert.equal(run(db, "UPDATE orders SET payment_note = 'x' WHERE id = ?", xoa).changes, 1);
  chenDv(xoa);
  assert.equal(one<{ is_trashed: number }>(db, "SELECT is_trashed FROM v_ord_order_flag WHERE id = ?", xoa).is_trashed, 0);
  assert.deepEqual(db.prepare("SELECT order_id FROM v_ord_order_trash").all(), []);
});

/** Cột của `orders` LỌT khoá Thùng rác: đổi riêng cột đó (kèm hình gộp hồ sơ: đổi bên đặt + giờ sửa) trên đơn đã xoá mà không bị `da_xoa:` — tức cột vắng khỏi
 * `UPDATE OF` của orders_trash_frozen_update. Khuôn `cotLotKhoa`. */
function cotLotThungRac(db: Db, orderId: string, benMoi: string): string[] {
  // Đo RIÊNG trigger Thùng rác: gỡ mọi trigger khác của orders trong CSDL thử (khoá tiền 0081, khoá Đã giao… báo lỗi riêng).
  for (const t of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'orders' AND name NOT LIKE 'orders\\_trash\\_frozen\\_%' ESCAPE '\\'").all() as { name: string }[]) {
    db.exec(`DROP TRIGGER "${t.name}"`);
  }
  const cols = (db.prepare("PRAGMA table_info(orders)").all() as { name: string }[]).map((c) => c.name);
  const lot: string[] = [];
  for (const c of cols.filter((x) => !["booker_party_id", "updated_at"].includes(x))) {
    db.exec("SAVEPOINT thu");
    try {
      // Giá trị KHÁC giá trị cũ, bất kể kiểu (trigger BEFORE chạy trước kiểm ràng buộc, nên CHECK/NOT NULL không che được lời báo của trigger).
      run(db, `UPDATE orders SET booker_party_id = ?, updated_at = ?, ${c} = CASE WHEN ${c} IS NULL THEN 'z' ELSE NULL END WHERE id = ?`, benMoi, AT2, orderId);
      lot.push(c);
    } catch (e) {
      if (!DA_XOA.test(String(e))) lot.push(`${c} (lỗi khác: ${String(e).slice(0, 80)})`);
    } finally {
      db.exec("ROLLBACK TO thu");
      db.exec("RELEASE thu");
    }
  }
  return lot;
}

test("orders_trash_frozen_update: chỉ hình gộp hồ sơ (đổi bên đặt + giờ sửa) đi qua; đổi thêm BẤT KỲ cột nào khác → da_xoa; chỉ đẩy giờ sửa / bên đặt giữ nguyên → da_xoa", () => {
  const db = openDb();
  const a = hoSo(db, "PERSON", "Bên đặt A");
  const b = hoSo(db, "PERSON", "Bên đặt B");
  const xoa = donNhap(db);
  run(db, "UPDATE orders SET booker_party_id = ? WHERE id = ?", a, xoa);
  thungRac(db, xoa);
  chan(() => run(db, "UPDATE orders SET updated_at = ? WHERE id = ?", AT2, xoa), "chỉ đẩy giờ sửa (câu khoá lạc quan của lô sửa bảng con) phải bị chặn");
  chan(() => run(db, "UPDATE orders SET booker_party_id = booker_party_id, updated_at = ? WHERE id = ?", AT2, xoa), "bên đặt giữ nguyên + giờ sửa phải bị chặn");
  chan(() => run(db, "UPDATE orders SET booker_party_id = NULL, updated_at = ? WHERE id = ?", AT2, xoa), "bỏ bên đặt (NULL) không phải gộp hồ sơ");
  db.exec("SAVEPOINT gop");
  assert.equal(run(db, "UPDATE orders SET booker_party_id = ?, updated_at = ? WHERE id = ?", b, AT2, xoa).changes, 1, "hình gộp hồ sơ đi qua");
  db.exec("ROLLBACK TO gop");
  db.exec("RELEASE gop");
  assert.deepEqual(cotLotThungRac(db, xoa, b), [], "cột lọt khoá Thùng rác — thêm cột vào orders thì PHẢI tạo lại trigger orders_trash_frozen_update liệt kê cột đó");
  // Tự kiểm bộ bắt: thêm tạm một cột (không đổi trigger) → phải báo đúng cột đó lọt.
  db.exec("ALTER TABLE orders ADD COLUMN cot_them_sau TEXT");
  assert.deepEqual(cotLotThungRac(db, xoa, b), ["cot_them_sau"]);
});

test("tiền: khoản thu MỚI của khách vào đơn trong Thùng rác → da_xoa; trả lại khách, dòng đảo khoản thu có sẵn → được (ADR-0165 Đ3)", () => {
  const db = openDb();
  const nv = nhanVien(db);
  const thu = (o: string) => ({ p0: khoanThu(db, { order: o, amount: 300_000, collector: nv.party }), p1: khoanThu(db, { order: o, amount: 500_000, collector: nv.party }) });
  // Sinh đôi trên đơn còn sống: cùng ba câu đều được (gieo đúng luật tiền).
  const song = donXacNhanTho(db, nv.id);
  const s = thu(song);
  khoanThu(db, { order: song, amount: 100_000, kind: "CUSTOMER_REFUND", collector: nv.party });
  dongDao(db, s.p0);
  khoanThu(db, { order: song, amount: 50_000, collector: nv.party });
  // Đơn có tiền đưa vào Thùng rác (Toàn quyền — ADR-0238 Đ4).
  const xoa = donXacNhanTho(db, nv.id);
  const x = thu(xoa);
  const tr = thungRac(db, xoa);
  chan(() => khoanThu(db, { order: xoa, amount: 50_000, collector: nv.party }), "khoản thu mới của khách vào đơn đã xoá");
  khoanThu(db, { order: xoa, amount: 100_000, kind: "CUSTOMER_REFUND", collector: nv.party });
  dongDao(db, x.p0);
  assert.equal(one<{ n: number }>(db, "SELECT count(*) n FROM bil_payment_receipt WHERE order_id = ?", xoa).n, 4);
  khoiPhuc(db, tr);
  khoanThu(db, { order: xoa, amount: 50_000, collector: nv.party });
});

test("vận chuyển (trỏ đơn gián tiếp): suất khách, bản chốt, mốc giờ hẹn cho chặng của đơn trong Thùng rác → da_xoa; đơn còn sống / sau khôi phục → được", () => {
  const db = openDb();
  const c = chuyenChuan(db);
  const song = donCoChang(db);
  const xoa = donCoChang(db);
  // Gieo TRƯỚC khi xoá: một suất của mỗi đơn (để thử bản chốt sau xuất bến) — kèm mốc XEP của chặng đi, nên câu chèn suất sau đo đúng trigger suất.
  const alSong = suat(db, c, song.legs[0]!, song.khach[0]!);
  const alXoa = suat(db, c, xoa.legs[0]!, xoa.khach[0]!);
  const tr1 = thungRac(db, xoa.id);
  assert.equal(one<{ f: number }>(db, "SELECT f.is_trashed f FROM v_ord_leg_key k JOIN v_ord_order_flag f ON f.id = k.order_id WHERE k.id = ?", xoa.legs[0]!).f, 1);

  // vc_trip_allocation (kind PASSENGER) — chuyến còn PLANNED.
  const chenSuat = (leg: string, key: string) =>
    run(db, `INSERT INTO vc_trip_allocation (id, trip_id, kind, leg_id, passenger_key, board_stop_id, alight_stop_id, status, valid_from_at, created_at, updated_at)
       VALUES (?, ?, 'PASSENGER', ?, ?, ?, ?, 'WAITING', ?, ?, ?)`, nid("al"), c.id, leg, key, c.di, c.tra, AT, AT, AT);
  chenSuat(song.legs[0]!, song.khach[1]!);
  chan(() => chenSuat(xoa.legs[0]!, xoa.khach[1]!), "suất khách cho chặng của đơn đã xoá");

  // vc_leg_appt_ack — mốc XEP (lô xếp) cho chặng về chưa có mốc; trigger cũ vc_leg_appt_ack_active bỏ qua XEP nên phải có trigger riêng.
  const mocXep = (leg: string) =>
    run(db, "INSERT INTO vc_leg_appt_ack (id, leg_id, seq, kind, appt_date, appt_time, created_at, updated_at) VALUES (?, ?, 1, 'XEP', ?, '09:00', ?, ?)", nid("moc"), leg, DAY, AT, AT);
  mocXep(song.legs[1]!);
  chan(() => mocXep(xoa.legs[1]!), "mốc giờ hẹn cho chặng của đơn đã xoá");

  // Khôi phục → hai câu trên được lại; rồi xoá lần hai (dòng Thùng rác mới) để thử bản chốt sau xuất bến.
  khoiPhuc(db, tr1);
  chenSuat(xoa.legs[0]!, xoa.khach[1]!);
  mocXep(xoa.legs[1]!);
  const tr2 = thungRac(db, xoa.id);
  const ck = xuatBen(db, c.id);

  // vc_trip_manifest — bản chốt trỏ suất / dòng hành khách của đơn đã xoá.
  const chot = (al: string, row: string) =>
    run(db, `INSERT INTO vc_trip_manifest (id, trip_id, check_id, allocation_id, passenger_row_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`, nid("mf"), c.id, ck, al, row, AT, AT);
  chot(alSong, song.khach[0]!);
  chan(() => chot(alXoa, xoa.khach[0]!), "bản chốt cho khách của đơn đã xoá");
  khoiPhuc(db, tr2);
  chot(alXoa, xoa.khach[0]!);
});

// Hai trigger riêng của bảng Thùng rác báo «thung_rac: …», KHÔNG «da_xoa: …» (Task 8, điểm hoãn m6 từ soát Task 3): router dịch «da_xoa:» thành 410 «Dữ liệu này đã bị xoá» — lỗi lập
// trình trên chính dòng Thùng rác (xoá dòng, khôi phục hai lần) phải lộ ra là lỗi máy chủ, không giả làm «đã xoá».
const THUNG_RAC_LOI = /thung_rac:/;
const chanDong = (fn: () => unknown, msg: string) => assert.throws(fn, (e: unknown) => THUNG_RAC_LOI.test(String(e)) && !DA_XOA.test(String(e)), msg);
test("dòng Thùng rác: dòng mở thứ hai cùng đơn → UNIQUE; DELETE → thung_rac (không da_xoa); khôi phục lần hai / sửa dòng đang mở → thung_rac; khôi phục xong xoá lại được", () => {
  const db = openDb();
  for (const t of ["ord_order_trash_no_delete", "ord_order_trash_restore_once"]) {
    const sql = one<{ sql: string }>(db, "SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = ?", t).sql;
    assert.match(sql, /RAISE\(ABORT, 'thung_rac: /, `${t}: lời báo mở đầu «thung_rac: »`);
    assert.doesNotMatch(sql, /da_xoa:/, `${t}: không dùng tiền tố router dịch thành 410`);
  }
  const o = donNhap(db);
  const tr = thungRac(db, o);
  assert.throws(() => thungRac(db, o), /UNIQUE constraint failed: ord_order_trash\.order_id/);
  chanDong(() => run(db, "DELETE FROM ord_order_trash"), "không xoá dòng Thùng rác");
  chanDong(() => run(db, "UPDATE ord_order_trash SET reason = 'Sửa lý do', updated_at = ? WHERE id = ?", AT2, tr), "dòng đang mở không sửa được (chỉ khôi phục)");
  chanDong(() => run(db, "UPDATE ord_order_trash SET updated_at = ? WHERE id = ?", AT2, tr), "đẩy giờ sửa dòng đang mở");
  assert.equal(khoiPhuc(db, tr).changes, 1);
  chanDong(() => run(db, "UPDATE ord_order_trash SET restored_at = ?, restored_by = 'khac', restore_reason = 'Lần hai', updated_at = ? WHERE id = ?", AT2, AT2, tr), "đặt restored_at lần hai");
  chanDong(() => run(db, "UPDATE ord_order_trash SET restored_at = NULL, restored_by = NULL, restore_reason = NULL WHERE id = ?", tr), "mở lại dòng đã khôi phục");
  chanDong(() => run(db, "DELETE FROM ord_order_trash WHERE id = ?", tr), "không xoá dòng đã khôi phục");
  const tr2 = thungRac(db, o);
  assert.notEqual(tr2, tr);
  assert.equal(one<{ n: number }>(db, "SELECT count(*) n FROM ord_order_trash WHERE order_id = ?", o).n, 2, "lịch sử xoá / khôi phục giữ đủ");
});

test("ord_order_trash_restore_once phủ MỌI cột không thuộc nhóm khôi phục (đổi kèm câu khôi phục → thung_rac); tự kiểm: cột thêm tạm → lọt", () => {
  const db = openDb();
  const o = donNhap(db);
  const tr = thungRac(db, o);
  const lotCot = (): string[] => {
    const cols = (db.prepare("PRAGMA table_info(ord_order_trash)").all() as { name: string }[]).map((c) => c.name);
    const lot: string[] = [];
    for (const c of cols.filter((x) => !["restored_at", "restored_by", "restore_reason", "updated_at", "updated_by"].includes(x))) {
      db.exec("SAVEPOINT thu");
      try {
        run(db, `UPDATE ord_order_trash SET restored_at = ?, restored_by = 'tq', restore_reason = 'Khôi phục thử', updated_at = ?, updated_by = 'tq',
          ${c} = CASE WHEN ${c} IS NULL THEN 'z' ELSE NULL END WHERE id = ?`, AT2, AT2, tr);
        lot.push(c);
      } catch (e) {
        if (!THUNG_RAC_LOI.test(String(e))) lot.push(`${c} (lỗi khác: ${String(e).slice(0, 80)})`);
      } finally {
        db.exec("ROLLBACK TO thu");
        db.exec("RELEASE thu");
      }
    }
    return lot;
  };
  assert.deepEqual(lotCot(), []);
  db.exec("ALTER TABLE ord_order_trash ADD COLUMN cot_them_sau TEXT");
  assert.deepEqual(lotCot(), ["cot_them_sau"]);
});

test("v_ord_order_flag giữ id, is_confirmed, is_cancelled và thêm is_trashed; v_ord_order_state giữ bốn cột cũ và thêm is_trashed (không lọc dòng); v_ord_order_trash chỉ dòng mở", () => {
  const db = openDb();
  assert.deepEqual((db.prepare("PRAGMA table_info(v_ord_order_flag)").all() as { name: string }[]).map((c) => c.name), ["id", "is_confirmed", "is_cancelled", "is_trashed"]);
  assert.deepEqual((db.prepare("PRAGMA table_info(v_ord_order_state)").all() as { name: string }[]).map((c) => c.name), ["id", "status", "delivered_at", "completed_at", "is_trashed"]);
  {
    // ADR-0164 Đ4: view trạng thái KHÔNG lọc — đơn đã xoá vẫn có dòng (lệnh sổ tiền tra đơn qua đây).
    const o = donNhap(db);
    thungRac(db, o);
    assert.deepEqual({ ...(db.prepare("SELECT * FROM v_ord_order_state WHERE id = ?").get(o) as object) }, { id: o, status: "draft", delivered_at: null, completed_at: null, is_trashed: 1 });
  }
  assert.deepEqual((db.prepare("PRAGMA table_info(v_ord_order_trash)").all() as { name: string }[]).map((c) => c.name), ["order_id", "deleted_at"]);
  const o = donNhap(db);
  const tr = thungRac(db, o);
  assert.deepEqual({ ...(db.prepare("SELECT * FROM v_ord_order_flag WHERE id = ?").get(o) as object) }, { id: o, is_confirmed: 0, is_cancelled: 0, is_trashed: 1 });
  khoiPhuc(db, tr);
  assert.deepEqual({ ...(db.prepare("SELECT * FROM v_ord_order_flag WHERE id = ?").get(o) as object) }, { id: o, is_confirmed: 0, is_cancelled: 0, is_trashed: 0 });
});

test("phiếu hỗ trợ gắn đơn trong Thùng rác → da_xoa (trigger đọc v_ord_order_state.is_trashed — hàng rào ADR-0127); đơn còn sống, phiếu không gắn đơn, sau khôi phục → được", () => {
  const db = openDb();
  const song = donNhap(db);
  const xoa = donNhap(db);
  const tr = thungRac(db, xoa);
  let seq = 0;
  const phieu = (o: string | null) =>
    run(db, `INSERT INTO fbk_ticket (id, seq, kind_code, status_code, title, submitter_id, client_request_id, last_activity_at, created_at, updated_at, order_id, order_code)
      VALUES (?, ?, 'QUESTION', 'NEW', 'Hỏi về đơn', 's-gui', ?, ?, ?, ?, ?, ?)`, nid("fb"), ++seq, randomUUID(), AT, AT, AT, o, o === null ? null : `TD-${o}`);
  phieu(song);
  phieu(null);
  chan(() => phieu(xoa), "phiếu hỗ trợ gắn đơn đã xoá");
  khoiPhuc(db, tr);
  phieu(xoa);
});

test("kiểm soát sổ trên tiền đã có vẫn chạy với đơn trong Thùng rác: đánh dấu đã nhập phần mềm kế toán, Kế toán soát dòng tự ghi (phán quyết điều phối, ADR-0165 Đ2–Đ3)", () => {
  const db = openDb();
  const nv = nhanVien(db);
  const kt = nhanVien(db);
  const xoa = donXacNhanTho(db, nv.id);
  run(db, `INSERT INTO audit_log (id, order_id, staff_id, action, target_type, target_id, detail, created_at, tu_ghi_don_minh_lap) VALUES ('au-tu-ghi', ?, ?, 'payment_recorded', 'order', ?, NULL, ?, 1)`,
    xoa, nv.id, xoa, AT);
  thungRac(db, xoa);
  run(db, `INSERT INTO bil_accounting_entry (id, order_id, entered, invoice_number, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 1, 'HD-0001', NULL, ?, ?, ?, ?)`,
    nid("ae"), xoa, AT, kt.id, AT, kt.id);
  run(db, `INSERT INTO bil_accounting_entry (id, order_id, entered, invoice_number, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 0, NULL, 'Nhập nhầm số hoá đơn', ?, ?, ?, ?)`,
    nid("ae"), xoa, AT2, kt.id, AT2, kt.id);
  run(db, `INSERT INTO bil_soat_tu_ghi (audit_id, order_id, soat_boi, soat_luc, created_at, created_by, updated_at, updated_by) VALUES ('au-tu-ghi', ?, ?, ?, ?, ?, ?, ?)`,
    xoa, kt.id, AT, AT, kt.id, AT, kt.id);
  assert.equal(one<{ n: number }>(db, "SELECT count(*) n FROM bil_accounting_entry WHERE order_id = ?", xoa).n, 2);
  assert.equal(one<{ n: number }>(db, "SELECT count(*) n FROM bil_soat_tu_ghi WHERE order_id = ?", xoa).n, 1);
});

test("cọc: chuyển cọc RA khỏi đơn huỷ trong Thùng rác sang đơn còn sống → được (lệnh cọc, ADR-0165 Đ3); duyệt chuyển cọc VÀO đơn trong Thùng rác → da_xoa", () => {
  const db = openDb();
  const nv = nhanVien(db);
  const owner = congTyChu(db);
  /** Lần thu / chi do công ty giữ (vai COMPANY, người thu = công ty chủ) — khuôn src/migrations-billing-coc.test.ts. */
  const tien = (r: { order: string; amount: number; kind?: "CUSTOMER_PAYMENT" | "CUSTOMER_REFUND"; by: string; approval?: string; transferOf?: string }) => {
    const id = nid("r");
    run(db, `INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code,
      occurred_date, reverses_id, note, created_at, created_by, updated_at, updated_by, approval_id, transfer_of_id)
      VALUES (?, ?, ?, ?, ?, 'COMPANY', 'CASH', ?, 'PREPAID', '2026-11-30', NULL, NULL, ?, ?, ?, ?, ?, ?)`,
      id, r.order, r.kind ?? "CUSTOMER_PAYMENT", r.amount, owner, owner, AT, r.by, AT, r.by, r.approval ?? null, r.transferOf ?? null);
    return id;
  };
  const donHuyCoCoc = (): string => {
    const o = donXacNhanTho(db, nv.id);
    tien({ order: o, amount: 400_000, by: "kt" });
    run(db, `INSERT INTO ord_cancel_reason (id, order_id, reason_code, group_code, note, cancelled_date, reclassifies_id, legacy, created_at, created_by, updated_at, updated_by)
      VALUES (?, ?, 'X', 'CONG_TY_HUY', NULL, '2026-11-30', NULL, 0, ?, 'kt', ?, 'kt')`, nid("ly"), o, AT, AT);
    run(db, "UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ?", AT2, o);
    return o;
  };
  const duyetChuyen = (nguon: string, dich: string) => {
    const id = nid("dy");
    run(db, `INSERT INTO bil_deposit_approval (id, order_id, kind_code, amount, target_order_id, reason, approved_date, voids_id, created_at, created_by, updated_at, updated_by)
      VALUES (?, ?, 'TRANSFER', 400000, ?, 'Khách đổi sang tour khác', '2026-11-30', NULL, ?, 'qt', ?, 'qt')`, id, nguon, dich, AT, AT);
    return id;
  };
  const songNhan = donXacNhanTho(db, nv.id);
  // Chuyển RA: nguồn là đơn huỷ đã vào Thùng rác, đích còn sống ⇒ duyệt, chi (trả lại khách), thu ở đơn nhận đều được.
  const nguonXoa = donHuyCoCoc();
  thungRac(db, nguonXoa);
  const d = duyetChuyen(nguonXoa, songNhan);
  const ra = tien({ order: nguonXoa, amount: 400_000, kind: "CUSTOMER_REFUND", by: "kt", approval: d });
  tien({ order: songNhan, amount: 400_000, by: "kt", transferOf: ra });
  assert.deepEqual({ ...(db.prepare("SELECT da_chuyen, con_giu FROM v_bil_coc_don WHERE order_id = ?").get(nguonXoa) as object) }, { da_chuyen: 400_000, con_giu: 0 });
  // Chuyển VÀO: đích là đơn trong Thùng rác ⇒ chặn ngay ở khoản duyệt (đơn đích còn hiệu lực theo luật cọc, chỉ khác ở Thùng rác).
  const nguonSong = donHuyCoCoc();
  const dichXoa = donXacNhanTho(db, nv.id);
  const trDich = thungRac(db, dichXoa);
  chan(() => duyetChuyen(nguonSong, dichXoa), "duyệt chuyển cọc vào đơn đã xoá");
  khoiPhuc(db, trDich);
  duyetChuyen(nguonSong, dichXoa);
});

// ---- C8-2 (chủ 2026-12-01, «theo khuyến nghị cả bốn»; phương án A của người điều phối — cùng khuôn miễn gộp hồ sơ): «Thay lần thu» trên đơn đã xoá -------------
// Lô Thay thật (billing/thay-lan-thu.ts `chuanBiLoThay`, thứ tự ép bởi trigger 0083 / 0135): khoản thu MỚI mang dấu `replacement_id` → dòng ĐẢO mang cùng dấu → phiếu REPLACEMENT
// (id = dấu) chèn CUỐI lô. Miễn ở khoản thu theo HÌNH lô (dấu của lô đang ghi); phiếu đánh dấu của đơn đã xoá đòi ít nhất một dòng đảo cùng dấu (sửa sổ = đảo + ghi lại). Lỗ còn
// lại (dòng mang dấu mà lô không chèn phiếu) ghim bằng bài quét mã ở dưới.
/** Khoản thu MỚI của khách mang dấu lô Thay (khuôn câu `thay_receipt_moi`). */
function thuMangDau(db: Db, r: { order: string; amount: number; collector: string; dau: string }): string {
  const id = nid("rm");
  run(db, `INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code,
    occurred_date, reverses_id, note, created_at, created_by, updated_at, updated_by, replacement_id) VALUES (?, ?, 'CUSTOMER_PAYMENT', ?, ?, 'STAFF', 'CASH', ?, 'PREPAID', '2026-11-30', NULL, NULL, ?, 's-thu', ?, 's-thu', ?)`,
    id, r.order, r.amount, r.collector, congTyChu(db), AT, AT, r.dau);
  return id;
}
/** Dòng ĐẢO mang dấu lô Thay (khuôn câu `thay_receipt_dao`: chép dòng gốc, trỏ gốc). */
function daoMangDau(db: Db, gocId: string, dau: string): string {
  const id = nid("rd");
  run(db, `INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code,
    occurred_date, reverses_id, note, created_at, created_by, updated_at, updated_by, replacement_id)
    SELECT ?, g.order_id, g.kind_code, g.amount, g.collector_party_id, g.collector_role_code, g.method_code, g.collected_for_party_id, g.stage_code, '2026-11-30', g.id,
      'Thay khoản thu ghi nhầm', ?, 's-thu', ?, 's-thu', ? FROM bil_payment_receipt g WHERE g.id = ?`, id, AT, AT, dau, gocId);
  return id;
}
/** Phiếu đánh dấu REPLACEMENT (id = dấu; lý do ≥ 10 ký tự — trigger 0083). */
const phieuThay = (db: Db, order: string, dau: string) =>
  run(db, "INSERT INTO bil_posting (id, kind_code, order_id, reason, occurred_date, created_at, updated_at) VALUES (?, 'REPLACEMENT', ?, 'Thay khoản thu ghi nhầm', '2026-11-30', ?, ?)", dau, order, AT, AT);
/** Một lô như `db.batch` của D1: câu nào lỗi thì hoàn cả lô rồi ném lại. */
function lo(db: Db, fn: () => void): void {
  db.exec("SAVEPOINT lo");
  try {
    fn();
    db.exec("RELEASE lo");
  } catch (e) {
    db.exec("ROLLBACK TO lo");
    db.exec("RELEASE lo");
    throw e;
  }
}
const demDau = (db: Db, dau: string) => one<{ n: number }>(db, "SELECT count(*) n FROM bil_payment_receipt WHERE replacement_id = ?", dau).n;

test("C8-2: lô «Thay lần thu» có dòng đảo (N ≥ 1) trên đơn trong Thùng rác → qua (sửa sổ); khoản thu mới KHÔNG dấu → da_xoa; dấu của lô đã khép (phiếu đã có) → da_xoa", () => {
  const db = openDb();
  const nv = nhanVien(db);
  const loThay = (o: string, goc: string, dau: string) => lo(db, () => {
    thuMangDau(db, { order: o, amount: 250_000, collector: nv.party, dau });
    daoMangDau(db, goc, dau);
    phieuThay(db, o, dau);
  });
  // Sinh đôi trên đơn còn sống: cùng lô qua (gieo đúng luật tiền và luật lô Thay 0083).
  const song = donXacNhanTho(db, nv.id);
  loThay(song, khoanThu(db, { order: song, amount: 300_000, collector: nv.party }), "m-song");
  assert.equal(demDau(db, "m-song"), 2);
  const xoa = donXacNhanTho(db, nv.id);
  const goc = khoanThu(db, { order: xoa, amount: 300_000, collector: nv.party });
  thungRac(db, xoa);
  loThay(xoa, goc, "m-xoa");
  assert.equal(demDau(db, "m-xoa"), 2, "khoản thu thay thế + dòng đảo đã ghi trên đơn đã xoá");
  assert.equal(one<{ n: number }>(db, "SELECT count(*) n FROM bil_posting WHERE id = 'm-xoa' AND kind_code = 'REPLACEMENT'").n, 1);
  chan(() => khoanThu(db, { order: xoa, amount: 50_000, collector: nv.party }), "khoản thu MỚI không dấu vẫn bị chặn");
  chan(() => thuMangDau(db, { order: xoa, amount: 50_000, collector: nv.party, dau: "m-xoa" }), "dấu của lô đã khép không dùng lại được để lách");
});

// Vòng sửa 1 (người soát Task 5b, QUAN TRỌNG 1; phán quyết điều phối (a)): lô Thay N ≥ 1 mà TĂNG tiền (đảo 300.000, ghi 5.000.000) là khoản thu mới của khách (ADR-0165 Đ3).
// Phiếu đánh dấu của đơn đã xoá so tổng khoản thu MỚI của khách mang dấu với tổng khoản thu CỦA KHÁCH bị đảo cùng dấu (số tiền luôn dương — CHECK amount > 0; dòng đảo chép số
// của dòng gốc): lớn hơn → da_xoa. Đảo một khoản TRẢ LẠI khách trong lô không được tính để bù (đảo khoản trả lại vẫn làm được bằng lệnh đảo thường).
test("C8-2 (vòng sửa 1): lô Thay trên đơn đã xoá không được làm TĂNG tiền thu — mới > bị đảo → da_xoa, cả lô đổ; bằng, nhỏ hơn, tách hai khoản cùng tổng → qua; đảo khoản trả lại khách không bù được; đơn còn sống: tăng → qua", () => {
  const db = openDb();
  const nv = nhanVien(db);
  const loThay = (o: string, goc: readonly string[], moi: readonly number[], dau: string) => lo(db, () => {
    for (const amount of moi) thuMangDau(db, { order: o, amount, collector: nv.party, dau });
    for (const g of goc) daoMangDau(db, g, dau);
    phieuThay(db, o, dau);
  });
  // Sinh đôi trên đơn còn sống: lô tăng tiền qua (trước Đã giao không ràng số — sửa khoản thu ghi thiếu).
  const song = donXacNhanTho(db, nv.id);
  loThay(song, [khoanThu(db, { order: song, amount: 300_000, collector: nv.party })], [5_000_000], "t-song");
  assert.equal(demDau(db, "t-song"), 2);
  const xoa = donXacNhanTho(db, nv.id);
  const g = [300_000, 300_000, 300_000, 200_000].map((amount) => khoanThu(db, { order: xoa, amount, collector: nv.party }));
  const tra = khoanThu(db, { order: xoa, amount: 100_000, kind: "CUSTOMER_REFUND", collector: nv.party });
  thungRac(db, xoa);
  chan(() => loThay(xoa, [g[0]!], [5_000_000], "t-tang"), "đảo 300.000, ghi 5.000.000 trên đơn đã xoá là khoản thu mới");
  assert.equal(demDau(db, "t-tang"), 0, "cả lô đổ");
  chan(() => loThay(xoa, [g[3]!, tra], [300_000], "t-tra"), "đảo khoản trả lại khách (100.000) không bù được: khoản thu mới 300.000 > khoản thu bị đảo 200.000");
  loThay(xoa, [g[0]!], [300_000], "t-bang");
  loThay(xoa, [g[1]!], [250_000], "t-nho");
  loThay(xoa, [g[2]!], [100_000, 200_000], "t-tach");
  assert.deepEqual(["t-bang", "t-nho", "t-tach"].map((d) => demDau(db, d)), [2, 2, 3], "bằng, nhỏ hơn, tách hai khoản cùng tổng: qua");
});

test("C8-2: lô Thay KHÔNG dòng đảo (N = 0 — ghi bù, huỷ khoản phân định: tiền mới thật) trên đơn Đã giao trong Thùng rác → da_xoa ở phiếu đánh dấu, cả lô đổ; đơn còn sống → qua", () => {
  const db = openDb();
  const nv = nhanVien(db);
  /** Đơn 1.000.000 đã thu đủ, Đã giao, rồi lệch từ trước (hai khoản thu bị đảo đơn lẻ — dữ liệu cũ trước 0083, khuôn src/migrations-thay-lan-thu.test.ts). */
  const daGiaoLech = (): string => {
    const o = donXacNhanTho(db, nv.id);
    const r = [600_000, 400_000].map((amount) => khoanThu(db, { order: o, amount, collector: nv.party }));
    run(db, "UPDATE orders SET delivered_at = ?, delivered_by = 's-thu' WHERE id = ?", AT, o);
    run(db, "INSERT INTO bil_posting (id, kind_code, order_id, occurred_date, due_snapshot, created_at, updated_at) VALUES (?, 'DELIVERED', ?, '2026-11-30', 1000000, ?, ?)", nid("pg"), o, AT, AT);
    const t = one<{ sql: string }>(db, "SELECT sql FROM sqlite_master WHERE name = 'bil_receipt_after_delivered'").sql;
    db.exec("DROP TRIGGER bil_receipt_after_delivered");
    for (const g of r) dongDao(db, g);
    db.exec(t);
    return o;
  };
  const ghiBu = (o: string, dau: string) => {
    thuMangDau(db, { order: o, amount: 1_000_000, collector: nv.party, dau });
    phieuThay(db, o, dau);
  };
  const song = daGiaoLech();
  lo(db, () => ghiBu(song, "b-song"));
  assert.equal(demDau(db, "b-song"), 1, "sinh đôi: ghi bù N = 0 trên đơn còn sống qua");
  const xoa = daGiaoLech();
  thungRac(db, xoa);
  chan(() => lo(db, () => {
    thuMangDau(db, { order: xoa, amount: 1_000_000, collector: nv.party, dau: "b-xoa" }); // qua: dấu của lô đang ghi
    phieuThay(db, xoa, "b-xoa"); // chặn: không dòng đảo cùng dấu
  }), "ghi bù N = 0 trên đơn đã xoá là khoản thu mới");
  assert.equal(demDau(db, "b-xoa"), 0, "cả lô đổ — khoản thu mang dấu không ở lại");
  // Tách hai câu để thấy CHỖ chặn: khoản thu mang dấu qua, phiếu đánh dấu bị chặn.
  db.exec("SAVEPOINT tach");
  thuMangDau(db, { order: xoa, amount: 1_000_000, collector: nv.party, dau: "b-xoa2" });
  chan(() => phieuThay(db, xoa, "b-xoa2"), "phiếu đánh dấu của lô N = 0 trên đơn đã xoá");
  db.exec("ROLLBACK TO tach");
  db.exec("RELEASE tach");
});

// ---- Phân biệt gộp hồ sơ với «Đổi bên đặt» (vòng sửa 1 của người soát Task 2, IMPORTANT 1) ----------------------------------------------------------
// Miễn của gộp hồ sơ dựa vào DANH SÁCH CỘT trong SET (trigger `UPDATE OF`), không chỉ giá trị: câu «Đổi bên đặt» (changeBooker) gửi lại tên / SĐT / tư cách tổ chức
// không đổi vẫn có các cột đó trong SET ⇒ bị chặn. Bài dưới GỌI chính hàm `changeBooker` (đóng gói từ mã nguồn) với một D1 chỉ ghi lại câu và tham số, rồi chạy câu đó trên CSDL
// thật: câu có chỗ chèn, có thêm hai số của khách (ADR-0284) hay đổi thứ tự tham số thì bài tự theo, không chép lại câu ở đây.
const SRC = fileURLToPath(new URL("./", import.meta.url));
interface CauDaDung { sql: string; ts: (string | number | null)[] }
type HaiSoMoi = { k: number; x: number; seq: number; detail: string } | null;
let changeBookerThat: Promise<(...a: unknown[]) => Promise<boolean>> | null = null;
const napChangeBooker = () => (changeBookerThat ??= (async () => {
  const goi = await esbuild.build({ entryPoints: [join(SRC, "modules/orders/repository.ts")], bundle: true, format: "esm", platform: "neutral", target: "es2022", write: false, logLevel: "silent" });
  const ma = `${goi.outputFiles[0]!.text}\n//# sourceURL=orders-repository-goi.mjs\n`;
  return (await import(`data:text/javascript;base64,${Buffer.from(ma).toString("base64")}`)).changeBooker;
})());
/** Đúng câu `UPDATE orders` mà `changeBooker` gửi vào lô, kèm tham số; tên, số điện thoại khách giữ nguyên như đang lưu. */
async function cauDoiBenDat(db: Db, o: string, ben: string, tienKhach: HaiSoMoi = null): Promise<CauDaDung> {
  const r = one<{ customer_name: string; customer_phone: string; updated_at: string }>(db, "SELECT customer_name, customer_phone, updated_at FROM orders WHERE id = ?", o);
  let lo: CauDaDung[] = [];
  const d1 = {
    prepare: (sql: string) => { const c = { sql, ts: [] as CauDaDung["ts"], bind: (...ts: CauDaDung["ts"]) => { c.ts = ts; return c; } }; return c; },
    batch: async (ds: CauDaDung[]) => { lo = ds; return ds.map(() => ({ meta: { changes: 0 }, results: [] })); },
  };
  await (await napChangeBooker())(d1, o, "s1", { customerName: r.customer_name, customerPhone: r.customer_phone, expectedUpdatedAt: r.updated_at }, { partyId: ben, before: [], note: null }, "", { kem: () => [] }, () => [], undefined, false, [], tienKhach);
  const cau = lo.filter((c) => /\bUPDATE\s+orders\b/.test(c.sql));
  assert.equal(cau.length, 1, "changeBooker phải gửi đúng một câu UPDATE orders");
  return cau[0]!;
}

test("«Đổi bên đặt» (đúng câu changeBooker gửi, tên / SĐT / tư cách giữ nguyên) trên đơn trong Thùng rác → da_xoa; đơn còn sống → được", async () => {
  const db = openDb();
  const a = hoSo(db, "PERSON", "Bên đặt A");
  const b = hoSo(db, "PERSON", "Bên đặt B");
  const doi = async (o: string) => { const c = await cauDoiBenDat(db, o, b); return () => run(db, c.sql, ...c.ts); };
  const song = donNhap(db);
  const xoa = donNhap(db);
  for (const o of [song, xoa]) run(db, "UPDATE orders SET booker_party_id = ? WHERE id = ?", a, o);
  thungRac(db, xoa);
  assert.equal((await doi(song))().changes, 1);
  chan(await doi(xoa), "«Đổi bên đặt» trên đơn đã xoá (giá trị tên / SĐT không đổi) phải bị chặn");
  assert.equal(one<{ b: string }>(db, "SELECT booker_party_id b FROM orders WHERE id = ?", xoa).b, a);
});

test("«Đổi bên đặt» kèm hai số của khách (ADR-0284, đơn theo luật sổ mới) trên đơn trong Thùng rác → da_xoa, không đổi gì; đơn còn sống → đổi cả ba", async () => {
  const db = openDb();
  const [a, b] = ["Đối tác A", "Đối tác B"].map((t) => {
    const p = hoSo(db, "PERSON", t);
    run(db, "INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)", nid("vai"), p, AT, AT);
    return p;
  }) as [string, string];
  const don = () => {
    const o = donNhap(db);
    run(db, "UPDATE orders SET booker_party_id = ?, subtotal = 1000000, total = 1000000, remaining_amount = 1000000, declared_deposit = 500000 WHERE id = ?", a, o);
    const sv = nid("sv");
    run(db, "INSERT INTO order_service (id, order_id, name, unit, pax_adult, depart_date) VALUES (?, ?, 'Tour Giả', 'perPax', 1, ?)", sv, o, DAY);
    run(db, "INSERT INTO order_item (id, order_id, service_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, 'Người lớn', 1, 1000000, 1000000)", nid("it"), o, sv);
    run(db, "UPDATE orders SET status = 'confirmed', confirmed_at = ?, transfer_fee_on_booker = 1, agent_ledger_basis = 1 WHERE id = ?", AT, o);
    return o;
  };
  const ba = (o: string) => ({ ...one<object>(db, "SELECT booker_party_id b, declared_deposit k, collect_on_behalf_amount x FROM orders WHERE id = ?", o) });
  const doi = async (o: string) => { const c = await cauDoiBenDat(db, o, b, { k: 100_000, x: 50_000, seq: 0, detail: "" }); return () => run(db, c.sql, ...c.ts); };
  const [song, xoa] = [don(), don()];
  thungRac(db, xoa);
  assert.equal((await doi(song))().changes, 1);
  assert.deepEqual(ba(song), { b, k: 100_000, x: 50_000 });
  chan(await doi(xoa), "«Đổi bên đặt» kèm hai số trên đơn đã xoá phải bị chặn");
  assert.deepEqual(ba(xoa), { b: a, k: 500_000, x: 0 });
});

/**
 * Cột trong vế SET của mọi câu sửa `orders` có trong một đoạn mã (vòng siết Task 8). Bắt `UPDATE orders`, `UPDATE OR <x> orders`, `UPDATE orders [AS] <bí danh>`, chữ hoa hay thường.
 * Đọc vế SET tới chữ WHERE ĐẦU TIÊN Ở MỨC NGOÀI CÙNG: bỏ qua ngoặc (câu con có WHERE riêng), chuỗi trong nháy đơn; chỗ chèn hằng chuỗi cùng tệp được thay bằng chữ của
 * hằng, chỗ chèn khác coi là một giá trị mờ (đứng một mình ở chỗ phép gán ⇒ «không đọc được» — bài đỏ);
 * tách cột ở dấu phẩy mức ngoài cùng; SET dạng bộ `(a, b) = (…)` lấy mọi cột trong ngoặc; `o.cot` lấy `cot`. Bản cũ cắt ở WHERE đầu tiên kể cả WHERE của câu con: câu con
 * đứng TRƯỚC `booker_party_id` làm cột đó biến mất khỏi danh sách ⇒ câu có đúng hình miễn (bên đặt + giờ sửa) mà bài không thấy — LỌT (chú thích cũ nói ngược).
 * Không thấy WHERE mức ngoài cùng trước khi hết chuỗi mã (câu ghép nhiều mảnh, câu không có WHERE) ⇒ `docTron: false` — bài đòi danh sách đó rỗng.
 * GIỚI HẠN (dựa vào kỷ luật): tên bảng trong ngoặc kép / ngoặc vuông, câu dựng bằng nối chuỗi lúc chạy, SQL gõ tay ngoài `src/`.
 */
function tachSetOrders(maGoc: string): { cot: string[]; docTron: boolean }[] {
  // Chỗ chèn hằng chuỗi khai CÙNG tệp (`const X = \`…\`` / "…") được thay bằng chữ của hằng (vd `${COC_CU_THEO_TONG}` mang cả phép gán cột); chỗ chèn khác giữ nguyên (mờ).
  const hang = new Map([...maGoc.matchAll(/\bconst (\w+) = (?:`([^`]*)`|"([^"\n]*)");/g)].map((h) => [h[1]!, h[2] ?? h[3]!]));
  let ma = maGoc;
  for (let lan = 0; lan < 3; lan++) ma = ma.replace(/\$\{(\w+)\}/g, (ca, ten: string) => hang.get(ten) ?? ca);
  const out: { cot: string[]; docTron: boolean }[] = [];
  for (const m of ma.matchAll(/\bUPDATE\s+(?:OR\s+\w+\s+)?orders(?:\s+(?:AS\s+)?(?!SET\b)\w+)?\s+SET\s+/gi)) {
    let i = (m.index ?? 0) + m[0].length;
    let sau = 0;
    let doan = "";
    const phan: string[] = [];
    let docTron = false;
    while (i < ma.length) {
      const c = ma[i]!;
      if (c === "$" && ma[i + 1] === "{") {
        // chỗ chèn của mã: bỏ qua tới ngoặc nhọn đóng tương ứng (giá trị, không phải tên cột)
        let k = 1;
        i += 2;
        while (i < ma.length && k > 0) {
          if (ma[i] === "{") k++;
          else if (ma[i] === "}") k--;
          i++;
        }
        doan += "?";
        continue;
      }
      if (c === "'") {
        const het = ma.indexOf("'", i + 1);
        if (het < 0) break;
        doan += "?";
        i = het + 1;
        continue;
      }
      if (c === "`" || c === '"' || c === ";") break; // hết chuỗi mã của câu
      if (c === "(") sau++;
      if (c === ")") {
        if (sau === 0) break;
        sau--;
      }
      if (sau === 0 && /\s/.test(c) && /^\s+WHERE\b/i.test(ma.slice(i, i + 12))) {
        docTron = true;
        break;
      }
      if (sau === 0 && c === ",") {
        phan.push(doan);
        doan = "";
      } else doan += c;
      i++;
    }
    phan.push(doan);
    const cot = phan.flatMap((p) => {
      const t = p.trim();
      const bo = /^\(([^)]*)\)\s*=/.exec(t);
      if (bo) return bo[1]!.split(",").map((x) => x.trim().replace(/^\w+\./, ""));
      const mot = /^(?:\w+\.)?(\w+)\s*=/.exec(t);
      return mot ? [mot[1]!] : [`(không đọc được: ${t.slice(0, 40)})`];
    });
    out.push({ cot: [...new Set(cot)], docTron });
  }
  return out;
}
/** Mọi câu sửa `orders` ở mã máy chủ (không gồm bài). */
function cauSuaOrders(): { tep: string; cot: string[]; docTron: boolean }[] {
  const di = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? di(join(d, f)) : [join(d, f)]));
  return di(SRC).filter((x) => x.endsWith(".ts") && !x.endsWith(".test.ts")).flatMap((f) => tachSetOrders(readFileSync(f, "utf8")).map((c) => ({ tep: f.slice(SRC.length), ...c })));
}
test("bộ tách vế SET của câu sửa `orders` (tự kiểm trên câu tổng hợp): bí danh, UPDATE OR, chữ thường, SET dạng bộ, câu con có WHERE, chỗ chèn `${…}`, câu không đọc trọn", () => {
  const cot = (sql: string) => tachSetOrders(sql).map((c) => c.cot);
  assert.deepEqual(cot("`UPDATE orders AS o SET o.updated_at = ?1, o.booker_party_id = ?2 WHERE o.id = ?3`"), [["updated_at", "booker_party_id"]], "bí danh AS");
  assert.deepEqual(cot("`UPDATE orders o SET booker_party_id = ?1 WHERE o.id = ?2`"), [["booker_party_id"]], "bí danh không AS");
  assert.deepEqual(cot("`UPDATE OR IGNORE orders SET booker_party_id = ?1, updated_at = ?2 WHERE id = ?3`"), [["booker_party_id", "updated_at"]], "UPDATE OR <x>");
  assert.deepEqual(cot("`update orders set booker_party_id = ?1 where id = ?2`"), [["booker_party_id"]], "chữ thường");
  assert.deepEqual(cot("`UPDATE orders SET (booker_party_id, updated_at) = (?1, ?2) WHERE id = ?3`"), [["booker_party_id", "updated_at"]], "SET dạng bộ");
  assert.deepEqual(cot("`UPDATE orders SET updated_at = (SELECT max(x) FROM t WHERE t.id = ?1), booker_party_id = ?2 WHERE id = ?3`"), [["updated_at", "booker_party_id"]],
    "câu con có WHERE đứng trước bên đặt — bản cũ làm mất cột bên đặt");
  assert.deepEqual(cot("`UPDATE orders SET customer_name = ?1, booker_party_id = ${CASE_X}, note = 'a, b WHERE c', updated_at = ${fn(a, { b: 1 })} WHERE id = ?2`"),
    [["customer_name", "booker_party_id", "note", "updated_at"]], "chỗ chèn và chuỗi trong nháy");
  assert.deepEqual(tachSetOrders("`UPDATE orders SET updated_at = ?1 ` + `, booker_party_id = ?2 WHERE id = ?3`").map((c) => c.docTron), [false], "câu ghép nhiều mảnh: không đọc trọn");
  assert.deepEqual(cot("const GAN = `a = 1, booker_party_id = ?`; `UPDATE orders SET updated_at = ?1, ${GAN} WHERE id = ?2`"), [["updated_at", "a", "booker_party_id"]], "hằng chèn cùng tệp mang phép gán");
  assert.deepEqual(cot("`UPDATE orders SET updated_at = ?1, ${laGan()} WHERE id = ?2`"), [["updated_at", "(không đọc được: ?)"]], "chỗ chèn lạ đứng ở chỗ phép gán ⇒ không đọc được");
  assert.deepEqual(cot("// UPDATE orders → nhật ký → từng câu chụp"), [], "chú thích không có SET");
});
test("chỉ câu gộp hồ sơ (orders/nguoi-dat-gop-repo.ts) có vế SET gồm bên đặt và không cột nào khác ngoài giờ sửa — hình được miễn của orders_trash_frozen_*", () => {
  const cau = cauSuaOrders();
  assert.ok(cau.length >= 15, `chống bài rỗng: phải thấy ≥ 15 câu UPDATE orders, thấy ${cau.length}`);
  assert.deepEqual(cau.filter((c) => !c.docTron || c.cot.some((x) => x.startsWith("("))).map((c) => `${c.tep}: ${c.cot.join(", ")}`), [],
    "câu sửa orders không đọc trọn vế SET (không thấy WHERE mức ngoài cùng / cột lạ) — viết câu trong MỘT chuỗi mã có WHERE");
  // Tự kiểm bộ tách cột trên câu «Đổi bên đặt» (cột đứng sau CASE … END vẫn phải thấy).
  const doiBen = cau.find((c) => c.cot.includes("acting_party_id") && c.cot.includes("booker_party_id"));
  assert.deepEqual(doiBen?.cot, ["customer_name", "customer_phone", "booker_party_id", "updated_at", "acting_party_id", "acting_link_kind", "partner_cash_only", "booker_partner_snapshot"]);
  const hinhMien = cau.filter((c) => c.cot.includes("booker_party_id") && c.cot.every((x) => x === "booker_party_id" || x === "updated_at"));
  assert.deepEqual(hinhMien.map((c) => c.tep), ["modules/orders/nguoi-dat-gop-repo.ts"],
    "câu mới chỉ đổi bên đặt (+ giờ sửa) sẽ lọt qua khoá Thùng rác như gộp hồ sơ — thêm cột khác vào SET, hoặc trình người điều phối");
});

// ---- Ghim của miễn C8-2 (phương án A, cùng khuôn bài «chỉ câu gộp hồ sơ…» ở trên) ------------------------------------------------------------------------------
// Khoản thu mang dấu `replacement_id` của lô đang ghi được miễn lúc chèn; chỉ phiếu REPLACEMENT (chèn cuối lô) mới kiểm «có dòng đảo cùng dấu». Lô chèn dòng mang dấu mà KHÔNG
// chèn phiếu thì lọt ⇒ ghim ba điều: (1) chỉ hai câu của lô Thay ghi cột replacement_id; (2) hai hàm dựng hai câu đó chỉ được gọi trong `chuanBiLoThay`, nơi luôn chèn phiếu
// REPLACEMENT mang CÙNG dấu (`markerId`); (3) mọi nơi gọi `chuanBiLoThay` đưa TRỌN danh sách câu của lô vào cùng một `db.batch`. Đổi một điều ⇒ đỏ ⇒ xem lại trigger 0196.
const maMayChu = (): string[] => {
  const di = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? di(join(d, f)) : [join(d, f)]));
  return di(SRC).filter((x) => x.endsWith(".ts") && !x.endsWith(".test.ts"));
};
const demChu = (ma: string, chu: string) => ma.split(chu).length - 1;
/** Bỏ chú thích `/* … *\/` và `// …` (giữ xuống dòng) — khuôn src/cong-ghi-nhap-chung.test.ts. */
const boChuThichMa = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|[\s;,(){}])\/\/.*$/gm, "$1");
/** Câu GHI vào bil_payment_receipt, chịu khoảng trắng bất kỳ: INSERT INTO, INSERT OR <x> INTO, REPLACE INTO. Dùng CHUNG để chọn tệp, đếm chữ và lọc câu đã đăng ký (vòng sửa 1). */
const GHI_KHOAN_THU = /\b(?:INSERT\s+(?:OR\s+\w+\s+)?INTO|REPLACE\s+INTO)\s+bil_payment_receipt\b/gi;
const demGhi = (ma: string) => [...ma.matchAll(GHI_KHOAN_THU)].length;
/** Đường đặt dấu replacement_id (tệp → hàm → nơi gọi) — bài dưới kiểm đúng danh sách này; báo cáo Task 5b trích lại. */
const DUONG_DAT_DAU = {
  cau: ["billing.thay_receipt_dao", "billing.thay_receipt_moi"],
  hamDung: { "modules/billing/thay-lan-thu.ts": { receiptThayMoiStatement: 1, receiptThayDaoStatement: 1 } },
  noiGoi: { "modules/billing/thay-lan-thu.ts": 1, "modules/billing/phan-dinh.ts": 2 },
  traiLo: { "modules/billing/thay-lan-thu.ts": ["db.batch(lo.value.stmts)"], "modules/billing/phan-dinh.ts": ["stmts.push(...thay.value.stmts)", "...thay.value.stmts,"] },
};
test(`C8-2 (ghim miễn): chỉ lô Thay mang dấu replacement_id — câu ${DUONG_DAT_DAU.cau.join(", ")}; dựng trong chuanBiLoThay (kèm phiếu REPLACEMENT cùng dấu); gọi từ ghiThayLanThu, ghiTheoPhanDinh (T4), daoKhoan — trọn lô`, async () => {
  const tep = maMayChu();
  const doc = (f: string) => readFileSync(f, "utf8");
  // (1) Mọi câu chèn bil_payment_receipt đi qua defineSql (billing là module nghiêm) và có danh sách cột tường minh; chỉ hai câu của lô Thay có cột replacement_id.
  const tepGhi = tep.filter((f) => demGhi(doc(f)) > 0);
  for (const f of tepGhi) await import(pathToFileURL(f).href);
  const cau = registeredSql().filter((e) => demGhi(e.sql) > 0);
  assert.equal(cau.reduce((s, e) => s + demGhi(e.sql), 0), tepGhi.reduce((s, f) => s + demGhi(doc(f)), 0), "câu ghi bil_payment_receipt không qua defineSql — bài này không đọc được cột");
  assert.ok(cau.length >= 10, `chống bài rỗng: chỉ thấy ${cau.length} câu chèn bil_payment_receipt`);
  const cot = (sql: string) => /(?:INSERT\s+(?:OR\s+\w+\s+)?INTO|REPLACE\s+INTO)\s+bil_payment_receipt\s*\(([^)]*)\)/i.exec(sql)?.[1];
  assert.deepEqual(cau.filter((e) => cot(e.sql) === undefined).map((e) => e.name), [], "câu chèn không liệt kê cột (chép cả dòng) có thể mang dấu");
  assert.deepEqual(cau.filter((e) => /\breplacement_id\b/.test(cot(e.sql)!)).map((e) => `${e.module}.${e.name}`).sort(), DUONG_DAT_DAU.cau);
  assert.ok(!tep.some((f) => /UPDATE\s+bil_payment_receipt\s+SET[^`]*replacement_id/i.test(doc(f))), "không câu sửa nào đặt dấu (khoản thu chỉ-thêm)");
  // (2) Hằng câu chỉ dùng trong tệp của nó; hai hàm dựng chỉ được gọi trong thân chuanBiLoThay, cùng dấu `markerId` với phiếu REPLACEMENT.
  const goc = (f: string) => f.slice(SRC.length);
  for (const h of ["RECEIPT_THAY_MOI", "RECEIPT_THAY_DAO"]) {
    assert.deepEqual(tep.filter((f) => doc(f).includes(h)).map(goc), ["modules/billing/thay-lan-thu-repo.ts"], `${h} dùng ngoài tệp câu`);
    assert.equal(demChu(doc(join(SRC, "modules/billing/thay-lan-thu-repo.ts")), `prepare(${h})`), 1, `${h}: đúng một hàm dựng`);
  }
  // (2b) Trong tệp câu, mỗi hàm dựng được NHẮC đúng MỘT lần — chỗ định nghĩa (đếm sau khi bỏ chú thích): một hàm khác cùng tệp bọc lại hàm dựng dưới tên mới thì phép đếm
  // lời gọi ở tệp khác bên dưới mất dấu (Task 8, điểm F từ soát Task 5b).
  const repo = boChuThichMa(doc(join(SRC, "modules/billing/thay-lan-thu-repo.ts")));
  for (const h of ["receiptThayMoiStatement", "receiptThayDaoStatement"]) {
    assert.equal((repo.match(new RegExp(`\\b${h}\\b`, "g")) ?? []).length, 1, `${h}: thay-lan-thu-repo.ts chỉ được nhắc ở chỗ định nghĩa (không gọi / bọc lại trong cùng tệp)`);
  }
  const hamDung: Record<string, Record<string, number>> = {};
  for (const f of tep.filter((x) => !x.endsWith("thay-lan-thu-repo.ts"))) {
    for (const h of ["receiptThayMoiStatement", "receiptThayDaoStatement"]) {
      const k = demChu(doc(f), `${h}(`);
      if (k > 0) (hamDung[goc(f)] ??= {})[h] = k;
    }
  }
  assert.deepEqual(hamDung, DUONG_DAT_DAU.hamDung, "hàm dựng câu mang dấu được gọi ở chỗ mới — xem lại miễn C8-2 của 0196");
  // Không lách bằng tên khác (vòng sửa 1): chỉ thay-lan-thu.ts nhắc tới hai hàm dựng; không bí danh, không nhập / xuất lại cả khối hai tệp lô Thay.
  const nhac = (re: RegExp) => tep.filter((f) => re.test(doc(f))).map(goc).sort();
  assert.deepEqual(nhac(/\breceiptThay(?:Moi|Dao)Statement\b/), ["modules/billing/thay-lan-thu-repo.ts", "modules/billing/thay-lan-thu.ts"], "hàm dựng câu mang dấu được nhắc ở tệp mới");
  assert.deepEqual(nhac(/\b(?:receiptThay(?:Moi|Dao)Statement|chuanBiLoThay)\s+as\b|(?:import|export)\s+\*\s+(?:as\s+\w+\s+)?from\s+["'][^"']*thay-lan-thu(?:-repo)?(?:\.ts)?["']/), [],
    "bí danh / nhập hay xuất lại cả khối làm bài đếm lời gọi mất dấu");
  assert.deepEqual(nhac(/\bchuanBiLoThay\b/), Object.keys(DUONG_DAT_DAU.noiGoi).sort(), "chuanBiLoThay được nhắc (nhập / xuất lại) ở tệp mới");
  const thay = doc(join(SRC, "modules/billing/thay-lan-thu.ts"));
  const than = thay.slice(thay.indexOf("export async function chuanBiLoThay("));
  assert.ok(than.length > 0 && !/\nexport /.test(than), "chuanBiLoThay phải là hàm cuối tệp (bài cắt thân tới hết tệp)");
  assert.equal(demChu(than, "const markerId = crypto.randomUUID();"), 1, "dấu của lô sinh MỘT lần, mới mỗi lô");
  assert.match(than, /receiptThayMoiStatement\(db, \{[\s\S]*?replacementId: markerId/, "khoản thu mới mang dấu của lô");
  assert.match(than, /receiptThayDaoStatement\(db, \{[^}]*replacementId: markerId/, "dòng đảo mang dấu của lô");
  // Câu chèn phiếu đứng ở mức thân hàm (thụt hai dấu cách, đầu dòng): không nằm trong nhánh điều kiện nào.
  assert.match(than, /\n {2}stmts\.push\(postingPlainStatement\(db, \{ id: markerId, kind: "REPLACEMENT"/, "phiếu REPLACEMENT mang CÙNG dấu, cùng danh sách câu, không điều kiện");
  assert.match(than, /return \{ ok: true, value: \{ stmts,/, "trả TRỌN danh sách câu");
  assert.equal(demChu(than, "return { ok: true"), 1, "chuanBiLoThay chỉ có MỘT đường trả thành công (danh sách câu có phiếu)");
  // (3) Nơi gọi chuanBiLoThay: đúng danh sách, mỗi nơi đưa trọn danh sách câu vào lô (không lọc / cắt).
  const noiGoi: Record<string, number> = {};
  for (const f of tep) {
    const k = demChu(doc(f), "chuanBiLoThay(") - demChu(doc(f), "function chuanBiLoThay(");
    if (k > 0) noiGoi[goc(f)] = k;
  }
  assert.deepEqual(noiGoi, DUONG_DAT_DAU.noiGoi, "nơi gọi chuanBiLoThay đổi — xem lại: lô phải mang trọn câu, gồm phiếu REPLACEMENT");
  for (const [f, chu] of Object.entries(DUONG_DAT_DAU.traiLo)) {
    const ma = doc(join(SRC, f));
    for (const c of chu) assert.ok(ma.includes(c), `${f}: thiếu «${c}» (đưa trọn lô Thay vào db.batch)`);
    assert.doesNotMatch(ma, /\.value\.stmts\.(filter|slice|splice|pop|shift)\b/, `${f}: không cắt danh sách câu của lô Thay`);
  }
});

// ---- (2b) CHẶN SỬA DÒNG CON của đơn đã xoá (đợt sửa cuối 02/12/2026 — I-1 của người kiểm độc lập; HC 5.1: luật «phải luôn đúng» ở CSDL VÀ ở mã) -----------------------------
// ADR-0164 Đ4 «từ chối … mọi lệnh sửa nó»; ADR-0238 tiêu chí 7 (khôi phục thì mọi dòng giống hệt lúc xoá); lời chủ C3 (dòng phụ trách giữ nguyên để khôi phục y nguyên). Lớp máy chủ:
// cổng `chanGhiDonDaXoa` + bài quét route ghi (src/route-write-guard.test.ts, luật CONG_DON_DA_XOA).
/**
 * Bảng con của nhóm đơn và phụ trách: trigger BEFORE UPDATE `<bảng>_khong_sua_don_da_xoa` — MỌI cột (không `UPDATE OF`), xét CẢ `OLD.order_id` lẫn `NEW.order_id` (không dời được dòng sang
 * đơn đã xoá). KHÔNG miễn nào: khảo sát 02/12 (tiêu đề 0196 mục 2) — không lệnh nào trong danh sách miễn (Xoá, Khôi phục, sổ tiền ADR-0165 Đ3, gộp hồ sơ) sửa các bảng này.
 */
const CHAN_SUA_DON_DA_XOA = [
  "order_service", "order_item", "order_money_adjustment", "ord_transfer_leg", "ord_passenger", "ord_service_terms", "ord_cancel_reason", "ord_checkin_payment", "ord_confirm_request",
  "ord_member_submit", "ord_xac_nhan_phi_gac", "dsp_assignment", "dsp_sales_owner", "dsp_sales_invite", "dsp_release_event",
] as const;
/** Lý do KHÔNG đặt trigger UPDATE — cùng chữ với tiêu đề 0196 mục 2 và nhóm miễn của bài quét route ghi. Lớp chặn của các bảng này: cổng máy chủ + bài quét route ghi. */
const LY_DO_SO_TIEN = "sổ tiền (ADR-0165 Đ3: mọi lệnh sổ tiền vẫn chạy trên đơn đã xoá, trừ ghi khoản thu mới của khách — đã chặn ở trigger INSERT); chặn UPDATE thì kẹt đảo, đối chiếu, huỷ duyệt cọc";
const LY_DO_VE =
  "vé thuộc sổ vé (ADR-0164 Đ2: vé riêng lẻ không thuộc quyết định xoá đơn): lệnh trên VÉ vẫn chạy (huỷ vé theo số sê-ri, mở lại vé của lô đã huỷ, bỏ lượt quét); lệnh gắn đơn (cấp, giao, tạo / thu hồi đường dẫn cho khách) đi qua cổng máy chủ";
const LY_DO_ANH = "ảnh bàn giao còn việc gỡ hẳn theo hạn giữ (ADR-0232 Đ7, Đ8) chạy trên ảnh của đơn đã xoá — chặn UPDATE thì ảnh hết hạn không gỡ được (lệnh ẩn đi qua cổng máy chủ: Khôi phục trước rồi mới ẩn; từ migration 0198 ẩn ảnh của đơn đã xoá còn bị chặn ở CSDL bằng trigger N5 `abg_photo_khong_an_anh_don_da_xoa`, chỉ theo cột hidden_at — gỡ hẳn vẫn chạy)";
const LY_DO_GOP_Y = "phiếu hỗ trợ thuộc người gửi, không thuộc đơn: nhận, chuyển, đóng phiếu đã có vẫn chạy (phiếu MỚI gắn đơn đã xoá đã chặn ở trigger INSERT)";
const LY_DO_VC =
  "một chuyến chở khách của nhiều đơn: trigger sửa ở suất, bản chốt, mốc làm đổ cả lô lệnh CẢ CHUYẾN (ADR-0164 Đ3 giữ chuyến đã kết thúc); đơn đã xoá không còn khách trên chuyến chưa kết thúc nên lệnh cả chuyến không với tới; lệnh gắn suất / chặng của đơn đi qua cổng máy chủ";
const KHONG_CHAN_SUA_DON_DA_XOA: Record<string, string> = {
  bil_payment_receipt: LY_DO_SO_TIEN, bil_deposit_approval: LY_DO_SO_TIEN, bil_credit_reminder: LY_DO_SO_TIEN,
  vdt_allocation: LY_DO_VE, vdt_guest_link: LY_DO_VE, vdt_scan: LY_DO_VE,
  abg_photo: LY_DO_ANH,
  fbk_ticket: LY_DO_GOP_Y,
  ord_credit_approval: "bảng CHỈ THÊM (ADR-0273, migration 0239): trigger ord_credit_approval_no_update chặn MỌI câu UPDATE, của đơn đã xoá hay chưa — không cần trigger riêng cho đơn đã xoá",
  vc_trip_allocation: LY_DO_VC, vc_trip_manifest: LY_DO_VC, vc_leg_appt_ack: LY_DO_VC,
};

test("mọi bảng có trigger INSERT _khong_ghi_don_da_xoa nằm ĐÚNG MỘT nhóm: có trigger BEFORE UPDATE _khong_sua_don_da_xoa (mọi cột, OLD lẫn NEW order_id) hoặc «không chặn sửa» có lý do", () => {
  const db = openDb();
  const trig = new Map((db.prepare("SELECT name, tbl_name, sql FROM sqlite_master WHERE type = 'trigger'").all() as { name: string; tbl_name: string; sql: string }[]).map((t) => [t.name, t]));
  const coInsert = [...trig.values()].filter((t) => t.name === `${t.tbl_name}_khong_ghi_don_da_xoa`).map((t) => t.tbl_name).sort();
  assert.ok(coInsert.length >= 26, `chống bài rỗng: ${coInsert.length} bảng có trigger INSERT`);
  const loi: string[] = [];
  for (const b of coInsert) {
    const chan = (CHAN_SUA_DON_DA_XOA as readonly string[]).includes(b);
    const khong = b in KHONG_CHAN_SUA_DON_DA_XOA;
    if (chan === khong) loi.push(`${b}: phải ở ĐÚNG MỘT nhóm (CHAN_SUA_DON_DA_XOA hoặc KHONG_CHAN_SUA_DON_DA_XOA) — đang ở ${chan ? "cả hai" : "không nhóm nào"}`);
    const t = trig.get(`${b}_khong_sua_don_da_xoa`);
    if (khong && t) loi.push(`${b}: nhóm «không chặn sửa» mà có trigger ${t.name}`);
    if (!chan) continue;
    if (!t) {
      loi.push(`${b}: thiếu trigger ${b}_khong_sua_don_da_xoa`);
      continue;
    }
    const than = t.sql.replace(/'[^']*'/g, "''");
    if (!new RegExp(`BEFORE\\s+UPDATE\\s+ON\\s+${b}\\b`, "i").test(t.sql)) loi.push(`${b}: trigger phải là BEFORE UPDATE ON ${b} (mọi cột — không UPDATE OF)`);
    if (!/\bOLD\.order_id\b/.test(than) || !/\bNEW\.order_id\b/.test(than)) loi.push(`${b}: thân trigger phải xét cả OLD.order_id lẫn NEW.order_id`);
    if (!/\bv_ord_order_trash\b/.test(than)) loi.push(`${b}: thân trigger phải đọc v_ord_order_trash`);
    if (!/RAISE\s*\(\s*ABORT\s*,\s*'da_xoa: /.test(t.sql)) loi.push(`${b}: lời báo phải mở đầu bằng 'da_xoa: '`);
  }
  assert.deepEqual(loi, []);
  assert.deepEqual([...CHAN_SUA_DON_DA_XOA].filter((b) => !coInsert.includes(b)), [], "CHAN_SUA_DON_DA_XOA có bảng không còn trigger INSERT");
  assert.deepEqual(Object.keys(KHONG_CHAN_SUA_DON_DA_XOA).filter((b) => !coInsert.includes(b)), [], "KHONG_CHAN_SUA_DON_DA_XOA thừa");
  for (const [b, ly] of Object.entries(KHONG_CHAN_SUA_DON_DA_XOA)) assert.ok(ly.trim().length >= 40, `${b}: lý do quá ngắn`);
});

/** Chèn THẲNG một dòng giả vào `bang` cho đơn `orderId` (đủ cột NOT NULL theo kiểu) — chỉ để đo riêng trigger sửa: khoá ngoại tắt, CHECK bỏ qua, trigger khác của bảng đã gỡ. */
function dongGia(db: Db, bang: string, orderId: string): number {
  const cot = db.prepare(`PRAGMA table_info(${bang})`).all() as { name: string; type: string; notnull: number; dflt_value: unknown; pk: number }[];
  const ten: string[] = [];
  const gt: (string | number | null)[] = [];
  for (const c of cot) {
    if (c.name === "order_id") (ten.push(c.name), gt.push(orderId));
    else if (c.pk === 1 && /INT/i.test(c.type)) continue;
    else if (c.notnull === 1 || c.pk === 1) (ten.push(c.name), gt.push(/INT|REAL|NUM/i.test(c.type) ? ++n : nid(`gia-${c.name}`))); // số khác nhau mỗi dòng (cột số có chỉ mục duy nhất, vd dsp_release_event.seq)
  }
  run(db, `INSERT INTO ${bang} (${ten.join(", ")}) VALUES (${ten.map(() => "?").join(", ")})`, ...gt);
  return Number(one<{ r: number }>(db, "SELECT last_insert_rowid() AS r").r);
}

test("trigger _khong_sua_don_da_xoa (mỗi bảng của CHAN_SUA_DON_DA_XOA): sửa dòng của đơn trong Thùng rác → da_xoa (cột thường lẫn order_id); dời dòng của đơn còn sống sang đơn đã xoá → da_xoa; đơn còn sống / sau khôi phục → được", () => {
  for (const b of CHAN_SUA_DON_DA_XOA) {
    const db = openDb();
    for (const t of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = ?").all(b) as { name: string }[]) {
      if (t.name !== `${b}_khong_sua_don_da_xoa` && t.name !== `${b}_khong_ghi_don_da_xoa`) db.exec(`DROP TRIGGER "${t.name}"`);
    }
    db.exec("PRAGMA foreign_keys = OFF; PRAGMA ignore_check_constraints = ON");
    const song = donNhap(db);
    const xoa = donNhap(db);
    const rSong = dongGia(db, b, song);
    const rXoa = dongGia(db, b, xoa);
    const tr = thungRac(db, xoa);
    const cotKhac = (db.prepare(`PRAGMA table_info(${b})`).all() as { name: string; pk: number }[]).find((c) => c.name !== "order_id" && c.pk === 0)!.name;
    chan(() => run(db, `UPDATE ${b} SET ${cotKhac} = ${cotKhac} WHERE rowid = ?`, rXoa), `${b}: sửa cột ${cotKhac} của dòng thuộc đơn đã xoá`);
    chan(() => run(db, `UPDATE ${b} SET order_id = order_id WHERE rowid = ?`, rXoa), `${b}: sửa dòng thuộc đơn đã xoá (giữ nguyên giá trị)`);
    chan(() => run(db, `UPDATE ${b} SET order_id = ? WHERE rowid = ?`, xoa, rSong), `${b}: dời dòng của đơn còn sống sang đơn đã xoá`);
    assert.equal(run(db, `UPDATE ${b} SET ${cotKhac} = ${cotKhac} WHERE rowid = ?`, rSong).changes, 1, `${b}: đơn còn sống sửa được`);
    khoiPhuc(db, tr);
    assert.equal(run(db, `UPDATE ${b} SET ${cotKhac} = ${cotKhac} WHERE rowid = ?`, rXoa).changes, 1, `${b}: sau khôi phục sửa được`);
  }
});

test("đường thật (không gỡ trigger nào): đặt gấp chặng, huỷ hành khách, sửa dịch vụ của đơn đã xác nhận trong Thùng rác → da_xoa, dòng không đổi; đơn sinh đôi còn sống → được", () => {
  const db = openDb();
  const song = donCoChang(db);
  const xoa = donCoChang(db);
  thungRac(db, xoa.id);
  const datGap = (leg: string) => run(db, "UPDATE ord_transfer_leg SET short_notice_reason = 'KHACH_DOI_GIO', short_notice_by = 's-gap', short_notice_at = ?, short_notice_lead_minutes = 360, updated_at = ? WHERE id = ?", AT2, AT2, leg);
  const huyKhach = (k: string) => run(db, "UPDATE ord_passenger SET voided_at = ?, updated_at = ? WHERE id = ?", AT2, AT2, k);
  const suaDv = (o: Don) => run(db, "UPDATE order_service SET note = 'Đổi ghi chú' WHERE id = ?", o.svc);
  const chup = () => ({
    leg: db.prepare("SELECT * FROM ord_transfer_leg WHERE order_id = ? ORDER BY id").all(xoa.id).map((r) => ({ ...(r as object) })),
    pax: db.prepare("SELECT * FROM ord_passenger WHERE order_id = ? ORDER BY id").all(xoa.id).map((r) => ({ ...(r as object) })),
    sv: db.prepare("SELECT * FROM order_service WHERE order_id = ? ORDER BY id").all(xoa.id).map((r) => ({ ...(r as object) })),
  });
  const truoc = chup();
  chan(() => datGap(xoa.legs[0]!), "đặt gấp chặng của đơn đã xoá");
  chan(() => huyKhach(xoa.khach[0]!), "huỷ hành khách của đơn đã xoá");
  chan(() => suaDv(xoa), "sửa dịch vụ của đơn đã xoá");
  assert.deepEqual(chup(), truoc);
  assert.equal(datGap(song.legs[0]!).changes, 1);
  assert.equal(huyKhach(song.khach[0]!).changes, 1);
  assert.equal(suaDv(song).changes, 1);
});

/**
 * Khảo sát 02/12 (A1 — «một RAISE trong lô Cron làm hỏng cả lô cho MỌI đơn»): mọi câu UPDATE trên các bảng của CHAN_SUA_DON_DA_XOA trong mã máy chủ (đếm sau khi bỏ chú thích) đều là
 * câu theo MỘT đơn của một lệnh người bấm (WHERE theo mã đơn / mã dòng của đơn), không câu nào chạy trong Cron (`scheduled` của src/index.ts: đồng bộ danh mục, dọn ảnh vé, nhắc hạn
 * Trả sau, dọn phiếu đăng ký, soát tiền — không cái nào sửa các bảng này) hay lô nhiều đơn. Thêm / bớt câu ⇒ đỏ ⇒ rà lại: câu chạy theo lô / theo giờ phải lọc đơn đã xoá NGAY TRONG
 * câu (điều kiện SQL đọc v_ord_order_trash) và có bài chứng minh lô vẫn chạy khi có một đơn đã xoá lẫn trong đó.
 */
const CAU_SUA_BANG_CON: Record<string, Record<string, number>> = {
  "modules/dispatch/ban-hang.ts": { dsp_sales_owner: 1, dsp_sales_invite: 3 },
  "modules/dispatch/repository.ts": { dsp_assignment: 3 },
  "modules/orders/chang-hanh-khach-repo.ts": { ord_transfer_leg: 9, order_service: 1, ord_passenger: 1, ord_member_submit: 3 },
  "modules/orders/huy-don-repo.ts": { ord_member_submit: 1 },
  "modules/orders/repository.ts": { order_service: 1 },
  "modules/orders/xac-nhan-repo.ts": { ord_confirm_request: 1, ord_transfer_leg: 3, order_service: 3 },
};
test("khảo sát câu sửa bảng con (A1): đúng danh sách CAU_SUA_BANG_CON — câu mới phải được rà «chạy theo lô / theo giờ?» trước khi thêm", () => {
  const re = new RegExp(`\\bUPDATE\\s+(?:OR\\s+\\w+\\s+)?(${CHAN_SUA_DON_DA_XOA.join("|")})\\b`, "gi");
  const thay: Record<string, Record<string, number>> = {};
  for (const f of maMayChu()) {
    for (const m of boChuThichMa(readFileSync(f, "utf8")).matchAll(re)) {
      const k = f.slice(SRC.length);
      (thay[k] ??= {})[m[1]!] = (thay[k]?.[m[1]!] ?? 0) + 1;
    }
  }
  assert.deepEqual(thay, CAU_SUA_BANG_CON);
  // Không câu sửa nào dựng tên bảng động (`UPDATE ${…}`) — bộ đếm trên không thấy được.
  assert.deepEqual(maMayChu().filter((f) => /\bUPDATE\s+(?:OR\s+\w+\s+)?\$\{/i.test(boChuThichMa(readFileSync(f, "utf8")))).map((f) => f.slice(SRC.length)), []);
  // Cron không gọi thẳng câu nào của các tệp trên.
  const goc = boChuThichMa(readFileSync(join(SRC, "index.ts"), "utf8"));
  const cron = goc.slice(goc.indexOf("async scheduled("));
  assert.ok(cron.length > 0 && !re.test(cron), "Cron của src/index.ts không được chứa câu sửa bảng con");
});
