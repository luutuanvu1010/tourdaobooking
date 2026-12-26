// BẢN CHÉP 01/12/2026 (trang riêng «Cài đặt lập đơn», bản 3.57) từ docs/evidence/2026-11-30-khung-goc-dot-e/kich-ban/dot-c-smoke.mjs (hồ sơ có ngày, không sửa).
// Đổi: nhóm công tắc «Cài đặt lập đơn» KHÔNG còn ở trang Tôi (phải vắng `#cai-dat-lap-don`); thêm phần 3 kiểm trang /cai-dat-lap-don (Toàn quyền đủ 11 thẻ,
// không nút nền đặc, không tràn ngang, axe; Quản trị thấy câu chặn, không thẻ nào).
// Chạy: AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh OUT=<thư mục ảnh, ngoài kho> node docs/evidence/2026-12-01-cai-dat-lap-don/kich-ban/dot-c-smoke.mjs
// ---- chú thích của bản đợt E ----
// BẢN CHÉP đợt E khung gốc (30/11/2026) từ docs/evidence/2026-10-30-danh-gia-khung-giao-dien/kich-ban/dot-c-smoke.mjs (bản gốc là hồ sơ có ngày, không sửa;
// bản đó lại chép từ docs/evidence/2026-09-22-thiet-ke-lai-giao-dien-dot-c/kich-ban/dot-c-smoke.mjs mà docs/KICH-BAN-CHROME.md còn trỏ).
// Đổi theo E (khuôn Chi tiết của trang Tôi): không còn `.account-layout` (cột báo) — vùng vẽ `.vung-ve` MỘT cột, mỗi phần là một `.khoi`;
// đổi PIN qua nút «Đổi PIN» `#pin-mo` mở bảng trượt (biểu mẫu `#pin-form` dời vào `.sheet`, lỗi ở `#pin-loi`); nội dung màn bảo trì qua «Sửa»
// `#maint-nd-sua` mở bảng trượt; nhóm «Cài đặt lập đơn» là một khối; các khối E dựng lại không có nút nền đặc (danh sách nút nền đặc đang hiện được in ra để soát).
// axe bảng trượt chờ hết hiệu ứng mở và chỉ quét `.sheet` (đo lúc đang mở dần thì color-contrast đỏ giả). Khổ máy tính 1280.
// Phần 3 (/feedback) của bản gốc đã BỎ: trang Hỗ trợ do ho-tro-smoke.mjs canh (bản gốc cũng ghi «KHÔNG chạy lại phần /feedback»).
// Dòng `[trước E]`: axe bỏ qua thanh trên `#topbar` (nút ảnh đại diện / chuông, label-content-name-mismatch — đã ghi ở đợt D1).
// Chạy: AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh OUT=<thư mục ảnh, ngoài kho> node docs/evidence/2026-11-30-khung-goc-dot-e/kich-ban/dot-c-smoke.mjs
// ---- chú thích của bản gốc ----
// BẢN CHÉP «thay bằng» (luật khung 30/10/2026, chủ duyệt): bản gốc docs/evidence/2026-09-22-thiet-ke-lai-giao-dien-dot-c/kich-ban/dot-c-smoke.mjs giữ nguyên.
// Chỉ đổi phép kiểm bố cục trang Tôi ở máy tính: lưới hai cột ép hàng (để lại hố trống) → xếp kiểu cột báo `columns: 2 var(--w-cot-bao)` (520px). Ở 1040×800
// nội dung 760px < 2 × 520 nên là MỘT cột; thứ tự DOM, #maintenance hiện, không tràn ngang, axe giữ nguyên. OUT mặc định ra /tmp.
// 2026-10-27: phần kiểm trang Hỗ trợ (/feedback) của kịch bản này THAY BẰNG docs/evidence/2026-10-27-ho-tro-thiet-ke-lai/kich-ban/ho-tro-smoke.mjs; các phần khác còn dùng. KHÔNG chạy lại phần /feedback (chữ cũ «Hàng đợi nhóm», «Quản lý nhóm», «Trợ giúp»).
// Kịch bản Chrome cho Đợt C (Task 4): phủ bố cục 2 cột mới ở 3 trang chưa từng có kịch bản riêng — Đăng nhập (/login),
// Tôi (/account), Góp ý (/feedback) — ở khổ máy tính (≥900px) và điện thoại (<900px). Dùng lại NGUYÊN cơ chế CDP của A2
// (startEnv()/ACCOUNTS/ok từ ../../2026-09-20-a2/kich-ban/a2-cdp.mjs) và mẫu cấu trúc của ../../2026-09-22-buoc-2-dot-a/kich-ban/dot-a-smoke.mjs.
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS=<…/axe/package/axe.min.js> CHROME_BIN=<…/kich-ban/chrome-wrap.sh> node docs/evidence/2026-09-22-thiet-ke-lai-giao-dien-dot-c/kich-ban/dot-c-smoke.mjs
// Ghi ảnh vào docs/evidence/2026-09-22-thiet-ke-lai-giao-dien-dot-c/anh/*.png.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNTS, ok, startEnv } from "../../2026-09-20-a2/kich-ban/a2-cdp.mjs";

const OUT = process.env.OUT ?? "/tmp/dot-c-smoke";
const AXE = readFileSync(process.env.AXE_JS, "utf8");
mkdirSync(join(OUT, "anh"), { recursive: true });

const DESK = { width: 1280, height: 800, mobile: false }; // đợt E: khổ máy tính 1280 (như D1, D2)
const MOB = { width: 390, height: 844, mobile: true };

// ADR-0019 (2026-09-24): "Chế độ bảo trì" đòi ô quyền `settings.ops`, nay chỉ Toàn quyền (SUPER_ADMIN) mới có — kịch bản viết
// TRƯỚC quyết định đó dùng ACCOUNTS.admin (chỉ ADMIN) làm chủ giả, luôn có canToggle=false. KHÔNG đổi ACCOUNTS.admin (Đăng nhập/Góp ý
// ở trên vẫn phải đúng một ADMIN thường) — thêm một tài khoản riêng, theo đúng khuôn help-smoke.mjs:20 (gán trước khi gọi startEnv(),
// startEnv() gieo mọi ACCOUNTS vào D1 tạm).
ACCOUNTS.owner = { name: "Chủ Dự Án", phone: "0900000206", pin: "998877", permissions: ["ADMIN", "SUPER_ADMIN"] };

/** axe-core: 0 vi phạm mức critical/serious (đúng ngưỡng dot-a-smoke.mjs đã dùng). */
const axe = async (p, label) => {
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${AXE}\n;true`);
  const v = await p.ev(
    `axe.run({ exclude: [['#topbar']] }).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help })))`,
  );
  const bad = v.filter((x) => x.impact === "critical" || x.impact === "serious");
  assert.deepEqual(bad, [], `axe (${label}): ${JSON.stringify(bad)}`);
};

/** Đợt E: axe riêng bảng trượt — chờ hết hiệu ứng mở (đo giữa lúc mờ dần thì color-contrast đỏ giả) và chỉ quét .sheet (phần sau lớp phủ không bấm được). */
const axeBang = async (p, label) => {
  await new Promise((r) => setTimeout(r, 800));
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${AXE}\n;true`);
  const v = await p.ev(`axe.run({ include: [['.sheet']] }).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, target: x.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' ' + (n.any?.[0]?.message ?? '').slice(0, 120)) })))`);
  assert.deepEqual(v.filter((x) => x.impact === "critical" || x.impact === "serious"), [], `axe (${label})`);
};
const write = (name, r) => writeFileSync(join(OUT, "anh", name), Buffer.from(r.result.data, "base64"));
const shot = async (p, name) => write(name, await p.send("Page.captureScreenshot", { format: "png" }));

const env = await startEnv();
try {
  const call = async (account, method, path, body) => {
    const c = await env.login(account);
    const r = await fetch(env.base + path, {
      method,
      headers: { "content-type": "application/json", origin: env.base, cookie: `${c.name}=${c.value}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, json: await r.json().catch(() => null) };
  };

  // ==================================================================================================
  // 1) Đăng nhập (/login) — không đăng nhập trước. Bản thiết kế "Đăng nhập v2" (2026-09-24) BỎ cột thương hiệu
  //    Đợt C: một cột giữa (.login-col) ở CẢ HAI khổ, không cuộn ngang; form vẫn dùng được (#phone/#pin có mặt
  //    và HIỆN thật, không chỉ có trong DOM).
  // ==================================================================================================
  {
    const measureLogin = (p) =>
      p.ev(`(() => {
        const col = document.querySelector('.login-col');
        const phone = document.querySelector('.login-col #phone');
        const pin = document.querySelector('.login-col #pin');
        return {
          brandGone: document.querySelector('.login-brand') === null,
          colHasForm: col !== null && col.querySelector('#login-form') !== null,
          colWidthOk: col !== null && col.getBoundingClientRect().width <= 400, // cột 400px theo bản thiết kế "Đăng nhập.dc.html" (2026-09-24)
          noHScroll: document.documentElement.scrollWidth <= window.innerWidth,
          phoneUsable: phone !== null && phone.offsetParent !== null && !phone.disabled,
          pinUsable: pin !== null && pin.offsetParent !== null && !pin.disabled,
        };
      })()`);
    const expectOne = { brandGone: true, colHasForm: true, colWidthOk: true, noHScroll: true, phoneUsable: true, pinUsable: true };

    let p = await env.openPage(DESK);
    await p.send("Page.navigate", { url: env.base + "/login" });
    await p.waitFor("document.readyState === 'complete'", "trang /login tải xong (máy tính)");
    await p.waitFor("!!document.querySelector('#phone')", "form đăng nhập đã dựng (máy tính)");
    assert.deepEqual(await measureLogin(p), expectOne, "Đăng nhập (máy tính): một cột giữa, không cột thương hiệu, không cuộn ngang, form dùng được");
    assert.equal(await p.ev("document.getElementById('session-ended-banner').hidden"), true, "Đăng nhập (máy tính): người chưa từng đăng nhập không thấy câu «đã bị đăng xuất» (G-03a)");
    assert.deepEqual(p.consoleErrors, [], `lỗi console (đăng nhập máy tính): ${p.consoleErrors}`);
    await shot(p, "dang-nhap-may-tinh.png");
    await axe(p, "đăng nhập máy tính");
    p.close();
    ok("Đăng nhập (máy tính, 1280×800): một cột giữa, form dùng được, axe không vi phạm critical/serious");

    p = await env.openPage(MOB);
    await p.send("Page.navigate", { url: env.base + "/login" });
    await p.waitFor("document.readyState === 'complete'", "trang /login tải xong (điện thoại)");
    await p.waitFor("!!document.querySelector('#phone')", "form đăng nhập đã dựng (điện thoại)");
    assert.deepEqual(await measureLogin(p), expectOne, "Đăng nhập (điện thoại): một cột giữa, không cuộn ngang, form dùng được");
    assert.deepEqual(p.consoleErrors, [], `lỗi console (đăng nhập điện thoại): ${p.consoleErrors}`);
    await shot(p, "dang-nhap-dien-thoai.png");
    await axe(p, "đăng nhập điện thoại");
    p.close();
    ok("Đăng nhập (điện thoại, 390×844): một cột giữa, form dùng được, axe không vi phạm critical/serious");
  }

  // ==================================================================================================
  // 2) Tôi (/account) — đợt E: khuôn Chi tiết. ACCOUNTS.owner (ADMIN + SUPER_ADMIN) có trong mnt_setting.allowed_phones để khối
  //    Chế độ bảo trì hiện (canToggle=true). Mỗi khổ: vùng vẽ một cột, thứ tự các khối, không còn lớp cũ, ≤ 1 nút nền đặc,
  //    «Đổi PIN» mở bảng trượt chứa #pin-form (lỗi «không khớp» hiện trong bảng, đóng thì biểu mẫu về #pin-cho),
  //    «Sửa» nội dung bảo trì mở bảng trượt, không tràn ngang, console sạch, axe.
  // ==================================================================================================
  {
    env.sql(`UPDATE mnt_setting SET allowed_phones = '${ACCOUNTS.owner.phone}' WHERE id = 'default'`);
    // Thứ tự khối mong đợi (public/account.html + web/account.ts của đợt E); chỉ so các khối đang hiện.
    const THU_TU = ["me", "my-docs", "cong-no-cua-toi", "myjobs", "ho-so-cua-toi", "tra-sau-cua-toi", "to-chuc-cua-toi", "links-top", "vc-links", "links", "thanh-duoi", "maintenance", "email-dang-nhap", "mfa", "passkeys", "push", "my-sessions", "pin-khoi"];
    const doTrang = (p) =>
      p.ev(`(() => {
        const vung = document.querySelector('main > .vung-ve');
        const hien = vung ? [...vung.children].filter((el) => el.getClientRects().length) : [];
        const trai = new Set(hien.map((el) => Math.round(el.getBoundingClientRect().left)));
        const rong = new Set(hien.map((el) => Math.round(el.getBoundingClientRect().width)));
        const dac = [...document.querySelectorAll('main .nut[data-cap="chinh"], main .btn-primary')].filter((b) => b.getClientRects().length).map((b) => (b.closest('.khoi')?.id ?? '?') + ':' + b.textContent.trim());
        return {
          coVung: !!vung,
          conCu: document.querySelectorAll('.account-layout, .list-card, #vc-eyebrow:not(h2), main .vung-ve > .card').length,
          thuTu: hien.map((el) => el.id),
          khongKhoi: hien.filter((el) => !el.classList.contains('khoi')).map((el) => el.id || el.tagName),
          soCot: trai.size, soRong: rong.size,
          maintHien: !document.querySelector('#maintenance').hidden,
          coCaiDat: document.querySelectorAll('#cai-dat-lap-don, [id$="-cai-dat"].muc-con').length,
          nutDac: dac,
          tran: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      })()`);
    const moBang = async (p, nut, tieuDe) => {
      assert.equal(await p.ev(`(() => { const b = document.querySelector(${JSON.stringify(nut)}); if (!b) return false; b.click(); return true; })()`), true, `có nút ${nut}`);
      await p.waitFor(`!!document.querySelector('.sheet .sheet-title') && document.querySelector('.sheet .sheet-title').textContent.trim() === ${JSON.stringify(tieuDe)}`, `bảng trượt «${tieuDe}» mở`);
    };
    const dongBang = async (p) => {
      await p.ev("document.querySelector('.sheet .sheet-close').click(); true");
      await p.waitFor("!document.querySelector('.sheet')", "bảng trượt đóng");
    };

    for (const [kho, vp, ten] of [["may-tinh", DESK, "máy tính 1280"], ["dien-thoai", MOB, "điện thoại 390"]]) {
      const p = await env.as(ACCOUNTS.owner, "/account", vp);
      await p.waitFor("!!document.querySelector('#maintenance') && !document.querySelector('#maintenance').hidden && !!document.querySelector('#my-sessions:not([hidden])') && !!document.querySelector('#mfa:not([hidden])')", `trang Tôi dựng xong (${ten})`);
      const m = await doTrang(p);
      assert.equal(m.coVung, true, `Tôi (${ten}): main có vùng vẽ .vung-ve — ${JSON.stringify(m)}`);
      assert.equal(m.conCu, 0, `Tôi (${ten}): không còn .account-layout / .list-card / thẻ .card trong vùng vẽ — ${JSON.stringify(m)}`);
      assert.deepEqual(m.khongKhoi, [], `Tôi (${ten}): mọi phần đang hiện là .khoi — ${JSON.stringify(m)}`);
      assert.equal(m.soCot, 1, `Tôi (${ten}): MỘT cột (mọi khối cùng mép trái) — ${JSON.stringify(m)}`);
      assert.equal(m.soRong, 1, `Tôi (${ten}): mọi khối cùng bề rộng — ${JSON.stringify(m)}`);
      assert.deepEqual(m.thuTu, THU_TU.filter((id) => m.thuTu.includes(id)), `Tôi (${ten}): thứ tự khối — ${JSON.stringify(m)}`);
      for (const id of ["me", "links", "maintenance", "mfa", "my-sessions", "pin-khoi"]) assert.ok(m.thuTu.includes(id), `Tôi (${ten}): khối #${id} phải hiện — ${JSON.stringify(m.thuTu)}`);
      assert.equal(m.coCaiDat, 0, `Tôi (${ten}): nhóm «Cài đặt lập đơn» đã chuyển sang trang riêng, trang Tôi không còn thẻ nào — ${JSON.stringify(m)}`);
      // Các khối đợt E dựng lại không có nút nền đặc (chú thích trong web/account.ts); khối Bảo mật đăng nhập (#mfa) và Hồ sơ của tôi (#ho-so-cua-toi)
      // không đổi nút ở đợt E nên chỉ in ra để soát (Toàn quyền thấy hai nút nền đặc ở hai khối đó — ghi ở README-kich-ban.md).
      const KHOI_E = ["maintenance", "pin-khoi", "push", "my-sessions", "passkeys", "thanh-duoi", "links", "links-top", "vc-links", "me"];
      assert.deepEqual(m.nutDac.filter((x) => KHOI_E.includes(x.split(':')[0])), [], `Tôi (${ten}): khối đợt E không có nút nền đặc — ${JSON.stringify(m.nutDac)}`);
      console.log(`  ◦ Tôi (${ten}): nút nền đặc đang hiện ${JSON.stringify(m.nutDac)}`);
      assert.ok(m.tran <= 0, `Tôi (${ten}): không tràn ngang — lệch ${m.tran}px`);
      await shot(p, `toi-${kho}.png`);
      await axe(p, `Tôi ${ten}`);

      // Đổi PIN qua bảng trượt
      await moBang(p, "#pin-mo", "Đổi mã PIN");
      assert.equal(await p.ev("!!document.querySelector('.sheet #pin-form #current') && document.querySelector('.sheet #pin-form #current').getClientRects().length > 0"), true, `Tôi (${ten}): #pin-form nằm và hiện trong bảng trượt`);
      await p.ev(`(() => { const s = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }; s('current', ${JSON.stringify(ACCOUNTS.owner.pin)}); s('new', '135792'); s('confirm', '135790'); document.getElementById('pin-form').requestSubmit(); return true; })()`);
      await p.waitFor("!document.querySelector('#pin-loi').hidden", "lỗi «không khớp» hiện trong bảng");
      const loi = await p.ev("({ chu: document.querySelector('#pin-loi').textContent.trim(), trongBang: !!document.querySelector('.sheet #pin-loi'), loiDau: !document.querySelector('#error').hidden })");
      assert.deepEqual(loi, { chu: "Hai lần nhập PIN mới không khớp.", trongBang: true, loiDau: false }, `Tôi (${ten}): lỗi PIN ở trong bảng trượt`);
      await shot(p, `toi-${kho}-doi-pin.png`);
      await axeBang(p, `Tôi ${ten} — bảng Đổi PIN`);
      await dongBang(p);
      assert.equal(await p.ev("document.querySelector('#pin-form').parentElement.id === 'pin-cho' && document.querySelector('#pin-cho').hidden && document.querySelector('#current').value === '' && document.querySelector('#pin-loi').hidden"), true, `Tôi (${ten}): đóng bảng thì biểu mẫu về #pin-cho (ẩn), ô và lỗi được xoá`);

      // Nội dung màn bảo trì: phần chỉ đọc + «Sửa» mở bảng trượt
      assert.equal(await p.ev("document.querySelectorAll('#maint-nd-tom-tat .cap').length"), 3, `Tôi (${ten}): phần chỉ đọc nội dung bảo trì có 3 dòng`);
      assert.equal(await p.ev("!!document.querySelector('#maintenance #maint-nd-tieuDe')"), false, `Tôi (${ten}): biểu mẫu nội dung bảo trì không nằm trên trang`);
      await moBang(p, "#maint-nd-sua", "Nội dung màn bảo trì");
      assert.equal(await p.ev("!!document.querySelector('.sheet .maint-nd #maint-nd-tieuDe')"), true, `Tôi (${ten}): bảng trượt có biểu mẫu nội dung`);
      await shot(p, `toi-${kho}-noi-dung-bao-tri.png`);
      await dongBang(p);
      await p.waitFor("!!document.querySelector('#maint-nd-sua')", "khối bảo trì vẽ lại sau khi đóng bảng");

      assert.deepEqual(p.consoleErrors, [], `lỗi console (Tôi ${ten}): ${p.consoleErrors}`);
      p.close();
      ok(`Tôi (${ten}): vùng vẽ một cột, ${m.thuTu.length} khối đúng thứ tự, khối đợt E không có nút nền đặc, Đổi PIN và Sửa nội dung bảo trì qua bảng trượt, không tràn ngang, axe sạch`);
    }
  }

  // ==================================================================================================
  // 3) Cài đặt lập đơn (/cai-dat-lap-don, 3.57) — Toàn quyền: nhóm hiện, đủ 11 thẻ công tắc, không nút nền đặc, không tràn ngang, axe.
  //    Quản trị (không có ô settings.ops): câu chặn ở #error, nhóm ẩn, không thẻ nào hiện.
  // ==================================================================================================
  {
    const MUC = ["nhap-tay", "an-khach", "hanh-khach-dt", "mien-du-ten", "gio-don", "khong-can-gio", "phi-don-bien-nhan", "noi-don", "chan-chua-gio", "o-dat-coc", "o-bang-lai"].map((x) => `${x}-cai-dat`);
    for (const [kho, vp, ten] of [["may-tinh", DESK, "máy tính 1280"], ["dien-thoai", MOB, "điện thoại 390"]]) {
      const p = await env.as(ACCOUNTS.owner, "/cai-dat-lap-don", vp);
      await p.waitFor(`!document.querySelector('#cai-dat-lap-don').hidden && ${JSON.stringify(MUC)}.every((id) => { const el = document.getElementById(id); return el && !el.hidden; })`, `Cài đặt lập đơn dựng xong (${ten})`);
      const m = await p.ev(`(() => ({
        khung: document.body.dataset.khungGoc, khuon: document.body.dataset.khuon,
        thuTu: [...document.querySelectorAll('#cai-dat-lap-don > section')].filter((el) => !el.hidden).map((el) => el.id),
        khongMucCon: [...document.querySelectorAll('#cai-dat-lap-don > section')].filter((el) => !el.classList.contains('muc-con')).map((el) => el.id),
        dac: [...document.querySelectorAll('main .nut[data-cap="chinh"], main .btn-primary')].filter((b) => b.getClientRects().length).map((b) => b.textContent.trim()),
        cu: document.querySelectorAll('main .card, main .btn, main .badge').length,
        loi: !document.querySelector('#error').hidden,
        tran: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }))()`);
      assert.deepEqual([m.khung, m.khuon], ["thiet-lap", "bieu-mau"], `Cài đặt lập đơn (${ten}): khai khung gốc — ${JSON.stringify(m)}`);
      assert.deepEqual(m.thuTu, MUC, `Cài đặt lập đơn (${ten}): đủ 11 thẻ đúng thứ tự — ${JSON.stringify(m.thuTu)}`);
      assert.deepEqual(m.khongMucCon, [], `Cài đặt lập đơn (${ten}): mọi thẻ là .muc-con`);
      assert.deepEqual(m.dac, [], `Cài đặt lập đơn (${ten}): không nút nền đặc (công tắc là nút phụ) — ${JSON.stringify(m.dac)}`);
      assert.equal(m.cu, 0, `Cài đặt lập đơn (${ten}): không lớp cũ .card / .btn / .badge`);
      assert.equal(m.loi, false, `Cài đặt lập đơn (${ten}): không có lỗi đầu trang`);
      assert.ok(m.tran <= 0, `Cài đặt lập đơn (${ten}): không tràn ngang — lệch ${m.tran}px`);
      await shot(p, `cai-dat-lap-don-${kho}.png`);
      await axe(p, `Cài đặt lập đơn ${ten}`);
      assert.deepEqual(p.consoleErrors, [], `lỗi console (Cài đặt lập đơn ${ten}): ${p.consoleErrors}`);
      p.close();
      ok(`Cài đặt lập đơn (${ten}): đủ 11 thẻ đúng thứ tự, công tắc là nút phụ, không tràn ngang, axe sạch`);
    }
    const q = await env.as(ACCOUNTS.admin, "/cai-dat-lap-don", MOB);
    await q.waitFor("!document.querySelector('#error').hidden", "Quản trị thấy câu chặn");
    const c = await q.ev("({ chu: document.querySelector('#error').textContent.trim(), nhomAn: document.querySelector('#cai-dat-lap-don').hidden, hien: [...document.querySelectorAll('#cai-dat-lap-don > section')].filter((el) => !el.hidden).length })");
    assert.deepEqual(c, { chu: "Trang này chỉ Quản trị hệ thống dùng được.", nhomAn: true, hien: 0 }, `Cài đặt lập đơn (Quản trị): chặn — ${JSON.stringify(c)}`);
    q.close();
    ok("Cài đặt lập đơn (Quản trị): câu chặn, không thẻ nào hiện");
  }
} finally {
  await env.stop();
}
console.log("DOT C SMOKE OK");
