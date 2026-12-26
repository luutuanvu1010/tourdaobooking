// ADR-0267 bản một — LỆNH «Xoá» và «Khôi phục» của chuyến xe, điểm đến, khu vực địa điểm, nhóm dịch vụ, đặc điểm dịch vụ qua ROUTE THẬT (khung tests/audit/harness.mjs — router + mọi
// module trên SQLite dựng từ migrations, gốc lắp ráp thật). Phủ phần CHUNG của năm loại: thứ tự mã (403 thiếu «Quyền xoá» → 404 → 403 ngoài phạm vi → 400 lý do → 409 đã xoá → 409 còn
// vướng), lô xoá một bước (tự về trạng thái nghỉ rồi ghi dấu, riêng chuyến xe không tự huỷ), khối ở «Dữ liệu đã xoá», Khôi phục chỉ Quản trị hệ thống và không tự bật lại.
// Lọc khi đọc, cửa ghi 410, từng mã «còn vướng»: bài của từng module (van-chuyen/thung-rac-chuyen.test.ts, locations/thung-rac.test.ts, catalog/thung-rac-nhom-dac-diem.test.ts).
// Tên, số ở đây là dữ liệu GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff, world } from "../tests/audit/harness.mjs";

const SUP = "0e267100-0000-4000-8000-000000000001"; // Quản trị hệ thống
const QT = "0e267100-0000-4000-8000-000000000002"; // Quản trị + Quyền xoá
const QT0 = "0e267100-0000-4000-8000-000000000003"; // Quản trị KHÔNG có Quyền xoá
const KT = "0e267100-0000-4000-8000-000000000004"; // Kế toán + Quyền xoá
const BH = "0e267100-0000-4000-8000-000000000005"; // Bán hàng + Quyền xoá
const T = "2026-12-01T03:00:00.000Z";
type Res = { status: number; text: string; json: any };

function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: SUP, phone: "0907267101", name: "Chủ Thử", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: QT, phone: "0907267102", name: "Quản Trị Xoá", perms: ["ADMIN", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: QT0, phone: "0907267103", name: "Quản Trị Thường", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: KT, phone: "0907267104", name: "Kế Toán Xoá", perms: ["ACCOUNTING", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: BH, phone: "0907267105", name: "Bán Hàng Xoá", perms: ["SALES", "DATA_TRASH"] });
  const run = (sql: string, ...a: (string | number | null)[]) => w.sqlite.prepare(sql).run(...a);
  return { w, run };
}
type W = ReturnType<typeof setup>["w"];
type Run = ReturnType<typeof setup>["run"];
const goi = (w: W, as: string, method: string, duong: string, body?: unknown): Promise<Res> => w.call(method, duong, { as, body });
const ma = (r: Res) => r.json?.error?.code as string | undefined;
const ok = async (p: Promise<Res>, st: number, viec: string): Promise<Res> => {
  const r = await p;
  assert.equal(r.status, st, `${viec}: ${r.text}`);
  return r;
};
const nhatKy = (w: W, action: string) => w.q("SELECT count(*) AS n FROM audit_log WHERE action = ?", action)[0].n as number;

// ---- gieo: mỗi loại một bản ghi ĐANG DÙNG, không còn gì vướng ------------------------------------------------------------------------------------------------
const DD = "DD_THUXOAAB";
const KV = "KV_THU_XOA";
const NHOM = "NHOM_THU_XOA";
const DAC = "DAC_DIEM_THU_XOA";
function gieoBon(run: Run) {
  run("INSERT INTO loc_destination (code, name, sort_order, active, is_default, created_at, updated_at) VALUES (?, 'Phú Quốc thử', 10, 1, 0, ?, ?)", DD, T, T);
  run("INSERT INTO loc_zone (code, name, sort_order, active, created_at, updated_at) VALUES (?, 'Khu vực thử', 10, 1, ?, ?)", KV, T, T);
  run("INSERT INTO ctl_group (code, name, sort_order, active, created_at, updated_at) VALUES (?, 'Nhóm thử xoá', 900, 1, ?, ?)", NHOM, T, T);
  run("INSERT INTO ctl_attribute (code, name, sort_order, active, created_at, updated_at) VALUES (?, 'Đặc điểm thử', 10, 1, ?, ?)", DAC, T, T);
  run("INSERT INTO ctl_attribute_value (code, attribute_code, name, sort_order, active, created_at, updated_at) VALUES ('GT_THU_XOA', ?, 'Giá trị thử', 10, 1, ?, ?)", DAC, T, T);
}
/** Chuyến PLANNED chèn thẳng (xe của công ty chủ). */
function gieoChuyen(w: W, run: Run): string {
  const chu = w.q("SELECT party_id FROM v_pty_owner_company")[0].party_id as string;
  const xe = randomUUID();
  run(`INSERT INTO vc_vehicle (id, plate_number, plate_key, chassis_number, chassis_key, name, model_year, passenger_capacity, owner_party_id, status, valid_from_date, valid_to_date,
     created_at, updated_at) VALUES (?, '79B-267.01', '79B26701', 'KHUNG267', 'KHUNG267', 'Xe thử', 2020, 15, ?, 'active', '2026-09-01', NULL, ?, ?)`, xe, chu, T, T);
  const id = randomUUID();
  const tu = Date.UTC(2027, 0, 10, 1, 0, 0);
  run(`INSERT INTO vc_trip (id, code, vehicle_id, carrier_party_id, service_date, planned_start_ms, planned_end_ms, earliest_start_ms, rest_minutes_snapshot, last_cmd_id, created_at, updated_at)
     VALUES (?, 'CX-267-01', ?, ?, '2027-01-10', ?, ?, ?, 30, ?, ?, ?)`, id, xe, chu, tu, tu + 7200e3, tu, randomUUID(), T, T);
  return id;
}

interface Loai {
  ten: string; xoa: string; khoiPhuc: string; khongCo: string; danhSach: string; khoi: string; bang: string; cot: string; khoa: string;
  nghi: (w: W) => boolean; hanhDong: [string, string]; ngoaiPhamVi: string; aiXoaDuoc: string;
}
const BON: Loai[] = [
  {
    ten: "điểm đến", xoa: `/api/diem-den/${DD}/xoa`, khoiPhuc: `/api/diem-den/${DD}/khoi-phuc`, khongCo: "/api/diem-den/DD_KHONGCOAB/xoa", danhSach: "/api/locations/thung-rac", khoi: "diemDen",
    bang: "loc_destination_trash", cot: "destination_code", khoa: DD, nghi: (w) => w.q("SELECT active FROM loc_destination WHERE code = ?", DD)[0].active === 0,
    hanhDong: ["destination_trashed", "destination_restored"], ngoaiPhamVi: QT, aiXoaDuoc: SUP,
  },
  {
    ten: "khu vực", xoa: `/api/location-zones/${KV}/xoa`, khoiPhuc: `/api/location-zones/${KV}/khoi-phuc`, khongCo: "/api/location-zones/KHONG_CO/xoa", danhSach: "/api/locations/thung-rac", khoi: "khuVuc",
    bang: "loc_zone_trash", cot: "zone_code", khoa: KV, nghi: (w) => w.q("SELECT active FROM loc_zone WHERE code = ?", KV)[0].active === 0,
    hanhDong: ["location_zone_trashed", "location_zone_restored"], ngoaiPhamVi: KT, aiXoaDuoc: QT,
  },
  {
    ten: "nhóm dịch vụ", xoa: `/api/catalog/groups/${NHOM}/xoa`, khoiPhuc: `/api/catalog/groups/${NHOM}/khoi-phuc`, khongCo: "/api/catalog/groups/KHONG_CO/xoa", danhSach: "/api/catalog/thung-rac", khoi: "nhom",
    bang: "ctl_group_trash", cot: "group_code", khoa: NHOM, nghi: (w) => w.q("SELECT active FROM ctl_group WHERE code = ?", NHOM)[0].active === 0,
    hanhDong: ["catalog_group_trashed", "catalog_group_restored"], ngoaiPhamVi: KT, aiXoaDuoc: QT,
  },
  {
    ten: "đặc điểm dịch vụ", xoa: `/api/catalog/dac-diem/${DAC}/xoa`, khoiPhuc: `/api/catalog/dac-diem/${DAC}/khoi-phuc`, khongCo: "/api/catalog/dac-diem/KHONG_CO/xoa", danhSach: "/api/catalog/thung-rac", khoi: "dacDiem",
    bang: "ctl_attribute_trash", cot: "attribute_code", khoa: DAC,
    nghi: (w) => w.q("SELECT active FROM ctl_attribute WHERE code = ?", DAC)[0].active === 0 && w.q("SELECT active FROM ctl_attribute_value WHERE code = 'GT_THU_XOA'")[0].active === 0,
    hanhDong: ["ctl_attribute_trashed", "ctl_attribute_restored"], ngoaiPhamVi: KT, aiXoaDuoc: QT,
  },
];
const dongMo = (w: W, l: Pick<Loai, "bang" | "cot" | "khoa">) => w.q(`SELECT count(*) AS n FROM ${l.bang} WHERE ${l.cot} = ? AND restored_at IS NULL`, l.khoa)[0].n as number;

for (const l of BON) {
  test(`${l.ten}: thứ tự cổng của lệnh Xoá — thiếu «Quyền xoá» 403; không có 404; có «Quyền xoá» mà không sửa được loại này 403 ngoài phạm vi; lý do quá dài 400; không ghi gì`, async () => {
    const { w, run } = setup();
    gieoBon(run);
    assert.equal(ma(await ok(goi(w, QT0, "POST", l.xoa, {}), 403, "thiếu Quyền xoá")), "khong_co_quyen_xoa");
    assert.equal(ma(await ok(goi(w, QT0, "POST", l.khongCo, {}), 403, "thiếu Quyền xoá hỏi trước mọi câu đọc")), "khong_co_quyen_xoa");
    await ok(goi(w, l.aiXoaDuoc, "POST", l.khongCo, {}), 404, "không có");
    const r = await ok(goi(w, l.ngoaiPhamVi, "POST", l.xoa, {}), 403, "ngoài phạm vi");
    assert.equal(ma(r), "ngoai_pham_vi");
    assert.equal(ma(await ok(goi(w, l.aiXoaDuoc, "POST", l.xoa, { lyDo: "x".repeat(600) }), 400, "lý do quá dài")), "ly_do");
    assert.equal(dongMo(w, l), 0);
    assert.equal(l.nghi(w), false, "bản ghi vẫn đang dùng");
  });

  test(`${l.ten}: Xoá một bước — lô tự đưa về trạng thái nghỉ rồi ghi dấu; xoá lần hai 409; khối «Dữ liệu đã xoá» có tên, người xoá, lý do; Khôi phục chỉ Quản trị hệ thống, bắt lý do, không tự bật lại`, async () => {
    const { w, run } = setup();
    gieoBon(run);
    await ok(goi(w, l.aiXoaDuoc, "POST", l.xoa, { lyDo: "Nhập nhầm" }), 200, "xoá");
    assert.equal(dongMo(w, l), 1);
    assert.equal(l.nghi(w), true, "lô tự đưa về trạng thái nghỉ");
    assert.equal(nhatKy(w, l.hanhDong[0]), 1);
    assert.equal(ma(await ok(goi(w, l.aiXoaDuoc, "POST", l.xoa, {}), 409, "xoá lần hai")), "da_xoa");
    // Khối ở «Dữ liệu đã xoá»: chỉ Quản trị hệ thống.
    await ok(goi(w, QT, "GET", l.danhSach), 200, "Quản trị xem để «Xoá hẳn» (ADR-0291)");
    await ok(goi(w, KT, "GET", l.danhSach), 403, "ghế khác không xem được dữ liệu đã xoá");
    const khoi = (await ok(goi(w, SUP, "GET", l.danhSach), 200, "khối")).json[l.khoi] as { ma: string; ten: string; nguoiXoa: string; lyDo: string | null }[];
    assert.equal(khoi.length, 1);
    assert.equal(khoi[0]!.ma, l.khoa);
    assert.equal(khoi[0]!.lyDo, "Nhập nhầm");
    assert.ok(khoi[0]!.ten.length > 0 && khoi[0]!.nguoiXoa.length > 0);
    // Khôi phục.
    assert.equal((await goi(w, QT, "POST", l.khoiPhuc, { lyDo: "Xoá nhầm" })).status, 403, "Quản trị không khôi phục được");
    assert.equal(ma(await ok(goi(w, SUP, "POST", l.khoiPhuc, {}), 400, "khôi phục thiếu lý do")), "ly_do");
    await ok(goi(w, SUP, "POST", l.khoiPhuc, { lyDo: "Xoá nhầm" }), 200, "khôi phục");
    assert.equal(dongMo(w, l), 0);
    assert.equal(l.nghi(w), true, "khôi phục không tự bật lại");
    assert.equal(nhatKy(w, l.hanhDong[1]), 1);
    assert.equal(ma(await ok(goi(w, SUP, "POST", l.khoiPhuc, { lyDo: "Lần hai" }), 409, "khôi phục lần hai")), "khong_o_thung_rac");
    assert.deepEqual((await ok(goi(w, SUP, "GET", l.danhSach), 200, "khối sau khôi phục")).json[l.khoi], []);
  });
}

test("điểm đến mặc định ⇒ 409 destination_default; khu vực «Ngoài khu vực» ⇒ 409 zone_required; không ghi dấu", async () => {
  const { w } = setup();
  const macDinh = w.q("SELECT code FROM loc_destination WHERE is_default = 1")[0].code as string;
  assert.equal(ma(await ok(goi(w, SUP, "POST", `/api/diem-den/${macDinh}/xoa`, {}), 409, "mặc định")), "destination_default");
  assert.equal(ma(await ok(goi(w, QT, "POST", "/api/location-zones/NGOAI_VUNG/xoa", {}), 409, "ngoài khu vực")), "zone_required");
  assert.equal(w.q("SELECT (SELECT count(*) FROM loc_destination_trash) + (SELECT count(*) FROM loc_zone_trash) AS n")[0].n, 0);
});

test("còn vướng ⇒ 409 con_vuong kèm mã và câu, cả lô lui: khu vực còn địa điểm; nhóm còn dịch vụ; đặc điểm còn dòng gán mở; điểm đến còn nhóm dịch vụ", async () => {
  const { w, run } = setup();
  gieoBon(run);
  run("INSERT INTO loc_location (id, code, name, location_type_code, sort_order, active, zone_code, created_at, updated_at) VALUES (?, 'DD_KV_267', 'Điểm của khu vực', 'HOTEL', 50, 1, ?, ?, ?)", randomUUID(), KV, T, T);
  run("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('TOUR_267', 'Tour thử', 'perPax', 500000, 1, ?, ?)", T, T);
  run("INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, updated_at) VALUES ('sg-267', 'TOUR_267', ?, 1, ?, ?, ?)", NHOM, T, T, T);
  run("INSERT INTO ctl_attribute_assignment (id, service_code, attribute_code, value_code, valid_from_at, created_at, updated_at) VALUES ('ga-267', 'TOUR_267', ?, 'GT_THU_XOA', ?, ?, ?)", DAC, T, T, T);
  run("UPDATE ctl_group SET destination_code = ? WHERE code = ?", DD, NHOM);
  const vuong = async (as: string, duong: string, maVuong: string) => {
    const r = await ok(goi(w, as, "POST", duong, {}), 409, duong);
    assert.equal(ma(r), "con_vuong", r.text);
    assert.ok((r.json.vuong as { ma: string; cau: string }[]).some((v) => v.ma === maVuong && v.cau.length > 10), `${duong}: thiếu mã ${maVuong} — ${r.text}`);
  };
  await vuong(QT, `/api/location-zones/${KV}/xoa`, "kv_dia_diem");
  await vuong(QT, `/api/catalog/groups/${NHOM}/xoa`, "nhom_con_dich_vu");
  await vuong(QT, `/api/catalog/dac-diem/${DAC}/xoa`, "ddv_dang_gan");
  await vuong(SUP, `/api/diem-den/${DD}/xoa`, "dden_nhom");
  for (const l of BON) {
    assert.equal(dongMo(w, l), 0, l.ten);
    assert.equal(l.nghi(w), false, `${l.ten}: còn vướng thì bản ghi vẫn đang dùng`);
  }
});

// ---- Chuyến xe ---------------------------------------------------------------------------------------------------------------------------------------------
const CX = { bang: "vc_trip_trash", cot: "trip_id" };
test("chuyến xe: chưa huỷ ⇒ 409 chua_tat, không ghi gì (máy chủ KHÔNG tự huỷ); Kế toán có «Quyền xoá» ⇒ 403 ngoài phạm vi; Bán hàng có «Quyền xoá» xoá được chuyến đã huỷ", async () => {
  const { w, run } = setup();
  const id = gieoChuyen(w, run);
  const duong = `/api/van-chuyen/chuyen/${id}/xoa`;
  assert.equal(ma(await ok(goi(w, QT0, "POST", duong, {}), 403, "thiếu Quyền xoá")), "khong_co_quyen_xoa");
  assert.equal(ma(await ok(goi(w, KT, "POST", duong, {}), 403, "Kế toán")), "ngoai_pham_vi");
  await ok(goi(w, QT, "POST", `/api/van-chuyen/chuyen/${randomUUID()}/xoa`, {}), 404, "không có");
  const r = await ok(goi(w, QT, "POST", duong, {}), 409, "chuyến chưa huỷ");
  assert.equal(ma(r), "chua_tat");
  assert.match(r.json.error.message, /huỷ chuyến/);
  assert.equal(dongMo(w, { ...CX, khoa: id }), 0);
  assert.equal(w.q("SELECT status FROM vc_trip WHERE id = ?", id)[0].status, "PLANNED", "không tự huỷ");
  run("UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'HUY_KHAC', updated_at = ? WHERE id = ?", T, id);
  await ok(goi(w, BH, "POST", duong, { lyDo: "Lập nhầm ngày" }), 200, "Bán hàng có Quyền xoá");
  assert.equal(dongMo(w, { ...CX, khoa: id }), 1);
  assert.equal(nhatKy(w, "trip_trashed"), 1);
  assert.equal(w.q("SELECT order_id FROM audit_log WHERE action = 'trip_trashed'")[0].order_id, null, "nhật ký chuyến không gắn đơn");
  assert.equal(w.q("SELECT count(*) AS n FROM vc_trip_event WHERE trip_id = ?", id)[0].n, 0, "sự kiện xoá không ghi vào sổ sự kiện của chuyến");
  assert.equal(ma(await ok(goi(w, QT, "POST", duong, {}), 409, "xoá lần hai")), "da_xoa");
});

test("chuyến xe: khối «Chuyến xe» ở «Dữ liệu đã xoá» có mã chuyến, ngày chạy, biển số, trạng thái; Khôi phục chỉ Quản trị hệ thống, chuyến về đúng trạng thái cũ", async () => {
  const { w, run } = setup();
  const id = gieoChuyen(w, run);
  run("UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'HUY_KHAC', updated_at = ? WHERE id = ?", T, id);
  await ok(goi(w, QT, "POST", `/api/van-chuyen/chuyen/${id}/xoa`, {}), 200, "xoá");
  const khoi = (await ok(goi(w, SUP, "GET", "/api/van-chuyen/thung-rac"), 200, "khối")).json.chuyen;
  assert.deepEqual(khoi.map((c: any) => [c.id, c.ma, c.ngayChay, c.bienSo, c.trangThai, c.lyDo]), [[id, "CX-267-01", "2027-01-10", "79B-267.01", "CANCELLED", null]]);
  assert.equal((await goi(w, QT, "POST", `/api/van-chuyen/chuyen/${id}/khoi-phuc`, { lyDo: "Nhầm" })).status, 403);
  await ok(goi(w, SUP, "POST", `/api/van-chuyen/chuyen/${id}/khoi-phuc`, { lyDo: "Xoá nhầm" }), 200, "khôi phục");
  assert.equal(w.q("SELECT status FROM vc_trip WHERE id = ?", id)[0].status, "CANCELLED");
  assert.equal(dongMo(w, { ...CX, khoa: id }), 0);
  assert.equal(nhatKy(w, "trip_restored"), 1);
});

test("chuyến xe đã huỷ còn dòng chi phí (kế hoạch E-1 phương án (a): kể cả dòng đã ghi ngược) ⇒ 409 con_vuong mã cx_tien_xe; không ghi dấu", async () => {
  const { w, run } = setup();
  const id = gieoChuyen(w, run);
  run("UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'HUY_KHAC', updated_at = ? WHERE id = ?", T, id);
  // Chèn thẳng một dòng chi phí: gỡ tạm các trigger hình dạng của sổ chi phí (bài này chỉ thử điều kiện đếm của lệnh Xoá).
  for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'vc_trip_cost_line' AND sql LIKE '%BEFORE INSERT%'")) w.sqlite.exec(`DROP TRIGGER ${t.name}`);
  const chu = w.q("SELECT party_id FROM v_pty_owner_company")[0].party_id as string;
  run(`INSERT INTO vc_trip_cost_line (id, trip_id, carrier_party_id, kind, amount, reason_code, occurred_date, cmd_id, created_at, updated_at)
    VALUES (?, ?, ?, 'ADJUSTMENT', 100000, 'CPX_KHAC', '2026-12-02', ?, ?, ?)`, randomUUID(), id, chu, randomUUID(), T, T);
  const r = await ok(goi(w, QT, "POST", `/api/van-chuyen/chuyen/${id}/xoa`, {}), 409, "còn tiền xe");
  assert.equal(ma(r), "con_vuong");
  assert.deepEqual((r.json.vuong as { ma: string }[]).map((v) => v.ma), ["cx_tien_xe"]);
  assert.equal(dongMo(w, { ...CX, khoa: id }), 0);
});

// ---- Phí đưa đón theo nhóm (bổ sung sau báo cáo của gói danh mục 12/12): bảng điều kiện phí đưa đón giữ mã nhóm dưới dạng chữ, không khoá ngoại, không trigger ----------------------
test("nhóm dịch vụ còn mức phí đưa đón riêng chưa hết hạn ⇒ 409 con_vuong mã nhom_phi_don; thêm mức phí cho nhóm đã xoá ⇒ 410", async () => {
  const { w, run } = setup();
  gieoBon(run);
  run("INSERT INTO prc_transfer_fee_rule (id, kind, amount, valid_from_date, valid_to_date, condition_sig, created_at, updated_at) VALUES ('pd-267', 'PER_PAX', 5000, '2026-01-01', NULL, 'sig-267', ?, ?)", T, T);
  run("INSERT INTO prc_transfer_fee_condition (rule_id, key_code, value, created_at, updated_at) VALUES ('pd-267', 'ZONE', 'NGOAI_VUNG', ?, ?)", T, T);
  run("INSERT INTO prc_transfer_fee_condition (rule_id, key_code, value, created_at, updated_at) VALUES ('pd-267', 'SERVICE_GROUP', ?, ?, ?)", NHOM, T, T);
  const r = await ok(goi(w, QT, "POST", `/api/catalog/groups/${NHOM}/xoa`, {}), 409, "còn mức phí đưa đón");
  assert.equal(ma(r), "con_vuong");
  assert.deepEqual((r.json.vuong as { ma: string }[]).map((v) => v.ma), ["nhom_phi_don"]);
  run("UPDATE prc_transfer_fee_rule SET valid_to_date = '2026-06-30' WHERE id = 'pd-267'");
  await ok(goi(w, QT, "POST", `/api/catalog/groups/${NHOM}/xoa`, {}), 200, "mức đã hết hạn thì xoá được");
  const them = await goi(w, QT, "POST", "/api/pricing/phi-don", { kind: "PER_PAX", amount: 5000, validFrom: "2027-06-01", validTo: null, note: null, dieuKien: [{ khoa: "ZONE", giaTri: "NGOAI_VUNG" }, { khoa: "SERVICE_GROUP", giaTri: NHOM }] });
  assert.equal(them.status, 410, them.text);
  assert.equal(ma(them), "da_xoa");
  assert.equal(w.q("SELECT count(*) AS n FROM prc_transfer_fee_rule")[0].n, 1, "không ghi mức mới");
});
