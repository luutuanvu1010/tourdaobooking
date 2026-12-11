// ADR-0266: bảng trượt «Chính sách giá» ở dòng NHÓM của màn «Dịch vụ & giá» (/catalog, màn đủ của Quản trị) trên Chrome thật, D1 tạm, ảnh 1280 + 390 (ảnh chỉ nằm trên máy — ADR-0215 Đ3).
// Khuôn: docs/evidence/2026-12-07-them-sua-xoa-dv/kich-ban/dich-vu-gia-smoke.mjs (dp-lib, a2-cdp). Dữ liệu đi đường thật (route API); tên GIẢ.
//   1) 1280 + 390: «⋯» của dòng nhóm có «Chính sách giá»; bảng «Chính sách giá: ‹nhóm›» có hai mục rỗng, ô ngày + ghi chú, một khối giá cho MỖI dịch vụ đang thuộc nhóm, ô giá làm sẵn
//      giá hiện tại (có dấu nghìn), chỉ ô của loại khách đang bán, ô gõ ≥ 16px, không tràn ngang, axe sạch.
//   2) 390: đổi giá người lớn, bỏ dấu «Đưa vào» một dịch vụ, «Thêm chính sách» ⇒ báo ngắn «Giá chỉ áp sau khi người khác duyệt»; máy chủ có ĐÚNG một chính sách chờ duyệt, một dòng.
//   3) 390: mở lại ⇒ mục «Chờ duyệt» có chính sách, câu «Bạn đặt — cần người khác duyệt», KHÔNG có nút «Duyệt» (người đặt); Kế toán duyệt (API) ⇒ mở lại thấy «Sắp áp dụng»;
//      «Kết thúc» ⇒ báo ngắn, máy chủ không còn chính sách nào.
// Chạy từ GỐC repo (worktree), sau `npm run build:web` (không cần mạng ngoài):
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-11-chinh-sach-gia/kich-ban/chinh-sach-gia-smoke.mjs
// Ảnh ở $OUT/anh (mặc định docs/evidence/2026-12-11-chinh-sach-gia/anh — .gitignore chặn ảnh).
import "./dat-out.mjs";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNTS, MOB, OUT, assert, axeNote, boDem, dungMoiTruong, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";

const _AXE = process.env.AXE_JS ? readFileSync(process.env.AXE_JS, "utf8") : null;
// axe bỏ qua thanh trên `#topbar` (đỏ ở MỌI trang có thanh trên — đã ghi ở đợt D1; khuôn dich-vu-gia-smoke).
const axe = async (p, label) => {
  if (!_AXE) return;
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${_AXE}\n;true`);
  const v = await p.ev(`axe.run({ exclude: [['#topbar']] }).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help, target: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) })))`);
  assert.deepEqual(v.filter((x) => x.impact === "critical" || x.impact === "serious"), [], `axe (${label})`);
};

const RONG = { width: 1280, height: 860, mobile: false };
const QTX = { name: "Quản Trị Giá Thử", phone: "0900000851", pin: "246851", permissions: ["ADMIN"] };
const { env, call } = await dungMoiTruong([QTX]);
const b = boDem("CHINH SACH GIA (ADR-0266)");
mkdirSync(join(OUT, "anh"), { recursive: true });
const dung = (r, ma, viec) => {
  assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
  return r.json;
};
const TEN_NHOM = "Nhóm Giá Thử";
const chupKhung = async (p, ten) => {
  await sleep(450);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(r.result.data, "base64"));
};
const DONG = "[...document.querySelectorAll('#nhom-dv .nhom-dong')]";
const dongNhom = `${DONG}.find((d) => d.querySelector('.nhom-ten')?.textContent === ${JSON.stringify(TEN_NHOM)})`;
const coBangMo = `!!document.querySelector('.sheet-root')`;
const dongBang = `(() => { const b = document.querySelector('.sheet .sheet-close'); if (b) { b.click(); return true; } document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true; })()`;
const chu = (sel) => `((el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null)(document.querySelector(${JSON.stringify(sel)}))`;
const go = (sel, giaTri) => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); el.value = ${JSON.stringify(giaTri)}; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); el.dispatchEvent(new Event('blur')); return true; })()`;
const bamChan = (nhan) => `[...document.querySelectorAll('.sheet-foot button')].find((x) => x.innerText.trim() === ${JSON.stringify(nhan)}).click()`;
const toast = (cau) => `[...document.querySelectorAll('.toast')].some((t) => t.innerText.includes(${JSON.stringify(cau)}))`;
const coChuNho = `(() => { const a = [...document.querySelectorAll('.sheet input, .sheet select, .sheet textarea')].filter((e) => e.type !== 'file' && e.type !== 'checkbox' && e.offsetParent !== null).map((e) => parseFloat(getComputedStyle(e).fontSize)); return a.length ? Math.min(...a) : 0; })()`;
async function moBangChinhSach(p) {
  await p.waitFor(`!${coBangMo}`, "không còn bảng nào mở", 5000);
  await p.waitFor(`!!(${dongNhom})`, "dòng nhóm thử", 12000);
  assert.ok(await p.ev(`(() => { const n = (${dongNhom}).querySelector('.hh-viec-khac'); if (!n) return false; n.click(); return true; })()`), "«⋯» của dòng nhóm");
  await p.waitFor("!!document.querySelector('.sheet .hh-viec-ds')", "bảng «⋯» mở", 5000);
  assert.ok(await p.ev(`(() => { const x = [...document.querySelectorAll('.sheet .hh-viec-ds button')].find((y) => y.textContent.trim() === 'Chính sách giá'); if (!x) return false; x.click(); return true; })()`), "nút «Chính sách giá» trong «⋯»");
  await p.waitFor(`(document.querySelector('.sheet-title')?.innerText ?? '') === 'Chính sách giá: ${TEN_NHOM}'`, "bảng Chính sách giá", 8000);
  await p.waitFor(`!!document.querySelector('.sheet [data-khoi="csg-ds"] h3')`, "danh sách đã tải", 8000);
}
const nhomCode = { v: "" };
const daDatTrenMay = async () => dung(await call(ACCOUNTS.accounting, "GET", `/api/catalog/chinh-sach-gia?nhom=${nhomCode.v}`), 200, "đọc chính sách").chinhSach;

try {
  // ---- Dữ liệu (đường thật, TRƯỚC khi mở trang): một nhóm thử, TD101 + TTB06 vào nhóm.
  nhomCode.v = dung(await call(ACCOUNTS.chu, "POST", "/api/catalog/groups", { name: TEN_NHOM }), 201, "thêm nhóm").group.code;
  dung(await call(ACCOUNTS.chu, "PUT", "/api/catalog/group-assignments", { codes: ["TD101", "TTB06"], groupCode: nhomCode.v }), 200, "gán nhóm");
  const dm = dung(await call(QTX, "GET", "/api/catalog/admin"), 200, "đọc danh mục").items;
  const td101 = dm.find((x) => x.code === "TD101");
  const p = await env.as(QTX, "/catalog", RONG);
  await p.waitFor(`!!(${dongNhom})`, "dòng nhóm thử", 12000);

  await b.step("1", `1280 + 390: «⋯» của nhóm có «Chính sách giá»; bảng có hai mục rỗng, khối giá cho mỗi dịch vụ của nhóm, ô làm sẵn giá hiện tại, ô gõ ≥ 16px${axeNote()}`, async () => {
    for (const khung of [RONG, MOB]) {
      if (khung === MOB) {
        await p.send("Emulation.setDeviceMetricsOverride", { width: MOB.width, height: MOB.height, deviceScaleFactor: 2, mobile: true });
        await p.send("Emulation.setTouchEmulationEnabled", { enabled: true });
        await p.send("Page.reload", {});
        await sleep(300);
        await p.waitFor("document.readyState === 'complete'", "tải lại khổ 390");
      }
      await moBangChinhSach(p);
      const ds = await p.ev(chu('.sheet [data-khoi="csg-ds"]'));
      assert.match(ds, /Không có chính sách chờ duyệt\./);
      assert.match(ds, /Chưa có chính sách giá đã duyệt\./);
      assert.deepEqual(await p.ev(`[...document.querySelectorAll('.sheet [data-dich-vu]')].map((x) => x.getAttribute('data-dich-vu')).sort()`), ["TD101", "TTB06"]);
      const coAdult = td101.prices.adult;
      assert.equal(await p.ev(`document.getElementById('csg-TD101-adult').value`), coAdult.toLocaleString("vi-VN"), "ô làm sẵn giá hiện tại");
      for (const k of ["child", "senior", "infant"]) {
        assert.equal(await p.ev(`!!document.getElementById('csg-TD101-${k}')`), td101.prices[k] !== null, `ô ${k} chỉ khi dịch vụ bán loại khách này`);
      }
      assert.equal(await p.ev(`document.querySelector('.sheet-foot button').innerText.trim()`), "Thêm chính sách");
      assert.ok((await p.ev(coChuNho)) >= 16, `ô gõ ≥ 16px (là ${await p.ev(coChuNho)})`);
      assert.equal(await p.ev(noOverflowX), true, "không tràn ngang");
      await chupKhung(p, `1${khung === RONG ? "a" : "b"}-chinh-sach-gia-${khung.width}`);
      await axe(p, `bảng Chính sách giá ${khung.width}`);
      if (khung === RONG) {
        await p.ev(dongBang);
        await p.waitFor(`!${coBangMo}`, "đóng bảng", 5000);
      }
    }
  });

  await b.step("2", "390: đổi giá người lớn TD101, bỏ «Đưa vào» TTB06, «Thêm chính sách» ⇒ báo ngắn; máy chủ có đúng một chính sách chờ duyệt một dòng", async () => {
    await p.ev(go("#csg-tu", vnDate(20)));
    await p.ev(go("#csg-den", vnDate(40)));
    await p.ev(go("#csg-ghi-chu", "Bảng giá thử"));
    await p.ev(go("#csg-TD101-adult", "1150000"));
    await p.ev(`(() => { const c = document.getElementById('csg-chon-TTB06'); c.click(); return c.checked; })()`);
    await p.ev(bamChan("Thêm chính sách"));
    await p.waitFor(`!${coBangMo}`, "bảng đóng sau khi lưu", 12000);
    await p.waitFor(toast("Giá chỉ áp sau khi người khác duyệt"), "báo ngắn đã đặt", 8000);
    const cs = await daDatTrenMay();
    assert.equal(cs.length, 1);
    assert.deepEqual([cs[0].daDuyet, cs[0].tuNgay, cs[0].denNgay, cs[0].ghiChu], [false, vnDate(20), vnDate(40), "Bảng giá thử"]);
    assert.deepEqual(cs[0].dong.map((d) => [d.ma, d.gia.adult]), [["TD101", 1150000]]);
    await chupKhung(p, "2-da-dat-390");
  });

  await b.step("3", "390: mở lại ⇒ «Chờ duyệt» có chính sách, người đặt không thấy «Duyệt»; Kế toán duyệt ⇒ «Sắp áp dụng»; «Kết thúc» ⇒ máy chủ không còn chính sách", async () => {
    await moBangChinhSach(p);
    const ds = await p.ev(chu('.sheet [data-khoi="csg-ds"]'));
    assert.match(ds, /Chờ duyệt/);
    assert.match(ds, /Bạn đặt — cần người khác duyệt/);
    assert.match(ds, /1\.150\.000 đ/);
    assert.equal(await p.ev(`!!document.querySelector('.sheet [data-action="chinh-sach-gia-duyet"]')`), false, "người đặt không có nút Duyệt");
    await chupKhung(p, "3a-cho-duyet-390");
    await p.ev(dongBang);
    await p.waitFor(`!${coBangMo}`, "đóng bảng", 5000);
    const id = (await daDatTrenMay())[0].id;
    dung(await call(ACCOUNTS.accounting, "POST", `/api/catalog/chinh-sach-gia/${id}/duyet`, {}), 200, "Kế toán duyệt");
    await moBangChinhSach(p);
    assert.match(await p.ev(chu('.sheet [data-khoi="csg-ds"]')), /Sắp áp dụng/);
    await chupKhung(p, "3b-sap-ap-dung-390");
    await axe(p, "bảng Chính sách giá đã duyệt 390");
    assert.ok(await p.ev(`(() => { const x = document.querySelector('.sheet [data-action="chinh-sach-gia-ket-thuc"]'); if (!x) return false; x.click(); return true; })()`), "nút Kết thúc");
    await p.waitFor(toast("đã kết thúc chính sách giá"), "báo ngắn kết thúc", 8000);
    assert.equal((await daDatTrenMay()).length, 0);
  });
} finally {
  b.xong();
  await env.stop?.();
}
