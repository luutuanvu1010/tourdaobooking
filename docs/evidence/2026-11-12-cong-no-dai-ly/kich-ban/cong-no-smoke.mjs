// Kịch bản Chrome + axe — màn đơn của tài khoản Đối tác sau ADR-0182 phần A (12/11): nút «Tạo biên nhận cho khách», KHÔNG còn «QR thanh toán» (giá bán lẻ),
// [ADR-0295, 27/12/2026: tên hiện hành là «Biên lai khách lẻ» và «Quét QR thanh toán» — xem hằng NUT_PHIEU, NUT_BIEN_LAI bên dưới; hai dòng đầu này là lời của bản 12/11.]
// nút «Thanh toán đơn này cho công ty Tour Đảo» mở «Phiếu công nợ với Tour Đảo» theo giá đại lý có QR; đơn nháp hiện câu chờ xác nhận; văn phòng (Toàn quyền) giữ chữ «Xem ảnh gửi khách».
// Hai khổ 390 và 1280. D1 local tạm; tên, SĐT, số tài khoản là GIẢ. Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS=<…/axe.min.js> CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh OUT=docs/evidence/2026-11-12-cong-no-dai-ly node docs/evidence/2026-11-12-cong-no-dai-ly/kich-ban/cong-no-smoke.mjs
// Trang dùng chung kho cookie: trong mỗi khổ mở trang Đối tác trước, Toàn quyền sau cùng.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CHU, MOB, OUT, assert, axe, axeNote, boDem, dungMoiTruong, noCode, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";

const DOITAC = { name: "Đối Tác Công Nợ", phone: "0900000721", pin: "246721", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const { env, call } = await dungMoiTruong([CHU, DOITAC]);
const b = boDem("CONG NO DAI LY");
mkdirSync(join(OUT, "anh"), { recursive: true });
const dung = (r, ma, viec) => assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
const DESK_RONG = { width: 1280, height: 820, mobile: false };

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
const nut = (p, chu) => p.ev(`[...document.querySelectorAll('button')].some((x) => x.getClientRects().length > 0 && x.innerText.trim() === ${JSON.stringify(chu)})`);
const bam = (p, chu) => p.ev(`(() => { const x = [...document.querySelectorAll('button')].find((e) => e.getClientRects().length > 0 && e.innerText.trim() === ${JSON.stringify(chu)}); if (!x) return false; x.click(); return true; })()`);
// ADR-0295 (27/12/2026) — tên và bố cục hiện hành: nút phiếu của Đối tác và văn phòng (trừ Kế toán thuần) là «Quét QR thanh toán» khi còn nợ (Đ-D1); «Tạo biên nhận cho khách» / «Xem ảnh gửi khách» nay cùng tên «Biên lai khách lẻ» (Đ-F1);
// hộp phiếu có mã tên «Quét QR thanh toán», bảng dịch vụ và các số cộng trừ nằm trong mục gập «Xem chi tiết công nợ» đóng sẵn (Đ-D2). Trả "<aria-expanded>/<chữ nút gập>|<thân có hiện>|<tên hộp>".
const NUT_PHIEU = "Quét QR thanh toán";
const NUT_BIEN_LAI = "Biên lai khách lẻ";
const TEN_CU = ["Thanh toán đơn này cho công ty Tour Đảo", "Tạo biên nhận cho khách", "Xem ảnh gửi khách"];
const mucGap = (p) => p.ev(`(() => { const n = document.querySelector('.sheet [aria-controls][aria-expanded]'); const k = document.querySelector('.sheet [data-khoi="phieu-chi-tiet"]'); return (n ? n.getAttribute('aria-expanded') + '/' + n.innerText.trim() : 'không có nút gập') + '|' + (!!k && k.getClientRects().length > 0) + '|' + (document.querySelector('.sheet .sheet-title')?.textContent ?? '').trim(); })()`);
const chuTrang = (p) => p.ev(`document.body.innerText.replace(/\\s+/g, ' ')`);

// Gieo: tài khoản nhận tiền của công ty, mức hoa hồng riêng 10% cho hồ sơ đối tác, dịch vụ không cần xác nhận.
const ct = env.sql("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0]?.party_id ?? (await call(CHU, "GET", "/api/company")).json?.partyId;
dung(await call(CHU, "PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null }), 200, "cài tài khoản nhận tiền");
dung(await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma: "TD101", canXacNhan: false }), 200, "tắt cờ cần xác nhận");
const dichVu = [{ kind: "catalog", catalogCode: "TD101", pickupChoice: "KHONG_DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 1350000 }, departDate: vnDate(3), legs: [] }];
const lap = async () => {
  const r = await call(DOITAC, "POST", "/api/orders", { customerName: "Khách Thử Công Nợ", customerPhone: "0903261002", customerEmail: "", customerNote: "", discount: 0, paymentNote: "", services: dichVu, passengers: [] });
  dung(r, 201, "lập đơn");
  return r.json.order;
};
const donNhap = await lap();
dung(await call(CHU, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "DOI_TAC", partyId: donNhap.bookerPartyId }, phamVi: "ALL", kieu: "RATE", tyLeBp: 1000, tuNgay: vnDate(0) }), 201, "mức riêng 10%");
const don = await lap();
dung(await call(DOITAC, "POST", `/api/orders/${don.id}/gui-don`, {}), 200, "gửi đơn (đã xác nhận)");
const GIA_DAI_LY = "2.430.000"; // 2 × 1.350.000 − 10%

const buoc = async (khung, hau) => {
  let p = await env.as(DOITAC, `/order?id=${don.id}`, khung);
  await p.waitFor(`[...document.querySelectorAll('button')].some((x) => x.innerText.trim() === 'Quét QR thanh toán')`, "thẻ Thanh toán nạp xong");
  await b.step(`${hau}-1`, `${hau}: Đối tác thấy «${NUT_BIEN_LAI}» và «${NUT_PHIEU}», không còn tên cũ, không có «QR thanh toán» / «QR khách trả»; không tràn ngang; không mã thô${axeNote()}`, async () => {
    assert.equal(await nut(p, NUT_BIEN_LAI), true);
    assert.equal(await nut(p, NUT_PHIEU), true);
    for (const cu of TEN_CU) assert.equal(await nut(p, cu), false, `tên cũ «${cu}» đã bỏ (ADR-0295)`);
    assert.equal(await nut(p, "QR thanh toán"), false, "QR giá bán lẻ không còn trên màn Đối tác");
    assert.equal(await nut(p, "QR khách trả"), false, "QR giá bán không có trên màn Đối tác");
    assert.equal(await p.ev(noOverflowX), true);
    assert.equal(await p.ev(noCode), "");
    await chup(p, `01-doi-tac-don-${hau}`, khung);
    await axe(p, `đơn đối tác ${hau}`);
  });
  await b.step(`${hau}-2`, `${hau}: bấm «${NUT_PHIEU}» ⇒ hộp «Quét QR thanh toán», Số cần chuyển ${GIA_DAI_LY} ₫ một lần, mã QR, ba dòng tài khoản (nội dung DL…), mục gập đóng sẵn; mở ra: Tổng công nợ và Công nợ còn lại ${GIA_DAI_LY} ₫; «Lưu ảnh»${axeNote()}`, async () => {
    assert.equal(await bam(p, NUT_PHIEU), true);
    await p.waitFor(`!!document.querySelector('[data-khoi="phieu-cong-no"] [data-so="con-lai"]')`, "phiếu nạp xong");
    await p.waitFor(`!!document.querySelector('[data-khoi="phieu-cong-no"] canvas.qr-anh:not([hidden])')`, "có mã QR");
    await sleep(500);
    const so1 = (khoa) => p.ev(`[...document.querySelectorAll('.sheet [data-so="${khoa}"]')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim())`);
    // ADR-0295 Đ-D2: mục gập ĐÓNG sẵn ⇒ chữ thấy được không có bảng số; số cần chuyển đứng một lần.
    assert.equal(await mucGap(p), "false/Xem chi tiết công nợ|false|Quét QR thanh toán");
    const kin = await chuTrang(p);
    assert.doesNotMatch(kin, /Tổng công nợ:|Công nợ còn lại:/, "số cộng trừ nằm trong mục gập đang đóng");
    assert.deepEqual(await so1("can-chuyen"), [`Số cần chuyển: ${GIA_DAI_LY} ₫`]);
    // Ba dòng dưới mã: «<ngân hàng> · <số tài khoản>», «Chủ tài khoản: …», «Nội dung: DL…».
    const dongQr = await p.ev(`[...document.querySelectorAll('.sheet .qr-dong:not([hidden]) > *')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim())`);
    assert.equal(dongQr.length, 3, `ba dòng tài khoản: ${JSON.stringify(dongQr)}`);
    assert.match(dongQr[0], / · 0011001234567$/);
    assert.equal(dongQr[1], "Chủ tài khoản: CONG TY TNHH TOUR DAO");
    assert.match(dongQr[2], /^Nội dung: DLTD/, "nội dung chuyển khoản có tiền tố DL");
    await p.ev(`document.querySelector('.sheet [aria-controls][aria-expanded="false"]').click(), true`);
    assert.equal(await mucGap(p), "true/Xem chi tiết công nợ|true|Quét QR thanh toán");
    assert.deepEqual(await so1("tong"), [`Tổng công nợ: ${GIA_DAI_LY} ₫`]);
    assert.deepEqual(await so1("con-lai"), [`Công nợ còn lại: ${GIA_DAI_LY} ₫`]);
    assert.equal(await nut(p, "Lưu ảnh"), true);
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `02-phieu-cong-no-${hau}`, khung);
    await axe(p, `phiếu công nợ ${hau}`);
  });
  p.close();
  p = await env.as(DOITAC, `/order?id=${donNhap.id}`, khung);
  await p.waitFor(`!!document.querySelector('[data-khoi="thanh-toan"]')`, "đơn nháp nạp xong");
  await b.step(`${hau}-3`, `${hau}: đơn nháp hiện câu «Phiếu công nợ có sau khi đơn được xác nhận.», không có nút phiếu`, async () => {
    await p.waitFor(`!!document.querySelector('[data-khoi="phieu-cong-no-chua"]')`, "câu chờ xác nhận");
    assert.equal(await nut(p, NUT_PHIEU), false);
    for (const cu of TEN_CU) assert.equal(await nut(p, cu), false);
    await chup(p, `03-doi-tac-don-nhap-${hau}`, khung);
  });
  p.close();
  p = await env.as(CHU, `/order?id=${don.id}`, khung);
  await p.waitFor(`[...document.querySelectorAll('button')].some((x) => x.innerText.trim() === 'Quét QR thanh toán')`, "trang văn phòng nạp xong");
  await b.step(`${hau}-4`, `${hau}: Toàn quyền (văn phòng) cũng thấy «${NUT_BIEN_LAI}» và «${NUT_PHIEU}», không còn tên cũ${axeNote()}`, async () => {
    assert.equal(await nut(p, NUT_BIEN_LAI), true);
    assert.equal(await nut(p, NUT_PHIEU), true);
    for (const cu of TEN_CU) assert.equal(await nut(p, cu), false, `tên cũ «${cu}» đã bỏ (ADR-0295)`);
    assert.equal(await nut(p, "Phiếu công nợ"), false, "«Phiếu công nợ» chỉ còn ở tài khoản chỉ giữ quyền Kế toán (ADR-0295 Đ-D1)");
    await chup(p, `04-van-phong-don-${hau}`, khung);
    await axe(p, `đơn văn phòng ${hau}`);
  });
  p.close();
};

try {
  await buoc(MOB, "390");
  await buoc(DESK_RONG, "1280");
} finally {
  await env.stop?.();
  await env.tat?.();
}
b.xong();
