import "./dat-out.mjs"; // đặt OUT TRƯỚC khi các thư viện gốc đọc biến (thứ tự nạp của ESM theo thứ tự import)
// Kịch bản Chrome + axe — MỘT Ô «ĐỐI TÁC» (ADR-0250 lát B; kế hoạch bản 3 Task 9 bước 2, 9/12/2026): màn Tạo đơn của văn phòng và bảng «Đổi khách».
// Khuôn: docs/evidence/2026-12-08-van-phong-lam-thay/kich-ban/van-phong-lam-thay-smoke.mjs (dp-lib); thao tác chọn dịch vụ theo docs/evidence/2026-12-08-tinh-thu-hoa-hong/kich-ban/.
// Hai khổ 390 rồi 1280. D1 local tạm; tên, SĐT là GIẢ. Bốn điều «Xong khi» của lát B, mỗi khổ:
//   1. Bán hàng chọn «Khách sạn Biển Xanh» (có số chính) ⇒ hai ô khách mang tên và số đó; sửa tên thành «Anh Nam», đổi sang «Đại lý Sóng Biển» ⇒ tên vẫn «Anh Nam», số nhận số mới,
//      có lối «Điền lại theo đối tác». Màn Tạo đơn không còn chữ «Khách lẻ», «Qua đối tác», không còn công tắc «Đơn của».
//   2. Bán hàng chọn «Đại lý Chưa Có Số» (không số chính) ⇒ ô tên được điền, ô số giữ nguyên, hiện «Đối tác này chưa có số điện thoại.» kèm lối mở Danh bạ.
//   3. Bán hàng mở bảng «Đổi khách» của đơn đã xác nhận ⇒ có ô «Đối tác *», không còn chữ «Khách lẻ», «Qua đối tác».
//   4. Thực tập (mở SAU CÙNG mỗi khổ — các trang chung kho cookie) «＋ Thêm đối tác mới» với số trùng đúng một hồ sơ chỉ mang vai «Khách hàng», chọn dịch vụ, lưu ⇒ đơn lưu được, đứng tên
//      hồ sơ cũ; trang đơn hiện «Khách này đã có hồ sơ, hệ thống dùng lại.», không thấy tên hồ sơ cũ.
// Chạy từ GỐC repo (worktree), sau `npm run build:web` (không cần mạng ngoài):
//   AXE_JS="$PWD/node_modules/axe-core/axe.min.js" CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-09-mot-loai-khach/kich-ban/mot-loai-khach-smoke.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { CHU, MOB, OUT, assert, boDem, dungMoiTruong, noCode, noOverflowX, sleep, typeInto, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";
import { CAU_DUNG_LAI_HO_SO, NHAN_DIEN_LAI } from "../../../../src/shared/o-doi-tac.ts";

if (!process.env.AXE_JS) throw new Error("Thiếu AXE_JS: bước kiểm tương phản sẽ bị bỏ qua lặng lẽ — đặt AXE_JS=$PWD/node_modules/axe-core/axe.min.js");
const _AXE = readFileSync(process.env.AXE_JS, "utf8");
const axe = async (p, label) => {
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${_AXE}\n;true`);
  const v = await p.ev(`axe.run({ exclude: [['#topbar']] }).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help, target: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) })))`);
  assert.deepEqual(v.filter((x) => x.impact === "critical" || x.impact === "serious"), [], `axe (${label})`);
};

const BH = { name: "Bán Hàng Một Ô", phone: "0900000781", pin: "246781", permissions: ["SALES"] };
const TT = { name: "Thực Tập Một Ô", phone: "0900000782", pin: "246782", permissions: ["INTERN"] };
const RONG = { width: 1280, height: 900, mobile: false };
const KHO = process.env.KHO ? [process.env.KHO === "390" ? MOB : RONG] : [MOB, RONG];
const { env, call } = await dungMoiTruong([CHU, BH, TT]);
const b = boDem("MOT O DOI TAC (ADR-0250 lát B)");
const ANH = join(OUT, "anh");
mkdirSync(ANH, { recursive: true });
const dung = (r, ma, viec) => {
  assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
  return r.json;
};
const chup = async (p, ten) => {
  await sleep(450);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  const tep = join(ANH, `${ten}.png`);
  writeFileSync(tep, Buffer.from(r.result.data, "base64"));
  console.log(`    ảnh: ${tep}`);
};

// ---- Dữ liệu (SQL như bài route; dựng HẾT trước khi mở trang — luật một máy ADR-0075) --------------------------------------------------------------------------------------
const AT = "2026-01-01T00:00:00.000Z";
const hoSo = ({ ten, loai, vai, so }) => {
  const id = randomUUID();
  env.sql(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('${id}', '${loai}', '${ten}', 1, '${AT}', '${AT}')`);
  if (loai === "ORGANIZATION") env.sql(`INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES ('${id}', '${AT}', '${AT}')`);
  else env.sql(`INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES ('${id}', '${ten}', '${AT}', '${AT}')`);
  env.sql(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('${randomUUID()}', '${id}', '${vai}', '2026-01-01', '${AT}', '${AT}')`);
  if (so) env.sql(`INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, created_at, updated_at) VALUES ('${randomUUID()}', '${id}', 'PHONE', '${so}', '${so.replace(/\D/g, "")}', 1, '2026-01-01', '${AT}', '${AT}')`);
  return id;
};
const BIEN_XANH = { ten: "Khách sạn Biển Xanh", so: "0905812345" };
const SONG_BIEN = { ten: "Đại lý Sóng Biển", so: "0905812346" };
const CHUA_SO = { ten: "Đại lý Chưa Có Số" };
const HS_CU = { ten: "Bà Tư Hồ Sơ Cũ", so: "0905812399" };
BIEN_XANH.id = hoSo({ ...BIEN_XANH, loai: "ORGANIZATION", vai: "TRAVEL_AGENCY" });
SONG_BIEN.id = hoSo({ ...SONG_BIEN, loai: "ORGANIZATION", vai: "TRAVEL_AGENCY" });
CHUA_SO.id = hoSo({ ...CHUA_SO, loai: "ORGANIZATION", vai: "TRAVEL_AGENCY" });
HS_CU.id = hoSo({ ...HS_CU, loai: "PERSON", vai: "CUSTOMER" });
const dichVu = [{ kind: "catalog", catalogCode: "TD101", pickupChoice: "KHONG_DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 1350000 }, departDate: vnDate(3), legs: [] }];
// Mỗi khổ một đơn đã xác nhận cho bảng «Đổi khách» (lập + xác nhận TRƯỚC khi mở trình duyệt).
const DON = {};
for (const k of KHO) {
  const r = dung(await call(BH, "POST", "/api/orders", { customerName: "Khách Đổi Thử", customerPhone: "0903261009", customerEmail: "", customerNote: "", discount: 0, paymentNote: "", paymentTerm: "PREPAID", bookerPartyId: BIEN_XANH.id, services: dichVu, passengers: [] }), 201, "lập đơn");
  dung(await call(BH, "POST", `/api/orders/${r.order.id}/status`, { status: "confirmed" }), 200, "xác nhận đơn");
  DON[k.width] = r.order.id;
}

// ---- biểu thức trên trang ----
const O_TIM = "#o-doi-tac input[type=search]";
const giaTri = (id) => `document.getElementById(${JSON.stringify(id)}).value`;
const timVaChon = async (p, chu, partyId, goc = "document") => {
  await p.waitFor(`!!${goc}.querySelector(${JSON.stringify(O_TIM)})`, "ô tìm đối tác", 8000);
  await p.ev(`(() => { const o = ${goc}.querySelector(${JSON.stringify(O_TIM)}); o.focus(); o.value = ${JSON.stringify(chu)}; o.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  const nutChon = `${goc}.querySelector('#o-doi-tac .dqdt-ket-qua [data-party-id="${partyId}"]')`;
  await p.waitFor(`!!${nutChon}`, `kết quả «${chu}»`, 8000);
  await p.ev(`${nutChon}.click(), true`);
  await p.waitFor(`!!${goc}.querySelector('#o-doi-tac .dqdt-chon[data-party-id="${partyId}"]')`, `đã chọn «${chu}»`, 8000);
};
const doiDoiTac = (p) => p.ev(`document.querySelector('#o-doi-tac [data-action="doi-doi-tac"]').click(), true`);
const khongCongTacCu = (goc) => `(() => {
  const t = (${goc}).innerText;
  return { khachLe: /Khách lẻ/.test(t), quaDoiTac: /Qua đối tác/.test(t), donCua: /Đơn của/.test(t), nutCu: !!(${goc}).querySelector('[data-action^="dat-qua"]'), oDoiTac: !!(${goc}).querySelector('#o-doi-tac') };
})()`;
const KHONG_CU = { khachLe: false, quaDoiTac: false, donCua: false, nutCu: false, oDoiTac: true };
const the = (ten) => `[...document.querySelectorAll('#services .svc')].find((c) => c.querySelector('.svc-name')?.textContent === ${JSON.stringify(ten)})`;
const TEN_TD101 = "Tour 4 đảo Nha Trang";
const CO_HOP_ANH = "!!document.querySelector('[aria-labelledby=\"confirm-sheet-title\"]')";
/** Hộp «Ảnh gửi khách» tự mở sau khi lưu đơn (khuôn tinh-thu-hoa-hong-smoke): chờ tối đa 5 giây, có thì bấm ✕, chờ nó đóng — ảnh và axe chụp trang đơn, không chụp hộp. */
const dongHopAnh = async (p) => {
  await p.waitFor(CO_HOP_ANH, "hộp Ảnh gửi khách", 5000).catch(() => {});
  if (await p.ev(CO_HOP_ANH)) {
    await p.ev("document.querySelector('[aria-labelledby=\"confirm-sheet-title\"] .sheet-close').click(); true");
    await p.waitFor(`!${CO_HOP_ANH}`, "đóng hộp Ảnh gửi khách", 5000);
  }
};

const buoc = async (khung) => {
  const k = khung.width;
  let p = await env.as(BH, "/order-form", khung);
  await b.step(`${k}-1`, `${k}: Bán hàng chọn «${BIEN_XANH.ten}» ⇒ hai ô khách mang tên, số; sửa tên «Anh Nam», đổi sang «${SONG_BIEN.ten}» ⇒ tên giữ, số mới, có «${NHAN_DIEN_LAI}»; không còn «Khách lẻ», «Qua đối tác»; axe`, async () => {
    await p.waitFor(`!!document.querySelector(${JSON.stringify(O_TIM)})`, "ô Đối tác", 10000);
    assert.deepEqual(await p.ev(khongCongTacCu("document.querySelector('main')")), KHONG_CU, "màn Tạo đơn: một ô «Đối tác», không công tắc cũ");
    await timVaChon(p, "Biển Xanh", BIEN_XANH.id);
    await p.waitFor(`${giaTri("customerName")} === ${JSON.stringify(BIEN_XANH.ten)}`, "tự điền tên", 8000);
    assert.equal((await p.ev(giaTri("customerPhone"))).replace(/\D/g, ""), BIEN_XANH.so, "tự điền số chính");
    assert.equal(await p.ev(`document.querySelector('[data-action="dien-lai-doi-tac"]').hidden`), true, "ô trống ⇒ không cần lối điền lại");
    await p.ev(typeInto("#customerName", "Anh Nam"));
    await doiDoiTac(p);
    await timVaChon(p, "Sóng Biển", SONG_BIEN.id);
    await p.waitFor(`${giaTri("customerPhone")}.replace(/\\D/g, '') === ${JSON.stringify(SONG_BIEN.so)}`, "số nhận số mới", 8000);
    assert.equal(await p.ev(giaTri("customerName")), "Anh Nam", "ô tên đã sửa tay giữ nguyên");
    assert.equal(await p.ev(`(() => { const n = document.querySelector('[data-action="dien-lai-doi-tac"]'); return !!n && !n.hidden && n.getClientRects().length > 0 && n.innerText.trim(); })()`), NHAN_DIEN_LAI);
    assert.deepEqual(await p.ev(khongCongTacCu("document.querySelector('main')")), KHONG_CU);
    assert.equal(await p.ev(noCode), "");
    assert.equal(await p.ev(noOverflowX), true, "không tràn ngang");
    await p.ev(`document.getElementById('o-doi-tac').scrollIntoView({ block: 'start' }), true`);
    await chup(p, `01-tao-don-dien-lai-${k}`);
    await axe(p, `Tạo đơn, đã chọn đối tác ${k}`);
  });
  p.close();
  p = await env.as(BH, "/order-form", khung);
  await b.step(`${k}-2`, `${k}: Bán hàng chọn «${CHUA_SO.ten}» (không số chính) ⇒ ô tên được điền, ô số giữ nguyên, câu «Đối tác này chưa có số điện thoại.» kèm lối mở Danh bạ; axe`, async () => {
    await p.waitFor(`!!document.querySelector(${JSON.stringify(O_TIM)})`, "ô Đối tác", 10000);
    await p.ev(typeInto("#customerPhone", "0903 111 222"));
    await timVaChon(p, "Chưa Có Số", CHUA_SO.id);
    await p.waitFor(`${giaTri("customerName")} === ${JSON.stringify(CHUA_SO.ten)}`, "tự điền tên", 8000);
    await p.waitFor(`!!document.querySelector('#o-doi-tac [data-action="them-so-doi-tac"]')`, "câu thiếu số", 8000);
    assert.equal(await p.ev(giaTri("customerPhone")), "0903 111 222", "ô số giữ nguyên");
    const bao = await p.ev(`document.querySelector('#o-doi-tac [data-action="them-so-doi-tac"]').parentElement.innerText.replace(/\\s+/g, ' ').trim()`);
    assert.match(bao, /^Đối tác này chưa có số điện thoại\./, bao);
    assert.match(await p.ev(`document.querySelector('#o-doi-tac [data-action="them-so-doi-tac"]').getAttribute('href')`), new RegExp(CHUA_SO.id), "lối mở Danh bạ của đúng hồ sơ");
    assert.equal(await p.ev(noOverflowX), true);
    await p.ev(`document.getElementById('o-doi-tac').scrollIntoView({ block: 'start' }), true`);
    await chup(p, `02-tao-don-chua-co-so-${k}`);
    await axe(p, `Tạo đơn, đối tác chưa có số ${k}`);
  });
  p.close();
  p = await env.as(BH, `/order?id=${DON[k]}`, khung);
  await b.step(`${k}-3`, `${k}: bảng «Đổi khách» của đơn đã xác nhận ⇒ ô «Đối tác *», không còn «Khách lẻ», «Qua đối tác»; axe`, async () => {
    await p.waitFor(`!!document.querySelector('[data-action="change-booker"]')`, "nút Đổi khách", 15000);
    await p.ev(`document.querySelector('[data-action="change-booker"]').click(), true`);
    await p.waitFor(`!!document.querySelector('.sheet #o-doi-tac')`, "bảng Đổi khách có ô Đối tác", 8000);
    await sleep(500);
    assert.deepEqual(await p.ev(khongCongTacCu("document.querySelector('.sheet')")), KHONG_CU, "bảng Đổi khách: một ô «Đối tác»");
    assert.match(await p.ev(`document.querySelector('.sheet #o-doi-tac').innerText`), /Khách sạn Biển Xanh/, "nạp bên đặt đang lưu");
    await chup(p, `03-doi-khach-${k}`);
    await axe(p, `bảng Đổi khách ${k}`);
  });
  p.close();
  // Thực tập mở SAU CÙNG (chung kho cookie)
  p = await env.as(TT, "/order-form", khung);
  await b.step(`${k}-4`, `${k}: Thực tập «＋ Thêm đối tác mới» số trùng một hồ sơ ⇒ lưu được, đứng tên hồ sơ cũ, «${CAU_DUNG_LAI_HO_SO}», không thấy tên hồ sơ cũ; axe`, async () => {
    await p.waitFor(`!!document.querySelector('#o-doi-tac [data-action="them-doi-tac"]')`, "lối Thêm đối tác mới", 10000);
    await p.ev(`document.querySelector('#o-doi-tac [data-action="them-doi-tac"]').click(), true`);
    await p.waitFor(`document.querySelectorAll('#o-doi-tac input:not([type=search])').length === 2`, "hai ô Tên đối tác, Số điện thoại", 8000);
    await p.ev(`(() => { const [t, s] = document.querySelectorAll('#o-doi-tac input:not([type=search])'); for (const [o, v] of [[t, 'Chị Thực Tập Thêm'], [s, '0905 812 399']]) { o.value = v; o.dispatchEvent(new Event('input', { bubbles: true })); } return true; })()`);
    await p.waitFor(`${giaTri("customerName")} === 'Chị Thực Tập Thêm'`, "tự điền tên khách", 8000);
    assert.deepEqual(await p.ev(`[...document.querySelectorAll('#o-doi-tac input')].map((o) => getComputedStyle(o).fontSize)`), ["16px", "16px"], "ô gõ 16px");
    await chup(p, `04a-thuc-tap-them-doi-tac-${k}`);
    await axe(p, `Thực tập thêm đối tác ${k}`);
    await p.ev("document.getElementById('catalog-q').focus(); true");
    await p.ev(typeInto("#catalog-q", "TD101"));
    await p.waitFor("document.querySelectorAll('#catalog-list .catalog-pick').length === 1", "lọc TD101", 10000);
    await p.ev("document.querySelector('#catalog-list .catalog-pick').click(); true");
    await p.waitFor(`!!(${the(TEN_TD101)})`, "thẻ dịch vụ", 8000);
    await p.ev(`(() => { const n = (${the(TEN_TD101)})?.querySelector('[data-action="chon-khong-don"]'); if (n) n.click(); return true; })()`);
    if (!(await p.ev(giaTri("customerPhone")))) await p.ev(typeInto("#customerPhone", "0905 812 399"));
    await p.ev(typeInto("#orderDate", vnDate(4)));
    await sleep(300);
    await p.ev("document.getElementById('save').click(); true");
    try {
      await p.waitFor("location.pathname === '/order' && !!new URLSearchParams(location.search).get('id')", "chuyển tới /order?id=…", 15000);
    } catch (e) {
      const loi = await p.ev("(document.getElementById('save-error')?.hidden ? '' : document.getElementById('save-error')?.innerText) ?? ''").catch(() => "?");
      throw new Error(`${e.message}\n#save-error: ${loi}`);
    }
    const id = await p.ev("new URLSearchParams(location.search).get('id')");
    await p.waitFor(`document.body.innerText.includes(${JSON.stringify(CAU_DUNG_LAI_HO_SO)})`, "câu dùng lại hồ sơ", 15000);
    const [don] = env.sql(`SELECT booker_party_id AS ben FROM orders WHERE id = '${id}'`);
    assert.equal(don.ben, HS_CU.id, "đơn đứng tên hồ sơ cũ");
    assert.equal(env.sql(`SELECT count(*) AS n FROM pty_contact_point WHERE value_normalized = '${HS_CU.so}'`)[0].n, 1, "không sinh hồ sơ thứ hai");
    assert.equal(await p.ev(`document.body.innerText.includes(${JSON.stringify(HS_CU.ten)})`), false, "không thấy tên hồ sơ cũ");
    await dongHopAnh(p);
    assert.equal(await p.ev(`document.body.innerText.includes(${JSON.stringify(HS_CU.ten)})`), false, "trang đơn (sau khi đóng hộp ảnh) không thấy tên hồ sơ cũ");
    assert.equal(await p.ev(noOverflowX), true);
    await p.ev("window.scrollTo(0, 0), true");
    await chup(p, `04b-thuc-tap-dung-lai-${k}`);
    await axe(p, `trang đơn của Thực tập ${k}`);
  });
  p.close();
};

try {
  for (const khung of KHO) await buoc(khung);
} finally {
  await env.stop?.();
  await env.tat?.();
}
b.xong();
