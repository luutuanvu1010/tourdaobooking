import "./dat-out.mjs"; // đặt OUT TRƯỚC khi các thư viện gốc đọc biến
// Kịch bản Chrome + axe — ĐƠN CỦA ĐỐI TÁC: SỐ CHÍNH LÀ SỐ ĐỐI TÁC CÒN NỢ TOUR ĐẢO (ADR-0280, chủ duyệt 22/12/2026). Khuôn: ../../2026-12-21-don-dai-ly-theo-no/kich-ban/.
// Hai khổ 390 rồi 1280. D1 local tạm; mọi tên, số là GIẢ. Bán hàng lập giùm đối tác các đơn 2 × 1.350.000 = 2.700.000, hoa hồng riêng 10 % = 270.000 ⇒ giá đại lý 2.430.000.
//   Đơn «nợ»: Kế toán ghi khách đã trả đối tác đủ 2.700.000 (sổ bán lẻ ĐỦ), đối tác mới nộp 1.430.000 ⇒ còn nợ Tour Đảo 1.000.000.
//   Đơn «đủ»: Công ty đã thu 2.430.000 ⇒ nợ 0, bán lẻ còn 270.000. Đơn «âm»: Công ty đã thu 2.600.000 ⇒ Tour Đảo cần trả lại đối tác 170.000.
//   1. Kế toán mở đơn «nợ» ⇒ dòng chính «Đối tác nợ Tour Đảo 1.000.000 ₫», không có dòng «Còn lại»; nút chốt mờ; «Đang giữ đơn: … Ai xử lý: Đối tác, Kế toán.» (Đ1 mục 3, 5, 6).
//   2. Đối tác mở đơn «nợ» ⇒ dòng chính «Bạn còn phải trả Tour Đảo 1.000.000 ₫» (chữ đã duyệt), không có nút chốt.
//   3. Bán hàng mở đơn «nợ» ⇒ dòng chính «Đối tác nợ Tour Đảo 1.000.000 ₫».
//   4. Kế toán mở đơn «âm» ⇒ dòng chính «Tour Đảo cần trả lại đối tác 170.000 ₫»; nút chốt bấm được.
//   5. Kế toán mở đơn «đủ» ⇒ dòng chính «Đối tác nợ Tour Đảo 0 ₫», nút «Xác nhận đối tác đã trả đủ» bấm được (Đ4); hộp hỏi lại mang tên mới; đồng ý ⇒ «Đối tác đã trả đủ. Đơn đã khoá.».
//   6. Bán hàng mở Trang chủ ⇒ (390) ô «Còn thiếu» = 1.000.000 ₫ · 1 đơn: chỉ đơn «nợ» góp, theo số nợ (Đ1 mục 7); đơn «âm» và đơn «đủ» góp 0.
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS="$PWD/node_modules/axe-core/axe.min.js" CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-22-adr-0280/kich-ban/don-doi-tac-theo-no-smoke.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CHU, MOB, OUT, assert, axe, axeNote, boDem, dungMoiTruong, noCode, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";

const BH = { name: "Bán Hàng Số Nợ", phone: "0900000781", pin: "246781", permissions: ["SALES"] };
const KT = { name: "Kế Toán Số Nợ", phone: "0900000782", pin: "246782", permissions: ["ACCOUNTING"] };
const DT = { name: "Đối Tác Số Nợ", phone: "0900000784", pin: "246784", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const RONG = { width: 1280, height: 860, mobile: false };
const { env, call } = await dungMoiTruong([CHU, BH, KT, DT]);
const b = boDem("DON DOI TAC THEO NO (ADR-0280)");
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
const NUT = "Xác nhận đối tác đã trả đủ";
const nutChot = `[...document.querySelectorAll('button[data-action="da-giao"]')].find((x) => x.getClientRects().length > 0)`;
const khoiTien = `document.querySelector('[data-khoi="thanh-toan"]')`;
const dongChinh = `document.querySelector('[data-khoi="no-doi-tac"]')`;
const chuDongChinh = (p) => p.ev(`(${dongChinh}).innerText.replace(/\\s+/g, ' ').trim()`);

dung(await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma: "TD101", canXacNhan: false }), 200, "tắt cờ cần xác nhận");
const BEN = env.sql(`SELECT party_id FROM staff WHERE phone = '${DT.phone}'`)[0].party_id;
dung(await call(CHU, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "DOI_TAC", partyId: BEN }, phamVi: "ALL", kieu: "RATE", tyLeBp: 1000, tuNgay: vnDate(0) }), 201, "mức riêng 10%");
const than = (ten) => ({
  customerName: ten, customerPhone: "0903261004", customerEmail: "", customerNote: "", discount: 0, paymentNote: "", paymentTerm: "PREPAID", bookerPartyId: BEN,
  services: [{ kind: "catalog", catalogCode: "TD101", pickupChoice: "KHONG_DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 1350000 }, departDate: vnDate(3), legs: [] }],
});
/** Đơn Bán hàng lập giùm đối tác, đã xác nhận; ngày đi kéo về hôm nay để bước chốt mở. `thu`: các khoản Kế toán ghi (người thu «cong_ty» hoặc «ben_dat»). */
async function don(ten, thu) {
  const r = await call(BH, "POST", "/api/orders", than(ten));
  dung(r, 201, `lập giùm ${ten}`);
  const o = r.json.order;
  dung(await call(BH, "POST", `/api/orders/${o.id}/status`, { status: "confirmed" }), 200, `xác nhận ${ten}`);
  for (const [soTien, nguoiThu] of thu) dung(await call(KT, "POST", `/api/orders/${o.id}/payments`, { soTien, hinhThuc: "CASH", nguoiThu }), 201, `ghi thu ${ten}`);
  env.sql(`UPDATE order_service SET depart_date = '${vnDate(0)}' WHERE order_id = '${o.id}'`);
  return o;
}
// Mọi đơn dựng TRƯỚC khi mở trang: mỗi tài khoản chỉ một nơi đăng nhập, `env.as` đăng nhập lại là phiên của `call` hết hiệu lực.
const NO = await don("Khách Đơn Còn Nợ", [[2_700_000, "ben_dat"]]);
dung(await call(KT, "POST", "/api/ledger/settlements", { chieu: "nop", partyId: BEN, phanBo: [{ orderId: NO.id, soTien: 1_430_000 }] }), 201, "đối tác nộp 1.430.000");
const AM = await don("Khách Đơn Trả Dư", [[2_600_000, "cong_ty"]]);
const DON_DU = { 390: await don("Khách Đơn Đủ 390", [[2_430_000, "cong_ty"]]), 1280: await don("Khách Đơn Đủ 1280", [[2_430_000, "cong_ty"]]) };

try { for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
  // ---- 1: Kế toán ở đơn «nợ» ----
  let p = await env.as(KT, `/order?id=${NO.id}`, khung);
  await p.waitFor(`!!(${dongChinh}) && !!(${nutChot})`, "trang đơn nợ có dòng chính và nút chốt", 15000);
  await b.step(`${hau}-1`, `${hau}: Kế toán ở đơn đối tác còn nợ — dòng chính «Đối tác nợ Tour Đảo 1.000.000 ₫», không dòng «Còn lại»; nút mờ; «Ai xử lý: Đối tác, Kế toán.»${axeNote()}`, async () => {
    await sleep(500);
    assert.match(await chuDongChinh(p), /^Đối tác nợ Tour Đảo\s*1\.000\.000 ₫$/);
    assert.equal(await p.ev(`(${dongChinh}).hasAttribute('data-nhan-manh')`), true, "dòng chính là dòng nhấn mạnh");
    assert.equal(await p.ev(`(${khoiTien}).querySelectorAll('[data-nhan-manh]').length`), 1, "khối chỉ một dòng nhấn mạnh");
    assert.doesNotMatch(await p.ev(`(${khoiTien}).innerText`), /Còn lại/, "phần giá bán cho khách không in «Còn lại»");
    assert.equal(await p.ev(`(${nutChot}).disabled`), true);
    assert.equal(await p.ev(`(${nutChot}).innerText.trim()`), NUT);
    const ly = await p.ev(`document.querySelector('[data-khoi="ly-do-giu"]').innerText.replace(/\\s+/g, ' ')`);
    assert.match(ly, /Đang giữ đơn: Đối tác còn nợ Tour Đảo 1\.000\.000 ₫ — chờ đối tác thanh toán\. Ai xử lý: Đối tác, Kế toán\./);
    // Chủ chọn 22/12/2026 «Ghi rõ tiền đang giữ»: khối «Kế toán» nói rõ 1.270.000 ₫ là tiền khách đối tác đang giữ, gồm cả hoa hồng — không còn đọc như số phải thu thứ hai.
    const giu = await p.ev(`[...document.querySelectorAll('[data-khoi="dang-giu"]')].map((e) => e.innerText.replace(/\\s+/g, ' ').trim()).join(' | ')`);
    assert.match(giu, /đang giữ 1\.270\.000 ₫ tiền khách của đơn này, gồm cả hoa hồng/, giu);
    assert.doesNotMatch(giu, /chưa nộp về công ty/, giu);
    assert.equal(await p.ev(noCode), "");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `01-don-no-ke-toan-${hau}`, khung);
    await axe(p, `trang đơn nợ, Kế toán ${hau}`);
  });
  p.close();
  // ---- 3: Bán hàng ở đơn «nợ» ----
  p = await env.as(BH, `/order?id=${NO.id}`, khung);
  await p.waitFor(`!!(${dongChinh})`, "trang đơn nợ của Bán hàng có dòng chính", 15000);
  await b.step(`${hau}-3`, `${hau}: Bán hàng ở đơn đối tác còn nợ — dòng chính «Đối tác nợ Tour Đảo 1.000.000 ₫», không dòng «Còn lại», không nút chốt${axeNote()}`, async () => {
    await sleep(500);
    assert.match(await chuDongChinh(p), /^Đối tác nợ Tour Đảo\s*1\.000\.000 ₫$/);
    assert.doesNotMatch(await p.ev(`(${khoiTien}).innerText`), /Còn lại/);
    assert.equal(await p.ev(`!!(${nutChot})`), false, "Bán hàng không có nút chốt (như cũ)");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `03-don-no-ban-hang-${hau}`, khung);
    await axe(p, `trang đơn nợ, Bán hàng ${hau}`);
  });
  p.close();
  // ---- 4: Kế toán ở đơn «âm» ----
  p = await env.as(KT, `/order?id=${AM.id}`, khung);
  await p.waitFor(`!!(${dongChinh}) && !!(${nutChot})`, "trang đơn âm có dòng chính", 15000);
  await b.step(`${hau}-4`, `${hau}: Kế toán ở đơn Tour Đảo đã nhận hơn giá đại lý — dòng chính «Tour Đảo cần trả lại đối tác 170.000 ₫»; nút chốt bấm được${axeNote()}`, async () => {
    await sleep(500);
    assert.match(await chuDongChinh(p), /^Tour Đảo cần trả lại đối tác\s*170\.000 ₫$/);
    assert.equal(await p.ev(`(${nutChot}).disabled`), false);
    assert.equal(await p.ev(`!!document.querySelector('[data-khoi="ly-do-giu"]')`), false);
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `04-don-am-ke-toan-${hau}`, khung);
    await axe(p, `trang đơn âm ${hau}`);
  });
  p.close();
  // ---- 5: Kế toán ở đơn «đủ», bấm chốt ----
  const DU = DON_DU[hau];
  p = await env.as(KT, `/order?id=${DU.id}`, khung);
  await p.waitFor(`!!(${dongChinh}) && !!(${nutChot})`, "trang đơn đủ có dòng chính và nút chốt", 15000);
  await b.step(`${hau}-5`, `${hau}: Kế toán ở đơn đã trả đủ — dòng chính «Đối tác nợ Tour Đảo 0 ₫»; nút «${NUT}» bấm được; hộp hỏi lại mang tên mới; đồng ý ⇒ «Đối tác đã trả đủ. Đơn đã khoá.»${axeNote()}`, async () => {
    await sleep(500);
    assert.match(await chuDongChinh(p), /^Đối tác nợ Tour Đảo\s*0 ₫$/);
    assert.equal(await p.ev(`(${nutChot}).disabled`), false, "nút bấm được");
    await chup(p, `05-don-du-ke-toan-${hau}`, khung);
    await p.ev(`(${nutChot}).click(), true`);
    await p.waitFor(`!!document.querySelector('[role="alertdialog"]')`, "hộp hỏi lại mở", 8000);
    const hop = await p.ev(`document.querySelector('[role="alertdialog"]').innerText.replace(/\\s+/g, ' ')`);
    assert.match(hop, /Xác nhận đối tác đã trả đủ/);
    assert.doesNotMatch(hop, /khách đã trả đủ/i, "hộp hỏi lại không còn tên cũ");
    assert.match(hop, /Máy sẽ ghi khách đã trả đối tác 270\.000 ₫\./);
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `05b-hop-hoi-lai-${hau}`, khung, false);
    await axe(p, `hộp hỏi lại ${hau}`);
    await p.ev(`[...document.querySelectorAll('[role="alertdialog"] button')].find((x) => x.innerText.trim() === ${JSON.stringify(NUT)}).click(), true`);
    await p.waitFor(`document.body.innerText.includes('Đối tác đã trả đủ. Đơn đã khoá.')`, "dải báo xong", 15000);
    assert.match(await chuDongChinh(p), /^Đối tác nợ Tour Đảo\s*0 ₫$/);
    await chup(p, `05c-da-chot-${hau}`, khung);
  });
  p.close();
  // ---- 6: Bán hàng ở Trang chủ ----
  p = await env.as(BH, "/", khung);
  if (khung.mobile) {
    await p.waitFor(`!!document.querySelector('.dash-so-thieu')`, "Trang chủ có ô «Còn thiếu»", 20000);
    await b.step(`${hau}-6`, `${hau}: Bán hàng ở Trang chủ — ô «Còn thiếu» = 1.000.000 ₫, 1 đơn (chỉ đơn «nợ» góp, theo số nợ)${axeNote()}`, async () => {
      await sleep(800);
      const o = await p.ev(`document.querySelector('.dash-so-thieu').closest('.dash-so-o').innerText.replace(/\\s+/g, ' ')`); // cả ô: nhãn, số, dòng phụ «N đơn»
      assert.match(o, /1\.000\.000|1tr/);
      assert.match(o, /1 đơn/);
      assert.equal(await p.ev(noOverflowX), true);
      await chup(p, `06-trang-chu-ban-hang-${hau}`, khung);
      await axe(p, `Trang chủ của Bán hàng ${hau}`);
    });
  }
  p.close();
  // ---- 2: Đối tác ở đơn «nợ» (mở SAU CÙNG — kho cookie dùng chung) ----
  p = await env.as(DT, `/order?id=${NO.id}`, khung);
  await p.waitFor(`!!(${dongChinh})`, "trang đơn nợ của đối tác có dòng chính", 15000);
  await b.step(`${hau}-2`, `${hau}: Đối tác ở đơn của mình còn nợ — dòng chính «Bạn còn phải trả Tour Đảo 1.000.000 ₫», không dòng «Còn lại», không nút chốt${axeNote()}`, async () => {
    await sleep(500);
    assert.match(await chuDongChinh(p), /^Bạn còn phải trả Tour Đảo\s*1\.000\.000 ₫$/);
    assert.doesNotMatch(await p.ev(`(${khoiTien}).innerText`), /Còn lại/);
    assert.equal(await p.ev(`!!(${nutChot})`), false, "Đối tác không có nút chốt (như cũ)");
    assert.equal(await p.ev(noCode), "");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `02-don-no-doi-tac-${hau}`, khung);
    await axe(p, `trang đơn nợ, Đối tác ${hau}`);
  });
  p.close();
}
} finally {
  await env.stop?.();
  await env.tat?.();
}
b.xong();
