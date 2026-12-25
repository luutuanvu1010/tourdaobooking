// Kịch bản Chrome ADR-0283 Đ9–Đ11, ADR-0284 Đ8 (lát L6) — Sổ công nợ, nút «Công ty trả», bảng kiểm khoá tháng, yêu cầu điều chỉnh, khoản hoàn thuộc phần nào. D1 tạm + wrangler dev + Chrome
// headless; không chạm production, không cần mạng ngoài. Hai khổ 390 và 1280. Mốc CHỈ đặt trên D1 tạm của lượt chạy. SĐT, tên là GIẢ. 2 người lớn × 525.000 ₫ = 1.050.000 ₫; giá đại lý 997.500 ₫.
// Bước chốt bấm bằng lệnh thật của Kế toán (lát L5); số mong đợi giữ nguyên từ bản dựng tay của lát L6.
// Chạy từ GỐC kho, sau `npm run build:web`:
//   AXE_JS="$PWD/node_modules/axe-core/axe.min.js" CHROME_BIN="$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh" OUT=<thư mục ảnh NGOÀI kho> node docs/evidence/2026-12-25-adr-0283-l6/kich-ban/so-cong-no-so-moi-smoke.mjs
process.env.OUT ??= "/tmp/so-cong-no-so-moi";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
const { CHU, MOB, OUT, AXE, assert, axeNote, boDem, click, dungMoiTruong, noCode, noOverflowX, shown, sleep, txt, typeInto, vnDate } = await import("../../2026-11-24-khung-goc-dot-b/kich-ban/dp-lib.mjs");

const RONG = { width: 1280, height: 860, mobile: false };
const BH = { name: "Bán Hàng Sổ Mới", phone: "0900000861", pin: "246861", permissions: ["SALES"] };
const DL1 = { name: "Đại Lý Một", phone: "0900000862", pin: "246862", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const DL2 = { name: "Đại Lý Hai", phone: "0900000863", pin: "246863", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const KT = { name: "Lan Kế Toán", phone: "0900000865", pin: "246865", permissions: ["ACCOUNTING"] };
const { env } = await dungMoiTruong([CHU, BH, DL1, DL2, KT]);
// Đọc D1 tạm lúc wrangler dev đang ghi thỉnh thoảng bị «database is locked»: câu CHỈ ĐỌC thì thử lại vài lần, câu ghi thì không.
const sqlGoc = env.sql;
env.sql = (cau) => { for (let i = 0; ; i++) { try { return sqlGoc(cau); } catch (e) { if (i >= 4 || !/^\s*(SELECT|PRAGMA)/i.test(cau)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 700); } } };
/** Gọi API; phiên cũ bị trang của cùng tài khoản đá (một phiên mỗi tài khoản) thì đăng nhập lại một lần. */
const phien = new Map();
async function call(a, method, path, body, lan = 0) {
  if (!phien.has(a.phone)) phien.set(a.phone, await env.login(a));
  const c = phien.get(a.phone);
  // Kết nối giữ sẵn bị máy chủ dev cắt sau khi ghi SQL thẳng vào D1 tạm: thử lại đúng một lần.
  const goi = () => fetch(env.base + path, { method, headers: { "content-type": "application/json", origin: env.base, cookie: `${c.name}=${c.value}` }, body: body === undefined ? undefined : JSON.stringify(body) });
  const r = await goi().catch(async () => { await sleep(1500); return goi(); });
  const text = await r.text();
  if (r.status === 401 && lan === 0) { phien.delete(a.phone); return call(a, method, path, body, 1); }
  let json = null;
  try { json = JSON.parse(text); } catch { /* không phải JSON */ }
  return { status: r.status, json, text };
}
const b = boDem("SO CONG NO SO MOI (ADR-0283 L6)");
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
/** Vùng chạm từ 44 và ô gõ 16px, tính trên thứ đang hiện trong `goc`. */
const doTay = async (p, goc) => {
  const r = await p.ev(`(() => { const g = document.querySelector(${JSON.stringify(goc)}); const hien = (e) => e.getClientRects().length > 0; return { thap: [...g.querySelectorAll('button, input:not([type=radio]):not([type=checkbox]), select')].filter(hien).filter((e) => (e.closest('.o-noi') ?? e).getBoundingClientRect().height < 43.5).map((e) => e.outerHTML.slice(0, 120)), nho: [...g.querySelectorAll('input:not([type=radio]):not([type=checkbox]), select')].filter(hien).filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => e.outerHTML.slice(0, 120)) }; })()`);
  assert.deepEqual(r, { thap: [], nho: [] }, `${goc}: nút, ô thấp hơn 44 hoặc chữ ô nhỏ hơn 16`);
};
const xong = async (p, ten) => { assert.equal(await p.ev(noCode), "", `${ten}: lộ mã`); assert.equal(await p.ev(noOverflowX), true, `${ten}: tràn ngang`); };
const PNG = Buffer.from(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7])).toString("base64");
const chu = (sel) => `((el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null)(document.querySelector(${JSON.stringify(sel)}))`;
const maDon = (id) => String(env.sql(`SELECT order_code FROM orders WHERE id = '${id}'`)[0].order_code);
let stt = 0; let demMa = 0;
const dv = (ma = "TD101", ngay = 3) => ({ kind: "catalog", catalogCode: ma, pickupChoice: "KHONG_DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: ma === "TD101" ? 525000 : 500000 }, departDate: vnDate(ngay), legs: [] });
const don = async (ben, dichVu = [dv()]) => {
  const ten = `Khách Thử ${++stt}`;
  const id = dung(await call(BH, "POST", "/api/orders", { customerName: ten, customerPhone: `09032620${String(stt).padStart(2, "0")}`, customerEmail: "", customerNote: "", discount: 0, paymentNote: "", paymentTerm: "PREPAID", bookerPartyId: ben, services: dichVu }), 201, "lập đơn").json.order.id;
  dung(await call(BH, "POST", `/api/orders/${id}/status`, { status: "confirmed" }), 200, "xác nhận");
  return id;
};
const congTyThu = async (id, soTien, nguoiThu = "cong_ty") => dung(await call(KT, "POST", `/api/orders/${id}/payments`, { soTien, hinhThuc: "CASH", nguoiThu }), 201, "ghi thu");
const nop = async (id, soTien) => {
  dung(await call(BH, "POST", `/api/orders/${id}/khoan-nop-thay`, { soTien, ngayChuyen: vnDate(0), khachDaTra: 0, bienLai: { noiDung: PNG } }), 201, "ghi nộp");
  const nid = env.sql(`SELECT id FROM bil_agent_remittance WHERE order_id = '${id}' ORDER BY rowid DESC LIMIT 1`)[0].id;
  dung(await call(KT, "POST", `/api/orders/${id}/khoan-nop/${nid}/xac-nhan`, { maGiaoDich: `SOMOI${String(++demMa).padStart(6, "0")}`, soThucChuyen: soTien }), 200, "xác nhận nộp");
};
let CT;
/** Chỉ dùng trước bước 6: dời ngày phiếu về tháng trước. */
const goTrigger = () => { for (const t of env.sql("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'bil_posting'")) env.sql(`DROP TRIGGER "${t.name}"`); };
const chot = async (id) => dung(await call(KT, "POST", `/api/orders/${id}/delivered`, {}), 200, "bước chốt");

try {
  const [BEN1, BEN2, NCC] = [party(DL1), party(DL2), randomUUID()];
  const AT = "2026-01-01T00:00:00.000Z";
  CT = env.sql("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id;
  dung(await call(CHU, "PUT", `/api/parties/${CT}/tai-khoan-nhan-tien`, { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null }), 200, "tài khoản nhận tiền");
  const TD102 = env.sql("SELECT code FROM catalog_item WHERE code <> 'TD101' AND unit = 'perPax' AND price_adult IS NOT NULL ORDER BY code LIMIT 1")[0].code;
  env.sql("UPDATE catalog_item SET price_adult = 525000 WHERE code = 'TD101'");
  env.sql(`UPDATE catalog_item SET price_adult = 500000 WHERE code = '${TD102}'`);
  for (const ma of ["TD101", TD102]) dung(await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma, canXacNhan: false }), 200, "tắt cờ cần xác nhận");
  env.sql(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('${NCC}', 'ORGANIZATION', 'Quầy Tắm Bùn Thử', 1, '${AT}', '${AT}')`);
  env.sql(`INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES ('${NCC}', '${AT}', '${AT}')`);
  env.sql(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('${randomUUID()}', '${NCC}', 'SUPPLIER', '2026-01-01', '${AT}', '${AT}')`);
  dung(await call(CHU, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "RATE", tyLeBp: 500, tuNgay: vnDate(0) }), 201, "mức 5%");
  dung(await call(CHU, "POST", "/api/pricing/cung-ung", { phamVi: "SERVICE", catalogCode: TD102, nguoiBanPartyId: NCC, tyLeMuaBp: 8000, tuNgay: vnDate(0) }), 201, "quầy bán");

  // Đơn luật cũ: Đại Lý Một giữ 200.000, Đại Lý Hai giữ 300.000.
  const cu1 = await don(BEN1); await congTyThu(cu1, 200_000, "ben_dat");
  const cu2 = await don(BEN2); await congTyThu(cu2, 300_000, "ben_dat");
  dung(await call(CHU, "POST", "/api/moc-so-luong-a", { ngay: vnDate(0), tuLucDaDoc: null }), 200, "đặt mốc trên D1 tạm");
  // Đơn luật mới của Đại Lý Một: nộp trước 997.500; huỷ sau khi nộp 400.000; đã thu hộ dư 52.500 (sẽ chốt); còn nợ 997.500 sau chốt (sẽ chốt).
  const truoc = await don(BEN1); await nop(truoc, 997_500);
  const huy = await don(BEN1); await nop(huy, 400_000);
  dung(await call(CHU, "POST", `/api/orders/${huy}/status`, { status: "cancelled", lyDo: "KHACH_DOI_Y" }), 200, "huỷ");
  const du = await don(BEN1, [dv("TD101", 0)]); await congTyThu(du, 1_050_000);
  // Đơn còn nợ sau chốt chỉ có thật khi số phải trả tăng sau đó: nộp đủ, chốt, rồi điều chỉnh tăng có người thứ hai duyệt.
  const no = await don(BEN1, [dv("TD101", 0)]); await nop(no, 997_500);
  // Đơn có phần quầy, khách trả dư: quầy đã thu 1.000.000, Công ty thu 1.050.000, rồi bớt còn một khách ở vé quầy.
  const quay = await don(BEN2, [dv(), dv(TD102)]);
  await congTyThu(quay, 1_000_000, { nhaCungCapPartyId: NCC }); await congTyThu(quay, 1_050_000);
  const dvDon = env.sql(`SELECT id, catalog_code AS ma FROM order_service WHERE order_id = '${quay}'`);
  dung(await call(CHU, "POST", `/api/orders/${quay}/money-edit`, { lyDo: "KHAC", services: dvDon.map((x) => ({ id: x.id, pax: { adult: x.ma === TD102 ? 1 : 2, child: 0, senior: 0, infant: 0 } })) }), 200, "bớt khách");
  await chot(du); await chot(no);
  const yc = dung(await call(KT, "POST", "/api/ledger/adjustments", { loai: "dieu_chinh", orderId: no, benNo: BEN1, benDuocNo: CT, soTien: 997_500, loaiDong: "MUA_GIA_DAI_LY", lyDo: "Tăng số phải trả sau khi chốt" }), 201, "yêu cầu điều chỉnh").json.yeuCauId;
  dung(await call(CHU, "POST", `/api/ledger/adjustment-requests/${yc}/approve`, {}), 201, "người thứ hai duyệt");

  const moSo = async (khung, ben = null) => { const p = await env.as(KT, `/so-cong-no${ben ? `#ben=${encodeURIComponent(ben)}` : ""}`, khung); await p.waitFor(ben ? "!!document.querySelector('#scn-ct-khu [data-khoi=\"cau-so-du\"]')" : "!!document.querySelector('#scn-ds [data-ben]')", "Sổ công nợ", 20000); await sleep(500); return p; };
  const CAU1 = { 390: "Đang giữ 200.000 ₫ Công ty nợ 452.500 ₫ Đối tác nợ theo sổ 997.500 ₫ Nộp trước 997.500 ₫", 1280: "Đang giữ 200.000 ₫ Công ty nợ 450.000 ₫ Đối tác nợ theo sổ 997.500 ₫ Nộp trước 997.500 ₫" };
  const conTra = { 390: 52_500, 1280: 50_000 };
  const vnd = (n) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} ₫`;
  for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
    await b.step(`1-${hau}`, `danh sách: từng phía một số, đơn luật mới không bù đơn luật cũ; ô tổng, nút lọc «Đối tác nợ theo sổ»; bên chỉ có đơn luật cũ giữ câu cũ${axeNote()}`, async () => {
      const p = await moSo(khung);
      assert.equal(await p.ev(chu(`#scn-ds [data-ben="${BEN1}"]`)), `Đại Lý Một ${CAU1[hau]}`);
      const tong = await p.ev(chu("#scn-tong"));
      assert.match(tong, /Đối tác nợ theo sổ 997\.500 ₫/); assert.match(tong, /Đối tác nộp trước 997\.500 ₫/); assert.match(tong, new RegExp(`Công ty đang nợ ${vnd(400_000 + conTra[hau]).replace(/\./g, "\\.")}`));
      const loc = await p.ev(chu("#scn-loc"));
      assert.match(loc, /Đối tác nợ theo sổ \(1\)/, loc);
      await chup(p, `01-danh-sach-${hau}`, khung);
      await p.ev("[...document.querySelectorAll('#scn-loc button')].find((x) => x.innerText.startsWith('Đối tác nợ theo sổ')).click()");
      await sleep(250);
      assert.deepEqual(await p.ev("[...document.querySelectorAll('#scn-ds [data-ben] strong')].map((x) => x.innerText)"), ["Đại Lý Một"]);
      await axe(p, `danh sách ${hau}`); await xong(p, "danh sách");
      p.close();
    });
    await b.step(`2-${hau}`, `chi tiết: năm nhóm, tổng khớp sổ; nút «Công ty trả» chỉ ở đơn Công ty nợ; ghi số sai và số chứng từ sai bị chặn ngay ở form; ghi ${hau === "390" ? "2.500" : "phần còn lại 50.000"} xong số đổi ngay${axeNote()}`, async () => {
      const p = await moSo(khung, BEN1);
      assert.equal(await p.ev(chu('#scn-ct-khu [data-khoi="cau-so-du"]')), CAU1[hau]);
      const nhom = async (k) => p.ev(chu(`#scn-ct-khu [data-nhom="${k}"]`));
      assert.ok((await nhom("dangGiu")).includes(maDon(cu1)) && (await nhom("noTheoSo")).startsWith("Đối tác nợ theo sổ · 1 đơn 997.500 ₫") && (await nhom("nopTruoc")).includes(maDon(truoc)));
      const cn = await nhom("congTyNo");
      assert.ok(cn.includes(maDon(du)) && cn.includes(maDon(huy)), cn);
      assert.deepEqual(await p.ev("[...document.querySelectorAll('#scn-ct-khu [data-action=\"cong-ty-tra\"]')].map((x) => x.closest('[data-nhom]').dataset.nhom)"), ["congTyNo", "congTyNo"]);
      // Mỗi khoản một dòng, số canh cùng mép phải, không gãy trong số; số dư ròng là câu chữ nhỏ nói rõ ai nợ ai.
      const dong = await p.ev("[...document.querySelectorAll('#scn-ct-khu [data-khoi=\"cau-so-du\"] .cap')].map((x) => { const so = x.lastElementChild.getBoundingClientRect(); return [Math.round(so.right), so.height < 32]; })");
      assert.equal(dong.length, 4); assert.ok(dong.every(([r, mot]) => r === dong[0][0] && mot), JSON.stringify(dong));
      assert.match(await p.ev(chu('#scn-ct-khu [data-khoi="so-du-rong"]')), /^Bù trừ các số trên, không tính nộp trước: Đại Lý Một nợ Công ty 74[57]\.[05]00 ₫\. ✓ Khớp với sổ$/);
      assert.equal(await p.ev("[...document.querySelectorAll('#scn-ct-khu .cap')].some((x) => /Cộng các đơn|= Số dư/.test(x.innerText))"), false);
      const cham = await p.ev("(() => { const a = document.querySelector('.doan-dan a[href=\"/khoa-thang\"]'); if (!a?.getClientRects().length) return 44; return parseFloat(getComputedStyle(a, '::after').height); })()");
      assert.ok(cham >= 44, `vùng chạm «Khoá sổ tháng» ${cham}`);
      const ct = await p.ev(chu("#scn-ct-khu"));
      assert.match(ct, /✓ Khớp/); assert.doesNotMatch(ct, /lệch|Lệch/);
      await chup(p, `02-chi-tiet-${hau}`, khung);
      await axe(p, `chi tiết ${hau}`); await doTay(p, "#scn-ct-khu"); await xong(p, "chi tiết");
      await p.ev(`[...document.querySelectorAll('#scn-ct-khu [data-action="cong-ty-tra"]')].find((x) => x.getAttribute('aria-label').includes(${JSON.stringify(maDon(du))})).click()`);
      await p.waitFor("!!document.querySelector('#ctt-so-tien')", "form Công ty trả", 5000);
      await sleep(400);
      assert.equal(await p.ev("document.querySelector('#ctt-so-tien').value"), vnd(conTra[hau]).replace(" ₫", ""), "điền sẵn số đang nợ");
      await chupKhung(p, `03-form-${hau}`);
      await axe(p, `form ${hau}`); await doTay(p, ".sheet");
      const bamGhi = () => p.ev("document.querySelector('[data-action=\"cong-ty-tra-ghi\"]').click()");
      await p.ev(typeInto("#ctt-so-tien", String(conTra[hau] + 1))); await bamGhi();
      assert.equal(await p.ev(txt("#ctt-loi")), `Nhập từ 1 ₫ tới ${vnd(conTra[hau])}.`);
      const tra = hau === "390" ? 2_500 : 50_000;
      await p.ev(typeInto("#ctt-so-tien", String(tra))); await p.ev(typeInto("#ctt-chung-tu", "0912345678")); await bamGhi();
      assert.match(await p.ev(txt("#ctt-loi")), /^Số chứng từ tối đa 40 ký tự/);
      await p.ev(typeInto("#ctt-chung-tu", "PC-12/26")); await bamGhi();
      await p.waitFor("!document.querySelector('.sheet-root')", "form đóng", 8000);
      await sleep(900);
      const sau = await p.ev(chu('#scn-ct-khu [data-khoi="cau-so-du"]'));
      assert.ok(sau.includes(hau === "390" ? "Công ty nợ 450.000 ₫" : "Công ty nợ 400.000 ₫"), sau);
      assert.equal((await nhom("congTyNo")).includes(maDon(du)), hau === "390", "trả hết thì đơn rời nhóm");
      assert.equal(env.sql("SELECT reason AS r FROM bil_posting WHERE kind_code = 'SETTLEMENT' ORDER BY rowid DESC LIMIT 1")[0].r, "Số chứng từ: PC-12/26");
      await chup(p, `04-sau-khi-tra-${hau}`, khung);
      p.close();
    });
    await b.step(`3-${hau}`, `bên chỉ có đơn luật cũ: đúng các chữ cũ, không nút, không nhóm mới${axeNote()}`, async () => {
      env.sql("SELECT 1");
      const p = await moSo(khung, BEN2);
      assert.equal(await p.ev(chu('#scn-ct-khu [data-khoi="cau-so-du"]')), "Đang giữ 300.000 ₫");
      const ct = await p.ev(chu("#scn-ct-khu"));
      assert.ok(ct.endsWith("Đang giữ 300.000 ₫ Công ty nợ 0 ₫ Cộng các đơn 300.000 ₫ = Số dư 300.000 ₫ ✓ Khớp"), ct);
      assert.equal(await p.ev("document.querySelectorAll('[data-action=\"cong-ty-tra\"], [data-nhom=\"noTheoSo\"]').length"), 0);
      p.close();
    });
    await b.step(`4-${hau}`, `trang đơn, Kế toán: khoản hoàn hỏi thuộc phần nào, chưa chọn thì không ghi${hau === "1280" ? "; chọn vé quầy thì ghi đúng quầy" : ""}${axeNote()}`, async () => {
      const p = await env.as(KT, `/order?id=${quay}`, khung);
      await p.waitFor("!!document.querySelector('[data-action=\"ghi-hoan\"]')", "nút hoàn", 20000);
      await bam(p, '[data-action="ghi-hoan"]');
      await p.waitFor("!!document.querySelector('[data-khoi=\"hoan-thuoc-phan\"]')", "ô chọn phần", 5000);
      assert.deepEqual(await p.ev("[...document.querySelector('[data-khoi=\"hoan-thuoc-phan\"]').options].map((x) => x.text)"), ["Chọn", "Tour Đảo", "Vé mua tại quầy Quầy Tắm Bùn Thử"]);
      const gui = () => p.ev("document.querySelector('[data-khoi=\"xac-nhan-ghi-hoan\"]').requestSubmit()");
      await gui(); await sleep(300);
      assert.match(await p.ev(chu("main")), /Chọn khoản hoàn này thuộc phần Tour Đảo hay phần vé mua tại quầy/);
      await chup(p, `05-hoan-thuoc-phan-${hau}`, khung);
      await axe(p, `hoàn ${hau}`); await xong(p, "hoàn");
      if (hau === "1280") {
        await p.ev(`(() => { const s = document.querySelector('[data-khoi="hoan-thuoc-phan"]'); s.value = ${JSON.stringify(NCC)}; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
        await gui(); await sleep(1500);
        assert.equal(env.sql(`SELECT collected_for_party_id AS p FROM bil_payment_receipt WHERE order_id = '${quay}' AND kind_code = 'CUSTOMER_REFUND'`)[0].p, NCC);
      }
      p.close();
    });
    await b.step(`5-${hau}`, `yêu cầu điều chỉnh: chọn đơn luật mới có thêm hai loại dòng, đơn luật cũ thì không${axeNote()}`, async () => {
      const p = await env.as(KT, "/dieu-chinh-cong-no", khung);
      await p.waitFor(shown("#dc-khoi-gui"), "form gửi yêu cầu", 20000);
      const chon = async (id) => {
        await p.ev(typeInto("#dc-don-q", maDon(id)));
        await p.waitFor(`[...document.querySelectorAll('#dc-don-kq button')].some((x) => x.innerText.startsWith(${JSON.stringify(maDon(id))}))`, "kết quả tìm đơn", 8000);
        await p.ev(`[...document.querySelectorAll('#dc-don-kq button')].find((x) => x.innerText.startsWith(${JSON.stringify(maDon(id))})).click()`);
        await sleep(900);
        return p.ev("[...document.querySelector('#dc-loai').options].map((x) => x.text)");
      };
      const CU = ["Tiền chưa nộp về công ty", "Quyết toán (nộp / trả)", "Hoàn khách"];
      assert.deepEqual(await chon(no), [...CU, "Đối tác phải trả theo giá đại lý", "Tour Đảo đã thu hộ"]);
      await chup(p, `06-dieu-chinh-${hau}`, khung);
      assert.deepEqual(await chon(cu1), CU);
      await axe(p, `điều chỉnh ${hau}`); await xong(p, "điều chỉnh");
      p.close();
    });
  }
  // Bảng kiểm khoá tháng: dời ngày mọi phiếu về tháng trước (D1 tạm).
  const d = new Date(Date.now() + 7 * 3600e3); d.setUTCDate(0);
  goTrigger();
  env.sql(`UPDATE bil_posting SET occurred_date = '${d.toISOString().slice(0, 10)}' WHERE kind_code <> 'DELIVERED'`);
  for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
    await b.step(`6-${hau}`, `bảng kiểm khoá tháng: đơn luật mới tách dòng riêng, đơn luật cũ một dòng «Số dư»${axeNote()}`, async () => {
      const p = await env.as(KT, "/khoa-thang", khung);
      await p.waitFor("!!document.querySelector('[data-khoi=\"so-du\"] .dong')", "bảng kiểm", 20000);
      const dong = await p.ev("[...document.querySelectorAll('[data-khoi=\"so-du\"] .dong')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim())");
      assert.ok(dong.includes("Đại Lý Hai Số dư 300.000 ₫"), JSON.stringify(dong));
      const mot = dong.find((x) => x.startsWith("Đại Lý Một"));
      assert.match(mot, /^Đại Lý Một Số dư 200\.000 ₫ .*Nộp trước 1\.397\.500 ₫$/, mot);
      await chup(p, `07-khoa-thang-${hau}`, khung);
      await axe(p, `khoá tháng ${hau}`); await xong(p, "khoá tháng");
      p.close();
    });
  }
} finally {
  await env.stop();
}
b.xong();
