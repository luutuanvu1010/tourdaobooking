// ADR-0251 Q2 (bản 4, Task 4): dòng «Phí đưa đón» (PHI_DUA_DON) trên sổ — bên đặt nợ Công ty đúng phí hiện hành của đơn mang dấu 1, ghi CÙNG lô với bốn lệnh làm phí đổi
// (xác nhận, sửa số khách cả hai đường, huỷ cả hai đường, đổi khách). Dòng chỉ-thêm, số dương: phần chênh. Không đường tay (điều chỉnh, «Huỷ dòng sổ»). Chạy CẢ ứng dụng trên
// SQLite thật (tests/audit/harness.mjs). Tên người dùng GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff, khaiKhongCanKiemVe } from "../../../tests/audit/harness.mjs";
import { LOAI_DONG_NGOAI_GIU_HO, dongPhiCanGhi, phiDaNop, phiTrenSo, soKhaiChuaNop, tinhConLai } from "./rules.ts";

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
  khaiKhongCanKiemVe(w.sqlite, "TOUR_LAN"); // ADR-0276 Đ1: dịch vụ mẫu khai RÕ «không cần kiểm vé» (đường miễn) để bài giữ nghĩa «đơn thường, xác nhận ngay»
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
  // Gộp bản 3 (ADR-0250 Đ3): không còn đổi sang «không bên đặt». «Khách lẻ» = người mua mới chỉ mang loại «Khách lẻ» — ADR-0251 sửa đổi 9/12: không phải đối tác trả phí.
  const le = await lapNhap(w, { legs: [], booker: null });
  const benLe = w.q("SELECT booker_party_id AS b FROM orders WHERE id = ?", le.id)[0].b as string;
  const r = await doiKhach(w, o.id, benLe);
  assert.deepEqual([r.status, r.json.error.code], [409, "phi_don_can_doi_tac"], r.text);
  assert.deepEqual(dongPhi(w, o.id), [{ no: B, co: congTy(w), so: 50_000 }]);
  const k = await lapXacNhan(w, { legs: [] });
  assert.equal(w.q("SELECT transfer_fee_on_booker AS d FROM orders WHERE id = ?", k.id)[0].d, 1);
  await ok(doiKhach(w, k.id, benLe), 200, "đơn không phí đổi sang khách lẻ");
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

test("Task 5 luật thuần (ADR-0251 Q3.1): phiDaNop — khoản nộp trừ vào tiền khách đang giữ trước, phần dư mới vào phí, không vượt phí trên sổ; tinhConLai cộng phần đó", () => {
  assert.equal(phiDaNop({ giuHo: 1_000_000, daNop: 950_000, phiTrenSo: 50_000 }), 0, "ca 40");
  assert.equal(phiDaNop({ giuHo: 1_000_000, daNop: 1_050_000, phiTrenSo: 50_000 }), 50_000, "ca 42");
  assert.equal(phiDaNop({ giuHo: 0, daNop: 80_000, phiTrenSo: 50_000 }), 50_000, "không vượt phí trên sổ");
  assert.equal(phiDaNop({ giuHo: 0, daNop: 0, phiTrenSo: 0 }), 0);
  assert.equal(phiDaNop({ giuHo: 0, daNop: 30_000, phiTrenSo: -10_000 }), 0, "phí trên sổ âm (Công ty nợ) ⇒ 0");
  assert.deepEqual(tinhConLai({ tong: 950_000, daThuRong: 1_000_000, dangDoiChieu: 0, conGiu: 50_000, phiDaNop: 0 }), { daThu: 950_000, conLai: 0 }, "ca 40");
  assert.deepEqual(tinhConLai({ tong: 1_050_000, daThuRong: 1_000_000, dangDoiChieu: 0, conGiu: 0, phiDaNop: 50_000 }), { daThu: 1_050_000, conLai: 0 }, "ca 42");
  assert.deepEqual([...LOAI_DONG_NGOAI_GIU_HO].sort(), ["GIAM_GIA_BEN_DAT", "GIA_VON", "HOA_HONG", "PHI_DUA_DON"]);
  // «cọc còn giữ» (soKhaiChuaNop): bỏ RIÊNG dòng phí, giữ hoa hồng như cũ.
  const L = (no: string, co: string, so: number, kind: string) => ({ debtorPartyId: no, creditorPartyId: co, amount: so, kind } as any);
  const khoan = [{ collectorPartyId: "B", soTien: 300_000 }];
  assert.equal(soKhaiChuaNop(khoan, [L("B", "C", 300_000, "HELD"), L("B", "C", 50_000, "PHI_DUA_DON")], "C"), 300_000, "nợ phí không thành cọc còn giữ");
  assert.equal(soKhaiChuaNop(khoan, [L("B", "C", 300_000, "HELD"), L("C", "B", 100_000, "HOA_HONG")], "C"), 200_000, "hoa hồng vẫn cấn trừ như cũ");
});

// Task 5 (ADR-0251 Q3; sổ vàng golden/phi-dua-don.json SV-PD-40, SV-PD-42): đường thật từ Đối tác lập đơn → Còn vé (phí 25.000 × 2) → «Đã chuyển tiền» → Kế toán xác nhận
// → «Khách đã trả đủ» (sổ giữa đối tác và Công ty về 0) → «Hoàn thành».
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7]);
let demMa = 0;
async function donDoiTacCoPhi(w: W, hoaHongBp: number | null): Promise<string> {
  const ct = congTy(w);
  await ok(w.call("PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { as: SUP, body: { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null } }), 200, "tài khoản nhận tiền");
  if (hoaHongBp !== null) await ok(w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", tuNgay: "2026-01-01", kieu: "RATE", tyLeBp: hoaHongBp } }), 201, "hoa hồng");
  const luot = { direction: "OUT", pickupDate: "", pickupTime: "06:30", pickupLocationId: KS_CR, pickupPlace: "", dropoffLocationId: BEN, dropoffPlace: "" };
  const nhap = (await ok(w.call("POST", "/api/orders", { as: DT, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc([luot])] } }), 201, "Đối tác lập đơn")).json.order;
  await ok(w.call("POST", `/api/orders/${nhap.id}/gui-don`, { as: DT, body: {} }), 201, "gửi đơn");
  const v = (await ok(w.call("GET", `/api/orders/${nhap.id}`, { as: ADM }), 200)).json;
  await ok(w.call("POST", `/api/orders/${nhap.id}/quyet-dinh`, { as: ADM, body: { ketQua: "CON_VE", yeuCauId: v.xacNhan.yeuCau.id, updatedAt: v.order.updatedAt, doiPhi: [{ legId: v.order.services[0].legs[0].id, donGia: 25_000, lyDo: "Văn phòng đổi" }] } }), 200, "Còn vé");
  return nhap.id;
}
/** «Khách đã trả đủ» (POST /delivered) rồi «Hoàn thành»; trả số dư sổ đối tác ↔ Công ty sau «Khách đã trả đủ». */
async function giaoVaHoanThanh(w: W, id: string): Promise<number> {
  w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(HOM_NAY, id);
  await ok(w.call("POST", `/api/orders/${id}/delivered`, { as: SUP, body: {} }), 200, "Khách đã trả đủ");
  const ct = congTy(w);
  const so = (w.q("SELECT debtor_party_id d, creditor_party_id c, amount a FROM bil_debt_line WHERE order_id = ?", id) as { d: string; c: string; a: number }[])
    .reduce((t, l) => t + (l.d === B && l.c === ct ? l.a : l.d === ct && l.c === B ? -l.a : 0), 0);
  await ok(w.call("POST", `/api/orders/${id}/completed`, { as: ACC, body: {} }), 200, "Hoàn thành");
  return so;
}
const phieuCN = async (w: W, id: string) => (await ok(w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: ACC }), 200, "phiếu công nợ")).json.phieu;
async function nopVaXacNhan(w: W, id: string, soTien: number, khachDaTra: number) {
  await ok(w.call("POST", `/api/orders/${id}/khoan-nop`, { as: DT, body: { soTien, ngayChuyen: HOM_NAY, khachDaTra, bienLai: { noiDung: Buffer.from(PNG).toString("base64") } } }), 201, `khoản nộp ${soTien}`);
  const nid = String(w.q("SELECT id FROM bil_agent_remittance WHERE order_id = ? ORDER BY rowid DESC", id)[0].id);
  await ok(w.call("POST", `/api/orders/${id}/khoan-nop/${nid}/xac-nhan`, { as: ACC, body: { maGiaoDich: `MAPD${String(++demMa).padStart(6, "0")}`, soThucChuyen: soTien } }), 200, "Kế toán xác nhận");
}

test("SV-PD-42 (đường thật): hoa hồng 0, phí 50.000 — phiếu 1.050.000; khách trả đối tác 1.000.000, đối tác nộp 1.050.000 ⇒ khoản nộp được nhận (không settlement_exceeds_held), Kế toán xác nhận xong công nợ 0", async () => {
  const w = await setup();
  const id = await donDoiTacCoPhi(w, 0); // mức hoa hồng 0% (có mức, bằng 0) — không mức thì «Khách đã trả đủ» bị chặn «thiếu mức»
  assert.deepEqual([(await don(w, id)).total, noPhi(w, id, B)], [1_000_000, 50_000]);
  const p0 = await phieuCN(w, id);
  assert.deepEqual([p0.tong, p0.conLai], [1_050_000, 1_050_000]);
  await nopVaXacNhan(w, id, 1_050_000, 1_000_000);
  const p1 = await phieuCN(w, id);
  assert.deepEqual([p1.daThu, p1.conLai], [1_050_000, 0]);
  assert.equal(await giaoVaHoanThanh(w, id), 0, "sau «Khách đã trả đủ» sổ đối tác ↔ Công ty về 0, Hoàn thành được");
});

test("SV-PD-40 (đường thật): hoa hồng 10% (100.000), phí 50.000 — phiếu 950.000; khách trả đối tác 1.000.000, đối tác nộp 950.000 ⇒ Đã thu 950.000, công nợ 0", async () => {
  const w = await setup();
  const id = await donDoiTacCoPhi(w, 1000);
  const p0 = await phieuCN(w, id);
  assert.deepEqual([p0.tong, p0.conLai], [950_000, 950_000]);
  await nopVaXacNhan(w, id, 950_000, 1_000_000);
  const p1 = await phieuCN(w, id);
  assert.deepEqual([p1.daThu, p1.conLai], [950_000, 0]);
  assert.equal(await giaoVaHoanThanh(w, id), 0, "sau «Khách đã trả đủ» sổ đối tác ↔ Công ty về 0 (hoa hồng 100.000 cấn phần còn giữ), Hoàn thành được");
});

// Vòng sửa 1 (B4-R31, kiểm mã Trung 1): hai nơi «bỏ phí» khỏi tiền bên đặt đang giữ hộ, đi đường thật với khoản thu do CHÍNH bên đặt cầm (receipt người thu = bên đặt) — khác
// SV-PD-40/42 (khoản khai lúc nộp). Đột biến «bỏ lọc LOAI_DONG_NGOAI_GIU_HO ở congNoNhieuDon» và «bỏ lọc PHI_DUA_DON ở kiemHoanNguoiGiu» phải làm hai bài này đỏ.
const toiThu = (w: W, id: string, soTien: number) =>
  ok(w.call("POST", `/api/orders/${id}/payments`, { as: DT, body: { soTien, hinhThuc: "CASH", nguoiThu: "toi" } }), 201, `Tôi thu ${soTien}`);

test("B4-R31 (đường thật): bên đặt TỰ CẦM 1.000.000 của khách, hoa hồng 100.000, phí 50.000, nộp 950.000 ⇒ Công nợ đại lý Đã thu 950.000, Còn lại 0", async () => {
  const w = await setup();
  const id = await donDoiTacCoPhi(w, 1000);
  await toiThu(w, id, 1_000_000);
  const p0 = await phieuCN(w, id);
  assert.deepEqual([p0.tong, p0.daThu, p0.conLai], [950_000, 0, 950_000], "bên đặt còn giữ cả 1.000.000 ⇒ chưa thu đồng nào về Công ty");
  await nopVaXacNhan(w, id, 950_000, 0);
  const p1 = await phieuCN(w, id);
  assert.deepEqual([p1.daThu, p1.conLai], [950_000, 0], "nợ phí 50.000 không được coi là tiền khách bên đặt còn giữ");
});

test("B4-R31 (đường thật): trần hoàn khách của bên đặt bỏ dòng phí — bên đặt cầm 1.000.000, nộp 300.000, phí 50.000 ⇒ hoàn 700.000 được, 700.001 bị chặn ở máy chủ (refund_exceeds_held)", async () => {
  const w = await setup();
  const id = await donDoiTacCoPhi(w, 1000);
  await toiThu(w, id, 1_000_000);
  await nopVaXacNhan(w, id, 300_000, 0);
  assert.equal(noPhi(w, id, B), 50_000);
  const hoan = (soTien: number) => w.call("POST", "/api/ledger/refunds", { as: ACC, body: { orderId: id, soTien, hinhThuc: "CASH", nguoiTra: { partyId: B } } });
  const r1 = await hoan(700_001);
  assert.equal(r1.status, 409, r1.text);
  assert.equal(r1.json.error.code, "refund_exceeds_held", r1.text);
  assert.match(r1.text, /còn 700\.000/, "câu báo nói đúng số bên đặt đang giữ (không cộng 50.000 nợ phí)");
  await ok(hoan(700_000), 201, "hoàn đúng số đang giữ");
});

// Vòng sửa 1 (B4-R33, giao diện Nặng): ô «Kế toán» của trang đơn ghi «<bên đặt> còn X chưa nộp về công ty» từ `keToan.dangGiu`. Nợ phí đưa đón không phải tiền khách bên
// đặt đang cầm ⇒ đơn dấu 1 chưa có khoản thu nào thì không có dòng đó; khi bên đặt «Tôi thu» 1.000.000 thì dòng ghi đúng 1.000.000 (không 1.050.000).
test("B4-R33: trang tiền của đơn — «còn … chưa nộp về công ty» (keToan.dangGiu) và banDangGiu bỏ dòng phí đưa đón", async () => {
  const w = await setup();
  const id = await donDoiTacCoPhi(w, 1000);
  assert.equal(noPhi(w, id, B), 50_000);
  const tien = async (as: string) => (await ok(w.call("GET", `/api/orders/${id}/payments`, { as }), 200, "trang tiền")).json;
  assert.deepEqual((await tien(ACC)).keToan.dangGiu, [], "chưa thu đồng nào ⇒ không ai «còn … chưa nộp về công ty»");
  assert.equal((await tien(DT)).banDangGiu, 0);
  await toiThu(w, id, 1_000_000);
  assert.deepEqual((await tien(ACC)).keToan.dangGiu.map((d: any) => [d.partyId, d.soTien]), [[B, 1_000_000]], "đúng tiền khách bên đặt cầm, không cộng nợ phí");
  assert.equal((await tien(DT)).banDangGiu, 1_000_000);
});

// Vòng sửa 1 (B4-R33, hệ quả): nút «Đã nộp về công ty» của ô Kế toán thôi đề nghị nộp phần phí — đơn VĂN PHÒNG lập cho bên đặt đối tác vẫn có đường nộp phí: phiếu Công nợ đại
// lý (giá đại lý + phí) và «Ghi khoản nộp thay» của văn phòng (ADR-0246 Đ3) đưa Còn lại về 0.
test("B4-R33 (hệ quả): đơn văn phòng lập, bên đặt đối tác, phí 50.000 — phiếu Công nợ đại lý 950.000; Kế toán ghi khoản nộp thay 950.000 (khách trả đối tác 1.000.000), xác nhận ⇒ Còn lại 0", async () => {
  const w = await setup();
  const ct = congTy(w);
  await ok(w.call("PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { as: SUP, body: { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null } }), 200, "tài khoản nhận tiền");
  await ok(w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", tuNgay: "2026-01-01", kieu: "RATE", tyLeBp: 1000 } }), 201, "hoa hồng");
  const o = await lapXacNhan(w);
  assert.equal(noPhi(w, o.id, B), 50_000);
  assert.deepEqual((await ok(w.call("GET", `/api/orders/${o.id}/payments`, { as: ACC }), 200)).json.keToan.dangGiu, [], "ô Kế toán không đề nghị «Đã nộp» cho nợ phí");
  const p0 = await phieuCN(w, o.id);
  assert.deepEqual([p0.tong, p0.conLai], [950_000, 950_000]);
  await ok(w.call("POST", `/api/orders/${o.id}/khoan-nop-thay`, { as: ACC, body: { soTien: 950_000, ngayChuyen: HOM_NAY, khachDaTra: 1_000_000, bienLai: { noiDung: Buffer.from(PNG).toString("base64") } } }), 201, "ghi khoản nộp thay");
  const nid = String(w.q("SELECT id FROM bil_agent_remittance WHERE order_id = ? ORDER BY rowid DESC", o.id)[0].id);
  await ok(w.call("POST", `/api/orders/${o.id}/khoan-nop/${nid}/xac-nhan`, { as: SUP, body: { maGiaoDich: `MAPD${String(++demMa).padStart(6, "0")}`, soThucChuyen: 950_000 } }), 200, "xác nhận — người khác người ghi");
  const p1 = await phieuCN(w, o.id);
  assert.deepEqual([p1.daThu, p1.conLai], [950_000, 0]);
});
