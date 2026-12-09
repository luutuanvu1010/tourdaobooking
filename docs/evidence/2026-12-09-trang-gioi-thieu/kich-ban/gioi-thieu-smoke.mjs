// Kịch bản Chrome + axe — PHẦN GIỚI THIỆU của trang /dang-ky (kế hoạch docs/superpowers/plans/2026-12-09-trang-gioi-thieu-doi-tac.md, mục 6; T5). Hai khổ 390×844 và 1280×860.
// Khuôn chép từ docs/evidence/2026-11-30-khung-goc-dot-e/kich-ban/dang-ky-smoke.mjs. CHỈ D1 local tạm (startEnv của a2-cdp.mjs): không remote. Máy thử BẬT Turnstile bằng khoá thử của Cloudflare (route xin mã trả 503 khi Turnstile tắt) nên CẦN MẠNG. Email giả. Ảnh chụp ghi vào OUT NGOÀI kho (không bao giờ vào git).
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh OUT=<thư mục ảnh ngoài kho> TMPDIR=$(mktemp -d) node docs/evidence/2026-12-09-trang-gioi-thieu/kich-ban/gioi-thieu-smoke.mjs
// Mười điều của mục 6: (1) body có data-gioi-thieu, ba vùng hiện, một h1 «tour đảo Nha Trang», không #dk-dong, .dk-dau ẩn; (2) #dk-gui-ma nằm trong .khoi của main, hai thanh nút ẩn, ô email 16px;
// (3) 4 ô con số, số thẻ «Dành cho ai» = loại cá nhân mở, thẻ tổ chức, câu giấy tờ; (4) nút Gọi/Zalo, chân trang; (5) không tràn ngang, axe, ảnh tải xong; (6) máy đo khung = []; (7) «Đăng ký ngay» đưa con trỏ vào #dk-email;
// (8) Gửi mã ⇒ bước mã tắt giới thiệu, Quay lại ⇒ bật lại; (9) đóng nhận đăng ký ⇒ không giới thiệu, có #dk-dong; (10) ảnh toàn trang.
import "../../2026-11-30-khung-goc-dot-e/kich-ban/dat-out.mjs"; // OUT mặc định ngoài kho trước khi dp-lib đọc biến
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { insertStaffSqlThu, sleep, startEnv } from "../../2026-09-20-a2/kich-ban/a2-cdp.mjs";
import { axeNote, boDem, noOverflowX } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";
import { DO_TRONG_TRANG, chamO } from "../../../../scripts/giao-dien/cham-khung-goc.mjs";
import { khoaBam } from "../../../../src/modules/dang-ky/phien.ts";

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
      const giayTo = await p.ev(`[...document.querySelectorAll('.gt-hoi-dap details')].find((d) => d.querySelector('summary').textContent.includes('giấy tờ')).textContent`);
      assert.match(giayTo, /Họ tên/); assert.match(giayTo, /Số điện thoại/);
      // 4
      const gọi = await p.ev(`[...document.querySelectorAll('.gt-moi-cuoi a.nut')].map((a) => [a.innerText.trim(), a.getAttribute('href')])`);
      assert.ok(gọi.some(([t, hr]) => /^Gọi /.test(t) && hr.startsWith("tel:")), `nút Gọi: ${JSON.stringify(gọi)}`);
      const zaloCo = /^0[35789]\d{8}$/.test(String(company.hotline).replace(/\D/g, ""));
      assert.equal(gọi.some(([t, hr]) => t === "Nhắn Zalo" && hr.startsWith("https://zalo.me/")), zaloCo, "Nhắn Zalo theo số di động");
      const chan = await p.ev(`document.querySelector('.gt-chan').innerText.replace(/\\s+/g, ' ')`);
      assert.ok(chan.includes(company.name.trim()) && chan.includes("Mã số thuế"), `chân trang: ${chan}`);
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
