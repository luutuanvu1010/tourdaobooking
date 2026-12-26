import "./dat-out.mjs"; // đặt OUT TRƯỚC khi các thư viện gốc đọc biến
// Kịch bản Chrome + axe — MỤC «CÔNG NỢ VỚI TOUR ĐẢO» Ở TRANG TÔI CỦA ĐỐI TÁC (đặc tả docs/superpowers/specs/2026-12-24-doi-tac-xem-tong-phai-tra.md, chủ duyệt 24/12/2026; bản 3.126).
// Khổ 390 và 1280 (thêm 320 cho số lớn). D1 local tạm; mọi tên, số là GIẢ. Dữ liệu dựng qua ĐƯỜNG THẬT (route API), đúng số của sáu ví dụ ở mục 3 của đặc tả:
//   A (ví dụ 1, 2, 3, 6): đơn 1 Thanh toán ngay 997.500; đơn 2 Trả sau 950.000 đã nộp 500.000. B (ví dụ 4): thu dư 50.000 và một đơn nợ 300.000. X (ví dụ 5): tổ chức, chị C quản lý, anh D và
//   em E thành viên, ba đơn 5.000.000. F: chưa có đơn nào. M: một đơn cách cũ và một đơn cách ghi sổ mới có tiền mặt chờ Kế toán (ADR-0287), đồng thời quản lý tổ chức T đang giữ tiền khách.
//   Thêm: lỗi tải + «Thử lại», mở Phiếu rồi lùi về, nhân viên không có mục, «xem như» Đối tác, danh sách dài, số lớn; «Trả sau của tôi» chỉ còn hai câu (W4).
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS="$PWD/node_modules/axe-core/axe.min.js" CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-26-cong-no-voi-tour-dao/kich-ban/cong-no-voi-tour-dao-smoke.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CHU, LOC_BEN_TAU, MOB, OUT, assert, axe, axeNote, boDem, dungMoiTruong, noCode, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";

const nv = (name, so, permissions, vai) => ({ name, phone: `09000008${so}`, pin: `2468${so}`, permissions, ...(vai ? { vai } : {}) });
const BH = nv("Bán Hàng Công Nợ", "41", ["SALES"]);
const KT = nv("Kế Toán Công Nợ", "42", ["ACCOUNTING"]);
const HDV = nv("Hướng Dẫn Công Nợ", "43", ["FIELD"]);
const LAI = nv("Bán Hàng Kiêm Đối Tác", "44", ["SALES", "PARTNER"]); // tài khoản lai: không có mục mới, giữ danh sách đơn ở «Trả sau của tôi»
const DL = {
  A: nv("Lễ Tân A", "51", ["PARTNER"], "TRAVEL_AGENCY"), B: nv("Đại Lý B", "52", ["PARTNER"], "TRAVEL_AGENCY"), C: nv("Chị C Quản Lý", "53", ["PARTNER"], "TRAVEL_AGENCY"),
  D: nv("Anh D Thành Viên", "54", ["PARTNER"], "TRAVEL_AGENCY"), E: nv("Em E Thành Viên", "55", ["PARTNER"], "TRAVEL_AGENCY"), F: nv("Đại Lý F", "56", ["PARTNER"], "TRAVEL_AGENCY"),
  M: nv("Đại Lý M", "57", ["PARTNER"], "TRAVEL_AGENCY"),
};
const RONG = { width: 1280, height: 860, mobile: false };
const KHO = [[MOB, "390"], [RONG, "1280"]];
const { env, call: goiTho } = await dungMoiTruong([CHU, BH, KT, HDV, LAI, ...Object.values(DL)]);
// Mỗi tài khoản một nơi đăng nhập: lời gọi API và trang dùng CHUNG một phiên, không thì phiên này đá phiên kia.
const dangNhap = env.login.bind(env);
const phien = new Map();
env.login = (a) => { if (!phien.has(a.phone)) phien.set(a.phone, dangNhap(a)); return phien.get(a.phone); };
// Kết nối giữ-sống bị đóng giữa hai lời gọi, và «database is locked» của `wrangler d1 execute`: lỗi hạ tầng, yêu cầu chưa chạy nên gửi lại là an toàn (khuôn kịch bản thẻ «Đối tác nợ»).
const call = async (...a) => {
  for (let i = 0; ; i++) {
    try { return await goiTho(...a); } catch (e) {
      if (i >= 3 || (e?.cause?.code !== "ECONNRESET" && e?.cause?.code !== "UND_ERR_SOCKET")) throw e;
      await sleep(200);
    }
  }
};
const sql = (cau) => {
  for (let i = 0; ; i++) {
    try { return env.sql(cau); } catch (e) {
      if (i >= 5 || !/database is locked|SQLITE_BUSY/.test(`${e?.message ?? e}${e?.stdout ?? ""}${e?.stderr ?? ""}`)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
    }
  }
};
process.on("exit", () => { void env.stop(); }); // chết giữa lúc dựng dữ liệu thì vẫn tắt máy chủ thử và Chrome
const b = boDem("CONG NO VOI TOUR DAO (dac ta 2026-12-24, phan 1b)");
const ANH = join(OUT, "anh");
mkdirSync(ANH, { recursive: true });
const dung = (r, ma, viec) => { assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`); return r; };
const chup = async (p, ten, khung) => {
  await sleep(400);
  const cao = await p.ev("Math.ceil(document.documentElement.scrollHeight)");
  const dat = (h) => p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: h, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
  await dat(Math.min(Math.max(khung.height, cao), 2200));
  await sleep(350);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(ANH, `${ten}.png`), Buffer.from(r.result.data, "base64"));
  await dat(khung.height);
  await sleep(200);
};
const PNG = Buffer.from(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7])).toString("base64");
let demMa = 0;

// ---- Danh mục thử, tổ chức, mức hoa hồng (chọn để ra đúng số của đặc tả) ----
const T = "'2026-12-01T00:00:00.000Z'";
const GIA = { ZN1050: 1_050_000, ZN1000: 1_000_000, ZN400: 400_000, ZY17: 2_000_000, ZY15: 1_600_000, ZY18: 2_400_000 };
sql(`INSERT INTO catalog_item (code,name,unit,price_adult,price_child,price_senior,price_infant,sheet_row,in_sheet,first_seen_at,updated_at) VALUES ${Object.entries(GIA).map(([m, g], i) => `('${m}','Tour thử ${m}','perPax',${g},NULL,NULL,NULL,${91 + i},1,${T},${T})`).join(", ")}`);
for (const ma of Object.keys(GIA)) dung(await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma, canXacNhan: false }), 200, `tắt cờ cần xác nhận ${ma}`);
const partyCua = (a) => sql(`SELECT party_id FROM staff WHERE phone = '${a.phone}'`)[0].party_id;
const BEN = Object.fromEntries(Object.entries(DL).map(([k, a]) => [k, partyCua(a)]));
const HDV_PARTY = partyCua(HDV);
BEN.X = "dda00000-0000-4000-8000-0000000000c1";
BEN.T = "dda00000-0000-4000-8000-0000000000c2";
const toChuc = (id, ten) => {
  sql(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('${id}', 'ORGANIZATION', '${ten}', 1, ${T}, ${T})`);
  sql(`INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES ('${id}', ${T}, ${T})`);
  sql(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-${id}', '${id}', 'TRAVEL_AGENCY', '2026-01-01', ${T}, ${T})`);
};
toChuc(BEN.X, "Công ty lữ hành X");
toChuc(BEN.T, "Công Ty Trách Nhiệm Hữu Hạn Khách Sạn Và Dịch Vụ Du Lịch Biển Đảo Miền Trung");
for (const [k, org, loai] of [["C", "X", "MANAGER_OF"], ["D", "X", "MEMBER_OF"], ["E", "X", "MEMBER_OF"], ["M", "T", "MANAGER_OF"]])
  sql(`INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES ('lk-${k}', '${BEN[k]}', '${BEN[org]}', '${loai}', '2026-10-01', ${T}, ${T})`);
const muc = async (k, ma, tyLeBp) => dung(await call(CHU, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "DOI_TAC", partyId: BEN[k] }, phamVi: "SERVICE", catalogCode: ma, kieu: "RATE", tyLeBp, tuNgay: vnDate(0) }), 201, `mức riêng ${k} ${ma}`);
for (const [k, ma, bp] of [["A", "ZN1050", 500], ["A", "ZN1000", 1000], ["B", "ZN1000", 1000], ["B", "ZN400", 2500], ["X", "ZY17", 1500], ["X", "ZY15", 625], ["X", "ZY18", 2500], ["M", "ZN400", 2500], ["M", "ZN1050", 500], ["T", "ZN1050", 500]]) await muc(k, ma, bp);
const congTy = sql("SELECT party_id AS p FROM v_pty_owner_company LIMIT 1")[0].p; // có tài khoản nhận tiền thì Phiếu mới có mã QR
dung(await call(CHU, "PUT", `/api/parties/${congTy}/tai-khoan-nhan-tien`, { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null }), 200, "tài khoản nhận tiền");
const tuLuc = (await call(CHU, "GET", "/api/pricing/phi-don")).json.batDauAp.tuLuc;
dung(await call(CHU, "POST", "/api/pricing/phi-don/bat-dau-ap", { ngay: vnDate(0), tuLucDaDoc: tuLuc }), 200, "bật phí đưa đón");

const dv = (ma, ngay, don = false) => ({
  kind: "catalog", catalogCode: ma, pickupChoice: don ? "DON" : "KHONG_DON", pax: { adult: 1, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: GIA[ma] }, departDate: ngay,
  legs: don ? [{ direction: "OUT", pickupDate: ngay, pickupTime: "07:00", pickupLocationId: null, pickupPlace: "Khách sạn Thử", dropoffLocationId: LOC_BEN_TAU, dropoffPlace: "", doiPhi: { donGia: 50_000, lyDo: "Văn phòng chọn mức thử" } }] : [],
});
const than = (dichVu, them) => ({ customerName: "Khách Thử", customerPhone: "0903261005", customerEmail: "", customerNote: "", discount: 0, paymentNote: "", paymentTerm: "PREPAID", services: [dichVu], ...them });
/** Bán hàng lập giùm bên đặt `k` rồi xác nhận. */
async function lapGium(k, dichVu, them = {}) {
  const o = dung(await call(BH, "POST", "/api/orders", than(dichVu, { bookerPartyId: BEN[k], ...them })), 201, `lập giùm ${k}`).json.order;
  dung(await call(BH, "POST", `/api/orders/${o.id}/status`, { status: "confirmed" }), 200, `xác nhận ${k}`);
  return o;
}
/** Đối tác tự lập rồi gửi (không cần xác nhận). Thành viên lập thay tổ chức thì người quản lý gửi lên. */
async function tuLap(ai, dichVu, them = {}, quanLy = null) {
  const o = dung(await call(ai, "POST", "/api/orders", than(dichVu, them)), 201, `${ai.name} lập`).json.order;
  if (quanLy) dung(await call(ai, "POST", `/api/orders/${o.id}/gui-quan-ly`, {}), 201, "gửi người quản lý");
  dung(await call(quanLy ?? ai, "POST", `/api/orders/${o.id}/gui-don`, {}), 200, "gửi đơn");
  return o;
}
const phieu = async (o, ai = KT) => dung(await call(ai, "GET", `/api/orders/${o.id}/cong-no-dai-ly`), 200, "phiếu công nợ").json.phieu;
const phanCong = (o) => sql(`INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('${crypto.randomUUID()}', '${o.id}', 'HANDLE', '${HDV_PARTY}', 'PENDING', ${T}, ${T}, NULL, ${T}, NULL)`);
const hdvThu = async (o, so) => { phanCong(o); dung(await call(HDV, "POST", `/api/orders/${o.id}/payments`, { soTien: so, hinhThuc: "CASH", nguoiThu: "toi" }), 201, `hướng dẫn viên thu ${so}`); };
const keToanXacNhan = async (o, so) => {
  const id = sql(`SELECT id FROM bil_agent_remittance WHERE order_id = '${o.id}' ORDER BY rowid DESC LIMIT 1`)[0].id;
  dung(await call(KT, "POST", `/api/orders/${o.id}/khoan-nop/${id}/xac-nhan`, { maGiaoDich: `MACN${String(++demMa).padStart(6, "0")}`, soThucChuyen: so }), 200, `Kế toán xác nhận ${so}`);
};
const maDon = (o) => String(sql(`SELECT order_code FROM orders WHERE id = '${o.id}'`)[0].order_code);
const ngan = (n) => { const [y, m, d] = vnDate(n).split("-"); return y === vnDate(0).slice(0, 4) ? `${d}/${m}` : `${d}/${m}/${y}`; };

// ---- Dữ liệu ban đầu ----
const A1 = await tuLap(DL.A, dv("ZN1050", vnDate(2)));
dung(await call(CHU, "POST", "/api/tra-sau/han-muc", { partyId: BEN.A, hanMuc: 20_000_000, gioTra: 168, gioAnHan: 12, lyDo: "thử mục công nợ" }), 201, "hạn mức A");
const A2 = await lapGium("A", dv("ZN1000", vnDate(5), true), { paymentTerm: "CREDIT" });
dung(await call(BH, "POST", `/api/orders/${A2.id}/khoan-nop-thay`, { soTien: 500_000, ngayChuyen: vnDate(0), khachDaTra: 0, bienLai: { noiDung: PNG } }), 201, "ghi A đã chuyển 500.000");
await keToanXacNhan(A2, 500_000);
const B1 = await lapGium("B", dv("ZN1000", vnDate(4), true));
await hdvThu(B1, 1_000_000);
const B2 = await lapGium("B", dv("ZN400", vnDate(5)));
const X1 = await tuLap(DL.D, dv("ZY17", vnDate(4)), { tuCach: BEN.X }, DL.C); // 1.700.000
const X2 = await tuLap(DL.D, dv("ZY15", vnDate(6)), { tuCach: BEN.X }, DL.C); // 1.500.000
const X3 = await tuLap(DL.E, dv("ZY18", vnDate(5)), { tuCach: BEN.X }, DL.C); // 1.800.000
const MA = Object.fromEntries(Object.entries({ A1, A2, B1, B2, X1, X2, X3 }).map(([k, o]) => [k, maDon(o)]));

const MUC = "#cong-no-cua-toi";
const DUONG = "/api/cong-no/cua-toi";
// ADR-0295 Đ-D2 (27/12/2026): bảng dịch vụ và các số cộng trừ của phiếu nằm trong mục gập «Xem chi tiết công nợ» — ĐÓNG sẵn khi phiếu có mã QR (hộp tên «Quét QR thanh toán»), MỞ sẵn khi không có mã (hộp giữ tên phiếu).
// Trả "<aria-expanded>/<chữ nút gập>|<thân có hiện>|<tên hộp>". `chu()` đọc được cả phần tử đang ẩn (innerText của phần tử không vẽ = textContent) nên phải soi riêng trạng thái gập, rồi MỞ mục gập trước khi đọc số.
const mucGap = `(() => { const n = document.querySelector('.sheet [aria-controls][aria-expanded]'); const k = document.querySelector('.sheet [data-khoi="phieu-chi-tiet"]'); return (n ? n.getAttribute('aria-expanded') + '/' + n.innerText.trim() : 'không có nút gập') + '|' + (!!k && k.getClientRects().length > 0) + '|' + (document.querySelector('.sheet .sheet-title')?.textContent ?? '').trim(); })()`;
const GAP_DONG = "false/Xem chi tiết công nợ|false|Quét QR thanh toán";
const GAP_MO_CO_MA = "true/Xem chi tiết công nợ|true|Quét QR thanh toán";
const GAP_MO_SAN = "true/Xem chi tiết công nợ|true|Phiếu công nợ với Tour Đảo";
const moGap = `(document.querySelector('.sheet [aria-controls][aria-expanded="false"]')?.click(), true)`;
const chu = (sel) => `((el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null)(document.querySelector(${JSON.stringify(sel)}))`;
const bam = (sel) => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); return true; })()`;
const dongDon = `[...document.querySelectorAll('${MUC} [data-don-no]')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim())`;
const dongTong = (i = 0) => `((g) => g ? [...g.querySelectorAll('h3, p')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim()) : null)(document.querySelectorAll('${MUC} .cn-nhom')[${i}])`;
/** Mở trang với phiên của `account`. `chan`: đường API bị làm hỏng ngay từ đầu (đặt `window.__chan = null` để thôi). `sua`: thân hàm sửa câu trả lời THẬT của mục (`d`) trước khi trang nhận. */
async function moTrang(account, path, khung, { chan = null, sua = null } = {}) {
  const p = await env.openPage(khung);
  const c = await env.login(account);
  await p.send("Network.setCookie", { name: c.name, value: c.value, url: env.base, httpOnly: true });
  await p.send("Page.addScriptToEvaluateOnNewDocument", { source: `(() => { const goc = window.fetch; window.__chan = ${JSON.stringify(chan)}; window.__soLan = 0; window.fetch = async (u, i) => {
    const duong = new URL(String(u && u.url ? u.url : u), location.href).pathname;
    if (duong === '${DUONG}') window.__soLan++;
    if (window.__chan && duong === window.__chan) throw new TypeError('Failed to fetch');
    const r = await goc(u, i);
    if (${sua === null} || duong !== '${DUONG}') return r;
    const d = await r.json(); ${sua ?? ""}
    return new Response(JSON.stringify(d), { status: 200, headers: { 'content-type': 'application/json' } }); }; })()` });
  await p.send("Page.navigate", { url: env.base + path });
  await p.waitFor("document.readyState === 'complete'", `trang ${path} tải xong`);
  return p;
}
const xongMuc = (p) => p.waitFor(`!!document.querySelector('${MUC} .cn-nhom, ${MUC} [data-khoi=than] > p, ${MUC} .trang-thai')`, "mục đã vẽ", 15000);
/** Mở trang Tôi của một đối tác ở cả hai khổ, chạy `kiem`, chụp ảnh, soát tràn ngang, mã thô, vùng chạm và axe. */
async function xem(ai, ten, moTa, kiem) {
  for (const [khung, hau] of KHO) {
    const p = await moTrang(ai, "/account", khung);
    await xongMuc(p);
    await b.step(`${hau}-${ten}`, `${hau}: ${moTa}${axeNote()}`, async () => {
      await sleep(300);
      await kiem(p, khung, hau);
      assert.deepEqual([await p.ev(noOverflowX), await p.ev(noCode)], [true, ""]);
      assert.equal(await p.ev(`[...document.querySelectorAll('${MUC} a, ${MUC} button')].every((x) => x.getBoundingClientRect().height >= 44)`), true, "vùng chạm từ 44");
      await chup(p, `${ten}-${hau}`, khung);
      await axe(p, `${ten} ${hau}`);
    });
    p.close();
  }
}

try {
  await xem(DL.A, "01-vi-du-1", "ví dụ 1 — A «Bạn còn phải trả Tour Đảo 1.447.500 ₫», hai đơn; mục đứng ngay dưới phần tài khoản; «Trả sau của tôi» chỉ còn hai câu", async (p) => {
    assert.equal(await p.ev(`[...document.querySelectorAll('.vung-ve > .khoi')].filter((x) => x.getClientRects().length)[1].id`), "cong-no-cua-toi");
    assert.equal(await p.ev(chu(`${MUC} h2`)), "Công nợ với Tour Đảo");
    assert.deepEqual(await p.ev(dongTong()), ["Bạn còn phải trả Tour Đảo 1.447.500 ₫"]);
    const [d1, d2] = await p.ev(dongDon);
    assert.equal(d1, `${MA.A1} 997.500 ₫ Đi ${ngan(2)} Quét QR thanh toán`);
    assert.match(d2, new RegExp(`^${MA.A2} 450\\.000 ₫ Đi ${ngan(5)} · hạn trả \\d\\d:\\d\\d \\d\\d/\\d\\d/\\d{4} Quét QR thanh toán$`));
    await p.waitFor("!document.querySelector('#tra-sau-cua-toi').hidden", "«Trả sau của tôi»", 8000);
    // ADR-0295 Đ-C4 (27/12/2026): dòng «Đang nợ» của «Trả sau của tôi», khi đứng cạnh mục «Công nợ với Tour Đảo», ghi rõ là phần trả sau đã nằm trong tổng phải trả (câu cũ: «Đang nợ 450.000 ₫»).
    assert.equal(await p.ev(chu("#tra-sau-cua-toi")), "Trả sau của tôi Bạn được trả sau, trả trong 168 giờ (7 ngày) kể từ khi đơn được xác nhận, sau đó còn 12 giờ ân hạn. Đang nợ trả sau 450.000 ₫ — đã nằm trong số «Bạn còn phải trả Tour Đảo» ở mục «Công nợ với Tour Đảo».");
    assert.doesNotMatch(await p.ev(chu("main")), /hạn mức/i);
  });
  // Bấm đơn mở thẳng Phiếu; bấm «Đã chuyển tiền» ở nơi khác rồi lùi về thì số được đọc lại.
  for (const [khung, hau] of KHO) {
    const p = await moTrang(DL.A, "/account", khung);
    await xongMuc(p);
    await b.step(`${hau}-02-mo-phieu`, `${hau}: ví dụ 6 — bấm đơn 1 mở thẳng Phiếu, cùng số 997.500 và có mã QR; lùi về trang Tôi thì mục còn nguyên`, async () => {
      assert.equal(await p.ev(bam(`${MUC} [data-don-no="${A1.id}"]`)), true);
      await p.waitFor(`!!document.querySelector('[data-so="con-lai"]')`, "Phiếu tự mở", 15000);
      await sleep(400);
      assert.equal(await p.ev(`document.querySelector('.qr-khung canvas').hidden`), false, "còn nợ thì có mã QR");
      // ADR-0295 Đ-D2: có mã ⇒ «Số cần chuyển» một lần, mục gập đóng sẵn; mở ra mới soi «Công nợ còn lại».
      assert.equal(await p.ev(mucGap), GAP_DONG);
      assert.deepEqual(await p.ev(`[...document.querySelectorAll('.sheet [data-so="can-chuyen"]')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim())`), ["Số cần chuyển: 997.500 ₫"]);
      await p.ev(moGap);
      assert.equal(await p.ev(mucGap), GAP_MO_CO_MA);
      assert.equal(await p.ev(chu('[data-so="con-lai"]')), "Công nợ còn lại: 997.500 ₫");
      await chup(p, `02-phieu-${hau}`, khung);
      await p.ev("history.back()");
      await p.waitFor(`location.pathname === '/account' && document.querySelectorAll('${MUC} [data-don-no]').length === 2`, "lùi về trang Tôi", 15000);
    });
    p.close();
  }
  // Ví dụ 6: số của từng đơn = Phiếu = cột «Còn thu»; tổng = hàng của A ở thẻ «Đối tác nợ» của Kế toán.
  await b.step("06-khop", "ví dụ 6 — từng đơn bằng Phiếu và cột «Còn thu»; tổng của A bằng hàng của A trong thẻ «Đối tác nợ» của Kế toán", async () => {
    const m = dung(await call(DL.A, "GET", DUONG), 200, "mục của A").json.nhom[0];
    const the = dung(await call(KT, "GET", "/api/ledger/doi-tac-no"), 200, "thẻ").json.doiTac.find((h) => h.partyId === BEN.A);
    const thu = dung(await call(DL.A, "POST", "/api/ledger/balances", { orderIds: [A1.id, A2.id] }), 200, "Còn thu").json.noDoiTac;
    assert.deepEqual([m.phaiTra, m.don.length], [the.no, the.soDon]);
    for (const o of [A1, A2]) { const so = m.don.find((d) => d.orderId === o.id).conLai; assert.deepEqual([so, so], [(await phieu(o)).conLai, thu[o.id].no]); }
  });
  await xem(DL.B, "04-vi-du-4", "ví dụ 4 — B còn phải trả 300.000 và riêng «Tour Đảo cần trả lại bạn 50.000 ₫»; đơn hết nợ có lối «Xem phiếu công nợ»", async (p) => {
    assert.deepEqual(await p.ev(dongTong()), ["Bạn còn phải trả Tour Đảo 300.000 ₫", "Tour Đảo cần trả lại bạn 50.000 ₫"]);
    assert.deepEqual(await p.ev(dongDon), [`${MA.B1} 50.000 ₫ Tour Đảo cần trả lại bạn Đi ${ngan(4)} Xem phiếu công nợ`, `${MA.B2} 300.000 ₫ Đi ${ngan(5)} Quét QR thanh toán`]);
  });
  await xem(DL.C, "05-vi-du-5-quan-ly", "ví dụ 5 — chị C (người quản lý) thấy nhóm «Công ty lữ hành X» 5.000.000, ba đơn", async (p) => {
    assert.equal(await p.ev(`document.querySelectorAll('${MUC} .cn-nhom').length`), 1);
    assert.deepEqual(await p.ev(dongTong()), ["Công ty lữ hành X", "Bạn còn phải trả Tour Đảo 5.000.000 ₫"]);
    assert.deepEqual((await p.ev(dongDon)).map((x) => x.split(" ₫")[0]), [`${MA.X1} 1.700.000`, `${MA.X3} 1.800.000`, `${MA.X2} 1.500.000`]);
  });
  await xem(DL.D, "05-vi-du-5-thanh-vien", "ví dụ 5 — anh D (thành viên) thấy «chỉ gồm đơn bạn lập» 3.200.000, hai đơn; không thấy đơn của em E", async (p) => {
    assert.deepEqual(await p.ev(dongTong()), ["Công ty lữ hành X chỉ gồm đơn bạn lập", "Bạn còn phải trả Tour Đảo 3.200.000 ₫"]);
    assert.deepEqual((await p.ev(dongDon)).map((x) => x.split(" ₫")[0]), [`${MA.X1} 1.700.000`, `${MA.X2} 1.500.000`]);
    assert.ok(!(await p.ev(chu("main"))).includes(MA.X3));
  });
  await xem(DL.F, "07-trong", "đối tác chưa có đơn nào: mục vẫn hiện, «Bạn không còn khoản nào phải trả Tour Đảo.»", async (p) => {
    assert.equal(await p.ev(chu(MUC)), "Công nợ với Tour Đảo Bạn không còn khoản nào phải trả Tour Đảo.");
  });
  for (const [khung, hau] of KHO) {
    const p = await moTrang(DL.A, "/account", khung, { chan: DUONG });
    await xongMuc(p);
    await b.step(`${hau}-08-loi-tai`, `${hau}: lỗi tải ⇒ mục KHÔNG ẩn, báo lỗi kèm «Thử lại»; bấm thì tải lại đúng, tiêu điểm ở lại trong mục${axeNote()}`, async () => {
      await sleep(300);
      assert.equal(await p.ev(`document.querySelector('${MUC}').hidden`), false);
      const cau = await p.ev(chu(MUC));
      assert.match(cau, /^Công nợ với Tour Đảo .*Thử lại$/);
      assert.doesNotMatch(cau, /không còn khoản nào|0 ₫/, "không được hiểu là hết nợ");
      await chup(p, `08-loi-tai-${hau}`, khung);
      await axe(p, `lỗi tải ${hau}`);
      await p.ev("(() => { window.__chan = null; return true; })()");
      assert.equal(await p.ev(bam(`${MUC} .trang-thai button`)), true);
      await p.waitFor(`document.querySelectorAll('${MUC} [data-don-no]').length === 2`, "tải lại được", 8000);
      assert.equal(await p.ev("document.activeElement.id"), "cong-no-heading");
    });
    p.close();
  }
  // Ví dụ 2: A bấm «Đã chuyển tiền» 997.500 cho đơn 1; rồi Kế toán xác nhận. Ví dụ 3: đơn 2 quá hạn.
  const pA1 = await phieu(A1, DL.A);
  dung(await call(DL.A, "POST", `/api/orders/${A1.id}/khoan-nop`, { soTien: 997_500, ngayChuyen: vnDate(0), khachDaTra: pA1.nop.khachDaTra ?? 0, bienLai: { noiDung: PNG } }), 201, "A bấm «Đã chuyển tiền»");
  await xem(DL.A, "02-vi-du-2", "ví dụ 2 — dòng đầu vẫn 1.447.500, thêm «trong đó 997.500 ₫ chờ Kế toán xác nhận»; đơn 1 ghi khoản đang chờ", async (p) => {
    assert.deepEqual(await p.ev(dongTong()), ["Bạn còn phải trả Tour Đảo 1.447.500 ₫", "trong đó 997.500 ₫ chờ Kế toán xác nhận"]);
    assert.equal((await p.ev(dongDon))[0], `${MA.A1} 997.500 ₫ Đi ${ngan(2)} Đang chờ Kế toán xác nhận 997.500 ₫ Quét QR thanh toán`);
  });
  /** Kéo hai mốc hạn của đơn 2 (giờ so với bây giờ): trigger chỉ cho mốc đi về sau nên gỡ rồi dựng lại đúng câu đã đọc. */
  const datHan = (han, het) => {
    const gio = (n) => new Date(Date.now() + n * 3_600_000).toISOString();
    const trg = sql("SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = 'orders_credit_due_forward_only'")[0]?.sql;
    if (trg) sql("DROP TRIGGER orders_credit_due_forward_only");
    sql(`UPDATE orders SET credit_due_at = '${gio(han)}', credit_grace_until = '${gio(het)}', credit_due_date = '${gio(han + 7).slice(0, 10)}' WHERE id = '${A2.id}'`);
    if (trg) sql(trg);
  };
  datHan(-5, 7);
  await xem(DL.A, "03-an-han", "đơn 2 đã qua hạn trả, còn trong ân hạn: ghi «Quá hạn, đang trong ân hạn tới …» như danh sách cũ; chưa tính vào «trong đó quá hạn»", async (p) => {
    assert.deepEqual(await p.ev(dongTong()), ["Bạn còn phải trả Tour Đảo 1.447.500 ₫", "trong đó 997.500 ₫ chờ Kế toán xác nhận"]);
    assert.match((await p.ev(dongDon))[1], new RegExp(`^${MA.A2} 450\\.000 ₫ Đi .* · hạn trả .* Quá hạn, đang trong ân hạn tới \\d\\d:\\d\\d \\d\\d/\\d\\d/\\d{4} Quét QR thanh toán$`));
    assert.equal(await p.ev(`document.querySelectorAll('${MUC} .huy-hieu').length`), 0, "chưa có dấu «Quá hạn»");
  });
  datHan(-72, -48);
  await xem(DL.A, "03-vi-du-3", "ví dụ 3 — «trong đó quá hạn 450.000 ₫» nhấn mạnh; đơn 2 đứng đầu, có dấu «Quá hạn», hết câu ân hạn", async (p) => {
    assert.deepEqual((await p.ev(dongTong())).slice(0, 2), ["Bạn còn phải trả Tour Đảo 1.447.500 ₫", "trong đó quá hạn 450.000 ₫"]);
    const ds = await p.ev(dongDon);
    assert.match(ds[0], new RegExp(`^${MA.A2} 450\\.000 ₫ Quá hạn Đi `));
    assert.ok(ds[1].startsWith(MA.A1) && !ds[0].includes("ân hạn"));
  });
  await keToanXacNhan(A1, 997_500);
  await xem(DL.A, "02-vi-du-2-xac-nhan", "ví dụ 2 — Kế toán xác nhận xong: còn 450.000, đơn 1 hết khỏi danh sách", async (p) => {
    assert.equal((await p.ev(dongTong()))[0], "Bạn còn phải trả Tour Đảo 450.000 ₫");
    assert.deepEqual((await p.ev(dongDon)).map((x) => x.split(" ")[0]), [MA.A2]);
  });
  // Đối tác lẫn đơn cách cũ và cách ghi sổ mới; tổ chức mà chính người quản lý đang giữ tiền khách.
  const M0 = await lapGium("M", dv("ZN400", vnDate(6)));
  const T1 = await lapGium("T", dv("ZN1050", vnDate(8)));
  dung(await call(KT, "POST", `/api/orders/${T1.id}/payments`, { soTien: 500_000, hinhThuc: "CASH", nguoiThu: { partyId: BEN.M } }), 201, "Kế toán ghi người của tổ chức đã thu 500.000");
  dung(await call(CHU, "POST", "/api/moc-so-luong-a", { ngay: vnDate(0), tuLucDaDoc: null }), 200, "đặt ngày bắt đầu trên D1 tạm");
  const M1 = await lapGium("M", dv("ZN1050", vnDate(2)));
  await hdvThu(M1, 550_000);
  await xem(DL.M, "09-cu-lan-moi", "đơn cách cũ lẫn đơn cách ghi sổ mới (tiền mặt nhân viên thu chờ Kế toán); hai nhóm, hai tổng, không cộng chung; tên tổ chức dài không tràn", async (p) => {
    assert.deepEqual(await p.ev(dongTong(0)), ["Bạn còn phải trả Tour Đảo 1.297.500 ₫", "trong đó 550.000 ₫ chờ Kế toán xác nhận"]);
    assert.deepEqual(await p.ev(dongTong(1)), ["Công Ty Trách Nhiệm Hữu Hạn Khách Sạn Và Dịch Vụ Du Lịch Biển Đảo Miền Trung", "Bạn còn phải trả Tour Đảo 997.500 ₫"]);
    const ds = await p.ev(dongDon);
    assert.deepEqual(ds.map((x) => x.split(" ₫")[0]), [`${maDon(M1)} 997.500`, `${maDon(M0)} 300.000`, `${maDon(T1)} 997.500`]);
    assert.ok(ds[2].includes("Người của đối tác đang giữ 500.000 ₫ tiền khách, chưa nộp về Công ty"), ds[2]);
  });
  // Số lớn, danh sách dài, tên không dấu cách, chỉ còn phần cần trả lại: sửa câu trả lời THẬT ngay trong trang.
  const dai = `const g = d.nhom[0]; const mau = g.don[0]; const TEN = 'CongTyLuHanhVaDichVuDuLichBienDaoKhongCoDauCachNaoTrongTenCaHayQuaDaiChoManHinh';
    d.nhom = [{ ...g, phaiTra: 9999999999, quaHan: 9999999999, choXacNhan: 9999999999, canTraLai: 9999999999, don: Array.from({ length: 35 }, (_, i) => ({ ...mau, orderId: 'don-' + i, maDon: 'TD-20261226-' + String(i).padStart(4, '0'), conLai: 9999999999, choXacNhan: 9999999999, quaHan: true, traSau: true, hanTra: '2026-12-20T03:00:00.000Z' })) },
      { ...g, loai: 'TO_CHUC', tenToChuc: TEN, chiDonToiLap: true, phaiTra: 0, quaHan: 0, choXacNhan: 0, canTraLai: 70000, don: [{ ...mau, orderId: 'don-tra', conLai: -70000, choXacNhan: 0, quaHan: false }] },
      { ...g, loai: 'TO_CHUC', tenToChuc: 'Tổ Chức Trống', chiDonToiLap: true, phaiTra: 0, quaHan: 0, choXacNhan: 0, canTraLai: 0, don: [] }];`;
  for (const [khung, hau] of [[{ width: 320, height: 640, mobile: true }, "320"], ...KHO]) {
    const p = await moTrang(DL.A, "/account", khung, { sua: dai });
    await xongMuc(p);
    await b.step(`${hau}-10-dai`, `${hau}: số tới 9.999.999.999 ₫ không cắt, không đè; «Xem thêm 5 đơn» đưa tiêu điểm tới đơn mới; nhóm chỉ còn phần cần trả lại lấy phần đó làm dòng chính${axeNote()}`, async () => {
      assert.equal(await p.ev(noOverflowX), true);
      assert.deepEqual(await p.ev(`[...document.querySelectorAll('${MUC} :is(strong, h3, .o-phu, .cn-phu, .cn-mo)')].filter((x) => { const r = x.getBoundingClientRect(), k = document.querySelector('${MUC}').getBoundingClientRect(); return r.right > k.right + 0.5 || r.left < k.left - 0.5; }).length`), 0);
      const de = await p.ev(`[...document.querySelectorAll('${MUC} .dong')].filter((x) => { const a = x.querySelector(':scope > strong').getBoundingClientRect(), s = x.querySelector('[data-so]').getBoundingClientRect(); return a.right > s.left + 0.5 && a.top < s.bottom - 1 && s.top < a.bottom - 1; }).length`);
      assert.equal(de, 0, "mã đơn và số không đè nhau");
      assert.deepEqual((await p.ev(dongTong(1))).slice(1), ["Tour Đảo cần trả lại bạn 70.000 ₫"]);
      assert.deepEqual((await p.ev(dongTong(2))).slice(1), ["Bạn không còn khoản nào phải trả Tour Đảo."]);
      assert.equal(await p.ev(`document.querySelectorAll('${MUC} .cn-nhom:first-child [data-don-no]').length`), 30);
      assert.equal(await p.ev(`(() => { const el = [...document.querySelectorAll('${MUC} button')].find((x) => x.innerText === 'Xem thêm 5 đơn'); if (!el) return false; el.click(); return true; })()`), true);
      assert.deepEqual([await p.ev(`document.querySelectorAll('${MUC} .cn-nhom:first-child [data-don-no]').length`), await p.ev("document.activeElement.dataset.donNo")], [35, "don-30"]);
      await axe(p, `số lớn ${hau}`);
      await p.ev(`(() => { [...document.querySelectorAll('${MUC} .cn-nhom:first-child [data-don-no]')].slice(2).forEach((x) => x.remove()); return true; })()`);
      await chup(p, `10-so-lon-${hau}`, khung);
    });
    p.close();
  }
  // Đơn đã «Hoàn thành» rồi Kế toán điều chỉnh cho đối tác nợ thêm 100.000 (chủ 26/12/2026): mục có đơn đó, mở Phiếu và trả được như mọi đơn; Kế toán xác nhận thì hết.
  await muc("F", "ZN1050", 500);
  const F1 = await tuLap(DL.F, dv("ZN1050", vnDate(0)));
  const nop = async (so) => { const f = await phieu(F1, DL.F); return call(DL.F, "POST", `/api/orders/${F1.id}/khoan-nop`, { soTien: so, ngayChuyen: vnDate(0), khachDaTra: f.nop.theoCongNo && so < f.nop.tran ? 0 : f.nop.khachDaTra ?? 0, bienLai: { noiDung: PNG } }); };
  dung(await nop(997_500), 201, "F chuyển đủ");
  await keToanXacNhan(F1, 997_500);
  for (const buoc of ["delivered", "completed"]) dung(await call(KT, "POST", `/api/orders/${F1.id}/${buoc}`, {}), 200, `F ${buoc}`);
  const yc = dung(await call(KT, "POST", "/api/ledger/adjustments", { loai: "dieu_chinh", orderId: F1.id, benNo: BEN.F, benDuocNo: congTy, soTien: 100_000, loaiDong: "MUA_GIA_DAI_LY", lyDo: "Điều chỉnh theo biên bản đối soát" }), 201, "yêu cầu điều chỉnh").json.yeuCauId;
  dung(await call(CHU, "POST", `/api/ledger/adjustment-requests/${yc}/approve`), 201, "duyệt điều chỉnh");
  await xem(DL.F, "14-hoan-thanh", "đơn đã «Hoàn thành» nợ thêm 100.000 ⇒ có trong mục, lối «Quét QR thanh toán»", async (p) => {
    assert.deepEqual([await p.ev(dongTong()), await p.ev(dongDon)], [["Bạn còn phải trả Tour Đảo 100.000 ₫"], [`${maDon(F1)} 100.000 ₫ Đi ${ngan(0)} Quét QR thanh toán`]]);
  });
  for (const [khung, hau] of KHO) {
    const p = await moTrang(DL.F, "/account", khung);
    await xongMuc(p);
    await b.step(`${hau}-14-tra`, `${hau}: từ đơn «Hoàn thành» bấm vào là mở Phiếu 100.000 kèm mã QR và nút «Đã chuyển tiền»`, async () => {
      assert.equal(await p.ev(bam(`${MUC} [data-don-no="${F1.id}"]`)), true);
      await p.waitFor(`!!document.querySelector('[data-so="con-lai"]')`, "Phiếu tự mở", 15000);
      await sleep(400);
      // ADR-0295 Đ-D2: có mã ⇒ mục gập đóng sẵn, «Số cần chuyển» một lần; mở ra mới soi «Công nợ còn lại».
      assert.equal(await p.ev(mucGap), GAP_DONG);
      assert.deepEqual(await p.ev(`[...document.querySelectorAll('.sheet [data-so="can-chuyen"]')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim())`), ["Số cần chuyển: 100.000 ₫"]);
      await p.ev(moGap);
      assert.equal(await p.ev(mucGap), GAP_MO_CO_MA);
      assert.deepEqual([await p.ev(chu('[data-so="con-lai"]')), await p.ev(`document.querySelector('.qr-khung canvas').hidden`)], ["Công nợ còn lại: 100.000 ₫", false]);
      assert.equal(await p.ev(`[...document.querySelectorAll('button')].some((x) => x.getClientRects().length && x.innerText.trim() === 'Đã chuyển tiền')`), true);
      await chup(p, `14-phieu-hoan-thanh-${hau}`, khung);
    });
    p.close();
  }
  await b.step("14-tra-xong", "đối tác nộp 100.000, Kế toán xác nhận ⇒ đơn rời mục", async () => {
    dung(await nop(100_000), 201, "F chuyển 100.000");
    await keToanXacNhan(F1, 100_000);
    assert.deepEqual((await call(DL.F, "GET", DUONG)).json.nhom[0].don, []);
  });
  // Nhân viên kiêm Đối tác: hồ sơ nhân viên không đứng tên đơn mới được (chỉ còn trong dữ liệu cũ) nên đổi bên đặt của đơn trả sau thẳng ở D1 tạm.
  datHan(-5, 7);
  sql(`UPDATE orders SET booker_party_id = '${partyCua(LAI)}' WHERE id = '${A2.id}'`);
  for (const [khung, hau] of KHO) {
    const p = await moTrang(LAI, "/account", khung);
    await p.waitFor("!document.querySelector('#tra-sau-cua-toi').hidden", "«Trả sau của tôi» của tài khoản lai", 15000);
    await b.step(`${hau}-13-lai`, `${hau}: nhân viên kiêm Đối tác không có mục mới, «Trả sau của tôi» vẫn liệt kê đơn kèm hạn trả và lời báo ân hạn`, async () => {
      assert.deepEqual([await p.ev(`document.querySelector('${MUC}').hidden`), await p.ev("window.__soLan")], [true, 0]);
      const t = await p.ev(chu("#tra-sau-cua-toi"));
      assert.ok(t.includes(`${MA.A2} · nợ 950.000 ₫ · hạn trả `) && t.includes("Quá hạn, đang trong ân hạn tới "), t);
      assert.equal(await p.ev(noOverflowX), true);
      await chup(p, `13-kiem-doi-tac-${hau}`, khung);
    });
    p.close();
  }
  // Ai không có mục: nhân viên. «Xem như» Đối tác: có mục của chính hồ sơ mình (trống), không phải số của ai khác.
  const soLanCua = async (ai, moTa, kiem) => { const p = await moTrang(ai, "/account", MOB); await p.waitFor("document.querySelectorAll('#links .row-link').length > 0", "trang Tôi đã vẽ", 15000); await sleep(800); await b.step(moTa[0], moTa[1], () => kiem(p)); p.close(); };
  await soLanCua(BH, ["11-nhan-vien", "Bán hàng: không có mục, không gọi route của mục"], async (p) => assert.deepEqual([await p.ev(`document.querySelector('${MUC}').hidden`), await p.ev("window.__soLan")], [true, 0]));
  {
    const p = await moTrang(CHU, "/account", MOB);
    await p.waitFor("document.querySelectorAll('#links .row-link').length > 0", "trang Tôi của Quản trị hệ thống", 15000);
    await b.step("12-xem-nhu", "Quản trị hệ thống không có mục; «xem như» Đối tác thì thấy đúng màn của đối tác với hồ sơ của chính mình (trống)", async () => {
      assert.equal(await p.ev(`document.querySelector('${MUC}').hidden`), true);
      assert.equal(await p.ev(`fetch('/api/auth/xem-nhu-vai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ role: 'PARTNER' }) }).then((r) => r.status)`), 200);
      await p.send("Page.navigate", { url: `${env.base}/account` });
      await p.waitFor(`document.querySelector('${MUC} [data-khoi=than] > p') !== null`, "mục ở chế độ xem như", 15000);
      assert.equal(await p.ev(chu(MUC)), "Công nợ với Tour Đảo Bạn không còn khoản nào phải trả Tour Đảo.");
      await chup(p, "12-xem-nhu-390", MOB);
    });
    p.close();
  }
} finally { await env.stop(); }
b.xong();
