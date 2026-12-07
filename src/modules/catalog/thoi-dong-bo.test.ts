// ADR-0242 Đ1.2 (kế hoạch 2026-12-07 T1): Nền tảng là nguồn duy nhất của danh mục — Cron thôi đồng bộ Google Sheet, đọc danh mục trên D1 chưa từng đồng bộ không còn
// tự kéo Sheet (`bootstrapIfNeverSynced` gỡ), nút «Đồng bộ ngay» trả 410 `da_ngung` (sau kiểm quyền). Chạy CẢ ứng dụng trên SQLite thật (tests/audit/harness.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { app, world, seedStaff } from "../../../tests/audit/harness.mjs";

const ADM = "33333333-3333-4333-8333-333333333333";
const SALES = "11111111-1111-4111-8111-111111111111";
const QL = "66666666-6666-4666-8666-666666666666";
const NOW = "2026-09-01T00:00:00.000Z";
const CAU_DA_NGUNG = "Danh mục không còn đồng bộ từ Google Sheet. Thêm, sửa dịch vụ ngay trên màn Dịch vụ và Giá.";

function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: ADM, phone: "0900000003", name: "Quản trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: SALES, phone: "0900000001", name: "Bán hàng", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: QL, phone: "0900000006", name: "Quản lý bán hàng", perms: ["SALES_MANAGER", "SALES"] });
  // ID Sheet ĐÚNG DẠNG để nếu còn đường gọi Sheet thì nó chạm tới `fetch` giả.
  w.env.SERVICES_SHEET_ID = "A".repeat(30);
  return w;
}

async function demFetch<T>(viec: () => Promise<T>): Promise<{ kq: T; soLan: number }> {
  const goc = globalThis.fetch;
  let soLan = 0;
  globalThis.fetch = (async () => {
    soLan++;
    throw new Error("khung thử: không được gọi mạng");
  }) as typeof fetch;
  try {
    return { kq: await viec(), soLan };
  } finally {
    globalThis.fetch = goc;
  }
}

test("T1: Cron không gọi Google Sheet và không chạm catalog_item (kể cả D1 chưa từng đồng bộ)", async () => {
  const w = setup();
  w.sqlite.exec("UPDATE catalog_sync SET last_attempt_at = NULL, last_success_at = NULL WHERE id = 'default'");
  w.sqlite.exec(`INSERT INTO catalog_item (code, name, unit, price_adult, sheet_row, in_sheet, first_seen_at, updated_at) VALUES ('TAY1', 'Dịch vụ tạo tay', 'perPax', 500000, NULL, 1, '${NOW}', '${NOW}')`);
  const truoc = w.q("SELECT * FROM catalog_item ORDER BY code");
  const { soLan } = await demFetch(async () => {
    const cho: Promise<unknown>[] = [];
    await app.default.scheduled({ cron: "*/15 * * * *", scheduledTime: Date.parse("2026-11-16T01:05:00Z") }, w.env, { waitUntil: (p: Promise<unknown>) => void cho.push(p), passThroughOnException() {} });
    await Promise.all(cho);
  });
  assert.equal(soLan, 0, "Cron không được đi đọc Google Sheet");
  assert.deepEqual(w.q("SELECT * FROM catalog_item ORDER BY code"), truoc, "Cron không chạm danh mục");
  assert.equal(w.q("SELECT count(*) AS n FROM audit_log WHERE action = 'catalog_synced'")[0].n, 0);
  assert.equal(w.q("SELECT last_attempt_at FROM catalog_sync WHERE id = 'default'")[0].last_attempt_at, null, "không còn lượt đồng bộ nào được đánh dấu");
});

test("T1: đọc danh mục lập đơn trên D1 trống, chưa từng đồng bộ — không gọi Sheet, danh mục trống, phản hồi giữ trường `sync`", async () => {
  const w = setup();
  w.sqlite.exec("UPDATE catalog_sync SET last_attempt_at = NULL, last_success_at = NULL WHERE id = 'default'");
  const { kq: r, soLan } = await demFetch(() => w.call("GET", "/api/catalog/for-order", { as: SALES }));
  assert.equal(r.status, 200, r.text);
  assert.equal(soLan, 0, "không còn lối đồng bộ lần đầu");
  assert.deepEqual(r.json.items, []);
  assert.ok("sync" in r.json, "giữ hình dạng phản hồi");
  assert.equal(w.q("SELECT last_attempt_at FROM catalog_sync WHERE id = 'default'")[0].last_attempt_at, null);
  const { kq: r2, soLan: soLan2 } = await demFetch(() => w.call("GET", "/api/catalog", { as: ADM }));
  assert.equal(r2.status, 200, r2.text);
  assert.equal(soLan2, 0);
});

test("T1: POST /api/catalog/sync → 410 da_ngung cho người có quyền; người không có quyền vẫn 403 trước; không gọi Sheet, không ghi gì", async () => {
  const w = setup();
  for (const as of [ADM, QL]) {
    const { kq: r, soLan } = await demFetch(() => w.call("POST", "/api/catalog/sync", { as, body: { force: true } }));
    assert.equal(r.status, 410, r.text);
    assert.deepEqual(r.json.error, { code: "da_ngung", message: CAU_DA_NGUNG });
    assert.equal(soLan, 0);
  }
  const ban = await w.call("POST", "/api/catalog/sync", { as: SALES, body: {} });
  assert.equal(ban.status, 403, ban.text);
  assert.equal(w.q("SELECT count(*) AS n FROM audit_log WHERE action = 'catalog_synced'")[0].n, 0);
});
