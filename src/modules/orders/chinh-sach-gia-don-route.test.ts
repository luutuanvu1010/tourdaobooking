// «CHÍNH SÁCH GIÁ» trên ĐƠN (ADR-0266 Đ2; mục «Bài kiểm» 2, 4b, 5) qua ứng dụng THẬT trên SQLite: chụp vào dòng đơn, BK5 theo ngày, giá mùa vụ cộng sau, chặn dời ngày sang
// chính sách khác, đơn đã xác nhận giữ tiền, nháp cũ có cờ «giá danh mục đã đổi», form xem trước khớp máy chủ. Route chính sách: src/modules/catalog/chinh-sach-gia-route.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, ACC, PARTNER, inDays, setup, svc } from "../../../tests/audit/xac-nhan-khung.mjs";
import { seedStaff } from "../../../tests/audit/harness.mjs";

type W = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const QL = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const AT = "2026-01-01T00:00:00.000Z";
const GOC = 500000; // ZA1 người lớn, giá hiện tại
const CS_A = 550000;
const CS_B = 600000;

function the(): W {
  const w = setup();
  seedStaff(w.sqlite, { id: QL, phone: "0900000010", name: "Quản lý", perms: ["SALES", "SALES_MANAGER"] });
  w.sqlite.prepare("INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, updated_at) VALUES ('g-za1', 'ZA1', 'HTA', 1, ?, ?, ?)").run(AT, AT, AT);
  return w;
}
async function chinhSach(w: W, tu: string, den: string, gia: number, duyet = true): Promise<string> {
  const r = await w.call("POST", "/api/catalog/chinh-sach-gia", { as: QL, body: { nhom: "HTA", tuNgay: tu, denNgay: den, dong: [{ ma: "ZA1", gia: { adult: gia } }] } });
  assert.equal(r.status, 201, r.text);
  const id = r.json.chinhSach.id as string;
  if (duyet) assert.equal((await w.call("POST", `/api/catalog/chinh-sach-gia/${id}/duyet`, { as: ACC, body: {} })).status, 200);
  return id;
}
const dv = (ngay: string, thay = GOC) => svc("ZA1", ngay, [], { catalogPriceSeen: { adult: thay } });
const than = (services: unknown[]) => ({ customerName: "Khách Thử", customerPhone: "0912345678", services });
const lap = (w: W, services: unknown[], as = A) => w.call("POST", "/api/orders", { as, body: than(services) });
async function lapOk(w: W, services: unknown[], as = A): Promise<string> {
  const r = await lap(w, services, as);
  assert.equal(r.status, 201, r.text);
  return String(r.json.order.id);
}
const dong = (w: W, id: string) =>
  w.q("SELECT unit_price, catalog_price, base_price, price_policy_id, seasonal_rule_id, seasonal_increase, line_total FROM order_item WHERE order_id = ? AND line_kind = 'SERVICE'", id)[0];
const tong = (w: W, id: string) => Number(w.q("SELECT subtotal FROM orders WHERE id = ?", id)[0].subtotal);
const xacNhan = (w: W, id: string, as = A) => w.call("POST", `/api/orders/${id}/status`, { as, body: { status: "confirmed" } });
async function doiNgay(w: W, id: string, ngay: string) {
  const o = (await w.call("GET", `/api/orders/${id}`, { as: A })).json.order;
  return w.call("PUT", `/api/orders/${id}/trip`, { as: A, body: { expectedUpdatedAt: o.updatedAt, services: [{ id: o.services[0].id, departDate: ngay }] } });
}

test("bài kiểm 2: trong khoảng chính sách ⇒ 550.000 × 2 = 1.100.000, chụp base_price + price_policy_id; trước khoảng ⇒ 1.000.000, price_policy_id trống; form báo giá cũ ⇒ 409", async () => {
  const w = the();
  const cs = await chinhSach(w, inDays(20), inDays(40), CS_A);
  const trong = await lapOk(w, [dv(inDays(25), CS_A)]);
  assert.deepEqual({ ...dong(w, trong) }, { unit_price: CS_A, catalog_price: CS_A, base_price: CS_A, price_policy_id: cs, seasonal_rule_id: null, seasonal_increase: 0, line_total: 1100000 });
  assert.equal(tong(w, trong), 1100000);
  const truoc = await lapOk(w, [dv(inDays(19))]);
  assert.deepEqual({ ...dong(w, truoc) }, { unit_price: GOC, catalog_price: GOC, base_price: GOC, price_policy_id: null, seasonal_rule_id: null, seasonal_increase: 0, line_total: 1000000 });
  const cu = await lap(w, [dv(inDays(25))]);
  assert.equal(cu.status, 409, cu.text);
  assert.equal(cu.json.error.code, "catalog_changed");
});

test("Đ2 mục 3: giá mùa vụ +10 % cộng trên giá chính sách (550.000 ⇒ 605.000); chính sách chờ duyệt không áp", async () => {
  const w = the();
  await chinhSach(w, inDays(20), inDays(40), CS_A);
  const q = (await w.call("POST", "/api/catalog/gia-mua-vu", { as: QL, body: { phamVi: "SERVICE", ma: "ZA1", tuNgay: inDays(30), denNgay: inDays(30), phanTram: 10, soTien: 0 } })).json.quyTac.id;
  assert.equal((await w.call("POST", `/api/catalog/gia-mua-vu/${q}/duyet`, { as: ACC, body: {} })).status, 200);
  const id = await lapOk(w, [dv(inDays(30), 605000)]);
  assert.deepEqual({ ...dong(w, id) }, { unit_price: 605000, catalog_price: 605000, base_price: CS_A, price_policy_id: (dong(w, id) as { price_policy_id: string }).price_policy_id, seasonal_rule_id: q, seasonal_increase: 55000, line_total: 1210000 });
  assert.ok((dong(w, id) as { price_policy_id: string | null }).price_policy_id);
  const w2 = the();
  await chinhSach(w2, inDays(20), inDays(40), CS_A, false);
  await lapOk(w2, [dv(inDays(25))]);
});

test("bài kiểm 4b: đơn đã xác nhận chụp A; dời sang khoảng B (bắt đầu muộn hơn) hoặc ra ngoài ⇒ 409; dời trong khoảng A mà A vẫn thắng ⇒ được, tiền giữ; đơn không chính sách dời vào khoảng ⇒ 409", async () => {
  const w = the();
  await chinhSach(w, inDays(20), inDays(40), CS_A);
  await chinhSach(w, inDays(35), inDays(60), CS_B);
  const a = await lapOk(w, [dv(inDays(25), CS_A)]);
  const ngoai = await lapOk(w, [dv(inDays(10))]);
  for (const id of [a, ngoai]) assert.equal((await xacNhan(w, id)).status, 200);
  for (const ngay of [inDays(36), inDays(70)]) {
    const r = await doiNgay(w, a, ngay);
    assert.equal(r.status, 409, `${ngay}: ${r.text}`);
    assert.equal(r.json.error.code, "price_policy_date_changed");
    assert.match(r.json.error.message, /huỷ đơn này và lập đơn mới/);
  }
  const ok = await doiNgay(w, a, inDays(28));
  assert.equal(ok.status, 200, ok.text);
  assert.equal(tong(w, a), 1100000);
  const vao = await doiNgay(w, ngoai, inDays(25));
  assert.equal(vao.status, 409, vao.text);
  assert.throws(() => w.sqlite.exec(`UPDATE order_item SET price_policy_id = NULL WHERE order_id = '${a}'`), /order_money_frozen/);
});

test("bài kiểm 5: đơn xác nhận TRƯỚC khi chính sách được duyệt giữ tiền; nháp lưu trước giữ giá cũ, có cờ «giá danh mục đã đổi»; Đối tác gửi đơn đó ⇒ 409; văn phòng xác nhận được", async () => {
  const w = the();
  const daXn = await lapOk(w, [dv(inDays(25))]);
  assert.equal((await xacNhan(w, daXn)).status, 200);
  const nhapDt = await lapOk(w, [dv(inDays(25))], PARTNER);
  const nhapVp = await lapOk(w, [dv(inDays(25))]);
  await chinhSach(w, inDays(20), inDays(40), CS_A);
  assert.equal(tong(w, daXn), 1000000, "đơn đã xác nhận không đổi");
  const bi = await w.call("POST", `/api/orders/${nhapDt}/gui-don`, { as: PARTNER, body: {} });
  assert.equal(bi.status, 409, bi.text);
  assert.equal(bi.json.error.code, "gia_danh_muc_da_doi");
  const xem = (await w.call("GET", `/api/orders/${nhapVp}`, { as: A })).json.order;
  assert.equal(xem.services[0].catalogStatus, "price_changed");
  assert.equal(tong(w, nhapVp), 1000000, "nháp giữ giá cũ");
  assert.equal((await xacNhan(w, nhapVp)).status, 200, "văn phòng: không chặn");
});

test("form xem trước: giaTheoNgay có đoạn chính sách với đúng giá máy chủ; Đối tác thấy giá cuối, DTO đơn của Đối tác không lộ bản chụp chính sách", async () => {
  const w = the();
  const cs = await chinhSach(w, inDays(20), inDays(40), CS_A);
  const doan = async (as: string) => (await w.call("GET", "/api/catalog/for-order", { as })).json.items.find((i: { code: string }) => i.code === "ZA1").giaTheoNgay;
  assert.deepEqual(await doan(PARTNER), [{ tu: inDays(20), den: inDays(40), prices: { adult: CS_A, child: null, senior: null, infant: null } }]);
  const id = await lapOk(w, [dv(inDays(25), CS_A)], PARTNER);
  const txt = (await w.call("GET", `/api/orders/${id}`, { as: PARTNER })).text as string;
  assert.doesNotMatch(txt, new RegExp(`pricePolicy|price_policy|chinhSachGia|${cs}`));
});
