// HAI SỐ CỦA KHÁCH TRÊN ĐƠN THEO LUẬT SỔ MỚI trên API THẬT (wrangler dev, D1 local tạm; ADR-0283 Đ1, ADR-0284 Đ3, Đ4 — lát L3):
//  1) đặt mốc hôm nay; đối tác hỏi số điền sẵn, lập đơn «Trả lúc check-in» có hai số, gửi đơn ⇒ dấu 1, không khoản thu, hai số ở lại trên đơn;
//  2) người lập nâng «khách đã trả» tới tổng ⇒ 200, nhật ký trước → sau; thêm một đồng ⇒ 409; mốc cũ ⇒ 409; Kế toán ⇒ 403;
//  2b) đổi sang đối tác khác thiếu hai số đã xác nhận ⇒ 409; kèm thì đổi cả hai;
//  3) nhờ thu hộ ở đơn không phải check-in ⇒ 409, không lưu; dừng mốc ⇒ đơn sau theo luật cũ, nhờ thu hộ ⇒ 409.
// Mốc đặt trên D1 TẠM của lượt chạy và DỪNG lại ở `finally` để kịch bản sau cùng nhóm thấy luật cũ. Tài khoản đối tác dùng một lần. Tên, SĐT là GIẢ.
import assert from "node:assert/strict";
import { ACCOUNTS, call, ensureFakeCatalog, login, orderInput, randomPhone, session, sqlRows } from "./lib.mjs";

await ensureFakeCatalog();
const tag = Date.now().toString(36);
const SA = await session(ACCOUNTS.superAdmin);
const KT = await session(ACCOUNTS.accountant);
const homNay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const datMoc = async (ngay) => {
  const { tuLuc } = (await call(SA, "GET", "/api/moc-so-luong-a")).body;
  const r = await call(SA, "POST", "/api/moc-so-luong-a", { ngay, tuLucDaDoc: tuLuc });
  assert.equal(r.status, 200, JSON.stringify(r.body));
};
let r = await call(SA, "POST", "/api/tra-luc-checkin/dich-vu", { targetKind: "SERVICE", targetCode: "ZE1", allowed: true });
assert.equal(r.status, 200, JSON.stringify(r.body));
const tk = await call(SA, "POST", "/api/staff", { taoHoSoMoi: true, fullName: `Đại Lý Tiền Khách ${tag}`, phone: randomPhone(), roles: ["TRAVEL_AGENCY"] });
assert.equal(tk.status, 201, JSON.stringify(tk.body));
const DT = (await login(tk.body.staff.phone, tk.body.pin)).cookie;
const than = (them) => orderInput({ customerName: `Khách Hai Số ${tag}`, customerPhone: "0913571380", paymentTerm: "PREPAID", ...them });

try {
  await datMoc(homNay);
  // ---- 1) số điền sẵn, lập, gửi đơn
  r = await call(DT, "POST", "/api/orders/tinh-thu-ho", than({ traLucCheckin: true }));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const tong = r.body.dienSan;
  assert.ok(r.body.soLuongA === true && tong > 1000, JSON.stringify(r.body));
  const K = Math.floor(tong / 2);
  r = await call(DT, "POST", "/api/orders", than({ traLucCheckin: true, declaredDeposit: K, nhoThuHo: tong - K }));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const id = r.body.order.id;
  assert.deepEqual([r.body.order.total, r.body.order.declaredDeposit, r.body.order.nhoThuHo], [tong, K, tong - K]);
  r = await call(DT, "POST", `/api/orders/${id}/gui-don`, {});
  assert.deepEqual([r.status, r.body?.nhanh], [200, "B"], JSON.stringify(r.body));
  assert.deepEqual((await sqlRows(`SELECT status, agent_ledger_basis AS dau, declared_deposit AS k, collect_on_behalf_amount AS x FROM orders WHERE id = '${id}'`))[0], { status: "confirmed", dau: 1, k: K, x: tong - K });
  assert.equal((await sqlRows(`SELECT count(*) AS n FROM bil_payment_receipt WHERE order_id = '${id}'`))[0].n, 0);
  // Lát L4a: biên nhận và số cần thu đọc cùng hai số đó; đơn chưa thu đồng nào nên số cần thu = số nhờ thu hộ.
  r = await call(DT, "GET", `/api/orders/${id}/receipt`);
  assert.deepEqual([r.status, r.body?.receipt?.tienKhach, r.body?.receipt?.conLai], [200, { daTraNoiBan: K, canThuCheckin: tong - K, coQuay: false, coTraTourDao: false }, tong - K], JSON.stringify(r.body));
  r = await call(DT, "GET", `/api/orders/${id}/tien-khach`);
  assert.deepEqual([r.status, r.body?.tienKhach?.canThu, r.body?.tienKhach?.nhomKhach?.nhoThuHo], [200, { trangThai: "can_thu", canThu: tong - K, choXacNhan: 0, daXacNhan: 0, daThuHo: null }, tong - K], JSON.stringify(r.body));
  r = await call(KT, "POST", "/api/orders/can-thu", { orderIds: [id] });
  assert.deepEqual([r.status, r.body?.canThu?.[id]?.canThu], [200, tong - K], JSON.stringify(r.body));
  console.log("✓ 1) Số điền sẵn, lập đơn có hai số, gửi đơn: dấu 1, không khoản thu; biên nhận và số cần thu khớp");

  // ---- 2) sửa sau xác nhận
  const don = async () => (await call(DT, "GET", `/api/orders/${id}`)).body.order;
  const cu = (await don()).updatedAt;
  const sua = (ai, so, expectedUpdatedAt) => call(ai, "PUT", `/api/orders/${id}/tien-khach`, { expectedUpdatedAt, ...so });
  r = await sua(DT, { declaredDeposit: tong, nhoThuHo: 0 }, cu);
  assert.deepEqual([r.status, r.body?.order?.declaredDeposit, r.body?.order?.nhoThuHo], [200, tong, 0], JSON.stringify(r.body));
  const nk = await sqlRows(`SELECT detail FROM audit_log WHERE order_id = '${id}' AND action = 'customer_paid_changed'`);
  assert.equal(nk.length, 1);
  assert.match(nk[0].detail, /^Đối tác đã thu của khách: [\d.]+ ₫ → [\d.]+ ₫; Nhờ Tour Đảo thu hộ lúc check-in: [\d.]+ ₫ → 0 ₫$/);
  r = await sua(DT, { declaredDeposit: 1 }, cu);
  assert.deepEqual([r.status, r.body?.error?.code], [409, "stale"], JSON.stringify(r.body));
  const moi = (await don()).updatedAt;
  r = await sua(DT, { declaredDeposit: tong + 1 }, moi);
  assert.deepEqual([r.status, r.body?.error?.code], [409, "khach_da_tra_vuot"], JSON.stringify(r.body));
  assert.equal((await sua(KT, { declaredDeposit: 1 }, moi)).status, 403);
  assert.equal((await don()).declaredDeposit, tong);
  console.log("✓ 2) Người lập sửa sau xác nhận; vượt trần, mốc cũ ⇒ 409; Kế toán ⇒ 403");

  // ---- 2b) đổi sang đối tác khác: phải kèm hai số người bấm đã xác nhận (lời chủ 25/12/2026)
  const o2 = await don();
  const tk2 = await call(SA, "POST", "/api/staff", { taoHoSoMoi: true, fullName: `Đại Lý Nhận Đơn ${tag}`, phone: randomPhone(), roles: ["TRAVEL_AGENCY"] });
  assert.equal(tk2.status, 201, JSON.stringify(tk2.body));
  const doiKhach = (them) => call(SA, "PUT", `/api/orders/${id}/booker`, { customerName: o2.customerName, customerPhone: o2.customerPhone, bookerPartyId: tk2.body.staff.partyId, expectedUpdatedAt: o2.updatedAt, ...them });
  r = await doiKhach({});
  assert.deepEqual([r.status, r.body?.error?.code, r.body?.error?.tienKhach?.khachDaTraDoiTac], [409, "can_xac_nhan_tien_khach", tong], JSON.stringify(r.body));
  r = await doiKhach({ tienKhach: { declaredDeposit: 0, nhoThuHo: tong } });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual((await sqlRows(`SELECT booker_party_id AS ben, declared_deposit AS k, collect_on_behalf_amount AS x FROM orders WHERE id = '${id}'`))[0], { ben: tk2.body.staff.partyId, k: 0, x: tong });
  assert.equal((await sqlRows(`SELECT count(*) AS n FROM audit_log WHERE order_id = '${id}' AND action = 'customer_paid_changed'`))[0].n, 2);
  console.log("✓ 2b) Đổi đối tác: thiếu hai số ⇒ 409, không đổi gì; kèm hai số ⇒ đổi cả hai trong một lần");

  // ---- 3) không phải check-in; dừng mốc
  r = await call(DT, "POST", "/api/orders", than({ traLucCheckin: false, nhoThuHo: 1 }));
  assert.deepEqual([r.status, r.body?.error?.code], [409, "thu_ho_ngoai_check_in"], JSON.stringify(r.body));
  // Đơn «Trả lúc check-in» mà chưa ai xem số nhờ thu hộ (nháp soạn trước ngày bắt đầu): không gửi được; xem rồi để 0 thì gửi được (lời chủ 25/12/2026).
  r = await call(DT, "POST", "/api/orders", than({ traLucCheckin: true, nhoThuHo: 0 }));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const chua = r.body.order;
  r = await call(DT, "POST", `/api/orders/${chua.id}/gui-don`, {});
  assert.deepEqual([r.status, r.body?.error?.code], [409, "thu_ho_chua_xem"], JSON.stringify(r.body));
  r = await call(DT, "PUT", `/api/orders/${chua.id}`, { ...than({ traLucCheckin: true, nhoThuHo: 0, daXemThuHo: true, bookerPartyId: chua.bookerPartyId }), expectedUpdatedAt: chua.updatedAt });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal((await call(DT, "POST", `/api/orders/${chua.id}/gui-don`, {})).status, 200);
  await datMoc(null);
  r = await call(DT, "POST", "/api/orders", than({ traLucCheckin: true, nhoThuHo: 1 }));
  assert.deepEqual([r.status, r.body?.error?.code], [409, "thu_ho_khong_ap"], JSON.stringify(r.body));
  console.log("✓ 3) Nhờ thu hộ ngoài check-in, hoặc đơn theo luật cũ ⇒ 409; chưa ai xem số nhờ thu hộ ⇒ không gửi được");
} finally {
  await datMoc(null);
}
console.log("E2E TIEN KHACH TREN DON OK");
