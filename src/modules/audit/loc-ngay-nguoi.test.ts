// Bộ lọc bản 2 (chủ duyệt 11/12/2026, đặc tả docs/superpowers/specs/2026-12-11-bo-loc-cac-man-danh-sach.md): trang Nhật ký lọc theo khoảng ngày (ngày dân sự giờ Việt Nam)
// và theo tên người thao tác. Lọc TRONG SQL (trước LIMIT), cộng dồn với lớp giấu thao tác im lặng — bộ lọc mới không được mở thêm dòng nào.
// Chạy cả ứng dụng trên SQLite thật qua khung tests/audit/harness.mjs (cùng khuôn an-toan-quyen.test.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff, fakeD1, app } from "../../../tests/audit/harness.mjs";

const SALES = "11111111-1111-4111-8111-111111111111";
const ADM = "33333333-3333-4333-8333-333333333333";
const SUP = "77777777-7777-4777-8777-777777777777";

function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: SALES, phone: "0900000001", name: "Hải An", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: ADM, phone: "0900000003", name: "Quản trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  const log = (id: string, actor: string, action: string, at: string, target = SALES) =>
    w.sqlite.exec(`INSERT INTO audit_log (id, order_id, staff_id, action, target_type, target_id, detail, created_at) VALUES ('${id}', NULL, '${actor}', '${action}', 'staff', '${target}', NULL, '${at}')`);
  return { w, log };
}
const ids = (r: any): string[] => r.json.entries.map((e: any) => e.id).filter((id: string) => id.startsWith("n-")).sort();

test("khoảng ngày theo GIỜ VIỆT NAM: ngày 10/12 gồm 17:00 UTC hôm 9 tới trước 17:00 UTC hôm 10; chỉ «từ» hoặc chỉ «đến» cũng lọc được", async () => {
  const { w, log } = setup();
  log("n-truoc", ADM, "location_created", "2026-12-09T16:59:59.000Z"); // 23:59:59 ngày 9 giờ VN
  log("n-dau", ADM, "location_created", "2026-12-09T17:00:00.000Z"); // 00:00 ngày 10 giờ VN
  log("n-cuoi", ADM, "location_created", "2026-12-10T16:59:59.000Z"); // 23:59:59 ngày 10 giờ VN
  log("n-sau", ADM, "location_created", "2026-12-10T17:00:00.000Z"); // 00:00 ngày 11 giờ VN
  const goi = async (qs: string) => {
    const r = await w.call("GET", `/api/audit?limit=100${qs}`, { as: SUP });
    assert.equal(r.status, 200);
    return ids(r);
  };
  assert.deepEqual(await goi("&tu=2026-12-10&den=2026-12-10"), ["n-cuoi", "n-dau"]);
  assert.deepEqual(await goi("&tu=2026-12-10"), ["n-cuoi", "n-dau", "n-sau"]);
  assert.deepEqual(await goi("&den=2026-12-09"), ["n-truoc"]);
  assert.deepEqual(await goi(""), ["n-cuoi", "n-dau", "n-sau", "n-truoc"]);
});

test("ngày sai khuôn, sai lịch, hoặc «từ» sau «đến» ⇒ 400, không trả dòng nào", async () => {
  const { w } = setup();
  for (const qs of ["tu=10/12/2026", "den=2026-02-30", "tu=2026-12-11&den=2026-12-10", "tu=abc"]) {
    const r = await w.call("GET", `/api/audit?${qs}`, { as: SUP });
    assert.equal(r.status, 400, qs);
    assert.equal(r.json.entries, undefined);
  }
});

test("người thao tác: khớp TÊN NGƯỜI LÀM (không khớp tên người bị tác động); kết hợp được với khoảng ngày và hành động", async () => {
  const { w, log } = setup();
  log("n-an-lam", SALES, "location_created", "2026-12-10T03:00:00.000Z", ADM); // Hải An làm
  log("n-an-bi", ADM, "location_created", "2026-12-10T03:00:01.000Z", SALES); // Quản trị làm lên Hải An
  log("n-an-cu", SALES, "location_updated", "2026-12-01T03:00:00.000Z", ADM);
  const goi = async (qs: string) => ids(await w.call("GET", `/api/audit?limit=100&${qs}`, { as: SUP }));
  assert.deepEqual(await goi(`nguoi=${encodeURIComponent("Hải An")}`), ["n-an-cu", "n-an-lam"]);
  assert.deepEqual(await goi(`nguoi=${encodeURIComponent("Hải An")}&tu=2026-12-10`), ["n-an-lam"]);
  assert.deepEqual(await goi(`nguoi=${encodeURIComponent("Hải An")}&action=location_updated`), ["n-an-cu"]);
  assert.deepEqual(await goi(`nguoi=${encodeURIComponent("không có ai")}`), []);
  // ô tìm chung (q) vẫn khớp cả người bị tác động như trước
  assert.deepEqual(await goi(`q=${encodeURIComponent("Hải An")}`), ["n-an-bi", "n-an-cu", "n-an-lam"]);
});

test("HÀNG RÀO: bộ lọc mới không mở dòng im lặng của Toàn quyền cho người không giữ Toàn quyền (lọc cộng dồn, trong SQL)", async () => {
  const { w, log } = setup();
  log("n-im-lang", SUP, "pin_reset", "2026-12-10T03:00:00.000Z");
  log("n-thuong", SUP, "location_created", "2026-12-10T03:00:01.000Z");
  const r = { json: await app.listAll(fakeD1(w.sqlite), { action: null, q: "", limit: 100, offset: 0, hideSilent: true, tuIso: "2026-12-09T17:00:00.000Z", denIso: "2026-12-10T17:00:00.000Z", nguoi: "Chủ" }) };
  assert.deepEqual(ids(r), ["n-thuong"]);
});

test("quyền không đổi: Quản trị (không giữ Toàn quyền) vẫn bị 403 dù có tham số lọc", async () => {
  const { w } = setup();
  const r = await w.call("GET", "/api/audit?tu=2026-12-10", { as: ADM });
  assert.equal(r.status, 403);
});
