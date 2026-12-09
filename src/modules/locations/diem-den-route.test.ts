// Route danh sách Điểm đến (ADR-0253 Đ1): GET /api/diem-den (cổng staff), GET /api/diem-den/quan, POST /api/diem-den, PUT /api/diem-den/:ma (cổng admin, ô settings.ops).
// Chạy CẢ ứng dụng trên SQLite thật (tests/audit/harness.mjs). Điểm đến mặc định tìm bằng cờ, không viết mã gieo (bài src/diem-den-ma-gieo.test.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../../../tests/audit/harness.mjs";

const SALES = "11111111-1111-4111-8111-111111111111";
const ADM = "33333333-3333-4333-8333-333333333333";
const SUP = "77777777-7777-4777-8777-777777777777";
const PARTNER = "88888888-8888-4888-8888-888888888888";
const DRIVER = "66666666-6666-4666-8666-666666666666";

function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: SALES, phone: "0900000001", name: "An", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: ADM, phone: "0900000003", name: "Quản trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: PARTNER, phone: "0900000008", name: "Đối tác", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: DRIVER, phone: "0900000006", name: "Tài xế", perms: ["DRIVER"] });
  return w;
}
const nhatKy = (w: any, action: string) => w.q("SELECT detail, target_id FROM audit_log WHERE action = ? ORDER BY rowid", action).map((r: any) => ({ ...r }));
const them = (w: any, body: Record<string, unknown> = { ten: "Phú Quốc", thuTu: 2 }, as = SUP) => w.call("POST", "/api/diem-den", { as, body });
const quan = async (w: any) => (await w.call("GET", "/api/diem-den/quan", { as: SUP })).json.diemDen as any[];
const thanSua = (d: any, them: Record<string, unknown> = {}) => ({ ten: d.ten, thuTu: d.thuTu, dongThuongHieu: d.dongThuongHieu, khauHieu: d.khauHieu, dangBat: d.dangBat, expectedUpdatedAt: d.updatedAt, ...them });

test("GET /api/diem-den: mọi tài khoản nhân viên (kể cả Đối tác, Tài xế) đọc được; chỉ mã, tên, đang bật, mặc định; có đúng một mặc định", async () => {
  const w = setup();
  for (const as of [SALES, ADM, SUP, PARTNER, DRIVER]) {
    const r = await w.call("GET", "/api/diem-den", { as });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.diemDen.length, 1);
    assert.deepEqual(Object.keys(r.json.diemDen[0]).sort(), ["dangBat", "ma", "macDinh", "ten"]);
    assert.equal(r.json.diemDen[0].macDinh, true);
    assert.equal(r.json.diemDen[0].dangBat, true);
  }
  assert.equal((await w.call("GET", "/api/diem-den", {})).status, 401);
});

test("route quản: Bán hàng, Đối tác ⇒ 403 ở cổng; Quản trị ⇒ 403 (không giữ settings.ops); Quản trị hệ thống ⇒ được; không ghi nhật ký khi bị chặn", async () => {
  const w = setup();
  for (const as of [SALES, PARTNER, ADM]) {
    assert.equal((await w.call("GET", "/api/diem-den/quan", { as })).status, 403);
    assert.equal((await them(w, { ten: "Phú Quốc" }, as)).status, 403);
  }
  const ds = await quan(w);
  for (const as of [SALES, PARTNER, ADM]) assert.equal((await w.call("PUT", `/api/diem-den/${ds[0].ma}`, { as, body: thanSua(ds[0]) })).status, 403);
  assert.deepEqual(nhatKy(w, "destination_created"), []);
  assert.deepEqual(nhatKy(w, "destination_updated"), []);
});

test("GET /api/diem-den/quan: đủ trường cho màn quản (thứ tự, hai dòng chữ, mốc sửa)", async () => {
  const w = setup();
  const ds = await quan(w);
  assert.equal(ds.length, 1);
  assert.deepEqual(Object.keys(ds[0]).sort(), ["dangBat", "dongThuongHieu", "khauHieu", "ma", "macDinh", "ten", "thuTu", "updatedAt"]);
  assert.ok(ds[0].dongThuongHieu.length > 0 && ds[0].khauHieu.length > 0);
});

test("POST: mã do máy cấp đúng khuôn ^DD_[A-Z]{8}$, sinh ra ở trạng thái TẮT, không mặc định; nhật ký thêm có mã và tên", async () => {
  const w = setup();
  const r = await them(w, { ten: "Phú Quốc", thuTu: 2, dongThuongHieu: "Tour Đảo Phú Quốc", khauHieu: "Đảo ngọc" });
  assert.equal(r.status, 201, r.text);
  assert.match(r.json.diemDen.ma, /^DD_[A-Z]{8}$/);
  assert.equal(r.json.diemDen.dangBat, false);
  assert.equal(r.json.diemDen.macDinh, false);
  assert.equal(r.json.diemDen.thuTu, 2);
  const log = nhatKy(w, "destination_created");
  assert.equal(log.length, 1);
  assert.equal(log[0].target_id, r.json.diemDen.ma);
  assert.match(log[0].detail, /Phú Quốc/);
  // mã khác nhau giữa hai lần thêm
  const r2 = await them(w, { ten: "Đà Nẵng" });
  assert.notEqual(r2.json.diemDen.ma, r.json.diemDen.ma);
  assert.equal((await w.call("GET", "/api/diem-den", { as: SALES })).json.diemDen.length, 3);
});

test("POST: thân sai ⇒ 400 tiếng Việt có dấu, không nhật ký", async () => {
  const w = setup();
  const r = await them(w, { ten: "" });
  assert.equal(r.status, 400);
  assert.match(r.json.error.message, /Tên điểm đến/);
  assert.deepEqual(nhatKy(w, "destination_created"), []);
});

test("PUT: bật, đổi tên — nhật ký có trước → sau; mốc expectedUpdatedAt cũ ⇒ 409, không nhật ký thêm", async () => {
  const w = setup();
  const moi = (await them(w)).json.diemDen;
  const d = (await quan(w)).find((x) => x.ma === moi.ma);
  const r = await w.call("PUT", `/api/diem-den/${d.ma}`, { as: SUP, body: thanSua(d, { ten: "Đảo Phú Quốc", dangBat: true }) });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.diemDen.dangBat, true);
  assert.equal(r.json.diemDen.ten, "Đảo Phú Quốc");
  const log = nhatKy(w, "destination_updated");
  assert.equal(log.length, 1);
  assert.match(log[0].detail, /tên Phú Quốc → Đảo Phú Quốc/);
  assert.match(log[0].detail, /đang tắt → đang bật/);
  // mốc cũ
  const cu = await w.call("PUT", `/api/diem-den/${d.ma}`, { as: SUP, body: thanSua(d, { ten: "Tên khác" }) });
  assert.equal(cu.status, 409, cu.text);
  assert.equal(cu.json.error.code, "stale");
  assert.equal(nhatKy(w, "destination_updated").length, 1);
});

test("PUT: tắt điểm đến mặc định ⇒ 409 câu rõ; mã không có ⇒ 404; không đổi gì ⇒ 200 không nhật ký", async () => {
  const w = setup();
  const md = (await quan(w)).find((x) => x.macDinh);
  const tat = await w.call("PUT", `/api/diem-den/${md.ma}`, { as: SUP, body: thanSua(md, { dangBat: false }) });
  assert.equal(tat.status, 409, tat.text);
  assert.match(tat.json.error.message, /mặc định/);
  assert.equal((await w.call("PUT", "/api/diem-den/DD_ZZZZZZZZ", { as: SUP, body: thanSua(md) })).status, 404);
  const giu = await w.call("PUT", `/api/diem-den/${md.ma}`, { as: SUP, body: thanSua(md) });
  assert.equal(giu.status, 200, giu.text);
  assert.deepEqual(nhatKy(w, "destination_updated"), []);
});

test("PUT: bật điểm đến trùng tên với điểm đến đang bật ⇒ 409", async () => {
  const w = setup();
  const md = (await quan(w)).find((x) => x.macDinh);
  const moi = (await them(w, { ten: md.ten })).json.diemDen; // thêm TẮT cùng tên: được
  const d = (await quan(w)).find((x) => x.ma === moi.ma);
  const r = await w.call("PUT", `/api/diem-den/${d.ma}`, { as: SUP, body: thanSua(d, { dangBat: true }) });
  assert.equal(r.status, 409, r.text);
  assert.match(r.json.error.message, /trùng/);
});
