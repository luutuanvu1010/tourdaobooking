// «XOÁ» VÀ «KHÔI PHỤC» XE, GIẤY TỜ, ĐỊA ĐIỂM (ADR-0247, migration 0203) trên API THẬT (wrangler dev, D1 local tạm — workerd). Ca chi tiết từng nhánh ở các bài khung thử
// src/modules/van-chuyen/thung-rac-xe.test.ts, src/modules/parties/giay-to-thung-rac.test.ts, src/modules/locations/thung-rac.test.ts; kịch bản này giữ các ca PHẢI chạy trên D1 thật:
//   (1) xe: còn chuyến chưa kết thúc ⇒ 409 con_vuong; huỷ chuyến rồi xoá (lô tự «Ngừng dùng») ⇒ xe rời danh sách, chuyến cũ vẫn có biển số; tạo chuyến với xe đã xoá ⇒ 410; biển số của
//       xe đã xoá KHÔNG giữ chỗ (thêm xe mới cùng biển 201, sửa xe đó 200 — chỉ số khung giữ chỗ); khôi phục ⇒ vẫn ngừng dùng;
//   (2) giấy tờ xe: dòng đã có dòng gia hạn ⇒ 409; xoá dòng mới rồi dòng cũ ⇒ 200; khối «Giấy tờ xe» của «Dữ liệu đã xoá»; khôi phục;
//   (3) giấy tờ của hồ sơ (tài xế công ty): xoá dòng hiện hành ⇒ rời «Giấy tờ của tôi»; gia hạn / sửa sai / xem đủ số / tải ảnh / xem ảnh / mở ảnh ⇒ 410; ảnh VÀO hàng «ảnh cần xoá»
//       lý do DA_HUY (Hiến chương 5.25 — giấy tờ đã xoá luôn là dòng đã huỷ); hồ sơ đã gộp ⇒ 409 party_merged; khôi phục;
//   (4) địa điểm: còn chặng của đơn chưa xong ⇒ 409, kể cả khi đơn đang ở «Dữ liệu đã xoá»; huỷ đơn rồi xoá ⇒ rời GET /api/locations, đơn cũ vẫn có tên, đơn mới chọn ⇒ 400, cứu hộ có nơi gặp ở đó ⇒ 410; khôi phục;
//   (5) Kế toán, Quản lý bán hàng có «Quyền xoá» gọi thẳng ⇒ 403 ngoai_pham_vi ở cả bốn lệnh Xoá;
//   cuối: bốn kiểm R-VH-XOA-1…4 của scripts/audit-checks.mjs trên D1 của nhóm = 0. Để lại ở «Dữ liệu đã xoá» MỘT dòng giấy tờ xe để audit-invariants cuối phần chạy luật trên dữ liệu thật.
// Dữ liệu riêng (SĐT ngẫu nhiên, biển số / mã theo Date.now()); chuyến chạy NGÀY MAI. Tên, số giấy tờ là GIẢ.
import assert from "node:assert/strict";
import { ACCOUNTS, BASE, call, catalogService, ensureFakeCatalog, gieoTaiKhoanLai, login, orderInput, randomPhone, session, sql, sqlRows, vnDate } from "./lib.mjs";
import { CHECKS, demViPham } from "../../scripts/audit-checks.mjs";
import { CAU_NGOAI_PHAM_VI_THEO_LOAI } from "../../src/shared/quyen-xoa.ts";
import { CAU_VUONG_XOA } from "../../src/shared/thung-rac-ho-so.ts";
import { CAU_GIAY_TO_DA_GIA_HAN } from "../../src/shared/thung-rac-cau-hinh.ts";

await ensureFakeCatalog();
const SUPER = await session(ACCOUNTS.superAdmin);
const ADMIN = await session(ACCOUNTS.admin);
const SALES = await session(ACCOUNTS.salesA);
const duoi = String(Date.now()).slice(-6);
const CHU = duoi.replace(/\d/g, (d) => "ABCDEGHKLM"[d]);
const QTX = await gieoTaiKhoanLai(`Quản Trị Xoá Vận Hành ${CHU}`, ["ADMIN", "DATA_TRASH"]);
const KTX = await gieoTaiKhoanLai(`Kế Toán Xoá Vận Hành ${CHU}`, ["ACCOUNTING", "DATA_TRASH"]);
const QLX = await gieoTaiKhoanLai(`Quản Lý Bán Xoá Vận Hành ${CHU}`, ["SALES", "SALES_MANAGER", "DATA_TRASH"]);
const D = vnDate(1);
const BEN = "a941dd7d-faab-4098-9ab9-1df7fa6dd551"; // Bến tàu du lịch Nha Trang (0010)
const uuid = () => crypto.randomUUID();
const LY_DO_KP = { lyDo: "Xoá nhầm, lấy lại" };
const hinh = (r) => `${r.status} ${JSON.stringify(r.body)}`;
const dung = (r, ma, viec) => {
  assert.equal(r.status, ma, `${viec}: ${hinh(r)}`);
  return r.body;
};
const maLoi = (r) => r.body?.error?.code;
const MA_KIEM = ["R-VH-XOA-1", "R-VH-XOA-2", "R-VH-XOA-3", "R-VH-XOA-4"];
async function kiemDuLieu(luc) {
  const ds = CHECKS.filter((c) => MA_KIEM.includes(c.code));
  assert.equal(ds.length, MA_KIEM.length, "đủ bốn kiểm");
  const [dong] = await sqlRows(`SELECT ${ds.map((c, i) => `(${c.sql}) AS k${i}`).join(", ")}`.replace(/\s+/g, " "));
  ds.forEach((c, i) => assert.equal(demViPham(c, [{ n: dong[`k${i}`] }]), 0, `${c.code} (${luc}): ${c.what}`));
}
/** Ghế có «Quyền xoá» nhưng không có ô sửa của loại ⇒ 403 ngoai_pham_vi đúng câu, không ghi gì. */
async function ngoaiPhamVi(duong, cau, viec) {
  for (const [ten, ghe] of [["Kế toán", KTX.cookie], ["Quản lý bán hàng", QLX.cookie]]) {
    const r = await call(ghe, "POST", duong, { lyDo: "Thử" });
    dung(r, 403, `${ten} xoá ${viec}`);
    assert.deepEqual([maLoi(r), r.body.error.message], ["ngoai_pham_vi", cau], `${ten} xoá ${viec}`);
  }
}

// ---- Nền: tài xế công ty (GPLX D1) + xe 15 chỗ có Kiểm định, Bảo hiểm (gieo như tests/e2e/cam-ket-xe.mjs) -------------------------------------------------------------
let r = await call(SUPER, "POST", "/api/staff", { taoHoSoMoi: true, fullName: `Tài Xế Xoá Vận Hành ${CHU}`, phone: randomPhone(), roles: ["DRIVER_INTERNAL"] });
dung(r, 201, "tạo tài khoản tài xế");
const TX = (await login(r.body.staff.phone, r.body.pin)).cookie;
const [{ party_id: txParty }] = await sqlRows(`SELECT party_id FROM staff WHERE id = '${r.body.staff.id}'`);
dung(await call(ADMIN, "POST", `/api/parties/${txParty}/documents`, { typeCode: "GPLX", number: `79${String(Date.now()).slice(-10)}`, classCode: "D1", expiryDate: vnDate(400) }), 201, "GPLX tài xế");
const XE = uuid();
const BIEN = `79X-${duoi.slice(0, 3)}.${duoi.slice(3)}`;
const [{ party_id: congTy }] = await sqlRows("SELECT party_id FROM v_pty_owner_company");
const AT = new Date().toISOString();
await sql(`INSERT INTO vc_vehicle (id, plate_number, plate_key, chassis_number, chassis_key, name, model_year, passenger_capacity, owner_party_id, status, valid_from_date, created_at, updated_at)
  VALUES ('${XE}', '${BIEN}', '79X${duoi}', 'E2EXVH${duoi}', 'E2EXVH${duoi}', 'Xe xoá E2E', 2021, 15, '${congTy}', 'active', '2026-09-01', '${AT}', '${AT}')`.replace(/\s+/g, " "));
for (const loai of ["INSPECTION", "TPL_INSURANCE"]) {
  await sql(`INSERT INTO vc_vehicle_document (id, vehicle_id, document_type_code, expiry_date, created_at, updated_at) VALUES ('${uuid()}', '${XE}', '${loai}', '${vnDate(400)}', '${AT}', '${AT}')`);
}
console.log("✓ nền: tài xế công ty, xe có Kiểm định + Bảo hiểm");

// ---- (1) XE ----------------------------------------------------------------------------------------------------------------------------------------------------------
r = await call(SALES, "POST", "/api/van-chuyen/chuyen", { requestId: uuid(), xeId: XE, taiXePartyId: txParty, batDau: { ngay: D, gio: "09:30" }, ketThuc: { ngay: D, gio: "12:00" } });
const chuyen = dung(r, 201, "tạo chuyến").chuyen;
await ngoaiPhamVi(`/api/van-chuyen/xe/${XE}/xoa`, CAU_NGOAI_PHAM_VI_THEO_LOAI.xe, "xe");
r = await call(QTX.cookie, "POST", `/api/van-chuyen/xe/${XE}/xoa`, { lyDo: "Bán xe" });
dung(r, 409, "xoá xe còn chuyến chưa kết thúc");
assert.equal(maLoi(r), "con_vuong");
assert.deepEqual(r.body.vuong.map((v) => v.ma), ["xe_chuyen_chua_xong"]);
assert.equal(r.body.error.message, CAU_VUONG_XOA.xe_chuyen_chua_xong(1));
console.log("✓ (1) xe còn chuyến ⇒ 409 con_vuong đúng câu; Kế toán, Quản lý bán hàng có «Quyền xoá» ⇒ 403");
dung(await call(SALES, "POST", `/api/van-chuyen/chuyen/${chuyen.id}/huy`, { version: chuyen.version, requestId: uuid(), lyDo: "HUY_KHAC" }), 200, "huỷ chuyến");
dung(await call(QTX.cookie, "POST", `/api/van-chuyen/xe/${XE}/xoa`, { lyDo: "Bán xe" }), 200, "xoá xe sạch");
const [xeSau] = await sqlRows(`SELECT status FROM vc_vehicle WHERE id = '${XE}'`);
assert.equal(xeSau.status, "retired", "lô Xoá tự «Ngừng dùng»");
for (const [ten, ghe] of [["Quản trị", ADMIN], ["Quản trị hệ thống", SUPER]]) {
  assert.ok(!dung(await call(ghe, "GET", "/api/van-chuyen/xe"), 200, `danh sách xe — ${ten}`).vehicles.some((v) => v.id === XE), `${ten}: xe đã xoá còn trong danh sách`);
}
r = await call(ADMIN, "GET", `/api/van-chuyen/xe/${XE}`);
dung(r, 410, "Quản trị mở thẳng xe đã xoá");
assert.equal(dung(await call(SALES, "GET", `/api/van-chuyen/chuyen/${chuyen.id}`), 200, "chuyến cũ").chuyen.xe.bienSo, BIEN, "chuyến cũ vẫn hiện biển số");
r = await call(SALES, "POST", "/api/van-chuyen/chuyen", { requestId: uuid(), xeId: XE, taiXePartyId: txParty, batDau: { ngay: D, gio: "14:00" }, ketThuc: { ngay: D, gio: "15:00" } });
dung(r, 410, "tạo chuyến với xe đã xoá");
assert.equal(maLoi(r), "da_xoa");
let rac = dung(await call(SUPER, "GET", "/api/van-chuyen/thung-rac"), 200, "khối Xe");
const dongXe = rac.xe.find((x) => x.id === XE);
assert.ok(dongXe && dongXe.bienSo === BIEN && dongXe.lyDo === "Bán xe", `khối «Xe»: ${JSON.stringify(rac.xe)}`);
assert.equal((await call(QTX.cookie, "GET", "/api/van-chuyen/thung-rac")).status, 403, "Quản trị có «Quyền xoá» không đọc được «Dữ liệu đã xoá»");
console.log("✓ (1) xoá xe sạch: tự ngừng dùng, rời danh sách, mở thẳng 410, chuyến cũ giữ biển số, tạo chuyến với xe đã xoá 410, khối «Xe» có lý do");
r = await call(ADMIN, "POST", "/api/van-chuyen/xe", { plateNumber: BIEN, chassisNumber: `E2EXVH${duoi}`, name: "Xe trùng số khung E2E", modelYear: 2023, passengerCapacity: 16 });
dung(r, 409, "thêm xe trùng SỐ KHUNG của xe đã xoá (số khung giữ chỗ)");
r = await call(ADMIN, "POST", "/api/van-chuyen/xe", { plateNumber: BIEN, chassisNumber: `E2EXMOI${duoi}`, name: "Xe mới cùng biển E2E", modelYear: 2023, passengerCapacity: 16 });
const xeMoi = dung(r, 201, "thêm xe mới cùng biển số với xe đã xoá (biển số không giữ chỗ)").vehicle;
dung(await call(ADMIN, "PUT", `/api/van-chuyen/xe/${xeMoi.id}`, { ...xeMoi, name: "Xe mới cùng biển E2E (sửa)", expectedUpdatedAt: xeMoi.updatedAt }), 200, "sửa xe mới cùng biển");
console.log("✓ (1) biển số của xe đã xoá không giữ chỗ (thêm 201, sửa 200); số khung vẫn giữ chỗ (409)");
dung(await call(QTX.cookie, "POST", `/api/van-chuyen/xe/${XE}/khoi-phuc`, LY_DO_KP), 403, "Quản trị có «Quyền xoá» khôi phục");
dung(await call(SUPER, "POST", `/api/van-chuyen/xe/${XE}/khoi-phuc`, LY_DO_KP), 200, "khôi phục xe");
const xeLai = dung(await call(ADMIN, "GET", "/api/van-chuyen/xe"), 200, "danh sách xe sau khôi phục").vehicles.find((v) => v.id === XE);
assert.ok(xeLai && xeLai.status === "retired", `xe khôi phục phải hiện lại, vẫn ngừng dùng: ${JSON.stringify(xeLai)}`);
console.log("✓ (1) khôi phục xe: hiện lại, vẫn ngừng dùng");

// ---- (2) GIẤY TỜ XE: dòng cũ đã gia hạn ⇒ 409; mới → cũ ⇒ 200 ---------------------------------------------------------------------------------------------------------
r = await call(ADMIN, "POST", "/api/van-chuyen/xe", { plateNumber: `79Y-${duoi.slice(0, 3)}.${duoi.slice(3)}`, chassisNumber: `E2EYVH${duoi}`, name: "Xe giấy tờ E2E", modelYear: 2022, passengerCapacity: 16 });
const XE2 = dung(r, 201, "thêm xe thứ hai").vehicle.id;
let docs = dung(await call(ADMIN, "POST", `/api/van-chuyen/xe/${XE2}/giay-to`, { typeCode: "INSPECTION", expiryDate: vnDate(200) }), 201, "thêm Kiểm định").documents;
const kdCu = docs.find((d) => d.typeCode === "INSPECTION").id;
docs = dung(await call(ADMIN, "POST", `/api/van-chuyen/xe/${XE2}/giay-to/${kdCu}/gia-han`, { expiryDate: vnDate(500) }), 201, "gia hạn Kiểm định").documents;
const kdMoi = docs.find((d) => d.typeCode === "INSPECTION" && d.id !== kdCu && !d.voided).id;
await ngoaiPhamVi(`/api/van-chuyen/xe/${XE2}/giay-to/${kdMoi}/xoa`, CAU_NGOAI_PHAM_VI_THEO_LOAI.xe, "giấy tờ xe");
r = await call(QTX.cookie, "POST", `/api/van-chuyen/xe/${XE2}/giay-to/${kdCu}/xoa`, {});
dung(r, 409, "xoá dòng cũ đã có dòng gia hạn");
assert.deepEqual([maLoi(r), r.body.error.message], ["giay_to_da_gia_han", CAU_GIAY_TO_DA_GIA_HAN]);
dung(await call(QTX.cookie, "POST", `/api/van-chuyen/xe/${XE2}/giay-to/${kdMoi}/xoa`, { lyDo: "Nhập nhầm" }), 200, "xoá dòng gia hạn");
dung(await call(QTX.cookie, "POST", `/api/van-chuyen/xe/${XE2}/giay-to/${kdCu}/xoa`, {}), 200, "xoá dòng cũ (đã thành hiện hành lại)");
const conLai = dung(await call(ADMIN, "GET", `/api/van-chuyen/xe/${XE2}`), 200, "chi tiết xe 2").documents.map((d) => d.id);
assert.ok(!conLai.includes(kdCu) && !conLai.includes(kdMoi), "hai dòng đã xoá rời chi tiết xe");
rac = dung(await call(SUPER, "GET", "/api/van-chuyen/thung-rac"), 200, "khối Giấy tờ xe");
assert.deepEqual(rac.giayToXe.filter((x) => x.xeId === XE2).map((x) => x.id).sort(), [kdCu, kdMoi].sort());
dung(await call(SUPER, "POST", `/api/van-chuyen/xe/${XE2}/giay-to/${kdCu}/khoi-phuc`, LY_DO_KP), 200, "khôi phục dòng cũ");
const lai = dung(await call(ADMIN, "GET", `/api/van-chuyen/xe/${XE2}`), 200, "chi tiết xe 2 sau khôi phục").documents.find((d) => d.id === kdCu);
assert.ok(lai && lai.voided === true, `dòng khôi phục trở về như dòng đã huỷ: ${JSON.stringify(lai)}`);
console.log("✓ (2) giấy tờ xe: dòng đã gia hạn 409 đúng câu; mới → cũ xoá được; khối «Giấy tờ xe»; khôi phục về như dòng đã huỷ (dòng gia hạn để lại ở «Dữ liệu đã xoá»)");

// ---- (3) GIẤY TỜ CỦA HỒ SƠ (tài xế công ty) -----------------------------------------------------------------------------------------------------------------------------
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]), Buffer.from(duoi)]);
docs = dung(await call(ADMIN, "POST", `/api/parties/${txParty}/documents`, { typeCode: "CCCD", number: `079${duoi}111`, expiryDate: "2035-01-01" }), 201, "thêm CCCD tài xế").documents;
const cccd = docs.find((d) => d.typeCode === "CCCD" && d.current);
const tepDuong = `/api/parties/${txParty}/documents/${cccd.id}/tep`;
const tep = dung(await call(SUPER, "POST", tepDuong, { noiDung: PNG.toString("base64") }), 201, "tải ảnh CCCD").tep.id;
assert.ok(dung(await call(TX, "GET", "/api/parties/documents/mine"), 200, "giấy tờ của tôi").documents.some((d) => d.id === cccd.id), "tài xế thấy CCCD của mình");
await ngoaiPhamVi(`/api/parties/${txParty}/documents/${cccd.id}/xoa`, CAU_NGOAI_PHAM_VI_THEO_LOAI.giay_to_ho_so, "giấy tờ của hồ sơ");
dung(await call(QTX.cookie, "POST", `/api/parties/${txParty}/documents/${cccd.id}/xoa`, { lyDo: "Nhập nhầm cả dòng" }), 200, "xoá CCCD hiện hành");
assert.ok(!dung(await call(TX, "GET", "/api/parties/documents/mine"), 200, "giấy tờ của tôi sau xoá").documents.some((d) => d.id === cccd.id), "CCCD đã xoá còn ở «Giấy tờ của tôi»");
assert.ok(!dung(await call(ADMIN, "GET", `/api/parties/${txParty}/documents`), 200, "giấy tờ hồ sơ").documents.some((d) => d.id === cccd.id), "CCCD đã xoá còn trong hồ sơ");
const moc = (await sqlRows(`SELECT updated_at u FROM pty_person_document WHERE id = '${cccd.id}'`))[0].u;
for (const [viec, method, duong, body] of [
  ["gia hạn", "POST", `/api/parties/${txParty}/documents/${cccd.id}/renew`, { expiryDate: "2040-01-01" }],
  ["sửa sai", "POST", `/api/parties/${txParty}/documents/${cccd.id}/correct`, { reason: "NHAP_NHAM_DONG", expectedUpdatedAt: moc }],
  ["xem đủ số", "POST", `/api/parties/${txParty}/documents/${cccd.id}/reveal`, undefined],
  ["tải ảnh", "POST", tepDuong, { noiDung: PNG.toString("base64") }],
  ["xem danh sách ảnh", "GET", tepDuong, undefined],
]) {
  r = await call(SUPER, method, duong, body);
  dung(r, 410, `${viec} giấy tờ đã xoá`);
  assert.equal(maLoi(r), "da_xoa", viec);
}
const tai = await fetch(`${BASE}${tepDuong}/${tep}`, { headers: { cookie: SUPER } });
assert.equal(tai.status, 410, "mở ảnh của giấy tờ đã xoá");
const hangAnh = async () => new Map(dung(await call(SUPER, "GET", "/api/parties/anh-can-xoa"), 200, "hàng ảnh cần xoá").anh.map((a) => [a.id, a.lyDo]));
assert.equal((await hangAnh()).get(tep), "DA_HUY", "ảnh của giấy tờ ở «Dữ liệu đã xoá» (dòng đã huỷ) vào hàng «ảnh cần xoá» như mọi dòng đã huỷ — Hiến chương 5.25");
rac = dung(await call(SUPER, "GET", "/api/parties/documents/thung-rac"), 200, "khối Giấy tờ của hồ sơ");
const dongGt = rac.giayTo.find((x) => x.id === cccd.id);
assert.ok(dongGt && dongGt.hoSoId === txParty && !JSON.stringify(dongGt).includes(`079${duoi}111`), `khối «Giấy tờ của hồ sơ» (không lộ số): ${JSON.stringify(dongGt)}`);
console.log("✓ (3) giấy tờ của hồ sơ: rời «Giấy tờ của tôi» và hồ sơ; gia hạn / sửa sai / xem đủ số / tải ảnh / xem ảnh / mở ảnh 410; ảnh vào hàng «ảnh cần xoá» (DA_HUY); khối không lộ số");
dung(await call(SUPER, "POST", `/api/parties/${txParty}/documents/${cccd.id}/khoi-phuc`, LY_DO_KP), 200, "khôi phục CCCD");
const cccdLai = dung(await call(ADMIN, "GET", `/api/parties/${txParty}/documents`), 200, "giấy tờ hồ sơ sau khôi phục").documents.find((d) => d.id === cccd.id);
assert.ok(cccdLai && !cccdLai.current, `khôi phục: trở về như dòng đã huỷ, không thành hiện hành: ${JSON.stringify(cccdLai)}`);
console.log("✓ (3) khôi phục giấy tờ: về như dòng đã huỷ");
// Hồ sơ đã gộp: Xoá / Khôi phục giấy tờ qua hồ sơ phụ ⇒ 409 party_merged.
const TEN_GOP = `Khách Gộp Giấy Tờ ${CHU}`;
const hsPhu = dung(await call(ADMIN, "POST", "/api/parties", { kind: "PERSON", fullName: TEN_GOP, contacts: [] }), 201, "hồ sơ phụ").party.id;
const gtPhu = dung(await call(ADMIN, "POST", `/api/parties/${hsPhu}/documents`, { typeCode: "CCCD", number: `079${duoi}222`, expiryDate: "2035-01-01" }), 201, "CCCD hồ sơ phụ").documents.find((d) => d.typeCode === "CCCD" && d.current).id;
const hsChinh = dung(await call(ADMIN, "POST", "/api/parties", { kind: "PERSON", fullName: TEN_GOP, contacts: [] }), 201, "hồ sơ chính").party.id;
dung(await call(ADMIN, "POST", `/api/parties/${hsPhu}/merge`, { intoPartyId: hsChinh, xacNhan: TEN_GOP }), 200, "gộp hồ sơ");
r = await call(QTX.cookie, "POST", `/api/parties/${hsPhu}/documents/${gtPhu}/xoa`, {});
dung(r, 409, "xoá giấy tờ qua hồ sơ đã gộp");
assert.equal(maLoi(r), "party_merged");
r = await call(SUPER, "POST", `/api/parties/${hsPhu}/documents/${gtPhu}/khoi-phuc`, LY_DO_KP);
dung(r, 409, "khôi phục giấy tờ qua hồ sơ đã gộp");
assert.equal(maLoi(r), "party_merged");
console.log("✓ (3) hồ sơ đã gộp: Xoá / Khôi phục giấy tờ ⇒ 409 party_merged");

// ---- (4) ĐỊA ĐIỂM -----------------------------------------------------------------------------------------------------------------------------------------------------
const TEN_DD = `Khách sạn Xoá ${CHU}`;
const DD = dung(await call(ADMIN, "POST", "/api/locations", { code: `XOA_${CHU}`, name: TEN_DD, locationTypeCode: "HOTEL", address: null, sortOrder: 96 }), 201, "thêm địa điểm").location.id;
const chang = (pickupLocationId) => ({ direction: "OUT", pickupDate: D, pickupTime: "10:00", pickupLocationId, pickupPlace: "", dropoffLocationId: BEN, dropoffPlace: "" });
const don = dung(await call(SALES, "POST", "/api/orders", orderInput({ services: [catalogService({ pax: { adult: 2 }, departDate: D, legs: [chang(DD)] })] })), 201, "lập đơn đón ở địa điểm").order;
dung(await call(SALES, "POST", `/api/orders/${don.id}/status`, { status: "confirmed" }), 200, "xác nhận đơn (nháp chỉ người lập xoá được — Quản trị hệ thống xoá đơn đã xác nhận)");
await ngoaiPhamVi(`/api/locations/${DD}/xoa`, CAU_NGOAI_PHAM_VI_THEO_LOAI.dia_diem, "địa điểm");
r = await call(QTX.cookie, "POST", `/api/locations/${DD}/xoa`, { lyDo: "Thử" });
dung(r, 409, "xoá địa điểm còn chặng của đơn chưa xong");
assert.deepEqual([maLoi(r), r.body.vuong.map((v) => v.ma)], ["con_vuong", ["dd_chang_don"]]);
assert.equal(r.body.error.message, CAU_VUONG_XOA.dd_chang_don(1));
dung(await call(SUPER, "POST", `/api/orders/${don.id}/xoa`, { lyDo: "Thử đơn đã xoá" }), 200, "đưa đơn vào «Dữ liệu đã xoá»");
r = await call(QTX.cookie, "POST", `/api/locations/${DD}/xoa`, {});
dung(r, 409, "xoá địa điểm còn chặng của đơn đang ở «Dữ liệu đã xoá»");
assert.ok(r.body.vuong.some((v) => v.ma === "dd_chang_don"), `đơn đã xoá vẫn cản: ${hinh(r)}`);
dung(await call(SUPER, "POST", `/api/orders/${don.id}/khoi-phuc`, LY_DO_KP), 200, "khôi phục đơn");
console.log("✓ (4) địa điểm còn chặng của đơn chưa xong ⇒ 409 con_vuong đúng câu, kể cả khi đơn đang ở «Dữ liệu đã xoá»");
dung(await call(SALES, "POST", `/api/orders/${don.id}/status`, { status: "cancelled", lyDo: "KHACH_DOI_Y" }), 200, "huỷ đơn");
dung(await call(QTX.cookie, "POST", `/api/locations/${DD}/xoa`, { lyDo: "Khách sạn đóng cửa" }), 200, "xoá địa điểm sạch");
for (const [ten, ghe] of [["Bán hàng", SALES], ["Quản trị", ADMIN], ["Quản trị hệ thống", SUPER]]) {
  assert.ok(!dung(await call(ghe, "GET", "/api/locations"), 200, `địa điểm — ${ten}`).locations.some((l) => l.id === DD), `${ten}: địa điểm đã xoá còn trong GET /api/locations`);
}
assert.equal(dung(await call(SALES, "GET", `/api/orders/${don.id}`), 200, "đơn cũ").order.services[0].legs[0].pickupLabel, TEN_DD, "đơn cũ vẫn hiện tên địa điểm");
r = await call(SALES, "POST", "/api/orders", orderInput({ services: [catalogService({ pax: { adult: 2 }, departDate: D, legs: [chang(DD)] })] }));
dung(r, 400, "đơn mới chọn địa điểm đã xoá");
r = await call(ADMIN, "POST", `/api/van-chuyen/chuyen/${chuyen.id}/cuu-ho`, { requestId: uuid(), denChuyenId: uuid(), phamVi: "ONBOARD", noiGap: { diaDiemId: DD } });
dung(r, 410, "đề nghị cứu hộ có nơi gặp là địa điểm đã xoá");
assert.equal(maLoi(r), "da_xoa");
rac = dung(await call(SUPER, "GET", "/api/locations/thung-rac"), 200, "khối Địa điểm");
assert.ok(rac.diaDiem.some((x) => x.id === DD && x.ten === TEN_DD && x.lyDo === "Khách sạn đóng cửa"), `khối «Địa điểm»: ${JSON.stringify(rac.diaDiem)}`);
console.log("✓ (4) xoá địa điểm sạch: rời GET /api/locations của mọi vai; đơn cũ giữ tên; đơn mới 400; cứu hộ có nơi gặp đã xoá 410; khối «Địa điểm» có lý do");
dung(await call(SUPER, "POST", `/api/locations/${DD}/khoi-phuc`, LY_DO_KP), 200, "khôi phục địa điểm");
const ddLai = dung(await call(ADMIN, "GET", "/api/locations"), 200, "địa điểm sau khôi phục").locations.find((l) => l.id === DD);
assert.ok(ddLai && ddLai.active === false, `địa điểm khôi phục hiện lại, vẫn ngưng dùng: ${JSON.stringify(ddLai)}`);
console.log("✓ (4) khôi phục địa điểm: hiện lại, vẫn ngưng dùng");

await kiemDuLieu("cuối kịch bản");
console.log("✓ bốn kiểm R-VH-XOA-1…4 = 0 trên D1 của nhóm");
console.log("E2E thung-rac-van-hanh OK");
