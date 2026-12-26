// «XOÁ» VÀ «KHÔI PHỤC» CHUYẾN XE, ĐIỂM ĐẾN, KHU VỰC ĐỊA ĐIỂM, NHÓM DỊCH VỤ, ĐẶC ĐIỂM DỊCH VỤ (ADR-0267 bản một, migration 0237) trên API THẬT (wrangler dev, D1 local tạm — workerd).
// Ca chi tiết từng nhánh ở các bài khung thử src/thung-rac-ban-mot-lenh.test.ts, src/modules/van-chuyen/thung-rac-chuyen.test.ts, src/modules/locations/thung-rac-diem-den-khu-vuc.test.ts,
// src/modules/catalog/thung-rac-nhom-dac-diem.test.ts; kịch bản này giữ các ca PHẢI chạy trên D1 thật, theo tiêu chí nghiệm thu của ADR:
//   (1) chuyến xe (tiêu chí 1, 5, 7): chuyến chưa huỷ ⇒ 409 chua_tat; Kế toán có «Quyền xoá» ⇒ 403; huỷ chuyến rồi xoá ⇒ rời lịch điều phối, mở thẳng 410 (Quản trị hệ thống vẫn mở
//       được), lệnh ghi vào chuyến ⇒ 410; khôi phục ⇒ chuyến về đúng trạng thái đã huỷ;
//   (2) khu vực (tiêu chí 2): còn địa điểm ⇒ 409 con_vuong; chuyển địa điểm đi rồi xoá ⇒ rời danh sách khu vực; sửa ⇒ 410; khôi phục ⇒ vẫn ngưng;
//   (3) nhóm dịch vụ (tiêu chí 2): nhóm trống ⇒ xoá được, rời danh sách nhóm; sửa ⇒ 410; khôi phục ⇒ vẫn tắt;
//   (4) đặc điểm dịch vụ: xoá ⇒ rời danh sách đặc điểm cùng các giá trị; sửa ⇒ 410;
//   (5) điểm đến: Quản trị có «Quyền xoá» ⇒ 403 ngoai_pham_vi (ô sửa điểm đến chỉ Quản trị hệ thống giữ); Quản trị hệ thống xoá ⇒ rời danh sách; sửa ⇒ 410; khôi phục ⇒ vẫn tắt;
//   (6) «Dữ liệu đã xoá» (tiêu chí 6): từng khối có tên, người xoá, lý do; Quản trị đọc được (ADR-0291), không khôi phục được;
//   cuối: bốn kiểm R-VH-XOA-5…8 của scripts/audit-checks.mjs trên D1 của nhóm = 0. ĐỂ LẠI ở «Dữ liệu đã xoá» MỘT đặc điểm dịch vụ để audit-invariants cuối phần chạy luật trên dữ liệu thật.
// Dữ liệu riêng (SĐT ngẫu nhiên, biển số / mã / tên theo Date.now()); chuyến chạy NGÀY MAI. Tên, số là GIẢ.
import assert from "node:assert/strict";
import { ACCOUNTS, call, gieoTaiKhoanLai, login, randomPhone, session, sql, sqlRows, vnDate } from "./lib.mjs";
import { CHECKS, demViPham } from "../../scripts/audit-checks.mjs";
import { CAU_NGOAI_PHAM_VI_THEO_LOAI } from "../../src/shared/quyen-xoa.ts";
import { CAU_CHUYEN_CHUA_HUY } from "../../src/shared/thung-rac-cau-hinh.ts";

const SUPER = await session(ACCOUNTS.superAdmin);
const ADMIN = await session(ACCOUNTS.admin);
const SALES = await session(ACCOUNTS.salesA);
const duoi = String(Date.now()).slice(-6);
const CHU = duoi.replace(/\d/g, (d) => "ABCDEGHKLM"[d]);
const QTX = await gieoTaiKhoanLai(`Quản Trị Xoá Bản Một ${CHU}`, ["ADMIN", "DATA_TRASH"]);
const KTX = await gieoTaiKhoanLai(`Kế Toán Xoá Bản Một ${CHU}`, ["ACCOUNTING", "DATA_TRASH"]);
const D = vnDate(1);
const uuid = () => crypto.randomUUID();
const LY_DO_KP = { lyDo: "Xoá nhầm, lấy lại" };
const hinh = (r) => `${r.status} ${JSON.stringify(r.body)}`;
const dung = (r, ma, viec) => {
  assert.equal(r.status, ma, `${viec}: ${hinh(r)}`);
  return r.body;
};
const maLoi = (r) => r.body?.error?.code;
const daXoa410 = (r, viec) => {
  dung(r, 410, viec);
  assert.equal(maLoi(r), "da_xoa", viec);
};
const MA_KIEM = ["R-VH-XOA-5", "R-VH-XOA-6", "R-VH-XOA-7", "R-VH-XOA-8"];
async function kiemDuLieu(luc) {
  const ds = CHECKS.filter((c) => MA_KIEM.includes(c.code));
  assert.equal(ds.length, MA_KIEM.length, "đủ bốn kiểm");
  const [dong] = await sqlRows(`SELECT ${ds.map((c, i) => `(${c.sql}) AS k${i}`).join(", ")}`.replace(/\s+/g, " "));
  ds.forEach((c, i) => assert.equal(demViPham(c, [{ n: dong[`k${i}`] }]), 0, `${c.code} (${luc}): ${c.what}`));
}

// ---- (1) CHUYẾN XE -----------------------------------------------------------------------------------------------------------------------------------------------
let r = await call(SUPER, "POST", "/api/staff", { taoHoSoMoi: true, fullName: `Tài Xế Xoá Bản Một ${CHU}`, phone: randomPhone(), roles: ["DRIVER_INTERNAL"] });
dung(r, 201, "tạo tài khoản tài xế");
await login(r.body.staff.phone, r.body.pin);
const [{ party_id: txParty }] = await sqlRows(`SELECT party_id FROM staff WHERE id = '${r.body.staff.id}'`);
dung(await call(ADMIN, "POST", `/api/parties/${txParty}/documents`, { typeCode: "GPLX", number: `79${String(Date.now()).slice(-10)}`, classCode: "D1", expiryDate: vnDate(400) }), 201, "GPLX tài xế");
const XE = uuid();
const BIEN = `79M-${duoi.slice(0, 3)}.${duoi.slice(3)}`;
const [{ party_id: congTy }] = await sqlRows("SELECT party_id FROM v_pty_owner_company");
const AT = new Date().toISOString();
await sql(`INSERT INTO vc_vehicle (id, plate_number, plate_key, chassis_number, chassis_key, name, model_year, passenger_capacity, owner_party_id, status, valid_from_date, created_at, updated_at)
  VALUES ('${XE}', '${BIEN}', '79M${duoi}', 'E2EXBM${duoi}', 'E2EXBM${duoi}', 'Xe bản một E2E', 2021, 15, '${congTy}', 'active', '2026-09-01', '${AT}', '${AT}')`.replace(/\s+/g, " "));
for (const loai of ["INSPECTION", "TPL_INSURANCE"]) {
  await sql(`INSERT INTO vc_vehicle_document (id, vehicle_id, document_type_code, expiry_date, created_at, updated_at) VALUES ('${uuid()}', '${XE}', '${loai}', '${vnDate(400)}', '${AT}', '${AT}')`);
}
r = await call(SALES, "POST", "/api/van-chuyen/chuyen", { requestId: uuid(), xeId: XE, taiXePartyId: txParty, batDau: { ngay: D, gio: "09:30" }, ketThuc: { ngay: D, gio: "12:00" } });
const chuyen = dung(r, 201, "tạo chuyến").chuyen;
const XOA_CX = `/api/van-chuyen/chuyen/${chuyen.id}/xoa`;
r = await call(KTX.cookie, "POST", XOA_CX, { lyDo: "Thử" });
dung(r, 403, "Kế toán có «Quyền xoá» xoá chuyến");
assert.deepEqual([maLoi(r), r.body.error.message], ["ngoai_pham_vi", CAU_NGOAI_PHAM_VI_THEO_LOAI.chuyen_xe]);
r = await call(QTX.cookie, "POST", XOA_CX, {});
dung(r, 409, "xoá chuyến chưa huỷ");
assert.deepEqual([maLoi(r), r.body.error.message], ["chua_tat", CAU_CHUYEN_CHUA_HUY]);
assert.equal((await sqlRows(`SELECT status FROM vc_trip WHERE id = '${chuyen.id}'`))[0].status, "PLANNED", "máy chủ không tự huỷ chuyến");
console.log("✓ (1) chuyến chưa huỷ ⇒ 409 đúng câu, không tự huỷ; Kế toán có «Quyền xoá» ⇒ 403");
dung(await call(SALES, "POST", `/api/van-chuyen/chuyen/${chuyen.id}/huy`, { version: chuyen.version, requestId: uuid(), lyDo: "HUY_KHAC" }), 200, "huỷ chuyến");
const coTrongLich = async (ghe) => dung(await call(ghe, "GET", `/api/van-chuyen/lich?ngay=${D}`), 200, "lịch").chuyen.some((c) => c.id === chuyen.id);
assert.equal(await coTrongLich(SALES), true, "chuyến đã huỷ còn ở lịch trước khi xoá");
dung(await call(QTX.cookie, "POST", XOA_CX, { lyDo: "Lập nhầm ngày" }), 200, "xoá chuyến đã huỷ");
for (const [ten, ghe] of [["Bán hàng", SALES], ["Quản trị", ADMIN], ["Quản trị hệ thống", SUPER]]) assert.equal(await coTrongLich(ghe), false, `${ten}: chuyến đã xoá còn ở lịch`);
daXoa410(await call(ADMIN, "GET", `/api/van-chuyen/chuyen/${chuyen.id}`), "Quản trị mở thẳng chuyến đã xoá");
dung(await call(SUPER, "GET", `/api/van-chuyen/chuyen/${chuyen.id}`), 200, "Quản trị hệ thống mở thẳng chuyến đã xoá");
daXoa410(await call(SALES, "PUT", `/api/van-chuyen/chuyen/${chuyen.id}`, { version: chuyen.version + 1, requestId: uuid(), xeId: XE, taiXePartyId: txParty, batDau: { ngay: D, gio: "10:00" }, ketThuc: { ngay: D, gio: "12:00" } }), "sửa chuyến đã xoá");
let rac = dung(await call(SUPER, "GET", "/api/van-chuyen/thung-rac"), 200, "khối Chuyến xe");
const dongCx = rac.chuyen.find((x) => x.id === chuyen.id);
assert.ok(dongCx && dongCx.bienSo === BIEN && dongCx.ngayChay === D && dongCx.trangThai === "CANCELLED" && dongCx.lyDo === "Lập nhầm ngày" && dongCx.nguoiXoa, `khối «Chuyến xe»: ${JSON.stringify(rac.chuyen)}`);
assert.equal((await call(QTX.cookie, "GET", "/api/van-chuyen/thung-rac")).status, 200, "Quản trị đọc «Dữ liệu đã xoá» để «Xoá hẳn» (ADR-0291)");
assert.equal((await call(QTX.cookie, "POST", `/api/van-chuyen/chuyen/${chuyen.id}/khoi-phuc`, LY_DO_KP)).status, 403, "Quản trị không khôi phục được");
console.log("✓ (1) xoá chuyến đã huỷ: rời lịch của mọi vai, mở thẳng 410 (Quản trị hệ thống mở được), sửa 410, khối «Chuyến xe» có đủ thông tin");
dung(await call(SUPER, "POST", `/api/van-chuyen/chuyen/${chuyen.id}/khoi-phuc`, LY_DO_KP), 200, "khôi phục chuyến");
assert.equal(await coTrongLich(SALES), true, "khôi phục xong chuyến hiện lại ở lịch");
assert.equal(dung(await call(ADMIN, "GET", `/api/van-chuyen/chuyen/${chuyen.id}`), 200, "mở chuyến sau khôi phục").chuyen.trangThai, "CANCELLED", "chuyến về đúng trạng thái cũ");
console.log("✓ (1) khôi phục chuyến: hiện lại, vẫn là chuyến đã huỷ");

// ---- (2) KHU VỰC ĐỊA ĐIỂM ----------------------------------------------------------------------------------------------------------------------------------------
const KV = `KV_BM_${duoi}`;
dung(await call(ADMIN, "POST", "/api/location-zones", { code: KV, name: `Khu vực bản một ${CHU}`, sortOrder: 900 }), 201, "thêm khu vực");
r = await call(ADMIN, "POST", "/api/locations", { code: `DD_BM_${duoi}`, name: `Điểm bản một ${CHU}`, locationTypeCode: "HOTEL", sortOrder: 900 });
const ddMoi = dung(r, 201, "thêm địa điểm").location;
const thanSua = (x, them) => ({ name: x.name, locationTypeCode: x.locationTypeCode, address: x.address, sortOrder: x.sortOrder, active: x.active, expectedUpdatedAt: x.updatedAt, ...them });
const dd = dung(await call(ADMIN, "PUT", `/api/locations/${ddMoi.id}`, thanSua(ddMoi, { zoneCode: KV })), 200, "xếp địa điểm vào khu vực").location;
r = await call(QTX.cookie, "POST", `/api/location-zones/${KV}/xoa`, {});
dung(r, 409, "xoá khu vực còn địa điểm");
assert.deepEqual([maLoi(r), r.body.vuong.map((v) => v.ma)], ["con_vuong", ["kv_dia_diem"]]);
dung(await call(ADMIN, "PUT", `/api/locations/${dd.id}`, thanSua(dd, { active: false, quickPickOrder: null, zoneCode: null })), 200, "gỡ địa điểm khỏi khu vực, ngưng dùng");
dung(await call(QTX.cookie, "POST", `/api/location-zones/${KV}/xoa`, { lyDo: "Gộp khu vực" }), 200, "xoá khu vực trống");
const khuVuc = async (ghe) => dung(await call(ghe, "GET", "/api/locations"), 200, "địa điểm").zones;
for (const [ten, ghe] of [["Bán hàng", SALES], ["Quản trị", ADMIN], ["Quản trị hệ thống", SUPER]]) assert.ok(!(await khuVuc(ghe)).some((z) => z.code === KV), `${ten}: khu vực đã xoá còn trong danh sách`);
daXoa410(await call(ADMIN, "PUT", `/api/location-zones/${KV}`, { name: "Tên mới", sortOrder: 1, active: true, expectedUpdatedAt: AT }), "sửa khu vực đã xoá");
rac = dung(await call(SUPER, "GET", "/api/locations/thung-rac"), 200, "khối Khu vực");
assert.ok(rac.khuVuc.some((x) => x.ma === KV && x.lyDo === "Gộp khu vực" && x.nguoiXoa), `khối «Khu vực»: ${JSON.stringify(rac.khuVuc)}`);
dung(await call(SUPER, "POST", `/api/location-zones/${KV}/khoi-phuc`, LY_DO_KP), 200, "khôi phục khu vực");
const kvLai = (await khuVuc(ADMIN)).find((z) => z.code === KV);
assert.ok(kvLai && kvLai.active === false, `khu vực khôi phục hiện lại, vẫn ngưng: ${JSON.stringify(kvLai)}`);
console.log("✓ (2) khu vực: còn địa điểm 409; trống thì xoá được, rời danh sách, sửa 410; khôi phục vẫn ngưng");

// ---- (3) NHÓM DỊCH VỤ ---------------------------------------------------------------------------------------------------------------------------------------------
const nhom = dung(await call(ADMIN, "POST", "/api/catalog/groups", { name: `Nhóm bản một ${CHU}` }), 201, "thêm nhóm").group;
const XOA_NHOM = `/api/catalog/groups/${nhom.code}/xoa`;
r = await call(KTX.cookie, "POST", XOA_NHOM, {});
dung(r, 403, "Kế toán có «Quyền xoá» xoá nhóm");
assert.equal(r.body.error.message, CAU_NGOAI_PHAM_VI_THEO_LOAI.nhom_dich_vu);
dung(await call(QTX.cookie, "POST", XOA_NHOM, { lyDo: "Nhập nhầm" }), 200, "xoá nhóm trống (đang bật — lô tự tắt)");
const dsNhom = async () => dung(await call(ADMIN, "GET", "/api/catalog/groups"), 200, "danh sách nhóm").groups;
assert.ok(!(await dsNhom()).some((g) => g.code === nhom.code), "nhóm đã xoá còn trong danh sách nhóm");
daXoa410(await call(ADMIN, "PATCH", `/api/catalog/groups/${nhom.code}`, { name: "Tên mới", expectedUpdatedAt: nhom.updatedAt }), "sửa nhóm đã xoá");
rac = dung(await call(SUPER, "GET", "/api/catalog/thung-rac"), 200, "khối Nhóm dịch vụ");
assert.ok(rac.nhom.some((x) => x.ma === nhom.code && x.ten === nhom.name && x.lyDo === "Nhập nhầm"), `khối «Nhóm dịch vụ»: ${JSON.stringify(rac.nhom)}`);
dung(await call(SUPER, "POST", `/api/catalog/groups/${nhom.code}/khoi-phuc`, LY_DO_KP), 200, "khôi phục nhóm");
const nhomLai = (await dsNhom()).find((g) => g.code === nhom.code);
assert.ok(nhomLai && nhomLai.active === false, `nhóm khôi phục hiện lại, vẫn tắt: ${JSON.stringify(nhomLai)}`);
console.log("✓ (3) nhóm dịch vụ: xoá một bước (tự tắt), rời danh sách, sửa 410; Kế toán 403; khôi phục vẫn tắt");

// ---- (4) ĐẶC ĐIỂM DỊCH VỤ -----------------------------------------------------------------------------------------------------------------------------------------
dung(await call(ADMIN, "POST", "/api/catalog/dac-diem", { ten: `Đặc điểm bản một ${CHU}`, giaTri: [{ ten: "Có" }, { ten: "Không" }] }), 201, "thêm đặc điểm");
const dsDacDiem = async () => dung(await call(ADMIN, "GET", "/api/catalog/dac-diem"), 200, "danh sách đặc điểm").dacDiem;
const dac = (await dsDacDiem()).find((a) => a.ten === `Đặc điểm bản một ${CHU}`);
assert.ok(dac, "đặc điểm mới có trong danh sách");
dung(await call(QTX.cookie, "POST", `/api/catalog/dac-diem/${dac.code}/xoa`, { lyDo: "Không dùng nữa" }), 200, "xoá đặc điểm");
assert.ok(!(await dsDacDiem()).some((a) => a.code === dac.code), "đặc điểm đã xoá còn trong danh sách");
daXoa410(await call(ADMIN, "PATCH", `/api/catalog/dac-diem/${dac.code}`, { ten: "Tên mới", expectedUpdatedAt: dac.capNhatLuc }), "sửa đặc điểm đã xoá");
rac = dung(await call(SUPER, "GET", "/api/catalog/thung-rac"), 200, "khối Đặc điểm dịch vụ");
assert.ok(rac.dacDiem.some((x) => x.ma === dac.code && x.lyDo === "Không dùng nữa"), `khối «Đặc điểm dịch vụ»: ${JSON.stringify(rac.dacDiem)}`);
console.log("✓ (4) đặc điểm dịch vụ: xoá, rời danh sách, sửa 410; để lại ở «Dữ liệu đã xoá» cho bài soát cuối phần");

// ---- (5) ĐIỂM ĐẾN --------------------------------------------------------------------------------------------------------------------------------------------------
const diemDen = dung(await call(SUPER, "POST", "/api/diem-den", { ten: `Điểm đến bản một ${CHU}` }), 201, "thêm điểm đến").diemDen;
const XOA_DDEN = `/api/diem-den/${diemDen.ma}/xoa`;
r = await call(QTX.cookie, "POST", XOA_DDEN, {});
dung(r, 403, "Quản trị có «Quyền xoá» xoá điểm đến");
assert.deepEqual([maLoi(r), r.body.error.message], ["ngoai_pham_vi", CAU_NGOAI_PHAM_VI_THEO_LOAI.diem_den]);
dung(await call(SUPER, "POST", XOA_DDEN, { lyDo: "Thêm nhầm" }), 200, "Quản trị hệ thống xoá điểm đến");
const dsDiemDen = async () => dung(await call(SUPER, "GET", "/api/diem-den/quan"), 200, "danh sách điểm đến").diemDen;
assert.ok(!(await dsDiemDen()).some((x) => x.ma === diemDen.ma), "điểm đến đã xoá còn trong danh sách quản");
daXoa410(await call(SUPER, "PUT", `/api/diem-den/${diemDen.ma}`, { ten: diemDen.ten, thuTu: diemDen.thuTu, dongThuongHieu: "", khauHieu: "", dangBat: true, expectedUpdatedAt: diemDen.updatedAt }), "bật lại điểm đến đã xoá");
rac = dung(await call(SUPER, "GET", "/api/locations/thung-rac"), 200, "khối Điểm đến");
assert.ok(rac.diemDen.some((x) => x.ma === diemDen.ma && x.ten === diemDen.ten && x.lyDo === "Thêm nhầm"), `khối «Điểm đến»: ${JSON.stringify(rac.diemDen)}`);
dung(await call(SUPER, "POST", `/api/diem-den/${diemDen.ma}/khoi-phuc`, LY_DO_KP), 200, "khôi phục điểm đến");
const ddenLai = (await dsDiemDen()).find((x) => x.ma === diemDen.ma);
assert.ok(ddenLai && ddenLai.dangBat === false, `điểm đến khôi phục hiện lại, vẫn tắt: ${JSON.stringify(ddenLai)}`);
console.log("✓ (5) điểm đến: Quản trị có «Quyền xoá» 403; Quản trị hệ thống xoá được, rời danh sách, sửa 410; khôi phục vẫn tắt");

await kiemDuLieu("cuối kịch bản");
console.log("✓ bốn kiểm R-VH-XOA-5…8 = 0 trên D1 của nhóm");
console.log("E2E thung-rac-ban-mot OK");
