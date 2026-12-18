// MẶC ĐỊNH ĐƠN PHẢI ĐƯỢC NGƯỜI PHỤ TRÁCH DUYỆT (ADR-0276, chủ duyệt 18/12/2026) trên API THẬT (wrangler dev, D1 local tạm). Khuôn tests/e2e/gui-don.mjs. Các ca theo tiêu chí nghiệm thu của ADR:
//   (1) Đối tác «Gửi đơn» dịch vụ KHÔNG có dòng cờ ⇒ nhánh A, đơn chưa xác nhận, chưa giữ vé; người giữ ô xét duyệt có tin «đang chờ xác nhận», thấy đơn NGAY ở «Đơn chờ xác nhận»
//       và ở thẻ «Đơn chưa có người phụ trách» (Đ1, Đ3 — không chờ 15 phút giờ hành chính)
//   (2) Bán hàng bấm «Còn vé» ⇒ đơn đã xác nhận, người bấm là người phụ trách, vé được giữ; đơn rời cả hai danh sách
//   (3) Bán hàng tự lập đơn, không mời ai, bấm «Xác nhận» ⇒ 200 một lần, thành người phụ trách, không ai nhận tin «chờ xác nhận»; công tắc tự xác nhận nội bộ Tắt ⇒ 409 đòi gửi chờ (Đ2)
//   (4) Thực tập lập đơn rồi bấm «Xác nhận» ⇒ 409 confirm_request_required, câu hướng dẫn «Gửi kiểm vé»
//   (5) đường miễn: gạt TẮT kiểm vé cho dịch vụ ở màn cài đặt (ghi dòng «không cần») ⇒ Đối tác gửi là xác nhận ngay (nhánh B), đơn vào thẻ «chưa có người phụ trách» ngay
//   (6) đơn có mời X ⇒ vào thẻ ngay; trong thời gian ưu tiên của X, Bán hàng khác không nhận, không duyệt được; X duyệt ⇒ X là người phụ trách
// D1 chung với kịch bản khác: mã danh mục giả RIÊNG ZPT1 (KHÔNG BAO GIỜ đặt cờ — luôn theo mặc định «cần») và ZPT2 (gạt «không cần» qua route thật; chạy lại thì đã ở trạng thái đó);
// lô vé riêng của ZPT1; tài khoản Đối tác / Thực tập / Bán hàng Y dùng một lần. Công tắc tự xác nhận trả về giá trị đầu ở `finally`. Cuối kịch bản không để lại đơn đang chờ
// hay đơn chưa có người phụ trách (kẻo làm lệch danh sách của kịch bản sau). Ngày đi ≥ 3 ngày (không dính hạn chốt đón).
import assert from "node:assert/strict";
import { ACCOUNTS, call, catalogService, ensureFakeCatalog, gieoTaiKhoanLai, orderInput, session, sql, sqlRows, vnDate } from "./lib.mjs";

await ensureFakeCatalog();
const AT = "'2026-01-01T00:00:00.000Z'";
await sql(`INSERT INTO catalog_item (code,name,unit,price_adult,price_child,price_senior,price_infant,note_child,note_senior,note_infant,sheet_row,in_sheet,first_seen_at,updated_at) VALUES
  ('ZPT1','Dịch vụ theo mặc định thử','perPax',100000,NULL,NULL,NULL,NULL,NULL,NULL,93,1,${AT},${AT}),('ZPT2','Dịch vụ được miễn kiểm vé thử','perPax',100000,NULL,NULL,NULL,NULL,NULL,NULL,94,1,${AT},${AT})
  ON CONFLICT(code) DO UPDATE SET name = excluded.name, price_adult = excluded.price_adult, in_sheet = 1`);
// Tiền đề của cả kịch bản: ZPT1 không có dòng cờ nào (dịch vụ riêng lẫn nhóm) — đúng «dịch vụ theo mặc định» của ADR-0276 Đ1.
assert.equal((await sqlRows("SELECT count(*) AS n FROM ord_service_confirm_flag WHERE scope = 'SERVICE' AND code = 'ZPT1'"))[0].n, 0, "ZPT1 không được có dòng cờ nào");
assert.equal((await sqlRows("SELECT count(*) AS n FROM v_ctl_service_group WHERE catalog_code = 'ZPT1'"))[0].n, 0, "ZPT1 không thuộc nhóm nào");

const tag = Date.now().toString(36);
const SALES = await session(ACCOUNTS.salesA); // Bán hàng tự lập đơn
const SALES_B = await session(ACCOUNTS.salesB); // X — người duyệt / người được mời
const ADMIN = await session(ACCOUNTS.admin);
const ACC = await session(ACCOUNTS.accountant);
const SUPER = await session(ACCOUNTS.superAdmin);
const Y = await gieoTaiKhoanLai(`Bán hàng Y duyệt đơn ${tag}`, ["SALES"]); // Bán hàng khác (không được mời)
const DOI_TAC = await gieoTaiKhoanLai(`Đối tác duyệt đơn ${tag}`, ["PARTNER"]);
const THUC_TAP = await gieoTaiKhoanLai(`Thực tập duyệt đơn ${tag}`, ["INTERN"]);
const idCua = async (phone) => (await sqlRows(`SELECT id FROM staff WHERE phone = '${phone}'`))[0].id;
const partyCua = async (staffId) => (await sqlRows(`SELECT party_id FROM staff WHERE id = '${staffId}'`))[0].party_id;
const ID_A = await idCua(ACCOUNTS.salesA.phone);
const ID_B = await idCua(ACCOUNTS.salesB.phone);

const URL_CD = "/api/cai-dat/xac-nhan-don";
const ngay = vnDate(3);
const dichVu = (ma) => catalogService({ catalogCode: ma, catalogPriceSeen: { adult: 100000 }, pax: { adult: 2 }, departDate: ngay });
const lap = async (who, ma, extra = {}) => {
  const r = await call(who, "POST", "/api/orders", orderInput({ customerName: `Khách Duyệt Đơn E2E ${tag}`, customerPhone: "0913571357", services: [dichVu(ma)], ...extra }));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.order;
};
const guiDon = (who, id) => call(who, "POST", `/api/orders/${id}/gui-don`, {});
const status = (who, id, s, extra = {}) => call(who, "POST", `/api/orders/${id}/status`, { status: s, ...extra });
const nhan = (who, id) => call(who, "POST", `/api/orders/${id}/ban-hang/nhan`, {});
const trangThai = async (id) => (await sqlRows(`SELECT status FROM orders WHERE id = '${id}'`))[0].status;
const chuO = async (id) => (await sqlRows(`SELECT party_id FROM dsp_sales_owner WHERE order_id = '${id}' AND valid_to_at IS NULL`))[0]?.party_id ?? null;
const yeuCauMo = async (id) => (await sqlRows(`SELECT id FROM ord_confirm_request WHERE order_id = '${id}' AND decided_at IS NULL`))[0]?.id ?? null;
const veGiu = async (id) => Number((await sqlRows(`SELECT count(*) AS n FROM vdt_allocation WHERE order_id = '${id}' AND released_at IS NULL`))[0].n);
const sqlMoc = async (id) => (await sqlRows(`SELECT updated_at AS u FROM orders WHERE id = '${id}'`))[0].u;
const quyet = async (who, id, ketQua) => call(who, "POST", `/api/orders/${id}/quyet-dinh`, { ketQua, yeuCauId: await yeuCauMo(id), updatedAt: await sqlMoc(id) });
const choXacNhan = async (who) => { const r = await call(who, "GET", "/api/orders/cho-xac-nhan"); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body.don.map((d) => d.orderId); };
const the = async (who) => { const r = await call(who, "GET", "/api/orders/chua-co-ban-hang"); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
const trongThe = async (who, id) => (await the(who)).don.some((d) => d.orderId === id);
const tinCho = async (who, maDon) => (await call(who, "GET", "/api/thong-bao?ngan=cua-toi")).body.tin.filter((t) => t.loai === "cho_xac_nhan" && t.maDon === maDon).map((t) => t.cau);
const datCongTac = (bat) => call(SUPER, "POST", URL_CD, { tuXacNhanNoiBo: bat });
let r;

// ZPT1 «Có vé» + lô 2 vé riêng: để thấy đơn đang chờ CHƯA giữ vé và lúc duyệt mới giữ (ADR-0153 không đổi — chỉ dời về lúc người phụ trách duyệt).
assert.equal((await call(ADMIN, "POST", "/api/catalog/co-ve", { pham: "SERVICE", ma: "ZPT1", coVe: true })).status, 200);
const PNG = (n) => { const u = new Uint8Array(40); u.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 0, 0, n, n]); u.set(new TextEncoder().encode(tag), 20); return Buffer.from(u).toString("base64"); };
const lo = await call(SALES, "POST", "/api/ve/lo", { catalogCode: "ZPT1", nhomKhach: "ADULT", tenSanPham: "Vé duyệt đơn e2e" });
assert.equal(lo.status, 201, JSON.stringify(lo.body));
r = await call(SALES, "POST", `/api/ve/lo/${lo.body.loId}/ve`, { ve: [1, 2].map((i) => ({ noiDung: PNG(i), maVe: `E2EPT.${tag}.${i}`, tuNgay: vnDate(-1), denNgay: vnDate(60) })) });
assert.equal(r.body?.themDuoc, 2, JSON.stringify(r.body));
assert.equal((await call(SALES, "POST", `/api/ve/lo/${lo.body.loId}/xac-nhan`, {})).status, 200);

const dauCongTac = (await call(SUPER, "GET", URL_CD)).body.tuXacNhanNoiBo;
assert.equal((await datCongTac(true)).status, 200);
const donDeLai = []; // đơn đã xác nhận còn chưa có người phụ trách — nhận ở `finally` để không lọt sang thẻ của kịch bản sau

try {
  // ---- (1) Đối tác gửi đơn dịch vụ theo mặc định ⇒ chờ duyệt; hiện ngay ở hai nơi -------------------------------------------------------------------------------
  const a = await lap(DOI_TAC.cookie, "ZPT1");
  r = await guiDon(DOI_TAC.cookie, a.id);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.deepEqual([r.body.nhanh, r.body.thongBao], ["A", "Đơn của bạn đã được gửi và chờ xác nhận"]);
  assert.deepEqual(r.body.yeuCau.vi, ["DICH_VU"], "mặc định dùng lại mã lý do DICH_VU");
  assert.equal(await trangThai(a.id), "draft");
  assert.ok(await yeuCauMo(a.id), "có đúng một yêu cầu đang mở");
  assert.equal(await veGiu(a.id), 0, "đơn đang chờ chưa giữ vé");
  assert.equal(await chuO(a.id), null);
  for (const [ten, who] of [["Bán hàng A", SALES], ["Bán hàng B", SALES_B], ["Quản trị", ADMIN], ["Quản trị hệ thống", SUPER]]) {
    assert.ok((await choXacNhan(who)).includes(a.id), `${ten}: đơn ở «Đơn chờ xác nhận»`);
    assert.ok(await trongThe(who, a.id), `${ten}: đơn ở thẻ «chưa có người phụ trách» NGAY, không chờ 15 phút`);
    assert.deepEqual(await tinCho(who, a.orderCode), [`Đơn ${a.orderCode} đang chờ xác nhận`], `${ten}: có tin chờ xác nhận ở «Của tôi»`);
  }
  assert.ok(await trongThe(DOI_TAC.cookie, a.id), "người lập cũng thấy đơn mình ở thẻ");
  r = await the(ACC);
  assert.ok(!r.don.some((d) => d.orderId === a.id) && r.soDonChoXacNhanAn >= 1, "Kế toán: đơn chờ chỉ là con số (phần «ai thấy» không đổi)");
  r = await status(DOI_TAC.cookie, a.id, "confirmed");
  assert.equal(r.status, 409, `đang chờ thì người lập không tự xác nhận: ${JSON.stringify(r.body)}`);
  console.log("✓ (1) Đối tác gửi đơn dịch vụ không có dòng cờ → 201 nhánh A, đơn nháp, chưa giữ vé; người xét duyệt thấy ngay ở danh sách chờ, ở thẻ chưa có người phụ trách, có tin");

  // ---- (2) Bán hàng bấm «Còn vé» ⇒ xác nhận, người bấm phụ trách, giữ vé; rời hai danh sách -------------------------------------------------------------------
  r = await quyet(SALES_B, a.id, "CON_VE");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await trangThai(a.id), "confirmed");
  assert.equal(await chuO(a.id), await partyCua(ID_B), "người bấm «Còn vé» là người phụ trách");
  assert.equal(await veGiu(a.id), 2, "vé được giữ lúc duyệt");
  for (const [ten, who] of [["Bán hàng A", SALES], ["Bán hàng B", SALES_B], ["Quản trị", ADMIN]]) {
    assert.ok(!(await choXacNhan(who)).includes(a.id), `${ten}: rời danh sách chờ`);
    assert.ok(!(await trongThe(who, a.id)), `${ten}: rời thẻ chưa có người phụ trách`);
  }
  console.log("✓ (2) Bán hàng bấm Còn vé → đơn đã xác nhận, người bấm là người phụ trách, giữ 2 vé; đơn rời cả hai danh sách");

  // ---- (3) Bán hàng tự lập, không mời ai ⇒ một lần bấm, thành người phụ trách; công tắc Tắt ⇒ 409 -------------------------------------------------------------
  const b = await lap(SALES, "ZPT1");
  r = await call(SALES, "GET", `/api/orders/${b.id}`);
  assert.equal(r.body.xacNhan?.canXacNhan, false, "khối xác nhận: người được tự quyết không phải gửi chờ ⇒ trang đơn hiện «Xác nhận»");
  r = await status(SALES, b.id, "confirmed");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await trangThai(b.id), "confirmed");
  assert.equal(await chuO(b.id), await partyCua(ID_A), "người bấm «Xác nhận» là người phụ trách");
  assert.equal(Number((await sqlRows(`SELECT count(*) AS n FROM ord_confirm_request WHERE order_id = '${b.id}'`))[0].n), 0, "không mở yêu cầu nào");
  for (const [ten, who] of [["Bán hàng B", SALES_B], ["Quản trị", ADMIN]]) assert.deepEqual(await tinCho(who, b.orderCode), [], `${ten}: không nhận tin chờ xác nhận`);
  assert.ok(!(await trongThe(SALES_B, b.id)), "đơn đã có người phụ trách không vào thẻ");
  assert.equal((await datCongTac(false)).status, 200);
  const c = await lap(SALES, "ZPT1");
  r = await call(SALES, "GET", `/api/orders/${c.id}`);
  assert.equal(r.body.xacNhan?.canXacNhan, true, "công tắc Tắt: trang đơn hiện «Gửi kiểm vé»");
  r = await status(SALES, c.id, "confirmed");
  assert.deepEqual([r.status, r.body.error?.code], [409, "confirm_request_required"], `công tắc Tắt: ${JSON.stringify(r.body)}`);
  assert.equal(await trangThai(c.id), "draft");
  assert.equal(await chuO(c.id), null);
  assert.equal((await datCongTac(true)).status, 200);
  r = await status(SALES, c.id, "cancelled", { lyDo: "KHACH_DOI_Y" }); // dọn: nháp không dùng nữa
  assert.equal(r.status, 200, JSON.stringify(r.body));
  console.log("✓ (3) Bán hàng tự lập, không mời ai: Xác nhận 200 một lần, thành người phụ trách, không ai nhận tin chờ; công tắc tự xác nhận Tắt → 409 confirm_request_required");

  // ---- (4) Thực tập ⇒ 409, câu hướng dẫn «Gửi kiểm vé» ----------------------------------------------------------------------------------------------------------
  const d = await lap(THUC_TAP.cookie, "ZPT1");
  r = await status(THUC_TAP.cookie, d.id, "confirmed");
  assert.deepEqual([r.status, r.body.error?.code], [409, "confirm_request_required"], JSON.stringify(r.body));
  assert.match(r.body.error.message, /Gửi kiểm vé/);
  assert.equal(await trangThai(d.id), "draft");
  r = await call(THUC_TAP.cookie, "POST", `/api/orders/${d.id}/gui-xac-nhan`, {});
  assert.equal(r.status, 201, `Thực tập gửi kiểm vé: ${JSON.stringify(r.body)}`);
  assert.ok((await choXacNhan(SALES_B)).includes(d.id));
  r = await quyet(ADMIN, d.id, "HET_VE"); // dọn: không để lại đơn đang chờ (Hết vé: máy chủ tự gán lý do)
  assert.equal(r.status, 200, `dọn đơn Thực tập: ${JSON.stringify(r.body)}`);
  console.log("✓ (4) Thực tập bấm Xác nhận → 409 confirm_request_required (câu «Gửi kiểm vé»); gửi kiểm vé được");

  // ---- (5) đường miễn: gạt tắt kiểm vé ở màn cài đặt ⇒ Đối tác gửi là xác nhận ngay; vào thẻ ngay ------------------------------------------------------------
  r = await call(SUPER, "POST", URL_CD, { pham: "SERVICE", ma: "ZPT2", canXacNhan: false });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.dongCo.some((x) => x.pham === "SERVICE" && x.ma === "ZPT2" && x.canXacNhan === false), "gạt tắt một dịch vụ đang theo mặc định phải GHI được dòng «không cần»");
  assert.ok(!r.body.dongCo.some((x) => x.ma === "ZPT1"), "ZPT1 vẫn không có dòng cờ nào");
  const e = await lap(DOI_TAC.cookie, "ZPT2");
  r = await guiDon(DOI_TAC.cookie, e.id);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.nhanh, "B");
  assert.equal(await trangThai(e.id), "confirmed");
  assert.equal(await chuO(e.id), null, "Đối tác không thành người phụ trách");
  donDeLai.push(e.id);
  for (const [ten, who] of [["Bán hàng B", SALES_B], ["Quản trị", ADMIN], ["Quản trị hệ thống", SUPER]]) assert.ok(await trongThe(who, e.id), `${ten}: đơn tự xác nhận vào thẻ chưa có người phụ trách ngay`);
  console.log("✓ (5) dịch vụ có dòng «không cần» ghi rõ: Đối tác gửi → 200 nhánh B, đơn đã xác nhận; vào thẻ chưa có người phụ trách ngay");

  // ---- (6) đơn có mời X ⇒ vào thẻ ngay; trong ưu tiên, Bán hàng khác không nhận / không duyệt được -----------------------------------------------------------
  const f = await lap(SALES, "ZPT1", { banHangMoiStaffId: ID_B });
  r = await status(SALES, f.id, "confirmed");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await chuO(f.id), null, "đã mời đồng nghiệp ⇒ như trước: người bấm KHÔNG tự thành người phụ trách");
  donDeLai.push(f.id);
  for (const [ten, who] of [["người lập", SALES], ["X", SALES_B], ["Bán hàng Y", Y.cookie], ["Quản trị", ADMIN]]) assert.ok(await trongThe(who, f.id), `${ten}: thẻ có đơn ngay dù đang có người được mời`);
  r = await nhan(Y.cookie, f.id);
  assert.deepEqual([r.status, r.body.error?.code], [409, "dang_cho_nguoi_khac"], `Bán hàng khác trong ưu tiên: ${JSON.stringify(r.body)}`);
  r = await nhan(SALES_B, f.id);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await chuO(f.id), await partyCua(ID_B));
  assert.ok(!(await trongThe(ADMIN, f.id)), "X nhận xong: đơn rời thẻ");
  // đơn Đối tác gửi CHỜ DUYỆT có mời X: trong ưu tiên chỉ X (và Quản trị, Quản trị hệ thống) duyệt được
  const g = await lap(DOI_TAC.cookie, "ZPT1", { banHangMoiStaffId: ID_B });
  r = await guiDon(DOI_TAC.cookie, g.id);
  assert.deepEqual([r.status, r.body.nhanh], [201, "A"], JSON.stringify(r.body));
  assert.ok(await trongThe(Y.cookie, g.id), "đơn chờ có mời X cũng vào thẻ ngay");
  r = await quyet(Y.cookie, g.id, "CON_VE");
  assert.deepEqual([r.status, r.body.error?.code], [409, "dang_cho_nguoi_khac"], `Bán hàng khác duyệt trong ưu tiên: ${JSON.stringify(r.body)}`);
  assert.equal(await trangThai(g.id), "draft");
  r = await quyet(SALES_B, g.id, "CON_VE");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await chuO(g.id), await partyCua(ID_B), "X duyệt ⇒ X là người phụ trách");
  console.log("✓ (6) đơn có mời X: vào thẻ ngay; trong ưu tiên Bán hàng khác 409 dang_cho_nguoi_khac (nhận lẫn duyệt); X nhận / duyệt → X là người phụ trách");
} finally {
  // Trả công tắc; nhận nốt các đơn đã xác nhận còn trống người phụ trách (Quản trị nhận thay được cả trong ưu tiên) để thẻ của kịch bản sau không dính đơn của kịch bản này.
  await datCongTac(dauCongTac);
  for (const id of donDeLai) if ((await chuO(id)) === null) await nhan(ADMIN, id);
}
console.log("✓ nguoi-phu-trach-duyet-don: mặc định đơn phải được người phụ trách duyệt; người được tự quyết bấm một lần; thẻ Trang chủ nhận đơn ngay (ADR-0276)");
