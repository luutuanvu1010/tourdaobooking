// Kịch bản Chrome ADR-0283 Đ1, ADR-0284 Đ4–Đ8, ADR-0287 (lát L4b) — đơn của đối tác theo cách ghi sổ mới. D1 tạm + wrangler dev + Chrome headless; không chạm production, không cần mạng ngoài.
// Hai khổ 390 và 1280. Mốc CHỈ đặt trên D1 tạm của lượt chạy. SĐT, tên là GIẢ. Số lấy từ ví dụ 1–5 của ADR-0284 (2 người lớn × 525.000 ₫ = 1.050.000 ₫; giá đại lý 997.500 ₫).
//   0. Trước mốc: form và trang đơn như cũ; màn đặt mốc báo chưa đặt; chỉ Quản trị hệ thống xem được; chọn ngày cũ bị chặn; đặt hôm nay.
//   1. Form (Bán hàng, Đối tác): ô khách đã trả, ô nhờ thu hộ điền sẵn, bỏ chọn ⇒ về 0 và báo, chọn lại ⇒ điền lại, sửa tay thì giữ.
//   2. Trang đơn: người lập sửa hai số; đối tác xem, không nhập khoản thu, thấy lịch sử; hướng dẫn viên một dòng cần thu; Kế toán xác nhận, huỷ; vượt tổng; đơn huỷ; đơn có phần quầy; đổi đối tác.
// Chạy từ GỐC kho, sau `npm run build:web`:
//   AXE_JS="$PWD/node_modules/axe-core/axe.min.js" CHROME_BIN="$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh" OUT=<thư mục ảnh NGOÀI kho> node docs/evidence/2026-12-25-adr-0284/kich-ban/hai-luong-tien-smoke.mjs
process.env.OUT ??= "/tmp/hai-luong-tien";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
const { CHU, MOB, OUT, AXE, assert, axeNote, boDem, click, dungMoiTruong, fetchTrang, noCode, noOverflowX, shown, sleep, txt, typeInto, vnDate } = await import("../../2026-11-24-khung-goc-dot-b/kich-ban/dp-lib.mjs");

const RONG = { width: 1280, height: 860, mobile: false };
const CHU2 = { name: "Chủ Đặt Mốc", phone: "0900000840", pin: "246840", permissions: ["SUPER_ADMIN"] };
const QT = { name: "Quản Trị Thử", phone: "0900000846", pin: "246846", permissions: ["ADMIN"] };
const BH = { name: "Bán Hàng Hai Luồng", phone: "0900000841", pin: "246841", permissions: ["SALES"] };
const DT = { name: "Đối Tác Hai Luồng", phone: "0900000842", pin: "246842", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const DT2 = { name: "Đối Tác Thứ Hai", phone: "0900000843", pin: "246843", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const HDV = { name: "Nam Hướng Dẫn", phone: "0900000844", pin: "246844", permissions: ["FIELD"] };
const KT = { name: "Lan Kế Toán", phone: "0900000845", pin: "246845", permissions: ["ACCOUNTING"] };
const { env } = await dungMoiTruong([CHU, CHU2, QT, BH, DT, DT2, HDV, KT]);
/** Gọi API; phiên cũ bị trang của cùng tài khoản đá (một phiên mỗi tài khoản) thì đăng nhập lại một lần. */
const phien = new Map();
// Đọc D1 tạm lúc wrangler dev đang ghi thỉnh thoảng bị «database is locked»: câu CHỈ ĐỌC thì thử lại vài lần, câu ghi thì không.
const sqlGoc = env.sql;
env.sql = (cau) => { for (let i = 0; ; i++) { try { return sqlGoc(cau); } catch (e) { if (i >= 4 || !/^\s*(SELECT|PRAGMA)/i.test(cau)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 700); } } };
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
const b = boDem("HAI LUONG TIEN (ADR-0284)");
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
const THE = '[data-khoi="thanh-toan"]';
/** Vùng chạm từ 44 và ô gõ 16px, tính trên thứ đang hiện trong `goc`. */
const doTay = async (p, goc) => {
  const r = await p.ev(`(() => { const g = document.querySelector(${JSON.stringify(goc)}); const hien = (e) => e.getClientRects().length > 0; return { thap: [...g.querySelectorAll('button, input:not([type=radio]):not([type=checkbox]), select')].filter(hien).filter((e) => (e.closest('.o-noi') ?? e).getBoundingClientRect().height < 43.5).map((e) => e.outerHTML.slice(0, 120)), nho: [...g.querySelectorAll('input:not([type=radio]):not([type=checkbox]), select')].filter(hien).filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => e.outerHTML.slice(0, 120)) }; })()`);
  assert.deepEqual(r, { thap: [], nho: [] }, `${goc}: nút, ô thấp hơn 44 hoặc chữ ô nhỏ hơn 16`);
};
/** Phần tử thật sự nhìn thấy: điểm giữa của nó không bị thứ khác che. */
const thayDuoc = (sel) => `(() => { const o = document.querySelector(${JSON.stringify(sel)}); if (!o) return false; o.scrollIntoView({ block: 'center' }); const r = o.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === o || o.contains(t) || t.contains(o)); })()`;
/** Trong tầm nhìn THẬT, không cuộn hộ: trọn phần tử nằm trong khung nhìn, và mép trên, giữa, mép dưới đều không bị thứ khác (thanh dính, bảng trượt) che. */
const trongTam = (sel) => `(() => { const o = document.querySelector(${JSON.stringify(sel)}); if (!o || o.getClientRects().length === 0) return 'không hiện'; const r = o.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) return 'ngoài khung nhìn: ' + Math.round(r.top) + '..' + Math.round(r.bottom) + ' / ' + innerHeight; for (const y of [r.top + 3, (r.top + r.bottom) / 2, r.bottom - 3]) { const t = document.elementFromPoint(r.left + r.width / 2, y); if (!t || !(t === o || o.contains(t))) return 'bị che ở ' + Math.round(y) + ' bởi ' + (t ? t.tagName + '.' + t.className : 'không gì'); } return ''; })()`;
const thayNgay = async (p, sel, viec) => { await sleep(150); assert.equal(await p.ev(trongTam(sel)), "", `${viec}: ${sel} phải thấy ngay, không cuộn`); };
const xong = async (p, ten) => { assert.equal(await p.ev(noCode), "", `${ten}: lộ mã`); assert.equal(await p.ev(noOverflowX), true, `${ten}: tràn ngang`); };
const moDon = async (a, id, khung) => { const p = await env.as(a, `/order?id=${id}`, khung); await p.waitFor(`!!document.querySelector('${THE}')`, "trang đơn", 20000); await sleep(500); return p; };
const ghiThu = async (p, so) => {
  await bam(p, '[data-action="ghi-lan-thu"]');
  await p.waitFor("!!document.querySelector('#lan-thu-so-tien')", "form khoản thu", 5000);
  if (so !== null) await p.ev(typeInto("#lan-thu-so-tien", String(so)));
};
const moc = (id) => env.sql(`SELECT updated_at AS u FROM orders WHERE id = '${id}'`)[0].u;
const haiSo = (id) => { const r = env.sql(`SELECT declared_deposit AS k, collect_on_behalf_amount AS x FROM orders WHERE id = '${id}'`)[0]; return [Number(r.k), Number(r.x)]; };

const dv = (ma = "TD101") => ({ kind: "catalog", catalogCode: ma, pickupChoice: "KHONG_DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: ma === "TD101" ? 525000 : 500000 }, departDate: vnDate(3), legs: [] });
let BEN; let BEN2; let NCC; let VE;
let stt = 0;
const lap = async (a, them = {}, dichVu = [dv()]) => {
  const ten = `Khách Thử ${String.fromCharCode(65 + (stt % 26))}${++stt}`;
  return dung(await call(a, "POST", "/api/orders", { customerName: ten, customerPhone: `09032610${String(stt).padStart(2, "0")}`, customerEmail: "", customerNote: "", discount: 0, paymentNote: "", paymentTerm: "PREPAID", ...(a === DT ? {} : { bookerPartyId: BEN }), services: dichVu, ...them }), 201, `lập ${ten}`).json.order.id;
};
const HDV_ID = () => env.sql(`SELECT id FROM staff WHERE phone = '${HDV.phone}'`)[0].id;
const donBH = async (them, dichVu, coHdv = true) => {
  const id = await lap(BH, them, dichVu);
  dung(await call(BH, "POST", `/api/orders/${id}/status`, { status: "confirmed" }), 200, "xác nhận");
  if (coHdv) dung(await call(CHU, "PUT", `/api/orders/${id}/handler`, { staffId: HDV_ID() }), 200, "giao hướng dẫn viên");
  return id;
};

try {
  BEN = party(DT); BEN2 = party(DT2); NCC = randomUUID();
  dung(await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma: "TD101", canXacNhan: false }), 200, "tắt cờ cần xác nhận");
  const ct = env.sql("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id;
  dung(await call(CHU, "PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null }), 200, "tài khoản nhận tiền");
  const AT = "2026-01-01T00:00:00.000Z";
  const TD102 = env.sql("SELECT code FROM catalog_item WHERE code <> 'TD101' AND unit = 'perPax' AND price_adult IS NOT NULL ORDER BY code LIMIT 1")[0].code;
  env.sql("UPDATE catalog_item SET price_adult = 525000 WHERE code = 'TD101'");
  env.sql(`UPDATE catalog_item SET price_adult = 500000 WHERE code = '${TD102}'`);
  dung(await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma: TD102, canXacNhan: false }), 200, "tắt cờ cần xác nhận");
  for (const ma of ["TD101", TD102]) dung(await call(CHU, "POST", "/api/tra-luc-checkin/dich-vu", { targetKind: "SERVICE", targetCode: ma, allowed: true }), 200, `check-in ${ma}`);
  // Dịch vụ có vé Tour Đảo cho bước quét vé (khuôn src/so-luong-a-tien-mat-cho-xac-nhan.test.ts); kho 4 vé.
  const cot = env.sql("PRAGMA table_info(catalog_item)").map((c) => c.name);
  VE = "TD901"; // danh mục mẫu chỉ có hai dịch vụ tính theo khách: chép TD101 thành dịch vụ riêng, để vé không dính vào đơn của các bước khác
  env.sql(`INSERT INTO catalog_item (${cot.join(", ")}) SELECT ${cot.map((c) => (c === "code" ? `'${VE}'` : c === "name" ? "'Tour có vé thử'" : c)).join(", ")} FROM catalog_item WHERE code = 'TD101'`);
  env.sql(`UPDATE catalog_item SET price_adult = 525000 WHERE code = '${VE}'`);
  dung(await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma: VE, canXacNhan: false }), 200, "tắt cờ cần xác nhận");
  dung(await call(CHU, "POST", "/api/tra-luc-checkin/dich-vu", { targetKind: "SERVICE", targetCode: VE, allowed: true }), 200, "check-in dịch vụ có vé");
  env.sql(`INSERT INTO ctl_service_ticket_source (id, code, source, valid_from_at, created_at, updated_at) VALUES ('ng', '${VE}', 'TOUR_DAO', '${AT}', '${AT}', '${AT}')`);
  env.sql(`INSERT INTO ctl_service_ticket_flag (id, scope, code, has_ticket, valid_from_at, created_at, updated_at) VALUES ('co-ve', 'SERVICE', '${VE}', 1, '${AT}', '${AT}', '${AT}')`);
  const lo = dung(await call(CHU, "POST", "/api/ve/lo", { catalogCode: VE, nhomKhach: "ADULT", tenSanPham: "Tour mẫu", nguon: "TOUR_DAO", soVeDuKien: 4 }), 201, "lô vé").json;
  const png = (n) => { const u = new Uint8Array(40); u.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 0, 0, n, n]); return Buffer.from(u).toString("base64"); };
  dung(await call(CHU, "POST", `/api/ve/lo/${lo.loId}/ve`, { ve: ["A", "B", "C", "D"].map((c, i) => ({ noiDung: png(i + 1), maVe: `TD1.${c.repeat(26)}`, tuNgay: vnDate(-1), denNgay: vnDate(30), soSeri: lo.soSeri[i] })) }), 200, "nạp vé");
  dung(await call(CHU, "POST", `/api/ve/lo/${lo.loId}/xac-nhan`, {}), 200, "lô vào kho");
  env.sql(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('${NCC}', 'ORGANIZATION', 'Quầy Tắm Bùn Thử', 1, '${AT}', '${AT}')`);
  env.sql(`INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES ('${NCC}', '${AT}', '${AT}')`);
  env.sql(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('${randomUUID()}', '${NCC}', 'SUPPLIER', '2026-01-01', '${AT}', '${AT}')`);
  dung(await call(CHU, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "RATE", tyLeBp: 500, tuNgay: vnDate(0) }), 201, "mức 5%");
  dung(await call(CHU, "POST", "/api/pricing/cung-ung", { phamVi: "SERVICE", catalogCode: TD102, nguoiBanPartyId: NCC, tyLeMuaBp: 8000, tuNgay: vnDate(0) }), 201, "quầy bán");

  // ---- 0. Trước mốc ----
  const cu = await donBH({ traLucCheckin: true });
  const nhapCu = await lap(BH, { traLucCheckin: true });
  const nhapTruoc = { 390: await lap(BH, { traLucCheckin: true, nhoThuHo: 0 }), 1280: await lap(BH, { traLucCheckin: true, nhoThuHo: 0 }) };
  await b.step("0a", "trước mốc: form chọn «Trả lúc check-in» không có ô nhờ thu hộ, ô khách thanh toán trước ẩn như cũ", async () => {
    const p = await env.as(BH, `/order-form?id=${nhapCu}`, RONG);
    await p.waitFor("document.querySelector('input[name=paymentTerm][value=TRA_LUC_CHECKIN]')?.checked === true", "nháp nạp hình thức", 20000);
    await sleep(1500);
    assert.deepEqual([await p.ev(shown("#nhoThuHo")), await p.ev(shown("#declaredDeposit")), await p.ev(shown("#thu-ho-bao"))], [false, false, false]);
    p.close();
  });
  await b.step("0b", "Quản trị (không phải Quản trị hệ thống) không vào được màn đặt mốc", async () => {
    const p = await env.as(QT, "/cai-dat-lap-don", RONG);
    await p.waitFor(shown("#error"), "câu từ chối", 15000);
    assert.match(await p.ev(txt("#error")), /chỉ Quản trị hệ thống/);
    assert.equal(await p.ev(shown("#moc-so-cai-dat")), false);
    assert.equal((await fetchTrang(p, "GET", "/api/moc-so-luong-a")).status, 403);
    p.close();
  });
  for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
    await b.step(`0c-${hau}`, `màn đặt mốc: ${hau === "390" ? "chưa đặt ngày thấy ngay, có câu không lùi ngày; ngày hôm qua bị chặn; đặt hôm nay" : "đang áp dụng; dừng rồi đặt lại"}${axeNote()}`, async () => {
      const p = await env.as(CHU2, "/cai-dat-lap-don", khung);
      await p.waitFor(shown("#moc-so-cai-dat"), "khối đặt mốc", 20000);
      const tt = () => p.ev(txt("#moc-so-trang-thai"));
      const chot = async (ten) => { await p.waitFor(`[...document.querySelectorAll('.sheet-foot button')].some((x) => x.textContent === ${JSON.stringify(ten)})`, `hộp hỏi ${ten}`, 5000); await sleep(350); await chupKhung(p, `00-moc-hoi-${ten === "Đặt ngày bắt đầu" ? "dat" : "dung"}-${hau}`); await p.ev(`[...document.querySelectorAll('.sheet-foot button')].find((x) => x.textContent === ${JSON.stringify(ten)}).click()`); };
      if (hau === "390") {
        assert.equal(await tt(), "Chưa đặt ngày Mọi đơn vẫn ghi sổ theo cách cũ.");
        assert.match(await p.ev(txt("#moc-so-canh-bao")), /^Không lùi ngày được/);
        await thayNgay(p, "#moc-so-canh-bao", "mở trang");
        assert.deepEqual(await p.ev("['#moc-so-dat', '#moc-so-ngay'].map((x) => document.querySelector(x).disabled)"), [false, false], "L9: nút và ô ngày đã mở khoá");
        assert.equal(await p.ev(shown("#moc-so-dung")), false);
        assert.equal(await p.ev("document.querySelector('#moc-so-cai-dat').getBoundingClientRect().top < innerHeight"), true, "thấy ngay khi mở trang, không phải cuộn");
        await chup(p, `00-moc-chua-dat-${hau}`, khung);
        await axe(p, "đặt mốc");
        await bam(p, "#moc-so-dat");
        assert.equal(await p.ev(txt("#moc-so-cai-dat [role=alert]")), "Chọn ngày bắt đầu.");
        await p.ev(typeInto("#moc-so-ngay", vnDate(-1)));
        await bam(p, "#moc-so-dat");
        assert.equal(await p.ev(txt("#moc-so-cai-dat [role=alert]")), "Ngày bắt đầu phải là hôm nay hoặc ngày sau.");
        assert.equal((await fetchTrang(p, "POST", "/api/moc-so-luong-a", { ngay: vnDate(-1), tuLucDaDoc: null })).status, 400, "máy chủ cũng chặn");
      } else {
        assert.match(await tt(), /^Đang áp dụng Áp dụng từ/);
        // Đặt ngày xa hơn lúc đang áp dụng: hộp hỏi nói rõ đơn quay về cách cũ; bấm «Giữ nguyên» thì không đổi gì.
        await p.ev(typeInto("#moc-so-ngay", vnDate(5)));
        await bam(p, "#moc-so-dat");
        await p.waitFor("!!document.querySelector('.sheet-foot button')", "hộp hỏi ngày xa hơn", 5000);
        assert.match(await p.ev(txt(".sheet-body")), /đơn xác nhận từ bây giờ tới trước .* ghi sổ theo cách cũ; từ .* lại theo cách mới/);
        await chupKhung(p, `00-moc-hoi-ngay-xa-${hau}`);
        await p.ev("[...document.querySelectorAll('.sheet-foot button')].find((x) => x.textContent === 'Giữ nguyên').click()");
        await sleep(500);
        assert.match(await tt(), /^Đang áp dụng/);
        await bam(p, "#moc-so-dung");
        await chot("Dừng cách ghi sổ mới");
        await p.waitFor(`${txt("#moc-so-trang-thai")}?.startsWith('Chưa đặt ngày')`, "đã dừng", 8000);
      }
      await p.ev(typeInto("#moc-so-ngay", vnDate(0)));
      await bam(p, "#moc-so-dat");
      await chot("Đặt ngày bắt đầu");
      await p.waitFor(`${txt("#moc-so-trang-thai")}?.startsWith('Đang áp dụng')`, "đang áp dụng", 8000);
      await doTay(p, "#moc-so-cai-dat");
      await xong(p, "đặt mốc");
      await chup(p, `00-moc-da-dat-${hau}`, khung);
      p.close();
    });
  }

  // ---- Dữ liệu sau mốc (lập hết qua API TRƯỚC khi mở trang của Bán hàng, Đối tác: một phiên mỗi tài khoản) ----
  const don = {};
  for (const h of ["390", "1280"]) {
    don[h] = {
      nhap: await lap(BH, { declaredDeposit: 0 }),
      vd1: await donBH({ declaredDeposit: 500000 }, undefined, false),
      vd3: await donBH({ traLucCheckin: true, declaredDeposit: 500000, nhoThuHo: 550000 }),
      vuot: await donBH({ traLucCheckin: true, declaredDeposit: 500000, nhoThuHo: 550000 }),
      huy: await donBH({ traLucCheckin: true, declaredDeposit: 500000, nhoThuHo: 550000 }),
      quay: await donBH({ traLucCheckin: true, declaredDeposit: 500000, nhoThuHo: 525000 }, [dv(), dv(TD102)]),
      doi: await donBH({ traLucCheckin: true, declaredDeposit: 500000, nhoThuHo: 550000 }, undefined, false),
      khongNho: await donBH({}),
    };
    const id = await lap(DT, { traLucCheckin: true, declaredDeposit: 500000, nhoThuHo: 550000 });
    dung(await call(DT, "POST", `/api/orders/${id}/gui-don`, {}), 200, "đối tác gửi đơn");
    don[h].cuaDt = id;
  }

  for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
    const d = don[hau];
    const CK = "document.querySelector('input[name=paymentTerm][value=TRA_LUC_CHECKIN]')";
    const X = "document.querySelector('#nhoThuHo').value";
    const doiHinhThuc = (p, v) => p.ev(`document.querySelector('input[name=paymentTerm][value=${v}]').click()`);
    /** Như người thật: đưa lựa chọn vào tầm nhìn (mép dưới phần thấy được) rồi bấm; sau đó KHÔNG cuộn. */
    const bamHinhThuc = async (p, v) => { await p.ev(`(() => { const o = document.querySelector('input[name=paymentTerm][value=${v}]').closest('label'); o.scrollIntoView({ block: 'end' }); const day = Math.min(innerHeight, ...[...document.querySelectorAll('#thanh-nut, #thanh-day')].filter((t) => t.getClientRects().length).map((t) => t.getBoundingClientRect().top)); scrollBy(0, Math.max(0, o.getBoundingClientRect().bottom - day)); return true; })()`); await sleep(150); await doiHinhThuc(p, v); };
    /** Đứng ngay sau khối lựa chọn, chỉ cách bởi thứ đang ẩn. */
    const ngayDuoi = (sel) => `(() => { let o = document.querySelector(${JSON.stringify(sel)}).previousElementSibling; while (o && o.getClientRects().length === 0) o = o.previousElementSibling; return o?.id === 'tra-sau-khoi'; })()`;
    /** Dùng chung cho Bán hàng (nháp có sẵn) và Đối tác (form mới): hai ô, điền sẵn, bỏ chọn, chọn lại, sửa tay. */
    const thuHaiO = async (p, ten) => {
      assert.equal(await p.ev(shown("#nhoThuHo")), false, "chưa chọn check-in thì không có ô");
      await p.waitFor(`${CK}.closest('label').getClientRects().length > 0`, "lựa chọn check-in", 10000);
      await bamHinhThuc(p, "TRA_LUC_CHECKIN");
      await p.waitFor(`${shown("#nhoThuHo")} && ${X} === '1.050.000'`, "điền sẵn cả phần Tour Đảo", 8000);
      await thayNgay(p, "#thu-ho-o", `${ten}: chọn check-in`);
      assert.equal(await p.ev(ngayDuoi("#thu-ho-o")), true, "ô nằm ngay dưới lựa chọn hình thức");
      await chupKhung(p, `01-form-${ten}-vua-chon-${hau}`);
      assert.equal(await p.ev(shown("#declaredDeposit")), true, "ô khách đã trả không ẩn");
      await p.ev(typeInto("#declaredDeposit", "500000"));
      await p.waitFor(`${X} === '550.000'`, "khách đã trả 500.000 ⇒ điền lại 550.000", 8000);
      await chup(p, `01-form-${ten}-${hau}`, khung);
      assert.equal(await p.ev(thayDuoc("#nhoThuHo")), true, "ô nhìn thấy được, không bị che");
      for (const g of ["#pay-card", "#hinh-thuc-cho"]) if (await p.ev(shown(g))) await doTay(p, g);
      await axe(p, `form ${ten} ${hau}`);
      await bamHinhThuc(p, "PREPAID");
      assert.deepEqual([await p.ev(shown("#nhoThuHo")), (await p.ev(txt("#thu-ho-bao"))).replace(/\s+/g, " "), await p.ev(shown("#thu-ho-bao"))], [false, "Bạn đã bỏ «Trả lúc check-in» nên Tour Đảo không thu hộ nữa (số về 0 ₫).", true]);
      await thayNgay(p, "#thu-ho-bao", `${ten}: bỏ chọn`);
      assert.equal(await p.ev(ngayDuoi("#thu-ho-bao")), true, "câu báo nằm ngay dưới lựa chọn hình thức");
      await chupKhung(p, `01b-form-${ten}-vua-bo-${hau}`);
      await chup(p, `01b-form-bo-checkin-${ten}-${hau}`, khung);
      await doiHinhThuc(p, "TRA_LUC_CHECKIN");
      await p.waitFor(`${shown("#nhoThuHo")} && ${X} === '550.000'`, "chọn lại ⇒ điền sẵn lại", 8000);
      assert.equal(await p.ev(shown("#thu-ho-bao")), false, "câu báo cũ biến mất");
      await p.ev(typeInto("#nhoThuHo", "400000"));
      await p.ev(typeInto("#declaredDeposit", "450000"));
      await sleep(1500);
      assert.equal(await p.ev(X), "400.000", "đã sửa tay thì không điền đè");
      await xong(p, `form ${ten}`);
    };
    await b.step(`${hau}-1z`, "nháp «Trả lúc check-in» soạn trước ngày bắt đầu: bấm Xác nhận bị chặn, câu nói phải xem số; mở form thì đã điền sẵn 1.050.000; lưu rồi xác nhận được", async () => {
      const id = nhapTruoc[hau];
      const p = await env.as(BH, `/order?id=${id}`, khung);
      await p.waitFor(`!!document.querySelector('${THE}')`, "trang nháp", 20000);
      const r = await fetchTrang(p, "POST", `/api/orders/${id}/status`, { status: "confirmed" });
      assert.deepEqual([r.status, r.json.error.code], [409, "thu_ho_chua_xem"]);
      const nut = "[...document.querySelectorAll('button')].find((x) => x.getClientRects().length > 0 && /^Xác nhận đơn/.test(x.textContent))";
      assert.equal(await p.ev(`!!(${nut})`), true, "nút Xác nhận đơn");
      await p.ev(`${nut}.click()`);
      await sleep(600);
      await p.ev("[...document.querySelectorAll('.sheet-foot button')].filter((x) => /Xác nhận/.test(x.textContent)).at(-1)?.click()");
      await p.waitFor("document.querySelector('#error')?.innerText.includes('chưa có ai xem số nhờ thu hộ')", "câu báo trên trang", 8000);
      assert.ok(!(await p.ev("document.querySelector('#error').innerText")).includes("Tải lại đơn"));
      await chupKhung(p, `00-nhap-truoc-moc-${hau}`);
      p.close();
      const q = await env.as(BH, `/order-form?id=${id}`, khung);
      // Bấm Lưu NGAY khi form vừa nạp, không cuộn, không chờ: chưa ai thấy số thì chưa lưu, trang đưa tới ô, dấu «đã xem» chưa ghi.
      await q.waitFor("document.querySelector('#customerName')?.value !== '' && document.querySelector('#sum-count')?.textContent === '1 dịch vụ' && !document.querySelector('#save').disabled", "nạp nháp", 20000);
      await bam(q, "#save");
      await q.waitFor(`document.querySelector('#save-error')?.innerText.includes('Chưa lưu: xem số ở ô «Nhờ Tour Đảo thu hộ lúc check-in»')`, "câu bảo xem số", 15000);
      assert.equal(await q.ev(X), "1.050.000", "điền sẵn vì chưa ai xem");
      await thayNgay(q, "#nhoThuHo", "bấm Lưu ngay");
      assert.equal(await q.ev("location.pathname"), "/order-form", "chưa rời form");
      assert.deepEqual([Number(env.sql(`SELECT collect_on_behalf_reviewed AS v FROM orders WHERE id = '${id}'`)[0].v), haiSo(id)], [0, [0, 0]], "chưa ghi gì");
      await chupKhung(q, `00b-bam-luu-ngay-${hau}`);
      await axe(q, `bấm Lưu ngay ${hau}`);
      q.close();
      // Mở lại, không bấm gì: trang tự đưa tới ô, số thấy ngay.
      const q2 = await env.as(BH, `/order-form?id=${id}`, khung);
      await q2.waitFor(`${shown("#nhoThuHo")} && ${X} === '1.050.000'`, "điền sẵn", 20000);
      await sleep(1500);
      await thayNgay(q2, "#nhoThuHo", "mở nháp chưa ai xem số");
      await chupKhung(q2, `00c-mo-nhap-${hau}`);
      await bam(q2, "#save");
      await q2.waitFor("location.pathname === '/order'", "lưu xong", 15000);
      dung(await fetchTrang(q2, "POST", `/api/orders/${id}/status`, { status: "confirmed" }), 200, "xác nhận sau khi xem");
      assert.deepEqual(haiSo(id), [0, 1050000]);
      q2.close();
    });
    await b.step(`${hau}-1a`, `Bán hàng, form: hai ô, điền sẵn, bỏ chọn về 0 và báo, chọn lại điền lại; lưu đúng số${axeNote()}`, async () => {
      const p = await env.as(BH, `/order-form?id=${d.nhap}`, khung);
      await p.waitFor("document.querySelector('#customerName')?.value !== ''", "nạp nháp", 20000);
      await sleep(1200);
      await thuHaiO(p, "ban-hang");
      await bam(p, "#save");
      await p.waitFor("location.pathname === '/order'", "lưu xong", 15000);
      assert.deepEqual(haiSo(d.nhap), [450000, 400000]);
      p.close();
      const q = await env.as(BH, `/order-form?id=${d.nhap}`, khung);
      await q.waitFor(`${shown("#nhoThuHo")}`, "mở lại nháp", 20000);
      await sleep(1500);
      assert.equal(await q.ev(X), "400.000", "mở lại nháp: giữ số đã lưu, không điền đè");
      // Số 0 là lời của người lập: lưu 0, mở lại vẫn 0, bấm Lưu không bị số điền sẵn ghi đè.
      await q.ev(typeInto("#nhoThuHo", "0"));
      await bam(q, "#save");
      await q.waitFor("location.pathname === '/order'", "lưu số 0", 15000);
      assert.deepEqual(haiSo(d.nhap), [450000, 0]);
      q.close();
      const o = await env.as(BH, `/order-form?id=${d.nhap}`, khung);
      await o.waitFor(`${shown("#nhoThuHo")}`, "mở lại nháp ghi 0", 20000);
      await sleep(2000);
      assert.equal(await o.ev(X), "0", "mở lại nháp ghi 0: máy không điền 600.000");
      await o.ev("document.querySelector('#thu-ho-o').scrollIntoView({ block: 'center' })");
      await chupKhung(o, `01c-mo-lai-nhap-0-${hau}`);
      await bam(o, "#save");
      await o.waitFor("location.pathname === '/order'", "lưu lại", 15000);
      assert.deepEqual(haiSo(d.nhap), [450000, 0], "lưu lại không đổi số 0");
      o.close();
      const k = await env.as(BH, `/order-form?id=${d.nhap}`, khung);
      await k.waitFor(`${shown("#nhoThuHo")}`, "mở lần nữa", 20000);
      await doiHinhThuc(k, "PREPAID");
      await sleep(300);
      await doiHinhThuc(k, "TRA_LUC_CHECKIN");
      await k.waitFor(`${X} === '600.000'`, "bỏ chọn rồi chọn lại mới điền sẵn lại", 8000);
      await doiHinhThuc(k, "PREPAID");
      await bam(k, "#save");
      await k.waitFor("location.pathname === '/order'", "lưu lần cuối", 15000);
      assert.deepEqual(haiSo(d.nhap), [450000, 0], "bỏ check-in ⇒ lưu 0");
      k.close();
    });
    await b.step(`${hau}-1b`, `Đối tác, form MỚI: cùng hai ô; câu dưới ô đặt cọc nói số này không làm giảm nợ; gửi đơn đúng số${axeNote()}`, async () => {
      const p = await env.as(DT, "/order-form", khung);
      await p.waitFor("!!document.querySelector('#catalog-q')", "form mới", 20000);
      const ten = env.sql("SELECT name FROM catalog_item WHERE code = 'TD101'")[0].name;
      const the = `[...document.querySelectorAll('#services .svc')].find((c) => c.querySelector('.svc-name')?.textContent === ${JSON.stringify(ten)})`;
      await p.ev("document.getElementById('catalog-q').focus(); true");
      await p.ev(typeInto("#catalog-q", "TD101"));
      await p.waitFor("document.querySelectorAll('#catalog-list .catalog-pick').length === 1", "lọc TD101", 10000);
      await p.ev("document.querySelector('#catalog-list .catalog-pick').click()");
      await p.waitFor(`!!(${the})`, "thẻ dịch vụ", 8000);
      await p.ev(`(() => { const f = (${the}).querySelector('.counter-field[aria-label="Người lớn"]'); f.value = '2'; f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); (${the}).querySelector('[data-action="chon-khong-don"]')?.click(); return true; })()`);
      for (const [id, so] of [["customerName", "Khách Đối Tác Lập"], ["customerPhone", "0903261188"]]) if (await p.ev(shown(`#${id}`))) await p.ev(typeInto(`#${id}`, so));
      const ngay = "document.querySelector('input[type=date]')";
      if (await p.ev(`!!${ngay} && ${ngay}.value === ''`)) await p.ev(`(() => { const e = ${ngay}; e.value = '${vnDate(3)}'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
      await p.waitFor("document.querySelector('#dat-coc-goi-y').textContent.includes('không làm giảm số bạn nợ Tour Đảo')", "câu dưới ô đặt cọc theo cách ghi sổ mới", 8000);
      await thuHaiO(p, "doi-tac");
      await bam(p, "#save");
      await p.waitFor("location.pathname === '/order'", "gửi đơn xong", 20000);
      const id = await p.ev("new URLSearchParams(location.search).get('id')");
      assert.deepEqual(haiSo(id), [450000, 400000]);
      p.close();
    });

    await b.step(`${hau}-2a`, `người lập, đơn đã xác nhận: nhóm tiền của khách tách khỏi «Đối tác nợ Tour Đảo»; sửa 500.000 → 1.050.000; quá thì từ chối${axeNote()}`, async () => {
      const p = await moDon(BH, d.vd1, khung);
      const nhom = await p.ev(txt('[data-khoi="tien-khach"]'));
      for (const c of ["Tiền của khách", "Tổng cộng 1.050.000 ₫", "Đối tác đã thu của khách 500.000 ₫", "Khách còn phải trả 550.000 ₫", "Sửa tiền khách đã trả"]) assert.ok(nhom.includes(c), `${c} ∉ ${nhom}`);
      assert.ok(!nhom.includes("Tour Đảo thu hộ") && !nhom.includes("Đối tác nợ"), nhom);
      assert.equal(await p.ev(txt('[data-khoi="no-doi-tac"]')), "Đối tác nợ Tour Đảo 997.500 ₫");
      assert.ok(!/Còn lại|Khách hàng đã trả trước/.test(await p.ev(txt(THE))));
      await chup(p, `02-trang-don-${hau}`, khung);
      await bam(p, '[data-action="sua-tien-khach"]');
      const O = '[data-khoi="xac-nhan-sua-tien-khach"] input';
      await p.waitFor(`!!document.querySelector('${O}')`, "form sửa", 4000);
      assert.equal(await p.ev(`document.querySelectorAll('${O}').length`), 1, "đơn không check-in: chỉ ô khách đã trả");
      await doTay(p, '[data-khoi="xac-nhan-sua-tien-khach"]');
      await axe(p, `form sửa ${hau}`);
      const LOI = "#sua-tien-khach-loi-k";
      const LUU_TK = "document.querySelector('[data-khoi=\"xac-nhan-sua-tien-khach\"] button[type=submit]').click()";
      await p.ev(LUU_TK);
      assert.equal(await p.ev(txt(LOI)), "Bạn chưa đổi số nào nên chưa có gì để lưu.");
      await thayNgay(p, LOI, "chưa đổi gì");
      await p.ev(typeInto(O, "1050001"));
      assert.equal(await p.ev(shown(LOI)), false, "gõ tiếp thì câu cũ mất");
      await p.ev(LUU_TK);
      await p.waitFor(`${txt(LOI)}?.includes('tối đa 1.050.000 ₫ (tính cả số đang ghi)')`, "câu quá trần ngay dưới ô", 8000);
      await thayNgay(p, LOI, "quá trần");
      await thayNgay(p, O, "quá trần");
      assert.equal(await p.ev(shown("#error")), false, "không báo ở đầu trang");
      assert.equal(await p.ev("[...document.querySelectorAll('button')].some((x) => x.getClientRects().length > 0 && x.textContent === 'Tải lại đơn')"), false, "không mời tải lại đơn cho lỗi nhập");
      await chupKhung(p, `02b-sua-qua-tran-khung-${hau}`);
      assert.equal(await p.ev(`document.querySelector('${O}')?.value`), "1.050.001", "form còn nguyên số đang gõ");
      await chup(p, `02b-sua-qua-tran-${hau}`, khung);
      await p.ev(typeInto(O, "1050000"));
      await p.ev("document.querySelector('[data-khoi=\"xac-nhan-sua-tien-khach\"] button[type=submit]').click()");
      await p.waitFor(`${txt('[data-khoi="tien-khach"]')}?.includes('Khách còn phải trả 0 ₫')`, "sửa xong", 8000);
      assert.equal(await p.ev(txt('[data-khoi="no-doi-tac"]')), "Đối tác nợ Tour Đảo 997.500 ₫", "nợ không đổi");
      assert.ok((await p.ev("document.body.textContent")).includes("Đối tác đã thu của khách: 500.000 ₫ → 1.050.000 ₫"), "lịch sử đơn");
      await xong(p, "trang đơn");
      p.close();
    });
    await b.step(`${hau}-2b`, `đối tác (đơn mình lập): cùng nhóm, «Bạn còn phải trả Tour Đảo», không «Nhập khoản thu», sửa được cả hai ô, thấy dòng lịch sử${axeNote()}`, async () => {
      const p = await moDon(DT, d.cuaDt, khung);
      const the = await p.ev(txt(THE));
      for (const c of ["Đối tác đã thu của khách 500.000 ₫", "Nhờ Tour Đảo thu hộ lúc check-in: 550.000 ₫", "Khách còn phải trả 550.000 ₫"]) assert.ok(the.includes(c), `${c} ∉ ${the}`);
      assert.equal(await p.ev(txt('[data-khoi="no-doi-tac"]')), "Bạn còn phải trả Tour Đảo 997.500 ₫");
      assert.equal(await p.ev("document.querySelectorAll('[data-action=\"ghi-lan-thu\"]').length"), 0);
      await bam(p, '[data-action="sua-tien-khach"]');
      const O = `[...document.querySelectorAll('[data-khoi="xac-nhan-sua-tien-khach"] input')]`;
      await p.waitFor(`${O}.length === 2`, "hai ô", 4000);
      assert.deepEqual(await p.ev(`${O}.map((x) => x.value)`), ["500.000", "550.000"]);
      await p.ev(`(() => { const [k, x] = ${O}; for (const [e, v] of [[k, '600000'], [x, '450000']]) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } return true; })()`);
      await chup(p, `03-doi-tac-sua-${hau}`, khung);
      await p.ev("document.querySelector('[data-khoi=\"xac-nhan-sua-tien-khach\"] button[type=submit]').click()");
      await p.waitFor(`${txt('[data-khoi="tien-khach"]')}?.includes('600.000 ₫')`, "sửa xong", 8000);
      assert.ok((await p.ev("document.body.textContent")).includes("Đối tác đã thu của khách: 500.000 ₫ → 600.000 ₫; Nhờ Tour Đảo thu hộ lúc check-in: 550.000 ₫ → 450.000 ₫"), "đối tác thấy dòng lịch sử");
      await chup(p, `03b-doi-tac-${hau}`, khung);
      await axe(p, `đối tác ${hau}`);
      await xong(p, "đối tác");
      p.close();
    });

    const THE_VIEC = (id) => `document.querySelector('.hdv-card[data-order-id="${id}"]')`;
    const chuViec = (p, id) => p.ev(`${THE_VIEC(id)}.innerText.replace(/\\s+/g, ' ')`);
    await b.step(`${hau}-3a`, `hướng dẫn viên, «Việc của tôi»: một dòng cần thu, không tổng tiền; không nhờ thì nói rõ; đơn cũ như cũ${axeNote()}`, async () => {
      const p = await env.as(HDV, "/account", khung);
      await p.waitFor(`!!${THE_VIEC(d.vd3)}`, "thẻ việc", 20000);
      const a = await chuViec(p, d.vd3);
      assert.ok(a.includes("Cần thu của khách: 550.000 ₫ tiền mặt") && a.includes("Trả lúc check-in"), a);
      assert.ok(!/Tổng tiền|Còn lại|1\.050\.000/.test(a), a);
      assert.ok((await chuViec(p, d.khongNho)).includes("Đối tác không nhờ thu hộ ở đơn này"));
      const c = await chuViec(p, cu);
      assert.ok(/Tổng tiền 1\.050\.000 ₫/.test(c) && /Còn lại 1\.050\.000 ₫/.test(c) && c.includes("Trả lúc check-in — cần thu 1.050.000 ₫"), `đơn cũ: ${c}`);
      await chup(p, `04-viec-cua-toi-${hau}`, khung);
      await axe(p, `việc của tôi ${hau}`);
      await xong(p, "việc của tôi");
      p.close();
    });
    await b.step(`${hau}-3b`, `hướng dẫn viên, trang đơn: không giá bán, không lịch sử tiền khách; form điền sẵn 550.000; gõ 800.000 báo nhiều hơn 250.000; ghi xong «Đã báo thu, chờ Kế toán xác nhận»${axeNote()}`, async () => {
      const p = await moDon(HDV, d.vd3, khung);
      assert.equal(await p.ev(txt('[data-khoi="can-thu"]')), "Cần thu của khách: 550.000 ₫ tiền mặt");
      const main = await chuTrang(p);
      assert.ok(!/Tổng cộng|Còn lại|Tổng dịch vụ|Tạm tính|525\.000|1\.050\.000|500\.000|Đối tác đã thu|Nhờ Tour Đảo|997\.500|Đối tác nợ/.test(main), main);
      await chup(p, `05-hdv-trang-don-${hau}`, khung);
      await ghiThu(p, null);
      assert.equal(await p.ev("document.querySelector('#lan-thu-so-tien').value"), "550.000");
      assert.deepEqual(await p.ev("[...document.querySelectorAll('#lan-thu-nguoi-thu option')].map((o) => o.textContent)"), ["Tôi thu"]);
      await p.ev(typeInto("#lan-thu-so-tien", "800000"));
      assert.equal(await p.ev(txt('[data-khoi="lech-con-lai"]')), "Nhiều hơn số cần thu 250.000 ₫.");
      assert.equal(await p.ev(shown('[data-khoi="lech-con-lai"]')), true);
      await chup(p, `05b-hdv-thu-nhieu-hon-${hau}`, khung);
      await doTay(p, '[data-khoi="form-lan-thu"]');
      await axe(p, `form thu ${hau}`);
      await p.ev(typeInto("#lan-thu-so-tien", "550000"));
      assert.equal(await p.ev(shown('[data-khoi="lech-con-lai"]')), false);
      await p.ev("document.querySelector('[data-khoi=\"form-lan-thu\"] button[type=submit]').click()");
      await p.waitFor(`${txt('[data-khoi="can-thu"]')} === 'Đã báo thu, chờ Kế toán xác nhận: 550.000 ₫'`, "đã báo thu", 8000);
      const sau = await chuTrang(p);
      assert.ok(!sau.includes("Đã thu hộ đủ") && sau.includes("Không cần thu thêm của khách.") && !sau.includes("Trả lúc check-in"), sau);
      assert.equal(await p.ev("document.querySelector('[data-action=\"ghi-lan-thu\"]').dataset.cap"), "loi", "hết phải thu: nút chỉ còn là lối phụ");
      await chup(p, `05c-hdv-da-bao-thu-${hau}`, khung);
      await ghiThu(p, null);
      assert.equal(await p.ev(txt('[data-khoi="nhac-con-lai"]')), "Đã báo thu, chờ Kế toán xác nhận: 550.000 ₫. Không cần thu thêm của khách. Chỉ ghi khi khách thật sự đưa thêm tiền mặt.");
      assert.equal(await p.ev("document.querySelector('#lan-thu-so-tien').value"), "");
      await p.ev("document.querySelector('#lan-thu-so-tien').scrollIntoView({ block: 'center' })");
      await chupKhung(p, `05d-hdv-mo-lai-form-${hau}`);
      await axe(p, `form thu lại ${hau}`);
      await xong(p, "hướng dẫn viên");
      p.close();
      const q = await env.as(HDV, "/account", khung);
      await q.waitFor(`!!${THE_VIEC(d.vd3)}`, "thẻ việc", 20000);
      const v = await chuViec(q, d.vd3);
      assert.ok(v.includes("Đã báo thu, chờ Kế toán xác nhận: 550.000 ₫") && v.includes("Không cần thu thêm của khách.") && !v.includes("Trả lúc check-in"), v);
      q.close();
    });
    await b.step(`${hau}-3c`, `hướng dẫn viên, danh sách Đơn hàng: số cần thu thay «Đối tác nợ» và tổng tiền ở đơn mới; đơn cũ như cũ${axeNote()}`, async () => {
      const p = await env.as(HDV, "/orders", khung);
      const the = (id) => `document.querySelector('#list a[href$="${id}"]')?.closest('.order-card')`;
      await p.waitFor(`(${the(d.vuot)})?.textContent.includes('Cần thu của khách: 550.000 ₫ tiền mặt')`, "số cần thu trên dòng", 20000);
      await sleep(800);
      if (hau === "1280") assert.equal(await p.ev(`(() => { const o = ${the(d.vuot)}.querySelector('[data-can-thu]'); return Math.round(o.getBoundingClientRect().height / parseFloat(getComputedStyle(o.firstElementChild).lineHeight)); })()`), 2, "cột hẹp: đúng hai dòng, không gãy bốn");
      await p.ev("document.querySelectorAll('.order-card-toggle').forEach((x) => x.click())");
      const chu = (id) => p.ev(`${the(id)}.innerText.replace(/\\s+/g, ' ')`);
      const [a, w, k] = [await chu(d.vuot), await chu(d.vd3), await chu(d.khongNho)];
      assert.ok(w.includes("Đã báo thu, chờ Kế toán xác nhận: 550.000 ₫") && k.includes("Đối tác không nhờ thu hộ ở đơn này"), `${w} | ${k}`);
      for (const x of [a, w, k]) assert.ok(!/Đối tác nợ|Tổng|Đã trả|Còn thu|997\.500|1\.050\.000/.test(x), x);
      assert.match(await chu(cu), /Tổng 1\.050\.000 ₫/, "đơn cũ còn tổng");
      await p.ev("document.querySelectorAll('.order-card-toggle').forEach((x) => x.click())");
      await chup(p, `04b-don-hang-${hau}`, khung);
      assert.equal(await p.ev("[...document.querySelectorAll('.order-row-remaining')].filter((o) => o.getClientRects().length > 0).every((o) => { const r = o.getBoundingClientRect(); return [...o.children].every((x) => x.getBoundingClientRect().right <= r.right + 1) && o.scrollWidth <= o.clientWidth + 1; })"), true, "số cần thu không tràn sang cột bên");
      await axe(p, `đơn hàng ${hau}`);
      await xong(p, "đơn hàng");
      p.close();
    });
    await b.step(`${hau}-4`, `Kế toán: thấy khoản chờ, xác nhận ⇒ nợ giảm còn 447.500; hướng dẫn viên thấy «Đã thu hộ đủ 550.000 ₫»${axeNote()}`, async () => {
      const p = await moDon(KT, d.vd3, khung);
      let the = await p.ev(txt(THE));
      assert.ok(the.includes("Đã trả cho Tour Đảo 550.000 ₫") && the.includes("Đã báo thu, chờ Kế toán xác nhận: 550.000 ₫") && the.includes("Khách còn phải trả 0 ₫"), the);
      assert.equal(await p.ev(txt('[data-khoi="no-doi-tac"]')), "Đối tác nợ Tour Đảo 997.500 ₫", "chưa xác nhận thì nợ chưa giảm");
      assert.equal(await p.ev("document.querySelectorAll('[data-action=\"sua-tien-khach\"], [data-action=\"thay-lan-thu\"]').length"), 0, "Kế toán không sửa hai số, không sửa khoản đang chờ");
      assert.equal(await p.ev(shown('[data-action="dao-lan-thu"]')), true, "huỷ được khoản báo sai");
      await chup(p, `06-ke-toan-cho-${hau}`, khung);
      await bam(p, '[data-action="cong-no-dai-ly"]');
      await p.waitFor(shown('[data-khoi="nhan-vien-cho"]'), "phiếu công nợ ghi khoản chờ", 8000);
      assert.equal(await p.ev(txt('[data-khoi="nhan-vien-cho"]')), "Đã báo thu, chờ Kế toán xác nhận: 550.000 ₫");
      // ADR-0295 Đ-D2 (27/12/2026): dưới mã chỉ còn ba dòng tài khoản (không còn dòng «Số tiền») ⇒ số của mã đọc ở dòng lớn «Số cần chuyển»; bảng dịch vụ và các số cộng trừ nằm trong
      // mục gập «Xem chi tiết công nợ», đóng sẵn khi có mã; khoản chờ và câu «chuyển đúng số này» đứng NGOÀI mục gập. Kế toán thuần: hộp giữ tên «Phiếu công nợ với Tour Đảo».
      const PHIEU = '[data-khoi="phieu-cong-no"]';
      await p.waitFor(`!document.querySelector('${PHIEU} .qr-anh')?.hidden && (document.querySelector('${PHIEU} [data-so="can-chuyen"]')?.innerText ?? '').includes('447.500')`, "QR trừ phần đang chờ", 8000);
      const dongQr = await p.ev(`[...document.querySelectorAll('${PHIEU} .qr-dong:not([hidden]) > *')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim())`);
      assert.ok(dongQr.length === 3 && /^Chủ tài khoản: /.test(dongQr[1]) && /^Nội dung: /.test(dongQr[2]) && !dongQr.some((x) => /Số tiền/.test(x)), `ba dòng tài khoản dưới mã: ${JSON.stringify(dongQr)}`);
      assert.equal(await p.ev(`(() => { const n = document.querySelector('.sheet [aria-controls][aria-expanded]'); const k = document.querySelector('.sheet [data-khoi="phieu-chi-tiet"]'); return (n ? n.getAttribute('aria-expanded') + '/' + n.innerText.trim() : 'không có nút gập') + '|' + (!!k && k.getClientRects().length > 0) + '|' + (document.querySelector('.sheet .sheet-title')?.textContent ?? '').trim(); })()`), "false/Xem chi tiết công nợ|false|Phiếu công nợ với Tour Đảo");
      assert.equal(await p.ev(`document.querySelectorAll('.sheet [data-so="can-chuyen"]').length`), 1, "«Số cần chuyển» chỉ một lần");
      assert.equal(await p.ev(`!!document.querySelector('[data-khoi="phieu-chi-tiet"] [data-khoi="nhan-vien-cho"], [data-khoi="phieu-chi-tiet"] [data-khoi="chuyen-dung-so"]')`), false, "khoản chờ và câu «chuyển đúng số này» nằm ngoài mục gập");
      assert.equal(await p.ev(txt(`${PHIEU} [data-so="can-chuyen"]`)), "Số cần chuyển: 447.500 ₫");
      assert.deepEqual(await p.ev(`[...document.querySelectorAll('${PHIEU} > [data-so] strong')].map((x) => x.textContent)`), ["447.500 ₫"], "chỉ số cần chuyển in đậm");
      assert.match(await p.ev(txt(`${PHIEU} [data-khoi="chuyen-dung-so"]`)), /Chuyển đúng số này \(cũng là số trên mã QR\)\.$/);
      await p.ev(`document.querySelector('${PHIEU} .qr-anh').scrollIntoView({ block: 'end' })`);
      for (const s of ['[data-so="can-chuyen"]', '[data-khoi="chuyen-dung-so"]', ".qr-anh"]) await thayNgay(p, `${PHIEU} ${s}`, "nhìn mã QR");
      await chupKhung(p, `06c-phieu-cong-no-${hau}`);
      await p.ev("document.querySelector('.sheet .sheet-close').click()");
      await sleep(500);
      await bam(p, '[data-action="nhan-vien-da-thu"]');
      await p.ev("document.querySelector('[data-khoi=\"xac-nhan-nhan-vien-da-thu\"] button[type=submit]').click()");
      await p.waitFor(`${txt('[data-khoi="no-doi-tac"]')} === 'Đối tác nợ Tour Đảo 447.500 ₫'`, "nợ giảm", 8000);
      the = await p.ev(txt(THE));
      assert.ok(!the.includes("chờ Kế toán xác nhận") && the.includes("còn 550.000 ₫ chưa nộp về công ty"), the);
      await axe(p, `Kế toán ${hau}`);
      await xong(p, "Kế toán");
      p.close();
      const q = await moDon(HDV, d.vd3, khung);
      assert.equal(await q.ev(txt('[data-khoi="can-thu"]')), "Đã thu hộ đủ 550.000 ₫");
      assert.ok((await chuTrang(q)).includes("Không cần thu thêm của khách."));
      await chup(q, `06b-hdv-da-thu-du-${hau}`, khung);
      q.close();
    });
    await b.step(`${hau}-5`, "thu quá 800.000: trang đơn báo vượt 250.000; Kế toán huỷ khoản báo sai ⇒ cần thu lại 550.000", async () => {
      const h1 = await moDon(HDV, d.vuot, khung);
      await ghiThu(h1, 800000);
      await h1.ev("document.querySelector('[data-khoi=\"form-lan-thu\"] button[type=submit]').click()");
      await h1.waitFor(`${txt('[data-khoi="can-thu"]')}?.includes('800.000')`, "ghi được", 8000);
      h1.close();
      const p = await moDon(KT, d.vuot, khung);
      assert.equal(await p.ev(txt('[data-canh-bao="vuot-tong"]')), "Hai số đã trả cộng lại vượt tổng 250.000 ₫: Tour Đảo không phải hoàn cho khách, đối tác và khách tự thu xếp.");
      await chup(p, `07-vuot-tong-${hau}`, khung);
      await bam(p, '[data-action="dao-lan-thu"]');
      await p.ev(typeInto('[data-khoi="xac-nhan-dao-lan-thu"] input', "Báo nhầm số tiền"));
      await p.ev("document.querySelector('[data-khoi=\"xac-nhan-dao-lan-thu\"] button[type=submit]').click()");
      await p.waitFor(`!document.querySelector('[data-canh-bao="vuot-tong"]')`, "đã huỷ khoản", 8000);
      p.close();
      const h2 = await moDon(HDV, d.vuot, khung);
      assert.equal(await h2.ev(txt('[data-khoi="can-thu"]')), "Cần thu của khách: 550.000 ₫ tiền mặt");
      // Thu một phần, Kế toán xác nhận: thấy cả số còn phải thu lẫn số đã được xác nhận.
      await ghiThu(h2, 300000);
      await h2.ev("document.querySelector('[data-khoi=\"form-lan-thu\"] button[type=submit]').click()");
      await h2.waitFor(`${txt('[data-khoi="can-thu"]')} === 'Cần thu của khách: 250.000 ₫ tiền mặt'`, "còn 250.000", 8000);
      h2.close();
      const k2 = await moDon(KT, d.vuot, khung);
      await bam(k2, '[data-action="nhan-vien-da-thu"]');
      await k2.ev("document.querySelector('[data-khoi=\"xac-nhan-nhan-vien-da-thu\"] button[type=submit]').click()");
      await k2.waitFor(`${txt('[data-khoi="no-doi-tac"]')} === 'Đối tác nợ Tour Đảo 697.500 ₫'`, "đã xác nhận 300.000", 8000);
      k2.close();
      const h3 = await moDon(HDV, d.vuot, khung);
      assert.deepEqual(await h3.ev("[...document.querySelectorAll('[data-khoi=\"can-thu\"]')].map((x) => x.textContent)"), ["Cần thu của khách: 250.000 ₫ tiền mặt", "Đã thu, Kế toán đã xác nhận: 300.000 ₫"]);
      assert.ok((await chuTrang(h3)).includes("Trả lúc check-in"), "còn phải thu thì chữ này vẫn đứng cạnh số");
      await chup(h3, `07b-hdv-thu-mot-phan-${hau}`, khung);
      h3.close();
    });
    await b.step(`${hau}-6`, "đơn có phần quầy: 2.050.000, cần thu 525.000; khách trả quầy rồi vẫn cần thu 525.000; nhãn «Đã trả cho Tour Đảo và tại quầy»", async () => {
      const p = await moDon(BH, d.quay, khung);
      await ghiThu(p, 1000000);
      const chon = await p.ev("[...document.querySelectorAll('#lan-thu-nguoi-thu option')].map((o) => o.textContent)");
      assert.deepEqual(chon, ["Tôi thu", "Khách trả tại quầy Quầy Tắm Bùn Thử"]);
      await p.ev(`(() => { const s = document.querySelector('#lan-thu-nguoi-thu'); s.value = s.options[1].value; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
      await p.ev("document.querySelector('[data-khoi=\"form-lan-thu\"] button[type=submit]').click()");
      await p.waitFor(`${txt('[data-khoi="tien-khach"]')}?.includes('Đã trả cho Tour Đảo và tại quầy 1.000.000 ₫')`, "đã ghi trả quầy", 8000);
      assert.ok((await p.ev(txt('[data-khoi="tien-khach"]'))).includes("Tổng cộng 2.050.000 ₫"));
      await chup(p, `08-co-quay-${hau}`, khung);
      p.close();
      const h1 = await moDon(HDV, d.quay, khung);
      assert.equal(await h1.ev(txt('[data-khoi="can-thu"]')), "Cần thu của khách: 525.000 ₫ tiền mặt");
      h1.close();
    });
    await b.step(`${hau}-7`, `đổi đối tác: hỏi giữ hay sửa hai số, chưa đổi gì; chỉ sửa tên khách thì không hỏi; sửa số rồi lưu ⇒ đổi cả hai${axeNote()}`, async () => {
      const p = await moDon(BH, d.doi, khung);
      await p.ev("[...document.querySelectorAll('[data-khoi=\"khach-hang\"] button')][0].click()");
      await p.waitFor("!!document.querySelector('#booker-sheet-title')", "bảng sửa khách", 5000);
      const LUU = ".sheet-foot button";
      await p.ev(`(() => { const o = [...document.querySelectorAll('.sheet-body .o-noi input')].find((x) => x.value.startsWith('Khách Thử')); o.value = 'Khách Đổi Tên'; o.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
      await bam(p, LUU);
      await p.waitFor("!document.querySelector('#booker-sheet-title')", "chỉ đổi tên: lưu ngay, không hỏi", 8000);
      await sleep(800);
      assert.equal(env.sql(`SELECT customer_name AS t FROM orders WHERE id = '${d.doi}'`)[0].t, "Khách Đổi Tên");
      await p.ev("[...document.querySelectorAll('[data-khoi=\"khach-hang\"] button')][0].click()");
      await p.waitFor("!!document.querySelector('#booker-sheet-title')", "mở lại bảng", 5000);
      // Đổi đối tác bằng chính ô «Đối tác»: bỏ lựa chọn cũ, gõ tên, chọn dòng tìm được.
      await p.ev("[...document.querySelectorAll('#o-doi-tac button')].find((x) => /Đổi/.test(x.textContent + (x.getAttribute('aria-label') ?? '')))?.click()");
      await sleep(300);
      await p.ev("(() => { const o = [...document.querySelectorAll('#o-doi-tac input')].find((x) => x.getClientRects().length > 0); o.focus(); o.value = 'Đối Tác Thứ Hai'; o.dispatchEvent(new Event('input', { bubbles: true })); return true; })()");
      await p.waitFor("[...document.querySelectorAll('#o-doi-tac button')].some((x) => x.getClientRects().length > 0 && x.textContent.includes('Đối Tác Thứ Hai'))", "tìm thấy đối tác mới", 8000);
      await p.ev("[...document.querySelectorAll('#o-doi-tac button')].find((x) => x.getClientRects().length > 0 && x.textContent.includes('Đối Tác Thứ Hai')).click()");
      await sleep(400);
      await bam(p, LUU);
      await p.waitFor(shown('[data-khoi="hoi-tien-khach"]'), "bảng hỏi hai số", 8000);
      const hoi = await p.ev(txt('[data-khoi="hoi-tien-khach"]'));
      assert.ok(hoi.includes("Đơn đang có hai số tiền của đối tác cũ. Xem lại cho đúng với đối tác mới rồi bấm «Lưu khách».") && hoi.includes("Đối tác đã thu của khách: 500.000 ₫. Nhờ Tour Đảo thu hộ lúc check-in: 550.000 ₫."), hoi);
      assert.equal(env.sql(`SELECT booker_party_id AS b FROM orders WHERE id = '${d.doi}'`)[0].b, BEN, "chưa đổi gì");
      const O = `[...document.querySelectorAll('[data-khoi="hoi-tien-khach"] input')]`;
      assert.deepEqual(await p.ev(`${O}.map((x) => x.value)`), ["500.000", "550.000"]);
      assert.equal(await p.ev(thayDuoc('[data-khoi="hoi-tien-khach"] input')), true, "ô hỏi nhìn thấy được");
      await sleep(300);
      await chupKhung(p, `09-doi-doi-tac-hoi-${hau}`);
      await doTay(p, '[data-khoi="hoi-tien-khach"]');
      await axe(p, `đổi đối tác ${hau}`);
      await p.ev(`(() => { const [k, x] = ${O}; for (const [e, v] of [[k, '0'], [x, '1050000']]) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } return true; })()`);
      await bam(p, LUU);
      await p.waitFor("!document.querySelector('#booker-sheet-title')", "đổi xong", 8000);
      await p.waitFor(`${txt('[data-khoi="tien-khach"]')}?.includes('Nhờ Tour Đảo thu hộ lúc check-in: 1.050.000 ₫')`, "trang theo số mới", 8000);
      assert.deepEqual([env.sql(`SELECT booker_party_id AS b FROM orders WHERE id = '${d.doi}'`)[0].b, haiSo(d.doi)], [BEN2, [0, 1050000]]);
      await chup(p, `09b-doi-doi-tac-xong-${hau}`, khung);
      await xong(p, "đổi đối tác");
      p.close();
    });
    const moAnh = async (p, ten) => {
      await bam(p, '[data-action="send-confirmation"]');
      await p.waitFor("document.querySelector('.confirm-img')?.naturalWidth > 0", "ảnh gửi khách", 20000);
      const b64 = await p.ev("(() => { const i = document.querySelector('.confirm-img'); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/png').split(',')[1]; })()"); // CSP chặn fetch blob:
      writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(b64, "base64"));
    };
    await b.step(`${hau}-8`, `giấy gửi khách vẽ thật; đơn huỷ chưa thu: giữ «Đối tác đã thu của khách» kèm câu, không nhãn giữ lại, không nút hoàn${axeNote()}`, async () => {
      const p = await moDon(BH, d.huy, khung);
      await moAnh(p, `10-giay-xac-nhan-${hau}`);
      await p.ev("document.querySelector('[aria-labelledby=\"confirm-sheet-title\"] .sheet-close').click()");
      await sleep(500);
      dung(await fetchTrang(p, "POST", `/api/orders/${d.huy}/status`, { status: "cancelled", lyDo: "KHACH_DOI_Y" }), 200, "huỷ đơn");
      p.close();
      const q = await moDon(BH, d.huy, khung);
      const the = await q.ev(txt(THE));
      assert.ok(the.includes("Đối tác đã thu của khách 500.000 ₫") && the.includes("Khoản này do đối tác và khách tự thu xếp.") && the.includes("Lý do huỷ"), the);
      assert.ok(!/giữ lại|còn giữ|Duyệt hoàn|Khách còn phải trả|Tiền của đơn huỷ/.test(the), the);
      await chup(q, `11-don-huy-${hau}`, khung);
      await axe(q, `đơn huỷ ${hau}`);
      await moAnh(q, `11b-giay-huy-${hau}`);
      await xong(q, "đơn huỷ");
      q.close();
    });
    await b.step(`${hau}-9`, `quét vé đơn «Trả lúc check-in»: còn phải thu thì bảo xem số cần thu; thu xong mà đối tác còn nợ thì không bảo thu nữa${axeNote()}`, async () => {
      const id = await donBH({ traLucCheckin: true, nhoThuHo: 300000 }, [{ ...dv(), catalogCode: VE, departDate: vnDate(0) }]);
      const thu = async (so) => dung(await call(HDV, "POST", `/api/orders/${id}/payments`, { soTien: so, hinhThuc: "CASH", nguoiThu: "toi" }), 201, `thu ${so}`);
      await thu(997500); // vé mở vì tiền mặt chờ đủ trả nợ, rồi Kế toán huỷ khoản báo sai: vé đã gửi, đối tác còn nợ
      dung(await call(BH, "POST", "/api/ve/giao", { orderId: id, requestId: randomUUID() }), 200, "giao vé");
      const khoan = env.sql(`SELECT id FROM bil_payment_receipt WHERE order_id = '${id}' ORDER BY rowid DESC LIMIT 1`)[0].id;
      const h = await call(KT, "POST", "/api/ledger/adjustments", { loai: "dao_lan_thu", receiptId: khoan, lyDo: "Báo nhầm số tiền" });
      assert.ok(h.status < 300, h.text);
      const seri = env.sql(`SELECT t.serial AS s FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id WHERE a.order_id = '${id}' AND a.released_at IS NULL ORDER BY a.slot_no LIMIT 1`)[0].s;
      const quet = async (cau, ten) => {
        const p = await env.as(HDV, "/quet-ve", khung);
        await p.waitFor("!!document.querySelector('#qv-so-seri') && document.querySelector('#qv-noi-dung').hidden === false", "màn quét", 20000);
        await p.ev(typeInto("#qv-so-seri", seri));
        await p.ev("document.querySelector('#qv-form-so-seri').requestSubmit()");
        await p.waitFor(`${txt("#qv-ket-qua")}?.includes(${JSON.stringify(cau)})`, `câu quét: ${cau}`, 10000);
        assert.ok(!/300\.000|997\.500/.test(await p.ev(txt("#qv-ket-qua"))), "không kèm số");
        const DONG = "#qv-ket-qua p";
        assert.ok(await p.ev(`[...document.querySelectorAll('${DONG}, #qv-ket-qua')].some((o) => { const r = o.getBoundingClientRect(); return o.innerText.includes(${JSON.stringify(cau)}) && r.top >= 0 && r.top < innerHeight; })`), "câu nằm trong tầm nhìn");
        await chupKhung(p, `12-quet-ve-${ten}-${hau}`);
        await axe(p, `quét vé ${hau}`);
        p.close();
      };
      await quet("Đối tác chưa trả đủ cho Tour Đảo. Xem số cần thu của khách ở Việc của tôi, thu xong thì quét lại.", "con-phai-thu");
      await thu(300000);
      await quet("Đối tác chưa trả đủ cho Tour Đảo, báo văn phòng. Không thu thêm của khách.", "da-thu-xong");
    });
  }
  void moc;
} finally {
  await env.stop();
}
b.xong();
