// ADR-0242 Đ2 (kế hoạch 2026-12-07 T2): thêm và sửa dịch vụ ngay trên Nền tảng — `POST /api/catalog`, `PUT /api/catalog/:code`. Chạy CẢ ứng dụng trên SQLite thật.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ACC, ADM, PARTNER, SALES, SUP, setup as setupKhung } from "../../../tests/audit/dieu-phoi-khung.mjs";
import { seedStaff } from "../../../tests/audit/harness.mjs";

const QL = "12121212-1212-4212-8212-121212121212";
const LAI = "13131313-1313-4313-8313-131313131313";
const MA_RE = /^DV_[A-Z]{8}$/;

function setup() {
  const w = setupKhung();
  seedStaff(w.sqlite, { id: QL, phone: "0900000012", name: "Quản Lý Bán", perms: ["SALES_MANAGER", "SALES"] });
  seedStaff(w.sqlite, { id: LAI, phone: "0900000013", name: "Quản Trị Lai", perms: ["ADMIN", "PARTNER"] });
  return w;
}
const than = (ghiDe: Record<string, unknown> = {}) => ({
  ten: "Lặn biển Hòn Mun",
  donVi: "perPax",
  gia: { adult: 900000, child: 600000, senior: null, infant: null },
  ghiChu: { child: "Từ 6 đến 11 tuổi", senior: null, infant: null },
  phiDon: { moiKhach: 50000, xeRieng: 800000 },
  moTa: "Lặn ngắm san hô cùng hướng dẫn viên.",
  ...ghiDe,
});
const forOrder = async (w: any, as = SALES) => (await w.call("GET", "/api/catalog/for-order", { as })).json.items as any[];
const admin = async (w: any, ma: string) => (await w.call("GET", "/api/catalog/admin", { as: ADM })).json.items.find((i: any) => i.code === ma);
/** Dòng SQLite có nguyên mẫu null — chép sang đối tượng thường để so bằng deepEqual. */
const q = (w: any, sql: string, ...a: unknown[]) => JSON.parse(JSON.stringify(w.q(sql, ...a)));
const dem = (w: any, bang: string, dk = "1 = 1") => w.q(`SELECT count(*) AS n FROM ${bang} WHERE ${dk}`)[0].n as number;

test("thêm: 201, mã DV_ + 8 chữ hoa, có trong danh mục lập đơn với đúng giá; giá gốc phí đưa đón và mô tả ghi một dòng; nhật ký catalog_item_created", async () => {
  const w = setup();
  const r = await w.call("POST", "/api/catalog", { as: ADM, body: than() });
  assert.equal(r.status, 201, r.text);
  const ma = r.json.item.code;
  assert.match(ma, MA_RE);
  assert.equal(r.json.item.name, "Lặn biển Hòn Mun");
  assert.equal(r.json.item.hidden, false);
  assert.equal(r.json.item.inSheet, true);
  const dong = q(w, "SELECT in_sheet, sheet_row, unit, price_adult, price_child, note_child FROM catalog_item WHERE code = ?", ma)[0];
  assert.deepEqual(dong, { in_sheet: 1, sheet_row: null, unit: "perPax", price_adult: 900000, price_child: 600000, note_child: "Từ 6 đến 11 tuổi" });
  const lapDon = (await forOrder(w)).find((i) => i.code === ma);
  assert.ok(lapDon, "có trong danh mục lập đơn");
  assert.deepEqual(lapDon.prices, { adult: 900000, child: 600000, senior: null, infant: null });
  assert.deepEqual(q(w, "SELECT per_pax_price, private_price FROM v_ctl_service_transfer_price WHERE catalog_code = ?", ma), [{ per_pax_price: 50000, private_price: 800000 }]);
  assert.deepEqual(q(w, "SELECT display_name, description FROM v_ctl_service_detail WHERE code = ?", ma), [{ display_name: null, description: "Lặn ngắm san hô cùng hướng dẫn viên." }]);
  const nk = w.q("SELECT staff_id, target_type, target_id, detail FROM audit_log WHERE action = 'catalog_item_created'");
  assert.equal(nk.length, 1);
  assert.equal(nk[0].staff_id, ADM);
  assert.equal(nk[0].target_id, ma);
  assert.match(nk[0].detail, /900\.000/);
});

test("thêm không phí đưa đón, không mô tả: không ghi dòng giá gốc, không ghi dòng chi tiết", async () => {
  const w = setup();
  const r = await w.call("POST", "/api/catalog", { as: SUP, body: than({ phiDon: { moiKhach: null, xeRieng: null }, moTa: null }) });
  assert.equal(r.status, 201, r.text);
  assert.equal(dem(w, "ctl_service_transfer_price"), 0);
  assert.equal(dem(w, "ctl_service_detail"), 0);
});

test("quyền: Bán hàng, Quản lý bán hàng, Kế toán, Đối tác, Quản trị giữ quyền Đối tác ⇒ 403, không ghi gì", async () => {
  const w = setup();
  const truoc = dem(w, "catalog_item");
  for (const as of [SALES, QL, ACC, PARTNER, LAI]) {
    const r = await w.call("POST", "/api/catalog", { as, body: than() });
    assert.equal(r.status, 403, `${as}: ${r.text}`);
    const s = await w.call("PUT", "/api/catalog/ZA1", { as, body: { ...than(), expectedUpdatedAt: "2026-01-01" } });
    assert.equal(s.status, 403, `${as}: ${s.text}`);
  }
  assert.equal(dem(w, "catalog_item"), truoc);
  assert.equal(w.q("SELECT price_adult FROM catalog_item WHERE code = 'ZA1'")[0].price_adult, 777000);
});

test("đầu vào sai ⇒ 400 câu tiếng Việt, không ghi", async () => {
  const w = setup();
  const r = await w.call("POST", "/api/catalog", { as: ADM, body: than({ donVi: "perDay" }) });
  assert.equal(r.status, 400, r.text);
  assert.equal(r.json.error.code, "invalid_input");
  const s = await w.call("PUT", "/api/catalog/ZA1", { as: ADM, body: { ...than({ gia: { adult: -1 } }), expectedUpdatedAt: "2026-01-01" } });
  assert.equal(s.status, 400, s.text);
  const t = await w.call("PUT", "/api/catalog/ZA1", { as: ADM, body: than() });
  assert.equal(t.status, 400, "thiếu expectedUpdatedAt");
  assert.equal(w.q("SELECT price_adult FROM catalog_item WHERE code = 'ZA1'")[0].price_adult, 777000);
});

test("sửa: giá mới vào danh mục lập đơn; nhật ký catalog_item_updated ghi trước → sau; không đổi mã; phí đưa đón và mô tả chỉ thêm dòng khi đổi", async () => {
  const w = setup();
  const truoc = await admin(w, "ZA1");
  const r = await w.call("PUT", "/api/catalog/ZA1", { as: ADM, body: { ...than({ ten: "Tour đảo VIP", gia: { adult: 800000 } }), expectedUpdatedAt: truoc.updatedAt } });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.item.code, "ZA1");
  assert.equal(r.json.item.name, "Tour đảo VIP");
  assert.deepEqual(r.json.item.prices, { adult: 800000, child: null, senior: null, infant: null });
  assert.notEqual(r.json.item.updatedAt, truoc.updatedAt);
  const lapDon = (await forOrder(w)).find((i) => i.code === "ZA1");
  assert.equal(lapDon.prices.adult, 800000);
  assert.equal(lapDon.name, "Tour đảo VIP");
  const nk = w.q("SELECT target_id, detail FROM audit_log WHERE action = 'catalog_item_updated'");
  assert.equal(nk.length, 1);
  assert.equal(nk[0].target_id, "ZA1");
  assert.match(nk[0].detail, /777\.000 ₫ → 800\.000 ₫/);
  assert.match(nk[0].detail, /Tour đảo → Tour đảo VIP/);
  assert.equal(dem(w, "ctl_service_transfer_price"), 1);
  assert.equal(dem(w, "ctl_service_detail"), 1);
  // Gửi lại cùng giá trị phí đưa đón và mô tả, chỉ đổi giá: không thêm dòng chỉ-thêm.
  const r2 = await w.call("PUT", "/api/catalog/ZA1", { as: ADM, body: { ...than({ ten: "Tour đảo VIP", gia: { adult: 810000 } }), expectedUpdatedAt: r.json.item.updatedAt } });
  assert.equal(r2.status, 200, r2.text);
  assert.equal(dem(w, "ctl_service_transfer_price"), 1);
  assert.equal(dem(w, "ctl_service_detail"), 1);
  // Gửi đúng giá trị đang có: 200, không ghi nhật ký.
  const r3 = await w.call("PUT", "/api/catalog/ZA1", { as: ADM, body: { ...than({ ten: "Tour đảo VIP", gia: { adult: 810000 } }), expectedUpdatedAt: r2.json.item.updatedAt } });
  assert.equal(r3.status, 200, r3.text);
  assert.equal(dem(w, "audit_log", "action = 'catalog_item_updated'"), 2);
});

test("sửa: giữ khoá ảnh hiện hành khi mô tả đổi; tên hiển thị cũ (nếu còn) bị gỡ để tên mới có hiệu lực", async () => {
  const w = setup();
  w.sqlite.exec("INSERT INTO ctl_service_detail (id, code, display_name, description, image_key, sheet_name_at, valid_from_at, created_at, updated_at) VALUES ('ct1', 'ZA1', 'Tên cũ hiển thị', 'Mô tả cũ', 'anh/za1.jpg', 'Tour đảo', '2026-01-02T00:00:00.000Z', '2026-01-02', '2026-01-02')");
  const truoc = await admin(w, "ZA1");
  const r = await w.call("PUT", "/api/catalog/ZA1", { as: ADM, body: { ...than({ ten: "Tour đảo mới", moTa: "Mô tả cũ" }), expectedUpdatedAt: truoc.updatedAt } });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(q(w, "SELECT display_name, description, image_key FROM v_ctl_service_detail WHERE code = 'ZA1'"), [{ display_name: null, description: "Mô tả cũ", image_key: "anh/za1.jpg" }]);
  assert.equal((await forOrder(w)).find((i) => i.code === "ZA1").name, "Tour đảo mới");
});

test("khoá lạc quan: hai lần PUT cùng expectedUpdatedAt ⇒ lần hai 409 stale, không thêm dòng phí đưa đón / chi tiết / nhật ký nào", async () => {
  const w = setup();
  const truoc = await admin(w, "ZA1");
  const r1 = await w.call("PUT", "/api/catalog/ZA1", { as: ADM, body: { ...than({ gia: { adult: 800000 } }), expectedUpdatedAt: truoc.updatedAt } });
  assert.equal(r1.status, 200, r1.text);
  const chup = () => [dem(w, "ctl_service_transfer_price"), dem(w, "ctl_service_detail"), dem(w, "audit_log", "action = 'catalog_item_updated'")];
  const sau1 = chup();
  const r2 = await w.call("PUT", "/api/catalog/ZA1", { as: SUP, body: { ...than({ gia: { adult: 700000 }, phiDon: { moiKhach: 1, xeRieng: 2 }, moTa: "khác" }), expectedUpdatedAt: truoc.updatedAt } });
  assert.equal(r2.status, 409, r2.text);
  assert.deepEqual(r2.json.error, { code: "stale", message: "Dịch vụ vừa được người khác sửa. Tải lại rồi thử lại." });
  assert.deepEqual(chup(), sau1);
  assert.equal(w.q("SELECT price_adult FROM catalog_item WHERE code = 'ZA1'")[0].price_adult, 800000);
});

test("khoá lạc quan trong CHÍNH lô: người khác sửa chen giữa lúc đọc và lúc ghi ⇒ 409, câu chỉ-thêm của lô thua không ghi", async () => {
  const w = setup();
  const truoc = await admin(w, "ZA1");
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((s) => /UPDATE catalog_item/.test(s.sql)), async () => {
    w.sqlite.prepare("UPDATE catalog_item SET updated_at = '2026-06-06T00:00:00.000Z' WHERE code = 'ZA1'").run();
  });
  const r = await w.call("PUT", "/api/catalog/ZA1", { as: ADM, body: { ...than({ gia: { adult: 800000 } }), expectedUpdatedAt: truoc.updatedAt } });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "stale");
  assert.deepEqual([dem(w, "ctl_service_transfer_price"), dem(w, "ctl_service_detail"), dem(w, "audit_log", "action = 'catalog_item_updated'")], [0, 0, 0]);
  assert.equal(w.q("SELECT price_adult FROM catalog_item WHERE code = 'ZA1'")[0].price_adult, 777000);
});

test("khoá lạc quan khi lô thắng ghi CÙNG mốc (cùng mili giây): câu chỉ-thêm của lô thua vẫn không ghi (người kiểm độc lập 7/12)", async () => {
  const w = setup();
  const truoc = await admin(w, "ZA1");
  // Người khác vừa sửa ZA1 và lô của họ mang ĐÚNG mốc `at` của lô này (mốc là tham số thứ 11 của câu UPDATE catalog_item).
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((s) => /UPDATE catalog_item/.test(s.sql)), async (stmts: { sql: string; args: unknown[] }[]) => {
    const at = stmts.find((s) => /UPDATE catalog_item/.test(s.sql))!.args[10];
    w.sqlite.prepare("UPDATE catalog_item SET updated_at = ? WHERE code = 'ZA1'").run(at);
  });
  const r = await w.call("PUT", "/api/catalog/ZA1", { as: ADM, body: { ...than(), expectedUpdatedAt: truoc.updatedAt } });
  assert.equal(r.status, 409, r.text);
  assert.deepEqual([dem(w, "ctl_service_transfer_price"), dem(w, "ctl_service_detail"), dem(w, "audit_log", "action = 'catalog_item_updated'")], [0, 0, 0]);
});

test("dịch vụ ở Thùng rác ⇒ PUT 410, không ghi; mã không có ⇒ 404", async () => {
  const w = setup();
  w.sqlite.exec("INSERT INTO catalog_override (code, hidden, prices_json, base_json, updated_at) VALUES ('ZA1', 1, '{}', '{}', '2026-01-01')");
  w.sqlite.exec(`INSERT INTO ctl_service_trash (id, catalog_code, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES ('t1', 'ZA1', '2026-01-03', '${ADM}', NULL, '2026-01-03', '${ADM}', '2026-01-03', '${ADM}')`);
  const truoc = await admin(w, "ZA1");
  assert.equal(truoc, undefined, "đã rời màn Danh mục");
  const r = await w.call("PUT", "/api/catalog/ZA1", { as: ADM, body: { ...than(), expectedUpdatedAt: "2026-01-01" } });
  assert.equal(r.status, 410, r.text);
  assert.equal(w.q("SELECT price_adult FROM catalog_item WHERE code = 'ZA1'")[0].price_adult, 777000);
  assert.equal((await w.call("PUT", "/api/catalog/KHONGCO", { as: ADM, body: { ...than(), expectedUpdatedAt: "x" } })).status, 404);
});

test("thứ tự khớp route: PUT /api/catalog/group-assignments vẫn tới route gán nhóm; POST /api/catalog/sync vẫn tới route 410; PUT …/ngung-ban vẫn chạy", async () => {
  const w = setup();
  const gan = await w.call("PUT", "/api/catalog/group-assignments", { as: ADM, body: { codes: ["ZA1"], groupCode: null } });
  assert.notEqual(gan.json?.error?.message, "Thiếu mốc sửa gần nhất của dịch vụ — tải lại rồi thử lại.", gan.text);
  assert.ok(gan.status === 200 || gan.status === 400, gan.text);
  assert.ok(!("item" in (gan.json ?? {})), "không phải phản hồi của route sửa dịch vụ");
  const dongBo = await w.call("POST", "/api/catalog/sync", { as: ADM, body: {} });
  assert.equal(dongBo.status, 410);
  assert.equal(dongBo.json.error.code, "da_ngung");
  const ngung = await w.call("PUT", "/api/catalog/ZA1/ngung-ban", { as: ADM, body: { ngungBan: true } });
  assert.equal(ngung.status, 200, ngung.text);
  assert.equal(w.q("SELECT price_adult FROM catalog_item WHERE code = 'ZA1'")[0].price_adult, 777000);
});

test("giá ghi đè cũ còn sót (dịch vụ ở Thùng rác lúc migration 0201, nay đã khôi phục): sửa giá ⇒ giá mới có hiệu lực, phần giá ghi đè rỗng trong cùng lô, dấu Ngừng bán giữ", async () => {
  const w = setup();
  w.sqlite.prepare("INSERT INTO catalog_override (code, hidden, prices_json, base_json, updated_at) VALUES ('ZA1', 1, ?, ?, '2026-01-01')").run(JSON.stringify({ adult: 777000 }), JSON.stringify({ adult: 900000 }));
  const truoc = await admin(w, "ZA1");
  assert.equal(truoc.prices.adult, 777000);
  const r = await w.call("PUT", "/api/catalog/ZA1", { as: ADM, body: { ...than({ ten: "Tour đảo", gia: { adult: 650000 }, phiDon: null, moTa: null, ghiChu: null }), expectedUpdatedAt: truoc.updatedAt } });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.item.prices.adult, 650000, "giá ghi đè cũ không đè giá mới");
  assert.deepEqual(r.json.item.overridden, []);
  assert.deepEqual(q(w, "SELECT hidden, prices_json, base_json FROM catalog_override WHERE code = 'ZA1'"), [{ hidden: 1, prices_json: "{}", base_json: "{}" }]);
  // Gửi đúng giá hiệu lực đang thấy, chỉ còn phần giá ghi đè sót: vẫn dọn (không để giá ghi đè chờ đè lần sửa sau).
  w.sqlite.prepare("UPDATE catalog_override SET prices_json = ? WHERE code = 'ZA1'").run(JSON.stringify({ adult: 650000 }));
  const lai = await admin(w, "ZA1");
  const r2 = await w.call("PUT", "/api/catalog/ZA1", { as: ADM, body: { ...than({ ten: "Tour đảo", gia: { adult: 650000 }, phiDon: null, moTa: null, ghiChu: null }), expectedUpdatedAt: lai.updatedAt } });
  assert.equal(r2.status, 200, r2.text);
  assert.deepEqual(q(w, "SELECT prices_json FROM catalog_override WHERE code = 'ZA1'"), [{ prices_json: "{}" }]);
});
