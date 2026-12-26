// `GET /api/catalog/for-order` kèm khoảng «Ngừng bán theo ngày» của từng dịch vụ để form lập đơn ẩn dịch vụ trúng ngày đi (ADR-0220). Cổng ghi đơn ở `orders` giữ nguyên.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../../../tests/audit/harness.mjs";

const SALES = "11111111-1111-4111-8111-111111111111";
const NOW = "2026-09-01T00:00:00.000Z";

function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: SALES, phone: "0900000001", name: "An", perms: ["SALES"] });
  for (const [code, row] of [["T3D", 1], ["PHAO", 2]] as const) {
    w.sqlite.exec(`INSERT INTO catalog_item (code, name, unit, price_adult, price_child, price_senior, price_infant, sheet_row, in_sheet, first_seen_at, updated_at)
      VALUES ('${code}', 'Dịch vụ ${code}', 'perPax', 100000, NULL, NULL, NULL, ${row}, 1, '${NOW}', '${NOW}')`);
  }
  return w;
}
const them = (w: ReturnType<typeof setup>, id: string, ma: string, tu: string, den: string, ended: string | null = null) =>
  w.sqlite.exec(`INSERT INTO ctl_sales_pause (id, scope, catalog_code, from_date, to_date, created_at, updated_at, ended_at) VALUES ('${id}', 'SERVICE', '${ma}', '${tu}', '${den}', '${NOW}', '${NOW}', ${ended ? `'${ended}'` : "NULL"})`);

test("for-order: dịch vụ có khoảng ngừng bán còn hiệu lực mang ngungBanNgay; dịch vụ khác, khoảng đã kết thúc hoặc đã qua thì không", async () => {
  const w = setup();
  them(w, "k1", "T3D", "2099-12-25", "2100-01-05");
  them(w, "k2", "PHAO", "2099-12-25", "2100-01-05", NOW); // đã kết thúc
  them(w, "k3", "PHAO", "2020-01-01", "2020-01-05"); // đã qua
  const r = await w.call("GET", "/api/catalog/for-order", { as: SALES });
  assert.equal(r.status, 200, r.text);
  const theoMa = new Map<string, any>(r.json.items.map((i: any) => [i.code, i]));
  assert.deepEqual(theoMa.get("T3D").ngungBanNgay, [{ tu: "2099-12-25", den: "2100-01-05" }]);
  assert.equal("ngungBanNgay" in theoMa.get("PHAO"), false);
});

test("for-order: dịch vụ ngừng bán theo ngày VẪN có trong danh sách (chỉ ngừng đúng ngày đó); GET /api/catalog của văn phòng không kèm khoảng", async () => {
  const w = setup();
  them(w, "k1", "T3D", "2099-12-25", "2100-01-05");
  const fo = await w.call("GET", "/api/catalog/for-order", { as: SALES });
  assert.deepEqual(fo.json.items.map((i: any) => i.code), ["PHAO", "T3D"]);
  const vp = await w.call("GET", "/api/catalog", { as: SALES });
  assert.equal(vp.json.items.some((i: any) => "ngungBanNgay" in i), false);
});

test("giả định 1: ngừng bán vĩnh viễn (cờ ẩn) ⇒ không có trong for-order cho tới khi mở bán lại", async () => {
  const w = setup();
  w.sqlite.exec(`INSERT INTO catalog_override (code, hidden, updated_at) VALUES ('T3D', 1, '${NOW}')`);
  const an = await w.call("GET", "/api/catalog/for-order", { as: SALES });
  assert.deepEqual(an.json.items.map((i: any) => i.code), ["PHAO"]);
  w.sqlite.exec(`UPDATE catalog_override SET hidden = 0 WHERE code = 'T3D'`);
  const hien = await w.call("GET", "/api/catalog/for-order", { as: SALES });
  assert.deepEqual(hien.json.items.map((i: any) => i.code), ["PHAO", "T3D"]);
});

test("giả định 2, 3: ngày lẻ hoặc đoạn ngày được máy chủ trả đúng đầu cuối (form so ngày để ẩn / hiện lại)", async () => {
  const w = setup();
  them(w, "k1", "T3D", "2027-03-13", "2027-03-13");
  them(w, "k2", "PHAO", "2027-03-13", "2027-03-17");
  const r = await w.call("GET", "/api/catalog/for-order", { as: SALES });
  const m = new Map<string, any>(r.json.items.map((i: any) => [i.code, i]));
  assert.deepEqual(m.get("T3D").ngungBanNgay, [{ tu: "2027-03-13", den: "2027-03-13" }]);
  assert.deepEqual(m.get("PHAO").ngungBanNgay, [{ tu: "2027-03-13", den: "2027-03-17" }]);
});

test("giả định 4: khoảng nằm hẳn trong quá khứ không còn được gửi; khoảng đang chạy vẫn gửi cả phần đã qua của nó", async () => {
  const w = setup();
  them(w, "k1", "T3D", "2020-03-13", "2020-03-17");
  const r = await w.call("GET", "/api/catalog/for-order", { as: SALES });
  assert.equal("ngungBanNgay" in r.json.items.find((i: any) => i.code === "T3D"), false);
  const hn = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  them(w, "k2", "PHAO", "2020-01-01", hn); // đang chạy tới hôm nay
  const r2 = await w.call("GET", "/api/catalog/for-order", { as: SALES });
  assert.deepEqual(r2.json.items.find((i: any) => i.code === "PHAO").ngungBanNgay, [{ tu: "2020-01-01", den: hn }]);
});

test("ngừng bán theo NHÓM: mọi dịch vụ đang thuộc nhóm mang khoảng; dịch vụ ngoài nhóm thì không", async () => {
  const w = setup();
  const ADM = "22222222-2222-4222-8222-222222222222";
  seedStaff(w.sqlite, { id: ADM, phone: "0900000002", name: "Bình", perms: ["ADMIN"] });
  const gan = await w.call("PUT", "/api/catalog/group-assignments", { as: ADM, body: { codes: ["T3D"], groupCode: "TTB" } });
  assert.equal(gan.status, 200, gan.text);
  const dat = await w.call("POST", "/api/catalog/ngung-ban-ngay", { as: ADM, body: { phamVi: "GROUP", ma: "TTB", tuNgay: "2099-01-02", denNgay: "2099-01-05" } });
  assert.equal(dat.status, 201, dat.text);
  const m = new Map<string, any>((await w.call("GET", "/api/catalog/for-order", { as: SALES })).json.items.map((i: any) => [i.code, i]));
  assert.deepEqual(m.get("T3D").ngungBanNgay, [{ tu: "2099-01-02", den: "2099-01-05" }]);
  assert.equal("ngungBanNgay" in m.get("PHAO"), false);
});
