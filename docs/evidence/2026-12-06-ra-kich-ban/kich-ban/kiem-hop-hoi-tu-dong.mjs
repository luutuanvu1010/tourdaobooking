// Kiểm riêng bộ tự trả lời hộp hỏi bản 06/12 (`hop-hoi-tu-dong.mjs` cùng thư mục) trên hộp hỏi chung THẬT của Nền tảng (`hoiXacNhan`, web/bang-truot.ts), cả hai nhánh:
//   K1 «giữ nguyên»: kịch bản cài `window.__traLoiHopHoi` trả false ⇒ bộ tự trả lời hỏi đúng câu MỘT lần, bấm nút giữ (`.nut[data-cap="phu"]`), hộp đóng, KHÔNG gửi lệnh;
//       `window.confirm` không được gọi khi đã có `__traLoiHopHoi`.
//   K2 «đồng ý»: không cài `__traLoiHopHoi`, `window.confirm` giả trả true ⇒ bộ tự trả lời bấm nút đồng ý (`.nut[data-tong="nguy-hiem"]`), gửi đúng một lệnh, hiện kết quả.
//   K3 cờ tạm tắt `__hopHoiTuDongTat`: hộp MỞ và đứng yên (không bị tự bấm), kịch bản tự bấm nút giữ được.
// Nút thử: «Đặt lại PIN» trên thẻ «Sales Một» ở Quản lý tài khoản (tài khoản Quản trị, khổ 390): hộp hỏi «Đặt lại PIN của Sales Một? …»; đồng ý ⇒
// POST /api/staff/<id>/reset-pin rồi khối «PIN mới» (#secret). Chỉ chạm D1 tạm của máy thử riêng (a2-cdp `startEnv`), không cần mạng ngoài.
// Dùng để quan sát hàng rào chặn thật (Hiến pháp P16): phá nút đồng ý / nút giữ của `hoiXacNhan` ⇒ K2 / K1 đỏ; hoàn nguyên ⇒ xanh (ghi ở README-kich-ban.md).
// Chạy từ GỐC kho, sau `npm run build:web`:
//   CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-06-ra-kich-ban/kich-ban/kiem-hop-hoi-tu-dong.mjs
import "./dat-out.mjs";
import assert from "node:assert/strict";
import { ACCOUNTS, ok, sleep, startEnv } from "../../2026-09-20-a2/kich-ban/a2-cdp.mjs";
import { HOP_HOI_TU_DONG } from "./hop-hoi-tu-dong.mjs";

const MOB = { width: 390, height: 844, mobile: true };
const TEN = ACCOUNTS.salesA.name;
const CAU = `Đặt lại PIN của ${TEN}? PIN cũ, Face ID và mọi máy đang đăng nhập sẽ mất hiệu lực.`;
const HOP = '.sheet[role="alertdialog"]';
// Ghi nút nào trong chân hộp hỏi được bấm (data-tong của nút đồng ý, data-cap của nút giữ) — đặt ở pha bắt để thấy cả lần bấm do bộ tự trả lời gây ra.
const GHI_NUT = "document.addEventListener('click', (e) => { const n = e.target.closest && e.target.closest('.sheet-foot-xac-nhan button'); if (n) (window.__nutBam = window.__nutBam || []).push(n.getAttribute('data-tong') || n.getAttribute('data-cap')); }, true);";

const env = await startEnv();
let dat = 0;
let hong = 0;
const buoc = async (ten, fn) => {
  try {
    await fn();
    ok(ten);
    dat++;
  } catch (e) {
    hong++;
    console.log(`✗ ${ten}\n    ${String(e?.message ?? e).split("\n").slice(0, 8).join("\n    ")}`);
  }
};
/** Mở /staff bằng Quản trị ở 390; `tiem` chạy TRƯỚC mã trang ở mọi lần tải (sau bộ tự trả lời). */
const mo = async (tiem) => {
  const p = await env.openPage(MOB);
  await p.send("Page.addScriptToEvaluateOnNewDocument", { source: `${HOP_HOI_TU_DONG} ${GHI_NUT} ${tiem}` });
  const c = await env.login(ACCOUNTS.admin);
  await p.send("Network.setCookie", { name: c.name, value: c.value, url: env.base, httpOnly: true });
  await p.send("Page.navigate", { url: `${env.base}/staff` });
  await p.waitFor(`[...document.querySelectorAll('#list-cards .dong')].some((d) => d.textContent.includes(${JSON.stringify(TEN)}) && [...d.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Đặt lại PIN'))`, `thẻ ${TEN} có nút «Đặt lại PIN»`, 15000);
  return p;
};
const bamDatLai = (p) =>
  p.ev(`(() => { const d = [...document.querySelectorAll('#list-cards .dong')].find((x) => x.textContent.includes(${JSON.stringify(TEN)})); [...d.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Đặt lại PIN').click(); return true; })()`);
const soLenh = (p) => p.requests.filter((r) => r.method === "POST" && /^\/api\/staff\/[^/]+\/reset-pin$/.test(new URL(r.url).pathname)).length;
const khoiPin = (p) => p.ev("(() => { const s = document.getElementById('secret'); return !!s && !s.hidden && s.innerText.includes('PIN mới'); })()");

try {
  await buoc("K1) «giữ nguyên»: __traLoiHopHoi trả false ⇒ hỏi đúng câu một lần, bấm nút giữ (data-cap=phu), hộp đóng, không gửi lệnh, không gọi confirm", async () => {
    const p = await mo("window.__hoi = []; window.__traLoiHopHoi = (c) => { window.__hoi.push(c); return false; }; window.__goiConfirm = 0; window.confirm = () => { window.__goiConfirm++; return true; };");
    try {
      await bamDatLai(p);
      await p.waitFor("window.__hoi.length === 1", "bộ tự trả lời đã hỏi", 8000);
      await p.waitFor(`!document.querySelector('${HOP}')`, "hộp hỏi đóng sau khi bấm giữ", 8000);
      await sleep(800);
      assert.deepEqual(await p.ev("window.__hoi"), [CAU], "đúng câu hậu quả, hỏi một lần");
      assert.deepEqual(await p.ev("window.__nutBam"), ["phu"], "nút được bấm là nút giữ");
      assert.equal(await p.ev("window.__goiConfirm"), 0, "không gọi confirm khi đã có __traLoiHopHoi");
      assert.equal(soLenh(p), 0, "không gửi lệnh đặt lại PIN");
      assert.equal(await khoiPin(p), false, "không hiện khối PIN mới");
    } finally {
      p.close();
    }
  });

  await buoc("K2) «đồng ý»: chỉ confirm giả trả true ⇒ bấm nút đồng ý (data-tong=nguy-hiem), gửi đúng một lệnh đặt lại PIN, hiện khối PIN mới", async () => {
    const p = await mo("window.__hoi = []; window.confirm = (c) => { window.__hoi.push(c); return true; };");
    try {
      await bamDatLai(p);
      await p.waitFor("window.__hoi.length === 1", "bộ tự trả lời đã hỏi", 8000);
      await p.waitFor(`(() => { const s = document.getElementById('secret'); return !!s && !s.hidden && s.innerText.includes('PIN mới'); })()`, "khối PIN mới", 10000);
      assert.deepEqual(await p.ev("window.__hoi"), [CAU], "đúng câu hậu quả, hỏi một lần");
      assert.deepEqual(await p.ev("window.__nutBam"), ["nguy-hiem"], "nút được bấm là nút đồng ý của hộp hỏi đợt G1");
      assert.equal(soLenh(p), 1, "gửi đúng một lệnh đặt lại PIN");
    } finally {
      p.close();
    }
  });

  await buoc("K3) cờ __hopHoiTuDongTat: hộp mở và đứng yên 1,5 giây (không bị tự bấm, không hỏi), kịch bản tự bấm nút giữ được; không gửi lệnh", async () => {
    const p = await mo("window.__hoi = []; window.confirm = (c) => { window.__hoi.push(c); return true; }; window.__hopHoiTuDongTat = true;");
    try {
      await bamDatLai(p);
      await p.waitFor(`!!document.querySelector('${HOP}')`, "hộp hỏi mở", 8000);
      await sleep(1500);
      assert.equal(await p.ev(`!!document.querySelector('${HOP}')`), true, "hộp vẫn mở");
      assert.deepEqual(await p.ev("window.__hoi"), [], "bộ tự trả lời không hỏi khi cờ bật");
      assert.equal(await p.ev(`document.querySelector('${HOP} .sheet-body p').textContent`), CAU);
      await p.ev(`document.querySelector('${HOP} .sheet-foot-xac-nhan [data-cap="phu"]').click(); true`);
      await p.waitFor(`!document.querySelector('${HOP}')`, "hộp đóng sau khi kịch bản tự bấm giữ", 8000);
      assert.equal(soLenh(p), 0, "không gửi lệnh");
    } finally {
      p.close();
    }
  });
} finally {
  await env.stop();
}
console.log(`\nKIEM HOP HOI TU DONG: ${dat} ✓, ${hong} ✗`);
if (hong) process.exit(1);
console.log("KIEM HOP HOI TU DONG OK");
