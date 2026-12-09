// Kịch bản Chrome + axe — PHẦN GIỚI THIỆU của trang /dang-ky (kế hoạch docs/superpowers/plans/2026-12-09-trang-gioi-thieu-doi-tac.md, mục 6; T5). Hai khổ 390×844 và 1280×860.
// Khuôn chép từ docs/evidence/2026-11-30-khung-goc-dot-e/kich-ban/dang-ky-smoke.mjs. CHỈ D1 local tạm (startEnv của a2-cdp.mjs): không remote. Máy thử BẬT Turnstile bằng khoá thử của Cloudflare (route xin mã trả 503 khi Turnstile tắt) nên CẦN MẠNG. Email giả. Ảnh chụp ghi vào OUT NGOÀI kho (không bao giờ vào git).
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh OUT=<thư mục ảnh ngoài kho> TMPDIR=$(mktemp -d) node docs/evidence/2026-12-09-trang-gioi-thieu/kich-ban/gioi-thieu-smoke.mjs
// Mười điều của mục 6: (1) body có data-gioi-thieu, ba vùng hiện, một h1 «tour đảo Nha Trang», không #dk-dong, .dk-dau ẩn; (2) #dk-gui-ma nằm trong .khoi của main, hai thanh nút ẩn, ô email 16px;
// (3) 4 ô con số, số thẻ «Dành cho ai» = loại cá nhân mở, thẻ tổ chức, câu giấy tờ; (4) nút Gọi/Zalo, chân trang; (5) không tràn ngang, axe, ảnh tải xong; (6) máy đo khung = []; (7) «Đăng ký ngay» đưa con trỏ vào #dk-email;
// (8) Gửi mã ⇒ bước mã tắt giới thiệu, Quay lại ⇒ bật lại; (9) đóng nhận đăng ký ⇒ không giới thiệu, có #dk-dong; (10) ảnh toàn trang.
// Bằng chứng máy thêm sau vòng soát (mỗi ca ghi rõ khổ): (a) không đọc được /api/company, 390; (b) Quản trị tắt một loại cá nhân, 1280; (c) từng chủ đề của màn Giao diện, tương phản + axe, cả hai khổ;
// (d) sau bước mã ⇒ phiếu không có giới thiệu, tải lại vẫn vậy, 1280; (e) chân trang đúng địa chỉ và hotline của GET /api/company, cả hai khổ (trong bước A); (f) Enter trong ô email gửi mã, 390.
import "../../2026-11-30-khung-goc-dot-e/kich-ban/dat-out.mjs"; // OUT mặc định ngoài kho trước khi dp-lib đọc biến
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { insertStaffSqlThu, sleep, startEnv } from "../../2026-09-20-a2/kich-ban/a2-cdp.mjs";
import { axeNote, boDem, noOverflowX } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";
import { DO_TRONG_TRANG, chamO } from "../../../../scripts/giao-dien/cham-khung-goc.mjs";
import { khoaBam } from "../../../../src/modules/dang-ky/phien.ts";
import { CHU_DE } from "../../../../src/shared/chu-de.ts";

const _AXE = process.env.AXE_JS ? readFileSync(process.env.AXE_JS, "utf8") : null;
const axe = async (p, label) => {
  if (!_AXE) return;
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${_AXE}\n;true`);
  const v = await p.ev(`axe.run({ exclude: [['#topbar']] }).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help, target: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) })))`);
  assert.deepEqual(v.filter((x) => x.impact === "critical" || x.impact === "serious"), [], `axe (${label})`);
};

const OUT = process.env.OUT ?? "/tmp/gioi-thieu-dang-ky";
mkdirSync(OUT, { recursive: true });
const SECRET = randomBytes(48).toString("base64url");
const MOB = { width: 390, height: 844, mobile: true };
const RONG = { width: 1280, height: 860, mobile: false };
const CHU = { name: "Toàn Quyền Giới Thiệu", phone: "0900000861", pin: "246861", permissions: ["SUPER_ADMIN"] };

const env = await startEnv({ turnstile: true, vars: { SESSION_SECRET: SECRET } });
const b = boDem("GIOI THIEU DANG KY");
try {
  for (const stmt of (await insertStaffSqlThu(CHU)).split("\n")) if (stmt.trim()) env.sql(stmt);
  const nay = new Date().toISOString();
  if (env.sql("SELECT count(*) AS n FROM pty_privacy_policy")[0].n === 0) {
    env.sql(`INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by, covers_org_data) VALUES ('cs-gt', 1, 'Xác minh đối tác (bản thử)', 'Bản thử của chính sách riêng tư.', '${new Date(Date.now() - 3600000).toISOString()}', '${nay}', 'kich-ban', '${nay}', 'kich-ban', 1)`);
  }
  // API có Quản trị hệ thống: mở / đóng nhận đăng ký (khuôn tests/e2e/dang-ky.mjs).
  const ck = await env.login(CHU);
  const api = async (method, path, body) => {
    const r = await fetch(env.base + path, { method, headers: { "content-type": "application/json", origin: env.base, cookie: `${ck.name}=${ck.value}` }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  const datNhan = async (mo) => {
    const cs = await api("GET", "/api/dang-ky/chinh-sach");
    assert.equal(cs.status, 200);
    const ds = cs.body.loaiCoThe.filter((x) => !x.lyDoChuaMo).map((x) => x.ma);
    const r = await api("POST", "/api/dang-ky/chinh-sach", { nhanDangKy: mo, loaiMo: mo ? ds : [], dangHieuLuc: cs.body.id });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    return ds;
  };
  const moCauHinh = async () => { const r = await fetch(env.base + "/api/dang-ky/cau-hinh"); return r.json(); };
  const congTy = await fetch(env.base + "/api/company");
  assert.equal(congTy.status, 200, "GET /api/company phải 200 trên máy thử");
  const company = (await congTy.json()).company;
  console.log(`  công ty: ${company.name} · hotline ${company.hotline}`);

  const chup = async (p, ten, khung) => {
    await sleep(500);
    const cao = await p.ev("Math.ceil(document.documentElement.scrollHeight)");
    const dat = (h) => p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: h, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
    await dat(Math.max(khung.height, cao));
    await sleep(500);
    const r = await p.send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(OUT, `${ten}.png`), Buffer.from(r.result.data, "base64"));
    await dat(khung.height);
    await sleep(150);
  };
  const go = (p, sel, v) => p.ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); el.value = ${JSON.stringify(v)}; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  const bam = (p, sel) => p.ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); return true; })()`);
  const mo = async (khung, duong = "/dang-ky") => {
    const p = await env.openPage(khung);
    await p.send("Network.deleteCookies", { name: "td_dang_ky", url: env.base });
    await p.send("Page.navigate", { url: env.base + duong });
    await p.waitFor("document.readyState === 'complete'", `trang ${duong}`);
    return p;
  };
  const gieoMa = async (email, ma) => {
    const id = randomUUID();
    const emailKey = await khoaBam(SECRET, "email", email);
    const at = new Date(Date.now() + 1000).toISOString();
    env.sql(`INSERT INTO dk_email_code (id, email_key, code_hash, expires_at, attempts, created_at, updated_at) VALUES ('${id}', '${emailKey}', '${await khoaBam(SECRET, "ma", `${id}:${emailKey}:${ma}`)}', '${new Date(Date.now() + 10 * 60_000).toISOString()}', 0, '${at}', '${at}')`);
  };

  /** Bấm «Gửi mã» khi widget Turnstile (khoá thử) đã cho token: trang tự chặn khi chưa có token. */
  const guiMa = async (p, sel) => {
    await p.waitFor(`!!document.querySelector('#dk-xac-minh-nguoi iframe, #dk-xac-minh-nguoi input[name="cf-turnstile-response"]')`, "widget Turnstile dựng xong", 20000);
    for (let i = 0; i < 40; i++) {
      const tok = await p.ev(`(document.querySelector('#dk-xac-minh-nguoi input[name="cf-turnstile-response"]')?.value ?? '').length`);
      if (tok > 0) break;
      await sleep(500);
    }
    await bam(p, sel);
  };
  const loaiMo = await datNhan(true);
  const cauHinh = await moCauHinh();
  const soCaNhan = cauHinh.loaiMo.filter((x) => x.phan !== "CHI_TO_CHUC").length;
  const coToChuc = cauHinh.loaiMo.some((x) => x.phan !== "CA_NHAN") && cauHinh.phanToChucMo;
  console.log(`  mở ${loaiMo.length} loại; cá nhân ${soCaNhan}; tổ chức ${coToChuc}`);
  assert.equal(coToChuc, true, "máy thử phải mở được ít nhất một loại tổ chức để kiểm thẻ tổ chức");

  for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
    const p = await mo(khung);
    await b.step(`${hau}-A`, `${hau}: đang nhận đăng ký ⇒ phần giới thiệu (điều 1–7, 10) ${axeNote()}`, async () => {
      await p.waitFor(`!!document.querySelector('#dk-email') && document.body.hasAttribute('data-gioi-thieu')`, "chế độ giới thiệu", 15000);
      await p.waitFor(`document.querySelector('#gt-than footer') !== null`, "dựng xong", 20000);
      // Ảnh «loading=lazy» chỉ tải khi cuộn tới: cuộn từng màn xuống đáy rồi về đầu.
      for (let y = 0; y <= (await p.ev("document.documentElement.scrollHeight")); y += khung.height / 2) { await p.ev(`window.scrollTo(0, ${y})`); await sleep(120); }
      await p.waitFor(`[...document.images].every((i) => i.complete)`, "ảnh tải xong", 20000);
      await p.ev("window.scrollTo(0, 0)");
      await sleep(600);
      // 1
      assert.equal(await p.ev(`['gt-dau','gt-loi-moi','gt-than'].every((id) => { const e = document.getElementById(id); return !e.hidden && e.getClientRects().length > 0; })`), true, "ba vùng hiện");
      const h1 = await p.ev(`[...document.querySelectorAll('h1')].filter((e) => e.getClientRects().length > 0 && !e.closest('[hidden]')).map((e) => e.innerText.replace(/\\s+/g, ' '))`);
      assert.equal(h1.length, 1, `đúng một h1 hiện: ${JSON.stringify(h1)}`);
      assert.match(h1[0], /tour đảo Nha Trang/);
      assert.equal(await p.ev(`!!document.querySelector('#dk-dong')`), false);
      assert.equal(await p.ev(`[...document.querySelectorAll('.dk-dau')].every((e) => e.getClientRects().length === 0)`), true, ".dk-dau ẩn");
      // 2
      assert.equal(await p.ev(`(() => { const n = document.querySelector('#dk-gui-ma'); return !!n && !!n.closest('main .khoi') && !n.closest('#thanh-nut, #thanh-day'); })()`), true, "#dk-gui-ma trong .khoi của main");
      assert.equal(await p.ev(`['thanh-nut','thanh-day'].every((id) => { const e = document.getElementById(id); return !e || e.hidden || e.getClientRects().length === 0; })`), true, "hai thanh nút ẩn");
      assert.equal(await p.ev(`getComputedStyle(document.querySelector('#dk-email')).fontSize`), "16px");
      // 3
      assert.equal(await p.ev(`document.querySelectorAll('.gt-so-o').length`), 4, "4 ô con số");
      const nCaNhan = await p.ev(`document.querySelectorAll('.gt-danh-cho-ai .gt-the:not(.gt-to-chuc)').length`);
      assert.equal(nCaNhan, soCaNhan, "số thẻ cá nhân = loại cá nhân đang mở");
      assert.equal(await p.ev(`!!document.querySelector('.gt-danh-cho-ai .gt-to-chuc')`), coToChuc, "thẻ tổ chức theo loại tổ chức mở");
      // Thẻ cùng hàng (khổ rộng, mỗi lưới thẻ một hàng): mép trên phần mô tả phải thẳng nhau. Người kiểm lại 9/12 thấy luật chừa hai dòng cho tên thẻ từng không có tác dụng
      // (thẻ là .khoi nên tự là vùng chứa); phép đo này giữ cho lỗi đó không quay lại.
      if (hau === "1280") {
        const lech = await p.ev(`[...document.querySelectorAll('#gt-than .luoi')].map((l) => { const t = [...l.querySelectorAll(':scope > .gt-the:not(.gt-to-chuc) > .khoi-mo-ta')].map((e) => Math.round(e.getBoundingClientRect().top)); return t.length > 1 ? Math.max(...t) - Math.min(...t) : 0; })`);
        assert.ok(lech.length >= 2 && lech.every((d) => d <= 2), `mô tả của các thẻ cùng hàng lệch nhau (điểm ảnh, theo từng lưới): ${JSON.stringify(lech)}`);
      }
      const giayTo = await p.ev(`[...document.querySelectorAll('.gt-hoi-dap details')].find((d) => d.querySelector('summary').textContent.includes('giấy tờ')).textContent`);
      assert.match(giayTo, /Họ tên/); assert.match(giayTo, /Số điện thoại/);
      // 4
      const gọi = await p.ev(`[...document.querySelectorAll('.gt-moi-cuoi a.nut')].map((a) => [a.innerText.trim(), a.getAttribute('href')])`);
      assert.ok(gọi.some(([t, hr]) => /^Gọi /.test(t) && hr.startsWith("tel:")), `nút Gọi: ${JSON.stringify(gọi)}`);
      const zaloCo = /^0[35789]\d{8}$/.test(String(company.hotline).replace(/\D/g, ""));
      assert.equal(gọi.some(([t, hr]) => t === "Nhắn Zalo" && hr.startsWith("https://zalo.me/")), zaloCo, "Nhắn Zalo theo số di động");
      const chan = await p.ev(`document.querySelector('.gt-chan').innerText.replace(/\\s+/g, ' ')`);
      assert.ok(chan.includes(company.name.trim()) && chan.includes("Mã số thuế"), `chân trang: ${chan}`);
      assert.ok(chan.includes(company.address.trim()), `chân trang có địa chỉ ${company.address}: ${chan}`);
      assert.ok(chan.includes(`Hotline: ${company.hotline.trim()}`), `chân trang có hotline nguyên văn ${company.hotline}: ${chan}`);
      console.log(`  [${hau}] (e) chân trang khớp GET /api/company: địa chỉ và hotline đúng`);
      // 5
      assert.equal(await p.ev(noOverflowX), true, "không tràn ngang");
      const anh = await p.ev(`[...document.images].map((i) => [i.getAttribute('src').slice(-28), i.naturalWidth])`);
      assert.deepEqual(anh.filter(([, w]) => !(w > 0)), [], `mọi ảnh tải xong: ${JSON.stringify(anh)}`);
      // 6
      await p.ev("window.scrollTo(0, 0)");
      const o = await p.ev(DO_TRONG_TRANG);
      const loi = chamO(o, "bieu-mau");
      console.log(`  [${hau}] máy đo khung: chamO = ${JSON.stringify(loi)}; khuôn ${o.khuon}; soKhoi ${o.soKhoi}; vo ${JSON.stringify(o.vo)}; bongKhoi ${o.bongKhoi}; tiLeDam ${o.tiLeDam}; nutDac ${o.nutDac}; nhip ${JSON.stringify(o.nhip)}; noiDung ${o.noiDung}`);
      assert.deepEqual(loi, [], `máy đo khung ${hau}: ${JSON.stringify(o).slice(0, 700)}`);
      // axe + ảnh
      await axe(p, `giới thiệu ${hau}`);
      await chup(p, `gioi-thieu-${hau}`, khung);
      // Tuỳ chọn: chụp thêm một ảnh theo bộ núm giao diện của bản chạy thật (ảnh gửi chủ dự án xem). GIAO_DIEN_CSS = đường dẫn tệp đã tải từ /giao-dien.css của bản chạy thật,
      // để NGOÀI kho. Kịch bản chỉ tiêm tệp đó vào trang lúc chụp (thẻ style cuối head), không đổi mã sản phẩm, rồi gỡ ra để các bước sau chạy như cũ.
      if (process.env.GIAO_DIEN_CSS) {
        const css = readFileSync(process.env.GIAO_DIEN_CSS, "utf8");
        await p.ev(`(() => { const s = document.createElement('style'); s.id = 'chup-theo-ban-that'; s.textContent = ${JSON.stringify(css)}; document.head.append(s); return 1; })()`);
        await p.ev("document.fonts.ready.then(() => 1)");
        await sleep(600);
        await chup(p, `gioi-thieu-ban-that-${hau}`, khung);
        await p.ev("(() => { document.getElementById('chup-theo-ban-that')?.remove(); return 1; })()");
        await sleep(300);
      }
    });
    await b.step(`${hau}-B`, `${hau}: «Đăng ký ngay» ⇒ con trỏ ở #dk-email (điều 7)`, async () => {
      await p.ev("window.scrollTo(0, document.documentElement.scrollHeight)");
      await sleep(300);
      assert.equal(await bam(p, '.gt-moi-cuoi a.nut[data-co="lon"][href="#dk-email"]'), true, "có nút Đăng ký ngay");
      await p.waitFor(`document.activeElement && document.activeElement.id === 'dk-email'`, "con trỏ vào ô email", 4000);
      await sleep(2500); // cuộn mượt về thẻ đăng ký
      const hienTrongKhung = await p.ev(`(() => { const r = document.querySelector('#dk-email').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()`);
      assert.equal(hienTrongKhung, true, "ô email nằm trong màn hình sau khi cuộn");
    });
    await b.step(`${hau}-C`, `${hau}: nhập email, Gửi mã ⇒ bước mã tắt giới thiệu; Quay lại ⇒ bật lại (điều 8)`, async () => {
      const email = `gioi.thieu.${hau}@example.com`;
      await go(p, "#dk-email", email);
      await guiMa(p, "#dk-gui-ma");
      await p.waitFor(`!!document.querySelector('#dk-ma')`, "bước nhập mã", 15000).catch(async (e) => {
        throw new Error(`${e.message}\n  chữ trên trang: ${(await p.ev("document.querySelector('main').innerText.replace(/\\s+/g, ' ').slice(0, 400)"))}\n  lỗi console: ${JSON.stringify(p.consoleErrors)}\n  api: ${JSON.stringify(p.requests.filter((r) => r.url.includes('/api/')).map((r) => r.method + ' ' + r.url.slice(-30)))}`);
      });
      assert.equal(await p.ev(`document.body.hasAttribute('data-gioi-thieu')`), false, "mất data-gioi-thieu");
      assert.equal(await p.ev(`['gt-dau','gt-loi-moi','gt-than'].every((id) => document.getElementById(id).hidden)`), true, "ba vùng ẩn");
      assert.equal(await p.ev(`[...document.querySelectorAll('.dk-dau')].some((e) => e.getClientRects().length > 0)`), true, ".dk-dau hiện");
      assert.equal(await p.ev(`(() => { const n = document.querySelector('#dk-xac-nhan-ma'); return !!n && !!n.closest('#thanh-nut, #thanh-day, .thanh-nut, .thanh-day'); })()`), true, "#dk-xac-nhan-ma trong thanh nút của trang");
      assert.equal(await p.ev(noOverflowX), true);
      await chup(p, `buoc-ma-${hau}`, khung);
      await axe(p, `bước mã ${hau}`);
      const quay = await p.ev(`(() => { const x = [...document.querySelectorAll('button, a')].find((e) => e.innerText.trim() === 'Quay lại' && e.getClientRects().length > 0); if (!x) return false; x.click(); return true; })()`);
      assert.equal(quay, true, "có nút Quay lại");
      await p.waitFor(`document.body.hasAttribute('data-gioi-thieu') && !!document.querySelector('#dk-email')`, "giới thiệu bật lại", 8000);
      assert.equal(await p.ev(`['gt-dau','gt-loi-moi','gt-than'].every((id) => !document.getElementById(id).hidden)`), true, "ba vùng hiện lại");
    });
    p.close();
  }

  // ---- Đo tương phản: màu đọc từ trang (computed style), tính tỉ lệ WCAG ở đây ----
  const sang = ([r, g, bl]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bl); };
  const mau = (css) => { const m = /rgba?\(([^)]+)\)/.exec(css); assert.ok(m, `không đọc được màu: ${css}`); const [r, g, bl, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); assert.ok(a === 1, `màu có độ trong ${css}`); return [r, g, bl]; };
  const tiLe = (a, c) => { const x = sang(mau(a)), y = sang(mau(c)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const doMau = (p) => p.ev(`(() => {
    const cs = (e, k) => getComputedStyle(e)[k];
    const dk = [...document.querySelectorAll('.gt-moi-cuoi a.nut')];
    const dangKy = dk.find((a) => a.innerText.trim() === 'Đăng ký ngay');
    const goi = dk.find((a) => /^Gọi /.test(a.innerText.trim()));
    const guiMa = document.querySelector('#dk-gui-ma');
    const dai = document.querySelector('.gt-moi-cuoi');
    return { dangKyChu: cs(dangKy, 'color'), dangKyNen: cs(dangKy, 'backgroundColor'), dai: cs(dai, 'backgroundColor'), goiChu: goi ? cs(goi, 'color') : null, guiChu: cs(guiMa, 'color'), guiNen: cs(guiMa, 'backgroundColor'), primary: cs(document.documentElement, '--c-primary') || getComputedStyle(document.documentElement).getPropertyValue('--c-primary') };
  })()`);

  // (a) Không đọc được /api/company (khổ 390)
  await b.step("390-a", "390: chặn GET /api/company ⇒ không nút Gọi, không Nhắn Zalo, số ở thanh đầu ẩn, chân trang chỉ còn tourdao.vn; thẻ đăng ký và «Gửi mã» vẫn có", async () => {
    const p = await env.openPage(MOB);
    try {
      await p.send("Network.enable");
      await p.send("Network.setBlockedURLs", { urls: ["*/api/company*"] });
      await p.send("Network.deleteCookies", { name: "td_dang_ky", url: env.base });
      await p.send("Page.navigate", { url: env.base + "/dang-ky" });
      await p.waitFor(`document.querySelector('#gt-than footer') !== null && document.body.hasAttribute('data-gioi-thieu')`, "dựng xong", 20000);
      await sleep(1500);
      const t = await p.ev(`({
        goi: [...document.querySelectorAll('a.nut')].filter((a) => /^Gọi /.test(a.innerText.trim())).length,
        zalo: [...document.querySelectorAll('a.nut')].filter((a) => a.innerText.trim() === 'Nhắn Zalo').length,
        hotlineDau: document.querySelector('.gt-hotline').getClientRects().length,
        chanCty: document.querySelector('.gt-chan-cty').getClientRects().length,
        chan: document.querySelector('.gt-chan').innerText.replace(/\s+/g, ' ').trim(),
        email: !!document.querySelector('#dk-email'), gui: !!document.querySelector('#dk-gui-ma') })`);
      assert.equal(t.goi, 0, "không nút Gọi"); assert.equal(t.zalo, 0, "không Nhắn Zalo");
      assert.equal(t.hotlineDau, 0, "số ở thanh đầu ẩn"); assert.equal(t.chanCty, 0, "dòng công ty ở chân trang ẩn");
      assert.equal(t.chan, "tourdao.vn", `chân trang chỉ còn liên kết tourdao.vn: ${t.chan}`);
      assert.ok(t.email && t.gui, "thẻ đăng ký và nút Gửi mã vẫn có");
      console.log("  [390] (a) chặn /api/company: đạt");
    } finally {
      await p.send("Network.setBlockedURLs", { urls: [] }).catch(() => undefined);
      p.close();
    }
  });

  // (b) Quản trị tắt một loại cá nhân (khổ 1280)
  await b.step("1280-b", "1280: Quản trị hệ thống tắt loại TAXI_DRIVER (POST /api/dang-ky/chinh-sach) ⇒ số thẻ «Dành cho ai» giảm đúng một, không còn thẻ tên loại đó; bật lại", async () => {
    const loai = (await moCauHinh()).loaiMo.find((x) => x.ma === "TAXI_DRIVER");
    assert.ok(loai && loai.phan !== "CHI_TO_CHUC", "TAXI_DRIVER là loại cá nhân đang mở");
    const dem = (p) => p.ev(`[...document.querySelectorAll('.gt-danh-cho-ai .gt-the:not(.gt-to-chuc)')].map((e) => e.querySelector('.gt-h3').innerText.trim())`);
    let truoc;
    { const p = await mo(RONG); await p.waitFor(`document.querySelector('#gt-than footer') !== null`, "dựng xong", 20000); truoc = await dem(p); p.close(); }
    assert.ok(truoc.includes(loai.ten), `có thẻ ${loai.ten} khi đang mở: ${JSON.stringify(truoc)}`);
    const cs = await api("GET", "/api/dang-ky/chinh-sach");
    const ds = cs.body.loaiCoThe.filter((x) => !x.lyDoChuaMo).map((x) => x.ma);
    try {
      const r = await api("POST", "/api/dang-ky/chinh-sach", { nhanDangKy: true, loaiMo: ds.filter((m) => m !== "TAXI_DRIVER"), dangHieuLuc: cs.body.id });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      const p = await mo(RONG);
      await p.waitFor(`document.querySelector('#gt-than footer') !== null`, "dựng xong", 20000);
      const sau = await dem(p);
      p.close();
      assert.equal(sau.length, truoc.length - 1, `số thẻ giảm đúng một: ${truoc.length} → ${sau.length}`);
      assert.ok(!sau.includes(loai.ten), `không còn thẻ ${loai.ten}: ${JSON.stringify(sau)}`);
      console.log(`  [1280] (b) tắt TAXI_DRIVER: ${truoc.length} → ${sau.length} thẻ cá nhân`);
    } finally {
      await datNhan(true);
    }
  });

  // (c) Từng chủ đề của màn Giao diện: tương phản + axe, cả hai khổ. Lệnh: PUT /api/giao-dien { tokens, version } với khoá "chu-de" (web/giao-dien.ts, src/modules/giao-dien/index.ts).
  const gd0 = await api("GET", "/api/giao-dien");
  assert.equal(gd0.status, 200, JSON.stringify(gd0.body));
  let gdHienTai = gd0.body;
  const datChuDe = async (ma) => {
    const tokens = { ...gdHienTai.tokens };
    if (ma === null) delete tokens["chu-de"]; else tokens["chu-de"] = ma;
    const r = await api("PUT", "/api/giao-dien", { tokens, version: gdHienTai.version });
    assert.equal(r.status, 200, `PUT /api/giao-dien: ${JSON.stringify(r.body)}`);
    gdHienTai = r.body;
  };
  const tiLeChuDe = {};
  try {
    for (const cd of CHU_DE) {
      await datChuDe(cd.ma);
      for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
        await b.step(`${hau}-c-${cd.ma}`, `${hau}: chủ đề «${cd.ma}» ⇒ tương phản nút và dải mời đạt, axe không lỗi nặng ${axeNote()}`, async () => {
          const p = await env.openPage(khung);
          try {
            await p.send("Network.deleteCookies", { name: "td_dang_ky", url: env.base });
            await p.send("Page.navigate", { url: env.base + "/dang-ky" });
            await p.waitFor(`document.querySelector('#gt-than footer') !== null && document.body.hasAttribute('data-gioi-thieu')`, "dựng xong", 20000);
            // Bỏ bản đệm của service worker (nó phục vụ bản cũ rồi cập nhật ở nền): nạp lại bảng chủ đề rồi tải lại trang.
            await p.ev(`fetch('/giao-dien.css', { cache: 'reload' }).then(() => true)`);
            await p.send("Page.reload", { ignoreCache: true });
            await p.waitFor(`document.readyState === 'complete' && document.querySelector('#gt-than footer') !== null`, "tải lại xong", 20000);
            await p.waitFor(`[...document.querySelectorAll('.gt-moi-cuoi a.nut')].some((a) => /^Gọi /.test(a.innerText.trim()))`, "nút Gọi (công ty đã về)", 15000);
            const m = await doMau(p);
            const t = {
              chuNutDangKy: tiLe(m.dangKyChu, m.dangKyNen), nenNutSoDai: tiLe(m.dangKyNen, m.dai),
              chuGoiSoDai: tiLe(m.goiChu, m.dai), chuGuiMa: tiLe(m.guiChu, m.guiNen),
            };
            tiLeChuDe[`${cd.ma}/${hau}`] = { ...Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Number(v.toFixed(2))])), primary: String(m.primary).trim() };
            console.log(`  [${hau}] (c) chủ đề ${cd.ma}: chữ «Đăng ký ngay»/nền nút ${t.chuNutDangKy.toFixed(2)}; nền nút/nền dải mời ${t.nenNutSoDai.toFixed(2)}; chữ «Gọi»/nền dải mời ${t.chuGoiSoDai.toFixed(2)}; chữ «Gửi mã»/nền ${t.chuGuiMa.toFixed(2)}; --c-primary ${String(m.primary).trim()}`);
            assert.ok(t.chuNutDangKy >= 4.5, `chữ «Đăng ký ngay» ${t.chuNutDangKy}`);
            assert.ok(t.nenNutSoDai >= 3, `nền nút «Đăng ký ngay» so với nền dải mời ${t.nenNutSoDai}`);
            assert.ok(t.chuGoiSoDai >= 4.5, `chữ «Gọi» ${t.chuGoiSoDai}`);
            assert.ok(t.chuGuiMa >= 4.5, `chữ «Gửi mã» ${t.chuGuiMa}`);
            await axe(p, `giới thiệu ${hau} chủ đề ${cd.ma}`);
          } finally { p.close(); }
        });
      }
    }
  } finally {
    // Trả về trạng thái ban đầu của chủ đề (khoá "chu-de" có hay không và giá trị cũ).
    const cu = gd0.body.tokens["chu-de"];
    await datChuDe(cu === undefined ? null : cu);
    const lai = await api("GET", "/api/giao-dien");
    assert.deepEqual(lai.body.tokens, gd0.body.tokens, "chủ đề trả về như ban đầu");
    console.log(`  (c) đã trả chủ đề về ban đầu (${cu === undefined ? "chưa chọn" : cu}); bản ${lai.body.version}`);
  }
  console.log("  (c) tổng hợp tỉ lệ:", JSON.stringify(tiLeChuDe));

  // (d) Sau bước mã: phiếu không có phần giới thiệu; tải lại (phiên đăng ký còn hạn) vào thẳng phiếu (khổ 1280)
  await b.step("1280-d", "1280: Gửi mã → nhập mã ⇒ phiếu, không có data-gioi-thieu, ba vùng ẩn; tải lại ⇒ vào thẳng phiếu, vẫn không giới thiệu", async () => {
    const email = "gioi.thieu.phieu@example.com";
    const p = await mo(RONG);
    try {
      await p.waitFor(`!!document.querySelector('#dk-email') && document.body.hasAttribute('data-gioi-thieu')`, "giới thiệu", 15000);
      await go(p, "#dk-email", email);
      await guiMa(p, "#dk-gui-ma");
      await p.waitFor(`!!document.querySelector('#dk-ma')`, "bước nhập mã", 15000);
      await gieoMa(email, "428613");
      await go(p, "#dk-ma", "428613");
      await bam(p, "#dk-xac-nhan-ma");
      await p.waitFor(`!!document.querySelector('#dk-ho-ten')`, "biểu mẫu phiếu", 15000);
      const kiem = (nhan) => p.ev(`({ coThuocTinh: document.body.hasAttribute('data-gioi-thieu'), vungAn: ['gt-dau','gt-loi-moi','gt-than'].every((id) => document.getElementById(id).hidden && document.getElementById(id).getClientRects().length === 0) })`).then((v) => { assert.equal(v.coThuocTinh, false, `${nhan}: không data-gioi-thieu`); assert.equal(v.vungAn, true, `${nhan}: ba vùng ẩn`); });
      await kiem("sau xác nhận mã");
      await p.send("Page.reload", { ignoreCache: true });
      await p.waitFor(`!!document.querySelector('#dk-ho-ten')`, "vào thẳng phiếu sau khi tải lại", 15000);
      await sleep(800);
      assert.equal(await p.ev(`!!document.querySelector('#dk-email')`), false, "không quay về bước email");
      await kiem("sau tải lại");
    } finally { p.close(); }
  });

  // (f) Enter trong ô email gửi mã (khổ 390)
  await b.step("390-f", "390: gõ email rồi nhấn phím Enter trong ô (không bấm nút) ⇒ sang bước mã", async () => {
    const p = await mo(MOB);
    try {
      await p.waitFor(`!!document.querySelector('#dk-email') && document.body.hasAttribute('data-gioi-thieu')`, "giới thiệu", 15000);
      await p.waitFor(`!!document.querySelector('#dk-xac-minh-nguoi iframe, #dk-xac-minh-nguoi input[name="cf-turnstile-response"]')`, "widget Turnstile", 20000);
      for (let i = 0; i < 40; i++) { if ((await p.ev(`(document.querySelector('#dk-xac-minh-nguoi input[name="cf-turnstile-response"]')?.value ?? '').length`)) > 0) break; await sleep(500); }
      await go(p, "#dk-email", "gioi.thieu.enter@example.com");
      await p.ev(`document.querySelector('#dk-email').focus(), true`);
      await p.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13, text: "\r", unmodifiedText: "\r" });
      await p.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
      await p.waitFor(`!!document.querySelector('#dk-ma')`, "bước nhập mã sau Enter", 15000);
      assert.equal(await p.ev(`document.body.hasAttribute('data-gioi-thieu')`), false);
    } finally { p.close(); }
  });

  // 9. Đóng nhận đăng ký rồi tải lại.
  await datNhan(false);
  for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
    const p = await mo(khung);
    await b.step(`${hau}-D`, `${hau}: đóng nhận đăng ký ⇒ không giới thiệu, có #dk-dong, bố cục như cũ (điều 9)${axeNote()}`, async () => {
      await p.waitFor(`!!document.querySelector('#dk-dong')`, "câu đóng đăng ký", 15000);
      assert.equal(await p.ev(`document.body.hasAttribute('data-gioi-thieu')`), false);
      assert.equal(await p.ev(`['gt-dau','gt-loi-moi','gt-than'].every((id) => document.getElementById(id).hidden)`), true);
      assert.equal(await p.ev(`document.getElementById('gt-than').getClientRects().length`), 0);
      assert.equal(await p.ev(noOverflowX), true);
      await chup(p, `dong-${hau}`, khung);
      await axe(p, `đóng ${hau}`);
    });
    p.close();
  }
} finally {
  b.xong();
  await env.stop();
}
