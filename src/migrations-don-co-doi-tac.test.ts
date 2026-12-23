// Migration *_don_co_doi_tac.sql (ADR-0250 Đ1, Đ4, Đ7): cột `orders.booker_partner_snapshot` (dấu «đơn đối tác» chụp theo đơn), điền đơn cũ bằng biểu thức CŨ
// (phán quyết B3-R6: vai mở có trong danh sách được hưởng, KHÔNG vế công ty chủ — giữ đúng cách bốn nơi đọc tính trước bản này), trigger gác dấu, loại đối tác
// «Khách lẻ» (`LD_MUA_MOI`) gieo SAU bước điền, hai view «khách thuần» coi «Khách lẻ» như Khách hàng, mốc kiểm R-ORD-BD1.
// Chạy thật trên SQLite mọi migration; SQL chạy tay (không qua mã ứng dụng) cũng bị chặn. Tên, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { LOAI_NGUOI_MUA_MOI } from "./shared/roles.ts";

const DIR = new URL("../migrations/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const FILE = files.find((f) => f.endsWith("_don_co_doi_tac.sql"));
const AT = "2026-12-09T03:00:00.000Z";
type V = string | number | null;
const open = (list: string[]) => {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const f of list) db.exec(readFileSync(new URL(f, DIR), "utf8"));
  return db;
};
const run = (db: DatabaseSync, sql: string, ...a: V[]) => db.prepare(sql).run(...a);
const one = <T>(db: DatabaseSync, sql: string, ...a: V[]) => db.prepare(sql).get(...a) as T;
const dau = (db: DatabaseSync, id: string) => one<{ d: number | null }>(db, "SELECT booker_partner_snapshot AS d FROM orders WHERE id = ?", id).d;

let n = 0;
function hoSo(db: DatabaseSync, kind: "PERSON" | "ORGANIZATION" = "PERSON"): string {
  const p = `pty-${++n}`;
  run(db, "INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)", p, kind, `Hồ Sơ ${n}`, AT, AT);
  return p;
}
function vai(db: DatabaseSync, p: string, code: string): string {
  const r = `r-${++n}`;
  run(db, "INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, '2026-01-01', ?, ?)", r, p, code, AT, AT);
  return r;
}
function seedStaff(db: DatabaseSync) {
  run(db, "INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('pty-s1', 'PERSON', 'Nhân Viên', 1, ?, ?)", AT, AT);
  run(db, "INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES ('s1', '', '0900000001', 'x', 'sales', 1, ?, 'pty-s1')", AT);
}
/** Đơn nháp một dịch vụ, bên đặt `ben`; `xacNhan` ⇒ chuyển sang confirmed (câu tay, không ghi dấu — như đơn trước bản này). */
function seedOrder(db: DatabaseSync, id: string, ben: string | null, xacNhan: boolean) {
  run(db, `INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, booker_party_id, created_at, updated_at)
    VALUES (?, ?, 's1', 'draft', 'Khách Giả', '0900000009', 100000, 100000, 100000, ?, ?, ?)`, id, `TD-${id}`, ben, AT, AT);
  run(db, "INSERT INTO order_service (id, order_id, name, unit, pax_adult, depart_date) VALUES (?, ?, 'Tour', 'perPax', 1, '2026-12-20')", `${id}-svc`, id);
  run(db, "INSERT INTO order_item (id, order_id, service_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, 'Người lớn', 1, 100000, 100000)", `${id}-it`, id, `${id}-svc`);
  if (xacNhan) run(db, "UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ? WHERE id = ?", AT, AT, id);
}
/** Hồ sơ công ty chủ: dùng hồ sơ gieo sẵn (0030) nếu có, không thì dựng. */
function congTyChu(db: DatabaseSync): string {
  const c = one<{ party_id: string } | undefined>(db, "SELECT party_id FROM v_pty_owner_company");
  if (c) return c.party_id;
  const p = hoSo(db, "ORGANIZATION");
  vai(db, p, "OWNER_COMPANY");
  return p;
}

test("có đúng một tệp migration *_don_co_doi_tac.sql; hằng LOAI_NGUOI_MUA_MOI = LD_MUA_MOI", () => {
  assert.ok(FILE, "thiếu migrations/*_don_co_doi_tac.sql");
  assert.equal(files.filter((f) => f.endsWith("_don_co_doi_tac.sql")).length, 1);
  assert.equal(LOAI_NGUOI_MUA_MOI, "LD_MUA_MOI");
});

test("điền dấu cho đơn đã rời nháp theo biểu thức CŨ (B3-R6), kể cả đơn đã «Đối tác đã trả đủ» và đơn ở Thùng rác; nháp giữ NULL; gắn «Khách lẻ» sau đó không đổi dấu đơn cũ", () => {
  assert.ok(FILE);
  const db = open(files.filter((f) => f < FILE));
  seedStaff(db);
  const daiLy = hoSo(db, "ORGANIZATION");
  vai(db, daiLy, "TRAVEL_AGENCY");
  const khach = hoSo(db);
  vai(db, khach, "CUSTOMER");
  const ctc = congTyChu(db);
  let coCaCongTyChu = true;
  try {
    vai(db, ctc, "TRAVEL_AGENCY");
  } catch (e) {
    coCaCongTyChu = false; // trigger cấm công ty chủ mang vai được hưởng ⇒ bỏ ca (ghi ở báo cáo).
    console.log(`bỏ ca công ty chủ: ${(e as Error).message}`);
  }
  seedOrder(db, "dl-xn", daiLy, true);
  seedOrder(db, "khong-ben", null, true);
  seedOrder(db, "khach-xn", khach, true);
  if (coCaCongTyChu) seedOrder(db, "ctc-xn", ctc, true);
  seedOrder(db, "dl-nhap", daiLy, false);
  seedOrder(db, "khach-nhap", khach, false);
  seedOrder(db, "dl-huy", daiLy, true);
  run(db, `INSERT INTO ord_cancel_reason (id, order_id, reason_code, group_code, cancelled_date, created_at, created_by, updated_at, updated_by)
    VALUES ('cr1', 'dl-huy', 'KHACH_HUY', 'KHACH', '2026-12-09', ?, 's1', ?, 's1')`, AT, AT);
  run(db, "UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = 'dl-huy'", AT);
  seedOrder(db, "dl-giao", daiLy, true);
  run(db, "UPDATE orders SET delivered_at = ?, delivered_by = 's1' WHERE id = 'dl-giao'", AT);
  seedOrder(db, "dl-rac", daiLy, true);
  run(db, `INSERT INTO ord_order_trash (id, order_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
    VALUES ('t1', 'dl-rac', ?, 's1', 'Đơn thử', ?, 's1', ?, 's1')`, AT, AT, AT);

  db.exec(readFileSync(new URL(FILE, DIR), "utf8"));

  assert.equal(dau(db, "dl-xn"), 1, "đơn đại lý đã xác nhận");
  assert.equal(dau(db, "khong-ben"), 0, "đơn không bên đặt");
  assert.equal(dau(db, "khach-xn"), 0, "bên đặt chỉ mang vai Khách hàng");
  if (coCaCongTyChu) assert.equal(dau(db, "ctc-xn"), 1, "bên đặt là công ty chủ mang vai được hưởng: giữ như hôm nay (B3-R6)");
  assert.equal(dau(db, "dl-nhap"), null, "nháp");
  assert.equal(dau(db, "khach-nhap"), null, "nháp");
  assert.equal(dau(db, "dl-huy"), 1, "đơn đã huỷ cũng rời nháp");
  assert.equal(dau(db, "dl-giao"), 1, "đơn đã «Đối tác đã trả đủ»");
  assert.equal(dau(db, "dl-rac"), 1, "đơn ở Thùng rác");

  vai(db, khach, LOAI_NGUOI_MUA_MOI);
  assert.equal(dau(db, "khach-xn"), 0, "gắn «Khách lẻ» cho hồ sơ khách cũ không đổi dấu đơn đã xác nhận");
});

test("trigger gác dấu: NULL → giá trị chỉ trong câu draft → confirmed; không về NULL; 0 ↔ 1 được", () => {
  const db = open(files);
  seedStaff(db);
  const daiLy = hoSo(db, "ORGANIZATION");
  vai(db, daiLy, "TRAVEL_AGENCY");
  seedOrder(db, "a", daiLy, false);
  assert.throws(() => run(db, "UPDATE orders SET booker_partner_snapshot = 1 WHERE id = 'a'"), /booker_partner_snapshot_locked/, "gắn dấu cho nháp không kèm xác nhận");
  assert.throws(() => run(db, "UPDATE orders SET booker_partner_snapshot = 2, status = 'confirmed', confirmed_at = ? WHERE id = 'a'", AT), /CHECK/, "giá trị lạ");
  run(db, "UPDATE orders SET booker_partner_snapshot = 1, status = 'confirmed', confirmed_at = ?, updated_at = ? WHERE id = 'a'", AT, AT);
  assert.equal(dau(db, "a"), 1);
  assert.throws(() => run(db, "UPDATE orders SET booker_partner_snapshot = NULL WHERE id = 'a'"), /booker_partner_snapshot_locked/, "gỡ dấu");
  run(db, "UPDATE orders SET booker_partner_snapshot = 0 WHERE id = 'a'");
  assert.equal(dau(db, "a"), 0, "«Đổi khách» chụp lại 1 → 0");
  run(db, "UPDATE orders SET booker_partner_snapshot = 1 WHERE id = 'a'");
  assert.equal(dau(db, "a"), 1);
  // Đơn xác nhận không kèm dấu (câu tay) vẫn qua — dấu NULL; sau đó không gắn lẻ được.
  seedOrder(db, "b", daiLy, true);
  assert.equal(dau(db, "b"), null);
  assert.throws(() => run(db, "UPDATE orders SET booker_partner_snapshot = 1 WHERE id = 'b'"), /booker_partner_snapshot_locked/, "gắn lẻ sau xác nhận");
});

test("khoá «Đối tác đã trả đủ» và khoá Thùng rác phủ cột mới", () => {
  const db = open(files);
  seedStaff(db);
  const daiLy = hoSo(db, "ORGANIZATION");
  vai(db, daiLy, "TRAVEL_AGENCY");
  seedOrder(db, "g", daiLy, false);
  run(db, "UPDATE orders SET booker_partner_snapshot = 1, status = 'confirmed', confirmed_at = ?, updated_at = ? WHERE id = 'g'", AT, AT);
  run(db, "UPDATE orders SET delivered_at = ?, delivered_by = 's1' WHERE id = 'g'", AT);
  assert.throws(() => run(db, "UPDATE orders SET booker_partner_snapshot = 0 WHERE id = 'g'"), /order_delivered/);
  seedOrder(db, "r", daiLy, false);
  run(db, "UPDATE orders SET booker_partner_snapshot = 1, status = 'confirmed', confirmed_at = ?, updated_at = ? WHERE id = 'r'", AT, AT);
  run(db, `INSERT INTO ord_order_trash (id, order_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
    VALUES ('t2', 'r', ?, 's1', 'Đơn thử', ?, 's1', ?, 's1')`, AT, AT, AT);
  assert.throws(() => run(db, "UPDATE orders SET booker_partner_snapshot = 0 WHERE id = 'r'"), /da_xoa/);
});

test("gieo loại «Khách lẻ»: một dòng pty_role_type nhóm OTHER, cờ loại đối tác, đang bật; một dòng prc_beneficiary_role đang bật; mốc R-ORD-BD1", () => {
  const db = open(files);
  const t = db.prepare("SELECT code, name, role_group, is_partner_label, active FROM pty_role_type WHERE code = 'LD_MUA_MOI'").all() as { name: string; role_group: string; is_partner_label: number; active: number }[];
  assert.equal(t.length, 1);
  assert.deepEqual({ ...t[0] }, { code: "LD_MUA_MOI", name: "Khách lẻ", role_group: "OTHER", is_partner_label: 1, active: 1 });
  const b = db.prepare("SELECT active FROM prc_beneficiary_role WHERE role_type_code = 'LD_MUA_MOI'").all() as { active: number }[];
  assert.deepEqual(b.map((x) => x.active), [1]);
  assert.equal(one<{ c: number }>(db, "SELECT count(*) AS c FROM ord_audit_cutoff WHERE code = 'R-ORD-BD1'").c, 1);
});

test("hai view «khách thuần» (ADR-0250 Đ7, B3-R2): «Khách lẻ» được coi như Khách hàng", () => {
  const db = open(files);
  const inView = (v: string, p: string) => one<{ c: number }>(db, `SELECT count(*) AS c FROM ${v} WHERE party_id = ?`, p).c === 1;
  const chiMuaMoi = hoSo(db);
  vai(db, chiMuaMoi, LOAI_NGUOI_MUA_MOI);
  const caHai = hoSo(db);
  vai(db, caHai, "CUSTOMER");
  vai(db, caHai, LOAI_NGUOI_MUA_MOI);
  const chiKhach = hoSo(db);
  vai(db, chiKhach, "CUSTOMER");
  const muaMoiVaDaiLy = hoSo(db);
  vai(db, muaMoiVaDaiLy, LOAI_NGUOI_MUA_MOI);
  vai(db, muaMoiVaDaiLy, "COLLABORATOR");
  for (const p of [chiMuaMoi, caHai, chiKhach]) {
    assert.ok(inView("v_pty_khach_thuan", p), `${p} là khách thuần`);
    assert.ok(!inView("v_pty_co_vai_khac_khach", p), `${p} không «có vai khác khách»`);
  }
  assert.ok(!inView("v_pty_khach_thuan", muaMoiVaDaiLy));
  assert.ok(inView("v_pty_co_vai_khac_khach", muaMoiVaDaiLy));
});
