// BẢN CHÉP 06/12/2026 của docs/evidence/2026-12-01-thung-rac/kich-ban/thung-rac-smoke.mjs (bản gốc là hồ sơ có ngày, không sửa). Bản gốc đỏ bước 1–6 từ bản 3.68:
// lô 2 (CT-2) dời nút «Xoá» của trang đơn vào bảng «⋯» (`nutViecDong`, web/viec-dong.ts) ở mọi khổ, nên bộ chọn nút «Xoá» thấy-ngay không còn khớp. Bản chép mở «⋯» trước
// (bước 1, 6) và soát cả bảng «⋯» ở bước 4, 7; mọi điều kiện khác giữ nguyên văn.
// ADR-0238 Đ1, Đ6, «Tên gọi» (kế hoạch 2026-12-01 Phần 1, Task 7) trên Chrome thật, D1 tạm, ảnh 390 + 1280 (ảnh chỉ nằm trên máy — ADR-0215 Đ3). Dữ liệu đi đường thật (route API);
// tên, SĐT GIẢ. Khuôn docs/evidence/2026-12-01-cai-dat-lap-don/kich-ban/gio-don-smoke.mjs.
//   1) Quản trị được cấp «Quyền xoá» mở nháp của mình → nút «Xoá» → hộp một câu hỏi, ô lý do không bắt buộc (lý do có SĐT bị chặn ngay trong hộp), để trống → «Xoá» → về «Đơn hàng», đơn không còn trong danh sách.
//   2) Cùng Quản trị mở thẳng đường dẫn đơn vừa xoá → cả trang «Dữ liệu này đã bị xoá», không nội dung đơn.
//   3) Quản trị hệ thống: thanh bên có «Dữ liệu đã xoá» (tên cũ «Thùng rác» — ADR-0240 Đ4); trang có dòng đơn (ai xoá, lý do) (390 + 1280); khối «Người giữ Quyền xoá» (ADR-0240 Đ4 chuyển
//      sang Quản lý tài khoản — trang này còn lối «Quyền xoá theo vai trò») có Quản trị.
//   4) Quản trị hệ thống bấm mã đơn (nháp người lập đã tự xoá — ngoại lệ C6) → trang đơn có dải «Đơn này đã bị xoá.» + «Khôi phục», KHÔNG có «Sửa», «Xoá», «Huỷ đơn».
//   5) Quản trị hệ thống «Khôi phục» ở trang Thùng rác → dòng biến mất.
//   6) Quản trị (người lập) mở lại đơn: không còn dải Thùng rác, có lại nút «Xoá», đơn hiện lại ở «Đơn hàng».
//   7) Đơn ĐÃ CÓ TIỀN (Bán hàng lập, xác nhận, ghi một khoản thu) — Quản trị hệ thống xoá rồi mở lại: danh sách khoản thu và nút sổ của Kế toán còn (C8-1 = (a)); không «Nhập khoản thu»,
//      QR, «Xác nhận khách đã trả đủ», «Sửa», «Huỷ đơn», «Sửa thông tin chuyến», «Xoá».
//   8) Chưa ai giữ «Quyền xoá» (gỡ bằng SQL trên D1 tạm): từ trang «Dữ liệu đã xoá», lối «Quyền xoá theo vai trò» sang Quản lý tài khoản, khối «Người giữ Quyền xoá» trống nói
//      «Chưa ai có Quyền xoá.» (đợt sửa cuối 02/12, g4; ADR-0240 Đ4 chuyển khối sang Quản lý tài khoản — cập nhật 05/12, ADR-0238 Phần 2 Task 7c) — 390 + 1280.
// Trình duyệt dùng chung kho cookie: mỗi bước mở trang bằng tài khoản của bước đó (env.as đặt cookie riêng trước khi mở) — trang của tài khoản nào thì mở SAU CÙNG cho tài khoản đó.
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh OUT=<thư mục ảnh, ngoài kho> node docs/evidence/2026-12-06-xoa-nhieu-don/kich-ban/thung-rac-smoke.mjs
import "./dat-out.mjs";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNTS, CHU, MOB, OUT, assert, axeNote, boDem, click, dungMoiTruong, fetchTrang, noCode, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";
import { CAU_SUA_DON_THUNG_RAC } from "../../../../src/shared/order-view.ts";

// axe bỏ qua thanh trên `#topbar` (nút ảnh đại diện — đỏ ở MỌI trang có thanh trên, đã ghi ở đợt D1; khuôn bản chép đợt E).
const _AXE = process.env.AXE_JS ? readFileSync(process.env.AXE_JS, "utf8") : null;
const axe = async (p, label) => {
  if (!_AXE) return;
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${_AXE}\n;true`);
  const v = await p.ev(`axe.run({ exclude: [['#topbar']] }).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help, target: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) })))`);
  assert.deepEqual(v.filter((x) => x.impact === "critical" || x.impact === "serious"), [], `axe (${label})`);
};

const RONG = { width: 1280, height: 860, mobile: false };
const QTX = { name: "Quản Trị Thùng Rác", phone: "0900000781", pin: "246781", permissions: ["ADMIN", "DATA_TRASH"] };
const LY_DO = "Không nêu lý do"; // bước 1 xoá mà để trống lý do (chủ 3/12)
const { env, call } = await dungMoiTruong([CHU, QTX]);
const b = boDem("THUNG RAC (Xoá, Thùng rác, Khôi phục)");
mkdirSync(join(OUT, "anh"), { recursive: true });
const dung = (r, ma, viec) => assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
const LOC = "a941dd7d-faab-4098-9ab9-1df7fa6dd551";
const chup = async (p, ten, khung) => {
  await sleep(400);
  const cao = await p.ev("Math.ceil(document.documentElement.scrollHeight)");
  const dat = (h) => p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: h, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
  await dat(Math.max(khung.height, cao));
  await sleep(350);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(r.result.data, "base64"));
  await dat(khung.height);
  await sleep(200);
};
const doiKhung = async (p, khung) => {
  await p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: khung.height, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
  await p.send("Emulation.setTouchEmulationEnabled", { enabled: khung.mobile });
  await p.send("Page.reload", {});
  await sleep(300);
  await p.waitFor("document.readyState === 'complete'", "tải lại theo khổ mới");
};
const chu = (sel) => `((el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null)(document.querySelector(${JSON.stringify(sel)}))`;
const coNut = (nhan, pham = "main") => `[...document.querySelectorAll('${pham} button, ${pham} a.nut')].some((x) => x.getClientRects().length > 0 && x.innerText.trim() === ${JSON.stringify(nhan)})`;
const go = (sel, giaTri) => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); el.value = ${JSON.stringify(giaTri)}; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`;
const loiConsole = (p, ten) => assert.deepEqual(p.consoleErrors.filter((e) => !/40[349]|410|Gone|Not Found/.test(e)), [], `${ten}: lỗi console ${JSON.stringify(p.consoleErrors)}`);
// Bảng «⋯» của trang đơn (CT-2, bản 3.68): nút mở `.hh-viec-khac`, các việc nằm trong `.hh-viec-ds` của bảng trượt.
const NUT_VIEC_KHAC = `[...document.querySelectorAll('main .hh-viec-khac')].find((x) => x.getClientRects().length > 0)`;
const viecTrongBang = `[...document.querySelectorAll('.sheet-root .hh-viec-ds button')].map((x) => x.innerText.trim())`;
const moViecKhac = async (p) => {
  await p.waitFor(`!!(${NUT_VIEC_KHAC})`, "nút «⋯» của đơn", 12000);
  await p.ev(`(${NUT_VIEC_KHAC}).click()`);
  await p.waitFor(`!!document.querySelector('.sheet-root .hh-viec-ds')`, "bảng «⋯»", 8000);
};
const dongBang = async (p) => {
  await p.ev(`document.querySelector('.sheet-root .sheet-close').click()`);
  await p.waitFor(`!document.querySelector('.sheet-root')`, "bảng «⋯» đóng", 8000);
};
/** Các việc trong bảng «⋯» của trang đơn (mở rồi đóng lại); trang không có nút «⋯» ⇒ []. */
const viecMenu = async (p) => {
  if (!(await p.ev(`!!(${NUT_VIEC_KHAC})`))) return [];
  await moViecKhac(p);
  const ds = await p.ev(viecTrongBang);
  await dongBang(p);
  return ds;
};

try {
  const r0 = await call(QTX, "POST", "/api/orders", {
    customerName: "Khách Thử Thùng Rác", customerPhone: "0903 781 001", customerEmail: "", customerNote: "", discount: 0, depositAmount: 0, depositMethod: null, paymentNote: "",
    services: [{ kind: "catalog", catalogCode: "TTB06", pickupChoice: "DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 800000 }, departDate: vnDate(5),
      legs: [{ direction: "OUT", pickupDate: vnDate(5), pickupTime: "08:00", pickupLocationId: null, pickupPlace: "Khách sạn Thử Thùng Rác", dropoffLocationId: LOC, dropoffPlace: "" }] }],
    passengers: [],
  });
  dung(r0, 201, "Quản trị có Quyền xoá lập nháp");
  const don = { id: r0.json.order.id, ma: r0.json.order.orderCode };

  // ---- 1) Quản trị có Quyền xoá xoá nháp của mình ------------------------------------------------------------------------------------------------------------------
  let p = await env.as(QTX, `/order?id=${don.id}`, MOB);
  await b.step("1", `390 Quản trị có Quyền xoá: «⋯» → «Xoá» → hộp có ô lý do (SĐT bị chặn trong hộp) → «Xoá» → về «Đơn hàng», đơn rời danh sách${axeNote()}`, async () => {
    await moViecKhac(p);
    assert.ok((await p.ev(viecTrongBang)).includes("Xoá"), "«Xoá» nằm trong bảng «⋯» (CT-2, bản 3.68)");
    assert.equal(await p.ev(chu('.sheet-root [data-action="xoa-don"]')), "Xoá");
    assert.ok((await fetchTrang(p, "GET", "/api/orders?limit=100")).text.includes(don.ma), "đối chứng: trước khi xoá, đơn có trong danh sách của người lập");
    await p.ev(click('.sheet-root [data-action="xoa-don"]'));
    await p.waitFor(`!!document.querySelector('.sheet[role="alertdialog"] input.o')`, "hộp Xoá có ô lý do", 8000);
    assert.equal(await p.ev(chu('.sheet-title')), `Xoá đơn ${don.ma}?`);
    const than = await p.ev(chu(".sheet-body"));
    // Chủ 3/12: một câu hỏi, không câu giải thích; lý do không bắt buộc; tiêu điểm ở «Thôi» (không bật bàn phím).
    assert.ok(than.includes("Bạn có chắc chắn muốn xoá hay không? Đây là thao tác không thể đảo ngược.") && than.includes("Lý do xoá (không bắt buộc, không ghi số điện thoại)"), than);
    assert.ok(!than.includes("Toàn quyền") && !than.includes("Quản trị hệ thống") && !than.includes("hết hiệu lực"), than);
    assert.equal(await p.ev("document.activeElement?.innerText.trim()"), "Thôi");
    assert.equal(await p.ev(`getComputedStyle(document.querySelector('.sheet input.o')).fontSize`), "16px", "ô gõ 16px (iPhone không phóng to)");
    await chup(p, "1-hop-xoa-390", MOB);
    await p.ev(go(".sheet input.o", "Khách gọi 0905123456 huỷ"));
    await p.ev(`[...document.querySelectorAll('.sheet-foot button')].find((x) => x.innerText.trim() === 'Xoá').click()`);
    await p.waitFor(`!document.querySelector('.sheet .alert').hidden`, "câu chặn số điện thoại", 5000);
    await chup(p, "1a-hop-xoa-chan-sdt-390", MOB);
    await axe(p, "hộp Xoá 390");
    await p.ev(go(".sheet input.o", "")); // để trống vẫn xoá được
    await p.ev(`[...document.querySelectorAll('.sheet-foot button')].find((x) => x.innerText.trim() === 'Xoá').click()`);
    await p.waitFor(`location.pathname === '/orders'`, "về trang Đơn hàng", 12000);
    const ds = await fetchTrang(p, "GET", "/api/orders?limit=100");
    assert.ok(!ds.text.includes(don.ma), "đơn đã xoá không còn trong danh sách của người xoá");
    await chup(p, "1b-don-hang-sau-xoa-390", MOB);
    loiConsole(p, "Quản trị xoá");
  });

  // ---- 2) Mở thẳng đường dẫn: «Dữ liệu này đã bị xoá» --------------------------------------------------------------------------------------------------------------
  await b.step("2", `390 Quản trị mở thẳng đường dẫn đơn vừa xoá → cả trang «Dữ liệu này đã bị xoá», không nội dung${axeNote()}`, async () => {
    await p.send("Page.navigate", { url: `${env.base}/order?id=${don.id}` });
    await p.waitFor(`!!document.querySelector('.trang-thai[data-loai="da-xoa"]')`, "trạng thái đã xoá", 12000);
    assert.equal(await p.ev(chu(".trang-thai-tieu-de")), "Dữ liệu này đã bị xoá");
    const main = await p.ev("document.querySelector('main').innerText");
    assert.ok(!main.includes(don.ma) && !main.includes("Khách Thử Thùng Rác"), "không mã, không tên khách");
    assert.equal(await p.ev(noCode), "");
    await chup(p, "2-mo-thang-da-xoa-390", MOB);
    await axe(p, "đơn đã xoá 390");
    // Vòng sửa 1: biểu mẫu sửa của đơn đã xoá — cũng chỉ câu đã chốt, biểu mẫu ẩn (không bản trống bị khoá có dải đỏ).
    await p.send("Page.navigate", { url: `${env.base}/order-form?id=${don.id}` });
    await p.waitFor(`!!document.querySelector('.trang-thai[data-loai="da-xoa"]')`, "biểu mẫu sửa: trạng thái đã xoá", 12000);
    assert.equal(await p.ev(chu(".trang-thai-tieu-de")), "Dữ liệu này đã bị xoá");
    assert.equal(await p.ev(`!!document.querySelector('form')?.getClientRects().length`), false, "biểu mẫu ẩn");
    assert.ok(!(await p.ev("document.querySelector('main').innerText")).includes("Khách Thử Thùng Rác"), "không tên khách");
    await chup(p, "2b-bieu-mau-da-xoa-390", MOB);
    await axe(p, "biểu mẫu đơn đã xoá 390");
  });
  p.close();

  // ---- 3) Quản trị hệ thống: trang Thùng rác ------------------------------------------------------------------------------------------------------------------------------
  p = await env.as(CHU, "/thung-rac", RONG);
  await b.step("3", `1280 + 390 Quản trị hệ thống: thanh bên có «Dữ liệu đã xoá»; dòng đơn (ai xoá, lý do); khối «Người giữ Quyền xoá» (ở Quản lý tài khoản, qua lối «Quyền xoá theo vai trò») có Quản trị${axeNote()}`, async () => {
    await p.waitFor(`!!document.querySelector('[data-order-id="${don.id}"]')`, "dòng đơn ở Thùng rác", 12000);
    const dong = await p.ev(chu(`[data-order-id="${don.id}"]`));
    assert.ok(dong.includes(don.ma) && dong.includes("Khách Thử Thùng Rác") && dong.includes(QTX.name) && dong.includes(LY_DO), dong);
    // ADR-0240 Đ4 (cập nhật 05/12): khối «Người giữ Quyền xoá» chuyển sang Quản lý tài khoản; trang này còn lối sang đó.
    assert.equal(await p.ev(`document.querySelector('#lien-ket-quyen-xoa a')?.getAttribute('href')`), "/staff#quyen-xoa", "lối «Quyền xoá theo vai trò»");
    assert.ok(await p.ev(`[...document.querySelectorAll('#sidebar a')].some((a) => a.innerText.trim() === 'Dữ liệu đã xoá' && a.getAttribute('href') === '/thung-rac')`), "mục thanh bên");
    assert.equal(await p.ev(noCode), "");
    await chup(p, "3a-thung-rac-1280", RONG);
    await axe(p, "Thùng rác 1280");
    await doiKhung(p, MOB);
    await p.waitFor(`!!document.querySelector('[data-order-id="${don.id}"]')`, "390 dòng đơn", 12000);
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, "3b-thung-rac-390", MOB);
    await axe(p, "Thùng rác 390");
    await p.ev(click("#lien-ket-quyen-xoa a"));
    await p.waitFor(`location.pathname === '/staff' && !!document.querySelector('#quyen-xoa')?.open && document.querySelector('#quyen-xoa').innerText.includes(${JSON.stringify(QTX.name)})`, "người giữ Quyền xoá (Quản lý tài khoản)", 12000);
    await chup(p, "3c-nguoi-giu-quyen-xoa-390", MOB);
    await p.send("Page.navigate", { url: `${env.base}/thung-rac` }); // bước 4 bấm mã đơn trên trang «Dữ liệu đã xoá»
    await p.waitFor(`!!document.querySelector('[data-order-id="${don.id}"] a')`, "về lại trang Dữ liệu đã xoá", 12000);
  });

  // ---- 4) Quản trị hệ thống mở đơn đã xoá (nháp người lập tự xoá — C6) -------------------------------------------------------------------------------------------------------
  await b.step("4", `390 Quản trị hệ thống bấm mã đơn → dải «Đơn này đã bị xoá.» + «Khôi phục»; không «Sửa», «Xoá», «Huỷ đơn»${axeNote()}`, async () => {
    await p.ev(`document.querySelector('[data-order-id="${don.id}"] a').click()`);
    await p.waitFor(`!!document.querySelector('[data-khoi="thung-rac"]')`, "dải Thùng rác trên trang đơn", 12000);
    assert.equal(await p.ev(chu('[data-khoi="thung-rac"] .dai-cau')), "Đơn này đã bị xoá."); // ADR-0240 Đ4 (cập nhật 05/12): chữ cũ «Đơn này đang ở Thùng rác.»
    assert.equal(await p.ev(coNut("Khôi phục")), true);
    for (const nhan of ["Sửa", "Xoá", "Huỷ đơn", "Xác nhận đơn"]) assert.equal(await p.ev(coNut(nhan)), false, `không mời «${nhan}»`);
    const menu4 = await viecMenu(p);
    for (const nhan of ["Xoá", "Huỷ đơn"]) assert.ok(!menu4.includes(nhan), `bảng «⋯» không mời «${nhan}»: ${JSON.stringify(menu4)}`);
    await chup(p, "4-don-da-xoa-toan-quyen-390", MOB);
    assert.equal(await p.ev(noOverflowX), true);
    await axe(p, "đơn ở Thùng rác 390");
    // Vòng sửa 1: Quản trị hệ thống mở biểu mẫu sửa của đơn ở Thùng rác (máy chủ trả canModify thật) ⇒ khuôn «không sửa được», chỉ về trang đơn để «Khôi phục».
    await p.send("Page.navigate", { url: `${env.base}/order-form?id=${don.id}` });
    await p.waitFor(`(document.querySelector('main')?.innerText ?? '').includes(${JSON.stringify(CAU_SUA_DON_THUNG_RAC)})`, "biểu mẫu sửa: không sửa được", 12000); // một nguồn chữ (cập nhật 05/12)
    assert.equal(await p.ev(`!!document.querySelector('form')?.getClientRects().length`), false, "biểu mẫu ẩn");
    await chup(p, "4b-bieu-mau-thung-rac-toan-quyen-390", MOB);
    await axe(p, "biểu mẫu đơn ở Thùng rác 390");
  });

  // ---- 5) Khôi phục ở trang Thùng rác --------------------------------------------------------------------------------------------------------------------------------
  await b.step("5", `390 Quản trị hệ thống «Khôi phục» ở Thùng rác → dòng biến mất${axeNote()}`, async () => {
    await p.send("Page.navigate", { url: `${env.base}/thung-rac` });
    await p.waitFor(`!!document.querySelector('[data-order-id="${don.id}"] [data-action="khoi-phuc"]')`, "nút Khôi phục", 12000);
    await p.ev(click(`[data-order-id="${don.id}"] [data-action="khoi-phuc"]`));
    await p.waitFor(`!!document.querySelector('.sheet[role="alertdialog"] input.o')`, "hộp Khôi phục", 8000);
    assert.equal(await p.ev(chu(".sheet-title")), `Khôi phục đơn ${don.ma}?`);
    await p.ev(go(".sheet input.o", "Xoá nhầm, lấy lại đơn"));
    await chup(p, "5a-hop-khoi-phuc-390", MOB);
    await axe(p, "hộp Khôi phục 390");
    await p.ev(`[...document.querySelectorAll('.sheet-foot button')].find((x) => x.innerText.trim() === 'Khôi phục').click()`);
    await p.waitFor(`!document.querySelector('[data-order-id="${don.id}"]')`, "dòng đơn rời Thùng rác", 12000);
    await chup(p, "5b-thung-rac-sau-khoi-phuc-390", MOB);
    loiConsole(p, "Quản trị hệ thống");
  });
  p.close();

  // ---- 6) Người lập thấy lại đơn (trang của Quản trị mở SAU CÙNG — tài khoản thử chỉ giữ một phiên: lần đăng nhập mới đá phiên cũ) -----------------------------------------
  p = await env.as(QTX, `/order?id=${don.id}`, MOB);
  await b.step("6", `390 Quản trị (người lập) sau khi khôi phục: đơn mở được, có lại «Xoá» trong bảng «⋯», đơn hiện lại ở «Đơn hàng»${axeNote()}`, async () => {
    await moViecKhac(p); // chờ trang đơn vẽ xong nút «⋯» rồi mới mở
    const menu6 = await p.ev(viecTrongBang);
    await dongBang(p);
    assert.ok(menu6.includes("Xoá"), `«Xoá» trở lại trong bảng «⋯» của đơn đã khôi phục: ${JSON.stringify(menu6)}`);
    assert.equal(await p.ev(`!!document.querySelector('[data-khoi="thung-rac"]')`), false, "không còn dải Thùng rác");
    const ds = await fetchTrang(p, "GET", "/api/orders?limit=100");
    assert.ok(ds.text.includes(don.ma), "đơn hiện lại ở «Đơn hàng» của người lập");
    await chup(p, "6-don-da-khoi-phuc-390", MOB);
    loiConsole(p, "Quản trị sau khôi phục");
  });
  p.close();

  // ---- 7) Đơn ĐÃ CÓ TIỀN ở Thùng rác: Quản trị hệ thống vẫn làm lệnh sổ trên đơn, không việc sửa đơn (lời chủ C8-1 = (a)) ----------------------------------------------------------
  const r7 = await call(ACCOUNTS.salesA, "POST", "/api/orders", {
    customerName: "Khách Thử Có Tiền", customerPhone: "0903 781 002", customerEmail: "", customerNote: "", discount: 0, depositAmount: 0, depositMethod: null, paymentNote: "",
    services: [{ kind: "catalog", catalogCode: "TTB06", pickupChoice: "DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 800000 }, departDate: vnDate(6),
      legs: [{ direction: "OUT", pickupDate: vnDate(6), pickupTime: "08:00", pickupLocationId: null, pickupPlace: "Khách sạn Thử Có Tiền", dropoffLocationId: LOC, dropoffPlace: "" }] }],
    passengers: [],
  });
  dung(r7, 201, "Bán hàng lập đơn có tiền");
  const coTien = { id: r7.json.order.id, ma: r7.json.order.orderCode };
  dung(await call(ACCOUNTS.salesA, "POST", `/api/orders/${coTien.id}/status`, { status: "confirmed" }), 200, "xác nhận đơn có tiền");
  dung(await call(ACCOUNTS.salesA, "POST", `/api/orders/${coTien.id}/payments`, { soTien: 300_000, hinhThuc: "CASH", nguoiThu: "toi" }), 201, "ghi khoản thu");
  p = await env.as(CHU, `/order?id=${coTien.id}`, MOB);
  await b.step("7", `390 Quản trị hệ thống xoá đơn đã có tiền rồi mở lại: khoản thu và nút sổ của Kế toán còn; không «Nhập khoản thu», QR, «Xác nhận khách đã trả đủ», «Sửa», «Huỷ đơn»${axeNote()}`, async () => {
    await p.waitFor(`!!document.querySelector('[data-khoi="lan-thu"]')`, "khoản thu trên đơn còn sống", 12000);
    dung(await fetchTrang(p, "POST", `/api/orders/${coTien.id}/xoa`, { lyDo: "Thử lệnh sổ trên đơn đã xoá" }), 200, "Quản trị hệ thống xoá đơn có tiền");
    await p.send("Page.reload", {});
    await p.waitFor(`!!document.querySelector('[data-khoi="thung-rac"]')`, "dải Thùng rác", 12000);
    assert.ok(await p.ev(`!!document.querySelector('[data-khoi="lan-thu"]')`), "danh sách khoản thu còn");
    assert.ok(await p.ev(`!!document.querySelector('[data-action="dao-lan-thu"], [data-action="thay-lan-thu"], [data-action="xac-nhan-ck"]')`), "nút sổ của Kế toán trên khoản thu còn");
    for (const sel of ['[data-action="ghi-lan-thu"]', '[data-action="qr-thanh-toan"]', '[data-action="da-giao"]', '[data-action="cancel-order"]', '[data-action="edit-trip"]', '[data-action="xoa-don"]'])
      assert.equal(await p.ev(`!!document.querySelector(${JSON.stringify(sel)})`), false, `không mời ${sel}`);
    assert.equal(await p.ev(coNut("Sửa")), false);
    const menu7 = await viecMenu(p);
    for (const nhan of ["Xoá", "Huỷ đơn"]) assert.ok(!menu7.includes(nhan), `bảng «⋯» không mời «${nhan}»: ${JSON.stringify(menu7)}`);
    // Vòng sửa 1 (điều phối 1/12, C8-1): «Phần đối tác» (phần tiền) hiện, CHỈ ĐỌC — không «Ghi mức tay», «Chụp bù».
    await p.waitFor(`!!document.querySelector('#phan-doi-tac:not([hidden])')`, "khối Phần đối tác hiện", 12000);
    for (const sel of ['[data-action="ghi-tay"]', '[data-action="chup-bu"]']) assert.equal(await p.ev(`!!document.querySelector(${JSON.stringify(sel)})`), false, `không mời ${sel}`);
    await chup(p, "7-don-co-tien-da-xoa-toan-quyen-390", MOB);
    assert.equal(await p.ev(noOverflowX), true);
    await axe(p, "đơn có tiền ở Thùng rác 390");
    loiConsole(p, "Quản trị hệ thống đơn có tiền");
  });
  p.close();

  // ---- 8) Chưa ai giữ «Quyền xoá»: khối trống nói rõ, có lối giữa hai trang (đợt sửa cuối 02/12, g4; khối chuyển sang Quản lý tài khoản theo ADR-0240 Đ4 — cập nhật 05/12) ----------
  // Gỡ «Quyền xoá» của Quản trị thử bằng SQL trên D1 TẠM (khép dòng quyền như đường gỡ quyền) — chỉ để dựng trạng thái rỗng; trang Quản trị hệ thống mở SAU CÙNG.
  env.sql(`UPDATE stf_permission SET valid_to_at = '${new Date().toISOString()}', updated_at = '${new Date().toISOString()}' WHERE permission_type_code = 'DATA_TRASH' AND valid_to_at IS NULL AND staff_id IN (SELECT id FROM staff WHERE phone = '${QTX.phone}')`);
  // ADR-0240 Đ4 (cập nhật 05/12, ADR-0238 Phần 2 Task 7c): khối «Người giữ Quyền xoá» đã chuyển sang Quản lý tài khoản — trạng thái rỗng nằm ở đó, trang «Dữ liệu đã xoá» giữ lối
  // «Quyền xoá theo vai trò» sang khối. Ý của bước giữ nguyên: chưa ai giữ thì nói rõ, và đi được giữa hai trang.
  p = await env.as(CHU, "/thung-rac", MOB);
  await b.step("8", `390 + 1280 Quản trị hệ thống, chưa ai giữ «Quyền xoá»: lối «Quyền xoá theo vai trò» → Quản lý tài khoản, khối «Người giữ Quyền xoá» trống nói «Chưa ai có Quyền xoá.»${axeNote()}`, async () => {
    await p.waitFor(`!!document.querySelector('#lien-ket-quyen-xoa:not([hidden]) a')`, "lối Quyền xoá theo vai trò", 12000);
    assert.equal(await p.ev(coNut("Quyền xoá theo vai trò", "#lien-ket-quyen-xoa")), true, "lối sang khối Quyền xoá ở Quản lý tài khoản");
    await p.ev(click("#lien-ket-quyen-xoa a"));
    const rong = `location.pathname === '/staff' && !!document.querySelector('#quyen-xoa')?.open && !document.querySelector('#quyen-xoa [data-staff-id]') && [...document.querySelectorAll('#quyen-xoa p')].some((x) => x.getClientRects().length > 0 && x.innerText.trim() === 'Chưa ai có Quyền xoá.')`;
    await p.waitFor(rong, "khối Người giữ Quyền xoá trống", 12000);
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, "8a-chua-ai-giu-quyen-390", MOB);
    await axe(p, "chưa ai giữ Quyền xoá 390");
    await doiKhung(p, RONG); // tải lại /staff#quyen-xoa: khối mở sẵn theo dấu #
    await p.waitFor(rong, "1280 khối trống", 12000);
    await chup(p, "8b-chua-ai-giu-quyen-1280", RONG);
    await axe(p, "chưa ai giữ Quyền xoá 1280");
    loiConsole(p, "Quản trị hệ thống khối trống");
  });
  p.close();
} catch (e) {
  console.log(`✗ dựng dữ liệu hỏng: ${String(e?.stack ?? e).split("\n").slice(0, 10).join("\n")}`);
  process.exitCode = 1;
} finally {
  b.xong();
  await env.stop();
}
