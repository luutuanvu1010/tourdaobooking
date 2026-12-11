// Migration 0222 (soạn là 0214) (ADR-0253 Đ1, Đ2): danh sách Điểm đến `loc_destination` — trên SQLite thật (node:sqlite), dựng từ mọi migration.
// Bài KHÔNG chứa mã điểm đến gieo (bài quét `src/diem-den-ma-gieo.test.ts`): điểm đến mặc định tìm bằng cờ `is_default = 1`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
// ADR-0254 Đ3: hai hằng THUONG_HIEU / KHAU_HIEU đã gỡ khỏi order-confirmation.ts — chữ gieo này NAY là nguồn; giữ nguyên văn hai câu ảnh gửi khách đang in trước bản 2.
const THUONG_HIEU = "Tour Đảo Nha Trang";
const KHAU_HIEU = "Trải nghiệm biển đảo tuyệt vời tại Khánh Hòa";

const DIR = join(import.meta.dirname, "..", "migrations");
const T = "2026-12-09T01:00:00.000Z";

function dung(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const f of readdirSync(DIR).filter((n) => n.endsWith(".sql")).sort()) db.exec(readFileSync(join(DIR, f), "utf8"));
  return db;
}
const macDinh = (db: DatabaseSync): string => (db.prepare("SELECT code FROM loc_destination WHERE is_default = 1").get() as { code: string }).code;
const them = (db: DatabaseSync, code: string, name: string, active = 0) =>
  db.prepare("INSERT INTO loc_destination (code, name, sort_order, active, is_default, brand_line, tagline, created_at, updated_at) VALUES (?, ?, 1, ?, 0, '', '', ?, ?)").run(code, name, active, T, T);

test("gieo: đúng một điểm đến mặc định, đang bật, mã đúng khuôn DD_ + 8 chữ hoa, hai dòng chữ đúng THUONG_HIEU / KHAU_HIEU", () => {
  const db = dung();
  const rows = db.prepare("SELECT code, name, active, is_default, brand_line, tagline FROM v_loc_destination").all() as Record<string, unknown>[];
  assert.equal(rows.length, 1);
  const r = rows[0]!;
  assert.match(String(r.code), /^DD_[A-Z]{8}$/);
  assert.equal(r.active, 1);
  assert.equal(r.is_default, 1);
  assert.equal(r.brand_line, THUONG_HIEU);
  assert.equal(r.tagline, KHAU_HIEU);
  assert.match(String(r.name), /^Khánh Ho/);
});

test("chỉ mục: điểm đến mặc định thứ hai ⇒ lỗi", () => {
  const db = dung();
  assert.throws(
    () => db.prepare("INSERT INTO loc_destination (code, name, sort_order, active, is_default, brand_line, tagline, created_at, updated_at) VALUES ('DD_PPPPPPPP', 'Phú Quốc', 2, 1, 1, '', '', ?, ?)").run(T, T),
    /UNIQUE constraint failed/,
  );
});

test("trigger: tắt điểm đến mặc định ⇒ lỗi; cờ mặc định không chuyển, không bỏ được", () => {
  const db = dung();
  const md = macDinh(db);
  assert.throws(() => db.prepare("UPDATE loc_destination SET active = 0 WHERE code = ?").run(md), /loc_destination_mac_dinh_luon_bat/);
  assert.throws(() => db.prepare("UPDATE loc_destination SET is_default = 0 WHERE code = ?").run(md), /loc_destination_co_mac_dinh_khong_doi/);
  them(db, "DD_PPPPPPPP", "Phú Quốc", 1);
  assert.throws(() => db.prepare("UPDATE loc_destination SET is_default = 1 WHERE code = 'DD_PPPPPPPP'").run(), /loc_destination_co_mac_dinh_khong_doi|UNIQUE/);
  // điểm đến không mặc định thì tắt được
  db.prepare("UPDATE loc_destination SET active = 0 WHERE code = 'DD_PPPPPPPP'").run();
  assert.equal((db.prepare("SELECT active FROM loc_destination WHERE code = 'DD_PPPPPPPP'").get() as { active: number }).active, 0);
});

test("trigger: không xoá điểm đến (kể cả điểm đến không mặc định)", () => {
  const db = dung();
  them(db, "DD_PPPPPPPP", "Phú Quốc");
  assert.throws(() => db.prepare("DELETE FROM loc_destination WHERE code = 'DD_PPPPPPPP'").run(), /loc_destination_no_delete/);
  assert.throws(() => db.prepare("DELETE FROM loc_destination WHERE is_default = 1").run(), /loc_destination_no_delete/);
});

test("tên đang bật không trùng: hai điểm đến đang bật cùng tên ⇒ lỗi; một tắt một bật cùng tên ⇒ được", () => {
  const db = dung();
  them(db, "DD_PPPPPPPP", "Phú Quốc", 1);
  assert.throws(() => them(db, "DD_QQQQQQQQ", "Phú Quốc", 1), /UNIQUE constraint failed/);
  them(db, "DD_QQQQQQQQ", "Phú Quốc", 0);
  assert.throws(() => db.prepare("UPDATE loc_destination SET active = 1 WHERE code = 'DD_QQQQQQQQ'").run(), /UNIQUE constraint failed/);
});

test("mã sai khuôn ⇒ CHECK chặn", () => {
  const db = dung();
  assert.throws(() => them(db, "PQ", "Phú Quốc"), /CHECK constraint failed/);
  assert.throws(() => them(db, "DD_abcdefgh", "Phú Quốc"), /CHECK constraint failed/);
});

// ---- Task 2 (ADR-0253 Đ2.1–Đ2.3, Đ2.7): nhóm dịch vụ và địa điểm thuộc điểm đến; dấu «nhóm thuê xe» ----------------------------------------------------
const chenDv = (db: DatabaseSync, ma: string) =>
  db.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES (?, ?, 'perPax', 100000, 1, ?, ?)").run(ma, `Dịch vụ ${ma}`, T, T);
const ganNhom = (db: DatabaseSync, ma: string, seq: number, nhom: string | null) =>
  db.prepare("INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(`g-${ma}-${seq}`, ma, nhom, seq, T, T, T);
const chenNhom = (db: DatabaseSync, code: string, name: string, dd: string, active = 1, thueXe = 0) =>
  db.prepare("INSERT INTO ctl_group (code, name, sort_order, active, destination_code, is_vehicle_rental, created_at, updated_at) VALUES (?, ?, 50, ?, ?, ?, ?, ?)").run(code, name, active, dd, thueXe, T, T);
const ddCua = (db: DatabaseSync, ma: string) => (db.prepare("SELECT destination_code AS d FROM v_ctl_service_destination WHERE catalog_code = ?").get(ma) as { d: string } | undefined)?.d;

test("(a) sau migration: mọi nhóm, mọi địa điểm mang mã điểm đến mặc định; chỉ nhóm TXE mang dấu thuê xe", () => {
  const db = dung();
  const md = macDinh(db);
  const nhom = db.prepare("SELECT code, destination_code, is_vehicle_rental FROM ctl_group").all() as { code: string; destination_code: string; is_vehicle_rental: number }[];
  assert.ok(nhom.length >= 14);
  assert.deepEqual([...new Set(nhom.map((n) => n.destination_code))], [md]);
  assert.deepEqual(nhom.filter((n) => n.is_vehicle_rental === 1).map((n) => n.code), ["TXE"]);
  const dd = db.prepare("SELECT DISTINCT destination_code AS d FROM loc_location").all() as { d: string }[];
  assert.deepEqual(dd.map((r) => r.d), [md]);
  // nhóm / địa điểm chèn thẳng không nêu cột ⇒ DEFAULT = mặc định (bài cũ chèn thẳng vẫn chạy)
  db.prepare("INSERT INTO ctl_group (code, name, sort_order, active, created_at, updated_at) VALUES ('gMOI', 'Nhóm mới', 99, 1, ?, ?)").run(T, T);
  assert.equal((db.prepare("SELECT destination_code AS d, is_vehicle_rental AS x FROM ctl_group WHERE code = 'gMOI'").get() as { d: string; x: number }).d, md);
});

test("(b) v_ctl_service_destination: có nhóm ⇒ điểm đến của nhóm; chưa xếp nhóm / đưa về Chưa phân loại ⇒ mặc định; đổi nhóm ⇒ theo nhóm mới; nhóm đã TẮT ⇒ VẪN theo nhóm đó", () => {
  const db = dung();
  const md = macDinh(db);
  them(db, "DD_PPPPPPPP", "Phú Quốc");
  chenNhom(db, "gPQ", "Tour đảo", "DD_PPPPPPPP");
  chenDv(db, "PQ1");
  assert.equal(ddCua(db, "PQ1"), md, "chưa xếp nhóm ⇒ mặc định");
  ganNhom(db, "PQ1", 1, "gPQ");
  assert.equal(ddCua(db, "PQ1"), "DD_PPPPPPPP");
  ganNhom(db, "PQ1", 2, null);
  assert.equal(ddCua(db, "PQ1"), md, "Chưa phân loại ⇒ mặc định");
  ganNhom(db, "PQ1", 3, "gPQ");
  db.prepare("UPDATE ctl_group SET active = 0 WHERE code = 'gPQ'").run(); // dữ liệu thô: tắt nhóm (route chặn khi còn dịch vụ, view vẫn phải đúng)
  assert.equal(ddCua(db, "PQ1"), "DD_PPPPPPPP", "nhóm tắt: KHÔNG rơi về mặc định");
  chenNhom(db, "gKH", "Khác", md);
  ganNhom(db, "PQ1", 4, "gKH");
  assert.equal(ddCua(db, "PQ1"), md, "đổi nhóm ⇒ theo nhóm mới");
  const n = (db.prepare("SELECT (SELECT COUNT(*) FROM catalog_item) AS a, (SELECT COUNT(*) FROM v_ctl_service_destination) AS b").get() as { a: number; b: number });
  assert.equal(n.b, n.a, "mỗi dịch vụ đúng một dòng");
});

test("(c) tên nhóm đang bật: trùng KHÁC điểm đến ⇒ được; trùng CÙNG điểm đến ⇒ lỗi", () => {
  const db = dung();
  them(db, "DD_PPPPPPPP", "Phú Quốc");
  const ten = (db.prepare("SELECT name FROM ctl_group WHERE code = 'TXE'").get() as { name: string }).name;
  chenNhom(db, "gPQXE", ten, "DD_PPPPPPPP", 1, 1);
  assert.throws(() => chenNhom(db, "gTRUNG", ten, macDinh(db)), /UNIQUE constraint failed/);
  chenNhom(db, "gTAT", ten, macDinh(db), 0); // nhóm tắt cùng tên: được
});

test("trigger: mã điểm đến không có ⇒ chặn khi thêm / sửa nhóm và địa điểm; dấu thuê xe chỉ 0/1", () => {
  const db = dung();
  assert.throws(() => chenNhom(db, "gLA", "Lạ", "DD_ZZZZZZZZ"), /ctl_group_destination_co_that/);
  assert.throws(() => db.prepare("UPDATE ctl_group SET destination_code = 'DD_ZZZZZZZZ' WHERE code = 'TDA'").run(), /ctl_group_destination_co_that/);
  assert.throws(() => db.prepare("UPDATE loc_location SET destination_code = 'DD_ZZZZZZZZ' WHERE code = 'QUAY_VE_01'").run(), /loc_location_destination_co_that/);
  assert.throws(
    () => db.prepare("INSERT INTO loc_location (id, code, name, location_type_code, sort_order, active, destination_code, created_at, updated_at) VALUES ('11111111-1111-4111-8111-000000000001', 'MOI_01', 'Mới', 'OFFICE', 1, 1, 'DD_ZZZZZZZZ', ?, ?)").run(T, T),
    /loc_location_destination_co_that/,
  );
  assert.throws(() => db.prepare("UPDATE ctl_group SET is_vehicle_rental = 2 WHERE code = 'TDA'").run(), /CHECK constraint failed/);
  // điểm đến đang TẮT vẫn gán được (trang ghép mục 5: chuẩn bị xong rồi mới bật)
  them(db, "DD_PPPPPPPP", "Phú Quốc", 0);
  db.prepare("UPDATE ctl_group SET destination_code = 'DD_PPPPPPPP' WHERE code = 'TDA'").run();
});

test("(d) trigger X3 đọc dấu: nhóm thuê xe mã KHÁC TXE ⇒ chặn nhà cung cấp mua lại (theo nhóm và theo dịch vụ); bỏ dấu của TXE ⇒ TXE thôi bị chặn; nhóm thường không bị chặn", () => {
  const db = dung();
  const ncc = "pty-ncc-x3";
  db.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'Nhà xe', 1, ?, ?)").run(ncc, T, T);
  db.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-ncc-x3', ?, 'SUPPLIER', '2026-01-01', ?, ?)").run(ncc, T, T);
  const dieuKhoan = (o: { scope: "GROUP" | "SERVICE"; group?: string; code?: string }) =>
    db.prepare(`INSERT INTO prc_supply_term (id, scope, group_code, catalog_code, seller_party_id, supplier_party_id, cost_rate_bp, valid_from_date, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 8000, '2026-12-01', ?, ?)`).run(`t-${Math.random()}`, o.scope, o.group ?? null, o.code ?? null, ncc, ncc, T, T);
  them(db, "DD_PPPPPPPP", "Phú Quốc");
  chenNhom(db, "gPQXE", "Thuê xe Phú Quốc", "DD_PPPPPPPP", 1, 1);
  chenDv(db, "PQXE16");
  ganNhom(db, "PQXE16", 1, "gPQXE");
  assert.throws(() => dieuKhoan({ scope: "GROUP", group: "gPQXE" }), /prc_transfer_no_supplier/);
  assert.throws(() => dieuKhoan({ scope: "SERVICE", code: "PQXE16" }), /prc_transfer_no_supplier/);
  assert.throws(() => dieuKhoan({ scope: "GROUP", group: "TXE" }), /prc_transfer_no_supplier/, "TXE như trước");
  // nhóm thuê xe đã TẮT vẫn bị luật áp (như so 'TXE' cũ không xét active)
  db.prepare("UPDATE ctl_group SET active = 0 WHERE code = 'gPQXE'").run();
  assert.throws(() => dieuKhoan({ scope: "SERVICE", code: "PQXE16" }), /prc_transfer_no_supplier/);
  dieuKhoan({ scope: "GROUP", group: "TDA" }); // nhóm thường: được
  db.prepare("UPDATE ctl_group SET is_vehicle_rental = 0 WHERE code = 'TXE'").run();
  dieuKhoan({ scope: "GROUP", group: "TXE" }); // bỏ dấu ⇒ luật thôi áp
});
