// «XOÁ», «DỮ LIỆU ĐÃ XOÁ», «KHÔI PHỤC» HỒ SƠ VÀ TÀI KHOẢN (ADR-0238 Phần 2) trên API THẬT (wrangler dev, D1 local tạm — workerd). Bài chi tiết từng nhánh ở src/thung-rac-ho-so*.test.ts
// (khung thử SQLite); kịch bản này giữ các ca PHẢI chạy trên D1 thật:
//   (a) lô Xoá hồ sơ và lô Xoá tài khoản có các câu gác `json_extract` (tập hồ sơ qua `json_each(?1)`…): D1 nhận và chạy trọn khi điều kiện sạch (người xoá có «Quyền xoá», không phải
//       Toàn quyền); câu đọc thấy vướng ⇒ 409 `con_vuong`; câu gác với điều kiện ĐÚNG ném trên D1 và lời báo mang đúng dấu mà máy chủ dịch (`loaiVuongXoa`, `laHoSoVuaGanTaiKhoan`).
//       Không tạo được đua thật qua API (câu đọc và câu gác dựng từ CÙNG một biểu thức — bài src/thung-rac-ho-so-cau-gac.test.ts), nên — khuôn Phần 1 (tests/e2e/thung-rac.mjs) — chạy
//       CHÍNH câu gác của orders / staff (biểu thức thật, tham số thay bằng chữ) qua `wrangler d1 execute --local` trên cùng CSDL tạm;
//   (b) cổng ghi ⇒ 410 «Dữ liệu này đã bị xoá»; trigger 0198 chặn câu ghi thẳng vào hồ sơ / tài khoản đã xoá (lời báo `da_xoa:`), kể cả mở lại tài khoản bằng SQL;
//   (c) tài khoản đã xoá: đăng nhập PIN trả GIỐNG HỆT tài khoản ngưng; phiên đang mở bị đăng xuất ở lần gọi kế tiếp;
//   (d) khôi phục tài khoản: vẫn ngưng; «Quyền xoá» tính theo công tắc vai trò HIỆN HÀNH (ADR-0240 L1 — trigger xoa_tk_stf_permission đọc Thùng rác GIỮA lô);
//   (e) hồ sơ gắn tài khoản: Xoá riêng ⇒ 409 dẫn sang tài khoản; khôi phục riêng ⇒ 409 khôi phục qua tài khoản; nó nằm ở khối Tài khoản, không ở khối Hồ sơ;
//   (f) danh sách «Dữ liệu đã xoá» của hồ sơ / tài khoản chỉ Toàn quyền đọc được.
// Dữ liệu riêng của kịch bản (tên theo hậu tố Date.now()). Mọi bản ghi được KHÔI PHỤC ở cuối; công tắc «Quyền xoá» của vai Kế toán trả về giá trị lúc đầu (`finally`). Tự chạy tám kiểm
// R-PTY-XOA-*, R-STF-DAXOA-*, R-STF-XOA-* của scripts/audit-checks.mjs trên D1 của nhóm, khi bản ghi còn ở mục đã xoá và sau khi dọn (chạy lẻ thì run.mjs không chạy audit cuối).
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { ACCOUNTS, call, ensureFakeCatalog, freshIp, gieoTaiKhoanLai, login, orderInput, randomPhone, session, sql, sqlRows, vnDate } from "./lib.mjs";
import { CHECKS, demViPham } from "../../scripts/audit-checks.mjs";
import { DEM_DON_DANG_LAM, DEM_DON_GAN_HO_SO } from "../../src/modules/orders/thung-rac-repo.ts";
import { CAU_KHOI_PHUC_QUA_TAI_KHOAN } from "../../src/shared/du-lieu-da-xoa-hien-thi.ts";
import { CAU_TU_CHOI_XOA } from "../../src/shared/quyen-xoa.ts";
import { CAU_DA_XOA } from "../../src/shared/thung-rac.ts";
import { CAU_VUONG_XOA, DAU_HO_SO_VUA_GAN_TAI_KHOAN, cauGacVuongMau, gacTuDem, laHoSoVuaGanTaiKhoan, loaiVuongXoa } from "../../src/shared/thung-rac-ho-so.ts";

await ensureFakeCatalog();
const SUPER = await session(ACCOUNTS.superAdmin);
const ADMIN = await session(ACCOUNTS.admin);
const SALES = await session(ACCOUNTS.salesA);
const tag = Date.now().toString(36);
// Người xoá: Quản trị được cấp «Quyền xoá» (không phải Toàn quyền). B: tài khoản sẽ bị xoá — Bán hàng + Quản lý bán hàng + «Quyền xoá» để tự xoá được nháp của mình (nháp người khác 404 với mọi ghế);
// NG: đối chứng cùng bộ quyền, bị NGƯNG.
const QT = await gieoTaiKhoanLai(`Quản Trị Xoá Hồ Sơ ${tag}`, ["ADMIN", "DATA_TRASH"]);
const B = await gieoTaiKhoanLai(`Bán Hàng Xoá Thử ${tag}`, ["SALES", "SALES_MANAGER", "DATA_TRASH"]);
const NG = await gieoTaiKhoanLai(`Bán Hàng Ngưng Thử ${tag}`, ["SALES", "SALES_MANAGER", "DATA_TRASH"]);

const hinh = (r) => `${r.status} ${JSON.stringify(r.body)}`;
const dung = (r, ma, viec) => assert.equal(r.status, ma, `${viec}: ${hinh(r)}`);
const DA_XOA_410 = { error: { code: "da_xoa", message: CAU_DA_XOA } };
const taoHoSo = async (than) => {
  const r = await call(SALES, "POST", "/api/parties", than);
  dung(r, 201, "tạo hồ sơ");
  return r.body.party;
};
const timThay = async (cookie, id, q) => ((await call(cookie, "GET", `/api/parties?q=${encodeURIComponent(q)}`)).body?.parties ?? []).some((p) => p.id === id);
const dsHoSoDaXoa = async () => {
  const r = await call(SUPER, "GET", "/api/parties/thung-rac");
  dung(r, 200, "Dữ liệu đã xoá — khối Hồ sơ");
  return r.body.hoSo;
};
const dsTaiKhoanDaXoa = async () => {
  const r = await call(SUPER, "GET", "/api/staff/thung-rac");
  dung(r, 200, "Dữ liệu đã xoá — khối Tài khoản");
  return r;
};
const dsTaiKhoan = async () => {
  const r = await call(SUPER, "GET", "/api/staff");
  dung(r, 200, "Quản lý tài khoản");
  return r.body;
};
/** Câu SQL chạy thẳng trên D1 tạm: lỗi (lời báo của D1) hoặc null. */
const loiSql = async (cau) => {
  try {
    await sql(cau.replace(/\s+/g, " ").trim());
    return null;
  } catch (e) {
    return e;
  }
};
/** Câu gác thật của module chủ với tham số ?1 thay bằng chữ (wrangler d1 execute không nhận tham số). */
const thayThamSo = (cau, giaTri) => cau.replaceAll("?1", `'${giaTri}'`);
/** Đổi công tắc «Quyền xoá» theo vai trò qua đường thật: xem trước rồi lưu đúng các con số đã xem (khuôn hộp xác nhận của màn Quản lý tài khoản). */
async function datCongTac(vaiTro, bat) {
  const xt = await call(SUPER, "GET", `/api/staff/quyen-xoa-theo-vai/xem-truoc?vaiTro=${vaiTro}&bat=${bat ? 1 : 0}`);
  dung(xt, 200, `xem trước công tắc ${vaiTro}`);
  const { coThem, matDi, dangXuat, kieuCu, ngung } = xt.body;
  const r = await call(SUPER, "PUT", "/api/staff/quyen-xoa-theo-vai", { vaiTro, bat, xemTruoc: { coThem, matDi, dangXuat, kieuCu, ngung } });
  dung(r, 200, `${bat ? "bật" : "tắt"} công tắc ${vaiTro}`);
}
const congTacKeToan = async () => (await dsTaiKhoan()).quyenXoaTheoVai.find((d) => d.goc === "ACCOUNTING").bat;
/** Tám kiểm dữ liệu của Thùng rác hồ sơ / tài khoản và «Quyền xoá» (cùng câu SQL, cùng hàm đếm với scripts/audit-invariants.mjs) trên D1 của nhóm ⇒ 0. Một lệnh wrangler cho cả tám. */
const MA_KIEM = ["R-PTY-XOA-1", "R-PTY-XOA-2", "R-PTY-XOA-3", "R-STF-DAXOA-1", "R-STF-DAXOA-2", "R-STF-DAXOA-3", "R-STF-XOA-1", "R-STF-XOA-2"];
async function kiemDuLieu(luc) {
  const ds = CHECKS.filter((c) => MA_KIEM.includes(c.code));
  assert.equal(ds.length, MA_KIEM.length, "đủ tám kiểm");
  for (const c of ds) assert.ok(c.mode !== "rows" && typeof c.dem !== "function" && !c.sql.includes("--"), `${c.code}: kiểm một số, gộp được`);
  const [dong] = await sqlRows(`SELECT ${ds.map((c, i) => `(${c.sql}) AS k${i}`).join(", ")}`.replace(/\s+/g, " "));
  ds.forEach((c, i) => assert.equal(demViPham(c, [{ n: dong[`k${i}`] }]), 0, `${c.code} (${luc}): ${c.what}`));
}

// ---- 1) (a, f) Hồ sơ sạch: người có «Quyền xoá» xoá một cá nhân và một tổ chức — lô Xoá hồ sơ (câu gác json_each, câu gác «chưa có tài khoản», dòng Thùng rác, nhật ký) chạy trọn trên D1 ----
const P1 = await taoHoSo({ kind: "PERSON", fullName: `Khách Xoá Thử ${tag}`, contacts: [{ kind: "PHONE", value: randomPhone() }] });
const O1 = await taoHoSo({ kind: "ORGANIZATION", displayName: `Đại Lý Xoá Thử ${tag}` });
assert.ok(await timThay(QT.cookie, P1.id, P1.displayName), "đối chứng: hồ sơ tìm thấy trước khi xoá");
let r = await call(QT.cookie, "POST", `/api/parties/${P1.id}/xoa`, { lyDo: "Nhập trùng hồ sơ thử" });
dung(r, 200, "xoá hồ sơ cá nhân");
r = await call(QT.cookie, "POST", `/api/parties/${O1.id}/xoa`, {}); // lý do không bắt buộc ⇒ cột reason NULL trên D1 thật
dung(r, 200, "xoá hồ sơ tổ chức, không lý do");
r = await call(QT.cookie, "GET", `/api/parties/${P1.id}`);
dung(r, 410, "người xoá mở lại hồ sơ đã xoá");
assert.deepEqual(r.body, DA_XOA_410);
assert.ok(!(await timThay(QT.cookie, P1.id, P1.displayName)), "hồ sơ đã xoá rời ô tìm kiếm");
r = await call(QT.cookie, "POST", `/api/parties/${P1.id}/xoa`, { lyDo: "Xoá lần hai" });
dung(r, 409, "xoá lần hai");
assert.equal(r.body.error.code, "da_xoa");
console.log("✓ (a) người có Quyền xoá xoá hồ sơ cá nhân + tổ chức (lô câu gác chạy trọn trên D1) → 200; mở lại → 410 câu chung; rời ô tìm; xoá lần hai → 409");

// ---- 2) (b) Ghi vào hồ sơ đã xoá: qua cổng ⇒ 410 (kể cả Toàn quyền); câu ghi thẳng chạm trigger 0198 ⇒ lời báo `da_xoa:` --------------------------------------------------------
r = await call(SUPER, "POST", `/api/parties/${P1.id}/contacts`, { kind: "PHONE", value: randomPhone() });
dung(r, 410, "Toàn quyền thêm liên hệ vào hồ sơ đã xoá");
assert.deepEqual(r.body, DA_XOA_410);
const at0 = new Date().toISOString();
let loi = await loiSql(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('${randomUUID()}', '${P1.id}', 'CUSTOMER', '${vnDate(0)}', '${at0}', '${at0}')`);
assert.ok(loi && /da_xoa:/.test(String(loi.message)), `trigger xoa_hs_pty_party_role phải chặn trên D1: ${String(loi?.message).slice(0, 300)}`);
console.log("✓ (b) hồ sơ đã xoá: thêm liên hệ qua cổng → 410; câu chèn thẳng vào pty_party_role → trigger 0198 «da_xoa:»");

// ---- 3) (f) «Dữ liệu đã xoá» khối Hồ sơ: chỉ Toàn quyền; Toàn quyền mở thẳng được (daXoa); khôi phục; khôi phục lần hai 409 ------------------------------------------------------
let hs = await dsHoSoDaXoa();
const dongP1 = hs.find((x) => x.id === P1.id);
const dongO1 = hs.find((x) => x.id === O1.id);
assert.ok(dongP1 && dongP1.tenHienThi === P1.displayName && dongP1.loai === "PERSON" && dongP1.lyDo === "Nhập trùng hồ sơ thử" && dongP1.nguoiXoa.includes(`Quản Trị Xoá Hồ Sơ ${tag}`), `dòng P1: ${JSON.stringify(dongP1)}`);
assert.ok(dongO1 && dongO1.loai === "ORGANIZATION" && dongO1.lyDo === null, `dòng O1 (không lý do ⇒ null): ${JSON.stringify(dongO1)}`);
for (const [ten, ck] of [["Quản trị có Quyền xoá", QT.cookie], ["Quản trị", ADMIN]]) {
  for (const [duong, ma] of [["/api/parties/thung-rac", 200], ["/api/staff/thung-rac", 403]]) assert.equal((await call(ck, "GET", duong)).status, ma, `${ten}: ${duong} (ADR-0291: Quản trị xem khối Hồ sơ, không xem khối Tài khoản)`);
}
r = await call(SUPER, "GET", `/api/parties/${P1.id}`);
dung(r, 200, "Toàn quyền mở thẳng hồ sơ đã xoá");
assert.equal(r.body.daXoa, true);
r = await call(SUPER, "POST", `/api/parties/${P1.id}/khoi-phuc`, { lyDo: "Xoá nhầm, lấy lại" });
dung(r, 200, "khôi phục P1");
r = await call(SUPER, "POST", `/api/parties/${P1.id}/khoi-phuc`, { lyDo: "Lần hai" });
dung(r, 409, "khôi phục lần hai");
assert.equal(r.body.error.code, "khong_o_thung_rac");
dung(await call(SUPER, "POST", `/api/parties/${O1.id}/khoi-phuc`, { lyDo: "Xoá nhầm, lấy lại" }), 200, "khôi phục O1");
dung(await call(QT.cookie, "GET", `/api/parties/${P1.id}`), 200, "người xoá mở lại hồ sơ đã khôi phục");
assert.ok(await timThay(QT.cookie, P1.id, P1.displayName), "hồ sơ khôi phục hiện lại ở ô tìm");
console.log("✓ (f) khối Hồ sơ: Toàn quyền đọc (tên, kiểu, người xoá, lý do / null); Quản trị đọc khối Hồ sơ, 403 khối Tài khoản; Toàn quyền mở thẳng (daXoa), khôi phục 200, lần hai 409");

// ---- 4) (a) Còn vướng: hồ sơ là người đặt của một đơn chưa xoá ⇒ 409 con_vuong; câu gác thật của orders ném trên D1 với đúng dấu; gỡ vướng ⇒ xoá được -------------------------------
const sdtP2 = randomPhone();
const P2 = await taoHoSo({ kind: "PERSON", fullName: `Khách Có Đơn ${tag}`, contacts: [{ kind: "PHONE", value: sdtP2 }] });
r = await call(QT.cookie, "POST", "/api/orders", orderInput({ customerName: P2.displayName, customerPhone: sdtP2, bookerPartyId: P2.id }));
dung(r, 201, "Quản trị lập nháp có người đặt P2");
const donP2 = r.body.order;
r = await call(QT.cookie, "POST", `/api/parties/${P2.id}/xoa`, {});
dung(r, 409, "xoá hồ sơ còn đơn");
assert.equal(r.body.error.code, "con_vuong");
assert.deepEqual(r.body.vuong, [{ ma: "don_chua_xoa", cau: CAU_VUONG_XOA.don_chua_xoa(1) }]);
loi = await loiSql(thayThamSo(gacTuDem("don_chua_xoa", DEM_DON_GAN_HO_SO), JSON.stringify([P2.id])));
assert.ok(loi, "câu gác «đơn gắn với hồ sơ» với điều kiện đúng phải ném trên D1");
assert.equal(loaiVuongXoa(loi), "don_chua_xoa", `lời báo của D1 phải mang dấu don_chua_xoa — ${String(loi).slice(0, 300)}`);
loi = await loiSql(cauGacVuongMau("tap_ho_so_doi", "EXISTS (SELECT 1)")); // dấu chỉ có ở câu gác (không có câu đọc tương ứng)
assert.equal(loaiVuongXoa(loi), "tap_ho_so_doi", `dấu tap_ho_so_doi — ${String(loi).slice(0, 300)}`);
loi = await loiSql(`SELECT json_extract('{}', '${DAU_HO_SO_VUA_GAN_TAI_KHOAN}') WHERE EXISTS (SELECT 1 FROM staff s WHERE s.party_id = '${QT.partyId}')`); // câu gác của staff (GAC_HO_SO_CHUA_CO_TAI_KHOAN)
assert.ok(loi && laHoSoVuaGanTaiKhoan(loi), `câu gác «hồ sơ vừa gắn tài khoản» ném trên D1 với đúng dấu — ${String(loi).slice(0, 300)}`);
dung(await call(QT.cookie, "POST", `/api/orders/${donP2.id}/xoa`, {}), 200, "người lập xoá nháp của P2");
dung(await call(QT.cookie, "POST", `/api/parties/${P2.id}/xoa`, { lyDo: "Khách trùng" }), 200, "xoá P2 sau khi gỡ vướng");
r = await call(SUPER, "POST", `/api/orders/${donP2.id}/khoi-phuc`, { lyDo: "Thử khôi phục đơn trước hồ sơ" });
dung(r, 409, "khôi phục đơn khi người đặt còn ở mục đã xoá");
assert.equal(r.body.error.code, "ho_so_cua_don_da_xoa");
console.log("✓ (a) hồ sơ còn đơn → 409 con_vuong (câu đúng số); câu gác thật ném trên D1 mang dấu (don_chua_xoa, tap_ho_so_doi, hồ sơ vừa gắn tài khoản); gỡ vướng → 200; khôi phục đơn trước hồ sơ → 409");

// ---- 5) (e) Hồ sơ gắn tài khoản: Xoá riêng ⇒ 409 dẫn sang tài khoản -------------------------------------------------------------------------------------------------------
r = await call(QT.cookie, "POST", `/api/parties/${B.partyId}/xoa`, {});
dung(r, 409, "xoá riêng hồ sơ gắn tài khoản");
assert.deepEqual(r.body.error, { code: "ho_so_gan_tai_khoan", message: CAU_TU_CHOI_XOA.ho_so_gan_tai_khoan });
console.log("✓ (e) hồ sơ gắn tài khoản: Xoá riêng → 409 «Hãy xoá tài khoản, không xoá riêng hồ sơ.»");

// ---- 6) (a) Tài khoản còn việc dở ⇒ 409; câu gác thật ném trên D1; gỡ vướng ⇒ lô Xoá tài khoản chạy trọn (người xoá không phải Toàn quyền); (c) phiên đang mở bị đăng xuất ---------
r = await call(B.cookie, "POST", "/api/orders", orderInput({ customerName: `Khách Của B ${tag}`, customerPhone: "0913570004" }));
dung(r, 201, "B lập nháp");
const nhapB = r.body.order;
r = await call(QT.cookie, "POST", `/api/staff/${B.id}/xoa`, {});
dung(r, 409, "xoá tài khoản còn nháp");
assert.equal(r.body.error.code, "con_vuong");
assert.deepEqual(r.body.vuong, [{ ma: "don_dang_lam", cau: CAU_VUONG_XOA.don_dang_lam(1) }]);
loi = await loiSql(thayThamSo(gacTuDem("don_dang_lam", DEM_DON_DANG_LAM), B.id));
assert.equal(loaiVuongXoa(loi), "don_dang_lam", `câu gác «việc dở» với điều kiện đúng ném trên D1 với dấu don_dang_lam — ${String(loi).slice(0, 300)}`);
dung(await call(B.cookie, "POST", `/api/orders/${nhapB.id}/xoa`, {}), 200, "B tự xoá nháp của mình");
dung(await call(B.cookie, "GET", "/api/auth/me"), 200, "đối chứng: phiên của B đang mở");
r = await call(QT.cookie, "POST", `/api/staff/${B.id}/xoa`, {}); // không lý do ⇒ reason NULL
dung(r, 200, "người có Quyền xoá xoá tài khoản B");
dung(await call(B.cookie, "GET", "/api/auth/me"), 401, "phiên đang mở của tài khoản vừa xoá ở lần gọi kế tiếp");
r = await call(QT.cookie, "POST", `/api/staff/${B.id}/xoa`, {});
dung(r, 409, "xoá tài khoản lần hai");
assert.equal(r.body.error.code, "da_xoa");
console.log("✓ (a, c) tài khoản còn nháp → 409 con_vuong; câu gác thật ném trên D1 (don_dang_lam); gỡ vướng → lô Xoá tài khoản chạy trọn 200; phiên đang mở → 401 lần gọi kế; lần hai 409");

// ---- 7) (c) Đăng nhập PIN: tài khoản đã xoá trả GIỐNG HỆT tài khoản ngưng (cùng bộ quyền) --------------------------------------------------------------------------------------
dung(await call(SUPER, "PATCH", `/api/staff/${NG.id}`, { active: false }), 200, "ngưng NG");
const dangNhap = async (tk) => {
  const x = await login(tk.phone, tk.pin, freshIp());
  return { status: x.status, body: x.body, coCookie: x.cookie !== null };
};
const lNg = await dangNhap(NG);
const lXo = await dangNhap(B);
assert.ok(lNg.status >= 400, `tài khoản ngưng không đăng nhập được: ${JSON.stringify(lNg)}`);
assert.deepEqual(lXo, lNg, "đăng nhập PIN của tài khoản đã xoá phải giống hệt tài khoản ngưng");
console.log(`✓ (c) đăng nhập PIN: tài khoản đã xoá trả giống hệt tài khoản ngưng (${lNg.status} ${JSON.stringify(lNg.body)})`);

// ---- 8) (b, e, f) Tài khoản đã xoá: cổng ghi 410; trigger chặn mở lại / thêm quyền bằng SQL; khối Tài khoản; hồ sơ của nó khôi phục riêng ⇒ 409 -------------------------------------
r = await call(SUPER, "PATCH", `/api/staff/${B.id}`, { active: true });
dung(r, 410, "Toàn quyền «Kích hoạt lại» tài khoản đã xoá");
assert.deepEqual(r.body, DA_XOA_410);
loi = await loiSql(`UPDATE staff SET active = 1 WHERE id = '${B.id}'`);
assert.ok(loi && /da_xoa:/.test(String(loi.message)), `trigger xoa_tk_khong_mo_lai: ${String(loi?.message).slice(0, 300)}`);
const at1 = new Date().toISOString();
loi = await loiSql(`INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at) VALUES ('${randomUUID()}', '${B.id}', 'ACCOUNTING', '${at1}', '${at1}', '${at1}')`);
assert.ok(loi && /da_xoa:/.test(String(loi.message)), `trigger xoa_tk_stf_permission: ${String(loi?.message).slice(0, 300)}`);
const tkr = await dsTaiKhoanDaXoa();
const dongB = tkr.body.taiKhoan.find((x) => x.id === B.id);
assert.ok(dongB && dongB.tenHienThi === `Bán Hàng Xoá Thử ${tag}` && dongB.hoSoId === B.partyId && dongB.lyDo === null && dongB.nguoiXoa.includes(`Quản Trị Xoá Hồ Sơ ${tag}`), `dòng B: ${JSON.stringify(dongB)}`);
assert.ok(!JSON.stringify(tkr.body).includes(B.phone), "khối Tài khoản không có số điện thoại");
assert.ok(!(await dsHoSoDaXoa()).some((x) => x.id === B.partyId), "hồ sơ của tài khoản đã xoá nằm ở khối Tài khoản, không ở khối Hồ sơ");
assert.ok(!(await dsTaiKhoan()).staff.some((s) => s.id === B.id), "Quản lý tài khoản không liệt kê tài khoản đã xoá");
dung(await call(QT.cookie, "GET", `/api/parties/${B.partyId}`), 410, "hồ sơ của tài khoản đã xoá: người không phải Toàn quyền");
r = await call(SUPER, "GET", `/api/parties/${B.partyId}`);
dung(r, 200, "Toàn quyền mở thẳng hồ sơ của tài khoản đã xoá");
assert.equal(r.body.daXoa, true);
r = await call(SUPER, "POST", `/api/parties/${B.partyId}/khoi-phuc`, { lyDo: "Thử khôi phục riêng hồ sơ" });
dung(r, 409, "khôi phục riêng hồ sơ của tài khoản đã xoá");
assert.deepEqual(r.body.error, { code: "khoi_phuc_qua_tai_khoan", message: CAU_KHOI_PHUC_QUA_TAI_KHOAN });
console.log("✓ (b, e, f) tài khoản đã xoá: «Kích hoạt lại» → 410; SQL mở lại / thêm quyền → trigger «da_xoa:»; khối Tài khoản có dòng (hoSoId, lý do null, không SĐT); hồ sơ của nó không ở khối Hồ sơ; khôi phục riêng hồ sơ → 409");

// ---- 9) (d) Khôi phục tài khoản: vẫn ngưng; «Quyền xoá» theo công tắc vai trò HIỆN HÀNH. Tài khoản có vai Kế toán (chỉ tài khoản có vai nội bộ chịu công tắc — tài khoản kiểu cũ thì không) ----
const congTacGoc = await congTacKeToan();
let congTacDaDoi = false;
try {
  r = await call(SUPER, "POST", "/api/staff", { taoHoSoMoi: true, fullName: `Kế Toán Xoá Thử ${tag}`, phone: randomPhone(), roles: ["ACCOUNTANT"] });
  dung(r, 201, "Toàn quyền tạo tài khoản vai Kế toán");
  const KT = { id: r.body.staff.id, phone: r.body.staff.phone, pin: r.body.pin };
  const coQuyenXoa = async (id) => (await dsTaiKhoan()).staff.find((s) => s.id === id)?.permissions.includes("DATA_TRASH");
  assert.equal(await coQuyenXoa(KT.id), congTacGoc, "đối chứng: lúc tạo, «Quyền xoá» theo công tắc Kế toán");
  dung(await call(SUPER, "POST", `/api/staff/${KT.id}/xoa`, { lyDo: "Thử khôi phục theo công tắc" }), 200, "Toàn quyền xoá tài khoản Kế toán (tài khoản giữ tiền)");
  await datCongTac("ACCOUNTING", !congTacGoc); // đổi công tắc khi tài khoản đang ở mục đã xoá: lô đổi công tắc không chạm nó (trigger 0198 sẽ chặn nếu chạm)
  congTacDaDoi = true;

  await kiemDuLieu("khi P2, B, Kế toán đang ở mục đã xoá");
  console.log("✓ tám kiểm R-PTY-XOA-*, R-STF-DAXOA-*, R-STF-XOA-* = 0 khi hồ sơ, tài khoản đang ở mục đã xoá");

  r = await call(SUPER, "POST", `/api/staff/${KT.id}/khoi-phuc`, { lyDo: "Xoá nhầm, lấy lại" });
  dung(r, 200, "khôi phục tài khoản Kế toán");
  const dongKT = (await dsTaiKhoan()).staff.find((s) => s.id === KT.id);
  assert.ok(dongKT, "tài khoản khôi phục hiện lại ở Quản lý tài khoản");
  assert.equal(dongKT.active, false, "khôi phục KHÔNG bật lại tài khoản (ADR-0164 Đ5)");
  assert.equal(dongKT.permissions.includes("DATA_TRASH"), !congTacGoc, "«Quyền xoá» theo công tắc lúc KHÔI PHỤC, không theo lúc xoá");
  assert.deepEqual(await dangNhap(KT), lNg, "tài khoản vừa khôi phục vẫn ngưng: đăng nhập giống hệt tài khoản ngưng");
  console.log(`✓ (d) khôi phục tài khoản: vẫn ngưng (đăng nhập như tài khoản ngưng); «Quyền xoá» theo công tắc hiện hành (${congTacGoc ? "tắt" : "bật"} lúc khôi phục ⇒ ${congTacGoc ? "không có" : "có"} mã)`);

  r = await call(SUPER, "POST", `/api/staff/${B.id}/khoi-phuc`, { lyDo: "Xoá nhầm, lấy lại" });
  dung(r, 200, "khôi phục B");
  r = await call(SUPER, "POST", `/api/staff/${B.id}/khoi-phuc`, { lyDo: "Lần hai" });
  dung(r, 409, "khôi phục B lần hai");
  assert.equal(r.body.error.code, "khong_o_thung_rac");
  assert.equal((await dsTaiKhoan()).staff.find((s) => s.id === B.id)?.active, false, "B vẫn ngưng sau khôi phục");
  assert.deepEqual(await dangNhap(B), lNg, "B vừa khôi phục vẫn ngưng");
  dung(await call(QT.cookie, "GET", `/api/parties/${B.partyId}`), 200, "hồ sơ của B trở lại cùng tài khoản");
  console.log("✓ (d) khôi phục B (cùng hồ sơ) 200, lần hai 409; vẫn ngưng; hồ sơ mở lại được");
} finally {
  if (congTacDaDoi) await datCongTac("ACCOUNTING", congTacGoc);
}
assert.equal(await congTacKeToan(), congTacGoc, "công tắc Kế toán trả về giá trị lúc đầu");

// ---- 10) Dọn: khôi phục P2 rồi đơn của nó, nháp của B; kiểm dữ liệu cuối ----------------------------------------------------------------------------------------------------
dung(await call(SUPER, "POST", `/api/parties/${P2.id}/khoi-phuc`, { lyDo: "Dọn dữ liệu thử" }), 200, "khôi phục P2");
dung(await call(SUPER, "POST", `/api/orders/${donP2.id}/khoi-phuc`, { lyDo: "Dọn dữ liệu thử" }), 200, "khôi phục đơn của P2 sau hồ sơ");
dung(await call(SUPER, "POST", `/api/orders/${nhapB.id}/khoi-phuc`, { lyDo: "Dọn dữ liệu thử" }), 200, "khôi phục nháp của B");
assert.deepEqual((await dsHoSoDaXoa()).filter((x) => [P1.id, O1.id, P2.id].includes(x.id)), [], "không còn hồ sơ thử ở mục đã xoá");
assert.ok(!(await dsTaiKhoanDaXoa()).body.taiKhoan.some((x) => x.id === B.id), "không còn tài khoản thử ở mục đã xoá");
await kiemDuLieu("sau khi dọn");
console.log("✓ dọn: P2 → đơn của P2 → nháp của B khôi phục 200; công tắc Kế toán về như cũ; tám kiểm dữ liệu = 0");
