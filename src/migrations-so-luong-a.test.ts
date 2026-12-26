// Kiểm migration *_so_luong_a_va_phieu_thu.sql, phần L1 (ADR-0283 Đ1, ADR-0284 Đ3–Đ4): dấu luật sổ của đơn, số «nhờ Tour Đảo thu hộ», khoá hai số của khách theo TỪNG trạng thái,
// mốc bắt đầu, hai loại dòng sổ, view công bố. Chèn/sửa THẲNG bằng SQL: chứng minh luật nằm ở CSDL. Tệp tìm theo ĐUÔI tên (số đặt lại lúc gộp). Tên, SĐT là GIẢ.
// Khoá «đơn đã xong» phủ mọi cột: NT-R6, NT-R6b, NT-R6c ở src/migrations-orders-da-giao.test.ts; khoá Thùng rác phủ mọi cột: cotLotThungRac ở src/migrations-thung-rac-don.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { gieoLyDoHuy } from "../tests/audit/huy-don.mjs"; // tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts

const DIR = new URL("../migrations/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const FILE = files.find((f) => f.endsWith("_so_luong_a_va_phieu_thu.sql"))!;
const sqlOf = (f: string) => readFileSync(new URL(f, DIR), "utf8");
const AT = "2026-12-25T03:00:00.000Z";
type V = string | number | null;
type Row = Record<string, unknown>;
const run = (db: DatabaseSync, sql: string, ...a: V[]) => db.prepare(sql).run(...a);
const hang = (db: DatabaseSync, sql: string, ...a: V[]): Row[] => db.prepare(sql).all(...a).map((r) => ({ ...(r as Row) }));
const mo = (list: string[]) => { const db = new DatabaseSync(":memory:"); db.exec("PRAGMA foreign_keys = OFF"); for (const f of list) db.exec(sqlOf(f)); return db; };
// Dựng từ mọi migration mất gần một giây: dựng MỘT bản mẫu cho cả tệp rồi chép (mỗi bài vẫn một cơ sở dữ liệu riêng).
const TAM = mkdtempSync(join(tmpdir(), "so-luong-a-"));
process.on("exit", () => rmSync(TAM, { recursive: true, force: true }));
let soBan = 0;
const moSau = () => {
  const mau = join(TAM, "mau.sqlite");
  if (soBan === 0) mo(files).exec(`VACUUM INTO '${mau}'`);
  const ban = join(TAM, `${++soBan}.sqlite`);
  copyFileSync(mau, ban);
  const db = new DatabaseSync(ban);
  db.exec("PRAGMA journal_mode = MEMORY; PRAGMA synchronous = OFF; PRAGMA foreign_keys = OFF");
  return db;
};
const chan = (db: DatabaseSync, re: RegExp, sql: string, ...a: V[]) => assert.throws(() => run(db, sql, ...a), re, sql);

/** Đơn nháp một dịch vụ 100.000 ₫. */
function nhap(db: DatabaseSync, id: string, them: { khai?: number } = {}) {
  run(db, `INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, declared_deposit, booker_party_id, created_at, updated_at)
    VALUES (?, ?, 's1', 'draft', 'Khách Giả', '0900000009', 100000, 100000, 100000, ?, 'dt', ?, ?)`, id, `TD-${id}`, them.khai ?? 0, AT, AT);
  run(db, "INSERT INTO order_service (id, order_id, name, unit, pax_adult, depart_date) VALUES (?, ?, 'Tour Giả', 'perPax', 1, '2026-12-30')", `${id}-sv`, id);
  run(db, "INSERT INTO order_item (id, order_id, service_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, 'Người lớn', 1, 100000, 100000)", `${id}-it`, id, `${id}-sv`);
}
const xacNhan = (db: DatabaseSync, id: string, dau: V, phi: V = dau) =>
  run(db, "UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ?, transfer_fee_on_booker = ?, agent_ledger_basis = ? WHERE id = ?", AT, AT, phi, dau, id);
const choXacNhan = (db: DatabaseSync, id: string) => {
  const cot = hang(db, "PRAGMA table_info(ord_confirm_request)").filter((c) => c.notnull === 1 && c.dflt_value === null).map((c) => String(c.name));
  const gt: Record<string, V> = { id: `yc-${id}`, order_id: id };
  run(db, `INSERT INTO ord_confirm_request (${cot.join(", ")}) VALUES (${cot.map(() => "?").join(", ")})`, ...cot.map((c) => gt[c] ?? (/_at$/.test(c) ? AT : "x")));
};
const giao = (db: DatabaseSync, id: string) => run(db, "UPDATE orders SET delivered_at = ?, delivered_by = 's1', updated_at = ? WHERE id = ?", AT, AT, id);
const xong = (db: DatabaseSync, id: string) => run(db, "UPDATE orders SET completed_at = ?, completed_by = 's1', updated_at = ? WHERE id = ?", AT, AT, id);
const huy = (db: DatabaseSync, id: string) => { gieoLyDoHuy(db, id); run(db, "UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ?", AT, id); };

test("đúng một tệp; chỉ thêm: không câu UPDATE dữ liệu, không DELETE; mỗi tên trigger đúng một câu CREATE", () => {
  assert.equal(files.filter((f) => f.endsWith("_so_luong_a_va_phieu_thu.sql")).length, 1);
  const sql = sqlOf(FILE).replace(/^--.*$/gm, "");
  assert.doesNotMatch(sql, /^\s*(UPDATE|DELETE)\b/im);
  const ten = [...sql.matchAll(/CREATE TRIGGER (\w+)/g)].map((m) => m[1]!);
  assert.ok(ten.length >= 8, "chống bài rỗng");
  assert.deepEqual(ten.filter((t, i) => ten.indexOf(t) !== i), []);
});

test("áp lên dữ liệu có sẵn: mọi giá trị cột cũ của orders giữ nguyên; đơn cũ mang dấu trống, thu hộ 0; bảng mốc rỗng", () => {
  const db = mo(files.filter((f) => f < FILE));
  nhap(db, "n", { khai: 30_000 });
  nhap(db, "xn"); run(db, "UPDATE orders SET status = 'confirmed', confirmed_at = ?, transfer_fee_on_booker = 1 WHERE id = 'xn'", AT);
  nhap(db, "gi"); run(db, "UPDATE orders SET status = 'confirmed', confirmed_at = ? WHERE id = 'gi'", AT); giao(db, "gi");
  const truoc = hang(db, "SELECT * FROM orders ORDER BY id");
  db.exec(sqlOf(FILE));
  assert.deepEqual(hang(db, "SELECT * FROM orders ORDER BY id"), truoc.map((r) => ({ ...r, agent_ledger_basis: null, collect_on_behalf_amount: 0, collect_on_behalf_reviewed: 0 })));
  assert.deepEqual(hang(db, "SELECT * FROM bil_ledger_basis_start"), []);
});

/** Hai trigger dựng lại, so chữ với định nghĩa MỚI NHẤT đứng trước: bỏ đúng phần thêm thì phải trùng từng chữ (không rơi, không đổi một cột cũ nào). */
test("trigger dựng lại chép đúng định nghĩa mới nhất: bỏ phần thêm của migration này thì trùng bản trước", () => {
  const sqlTr = (db: DatabaseSync, ten: string) => String(hang(db, "SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = ?", ten)[0]!.sql).replace(/\s+/g, " ");
  const cu = mo(files.filter((f) => f < FILE));
  const moi = mo(files.filter((f) => f <= FILE)); // tới đúng migration này: 0243 (ADR-0288) dựng lại các trigger đó lần nữa, có bài so riêng
  const CAC_COT = " AND NEW.agent_ledger_basis IS OLD.agent_ledger_basis AND NEW.collect_on_behalf_amount IS OLD.collect_on_behalf_amount AND NEW.collect_on_behalf_reviewed IS OLD.collect_on_behalf_reviewed";
  const khoa = sqlTr(moi, "orders_delivered_lock");
  assert.equal(khoa.split(CAC_COT).length - 1, 3, "ba trường hợp được phép đều canh các cột mới");
  const ba = khoa.indexOf(" AND NOT (OLD.agent_ledger_basis IS 1");
  assert.ok(ba > 0);
  assert.equal((khoa.slice(0, ba) + khoa.slice(khoa.indexOf(" BEGIN SELECT"))).replaceAll(CAC_COT, ""), sqlTr(cu, "orders_delivered_lock"));
  assert.equal(sqlTr(moi, "orders_trash_frozen_update").replace(", agent_ledger_basis, collect_on_behalf_amount, collect_on_behalf_reviewed", ""), sqlTr(cu, "orders_trash_frozen_update"));
  assert.equal(sqlTr(moi, "orders_declared_deposit_locked").replace(/ AND NOT \(OLD\.agent_ledger_basis IS 1 .*?OLD\.completed_at IS NULL\)/, ""), sqlTr(cu, "orders_declared_deposit_locked"));
});

test("dấu: chỉ NULL → 0 / 1 trong chính câu xác nhận; không đổi, không về NULL; đơn mới không mang sẵn; CHECK chỉ 0 / 1", () => {
  const db = moSau();
  nhap(db, "a");
  for (const d of [0, 1]) chan(db, /agent_ledger_basis_locked:/, `UPDATE orders SET agent_ledger_basis = ${d} WHERE id = 'a'`);
  chan(db, /CHECK/, "UPDATE orders SET status = 'confirmed', transfer_fee_on_booker = 1, agent_ledger_basis = 2 WHERE id = 'a'");
  xacNhan(db, "a", 1);
  for (const d of ["0", "NULL"]) chan(db, /agent_ledger_basis_locked:/, `UPDATE orders SET agent_ledger_basis = ${d} WHERE id = 'a'`);
  nhap(db, "b"); xacNhan(db, "b", 0);
  for (const d of ["1", "NULL"]) chan(db, /agent_ledger_basis_locked:/, `UPDATE orders SET agent_ledger_basis = ${d}, transfer_fee_on_booker = transfer_fee_on_booker WHERE id = 'b'`);
  nhap(db, "c"); xacNhan(db, "c", null, 1);
  chan(db, /agent_ledger_basis_locked:/, "UPDATE orders SET agent_ledger_basis = 1 WHERE id = 'c'");
  chan(db, /agent_ledger_basis_locked:/, `INSERT INTO orders (id, order_code, staff_id, customer_name, customer_phone, created_at, updated_at, agent_ledger_basis) VALUES ('m', 'TD-m', 's1', 'K', '0900000009', '${AT}', '${AT}', 0)`);
});

test("dấu đã có thì không đổi được KỂ CẢ trong câu xác nhận (nháp mang sẵn dấu chỉ có khi lớp chặn lúc chèn bị gỡ — hai lớp độc lập)", () => {
  const db = moSau();
  db.exec("DROP TRIGGER orders_agent_ledger_basis_insert");
  nhap(db, "a");
  run(db, `INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, created_at, updated_at, agent_ledger_basis)
    VALUES ('m', 'TD-m', 's1', 'draft', 'K', '0900000009', 100000, 100000, 100000, ?, ?, 0)`, AT, AT);
  run(db, "UPDATE order_service SET order_id = 'm' WHERE order_id = 'a'");
  run(db, "UPDATE order_item SET order_id = 'm' WHERE order_id = 'a'");
  assert.throws(() => xacNhan(db, "m", 1), /agent_ledger_basis_locked:/);
  assert.throws(() => xacNhan(db, "m", null, 1), /agent_ledger_basis_locked:/);
  xacNhan(db, "m", 0, 1);
});

test("mọi đơn dấu 1 mang dấu phí đưa đón 1: xác nhận với dấu sổ 1 mà dấu phí 0 hoặc trống bị chặn; dấu sổ 0 đi với dấu phí nào cũng được", () => {
  const db = moSau();
  nhap(db, "a");
  assert.throws(() => xacNhan(db, "a", 1, 0), /agent_ledger_basis_locked:/);
  assert.throws(() => xacNhan(db, "a", 1, null), /agent_ledger_basis_locked:/);
  xacNhan(db, "a", 1, 1);
  nhap(db, "b"); xacNhan(db, "b", 0, 1);
  nhap(db, "c"); xacNhan(db, "c", 0, 0);
});

// ADR-0284 Đ4 mục 1, 4. K = declared_deposit, X = collect_on_behalf_amount. Mỗi dòng: trạng thái dựng, dấu lúc xác nhận (undefined = còn nháp), K đổi được không, X đổi được không.
type Dung = (db: DatabaseSync, id: string) => void;
const TRANG_THAI: [string, Dung, boolean, boolean][] = [
  ["nháp chưa gửi", () => {}, true, true],
  ["nháp đang chờ xác nhận", choXacNhan, false, false],
  ["nháp đã huỷ", huy, false, false],
  ["dấu 1, đã xác nhận", (db, id) => { xacNhan(db, id, 1); }, true, true],
  ["dấu 1, đã chốt, chưa Hoàn thành", (db, id) => { xacNhan(db, id, 1); giao(db, id); }, true, false],
  ["dấu 1, Hoàn thành", (db, id) => { xacNhan(db, id, 1); giao(db, id); xong(db, id); }, false, false],
  ["dấu 1, đã huỷ", (db, id) => { xacNhan(db, id, 1); huy(db, id); }, false, false],
  ...([0, null] as const).flatMap((d): [string, Dung, boolean, boolean][] => [
    [`dấu ${d}, đã xác nhận`, (db, id) => { xacNhan(db, id, d, 1); }, false, false],
    [`dấu ${d}, đã chốt`, (db, id) => { xacNhan(db, id, d, 1); giao(db, id); }, false, false],
    [`dấu ${d}, đã huỷ`, (db, id) => { xacNhan(db, id, d, 1); huy(db, id); }, false, false],
  ]),
];
for (const [ten, dungTt, k, x] of TRANG_THAI) {
  test(`khoá hai số của khách — ${ten}: «khách đã trả» ${k ? "đổi được" : "khoá"}, «nhờ thu hộ» ${x ? "đổi được" : "khoá"}`, () => {
    const db = moSau();
    nhap(db, "o", { khai: 30_000 });
    dungTt(db, "o");
    for (const [cot, duoc, ma] of [["declared_deposit", k, /declared_deposit_locked:|order_delivered:/], ["collect_on_behalf_amount", x, /collect_on_behalf_locked:|order_delivered:/]] as const) {
      const cau = `UPDATE orders SET ${cot} = 50000, updated_at = '2026-12-26T00:00:00.000Z' WHERE id = 'o'`;
      if (duoc) assert.equal(run(db, cau).changes, 1, cot); else chan(db, ma, cau);
      run(db, `UPDATE orders SET ${cot} = ${cot} WHERE id = 'khong-co'`);
    }
  });
}

test("đo RIÊNG từng khoá (gỡ mọi trigger khác của orders): mỗi khoá tự đủ ở mọi trạng thái, không nhờ khoá sau chốt hay luật chuyển trạng thái che hộ", () => {
  for (const [cot, trigger, ma, viTri] of [["declared_deposit", "orders_declared_deposit_locked", /declared_deposit_locked:/, 2], ["collect_on_behalf_amount", "orders_collect_on_behalf_locked", /collect_on_behalf_locked:/, 3]] as const) {
    for (const tt of TRANG_THAI) {
      const db = moSau();
      nhap(db, "o", { khai: 30_000 });
      tt[1](db, "o");
      for (const t of hang(db, "SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'orders' AND name <> ?", trigger)) db.exec(`DROP TRIGGER "${String(t.name)}"`);
      const cau = `UPDATE orders SET ${cot} = 50000 WHERE id = 'o'`;
      if (tt[viTri]) assert.equal(run(db, cau).changes, 1, `${cot} — ${tt[0]}`); else chan(db, ma, cau);
      if (tt[0] === "dấu 1, đã huỷ") chan(db, ma, `UPDATE orders SET status = 'confirmed', ${cot} = 50000 WHERE id = 'o'`); // «hồi sinh» đơn huỷ kèm đổi số
    }
  }
});

test("đơn dấu 1: đổi hai số trong CÙNG câu huỷ hoặc câu chốt / Hoàn thành bị chặn (lệnh sửa số đứng riêng)", () => {
  const db = moSau();
  nhap(db, "o"); xacNhan(db, "o", 1); gieoLyDoHuy(db, "o");
  chan(db, /declared_deposit_locked:/, "UPDATE orders SET status = 'cancelled', declared_deposit = 1 WHERE id = 'o'");
  chan(db, /collect_on_behalf_locked:/, "UPDATE orders SET status = 'cancelled', collect_on_behalf_amount = 1 WHERE id = 'o'");
  giao(db, "o");
  chan(db, /order_delivered:/, "UPDATE orders SET completed_at = ?, completed_by = 's1', declared_deposit = 1 WHERE id = 'o'", AT);
});

test("«nhờ thu hộ»: mặc định 0; số âm, số lẻ, chữ, trống đều bị chặn; số tròn kiểu thực (D1) lưu thành số nguyên", () => {
  const db = moSau();
  nhap(db, "o");
  assert.equal(hang(db, "SELECT collect_on_behalf_amount AS x FROM orders")[0]!.x, 0);
  for (const v of [-1, 0.5, "chữ", null]) chan(db, /CHECK|NOT NULL/, "UPDATE orders SET collect_on_behalf_amount = ? WHERE id = 'o'", v);
  run(db, "UPDATE orders SET collect_on_behalf_amount = ? WHERE id = 'o'", 550_000);
  assert.deepEqual(hang(db, "SELECT collect_on_behalf_amount AS x, typeof(collect_on_behalf_amount) AS t FROM orders")[0], { x: 550_000, t: "integer" });
});

test("mốc bắt đầu: chỉ thêm; ngày trống (dừng) được; ngày trước hôm ghi (giờ Việt Nam) bị chặn; ngày sai dạng bị chặn", () => {
  const db = moSau();
  const them = (id: string, ngay: V, luc: string) => run(db, "INSERT INTO bil_ledger_basis_start (id, start_date, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?)", id, ngay, luc, luc, luc);
  const KHUYA = "2026-12-25T18:00:00.000Z"; // 01:00 ngày 26/12 giờ Việt Nam
  assert.throws(() => them("a", "2026-12-25", KHUYA), /CHECK/, "hôm qua theo giờ Việt Nam (dù giờ UTC còn là 25/12)");
  them("b", "2026-12-26", KHUYA);
  them("c", null, "2026-12-25T18:00:00.001Z");
  for (const la of ["2027-02-30", "26/12/2026", ""]) assert.throws(() => them("d", la, "2026-12-25T18:00:00.002Z"), /CHECK/, la);
  assert.throws(() => them("e", "2027-01-01", KHUYA), /UNIQUE/, "hai dòng cùng mốc giờ");
  chan(db, /bil_append_only:/, "UPDATE bil_ledger_basis_start SET start_date = NULL WHERE id = 'b'");
  chan(db, /bil_append_only:/, "DELETE FROM bil_ledger_basis_start WHERE id = 'b'");
});

test("hai loại dòng sổ đúng tên chủ duyệt; view công bố chỉ khoá + dấu (không lộ hai số của khách cho billing)", () => {
  const db = moSau();
  assert.deepEqual(hang(db, "SELECT code, name, active FROM bil_debt_kind WHERE code IN ('MUA_GIA_DAI_LY', 'THU_HO') ORDER BY code"), [
    { code: "MUA_GIA_DAI_LY", name: "Đối tác phải trả theo giá đại lý", active: 1 }, { code: "THU_HO", name: "Tour Đảo đã thu hộ", active: 1 },
  ]);
  assert.deepEqual(hang(db, "PRAGMA table_info(v_ord_so_luong_a)").map((c) => c.name), ["id", "agent_ledger_basis"]);
});

// ---- Lát L2: lớp cơ sở dữ liệu của ADR-0283 Đ2 (7) và dấu chờ của ADR-0287. `dt` = bên đặt, `nv` = nhân viên, `ct` = Công ty chủ (0045/0112 đọc view công bố của parties). ----
const chuyenChu = (db: DatabaseSync): string => String(hang(db, "SELECT party_id FROM v_pty_owner_company LIMIT 1")[0]!.party_id);
let soThu = 0;
const themThu = (db: DatabaseSync, don: string, vai: string, nguoi: string, them: { loai?: string; hinhThuc?: string; dao?: string } = {}): string => {
  const id = `r${++soThu}`;
  run(db, `INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code, occurred_date, reverses_id, note, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, 1000, ?, ?, ?, ?, 'PREPAID', '2026-12-25', ?, NULL, ?, 's1', ?, 's1')`, id, don, them.loai ?? "CUSTOMER_PAYMENT", nguoi, vai, them.hinhThuc ?? "CASH", chuyenChu(db), them.dao ?? null, AT, AT);
  return id;
};
const themDong = (db: DatabaseSync, don: string, loai: string, no: string, co: string, them: { dao?: string; dv?: string } = {}): string => {
  const id = `d${++soThu}`;
  run(db, "INSERT INTO bil_posting (id, kind_code, order_id, reason, occurred_date, created_at, created_by, updated_at, updated_by) VALUES (?, 'REVERSAL', ?, 'Lý do đủ dài', '2026-12-25', ?, 's1', ?, 's1')", `p-${id}`, don, AT, AT);
  run(db, `INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, order_service_id, reverses_line_id, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, ?, 1000, ?, ?, ?, ?, ?, 's1', ?, 's1')`, id, `p-${id}`, no, co, loai, don, them.dv ?? null, them.dao ?? null, AT, AT);
  return id;
};
const baDon = (db: DatabaseSync) => { nhap(db, "m"); xacNhan(db, "m", 1); nhap(db, "k"); xacNhan(db, "k", 0, 1); nhap(db, "t"); xacNhan(db, "t", null, 1); };

test("ADR-0283 Đ2 (7) — khoản thu phía bên đặt: đơn dấu 1 chặn vai bên đặt và mọi vai khi người thu là bên đặt; nhân viên, Công ty, quầy vẫn ghi được; đơn dấu 0 và trống không đổi", () => {
  const db = moSau(); baDon(db);
  const CT = chuyenChu(db);
  const LOI = /partner_side_money:/;
  for (const [vai, nguoi] of [["BOOKER", "dt"], ["BOOKER", "khac"], ["STAFF", "dt"], ["SUPPLIER", "dt"]] as const) {
    assert.throws(() => themThu(db, "m", vai, nguoi), LOI, `${vai} ${nguoi}`);
    for (const don of ["k", "t"]) themThu(db, don, vai, nguoi);
  }
  for (const [vai, nguoi] of [["STAFF", "nv"], ["COMPANY", CT], ["SUPPLIER", "ncc"]] as const) themThu(db, "m", vai, nguoi);
});

test("ADR-0283 Đ2 (7) — dòng ĐẢO vẫn ghi được: khoản và dòng giữ hộ của nhân viên ghi trước khi người đó thành bên đặt; trả lại khách không thuộc lớp này", () => {
  const db = moSau(); baDon(db);
  const CT = chuyenChu(db);
  const thu = themThu(db, "m", "STAFF", "nv");
  const giu = themDong(db, "m", "HELD", "nv", CT);
  run(db, "UPDATE orders SET booker_party_id = 'nv' WHERE id = 'm'");
  assert.throws(() => themThu(db, "m", "STAFF", "nv"), /partner_side_money:/);
  assert.throws(() => themDong(db, "m", "HELD", "nv", CT), /partner_side_money:/);
  db.exec("DROP TRIGGER bil_refund_within_held"); // luật «hoàn trong số đang giữ» không phải việc của bài này
  themThu(db, "m", "STAFF", "nv", { loai: "CUSTOMER_REFUND" });
  themDong(db, "m", "HELD", CT, "nv", { dao: giu });
  themThu(db, "m", "COMPANY", CT);
  themThu(db, "m", "STAFF", "nv", { dao: thu });
});

test("ADR-0283 Đ2 (7) — dòng sổ: đơn dấu 1 chặn giữ hộ của bên đặt (cả hai chiều), hoa hồng, giảm giá bên đặt chịu; giữ hộ của nhân viên, phí đưa đón, khoản nộp vẫn ghi được; đơn dấu 0 và trống không đổi", () => {
  const db = moSau(); baDon(db);
  const CT = chuyenChu(db);
  const LOI = /partner_side_money:/;
  // Lưới số của dòng thương mại (0112) không phải việc của bài này: gỡ để thấy đúng lớp đang đo.
  for (const t of hang(db, "SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'bil_debt_line' AND name LIKE 'bil_debt_line_commercial%'")) db.exec(`DROP TRIGGER ${String(t.name)}`);
  for (const [loai, no, co] of [["HELD", "dt", CT], ["HELD", CT, "dt"], ["HOA_HONG", CT, "dt"], ["HOA_HONG", CT, "ben-khac"], ["GIAM_GIA_BEN_DAT", "dt", CT], ["GIAM_GIA_BEN_DAT", "ben-khac", CT]] as const) {
    assert.throws(() => themDong(db, "m", loai, no, co, { dv: "m-sv" }), LOI, `${loai} ${no}→${co}`);
    for (const don of ["k", "t"]) themDong(db, don, loai, no, co, { dv: `${don}-sv` });
  }
  themDong(db, "m", "HELD", "nv", CT);
  themDong(db, "m", "PHI_DUA_DON", "dt", CT);
});

test("ADR-0287 — dấu chờ trên khoản của nhân viên: chỉ tiền mặt, chỉ đơn dấu 1; các khoản chờ cũ (Công ty thu chuyển khoản, bên đặt, quầy) không đổi", () => {
  const db = moSau(); baDon(db);
  const cho = (rid: string) => run(db, "INSERT INTO bil_receipt_recon (id, receipt_id, kind_code, occurred_date, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'DECLARED', '2026-12-25', ?, 's1', ?, 's1')", `dc-${rid}`, rid, AT, AT);
  const LOI = /recon_receipt_invalid:/;
  cho(themThu(db, "m", "STAFF", "nv"));
  assert.throws(() => cho(themThu(db, "m", "COMPANY", chuyenChu(db))), LOI, "Công ty thu tiền mặt");
  for (const don of ["k", "t"]) {
    assert.throws(() => cho(themThu(db, don, "STAFF", "nv")), LOI, `đơn ${don}`);
    cho(themThu(db, don, "BOOKER", "dt"));
    cho(themThu(db, don, "SUPPLIER", "ncc"));
  }
  db.exec("DROP TRIGGER bil_receipt_partner_cash_only"); // luật «chỉ tiền mặt» của đơn đối tác: gỡ để đo riêng vế hình thức của dấu chờ
  assert.throws(() => cho(themThu(db, "m", "STAFF", "nv", { hinhThuc: "OTHER" })), LOI, "không phải tiền mặt");
  // Đơn huỷ: view coi khoản nhân viên còn dấu chờ là «đang đối chiếu», khoản nhân viên thường là «đã trả».
  assert.deepEqual(hang(db, "SELECT order_id, dang_doi_chieu > 0 AS cho FROM v_bil_coc_don WHERE order_id = 'm'"), [{ order_id: "m", cho: 1 }]);
});

test("ADR-0287 — ba đối tượng dựng lại chép đúng bản 0112: bỏ phần thêm thì trùng từng chữ", () => {
  const sqlCua = (db: DatabaseSync, ten: string) => String(hang(db, "SELECT sql FROM sqlite_master WHERE name = ?", ten)[0]!.sql).replace(/\s+/g, " ");
  const cu = mo(files.filter((f) => f < FILE));
  const moi = moSau();
  for (const ten of ["v_bil_coc_don", "bil_payment_receipt_coc_reversal"]) {
    const s = sqlCua(moi, ten);
    assert.ok(s.includes("'SUPPLIER', 'STAFF')"), ten);
    assert.equal(s.replaceAll("'SUPPLIER', 'STAFF')", "'SUPPLIER')"), sqlCua(cu, ten), ten);
  }
  const d = sqlCua(moi, "bil_receipt_recon_declared");
  assert.equal(d.replace(/ OR \(r\.collector_role_code = 'STAFF'.*? IS 1\)\)/, "").replace(/, khoản khách trả (.*?), hoặc tiền mặt.*?luật sổ mới'/, ", hoặc khoản khách trả $1'"), sqlCua(cu, "bil_receipt_recon_declared"));
});

// Lời chủ 25/12/2026 (nháp «Trả lúc check-in» soạn trước ngày bắt đầu): phân biệt «chưa ai xem» với «đã xem và để 0».
test("chưa ai xem số nhờ thu hộ: đơn «Trả lúc check-in» số 0 không xác nhận được với dấu 1; đã xem, số lớn hơn 0, không check-in, đã bỏ check-in, hoặc dấu 0 / trống thì được", () => {
  const db = moSau();
  const checkin = (id: string, bat: 0 | 1 = 1, luc = AT) => run(db, "INSERT INTO ord_checkin_payment (id, order_id, enabled, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)", `ck-${id}-${bat}`, id, bat, luc, luc, luc);
  nhap(db, "chua"); checkin("chua");
  assert.throws(() => xacNhan(db, "chua", 1), /collect_on_behalf_unreviewed:/);
  assert.equal(hang(db, "SELECT status AS t FROM orders WHERE id = 'chua'")[0]!.t, "draft");
  run(db, "UPDATE orders SET collect_on_behalf_reviewed = 1 WHERE id = 'chua'");
  xacNhan(db, "chua", 1);
  nhap(db, "so"); checkin("so"); run(db, "UPDATE orders SET collect_on_behalf_amount = 1 WHERE id = 'so'"); xacNhan(db, "so", 1);
  nhap(db, "thuong"); xacNhan(db, "thuong", 1);
  nhap(db, "bo"); checkin("bo"); checkin("bo", 0, "2026-12-25T04:00:00.000Z"); xacNhan(db, "bo", 1);
  for (const [id, dau] of [["d0", 0], ["dn", null]] as const) { nhap(db, id); checkin(id); xacNhan(db, id, dau); }
  for (const v of [2, -1, null]) chan(db, /CHECK|NOT NULL/, "UPDATE orders SET collect_on_behalf_reviewed = ? WHERE id = 'thuong'", v);
});
