// ADR-0253 Đ1.5, Đ2.4, Đ2.5 (phần ba bản 1, Task 3): một đơn một điểm đến — route THẬT trên SQLite thật (tests/audit/harness.mjs). Điểm đến thứ hai «Phú Quốc» tạo qua route
// `POST /api/diem-den` rồi bật; nhóm, dịch vụ của nó qua route nhóm. Không viết mã điểm đến gieo (bài src/diem-den-ma-gieo.test.ts): điểm đến mặc định tìm bằng cờ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../tests/audit/harness.mjs";

const SALES = "11111111-1111-4111-8111-111111111111";
const ADM = "33333333-3333-4333-8333-333333333333";
const SUP = "77777777-7777-4777-8777-777777777777";
const PARTNER = "88888888-8888-4888-8888-888888888888";
const BEN = "a941dd7d-faab-4098-9ab9-1df7fa6dd551"; // Bến tàu du lịch Nha Trang (0010) — địa điểm của điểm đến mặc định
const NOW = "2026-09-01T00:00:00.000Z";
const CAU_KHAC = "Dịch vụ này thuộc điểm đến khác. Mỗi đơn chỉ đi một điểm đến; hãy lập đơn riêng.";
const CAU_TAT = "Điểm đến này chưa nhận đơn.";
const ngayVN = (n: number) => new Date(Date.now() + 7 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);

type W = any;
const macDinh = (w: W): string => w.q("SELECT code FROM loc_destination WHERE is_default = 1")[0].code;
const diemDenDto = async (w: W, ma: string) => (await w.call("GET", "/api/diem-den/quan", { as: SUP })).json.diemDen.find((d: any) => d.ma === ma);
async function batTat(w: W, ma: string, dangBat: boolean) {
  const d = await diemDenDto(w, ma);
  const r = await w.call("PUT", `/api/diem-den/${ma}`, { as: SUP, body: { ten: d.ten, thuTu: d.thuTu, dongThuongHieu: d.dongThuongHieu, khauHieu: d.khauHieu, dangBat, expectedUpdatedAt: d.updatedAt } });
  assert.equal(r.status, 200, r.text);
}
const nhom = async (w: W, code: string) => (await w.call("GET", "/api/catalog/groups", { as: ADM })).json.groups.find((g: any) => g.code === code);

/** Hai điểm đến: mặc định (dịch vụ ZMD) và «Phú Quốc» đang bật (nhóm «Tour Phú Quốc», dịch vụ ZPQ). */
async function setup(): Promise<{ w: W; md: string; pq: string; nhomPq: string }> {
  const w = world();
  seedStaff(w.sqlite, { id: SALES, phone: "0900000001", name: "An", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: ADM, phone: "0900000003", name: "Quản trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: PARTNER, phone: "0900000008", name: "Đối tác", perms: ["PARTNER"] });
  for (const c of ["ZMD", "ZPQ"]) w.sqlite.exec(`INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('${c}', 'Dịch vụ ${c}', 'perPax', 100000, 1, '${NOW}', '${NOW}')`);
  const tao = await w.call("POST", "/api/diem-den", { as: SUP, body: { ten: "Phú Quốc" } });
  assert.equal(tao.status, 201, tao.text);
  const pq = tao.json.diemDen.ma;
  await batTat(w, pq, true);
  const g = await w.call("POST", "/api/catalog/groups", { as: ADM, body: { name: "Tour Phú Quốc", diemDen: pq } });
  assert.equal(g.status, 201, g.text);
  const xep = await w.call("PUT", "/api/catalog/group-assignments", { as: ADM, body: { codes: ["ZPQ"], groupCode: g.json.group.code } });
  assert.equal(xep.status, 200, xep.text);
  return { w, md: macDinh(w), pq, nhomPq: g.json.group.code };
}
const svc = (code: string, legs?: unknown[]) => ({
  kind: "catalog", pickupChoice: legs ? "DON" : "KHONG_DON", catalogCode: code, pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 100000 }, departDate: ngayVN(5), ...(legs ? { legs } : {}),
});
const tay = () => ({ kind: "manual", pickupChoice: "KHONG_DON", name: "Thuê hướng dẫn riêng", pax: { adult: 2 }, departDate: ngayVN(5), items: [{ description: "Hướng dẫn", detail: "", quantity: 1, unitPrice: 50000 }] });
const than = (services: unknown[], extra: Record<string, unknown> = {}) => ({ customerName: "Khách Điểm Đến", customerPhone: "0912345678", services, ...extra });
const lap = (w: W, body: unknown, as = SALES) => w.call("POST", "/api/orders", { as, body });
async function lapDuoc(w: W, body: unknown, as = SALES): Promise<any> {
  const r = await lap(w, body, as);
  assert.equal(r.status, 201, r.text);
  return r.json.order;
}
const xacNhan = async (w: W, id: string) => {
  const r = await w.call("POST", `/api/orders/${id}/status`, { as: SALES, body: { status: "confirmed" } });
  assert.equal(r.status, 200, r.text);
};
const ma = (r: any) => r.json?.error?.message;

test("(a) thân cũ không có diemDen: lập ⇒ mặc định; PUT nháp PQ không có diemDen ⇒ giữ PQ; GET /api/catalog và for-order?diemDen=tat-ca trả đủ hai điểm đến", async () => {
  const { w, md, pq } = await setup();
  const o = await lapDuoc(w, than([svc("ZMD")]));
  assert.deepEqual(o.diemDen, { ma: md, ten: w.q("SELECT name FROM loc_destination WHERE is_default = 1")[0].name });
  const p = await lapDuoc(w, than([svc("ZPQ")], { diemDen: pq }));
  assert.deepEqual(p.diemDen, { ma: pq, ten: "Phú Quốc" });
  const sua = await w.call("PUT", `/api/orders/${p.id}`, { as: SALES, body: than([svc("ZPQ")], { expectedUpdatedAt: p.updatedAt, customerName: "Khách Đổi Tên" }) });
  assert.equal(sua.status, 200, sua.text);
  assert.equal(sua.json.order.diemDen.ma, pq, "vắng diemDen ⇒ giữ điểm đến đang lưu");
  const ds = (await w.call("GET", "/api/catalog", { as: ADM })).json.items.map((i: any) => i.code);
  assert.ok(ds.includes("ZMD") && ds.includes("ZPQ"), "GET /api/catalog không lọc");
  const tatCa = (await w.call("GET", "/api/catalog/for-order?diemDen=tat-ca", { as: SALES })).json.items.map((i: any) => i.code);
  assert.ok(tatCa.includes("ZMD") && tatCa.includes("ZPQ"));
  // Danh sách đơn cũng mang điểm đến.
  const list = (await w.call("GET", "/api/orders?limit=100", { as: SALES })).json.orders;
  assert.equal(list.find((x: any) => x.id === p.id).diemDen.ma, pq);
});

test("(b) for-order: vắng ⇒ chỉ dịch vụ của mặc định; diemDen=PQ ⇒ chỉ dịch vụ và nhóm PQ; mã lạ ⇒ 400", async () => {
  const { w, pq, nhomPq } = await setup();
  const md = (await w.call("GET", "/api/catalog/for-order", { as: SALES })).json;
  assert.ok(md.items.some((i: any) => i.code === "ZMD"));
  assert.ok(!md.items.some((i: any) => i.code === "ZPQ"), "mặc định không trả dịch vụ PQ");
  assert.ok(!md.groups.some((g: any) => g.code === nhomPq));
  const p = (await w.call("GET", `/api/catalog/for-order?diemDen=${pq}`, { as: SALES })).json;
  assert.deepEqual(p.items.map((i: any) => i.code), ["ZPQ"]);
  assert.deepEqual(p.groups.map((g: any) => g.code), [nhomPq]);
  const la = await w.call("GET", "/api/catalog/for-order?diemDen=DD_ZZZZZZZZ", { as: SALES });
  assert.equal(la.status, 400, la.text);
});

test("(c) đơn PQ: dịch vụ PQ + dòng nhập tay ⇒ 201; thêm dịch vụ của mặc định ⇒ 400 đúng câu, không ghi đơn", async () => {
  const { w, pq } = await setup();
  assert.equal((await w.call("POST", "/api/cai-dat/nhap-tay", { as: SUP, body: { batNhapTay: true } })).status, 200);
  await lapDuoc(w, than([svc("ZPQ"), tay()], { diemDen: pq }));
  const truoc = w.q("SELECT count(*) AS n FROM orders")[0].n;
  const sai = await lap(w, than([svc("ZPQ"), svc("ZMD")], { diemDen: pq }));
  assert.equal(sai.status, 400, sai.text);
  assert.equal(ma(sai), CAU_KHAC);
  const sai2 = await lap(w, than([svc("ZPQ")])); // vắng ⇒ mặc định; dịch vụ PQ lệch
  assert.equal(ma(sai2), CAU_KHAC);
  assert.equal(w.q("SELECT count(*) AS n FROM orders")[0].n, truoc);
  const la = await lap(w, than([svc("ZMD")], { diemDen: "DD_ZZZZZZZZ" }));
  assert.equal(la.status, 400, la.text);
  assert.equal(ma(la), "Điểm đến không có trong danh sách điểm đến.");
});

test("(d) đơn nháp đổi diemDen (đổi hết dịch vụ) ⇒ được; đơn đã xác nhận ⇒ PUT từ chối, trigger khoá cột", async () => {
  const { w, md, pq } = await setup();
  const o = await lapDuoc(w, than([svc("ZMD")]));
  const doi = await w.call("PUT", `/api/orders/${o.id}`, { as: SALES, body: than([svc("ZPQ")], { expectedUpdatedAt: o.updatedAt, diemDen: pq }) });
  assert.equal(doi.status, 200, doi.text);
  assert.equal(doi.json.order.diemDen.ma, pq);
  // Nhật ký «updated» của lần lưu đổi điểm đến ghi trước → sau bằng TÊN (khuôn nhật ký nhóm / địa điểm), không mã thô.
  const tenMd = w.q("SELECT name FROM loc_destination WHERE is_default = 1")[0].name;
  const nk = w.q(`SELECT detail FROM audit_log WHERE order_id = '${o.id}' AND action = 'updated' ORDER BY rowid DESC LIMIT 1`)[0].detail;
  assert.ok(String(nk ?? "").includes(`điểm đến: ${tenMd} → Phú Quốc`), nk);
  // Lưu lại không đổi điểm đến ⇒ không thêm đoạn điểm đến.
  const giu = await w.call("PUT", `/api/orders/${o.id}`, { as: SALES, body: than([svc("ZPQ")], { expectedUpdatedAt: doi.json.order.updatedAt, diemDen: pq, customerName: "Khách Giữ" }) });
  assert.equal(giu.status, 200, giu.text);
  const nk2 = w.q(`SELECT detail FROM audit_log WHERE order_id = '${o.id}' AND action = 'updated' ORDER BY rowid DESC LIMIT 1`)[0].detail;
  assert.ok(!String(nk2 ?? "").includes("điểm đến:"), String(nk2));
  await xacNhan(w, o.id);
  const sau = (await w.call("GET", `/api/orders/${o.id}`, { as: SALES })).json.order;
  const r = await w.call("PUT", `/api/orders/${o.id}`, { as: SALES, body: than([svc("ZMD")], { expectedUpdatedAt: sau.updatedAt, diemDen: md }) });
  assert.notEqual(r.status, 200, r.text);
  assert.throws(() => w.sqlite.prepare("UPDATE orders SET destination_code = ? WHERE id = ?").run(md, o.id), /destination_locked/);
});

test("(e) chuyển nhóm PQ sang mặc định: đơn PQ đã xác nhận giữ PQ, vẫn sửa số khách được; đơn nháp PQ lưu lại ⇒ 400 đúng câu", async () => {
  const { w, md, pq, nhomPq } = await setup();
  const daXn = await lapDuoc(w, than([svc("ZPQ")], { diemDen: pq }));
  await xacNhan(w, daXn.id);
  const nhap = await lapDuoc(w, than([svc("ZPQ")], { diemDen: pq }));
  const g = await nhom(w, nhomPq);
  const chuyen = await w.call("PATCH", `/api/catalog/groups/${nhomPq}`, { as: ADM, body: { expectedUpdatedAt: g.updatedAt, diemDen: md } });
  assert.equal(chuyen.status, 200, chuyen.text);
  const xem = (await w.call("GET", `/api/orders/${daXn.id}`, { as: SALES })).json.order;
  assert.equal(xem.diemDen.ma, pq, "bản chụp lúc lập không đổi theo nhóm");
  const sk = await w.call("POST", `/api/orders/${daXn.id}/money-edit`, { as: SALES, body: { lyDo: "THEM_NGUOI", services: [{ id: xem.services[0].id, pax: { adult: 3, child: 0, senior: 0, infant: 0 } }] } });
  assert.equal(sk.status, 200, sk.text);
  const luu = await w.call("PUT", `/api/orders/${nhap.id}`, { as: SALES, body: than([svc("ZPQ")], { expectedUpdatedAt: nhap.updatedAt }) });
  assert.equal(luu.status, 400, luu.text);
  assert.equal(ma(luu), CAU_KHAC);
});

test("(f) tắt PQ: lập đơn mới cho PQ ⇒ 400 «chưa nhận đơn»; đơn PQ có sẵn vẫn lưu nháp và xác nhận được; nháp mặc định đổi sang PQ ⇒ 400", async () => {
  const { w, pq } = await setup();
  const cu = await lapDuoc(w, than([svc("ZPQ")], { diemDen: pq }));
  const md = await lapDuoc(w, than([svc("ZMD")]));
  await batTat(w, pq, false);
  const moi = await lap(w, than([svc("ZPQ")], { diemDen: pq }));
  assert.equal(moi.status, 400, moi.text);
  assert.equal(ma(moi), CAU_TAT);
  const luu = await w.call("PUT", `/api/orders/${cu.id}`, { as: SALES, body: than([svc("ZPQ")], { expectedUpdatedAt: cu.updatedAt, diemDen: pq }) });
  assert.equal(luu.status, 200, luu.text);
  await xacNhan(w, cu.id);
  const doi = await w.call("PUT", `/api/orders/${md.id}`, { as: SALES, body: than([svc("ZPQ")], { expectedUpdatedAt: md.updatedAt, diemDen: pq }) });
  assert.equal(doi.status, 400, doi.text);
  assert.equal(ma(doi), CAU_TAT);
});

test("(g) tính thử (Đối tác): thân PQ có dịch vụ mặc định ⇒ 400 cùng câu; đơn Đối tác lập theo thân như đơn thường", async () => {
  const { w, pq } = await setup();
  const r = await w.call("POST", "/api/orders/tinh-thu", { as: PARTNER, body: { services: [svc("ZPQ"), svc("ZMD")], diemDen: pq } });
  assert.equal(r.status, 400, r.text);
  assert.equal(ma(r), CAU_KHAC);
  const vang = await w.call("POST", "/api/orders/tinh-thu", { as: PARTNER, body: { services: [svc("ZPQ")] } });
  assert.equal(ma(vang), CAU_KHAC, "vắng ⇒ mặc định, dịch vụ PQ lệch");
  const o = await lapDuoc(w, than([svc("ZPQ")], { diemDen: pq }), PARTNER);
  assert.equal(o.diemDen.ma, pq);
});

test("(h) GET /api/orders?diemDen=PQ chỉ trả đơn PQ; mã sai dạng ⇒ 400", async () => {
  const { w, md, pq } = await setup();
  const a = await lapDuoc(w, than([svc("ZMD")]));
  const b = await lapDuoc(w, than([svc("ZPQ")], { diemDen: pq }));
  const ids = async (qs: string) => new Set((await w.call("GET", `/api/orders?limit=100&${qs}`, { as: SALES })).json.orders.map((o: any) => o.id));
  assert.deepEqual(await ids(`diemDen=${pq}`), new Set([b.id]));
  assert.deepEqual(await ids(`diemDen=${md}`), new Set([a.id]));
  assert.deepEqual(await ids(""), new Set([a.id, b.id]));
  for (const sai of ["diemDen=khanh-hoa", `diemDen=${pq}&diemDen=${md}`]) {
    const r = await w.call("GET", `/api/orders?${sai}`, { as: SALES });
    assert.equal(r.status, 400, sai);
    assert.equal(ma(r), "Điểm đến không có trong danh sách điểm đến.");
  }
});

test("(i) nơi đón không bị ràng theo điểm đến: đơn PQ đón ở địa điểm của điểm đến mặc định ⇒ 201", async () => {
  const { w, md, pq } = await setup();
  assert.equal(w.q("SELECT destination_code FROM loc_location WHERE id = ?", BEN)[0].destination_code, md);
  const leg = { direction: "OUT", pickupDate: "", pickupTime: "06:30", pickupLocationId: BEN, pickupPlace: "", dropoffLocationId: null, dropoffPlace: "Khách sạn Phú Quốc" };
  const o = await lapDuoc(w, than([svc("ZPQ", [leg])], { diemDen: pq }));
  assert.equal(o.diemDen.ma, pq);
});

test("bài canh: validationContext LUÔN điền hai khoá điểm đến; mọi nơi gọi truyền điểm đến của lệnh (route lập, sửa, tính thử không bỏ qua luật khớp)", () => {
  const svcTs = readFileSync(new URL("./modules/orders/service.ts", import.meta.url), "utf8");
  const ham = svcTs.slice(svcTs.indexOf("export async function validationContext("), svcTs.indexOf("export async function diemDenChoLenh("));
  assert.match(ham, /validationContext\(db: D1Database, orderId: string \| null, diemDenCuaDon: string\)/, "tham số bắt buộc, không tuỳ chọn");
  assert.match(ham, /\n {4}diemDenCuaDichVu,\n {4}diemDenCuaDon,\n/, "đối tượng trả về luôn có hai khoá");
  const idx = readFileSync(new URL("./modules/orders/index.ts", import.meta.url), "utf8");
  const goi = [...idx.matchAll(/validationContext\(([^)]*)\)/g)].map((m) => m[1]!.split(",").map((x) => x.trim()));
  assert.equal(goi.length, 4, "đúng bốn nơi gọi: tính thử hoa hồng, tính thử số nhờ thu hộ (ADR-0284 Đ4), lập, sửa nháp");
  for (const g of goi) assert.equal(g[2], "dd.ma", `nơi gọi truyền điểm đến đã chốt: ${g.join(", ")}`);
});
