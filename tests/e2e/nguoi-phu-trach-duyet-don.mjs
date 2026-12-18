// VÉ THÔNG THƯỜNG KHÔNG CẦN NGƯỜI PHỤ TRÁCH DUYỆT (ADR-0277 Đ1, chủ duyệt 19/12/2026 — thu hồi Đ1, Đ2 của ADR-0276, giữ Đ3) trên API THẬT (wrangler dev, D1 local tạm). Khuôn tests/e2e/gui-don.mjs.
//   (1) Đối tác «Gửi đơn» dịch vụ KHÔNG có dòng cờ ⇒ nhánh B: đơn được xác nhận ngay, máy giữ vé, ô người phụ trách trống; đơn có NGAY ở thẻ «Đơn chưa có người phụ trách» (ADR-0276 Đ3),
//       không ở «Đơn chờ xác nhận»; Bán hàng có tin «Có đơn mới <mã>, chưa có Hướng dẫn viên» ở «Của tôi» (tiêu chí 1, 2)
//   (2) dịch vụ được gạt BẬT «Cần kiểm vé» (gạt một lần là ghi dòng «cần») ⇒ Đối tác gửi thì đơn chờ, người xét duyệt có tin «đang chờ xác nhận»; «Còn vé» ⇒ đã xác nhận, người bấm
//       là người phụ trách; «Hết vé» ⇒ đã huỷ, lý do Hết chỗ (Đ1 điểm 5, 8)
//   (3) Bán hàng tự lập đơn vé thông thường, không mời ai, bấm «Xác nhận» ⇒ 200, ô người phụ trách TRỐNG, đơn vào thẻ; công tắc tự kiểm vé Tắt không đổi điều này (Đ1 điểm 4)
//   (4) Thực tập tự xác nhận được đơn vé thông thường (Đ1 điểm 3)
//   (5) đơn có mời X ⇒ vào thẻ ngay; trong thời gian ưu tiên của X, Bán hàng khác chưa nhận được; X nhận ⇒ X là người phụ trách (ADR-0142, ADR-0276 Đ3 — không đổi)
// D1 chung với kịch bản khác: mã danh mục giả RIÊNG ZPT1 (KHÔNG BAO GIỜ đặt cờ) và ZPT2 (gạt bật qua route thật, gạt tắt lại ở `finally`); lô vé riêng của ZPT1; tài khoản Đối tác /
// Thực tập / Bán hàng Y dùng một lần. Công tắc tự kiểm vé trả về giá trị đầu ở `finally`. Cuối kịch bản không để lại đơn đang chờ hay đơn chưa có người phụ trách (kẻo làm lệch
// danh sách của kịch bản sau). Ngày đi ≥ 3 ngày (không dính hạn chốt đón). (Tên tệp giữ từ ADR-0276 để sổ thứ tự và sổ đo giờ không phải đổi.)
import assert from "node:assert/strict";
import { ACCOUNTS, call, catalogService, ensureFakeCatalog, gieoTaiKhoanLai, orderInput, session, sql, sqlRows, vnDate } from "./lib.mjs";

await ensureFakeCatalog();
const AT = "'2026-01-01T00:00:00.000Z'";
await sql(`INSERT INTO catalog_item (code,name,unit,price_adult,price_child,price_senior,price_infant,note_child,note_senior,note_infant,sheet_row,in_sheet,first_seen_at,updated_at) VALUES
  ('ZPT1','Vé thông thường thử','perPax',100000,NULL,NULL,NULL,NULL,NULL,NULL,93,1,${AT},${AT}),('ZPT2','Vé cần kiểm thử','perPax',100000,NULL,NULL,NULL,NULL,NULL,NULL,94,1,${AT},${AT})
  ON CONFLICT(code) DO UPDATE SET name = excluded.name, price_adult = excluded.price_adult, in_sheet = 1`);
// Tiền đề của cả kịch bản: ZPT1 không có dòng cờ nào (dịch vụ riêng lẫn nhóm) — đúng «vé thông thường» của ADR-0277 Đ1 điểm 1.
assert.equal((await sqlRows("SELECT count(*) AS n FROM ord_service_confirm_flag WHERE scope = 'SERVICE' AND code = 'ZPT1'"))[0].n, 0, "ZPT1 không được có dòng cờ nào");
assert.equal((await sqlRows("SELECT count(*) AS n FROM v_ctl_service_group WHERE catalog_code = 'ZPT1'"))[0].n, 0, "ZPT1 không thuộc nhóm nào");

const tag = Date.now().toString(36);
const SALES = await session(ACCOUNTS.salesA); // Bán hàng tự lập đơn
const SALES_B = await session(ACCOUNTS.salesB); // X — người duyệt / người được mời
const ADMIN = await session(ACCOUNTS.admin);
const ACC = await session(ACCOUNTS.accountant);
const SUPER = await session(ACCOUNTS.superAdmin);
const Y = await gieoTaiKhoanLai(`Bán hàng Y vé thường ${tag}`, ["SALES"]); // Bán hàng khác (không được mời)
const DOI_TAC = await gieoTaiKhoanLai(`Đối tác vé thường ${tag}`, ["PARTNER"]);
const THUC_TAP = await gieoTaiKhoanLai(`Thực tập vé thường ${tag}`, ["INTERN"]);
const idCua = async (phone) => (await sqlRows(`SELECT id FROM staff WHERE phone = '${phone}'`))[0].id;
const partyCua = async (staffId) => (await sqlRows(`SELECT party_id FROM staff WHERE id = '${staffId}'`))[0].party_id;
const ID_A = await idCua(ACCOUNTS.salesA.phone);
const ID_B = await idCua(ACCOUNTS.salesB.phone);

const URL_CD = "/api/cai-dat/xac-nhan-don";
const ngay = vnDate(3);
const dichVu = (ma) => catalogService({ catalogCode: ma, catalogPriceSeen: { adult: 100000 }, pax: { adult: 2 }, departDate: ngay });
const lap = async (who, ma, extra = {}) => {
  const r = await call(who, "POST", "/api/orders", orderInput({ customerName: `Khách Vé Thường E2E ${tag}`, customerPhone: "0913571357", services: [dichVu(ma)], ...extra }));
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
const tinLoai = async (who, maDon, loai) => (await call(who, "GET", "/api/thong-bao?ngan=cua-toi")).body.tin.filter((t) => t.loai === loai && t.maDon === maDon).map((t) => t.cau);
const lyDoHuy = async (id) => (await sqlRows(`SELECT reason_code AS c FROM ord_cancel_reason WHERE order_id = '${id}'`)).map((x) => x.c);
const datCongTac = (bat) => call(SUPER, "POST", URL_CD, { tuXacNhanNoiBo: bat });
let r;

// ZPT1 «Có vé» + lô 2 vé riêng: để thấy máy giữ vé NGAY lúc đơn được xác nhận khi Đối tác gửi (ADR-0153 không đổi).
assert.equal((await call(ADMIN, "POST", "/api/catalog/co-ve", { pham: "SERVICE", ma: "ZPT1", coVe: true })).status, 200);
const PNG = (n) => { const u = new Uint8Array(40); u.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 0, 0, n, n]); u.set(new TextEncoder().encode(tag), 20); return Buffer.from(u).toString("base64"); };
const lo = await call(SALES, "POST", "/api/ve/lo", { catalogCode: "ZPT1", nhomKhach: "ADULT", tenSanPham: "Vé duyệt đơn e2e" });
assert.equal(lo.status, 201, JSON.stringify(lo.body));
r = await call(SALES, "POST", `/api/ve/lo/${lo.body.loId}/ve`, { ve: [1, 2].map((i) => ({ noiDung: PNG(i), maVe: `E2EPT.${tag}.${i}`, tuNgay: vnDate(-1), denNgay: vnDate(60) })) });
assert.equal(r.body?.themDuoc, 2, JSON.stringify(r.body));
assert.equal((await call(SALES, "POST", `/api/ve/lo/${lo.body.loId}/xac-nhan`, {})).status, 200);

const dauCongTac = (await call(SUPER, "GET", URL_CD)).body.tuXacNhanNoiBo;
const donDeLai = []; // đơn đã xác nhận còn chưa có người phụ trách — nhận ở `finally` để không lọt sang thẻ của kịch bản sau

try {
  // ---- (1) Đối tác gửi đơn vé thông thường ⇒ xác nhận ngay, giữ vé; vào thẻ ngay; Bán hàng có tin -------------------------------------------------------------------
  const a = await lap(DOI_TAC.cookie, "ZPT1");
  r = await guiDon(DOI_TAC.cookie, a.id);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual([r.body.nhanh, r.body.thongBao], ["B", "Đơn của bạn đã được chuyển đến chuyên viên phụ trách & chờ hướng dẫn viên"]);
  assert.equal(await trangThai(a.id), "confirmed");
  assert.equal(await yeuCauMo(a.id), null, "không qua bước chờ");
  assert.equal(await veGiu(a.id), 2, "máy giữ vé ngay lúc đơn được xác nhận");
  assert.equal(await chuO(a.id), null, "Đối tác gửi: ô người phụ trách trống");
  donDeLai.push(a.id);
  for (const [ten, who] of [["Bán hàng A", SALES], ["Bán hàng B", SALES_B], ["Quản trị", ADMIN], ["Quản trị hệ thống", SUPER]]) {
    assert.ok(!(await choXacNhan(who)).includes(a.id), `${ten}: đơn KHÔNG ở «Đơn chờ xác nhận»`);
    assert.ok(await trongThe(who, a.id), `${ten}: đơn ở thẻ «chưa có người phụ trách» NGAY, không chờ 15 phút`);
  }
  for (const [ten, who] of [["Bán hàng A", SALES], ["Bán hàng B", SALES_B]]) {
    assert.deepEqual(await tinLoai(who, a.orderCode, "cho_nhan"), [`Có đơn mới ${a.orderCode}, chưa có Hướng dẫn viên`], `${ten}: tin ở «Của tôi»`);
    assert.deepEqual(await tinLoai(who, a.orderCode, "cho_xac_nhan"), [], `${ten}: không có tin «đang chờ xác nhận»`);
  }
  assert.deepEqual(await tinLoai(ACC, a.orderCode, "cho_nhan"), [], "Kế toán không giữ ô nhận đơn: không có tin này");
  console.log("✓ (1) Đối tác gửi đơn vé thông thường → 200 nhánh B, đã xác nhận, giữ 2 vé, ô người phụ trách trống; có ngay ở thẻ; Bán hàng có tin «Có đơn mới …, chưa có Hướng dẫn viên»");

  // ---- (2) vé gạt bật «Cần kiểm vé» ⇒ đơn chờ; Còn vé / Hết vé -----------------------------------------------------------------------------------------------------
  r = await call(SUPER, "POST", URL_CD, { pham: "SERVICE", ma: "ZPT2", canXacNhan: true });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.dongCo.some((x) => x.pham === "SERVICE" && x.ma === "ZPT2" && x.canXacNhan === true), "gạt bật một lần là có dòng «cần»");
  assert.ok(!r.body.dongCo.some((x) => x.ma === "ZPT1"), "ZPT1 vẫn không có dòng cờ nào");
  const b = await lap(DOI_TAC.cookie, "ZPT2");
  r = await guiDon(DOI_TAC.cookie, b.id);
  assert.deepEqual([r.status, r.body.nhanh, r.body.thongBao], [201, "A", "Đơn của bạn đã được gửi và chờ xác nhận"], JSON.stringify(r.body));
  assert.equal(await trangThai(b.id), "draft");
  assert.ok((await choXacNhan(SALES_B)).includes(b.id));
  assert.deepEqual(await tinLoai(SALES_B, b.orderCode, "cho_xac_nhan"), [`Đơn ${b.orderCode} đang chờ xác nhận`]);
  r = await quyet(SALES_B, b.id, "CON_VE");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await trangThai(b.id), "confirmed");
  assert.equal(await chuO(b.id), await partyCua(ID_B), "người bấm «Còn vé» là người phụ trách");
  const c = await lap(DOI_TAC.cookie, "ZPT2");
  assert.equal((await guiDon(DOI_TAC.cookie, c.id)).status, 201);
  r = await quyet(SALES_B, c.id, "HET_VE");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await trangThai(c.id), "cancelled");
  assert.deepEqual(await lyDoHuy(c.id), ["HET_CHO"]);
  const d = await lap(SALES, "ZPT2");
  r = await status(SALES, d.id, "confirmed");
  assert.deepEqual([r.status, r.body.error?.code], [409, "confirm_request_required"], `nhân viên với vé gạt bật phải «Gửi kiểm vé»: ${JSON.stringify(r.body)}`);
  r = await status(SALES, d.id, "cancelled", { lyDo: "KHACH_DOI_Y" }); // dọn: nháp không dùng nữa
  assert.equal(r.status, 200, JSON.stringify(r.body));
  console.log("✓ (2) vé gạt bật «Cần kiểm vé»: Đối tác gửi → 201 nhánh A; Còn vé → đã xác nhận, người bấm phụ trách; Hết vé → đã huỷ (Hết chỗ); nhân viên bấm Xác nhận → 409");

  // ---- (3) Bán hàng tự lập vé thông thường, không mời ai ⇒ 200, ô trống; công tắc Tắt vẫn vậy ----------------------------------------------------------------------
  for (const bat of [true, false]) {
    assert.equal((await datCongTac(bat)).status, 200);
    const e = await lap(SALES, "ZPT1");
    r = await call(SALES, "GET", `/api/orders/${e.id}`);
    assert.equal(r.body.xacNhan?.canXacNhan, false, `công tắc ${bat ? "Bật" : "Tắt"}: trang đơn hiện «Xác nhận»`);
    r = await status(SALES, e.id, "confirmed");
    assert.equal(r.status, 200, `công tắc ${bat ? "Bật" : "Tắt"}: ${JSON.stringify(r.body)}`);
    assert.equal(await chuO(e.id), null, "bấm «Xác nhận» không làm người bấm thành người phụ trách");
    assert.equal(Number((await sqlRows(`SELECT count(*) AS n FROM ord_confirm_request WHERE order_id = '${e.id}'`))[0].n), 0, "không mở yêu cầu nào");
    assert.ok(await trongThe(SALES_B, e.id), "đơn không ai phụ trách vào thẻ ngay");
    donDeLai.push(e.id);
  }
  console.log("✓ (3) Bán hàng tự lập vé thông thường, không mời ai: Xác nhận 200, ô người phụ trách trống, vào thẻ ngay — công tắc tự kiểm vé Bật hay Tắt đều vậy");

  // ---- (4) Thực tập tự xác nhận đơn vé thông thường ---------------------------------------------------------------------------------------------------------------
  const f = await lap(THUC_TAP.cookie, "ZPT1");
  r = await status(THUC_TAP.cookie, f.id, "confirmed");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await trangThai(f.id), "confirmed");
  assert.equal(await chuO(f.id), null);
  donDeLai.push(f.id);
  console.log("✓ (4) Thực tập tự xác nhận được đơn vé thông thường");

  // ---- (5) đơn có mời X ⇒ vào thẻ ngay; trong ưu tiên, Bán hàng khác chưa nhận được ---------------------------------------------------------------------------------
  const g = await lap(SALES, "ZPT1", { banHangMoiStaffId: ID_B });
  r = await status(SALES, g.id, "confirmed");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await chuO(g.id), null, "đã mời đồng nghiệp: chưa ai phụ trách tới khi người đó nhận");
  donDeLai.push(g.id);
  for (const [ten, who] of [["người lập", SALES], ["X", SALES_B], ["Bán hàng Y", Y.cookie], ["Quản trị", ADMIN]]) assert.ok(await trongThe(who, g.id), `${ten}: thẻ có đơn ngay dù đang có người được mời`);
  r = await nhan(Y.cookie, g.id);
  assert.deepEqual([r.status, r.body.error?.code], [409, "dang_cho_nguoi_khac"], `Bán hàng khác trong ưu tiên: ${JSON.stringify(r.body)}`);
  r = await nhan(SALES_B, g.id);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await chuO(g.id), await partyCua(ID_B));
  assert.ok(!(await trongThe(ADMIN, g.id)), "X nhận xong: đơn rời thẻ");
  console.log("✓ (5) đơn có mời X: vào thẻ ngay; trong ưu tiên Bán hàng khác 409 dang_cho_nguoi_khac; X nhận → X là người phụ trách");
} finally {
  // Trả công tắc và cờ ZPT2; nhận nốt các đơn đã xác nhận còn trống người phụ trách (Quản trị nhận thay được cả trong ưu tiên) để thẻ của kịch bản sau không dính đơn của kịch bản này.
  await datCongTac(dauCongTac);
  await call(SUPER, "POST", URL_CD, { pham: "SERVICE", ma: "ZPT2", canXacNhan: false });
  for (const id of donDeLai) if ((await chuO(id)) === null) await nhan(ADMIN, id);
}
console.log("✓ nguoi-phu-trach-duyet-don: vé thông thường không cần người phụ trách duyệt; vé gạt bật mới phải chờ; thẻ Trang chủ nhận đơn ngay (ADR-0277 Đ1, ADR-0276 Đ3)");
