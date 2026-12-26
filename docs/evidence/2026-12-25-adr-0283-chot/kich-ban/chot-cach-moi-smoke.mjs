// Kịch bản Chrome ADR-0283 Đ5–Đ8 (lát L5) — bước chốt, «Hoàn thành», Phiếu sau chốt của đơn theo cách ghi sổ mới; Kế toán thấy số vượt trước khi xác nhận (lời chủ 25/12/2026).
// D1 tạm + wrangler dev + Chrome headless; không chạm production, không cần mạng ngoài. Mốc CHỈ đặt trên D1 tạm của lượt chạy. SĐT, tên là GIẢ. Hai khổ 390 và 1280.
//   1. Còn phải thu hộ 550.000 ₫: trang đơn nói rõ, nút chốt tắt (dù đối tác đã chuyển đủ).
//   2. Đối tác đã nộp đủ mà hướng dẫn viên cũng thu: câu hỏi lại khi xác nhận tiền mặt nói số vượt.
//   3. Khoản nộp vượt: khối xác nhận nói số vượt trước khi bấm; xác nhận được; chốt không còn câu «Máy sẽ ghi khách đã trả…»; Công ty trả ⇒ Phiếu có dòng «Tour Đảo đã trả lại đối tác»; Hoàn thành.
// Chạy từ GỐC kho, sau `npm run build:web`:
//   AXE_JS="$PWD/node_modules/axe-core/axe.min.js" CHROME_BIN="$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh" OUT=<thư mục ảnh NGOÀI kho> node docs/evidence/2026-12-25-adr-0283-chot/kich-ban/chot-cach-moi-smoke.mjs
process.env.OUT ??= "/tmp/chot-cach-moi";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
const { CHU, MOB, OUT, AXE, assert, axeNote, boDem, click, dungMoiTruong, noCode, noOverflowX, sleep, txt, typeInto, vnDate } = await import("../../2026-11-24-khung-goc-dot-b/kich-ban/dp-lib.mjs");

const RONG = { width: 1280, height: 860, mobile: false };
const BH = { name: "Bán Hàng Chốt", phone: "0900000851", pin: "246851", permissions: ["SALES"] };
const DT = { name: "Đối Tác Chốt", phone: "0900000852", pin: "246852", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const HDV = { name: "Nam Hướng Dẫn", phone: "0900000854", pin: "246854", permissions: ["FIELD"] };
const KT = { name: "Lan Kế Toán", phone: "0900000855", pin: "246855", permissions: ["ACCOUNTING"] };
const { env } = await dungMoiTruong([CHU, BH, DT, HDV, KT]);
/** Gọi API; phiên cũ bị trang của cùng tài khoản đá (một phiên mỗi tài khoản) thì đăng nhập lại một lần. */
const phien = new Map();
async function call(a, method, path, body, lan = 0) {
  if (!phien.has(a.phone)) phien.set(a.phone, await env.login(a));
  const c = phien.get(a.phone);
  const r = await fetch(env.base + path, { method, headers: { "content-type": "application/json", origin: env.base, cookie: `${c.name}=${c.value}` }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  if (r.status === 401 && lan === 0) { phien.delete(a.phone); return call(a, method, path, body, 1); }
  let json = null;
  try { json = JSON.parse(text); } catch { /* không phải JSON */ }
  return { status: r.status, json, text };
}
const b = boDem("CHOT CACH MOI (ADR-0283)");
const dung = (r, ma, viec) => { assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`); return r; };
const party = (a) => env.sql(`SELECT party_id FROM staff WHERE phone = '${a.phone}'`)[0].party_id;
const chup = async (p, ten, khung) => {
  await sleep(350);
  const dat = (h) => p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: h, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
  await dat(Math.max(khung.height, await p.ev("Math.ceil(document.documentElement.scrollHeight)")));
  await sleep(300);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(r.result.data, "base64"));
  await dat(khung.height);
  await sleep(150);
};
/** Ảnh đúng khung nhìn (bảng trượt đang mở). */
const chupKhung = async (p, ten) => { await sleep(400); const r = await p.send("Page.captureScreenshot", { format: "png" }); writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(r.result.data, "base64")); };
/** Như `axe` của dp-lib, trừ nút chuông: «9+» trên chuông khác tên đọc khi hơn 9 tin chưa đọc là lỗi có từ trước (docs/KICH-BAN-CHROME.md, dòng «Bán hàng phụ trách đơn»), không thuộc các màn này. */
const axe = async (p, ten) => {
  if (!AXE) return;
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${AXE}\n;true`);
  const xau = await p.ev("axe.run({ exclude: ['.bell'] }).then((r) => r.violations.filter((x) => x.impact === 'critical' || x.impact === 'serious').map((x) => ({ id: x.id, dich: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) })))");
  assert.deepEqual(xau, [], `axe (${ten}): ${JSON.stringify(xau)}`);
};
const bam = async (p, sel) => assert.equal(await p.ev(click(sel)), true, `bấm ${sel}`);
const chuTrang = (p) => p.ev("document.querySelector('main').innerText.replace(/\\s+/g, ' ')");
const xong = async (p, ten) => { assert.equal(await p.ev(noCode), "", `${ten}: lộ mã`); assert.equal(await p.ev(noOverflowX), true, `${ten}: tràn ngang`); };
const moDon = async (a, id, khung) => { const p = await env.as(a, `/order?id=${id}`, khung); await p.waitFor("!!document.querySelector('[data-khoi=\"thanh-toan\"]')", "trang đơn", 20000); await sleep(600); return p; };
const moPhieu = async (p) => { await bam(p, '[data-action="cong-no-dai-ly"]'); await p.waitFor("!!document.querySelector('[data-khoi=\"phieu-cong-no\"] [data-so=\"tong\"]')", "phiếu", 10000); await sleep(400); };
/** Bấm nút hỏi lại của hộp xác nhận (bảng trượt) có đúng tên. */
const chot = async (p, ten) => {
  const sel = `[...document.querySelectorAll('.sheet-foot button')].find((x) => x.textContent === ${JSON.stringify(ten)})`;
  await p.waitFor(`!!${sel}`, `hộp hỏi ${ten}`, 5000); await sleep(350);
  const cau = await p.ev("document.querySelector('.sheet-foot').closest('[role=dialog]')?.innerText ?? document.body.innerText");
  await p.ev(`${sel}.click()`);
  return cau;
};
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7]).toString("base64");

let stt = 0; let BEN; let PTY_HDV;
const don = async (them = {}) => {
  const ten = `Khách Chốt ${String.fromCharCode(65 + stt)}${++stt}`;
  const id = dung(await call(BH, "POST", "/api/orders", { customerName: ten, customerPhone: `09032620${String(stt).padStart(2, "0")}`, customerEmail: "", customerNote: "", discount: 0, paymentNote: "", paymentTerm: "PREPAID", bookerPartyId: BEN,
    services: [{ kind: "catalog", catalogCode: "TD101", pickupChoice: "KHONG_DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 525000 }, departDate: vnDate(0), legs: [] }], ...them }), 201, "lập").json.order.id;
  dung(await call(BH, "POST", `/api/orders/${id}/status`, { status: "confirmed" }), 200, "xác nhận");
  dung(await call(CHU, "PUT", `/api/orders/${id}/handler`, { staffId: env.sql(`SELECT id FROM staff WHERE phone = '${HDV.phone}'`)[0].id }), 200, "giao hướng dẫn viên");
  return id;
};
const ghiNop = async (id) => dung(await call(BH, "POST", `/api/orders/${id}/khoan-nop-thay`, { soTien: 997500, ngayChuyen: vnDate(0), khachDaTra: 0, bienLai: { noiDung: PNG } }), 201, "ghi khoản nộp").json;
let ma = 0;
const xacNhanNop = async (id) => { const n = env.sql(`SELECT id FROM bil_agent_remittance WHERE order_id = '${id}'`)[0].id; dung(await call(KT, "POST", `/api/orders/${id}/khoan-nop/${n}/xac-nhan`, { maGiaoDich: `MACHOT${++ma}`, soThucChuyen: 997500 }), 200, "xác nhận khoản nộp"); };
const hdvThu = async (id, so) => dung(await call(HDV, "POST", `/api/orders/${id}/payments`, { soTien: so, hinhThuc: "CASH", nguoiThu: "toi" }), 201, "hướng dẫn viên thu");
const khoanThu = (id) => env.sql(`SELECT id FROM bil_payment_receipt WHERE order_id = '${id}' ORDER BY rowid DESC LIMIT 1`)[0].id;

try {
  BEN = party(DT); PTY_HDV = party(HDV); // đọc trước: gọi wrangler lúc máy chủ đang ghi có thể gặp cơ sở dữ liệu bị khoá
  dung(await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma: "TD101", canXacNhan: false }), 200, "tắt cờ cần xác nhận");
  const ct = env.sql("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id;
  dung(await call(CHU, "PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null }), 200, "tài khoản nhận tiền");
  env.sql("UPDATE catalog_item SET price_adult = 525000 WHERE code = 'TD101'");
  dung(await call(CHU, "POST", "/api/tra-luc-checkin/dich-vu", { targetKind: "SERVICE", targetCode: "TD101", allowed: true }), 200, "bật check-in");
  dung(await call(CHU, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "RATE", tyLeBp: 500, tuNgay: vnDate(0) }), 201, "mức 5%");
  dung(await call(CHU, "POST", "/api/moc-so-luong-a", { ngay: vnDate(0), tuLucDaDoc: null }), 200, "đặt mốc trên D1 tạm");

  const ds = {};
  for (const h of ["390", "1280"]) {
    const thuHo = await don({ traLucCheckin: true, declaredDeposit: 500000, nhoThuHo: 550000 });
    await ghiNop(thuHo); await xacNhanNop(thuHo);
    const matSau = await don();
    await ghiNop(matSau); await xacNhanNop(matSau); await hdvThu(matSau, 1050000);
    const nopSau = await don({ declaredDeposit: 500000 });
    await ghiNop(nopSau); await hdvThu(nopSau, 1050000);
    dung(await call(KT, "POST", `/api/ledger/counterparty-receipts/${khoanThu(nopSau)}/confirm`, { vuotDaXem: 52500 }), 200, "xác nhận tiền mặt");
    // Khách trả dư ở Tour Đảo sau khi bớt khách; và Công ty hoàn cho khách lúc tiền mặt còn chờ Kế toán.
    const du = await don();
    dung(await call(KT, "POST", `/api/orders/${du}/payments`, { soTien: 1050000, hinhThuc: "CASH", nguoiThu: "cong_ty" }), 201, "Công ty thu");
    const dvId = env.sql(`SELECT id FROM order_service WHERE order_id = '${du}'`)[0].id;
    dung(await call(CHU, "POST", `/api/orders/${du}/money-edit`, { lyDo: "KHAC", services: [{ id: dvId, pax: { adult: 1, child: 0, senior: 0, infant: 0 } }] }), 200, "bớt khách");
    const hoanSom = await don(); await hdvThu(hoanSom, 200000);
    dung(await call(KT, "POST", "/api/ledger/refunds", { orderId: hoanSom, soTien: 200000, hinhThuc: "CASH", nguoiTra: "cong_ty" }), 201, "hoàn lúc còn chờ");
    ds[h] = { thuHo, matSau, nopSau, du, hoanSom };
  }

  for (const [khung, h] of [[MOB, "390"], [RONG, "1280"]]) {
    await b.step(`${h}-1`, `Kế toán, đơn còn phải thu hộ 550.000 ₫: trang đơn nói rõ, nút chốt tắt${axeNote()}`, async () => {
      const p = await moDon(KT, ds[h].thuHo, khung);
      assert.match(await chuTrang(p), /Còn 550\.000 ₫ tiền mặt phải thu hộ của khách — chờ hướng dẫn viên thu, hoặc người lập đơn sửa số nhờ thu hộ/);
      assert.equal(await p.ev("document.querySelector('[data-action=\"da-giao\"]').disabled"), true);
      await chup(p, `01-con-thu-ho-${h}`, khung); await axe(p, `còn thu hộ ${h}`); await xong(p, "còn thu hộ");
      p.close();
    });
    await b.step(`${h}-2`, "Kế toán xác nhận tiền mặt khi đối tác đã nộp đủ: câu hỏi lại nói số vượt 1.050.000 ₫", async () => {
      const p = await moDon(KT, ds[h].matSau, khung);
      await bam(p, '[data-action="nhan-vien-da-thu"]'); await sleep(300);
      const cau = await p.ev(txt('[data-khoi="xac-nhan-nhan-vien-da-thu"]'));
      assert.match(cau, /tiền mặt\? Đối tác đã hết nợ nên xác nhận xong Tour Đảo nợ lại đối tác 1\.050\.000 ₫\. Nam Hướng Dẫn giữ tiền tới khi nộp về Công ty\./);
      await chup(p, `02-tien-mat-vuot-${h}`, khung); await xong(p, "tiền mặt vượt");
      p.close();
    });
    await b.step(`${h}-3`, `khoản nộp vượt: nói số vượt trước khi bấm, xác nhận được; chốt; Công ty trả ⇒ dòng «Tour Đảo đã trả lại đối tác»; Hoàn thành${axeNote()}`, async () => {
      const id = ds[h].nopSau;
      let p = await moDon(KT, id, khung);
      assert.match(await chuTrang(p), /Còn khoản đối tác nộp 997\.500 ₫ đang chờ Kế toán — Kế toán xác nhận hoặc từ chối khoản đó trước\./);
      assert.equal(await p.ev("document.querySelector('[data-action=\"da-giao\"]').disabled"), true, "còn khoản nộp chờ thì nút chốt tắt");
      assert.match(await p.ev(txt('[data-khoi="no-doi-tac"]')), /^Tour Đảo nợ lại đối tác 52\.500 ₫$/);
      await chup(p, `03a-nop-cho-${h}`, khung);
      await moPhieu(p);
      await bam(p, '[data-action="xac-nhan-nop"]'); await sleep(300);
      assert.match(await p.ev(txt('[data-khoi="nop-vuot"]')), /^Tour Đảo đang nợ lại đối tác 52\.500 ₫\. Xác nhận khoản này thì nợ thêm 997\.500 ₫, tổng cộng nợ lại 1\.050\.000 ₫;/);
      await chup(p, `03-nop-vuot-${h}`, khung); await axe(p, `khoản nộp vượt ${h}`); await xong(p, "khoản nộp vượt");
      const o = await p.ev("[...document.querySelectorAll('[data-khoi=\"xac-nhan-nop\"] input')].map((x) => x.id || x.name)");
      assert.equal(o.length, 2, JSON.stringify(o));
      await p.ev("(() => { const [a, c] = document.querySelectorAll('[data-khoi=\"xac-nhan-nop\"] input'); a.id ||= 'o-ma'; c.id ||= 'o-so'; })()");
      const [oMa, oSo] = await p.ev("[...document.querySelectorAll('[data-khoi=\"xac-nhan-nop\"] input')].map((x) => '#' + CSS.escape(x.id))");
      await p.ev(typeInto(oMa, `MAVUOT${h}`)); await p.ev(typeInto(oSo, "997500"));
      await bam(p, '[data-action="xac-nhan-nop-chac"]');
      await p.waitFor("document.querySelector('[data-khoan-nop]')?.dataset.trangThai === 'CONFIRMED'", "đã xác nhận khoản nộp", 10000);
      p.close();
      p = await moDon(KT, id, khung);
      await bam(p, '[data-action="da-giao"]');
      const cau = await chot(p, "Xác nhận đối tác đã trả đủ");
      assert.doesNotMatch(cau, /Máy sẽ ghi/, "không còn câu máy ghi tiền khách");
      await p.waitFor("document.querySelector('main').innerText.includes('Đối tác đã trả đủ. Đơn đã khoá.')", "đã chốt", 10000);
      p.close();
      dung(await call(KT, "POST", "/api/ledger/settlements", { chieu: "tra", partyId: BEN, phanBo: [{ orderId: id, soTien: 1050000 }] }), 201, "Công ty trả");
      dung(await call(KT, "POST", "/api/ledger/settlements", { chieu: "nop", partyId: PTY_HDV, phanBo: [{ orderId: id, soTien: 1050000 }] }), 201, "hướng dẫn viên nộp");
      p = await moDon(KT, id, khung);
      await moPhieu(p);
      // ADR-0295 Đ-D2 (27/12/2026): phiếu luôn có sẵn dòng lớn «Số cần chuyển» (`[data-so="can-chuyen"]`), ẨN khi không có mã QR ⇒ chỉ đọc các dòng đang hiện, và khẳng định dòng đó ẩn
      // (đơn hết nợ, không có mã); không có mã thì mục gập «Xem chi tiết công nợ» MỞ sẵn và hộp giữ tên phiếu.
      assert.deepEqual(await p.ev("[...document.querySelectorAll('[data-khoi=\"phieu-cong-no\"] [data-so=\"can-chuyen\"]')].map((x) => [x.hidden, x.textContent])"), [[true, ""]], "hết nợ: không có số cần chuyển");
      assert.equal(await p.ev("(() => { const n = document.querySelector('.sheet [aria-controls][aria-expanded]'); const k = document.querySelector('.sheet [data-khoi=\"phieu-chi-tiet\"]'); return (n ? n.getAttribute('aria-expanded') + '/' + n.innerText.trim() : 'không có nút gập') + '|' + (!!k && k.getClientRects().length > 0) + '|' + (document.querySelector('.sheet .sheet-title')?.textContent ?? '').trim(); })()"), "true/Xem chi tiết công nợ|true|Phiếu công nợ với Tour Đảo");
      const so = await p.ev("Object.fromEntries([...document.querySelectorAll('[data-khoi=\"phieu-cong-no\"] [data-so]')].filter((x) => x.getClientRects().length > 0).map((x) => [x.dataset.so, x.textContent.replace(/\\s+/g, ' ').trim()]))");
      assert.deepEqual(so, { tong: "Tổng công nợ: 997.500 ₫", "da-thu": "Đã thu: 2.047.500 ₫", "da-tra-lai": "Tour Đảo đã trả lại đối tác: 1.050.000 ₫", "con-lai": "Công nợ còn lại: 0 ₫" });
      await chup(p, `04-phieu-sau-chot-${h}`, khung); await axe(p, `phiếu sau chốt ${h}`); await xong(p, "phiếu sau chốt");
      p.close();
      p = await moDon(KT, id, khung);
      assert.equal(await p.ev("document.querySelector('[data-action=\"hoan-thanh\"]').disabled"), false, "Hoàn thành bấm được dù sổ không có tiền khách trả đối tác");
      await bam(p, '[data-action="hoan-thanh"]');
      await chot(p, "Hoàn thành đơn (đóng sổ)");
      await p.waitFor("document.querySelector('main').innerText.includes('Đơn đã Hoàn thành.')", "đã Hoàn thành", 10000);
      await xong(p, "Hoàn thành");
      p.close();
    });
    await b.step(`${h}-4`, `khách trả dư: số nợ lại đối tác nói rõ đã gồm phần hoàn khách; hoàn xong đúng số đã nói; Phiếu cùng tên${axeNote()}`, async () => {
      let p = await moDon(KT, ds[h].du, khung);
      const cau = () => p.ev(`[document.querySelector('[data-khoi="no-doi-tac"]'), document.querySelector('[data-khoi="sau-hoan-khach"]')].map((x) => x?.innerText.replace(/\\s+/g, ' ').trim() ?? null)`);
      assert.deepEqual(await cau(), ["Tour Đảo nợ lại đối tác 551.250 ₫", "Số này gồm cả 525.000 ₫ phải hoàn cho khách. Hoàn cho khách xong thì Tour Đảo còn nợ lại đối tác 26.250 ₫."]);
      await bam(p, '[data-action="ghi-hoan"]'); await sleep(300);
      const khe = await p.ev(`(() => { const f = document.querySelector('[data-khoi="xac-nhan-ghi-hoan"]'); return f.querySelector('.handler-actions').getBoundingClientRect().top - f.querySelector('.grid').getBoundingClientRect().bottom; })()`);
      assert.ok(khe >= 8, `nút cách ô ${khe}`);
      await chup(p, `05-tra-du-${h}`, khung); await axe(p, `trả dư ${h}`); await xong(p, "trả dư");
      await p.ev("document.querySelector('[data-khoi=\"xac-nhan-ghi-hoan\"]').requestSubmit()");
      await p.waitFor(`document.querySelector('[data-khoi="no-doi-tac"]')?.innerText.includes('26.250')`, "số sau khi hoàn", 8000);
      assert.deepEqual(await cau(), ["Tour Đảo nợ lại đối tác 26.250 ₫", null]);
      await moPhieu(p);
      assert.equal(await p.ev(txt('[data-khoi="phieu-cong-no"] [data-so="con-lai"]')), "Tour Đảo nợ lại đối tác: 26.250 ₫");
      p.close();
    });
    await b.step(`${h}-5`, `hoàn cho khách lúc tiền mặt còn chờ: Phiếu không hiện «Đã thu» âm, có dòng riêng, tổng cộng khớp${axeNote()}`, async () => {
      const p = await moDon(KT, ds[h].hoanSom, khung);
      await moPhieu(p);
      const so = await p.ev("Object.fromEntries([...document.querySelectorAll('[data-khoi=\"phieu-cong-no\"] [data-so]')].map((x) => [x.dataset.so, x.textContent.replace(/\\s+/g, ' ').trim()]))");
      assert.deepEqual([so.tong, so["da-thu"], so["hoan-qua-da-thu"], so["con-lai"]], ["Tổng công nợ: 997.500 ₫", "Đã thu: 0 ₫", "Tour Đảo hoàn cho khách nhiều hơn đã thu: 200.000 ₫", "Công nợ còn lại: 1.197.500 ₫"]);
      await chupKhung(p, `06-phieu-hoan-som-${h}`); await axe(p, `phiếu hoàn sớm ${h}`);
      p.close();
    });
  }
} finally {
  await env.stop();
}
b.xong();
