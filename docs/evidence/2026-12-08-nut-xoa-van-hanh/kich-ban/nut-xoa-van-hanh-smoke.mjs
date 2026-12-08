// Nút «Xoá» xe, giấy tờ, địa điểm (ADR-0247 — chủ chưa duyệt lúc viết): Chi tiết xe, Sửa xe, Địa điểm, Danh bạ › Giấy tờ, trang «Dữ liệu đã xoá» trên Chrome thật, D1 tạm,
// ảnh 1280 + 390 (chỉ nằm trên máy — ADR-0215 Đ3). Khuôn: docs/evidence/2026-12-07-xoa-nhieu-dich-vu/kich-ban/xoa-nhieu-dich-vu-smoke.mjs (dp-lib). Dữ liệu đi đường thật (route API),
// dựng HẾT trước khi mở trang; tên, biển số, số giấy tờ GIẢ.
//   1) 1280, Quản trị có «Quyền xoá»: Chi tiết xe có «Xoá» xe và «Xoá» trên dòng giấy tờ; hộp «Xoá giấy tờ … của xe …?» ⇒ «Xoá» ⇒ dòng rời bảng.
//   2) 390, cùng người: Chi tiết xe ⇒ hộp «Xoá xe …?» ⇒ «Xoá» ⇒ về «Xe & giấy tờ», xe rời danh sách; không tràn ngang.
//   3) 1280: Sửa xe có «Xoá» ở thanh nút cuối trang; 390: thanh nút đó ẩn theo khung (khối «Ngừng dùng xe» + «Lưu» dính đáy) nên KHÔNG có «Xoá» — ở khổ hẹp xoá xe từ Chi tiết xe.
//   4) 1280 + 390: Địa điểm có «Xoá» cạnh «Sửa»; câu gợi ý mới trong bảng Sửa; 390 xoá một địa điểm sạch ⇒ rời danh sách.
//   5) 1280 + 390: Danh bạ › hồ sơ › «Giấy tờ» có «Xoá» trên dòng hiện hành; hộp «Xoá giấy tờ … của …?» ⇒ «Xoá» ⇒ dòng rời mục.
//   6) Quản trị KHÔNG có «Quyền xoá»: không nút «Xoá» ở Chi tiết xe, Sửa xe, Địa điểm.
//   7) 1280 + 390, Quản trị hệ thống: «Dữ liệu đã xoá» có bốn khối mới; khối Xe, Giấy tờ của hồ sơ, Địa điểm có dòng vừa xoá kèm «Khôi phục»; khối «Giấy tờ xe» RỖNG vì giấy tờ
//      vừa xoá thuộc xe đã xoá sau đó (ADR-0247 Đ5: giấy tờ ẩn theo xe).
// Chạy từ GỐC repo (worktree), sau `npm run build:web` (không cần mạng ngoài):
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-08-nut-xoa-van-hanh/kich-ban/nut-xoa-van-hanh-smoke.mjs
import "./dat-out.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNTS, CHU, MOB, OUT, assert, axe, axeNote, boDem, dungMoiTruong, noOverflowX, sleep } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";

const RONG = { width: 1280, height: 860, mobile: false };
const QTX = { name: "Quản Trị Xoá Vận Hành", phone: "0900000852", pin: "246852", permissions: ["ADMIN", "DATA_TRASH"] };
const { env, call } = await dungMoiTruong([QTX, CHU]);
const b = boDem("NUT XOA XE, GIAY TO, DIA DIEM (ADR-0247)");
mkdirSync(join(OUT, "anh"), { recursive: true });
const dung = (r, ma, viec) => {
  assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
  return r.json;
};
const chup = async (p, ten) => {
  await sleep(450);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(r.result.data, "base64"));
};
const doiKhung = async (p, khung, cho) => {
  await p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: khung.height, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
  await p.send("Emulation.setTouchEmulationEnabled", { enabled: khung.mobile });
  await p.send("Page.reload", {});
  await sleep(300);
  await p.waitFor("document.readyState === 'complete'", "tải lại theo khổ mới");
  await p.waitFor(cho, "trang sau tải lại", 12000);
};
const chu = (sel) => `((el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null)(document.querySelector(${JSON.stringify(sel)}))`;
/** Nút «Xoá» ĐANG HIỆN (khối hẹp / rộng dựng hai bản — chỉ bản đang thấy) khớp bộ chọn. */
const nutHien = (sel) => `[...document.querySelectorAll(${JSON.stringify(sel)})].filter((x) => x.getClientRects().length > 0 && x.innerText.trim() === 'Xoá')`;
const coNut = (sel) => `${nutHien(sel)}.length > 0`;
const bamNut = (sel) => `(() => { const n = ${nutHien(sel)}[0]; if (!n) return false; n.scrollIntoView({ block: 'center' }); n.click(); return true; })()`;
const hopMo = `!!document.querySelector('.sheet[role="alertdialog"]')`;
const bamTrongHop = (nhan) => `[...document.querySelectorAll('.sheet-foot button')].find((x) => x.innerText.trim() === ${JSON.stringify(nhan)}).click()`;
const loiConsole = (p, ten) => assert.deepEqual(p.consoleErrors.filter((e) => !/40[349]|410|Gone|Not Found|Conflict|favicon/.test(e)), [], `${ten}: lỗi console ${JSON.stringify(p.consoleErrors)}`);
const NUT_XE = "#xe-head button[data-cap='nguy-hiem']";
const NUT_GT_XE = "button[data-action='xoa-giay-to-xe']";
const NUT_DD = "button[data-action='xoa-dia-diem']";
const NUT_GT_HS = "button[data-action='xoa-giay-to']";

try {
  // ---- Dữ liệu (đường thật) -------------------------------------------------------------------------------------------------------------------------------------------
  const xeMoi = async (bien, khung) => dung(await call(ACCOUNTS.admin, "POST", "/api/van-chuyen/xe", { plateNumber: bien, chassisNumber: khung, name: `Xe thử ${bien}`, modelYear: 2022, passengerCapacity: 16 }), 201, `thêm xe ${bien}`).vehicle;
  const XE1 = await xeMoi("79A-852.01", "XOAVH85201");
  const XE2 = await xeMoi("79A-852.02", "XOAVH85202");
  for (const x of [XE1, XE2]) {
    for (const loai of ["INSPECTION", "TPL_INSURANCE"]) dung(await call(ACCOUNTS.admin, "POST", `/api/van-chuyen/xe/${x.id}/giay-to`, { typeCode: loai, expiryDate: "2030-06-30" }), 201, `giấy tờ ${loai}`);
  }
  const themDd = async (ma, ten) => dung(await call(ACCOUNTS.admin, "POST", "/api/locations", { code: ma, name: ten, locationTypeCode: "HOTEL", address: null, sortOrder: 97 }), 201, `địa điểm ${ten}`).location;
  const DD1 = await themDd("XOA_VH_A", "Khách sạn Xoá Thử A");
  const HS = dung(await call(ACCOUNTS.admin, "POST", "/api/parties", { kind: "PERSON", fullName: "Người Có Giấy Tờ Thử", contacts: [] }), 201, "hồ sơ").party;
  dung(await call(ACCOUNTS.admin, "POST", `/api/parties/${HS.id}/documents`, { typeCode: "CCCD", number: "079852000111", expiryDate: "2035-01-01" }), 201, "CCCD");

  // ---- 1) 1280: Chi tiết xe — xoá một giấy tờ -------------------------------------------------------------------------------------------------------------------------
  const p = await env.as(QTX, `/xe-chi-tiet?id=${XE1.id}`, RONG);
  await p.waitFor(coNut(NUT_GT_XE), "nút Xoá giấy tờ xe", 12000);
  await b.step("1", `1280: Chi tiết xe có «Xoá» xe và «Xoá» trên dòng giấy tờ; hộp «Xoá giấy tờ … của xe 79A-852.01?» ⇒ dòng rời bảng${axeNote()}`, async () => {
    assert.equal(await p.ev(coNut(NUT_XE)), true, "nút Xoá xe");
    assert.equal(await p.ev(`${nutHien(NUT_GT_XE)}.length`), 2, "hai dòng giấy tờ, mỗi dòng một nút Xoá");
    await chup(p, "1a-xe-chi-tiet-1280");
    await axe(p, "chi tiết xe 1280");
    const truoc = await p.ev(`${nutHien(NUT_GT_XE)}.length`);
    assert.equal(await p.ev(bamNut(NUT_GT_XE)), true);
    await p.waitFor(hopMo, "hộp xoá giấy tờ xe", 8000);
    assert.match(await p.ev(chu(".sheet-title")), /^Xoá giấy tờ .+ của xe 79A-852\.01\?$/);
    await chup(p, "1b-hop-xoa-giay-to-xe-1280");
    await axe(p, "hộp xoá giấy tờ xe 1280");
    await p.ev(bamTrongHop("Xoá"));
    await p.waitFor(`!${hopMo} && ${nutHien(NUT_GT_XE)}.length === ${truoc - 1}`, "dòng giấy tờ rời bảng", 12000);
    loiConsole(p, "xoá giấy tờ xe");
  });

  // ---- 2) 390: Chi tiết xe — xoá xe -----------------------------------------------------------------------------------------------------------------------------------
  await b.step("2", `390: hộp «Xoá xe 79A-852.01?» ⇒ về «Xe & giấy tờ», xe rời danh sách; không tràn ngang${axeNote()}`, async () => {
    await doiKhung(p, MOB, coNut(NUT_XE));
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, "2a-xe-chi-tiet-390");
    await axe(p, "chi tiết xe 390");
    assert.equal(await p.ev(bamNut(NUT_XE)), true);
    await p.waitFor(hopMo, "hộp xoá xe", 8000);
    assert.equal(await p.ev(chu(".sheet-title")), "Xoá xe 79A-852.01?");
    await chup(p, "2b-hop-xoa-xe-390");
    await axe(p, "hộp xoá xe 390");
    await p.ev(bamTrongHop("Xoá"));
    await p.waitFor("location.pathname === '/xe'", "về trang Xe & giấy tờ", 12000);
    await p.waitFor("document.body.innerText.includes('79A-852.02')", "danh sách xe", 12000);
    assert.equal(await p.ev("document.body.innerText.includes('79A-852.01')"), false, "xe đã xoá rời danh sách");
    loiConsole(p, "xoá xe");
  });

  // ---- 3) Sửa xe -----------------------------------------------------------------------------------------------------------------------------------------------------
  await b.step("3", `1280: Sửa xe có «Xoá» ở thanh nút cuối trang; 390: không có (thanh nút ẩn ở khổ hẹp); không tràn ngang${axeNote()}`, async () => {
    await p.send("Page.navigate", { url: `${env.base}/xe-sua?id=${XE2.id}` });
    await p.waitFor("location.pathname === '/xe-sua' && document.readyState === 'complete'", "mở Sửa xe", 12000);
    await doiKhung(p, RONG, coNut("#xe-nut button[data-cap='nguy-hiem']"));
    assert.equal(await p.ev(noOverflowX), true);
    await p.ev(`${nutHien("#xe-nut button[data-cap='nguy-hiem']")}[0].scrollIntoView({ block: 'center' })`);
    await chup(p, "3a-xe-sua-1280");
    await axe(p, "sửa xe 1280");
    await doiKhung(p, MOB, "!document.getElementById('xe-bottom').hidden");
    await sleep(500);
    assert.equal(await p.ev(noOverflowX), true);
    assert.equal(await p.ev(`${nutHien("button")}.length`), 0, "390: thanh nút cuối trang ẩn — không có «Xoá»");
    await chup(p, "3b-xe-sua-390");
  });

  // ---- 4) Địa điểm --------------------------------------------------------------------------------------------------------------------------------------------------
  await b.step("4", `1280 + 390: Địa điểm có «Xoá» cạnh «Sửa»; câu gợi ý mới; 390 xoá một địa điểm ⇒ rời danh sách${axeNote()}`, async () => {
    await p.send("Page.navigate", { url: `${env.base}/locations` });
    await doiKhung(p, RONG, coNut(NUT_DD));
    assert.ok((await p.ev("document.querySelector('.doan-dan').innerText")).includes("chưa xoá được"), "đoạn dẫn mới của trang Địa điểm");
    await chup(p, "4a-dia-diem-1280");
    await axe(p, "địa điểm 1280");
    await doiKhung(p, MOB, coNut(NUT_DD));
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, "4b-dia-diem-390");
    const nut = `[...document.querySelectorAll(${JSON.stringify(NUT_DD)})].filter((x) => x.getClientRects().length > 0 && x.closest('[data-id], .dong, tr')?.innerText.includes('Khách sạn Xoá Thử A'))`;
    assert.equal(await p.ev(`(() => { const n = ${nut}[0]; if (!n) return false; n.scrollIntoView({ block: 'center' }); n.click(); return true; })()`), true, "nút Xoá của địa điểm thử");
    await p.waitFor(hopMo, "hộp xoá địa điểm", 8000);
    assert.equal(await p.ev(chu(".sheet-title")), "Xoá địa điểm Khách sạn Xoá Thử A?");
    await chup(p, "4c-hop-xoa-dia-diem-390");
    await axe(p, "hộp xoá địa điểm 390");
    await p.ev(bamTrongHop("Xoá"));
    await p.waitFor(`!${hopMo} && !document.querySelector('main').innerText.includes('Khách sạn Xoá Thử A')`, "địa điểm rời danh sách", 12000);
    loiConsole(p, "xoá địa điểm");
  });

  // ---- 5) Danh bạ › Giấy tờ ------------------------------------------------------------------------------------------------------------------------------------------
  await b.step("5", `1280 + 390: Danh bạ › «Giấy tờ» có «Xoá» trên dòng hiện hành; hộp «Xoá giấy tờ … của Người Có Giấy Tờ Thử?» ⇒ dòng rời mục${axeNote()}`, async () => {
    await p.send("Page.navigate", { url: `${env.base}/parties?id=${HS.id}` });
    await doiKhung(p, RONG, coNut(NUT_GT_HS));
    await p.ev(`${nutHien(NUT_GT_HS)}[0].scrollIntoView({ block: 'center' })`);
    await chup(p, "5a-danh-ba-giay-to-1280");
    await axe(p, "danh bạ giấy tờ 1280");
    await doiKhung(p, MOB, coNut(NUT_GT_HS));
    assert.equal(await p.ev(noOverflowX), true);
    await p.ev(`${nutHien(NUT_GT_HS)}[0].scrollIntoView({ block: 'center' })`);
    await chup(p, "5b-danh-ba-giay-to-390");
    assert.equal(await p.ev(bamNut(NUT_GT_HS)), true);
    await p.waitFor(hopMo, "hộp xoá giấy tờ hồ sơ", 8000);
    assert.match(await p.ev(chu(".sheet-title")), /^Xoá giấy tờ .+ của Người Có Giấy Tờ Thử\?$/);
    await chup(p, "5c-hop-xoa-giay-to-ho-so-390");
    await axe(p, "hộp xoá giấy tờ hồ sơ 390");
    await p.ev(bamTrongHop("Xoá"));
    await p.waitFor(`!${hopMo} && !(${coNut(NUT_GT_HS)})`, "giấy tờ rời mục", 12000);
    loiConsole(p, "xoá giấy tờ hồ sơ");
  });
  p.close();

  // ---- 6) Quản trị không có «Quyền xoá» ----------------------------------------------------------------------------------------------------------------------------------
  const a = await env.as(ACCOUNTS.admin, `/xe-chi-tiet?id=${XE2.id}`, RONG);
  await b.step("6", "Quản trị KHÔNG có «Quyền xoá»: không nút «Xoá» ở Chi tiết xe, Sửa xe, Địa điểm", async () => {
    await a.waitFor("document.body.innerText.includes('79A-852.02')", "chi tiết xe 2", 12000);
    await sleep(500);
    assert.equal(await a.ev(`${nutHien("button[data-cap='nguy-hiem']")}.length`), 0, "chi tiết xe");
    for (const duong of [`/xe-sua?id=${XE2.id}`, "/locations"]) {
      await a.send("Page.navigate", { url: `${env.base}${duong}` });
      await a.waitFor("document.readyState === 'complete' && !!document.querySelector('main button')", duong, 12000);
      await sleep(800);
      assert.equal(await a.ev(`${nutHien("button")}.length`), 0, duong);
    }
  });
  a.close();

  // ---- 7) Dữ liệu đã xoá -------------------------------------------------------------------------------------------------------------------------------------------
  const s = await env.as(CHU, "/thung-rac", RONG);
  const coDong = (id) => `!!document.querySelector('#${id}-danh-sach .dong')`;
  const du = `${["tr-xe", "tr-giay-to-ho-so", "tr-dia-diem"].map(coDong).join(" && ")} && (document.getElementById('tr-giay-to-xe-trang-thai')?.innerText ?? '').includes('Chưa có giấy tờ xe nào đã xoá.')`;
  await b.step("7", `1280 + 390: «Dữ liệu đã xoá» có bốn khối mới: Xe, Giấy tờ của hồ sơ, Địa điểm có dòng + «Khôi phục»; Giấy tờ xe rỗng (ẩn theo xe đã xoá)${axeNote()}`, async () => {
    await s.waitFor(du, "bốn khối có dòng", 15000);
    for (const id of ["tr-xe", "tr-giay-to-ho-so", "tr-dia-diem"]) {
      assert.ok((await s.ev(chu(`#${id}-danh-sach .dong`))).includes("Khôi phục"), `${id}: nút Khôi phục`);
    }
    assert.ok((await s.ev(chu("#tr-xe-danh-sach"))).includes("79A-852.01"));
    assert.ok((await s.ev(chu("#tr-dia-diem-danh-sach"))).includes("Khách sạn Xoá Thử A"));
    assert.ok(!(await s.ev(chu("#tr-giay-to-ho-so-danh-sach"))).includes("079852000111"), "khối giấy tờ của hồ sơ không lộ số");
    await s.ev("document.getElementById('tr-xe').scrollIntoView({ block: 'start' })");
    await chup(s, "7a-du-lieu-da-xoa-1280");
    await axe(s, "dữ liệu đã xoá 1280");
    await doiKhung(s, MOB, du);
    assert.equal(await s.ev(noOverflowX), true);
    await s.ev("document.getElementById('tr-xe').scrollIntoView({ block: 'start' })");
    await chup(s, "7b-du-lieu-da-xoa-390");
    loiConsole(s, "dữ liệu đã xoá");
  });
  s.close();
} catch (e) {
  console.log(`✗ dựng dữ liệu hỏng: ${String(e?.stack ?? e).split("\n").slice(0, 10).join("\n")}`);
  process.exitCode = 1;
} finally {
  b.xong();
  await env.stop();
}
