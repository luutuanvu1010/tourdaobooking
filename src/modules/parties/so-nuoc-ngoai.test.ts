// ADR-0250 Đ5 (kế hoạch bản 3, Task 4): hồ sơ nhận số điện thoại nước ngoài ở bốn nơi của hồ sơ — lập đơn (`newBooker`), Danh bạ (thêm liên hệ), tra hồ sơ theo số
// (`/api/parties/lookup`), ô tìm đối tác theo số (`soTimDoiTac`). Tra trùng theo số đầy đủ như số Việt Nam. Khung thử thật. Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, inDays, setup, svc } from "../../../tests/audit/xac-nhan-khung.mjs";
import { soTimDoiTac } from "../../shared/phan-doi-tac-hien-thi.ts";
import { parseBooker } from "../../shared/booker.ts";

const lap = (w: ReturnType<typeof setup>, phone: string) =>
  w.call("POST", "/api/orders", { as: A, body: { customerName: "John", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))], newBooker: { fullName: "John Smith", phone } } });

test("lập đơn với số nước ngoài: tạo hồ sơ số chính +61412345678; gõ lại dạng 00… dùng lại hồ sơ đó; lookup theo số ra hồ sơ", async () => {
  const w = setup();
  const r = await lap(w, "+61 412 345 678");
  assert.equal(r.status, 201, r.text);
  const ben = r.json.order.bookerPartyId as string;
  assert.deepEqual(w.q("SELECT value_normalized AS v, is_primary AS c FROM pty_contact_point WHERE party_id = ? AND contact_kind_code = 'PHONE'", ben).map((x: object) => ({ ...x })), [{ v: "+61412345678", c: 1 }]);
  const lai = await lap(w, "0061 412 345 678");
  assert.equal(lai.status, 201, lai.text);
  assert.equal(lai.json.order.bookerPartyId, ben);
  assert.equal(lai.json.bookerReused, true);
  const tra = await w.call("GET", `/api/parties/lookup?phone=${encodeURIComponent("+61412345678")}`, { as: A });
  assert.equal(tra.status, 200, tra.text);
  assert.deepEqual(tra.json.matches.map((m: { id: string }) => m.id), [ben]);
  const sai = await lap(w, "+61 41");
  assert.deepEqual([sai.status, sai.json.error?.message], [400, "Số điện thoại không hợp lệ (số Việt Nam 10 số, hoặc số nước ngoài dạng +mã nước)."]);
});

test("Danh bạ: thêm liên hệ số nước ngoài cho hồ sơ được; số sai nhận câu mới", async () => {
  const w = setup();
  const r = await lap(w, "0905000888");
  const ben = r.json.order.bookerPartyId as string;
  const them = (value: string) => w.call("POST", `/api/parties/${ben}/contacts`, { as: A, body: { kind: "PHONE", value } });
  const ok = await them("+44 20 7946 0958");
  assert.ok(ok.status === 200 || ok.status === 201, ok.text);
  assert.equal(w.q("SELECT count(*) AS c FROM pty_contact_point WHERE party_id = ? AND value_normalized = '+442079460958'", ben)[0].c, 1);
  const sai = await them("+44 1");
  assert.equal(sai.status, 400, sai.text);
  assert.match(sai.json.error.message, /số nước ngoài dạng \+mã nước/);
});

test("ô tìm đối tác theo số và parseBooker nhận số nước ngoài", () => {
  const vp = { id: "x", permissions: ["SALES"] as const };
  assert.equal(soTimDoiTac(vp as never, "+61 412 345 678"), "+61412345678");
  assert.equal(soTimDoiTac(vp as never, "0905 000 111"), "0905000111");
  assert.deepEqual(parseBooker(undefined, { fullName: "John", phone: "0061412345678" }), { ok: true, value: { kind: "new", fullName: "John", phone: "+61412345678" } });
});
