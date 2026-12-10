// ADR-0250 (kế hoạch bản 3 Task 5): bài canh HAI trợ giúp dựng dữ liệu của bộ thử — mặc định mới «đơn thử có bên đặt người mua mới» (`w.call` của tests/audit/harness.mjs thêm
// `newBooker` khi thân lập đơn không có khoá bên đặt) và «đơn khách lẻ kiểu cũ» (`w.donKhachLeCu`, `w.xacNhanKhachLeCu`). Bài nào dựa vào hai trợ giúp này để giữ kỳ vọng cũ thì
// trợ giúp phải ra ĐÚNG hình dạng đơn khách lẻ trước bản 3: giảm giá tự do qua được, không bên đặt, dấu «đơn đối tác» 0, «chỉ thu hộ tiền mặt» 0, bản chụp NONE sau «Chụp bù»,
// biên nhận mẫu nội bộ, không phiếu công nợ, chi tiết đơn `bookerLaDoiTac` false. Khung thử thật (tests/audit/xac-nhan-khung.mjs). Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { truocMocBd1 } from "../tests/audit/harness.mjs";
import { A, ACC, inDays, setup, svc } from "../tests/audit/xac-nhan-khung.mjs";
import { CHECKS } from "../scripts/audit-checks.mjs";

test("mặc định mới: lập đơn không khoá bên đặt ⇒ bên đặt là người mua mới mang «Khách lẻ»; xác nhận ⇒ đơn đối tác, cấp người mua mới có mức", async () => {
  const w = setup();
  const r = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))] } });
  assert.equal(r.status, 201, r.text);
  const ben = w.q("SELECT booker_party_id AS b FROM orders WHERE id = ?", r.json.order.id)[0].b;
  assert.deepEqual(w.q("SELECT role_type_code AS c FROM pty_party_role WHERE party_id = ? AND valid_to_date IS NULL", ben).map((x: { c: string }) => x.c), ["LD_MUA_MOI"]);
  const x = await w.call("POST", `/api/orders/${r.json.order.id}/status`, { as: A, body: { status: "confirmed" } });
  assert.equal(x.status, 200, x.text);
  assert.deepEqual(w.q("SELECT commission_status AS s FROM ord_service_terms WHERE order_id = ?", r.json.order.id).map((t: { s: string }) => t.s), ["SET"], "cấp người mua mới có mức 0 %");
  const khong = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))] }, khongBenDatMacDinh: true });
  assert.equal(khong.status, 400, "khongBenDatMacDinh: thân giữ nguyên, máy chủ áp luật");
});

test("donKhachLeCu: giảm giá tự do, không bên đặt, hai dấu 0, bản chụp NONE, biên nhận nội bộ, không phiếu công nợ, bookerLaDoiTac false", async () => {
  const w = setup();
  const id = await w.donKhachLeCu({ as: A, keToan: ACC, body: { customerName: "Khách Lẻ Cũ", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))], discount: 100_000 } });
  const d = w.q("SELECT status, booker_party_id AS b, booker_partner_snapshot AS dau, partner_cash_only AS tm, discount FROM orders WHERE id = ?", id)[0];
  assert.deepEqual([d.status, d.b, d.dau, d.tm, d.discount], ["confirmed", null, 0, 0, 100_000]);
  assert.deepEqual(w.q("SELECT commission_status AS s FROM ord_service_terms WHERE order_id = ?", id).map((t: { s: string }) => t.s), ["NONE"]);
  const bn = await w.call("GET", `/api/orders/${id}/receipt`, { as: A });
  assert.equal(bn.status, 200, bn.text);
  assert.equal(bn.json.receipt.mau, "noi_bo");
  const pc = await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: ACC });
  assert.deepEqual([pc.status, pc.json.error?.code], [409, "khong_phai_don_dai_ly"], pc.text);
  const ct = await w.call("GET", `/api/orders/${id}`, { as: A });
  assert.equal(ct.json.order.bookerLaDoiTac, false);
});

test("B3-R19: đơn kiểu cũ dựng bằng SQL (donKhachLeCu và «cách dựng thứ hai») xác nhận TRƯỚC mốc R-ORD-BD1 ⇒ kiểm dữ liệu R-ORD-BD1 không đếm; đơn mới hợp lệ cũng không", async () => {
  const w = setup();
  const kiem = CHECKS.find((c: { code: string }) => c.code === "R-ORD-BD1");
  assert.ok(kiem);
  const dem = () => Number(Object.values(w.sqlite.prepare(kiem.sql).get() as Record<string, number>)[0]);
  const mot = await w.donKhachLeCu({ as: A, keToan: ACC, body: { customerName: "Khách Lẻ Cũ", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))] } });
  // «cách dựng thứ hai»: xác nhận qua route với bên đặt đối tác, rồi SQL gỡ bên đặt, hai dấu về 0 (như so-vang-dat-coc, ve-dien-tu…)
  const r = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))] } });
  assert.equal(r.status, 201, r.text);
  const x = await w.call("POST", `/api/orders/${r.json.order.id}/status`, { as: A, body: { status: "confirmed" } });
  assert.equal(x.status, 200, x.text);
  assert.equal(dem(), 0, "đơn mới hợp lệ không vi phạm");
  w.sqlite.prepare(`UPDATE orders SET booker_partner_snapshot = 0, partner_cash_only = 0, booker_party_id = NULL, confirmed_at = ${truocMocBd1("confirmed_at")} WHERE id = ?`).run(r.json.order.id);
  assert.equal(dem(), 0);
  const moc = w.q("SELECT cutoff_at AS m FROM ord_audit_cutoff WHERE code = 'R-ORD-BD1'")[0].m;
  for (const id of [mot, r.json.order.id]) assert.ok(w.q("SELECT confirmed_at AS c FROM orders WHERE id = ?", id)[0].c < moc, "xác nhận trước mốc");
});
