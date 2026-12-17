import "./dat-out.mjs"; // đặt OUT TRƯỚC khi các thư viện gốc đọc biến
// Kịch bản Chrome + axe — NÚT «Thanh toán đơn này cho công ty Tour Đảo» TRÊN MÀN CỦA ĐỐI TÁC (ADR-0271, 15/12/2026). Khuôn: ../../2026-12-08-van-phong-lam-thay/kich-ban/.
// Hai khổ 390 rồi 1280. D1 local tạm; mọi tên, số là GIẢ. Bán hàng lập giùm đối tác một đơn 2 × 1.350.000 = 2.700.000, hoa hồng riêng 10% ⇒ còn nợ 2.430.000; đối tác tự lập thêm một đơn nháp.
//   1. Đối tác mở Đơn hàng ⇒ đơn lập giùm có nút, đơn nháp không có; không lộ tên nhân viên.
//   2. Bấm nút ⇒ trang đơn mở, phiếu bật sẵn, Công nợ còn lại 2.430.000, có QR và nút «Đã chuyển tiền»; địa chỉ không còn `phieu`.
//   3. Đóng phiếu ⇒ trang đơn có nút, ghi «bởi Tour Đảo», không nút sửa / huỷ.
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS="$PWD/node_modules/axe-core/axe.min.js" CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-15-nut-thanh-toan-doi-tac/kich-ban/nut-thanh-toan-doi-tac-smoke.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CHU, MOB, OUT, assert, axe, axeNote, boDem, dungMoiTruong, noCode, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";

const BH = { name: "Bán Hàng Lập Giùm", phone: "0900000781", pin: "246781", permissions: ["SALES"] };
const DT = { name: "Đối Tác Mẫu", phone: "0900000782", pin: "246782", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const RONG = { width: 1280, height: 860, mobile: false };
const { env, call } = await dungMoiTruong([CHU, BH, DT]);
const b = boDem("NUT THANH TOAN DOI TAC");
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
const NUT = "Thanh toán đơn này cho công ty Tour Đảo";

const ct = env.sql("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0]?.party_id;
dung(await call(CHU, "PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null }), 200, "cài tài khoản nhận tiền");
dung(await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma: "TD101", canXacNhan: false }), 200, "tắt cờ cần xác nhận");
const BEN = env.sql(`SELECT party_id FROM staff WHERE phone = '${DT.phone}'`)[0].party_id;
dung(await call(CHU, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "DOI_TAC", partyId: BEN }, phamVi: "ALL", kieu: "RATE", tyLeBp: 1000, tuNgay: vnDate(0) }), 201, "mức riêng 10%");
const than = (ten) => ({
  customerName: ten, customerPhone: "0903261004", customerEmail: "", customerNote: "", discount: 0, paymentNote: "", paymentTerm: "PREPAID",
  services: [{ kind: "catalog", catalogCode: "TD101", pickupChoice: "KHONG_DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 1350000 }, departDate: vnDate(3), legs: [] }],
});
const r = await call(BH, "POST", "/api/orders", { ...than("Khách Của Đối Tác"), bookerPartyId: BEN });
dung(r, 201, "lập giùm");
const DON = r.json.order;
dung(await call(BH, "POST", `/api/orders/${DON.id}/status`, { status: "confirmed" }), 200, "xác nhận đơn");
dung(await call(DT, "POST", "/api/orders", than("Khách Đơn Nháp")), 201, "đối tác tự lập đơn nháp");

try { for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
  const p = await env.as(DT, "/orders", khung);
  await p.waitFor(`document.querySelectorAll('#list .order-card').length === 2`, "danh sách hai đơn");
  await b.step(`${hau}-1`, `${hau}: danh sách của đối tác — đơn lập giùm có nút «${NUT}», đơn nháp không; không lộ tên nhân viên${axeNote()}`, async () => {
    await sleep(600);
    const n = await p.ev(`[...document.querySelectorAll('#list .order-card')].map((c) => [c.innerText.includes('Khách Của Đối Tác'), [...c.querySelectorAll('.don-phieu')].filter((x) => x.getClientRects().length > 0 && x.innerText.trim() === ${JSON.stringify(NUT)}).length])`);
    assert.deepEqual(n.sort(), [[false, 0], [true, 1]].sort());
    assert.doesNotMatch(await p.ev(`document.documentElement.outerHTML`), /Bán Hàng Lập Giùm/);
    assert.equal(await p.ev(noCode), "");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `01-danh-sach-${hau}`, khung);
    await axe(p, `danh sách đối tác ${hau}`);
  });
  await b.step(`${hau}-2`, `${hau}: bấm nút ⇒ phiếu bật sẵn, còn nợ 2.430.000, có QR, có «Đã chuyển tiền»${axeNote()}`, async () => {
    await p.ev(`document.querySelector('#list .don-phieu').click(), true`);
    await p.waitFor(`location.pathname === '/order' && !!document.querySelector('[data-khoi="phieu-cong-no"] canvas.qr-anh:not([hidden])')`, "phiếu bật sẵn có QR", 15000);
    const t = await chuTrang(p);
    assert.match(t, /2\.430\.000/);
    assert.match(t, /Đã chuyển tiền/);
    assert.equal(await p.ev(`new URLSearchParams(location.search).has('phieu')`), false);
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `02-phieu-${hau}`, khung);
    await axe(p, `phiếu của đối tác ${hau}`);
  });
  await b.step(`${hau}-3`, `${hau}: trang đơn lập giùm — có nút, «bởi Tour Đảo», không tên nhân viên${axeNote()}`, async () => {
    await p.send("Page.navigate", { url: `${await p.ev("location.origin")}/order?id=${DON.id}` });
    await p.waitFor(`[...document.querySelectorAll('button')].some((x) => x.getClientRects().length > 0 && x.innerText.trim() === ${JSON.stringify(NUT)})`, "trang đơn có nút", 15000);
    const t = await chuTrang(p);
    assert.match(t, /bởi Tour Đảo/);
    assert.doesNotMatch(t, /Bán Hàng Lập Giùm/);
    assert.equal(await p.ev(`!!document.querySelector('[data-khoi="phieu-cong-no"]')`), false, "mở thẳng thì không tự bật phiếu");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `03-trang-don-${hau}`, khung);
    await axe(p, `trang đơn của đối tác ${hau}`);
  });
  p.close();
}
  // Nhiều đơn liền nhau (người chấm giao diện 15/12): thêm năm đơn lập giùm, mỗi đơn đúng một nút, không cuộn ngang ở 360 / 390 / 1280.
  for (let i = 1; i <= 5; i++) {
    const x = await env.login(BH);
    const g = (path, body) => fetch(env.base + path, { method: "POST", headers: { "content-type": "application/json", origin: env.base, cookie: `${x.name}=${x.value}` }, body: JSON.stringify(body) });
    const k = await g("/api/orders", { ...than(`Khách Số ${i}`), bookerPartyId: BEN });
    assert.equal(k.status, 201);
    assert.equal((await g(`/api/orders/${(await k.json()).order.id}/status`, { status: "confirmed" })).status, 200);
  }
  for (const [khung, hau] of [[{ ...MOB, width: 360 }, "360"], [MOB, "390"], [RONG, "1280"]]) {
    const p = await env.as(DT, "/orders", khung);
    await p.waitFor(`document.querySelectorAll('#list .order-card').length === 7`, "bảy đơn");
    await b.step(`${hau}-4`, `${hau}: nhiều đơn liền nhau — sáu nút, không cuộn ngang`, async () => {
      await sleep(500);
      assert.equal(await p.ev(`document.querySelectorAll('#list .don-phieu').length`), 6);
      assert.equal(await p.ev(noOverflowX), true);
      await chup(p, `04-nhieu-don-${hau}`, khung);
    });
    p.close();
  }
} finally {
  await env.stop?.();
  await env.tat?.();
}
b.xong();
