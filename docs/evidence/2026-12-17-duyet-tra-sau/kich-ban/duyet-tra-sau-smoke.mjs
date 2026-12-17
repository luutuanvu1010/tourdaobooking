import "./dat-out.mjs"; // đặt OUT TRƯỚC khi các thư viện gốc đọc biến
// Kịch bản Chrome + axe — LỆNH «Duyệt trả sau» VÀ KHỐI CÀI ĐẶT DUYỆT TRẢ SAU (ADR-0273, 17/12/2026). Khuôn: ../../2026-12-15-nut-thanh-toan-doi-tac/kich-ban/.
// Hai khổ 390 rồi 1280. D1 local tạm; mọi tên, số là GIẢ. Bán hàng lập giùm đối tác hai đơn 2 × 1.350.000 = 2.700.000 (mỗi khổ duyệt một đơn — lệnh duyệt là một chiều).
//   1. Quản trị hệ thống mở «Cấp độ đại lý» ⇒ khối «Duyệt trả sau cho từng đơn»; khổ 390: «Chưa đặt» → mở bảng, đặt trần 5.000.000 / 10.000.000, 72 giờ, ân hạn 24 giờ → «Đang bật».
//   2. Bán hàng mở đơn Thanh toán ngay đã xác nhận ⇒ có nút «Duyệt trả sau»; bấm, ghi lý do, duyệt ⇒ đơn hiện «Trả sau», dòng «Trả sau theo duyệt» có tên người duyệt và «tự duyệt», có «Lý do duyệt».
//   3. Đối tác mở đơn đó ⇒ thấy «Trả sau» và hạn trả; không thấy tên người duyệt, lý do, số trần.
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS="$PWD/node_modules/axe-core/axe.min.js" CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-17-duyet-tra-sau/kich-ban/duyet-tra-sau-smoke.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CHU, MOB, OUT, assert, axe, axeNote, boDem, dungMoiTruong, noCode, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";

const BH = { name: "Bán Hàng Lập Giùm", phone: "0900000791", pin: "246791", permissions: ["SALES"] };
const DT = { name: "Đối Tác Mẫu", phone: "0900000792", pin: "246792", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const RONG = { width: 1280, height: 860, mobile: false };
const LY_DO = "Đối tác quen, hẹn chuyển khoản thứ Hai";
const { env, call } = await dungMoiTruong([CHU, BH, DT]);
const b = boDem("DUYET TRA SAU");
const ANH = join(OUT, "anh");
mkdirSync(ANH, { recursive: true });
const dung = (r, ma, viec) => assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
const chup = async (p, ten, khung) => {
  await sleep(400);
  const cao = await p.ev("Math.ceil(document.documentElement.scrollHeight)");
  const dat = (h) => p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: h, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
  await dat(Math.max(khung.height, cao));
  await sleep(350);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(ANH, `${ten}.png`), Buffer.from(r.result.data, "base64"));
  await dat(khung.height);
  await sleep(200);
};
const chuTrang = (p) => p.ev(`document.body.innerText.replace(/\\s+/g, ' ')`);
/** Phần tử tràn mép phải màn hình (để câu báo lỗi nói đúng chỗ tràn). */
const tran = (p) => p.ev(`(() => { const w = window.innerWidth; return JSON.stringify([...document.querySelectorAll("body *")].filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > w + 1).slice(0, 8).map((e) => e.tagName + "." + e.className + "#" + e.id + " phải=" + Math.round(e.getBoundingClientRect().right) + " rộng=" + Math.round(e.getBoundingClientRect().width) + " «" + (e.innerText || e.value || "").slice(0, 24) + "»")); })()`);
const khongTran = async (p, cho) => assert.equal(await p.ev(noOverflowX), true, `tràn ngang ở ${cho}: ${await tran(p)}`);
const go = (p, id, chu) => p.ev(`(() => { const o = document.querySelector(${JSON.stringify(id)}); o.value = ${JSON.stringify(chu)}; o.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);

dung(await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma: "TD101", canXacNhan: false }), 200, "tắt cờ cần xác nhận");
const BEN = env.sql(`SELECT party_id FROM staff WHERE phone = '${DT.phone}'`)[0].party_id;
const than = (ten) => ({
  customerName: ten, customerPhone: "0903261004", customerEmail: "", customerNote: "", discount: 0, paymentNote: "", paymentTerm: "PREPAID",
  services: [{ kind: "catalog", catalogCode: "TD101", pickupChoice: "KHONG_DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 1350000 }, departDate: vnDate(3), legs: [] }],
});
const DON = {};
for (const hau of ["390", "1280"]) {
  const r = await call(BH, "POST", "/api/orders", { ...than(`Khách Khổ ${hau}`), bookerPartyId: BEN });
  dung(r, 201, "lập giùm");
  dung(await call(BH, "POST", `/api/orders/${r.json.order.id}/status`, { status: "confirmed" }), 200, "xác nhận đơn");
  DON[hau] = r.json.order.id;
}

try { for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
  // 1. Quản trị hệ thống: khối cài đặt ở «Cấp độ đại lý».
  let p = await env.as(CHU, "/cap-dai-ly", khung);
  await p.waitFor(`!!document.querySelector('#cs-duyet #cs-duyet-trang-thai button')`, "khối cài đặt duyệt trả sau", 20000);
  await b.step(`${hau}-1`, `${hau}: «Cấp độ đại lý» — khối «Duyệt trả sau cho từng đơn», mở bảng đặt, lưu ⇒ «Đang bật»${axeNote()}`, async () => {
    const truoc = await p.ev(`document.querySelector('#cs-duyet').innerText.replace(/\\s+/g, ' ')`);
    if (hau === "390") assert.match(truoc, /Chưa đặt: chưa ai duyệt trả sau được/);
    else assert.match(truoc, /Đang bật.*5\.000\.000.*10\.000\.000.*72 giờ.*24 giờ/);
    await p.ev(`document.querySelector('#cs-duyet #cs-duyet-trang-thai button').click(), true`);
    await p.waitFor(`!!document.querySelector('#csd-tran-don')`, "bảng đặt");
    await go(p, "#csd-tran-don", "5000000");
    await go(p, "#csd-tran-doi-tac", "10000000");
    await go(p, "#csd-gio-tra", "72");
    await go(p, "#csd-gio-an-han", "24");
    await khongTran(p, "bước 1");
    await chup(p, `01-bang-cai-dat-${hau}`, khung);
    await axe(p, `bảng cài đặt duyệt trả sau ${hau}`);
    await p.ev(`document.querySelector('[data-action="luu-chinh-sach-duyet"]').click(), true`);
    await p.waitFor(`!document.querySelector('#csd-tran-don') && /Đang bật/.test(document.querySelector('#cs-duyet')?.innerText ?? '')`, "khối vẽ lại sau khi lưu", 15000);
    const sau = await p.ev(`document.querySelector('#cs-duyet').innerText.replace(/\\s+/g, ' ')`);
    assert.match(sau, /Đang bật.*Trần mỗi đơn.*5\.000\.000.*Trần mỗi đối tác.*10\.000\.000.*72 giờ.*24 giờ/);
    assert.equal(await p.ev(noCode), "");
    await khongTran(p, "bước 2");
    await chup(p, `02-khoi-cai-dat-${hau}`, khung);
    await axe(p, `khối cài đặt duyệt trả sau ${hau}`);
  });
  p.close();

  // 2. Bán hàng (người lập đơn): nút, bảng lý do, duyệt.
  p = await env.as(BH, `/order?id=${DON[hau]}`, khung);
  await p.waitFor(`!!document.querySelector('[data-action="duyet-tra-sau"]')`, "trang đơn có nút Duyệt trả sau", 20000);
  await b.step(`${hau}-2`, `${hau}: trang đơn — nút «Duyệt trả sau», bảng lý do, duyệt ⇒ «Trả sau theo duyệt … tự duyệt»${axeNote()}`, async () => {
    assert.equal(await p.ev(`document.querySelector('[data-action="duyet-tra-sau"]').innerText.trim()`), "Duyệt trả sau");
    await chup(p, `03-don-truoc-duyet-${hau}`, khung);
    await p.ev(`document.querySelector('[data-action="duyet-tra-sau"]').click(), true`);
    await p.waitFor(`!!document.querySelector('#duyet-ts-ly-do')`, "bảng duyệt");
    // Bấm khi chưa ghi lý do ⇒ báo ngay trong bảng, không gọi máy chủ.
    await p.ev(`document.querySelector('[data-action="luu-duyet-tra-sau"]').click(), true`);
    await p.waitFor(`/Ghi lý do duyệt trả sau/.test(document.body.innerText)`, "câu thiếu lý do");
    await go(p, "#duyet-ts-ly-do", LY_DO);
    await khongTran(p, "bước 3");
    await chup(p, `04-bang-duyet-${hau}`, khung);
    await axe(p, `bảng duyệt trả sau ${hau}`);
    await p.ev(`document.querySelector('[data-action="luu-duyet-tra-sau"]').click(), true`);
    await p.waitFor(`!document.querySelector('#duyet-ts-ly-do') && !!document.querySelector('[data-theo-duyet]')`, "trang đơn vẽ lại sau khi duyệt", 15000);
    const t = await chuTrang(p);
    assert.match(t, /Hình thức thanh toán Trả sau · hạn trả/);
    assert.match(t, /Trả sau theo duyệt Bán Hàng Lập Giùm · .* · tự duyệt/);
    assert.match(t, new RegExp(`Lý do duyệt ${LY_DO}`));
    assert.equal(await p.ev(`!!document.querySelector('[data-action="duyet-tra-sau"]')`), false, "đơn đã là Trả sau thì hết nút");
    assert.equal(await p.ev(noCode), "");
    await khongTran(p, "bước 4");
    await chup(p, `05-don-sau-duyet-${hau}`, khung);
    await axe(p, `trang đơn sau khi duyệt ${hau}`);
  });
  p.close();

  // 3. Đối tác (bên đặt): thấy «Trả sau» và hạn trả; không thấy người duyệt, lý do, số trần.
  p = await env.as(DT, `/order?id=${DON[hau]}`, khung);
  await p.waitFor(`/Hình thức thanh toán/.test(document.body.innerText)`, "trang đơn của đối tác", 20000);
  await b.step(`${hau}-3`, `${hau}: đối tác mở đơn đã duyệt — «Trả sau» và hạn trả; không tên người duyệt, lý do, số trần${axeNote()}`, async () => {
    await sleep(600);
    const t = await chuTrang(p);
    assert.match(t, /Trả sau · hạn trả/);
    const html = await p.ev(`document.documentElement.outerHTML`);
    assert.doesNotMatch(html, /Bán Hàng Lập Giùm|hẹn chuyển khoản|Trả sau theo duyệt|Lý do duyệt|10\.000\.000|Duyệt trả sau/);
    assert.equal(await p.ev(noCode), "");
    await khongTran(p, "bước 5");
    await chup(p, `06-don-doi-tac-${hau}`, khung);
    await axe(p, `trang đơn của đối tác ${hau}`);
  });
  p.close();
}
} finally {
  await env.stop?.();
  await env.tat?.();
}
b.xong();
