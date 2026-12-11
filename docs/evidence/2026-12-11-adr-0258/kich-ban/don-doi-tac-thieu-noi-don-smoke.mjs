// Kịch bản Chrome + axe — ADR-0258 «Đơn đối tác chưa có nơi đón vẫn xác nhận» (chủ duyệt 11/12/2026: «1-a, 2-a, duyệt ADR-0258»). Hai khổ 390 và 1280. D1 local tạm; tên, SĐT, địa chỉ GIẢ.
// Thay phần «Còn vé bắt nơi đón» của kịch bản ADR-0221 (docs/evidence/2026-11-21-adr-0221/kich-ban/noi-don-doi-tac-smoke.mjs — hồ sơ có ngày, giữ nguyên).
// Chạy từ GỐC worktree, sau `npm run build:web` (ảnh để NGOÀI kho — `.gitignore` chặn ảnh trong kho, ADR-0215 Đ3):
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js OUT=$HOME/tourdao-adr-0258 node docs/evidence/2026-12-11-adr-0258/kich-ban/don-doi-tac-thieu-noi-don-smoke.mjs
// Công tắc «Đối tác không nhập nơi đón» và mẫu đưa đón «Hai chiều» của TTB06 đặt bằng API của Quản trị hệ thống (màn công tắc không đổi ở ADR này). Luồng mỗi khổ:
//   1. Đối tác chọn dịch vụ «Hai chiều» → hai dòng gọn «Chiều đi», «Chiều về» (lượt chưa có nơi đón ghi «Chưa có nơi đón»), không lỗi → Gửi đơn được (chờ văn phòng vì chưa có giờ).
//   2. Bán hàng mở đơn: ô «Nơi đón · Chiều đi · …» KHÔNG ghi «(bắt buộc)»; chọn giờ, bấm «Còn vé, xác nhận đơn» mà KHÔNG điền nơi đón → đơn xác nhận, lượt vẫn «Chưa có nơi đón».
//   3. «Đơn đối tác không cần giờ đón» bật: Đối tác bấm «Đón» (dịch vụ một chiều, ẩn hết ô) → Gửi đơn → đơn xác nhận ngay dù chưa có nơi đón.
//   4. Bán hàng mở bảng Điều phối ngày đi: lượt chưa có nơi đón ghi «Chưa có nơi đón», không lộ chữ tạm.
// Trang dùng chung kho cookie: mỗi phần mở trang của đúng một tài khoản, đóng rồi mới mở trang tài khoản khác. Quản trị hệ thống chỉ gọi API (không mở trang).
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { AXE, CHU, LOC_BEN_TAU, MOB, OUT, assert, axe, axeNote, boDem, click, dungMoiTruong, fetchTrang, noCode, noOverflowX, sleep, typeInto, vnDate } from "../../2026-11-24-khung-goc-dot-b/kich-ban/dp-lib.mjs";

const DOITAC = { name: "Đối Tác Thiếu Nơi Đón", phone: "0900000781", pin: "246781", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" }; // ADR-0185: Đối tác phải có vai trò đối tác
const BAN = { name: "Bán Hàng Điền Sau", phone: "0900000782", pin: "246782", permissions: ["SALES"] };
const { env, call } = await dungMoiTruong([CHU, DOITAC, BAN]);
const b = boDem("ADR-0258 DON DOI TAC THIEU NOI DON");
mkdirSync(join(OUT, "anh"), { recursive: true });
const DESK_RONG = { width: 1280, height: 820, mobile: false };
const NGAY = vnDate(3);
const CHU_TAM = "(chưa ghi nơi đón)";
const TEN_HAI_CHIEU = "Motor nước";
const TEN_BEN = "Bến tàu du lịch Nha Trang";
const dung = (r, ma, viec) => assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);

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
const axeVung = async (p, sel, label) => {
  if (!AXE) return;
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${AXE}\n;true`);
  const v = await p.ev(`axe.run(document.querySelector(${JSON.stringify(sel)})).then((r) => r.violations.filter((x) => x.impact === 'critical' || x.impact === 'serious').map((x) => ({ id: x.id, impact: x.impact, target: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) })))`);
  assert.deepEqual(v, [], `axe (${label}): ${JSON.stringify(v)}`);
};
const docTxt = (p, sel) => p.ev(`((e) => e ? e.innerText.replace(/\\s+/g, ' ').trim() : null)(document.querySelector(${JSON.stringify(sel)}))`);
const hien = (p, sel) => p.ev(`((e) => !!e && e.getClientRects().length > 0)(document.querySelector(${JSON.stringify(sel)}))`);
const coChu = (p, chu) => p.ev(`document.querySelector('main').innerText.replace(/\\s+/g, ' ').includes(${JSON.stringify(chu)})`);
const loiConsole = (p, o) => assert.deepEqual(p.consoleErrors, [], `lỗi console (${o}): ${p.consoleErrors}`);

/** Đối tác mở form mới, điền ngày đi + khách TRƯỚC (mẫu chặng tạo sẵn theo ngày đi), chọn dịch vụ `ma`, 2 người lớn. */
const moForm = async (khung, ma) => {
  const p = await env.as(DOITAC, "/order-form", khung);
  await p.ev(typeInto("#orderDate", NGAY));
  await p.ev(typeInto("#customerName", "Khách Thử Thiếu Nơi Đón"));
  await p.ev(typeInto("#customerPhone", "0903 261 258"));
  await p.ev("document.getElementById('catalog-q').focus(); true");
  await p.waitFor(`new RegExp(${JSON.stringify(ma)}).test(document.getElementById('catalog-list').textContent)`, `ô tìm danh mục có ${ma}`, 12000);
  await p.ev(typeInto("#catalog-q", ma));
  await p.waitFor("document.querySelectorAll('#catalog-list .catalog-pick').length === 1", `lọc ${ma}`);
  await p.ev("document.querySelector('#catalog-list .catalog-pick').click(); true");
  await p.waitFor(`!!document.querySelector('#services .svc .counter-field[aria-label="Người lớn"]')`, "thẻ dịch vụ");
  await p.ev(typeInto('#services .svc .counter-field[aria-label="Người lớn"]', "2"));
  await sleep(400);
  return p;
};
/** Trạng thái khối Đưa đón của thẻ đầu: lớp gốc, số lượt, dòng tóm tắt đang hiện, nút đang sáng, lỗi đang hiện. */
const khoiDuaDon = (p) => p.ev(`(() => {
  const goc = document.querySelector('#services .svc .dd-chon-don')?.parentElement;
  if (!goc) return null;
  const thay = (e) => e.getClientRects().length > 0;
  return {
    anHet: goc.classList.contains('dd-an-het-luot'), chiNoiDon: goc.classList.contains('dd-chi-noi-don'),
    soLuotTrongDom: goc.querySelectorAll('.dd-chang').length,
    tomTat: [...goc.querySelectorAll('.dd-tom-tat-chu')].filter(thay).map((e) => e.textContent.replace(/\\s+/g, ' ').trim()),
    oNoiDonHien: [...goc.querySelectorAll('[data-o$=":don"]')].filter(thay).length,
    nut: [...goc.querySelectorAll('.dd-chon-don button')].filter(thay).map((x) => x.textContent.trim() + ':' + x.getAttribute('aria-pressed')),
    loiHien: [...goc.querySelectorAll('.field-error')].filter((e) => thay(e) && e.textContent.trim() !== '').map((e) => e.textContent.trim()),
  };
})()`);
/** Bấm «Gửi đơn», chờ sang trang đơn; trả id đơn. */
const guiDon = async (p) => {
  await p.ev("document.getElementById('save').click(); true");
  try {
    await p.waitFor("location.pathname === '/order' && !!new URLSearchParams(location.search).get('id')", "chuyển tới /order?id=… sau khi gửi", 15000);
  } catch (e) {
    throw new Error(`${e.message}\n#save-error: ${await p.ev("document.getElementById('save-error')?.textContent ?? ''").catch(() => "?")}`);
  }
  const id = await p.ev("new URLSearchParams(location.search).get('id')");
  await p.waitFor(`document.querySelector('main').innerText.includes('Tổng cộng')`, "trang đơn", 12000);
  await sleep(600);
  return id;
};

const buoc = async (khung, hau) => {
  // ---- 1. Đối tác: dịch vụ «Hai chiều» ----
  let p = await moForm(khung, "TTB06");
  let donCho = "";
  await b.step(`${hau}-1`, `${hau}: Đối tác chọn dịch vụ «Hai chiều» → hai dòng gọn «Chiều đi … Chưa có nơi đón → ${TEN_BEN}» và «Chiều về … ${TEN_BEN}», không ô nơi đón nào hiện, không lỗi${axeNote()}`, async () => {
    const k = await khoiDuaDon(p);
    assert.ok(k, "có khối Đưa đón");
    assert.equal(k.anHet, false, `hai lượt: không ẩn hết — ${JSON.stringify(k)}`);
    assert.equal(k.chiNoiDon, false);
    assert.equal(k.soLuotTrongDom, 2, "mẫu Hai chiều tạo sẵn chiều đi và chiều về");
    assert.deepEqual(k.nut, ["Đón:true", "Không đón:false"]);
    assert.deepEqual(k.tomTat, [`Chiều đi · Văn phòng sẽ báo giờ đón · Chưa có nơi đón → ${TEN_BEN}`, `Chiều về · Văn phòng sẽ báo giờ đón · ${TEN_BEN}`], JSON.stringify(k));
    assert.equal(k.oNoiDonHien, 0, "không ô nơi đón nào mở sẵn");
    assert.deepEqual(k.loiHien, []);
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `01-form-hai-chieu-${hau}`, khung);
    await axe(p, `form đối tác dịch vụ hai chiều ${hau}`);
  });
  await b.step(`${hau}-2`, `${hau}: Đối tác bấm «Gửi đơn» → đơn chờ văn phòng (thiếu giờ); chiều đi mang chữ tạm, chiều về giữ bến tàu; trang đơn ghi «Chưa có nơi đón», «Văn phòng sẽ điền nơi đón.», không lộ chữ tạm`, async () => {
    donCho = await guiDon(p);
    const tra = await fetchTrang(p, "GET", `/api/orders/${donCho}`);
    dung(tra, 200, "đối tác đọc đơn vừa gửi");
    const legs = tra.json.order.services[0].legs;
    const di = legs.find((l) => l.direction === "OUT");
    const ve = legs.find((l) => l.direction === "RETURN");
    assert.deepEqual([di.pickupLocationId, di.pickupPlace], [null, CHU_TAM], "máy chủ ghi chữ tạm cho chiều đi");
    assert.equal(ve.pickupLocationId, LOC_BEN_TAU, "chiều về đón ở nơi trả mặc định của dịch vụ");
    assert.ok(tra.json.xacNhan?.yeuCau, `đơn đang chờ văn phòng (chưa có giờ) — ${JSON.stringify(tra.json.xacNhan).slice(0, 200)}`);
    assert.equal(await coChu(p, "Chưa có nơi đón"), true);
    assert.equal(await coChu(p, "Văn phòng sẽ điền nơi đón."), true);
    assert.equal(await coChu(p, CHU_TAM), false, "không lộ chữ tạm");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `02-don-hai-chieu-cho-${hau}`, khung);
    loiConsole(p, "đối tác");
  });
  p.close();

  // ---- 2. Bán hàng: Còn vé KHÔNG điền nơi đón ----
  p = await env.as(BAN, `/order?id=${donCho}`, khung);
  await p.waitFor(`!!document.querySelector('[data-action="quyet-dinh-con-ve"]')`, "bảng quyết định", 12000);
  const legDi = (await fetchTrang(p, "GET", `/api/orders/${donCho}`)).json.order.services[0].legs.find((l) => l.direction === "OUT").id;
  await b.step(`${hau}-3`, `${hau}: Bán hàng thấy ô «Nơi đón · Chiều đi · ${TEN_HAI_CHIEU}» (không «bắt buộc»), cỡ 16px; chọn giờ rồi «Còn vé, xác nhận đơn» KHÔNG điền nơi đón → đơn xác nhận, lượt vẫn «Chưa có nơi đón»${axeNote()}`, async () => {
    assert.equal(await hien(p, `#cx-noi-${legDi}`), true, "ô nơi đón hiện");
    assert.equal(await p.ev(`getComputedStyle(document.querySelector('#cx-noi-${legDi}')).fontSize`), "16px");
    assert.equal(await p.ev(`document.querySelector('label[for="cx-noi-${legDi}"] .cx-nhan').textContent`), `Nơi đón · Chiều đi · ${TEN_HAI_CHIEU}`);
    assert.equal(await p.ev(noCode), "");
    await p.ev(`document.querySelector('[data-khoi="xac-nhan-don"]').scrollIntoView({ block: 'start' })`);
    await chup(p, `03-con-ve-o-khong-bat-buoc-${hau}`, khung);
    await axe(p, `bảng Còn vé ${hau}`);
    await p.waitFor(`document.querySelector('#cx-gio-${legDi}').options.length > 2`, "khung giờ đón đã nạp", 8000);
    await p.ev(`(() => { const s = document.querySelector('#cx-gio-${legDi}'); s.value = s.options[1].value; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await p.ev(click('[data-action="quyet-dinh-con-ve"]'));
    // Hộp hỏi chung `hoiXacNhan` (web/bang-truot.ts, đợt G1 01/12): nút đồng ý là `.nut[data-tong="nguy-hiem"]` trong khung `.sheet-foot-xac-nhan`.
    await p.waitFor(`!!document.querySelector('.sheet-foot-xac-nhan [data-tong="nguy-hiem"]')`, "hộp hỏi lại trước Còn vé, xác nhận đơn (không bị chặn vì thiếu nơi đón)", 8000);
    await p.ev(click('.sheet-foot-xac-nhan [data-tong="nguy-hiem"]'));
    try {
      await p.waitFor(`!document.querySelector('[data-action="quyet-dinh-con-ve"]')`, "bảng quyết định biến mất", 12000);
    } catch (e) {
      throw new Error(`${e.message}\ncâu lỗi của bảng: ${await docTxt(p, '[data-khoi="xac-nhan-don"]')}`);
    }
    const o = (await fetchTrang(p, "GET", `/api/orders/${donCho}`)).json.order;
    assert.equal(o.status, "confirmed");
    assert.equal(o.services[0].legs.find((l) => l.id === legDi).pickupPlace, CHU_TAM, "lượt giữ chữ tạm — vai nội bộ điền sau");
    await sleep(500);
    assert.equal(await coChu(p, "Chưa có nơi đón"), true, "Chi tiết đơn vẫn ghi «Chưa có nơi đón»");
    assert.equal(await coChu(p, CHU_TAM), false);
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `04-don-da-xac-nhan-chua-noi-don-${hau}`, khung);
    loiConsole(p, "bán hàng");
  });
  p.close();

  // ---- 3. «Đơn đối tác không cần giờ đón» bật: dịch vụ một chiều, Gửi đơn → xác nhận ngay ----
  dung(await call(CHU, "POST", "/api/cai-dat/khong-can-gio-don", { bat: true }), 200, "bật «Đơn đối tác không cần giờ đón»");
  p = await moForm(khung, "TD101");
  await b.step(`${hau}-4`, `${hau}: «Đơn đối tác không cần giờ đón» bật — Đối tác bấm «Đón» (ẩn hết ô của lượt) → «Gửi đơn» → đơn xác nhận ngay dù chưa có nơi đón; trang đơn ghi «Chưa có nơi đón»`, async () => {
    assert.equal(await p.ev(click('[data-action="them-dua-don"]')), true, "bấm được nút «Đón»");
    await sleep(400);
    const k = await khoiDuaDon(p);
    assert.equal(k.anHet, true, JSON.stringify(k));
    assert.deepEqual(k.loiHien, []);
    const id = await guiDon(p);
    const o = (await fetchTrang(p, "GET", `/api/orders/${id}`)).json.order;
    assert.equal(o.status, "confirmed", "tự xác nhận (nhánh B)");
    assert.equal(o.services[0].legs[0].pickupPlace, CHU_TAM);
    assert.equal(await coChu(p, "Chưa có nơi đón"), true);
    assert.equal(await coChu(p, CHU_TAM), false);
    await chup(p, `05-don-tu-xac-nhan-${hau}`, khung);
    loiConsole(p, "đối tác (tự xác nhận)");
  });
  p.close();
  dung(await call(CHU, "POST", "/api/cai-dat/khong-can-gio-don", { bat: false }), 200, "tắt «Đơn đối tác không cần giờ đón»");

  // ---- 4. Bán hàng: bảng Điều phối ngày đi ----
  p = await env.as(BAN, `/dieu-phoi?ngay=${NGAY}`, khung);
  await b.step(`${hau}-5`, `${hau}: bảng Điều phối ngày đi — lượt chưa có nơi đón ghi «Chưa có nơi đón», không lộ chữ tạm${axeNote()}`, async () => {
    await p.waitFor(`document.querySelector('main').innerText.includes('Chưa có nơi đón')`, "lượt «Chưa có nơi đón» trên bảng", 15000);
    assert.equal(await coChu(p, CHU_TAM), false, "không lộ chữ tạm");
    // Người đánh giá giao diện 11/12 (S7): thẻ lượt chưa có nơi đón phải báo TRƯỚC khi bấm xếp — chip «Chưa có nơi đón» (khuôn chip «Chưa chốt giờ»); máy chủ vẫn chặn lệnh xếp.
    const theThieu = await p.ev(`[...document.querySelectorAll('.dp-leg')].filter((t) => /Chưa có nơi đón →/.test(t.innerText)).map((t) => [...t.querySelectorAll('.chip')].map((c) => c.textContent.trim()))`);
    assert.ok(theThieu.length > 0, "có thẻ lượt chưa có nơi đón ở cột Chưa xếp");
    for (const chips of theThieu) assert.ok(chips.includes("Chưa có nơi đón"), `thẻ thiếu chip «Chưa có nơi đón»: ${JSON.stringify(chips)}`);
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `06-dieu-phoi-chua-noi-don-${hau}`, khung);
    loiConsole(p, "bảng Điều phối");
  });
  p.close();
};

try {
  // ---- Chuẩn bị (Quản trị hệ thống, API) — TRONG khối có dọn dẹp: bật công tắc; TTB06 «Hai chiều», giờ về gợi ý 16:30, nơi trả mặc định là bến tàu (route trả 201: một bản mẫu mới) ----
  dung(await call(CHU, "POST", "/api/cai-dat/noi-don-doi-tac", { bat: true }), 200, "bật «Đối tác không nhập nơi đón»");
  dung(await call(CHU, "POST", "/api/van-chuyen/mau-chang/TTB06", { mode: "ROUND_TRIP", returnTimeHint: "16:30", noiTraMacDinhId: LOC_BEN_TAU }), 201, "mẫu đưa đón Hai chiều cho TTB06");
  await buoc(MOB, "390");
  await buoc(DESK_RONG, "1280");
} finally {
  await env.stop?.();
}
b.xong();
