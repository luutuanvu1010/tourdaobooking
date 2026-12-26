// «XOÁ» VÀ «KHÔI PHỤC» CẤU HÌNH (ADR-0238 Phần 3, Task 5a) trên API THẬT (wrangler dev, D1 local tạm — workerd). Bài chi tiết từng nhánh ở src/thung-rac-dich-vu.test.ts,
// src/thung-rac-hoa-hong.test.ts (khung thử SQLite); kịch bản này giữ các ca PHẢI chạy trên D1 thật, qua route thật:
//   (a) bốn loại — mức hoa hồng, cấp độ đại lý, vai trò (loại đối tác), dịch vụ — người có «Quyền xoá» (không phải Toàn quyền) xoá được khi bản ghi đã tắt; lô Xoá (câu gác + dòng
//       Thùng rác + nhật ký) chạy trọn trên D1; bản ghi rời danh sách; chỉ Toàn quyền đọc trang «Dữ liệu đã xoá» và khôi phục (lý do bắt buộc); khôi phục xong VẪN TẮT (vai trò vẫn tắt,
//       cấp vẫn khoá, mức giữ thời hạn cũ, dịch vụ vẫn ngừng bán — ADR-0164 Đ5); khôi phục lần hai ⇒ 409;
//   (b) từ chối có lý do: bản ghi chưa tắt ⇒ 409 «chưa tắt / chưa ngừng bán»; còn thứ đang áp theo ⇒ 409 `con_vuong` kèm danh sách mã + câu (cấp còn mức đang áp; vai trò còn hồ sơ mang);
//   (c) dịch vụ (ADR-0242: Nền tảng là nguồn duy nhất, không còn đồng bộ Sheet) thêm bằng lệnh thật POST /api/catalog, Xoá MỘT bước khi đang bán (lô tự ngừng bán).
// Dữ liệu riêng của kịch bản (tên theo hậu tố chữ suy từ Date.now()): hai cấp, hai mức, hai vai trò, hai hồ sơ tổ chức; dịch vụ do kịch bản THÊM bằng lệnh thật (mã DV_…, ADR-0242)
// — khôi phục cả trong `finally` nếu hỏng giữa chừng (nằm lại «Đã ngừng bán»), để kịch bản sau cùng nhóm không thấy khác. Đứng SAU «catalog» (kịch bản đó
// `DELETE FROM catalog_item` — dòng ở `ctl_service_trash` trỏ mã dịch vụ sẽ làm câu đó hỏng) và sau «loai-doi-tac» (đếm «chỉ năm loại có sẵn» lúc đầu): tests/e2e/danh-sach.mjs.
// Bất biến của cấu hình đã xoá (Task 5b): bốn kiểm R-CTL-XOA-1, R-PRC-XOA-1, R-BIL-XOA-1, R-CH-XOA-1 của scripts/audit-checks.mjs chạy trên D1 của nhóm khi dịch vụ thật đang ở mục đã xoá
// (bước 3) và ở cuối; bước 5 ĐỂ LẠI ở mục đã xoá một vai trò, một cấp, một mức (gieo bằng lệnh thật như bước 1–2) để `audit-invariants --strict` cuối phần của bảng chia kiểm các luật đó
// trên dữ liệu thật (chạy lẻ theo tên thì run.mjs không chạy audit cuối). Không để lại dịch vụ thật của Sheet.
import assert from "node:assert/strict";
import { ACCOUNTS, call, gieoTaiKhoanLai, session, sqlRows, vnDate } from "./lib.mjs";
import { CHECKS, demViPham } from "../../scripts/audit-checks.mjs";
import { CAU_NGOAI_PHAM_VI_THEO_LOAI, CAU_TU_CHOI_XOA } from "../../src/shared/quyen-xoa.ts";
import { CAU_VUONG_XOA } from "../../src/shared/thung-rac-ho-so.ts";
import { CAU_CAP_CHUA_KHOA, CAU_LOAI_CHUA_TAT, CAU_MUC_CON_AP } from "../../src/shared/thung-rac-cau-hinh.ts";

const SUPER = await session(ACCOUNTS.superAdmin);
const ADMIN = await session(ACCOUNTS.admin);
const ACC = await session(ACCOUNTS.accountant);
const SALES = await session(ACCOUNTS.salesA);
const CHU = String(Date.now()).slice(-6).replace(/\d/g, (d) => "ABCDEGHKLM"[d]); // hậu tố chỉ gồm chữ (tên vai trò, cấp không nhận số)
// Người xoá: KTX (Kế toán + «Quyền xoá») cho ba loại của bảng hoa hồng; QTX (Quản trị + «Quyền xoá») cho dịch vụ — đúng ô (ii) của hai hàm quyền (sửa bảng hoa hồng; ngừng bán).
const KTX = await gieoTaiKhoanLai(`Kế Toán Xoá Cấu Hình ${CHU}`, ["ACCOUNTING", "DATA_TRASH"]);
const QTX = await gieoTaiKhoanLai(`Quản Trị Xoá Cấu Hình ${CHU}`, ["ADMIN", "DATA_TRASH"]);
const HOM_QUA = vnDate(-1);

const hinh = (r) => `${r.status} ${JSON.stringify(r.body)}`;
const dung = (r, ma, viec) => {
  assert.equal(r.status, ma, `${viec}: ${hinh(r)}`);
  return r.body;
};
const thungRacHoaHong = async () => dung(await call(SUPER, "GET", "/api/pricing/thung-rac"), 200, "Dữ liệu đã xoá — bảng hoa hồng");
const thungRacDichVu = async () => dung(await call(SUPER, "GET", "/api/catalog/thung-rac"), 200, "Dữ liệu đã xoá — dịch vụ").dichVu;
const capCua = async (code) => dung(await call(ACC, "GET", "/api/pricing/muc-ta"), 200, "màn cấp độ đại lý").muc.find((m) => m.code === code);
const loaiCua = async (code) => dung(await call(ACC, "GET", "/api/pricing/loai-doi-tac"), 200, "màn vai người dùng").loai.find((l) => l.code === code);
const mucCua = async (id) => dung(await call(ACC, "GET", "/api/pricing/hoa-hong"), 200, "danh sách mức").dong.find((d) => d.id === id);
/** Mỗi lần xoá / khôi phục / từ chối của KTX, QTX phải đọc được lời báo tiếng Việt, không mã thô. */
const khongMaTho = (r) => assert.doesNotMatch(String(r.body?.error?.message ?? ""), /\b[a-z]+_[a-z_]+\b|[A-Z]{2,}_[A-Z]/, `câu báo lộ mã thô: ${hinh(r)}`);
/** Bốn kiểm dữ liệu của cấu hình đã xoá (cùng câu SQL, cùng hàm đếm với scripts/audit-invariants.mjs) trên D1 của nhóm ⇒ 0. Một lệnh wrangler cho cả bốn (khuôn tests/e2e/thung-rac-ho-so.mjs). */
const MA_KIEM = ["R-CTL-XOA-1", "R-PRC-XOA-1", "R-BIL-XOA-1", "R-CH-XOA-1"];
async function kiemDuLieu(luc) {
  const ds = CHECKS.filter((c) => MA_KIEM.includes(c.code));
  assert.equal(ds.length, MA_KIEM.length, "đủ bốn kiểm");
  for (const c of ds) assert.ok(c.mode !== "rows" && typeof c.dem !== "function" && !c.sql.includes("--"), `${c.code}: kiểm một số, gộp được`);
  const [dong] = await sqlRows(`SELECT ${ds.map((c, i) => `(${c.sql}) AS k${i}`).join(", ")}`.replace(/\s+/g, " "));
  ds.forEach((c, i) => assert.equal(demViPham(c, [{ n: dong[`k${i}`] }]), 0, `${c.code} (${luc}): ${c.what}`));
}

// ---- 1) MỨC + CẤP: mức đang áp chặn Xoá cấp (409 con_vuong); mức chưa ngừng ⇒ 409; ngừng (hôm qua) rồi xoá mức, xoá cấp; khôi phục: vẫn khoá, vẫn đã ngừng --------------------------
const TEN_CAP = `Cấp Xoá Thử ${CHU}`;
const CAP = dung(await call(ACC, "POST", "/api/pricing/muc-ta", { ten: TEN_CAP }), 201, "Kế toán tạo cấp").muc.code;
const MUC = dung(await call(ACC, "POST", `/api/pricing/muc-ta/${CAP}/dong`, { phamVi: "ALL", kieu: "RATE", tyLeBp: 100, tuNgay: HOM_QUA }), 201, "thêm mức mọi dịch vụ cho cấp, từ hôm qua").dong;
let r = await call(KTX.cookie, "POST", `/api/pricing/muc-ta/${CAP}/xoa`, {});
dung(r, 409, "xoá cấp còn mở");
assert.deepEqual([r.body.error.code, r.body.error.message], ["chua_tat", CAU_CAP_CHUA_KHOA]);
dung(await call(ACC, "POST", `/api/pricing/muc-ta/${CAP}/tat`, {}), 200, "khoá cấp");
r = await call(KTX.cookie, "POST", `/api/pricing/muc-ta/${CAP}/xoa`, { lyDo: "Cấp thử nghiệm" });
dung(r, 409, "xoá cấp còn mức đang áp");
assert.equal(r.body.error.code, "con_vuong");
assert.ok(Array.isArray(r.body.vuong) && r.body.vuong.length >= 1 && r.body.vuong.every((v) => /^ct_/.test(v.ma) && typeof v.cau === "string"), `danh sách còn vướng của cấp: ${hinh(r)}`);
assert.equal(r.body.error.message, r.body.vuong.map((v) => v.cau).join("\n"), "câu 409 = mỗi điều một dòng (hộp hiện nguyên)");
khongMaTho(r);
r = await call(KTX.cookie, "POST", `/api/pricing/hoa-hong/${MUC.id}/xoa`, {});
dung(r, 409, "xoá mức còn áp");
assert.deepEqual([r.body.error.code, r.body.error.message], ["chua_tat", CAU_MUC_CON_AP]);
dung(await call(ACC, "POST", `/api/pricing/hoa-hong/${MUC.id}/dong`, { denNgay: HOM_QUA }), 200, "ngừng mức, ngày cuối hôm qua");
r = await call(KTX.cookie, "POST", `/api/pricing/hoa-hong/${MUC.id}/xoa`, {}); // lý do không bắt buộc ⇒ cột reason NULL trên D1 thật
dung(r, 200, "xoá mức đã ngừng, không lý do");
assert.equal(await mucCua(MUC.id), undefined, "mức đã xoá rời danh sách mức");
assert.ok(!(await capCua(CAP)).dong.some((d) => d.id === MUC.id), "mức đã xoá rời bảng của cấp");
dung(await call(KTX.cookie, "POST", `/api/pricing/muc-ta/${CAP}/xoa`, { lyDo: "Cấp thử nghiệm không dùng" }), 200, "xoá cấp đã khoá, hết vướng");
assert.equal(await capCua(CAP), undefined, "cấp đã xoá rời màn");
r = await call(KTX.cookie, "POST", `/api/pricing/muc-ta/${CAP}/xoa`, {});
dung(r, 409, "xoá cấp lần hai");
assert.equal(r.body.error.code, "da_xoa");
let tr = await thungRacHoaHong();
const dongCap = tr.cap.find((x) => x.ma === CAP);
const dongMuc = tr.muc.find((x) => x.id === MUC.id);
assert.ok(dongCap && dongCap.ten === TEN_CAP && dongCap.lyDo === "Cấp thử nghiệm không dùng" && dongCap.nguoiXoa.includes(`Kế Toán Xoá Cấu Hình ${CHU}`), `dòng cấp: ${JSON.stringify(dongCap)}`);
assert.ok(dongMuc && dongMuc.lyDo === null && dongMuc.daHuy === false && dongMuc.tuNgay === HOM_QUA && dongMuc.denNgay === HOM_QUA && dongMuc.moTa.includes(TEN_CAP), `dòng mức: ${JSON.stringify(dongMuc)}`);
for (const [ten, ck] of [["Kế toán có Quyền xoá", KTX.cookie], ["Quản trị", ADMIN]]) {
  assert.equal((await call(ck, "GET", "/api/pricing/thung-rac")).status, ck === ADMIN ? 200 : 403, `${ten}: trang Dữ liệu đã xoá (Quản trị xem để «Xoá hẳn», ADR-0291)`);
  assert.equal((await call(ck, "POST", `/api/pricing/muc-ta/${CAP}/khoi-phuc`, { lyDo: "Tự lấy lại" })).status, 403, `${ten} không khôi phục được`);
}
dung(await call(SUPER, "POST", `/api/pricing/muc-ta/${CAP}/khoi-phuc`, {}), 400, "khôi phục thiếu lý do");
dung(await call(SUPER, "POST", `/api/pricing/muc-ta/${CAP}/khoi-phuc`, { lyDo: "Xoá nhầm, lấy lại cấp" }), 200, "khôi phục cấp");
dung(await call(SUPER, "POST", `/api/pricing/hoa-hong/${MUC.id}/khoi-phuc`, { lyDo: "Xoá nhầm, lấy lại mức" }), 200, "khôi phục mức");
const capSau = await capCua(CAP);
assert.ok(capSau && capSau.dangBat === false, `cấp khôi phục VẪN KHOÁ: ${JSON.stringify(capSau)}`);
const mucSau = await mucCua(MUC.id);
assert.ok(mucSau && mucSau.conHieuLuc === false && mucSau.denNgay === HOM_QUA && mucSau.tyLeBp === 100, `mức khôi phục giữ thời hạn cũ, không áp: ${JSON.stringify(mucSau)}`);
r = await call(SUPER, "POST", `/api/pricing/muc-ta/${CAP}/khoi-phuc`, { lyDo: "Lần hai" });
dung(r, 409, "khôi phục cấp lần hai");
assert.equal(r.body.error.code, "khong_o_thung_rac");
console.log("✓ 1) mức + cấp: cấp còn mở / mức còn áp ⇒ 409 «chưa tắt»; cấp còn mức đang áp ⇒ 409 con_vuong (mỗi điều một dòng); ngừng rồi xoá mức (không lý do ⇒ null), xoá cấp; chỉ Toàn quyền đọc và khôi phục (thiếu lý do 400); cấp vẫn khoá, mức giữ thời hạn cũ; lần hai 409");

// ---- 2) VAI TRÒ: còn hồ sơ mang ⇒ 409 con_vuong (ld_ho_so_mang); chưa tắt ⇒ 409; kết thúc vai của hồ sơ rồi xoá; khôi phục: vẫn tắt -----------------------------------------------
const TEN_LOAI = `Vai Xoá Thử ${CHU}`;
const LOAI = dung(await call(ACC, "POST", "/api/pricing/loai-doi-tac", { ten: TEN_LOAI }), 201, "Kế toán thêm vai trò").loai.code;
const ORG = dung(await call(ACC, "POST", "/api/parties", { kind: "ORGANIZATION", displayName: `Tổ Chức Mang Vai Xoá ${CHU}` }), 201, "tạo hồ sơ tổ chức").party;
dung(await call(ADMIN, "POST", `/api/parties/${ORG.id}/roles`, { roleTypeCode: LOAI }), 201, "Quản trị gắn vai trò cho hồ sơ");
r = await call(KTX.cookie, "POST", `/api/pricing/loai-doi-tac/${LOAI}/xoa`, {});
dung(r, 409, "xoá vai trò đang bật");
assert.deepEqual([r.body.error.code, r.body.error.message], ["chua_tat", CAU_LOAI_CHUA_TAT]);
dung(await call(ACC, "POST", `/api/pricing/loai-doi-tac/${LOAI}/tat`, {}), 200, "tắt vai trò");
r = await call(KTX.cookie, "POST", `/api/pricing/loai-doi-tac/${LOAI}/xoa`, {});
dung(r, 409, "xoá vai trò còn hồ sơ mang");
assert.deepEqual([r.body.error.code, r.body.vuong], ["con_vuong", [{ ma: "ld_ho_so_mang", cau: CAU_VUONG_XOA.ld_ho_so_mang(1) }]]);
khongMaTho(r);
const vai = dung(await call(ADMIN, "GET", `/api/parties/${ORG.id}`), 200, "chi tiết hồ sơ").party.roles.find((x) => x.roleTypeCode === LOAI && x.validTo === null);
assert.ok(vai, "hồ sơ có dòng vai trò đang mở");
dung(await call(ADMIN, "POST", `/api/parties/${ORG.id}/roles/${vai.id}/end`, {}), 200, "kết thúc vai trò của hồ sơ hôm nay");
dung(await call(KTX.cookie, "POST", `/api/pricing/loai-doi-tac/${LOAI}/xoa`, { lyDo: "Vai thử nghiệm không dùng" }), 200, "xoá vai trò đã tắt, hết vướng");
assert.equal(await loaiCua(LOAI), undefined, "vai trò đã xoá rời màn «Vai người dùng»");
tr = await thungRacHoaHong();
assert.ok(tr.loaiDoiTac.some((x) => x.ma === LOAI && x.ten === TEN_LOAI && x.lyDo === "Vai thử nghiệm không dùng"), `dòng vai trò: ${JSON.stringify(tr.loaiDoiTac)}`);
dung(await call(SUPER, "POST", `/api/pricing/loai-doi-tac/${LOAI}/khoi-phuc`, { lyDo: "Xoá nhầm, lấy lại vai" }), 200, "khôi phục vai trò");
const loaiSau = await loaiCua(LOAI);
assert.ok(loaiSau && loaiSau.dangBat === false, `vai trò khôi phục VẪN TẮT: ${JSON.stringify(loaiSau)}`);
console.log("✓ 2) vai trò: đang bật ⇒ 409; tắt mà còn hồ sơ mang ⇒ 409 con_vuong [ld_ho_so_mang]; kết thúc vai của hồ sơ rồi xoá ⇒ 200, rời màn; Toàn quyền khôi phục ⇒ vẫn tắt");

// ---- 3) DỊCH VỤ (ADR-0242: Nền tảng là nguồn duy nhất — dịch vụ thêm bằng lệnh thật POST /api/catalog; Xoá MỘT bước, không còn đòi Ngừng bán trước) -----------------------------
const dsAdmin = async () => dung(await call(ADMIN, "GET", "/api/catalog/admin"), 200, "màn Dịch vụ & giá").items;
const DV = dung(await call(ADMIN, "POST", "/api/catalog", { ten: `Dịch vụ xoá thử ${CHU}`, donVi: "perPax", gia: { adult: 300000 } }), 201, "thêm dịch vụ của kịch bản").item;
let daXoaDv = false;
try {
  assert.equal(DV.hidden, false, "dịch vụ mới đang bán");
  r = await call(ACC, "POST", `/api/catalog/${DV.code}/xoa`, {});
  dung(r, 403, "Kế toán chưa có Quyền xoá");
  assert.deepEqual([r.body.error.code, r.body.error.message], ["khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa]);
  r = await call(KTX.cookie, "POST", `/api/catalog/${DV.code}/xoa`, {});
  dung(r, 403, "Kế toán có Quyền xoá vẫn không xoá dịch vụ (không giữ ô ngừng bán)");
  assert.deepEqual([r.body.error.code, r.body.error.message], ["ngoai_pham_vi", CAU_NGOAI_PHAM_VI_THEO_LOAI.dich_vu]);
  khongMaTho(r);
  dung(await call(QTX.cookie, "POST", `/api/catalog/${DV.code}/xoa`, { lyDo: "Dịch vụ thử nghiệm" }), 200, "Quản trị có Quyền xoá xoá thẳng dịch vụ ĐANG BÁN (ADR-0242 Đ3)");
  daXoaDv = true;
  assert.deepEqual(await sqlRows(`SELECT hidden FROM catalog_override WHERE code = '${DV.code}'`), [{ hidden: 1 }], "lô Xoá ghi Ngừng bán trên D1 thật");
  assert.ok(!(await dsAdmin()).some((x) => x.code === DV.code), "dịch vụ đã xoá rời màn Dịch vụ & giá");
  assert.ok(!dung(await call(SALES, "GET", "/api/catalog"), 200, "danh mục lập đơn").items.some((x) => x.code === DV.code), "không hiện cho người lập đơn");
  const dvXoa = (await thungRacDichVu()).find((x) => x.ma === DV.code);
  assert.ok(dvXoa && dvXoa.lyDo === "Dịch vụ thử nghiệm" && dvXoa.nguoiXoa.includes(`Quản Trị Xoá Cấu Hình ${CHU}`), `dòng dịch vụ: ${JSON.stringify(dvXoa)}`);
  await kiemDuLieu("dịch vụ đang ở mục đã xoá");
  assert.equal((await call(QTX.cookie, "POST", `/api/catalog/${DV.code}/khoi-phuc`, { lyDo: "Tự lấy lại" })).status, 403, "người xoá không tự khôi phục");
  dung(await call(SUPER, "POST", `/api/catalog/${DV.code}/khoi-phuc`, { lyDo: "Xoá nhầm, lấy lại dịch vụ" }), 200, "khôi phục dịch vụ");
  daXoaDv = false;
  const dvSau = (await dsAdmin()).find((x) => x.code === DV.code);
  assert.ok(dvSau && dvSau.hidden === true && dvSau.prices.adult === 300000, `dịch vụ khôi phục VẪN NGỪNG BÁN, giá giữ: ${JSON.stringify(dvSau)}`);
  console.log(`✓ 3) dịch vụ ${DV.code}: Kế toán ⇒ 403 (chưa có Quyền xoá / có mà không giữ ô ngừng bán); Quản trị có Quyền xoá xoá thẳng khi đang bán ⇒ 200, ngừng bán cùng lô, rời màn và danh mục lập đơn; bốn kiểm R-*-XOA-1 = 0; người xoá không tự khôi phục; Toàn quyền khôi phục ⇒ vẫn ngừng bán`);
} finally {
  // Dọn: dịch vụ của kịch bản không nằm lại ở mục đã xoá (kịch bản sau cùng nhóm không thấy khác).
  if (daXoaDv) await call(SUPER, "POST", `/api/catalog/${DV.code}/khoi-phuc`, { lyDo: "Dọn sau kịch bản thử" });
}

// ---- 4) Cuối: mục đã xoá không còn bản ghi của kịch bản --------------------------------------------------------------------------------------------------------------------
tr = await thungRacHoaHong();
assert.ok(!tr.cap.some((x) => x.ma === CAP) && !tr.muc.some((x) => x.id === MUC.id) && !tr.loaiDoiTac.some((x) => x.ma === LOAI), "bảng hoa hồng: không còn bản ghi của kịch bản ở mục đã xoá");
assert.ok(!(await thungRacDichVu()).some((x) => x.ma === DV.code), "dịch vụ: không còn ở mục đã xoá");
console.log("✓ 4) dọn: mọi bản ghi của bước 1–3 đã khôi phục; dịch vụ của kịch bản không còn ở mục đã xoá");

// ---- 5) ĐỂ LẠI ở mục đã xoá một vai trò, một cấp, một mức (gieo bằng lệnh thật như bước 1–2) cho `audit-invariants --strict` cuối phần của bảng chia (Task 5b) ------------------
const TEN_CAP_CON = `Cấp Để Lại ${CHU}`;
const CAP_CON = dung(await call(ACC, "POST", "/api/pricing/muc-ta", { ten: TEN_CAP_CON }), 201, "Kế toán tạo cấp để lại").muc.code;
const MUC_CON = dung(await call(ACC, "POST", `/api/pricing/muc-ta/${CAP_CON}/dong`, { phamVi: "ALL", kieu: "RATE", tyLeBp: 100, tuNgay: HOM_QUA }), 201, "mức của cấp để lại, từ hôm qua").dong;
dung(await call(ACC, "POST", `/api/pricing/hoa-hong/${MUC_CON.id}/dong`, { denNgay: HOM_QUA }), 200, "ngừng mức để lại, ngày cuối hôm qua");
dung(await call(KTX.cookie, "POST", `/api/pricing/hoa-hong/${MUC_CON.id}/xoa`, {}), 200, "xoá mức để lại");
dung(await call(ACC, "POST", `/api/pricing/muc-ta/${CAP_CON}/tat`, {}), 200, "khoá cấp để lại");
dung(await call(KTX.cookie, "POST", `/api/pricing/muc-ta/${CAP_CON}/xoa`, {}), 200, "xoá cấp để lại");
const TEN_LOAI_CON = `Vai Để Lại ${CHU}`;
const LOAI_CON = dung(await call(ACC, "POST", "/api/pricing/loai-doi-tac", { ten: TEN_LOAI_CON }), 201, "Kế toán thêm vai trò để lại").loai.code;
const ORG_CON = dung(await call(ACC, "POST", "/api/parties", { kind: "ORGANIZATION", displayName: `Tổ Chức Vai Để Lại ${CHU}` }), 201, "tạo hồ sơ tổ chức mang vai để lại").party;
dung(await call(ADMIN, "POST", `/api/parties/${ORG_CON.id}/roles`, { roleTypeCode: LOAI_CON }), 201, "gắn vai trò để lại cho hồ sơ");
dung(await call(ACC, "POST", `/api/pricing/loai-doi-tac/${LOAI_CON}/tat`, {}), 200, "tắt vai trò để lại");
const vaiCon = dung(await call(ADMIN, "GET", `/api/parties/${ORG_CON.id}`), 200, "chi tiết hồ sơ mang vai để lại").party.roles.find((x) => x.roleTypeCode === LOAI_CON && x.validTo === null);
assert.ok(vaiCon, "hồ sơ có dòng vai trò để lại đang mở");
dung(await call(ADMIN, "POST", `/api/parties/${ORG_CON.id}/roles/${vaiCon.id}/end`, {}), 200, "kết thúc vai trò để lại của hồ sơ hôm nay");
dung(await call(KTX.cookie, "POST", `/api/pricing/loai-doi-tac/${LOAI_CON}/xoa`, {}), 200, "xoá vai trò để lại");
tr = await thungRacHoaHong();
assert.ok(tr.cap.some((x) => x.ma === CAP_CON) && tr.muc.some((x) => x.id === MUC_CON.id) && tr.loaiDoiTac.some((x) => x.ma === LOAI_CON), "vai trò, cấp, mức để lại đang ở mục đã xoá");
await kiemDuLieu("cuối kịch bản — vai trò, cấp, mức để lại ở mục đã xoá");
console.log("✓ 5) để lại ở mục đã xoá một vai trò, một cấp, một mức (lệnh thật: tắt / kết thúc vai của hồ sơ, khoá, ngừng rồi xoá); bốn kiểm R-*-XOA-1 = 0");
