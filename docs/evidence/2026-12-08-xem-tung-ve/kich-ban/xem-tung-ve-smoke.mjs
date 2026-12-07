// «Từng vé của đơn» và «Xoá nhiều đơn» tự bỏ lượt quét (đặc tả docs/superpowers/specs/2026-12-08-xem-tung-ve-cua-don.md, bản 3.77) trên Chrome thật, D1 tạm,
// khổ 390 + 1280 (ảnh chỉ nằm trên máy — ADR-0215 Đ3). Khuôn: docs/evidence/2026-12-07-xoa-nhieu-don-dot-2/kich-ban/xoa-nhieu-dot-2-smoke.mjs. Tên, SĐT đều GIẢ.
// Mỗi khổ: một đơn đã xác nhận giữ HAI vé Tour Đảo đã gửi khách (gieo SQL), MỘT vé có lượt quét «đã dùng» của Kế toán thử.
//   a) Quản trị hệ thống mở trang đơn: khối «Từng vé của đơn» có 2 dòng; vé đã dùng ghi «Đã dùng lúc … · người quét: Kế Toán …» kèm nút «Bỏ lượt quét»; vé kia không có nút;
//      có lời khuyên «bỏ lượt quét trước… huỷ đơn»; KHÔNG có nút «Huỷ vé» (đơn đang xác nhận).
//   b) «Bỏ lượt quét» → hộp lý do → gõ lý do → «Bỏ lượt quét»: dòng hết «Đã dùng lúc», lượt quét còn trong dữ liệu mang dấu đã bỏ.
//   c) Kế toán mở cùng trang: thấy danh sách, KHÔNG có nút «Bỏ lượt quét» (vé đã quét lại cho bước này).
//   d) Quản trị hệ thống «Xoá nhiều đơn» trên đơn đó: hộp báo máy bỏ lượt quét trước; kết quả «Đã xoá 1 đơn (1 đơn máy huỷ trước). Đã bỏ 1 lượt quét của 1 đơn. …», nhóm
//      «Đã bỏ lượt quét»; lượt mang lý do «Xoá nhiều đơn: máy bỏ lượt quét…», người bỏ là Quản trị hệ thống; hai vé thành «Đã huỷ».
// Trình duyệt dùng chung kho cookie: tài khoản của bước nào thì mở trang của bước đó SAU CÙNG (env.as đặt cookie riêng trước khi mở).
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-08-xem-tung-ve/kich-ban/xem-tung-ve-smoke.mjs
import "./dat-out.mjs";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { CHU, MOB, OUT, assert, axeNote, boDem, dungMoiTruong, fetchTrang, noCode, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";

const _AXE = process.env.AXE_JS ? readFileSync(process.env.AXE_JS, "utf8") : null;
const axe = async (p, label) => {
  if (!_AXE) return;
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${_AXE}\n;true`);
  const v = await p.ev(`axe.run({ exclude: [['#topbar']] }).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help, target: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) })))`);
  assert.deepEqual(v.filter((x) => x.impact === "critical" || x.impact === "serious"), [], `axe (${label})`);
};

const RONG = { width: 1280, height: 860, mobile: false };
const BH = { name: "Bán Hàng Từng Vé", phone: "0900000881", pin: "246881", permissions: ["SALES"] };
const KT = { name: "Kế Toán Từng Vé", phone: "0900000882", pin: "246882", permissions: ["ACCOUNTING"] };
const LOC = "a941dd7d-faab-4098-9ab9-1df7fa6dd551"; // Bến tàu du lịch Nha Trang (migration 0010)
const NGAY = vnDate(3);
const { env, call } = await dungMoiTruong([CHU, BH, KT]);
const b = boDem("XEM TUNG VE (trang đơn, Đơn hàng)");
mkdirSync(join(OUT, "anh"), { recursive: true });
const dung = (r, ma, viec) => assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
const q = (s) => s.replace(/'/g, "''");
const chupKhung = async (p, ten) => {
  await sleep(450);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(r.result.data, "base64"));
};
const chu = (sel) => `((el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null)(document.querySelector(${JSON.stringify(sel)}))`;
const nutTrongDay = (nhan) => `(() => { const b = [...document.querySelectorAll('.sheet-root .sheet-foot button')].find((x) => x.innerText.trim() === ${JSON.stringify(nhan)}); return b ? { co: true, tat: b.disabled } : { co: false }; })()`;
const bamTrongDay = (nhan) => `(() => { const b = [...document.querySelectorAll('.sheet-root .sheet-foot button')].find((x) => x.innerText.trim() === ${JSON.stringify(nhan)} && !x.disabled); if (!b) return false; b.click(); return true; })()`;
const loiConsole = (p, ten) => assert.deepEqual(p.consoleErrors.filter((e) => !/40[349]|410|Gone|Not Found/.test(e)), [], `${ten}: lỗi console ${JSON.stringify(p.consoleErrors)}`);
/** `noCode` của dp-lib, nhưng bỏ số sê-ri vé (VE_ + 8 chữ hoa): số này được hiện có chủ đích như ở Kho vé (ADR-0217; không bí mật). */
const noCodeTruSeri = noCode.replace("document.querySelector('main').innerText", "document.querySelector('main').innerText.replace(/\\bVE_[A-Z]{8}\\b/g, '')");
const idCua = (tk) => env.sql(`SELECT id FROM staff WHERE phone = '${tk.phone}'`)[0].id;

async function lap(ten, sdt) {
  const r = await call(BH, "POST", "/api/orders", {
    customerName: ten, customerPhone: sdt, customerEmail: "", customerNote: "", discount: 0, depositAmount: 0, depositMethod: null, paymentNote: "",
    services: [{ kind: "catalog", catalogCode: "TTB06", pickupChoice: "DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 800000 }, departDate: NGAY,
      legs: [{ direction: "OUT", pickupDate: NGAY, pickupTime: "09:00", pickupLocationId: null, pickupPlace: `Khách sạn Thử ${ten}`, dropoffLocationId: LOC, dropoffPlace: "" }] }],
    passengers: [],
  });
  dung(r, 201, `lập đơn ${ten}`);
  dung(await call(BH, "POST", `/api/orders/${r.json.order.id}/status`, { status: "confirmed" }), 200, `xác nhận ${ten}`);
  return { id: r.json.order.id, ma: r.json.order.orderCode, ten };
}
/** Hai vé Tour Đảo đã gửi khách (gieo SQL, khuôn ganVe của đợt 2; số sê-ri do trigger 0177 cấp). Trả số sê-ri theo thứ tự chỗ. */
function ganHaiVe(d, tag) {
  const at = new Date().toISOString();
  const dv = env.sql(`SELECT id FROM order_service WHERE order_id = '${q(d.id)}'`)[0].id;
  env.sql(`INSERT INTO vdt_batch (id, catalog_code, pax_group, printed_name, status, source, created_at, updated_at) VALUES ('lo-${tag}', 'TTB06', 'ADULT', 'Vé thử', 'ACTIVE', 'TOUR_DAO', '${at}', '${at}')`);
  for (const i of [1, 2]) {
    env.sql(`INSERT INTO vdt_ticket (id, batch_id, ticket_code, valid_from, valid_to, storage_key, content_kind, byte_size, content_hash, stored_at, status, created_at, updated_at)
        VALUES ('ve-${tag}${i}', 'lo-${tag}', 'BI.MAT.${tag}${i}', '2026-01-01', '2099-12-31', 'k-${tag}${i}', 'image/png', 10, 'h-${tag}${i}', '${at}', 'AVAILABLE', '${at}', '${at}');
      UPDATE vdt_ticket SET status = 'ALLOCATED' WHERE id = 've-${tag}${i}';
      INSERT INTO vdt_allocation (id, ticket_id, order_id, order_service_id, pax_group, slot_no, allocated_at, revealed_at, created_at, updated_at)
        VALUES ('pb-${tag}${i}', 've-${tag}${i}', '${q(d.id)}', '${q(dv)}', 'ADULT', ${i}, '${at}', '${at}', '${at}', '${at}')`);
  }
  return [1, 2].map((i) => env.sql(`SELECT serial FROM vdt_ticket WHERE id = 've-${tag}${i}'`)[0].serial);
}
/** Lượt quét «đã dùng» chưa bỏ của vé thứ nhất, người quét là Kế toán thử. */
function quetVe(d, tag) {
  const at = new Date().toISOString();
  const dv = env.sql(`SELECT id FROM order_service WHERE order_id = '${q(d.id)}'`)[0].id;
  env.sql(`INSERT INTO vdt_scan (id, ticket_id, allocation_id, order_id, order_service_id, ket_qua, so_khach, scanned_at, scanned_by, created_at, updated_at)
    VALUES ('${randomUUID()}', 've-${tag}1', 'pb-${tag}1', '${q(d.id)}', '${q(dv)}', 'DA_TINH', 1, '${at}', '${q(idCua(KT))}', '${at}', '${at}')`);
}
const dongVe = (soSeri) => `[...document.querySelectorAll('[data-khoi="tung-ve"] .dong')].find((x) => x.dataset.soSeri === ${JSON.stringify(soSeri)})`;

try {
  const luot = async (khung, nhan, d, seri) => {
    const p = await env.as(CHU, `/order?id=${d.id}`, khung);
    await b.step(`${nhan}a`, `${khung.width} Quản trị hệ thống: «Từng vé của đơn» có 2 vé; vé đã dùng ghi giờ, người quét, có «Bỏ lượt quét»; không có «Huỷ vé» (đơn đang xác nhận)${axeNote()}`, async () => {
      await p.waitFor(`!!document.querySelector('[data-khoi="tung-ve"]')`, "khối Từng vé của đơn", 20000);
      assert.equal(await p.ev(`document.querySelectorAll('[data-khoi="tung-ve"] .dong').length`), 2);
      const d1 = await p.ev(`${dongVe(seri[0])}.innerText.replace(/\\s+/g, ' ')`);
      assert.ok(/Đã dùng lúc \d\d:\d\d ngày .* · người quét: Kế Toán Từng Vé/.test(d1), d1);
      assert.ok(await p.ev(`!!${dongVe(seri[0])}.querySelector('[data-action="bo-luot-quet"]')`), "vé đã dùng có nút Bỏ lượt quét");
      assert.ok(await p.ev(`!${dongVe(seri[1])}.querySelector('[data-action="bo-luot-quet"]')`), "vé chưa dùng không có nút");
      assert.equal(await p.ev(`document.querySelectorAll('[data-khoi="tung-ve"] [data-action="huy-ve"]').length`), 0, "đơn đang xác nhận: không Huỷ vé từng dòng");
      assert.ok((await p.ev(chu('[data-khoi="loi-khuyen-go-ve"]'))).includes("bỏ lượt quét trước, rồi mới huỷ được đơn"));
      assert.ok(await p.ev(noOverflowX), "không tràn ngang");
      assert.equal(await p.ev(noCodeTruSeri), "", "không lộ mã thô");
      assert.ok(!(await p.ev("document.body.innerText")).includes("BI.MAT."), "không lộ mã vé");
      await p.ev(`document.querySelector('[data-khoi="tung-ve"]').scrollIntoView({ block: "center" })`);
      await chupKhung(p, `${nhan}a-tung-ve-${khung.width}`);
      await axe(p, `từng vé ${khung.width}`);
    });
    await b.step(`${nhan}b`, `${khung.width} «Bỏ lượt quét» → hộp lý do → bỏ xong: dòng hết «Đã dùng lúc»; lượt còn trong dữ liệu, mang dấu đã bỏ`, async () => {
      await p.ev(`${dongVe(seri[0])}.querySelector('[data-action="bo-luot-quet"]').click()`);
      await p.waitFor(`(${nutTrongDay("Bỏ lượt quét")}).co`, "hộp lý do", 8000);
      await p.ev(`(() => { const o = document.querySelector('.sheet-root input.o'); o.value = 'Khách đổi ngày đi'; o.dispatchEvent(new Event('input', { bubbles: true })); })()`);
      await chupKhung(p, `${nhan}b-hop-bo-luot-${khung.width}`);
      assert.ok(await p.ev(bamTrongDay("Bỏ lượt quét")));
      await p.waitFor(`!document.querySelector('.sheet-root .sheet') && !!${dongVe(seri[0])} && !${dongVe(seri[0])}.innerText.includes('Đã dùng lúc')`, "dòng đổi sau khi bỏ", 15000);
      const l = env.sql(`SELECT voided_at, voided_by, void_reason FROM vdt_scan WHERE ticket_id = 've-${nhan}1'`)[0];
      assert.ok(l.voided_at && l.voided_by === idCua(CHU) && l.void_reason === "Khách đổi ngày đi", JSON.stringify(l));
      await chupKhung(p, `${nhan}b-sau-bo-luot-${khung.width}`);
      loiConsole(p, `${khung.width} bỏ lượt`);
    });
    quetVe(d, nhan); // quét lại cho bước Kế toán và bước xoá nhiều
    const k = await env.as(KT, `/order?id=${d.id}`, khung);
    await b.step(`${nhan}c`, `${khung.width} Kế toán: thấy «Từng vé của đơn» nhưng KHÔNG có «Bỏ lượt quét»`, async () => {
      await k.waitFor(`!!document.querySelector('[data-khoi="tung-ve"]')`, "khối Từng vé của đơn", 20000);
      assert.ok((await k.ev(`${dongVe(seri[0])}.innerText`)).includes("Đã dùng lúc"));
      assert.equal(await k.ev(`document.querySelectorAll('[data-action="bo-luot-quet"]').length`), 0);
      await k.ev(`document.querySelector('[data-khoi="tung-ve"]').scrollIntoView({ block: "center" })`);
      await chupKhung(k, `${nhan}c-ke-toan-${khung.width}`);
    });
    const o = await env.as(CHU, "/orders", khung);
    await b.step(`${nhan}d`, `${khung.width} Xoá nhiều đơn: hộp báo bỏ lượt quét trước; kết quả «Đã bỏ 1 lượt quét của 1 đơn», nhóm «Đã bỏ lượt quét»; lượt mang lý do máy, hai vé Đã huỷ${axeNote()}`, async () => {
      await o.waitFor(`[...document.querySelectorAll('[data-action="chon-nhieu"]')].some((x) => x.getClientRects().length > 0)`, "nút Chọn nhiều đơn", 15000);
      await o.waitFor(`document.body.innerText.includes(${JSON.stringify(d.ten)})`, "danh sách có đơn thử", 15000);
      await o.ev(`[...document.querySelectorAll('[data-action="chon-nhieu"]')].find((x) => x.getClientRects().length > 0).click()`);
      await o.waitFor(`!!document.querySelector('.sheet-root label.chon-dong')`, "bảng chọn", 8000);
      assert.equal(await o.ev(`(() => { let n = 0; for (const x of document.querySelectorAll('.sheet-root label.chon-dong')) if (x.innerText.includes(${JSON.stringify(d.ma)})) { x.querySelector('input').click(); n++; } return n; })()`), 1);
      await o.ev(`document.querySelector('[data-action="xoa-da-chon"]').click()`);
      await o.waitFor(`(${nutTrongDay("Xoá")}).co`, "hộp xác nhận", 8000);
      const hop = await o.ev(chu(".sheet-root .sheet-body"));
      assert.ok(hop.includes("máy bỏ lượt quét trước (lượt vẫn lưu, ghi «đã bỏ»)"), hop);
      await chupKhung(o, `${nhan}d-hop-xac-nhan-${khung.width}`);
      assert.ok(await o.ev(bamTrongDay("Xoá")));
      await o.waitFor(`(() => { const x = ${nutTrongDay("Đóng")}; return x.co && !x.tat; })()`, "xoá xong", 45000);
      const than = await o.ev(chu(".sheet-root .sheet-body"));
      assert.ok(than.startsWith("Đã xoá 1 đơn (1 đơn máy huỷ trước). Đã bỏ 1 lượt quét của 1 đơn. Bỏ qua 0 đơn."), than);
      assert.ok(than.includes(`Đã bỏ lượt quét ${d.ma} · ${d.ten}: 1 lượt`), than);
      assert.ok(await o.ev(noOverflowX), "không tràn ngang");
      assert.equal(await o.ev(noCode), "", "không lộ mã thô");
      await chupKhung(o, `${nhan}d-ket-qua-${khung.width}`);
      await axe(o, `kết quả ${khung.width}`);
      const l = env.sql(`SELECT voided_by, void_reason FROM vdt_scan WHERE ticket_id = 've-${nhan}1' AND voided_at IS NOT NULL ORDER BY voided_at DESC`)[0];
      assert.equal(l.voided_by, idCua(CHU));
      assert.equal(l.void_reason, "Xoá nhiều đơn: máy bỏ lượt quét để huỷ đơn trước khi xoá");
      assert.equal(Number(env.sql(`SELECT count(*) AS n FROM vdt_scan WHERE ticket_id = 've-${nhan}1'`)[0].n), 2, "hai lượt quét vẫn còn trong dữ liệu");
      for (const i of [1, 2]) assert.equal(env.sql(`SELECT status FROM vdt_ticket WHERE id = 've-${nhan}${i}'`)[0].status, "VOID", "vé đã gửi khách thành Đã huỷ");
      assert.ok(!(await fetchTrang(o, "GET", "/api/orders?limit=100")).text.includes(d.ma), "đơn đã rời danh sách");
      loiConsole(o, `${khung.width} xoá nhiều`);
    });
  };

  // Lập CẢ HAI đơn trước mọi lệnh SQL gieo: `env.sql` chạy đồng bộ, chặn vòng sự kiện ~1–2 giây ⇒ máy chủ đóng kết nối giữ sẵn, lời `call` kế tiếp gặp ECONNRESET
  // (đã gặp ba lần 08/12; tests/e2e/lib.mjs `sql` ghi cùng nguyên nhân). Trình duyệt mở kết nối mới nên không vướng.
  const dHep = await lap("Khách Từng Vé Hẹp", "0903 881 001");
  const dRong = await lap("Khách Từng Vé Rộng", "0903 881 002");
  const seriHep = ganHaiVe(dHep, "1");
  quetVe(dHep, "1");
  const seriRong = ganHaiVe(dRong, "2");
  quetVe(dRong, "2");
  await luot(MOB, "1", dHep, seriHep);
  await luot(RONG, "2", dRong, seriRong);
} finally {
  b.xong();
  await env.stop();
}
