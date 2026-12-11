// ADR-0250 lát B (kế hoạch bản 3, Task 7): ô «Đối tác» tìm theo số — `GET /api/pricing/nguoi-huong` trả thêm `sapThanhDoiTac`: hồ sơ cá nhân trùng số CHƯA là đối tác mà lô lưu đơn
// SẼ gắn được loại «Khách lẻ» (cùng luật thuần `xetBenDat` của parties mà `resolveBooker` dùng) — để màn không hứa «sẽ thành đối tác khi lưu» rồi lưu ra 409. Chỉ người có
// `party.view` (cổng tìm theo số `soTimDoiTac`) và chỉ khi đang tìm theo số; chỉ `partyId`, `ten`. Route thật qua khung thử; tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../../../tests/audit/harness.mjs";

const SALES = "11111111-1111-4111-8111-111111111111";
const TT = "22222222-2222-4222-8222-222222222222";
const NV = "33333333-3333-4333-8333-333333333333"; // nhân viên: hồ sơ của tài khoản mang số liên hệ trùng
const NOW = "2026-10-01T00:00:00.000Z";
const SO = "0906777888";
const SO_NN = "+61412345678";
type W = ReturnType<typeof world>;

function hoSo(w: W, id: string, ten: string, kind: "PERSON" | "ORGANIZATION", vai: string | null, so: string, active = 1): void {
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(id, kind, ten, active, NOW, NOW);
  if (kind === "PERSON") w.sqlite.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(id, ten, NOW, NOW);
  if (vai) w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, '2026-01-01', ?, ?)").run(`r-${id}`, id, vai, NOW, NOW);
  lienHe(w, id, so);
}
function lienHe(w: W, partyId: string, so: string): void {
  w.sqlite.prepare(`INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, created_at, created_by, updated_at)
    VALUES (?, ?, 'PHONE', ?, ?, 1, '2026-01-01', ?, 'nguoi-thu', ?)`).run(`c-${partyId}-${so}`, partyId, so, so, NOW, NOW);
}
function setup(): W {
  const w = world();
  seedStaff(w.sqlite, { id: SALES, phone: "0900000001", name: "An Bán", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: TT, phone: "0900000002", name: "Tú Thực Tập", perms: ["INTERN"] });
  seedStaff(w.sqlite, { id: NV, phone: "0900000003", name: "Nhân Viên Cùng Số", perms: ["SALES"] });
  lienHe(w, `pty-${NV}`, SO);
  hoSo(w, "p-kh", "Khách Cũ Chỉ Vai Khách", "PERSON", "CUSTOMER", SO);
  hoSo(w, "p-chua-vai", "Người Chưa Vai", "PERSON", null, SO);
  hoSo(w, "p-ctv", "Cộng Tác Viên Cùng Số", "PERSON", "COLLABORATOR", SO);
  hoSo(w, "p-ncc", "Nhà Cung Cấp Cá Nhân", "PERSON", "SUPPLIER", SO);
  hoSo(w, "p-tx", "Tài Xế Đối Tác", "PERSON", "DRIVER_EXTERNAL", SO);
  hoSo(w, "p-ngung", "Khách Đã Ngưng", "PERSON", "CUSTOMER", SO, 0);
  hoSo(w, "p-tc", "Công Ty Khách", "ORGANIZATION", "CUSTOMER", SO);
  hoSo(w, "p-nn", "John Thử", "PERSON", "CUSTOMER", SO_NN);
  return w;
}
const goi = (w: W, q: string, as: string) => w.call("GET", `/api/pricing/nguoi-huong?q=${encodeURIComponent(q)}`, { as });
const sap = (r: { json: { sapThanhDoiTac?: { partyId: string }[] } }): string[] => (r.json.sapThanhDoiTac ?? []).map((x) => x.partyId).sort();

test("Bán hàng tìm theo số ⇒ sapThanhDoiTac chỉ có hồ sơ cá nhân lưu đơn sẽ gắn được «Khách lẻ»; đối tác chỉ ở ketQua; nhân viên, tài xế đối tác, đã ngưng, tổ chức không có", async () => {
  const w = setup();
  for (const q of [SO, "0906 777 888", "+84906777888"]) {
    const r = await goi(w, q, SALES);
    assert.equal(r.status, 200, r.text);
    assert.deepEqual(r.json.ketQua.map((x: { partyId: string }) => x.partyId), ["p-ctv"], `q=${q}`);
    assert.deepEqual(sap(r), ["p-chua-vai", "p-kh", "p-ncc"], `q=${q}`); // «Nhà cung cấp» là vai nhóm OTHER, không phải vai bên ngoài ⇒ `resolveBooker` cũng gắn được (Task 3)
    assert.deepEqual(r.json.sapThanhDoiTac.find((x: { partyId: string }) => x.partyId === "p-kh"), { partyId: "p-kh", ten: "Khách Cũ Chỉ Vai Khách" }, "chỉ mã và tên");
    assert.ok(!r.text.includes("906"), "phản hồi không kèm số");
  }
});

test("số nước ngoài (+61 …, 0061 …) ⇒ tìm ra hồ sơ cùng số; tìm theo TÊN ⇒ sapThanhDoiTac rỗng", async () => {
  const w = setup();
  for (const q of ["+61 412 345 678", "0061412345678"]) assert.deepEqual(sap(await goi(w, q, SALES)), ["p-nn"], `q=${q}`);
  const ten = await goi(w, "Khách Cũ", SALES);
  assert.equal(ten.status, 200);
  assert.deepEqual(sap(ten), []);
});

test("Thực tập (không có party.view) tìm cùng số ⇒ không tìm theo số, sapThanhDoiTac rỗng", async () => {
  const w = setup();
  const r = await goi(w, SO, TT);
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json.ketQua, []);
  assert.deepEqual(sap(r), []);
  assert.ok(!r.text.includes("Khách Cũ"));
});
