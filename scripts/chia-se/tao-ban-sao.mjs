#!/usr/bin/env node
// `node scripts/chia-se/tao-ban-sao.mjs [--tu <commit>] [--ra <thư mục>] [--moi]`
// Tạo «bản sao chia sẻ» (ADR-0269 Đ2′): MỘT lần lưu không kèm lịch sử, chỉ gồm tệp lọt danh sách trắng ở scripts/chia-se/luat-loc.mjs, cộng tệp phủ
// (README riêng, bộ chạy bài kiểm gọn, package.json đã bớt lệnh). Mã sản phẩm đi; bộ luật, quyết định, cách làm với AI, vận hành ở lại.
//
// Lệnh này KHÔNG đẩy đi đâu. Nó chỉ tạo một lần lưu trong kho ở máy, ghi vào dấu `refs/chia-se/ban-sao` (dấu này không bao giờ lên GitHub của kho gốc),
// rồi in lệnh để CHỦ DỰ ÁN tự đẩy sang kho bản sao (CLAUDE.md §8: AI không chạy git push).
//
//   --tu <commit>    bản chính lấy làm gốc; mặc định `origin/main` (bản đang có trên GitHub, không lấy việc chưa nhập).
//   --ra <thư mục>   xuất thêm cây tệp của bản sao ra một thư mục TRỐNG để chạy thử (npm ci, typecheck, npm test) trước khi đẩy.
//   --moi            bắt đầu chuỗi mới (không nối vào lần tạo trước). Mặc định: nối tiếp, để người dùng bản sao gộp bản mới như thường.
//   --thu            chạy thử: làm đủ mọi bước và mọi lớp chặn nhưng KHÔNG ghi dấu, không in lệnh đẩy. Dùng cùng `--ra` để kiểm trước.
//
// Dừng với mã 1, không tạo gì, nếu: một tệp «chốt» lọt vào bản sao; một tệp .md chưa rà đi theo; một tệp của bản sao chứa tên cấm;
// một lệnh nhập khẩu của bản sao trỏ tới tệp ở lại.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CHOT_PHAI_O_LAI, MD_DA_RA, TEP_PHU, duocChiaSe, laVanBan, nhapKhauThieu, packageBanSao, timTenCam } from "./luat-loc.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const DAU = "refs/chia-se/ban-sao";
const KHO_BAN_SAO = "https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking-ban-sao.git";
const NHANH_GOC = "tu-ban-chinh"; // nhánh trong bản sao chỉ nhận các lần làm mới từ bản chính; người dùng bản sao làm việc ở `main` và nhánh riêng.

const git = (args, opts = {}) => execFileSync("git", ["-C", ROOT, ...args], { encoding: "utf8", maxBuffer: 1 << 30, ...opts });
const thamSo = (ten) => { const i = process.argv.indexOf(ten); return i > 0 ? process.argv[i + 1] : null; };
const loi = (m) => { console.error(`✘ ${m}`); process.exit(1); };

const tu = thamSo("--tu") ?? "origin/main";
const ra = thamSo("--ra");
const chuoiMoi = process.argv.includes("--moi");
const chayThu = process.argv.includes("--thu");
let goc;
try { goc = git(["rev-parse", "--verify", `${tu}^{commit}`]).trim(); } catch { loi(`Không tìm thấy lần lưu «${tu}».`); }

// 1. Chia tệp của bản chính thành «đi» và «ở lại».
const banGhi = git(["ls-tree", "-r", "-l", "-z", goc]).split("\0").filter(Boolean).map((d) => {
  const tab = d.indexOf("\t");
  const [mode, loai, sha, co] = d.slice(0, tab).split(/ +/);
  return { mode, loai, sha, co: Number(co) || 0, tep: d.slice(tab + 1) };
});
const di = banGhi.filter((b) => duocChiaSe(b.tep));
const oLai = banGhi.filter((b) => !duocChiaSe(b.tep));
const tenDi = new Set(di.map((b) => b.tep));

// 2. Bốn lớp chặn trước khi tạo bất cứ thứ gì.
const chotLot = CHOT_PHAI_O_LAI.filter((p) => tenDi.has(p));
if (chotLot.length) loi(`Tệp chốt lọt vào bản sao: ${chotLot.join(", ")} — luật lọc hỏng, không tạo.`);

const daDoc = new Map();
const docBlob = (sha) => { if (!daDoc.has(sha)) daDoc.set(sha, git(["cat-file", "blob", sha])); return daDoc.get(sha); };
const mdLa = di.filter((b) => b.tep.endsWith(".md") && !MD_DA_RA.includes(b.tep)).map((b) => b.tep);
if (mdLa.length) loi(`Tệp .md chưa rà mà đi vào bản sao: ${mdLa.join(", ")} — đọc rồi ghi tên vào MD_DA_RA, hoặc cho ở lại.`);
const tenCam = [];
for (const b of di) {
  if (b.loai !== "blob" || !laVanBan(b.tep)) continue;
  for (const t of timTenCam(docBlob(b.sha))) tenCam.push(`${b.tep}:${t.dong} «${t.ten}» — ${t.trich}`);
  for (const t of timTenCam(b.tep)) tenCam.push(`${b.tep} (tên tệp) «${t.ten}»`);
}
if (tenCam.length) loi(`Tệp của bản sao chứa tên cấm (${tenCam.length} chỗ):\n  ${tenCam.slice(0, 30).join("\n  ")}\nSửa chữ ở bản chính, hoặc cho tệp đó ở lại (scripts/chia-se/luat-loc.mjs).`);

const theoTen = new Map(banGhi.map((b) => [b.tep, b]));
const thieu = nhapKhauThieu(banGhi.map((b) => b.tep), (p) => docBlob(theoTen.get(p).sha));
if (thieu.length) loi(`Bản sao sẽ gãy: ${thieu.length} lệnh nhập khẩu trỏ tới tệp ở lại:\n  ${thieu.slice(0, 30).map((t) => `${t.tu} → ${t.den}`).join("\n  ")}`);

// 3. Tệp phủ thuộc về CÔNG CỤ, không thuộc về lần lưu gốc: đọc từ thư mục của công cụ đang chạy. Nhờ vậy chép được cả những lần lưu của bản chính
//    có trước khi công cụ này vào bản chính.
const ghiBlob = (noiDung) => execFileSync("git", ["-C", ROOT, "hash-object", "-w", "--stdin"], { input: noiDung, encoding: "utf8" }).trim();
const phu = [];
for (const [den, nguon] of Object.entries(TEP_PHU)) {
  if (!existsSync(join(ROOT, nguon))) loi(`Thiếu tệp phủ ${nguon}.`);
  phu.push({ mode: "100644", loai: "blob", sha: ghiBlob(readFileSync(join(ROOT, nguon), "utf8")), tep: den });
}
const pkg = theoTen.get("package.json");
phu.push({ mode: "100644", loai: "blob", sha: ghiBlob(packageBanSao(docBlob(pkg.sha))), tep: "package.json" });
for (const p of phu) for (const t of timTenCam(docBlob(p.sha))) loi(`Tệp phủ ${p.tep} chứa tên cấm «${t.ten}» (dòng ${t.dong}).`);

// 4. Dựng cây tệp bằng một bảng chỉ mục tạm: không đụng thư mục làm việc, không đụng bảng chỉ mục thật.
const tam = mkdtempSync(join(tmpdir(), "ban-sao-"));
const moiTruong = { ...process.env, GIT_INDEX_FILE: join(tam, "index") };
const tenPhu = new Set(phu.map((p) => p.tep));
const dong = [...di.filter((b) => !tenPhu.has(b.tep)), ...phu].map((b) => `${b.mode} ${b.loai} ${b.sha}\t${b.tep}`).join("\0") + "\0";
let cay;
try {
  execFileSync("git", ["-C", ROOT, "read-tree", "--empty"], { env: moiTruong });
  execFileSync("git", ["-C", ROOT, "update-index", "-z", "--index-info"], { env: moiTruong, input: dong });
  cay = execFileSync("git", ["-C", ROOT, "write-tree"], { env: moiTruong, encoding: "utf8" }).trim();
} finally { rmSync(tam, { recursive: true, force: true }); }

// 5. Lần lưu: nối vào lần tạo trước (nếu có) để người dùng bản sao gộp bản mới như một thay đổi thường.
let truoc = null;
if (!chuoiMoi) { try { truoc = git(["rev-parse", "--verify", "--quiet", DAU]).trim() || null; } catch { truoc = null; } }
const ngay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10).split("-").reverse().join("/");
const loiLuu = `Bản sao chia sẻ ngày ${ngay} (gốc ${goc.slice(0, 12)})\n\nChép từ bản chính, không kèm lịch sử. Bản chính do chủ dự án giữ.\n`;
if (truoc && git(["rev-parse", `${truoc}^{tree}`]).trim() === cay) {
  console.log(`Bản sao không đổi so với lần tạo trước (${truoc.slice(0, 12)}); không tạo lần lưu mới.`);
  process.exit(0);
}
const lanLuu = execFileSync("git", ["-C", ROOT, "commit-tree", cay, ...(truoc ? ["-p", truoc] : []), "-m", loiLuu], { encoding: "utf8" }).trim();
if (!chayThu) git(["update-ref", DAU, lanLuu]);

// 6. Xuất ra thư mục để chạy thử (tuỳ chọn).
if (ra) {
  if (existsSync(ra) && readdirSync(ra).length) loi(`Thư mục «${ra}» không trống; chọn thư mục trống.`);
  mkdirSync(ra, { recursive: true });
  const tar = execFileSync("git", ["-C", ROOT, "archive", "--format=tar", cay], { maxBuffer: 1 << 30 });
  const r = spawnSync("tar", ["-x", "-C", ra], { input: tar });
  if (r.status !== 0) loi(`Không xuất được ra «${ra}»: ${String(r.stderr).slice(0, 300)}`);
}

// 7. Tóm tắt và lệnh cho chủ dự án.
const demGoc = (ds) => { const m = new Map(); for (const b of ds) { const k = b.tep.includes("/") ? `${b.tep.split("/")[0]}/` : b.tep; m.set(k, (m.get(k) ?? 0) + 1); } return [...m].sort().map(([k, n]) => (n > 1 ? `${k} ${n}` : k)).join(", "); };
const co = (ds) => (ds.reduce((s, b) => s + b.co, 0) / 1048576).toFixed(1);
console.log(`Bản chính ${goc.slice(0, 12)}: ${banGhi.length} tệp. Đi ${di.length} tệp (${co(di)} MB), ở lại ${oLai.length} tệp.`);
console.log(`  Đi:    ${demGoc(di)}`);
console.log(`  Ở lại: ${demGoc(oLai)}`);
console.log(`  Tệp phủ: ${phu.map((p) => p.tep).join(", ")}`);
console.log(`  Bốn lớp chặn đạt: không tệp chốt nào lọt, không tệp .md chưa rà, không tên cấm, không lệnh nhập khẩu trỏ tới tệp ở lại.`);
console.log(`Lần lưu của bản sao: ${lanLuu}${truoc ? ` (nối sau ${truoc.slice(0, 12)})` : " (lần đầu, không có lịch sử)"}${ra ? `\nĐã xuất ra: ${ra}` : ""}`);
if (chayThu) {
  console.log(`\nCHẠY THỬ: chưa ghi dấu, chưa có gì để đẩy. Bỏ --thu để tạo bản thật.`);
  process.exit(0);
}
console.log(`\nLệnh để CHỦ DỰ ÁN tự chạy (ở thư mục nào trong kho cũng được):`);
if (!truoc) {
  console.log(`  gh repo create Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking-ban-sao --private`);
  console.log(`  git push ${KHO_BAN_SAO} ${lanLuu}:refs/heads/main ${lanLuu}:refs/heads/${NHANH_GOC}`);
} else {
  console.log(`  git push ${KHO_BAN_SAO} ${lanLuu}:refs/heads/${NHANH_GOC}`);
}
