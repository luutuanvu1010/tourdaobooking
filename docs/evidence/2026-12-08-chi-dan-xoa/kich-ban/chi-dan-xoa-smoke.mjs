// Nút «Xoá» ở chế độ «Xem như vai trò» và chỉ dẫn khi xoá bị vướng (đặc tả docs/superpowers/specs/2026-12-08-nut-xoa-va-chi-dan-khi-vuong.md, ADR-0244 proposed, bản 3.80)
// trên Chrome thật, D1 tạm, khổ 390 + 1280 (ảnh chỉ nằm trên máy — ADR-0215 Đ3). Khuôn: docs/evidence/2026-12-08-xem-tung-ve/kich-ban/xem-tung-ve-smoke.mjs. Tên, SĐT đều GIẢ.
// Đầu kịch bản: Quản trị hệ thống BẬT công tắc «Quyền xoá» của vai Quản trị (lệnh thật, có xem trước) — dùng cho bước c (xem như).
// Mỗi khổ:
//   a) Quản trị hệ thống xoá tài khoản Bán hàng thử còn đơn do mình lập chưa xong ⇒ hộp hiện «Chưa xoá được…», một mục với nút «Mở Đơn hàng» (/orders); bấm nút ⇒ sang
//      màn Đơn hàng; tài khoản vẫn còn.
//   b) Quản trị (tài khoản THẬT) mở đơn có tiền: «⋯» có «Xoá»; bấm ⇒ mục nói chỉ Quản trị hệ thống xoá được, kèm cảnh báo chữ đỏ «chạm tiền», KHÔNG có nút «Mở …».
//   c) Quản trị hệ thống «Xem như vai trò» Quản trị (công tắc bật) mở đơn không tiền ⇒ «⋯» có «Xoá». Tắt công tắc, tải lại ⇒ không còn. Bật lại, thoát xem như.
// Trình duyệt dùng chung kho cookie: tài khoản của bước nào thì mở trang của bước đó SAU CÙNG (env.as đặt cookie riêng trước khi mở).
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-08-chi-dan-xoa/kich-ban/chi-dan-xoa-smoke.mjs
import "./dat-out.mjs";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CHU, MOB, OUT, assert, axeNote, boDem, dungMoiTruong, noCode, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";

const _AXE = process.env.AXE_JS ? readFileSync(process.env.AXE_JS, "utf8") : null;
const axe = async (p, label) => {
  if (!_AXE) return;
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${_AXE}\n;true`);
  const v = await p.ev(`axe.run({ exclude: [['#topbar']] }).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help })))`);
  assert.deepEqual(v.filter((x) => x.impact === "critical" || x.impact === "serious"), [], `axe (${label})`);
};

const RONG = { width: 1280, height: 860, mobile: false };
const BH = { name: "Bán Hàng Chỉ Dẫn", phone: "0900000891", pin: "246891", permissions: ["SALES"] };
const KT = { name: "Kế Toán Chỉ Dẫn", phone: "0900000892", pin: "246892", permissions: ["ACCOUNTING"] };
// Tài khoản dựng sẵn là «kiểu cũ» (chưa gán vai trò) nên KHÔNG nhận Quyền xoá qua công tắc (ADR-0240 Đ5) — cấp thẳng như «Cộng thêm».
const QT = { name: "Quản Trị Chỉ Dẫn", phone: "0900000893", pin: "246893", permissions: ["ADMIN", "DATA_TRASH"] };
const LOC = "a941dd7d-faab-4098-9ab9-1df7fa6dd551"; // Bến tàu du lịch Nha Trang (migration 0010)
const NGAY = vnDate(3);
const { env, call } = await dungMoiTruong([CHU, BH, KT, QT]);
const b = boDem("CHI DAN XOA (xem như vai trò, hộp Xoá bị vướng)");
mkdirSync(join(OUT, "anh"), { recursive: true });
const dung = (r, ma, viec) => assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
const chupKhung = async (p, ten) => {
  await sleep(450);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(r.result.data, "base64"));
};
const bamTrongDay = (nhan) => `(() => { const b = [...document.querySelectorAll('.sheet-root .sheet-foot button')].find((x) => x.innerText.trim() === ${JSON.stringify(nhan)} && !x.disabled); if (!b) return false; b.click(); return true; })()`;
const loiConsole = (p, ten) => assert.deepEqual(p.consoleErrors.filter((e) => !/40[349]|410|Gone|Not Found/.test(e)), [], `${ten}: lỗi console ${JSON.stringify(p.consoleErrors)}`);
const chiDan = `(() => { const ul = document.querySelector('.sheet .hop-chi-dan:not([hidden]) .chi-dan-xoa'); if (!ul) return null; return [...ul.children].map((li) => ({ chu: li.innerText.replace(/\\s+/g, ' ').trim(), canhBao: li.querySelector('.chi-dan-canh-bao')?.innerText.trim() ?? null, nut: li.querySelector('a.nut') ? { nhan: li.querySelector('a.nut').innerText.trim(), href: li.querySelector('a.nut').getAttribute('href') } : null })); })()`;
const coNutXoaDon = `(() => { const n = [...document.querySelectorAll('main .hh-viec-khac')].find((x) => x.getClientRects().length > 0); if (!n) return 'chua'; n.click(); return 'mo'; })()`;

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
/** Bật / tắt công tắc «Quyền xoá» của vai Quản trị bằng lệnh thật (xem trước rồi lưu). */
async function congTacQuanTri(bat) {
  const xem = await call(CHU, "GET", `/api/staff/quyen-xoa-theo-vai/xem-truoc?vaiTro=ADMIN&bat=${bat ? 1 : 0}`);
  dung(xem, 200, "xem trước công tắc");
  dung(await call(CHU, "PUT", "/api/staff/quyen-xoa-theo-vai", { vaiTro: "ADMIN", bat, xemTruoc: xem.json }), 200, `${bat ? "bật" : "tắt"} công tắc Quản trị`);
}
/** Mở «⋯» của trang đơn, trả có «Xoá» trong bảng hay không (đóng bảng sau khi xem). */
async function coXoaTrongBaCham(p) {
  await p.waitFor(`${coNutXoaDon} === 'mo'`, "nút «⋯» của đơn", 20000);
  await p.waitFor(`!!document.querySelector('.sheet-root .sheet')`, "bảng «⋯»", 8000);
  await sleep(300);
  return await p.ev(`!!document.querySelector('.sheet-root [data-action="xoa-don"]')`);
}

try {
  await congTacQuanTri(true);
  const dsCho = { 1: await lap("Khách Chỉ Dẫn Hẹp", "0903 891 001"), 2: await lap("Khách Chỉ Dẫn Rộng", "0903 891 002") };
  const tien = { 1: await lap("Khách Có Tiền Hẹp", "0903 891 003"), 2: await lap("Khách Có Tiền Rộng", "0903 891 004") };
  const tron = { 1: await lap("Khách Không Tiền Hẹp", "0903 891 005"), 2: await lap("Khách Không Tiền Rộng", "0903 891 006") };
  for (const k of [1, 2]) dung(await call(KT, "POST", `/api/orders/${tien[k].id}/payments`, { soTien: 300000, hinhThuc: "CASH", nguoiThu: "cong_ty" }), 201, "ghi khoản thu");
  assert.ok((await call(QT, "GET", "/api/auth/me")).json.staff.permissions.includes("DATA_TRASH"), "Quản trị thử có Quyền xoá");

  for (const [khung, nhan] of [[MOB, "1"], [RONG, "2"]]) {
    const p = await env.as(CHU, "/staff", khung);
    await b.step(`${nhan}a`, `${khung.width} Xoá tài khoản còn đơn dở: mục chỉ dẫn có nút «Mở Đơn hàng»; bấm ⇒ sang Đơn hàng; tài khoản còn${axeNote()}`, async () => {
      const pham = khung.width < 700 ? "#list-cards .dong" : "#list tr";
      const tim = `[...document.querySelectorAll(${JSON.stringify(pham)})].find((x) => x.innerText.includes(${JSON.stringify(BH.name)}) && x.getClientRects().length > 0)?.querySelector('[data-action="xoa-tai-khoan"]')`;
      await p.waitFor(`!!(${tim})`, "nút Xoá của tài khoản Bán hàng thử", 20000);
      await p.ev(`(${tim}).click()`);
      await p.waitFor(`!!document.querySelector('.sheet[role="alertdialog"]')`, "hộp Xoá tài khoản", 8000);
      assert.ok(await p.ev(bamTrongDay("Xoá")));
      await p.waitFor(`!!(${chiDan})`, "khối chỉ dẫn", 20000);
      assert.match(await p.ev(`document.querySelector('.sheet .hop-ly-do-loi').innerText`), /^Chưa xoá được\. Làm xong các việc dưới đây rồi bấm «Xoá» lại\.$/);
      const ds = await p.ev(chiDan);
      const don = ds.find((x) => /đơn do chính người này lập/.test(x.chu));
      assert.ok(don, JSON.stringify(ds));
      assert.deepEqual(don.nut, { nhan: "Mở Đơn hàng", href: "/orders" });
      assert.ok(await p.ev(noOverflowX), "không tràn ngang");
      assert.equal(await p.ev(noCode), "", "không lộ mã thô");
      await chupKhung(p, `${nhan}a-chi-dan-tai-khoan-${khung.width}`);
      await axe(p, `hộp chỉ dẫn ${khung.width}`);
      await p.ev(`[...document.querySelectorAll('.sheet .chi-dan-xoa a.nut')].find((a) => a.innerText.trim() === 'Mở Đơn hàng').click()`);
      await p.waitFor(`location.pathname === '/orders'`, "sang Đơn hàng", 20000);
      assert.equal(Number(env.sql(`SELECT count(*) AS n FROM stf_staff_trash WHERE restored_at IS NULL AND staff_id = (SELECT id FROM staff WHERE phone = '${BH.phone}')`)[0]?.n ?? 0), 0, "tài khoản không bị xoá");
      loiConsole(p, `${khung.width} chỉ dẫn tài khoản`);
    });

    const q = await env.as(QT, `/order?id=${tien[nhan].id}`, khung);
    await b.step(`${nhan}b`, `${khung.width} Quản trị thật: «⋯» có «Xoá»; đơn có tiền ⇒ mục nói nhờ Quản trị hệ thống, cảnh báo chạm tiền, không có nút «Mở …»`, async () => {
      assert.equal(await coXoaTrongBaCham(q), true, "Quản trị thật thấy «Xoá»");
      await q.ev(`document.querySelector('.sheet-root [data-action="xoa-don"]').click()`); // đơn có tiền: trang chặn sớm bằng hộp «Đóng» (không mở hộp lý do)
      const chiDanSom = chiDan.replace(".sheet .hop-chi-dan:not([hidden]) .chi-dan-xoa", ".sheet .chi-dan-xoa");
      await q.waitFor(`!!(${chiDanSom})`, "hộp chặn sớm có khối chỉ dẫn", 8000);
      assert.equal(await q.ev(`!!document.querySelector('.sheet input.o')`), false, "không mở hộp lý do");
      const ds = await q.ev(chiDanSom);
      assert.equal(ds.length, 1, JSON.stringify(ds));
      assert.match(ds[0].chu, /chỉ Quản trị hệ thống xoá được/);
      assert.match(ds[0].canhBao ?? "", /chạm tiền/);
      assert.equal(ds[0].nut, null);
      assert.equal(Number(env.sql(`SELECT count(*) AS n FROM ord_order_trash WHERE order_id = '${tien[nhan].id}'`)[0].n), 0, "đơn không bị xoá");
      await chupKhung(q, `${nhan}b-chi-dan-co-tien-${khung.width}`);
      loiConsole(q, `${khung.width} đơn có tiền`);
    });

    // Chế độ xem như gắn theo PHIÊN: lệnh bật / thoát và công tắc gọi TỪ CHÍNH trang (cùng phiên trình duyệt), không qua `call` (phiên khác).
    const x = await env.as(CHU, `/order?id=${tron[nhan].id}`, khung);
    const goiTrang = async (method, path, body) => x.ev(`fetch(${JSON.stringify(path)}, { method: ${JSON.stringify(method)}, headers: { "content-type": "application/json" }, body: ${body ? JSON.stringify(JSON.stringify(body)) : "undefined"} }).then(async (r) => ({ status: r.status, json: await r.json().catch(() => null) }))`);
    const congTacTrongTrang = async (bat) => {
      const xem = await goiTrang("GET", `/api/staff/quyen-xoa-theo-vai/xem-truoc?vaiTro=ADMIN&bat=${bat ? 1 : 0}`);
      assert.equal(xem.status, 200, "xem trước công tắc");
      assert.equal((await goiTrang("PUT", "/api/staff/quyen-xoa-theo-vai", { vaiTro: "ADMIN", bat, xemTruoc: xem.json })).status, 200, "đổi công tắc");
    };
    const moLaiTrang = async () => {
      await x.ev("location.reload()");
      await sleep(1200);
      await x.waitFor(`document.readyState === 'complete' && !!document.querySelector('main')`, "trang đơn tải lại", 20000);
    };
    await b.step(`${nhan}c`, `${khung.width} Xem như vai trò Quản trị: công tắc bật ⇒ có «Xoá»; tắt ⇒ không`, async () => {
      assert.equal((await goiTrang("POST", "/api/auth/xem-nhu-vai", { role: "ADMIN" })).status, 200, "bật xem như Quản trị");
      await moLaiTrang();
      await x.waitFor(`document.body.innerText.includes('Đang xem như vai trò Quản trị')`, "dải «Đang xem như»", 15000);
      assert.equal(await coXoaTrongBaCham(x), true, "công tắc bật: xem như Quản trị thấy «Xoá»");
      await chupKhung(x, `${nhan}c-xem-nhu-co-xoa-${khung.width}`);
      assert.equal((await goiTrang("DELETE", "/api/auth/xem-nhu-vai")).status, 200, "thoát xem như để tắt công tắc");
      await congTacTrongTrang(false);
      assert.equal((await goiTrang("POST", "/api/auth/xem-nhu-vai", { role: "ADMIN" })).status, 200, "xem như Quản trị lần hai");
      await moLaiTrang();
      assert.equal(await coXoaTrongBaCham(x), false, "công tắc tắt: xem như Quản trị không thấy «Xoá»");
      loiConsole(x, `${khung.width} xem như`);
    });
    await goiTrang("DELETE", "/api/auth/xem-nhu-vai");
    await congTacTrongTrang(true);
  }

  // d) Xoá dịch vụ còn đơn chưa xong (thay bước 5 của docs/evidence/2026-12-07-them-sua-xoa-dv/kich-ban/dich-vu-gia-smoke.mjs — câu «còn vướng» nay nằm trong khối chỉ dẫn).
  //    TTB06 có các đơn đã xác nhận ở trên ⇒ vướng `dv_don_chua_xong` ⇒ mục có nút «Mở Đơn hàng»; dịch vụ VẪN đang bán.
  const dongDv = (ma) => `document.querySelector('#list-cards > .dong[data-code="${ma}"]')`;
  const c = await env.as(CHU, "/catalog", MOB);
  await b.step("3d", `390 Xoá dịch vụ TTB06 còn đơn chưa xong: mục chỉ dẫn có nút «Mở Đơn hàng»; dịch vụ vẫn đang bán${axeNote()}`, async () => {
    await c.waitFor(`!!${dongDv("TTB06")}`, "dòng TTB06", 15000);
    await c.ev(`(() => { const b = ${dongDv("TTB06")}.querySelector('.dv-mo'); if (b.getAttribute('aria-expanded') !== 'true') b.click(); return true; })()`);
    await c.waitFor(`!${dongDv("TTB06")}.querySelector('.dv-mo-rong').hidden`, "phần mở rộng TTB06", 5000);
    await c.ev(`${dongDv("TTB06")}.querySelector('.dv-mo-rong .hh-viec > button[data-action="xoa-dich-vu"]').click()`);
    await c.waitFor(`!!document.querySelector('.sheet[role="alertdialog"] input.o')`, "hộp Xoá TTB06", 8000);
    assert.ok(await c.ev(bamTrongDay("Xoá")));
    await c.waitFor(`!!(${chiDan})`, "khối chỉ dẫn", 20000);
    const ds = await c.ev(chiDan);
    const don = ds.find((x) => /đơn có dịch vụ này chưa xong/.test(x.chu));
    assert.ok(don, JSON.stringify(ds));
    assert.deepEqual(don.nut, { nhan: "Mở Đơn hàng", href: "/orders" });
    assert.equal(await c.ev(noOverflowX), true);
    await chupKhung(c, "3d-chi-dan-dich-vu-390");
    await axe(c, "hộp chỉ dẫn dịch vụ 390");
    const t6 = (await call(CHU, "GET", "/api/catalog/admin")).json.items.find((x) => x.code === "TTB06");
    assert.equal(t6?.hidden, false, "TTB06 vẫn đang bán (cả lô Xoá lui)");
    loiConsole(c, "xoá dịch vụ còn vướng");
  });
} finally {
  b.xong();
  await env.stop();
}
