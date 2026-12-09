// Kiểm dữ liệu của bản 4 (ADR-0251; kế hoạch Task 7): R-ORD-15 theo dấu, R-ORD-6a/6b theo dấu (Q1.5), R-BIL-13 cộng PHI_DUA_DON, R-ORD-PD-4 (dấu sau mốc 0224),
// R-BIL-PD-1 (dòng phí trên sổ khớp phí hiện hành — hàm `demRBilPd1` của scripts/audit-thuong-mai.mjs), R-ORD-PD-5 (cảnh báo nháp). Chạy CHÍNH câu kiểm + hàm đếm của
// scripts/audit-checks.mjs trên dữ liệu dựng qua route thật (luồng sạch ⇒ 0), rồi phá dữ liệu bằng SQL tay (gỡ trigger) ⇒ đếm ra. Tên người dùng GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../tests/audit/harness.mjs";

type Check = { code: string; sql: string; level: string; mode?: string; dem?: (rows: unknown[]) => number };
const { CHECKS, demViPham } = (await import(new URL("../scripts/audit-checks.mjs", import.meta.url).href)) as { CHECKS: Check[]; demViPham: (c: Check, rows: unknown[]) => number };
type W = ReturnType<typeof world>;
type Res = { status: number; text: string; json: any };
const SALES = "11111111-1111-4111-8111-111111111111";
const ADM = "55555555-5555-4555-8555-555555555555";
const ACC = "33333333-3333-4333-8333-333333333333";
const H = "44444444-4444-4444-8444-444444444444";
const DT = "88888888-8888-4888-8888-888888888801";
const DT2 = "88888888-8888-4888-8888-888888888802";
const B = `pty-${DT}`;
const B2 = `pty-${DT2}`;
const AT = "2026-10-01T00:00:00.000Z";
const BEN = "a941dd7d-faab-4098-9ab9-1df7fa6dd551";
const KS_CR = "cccccccc-0000-4000-8000-000000000001";
const ngayVN = (n: number) => new Date(Date.now() + 7 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
const D = ngayVN(5);

const ok = async (p: Promise<Res>, ma: number, ten = ""): Promise<Res> => {
  const r = await p;
  assert.equal(r.status, ma, `${ten} ${r.status}: ${r.text}`);
  return r;
};
const check = (code: string): Check => {
  const c = CHECKS.filter((x) => x.code === code);
  assert.equal(c.length, 1, code);
  return c[0]!;
};
/** Số vi phạm — CÙNG hàm `demViPham` của scripts/audit-invariants.mjs. */
const dem = (w: W, code: string): number => demViPham(check(code), w.sqlite.prepare(check(code).sql.replace(/\s+/g, " ").trim()).all());

async function setup(): Promise<W> {
  const w = world({});
  seedStaff(w.sqlite, { id: SALES, phone: "0900000001", name: "An Bán", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: ADM, phone: "0900000006", name: "Quản Trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: ACC, phone: "0900000003", name: "Cúc Kế Toán", perms: ["ACCOUNTING"] });
  seedStaff(w.sqlite, { id: H, phone: "0900000004", name: "Hà Hướng Dẫn", perms: ["FIELD"] });
  seedStaff(w.sqlite, { id: DT, phone: "0900000021", name: "Đối Tác Hưởng", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: DT2, phone: "0900000022", name: "Đối Tác Khác", perms: ["PARTNER"] });
  w.sqlite.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, price_child, in_sheet, first_seen_at, updated_at) VALUES ('TOUR_LAN', 'Tour lặn biển', 'perPax', 500000, 300000, 1, ?, ?)").run(AT, AT);
  await ok(w.call("POST", "/api/location-zones", { as: ADM, body: { code: "CR", name: "Bãi Dài – Cam Ranh", sortOrder: 5 } }), 201, "vùng CR");
  w.sqlite.prepare("INSERT INTO loc_location (id, code, name, location_type_code, active, zone_code, created_at, updated_at) VALUES (?, 'KS_CR', 'Khách sạn Cam Ranh', 'HOTEL', 1, 'CR', ?, ?)").run(KS_CR, AT, AT);
  const tuLuc = (await ok(w.call("GET", "/api/pricing/phi-don", { as: ADM }), 200)).json.batDauAp.tuLuc;
  await ok(w.call("POST", "/api/pricing/phi-don/bat-dau-ap", { as: ADM, body: { ngay: ngayVN(0), tuLucDaDoc: tuLuc } }), 200, "bật phí");
  return w;
}
const OUT = { direction: "OUT", pickupDate: "", pickupTime: "06:30", pickupLocationId: KS_CR, pickupPlace: "", dropoffLocationId: BEN, dropoffPlace: "", doiPhi: { donGia: 25_000, lyDo: "Văn phòng đổi thử" } };
const P = (adult: number) => ({ adult, child: 0, senior: 0, infant: 0 });
const lapNhap = async (w: W, booker: string | null) =>
  (await ok(w.call("POST", "/api/orders", { as: SALES, body: { customerName: "Khách Thử", customerPhone: "0912345678",
    services: [{ kind: "catalog", pickupChoice: "DON", catalogCode: "TOUR_LAN", pax: P(2), catalogPriceSeen: { adult: 500000, child: 300000 }, departDate: D, legs: [OUT] }],
    ...(booker === null ? {} : { bookerPartyId: booker }) } }), 201, "lập đơn")).json.order;
const don = async (w: W, id: string) => (await ok(w.call("GET", `/api/orders/${id}`, { as: SALES }), 200, "đọc đơn")).json.order;
async function lapXacNhan(w: W, booker: string | null) {
  const n = await lapNhap(w, booker);
  await ok(w.call("POST", `/api/orders/${n.id}/status`, { as: SALES, body: { status: "confirmed" } }), 200, "xác nhận");
  return don(w, n.id);
}
/**
 * ADR-0250 (bản 3): đơn mới luôn có đối tác đứng tên (khung thử tự thêm người mua mới) ⇒ đơn DẤU 0 (luật phí cũ: phí trong tổng) chỉ còn là dữ liệu có trước hai lần phát hành.
 * Dựng bằng trợ giúp «đơn khách lẻ kiểu cũ» của khung thử: nháp với bên đặt tạm, rồi `xacNhanKhachLeCu` (gỡ bên đặt, dấu 0, cộng phí lại vào tổng).
 */
async function lapXacNhanCu(w: W) {
  const n = await lapNhap(w, w.benDungDonCu());
  await w.xacNhanKhachLeCu(n.id);
  return don(w, n.id);
}
/**
 * Nháp KHÔNG đối tác kiểu cũ (nháp có trước bản 3, migration không gắn đối tác): API không còn lập được (lưu thiếu đối tác 400) ⇒ lập nháp qua route rồi SQL gỡ bên đặt và cộng
 * Σ dòng phí lại vào tổng — đúng trạng thái nháp khách lẻ theo luật phí cũ (tạm tính = Σ mọi dòng).
 */
async function lapNhapLeCu(w: W) {
  const n = await lapNhap(w, w.benDungDonCu());
  w.sqlite.prepare(`UPDATE orders SET booker_party_id = NULL, subtotal = subtotal + p.n, total = total + p.n, remaining_amount = remaining_amount + p.n
    FROM (SELECT COALESCE(SUM(line_total), 0) AS n FROM order_item WHERE order_id = ?1 AND line_kind = 'TRANSFER_FEE') p WHERE orders.id = ?1 AND orders.status = 'draft'`).run(n.id);
  return don(w, n.id);
}
const MOI = ["R-ORD-15", "R-ORD-6a", "R-ORD-6b", "R-BIL-13", "R-ORD-PD-4", "R-BIL-PD-1", "R-ORD-PD-5"];

/** Luồng sạch qua route thật: dấu 1 xác nhận + sửa số khách hai lần (văn phòng tăng, hướng dẫn viên giảm) + Đổi khách; dấu 1 huỷ; dấu 0; hai nháp (có / không đối tác). */
async function luongSach(w: W) {
  const a = await lapXacNhan(w, B);
  await ok(w.call("POST", `/api/orders/${a.id}/money-edit`, { as: SALES, body: { lyDo: "THEM_NGUOI", services: [{ id: a.services[0].id, pax: P(3) }] } }), 200, "văn phòng sửa 2 → 3");
  await ok(w.call("PUT", `/api/orders/${a.id}/handler`, { as: SALES, body: { staffId: H } }), 200, "giao hướng dẫn viên");
  await ok(w.call("POST", `/api/orders/${a.id}/handler-money-edit`, { as: H, body: { reason: "Khách đổi số người", services: [{ id: a.services[0].id, pax: P(1) }] } }), 200, "hướng dẫn viên sửa 3 → 1");
  const a2 = await don(w, a.id);
  await ok(w.call("PUT", `/api/orders/${a.id}/booker`, { as: ADM, body: { customerName: "Khách Thử", customerPhone: "0912345678", bookerPartyId: B2, expectedUpdatedAt: a2.updatedAt } }), 200, "đổi khách");
  const huy = await lapXacNhan(w, B);
  await ok(w.call("POST", `/api/orders/${huy.id}/status`, { as: SALES, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } }), 200, "huỷ");
  const cu = await lapXacNhanCu(w);
  const nhapDoiTac = await lapNhap(w, B);
  const nhapLe = await lapNhapLeCu(w);
  return { a, huy, cu, nhapDoiTac, nhapLe };
}

test("luồng sạch qua route thật (dấu 1 sửa số khách + đổi khách + huỷ; dấu 0; hai nháp) ⇒ mọi kiểm của bản 4 bằng 0; mức lỗi / cảnh báo đúng", async () => {
  const w = await setup();
  const { a, cu, nhapDoiTac, nhapLe } = await luongSach(w);
  assert.deepEqual([a.subtotal, cu.subtotal, nhapDoiTac.subtotal, nhapLe.subtotal], [1_000_000, 1_050_000, 1_000_000, 1_050_000], "đúng các tạm tính của hai luật");
  assert.equal(w.q("SELECT count(*) AS n FROM order_money_adjustment WHERE order_id = ?", a.id)[0].n, 2, "dấu 1 có hai dòng điều chỉnh (R-ORD-6a/6b có dữ liệu để so)");
  for (const c of MOI) assert.equal(dem(w, c), 0, c);
  assert.deepEqual(MOI.map((c) => check(c).level), ["fail", "warn", "warn", "fail", "fail", "fail", "warn"]);
});

test("R-ORD-15 theo dấu: đơn dấu 1 mà tạm tính gồm phí ⇒ 1; đơn dấu 0 mà tạm tính thiếu phí ⇒ 1", async () => {
  const w = await setup();
  const { a, cu } = await luongSach(w);
  for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'orders'")) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  w.sqlite.prepare("UPDATE orders SET subtotal = 1050000 WHERE id = ?").run(a.id);
  assert.equal(dem(w, "R-ORD-15"), 1, "dấu 1: tạm tính phải là Σ dòng dịch vụ");
  w.sqlite.prepare("UPDATE orders SET subtotal = 1000000 WHERE id = ?").run(a.id);
  // `xacNhanKhachLeCu` lùi giờ xác nhận về 1 giây trước mốc R-ORD-BD1; ở CSDL thử dựng một lần, mốc R-BIL-13 (0080) và R-ORD-BD1 (0225) cùng là «lúc áp», cách nhau vài
  // phần nghìn giây ⇒ đơn cũ rơi TRƯỚC mốc R-BIL-13 và R-ORD-15 bỏ qua nó. Đặt giờ xác nhận đúng mốc R-BIL-13 (vẫn trước mốc BD1) để kiểm đúng vế «dấu 0».
  w.sqlite.prepare("UPDATE orders SET subtotal = 1000000, confirmed_at = (SELECT cutoff_at FROM bil_audit_cutoff WHERE code = 'R-BIL-13') WHERE id = ?").run(cu.id);
  assert.equal(dem(w, "R-ORD-15"), 1, "dấu 0: tạm tính phải là Σ mọi dòng");
});

test("R-ORD-PD-4: đơn xác nhận từ mốc 0224 mà dấu trống ⇒ 1; dấu 0 ⇒ 0; nháp huỷ thẳng (không mốc xác nhận) dấu trống ⇒ 0", async () => {
  const w = await setup();
  const luc = new Date(Date.now() + 60_000).toISOString();
  const chen = (id: string, dau: number | null, xn: string | null) => w.sqlite.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, created_at, updated_at, confirmed_at, transfer_fee_on_booker)
    VALUES (?, ?, ?, ?, 'Khách Giả', '0900000009', 0, 0, 0, ?, ?, ?, ?)`).run(id, `TD-${id}`, SALES, xn ? "confirmed" : "cancelled", luc, luc, xn, dau);
  chen("pd4-huy-nhap", null, null);
  chen("pd4-dau0", 0, luc);
  assert.equal(dem(w, "R-ORD-PD-4"), 0);
  chen("pd4-trong", null, luc);
  assert.equal(dem(w, "R-ORD-PD-4"), 1);
});

test("R-BIL-PD-1: dòng phí thừa của bên đặt, dòng phí sót lại ở bên cũ, đơn huỷ còn nợ phí ⇒ mỗi ca 1; sửa số khách tính lại phí (không báo oan)", async () => {
  const w = await setup();
  const { a, huy } = await luongSach(w);
  assert.equal(dem(w, "R-BIL-PD-1"), 0, "a: 1 khách ⇒ phí 25.000 ở B2, B về 0");
  for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'bil_debt_line'")) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  const ct = w.q("SELECT party_id AS p FROM v_pty_owner_company")[0].p;
  const them = (id: string, order: string, no: string, co: string, so: number) => w.sqlite.prepare(`INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, created_at, updated_at)
    SELECT ?, posting_id, ?, ?, ?, 'PHI_DUA_DON', order_id, created_at, updated_at FROM bil_debt_line WHERE order_id = ? AND kind_code = 'PHI_DUA_DON' LIMIT 1`).run(id, no, co, so, order);
  them("x1", a.id, B2, ct, 10_000);
  assert.equal(dem(w, "R-BIL-PD-1"), 1, "bên đặt nợ thừa 10.000");
  w.sqlite.prepare("DELETE FROM bil_debt_line WHERE id = 'x1'").run();
  them("x2", a.id, B, ct, 10_000);
  assert.equal(dem(w, "R-BIL-PD-1"), 1, "bên đặt cũ còn dòng phí");
  w.sqlite.prepare("DELETE FROM bil_debt_line WHERE id = 'x2'").run();
  them("x3", huy.id, B, ct, 50_000);
  assert.equal(dem(w, "R-BIL-PD-1"), 1, "đơn huỷ còn nợ phí");
});

test("R-BIL-13 cộng PHI_DUA_DON: khoản nộp gồm cả phí (giữ 1.000.000, nộp 1.050.000) không báo; bỏ dòng phí khỏi câu thì báo (đã quan sát đỏ trước khi sửa)", async () => {
  const w = await setup();
  const a = await lapXacNhan(w, B);
  const ct = w.q("SELECT party_id AS p FROM v_pty_owner_company")[0].p;
  for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'bil_debt_line'")) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  const pid = w.q("SELECT posting_id AS p FROM bil_debt_line WHERE order_id = ? AND kind_code = 'PHI_DUA_DON'", a.id)[0].p;
  const luc = new Date().toISOString();
  const dong = (id: string, no: string, co: string, so: number, kind: string) => w.sqlite.prepare(`INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, pid, no, co, so, kind, a.id, luc, luc);
  dong("giu", B, ct, 1_000_000, "HELD");
  dong("nop", ct, B, 1_050_000, "SETTLEMENT");
  assert.equal(dem(w, "R-BIL-13"), 0, "SV-PD-42: số dư 1.000.000 + 50.000 − 1.050.000 = 0");
  dong("nop-them", ct, B, 10_000, "SETTLEMENT");
  assert.equal(dem(w, "R-BIL-13"), 1, "nộp vượt cả phí ⇒ âm");
});

// Vòng sửa 1 (B4-R32, kiểm mã Trung 2): phí GIẢM sau khi đối tác đã nộp đủ (SV-PD-42 rồi sửa số khách 2 → 1: phí 50.000 → 25.000, dòng bù Công ty → bên đặt 25.000) ⇒ số dư
// −25.000 là Công ty nợ lại bên đặt, hợp lệ. Phần phí của phép «không âm» chỉ cộng dòng PHI_DUA_DON chiều bên đặt → Công ty (nợ gốc); nộp vượt nợ gốc vẫn báo.
test("R-BIL-13 / R-BIL-13w: phí giảm sau khi đối tác đã nộp đủ (dòng bù Công ty → bên đặt) không báo; nộp vượt phí gốc vẫn báo", async () => {
  const w = await setup();
  const a = await lapXacNhan(w, B);
  await ok(w.call("POST", `/api/orders/${a.id}/money-edit`, { as: SALES, body: { lyDo: "THEM_NGUOI", services: [{ id: a.services[0].id, pax: P(1) }] } }), 200, "sửa số khách 2 → 1");
  const ct = w.q("SELECT party_id AS p FROM v_pty_owner_company")[0].p;
  assert.deepEqual(w.q("SELECT debtor_party_id AS no, amount AS so FROM bil_debt_line WHERE order_id = ? AND kind_code = 'PHI_DUA_DON' ORDER BY rowid", a.id).map((r: any) => [r.no, r.so]),
    [[B, 50_000], [ct, 25_000]], "phí trên sổ: nợ gốc 50.000, bù lại 25.000");
  for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'bil_debt_line'")) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  const pid = w.q("SELECT posting_id AS p FROM bil_debt_line WHERE order_id = ? AND kind_code = 'PHI_DUA_DON'", a.id)[0].p;
  const dong = (id: string, no: string, co: string, so: number, kind: string, luc = new Date().toISOString()) => w.sqlite.prepare(`INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, pid, no, co, so, kind, a.id, luc, luc);
  dong("giu", B, ct, 1_000_000, "HELD");
  dong("nop", ct, B, 1_050_000, "SETTLEMENT");
  assert.equal(dem(w, "R-BIL-13"), 0, "nộp đủ theo phí gốc rồi phí giảm: số dư −25.000 là Công ty nợ bên đặt, không phải nộp hai lần");
  dong("nop-them", ct, B, 10_000, "SETTLEMENT");
  assert.equal(dem(w, "R-BIL-13"), 1, "nộp vượt cả phí gốc ⇒ âm");
  // R-BIL-13w: cùng phép tính, cặp chỉ có dòng TRƯỚC mốc 0080.
  w.sqlite.prepare("DELETE FROM bil_debt_line WHERE id = 'nop-them'").run();
  w.sqlite.prepare("UPDATE bil_debt_line SET created_at = '2020-01-01T00:00:00.000Z' WHERE order_id = ?").run(a.id);
  assert.equal(dem(w, "R-BIL-13"), 0);
  assert.equal(dem(w, "R-BIL-13w"), 0, "dữ liệu cũ: phí giảm sau khi nộp đủ không vào danh sách cảnh báo");
  dong("nop-them", ct, B, 10_000, "SETTLEMENT", "2020-01-01T00:00:00.000Z");
  assert.equal(dem(w, "R-BIL-13w"), 1, "dữ liệu cũ nộp vượt phí gốc ⇒ có trong danh sách");
});

test("R-ORD-PD-5 (cảnh báo, liệt kê mã đơn): nháp có đối tác mà tạm tính còn gồm phí (nháp bị migration bỏ qua — B4-R3) ⇒ hiện mã đơn", async () => {
  const w = await setup();
  const n = await lapNhap(w, B);
  assert.equal(dem(w, "R-ORD-PD-5"), 0);
  // ADR-0251 sửa đổi 9/12: nháp của người mua mới chỉ mang «Khách lẻ» để phí TRONG tổng — không bị báo (vế loại trừ LD_MUA_MOI của R-ORD-PD-5).
  const le = await lapNhap(w, null);
  assert.ok(Number(w.q("SELECT subtotal AS s FROM orders WHERE id = ?", le.id)[0].s) > Number(w.q("SELECT COALESCE(SUM(line_total), 0) AS s FROM order_item WHERE order_id = ? AND line_kind = 'SERVICE'", le.id)[0].s), "nháp khách lẻ có phí trong tổng");
  assert.equal(dem(w, "R-ORD-PD-5"), 0, "nháp khách lẻ (phí trong tổng) không bị báo");
  for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'orders'")) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  w.sqlite.prepare("UPDATE orders SET subtotal = 1050000, total = 1050000 WHERE id = ?").run(n.id);
  assert.deepEqual(w.sqlite.prepare(check("R-ORD-PD-5").sql).all().map((r: any) => r.order_code), [n.orderCode]);
});
