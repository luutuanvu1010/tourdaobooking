// ADR-0254 Đ3 (cài đặt theo điểm đến, phần ba bản 2): biên nhận mang «Dòng thương hiệu», «Khẩu hiệu» của điểm đến CỦA ĐƠN — máy chủ (orders) đọc qua view công bố
// v_loc_destination và trả trong dữ liệu đơn cho receipt; ô trống ⇒ chữ của điểm đến mặc định (từng ô). Route THẬT trên SQLite thật (tests/audit/harness.mjs).
// Không viết mã điểm đến gieo (src/diem-den-ma-gieo.test.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, ADM, SUP, inDays, lap, setup, svc } from "../../../tests/audit/xac-nhan-khung.mjs";

type W = any;
const KH = { thuongHieu: "Tour Đảo Nha Trang", khauHieu: "Trải nghiệm biển đảo tuyệt vời tại Khánh Hòa" };

async function themPQ(w: W, chu: { dongThuongHieu: string; khauHieu: string }): Promise<string> {
  const tao = await w.call("POST", "/api/diem-den", { as: SUP, body: { ten: "Phú Quốc" } });
  assert.equal(tao.status, 201, tao.text);
  const d = tao.json.diemDen;
  const bat = await w.call("PUT", `/api/diem-den/${d.ma}`, { as: SUP, body: { ten: d.ten, thuTu: d.thuTu, ...chu, dangBat: true, expectedUpdatedAt: d.updatedAt } });
  assert.equal(bat.status, 200, bat.text);
  w.sqlite.exec("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZPQ', 'Tour Phú Quốc', 'perPax', 300000, 1, '2026-01-01', '2026-01-01')");
  const g = await w.call("POST", "/api/catalog/groups", { as: ADM, body: { name: "Tour Phú Quốc", diemDen: d.ma } });
  assert.equal(g.status, 201, g.text);
  const xep = await w.call("PUT", "/api/catalog/group-assignments", { as: ADM, body: { codes: ["ZPQ"], groupCode: g.json.group.code } });
  assert.equal(xep.status, 200, xep.text);
  return d.ma;
}
const bienNhan = async (w: W, id: string) => {
  const r = await w.call("GET", `/api/orders/${id}/receipt`, { as: A });
  assert.equal(r.status, 200, r.text);
  return r.json.receipt;
};
const donPQ = (w: W, pq: string) => lap(w, A, [svc("ZPQ", inDays(3), [], { catalogPriceSeen: { adult: 300000 } })], { diemDen: pq });

test("đơn điểm đến mặc định: biên nhận mang đúng hai câu đang in hôm nay (chữ gieo)", async () => {
  const w = setup();
  const o = await lap(w, A);
  const r = await bienNhan(w, o.id);
  assert.equal(r.thuongHieu, KH.thuongHieu);
  assert.equal(r.khauHieu, KH.khauHieu);
});

test("đơn điểm đến thứ hai có chữ riêng: biên nhận mang chữ của nó; đơn mặc định cùng lúc vẫn mang chữ mặc định", async () => {
  const w = setup();
  const pq = await themPQ(w, { dongThuongHieu: "Tour Đảo Phú Quốc", khauHieu: "Biển xanh Phú Quốc" });
  const r = await bienNhan(w, (await donPQ(w, pq)).id);
  assert.equal(r.thuongHieu, "Tour Đảo Phú Quốc");
  assert.equal(r.khauHieu, "Biển xanh Phú Quốc");
  const md = await bienNhan(w, (await lap(w, A)).id);
  assert.deepEqual({ thuongHieu: md.thuongHieu, khauHieu: md.khauHieu }, KH);
});

test("điểm đến thứ hai để trống chữ: biên nhận mang chữ của điểm đến mặc định (từng ô — trống ô nào lấy ô đó)", async () => {
  const w = setup();
  const pq = await themPQ(w, { dongThuongHieu: "", khauHieu: "" });
  const r = await bienNhan(w, (await donPQ(w, pq)).id);
  assert.deepEqual({ thuongHieu: r.thuongHieu, khauHieu: r.khauHieu }, KH);

  const w2 = setup();
  const pq2 = await themPQ(w2, { dongThuongHieu: "Tour Đảo Phú Quốc", khauHieu: "" });
  const r2 = await bienNhan(w2, (await donPQ(w2, pq2)).id);
  assert.deepEqual({ thuongHieu: r2.thuongHieu, khauHieu: r2.khauHieu }, { thuongHieu: "Tour Đảo Phú Quốc", khauHieu: KH.khauHieu });
});
