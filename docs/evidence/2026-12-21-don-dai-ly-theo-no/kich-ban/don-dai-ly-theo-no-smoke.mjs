import "./dat-out.mjs"; // đặt OUT TRƯỚC khi các thư viện gốc đọc biến
// Kịch bản Chrome + axe — ĐƠN ĐẠI LÝ THEO SỐ ĐẠI LÝ PHẢI TRẢ TOUR ĐẢO (ADR-0279, chủ duyệt 21/12/2026). Khuôn: ../../2026-12-15-nut-thanh-toan-doi-tac/kich-ban/.
// Hai khổ 390 rồi 1280. D1 local tạm; mọi tên, số là GIẢ. Bán hàng lập giùm đối tác các đơn 2 × 1.350.000 = 2.700.000, hoa hồng riêng 10% = 270.000 ⇒ giá đại lý 2.430.000.
//   Đơn «đủ»: Kế toán đã ghi Công ty thu 2.430.000 ⇒ Công nợ còn lại 0, bán lẻ còn 270.000. Đơn «nợ»: mới thu 1.430.000 ⇒ đại lý còn nợ 1.000.000 (bán lẻ còn 1.270.000).
//   1. Kế toán mở đơn «đủ» ⇒ nút «Xác nhận khách đã trả đủ» bấm được (Đ2), không dòng «Đang giữ đơn»; hộp hỏi lại có câu «Máy sẽ ghi khách đã trả đối tác 270.000 ₫.» (Đ1 mục 4).
//   2. Đồng ý ⇒ «Khách đã trả đủ. Đơn đã khoá.», đã thu 2.700.000, có khoản thu 270.000.
//   3. Kế toán mở đơn «nợ» ⇒ nút mờ, dòng «Đang giữ đơn: Đối tác còn nợ Tour Đảo 1.000.000 ₫ — chờ đối tác thanh toán.» (Đ1 mục 9).
//   4. Bán hàng mở Đơn hàng ⇒ đơn «nợ» hiện 1.000.000 ₫ (số đại lý còn nợ), không hiện 1.270.000 ₫ (Đ3); ở 1280 bấm chỉ dấu «i» của cột «Còn thu» ra câu ghi chú (bước 4b).
//   5. Bán hàng mở Trang chủ ⇒ dòng chuyến đón của đơn «nợ» hiện 1.000.000 ₫ với nhãn «Đối tác nợ Tour Đảo» (Đ3).
//   6. Hướng dẫn viên đang phụ trách đơn «nợ» mở «Việc của tôi» ⇒ «Còn lại» vẫn là số khách còn phải trả 1.270.000 ₫ (chủ chọn 3a).
//   7. Đối tác mở Đơn hàng ⇒ đơn «nợ» của mình hiện 1.000.000 ₫ (Đ3 mục 2 (b)).
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS="$PWD/node_modules/axe-core/axe.min.js" CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-21-don-dai-ly-theo-no/kich-ban/don-dai-ly-theo-no-smoke.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CHU, MOB, OUT, assert, axe, axeNote, boDem, dungMoiTruong, noCode, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";

const BH = { name: "Bán Hàng Theo Nợ", phone: "0900000791", pin: "246791", permissions: ["SALES"] };
const KT = { name: "Kế Toán Theo Nợ", phone: "0900000792", pin: "246792", permissions: ["ACCOUNTING"] };
const HDV = { name: "Hướng Dẫn Theo Nợ", phone: "0900000793", pin: "246793", permissions: ["FIELD"] };
const DT = { name: "Đối Tác Theo Nợ", phone: "0900000794", pin: "246794", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const RONG = { width: 1280, height: 860, mobile: false };
const { env, call } = await dungMoiTruong([CHU, BH, KT, HDV, DT]);
const b = boDem("DON DAI LY THEO NO");
const ANH = join(OUT, "anh");
mkdirSync(ANH, { recursive: true });
const dung = (r, ma, viec) => assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
const chup = async (p, ten, khung, caTrang = true) => {
  await sleep(400);
  const cao = caTrang ? await p.ev("Math.ceil(document.documentElement.scrollHeight)") : khung.height;
  const dat = (h) => p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: h, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
  await dat(Math.max(khung.height, cao));
  await sleep(350);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(ANH, `${ten}.png`), Buffer.from(r.result.data, "base64"));
  await dat(khung.height);
  await sleep(200);
};
const chuTrang = (p) => p.ev(`document.body.innerText.replace(/\\s+/g, ' ')`);
const NUT = "Xác nhận khách đã trả đủ";
const nutChot = `[...document.querySelectorAll('button[data-action="da-giao"]')].find((x) => x.getClientRects().length > 0)`;

dung(await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma: "TD101", canXacNhan: false }), 200, "tắt cờ cần xác nhận");
const BEN = env.sql(`SELECT party_id FROM staff WHERE phone = '${DT.phone}'`)[0].party_id;
const HDV_ID = env.sql(`SELECT id FROM staff WHERE phone = '${HDV.phone}'`)[0].id;
dung(await call(CHU, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "DOI_TAC", partyId: BEN }, phamVi: "ALL", kieu: "RATE", tyLeBp: 1000, tuNgay: vnDate(0) }), 201, "mức riêng 10%");
const than = (ten) => ({
  customerName: ten, customerPhone: "0903261004", customerEmail: "", customerNote: "", discount: 0, paymentNote: "", paymentTerm: "PREPAID", bookerPartyId: BEN,
  services: [{ kind: "catalog", catalogCode: "TD101", pickupChoice: "KHONG_DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 1350000 }, departDate: vnDate(3), legs: [] }],
});
/** Đơn Bán hàng lập giùm đối tác, đã xác nhận, Kế toán ghi «Công ty thu» `daNhan` tiền mặt; ngày đi kéo về hôm nay để bước «Khách đã trả đủ» mở. */
async function don(ten, daNhan) {
  const r = await call(BH, "POST", "/api/orders", than(ten));
  dung(r, 201, `lập giùm ${ten}`);
  const o = r.json.order;
  dung(await call(BH, "POST", `/api/orders/${o.id}/status`, { status: "confirmed" }), 200, `xác nhận ${ten}`);
  dung(await call(KT, "POST", `/api/orders/${o.id}/payments`, { soTien: daNhan, hinhThuc: "CASH", nguoiThu: "cong_ty" }), 201, `Công ty thu ${ten}`);
  env.sql(`UPDATE order_service SET depart_date = '${vnDate(0)}' WHERE order_id = '${o.id}'`);
  return o;
}
const NO = await don("Khách Đơn Còn Nợ", 1_430_000);
dung(await call(CHU, "PUT", `/api/orders/${NO.id}/handler`, { staffId: HDV_ID }), 200, "giao hướng dẫn viên");
// Mọi đơn dựng TRƯỚC khi mở trang: mỗi tài khoản chỉ một nơi đăng nhập, `env.as` đăng nhập lại là phiên của `call` hết hiệu lực.
const DON_DU = { 390: await don("Khách Đơn Đủ 390", 2_430_000), 1280: await don("Khách Đơn Đủ 1280", 2_430_000) };

try { for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
  const DU = DON_DU[hau];
  // ---- 1, 2: Kế toán ở đơn «đủ» ----
  let p = await env.as(KT, `/order?id=${DU.id}`, khung);
  await p.waitFor(`!!(${nutChot})`, "trang đơn có nút chốt", 15000);
  await b.step(`${hau}-1`, `${hau}: Kế toán ở đơn đã trả đủ giá đại lý — nút «${NUT}» bấm được, không «Đang giữ đơn»; hộp hỏi lại có «Máy sẽ ghi khách đã trả đối tác 270.000 ₫.»${axeNote()}`, async () => {
    await sleep(500);
    assert.equal(await p.ev(`(${nutChot}).disabled`), false, "nút bấm được");
    assert.equal(await p.ev(`!!document.querySelector('[data-khoi="ly-do-giu"]')`), false, "không còn dòng «Đang giữ đơn»");
    assert.equal(await p.ev(noCode), "");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `01-don-du-${hau}`, khung);
    await axe(p, `trang đơn đủ ${hau}`);
    await p.ev(`(${nutChot}).click(), true`);
    await p.waitFor(`!!document.querySelector('[role="alertdialog"]')`, "hộp hỏi lại mở", 8000);
    const hop = await p.ev(`document.querySelector('[role="alertdialog"]').innerText.replace(/\\s+/g, ' ')`);
    assert.match(hop, /Máy sẽ ghi khách đã trả đối tác 270\.000 ₫\./);
    assert.match(hop, /Từ lúc này đơn bị khoá/);
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `02-hop-hoi-lai-${hau}`, khung, false);
    await axe(p, `hộp hỏi lại ${hau}`);
  });
  await b.step(`${hau}-2`, `${hau}: đồng ý ⇒ «Khách đã trả đủ. Đơn đã khoá.», đã thu 2.700.000, có khoản thu 270.000`, async () => {
    await p.ev(`[...document.querySelectorAll('[role="alertdialog"] button')].find((x) => x.innerText.trim() === ${JSON.stringify(NUT)}).click(), true`);
    await p.waitFor(`document.body.innerText.includes('Khách đã trả đủ. Đơn đã khoá.')`, "dải báo xong", 15000);
    const t = await chuTrang(p);
    assert.match(t, /270\.000/);
    assert.match(t, /2\.700\.000/);
    const thu = env.sql(`SELECT amount, collector_role_code AS vai, method_code AS ht FROM bil_payment_receipt WHERE order_id = '${DU.id}' ORDER BY rowid`);
    assert.deepEqual(thu.map((x) => [x.amount, x.vai, x.ht]), [[2430000, "COMPANY", "CASH"], [270000, "BOOKER", "OTHER"]]);
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `03-da-chot-${hau}`, khung);
  });
  p.close();
  // ---- 3: Kế toán ở đơn «nợ» ----
  p = await env.as(KT, `/order?id=${NO.id}`, khung);
  await p.waitFor(`!!(${nutChot})`, "trang đơn nợ có nút chốt", 15000);
  await b.step(`${hau}-3`, `${hau}: Kế toán ở đơn đại lý còn nợ — nút mờ, «Đang giữ đơn: Đối tác còn nợ Tour Đảo 1.000.000 ₫ — chờ đối tác thanh toán.»${axeNote()}`, async () => {
    await sleep(500);
    assert.equal(await p.ev(`(${nutChot}).disabled`), true);
    const ly = await p.ev(`document.querySelector('[data-khoi="ly-do-giu"]').innerText.replace(/\\s+/g, ' ')`);
    assert.match(ly, /Đang giữ đơn: Đối tác còn nợ Tour Đảo 1\.000\.000 ₫ — chờ đối tác thanh toán\. Ai xử lý: Kế toán\./);
    assert.doesNotMatch(ly, /1\.270\.000/);
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `04-don-no-${hau}`, khung);
    await axe(p, `trang đơn nợ ${hau}`);
  });
  p.close();
  // ---- 4, 5: Bán hàng ở Đơn hàng và Trang chủ ----
  p = await env.as(BH, "/orders", khung);
  await p.waitFor(`[...document.querySelectorAll('#list .order-card')].some((c) => c.innerText.includes('Khách Đơn Còn Nợ') && /1\\.000\\.000/.test(c.innerText))`, "Đơn hàng có số nợ của đơn nợ", 15000);
  await b.step(`${hau}-4`, `${hau}: Bán hàng ở Đơn hàng — đơn nợ hiện 1.000.000 ₫ (đại lý còn nợ), không hiện 1.270.000 ₫${axeNote()}`, async () => {
    await sleep(600);
    const the = await p.ev(`[...document.querySelectorAll('#list .order-card')].find((c) => c.innerText.includes('Khách Đơn Còn Nợ')).querySelector('.order-row-remaining').textContent.replace(/\\s+/g, ' ')`);
    assert.match(the, /Đối tác nợ Tour Đảo\s*1\.000\.000/);
    assert.doesNotMatch(await p.ev(`[...document.querySelectorAll('#list .order-card')].find((c) => c.innerText.includes('Khách Đơn Còn Nợ')).querySelector('.order-row').innerText`), /1\.270\.000/);
    assert.equal(await p.ev(noCode), "");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `05-don-hang-ban-hang-${hau}`, khung);
    await axe(p, `Đơn hàng của Bán hàng ${hau}`);
  });
  // Người chấm giao diện 21/12: ở bảng rộng ô số không mang nhãn (khuôn chủ duyệt 11/12 cho Kế toán) — chỉ dấu «i» ở đầu cột phải hiện và bấm ra đúng câu ghi chú.
  if (!khung.mobile) await b.step(`${hau}-4b`, `${hau}: Bán hàng ở Đơn hàng — đầu cột «Còn thu» có chỉ dấu «i», bấm ra câu ghi chú về số nợ của đối tác`, async () => {
    assert.equal(await p.ev(`((el) => !!el && el.getClientRects().length > 0)(document.querySelector('#don-dau .cot-i'))`), true, "chỉ dấu «i» hiện khi có dòng mang số nợ");
    await p.ev(`document.querySelector('#don-dau .cot-i').click(), true`);
    await sleep(300);
    assert.equal(await p.ev(`document.querySelector('#don-no-ghi-chu').matches(':popover-open')`), true, "ghi chú mở");
    assert.equal(await p.ev(`document.querySelector('#don-no-ghi-chu').innerText.trim()`), "Với đơn của đối tác, số ở cột này là khoản công nợ của đối tác với Công ty TNHH Tour Đảo. Với đơn khác, đây là số tiền khách còn phải trả.");
    await chup(p, `05b-ghi-chu-cot-con-thu-${hau}`, khung, false);
    await p.ev(`document.querySelector('#don-no-ghi-chu').hidePopover(), true`);
  });
  p.close();
  p = await env.as(BH, "/", khung);
  await p.waitFor(`[...document.querySelectorAll('#dash-today-list > *')].some((c) => c.innerText.includes('Khách Đơn Còn Nợ'))`, "Trang chủ có chuyến đón của đơn nợ", 20000);
  await b.step(`${hau}-5`, `${hau}: Bán hàng ở Trang chủ — dòng chuyến đón của đơn nợ hiện 1.000.000 ₫, nhãn «Đối tác nợ Tour Đảo»${axeNote()}`, async () => {
    await sleep(800);
    const dong = await p.ev(`[...document.querySelectorAll('#dash-today-list > *')].find((c) => c.innerText.includes('Khách Đơn Còn Nợ')).querySelector('.dash-today-money').textContent.replace(/\\s+/g, ' ')`);
    assert.match(dong, /1\.000\.000|1tr/);
    assert.match(dong, /Đối tác nợ Tour Đảo/);
    assert.doesNotMatch(dong, /1\.270\.000|1,27/);
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `06-trang-chu-ban-hang-${hau}`, khung);
    await axe(p, `Trang chủ của Bán hàng ${hau}`);
  });
  p.close();
  // ---- 6: Hướng dẫn viên ở «Việc của tôi» ----
  p = await env.as(HDV, "/account", khung);
  await p.waitFor(`!document.querySelector('#myjobs').hidden && !!document.querySelector('#cua-toi .hdv-card[data-order-id="${NO.id}"]')`, "khối Việc của tôi có đơn nợ", 20000);
  await b.step(`${hau}-6`, `${hau}: Hướng dẫn viên ở «Việc của tôi» — «Còn lại» vẫn là số khách còn phải trả 1.270.000 ₫ (không đổi sang nợ đại lý)`, async () => {
    await sleep(600);
    const the = await p.ev(`document.querySelector('#cua-toi .hdv-card[data-order-id="${NO.id}"]').innerText.replace(/\\s+/g, ' ')`);
    assert.match(the, /Còn lại\s*1\.270\.000/);
    assert.doesNotMatch(the, /Đối tác nợ Tour Đảo/);
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `07-viec-cua-toi-${hau}`, khung);
  });
  p.close();
  // ---- 7: Đối tác ở Đơn hàng ----
  p = await env.as(DT, "/orders", khung);
  await p.waitFor(`[...document.querySelectorAll('#list .order-card')].some((c) => c.innerText.includes('Khách Đơn Còn Nợ') && /1\\.000\\.000/.test(c.innerText))`, "Đơn hàng của đối tác có số nợ", 15000);
  await b.step(`${hau}-7`, `${hau}: Đối tác ở Đơn hàng — đơn nợ của mình hiện 1.000.000 ₫ (số còn phải trả Tour Đảo)${axeNote()}`, async () => {
    await sleep(600);
    const the = await p.ev(`[...document.querySelectorAll('#list .order-card')].find((c) => c.innerText.includes('Khách Đơn Còn Nợ')).querySelector('.order-row-remaining').textContent.replace(/\\s+/g, ' ')`);
    assert.match(the, /Đối tác nợ Tour Đảo\s*1\.000\.000/);
    assert.equal(await p.ev(noCode), "");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `08-don-hang-doi-tac-${hau}`, khung);
    await axe(p, `Đơn hàng của Đối tác ${hau}`);
  });
  p.close();
}
} finally {
  await env.stop?.();
  await env.tat?.();
}
b.xong();
