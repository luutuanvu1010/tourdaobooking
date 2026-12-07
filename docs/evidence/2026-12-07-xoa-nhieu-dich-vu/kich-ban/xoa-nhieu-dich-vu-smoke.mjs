// Xoá nhiều dịch vụ (đặc tả 2026-12-07-xoa-nhieu-dich-vu, chủ duyệt 07/12 «Duyệt cả hai»): màn «Dịch vụ & giá» (/catalog) trên Chrome thật, D1 tạm, ảnh 1280 + 390 (chỉ nằm trên máy — ADR-0215 Đ3).
// Khuôn: docs/evidence/2026-12-07-them-sua-xoa-dv/kich-ban/dich-vu-gia-smoke.mjs (dp-lib). Dữ liệu đi đường thật (route API), dựng HẾT trước khi mở trang; tên GIẢ.
//   1) 1280 + 390, Quản trị có «Quyền xoá» (không phải Quản trị hệ thống): tick một dịch vụ ⇒ thanh chọn có «Chuyển 1 dịch vụ», KHÔNG có «Xoá 1 dịch vụ».
//   2) 1280, Quản trị hệ thống: tick hai dịch vụ sạch + TTB06 (còn đơn nháp) ⇒ «Xoá 3 dịch vụ» ⇒ hộp «Xoá 3 dịch vụ?» với câu hộp xoá MỚI ⇒ «Xoá» ⇒ «Đã xoá 2 dịch vụ. Bỏ qua 1 dịch vụ.»,
//      mục «Bỏ qua» nêu TTB06 kèm câu còn vướng; «Đóng» ⇒ hai dịch vụ rời danh sách, TTB06 vẫn đang bán; máy chủ nhận cờ `nhieuDichVu`.
//   3) 390, Quản trị hệ thống: tick hai dịch vụ sạch ⇒ «Xoá 2 dịch vụ» ⇒ «Đã xoá 2 dịch vụ. Bỏ qua 0 dịch vụ.»; không tràn ngang.
// Chạy từ GỐC repo (worktree), sau `npm run build:web` (không cần mạng ngoài):
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-07-xoa-nhieu-dich-vu/kich-ban/xoa-nhieu-dich-vu-smoke.mjs
import "./dat-out.mjs";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNTS, CHU, MOB, OUT, assert, axeNote, boDem, dungMoiTruong, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";
import { CAU_HOI_XOA } from "../../../../src/shared/thung-rac.ts";

const _AXE = process.env.AXE_JS ? readFileSync(process.env.AXE_JS, "utf8") : null;
const axe = async (p, label) => {
  if (!_AXE) return;
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${_AXE}\n;true`);
  const v = await p.ev(`axe.run({ exclude: [['#topbar']] }).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help, target: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) })))`);
  assert.deepEqual(v.filter((x) => x.impact === "critical" || x.impact === "serious"), [], `axe (${label})`);
};

const RONG = { width: 1280, height: 860, mobile: false };
const QTX = { name: "Quản Trị Xoá Thử", phone: "0900000851", pin: "246851", permissions: ["ADMIN", "DATA_TRASH"] };
const { env, call } = await dungMoiTruong([QTX, CHU]);
const b = boDem("XOA NHIEU DICH VU (đặc tả 2026-12-07-xoa-nhieu-dich-vu)");
mkdirSync(join(OUT, "anh"), { recursive: true });
const dung = (r, ma, viec) => {
  assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
  return r.json;
};
const LOC = "a941dd7d-faab-4098-9ab9-1df7fa6dd551";
const chupKhung = async (p, ten) => {
  await sleep(450);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(r.result.data, "base64"));
};
const doiKhung = async (p, khung) => {
  await p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: khung.height, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
  await p.send("Emulation.setTouchEmulationEnabled", { enabled: khung.mobile });
  await p.send("Page.reload", {});
  await sleep(300);
  await p.waitFor("document.readyState === 'complete'", "tải lại theo khổ mới");
  await p.waitFor(`!!document.querySelector('#list-cards > .dong[data-code="TD101"]')`, "danh sách sau tải lại", 12000);
};
const chu = (sel) => `((el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null)(document.querySelector(${JSON.stringify(sel)}))`;
const dongDv = (ma) => `document.querySelector('#list-cards > .dong[data-code="${ma}"]')`;
const tick = (ma) => `(() => { const c = document.querySelector('.chon-dv[data-code="${ma}"]'); if (!c) return false; if (!c.checked) c.click(); return c.checked; })()`;
const coBangMo = `!!document.querySelector('.sheet-root')`;
const bamTrongHop = (nhan) => `[...document.querySelectorAll('.sheet-foot button')].find((x) => x.innerText.trim() === ${JSON.stringify(nhan)}).click()`;
const loiConsole = (p, ten) => assert.deepEqual(p.consoleErrors.filter((e) => !/40[349]|410|Gone|Not Found|Conflict|favicon/.test(e)), [], `${ten}: lỗi console ${JSON.stringify(p.consoleErrors)}`);
/** Ảnh thanh chọn (người chấm giao diện 07/12): cuộn thanh chọn vào giữa khung trước khi chụp. */
const cuonToiThanhChon = `(() => { document.getElementById('chon-bar').scrollIntoView({ block: 'center' }); return true; })()`;
/** Mọi nút của thanh chọn nằm trọn trong khung ngang, cao ≥ 44px. */
const nutVuaKhung = `[...document.querySelectorAll('#chon-bar button')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth && r.height >= 44; })`;
const lenhXoaNhieu = (p) => p.requests.filter((r) => r.method === "POST" && /^\/api\/catalog\/[^/]+\/xoa$/.test(new URL(r.url).pathname));

/** Một dịch vụ sạch (không đơn, không mức) qua route thật «Thêm dịch vụ». */
const themDv = async (ten) =>
  dung(await call(CHU, "POST", "/api/catalog", { ten, donVi: "perPax", gia: { adult: 500000 }, ghiChu: {}, phiDon: { moiKhach: null, xeRieng: null }, moTa: null }), 201, `thêm ${ten}`).item.code;

try {
  // ---- Dữ liệu (đường thật, TRƯỚC khi mở trang) -------------------------------------------------------------------------------------------------------------------------
  dung(await call(ACCOUNTS.salesA, "POST", "/api/orders", {
    customerName: "Khách Thử Xoá Nhiều", customerPhone: "0903 851 002", customerEmail: "", customerNote: "", discount: 0, depositAmount: 0, depositMethod: null, paymentNote: "",
    services: [{ kind: "catalog", catalogCode: "TTB06", pickupChoice: "DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 800000 }, departDate: vnDate(5),
      legs: [{ direction: "OUT", pickupDate: vnDate(5), pickupTime: "08:00", pickupLocationId: null, pickupPlace: "Khách sạn Thử Xoá Nhiều", dropoffLocationId: LOC, dropoffPlace: "" }] }],
    passengers: [],
  }), 201, "Bán hàng lập nháp có TTB06 (dịch vụ còn vướng)");
  const [a1, a2, c1, c2] = [await themDv("Câu cá đêm thử"), await themDv("Chèo thuyền thử"), await themDv("Dù lượn thử"), await themDv("Đi bộ rừng thử")];

  // ---- 1) Quản trị (có «Quyền xoá», không phải Quản trị hệ thống): không có nút ----------------------------------------------------------------------------------------
  const q = await env.as(QTX, "/catalog", RONG);
  await q.waitFor(`!!${dongDv("TD101")}`, "danh sách dịch vụ (Quản trị)", 12000);
  await b.step("1", "1280 + 390: Quản trị có «Quyền xoá» tick một dịch vụ ⇒ «Chuyển 1 dịch vụ», không có «Xoá 1 dịch vụ»", async () => {
    for (const khung of [RONG, MOB]) {
      if (khung === MOB) await doiKhung(q, MOB);
      assert.equal(await q.ev(tick(a1)), true, "tick được");
      await q.waitFor(`!!document.getElementById('chuyen-nut')`, "thanh chọn", 5000);
      assert.equal(await q.ev(chu("#chuyen-nut")), "Chuyển 1 dịch vụ");
      assert.equal(await q.ev(`!!document.getElementById('xoa-nhieu-dv')`), false, "không có nút xoá nhiều");
    }
    loiConsole(q, "Quản trị");
  });
  q.close();

  // ---- 2) Quản trị hệ thống, 1280: hai sạch + một còn vướng -----------------------------------------------------------------------------------------------------------
  const p = await env.as(CHU, "/catalog", RONG);
  await p.waitFor(`!!${dongDv("TD101")}`, "danh sách dịch vụ (Quản trị hệ thống)", 12000);
  await b.step("2", `1280: tick ${"hai dịch vụ sạch + TTB06"} ⇒ «Xoá 3 dịch vụ» ⇒ hộp câu mới ⇒ «Đã xoá 2 dịch vụ. Bỏ qua 1 dịch vụ.»; TTB06 vẫn đang bán${axeNote()}`, async () => {
    for (const ma of [a1, a2, "TTB06"]) assert.equal(await p.ev(tick(ma)), true, `tick ${ma}`);
    await p.waitFor(`(document.getElementById('xoa-nhieu-dv')?.innerText ?? '') === 'Xoá 3 dịch vụ'`, "nút «Xoá 3 dịch vụ»", 5000);
    await p.ev(cuonToiThanhChon);
    await chupKhung(p, "2a-thanh-chon-1280");
    await axe(p, "thanh chọn có nút xoá nhiều 1280");
    await p.ev(`document.getElementById('xoa-nhieu-dv').click()`);
    await p.waitFor(`!!document.querySelector('.sheet[role="alertdialog"] input.o')`, "hộp Xoá 3 dịch vụ", 8000);
    assert.equal(await p.ev(chu(".sheet-title")), "Xoá 3 dịch vụ?");
    assert.ok((await p.ev(chu(".sheet-body"))).includes(CAU_HOI_XOA), "câu hộp xoá chung (mới)");
    assert.ok(!(await p.ev(chu(".sheet-body"))).includes("không thể đảo ngược"), "không còn câu cũ");
    await chupKhung(p, "2b-hop-xoa-3-1280");
    await axe(p, "hộp Xoá 3 dịch vụ 1280");
    await p.ev(`(() => { const o = document.querySelector('.sheet[role="alertdialog"] input.o'); o.value = 'Dọn danh mục thử'; o.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await p.ev(bamTrongHop("Xoá"));
    await p.waitFor(`(document.querySelector('.xn-tom-tat')?.innerText ?? '') === 'Đã xoá 2 dịch vụ. Bỏ qua 1 dịch vụ.'`, "bảng kết quả", 15000);
    const than = await p.ev(chu(".sheet-body"));
    assert.match(than, /Bỏ qua.*Motor.*\(TTB06\): .*đơn/i, `mục Bỏ qua nêu TTB06 và câu còn vướng: ${than}`);
    // Thứ tự trong mục «Đã xoá» theo thứ tự danh sách (mã DV_ ngẫu nhiên) — kiểm từng tên, không kiểm thứ tự.
    const daXoa = than.slice(than.lastIndexOf("Đã xoá "));
    for (const ten of ["Câu cá đêm thử", "Chèo thuyền thử"]) assert.ok(daXoa.includes(ten), `mục «Đã xoá» có ${ten}: ${daXoa}`);
    const lenh = lenhXoaNhieu(p);
    assert.equal(lenh.length, 3, "ba lệnh xoá lẻ");
    assert.ok(lenh.every((r) => JSON.parse(r.postData ?? "{}").nhieuDichVu === true), "mọi lệnh mang cờ nhieuDichVu");
    await chupKhung(p, "2c-ket-qua-1280");
    await axe(p, "bảng kết quả 1280");
    await p.ev(bamTrongHop("Đóng"));
    await p.waitFor(`!${coBangMo}`, "đóng bảng kết quả", 8000);
    await p.waitFor(`!${dongDv(a1)} && !${dongDv(a2)}`, "hai dịch vụ rời danh sách", 12000);
    assert.equal(await p.ev(`${dongDv("TTB06")}?.hasAttribute('data-ngung')`), false, "TTB06 vẫn đang bán");
    loiConsole(p, "Xoá 3 dịch vụ");
  });

  // ---- 3) Quản trị hệ thống, 390: hai sạch ---------------------------------------------------------------------------------------------------------------------------
  await b.step("3", `390: tick hai dịch vụ sạch ⇒ «Xoá 2 dịch vụ» ⇒ «Đã xoá 2 dịch vụ. Bỏ qua 0 dịch vụ.»; không tràn ngang${axeNote()}`, async () => {
    await doiKhung(p, MOB);
    for (const ma of [c1, c2]) assert.equal(await p.ev(tick(ma)), true, `tick ${ma}`);
    await p.waitFor(`(document.getElementById('xoa-nhieu-dv')?.innerText ?? '') === 'Xoá 2 dịch vụ'`, "nút «Xoá 2 dịch vụ»", 5000);
    assert.equal(await p.ev(noOverflowX), true);
    assert.equal(await p.ev(nutVuaKhung), true, "hàng nút của thanh chọn không tràn khung ở 390");
    await p.ev(cuonToiThanhChon);
    await chupKhung(p, "3a-thanh-chon-390");
    await axe(p, "thanh chọn 390");
    await p.ev(`document.getElementById('xoa-nhieu-dv').click()`);
    await p.waitFor(`!!document.querySelector('.sheet[role="alertdialog"] input.o')`, "hộp Xoá 2 dịch vụ", 8000);
    assert.equal(await p.ev(chu(".sheet-title")), "Xoá 2 dịch vụ?");
    await chupKhung(p, "3b-hop-xoa-2-390");
    await p.ev(bamTrongHop("Xoá"));
    await p.waitFor(`(document.querySelector('.xn-tom-tat')?.innerText ?? '') === 'Đã xoá 2 dịch vụ. Bỏ qua 0 dịch vụ.'`, "bảng kết quả 390", 15000);
    assert.equal(await p.ev(noOverflowX), true);
    await chupKhung(p, "3c-ket-qua-390");
    await axe(p, "bảng kết quả 390");
    await p.ev(bamTrongHop("Đóng"));
    await p.waitFor(`!${coBangMo}`, "đóng bảng", 8000);
    await p.waitFor(`!${dongDv(c1)} && !${dongDv(c2)}`, "hai dịch vụ rời danh sách", 12000);
    loiConsole(p, "Xoá 2 dịch vụ 390");
  });
  p.close();
} catch (e) {
  console.log(`✗ dựng dữ liệu hỏng: ${String(e?.stack ?? e).split("\n").slice(0, 10).join("\n")}`);
  process.exitCode = 1;
} finally {
  b.xong();
  await env.stop();
}
