// Bộ kiểm cho hai lệnh chủ dự án tự gõ: `npm run day-len` và `npm run trien-khai` (đặc tả docs/superpowers/specs/2026-09-23-lenh-day-trien-khai-an-toan.md).
// Chỉ kiểm LOGIC THUẦN ở scripts/release-lib.mjs bằng một bộ chạy lệnh GIẢ: không bài kiểm nào chạy git/wrangler thật, và KHÔNG bài nào gọi
// scripts/day-len.mjs hay scripts/trien-khai.mjs (chúng chạy bên trong chính `npm test` của lệnh day-len — gọi lồng sẽ đẩy thật).
// Bộ chạy giả NÉM LỖI khi gặp lệnh không có trong kịch bản: nhờ vậy danh sách lệnh đã gọi (so khớp nguyên thứ tự) là bằng chứng đầy đủ.
// Mẫu đầu ra wrangler ở src/release-lib.fixtures/ là đầu ra THẬT của `wrangler d1 migrations list … --local --persist-to <thư mục tạm>` (wrangler 4.135.0).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";

type RunResult = { code: number; stdout: string; stderr: string };
/** Một dòng kịch bản: kết quả cố định, chuỗi kết quả cho các lần gọi liên tiếp, hoặc HÀM tính kết quả lúc gọi (kho giả có trạng thái — ca `main` trên máy đổi giữa chừng). */
type Buoc = RunResult | RunResult[] | (() => RunResult);
type KichBan = Record<string, Buoc>;
type RunOpts = { env?: Record<string, string>; stream?: boolean; tee?: boolean };
type Kho = { docBanGhi: (sha: string) => Promise<any>; ghiBanGhi: (sha: string, b: any) => Promise<void>; taiKetQua: (id: number) => Promise<any> };
type Deps = {
  run: (cmd: string, args: string[], opts?: RunOpts) => RunResult | Promise<RunResult>;
  ask: (q: string) => Promise<string>;
  isTTY: boolean;
  log: (line: string) => void;
  kho: Kho;
};
type Lib = {
  parsePendingMigrations: (out: string) => { ok: true; names: string[] } | { ok: false; reason: string };
  parseBookmark: (out: string) => string | null;
  parseVersionId: (out: string) => string | null;
  dayLen: (deps: Deps & { target?: string; now?: () => Date; sleep?: (ms: number) => Promise<void>; thongBao?: (tieuDe: string, noiDung: string) => void; giuThuc?: () => void }) => Promise<number>;
  lenhQuayVe: (oldMain: string, sha: string) => string[];
  CAU_CHON_DAY_LEN: string;
  SO_LAN_DOC_LOI_TOI_DA: number;
  trienKhai: (deps: Deps & { now?: () => Date; sleep?: (ms: number) => Promise<void>; version?: string; docMocTinDoi?: () => Promise<string>; docCacKho?: () => Promise<{ binding: string; ten: string }[] | null> }) => Promise<number>;
  DUOI_MIGRATION_TIN_DOI: string;
  coMigrationTinDoi: (pending: string[]) => boolean;
  kiemMocTinDoi: (pending: string[], mocIso: unknown, nowMs: number) => { ok: true; kiem: boolean } | { ok: false; reason: string };
  docMocTinDoiMacDinh: () => Promise<string>;
  NHAN_KHO: Record<string, string>;
  docCacKhoTuCauHinh: (text: string) => { binding: string; ten: string }[] | null;
  docCacKhoMacDinh: () => Promise<{ binding: string; ten: string }[] | null>;
  parseR2BucketNames: (out: string) => string[];
  TEP_LUAT: string[];
  TEP_LUAT_CHI_LIET_KE: string[];
  cauKiemGiam: (cu: string[], moi: string[]) => string[];
  docCauKiemThat: (moc: string) => Promise<string[] | null>;
};
const lib = (await import(new URL("../scripts/release-lib.mjs", import.meta.url).href)) as Lib;

const fixture = (name: string) => readFileSync(new URL(`./release-lib.fixtures/${name}`, import.meta.url), "utf8");
const LIST_ALL_PENDING = fixture("migrations-list-con-cho.txt");
const LIST_NONE = fixture("migrations-list-khong-con.txt");
/** Cùng định dạng bảng cli-table3 như mẫu thật, chỉ một dòng (tình huống chờ 0023). */
const LIST_0023 = [
  "",
  " ⛅️ wrangler 4.135.0",
  "Resource location: remote ",
  "",
  "Migrations to be applied:",
  "┌───────────────────────┐",
  "│ Name                  │",
  "├───────────────────────┤",
  "│ 0023_auth_passkey.sql │",
  "└───────────────────────┘",
  "",
].join("\n");

const OK: RunResult = { code: 0, stdout: "", stderr: "" };
const out = (stdout: string): RunResult => ({ code: 0, stdout, stderr: "" });
const FAIL: RunResult = { code: 1, stdout: "", stderr: "lỗi giả" };

const key = (cmd: string, args: string[], opts?: RunOpts) =>
  `${opts?.env ? Object.entries(opts.env).map(([k, v]) => `${k}=${v} `).join("") : ""}${cmd} ${args.join(" ")}`.trim();

const HEAD = "c".repeat(40);
/** Bản ghi kết luận day-len hợp lệ cho HEAD (ADR-0179 Đ2.2) — mặc định của kho giả; từng ca sửa đúng một chỗ. */
const BAN_GHI_XANH = { sha: HEAD, luc: "2026-09-23T02:05:00.000Z", runId: 4242, runUrl: "https://github.com/luutuanvu1010/tourdaobooking/actions/runs/4242", ketQua: "xanh", xanhLuc: "2026-09-23T02:00:00Z", choQua: null, quyTrinh: null, soLieu: null, chang: [{ ten: "chờ GitHub kiểm", giay: 360 }], giayDayLen: 400 };
/** Kho bản ghi / kết quả tổng GIẢ (không đụng đĩa): `banGhi` theo sha, `ketQua` theo id lượt kiểm; ghi lại mọi lần ghi. */
function khoGia(banGhi: Record<string, any> = { [HEAD]: BAN_GHI_XANH }, ketQua: Record<number, any> = {}) {
  const daGhi: { sha: string; banGhi: any }[] = [];
  const kho: Kho = {
    docBanGhi: async (sha) => (sha in banGhi ? structuredClone(banGhi[sha]) : null),
    ghiBanGhi: async (sha, b) => void daGhi.push({ sha, banGhi: b }),
    taiKetQua: async (id) => (id in ketQua ? structuredClone(ketQua[id]) : null),
  };
  return { kho, daGhi };
}

/** Bộ chạy lệnh giả: kịch bản = bảng "chuỗi lệnh → kết quả"; lệnh lạ → ném lỗi (không cho lọt lệnh chưa lường). */
function harness(script: KichBan, answers: string[] = [], isTTY = true, kho: Kho = khoGia().kho) {
  const calls: string[] = [];
  const lines: string[] = [];
  const questions: string[] = [];
  const deps: Deps = {
    kho,
    isTTY,
    log: (l) => lines.push(l),
    ask: async (q) => {
      questions.push(q);
      if (!answers.length) throw new Error(`câu hỏi ngoài kịch bản: ${q}`);
      return answers.shift() as string;
    },
    run: (cmd, args, opts) => {
      const k = key(cmd, args, opts);
      calls.push(k);
      const v = script[k];
      // Mảng = chuỗi kết quả cho các lần gọi liên tiếp (ca thử lại); phần tử cuối dùng cho mọi lần sau. Hàm = tính kết quả lúc gọi (kho giả có trạng thái).
      const r = typeof v === "function" ? v() : Array.isArray(v) ? (v.length > 1 ? v.shift() : v[0]) : v;
      if (!r) throw new Error(`lệnh ngoài kịch bản: ${k}`);
      return r;
    },
  };
  return { deps, calls, lines, questions, text: () => lines.join("\n") };
}

// Đẩy nhánh chờ kiểm `cho-kiem/<sha>` (ADR-0179 Đ2.1) là bước BÌNH THƯỜNG trước câu c/k — không tính là nguy hiểm; đẩy main / deploy / áp migration thì có.
/**
 * Lời gọi này có đẩy lên `main` của GitHub không: MỌI `git push` trừ lần đẩy phụ lên nhánh chờ kiểm. Nhận cả kiểu theo TÊN (`git push origin main`) lẫn kiểu theo
 * MÃ (`git push origin <mã>:refs/heads/main` — cách duy nhất day-len dùng từ 2026-11-21). Mọi câu «KHÔNG đẩy main» của tệp này đi qua đây, để chúng không thành
 * câu luôn đúng khi cách viết lệnh đẩy đổi (bài «bộ kiểm: phép nhận đẩy main» khoá chính phép này).
 */
const laDayMain = (c: string) => /^git push(?:\s|$)/.test(c) && !/:refs\/heads\/cho-kiem\//.test(c);
const daDayMain = (calls: string[]) => calls.some(laDayMain);
const DANGEROUS = /(?:^|\s)(?:wrangler deploy|migrations apply)(?:\s|$)|--force|(?:^|\s)-f(?:\s|$)/;
function assertNothingDangerous(calls: string[]) {
  const bad = calls.filter((c) => laDayMain(c) || DANGEROUS.test(c) || /git reset|git merge(?![-\w])(?! --ff-only)/.test(c));
  assert.deepEqual(bad, [], `không được gọi lệnh nguy hiểm trên đường từ chối: ${bad.join(" | ")}`);
}

// ─────────────────────────── đọc đầu ra wrangler ───────────────────────────

test("parsePendingMigrations: đầu ra THẬT khi còn migration chờ → đủ 23 tên (mọi tệp migrations/ lúc chụp mẫu), đúng thứ tự", () => {
  const r = lib.parsePendingMigrations(LIST_ALL_PENDING);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.names.length, 23);
  assert.equal(r.names[0], "0001_staff.sql");
  assert.ok(r.names.includes("0016_feedback.sql") && r.names.includes("0016_maintenance.sql"));
  assert.equal(r.names.at(-1), "0023_auth_passkey.sql");
});

test("parsePendingMigrations: đầu ra THẬT 'No migrations to apply' → danh sách rỗng", () => {
  assert.deepEqual(lib.parsePendingMigrations(LIST_NONE), { ok: true, names: [] });
});

test("parsePendingMigrations: đầu ra lạ, mâu thuẫn hoặc có dấu mà không có tên → KHÔNG đọc được (phải dừng)", () => {
  for (const bad of ["", "Error: Authentication error [code: 10000]", "Migrations to be applied:\n┌──┐\n└──┘", "✅ No migrations to apply!\nMigrations to be applied:\n│ 0023_auth_passkey.sql │"]) {
    const r = lib.parsePendingMigrations(bad);
    assert.equal(r.ok, false, `phải từ chối: ${JSON.stringify(bad)}`);
    if (!r.ok) assert.match(r.reason, /[àáảãạăâđèéêìíòóôơùúưỳ]/i, "lý do phải là tiếng Việt có dấu");
  }
});

test("parsePendingMigrations: gọi nhiều lần liên tiếp cho kết quả như nhau (không mang trạng thái regex /g giữa các lần gọi)", () => {
  const trap = "✅ No migrations to apply!" + " ".repeat(500) + "0023_auth_passkey.sql";
  assert.equal(lib.parsePendingMigrations(trap).ok, false, "'không còn' mà có tên migration → không đọc được");
  const r = lib.parsePendingMigrations(LIST_ALL_PENDING);
  assert.equal(r.ok && r.names.length, 23, "lần gọi sau phải đọc đủ 23 tên");
  assert.equal(lib.parsePendingMigrations(trap).ok, false);
  assert.deepEqual(lib.parsePendingMigrations(LIST_NONE), { ok: true, names: [] });
});

test("parseBookmark / parseVersionId: đọc được JSON của time-travel info và dòng 'Current Version ID' của deploy", () => {
  assert.equal(lib.parseBookmark('{\n  "bookmark": "00000085-0000024c-00004e3f-abc"\n}'), "00000085-0000024c-00004e3f-abc");
  assert.equal(lib.parseBookmark("⚠️ The current bookmark is '00000085-0000024c-00004e3f-abc'"), "00000085-0000024c-00004e3f-abc");
  assert.equal(lib.parseBookmark("Error: không có quyền"), null);
  assert.equal(lib.parseVersionId("Uploaded tourdao-sales\nCurrent Version ID: 3245256e-1111-2222-3333-444455556666\n"), "3245256e-1111-2222-3333-444455556666");
  assert.equal(lib.parseVersionId("lỗi"), null);
});

// ─────────────────────────── day-len (ADR-0179: chờ kiểm đủ bộ trên GitHub rồi mới đẩy main) ───────────────────────────

const { TEP_DIEU_KHIEN } = (await import(new URL("../scripts/kiem-phan.mjs", import.meta.url).href)) as { TEP_DIEU_KHIEN: string[] };
const OLD = "a".repeat(40);
const NEW = "b".repeat(40);
const GOC = "e".repeat(40);
/** Mã `main` trên máy SAU KHI một lệnh nhập khác nối thẳng thêm vào (chứa NEW, cộng phần chưa kiểm của lệnh kia) — sự cố 2026-11-21. */
const CUA_LENH_KHAC = "f".repeat(40);
const R = "luutuanvu1010/tourdaobooking";
const RUN_FIELDS = "databaseId,headSha,status,conclusion,url,attempt,event,createdAt,updatedAt";
const RUNLIST = (sha: string) => `gh run list -R ${R} --workflow kiem.yml --commit ${sha} --limit 20 --json ${RUN_FIELDS}`;
const RUNVIEW = (id: number) => `gh run view ${id} -R ${R} --json ${RUN_FIELDS},jobs`;
const RERUN = (id: number) => `gh run rerun ${id} -R ${R} --failed`;
const PUSH_CHO = `git push origin ${NEW}:refs/heads/cho-kiem/${NEW}`;
/** Lần đẩy `main`: ĐÚNG mã đã kiểm, viết theo MÃ — không bao giờ theo tên `main` (tên `main` trên máy có thể đã bị lệnh nhập khác nối lên mã chưa kiểm). */
const PUSH_MAIN = `git push origin ${NEW}:refs/heads/main`;
/** Đọc lại `main` ngay trước khi đẩy (chỉ đọc): `main` trên máy còn ở chỗ lệnh này để lại không. */
const DOC_LAI_MAIN = "git rev-parse main";
/** Dọn nhánh chờ kiểm (5/12/2026, scripts/nhanh-github-lib.mjs): đọc danh sách nhánh chờ kiểm trên GitHub SAU khi GitHub nhận `main`. Kịch bản mặc định: rỗng. */
const LS_CHO = "git ls-remote --heads origin refs/heads/cho-kiem/*";
/** Lệnh git lỗi thật (khác mã 1 của `merge-base --is-ancestor` = «không phải tổ tiên»). */
const LOI_GIT: RunResult = { code: 128, stdout: "", stderr: "fatal: lỗi giả" };
const CTRL_DIFF = `git diff --name-only --no-renames origin/main main -- ${TEP_DIEU_KHIEN.filter((t) => t !== "package.json").join(" ")}`;
/** 2.1 (kế hoạch 2026-11-15): tệp LUẬT (CLAUDE.md, .claude/, playbook/, docs/adr/) đổi giữa origin/main và main — khối riêng, khác "đổi quy trình kiểm". */
const LUAT_DIFF = `git diff --name-only --no-renames origin/main main -- ${(lib.TEP_LUAT ?? ["(chưa có TEP_LUAT)"]).join(" ")}`;
/** ADR-0260: tệp ADR bị XOÁ giữa origin/main và main (chỉ chạy khi có tệp docs/adr/ đổi). */
const ADR_XOA = "git diff --name-only --no-renames --diff-filter=D origin/main main -- docs/adr";
/** Danh sách «mã|mức» của câu kiểm dữ liệu ở hai mốc; `docCauKiem` giả trả theo mốc và ghi lại mốc được hỏi. */
const AUDIT_CU = ["R-A-1|fail", "R-B-2|warn"];
const cauKiemGia = (moi: string[] | null, cu: string[] | null = AUDIT_CU) => {
  const hoi: string[] = [];
  return { hoi, docCauKiem: async (moc: string) => (hoi.push(moc), moc === "origin/main" ? cu : moi) };
};
const PKG = JSON.stringify({ scripts: { test: "node scripts/chay-test.mjs", typecheck: "tsc", "test:e2e": "node tests/e2e/run.mjs", "build:web": "esbuild a" }, devDependencies: { wrangler: "^4" } });
const luot = (o: Record<string, unknown> = {}) => ({ databaseId: 4242, headSha: NEW, status: "completed", conclusion: "success", url: "https://github.com/x/actions/runs/4242", attempt: 1, event: "push", createdAt: "2026-09-23T01:55:00Z", updatedAt: "2026-09-23T02:00:00Z", ...o });
const viewOf = (o: Record<string, unknown> = {}, jobs = [{ name: "npm test phần 1", status: "completed", conclusion: "success" }, { name: "Gom kết quả kiểm", status: "completed", conclusion: "success" }]) => out(JSON.stringify({ ...luot(o), jobs }));
const TONG = (o: Record<string, number> = {}) => ({ ok: true, baiDo: [], tong: { soTep: 833, soBai: 8033, soBoQua: 2, soKichBan: 79, ...o } });
const LUOT_GOC = { databaseId: 4100, headSha: GOC, status: "completed", conclusion: "success", createdAt: "2026-09-22T01:00:00Z" };
const DUNG_HONG = { "gh run list": 0 };
void DUNG_HONG;

/**
 * Kịch bản day-len mà mọi bước đều đạt; từng ca sửa đúng một dòng. `coNhanh` = có tên nhánh (git rev-parse main: mã cũ trước khi gộp, rồi mã mới ngay sau khi
 * gộp; lần đọc lại trước khi đẩy vẫn trả mã mới = `main` trên máy không đổi). KHÔNG có dòng `git push origin main`: đẩy theo tên là lệnh ngoài kịch bản ⇒ ném lỗi.
 */
function dayLenScript(over: KichBan = {}, coNhanh = true): KichBan {
  return {
    "git rev-parse --abbrev-ref HEAD": out("main\n"),
    "git status --porcelain": out(""),
    "git fetch origin": OK,
    "git merge-base --is-ancestor origin/main main": OK,
    "git merge-base --is-ancestor main worktree-x": OK,
    "git rev-parse main": coNhanh ? [out(`${OLD}\n`), out(`${NEW}\n`)] : [out(`${NEW}\n`)],
    "git merge --ff-only worktree-x": OK,
    "git rev-list --count origin/main..main": out("2\n"),
    "git log --oneline --no-decorate origin/main..main": out("b1 Thêm Face ID\nb2 Nhật ký\n"),
    "git diff --name-only --no-renames --diff-filter=A origin/main main -- migrations/": out("migrations/0023_auth_passkey.sql\n"),
    "git rev-parse origin/main": out(`${GOC}\n`),
    [CTRL_DIFF]: out(""),
    "git show origin/main:package.json": out(PKG),
    "git show main:package.json": out(PKG),
    [LUAT_DIFF]: out(""),
    "gh auth status": OK,
    [PUSH_CHO]: OK,
    [RUNLIST(NEW)]: out(JSON.stringify([luot()])),
    [RUNVIEW(4242)]: viewOf(),
    [RUNLIST(GOC)]: out(JSON.stringify([LUOT_GOC])),
    [PUSH_MAIN]: OK,
    "git log -1 --oneline --no-decorate origin/main": out("b1 Thêm Face ID\n"),
    [LS_CHO]: out(""),
    ...over,
  };
}
const DAYLEN_HAPPY = [
  "git rev-parse --abbrev-ref HEAD",
  "git status --porcelain",
  "git fetch origin",
  "git merge-base --is-ancestor origin/main main",
  "git merge-base --is-ancestor main worktree-x",
  "git rev-parse main",
  "git merge --ff-only worktree-x",
  // Mã `main` NGAY SAU khi gộp = mã đem đi kiểm, và là mã DUY NHẤT lệnh này được đẩy lên `main` trên GitHub.
  "git rev-parse main",
  "git rev-list --count origin/main..main",
  "git log --oneline --no-decorate origin/main..main",
  "git diff --name-only --no-renames --diff-filter=A origin/main main -- migrations/",
  "git rev-parse origin/main",
  CTRL_DIFF,
  "git show origin/main:package.json",
  "git show main:package.json",
  LUAT_DIFF,
  "gh auth status",
  PUSH_CHO,
  RUNLIST(NEW),
  RUNVIEW(4242),
  RUNLIST(GOC),
  DOC_LAI_MAIN,
  PUSH_MAIN,
  "git log -1 --oneline --no-decorate origin/main",
  // Chỉ SAU khi GitHub đã nhận `main`: dọn nhánh chờ kiểm cũ (kịch bản mặc định không có nhánh nào ⇒ không có lệnh xoá).
  LS_CHO,
];
/** Đồng hồ giả: sleep(ms) làm đồng hồ tiến đúng ms (để thử hết giờ chờ mà không chờ thật). */
function dongHoGia(batDau = Date.parse("2026-09-23T02:00:00Z")) {
  let t = batDau;
  const waits: number[] = [];
  return { now: () => new Date(t), sleep: async (ms: number) => void (waits.push(ms), (t += ms)), waits, tien: (ms: number) => void (t += ms) };
}
function dl(script: KichBan, answers: string[] = [], { tty = true, ketQua = { 4242: TONG(), 4100: TONG() } as Record<number, any> } = {}) {
  const k = khoGia({}, ketQua);
  const h = harness(script, answers, tty, k.kho);
  const d = dongHoGia();
  return { ...h, daGhi: k.daGhi, deps: { ...h.deps, now: d.now, sleep: d.sleep }, waits: d.waits };
}

test("day-len (ADR-0179 Đ2.1): mọi thứ đạt + c → đẩy cho-kiem/<sha> (không --force), chờ lượt đúng sha, ghi bản ghi XANH, rồi mới đẩy main", async () => {
  const h = dl(dayLenScript(), ["c"]);
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.deepEqual(h.calls, DAYLEN_HAPPY);
  assert.ok(!h.calls.some((c) => /--force|(?:^|\s)-f(?:\s|$)/.test(c)));
  assert.ok(!h.calls.some((c) => /^npm (test|run typecheck)$/.test(c)), "không còn chạy npm test / typecheck ở máy (Đ1.5)");
  assert.ok(h.calls.includes(PUSH_MAIN) && h.calls.indexOf(PUSH_CHO) < h.calls.indexOf(PUSH_MAIN));
  assert.deepEqual(h.calls.filter(laDayMain), [PUSH_MAIN], "đẩy `main` đúng MỘT lần, theo đúng mã đã kiểm — không theo tên `main`");
  assert.ok(!h.calls.some((c) => /^git push\b.*\s\+/.test(c)), "không dấu `+` (ép ghi đè) trong lệnh đẩy");
  assert.match(h.text(), /0023_auth_passkey\.sql/);
  assert.match(h.text(), /PHẢI áp các migration này trước; dùng `npm run trien-khai`/);
  assert.match(h.text(), /2 commit/);
  assert.match(h.text(), /lần đẩy phụ/);
  assert.deepEqual(h.questions, [lib.CAU_CHON_DAY_LEN], "ADR-0215 Đ2.1: chỉ MỘT câu, hỏi TRƯỚC khi kiểm; chọn c thì không hỏi lại ở cuối");
  assert.equal(h.daGhi.length, 1);
  const b = h.daGhi[0]!.banGhi;
  assert.equal(h.daGhi[0]!.sha, NEW);
  assert.equal(b.sha, NEW);
  assert.equal(b.ketQua, "xanh");
  assert.equal(b.runId, 4242);
  assert.equal(b.choQua, null);
  assert.equal(b.quyTrinh, null);
  assert.equal(b.luat, null, "không đổi tệp luật ⇒ bản ghi ghi luat: null, không hỏi thêm");
  assert.equal(b.xanhLuc, "2026-09-23T02:00:00Z");
  assert.ok(Number.isInteger(b.giayDayLen) && Array.isArray(b.chang));
});

test("day-len: không có tên nhánh → bỏ bước gộp; không có migration mới → nói rõ 'không có'", async () => {
  const script = dayLenScript({ "git diff --name-only --no-renames --diff-filter=A origin/main main -- migrations/": out("") }, false);
  const h = dl(script, ["c"]);
  assert.equal(await lib.dayLen(h.deps), 0);
  const ky = DAYLEN_HAPPY.filter((c) => !/worktree-x/.test(c));
  ky.splice(ky.indexOf("git rev-parse main"), 1);
  assert.deepEqual(h.calls, ky);
  assert.match(h.text(), /Migration mới: không có/);
});

test("day-len: không có commit nào để đẩy → dừng êm, không hỏi, không đẩy gì (kể cả nhánh chờ kiểm)", async () => {
  const h = dl(dayLenScript({ "git rev-list --count origin/main..main": out("0\n") }));
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.ok(!h.calls.some((c) => c.startsWith("git push")));
  assert.deepEqual(h.questions, []);
});

const DAYLEN_REFUSALS: { name: string; over?: KichBan; answers?: string[]; tty?: boolean; reason: RegExp; lastCall?: string; khongDayPhu?: boolean }[] = [
  { name: "không có TTY", tty: false, reason: /terminal thật/ },
  { name: "không ở main", over: { "git rev-parse --abbrev-ref HEAD": out("worktree-x\n") }, reason: /nhánh `main`/, lastCall: "git rev-parse --abbrev-ref HEAD" },
  { name: "cây bẩn", over: { "git status --porcelain": out(" M src/index.ts\n") }, reason: /chưa commit/, lastCall: "git status --porcelain" },
  { name: "git fetch lỗi", over: { "git fetch origin": FAIL }, reason: /git fetch/, lastCall: "git fetch origin" },
  { name: "origin/main không phải tổ tiên", over: { "git merge-base --is-ancestor origin/main main": FAIL }, reason: /đã có người đẩy/, lastCall: "git merge-base --is-ancestor origin/main main" },
  { name: "nhánh không tiến thẳng được", over: { "git merge-base --is-ancestor main worktree-x": FAIL }, reason: /không tiến thẳng/, lastCall: "git merge-base --is-ancestor main worktree-x" },
  { name: "ff-only lỗi", over: { "git merge --ff-only worktree-x": FAIL }, reason: /gộp/, lastCall: "git merge --ff-only worktree-x" },
  // ADR-0215 Đ2.1: câu c/x/k hỏi TRƯỚC lần đẩy phụ ⇒ trả lời k / lạ thì không đẩy gì lên GitHub, kể cả nhánh chờ kiểm.
  { name: "chủ trả lời k", answers: ["k"], reason: /Không đẩy/, lastCall: "gh auth status", khongDayPhu: true },
  { name: "chủ trả lời 'có' (không đúng c)", answers: ["có"], reason: /Không đẩy/, khongDayPhu: true },
  { name: "chủ trả lời 'C' hoa", answers: ["C"], reason: /Không đẩy/, khongDayPhu: true },
  { name: "chủ trả lời 'X' hoa", answers: ["X"], reason: /Không đẩy/, khongDayPhu: true },
  { name: "chủ bấm Enter", answers: [""], reason: /Không đẩy/, khongDayPhu: true },
  { name: "chọn x rồi trả lời k ở câu cuối", answers: ["x", "k"], reason: /Không đẩy/, lastCall: RUNLIST(GOC) },
  // Mọi lệnh đọc trạng thái mà lỗi thì DỪNG, không bao giờ đoán (không bỏ sót).
  { name: "git rev-parse main lỗi (trước khi gộp)", over: { "git rev-parse main": FAIL }, reason: /không đọc được mã hiện tại của `main`/, lastCall: "git rev-parse main" },
  { name: "git rev-parse main trả rỗng", over: { "git rev-parse main": out("") }, reason: /không đọc được mã hiện tại của `main`/, lastCall: "git rev-parse main" },
  { name: "git rev-list --count lỗi", over: { "git rev-list --count origin/main..main": FAIL }, reason: /không đếm được số commit/, lastCall: "git rev-list --count origin/main..main" },
  { name: "git rev-list --count trả chữ lạ", over: { "git rev-list --count origin/main..main": out("abc\n") }, reason: /không đếm được số commit/, lastCall: "git rev-list --count origin/main..main" },
  { name: "git log danh sách commit lỗi", over: { "git log --oneline --no-decorate origin/main..main": FAIL }, reason: /không đọc được danh sách commit/, lastCall: "git log --oneline --no-decorate origin/main..main" },
  { name: "git diff migration lỗi", over: { "git diff --name-only --no-renames --diff-filter=A origin/main main -- migrations/": FAIL }, reason: /không liệt kê được migration mới/, lastCall: "git diff --name-only --no-renames --diff-filter=A origin/main main -- migrations/" },
  { name: "không đọc được sha origin/main", over: { "git rev-parse origin/main": FAIL }, reason: /không đọc được mã commit/, lastCall: "git rev-parse origin/main", khongDayPhu: true },
  { name: "so tệp điều khiển kiểm lỗi", over: { [CTRL_DIFF]: FAIL }, reason: /tệp điều khiển việc kiểm/, lastCall: CTRL_DIFF, khongDayPhu: true },
  { name: "so tệp luật lỗi", over: { [LUAT_DIFF]: FAIL }, reason: /không so được các tệp luật/, lastCall: LUAT_DIFF, khongDayPhu: true },
  { name: "đổi tệp luật mà không gõ lý do", over: { [LUAT_DIFF]: out("CLAUDE.md\n"), "git diff --stat origin/main main -- CLAUDE.md": out(" CLAUDE.md | 2 +-\n") }, answers: [""], reason: /không có lý do đổi tệp luật/ },
  { name: "chưa đăng nhập gh", over: { "gh auth status": FAIL }, reason: /gh auth login/, lastCall: "gh auth status", khongDayPhu: true },
  { name: "đẩy nhánh chờ kiểm lỗi", over: { [PUSH_CHO]: FAIL }, answers: ["c"], reason: /nhánh chờ kiểm/, lastCall: PUSH_CHO },
  { name: "không đọc được danh sách lượt kiểm", over: { [RUNLIST(NEW)]: FAIL }, answers: ["c"], reason: /gh run list/, lastCall: RUNLIST(NEW) },
  { name: "lượt kiểm thuộc commit khác", over: { [RUNVIEW(4242)]: viewOf({ headSha: GOC }) }, answers: ["x"], reason: /thuộc commit/, lastCall: RUNVIEW(4242) },
  { name: "lượt kiểm đỏ + chủ chọn dừng (d)", over: { [RUNVIEW(4242)]: viewOf({ conclusion: "failure" }) }, answers: ["x", "d"], reason: /lượt kiểm đỏ — dừng/, lastCall: RUNVIEW(4242) },
  { name: "lượt kiểm đỏ + trả lời lạ (coi là dừng)", over: { [RUNVIEW(4242)]: viewOf({ conclusion: "failure" }) }, answers: ["x", "c"], reason: /lượt kiểm đỏ — dừng/ },
  { name: "lượt kiểm đỏ + cho qua mà không gõ lý do", over: { [RUNVIEW(4242)]: viewOf({ conclusion: "failure" }) }, answers: ["x", "q", "  "], reason: /không có lý do cho qua/ },
  { name: "lượt kiểm đỏ + lý do quá ngắn", over: { [RUNVIEW(4242)]: viewOf({ conclusion: "failure" }) }, answers: ["x", "q", "ok"], reason: /không có lý do cho qua/ },
  { name: "chạy lại phần đỏ lỗi", over: { [RUNVIEW(4242)]: viewOf({ conclusion: "failure" }), [RERUN(4242)]: FAIL }, answers: ["x", "r"], reason: /gh run rerun/, lastCall: RERUN(4242) },
  // ADR-0215 Đ2.3 — chọn c mà đỏ: tự chạy lại đúng một lần; vẫn đỏ ⇒ dừng, không hỏi thêm, không tự cho qua.
  { name: "chọn c + đỏ, tự chạy lại một lần vẫn đỏ", over: { [RUNVIEW(4242)]: [viewOf({ conclusion: "failure" }), viewOf({ conclusion: "failure", attempt: 2 })], [RERUN(4242)]: OK }, answers: ["c"], reason: /vẫn ĐỎ sau một lần tự chạy lại/ },
  { name: "chọn c + đỏ, tự chạy lại lỗi", over: { [RUNVIEW(4242)]: viewOf({ conclusion: "failure" }), [RERUN(4242)]: FAIL }, answers: ["c"], reason: /gh run rerun/, lastCall: RERUN(4242) },
  { name: "đổi quy trình kiểm mà không gõ lý do", over: { [CTRL_DIFF]: out(".github/workflows/kiem.yml\n"), "git diff --stat origin/main main -- .github/workflows/kiem.yml": out(" kiem.yml | 2 +-\n") }, answers: [""], reason: /không có lý do đổi quy trình kiểm/ },
  // Sự cố 2026-11-21 — mọi lệnh đọc quanh bước đẩy mà lỗi thì DỪNG, không đoán `main` trên máy còn ở chỗ cũ.
  { name: "không đọc được mã `main` ngay sau khi gộp", over: { "git rev-parse main": [out(`${OLD}\n`), FAIL] }, reason: /không đọc được mã commit của `main`/, lastCall: "git rev-parse main", khongDayPhu: true },
  { name: "đọc lại `main` ngay trước khi đẩy lỗi", over: { "git rev-parse main": [out(`${OLD}\n`), out(`${NEW}\n`), FAIL] }, answers: ["c"], reason: /không đọc lại được mã của `main` trên máy/, lastCall: DOC_LAI_MAIN },
  { name: "`main` trên máy đã khác mà không so được với mã đã kiểm (git lỗi)", over: { "git rev-parse main": [out(`${OLD}\n`), out(`${NEW}\n`), out(`${CUA_LENH_KHAC}\n`)], [`git merge-base --is-ancestor ${NEW} ${CUA_LENH_KHAC}`]: LOI_GIT }, answers: ["c"], reason: /không so được `main` trên máy với mã đã kiểm/, lastCall: `git merge-base --is-ancestor ${NEW} ${CUA_LENH_KHAC}` },
  {
    name: "`main` trên máy đi trước mà không so được mã đã kiểm với `origin/main` (git lỗi)",
    over: { "git rev-parse main": [out(`${OLD}\n`), out(`${NEW}\n`), out(`${CUA_LENH_KHAC}\n`)], [`git merge-base --is-ancestor ${NEW} ${CUA_LENH_KHAC}`]: OK, [`git merge-base --is-ancestor ${NEW} origin/main`]: LOI_GIT },
    answers: ["c"],
    reason: /không so được mã đã kiểm với `origin\/main`/,
    lastCall: `git merge-base --is-ancestor ${NEW} origin/main`,
  },
];

/** Dòng lệnh quay về mà day-len in cho ca thử chuẩn (mã cũ OLD, mã lệnh này để lại NEW) — lấy từ CHÍNH hàm của lib; bài «lệnh quay về là MỘT dòng tự kiểm» khoá hình dạng dòng đó. */
const DONG_QUAY_VE = lib.lenhQuayVe?.(OLD, NEW)?.[1] ?? "(lib chưa có lenhQuayVe)";

for (const c of DAYLEN_REFUSALS) {
  test(`day-len (tiêu chí 1): từ chối và KHÔNG đẩy main khi ${c.name}`, async () => {
    const h = dl(dayLenScript(c.over), c.answers ?? [], { tty: c.tty ?? true });
    const code = await lib.dayLen({ ...h.deps, target: "worktree-x" });
    assert.notEqual(code, 0);
    assertNothingDangerous(h.calls);
    assert.ok(!daDayMain(h.calls));
    assert.equal(h.daGhi.length, 0, "không ghi bản ghi kết luận khi không đẩy");
    assert.match(h.text(), c.reason);
    if (c.tty === false) assert.deepEqual(h.calls, [], "ngoài TTY: không được gọi lệnh nào");
    if (c.lastCall) assert.equal(h.calls.at(-1), c.lastCall, "phải dừng NGAY ở bước hỏng");
    if (c.khongDayPhu) assert.ok(!h.calls.includes(PUSH_CHO), "hỏng trước bước đẩy phụ ⇒ không đẩy gì lên GitHub");
    // Sự cố 2026-11-21: mọi lối dừng, hễ in lệnh quay `main` về chỗ cũ thì phải là dòng TỰ KIỂM — không còn `git reset --hard` trần.
    for (const l of h.lines.filter((x) => x.includes("git reset"))) assert.equal(l, DONG_QUAY_VE, "lệnh quay về phải tự kiểm `main` còn ở đúng mã lệnh này để lại");
  });
}

test("day-len (sự cố 21/11): lệnh quay về là MỘT dòng tự kiểm — đang ở `main` VÀ `main` còn đúng mã lệnh này để lại thì mới `git reset --hard`, không thì in DỪNG", () => {
  const dong = lib.lenhQuayVe(OLD, NEW);
  assert.equal(dong.length, 2, "một dòng lời + một dòng lệnh");
  assert.match(dong[0]!, /CHƯA đẩy/);
  assert.match(dong[0]!, /KHÔNG tự chạy/);
  assert.equal(dong[1], `  test "$(git rev-parse --abbrev-ref HEAD) $(git rev-parse HEAD)" = "main ${NEW}" && git reset --hard ${OLD} || echo "DỪNG: chưa quay về. main trên máy không còn ở chỗ lệnh này để lại, có thể đã có phần của lệnh nhập khác. Hỏi người phụ trách kỹ thuật"`);
  // Một dòng trơn chép-dán được trong zsh: không `!` (mở rộng lịch sử), không `#` (zsh tương tác không coi là chú thích), không dấu huyền, không xuống dòng.
  assert.doesNotMatch(dong[1]!, /[!#`\n]/);
  // Phép kiểm đứng TRƯỚC lệnh quay, nối bằng `&&`: phép kiểm sai thì `git reset` không chạy.
  assert.ok(dong[1]!.indexOf(`= "main ${NEW}" && git reset --hard`) > 0);
});

test("day-len: đã gộp rồi mà lượt kiểm đỏ / trả lời k → in lệnh quay main về chỗ cũ (dòng tự kiểm), KHÔNG tự chạy", async () => {
  for (const [over, answers] of [[{ [RUNVIEW(4242)]: viewOf({ conclusion: "failure" }) }, ["x", "d"]], [{}, ["k"]], [{ [RUNVIEW(4242)]: viewOf({ conclusion: "failure" }), [RERUN(4242)]: OK }, ["c"]]] as const) {
    const h = dl(dayLenScript(over), [...answers]);
    assert.notEqual(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
    assert.ok(h.text().includes(`git reset --hard ${OLD}`), "phải in lệnh quay lại");
    assert.deepEqual(h.lines.filter((l) => l.includes("git reset")), [DONG_QUAY_VE], "đúng MỘT dòng quay về, và là dòng tự kiểm");
    assert.ok(!h.calls.some((c) => c.startsWith("git reset")), "không được tự chạy git reset");
  }
});

test("day-len: tên nhánh dạng tuỳ chọn (bắt đầu bằng '-') hoặc có ký tự lạ → từ chối trước khi gọi git", async () => {
  for (const target of ["--force", "-f", "a b", "x;rm", ""]) {
    const h = dl(dayLenScript());
    assert.notEqual(await lib.dayLen({ ...h.deps, target }), 0, target);
    assert.deepEqual(h.calls, [], `không gọi lệnh nào với tên nhánh ${JSON.stringify(target)}`);
  }
});

test("day-len: push main lỗi → thoát khác 0, báo rõ GitHub CHƯA nhận, chỉ cách chạy lại; không thử đẩy lần hai, không đẩy theo tên", async () => {
  const h = dlTuDong(dayLenScript({ [PUSH_MAIN]: FAIL }), ["c"]);
  assert.notEqual(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.match(h.text(), /đẩy bản đã kiểm lên `main` trên GitHub lỗi — GitHub CHƯA nhận/);
  assert.match(h.text(), /chạy lại `npm run day-len`/);
  assert.deepEqual(h.calls.filter(laDayMain), [PUSH_MAIN], "đúng một lần đẩy, không thử lại bằng cách khác");
  assert.equal(h.calls.at(-1), PUSH_MAIN);
  assert.equal(h.thongBao.length, 1);
  assert.match(h.thongBao[0]![0], /CHƯA đẩy/);
});

test("day-len: lượt kiểm chưa hiện / đang chạy → chờ (sleep), in tiến độ từng phần, nhận khi xong; chỉ nhận lượt có head_sha đúng", async () => {
  const dangChay = out(JSON.stringify({ ...luot({ status: "in_progress", conclusion: "" }), jobs: [{ name: "npm test phần 1", status: "completed", conclusion: "success" }, { name: "e2e phần 1", status: "in_progress", conclusion: "" }] }));
  const h = dl(dayLenScript({ [RUNLIST(NEW)]: [out("[]"), out(JSON.stringify([luot({ headSha: GOC, databaseId: 1 })])), out(JSON.stringify([luot({ headSha: GOC, databaseId: 1 }), luot()]))], [RUNVIEW(4242)]: [dangChay, viewOf()] }), ["c"]);
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.equal(h.calls.filter((c) => c === RUNLIST(NEW)).length, 3);
  assert.equal(h.calls.filter((c) => c === RUNVIEW(4242)).length, 2);
  assert.ok(!h.calls.includes(RUNVIEW(1)), "không bao giờ đọc lượt của commit khác");
  assert.equal(h.waits.length, 3);
  assert.match(h.text(), /đang kiểm: 1\/2 phần xong/);
  assert.match(h.text(), /xong: 2\/2 phần xong/);
});

// 17/11: một lần `gh run view` lỗi giữa chừng (chập mạng) làm day-len dừng dù lượt kiểm 43973043301 xanh đủ 21 phần. Lỗi đọc thoáng qua: chờ một nhịp rồi hỏi lại;
// lỗi liền nhau tới trần thì vẫn DỪNG (không bao giờ đoán xanh).
test("day-len: `gh run view` / `gh run list` lỗi thoáng qua (dưới trần liền nhau) → chờ một nhịp rồi hỏi lại, xanh thì vẫn đẩy main", async () => {
  const h = dl(dayLenScript({ [RUNLIST(NEW)]: [FAIL, out(JSON.stringify([luot()]))], [RUNVIEW(4242)]: [FAIL, FAIL, FAIL, viewOf()] }), ["c"]);
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.equal(h.calls.filter((c) => c === RUNLIST(NEW)).length, 2);
  assert.equal(h.calls.filter((c) => c === RUNVIEW(4242)).length, 4);
  assert.equal(h.waits.length, 4, "mỗi lần đọc lỗi chờ đúng một nhịp trước khi hỏi lại");
  assert.ok(h.calls.includes(PUSH_MAIN));
  assert.match(h.text(), /hỏi lại/);
});

test("day-len: `gh run view` lỗi liền nhau quá trần → DỪNG, không đẩy main; một lần đọc được ở giữa thì đếm lại từ đầu", async () => {
  const h1 = dl(dayLenScript({ [RUNVIEW(4242)]: FAIL }), ["c"]);
  assert.notEqual(await lib.dayLen({ ...h1.deps, target: "worktree-x" }), 0);
  assert.match(h1.text(), /không đọc được lượt kiểm 4242/);
  assert.equal(h1.calls.filter((c) => c === RUNVIEW(4242)).length, lib.SO_LAN_DOC_LOI_TOI_DA + 1);
  assert.ok(!daDayMain(h1.calls));
  const h2 = dl(dayLenScript({ [RUNLIST(NEW)]: FAIL }), ["c"]);
  assert.notEqual(await lib.dayLen({ ...h2.deps, target: "worktree-x" }), 0);
  assert.match(h2.text(), /gh run list/);
  assert.equal(h2.calls.filter((c) => c === RUNLIST(NEW)).length, lib.SO_LAN_DOC_LOI_TOI_DA + 1);
  assert.ok(!daDayMain(h2.calls));
  const dangChay = viewOf({ status: "in_progress", conclusion: "" });
  const h3 = dl(dayLenScript({ [RUNVIEW(4242)]: [FAIL, FAIL, FAIL, dangChay, FAIL, FAIL, FAIL, viewOf()] }), ["c"]);
  assert.equal(await lib.dayLen({ ...h3.deps, target: "worktree-x" }), 0, "đếm lỗi LIỀN NHAU, không cộng dồn cả lượt");
});

test("day-len: GitHub không có lượt kiểm sau 5 phút / lượt chạy quá 45 phút → DỪNG (không treo mãi), không đẩy main", async () => {
  const h1 = dl(dayLenScript({ [RUNLIST(NEW)]: out("[]") }), ["c"]);
  assert.notEqual(await lib.dayLen({ ...h1.deps, target: "worktree-x" }), 0);
  assert.match(h1.text(), /chưa có lượt kiểm/);
  assert.ok(!daDayMain(h1.calls));
  const h2 = dl(dayLenScript({ [RUNVIEW(4242)]: viewOf({ status: "in_progress", conclusion: "" }) }), ["x"]);
  assert.notEqual(await lib.dayLen({ ...h2.deps, target: "worktree-x" }), 0);
  assert.match(h2.text(), /chưa xong/);
  assert.ok(!daDayMain(h2.calls));
});

test("day-len (Đ3.1): lượt kiểm đỏ → nêu TÊN bài đỏ (từ tệp gom), hỏi r/d/q", async () => {
  const h = dl(dayLenScript({ [RUNVIEW(4242)]: viewOf({ conclusion: "failure" }) }), ["x", "d"], { ketQua: { 4242: { ...TONG(), ok: false, baiDo: ["e2e catalog", "src/x.test.ts: ca giả"] }, 4100: TONG() } });
  assert.notEqual(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.match(h.text(), /✘ e2e catalog/);
  assert.match(h.text(), /✘ src\/x\.test\.ts: ca giả/);
  assert.match(h.questions[1] ?? "", /Chạy lại phần đỏ \(r/);
});

test("day-len (Đ3.1): đỏ mà không đọc được tệp gom → nêu tên PHẦN đỏ từ GitHub", async () => {
  const h = dl(dayLenScript({ [RUNVIEW(4242)]: viewOf({ conclusion: "failure" }, [{ name: "e2e phần 3", status: "completed", conclusion: "failure" }, { name: "Gom kết quả kiểm", status: "completed", conclusion: "failure" }]) }), ["x", "d"], { ketQua: {} });
  assert.notEqual(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.match(h.text(), /✘ phần e2e phần 3/);
});

test("day-len (Đ3.1): đỏ + cho qua có lý do → bản ghi ghi lý do, tên bài đỏ; vẫn hỏi c/k rồi mới đẩy main", async () => {
  const h = dl(dayLenScript({ [RUNVIEW(4242)]: viewOf({ conclusion: "failure" }) }), ["x", "q", "giá Sheet thật vừa đổi", "c"], { ketQua: { 4242: { ...TONG(), ok: false, baiDo: ["e2e catalog"] }, 4100: TONG() } });
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.ok(h.calls.includes(PUSH_MAIN));
  const b = h.daGhi[0]!.banGhi;
  assert.equal(b.ketQua, "do");
  assert.equal(b.choQua.lyDo, "giá Sheet thật vừa đổi");
  assert.deepEqual(b.choQua.baiDo, ["e2e catalog"]);
  assert.equal(b.xanhLuc, null);
  assert.equal(h.questions.at(-1), "Đẩy lên GitHub? (c/k) ");
  assert.match(h.text(), /chủ cho qua: giá Sheet thật vừa đổi/);
});

test("day-len (Đ3.1): đỏ + chạy lại phần đỏ (r) → gh run rerun --failed, chờ lượt chạy lại (attempt mới) xanh rồi đi tiếp như xanh thường", async () => {
  const h = dl(dayLenScript({ [RUNVIEW(4242)]: [viewOf({ conclusion: "failure" }), viewOf({ conclusion: "failure" }), viewOf({ attempt: 2 })], [RERUN(4242)]: OK }), ["x", "r", "c"]);
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.ok(h.calls.includes(RERUN(4242)));
  assert.equal(h.calls.filter((c) => c === RUNVIEW(4242)).length, 3, "lần đọc ngay sau rerun vẫn là lượt cũ (attempt 1) — phải chờ attempt 2");
  assert.equal(h.daGhi[0]!.banGhi.ketQua, "xanh");
  assert.equal(h.daGhi[0]!.banGhi.choQua, null);
});

// ─── ADR-0215 Đ2: chọn `c` ⇒ chủ rời máy được; lệnh tự chạy tới khi xong ───
function dlTuDong(script: KichBan, answers: string[] = ["c"], opts: { ketQua?: Record<number, any> } = {}) {
  const h = dl(script, answers, opts);
  const thongBao: [string, string][] = [];
  let giuThuc = 0;
  return { ...h, thongBao, demGiuThuc: () => giuThuc, deps: { ...h.deps, thongBao: (a: string, b: string) => void thongBao.push([a, b]), giuThuc: () => void giuThuc++ } };
}

test("day-len (ADR-0215 Đ2): chọn c + xanh → giữ máy thức, tự đẩy main, thông báo «ĐÃ đẩy»; không hỏi câu nào sau câu chọn", async () => {
  const h = dlTuDong(dayLenScript());
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.ok(h.calls.includes(PUSH_MAIN));
  assert.deepEqual(h.questions, [lib.CAU_CHON_DAY_LEN]);
  assert.equal(h.demGiuThuc(), 1, "giữ máy thức đúng một lần, ngay sau câu chọn");
  assert.equal(h.thongBao.length, 1);
  assert.match(h.thongBao[0]![0], /ĐÃ đẩy lên bản chính/);
  assert.match(h.text(), /Bạn có thể rời máy/);
  // Tóm tắt in TRƯỚC câu chọn (danh sách lần lưu, migration mới) — chủ thấy thứ sắp đẩy trước khi gõ c (kiểm độc lập T2).
  const iTomTat = h.lines.findIndex((l) => /SẮP ĐẨY LÊN GITHUB/.test(l));
  const iRoiMay = h.lines.findIndex((l) => /Bạn có thể rời máy/.test(l));
  assert.ok(iTomTat >= 0 && iTomTat < iRoiMay, "khối tóm tắt phải in trước câu chọn");
  assert.ok(h.lines.slice(iTomTat, iRoiMay).some((l) => /0023_auth_passkey\.sql/.test(l)), "migration mới nằm trong tóm tắt trước câu chọn");
});

test("day-len (ADR-0215 Đ2.1): chọn x → không giữ máy thức, không thông báo; vẫn hỏi c/k ở cuối như ADR-0179", async () => {
  const h = dlTuDong(dayLenScript(), ["x", "c"]);
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.deepEqual(h.questions, [lib.CAU_CHON_DAY_LEN, "Đẩy lên GitHub? (c/k) "]);
  assert.equal(h.demGiuThuc(), 0);
  assert.equal(h.thongBao.length, 0);
});

test("day-len (ADR-0215 Đ2.3): chọn c + đỏ → tự chạy lại phần đỏ đúng một lần; lần chạy lại xanh thì tự đẩy, bản ghi xanh, không cho qua", async () => {
  const h = dlTuDong(dayLenScript({ [RUNVIEW(4242)]: [viewOf({ conclusion: "failure" }), viewOf({ attempt: 2 })], [RERUN(4242)]: OK }));
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.equal(h.calls.filter((c) => c === RERUN(4242)).length, 1);
  assert.deepEqual(h.questions, [lib.CAU_CHON_DAY_LEN], "không hỏi r/d/q khi chủ đã chọn c");
  assert.equal(h.daGhi[0]!.banGhi.ketQua, "xanh");
  assert.equal(h.daGhi[0]!.banGhi.choQua, null);
});

test("day-len (ADR-0215 Đ2.3): chọn c + vẫn đỏ sau một lần chạy lại → dừng, thông báo «CHƯA đẩy», không chạy lại lần hai", async () => {
  const h = dlTuDong(dayLenScript({ [RUNVIEW(4242)]: [viewOf({ conclusion: "failure" }), viewOf({ conclusion: "failure", attempt: 2 })], [RERUN(4242)]: OK }));
  assert.notEqual(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.equal(h.calls.filter((c) => c === RERUN(4242)).length, 1);
  assert.ok(!daDayMain(h.calls));
  assert.equal(h.thongBao.length, 1);
  assert.match(h.thongBao[0]![0], /CHƯA đẩy/);
  assert.match(h.thongBao[0]![1], /vẫn ĐỎ/);
});

test("day-len (ADR-0215 Đ2.4): chọn c + lượt kiểm nhận được cũ hơn 24 giờ → không tự đẩy, thông báo; chọn x thì chỉ cảnh báo như cũ", async () => {
  const cu = { [RUNVIEW(4242)]: viewOf({ updatedAt: "2026-09-21T02:00:00Z" }) };
  const h = dlTuDong(dayLenScript(cu));
  assert.notEqual(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.ok(!daDayMain(h.calls));
  assert.match(h.text(), /cũ hơn 24 giờ — không tự đẩy/);
  assert.equal(h.thongBao.length, 1);
  const h2 = dlTuDong(dayLenScript(cu), ["x", "c"]);
  assert.equal(await lib.dayLen({ ...h2.deps, target: "worktree-x" }), 0);
  assert.match(h2.text(), /CẢNH BÁO:.*cũ hơn 24 giờ/);
});

test("day-len (ADR-0215 Đ2.1 + Đ2.4): chọn x, đổi quy trình kiểm (lý do hỏi trước) RỒI số liệu lạ sau kiểm → bản ghi giữ CẢ HAI lý do và cả hai danh sách", async () => {
  const h = dlTuDong(
    dayLenScript({ [CTRL_DIFF]: out("scripts/kiem-phan.mjs\n"), "git diff --stat origin/main main -- scripts/kiem-phan.mjs": out(" 1 file changed\n") }),
    ["chia lại phần", "x", "bớt bài trùng, chủ biết", "c"],
    { ketQua: { 4242: TONG({ soBai: 8000 }), 4100: TONG() } },
  );
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  const q = h.daGhi[0]!.banGhi.quyTrinh;
  assert.equal(q.lyDo, "chia lại phần; bớt bài trùng, chủ biết");
  assert.ok(q.doi.some((x: string) => /kiem-phan\.mjs/.test(x)), "giữ tệp điều khiển đổi (hỏi trước)");
  assert.ok(q.doi.some((x: string) => /số bài kiểm giảm/.test(x)), "giữ số liệu lạ (biết sau)");
});

test("day-len (ADR-0215 Đ2.4): chọn c mà tải tệp gom LỖI (ném lỗi) → không sập lặng lẽ: dừng, thông báo, không đẩy", async () => {
  const k = khoGia({}, {});
  k.kho.taiKetQua = async () => {
    throw new Error("mất mạng giả");
  };
  const h = harness(dayLenScript(), ["c"], true, k.kho);
  const d = dongHoGia();
  const tb: string[] = [];
  assert.notEqual(await lib.dayLen({ ...h.deps, now: d.now, sleep: d.sleep, thongBao: (a: string) => void tb.push(a), target: "worktree-x" }), 0);
  assert.ok(!daDayMain(h.calls));
  assert.match(h.text(), /không đọc được số tệp/);
  assert.equal(tb.length, 1);
});

test("day-len (ADR-0215 Đ2.1): đổi tệp luật → lý do hỏi TRƯỚC câu chọn và trước lần đẩy phụ", async () => {
  const h = dlTuDong(dayLenScript({ [LUAT_DIFF]: out("CLAUDE.md\n"), "git diff --stat origin/main main -- CLAUDE.md": out(" CLAUDE.md | 2 +-\n") }), ["sửa luật vì chủ yêu cầu", "c"]);
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.match(h.questions[0]!, /LÝ DO đổi tệp luật/);
  assert.equal(h.questions[1], lib.CAU_CHON_DAY_LEN);
  assert.equal(h.questions.length, 2);
  assert.ok(h.calls.indexOf("git diff --stat origin/main main -- CLAUDE.md") < h.calls.indexOf(PUSH_CHO));
  assert.deepEqual(h.daGhi[0]!.banGhi.luat, { doi: ["CLAUDE.md"], lyDo: "sửa luật vì chủ yêu cầu" });
});

test("day-len (Đ2.3 + Đ3.2): tệp điều khiển việc kiểm đổi (dù lượt kiểm XANH) → in tệp + khác biệt, đòi lý do, bản ghi ghi 'đổi quy trình kiểm'", async () => {
  const h = dl(dayLenScript({ [CTRL_DIFF]: out(".github/workflows/kiem.yml\nscripts/kiem-phan.mjs\n"), "git diff --stat origin/main main -- .github/workflows/kiem.yml scripts/kiem-phan.mjs": out(" 2 files changed\n") }), ["bỏ phần e2e số 6 vì gộp", "c"]);
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  const t = h.text();
  assert.match(t, /ĐỔI QUY TRÌNH KIỂM/);
  assert.match(t, /\.github\/workflows\/kiem\.yml/);
  assert.match(t, /2 files changed/);
  const b = h.daGhi[0]!.banGhi;
  assert.equal(b.ketQua, "xanh");
  assert.equal(b.quyTrinh.lyDo, "bỏ phần e2e số 6 vì gộp");
  assert.ok(b.quyTrinh.doi.some((x: string) => /kiem\.yml/.test(x)));
});

test("day-len (2.1): TEP_LUAT phủ đủ tệp luật của kế hoạch; tách khỏi TEP_DIEU_KHIEN (nghĩa khác: đổi quy trình kiểm)", () => {
  for (const t of ["CLAUDE.md", "src/CLAUDE.md", "web/CLAUDE.md", "src/modules/*/CLAUDE.md", ".claude", "playbook", "docs/adr"]) assert.ok(lib.TEP_LUAT.includes(t), t);
  for (const t of lib.TEP_LUAT) assert.ok(!TEP_DIEU_KHIEN.includes(t), `${t} không được nằm cả ở TEP_DIEU_KHIEN`);
});

test("day-len (2.1): tệp luật đổi (lượt kiểm XANH) → khối «TỆP LUẬT ĐÃ ĐỔI» liệt kê từng tệp + khác biệt, đòi lý do, bản ghi ghi luat = { doi, lyDo }", async () => {
  const h = dl(dayLenScript({ [LUAT_DIFF]: out(".claude/settings.json\nCLAUDE.md\ndocs/adr/0200-x.md\n"), [ADR_XOA]: out(""), "git diff --stat origin/main main -- .claude/settings.json CLAUDE.md": out(" 2 files changed\n") }), ["bỏ hộp hỏi vì đã có khối này", "c"]);
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  const t = h.text();
  assert.match(t, /TỆP LUẬT ĐÃ ĐỔI/);
  assert.doesNotMatch(t, /ĐỔI QUY TRÌNH KIỂM/, "tệp luật không phải đổi quy trình kiểm");
  for (const f of [".claude/settings.json", "CLAUDE.md"]) assert.ok(t.includes(`• ${f}`), f);
  assert.ok(!t.includes("• docs/adr/0200-x.md"), "ADR-0260: ADR thêm / sửa không nằm trong khối đòi lý do");
  assert.match(t, /Chỉ liệt kê, không hỏi lý do[^\n]*docs\/adr\/0200-x\.md/);
  assert.match(t, /2 files changed/);
  assert.match(t, /Tệp luật đã đổi — lý do: bỏ hộp hỏi vì đã có khối này/);
  assert.equal(h.questions.length, 2);
  assert.match(h.questions[0]!, /LÝ DO đổi tệp luật/);
  const b = h.daGhi[0]!.banGhi;
  assert.deepEqual(b.luat, { doi: [".claude/settings.json", "CLAUDE.md"], lyDo: "bỏ hộp hỏi vì đã có khối này" });
  assert.deepEqual(b.lietKe, { kiem: [], luat: ["docs/adr/0200-x.md"] });
  assert.equal(b.quyTrinh, null);
});

test("day-len (ADR-0260): chỉ thêm / sửa ADR và mục lục → KHÔNG hỏi lý do, chỉ một câu chọn; tóm tắt liệt kê tên tệp; bản ghi luat: null", async () => {
  const h = dl(dayLenScript({ [LUAT_DIFF]: out("docs/adr/ADR-0300-x.md\ndocs/adr/README.md\n"), [ADR_XOA]: out("") }), ["c"]);
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.deepEqual(h.questions, [lib.CAU_CHON_DAY_LEN]);
  const t = h.text();
  assert.doesNotMatch(t, /TỆP LUẬT ĐÃ ĐỔI/);
  assert.match(t, /Chỉ liệt kê, không hỏi lý do[^\n]*docs\/adr\/ADR-0300-x\.md[^\n]*docs\/adr\/README\.md/);
  assert.ok(h.calls.indexOf(ADR_XOA) < h.calls.indexOf(PUSH_CHO), "kiểm ADR bị xoá TRƯỚC lần đẩy phụ");
  const b = h.daGhi[0]!.banGhi;
  assert.equal(b.luat, null);
  assert.deepEqual(b.lietKe, { kiem: [], luat: ["docs/adr/ADR-0300-x.md", "docs/adr/README.md"] });
});

test("day-len (ADR-0260): XOÁ một ADR → vẫn là đổi tệp luật, đòi lý do; không gõ thì dừng, không đẩy gì", async () => {
  const over = { [LUAT_DIFF]: out("docs/adr/ADR-0100-cu.md\ndocs/adr/README.md\n"), [ADR_XOA]: out("docs/adr/ADR-0100-cu.md\n"), "git diff --stat origin/main main -- docs/adr/ADR-0100-cu.md": out(" 1 file changed\n") };
  const h = dl(dayLenScript(over), ["gộp vào ADR-0300 theo lời chủ", "c"]);
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.match(h.questions[0]!, /LÝ DO đổi tệp luật/);
  assert.deepEqual(h.daGhi[0]!.banGhi.luat, { doi: ["docs/adr/ADR-0100-cu.md"], lyDo: "gộp vào ADR-0300 theo lời chủ" });
  assert.deepEqual(h.daGhi[0]!.banGhi.lietKe, { kiem: [], luat: ["docs/adr/README.md"] });
  const h2 = dl(dayLenScript(over), [""]);
  assert.notEqual(await lib.dayLen({ ...h2.deps, target: "worktree-x" }), 0);
  assert.ok(!h2.calls.includes(PUSH_CHO) && !daDayMain(h2.calls));
});

test("day-len (ADR-0260): không đọc được ADR nào bị xoá (lệnh lỗi) → dừng, không đẩy gì", async () => {
  const h = dl(dayLenScript({ [LUAT_DIFF]: out("docs/adr/README.md\n"), [ADR_XOA]: FAIL }), ["c"]);
  assert.notEqual(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.match(h.text(), /không so được các tệp luật/);
  assert.ok(!h.calls.includes(PUSH_CHO) && !daDayMain(h.calls));
});

test("day-len (ADR-0260): tệp kiểm lớn lên theo tính năng (câu kiểm dữ liệu chỉ THÊM, danh sách kịch bản, bảng giây) → KHÔNG hỏi lý do, chỉ liệt kê", async () => {
  const doi = "scripts/audit-checks.mjs\nscripts/thoi-gian-test.json\ntests/e2e/danh-sach.mjs\ntests/e2e/thoi-gian.json\nscripts/giao-dien/thoi-gian-khung.json\n";
  const g = cauKiemGia([...AUDIT_CU, "R-C-3|fail"]);
  const h = dl(dayLenScript({ [CTRL_DIFF]: out(doi) }), ["c"]);
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x", docCauKiem: g.docCauKiem }), 0);
  assert.deepEqual(g.hoi.sort(), ["main", "origin/main"], "đọc câu kiểm của ĐÚNG hai mốc đem so");
  assert.deepEqual(h.questions, [lib.CAU_CHON_DAY_LEN]);
  const t = h.text();
  assert.doesNotMatch(t, /ĐỔI QUY TRÌNH KIỂM/);
  assert.match(t, /Chỉ liệt kê, không hỏi lý do[^\n]*scripts\/audit-checks\.mjs/);
  const b = h.daGhi[0]!.banGhi;
  assert.equal(b.quyTrinh, null);
  assert.deepEqual(b.lietKe.kiem, doi.trim().split("\n"));
});

test("day-len (ADR-0260): tệp câu kiểm dữ liệu KHÔNG đổi → không đọc câu kiểm (không tốn thời gian mỗi lần nhập)", async () => {
  const g = cauKiemGia(AUDIT_CU);
  const h = dl(dayLenScript({ [CTRL_DIFF]: out("tests/e2e/danh-sach.mjs\n") }), ["c"]);
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x", docCauKiem: g.docCauKiem }), 0);
  assert.deepEqual(g.hoi, []);
});

test("day-len (ADR-0260): BỎ một câu kiểm dữ liệu, đổi mức của nó, hay bớt một bản của mã trùng → vẫn «ĐỔI QUY TRÌNH KIỂM», nêu mã câu, đòi lý do (cả chọn c lẫn x)", async () => {
  const TRUNG = ["R-A-1|fail", "R-A-1|fail", "R-B-2|warn"];
  for (const [cu, moi] of [
    [AUDIT_CU, ["R-B-2|warn"]],
    [AUDIT_CU, ["R-A-1|warn", "R-B-2|warn"]],
    [TRUNG, AUDIT_CU],
  ] as const) {
    const over = { [CTRL_DIFF]: out("scripts/audit-checks.mjs\n"), "git diff --stat origin/main main -- scripts/audit-checks.mjs": out(" 1 file changed\n") };
    for (const chon of ["c", "x"]) {
      const h = dl(dayLenScript(over), ["câu này trùng với R-B-2", chon, "c"]);
      assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x", docCauKiem: cauKiemGia([...moi], [...cu]).docCauKiem }), 0);
      assert.match(h.text(), /ĐỔI QUY TRÌNH KIỂM/);
      assert.match(h.questions[0]!, /LÝ DO đổi quy trình kiểm/);
      const b = h.daGhi[0]!.banGhi;
      assert.ok(b.quyTrinh.doi.some((x: string) => /R-A-1/.test(x)), JSON.stringify(b.quyTrinh.doi));
      assert.equal(b.quyTrinh.lyDo, "câu này trùng với R-B-2");
    }
    const h2 = dl(dayLenScript(over), [""]);
    assert.notEqual(await lib.dayLen({ ...h2.deps, target: "worktree-x", docCauKiem: cauKiemGia([...moi], [...cu]).docCauKiem }), 0);
    assert.ok(!h2.calls.includes(PUSH_CHO) && !daDayMain(h2.calls));
  }
});

test("day-len (ADR-0260): không đọc được câu kiểm dữ liệu của một bên → dừng, không đẩy gì", async () => {
  for (const g of [cauKiemGia(null), cauKiemGia(AUDIT_CU, null)]) {
    const h = dl(dayLenScript({ [CTRL_DIFF]: out("scripts/audit-checks.mjs\n") }), ["c"]);
    assert.notEqual(await lib.dayLen({ ...h.deps, target: "worktree-x", docCauKiem: g.docCauKiem }), 0);
    assert.match(h.text(), /không so được các tệp điều khiển việc kiểm/);
    assert.ok(!h.calls.includes(PUSH_CHO) && !daDayMain(h.calls));
  }
});

test("day-len (ADR-0260): tệp bộ máy kiểm đổi CÙNG tệp chỉ liệt kê → chỉ hỏi về bộ máy kiểm; bản ghi tách hai nhóm", async () => {
  const h = dl(dayLenScript({ [CTRL_DIFF]: out("scripts/thoi-gian-test.json\ntests/e2e/run.mjs\n"), "git diff --stat origin/main main -- tests/e2e/run.mjs": out(" 1 file changed\n") }), ["chép D1 cho phần sau", "c"]);
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  const b = h.daGhi[0]!.banGhi;
  assert.deepEqual(b.quyTrinh.doi, ["tệp điều khiển việc kiểm đổi: tests/e2e/run.mjs"]);
  assert.deepEqual(b.lietKe, { kiem: ["scripts/thoi-gian-test.json"], luat: [] });
});

test("ADR-0260: danh sách «chỉ liệt kê» là tập ĐÓNG — đúng năm tệp kiểm và đúng thư mục ADR; thêm tệp vào đây là nới, phải qua ADR", async () => {
  const kp = (await import(new URL("../scripts/kiem-phan.mjs", import.meta.url).href)) as { TEP_KIEM_CHI_LIET_KE: string[] };
  assert.deepEqual([...kp.TEP_KIEM_CHI_LIET_KE].sort(), ["scripts/audit-checks.mjs", "scripts/giao-dien/thoi-gian-khung.json", "scripts/thoi-gian-test.json", "tests/e2e/danh-sach.mjs", "tests/e2e/thoi-gian.json"]);
  for (const t of kp.TEP_KIEM_CHI_LIET_KE) assert.ok(TEP_DIEU_KHIEN.includes(t), `${t} vẫn phải nằm trong TEP_DIEU_KHIEN (vẫn được so, vẫn được liệt kê)`);
  assert.deepEqual(lib.TEP_LUAT_CHI_LIET_KE, ["docs/adr"]);
});

test("cauKiemGiam (ADR-0260): so từng cặp mã + mức theo số lần; thêm câu ⇒ rỗng; bỏ câu, đổi mức, bớt một bản của mã trùng ⇒ nêu mã", () => {
  const a = ["R-1|fail", "R-1|fail", "R-2|warn"];
  assert.deepEqual(lib.cauKiemGiam(a, a), []);
  assert.deepEqual(lib.cauKiemGiam(a, [...a, "R-3|fail"]), []);
  assert.match(lib.cauKiemGiam(a, a.slice(1)).join(), /R-1/);
  assert.match(lib.cauKiemGiam(a, ["R-1|fail", "R-1|fail", "R-2|fail"]).join(), /R-2 \(mức cũ warn\)/);
  assert.equal(lib.cauKiemGiam(a, []).length, 2);
  assert.deepEqual(lib.cauKiemGiam([], a), []);
});

test("docCauKiemThat (ADR-0260): nạp tệp câu kiểm THẬT ở một mốc git → đủ MỌI phần tử của CHECKS, kể cả câu sinh bằng vòng lặp; mốc không có ⇒ null", async () => {
  // Sổ vàng: bản đang lưu ở HEAD. Tệp đang sửa dở ở máy có thể khác HEAD, nên so với bản lấy từ `git show`, không so với tệp trên đĩa.
  const ds = await lib.docCauKiemThat("HEAD");
  assert.ok(Array.isArray(ds), "đọc được câu kiểm ở HEAD");
  const chu = execFileSync("git", ["show", "HEAD:scripts/audit-checks.mjs"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const theoChu = chu.split(/\bcode:\s*"/).length - 1;
  assert.ok(ds!.length > theoChu, `nạp thật (${ds!.length}) phải nhiều hơn đếm theo chữ (${theoChu}): câu R-TIEN-1 sinh bằng vòng lặp theo từng bảng`);
  assert.ok(ds!.filter((x) => x.startsWith("R-TIEN-1|")).length > 1, "R-TIEN-1 có nhiều câu (mỗi bảng một câu)");
  assert.ok(ds!.every((x) => /^[^|]+\|[a-z-]+$/.test(x)), "mỗi phần tử là «mã|mức»");
  assert.equal(await lib.docCauKiemThat("moc-khong-co-that-0260"), null);
});

test("day-len (2.1): đổi CẢ tệp điều khiển kiểm LẪN tệp luật → hai khối, hỏi HAI lý do riêng, ghi riêng", async () => {
  const h = dl(
    dayLenScript({
      [CTRL_DIFF]: out("scripts/release-lib.mjs\n"),
      "git diff --stat origin/main main -- scripts/release-lib.mjs": out(" 1 file changed\n"),
      [LUAT_DIFF]: out(".claude/hooks/cong-xanh.mjs\n"),
      "git diff --stat origin/main main -- .claude/hooks/cong-xanh.mjs": out(" 1 file changed\n"),
    }),
    ["thêm khối tệp luật cho day-len", "cổng xanh bản nhẹ", "c"],
  );
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.equal(h.questions.length, 3);
  assert.match(h.questions[0]!, /LÝ DO đổi quy trình kiểm/);
  assert.match(h.questions[1]!, /LÝ DO đổi tệp luật/);
  const b = h.daGhi[0]!.banGhi;
  assert.equal(b.quyTrinh.lyDo, "thêm khối tệp luật cho day-len");
  assert.deepEqual(b.luat, { doi: [".claude/hooks/cong-xanh.mjs"], lyDo: "cổng xanh bản nhẹ" });
});

test("day-len (Đ2.3): package.json đổi lệnh test → đổi quy trình; đổi danh sách trang build:web → KHÔNG phải đổi quy trình", async () => {
  const pk = JSON.parse(PKG);
  const doiTest = JSON.stringify({ ...pk, scripts: { ...pk.scripts, test: "node --test src/a.test.ts" } });
  const h1 = dl(dayLenScript({ "git show main:package.json": out(doiTest), "git diff --stat origin/main main -- package.json": out(" package.json | 2 +-\n") }), ["bớt bài cho nhanh, chủ biết", "c"]);
  assert.equal(await lib.dayLen({ ...h1.deps, target: "worktree-x" }), 0);
  assert.ok(h1.daGhi[0]!.banGhi.quyTrinh.doi.some((x: string) => /package\.json \(scripts\.test\)/.test(x)));
  const doiBuild = JSON.stringify({ ...pk, scripts: { ...pk.scripts, "build:web": "esbuild a b" } });
  const h2 = dl(dayLenScript({ "git show main:package.json": out(doiBuild) }), ["c"]);
  assert.equal(await lib.dayLen({ ...h2.deps, target: "worktree-x" }), 0);
  assert.equal(h2.daGhi[0]!.banGhi.quyTrinh, null);
});

test("day-len (Đ2.3): số tệp / bài / kịch bản giảm, số bài bỏ qua tăng, hay origin/main KHÔNG có lượt kiểm để so (lần đầu) → đòi lý do", async () => {
  const ca: [string, Record<number, any>, Record<string, RunResult>, RegExp][] = [
    ["số bài giảm", { 4242: TONG({ soBai: 8000 }), 4100: TONG() }, {}, /số bài kiểm giảm: 8033 → 8000/],
    ["số tệp giảm", { 4242: TONG({ soTep: 832 }), 4100: TONG() }, {}, /số tệp kiểm giảm/],
    ["số kịch bản giảm", { 4242: TONG({ soKichBan: 78 }), 4100: TONG() }, {}, /số kịch bản e2e giảm/],
    ["bỏ qua tăng", { 4242: TONG({ soBoQua: 3 }), 4100: TONG() }, {}, /bỏ qua \(skip\/todo\) tăng: 2 → 3/],
    ["không có lượt của origin/main", { 4242: TONG() }, { [RUNLIST(GOC)]: out("[]") }, /không có lượt kiểm của origin\/main/],
    ["không tải được tệp gom của lượt này", { 4100: TONG() }, {}, /không đọc được số tệp/],
  ];
  for (const [ten, ketQua, over, re] of ca) {
    const h = dl(dayLenScript(over), ["x", ""], { ketQua });
    assert.notEqual(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0, `${ten}: không lý do ⇒ dừng`);
    assert.match(h.text(), re, ten);
    assert.ok(!daDayMain(h.calls), ten);
    const h2 = dl(dayLenScript(over), ["x", "chủ đã biết và đồng ý", "c"], { ketQua });
    assert.equal(await lib.dayLen({ ...h2.deps, target: "worktree-x" }), 0, `${ten}: có lý do ⇒ đi tiếp`);
    assert.equal(h2.daGhi[0]!.banGhi.quyTrinh.lyDo, "chủ đã biết và đồng ý");
    // ADR-0215 Đ2.4: chọn c ⇒ điều chỉ biết sau khi kiểm thì KHÔNG tự đẩy, không hỏi lý do, có thông báo.
    const h3 = dlTuDong(dayLenScript(over), ["c"], { ketQua });
    assert.notEqual(await lib.dayLen({ ...h3.deps, target: "worktree-x" }), 0, `${ten}: chọn c ⇒ dừng`);
    assert.match(h3.text(), re, ten);
    assert.ok(!daDayMain(h3.calls), ten);
    assert.deepEqual(h3.questions, [lib.CAU_CHON_DAY_LEN], `${ten}: chọn c thì không hỏi lý do`);
    assert.equal(h3.thongBao.length, 1, ten);
  }
});

test("day-len: số liệu tăng / bằng (thêm bài) → xanh thường, không hỏi lý do", async () => {
  const h = dl(dayLenScript(), ["c"], { ketQua: { 4242: TONG({ soBai: 8040, soTep: 834 }), 4100: TONG() } });
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.deepEqual(h.questions, [lib.CAU_CHON_DAY_LEN]);
});

test("day-len: ghi bản ghi kết luận lỗi → KHÔNG đẩy main (trien-khai sẽ thiếu bản ghi)", async () => {
  const k = khoGia({}, { 4242: TONG(), 4100: TONG() });
  k.kho.ghiBanGhi = async () => {
    throw new Error("đĩa đầy");
  };
  const h = harness(dayLenScript(), ["c"], true, k.kho);
  const d = dongHoGia();
  assert.notEqual(await lib.dayLen({ ...h.deps, now: d.now, sleep: d.sleep, target: "worktree-x" }), 0);
  assert.ok(!daDayMain(h.calls));
  assert.match(h.text(), /không ghi được bản ghi kết luận kiểm \(đĩa đầy\)/);
});

test("day-len: thời gian từng chặng KHÔNG tính lúc chờ chủ trả lời (Đ1.1)", async () => {
  const k = khoGia({}, { 4242: TONG(), 4100: TONG() });
  const d = dongHoGia();
  const h = harness(dayLenScript({ [RUNVIEW(4242)]: [viewOf({ status: "in_progress", conclusion: "" }), viewOf()] }), [], true, k.kho);
  h.deps.ask = async () => {
    d.tien(30 * 60e3); // chủ suy nghĩ 30 phút ở câu c/k
    return "c";
  };
  assert.equal(await lib.dayLen({ ...h.deps, now: d.now, sleep: d.sleep, target: "worktree-x" }), 0);
  const b = k.daGhi[0]!.banGhi;
  assert.equal(b.giayDayLen, 5, "chỉ 5 giây chờ GitHub (một nhịp hỏi, 25/11/2026); 30 phút suy nghĩ không tính");
  assert.ok(b.chang.some((c: any) => c.ten === "chờ GitHub kiểm" && c.giay === 5));
});

// ─── Sự cố 2026-11-21, 12:17–12:23: hai lệnh nhập chạy chồng nhau ───
// Chủ chạy lệnh A (một lần lưu tài liệu, mã X); 35 giây sau chạy lệnh B cho nhánh đã gộp sẵn `main` trên máy (đỉnh Y, chứa X). B nối thẳng `main` trên máy lên Y khi A
// còn chờ GitHub kiểm X. A xanh trước và chạy `git push origin main` — đẩy theo TÊN — nên GitHub nhận Y: 16 lần lưu của B lên bản chính khi lượt kiểm của chính chúng
// chưa xong (rồi kết thúc ĐỎ). Luật đã duyệt (ADR-0179 Đ2.1) là «kiểm xong mới đẩy `main`»: lệnh chỉ được đẩy ĐÚNG mã nó đã kiểm.

/**
 * Kho git GIẢ có trạng thái cho các ca «`main` trên máy đổi trong lúc chờ kiểm». Lịch sử là MỘT đường thẳng GOC → OLD → NEW → CUA_LENH_KHAC (mã sau chứa mã trước).
 * `mainMay` = `main` trên máy; `githubMain` = `main` trên GitHub (cũng là `origin/main` ở máy: lần đẩy nào thành công cũng cập nhật nó). Đẩy theo TÊN thì GitHub
 * nhận thứ `main` trên máy đang trỏ tới; đẩy theo MÃ thì nhận đúng mã đó; đẩy LÙI (GitHub đang ở mã sau) bị từ chối như git thật khi không `--force`.
 */
function khoHaiLenh() {
  const DUONG = [GOC, OLD, NEW, CUA_LENH_KHAC];
  /** `con` có chứa `cha` không (cha là tổ tiên của con, hoặc chính nó). */
  const chua = (con: string, cha: string) => DUONG.indexOf(cha) >= 0 && DUONG.indexOf(cha) <= DUONG.indexOf(con);
  const s = { mainMay: OLD, githubMain: GOC };
  const day = (ma: string): RunResult => (chua(ma, s.githubMain) ? ((s.githubMain = ma), OK) : { code: 1, stdout: "", stderr: " ! [rejected] (non-fast-forward)" });
  const laToTien = (cha: string, con: string) => () => (chua(con === "main" ? s.mainMay : con === "origin/main" ? s.githubMain : con, cha) ? OK : FAIL);
  const script: KichBan = {
    "git rev-parse main": () => out(`${s.mainMay}\n`),
    "git merge --ff-only worktree-x": () => ((s.mainMay = NEW), OK),
    "git push origin main": () => day(s.mainMay),
    [PUSH_MAIN]: () => day(NEW),
    [`git merge-base --is-ancestor ${NEW} main`]: laToTien(NEW, "main"),
    [`git merge-base --is-ancestor ${NEW} ${OLD}`]: laToTien(NEW, OLD),
    [`git merge-base --is-ancestor ${NEW} ${CUA_LENH_KHAC}`]: laToTien(NEW, CUA_LENH_KHAC),
    [`git merge-base --is-ancestor ${NEW} origin/main`]: laToTien(NEW, "origin/main"),
  };
  return { s, script };
}

test("day-len (sự cố 21/11): lệnh nhập KHÁC nối `main` trên máy lên mã khác trong lúc chờ kiểm → GitHub chỉ nhận ĐÚNG mã đã kiểm, không nhận phần của lệnh kia", async () => {
  for (const chon of [["c"], ["x", "c"]]) {
    const k = khoHaiLenh();
    // Lệnh nhập thứ hai gộp tiến thẳng vào `main` trên máy đúng lúc lệnh này đang chờ GitHub kiểm.
    const h = dlTuDong(dayLenScript({ ...k.script, [RUNVIEW(4242)]: () => ((k.s.mainMay = CUA_LENH_KHAC), viewOf()) }), [...chon]);
    assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0, chon.join());
    assert.equal(k.s.githubMain, NEW, "`main` trên GitHub chỉ được nhận đúng mã đã có lượt kiểm, không nhận phần chưa kiểm của lệnh nhập khác");
    assert.equal(k.s.mainMay, CUA_LENH_KHAC, "lệnh không đụng `main` trên máy: phần của lệnh kia còn nguyên, chờ lệnh của nó");
    assert.deepEqual(h.calls.filter(laDayMain), [PUSH_MAIN], "đẩy `main` đúng một lần, theo mã — không theo tên");
    assert.deepEqual(h.daGhi.map((x) => x.sha), [NEW], "bản ghi kết luận ghi cho đúng mã đã kiểm");
    assert.match(h.text(), /Đã đẩy\. GitHub \(origin\/main\) giờ là: /, "dòng báo xong giữ nguyên");
    // Lời thường cho chủ: `main` trên máy còn phần của lệnh nhập khác, phần đó chờ lệnh của nó; chưa triển khai được.
    assert.match(h.text(), /một lệnh `npm run day-len` khác đã nhập thêm/);
    assert.match(h.text(), /CHỈ đẩy đúng bản đã kiểm bbbbbbbb/);
    assert.match(h.text(), /CHƯA lên GitHub/);
    assert.match(h.text(), /`npm run trien-khai` sẽ từ chối/);
    assert.ok(!h.text().includes("git reset"), "đường thành công không in lệnh quay về");
    if (chon[0] === "c") assert.match(h.thongBao.at(-1)![0], /ĐÃ đẩy lên bản chính/);
  }
});

test("day-len (sự cố 21/11): `main` trên máy bị quay về chỗ khác trong lúc chờ (không còn chứa mã đã kiểm) → DỪNG, không đẩy gì lên `main`, không ghi bản ghi", async () => {
  const k = khoHaiLenh();
  // Ai đó chạy `git reset --hard <mã cũ>` (vd dòng quay về của một lệnh nhập khác) đúng lúc lệnh này đang chờ GitHub kiểm.
  const h = dlTuDong(dayLenScript({ ...k.script, [RUNVIEW(4242)]: () => ((k.s.mainMay = OLD), viewOf()) }));
  assert.notEqual(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.equal(k.s.githubMain, GOC, "`main` trên GitHub không đổi");
  assert.ok(!daDayMain(h.calls));
  assert.equal(h.daGhi.length, 0, "không ghi bản ghi kết luận khi không đẩy");
  assert.match(h.text(), /`main` trên máy không còn chứa bản đã kiểm bbbbbbbb \(đang ở aaaaaaaa\)/);
  assert.match(h.text(), /chạy lại `npm run day-len -- worktree-x`/);
  assert.equal(h.thongBao.length, 1);
  assert.match(h.thongBao[0]![0], /CHƯA đẩy/);
  assert.ok(!h.text().includes("git reset"), "`main` đã bị đổi rồi: không in lệnh quay về nữa");
});

test("day-len (sự cố 21/11): lệnh nhập chạy SAU đã đẩy trước, GitHub đã có mã đã kiểm (kèm phần của lệnh kia) → không đẩy lại, thoát 0, nói rõ", async () => {
  const k = khoHaiLenh();
  // Lệnh nhập thứ hai gộp thêm vào `main` trên máy, lượt kiểm của NÓ xanh trước và nó đẩy mã của nó (chứa cả mã của lệnh này) lên GitHub.
  const h = dlTuDong(dayLenScript({ ...k.script, [RUNVIEW(4242)]: () => ((k.s.mainMay = CUA_LENH_KHAC), (k.s.githubMain = CUA_LENH_KHAC), viewOf()) }));
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.equal(k.s.githubMain, CUA_LENH_KHAC, "`main` trên GitHub giữ nguyên (đã chứa mã đã kiểm của lệnh này)");
  assert.ok(!daDayMain(h.calls), "không đẩy lại: đẩy mã cũ hơn lên GitHub bị từ chối, lệnh sẽ báo lỗi oan");
  assert.equal(h.daGhi.length, 0, "không đẩy thì không ghi bản ghi (bản ghi của đỉnh `main` do lệnh kia ghi)");
  assert.match(h.text(), /Bản đã kiểm bbbbbbbb đã nằm trong `main` trên GitHub/);
  assert.doesNotMatch(h.text(), /DỪNG/);
  assert.equal(h.thongBao.length, 1);
  assert.match(h.thongBao[0]![0], /ĐÃ có trên bản chính/);
});

test("bộ kiểm: phép nhận «đẩy main» bắt mọi kiểu viết lệnh đẩy (theo tên, theo mã, có ép), không bắt lần đẩy phụ lên nhánh chờ kiểm", () => {
  for (const c of ["git push origin main", PUSH_MAIN, "git push origin HEAD:main", "git push", `git push origin +${NEW}:refs/heads/main`, "git push --force origin main"]) assert.ok(laDayMain(c), c);
  for (const c of [PUSH_CHO, "git log -1 --oneline --no-decorate origin/main", "git fetch origin", "gh auth status"]) assert.ok(!laDayMain(c), c);
  assert.throws(() => assertNothingDangerous([PUSH_MAIN]), /lệnh nguy hiểm/);
  assert.throws(() => assertNothingDangerous(["git push origin main"]), /lệnh nguy hiểm/);
  assert.doesNotThrow(() => assertNothingDangerous([PUSH_CHO, DOC_LAI_MAIN]));
});

test("day-len (dọn nhánh 5/12/2026): GitHub nhận `main` xong mới dọn nhánh chờ kiểm — xoá nhánh đã nằm trong bản vừa đẩy, giữ nhánh của chính bản đó và nhánh lệnh nhập khác còn chờ", async () => {
  const CU = "1".repeat(40);
  const DANG_CHO = "3".repeat(40);
  const XOA_CU = `git push origin :refs/heads/cho-kiem/${CU}`;
  const script = dayLenScript({
    [LS_CHO]: out(`${NEW}\trefs/heads/cho-kiem/${NEW}\n${CU}\trefs/heads/cho-kiem/${CU}\n${DANG_CHO}\trefs/heads/cho-kiem/${DANG_CHO}\n`),
    [`git merge-base --is-ancestor ${CU} ${NEW}`]: OK,
    [`git merge-base --is-ancestor ${DANG_CHO} ${NEW}`]: FAIL,
    [XOA_CU]: OK,
  });
  for (const chon of [["c"], ["x", "c"]]) {
    const h = dl({ ...script }, [...chon]);
    assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0, chon.join());
    assert.deepEqual(h.calls.slice(h.calls.indexOf(PUSH_MAIN)), [PUSH_MAIN, "git log -1 --oneline --no-decorate origin/main", LS_CHO, `git merge-base --is-ancestor ${CU} ${NEW}`, `git merge-base --is-ancestor ${DANG_CHO} ${NEW}`, XOA_CU]);
    assert.deepEqual(h.calls.filter(laDayMain), [PUSH_MAIN], "lệnh xoá nhánh chờ kiểm không phải lần đẩy `main`");
    assert.ok(!h.calls.some((c) => /:refs\/heads\/main\b/.test(c) && c !== PUSH_MAIN), "không bao giờ xoá `main`");
    assert.match(h.text(), /Đã xoá 1 nhánh chờ kiểm cũ trên GitHub/);
    assert.equal(h.daGhi.length, 1, "bản ghi kết luận vẫn ghi đúng một lần");
  }
});

test("day-len (dọn nhánh): dọn lỗi KHÔNG đổi kết quả lệnh nhập (main đã lên) — vẫn thoát 0, chỉ một dòng cảnh báo; không đẩy main thì không dọn", async () => {
  const h = dlTuDong(dayLenScript({ [LS_CHO]: FAIL }));
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.match(h.text(), /Chưa dọn được nhánh chờ kiểm cũ trên GitHub/);
  assert.equal(h.lines.filter((l) => /Chưa dọn được/.test(l)).length, 1);
  assert.match(h.thongBao.at(-1)![0], /ĐÃ đẩy lên bản chính/, "thông báo «ĐÃ đẩy» không bị việc dọn chặn");
  // Đẩy `main` lỗi (trả lời x rồi c) / lượt kiểm đỏ rồi chọn dừng (x rồi d) ⇒ không đọc danh sách nhánh, không xoá gì.
  for (const [over, tl] of [
    [{ [PUSH_MAIN]: FAIL }, ["x", "c"]],
    [{ [RUNVIEW(4242)]: viewOf({ conclusion: "failure" }) }, ["x", "d"]],
  ] as [KichBan, string[]][]) {
    const h2 = dl(dayLenScript(over), tl);
    assert.notEqual(await lib.dayLen({ ...h2.deps, target: "worktree-x" }), 0, tl.join());
    assert.ok(!h2.calls.includes(LS_CHO), "chưa đẩy được `main` thì không dọn");
  }
});

// ─────────────────────────── trien-khai ───────────────────────────

const WHOAMI = "CI=1 npx wrangler whoami";
const WHOAMI_OK = out("👋 You are logged in with an OAuth Token, associated with the email x@y.z.\n");
/** ADR-0094 đ4 (L13): cổng chỉ-đọc kiểm TÊN khoá bí mật đã đặt (không đọc giá trị). Đầu ra mẫu theo dạng `--format json` của wrangler 4. */
const SECRETS = "CI=1 npx wrangler secret list --format json";
const SECRETS_OK = out('[\n  {\n    "name": "LAN_GUI_SECRET",\n    "type": "secret_text"\n  },\n  {\n    "name": "MFA_ENCRYPTION_KEY",\n    "type": "secret_text"\n  },\n  {\n    "name": "SESSION_SECRET",\n    "type": "secret_text"\n  }\n]\n');
const LIST = "CI=1 npx wrangler d1 migrations list tourdao-sales-db --remote";
/** ADR-0123 (cổng 1e): kho tệp hồ sơ R2 đã tạo chưa. Dạng đầu ra theo MÃ NGUỒN wrangler 4.147.0 (`formatLabelledValues`: nhãn, dấu hai chấm, khoảng đệm) —
 *  CHƯA chụp từ tài khoản thật (AI không chạy lệnh Cloudflare; kế hoạch H-2 "Giới hạn"). */
const KHO = "CI=1 npx wrangler r2 bucket list";
const KHO_OK = out("\n ⛅️ wrangler 4.147.0\n───────────────────\nListing buckets...\nname:           tourdao-booking-anh\ncreation_date:  2026-09-01T00:00:00.000Z\n\nname:           tourdao-sales-ho-so\ncreation_date:  2026-10-16T03:00:00.000Z\n\nname:           tourdao-sales-ho-tro\ncreation_date:  2026-10-28T03:00:00.000Z\n\nname:           tourdao-sales-ve-dien-tu\ncreation_date:  2026-10-31T03:00:00.000Z\n\nname:           tourdao-sales-bien-lai\ncreation_date:  2026-11-25T03:00:00.000Z\n\nname:           tourdao-sales-anh-dich-vu\ncreation_date:  2026-11-26T03:00:00.000Z\n\nname:           tourdao-sales-anh-ban-giao\ncreation_date:  2026-11-27T03:00:00.000Z\n");
/** Lỗi THẬT chủ dự án gặp 2026-10-01 (cũng 26/9, 29/9): lần gọi đầu bị từ chối, chạy lại là qua. */
const LOI_7403: RunResult = { code: 1, stdout: "", stderr: "✘ [ERROR] A request to the Cloudflare API (/accounts/381557e4e08091d31a3235baf2513df6/d1/database/bcd4c0ac/query) failed.\n\n  The given account is not valid or is not authorized to access this service [code: 7403]\n" };
const TT = "CI=1 npx wrangler d1 time-travel info tourdao-sales-db --json";
const APPLY = "CI=1 npx wrangler d1 migrations apply tourdao-sales-db --remote";
const DEPLOY = "CI=1 npx wrangler deploy";
const AUDIT = "node scripts/audit-invariants.mjs --db remote";
/** ADR-0179 Đ2.2: trien-khai ĐỌC check-run của đúng commit main (một lần, chỉ đọc) thay cho npm test / typecheck / e2e. */
const CHECKS = `gh api repos/luutuanvu1010/tourdaobooking/commits/${HEAD}/check-runs?per_page=100`;
const checkRun = (o: Record<string, unknown> = {}) => ({ name: "npm test phần 1", status: "completed", conclusion: "success", head_sha: HEAD, completed_at: "2026-09-23T01:58:00Z", app: { slug: "github-actions" }, ...o });
const GOM = (o: Record<string, unknown> = {}) => checkRun({ name: "Gom kết quả kiểm", completed_at: "2026-09-23T02:00:00Z", ...o });
const checksOut = (runs: unknown[], total = runs.length) => out(JSON.stringify({ total_count: total, check_runs: runs }));
const KHAC_SHA = "d".repeat(40);
const CHECKS_OK = checksOut([checkRun(), checkRun({ name: "e2e phần 1" }), GOM()]);
const GATE_PRE = "node scripts/kiem-phien-ban.mjs";
const GATE_POST = "node scripts/kiem-phien-ban.mjs --sau-deploy";
function tkScript(over: Record<string, RunResult | RunResult[]> = {}): Record<string, RunResult | RunResult[]> {
  return {
    "git rev-parse --abbrev-ref HEAD": out("main\n"),
    "git status --porcelain": out(""),
    "git fetch origin": OK,
    "git rev-parse main": out(`${HEAD}\n`),
    "git rev-parse origin/main": out(`${HEAD}\n`),
    "git rev-parse HEAD": out(`${HEAD}\n`),
    "git log -1 --oneline --no-decorate main": out("ccccccc Thêm Face ID\n"),
    [WHOAMI]: WHOAMI_OK,
    [SECRETS]: SECRETS_OK,
    [KHO]: KHO_OK,
    [LIST]: out(LIST_0023),
    [GATE_PRE]: out("ĐẠT: bản ở máy 1.4 mới hơn production 1.3.\n"),
    "npm run build:web": OK,
    [CHECKS]: CHECKS_OK,
    [TT]: out('{\n  "bookmark": "00000085-0000024c-00004e3f-abc"\n}\n'),
    [APPLY]: OK,
    [DEPLOY]: out("Uploaded tourdao-sales\nCurrent Version ID: 3245256e-1111-2222-3333-444455556666\n"),
    [AUDIT]: OK,
    [GATE_POST]: out("ĐẠT: production đã là 1.4.\n"),
    ...over,
  };
}
/** So lại mã trong thư mục với mã lúc bắt đầu (HEAD + cây sạch): sau e2e, ngay trước áp migration, ngay trước deploy (sự cố 2026-10-08). */
const CHECK = ["git rev-parse HEAD", "git status --porcelain"];
const TK_PREFIX = ["git rev-parse --abbrev-ref HEAD", "git status --porcelain", "git fetch origin", "git rev-parse main", "git rev-parse origin/main", "git log -1 --oneline --no-decorate main", WHOAMI, SECRETS, KHO, LIST, GATE_PRE, "npm run build:web", CHECKS, ...CHECK];
const NOW = () => new Date("2026-09-23T03:04:05.000Z");
/** Lệnh in cho chủ tự chạy khi migration ĐÃ áp mà Worker chưa deploy: (kiểm cây sạch → về đúng mã đã kiểm → kiểm lại → deploy) → kiểm dữ liệu → cổng sau → về main. */
function assertLenhDeployDungMa(t: string) {
  // Dòng đầu móc `&&`: cây bẩn (trước hoặc sau khi đổi mã) ⇒ máy tự dừng trước deploy, kể cả khi chủ dán cả khối một lần (đã thử trong `zsh -f -i` thật 8/10).
  const thuTu = [
    `test -z "$(git status --short)" && git switch --detach ${HEAD} && test -z "$(git status --short)" && CI=1 npx wrangler deploy || echo "DỪNG: chưa phát hành, hỏi người phụ trách kỹ thuật"`,
    "node scripts/audit-invariants.mjs --db remote",
    "node scripts/kiem-phien-ban.mjs --sau-deploy",
    "git switch main",
  ];
  // Mỗi lệnh phải là MỘT DÒNG TRƠN (bỏ mã màu và khoảng trắng đầu/cuối thì đúng bằng lệnh): chép-dán chạy được trong zsh, không chú thích cùng dòng.
  const dong = t.replace(/\x1b\[[0-9;]*m/g, "").split("\n").map((x) => x.trim());
  let tu = 0;
  for (const l of thuTu) {
    const i = dong.indexOf(l, tu);
    assert.ok(i >= 0, `thiếu, sai thứ tự, hoặc không đứng một mình trên dòng: lệnh "${l}" trong hướng dẫn deploy tay`);
    tu = i + 1;
  }
}

test("trien-khai (tiêu chí 4): còn migration + trả lời c, c → áp migration → deploy → kiểm dữ liệu, đúng thứ tự", async () => {
  const h = harness(tkScript(), ["c", "c"]);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.deepEqual(h.calls, [...TK_PREFIX, TT, ...CHECK, APPLY, ...CHECK, DEPLOY, AUDIT, GATE_POST]);
  assert.equal(h.questions.length, 2);
  assert.match(h.questions[0] ?? "", /Áp 1 migration này lên production\? \(c\/k\)/);
  assert.match(h.questions[1] ?? "", /PHẢI deploy ngay/);
  const t = h.text();
  assert.match(t, /0023_auth_passkey\.sql/);
  assert.match(t, /00000085-0000024c-00004e3f-abc/);
  assert.match(t, /wrangler d1 time-travel restore tourdao-sales-db --bookmark=00000085-0000024c-00004e3f-abc/);
  // khối tóm tắt để dán vào HANDOFF
  assert.match(t, /3245256e-1111-2222-3333-444455556666/);
  assert.match(t, /ccccccc Thêm Face ID/);
  assert.match(t, /2026-09-23 10:04/, "ngày giờ theo giờ Việt Nam");
  assert.match(t, /Kiểm dữ liệu: ĐẠT/);
});

test("trien-khai (cổng phiên bản): tóm tắt ghi số phiên bản ở máy và kết quả hai cổng", async () => {
  const h = harness(tkScript({ [LIST]: out(LIST_NONE) }), ["c"]);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW, version: "1.4" }), 0);
  const t = h.text();
  assert.match(t, /- Phiên bản: 1\.4/);
  assert.match(t, /- Cổng phiên bản trước deploy: ĐẠT/);
  assert.match(t, /- Cổng phiên bản sau deploy: ĐẠT/);
});

test("trien-khai (tiêu chí 4): còn migration mà trả lời k → KHÔNG áp, KHÔNG deploy, thoát khác 0", async () => {
  for (const ans of ["k", "", "có", "C"]) {
    const h = harness(tkScript(), [ans]);
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
    assert.deepEqual(h.calls, [...TK_PREFIX, TT]);
    assertNothingDangerous(h.calls);
  }
});

test("trien-khai (tiêu chí 5): không còn migration chờ → bỏ bước áp và Time Travel, vẫn hỏi deploy, rồi kiểm dữ liệu", async () => {
  const h = harness(tkScript({ [LIST]: out(LIST_NONE) }), ["c"]);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.deepEqual(h.calls, [...TK_PREFIX, ...CHECK, DEPLOY, AUDIT, GATE_POST]);
  assert.deepEqual(h.questions, ["Triển khai Worker lên production? (c/k) "]);
  assert.match(h.text(), /Migration đã áp: không có/);
});

test("trien-khai: không còn migration, trả lời k → không deploy, thoát khác 0, không cảnh báo 'đã áp'", async () => {
  const h = harness(tkScript({ [LIST]: out(LIST_NONE) }), ["k"]);
  assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.deepEqual(h.calls, TK_PREFIX);
});

test("trien-khai: ĐÃ áp migration mà trả lời k ở câu deploy → cảnh báo đỏ + in lệnh deploy để tự chạy, thoát khác 0", async () => {
  const h = harness(tkScript(), ["c", "k"]);
  assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.deepEqual(h.calls, [...TK_PREFIX, TT, ...CHECK, APPLY]);
  assert.match(h.text(), /\x1b\[31m/, "cảnh báo phải có màu đỏ");
  assert.match(h.text(), /CI=1 npx wrangler deploy/);
  // Lệnh tự chạy phải đưa về ĐÚNG mã đã qua kiểm và kiểm cây sạch TRƯỚC (git switch mang theo thay đổi chưa commit) — review 2026-10-08 M-a.
  assertLenhDeployDungMa(h.text());
});

const TK_REFUSALS: { name: string; over?: Record<string, RunResult>; tty?: boolean; answers?: string[]; reason: RegExp; lastCall?: string }[] = [
  { name: "không có TTY", tty: false, reason: /terminal thật/ },
  { name: "không ở main", over: { "git rev-parse --abbrev-ref HEAD": out("worktree-x\n") }, reason: /nhánh `main`/, lastCall: "git rev-parse --abbrev-ref HEAD" },
  { name: "cây bẩn", over: { "git status --porcelain": out("?? x.txt\n") }, reason: /chưa commit/, lastCall: "git status --porcelain" },
  { name: "git fetch lỗi", over: { "git fetch origin": FAIL }, reason: /git fetch/, lastCall: "git fetch origin" },
  { name: "main khác origin/main", over: { "git rev-parse origin/main": out(`${"d".repeat(40)}\n`) }, reason: /chưa đẩy|khác `origin\/main`/, lastCall: "git rev-parse origin/main" },
  { name: "migrations list lỗi", over: { [LIST]: FAIL }, reason: /migrations list/, lastCall: LIST },
  { name: "migrations list không đọc được", over: { [LIST]: out("Something new\n") }, reason: /không đọc được/, lastCall: LIST },
  { name: "build đỏ", over: { "npm run build:web": FAIL }, reason: /build:web/, lastCall: "npm run build:web" },
  { name: "không lấy được điểm Time Travel", over: { [TT]: out("Error: lỗi mạng") }, reason: /Time Travel/, lastCall: TT },
];

for (const c of TK_REFUSALS) {
  test(`trien-khai (tiêu chí 3): từ chối trước khi áp/deploy khi ${c.name}`, async () => {
    const h = harness(tkScript(c.over), c.answers ?? [], c.tty ?? true);
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
    assertNothingDangerous(h.calls);
    assert.match(h.text(), c.reason);
    assert.deepEqual(h.questions, [], "không được hỏi áp/deploy khi đã hỏng");
    if (c.tty === false) assert.deepEqual(h.calls, [], "ngoài TTY: không được gọi lệnh nào");
    if (c.lastCall) assert.equal(h.calls.at(-1), c.lastCall, "phải dừng NGAY ở bước hỏng");
  });
}

test("trien-khai (tiêu chí 3): áp migration lỗi → dừng, KHÔNG deploy, không hỏi deploy", async () => {
  const h = harness(tkScript({ [APPLY]: FAIL }), ["c"]);
  assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.deepEqual(h.calls, [...TK_PREFIX, TT, ...CHECK, APPLY]);
  assert.ok(!h.calls.includes(DEPLOY));
  assert.equal(h.questions.length, 1);
  assert.match(h.text(), /KHÔNG deploy/);
});

test("trien-khai: deploy lỗi → không chạy kiểm dữ liệu, thoát khác 0", async () => {
  const h = harness(tkScript({ [LIST]: out(LIST_NONE), [DEPLOY]: FAIL }), ["c"]);
  assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.deepEqual(h.calls, [...TK_PREFIX, ...CHECK, DEPLOY]);
});

test("trien-khai (bước 7): kiểm dữ liệu thoát 1 = KHÔNG ĐẠT, thoát 2 = KHÔNG CHẠY ĐƯỢC (không phải sạch); cả hai thoát khác 0", async () => {
  for (const [code, label] of [[1, /Kiểm dữ liệu: KHÔNG ĐẠT/], [2, /KHÔNG CHẠY ĐƯỢC.*không phải dữ liệu sạch/]] as const) {
    const h = harness(tkScript({ [LIST]: out(LIST_NONE), [AUDIT]: { code, stdout: "", stderr: "" } }), ["c"]);
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
    assert.deepEqual(h.calls, [...TK_PREFIX, ...CHECK, DEPLOY, AUDIT, GATE_POST]);
    assert.match(h.text(), label);
  }
});

test("trien-khai: deploy không in Version ID → tóm tắt ghi 'chưa lấy được', không coi là lỗi", async () => {
  const h = harness(tkScript({ [LIST]: out(LIST_NONE), [DEPLOY]: out("Uploaded\n") }), ["c"]);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.match(h.text(), /chưa lấy được/);
});

test("trien-khai: lệnh dài chạy dạng hiện trực tiếp cho chủ xem (stream/tee), lệnh đọc thì bắt đầu ra", async () => {
  const seen: Record<string, RunOpts | undefined> = {};
  const h = harness(tkScript(), ["c", "c"]);
  const run = h.deps.run;
  h.deps.run = (cmd, args, opts) => {
    seen[key(cmd, args, opts)] = opts;
    return run(cmd, args, opts);
  };
  await lib.trienKhai({ ...h.deps, now: NOW });
  for (const k of ["npm run build:web", APPLY, AUDIT, GATE_PRE, GATE_POST]) assert.equal(seen[k]?.stream, true, `${k} phải stream`);
  assert.equal(seen[DEPLOY]?.tee, true, "deploy phải vừa hiện vừa bắt đầu ra (để lấy Version ID)");
  assert.ok(!seen[LIST]?.stream && !seen[TT]?.stream && !seen[CHECKS]?.stream, "lệnh đọc phải bắt đầu ra để phân tích");
});

// ─────────────── ADR-0179 Đ2.2 + Đ3 (tiêu chí 3): trien-khai chỉ ĐỌC kết quả kiểm đủ bộ trên GitHub + bản ghi kết luận của day-len ───────────────

/** trien-khai với kho bản ghi giả `banGhi` (mặc định: bản ghi xanh hợp lệ cho HEAD). */
function tk(over: Record<string, RunResult | RunResult[]> = {}, answers: string[] = [], banGhi: Record<string, any> = { [HEAD]: BAN_GHI_XANH }) {
  return harness(tkScript(over), answers, true, khoGia(banGhi).kho);
}
const DEN_CHECKS = TK_PREFIX.slice(0, TK_PREFIX.indexOf(CHECKS) + 1);

test("trien-khai (ADR-0179 Đ1.5): KHÔNG chạy npm test / typecheck / e2e; build:web rồi MỘT lần đọc check-run của đúng commit; tóm tắt ghi lượt kiểm + lúc xanh", async () => {
  const h = tk({ [LIST]: out(LIST_NONE) }, ["c"]);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.ok(!h.calls.some((c) => /^npm (test|run typecheck|run test:e2e)$/.test(c)));
  assert.equal(h.calls.filter((c) => c === CHECKS).length, 1);
  assert.ok(h.calls.indexOf("npm run build:web") < h.calls.indexOf(CHECKS));
  const t = h.text();
  assert.match(t, /Kiểm đủ bộ \(GitHub\): XANH lúc 2026-09-23T02:00:00Z/);
  assert.match(t, /Lượt kiểm: https:\/\/github\.com\/luutuanvu1010\/tourdaobooking\/actions\/runs\/4242/);
});

const DOC_KQ_REFUSALS: { name: string; over?: Record<string, RunResult | RunResult[]>; banGhi?: Record<string, any>; reason: RegExp; khongGoiGh?: boolean }[] = [
  { name: "không có bản ghi của day-len (commit không qua day-len)", banGhi: {}, reason: /không có bản ghi kết luận kiểm/, khongGoiGh: true },
  { name: "bản ghi của commit khác", banGhi: { [HEAD]: { ...BAN_GHI_XANH, sha: KHAC_SHA } }, reason: /không khớp commit/, khongGoiGh: true },
  { name: "đổi quy trình kiểm mà bản ghi không có lý do (Đ3.2)", banGhi: { [HEAD]: { ...BAN_GHI_XANH, quyTrinh: { doi: ["tệp điều khiển việc kiểm đổi: .github/workflows/kiem.yml"], lyDo: "" } } }, reason: /quy trình kiểm đã đổi mà không có lý do/, khongGoiGh: true },
  { name: "đổi tệp luật mà bản ghi không có lý do (2.1)", banGhi: { [HEAD]: { ...BAN_GHI_XANH, luat: { doi: ["CLAUDE.md"], lyDo: " " } } }, reason: /tệp luật đã đổi mà không có lý do/, khongGoiGh: true },
  { name: "gh api lỗi", over: { [CHECKS]: FAIL }, reason: /không đọc được kết quả kiểm trên GitHub/ },
  { name: "gh api trả JSON lạ", over: { [CHECKS]: out("<html>") }, reason: /không đọc được kết quả kiểm trên GitHub/ },
  { name: "thiếu kết quả (không check-run nào)", over: { [CHECKS]: checksOut([]) }, reason: /không có kết quả kiểm nào do GitHub Actions tạo/ },
  { name: "không do GitHub Actions tạo (ứng dụng khác / ai đó đăng)", over: { [CHECKS]: checksOut([GOM({ app: { slug: "ai-do" } })]) }, reason: /không có kết quả kiểm nào do GitHub Actions tạo/ },
  { name: "sai commit", over: { [CHECKS]: checksOut([GOM({ head_sha: KHAC_SHA })]) }, reason: /thuộc commit khác/ },
  { name: "thiếu việc gom", over: { [CHECKS]: checksOut([checkRun()]) }, reason: /thiếu kết quả "Gom kết quả kiểm"/ },
  { name: "đang chạy", over: { [CHECKS]: checksOut([checkRun({ status: "in_progress", conclusion: null }), GOM()]) }, reason: /còn đang chạy/ },
  { name: "việc gom đang chạy", over: { [CHECKS]: checksOut([GOM({ status: "queued", conclusion: null, completed_at: null })]) }, reason: /còn đang chạy/ },
  { name: "quá 24 giờ", over: { [CHECKS]: checksOut([GOM({ completed_at: "2026-09-22T03:00:00Z" })]) }, reason: /cũ hơn 24 giờ/ },
  { name: "đỏ mà không có bản ghi cho qua", over: { [CHECKS]: checksOut([checkRun({ name: "e2e phần 2", conclusion: "failure" }), GOM({ conclusion: "failure" })]) }, reason: /ĐỎ \(e2e phần 2, Gom kết quả kiểm\) và chủ chưa cho qua/ },
  { name: "một phần đỏ dù việc gom xanh", over: { [CHECKS]: checksOut([checkRun({ conclusion: "cancelled" }), GOM()]) }, reason: /ĐỎ \(npm test phần 1\)/ },
  { name: "đỏ, bản ghi có cho qua nhưng lý do rỗng", over: { [CHECKS]: checksOut([GOM({ conclusion: "failure" })]) }, banGhi: { [HEAD]: { ...BAN_GHI_XANH, ketQua: "do", choQua: { lyDo: " ", baiDo: [] } } }, reason: /chủ chưa cho qua/ },
  { name: "quá một trang kết quả", over: { [CHECKS]: checksOut([GOM()], 150) }, reason: /quá một trang/ },
];
for (const c of DOC_KQ_REFUSALS) {
  test(`trien-khai (ADR-0179 tiêu chí 3): DỪNG trước migration / deploy khi ${c.name}`, async () => {
    const h = tk(c.over ?? {}, ["c", "c"], c.banGhi ?? { [HEAD]: BAN_GHI_XANH });
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
    assertNothingDangerous(h.calls);
    assert.deepEqual(h.questions, [], "không hỏi áp / deploy khi kết quả kiểm không đạt");
    assert.match(h.text(), c.reason);
    assert.match(h.text(), /CHƯA có gì bị đổi trên production/);
    assert.deepEqual(h.calls, c.khongGoiGh ? DEN_CHECKS.slice(0, -1) : DEN_CHECKS, "dừng NGAY ở bước đọc kết quả");
  });
}

test("trien-khai (Đ3.1): lượt kiểm ĐỎ + bản ghi cho qua của ĐÚNG commit → đi tiếp; tóm tắt in lý do và bài đỏ để chép vào HANDOFF", async () => {
  const banGhi = { [HEAD]: { ...BAN_GHI_XANH, ketQua: "do", xanhLuc: null, choQua: { lyDo: "giá Sheet thật vừa đổi", baiDo: ["e2e catalog"], luc: "2026-09-23T02:01:00Z" } } };
  const h = tk({ [CHECKS]: checksOut([checkRun({ name: "e2e phần 2", conclusion: "failure" }), GOM({ conclusion: "failure" })]) }, ["c", "c"], banGhi);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.deepEqual(h.calls, [...TK_PREFIX, TT, ...CHECK, APPLY, ...CHECK, DEPLOY, AUDIT, GATE_POST]);
  const t = h.text();
  assert.match(t, /Kiểm đủ bộ \(GitHub\): ĐỎ \(e2e phần 2, Gom kết quả kiểm\) — chủ cho qua ở day-len, lý do: giá Sheet thật vừa đổi/);
  assert.match(t, /Cho qua lượt kiểm đỏ — lý do của chủ: giá Sheet thật vừa đổi \(bài đỏ: e2e catalog\)/);
});

test("trien-khai (Đ3.2): bản ghi có 'đổi quy trình kiểm' KÈM lý do → đi tiếp; tóm tắt in lý do", async () => {
  const banGhi = { [HEAD]: { ...BAN_GHI_XANH, quyTrinh: { doi: ["tệp điều khiển việc kiểm đổi: scripts/kiem-phan.mjs"], lyDo: "chia lại phần e2e" } } };
  const h = tk({ [LIST]: out(LIST_NONE) }, ["c"], banGhi);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.match(h.text(), /Đổi quy trình kiểm — lý do của chủ: chia lại phần e2e \(tệp điều khiển việc kiểm đổi: scripts\/kiem-phan\.mjs\)/);
});

test("trien-khai (2.1): bản ghi có 'tệp luật đã đổi' KÈM lý do → đi tiếp; tóm tắt in lý do và tên tệp", async () => {
  const banGhi = { [HEAD]: { ...BAN_GHI_XANH, luat: { doi: [".claude/settings.json", "CLAUDE.md"], lyDo: "bỏ hộp hỏi" } } };
  const h = tk({ [LIST]: out(LIST_NONE) }, ["c"], banGhi);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.match(h.text(), /Tệp luật đã đổi — lý do của chủ: bỏ hộp hỏi \(\.claude\/settings\.json; CLAUDE\.md\)/);
});

test("trien-khai (Đ2.5): tóm tắt ghi thời gian từng chặng, KHÔNG tính lúc chờ chủ trả lời; cộng day-len từ bản ghi; vượt 10 phút thì cảnh báo, không chặn", async () => {
  let t = Date.parse("2026-09-23T03:00:00Z");
  const now = () => new Date(t);
  const h = tk({ [LIST]: out(LIST_NONE) });
  const run = h.deps.run;
  h.deps.run = (cmd, args, opts) => {
    t += 20_000; // mỗi lệnh 20 giây
    return run(cmd, args, opts);
  };
  h.deps.ask = async () => {
    t += 3600_000; // chủ suy nghĩ một giờ
    return "c";
  };
  assert.equal(await lib.trienKhai({ ...h.deps, now }), 0);
  const txt = h.text();
  assert.match(txt, /day-len 6 phút 40 giây \(chờ GitHub kiểm 6 phút 00 giây\)/);
  const m = /trien-khai (\d+) phút (\d+) giây/.exec(txt);
  assert.ok(m, "phải có thời gian trien-khai");
  assert.ok(Number(m![1]) < 10, "một giờ chủ suy nghĩ không được tính");
  assert.match(txt, /cổng chỉ-đọc .*; build và đọc kết quả kiểm .*; migration .*; deploy .*; kiểm sau deploy/);
  assert.match(txt, /CẢNH BÁO:.*vượt mục tiêu khoảng 10 phút/);
  const h2 = tk({ [LIST]: out(LIST_NONE) }, ["c"]);
  assert.equal(await lib.trienKhai({ ...h2.deps, now: NOW }), 0);
  assert.doesNotMatch(h2.text(), /vượt mục tiêu/);
});

test("trien-khai: quy trình .github/workflows/kiem.yml có việc gom ĐÚNG tên lib đọc, chỉ chạy khi đẩy cho-kiem/** (không chạy khi đẩy main — không kiểm hai lần)", () => {
  const yml = readFileSync(new URL("../.github/workflows/kiem.yml", import.meta.url), "utf8");
  const libX = lib as unknown as { VIEC_GOM: string; WORKFLOW: string };
  assert.equal(libX.WORKFLOW, "kiem.yml");
  assert.ok(yml.includes(`name: ${libX.VIEC_GOM}\n`), "tên việc gom phải khớp VIEC_GOM");
  assert.match(yml, /push:\n\s+branches: \["cho-kiem\/\*\*"\]/);
  assert.doesNotMatch(yml, /branches:.*\bmain\b/);
  assert.match(yml, /tests\/e2e\/run\.mjs --may \$\{\{ matrix\.may \}\} --ket-qua-thu-muc bao-cao/, "máy e2e chạy các phần của nó bằng --may (mỗi phần có audit-invariants cuối phần)");
  assert.match(yml, /kiem-phan\.mjs gom/);
  // Chạy lại phần đỏ (Đ3.1): artifact cùng tên của lượt trước phải được GHI ĐÈ, không thì việc tải lên báo trùng tên và gom đọc báo cáo cũ (kiểm độc lập C1).
  const soTai = (yml.match(/uses: actions\/upload-artifact@v4/g) ?? []).length;
  assert.equal(soTai, 4);
  assert.equal((yml.match(/^\s+overwrite: true$/gm) ?? []).length, soTai, "mọi bước tải báo cáo phải có overwrite: true");
  assert.match(yml, /needs: \[khung, test, e2e\]\n\s+if: always\(\)/, "việc gom chạy cả khi phần khác đỏ, và đợi mọi việc (mảnh đo khung + phần riêng, npm test, máy e2e)");
  // ADR-0215 Đ1.2: không còn việc «Chia phần» chạy trước mọi phần (tốn ~20 giây nối đuôi); bảng phần ghi thẳng trong quy trình, máy gom vẫn soi đủ/trùng.
  assert.doesNotMatch(yml, /kiem-phan\.mjs ma-tran/, "không còn việc chia phần riêng");
  assert.doesNotMatch(yml, /needs\.chia|needs: chia/, "các phần không còn chờ việc chia");
});

// ─────────────── cổng số phiên bản trong trien-khai (chủ quyết 2026-09-23) ───────────────
const GATE_PRE_Q = "Bản ở máy không mới hơn production (quên thêm mục nhật ký thay đổi?). Chỉ chọn c nếu đang deploy lại ĐÚNG bản đang chạy. Vẫn tiếp tục? (c/k) ";
const PRE_1: RunResult = { code: 1, stdout: "CHƯA ĐẠT: bản ở máy 1.3 không mới hơn production 1.3.\n", stderr: "" };
/** Danh sách lệnh khi dừng NGAY ở cổng trước. */
const UNTIL_PRE = TK_PREFIX.slice(0, TK_PREFIX.indexOf(GATE_PRE) + 1);

/** sleep giả: tức thì, ghi lại thời lượng mỗi lần chờ. */
function fakeSleep() {
  const waits: number[] = [];
  return { waits, sleep: async (ms: number) => void waits.push(ms) };
}
/** Cổng sau trả lần lượt các kết quả trong `seq` (lần 1, lần 2); lệnh khác đi qua kịch bản như cũ. */
function withPostSeq(h: ReturnType<typeof harness>, seq: RunResult[]) {
  const run = h.deps.run;
  h.deps.run = (cmd, args, opts) => {
    const r = run(cmd, args, opts);
    if (key(cmd, args, opts) !== GATE_POST) return r;
    const next = seq.shift();
    if (!next) throw new Error("cổng sau bị gọi quá số lần trong kịch bản");
    return next;
  };
}

test("trien-khai (cổng trước): chạy NGAY sau bước đọc migration, TRƯỚC build và đọc kết quả kiểm", async () => {
  const h = harness(tkScript({ [LIST]: out(LIST_NONE) }), ["c"]);
  await lib.trienKhai({ ...h.deps, now: NOW });
  assert.equal(h.calls.indexOf(GATE_PRE), h.calls.indexOf(LIST) + 1);
  assert.ok(h.calls.indexOf(GATE_PRE) < h.calls.indexOf("npm run build:web"));
});

test("trien-khai (cổng trước): mã 1 + trả lời k (hoặc khác đúng c) → dừng, KHÔNG áp, KHÔNG deploy", async () => {
  for (const ans of ["k", "", "C", "có"]) {
    const h = harness(tkScript({ [GATE_PRE]: PRE_1 }), [ans]);
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
    assert.deepEqual(h.calls, UNTIL_PRE, "dừng ngay ở cổng trước");
    assertNothingDangerous(h.calls);
    assert.deepEqual(h.questions, [GATE_PRE_Q]);
    assert.match(h.text(), /\x1b\[31m/, "thông báo phải có màu đỏ");
    assert.match(h.text(), /không áp migration, không deploy/);
  }
});

test("trien-khai (cổng trước): mã 1 + trả lời c → đi tiếp đủ bước; tóm tắt ghi 'KHÔNG ĐẠT (chủ chọn tiếp tục)'", async () => {
  const h = harness(tkScript({ [GATE_PRE]: PRE_1 }), ["c", "c", "c"]);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.deepEqual(h.calls, [...TK_PREFIX, TT, ...CHECK, APPLY, ...CHECK, DEPLOY, AUDIT, GATE_POST]);
  assert.equal(h.questions[0], GATE_PRE_Q);
  assert.match(h.text(), /- Cổng phiên bản trước deploy: KHÔNG ĐẠT \(chủ chọn tiếp tục\)/);
});

test("trien-khai (cổng trước): mã 2 (hay mã lạ) → dừng, không hỏi, KHÔNG áp, KHÔNG deploy — không bao giờ coi là đạt", async () => {
  for (const code of [2, 3, 127]) {
    const h = harness(tkScript({ [GATE_PRE]: { code, stdout: "", stderr: "" } }), []);
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
    assert.deepEqual(h.calls, UNTIL_PRE);
    assertNothingDangerous(h.calls);
    assert.deepEqual(h.questions, []);
    assert.ok(h.text().includes(`KHÔNG CHẠY ĐƯỢC (mã ${code})`), h.text());
  }
});

test("trien-khai (cổng sau): đạt ngay → không chờ, không thử lại, thoát 0", async () => {
  const h = harness(tkScript({ [LIST]: out(LIST_NONE) }), ["c"]);
  const s = fakeSleep();
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW, sleep: s.sleep }), 0);
  assert.deepEqual(h.calls, [...TK_PREFIX, ...CHECK, DEPLOY, AUDIT, GATE_POST]);
  assert.deepEqual(s.waits, []);
  assert.match(h.text(), /- Cổng phiên bản sau deploy: ĐẠT/);
});

test("trien-khai (cổng sau): hỏng lần đầu, đạt ở lần thử lại → sleep đúng 1 lần, thoát 0", async () => {
  for (const first of [1, 2]) {
    const h = harness(tkScript({ [LIST]: out(LIST_NONE) }), ["c"]);
    withPostSeq(h, [{ code: first, stdout: "", stderr: "" }, OK]);
    const s = fakeSleep();
    assert.equal(await lib.trienKhai({ ...h.deps, now: NOW, sleep: s.sleep }), 0);
    assert.deepEqual(h.calls, [...TK_PREFIX, ...CHECK, DEPLOY, AUDIT, GATE_POST, GATE_POST]);
    assert.equal(s.waits.length, 1);
    assert.ok((s.waits[0] ?? 0) > 0, "phải chờ một khoảng dương");
    assert.match(h.text(), /- Cổng phiên bản sau deploy: ĐẠT/);
  }
});

test("trien-khai (cổng sau): hỏng cả hai lần → audit vẫn chạy trước, tóm tắt vẫn in đủ, in lệnh chạy lại tay, thoát 1", async () => {
  for (const [code, label] of [[1, "- Cổng phiên bản sau deploy: KHÔNG ĐẠT"], [2, "- Cổng phiên bản sau deploy: KHÔNG CHẠY ĐƯỢC (mã 2)"]] as const) {
    const h = harness(tkScript({ [LIST]: out(LIST_NONE) }), ["c"]);
    withPostSeq(h, [{ code, stdout: "", stderr: "" }, { code, stdout: "", stderr: "" }]);
    const s = fakeSleep();
    assert.equal(await lib.trienKhai({ ...h.deps, now: NOW, sleep: s.sleep, version: "1.4" }), 1);
    assert.deepEqual(h.calls, [...TK_PREFIX, ...CHECK, DEPLOY, AUDIT, GATE_POST, GATE_POST]);
    assert.equal(s.waits.length, 1);
    const t = h.text();
    assert.ok(t.includes(label), t);
    assert.match(t, /node scripts\/kiem-phien-ban\.mjs --sau-deploy/);
    for (const line of [/- Ngày giờ:/, /- Commit:/, /- Kiểm đủ bộ \(GitHub\):/, /- Thời gian /, /- Migration đã áp:/, /- Worker Version ID:/, /- Kiểm dữ liệu \(audit-invariants --db remote\): ĐẠT/, /- Phiên bản: 1\.4/, /- Cổng phiên bản trước deploy: ĐẠT/]) {
      assert.match(t, line);
    }
  }
});

test("trien-khai (cổng sau): audit KHÔNG ĐẠT mà cổng sau ĐẠT → vẫn thoát 1 (0 chỉ khi cả hai đạt)", async () => {
  const h = harness(tkScript({ [LIST]: out(LIST_NONE), [AUDIT]: FAIL }), ["c"]);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW, sleep: fakeSleep().sleep }), 1);
  assert.deepEqual(h.calls, [...TK_PREFIX, ...CHECK, DEPLOY, AUDIT, GATE_POST]);
});

test("trien-khai (cổng sau): bộ chạy NÉM LỖI ở cổng sau → vẫn in đủ tóm tắt, ghi KHÔNG CHẠY ĐƯỢC, thoát 1", async () => {
  const h = harness(tkScript({ [LIST]: out(LIST_NONE) }), ["c"]);
  const run = h.deps.run;
  h.deps.run = (cmd, args, opts) => {
    if (key(cmd, args, opts) === GATE_POST) throw new Error("bộ chạy hỏng giả");
    return run(cmd, args, opts);
  };
  const s = fakeSleep();
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW, sleep: s.sleep, version: "1.4" }), 1);
  assert.equal(s.waits.length, 1, "vẫn chờ rồi thử lại một lần");
  const t = h.text();
  assert.ok(t.includes("- Cổng phiên bản sau deploy: KHÔNG CHẠY ĐƯỢC"), t);
  assert.match(t, /- Phiên bản: 1\.4/);
  assert.match(t, /- Kiểm dữ liệu \(audit-invariants --db remote\): ĐẠT/);
  assert.match(t, /node scripts\/kiem-phien-ban\.mjs --sau-deploy/);
});

test("trien-khai (cổng sau): sleep NÉM LỖI → vẫn thử lại, vẫn in đủ tóm tắt, thoát 1 khi cả hai lần hỏng", async () => {
  const h = harness(tkScript({ [LIST]: out(LIST_NONE) }), ["c"]);
  withPostSeq(h, [FAIL, FAIL]);
  const sleep = async () => {
    throw new Error("chờ hỏng giả");
  };
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW, sleep, version: "1.4" }), 1);
  assert.deepEqual(h.calls, [...TK_PREFIX, ...CHECK, DEPLOY, AUDIT, GATE_POST, GATE_POST]);
  const t = h.text();
  assert.ok(t.includes("- Cổng phiên bản sau deploy: KHÔNG ĐẠT"), t);
  assert.match(t, /- Phiên bản: 1\.4/);
  assert.match(t, /- Kiểm dữ liệu \(audit-invariants --db remote\): ĐẠT/);
});

// ─────────── phòng ngừa lỗi Cloudflare 7403 (chủ dự án 2026-10-01: "lỗi này tôi bị nhiều lần rồi") ───────────

test("trien-khai (7403): kiểm đăng nhập Cloudflare (wrangler whoami — làm mới vé đăng nhập) TRƯỚC lời gọi D1 đầu tiên", async () => {
  const h = harness(tkScript(), ["c", "c"]);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0);
  assert.ok(h.calls.indexOf(WHOAMI) >= 0 && h.calls.indexOf(WHOAMI) < h.calls.indexOf(LIST), h.calls.join(" | "));
});

// ─────────── ADR-0094 đ4 (L13): cổng chỉ-đọc kiểm khoá bí mật bắt buộc (thiếu khoá ⇒ mọi API 500 sau deploy) ───────────

test("trien-khai (khoá — T15): kiểm tên khoá NGAY sau whoami, TRƯỚC lời gọi D1 và mọi bước ghi", async () => {
  const h = harness(tkScript(), ["c", "c"]);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0);
  assert.ok(h.calls.indexOf(SECRETS) > h.calls.indexOf(WHOAMI) && h.calls.indexOf(SECRETS) < h.calls.indexOf(LIST), h.calls.join(" | "));
});

test("trien-khai (khoá — T15): thiếu LAN_GUI_SECRET hoặc SESSION_SECRET ⇒ DỪNG trước migration/deploy, câu lời thường chỉ lệnh secret put", async () => {
  for (const [thieu, dau] of [
    ["LAN_GUI_SECRET", '[{"name":"SESSION_SECRET","type":"secret_text"}]'],
    ["SESSION_SECRET", '[{"name":"LAN_GUI_SECRET","type":"secret_text"}]'],
    ["LAN_GUI_SECRET", "[]"],
  ] as const) {
    const h = harness(tkScript({ [SECRETS]: out(dau) }), ["c", "c"]);
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0, dau);
    assert.ok(!h.calls.includes(LIST), "không chạm D1");
    assertNothingDangerous(h.calls);
    assert.ok(!h.calls.includes(DEPLOY) && !h.calls.includes(APPLY));
    const t = h.text();
    assert.match(t, new RegExp(`Chưa đặt khoá ${thieu}`));
    assert.match(t, new RegExp(`npx wrangler secret put ${thieu}`));
  }
});

test("trien-khai (khoá hai lớp — ADR-0074, kiểm độc lập I-1): thiếu MFA_ENCRYPTION_KEY ⇒ DỪNG trước migration/deploy, câu RIÊNG nói hậu quả + lệnh khoá 32 byte", async () => {
  for (const dau of ['[{"name":"SESSION_SECRET","type":"secret_text"},{"name":"LAN_GUI_SECRET","type":"secret_text"}]']) {
    const h = harness(tkScript({ [SECRETS]: out(dau) }), ["c", "c"]);
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0, dau);
    assert.ok(!h.calls.includes(LIST), "không chạm D1");
    assertNothingDangerous(h.calls);
    assert.ok(!h.calls.includes(DEPLOY) && !h.calls.includes(APPLY));
    assert.equal(h.calls.at(-1), SECRETS, "phải dừng NGAY ở bước kiểm khoá");
    assert.ok(!h.calls.some((c) => /secret (put|get|delete)/.test(c)), "chỉ ĐỌC danh sách tên, không ghi, không đọc giá trị");
    const t = h.text();
    assert.match(t, /Chưa đặt khoá MFA_ENCRYPTION_KEY/);
    assert.match(t, /bảo mật hai lớp/, "nói rõ hậu quả: không ai bật được lớp hai");
    assert.match(t, /ngày thứ 15/, "nói rõ hậu quả: hết ân hạn thì tài khoản nội bộ không đăng nhập PIN được");
    assert.match(t, /openssl rand -base64 32/, "khoá phải đúng 32 byte");
    assert.doesNotMatch(t, /base64 48[^\n]*MFA_ENCRYPTION_KEY/, "không gợi ý khoá 48 byte cho khoá hai lớp");
    assert.match(t, /npx wrangler secret put MFA_ENCRYPTION_KEY/);
    assert.doesNotMatch(t, /MỌI màn hình/, "khoá hai lớp thiếu không làm MỌI API 500 — không dùng câu của khoá bắt buộc");
  }
  // Đủ ba khoá → đi tiếp, ghi đã có khoá hai lớp.
  const h = harness(tkScript(), ["c", "c"]);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0);
  assert.match(h.text(), /MFA_ENCRYPTION_KEY/);
});

test("trien-khai (khoá): lệnh secret list lỗi hoặc đầu ra không đọc được ⇒ DỪNG (không bao giờ coi là đạt)", async () => {
  for (const r of [FAIL, out("không phải JSON"), out('{"name":"LAN_GUI_SECRET"}')]) {
    const h = harness(tkScript({ [SECRETS]: r }), ["c", "c"]);
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0);
    assert.ok(!h.calls.includes(LIST));
    assertNothingDangerous(h.calls);
  }
});

test("trien-khai (7403): chưa đăng nhập (whoami lỗi hoặc không thấy 'You are logged in') → DỪNG trước D1, chỉ cách wrangler login", async () => {
  for (const who of [FAIL, out("You are not authenticated. Please run `wrangler login`.\n")]) {
    const h = harness(tkScript({ [WHOAMI]: who }));
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0);
    assert.ok(!h.calls.includes(LIST), "không gọi D1 khi chưa đăng nhập");
    assertNothingDangerous(h.calls);
    assert.match(h.text(), /npx wrangler login/);
  }
});

test("trien-khai (7403): cổng chỉ-đọc gặp 7403 MỘT lần → chờ rồi tự thử lại đúng một lần, đi tiếp bình thường", async () => {
  const slept: number[] = [];
  const h = harness(tkScript({ [LIST]: [LOI_7403, out(LIST_0023)] }), ["c", "c"]);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async (ms: number) => void slept.push(ms) }), 0);
  assert.equal(h.calls.filter((c) => c === LIST).length, 2);
  assert.deepEqual(slept.filter((ms) => ms === 5_000).length, 1, `chờ đúng 5 giây một lần: ${slept.join(",")}`);
  assert.match(h.text(), /7403/);
});

test("trien-khai (7403): gặp 7403 HAI lần → DỪNG, câu tiếng Việt chỉ cách xử lý; lỗi khác 7403 KHÔNG thử lại; không bước ghi nào chạy", async () => {
  const h = harness(tkScript({ [LIST]: [LOI_7403, LOI_7403] }));
  assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0);
  assert.equal(h.calls.filter((c) => c === LIST).length, 2);
  assertNothingDangerous(h.calls);
  const t = h.text();
  assert.match(t, /7403/);
  assert.match(t, /npm run trien-khai/);
  assert.match(t, /npx wrangler login/);

  const h2 = harness(tkScript({ [LIST]: FAIL }));
  assert.notEqual(await lib.trienKhai({ ...h2.deps, now: NOW, sleep: async () => {} }), 0);
  assert.equal(h2.calls.filter((c) => c === LIST).length, 1, "lỗi không phải 7403 (mất mạng…) → không thử lại");
});

test("trien-khai (7403): lỗi 7403 có chèn mã màu ANSI vẫn được nhận ra và thử lại", async () => {
  const mau: RunResult = { code: 1, stdout: "", stderr: "\x1b[31m✘ [ERROR]\x1b[0m The given account is not valid or is not \x1b[1mauthorized\x1b[0m to access this service [code: \x1b[1m7403\x1b[0m]\n" };
  const h = harness(tkScript({ [LIST]: [mau, out(LIST_0023)] }), ["c", "c"]);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0);
  assert.equal(h.calls.filter((c) => c === LIST).length, 2);
});

test("trien-khai (7403): bước GHI gặp 7403 (áp migration, deploy) → KHÔNG BAO GIỜ tự thử lại, dừng", async () => {
  const h = harness(tkScript({ [APPLY]: LOI_7403 }), ["c"]);
  assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0);
  assert.equal(h.calls.filter((c) => c === APPLY).length, 1);
  assert.ok(!h.calls.includes(DEPLOY));

  const h2 = harness(tkScript({ [DEPLOY]: LOI_7403 }), ["c", "c"]);
  assert.notEqual(await lib.trienKhai({ ...h2.deps, now: NOW, sleep: async () => {} }), 0);
  assert.equal(h2.calls.filter((c) => c === DEPLOY).length, 1);
});

// ─────────────── cổng mốc tin đổi (ADR-0062; phiếu kiểm A3 C1, 2026-10-08) ───────────────
// Lần phát hành ĐẦU TIÊN mang migration 0086 phải đặt MOC_TIN_DOI (src/shared/thong-bao.ts) = lúc phát hành; mốc cũ ⇒ dòng đổi của tối đa 30 ngày trước
// hiện thành tin hàng loạt ngay ngày triển khai. Chỉ THÊM một điểm dừng sau cổng chỉ-đọc "migration nào chưa áp", trước mọi bước khác.

const LIST_0086 = LIST_0023.replace("0023_auth_passkey.sql", "0086_aud_order_change.sql");
const GIO = 3600e3;

// Cổng nhận migration theo ĐUÔI tên (số migration đổi được lúc gộp — CHANGE-GUIDE công thức d; người kiểm 8/10 đổi 0086 → 0087 thì cổng viết cứng tên CHẾT
// mà mọi bài vẫn xanh). Bài này khoá: trong migrations/ có ĐÚNG MỘT tệp mang đuôi cổng dùng, cổng nhận đúng tệp đó, và nhận cả khi tệp bị đổi số.
test("cổng mốc tin đổi nhận migration theo đuôi: migrations/ có ĐÚNG MỘT tệp *_aud_order_change.sql, cổng nhận tệp đó và mọi số khác của nó", () => {
  const tep = readdirSync(new URL("../migrations/", import.meta.url)).filter((f) => f.endsWith(lib.DUOI_MIGRATION_TIN_DOI));
  assert.equal(lib.DUOI_MIGRATION_TIN_DOI, "_aud_order_change.sql");
  assert.equal(tep.length, 1, `đúng một tệp mang đuôi cổng dùng: ${JSON.stringify(tep)}`);
  const t = Date.parse("2026-10-10T03:00:00.000Z");
  for (const ten of [tep[0]!, "0087_aud_order_change.sql", "0123_aud_order_change.sql"]) {
    assert.equal(lib.coMigrationTinDoi(["0001_x.sql", ten]), true, ten);
    assert.equal(lib.kiemMocTinDoi([ten], "2026-09-30T00:00:00.000Z", t).ok, false, `${ten}: mốc cũ phải dừng`);
  }
  assert.equal(lib.coMigrationTinDoi(["0086_aud_order_change_v2.sql", "0086_aud_order_event.sql"]), false, "đuôi khác không phải migration tin đổi");
});

test("kiemMocTinDoi: không có migration tin đổi trong danh sách chờ → không kiểm (kể cả mốc hỏng); có → mốc phải trong [lúc chạy − 24 giờ, lúc chạy + 24 giờ]", () => {
  const t = Date.parse("2026-10-10T03:00:00.000Z");
  const co = ["0086_aud_order_change.sql"];
  assert.deepEqual(lib.kiemMocTinDoi([], "rác", t), { ok: true, kiem: false });
  assert.deepEqual(lib.kiemMocTinDoi(["0087_x.sql"], "2026-09-30T00:00:00.000Z", t), { ok: true, kiem: false }, "các lần phát hành SAU (0086 đã áp) không vướng");
  assert.deepEqual(lib.kiemMocTinDoi(co, new Date(t - 24 * GIO).toISOString(), t), { ok: true, kiem: true }, "đúng biên −24 giờ vẫn đạt");
  assert.deepEqual(lib.kiemMocTinDoi(co, new Date(t + 24 * GIO).toISOString(), t), { ok: true, kiem: true }, "đúng biên +24 giờ vẫn đạt");
  for (const [moc, vi] of [
    [new Date(t - 24 * GIO - 1).toISOString(), "cũ hơn 24 giờ"],
    ["2026-09-30T00:00:00.000Z", "giá trị tạm"],
    [new Date(t + 24 * GIO + 1).toISOString(), "xa hơn 24 giờ về sau (gõ nhầm năm → tin bị câm tới lúc đó)"],
    ["2026-10-10", "thiếu giờ"],
    ["2026-13-45T00:00:00.000Z", "đúng khuôn nhưng ngày không có thật (không được ném lỗi)"],
    ["2026-10-10T03:00:00Z", "không đủ mili-giây (khác dạng toISOString)"],
    ["", "rỗng"],
    [undefined, "không phải chuỗi"],
  ] as const) {
    const k = lib.kiemMocTinDoi(co, moc, t);
    assert.equal(k.ok, false, `${vi}: phải dừng`);
    if (!k.ok) assert.match(k.reason, /MOC_TIN_DOI/, vi);
  }
});

test("docMocTinDoiMacDinh: đọc ĐÚNG hằng MOC_TIN_DOI của src/shared/thong-bao.ts (import thật, không chép giá trị)", async () => {
  const { MOC_TIN_DOI } = await import("./shared/thong-bao.ts");
  assert.equal(await lib.docMocTinDoiMacDinh(), MOC_TIN_DOI);
});

test("trien-khai (mốc tin đổi): 0086 còn chờ áp mà MOC_TIN_DOI cũ / hỏng / đọc lỗi → DỪNG ngay sau cổng migration, trước cổng phiên bản; chỉ đúng tệp cần sửa", async () => {
  const cu = async () => "2026-09-30T00:00:00.000Z";
  const loi = async () => { throw new Error("không nạp được"); };
  for (const doc of [cu, async () => "rác", loi]) {
    const h = harness(tkScript({ [LIST]: out(LIST_0086) }));
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW, docMocTinDoi: doc }), 0);
    assert.equal(h.calls.at(-1), LIST, "dừng NGAY sau cổng migration");
    assert.ok(!h.calls.includes(GATE_PRE));
    assertNothingDangerous(h.calls);
    assert.deepEqual(h.questions, []);
    assert.match(h.text(), /MOC_TIN_DOI/);
    assert.match(h.text(), /src\/shared\/thong-bao\.ts/);
  }
});

test("trien-khai (mốc tin đổi): 0086 chờ áp + mốc đúng lúc phát hành → đi tiếp y như cũ; không có 0086 → không đọc mốc", async () => {
  const h = harness(tkScript({ [LIST]: out(LIST_0086) }), ["c", "c"]);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW, docMocTinDoi: async () => NOW().toISOString() }), 0);
  assert.deepEqual(h.calls, [...TK_PREFIX, TT, ...CHECK, APPLY, ...CHECK, DEPLOY, AUDIT, GATE_POST]); // ghép main 1c471990: hai cổng "mã đổi giữa chừng" trước áp / trước deploy
  const h2 = harness(tkScript(), ["c", "c"]);
  assert.equal(await lib.trienKhai({ ...h2.deps, now: NOW, docMocTinDoi: async () => { throw new Error("không được đọc"); } }), 0);
});

// ─────────── mã trong thư mục đổi giữa chừng (sự cố 2026-10-08: `day-len` của phiên khác gộp vào CÙNG checkout lúc e2e đang chạy) ───────────
// Tiêu chí: mã đã qua kiểm phải là mã được áp migration / deploy. So lại HEAD + cây sạch ở ba chỗ: ngay sau build + đọc kết quả kiểm, ngay trước
// áp migration, ngay trước deploy (hai chỗ sau nằm SAU câu hỏi — chủ có thể để câu hỏi chờ lâu). Lệch ⇒ dừng, không hỏi; lệnh git lỗi ⇒ coi là lệch.
const KHAC = "d".repeat(40);
const DEN_E2E = TK_PREFIX.slice(0, -CHECK.length);

test("trien-khai (mã đổi): HEAD đổi trong lúc build / đọc kết quả → dừng NGAY sau bước đọc, không hỏi gì, không Time Travel / áp / deploy", async () => {
  {
    const h = harness(tkScript({ "git rev-parse HEAD": out(`${KHAC}\n`) }), ["c", "c", "c"]);
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
    assert.deepEqual(h.calls, [...DEN_E2E, "git rev-parse HEAD"]);
    assert.deepEqual(h.questions, [], "mã đã đổi thì không hỏi c/k nào");
    assertNothingDangerous(h.calls);
    const t = h.text();
    assert.match(t, /dddddddd khác mã lúc bắt đầu cccccccc/);
    assert.match(t, /chạy lại `npm run trien-khai` từ đầu/);
  }
});

test("trien-khai (mã đổi): cây làm việc có thay đổi chưa commit sau bước đọc kết quả → dừng, không hỏi, không áp / deploy", async () => {
  const h = harness(tkScript({ "git status --porcelain": [out(""), out(" M src/index.ts\n")] }), ["c", "c"]);
  assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.deepEqual(h.calls, TK_PREFIX);
  assert.deepEqual(h.questions, []);
  assertNothingDangerous(h.calls);
  assert.match(h.text(), /thay đổi chưa commit: M src\/index\.ts/, "nêu tên tệp để chủ biết vì sao dừng");
});

test("trien-khai (mã đổi): nhiều tệp bẩn → nêu tối đa 10 tệp đầu và tổng số (review M1)", async () => {
  const tep = Array.from({ length: 12 }, (_, i) => `?? tam${i + 1}.txt`).join("\n");
  const h = harness(tkScript({ "git status --porcelain": [out(""), out(`${tep}\n`)] }), ["c", "c"]);
  assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  const t = h.text();
  assert.match(t, /tam10\.txt; … \(12 tệp\)/);
  assert.doesNotMatch(t, /tam11\.txt/);
});

test("trien-khai (mã đổi): lệnh git lỗi lúc so lại → coi là đổi, dừng (không đoán là còn đúng)", async () => {
  for (const over of [{ "git rev-parse HEAD": FAIL }, { "git status --porcelain": [out(""), FAIL] }]) {
    const h = harness(tkScript(over), ["c", "c"]);
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
    assert.deepEqual(h.questions, []);
    assertNothingDangerous(h.calls);
    assert.match(h.text(), /không đọc được/);
  }
});

test("trien-khai (mã đổi): đổi trong lúc chờ câu 'Áp migration?' → trả lời c vẫn KHÔNG áp, KHÔNG deploy", async () => {
  const h = harness(tkScript({ "git rev-parse HEAD": [out(`${HEAD}\n`), out(`${KHAC}\n`)] }), ["c", "c"]);
  assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.deepEqual(h.calls, [...TK_PREFIX, TT, "git rev-parse HEAD"]);
  assert.equal(h.questions.length, 1);
  assertNothingDangerous(h.calls);
  assert.match(h.text(), /không áp migration, không deploy/);
});

test("trien-khai (mã đổi): không có migration, đổi trong lúc chờ câu deploy → trả lời c vẫn KHÔNG deploy", async () => {
  const h = harness(tkScript({ [LIST]: out(LIST_NONE), "git rev-parse HEAD": [out(`${HEAD}\n`), out(`${KHAC}\n`)] }), ["c"]);
  assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.deepEqual(h.calls, [...TK_PREFIX, "git rev-parse HEAD"]);
  assertNothingDangerous(h.calls);
});

test("trien-khai (mã đổi): migration ĐÃ áp rồi mã đổi lúc chờ câu deploy → KHÔNG deploy; cảnh báo đỏ + lệnh deploy đúng mã đã kiểm", async () => {
  const h = harness(tkScript({ "git rev-parse HEAD": [out(`${HEAD}\n`), out(`${HEAD}\n`), out(`${KHAC}\n`)] }), ["c", "c"]);
  assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.deepEqual(h.calls, [...TK_PREFIX, TT, ...CHECK, APPLY, "git rev-parse HEAD"]);
  assert.ok(!h.calls.includes(DEPLOY));
  const t = h.text();
  assert.match(t, /\x1b\[31m/, "cảnh báo phải có màu đỏ");
  assert.match(t, /migration ĐÃ ÁP/);
  assert.ok(t.includes(`git switch --detach ${HEAD}`), "chỉ đúng mã đã qua kiểm");
  assert.match(t, /CI=1 npx wrangler deploy/);
  assert.match(t, /audit-invariants\.mjs --db remote/);
  assertLenhDeployDungMa(t);
  assert.doesNotMatch(t, /chạy lại `npm run trien-khai` từ đầu/, "migration đã áp thì KHÔNG được bảo chạy lại từ đầu");
});

test("trien-khai (mã đổi): migration ĐÃ áp rồi cây bẩn (HEAD không đổi) lúc chờ câu deploy → KHÔNG deploy; nêu tệp; lệnh tự chạy kiểm cây sạch trước khi đổi mã (review I1)", async () => {
  const h = harness(tkScript({ "git status --porcelain": [out(""), out(""), out(""), out(" M src/index.ts\n")] }), ["c", "c"]);
  assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.deepEqual(h.calls, [...TK_PREFIX, TT, ...CHECK, APPLY, ...CHECK]);
  const t = h.text();
  assert.match(t, /thay đổi chưa commit: M src\/index\.ts/);
  assertLenhDeployDungMa(t);
  assert.doesNotMatch(t, /chạy lại `npm run trien-khai` từ đầu/);
});

// ─────────── ADR-0123 (kho tệp hồ sơ, lát H-2 Gói 2): cổng chỉ-đọc 1e — chủ đã tạo kho R2 chưa ───────────

test("trien-khai (kho tệp — cổng 1e): kiểm kho SAU khoá bí mật, TRƯỚC lời gọi D1; có kho ⇒ đi tiếp, ghi tên kho", async () => {
  const h = harness(tkScript(), ["c", "c"]);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0);
  assert.ok(h.calls.indexOf(KHO) > h.calls.indexOf(SECRETS) && h.calls.indexOf(KHO) < h.calls.indexOf(LIST), h.calls.join(" | "));
  assert.match(h.text(), /Đã có kho tệp hồ sơ: tourdao-sales-ho-so/);
  assert.match(h.text(), /Đã có kho tệp vé hỗ trợ: tourdao-sales-ho-tro/, "ADR-0144: cổng 1e kiểm MỌI kho khai trong wrangler.jsonc");
  assert.match(h.text(), /Đã có kho vé điện tử: tourdao-sales-ve-dien-tu/, "ADR-0153: kho thứ ba");
  assert.match(h.text(), /Đã có kho biên lai chuyển khoản: tourdao-sales-bien-lai/, "ADR-0196: kho thứ tư");
  assert.match(h.text(), /Đã có kho ảnh đại diện dịch vụ: tourdao-sales-anh-dich-vu/, "ADR-0201 Đ3: kho thứ năm");
  assert.match(h.text(), /Đã có kho ảnh bàn giao: tourdao-sales-anh-ban-giao/, "ADR-0232 Đ3: kho thứ sáu");
});

test("trien-khai (kho tệp — cổng 1e, ADR-0232 Đ3): có năm kho cũ nhưng THIẾU kho Ảnh bàn giao ⇒ DỪNG trước mọi bước ghi, chỉ lệnh tạo đúng kho thiếu; KHÔNG tự tạo", async () => {
  const nam = out("Listing buckets...\nname:           tourdao-sales-ho-so\nname:           tourdao-sales-ho-tro\nname:           tourdao-sales-ve-dien-tu\nname:           tourdao-sales-bien-lai\nname:           tourdao-sales-anh-dich-vu\n");
  const h = harness(tkScript({ [KHO]: nam }), ["c", "c"]);
  assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0);
  assert.equal(h.calls.at(-1), KHO, "phải dừng NGAY ở cổng kho");
  assert.ok(!h.calls.includes(LIST), "không lời gọi D1 nào");
  assert.ok(!h.calls.some((c) => /r2 (bucket (create|delete|update)|object)/.test(c)), "cổng chỉ ĐỌC — không tạo / sửa kho");
  const t = h.text().replace(/\x1b\[[0-9;]*m/g, "");
  assert.match(t, /Chưa có kho ảnh bàn giao tourdao-sales-anh-ban-giao/);
  assert.match(t, /ảnh bàn giao không gửi hay mở được/);
  assert.ok(t.split("\n").map((x) => x.trim()).includes("npx wrangler r2 bucket create tourdao-sales-anh-ban-giao"));
});

test("trien-khai (kho tệp — cổng 1e, ADR-0201 Đ3): có bốn kho cũ nhưng THIẾU kho ảnh dịch vụ ⇒ DỪNG trước mọi bước ghi, chỉ lệnh tạo đúng kho thiếu; KHÔNG tự tạo", async () => {
  const bon = out("Listing buckets...\nname:           tourdao-sales-ho-so\nname:           tourdao-sales-ho-tro\nname:           tourdao-sales-ve-dien-tu\nname:           tourdao-sales-bien-lai\n");
  const h = harness(tkScript({ [KHO]: bon }), ["c", "c"]);
  assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0);
  assert.equal(h.calls.at(-1), KHO, "phải dừng NGAY ở cổng kho");
  assert.ok(!h.calls.includes(LIST), "không lời gọi D1 nào");
  const t = h.text().replace(/\x1b\[[0-9;]*m/g, "");
  assert.match(t, /Chưa có kho ảnh đại diện dịch vụ tourdao-sales-anh-dich-vu/);
  assert.match(t, /ảnh đại diện dịch vụ không tải lên hay xem được/);
  assert.ok(t.split("\n").map((x) => x.trim()).includes("npx wrangler r2 bucket create tourdao-sales-anh-dich-vu"));
});

test("trien-khai (kho tệp — cổng 1e, ADR-0196 Đ4): có ba kho cũ nhưng THIẾU kho biên lai ⇒ DỪNG trước mọi bước ghi, câu nói hậu quả, chỉ lệnh tạo đúng kho thiếu; KHÔNG tự tạo", async () => {
  const ba = out("Listing buckets...\nname:           tourdao-sales-ho-so\nname:           tourdao-sales-ho-tro\nname:           tourdao-sales-ve-dien-tu\n");
  const h = harness(tkScript({ [KHO]: ba }), ["c", "c"]);
  assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0);
  assert.equal(h.calls.at(-1), KHO, "phải dừng NGAY ở cổng kho");
  assert.ok(!h.calls.includes(LIST), "không lời gọi D1 nào");
  assert.ok(!h.calls.some((c) => /r2 (bucket (create|delete|update)|object)/.test(c)), "cổng chỉ ĐỌC — không tạo / sửa kho");
  const t = h.text().replace(/\x1b\[[0-9;]*m/g, "");
  assert.match(t, /Chưa có kho biên lai chuyển khoản tourdao-sales-bien-lai/);
  assert.match(t, /ảnh biên lai không gửi hay mở được/);
  assert.match(t, /CHƯA có gì bị đổi trên production/);
  assert.ok(t.split("\n").map((x) => x.trim()).includes("npx wrangler r2 bucket create tourdao-sales-bien-lai"));
});

test("trien-khai (kho tệp — cổng 1e, ADR-0144): có kho hồ sơ nhưng THIẾU kho vé hỗ trợ ⇒ DỪNG, chỉ lệnh tạo đúng kho thiếu; KHÔNG tự tạo", async () => {
  const h = harness(tkScript({ [KHO]: out("Listing buckets...\nname:           tourdao-sales-ho-so\ncreation_date:  2026-10-16T03:00:00.000Z\n") }), ["c", "c"]);
  assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0);
  assert.equal(h.calls.at(-1), KHO, "phải dừng NGAY ở cổng kho");
  assert.ok(!h.calls.some((c) => /r2 (bucket (create|delete|update)|object)/.test(c)), "cổng chỉ ĐỌC — không tạo / sửa kho");
  const t = h.text().replace(/\x1b\[[0-9;]*m/g, "");
  assert.match(t, /Chưa có kho tệp vé hỗ trợ tourdao-sales-ho-tro/);
  assert.match(t, /CHƯA có gì bị đổi trên production/);
  const dong = t.split("\n").map((x) => x.trim());
  assert.ok(dong.includes("npx wrangler r2 bucket create tourdao-sales-ho-tro"), "lệnh tạo đúng kho thiếu, đứng một mình trên dòng");
  assert.ok(!dong.includes("npx wrangler r2 bucket create tourdao-sales-ho-so"), "không bảo tạo lại kho đã có");
});

test("trien-khai (kho tệp — cổng 1e): chưa có kho (chỉ có tên GẦN giống, tên bị tô màu khác) ⇒ DỪNG trước migration, chỉ nguyên lệnh tạo kho, nêu thư mục; KHÔNG tự tạo", async () => {
  for (const r of [
    out("Listing buckets...\nname:           tourdao-booking-anh\ncreation_date:  2026-09-01T00:00:00.000Z\n"),
    out("Listing buckets...\nname:           tourdao-sales-ho-so-cu\ncreation_date:  2026-10-01T00:00:00.000Z\n"),
    out("Listing buckets...\n\x1b[2mname:\x1b[22m           khac\n"),
  ]) {
    const h = harness(tkScript({ [KHO]: r }), ["c", "c"]);
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0);
    assert.equal(h.calls.at(-1), KHO, "phải dừng NGAY ở cổng kho");
    assert.ok(!h.calls.some((c) => /r2 (bucket (create|delete|update)|object)/.test(c)), "cổng chỉ ĐỌC — không tạo / sửa kho");
    assertNothingDangerous(h.calls);
    const t = h.text();
    assert.match(t, /Chưa có kho tệp hồ sơ tourdao-sales-ho-so/);
    assert.match(t, /CHƯA có gì bị đổi trên production/);
    assert.match(t, /ở thư mục tourdao-sales/, "C9: câu dừng nói rõ chạy lệnh ở thư mục nào");
    assert.doesNotMatch(t, /không đọc được đầu ra/, "m2: có đọc được danh sách kho — câu 'chưa có kho', không phải câu 'đầu ra lạ'");
    assert.ok(t.replace(/\x1b\[[0-9;]*m/g, "").split("\n").map((x) => x.trim()).includes("npx wrangler r2 bucket create tourdao-sales-ho-so"), "lệnh tạo kho đứng một mình trên dòng");
  }
});

test("trien-khai (kho tệp — cổng 1e, m2 + C13): đầu ra không có dòng 'name: …' nào (rỗng, dạng lạ, chỉ có 'bucket_name: tourdao-sales-ho-so') ⇒ DỪNG với câu 'không đọc được đầu ra', KHÔNG đạt giả", async () => {
  for (const r of [
    out("Listing buckets...\n"),
    out("Listing buckets...\nbucket_name:    tourdao-sales-ho-so\ncreation_date:  2026-10-16T03:00:00.000Z\n"),
    out('[{"name":"tourdao-sales-ho-so"}]\n'),
  ]) {
    const h = harness(tkScript({ [KHO]: r }), ["c", "c"]);
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0);
    assert.equal(h.calls.at(-1), KHO, "phải dừng NGAY ở cổng kho");
    assert.ok(!h.calls.some((c) => /r2 (bucket (create|delete|update)|object)/.test(c)), "cổng chỉ ĐỌC");
    const t = h.text();
    assert.match(t, /không đọc được đầu ra của `wrangler r2 bucket list`/);
    assert.doesNotMatch(t, /Chưa có kho tệp hồ sơ/, "đầu ra lạ không được khẳng định 'chưa có kho'");
    assert.match(t, /CHƯA có gì bị đổi trên production/);
    assert.match(t, /ở thư mục tourdao-sales/);
  }
  assert.deepEqual(lib.parseR2BucketNames("bucket_name:    tourdao-sales-ho-so\n"), [], "C13: 'bucket_name:' không phải dòng 'name:'");
});

test("trien-khai (kho tệp — cổng 1e): tên kho tô màu đúng ⇒ vẫn nhận (bỏ mã màu trước khi đọc)", async () => {
  const h = harness(tkScript({ [KHO]: out("Listing buckets...\n\x1b[2mname:\x1b[22m           tourdao-sales-ho-so\n\x1b[2mname:\x1b[22m           tourdao-sales-ho-tro\n\x1b[2mname:\x1b[22m           tourdao-sales-ve-dien-tu\n\x1b[2mname:\x1b[22m           tourdao-sales-bien-lai\n\x1b[2mname:\x1b[22m           tourdao-sales-anh-dich-vu\n\x1b[2mname:\x1b[22m           tourdao-sales-anh-ban-giao\n") }), ["c", "c"]);
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0);
});

test("trien-khai (kho tệp — cổng 1e): lệnh lỗi (kể cả 7403) ⇒ DỪNG, không thử lại, không coi là đạt", async () => {
  for (const r of [FAIL, LOI_7403]) {
    const h = harness(tkScript({ [KHO]: r }), ["c", "c"]);
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {} }), 0);
    assert.equal(h.calls.filter((c) => c === KHO).length, 1);
    assert.ok(!h.calls.includes(LIST));
    assert.match(h.text(), /`wrangler r2 bucket list` lỗi/);
    assert.match(h.text(), /CHƯA có gì bị đổi trên production/, "C10: nhánh lệnh lỗi cũng nói chưa đổi gì");
  }
});

test("trien-khai (kho tệp — cổng 1e): không đọc được tên kho trong wrangler.jsonc ⇒ DỪNG trước mọi lời gọi R2 / D1", async () => {
  for (const docCacKho of [async () => null, async () => { throw new Error("ENOENT"); }]) {
    const h = harness(tkScript(), ["c", "c"]);
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW, sleep: async () => {}, docCacKho }), 0);
    assert.ok(!h.calls.includes(KHO) && !h.calls.includes(LIST));
    assert.match(h.text(), /mục r2_buckets/);
  }
});

test("docCacKhoTuCauHinh: chỉ bỏ chú thích CẢ DÒNG; mọi kho theo thứ tự khai; một mục sai binding / tên sai khuôn, mục rỗng, JSON hỏng ⇒ null; tệp thật ⇒ bốn kho", async () => {
  const cfg = (r2: unknown) => `{\n  // chú thích cả dòng\n  "name": "tourdao-sales",\n  "r2_buckets": ${JSON.stringify(r2)}\n}\n`;
  assert.deepEqual(lib.docCacKhoTuCauHinh(cfg([{ binding: "HO_SO", bucket_name: "tourdao-sales-ho-so" }])), [{ binding: "HO_SO", ten: "tourdao-sales-ho-so" }]);
  assert.deepEqual(lib.docCacKhoTuCauHinh(cfg([{ binding: "HO_SO", bucket_name: "a-b" }, { binding: "HO_TRO", bucket_name: "c-d" }])), [{ binding: "HO_SO", ten: "a-b" }, { binding: "HO_TRO", ten: "c-d" }]);
  assert.equal(lib.docCacKhoTuCauHinh(cfg([{ binding: "HO_SO", bucket_name: "Có Dấu" }])), null);
  assert.equal(lib.docCacKhoTuCauHinh(cfg([{ binding: "HO_SO", bucket_name: "a-b" }, { bucket_name: "c-d" }])), null, "một mục thiếu binding ⇒ không đoán");
  assert.equal(lib.docCacKhoTuCauHinh(cfg([])), null);
  assert.equal(lib.docCacKhoTuCauHinh('{ "name": "x" }'), null);
  assert.equal(lib.docCacKhoTuCauHinh('{ "r2_buckets": [] } // chú thích cuối dòng'), null, "chú thích cuối dòng làm hỏng tệp — phải lộ ra, không đoán");
  assert.equal(lib.NHAN_KHO.HO_SO, "kho tệp hồ sơ");
  assert.equal(lib.NHAN_KHO.HO_TRO, "kho tệp vé hỗ trợ");
  assert.deepEqual(await lib.docCacKhoMacDinh(), [{ binding: "HO_SO", ten: "tourdao-sales-ho-so" }, { binding: "HO_TRO", ten: "tourdao-sales-ho-tro" }, { binding: "VE_DIEN_TU", ten: "tourdao-sales-ve-dien-tu" }, { binding: "BIEN_LAI", ten: "tourdao-sales-bien-lai" }, { binding: "ANH_DICH_VU", ten: "tourdao-sales-anh-dich-vu" }, { binding: "ANH_BAN_GIAO", ten: "tourdao-sales-anh-ban-giao" }]);
});

test("parseR2BucketNames: bỏ mã màu, lấy mọi dòng 'name: <tên>'; không lấy dòng khác", () => {
  assert.deepEqual(lib.parseR2BucketNames("Listing buckets...\nname:   a-b\ncreation_date: x\n\n\x1b[2mname:\x1b[22m   c-d\nnamex: e\n"), ["a-b", "c-d"]);
  assert.deepEqual(lib.parseR2BucketNames(""), []);
});

test("day-len (kiểm độc lập N3): mốc so số liệu chỉ lấy lượt XANH của origin/main (lượt đỏ dù được cho qua không làm mốc)", async () => {
  const doGoc = { ...LUOT_GOC, databaseId: 4101, conclusion: "failure", createdAt: "2026-09-22T02:00:00Z" };
  const h = dl(dayLenScript({ [RUNLIST(GOC)]: out(JSON.stringify([doGoc, LUOT_GOC])) }), ["c"], { ketQua: { 4242: TONG(), 4100: TONG(), 4101: TONG({ soBai: 9999 }) } });
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0, "so với lượt xanh 4100 (bằng số) ⇒ xanh thường, không hỏi lý do");
  assert.deepEqual(h.questions, [lib.CAU_CHON_DAY_LEN]);
});

test("day-len (kiểm độc lập N4): lượt kiểm nhận được đã cũ hơn 24 giờ → cảnh báo sớm (trien-khai sẽ dừng), kèm lệnh chạy lại (chọn x; chọn c thì dừng — ADR-0215 Đ2.4)", async () => {
  const h = dl(dayLenScript({ [RUNVIEW(4242)]: viewOf({ updatedAt: "2026-09-21T01:00:00Z" }) }), ["x", "c"]);
  assert.equal(await lib.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.match(h.text(), /cũ hơn 24 giờ/);
  assert.match(h.text(), /gh run rerun 4242/);
});

// ─────────────────────────── ADR-0261: nhập ngay, GitHub kiểm sau ở nền ───────────────────────────

const lib261 = lib as unknown as {
  CHO_PHEP_DI_NGAY: boolean;
  CAU_CHON_DAY_LEN_DI_NGAY: string;
  dayLen: (deps: Record<string, unknown>) => Promise<number>;
  theoDoiKiem: (deps: Record<string, unknown>) => Promise<number>;
};
const KHONG_MIGRATION = { "git diff --name-only --no-renames --diff-filter=A origin/main main -- migrations/": out("") };
/** Kịch bản nhập ngay: không migration mới, không đổi luật / bộ máy kiểm. Lượt kiểm của bản chính hiện tại (GOC) xanh. */
const diNgayScript = (over: KichBan = {}) => dayLenScript({ ...KHONG_MIGRATION, ...over });
function dn(script: KichBan, answers: string[], opts: { ketQua?: Record<number, any> } = {}) {
  const h = dlTuDong(script, answers, opts);
  const theoDoi: [string, string][] = [];
  return { ...h, theoDoi, deps: { ...h.deps, theoDoiNen: (sha: string, goc: string) => void theoDoi.push([sha, goc]) } };
}

test("ADR-0261: công tắc CHO_PHEP_DI_NGAY đang bật; câu chọn nhập ngay có đủ bốn lựa chọn n/c/x/k", () => {
  assert.equal(lib261.CHO_PHEP_DI_NGAY, true);
  assert.match(lib261.CAU_CHON_DAY_LEN_DI_NGAY, /n = .*c = .*x = .*k = .*\(n\/c\/x\/k\)/);
});

test("day-len (ADR-0261): đủ điều kiện + chọn n → đẩy nhánh chờ kiểm rồi đẩy main NGAY, không chờ lượt kiểm; bản ghi «đang kiểm»; giao bộ theo dõi nền", async () => {
  const h = dn(diNgayScript(), ["n"]);
  assert.equal(await lib261.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.deepEqual(h.questions, [lib261.CAU_CHON_DAY_LEN_DI_NGAY], "một câu duy nhất");
  assert.ok(h.calls.indexOf(RUNLIST(GOC)) < h.calls.indexOf(PUSH_CHO), "xem lượt kiểm của bản chính hiện tại TRƯỚC khi đẩy gì");
  assert.ok(h.calls.indexOf(PUSH_CHO) < h.calls.indexOf(PUSH_MAIN));
  assert.deepEqual(h.calls.filter(laDayMain), [PUSH_MAIN], "đẩy main đúng một lần, theo mã");
  assert.ok(!h.calls.includes(RUNLIST(NEW)) && !h.calls.includes(RUNVIEW(4242)), "không chờ lượt kiểm của mã mới");
  assert.equal(h.waits.length, 0, "không ngủ chờ lần nào");
  const b = h.daGhi[0]!.banGhi;
  assert.equal(b.sha, NEW);
  assert.equal(b.diNgay, true);
  assert.equal(b.ketQua, "dang-kiem");
  assert.equal(b.xanhLuc, null);
  assert.equal(b.choQua, null);
  assert.deepEqual(h.theoDoi, [[NEW, GOC]], "giao theo dõi nền đúng mã vừa đẩy và mốc so");
  assert.match(h.text(), /GitHub đang kiểm ở nền/);
});

test("day-len (ADR-0261): không đủ điều kiện (có migration mới / đổi bộ máy kiểm / đổi tệp luật) → KHÔNG mời n, nói lý do; gõ n thì dừng, không đẩy gì", async () => {
  const ca: [string, KichBan, string[]][] = [
    ["migration mới", dayLenScript(), ["n"]],
    ["đổi bộ máy kiểm", diNgayScript({ [CTRL_DIFF]: out("tests/e2e/run.mjs\n"), "git diff --stat origin/main main -- tests/e2e/run.mjs": out(" 1 file changed\n") }), ["chép D1 cho phần sau", "n"]],
    ["đổi tệp luật", diNgayScript({ [LUAT_DIFF]: out("web/CLAUDE.md\n"), "git diff --stat origin/main main -- web/CLAUDE.md": out(" 1 file changed\n") }), ["sửa luật giao diện theo lời chủ", "n"]],
  ];
  for (const [ten, script, answers] of ca) {
    const h = dn(script, answers);
    assert.notEqual(await lib261.dayLen({ ...h.deps, target: "worktree-x" }), 0, ten);
    assert.equal(h.questions.at(-1), lib.CAU_CHON_DAY_LEN, `${ten}: câu chọn cũ, không có n`);
    assert.match(h.text(), /Lần này phải chờ GitHub kiểm xanh/, ten);
    assert.ok(!h.calls.includes(PUSH_CHO) && !daDayMain(h.calls), ten);
    assert.deepEqual(h.theoDoi, [], ten);
  }
});

test("day-len (ADR-0261): bản chính hiện tại có lượt kiểm ĐỎ, hoặc không đọc được → chọn n bị từ chối, không đẩy gì (lần này phải chờ xanh)", async () => {
  for (const [ten, kq, ly] of [
    ["đỏ", out(JSON.stringify([{ ...LUOT_GOC, conclusion: "failure" }])), /đang ĐỎ/],
    ["bị huỷ", out(JSON.stringify([{ ...LUOT_GOC, conclusion: "cancelled" }])), /đang ĐỎ/],
    ["không đọc được", FAIL, /không đọc được lượt kiểm của bản chính/],
  ] as const) {
    const h = dn(diNgayScript({ [RUNLIST(GOC)]: kq }), ["n"]);
    assert.notEqual(await lib261.dayLen({ ...h.deps, target: "worktree-x" }), 0, ten);
    assert.match(h.text(), ly, ten);
    assert.ok(!h.calls.includes(PUSH_CHO) && !daDayMain(h.calls), ten);
    assert.equal(h.daGhi.length, 0, ten);
  }
});

test("day-len (ADR-0261): lượt kiểm của bản chính hiện tại bị bộ theo dõi ghi «số liệu lạ» → chọn n bị từ chối", async () => {
  const k = khoGia({ [GOC]: { sha: GOC, diNgay: true, ketQua: "do", soLieuLa: ["số bài kiểm giảm: 8033 → 8000"] } });
  const h0 = harness(diNgayScript(), ["n"], true, k.kho);
  const d = dongHoGia();
  assert.notEqual(await lib261.dayLen({ ...h0.deps, now: d.now, sleep: d.sleep, target: "worktree-x", theoDoiNen: () => {} }), 0);
  assert.match(h0.text(), /đang ĐỎ/);
  assert.ok(!h0.calls.includes(PUSH_CHO) && !daDayMain(h0.calls));
});

test("day-len (ADR-0261): lượt kiểm của bản chính hiện tại còn đang chạy, hoặc chưa có lượt nào → vẫn nhập ngay được", async () => {
  for (const kq of [out(JSON.stringify([{ ...LUOT_GOC, status: "in_progress", conclusion: null }])), out("[]")]) {
    const h = dn(diNgayScript({ [RUNLIST(GOC)]: kq }), ["n"]);
    assert.equal(await lib261.dayLen({ ...h.deps, target: "worktree-x" }), 0);
    assert.deepEqual(h.calls.filter(laDayMain), [PUSH_MAIN]);
  }
});

test("day-len (ADR-0261): đủ điều kiện nhưng chọn c → đúng luồng cũ: chờ xanh rồi mới đẩy main, bản ghi XANH, không giao theo dõi nền", async () => {
  const h = dn(diNgayScript(), ["c"]);
  assert.equal(await lib261.dayLen({ ...h.deps, target: "worktree-x" }), 0);
  assert.ok(h.calls.indexOf(RUNVIEW(4242)) < h.calls.indexOf(PUSH_MAIN));
  const b = h.daGhi[0]!.banGhi;
  assert.equal(b.ketQua, "xanh");
  assert.ok(!b.diNgay);
  assert.deepEqual(h.theoDoi, []);
});

test("day-len (ADR-0261): chọn n mà đẩy nhánh chờ kiểm hoặc đẩy main lỗi → báo lỗi, KHÔNG giao theo dõi nền", async () => {
  for (const over of [{ [PUSH_CHO]: FAIL }, { [PUSH_MAIN]: FAIL }]) {
    const h = dn(diNgayScript(over), ["n"]);
    assert.notEqual(await lib261.dayLen({ ...h.deps, target: "worktree-x" }), 0);
    assert.deepEqual(h.theoDoi, []);
  }
});

const BAN_GHI_DI_NGAY = (sha: string, o: Record<string, unknown> = {}) => ({ sha, luc: "2026-09-23T02:00:00.000Z", runId: null, runUrl: null, ketQua: "dang-kiem", xanhLuc: null, choQua: null, quyTrinh: null, luat: null, lietKe: null, diNgay: true, goc: GOC, ...o });
function td(script: KichBan, banGhi: Record<string, any> = { [NEW]: BAN_GHI_DI_NGAY(NEW) }, ketQua: Record<number, any> = { 4242: TONG(), 4100: TONG() }) {
  const k = khoGia(banGhi, ketQua);
  const h = harness(script, [], false, k.kho);
  const d = dongHoGia();
  const tb: [string, string][] = [];
  return { ...h, daGhi: k.daGhi, tb, deps: { run: h.deps.run, log: h.deps.log, kho: k.kho, now: d.now, sleep: d.sleep, thongBao: (a: string, b: string) => void tb.push([a, b]), sha: NEW, goc: GOC } };
}
const TD_XANH: KichBan = { [RUNLIST(NEW)]: out(JSON.stringify([luot()])), [RUNVIEW(4242)]: viewOf(), [RUNLIST(GOC)]: out(JSON.stringify([LUOT_GOC])) };

test("theo dõi nền (ADR-0261): lượt kiểm XANH → cập nhật bản ghi (xanh, lúc xanh, mã lượt, số liệu; giữ diNgay), thông báo, thoát 0", async () => {
  const h = td(TD_XANH);
  assert.equal(await lib261.theoDoiKiem(h.deps), 0);
  const b = h.daGhi.at(-1)!.banGhi;
  assert.equal(h.daGhi.at(-1)!.sha, NEW);
  assert.equal(b.ketQua, "xanh");
  assert.equal(b.xanhLuc, "2026-09-23T02:00:00Z");
  assert.equal(b.runId, 4242);
  assert.equal(b.diNgay, true);
  assert.deepEqual(b.soLieu, TONG().tong);
  assert.equal(h.tb.length, 1);
  assert.match(h.tb[0]![0], /XANH/);
});

test("theo dõi nền (ADR-0261): ĐỎ → tự chạy lại phần đỏ ĐÚNG một lần; vẫn đỏ → bản ghi «do» kèm tên bài, thông báo ĐỎ, thoát 1", async () => {
  const h = td({ ...TD_XANH, [RUNVIEW(4242)]: [viewOf({ conclusion: "failure" }), viewOf({ conclusion: "failure", attempt: 2 })], [RERUN(4242)]: OK }, undefined, { 4242: { ...TONG(), ok: false, baiDo: ["bài A"] }, 4100: TONG() });
  assert.equal(await lib261.theoDoiKiem(h.deps), 1);
  assert.equal(h.calls.filter((c) => c === RERUN(4242)).length, 1);
  const b = h.daGhi.at(-1)!.banGhi;
  assert.equal(b.ketQua, "do");
  assert.equal(b.xanhLuc, null);
  assert.deepEqual(b.baiDo, ["bài A"]);
  assert.match(h.tb.at(-1)![0], /ĐỎ/);
});

test("theo dõi nền (ADR-0261): đỏ lần đầu, chạy lại thì xanh → bản ghi xanh, thoát 0", async () => {
  const h = td({ ...TD_XANH, [RUNVIEW(4242)]: [viewOf({ conclusion: "failure" }), viewOf({ attempt: 2 })], [RERUN(4242)]: OK });
  assert.equal(await lib261.theoDoiKiem(h.deps), 0);
  assert.equal(h.daGhi.at(-1)!.banGhi.ketQua, "xanh");
});

test("theo dõi nền (ADR-0261): xanh nhưng số bài giảm so với bản chính trước → bản ghi «do» + soLieuLa, thông báo, thoát 1", async () => {
  const h = td(TD_XANH, undefined, { 4242: TONG({ soBai: 8000 }), 4100: TONG() });
  assert.equal(await lib261.theoDoiKiem(h.deps), 1);
  const b = h.daGhi.at(-1)!.banGhi;
  assert.equal(b.ketQua, "do");
  assert.ok(b.soLieuLa.some((x: string) => /số bài kiểm giảm/.test(x)));
  assert.match(h.tb.at(-1)![0], /ĐỎ/);
});

test("theo dõi nền (ADR-0261): không đọc được lượt kiểm, hoặc không có bản ghi nhập ngay của mã đó → không ghi «xanh», thông báo, thoát 1", async () => {
  const h1 = td({ ...TD_XANH, [RUNLIST(NEW)]: FAIL });
  assert.equal(await lib261.theoDoiKiem(h1.deps), 1);
  assert.ok(!h1.daGhi.some((x) => x.banGhi.ketQua === "xanh"));
  assert.equal(h1.tb.length, 1);
  const h2 = td(TD_XANH, {});
  assert.equal(await lib261.theoDoiKiem(h2.deps), 1);
  assert.equal(h2.daGhi.length, 0);
});

const DN_HEAD = (o: Record<string, unknown> = {}) => ({ [HEAD]: BAN_GHI_DI_NGAY(HEAD, o) });
const CHAY_DO = checksOut([checkRun(), checkRun({ name: "e2e phần 1", status: "in_progress", conclusion: null, completed_at: null })]);

test("trien-khai (ADR-0261): bản ghi nhập ngay + lượt kiểm CÒN CHẠY (hoặc chưa có kết quả nào) + không migration chờ áp → cho triển khai, tóm tắt nói rõ «đang chạy»", async () => {
  // NOW = 03:04:05. Lượt đang chạy: bản ghi 64 phút tuổi vẫn trong hạn 2 giờ. Chưa có kết quả nào: chỉ được trong 10 phút đầu sau khi nhập.
  for (const [kq, luc] of [[CHAY_DO, "2026-09-23T02:00:00.000Z"], [checksOut([]), "2026-09-23T03:00:00.000Z"], [checksOut([checkRun({ app: { slug: "ung-dung-khac" } })]), "2026-09-23T03:00:00.000Z"]] as const) {
    const h = tk({ [LIST]: out(LIST_NONE), [CHECKS]: kq }, ["c"], DN_HEAD({ luc }));
    assert.equal(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
    assert.ok(h.calls.includes(DEPLOY));
    assert.match(h.text(), /Kiểm đủ bộ[^\n]*ĐANG CHẠY ở nền/);
  }
});

test("trien-khai (ADR-0261): bản ghi nhập ngay + lượt kiểm đã xong XANH → như thường, ghi XANH", async () => {
  const h = tk({ [LIST]: out(LIST_NONE) }, ["c"], DN_HEAD({ ketQua: "xanh", xanhLuc: "2026-09-23T02:00:00Z", runId: 4242 }));
  assert.equal(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.match(h.text(), /Kiểm đủ bộ \(GitHub\): XANH lúc/);
});

test("trien-khai (ADR-0261): nhập ngay nhưng (a) đã có phần ĐỎ, (b) bộ theo dõi ghi «do» / số liệu lạ, (c) CÒN migration chờ áp mà lượt kiểm chưa xanh → DỪNG, chưa đổi gì", async () => {
  const ca: [string, Record<string, RunResult | RunResult[]>, Record<string, any>, RegExp][] = [
    ["một phần đã đỏ, phần khác còn chạy", { [LIST]: out(LIST_NONE), [CHECKS]: checksOut([checkRun({ conclusion: "failure" }), checkRun({ name: "e2e phần 1", status: "in_progress", conclusion: null })]) }, DN_HEAD(), /ĐỎ/],
    ["bản ghi «do» + số liệu lạ", { [LIST]: out(LIST_NONE) }, DN_HEAD({ ketQua: "do", soLieuLa: ["số bài kiểm giảm: 8033 → 8000"] }), /số liệu kiểm/],
    ["còn migration chờ áp, lượt kiểm còn chạy", { [CHECKS]: CHAY_DO }, DN_HEAD(), /còn đang chạy|thiếu kết quả/],
  ];
  for (const [ten, over, banGhi, ly] of ca) {
    const h = tk(over, [], banGhi);
    assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0, ten);
    assert.match(h.text(), ly, ten);
    assert.ok(!h.calls.includes(DEPLOY) && !h.calls.includes(APPLY), ten);
  }
});

test("trien-khai (ADR-0261): bản ghi KHÔNG phải nhập ngay mà lượt kiểm còn chạy → vẫn dừng như cũ (không nới cho luồng chờ xanh)", async () => {
  const h = tk({ [LIST]: out(LIST_NONE), [CHECKS]: CHAY_DO }, []);
  assert.notEqual(await lib.trienKhai({ ...h.deps, now: NOW }), 0);
  assert.ok(!h.calls.includes(DEPLOY));
});

// Kiểm độc lập 10/12 (c60fd677f): ba chỗ cổng cho đi rộng hơn ADR-0261 Đ3, và bộ theo dõi nhận mốc so tuỳ ý.
const lib261b = lib as unknown as { docKetQuaKiem: (d: Record<string, unknown>) => Promise<{ ok: boolean; ly?: string; ketQuaText?: string; dangChay?: boolean }> };
const NOW_MS = NOW().getTime();
async function dkq(checks: RunResult, banGhi: Record<string, unknown>, khongConMigration = true) {
  const h = harness({ [CHECKS]: checks }, [], true, khoGia({ [HEAD]: BAN_GHI_DI_NGAY(HEAD, banGhi) }).kho);
  return lib261b.docKetQuaKiem({ run: h.deps.run, kho: h.deps.kho, sha: HEAD, nowMs: NOW_MS, khongConMigration });
}

test("cổng triển khai (ADR-0261 Đ3.1): «đang chạy» có HẠN — chưa có kết quả nào quá 10 phút, còn chạy quá 2 giờ, hay giờ nhập không đọc được ⇒ dừng", async () => {
  const CU_70P = "2026-09-23T01:54:00.000Z";
  const CU_3G = "2026-09-23T00:00:00.000Z";
  for (const [ten, checks, luc, ly] of [
    ["chưa có kết quả nào sau 70 phút", checksOut([]), CU_70P, /chưa có lượt kiểm/],
    ["chỉ có kết quả của ứng dụng khác sau 70 phút", checksOut([checkRun({ app: { slug: "ung-dung-khac" } })]), CU_70P, /chưa có lượt kiểm/],
    ["còn chạy sau 3 giờ", CHAY_DO, CU_3G, /quá 2 giờ/],
    ["giờ nhập hỏng", CHAY_DO, "không phải giờ", /không đọc được giờ nhập/],
    ["giờ nhập ở tương lai", CHAY_DO, "2026-09-24T00:00:00.000Z", /không đọc được giờ nhập/],
  ] as const) {
    const r = await dkq(checks, { luc });
    assert.equal(r.ok, false, ten);
    assert.match(String(r.ly), ly, ten);
  }
  assert.equal((await dkq(CHAY_DO, { luc: "2026-09-23T02:00:00.000Z" })).dangChay, true, "trong hạn thì vẫn đi");
});

test("cổng triển khai (ADR-0261): bộ theo dõi đã ghi «do» mà lượt đang chạy lại, hoặc có HAI việc gom ⇒ không đi tắt «đang chạy», dừng như luồng cũ", async () => {
  const LUC = "2026-09-23T03:00:00.000Z";
  const r1 = await dkq(CHAY_DO, { luc: LUC, ketQua: "do", baiDo: ["bài A"] });
  assert.equal(r1.ok, false);
  const r2 = await dkq(checksOut([checkRun(), GOM(), GOM()]), { luc: LUC });
  assert.equal(r2.ok, false);
  assert.match(String(r2.ly), /có 2 kết quả/);
  for (const kl of ["cancelled", "timed_out", "neutral", "action_required"]) {
    const r = await dkq(checksOut([checkRun({ conclusion: kl }), checkRun({ name: "e2e phần 1", status: "in_progress", conclusion: null })]), { luc: LUC });
    assert.equal(r.ok, false, kl);
    assert.match(String(r.ly), /ĐỎ/, kl);
  }
});

test("cổng triển khai (ADR-0261 Đ3.3): còn migration chờ áp + bản nhập ngay ⇒ mọi phần xanh VẪN chưa đủ, phải có kết luận «xanh» của bộ theo dõi (đã so số liệu)", async () => {
  const r1 = await dkq(CHECKS_OK, { luc: "2026-09-23T02:00:00.000Z" }, false);
  assert.equal(r1.ok, false);
  assert.match(String(r1.ly), /bộ theo dõi/);
  assert.match(String(r1.ly), new RegExp(`${HEAD} ${GOC}`), "lời dừng đưa đủ hai mã để chủ chạy lại bộ theo dõi");
  const r2 = await dkq(CHECKS_OK, { luc: "2026-09-23T02:00:00.000Z", ketQua: "xanh", xanhLuc: "2026-09-23T02:00:00Z", runId: 4242 }, false);
  assert.equal(r2.ok, true);
  assert.match(String(r2.ketQuaText), /^XANH lúc/);
  // Không còn migration chờ áp: mọi phần xanh là đủ (số liệu được so sau, ADR-0261 mục «Mất»).
  assert.equal((await dkq(CHECKS_OK, { luc: "2026-09-23T02:00:00.000Z" }, true)).ok, true);
});

test("theo dõi nền (ADR-0261): mốc so lấy từ BẢN GHI; tham số mốc khác bản ghi ⇒ từ chối, không ghi; bỏ trống tham số ⇒ dùng mốc của bản ghi", async () => {
  const h1 = td(TD_XANH);
  assert.equal(await lib261.theoDoiKiem({ ...h1.deps, goc: KHAC_SHA }), 1);
  assert.equal(h1.daGhi.length, 0);
  assert.match(h1.tb[0]![1], /không khớp/);
  const h2 = td(TD_XANH);
  assert.equal(await lib261.theoDoiKiem({ ...h2.deps, goc: undefined }), 0);
  assert.ok(h2.calls.includes(RUNLIST(GOC)), "so với đúng mốc ghi trong bản ghi");
  const h3 = td(TD_XANH, { [NEW]: BAN_GHI_DI_NGAY(NEW, { goc: undefined }) });
  assert.equal(await lib261.theoDoiKiem(h3.deps), 1, "bản ghi không có mốc so ⇒ không theo dõi");
  assert.equal(h3.daGhi.length, 0);
});
