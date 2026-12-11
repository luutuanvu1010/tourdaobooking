// CHÍNH SÁCH GIÁ THEO NGÀY ĐI trên API THẬT (wrangler dev, D1 local tạm; ADR-0266):
//  1) Một nhóm dùng một lần + dịch vụ riêng ZCS1 (người lớn 1.000.000). Kế toán đặt chính sách 1.150.000 cho ngày đi D+20 … D+40; Kế toán tự duyệt ⇒ 403; Bán hàng ⇒ 403;
//     Toàn quyền duyệt ⇒ 200 (Đ3).
//  2) Bán hàng lập đơn 2 người lớn ngày D+25 ⇒ 2.300.000, chụp `price_policy_id`; ngày D+10 ⇒ 2.000.000, không chính sách; form báo giá cũ cho D+25 ⇒ 409 catalog_changed (Đ2).
//     Form lập đơn (`for-order`) có đoạn ngày D+20 … D+40 với giá 1.150.000 — cùng số máy chủ tính.
//  3) Kết thúc chính sách ⇒ đơn mới D+25 về 1.000.000; đơn đã lập giữ nguyên.
// Dịch vụ ZCS1 NGỪNG BÁN ở `finally` (kịch bản sau cùng nhóm không thấy); chỉ đọc tài khoản dùng chung; không đổi công ty chủ, điểm đến.
import assert from "node:assert/strict";
import { ACCOUNTS, call, ensureFakeCatalog, orderInput, session, sql, sqlRows, vnDate } from "./lib.mjs";

await ensureFakeCatalog();
const AT = "'2026-01-01T00:00:00.000Z'";
const tag = Date.now().toString(36);
await sql(`INSERT INTO catalog_item (code,name,unit,price_adult,price_child,price_senior,price_infant,note_child,note_senior,note_infant,sheet_row,in_sheet,first_seen_at,updated_at) VALUES
  ('ZCS1','Vé chính sách giá thử','perPax',1000000,NULL,NULL,NULL,NULL,NULL,NULL,197,1,${AT},${AT})
  ON CONFLICT(code) DO UPDATE SET name = excluded.name, price_adult = excluded.price_adult, in_sheet = 1`);
const SA = await session(ACCOUNTS.superAdmin);
const KT = await session(ACCOUNTS.accountant);
const BH = await session(ACCOUNTS.salesA);
const TU = vnDate(20), DEN = vnDate(40), TRONG = vnDate(25), NGOAI = vnDate(10);
const sv = (ngay, gia) => ({ kind: "catalog", catalogCode: "ZCS1", pax: { adult: 2 }, catalogPriceSeen: { adult: gia }, departDate: ngay, pickupChoice: "KHONG_DON" });
const lap = (ngay, gia) => call(BH, "POST", "/api/orders", orderInput({ customerName: `Khách Chính Sách ${tag}`, customerPhone: "0913571361", services: [sv(ngay, gia)] }));
let policyId = null;
try {
  // ---- 1) dựng nhóm, đặt, duyệt
  let r = await call(SA, "POST", "/api/catalog/groups", { name: `Nhóm giá ${tag}` });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const nhom = r.body.group.code;
  r = await call(SA, "PUT", "/api/catalog/group-assignments", { codes: ["ZCS1"], groupCode: nhom });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const than = { nhom, tuNgay: TU, denNgay: DEN, ghiChu: "Bảng giá thử", dong: [{ ma: "ZCS1", gia: { adult: 1150000 } }] };
  assert.equal((await call(BH, "POST", "/api/catalog/chinh-sach-gia", than)).status, 403, "Bán hàng không đặt được");
  r = await call(KT, "POST", "/api/catalog/chinh-sach-gia", than);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  policyId = r.body.chinhSach.id;
  r = await call(KT, "POST", `/api/catalog/chinh-sach-gia/${policyId}/duyet`, {});
  assert.deepEqual([r.status, r.body?.error?.code], [403, "price_policy_self_approve"], "người đặt không tự duyệt");
  assert.equal((await call(BH, "POST", `/api/catalog/chinh-sach-gia/${policyId}/duyet`, {})).status, 403);
  r = await call(SA, "POST", `/api/catalog/chinh-sach-gia/${policyId}/duyet`, {});
  assert.equal(r.status, 200, JSON.stringify(r.body));
  console.log("✓ 1) Kế toán đặt, tự duyệt 403, Bán hàng 403, Toàn quyền duyệt");

  // ---- 2) tính tiền theo ngày đi
  r = await lap(TRONG, 1150000);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const donTrong = r.body.order.id;
  let [d] = await sqlRows(`SELECT o.subtotal, i.base_price, i.price_policy_id FROM orders o JOIN order_item i ON i.order_id = o.id AND i.line_kind = 'SERVICE' WHERE o.id = '${donTrong}'`);
  assert.deepEqual([d.subtotal, d.base_price, d.price_policy_id], [2300000, 1150000, policyId]);
  r = await lap(NGOAI, 1000000);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  [d] = await sqlRows(`SELECT o.subtotal, i.price_policy_id FROM orders o JOIN order_item i ON i.order_id = o.id AND i.line_kind = 'SERVICE' WHERE o.id = '${r.body.order.id}'`);
  assert.deepEqual([d.subtotal, d.price_policy_id], [2000000, null]);
  r = await lap(TRONG, 1000000);
  assert.deepEqual([r.status, r.body?.error?.code], [409, "catalog_changed"], JSON.stringify(r.body));
  r = await call(BH, "GET", "/api/catalog/for-order?diemDen=tat-ca");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const it = r.body.items.find((x) => x.code === "ZCS1");
  assert.deepEqual(it?.giaTheoNgay?.map((g) => [g.tu, g.den, g.prices.adult]), [[TU, DEN, 1150000]], "đoạn ngày của form khớp máy chủ");
  console.log("✓ 2) D+25 ⇒ 2.300.000 (chụp chính sách), D+10 ⇒ 2.000.000, giá cũ ⇒ 409, form có đoạn 1.150.000");

  // ---- 3) kết thúc
  assert.equal((await call(KT, "POST", `/api/catalog/chinh-sach-gia/${policyId}/ket-thuc`, {})).status, 200);
  policyId = null;
  r = await lap(TRONG, 1000000);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  [d] = await sqlRows(`SELECT subtotal FROM orders WHERE id = '${donTrong}'`);
  assert.equal(d.subtotal, 2300000, "đơn đã lập giữ nguyên");
  const nk = await sqlRows("SELECT action, detail FROM audit_log WHERE action LIKE 'catalog_price_policy_%' ORDER BY created_at");
  assert.deepEqual(nk.map((x) => x.action), ["catalog_price_policy_added", "catalog_price_policy_approved", "catalog_price_policy_ended"]);
  assert.ok(nk.every((x) => !/1\.150\.000|1150000/.test(x.detail)), "nhật ký không chép bảng giá");
  console.log("✓ 3) kết thúc ⇒ đơn mới về giá hiện tại; đơn đã lập giữ; ba dòng nhật ký không chép giá");
} finally {
  if (policyId) await call(KT, "POST", `/api/catalog/chinh-sach-gia/${policyId}/ket-thuc`, {});
  await call(SA, "PUT", "/api/catalog/ZCS1/ngung-ban", { ngungBan: true });
}
