// «XOÁ HẲN» ĐƠN (ADR-0288 Đ2) trên Chrome thật, D1 tạm, 390 + 1280 (ảnh chỉ nằm trên máy — ADR-0215 Đ3). Dữ liệu đi đường thật; tên, SĐT GIẢ.
//   1) Toàn quyền: khối «Đơn hàng» có ô chọn, «Chọn tất cả», «Xoá hẳn» cạnh «Khôi phục» (1280 + 390).
//   2) Toàn quyền «Xoá hẳn» một đơn có tiền: hộp nêu tiền sẽ mất; thiếu lý do / chứng từ / sai PIN bị chặn trong hộp; đúng thì đơn rời trang.
//   3) Quản trị: không thấy khối tài khoản, không «Khôi phục», không đường dẫn; «Chọn tất cả» rồi xoá hẳn hai đơn; trang trống.
//   4) ADR-0291, Quản trị ở khối «Hồ sơ»: chọn tất cả ba hồ sơ; hồ sơ còn đơn đứng ngoài lượt kèm lý do, hai hồ sơ kia xoá hẳn được (390).
//   5) ADR-0291, Toàn quyền ở khối «Tài khoản»: hộp báo trước nhật ký sẽ hiện «Người dùng đã xoá»; xoá xong dòng rời trang (1280).
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh OUT=<thư mục ảnh, ngoài kho> node docs/evidence/2026-12-26-xoa-han-don/kich-ban/xoa-han-don-smoke.mjs
import "./dat-out.mjs";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNTS, CHU, MOB, OUT, assert, axeNote, boDem, click, dungMoiTruong, noCode, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";

// axe bỏ qua thanh trên `#topbar` (nút ảnh đại diện — đỏ ở MỌI trang có thanh trên, đã ghi ở đợt D1; khuôn bản chép đợt E).
const _AXE = process.env.AXE_JS ? readFileSync(process.env.AXE_JS, "utf8") : null;
const axe = async (p, label) => {
  if (!_AXE) return;
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${_AXE}\n;true`);
  const v = await p.ev(`axe.run({ exclude: [['#topbar']] }).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help, target: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) })))`);
  assert.deepEqual(v.filter((x) => x.impact === "critical" || x.impact === "serious"), [], `axe (${label})`);
};

const RONG = { width: 1280, height: 860, mobile: false };
const QT = { name: "Quản Trị Xoá Hẳn", phone: "0900000782", pin: "246782", permissions: ["ADMIN"] };
const { env, call } = await dungMoiTruong([CHU, QT]);
const b = boDem("XOA HAN DON");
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

const nutHop = (nhan) => `[...document.querySelectorAll('.sheet-foot button')].find((x) => x.innerText.trim() === ${JSON.stringify(nhan)})`;
let seq = 0;
async function donXoa(ten, soTien) {
  const r = await call(ACCOUNTS.salesA, "POST", "/api/orders", {
    customerName: ten, customerPhone: "0903 781 002", customerEmail: "", customerNote: "", discount: 0, depositAmount: 0, depositMethod: null, paymentNote: "",
    services: [{ kind: "catalog", catalogCode: "TTB06", pickupChoice: "KHONG_DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 800000 }, departDate: vnDate(6), legs: [] }],
    passengers: [], newBooker: { fullName: `${ten} Mua`, phone: `09037820${String(++seq).padStart(2, "0")}` },
  });
  dung(r, 201, "lập đơn");
  dung(await call(ACCOUNTS.salesA, "POST", `/api/orders/${r.json.order.id}/status`, { status: "confirmed" }), 200, "xác nhận");
  if (soTien) dung(await call(ACCOUNTS.salesA, "POST", `/api/orders/${r.json.order.id}/payments`, { soTien, hinhThuc: "CASH", nguoiThu: "toi" }), 201, "thu tiền");
  dung(await call(CHU, "POST", `/api/orders/${r.json.order.id}/xoa`, { lyDo: "Đơn thử" }), 200, "xoá");
  return { id: r.json.order.id, ma: r.json.order.orderCode };
}

try {
  const x = await donXoa("Khách Xoá Hẳn Một", 500000);
  const y = await donXoa("Khách Xoá Hẳn Hai", 0);
  const z = await donXoa("Khách Xoá Hẳn Ba", 300000);

  let p = await env.as(CHU, "/thung-rac", RONG);
  await b.step("1", `1280 + 390 Toàn quyền: ô chọn, «Chọn tất cả», «Xoá hẳn» cạnh «Khôi phục»${axeNote()}`, async () => {
    await p.waitFor(`document.querySelectorAll('#tr-don [data-order-id]').length === 3`, "ba dòng đơn", 12000);
    assert.equal(await p.ev(`document.querySelectorAll('#tr-don [data-action="xoa-han"]').length`), 3);
    assert.equal(await p.ev(`document.querySelectorAll('#tr-don [data-action="khoi-phuc"]').length`), 3);
    assert.equal(await p.ev(`document.querySelector('#tr-don [data-action="xoa-han-da-chon"]').disabled`), true, "chưa chọn thì khoá");
    await chup(p, "1a-danh-sach-1280", RONG);
    await axe(p, "danh sách 1280");
    await doiKhung(p, MOB);
    await p.waitFor(`document.querySelectorAll('#tr-don [data-order-id]').length === 3`, "390 ba dòng", 12000);
    assert.equal(await p.ev(noOverflowX), true);
    await p.ev(click('#tr-don [data-action="chon-tat-ca"]'));
    assert.equal(await p.ev(`document.querySelectorAll('#tr-don input[type=checkbox]:checked').length`), 3);
    await chup(p, "1b-chon-tat-ca-390", MOB);
    await axe(p, "danh sách 390");
    await p.ev(click('#tr-don [data-action="chon-tat-ca"]'));
    assert.equal(await p.ev(`document.querySelectorAll('#tr-don input[type=checkbox]:checked').length`), 0);
  });

  await b.step("2", `390 Toàn quyền xoá hẳn một đơn có tiền: ba lần chặn trong hộp rồi xoá được${axeNote()}`, async () => {
    await p.ev(click(`[data-order-id="${x.id}"] [data-action="xoa-han"]`));
    await p.waitFor(`!!document.querySelector('#xoa-han-pin')`, "hộp xác nhận", 12000);
    assert.equal(await p.ev(chu(".sheet-title")), `Xoá hẳn đơn ${x.ma}?`);
    const than = await p.ev(chu(".sheet-body"));
    assert.ok(than.includes("Không khôi phục được.") && than.includes("500.000 ₫"), than);
    assert.equal(await p.ev(noCode), "");
    await chup(p, "2a-hop-390", MOB);
    await axe(p, "hộp 390");
    const bam = () => p.ev(`${nutHop("Xoá hẳn")}.click()`);
    const baoLoi = () => p.waitFor(`!document.querySelector('.sheet .alert').hidden`, "câu chặn", 8000);
    await bam(); await baoLoi();
    await p.ev(go("#xoa-han-ly-do", "Dọn đơn thử"));
    await bam(); await baoLoi();
    assert.ok((await p.ev(chu(".sheet .alert"))).includes("chứng từ"));
    await p.ev(click("#xoa-han-chung-tu"));
    await p.ev(go("#xoa-han-pin", "111111"));
    await bam();
    await p.waitFor(`(document.querySelector('.sheet .alert')?.innerText ?? '').includes('PIN không đúng')`, "sai PIN", 12000);
    await chup(p, "2b-sai-pin-390", MOB);
    await p.ev(go("#xoa-han-pin", CHU.pin));
    await bam();
    await p.waitFor(`(document.querySelector('.sheet-body')?.innerText ?? '').includes('Đã xoá hẳn 1 đơn')`, "kết quả", 20000);
    await chup(p, "2c-ket-qua-390", MOB);
    await p.ev(`${nutHop("Đóng")}.click()`);
    await p.waitFor(`document.querySelectorAll('#tr-don [data-order-id]').length === 2`, "đơn rời trang", 12000);
    const mo = await call(CHU, "GET", `/api/orders/${x.id}`);
    assert.ok([404, 410].includes(mo.status), mo.text);
    loiConsole({ consoleErrors: p.consoleErrors.filter((e) => !/401|Unauthorized/.test(e)) }, "Toàn quyền");
  });
  p.close();

  p = await env.as(QT, "/thung-rac", RONG);
  await b.step("3", `1280 Quản trị: không khối tài khoản, không «Khôi phục»; «Chọn tất cả» → xoá hẳn hai đơn → trang trống${axeNote()}`, async () => {
    await p.waitFor(`document.querySelectorAll('#tr-don [data-order-id]').length === 2`, "hai dòng", 12000);
    assert.equal(await p.ev(`document.querySelector('#tr-tai-khoan').getClientRects().length`), 0, "Quản trị không thấy khối tài khoản");
    assert.ok(await p.ev(`document.querySelector('#tr-ho-so').getClientRects().length > 0`), "ADR-0291: Quản trị thấy khối hồ sơ");
    assert.equal(await p.ev(`document.querySelectorAll('[data-action="khoi-phuc"]').length`), 0);
    assert.equal(await p.ev(`document.querySelectorAll('#tr-don .dong a').length`), 0);
    assert.ok(await p.ev(`[...document.querySelectorAll('#sidebar a')].some((a) => a.getAttribute('href') === '/thung-rac')`), "mục thanh bên");
    await chup(p, "3a-quan-tri-1280", RONG);
    await p.ev(click('#tr-don [data-action="chon-tat-ca"]'));
    await p.ev(click('#tr-don [data-action="xoa-han-da-chon"]'));
    await p.waitFor(`!!document.querySelector('#xoa-han-pin')`, "hộp", 12000);
    assert.equal(await p.ev(chu(".sheet-title")), "Xoá hẳn 2 đơn?");
    assert.ok((await p.ev(chu(".sheet-body"))).includes("1 đơn có tiền: 300.000 ₫"));
    await chup(p, "3b-hop-hai-don-1280", RONG);
    await axe(p, "hộp 1280");
    await p.ev(go("#xoa-han-ly-do", "Dọn đơn thử"));
    await p.ev(click("#xoa-han-chung-tu"));
    await p.ev(go("#xoa-han-pin", QT.pin));
    await p.ev(`${nutHop("Xoá hẳn")}.click()`);
    await p.waitFor(`(document.querySelector('.sheet-body')?.innerText ?? '').includes('Đã xoá hẳn 2 đơn')`, "kết quả", 30000);
    await p.ev(`${nutHop("Đóng")}.click()`);
    await p.waitFor(`document.querySelectorAll('#tr-don [data-order-id]').length === 0`, "trang trống", 12000);
    await chup(p, "3c-trong-1280", RONG);
    loiConsole(p, "Quản trị");
  });
  p.close();

  // ---- ADR-0291 ----
  const hoSo = async (ten, so) => {
    const r = await call(CHU, "POST", "/api/parties", { kind: "PERSON", fullName: ten, contacts: [{ kind: "PHONE", value: so }] });
    dung(r, 201, "tạo hồ sơ");
    return r.json.party.id;
  };
  const [h1, h2] = [await hoSo("Nguyễn Hồ Sơ Một", "0903782101"), await hoSo("Trần Hồ Sơ Hai", "0903782102")];
  for (const id of [h1, h2]) dung(await call(CHU, "POST", `/api/parties/${id}/xoa`, { lyDo: "Nhập trùng" }), 200, "xoá hồ sơ");
  // Khách của đơn thứ ba: đơn đã xoá hẳn thì hồ sơ rảnh; dựng riêng một hồ sơ còn đơn đang nằm ở «Dữ liệu đã xoá».
  const con = await donXoa("Khách Còn Đơn", 0);
  const nguoiMua = (await call(CHU, "GET", `/api/orders/${con.id}`)).json.order;
  const h3 = nguoiMua.bookerPartyId ?? nguoiMua.booker?.partyId ?? nguoiMua.booker?.id;
  assert.ok(h3, "không thấy người đặt của đơn");
  dung(await call(CHU, "POST", `/api/parties/${h3}/xoa`, { lyDo: "Nhập trùng" }), 200, "xoá hồ sơ còn đơn đã xoá");
  p = await env.as(QT, "/thung-rac?loai=ho_so", MOB);
  await b.step("4", `390 Quản trị, khối «Hồ sơ»: chọn tất cả; hồ sơ còn đơn bị nêu lý do, hai hồ sơ kia xoá hẳn được${axeNote()}`, async () => {
    await p.waitFor(`document.querySelectorAll('#tr-ho-so [data-party-id]').length === 3`, "ba hồ sơ", 12000);
    assert.equal(await p.ev(noOverflowX), true);
    assert.equal(await p.ev(`document.querySelectorAll('#tr-ho-so [data-action="khoi-phuc"], #tr-ho-so .dong a').length`), 0);
    assert.ok(await p.ev(`document.querySelectorAll('#tr-loc button').length > 5 && document.querySelector('#tr-loc').getClientRects().length > 0`), "hàng lọc hiện với Quản trị");
    assert.equal(await p.ev(`!!document.querySelector('#tr-loc [data-loc="tai_khoan"]')`), false);
    assert.deepEqual((await p.ev(`[...document.querySelectorAll('#tr-ho-so .dong [data-action="xoa-han"]')].map((b) => b.getAttribute('aria-label'))`)).sort(), ["Xoá hẳn Khách Còn Đơn Mua", "Xoá hẳn Nguyễn Hồ Sơ Một", "Xoá hẳn Trần Hồ Sơ Hai"]);
    assert.ok(!(await p.ev(chu("#tr-doan-dan"))).includes("chỉ thấy đơn"));
    await p.waitFor(`document.querySelector('#tr-phieu-dang-ky').getClientRects().length >= 0 && !document.querySelector('#tr-phieu-dang-ky-trang-thai [data-loi]') && !document.querySelector('#tr-phieu-dang-ky').innerText.includes('Thử lại')`, "khối phiếu đăng ký đọc được", 8000);
    await p.ev(click('#tr-ho-so [data-action="chon-tat-ca"]'));
    await chup(p, "4a-ho-so-390", MOB);
    await axe(p, "khối hồ sơ 390");
    await p.ev(click('#tr-ho-so [data-action="xoa-han-da-chon"]'));
    await p.waitFor(`!!document.querySelector('#xoa-han-pin')`, "hộp", 12000);
    assert.equal(await p.ev(chu(".sheet-title")), "Xoá hẳn 2 mục?");
    const than = await p.ev(chu(".sheet-body"));
    assert.ok(than.includes("Không xoá hẳn được") && than.includes("Còn 1 đơn đang đứng tên hồ sơ này nên chưa xoá hẳn được.") && !than.includes("Hãy xoá hẳn"), than);
    assert.equal(await p.ev(noCode), "");
    // Hộp dài mở ở ĐẦU: câu «Không khôi phục được» nằm trong khung nhìn; tiêu điểm ở hộp.
    assert.ok(await p.ev(`(() => { const s = document.querySelector('.sheet-body strong').getBoundingClientRect(), b = document.querySelector('.sheet-body').getBoundingClientRect(); return s.top >= b.top - 1 && s.bottom <= Math.min(b.bottom, innerHeight); })()`), "câu «Không khôi phục được» phải thấy ngay");
    assert.ok(await p.ev(`document.querySelector('.sheet').contains(document.activeElement)`), "tiêu điểm trong hộp");
    await chup(p, "4b-hop-390", MOB);
    await axe(p, "hộp hồ sơ 390");
    await p.ev(go("#xoa-han-ly-do", "Dọn hồ sơ thử"));
    await p.ev(go("#xoa-han-pin", QT.pin));
    const dangGui = await p.ev(`(() => { const n = ${nutHop("Xoá hẳn")}; n.focus(); n.click(); const t = document.querySelector('.sheet [role=status]'); return { trong: document.querySelector('.sheet').contains(document.activeElement), chu: t?.innerText ?? '' }; })()`);
    assert.ok(dangGui.trong && /Đang xoá/.test(dangGui.chu), `đang gửi: tiêu điểm ở lại hộp, có vùng đọc: ${JSON.stringify(dangGui)}`);
    await p.waitFor(`(document.querySelector('.sheet-body')?.innerText ?? '').includes('Đã xoá hẳn 2 mục')`, "kết quả", 30000);
    await chup(p, "4c-ket-qua-390", MOB);
    await p.ev(`${nutHop("Đóng")}.click()`);
    await p.waitFor(`document.querySelectorAll('#tr-ho-so [data-party-id]').length === 1`, "còn một hồ sơ", 12000);
    loiConsole(p, "Quản trị, hồ sơ");
  });
  p.close();

  const tk = await call(CHU, "POST", "/api/staff", { taoHoSoMoi: true, fullName: "Lê Nhân Viên Thử", phone: "0903782199", roles: ["DRIVER_INTERNAL"] });
  dung(tk, 201, "tạo tài khoản");
  dung(await call(CHU, "POST", `/api/staff/${tk.json.staff.id}/xoa`, { lyDo: "Tài khoản thử" }), 200, "xoá tài khoản");
  p = await env.as(CHU, "/thung-rac?loai=tai_khoan", RONG);
  await b.step("5", `1280 Toàn quyền, khối «Tài khoản»: hộp báo trước «Người dùng đã xoá», xoá xong dòng rời trang${axeNote()}`, async () => {
    const dong = `[data-staff-id="${tk.json.staff.id}"]`;
    await p.waitFor(`!!document.querySelector('${dong} [data-action="xoa-han"]')`, "dòng tài khoản", 12000);
    await chup(p, "5a-tai-khoan-1280", RONG);
    await p.ev(click(`${dong} [data-action="xoa-han"]`));
    await p.waitFor(`!!document.querySelector('#xoa-han-pin')`, "hộp", 12000);
    assert.ok((await p.ev(chu(".sheet-body"))).includes("Nhật ký cũ của người này sẽ hiện «Người dùng đã xoá»."));
    assert.ok((await p.ev(chu(".sheet-body"))).includes("Mất cả tài khoản đăng nhập lẫn hồ sơ Danh bạ của người này."));
    await chup(p, "5b-hop-1280", RONG);
    await axe(p, "hộp tài khoản 1280");
    await p.ev(go("#xoa-han-ly-do", "Dọn tài khoản thử"));
    await p.ev(go("#xoa-han-pin", CHU.pin));
    await p.ev(`${nutHop("Xoá hẳn")}.click()`);
    await p.waitFor(`(document.querySelector('.sheet-body')?.innerText ?? '').includes('Đã xoá hẳn 1 mục')`, "kết quả", 30000);
    await p.ev(`${nutHop("Đóng")}.click()`);
    await p.waitFor(`!document.querySelector('${dong}')`, "dòng rời trang", 12000);
    loiConsole(p, "Toàn quyền, tài khoản");
  });
  p.close();
  void [y, z];
} catch (e) {
  console.log(`✗ dựng dữ liệu hỏng: ${String(e?.stack ?? e).split("\n").slice(0, 10).join("\n")}`);
  process.exitCode = 1;
} finally {
  b.xong();
  await env.stop();
}
