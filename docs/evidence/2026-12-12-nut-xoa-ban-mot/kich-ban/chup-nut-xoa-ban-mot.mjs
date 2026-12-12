// Chụp ảnh đánh giá giao diện ADR-0267 bản một (chỉ đọc mã; D1 tạm). Ảnh .png chỉ nằm trên máy (ADR-0215 Đ3).
// AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-12-nut-xoa-ban-mot/kich-ban/chup-nut-xoa-ban-mot.mjs
import "./dat-out.mjs";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNTS, AXE, CHU, MOB, OUT, dungMoiTruong, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";
import { randomUUID } from "node:crypto";

const RONG = { width: 1280, height: 860, mobile: false };
const QTX = { name: "Quản Trị Xoá Ban Một", phone: "0900000867", pin: "246867", permissions: ["ADMIN", "DATA_TRASH"] };
const SU2 = { name: "Toàn Quyền Phụ", phone: "0900000868", pin: "246868", permissions: ["SUPER_ADMIN"] };
const { env, call } = await dungMoiTruong([QTX, SU2, CHU]);
const nhatKy = [];
const ghi = (m) => { console.log(m); nhatKy.push(m); };
const dung = (r, ma, viec) => { if (r.status !== ma) throw new Error(`${viec}: ${r.status} ${r.text}`); return r.json; };
const thu = async (ten, fn) => { try { await fn(); ghi(`OK ${ten}`); } catch (e) { ghi(`LOI ${ten}: ${String(e?.message ?? e).slice(0, 300)}`); } };
const anh = (p, ten) => p.shot(join(OUT, "anh", `${ten}.png`));
const nhin = async (p, ten) => { await sleep(500); const r = await p.send("Page.captureScreenshot", { format: "png" }); writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(r.result.data, "base64")); };
const doiKhung = async (p, k, cho) => {
  await p.send("Emulation.setDeviceMetricsOverride", { width: k.width, height: k.height, deviceScaleFactor: k.mobile ? 2 : 1, mobile: k.mobile });
  await p.send("Emulation.setTouchEmulationEnabled", { enabled: k.mobile });
  await p.send("Page.reload", {});
  await sleep(400);
  await p.waitFor("document.readyState === 'complete'", "tải lại", 12000);
  await p.waitFor(cho, "trang sau tải lại", 15000);
  await sleep(600);
};
const axeLog = async (p, nhan) => {
  if (!AXE) return;
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${AXE}\n;true`);
  const v = await p.ev(`axe.run(document).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, t: x.nodes.slice(0,2).map((n) => n.target.join(' ')) })))`);
  ghi(`AXE ${nhan}: ${JSON.stringify(v)}`);
};
const hien = (sel) => `[...document.querySelectorAll(${JSON.stringify(sel)})].filter((x) => x.getClientRects().length > 0)`;
const bam = (sel, i = 0) => `(() => { const n = ${hien(sel)}[${i}]; if (!n) return false; n.scrollIntoView({ block: 'center' }); n.click(); return true; })()`;
const hopMo = `!!document.querySelector('.sheet[role="alertdialog"]')`;
const trongHop = (nhan) => `(() => { const b = [...document.querySelectorAll('.sheet-foot button')].find((x) => x.innerText.trim() === ${JSON.stringify(nhan)}); if (!b) return false; b.click(); return true; })()`;
const dongHop = `(() => { const b = [...document.querySelectorAll('.sheet-foot button')].find((x) => x.innerText.trim() !== 'Xoá'); if (b) b.click(); return !!b; })()`;
const nhanNutHop = `[...document.querySelectorAll('.sheet-foot button')].map((x) => x.innerText.trim())`;
const tran = "document.documentElement.scrollWidth <= window.innerWidth + 1";
const chuVung = (sel) => `((el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null)(document.querySelector(${JSON.stringify(sel)}))`;

let ID = {};
try {
  // ---- Gieo dữ liệu (API thật) --------------------------------------------------------------------------------------------------------
  const xeR = dung(await call(ACCOUNTS.admin, "POST", "/api/van-chuyen/xe", { plateNumber: "79A-867.01", chassisNumber: "XOABM86701", name: "Xe thử 79A-867.01", modelYear: 2022, passengerCapacity: 16 }), 201, "xe").vehicle;
  for (const loai of ["INSPECTION", "TPL_INSURANCE"]) dung(await call(ACCOUNTS.admin, "POST", `/api/van-chuyen/xe/${xeR.id}/giay-to`, { typeCode: loai, expiryDate: vnDate(400) }), 201, `giấy ${loai}`);
  const tx = dung(await call(SU2, "POST", "/api/staff", { taoHoSoMoi: true, fullName: "Tài Xế Thử Xoá", phone: "0900000869", roles: ["DRIVER_INTERNAL"] }), 201, "tài xế");
  const [{ party_id: txParty }] = env.sql(`SELECT party_id FROM staff WHERE id = '${tx.staff.id}'`);
  dung(await call(ACCOUNTS.admin, "POST", `/api/parties/${txParty}/documents`, { typeCode: "GPLX", number: "791234500867", classCode: "D2", expiryDate: vnDate(400) }), 201, "GPLX");
  const dl = { XE_A: xeR, AN: { partyId: txParty } };
  const mkChuyen = async (ngay, tu, den) => dung(await call(ACCOUNTS.admin, "POST", "/api/van-chuyen/chuyen", { requestId: randomUUID(), xeId: dl.XE_A.id, taiXePartyId: dl.AN.partyId, batDau: { ngay, gio: tu }, ketThuc: { ngay, gio: den } }), 201, `tạo chuyến ${ngay}`).chuyen;
  const huy = async (c) => dung(await call(ACCOUNTS.admin, "POST", `/api/van-chuyen/chuyen/${c.id}/huy`, { version: c.version, requestId: randomUUID(), lyDo: "HUY_KHAC" }), 200, `huỷ ${c.ma}`);
  const cX1 = await mkChuyen(vnDate(8), "18:00", "19:00"); // sẽ xoá bằng giao diện
  const cX2 = await mkChuyen(vnDate(9), "18:00", "19:00"); // xoá bằng API trước (có dòng ở «Dữ liệu đã xoá» + mở bằng Quản trị hệ thống)
  const cX3 = await mkChuyen(vnDate(10), "18:00", "19:00"); // huỷ, giữ lại
  const cP = await mkChuyen(vnDate(11), "18:00", "19:00"); // chưa huỷ
  await huy(cX1); await huy(cX2); await huy(cX3);
  ID = { x1: cX1.id, x2: cX2.id, x3: cX3.id, maX1: cX1.ma, maX2: cX2.ma, planned: cP.id };
  const dden = async (ten) => dung(await call(SU2, "POST", "/api/diem-den", { ten }), 201, `điểm đến ${ten}`).diemDen;
  const dA = await dden("Điểm đến Thử Xoá A"); const dB = await dden("Điểm đến Thử Xoá B");
  const khu = async (ma, ten) => dung(await call(ACCOUNTS.admin, "POST", "/api/location-zones", { code: ma, name: ten, sortOrder: 900 }), 201, `khu vực ${ten}`);
  await khu("KV_THU_A", "Khu vực thử trống A"); await khu("KV_THU_B", "Khu vực thử có địa điểm"); await khu("KV_THU_C", "Khu vực thử trống C");
  const ddm = dung(await call(ACCOUNTS.admin, "POST", "/api/locations", { code: "DD_THU_B", name: "Địa điểm thử trong khu B", locationTypeCode: "HOTEL", sortOrder: 900 }), 201, "địa điểm").location;
  dung(await call(ACCOUNTS.admin, "PUT", `/api/locations/${ddm.id}`, { name: ddm.name, locationTypeCode: ddm.locationTypeCode, address: ddm.address, sortOrder: ddm.sortOrder, active: ddm.active, expectedUpdatedAt: ddm.updatedAt, zoneCode: "KV_THU_B" }), 200, "xếp địa điểm");
  const nhom = async (ten) => dung(await call(ACCOUNTS.admin, "POST", "/api/catalog/groups", { name: ten }), 201, `nhóm ${ten}`).group;
  const nA = await nhom("Nhóm thử trống A"); const nB = await nhom("Nhóm thử trống B");
  const dsN = dung(await call(ACCOUNTS.admin, "GET", "/api/catalog/groups"), 200, "ds nhóm").groups;
  const nCo = dsN.find((g) => g.soDichVu > 0);
  ghi(`nhóm còn dịch vụ: ${nCo ? nCo.name : "KHÔNG CÓ"}`);
  const dd = async (ten) => dung(await call(ACCOUNTS.admin, "POST", "/api/catalog/dac-diem", { ten, giaTri: [{ ten: "Có" }, { ten: "Không" }] }), 201, `đặc điểm ${ten}`);
  await dd("Đặc điểm thử xoá A"); await dd("Đặc điểm thử xoá B");
  ID.nCoTen = nCo?.name; ID.nATen = nA.name;

  // ---- 1) Dữ liệu đã xoá — mọi khối rỗng -------------------------------------------------------------------------------------------------
  await thu("rác rỗng", async () => {
    const p = await env.as(CHU, "/thung-rac", RONG);
    await p.waitFor("document.querySelectorAll('#tr-loc button').length >= 10", "hàng lọc", 15000);
    await sleep(1500);
    await anh(p, "01-du-lieu-da-xoa-rong-1280");
    await axeLog(p, "rác rỗng 1280");
    ghi(`nút lọc 1280: ${await p.ev("document.querySelectorAll('#tr-loc button').length")}; khối: ${await p.ev("document.querySelectorAll('main section.khoi').length")}`);
    await doiKhung(p, MOB, "document.querySelectorAll('#tr-loc button').length >= 10");
    await sleep(1500);
    await anh(p, "02-du-lieu-da-xoa-rong-390");
    await p.ev("window.scrollTo(0,0)");
    await nhin(p, "03-du-lieu-da-xoa-rong-390-dau-trang-hang-loc");
    ghi(`390 tràn ngang: ${!(await p.ev(tran))}; cao hàng lọc: ${await p.ev("document.getElementById('tr-loc').getBoundingClientRect().height")}`);
    p.close();
  });

  // ---- 2) Xoá bằng API cho các dòng «Dữ liệu đã xoá» -----------------------------------------------------------------------------------------
  await thu("xoá API", async () => {
    dung(await call(QTX, "POST", `/api/van-chuyen/chuyen/${cX2.id}/xoa`, { lyDo: "Lập nhầm ngày" }), 200, "xoá chuyến X2");
    dung(await call(SU2, "POST", `/api/diem-den/${dB.ma}/xoa`, { lyDo: "Thêm nhầm" }), 200, "xoá điểm đến B");
    dung(await call(QTX, "POST", "/api/location-zones/KV_THU_C/xoa", { lyDo: "Gộp khu vực" }), 200, "xoá khu vực C");
    dung(await call(QTX, "POST", `/api/catalog/groups/${nB.code}/xoa`, { lyDo: "Nhập nhầm" }), 200, "xoá nhóm B");
    const dac = dung(await call(ACCOUNTS.admin, "GET", "/api/catalog/dac-diem"), 200, "ds đặc điểm").dacDiem.find((a) => a.ten === "Đặc điểm thử xoá B");
    dung(await call(QTX, "POST", `/api/catalog/dac-diem/${dac.code}/xoa`, { lyDo: "Không dùng nữa" }), 200, "xoá đặc điểm B");
  });

  // ---- 3) Quản trị có «Quyền xoá» ----------------------------------------------------------------------------------------------------------
  const p = await env.as(QTX, `/chuyen?id=${ID.x1}`, RONG);
  await thu("chuyến huỷ 1280", async () => {
    await p.waitFor(`${hien("button[data-action='xoa-chuyen']")}.length > 0`, "nút Xoá chuyến", 15000);
    await sleep(800);
    await anh(p, "10-chuyen-da-huy-co-nut-xoa-1280"); await axeLog(p, "chuyến 1280");
    await p.ev(bam("button[data-action='xoa-chuyen']"));
    await p.waitFor(hopMo, "hộp xoá chuyến", 8000);
    ghi(`hộp chuyến: ${await p.ev(chuVung(".sheet"))} | nút: ${JSON.stringify(await p.ev(nhanNutHop))}`);
    await nhin(p, "11-chuyen-hop-xoa-1280"); await axeLog(p, "hộp xoá chuyến 1280");
    await p.ev(dongHop);
  });
  await thu("chuyến huỷ 390", async () => {
    await doiKhung(p, MOB, `${hien("button[data-action='xoa-chuyen']")}.length > 0`);
    await anh(p, "12-chuyen-da-huy-co-nut-xoa-390"); await axeLog(p, "chuyến 390");
    ghi(`390 tràn: ${!(await p.ev(tran))}`);
    await p.ev(bam("button[data-action='xoa-chuyen']"));
    await p.waitFor(hopMo, "hộp", 8000);
    await nhin(p, "13-chuyen-hop-xoa-390"); await axeLog(p, "hộp xoá chuyến 390");
    await p.ev(trongHop("Xoá"));
    await p.waitFor(`!${hopMo} && !location.search.includes('${ID.x1}')`, "xoá xong rời trang", 15000);
    ghi(`sau xoá chuyến: ${await p.ev("location.pathname + location.search")}`);
    await nhin(p, "14-chuyen-sau-khi-xoa-ve-dieu-phoi-390");
  });
  await thu("chuyến chưa huỷ không có nút", async () => {
    await p.send("Page.navigate", { url: `${env.base}/chuyen?id=${ID.planned}` });
    await sleep(2500);
    await p.waitFor("document.readyState === 'complete'", "tải", 12000);
    await sleep(1000);
    ghi(`chuyến chưa huỷ: số nút Xoá = ${await p.ev(`${hien("button[data-action='xoa-chuyen']")}.length`)}`);
    await nhin(p, "15-chuyen-chua-huy-khong-nut-xoa-390");
  });

  await thu("khu vực", async () => {
    await p.send("Page.navigate", { url: `${env.base}/locations` });
    await doiKhung(p, RONG, `${hien("button[data-action='xoa-khu-vuc']")}.length > 0`);
    ghi(`nút Xoá khu vực 1280: ${await p.ev(`${hien("button[data-action='xoa-khu-vuc']")}.length`)}; số khu vực: ${await p.ev("document.querySelectorAll('main .hh-viec').length")}`);
    await p.ev(`${hien("button[data-action='xoa-khu-vuc']")}[0].scrollIntoView({block:'center'})`);
    await nhin(p, "20-dia-diem-khu-vuc-nut-xoa-1280"); await axeLog(p, "địa điểm 1280");
    await anh(p, "21-dia-diem-ca-trang-1280");
    // «Khu vực thử có địa điểm» ⇒ hộp 409 «còn vướng» ở 1280
    const idx = await p.ev(`${hien("button[data-action='xoa-khu-vuc']")}.findIndex((b) => b.closest('.dong, tr, li, div[class]').parentElement.innerText.includes('Khu vực thử có địa điểm') || b.closest('.dong, tr, li')?.innerText.includes('Khu vực thử có địa điểm'))`);
    ghi(`chỉ số nút khu vực có địa điểm: ${idx}`);
    await p.ev(bam("button[data-action='xoa-khu-vuc']", Math.max(idx, 0)));
    await p.waitFor(hopMo, "hộp", 8000);
    ghi(`hộp khu vực: ${await p.ev(chuVung(".sheet-title"))}`);
    await p.ev(trongHop("Xoá"));
    await sleep(2500);
    ghi(`hộp sau «Xoá» (còn vướng?): ${await p.ev(chuVung(".sheet"))} | nút: ${JSON.stringify(await p.ev(nhanNutHop))}`);
    await nhin(p, "22-khu-vuc-hop-con-vuong-1280"); await axeLog(p, "hộp còn vướng khu vực 1280");
    await p.ev(dongHop); await sleep(500);
    // 390
    await doiKhung(p, MOB, `${hien("button[data-action='xoa-khu-vuc']")}.length > 0`);
    ghi(`390 tràn: ${!(await p.ev(tran))}`);
    await p.ev(`${hien("button[data-action='xoa-khu-vuc']")}[0].scrollIntoView({block:'center'})`);
    await nhin(p, "23-dia-diem-khu-vuc-nut-xoa-390"); await anh(p, "24-dia-diem-ca-trang-390"); await axeLog(p, "địa điểm 390");
    await p.ev(bam("button[data-action='xoa-khu-vuc']", 0));
    await p.waitFor(hopMo, "hộp", 8000);
    await nhin(p, "25-khu-vuc-hop-xoa-390");
    await p.ev(trongHop("Xoá"));
    await sleep(3000);
    ghi(`sau xoá khu vực (hộp còn mở? ${await p.ev(hopMo)}): ${await p.ev(chuVung(".sheet"))}`);
    await nhin(p, "26-khu-vuc-sau-khi-xoa-390");
  });

  await thu("nhóm dịch vụ", async () => {
    await p.send("Page.navigate", { url: `${env.base}/catalog` });
    await doiKhung(p, RONG, "!!document.querySelector('.nhom-dong')");
    await anh(p, "30-catalog-nhom-1280"); await axeLog(p, "catalog 1280");
    ghi(`mô tả khối nhóm: ${await p.ev(chuVung(".khoi-mo-ta"))}`);
    await doiKhung(p, MOB, "!!document.querySelector('.nhom-dong')");
    ghi(`390 tràn: ${!(await p.ev(tran))}`);
    await anh(p, "31-catalog-nhom-390");
    const moNhom = async (ten) => {
      await p.ev(`(() => { const d = ${hien(".nhom-dong")}.find((x) => x.innerText.includes(${JSON.stringify(ten)})); const b = d.querySelectorAll('button'); b[b.length-1].scrollIntoView({block:'center'}); b[b.length-1].click(); return true; })()`);
      await sleep(900);
    };
    if (ID.nCoTen) {
      await moNhom(ID.nCoTen);
      await nhin(p, "32-catalog-bang-viec-nhom-co-nut-xoa-390"); await axeLog(p, "bảng ⋯ nhóm 390");
      await p.ev(bam("button[data-act='xoa-nhom']"));
      await p.waitFor(hopMo, "hộp", 8000);
      await nhin(p, "33-catalog-hop-xoa-nhom-390");
      await p.ev(trongHop("Xoá"));
      await sleep(2500);
      ghi(`nhóm còn dịch vụ — hộp sau Xoá: ${await p.ev(chuVung(".sheet"))} | nút: ${JSON.stringify(await p.ev(nhanNutHop))}`);
      await nhin(p, "34-catalog-hop-con-vuong-nhom-390"); await axeLog(p, "hộp còn vướng nhóm 390");
      await p.ev(dongHop); await sleep(600);
    }
    await doiKhung(p, MOB, "!!document.querySelector('.nhom-dong')");
    await moNhom(ID.nATen);
    await p.ev(bam("button[data-act='xoa-nhom']"));
    await p.waitFor(hopMo, "hộp", 8000);
    await p.ev(trongHop("Xoá"));
    await sleep(2500);
    ghi(`xoá nhóm trống — nhóm còn trong danh sách: ${await p.ev(`document.body.innerText.includes(${JSON.stringify(ID.nATen)})`)}`);
    await nhin(p, "35-catalog-sau-khi-xoa-nhom-trong-390");
  });

  await thu("đặc điểm", async () => {
    await p.send("Page.navigate", { url: `${env.base}/dac-diem-dich-vu` });
    await doiKhung(p, RONG, `${hien("button[data-viec='xoa']")}.length > 0`);
    ghi(`nút Xoá đặc điểm 1280: ${await p.ev(`${hien("button[data-viec='xoa']")}.length`)}`);
    await anh(p, "40-dac-diem-nut-xoa-1280"); await axeLog(p, "đặc điểm 1280");
    await doiKhung(p, MOB, `${hien("button[data-viec='xoa']")}.length > 0`);
    ghi(`390 tràn: ${!(await p.ev(tran))}`);
    await anh(p, "41-dac-diem-nut-xoa-390"); await axeLog(p, "đặc điểm 390");
    await p.ev(bam("button[data-viec='xoa']"));
    await p.waitFor(hopMo, "hộp", 8000);
    await nhin(p, "42-dac-diem-hop-xoa-390");
    await p.ev(trongHop("Xoá"));
    await sleep(2500);
    await nhin(p, "43-dac-diem-sau-khi-xoa-390");
  });
  p.close();

  // ---- 4) Quản trị KHÔNG có «Quyền xoá» -----------------------------------------------------------------------------------------------------
  await thu("Quản trị không có Quyền xoá", async () => {
    const a = await env.as(ACCOUNTS.admin, `/chuyen?id=${ID.x3}`, RONG);
    await a.waitFor("document.readyState === 'complete' && document.body.innerText.length > 200", "chuyến", 15000);
    await sleep(1500);
    const dem = async () => a.ev(`${hien("button")}.filter((b) => b.innerText.trim() === 'Xoá').length`);
    ghi(`Quản trị không quyền — chuyến đã huỷ: số «Xoá» = ${await dem()}`);
    await nhin(a, "50-quan-tri-khong-quyen-xoa-chuyen-da-huy-1280");
    for (const d of ["/diem-den", "/locations", "/catalog", "/dac-diem-dich-vu"]) {
      await a.send("Page.navigate", { url: `${env.base}${d}` });
      await sleep(3000);
      await a.waitFor("document.readyState === 'complete'", d, 12000);
      ghi(`Quản trị không quyền ${d}: «Xoá» = ${await dem()}`);
    }
    await doiKhung(a, MOB, "document.readyState === 'complete'");
    await a.send("Page.navigate", { url: `${env.base}/catalog` });
    await sleep(3500);
    await nhin(a, "51-quan-tri-khong-quyen-xoa-catalog-390");
    a.close();
  });

  // ---- 5) Quản trị hệ thống -----------------------------------------------------------------------------------------------------------------
  const s = await env.as(CHU, "/diem-den", RONG);
  await thu("điểm đến", async () => {
    await s.waitFor(`${hien("button[data-action='xoa']")}.length > 0`, "nút Xoá điểm đến", 15000);
    await sleep(800);
    ghi(`nút Xoá điểm đến: ${await s.ev(`${hien("button[data-action='xoa']")}.length`)}; số dòng: ${await s.ev("document.querySelectorAll('main .dong').length")}`);
    await anh(s, "60-diem-den-nut-xoa-1280"); await axeLog(s, "điểm đến 1280");
    await doiKhung(s, MOB, `${hien("button[data-action='xoa']")}.length > 0`);
    ghi(`390 tràn: ${!(await s.ev(tran))}`);
    await anh(s, "61-diem-den-nut-xoa-390"); await axeLog(s, "điểm đến 390");
    await s.ev(bam("button[data-action='xoa']"));
    await s.waitFor(hopMo, "hộp", 8000);
    ghi(`hộp điểm đến: ${await s.ev(chuVung(".sheet-title"))}`);
    await nhin(s, "62-diem-den-hop-xoa-390");
    await s.ev(trongHop("Xoá"));
    await sleep(3000);
    await nhin(s, "63-diem-den-sau-khi-xoa-390");
  });
  await thu("chuyến đã xoá", async () => {
    await s.send("Page.navigate", { url: `${env.base}/chuyen?id=${ID.x2}` });
    await doiKhung(s, RONG, "document.body.innerText.includes('Chuyến này đã bị xoá')");
    ghi(`nút trên chuyến đã xoá: ${JSON.stringify(await s.ev(`${hien("main button")}.map((b) => b.innerText.trim())`))}`);
    await anh(s, "70-chuyen-da-xoa-quan-tri-he-thong-1280"); await axeLog(s, "chuyến đã xoá 1280");
    await doiKhung(s, MOB, "document.body.innerText.includes('Chuyến này đã bị xoá')");
    ghi(`390 tràn: ${!(await s.ev(tran))}`);
    await anh(s, "71-chuyen-da-xoa-quan-tri-he-thong-390"); await axeLog(s, "chuyến đã xoá 390");
  });
  await thu("rác có dòng", async () => {
    await s.send("Page.navigate", { url: `${env.base}/thung-rac` });
    await doiKhung(s, RONG, "document.querySelectorAll('#tr-loc button').length >= 10 && !!document.querySelector('#tr-chuyen-xe-danh-sach .dong')");
    await sleep(1500);
    ghi(`nút lọc: ${JSON.stringify(await s.ev("[...document.querySelectorAll('#tr-loc button')].map((b) => b.innerText.trim())"))}`);
    ghi(`khối: ${JSON.stringify(await s.ev("[...document.querySelectorAll('main section.khoi')].map((x) => x.querySelector('h2')?.innerText + ':' + x.querySelectorAll('.dong').length)"))}`);
    await anh(s, "80-du-lieu-da-xoa-co-dong-1280"); await axeLog(s, "rác có dòng 1280");
    await doiKhung(s, MOB, "document.querySelectorAll('#tr-loc button').length >= 10 && !!document.querySelector('#tr-chuyen-xe-danh-sach .dong')");
    await sleep(1500);
    ghi(`390 tràn: ${!(await s.ev(tran))}; cao hàng lọc: ${await s.ev("document.getElementById('tr-loc').getBoundingClientRect().height")}`);
    await anh(s, "81-du-lieu-da-xoa-co-dong-390"); await axeLog(s, "rác có dòng 390");
    await s.ev("window.scrollTo(0,0)");
    await nhin(s, "82-du-lieu-da-xoa-co-dong-390-dau-trang-hang-loc");
    await s.ev("document.getElementById('tr-chuyen-xe').scrollIntoView({block:'start'})");
    await nhin(s, "83-du-lieu-da-xoa-khoi-chuyen-xe-390");
    await s.ev("document.getElementById('tr-diem-den').scrollIntoView({block:'start'})");
    await nhin(s, "84-du-lieu-da-xoa-khoi-diem-den-390");
    // lọc một khối
    await s.ev(bam("#tr-loc button[data-loc='khu-vuc']"));
    await sleep(800);
    ghi(`nút lọc khu vực có? ${await s.ev("!!document.querySelector('#tr-loc button[aria-pressed=true]') && document.querySelector('#tr-loc button[aria-pressed=true]').innerText")}`);
  });
  s.close();
} catch (e) {
  ghi(`LỖI DỰNG: ${String(e?.stack ?? e).split("\n").slice(0, 8).join("\n")}`);
} finally {
  writeFileSync(join(OUT, "nhat-ky-chay.txt"), nhatKy.join("\n") + "\n");
  await env.stop();
}
