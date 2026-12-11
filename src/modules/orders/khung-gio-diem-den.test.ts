// ADR-0254 Đ1 (cài đặt theo điểm đến, phần ba bản 2) — khung giờ đón theo điểm đến: route GET/POST /api/cai-dat/khung-gio-don (Đ1.6) và cổng đổi giờ đón
// trong POST /api/orders/:id/quyet-dinh (Đ1.4). Chạy CẢ ứng dụng trên SQLite thật (tests/audit/harness.mjs). Điểm đến thứ hai «Phú Quốc» tạo qua route rồi bật,
// nhóm và dịch vụ ZPQ qua route nhóm (khuôn src/modules/van-chuyen/chuyen-diem-den.test.ts). Không viết mã điểm đến gieo (src/diem-den-ma-gieo.test.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, ADM, B, LOC, PARTNER, SUP, inDays, lap, leg, setup, svc } from "../../../tests/audit/xac-nhan-khung.mjs";

type W = any;
const NGAY = () => inDays(3);
const CHUNG_GOC = [{ tu: "07:30", den: "08:00" }, { tu: "08:00", den: "08:30" }, { tu: "08:30", den: "09:00" }, { tu: "09:00", den: "09:30" }, { tu: "09:30", den: "10:00" }];
const LUU_Y_GOC = "Giờ đón thực tế có thể điều chỉnh cho phù hợp tình hình hoạt động.";
const KHUNG_PQ = [{ tu: "13:00", den: "13:30" }, { tu: "13:30", den: "14:00" }];
const KHUNG_CHUNG_MOI = [{ tu: "06:00", den: "06:30" }];
const macDinh = (w: W): string => w.q("SELECT code FROM loc_destination WHERE is_default = 1")[0].code;

async function themPQ(w: W, bat = true): Promise<string> {
  const tao = await w.call("POST", "/api/diem-den", { as: SUP, body: { ten: "Phú Quốc" } });
  assert.equal(tao.status, 201, tao.text);
  const d = tao.json.diemDen;
  if (bat) {
    const r = await w.call("PUT", `/api/diem-den/${d.ma}`, { as: SUP, body: { ten: d.ten, thuTu: d.thuTu, dongThuongHieu: d.dongThuongHieu, khauHieu: d.khauHieu, dangBat: true, expectedUpdatedAt: d.updatedAt } });
    assert.equal(r.status, 200, r.text);
  }
  return d.ma;
}
async function dichVuPQ(w: W, pq: string): Promise<void> {
  w.sqlite.exec("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZPQ', 'Tour Phú Quốc', 'perPax', 300000, 1, '2026-01-01', '2026-01-01')");
  const g = await w.call("POST", "/api/catalog/groups", { as: ADM, body: { name: "Tour Phú Quốc", diemDen: pq } });
  assert.equal(g.status, 201, g.text);
  const xep = await w.call("PUT", "/api/catalog/group-assignments", { as: ADM, body: { codes: ["ZPQ"], groupCode: g.json.group.code } });
  assert.equal(xep.status, 200, xep.text);
}
const doc = (w: W, q = "", as = A) => w.call("GET", `/api/cai-dat/khung-gio-don${q}`, { as });
const dat = (w: W, body: Record<string, unknown>, as = SUP) => w.call("POST", "/api/cai-dat/khung-gio-don", { as, body });

test("(a) chưa đặt riêng: điểm đến thứ hai, mặc định, «chung» và vắng tham số đều ra dòng chung, rieng = false", async () => {
  const w = setup();
  const pq = await themPQ(w);
  for (const q of ["", `?diemDen=${pq}`, `?diemDen=${macDinh(w)}`, "?diemDen=chung"]) {
    const r = await doc(w, q);
    assert.equal(r.status, 200, `${q}: ${r.text}`);
    assert.deepEqual(r.json, { khung: CHUNG_GOC, luuY: LUU_Y_GOC, doiDuoc: false, rieng: false }, q);
  }
});

test("(b) đặt riêng cho PQ: PQ ra dòng riêng (rieng = true), mặc định và «chung» vẫn ra dòng chung; dòng ghi mang mã PQ, use_common = 0; nhật ký mang TÊN điểm đến", async () => {
  const w = setup();
  const pq = await themPQ(w);
  const p = await dat(w, { diemDen: pq, khung: KHUNG_PQ, luuY: "Giờ Phú Quốc." });
  assert.equal(p.status, 200, p.text);
  assert.deepEqual(p.json, { khung: KHUNG_PQ, luuY: "Giờ Phú Quốc.", doiDuoc: true, rieng: true });
  assert.deepEqual((await doc(w, `?diemDen=${pq}`)).json, { khung: KHUNG_PQ, luuY: "Giờ Phú Quốc.", doiDuoc: false, rieng: true });
  assert.deepEqual((await doc(w)).json, { khung: CHUNG_GOC, luuY: LUU_Y_GOC, doiDuoc: false, rieng: false });
  assert.deepEqual((await doc(w, "?diemDen=chung")).json, { khung: CHUNG_GOC, luuY: LUU_Y_GOC, doiDuoc: false, rieng: false });
  const dong = w.q("SELECT destination_code d, use_common u FROM ord_pickup_slot_policy ORDER BY valid_from_at DESC LIMIT 1")[0];
  assert.deepEqual({ ...dong }, { d: pq, u: 0 });
  const nk = w.q("SELECT detail FROM audit_log WHERE action = 'pickup_slot_policy_changed'");
  assert.equal(nk.length, 1);
  assert.match(nk[0].detail, /Phú Quốc/);
  assert.doesNotMatch(nk[0].detail, /DD_/, "nhật ký mang tên, không mang mã");
});

test("(c) quay về chung: dòng «dùng giá trị chung» của PQ ⇒ PQ ra dòng chung; dòng chung đổi sau đó ⇒ PQ ra dòng chung MỚI; dòng quay về chép khung và câu của dòng chung lúc ghi", async () => {
  const w = setup();
  const pq = await themPQ(w);
  assert.equal((await dat(w, { diemDen: pq, khung: KHUNG_PQ, luuY: "Giờ Phú Quốc." })).status, 200);
  const ve = await dat(w, { diemDen: pq, dungChung: true });
  assert.equal(ve.status, 200, ve.text);
  assert.deepEqual(ve.json, { khung: CHUNG_GOC, luuY: LUU_Y_GOC, doiDuoc: true, rieng: false });
  const dong = w.q("SELECT destination_code d, use_common u, slots_json s, note n FROM ord_pickup_slot_policy ORDER BY valid_from_at DESC LIMIT 1")[0];
  assert.deepEqual({ d: dong.d, u: dong.u, s: JSON.parse(dong.s), n: dong.n }, { d: pq, u: 1, s: CHUNG_GOC, n: LUU_Y_GOC });
  assert.deepEqual((await doc(w, `?diemDen=${pq}`)).json, { khung: CHUNG_GOC, luuY: LUU_Y_GOC, doiDuoc: false, rieng: false });
  // dòng chung đổi (POST không mang diemDen = chung, như trước bản này)
  assert.equal((await dat(w, { khung: KHUNG_CHUNG_MOI, luuY: "Chung mới." })).status, 200);
  assert.deepEqual((await doc(w, `?diemDen=${pq}`)).json, { khung: KHUNG_CHUNG_MOI, luuY: "Chung mới.", doiDuoc: false, rieng: false });
  const nk = w.q("SELECT detail FROM audit_log WHERE action = 'pickup_slot_policy_changed' ORDER BY rowid");
  assert.equal(nk.length, 3);
  assert.match(nk[1].detail, /Dùng giá trị chung/);
  assert.match(nk[1].detail, /Phú Quốc/);
  assert.match(nk[2].detail, /Chung cho mọi điểm đến/);
});

test("(d) dòng riêng hỏng ⇒ rơi về dòng chung; dòng chung hỏng nốt ⇒ bộ mặc định — không 500", async () => {
  const w = setup();
  const pq = await themPQ(w);
  const chen = (ma: string | null, slots: string, at: string) =>
    w.sqlite.prepare("INSERT INTO ord_pickup_slot_policy (id, slots_json, note, valid_from_at, created_at, updated_at, destination_code, use_common) VALUES (?, ?, 'Câu.', ?, ?, ?, ?, 0)")
      .run(crypto.randomUUID(), slots, at, at, at, ma);
  // mốc SAU dòng gieo (gieo lúc dựng CSDL) và không quá «bây giờ» lúc đọc
  const goc = Date.parse(w.q("SELECT MAX(valid_from_at) m FROM ord_pickup_slot_policy")[0].m);
  const sau = (ms: number) => new Date(goc + ms).toISOString();
  await new Promise((r) => setTimeout(r, 10));
  chen(pq, "{hỏng", sau(1));
  assert.deepEqual((await doc(w, `?diemDen=${pq}`)).json, { khung: CHUNG_GOC, luuY: LUU_Y_GOC, doiDuoc: false, rieng: false });
  chen(null, "[]", sau(2));
  const r = await doc(w, `?diemDen=${pq}`);
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json, { khung: CHUNG_GOC, luuY: "Câu.", doiDuoc: false, rieng: false }, "khung chung hỏng ⇒ KHUNG_MAC_DINH (trùng năm khung gieo), câu chung vẫn đọc");
});

test("(e) cổng đổi giờ đón ở «Còn vé»: đơn PQ kiểm theo khung PQ, đơn mặc định theo khung chung", async () => {
  const w = setup();
  const pq = await themPQ(w);
  await dichVuPQ(w, pq);
  assert.equal((await dat(w, { diemDen: pq, khung: KHUNG_PQ, luuY: "Giờ Phú Quốc." })).status, 200);
  const guiVaQd = async (o: any) => {
    const gui = await w.call("POST", `/api/orders/${o.id}/gui-don`, { as: PARTNER, body: {} });
    assert.equal(gui.status, 201, gui.text);
    const legId = o.services[0].legs[0].id as string;
    return (gio: Record<string, unknown>) => {
      const moc = w.q("SELECT updated_at u FROM orders WHERE id = ?", o.id)[0].u;
      const y = w.q("SELECT id FROM ord_confirm_request WHERE order_id = ? AND decided_at IS NULL", o.id)[0];
      return w.call("POST", `/api/orders/${o.id}/quyet-dinh`, { as: B, body: { yeuCauId: y.id, updatedAt: moc, ketQua: "CON_VE", gioDon: [{ legId, ...gio }] } });
    };
  };
  const donPQ = await lap(w, PARTNER, [svc("ZPQ", NGAY(), [leg(NGAY(), null)], { catalogPriceSeen: { adult: 300000 } })], { diemDen: pq });
  assert.equal(w.q("SELECT destination_code d FROM orders WHERE id = ?", donPQ.id)[0].d, pq);
  const qdPQ = await guiVaQd(donPQ);
  const sai = await qdPQ({ pickupTime: CHUNG_GOC[0]!.tu, pickupSlotEnd: CHUNG_GOC[0]!.den });
  assert.equal(sai.status, 400, sai.text);
  assert.equal(sai.json.error.code, "doi_gio_khong_hop_le");
  const dung = await qdPQ({ pickupTime: KHUNG_PQ[0]!.tu, pickupSlotEnd: KHUNG_PQ[0]!.den });
  assert.equal(dung.status, 200, dung.text);

  const donMD = await lap(w, PARTNER, [svc("ZB1", NGAY(), [leg(NGAY(), null)])]);
  const qdMD = await guiVaQd(donMD);
  const sai2 = await qdMD({ pickupTime: KHUNG_PQ[0]!.tu, pickupSlotEnd: KHUNG_PQ[0]!.den });
  assert.equal(sai2.status, 400, sai2.text);
  const dung2 = await qdMD({ pickupTime: CHUNG_GOC[0]!.tu, pickupSlotEnd: CHUNG_GOC[0]!.den });
  assert.equal(dung2.status, 200, dung2.text);
});

test("(f) route ghi: người không giữ settings.ops ⇒ 403 (trước khi xét mã); mã lạ ⇒ 400 (GET và POST, không ghi); «dùng chung» không kèm điểm đến ⇒ 400; điểm đến đang tắt vẫn đặt được", async () => {
  const w = setup();
  const pq = await themPQ(w, false);
  assert.equal((await dat(w, { diemDen: pq, khung: KHUNG_PQ, luuY: "x" }, A)).status, 403);
  assert.equal((await dat(w, { diemDen: "DD_ZZZZZZZZ", khung: KHUNG_PQ, luuY: "x" }, ADM)).status, 403);
  const la = await dat(w, { diemDen: "DD_ZZZZZZZZ", khung: KHUNG_PQ, luuY: "x" });
  assert.equal(la.status, 400, la.text);
  assert.equal((await dat(w, { diemDen: 12, khung: KHUNG_PQ, luuY: "x" })).status, 400);
  assert.equal((await doc(w, "?diemDen=DD_ZZZZZZZZ")).status, 400);
  assert.equal((await dat(w, { dungChung: true })).status, 400);
  assert.equal((await dat(w, { diemDen: "", dungChung: true })).status, 400);
  assert.equal((await dat(w, { diemDen: pq, dungChung: "có" })).status, 400);
  assert.equal(w.q("SELECT count(*) n FROM ord_pickup_slot_policy")[0].n, 1, "không lệnh hỏng nào ghi");
  const tat = await dat(w, { diemDen: pq, khung: KHUNG_PQ, luuY: "Giờ Phú Quốc." });
  assert.equal(tat.status, 200, tat.text);
});

test("(g) «chung» trả đúng dòng chung kể cả khi điểm đến mặc định đã đặt riêng; vắng tham số = điểm đến mặc định", async () => {
  const w = setup();
  const md = macDinh(w);
  assert.equal((await dat(w, { diemDen: md, khung: KHUNG_PQ, luuY: "Riêng mặc định." })).status, 200);
  assert.deepEqual((await doc(w, "?diemDen=chung")).json, { khung: CHUNG_GOC, luuY: LUU_Y_GOC, doiDuoc: false, rieng: false });
  assert.deepEqual((await doc(w)).json, { khung: KHUNG_PQ, luuY: "Riêng mặc định.", doiDuoc: false, rieng: true });
});
