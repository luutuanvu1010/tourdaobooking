// Kịch bản Chrome + axe — ô «Khách thanh toán trước» của văn phòng (ADR-0274, 17/12/2026). Hai khổ 390 và 1280. Trên D1 local tạm, tên và SĐT là GIẢ, không đụng dữ liệu thật.
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh OUT=<thư mục ảnh, ngoài kho> node docs/evidence/2026-12-17-khach-thanh-toan-truoc/kich-ban/tra-truoc-smoke.mjs
// Xong khi (đặc tả 2026-12-15 mục 2): Bán hàng thấy ô ở bước Thanh toán; gõ 300.000 cho đơn 2.700.000 ⇒ «Khách còn phải trả 2.400.000 ₫»; nháp hiện dòng «(chờ xác nhận)», chưa có khoản thu;
// xác nhận ⇒ đúng một khoản thu 300.000 ₫ ghi chú «Khách thanh toán trước».
process.env.OUT ??= "/tmp/khach-thanh-toan-truoc";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
const { CHU, MOB, OUT, assert, axe, axeNote, boDem, dungMoiTruong, noOverflowX, sleep, typeInto, vnDate } = await import("../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs");

const BAN = { name: "Bán Hàng Thanh Toán Trước", phone: "0900000731", pin: "246731", permissions: ["SALES"] };
const BAN_API = { name: "Bán Hàng Gọi API", phone: "0900000732", pin: "246732", permissions: ["SALES"] }; // một phiên mỗi tài khoản (ADR-0075): lập đơn qua API bằng tài khoản thứ hai sẽ là đơn của người khác — nên BAN tự lập qua API TRƯỚC khi mở trang
const { env, call } = await dungMoiTruong([CHU, BAN, BAN_API]);
const b = boDem("KHACH THANH TOAN TRUOC");
mkdirSync(join(OUT, "anh"), { recursive: true });
const ngay = vnDate(3);
const DESK = { width: 1280, height: 820, mobile: false };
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
const hien = (p, sel) => p.ev(`((e) => !!e && e.getClientRects().length > 0)(document.querySelector(${JSON.stringify(sel)}))`);
const docTxt = (p, sel) => p.ev(`((e) => e ? e.innerText.replace(/\\s+/g, ' ').trim() : null)(document.querySelector(${JSON.stringify(sel)}))`);
const coChu = (p, chu) => p.ev(`document.querySelector('main').innerText.replace(/\\s+/g, ' ').includes(${JSON.stringify(chu)})`);
const dichVu = [{ kind: "catalog", catalogCode: "TD101", pickupChoice: "KHONG_DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 1350000 }, departDate: ngay, legs: [] }];

let don;
const buoc = async (khung, hau) => {
  let p = await env.as(BAN, "/order-form", khung);
  await p.waitFor(`!!document.querySelector('#pay-card')`, "form Tạo đơn của Bán hàng");
  await b.step(`${hau}-1`, `${hau}: form mới của Bán hàng có ô «Khách thanh toán trước (₫)» và câu gợi ý «trả cho đối tác của đơn» (ADR-0275); không có chữ «đặt cọc cho đối tác»; không tràn ngang${axeNote()}`, async () => {
    await sleep(600);
    assert.equal(await hien(p, "#declaredDeposit"), true, "ô hiện");
    assert.equal(await docTxt(p, "#dat-coc-o .o-noi-chu"), "Khách thanh toán trước (₫)");
    assert.match(await docTxt(p, "#dat-coc-goi-y"), /^Số tiền khách đã trả trước cho đối tác của đơn\./);
    assert.equal(await p.ev(`document.querySelector('#pay-card').innerText.includes('đặt cọc cho đối tác')`), false);
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `01-form-moi-${hau}`, khung);
    await axe(p, `form mới ${hau}`);
  });
  p.close();
  p = await env.as(BAN, `/order-form?id=${don.id}`, khung);
  await p.waitFor(`document.querySelector('#customerName') && document.querySelector('#customerName').value !== ''`, "form nạp nháp");
  await b.step(`${hau}-2`, `${hau}: nháp nạp lại số 300.000; Tóm tắt hiện «Khách thanh toán trước 300.000 ₫» và «Khách còn phải trả 2.400.000 ₫»; gõ vượt tổng thì báo câu của ô mới`, async () => {
    await sleep(600);
    assert.equal(Number(String(await p.ev(`document.querySelector('#declaredDeposit').value`)).replace(/\D/g, "")), 300000);
    assert.equal(await p.ev(`[...document.querySelectorAll('[data-nhan-so-khai]')].every((e) => e.textContent.startsWith('Khách thanh toán trước'))`), true);
    assert.equal(String(await docTxt(p, "#ct-dat-coc")).replace(/\D/g, ""), "300000");
    assert.equal(String(await docTxt(p, "#ct-con-tra")).replace(/\D/g, ""), "2400000");
    await chup(p, `02-form-nhap-${hau}`, khung);
  });
  p.close();
  p = await env.as(BAN, `/order?id=${don.id}`, khung);
  await p.waitFor(`document.querySelector('main').innerText.includes('Tổng cộng')`, "trang đơn nháp");
  await b.step(`${hau}-3`, `${hau}: trang đơn nháp hiện dòng «Khách thanh toán trước (chờ xác nhận)» 300.000 ₫${axeNote()}`, async () => {
    assert.equal(await coChu(p, "Khách thanh toán trước (chờ xác nhận)"), true);
    assert.equal(await coChu(p, "đặt cọc cho đối tác"), false);
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `03-don-nhap-${hau}`, khung);
    await axe(p, `đơn nháp ${hau}`);
  });
  p.close();
};
const sau = async (khung, hau) => {
  const p = await env.as(BAN, `/order?id=${don.id}`, khung);
  await p.waitFor(`document.querySelector('main').innerText.includes('Tổng cộng')`, "trang đơn đã xác nhận");
  await b.step(`${hau}-4`, `${hau}: sau xác nhận thẻ Thanh toán có khoản thu 300.000 ₫ ghi chú «Khách thanh toán trước», không còn dòng chờ${axeNote()}`, async () => {
    await sleep(800);
    assert.equal(await coChu(p, "(chờ xác nhận)"), false);
    assert.equal(await coChu(p, "Khách thanh toán trước"), true);
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `04-don-xac-nhan-${hau}`, khung);
    await axe(p, `đơn xác nhận ${hau}`);
  });
  p.close();
};
try {
  // Đơn của văn phòng bắt buộc có đối tác (ADR-0250): gieo một hồ sơ đại lý giả bằng SQL như kịch bản mot-loai-khach.
  const AT = "2026-01-01T00:00:00.000Z";
  const doiTacId = randomUUID();
  env.sql(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('${doiTacId}', 'ORGANIZATION', 'Đại lý Thử Thanh Toán', 1, '${AT}', '${AT}')`);
  env.sql(`INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES ('${doiTacId}', '${AT}', '${AT}')`);
  env.sql(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('${randomUUID()}', '${doiTacId}', 'TRAVEL_AGENCY', '2026-01-01', '${AT}', '${AT}')`);
  // Tắt cờ cần xác nhận để người lập tự xác nhận được; BAN lập nháp có số khai 300.000 qua API (trước khi mở trang).
  assert.equal((await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma: "TD101", canXacNhan: false })).status, 200);
  const tao = await call(BAN, "POST", "/api/orders", { customerName: "Khách Thử Thanh Toán Trước", customerPhone: "0903261731", customerEmail: "", customerNote: "", discount: 0, paymentNote: "", bookerPartyId: doiTacId, services: dichVu, passengers: [], declaredDeposit: 300000 });
  assert.equal(tao.status, 201, tao.text);
  don = tao.json.order;
  assert.equal(don.declaredDepositCuaDoiTac, false);
  await buoc(MOB, "390");
  await buoc(DESK, "1280");
  // Xác nhận bằng chính BAN từ TRONG trang (một phiên mỗi tài khoản, ADR-0075: gọi API ngoài trang sẽ bị coi là chưa đăng nhập vì trang vừa đăng nhập lại).
  const px = await env.as(BAN, `/order?id=${don.id}`, DESK);
  await px.waitFor(`document.querySelector('main').innerText.includes('Tổng cộng')`, "trang đơn trước khi xác nhận");
  const xn = await px.ev(`fetch('/api/orders/${don.id}/status', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status: 'confirmed' }) }).then(async (r) => ({ status: r.status, text: await r.text() }))`);
  assert.equal(xn.status, 200, xn.text);
  px.close();
  const tien = await env.sql(`SELECT amount, method_code, collector_role_code, note FROM bil_payment_receipt WHERE order_id = '${don.id}'`);
  console.log(`KHOẢN THU: ${JSON.stringify(tien)}`);
  // ADR-0275: người giữ tiền là đối tác của đơn (vai BOOKER), không dòng giữ hộ trên nhân viên; phiếu công nợ của đối tác không giảm.
  const kt = typeof tien === "string" ? JSON.parse(tien) : tien;
  const dong = JSON.stringify(kt);
  assert.match(dong, /BOOKER/, dong);
  assert.doesNotMatch(dong, /STAFF/, dong);
  // Đ2: dòng giữ hộ nằm trên ĐỐI TÁC của đơn (không trên nhân viên), và không có dấu chờ Kế toán.
  const giuHo = JSON.stringify(await env.sql(`SELECT debtor_party_id FROM bil_debt_line WHERE order_id = '${don.id}' AND kind_code = 'HELD'`));
  assert.ok(giuHo.includes(doiTacId), giuHo);
  const cho = JSON.stringify(await env.sql(`SELECT count(*) AS n FROM bil_receipt_recon d JOIN bil_payment_receipt r ON r.id = d.receipt_id WHERE r.order_id = '${don.id}'`));
  assert.match(cho, /\b0\b/, cho);
  const phieu = await call(CHU, "GET", `/api/orders/${don.id}/cong-no-dai-ly`);
  assert.equal(phieu.status, 200, phieu.text);
  assert.equal(phieu.json.phieu.daThu, 0, "phiếu công nợ: tiền ở tay đối tác không tính là công ty đã thu");
  assert.equal(phieu.json.phieu.conLai, phieu.json.phieu.tong);
  console.log(`PHIẾU CÔNG NỢ: tổng ${phieu.json.phieu.tong}, đã thu ${phieu.json.phieu.daThu}, còn lại ${phieu.json.phieu.conLai}`);
  await sau(MOB, "390");
  await sau(DESK, "1280");
} finally {
  await env.stop?.();
  await env.tat?.();
}
b.xong();
