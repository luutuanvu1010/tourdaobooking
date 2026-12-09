// Bước kiểm cuối trên máy trước lệnh nhập (`npm run kiem-truoc-nhap`, scripts/kiem-truoc-nhap.mjs — 9/12/2026). Lần thứ tư một phần chỉ GitHub kiểm làm đỏ
// lệnh nhập của chủ (9/11 mục nhật ký, 3/12 NT-F7, 7/12 e2e, 9/12 đo khung gốc): lệnh này chạy trên máy ĐÚNG các phần lượt kiểm GitHub chạy, cho phần nhánh
// chạm tới. Bài ở đây chỉ kiểm hàm THUẦN (không chạy npm test, wrangler hay Chrome): chọn khi nào phải chạy đủ, ánh xạ bước GitHub ↔ bước ở máy, đọc báo
// cáo, so gói cài với tệp khoá, khoá chờ giữa các phiên.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

type Buoc = { ten: string; lenh: string; thamSo: string[]; boQua: string | null; phutToiDa: number };
type KeHoach = { dayDu: boolean; lyDo: string; buoc: Buoc[] };
type DongAnhXa = { khop: RegExp; oMay: string };
type Lib = {
  keHoach: (tepDoi: string[]) => KeHoach;
  BUOC_GITHUB: DongAnhXa[];
  soBuocGithub: (yaml: string, bang?: DongAnhXa[]) => string[];
  soPhanRieng: (buocRieng: string[]) => string[];
  ketLuanDoKhung: (d: unknown, can: { man: string[]; trang: string[] }) => { ok: boolean; loi: string | null };
  kiemBaoCao: (bc: unknown, sha: string) => string[];
  kiemGoiCai: (pkg: unknown, lock: unknown, phienBanCai: (ten: string) => string | null) => string[];
  quyetChoKhoa: (o: { chu: Record<string, unknown> | null; tuoiGiay?: number; conSong?: (pid: number) => boolean; lenhNhap: boolean }) => string;
  TUOI_KHOA_TOI_DA_GIAY: number;
  dangCoLenhNhap: (ps: string) => boolean;
};
const lib = (await import(new URL("../scripts/kiem-truoc-nhap.mjs", import.meta.url).href)) as Lib;
const { BUOC_KHUNG_CI, THE_KHUNG, BUOC_RIENG } = (await import(new URL("../scripts/kiem-phan.mjs", import.meta.url).href)) as { BUOC_KHUNG_CI: number; THE_KHUNG: number; BUOC_RIENG: string[] };

const tenVaBoQua = (kh: KeHoach) => kh.buoc.map((b) => [b.ten, b.boQua !== null]);
const CHAY_DU = [["typecheck", false], ["npm test", false], ["e2e", false], ["đo khung gốc", false]];
const CHI_BAI_NHANH = [["typecheck", false], ["npm test", false], ["e2e", true], ["đo khung gốc", true]];

test("chỉ đổi tài liệu, luật cho AI, bài kiểm ⇒ vẫn typecheck + npm test, bỏ e2e và đo khung (có lý do); không đổi gì cũng vậy", () => {
  const tro = [
    "docs/HANDOFF-N1.md", "docs/superpowers/specs/2026-12-09-x.md", "docs/data-dictionary.json", "docs/evidence/2026-12-09-x/README.md",
    "CLAUDE.md", "src/CLAUDE.md", "web/CLAUDE.md", "src/modules/orders/CLAUDE.md", "scripts/giao-dien/README.md",
    ".claude/agents/nguoi-kiem-doc-lap.md", ".claude/hooks/guard-tep.mjs", "playbook/CONSTITUTION.md", ".github/workflows/kiem.yml",
    "src/kiem-phan.test.ts", "src/modules/orders/rules.test.ts", "src/release-lib.fixtures/migrations-list-khong-con.txt", "tests/audit/harness.mjs",
  ];
  const kh = lib.keHoach(tro);
  assert.equal(kh.dayDu, false);
  assert.deepEqual(tenVaBoQua(kh), CHI_BAI_NHANH);
  for (const b of kh.buoc.filter((x) => x.boQua !== null)) assert.match(b.boQua!, /[àáảãạăâđèéêìíòóôơùúưỳ]/i, "lý do bỏ qua phải là tiếng Việt có dấu");
  assert.deepEqual(tenVaBoQua(lib.keHoach([])), CHI_BAI_NHANH);
});

test("mỗi loại tệp có thể đổi trang được đo (giao diện, mã dùng chung, máy chủ, dữ liệu, máy thử, máy đo) ⇒ chạy ĐỦ, lý do nêu tên tệp", () => {
  // Dữ liệu máy chủ trả về đổi được tỉ lệ chữ đậm (do-khung-ci.mjs gieo dữ liệu để không đo trang thưa); src/shared/ được gói vào trang; migration đổi dữ liệu
  // gieo; tests/e2e/lib.mjs gieo dữ liệu cho máy đo; a2-cdp.mjs trong docs/ dựng máy thử của lệnh đo; public/ là chính trang.
  for (const tep of [
    "web/diem-den.ts", "public/app.css", "public/diem-den.html", "public/ghi-chu.md", "src/shared/khung-goc.ts", "src/modules/orders/index.ts",
    "src/index.ts", "migrations/0221_so_gpkd.sql", "tests/e2e/lib.mjs", "tests/e2e/orders.mjs", "scripts/giao-dien/cham-khung-goc.mjs",
    "scripts/d1-tam.mjs", "docs/evidence/2026-09-20-a2/kich-ban/a2-cdp.mjs", "package.json", "package-lock.json", "wrangler.jsonc", "golden/hoan-tat-cong-no.json",
  ]) {
    const kh = lib.keHoach(["docs/HANDOFF-N1.md", tep, "src/x.test.ts"]);
    assert.equal(kh.dayDu, true, `${tep} phải làm lệnh chạy đủ`);
    assert.deepEqual(tenVaBoQua(kh), CHAY_DU, tep);
    assert.ok(kh.lyDo.includes(tep), `lý do phải nêu tên tệp: ${kh.lyDo}`);
  }
});

test("bước đo khung đo CẢ bảng màn như MỘT mảnh (`--manh 1/1`: thiếu một MÀN là đỏ, như từng mảnh trên GitHub) với đúng bề rộng bước và số thẻ của GitHub", () => {
  const b = lib.keHoach(["web/orders.ts"]).buoc.find((x) => x.ten === "đo khung gốc")!;
  assert.equal(b.lenh, "node");
  assert.equal(b.thamSo[0], "scripts/giao-dien/do-khung-ci.mjs");
  const co = (ten: string) => b.thamSo[b.thamSo.indexOf(ten) + 1];
  assert.equal(co("--manh"), "1/1", "chế độ không mảnh chỉ đỏ khi thiếu TRANG — bỏ sót màn có trang chung (người kiểm độc lập 9/12, V1)");
  assert.equal(co("--buoc"), String(BUOC_KHUNG_CI), "bước bề rộng phải bằng của GitHub — bước thưa hơn bỏ sót bề rộng GitHub đo");
  assert.equal(co("--song-song"), String(THE_KHUNG));
});

test("mọi bước có trần phút (bước treo không giữ khoá mãi); tổng các trần dưới tuổi tối đa của khoá (lần chạy còn sống không bao giờ bị coi là khoá mồ côi)", () => {
  const kh = lib.keHoach(["web/orders.ts"]);
  for (const b of kh.buoc) assert.ok(Number.isInteger(b.phutToiDa) && b.phutToiDa > 0, `${b.ten} thiếu trần phút`);
  const han = Number(kh.buoc.find((b) => b.ten === "đo khung gốc")!.thamSo.at(-1));
  assert.ok(kh.buoc.find((b) => b.ten === "đo khung gốc")!.phutToiDa > han, "trần của bước đo khung phải lớn hơn trần máy thử của chính lệnh đo (--han-phut)");
  assert.ok(kh.buoc.reduce((s, b) => s + b.phutToiDa, 0) * 60 < lib.TUOI_KHOA_TOI_DA_GIAY);
});

test("ketLuanDoKhung: đỏ khi một MÀN không được đo dù trang của nó vẫn được đo (gieo hỏng), khi thiếu trang đã khai khuôn, khi có ô không đạt, khi không đo ô nào", () => {
  const can = { man: ["tao-don", "sua-don", "dia-diem"], trang: ["/order-form", "/locations"] };
  const dat = { ok: true, maThoat: 0, soO: 237, khoa: ["tao-don", "sua-don", "dia-diem"], trang: ["/order-form", "/locations"], loi: null };
  assert.deepEqual(lib.ketLuanDoKhung(dat, can), { ok: true, loi: null });
  // V1 (người kiểm độc lập 9/12): gieo đơn nháp hỏng ⇒ màn sua-don bị bỏ khỏi bảng màn, trang /order-form vẫn được đo nhờ tao-don. GitHub: «đo thiếu màn».
  const boMan = lib.ketLuanDoKhung({ ...dat, khoa: ["tao-don", "dia-diem"] }, can);
  assert.equal(boMan.ok, false);
  assert.match(boMan.loi!, /sua-don/);
  const thieuTrang = lib.ketLuanDoKhung({ ...dat, trang: ["/order-form"] }, can);
  assert.equal(thieuTrang.ok, false);
  assert.match(thieuTrang.loi!, /\/locations/);
  const oDo = lib.ketLuanDoKhung({ ...dat, ok: false, maThoat: 1, khongDat: 44, loi: "44 ô không đạt" }, can);
  assert.equal(oDo.ok, false);
  assert.match(oDo.loi!, /44 ô không đạt/);
  assert.equal(lib.ketLuanDoKhung({ ...dat, soO: 0 }, can).ok, false);
  assert.equal(lib.ketLuanDoKhung({ ...dat, maThoat: 2 }, can).ok, false, "mã thoát khác 0 là đỏ dù cờ ok nói gì");
  assert.equal(lib.ketLuanDoKhung(null, can).ok, false);
});

const YAML_DU = `jobs:
  khung:
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - if: matrix.manh == 1
        run: mkdir -p bao-cao && node scripts/kiem-phan.mjs rieng --ket-qua bao-cao/rieng.json
      - run: mkdir -p bao-cao && node scripts/kiem-phan.mjs khung \${{ matrix.manh }} --ket-qua bao-cao/khung.json
  test:
    steps:
      - run: mkdir -p bao-cao && node scripts/kiem-phan.mjs test \${{ matrix.phan }} --ket-qua bao-cao/test.json
  e2e:
    steps:
      - run: mkdir -p bao-cao && node tests/e2e/run.mjs --may \${{ matrix.may }} --ket-qua-thu-muc bao-cao
  gom:
    steps:
      - run: mkdir -p bao-cao && node scripts/kiem-phan.mjs gom bao-cao --ket-qua ket-qua-tong.json
`;

test("kiem.yml ↔ bước ở máy: mọi lệnh `run:` của lượt kiểm GitHub THẬT đều có bước ở máy làm cùng việc", () => {
  const yaml = readFileSync(new URL("../.github/workflows/kiem.yml", import.meta.url), "utf8");
  assert.deepEqual(lib.soBuocGithub(yaml), []);
  assert.deepEqual(lib.soBuocGithub(YAML_DU), []);
});

test("kiem.yml thêm một bước kiểm mà máy không có ⇒ ĐỎ, nêu lệnh đó (lần thứ năm «phần chỉ GitHub kiểm» không lọt); bỏ một bước ⇒ đỏ vì ánh xạ thừa", () => {
  const them = `${YAML_DU}  moi:\n    steps:\n      - run: node scripts/kiem-moi.mjs --ket-qua bao-cao/moi.json\n`;
  const loi = lib.soBuocGithub(them);
  assert.equal(loi.length, 1, loi.join(" | "));
  assert.ok(loi[0]!.includes("node scripts/kiem-moi.mjs"), loi[0]);
  // Khối nhiều dòng (`run: |`) cũng phải được đọc từng lệnh.
  const khoi = `${YAML_DU}  moi:\n    steps:\n      - run: |\n          npm ci\n          node scripts/kiem-khac.mjs\n`;
  assert.ok(lib.soBuocGithub(khoi).some((l) => l.includes("node scripts/kiem-khac.mjs")));
  const boE2e = YAML_DU.replace(/ {2}e2e:\n[\s\S]*?(?= {2}gom:)/, "");
  assert.ok(!boE2e.includes("tests/e2e/run.mjs"));
  assert.ok(lib.soBuocGithub(boE2e).some((l) => l.includes("e2e")), "ánh xạ không còn bước GitHub nào khớp ⇒ đỏ (bảng ánh xạ không được cũ)");
});

test("kiem.yml: lệnh mới nối sau lệnh cũ bằng `;` / `||` / `|`, hay một action lạ (`uses:`) ⇒ ĐỎ; một lệnh khớp hai dòng ánh xạ ⇒ ĐỎ", () => {
  for (const noi of ["; ", " || ", " | "]) {
    const yaml = YAML_DU.replace("--ket-qua bao-cao/test.json", `--ket-qua bao-cao/test.json${noi}node scripts/kiem-them.mjs`);
    assert.ok(lib.soBuocGithub(yaml).some((l) => l.includes("node scripts/kiem-them.mjs")), `nối bằng «${noi.trim()}» phải bị bắt`);
  }
  const action = `${YAML_DU}  moi:\n    steps:\n      - uses: github/codeql-action/analyze@v3\n`;
  assert.ok(lib.soBuocGithub(action).some((l) => l.includes("github/codeql-action")), "action lạ có thể là một phần kiểm chỉ GitHub chạy");
  const trung = [...lib.BUOC_GITHUB, { khop: /^npm ci$/, oMay: "dòng trùng" }];
  assert.ok(lib.soBuocGithub(YAML_DU, trung).some((l) => /khớp 2 dòng/.test(l)));
  // Biểu thức GitHub `${{ … || … }}` trong một lệnh không phải hai lệnh (người kiểm độc lập 9/12: tách theo `||` từng cắt nhầm, báo đỏ giả).
  const bieuThuc = YAML_DU.replace("test ${{ matrix.phan }}", "test ${{ matrix.phan || 1 }}");
  assert.ok(bieuThuc.includes("${{ matrix.phan || 1 }}"));
  assert.deepEqual(lib.soBuocGithub(bieuThuc), []);
});

test("phần riêng của GitHub (BUOC_RIENG ở kiem-phan.mjs) — mọi bước đều có bước ở máy; thêm bước mới vào phần riêng mà máy chưa có ⇒ đỏ", () => {
  assert.deepEqual(lib.soPhanRieng(BUOC_RIENG), []);
  const loi = lib.soPhanRieng([...BUOC_RIENG, "lint"]);
  assert.equal(loi.length, 1, loi.join(" | "));
  assert.ok(loi[0]!.includes("lint"));
});

const SHA = "a".repeat(40);
const buoc = (ten: string, o: Record<string, unknown> = {}) => ({ ten, ok: true, giay: 1, maThoat: 0, boQua: null, ...o });
const DAT = () => ({ phienBan: 1, sha: SHA, ok: true, dayDu: true, loi: [], buoc: [buoc("typecheck"), buoc("npm test"), buoc("e2e"), buoc("đo khung gốc")] });

test("kiemBaoCao: báo cáo đủ bốn bước xanh của đúng mã ⇒ đạt; báo cáo nhánh chỉ đổi tài liệu (bỏ e2e, đo khung) ⇒ đạt", () => {
  assert.deepEqual(lib.kiemBaoCao(DAT(), SHA), []);
  const nhe = { ...DAT(), dayDu: false, buoc: [buoc("typecheck"), buoc("npm test"), buoc("e2e", { ok: null, boQua: "chỉ đổi tài liệu" }), buoc("đo khung gốc", { ok: null, boQua: "chỉ đổi tài liệu" })] };
  assert.deepEqual(lib.kiemBaoCao(nhe, SHA), []);
});

test("kiemBaoCao: chưa có / mã khác / một bước đỏ / thiếu bước / bỏ qua khi phải chạy đủ / bỏ qua typecheck / kết luận đỏ ⇒ có lỗi nêu đúng chỗ", () => {
  const coLoi = (bc: unknown, chu: RegExp) => {
    const loi = lib.kiemBaoCao(bc, SHA);
    assert.ok(loi.length > 0 && loi.some((l) => chu.test(l)), `${JSON.stringify(loi)} phải khớp ${chu}`);
  };
  coLoi(null, /chưa có/i);
  coLoi({ ...DAT(), sha: "b".repeat(40) }, /bbbbbbbb/);
  const doKhungDo = DAT();
  doKhungDo.ok = false;
  doKhungDo.buoc[3] = buoc("đo khung gốc", { ok: false, maThoat: 1 });
  coLoi(doKhungDo, /đo khung gốc/);
  coLoi({ ...DAT(), buoc: DAT().buoc.filter((b) => b.ten !== "e2e") }, /e2e/);
  coLoi({ ...DAT(), buoc: [buoc("typecheck"), buoc("npm test"), buoc("e2e"), buoc("đo khung gốc", { ok: null, boQua: "x" })] }, /đo khung gốc/);
  coLoi({ ...DAT(), dayDu: false, buoc: [buoc("typecheck", { ok: null, boQua: "x" }), buoc("npm test"), buoc("e2e"), buoc("đo khung gốc")] }, /typecheck/);
  coLoi({ ...DAT(), ok: false, loi: ["mã đổi giữa chừng"] }, /mã đổi giữa chừng/);
  coLoi({ ...DAT(), ok: false }, /không phải ĐẠT/);
});

test("kiemGoiCai: gói cài lệch tệp khoá hay chưa cài ⇒ nêu tên gói và hai phiên bản (GitHub cài bằng `npm ci`); khớp hết ⇒ rỗng", () => {
  const pkg = { devDependencies: { wrangler: "^4", esbuild: "^0.28", "axe-core": "^4" } };
  const lock = { packages: { "node_modules/wrangler": { version: "4.135.0" }, "node_modules/esbuild": { version: "0.28.2" }, "node_modules/axe-core": { version: "4.14.0" } } };
  const loi = lib.kiemGoiCai(pkg, lock, (ten) => ({ wrangler: "4.147.0", esbuild: "0.28.2" } as Record<string, string>)[ten] ?? null);
  assert.equal(loi.length, 2, loi.join(" | "));
  assert.ok(loi.some((l) => l.includes("wrangler") && l.includes("4.147.0") && l.includes("4.135.0")));
  assert.ok(loi.some((l) => l.includes("axe-core") && /chưa cài/.test(l)));
  assert.deepEqual(lib.kiemGoiCai(pkg, lock, (ten) => (lock.packages as Record<string, { version: string }>)[`node_modules/${ten}`]!.version), []);
});

test("quyetChoKhoa: đang có lệnh nhập ⇒ chờ; khoá của tiến trình còn sống ⇒ chờ; khoá mồ côi ⇒ dọn; khoá vừa tạo chưa ghi chủ ⇒ chờ; không ai giữ ⇒ lấy", () => {
  const song = () => true;
  const chet = () => false;
  assert.equal(lib.quyetChoKhoa({ chu: null, lenhNhap: false }), "lay");
  assert.equal(lib.quyetChoKhoa({ chu: null, lenhNhap: true }), "cho-nhap");
  assert.equal(lib.quyetChoKhoa({ chu: { pid: 4242 }, conSong: song, lenhNhap: true }), "cho-nhap");
  assert.equal(lib.quyetChoKhoa({ chu: { pid: 4242 }, conSong: song, lenhNhap: false }), "cho");
  assert.equal(lib.quyetChoKhoa({ chu: { pid: 4242 }, conSong: chet, lenhNhap: false }), "don");
  assert.equal(lib.quyetChoKhoa({ chu: {}, tuoiGiay: 5, conSong: song, lenhNhap: false }), "cho");
  assert.equal(lib.quyetChoKhoa({ chu: {}, tuoiGiay: 600, conSong: song, lenhNhap: false }), "don");
  // Khoá quá tuổi tối đa (bước treo, hay số tiến trình đã bị tiến trình khác dùng lại) ⇒ dọn dù số tiến trình còn sống.
  assert.equal(lib.quyetChoKhoa({ chu: { pid: 4242 }, tuoiGiay: lib.TUOI_KHOA_TOI_DA_GIAY + 1, conSong: song, lenhNhap: false }), "don");
});

test("dangCoLenhNhap: thấy tiến trình node của day-len / trien-khai (đường dẫn nào cũng được); không nhầm grep, trình soạn, bài kiểm, lệnh khác", () => {
  for (const dong of ["node scripts/day-len.mjs claude/x", "/opt/homebrew/bin/node /Users/a/tourdao-sales/scripts/trien-khai.mjs", "node scripts/day-len.mjs"]) {
    assert.equal(lib.dangCoLenhNhap(`  1 /sbin/launchd\n${dong}\n`), true, dong);
  }
  for (const dong of ["grep scripts/day-len.mjs", "vim scripts/day-len.mjs", "node --test src/release-lib.test.ts", "node scripts/day-len-lib.mjs", "node scripts/kiem-truoc-nhap.mjs"]) {
    assert.equal(lib.dangCoLenhNhap(dong), false, dong);
  }
});

test("package.json: `npm run kiem-truoc-nhap` chạy đúng scripts/kiem-truoc-nhap.mjs (tài liệu dặn phiên chạy tên lệnh này)", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { scripts: Record<string, string> };
  assert.equal(pkg.scripts["kiem-truoc-nhap"], "node scripts/kiem-truoc-nhap.mjs");
});
