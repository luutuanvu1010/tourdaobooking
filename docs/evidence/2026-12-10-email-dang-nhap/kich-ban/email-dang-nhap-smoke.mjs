// Kịch bản Chrome — khối «Email đăng nhập» ở trang Tôi và chữ gợi ý màn Đăng nhập (ADR-0259 Đ7; kế hoạch 2026-12-10-email-dang-nhap-moi-tai-khoan, Task 7).
// ĐÃ VIẾT, CHƯA CHẠY lúc soạn (10/12/2026): hai route máy chủ (Task 4) đang thi công song song; chạy sau khi phần máy chủ vào cùng nhánh.
// Khuôn: docs/evidence/2026-11-30-khung-goc-dot-e/kich-ban/hai-lop-email.mjs (D1 tạm + wrangler dev + Chrome headless, không cần mạng ngoài).
// Mã: không đọc được hộp thư ⇒ để nút «Gửi mã» THẬT tạo dòng `aut_login_email_code` (giữ `email_hash` HMAC thật của máy chủ), rồi ghi đè `code_hash` của dòng đang mở
// bằng băm của mã biết trước (sha256 "<staffId>:<id>:<mã>", cùng `emailCodeHash`). Không cần biết SESSION_SECRET. Người gửi thư: `FEEDBACK_MAIL_FROM` cho binding EMAIL cục bộ.
// Chạy từ GỐC repo, sau `npm run build:web` và `npm run db:migrate:local` không cần (startEnv tự áp migration lên D1 tạm):
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh OUT=<thư mục ảnh, ngoài kho> node docs/evidence/2026-12-10-email-dang-nhap/kich-ban/email-dang-nhap-smoke.mjs
// Mỗi bước in ✓/✗; thoát 1 nếu có bước ✗.
//   1  màn Đăng nhập: chữ gợi ý ô định danh nói cả số lẫn email
//   2  trang Tôi (Bán hàng, 390): khối «Email đăng nhập» «Đang dùng: Chưa có», không có dòng «Đăng nhập bằng»; «Thêm email đăng nhập» → ô email (type=email, 16px) + ô PIN (16px);
//      email sai dạng → câu tại chỗ, không gọi máy chủ; PIN sai → câu máy chủ, không có dòng mã; PIN đúng → bước nhập mã (ô mã numeric, one-time-code, 16px); địa chỉ không lọt
//      vào localStorage / sessionStorage / URL; mã sai → báo; mã đúng → «Đang dùng: <email>», dòng «Đăng nhập bằng: số … hoặc email …» hiện ngay (không tải lại trang);
//      không tràn ngang 390 / 320
//   3  đăng xuất → đăng nhập bằng EMAIL (chữ hoa) + PIN → vào Nền tảng (hoặc tới bước hai lớp nếu tài khoản có)
//   4  trang Tôi khổ máy tính 1280: khối đã có email, nút «Đổi email đăng nhập» mở bước một; không tràn ngang
//   5  console sạch, không lỗi CSP (axe ở bước 1, 2, 4 khi có AXE_JS)
import { createHash } from "node:crypto";

process.env.OUT ??= "/tmp/email-dang-nhap-smoke";
const { ACCOUNTS, startEnv, sleep } = await import("../../2026-09-20-a2/kich-ban/a2-cdp.mjs");
const { assert, axeNote, boDem, noOverflowX, shotFull, txt } = await import("../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs");
const { readFileSync: _doc } = await import("node:fs");
const _AXE = process.env.AXE_JS ? _doc(process.env.AXE_JS, "utf8") : null;
// axe bỏ qua thanh trên `#topbar` (nút ảnh đại diện, label-content-name-mismatch đỏ ở MỌI trang — đã ghi ở đợt D1), như bản chép đợt E.
const axe = async (p, label) => {
  if (!_AXE) return;
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${_AXE}\n;true`);
  const v = await p.ev(`axe.run({ exclude: [['#topbar']] }).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help, target: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) })))`);
  assert.deepEqual(v.filter((x) => x.impact === "critical" || x.impact === "serious"), [], `axe (${label})`);
};

const M = { width: 390, height: 844, mobile: true };
const NARROW = { width: 320, height: 568, mobile: true };
const DESK = { width: 1280, height: 820, mobile: false };
const NV = ACCOUNTS.salesA;
const DIA_CHI = "NhanVien.Thu@Example.com"; // gõ chữ hoa — máy chủ lưu dạng chuẩn hoá
const CHUAN = DIA_CHI.toLowerCase();
const MA = "864209";

const env = await startEnv({ vars: { FEEDBACK_MAIL_FROM: "no-reply@tourdao.vn" } });
const b = boDem("EMAIL DANG NHAP");
const pages = [];
const q = (sel) => `document.querySelector(${JSON.stringify(sel)})`;
const go = async (p, path) => {
  await p.send("Page.navigate", { url: env.base + path });
  await p.waitFor("document.readyState === 'complete'", `trang ${path} tải xong`);
};
const type = (p, sel, v) => p.ev(`(() => { const el = ${q(sel)}; if (!el) return false; el.value = ${JSON.stringify(v)}; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
const bam = (p, scope, label) =>
  p.ev(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(scope)} + ' button')].find((x) => x.textContent.trim() === ${JSON.stringify(label)} && x.getClientRects().length > 0); if (!b) return false; b.click(); return true; })()`);
const mustBam = async (p, scope, label) => assert.ok(await bam(p, scope, label), `không thấy nút "${label}" trong ${scope}`);
const fontPx = (p, sel) => p.ev(`parseFloat(getComputedStyle(${q(sel)}).fontSize)`);
const dangXuat = (p) => p.ev("fetch('/api/auth/logout', { method: 'POST' }).then(() => true)");
const dienDangNhap = async (p, dinhDanh, pin) => {
  await go(p, "/login");
  await p.waitFor(`location.pathname === '/login' && !!${q("#phone")} && !${q("#login-form")}.hidden`, "trang đăng nhập sẵn sàng");
  await type(p, "#phone", dinhDanh);
  await type(p, "#pin", pin);
  await p.waitFor(`!${q("#submit")}.disabled`, "nút Đăng nhập bấm được");
  await p.ev(`${q("#submit")}.click(); true`);
};
const khongTranO320 = async (p, viec) => {
  await p.send("Emulation.setDeviceMetricsOverride", { width: NARROW.width, height: NARROW.height, deviceScaleFactor: 2, mobile: true });
  await sleep(250);
  const ok320 = await p.ev(noOverflowX);
  await p.send("Emulation.setDeviceMetricsOverride", { width: M.width, height: M.height, deviceScaleFactor: 2, mobile: true });
  await sleep(150);
  assert.ok(ok320, `tràn ngang ở 320: ${viec}`);
};
const vaoApp = (p) => p.waitFor("location.pathname === '/' && document.readyState === 'complete' && !!document.querySelector('#topbar .bar-title')", "vào Trang chủ", 15000);
const bam256 = (s) => createHash("sha256").update(s).digest("hex");
const idCua = (a) => env.sql(`SELECT id FROM staff WHERE phone = '${a.phone}'`)[0].id;
const maDangMo = (staffId) => env.sql(`SELECT id FROM aut_login_email_code WHERE staff_id = '${staffId}' AND used_at IS NULL AND revoked_at IS NULL`);
/** Ghi đè băm mã của dòng đang mở (dòng do nút «Gửi mã» thật tạo) bằng băm của mã biết trước. */
function datMaBiet(staffId, code) {
  const dong = maDangMo(staffId);
  assert.equal(dong.length, 1, "phải có đúng một mã đang mở sau khi gửi");
  env.sql(`UPDATE aut_login_email_code SET code_hash = '${bam256(`${staffId}:${dong[0].id}:${code}`)}' WHERE id = '${dong[0].id}'`);
}
const khoTrinhDuyetSach = (p) =>
  p.ev(`(() => { const s = (k) => { let t = ''; for (let i = 0; i < k.length; i++) { const n = k.key(i); t += n + '=' + k.getItem(n) + ';'; } return t.toLowerCase(); }; const all = s(localStorage) + s(sessionStorage) + location.href.toLowerCase(); return !all.includes(${JSON.stringify(CHUAN)}); })()`);
/** Lỗi console, cho phép đúng các lỗi mạng CỐ Ý: `choPhep` = [[mã HTTP, mẫu đường dẫn], …]; 401 dò phiên ở /api/auth/me là tiếng ồn đã biết. */
function loiConsole(p, choPhep) {
  const csp = p.logEntries.filter((e) => /Content Security Policy|Refused to/i.test(e.text));
  const coY = (e) => e.source === "network" && choPhep.some(([st, re]) => new RegExp(`status of ${st}`).test(e.text) && re.test(new URL(e.url ?? "http://x/").pathname));
  const noise = (e) => e.source === "network" && /status of 401/.test(e.text) && /\/api\/auth\/me$/.test(e.url ?? "");
  return { csp, errors: [...p.consoleErrors, ...p.logEntries.filter((e) => e.level === "error" && !noise(e) && !coY(e) && !csp.includes(e)).map((e) => `${e.text} ${e.url ?? ""}`)] };
}

const nv = await env.openPage(M);
pages.push(nv);
const nvId = idCua(NV);

try {
  await b.step("1", `màn Đăng nhập: chữ gợi ý nói cả số lẫn email${axeNote()}`, async () => {
    await go(nv, "/login");
    await nv.waitFor(`!!${q("#phone")}`, "ô định danh hiện");
    const goiY = await nv.ev(`${q("#phone")}.placeholder`);
    assert.match(goiY, /09xx/, `chữ gợi ý phải có dạng số: ${goiY}`);
    assert.match(goiY, /@/, `chữ gợi ý phải có dạng email: ${goiY}`);
    assert.ok(await nv.ev(noOverflowX), "tràn ngang ở 390");
    await shotFull(nv, "01-dang-nhap-goi-y-390.png");
    await axe(nv, "màn Đăng nhập");
  });

  await b.step("2", `trang Tôi 390: thêm email đăng nhập (sai dạng → PIN sai → PIN đúng → mã sai → mã đúng → dòng «Đăng nhập bằng» cập nhật)${axeNote()}`, async () => {
    await dienDangNhap(nv, NV.phone, NV.pin);
    await vaoApp(nv);
    await go(nv, "/account");
    await nv.waitFor(`!${q("#email-dang-nhap")}.hidden`, "khối Email đăng nhập hiện", 10000);
    assert.match(await nv.ev(txt("#email-dn-hien")), /Đang dùng: Chưa có/);
    assert.equal(await nv.ev(`!!${q("#dang-nhap-bang")}`), false, "chưa có email ⇒ không có dòng «Đăng nhập bằng»");
    await mustBam(nv, "#email-dang-nhap", "Thêm email đăng nhập");
    await nv.waitFor(`!!${q("#email-dn-input")}`, "ô email hiện", 5000);
    assert.equal(await nv.ev(`${q("#email-dn-input")}.type`), "email");
    assert.equal(await nv.ev(`${q("#email-dn-pin")}.type`), "password");
    assert.ok((await fontPx(nv, "#email-dn-input")) >= 16, "ô email phải ≥ 16px");
    assert.ok((await fontPx(nv, "#email-dn-pin")) >= 16, "ô PIN phải ≥ 16px");
    // sai dạng: câu tại chỗ, không gọi máy chủ
    await type(nv, "#email-dn-input", "ten@vidu");
    await type(nv, "#email-dn-pin", NV.pin);
    await mustBam(nv, "#email-dang-nhap", "Gửi mã");
    await nv.waitFor(`!${q("#email-dn-form .alert")}.hidden`, "báo sai dạng", 5000);
    assert.match(await nv.ev(txt("#email-dn-form .alert")), /đúng dạng/);
    assert.equal(maDangMo(nvId).length, 0, "sai dạng không được tạo mã");
    // PIN sai: câu máy chủ, không thư, không dòng mã
    await type(nv, "#email-dn-input", DIA_CHI);
    await type(nv, "#email-dn-pin", NV.pin === "000000" ? "111111" : "000000");
    await mustBam(nv, "#email-dang-nhap", "Gửi mã");
    await nv.waitFor(`!${q("#email-dn-form .alert")}.hidden && ${q("#email-dn-form .alert")}.textContent !== ''`, "báo PIN sai", 10000);
    assert.equal(maDangMo(nvId).length, 0, "PIN sai không được tạo mã");
    assert.equal(await nv.ev(`${q("#email-dn-pin")}.value`), "", "ô PIN phải xoá sau lỗi");
    await shotFull(nv, "02-pin-sai-390.png");
    // PIN đúng
    await type(nv, "#email-dn-pin", NV.pin);
    await shotFull(nv, "03-nhap-email-390.png");
    await axe(nv, "trang Tôi — nhập email đăng nhập");
    await mustBam(nv, "#email-dang-nhap", "Gửi mã");
    try {
      await nv.waitFor(`!!${q("#email-dn-sent")}`, "bước nhập mã hiện (máy chủ gửi được thư)", 10000);
    } catch (e) {
      throw new Error(`${e.message} — câu báo: ${await nv.ev(txt("#email-dn-form .alert"))}`);
    }
    assert.ok(await khoTrinhDuyetSach(nv), "địa chỉ đầy đủ lọt vào localStorage / sessionStorage / URL");
    assert.equal(await nv.ev(`${q("#email-dn-code")}.getAttribute('inputmode')`), "numeric");
    assert.equal(await nv.ev(`${q("#email-dn-code")}.getAttribute('autocomplete')`), "one-time-code");
    assert.ok((await fontPx(nv, "#email-dn-code")) >= 16, "ô mã phải ≥ 16px");
    assert.ok(await nv.ev(noOverflowX), "tràn ngang ở 390");
    await khongTranO320(nv, "bước nhập mã email đăng nhập");
    await shotFull(nv, "04-nhap-ma-390.png");
    await axe(nv, "trang Tôi — nhập mã email đăng nhập");
    datMaBiet(nvId, MA);
    await type(nv, "#email-dn-code", MA === "000001" ? "000002" : "000001");
    await mustBam(nv, "#email-dang-nhap", "Xác nhận");
    await nv.waitFor(`!${q("#email-dn-form .alert")}.hidden`, "báo mã sai", 10000);
    await type(nv, "#email-dn-code", MA);
    await mustBam(nv, "#email-dang-nhap", "Xác nhận");
    await nv.waitFor(`/Đang dùng: /.test(${q("#email-dn-hien")}.innerText) && !/Chưa có/.test(${q("#email-dn-hien")}.innerText)`, "khối vẽ lại: đang dùng email mới", 10000);
    assert.match(await nv.ev(txt("#email-dn-hien")), new RegExp(CHUAN.replace(/[.]/g, "\\.")));
    assert.ok(await nv.ev(`!!${q("#email-dn-xong")}`), "thiếu câu «Đã lưu email đăng nhập…»");
    assert.equal(await nv.ev(txt("#dang-nhap-bang")), `Đăng nhập bằng: số ${NV.phone} hoặc email ${CHUAN}`);
    assert.equal(env.sql(`SELECT login_email FROM staff WHERE id = '${nvId}'`)[0].login_email, CHUAN);
    assert.ok(await nv.ev(noOverflowX), "tràn ngang ở 390");
    await khongTranO320(nv, "khối đã có email đăng nhập");
    await shotFull(nv, "05-da-luu-390.png");
    await axe(nv, "trang Tôi — đã lưu email đăng nhập");
    const sp = loiConsole(nv, [[401, /\/api\/account\/email-dang-nhap\/(gui-ma|xac-nhan)$/]]);
    assert.deepEqual(sp.csp, []);
    assert.deepEqual(sp.errors, []);
  });

  await b.step("3", "đăng xuất → đăng nhập bằng email (chữ hoa) + PIN → vào Nền tảng (hoặc bước hai lớp)", async () => {
    await dangXuat(nv);
    await dienDangNhap(nv, DIA_CHI, NV.pin);
    await nv.waitFor(`location.pathname === '/' || !!${q("#mfa-step")}`, "đăng nhập bằng email được nhận", 15000);
  });

  await b.step("4", `trang Tôi khổ máy tính 1280: khối đã có email; «Đổi email đăng nhập» mở bước một${axeNote()}`, async () => {
    const dt = await env.as(NV, "/account", DESK);
    pages.push(dt);
    await dt.waitFor(`!${q("#email-dang-nhap")}.hidden`, "khối Email đăng nhập hiện", 10000);
    assert.match(await dt.ev(txt("#email-dn-hien")), new RegExp(CHUAN.replace(/[.]/g, "\\.")));
    assert.ok(await dt.ev(`!!${q("#dang-nhap-bang")}`), "có email ⇒ có dòng «Đăng nhập bằng» khi mở trang");
    await mustBam(dt, "#email-dang-nhap", "Đổi email đăng nhập");
    await dt.waitFor(`!!${q("#email-dn-input")}`, "ô email hiện", 5000);
    assert.ok(await dt.ev(noOverflowX), "tràn ngang ở 1280");
    await shotFull(dt, "06-doi-email-1280.png");
    await axe(dt, "trang Tôi 1280 — đổi email đăng nhập");
    await mustBam(dt, "#email-dang-nhap", "Huỷ");
    await dt.waitFor(`!${q("#email-dn-input")}`, "Huỷ về trạng thái đầu", 5000);
  });

  await b.step("5", "console sạch ở mọi trang (không lỗi CSP)", async () => {
    for (const p of pages) {
      const sp = loiConsole(p, [[401, /\/api\/account\/email-dang-nhap\/(gui-ma|xac-nhan)$/]]);
      assert.deepEqual(sp.csp, []);
      assert.deepEqual(sp.errors, []);
    }
  });
} finally {
  for (const p of pages) p.close();
  await env.stop();
  b.xong();
}
