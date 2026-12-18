// ADR-0142 Task 4 — danh sách trắng «được giao» của Bán hàng phụ trách trên API thật (SQLite thật, cả ứng dụng): sửa chuyến được, xem lịch sử được,
// cờ `laBanHangPhuTrach` ở chi tiết đơn; KHÔNG huỷ được, KHÔNG sửa đơn, người khác không có cờ. Ô Bán hàng của B mở bằng route «Đổi» của Quản trị (ADR-0276: người lập xác nhận thẳng đã là người phụ trách).
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, ACC, ADM, B, setup, lap } from "../../../tests/audit/xac-nhan-khung.mjs";

const pty = (id: string) => `pty-${id}`;

test("Bán hàng phụ trách (không phải người lập, không phụ trách HDV): sửa chuyến 200, thấy lịch sử, có cờ; huỷ 403; Kế toán vẫn 403; người khác không có cờ", async () => {
  const w = setup();
  const o = await lap(w, A);
  const xn = await w.xacNhanDon(o.id, A);
  assert.equal(xn.status, 200, xn.text);
  // ADR-0276 Đ2: A xác nhận thẳng đơn mình lập, không mời ai ⇒ A đã là người phụ trách. Bài cần người phụ trách KHÔNG phải người lập ⇒ Quản trị «Đổi» sang B bằng route thật
  // (trước ADR-0276 bài chèn thẳng một dòng ô cho B vì đơn vừa xác nhận chưa có ai).
  assert.equal(w.q("SELECT party_id p FROM dsp_sales_owner WHERE order_id = ? AND valid_to_at IS NULL", o.id)[0]?.p, pty(A));
  const doi = await w.call("PUT", `/api/orders/${o.id}/ban-hang`, { as: ADM, body: { staffId: B } });
  assert.equal(doi.status, 200, doi.text);

  const xemB = await w.call("GET", `/api/orders/${o.id}`, { as: B });
  assert.equal(xemB.status, 200, xemB.text);
  assert.equal(xemB.json.laBanHangPhuTrach, true);
  assert.equal(xemB.json.canModify, false, "cờ mới KHÔNG cho order.modify");
  assert.ok(xemB.json.history.length > 0, "order.history.view theo cờ: thấy lịch sử rút gọn");
  const xemA = await w.call("GET", `/api/orders/${o.id}`, { as: A });
  assert.equal(xemA.json.laBanHangPhuTrach, false, "người lập không mặc nhiên là Bán hàng phụ trách");

  const dv = xemA.json.order.services[0];
  const trip = (as: string) => w.call("PUT", `/api/orders/${o.id}/trip`, { as, body: { expectedUpdatedAt: xemA.json.order.updatedAt, services: [{ id: dv.id, departDate: dv.departDate, departTime: "", pickupTime: "07:30", pickupPlace: "Khách sạn Mới", checkinDate: "", checkinTime: "", checkinPlace: "", note: "" }] } });
  const ke = await trip(ACC);
  assert.equal(ke.status, 403, `Kế toán: ${ke.text}`);
  const ban = await trip(B);
  assert.equal(ban.status, 200, ban.text);

  const huy = await w.call("POST", `/api/orders/${o.id}/status`, { as: B, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } });
  assert.equal(huy.status, 403, `không huỷ được: ${huy.text}`);
  assert.equal(w.q("SELECT status FROM orders WHERE id = ?", o.id)[0].status, "confirmed");

});
