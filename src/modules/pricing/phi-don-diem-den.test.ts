// ADR-0254 Đ2 (CHẠM TIỀN) — ngày bắt đầu thu phí đưa đón theo điểm đến; tiêu chí nghiệm thu 3, 4, 7. Chạy CẢ ứng dụng trên SQLite thật (tests/audit/harness.mjs).
// Điểm đến thứ hai «Phú Quốc» tạo qua route rồi bật; nhóm và dịch vụ ZPQ (có giá gốc phí đưa đón như TOUR_LAN) qua route nhóm. Không viết mã điểm đến gieo
// (src/diem-den-ma-gieo.test.ts). Tên người dùng GIẢ; dữ liệu tự dựng.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../../../tests/audit/harness.mjs";

const SALES = "11111111-1111-4111-8111-111111111111";
const ADM = "55555555-5555-4555-8555-555555555555";
const SUP = "66666666-6666-4666-8666-666666666666";
const AT = "2026-10-01T00:00:00.000Z";
const BEN = "a941dd7d-faab-4098-9ab9-1df7fa6dd551"; // Bến tàu du lịch Nha Trang (0010)
const ngayVN = (n: number) => new Date(Date.now() + 7 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
const HOM_NAY = ngayVN(0);
const TUONG_LAI = ngayVN(30);
const D = ngayVN(5);
type W = any;
type Res = { status: number; text: string; json: any };
const ok = async (p: Promise<Res>, ma: number, ten = ""): Promise<Res> => { const r = await p; assert.equal(r.status, ma, `${ten} ${r.status}: ${r.text}`); return r; };

async function setup(): Promise<{ w: W; pq: string }> {
  const w = world();
  seedStaff(w.sqlite, { id: SALES, phone: "0900000001", name: "An Bán", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: ADM, phone: "0900000006", name: "Quản Trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Toàn Quyền", perms: ["SUPER_ADMIN"] });
  for (const [ma, ten] of [["TOUR_LAN", "Tour lặn biển"], ["ZPQ", "Tour Phú Quốc"]] as const) {
    w.sqlite.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, price_child, price_infant, in_sheet, first_seen_at, updated_at) VALUES (?, ?, 'perPax', 500000, 300000, 0, 1, ?, ?)").run(ma, ten, AT, AT);
    w.sqlite.prepare("INSERT INTO ctl_service_transfer_price (id, catalog_code, per_pax_price, private_price, valid_from_at, created_at, updated_at) VALUES (?, ?, 50000, 300000, ?, ?, ?)").run(crypto.randomUUID(), ma, AT, AT, AT);
  }
  const tao = (await ok(w.call("POST", "/api/diem-den", { as: SUP, body: { ten: "Phú Quốc" } }), 201, "thêm điểm đến")).json.diemDen;
  await ok(w.call("PUT", `/api/diem-den/${tao.ma}`, { as: SUP, body: { ten: tao.ten, thuTu: tao.thuTu, dongThuongHieu: "", khauHieu: "", dangBat: true, expectedUpdatedAt: tao.updatedAt } }), 200, "bật");
  const g = (await ok(w.call("POST", "/api/catalog/groups", { as: ADM, body: { name: "Tour Phú Quốc", diemDen: tao.ma } }), 201, "nhóm")).json.group;
  await ok(w.call("PUT", "/api/catalog/group-assignments", { as: ADM, body: { codes: ["ZPQ"], groupCode: g.code } }), 200, "xếp nhóm");
  return { w, pq: tao.ma };
}
const OUT = { direction: "OUT", pickupDate: "", pickupTime: "06:30", pickupLocationId: null, pickupPlace: "Khách sạn A", dropoffLocationId: BEN, dropoffPlace: "" };
const svc = (ma: string) => ({ kind: "catalog", pickupChoice: "DON", catalogCode: ma, pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 500000, child: 300000, infant: 0 }, departDate: D, legs: [OUT] });
const lap = async (w: W, ma: string, diemDen?: string) =>
  (await ok(w.call("POST", "/api/orders", { as: SALES, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc(ma)], ...(diemDen ? { diemDen } : {}) } }), 201, "lập đơn")).json.order;
const xacNhan = async (w: W, id: string) => ok(w.call("POST", `/api/orders/${id}/status`, { as: SALES, body: { status: "confirmed" } }), 200, "xác nhận");
const soDongPhi = (w: W, id: string): number => w.q("SELECT count(*) n FROM order_item WHERE order_id = ? AND line_kind = 'TRANSFER_FEE'", id)[0].n;
const tienPhi = (w: W, id: string): number => Number(w.q("SELECT COALESCE(SUM(line_total), 0) n FROM order_item WHERE order_id = ? AND line_kind = 'TRANSFER_FEE'", id)[0].n);
const doc = async (w: W, q = "") => (await ok(w.call("GET", `/api/pricing/phi-don${q}`, { as: ADM }), 200, "đọc bảng phí")).json.batDauAp;
const dat = (w: W, body: Record<string, unknown>, as = ADM) => w.call("POST", "/api/pricing/phi-don/bat-dau-ap", { as, body });
const dangAp = async (w: W, q = "") => (await ok(w.call("GET", `/api/orders/phi-don-ap${q}`, { as: SALES }), 200, "phí đang áp")).json.dangAp;

test("TC3: ngày riêng TƯƠNG LAI cho điểm đến thứ hai — đơn của nó xác nhận hôm nay KHÔNG phí; đơn Khánh Hoà cùng ngày có phí; phi-don-ap theo điểm đến (vắng = mặc định)", async () => {
  const { w, pq } = await setup();
  await ok(dat(w, { ngay: HOM_NAY, tuLucDaDoc: null }), 200, "bật phí chung");
  const r = await ok(dat(w, { diemDen: pq, ngay: TUONG_LAI, tuLucDaDoc: null }), 200, "ngày riêng PQ");
  assert.equal(r.json.batDauAp.ngay, TUONG_LAI);
  const kh = await lap(w, "TOUR_LAN");
  const dpq = await lap(w, "ZPQ", pq);
  await xacNhan(w, kh.id);
  await xacNhan(w, dpq.id);
  assert.ok(soDongPhi(w, kh.id) > 0 && tienPhi(w, kh.id) > 0, "đơn Khánh Hoà có phí");
  assert.equal(soDongPhi(w, dpq.id), 0, "đơn PQ chưa tới ngày riêng ⇒ không phí");
  assert.equal(await dangAp(w), true, "vắng tham số = điểm đến mặc định");
  assert.equal(await dangAp(w, `?diemDen=${pq}`), false);
  // GET bảng phí: «chung» và phạm vi PQ
  assert.equal((await doc(w)).ngay, HOM_NAY, "vắng = dòng chung");
  const bPQ = await doc(w, `?diemDen=${pq}`);
  assert.deepEqual({ ngay: bPQ.ngay, rieng: bPQ.rieng }, { ngay: TUONG_LAI, rieng: true });
  const nk = w.q("SELECT detail FROM audit_log WHERE action = 'prc_transfer_fee_start_set' ORDER BY rowid").map((x: any) => String(x.detail));
  assert.match(nk[1]!, /Phú Quốc/);
  assert.match(nk[0]!, /Chung cho mọi điểm đến/);
});

test("TC3: đơn đã xác nhận TRƯỚC khi đặt ngày riêng không đổi phí; quay về chung (dòng dùng chung chép ngày chung) ⇒ PQ theo chung, kể cả khi ngày chung đổi sau đó", async () => {
  const { w, pq } = await setup();
  await ok(dat(w, { ngay: HOM_NAY, tuLucDaDoc: null }), 200);
  const cu = await lap(w, "ZPQ", pq);
  await xacNhan(w, cu.id);
  const phiCu = tienPhi(w, cu.id);
  assert.ok(phiCu > 0, "PQ chưa đặt riêng ⇒ theo chung, có phí");
  const r1 = await ok(dat(w, { diemDen: pq, ngay: TUONG_LAI, tuLucDaDoc: null }), 200);
  assert.equal(tienPhi(w, cu.id), phiCu, "đơn đã xác nhận không tính lại");
  const ve = await ok(dat(w, { diemDen: pq, dungChung: true, tuLucDaDoc: r1.json.batDauAp.tuLuc }), 200, "quay về chung");
  assert.equal(ve.json.batDauAp.ngay, HOM_NAY);
  const dong = w.q("SELECT destination_code d, use_common u, start_date s FROM prc_transfer_fee_start ORDER BY valid_from_at DESC LIMIT 1")[0];
  assert.deepEqual({ ...dong }, { d: pq, u: 1, s: HOM_NAY }, "dòng dùng chung chép ngày chung lúc ghi");
  assert.equal(await dangAp(w, `?diemDen=${pq}`), true);
  assert.equal((await doc(w, `?diemDen=${pq}`)).rieng, false);
  const chung = await doc(w);
  await ok(dat(w, { ngay: TUONG_LAI, tuLucDaDoc: chung.tuLuc }), 200, "đổi ngày chung sang tương lai");
  assert.equal(await dangAp(w, `?diemDen=${pq}`), false, "PQ theo ngày chung MỚI");
  const moi = await lap(w, "ZPQ", pq);
  await xacNhan(w, moi.id);
  assert.equal(soDongPhi(w, moi.id), 0);
});

test("TC4: hai phạm vi khác nhau từ CÙNG một lần đọc đều được; cùng phạm vi thì người sau 409", async () => {
  const { w, pq } = await setup();
  await ok(dat(w, { ngay: HOM_NAY, tuLucDaDoc: null }), 200);
  const docChung = (await doc(w)).tuLuc;
  const docPQ = (await doc(w, `?diemDen=${pq}`)).tuLuc;
  assert.equal(docPQ, null, "PQ chưa có dòng riêng nào");
  await ok(dat(w, { diemDen: pq, ngay: TUONG_LAI, tuLucDaDoc: docPQ }), 200, "phạm vi PQ");
  await ok(dat(w, { ngay: ngayVN(1), tuLucDaDoc: docChung }), 200, "phạm vi chung — không bị dòng PQ vừa ghi chặn");
  const lai = await dat(w, { ngay: ngayVN(2), tuLucDaDoc: docChung });
  assert.equal(lai.status, 409, lai.text);
  const laiPQ = await dat(w, { diemDen: pq, ngay: ngayVN(3), tuLucDaDoc: docPQ });
  assert.equal(laiPQ.status, 409, laiPQ.text);
  assert.equal(w.q("SELECT count(*) n FROM prc_transfer_fee_start")[0].n, 3, "hai lệnh thua không ghi");
});

test("TC7: không giữ admin.manage ⇒ 403; mã lạ ⇒ 400 (ghi, bảng phí, phi-don-ap, Thử tra); «dùng chung» không kèm điểm đến ⇒ 400; không ghi gì", async () => {
  const { w } = await setup();
  assert.equal((await dat(w, { diemDen: "DD_ZZZZZZZZ", ngay: HOM_NAY, tuLucDaDoc: null }, SALES)).status, 403);
  assert.equal((await dat(w, { diemDen: "DD_ZZZZZZZZ", ngay: HOM_NAY, tuLucDaDoc: null })).status, 400);
  assert.equal((await dat(w, { diemDen: 5, ngay: HOM_NAY, tuLucDaDoc: null })).status, 400);
  assert.equal((await dat(w, { dungChung: true, tuLucDaDoc: null })).status, 400);
  assert.equal((await w.call("GET", "/api/pricing/phi-don?diemDen=DD_ZZZZZZZZ", { as: ADM })).status, 400);
  assert.equal((await w.call("GET", "/api/orders/phi-don-ap?diemDen=DD_ZZZZZZZZ", { as: SALES })).status, 400);
  assert.equal((await w.call("GET", "/api/pricing/phi-don/thu-tra?diemDen=DD_ZZZZZZZZ&vung=CR&chieu=OUT&xeRieng=0&dichVu=TOUR_LAN&soKhach=2", { as: ADM })).status, 400);
  assert.equal(w.q("SELECT count(*) n FROM prc_transfer_fee_start")[0].n, 0);
});
