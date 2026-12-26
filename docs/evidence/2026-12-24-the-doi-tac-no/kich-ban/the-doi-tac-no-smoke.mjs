import "./dat-out.mjs"; // đặt OUT TRƯỚC khi các thư viện gốc đọc biến
// Kịch bản Chrome + axe — THẺ «ĐỐI TÁC NỢ» CỦA MÀN SỔ CÔNG NỢ (đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md, chủ duyệt 24/12/2026; kế hoạch V5).
// Hai khổ 390 rồi 1280. D1 local tạm; mọi tên, số là GIẢ. Dữ liệu dựng qua ĐƯỜNG THẬT (route API), đúng số của các ví dụ ở mục 3 của đặc tả:
//   Ví dụ 1, 6 «Đại Lý A»: đơn 1 Thanh toán ngay do chính đối tác lập — phải trả 997.500 (1.050.000 − 5 %), chưa trả; đối tác bấm «Đã chuyển tiền» 997.500, Kế toán CHƯA xác nhận.
//                          đơn 2 Trả sau trong hạn — phải trả 950.000 (giá đại lý 900.000 + phí đưa đón 50.000); đã nộp 500.000, Kế toán đã xác nhận ⇒ còn 450.000.
//                          Hàng: «2 đơn · 1.447.500 ₫ · trong đó trả sau 450.000 ₫», kèm «trong đó 997.500 ₫ chờ Kế toán xác nhận».
//   Ví dụ 3, 4 «Đại Lý B»: đơn phải trả 950.000 (trong đó 50.000 phí đưa đón) mà hướng dẫn viên đã thu của khách 1.000.000 ⇒ «Tour Đảo cần trả lại đối tác 50.000 ₫»;
//                          một đơn khác đang nợ 300.000. Hàng ghi cả hai, không tự trừ. Thẻ «Tiền đang giữ» vẫn ghi B «Đang giữ 50.000 ₫» — hai thẻ trái chiều, mỗi thẻ một câu dẫn.
//   Ví dụ 7 «Đại Lý X / Y / Z»: X trả sau QUÁ HẠN 300.000; Y thanh toán ngay 997.500 đi ngày mai; Z trả sau trong hạn 5.000.000 đi tuần sau ⇒ thứ tự X, Y, …, Z.
//   Ví dụ 2: Y vừa xác nhận, chưa ai trả gì ⇒ thẻ «Tiền đang giữ» không có Y, thẻ «Đối tác nợ» có.
//   Cách ghi sổ mới (bản 3.123, ADR-0283, ADR-0287; phần cuối, sau khi đặt ngày bắt đầu trên D1 tạm): một đối tác tên dài lẫn đơn cũ và đơn mới, tiền mặt chờ Kế toán, «Công ty trả».
//   Hai thẻ tải riêng: chặn route của thẻ này ⇒ thẻ kia vẫn dùng được, và ngược lại; «Thử lại» chỉ tải lại thẻ «Đối tác nợ».
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS="$PWD/node_modules/axe-core/axe.min.js" CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-24-the-doi-tac-no/kich-ban/the-doi-tac-no-smoke.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CHU, LOC_BEN_TAU, MOB, OUT, assert, axe, axeNote, boDem, dungMoiTruong, noCode, noOverflowX, sleep, typeInto, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";

const BH = { name: "Bán Hàng Thẻ Nợ", phone: "0900000811", pin: "246811", permissions: ["SALES"] };
const KT = { name: "Kế Toán Thẻ Nợ", phone: "0900000812", pin: "246812", permissions: ["ACCOUNTING"] };
const KT2 = { name: "Kế Toán Hai Thẻ Nợ", phone: "0900000814", pin: "246814", permissions: ["ACCOUNTING"] }; // chỉ gọi API ở phần cuối: phiên của KT đã bị các trang đang mở thay
const HDV = { name: "Hướng Dẫn Thẻ Nợ", phone: "0900000813", pin: "246813", permissions: ["FIELD"] };
const DL_M = { name: "Công Ty Lữ Hành Và Dịch Vụ Du Lịch Biển Đảo Cách Ghi Mới", phone: "0900000829", pin: "246829", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" }; // tên dài, để thử xuống dòng ở 390
const DL = Object.fromEntries(["A", "B", "X", "Y", "Z"].map((k, i) => [k, { name: `Đại Lý ${k}`, phone: `090000082${i + 1}`, pin: `24682${i + 1}`, permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" }]));
const RONG = { width: 1280, height: 860, mobile: false };
const { env, call: goiTho } = await dungMoiTruong([CHU, BH, KT, KT2, HDV, ...Object.values(DL), DL_M]);
// Kết nối giữ-sống của fetch (Node) tới `wrangler dev` có lúc đã bị đóng giữa hai lời gọi («other side closed») — máy chủ CHƯA nhận yêu cầu nên gửi lại là an toàn
// (cùng hiện tượng và cách xử lý với `login` của a2-cdp.mjs).
const call = async (...a) => {
  for (let i = 0; ; i++) {
    try { return await goiTho(...a); } catch (e) {
      if (i >= 3 || (e?.cause?.code !== "ECONNRESET" && e?.cause?.code !== "UND_ERR_SOCKET")) throw e;
      await sleep(200);
    }
  }
};
// `env.sql` chạy `wrangler d1 execute` trên tệp D1 mà máy chủ thử đang mở: có lúc vấp «database is locked» (SQLITE_BUSY) — lỗi hạ tầng, câu chưa chạy nên thử lại là an toàn.
const sql = (cau) => {
  for (let i = 0; ; i++) {
    try { return env.sql(cau); } catch (e) {
      if (i >= 5 || !/database is locked|SQLITE_BUSY/.test(`${e?.message ?? e}${e?.stdout ?? ""}${e?.stderr ?? ""}`)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
    }
  }
};
// Kịch bản chết giữa lúc dựng dữ liệu (trước khối try … finally bên dưới) thì vẫn tắt máy chủ thử và Chrome: phần đầu của `env.stop()` là các lệnh tắt chạy ngay.
process.on("exit", () => { void env.stop(); });
const b = boDem("SO CONG NO — THE DOI TAC NO (dac ta 2026-12-24)");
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
const PNG = Buffer.from(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7])).toString("base64");
let demMa = 0;

// ---- Danh mục thử (giá chọn để ra đúng số của đặc tả) và mức hoa hồng riêng từng đối tác ----
const T = "'2026-12-01T00:00:00.000Z'";
sql(`INSERT INTO catalog_item (code,name,unit,price_adult,price_child,price_senior,price_infant,sheet_row,in_sheet,first_seen_at,updated_at) VALUES
  ('ZN1050','Tour thử 1.050','perPax',1050000,NULL,NULL,NULL,91,1,${T},${T}), ('ZN1000','Tour thử 1.000','perPax',1000000,NULL,NULL,NULL,92,1,${T},${T}),
  ('ZN400','Vé thử 400','perPax',400000,NULL,NULL,NULL,93,1,${T},${T}), ('ZN6250','Tour thử 6.250','perPax',6250000,NULL,NULL,NULL,94,1,${T},${T})`);
for (const ma of ["ZN1050", "ZN1000", "ZN400", "ZN6250"]) dung(await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma, canXacNhan: false }), 200, `tắt cờ cần xác nhận ${ma}`);
const partyCua = (a) => sql(`SELECT party_id FROM staff WHERE phone = '${a.phone}'`)[0].party_id;
const BEN = Object.fromEntries(Object.entries(DL).map(([k, a]) => [k, partyCua(a)]));
const HDV_PARTY = partyCua(HDV);
BEN.M = partyCua(DL_M);
const muc = async (k, ma, tyLeBp) => dung(await call(CHU, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "DOI_TAC", partyId: BEN[k] }, phamVi: "SERVICE", catalogCode: ma, kieu: "RATE", tyLeBp, tuNgay: vnDate(0) }), 201, `mức riêng ${k} ${ma}`);
await muc("A", "ZN1050", 500); await muc("A", "ZN1000", 1000);
await muc("B", "ZN1000", 1000); await muc("B", "ZN400", 2500);
await muc("X", "ZN400", 2500); await muc("Y", "ZN1050", 500); await muc("Z", "ZN6250", 2000);
await muc("M", "ZN1050", 500); await muc("M", "ZN400", 2500);
// Phí đưa đón đang áp (đơn có lượt đón mang mức phí do văn phòng chọn).
const tuLuc = (await call(CHU, "GET", "/api/pricing/phi-don")).json.batDauAp.tuLuc;
dung(await call(CHU, "POST", "/api/pricing/phi-don/bat-dau-ap", { ngay: vnDate(0), tuLucDaDoc: tuLuc }), 200, "bật phí đưa đón");
const hanMuc = async (k) => dung(await call(CHU, "POST", "/api/tra-sau/han-muc", { partyId: BEN[k], hanMuc: 20_000_000, gioTra: 168, gioAnHan: 12, lyDo: "thử thẻ Đối tác nợ" }), 201, `hạn mức trả sau ${k}`);

const dv = (ma, gia, ngay, don) => ({
  kind: "catalog", catalogCode: ma, pickupChoice: don ? "DON" : "KHONG_DON", pax: { adult: 1, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: gia }, departDate: ngay,
  legs: don ? [{ direction: "OUT", pickupDate: ngay, pickupTime: "07:00", pickupLocationId: null, pickupPlace: "Khách sạn Thẻ Nợ", dropoffLocationId: LOC_BEN_TAU, dropoffPlace: "", doiPhi: { donGia: 50_000, lyDo: "Văn phòng chọn mức thử" } }] : [],
});
const than = (ten, ben, dichVu, hinhThuc) => ({ customerName: ten, customerPhone: "0903261005", customerEmail: "", customerNote: "", discount: 0, paymentNote: "", paymentTerm: hinhThuc, ...(ben ? { bookerPartyId: ben } : {}), services: [dichVu] });
/** Bán hàng lập giùm đối tác `k` rồi xác nhận. */
async function lapGium(ten, k, dichVu, hinhThuc = "PREPAID") {
  const r = await call(BH, "POST", "/api/orders", than(ten, BEN[k], dichVu, hinhThuc));
  dung(r, 201, `lập giùm ${ten}`);
  dung(await call(BH, "POST", `/api/orders/${r.json.order.id}/status`, { status: "confirmed" }), 200, `xác nhận ${ten}`);
  return r.json.order;
}
const phieu = async (o, ai = KT) => { const p = await call(ai, "GET", `/api/orders/${o.id}/cong-no-dai-ly`); dung(p, 200, "phiếu công nợ"); return p.json.phieu; };
const baSo = async (o) => { const p = await phieu(o); return [p.tong, p.daThu, p.conLai]; };

// ---- Mọi dữ liệu dựng TRƯỚC khi mở trang (mỗi tài khoản một nơi đăng nhập) ----
// A — đơn 1: chính đối tác lập, gửi (xác nhận ngay), rồi bấm «Đã chuyển tiền» 997.500 — Kế toán chưa xác nhận. Lập TRƯỚC khi A có hạn mức (có hạn mức thì đơn mới phải là Trả sau).
const rA1 = await call(DL.A, "POST", "/api/orders", than("Khách A Một", null, dv("ZN1050", 1_050_000, vnDate(3), false), "PREPAID"));
dung(rA1, 201, "A lập đơn 1");
const A1 = rA1.json.order;
dung(await call(DL.A, "POST", `/api/orders/${A1.id}/gui-don`, {}), 200, "A gửi đơn 1");
assert.deepEqual(await baSo(A1), [997_500, 0, 997_500], "đơn 1 của A");
const pA1 = await phieu(A1, DL.A);
dung(await call(DL.A, "POST", `/api/orders/${A1.id}/khoan-nop`, { soTien: 997_500, ngayChuyen: vnDate(0), khachDaTra: pA1.nop.khachDaTra ?? 0, bienLai: { noiDung: PNG } }), 201, "A bấm «Đã chuyển tiền» 997.500");
// A — đơn 2: Trả sau, giá đại lý 900.000 + phí đưa đón 50.000; nộp 500.000, Kế toán xác nhận.
await hanMuc("A");
const A2 = await lapGium("Khách A Hai", "A", dv("ZN1000", 1_000_000, vnDate(5), true), "CREDIT");
assert.deepEqual(await baSo(A2), [950_000, 0, 950_000], "đơn 2 của A trước khi nộp");
// ADR-0286: nộp một phần thì không khai kèm «khách đã trả».
dung(await call(BH, "POST", `/api/orders/${A2.id}/khoan-nop-thay`, { soTien: 500_000, ngayChuyen: vnDate(0), khachDaTra: 0, bienLai: { noiDung: PNG } }), 201, "ghi đối tác A đã chuyển 500.000");
const nopA2 = sql(`SELECT id FROM bil_agent_remittance WHERE order_id = '${A2.id}' ORDER BY rowid DESC LIMIT 1`)[0].id;
dung(await call(KT, "POST", `/api/orders/${A2.id}/khoan-nop/${nopA2}/xac-nhan`, { maGiaoDich: `MATN${String(++demMa).padStart(6, "0")}`, soThucChuyen: 500_000 }), 200, "Kế toán xác nhận 500.000");
assert.deepEqual(await baSo(A2), [950_000, 500_000, 450_000], "đơn 2 của A sau khi nộp");
// B — đơn phải trả 950.000, hướng dẫn viên đã thu của khách 1.000.000 ⇒ Tour Đảo cần trả lại 50.000; đơn khác nợ 300.000.
const B1 = await lapGium("Khách B Một", "B", dv("ZN1000", 1_000_000, vnDate(4), true));
sql(`INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('${crypto.randomUUID()}', '${B1.id}', 'HANDLE', '${HDV_PARTY}', 'PENDING', '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z', NULL, '2026-12-01T00:00:00.000Z', NULL)`);
dung(await call(HDV, "POST", `/api/orders/${B1.id}/payments`, { soTien: 1_000_000, hinhThuc: "CASH", nguoiThu: "toi" }), 201, "hướng dẫn viên thu của khách 1.000.000");
assert.deepEqual(await baSo(B1), [950_000, 1_000_000, -50_000], "đơn của B mà Tour Đảo cần trả lại");
const B2 = await lapGium("Khách B Hai", "B", dv("ZN400", 400_000, vnDate(5), false));
assert.deepEqual(await baSo(B2), [300_000, 0, 300_000], "đơn nợ 300.000 của B");
// Y — thanh toán ngay 997.500, đi ngày mai, chưa ai trả gì (ví dụ 2).
const Y1 = await lapGium("Khách Y", "Y", dv("ZN1050", 1_050_000, vnDate(1), false));
// Z — trả sau trong hạn 5.000.000, đi tuần sau.
await hanMuc("Z");
const Z1 = await lapGium("Khách Z", "Z", dv("ZN6250", 6_250_000, vnDate(7), false), "CREDIT");
assert.deepEqual(await baSo(Z1), [5_000_000, 0, 5_000_000], "đơn của Z");
// X — trả sau 300.000 đã HẾT ÂN HẠN: kéo hai mốc về quá khứ (trigger chỉ cho mốc đi về sau nên gỡ rồi dựng lại đúng câu đã đọc — khuôn tests/audit/tra-sau-moc.mjs).
await hanMuc("X");
const X1 = await lapGium("Khách X", "X", dv("ZN400", 400_000, vnDate(9), false), "CREDIT");
{
  const gio = (n) => new Date(Date.now() + n * 3_600_000).toISOString();
  const trg = sql("SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = 'orders_credit_due_forward_only'")[0]?.sql;
  if (trg) sql("DROP TRIGGER orders_credit_due_forward_only");
  sql(`UPDATE orders SET credit_due_at = '${gio(-72)}', credit_grace_until = '${gio(-48)}', credit_due_date = '${gio(-72 + 7).slice(0, 10)}' WHERE id = '${X1.id}'`);
  if (trg) sql(trg);
}

// ADR-0295 Đ-D2 (27/12/2026): bảng dịch vụ và các số cộng trừ của phiếu nằm trong mục gập «Xem chi tiết công nợ» — ĐÓNG sẵn khi phiếu có mã QR (hộp tên «Quét QR thanh toán»), MỞ sẵn khi không có mã (hộp giữ tên phiếu).
// Trả "<aria-expanded>/<chữ nút gập>|<thân có hiện>|<tên hộp>". `chu()` đọc được cả phần tử đang ẩn (innerText của phần tử không vẽ = textContent) nên phải soi riêng trạng thái gập, rồi MỞ mục gập trước khi đọc số.
const mucGap = `(() => { const n = document.querySelector('.sheet [aria-controls][aria-expanded]'); const k = document.querySelector('.sheet [data-khoi="phieu-chi-tiet"]'); return (n ? n.getAttribute('aria-expanded') + '/' + n.innerText.trim() : 'không có nút gập') + '|' + (!!k && k.getClientRects().length > 0) + '|' + (document.querySelector('.sheet .sheet-title')?.textContent ?? '').trim(); })()`;
const GAP_DONG = "false/Xem chi tiết công nợ|false|Quét QR thanh toán";
const GAP_MO_CO_MA = "true/Xem chi tiết công nợ|true|Quét QR thanh toán";
const GAP_MO_SAN = "true/Xem chi tiết công nợ|true|Phiếu công nợ với Tour Đảo";
const moGap = `(document.querySelector('.sheet [aria-controls][aria-expanded="false"]')?.click(), true)`;
const chu = (sel) => `((el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null)(document.querySelector(${JSON.stringify(sel)}))`;
const hangNo = (k) => chu(`#dtn-ds [data-doi-tac="${BEN[k]}"]`);
const bam = (sel) => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); return true; })()`;
const bamLoc = (ten) => `(() => { const el = [...document.querySelectorAll('#dtn-loc button')].find((x) => x.innerText.startsWith(${JSON.stringify(ten)})); if (!el) return false; el.click(); return true; })()`;
const tenHang = `[...document.querySelectorAll('#dtn-ds [data-doi-tac]')].map((x) => x.querySelector('strong').innerText)`;
const maDon = (o) => String(sql(`SELECT order_code FROM orders WHERE id = '${o.id}'`)[0].order_code);
/** Mở trang với phiên của `account`; `chan` = đường API bị làm hỏng ngay từ đầu (đặt `window.__chan = null` để thôi chặn). */
async function moTrang(account, path, khung, chan = null) {
  const p = await env.openPage(khung);
  const c = await env.login(account);
  await p.send("Network.setCookie", { name: c.name, value: c.value, url: env.base, httpOnly: true });
  await p.send("Page.addScriptToEvaluateOnNewDocument", { source: `(() => { const goc = window.fetch; window.__chan = ${JSON.stringify(chan)}; window.fetch = (u, i) => (window.__chan && new URL(String(u && u.url ? u.url : u), location.href).pathname === window.__chan ? Promise.reject(new TypeError('Failed to fetch')) : goc(u, i)); })()` });
  await p.send("Page.navigate", { url: env.base + path });
  await p.waitFor("document.readyState === 'complete'", `trang ${path} tải xong`);
  return p;
}

try { for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
  // ---- 1. Thẻ «Tiền đang giữ» mở trước, nội dung như trước; thẻ «Đối tác nợ» đứng cạnh ----
  let p = await moTrang(KT, "/so-cong-no", khung);
  await p.waitFor(`!!document.querySelector('#scn-ds [data-ben]')`, "danh sách các bên của thẻ «Tiền đang giữ» đã vẽ", 15000);
  await b.step(`${hau}-the-giu`, `${hau}: thẻ «Tiền đang giữ» mở trước, câu dẫn «Theo sổ…»; B «Đang giữ 50.000 ₫»; Y chưa có dòng sổ nên không có (ví dụ 2, 3)${axeNote()}`, async () => {
    await sleep(500);
    assert.deepEqual(await p.ev(`[...document.querySelectorAll('#scn-the [role=tab]')].map((x) => [x.innerText.trim(), x.getAttribute('aria-selected')])`), [["Tiền đang giữ", "true"], ["Đối tác nợ", "false"]]);
    assert.match(await p.ev(chu("#scn-the-giu .doan-dan")), /^Theo sổ: ai đang cầm tiền của Công ty\. Mỗi bên còn bao nhiêu tiền chưa nộp về công ty/);
    assert.ok((await p.ev(chu("#scn-the-giu .doan-dan"))).includes("Có thể khác thẻ «Đối tác nợ» khi đơn chưa qua bước «Đối tác đã trả đủ»."));
    assert.equal(await p.ev(`document.querySelector('#scn-the-no').hidden`), true);
    assert.equal(await p.ev(chu(`#scn-ds [data-ben="${BEN.B}"]`)), "Đại Lý B Đang giữ 50.000 ₫", "thẻ «Tiền đang giữ» vẫn ghi B đang giữ 50.000 như trước");
    assert.equal(await p.ev(`document.querySelector('#scn-ds [data-ben="${BEN.Y}"]')`), null, "Y chưa có dòng sổ nào ⇒ không có ở thẻ «Tiền đang giữ»");
    assert.equal(await p.ev(noCode), "");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `01-the-giu-${hau}`, khung);
    await axe(p, `Sổ công nợ, thẻ Tiền đang giữ ${hau}`);
  });
  // ---- 2. Bấm thẻ «Đối tác nợ»: câu dẫn, bốn ô tổng, nút lọc, năm hàng đúng thứ tự và đúng chữ ----
  assert.equal(await p.ev(bam("#scn-tab-no")), true);
  await p.waitFor(`!!document.querySelector('#dtn-ds [data-doi-tac]')`, "danh sách của thẻ «Đối tác nợ» đã vẽ", 15000);
  await b.step(`${hau}-the-no`, `${hau}: thẻ «Đối tác nợ» — câu dẫn «Theo Phiếu công nợ…»; bốn ô tổng; thứ tự X, Y, A, B, Z; hàng A, B đúng chữ ví dụ 1, 4, 6${axeNote()}`, async () => {
    await sleep(500);
    assert.equal(await p.ev("location.hash"), "#doi-tac-no");
    assert.equal(await p.ev(`document.querySelector('#scn-the-giu').hidden`), true, "hai dải ô tổng không bao giờ cùng hiện");
    assert.equal(await p.ev(chu("#scn-the-no .doan-dan")), "Theo Phiếu công nợ: đối tác còn phải trả Tour Đảo. Có thể khác thẻ «Tiền đang giữ»: tính ngay khi đơn được xác nhận, kể cả khi sổ chưa ghi.");
    assert.equal(await p.ev(chu("#dtn-thu-tu")), "Xếp theo: quá hạn trước, rồi ngày đi gần nhất, rồi số nợ lớn.");
    assert.equal(await p.ev(chu("#dtn-tong")), "Quá hạn 300.000 ₫ Trả sau trong hạn 5.450.000 ₫ Thanh toán ngay chưa trả 2.295.000 ₫ trong đó 997.500 ₫ chờ Kế toán xác nhận Tour Đảo cần trả lại đối tác 50.000 ₫");
    assert.deepEqual(await p.ev(`[...document.querySelectorAll('#dtn-tong [data-nhan-manh]')].map((x) => x.dataset.oTong)`), ["quaHan"], "«Quá hạn» là số duy nhất được nhấn");
    assert.equal(await p.ev(chu("#dtn-loc")), "Tất cả (5) Quá hạn (1) Trả sau (3) Thanh toán ngay (3) Cần trả lại (1) Có khoản chờ (1) Khách lẻ (0)");
    assert.deepEqual(await p.ev(tenHang), ["Đại Lý X", "Đại Lý Y", "Đại Lý A", "Đại Lý B", "Đại Lý Z"], "ví dụ 7: quá hạn trước, rồi ngày đi gần nhất");
    assert.equal(await p.ev(hangNo("A")), "Đại Lý A Đối tác nợ 1.447.500 ₫ 2 đơn · trong đó trả sau 450.000 ₫ trong đó 997.500 ₫ chờ Kế toán xác nhận", "ví dụ 1, 6: dòng khoản chờ đứng sau con số");
    assert.equal(await p.ev(hangNo("B")), "Đại Lý B Đối tác nợ 300.000 ₫ 2 đơn Tour Đảo cần trả lại đối tác 50.000 ₫", "ví dụ 3, 4");
    assert.equal(await p.ev(hangNo("X")), "Đại Lý X Đối tác nợ 300.000 ₫ Quá hạn 300.000 ₫ 1 đơn");
    assert.equal(await p.ev(hangNo("Y")), "Đại Lý Y Đối tác nợ 997.500 ₫ 1 đơn", "ví dụ 2: đơn chưa có dòng sổ vẫn có ở thẻ này");
    assert.equal(await p.ev(hangNo("Z")), "Đại Lý Z Đối tác nợ 5.000.000 ₫ 1 đơn");
    assert.equal(await p.ev(noCode), "");
    assert.equal(await p.ev(noOverflowX), true, "không cuộn ngang");
    const phai = await p.ev(`[...document.querySelectorAll('#dtn-ds [data-hang-so] > [data-so]')].map((x) => Math.round(x.getBoundingClientRect().right))`);
    assert.equal(new Set(phai).size, 1, `số nợ thẳng một mép phải: ${phai}`);
    await chup(p, `02-the-no-${hau}`, khung);
    await axe(p, `Sổ công nợ, thẻ Đối tác nợ ${hau}`);
  });
  // ---- 3. Nút lọc và ô tìm ----
  await b.step(`${hau}-loc`, `${hau}: lọc «Có khoản chờ» ra A (ví dụ 6); «Quá hạn» ra X; «Cần trả lại» ra B; tìm «dai ly z» ra Z; «Khách lẻ» rỗng`, async () => {
    for (const [ten, mong] of [["Có khoản chờ", ["Đại Lý A"]], ["Quá hạn", ["Đại Lý X"]], ["Cần trả lại", ["Đại Lý B"]], ["Trả sau", ["Đại Lý X", "Đại Lý A", "Đại Lý Z"]], ["Thanh toán ngay", ["Đại Lý Y", "Đại Lý A", "Đại Lý B"]]]) {
      assert.equal(await p.ev(bamLoc(ten)), true);
      await sleep(200);
      assert.deepEqual(await p.ev(tenHang), mong, `lọc «${ten}»`);
    }
    assert.equal(await p.ev(bamLoc("Cần trả lại")), true);
    await sleep(200);
    assert.equal(await p.ev(hangNo("B")), "Đại Lý B Cần trả lại 50.000 ₫ 2 đơn Đối tác nợ Tour Đảo 300.000 ₫", "lọc «Cần trả lại»: số in đậm là số Tour Đảo cần trả, nhãn nói đúng chiều");
    await chup(p, `13-loc-can-tra-lai-${hau}`, khung);
    assert.equal(await p.ev(bamLoc("Khách lẻ")), true);
    await sleep(200);
    assert.equal(await p.ev(chu("#dtn-ds")), "Không có bên nào trong nhóm này.");
    assert.equal(await p.ev(chu("#dtn-tong")), "Quá hạn 0 ₫ Trả sau trong hạn 0 ₫ Thanh toán ngay chưa trả 0 ₫ Tour Đảo cần trả lại đối tác 0 ₫", "lọc «Khách lẻ»: ô tổng là của khách lẻ, khớp danh sách");
    assert.equal(await p.ev("document.activeElement.dataset.locNo"), "khach_le", "tiêu điểm ở lại nút lọc vừa bấm");
    assert.equal(await p.ev(bamLoc("Tất cả")), true);
    await p.ev(`(() => { const o = document.querySelector('#dtn-tim'); o.value = 'dai ly z'; o.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await sleep(200);
    assert.deepEqual(await p.ev(tenHang), ["Đại Lý Z"]);
    await p.ev(`(() => { const o = document.querySelector('#dtn-tim'); o.value = ''; o.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await sleep(200);
    assert.equal(await p.ev(`document.querySelectorAll('#dtn-ds [data-doi-tac]').length`), 5);
  });
  // ---- 4. Chi tiết A: từng đơn đúng ba số của Phiếu; «Mở Phiếu»; khổ hẹp mỗi đơn một thẻ con, khổ rộng là bảng ----
  assert.equal(await p.ev(bam(`#dtn-ds [data-doi-tac="${BEN.A}"]`)), true);
  await p.waitFor(`!!document.querySelector('#dtn-ct-khu [data-don-no]')`, "chi tiết A đã vẽ", 8000);
  await b.step(`${hau}-ct-a`, `${hau}: chi tiết A (ví dụ 1, 6) — đơn 1: 997.500 / 0 / 997.500 kèm số đang chờ; đơn 2: 950.000 / 500.000 / 450.000 kèm hạn trả; «Mở Phiếu»${axeNote()}`, async () => {
    await sleep(400);
    assert.equal(await p.ev("location.hash"), `#doi-tac-no=${encodeURIComponent(BEN.A)}`);
    assert.equal(await p.ev(`document.querySelector('#dtn-ds-khu').hidden && document.querySelector('#dtn-tong-khu').hidden`), true, "chi tiết thay danh sách");
    assert.equal(await p.ev(chu('#dtn-ct-khu [data-khoi="cau-hang"]')), "2 đơn · 1.447.500 ₫ · trong đó trả sau 450.000 ₫");
    const dangBang = await p.ev(`getComputedStyle(document.querySelector('#dtn-ct-khu > .bang')).display !== 'none'`);
    assert.equal(dangBang, hau === "1280", `${hau}: ${hau === "1280" ? "bảng" : "mỗi đơn một thẻ con"}`);
    const goc = dangBang ? "#dtn-ct-khu > .bang" : "#dtn-ct-khu > .ds-dong";
    const so = (o, khoa) => chu(`${goc} [data-don-no="${o.id}"] [data-so-phieu="${khoa}"]`);
    assert.equal(await p.ev("document.activeElement.tagName + ':' + document.activeElement.innerText"), "H2:Đại Lý A", "mở chi tiết: tiêu điểm ở tên đối tác");
    assert.deepEqual(await p.ev(`[...document.querySelector('${goc} [data-don-no]').querySelectorAll('[data-so-phieu]')].map((x) => x.dataset.soPhieu)`), ["tong", "da-thu", "con-lai"], "ba số cùng thứ tự ở hai khổ");
    assert.equal(await p.ev(`document.querySelector('${goc} [data-mo-phieu="${A1.id}"]').getAttribute('aria-label')`), `Mở Phiếu ${maDon(A1)}`);
    const tien = (nhan, s) => (dangBang ? s : `${nhan} ${s}`);
    // Bảng: dòng khoản chờ nằm ngay dưới số còn lại, trong cùng ô; thẻ con: nằm ngay dưới dòng «Công nợ còn lại».
    assert.deepEqual([await p.ev(so(A1, "tong")), await p.ev(so(A1, "da-thu")), await p.ev(so(A1, "con-lai"))], [tien("Tổng công nợ", "997.500 ₫"), tien("Đã thu", "0 ₫"), dangBang ? "997.500 ₫ trong đó 997.500 ₫ chờ Kế toán xác nhận" : "Công nợ còn lại 997.500 ₫"]);
    assert.deepEqual([await p.ev(so(A2, "tong")), await p.ev(so(A2, "da-thu")), await p.ev(so(A2, "con-lai"))], [tien("Tổng công nợ", "950.000 ₫"), tien("Đã thu", "500.000 ₫"), tien("Công nợ còn lại", "450.000 ₫")]);
    const d1 = await p.ev(chu(`${goc} [data-don-no="${A1.id}"]`));
    const d2 = await p.ev(chu(`${goc} [data-don-no="${A2.id}"]`));
    assert.ok(d1.includes(maDon(A1)) && d1.includes("trong đó 997.500 ₫ chờ Kế toán xác nhận") && d1.includes("Mở Phiếu"), d1);
    assert.ok(d2.includes(maDon(A2)) && d2.includes("Hạn trả") && !d2.includes("Quá hạn") && !d2.includes("chờ Kế toán"), d2);
    assert.equal(await p.ev(`document.querySelector('${goc} [data-mo-phieu="${A1.id}"]').getAttribute('href')`), `/order?phieu=1&id=${A1.id}`);
    assert.equal(await p.ev(noCode), "");
    assert.equal(await p.ev(noOverflowX), true, "không cuộn ngang");
    await chup(p, `03-chi-tiet-a-${hau}`, khung);
    await axe(p, `Sổ công nợ, chi tiết đối tác A ${hau}`);
  });
  // «‹ Danh sách» về lại danh sách; rồi mở B.
  assert.equal(await p.ev(`(() => { const el = [...document.querySelectorAll('#dtn-ct-khu button')].find((x) => x.innerText.includes('Danh sách')); if (!el) return false; el.click(); return true; })()`), true);
  await p.waitFor(`!document.querySelector('#dtn-ds-khu').hidden && location.hash === '#doi-tac-no'`, "về danh sách", 5000);
  assert.equal(await p.ev("document.activeElement.dataset.doiTac"), BEN.A, "quay lại: tiêu điểm ở đúng hàng vừa rời");
  // Đổi thẻ lúc đang xem một đối tác rồi quay lại: vẫn đúng đối tác đó.
  assert.equal(await p.ev(bam(`#dtn-ds [data-doi-tac="${BEN.B}"]`)), true);
  await p.ev(bam("#scn-tab-giu")); await sleep(200);
  await p.ev(bam("#scn-tab-no")); await sleep(200);
  assert.deepEqual([await p.ev(chu("#dtn-ct-khu h2")), await p.ev("location.hash")], ["Đại Lý B", `#doi-tac-no=${encodeURIComponent(BEN.B)}`], "đổi thẻ rồi quay lại giữ đối tác đang mở");
  await p.ev("history.back()");
  await p.waitFor(`!document.querySelector('#dtn-ds-khu').hidden && location.hash === '#doi-tac-no'`, "Back về danh sách sau khi đổi thẻ", 5000);
  assert.equal(await p.ev(bam(`#dtn-ds [data-doi-tac="${BEN.B}"]`)), true);
  await p.waitFor(`!!document.querySelector('#dtn-ct-khu [data-don-no="${B1.id}"]')`, "chi tiết B đã vẽ", 8000);
  await b.step(`${hau}-ct-b`, `${hau}: chi tiết B (ví dụ 3, 4) — đơn đã thu vượt ghi «Tour Đảo cần trả lại đối tác 50.000 ₫», đơn kia còn 300.000; không tự trừ${axeNote()}`, async () => {
    await sleep(400);
    assert.equal(await p.ev(chu('#dtn-ct-khu [data-khoi="cau-hang"]')), "Đối tác nợ Tour Đảo 300.000 ₫ · Tour Đảo cần trả lại đối tác 50.000 ₫");
    const dangBang = await p.ev(`getComputedStyle(document.querySelector('#dtn-ct-khu > .bang')).display !== 'none'`);
    const goc = dangBang ? "#dtn-ct-khu > .bang" : "#dtn-ct-khu > .ds-dong";
    assert.equal(await p.ev(chu(`${goc} [data-don-no="${B1.id}"] [data-so-phieu="con-lai"]`)), dangBang ? "50.000 ₫ Tour Đảo cần trả lại đối tác" : "Tour Đảo cần trả lại đối tác 50.000 ₫");
    assert.equal(await p.ev(chu(`${goc} [data-don-no="${B2.id}"] [data-so-phieu="con-lai"]`)), dangBang ? "300.000 ₫" : "Công nợ còn lại 300.000 ₫");
    assert.doesNotMatch(await p.ev(chu("#dtn-ct-khu")), /-\s?50\.000|−50\.000/, "số âm nói bằng lời, không dấu trừ");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `04-chi-tiet-b-${hau}`, khung);
    await axe(p, `Sổ công nợ, chi tiết đối tác B ${hau}`);
  });
  // Nút Back của trình duyệt về danh sách; bấm thẻ «Tiền đang giữ» thì nội dung cũ còn nguyên.
  await p.ev("history.back()");
  await p.waitFor(`!document.querySelector('#dtn-ds-khu').hidden`, "Back về danh sách", 5000);
  assert.equal(await p.ev(bam("#scn-tab-giu")), true);
  await sleep(300);
  assert.equal(await p.ev(`!document.querySelector('#scn-the-giu').hidden && document.querySelector('#scn-the-no').hidden && !!document.querySelector('#scn-ds [data-ben]')`), true, "về thẻ «Tiền đang giữ»: danh sách các bên còn nguyên");
  p.close();
  // ---- 5. Mở thẳng bằng địa chỉ ----
  p = await moTrang(KT, `/so-cong-no#doi-tac-no=${encodeURIComponent(BEN.X)}`, khung);
  await p.waitFor(`!!document.querySelector('#dtn-ct-khu [data-don-no="${X1.id}"]')`, "mở thẳng chi tiết X", 15000);
  await b.step(`${hau}-ct-x`, `${hau}: mở thẳng chi tiết X bằng địa chỉ — đơn trả sau quá hạn mang dấu «Quá hạn» và hạn trả`, async () => {
    await sleep(400);
    const dangBang = await p.ev(`getComputedStyle(document.querySelector('#dtn-ct-khu > .bang')).display !== 'none'`);
    const d = await p.ev(chu(`${dangBang ? "#dtn-ct-khu > .bang" : "#dtn-ct-khu > .ds-dong"} [data-don-no="${X1.id}"]`));
    assert.ok(d.includes("Quá hạn") && d.includes("Hạn trả") && d.includes("300.000 ₫"), d);
    assert.equal(await p.ev(`document.querySelector('#scn-tab-no').getAttribute('aria-selected')`), "true");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `05-chi-tiet-x-${hau}`, khung);
  });
  p.close();
  // ---- 6. Hai thẻ tải riêng ----
  p = await moTrang(KT, "/so-cong-no", khung, "/api/ledger/doi-tac-no");
  await p.waitFor(`!!document.querySelector('#scn-ds [data-ben]')`, "thẻ «Tiền đang giữ» vẫn tải được", 15000);
  await b.step(`${hau}-loi-the-no`, `${hau}: route của thẻ «Đối tác nợ» hỏng ⇒ thẻ đó báo lỗi kèm «Thử lại», thẻ «Tiền đang giữ» vẫn dùng được; «Thử lại» chỉ tải lại thẻ`, async () => {
    assert.equal(await p.ev(bam("#scn-tab-no")), true);
    await p.waitFor(`!!document.querySelector('#dtn-ds .trang-thai[data-loai="loi-may-chu"]')`, "thẻ «Đối tác nợ» báo lỗi", 8000);
    assert.equal(await p.ev(`[...document.querySelectorAll('#dtn-ds button, #dtn-ds a')].some((x) => x.innerText.trim() === 'Thử lại')`), true, "có nút thử lại của riêng thẻ");
    assert.equal(await p.ev(`document.querySelector('#dtn-tong-khu').hidden && document.querySelector('#dtn-tim').hidden`), true, "không hiện ô tổng, ô tìm khi chưa có số");
    await chup(p, `06-loi-the-no-${hau}`, khung);
    assert.equal(await p.ev(bam("#scn-tab-giu")), true);
    await sleep(200);
    assert.equal(await p.ev(bam(`#scn-ds [data-ben="${BEN.B}"]`)), true);
    await p.waitFor(`!!document.querySelector('#scn-ct-khu [data-khoi="cau-so-du"]')`, "chi tiết B ở thẻ «Tiền đang giữ» vẫn mở được", 8000);
    assert.equal(await p.ev(chu('#scn-ct-khu [data-khoi="cau-so-du"]')), "Đang giữ 50.000 ₫");
    // Mở lại thẻ «Đối tác nợ» khi route còn hỏng: thẻ tự tải lại và vẫn báo lỗi. Thôi chặn rồi bấm «Thử lại»: thẻ tải được mà KHÔNG tải lại trang (thẻ kia giữ nguyên bên đang mở).
    assert.equal(await p.ev(bam("#scn-tab-no")), true);
    await p.waitFor(`!!document.querySelector('#dtn-ds .trang-thai[data-loai="loi-may-chu"]')`, "mở lại thẻ khi route còn hỏng vẫn báo lỗi", 8000);
    await sleep(300);
    await p.ev("window.__chan = null");
    assert.equal(await p.ev(`(() => { const el = [...document.querySelectorAll('#dtn-ds button, #dtn-ds a')].find((x) => x.innerText.trim() === 'Thử lại'); if (!el) return false; el.click(); return true; })()`), true);
    await p.waitFor(`document.querySelectorAll('#dtn-ds [data-doi-tac]').length === 5`, "«Thử lại» tải được thẻ «Đối tác nợ»", 15000);
    assert.equal(await p.ev(`window.__chan`), null, "không tải lại trang (tải lại thì đoạn chặn chạy lại và đặt lại đường bị chặn)");
    assert.equal(await p.ev(bam("#scn-tab-giu")), true);
    assert.equal(await p.ev(chu('#scn-ct-khu [data-khoi="cau-so-du"]')), "Đang giữ 50.000 ₫", "thẻ «Tiền đang giữ» giữ nguyên bên đang mở");
  });
  p.close();
  p = await moTrang(KT, "/so-cong-no", khung, "/api/ledger");
  await p.waitFor(`!!document.querySelector('#scn-ds .trang-thai[data-loai="loi-may-chu"]')`, "thẻ «Tiền đang giữ» báo lỗi", 15000);
  await b.step(`${hau}-loi-the-giu`, `${hau}: route của thẻ «Tiền đang giữ» hỏng ⇒ thẻ «Đối tác nợ» vẫn mở và dùng được`, async () => {
    assert.equal(await p.ev(bam("#scn-tab-no")), true);
    await p.waitFor(`document.querySelectorAll('#dtn-ds [data-doi-tac]').length === 5`, "thẻ «Đối tác nợ» vẫn tải được", 15000);
    assert.equal(await p.ev(chu("#dtn-tong")), "Quá hạn 300.000 ₫ Trả sau trong hạn 5.450.000 ₫ Thanh toán ngay chưa trả 2.295.000 ₫ trong đó 997.500 ₫ chờ Kế toán xác nhận Tour Đảo cần trả lại đối tác 50.000 ₫");
  });
  p.close();
  // ---- 7. «Mở Phiếu» mở thẳng Phiếu công nợ của đơn; số trên Phiếu bằng số ở thẻ (ví dụ 8) ----
  p = await moTrang(KT, `/order?phieu=1&id=${A2.id}`, khung);
  await p.waitFor(`!!document.querySelector('[data-so="con-lai"]')`, "Phiếu công nợ của đơn 2 tự mở", 15000);
  await b.step(`${hau}-phieu`, `${hau}: «Mở Phiếu» của đơn 2 — Phiếu ghi Tổng công nợ 950.000 ₫, Đã thu 500.000 ₫, Công nợ còn lại 450.000 ₫ (bằng số ở thẻ — ví dụ 8)`, async () => {
    await sleep(300);
    assert.equal(await p.ev(mucGap), GAP_MO_SAN, "ADR-0295 Đ-D2: phiếu không có mã QR ⇒ mục gập mở sẵn, hộp giữ tên phiếu");
    assert.deepEqual([await p.ev(chu('[data-so="tong"]')), await p.ev(chu('[data-so="da-thu"]')), await p.ev(chu('[data-so="con-lai"]'))], ["Tổng công nợ: 950.000 ₫", "Đã thu: 500.000 ₫", "Công nợ còn lại: 450.000 ₫"]);
  });
  p.close();
  p = await moTrang(KT, `/order?phieu=1&id=${B1.id}`, khung);
  await p.waitFor(`!!document.querySelector('[data-so="con-lai"]')`, "Phiếu công nợ của đơn B tự mở", 15000);
  await b.step(`${hau}-phieu-b`, `${hau}: Phiếu của đơn mà Tour Đảo cần trả lại gọi cùng một tên với thẻ: «Tour Đảo cần trả lại đối tác: 50.000 ₫»`, async () => {
    await sleep(300);
    assert.equal(await p.ev(mucGap), GAP_MO_SAN, "ADR-0295 Đ-D2: phiếu không có mã QR ⇒ mục gập mở sẵn, hộp giữ tên phiếu");
    assert.equal(await p.ev(chu('[data-so="con-lai"]')), "Tour Đảo cần trả lại đối tác: 50.000 ₫");
    await chup(p, `07-phieu-b-${hau}`, khung);
  });
  p.close();
}
// ---- 7b. Ô tổng với số rất lớn, ở mọi khổ điện thoại: thay chữ số ngay trên màn rồi đo (hai thẻ dùng chung một khuôn) ----
for (const rongPx of [320, 360, 390, 430, 768, 1280]) {
  const khung = { width: rongPx, height: 860, mobile: rongPx < 700 };
  const p = await moTrang(KT, "/so-cong-no", khung);
  await p.waitFor(`document.querySelectorAll('#scn-tong > div').length > 0`, "ô tổng thẻ «Tiền đang giữ»", 15000);
  await p.ev(bam("#scn-tab-no"));
  await p.waitFor(`document.querySelectorAll('#dtn-tong > div').length === 4`, "ô tổng thẻ «Đối tác nợ»", 15000);
  await b.step(`${rongPx}-o-tong`, `${rongPx}: ô tổng của hai thẻ không đè nhau với 45 triệu, 125 triệu, 999.999.999 và 9.999.999.999 ₫`, async () => {
    for (const [tab, dl] of [["#scn-tab-no", "#dtn-tong"], ["#scn-tab-giu", "#scn-tong"]]) {
      await p.ev(bam(tab));
      if (rongPx < 1000) await p.ev(`(() => { document.querySelector('#scn-tong-khu').hidden = false; return true; })()`);
      for (const so of ["45.000.000 ₫", "125.000.000 ₫", "999.999.999 ₫", "9.999.999.999 ₫"]) {
        const loi = await p.ev(`(() => {
          const dl = document.querySelector('${dl}');
          const o = [...dl.children];
          for (const x of o) x.querySelector('dd').textContent = ${JSON.stringify(so.replace(" ", "\u00a0"))};
          const khung = dl.getBoundingClientRect();
          const chu = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
          const hop = o.map((x) => chu(x.querySelector('dd')));
          const ra = [];
          hop.forEach((h, i) => { if (h.right > khung.right + 0.5) ra.push('tràn khối ' + i); hop.forEach((k, j) => { if (j > i && h.left < k.right - 0.5 && k.left < h.right - 0.5 && h.top < k.bottom - 1 && k.top < h.bottom - 1) ra.push('đè ' + i + ',' + j); }); });
          if (document.documentElement.scrollWidth > window.innerWidth + 1) ra.push('cuộn ngang');
          return ra;
        })()`);
        assert.deepEqual(loi, [], `${dl} ${so}`);
      }
      if (rongPx < 500 || rongPx === 1280) await chup(p, `10-o-tong-lon${dl.replace("#", "-")}-${rongPx}`, khung);
    }
  });
  p.close();
}
// ---- 8. Cách ghi sổ mới: đối tác M có một đơn cũ còn nợ 300.000 và hai đơn theo cách mới ----
const phanCong = (o) => sql(`INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('${crypto.randomUUID()}', '${o.id}', 'HANDLE', '${HDV_PARTY}', 'PENDING', '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z', NULL, '2026-12-01T00:00:00.000Z', NULL)`);
// T: tổ chức đối tác; người quản lý của họ (tài khoản M) đang giữ 500.000 tiền khách ⇒ tổ chức vẫn nợ đủ, thẻ có dòng ghi chú (đơn cách cũ).
BEN.T = "dda00000-0000-4000-8000-0000000000c1";
sql(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('${BEN.T}', 'ORGANIZATION', 'Khách Sạn Thử', 1, ${T}, ${T})`);
sql(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-to-chuc-the-no', '${BEN.T}', 'TRAVEL_AGENCY', '2026-01-01', ${T}, ${T})`);
sql(`INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES ('lk-the-no', '${BEN.M}', '${BEN.T}', 'MANAGER_OF', '2026-10-01', ${T}, ${T})`);
await muc("T", "ZN1050", 500);
const T1 = await lapGium("Khách T", "T", dv("ZN1050", 1_050_000, vnDate(8), false));
dung(await call(KT2, "POST", `/api/orders/${T1.id}/payments`, { soTien: 500_000, hinhThuc: "CASH", nguoiThu: { partyId: BEN.M } }), 201, "Kế toán ghi người của tổ chức đã thu 500.000");
const M0 = await lapGium("Khách M Cũ", "M", dv("ZN400", 400_000, vnDate(6), false));
// Z2: đơn CÁCH CŨ, hướng dẫn viên thu đủ 6.250.000, đã chốt, Công ty trả lại 250.000 ⇒ Phiếu có dòng «đã trả lại», còn phải trả lại 1.000.000 (ADR-0290).
const rZ2 = await call(DL.Z, "POST", "/api/orders", than("Khách Z Hai", null, dv("ZN6250", 6_250_000, vnDate(0), false), "PREPAID")); // chính đối tác lập, để mở được trang đơn của họ
dung(rZ2, 201, "Z lập đơn");
const Z2 = rZ2.json.order;
dung(await call(DL.Z, "POST", `/api/orders/${Z2.id}/gui-don`, {}), 200, "Z gửi đơn");
sql(`INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('${crypto.randomUUID()}', '${Z2.id}', 'HANDLE', '${HDV_PARTY}', 'PENDING', '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z', NULL, '2026-12-01T00:00:00.000Z', NULL)`);
dung(await call(HDV, "POST", `/api/orders/${Z2.id}/payments`, { soTien: 6_250_000, hinhThuc: "CASH", nguoiThu: "toi" }), 201, "hướng dẫn viên thu 6.250.000");
dung(await call(KT2, "POST", `/api/orders/${Z2.id}/delivered`, {}), 200, "bước chốt Z2");
dung(await call(KT2, "POST", "/api/ledger/settlements", { chieu: "tra", partyId: BEN.Z, phanBo: [{ orderId: Z2.id, soTien: 250_000 }] }), 201, "Công ty trả 250.000");
dung(await call(CHU, "POST", "/api/moc-so-luong-a", { ngay: vnDate(0), tuLucDaDoc: null }), 200, "đặt ngày bắt đầu trên D1 tạm");
// M1: hướng dẫn viên thu hộ 1.050.000, Kế toán xác nhận, chốt ⇒ Tour Đảo nợ lại 52.500. M2: hướng dẫn viên báo thu 500.000, CHỜ Kế toán.
const M1 = await lapGium("Khách M Một", "M", dv("ZN1050", 1_050_000, vnDate(0), false));
const M2 = await lapGium("Khách M Hai", "M", dv("ZN1050", 1_050_000, vnDate(2), false));
for (const [o, so] of [[M1, 1_050_000], [M2, 500_000]]) { phanCong(o); dung(await call(HDV, "POST", `/api/orders/${o.id}/payments`, { soTien: so, hinhThuc: "CASH", nguoiThu: "toi" }), 201, `hướng dẫn viên thu ${so}`); }
const khoanM1 = sql(`SELECT id FROM bil_payment_receipt WHERE order_id = '${M1.id}' ORDER BY rowid DESC LIMIT 1`)[0].id;
dung(await call(KT2, "POST", `/api/ledger/counterparty-receipts/${khoanM1}/confirm`, { vuotDaXem: 52_500 }), 200, "Kế toán xác nhận tiền mặt");
dung(await call(KT2, "POST", `/api/orders/${M1.id}/delivered`, {}), 200, "bước chốt M1");
const soCua = async (o) => { const x = await phieu(o, KT2); return [x.tong, x.daThu, x.conLai]; };
assert.deepEqual([await soCua(M0), await soCua(M1), await soCua(M2)], [[300_000, 0, 300_000], [997_500, 1_050_000, -52_500], [997_500, 0, 997_500]], "ba đơn của M");
let conTraLai = 52_500;
for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
  const p = await moTrang(KT, "/so-cong-no#doi-tac-no", khung);
  await p.waitFor(`!!document.querySelector('#dtn-ds [data-doi-tac="${BEN.M}"]')`, "hàng của M", 15000);
  const cau = () => `Đối tác nợ 1.297.500 ₫ 3 đơn trong đó 500.000 ₫ chờ Kế toán xác nhận Tour Đảo cần trả lại đối tác ${conTraLai.toLocaleString("vi-VN")} ₫`;
  const moM = async () => {
    assert.equal(await p.ev(bam(`#dtn-ds [data-doi-tac="${BEN.M}"]`)), true);
    await p.waitFor(`!!document.querySelector('#dtn-ct-khu [data-don-no="${M1.id}"]')`, "chi tiết M", 8000);
    await sleep(300);
  };
  await b.step(`${hau}-so-moi`, `${hau}: đối tác lẫn đơn cũ và đơn mới — hàng cộng riêng hai chiều, ghi 500.000 tiền mặt đang chờ Kế toán; tên dài không tràn${axeNote()}`, async () => {
    assert.equal(await p.ev(hangNo("M")), `${DL_M.name} ${cau()}`);
    assert.equal(await p.ev(hangNo("T")), "Khách Sạn Thử Đối tác nợ 997.500 ₫ 1 đơn Người của đối tác đang giữ 500.000 ₫ tiền khách, chưa nộp về Công ty");
    assert.equal(await p.ev(noOverflowX), true, "tên dài không làm cuộn ngang");
    await chup(p, `08-so-moi-danh-sach-${hau}`, khung);
    await axe(p, `thẻ Đối tác nợ, cách ghi sổ mới ${hau}`);
  });
  if (hau === "390") await b.step("390-cong-ty-tra", "390: trả lại 20.000 bằng nút «Công ty trả» ở thẻ «Tiền đang giữ» rồi mở lại thẻ «Đối tác nợ» ⇒ thẻ đọc lại số, không giữ số cũ", async () => {
    assert.equal(await p.ev(bam("#scn-tab-giu")), true);
    await p.waitFor(`!!document.querySelector('#scn-ds [data-ben="${BEN.M}"]')`, "M ở thẻ «Tiền đang giữ»", 8000);
    assert.equal(await p.ev(bam(`#scn-ds [data-ben="${BEN.M}"]`)), true);
    await p.waitFor(`!!document.querySelector('#scn-ct-khu [data-action="cong-ty-tra"]')`, "nút «Công ty trả»", 8000);
    assert.equal(await p.ev(bam('#scn-ct-khu [data-action="cong-ty-tra"]')), true);
    await p.waitFor("!!document.querySelector('#ctt-so-tien')", "form Công ty trả", 5000);
    await p.ev(typeInto("#ctt-so-tien", "20000"));
    assert.equal(await p.ev(bam('[data-action="cong-ty-tra-ghi"]')), true);
    await p.waitFor("!document.querySelector('#ctt-so-tien')", "đã ghi", 8000);
    conTraLai = 32_500;
    assert.equal(await p.ev(bam("#scn-tab-no")), true);
    await p.waitFor(`${hangNo("M")}?.includes('32.500 ₫')`, "thẻ «Đối tác nợ» đọc lại số", 8000);
  });
  await moM();
  await b.step(`${hau}-ct-so-moi`, `${hau}: chi tiết M — đơn đã chốt có dòng «Tour Đảo đã trả lại đối tác 20.000 ₫», các số tự cộng đúng 32.500; đơn chờ tiền mặt vẫn còn 997.500${axeNote()}`, async () => {
    const dangBang = await p.ev(`getComputedStyle(document.querySelector('#dtn-ct-khu > .bang')).display !== 'none'`);
    const goc = dangBang ? "#dtn-ct-khu > .bang" : "#dtn-ct-khu > .ds-dong";
    const d1 = await p.ev(chu(`${goc} [data-don-no="${M1.id}"]`));
    for (const x of ["997.500 ₫", "1.050.000 ₫", "Tour Đảo đã trả lại đối tác 20.000 ₫", "32.500 ₫", "Tour Đảo cần trả lại đối tác"]) assert.ok(d1.includes(x), `${x} trong: ${d1}`);
    const d2 = await p.ev(chu(`${goc} [data-don-no="${M2.id}"]`));
    assert.ok(d2.includes("trong đó 500.000 ₫ chờ Kế toán xác nhận") && d2.includes("997.500 ₫"), d2);
    assert.equal(await p.ev(noCode), "");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `09-so-moi-chi-tiet-${hau}`, khung);
    await axe(p, `chi tiết đối tác, cách ghi sổ mới ${hau}`);
  });
  p.close();
}
// ---- 8b. Phiếu của đơn cách cũ đã có «Công ty trả» (ADR-0290) ----
for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
  const p = await moTrang(KT, `/order?phieu=1&id=${Z2.id}`, khung);
  await p.waitFor(`!!document.querySelector('[data-so="con-lai"]')`, "Phiếu của Z2", 15000);
  await b.step(`${hau}-phieu-tra-cu`, `${hau}: Phiếu của đơn cách cũ sau khi Công ty trả lại 250.000 — bốn dòng cộng ra đúng số còn lại 1.000.000`, async () => {
    await sleep(300);
    assert.equal(await p.ev(mucGap), GAP_MO_SAN, "ADR-0295 Đ-D2: phiếu không có mã QR ⇒ mục gập mở sẵn, hộp giữ tên phiếu");
    assert.deepEqual([await p.ev(chu('[data-so="tong"]')), await p.ev(chu('[data-so="da-thu"]')), await p.ev(chu('[data-so="da-tra-lai"]')), await p.ev(chu('[data-so="con-lai"]'))],
      ["Tổng công nợ: 5.000.000 ₫", "Đã thu: 6.250.000 ₫", "Tour Đảo đã trả lại đối tác: 250.000 ₫", "Tour Đảo cần trả lại đối tác: 1.000.000 ₫"]);
    await chup(p, `12-phieu-cong-ty-tra-${hau}`, khung);
  });
  p.close();
}
// ---- 8c. Trang đơn của ĐỐI TÁC (ADR-0289) khi đơn đã có khoản trả lại: còn nợ thì «Quét QR thanh toán»; Tour Đảo nợ lại hoặc đã trả hết thì «Xem phiếu công nợ» ----
{
  const congTy = sql("SELECT party_id AS p FROM v_pty_owner_company LIMIT 1")[0].p; // có tài khoản nhận tiền thì phiếu mới có mã QR
  dung(await call(CHU, "PUT", `/api/parties/${congTy}/tai-khoan-nhan-tien`, { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null }), 200, "tài khoản nhận tiền");
  const mo = async (ai, o, ten, nut, dong) => {
    const p = await moTrang(ai, `/order?id=${o.id}`, MOB);
    await p.waitFor(`!!document.querySelector('[data-action="cong-no-dai-ly"]')`, "nút phiếu của đối tác", 15000);
    await b.step(ten, `390: đối tác xem đơn — «${dong}», nút «${nut}» ngay dưới`, async () => {
      assert.equal(await p.ev(chu('[data-action="cong-no-dai-ly"]')), nut);
      assert.equal(await p.ev(chu('[data-khoi="no-doi-tac"]')), dong);
      await p.ev(bam('[data-action="cong-no-dai-ly"]'));
      await p.waitFor(`!!document.querySelector('[data-so="con-lai"]')`, "phiếu mở", 8000);
      await sleep(400);
      assert.equal(await p.ev(`document.querySelector('.qr-khung canvas').hidden`), nut !== "Quét QR thanh toán", "chỉ còn nợ mới có mã QR");
      assert.equal(await p.ev(mucGap), nut === "Quét QR thanh toán" ? GAP_DONG : GAP_MO_SAN, "ADR-0295 Đ-D2: có mã thì mục gập đóng sẵn, không có mã thì mở sẵn");
      await chup(p, `15-doi-tac-${ten}`, MOB);
    });
    p.close();
  };
  await mo(DL.Z, Z2, "tra-mot-phan", "Xem phiếu công nợ", "Tour Đảo cần trả lại đối tác 1.000.000 ₫");
  dung(await call(KT2, "POST", "/api/ledger/settlements", { chieu: "tra", partyId: BEN.Z, phanBo: [{ orderId: Z2.id, soTien: 1_000_000 }] }), 201, "Công ty trả nốt 1.000.000");
  await mo(DL.Z, Z2, "tra-het", "Xem phiếu công nợ", "Bạn còn phải trả Tour Đảo 0 ₫");
  const y = await call(KT2, "POST", "/api/ledger/adjustments", { loai: "dieu_chinh", orderId: Z2.id, benNo: BEN.Z, benDuocNo: congTy, soTien: 200_000, loaiDong: "HELD", lyDo: "Điều chỉnh theo biên bản đối soát" });
  dung(y, 201, "yêu cầu điều chỉnh 200.000");
  dung(await call(CHU, "POST", `/api/ledger/adjustment-requests/${y.json.yeuCauId}/approve`), 201, "duyệt điều chỉnh");
  await mo(DL.Z, Z2, "no-tang-lai", "Quét QR thanh toán", "Bạn còn phải trả Tour Đảo 200.000 ₫");
}
// ---- 9. Danh sách dài, tên không dấu cách, nhóm khách lẻ có số: nhân bản câu trả lời THẬT của máy chủ ngay trong trang (không dựng 60 đối tác) ----
for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
  const p = await env.openPage(khung);
  const c = await env.login(KT);
  await p.send("Network.setCookie", { name: c.name, value: c.value, url: env.base, httpOnly: true });
  await p.send("Page.addScriptToEvaluateOnNewDocument", { source: `(() => { const goc = window.fetch; window.fetch = async (u, i) => {
    const r = await goc(u, i);
    if (new URL(String(u && u.url ? u.url : u), location.href).pathname !== '/api/ledger/doi-tac-no') return r;
    const d = await r.json(); const mau = d.doiTac[0];
    const ban = (k, ten) => ({ ...mau, partyId: 'ban-' + k, ten, don: Array.from({ length: 35 }, (_, j) => ({ ...mau.don[0], orderId: 'don-' + k + '-' + j, maDon: 'TD-' + k + '-' + j })) });
    d.khachLe = { no: 700000, tong: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 700000, canTraLai: 0, cho: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0 } }, hang: [{ ...ban('le', 'Khách Lẻ Thử'), no: 700000, quaHan: 0, traSau: 0, thanhToanNgay: 700000 }] };
    d.doiTac = [ban('dai', 'CongTyLuHanhVaDichVuDuLichBienDaoKhongCoDauCachNaoTrongTenCaHayQuaDaiChoManHinh'), { ...ban('tra', 'Chỉ Cần Trả Lại'), no: 0, traSau: 0, thanhToanNgay: 0, quaHan: 0, choXacNhan: 0, canTraLai: 70000 }, ...Array.from({ length: 59 }, (_, k) => ban(k, 'Đối Tác Số ' + k))];
    d.tong.cho.quaHan = 100000;
    return new Response(JSON.stringify(d), { status: 200, headers: { 'content-type': 'application/json' } }); }; })()` });
  await p.send("Page.navigate", { url: `${env.base}/so-cong-no#doi-tac-no` });
  await p.waitFor(`document.querySelectorAll('#dtn-ds [data-doi-tac]').length === 50`, "50 hàng đầu", 15000);
  await b.step(`${hau}-dai`, `${hau}: tên không dấu cách ngắt được; «Xem thêm» bên và đơn đưa tiêu điểm tới dòng mới; lọc «Khách lẻ» thì ô tổng khớp danh sách`, async () => {
    const vua = "[...document.querySelectorAll('#scn-the-no strong, #scn-the-no h2')].filter((x) => x.getClientRects().length).every((x) => x.scrollWidth <= x.clientWidth + 1 || getComputedStyle(x).display === 'inline')";
    assert.deepEqual([await p.ev(noOverflowX), await p.ev(vua)], [true, true]);
    assert.equal(await p.ev(chu('#dtn-ds [data-doi-tac="ban-tra"]')), "Chỉ Cần Trả Lại Cần trả lại 70.000 ₫ 1 đơn", "đối tác không nợ gì: không hiện 0 ₫ in đậm");
    const [mauSo, mauPhu, mauNhat] = await p.ev(`(() => { const o = document.querySelector('#dtn-tong [data-o-tong="quaHan"]'); const c = (e) => getComputedStyle(e).color; return [c(o.querySelector('dd')), c(o.querySelector('dd.o-phu')), c(o.querySelector('dt'))]; })()`);
    assert.ok(mauPhu === mauNhat && mauSo !== mauPhu, `dòng phụ của ô «Quá hạn» màu nhạt, không đỏ: ${mauSo} / ${mauPhu}`);
    await chup(p, `14-chi-can-tra-lai-${hau}`, khung);
    const bamThem = (goc) => p.ev(`(() => { const el = [...document.querySelectorAll('${goc} button')].find((x) => x.innerText.startsWith('Xem thêm')); el.click(); return true; })()`);
    await bamThem("#dtn-ds");
    assert.deepEqual([await p.ev("document.querySelectorAll('#dtn-ds [data-doi-tac]').length"), await p.ev("[...document.querySelectorAll('#dtn-ds [data-doi-tac]')].indexOf(document.activeElement)")], [61, 50]);
    assert.equal(await p.ev(bam('#dtn-ds [data-doi-tac="ban-dai"]')), true);
    await sleep(300);
    assert.deepEqual([await p.ev(noOverflowX), await p.ev(vua), await p.ev("document.activeElement.tagName")], [true, true, "H2"]);
    await chup(p, `11-ten-dai-${hau}`, khung);
    await bamThem("#dtn-ct-khu");
    assert.equal(await p.ev("document.activeElement.innerText"), "TD-dai-30", "tiêu điểm ở đơn đầu tiên vừa hiện thêm");
    await p.ev("history.back()");
    await p.waitFor("!document.querySelector('#dtn-ds-khu').hidden", "Back về danh sách", 5000);
    assert.equal(await p.ev("document.activeElement.dataset.doiTac"), "ban-dai", "nút Back của trình duyệt cũng trả tiêu điểm về hàng vừa rời");
    assert.equal(await p.ev(bamLoc("Khách lẻ")), true);
    await sleep(200);
    assert.deepEqual([await p.ev(tenHang), await p.ev(chu("#dtn-tong"))], [["Khách Lẻ Thử"], "Quá hạn 0 ₫ Trả sau trong hạn 0 ₫ Thanh toán ngay chưa trả 700.000 ₫ Tour Đảo cần trả lại đối tác 0 ₫"]);
  });
  p.close();
} } finally { await env.stop(); }
b.xong();
