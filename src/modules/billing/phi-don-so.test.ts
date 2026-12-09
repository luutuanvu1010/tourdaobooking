// ADR-0251 Q2 (bản 4, Task 4): dòng «Phí đưa đón» (PHI_DUA_DON) trên sổ — bên đặt nợ Công ty đúng phí hiện hành của đơn mang dấu 1, ghi CÙNG lô với bốn lệnh làm phí đổi
// (xác nhận, sửa số khách cả hai đường, huỷ cả hai đường, đổi khách). Dòng chỉ-thêm, số dương: phần chênh. Không đường tay (điều chỉnh, «Huỷ dòng sổ»). Chạy CẢ ứng dụng trên
// SQLite thật (tests/audit/harness.mjs). Tên người dùng GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../../../tests/audit/harness.mjs";
import { dongPhiCanGhi, phiTrenSo } from "./rules.ts";

type W = ReturnType<typeof world>;
type Res = { status: number; text: string; json: any };
const SALES = "11111111-1111-4111-8111-111111111111";
const ADM = "55555555-5555-4555-8555-555555555555";
const SUP = "77777777-7777-4777-8777-777777777777";
const ACC = "33333333-3333-4333-8333-333333333333";
const H = "44444444-4444-4444-8444-444444444444"; // hướng dẫn viên (FIELD)
const DT = "88888888-8888-4888-8888-888888888801";
const DT2 = "88888888-8888-4888-8888-888888888802";
const B = `pty-${DT}`;
const B2 = `pty-${DT2}`;
const AT = "2026-10-01T00:00:00.000Z";
const BEN = "a941dd7d-faab-4098-9ab9-1df7fa6dd551"; // Bến tàu du lịch Nha Trang (0010)
const KS_CR = "cccccccc-0000-4000-8000-000000000001";
const ngayVN = (n: number) => new Date(Date.now() + 7 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
const HOM_NAY = ngayVN(0);
const D = ngayVN(5);

const ok = async (p: Promise<Res>, ma: number, ten = ""): Promise<Res> => {
  const r = await p;
  assert.equal(r.status, ma, `${ten} ${r.status}: ${r.text}`);
  return r;
};

async function setup(o: { batPhi?: boolean } = {}): Promise<W> {
  const w = world({});
  seedStaff(w.sqlite, { id: SALES, phone: "0900000001", name: "An Bán", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: ADM, phone: "0900000006", name: "Quản Trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: ACC, phone: "0900000003", name: "Cúc Kế Toán", perms: ["ACCOUNTING"] });
  seedStaff(w.sqlite, { id: H, phone: "0900000004", name: "Hà Hướng Dẫn", perms: ["FIELD"] });
  seedStaff(w.sqlite, { id: DT, phone: "0900000021", name: "Đối Tác Hưởng", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: DT2, phone: "0900000022", name: "Đối Tác Khác", perms: ["PARTNER"] });
  w.sqlite.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, price_child, in_sheet, first_seen_at, updated_at) VALUES ('TOUR_LAN', 'Tour lặn biển', 'perPax', 500000, 300000, 1, ?, ?)").run(AT, AT);
  await ok(w.call("POST", "/api/location-zones", { as: ADM, body: { code: "CR", name: "Bãi Dài – Cam Ranh", sortOrder: 5 } }), 201, "vùng CR");
  w.sqlite.prepare("INSERT INTO loc_location (id, code, name, location_type_code, active, zone_code, created_at, updated_at) VALUES (?, 'KS_CR', 'Khách sạn Cam Ranh', 'HOTEL', 1, 'CR', ?, ?)").run(KS_CR, AT, AT);
  if (o.batPhi !== false) {
    const tuLuc = (await ok(w.call("GET", "/api/pricing/phi-don", { as: ADM }), 200)).json.batDauAp.tuLuc;
    await ok(w.call("POST", "/api/pricing/phi-don/bat-dau-ap", { as: ADM, body: { ngay: HOM_NAY, tuLucDaDoc: tuLuc } }), 200, "bật phí");
  }
  return w;
}
/** Lượt đón chiều đi, văn phòng đổi phí 25.000 đ/khách ⇒ 2 khách = 50.000. */
const OUT = { direction: "OUT", pickupDate: "", pickupTime: "06:30", pickupLocationId: KS_CR, pickupPlace: "", dropoffLocationId: BEN, dropoffPlace: "", doiPhi: { donGia: 25_000, lyDo: "Văn phòng đổi thử" } };
const P = (adult: number) => ({ adult, child: 0, senior: 0, infant: 0 });
const svc = (legs: unknown[], adult = 2) => ({
  kind: "catalog", pickupChoice: legs.length > 0 ? "DON" : "KHONG_DON", catalogCode: "TOUR_LAN", pax: P(adult), catalogPriceSeen: { adult: 500000, child: 300000 }, departDate: D, legs,
});
const lapNhap = async (w: W, o: { legs?: unknown[]; booker?: string | null } = {}) =>
  (await ok(w.call("POST", "/api/orders", { as: SALES, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc(o.legs ?? [OUT])], ...(o.booker === null ? {} : { bookerPartyId: o.booker ?? B }) } }), 201, "lập đơn")).json.order;
const xacNhan = (w: W, id: string) => w.call("POST", `/api/orders/${id}/status`, { as: SALES, body: { status: "confirmed" } });
const don = async (w: W, id: string) => (await ok(w.call("GET", `/api/orders/${id}`, { as: SALES }), 200, "đọc đơn")).json.order;
async function lapXacNhan(w: W, o: { legs?: unknown[]; booker?: string | null } = {}) {
  const n = await lapNhap(w, o);
  await ok(xacNhan(w, n.id), 200, "xác nhận");
  return don(w, n.id);
}
const congTy = (w: W): string => w.q("SELECT party_id AS p FROM v_pty_owner_company")[0].p;
const dongPhi = (w: W, id: string) =>
  w.q("SELECT debtor_party_id AS no, creditor_party_id AS co, amount AS so FROM bil_debt_line WHERE order_id = ? AND kind_code = 'PHI_DUA_DON' ORDER BY rowid", id).map((r: any) => ({ ...r }));
const phieuPhi = (w: W, id: string) => w.q("SELECT reason, occurred_date FROM bil_posting WHERE order_id = ? AND kind_code = 'PHI_DUA_DON' ORDER BY rowid", id).map((r: any) => ({ ...r }));
/** Tổng ròng dòng phí của `p` với Công ty — đọc thẳng CSDL (cùng nghĩa `phiTrenSo`). */
const noPhi = (w: W, id: string, p: string): number => {
  const ct = congTy(w);
  return dongPhi(w, id).reduce((t: number, l: any) => t + (l.no === p && l.co === ct ? l.so : l.no === ct && l.co === p ? -l.so : 0), 0);
};
const suaVP = (w: W, o: any, adult: number) => w.call("POST", `/api/orders/${o.id}/money-edit`, { as: SALES, body: { lyDo: "THEM_NGUOI", services: [{ id: o.services[0].id, pax: P(adult) }] } });
const suaHDV = (w: W, o: any, adult: number) => w.call("POST", `/api/orders/${o.id}/handler-money-edit`, { as: H, body: { reason: "Khách đổi số người", services: [{ id: o.services[0].id, pax: P(adult) }] } });
const ganHDV = (w: W, id: string) => ok(w.call("PUT", `/api/orders/${id}/handler`, { as: SALES, body: { staffId: H } }), 200, "giao hướng dẫn viên");
const doiKhach = async (w: W, id: string, ben: string | null) => {
  const o = await don(w, id);
  return w.call("PUT", `/api/orders/${id}/booker`, { as: ADM, body: { customerName: "Khách Thử", customerPhone: "0912345678", bookerPartyId: ben, expectedUpdatedAt: o.updatedAt } });
};

test("luật thuần: dongPhiCanGhi ghi phần chênh, bù bên cũ về 0, không dòng 0 / âm; phiTrenSo ròng hai chiều chỉ loại PHI_DUA_DON", () => {
  const L = (no: string, co: string, so: number, kind = "PHI_DUA_DON") => ({ debtorPartyId: no, creditorPartyId: co, amount: so, kind } as any);
  assert.deepEqual(dongPhiCanGhi([], "C", "B", 50_000), [{ debtorPartyId: "B", creditorPartyId: "C", amount: 50_000 }]);
  assert.deepEqual(dongPhiCanGhi([L("B", "C", 50_000)], "C", "B", 75_000), [{ debtorPartyId: "B", creditorPartyId: "C", amount: 25_000 }]);
  assert.deepEqual(dongPhiCanGhi([L("B", "C", 75_000)], "C", "B", 25_000), [{ debtorPartyId: "C", creditorPartyId: "B", amount: 50_000 }]);
  assert.deepEqual(dongPhiCanGhi([L("B", "C", 50_000)], "C", "B", 50_000), [], "không đổi ⇒ không dòng");
  assert.deepEqual(dongPhiCanGhi([L("B", "C", 50_000)], "C", "B2", 50_000), [{ debtorPartyId: "C", creditorPartyId: "B", amount: 50_000 }, { debtorPartyId: "B2", creditorPartyId: "C", amount: 50_000 }]);
  assert.deepEqual(dongPhiCanGhi([L("B", "C", 50_000), L("B", "C", 900_000, "HELD")], "C", null, 0), [{ debtorPartyId: "C", creditorPartyId: "B", amount: 50_000 }], "dòng khác loại không tính");
  assert.equal(phiTrenSo([L("B", "C", 50_000), L("C", "B", 20_000), L("B", "C", 1_000, "HOA_HONG")], "B", "C"), 30_000);
});

test("(a) xác nhận /status đơn dấu 1 phí 50.000 ⇒ đúng một phiếu PHI_DUA_DON, một dòng bên đặt → Công ty 50.000; đơn không đưa đón / luật cũ / phí chưa áp ⇒ không phiếu", async () => {
  const w = await setup();
  const o = await lapXacNhan(w);
  assert.deepEqual(dongPhi(w, o.id), [{ no: B, co: congTy(w), so: 50_000 }]);
  assert.deepEqual(phieuPhi(w, o.id), [{ reason: "Xác nhận đơn", occurred_date: HOM_NAY }]);
  const khongDon = await lapXacNhan(w, { legs: [] });
  assert.deepEqual([dongPhi(w, khongDon.id), phieuPhi(w, khongDon.id)], [[], []], "đơn không đưa đón");
  const cu = await lapXacNhan(w, { booker: null });
  assert.equal(w.q("SELECT transfer_fee_on_booker AS d FROM orders WHERE id = ?", cu.id)[0].d, 0);
  assert.deepEqual([dongPhi(w, cu.id), phieuPhi(w, cu.id)], [[], []], "luật cũ: phí trong tổng của khách, không dòng sổ");
  const w2 = await setup({ batPhi: false });
  const chuaAp = await lapXacNhan(w2);
  assert.deepEqual([dongPhi(w2, chuaAp.id), phieuPhi(w2, chuaAp.id)], [[], []], "phí chưa áp");
});

test("(a) hai cửa còn lại: Còn vé (văn phòng chọn mức 25.000 cho đơn Đối tác chờ) ⇒ một dòng 50.000 cùng lô; Gửi đơn nhánh B (không lượt đón ⇒ không phí) ⇒ không phiếu", async () => {
  const w = await setup();
  const luot = { direction: "OUT", pickupDate: "", pickupTime: "06:30", pickupLocationId: KS_CR, pickupPlace: "", dropoffLocationId: BEN, dropoffPlace: "" }; // Đối tác không mang mức ⇒ nhánh A
  const nhap = (await ok(w.call("POST", "/api/orders", { as: DT, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc([luot])] } }), 201, "Đối tác lập đơn")).json.order;
  const g = await ok(w.call("POST", `/api/orders/${nhap.id}/gui-don`, { as: DT, body: {} }), 201, "gửi đơn");
  assert.equal(g.json.nhanh, "A");
  const v = (await ok(w.call("GET", `/api/orders/${nhap.id}`, { as: ADM }), 200)).json;
  await ok(w.call("POST", `/api/orders/${nhap.id}/quyet-dinh`, { as: ADM, body: { ketQua: "CON_VE", yeuCauId: v.xacNhan.yeuCau.id, updatedAt: v.order.updatedAt, doiPhi: [{ legId: v.order.services[0].legs[0].id, donGia: 25_000, lyDo: "Văn phòng đổi" }] } }), 200, "Còn vé");
  assert.deepEqual(dongPhi(w, nhap.id), [{ no: B, co: congTy(w), so: 50_000 }]);
  assert.deepEqual(phieuPhi(w, nhap.id).map((p: any) => p.reason), ["Xác nhận đơn"]);
  const b = (await ok(w.call("POST", "/api/orders", { as: DT, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc([])] } }), 201, "Đối tác lập đơn không đón")).json.order;
  await ok(w.call("POST", `/api/orders/${b.id}/gui-don`, { as: DT, body: {} }), 200, "gửi đơn nhánh B");
  assert.equal(w.q("SELECT transfer_fee_on_booker AS d FROM orders WHERE id = ?", b.id)[0].d, 1);
  assert.deepEqual(phieuPhi(w, b.id), []);
});

test("(b) sửa số khách — văn phòng 2 → 3 (+25.000), hướng dẫn viên 3 → 1 (Công ty → bên đặt 50.000); ròng 75.000 rồi 25.000", async () => {
  const w = await setup();
  const o = await lapXacNhan(w);
  await ok(suaVP(w, o, 3), 200, "văn phòng sửa");
  assert.equal(noPhi(w, o.id, B), 75_000);
  await ganHDV(w, o.id);
  await ok(suaHDV(w, await don(w, o.id), 1), 200, "hướng dẫn viên sửa");
  assert.equal(noPhi(w, o.id, B), 25_000);
  const ct = congTy(w);
  assert.deepEqual(dongPhi(w, o.id), [{ no: B, co: ct, so: 50_000 }, { no: B, co: ct, so: 25_000 }, { no: ct, co: B, so: 50_000 }]);
  assert.deepEqual(phieuPhi(w, o.id).map((p: any) => p.reason), ["Xác nhận đơn", "Sửa số khách", "Sửa số khách"]);
});

test("(f) đơn luật cũ (dấu 0): sửa số khách, huỷ ⇒ không phiếu PHI_DUA_DON nào", async () => {
  const w = await setup();
  const o = await lapXacNhan(w, { booker: null });
  await ok(suaVP(w, o, 3), 200, "sửa số khách");
  await ok(w.call("POST", `/api/orders/${o.id}/status`, { as: SALES, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } }), 200, "huỷ");
  assert.deepEqual(phieuPhi(w, o.id), []);
});

test("(c) huỷ đơn đã xác nhận — /status và đường hướng dẫn viên ⇒ dòng bù, ròng 0; huỷ nháp ⇒ không phiếu", async () => {
  const w = await setup();
  const a = await lapXacNhan(w);
  await ok(w.call("POST", `/api/orders/${a.id}/status`, { as: SALES, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } }), 200, "huỷ /status");
  assert.equal(noPhi(w, a.id, B), 0);
  assert.deepEqual(phieuPhi(w, a.id).map((p: any) => p.reason), ["Xác nhận đơn", "Huỷ đơn"]);
  const b = await lapXacNhan(w);
  await ganHDV(w, b.id);
  await ok(w.call("POST", `/api/orders/${b.id}/handler-cancel`, { as: H, body: { reason: "customer_requested" } }), 200, "huỷ đường hướng dẫn viên");
  assert.equal(noPhi(w, b.id, B), 0);
  assert.equal(dongPhi(w, b.id).length, 2);
  const n = await lapNhap(w);
  await ok(w.call("POST", `/api/orders/${n.id}/status`, { as: SALES, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } }), 200, "huỷ nháp");
  assert.deepEqual(phieuPhi(w, n.id), []);
});

test("(d) Đổi khách đơn dấu 1 từ B sang B2 ⇒ phí trên sổ của B về 0, của B2 = 50.000; một phiếu «Đổi khách»", async () => {
  const w = await setup();
  const o = await lapXacNhan(w);
  await ok(doiKhach(w, o.id, B2), 200, "đổi khách");
  assert.deepEqual([noPhi(w, o.id, B), noPhi(w, o.id, B2)], [0, 50_000]);
  assert.deepEqual(phieuPhi(w, o.id).map((p: any) => p.reason), ["Xác nhận đơn", "Đổi khách"]);
});

test("B4-R10: đơn dấu 1 CÓ phí đổi sang khách lẻ ⇒ 409 phi_don_can_doi_tac, sổ không đổi; đơn dấu 1 KHÔNG phí đổi sang khách lẻ ⇒ được (ADR-0077 Đ9, ADR-0213 PF10)", async () => {
  const w = await setup();
  const o = await lapXacNhan(w);
  const r = await doiKhach(w, o.id, null);
  assert.deepEqual([r.status, r.json.error.code], [409, "phi_don_can_doi_tac"], r.text);
  assert.deepEqual(dongPhi(w, o.id), [{ no: B, co: congTy(w), so: 50_000 }]);
  const k = await lapXacNhan(w, { legs: [] });
  assert.equal(w.q("SELECT transfer_fee_on_booker AS d FROM orders WHERE id = ?", k.id)[0].d, 1);
  await ok(doiKhach(w, k.id, null), 200, "đơn không phí đổi sang khách lẻ");
  assert.deepEqual(phieuPhi(w, k.id), []);
});

test("(e) tháng của ngày xác nhận đã khoá sổ ⇒ xác nhận đơn có phí bị 409 period_closed, đơn vẫn nháp, không dòng sổ; đơn không phí vẫn xác nhận được", async () => {
  const w = await setup();
  const n = await lapNhap(w);
  const k = await lapNhap(w, { legs: [] });
  w.sqlite.prepare("INSERT INTO ky_period_close (period, closed_at, closed_by, note, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'kt', NULL, ?, 'kt', ?, 'kt')").run(HOM_NAY.slice(0, 7), AT, AT, AT);
  const r = await xacNhan(w, n.id);
  assert.deepEqual([r.status, r.json.error?.code], [409, "period_closed"], r.text);
  assert.equal(w.q("SELECT status FROM orders WHERE id = ?", n.id)[0].status, "draft");
  assert.deepEqual([dongPhi(w, n.id), phieuPhi(w, n.id)], [[], []]);
  await ok(xacNhan(w, k.id), 200, "đơn không phí");
});

test("Q2.5: không đường tay — «Điều chỉnh sổ» loại PHI_DUA_DON ⇒ 400; «Huỷ dòng sổ» trên dòng phí ⇒ 409 phi_dua_don_line, sổ không đổi", async () => {
  const w = await setup();
  const o = await lapXacNhan(w);
  const dc = await w.call("POST", "/api/ledger/adjustments", { as: ACC, body: { loai: "dieu_chinh", orderId: o.id, loaiDong: "PHI_DUA_DON", benNo: B, benDuocNo: congTy(w), soTien: 10_000, lyDo: "Thử đường tay cho phí đưa đón" } });
  assert.deepEqual([dc.status, dc.json.error?.message], [400, "Chọn loại dòng sổ."], dc.text);
  const lineId = w.q("SELECT id FROM bil_debt_line WHERE order_id = ? AND kind_code = 'PHI_DUA_DON'", o.id)[0].id;
  const dao = await w.call("POST", "/api/ledger/adjustments", { as: ACC, body: { loai: "dao_dong", lineId, lyDo: "huỷ riêng dòng phí thử" } });
  assert.deepEqual([dao.status, dao.json.error?.code], [409, "phi_dua_don_line"], dao.text);
  assert.equal(dongPhi(w, o.id).length, 1);
});
