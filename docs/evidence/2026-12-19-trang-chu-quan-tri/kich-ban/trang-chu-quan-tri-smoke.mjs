// Kịch bản Chrome cho «Trang chủ Quản trị bỏ thống kê, ẩn lưới lối tắt điện thoại, dải đơn chờ xác nhận màu đỏ» (19/12/2026;
// đặc tả docs/superpowers/specs/2026-12-19-trang-chu-quan-tri-bo-thong-ke.md, chủ duyệt «Duyệt, 1a và 2a»). D1 tạm, dữ liệu đi đường thật (route API), tên và SĐT GIẢ.
//   1–2) Quản trị (chỉ ADMIN) 390 + 1280: không ô số / thẻ «Doanh thu của tôi», không lưới lối tắt điện thoại, «Đang chờ bạn» hiện ở cả hai khổ (điện thoại: sau dải đơn chờ, trước «Đơn đi»),
//        dải đơn chờ xác nhận đỏ (nền --c-danger-soft, viền --c-danger-border, chữ --c-danger-text).
//   3)   Quản trị + Bán hàng, Quản trị + Quản trị hệ thống: cùng phạm vi (không ô số, không lưới).
//   4)   Chỉ Quản trị hệ thống (không ADMIN) và Bán hàng: giữ Trang chủ cũ ở điện thoại (ô số, lưới, không «Đang chờ bạn»).
// Mỗi tài khoản mở MỘT trang, đổi khổ bằng tải lại (luật một máy, ADR-0075). Chạy từ GỐC kho, sau `npm run build:web`:
//   AXE_JS=<…/axe-core/axe.min.js> CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-19-trang-chu-quan-tri/kich-ban/trang-chu-quan-tri-smoke.mjs
// Ảnh ra OUT (mặc định thư mục tạm ngoài kho — ADR-0215 Đ3).
process.env.OUT ??= "/tmp/kich-ban-trang-chu-quan-tri";
const { ACCOUNTS, CHU, assert, axe, axeNote, boDem, dungMoiTruong, noOverflowX, sleep, vnDate } = await import("../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs");
const { mkdirSync, writeFileSync } = await import("node:fs");
const { join } = await import("node:path");
const OUT = process.env.OUT;
mkdirSync(join(OUT, "anh"), { recursive: true });

const MOB = { width: 390, height: 844, mobile: true };
const MT = { width: 1280, height: 900, mobile: false };
const DOITAC = { name: "Đối Tác Gửi Đơn 1912", phone: "0900000721", pin: "246721", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const BEN = { name: "Đối Tác Bên Đặt 1912", phone: "0900000722", pin: "246722", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const QT_BH = { name: "Quản Trị Bán Hàng 1912", phone: "0900000723", pin: "246723", permissions: ["ADMIN", "SALES"] };
const { env, call } = await dungMoiTruong([CHU, DOITAC, BEN, QT_BH]);
const b = boDem("TRANG CHU QUAN TRI (19/12)");
const dung = (r, ma, viec) => assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
const benDat = env.sql(`SELECT party_id FROM staff WHERE phone = '${BEN.phone}'`)[0].party_id;
const lap = async (who, ma, ngay) => {
  const r = await call(who, "POST", "/api/orders", {
    customerName: "Khách Thử Trang Chủ", customerPhone: "0903 191 201", customerEmail: "", customerNote: "", discount: 0, depositAmount: 0, depositMethod: null, paymentNote: "",
    services: [{ kind: "catalog", catalogCode: ma, pickupChoice: "KHONG_DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: ma === "TD101" ? 1350000 : 800000 }, departDate: ngay, legs: [] }],
    passengers: [],
    ...(who.permissions.includes("PARTNER") ? {} : { bookerPartyId: benDat }),
  });
  dung(r, 201, `lập đơn ${ma} ${ngay}`);
  return r.json.order.id;
};

const hien = (sel) => `((el) => !!el && el.getClientRects().length > 0)(document.querySelector(${JSON.stringify(sel)}))`;
const top = (sel) => `document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect().top`;
const mau = (sel) => `(() => { const s = getComputedStyle(document.querySelector(${JSON.stringify(sel)})); return { nen: s.backgroundColor, vien: s.borderTopColor, chu: s.color }; })()`;
const token = (ten) => `(() => { const d = document.createElement('div'); d.style.color = 'var(${ten})'; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; })()`;
const doi = async (p, k) => {
  await p.send("Emulation.setDeviceMetricsOverride", { width: k.width, height: k.height, deviceScaleFactor: k.mobile ? 2 : 1, mobile: k.mobile });
  await p.send("Emulation.setTouchEmulationEnabled", { enabled: k.mobile });
  await p.send("Page.reload", {});
  await sleep(400);
  await p.waitFor("document.readyState === 'complete' && !document.getElementById('dash-grid').hidden", "Trang chủ tải xong", 15000);
  await sleep(300);
};
const chup = async (p, ten, k) => {
  const cao = await p.ev("Math.ceil(document.documentElement.scrollHeight)");
  const dat = (h) => p.send("Emulation.setDeviceMetricsOverride", { width: k.width, height: h, deviceScaleFactor: k.mobile ? 2 : 1, mobile: k.mobile });
  await dat(Math.max(k.height, cao));
  await sleep(350);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(r.result.data, "base64"));
  await dat(k.height);
  await sleep(200);
};
const daiDo = async (p, sel) => {
  const m = await p.ev(mau(sel));
  const [soft, border, text] = [await p.ev(token("--c-danger-soft")), await p.ev(token("--c-danger-border")), await p.ev(token("--c-danger-text"))];
  assert.deepEqual(m, { nen: soft, vien: border, chu: text }, `${sel}: nền / viền / chữ phải là bộ màu nguy hiểm`);
};
const loiConsole = (p, ten) => assert.deepEqual(p.consoleErrors, [], `${ten}: lỗi console ${JSON.stringify(p.consoleErrors)}`);

try {
  dung(await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma: "TD101", canXacNhan: true }), 200, "đặt cờ cần xác nhận cho TD101");
  for (const n of [1, 3]) dung(await call(DOITAC, "POST", `/api/orders/${await lap(DOITAC, "TD101", vnDate(n))}/gui-don`, {}), 201, `gửi đơn ngày +${n}`);

  // ---- Quản trị (chỉ ADMIN) ----------------------------------------------------------------------------------------------------------------------------------------
  let p = await env.as(ACCOUNTS.admin, "/", MOB);
  await b.step("1", `390 Quản trị: không ô số, không lưới lối tắt; dải đơn chờ đỏ → «Đang chờ bạn» → «Đơn đi»; không tràn ngang${axeNote()}`, async () => {
    await doi(p, MOB);
    assert.equal(await p.ev("document.body.classList.contains('trang-chu-quan-tri')"), true);
    assert.equal(await p.ev(hien("#dash-so")), false, "không ô số");
    assert.equal(await p.ev(hien("#dash-o")), false, "không lưới lối tắt");
    assert.equal(await p.ev(hien("#dash-cho-dt")), true, "dải đơn chờ xác nhận");
    assert.match(await p.ev("document.getElementById('dash-cho-dt').innerText"), /2 đơn chờ xác nhận/);
    await daiDo(p, "#dash-cho-dt");
    assert.equal(await p.ev(hien("#dash-dang-cho")), true, "«Đang chờ bạn» hiện trên điện thoại");
    assert.ok((await p.ev("document.querySelectorAll('#dash-dang-cho-ds .dash-dc-dong').length")) >= 1, "có dòng việc");
    assert.ok((await p.ev(top("#dash-cho-dt"))) < (await p.ev(top("#dash-dang-cho"))) && (await p.ev(top("#dash-dang-cho"))) < (await p.ev(top("#dash-today"))), "thứ tự: dải → Đang chờ bạn → Đơn đi");
    assert.equal(await p.ev("[...document.querySelectorAll('#dash-review .dash-trung')].filter((x) => x.getClientRects().length > 0).length"), 0, "«Cần xem lại» không lặp dòng của «Đang chờ bạn»");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, "1-quan-tri-390", MOB);
    await axe(p, "Quản trị 390");
    loiConsole(p, "Quản trị 390");
  });
  await b.step("2", `1280 Quản trị: không thẻ «Doanh thu của tôi»; dải việc gấp đỏ; «Đang chờ bạn» đầu cột trái, cột phải chỉ «Đơn đi»; thẻ Lối tắt máy tính giữ${axeNote()}`, async () => {
    await doi(p, MT);
    assert.equal(await p.ev(hien("#dash-so-mt")), false, "không thẻ Doanh thu");
    assert.equal(await p.ev(hien("#dash-gap")), true, "dải việc gấp (có đơn đi ngày mai)");
    await daiDo(p, "#dash-gap");
    assert.equal(await p.ev(hien("#dash-dang-cho")), true);
    assert.equal(await p.ev(hien("#dash-loi-tat")), true, "thẻ Lối tắt máy tính giữ nguyên");
    assert.equal(await p.ev(hien("#dash-cho-dt")), false, "dải điện thoại không hiện ở máy tính");
    await chup(p, "2-quan-tri-1280", MT);
    await axe(p, "Quản trị 1280");
    loiConsole(p, "Quản trị 1280");
  });
  p.close();

  // ---- Quản trị kèm quyền khác ----------------------------------------------------------------------------------------------------------------------------------
  for (const [id, ac, ten] of [["3a", QT_BH, "Quản trị + Bán hàng"], ["3b", ACCOUNTS.chu, "Quản trị + Quản trị hệ thống"]]) {
    p = await env.as(ac, "/", MOB);
    await b.step(id, `${ten}: cùng phạm vi — 390 không ô số / lưới, có «Đang chờ bạn»; 1280 không thẻ Doanh thu`, async () => {
      await doi(p, MOB);
      assert.equal(await p.ev(hien("#dash-so")), false);
      assert.equal(await p.ev(hien("#dash-o")), false);
      assert.equal(await p.ev(hien("#dash-dang-cho")), true);
      await doi(p, MT);
      assert.equal(await p.ev(hien("#dash-so-mt")), false);
      loiConsole(p, ten);
    });
    p.close();
  }

  // ---- Người ngoài phạm vi: giữ Trang chủ cũ ---------------------------------------------------------------------------------------------------------------------
  for (const [id, ac, ten] of [["4a", CHU, "Chỉ Quản trị hệ thống"], ["4b", ACCOUNTS.salesA, "Bán hàng"]]) {
    p = await env.as(ac, "/", MOB);
    await b.step(id, `${ten}: 390 giữ ô số và lưới lối tắt, không «Đang chờ bạn»${axeNote()}`, async () => {
      await doi(p, MOB);
      assert.equal(await p.ev("document.body.classList.contains('trang-chu-quan-tri')"), false);
      assert.equal(await p.ev(hien("#dash-so")), true, "ô số giữ");
      assert.equal(await p.ev(hien("#dash-o")), true, "lưới lối tắt giữ");
      assert.equal(await p.ev(hien("#dash-dang-cho")), false, "điện thoại không có «Đang chờ bạn»");
      if (await p.ev(hien("#dash-cho-dt"))) await daiDo(p, "#dash-cho-dt"); // ý 3 áp cho mọi người thấy dải
      await chup(p, `${id}-${ac.phone}-390`, MOB);
      await axe(p, `${ten} 390`);
      loiConsole(p, ten);
    });
    p.close();
  }
} finally {
  await env.stop();
  b.xong();
}
