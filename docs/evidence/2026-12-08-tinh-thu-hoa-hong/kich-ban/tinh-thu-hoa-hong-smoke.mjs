// Tính thử hoa hồng trước khi gửi đơn (ADR-0243 Đ3; kế hoạch bản 1 Task 4 Bước 2; phán quyết R6, R13 của sổ điều phối bản 1): màn Tạo đơn (/order-form) và trang đơn (/order)
// trên Chrome thật, D1 tạm, ảnh 390 + 1280 (+ 820, 1060 cho ca «phí chưa tính được»), chỉ nằm trên máy (ADR-0215 Đ3).
// Khuôn: dựng môi trường theo docs/evidence/2026-12-07-xoa-nhieu-dich-vu/kich-ban/xoa-nhieu-dich-vu-smoke.mjs (dp-lib); thao tác màn Tạo đơn của Đối tác theo
// docs/evidence/2026-09-26-mo-danh-muc-doi-tac/kich-ban/doi-tac-lap-don-smoke.mjs. Dữ liệu đi đường thật (route API) và dựng HẾT trước khi mở trang (luật một máy ADR-0075);
// riêng tổ chức và liên kết thành viên gieo SQL như bài route. Tên, SĐT GIẢ. Mỗi khổ: Bán hàng → thành viên → Đối tác (kho cookie chung: tài khoản Đối tác mở SAU CÙNG).
//   B) Bán hàng mở Tạo đơn, chọn dịch vụ có lượt đón ⇒ không có khối, không lần gọi tính thử nào; hàng cũ «Phí đưa đón | Tính khi lưu» ĐANG HIỆN (đối chứng cho R6).
//   T) R13 (1): thành viên lập thay tổ chức, form điền dở ⇒ không khối, không câu «Chưa tính được…», không lần gọi tính thử nào.
//   D1) Đối tác: 2 người lớn × 500.000 (mức 10%) ⇒ khối «Hoa hồng của bạn (dự kiến)»: Thành tiền 1.000.000 ₫, Hoa hồng 100.000 ₫, Bạn trả Công ty 900.000 ₫ + câu dự kiến.
//   D2) Gửi đơn ⇒ trang đơn, khối «Hoa hồng của bạn»: Tổng thành tiền / Tổng hoa hồng / Tổng giá đại lý cùng ba số.
//   D3) R6: lượt đón, phí đang áp (giá gốc 25.000 mỗi khách) ⇒ khối có «Phí đưa đón 50.000 ₫», «Bạn trả Công ty 950.000 ₫»; mọi hàng `[data-phi-don]` ĐANG ẨN.
//       R17: câu «Phí đưa đón: …» ở khung đưa đón của lượt (`p.dd-phi-nhac`, trừ câu gợi ý `.hint`) cũng ẩn; Bán hàng (bước B) vẫn thấy câu đó (đối chứng).
//   D4) R13 (2): dịch vụ thiếu giá gốc đưa đón, có lượt đón ⇒ «Chưa tính được, sẽ tính khi gửi.»; nhãn «Bạn trả Công ty» nằm trên MỘT dòng (Range.getClientRects của khối đang hiện)
//       ở 390, 820, 1060, 1280.
//   L) chỉ 1280: Đối tác vai «Lễ tân khách sạn» (không có mức) ⇒ «Chờ Công ty cài mức» ở «Hoa hồng» và «Bạn trả Công ty».
// Ảnh cho chủ (đợt sửa cuối): d1-gap-390 (thanh dính đáy chưa mở «Chi tiết»), b-ban-hang-1280 (Bán hàng, hàng «Phí đưa đón | Tính khi lưu»), d2-trang-don-* (đã đóng hộp «Ảnh gửi khách»).
// Chạy từ GỐC repo (worktree), sau `npm run build:web` (không cần mạng ngoài); `KHO=390` hoặc `KHO=1280` chỉ chạy một khổ (mặc định cả hai, 390 trước):
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-08-tinh-thu-hoa-hong/kich-ban/tinh-thu-hoa-hong-smoke.mjs
import "./dat-out.mjs";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNTS, CHU, MOB, OUT, assert, boDem, dungMoiTruong, noOverflowX, sleep, typeInto, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";
import { CAU_CHUA_TINH_DUOC, CAU_DU_KIEN_TINH_THU, NHAN_TRA_CONG_TY, TIEU_DE_TINH_THU } from "../../../../src/shared/tinh-thu-hien-thi.ts";
import { TIEU_DE_DOI_TAC } from "../../../../src/shared/phan-doi-tac-hien-thi.ts";

if (!process.env.AXE_JS) throw new Error("Thiếu AXE_JS: bước kiểm tương phản sẽ bị bỏ qua lặng lẽ — đặt AXE_JS=$PWD/node_modules/axe-core/axe.min.js");
const _AXE = readFileSync(process.env.AXE_JS, "utf8");
const axe = async (p, label) => {
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${_AXE}\n;true`);
  const v = await p.ev(`axe.run({ exclude: [['#topbar']] }).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help, target: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) })))`);
  assert.deepEqual(v.filter((x) => x.impact === "critical" || x.impact === "serious"), [], `axe (${label})`);
};

const RONG = { width: 1280, height: 900, mobile: false };
const KHO = process.env.KHO ? [process.env.KHO === "390" ? MOB : RONG] : [MOB, RONG];
const DT = { name: "Đại Lý Tính Thử", phone: "0900000861", pin: "246861", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const TV = { name: "Thành Viên Tính Thử", phone: "0900000862", pin: "246862", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const LT = { name: "Lễ Tân Tính Thử", phone: "0900000863", pin: "246863", permissions: ["PARTNER"], vai: "HOTEL_RECEPTION" }; // vai không có mức nào ⇒ «Chờ Công ty cài mức»
const { env, call } = await dungMoiTruong([CHU, DT, TV, LT]);
const b = boDem("TINH THU HOA HONG (ADR-0243 Đ3, bản 1 Task 4)");
const dung = (r, ma, viec) => {
  assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
  return r.json;
};
const chup = async (p, ten) => {
  await sleep(450);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  const tep = join(OUT, "anh", `${ten}.png`);
  writeFileSync(tep, Buffer.from(r.result.data, "base64"));
  console.log(`    ảnh: ${tep}`);
};
const doiKhung = async (p, khung) => {
  await p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: khung.height, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
  await sleep(500);
};
const loiConsole = (p, ten) => assert.deepEqual(p.consoleErrors.filter((e) => !/40[34]|favicon/.test(e)), [], `${ten}: lỗi console ${JSON.stringify(p.consoleErrors)}`);
const goiTinhThu = (p) => p.requests.filter((r) => r.method === "POST" && new URL(r.url).pathname === "/api/orders/tinh-thu").length;

// ---- biểu thức trên form ----
const the = (ten) => `[...document.querySelectorAll('#services .svc')].find((c) => c.querySelector('.svc-name')?.textContent === ${JSON.stringify(ten)})`;
/** Tìm dịch vụ theo mã ở ô tìm danh mục, chọn, đặt 2 người lớn. */
const chonDichVu = async (p, ma, ten) => {
  await p.ev("document.getElementById('catalog-q').focus(); true");
  await p.ev(typeInto("#catalog-q", ma));
  await p.waitFor("document.querySelectorAll('#catalog-list .catalog-pick').length === 1", `lọc ${ma}`, 10000);
  await p.ev("document.querySelector('#catalog-list .catalog-pick').click(); true");
  await p.waitFor(`!!(${the(ten)})`, `thẻ ${ten}`, 8000);
  await p.ev(`(() => { const f = (${the(ten)}).querySelector('.counter-field[aria-label="Người lớn"]'); f.value = '2'; f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  await sleep(150);
};
const bam = (ten, action) => `(() => { const n = (${the(ten)})?.querySelector('[data-action="${action}"]'); if (!n) return false; n.click(); return true; })()`;
/** Khối tính thử ĐANG HIỆN (Tóm tắt từ 960px, bảng chi tiết dưới 960px): tiêu đề, các dòng, câu cuối, số dòng hiển thị của nhãn «Bạn trả Công ty». */
const DOC_KHOI = `window.__docKhoi = () => {
  const hien = (e) => !!e && e.getClientRects().length > 0;
  const ds = ['tinh-thu-tom-tat', 'tinh-thu-chi-tiet'].map((id) => document.getElementById(id)).filter(hien);
  if (ds.length !== 1) return { soKhoiHien: ds.length };
  const k = ds[0];
  const gon = (e) => e.innerText.replace(/\\s+/g, ' ').trim();
  const hang = [...k.children].filter((c) => c.tagName !== 'H3' && c.tagName !== 'P');
  const dong = hang.map((c) => ({ nhan: gon(c.children[0]), giaTri: gon(c.children[1]) }));
  const nhanTra = hang.map((c) => c.children[0]).find((e) => gon(e) === ${JSON.stringify(NHAN_TRA_CONG_TY)});
  let soDongNhan = null;
  if (nhanTra) { const r = document.createRange(); r.selectNodeContents(nhanTra); soDongNhan = new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; }
  return { soKhoiHien: 1, id: k.id, tieuDe: gon(k.querySelector('h3')), dong, cau: [...k.querySelectorAll(':scope > p')].map(gon), soDongNhan, ariaLive: k.getAttribute('aria-live') };
}; true`;
const docKhoi = "window.__docKhoi()";
/** Mở trang đã đăng nhập rồi cài hàm đọc khối (biểu thức chờ ngắn, câu báo lỗi dễ đọc). */
const mo = async (account, khung) => {
  const p = await env.as(account, "/order-form", khung);
  await p.ev(DOC_KHOI);
  return p;
};
const khongKhoi = `['tinh-thu-tom-tat', 'tinh-thu-chi-tiet'].every((id) => { const e = document.getElementById(id); return !e || e.getClientRects().length === 0; })`;
const hangPhiCuHien = `[...document.querySelectorAll('[data-phi-don]')].filter((e) => e.getClientRects().length > 0).length`;
const cuonToiKhoi = `(() => { const e = ['tinh-thu-tom-tat', 'tinh-thu-chi-tiet'].map((id) => document.getElementById(id)).find((x) => x && x.getClientRects().length > 0); e?.scrollIntoView({ block: 'center' }); return !!e; })()`;
/** Dưới 960px khối nằm trong «Chi tiết tiền» của thanh dưới (gập sẵn): mở ra như người dùng bấm «Chi tiết». */
const moChiTiet = `(() => { const b = document.getElementById('sum-mo'); if (b && b.getClientRects().length > 0 && b.getAttribute('aria-expanded') === 'false') b.click(); return true; })()`;
/** Câu báo khi chờ khối hỏng: thân lần gọi tính thử cuối và phản hồi của máy chủ cho chính thân đó (gọi lại bằng phiên của trang). */
const vietLoi = async (p, e) => {
  const cuoi = p.requests.filter((r) => r.method === "POST" && new URL(r.url).pathname === "/api/orders/tinh-thu").at(-1);
  const tra = cuoi ? await p.ev(`fetch('/api/orders/tinh-thu', { method: 'POST', headers: { 'content-type': 'application/json' }, body: ${JSON.stringify(cuoi.postData)} }).then((r) => r.text())`) : null;
  return new Error(`${e.message}: ${JSON.stringify(await p.ev(docKhoi))}\n    thân gửi: ${cuoi?.postData}\n    máy chủ trả: ${tra}`);
};
/** R17: câu «Phí đưa đón: …» của khung đưa đón từng lượt (không tính câu gợi ý `.hint`): số câu có trên trang và số câu đang hiện. */
const cauPhiLuot = `(() => { const ds = [...document.querySelectorAll('p.dd-phi-nhac:not(.hint)')]; return { co: ds.length, hien: ds.filter((e) => e.getClientRects().length > 0).length, chu: ds.map((e) => e.innerText.trim()) }; })()`;
const CO_HOP_ANH = "!!document.querySelector('[aria-labelledby=\"confirm-sheet-title\"]')";
/** Hộp «Ảnh gửi khách» tự mở sau khi gửi đơn đã xác nhận: chờ tối đa 5 giây cho nó mở, có thì bấm ✕, rồi chờ nó đóng. */
const dongHopAnh = async (p) => {
  await p.waitFor(CO_HOP_ANH, "hộp Ảnh gửi khách", 5000).catch(() => {});
  if (await p.ev(CO_HOP_ANH)) {
    await p.ev("document.querySelector('[aria-labelledby=\"confirm-sheet-title\"] .sheet-close').click(); true");
    await p.waitFor(`!${CO_HOP_ANH}`, "đóng hộp Ảnh gửi khách", 5000);
  }
};
const coChu = (chu) => `document.body.innerText.includes(${JSON.stringify(chu)})`;
/** Gõ nơi đón tự do vào ô «Nơi đón» (ô có gợi ý, web/o-noi-goi-y.ts) của lượt vừa tạo rồi bấm ra ngoài — ô chỉ ghi chữ gõ tự do khi rời ô. */
const dienNoiDon = (ten) => `(() => {
  const o = (${the(ten)})?.querySelector('input[id$="-don"]');
  if (!o) return 'không có ô nơi đón';
  o.focus(); o.click();
  o.value = 'Khách sạn Tính Thử'; o.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('h1, main')?.click();
  return 'đã gõ';
})()`;

try {
  // ---- Dữ liệu (đường thật, TRƯỚC khi mở trang) -------------------------------------------------------------------------------------------------------------------------
  const themDv = async (ten, moiKhach) =>
    dung(await call(CHU, "POST", "/api/catalog", { ten, donVi: "perPax", gia: { adult: 500000 }, ghiChu: {}, phiDon: { moiKhach, xeRieng: null }, moTa: null }), 201, `thêm ${ten}`).item.code;
  const TEN_PHI = "Tour tính thử có giá đón";
  const TEN_THIEU = "Tour tính thử thiếu giá đón";
  const MA_PHI = await themDv(TEN_PHI, 25000);
  const MA_THIEU = await themDv(TEN_THIEU, null);
  dung(await call(ACCOUNTS.accounting, "POST", "/api/pricing/hoa-hong", { tuNgay: vnDate(0), doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "RATE", tyLeBp: 1000 }), 201, "mức 10% Công ty lữ hành");
  const tuLuc = dung(await call(ACCOUNTS.admin, "GET", "/api/pricing/phi-don"), 200, "đọc phí đưa đón").batDauAp.tuLuc;
  dung(await call(ACCOUNTS.admin, "POST", "/api/pricing/phi-don/bat-dau-ap", { ngay: vnDate(0), tuLucDaDoc: tuLuc }), 200, "bật phí từ hôm nay");
  const ORG = randomUUID();
  const at = new Date().toISOString();
  env.sql(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('${ORG}', 'ORGANIZATION', 'Khách sạn Tính Thử', 1, '${at}', '${at}')`);
  env.sql(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('${randomUUID()}', '${ORG}', 'TRAVEL_AGENCY', '2026-01-01', '${at}', '${at}')`);
  env.sql(`INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) SELECT '${randomUUID()}', party_id, '${ORG}', 'MEMBER_OF', '2026-10-01', '${at}', '${at}' FROM staff WHERE phone = '${TV.phone}'`);
  console.log(`  (dữ liệu: ${MA_PHI} giá gốc đón 25.000/khách, ${MA_THIEU} không giá gốc đón; mức 10% Công ty lữ hành; phí bật từ hôm nay; tổ chức «Khách sạn Tính Thử», thành viên ${TV.phone})`);

  for (const khung of KHO) {
    const k = khung.width;
    // ---- B) Bán hàng ---------------------------------------------------------------------------------------------------------------------------------------------------
    await b.step(`B-${k}`, `${k}: Bán hàng mở Tạo đơn, dịch vụ có lượt đón ⇒ không khối tính thử, không lần gọi tính thử; hàng cũ «Phí đưa đón | Tính khi lưu» đang hiện`, async () => {
      const p = await mo(ACCOUNTS.salesA, khung);
      try {
        await chonDichVu(p, MA_PHI, TEN_PHI);
        assert.equal(await p.ev(bam(TEN_PHI, "them-dua-don")), true, "bấm Đón");
        await p.ev(moChiTiet);
        await sleep(1500);
        assert.equal(await p.ev(khongKhoi), true, "không có khối");
        assert.equal(goiTinhThu(p), 0, "không lần gọi tính thử nào");
        assert.equal(await p.ev(hangPhiCuHien), 1, "đối chứng R6: hàng cũ «Phí đưa đón | Tính khi lưu» đang hiện ở khung của khổ này");
        const c = await p.ev(cauPhiLuot);
        assert.ok(c.co >= 1 && c.hien === c.co, `đối chứng R17: câu phí của lượt đang hiện — ${JSON.stringify(c)}`);
        if (!khung.mobile) {
          await p.ev("document.getElementById('tom-tat-title').scrollIntoView({ block: 'center' }); true");
          await chup(p, `b-ban-hang-${k}`);
        }
        loiConsole(p, "Bán hàng");
      } finally {
        p.close();
      }
    });

    // ---- T) R13 (1): thành viên lập thay tổ chức --------------------------------------------------------------------------------------------------------------------------
    await b.step(`T-${k}`, `${k}: thành viên lập thay tổ chức, form điền dở ⇒ không khối, không câu «${CAU_CHUA_TINH_DUOC}», không lần gọi tính thử`, async () => {
      const p = await mo(TV, khung);
      try {
        await p.waitFor("!!document.getElementById('tu-cach')", "ô Tư cách", 10000);
        await p.ev(`(() => { const o = document.getElementById('tu-cach'); o.value = ${JSON.stringify(ORG)}; o.dispatchEvent(new Event('change', { bubbles: true })); return o.value; })()`);
        await chonDichVu(p, MA_PHI, TEN_PHI);
        await p.ev(typeInto("#customerName", "Khách Thành Viên"));
        await p.ev(moChiTiet);
        await sleep(1500);
        assert.equal(await p.ev(khongKhoi), true, "không có khối");
        assert.equal(await p.ev(coChu(CAU_CHUA_TINH_DUOC)), false, "không câu chưa tính được");
        assert.equal(goiTinhThu(p), 0, "không lần gọi tính thử nào");
        loiConsole(p, "Thành viên");
      } finally {
        p.close();
      }
    });

    // ---- D) Đối tác (mở SAU CÙNG) ------------------------------------------------------------------------------------------------------------------------------------------
    const p = await mo(DT, khung);
    try {
      await b.step(`D1-${k}`, `${k}: Đối tác chọn 2 người lớn × 500.000 ⇒ khối «${TIEU_DE_TINH_THU}»: 1.000.000 ₫ / 100.000 ₫ / 900.000 ₫ + câu dự kiến; axe`, async () => {
        await chonDichVu(p, MA_PHI, TEN_PHI);
        assert.equal(await p.ev(bam(TEN_PHI, "chon-khong-don")), true, "bấm Không đón");
        if (khung.mobile) {
          // Ảnh cho chủ: dạng GẬP — thanh dính đáy chưa mở «Chi tiết», khối nằm bên trong (chủ quyết chỗ đặt khối trên điện thoại).
          await p.waitFor("document.getElementById('tinh-thu-chi-tiet').children.length > 0", "khối đã vẽ (đang gập)", 8000);
          assert.equal(await p.ev("document.getElementById('sum-mo').getAttribute('aria-expanded')"), "false", "đang gập");
          await chup(p, `d1-gap-${k}`);
        }
        await p.ev(moChiTiet);
        await p.waitFor(`(${docKhoi}).soKhoiHien === 1 && (${docKhoi}).dong?.length === 3`, "khối có ba dòng", 8000);
        const s = await p.ev(docKhoi);
        console.log(`    khối (chữ thật): ${JSON.stringify(s)}`);
        assert.equal(s.tieuDe, TIEU_DE_TINH_THU);
        assert.deepEqual(s.dong.map((d) => [d.nhan, d.giaTri.replace(/\u00a0/g, " ")]), [["Thành tiền", "1.000.000 ₫"], ["Hoa hồng", "100.000 ₫"], [NHAN_TRA_CONG_TY, "900.000 ₫"]]);
        assert.deepEqual(s.cau, [CAU_DU_KIEN_TINH_THU]);
        assert.equal(s.ariaLive, "polite");
        assert.equal(s.soDongNhan, 1, "nhãn «Bạn trả Công ty» một dòng");
        assert.equal(await p.ev(noOverflowX), true, "không tràn ngang");
        await p.ev(cuonToiKhoi);
        await chup(p, `d1-khoi-${k}`);
        await axe(p, `khối tính thử ${k}`);
      });

      await b.step(`D2-${k}`, `${k}: Gửi đơn ⇒ trang đơn, khối «${TIEU_DE_DOI_TAC}» cùng ba số`, async () => {
        await p.ev(typeInto("#customerName", "Khách Tính Thử"));
        await p.ev(typeInto("#customerPhone", "0903 861 862"));
        await p.ev(typeInto("#orderDate", vnDate(4)));
        await sleep(300);
        await p.ev("document.getElementById('save').click(); true");
        try {
          await p.waitFor("location.pathname === '/order' && !!new URLSearchParams(location.search).get('id')", "chuyển tới /order?id=…", 15000);
        } catch (e) {
          const loi = await p.ev("(document.getElementById('save-error')?.hidden ? '' : document.getElementById('save-error')?.innerText) ?? ''").catch(() => "?");
          throw new Error(`${e.message}\n#save-error: ${loi}`);
        }
        await p.waitFor(`[...document.querySelectorAll('header.khoi-dau h2')].some((x) => x.textContent === ${JSON.stringify(TIEU_DE_DOI_TAC)}) && !!document.querySelector('.pdt-tong')`, "khối Hoa hồng của bạn", 15000);
        const tong = await p.ev(`[...document.querySelectorAll('.pdt-tong .pdt-o')].map((e) => [e.querySelector('dt').innerText.trim(), e.querySelector('dd').innerText.replace(/\\s+/g, ' ').trim()])`);
        console.log(`    trang đơn, tổng (chữ thật): ${JSON.stringify(tong)}`);
        assert.deepEqual(tong.map(([n, v]) => [n, v.replace(/\u00a0/g, " ")]), [["Tổng thành tiền", "1.000.000 ₫"], ["Tổng hoa hồng", "100.000 ₫"], ["Tổng giá đại lý", "900.000 ₫"]], "từng cặp nhãn ↔ số của khối");
        const id = await p.ev("new URLSearchParams(location.search).get('id')");
        const [don] = env.sql(`SELECT subtotal, booker_party_id AS ben FROM orders WHERE id = '${id}'`);
        const [ben] = env.sql(`SELECT party_id FROM staff WHERE phone = '${DT.phone}'`);
        assert.deepEqual([don.subtotal, don.ben], [1_000_000, ben.party_id], "đơn trên D1: tạm tính và bên đặt");
        await dongHopAnh(p);
        await p.ev(`document.querySelector('.pdt-tong').scrollIntoView({ block: 'center' }); true`);
        assert.equal(await p.ev(CO_HOP_ANH), false, "hộp Ảnh gửi khách đã đóng trước khi chụp");
        await chup(p, `d2-trang-don-${k}`);
        await axe(p, `trang đơn ${k}`);
        loiConsole(p, "Đối tác gửi đơn");
      });
    } finally {
      p.close();
    }

    const q = await mo(DT, khung);
    try {
      await b.step(`D3-${k}`, `${k}: R6 — lượt đón, phí đang áp ⇒ khối có «Phí đưa đón 50.000 ₫», «Bạn trả Công ty 950.000 ₫»; mọi hàng [data-phi-don] đang ẩn`, async () => {
        await q.ev(typeInto("#orderDate", vnDate(4)));
        await chonDichVu(q, MA_PHI, TEN_PHI);
        assert.equal(await q.ev(bam(TEN_PHI, "them-dua-don")), true, "bấm Đón");
        await sleep(300);
        console.log(`    nơi đón: ${await q.ev(dienNoiDon(TEN_PHI))}`);
        await q.ev(moChiTiet);
        await q.waitFor(`(${docKhoi}).dong?.length === 4`, "khối có bốn dòng", 8000).catch(async (e) => { throw await vietLoi(q, e); });
        const s = await q.ev(docKhoi);
        console.log(`    khối (chữ thật): ${JSON.stringify(s)}`);
        assert.deepEqual(s.dong.map((d) => [d.nhan, d.giaTri.replace(/\u00a0/g, " ")]), [["Thành tiền", "1.000.000 ₫"], ["Hoa hồng", "100.000 ₫"], ["Phí đưa đón", "50.000 ₫"], [NHAN_TRA_CONG_TY, "950.000 ₫"]]);
        assert.equal(await q.ev(hangPhiCuHien), 0, "hàng cũ «Phí đưa đón | Tính khi lưu» đang ẩn");
        assert.equal(await q.ev(`document.querySelectorAll('[data-phi-don]').length`), 2, "chống bài rỗng: có hai hàng [data-phi-don] trên trang");
        const c = await q.ev(cauPhiLuot);
        assert.ok(c.co >= 1, `R17 chống bài rỗng: có câu phí của lượt trên trang — ${JSON.stringify(c)}`);
        assert.equal(c.hien, 0, `R17: câu «Phí đưa đón: …» của khung đưa đón đang ẩn — ${JSON.stringify(c)}`);
        assert.equal(await q.ev("[...document.querySelectorAll('p.hint.dd-phi-nhac')].some((e) => e.getClientRects().length > 0)"), true, "câu gợi ý «… chỉ văn phòng đổi được.» giữ nguyên");
        await q.ev(cuonToiKhoi);
        await chup(q, `d3-co-phi-${k}`);
        // R17, lượt dựng lại: thêm chiều về ⇒ khung đưa đón dựng lại SAU khi báo đổi; câu phí của lượt mới phải ẩn ngay theo khối vẽ gần nhất (trước lần tính thử kế, trễ 500 ms).
        assert.equal(await q.ev(bam(TEN_PHI, "them-chieu-ve")), true, "bấm + Thêm chiều về");
        await sleep(150);
        const c2 = await q.ev(cauPhiLuot);
        assert.ok(c2.co >= 2 && c2.hien === 0, `R17: sau khi dựng lại lượt, mọi câu phí của lượt vẫn ẩn — ${JSON.stringify(c2)}`);
      });
    } finally {
      q.close();
    }

    const r = await mo(DT, khung);
    try {
      const kho = khung.mobile ? [khung] : [khung, { width: 1060, height: 900, mobile: false }, { width: 820, height: 900, mobile: false }];
      await b.step(`D4-${k}`, `${k}: R13 (2) — phí chưa tính được ⇒ câu «${CAU_CHUA_TINH_DUOC}», nhãn «${NHAN_TRA_CONG_TY}» MỘT dòng ở ${kho.map((x) => x.width).join(", ")}`, async () => {
        await r.ev(typeInto("#orderDate", vnDate(4)));
        await chonDichVu(r, MA_THIEU, TEN_THIEU);
        assert.equal(await r.ev(bam(TEN_THIEU, "them-dua-don")), true, "bấm Đón");
        await sleep(300);
        console.log(`    nơi đón: ${await r.ev(dienNoiDon(TEN_THIEU))}`);
        await r.ev(moChiTiet);
        await r.waitFor(`(${docKhoi}).dong?.length === 4`, "khối có bốn dòng", 8000).catch(async (e) => { throw await vietLoi(r, e); });
        for (const x of kho) {
          if (x !== khung) await doiKhung(r, x);
          await r.ev(moChiTiet);
          const s = await r.ev(docKhoi);
          console.log(`    ${x.width}: ${JSON.stringify(s)}`);
          assert.deepEqual(s.dong.map((d) => [d.nhan, d.giaTri.replace(/\u00a0/g, " ")]), [["Thành tiền", "1.000.000 ₫"], ["Hoa hồng", "100.000 ₫"], ["Phí đưa đón", CAU_CHUA_TINH_DUOC], [NHAN_TRA_CONG_TY, CAU_CHUA_TINH_DUOC]], `${x.width}`);
          assert.equal(s.soDongNhan, 1, `${x.width}: nhãn «${NHAN_TRA_CONG_TY}» một dòng`);
          assert.equal(await r.ev(noOverflowX), true, `${x.width}: không tràn ngang`);
          await r.ev(cuonToiKhoi);
          await chup(r, `d4-phi-chua-tinh-${x.width}`);
        }
        await axe(r, `phí chưa tính được ${k}`);
        loiConsole(r, "Đối tác phí chưa tính được");
      });
    } finally {
      r.close();
    }

    if (!khung.mobile) {
      const l = await mo(LT, khung);
      try {
        await b.step(`L-${k}`, `${k}: Đối tác vai không có mức ⇒ «Hoa hồng» và «${NHAN_TRA_CONG_TY}» ghi «Chờ Công ty cài mức»`, async () => {
          await chonDichVu(l, MA_PHI, TEN_PHI);
          assert.equal(await l.ev(bam(TEN_PHI, "chon-khong-don")), true, "bấm Không đón");
          await l.waitFor(`(${docKhoi}).dong?.length === 3`, "khối có ba dòng", 8000).catch(async (e) => { throw await vietLoi(l, e); });
          const s = await l.ev(docKhoi);
          console.log(`    khối (chữ thật): ${JSON.stringify(s)}`);
          assert.deepEqual(s.dong.map((d) => [d.nhan, d.giaTri.replace(/\u00a0/g, " ")]), [["Thành tiền", "1.000.000 ₫"], ["Hoa hồng", "Chờ Công ty cài mức"], [NHAN_TRA_CONG_TY, "Chờ Công ty cài mức"]]);
          assert.equal(s.soDongNhan, 1, "nhãn «Bạn trả Công ty» một dòng");
          await l.ev(cuonToiKhoi);
          await chup(l, `l-cho-cai-muc-${k}`);
          await axe(l, `chờ cài mức ${k}`);
          loiConsole(l, "Đối tác chưa có mức");
        });
      } finally {
        l.close();
      }
    }
  }
} catch (e) {
  console.log(`✗ dựng dữ liệu hỏng: ${String(e?.stack ?? e).split("\n").slice(0, 10).join("\n")}`);
  process.exitCode = 1;
} finally {
  b.xong();
  await env.stop();
}
