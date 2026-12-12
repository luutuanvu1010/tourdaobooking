// ADR-0267 bản một — NHÓM DỊCH VỤ và ĐẶC ĐIỂM DỊCH VỤ đã xoá qua ROUTE THẬT (khung tests/audit/harness.mjs): lọc khi đọc (rời danh sách, ô chọn), lịch sử giữ tên (Đ4), cửa ghi 410,
// từng mã «còn vướng» của hai loại, Đối tác kèm «Quyền xoá» bị từ chối, Khôi phục hiện lại mà vẫn tắt. Phần chung của lệnh Xoá / Khôi phục: src/thung-rac-ban-mot-lenh.test.ts.
// Tên, số ở đây là dữ liệu GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff, world } from "../../../tests/audit/harness.mjs";

const SUP = "0e267200-0000-4000-8000-000000000001"; // Quản trị hệ thống
const QT = "0e267200-0000-4000-8000-000000000002"; // Quản trị + Quyền xoá
const DT = "0e267200-0000-4000-8000-000000000003"; // Đối tác + Quyền xoá
const T = "2026-12-01T03:00:00.000Z";
const XA = "2099-12-31"; // ngày cuối còn xa: «chưa hết hạn» bất kể hôm nay
type Res = { status: number; text: string; json: any };

const NHOM = "NHOM_THU_XOA";
const NHOM2 = "NHOM_THU_KHAC";
const DAC = "a0e2672000001"; // mã theo mẫu của dac-diem-rules.ts (route kiểm mẫu trước khi đọc)
const GT = "v0e2672000001";
const DV = "TOUR_267";

function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: SUP, phone: "0907267201", name: "Chủ Thử", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: QT, phone: "0907267202", name: "Quản Trị Xoá", perms: ["ADMIN", "DATA_TRASH"] });
  const run = (sql: string, ...a: (string | number | null)[]) => w.sqlite.prepare(sql).run(...a);
  run("INSERT INTO ctl_group (code, name, sort_order, active, created_at, updated_at) VALUES (?, 'Nhóm thử xoá', 900, 1, ?, ?)", NHOM, T, T);
  run("INSERT INTO ctl_group (code, name, sort_order, active, created_at, updated_at) VALUES (?, 'Nhóm thử khác', 901, 1, ?, ?)", NHOM2, T, T);
  run("INSERT INTO ctl_attribute (code, name, sort_order, active, created_at, updated_at) VALUES (?, 'Đặc điểm thử', 10, 1, ?, ?)", DAC, T, T);
  run("INSERT INTO ctl_attribute_value (code, attribute_code, name, sort_order, active, created_at, updated_at) VALUES (?, ?, 'Giá trị thử', 10, 1, ?, ?)", GT, DAC, T, T);
  run("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES (?, 'Tour thử', 'perPax', 500000, 1, ?, ?)", DV, T, T);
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
const maNhomTrong = (ds: { code: string }[]) => ds.map((g) => g.code);
const capNhatNhom = (w: W, code: string) => w.q("SELECT updated_at FROM ctl_group WHERE code = ?", code)[0].updated_at as string;

test("nhóm trống: Xoá 200 → rời danh sách nhóm, ô chọn nhóm của màn Đặc điểm, Quản lý bán; lịch sử nhóm của dịch vụ từng thuộc nhóm vẫn hiện tên", async () => {
  const { w, run } = setup();
  // Dịch vụ từng ở nhóm (lần gán 1), rồi chuyển sang nhóm khác (lần gán 2) — nhóm trống, xoá được.
  run("INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, updated_at) VALUES ('sg-1', ?, ?, 1, ?, ?, ?)", DV, NHOM, T, T, T);
  run("INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, updated_at) VALUES ('sg-2', ?, ?, 2, ?, ?, ?)", DV, NHOM2, T, T, T);
  assert.ok(maNhomTrong((await ok(goi(w, QT, "GET", "/api/catalog/groups"), 200, "trước xoá")).json.groups).includes(NHOM));
  await ok(goi(w, QT, "POST", `/api/catalog/groups/${NHOM}/xoa`, { lyDo: "Lập nhầm" }), 200, "xoá nhóm");
  const nhoms = maNhomTrong((await ok(goi(w, QT, "GET", "/api/catalog/groups"), 200, "danh sách nhóm")).json.groups);
  assert.ok(!nhoms.includes(NHOM) && nhoms.includes(NHOM2), "nhóm đã xoá rời danh sách nhóm");
  assert.ok(!maNhomTrong((await ok(goi(w, QT, "GET", "/api/catalog/admin"), 200, "màn Dịch vụ & giá")).json.groups).includes(NHOM));
  assert.ok(!maNhomTrong((await ok(goi(w, QT, "GET", "/api/catalog/dac-diem"), 200, "màn Đặc điểm")).json.nhom).includes(NHOM));
  assert.ok(!maNhomTrong((await ok(goi(w, QT, "GET", "/api/catalog/quan-ly-ban"), 200, "Quản lý bán")).json.nhom).includes(NHOM));
  const lichSu = (await ok(goi(w, QT, "GET", `/api/catalog/${DV}/group-history`), 200, "lịch sử nhóm")).json.items as { nhom: string | null }[];
  assert.deepEqual(lichSu.map((r) => r.nhom), ["Nhóm thử khác", "Nhóm thử xoá"], "lịch sử giữ tên nhóm đã xoá (ADR-0267 Đ4)");
});

test("nhóm đã xoá: sửa 410; gán dịch vụ vào 410; gắn đặc điểm theo nhóm 410; tạo giá mùa vụ, chính sách giá, ngừng bán theo ngày, Vé do ai phát, Có vé theo nhóm 410; không ghi gì", async () => {
  const { w } = setup();
  await ok(goi(w, QT, "POST", `/api/catalog/groups/${NHOM}/xoa`, {}), 200, "xoá nhóm");
  const dem = () => w.q(`SELECT (SELECT count(*) FROM ctl_service_group) + (SELECT count(*) FROM ctl_seasonal_price) + (SELECT count(*) FROM ctl_price_policy)
    + (SELECT count(*) FROM ctl_sales_pause) + (SELECT count(*) FROM ctl_attribute_assignment) AS n`)[0].n as number;
  const truoc = dem();
  const goi410 = async (as: string, method: string, duong: string, body: unknown, viec: string) => assert.equal(ma(await ok(goi(w, as, method, duong, body), 410, viec)), "da_xoa", viec);
  await goi410(QT, "PATCH", `/api/catalog/groups/${NHOM}`, { name: "Đổi tên", expectedUpdatedAt: capNhatNhom(w, NHOM) }, "sửa nhóm");
  await goi410(QT, "PUT", "/api/catalog/group-assignments", { codes: [DV], groupCode: NHOM }, "gán vào nhóm đã xoá");
  await goi410(QT, "PUT", `/api/catalog/groups/${NHOM}/dac-diem/${DAC}`, { giaTri: GT, dangThay: null }, "gắn đặc điểm theo nhóm");
  await goi410(SUP, "POST", "/api/catalog/gia-mua-vu", { phamVi: "GROUP", ma: NHOM, tuNgay: "2099-01-01", denNgay: XA, phanTram: 10, soTien: 0 }, "giá mùa vụ theo nhóm");
  await goi410(SUP, "POST", "/api/catalog/chinh-sach-gia", { nhom: NHOM, tuNgay: "2099-01-01", denNgay: XA, dong: [{ ma: DV, gia: { adult: 400000 } }] }, "chính sách giá");
  await goi410(SUP, "POST", "/api/catalog/ngung-ban-ngay", { phamVi: "GROUP", ma: NHOM, tuNgay: "2099-01-01", denNgay: XA }, "ngừng bán theo ngày");
  await goi410(SUP, "POST", "/api/catalog/nguon-ve", { nhom: NHOM, nguon: "TOUR_DAO" }, "Vé do ai phát theo nhóm");
  await goi410(SUP, "POST", "/api/catalog/co-ve", { pham: "GROUP", ma: NHOM, coVe: true }, "Có vé theo nhóm");
  assert.equal(dem(), truoc, "không ghi dòng nào");
  // Nhóm còn dùng: cùng lệnh không bị cổng chặn (đối chứng).
  await ok(goi(w, QT, "PATCH", `/api/catalog/groups/${NHOM2}`, { name: "Nhóm khác đổi tên", expectedUpdatedAt: capNhatNhom(w, NHOM2) }), 200, "sửa nhóm còn dùng");
});

test("Xoá nhóm còn vướng ⇒ 409 con_vuong: giá (chính sách giá / giá mùa vụ / ngừng bán chưa hết hạn) nhom_gia; mức hoa hồng nhom_hoa_hong; luật bán nhom_luat_ban; gán đặc điểm nhom_dac_diem", async () => {
  const { w, run } = setup();
  const vaiDoiTac = w.q("SELECT code FROM pty_role_type WHERE is_partner_label = 1 AND active = 1 ORDER BY code LIMIT 1")[0].code as string;
  run("INSERT INTO ctl_sales_pause (id, scope, group_code, from_date, to_date, created_at, updated_at) VALUES ('sp-1', 'GROUP', ?, '2099-01-01', ?, ?, ?)", NHOM, XA, T, T);
  run("INSERT INTO prc_commission_rule (id, target_role_code, scope, group_code, kind, rate_bp, valid_from_date, created_at, updated_at) VALUES ('hh-1', ?, 'GROUP', ?, 'RATE', 500, '2026-01-01', ?, ?)", vaiDoiTac, NHOM, T, T);
  run("INSERT INTO prc_sales_block (id, role_type_code, scope, group_code, valid_from_date, created_at, updated_at) VALUES ('lb-1', ?, 'GROUP', ?, '2026-01-01', ?, ?)", vaiDoiTac, NHOM, T, T);
  run("INSERT INTO ctl_attribute_assignment (id, group_code, attribute_code, value_code, valid_from_at, created_at, updated_at) VALUES ('ga-1', ?, ?, ?, ?, ?, ?)", NHOM, DAC, GT, T, T, T);
  const r = await ok(goi(w, QT, "POST", `/api/catalog/groups/${NHOM}/xoa`, {}), 409, "còn vướng");
  assert.equal(ma(r), "con_vuong");
  const cac = (r.json.vuong as { ma: string }[]).map((v) => v.ma);
  for (const m of ["nhom_gia", "nhom_hoa_hong", "nhom_luat_ban", "nhom_dac_diem"]) assert.ok(cac.includes(m), `thiếu ${m}: ${r.text}`);
  assert.equal(w.q("SELECT count(*) AS n FROM ctl_group_trash")[0].n, 0);
});

test("Xoá nhóm còn dịch vụ ĐÃ XOÁ ⇒ 409 có nhom_con_dich_vu và nhom_dich_vu_da_xoa, câu có «Trong đó»", async () => {
  const { w, run } = setup();
  run("INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, updated_at) VALUES ('sg-1', ?, ?, 1, ?, ?, ?)", DV, NHOM, T, T, T);
  await ok(goi(w, SUP, "POST", `/api/catalog/${DV}/xoa`, { lyDo: "Thử" }), 200, "xoá dịch vụ");
  const r = await ok(goi(w, QT, "POST", `/api/catalog/groups/${NHOM}/xoa`, {}), 409, "nhóm còn dịch vụ đã xoá");
  const vuong = r.json.vuong as { ma: string; cau: string }[];
  assert.ok(vuong.some((v) => v.ma === "nhom_con_dich_vu") && vuong.some((v) => v.ma === "nhom_dich_vu_da_xoa"), r.text);
  assert.match(r.text, /Trong đó/);
});

test("Xoá đặc điểm còn luật bán hiệu lực ⇒ 409 ddv_luat_ban", async () => {
  const { w, run } = setup();
  const vaiDoiTac = w.q("SELECT code FROM pty_role_type WHERE is_partner_label = 1 AND active = 1 ORDER BY code LIMIT 1")[0].code as string;
  run("INSERT INTO prc_sales_block (id, role_type_code, scope, attribute_code, value_code, valid_from_date, created_at, updated_at) VALUES ('lb-2', ?, 'ATTRIBUTE', ?, ?, '2026-01-01', ?, ?)", vaiDoiTac, DAC, GT, T, T);
  const r = await ok(goi(w, QT, "POST", `/api/catalog/dac-diem/${DAC}/xoa`, {}), 409, "còn luật bán");
  assert.ok((r.json.vuong as { ma: string }[]).some((v) => v.ma === "ddv_luat_ban"), r.text);
});

test("đặc điểm đã xoá: đặc điểm và giá trị rời màn Đặc điểm (cả số «chưa khai»); sửa đặc điểm, sửa giá trị, thêm giá trị, gắn cho dịch vụ 410; Khôi phục hiện lại, vẫn tắt", async () => {
  const { w } = setup();
  const coDacDiem = async () => ((await ok(goi(w, QT, "GET", "/api/catalog/dac-diem"), 200, "màn Đặc điểm")).json.dacDiem as { code: string; giaTri: { code: string }[] }[]).find((a) => a.code === DAC);
  assert.ok(await coDacDiem(), "trước xoá có đặc điểm");
  const chuaKhaiTruoc = (await ok(goi(w, QT, "GET", "/api/catalog/dac-diem/dem-chua-khai"), 200, "chưa khai")).json.soChuaKhai as number;
  assert.ok(chuaKhaiTruoc > 0, "dịch vụ đang bán chưa khai đặc điểm thử");
  await ok(goi(w, QT, "POST", `/api/catalog/dac-diem/${DAC}/xoa`, { lyDo: "Lập nhầm" }), 200, "xoá đặc điểm");
  assert.equal(await coDacDiem(), undefined, "đặc điểm đã xoá rời màn");
  assert.equal((await ok(goi(w, QT, "GET", "/api/catalog/dac-diem/dem-chua-khai"), 200, "chưa khai sau xoá")).json.soChuaKhai, 0);
  const capNhat = (bang: string, code: string) => w.q(`SELECT updated_at FROM ${bang} WHERE code = ?`, code)[0].updated_at as string;
  const goi410 = async (method: string, duong: string, body: unknown, viec: string) => assert.equal(ma(await ok(goi(w, QT, method, duong, body), 410, viec)), "da_xoa", viec);
  await goi410("PATCH", `/api/catalog/dac-diem/${DAC}`, { ten: "Đổi tên", expectedUpdatedAt: capNhat("ctl_attribute", DAC) }, "sửa đặc điểm");
  await goi410("PATCH", `/api/catalog/dac-diem/gia-tri/${GT}`, { ten: "Đổi tên", expectedUpdatedAt: capNhat("ctl_attribute_value", GT) }, "sửa giá trị");
  await goi410("POST", `/api/catalog/dac-diem/${DAC}/gia-tri`, { ten: "Giá trị mới" }, "thêm giá trị");
  await goi410("PUT", `/api/catalog/${DV}/dac-diem/${DAC}`, { giaTri: null, dangThay: null }, "gắn cho một dịch vụ");
  await goi410("PUT", `/api/catalog/groups/${NHOM}/dac-diem/${DAC}`, { giaTri: null, dangThay: null }, "gắn theo nhóm");
  assert.equal(w.q("SELECT count(*) AS n FROM ctl_attribute_value WHERE attribute_code = ?", DAC)[0].n, 1, "không thêm giá trị");
  await ok(goi(w, SUP, "POST", `/api/catalog/dac-diem/${DAC}/khoi-phuc`, { lyDo: "Xoá nhầm" }), 200, "khôi phục");
  const lai = await coDacDiem();
  assert.ok(lai && lai.giaTri.some((v) => v.code === GT), "khôi phục: đặc điểm và giá trị hiện lại");
  assert.equal(w.q("SELECT active FROM ctl_attribute WHERE code = ?", DAC)[0].active, 0, "khôi phục không tự bật lại");
});

test("tài khoản giữ quyền Đối tác kèm «Quyền xoá» gọi Xoá đặc điểm, Xoá nhóm ⇒ 403; không ghi gì", async () => {
  const { w } = setup();
  seedStaff(w.sqlite, { id: DT, phone: "0907267203", name: "Đối Tác Xoá", perms: ["PARTNER", "DATA_TRASH"] });
  assert.equal((await goi(w, DT, "POST", `/api/catalog/dac-diem/${DAC}/xoa`, {})).status, 403);
  assert.equal((await goi(w, DT, "POST", `/api/catalog/groups/${NHOM}/xoa`, {})).status, 403);
  assert.equal(w.q("SELECT (SELECT count(*) FROM ctl_attribute_trash) + (SELECT count(*) FROM ctl_group_trash) AS n")[0].n, 0);
});
