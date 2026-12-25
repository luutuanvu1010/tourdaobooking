// Kiểm migration *_so_luong_a_va_phieu_thu.sql, phần L5 (ADR-0283 Đ5–Đ8): ba trigger tạo lại (phiếu chốt, phiếu Hoàn thành, trần hoàn khách) và lưới của hai loại dòng mới. Chèn THẲNG bằng SQL:
// chứng minh luật nằm ở cơ sở dữ liệu. Mỗi vế đo ở ba đơn: `m` mang dấu 1, `k` dấu 0, `t` dấu trống (đơn xác nhận trước migration). Tên, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const DIR = new URL("../migrations/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const FILE = files.find((f) => f.endsWith("_so_luong_a_va_phieu_thu.sql"))!;
const AT = "2026-12-25T03:00:00.000Z";
type V = string | number | null;
type Row = Record<string, unknown>;
const run = (db: DatabaseSync, sql: string, ...a: V[]) => db.prepare(sql).run(...a);
const hang = (db: DatabaseSync, sql: string, ...a: V[]): Row[] => db.prepare(sql).all(...a).map((r) => ({ ...(r as Row) }));
const mo = (list: string[]) => { const db = new DatabaseSync(":memory:"); db.exec("PRAGMA foreign_keys = OFF"); for (const f of list) db.exec(readFileSync(new URL(f, DIR), "utf8")); return db; };
const TAM = mkdtempSync(join(tmpdir(), "so-luong-a-chot-"));
process.on("exit", () => rmSync(TAM, { recursive: true, force: true }));
let soBan = 0;
/** Cơ sở dữ liệu riêng cho mỗi bài, có sẵn ba đơn đã xác nhận 100.000 ₫, bên đặt `dt`. */
function moSau(): { db: DatabaseSync; CT: string } {
  const mau = join(TAM, "mau.sqlite");
  if (soBan === 0) {
    const goc = mo(files);
    for (const [id, dau] of [["m", 1], ["k", 0], ["t", null]] as const) {
      run(goc, `INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, booker_party_id, created_at, updated_at)
        VALUES (?, ?, 's1', 'draft', 'Khách Giả', '0900000009', 100000, 100000, 100000, 'dt', ?, ?)`, id, `TD-${id}`, AT, AT);
      run(goc, "INSERT INTO order_service (id, order_id, name, unit, pax_adult, depart_date) VALUES (?, ?, 'Tour Giả', 'perPax', 1, '2026-12-25')", `${id}-sv`, id);
      run(goc, "INSERT INTO order_item (id, order_id, service_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, 'Người lớn', 1, 100000, 100000)", `${id}-it`, id, `${id}-sv`);
      run(goc, "UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ?, transfer_fee_on_booker = 1, agent_ledger_basis = ? WHERE id = ?", AT, AT, dau, id);
    }
    goc.exec("DROP TRIGGER bil_posting_delivered_terms"); // «thiếu bản chụp mức» không phải việc của tệp này
    goc.exec(`VACUUM INTO '${mau}'`);
  }
  const ban = join(TAM, `${++soBan}.sqlite`);
  copyFileSync(mau, ban);
  const db = new DatabaseSync(ban);
  db.exec("PRAGMA journal_mode = MEMORY; PRAGMA synchronous = OFF; PRAGMA foreign_keys = OFF");
  return { db, CT: String(hang(db, "SELECT party_id FROM v_pty_owner_company LIMIT 1")[0]!.party_id) };
}
let so = 0;
const themThu = (db: DatabaseSync, don: string, tien: number, them: { vai?: string; nguoi?: string; loai?: string; dao?: string } = {}): string => {
  const id = `r${++so}`;
  run(db, `INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code, occurred_date, reverses_id, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, ?, ?, ?, 'CASH', (SELECT party_id FROM v_pty_owner_company LIMIT 1), 'PREPAID', '2026-12-25', ?, ?, 's1', ?, 's1')`, id, don, them.loai ?? "CUSTOMER_PAYMENT", tien, them.vai === "UNKNOWN" ? null : (them.nguoi ?? "nv"), them.vai ?? "STAFF", them.dao ?? null, AT, AT);
  return id;
};
/** Tổng khoản thu ròng — số thu hộ mà máy chủ chụp lên phiếu chốt của đơn dấu 1. */
const rong = (db: DatabaseSync, don: string): number => Number(hang(db, "SELECT COALESCE(SUM(CASE WHEN r.kind_code = 'CUSTOMER_REFUND' THEN -r.amount ELSE r.amount END), 0) AS s FROM bil_payment_receipt r WHERE r.order_id = ? AND r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)", don)[0]!.s);
const phieu = (db: DatabaseSync, don: string, loai = "DELIVERED", due: number | null = 100_000, gross: number | null = 100_000, thuHo: number | null = don === "m" && loai === "DELIVERED" ? rong(db, don) : null): string => {
  const id = `p${++so}`;
  run(db, "INSERT INTO bil_posting (id, kind_code, order_id, reason, occurred_date, due_snapshot, gross_snapshot, collected_snapshot, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 'Lý do đủ dài', '2026-12-25', ?, ?, ?, ?, 's1', ?, 's1')", id, loai, don, loai === "DELIVERED" ? due : null, loai === "DELIVERED" ? gross : null, thuHo, AT, AT);
  return id;
};
const dong = (db: DatabaseSync, p: string, don: string, loai: string, no: string, co: string, tien: number, dao: string | null = null): string => {
  const id = `d${++so}`;
  run(db, `INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, reverses_line_id, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 's1', ?, 's1')`, id, p, no, co, tien, loai, don, dao, AT, AT);
  return id;
};
const bo = (db: DatabaseSync, ...ten: string[]) => { for (const t of ten) db.exec(`DROP TRIGGER ${t}`); };

test("ba trigger tạo lại chép đúng định nghĩa mới nhất: bỏ phần thêm của migration này thì trùng từng chữ", () => {
  const sqlTr = (db: DatabaseSync, ten: string) => String(hang(db, "SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = ?", ten)[0]!.sql).replace(/\s+/g, " ");
  const cu = mo(files.filter((f) => f < FILE));
  const { db } = moSau();
  const DAU_1 = "NOT EXISTS (SELECT 1 FROM v_ord_so_luong_a s WHERE s.id = NEW.order_id AND s.agent_ledger_basis IS 1)";
  for (const [ten, them, bangGi] of [
    ["bil_posting_delivered_paid", ` AND ${DAU_1}`, ""], ["bil_posting_completed_due", ` AND ${DAU_1}`, ""], ["bil_refund_within_held", ", 'MUA_GIA_DAI_LY', 'THU_HO'", ""],
  ] as const) {
    const s = sqlTr(db, ten);
    assert.equal(s.split(them).length - 1, 1, `${ten}: đúng một phần thêm`);
    assert.equal(s.replace(them, bangGi), sqlTr(cu, ten), ten);
  }
});

test("phiếu chốt: đơn dấu 1 không so tổng khoản thu với phải thu; đơn dấu 0 và trống vẫn đòi bằng đúng từng đồng; khoản chưa rõ người thu chặn MỌI đơn", () => {
  const { db } = moSau();
  phieu(db, "m");
  for (const don of ["k", "t"]) {
    themThu(db, don, 99_999);
    assert.throws(() => phieu(db, don), /delivered_not_paid:/, don);
    themThu(db, don, 1);
    phieu(db, don);
  }
  for (const don of ["m", "k", "t"]) {
    const { db: d2 } = moSau();
    themThu(d2, don, 100_000, { vai: "UNKNOWN" });
    assert.throws(() => phieu(d2, don), /delivered_not_paid:/, `${don}: chưa rõ người thu`);
  }
});

test("phiếu Hoàn thành: đơn dấu 1 không so đã thu với phải thu; đơn dấu 0 và trống vẫn chặn; còn bên nợ Công ty thì chặn MỌI đơn", () => {
  const { db, CT } = moSau();
  phieu(db, "m");
  const p = phieu(db, "m", "SETTLEMENT");
  const no = dong(db, p, "m", "HELD", "nv", CT, 5000);
  assert.throws(() => phieu(db, "m", "COMPLETED"), /completed_unsettled:/, "vế còn nợ giữ nguyên ở đơn dấu 1");
  dong(db, phieu(db, "m", "SETTLEMENT"), "m", "SETTLEMENT", CT, "nv", 5000);
  void no;
  phieu(db, "m", "COMPLETED");
  for (const don of ["k", "t"]) {
    themThu(db, don, 100_000);
    phieu(db, don);
    bo(db, ...hang(db, "SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'bil_payment_receipt'").map((t) => String(t.name)));
    themThu(db, don, 1);
    assert.throws(() => phieu(db, don, "COMPLETED"), /completed_due_mismatch:/, don);
  }
});

test("trần hoàn khách: nghĩa vụ theo giá đại lý của bên đặt không thành «tiền đang giữ»; tiền nhân viên giữ vẫn hoàn được đúng số", () => {
  const { db, CT } = moSau();
  themThu(db, "m", 50_000);
  dong(db, phieu(db, "m"), "m", "MUA_GIA_DAI_LY", "dt", CT, 95_000);
  dong(db, phieu(db, "m", "SETTLEMENT"), "m", "HELD", "nv", CT, 50_000);
  bo(db, "bil_receipt_after_delivered");
  assert.throws(() => themThu(db, "m", 1, { loai: "CUSTOMER_REFUND", nguoi: "dt" }), /refund_exceeds_held:/);
  assert.throws(() => themThu(db, "m", 50_001, { loai: "CUSTOMER_REFUND" }), /refund_exceeds_held:/);
  themThu(db, "m", 50_000, { loai: "CUSTOMER_REFUND" });
});

test("hai loại dòng mới: chỉ đơn dấu 1, chỉ phiếu chốt hoặc phiếu điều chỉnh, kể cả dòng đảo", () => {
  const { db, CT } = moSau();
  bo(db, "bil_posting_delivered_paid");
  themThu(db, "m", 1000);
  for (const don of ["k", "t"]) {
    themThu(db, don, 1000);
    const p = phieu(db, don);
    assert.throws(() => dong(db, p, don, "MUA_GIA_DAI_LY", "dt", CT, 1000), /basis_line_invalid:.*chỉ có ở đơn theo luật sổ mới/, don);
    assert.throws(() => dong(db, p, don, "THU_HO", CT, "dt", 1000), /basis_line_invalid:.*chỉ có ở đơn theo luật sổ mới/, don);
  }
  const p = phieu(db, "m");
  const nv = dong(db, p, "m", "MUA_GIA_DAI_LY", "dt", CT, 95_000);
  dong(db, p, "m", "THU_HO", CT, "dt", 1000);
  for (const loai of ["SETTLEMENT", "REFUND", "RECEIPT", "REVERSAL"]) assert.throws(() => dong(db, phieu(db, "m", loai), "m", "MUA_GIA_DAI_LY", "dt", CT, 1), /basis_line_invalid:/, loai);
  assert.throws(() => dong(db, phieu(db, "m", "REVERSAL"), "m", "MUA_GIA_DAI_LY", CT, "dt", 95_000, nv), /basis_line_invalid:/, "huỷ riêng dòng nghĩa vụ");
  // Phiếu điều chỉnh có duyệt: nhận cả chiều ngược (giảm nợ). Lớp «phải có yêu cầu đã duyệt» có bài riêng, gỡ ở đây.
  bo(db, ...hang(db, "SELECT name FROM sqlite_master WHERE type = 'trigger' AND (name LIKE 'bil_posting_adjustment%' OR name LIKE 'bil_debt_line_adjustment%')").map((t) => String(t.name)));
  dong(db, phieu(db, "m", "ADJUSTMENT"), "m", "MUA_GIA_DAI_LY", CT, "dt", 10_000);
  dong(db, phieu(db, "m", "ADJUSTMENT"), "m", "THU_HO", "dt", CT, 500);
});

test("dòng của phiếu chốt: đúng chiều, đúng bên đặt, mỗi loại một dòng, nghĩa vụ không vượt giá trước giảm, thu hộ bằng đúng tổng khoản thu ròng", () => {
  const lap = (thu = [1000]) => { const x = moSau(); for (const t of thu) themThu(x.db, "m", t); return { ...x, p: phieu(x.db, "m", "DELIVERED", 90_000, 100_000) }; };
  const a = lap();
  for (const [no, co] of [[a.CT, "dt"], ["dt", "nv"], ["khac", a.CT]] as const) assert.throws(() => dong(a.db, a.p, "m", "MUA_GIA_DAI_LY", no, co, 95_000), /basis_line_invalid:.*sai chiều hoặc sai bên/, `nghĩa vụ ${no}→${co}`);
  for (const [no, co] of [["dt", a.CT], ["nv", "dt"], [a.CT, "khac"]] as const) assert.throws(() => dong(a.db, a.p, "m", "THU_HO", no, co, 1000), /basis_line_invalid:.*sai chiều hoặc sai bên/, `thu hộ ${no}→${co}`);
  assert.throws(() => dong(a.db, a.p, "m", "MUA_GIA_DAI_LY", "dt", a.CT, 100_001), /basis_line_invalid:.*vượt thành tiền/);
  dong(a.db, a.p, "m", "MUA_GIA_DAI_LY", "dt", a.CT, 100_000);
  assert.throws(() => dong(a.db, a.p, "m", "MUA_GIA_DAI_LY", "dt", a.CT, 1), /UNIQUE constraint failed/);
  dong(a.db, a.p, "m", "THU_HO", a.CT, "dt", 1000);
  assert.throws(() => dong(a.db, a.p, "m", "THU_HO", a.CT, "dt", 1000), /UNIQUE constraint failed/);
  // Tổng khoản thu RÒNG: bỏ khoản đã huỷ, trừ khoản trả lại khách.
  const b = moSau();
  themThu(b.db, "m", 7000);
  themThu(b.db, "m", 300, { dao: themThu(b.db, "m", 300) });
  themThu(b.db, "m", 2000, { loai: "CUSTOMER_REFUND", vai: "COMPANY", nguoi: b.CT });
  const p = phieu(b.db, "m");
  for (const sai of [4999, 5001, 7000]) assert.throws(() => dong(b.db, p, "m", "THU_HO", b.CT, "dt", sai), /basis_collected_mismatch:/, String(sai));
  dong(b.db, p, "m", "THU_HO", b.CT, "dt", 5000);
  // Phiếu chốt thiếu số trước giảm: không nhận dòng nghĩa vụ (không có gì để so).
  const c = moSau();
  assert.throws(() => dong(c.db, phieu(c.db, "m", "DELIVERED", 90_000, null), "m", "MUA_GIA_DAI_LY", "dt", c.CT, 1), /basis_line_invalid:.*vượt thành tiền/);
});

test("phiếu chốt của đơn dấu 1 chụp số thu hộ bằng đúng tổng khoản thu ròng, kể cả 0; thiếu số thì không nhận; đơn dấu 0 và trống không xét; chỉ phiếu chốt mang số này", () => {
  const { db } = moSau();
  for (const sai of [null, 1]) assert.throws(() => phieu(db, "m", "DELIVERED", 100_000, 100_000, sai), /basis_collected_mismatch:/, String(sai));
  themThu(db, "m", 7000);
  themThu(db, "m", 2000, { loai: "CUSTOMER_REFUND", vai: "COMPANY", nguoi: String(hang(db, "SELECT party_id FROM v_pty_owner_company LIMIT 1")[0]!.party_id) });
  themThu(db, "m", 300, { dao: themThu(db, "m", 300) });
  for (const sai of [0, 7000, 4999, null]) assert.throws(() => phieu(db, "m", "DELIVERED", 100_000, 100_000, sai), /basis_collected_mismatch:/, String(sai));
  assert.throws(() => phieu(db, "m", "SETTLEMENT", null, null, 5000), /CHECK constraint failed/);
  assert.throws(() => phieu(db, "k", "DELIVERED", 100_000, 100_000, -1), /CHECK constraint failed|delivered_not_paid/);
  phieu(db, "m", "DELIVERED", 100_000, 100_000, 5000);
  for (const don of ["k", "t"]) { themThu(db, don, 100_000); phieu(db, don); }
});
