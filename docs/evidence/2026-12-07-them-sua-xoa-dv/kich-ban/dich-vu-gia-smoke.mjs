// ADR-0242 đợt 2 (T12): màn «Dịch vụ & giá» (/catalog, màn đủ của Quản trị) trên Chrome thật, D1 tạm, ảnh 1280 + 390 (ảnh chỉ nằm trên máy — ADR-0215 Đ3).
// Khuôn: docs/evidence/2026-12-05-thung-rac-cau-hinh-lo-2/kich-ban/thung-rac-cau-hinh-smoke.mjs (dp-lib, a2-cdp). Dữ liệu đi đường thật (route API); tên GIẢ.
//   1) 1280 + 390: không còn nút «Đồng bộ ngay từ Google Sheet», dòng tình trạng đồng bộ, mục lọc «Đang ghi đè giá» / «Sheet đã đổi giá» / «Không còn trong Sheet»;
//      «+ Thêm dịch vụ» mở bảng «Thêm dịch vụ» (ô 16px, đơn vị là ô chọn); bỏ trống tên ⇒ câu của luật dùng chung; điền đủ ⇒ Lưu ⇒ dịch vụ mới mã DV_ + 8 chữ hoa.
//   2) 1280 + 390: «Sửa» trên dòng TD101 mở bảng «Sửa dịch vụ: …» điền sẵn giá, ghi chú, giá gốc phí đưa đón, có khối ảnh; sửa giá người lớn ⇒ Lưu ⇒ dòng và máy chủ mang
//      giá mới; người khác sửa giữa chừng ⇒ Lưu hiện đúng câu 409 của máy chủ trong bảng.
//   3) 390: «⋯» → «Ngừng bán» (hộp hỏi) ⇒ dòng đã ngừng; «Mở bán lại» ⇒ đang bán lại — đi PUT …/ngung-ban, KHÔNG gọi PATCH /api/catalog/:code (nay 410).
//   4) 390: «Xoá» dịch vụ ĐANG BÁN (dịch vụ vừa thêm, không vướng) ⇒ hộp «Xoá» ⇒ báo ngắn, rời danh sách.
//   5) 390: «Xoá» dịch vụ đang bán còn đơn nháp (TTB06) ⇒ hộp giữ nguyên với câu «còn vướng»; dịch vụ VẪN đang bán.
// Chạy từ GỐC repo (worktree), sau `npm run build:web` (không cần mạng ngoài):
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-07-them-sua-xoa-dv/kich-ban/dich-vu-gia-smoke.mjs
// Ảnh ở $OUT/anh (mặc định docs/evidence/2026-12-07-them-sua-xoa-dv/anh — .gitignore chặn ảnh).
import "./dat-out.mjs";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNTS, MOB, OUT, assert, axeNote, boDem, click, dungMoiTruong, fetchTrang, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";
import { CAU_HOI_XOA } from "../../../../src/shared/thung-rac.ts";

const _AXE = process.env.AXE_JS ? readFileSync(process.env.AXE_JS, "utf8") : null;
// axe bỏ qua thanh trên `#topbar` (đỏ ở MỌI trang có thanh trên — đã ghi ở đợt D1; khuôn Phần 1, 2, 3).
const axe = async (p, label) => {
  if (!_AXE) return;
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${_AXE}\n;true`);
  const v = await p.ev(`axe.run({ exclude: [['#topbar']] }).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help, target: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) })))`);
  assert.deepEqual(v.filter((x) => x.impact === "critical" || x.impact === "serious"), [], `axe (${label})`);
};

const RONG = { width: 1280, height: 860, mobile: false };
const QTX = { name: "Quản Trị Danh Mục Thử", phone: "0900000841", pin: "246841", permissions: ["ADMIN", "DATA_TRASH"] };
const { env, call } = await dungMoiTruong([QTX]);
const b = boDem("DICH VU VA GIA (Thêm, Sửa, Ngừng bán, Xoá — ADR-0242)");
mkdirSync(join(OUT, "anh"), { recursive: true });
const dung = (r, ma, viec) => {
  assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
  return r.json;
};
const LOC = "a941dd7d-faab-4098-9ab9-1df7fa6dd551";
const chupKhung = async (p, ten) => {
  await sleep(450);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(r.result.data, "base64"));
};
const doiKhung = async (p, khung) => {
  await p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: khung.height, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
  await p.send("Emulation.setTouchEmulationEnabled", { enabled: khung.mobile });
  await p.send("Page.reload", {});
  await sleep(300);
  await p.waitFor("document.readyState === 'complete'", "tải lại theo khổ mới");
  await p.waitFor(`!!document.querySelector('#list-cards > .dong[data-code="TD101"]')`, "danh sách sau tải lại", 12000);
};
const chu = (sel) => `((el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null)(document.querySelector(${JSON.stringify(sel)}))`;
const go = (sel, giaTri) => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); el.value = ${JSON.stringify(giaTri)}; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`;
const bamTrongHop = (nhan) => `[...document.querySelectorAll('.sheet-foot button')].find((x) => x.innerText.trim() === ${JSON.stringify(nhan)}).click()`;
const coViecTrongBang = (nhan) => `[...document.querySelectorAll('.sheet .hh-viec-ds button')].some((x) => x.innerText.trim() === ${JSON.stringify(nhan)})`;
const bamViecTrongBang = (nhan) => `[...document.querySelectorAll('.sheet .hh-viec-ds button')].find((x) => x.innerText.trim() === ${JSON.stringify(nhan)}).click()`;
const dongBang = `(() => { const b = document.querySelector('.sheet .sheet-close'); if (b) { b.click(); return true; } document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true; })()`;
const coBangMo = `!!document.querySelector('.sheet-root')`;
const toast = (cau) => `[...document.querySelectorAll('.toast')].some((t) => t.innerText.includes(${JSON.stringify(cau)}))`;
const loiConsole = (p, ten) => assert.deepEqual(p.consoleErrors.filter((e) => !/40[349]|410|Gone|Not Found|Conflict|favicon/.test(e)), [], `${ten}: lỗi console ${JSON.stringify(p.consoleErrors)}`);
/** Như `noCode` của dp-lib nhưng cho phép mã dịch vụ (DV_…) — dòng phụ của dòng dịch vụ hiện mã như mọi mã cũ. */
const noCodeTruMaDv = `(() => { const t = document.querySelector('main').innerText.replace(/\\bDV_[A-Z]{8}\\b/g, ''); const m = t.match(/\\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\\b|\\b(undefined|null|NaN)\\b/); return m ? m[0] : ''; })()`;
const dongDv = (ma) => `document.querySelector('#list-cards > .dong[data-code="${ma}"]')`;
/** Bấm dòng (`.dv-mo`) mở phần mở rộng như người dùng; trả về khi phần mở rộng hiện. */
async function moDong(p, ma) {
  await p.waitFor(`!!${dongDv(ma)}`, `dòng ${ma}`, 12000);
  await p.ev(`(() => { const b = ${dongDv(ma)}.querySelector('.dv-mo'); if (b.getAttribute('aria-expanded') !== 'true') b.click(); return true; })()`);
  await p.waitFor(`!${dongDv(ma)}.querySelector('.dv-mo-rong').hidden`, `phần mở rộng của ${ma} mở`, 5000);
}
async function moViec(p, ma) {
  await moDong(p, ma);
  await p.waitFor(`!${coBangMo}`, "không còn bảng nào mở", 5000);
  assert.ok(await p.ev(`(() => { const n = ${dongDv(ma)}.querySelector('.dv-mo-rong .hh-viec-khac'); if (!n) return false; n.click(); return true; })()`), `«⋯» của ${ma}`);
  await p.waitFor(coBangMo, `bảng «⋯» ${ma}`, 5000);
}
/** ADR-0242 Đ3.1: «Xoá» đứng THẲNG trên dòng (cạnh «Sửa»), không trong «⋯». Mở dòng rồi bấm nút đó. */
const nutXoaTrenDong = (ma) => `${dongDv(ma)}.querySelector('.dv-mo-rong .hh-viec > button[data-action="xoa-dich-vu"]')`;
async function bamXoaTrenDong(p, ma) {
  await moDong(p, ma);
  await p.waitFor(`!${coBangMo}`, "không còn bảng nào mở", 5000);
  assert.ok(await p.ev(`(() => { const n = ${nutXoaTrenDong(ma)}; if (!n) return false; n.click(); return true; })()`), `«Xoá» trên dòng ${ma}`);
}
const coChuNho =`(() => { const a = [...document.querySelectorAll('.sheet input, .sheet select, .sheet textarea')].filter((e) => e.type !== 'file' && e.offsetParent !== null).map((e) => parseFloat(getComputedStyle(e).fontSize)); return a.length ? Math.min(...a) : 0; })()`;
const putNgungBan = (p) => p.requests.filter((r) => r.method === "PUT" && /\/api\/catalog\/TD101\/ngung-ban$/.test(new URL(r.url).pathname)).length;
const patchCu = (p) => p.requests.filter((r) => r.method === "PATCH" && /^\/api\/catalog\/[^/]+$/.test(new URL(r.url).pathname)).length;

let maMoi = "";
try {
  // ---- Dữ liệu (đường thật, TRƯỚC khi mở trang) ---------------------------------------------------------------------------------------------------------------------------
  // TTB06 (Motor nước) có một đơn NHÁP ⇒ Xoá bị chặn «còn vướng» dù đang bán.
  dung(await call(ACCOUNTS.salesA, "POST", "/api/orders", {
    customerName: "Khách Thử Danh Mục", customerPhone: "0903 841 002", customerEmail: "", customerNote: "", discount: 0, depositAmount: 0, depositMethod: null, paymentNote: "",
    services: [{ kind: "catalog", catalogCode: "TTB06", pickupChoice: "DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 800000 }, departDate: vnDate(5),
      legs: [{ direction: "OUT", pickupDate: vnDate(5), pickupTime: "08:00", pickupLocationId: null, pickupPlace: "Khách sạn Thử Danh Mục", dropoffLocationId: LOC, dropoffPlace: "" }] }],
    passengers: [],
  }), 201, "Bán hàng lập nháp có TTB06");
  // TD101 có giá gốc phí đưa đón ⇒ form phải điền sẵn (không có thì lần Lưu xoá mất).
  const td = dung(await call(QTX, "GET", "/api/catalog/admin"), 200, "đọc danh mục").items.find((x) => x.code === "TD101");
  dung(await call(QTX, "PUT", "/api/catalog/TD101", {
    ten: td.name, donVi: td.unit, gia: td.prices, ghiChu: td.notes, phiDon: { moiKhach: 50000, xeRieng: 400000 }, moTa: null, expectedUpdatedAt: td.updatedAt,
  }), 200, "đặt giá gốc phí đưa đón TD101");

  const p = await env.as(QTX, "/catalog", RONG);
  await p.waitFor(`!!${dongDv("TD101")}`, "danh sách dịch vụ", 12000);

  // ---- 1) Thêm dịch vụ ---------------------------------------------------------------------------------------------------------------------------------------------------
  await b.step("1", `1280 + 390: không còn phần đồng bộ Sheet / ghi đè; «+ Thêm dịch vụ» mở bảng «Thêm dịch vụ» (ô 16px, đơn vị là ô chọn); thiếu tên ⇒ câu luật dùng chung; Lưu ⇒ mã DV_ + 8 chữ hoa${axeNote()}`, async () => {
    for (const khung of [RONG, MOB]) {
      if (khung === MOB) await doiKhung(p, MOB);
      assert.equal(await p.ev(`[...document.querySelectorAll('main button')].some((x) => /Đồng bộ ngay|Ghi đè giá|Giữ ghi đè/.test(x.innerText))`), false, "không còn nút đồng bộ / ghi đè");
      assert.equal(await p.ev(`!!document.getElementById('pull') || !!document.getElementById('status')`), false);
      assert.deepEqual(await p.ev(`[...document.getElementById('filter').options].map((o) => o.value).filter((v) => ['overridden', 'conflict', 'missing'].includes(v))`), []);
      assert.equal(await p.ev(chu("#them-dv")), "+ Thêm dịch vụ");
      await p.ev(click("#them-dv"));
      await p.waitFor(`!!document.querySelector('.sheet #dv-ten')`, "bảng Thêm dịch vụ", 5000);
      assert.equal(await p.ev(chu(".sheet-title")), "Thêm dịch vụ");
      assert.equal(await p.ev(`document.getElementById('dv-don-vi').tagName`), "SELECT", "đơn vị là ô chọn");
      assert.ok((await p.ev(`[...document.getElementById('dv-don-vi').options].map((o) => o.textContent)`)).includes("theo người"));
      assert.equal(await p.ev(`!!document.querySelector('.sheet [data-khoi="ct-anh"]')`), false, "Thêm chưa có ảnh (ảnh cần mã)");
      assert.ok((await p.ev(coChuNho)) >= 16, `ô gõ ≥ 16px (là ${await p.ev(coChuNho)})`);
      assert.equal(await p.ev(noOverflowX), true);
      await chupKhung(p, `1${khung === RONG ? "a" : "b"}-them-dich-vu-${khung.width}`);
      await axe(p, `bảng Thêm dịch vụ ${khung.width}`);
      if (khung === RONG) {
        await p.ev(dongBang);
        await p.waitFor(`!${coBangMo}`, "đóng bảng Thêm", 5000);
      }
    }
    // 390: thiếu tên ⇒ câu của kiemDichVu, không gửi.
    await p.ev(go("#dv-gia-adult", "650000"));
    await p.ev(bamTrongHop("Lưu"));
    await p.waitFor(`(document.querySelector('.sheet .alert[role="alert"]')?.innerText ?? '').includes('Hãy nhập tên dịch vụ.')`, "câu thiếu tên", 5000);
    await p.ev(go("#dv-ten", "Lặn ngắm san hô thử"));
    await p.ev(go("#dv-gia-child", "450000"));
    await p.ev(go("#dv-ghi-chu-child", "Từ 8 tuổi"));
    await p.ev(go("#dv-phi-moi-khach", "60000"));
    assert.equal(await p.ev(`document.getElementById('dv-gia-adult').value`), "650.000", "giá hiện có dấu nghìn khi gõ");
    await p.ev(bamTrongHop("Lưu"));
    await p.waitFor(`!${coBangMo}`, "bảng đóng sau khi lưu", 12000);
    await p.waitFor(`(document.getElementById('notice')?.innerText ?? '').startsWith('Đã thêm dịch vụ Lặn ngắm san hô thử (DV_')`, "câu báo đã thêm", 8000);
    maMoi = await p.ev(`document.getElementById('notice').innerText.match(/DV_[A-Z]{8}/)?.[0] ?? ''`);
    assert.match(maMoi, /^DV_[A-Z]{8}$/);
    await p.waitFor(`!!${dongDv(maMoi)}`, "dòng dịch vụ mới", 8000);
    const moi = (await fetchTrang(p, "GET", "/api/catalog/admin")).json.items.find((x) => x.code === maMoi);
    assert.deepEqual([moi.prices.adult, moi.prices.child, moi.notes.child, moi.phiDon.moiKhach, moi.hidden], [650000, 450000, "Từ 8 tuổi", 60000, false]);
    assert.equal(await p.ev(noCodeTruMaDv), "");
    loiConsole(p, "Thêm dịch vụ");
  });

  // ---- 2) Sửa dịch vụ ----------------------------------------------------------------------------------------------------------------------------------------------------
  await b.step("2", `1280 + 390: «Sửa» TD101 mở bảng điền sẵn (giá, ghi chú, phí đưa đón, khối ảnh); sửa giá ⇒ dòng + máy chủ mang giá mới; người khác sửa giữa chừng ⇒ câu 409 của máy chủ${axeNote()}`, async () => {
    for (const khung of [MOB, RONG]) {
      if (khung === RONG) await doiKhung(p, RONG);
      await moDong(p, "TD101");
      assert.ok(await p.ev(`(() => { const b = ${dongDv("TD101")}.querySelector('[data-action="sua-dich-vu"]'); if (!b) return false; b.click(); return true; })()`), "nút «Sửa»");
      await p.waitFor(`!!document.querySelector('.sheet #dv-ten')`, "bảng Sửa dịch vụ", 5000);
      assert.equal(await p.ev(chu(".sheet-title")), "Sửa dịch vụ: Tour 4 đảo Nha Trang");
      assert.deepEqual(await p.ev(`['dv-ten', 'dv-don-vi', 'dv-gia-adult', 'dv-gia-child', 'dv-ghi-chu-child', 'dv-phi-moi-khach', 'dv-phi-xe-rieng'].map((id) => document.getElementById(id).value)`),
        ["Tour 4 đảo Nha Trang", "perPax", "1.350.000", "950.000", "Trẻ 5–10 tuổi", "50.000", "400.000"]);
      assert.equal(await p.ev(`!!document.querySelector('.sheet [data-khoi="ct-anh"]')`), true, "khối ảnh có sẵn");
      assert.equal(await p.ev(`!!document.querySelector('.sheet #sua-nhom')`), true, "khối nhóm có sẵn");
      assert.ok((await p.ev(coChuNho)) >= 16);
      assert.equal(await p.ev(noOverflowX), true);
      await chupKhung(p, `2${khung === MOB ? "a" : "b"}-sua-dich-vu-${khung.width}`);
      await axe(p, `bảng Sửa dịch vụ ${khung.width}`);
      if (khung === MOB) {
        await p.ev(dongBang);
        await p.waitFor(`!${coBangMo}`, "đóng bảng Sửa", 5000);
      }
    }
    // 1280: sửa giá người lớn.
    await p.ev(go("#dv-gia-adult", "1400000"));
    await p.ev(bamTrongHop("Lưu"));
    await p.waitFor(`!${coBangMo}`, "bảng đóng sau khi lưu", 12000);
    await p.waitFor(`(document.getElementById('notice')?.innerText ?? '') === 'Đã lưu dịch vụ Tour 4 đảo Nha Trang.'`, "câu báo đã lưu", 8000);
    assert.match(await p.ev(`${dongDv("TD101")}.querySelector('.dv-mo .o-phu').innerText`), /1\.400\.000/, "dòng mang giá mới");
    let td2 = (await fetchTrang(p, "GET", "/api/catalog/admin")).json.items.find((x) => x.code === "TD101");
    assert.deepEqual([td2.prices.adult, td2.phiDon.moiKhach, td2.phiDon.xeRieng], [1400000, 50000, 400000], "giá mới; giá gốc phí đưa đón giữ nguyên");
    // Người khác sửa giữa chừng: mở bảng, sửa bằng API (cùng phiên trang), rồi Lưu ⇒ câu 409 của máy chủ hiện trong bảng.
    await moDong(p, "TD101");
    await p.ev(`${dongDv("TD101")}.querySelector('[data-action="sua-dich-vu"]').click()`);
    await p.waitFor(`!!document.querySelector('.sheet #dv-ten')`, "bảng Sửa lần hai", 5000);
    dung(await fetchTrang(p, "PUT", "/api/catalog/TD101", { ten: td2.name, donVi: td2.unit, gia: { ...td2.prices, child: 960000 }, ghiChu: td2.notes, phiDon: td2.phiDon, moTa: td2.moTa, expectedUpdatedAt: td2.updatedAt }), 200, "người khác sửa");
    await p.ev(go("#dv-gia-adult", "1450000"));
    await p.ev(bamTrongHop("Lưu"));
    await p.waitFor(`(document.querySelector('.sheet .alert[role="alert"]')?.innerText ?? '').includes('Dịch vụ vừa được người khác sửa. Tải lại rồi thử lại.')`, "câu 409 trong bảng", 8000);
    await chupKhung(p, "2c-sua-409-1280");
    await p.ev(dongBang);
    await p.waitFor(`!${coBangMo}`, "đóng bảng", 5000);
    td2 = (await fetchTrang(p, "GET", "/api/catalog/admin")).json.items.find((x) => x.code === "TD101");
    assert.equal(td2.prices.adult, 1400000, "lần lưu thua khoá không ghi");
    loiConsole(p, "Sửa dịch vụ");
  });

  // ---- 3) Ngừng bán / Mở bán lại -----------------------------------------------------------------------------------------------------------------------------------------
  await b.step("3", `390: «Ngừng bán» (hộp hỏi) ⇒ dòng đã ngừng; «Mở bán lại» ⇒ đang bán; đi PUT …/ngung-ban, không PATCH cũ${axeNote()}`, async () => {
    await doiKhung(p, MOB);
    await moDong(p, "TD101");
    assert.equal(await p.ev(`!!${nutXoaTrenDong("TD101")}`), true, "dịch vụ ĐANG BÁN có «Xoá» thẳng trên dòng (ADR-0242 Đ3.1)");
    await moViec(p, "TD101");
    assert.equal(await p.ev(coViecTrongBang("Xoá")), false, "«Xoá» không còn trong bảng «⋯»");
    await p.ev(bamViecTrongBang("Ngừng bán"));
    await p.waitFor(`(document.querySelector('.sheet-title')?.innerText ?? '') === 'Ngừng bán Tour 4 đảo Nha Trang?'`, "hộp hỏi Ngừng bán", 8000);
    await chupKhung(p, "3a-hoi-ngung-ban-390");
    await p.ev(bamTrongHop("Ngừng bán"));
    await p.waitFor(`${dongDv("TD101")}?.hasAttribute('data-ngung') === true`, "dòng đã ngừng bán", 8000);
    assert.match(await p.ev(`${dongDv("TD101")}.querySelector('.dv-hh').innerText`), /Đã ngừng bán/);
    await moViec(p, "TD101");
    await p.ev(bamViecTrongBang("Mở bán lại"));
    await p.waitFor(`${dongDv("TD101")}?.hasAttribute('data-ngung') === false`, "dòng đang bán lại", 8000);
    assert.equal(putNgungBan(p), 2, "hai lần PUT …/ngung-ban");
    assert.equal(patchCu(p), 0, "không gọi PATCH /api/catalog/:code");
    assert.equal(await p.ev(`(document.getElementById('error')?.hidden ?? true)`), true, "không có lỗi trên trang");
    await chupKhung(p, "3b-mo-ban-lai-390");
    await axe(p, "sau Mở bán lại 390");
    loiConsole(p, "Ngừng bán / Mở bán lại");
  });

  // ---- 4) Xoá dịch vụ đang bán, không vướng ------------------------------------------------------------------------------------------------------------------------------
  await b.step("4", `390: «Xoá» dịch vụ ĐANG BÁN không vướng (${"dịch vụ vừa thêm"}) ⇒ hộp «Xoá» ⇒ báo ngắn, rời danh sách${axeNote()}`, async () => {
    assert.ok(maMoi, "có mã dịch vụ vừa thêm ở bước 1");
    await bamXoaTrenDong(p, maMoi);
    await p.waitFor(`!!document.querySelector('.sheet[role="alertdialog"] input.o')`, "hộp Xoá", 8000);
    assert.equal(await p.ev(chu(".sheet-title")), "Xoá dịch vụ Lặn ngắm san hô thử?");
    assert.ok((await p.ev(chu(".sheet-body"))).includes(CAU_HOI_XOA));
    await chupKhung(p, "4a-hop-xoa-dang-ban-390");
    await axe(p, "hộp Xoá dịch vụ đang bán 390");
    await p.ev(bamTrongHop("Xoá"));
    await p.waitFor(toast("Đã xoá dịch vụ Lặn ngắm san hô thử."), "báo ngắn đã xoá", 12000);
    await p.waitFor(`!${dongDv(maMoi)}`, "dịch vụ rời danh sách", 12000);
    assert.equal((await fetchTrang(p, "GET", "/api/catalog/admin")).json.items.some((x) => x.code === maMoi), false);
    loiConsole(p, "Xoá dịch vụ đang bán");
  });

  // ---- 5) Xoá dịch vụ đang bán còn vướng ---------------------------------------------------------------------------------------------------------------------------------
  await b.step("5", `390: «Xoá» TTB06 (đang bán, còn đơn nháp) ⇒ hộp giữ nguyên với câu «còn vướng»; dịch vụ VẪN đang bán${axeNote()}`, async () => {
    await p.waitFor(`!${coBangMo}`, "không còn bảng mở", 8000);
    await bamXoaTrenDong(p, "TTB06");
    await p.waitFor(`!!document.querySelector('.sheet[role="alertdialog"] input.o')`, "hộp Xoá TTB06", 8000);
    await p.ev(bamTrongHop("Xoá"));
    await p.waitFor(`!document.querySelector('.hop-ly-do-loi').hidden`, "hộp hiện câu còn vướng", 12000);
    assert.match(await p.ev(chu(".hop-ly-do-loi")), /đơn/i);
    assert.equal(await p.ev(`!!document.querySelector('.sheet[role="alertdialog"]')`), true, "hộp giữ nguyên");
    await chupKhung(p, "5-xoa-con-vuong-390");
    await axe(p, "hộp Xoá còn vướng 390");
    await p.ev(dongBang);
    await p.waitFor(`!${coBangMo}`, "đóng hộp", 5000);
    const t6 = (await fetchTrang(p, "GET", "/api/catalog/admin")).json.items.find((x) => x.code === "TTB06");
    assert.equal(t6?.hidden, false, "TTB06 vẫn đang bán (cả lô Xoá lui)");
    assert.equal(await p.ev(`${dongDv("TTB06")}?.hasAttribute('data-ngung')`), false);
    assert.equal(await p.ev(noOverflowX), true);
    assert.equal(await p.ev(noCodeTruMaDv), "");
    loiConsole(p, "Xoá còn vướng");
  });
  p.close();
} catch (e) {
  console.log(`✗ dựng dữ liệu hỏng: ${String(e?.stack ?? e).split("\n").slice(0, 10).join("\n")}`);
  process.exitCode = 1;
} finally {
  b.xong();
  await env.stop();
}
