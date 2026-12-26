// «XOÁ HẲN» ĐƠN (ADR-0288) trên API THẬT (wrangler dev, D1 local tạm — workerd). Bài từng nhánh ở src/xoa-han-don*.test.ts (khung thử SQLite); ở đây giữ điều chỉ D1 thật trả lời được:
// lô khoảng 60 câu có trigger đọc vé xoá chạy trọn; câu gác json_extract; khoá ngoại; PIN thật qua bộ chống dò. Cuối máy chạy kiểm dữ liệu R-ORD-XH-1, 2 trên chính dữ liệu này.
import assert from "node:assert/strict";
import { ACCOUNTS, call, catalogService, ensureFakeCatalog, orderInput, session, sqlRows, vnDate } from "./lib.mjs";

await ensureFakeCatalog();
const SUPER = await session(ACCOUNTS.superAdmin);
const ADMIN = await session(ACCOUNTS.admin);
const SALES = await session(ACCOUNTS.salesA);
const tag = Date.now().toString(36);
const hinh = (r) => `${r.status} ${JSON.stringify(r.body)}`;
const lap = async (ten, tien) => {
  let r = await call(SALES, "POST", "/api/orders", orderInput({ customerName: `${ten} ${tag}`, customerPhone: "0913570088", services: [catalogService({ departDate: vnDate(6) })] }));
  assert.equal(r.status, 201, hinh(r));
  const o = r.body.order;
  r = await call(SALES, "POST", `/api/orders/${o.id}/status`, { status: "confirmed" });
  assert.equal(r.status, 200, hinh(r));
  if (tien) { r = await call(SALES, "POST", `/api/orders/${o.id}/payments`, { soTien: tien, hinhThuc: "CASH", nguoiThu: "toi" }); assert.equal(r.status, 201, hinh(r)); }
  r = await call(SUPER, "POST", `/api/orders/${o.id}/xoa`, { lyDo: "Đơn thử" });
  assert.equal(r.status, 200, hinh(r));
  return o;
};
const xoaHan = (cookie, ids, pin, them = {}) => call(cookie, "POST", "/api/orders/xoa-han", { ids, lyDo: "Dọn đơn thử", pin, xacNhanChungTu: true, ...them });

const x = await lap("Khách Xoá Hẳn", 100000);
const y = await lap("Khách Xoá Hẳn Hai", 0);
let r = await xoaHan(SALES, [x.id], ACCOUNTS.salesA.pin);
assert.equal(r.status, 403, hinh(r));
r = await xoaHan(SUPER, [x.id], "000000");
assert.equal(r.status, 401, hinh(r));
r = await call(SUPER, "POST", "/api/orders/xoa-han/xem-truoc", { ids: [x.id] });
assert.equal(r.status, 200, hinh(r));
assert.equal(r.body.don[0].daThu, 100000, hinh(r));
console.log("✓ Bán hàng 403; sai PIN 401; xem trước nêu đúng 100.000 đã thu");

r = await xoaHan(SUPER, [x.id], ACCOUNTS.superAdmin.pin);
assert.equal(r.status, 200, hinh(r));
assert.deepEqual(r.body.daXoa.map((d) => d.id), [x.id], hinh(r));
r = await xoaHan(ADMIN, [y.id], ACCOUNTS.admin.pin);
assert.deepEqual(r.body.daXoa?.map((d) => d.id), [y.id], hinh(r));
r = await call(SUPER, "GET", `/api/orders/${x.id}`);
assert.ok([404, 410].includes(r.status), hinh(r));
const dem = async (cau) => JSON.stringify(await sqlRows(cau));
assert.match(await dem(`SELECT (SELECT count(*) FROM bil_payment_receipt WHERE order_id = '${x.id}') + (SELECT count(*) FROM bil_debt_line WHERE order_id = '${x.id}') + (SELECT count(*) FROM order_service WHERE order_id = '${x.id}') + (SELECT count(*) FROM ord_purge_ticket) AS con_lai`), /"con_lai":\s*0/);
assert.match(await dem(`SELECT count(*) AS so_dong FROM ord_purge_log WHERE order_id IN ('${x.id}', '${y.id}')`), /"so_dong":\s*2/);
console.log("✓ Toàn quyền và Quản trị xoá hẳn trên D1 thật: không còn dòng tiền, dịch vụ, vé xoá; sổ xoá hai dòng");

// Thẻ «Đối tác nợ» của Sổ công nợ (bản 3.123) trên D1 thật: đơn còn nợ có trên thẻ đúng số của Phiếu; vào «Dữ liệu đã xoá» thì rời thẻ, xoá hẳn thì tổng của thẻ không đổi thêm.
const KT = await session(ACCOUNTS.accountant);
const docThe = async () => {
  const t = await call(KT, "GET", "/api/ledger/doi-tac-no");
  assert.equal(t.status, 200, hinh(t));
  const hang = [...t.body.doiTac, ...t.body.khachLe.hang];
  return { don: new Map(hang.flatMap((h) => h.don.map((d) => [d.orderId, d]))), no: hang.reduce((s, h) => s + h.no, 0) };
};
const truoc = await docThe();
r = await call(SALES, "POST", "/api/orders", orderInput({ customerName: `Khách Thẻ Nợ ${tag}`, customerPhone: "0913570089", services: [catalogService({ departDate: vnDate(6) })] }));
assert.equal(r.status, 201, hinh(r));
const z = r.body.order;
r = await call(SALES, "POST", `/api/orders/${z.id}/status`, { status: "confirmed" });
assert.equal(r.status, 200, hinh(r));
const co = await docThe();
r = await call(KT, "GET", `/api/orders/${z.id}/cong-no-dai-ly`);
assert.equal(r.status, 200, hinh(r));
assert.ok(r.body.phieu.conLai > 0, "chống bài rỗng: đơn còn nợ");
assert.deepEqual([co.don.get(z.id)?.conLai, co.no - truoc.no], [r.body.phieu.conLai, r.body.phieu.conLai], "thẻ = Phiếu");
r = await call(SUPER, "POST", `/api/orders/${z.id}/xoa`, { lyDo: "Đơn thử" });
assert.equal(r.status, 200, hinh(r));
const daXoa = await docThe();
r = await xoaHan(SUPER, [z.id], ACCOUNTS.superAdmin.pin);
assert.equal(r.status, 200, hinh(r));
const xong = await docThe();
assert.deepEqual([daXoa.don.has(z.id), daXoa.no, xong.don.has(z.id), xong.no], [false, truoc.no, false, truoc.no]);
console.log("✓ Thẻ «Đối tác nợ»: đơn rời thẻ khi xoá, xoá hẳn xong tổng về đúng như trước khi có đơn");
