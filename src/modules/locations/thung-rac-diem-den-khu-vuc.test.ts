// ADR-0267 bản một — ĐIỂM ĐẾN và KHU VỰC ĐỊA ĐIỂM đã xoá qua ROUTE THẬT (khung tests/audit/harness.mjs): rời mọi danh sách và ô chọn, cửa sửa trả 410, không gán mới được cho địa
// điểm; từng mã «còn vướng» của điểm đến (địa điểm, đơn chưa xong, chuyến chưa kết thúc) và của khu vực (kể cả địa điểm đã xoá — câu nêu riêng). Phần chung của lệnh Xoá / Khôi phục
// (thứ tự cổng, lô một bước, khối «Dữ liệu đã xoá») ở src/thung-rac-ban-mot-lenh.test.ts. Tên, số ở đây là dữ liệu GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff, world } from "../../../tests/audit/harness.mjs";

const SUP = "0e267200-0000-4000-8000-000000000001"; // Quản trị hệ thống
const QT = "0e267200-0000-4000-8000-000000000002"; // Quản trị + Quyền xoá
const BH = "0e267200-0000-4000-8000-000000000003"; // Bán hàng
const DD = "DD_THUXOAKV";
const KV = "KV_THU_267";
const T = "2026-12-01T03:00:00.000Z";
type Res = { status: number; text: string; json: any };

function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: SUP, phone: "0907267201", name: "Chủ Thử", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: QT, phone: "0907267202", name: "Quản Trị Xoá", perms: ["ADMIN", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: BH, phone: "0907267203", name: "An Bán", perms: ["SALES"] });
  const run = (sql: string, ...a: (string | number | null)[]) => w.sqlite.prepare(sql).run(...a);
  run("INSERT INTO loc_destination (code, name, sort_order, active, is_default, created_at, updated_at) VALUES (?, 'Phú Quốc thử', 10, 1, 0, ?, ?)", DD, T, T);
  run("INSERT INTO loc_zone (code, name, sort_order, active, created_at, updated_at) VALUES (?, 'Khu vực thử', 10, 1, ?, ?)", KV, T, T);
  return { w, run };
}
type W = ReturnType<typeof setup>["w"];
const goi = (w: W, as: string, method: string, duong: string, body?: unknown): Promise<Res> => w.call(method, duong, { as, body });
const ma = (r: Res) => r.json?.error?.code as string | undefined;
const ok = async (p: Promise<Res>, st: number, viec: string): Promise<Res> => {
  const r = await p;
  assert.equal(r.status, st, `${viec}: ${r.text}`);
  return r;
};
const maVuong = (r: Res) => (r.json.vuong as { ma: string }[]).map((v) => v.ma);
const diaDiem = (run: ReturnType<typeof setup>["run"], o: { zone?: string | null; diemDen?: string } = {}): string => {
  const id = randomUUID();
  const macDinh = "(SELECT code FROM loc_destination WHERE is_default = 1)";
  run(`INSERT INTO loc_location (id, code, name, location_type_code, sort_order, active, zone_code, destination_code, created_at, updated_at)
    VALUES (?, ?, 'Điểm thử', 'HOTEL', 50, 1, ?, ${o.diemDen ? "?" : macDinh}, ?, ?)`, ...[id, `DD_${id.slice(0, 8).toUpperCase()}`, o.zone ?? null, ...(o.diemDen ? [o.diemDen] : []), T, T]);
  return id;
};

test("điểm đến đã xoá: rời GET /api/diem-den (mọi tài khoản) và danh sách quản; sửa ⇒ 410; không gán mới cho địa điểm; khôi phục thì hiện lại ở danh sách quản, vẫn tắt", async () => {
  const { w, run } = setup();
  const coTrong = async (as: string, duong: string) => ((await ok(goi(w, as, "GET", duong), 200, duong)).json.diemDen as { ma: string }[]).some((d) => d.ma === DD);
  assert.equal(await coTrong(BH, "/api/diem-den"), true);
  assert.equal(await coTrong(SUP, "/api/diem-den/quan"), true);
  await ok(goi(w, SUP, "POST", `/api/diem-den/${DD}/xoa`, {}), 200, "xoá");
  assert.equal(await coTrong(BH, "/api/diem-den"), false, "ô chọn của nhân viên");
  assert.equal(await coTrong(SUP, "/api/diem-den/quan"), false, "màn quản, kể cả Quản trị hệ thống");
  const cu = w.q("SELECT name, sort_order, brand_line, tagline, updated_at FROM loc_destination WHERE code = ?", DD)[0];
  const sua = await goi(w, SUP, "PUT", `/api/diem-den/${DD}`, { ten: "Tên mới", thuTu: cu.sort_order, dongThuongHieu: cu.brand_line, khauHieu: cu.tagline, dangBat: true, expectedUpdatedAt: cu.updated_at });
  assert.equal(sua.status, 410, sua.text);
  assert.equal(ma(sua), "da_xoa");
  // Địa điểm mới / sửa địa điểm không nhận điểm đến đã xoá (máy chủ từ chối trước, trigger là lưới).
  const them = await goi(w, SUP, "POST", "/api/locations", { code: "DD_MOI_267", name: "Điểm mới", locationTypeCode: "HOTEL", sortOrder: 60, diemDen: DD });
  assert.equal(them.status, 400, them.text);
  assert.equal(w.q("SELECT count(*) AS n FROM loc_location WHERE code = 'DD_MOI_267'")[0].n, 0);
  await ok(goi(w, SUP, "POST", `/api/diem-den/${DD}/khoi-phuc`, { lyDo: "Xoá nhầm" }), 200, "khôi phục");
  assert.equal(await coTrong(SUP, "/api/diem-den/quan"), true);
  assert.equal(w.q("SELECT active FROM loc_destination WHERE code = ?", DD)[0].active, 0);
});

test("điểm đến còn vướng: địa điểm mang điểm đến (kể cả đã ngưng dùng), đơn chưa xong, chuyến chưa kết thúc ⇒ 409 từng mã; gỡ hết thì xoá được", async () => {
  const { w, run } = setup();
  const dd = diaDiem(run, { diemDen: DD });
  run("UPDATE loc_location SET active = 0 WHERE id = ?", dd);
  const r1 = await ok(goi(w, SUP, "POST", `/api/diem-den/${DD}/xoa`, {}), 409, "còn địa điểm");
  assert.deepEqual(maVuong(r1), ["dden_dia_diem"]);
  run("UPDATE loc_location SET destination_code = (SELECT code FROM loc_destination WHERE is_default = 1) WHERE id = ?", dd);
  // Đơn nháp mang điểm đến.
  const sid = w.q("SELECT id FROM staff WHERE id = ?", BH)[0].id as string;
  const don = randomUUID();
  run("INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, destination_code, created_at, updated_at) VALUES (?, 'TD-267-01', ?, 'draft', 'Khách Giả', '0900000009', ?, ?, ?)", don, sid, DD, T, T);
  assert.deepEqual(maVuong(await ok(goi(w, SUP, "POST", `/api/diem-den/${DD}/xoa`, {}), 409, "còn đơn nháp")), ["dden_don_chua_xong"]);
  run("UPDATE orders SET destination_code = (SELECT code FROM loc_destination WHERE is_default = 1) WHERE id = ?", don); // đơn nháp đổi sang điểm đến khác
  // Chuyến PLANNED mang điểm đến.
  const chu = w.q("SELECT party_id FROM v_pty_owner_company")[0].party_id as string;
  const xe = randomUUID();
  run(`INSERT INTO vc_vehicle (id, plate_number, plate_key, chassis_number, chassis_key, name, model_year, passenger_capacity, owner_party_id, status, valid_from_date, valid_to_date,
     created_at, updated_at) VALUES (?, '79B-267.02', '79B26702', 'KHUNG2672', 'KHUNG2672', 'Xe thử', 2020, 15, ?, 'active', '2026-09-01', NULL, ?, ?)`, xe, chu, T, T);
  const tu = Date.UTC(2027, 0, 10, 1, 0, 0);
  const cx = randomUUID();
  run(`INSERT INTO vc_trip (id, code, vehicle_id, carrier_party_id, service_date, planned_start_ms, planned_end_ms, earliest_start_ms, rest_minutes_snapshot, last_cmd_id, destination_code,
     created_at, updated_at) VALUES (?, 'CX-267-02', ?, ?, '2027-01-10', ?, ?, ?, 30, ?, ?, ?, ?)`, cx, xe, chu, tu, tu + 7200e3, tu, randomUUID(), DD, T, T);
  assert.deepEqual(maVuong(await ok(goi(w, SUP, "POST", `/api/diem-den/${DD}/xoa`, {}), 409, "còn chuyến")), ["dden_chuyen_chua_xong"]);
  run("UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'HUY_KHAC' WHERE id = ?", cx);
  await ok(goi(w, SUP, "POST", `/api/diem-den/${DD}/xoa`, {}), 200, "hết vướng");
  // Đ4: đơn cũ, chuyến cũ vẫn đọc được tên điểm đến qua view công bố.
  assert.equal(w.q("SELECT name FROM v_loc_destination WHERE code = ?", DD)[0].name, "Phú Quốc thử");
});

test("khu vực đã xoá: rời danh sách khu vực của GET /api/locations; sửa ⇒ 410; khôi phục thì hiện lại, vẫn ngưng", async () => {
  const { w } = setup();
  const coTrong = async () => ((await ok(goi(w, QT, "GET", "/api/locations"), 200, "địa điểm")).json.zones as { code: string }[]).some((z) => z.code === KV);
  assert.equal(await coTrong(), true);
  await ok(goi(w, QT, "POST", `/api/location-zones/${KV}/xoa`, { lyDo: "Nhập nhầm" }), 200, "xoá");
  assert.equal(await coTrong(), false);
  const cu = w.q("SELECT updated_at FROM loc_zone WHERE code = ?", KV)[0];
  const sua = await goi(w, QT, "PUT", `/api/location-zones/${KV}`, { name: "Tên mới", sortOrder: 10, active: true, expectedUpdatedAt: cu.updated_at });
  assert.equal(sua.status, 410, sua.text);
  assert.equal(ma(sua), "da_xoa");
  await ok(goi(w, SUP, "POST", `/api/location-zones/${KV}/khoi-phuc`, { lyDo: "Xoá nhầm" }), 200, "khôi phục");
  assert.equal(await coTrong(), true);
  assert.equal(w.q("SELECT active FROM loc_zone WHERE code = ?", KV)[0].active, 0);
});

test("khu vực còn địa điểm ĐÃ XOÁ vẫn vướng: câu nêu riêng «Trong đó … địa điểm đã xoá»; khu vực vẫn đang dùng", async () => {
  const { w, run } = setup();
  const dd = diaDiem(run, { zone: KV });
  run("UPDATE loc_location SET active = 0 WHERE id = ?", dd);
  run("INSERT INTO loc_location_trash (id, location_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 'x', NULL, ?, 'x', ?, 'x')", randomUUID(), dd, T, T, T);
  const r = await ok(goi(w, QT, "POST", `/api/location-zones/${KV}/xoa`, {}), 409, "còn địa điểm đã xoá");
  assert.deepEqual(maVuong(r), ["kv_dia_diem", "kv_dia_diem_da_xoa"]);
  assert.match(r.json.error.message, /Trong đó 1 địa điểm đã xoá/);
  assert.equal(w.q("SELECT active FROM loc_zone WHERE code = ?", KV)[0].active, 1);
  assert.equal(w.q("SELECT count(*) AS n FROM loc_zone_trash")[0].n, 0);
});

// ---- Bổ sung sau người kiểm độc lập 12/12 (V-1, V-2) ----------------------------------------------------------------------------------------------------------------
test("V-1: đặt khung giờ đón riêng cho điểm đến đã xoá ⇒ 410, không ghi dòng chính sách nào", async () => {
  const { w } = setup();
  await ok(goi(w, SUP, "POST", `/api/diem-den/${DD}/xoa`, {}), 200, "xoá điểm đến");
  const truoc = w.q("SELECT count(*) AS n FROM ord_pickup_slot_policy")[0].n;
  const r = await goi(w, SUP, "POST", "/api/cai-dat/khung-gio-don", { diemDen: DD, dungChung: true });
  assert.equal(r.status, 410, r.text);
  assert.equal(ma(r), "da_xoa");
  assert.equal(w.q("SELECT count(*) AS n FROM ord_pickup_slot_policy")[0].n, truoc);
});

test("V-2: khu vực còn mức phí đưa đón chưa hết hạn ⇒ 409 con_vuong mã kv_phi_don; mức đã hết hạn thì xoá được", async () => {
  const { w, run } = setup();
  run("INSERT INTO prc_transfer_fee_rule (id, kind, amount, valid_from_date, valid_to_date, condition_sig, created_at, updated_at) VALUES ('pd-kv-267', 'PER_PAX', 5000, '2026-01-01', NULL, 'sig-kv-267', ?, ?)", T, T);
  run("INSERT INTO prc_transfer_fee_condition (rule_id, key_code, value, created_at, updated_at) VALUES ('pd-kv-267', 'ZONE', ?, ?, ?)", KV, T, T);
  const r = await ok(goi(w, QT, "POST", `/api/location-zones/${KV}/xoa`, {}), 409, "còn mức phí đưa đón");
  assert.deepEqual(maVuong(r), ["kv_phi_don"]);
  assert.equal(w.q("SELECT active FROM loc_zone WHERE code = ?", KV)[0].active, 1, "còn vướng thì khu vực vẫn đang dùng");
  run("UPDATE prc_transfer_fee_rule SET valid_to_date = '2026-06-30' WHERE id = 'pd-kv-267'");
  await ok(goi(w, QT, "POST", `/api/location-zones/${KV}/xoa`, {}), 200, "mức đã hết hạn");
});
