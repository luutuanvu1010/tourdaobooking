// Phí đưa đón chỉ đối tác trả Công ty (ADR-0251 Q1.2; kế hoạch bản 4 Task 8 Bước 2): trang đơn và biên nhận của đơn dấu 1 trên Chrome thật, D1 tạm, 390 rồi 1280. Ảnh chỉ nằm
// trên máy (.gitignore chặn .png — ADR-0215 Đ3). Khuôn: docs/evidence/2026-12-08-tinh-thu-hoa-hong/kich-ban/tinh-thu-hoa-hong-smoke.mjs (dp-lib). Dữ liệu đi đường thật, dựng
// HẾT trước khi mở trang (luật một máy, ADR-0075); kho cookie chung ⇒ mỗi khổ: Kế toán trước, Đối tác (người lập) SAU CÙNG. Tên, SĐT GIẢ.
//   Dữ liệu: mức 10% cho vai Công ty lữ hành; phí bật từ hôm nay; Đối tác lập đơn TD101 2 người lớn (2.700.000), một lượt đón; Gửi đơn (chờ xác nhận); Quản trị «Còn vé» kèm
//   phí 25.000 × 2 = 50.000 ⇒ đơn dấu 1: tổng 2.700.000, giá đại lý 2.430.000, trả Công ty 2.480.000.
//   K) Kế toán mở trang đơn: thẻ Thanh toán KHÔNG có mục «Phí đưa đón», «Tạm tính» 2.700.000; khối «Phần đối tác» có «Phí đưa đón 50.000 ₫» và «Đối tác trả Công ty 2.480.000 ₫».
//      Biên nhận máy chủ trả: tổng 2.700.000, không dòng phí; ảnh gửi khách (PNG thật của hộp «Xem ảnh gửi khách») được lưu, chữ của ảnh không có «đưa đón».
//   D) Đối tác mở trang đơn: thẻ Thanh toán không có mục phí; khối «Hoa hồng của bạn» có «Phí đưa đón 50.000 ₫» và «Bạn trả Công ty 2.480.000 ₫».
//   Vòng sửa 1 (B4-R33, B4-R34, B4-R35): Kế toán — ô Kế toán không có dòng «còn … chưa nộp về công ty» (đơn chưa thu, chỉ nợ phí); ô «… trả Công ty» to hơn mọi ô tổng
//   khác (đo cỡ chữ thật). C) Chủ mở Cài đặt lập đơn: khối công tắc có MỘT câu phạm vi, không còn câu «… kể cả đơn đã xác nhận.» đứng riêng; chụp 390 và 1280.
//   Ảnh vòng sửa 1: OUT=docs/evidence/2026-12-09-phi-don-ben-dat/sua-vong-1 (ảnh vào sua-vong-1/anh/).
// Chạy từ GỐC repo (worktree), sau `npm run build:web` (không cần mạng ngoài):
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-09-phi-don-ben-dat/kich-ban/phi-don-ben-dat-smoke.mjs
import "./dat-out.mjs";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNTS, CHU, MOB, OUT, assert, dungMoiTruong, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";
import { buildConfirmation } from "../../../../src/shared/order-confirmation.ts";

if (!process.env.AXE_JS) throw new Error("Thiếu AXE_JS: bước kiểm tương phản sẽ bị bỏ qua lặng lẽ — đặt AXE_JS=$PWD/node_modules/axe-core/axe.min.js");
const _AXE = readFileSync(process.env.AXE_JS, "utf8");
const axe = async (p, label) => {
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${_AXE}\n;true`);
  const v = await p.ev(`axe.run({ exclude: [['#topbar']] }).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help })))`);
  assert.deepEqual(v.filter((x) => x.impact === "critical" || x.impact === "serious"), [], `axe (${label})`);
};
const RONG = { width: 1280, height: 900, mobile: false };
const DT = { name: "Đại Lý Phí Bên Đặt", phone: "0900000871", pin: "246871", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const { env, call } = await dungMoiTruong([CHU, DT]);
const ghi = (m) => console.log(`✓ ${m}`);
const dung = (r, ma, viec) => {
  assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
  return r.json;
};
mkdirSync(join(OUT, "anh"), { recursive: true });
const chup = async (p, ten) => {
  await sleep(450);
  const r = await p.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  const tep = join(OUT, "anh", `${ten}.png`);
  writeFileSync(tep, Buffer.from(r.result.data, "base64"));
  console.log(`    ảnh: ${tep}`);
};
const loiConsole = (p, ten) => assert.deepEqual(p.consoleErrors.filter((e) => !/40[34]|favicon/.test(e)), [], `${ten}: lỗi console ${JSON.stringify(p.consoleErrors)}`);
/** Khối đối tác: các cặp nhãn — giá trị của lưới tổng. */
const TONG_DOI_TAC = "[...document.querySelectorAll('.pdt-tong .pdt-o')].map((o) => [o.querySelector('dt').innerText.trim(), o.querySelector('dd').innerText.trim()])";
const THE_TIEN = "[data-khoi=thanh-toan]";
/** Cỡ chữ (px) của số «… trả Công ty» và lớn nhất của các ô tổng còn lại. */
const CO_CHU = "(() => { const px = (e) => parseFloat(getComputedStyle(e).fontSize); const o = [...document.querySelectorAll('.pdt-tong .pdt-o')]; const t = o.find((x) => x.dataset.khoi === 'tra-cong-ty'); return { tra: px(t.querySelector('dd strong') ?? t.querySelector('dd')), khac: Math.max(...o.filter((x) => x !== t).map((x) => px(x.querySelector('dd')))) }; })()";
const soNoi = async (p, ten) => {
  const c = await p.ev(CO_CHU);
  assert.ok(c.tra > c.khac, `«trả Công ty» phải to hơn ô tổng khác (${ten}): ${JSON.stringify(c)}`);
};
const tamTinh = `[...document.querySelectorAll('${THE_TIEN} .cap')].find((d) => d.firstChild.textContent === 'Tạm tính')?.lastChild.textContent ?? null`;

try {
  // ---- dữ liệu bằng API thật ----
  dung(await call(ACCOUNTS.accounting, "POST", "/api/pricing/hoa-hong", { tuNgay: vnDate(0), doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "RATE", tyLeBp: 1000 }), 201, "mức 10%");
  const tuLuc = dung(await call(ACCOUNTS.admin, "GET", "/api/pricing/phi-don"), 200, "đọc ngày áp").batDauAp.tuLuc;
  dung(await call(ACCOUNTS.admin, "POST", "/api/pricing/phi-don/bat-dau-ap", { ngay: vnDate(0), tuLucDaDoc: tuLuc }), 200, "bật phí từ hôm nay");
  const luot = { direction: "OUT", pickupDate: "", pickupTime: "07:00", pickupLocationId: null, pickupPlace: "Khách sạn Phí Bên Đặt", dropoffLocationId: "a941dd7d-faab-4098-9ab9-1df7fa6dd551", dropoffPlace: "" };
  const lap = dung(await call(DT, "POST", "/api/orders", {
    customerName: "Nguyễn Văn Khách", customerPhone: "0901 234 567",
    services: [{ kind: "catalog", catalogCode: "TD101", pax: { adult: 2 }, catalogPriceSeen: { adult: 1_350_000, child: 950_000, senior: 1_200_000, infant: 0 }, departDate: vnDate(4), pickupChoice: "DON", legs: [luot] }],
  }), 201, "Đối tác lập đơn");
  const id = lap.order.id;
  dung(await call(DT, "POST", `/api/orders/${id}/gui-don`, {}), 201, "gửi đơn (chờ xác nhận)");
  const v = dung(await call(ACCOUNTS.admin, "GET", `/api/orders/${id}`), 200, "Quản trị xem đơn chờ");
  dung(await call(ACCOUNTS.admin, "POST", `/api/orders/${id}/quyet-dinh`, { ketQua: "CON_VE", yeuCauId: v.xacNhan.yeuCau.id, updatedAt: v.order.updatedAt, doiPhi: [{ legId: v.order.services[0].legs[0].id, donGia: 25_000, lyDo: "Văn phòng đổi thử" }] }), 200, "Còn vé kèm phí");
  const [don] = env.sql(`SELECT subtotal, total, transfer_fee_on_booker AS dau FROM orders WHERE id = '${id}'`);
  assert.deepEqual([don.subtotal, don.total, don.dau], [2_700_000, 2_700_000, 1], "đơn dấu 1, tổng không gồm phí");
  ghi("Dựng dữ liệu: đơn Đối tác 2.700.000, phí 50.000, dấu 1");

  for (const khung of [MOB, RONG]) {
    const ten = khung === MOB ? "390" : "1280";
    // ---- C) Chủ: Cài đặt lập đơn, khối công tắc phí đưa đón trên biên nhận (B4-R34) ----
    {
      const p = await env.as(CHU, "/cai-dat-lap-don", khung);
      await p.waitFor("!!document.querySelector('#phi-don-bien-nhan-chi-don-cu')", `khối công tắc (${ten})`, 15000);
      const chu = await p.ev("document.querySelector('#phi-don-bien-nhan-heading').closest('section').innerText");
      assert.equal((chu.match(/kể cả đơn đã xác nhận/g) ?? []).length, 1, "một câu phạm vi");
      assert.match(chu, /kể cả đơn đã xác nhận, nhưng chỉ với đơn không có đối tác đứng tên/);
      assert.doesNotMatch(chu, /Chỉ áp cho đơn xác nhận trước khi/, "câu ADR rời đã gộp");
      await p.ev("document.querySelector('#phi-don-bien-nhan-heading').scrollIntoView({ block: 'start' })");
      assert.equal(await p.ev(noOverflowX), true, `không tràn ngang (${ten})`);
      await chup(p, `cai-dat-lap-don-${ten}`);
      await axe(p, `Cài đặt lập đơn ${ten}`);
      loiConsole(p, `Cài đặt lập đơn ${ten}`);
      p.close();
      ghi(`Chủ (${ten}): khối công tắc có một câu phạm vi; axe sạch`);
    }
    // ---- K) Kế toán ----
    {
      const p = await env.as(ACCOUNTS.accounting, `/order?id=${id}`, khung);
      await p.waitFor("document.querySelectorAll('.pdt-tong .pdt-o').length >= 5", `khối Phần đối tác có dòng phí (${ten})`, 15000);
      assert.equal(await p.ev("!!document.querySelector('[data-khoi=phi-dua-don]')"), false, "thẻ Thanh toán không có mục Phí đưa đón");
      assert.doesNotMatch(await p.ev(`document.querySelector('${THE_TIEN}').innerText`), /Phí đưa đón/);
      assert.equal(await p.ev(tamTinh), "2.700.000 ₫", "Tạm tính không gồm phí");
      const tong = await p.ev(TONG_DOI_TAC);
      assert.deepEqual(tong.slice(-2), [["Phí đưa đón", "50.000 ₫"], ["Đối tác trả Công ty", "2.480.000 ₫"]], `khối Phần đối tác (${ten})`);
      await soNoi(p, `Kế toán ${ten}`);
      await p.waitFor("!!document.querySelector('[data-khoi=thanh-toan]')", "thẻ Thanh toán", 15000);
      const kt = await p.ev(`fetch('/api/orders/${id}/payments').then((r) => r.json()).then((j) => j.keToan)`);
      assert.deepEqual(kt.dangGiu, [], "máy chủ: không ai «còn … chưa nộp về công ty»");
      assert.equal(await p.ev("document.querySelectorAll('[data-khoi=dang-giu]').length"), 0, "ô Kế toán không có «còn … chưa nộp về công ty» (chỉ nợ phí, chưa thu)");
      assert.equal(await p.ev(noOverflowX), true, `không tràn ngang (${ten})`);
      await chup(p, `ke-toan-trang-don-${ten}`);
      await axe(p, `Kế toán trang đơn ${ten}`);
      const bn = await p.ev(`fetch('/api/orders/${id}/receipt').then((r) => r.json()).then((j) => j.receipt)`);
      assert.deepEqual([bn.total, bn.phiDuaDon], [2_700_000, []], "biên nhận: tổng không phí, không dòng phí");
      assert.doesNotMatch(JSON.stringify(buildConfirmation(bn, null)), /đưa đón/i, "chữ của ảnh gửi khách không có phí đưa đón");
      if (khung === RONG) {
        const coNut = await p.ev("(() => { const b = [...document.querySelectorAll('button, a')].find((x) => x.textContent.trim() === 'Xem ảnh gửi khách' && x.getClientRects().length > 0); if (!b) return false; b.click(); return true; })()");
        if (coNut) {
          await p.waitFor("(() => { const i = document.querySelector('.sheet .confirm-img'); return !!i && i.complete && i.naturalWidth > 0; })()", "ảnh gửi khách hiện", 15000);
          const png = await p.ev("(() => { const i = document.querySelector('.sheet .confirm-img'); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/png').split(',')[1]; })()");
          writeFileSync(join(OUT, "anh", "anh-gui-khach.png"), Buffer.from(png, "base64"));
          console.log(`    ảnh: ${join(OUT, "anh", "anh-gui-khach.png")}`);
        } else console.log("    (Kế toán không có nút «Xem ảnh gửi khách» — đã kiểm chữ của ảnh bằng buildConfirmation trên biên nhận máy chủ)");
      }
      loiConsole(p, `Kế toán ${ten}`);
      p.close();
      ghi(`Kế toán (${ten}): thẻ Thanh toán không có phí, Tạm tính 2.700.000; «Phí đưa đón 50.000 ₫», «Đối tác trả Công ty 2.480.000 ₫»; biên nhận và chữ ảnh gửi khách không phí; axe sạch`);
    }
    // ---- D) Đối tác (mở SAU CÙNG) ----
    {
      const p = await env.as(DT, `/order?id=${id}`, khung);
      await p.waitFor("document.querySelectorAll('.pdt-tong .pdt-o').length >= 5", `khối Hoa hồng của bạn có dòng phí (${ten})`, 15000);
      assert.equal(await p.ev("!!document.querySelector('[data-khoi=phi-dua-don]')"), false, "thẻ Thanh toán không có mục Phí đưa đón");
      const tong = await p.ev(TONG_DOI_TAC);
      assert.deepEqual(tong, [["Tổng thành tiền", "2.700.000 ₫"], ["Tổng hoa hồng", "270.000 ₫"], ["Tổng giá đại lý", "2.430.000 ₫"], ["Phí đưa đón", "50.000 ₫"], ["Bạn trả Công ty", "2.480.000 ₫"]], `khối Hoa hồng của bạn (${ten})`);
      await soNoi(p, `Đối tác ${ten}`);
      assert.equal(await p.ev(noOverflowX), true, `không tràn ngang (${ten})`);
      await chup(p, `doi-tac-trang-don-${ten}`);
      await axe(p, `Đối tác trang đơn ${ten}`);
      loiConsole(p, `Đối tác ${ten}`);
      p.close();
      ghi(`Đối tác (${ten}): thẻ Thanh toán không có phí; «Phí đưa đón 50.000 ₫», «Bạn trả Công ty 2.480.000 ₫»; axe sạch`);
    }
  }
  console.log("SMOKE OK (đã gồm kiểm màu axe)");
  console.log(`Ảnh: ${join(OUT, "anh")}`);
} finally {
  await env.stop();
}
