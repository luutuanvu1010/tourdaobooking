// Kiểm migration 0201 (ADR-0242 Đ1.3, Đ2.3): Nền tảng là nguồn duy nhất của danh mục — dịch vụ «Không còn trong Sheet» thành «Đã ngừng bán», giá ghi đè gộp vào giá chính,
// tên hiển thị thành tên chính; dịch vụ ở Thùng rác (trigger 0199 khoá ghi đè và chi tiết) chỉ được sửa catalog_item. Chạy trên SQLite thật (node:sqlite) dựng từ migrations.
// Bất biến chính: với MỌI mã, tên + giá hiệu lực (cùng hàm thuần máy chủ dùng) và «đang bán hay không» y nguyên trước / sau migration.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { applyOverride, type Override } from "./modules/catalog/rules.ts";
import { tenHieuLuc } from "./shared/chi-tiet-dich-vu.ts";
import { isAuditAction } from "./shared/audit-actions.ts";

const DIR = join(import.meta.dirname, "..", "migrations");
const TEN = "0201_danh_muc_nguon_nen_tang.sql";
const T = "2026-10-01T00:00:00.000Z";

function moiToi(ten: string): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const f of readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort()) {
    if (f >= ten) break;
    db.exec(readFileSync(join(DIR, f), "utf8"));
  }
  return db;
}
const rows = <R>(db: DatabaseSync, sql: string, ...a: (string | number | null)[]): R[] => JSON.parse(JSON.stringify(db.prepare(sql).all(...a))) as R[];

function dv(db: DatabaseSync, ma: string, v: { inSheet?: number; adult?: number; child?: number | null; ten?: string } = {}) {
  db.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, price_child, sheet_row, in_sheet, first_seen_at, updated_at) VALUES (?, ?, 'perPax', ?, ?, 3, ?, ?, ?)")
    .run(ma, v.ten ?? `Tour ${ma}`, v.adult ?? 500000, v.child ?? null, v.inSheet ?? 1, T, T);
}
function ghiDe(db: DatabaseSync, ma: string, hidden: 0 | 1, prices: Record<string, number> = {}, base: Record<string, number | null> = {}) {
  db.prepare("INSERT INTO catalog_override (code, hidden, prices_json, base_json, updated_by, updated_at) VALUES (?, ?, ?, ?, NULL, ?)").run(ma, hidden, JSON.stringify(prices), JSON.stringify(base), T);
}
function chiTiet(db: DatabaseSync, ma: string, tenHienThi: string | null, moTa: string | null, anh: string | null, luc = "2026-10-02T00:00:00.000Z") {
  db.prepare("INSERT INTO ctl_service_detail (id, code, display_name, description, image_key, sheet_name_at, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(`ct-${ma}-${luc}`, ma, tenHienThi, moTa, anh, `Tour ${ma}`, luc, luc, luc);
}
function vaoThungRac(db: DatabaseSync, ma: string) {
  db.prepare("INSERT INTO ctl_service_trash (id, catalog_code, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 'he-thong', NULL, ?, 'he-thong', ?, 'he-thong')")
    .run(`tr-${ma}`, ma, T, T, T);
}

/** Tên, giá hiệu lực và «đang bán» của mọi mã — CÙNG hàm thuần máy chủ dùng (applyOverride, tenHieuLuc), cùng cách đọc JSON của repository.ts. */
function hieuLuc(db: DatabaseSync) {
  const items = rows<{ code: string; name: string; price_adult: number; price_child: number | null; price_senior: number | null; price_infant: number | null; in_sheet: number; hidden: number | null; prices_json: string | null; base_json: string | null }>(
    db, "SELECT i.*, o.hidden, o.prices_json, o.base_json FROM catalog_item i LEFT JOIN catalog_override o ON o.code = i.code ORDER BY i.code");
  const ct = new Map(rows<{ code: string; display_name: string | null }>(db, "SELECT code, display_name FROM v_ctl_service_detail").map((r) => [r.code, { tenHienThi: r.display_name }]));
  const map = (t: string | null) => { try { const v = t ? JSON.parse(t) : {}; return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch { return {}; } };
  return items.map((i) => {
    const ov: Override | null = i.hidden === null ? null : { hidden: i.hidden === 1, prices: map(i.prices_json), base: map(i.base_json) };
    const eff = applyOverride({ adult: i.price_adult, child: i.price_child, senior: i.price_senior, infant: i.price_infant }, ov);
    return { code: i.code, ten: tenHieuLuc(i.name, ct.get(i.code)), gia: eff.prices, dangBan: i.in_sheet === 1 && !eff.hidden };
  });
}

function dung() {
  const db = moiToi(TEN);
  dv(db, "MAT"); // A: không còn trong Sheet, chưa có ghi đè
  db.prepare("UPDATE catalog_item SET in_sheet = 0 WHERE code = 'MAT'").run();
  dv(db, "MATGD", { inSheet: 0, child: 300000 }); // A2: không còn trong Sheet, có giá ghi đè, đang hiện
  ghiDe(db, "MATGD", 0, { child: 250000 }, { child: 300000 });
  dv(db, "GD", { adult: 850000, child: 595000 }); // B: giá ghi đè hai loại khách, giá nền lệch (xung đột)
  ghiDe(db, "GD", 0, { adult: 800000, child: 560000 }, { adult: 900000, child: 595000 });
  dv(db, "NGUNG"); // B2: chỉ ngừng bán
  ghiDe(db, "NGUNG", 1);
  dv(db, "TEN"); // C: tên hiển thị + mô tả + ảnh
  chiTiet(db, "TEN", "Tour hiển thị", "Mô tả cũ", "anh/ten.jpg");
  dv(db, "MOTA"); // C2: chỉ mô tả, không tên hiển thị
  chiTiet(db, "MOTA", null, "Chỉ mô tả", null);
  dv(db, "XOA", { inSheet: 0 }); // D: ở Thùng rác — đã ngừng bán, có giá ghi đè và tên hiển thị (chặn ghi đè + chi tiết)
  ghiDe(db, "XOA", 1, { adult: 410000 }, { adult: 500000 });
  chiTiet(db, "XOA", "Tên xoá hiển thị", null, null);
  vaoThungRac(db, "XOA");
  dv(db, "THUONG"); // E: không có gì để chuyển
  return db;
}

test("0201: tên, giá hiệu lực và «đang bán» của MỌI mã y nguyên trước / sau (kể cả dịch vụ ở Thùng rác)", () => {
  const db = dung();
  const truoc = hieuLuc(db);
  db.exec(readFileSync(join(DIR, TEN), "utf8"));
  assert.deepEqual(hieuLuc(db), truoc);
});

test("0201: in_sheet luôn 1; dịch vụ «Không còn trong Sheet» thành «Đã ngừng bán» (hidden = 1), dòng ghi đè mới có giá rỗng", () => {
  const db = dung();
  db.exec(readFileSync(join(DIR, TEN), "utf8"));
  assert.deepEqual(rows(db, "SELECT count(*) AS n FROM catalog_item WHERE in_sheet <> 1"), [{ n: 0 }]);
  assert.deepEqual(rows(db, "SELECT code, hidden, prices_json, base_json FROM catalog_override WHERE code IN ('MAT', 'MATGD') ORDER BY code"), [
    { code: "MAT", hidden: 1, prices_json: "{}", base_json: "{}" },
    { code: "MATGD", hidden: 1, prices_json: "{}", base_json: "{}" },
  ]);
  assert.deepEqual(rows(db, "SELECT hidden FROM catalog_override WHERE code = 'NGUNG'"), [{ hidden: 1 }], "đang ngừng bán giữ ngừng bán");
});

test("0201: giá ghi đè thành giá chính, phần giá của catalog_override rỗng, cột giữ nguyên; dịch vụ không có gì để chuyển không bị chạm", () => {
  const db = dung();
  const thuong = rows(db, "SELECT * FROM catalog_item WHERE code = 'THUONG'");
  db.exec(readFileSync(join(DIR, TEN), "utf8"));
  assert.deepEqual(rows(db, "SELECT code, price_adult, price_child FROM catalog_item WHERE code IN ('GD', 'MATGD') ORDER BY code"), [
    { code: "GD", price_adult: 800000, price_child: 560000 },
    { code: "MATGD", price_adult: 500000, price_child: 250000 },
  ]);
  assert.deepEqual(rows(db, "SELECT code, hidden, prices_json, base_json FROM catalog_override WHERE code = 'GD'"), [{ code: "GD", hidden: 0, prices_json: "{}", base_json: "{}" }]);
  assert.deepEqual(rows(db, "SELECT * FROM catalog_item WHERE code = 'THUONG'"), thuong, "dịch vụ không có gì để chuyển: y nguyên từng byte");
  const cot = rows<{ name: string }>(db, "PRAGMA table_info(catalog_override)").map((c) => c.name);
  assert.ok(cot.includes("prices_json") && cot.includes("base_json"), "cột giữ nguyên tới lần phát hành sau");
});

test("0201: tên hiển thị thành tên chính; dòng chi tiết MỚI không tên hiển thị, giữ mô tả và ảnh; dịch vụ chỉ có mô tả không thêm dòng", () => {
  const db = dung();
  db.exec(readFileSync(join(DIR, TEN), "utf8"));
  assert.deepEqual(rows(db, "SELECT name FROM catalog_item WHERE code = 'TEN'"), [{ name: "Tour hiển thị" }]);
  assert.deepEqual(rows(db, "SELECT display_name, description, image_key, sheet_name_at FROM v_ctl_service_detail WHERE code = 'TEN'"), [{ display_name: null, description: "Mô tả cũ", image_key: "anh/ten.jpg", sheet_name_at: "Tour hiển thị" }]);
  assert.deepEqual(rows(db, "SELECT count(*) AS n FROM ctl_service_detail WHERE code = 'TEN'"), [{ n: 2 }], "bảng chỉ-thêm: dòng cũ giữ");
  assert.deepEqual(rows(db, "SELECT count(*) AS n FROM ctl_service_detail WHERE code = 'MOTA'"), [{ n: 1 }]);
});

test("0201: dịch vụ ở Thùng rác — chỉ catalog_item đổi (giá, tên, in_sheet); dòng ghi đè và chi tiết KHÔNG đổi (trigger 0199 chặn) — migration chạy trọn, không lỗi", () => {
  const db = dung();
  const ov = rows(db, "SELECT * FROM catalog_override WHERE code = 'XOA'");
  db.exec(readFileSync(join(DIR, TEN), "utf8"));
  assert.deepEqual(rows(db, "SELECT name, price_adult, in_sheet FROM catalog_item WHERE code = 'XOA'"), [{ name: "Tên xoá hiển thị", price_adult: 410000, in_sheet: 1 }]);
  assert.deepEqual(rows(db, "SELECT * FROM catalog_override WHERE code = 'XOA'"), ov);
  assert.deepEqual(rows(db, "SELECT count(*) AS n FROM ctl_service_detail WHERE code = 'XOA'"), [{ n: 1 }]);
});

test("0201: MỘT dòng nhật ký cho cả lần chuyển — hành động có khai, ghi mã ngừng bán, giá Sheet cũ → giá mới (định dạng tiền như money()), mã đổi tên", () => {
  const db = dung();
  db.exec(readFileSync(join(DIR, TEN), "utf8"));
  const nk = rows<{ action: string; staff_id: string | null; target_type: string; detail: string }>(db, "SELECT action, staff_id, target_type, detail FROM audit_log WHERE action = 'catalog_source_migrated'");
  assert.equal(nk.length, 1);
  assert.ok(isAuditAction(nk[0]!.action));
  assert.equal(nk[0]!.staff_id, null);
  assert.equal(nk[0]!.target_type, "catalog");
  const d = nk[0]!.detail;
  assert.match(d, /MAT, MATGD/);
  assert.match(d, /GD: giá người lớn 850\.000 ₫ → 800\.000 ₫, giá trẻ em 595\.000 ₫ → 560\.000 ₫/);
  assert.match(d, /MATGD: giá trẻ em 300\.000 ₫ → 250\.000 ₫/);
  assert.match(d, /XOA: giá người lớn 500\.000 ₫ → 410\.000 ₫/);
  assert.match(d, /tên hiển thị thành tên chính: TEN, XOA/);
});
