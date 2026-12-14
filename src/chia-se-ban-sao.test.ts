// MÁY CANH của «bản sao chia sẻ» (ADR-0269 Đ2′; chủ dự án 12/12/2026: «chia sẻ mã nguồn nhưng không chia sẻ phần hồn của nó»).
// Chặn NHẦM và QUÊN: một tài liệu nền, một quyết định, một tệp của cách làm với AI lọt vào phần được chia sẻ; một tên của bộ khung nằm trong mã được
// chia sẻ; một tệp được chia sẻ dựa vào tệp ở lại (bản sao sẽ gãy); một tệp sót lại của thứ đã ở lại đi theo. Không chống người cố ý sửa
// scripts/chia-se/luat-loc.mjs: sửa tệp đó là việc chủ dự án duyệt. Bài này và công cụ tạo bản sao cũng ở lại, vì chúng kể tên phần ở lại.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  BAI_KIEM_GOC_DI,
  BAI_KIEM_O_LAI,
  CHE,
  CHOT_PHAI_O_LAI,
  CONG_CU_TAY,
  DICH_PHU_RIENG,
  DICH_PHU_THAY,
  DUONG_DAN_DA_RA,
  KICH_BAN_DI,
  KIEM_CHUNG_DI,
  LENH_GIU,
  MA_CSDL_RONG,
  MA_TAI_KHOAN_GIU_CHO,
  TEP_LUAT_AI,
  TEP_PHU,
  VAN_BAN_DA_RA,
  che,
  duocChiaSe,
  duongDanToiTepOLai,
  gitignoreBanSao,
  laNhiPhan,
  laTaiLieu,
  maCsdlThat,
  nhapKhauThieu,
  packageBanSao,
  tepMoCoi,
  thuocGocCam,
  timTenCam,
  wranglerBanSao,
  wranglerConTroThat,
} from "../scripts/chia-se/luat-loc.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const tatCa: string[] = execFileSync("git", ["-C", ROOT, "ls-files", "-z"], { encoding: "utf8", maxBuffer: 1 << 28 }).split("\0").filter(Boolean);
const co = new Set(tatCa);
const docGoc = (p: string) => readFileSync(join(ROOT, p), "utf8");
/** Nội dung như sẽ nằm trong bản sao (đã che chữ nếu tệp có mục che). */
const doc = (p: string) => che(p, docGoc(p)) as string;
const di = tatCa.filter((p) => duocChiaSe(p));

test("mọi tệp chốt còn tồn tại và đều ở lại (đổi tên tệp chốt thì sửa danh sách, không bỏ chốt)", () => {
  const mat = CHOT_PHAI_O_LAI.filter((p: string) => !co.has(p));
  assert.deepEqual(mat, [], `tệp chốt không còn trong kho: ${mat.join(", ")}`);
  const lot = CHOT_PHAI_O_LAI.filter((p: string) => duocChiaSe(p));
  assert.deepEqual(lot, [], `tệp chốt lọt vào bản sao: ${lot.join(", ")}`);
});

test("lớp chặn thứ hai, viết độc lập với luật lọc: không tài liệu, luật, cách làm với AI nào đi, ở mọi cấp thư mục và mọi kiểu chữ hoa thường", () => {
  const DUOC = new Set(["docs/data-dictionary.json", "docs/DATA-DICTIONARY.md", "docs/BANG-THAM-CHIEU.md"]);
  const CAM = [".claude", "playbook", ".github", ".superpowers", "tro-ly-may", "docs"];
  const cam = di.filter((p) => {
    const thap = p.toLowerCase();
    const doan = thap.split("/").slice(0, -1);
    if (CAM.some((c) => doan.includes(c)) && !DUOC.has(p)) return true;
    if (/(^|\/)(claude|agents|gemini)\.md$/.test(thap)) return true;
    return !p.includes("/") && /\.(md|markdown|txt)$/.test(thap);
  });
  assert.deepEqual(cam, [], `tệp thuộc phần ở lại mà đi: ${cam.slice(0, 20).join(", ")}`);
  assert.ok(di.length > 1500, `phần chia sẻ chỉ còn ${di.length} tệp — luật lọc có vẻ hỏng theo hướng ngược lại`);
});

test("luật lọc không bị lừa bởi chữ hoa, thư mục lồng, đuôi lạ (các kẽ hở người kiểm độc lập tìm ra 12/12)", () => {
  for (const p of ["src/modules/x/CLAUDE.MD", "web/Claude.md", "src/shared/AGENTS.md"]) assert.ok(TEP_LUAT_AI.test(p) && !duocChiaSe(p), `${p} phải ở lại`);
  for (const p of ["src/.claude/x.json", "src/modules/a/.Claude/x.ts", "public/docs/a.html", "web/Docs/ghi-chu.html", "src/shared/playbook/x.ts", "tests/e2e/.github/x.yml"]) {
    assert.ok(thuocGocCam(p) && !duocChiaSe(p), `${p} nằm dưới thư mục cấm, phải ở lại`);
  }
  for (const p of ["web/GHI-CHU.MD", "src/shared/x.TXT", "src/modules/orders/note.Markdown", "web/a.rst"]) assert.ok(laTaiLieu(p), `${p} phải được coi là tệp văn bản mô tả`);
  // Vùng phải có tên: tệp mới mặc định ở lại.
  for (const p of [
    "scripts/cong-cu-moi.mjs", "tests/audit/thu-tan-cong.test.mjs", "src/hang-rao-moi.test.ts", "src/du-lieu-moi.json", "src/x.fixtures/a.txt", "golden/ghi-chu.md", "khac/x.ts", "GHI-CHU.md",
    // Gốc src: mọi tệp phải có tên, kể cả tệp mã và bài kiểm mang đuôi lạ (người kiểm độc lập vòng xác nhận 12/12).
    "src/nguyen-tac-goc.ts", "src/hang-rao-quy-trinh.TEST.ts", "src/hang-rao.test.mts", "src/hang-rao.test.cts", "src/Test-moi.ts", "src/moi.mts",
  ]) {
    assert.ok(!duocChiaSe(p), `${p} là tệp mới trong vùng phải có tên, mặc định phải ở lại`);
  }
  // Vùng đi theo thư mục vẫn đi.
  for (const p of ["src/modules/orders/moi.ts", "src/shared/moi.test.ts", "web/moi.ts", "migrations/9999_moi.sql", "tests/e2e/moi.mjs", "golden/moi.json", "src/index.ts"]) assert.ok(duocChiaSe(p), `${p} là mã sản phẩm, phải đi`);
});

test("quét tên của bộ khung bắt được chữ thường, chữ không dấu, dấu tách rời, dấu gạch và dấu cách lạ; không bắt nhầm chữ thường gặp", () => {
  const BAT = ["trục MWG", "truc mwg", "M.W.G", "Thế Giới Di Động", "Thế Giới Di Động".normalize("NFD"), "the gioi di dong", "Kernel 18", "kernel_18", "Kernel  18", "18 kernel", "K-18", "k18", "Transportation Kernel", "Oracle TCA", "oracle", "bản TCA", "Master-Project-Framework", "master project framework", "Enterprise OS", "playbook/CONSTITUTION.md"];
  for (const s of BAT) assert.ok(timTenCam(`// ${s} …`).length > 0, `phải bắt được «${s}»`);
  const KHONG = ["const m = w + g;", "tổng cộng 18 khách", "kênh bán", "tcap", "k180", "ok 18", "hộp thư", "enterprise", "sk-18a", "amwgx"];
  for (const s of KHONG) assert.deepEqual(timTenCam(s), [], `không được bắt nhầm «${s}»`);
});

test("tệp văn bản mô tả nào đi cũng đã được rà và ghi tên (VAN_BAN_DA_RA)", () => {
  const la = di.filter((p) => laTaiLieu(p) && !VAN_BAN_DA_RA.includes(p));
  assert.deepEqual(la, [], `tệp văn bản mô tả chưa rà mà đi: ${la.join(", ")} — đọc rồi ghi tên vào VAN_BAN_DA_RA, hoặc cho ở lại`);
  const thua = VAN_BAN_DA_RA.filter((p: string) => !di.includes(p));
  assert.deepEqual(thua, [], `VAN_BAN_DA_RA còn tên tệp không đi nữa: ${thua.join(", ")}`);
});

test("không tệp nào của bản sao chứa tên của bộ khung (TEN_CAM): mọi tệp không phải nhị phân, tên tệp, tệp riêng của bản sao", () => {
  const thay: string[] = [];
  const maThat: string[] = maCsdlThat(docGoc("wrangler.jsonc"));
  for (const p of di) {
    for (const t of timTenCam(p)) thay.push(`${p} (tên tệp) «${t.ten}»`);
    if (laNhiPhan(readFileSync(join(ROOT, p)))) continue;
    const nd = p === "wrangler.jsonc" ? (wranglerBanSao(docGoc(p)) as string) : doc(p);
    for (const t of timTenCam(nd)) thay.push(`${p}:${t.dong} «${t.ten}» — ${t.trich}`);
    for (const ma of maThat) if (nd.includes(ma)) thay.push(`${p}: còn mã cơ sở dữ liệu thật của bản chạy thật`);
  }
  for (const nguon of Object.values(TEP_PHU) as string[]) for (const t of timTenCam(docGoc(nguon))) thay.push(`${nguon}:${t.dong} «${t.ten}» (tệp phủ)`);
  for (const t of timTenCam(packageBanSao(docGoc("package.json")))) thay.push(`package.json của bản sao:${t.dong} «${t.ten}»`);
  for (const t of timTenCam(gitignoreBanSao(docGoc(".gitignore")))) thay.push(`.gitignore của bản sao:${t.dong} «${t.ten}»`);
  for (const t of timTenCam(wranglerBanSao(docGoc("wrangler.jsonc")))) thay.push(`wrangler.jsonc của bản sao:${t.dong} «${t.ten}»`);
  assert.deepEqual(thay, [], `tên cấm trong phần chia sẻ (${thay.length} chỗ): sửa chữ, thêm mục che, hoặc cho tệp ở lại\n${thay.slice(0, 20).join("\n")}`);
});

test("mục che: tệp có mục che phải là tệp được đi, và mỗi mẫu còn khớp ít nhất một lần", () => {
  for (const [p, ds] of Object.entries(CHE) as [string, [RegExp, string][]][]) {
    assert.ok(co.has(p) && duocChiaSe(p), `mục che trỏ tới ${p}, tệp không tồn tại hoặc không đi`);
    for (const [re] of ds) assert.ok(new RegExp(re.source, re.flags.replace("g", "")).test(docGoc(p)), `mẫu che ${re} không còn khớp trong ${p}`);
  }
});

test("tệp đi chỉ nhập khẩu tệp đi: bản sao không gãy vì thiếu tệp ở lại", () => {
  const thieu = nhapKhauThieu(tatCa, doc).map((t: { tu: string; den: string }) => `${t.tu} → ${t.den}`);
  assert.deepEqual(thieu, [], `lệnh nhập khẩu trỏ tới tệp ở lại:\n${thieu.slice(0, 20).join("\n")}`);
});

test("mã được đi không mang chuỗi là đường dẫn tới tệp ở lại, trừ các cặp đã xem (dấu hiệu đọc tệp ở lại lúc chạy, đồ thị nhập khẩu không thấy)", () => {
  const thay = duongDanToiTepOLai(tatCa, doc).map((t: { tu: string; den: string }) => `${t.tu} → ${t.den}`);
  assert.deepEqual(thay, [], `xem từng cặp: nếu là đọc tệp lúc chạy thì cho tệp kia đi hoặc cho tệp này ở lại; nếu vô hại thì ghi vào DUONG_DAN_DA_RA\n${thay.slice(0, 20).join("\n")}`);
  for (const [tu, ds] of Object.entries(DUONG_DAN_DA_RA) as [string, string[]][]) {
    assert.ok(co.has(tu) && duocChiaSe(tu), `DUONG_DAN_DA_RA có ${tu}, tệp không tồn tại hoặc không đi`);
    for (const den of ds) assert.ok(co.has(den) && !duocChiaSe(den), `DUONG_DAN_DA_RA: ${tu} → ${den} không còn là đường dẫn tới tệp ở lại`);
  }
});

test("không tệp mồ côi trong vùng phải có tên: kịch bản, tệp dùng chung của bài kiểm, tệp dữ liệu đều được một tệp được đi nhắc tới", () => {
  const lenh = Object.values(JSON.parse(packageBanSao(docGoc("package.json"))).scripts).join("\n");
  const moCoi = tepMoCoi(tatCa, doc, lenh);
  assert.deepEqual(moCoi, [], `được đi mà không tệp được đi nào nhắc tới (cho ở lại, hoặc ghi vào CONG_CU_TAY nếu là công cụ chạy tay): ${moCoi.join(", ")}`);
});

test("các danh sách ghi tên không mục: tên nào cũng còn tồn tại và đúng loại", () => {
  const sai = BAI_KIEM_O_LAI.filter((p: string) => !co.has(p) || !/^src\/(modules|shared)\/.+\.test\.ts$/.test(p));
  assert.deepEqual(sai, [], `BAI_KIEM_O_LAI có tên không còn đúng: ${sai.join(", ")}`);
  const goc = [...BAI_KIEM_GOC_DI].filter((p) => !co.has(p as string) || !/^src\/[^/]+\.test\.ts$/.test(p as string));
  assert.deepEqual(goc, [], `bai-kiem-goc-di.json có tên không còn đúng: ${goc.join(", ")}`);
  const kb = [...KICH_BAN_DI, ...KIEM_CHUNG_DI].filter((p) => !co.has(p as string));
  assert.deepEqual(kb, [], `KICH_BAN_DI / KIEM_CHUNG_DI có tên không còn trong kho: ${kb.join(", ")}`);
  for (const p of CONG_CU_TAY as string[]) assert.ok(KICH_BAN_DI.has(p), `CONG_CU_TAY có ${p} nhưng tệp đó không thuộc KICH_BAN_DI`);
});

test("package.json và .gitignore của bản sao: chỉ còn lệnh dựng, chạy, kiểm; lệnh trỏ tới kịch bản thì kịch bản đó đi; không dòng nào nói về thư mục ở lại", () => {
  const goc = JSON.parse(docGoc("package.json"));
  const ban = JSON.parse(packageBanSao(docGoc("package.json")));
  assert.deepEqual(Object.keys(ban.scripts).sort(), LENH_GIU.filter((k: string) => k in goc.scripts).sort());
  for (const cam of ["day-len", "trien-khai", "kiem-truoc-nhap", "db:migrate:remote", "len-chinh-thuc", "len-demo", "len-dev", "do-khung"]) assert.ok(!(cam in ban.scripts), `lệnh «${cam}» còn trong bản sao`);
  assert.deepEqual({ ...ban, scripts: null }, { ...goc, scripts: null }, "ngoài mục scripts, package.json của bản sao phải giống bản chính");
  const phu = new Set(Object.keys(TEP_PHU));
  for (const [ten, lenh] of Object.entries(ban.scripts) as [string, string][]) {
    for (const m of lenh.matchAll(/(?:scripts|tests)\/[\w\-/]+\.mjs/g)) assert.ok(duocChiaSe(m[0]) || phu.has(m[0]), `lệnh «${ten}» gọi ${m[0]} nhưng tệp đó ở lại`);
  }
  const gi = gitignoreBanSao(docGoc(".gitignore"));
  assert.doesNotMatch(gi, /\.claude|docs\/|dist-dev|#/);
  for (const giu of ["node_modules", ".dev.vars", "public/js"]) assert.ok(gi.split("\n").includes(giu), `.gitignore của bản sao mất dòng ${giu}`);
});

test("wrangler.jsonc của bản sao không trỏ vào bản chạy thật: Worker đổi tên, mã cơ sở dữ liệu rỗng, mã tài khoản giữ chỗ, không còn dòng tên miền, vẫn là JSON đọc được", () => {
  const goc = docGoc("wrangler.jsonc");
  const ban = wranglerBanSao(goc) as string;
  const docJsonc = (s: string) => JSON.parse(s.split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n"));
  const g = docJsonc(goc);
  const b = docJsonc(ban);
  assert.notEqual(g.d1_databases[0].database_id, MA_CSDL_RONG, "bản chính phải còn mã thật (nếu không thì bài này không còn kiểm gì)");
  assert.equal(b.name, "tourdao-sales-ban-sao");
  assert.deepEqual(b.d1_databases.map((d: { database_id: string }) => d.database_id), b.d1_databases.map(() => MA_CSDL_RONG));
  assert.ok(!("routes" in b), "bản sao còn dòng tên miền");
  assert.ok(!ban.includes(g.d1_databases[0].database_id), "mã cơ sở dữ liệu thật còn sót trong bản sao");
  // Chốt tài khoản (bổ sung 14/12): cấp gốc có đúng MỘT dòng mã tài khoản, là chữ giữ chỗ; wrangler chỉ nhận chữ, số, gạch nối, gạch dưới ở mã này.
  assert.equal(b.account_id, MA_TAI_KHOAN_GIU_CHO, "bản sao thiếu dòng mã tài khoản giữ chỗ ở cấp gốc");
  assert.equal(ban.split('"account_id"').length - 1, 1, "bản sao phải có đúng một dòng account_id");
  assert.match(MA_TAI_KHOAN_GIU_CHO, /^[A-Za-z0-9_-]+$/, "chữ giữ chỗ phải qua được phép kiểm ký tự của wrangler, nếu không lệnh chạy ở máy cũng hỏng");
  assert.doesNotMatch(MA_TAI_KHOAN_GIU_CHO, /^[0-9a-f]{32}$/i, "chữ giữ chỗ không được có dạng một mã tài khoản thật");
  // Ngoài các chỗ đó, mọi thứ giữ nguyên (bộ thử đầu-cuối và `npm run dev` dựa vào phần còn lại, kể cả tên cơ sở dữ liệu và tên sáu kho tệp).
  const { routes: _boTenMien, ...gKhongTenMien } = g;
  assert.ok(_boTenMien, "bản chính phải còn dòng tên miền (nếu không thì bài này không còn kiểm gì)");
  assert.deepEqual({ ...b, name: null, d1_databases: null, account_id: null }, { ...gKhongTenMien, name: null, d1_databases: null, account_id: null });
  // Soát ở MỌI cấp, để tệp gốc đổi cách viết mà phép đổi bỏ sót thì bài này đỏ.
  assert.deepEqual(wranglerConTroThat(ban), []);
  assert.ok(maCsdlThat(goc).length > 0, "không đọc ra mã cơ sở dữ liệu thật của bản chính");
});

test("phép đổi wrangler.jsonc và hàm soát: các cách viết khác của tệp gốc hoặc được đổi đúng, hoặc bị báo (không lặng lẽ để sót)", () => {
  const MA = "bcd4c0ac-1111-2222-3333-444455556666";
  const mau = (than: string) => `{\n  "name": "tourdao-sales",\n${than}\n  "main": "src/index.ts"\n}\n`;
  const TK = "0123456789abcdef0123456789abcdef"; // dạng một mã tài khoản Cloudflare thật
  const DUNG = [
    `  "d1_databases": [{ "binding": "DB", "database_id": "${MA}", "preview_database_id": "${MA}" }],`,
    `  "d1_databases": [{ "binding": "DB", "database_id": "${MA.replace(/-/g, "")}" }],`,
    `  "route": { "pattern": "booking.tourdao.vn" },`,
    `  "routes": [{ "pattern": "a.tourdao.vn" }],\n  "env": { "x": { "name": "tourdao-sales", "d1_databases": [{ "database_id": "${MA}" }] } },`,
    // Bản chính sau này tự ghim tài khoản của bản chạy thật: mã đó không được sang bản sao, chỗ của nó là chữ giữ chỗ.
    `  "account_id": "${TK}",`,
    `  "account_id": "${TK}",\n  "env": {\n    "x": {\n      "account_id": "${TK}",\n      "k": 1\n    }\n  },`,
  ];
  for (const than of DUNG) {
    const ban = wranglerBanSao(mau(than)) as string;
    assert.deepEqual(wranglerConTroThat(ban), [], `phải đổi sạch: ${than}`);
    assert.ok(!ban.includes(MA) && !ban.includes(MA.replace(/-/g, "")) && !ban.includes(TK), `mã thật còn sót: ${than}`);
    assert.ok(ban.includes(`"account_id": "${MA_TAI_KHOAN_GIU_CHO}"`), `thiếu dòng mã tài khoản giữ chỗ: ${than}`);
  }
  // Cách viết mà phép đổi theo dòng không xử lý nổi thì hàm soát PHẢI báo.
  const SOT = [
    `  "routes": [\n    { "pattern": "booking.tourdao.vn" }\n  ],`,
    `  "env": { "x": { "routes": [{ "pattern": "b.tourdao.vn" }],\n    "k": 1 } },`,
    `  "d1_databases": [{ "database_id": "khong-phai-ma-hex" }],`,
    `  "env": { "x": { "account_id": "${TK}", "k": 1 } },`,
    // Mã thật nằm ngoài tầm của phép duyệt theo khoá (người kiểm độc lập 14/12): trong dòng ghi chú, hoặc trong một biến tên khác.
    `  // tài khoản của bản chạy thật: ${TK}`,
    `  // "account_id": "${TK}",`,
    `  "vars": { "CLOUDFLARE_ACCOUNT_ID": "${TK}" },`,
    `  "kv_namespaces": [{ "binding": "KV", "id": "${TK}" }],`,
  ];
  for (const than of SOT) assert.ok(wranglerConTroThat(wranglerBanSao(mau(than))).length > 0, `hàm soát phải báo: ${than}`);
  // Tệp gốc mà dòng tên Worker không đứng riêng một dòng kèm dấu phẩy thì không chèn được dòng mã tài khoản: hàm soát PHẢI báo thiếu.
  for (const vanBan of [`{ "name": "tourdao-sales", "main": "src/index.ts" }\n`, `{\n  "main": "src/index.ts",\n  "name": "tourdao-sales"\n}\n`]) {
    assert.ok(wranglerConTroThat(wranglerBanSao(vanBan)).some((s: string) => s.includes("account_id")), `hàm soát phải báo thiếu mã tài khoản giữ chỗ: ${vanBan}`);
  }
});

test("phần đi chỉ gồm tệp thường: không liên kết tượng trưng, không kho con", () => {
  const dong = execFileSync("git", ["-C", ROOT, "ls-files", "-s", "-z"], { encoding: "utf8", maxBuffer: 1 << 28 }).split("\0").filter(Boolean);
  const la = dong.map((d) => ({ mode: d.slice(0, 6), tep: d.slice(d.indexOf("\t") + 1) })).filter((x) => duocChiaSe(x.tep) && x.mode !== "100644" && x.mode !== "100755");
  assert.deepEqual(la.map((x) => `${x.tep} (${x.mode})`), [], "phần đi có tệp không phải tệp thường");
});

test("tệp phủ tồn tại, nằm trong thư mục của công cụ, và đích của nó hoặc thuộc phần đi hoặc là một tệp riêng của bản sao đã ghi tên", () => {
  for (const [den, nguon] of Object.entries(TEP_PHU) as [string, string][]) {
    assert.ok(co.has(nguon), `thiếu tệp phủ ${nguon}`);
    assert.ok(nguon.startsWith("scripts/chia-se/phu/"), `tệp phủ ${nguon} phải nằm trong scripts/chia-se/phu/`);
    assert.ok(!duocChiaSe(nguon), `tệp phủ ${nguon} không được tự đi theo đường dẫn gốc`);
    assert.ok(DICH_PHU_RIENG.has(den) || DICH_PHU_THAY.has(den), `tệp phủ đặt vào ${den}: đích này không có tên trong DICH_PHU_RIENG (tệp riêng của bản sao) lẫn DICH_PHU_THAY (tệp của bản chính được thay nội dung)`);
  }
  // Tệp của bản chính được thay nội dung: ghi từng tên, tên nào cũng đang được dùng và đúng là một tệp được đi (không thì nó thuộc danh sách kia).
  for (const den of DICH_PHU_THAY as Set<string>) {
    assert.ok(den in TEP_PHU, `DICH_PHU_THAY có ${den} nhưng không tệp phủ nào đặt vào đó`);
    assert.ok(co.has(den) && duocChiaSe(den), `${den} không còn là một tệp được đi của bản chính`);
  }
  assert.deepEqual([...(DICH_PHU_THAY as Set<string>)], ["scripts/chay-test.mjs"], "thêm một tệp sản phẩm bị thay nội dung trong bản sao là phải sửa bài này (chủ dự án duyệt)");
  // Tệp riêng của bản sao: ghi từng tên, tên nào cũng đang được dùng, và không tên nào trùng một tệp của bản chính được đi (hai loại không lẫn nhau).
  for (const den of DICH_PHU_RIENG as Set<string>) {
    assert.ok(den in TEP_PHU, `DICH_PHU_RIENG có ${den} nhưng không tệp phủ nào đặt vào đó`);
    assert.ok(!duocChiaSe(den), `${den} vừa là tệp riêng của bản sao vừa là tệp được đi của bản chính`);
  }
  // Chỉ hai đích được nằm dưới thư mục mà luật lọc cấm với tệp của bản chính; thêm đích thứ ba ở đó là phải sửa bài này (chủ dự án duyệt).
  const duoiThuMucCam = [...(DICH_PHU_RIENG as Set<string>)].filter((d) => thuocGocCam(d)).sort();
  assert.deepEqual(duoiThuMucCam, [".github/pull_request_template.md", "docs/TRIEN-KHAI-THU.md"]);
  // Ghim TRỌN danh sách tệp riêng của bản sao (người kiểm độc lập tối 14/12: trước đó một tệp phủ mới ở GỐC bản sao chỉ cần có tên ở luật lọc, không
  // phải sửa bài nào). Thêm một tệp do người viết vào bản sao, ở bất kỳ đâu, là phải sửa dòng này (chủ dự án duyệt).
  assert.deepEqual([...(DICH_PHU_RIENG as Set<string>)].sort(), [".github/pull_request_template.md", "CONTRIBUTING.md", "LICENSE", "README.md", "SECURITY.md", "TIEP-NHAN.md", "docs/TRIEN-KHAI-THU.md"]);
});

test("tệp riêng của bản sao do người viết: không địa chỉ thư, không số điện thoại, không mã thật của bản chạy thật, không dấu vết của cách làm", () => {
  const maThat: string[] = maCsdlThat(docGoc("wrangler.jsonc"));
  const thay: string[] = [];
  for (const nguon of Object.values(TEP_PHU) as string[]) {
    const nd = docGoc(nguon);
    if (/[\w.+-]+@[\w-]+\.[\w.-]+/.test(nd)) thay.push(`${nguon}: có địa chỉ thư`);
    if (/(^|\D)0\d{9}(\D|$)/.test(nd)) thay.push(`${nguon}: có dãy số dạng số điện thoại`);
    if (maThat.some((m) => nd.includes(m))) thay.push(`${nguon}: có mã cơ sở dữ liệu của bản chạy thật`);
    if (/[0-9a-f]{32}/i.test(nd)) thay.push(`${nguon}: có dãy 32 ký tự hex (dạng mã tài khoản hoặc mã cơ sở dữ liệu thật)`);
    if (/ADR-\d{3,4}|Hiến pháp|Hiến chương|hàng rào|người kiểm độc lập/i.test(nd)) thay.push(`${nguon}: có dấu vết của cách làm ở bản chính`);
  }
  assert.deepEqual(thay, []);
});
