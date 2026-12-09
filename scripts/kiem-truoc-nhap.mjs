#!/usr/bin/env node
// `npm run kiem-truoc-nhap` — BƯỚC KIỂM CUỐI trên máy, trước khi đưa lệnh nhập (`npm run day-len`) cho chủ dự án (9/12/2026). Lần thứ tư một phần chỉ GitHub
// kiểm làm đỏ lệnh nhập (9/11 mục nhật ký, 3/12 NT-F7, 7/12 e2e, 9/12 đo khung gốc — màn «Điểm đến» 79/79 ô «chữ đậm vượt trần: 29 % > 28 %»): lệnh này
// chạy trên máy ĐÚNG các phần lượt kiểm GitHub (.github/workflows/kiem.yml) chạy — typecheck, npm test (gồm Bước 0 và bài đo giờ chạy một mình), e2e đủ bộ
// (cuối có audit-invariants --strict), đo khung gốc cả bảng màn — cho phần nhánh chạm tới, rồi ghi BÁO CÁO gắn mã lần lưu vào
// `<.git dùng chung>/tourdao-truoc-nhap/<mã>.json` (ngoài cây mã, không bao giờ lên GitHub; checkout gốc và mọi worktree cùng thấy).
// Lệnh này THAY lần chạy npm test / e2e cuối của phiên, không phải chạy thêm. Bộ kiểm ~30–40 phút: chạy nền, ghi đầu ra ra tệp.
//
//   node scripts/kiem-truoc-nhap.mjs              kiểm HEAD. Cây làm việc phải sạch (báo cáo gắn MỘT mã lần lưu) và gói cài khớp package-lock (máy GitHub cài bằng
//                                                  `npm ci`). Mã thoát 0 = ĐẠT, 1 = có bước đỏ (vẫn ghi báo cáo), 2 = không chạy được (không ghi báo cáo).
//   node scripts/kiem-truoc-nhap.mjs --doc <mã>   in báo cáo đã có của một mã lần lưu hay tên nhánh; mã thoát 0 chỉ khi ĐẠT (phiên điều phối soát trước «tới lượt»).
//
// Khi nào chạy ĐỦ (keHoach): mọi tệp khác origin/main đều «trơ» (danh sách ĐÓNG ở laTepTro: tài liệu, luật cho AI, bài kiểm) thì chỉ typecheck + npm test;
// có dù MỘT tệp ngoài danh sách thì chạy cả e2e và đo khung — dữ liệu máy chủ trả về, mã src/shared/ gói vào trang, migration, dữ liệu gieo đều đổi được trang.
// Bảng «lệnh GitHub ↔ bước ở máy» (BUOC_GITHUB): bài src/kiem-truoc-nhap.test.ts đọc kiem.yml thật, lệnh GitHub nào chưa có bước ở máy ⇒ npm test đỏ.
// Các bước chạy LẦN LƯỢT (wrangler dev của e2e và của lệnh đo cùng dựng lại public/js) với TMPDIR riêng (hai bộ kiểm chung TMPDIR từng đỏ giả); một khoá
// trong .git dùng chung cho các phiên chạy lệnh này lần lượt, và chờ khi chủ đang chạy day-len / trien-khai (tải cao làm đỏ giả bài đo giờ và ô đo khung).
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { BUOC_KHUNG_CI, THE_KHUNG } from "./kiem-phan.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
/** Bốn bước, đúng thứ tự chạy. Hai bước đầu luôn chạy; hai bước sau chỉ bỏ khi mọi tệp đổi đều trơ. */
export const TEN_BUOC = ["typecheck", "npm test", "e2e", "đo khung gốc"];
const LUON_CHAY = new Set(["typecheck", "npm test"]);
/** Thư mục báo cáo trong `.git` dùng chung. Tên KHÔNG chứa «tourdao-kiem»: thư mục đó là bản ghi kết luận chỉ day-len (chủ gõ) ghi. */
export const THU_MUC_BAO_CAO = "tourdao-truoc-nhap";
/** Trần giờ của máy thử lệnh đo (phút): đo cả bảng màn một lượt (~11 phút khi máy rảnh) — rộng để tải cao không cắt ngang; không đổi phép đo. */
const HAN_PHUT_DO = 45;

/**
 * Tệp «trơ»: đổi nó không đổi được thứ e2e và lệnh đo khung thấy (trang, mã máy chủ, dữ liệu gieo, máy thử, máy đo). Danh sách ĐÓNG: tệp không khớp dòng nào
 * coi là có thể đổi trang — thà chạy thừa còn hơn bỏ sót (9/12 chính là bỏ sót). docs/ trừ kịch bản (docs/evidence/2026-09-20-a2/kich-ban/a2-cdp.mjs dựng
 * máy thử của lệnh đo); `.md` ngoài public/ (public/ là chính trang); luật, móc, trợ lý của AI; quy trình GitHub (bài «kiem.yml ↔ bước ở máy» canh riêng);
 * bài kiểm và đồ thử của npm test (npm test luôn chạy).
 */
export function laTepTro(p) {
  if (p.startsWith("public/")) return false;
  if (p.startsWith("docs/")) return !/\.(?:mjs|cjs|js|ts|sh|py)$/.test(p);
  if (p.endsWith(".md")) return true;
  if (/^(?:\.claude|playbook|\.github)\//.test(p)) return true;
  if (/^src\/.+\.test\.ts$/.test(p) || /^src\/(?:.+\/)?[^/]+\.fixtures\//.test(p)) return true;
  return p.startsWith("tests/audit/");
}

/** Kế hoạch chạy cho danh sách tệp khác origin/main: { dayDu, lyDo, buoc: [{ ten, lenh, thamSo, boQua }] } — `boQua` = lý do (chuỗi) hoặc null. */
export function keHoach(tepDoi) {
  const khongTro = tepDoi.filter((p) => !laTepTro(p));
  const dayDu = khongTro.length > 0;
  const lyDo = dayDu
    ? `có tệp có thể đổi trang, mã máy chủ hay dữ liệu: ${khongTro[0]}${khongTro.length > 1 ? ` (và ${khongTro.length - 1} tệp khác)` : ""}`
    : tepDoi.length
      ? `chỉ đổi tài liệu, luật cho AI hay bài kiểm (${tepDoi.length} tệp)`
      : "không có tệp nào khác origin/main";
  const boQua = dayDu ? null : `bỏ qua — ${lyDo}, không chạm trang, mã máy chủ hay dữ liệu`;
  return {
    dayDu,
    lyDo,
    buoc: [
      { ten: "typecheck", lenh: "npm", thamSo: ["run", "typecheck"], boQua: null },
      { ten: "npm test", lenh: "npm", thamSo: ["test"], boQua: null },
      { ten: "e2e", lenh: "npm", thamSo: ["run", "test:e2e"], boQua },
      // Cả bảng màn một lượt = hợp mọi mảnh của GitHub; lệnh tự báo «đo thiếu» trên mọi trang đã khai khuôn. Bước bề rộng và số thẻ như lượt kiểm GitHub.
      { ten: "đo khung gốc", lenh: "node", thamSo: ["scripts/giao-dien/do-khung-ci.mjs", "--buoc", String(BUOC_KHUNG_CI), "--song-song", String(THE_KHUNG), "--han-phut", String(HAN_PHUT_DO)], boQua },
    ],
  };
}

/**
 * Mỗi lệnh `run:` của .github/workflows/kiem.yml ↔ việc ở máy làm cùng việc. Thêm phần kiểm trên GitHub ⇒ thêm bước ở keHoach rồi thêm dòng ở đây (đừng trỏ
 * dòng mới vào bước có sẵn khi bước đó không làm việc mới — bảng này là chỗ để lần thứ năm «phần chỉ GitHub kiểm» không lọt).
 */
export const BUOC_GITHUB = [
  { khop: /^npm ci$/, oMay: "gói cài khớp package-lock (kiemGoiCai, trước mọi bước)" },
  { khop: /^node scripts\/kiem-phan\.mjs rieng(?:\s|$)/, oMay: "typecheck + npm test (Bước 0 và bài đo giờ chạy một mình nằm trong npm test)" },
  { khop: /^node scripts\/kiem-phan\.mjs khung(?:\s|$)/, oMay: "đo khung gốc" },
  { khop: /^node scripts\/kiem-phan\.mjs test(?:\s|$)/, oMay: "npm test" },
  { khop: /^node tests\/e2e\/run\.mjs(?:\s|$)/, oMay: "e2e" },
  { khop: /^node scripts\/kiem-phan\.mjs gom(?:\s|$)/, oMay: "kết luận + báo cáo" },
];

/** Các lệnh `run:` của một tệp quy trình GitHub (một dòng, hoặc từng dòng của khối `run: |`). Tách theo `&&`; bỏ phần `mkdir -p <thư mục>` (chỉ dọn chỗ ghi). */
function lenhRunCua(yaml) {
  const dong = String(yaml).split("\n");
  const ra = [];
  for (let i = 0; i < dong.length; i++) {
    const m = /^(\s*)(?:-\s+)?run:\s*(.*)$/.exec(dong[i]);
    if (!m) continue;
    const giaTri = m[2].trim();
    if (/^[|>][+-]?$/.test(giaTri)) {
      for (let j = i + 1; j < dong.length && (dong[j].trim() === "" || dong[j].search(/\S/) > m[1].length); j++, i++) if (dong[j].trim()) ra.push(dong[j].trim());
    } else if (giaTri) ra.push(giaTri.replace(/^(["'])(.*)\1$/, "$2"));
  }
  return ra.flatMap((l) => l.split(/\s*&&\s*/)).filter((l) => l && !/^mkdir -p \S+$/.test(l));
}

/** Đối chiếu kiem.yml với BUOC_GITHUB: lệnh GitHub không khớp đúng một dòng ⇒ lỗi; dòng không còn lệnh nào khớp ⇒ lỗi (bảng không được cũ). Rỗng = khớp. */
export function soBuocGithub(yaml) {
  const loi = [];
  const daDung = new Set();
  for (const lenh of lenhRunCua(yaml)) {
    const khop = BUOC_GITHUB.filter((b) => b.khop.test(lenh));
    if (khop.length === 1) daDung.add(khop[0]);
    else loi.push(khop.length ? `lệnh GitHub «${lenh}» khớp ${khop.length} dòng của BUOC_GITHUB (phải đúng một)` : `lệnh GitHub «${lenh}» chưa có bước ở máy làm cùng việc — thêm bước vào keHoach của scripts/kiem-truoc-nhap.mjs rồi thêm dòng BUOC_GITHUB`);
  }
  for (const b of BUOC_GITHUB) if (!daDung.has(b)) loi.push(`dòng BUOC_GITHUB «${b.oMay}» không còn lệnh GitHub nào khớp — sửa cho khớp kiem.yml hoặc bỏ dòng`);
  return loi;
}

/** Lỗi của một báo cáo so với mã lần lưu `sha` (rỗng = ĐẠT): đúng mã; đủ bốn bước, mỗi bước xanh hoặc được bỏ qua hợp lệ (chỉ e2e / đo khung, khi nhánh không phải chạy đủ). */
export function kiemBaoCao(bc, sha) {
  const ngan = (s) => String(s ?? "").slice(0, 8);
  if (!bc || typeof bc !== "object") return [`chưa có báo cáo kiểm trước nhập cho mã ${ngan(sha)} (chạy \`npm run kiem-truoc-nhap\` trên đúng mã đó)`];
  const loi = [];
  if (bc.sha !== sha) loi.push(`báo cáo của mã ${ngan(bc.sha)}, không phải ${ngan(sha)}`);
  const ds = Array.isArray(bc.buoc) ? bc.buoc : [];
  for (const ten of TEN_BUOC) {
    const cua = ds.filter((x) => x?.ten === ten);
    if (cua.length !== 1) {
      loi.push(`${ten}: ${cua.length ? "có hai kết quả" : "thiếu kết quả"}`);
      continue;
    }
    const x = cua[0];
    if (x.boQua) {
      if (LUON_CHAY.has(ten) || bc.dayDu !== false) loi.push(`${ten}: bị bỏ qua trong khi nhánh phải chạy bước này`);
    } else if (x.ok !== true) loi.push(`${ten}: ĐỎ${Number.isInteger(x.maThoat) ? ` (mã thoát ${x.maThoat})` : ""}${x.loi ? ` — ${x.loi}` : ""}`);
  }
  for (const l of Array.isArray(bc.loi) ? bc.loi : []) loi.push(String(l));
  if (bc.ok !== true && !loi.length) loi.push("kết luận của báo cáo không phải ĐẠT");
  return loi;
}

/** Gói đang cài khác tệp khoá (máy GitHub cài bằng `npm ci` nên đúng tệp khoá): mỗi gói khai ở package.json một dòng lỗi. `phienBanCai(tên)` → phiên bản hay null. */
export function kiemGoiCai(pkg, lock, phienBanCai) {
  const loi = [];
  for (const ten of Object.keys({ ...(pkg?.dependencies ?? {}), ...(pkg?.devDependencies ?? {}) }).sort()) {
    const can = lock?.packages?.[`node_modules/${ten}`]?.version ?? null;
    const co = phienBanCai(ten);
    if (!can) loi.push(`${ten}: tệp khoá không ghi phiên bản`);
    else if (!co) loi.push(`${ten}: chưa cài (tệp khoá ${can})`);
    else if (co !== can) loi.push(`${ten}: đang cài ${co}, tệp khoá ${can}`);
  }
  return loi;
}

/**
 * Quyết định khi giành khoá chạy (một phiên một lúc): `chu` = nội dung khoá đang có (null = không ai giữ; {} = thư mục khoá có mà chưa đọc được chủ), `tuoiGiay`
 * = tuổi thư mục khoá, `lenhNhap` = chủ đang chạy day-len / trien-khai. Trả "cho-nhap" | "lay" | "cho" | "don" (khoá mồ côi của tiến trình đã chết).
 */
export function quyetChoKhoa({ chu, tuoiGiay = 0, conSong = () => false, lenhNhap }) {
  if (lenhNhap) return "cho-nhap";
  if (!chu) return "lay";
  if (Number.isInteger(chu.pid)) return conSong(chu.pid) ? "cho" : "don";
  return tuoiGiay < 60 ? "cho" : "don";
}

/** Danh sách tiến trình (`ps -axo pid=,command=`) có tiến trình node đang chạy scripts/day-len.mjs hay scripts/trien-khai.mjs không. */
export function dangCoLenhNhap(ps) {
  return String(ps ?? "").split("\n").some((dong) => {
    const tu = dong.trim().split(/\s+/);
    const i = tu.findIndex((t) => /(?:^|\/)node$/.test(t));
    return i !== -1 && tu.slice(i + 1).some((t) => /(?:^|\/)scripts\/(?:day-len|trien-khai)\.mjs$/.test(t));
  });
}

// ─────────────────────────────── dòng lệnh ───────────────────────────────

const git = (args) => {
  const r = spawnSync("git", args, { cwd: ROOT, encoding: "utf8" });
  return r.status === 0 ? r.stdout : null;
};
const gitTrim = (args) => git(args)?.trim() ?? null;
const laSha = (s) => typeof s === "string" && /^[0-9a-f]{40}$/.test(s);
const nghi = (ms) => new Promise((r) => setTimeout(r, ms));

function thuMucBaoCao() {
  const chung = gitTrim(["rev-parse", "--path-format=absolute", "--git-common-dir"]);
  if (!chung) throw new Error("không tìm được thư mục .git dùng chung (`git rev-parse --git-common-dir` lỗi)");
  return join(chung, THU_MUC_BAO_CAO);
}
const docJson = (tep) => {
  try {
    return JSON.parse(readFileSync(tep, "utf8"));
  } catch {
    return null;
  }
};
const conSong = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e?.code === "EPERM";
  }
};
const psText = () => {
  try {
    return execFileSync("ps", ["-axo", "pid=,command="], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  } catch {
    return "";
  }
};

/** Giành khoá chạy trong thư mục báo cáo; chờ (in lý do khi đổi) khi phiên khác đang giữ hay chủ đang chạy lệnh nhập. Trả hàm thả khoá. */
async function giuKhoa(thuMuc, chu) {
  mkdirSync(thuMuc, { recursive: true });
  const khoa = join(thuMuc, ".dang-chay");
  const tepChu = join(khoa, "chu.json");
  let daIn = "";
  for (;;) {
    let hienCo = null;
    let tuoiGiay = 0;
    if (existsSync(khoa)) {
      try {
        tuoiGiay = (Date.now() - statSync(khoa).mtimeMs) / 1000;
      } catch {
        continue; // vừa bị thả
      }
      hienCo = docJson(tepChu) ?? {};
    }
    const q = quyetChoKhoa({ chu: hienCo, tuoiGiay, conSong, lenhNhap: dangCoLenhNhap(psText()) });
    if (q === "lay") {
      try {
        mkdirSync(khoa);
      } catch (e) {
        if (e?.code === "EEXIST") continue;
        throw e;
      }
      writeFileSync(tepChu, JSON.stringify(chu));
      return () => {
        if (docJson(tepChu)?.pid === process.pid) rmSync(khoa, { recursive: true, force: true });
      };
    }
    if (q === "don") {
      console.log(`… dọn khoá mồ côi của lần chạy trước (pid ${hienCo?.pid ?? "?"} không còn chạy)`);
      rmSync(khoa, { recursive: true, force: true });
      continue;
    }
    const cau =
      q === "cho-nhap"
        ? "chủ đang chạy `npm run day-len` / `npm run trien-khai` — chờ lệnh đó xong rồi mới chạy bộ kiểm nặng"
        : `phiên khác đang chạy kiểm trước nhập (pid ${hienCo?.pid ?? "?"}${hienCo?.nhanh ? `, nhánh ${hienCo.nhanh}` : ""}${hienCo?.sha ? `, mã ${String(hienCo.sha).slice(0, 8)}` : ""}) — chờ nó xong (chạy chồng làm đỏ giả)`;
    if (cau !== daIn) console.log(`… ${cau}; hỏi lại mỗi 20 giây`);
    daIn = cau;
    await nghi(20_000);
  }
}

function inBaoCao(bc, tep) {
  const loi = kiemBaoCao(bc, bc?.sha);
  console.log(`\n══════════ KIỂM TRƯỚC NHẬP: ${loi.length ? "ĐỎ" : "ĐẠT"} ══════════`);
  console.log(`mã ${String(bc.sha).slice(0, 8)}${bc.nhanh ? ` (nhánh ${bc.nhanh})` : ""}, so với origin/main ${String(bc.goc).slice(0, 8)}: ${bc.soTepDoi} tệp khác — ${bc.lyDo}`);
  for (const b of bc.buoc ?? []) console.log(`  ${b.boQua ? "–" : b.ok ? "✔" : "✘"} ${b.ten}${b.boQua ? `: ${b.boQua}` : ` (${b.giay} giây)${b.ok ? "" : ` — ĐỎ${Number.isInteger(b.maThoat) ? `, mã thoát ${b.maThoat}` : ""}${b.loi ? `: ${b.loi}` : ""}`}`}`);
  for (const l of bc.loi ?? []) console.log(`  ✘ ${l}`);
  console.log(`Báo cáo: ${tep}${bc.xong ? ` (xong lúc ${bc.xong})` : ""}`);
  return loi;
}

function docMode(ref) {
  const sha = gitTrim(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
  if (!laSha(sha)) {
    console.error(`✘ không đọc được mã lần lưu của «${ref}»`);
    return 2;
  }
  const tep = join(thuMucBaoCao(), `${sha}.json`);
  const bc = docJson(tep);
  if (!bc) {
    console.log(`✘ ${kiemBaoCao(null, sha)[0]}`);
    return 1;
  }
  const loi = inBaoCao(bc, tep);
  for (const l of loi.filter((l) => !(bc.loi ?? []).includes(l))) console.log(`  ✘ ${l}`);
  return loi.length ? 1 : 0;
}

async function chay() {
  const thoi = (cau) => {
    console.error(`✘ Không chạy được: ${cau}`);
    return 2;
  };
  const sha = gitTrim(["rev-parse", "HEAD"]);
  if (!laSha(sha)) return thoi("không đọc được mã lần lưu HEAD (`git rev-parse HEAD` lỗi)");
  const ban = git(["status", "--porcelain"]);
  if (ban === null) return thoi("`git status` lỗi");
  if (ban.trim()) return thoi(`cây làm việc còn thay đổi chưa lưu — báo cáo gắn với MỘT mã lần lưu, nên lưu (commit) hay bỏ hết rồi chạy lại:\n${ban.trimEnd()}`);
  const goc = gitTrim(["rev-parse", "origin/main"]);
  if (!laSha(goc)) return thoi("không đọc được origin/main (`git rev-parse origin/main` lỗi)");
  const pkg = docJson(join(ROOT, "package.json"));
  const lock = docJson(join(ROOT, "package-lock.json"));
  const loiGoi = kiemGoiCai(pkg, lock, (ten) => docJson(join(ROOT, "node_modules", ten, "package.json"))?.version ?? null);
  if (loiGoi.length) return thoi(`gói cài khác tệp khoá (máy GitHub cài bằng \`npm ci\`) — tắt máy chủ thử đang chạy ở thư mục này, chạy \`npm ci\` rồi chạy lại:\n  ${loiGoi.join("\n  ")}`);
  const tepDoiRaw = git(["diff", "--name-only", "-z", "--no-renames", "origin/main", "HEAD"]);
  if (tepDoiRaw === null) return thoi("không liệt kê được tệp khác origin/main (`git diff` lỗi)");
  const tepDoi = tepDoiRaw.split("\0").filter(Boolean);
  const kh = keHoach(tepDoi);
  const nhanh = gitTrim(["branch", "--show-current"]) || null;
  const thuMuc = thuMucBaoCao();

  console.log(`▶ Kiểm trước nhập: mã ${sha.slice(0, 8)}${nhanh ? ` (nhánh ${nhanh})` : ""}, ${tepDoi.length} tệp khác origin/main ${goc.slice(0, 8)} — ${kh.dayDu ? "chạy ĐỦ" : "chỉ typecheck + npm test"} (${kh.lyDo})`);
  const thaKhoa = await giuKhoa(thuMuc, { pid: process.pid, sha, nhanh, luc: new Date().toISOString() });
  const tam = mkdtempSync(join(tmpdir(), "tourdao-truoc-nhap-"));
  const batDau = new Date();
  const ketQua = [];
  try {
    // TMPDIR riêng cho mọi tiến trình con: hai bộ kiểm chung TMPDIR (thư mục mẫu của khung thử) từng đỏ giả. CI=1 như máy GitHub (wrangler không hỏi).
    const env = { ...process.env, TMPDIR: tam, CI: "1" };
    for (const b of kh.buoc) {
      if (b.boQua) {
        console.log(`\n– ${b.ten}: ${b.boQua}`);
        ketQua.push({ ten: b.ten, ok: null, boQua: b.boQua });
        continue;
      }
      const tepDo = join(tam, "do-khung.json");
      const thamSo = b.ten === "đo khung gốc" ? [...b.thamSo, "--ket-qua", tepDo] : b.thamSo;
      console.log(`\n▶ ${b.ten}: ${b.lenh} ${thamSo.join(" ")}`);
      const t0 = Date.now();
      const r = spawnSync(b.lenh === "node" ? process.execPath : b.lenh, thamSo, { cwd: ROOT, env, stdio: "inherit" });
      const kq = { ten: b.ten, ok: r.status === 0, boQua: null, giay: Math.round((Date.now() - t0) / 1000), maThoat: r.status ?? null };
      if (r.error) kq.loi = String(r.error.message ?? r.error).slice(0, 300);
      if (b.ten === "đo khung gốc") {
        const d = docJson(tepDo);
        if (!d) kq.loi = kq.loi ?? "lệnh đo không ghi kết quả";
        else {
          kq.ok = kq.ok && d.ok === true;
          kq.chiTiet = { soMan: d.soMan, soO: d.soO, khongDat: d.khongDat, doThieu: d.doThieu };
          if (d.loi) kq.loi = d.loi;
        }
      }
      ketQua.push(kq);
    }
  } finally {
    thaKhoa();
    rmSync(tam, { recursive: true, force: true });
  }
  // Báo cáo chỉ đúng khi mã không đổi giữa chừng (lần lưu mới, git switch) và cây còn sạch (Bước 0 của npm test sinh lại tệp kho trợ lý khi tệp trong git cũ).
  const loi = [];
  const shaSau = gitTrim(["rev-parse", "HEAD"]);
  if (shaSau !== sha) loi.push(`mã đổi giữa chừng: lúc đầu ${sha.slice(0, 8)}, lúc cuối ${String(shaSau).slice(0, 8)} — chạy lại`);
  const banSau = git(["status", "--porcelain"]);
  if (banSau === null || banSau.trim()) loi.push(`cây làm việc đổi trong lúc chạy (${banSau === null ? "`git status` lỗi" : banSau.trim().split("\n").slice(0, 5).join("; ")}) — tệp kho trợ lý do Bước 0 sinh lại thì lưu (commit) chúng rồi chạy lại`);
  const xong = new Date();
  const bc = {
    phienBan: 1,
    sha,
    cay: gitTrim(["rev-parse", `${sha}^{tree}`]),
    nhanh,
    goc,
    batDau: batDau.toISOString(),
    xong: xong.toISOString(),
    giay: Math.round((xong.getTime() - batDau.getTime()) / 1000),
    node: process.version,
    dayDu: kh.dayDu,
    lyDo: kh.lyDo,
    soTepDoi: tepDoi.length,
    buoc: ketQua,
    loi,
    ok: ketQua.every((k) => k.boQua || k.ok === true) && loi.length === 0,
  };
  const tep = join(thuMuc, `${sha}.json`);
  writeFileSync(tep, `${JSON.stringify(bc, null, 1)}\n`);
  return inBaoCao(bc, tep).length ? 1 : 0;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const i = process.argv.indexOf("--doc");
  if (i !== -1 && !process.argv[i + 1]) {
    console.error("Dùng: node scripts/kiem-truoc-nhap.mjs [--doc <mã lần lưu | tên nhánh>]");
    process.exitCode = 2;
  } else process.exitCode = i !== -1 ? docMode(process.argv[i + 1]) : await chay();
}
