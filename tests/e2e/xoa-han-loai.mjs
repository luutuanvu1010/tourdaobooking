// «XOÁ HẲN» TỪNG LOẠI (ADR-0291) trên API THẬT (wrangler dev, D1 local tạm — workerd). Từng bảng, từng chỗ chặn đã thử ở src/xoa-han-loai.test.ts (khung thử SQLite); ở đây giữ điều chỉ D1 thật
// trả lời được: lô của CẢ 16 loại chạy trọn dưới giới hạn của D1 (độ sâu biểu thức, số cột, câu trong trigger), và kiểm dữ liệu R-XH-1, R-XH-2 biên dịch được trên D1 rồi ra 0.
import assert from "node:assert/strict";
import { ACCOUNTS, call, login, randomPhone, session, sql, sqlRows, vnDate } from "./lib.mjs";
import { CHECKS, demViPham } from "../../scripts/audit-checks.mjs";

const SUPER = await session(ACCOUNTS.superAdmin), ADMIN = await session(ACCOUNTS.admin), SALES = await session(ACCOUNTS.salesA);
const so = String(Date.now()).slice(-6), CHU = so.replace(/\d/g, (d) => "ABCDEGHKLM"[d]), uuid = () => crypto.randomUUID();
const AT = "2026-01-02T03:04:05.000Z", TAO = `'${AT}', '${AT}'`;
const hinh = (r) => `${r.status} ${JSON.stringify(r.body)}`;
const [{ party_id: CTY }] = await sqlRows("SELECT party_id FROM v_pty_owner_company");
const [{ id: SUPID }] = await sqlRows(`SELECT id FROM staff WHERE phone = '${ACCOUNTS.superAdmin.phone}'`);
const vao = (bang, cot, ma) => sql(`INSERT INTO ${bang} (id, ${cot}, deleted_at, deleted_by, reason, ${bang === "pty_party_trash" ? "nguon, " : ""}created_at, updated_at) VALUES ('${uuid()}', '${ma}', '${AT}', '${SUPID}', 'Thử', ${bang === "pty_party_trash" ? "'HO_SO', " : ""}${TAO})`);

// ---- Dựng một bản ghi đang ở «Dữ liệu đã xoá» cho mỗi loại ----
const HS = uuid(), TC = uuid(), XE = uuid(), XE2 = uuid(), M = { dich_vu: `XH${CHU}`, nhom_dich_vu: `XH_N_${CHU}`, dac_diem: `XH_D_${CHU}`, muc: uuid(), cap: `XH_C_${CHU}`, loai_doi_tac: `XH_V_${CHU}`, ho_so: uuid(), giay_to_nguoi: uuid(), giay_to_to_chuc: uuid(),
  phieu_dang_ky: `DK_${CHU}AB`, xe: XE, giay_to_xe: uuid(), dia_diem: uuid(), khu_vuc: `XH_K_${CHU}`, diem_den: `DD_${CHU}AB`, chuyen_xe: uuid() };
await sql(`INSERT INTO catalog_item (code, name, unit, price_adult, first_seen_at, updated_at) VALUES ('${M.dich_vu}', 'Dịch vụ xoá hẳn', 'Khách', 100000, ${TAO})`);
await sql(`INSERT INTO catalog_override (code, hidden, updated_at, updated_by) VALUES ('${M.dich_vu}', 1, '${AT}', '${SUPID}')`);
await vao("ctl_service_trash", "catalog_code", M.dich_vu);
await sql(`INSERT INTO ctl_group (code, name, sort_order, active, created_at, updated_at) VALUES ('${M.nhom_dich_vu}', 'Nhóm xoá hẳn ${CHU}', 1, 0, ${TAO})`);
await vao("ctl_group_trash", "group_code", M.nhom_dich_vu);
await sql(`INSERT INTO ctl_attribute (code, name, sort_order, active, created_at, updated_at) VALUES ('${M.dac_diem}', 'Đặc điểm ${CHU}', 1, 0, ${TAO})`);
await vao("ctl_attribute_trash", "attribute_code", M.dac_diem);
await sql(`INSERT INTO prc_commission_rule (id, target_role_code, scope, kind, rate_bp, valid_from_date, valid_to_date, created_at, updated_at) VALUES ('${M.muc}', 'TRAVEL_AGENCY', 'ALL', 'RATE', 500, '2020-01-01', '2020-01-02', ${TAO})`);
await vao("prc_commission_rule_trash", "rule_id", M.muc);
await sql(`INSERT INTO prc_rate_tier (code, name, name_key, active, created_at, updated_at) VALUES ('${M.cap}', 'Cấp ${CHU}', 'cap-${CHU}', 0, ${TAO})`);
await vao("prc_rate_tier_trash", "tier_code", M.cap);
await sql(`INSERT INTO pty_role_type (code, name, active, role_group, is_partner_label, created_at, updated_at) VALUES ('${M.loai_doi_tac}', 'Vai ${CHU}', 0, 'OTHER', 1, ${TAO})`);
await sql(`INSERT INTO prc_beneficiary_role (role_type_code, active, created_at, updated_at) VALUES ('${M.loai_doi_tac}', 0, ${TAO})`);
await vao("pty_role_type_trash", "role_type_code", M.loai_doi_tac);
for (const [id, loai, ten] of [[M.ho_so, "PERSON", "Khách Xoá Hẳn"], [HS, "PERSON", "Người Có Giấy"], [TC, "ORGANIZATION", "Tổ Chức Có Giấy"]]) {
  await sql(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('${id}', '${loai}', '${ten}', 1, ${TAO})`);
  await sql(loai === "PERSON" ? `INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES ('${id}', '${ten}', ${TAO})` : `INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES ('${id}', ${TAO})`);
}
await sql(`INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, created_at, updated_at) VALUES ('${uuid()}', '${M.ho_so}', 'PHONE', '0909${so}', '0909${so}', 1, '2026-01-01', ${TAO})`);
await vao("pty_party_trash", "party_id", M.ho_so);
await sql(`INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, issued_place, voided_at, created_at, updated_at) VALUES ('${M.giay_to_nguoi}', '${HS}', 'CCCD', '079200${so}', '079200${so}', 'Nơi cấp giả', '${AT}', ${TAO})`);
await vao("pty_person_document_trash", "person_document_id", M.giay_to_nguoi);
await sql(`INSERT INTO pty_organization_document (id, party_id, document_type_code, document_number, number_key, voided_at, created_at, updated_at) VALUES ('${M.giay_to_to_chuc}', '${TC}', 'GPKD', '4200${so}', '4200${so}', '${AT}', ${TAO})`);
await vao("pty_organization_document_trash", "organization_document_id", M.giay_to_to_chuc);
await sql(`INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES ('${M.phieu_dang_ky}', 'PERSON', 'DANG_DIEN', 'TRAVEL_AGENCY', ${TAO})`);
await sql(`UPDATE dk_registration SET status = 'HET_HAN' WHERE id = '${M.phieu_dang_ky}'`);
await vao("dk_registration_trash", "registration_id", M.phieu_dang_ky);
for (const [i, id] of [XE, XE2].entries()) await sql(`INSERT INTO vc_vehicle (id, plate_number, plate_key, name, passenger_capacity, owner_party_id, status, valid_from_date, created_at, updated_at) VALUES ('${id}', '79X${i}${so}', '79X${i}${so}', 'Xe thử', 15, '${CTY}', 'active', '2026-01-01', ${TAO})`);
await sql(`INSERT INTO vc_vehicle_document (id, vehicle_id, document_type_code, document_number, voided_at, created_at, updated_at) VALUES ('${M.giay_to_xe}', '${XE2}', 'INSPECTION', 'SO-GIA', '${AT}', ${TAO})`);
await vao("vc_vehicle_document_trash", "vehicle_document_id", M.giay_to_xe);
const NGAY = "2031-01-02", BD = Date.parse(`${NGAY}T02:00:00Z`);
await sql(`INSERT INTO vc_trip (id, code, vehicle_id, carrier_party_id, service_date, planned_start_ms, planned_end_ms, earliest_start_ms, rest_minutes_snapshot, last_cmd_id, created_at, updated_at) VALUES ('${M.chuyen_xe}', 'XH${so}', '${XE2}', '${CTY}', '${NGAY}', ${BD}, ${BD + 3600000}, ${BD}, 0, '${uuid()}', ${TAO})`);
await sql(`UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'HUY_KHAC', version = 2 WHERE id = '${M.chuyen_xe}'`);
await vao("vc_trip_trash", "trip_id", M.chuyen_xe);
await sql(`UPDATE vc_vehicle SET status = 'retired', valid_to_date = '2026-01-03' WHERE id = '${XE}'`);
await vao("vc_vehicle_trash", "vehicle_id", XE);
const [{ code: LOAI_DD }] = await sqlRows("SELECT min(code) AS code FROM loc_location_type");
await sql(`INSERT INTO loc_location (id, code, name, location_type_code, address, active, created_at, updated_at) VALUES ('${M.dia_diem}', 'XH_${CHU}', 'Địa điểm ${CHU}', '${LOAI_DD}', 'Địa chỉ giả', 0, ${TAO})`);
await vao("loc_location_trash", "location_id", M.dia_diem);
await sql(`INSERT INTO loc_zone (code, name, active, created_at, updated_at) VALUES ('${M.khu_vuc}', 'Khu vực ${CHU}', 0, ${TAO})`);
await vao("loc_zone_trash", "zone_code", M.khu_vuc);
await sql(`INSERT INTO loc_destination (code, name, active, created_at, updated_at) VALUES ('${M.diem_den}', 'Điểm đến ${CHU}', 0, ${TAO})`);
await vao("loc_destination_trash", "destination_code", M.diem_den);

const xoaHan = (ghe, loai, ma, pin, them = {}) => call(ghe, "POST", "/api/xoa-han", { loai, ma, lyDo: "Dọn thử", pin, xacNhanChungTu: true, ...them });
let r = await xoaHan(SALES, "dich_vu", [M.dich_vu], ACCOUNTS.salesA.pin);
assert.equal(r.status, 403, hinh(r));
r = await xoaHan(SUPER, "dich_vu", [M.dich_vu], "000000");
assert.equal(r.status, 401, hinh(r));
// Một chuyến còn đó trỏ tới xe ⇒ xe đó bị từ chối, nêu lý do.
r = await call(SUPER, "POST", "/api/xoa-han/xem-truoc", { loai: "ho_so", ma: [CTY] });
assert.deepEqual(r.body.muc, [], "hồ sơ chưa «Xoá» thì không có trong xem trước");
console.log("✓ Bán hàng 403; sai PIN 401; mục chưa «Xoá» không xoá hẳn được");

for (const [i, [loai, ma]] of Object.entries(M).entries()) {
  const [ghe, tk] = i % 2 ? [ADMIN, ACCOUNTS.admin] : [SUPER, ACCOUNTS.superAdmin];
  r = await call(ghe, "POST", "/api/xoa-han/xem-truoc", { loai, ma: [ma] });
  assert.equal(r.body.muc?.[0]?.vuong, null, `${loai}: ${hinh(r)}`);
  r = await xoaHan(ghe, loai, [ma], tk.pin);
  assert.deepEqual(r.body.daXoa, [ma], `${loai}: ${hinh(r)}`);
}
console.log(`✓ Xoá hẳn trọn ${Object.keys(M).length} loại trên D1 thật, Toàn quyền và Quản trị xen kẽ`);
r = await call(SUPER, "POST", `/api/catalog/${M.dich_vu}/khoi-phuc`, { lyDo: "Lấy lại" });
assert.notEqual(r.status, 200, `đã xoá hẳn thì không khôi phục: ${hinh(r)}`);
for (const [duong, ma] of [["/api/catalog/thung-rac", M.dich_vu], ["/api/parties/thung-rac", M.ho_so], ["/api/pricing/thung-rac", M.muc], ["/api/van-chuyen/thung-rac", M.chuyen_xe], ["/api/locations/thung-rac", M.dia_diem], ["/api/dang-ky/thung-rac", M.phieu_dang_ky]]) {
  r = await call(SUPER, "GET", duong);
  assert.equal(r.status, 200, hinh(r));
  assert.ok(!JSON.stringify(r.body).includes(ma), `${duong} còn hiện mục đã xoá hẳn`);
}
// ---- Hồ sơ của người có tài khoản (Hiến chương 4.5 mới): đi trọn đường thật — tạo, đăng nhập, ngưng, «Xoá», «Xoá hẳn» ----
const taoNguoi = async (ten) => {
  const x = await call(SUPER, "POST", "/api/staff", { taoHoSoMoi: true, fullName: `${ten} ${CHU}`, phone: randomPhone(), roles: ["DRIVER_INTERNAL"] });
  assert.equal(x.status, 201, hinh(x));
  await login(x.body.staff.phone, x.body.pin);
  const [{ party_id: hs }] = await sqlRows(`SELECT party_id FROM staff WHERE id = '${x.body.staff.id}'`);
  return { nv: x.body.staff, hs };
};
const xoaTk = async (id) => { const x = await call(SUPER, "POST", `/api/staff/${id}/xoa`, { lyDo: "Tài khoản thử" }); assert.equal(x.status, 200, `xoá tài khoản: ${hinh(x)}`); };
// (a) còn vai, còn quyền mở ⇒ từ chối, lô không tự đóng.
const cu = await taoNguoi("Nhân Viên Còn Vai");
r = await xoaHan(SUPER, "ho_so", [cu.hs], ACCOUNTS.superAdmin.pin);
assert.deepEqual(r.body.daXoa, [], `tài khoản còn hoạt động: ${hinh(r)}`);
await xoaTk(cu.nv.id);
r = await xoaHan(SUPER, "ho_so", [cu.hs], ACCOUNTS.superAdmin.pin);
assert.match(r.body.boQua?.[0]?.lyDo ?? "", /còn 1 vai trò đang mở.*còn 1 quyền đang mở/, hinh(r));
// Đóng hết vai và quyền: hôm nay chưa có lệnh nào của Nền tảng làm việc này (ADR-0291 «Làm rõ khi thi công» mục 3) ⇒ đóng bằng SQL để thử phần còn lại trên D1.
const { nv, hs: hsNv } = await taoNguoi("Nhân Viên Xoá Hẳn");
await sql(`UPDATE pty_party_role SET valid_to_date = '${vnDate(0)}' WHERE party_id = '${hsNv}'`);
await sql(`UPDATE stf_permission SET valid_to_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE staff_id = '${nv.id}'`);
await xoaTk(nv.id);
r = await call(SUPER, "POST", "/api/xoa-han/xem-truoc", { loai: "ho_so", ma: [hsNv] });
assert.deepEqual([r.body.muc?.[0]?.vuong, r.body.muc?.[0]?.matTenNhatKy], [null, true], hinh(r));
r = await xoaHan(SUPER, "ho_so", [hsNv], ACCOUNTS.superAdmin.pin);
assert.deepEqual(r.body.daXoa, [hsNv], hinh(r));
const [tk] = await sqlRows(`SELECT s.phone, s.active, l.label, (SELECT count(*) FROM aut_session x WHERE x.staff_id = s.id) + (SELECT count(*) FROM stf_permission q WHERE q.staff_id = s.id) AS con, (SELECT count(*) FROM audit_log a WHERE a.staff_id = s.id OR a.target_id = s.id) AS nk FROM staff s JOIN v_stf_staff_label l ON l.id = s.id WHERE s.id = '${nv.id}'`);
assert.deepEqual([tk.phone, tk.active, tk.label, tk.con], [`xoa-han-${nv.id}`, 0, "Người dùng đã xoá", 0]);
assert.ok(tk.nk > 0, "nhật ký còn nguyên");
r = await call(SUPER, "GET", "/api/staff/thung-rac");
assert.ok(!JSON.stringify(r.body).includes(nv.id), "khối Tài khoản còn hiện người đã xoá hẳn");
r = await call(SUPER, "GET", "/api/staff");
assert.ok(!JSON.stringify(r.body).includes(nv.id), "Quản lý tài khoản còn hiện người đã xoá hẳn");
console.log("✓ người có tài khoản: còn hoạt động, còn vai hay quyền mở thì từ chối; đã đóng hết và đã «Xoá» thì xoá hẳn được, đăng nhập mất sạch, nhật ký giữ mã và hiện «Người dùng đã xoá»");
for (const c of CHECKS.filter((x) => x.code.startsWith("R-XH-"))) assert.equal(demViPham(c, await sqlRows(c.sql.replace(/\s+/g, " ").trim())), 0, c.code);
const [n] = await sqlRows(`SELECT count(*) AS n FROM aud_purge_log WHERE code IN (${Object.values(M).map((x) => `'${x}'`).join(", ")})`);
assert.equal(Number(n.n), Object.keys(M).length);
console.log("✓ rời mọi khối «Dữ liệu đã xoá», không khôi phục được; sổ xoá đủ dòng; R-XH-1, R-XH-2 = 0 trên D1");
