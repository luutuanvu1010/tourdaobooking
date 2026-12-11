// ADR-0253 Đ2.1–Đ2.3, Đ2.7 (phần ba bản 1, Task 2): route nhóm dịch vụ và địa điểm nhận `diemDen`, `laNhomThueXe`; DTO của màn danh mục mang `diemDen`
// lấy từ view (`v_ctl_service_destination`), giao diện không tự nối. Chạy CẢ ứng dụng trên SQLite thật (tests/audit/harness.mjs).
// Không viết mã điểm đến gieo (bài src/diem-den-ma-gieo.test.ts): điểm đến mặc định tìm bằng cờ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../../../tests/audit/harness.mjs";

const ADM = "33333333-3333-4333-8333-333333333333";
const SUP = "77777777-7777-4777-8777-777777777777";
const NOW = "2026-09-01T00:00:00.000Z";

function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: ADM, phone: "0900000003", name: "Quản trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  for (const c of ["DDX1", "DDX2"]) w.sqlite.exec(`INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('${c}', 'Dịch vụ ${c}', 'perPax', 100000, 1, '${NOW}', '${NOW}')`);
  return w;
}
const macDinh = (w: any): string => w.q("SELECT code FROM loc_destination WHERE is_default = 1")[0].code;
/** Thêm điểm đến thứ hai qua route thật (sinh ra ở trạng thái TẮT). */
const themPQ = async (w: any): Promise<string> => (await w.call("POST", "/api/diem-den", { as: SUP, body: { ten: "Phú Quốc" } })).json.diemDen.ma;
const nhatKy = (w: any, action: string) => w.q("SELECT detail FROM audit_log WHERE action = ? ORDER BY rowid", action).map((r: any) => r.detail as string);
const nhomDto = async (w: any, code: string) => (await w.call("GET", "/api/catalog/groups", { as: ADM })).json.groups.find((g: any) => g.code === code);
const sua = (w: any, g: any, than: Record<string, unknown>) => w.call("PATCH", `/api/catalog/groups/${g.code}`, { as: ADM, body: { expectedUpdatedAt: g.updatedAt, ...than } });

test("(g) DTO nhóm mang diemDen, laNhomThueXe; DTO dịch vụ màn danh mục mang diemDen theo view (chưa xếp nhóm ⇒ mặc định); DTO địa điểm mang diemDen", async () => {
  const w = setup();
  const md = macDinh(w);
  const txe = await nhomDto(w, "TXE");
  assert.equal(txe.diemDen, md);
  assert.equal(txe.laNhomThueXe, true);
  assert.equal((await nhomDto(w, "TDA")).laNhomThueXe, false);
  const pq = await themPQ(w);
  const g = await nhomDto(w, "TDA");
  assert.equal((await sua(w, g, { diemDen: pq })).status, 200);
  await w.call("PUT", "/api/catalog/group-assignments", { as: ADM, body: { codes: ["DDX1"], groupCode: "TDA" } });
  const admin = (await w.call("GET", "/api/catalog/admin", { as: ADM })).json;
  assert.equal(admin.items.find((i: any) => i.code === "DDX1").diemDen, pq, "theo nhóm hiện hành");
  assert.equal(admin.items.find((i: any) => i.code === "DDX2").diemDen, md, "chưa xếp nhóm ⇒ mặc định");
  assert.equal(admin.groups.find((x: any) => x.code === "TDA").diemDen, pq);
  const loc = (await w.call("GET", "/api/locations", { as: ADM })).json.locations;
  assert.ok(loc.length > 0 && loc.every((l: any) => l.diemDen === md));
});

test("(e) PATCH nhóm: đổi điểm đến, đổi dấu thuê xe ⇒ nhật ký trước → sau; mã điểm đến lạ ⇒ 400 không ghi; điểm đến đang TẮT vẫn gán được; laNhomThueXe sai kiểu ⇒ 400", async () => {
  const w = setup();
  const pq = await themPQ(w);
  let g = await nhomDto(w, "TDA");
  const truoc = nhatKy(w, "catalog_group_updated").length;
  const la = await sua(w, g, { diemDen: "DD_ZZZZZZZZ" });
  assert.equal(la.status, 400, la.text);
  assert.match(la.json.error.message, /Điểm đến/);
  assert.equal((await sua(w, g, { laNhomThueXe: "co" })).status, 400);
  assert.equal(nhatKy(w, "catalog_group_updated").length, truoc);
  const r = await sua(w, g, { diemDen: pq, laNhomThueXe: true });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.group.diemDen, pq);
  assert.equal(r.json.group.laNhomThueXe, true);
  const d = nhatKy(w, "catalog_group_updated").at(-1)!;
  assert.match(d, /điểm đến Khánh Ho.* → Phú Quốc/);
  assert.match(d, /nhóm thuê xe: không → có/);
  g = r.json.group;
  // thân cũ không gửi hai trường ⇒ giữ nguyên
  const giu = await sua(w, g, { sortOrder: 77 });
  assert.equal(giu.status, 200, giu.text);
  assert.equal(giu.json.group.diemDen, pq);
  assert.equal(giu.json.group.laNhomThueXe, true);
});

test("(c) tên nhóm trùng: khác điểm đến ⇒ được (POST và PATCH chuyển nhóm sang); cùng điểm đến ⇒ 409", async () => {
  const w = setup();
  const pq = await themPQ(w);
  const ten = (await nhomDto(w, "TXE")).name;
  const a = await w.call("POST", "/api/catalog/groups", { as: ADM, body: { name: ten, diemDen: pq, laNhomThueXe: true } });
  assert.equal(a.status, 201, a.text);
  assert.equal(a.json.group.diemDen, pq);
  assert.equal(a.json.group.laNhomThueXe, true);
  assert.match(nhatKy(w, "catalog_group_created").at(-1)!, /Phú Quốc/);
  // cùng điểm đến mặc định ⇒ 409 (thân vắng diemDen ⇒ mặc định)
  assert.equal((await w.call("POST", "/api/catalog/groups", { as: ADM, body: { name: ten } })).status, 409);
  // PATCH chuyển nhóm Phú Quốc về mặc định ⇒ trùng tên với TXE ⇒ 409
  const g = a.json.group;
  const r = await sua(w, g, { diemDen: macDinh(w) });
  assert.equal(r.status, 409, r.text);
  assert.equal((await w.call("POST", "/api/catalog/groups", { as: ADM, body: { name: "Mới", diemDen: "DD_ZZZZZZZZ" } })).status, 400);
});

test("(e) địa điểm: POST, PUT nhận diemDen; vắng ⇒ mặc định / giữ; mã lạ ⇒ 400; đổi có nhật ký trước → sau", async () => {
  const w = setup();
  const md = macDinh(w);
  const pq = await themPQ(w);
  const tao = await w.call("POST", "/api/locations", { as: ADM, body: { code: "BEN_PQ", name: "Bến Phú Quốc", locationTypeCode: "OFFICE", diemDen: pq } });
  assert.equal(tao.status, 201, tao.text);
  assert.equal(tao.json.location.diemDen, pq);
  const vang = await w.call("POST", "/api/locations", { as: ADM, body: { code: "BEN_KH", name: "Bến Khánh Hoà", locationTypeCode: "OFFICE" } });
  assert.equal(vang.json.location.diemDen, md);
  assert.equal((await w.call("POST", "/api/locations", { as: ADM, body: { code: "BEN_LA", name: "Lạ", locationTypeCode: "OFFICE", diemDen: "DD_ZZZZZZZZ" } })).status, 400);
  const l = vang.json.location;
  const than = { name: l.name, locationTypeCode: l.locationTypeCode, address: l.address, sortOrder: l.sortOrder, active: l.active, expectedUpdatedAt: l.updatedAt };
  assert.equal((await w.call("PUT", `/api/locations/${l.id}`, { as: ADM, body: { ...than, diemDen: "DD_ZZZZZZZZ" } })).status, 400);
  const r = await w.call("PUT", `/api/locations/${l.id}`, { as: ADM, body: { ...than, diemDen: pq } });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.location.diemDen, pq);
  assert.match(w.q("SELECT detail FROM audit_log WHERE action = 'location_updated' ORDER BY rowid DESC LIMIT 1")[0].detail, /điểm đến: Khánh Ho.* → Phú Quốc/);
  const giu = await w.call("PUT", `/api/locations/${l.id}`, { as: ADM, body: { ...than, name: "Bến KH", expectedUpdatedAt: r.json.location.updatedAt } });
  assert.equal(giu.json.location.diemDen, pq, "khoá vắng ⇒ giữ");
});
