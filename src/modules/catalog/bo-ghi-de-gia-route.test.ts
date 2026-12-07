// ADR-0242 Đ2.3 (kế hoạch 2026-12-07 T3): lớp giá ghi đè gộp vào giá chính — ba route cũ «Ghi đè giá» (`PATCH /api/catalog/:code`), «Giữ ghi đè» (`POST …/ack`),
// «Bỏ ghi đè giá» (`DELETE …/override`) trả 410 `trang_cu` «Trang đã cũ, hãy tải lại.» SAU kiểm quyền (bản PWA còn đệm có thể còn gọi). Không route nào ghi gì.
// Trước đây (ADR-0166 câu 2) tệp này canh «Bỏ ghi đè giá giữ dấu Ngừng bán» — hành vi đó không còn đường gọi. «Ngừng bán» đi tuyến riêng `PUT …/ngung-ban` (giữ nguyên).
// Chạy CẢ ứng dụng trên SQLite thật qua tests/audit/harness.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../../../tests/audit/harness.mjs";

const ADM = "33333333-3333-4333-8333-333333333333";
const SUP = "77777777-7777-4777-8777-777777777777";
const QL = "66666666-6666-4666-8666-666666666666";
const NOW = "2026-09-01T00:00:00.000Z";
const TRANG_CU = { code: "trang_cu", message: "Trang đã cũ, hãy tải lại." };

function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: ADM, phone: "0900000003", name: "Quản trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: QL, phone: "0900000006", name: "Quản lý bán hàng", perms: ["SALES_MANAGER", "SALES"] });
  w.sqlite.exec(`INSERT INTO catalog_item (code, name, unit, price_adult, price_child, price_senior, price_infant, sheet_row, in_sheet, first_seen_at, updated_at)
    VALUES ('PHAO', 'Phao chuối', 'perPax', 1500000, NULL, NULL, NULL, 1, 1, '${NOW}', '${NOW}')`);
  return w;
}
const chup = (w: ReturnType<typeof setup>) => JSON.stringify([w.q("SELECT * FROM catalog_item"), w.q("SELECT * FROM catalog_override"), w.q("SELECT count(*) AS n FROM audit_log WHERE target_type = 'catalog'")]);

test("ba route ghi đè giá cũ ⇒ 410 trang_cu cho Quản trị, Toàn quyền; không ghi gì", async () => {
  const w = setup();
  const truoc = chup(w);
  for (const as of [ADM, SUP]) {
    for (const [m, p, body] of [["PATCH", "/api/catalog/PHAO", { prices: { adult: 2000000 } }], ["PATCH", "/api/catalog/PHAO", { hidden: true }], ["POST", "/api/catalog/PHAO/ack", {}], ["DELETE", "/api/catalog/PHAO/override", undefined]] as const) {
      const r = await w.call(m, p, { as, body });
      assert.equal(r.status, 410, `${m} ${p}: ${r.text}`);
      assert.deepEqual(r.json.error, TRANG_CU, `${m} ${p}`);
    }
  }
  assert.equal(chup(w), truoc);
});

test("kiểm quyền vẫn đứng trước: Quản lý bán hàng (không giữ admin.manage) ⇒ 403, không phải 410", async () => {
  const w = setup();
  for (const [m, p] of [["PATCH", "/api/catalog/PHAO"], ["POST", "/api/catalog/PHAO/ack"], ["DELETE", "/api/catalog/PHAO/override"]] as const) {
    const r = await w.call(m, p, { as: QL, body: m === "DELETE" ? undefined : {} });
    assert.equal(r.status, 403, `${m} ${p}: ${r.text}`);
  }
});

test("«Ngừng bán» vẫn đi tuyến riêng PUT …/ngung-ban và chạy như cũ", async () => {
  const w = setup();
  const r = await w.call("PUT", "/api/catalog/PHAO/ngung-ban", { as: ADM, body: { ngungBan: true } });
  assert.equal(r.status, 200, r.text);
  assert.equal((w.q("SELECT hidden FROM catalog_override WHERE code = 'PHAO'")[0] as { hidden: number }).hidden, 1);
});
